'use strict';
const getAuthElement=id=>document.getElementById(id);
const signInThemeMedia=typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: dark)'):null;
// Use the same stored Light/Dark/System preference on the public security flow.
function applySignInTheme(){
 let preference='light';
 try {
  preference=localStorage.getItem('caffoot_theme_preference');
  if(!['light','dark','system'].includes(preference))
   preference=localStorage.getItem('caffoot_dark')==='true'?'dark':'light';
 } catch (_) {}
 document.documentElement.classList.toggle('dark',preference==='dark'||
   (preference==='system'&&!!signInThemeMedia?.matches));
}
applySignInTheme();
if(signInThemeMedia?.addEventListener)signInThemeMedia.addEventListener('change',applySignInTheme);
else if(signInThemeMedia?.addListener)signInThemeMedia.addListener(applySignInTheme);
let mode='login';
let setupWelcomeAcknowledged=false;
let csrfToken='';
let pendingCredentials=null;
let passwordChangeProof='';
const serviceUnavailable='The service is temporarily unavailable. Please try again.';
const unconfirmedChange='The result could not be confirmed. Reload and check before repeating the action.';
const neutralSignInFailure='Unable to sign in. Please check your credentials or contact your administrator.';
function clearPasswordField(id){
 getAuthElement(id).value='';getAuthElement(id).type='password';
 document.querySelector('[data-reveal="'+id+'"]').textContent='Show';
}
function clearPasswordChange(){
 passwordChangeProof='';clearPasswordField('new-password');clearPasswordField('confirm-new-password');
}
function showMfaQr(id,uri){
 const holder=getAuthElement(id);holder.replaceChildren();
 try{
  new QRCode(holder,{text:uri,width:204,height:204,correctLevel:QRCode.CorrectLevel.M});
  const image=holder.querySelector('img');if(image)image.alt='Authenticator Setup QR Code';
 }catch(error){
  holder.textContent='QR code unavailable. Use the setup key below.';
 }
}
async function showSession(){
 let r, session;
 try{
  r=await fetch('/api/session',{cache:'no-store'});
  if(!r.ok)return false;
  session=await r.json();
 }catch{throw Error(serviceUnavailable)}
 csrfToken=session.csrf_token;
 const ticket=/^\?ticket=(it|personal|department)-[1-9]\d{0,18}$/.exec(window.location.search);
 if(ticket && ticket[1]!=='it'){
  window.location.replace('/account'+ticket[0]);
  return true;
 }
 if(session.can_enter_workspace || session.can_enter_inventory){
  window.location.replace('/inventory'+(ticket?.[0]||''));
  return true;
 }
 window.location.replace('/account');return true;
}
async function request(path,data){
 const fallback=path==='/api/login'||path==='/api/recovery/request'?serviceUnavailable:unconfirmedChange;
 let r;
 try{
  r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json',...(csrfToken?{'X-CSRF-Token':csrfToken}:{})},body:JSON.stringify(data)});
 }catch{throw Error(fallback)}
 const payload=await r.json().catch(()=>null);
 if(!payload||typeof payload!=='object'||Array.isArray(payload))throw Error(fallback);
 if(!r.ok)throw Object.assign(Error(typeof payload.error==='string'?payload.error:serviceUnavailable),{code:payload.code});
 return payload;
}
function showAuthFieldFeedback(field, hint, message=''){
 const invalid=Boolean(message);
 const inSetup=hint===getAuthElement('message');
 if(inSetup){
  if(invalid)field.closest('.field').after(hint);
  else getAuthElement('submit').before(hint);
  hint.classList.toggle('auth-field-error',invalid);
  hint.classList.toggle('error',invalid);
 }
 const descriptions=new Set((field.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean));
 if(invalid) {
  field.setAttribute('aria-invalid','true');descriptions.add(hint.id);
 }else{
  descriptions.delete(hint.id);
  const otherError=[...descriptions].some(id=>{
   const message=getAuthElement(id);
   return message?.matches('.auth-field-error:not([hidden])')&&message.textContent.trim();
  });
  if(!otherError)field.removeAttribute('aria-invalid');
 }
 if(descriptions.size)field.setAttribute('aria-describedby',[...descriptions].join(' '));
 else field.removeAttribute('aria-describedby');
 if(!inSetup)hint.hidden=!invalid;
 hint.textContent=message;
}
const setupPassword=getAuthElement('password'), setupConfirmation=getAuthElement('confirm-password'), setupMatchError=getAuthElement('message');
const changePassword=getAuthElement('new-password'),changeConfirmation=getAuthElement('confirm-new-password');
const recoveryPassword=getAuthElement('recovery-confirm-form').elements.password,
 recoveryConfirmation=getAuthElement('recovery-confirm-form').elements.confirmPassword,
 recoveryMatchError=getAuthElement('recovery-confirm-password-error');
