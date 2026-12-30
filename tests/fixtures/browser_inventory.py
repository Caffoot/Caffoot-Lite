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
profile=sys.argv[2] if len(sys.argv)>2 else 'browser'
if profile not in ('browser', 'placement'):
 raise ValueError('Unknown browser inventory profile: ' + profile)
if profile=='browser':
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
else:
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
 if profile=='placement':
  from backend.permissions import create_user
  from backend.sessions import APPLICATION_RELEASE, activate_application_release, login_session
  # The fixture represents an installation already running this release.
  activate_application_release(db, APPLICATION_RELEASE)
  from backend.request_auth import csrf_for_session
  from backend.http_security import COOKIE_NAME
  owner=user
  token=login_session(db,'owner','Visual-Acceptance-Password-2026!',mfa_code=code_at(secret,time.time()))
  result=dict(cookie=COOKIE_NAME,owner=token,csrf=csrf_for_session(token))
  for name,grants in [('editor',{'Devices':'edit'}),('ipam',{'IPAM':'read'}),('both',{'Devices':'read','IPAM':'read'}),('racks',{'Racks':'read'}),('rackEditor',{'Racks':'edit'})]:
   user=create_user(db,owner,name,'Fictional-Test-Password')
   db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,user))
   db.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',[(user,key,value) for key,value in grants.items()]);db.commit()
   result[name]=login_session(db,name,'Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
  (folder/'placement-sessions.json').write_text(json.dumps(result))
(folder/'test-credentials.json').write_text(json.dumps({'username':'owner','password':'Visual-Acceptance-Password-2026!','secret':secret}))
