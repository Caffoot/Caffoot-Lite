"""Construct explicitly reviewed copies and commit them as one recoverable operation."""
import copy
import hashlib
import json
import time
import uuid

from .advanced_inventory_storage import active_records
from .device_types import POWER_INPUT_TYPES, POE_TYPES, PROFILES, PORT_GROUP_TYPES
from .device_placement import placement_options
from .device_hardware import (inactive_hardware_fields, power_inputs, hardware_count, PROFILE_COUNTS,
                              OTHER_COUNTS, validate_storage_ports)
from .device_saves import create_device_in_transaction, _is_vm
from .inventory import reconstruct_inventory
from .inventory_completeness import mounted_location
from .permissions import can_access, feature_enabled
from .sessions import session_account
from .ticket_software import CATALOGUE, available_defaults


class DuplicationConflict(ValueError):
    """The source or completed operation differs from the reviewed request."""


class DuplicationRowError(ValueError):
    def __init__(self, row, field, message):
        super().__init__(message)
        self.row, self.field = row, field


SHARED_FIELDS = ('type', 'isVirtual', 'manufacturer', 'model', 'mountType', 'rackUHeight',
                 'pduMountingOrientation', 'virtualPlatform', 'virtualHostId')
ROW_FIELDS = {'name', 'serialNumber', 'location', 'mountType', 'rackId', 'rackShelfAccessoryId',
              'face', 'rackUStart', 'rackUHeight', 'rackSide', 'virtualHostId', 'primaryIp',
              'dhcpAssigned', 'dhcpSubnetId', 'ipReserved', 'dhcpReservation',
              'networking', 'addressReview', 'status'}
STORAGE_FIELDS = {'driveType','name','description','poolName','driveCount','capacity','unit',
                  'method','raidLevel','configuration','capacityMeaning'}


def digest(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                     allow_nan=False, separators=(',', ':')).encode()).hexdigest()


def require_editor(connection, actor, token):
    if session_account(connection, token) != actor or not can_access(connection, actor, 'Devices', edit=True):
        raise PermissionError('Current Devices edit access required')


def source_context(connection, source_id):
    state = reconstruct_inventory(connection)
    source = next((device for device in state['devices'] if device['id'] == source_id), None)
    if source is None:
        raise DuplicationConflict('The source Device is unavailable.')
    revision = connection.execute('SELECT revision FROM inventory_devices WHERE id=?', (source_id,)).fetchone()[0]
    active = active_records(state, 'devices').get(source_id, {})
    # Catalogue changes can alter the copies without changing the source Device.
    specifications = shared_specifications(source, state)
    fingerprint = digest({'record': source, 'active': active, 'specifications': specifications})
    return state, source, active, revision, specifications, fingerprint