const passwordPairs=[[setupPassword,setupConfirmation,setupMatchError],
 [changePassword,changeConfirmation,setupMatchError],[recoveryPassword,recoveryConfirmation,recoveryMatchError]];

const requiredAuthFeedback=new Map();
function authRequiredMessage(field){
 return field.validity.valueMissing?'Complete this required field.':
  field.form.id==='recovery-confirm-form'?'Enter the eight-digit recovery code.':'Enter the six-digit authenticator code.';
}
function showRequiredAuthFeedback(field){
 if(!requiredAuthFeedback.has(field)){
  const hint=document.createElement('small');
  hint.className='auth-field-error';
  hint.id=field.form.id+'-required-'+(field.id||field.name);
  hint.setAttribute('role','alert');
  field.closest('label').after(hint);
  requiredAuthFeedback.set(field,hint);
 }
 showAuthFieldFeedback(field,requiredAuthFeedback.get(field),authRequiredMessage(field));
}
function clearRequiredAuthFeedback(field){
 const feedback=requiredAuthFeedback.get(field);
 if(!feedback)return;
 requiredAuthFeedback.delete(field);
 showAuthFieldFeedback(field,feedback);
 feedback.remove();
}
function retireObsoletePasswordMismatch(password,confirmation,hint){
 if(!(confirmation.getAttribute('aria-describedby')||'').split(/\s+/).includes(hint.id))return;
 if(password.value&&confirmation.value&&password.value!==confirmation.value&&confirmation.willValidate)return;
 showAuthFieldFeedback(confirmation,hint);
 // A submitted mismatch cannot still be true when either required value is
 // blank. Give the now-missing field its own existing required message.
 for(const field of [password,confirmation])
  if(field.willValidate&&field.validity.valueMissing)showRequiredAuthFeedback(field);
}
for(const [password,confirmation,hint] of passwordPairs)
 for(const field of [password,confirmation])field.addEventListener('input',()=>retireObsoletePasswordMismatch(password,confirmation,hint));
