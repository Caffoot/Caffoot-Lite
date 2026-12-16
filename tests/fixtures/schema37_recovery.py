"""Populate personal views and completed duplication receipts for final recovery checks."""
from contextlib import closing, redirect_stdout
import hashlib
import io
import json
import time
from uuid import uuid4


def batch2_recovery_rows(db):
    """Read exact account-owned rows, including the stored documents and receipt digests."""
    return {
        'preferences': [list(row) for row in db.execute(
            'SELECT * FROM device_inventory_view_preferences ORDER BY account_id')],
        'operations': [list(row) for row in db.execute(
            'SELECT * FROM device_duplication_operations ORDER BY account_id,operation_id')],
    }


def batch2_replay_facts(db):
    """Detect any new copy or audit record during an exact completed-operation replay."""
    result = {'rows': batch2_recovery_rows(db)}
    for table in ('inventory_devices', 'inventory_change_history'):
        rows = [list(row) for row in db.execute('SELECT * FROM '+table+' ORDER BY rowid')]
        result[table] = [len(rows), hashlib.sha256(json.dumps(rows, sort_keys=True).encode()).hexdigest()]
    return result


def seed_batch2_account(db, actor, token, label):
    """Use normal Device and preference save paths, then retain the exact replay request."""
    from backend.device_duplication import duplicate_devices, preview_duplication
    from backend.device_inventory_views import save_inventory_view
    from backend.device_saves import create_device

    source = 'recovery-batch2-source-'+str(actor)
    create_device(db, actor, dict(id=source, name='Fictional Recovery '+label+' Source',
        type='Desktop', status='Active', mountType='On A Desk', location='Unknown', primaryIp='',
        typeDetails={'processor':'Fictional CPU','softwarePlatform':'Debian','softwareVersion':'13'}))
    preview = preview_duplication(db, actor, token, {'sourceId': source})
    payload = {key: preview[key] for key in ('sourceId','sourceRevision','sourceFingerprint')}
    payload.update(operationId=str(uuid4()), rows=[dict(name='Fictional Recovery '+label+' Copy '+str(index),
        serialNumber='', location='Unknown', mountType='On A Desk') for index in (1,2)])
    result = duplicate_devices(db, actor, token, payload)
    filters = dict(version=1, search='Fictional Recovery '+label+' Copy', type='Desktop', status='Active',
        location='', assignment='', mounting='', os='Debian', service='', missing='', hardware=None, sort='name-desc')
    document = save_inventory_view(db, actor, token, dict(operation='create', expectedRevision=0,
        name=label+' Recovery View', filters=filters))
    return dict(accountId=actor, document=document, payload=payload, result=result)


def seed_final_with_batch2(previous_seed, connect, password, secret):
    """Keep every earlier fixture record and add two independently owned Batch 2 examples."""
    from backend.mfa import code_at
    from backend.sessions import login_session, logout_session

    with redirect_stdout(io.StringIO()) as output:
        previous_seed()
    result = json.loads(output.getvalue())
    with closing(connect()) as db:
        accounts = {}
        for name, label in (('restore-owner','Owner'), ('editor','Editor')):
            actor, = db.execute('SELECT id FROM accounts WHERE username=?', (name,)).fetchone()
            token = login_session(db, name, password, mfa_code=code_at(secret, time.time()))
            assert token
            try:
                accounts[name] = seed_batch2_account(db, actor, token, label)
            finally:
                logout_session(db, token)
        rows = batch2_recovery_rows(db)
        assert len(rows['preferences']) == len(rows['operations']) == 2
        assert db.execute('PRAGMA integrity_check').fetchall() == [('ok',)]
        assert db.execute('PRAGMA foreign_key_check').fetchall() == []
        result['batch2'] = dict(accounts=accounts, rows=rows)
    print(json.dumps(result))