def copied_detail_fields(source, state):
    """Use the approved current type profiles, excluding identities and history."""
    kind, virtual = source.get('type', ''), _is_vm(source)
    group = {'IP Camera': 'camera', 'IP Phone': 'ipPhone'}.get(kind, TYPE_GROUPS.get(kind.strip().lower()))
    allowed = set(DETAIL_PROFILES.get(group, ()))
    software = CATALOGUE
    allowed -= set(software['legacyLabels']) | LEGACY_SERVICES | {'windowsLicence'}
    if group != 'nas':allowed -= {'storage','storageUnit','raid'}
    if group not in ('nas','tape'):allowed.discard('driveCount')
    details = source.get('typeDetails') or {}
    if kind in PROFILES and not virtual:
        allowed.update(DETAIL_PROFILES['network'], PROFILES[kind]['fields'])
    if not virtual:
        allowed.update({'Switch': ('management',), 'Printer': ('printerConnectionMethod',),
                        'IP Phone': ('ipPhoneType',), 'Wireless LAN Controller': ('powerInput',),
                        'NAS': ('driveBayCount', 'installedDriveCount')}.get(kind, ()))
        if kind == 'NAS':
            allowed.discard('driveCount')
        if kind in POE_TYPES:
            allowed.add('poeBudget')
    if kind in POWER_INPUT_TYPES and not virtual:
        allowed.add('powerInputCount')
    allowed -= inactive_hardware_fields(kind, details)
    if details.get('powerInput') not in power_inputs(kind, details):
        allowed.discard('powerInput')
    allowed |= {'softwarePlatform','softwareVersion'}
    saved = state.get('installedSoftware', [])
    entries = [row for row in saved if not row.get('archived')]
    for key, row in available_defaults(saved, True).items():
        if kind not in state.get('softwareTypeExclusions', {}).get(row['name'], []):
            entries.append({'key': key, 'deviceTypes': row['types']})
    choices = {row['key'] for row in entries if not row.get('deviceTypes') or
               kind.casefold() in [value.casefold() for value in row['deviceTypes']]}
    if group == 'server':
        if kind == 'Server - Physical':
            allowed.add('storageType')
        services = state.get('serverFunctions', [])
        choices.update(available_defaults(services, False))
        choices |= {row['key'] for row in services if not row.get('archived')}
    if group == 'computer':
        if kind in ('Desktop','Laptop'):
            allowed.add('storageType')
        if kind == 'Tablet':
            allowed -= {'graphics','networkCard'}
    if group in ('computer','server'):
        allowed.add('os')
    if not virtual and kind in POE_TYPES:
        allowed |= {'portCount','poeSupport','poePortCount'}
    if virtual:
        allowed -= {'wifiGeneration','uplinkSpeed','powerInput','cameraType','pduType','scannerType','printerType','scannerConnectionMethod',
                    'scannerDocumentSize','scannerAdf','scannerDuplex','upsRatingVA','upsRatingW',
                    'pduCurrentRating','pduOutletCount','storageType'}
        allowed |= {'vmVcpu','vmRamGb','vmNicCount'}
    if kind == 'Server - Physical':
        allowed |= {'hypervisorProduct','hypervisorVersion'}
    result = {key:copy.deepcopy(value) for key,value in details.items() if key in allowed}
    for key in result.keys() & (PROFILE_COUNTS.keys() | OTHER_COUNTS.keys() | {'portCount', 'poePortCount', 'pduOutletCount'}):
        zero = key == 'installedDriveCount' or OTHER_COUNTS.get(key, ('', False))[1] and kind not in PROFILES
        try:
            hardware_count(result[key], key, zero=zero)
        except ValueError:
            del result[key]
    if 'poePortCount' in result and (result.get('poeSupport') != 'some' or not result.get('portCount')
                                     or int(result['poePortCount']) >= int(result['portCount'])):
        del result['poePortCount']
    if 'storagePortGroups' in result:
        validate_storage_ports(result, 'controllerCount' in PROFILES[kind]['fields'])
    for key in choices:
        value = details.get(key, source.get(key))
        if type(value) is bool:
            result[key] = value
    if not virtual and kind in ('Desktop','Laptop','Server - Physical'):
        for key in ('bootStorage','additionalStorage','zfsPools'):
            if key in details:
                result[key] = copy.deepcopy(details[key])
    return result


def fresh_storage(details):
    """Give every stored child a new identity and keep only current storage fields."""
    pools = details.get('zfsPools') or []
    references = {}
    for pool in pools:
        if not isinstance(pool, dict) or set(pool) - {'id','name','vdevs'}:
            raise ValueError('Correct the source ZFS Pool fields before duplicating.')
        previous = pool.get('id')
        pool['id'] = uuid.uuid4().hex
        references[previous] = pool['id']
        for vdev in pool.get('vdevs', []):
            if not isinstance(vdev, dict) or set(vdev) - {'id','layout','driveCount','capacity','unit','driveType'}:
                raise ValueError('Correct the source VDEV fields before duplicating.')
            vdev['id'] = uuid.uuid4().hex
    for row in details.get('additionalStorage') or []:
        if not isinstance(row, dict) or set(row) - (STORAGE_FIELDS | {'id'}):
            raise ValueError('Correct the source Additional Storage fields before duplicating.')
        row['id'] = uuid.uuid4().hex
    boot = details.get('bootStorage')
    if boot:
        if not isinstance(boot, dict) or set(boot) - (STORAGE_FIELDS | {'source','poolId'}):
            raise ValueError('Correct the source Boot Storage fields before duplicating.')
        if boot.get('source') == 'pool':
            boot['poolId'] = references.get(boot.get('poolId'))
    return details


