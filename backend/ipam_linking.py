"""Explicitly link one basic Device address to an existing managed subnet."""
import copy
import json
import time

from .application_integrity import validate_live_application_state
from .audit_events import record_actor_event
from .http_security import unique_request_fields
from .device_addresses import is_basic_address, basic_address_errors
from .device_saves import _check_primary_ip_claim
from .inventory import reconstruct_inventory
from .ipam_validation import live_ip_belongs_to_subnet
from .advanced_inventory_storage import active_records, write_advanced_inventory
from .network_interfaces import canonical_ip, derive_primary, ROUTING_TYPES
from .dhcp_claims import pool_networks, STATIC_CONFIRMATION
from .honeypots import require_honeypot_release
from .normalisation_validation import validate_normalisation_devices
from .permissions import can_access
from .sessions import session_account


def unique_link_fields(pairs):
    """Reject repeated JSON fields in an explicit linking request."""
    return unique_request_fields(pairs, "Duplicate Link to IPAM field")


def link_device_to_ipam(connection, account_id, session_token, payload):
    """Recheck current identity, ownership and revision within one write lock."""
    required = {'deviceId', 'revision', 'subnetId', 'primaryIp'}
    if (not isinstance(payload, dict) or not required <= payload.keys() <= required | {'addressId', 'confirmation'}
            or ('addressId' in payload and (not isinstance(payload['addressId'], str) or not payload['addressId']))
            or type(payload['revision']) is not int or payload['revision'] < 0
            or any(not isinstance(payload[key], str) or not payload[key]
                   for key in ('deviceId','subnetId','primaryIp'))):
        raise ValueError('Invalid Link to IPAM request')
    connection.execute('BEGIN IMMEDIATE')
    try:
        if (session_account(connection, session_token) != account_id or
                not all(can_access(connection, account_id, section, edit=True)
                        for section in ('Devices','IPAM'))):
            raise PermissionError('Devices and IPAM edit permissions required')
        state = reconstruct_inventory(connection)
        device = next((d for d in state['devices'] if d['id'] == payload['deviceId']), None)
        row = connection.execute('SELECT revision FROM inventory_devices WHERE id=?', (payload['deviceId'],)).fetchone()
        if not device or row[0] != payload['revision']:
            raise ValueError('Device address or revision changed; refresh before linking')
        if connection.execute('SELECT 1 FROM device_edit_reservations WHERE device_id=? AND expires_at>?',
                              (device['id'],int(time.time()))).fetchone():
            raise ValueError('Finish or cancel the Device edit before linking')
        active = copy.deepcopy(active_records(state, 'devices').get(device['id'], {}))
        advanced = 'networkInterfaces' in active
        address = next((a for interface in active.get('networkInterfaces', []) for a in interface['addresses']
                        if a['id'] == payload.get('addressId')), None)
        ip = payload['primaryIp']
        if advanced:
            if not address or address['address'] != ip or address['mode'] != 'basic':
                raise ValueError('Device address or revision changed; refresh before linking')
        elif 'addressId' in payload or not is_basic_address(device) or device.get('primaryIp') != ip:
            raise ValueError('Device address or revision changed; refresh before linking')
        subnet = next((s for s in state['subnets'] if s['id'] == payload['subnetId']), None)
        if (not subnet or subnet.get('kind','network') != 'network'
                or not live_ip_belongs_to_subnet(ip, subnet.get('cidr'))):
            raise ValueError('Choose an existing managed subnet containing this address')
        target = canonical_ip(ip, historical=True)
        if (any(canonical_ip(s.get('gateway'), historical=True) == target for s in state['subnets'])
                and device.get('type') not in ROUTING_TYPES):
            raise ValueError('This Device type cannot own a subnet gateway')
        require_honeypot_release(state, ip)
        _check_primary_ip_claim(state['ipAllocations'], ip, device['id'])
        existing = state['ipAllocations'].get(ip)
        if existing and (existing.get('status') not in (None, '', 'Available')
                         or existing.get('deviceId') or existing.get('reservedForDeviceId')):
            raise ValueError('Resolve the existing IPAM relationship before linking')
        in_pool = bool(pool_networks(state, ip))
        if in_pool and payload.get('confirmation') != {'expected': existing, 'staticAcknowledged': True}:
            raise ValueError('Review the allocation and acknowledge that the DHCP server must exclude this static address')
        if not in_pool and 'confirmation' in payload:
            raise ValueError('Unexpected allocation confirmation')
        if not advanced:
            errors = basic_address_errors(device, state)
            if errors:
                raise ValueError(errors[0])
        allocation = dict(existing or {})
        allocation.update(status='Assigned', deviceId=device['id'], hostname=device['name'])
        allocation.setdefault('notes', '')
        if in_pool:
            allocation[STATIC_CONFIRMATION] = True
        state['ipAllocations'][ip] = allocation
        if advanced:
            address.update(mode='managed', subnetId=subnet['id'])
            active_records(state, 'devices')[device['id']] = active
            active_records(state, 'ipAllocations')[ip] = {'addressId': address['id']}
            summary = derive_primary(device, active)
            device.clear()
            device.update(summary)
        else:
            device.pop('primaryIpMode')
        try:
            validate_normalisation_devices(state)
            errors = validate_live_application_state(state)
        except ValueError:
            raise ValueError('Saved inventory did not pass validation; no link was saved') from None
        if errors:
            raise ValueError('Saved inventory did not pass validation; no link was saved')
        connection.execute('UPDATE inventory_devices SET record_json=?,revision=revision+1 WHERE id=?',
                           (json.dumps(device,ensure_ascii=False,allow_nan=False),device['id']))
        connection.execute('INSERT INTO inventory_ip_allocations(ip,record_json) VALUES(?,?) ON CONFLICT(ip) DO UPDATE SET record_json=excluded.record_json',
                           (ip,json.dumps(allocation,ensure_ascii=False,allow_nan=False)))
        if advanced:
            write_advanced_inventory(connection, 'devices', device['id'], active)
            write_advanced_inventory(connection, 'ipAllocations', ip, {'addressId': address['id']})
        record_actor_event(connection, account_id, kind='Device', action='Updated', label=device['name'],
                           reason='Device linked to IPAM', fields=['Primary IP Mode'],
                           subject=('Device', device['id'], device['name']),
                           before={'primaryIpMode':'basic'}, after={'primaryIpMode':'managed'})
        record_actor_event(connection, account_id, kind='IPAM', action='Updated', label=ip,
                           reason='Device linked to IPAM', fields=['deviceId','status'],
                           subject=('IPAM', ip, ip))
        connection.commit()
        return {'revision':payload['revision']+1}
    except BaseException:
        connection.rollback()
        raise
