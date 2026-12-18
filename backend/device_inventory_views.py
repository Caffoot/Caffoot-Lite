"""Store personal filter choices and resolve them against current authorised options."""
import json
import re
import unicodedata
import uuid
from pathlib import Path

from .device_duplication import SERVICE_KEYS
from .inventory import SETTINGS, reconstruct_inventory
from .inventory_completeness import is_retired_device, meaningful_location
from .inventory_projection import project_inventory_response
from .connected_device_types import CONNECTED_DEVICE_TYPES
from .normalisation_pipeline import PUBLISHED_DEFAULTS
from .permissions import can_access
from .sessions import session_account

FILTER_KEYS = {'version','search','type','status','location','assignment','mounting',
               'os','service','missing','hardware','sort'}
SORTS = {field+'-'+direction for field in ('name','type','location','ip') for direction in ('asc','desc')}


class InventoryViewConflict(ValueError):
    """A stale or malformed preference must be reloaded without overwriting it."""


class InventoryViewInputError(ValueError):
    def __init__(self, field, message):
        super().__init__(message)
        self.field=field


def view_text(value, maximum, *, nonblank=False):
    if not isinstance(value,str) or len(value)>maximum or any(unicodedata.category(char)=='Cc' for char in value) or nonblank and not value.strip():
        raise ValueError('Enter valid view text within the supported length.')
    return value


def view_name(value):
    if not isinstance(value,str):raise ValueError('Enter a view name.')
    value=view_text(value.strip(),100,nonblank=True)
    if value.casefold()=='all devices':
        raise ValueError('All Devices is reserved. Choose another view name.')
    return value


def filter_structure(value):
    if not isinstance(value,dict) or set(value)!=FILTER_KEYS or type(value['version']) is not int or value['version']!=1:
        raise ValueError('Use the supported inventory filter format.')
    for key in ('search','type','status','location','os','service'):
        view_text(value[key],1000 if key=='search' else 200)
    if value['search']!=value['search'].strip():
        raise ValueError('Trim the saved search text.')
    for key,options in (('assignment',{'','assigned','unassigned','dhcp'}),('mounting',{'','racked','unracked'}),
                        ('missing',{'','ip','type','location','needs-attention'}),('sort',SORTS)):
        if not isinstance(value[key],str) or value[key] not in options:
            raise ValueError('Choose a supported '+key+' filter.')
    hardware=value['hardware']
    if hardware is not None:
        if not isinstance(hardware,dict) or set(hardware)!={'field','value'} or hardware['field'] not in ('manufacturer','model','mountType'):
            raise ValueError('Choose a supported hardware filter.')
        view_text(hardware['value'],200,nonblank=True)
    return value


def unique_view_fields(pairs):
    result={}
    for key,value in pairs:
        if key in result:raise ValueError('Duplicate inventory view field.')
        result[key]=value
    return result


def stored_views(connection,actor):
    row=connection.execute('SELECT revision,selected_view_id,views_json FROM device_inventory_view_preferences WHERE account_id=?',(actor,)).fetchone()
    if row is None:return {'revision':0,'selectedViewId':None,'views':[]}
    try:
        revision,selected,raw=row
        views=json.loads(raw,object_pairs_hook=unique_view_fields)
        if type(revision) is not int or revision<0 or not isinstance(views,list) or len(views)>25:raise ValueError()
        names,identities=set(),set()
        for view in views:
            if not isinstance(view,dict) or set(view)!={'id','name','filters'}:raise ValueError()
            identity=view['id']
            if not isinstance(identity,str) or str(uuid.UUID(identity))!=identity or identity in identities:raise ValueError()
            name=view_name(view['name'])
            if name!=view['name'] or name.casefold() in names:raise ValueError()
            names.add(name.casefold());identities.add(identity);filter_structure(view['filters'])
        if selected is not None and (not isinstance(selected,str) or selected not in identities):raise ValueError()
        return {'revision':revision,'selectedViewId':selected,'views':views}
    except (ValueError,TypeError,KeyError,AttributeError):
        raise InventoryViewConflict('Saved views could not be read. Reload or ask an administrator to recover the original preferences; they have not been reset.') from None