def shared_specifications(source, state):
    record = {key:copy.deepcopy(source[key]) for key in SHARED_FIELDS if key in source}
    if _is_vm(source):
        record['mountType'] = 'Not Applicable'
        record.pop('rackUHeight', None)
    record['typeDetails'] = copied_detail_fields(source, state)
    options = placement_options(record)
    if record.get('mountType') not in options:
        record['mountType'] = 'Unknown' if 'Unknown' in options else options[0]
        record.pop('rackUHeight', None)
    return record


def empty_network(active, source):
    if source.get('type') not in PORT_GROUP_TYPES or _is_vm(source):
        active = {key: value for key, value in active.items() if key != 'portGroups'}
    named_interfaces = [row for row in active.get('networkInterfaces', []) if row.get('name') is not None and 'adapterNumber' not in row]
    if not named_interfaces and not active.get('portGroups') and not active.get('portInventory'):
        return None
    groups = {row['id']:'new-'+str(uuid.uuid4()) for row in active.get('portGroups', [])}
    result = {'networkInterfaces':[], 'portGroups':[], 'wanConnections':[]}
    for row in active.get('portGroups', []):
        result['portGroups'].append(dict(id=groups[row['id']], **{key:row[key] for key in ('portType','maxSpeed','count') if key in row}))
    if active.get('portInventory'):
        result['portInventory'] = {'version': 1, 'copyFrom': source['id'],
                                   'copyGroups': {key: groups[key] for key in active['portInventory']['groups']}}
    if not named_interfaces:
        return {key: value for key, value in result.items() if value}
    for row in named_interfaces:
        result['networkInterfaces'].append(dict(id='new-'+str(uuid.uuid4()), addresses=[],
            **{key:row[key] for key in ('name','portType','maxSpeed') if key in row},
            **({'portGroupId':groups[row['portGroupId']]} if row.get('portGroupId') in groups else {})))
    return result


def network_specifications(network):
    """Compare shared interface specifications without comparing their new identities."""
    if not isinstance(network, dict):
        raise ValueError('Review the network interface inputs.')
    for key in ('portGroups','networkInterfaces'):
        rows = network.get(key, [])
        if not isinstance(rows,list) or any(not isinstance(row,dict) or not isinstance(row.get('id'),str) for row in rows):
            raise ValueError('Review the shared network interface specifications.')
    groups = {row['id']:index for index,row in enumerate(network.get('portGroups', []))}
    return {
        'portGroups':[{key:row[key] for key in ('portType','maxSpeed','count') if key in row} for row in network.get('portGroups',[])],
        'networkInterfaces':[dict({key:row[key] for key in ('name','portType','maxSpeed') if key in row},
            **({'portGroup':groups.get(row['portGroupId'])} if row.get('portGroupId') else {})) for row in network.get('networkInterfaces',[]) if row.get('name') is not None and 'adapterNumber' not in row]}


def preview_duplication(connection, actor, token, payload):
    if not isinstance(payload, dict) or set(payload) != {'sourceId'} or not isinstance(payload['sourceId'], str):
        raise ValueError('Choose a source Device.')
    connection.execute('BEGIN')
    try:
        require_editor(connection, actor, token)
        state, source, active, revision, specifications, fingerprint = source_context(connection, payload['sourceId'])
        room = None
        if can_access(connection, actor, 'Racks'):
            room = mounted_location(source, {row['id']: row for row in state['devices']},
                                    {row['id']: row for row in state['racks']})
        # Preview carries no custody, notes, source addresses, MAC or private history.
        result = {'sourceId':source['id'], 'sourceName':source['name'], 'sourceRevision':revision,
                  'sourceFingerprint':fingerprint, 'specifications':specifications,
                  'location':room or source.get('location') or 'Unknown', 'networking':empty_network(active, source),
                  'virtualDrives':[{key:row[key] for key in ('name','purpose','capacity','unit') if key in row}
                                   for row in active.get('typeDetails',{}).get('virtualDrives',[])]}
        connection.commit()
        return result
    except BaseException:
        connection.rollback()
        raise


