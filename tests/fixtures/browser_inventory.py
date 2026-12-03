"""Create disposable fictional browser inventory without historical HTML dependencies."""
from pathlib import Path
import json,sqlite3,time,sys
ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT))
sys.path.insert(0,str(Path(__file__).parent))
from enabled_inventory import enable_inventory_features
from backend.schema import initialise_database
from backend.accounts import bootstrap_first_admin,confirm_admin_mfa
from backend.mfa import code_at
from backend.inventory import stage_inventory
folder=Path(sys.argv[1]);folder.mkdir(parents=True,exist_ok=True)
p=folder/'inventory.sqlite3'
if p.exists():p.unlink()
raw=[{'name': 'Hypervisor-01', 'serial': 'HYP-1001', 'type': 'Server - Physical', 'location': 'Server Room', 'ip': '10.0.10.20', 'status': 'Active', 'mount': 'racked'}, {'name': 'App-VM-01', 'serial': '', 'type': 'Server - Virtual', 'location': 'Server Room', 'ip': '10.0.10.41', 'status': 'Active', 'mount': 'unracked'}, {'name': 'Core-Switch-01', 'serial': 'NW-2048', 'type': 'Switch', 'location': 'Server Room', 'ip': '10.0.10.2', 'status': 'Active', 'mount': 'racked'}, {'name': 'Storage-01', 'serial': 'NAS-0432', 'type': 'NAS', 'location': 'Server Room', 'ip': '10.0.10.30', 'status': 'Maintenance', 'mount': 'racked'}, {'name': 'Reception-PC', 'serial': 'WS-0920', 'type': 'Desktop', 'location': 'Office', 'ip': '10.0.20.55', 'status': 'Active', 'mount': 'unracked'}, {'name': 'Legacy-Test-01', 'serial': '', 'type': 'Server - Physical', 'location': 'Unknown', 'ip': '', 'status': 'Retired', 'mount': 'unracked'}]
devices=[]
for i,d in enumerate(raw):
 r={**d,'id':'visual-device-'+str(i),'primaryIp':d.get('ip',''),'mountType':('Rack Mounted' if d.get('mount')=='racked' else 'Not Applicable' if d['type']=='Server - Virtual' else 'Desktop'),'serialNumber':d.get('serial',''),'typeDetails':{}}
 r.pop('ip',None);r.pop('mount',None)
 if d.get('mount')=='racked':r.update(rackId='rack-0',rackUStart=2+i*3,rackUEnd=2+i*3,rackUHeight=1,face='front')
 if r['name']=='Hypervisor-01':r['typeDetails']={'serverService_Hypervisor':True};r['os']='VMware ESXi'
 if r['name']=='App-VM-01':r['virtualHostId']='visual-device-0';r['isVirtual']=True
 devices.append(r)
subnets=[{'id':'net-'+str(i),'name':name,'cidr':cidr,'gateway':cidr.rsplit('.',1)[0]+'.1','vlan':10+i*10} for i,(name,cidr) in enumerate([('Management','10.0.10.0/24'),('Workstations','10.0.20.0/24'),('Guest','10.0.30.0/24')])]
racks=[{'id':'rack-'+str(i),'name':'Rack '+chr(65+i),'heightU':42,'location':'Server Room','type':'Floor Standing'}for i in range(3)]
state={'devices':devices,'subnets':subnets,'vlans':[],'racks':racks,'rackAccessories':[],'ipAllocations':{d['primaryIp']:{'status':'Assigned','deviceId':d['id'],'hostname':d['name']}for d in devices if d['primaryIp']},'deviceLocations':['Unknown','Server Room','Office'],'deviceTypes':['Server - Physical','Server - Virtual','Desktop','Switch','NAS','Router','Firewall','Unknown']}

profile=sys.argv[2] if len(sys.argv)>2 else 'browser'
if profile not in ('browser','corrections','placement','milestone'):
 from backend.normalisation_pipeline import PUBLISHED_DEFAULTS
 import copy
 state=copy.deepcopy(PUBLISHED_DEFAULTS)
 state.update(devices=[],subnets=[],racks=[],rackAccessories=[],ipAllocations={},deviceLocations=['Unknown'],deviceTypes=['Server - Physical','Server - Virtual','Desktop','Switch','Unknown'])
 if profile.startswith('compatibility'):
  state['deviceLocations']=['Unknown','Office']
  state['subnets']=[dict(id='browser-network',name='Browser Network',kind='network',purpose='LAN',cidr='10.64.20.0/24',gateway='10.64.20.1',vlan=17)]
  state['vlans']=[dict(id='browser-vlan',name='Browser Network',vlanId=17)]
  state['ipAllocations']={'10.64.20.1':dict(status='Reserved',hostname='Gateway')}
  if profile!='compatibility-racks':
   state['racks']=[dict(id='browser-rack',name='Browser Rack',heightU=42,location='Unknown')]
   state['rackAccessories']=[dict(id='browser-patch',name='Browser Patch Panel',type='patch',portCount=24,rackId='browser-rack',face='front',heightU=1,startU=3),dict(id='browser-pdu',name='Browser Vertical PDU',type='pdu_vertical',side='left',rackId='browser-rack',face='front',heightU=5,startU=1)]
   state['devices'].append(dict(id='rack-switch',name='rack-switch',type='Switch',status='Active',mountType='Rack Mounted',rackId='browser-rack',rackUStart=6,rackUEnd=6,rackUHeight=1,face='front',location='Unknown',primaryIp='10.64.20.11',typeDetails={}))
  if profile!='compatibility-editing':
   state['devices'].append(dict(id='browser-device',name='browser-device',type='Desktop',status='Active',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='10.64.20.10',typeDetails={}))
   state['devices'].extend([dict(id='browser-hypervisor',name='browser-hypervisor',type='Server - Physical',status='Active',mountType='Tower / Floor Standing',location='Unknown',primaryIp='10.64.20.12',notes='**Browser note**',typeDetails=dict(serverService_Hypervisor=True,hypervisorProduct='Proxmox VE')),dict(id='browser-vm',name='browser-vm',type='Server - Virtual',status='Active',isVirtual=True,mountType='Not Applicable',virtualHostId='browser-hypervisor',virtualPlatform='Proxmox VE',location='Unknown',primaryIp='10.64.20.13',typeDetails=dict(vmVcpu=2,vmRamGb=8,vmDiskGb=500,vmNicCount=1))])
  for d in state['devices']:
   state['ipAllocations'][d['primaryIp']]=dict(status='Assigned',deviceId=d['id'],hostname=d['name'])
  state['ipAllocations']['10.64.20.15']=dict(status='Reserved',hostname='spare-address',notes='Independent reservation')