def current_view_options(connection,actor):
    state=reconstruct_inventory(connection)
    projected=project_inventory_response(connection,actor,{
        'devices':state['devices'],'racks':state['racks'],'rackAccessories':state['rackAccessories'],
        'subnets':state['subnets'],'settings':{key:state[key] for key in SETTINGS if key in state}})
    devices=projected.get('devices',[]);settings=projected.get('settings',{})
    options={key:set() for key in ('type','status','location','os','service','manufacturer','model','mountType')}
    options['type'].update(settings.get('deviceTypes',[]));options['location'].update(settings.get('deviceLocations',[]))
    renamed=set(projected.get('deviceTypeAvailability',{}).get('renamed',[]))
    options['type'].update(kind for kind in (*PUBLISHED_DEFAULTS['deviceTypes'], *CONNECTED_DEVICE_TYPES) if kind not in renamed)
    options['status'].update(('Active','Maintenance','Retired','Powered On','Powered Off'))
    for device in devices:
        details=device.get('typeDetails') or {};virtual=device.get('isVirtual') is True or device.get('type') in ('Server - Virtual','Virtual Machine')
        options['type'].add(device.get('type') or 'Unknown');options['location'].add(device.get('location') or 'Unknown')
        status=device.get('status') or ('Not recorded' if virtual else 'Active')
        options['status'].add(status if not virtual or status in ('Powered On','Powered Off') else status+' (historical VM status)')
        hypervisor=device.get('type')=='Server - Physical' and (details.get('serverService_Hypervisor') is True or device.get('serverService_Hypervisor') is True)
        options['os'].add(str((details.get('hypervisorProduct') if hypervisor else details.get('softwarePlatform') or details.get('os')) or '').strip() or 'Not Recorded')
        for key in ('manufacturer','model','mountType'):
            value=device.get(key)
            if key=='mountType':
                value='On A Shelf' if value=='Tabletop / Shelf Mounted' and device.get('rackShelfAccessoryId') else {'Desktop':'Free Standing','Under-Desk Mounted':'Under A Desk','Shelf Mounted':'On A Shelf','Tower / Floor Standing':'Floor Standing'}.get(value,value)
            options[key].add(str(value or '').strip() or 'Not Recorded')
    catalogue=json.loads((Path(__file__).resolve().parents[1]/'interface/installed-software-catalogue.json').read_text())
    software=settings.get('installedSoftware',[]);services=settings.get('serverFunctions',[])
    options['service'].update(key for device in devices for key,value in (device.get('typeDetails') or {}).items() if value is True and key in catalogue['legacyLabels'])
    options['service'].update(row['key'] for row in software+services if not row.get('archived'))
    options['service'].update(SERVICE_KEYS-{row['key'] for row in services})
    overrides={row['key'] for row in software};labels={str(row.get('label','')).casefold() for row in software}
    for row in catalogue['suggestions']:
        key='catalogSoftware_'+re.sub(r'[^a-z0-9]+','_',row['name'].lower()).strip('_')
        if key not in overrides and row['name'].casefold() not in labels:options['service'].add(key)
    return options,projected


def unavailable_filters(filters,options,state,connection,actor):
    unavailable=[key for key in ('type','status','location','os','service') if filters[key] and filters[key] not in options[key]]
    hardware=filters['hardware']
    if hardware and hardware['value'] not in options[hardware['field']]:unavailable.append('hardware')
    if filters['assignment'] in ('assigned','unassigned') and not can_access(connection,actor,'IPAM'):unavailable.append('assignment')
    if filters['mounting'] and not can_access(connection,actor,'Racks'):unavailable.append('mounting')
    if filters['missing'] in ('location','needs-attention') and not can_access(connection,actor,'Racks') and any(
            not is_retired_device(device) and not meaningful_location(device.get('location')) and
            (device.get('rackId') or device.get('rackShelfAccessoryId')) for device in state.get('devices', [])):
        unavailable.append('missing')
    return unavailable