def require_row_permissions(connection, actor, row, *, allow_new_basic=False):
    if (row.get('rackId') or row.get('rackShelfAccessoryId') or row.get('mountType') == 'Rack Mounted') and not can_access(connection, actor,'Racks',edit=True):
        raise PermissionError('Current Racks edit access required')
    managed = (row.get('primaryIp') and row.get('primaryIpMode') != 'basic'
               and not (allow_new_basic and not feature_enabled(connection,'IPAM'))) or row.get('dhcpSubnetId')
    network = row.get('networking')
    if network is not None:
        if not isinstance(network,dict) or set(network) != {'details','reviews'} or not isinstance(network['details'],dict):
            raise ValueError('Review the network address inputs.')
        details = network['details']
        if set(details) == {'portGroups'}:
            if not isinstance(details['portGroups'], list) or network['reviews'] != {}:
                raise ValueError('Review the Port Groups before saving.')
        elif 'networkInterfaces' not in details:
            raise ValueError('Review the network interface and address inputs.')
        interfaces = details.get('networkInterfaces', [])
        if not isinstance(interfaces,list) or any(not isinstance(item,dict) or not isinstance(item.get('addresses'),list) or any(not isinstance(address,dict) for address in item['addresses']) for item in interfaces):
            raise ValueError('Review the network interface and address inputs.')
    for interface in (network or {}).get('details', {}).get('networkInterfaces', []):
        managed = managed or interface.get('dhcpSubnetId') or any(address.get('mode') == 'managed' for address in interface.get('addresses', []))
    if managed and not can_access(connection,actor,'IPAM',edit=True):
        raise PermissionError('Current IPAM edit access required')