if profile=='placement':
 from backend.normalisation_pipeline import PUBLISHED_DEFAULTS
 import copy
 state=copy.deepcopy(PUBLISHED_DEFAULTS)
 state.update(devices=[dict(id='mounted',name='Mounted Switch',type='Switch',mountType='Rack Mounted',rackId='rack',rackUStart=2,rackUEnd=2,rackUHeight=1,face='rear',location='Original Rack Name',primaryIp='10.0.0.10'),dict(id='shelf',name='Shelf Printer',type='Printer',mountType='Tabletop / Shelf Mounted',rackId='rack',rackShelfAccessoryId='shelf-a',rackUStart=None,rackUEnd=None,rackUHeight=None,face=None,location='Original Shelf Location',primaryIp=''),dict(id='inside',name='Basic Inside',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='10.0.0.20',primaryIpMode='basic'),dict(id='inside-second',name='Basic Choice',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='10.0.0.21',primaryIpMode='basic'),dict(id='outside',name='Basic Outside',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='192.0.2.10',primaryIpMode='basic'),dict(id='blank',name='No IP',type='Printer',mountType='Tabletop / Shelf Mounted',location='Office',primaryIp='')],subnets=[dict(id='lan',name='Office LAN',kind='network',purpose='LAN',cidr='10.0.0.0/24',gateway='10.0.0.1')],racks=[dict(id='rack',name='Network Rack',location='Rack Room',heightU=12),dict(id='rack-b',name='Second Rack',location='Second Rack Room',heightU=12)],rackAccessories=[dict(id='shelf-a',type='shelf',rackId='rack',name='Printer Shelf',face='front',startU=4,heightU=1),dict(id='shelf-b',type='shelf',rackId='rack-b',name='Second Shelf',face='front',startU=5,heightU=1)],ipAllocations={'10.0.0.10':dict(status='Assigned',deviceId='mounted',hostname='Mounted Switch',notes='Keep'),'10.0.0.20':dict(status='Available',hostname='',notes='Preserve address note')},deviceLocations=['Unknown','Office','Original Rack Name','Original Shelf Location'])
with sqlite3.connect(p) as db:
 initialise_database(db)

 if profile=='browser':enable_inventory_features(db)
 user,secret=bootstrap_first_admin(db,'owner','Visual-Acceptance-Password-2026!')
 confirm_admin_mfa(db,user,code_at(secret,time.time()))
 stage_inventory(db,state)
 if profile=='import':
  from backend.permissions import create_user
  create_user(db,user,'editor','Fictional-Editor-Password-2026!')
 if profile=='corrections':
  db.execute("UPDATE organisation_features SET enabled=1 WHERE feature='it_assets'")
  for feature in ('it_assets','equipment_lifecycle','suppliers'):
   event=dict(at='2026-11-26T09:00:00Z',actor='Fictional Administrator',outcome='Succeeded',reason='Optional feature setting changed',changes=[dict(kind='Settings',action='Updated',label=feature,fields=['Enabled'],before=dict(enabled=False),after=dict(enabled=True))])
   db.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)',(json.dumps(event),))
  event['changes'][0]['recordSubject']=dict(kind='Settings',id='feature:suppliers',name='Recorded Supplier Feature Name')
  db.execute('INSERT INTO inventory_change_history(record_json) VALUES(?)',(json.dumps(event),))
 if profile=='placement':
  from backend.permissions import create_user
  from backend.sessions import login_session
  from backend.request_auth import csrf_for_session
  from backend.http_security import COOKIE_NAME
  owner=user
  token=login_session(db,'owner','Visual-Acceptance-Password-2026!',mfa_code=code_at(secret,time.time()))
  result=dict(cookie=COOKIE_NAME,owner=token,csrf=csrf_for_session(token))
  for name,grants in [('editor',{'Devices':'edit'}),('ipam',{'IPAM':'read'}),('both',{'Devices':'read','IPAM':'read'}),('racks',{'Racks':'read'})]:
   user=create_user(db,owner,name,'Fictional-Test-Password')
   db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,user))
   db.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',[(user,key,value) for key,value in grants.items()]);db.commit()
   result[name]=login_session(db,name,'Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
  (folder/'placement-sessions.json').write_text(json.dumps(result))
 if profile=='milestone':
  from backend.permissions import create_user
  db.execute("UPDATE organisation_features SET enabled=1")
  db.commit()
  reader=create_user(db,1,'batch2-reader','Fictional-Reader-Password-2026!')
  db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,reader))
  db.execute("INSERT INTO account_permission_overrides VALUES(?,'Devices','read')",(reader,))
  db.commit()
(folder/'test-credentials.json').write_text(json.dumps({'username':'owner','password':'Visual-Acceptance-Password-2026!','secret':secret}))