def present_views(connection,actor,document):
    options,state=current_view_options(connection,actor)
    return {**document,'views':[{**view,'unavailable':unavailable_filters(view['filters'],options,state,connection,actor)} for view in document['views']]}


def require_view_access(connection,actor,token):
    if session_account(connection,token)!=actor or not can_access(connection,actor,'Devices'):
        raise PermissionError('Current Devices read access required')


def read_inventory_views(connection,actor,token):
    connection.execute('BEGIN')
    try:
        require_view_access(connection,actor,token)
        result=present_views(connection,actor,stored_views(connection,actor));connection.commit();return result
    except BaseException:connection.rollback();raise


def save_inventory_view(connection,actor,token,payload):
    fields={'create':{'name','filters'},'update':{'viewId','filters'},'rename':{'viewId','name'},'delete':{'viewId'},'select':{'viewId'}}
    if not isinstance(payload,dict) or not isinstance(payload.get('operation'),str) or payload['operation'] not in fields or set(payload)!=fields[payload['operation']]|{'operation','expectedRevision'} or type(payload['expectedRevision']) is not int or payload['expectedRevision']<0:
        raise ValueError('Use a supported view operation and current revision.')
    connection.execute('BEGIN IMMEDIATE')
    try:
        require_view_access(connection,actor,token)
        document=stored_views(connection,actor)
        if document['revision']!=payload['expectedRevision']:raise InventoryViewConflict('Saved views changed. Reload the current list before applying this action again.')
        operation=payload['operation'];views=document['views'];view=None
        if 'viewId' in payload and payload['viewId'] is not None:
            view=next((view for view in views if view['id']==payload['viewId']),None)
            if view is None:raise ValueError('Choose one of your current saved views.')
        if operation not in ('create','select') and view is None:raise ValueError('Choose a saved view.')
        if 'name' in payload:
            try:name=view_name(payload['name'])
            except ValueError as exc:raise InventoryViewInputError('name',str(exc)) from None
            if any(item['name'].casefold()==name.casefold() and item is not view for item in views):raise InventoryViewInputError('name','That view name is already used. Choose another name.')
        if 'filters' in payload:
            try:filters=filter_structure(payload['filters'])
            except ValueError as exc:raise InventoryViewInputError('filters',str(exc)) from None
            options,state=current_view_options(connection,actor)
            if unavailable_filters(filters,options,state,connection,actor):raise InventoryViewInputError('filters','A selected filter is unavailable. Choose currently available options before saving.')
        if operation=='create':
            if len(views)>=25:raise ValueError('You can save up to 25 personal views. Delete an unused view first.')
            view={'id':str(uuid.uuid4()),'name':name,'filters':filters};views.append(view);document['selectedViewId']=view['id']
        elif operation=='update':view['filters']=filters
        elif operation=='rename':view['name']=name
        elif operation=='delete':
            views.remove(view)
            if document['selectedViewId']==view['id']:document['selectedViewId']=None
        elif operation=='select':document['selectedViewId']=view['id'] if view else None
        document['revision']+=1
        connection.execute('''INSERT INTO device_inventory_view_preferences VALUES(?,?,?,?)
            ON CONFLICT(account_id) DO UPDATE SET revision=excluded.revision,selected_view_id=excluded.selected_view_id,views_json=excluded.views_json''',
            (actor,document['revision'],document['selectedViewId'],json.dumps(views,ensure_ascii=False,allow_nan=False)))
        result=present_views(connection,actor,document);connection.commit();return result
    except BaseException:connection.rollback();raise
