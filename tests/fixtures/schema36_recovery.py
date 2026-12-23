"""Fictional Batch 1 data for the final recovery rehearsal and focused checks."""
from contextlib import closing, redirect_stdout
import io
import json
import time
import hashlib
from uuid import uuid4

BATCH1_LAN = 'recovery-batch1-lan'
BATCH1_V6 = 'recovery-batch1-ipv6'
BATCH1_ROUTER = 'recovery-batch1-router'
BATCH1_HOST = 'recovery-batch1-host'
BATCH1_GUEST = 'recovery-batch1-guest'
BATCH1_IPV4 = '198.51.100.53'
BATCH1_IPV6 = 'fd36::53'
BATCH1_UPSTREAM = '100.64.0.5'


def batch1_recovery_view(inventory, active):
    """Capture the complete base records and active data for the seeded records."""
    ids = {
        'devices': (BATCH1_ROUTER, BATCH1_HOST, BATCH1_GUEST),
        'subnets': (BATCH1_LAN, BATCH1_V6),
        'ipAllocations': (BATCH1_IPV4, BATCH1_IPV6),
    }
    records = {}
    for section, identities in ids.items():
        rows = inventory[section]
        indexed = rows if section == 'ipAllocations' else {row['id']: row for row in rows}
        records[section] = {identity: indexed[identity] for identity in identities}
    return {
        'records': records,
        'active': {
            'devices': {key: active['devices'][key] for key in (BATCH1_ROUTER, BATCH1_GUEST)},
            'subnets': {BATCH1_LAN: active['subnets'][BATCH1_LAN]},
            'ipAllocations': {key: active['ipAllocations'][key] for key in (BATCH1_IPV4, BATCH1_IPV6)},
        },
    }


