"""Resolve the two ticket audiences against live permissions and custody."""
from backend.device_hardware import HARDWARE_CHOICES
from backend.device_types import HARDWARE_POLICY, PROFILES, display_type
from backend.permissions import can_access, feature_enabled
from backend.role_policy import SERVICE_DESK_SECTION, evaluate_role_policy
from backend.stock_circulation import (associated_issue_custodies, current_stock_issues,
                                       stock_issue_records)

EQUIPMENT_COLUMNS = {
    'device': ('inventory_devices', 'device_id', 'Devices'),
    'stockUnit': ('it_asset_stock_units', 'stock_unit_id', 'IT Assets'),
    'stockItem': ('it_asset_stock_items', 'stock_item_id', 'IT Assets'),
}

# Each movement is committed as one operation. A return or correction that
# leaves zero outstanding ends access to that period's conversations, even
# when a subsequent correction increases the balance on the same issue.
STOCK_ASSIGNMENT_CONTINUES = """
    NOT EXISTS (
        SELECT 1 FROM (
            SELECT entry.movement_id,
                   SUM(SUM(entry.quantity *
                       ((entry.to_state IS 'issued') - (entry.from_state IS 'issued'))))
                       OVER (ORDER BY entry.movement_id) AS balance
            FROM it_asset_stock_entries entry
            JOIN it_asset_stock_movements movement ON movement.id=entry.movement_id
            WHERE entry.id=ticket.stock_issue_id OR entry.source_issue_entry_id=ticket.stock_issue_id
            GROUP BY entry.movement_id
        ) WHERE movement_id>=ticket.stock_movement_at_creation AND balance<=0
    )
"""


# New accessory tickets record the exact explicit link in their server-authored
# Created event. Legacy tickets have no verified member-level audience, even
# if an association exists today. They never acquire this marker retroactively.
ASSOCIATED_TICKET_ASSIGNMENT = """
    SELECT link.device_assignment_id
    FROM device_equipment_associations link
    JOIN service_desk_events event ON event.ticket_id=ticket.id AND event.kind='Created'
    WHERE link.issue_entry_id=ticket.stock_issue_id
      AND json_type(event.private_details,'$.accessoryAssociationId')='integer'
      AND json_extract(event.private_details,'$.accessoryAssociationId')=link.id
"""
TICKET_CUSTODY = f"coalesce(ticket.device_assignment_id, ({ASSOCIATED_TICKET_ASSIGNMENT}))"


def linked_ticket_staff(connection, actor_id):
    """Get the current Staff identity through its saved link to this account."""
    return connection.execute(
        """SELECT id,department_id FROM staff_members WHERE account_id=? AND active=1""",
        (actor_id,),
    ).fetchone()


def device_recipient_filter(scope):
    if scope == 'personal':
        return 'a.staff_id=?'
    return """EXISTS(SELECT 1 FROM device_assignment_departments r
        WHERE r.assignment_id=a.id AND r.department_id=? AND r.removed_at IS NULL)"""


def ticket_scope_filter(connection, actor_id, scope, *, edit=False):
    """Return the same audience filter for counts, search, details and writes."""
    policy = evaluate_role_policy(connection, actor_id)
    if not policy.active or (policy.requires_mfa and not policy.mfa_enrolled):
        raise PermissionError('An active account with the required sign-in protection is needed.')
    if scope == 'it':
        if not policy.allows(SERVICE_DESK_SECTION, edit=edit):
            raise PermissionError('Service Desk permission required.')
        return (
            "(ticket.ticket_kind='general' OR (ticket.ticket_kind='equipment' AND "
            "((ticket.device_id IS NOT NULL AND ?) OR (ticket.device_id IS NULL AND ?))))",
            tuple(policy.allows(section) and feature_enabled(connection, section)
                  for section in ('Devices', 'IT Assets')),
        )
    if scope not in ('personal', 'department'):
        raise ValueError('Invalid ticket scope.')
    staff = linked_ticket_staff(connection, actor_id)
    if staff is None or (scope == 'department' and staff[1] is None):
        return '0', ()
    general = ("(ticket.ticket_kind='general' AND ticket.employee_id=? AND ticket.requester_account_id=?) OR "
               if scope == 'personal' else '')
    general_values = (staff[0], actor_id) if scope == 'personal' else ()
    recipient = 'staff_id' if scope == 'personal' else 'department_id'
    identity = staff[0] if scope == 'personal' else staff[1]
    assets = feature_enabled(connection, 'IT Assets')
    return (
        f"""({general}(ticket.ticket_kind='equipment' AND (
            (? AND EXISTS(SELECT 1 FROM device_assignments a
                           WHERE a.id={TICKET_CUSTODY} AND a.ended_at IS NULL
                             AND {device_recipient_filter(scope)})
                AND (ticket.stock_issue_id IS NULL OR (? AND {STOCK_ASSIGNMENT_CONTINUES})))
            OR (? AND EXISTS(SELECT 1 FROM it_asset_stock_entries issue
                             WHERE issue.id=ticket.stock_issue_id AND issue.{recipient}=?
                               AND NOT EXISTS(SELECT 1 FROM device_equipment_associations link
                                              WHERE link.issue_entry_id=issue.id))
                  AND {STOCK_ASSIGNMENT_CONTINUES})
        )))""",
        (*general_values, feature_enabled(connection, 'Devices'), identity, assets, assets, identity),
    )


