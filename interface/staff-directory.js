/* Show Staff Member and Department screens using the agreed layout.
   This module holds presentation state only; the server owns identity and access. */
'use strict';
(function(){
  let staff=[],departments=[],managedDepartments=[];
  let currentStaffId=null,searchText='',statusFilter='all',createLoginIntent=false;
  let mode='list',config=null,loaded=false,loading=false,directoryLoadFailed=false,activeSection='staff';
  let currentDepartmentId=null,departmentTab='overview',departmentDetails=null,departmentRequest=0;
  const displayDeviceType=name=>window.caffootPublicDeviceTypeName?.(name) ?? (name==='Server - Physical'?'Server':name==='Server - Virtual'?'Virtual Machine':name);
  const displayName=record=>[record.firstName,record.lastName].filter(Boolean).join(' ')||'Name Not Recorded';
  const departmentName=id=>departments.find(item=>item.id===id)?.name||'No Department';
  const isAdministrator=()=>!!config?.admin;
  const canReadStaff=()=>!!config?.rights?.staffMembers?.read;
  const canEditStaff=()=>!!config?.rights?.staffMembers?.edit;
  const canReadDepartments=()=>!!config?.rights?.departments?.read;
  const canEditDepartments=()=>!!config?.rights?.departments?.edit;
  function icon(name){return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><use href="#i-'+name+'"/></svg>';}
  function button(label,action,id='',primary=false){return '<button class="btn'+(primary?' primary':'')+'" type="button" data-staff-action="'+action+'" data-id="'+escapeHtml(id)+'">'+label+'</button>';}
  function badge(label,colour='dark'){return '<span class="badge '+colour+'">'+label+'</span>';}
  function header(title,description,action=''){
    return '<div class="section-page-header"><div class="header"><div><h1>'+escapeHtml(title)+'</h1><p>'+escapeHtml(description)+'</p></div>'+(action?'<div class="record-page-actions">'+action+'</div>':'')+'</div></div>';
  }
function renderStaffDirectory() {
  const query=searchText.trim().toLowerCase();
  const visible=staff.filter(record=>(!query||[record.firstName,record.lastName,departmentName(record.departmentId),isAdministrator()?record.username:''].join(' ').toLowerCase().includes(query))&&(statusFilter==='all'||String(record.active)===statusFilter));
  const rows=visible.map(record=>`<div class="userrow" data-staff-id="${record.id}"><div class="who">${contextualProfileAvatar(displayName(record),record.hasPhoto?'/api/staff-members/'+encodeURIComponent(record.id)+'/photo':'',record.firstName?.slice(0,1)||'?')}<div style="min-width:0"><h3 class="username directory-record-name">${escapeHtml(displayName(record))}</h3><div class="userdesc">${isAdministrator()&&record.username?'Username: '+escapeHtml(record.username):record.firstName||record.lastName?'Staff Member':'Migrated Record · Details Blank'}</div></div></div><div class="role-cell">${escapeHtml(departmentName(record.departmentId))}${departments.find(item=>item.id===record.departmentId)?.archived?'<div class="userdesc">Archived · Membership Retained</div>':''}</div><div class="mfa-cell staff-list-status">${isAdministrator()?badge(record.accountId?'Linked Login':'No Login',record.accountId?'blue':'dark'):escapeHtml(record.jobTitle||'—')}${badge(record.active?'Active':'Left Company',record.active?'green':'red')}</div><div class="permissions-cell"><div class="userdesc">${escapeHtml(record.email||'No Email Recorded')}</div><div class="userdesc">${escapeHtml(record.location||'')}</div></div><div class="actions record-row-actions">${button('View Details','staff-details',record.id)}${canEditStaff()?button('Edit','staff-edit',record.id):''}</div></div>`).join('');
  return header('Staff Members','Manage Staff profiles and optional Caffoot logins.',canEditStaff()?button('+ Add Staff Member','staff-add','',true):'')+`<div class="users-list-shell section active staff-directory-list"><div class="toolbar"><div class="filters"><div class="field search"><label for="staff-directory-search">Find A Staff Member</label><input class="input" id="staff-directory-search" type="search" placeholder="Search by ${isAdministrator()?'name, username or department':'name or department'}…" value="${escapeHtml(searchText)}"></div><div class="field filter"><label for="staff-directory-status">Staff Status</label><select class="input" id="staff-directory-status"><option value="all">All Statuses</option><option value="true" ${statusFilter==='true'?'selected':''}>Active</option><option value="false" ${statusFilter==='false'?'selected':''}>Left Company</option></select></div></div></div><div class="card users-list-card"><div class="users-list-table-scroll"><div class="list-header"><span>Staff Member</span><span>Department</span><span>${isAdministrator()?'Login &amp; Status':'Job Title &amp; Status'}</span><span>Contact &amp; Location</span><span>Actions</span></div><div id="staff-directory-rows">${rows||'<p class="cardpad">No matching Staff Members.</p>'}</div></div><div class="list-footer" role="status">Showing ${visible.length} of ${staff.length} ${staff.length === 1 ? 'staff member' : 'staff members'}</div></div></div>`;
}
function detailRow(label,value) {return `<div class="info-row"><label>${label}</label><b>${escapeHtml(value||'Not Recorded')}</b></div>`;}
function renderStaffDetails() {
  const record=staff.find(item=>item.id===currentStaffId);
  return header('Staff Details',displayName(record),button('Back To Staff Members','staff-back')+(canEditStaff()?button('Edit Staff Member','staff-edit',record.id,true):''))+`<section class="section active"><div class="section-heading"><div><h2>${escapeHtml(displayName(record))}</h2><p>${escapeHtml(departmentName(record.departmentId))}</p></div>${badge(record.active?'Active':'Left Company',record.active?'green':'red')}</div><div class="two-col"><div class="card cardpad"><h3 class="cardtitle">Personal Details</h3>${detailRow('First Name',record.firstName)}${detailRow('Surname',record.lastName)}${detailRow('Email Address',record.email)}${detailRow('Telephone',record.telephone)}</div><div class="card cardpad"><h3 class="cardtitle">Organisation</h3>${detailRow('Department',departmentName(record.departmentId))}${detailRow('Job Title',record.jobTitle)}${detailRow('Location',record.location)}<p class="formhint">Left Company disables a linked login and ends its sessions. Equipment and historical records are retained. Reactivation leaves the login disabled.</p></div></div>${isAdministrator()?renderStaffLogin(record):''}<div class="record-details-actions">${canEditStaff()&&record.canChangeEmploymentStatus!==false?button(record.active?'Mark As Left Company':'Reactivate','staff-status',record.id,!record.active):''}</div>${window.caffootEquipment.staffPlaceholder(record)}</section>`;
}
function renderStaffLogin(record) {
  const account=config.accountList().find(item=>item.id===record.accountId);
  const status=account?(account.active?'Active':'Disabled'):'';
  const roles=account?.accessDetails?.roles.map(role=>role.name+(role.enabled?'':' · Disabled')).join(', ');
  const details=record.accountId
    ?detailRow('Username',record.username)+detailRow('Account Status',status)+detailRow('Authenticator',account?config.accountMfaLabel(account):'')+
      detailRow('Assigned Roles',roles)+'<div class="record-details-actions staff-permissions-action">'+button('Manage Permissions','manage-login',record.id)+'</div>'
    :'<p class="sub">This Staff Member has no Caffoot login.</p><div class="record-details-actions">'+button('Create Login','staff-create-login',record.id)+'</div>';
  return '<div class="card cardpad staff-login-details"><h3 class="cardtitle">Caffoot Login</h3>'+details+'</div>';
}
function staffRecordedFieldError(name,feedback){
  return (Array.isArray(feedback)?feedback:[feedback]).find(error=>error?.name===name);
}
function staffFieldErrorMarkup(name, feedback) {
  const error=staffRecordedFieldError(name,feedback);
  return error?'<small class="staff-field-error" id="'+escapeHtml(error.id||'staff-field-error')+'" data-validation-message data-staff-error-field="'+escapeHtml(name)+'" data-validation="'+escapeHtml(error.validation||'server')+'" role="alert">'+escapeHtml(error.message)+'</small>':'';
}
function staffFieldErrorAttributes(name, feedback, description='') {
  const error=staffRecordedFieldError(name,feedback);
  const describedBy=[description,error?(error.id||'staff-field-error'):''].filter(Boolean).join(' ');
  return (error?' aria-invalid="true" data-validation-invalid':'')+(describedBy?' aria-describedby="'+escapeHtml(describedBy)+'"':'');
}
function field(label, name, fieldId, value = '', type = 'text', required = false, help = '', markRequired = required, feedback = null) {
  return `<div class="field record-form-field"><label for="${fieldId}">${label}${markRequired ? ' *' : ['email','jobTitle','telephone','location'].includes(name) ? ' <span class="optional">Optional</span>' : ''}</label><input class="input" id="${fieldId}" name="${name}" type="${type}" value="${escapeHtml(value)}" ${required ? 'required' : ''} ${type === 'password' ? 'autocomplete="new-password"' : ''}${staffFieldErrorAttributes(name,feedback)}>${staffFieldErrorMarkup(name,feedback)}${help ? '<small class="field-help">' + help + '</small>' : ''}</div>`;
}
function sharedStaffField(label,name,fieldId,record,draft,type='text',required=false) {
  const conflict=isAdministrator()&&record.profileConflicts?.[name];
  if(!conflict)return field(label,name,fieldId,record[name],type,required,'',required,draft?.fieldError);
  const selected=draft?.values['resolve-'+name]||'';
  return `<div class="field record-form-field">
    <label for="staff-resolve-${name}">${label} · Resolve Difference</label>
    <div class="field-help" id="staff-saved-${name}"><div>Staff: <strong>${escapeHtml(conflict.staff||'Blank')}</strong></div><div>Account: <strong>${escapeHtml(conflict.account||'Blank')}</strong></div></div>
    <select class="input" id="staff-resolve-${name}" name="resolve-${name}"${staffFieldErrorAttributes('resolve-'+name,draft?.fieldError,'staff-saved-'+name)}><option value="">Leave Both Values Unchanged</option><option value="staff" ${selected==='staff'?'selected':''}>Keep Staff Value</option><option value="account" ${selected==='account'?'selected':''}>Keep Account Value</option></select>${staffFieldErrorMarkup('resolve-'+name,draft?.fieldError)}
  </div>`;
}
function equipmentAccessGuidance(active){
  return (active?'Equipment can be assigned to eligible staff members. Access to tickets is governed by the linked account and its permissions.':'Existing equipment assignments are retained for tracking and return. New equipment assignments are unavailable while this staff member is marked as Left Company.')+' Use Return Equipment to record physical returns.';
}
function staffDepartmentOptions(selected,membership){
  const options=departments.filter(item=>!item.archived||item.id===membership||item.id===selected).map(item=>{
    // Keep a rejected selection in the draft without offering it as a new membership.
    const unavailable=item.archived&&item.id!==membership;
    const suffix=unavailable?' · Archived':item.archived?' · Archived · Existing Membership':'';
    return `<option value="${escapeHtml(item.id)}" ${item.id===selected?'selected':''} ${unavailable?'hidden':''}>${escapeHtml(item.name+suffix)}</option>`;
  });
  return '<option value="">No Department</option>'+options.join('');
}
function renderStaffForm(record, createLogin=false, draft=null) {
  const membership=record?.departmentId;
  const editing=!!record;
  record=record||{firstName:'',lastName:'',email:'',departmentId:null,jobTitle:'',telephone:'',location:'',active:true,accountId:null};
  if(draft){
    record={...record,...draft.values,departmentId:draft.values.departmentId||null,active:Object.hasOwn(draft.values,'active')?draft.values.active==='true':record.active,revision:draft.revision};
    createLogin=draft.createLogin;
  }
  const staffField=(label,name,id,value,type='text',required=false,help='',markRequired=required)=>field(label,name,id,value,type,required,help,markRequired,draft?.fieldError);
  const cardHeading=(title,description,symbol,colour='')=>`<div class="card-head"><span class="iconwrap ${colour}">${icon(symbol)}</span><div><h3>${title}</h3><p class="sub">${description}</p></div></div><div class="divider"></div>`;
  const personal=`<div class="card card-padded staff-details-card">${cardHeading('Personal Details','Basic information about the person, whether or not they sign in.','users')}<div class="staff-fields">
    <div class="staff-span-two aligned-field-row staff-aligned-fields">${sharedStaffField('First Name','firstName','staff-form-first-name',record,draft,'text',!editing)}${sharedStaffField('Surname','lastName','staff-form-surname',record,draft,'text',!editing)}</div>
    <div class="staff-span-two aligned-field-row staff-aligned-fields"><div class="field record-form-field"><label for="staff-form-department">Department <span class="optional">Optional</span></label><select class="input" id="staff-form-department" name="departmentId"${staffFieldErrorAttributes('departmentId',draft?.fieldError)}>${staffDepartmentOptions(record.departmentId,membership)}</select>${staffFieldErrorMarkup('departmentId',draft?.fieldError)}</div><div class="field record-form-field"><label for="staff-form-employment-status">Staff Status</label><select class="input" id="staff-form-employment-status" name="active" ${record.canChangeEmploymentStatus===false?'disabled':''}${staffFieldErrorAttributes('active',draft?.fieldError,'staff-status-guidance')}><option value="true" ${record.active?'selected':''}>Active</option><option value="false" ${!record.active?'selected':''}>Left Company</option></select>${staffFieldErrorMarkup('active',draft?.fieldError)}</div></div>
    <small class="field-help staff-span-two staff-status-guidance" id="staff-status-guidance">Left Company disables a linked login. Reactivation does not enable it. Linked Staff status changes require administrator authority and Staff Members Edit.</small>
    <div class="staff-span-two aligned-field-row staff-aligned-fields">${staffField('Job Title','jobTitle','staff-form-job-title',record.jobTitle)}${staffField('Location','location','staff-form-location',record.location)}</div>
    <div class="staff-span-two aligned-field-row staff-aligned-fields">${sharedStaffField('Email Address','email','staff-form-email',record,draft,'email')}${staffField('Telephone Number','telephone','staff-form-telephone',record.telephone,'tel')}</div>
    ${editing&&!record.firstName&&!record.lastName?'<p class="formhint staff-span-two">This migrated record has blank names. Keep missing details blank until known.</p>':''}
    <p class="formhint staff-span-two">Email Address, Department, Job Title, Telephone Number and Location are optional. Archived Departments cannot be selected for new membership.</p>
  </div></div>`;
  const usernameFeedback=draft?.usernameFeedback;
  let loginContent;
  if(!isAdministrator())loginContent='<div class="staff-restricted">'+badge('Staff Directory Access Only','amber')+'<p>Creating or managing Caffoot logins is restricted to authorised administrators. You can maintain permitted Staff details. Ask an administrator to change the email address for a linked login.</p></div>';
  else if(record.accountId)loginContent=`<div class="linked-account">${badge('Linked Account','green')}<strong>${escapeHtml(record.username||'Account Recorded')}</strong><p>First name, surname and email are shared with the account. Manage account access from Staff Details.</p></div>`;
  else loginContent=`<label class="switch-row-staff" for="staff-create-login"><span><strong>Create Caffoot Login</strong><small>Only create a login if this person needs to sign in.</small></span><span class="switch-control"><input type="checkbox" id="staff-create-login" ${createLogin?'checked':''} aria-controls="staff-login-fields"><span class="switch-slider" aria-hidden="true"></span></span></label>
    <div class="staff-account-fields" id="staff-login-fields" ${createLogin?'':'hidden'}><div class="divider"></div>
    ${staffField('Username','username','staff-form-username',draft?.values.username||'','text',createLogin,
      '<span id="staff-username-error" role="alert" data-validation-message'+(usernameFeedback?' data-validation="'+escapeHtml(usernameFeedback.validation)+'"':' hidden')+'>'+escapeHtml(usernameFeedback?.message||'')+'</span>A unique username used to sign in.',true).replace('id="staff-form-username"',usernameFeedback?'id="staff-form-username" aria-invalid="true" data-validation-invalid aria-describedby="staff-username-error"':'id="staff-form-username"')}
    <div class="aligned-field-row staff-aligned-fields staff-password-row">${staffField('Initial Password','password','staff-form-initial-password','','password',createLogin,'Share the password using a secure channel.',true)}
    ${staffField('Confirm Initial Password','confirmPassword','staff-form-confirm-initial-password','','password',createLogin,'',true)}</div>
    <div class="staff-role-note"><span class="role-name">Staff Member</span><strong>Default Role</strong><p>The baseline role is assigned to every new ordinary login. It does not grant general Devices, IT Assets, IPAM or Network Racks access.</p><p>After saving, use Manage Permissions in Staff Details to review individual access.</p></div>
    <div class="staff-mfa-hint"><strong>MFA And Security</strong><p>Existing password, MFA and account safeguards still apply. Any enabled additional role requires MFA.</p></div></div>`;
  const login=`<div class="card card-padded staff-login-card">${cardHeading('Caffoot Login','Optional account access, managed using the existing permissions system.','shield','orange')}${loginContent}</div>`;
  const guidance='<div class="card card-padded staff-security-summary"><h3>Equipment And Ticket Access</h3><p class="sub">A Staff record can hold equipment assignments without a login. A linked login later provides only the personal access allowed by the baseline Staff Member role.</p><div class="divider"></div><div class="staff-quickpoints"><div><span class="point-dot"></span><span>Assigned equipment stays linked to this Staff Member.</span></div><div><span class="point-dot"></span><span>Eligible linked users can use My Equipment and, when Service Desk is enabled, My Tickets or Department Tickets for permitted equipment.</span></div><div><span class="point-dot"></span><span>No automatic IT inventory permission or department-based grant.</span></div></div><p class="formhint" id="staff-equipment-access-guidance" style="margin-top:14px">'+equipmentAccessGuidance(record.active)+'</p></div>';
  return header(editing?'Edit Staff Member':'Add Staff Member','A Staff profile does not require a Caffoot login.',button('Back To Staff Members','staff-back'))+`<section class="section active staff-mode-view"><form id="staff-record-form" class="aligned-record-form" data-id="${record.id||''}" data-revision="${escapeHtml(record.revision||'')}" autocomplete="off"><div class="staff-main-grid">${personal}<div class="staff-side-stack">${login}${guidance}</div></div><div class="staff-actions"><p>Save the Staff record and optional login together.</p><div class="staff-action-buttons">${button('Cancel','staff-back')}<button class="btn primary" type="submit">Save Staff Member</button></div></div>${draft?.feedback||'<p class="formhint" id="staff-form-feedback" role="status"></p>'}</form></section>`;
}

function renderDepartments() {
  return header('Departments','Group staff and share equipment with a department.',canEditDepartments()?button('+ Add Department','department-add','',true):'')+`<section class="section active"><div class="card users-list-card"><div class="users-list-table-scroll"><div class="list-header"><span>Department</span><span>Status</span><span>Membership</span><span>Availability</span><span>Manage</span></div>${departments.map(item=>`<div class="userrow"><div class="who"><span class="initial" aria-hidden="true">${escapeHtml(item.name.slice(0,1))}</span><div style="min-width:0"><h3 class="username directory-record-name">${escapeHtml(item.name)}</h3></div></div><div class="role-cell">${badge(item.archived?'Archived':'Active',item.archived?'amber':'green')}</div><div class="mfa-cell"><span class="userdesc">${item.archived?'Existing Links Retained':'Optional Staff Membership'}</span></div><div class="permissions-cell"><span class="userdesc">${item.archived?'No New Membership':'Available For New Membership'}</span></div><div class="actions record-row-actions">${button('View Details','department-details',item.id)}${canEditDepartments()?button('Manage','department-edit',item.id):''}</div></div>`).join('')}</div><div class="list-footer">${departments.length} ${departments.length===1?'Department':'Departments'}</div></div><p class="formhint">Archive Departments with current or historical associations. Permanent deletion is only available when the server confirms there are none.</p></section>`;
}


  function departmentCard(title,description,content,symbol='users'){
    return `<article class="card card-padded"><div class="card-head"><span class="iconwrap">${icon(symbol)}</span><div><h3>${title}</h3><p class="sub">${description}</p></div></div><div class="divider"></div>${content}</article>`;
  }
  function departmentNotice(title,message){
    return `<div class="department-empty" role="status"><strong>${title}</strong><p class="sub">${message}</p></div>`;
  }
  function departmentDate(value){
    // A movement day stays the same even in time zones west of UTC.
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return window.caffootUkDates.toUk(value)||'Date Not Recorded';
    const date=value?new Date(value):null;
    return date&&!Number.isNaN(date.getTime())?date.toLocaleDateString('en-GB'):'Date Not Recorded';
  }
  function departmentTable(headings,rows,empty){
    return rows?`<div class="table-scroll"><table class="small-table"><thead><tr>${headings.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`:empty;
  }
  function departmentAssignmentRows(){
    const labels={issued:'Equipment Issued',returned:'Equipment Returned',readiness_changed:'Equipment Prepared',written_off:'Equipment Written Off'};
    return (departmentDetails.assignments?.history||[]).flatMap(item=>[{date:item.assignedAt,title:'Device Assigned',name:item.deviceName,actor:item.actorLabel},...(item.endedAt?[{date:item.closure?.date||item.endedAt,title:item.closure?.kind==='returned'?'Device Returned':item.closure?.kind==='written_off'?'Device Written Off':'Device Assignment Ended',name:item.deviceName,actor:item.closure?.actor||''}]:[])]).concat((departmentDetails.assignments?.assetMovements||[]).map(item=>({date:item.date,title:labels[item.kind]||'Equipment Movement',name:item.name+' · Quantity: '+item.quantity,actor:item.actor}))).map(item=>`<tr><td>${escapeHtml(departmentDate(item.date))}</td><td><strong>${item.title}</strong><div class="sub">${escapeHtml(item.name)}</div></td><td>${escapeHtml(item.actor||'Not Recorded')}</td></tr>`).join('');
  }
  function renderDepartmentOverview(record){
    const people=departmentDetails.people,assignments=departmentDetails.assignments;
    const staffCount=people?String(people.length):'Not Available';
    const deviceCount=assignments&&departmentDetails.deviceAccess?String(assignments.current.length):'Not Available';
    const assetCount=assignments&&departmentDetails.assetAccess?(assignments.assetCurrent||[]).reduce((sum,item)=>sum+BigInt(item.outstanding),0n).toLocaleString('en-GB'):'Not Available';
    const status=record.archived?'Archived':'Active';
    const information=detailRow('Department Name',record.name)+detailRow('Status',status)+detailRow('New Membership',record.archived?'Unavailable':'Available');
    const summary=detailRow('Staff Members',staffCount)+detailRow('Shared Devices',deviceCount)+detailRow('IT Assets',assetCount);
    const metrics=[['Staff Members',staffCount,people?'Currently linked Staff records.':'Staff Members information is not available.'],['Shared Devices',deviceCount,assignments&&departmentDetails.deviceAccess?'Devices assigned to this Department.':'Device information is not available.'],['Department Status',status,'Membership does not grant additional permissions.']];
    return `<div class="two-col">${departmentCard('Department Information','Recorded Department details and status.',information)}${departmentCard('Department Summary','Each total requires access to its own section.',summary)}</div><div class="cards4 department-metrics">${metrics.map(([label,value,help])=>`<div class="card card-padded stat"><div class="stathead">${label}</div><div class="statnum">${value}</div><div class="statfoot">${help}</div></div>`).join('')}</div>`;
  }
  function renderDepartmentStaff(){
    if(!departmentDetails.people)return departmentNotice('Staff Members Not Available',departmentDetails.staffError||'Staff Members access is required to view Department membership.');
    const rows=departmentDetails.people.map(person=>`<tr><td><strong>${escapeHtml(displayName(person))}</strong></td><td>${escapeHtml(person.jobTitle||'Not Recorded')}</td><td>${badge(person.active?'Active':'Left Company',person.active?'green':'red')}</td><td>${button('View Staff Details','staff-details',person.id)}</td></tr>`).join('');
    return `<div class="section-heading"><div><h2>Staff Members</h2><p>Staff currently linked to this Department. Manage membership from the existing Staff form.</p></div></div><div class="card">${departmentTable(['Staff Member','Job Title','Status','Details'],rows,departmentNotice('No Staff Members In This Department','No current Staff membership is recorded.'))}</div>`;
  }
  function renderDepartmentEquipment(){
    const data=departmentDetails.assignments;
    if(!data)return departmentNotice('Department Equipment Not Available',departmentDetails.equipmentError||'The relevant Devices or IT Assets access is required to view shared equipment.');
    const rows=data.current.map(item=>{
      const device=departmentDetails.devices.find(record=>record.id===item.deviceId);
      return `<tr><td><strong>${escapeHtml(item.deviceName)}</strong><div><button type="button" class="btn" data-equipment-action="view-device" data-id="${escapeHtml(item.deviceId)}">View Device</button></div></td><td>${escapeHtml(displayDeviceType(device?.type||'Not Recorded'))}</td><td>${escapeHtml(item.recipientLabel)}</td><td>Current Assignment<div class="sub">Assigned ${escapeHtml(departmentDate(item.assignedAt))}</div></td></tr>`;
    }).join('')+(data.assetCurrent||[]).map(item=>`<tr><td><strong>${escapeHtml(item.name)}</strong></td><td>IT Asset · Quantity: ${item.outstanding}</td><td>${escapeHtml(item.recipientLabel)}</td><td>Current Holder<div class="sub">Issued ${escapeHtml(departmentDate(item.issuedOn))}</div>${data.canIssueStock?`<button type="button" class="btn" data-equipment-action="return-stock" data-id="${item.id}">Return Equipment</button>`:''}</td></tr>`).join('');
    return `<div class="section-heading"><div><h2>Shared Equipment</h2><p>Shared equipment assigned to this Department. Personally assigned Staff equipment is not included.</p></div>${data.canIssueStock&&!departmentDetails.record.archived?button('Issue Equipment','department-issue-stock',currentDepartmentId):''}</div><div class="card">${departmentTable([departmentDetails.assetAccess?'Equipment':'Device','Type','Assigned To','Assignment'],rows,departmentNotice(departmentDetails.assetAccess?'No Current Shared Equipment':'No Current Shared Devices',departmentDetails.assetAccess?'No equipment is currently assigned to this Department.':'No Devices are currently assigned to this Department.'))}</div><div class="department-history-card">${departmentCard('Assignment History','See what was assigned to this Department and when.',departmentTable(['Date','Event','Recorded By'],departmentAssignmentRows(),departmentNotice('No Recorded Assignments','No Device assignment history is available for this Department.')))}</div><p class="formhint">${departmentDetails.assetAccess?'Original issue, return and write-off history is retained.':'IT Assets are not available with your current access. The original Device records are preserved.'}</p>`;
  }
  function renderDepartmentHistory(){
    const directoryRows=(departmentDetails.history||[]).flatMap(event=>(event.changes||[]).filter(change=>change.kind==='Department'&&change.label===currentDepartmentId).map(change=>({at:event.at,actor:event.actor,action:change.action,name:change.after?.name||change.before?.name||''})));
    const activity=directoryRows.map(item=>({...item,title:'Department '+item.action,description:item.name})).concat((departmentDetails.assignments?.history||[]).flatMap(item=>[{at:item.assignedAt,actor:item.actorLabel,title:'Device Assigned',description:item.deviceName+' · Assigned To '+item.recipientLabel},...(item.endedAt?[{at:item.closure?.date||item.endedAt,actor:item.closure?.actor||'',title:item.closure?.kind==='returned'?'Device Returned':item.closure?.kind==='written_off'?'Device Written Off':'Device Assignment Ended',description:item.deviceName}]:[])]));
    const assetLabels={issued:'Equipment Issued',returned:'Equipment Returned',readiness_changed:'Equipment Prepared',written_off:'Equipment Written Off'};
    activity.push(...(departmentDetails.assignments?.assetMovements||[]).map(item=>({at:item.date,actor:item.actor,title:assetLabels[item.kind]||'Equipment Movement',description:item.name+' · Quantity: '+item.quantity})));
    activity.sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
    const rows=activity.map(item=>`<tr><td>${escapeHtml(departmentDate(item.at))}</td><td><strong>${escapeHtml(item.title)}</strong><div class="sub">${escapeHtml(item.description)}</div></td><td>${escapeHtml(item.actor||'Not Recorded')}</td></tr>`).join('');
    return `<div class="section-heading"><div><h2>Department History</h2><p>Department activity and Device assignments available with your current access.</p></div></div>${departmentCard('Recorded Activity','Saved Department changes and equipment assignment records.',departmentTable(['Date','Event','Recorded By'],rows,(departmentDetails.historyError || departmentDetails.equipmentError)
        ? departmentNotice('Activity Could Not Be Loaded','Reopen Details to try again.')
        : departmentNotice('No Recorded Activity Available','No Department changes or Device assignments are available with your current access.')))}${(departmentDetails.historyError || departmentDetails.equipmentError) && rows?'<p class="formhint" role="status">Some authorised activity could not be loaded. Reopen Details to try again.</p>':''}`;
  }
  function renderDepartmentDetails(){
    const detail=departmentDetails,record=detail?.record;
    if(!record)return header('Department Details','',button('Back To Departments','department-back'))+departmentNotice(detail?.loading?'Loading Department Details…':'Department Details Not Available',detail?.error||'');
    const tabs=[['overview','Overview'],['staff','Staff Members'],['equipment','Equipment'],['history','History']];
    const panels=[renderDepartmentOverview(record),renderDepartmentStaff(),renderDepartmentEquipment(),renderDepartmentHistory()];
    return `<div class="department-details">${header(record.name,'Department Details · Current Staff and shared equipment',button('Back To Departments','department-back')+(canEditDepartments()?button('Manage Department','department-edit',record.id):''))}<div class="department-status">${badge(record.archived?'Archived':'Active',record.archived?'amber':'green')}<p class="sub">${record.archived?'Existing relationships are retained. New membership and assignments are unavailable.':'Department membership does not grant section permissions. It can change access to shared equipment and related tickets.'}</p></div><nav class="tabs" role="tablist" aria-label="Department Details">${tabs.map(([key,label])=>`<button class="tab${departmentTab===key?' active':''}" type="button" id="department-tab-${key}" role="tab" aria-selected="${departmentTab===key}" aria-controls="department-panel-${key}" tabindex="${departmentTab===key?'0':'-1'}" data-staff-action="department-tab" data-tab="${key}">${label}</button>`).join('')}</nav>${tabs.map(([key],index)=>`<section class="department-tab-panel" id="department-panel-${key}" role="tabpanel" aria-labelledby="department-tab-${key}" tabindex="0" ${departmentTab===key?'':'hidden'}>${panels[index]}</section>`).join('')}</div>`;
  }
  function selectDepartmentTab(tab){
    if(!['overview','staff','equipment','history'].includes(tab)||!currentDepartmentId)return;
    departmentTab=tab;redraw();
    document.getElementById('department-tab-'+tab)?.focus({preventScroll:true});
    document.getElementById('department-tab-'+tab)?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  async function loadDepartmentDetails(id){
    const requestId=++departmentRequest;
    departmentDetails={loading:true};redraw();
    let refreshed=false;
    try{
      // Every source checks its own current permissions on the server.
      // Missing access never becomes a zero total or a copied relationship.
      const {department}=await request('/api/departments/'+encodeURIComponent(id));
      const [people,equipment,history]=await Promise.allSettled([
        canReadStaff()?readAll('/api/staff-members','staffMembers'):Promise.resolve(null),
        (config.canReadDevices()||config.canReadAssets())?Promise.all([request('/api/equipment/assignments?departmentId='+encodeURIComponent(id)),config.canReadDevices()?request('/api/inventory/devices'):Promise.resolve({devices:[]})]):Promise.resolve(null),
        config.canReadHistory()?request('/api/inventory/history'):Promise.resolve(null)
      ]);
      if(requestId!==departmentRequest||id!==currentDepartmentId)return;
      departmentDetails={record:department,deviceAccess:config.canReadDevices(),assetAccess:config.canReadAssets(),
        people:people.status==='fulfilled'&&people.value?people.value.filter(person=>person.departmentId===id):null,
        assignments:equipment.status==='fulfilled'&&equipment.value?equipment.value[0]:null,
        devices:equipment.status==='fulfilled'&&equipment.value?equipment.value[1].devices:[],
        history:history.status==='fulfilled'?history.value?.changeHistory:null,
        staffError:people.status==='rejected'?'Staff membership could not be loaded. Reopen Details to try again.':null,
        equipmentError:equipment.status==='rejected'?'Device assignments could not be loaded. Check your access or reopen Details.':null,
        historyError:history.status==='rejected'};
      if(people.status==='fulfilled'&&people.value)staff=people.value;
      refreshed=[people,equipment,history].every(result=>result.status==='fulfilled');
    }catch(error){if(requestId===departmentRequest)departmentDetails={error:'Department Details could not be loaded. Check your access or return to the directory.'};}
    if(requestId===departmentRequest&&activeSection==='departments'&&config.isActive())redraw();
    return refreshed;
  }

  async function request(path,data){
    const headers=data===undefined?{}:{'Content-Type':'application/json','X-CSRF-Token':config.csrf};
    const fallback='Unable to complete the Staff operation.';
    const unknown=data!==undefined?'Staff change could not be confirmed. Reload and check the saved record before trying again.':'';
    const response=await fetchApplicationResponse(path,{method:data===undefined?'GET':'POST',cache:'no-store',headers,...(data===undefined?{}:{body:JSON.stringify(data)})},fallback,unknown);
    return readApplicationJson(response,fallback,unknown);
  }
  async function readAll(path,key){
    const list=[];
    for(let offset=0;offset<=1000000;offset+=100){
      const page=(await request(path+(path.includes('?')?'&':'?')+'limit=100&offset='+offset))[key];
      if(!Array.isArray(page))throw Error('The directory could not be loaded. Reload the page to try again.');
      list.push(...page);
      if(page.length<100)return list;
    }
    throw Error('There are too many directory records to load.');
  }
  async function refresh(draw=true, showError=true, retry=null){
    if(!config||loading)return;
    const origin=retry?.closest('.staff-live');
    const restore=retry?captureRecoveryFocus(retry):null;
    if(retry)retry.disabled=true;
    loading=true;
    const redrawDirectory=()=>{
      if(!draw||!config.isDirectoryActive())return;
      const ownsView=origin?.isConnected;
      // Staff Members and Departments share this read. Keep the place of the
      // Retry the user is now focused on, even if they changed directory.
      const focusedRetry=document.querySelector('.staff-live [data-staff-action="directory-retry"]:focus');
      config.redraw();
      const target=document.querySelector(loaded?'.staff-live h1':'[data-staff-action="directory-retry"]');
      if(focusedRetry&&!focusedRetry.isConnected&&document.activeElement===document.body)focusRecoveryControl(target);
      else if(ownsView)restore?.(target);
    };
    try{
      const [people,choices,managed]=await Promise.all([
        canReadStaff()?readAll('/api/staff-members','staffMembers'):Promise.resolve([]),
        canReadStaff()?request('/api/staff-members/department-choices'):Promise.resolve({departments:[]}),
        canReadDepartments()?readAll('/api/departments','departments'):Promise.resolve([])
      ]);
      staff=people;managedDepartments=managed;
      departments=canReadDepartments()?managed:(choices.departments||[]);
      if(canEditStaff()&&!canReadDepartments())departments=choices.departments||[];
      loaded=true;directoryLoadFailed=false;
      redrawDirectory();
      return true;
    }catch(error){
      if(loaded){if(showError)config.notify(error.message,'error');}
      else{
        directoryLoadFailed=true;
        redrawDirectory();
      }
    }
    finally{loading=false;if(retry?.isConnected)retry.disabled=false;restore?.(null);}
  }
  async function refreshAfterDirectorySave({reloadAccounts=false,departmentId=null}={}){
    let refreshed=await refresh(false,false);
    if(reloadAccounts){
      try{await config.reloadAccounts();}
      catch(_){refreshed=false;}
    }
    if(departmentId&&currentDepartmentId===departmentId){
      const detailsRefreshed=await loadDepartmentDetails(departmentId);
      if(currentDepartmentId===departmentId&&!detailsRefreshed)refreshed=false;
    }else if(!document.querySelector('[data-staff-account-modal]'))redraw();
    return refreshed;
  }
  function notifyDirectorySave(message,refreshed){
    if(refreshed)config.notify(message);
    else config.notify(message+' The directory could not be fully refreshed. Reload before making another change.','error');
  }
  function render(section){
    if(!loaded&&directoryLoadFailed)return '<div class="card cardpad"><p role="alert" data-validation-message>The directory could not be loaded.</p>'+button('Retry','directory-retry')+'</div>';
    if(!loaded)return '<p role="status" class="card cardpad">Loading directory…</p>';
    if(section==='departments'){
      if(!canReadDepartments())return '<p role="status">Department access is required.</p>';
      return currentDepartmentId?renderDepartmentDetails():renderDepartments();
    }
    if(!canReadStaff())return '<p role="status">Staff Members access is required.</p>';
    const record=staff.find(item=>item.id===currentStaffId);
    if(mode==='details'&&record)return renderStaffDetails();
    if(mode==='form'&&(record||!currentStaffId)){
      // A theme redraw must keep the current entries and their original saved revision.
      const form=document.querySelector('#staff-record-form');
      const draft=form&&form.dataset.id===(currentStaffId||'')?{
        values:Object.fromEntries([...new FormData(form)].filter(([name])=>!['password','confirmPassword'].includes(name))),revision:form.dataset.revision,
        createLogin:!!form.querySelector('#staff-create-login')?.checked,
        feedback:form.querySelector('#staff-form-feedback')?.outerHTML,
        fieldError:[...form.querySelectorAll('[data-staff-error-field]')].map(hint=>({
          name:hint.dataset.staffErrorField,id:hint.id,message:hint.textContent,validation:hint.dataset.validation
        })),
         usernameFeedback:form.elements.username?.getAttribute('aria-invalid')==='true' &&
           !form.querySelector('#staff-username-error')?.hidden ? {
            message:form.querySelector('#staff-username-error').textContent,
           validation:form.querySelector('#staff-username-error').dataset.validation
         }:null
      }:null;
      return renderStaffForm(record,createLoginIntent,draft);
    }
    mode='list';currentStaffId=null;
    return renderStaffDirectory();
  }
  function enter(section){
    if(section!==activeSection){
      activeSection=section;
      mode='list';currentStaffId=null;createLoginIntent=false;
      currentDepartmentId=null;departmentDetails=null;departmentRequest++;
    }
    if(!loaded&&!directoryLoadFailed)void refresh();
    if(section==='departments'&&currentDepartmentId&&!departmentDetails)void loadDepartmentDetails(currentDepartmentId);
  }
  function openStaffWorkspace(view,accountId){
    if(!canReadStaff()||(view==='add'&&!canEditStaff())||(view==='account'&&!isAdministrator()))return;
    const form=document.getElementById('staff-record-form');
    config.leave([form],()=>{
      form?.remove();
      const record=view==='account'&&staff.find(item=>item.accountId===accountId);
      searchText='';statusFilter='all';createLoginIntent=false;
      currentStaffId=record?.id||null;
      mode=record?'details':view==='add'?'form':'list';
      redraw();
      if(record)document.querySelector('[data-staff-action="manage-login"]')?.click();
    });
  }
  function redraw(){config?.redraw();}
  function clearStaffFieldFeedback(form,resolved=()=>true){
    for(const hint of [...(form?.querySelectorAll('[data-staff-error-field]')||[])]){
      if(!resolved(hint))continue;
      if(form.clearLocalFieldFeedback&&hint.localFieldFeedback){form.clearLocalFieldFeedback(entry=>entry.hint===hint);continue;}
      if(hint.releaseValidationError)hint.releaseValidationError();
      else {
        const field=form.elements.namedItem(hint.dataset.staffErrorField);
        if(field){
          for(const control of new Set([field,visibleValidationControl(field)])){
            control.removeAttribute('aria-invalid');control.removeAttribute('data-validation-invalid');
            const description=(control.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==hint.id).join(' ');
            if(description)control.setAttribute('aria-describedby',description);else control.removeAttribute('aria-describedby');
          }
        }
      }
      hint.remove();
    }
  }
  function showStaffFieldFeedback(form,field,message,validation='server'){
    clearStaffFieldFeedback(form);
    if(!field||field.disabled||!field.getClientRects().length)return false;
    const feedback=form.querySelector('#staff-form-feedback,#staff-department-feedback');
    if(feedback)feedback.textContent='';
    const hint=document.createElement('small');
    hint.id='staff-field-error';hint.className='staff-field-error';hint.dataset.staffErrorField=field.name;hint.dataset.validation=validation;
    hint.setAttribute('role','alert');hint.textContent=message;
    hint.setAttribute('data-validation-message','');
    showFieldValidationError(field,hint);
    return true;
  }
  function staffErrorField(form,error){
    if(error.code==='duplicate_department_name'&&form.id==='staff-department-form')return form.elements.name;
    if(error.code==='archived_department')return form.elements.departmentId;
    if(error.code==='stale_staff_edit'||(error.status!==undefined&&error.status!==400))return null;
    if(form.id==='staff-department-form'){
      return /^(Invalid Department name|Department name is required)$/i.test(error.message)?form.elements.name:null;
    }
    if(error.message==='First Name and Surname are required')
      return [form.elements.firstName,form.elements.lastName].find(field=>field&&!field.value.trim())||null;
    if(error.message==='Username and initial password are required.')
      return !form.elements.username?.value.trim()?form.elements.username:form.elements.password;
    const rules=[
      [/^The initial passwords do not match\.$/,'confirmPassword'],
      [/^Username is required$/,'username'],
      [/^Invalid firstName$/,'firstName'],[/^Invalid lastName$/,'lastName'],
      [/^Invalid email$|^Enter a valid email address$/,'email'],
      [/^Invalid jobTitle$/,'jobTitle'],[/^Invalid telephone$/,'telephone'],[/^Invalid location$/,'location'],
      [/^Invalid Department$/,'departmentId'],
      [/^Invalid Staff status$/,'active']
    ];
    const name=rules.find(([pattern])=>pattern.test(error.message))?.[1];
    return name?form.elements.namedItem(name):null;
  }
  function staffFeedbackMessage(field,error){
    if(!/^Invalid (firstName|lastName|email|jobTitle|telephone|location)$/.test(error.message))return error.message;
    const label=field.labels[0].childNodes[0].textContent.trim().replace(/\s*\*$/,'');
    const limits={firstName:100,lastName:100,email:254,jobTitle:120,telephone:100,location:200};
    return label+' must contain only printable characters and no more than '+limits[field.name]+' characters.';
  }
  function clearCorrectedStaffFeedback(event){
    const field=event.target,form=field.form;
    if(!form)return;
    clearStaffFieldFeedback(form,hint=>{
      if(hint.dataset.validation==='archived_department')
        return field.name==='departmentId'&&!field.selectedOptions[0]?.hidden;
      if(hint.dataset.validation==='native'&&hint.dataset.staffErrorField===field.name)
        return field.validity.valid&&(!['firstName','lastName','name','username'].includes(field.name)||!!field.value.trim());
      return hint.dataset.validation==='password_mismatch'&&['password','confirmPassword'].includes(field.name)&&
        form.elements.password.value===form.elements.confirmPassword.value&&form.elements.confirmPassword.validity.valid;
    });
  }
  function clearStaffUsernameFeedback(form){
    const field=form.elements.username,error=form.querySelector('#staff-username-error');
    if(!error||error.hidden)return;
    error.hidden=true;error.textContent='';delete error.dataset.validation;
    if(error.releaseValidationError){error.releaseValidationError();delete error.releaseValidationError;}
    else {field.removeAttribute('aria-invalid');field.removeAttribute('aria-describedby');field.removeAttribute('data-validation-invalid');}
  }
  function showStaffConflict(error,feedback,id){
    if(!feedback)return;
    feedback.textContent=error.message;
    feedback.setAttribute('data-validation-message','');
    if(error.code==='stale_department_edit'||error.code==='department_in_use'){
      feedback.append(document.createTextNode(error.code==='stale_department_edit'?' Your unsaved details have been kept. ':' '));
      feedback.insertAdjacentHTML('beforeend',button('Refresh Current Details','department-refresh',id));
    }else if(error.code==='stale_staff_edit'){
      feedback.append(document.createTextNode(feedback.closest('#staff-record-form')?' Your unsaved details have been kept. ':' '));
      feedback.insertAdjacentHTML('beforeend',button('Refresh Current Details','staff-refresh',id));
    }
  }
  async function refreshStaffRecord(id,control){
    const account=control.closest('[data-staff-account-modal]');
    const origin=account||control.closest('.staff-live'),form=document.querySelector('#staff-record-form');
    if(form&&!confirm('Refresh this Staff Member? This will replace your unsaved details, including any login fields, with the current saved values.'))return;
    const restore=captureRecoveryFocus(control);
    let changed=false;
    const newerDraft=()=>{changed=true;};
    form?.addEventListener('input',newerDraft);
    control.disabled=true;
    try{
      const [result,choices]=await Promise.all([
        request('/api/staff-members/'+encodeURIComponent(id)),
        canReadDepartments()?readAll('/api/departments','departments').then(departments=>({departments})):request('/api/staff-members/department-choices')
      ]);
      if(!origin?.isConnected||!control.isConnected||!config.isDirectoryActive()||currentStaffId!==id||!canEditStaff()||changed)return;
      staff=staff.map(record=>record.id===id?result.staffMember:record);
      departments=choices.departments;
      if(canReadDepartments())managedDepartments=departments;
      createLoginIntent=false;
      if(account){
        await config.reloadStatusAccount(account,restore,control);
      }else{
        const newer=captureNewerRecoveryControl(origin,control);
        form?.remove();
        redraw();
        const current=document.querySelector('.staff-live');
        restore(current?.querySelector(form?'#staff-record-form .input':'[data-staff-action="staff-status"]')||current?.querySelector('h1'));
        newer(current);
      }
      config.notify('Current Staff details loaded. Review them before saving.');
    }finally{
      form?.removeEventListener('input',newerDraft);
      if(control.isConnected)control.disabled=false;
      restore(control);
    }
  }
  async function saveStaff(form){
    const formData=new FormData(form),payload={};
    for(const key of ['firstName','lastName','email','jobTitle','telephone','location']){
      if(formData.has(key))payload[key]=String(formData.get(key)).trim();
    }
    const resolutions=Object.fromEntries(['firstName','lastName','email']
      .filter(field=>formData.get('resolve-'+field)).map(field=>[field,formData.get('resolve-'+field)]));
    if(Object.keys(resolutions).length){
      const record=staff.find(item=>item.id===form.dataset.id);
      const changesAccountEmail=resolutions.email==='staff'&&record?.profileConflicts?.email;
      const guidance=changesAccountEmail?' The account email must be verified before it can be used for password recovery.':'';
      if(!confirm('Save the selected personal details to both the Staff record and Caffoot account?'+guidance))return;
      payload.resolveProfile=resolutions;
    }
    payload.departmentId=formData.get('departmentId')||null;
    if(formData.has('active'))payload.active=formData.get('active')==='true';
    const existing=staff.find(item=>item.id===form.dataset.id);
    if(existing&&payload.active===false&&existing.active&&!confirm('Mark As Left Company? Any linked login will be disabled and active sessions ended. Equipment, tickets and history are retained.'))return;
    const login=form.querySelector('#staff-create-login');
    if(login?.checked){
      const username=String(formData.get('username')||'').trim(),password=String(formData.get('password')||'');
      if(password!==String(formData.get('confirmPassword')||''))throw Error('The initial passwords do not match.');
      if(!username||!password)throw Error('Username and initial password are required.');
      if(isReservedAccountName(username))throw Object.assign(Error(RESERVED_ACCOUNT_NAME_MESSAGE),{code:'reserved_name'});
      payload.login={username,password};
    }
    const id=form.dataset.id;
    if(id)payload.revision=form.dataset.revision;
    const result=await withPendingFormControls(form,async()=>{
      try{
        return await request('/api/staff-members'+(id?'/'+encodeURIComponent(id):''),payload);
      }catch(error){
        if(error.code==='archived_department'&&form.isConnected){
          // Refresh only the permitted choices. Keep the draft and its original revision.
          const choices=await request('/api/staff-members/department-choices').catch(()=>null);
          if(form.isConnected){
            const field=form.elements.departmentId;
            const rejected=departments.find(item=>item.id===payload.departmentId);
            const available=choices?.departments||departments;
            departments=available.filter(item=>item.id!==payload.departmentId);
            departments.push({id:payload.departmentId,name:rejected?.name||field.selectedOptions[0].textContent,archived:true});
            // Replace only the options so the browser keeps its live selected caption.
            field.options.length=0;
            field.insertAdjacentHTML('beforeend',staffDepartmentOptions(payload.departmentId,existing?.departmentId));
            field.dispatchEvent(new Event('device-dropdown-refresh'));
            if(!choices)error.message+=' The list could not be refreshed.';
          }
        }
        throw error;
      }
    });
    const saved=result.staffMember;
    form.remove();
    staff=id?staff.map(record=>record.id===id?saved:record):[...staff,saved];
    currentStaffId=saved.id;mode='details';createLoginIntent=false;
    const refreshed=await refreshAfterDirectorySave({reloadAccounts:!!saved.accountId&&isAdministrator()});
    notifyDirectorySave('Staff Member saved.',refreshed);
  }
  function openDepartmentDialog(item,opener){
    if(!canEditDepartments())return;
    const host=document.querySelector('#main-content');
    const previous=host.querySelector('[data-staff-dialog]');if(previous)previous.remove();
    const title=item?'Manage Department':'Add Department';
    const deleteButton=item?.canDelete?'<button class="btn danger" type="button" data-staff-action="department-delete" data-id="'+escapeHtml(item.id)+'">Delete Department</button>':'';
    const toggleButton=item?'<button class="btn" type="button" data-staff-action="department-toggle" data-id="'+escapeHtml(item.id)+'">'+(item.archived?'Reactivate':'Archive')+'</button>':'';
    const layer=document.createElement('div');layer.className='users-live';layer.dataset.staffDialog='';layer._returnFocus=opener;
    layer.innerHTML='<div class="modal-layer users-management-modal staff-department-modal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="staff-department-dialog-title"><div class="modal-head"><div><h2 id="staff-department-dialog-title">'+title+'</h2><p>Group staff and share equipment with a department. Archiving preserves current and historical associations.</p></div><button class="close app-modal-close" type="button" data-staff-action="department-close" aria-label="Close Department editor">Close ×</button></div><div class="modal-body"><form id="staff-department-form" data-id="'+escapeHtml(item?.id||'')+'"><div class="field"><label for="staff-department-name">Department Name *</label><input id="staff-department-name" class="input" name="name" maxlength="120" required value="'+escapeHtml(item?.name||'')+'"></div><p class="formhint" role="status" id="staff-department-feedback"></p><div class="modal-actions">'+deleteButton+toggleButton+'<button type="button" class="btn" data-staff-action="department-close">Cancel</button><button type="submit" class="btn primary">Save Department</button></div></form></div></div></div>';
    host.append(layer);
    const form=layer.querySelector('form');
    // Keep the values actually shown to the user, not the mutable directory cache.
    form.reviewedDepartment=item?{...item}:null;
    config.remember(form);layer.querySelector('input').focus();
  }
  function closeDepartmentDialog(restoreFocus=false){
    const layer=document.querySelector('[data-staff-dialog]');if(!layer)return;
    const opener=layer._returnFocus;
    layer.remove();
    if(restoreFocus)focusDepartmentOpener(opener);
    return opener;
  }
  function focusDepartmentOpener(opener){
    if(activeSection!=='departments'||!config?.isActive()||document.querySelector('[data-staff-dialog]'))return;
    if(opener?.isConnected&&!opener.disabled){opener.focus({preventScroll:true});return;}
    const replacement=[...document.querySelectorAll('#main-content [data-staff-action]')].find(control=>
      !control.disabled&&control.dataset.staffAction===opener?.dataset.staffAction&&control.dataset.id===opener?.dataset.id);
    const target=replacement||document.querySelector('#main-content [data-staff-action="department-back"],#main-content [data-staff-action="department-add"],#main-content [data-staff-action="department-details"]')||document.querySelector('#sidebar [data-tab="departments"]');
    target?.focus({preventScroll:true});
    if(!replacement)target?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
  }
  async function refreshDepartmentRecord(form){
    if(config.hasChanges(form)&&!confirm('Refresh this Department? This will replace your unsaved details with the current saved values.'))return;
    const id=form.reviewedDepartment.id;
    const {department}=await withPendingFormControls(form,()=>request('/api/departments/'+encodeURIComponent(id)));
    if(!form.isConnected)return;
    const cached=managedDepartments.find(record=>record.id===id);
    if(cached)Object.assign(cached,department);
    if(departmentDetails?.record?.id===id)departmentDetails.record=department;
    openDepartmentDialog(department,form.closest('[data-staff-dialog]')._returnFocus);
    redraw();
    config.notify('Current Department details loaded. Review them before saving.');
  }
  async function completeDepartmentChange(form,id,message,deleted=false){
    // A response must not close an editor that did not submit the request.
    if(!form.isConnected){
      notifyDirectorySave(message,await refresh(false,false));
      return;
    }
    const opener=closeDepartmentDialog();
    if(deleted&&currentDepartmentId===id){currentDepartmentId=null;departmentDetails=null;departmentRequest++;}
    const refreshed=await refreshAfterDirectorySave({departmentId:deleted?null:id});
    if(opener)focusDepartmentOpener(opener);
    notifyDirectorySave(message,refreshed);
  }
  async function saveDepartment(form){
    const name=String(new FormData(form).get('name')||'').trim();
    const id=form.dataset.id,payload={name};
    if(id)payload.revision=form.reviewedDepartment.revision;
    const result=await withPendingFormControls(form,()=>request('/api/departments'+(id?'/'+encodeURIComponent(id):''),payload));
    await completeDepartmentChange(form,id,'Department saved.');
    return result;
  }
  async function changeDepartmentStatus(form,deleted){
    const {id,name,archived,revision,canDelete}=form.reviewedDepartment;
    if(deleted&&!canDelete)return;
    const next=!archived;
    const message=deleted?'Permanently delete the unused Department '+name+'? This cannot be undone.':
      (next?'Archive':'Reactivate')+' '+name+'? Existing associations will be preserved.';
    if(!confirm(message))return;
    form.dataset.saving='true';
    try{
      await withPendingFormControls(form,()=>request('/api/departments/'+encodeURIComponent(id)+(deleted?'/delete':''),deleted?{revision}:{archived:next,revision}));
      await completeDepartmentChange(form,id,deleted?'Unused Department deleted.':'Department status saved.',deleted);
    }catch(error){
      if(form.isConnected&&['stale_department_edit','department_in_use'].includes(error.code)){
        if(error.code==='department_in_use')form.querySelector('[data-staff-action="department-delete"]')?.remove();
        const feedback=form.querySelector('#staff-department-feedback');
        showStaffConflict(error,feedback,id);
        feedback.tabIndex=-1;feedback.focus();
      }else config.notify(error.message,'error');
    }finally{delete form.dataset.saving;}
  }
  function configure(settings){
    config=settings;loaded=false;directoryLoadFailed=false;mode='list';activeSection='';
    currentDepartmentId=null;departmentDetails=null;departmentRequest++;
    staff=[];departments=[];managedDepartments=[];
  }
  document.addEventListener('click',event=>{
    const control=event.target.closest('[data-staff-action]');if(!control||!config)return;
    if(!control.closest('#main-content'))return;
    event.preventDefault();event.stopImmediatePropagation();
    const action=control.dataset.staffAction,id=control.dataset.id;
    if(action==='directory-retry'){
      void refresh(true,true,control);return;
    }
    if(action==='department-issue-stock'){window.caffootStockIntake.openWorkflow('issue',{recipientKind:'department',recipientId:id});return;}
    if(action==='department-back'){currentDepartmentId=null;departmentDetails=null;departmentRequest++;redraw();document.querySelector('[data-staff-action="department-details"]')?.focus();return;}
    if(action==='department-tab'){selectDepartmentTab(control.dataset.tab);return;}
    if(action==='department-details'&&canReadDepartments()){currentDepartmentId=id;departmentTab='overview';void loadDepartmentDetails(id);return;}
    if(action==='staff-back'){
      config.leave([document.getElementById('staff-record-form')],()=>{
        mode='list';currentStaffId=null;createLoginIntent=false;redraw();
        document.querySelector('[data-staff-action="staff-add"],#staff-directory-search')?.focus();
      });
      return;
    }
    if(action==='staff-add'&&canEditStaff()){mode='form';currentStaffId=null;createLoginIntent=false;redraw();return;}
    if(action==='staff-refresh'&&canEditStaff()){
      void refreshStaffRecord(id,control).catch(error=>config.notify(error.message,'error'));return;
    }
    const record=staff.find(item=>item.id===id);
    if(action==='staff-details'&&record&&canReadStaff()){
      mode='details';currentStaffId=id;
      if(activeSection==='departments'){activeSection='staff';currentDepartmentId=null;departmentDetails=null;departmentRequest++;config.openStaff();}
      else redraw();
      return;
    }
    if(action==='staff-edit'&&record&&canEditStaff()){
      const showForm=()=>{
        mode='form';currentStaffId=id;createLoginIntent=false;redraw();
        document.querySelector('#staff-record-form .input')?.focus({preventScroll:true});
      };
      if(!record.accountId||!isAdministrator()){showForm();return;}
      control.disabled=true;
      void request('/api/staff-members/'+encodeURIComponent(id)).then(({staffMember})=>{
        if(!control.isConnected)return;
        staff=staff.map(item=>item.id===id?staffMember:item);
        showForm();
      }).catch(error=>config.notify(error.message,'error')).finally(()=>{if(control.isConnected)control.disabled=false;});
      return;
    }
    if(action==='staff-create-login'&&record&&canEditStaff()&&isAdministrator()&&!record.accountId){mode='form';currentStaffId=id;createLoginIntent=true;redraw();return;}
    if(action==='manage-login'&&record?.accountId&&isAdministrator()){config.manageLogin(record.accountId,control);return;}
    if(action==='staff-status'&&record&&canEditStaff()&&record.canChangeEmploymentStatus!==false){
      const next=!record.active;
      if(!confirm((next?'Reactivate':'Mark As Left Company')+' '+displayName(record)+'? '+(next?'The login stays disabled until an administrator explicitly enables it.':'Any linked login will be disabled and active sessions ended. Equipment, tickets and history are retained.')))return;
      void request('/api/staff-members/'+encodeURIComponent(id),{active:next,revision:record.revision}).then(async()=>{
        const refreshed=await refreshAfterDirectorySave({reloadAccounts:isAdministrator()});
        notifyDirectorySave('Staff status saved.',refreshed);
      }).catch(error=>{
        if(error.code==='stale_staff_edit'&&control.isConnected){
          const feedback=document.createElement('p');feedback.className='formhint';feedback.setAttribute('role','alert');feedback.setAttribute('data-validation-message','');
          control.parentElement.querySelector('[data-validation-message][role="alert"]')?.remove();
          control.parentElement.append(feedback);
          showStaffConflict(error,feedback,id);
          return;
        }
        config.notify(error.message,'error');
      });return;
    }
    if(action==='department-add'&&canEditDepartments()){openDepartmentDialog(null,control);return;}
    const department=managedDepartments.find(item=>item.id===id);
    if(action==='department-edit'&&department&&canEditDepartments()){
      // Equipment changes can make the directory's cached deletion hint stale.
      control.disabled=true;
      void request('/api/departments/'+encodeURIComponent(id)).then(({department:current})=>{
        if(!control.isConnected||!canEditDepartments())return;
        const latest=managedDepartments.find(item=>item.id===id);
        if(!latest)return;
        Object.assign(latest,current);
        openDepartmentDialog(latest,control);
      }).catch(error=>config.notify(error.message,'error')).finally(()=>{if(control.isConnected)control.disabled=false;});
      return;
    }
    const editor=document.getElementById('staff-department-form');
    if(action==='department-close'){config.leave([editor],()=>closeDepartmentDialog(true));return;}
    if(!editor?.reviewedDepartment||editor.reviewedDepartment.id!==id||!canEditDepartments()||editor.dataset.saving==='true')return;
    if(action==='department-refresh'){
      editor.dataset.saving='true';
      void refreshDepartmentRecord(editor).catch(error=>config.notify(error.message,'error')).finally(()=>{delete editor.dataset.saving;});
      return;
    }
    if(['department-toggle','department-delete'].includes(action)){
      if(config.hasChanges(editor)){
        config.leave([editor],()=>{
          if(!editor.isConnected)return;
          editor.elements.name.value=editor.reviewedDepartment.name;
          config.remember(editor);
          control.click();
        });
      }else void changeDepartmentStatus(editor,action==='department-delete');
    }
  },true);
  function staffLocalErrors(form){
    const trim=field=>field.required&&['firstName','lastName','name','username'].includes(field.name);
    return localFieldErrors(form,field=>field.validationMessage||
        ({firstName:'Enter a First Name.',lastName:'Enter a Surname.',name:'Enter a Department name.',username:'Enter a Username.'}[field.name]||'Complete this required field.'),trim);
  }
  function showStaffLocalErrors(form,errors){
    showIndependentFieldErrors(form,errors,{id:'staff-field-error',className:'staff-field-error',
      decorate:(hint,field)=>{hint.dataset.staffErrorField=field.name;hint.dataset.validation='native';},
      place:(hint,field,target)=>target.after(hint)});
  }
  document.addEventListener('invalid',event=>{
    const form=event.target.form;
    if(!form?.matches('#staff-record-form,#staff-department-form'))return;
    event.preventDefault();
    if(form.staffValidationPending)return;
    form.staffValidationPending=true;
    queueMicrotask(()=>{delete form.staffValidationPending;if(form.isConnected)showStaffLocalErrors(form,staffLocalErrors(form));});
  },true);
  document.addEventListener('input',clearCorrectedStaffFeedback);
  document.addEventListener('change',clearCorrectedStaffFeedback);
  document.addEventListener('submit',event=>{
    const form=event.target;if(!config||!['staff-record-form','staff-department-form'].includes(form.id))return;
    event.preventDefault();event.stopImmediatePropagation();
    const button=form.querySelector('button[type="submit"]'),feedback=form.querySelector('#staff-form-feedback,#staff-department-feedback');
    if(form.dataset.saving==='true')return;
    const invalid=staffLocalErrors(form);
    if(invalid.length){showStaffLocalErrors(form,invalid);return;}
    form.clearLocalFieldFeedback?.();
    form.dataset.saving='true';
    if(button)button.disabled=true;
    void (form.id==='staff-record-form'?saveStaff(form):saveDepartment(form)).catch(error=>{
      const username=form.elements.username, usernameError=form.querySelector('#staff-username-error');
      if(!form.isConnected)return;
      clearStaffFieldFeedback(form);
      if(['duplicate_username','reserved_name'].includes(error.code)&&username&&usernameError){
        form.elements.password.value='';form.elements.confirmPassword.value='';
        usernameError.hidden=false;usernameError.textContent=error.message;usernameError.dataset.validation=error.code;
        usernameError.setAttribute('data-validation-message','');
        usernameError.releaseValidationError?.();
        usernameError.releaseValidationError=associateValidationError(username,usernameError);
        feedback.textContent='';username.focus();
        return;
      }
      clearStaffUsernameFeedback(form);
      const field=staffErrorField(form,error);
      const validation=error.message==='The initial passwords do not match.'?'password_mismatch':
        error.code==='archived_department'?'archived_department':'server';
      if(!field||!showStaffFieldFeedback(form,field,staffFeedbackMessage(field,error),validation)){
        showStaffConflict(error,feedback,form.dataset.id);
        feedback.tabIndex=-1;feedback.focus();
      }
    }).finally(()=>{delete form.dataset.saving;if(button?.isConnected)button.disabled=false;});
  },true);
  document.addEventListener('input',event=>{
    if(event.target?.id==='staff-form-username'){
      const error=event.target.form.querySelector('#staff-username-error');
      if(error.dataset.validation==='reserved_name'&&!isReservedAccountName(event.target.value.trim()))
        clearStaffUsernameFeedback(event.target.form);
      return;
    }
    if(event.target?.id!=='staff-directory-search')return;
    searchText=event.target.value;
    const input=event.target,selection=input.selectionStart;
    const parent=input.closest('.staff-directory-list');
    if(!parent)return;
    // Keep keyboard focus and caret in place while filtering.
    const rendered=renderStaffDirectory();
    const renderedDirectory=document.createElement('div');
    renderedDirectory.innerHTML=rendered;
    parent.querySelector('#staff-directory-rows').innerHTML=renderedDirectory.querySelector('#staff-directory-rows').innerHTML;
    parent.querySelector('.list-footer').textContent=renderedDirectory.querySelector('.list-footer').textContent;
    if(selection!==null)input.setSelectionRange(selection,selection);
  });
  document.addEventListener('change',event=>{
    if(event.target?.id==='staff-directory-status'){statusFilter=event.target.value;redraw();}
    if(event.target?.id==='staff-form-employment-status'){
      const guidance=event.target.form?.querySelector('#staff-equipment-access-guidance');
      if(guidance)guidance.textContent=equipmentAccessGuidance(event.target.value==='true');
    }
    if(event.target?.id==='staff-create-login'){
      const checked=event.target.checked,fields=document.getElementById('staff-login-fields');
      if(fields){fields.hidden=!checked;fields.querySelectorAll('[name="username"],[name="password"],[name="confirmPassword"]').forEach(input=>input.required=checked);
        if(!checked){
          if(fields.querySelector('[data-staff-error-field]'))clearStaffFieldFeedback(event.target.form,hint=>fields.contains(hint));
          clearStaffUsernameFeedback(event.target.form);
        }
      }
    }
  });
  document.addEventListener('keydown',event=>{
    const tab=event.target.closest('[data-staff-action="department-tab"]');
    if(tab){
      const order=['overview','staff','equipment','history'],index=order.indexOf(departmentTab);
      const next={ArrowRight:order[(index+1)%4],ArrowLeft:order[(index+3)%4],Home:order[0],End:order[3]}[event.key];
      if(next){event.preventDefault();selectDepartmentTab(next);}
    }
    if(event.key==='Escape'&&!event.defaultPrevented&&document.querySelector('[data-staff-dialog]')){
      event.preventDefault();
      config.leave([document.getElementById('staff-department-form')],()=>closeDepartmentDialog(true));
    }
  });
  function getStaffMember(id){return staff.find(record=>record.id===id);}
  function employmentControl(record,protectedAccount=false){
    const editable=canEditStaff()&&record.canChangeEmploymentStatus!==false&&!protectedAccount;
    return '<div class="switch-row"><div><strong>Employment Status · '+(record.active?'Active':'Left Company')+'</strong><small>Left Company disables the linked login and ends sessions. Existing equipment, tickets and history are retained. Reactivation leaves the login disabled.</small></div>'+(editable?button(record.active?'Mark As Left Company':'Reactivate','staff-status',record.id):'')+'</div>';
  }
  async function equipmentChanged(){
    // A newer request replaces any response started before this successful change.
    if(currentDepartmentId&&config.isActive()){
      const departmentId=currentDepartmentId;
      const refreshed=await loadDepartmentDetails(departmentId);
      return departmentId!==currentDepartmentId||!config.isActive()||refreshed===true;
    }
    departmentRequest++;departmentDetails=null;
    return true;
  }
  window.caffootStaffDirectory={configure,refresh,enter,render,openStaffWorkspace,getStaffMember,employmentControl,equipmentChanged};
})();
