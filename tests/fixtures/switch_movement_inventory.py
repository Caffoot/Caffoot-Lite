"""Fictional switches and canonical equipment movements for focused browser checks."""
import sys, sqlite3, json, time
from datetime import date
from uuid import uuid4
from backend.device_saves import create_device
from backend.stock_intake import receive_stock
from backend.device_stock import device_stock_sources, register_stock_device, reissue_stock_device
from backend.stock_circulation import canonical_device_choice, return_stock, prepare_stock, registered_stock_devices
from backend.staff_directory import save_staff_member
from backend.sessions import login_session
from backend.mfa import code_at
folder,secret=sys.argv[1:]
with sqlite3.connect(folder+'/inventory.sqlite3') as db:
 token=login_session(db,'owner','Visual-Acceptance-Password-2026!',mfa_code=code_at(secret,time.time()))
 db.execute('UPDATE organisation_features SET enabled=1')
 types=json.loads(db.execute("SELECT value_json FROM inventory_settings WHERE key='deviceTypes'").fetchone()[0])
 if 'Layer 3 Switch' not in types: types.append('Layer 3 Switch')
 db.execute("UPDATE inventory_settings SET value_json=? WHERE key='deviceTypes'",(json.dumps(types),))
 for h in [12,18]:
  r=dict(id=f'rack-{h}',name=f'Fictional {h}U Cabinet',location='Server Room',heightU=h)
  db.execute('INSERT INTO inventory_racks(id,record_json,ordinal) VALUES(?,?,?)',(r['id'],json.dumps(r),h))
 db.commit()
 create_device(db,1,dict(id='poe-switch',name='Fictional Access Switch',type='Switch',mountType='Unknown',location='Office',primaryIp='',status='Active',typeDetails={'portCount':'24','networkCard':'Fictional Ethernet','legacyNote':'Preserve'}))
 create_device(db,1,dict(id='layer-switch',name='Fictional Layer 3 Switch',type='Layer 3 Switch',mountType='Unknown',location='Office',primaryIp='',status='Active',typeDetails={'portCount':'10','legacyNote':'Preserve'}))
 # These two sources predate the present placement choices.
 db.execute("UPDATE inventory_devices SET record_json=json_set(record_json,'$.mountType','Desktop') WHERE id IN ('layer-switch','poe-switch')")
 db.commit()
 today=date.today().isoformat()
 receipt=receive_stock(db,1,token,dict(operationId=uuid4().hex,item=dict(category='Laptop',trackingMode='quantity',manufacturer='Fictional',model='History Laptop',sharedSpecifications={}),quantity=1,readyQuantity=1,receivedOn=today,checks=dict(itemsChecked=True,conditionChecked=True)))
 source=device_stock_sources(db,1)['sources'][0]
 register_stock_device(db,1,token,dict(operationId=uuid4().hex,stockItemId=receipt['stockItemId'],version=source['version'],record=dict(id='history-device',name='Fictional History Laptop',type='Laptop',status='Active',mountType='Not Applicable',primaryIp='',location='Office',typeDetails={})))
 person=save_staff_member(db,1,token,dict(firstName='Morgan',lastName='Reed'))
 choice=canonical_device_choice(db,'history-device')
 reissue_stock_device(db,1,token,dict(operationId=uuid4().hex,deviceId='history-device',version=choice['version'],recipientKind='staff',recipientId=person['id'],issuedOn=today,note='Fictional issue'))
 create_device(db,1,dict(id='physical-history',name='Fictional Returned Printer',type='Desktop',mountType='Unknown',primaryIp='',location='Office'))
 choice=canonical_device_choice(db,'physical-history')
 return_stock(db,1,token,dict(operationId=uuid4().hex,deviceId='physical-history',physicalReturnConfirmed=True,version=choice['version'],quantityReturned=1,readyQuantity=0,writeOffQuantity=0,returnedOn=today,checks=dict(cleanedWorking=False,dataPreparationConfirmed=False),writeOffReason='',note='Fictional physical return'))
 held=next(d for d in registered_stock_devices(db) if d['deviceId']=='physical-history')
 prepare_stock(db,1,token,dict(operationId=uuid4().hex,stockUnitId=held['stockUnitId'],version=held['version'],quantity=1,checkedOn=today,checks=dict(cleanedWorking=True,dataPreparationConfirmed=True),note='Prepared fictional device'))
 # Add the remaining canonical movement and shared-department cases for the browser assertions.
 from backend.device_handovers import device_handover_context, reassign_device
 from backend.stock_circulation import write_off_stock
 from backend.device_assignments import assign_devices
 from backend.staff_directory import save_department
 from backend.permissions import create_user
 from backend.http_security import COOKIE_NAME
 from pathlib import Path
 next_person=save_staff_member(db,1,token,dict(firstName='Ellis',lastName='River'))
 handover=device_handover_context(db,1,'history-device')
 reassign_device(db,1,token,dict(operationId=uuid4().hex,deviceId='history-device',version=handover['version'],recipientKind='staff',recipientId=next_person['id'],handedOverOn=today,readyConfirmed=True,checks=dict(cleanedWorking=True,dataPreparationConfirmed=True),note='Fictional handover'))
 choice=canonical_device_choice(db,'physical-history')
 write_off_stock(db,1,token,dict(operationId=uuid4().hex,deviceId='physical-history',version=choice['version'],quantity=1,fromState='ready',writtenOffOn=today,reason='Fictional permanent damage',note='Retain history'))
 department=save_department(db,1,token,dict(name='Fictional Facilities'))
 create_device(db,1,dict(id='department-device',name='Fictional Department Printer',type='Desktop',mountType='Unknown',primaryIp='',location='Office'))
 assign_devices(db,1,token,dict(recipientKind='department',departmentIds=[department['id']],devices=[dict(id='department-device',revision=0)]))
 identities={'cookie':COOKIE_NAME,'staffId':person['id']}
 for name,grants in [('movement-reader',{'Devices':'read','IT Assets':'read','Staff':'read'}),('movement-denied',{'Devices':'deny','IT Assets':'deny','Staff':'deny'})]:
  user=create_user(db,1,name,'Fictional-Test-Password')
  db.execute('UPDATE accounts SET mfa_secret=?,mfa_confirmed=1 WHERE id=?',(secret,user))
  db.executemany('INSERT INTO account_permission_overrides VALUES(?,?,?)',[(user,key,value) for key,value in grants.items()]);db.commit()
  identities[name]=login_session(db,name,'Fictional-Test-Password',mfa_code=code_at(secret,time.time()))
 Path(folder,'movement-sessions.json').write_text(json.dumps(identities))