def ticket_equipment_for_creation(connection, actor_id, scope, kind, equipment_id, issue_id,
                                  expected_association=None):
    """Resolve canonical equipment and record exactly the assignment seen now."""
    ticket_scope_filter(connection, actor_id, scope, edit=True)
    if not isinstance(kind, str) or kind not in EQUIPMENT_COLUMNS:
        raise ValueError('Select a Device or IT Asset.')
    if not isinstance(equipment_id, str) or not equipment_id or len(equipment_id) > 200:
        raise ValueError('Select a Device or IT Asset.')
    if issue_id is not None and (type(issue_id) is not int or not 0 < issue_id <= 2**63 - 1):
        raise ValueError('Invalid IT Asset issue.')
    if expected_association is not None and (
            type(expected_association) is not int or not 0 < expected_association <= 2**63 - 1
            or kind == 'device' or issue_id is None):
        raise ValueError('Invalid equipment association.')
    table, column, section = EQUIPMENT_COLUMNS[kind]
    if not feature_enabled(connection, section) or (scope == 'it' and not can_access(connection, actor_id, section)):
        raise LookupError('Equipment not found.')
    restrictions = {'device': '', 'stockUnit': 'AND device_id IS NULL',
                    'stockItem': "AND tracking_mode='quantity'"}
    if not connection.execute(f'SELECT 1 FROM {table} WHERE id=? {restrictions[kind]}', (equipment_id,)).fetchone():
        raise LookupError('Equipment not found.')

    staff = linked_ticket_staff(connection, actor_id)
    if scope != 'it' and (staff is None or (scope == 'department' and staff[1] is None)):
        raise LookupError('Equipment not found.')
    recipient = None if scope == 'it' else staff[0 if scope == 'personal' else 1]
    assignment_id = movement_id = employee_id = association_id = None
    if kind == 'device':
        if issue_id is not None:
            raise ValueError('A Device uses its own assignment record.')
        filter_sql, params = ('', ()) if scope == 'it' else (
            'AND ' + device_recipient_filter(scope), (recipient,))
        assignment = connection.execute(
            f'''SELECT a.id,a.staff_id FROM device_assignments a
                WHERE a.device_id=? AND a.ended_at IS NULL {filter_sql}''',
            (equipment_id, *params),
        ).fetchone()
        if scope != 'it' and assignment is None:
            raise LookupError('Equipment not found.')
        if assignment:
            assignment_id, employee_id = assignment
    else:
        issue_field = 'stockUnitId' if kind == 'stockUnit' else 'stockItemId'
        if scope == 'it':
            available = stock_issue_records(connection)
        else:
            holder = 'staff_id' if scope == 'personal' else 'department_id'
            available = current_stock_issues(connection, **{holder: recipient},
                                             allow_associated=feature_enabled(connection, 'Devices'))
        choices = [issue for issue in available if issue[issue_field] == equipment_id
                   and issue['outstanding'] > 0 and issue['deviceAssignmentId'] is None
                   and (issue_id is None or issue['id'] == issue_id)]
        if len(choices) > 1:
            raise ValueError('Select the specific issue for this IT Asset.')
        if not choices and (scope != 'it' or issue_id is not None):
            raise LookupError('Equipment not found.')
        if choices:
            issue_id, employee_id = choices[0]['id'], choices[0]['staffId']
            if scope == 'it':
                custody = associated_issue_custodies(connection).get(issue_id)
                if custody and custody['endedAt'] is None:
                    association_id, employee_id = custody['id'], custody['staffId']
            else:
                association_id = choices[0].get('associationId')
                if association_id != expected_association:
                    raise FileExistsError('Equipment sharing changed. Reopen Create Ticket and review the selection.')
            movement_id = connection.execute(
                'SELECT max(movement_id) FROM it_asset_stock_entries WHERE id=? OR source_issue_entry_id=?',
                (issue_id, issue_id),
            ).fetchone()[0]
    if employee_id is None and scope != 'it':
        employee_id = staff[0]
    return column, assignment_id, issue_id, movement_id, employee_id, association_id


