"""Extend the retained recovery fixture with the final schema 35 data boundaries."""

_previous_upgrade_facts = upgrade_facts


def upgrade_locations():
    with closing(connect()) as db:
        row = db.execute("SELECT value_json FROM inventory_settings WHERE key='deviceLocations'").fetchone()
        return json.loads(row[0]) if row else ['Unknown']


def upgrade_facts():
    # The driver separately compares the exact location list, including the one
    # schema-34 addition. Every other original setting remains byte-for-byte.
    facts = _previous_upgrade_facts()
    with closing(connect()) as db:
        rows = db.execute("SELECT * FROM inventory_settings WHERE key!='deviceLocations' ORDER BY rowid").fetchall()
    facts['inventory_settings'] = digest([[['blob', v.hex()] if isinstance(v, bytes)
                                         else [type(v).__name__, v] for v in row] for row in rows])
    return facts


def audit_facts():
    """Keep exact original history and sequence rows for private comparisons."""
    with closing(sqlite3.connect('file:/data/caffoot.sqlite3?mode=ro', uri=True)) as db:
        db.execute('BEGIN')
        return {
            'history': [list(row) for row in db.execute('SELECT id,record_json FROM inventory_change_history ORDER BY id')],
            'sequences': [list(row) for row in db.execute('SELECT name,seq FROM sqlite_sequence ORDER BY rowid')],
            'features': [list(row) for row in db.execute('SELECT feature,enabled FROM organisation_features ORDER BY feature')],
        }


def reservation_facts(db, complete=False):
    """Read the preserved four facts, or the exact current reservation row."""
    columns = 'device_id,account_id,expires_at,base_revision'
    if complete:
        columns += ',reservation_hash'
    return [list(row) for row in db.execute(
        'SELECT '+columns+' FROM device_edit_reservations ORDER BY device_id')]


_previous_seed_final = seed_final


def seed_final():
    from backend.service_desk import save_ticket_request
    from backend.service_desk_attachments import validate_ticket_attachments
    with redirect_stdout(io.StringIO()) as output:
        _previous_seed_final()
    result = json.loads(output.getvalue())
    with closing(connect()) as db, db:
        db.execute('BEGIN IMMEDIATE')
        assert db.execute('SELECT id,complete FROM organisation_onboarding').fetchall() == [(1, 1)]
        category, = db.execute("SELECT id FROM service_desk_categories WHERE name='General Question'").fetchone()
        linked = save_ticket_request(db, 7, 'personal', {
            'ticketKind':'general', 'categoryId':category, 'subject':'Fictional general question',
            'description':'Retain the original requester account snapshot',
        }, attachments=validate_ticket_attachments([{
            'filename':'general.txt', 'contents':base64.b64encode(b'Fictional general attachment').decode(),
        }]))['id']
        for payload in ({'body':'General visible answer','employeeVisible':True},
                        {'body':'General private IT note'}):
            save_ticket_request(db, 1, 'it', payload, ticket_id=linked, action='messages')
        db.execute("INSERT INTO staff_members(id,first_name,last_name) VALUES('unlinked-requester','Fictional','Unlinked')")
        unlinked = save_ticket_request(db, 1, 'it', {
            'ticketKind':'general','requesterStaffId':'unlinked-requester','categoryId':category,
            'subject':'Unlinked general question','description':'Must remain IT-only after restore',
        })['id']
        assert db.execute('SELECT requester_account_id FROM service_desk_tickets WHERE id=?', (linked,)).fetchone() == (7,)
        assert db.execute('SELECT requester_account_id FROM service_desk_tickets WHERE id=?', (unlinked,)).fetchone() == (None,)
        assert db.execute('PRAGMA foreign_key_check').fetchall() == []
        assert db.execute('PRAGMA integrity_check').fetchall() == [('ok',)]
    result.update(generalTicket=linked, unlinkedGeneralTicket=unlinked)
    print(json.dumps(result))


if __name__ == '__main__':
    action = sys.argv[1]
    if action == 'seed-published':
        seed_published()
    elif action == 'seed-final':
        seed_final_with_batch2(lambda: seed_final_with_batch1(seed_final, connect), connect, PASSWORD, SECRET)
    elif action == 'batch2-facts':
        with closing(sqlite3.connect('file:/data/caffoot.sqlite3?mode=ro', uri=True)) as db:
            db.execute('BEGIN')
            print(json.dumps(batch2_replay_facts(db)))
    elif action == 'audit-facts':
        print(json.dumps(audit_facts()))
    elif action == 'upgrade-facts':
        print(json.dumps(upgrade_facts()))
    elif action in ('reservation-projection', 'reservation-rows'):
        with closing(sqlite3.connect('file:/data/caffoot.sqlite3?mode=ro', uri=True)) as db:
            print(json.dumps(reservation_facts(db, complete=action == 'reservation-rows')))
    elif action == 'upgrade-locations':
        print(json.dumps(upgrade_locations()))
    elif action == 'verify-final-security':
        verify_final_security()
    elif action == 'snapshot':
        print(json.dumps(snapshot()))
    else:
        archive(action, sys.argv[2])