def seed_batch1_recovery(db, actor):
    """Create active records through the normal save paths over historical collisions."""
    from backend.collection_saves import change_inventory_record
    from backend.device_saves import create_device, save_reserved_device
    from backend.inventory import reconstruct_inventory
    from backend.ipam_saves import change_independent_allocation

    def child_id():
        return 'new-' + uuid4().hex

    lan = dict(id=BATCH1_LAN, name='Fictional Batch 1 LAN', cidr='198.51.100.0/24',
               purpose='LAN', gatewayState='none')
    ipv6 = dict(id=BATCH1_V6, name='Fictional Batch 1 IPv6', cidr='fd36::/64',
                purpose='LAN', gatewayState='none')
    for subnet in (lan, ipv6):
        change_inventory_record(db, actor, 'subnets', subnet['id'], subnet, expected_vlans=[])

    router = dict(id=BATCH1_ROUTER, name='Fictional Batch 1 Router', type='Router',
                  status='Active', mountType='Desktop', location='Unknown', primaryIp=BATCH1_IPV4)
    host = dict(id=BATCH1_HOST, name='Fictional Batch 1 Hypervisor', type='Server - Physical',
                status='Active', mountType='Desktop', location='Unknown',
                typeDetails=dict(serverService_Hypervisor=True, hypervisorProduct='KVM'))
    guest = dict(id=BATCH1_GUEST, name='Fictional Batch 1 VM', type='Server - Virtual',
                 isVirtual=True, status='Powered Off', mountType='Not Applicable', location='Unknown',
                 virtualHostId=BATCH1_HOST, virtualPlatform='KVM', typeDetails=dict(vmDiskGb='0240'))
    for device in (router, host, guest):
        create_device(db, actor, device)

    # Model pre-existing JSON fields that a legacy import or save could retain.
    # Only these historical values are seeded directly. Active rows use validators.
    with db:
        db.execute("""UPDATE inventory_devices SET record_json=json_set(record_json,
            '$.networkInterfaces', json(?), '$.wanConnections', ?) WHERE id=?""",
                   (json.dumps([{'id':'historical-lan','name':'Historical LAN'}]),
                    'Historical WAN description', BATCH1_ROUTER))
        db.execute("""UPDATE inventory_devices SET record_json=json_set(record_json,
            '$.typeDetails.virtualDrives', ?) WHERE id=?""", ('Historical drive description', BATCH1_GUEST))
        db.execute("""UPDATE inventory_subnets SET record_json=json_set(record_json,
            '$.dhcpServers', ?, '$.dnsServers', json(?)) WHERE id=?""",
                   ('Historical DHCP description', json.dumps([{'address':'192.0.2.53'}]), BATCH1_LAN))
        db.execute("""UPDATE inventory_ip_allocations SET record_json=json_set(record_json,
            '$.honeypot', ?) WHERE ip=?""", ('Historical designation text', BATCH1_IPV4))


    lan_interface, wan_interface, ipv4_id, ipv6_id = (child_id() for _ in range(4))
    networking = {
        'primaryAddressId': ipv4_id,
        'networkInterfaces': [
            dict(id=lan_interface, name='LAN', mac='02:00:00:00:00:36', portType='RJ45', maxSpeed='1 Gbps',
                 addresses=[
                     dict(id=ipv4_id, family=4, address=BATCH1_IPV4, mode='managed', subnetId=BATCH1_LAN),
                     dict(id=ipv6_id, family=6, address=BATCH1_IPV6, mode='managed', subnetId=BATCH1_V6),
                 ]),
            dict(id=wan_interface, name='WAN', addresses=[
                dict(id=child_id(), family=4, address=BATCH1_UPSTREAM, mode='upstream'),
            ]),
        ],
        'wanConnections': [dict(id=child_id(), interfaceId=wan_interface, provider='Fictional carrier',
                                role='primary', assignment='static', visibility='private')],
    }
    from backend.device_edit_reservations import start_device_reservation
    from backend.sessions import logout_session
    import secrets
    session_token=secrets.token_hex(32)
    with db:
        db.execute('INSERT INTO account_sessions VALUES(?,?,?,?)',
                   (hashlib.sha256(session_token.encode('ascii')).hexdigest(),actor,int(time.time())+300,int(time.time())))
    router_grant=start_device_reservation(db,actor,session_token,BATCH1_ROUTER)
    save_reserved_device(db, actor, BATCH1_ROUTER, 0, router, session_token=session_token,
                         reservation_id=router_grant['reservationId'], networking={'details': networking, 'reviews': {}})
    guest_grant=start_device_reservation(db,actor,session_token,BATCH1_GUEST)
    save_reserved_device(db, actor, BATCH1_GUEST, 0, guest, session_token=session_token,
                         reservation_id=guest_grant['reservationId'], virtual_drives=[
        dict(id=child_id(), name='System', capacity=1.5, unit='TB'),
        dict(id=child_id(), purpose='Scratch'),
    ])
    logout_session(db,session_token)

    state = reconstruct_inventory(db)
    saved_lan = next(row for row in state['subnets'] if row['id'] == BATCH1_LAN)
    link = state.batch1['ipAllocations'][BATCH1_IPV6]['addressId']
    change_inventory_record(db, actor, 'subnets', BATCH1_LAN, saved_lan,
                            expected_record=saved_lan, expected_vlans=[], service_edit={
        'expected': {},
        'dhcpServers': [dict(id=child_id(), type='external', label='Fictional DHCP', address='198.51.100.2')],
        'dnsServers': [
            dict(id=child_id(), type='device', deviceId=BATCH1_ROUTER, address=BATCH1_IPV6,
                 addressId=link, revision=1),
            dict(id=child_id(), type='external', label='Fictional secondary DNS', address='2001:db8::54'),
        ],
    })
    allocation = state['ipAllocations'][BATCH1_IPV4]
    change_independent_allocation(db, actor, BATCH1_IPV4, allocation, expected=allocation,
                                  designation={'expected':False, 'enabled':True})
    state = reconstruct_inventory(db)
    return batch1_recovery_view(state, state.batch1)


def seed_final_with_batch1(previous_seed, connect):
    """Retain the earlier fixture output and add the expected schema 36 records."""
    with redirect_stdout(io.StringIO()) as output:
        previous_seed()
    result = json.loads(output.getvalue())
    with closing(connect()) as db:
        result['batch1'] = seed_batch1_recovery(db, 1)
    print(json.dumps(result))