# Both queries have already resolved their audience. Never project the Device
# document or accept an artwork descriptor from the ticket creator.
TICKET_DEVICE_COLUMNS = "d.id,d.name," + ",".join(
    f"CASE WHEN json_type(d.record_json,'$.{key}')='text' THEN json_extract(d.record_json,'$.{key}') END"
    for key in ('type', 'manufacturer', 'model', 'mountType', 'typeDetails.printerType',
                'typeDetails.scannerType', 'typeDetails.cameraType')
)


def ticket_device_choice(row, *, employee=False):
    """Use the current public identity and only the variant needed by the shared drawing."""
    identity, name, device_type, maker, model, mounting, printer, scanner, camera = row
    choice = {'kind': 'device', 'id': identity, 'label': name or identity}
    if employee:
        choice['type'] = device_type or ''
    if not name or not device_type:
        return choice
    if device_type.startswith('__caffoot_builtin_') and device_type not in PROFILES:
        return choice
    known = device_type in HARDWARE_POLICY['placements'] or device_type in PROFILES
    art_type = {'IP Camera': '__caffoot_builtin_ip_camera__', 'IP Phone': '__caffoot_builtin_ip_phone__',
                'Server - Virtual': 'Virtual Machine'}.get(device_type, device_type if known else 'Custom')
    art = {'type': art_type}
    if device_type not in ('Laptop', 'Desktop', 'Tablet', 'Server - Virtual'):
        if mounting == 'Tower / Floor Standing':
            mounting = 'Floor Standing'
        if mounting in ('Rack Mounted', 'Floor Standing', 'On A Desk', 'Wall Mounted',
                        'Pole Mounted', 'Ceiling Mounted', 'Shelf Mounted'):
            art['mountType'] = mounting
    for key, variant in (('printerType', printer), ('scannerType', scanner), ('cameraType', camera)):
        kind, options = HARDWARE_CHOICES[key]
        if device_type == kind and variant in options:
            art[key] = variant.removesuffix(' Camera') if key == 'cameraType' else variant
    preview = {'name': name, 'type': display_type(device_type), 'art': art}
    for key, value in (('manufacturer', maker), ('model', model)):
        if value and value.strip():
            preview[key] = value.strip()
    choice['preview'] = preview
    return choice


def employee_ticket_equipment(connection, actor_id, scope):
    """List only current equipment for this personal or Department audience."""
    ticket_scope_filter(connection, actor_id, scope)
    staff = linked_ticket_staff(connection, actor_id)
    if not staff or (scope == 'department' and staff[1] is None):
        return {'equipment': [], 'department': None}
    recipient = 'staff_id' if scope == 'personal' else 'department_id'
    identity = staff[0] if scope == 'personal' else staff[1]
    choices = []
    department = None
    if scope == 'department':
        department = connection.execute('SELECT name FROM departments WHERE id=?', (identity,)).fetchone()
    if feature_enabled(connection, 'Devices'):
        choices.extend(
            ticket_device_choice(row, employee=True)
            for row in connection.execute(f"""
                SELECT {TICKET_DEVICE_COLUMNS}
                FROM device_assignments a JOIN inventory_devices d ON d.id=a.device_id
                WHERE a.ended_at IS NULL AND {device_recipient_filter(scope)}
            """, (identity,))
        )
    if feature_enabled(connection, 'IT Assets'):
        for issue in current_stock_issues(connection, **{recipient: identity},
                                          allow_associated=feature_enabled(connection, 'Devices')):
            unit = issue['stockUnitId']
            specification = issue['specification']
            choice = {'kind': 'stockUnit' if unit else 'stockItem',
                      'id': unit or issue['stockItemId'], 'stockIssueId': issue['id'],
                      'label': f"{issue['name']} · Issue {issue['id']}", 'type': specification.get('category', '')}
            if 'associationId' in issue:
                choice['associationId'] = issue['associationId']
            choices.append(choice)
    return {'equipment': sorted(choices, key=lambda choice: (choice['label'].casefold(), choice['id'])),
            'department': department[0] if department else None}