function retireObsoleteReservedName(){
 const field=getAuthElement('username');
 if(mode==='setup'&&(field.getAttribute('aria-describedby')||'').split(/\s+/).includes(setupMatchError.id)&&!isReservedAccountName(field.value)&&(!field.value||field.value.trim())){
  showAuthFieldFeedback(field,setupMatchError);
  if(field.willValidate&&field.validity.valueMissing)showRequiredAuthFeedback(field);
 }
}
getAuthElement('username').addEventListener('input',retireObsoleteReservedName);
for(const id of ['form','recovery-request-form','recovery-confirm-form']){
 const form=getAuthElement(id);
 form.addEventListener('invalid',event=>{
  const field=event.target;
  if(!field.validity.valueMissing&&!field.validity.patternMismatch)return;
  event.preventDefault();
  for(const [password,confirmation,hint] of passwordPairs)
   if(confirmation.form===form)retireObsoletePasswordMismatch(password,confirmation,hint);
  if(form.id==='form')retireObsoleteReservedName();
  showRequiredAuthFeedback(field);
  if([...form.elements].find(control=>control.willValidate&&!control.validity.valid)===field)field.focus();
 },true);
 form.addEventListener('input',event=>{
  if(event.target.validity&&event.target.validity.valid)clearRequiredAuthFeedback(event.target);
  else if(requiredAuthFeedback.has(event.target))showRequiredAuthFeedback(event.target);
 });
}
function display(){
 for(const field of [...requiredAuthFeedback.keys()])if(field.form===getAuthElement('form'))clearRequiredAuthFeedback(field);
 showAuthFieldFeedback(getAuthElement('username'),setupMatchError);
 showAuthFieldFeedback(setupConfirmation,setupMatchError);
 showAuthFieldFeedback(changeConfirmation,setupMatchError);
 getAuthElement('password-recovery').hidden=!['login','login-mfa'].includes(mode);
 if(getAuthElement('password-recovery').hidden){resetRecoveryFlow();getAuthElement('password-recovery').open=false;}
 const welcomeIsVisible=mode==='setup'&&!setupWelcomeAcknowledged;
 const complete=mode==='complete';
 const enrolling=mode==='enrol'||mode==='required-enrol';
 const changingPassword=mode==='change-password';
 getAuthElement('setup-complete').hidden=!complete;
 getAuthElement('resume-hint').hidden=mode!=='resume';
 for(const id of ['auth-heading','auth-eyebrow','intro'])getAuthElement(id).hidden=complete;
 const step=mode==='setup'?(welcomeIsVisible?1:2):mode==='enrol'?3:0;
 getAuthElement('setup-progress').hidden=!step;
 getAuthElement('setup-step-label').textContent='0'+step+' / 04';
 getAuthElement('setup-progress').querySelectorAll('.steps-track span').forEach((span,index)=>span.classList.toggle('complete',index<step));
 getAuthElement('password-confirm-field').hidden=mode!=='setup';
 getAuthElement('confirm-password').required=mode==='setup';
 getAuthElement('back-to-welcome').hidden=mode!=='setup';
 getAuthElement('welcome-flow').hidden=!welcomeIsVisible;
 getAuthElement('form').hidden=welcomeIsVisible||complete;
 getAuthElement('credentials').hidden=enrolling||mode==='login-mfa'||changingPassword;
 getAuthElement('username').required=getAuthElement('password').required=!getAuthElement('credentials').hidden;
 getAuthElement('change-password-fields').hidden=!changingPassword;
 getAuthElement('new-password').required=getAuthElement('confirm-new-password').required=changingPassword;
 getAuthElement('back-to-login').hidden=!['login-mfa','required-enrol','change-password'].includes(mode);
 getAuthElement('auth-heading').textContent=welcomeIsVisible?'Welcome To Caffoot Lite':
   mode==='setup'?'Create Your Administrator':
   enrolling?'Secure Your Account':
   mode==='resume'?'Finish Administrator Setup':
   changingPassword?'Change Your Password':
   mode==='login-mfa'?'Verify Your Identity':'Welcome Back';
 getAuthElement('auth-eyebrow').textContent=mode==='setup'?'First-Time Setup':
   enrolling||mode==='login-mfa'||changingPassword?'Account Security':'Welcome To Caffoot Lite';
 getAuthElement('message').textContent='';
 getAuthElement('message').classList.remove('good','error');
 getAuthElement('enrolment').hidden=!enrolling;
 getAuthElement('enrolment').classList.toggle('required-mfa-enrolment',mode==='required-enrol');
 getAuthElement('code-field').hidden=!enrolling&&mode!=='login-mfa';
 getAuthElement('intro').textContent=welcomeIsVisible?'Your self-hosted workspace is ready to configure. Two essential steps will secure your first administrator account.':mode==='setup'?'Choose a username and password for your first administrator account. Authenticator enrolment follows.':mode==='required-enrol'?'Your assigned roles or access require MFA. Add this account to your authenticator, confirm its code, then sign in again.':mode==='enrol'?'Add the administrator account to your authenticator app, then confirm the six-digit code it generates.':mode==='resume'?'Sign in with your administrator credentials to resume MFA enrolment.':mode==='login-mfa'?'Enter the six-digit code from your authenticator app to finish signing in.':changingPassword?'Your administrator has reset your password. Choose a new password before you can access Caffoot Lite.':'Sign in with your Caffoot Lite account to access your infrastructure workspace.';
 getAuthElement('submit').textContent=mode==='setup'?'Continue To Authenticator Setup':enrolling?'Confirm MFA Setup':mode==='resume'?'Continue Enrolment':mode==='login-mfa'?'Verify & Sign In':changingPassword?'Change Password':'Sign In';
 getAuthElement('password').autocomplete=mode==='setup'?'new-password':'current-password';
 getAuthElement('code').required=enrolling||mode==='login-mfa';
}
(async()=>{try{
 if(await showSession())return;
 const r=await fetch('/api/setup/status');if(!r.ok)throw Error('Unable to check setup');
 const status=await r.json();mode=status.setupRequired?'setup':status.enrollmentPending?'resume':'login';display();
 if(mode==='login' && window.location.hash==='#session-ended'){
  const heading=document.createElement('strong');
  heading.textContent='Your Session Has Ended';
  getAuthElement('message').replaceChildren(heading,document.createElement('br'),
   document.createTextNode('Your session has ended. Please sign in again to continue using Caffoot Lite.'));
  history.replaceState(null,'','/setup'+window.location.search);
 }else if(mode==='login' && window.location.hash==='#sign-in-required'){
  getAuthElement('message').textContent='Please sign in to continue using Caffoot Lite.';
  history.replaceState(null,'','/setup'+window.location.search);
 }
 if(window.location.hash==='#mfa-removed'){
  getAuthElement('message').classList.add('good');getAuthElement('message').textContent='MFA removed. All sessions have ended. Sign in again.';
  history.replaceState(null,'','/setup');
 }
}catch(e){getAuthElement('intro').textContent=serviceUnavailable}})();
getAuthElement('get-started').addEventListener('click',()=>{
 setupWelcomeAcknowledged=true;display();getAuthElement('username').focus();
});
getAuthElement('back-to-login').addEventListener('click',()=>{
 pendingCredentials=null;clearPasswordField('password');clearPasswordChange();clearRequiredMfaDisplay();mode='login';display();getAuthElement('username').focus();
});
document.querySelectorAll('[data-reveal]').forEach(button=>{
 button.addEventListener('click',()=>{
  const input=getAuthElement(button.dataset.reveal);
  input.type=input.type==='password'?'text':'password';
  button.textContent=input.type==='password'?'Show':'Hide';
 });
});
getAuthElement('code').addEventListener('input',()=>{
 if(mode==='login-mfa' && /^[0-9]{6}$/.test(getAuthElement('code').value) && !getAuthElement('submit').disabled)
   getAuthElement('form').requestSubmit();
});
getAuthElement('form').addEventListener('submit',async e=>{
 e.preventDefault();
 if(getAuthElement('submit').disabled)return;
 if(mode==='setup'){showAuthFieldFeedback(getAuthElement('username'),setupMatchError);showAuthFieldFeedback(setupConfirmation,setupMatchError);}
 getAuthElement('submit').disabled=getAuthElement('back-to-login').disabled=true;getAuthElement('message').textContent='';getAuthElement('message').classList.remove('good','error');
 const data=pendingCredentials||{username:getAuthElement('username').value,password:getAuthElement('password').value};
 try{
 if(mode==='setup'){
   if(isReservedAccountName(data.username)){showAuthFieldFeedback(getAuthElement('username'),setupMatchError,RESERVED_ACCOUNT_NAME_MESSAGE);getAuthElement('username').focus();return;}
   if(setupPassword.value!==setupConfirmation.value){
    showAuthFieldFeedback(setupConfirmation,setupMatchError,'The passwords do not match.');setupConfirmation.focus();return;
   }
   showAuthFieldFeedback(setupConfirmation,setupMatchError);
   const r=await request('/api/setup',data);getAuthElement('secret').textContent=r.mfaSecret;mode='enrol';display();showMfaQr('setup-qr',r.mfaUri);
 }else if(mode==='resume'){
   const r=await request('/api/setup/mfa-secret',data);getAuthElement('secret').textContent=r.mfaSecret;mode='enrol';display();showMfaQr('setup-qr',r.mfaUri);
 }else if(mode==='required-enrol'){
   await request('/api/login/mfa/confirm',{...data,mfa_code:getAuthElement('code').value});
   pendingCredentials=null;clearRequiredMfaDisplay();clearPasswordField('password');mode='login';display();
   getAuthElement('message').classList.add('good');getAuthElement('message').textContent='MFA enrolled. Sign in again with your password and authenticator code.';
   getAuthElement('username').focus();
 }else if(mode==='enrol'){
   await request('/api/setup/mfa',{...data,mfa_code:getAuthElement('code').value});
   getAuthElement('code').value='';getAuthElement('confirm-password').value='';getAuthElement('secret').replaceChildren();getAuthElement('setup-qr').replaceChildren();
   mode='complete';display();
 }else if(mode==='change-password'){
   const password=getAuthElement('new-password').value,confirmation=getAuthElement('confirm-new-password').value;
   if(password!==confirmation){showAuthFieldFeedback(changeConfirmation,setupMatchError,'The passwords do not match.');changeConfirmation.focus();return;}
   showAuthFieldFeedback(changeConfirmation,setupMatchError);
   try{
     await request('/api/login/change-password',{proof:passwordChangeProof,password,confirmation});
   }catch(error){
     if(error.code==='password_change_expired'){
       clearPasswordChange();mode='login';display();getAuthElement('password').focus();
     }else getAuthElement('new-password').focus();
     throw error;
   }
   clearPasswordChange();mode='login';display();getAuthElement('password').focus();
   getAuthElement('message').classList.add('good');getAuthElement('message').textContent='Password changed successfully. Sign in again with your new password.';
 }else{
   try{
     const result=await request('/api/login',{...data,...(mode==='login-mfa'?{mfa_code:getAuthElement('code').value}:{})});
     if(result.status==='mfa enrolment required'){
       const enrolment=await request('/api/login/mfa/start',data);
       pendingCredentials=data;clearPasswordField('password');
       mode='required-enrol';getAuthElement('code').value='';display();
       getAuthElement('secret').textContent=enrolment.mfaSecret;showMfaQr('setup-qr',enrolment.mfaUri);getAuthElement('code').focus();return;
     }
     pendingCredentials=null;clearPasswordField('password');getAuthElement('code').value='';
     if(result.status==='password change required'){
       passwordChangeProof=result.proof;mode='change-password';display();getAuthElement('new-password').focus();return;
     }
     if(!await showSession())throw Error('Unable to load session');
   }catch(error){
     if(mode==='login' && error.code==='mfa_required'){
       pendingCredentials=data;clearPasswordField('password');
       mode='login-mfa';display();getAuthElement('code').focus();
       return;
     }
     if(mode==='login'){
       clearPasswordField('password');getAuthElement('password').focus();
     }else if(mode==='login-mfa'){
       getAuthElement('code').value='';getAuthElement('code').focus();
     }
     throw error.message==='invalid credentials'?Error(neutralSignInFailure):error;
   }
 }
 }catch(err){
  getAuthElement('message').classList.add('error');
  if(err.code==='login_throttled' && ['login','login-mfa','required-enrol'].includes(mode)){
   const heading=document.createElement('strong');
   heading.textContent='Sign-In Temporarily Restricted';
   getAuthElement('message').replaceChildren(heading,document.createElement('br'),document.createTextNode(err.message));
  }else getAuthElement('message').textContent=err.message;
 }
 finally{getAuthElement('submit').disabled=getAuthElement('back-to-login').disabled=false}
});