def duplicate_devices(connection, actor, token, payload):
    required = {'sourceId','sourceRevision','sourceFingerprint','operationId','rows'}
    if not isinstance(payload,dict) or set(payload) != required or not isinstance(payload['sourceId'],str) or type(payload['sourceRevision']) is not int or not isinstance(payload['sourceFingerprint'],str):
        raise ValueError('Invalid duplication request.')
    try:
        if str(uuid.UUID(payload['operationId'])) != payload['operationId']:
            raise ValueError()
    except (ValueError,TypeError,AttributeError):
        raise ValueError('Invalid operation identifier.') from None
    rows = payload['rows']
    if not isinstance(rows,list) or not 1 <= len(rows) <= 50 or any(not isinstance(row,dict) or not {'name','serialNumber','location'} <= row.keys() <= ROW_FIELDS for row in rows):
        raise ValueError('Review between 1 and 50 Devices with the supported row fields.')
    request_digest = digest(payload)
    connection.execute('BEGIN IMMEDIATE')
    try:
        require_editor(connection, actor, token)
        for row in rows:
            require_row_permissions(connection,actor,row,allow_new_basic=True)
        receipt = connection.execute('SELECT request_digest,result_ids FROM device_duplication_operations WHERE account_id=? AND operation_id=?', (actor,payload['operationId'])).fetchone()
        if receipt:
            if receipt[0] != request_digest:
                raise DuplicationConflict('This operation identifier was already used.')
            ids = json.loads(receipt[1])
            visible = []
            for identity in ids:
                row = connection.execute('SELECT record_json FROM inventory_devices WHERE id=?',(identity,)).fetchone()
                if row:
                    require_row_permissions(connection,actor,json.loads(row[0]))
                    visible.append(identity)
            connection.commit()
            return {'deviceIds':visible, 'completed':True}
        state, source, active, revision, specifications, fingerprint = source_context(connection, payload['sourceId'])
        if revision != payload['sourceRevision'] or fingerprint != payload['sourceFingerprint']:
            raise DuplicationConflict('The source changed.')
        names = {str(device.get('name') or '').strip().casefold() for device in state['devices']}
        serials = {str(device.get('serialNumber') or '').strip().casefold() for device in state['devices'] if str(device.get('serialNumber') or '').strip()}
        ids = []
        for index,row in enumerate(rows):
            for key,seen in (('name',names),('serialNumber',serials)):
                value = row[key]
                if not isinstance(value,str) or any(ord(char)<32 or ord(char)==127 for char in value) or key=='name' and not value.strip():
                    raise DuplicationRowError(index,key,'Enter a valid Device name.' if key=='name' else 'Enter a valid serial number or leave it blank.')
                identity = value.strip().casefold()
                if identity and identity in seen:
                    raise DuplicationRowError(index,key,'Choose a different Device name.' if key=='name' else 'Choose a different serial number or leave it blank.')
                if identity:
                    seen.add(identity)
            record = copy.deepcopy(specifications)
            record['typeDetails'] = fresh_storage(record['typeDetails'])
            record.update({key:copy.deepcopy(value) for key,value in row.items() if key not in ('networking','addressReview')})
            record.update(id=uuid.uuid4().hex,name=row['name'].strip(),serialNumber=row['serialNumber'].strip(),
                          status=row.get('status') if _is_vm(source) else 'Active')
            if _is_vm(source) and row.get('status') not in ('Powered On', 'Powered Off'):
                raise DuplicationRowError(index,'status','Choose Powered On or Powered Off.')
            if not _is_vm(source) and 'status' in row:
                raise DuplicationRowError(index,'status','New physical Devices start as Active.')
            if _is_vm(source):
                host = next((device for device in state['devices'] if device['id'] == record.get('virtualHostId')), None)
                if host:
                    record['virtualPlatform'] = (host.get('typeDetails') or {}).get('hypervisorProduct') or record.get('virtualPlatform', '')
            if record.get('mountType') != 'Rack Mounted':
                for key in ('rackUStart','rackUEnd','rackUHeight','face','rackSide'):
                    record.pop(key,None)
            if record.get('rackId') and not record.get('rackShelfAccessoryId'):
                start, height = record.get('rackUStart'), record.get('rackUHeight')
                if type(start) is not int or type(height) is not int:
                    raise DuplicationRowError(index,'rackUStart','Choose a Start U and positive U Height.')
                record['rackUEnd'] = start + height - 1
            networking = copy.deepcopy(row.get('networking'))
            if networking is not None and (not isinstance(networking,dict) or set(networking) != {'details','reviews'}):
                raise DuplicationRowError(index,'networking','Review the network address inputs.')
            shared_network = empty_network(active, source)
            if shared_network is not None:
                if networking is None:
                    networking = {'details':shared_network, 'reviews':{}}
                actual = network_specifications(networking['details'])
                expected = network_specifications(shared_network)
                if actual['portGroups'] != expected['portGroups'] or (
                        expected['networkInterfaces'] and actual['networkInterfaces'] != expected['networkInterfaces']):
                    raise DuplicationRowError(index,'networking','Shared network specifications must match the source. Edit the source separately.')
            if active.get('portInventory'):
                intent = networking['details'].get('portInventory', {})
                if (not isinstance(intent, dict) or intent.keys() != {'version', 'copyFrom', 'copyGroups'}
                        or intent.get('copyFrom') != source['id']):
                    raise DuplicationRowError(index, 'networking', 'Review the numbered ports on the source Device.')
            drives = [dict(id='new-'+str(uuid.uuid4()), **{key:entry[key] for key in ('name','purpose','capacity','unit') if key in entry})
                      for entry in active.get('typeDetails',{}).get('virtualDrives',[])] if _is_vm(source) else None
            try:
                create_device_in_transaction(connection,actor,record,address_review=row.get('addressReview'),networking=networking,virtual_drives=drives)
            except ValueError as exc:
                message = str(exc) if all(can_access(connection,actor,section) for section in ('Devices','IPAM','Racks')) else 'Check this row’s values and your access before trying again.'
                raise DuplicationRowError(index,'row',message) from None
            ids.append(record['id'])
        connection.execute('INSERT INTO device_duplication_operations VALUES(?,?,?,?,?)',
                           (actor,payload['operationId'],request_digest,json.dumps(ids),int(time.time())))
        connection.commit()
        return {'deviceIds':ids,'completed':True}
    except BaseException:
        connection.rollback()
        raise


