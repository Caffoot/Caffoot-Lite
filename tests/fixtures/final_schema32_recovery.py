"""Additional fictional state for the frozen final candidate; no historical pin changes."""
import io
from contextlib import redirect_stdout


def upgrade_facts():
    """Compare every published table, allowing only documented migration exceptions."""
    with closing(connect()) as db:
        names = [row[0] for row in db.execute("SELECT name FROM sqlite_schema WHERE type='table'")]
        facts = {}
        for name in names:
            columns = [row[1] for row in db.execute(f'PRAGMA table_info("{name}")')
                       if not (name == 'accounts' and row[1] == 'must_change_password')]
            rows = db.execute('SELECT ' + ','.join('"' + column + '"' for column in columns)
                              + f' FROM "{name}" ORDER BY rowid').fetchall() if name not in (
                                  'service_desk_message_reads', 'service_desk_ticket_reads') else []
            facts[name] = digest([[['blob', v.hex()] if isinstance(v, bytes)
                                   else [type(v).__name__, v] for v in row] for row in rows])
        return facts


def seed_final():
    # The driver reuses the historical fixture's writers with a schema-32
    # precondition. Its schema-28 source and evidence remain untouched.
    with redirect_stdout(io.StringIO()) as output:
        seed_review()
    result = json.loads(output.getvalue())
    from backend.device_assignments import assign_devices
    from backend.equipment_associations import add_associated_equipment
    from backend.mfa import code_at
    from backend.service_desk import save_ticket_request
    from backend.service_desk_attachments import validate_ticket_attachments
    from backend.service_desk_reads import (acknowledge_conversation, conversation_read_proof,
                                           original_ticket_request)
    from backend.sessions import login_session, logout_session, PasswordChangeRequired
    from backend.stock_intake import stock_item

    with closing(connect()) as db:
        with db:
            record = dict(id='shared-device', name='Fictional Shared Desktop', type='Desktop',
                          mountType='Desktop', status='Active', notes='Shared custody preservation')
            db.execute('INSERT INTO inventory_devices(id,name,record_json,ordinal) VALUES(?,?,?,?)',
                       (record['id'], record['name'], json.dumps(record),
                        db.execute('SELECT max(ordinal)+1 FROM inventory_devices').fetchone()[0]))
            db.executemany("INSERT INTO account_permission_overrides VALUES(?,'Service Desk','read')", [(4,), (5,)])
            # Access to an accessory ticket also requires its IT Assets context.
            db.executemany("""INSERT INTO account_permission_overrides VALUES(?,'IT Assets','read')
                              ON CONFLICT(account_id,section) DO UPDATE SET level='read'""", [(4,), (5,)])
            db.execute('UPDATE accounts SET must_change_password=1,mfa_confirmed=1 WHERE id=3')
            db.execute('UPDATE staff_members SET active=0 WHERE account_id=6')
        token = login_session(db, 'restore-owner', PASSWORD, mfa_code=code_at(SECRET, time.time()))
        assign_devices(db, 1, token, {
            'recipientKind': 'department', 'departmentIds': ['recovery', 'other'],
            'devices': [{'id': 'shared-device', 'revision': 0}],
        })
        assignment, = db.execute("SELECT id FROM device_assignments WHERE device_id='shared-device'").fetchone()
        association = add_associated_equipment(db, 1, token, {
            'operationId': uuid4().hex, 'deviceId': 'shared-device', 'deviceRevision': 0,
            'deviceAssignmentId': assignment, 'stockItemId': result['stock'],
            'version': stock_item(db, result['stock'])['version'], 'quantity': 1,
            'issuedOn': date.today().isoformat(), 'note': 'Fictional shared accessory',
        }, issue_new=True)
        issue, = association['issueEntryIds']
        association_id, = association['associationIds']
        with db:
            db.execute('BEGIN IMMEDIATE')
            ticket = save_ticket_request(db, 7, 'department', {
                'equipmentKind': 'stockItem', 'equipmentId': result['stock'], 'stockIssueId': issue,
                'associationId': association_id, 'categoryId': 5,
                'subject': 'Shared fictional fault', 'description': 'Original shared request',
            }, attachments=validate_ticket_attachments([{
                'filename': 'shared.txt', 'contents': base64.b64encode(b'Fictional shared attachment').decode(),
            }]))['id']
            for payload in ({'body': 'Shared visible reply', 'employeeVisible': True},
                            {'body': 'Shared private IT note'}):
                save_ticket_request(db, 1, 'it', payload, ticket_id=ticket, action='messages')
            # Acknowledge using the real writer, with the exact authorised snapshot.
            messages = [dict(id=row[0]) for row in db.execute(
                'SELECT id FROM service_desk_messages WHERE ticket_id=?', (ticket,))]
            proof = conversation_read_proof(db, 1, 'it', ticket, token, messages,
                                            original_request=original_ticket_request(db, ticket))
            assert acknowledge_conversation(db, 1, 'it', ticket, token, {'proof': proof}) == {'unreadCount': 0}
        logout_session(db, token)
        # Populate message receipts BEFORE backup, independently of ticket receipts.
        employee = login_session(db, 'staff', PASSWORD)
        with db:
            db.execute('BEGIN IMMEDIATE')
            messages = [dict(id=row[0]) for row in db.execute(
                'SELECT id FROM service_desk_messages WHERE ticket_id=?', (result['ticket'],))]
            proof = conversation_read_proof(db, 7, 'personal', result['ticket'], employee, messages)
            assert acknowledge_conversation(db, 7, 'personal', result['ticket'], employee,
                                             {'proof': proof}) == {'unreadCount': 0}
        logout_session(db, employee)
        try:
            login_session(db, 'reader-pending', PASSWORD, mfa_code=code_at(SECRET, time.time()),
                          report_password_change=True)
        except PasswordChangeRequired:
            pass
        else:
            raise AssertionError('Temporary-password account must not receive a session')
        assert db.execute('SELECT * FROM service_desk_ticket_reads').fetchall() == [(1, ticket)]
        result.update(sharedTicket=ticket, sharedAssignment=assignment,
                      sharedIssue=issue, sharedAssociation=association_id)
        print(json.dumps(result))