// Trim pasted padding before the browser applies the eight-character limit.
getAuthElement('recovery-confirm-form').elements.token.addEventListener('paste',event=>{
 const code=event.clipboardData?.getData('text').trim();
 if(/^[0-9]{8}$/.test(code||'')){
  event.preventDefault();event.target.value=code;
  event.target.dispatchEvent(new Event('input',{bubbles:true}));
 }
});
let recoveryRequestVersion=0;
let recoveryChallengeId='';
function showRecoveryFeedback(message,focusNext,rejected=false){
 const status=getAuthElement('recovery-message');status.classList.toggle('status',rejected);status.textContent=message;
 status.scrollIntoView({block:'center',behavior:'auto'});
 if(focusNext)focusNext.focus({preventScroll:true});
}
function resetRecoveryFlow(){
 for(const field of [...requiredAuthFeedback.keys()])if(field.form!==getAuthElement('form'))clearRequiredAuthFeedback(field);
 recoveryRequestVersion++;recoveryChallengeId='';
 showAuthFieldFeedback(recoveryConfirmation,recoveryMatchError);
 for(const id of ['recovery-request-form','recovery-confirm-form']){
  getAuthElement(id).reset();getAuthElement(id).removeAttribute('aria-busy');getAuthElement(id).querySelector('button[type="submit"]').disabled=false;
 }
 getAuthElement('recovery-confirm-form').hidden=true;getAuthElement('recovery-reset-fields').disabled=true;
 getAuthElement('recovery-request-form').hidden=false;getAuthElement('recovery-resend').hidden=true;getAuthElement('recovery-resend').disabled=false;
 getAuthElement('recovery-heading').textContent='Request A Recovery Code';
 getAuthElement('recovery-guidance').hidden=false;getAuthElement('recovery-reset-guidance').hidden=true;
 getAuthElement('recovery-message').classList.remove('status');getAuthElement('recovery-message').textContent='';
}
window.addEventListener('pagehide',resetRecoveryFlow);
getAuthElement('password-recovery').addEventListener('toggle',()=>{
 if(getAuthElement('password-recovery').open){
  getAuthElement('recovery-request-form').elements.username.focus();
 }else{
  resetRecoveryFlow();
 }
});
getAuthElement('recovery-back').addEventListener('click',()=>{
 resetRecoveryFlow();getAuthElement('password-recovery').open=false;getAuthElement(mode==='login-mfa'?'code':'username').focus();
});
getAuthElement('recovery-resend').addEventListener('click',()=>{
 const username=getAuthElement('recovery-request-form').elements.username.value;
 resetRecoveryFlow();getAuthElement('recovery-request-form').elements.username.value=username;
 showRecoveryFeedback('Requesting another code replaces the previous code.',getAuthElement('recovery-request-form').elements.username);
});
for(const id of ['recovery-request-form','recovery-confirm-form']){
 getAuthElement(id).addEventListener('submit',async event=>{
  event.preventDefault();
  const form=event.target,button=form.querySelector('button[type="submit"]');
  if(button.disabled)return;
  const requesting=id==='recovery-request-form';
  if(!requesting){
   const {password,confirmPassword}=form.elements;
   if(!password.value||!confirmPassword.value){
    showRecoveryFeedback('Enter and confirm your new password.',password.value?confirmPassword:password);
    return;
   }
   if(password.value!==confirmPassword.value){
    showAuthFieldFeedback(recoveryConfirmation,recoveryMatchError,'The passwords do not match.');recoveryConfirmation.focus();
    return;
   }
  }
  if(!requesting)showAuthFieldFeedback(recoveryConfirmation,recoveryMatchError);
  const version=++recoveryRequestVersion;
  button.disabled=true;form.setAttribute('aria-busy','true');getAuthElement('recovery-resend').disabled=true;
  if(!getAuthElement('recovery-message').classList.contains('status'))
   showRecoveryFeedback(requesting?'Requesting recovery instructions…':'Checking your recovery code…');
  try{
   const payload=Object.fromEntries(new FormData(form));
   if(!requesting){
    delete payload.confirmPassword;
    payload.challengeId=recoveryChallengeId;payload.token=payload.token.trim();
   }
   const result=await request(requesting?'/api/recovery/request':'/api/recovery/confirm',payload);
   if(version!==recoveryRequestVersion)return;
   if(requesting){
    recoveryChallengeId=result.challengeId;
    // Every neutral response opens the same next step, regardless of account eligibility.
    getAuthElement('recovery-request-form').hidden=true;
    getAuthElement('recovery-confirm-form').hidden=false;getAuthElement('recovery-reset-fields').disabled=false;
    getAuthElement('recovery-resend').hidden=false;
    getAuthElement('recovery-heading').textContent='Reset Your Password';
    getAuthElement('recovery-guidance').hidden=true;getAuthElement('recovery-reset-guidance').hidden=false;
    showRecoveryFeedback(result.message,getAuthElement('recovery-confirm-form').elements.token);
   }else{
    form.reset();recoveryChallengeId='';form.hidden=true;getAuthElement('recovery-reset-fields').disabled=true;getAuthElement('recovery-resend').hidden=true;
    getAuthElement('recovery-heading').textContent='Password Updated';
    getAuthElement('recovery-reset-guidance').hidden=true;
    showRecoveryFeedback(result.status||result.message,getAuthElement('recovery-back'));
   }
  }catch(error){
   if(version===recoveryRequestVersion)showRecoveryFeedback(error.message,getAuthElement('recovery-message'),true);
  }finally{
   if(version===recoveryRequestVersion){button.disabled=false;form.removeAttribute('aria-busy');getAuthElement('recovery-resend').disabled=false;}
  }
 });
}

getAuthElement('back-to-welcome').addEventListener('click',()=>{setupWelcomeAcknowledged=false;display();});
getAuthElement('setup-continue-sign-in').addEventListener('click',()=>{
 mode='login';getAuthElement('code').value='';display();getAuthElement('message').classList.add('good');getAuthElement('message').textContent='MFA enrolled. Sign in to continue.';
});

// Clear the displayed key when an existing-account enrolment is left or completed.
function clearRequiredMfaDisplay(){
 getAuthElement('code').value='';getAuthElement('secret').replaceChildren();getAuthElement('setup-qr').replaceChildren();
}
window.addEventListener('pagehide',()=>{pendingCredentials=null;clearRequiredMfaDisplay();clearPasswordField('password');clearPasswordChange();});