# These keys describe the hardware that can be copied for each Device profile.
DETAIL_PROFILES = {'network': ['networkCard', 'networkConnection'],
 'printer': ['printerType', 'networkCard', 'networkConnection', 'printerColour', 'printerDesign'],
 'computer': ['windowsLicence',
              'os',
              'networkCard',
              'networkConnection',
              'processor',
              'graphics',
              'memory',
              'memoryUnit',
              'storage',
              'storageUnit',
              'Swan',
              'MicrosoftOffice',
              'Planet',
              'SpindleSoftware',
              'Preactor',
              'RedLionApp',
              'SalesBase',
              'HelpDesk',
              'ProductionITHelpDeskDashboards',
              'PDA',
              'TMS',
              'PhoneBook',
              'EasyLabel'],
 'server': ['windowsLicence',
            'os',
            'networkCard',
            'networkConnection',
            'processor',
            'graphics',
            'memory',
            'memoryUnit',
            'storage',
            'storageUnit',
            'SwanServer',
            'SQLServer',
            'TMSServer',
            'printserver',
            'keriserver',
            'ActiveDirectory',
            'AntivirusSoftware',
            'DNS',
            'DHCP',
            'ExchangeServer',
            'BackupSoftware',
            'PlanetDB',
            'SystemsDatabaseBackEndTables',
            'PDASystem',
            'raid',
            'driveCount'],
 'nas': ['networkCard',
         'networkConnection',
         'memory',
         'memoryUnit',
         'storage',
         'storageUnit',
         'raid',
         'driveCount',
         'storageType'],
 'phone': ['handsetCount'],
 'ups': ['powerOutlets', 'serialPort', 'usbPort', 'upsRatingVA', 'upsRatingW'],
 'tape': ['networkCard', 'networkConnection', 'driveCount'],
 'camera': ['networkCard', 'networkConnection', 'cameraType', 'powerInput'],
 'ipPhone': ['networkCard', 'networkConnection', 'powerInput'],
 'ap': ['wifiGeneration', 'uplinkSpeed', 'powerInput'],
 'switch': ['portCount', 'networkCard', 'networkConnection'],
 'router': ['portCount', 'networkConnection'],
 'scanner': ['networkCard',
             'networkConnection',
             'scannerType',
             'scannerConnectionMethod',
             'scannerDocumentSize',
             'scannerAdf',
             'scannerDuplex'],
 'pdu': ['pduType', 'pduCurrentRating', 'pduOutletCount']}
TYPE_GROUPS = {'switch': 'switch',
 'router': 'router',
 'firewall': 'network',
 'print servers': 'network',
 'printer': 'printer',
 'scanner': 'scanner',
 'desktop': 'computer',
 'laptop': 'computer',
 'tablet': 'computer',
 'server': 'server',
 'server - virtual': 'server',
 'server - physical': 'server',
 'physical server': 'server',
 'virtual server': 'server',
 'pdu': 'pdu',
 'nas': 'nas',
 'phone system': 'phone',
 'ups': 'ups',
 'tape drive': 'tape',
 'access point': 'ap',
 'ap': 'ap',
 'print server': 'network',
 'wireless access point': 'ap',
 'wireless lan controller': 'network',
 'layer 3 switch': 'network'}
LEGACY_SERVICES = frozenset(['SwanServer', 'SQLServer', 'TMSServer', 'printserver', 'keriserver', 'ActiveDirectory', 'AntivirusSoftware', 'DNS', 'DHCP', 'ExchangeServer', 'BackupSoftware', 'PlanetDB', 'SystemsDatabaseBackEndTables', 'PDASystem'])