def verify_upgrade_security():
    from backend.role_policy import evaluate_role_policy
    from backend.permissions import can_access
    with closing(connect()) as db:
        for account in (2, 3):
            policy = evaluate_role_policy(db, account)
            assert policy.mfa_mandatory and not policy.mfa_enrolled
            assert not any(can_access(db, account, section) for section in ('Devices', 'IPAM', 'Racks'))
        assert evaluate_role_policy(db, 7).permissions == {}
        for account, level in ((4, 'read'), (5, 'edit')):
            policy = evaluate_role_policy(db, account)
            for section in ('Devices', 'IPAM', 'Racks'):
                assert policy.permissions[section] == level
                assert can_access(db, account, section)
        assert db.execute('SELECT count(*) FROM account_password_change_proofs').fetchone() == (0,)
        assert db.execute('SELECT sum(must_change_password) FROM accounts').fetchone() == (0,)
    print('Migrated effective permissions, MFA enrolment requirements and security defaults passed')


def verify_final_security():
    with closing(connect()) as db:
        assert db.execute('SELECT must_change_password,mfa_confirmed FROM accounts WHERE id=3').fetchone() == (1, 1)
        assert db.execute('SELECT count(*) FROM account_password_change_proofs WHERE account_id=3').fetchone() == (1,)
        assert db.execute('SELECT count(*) FROM account_sessions WHERE account_id=3').fetchone() == (0,)
        assert db.execute('SELECT active FROM accounts WHERE id=6').fetchone() == (0,)
        assert db.execute('SELECT active FROM staff_members WHERE account_id=6').fetchone() == (0,)
    print('Pending password/MFA/proof state and retained-disabled Left Company link passed')


def snapshot():
    """Schema 31/32 receipt tables have no rowid: order by their primary keys."""
    files = file_manifest()
    root = DATA.stat()
    files['.'] = dict(sha256=None, mode=stat.S_IMODE(root.st_mode), uid=root.st_uid, gid=root.st_gid)
    with tempfile.TemporaryDirectory() as temporary:
        path = Path(temporary) / 'caffoot.sqlite3'
        for item in DATA.glob('caffoot.sqlite3*'):
            shutil.copyfile(item, path.with_name(item.name))
        with closing(sqlite3.connect(path)) as db:
            assert db.execute('PRAGMA integrity_check').fetchall() == [('ok',)]
            assert db.execute('PRAGMA foreign_key_check').fetchall() == []
            schema = db.execute('SELECT type,name,tbl_name,sql FROM sqlite_schema ORDER BY type,name').fetchall()
            tables = {}
            for kind, name, _, sql in schema:
                if kind != 'table':
                    continue
                quoted = name.replace('"', '""')
                keys = sorted((row[5], row[1]) for row in db.execute(f'PRAGMA table_info("{quoted}")') if row[5])
                order = ','.join('"' + key.replace('"', '""') + '"' for _, key in keys) if 'WITHOUT ROWID' in sql.upper() else 'rowid'
                rows = db.execute(f'SELECT * FROM "{quoted}" ORDER BY {order}')
                values = [[['blob', v.hex()] if isinstance(v, bytes) else [type(v).__name__, v]
                           for v in row] for row in rows]
                tables[name] = [len(values), digest(values)]
            version, = db.execute('SELECT max(version) FROM schema_migrations').fetchone()
    return dict(files=files, tables=tables, schema=digest(schema), version=version,
                python=sys.version.split()[0], sqlite=sqlite3.sqlite_version)


_historical_archive = archive


def archive(action, name):
    saved = Path('/backup') / (name + '.tar')
    checksum = saved.with_suffix('.sha256')
    if action == 'save':
        with redirect_stdout(io.StringIO()) as output:
            _historical_archive(action, name)
        checksum.write_text(output.getvalue().strip())
        checksum.chmod(0o600)
        assert stat.S_IMODE(saved.stat().st_mode) == 0o600
        print(checksum.read_text())
    else:
        with saved.open('rb') as source:
            assert hashlib.file_digest(source, 'sha256').hexdigest() == checksum.read_text()
        _historical_archive(action, name)


if __name__ == '__main__':
    action = sys.argv[1]
    if action == 'seed-published':
        seed_published()
    elif action == 'seed-final':
        seed_final()
    elif action == 'upgrade-facts':
        print(json.dumps(upgrade_facts()))
    elif action == 'verify-upgrade-security':
        verify_upgrade_security()
    elif action == 'verify-final-security':
        verify_final_security()
    elif action == 'snapshot':
        print(json.dumps(snapshot()))
    else:
        archive(action, sys.argv[2])
