// Measure existing journeys in CSS pixels. Each fixture names the visible state
// and the controls that must be exercised, including conditional controls.
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');
const widths = [1440, 390, 320];
const themes = ['light', 'dark'];

async function inspect({root, rules, cap, gutter, required, source, id, role, width, theme}) {
  await document.fonts.ready;
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  // A viewport change can start a real max-height transition. Wait for its
  // final scrollport before measuring containment and hit targets.
  await Promise.allSettled(document.getAnimations()
    .filter(animation=>animation instanceof CSSTransition && animation.playState==='running')
    .map(animation=>animation.finished));
  const failures = [], manual = [], labels = [];
  const context = {id, source, role, width, theme};
  function fail(selector, actual, expected, diagnostics) {
    failures.push({...context, selector, actual, expected, ...(diagnostics ? {diagnostics} : {})});
  }
  const rect = element => element.getBoundingClientRect();
  function visible(element) {
    return element.checkVisibility({opacityProperty:true, visibilityProperty:true}) &&
      rect(element).width > 0 && rect(element).height > 0;
  }
  const shells = [...document.querySelectorAll(root)].filter(visible);
  if (shells.length !== 1) {
    fail(root, shells.length, 'one visible fixture');
    return {failures, manual};
  }
  const shell = shells[0], box = rect(shell);
  if (innerWidth !== width || document.documentElement.classList.contains('dark') !== (theme === 'dark'))
    fail(root, [innerWidth, document.documentElement.className], [width, theme]);
  if (document.documentElement.scrollWidth > innerWidth)
    fail('document', document.documentElement.scrollWidth, innerWidth);
  if (cap && box.width > cap + .5) fail(root, box.width, 'maximum ' + cap);
  if (width <= 700 && gutter != null && (Math.abs(box.left-gutter) > .5 || Math.abs(innerWidth-box.right-gutter) > .5))
    fail(root, [box.left, innerWidth-box.right], 'side gutters ' + gutter);

  // Start at the source as well. A loop over visible triggers alone
  // cannot detect a missing host. Inactive panels have no layout boxes.
  for (const native of shell.querySelectorAll('select.caffoot-search-native,select[data-caffoot-search="true"]')) {
    if (!native.checkVisibility({visibilityProperty:true})) continue;
    const host=native.nextElementSibling;
    const buttons=host?.matches('.caffoot-select-host') ?
      [...host.querySelectorAll(':scope > button[type="button"].caffoot-search-trigger')] : [];
    if (buttons.length!==1 || !visible(buttons[0]))
      fail(native.id||native.name||'select',buttons.filter(visible).length,'one visible searchable select trigger');
  }
  for (const trigger of [...shell.querySelectorAll('.caffoot-search-trigger')].filter(visible)) {
    const host = trigger.parentElement, native = host.previousElementSibling;
    if (!host.matches('.caffoot-select-host') ||
        !native?.matches('select.caffoot-search-native[data-caffoot-search="true"]') ||
        visible(native) || native.tabIndex !== -1 || trigger.disabled !== native.disabled ||
        !trigger.getAttribute('aria-label')?.trim() || (!trigger.disabled && trigger.tabIndex < 0))
      fail('.caffoot-search-trigger',native?.id,'associated, named trigger matching the hidden non-tabbable select');
  }
  // UK date inputs intentionally include a calendar button in the padded
  // right-hand portion of the text input. Recognise only the real component
  // structure; require its parts and validate the reserved space before
  // treating those two particular elements as a composite control.
  for (const part of shell.querySelectorAll('.caffoot-uk-date-source,.caffoot-uk-date-text,.caffoot-uk-date-trigger')) {
    if (part.checkVisibility({visibilityProperty:true}) && !part.parentElement.matches('.caffoot-uk-date-wrap'))
      fail(part.id||part.className,part.parentElement.tagName,'direct UK date wrapper');
  }
  const datePairs = new Map();
  for (const [index,wrap] of [...shell.querySelectorAll('.caffoot-uk-date-wrap')].filter(visible).entries()) {
    const name = '.caffoot-uk-date-wrap[' + index + ']';
    const sources = [...wrap.querySelectorAll(':scope > input[type="date"].caffoot-uk-date-source[data-caffoot-uk-date="true"]')];
    const texts = [...wrap.querySelectorAll(':scope > input[type="text"].caffoot-uk-date-text')];
    const triggers = [...wrap.querySelectorAll(':scope > button[type="button"].caffoot-uk-date-trigger')];
    if (sources.length !== 1 || texts.length !== 1 || triggers.length !== 1 ||
        sources.some(visible) || !texts.every(visible) || !triggers.every(visible)) {
      fail(name, {sources:sources.length, visibleSources:sources.filter(visible).length,
        texts:texts.length, visibleTexts:texts.filter(visible).length,
        triggers:triggers.length, visibleTriggers:triggers.filter(visible).length},
        'one hidden ISO source, one visible date text input and one visible calendar trigger');
      continue;
    }
    const [text] = texts, [trigger] = triggers;
    const [iso] = sources;
    if (iso.tabIndex !== -1 || iso.getAttribute('aria-hidden') !== 'true' ||
        text.disabled !== iso.disabled || text.readOnly !== iso.readOnly || (!text.disabled && text.tabIndex < 0) ||
        trigger.disabled !== (iso.disabled || iso.readOnly) ||
        !trigger.getAttribute('aria-label')?.trim() || (!trigger.disabled && trigger.tabIndex < 0))
      fail(name,iso.id,'non-tabbable ISO source and named calendar button matching field availability');
    const t = rect(text), b = rect(trigger), css = getComputedStyle(text);
    const reserved = t.right - parseFloat(css.borderRightWidth) - parseFloat(css.paddingRight);
    if (b.left < reserved-.5 || b.right > t.right+.5 ||
        b.top < t.top-.5 || b.bottom > t.bottom+.5) {
      fail(name, {trigger:[b.left,b.top,b.right,b.bottom],
        reserved:[reserved,t.top,t.right,t.bottom],paddingRight:css.paddingRight},
        'calendar trigger inside reserved date input padding');
      continue;
    }
    datePairs.set(text,trigger);
  }

  // Steve approved only the linked Show/Hide pair in the authentication form.
  const revealPairs=new Map();
  if (shell.matches('.auth-shell #form')) {
    for (const wrap of [...shell.querySelectorAll('.password-field')].filter(visible)) {
      const [field,button]=wrap.children;
      if (wrap.childElementCount!==2 || !field?.matches('input:is([type="password"],[type="text"])') ||
          !button?.matches('button.show-password[type="button"]') || !field.id ||
          button.dataset.reveal!==field.id || document.getElementById(field.id)!==field ||
          wrap.closest('label')?.control!==field || !visible(field) || !visible(button) ||
          field.tabIndex<0 || button.tabIndex<0 || button.disabled || field.disabled ||
          button.innerText.trim()!==(field.type==='password'?'Show':'Hide')) {
        fail('.password-field',field?.id,'linked, visible, keyboard-accessible Show/Hide pair');
        continue;
      }
      const r=rect(field), b=rect(button), css=getComputedStyle(field);
      const edge=r.right-parseFloat(css.borderRightWidth)-parseFloat(css.paddingRight);
      if (b.left<edge-.5 || b.right>r.right+.5 || b.top<r.top-.5 || b.bottom>r.bottom+.5) {
        fail('.show-password',bounds(b),'inside reserved password padding from '+edge);
        continue;
      }
      revealPairs.set(field,button);
    }
  }

  // Ancestor client boxes provide diagnostic estimates, not a general
  // painted-geometry algorithm. Boxless display:contents ancestors do not clip.
  function identity(element) {
    return {
      tag:element.localName,id:element.id,classes:[...element.classList],
      type:element.getAttribute('type'),role:element.getAttribute('role'),
      action:element.getAttribute('data-action'),kind:element.getAttribute('data-kind'),
      label:element.getAttribute('aria-label'),
      buttonText:element.matches('button') ? element.innerText.trim() : undefined
    };
  }
  function bounds(r) {
    return {left:r.left,top:r.top,right:r.right,bottom:r.bottom};
  }
  function overlapDiagnostics(element) {
    const raw = bounds(rect(element));
    const clipped = {left:Math.max(0,raw.left),top:Math.max(0,raw.top),
      right:Math.min(innerWidth,raw.right),bottom:Math.min(innerHeight,raw.bottom)};
    const ancestors = [];
    const clips = value => ['auto','scroll','hidden','clip'].includes(value);
    for (let parent=element.parentElement; parent; parent=parent.parentElement) {
      const css=getComputedStyle(parent);
      if (css.display === 'contents') continue;
      const clipX=clips(css.overflowX),clipY=clips(css.overflowY);
      if (!clipX && !clipY) continue;
      const r=rect(parent);
      const left=r.left+parent.clientLeft,top=r.top+parent.clientTop;
      const client={left,top,right:left+parent.clientWidth,bottom:top+parent.clientHeight};
      ancestors.push({element:identity(parent),overflowX:css.overflowX,overflowY:css.overflowY,
        position:css.position,raw:bounds(r),client,scrollLeft:parent.scrollLeft,scrollTop:parent.scrollTop,
        scrollWidth:parent.scrollWidth,scrollHeight:parent.scrollHeight});
      if (clipX) {clipped.left=Math.max(clipped.left,client.left);clipped.right=Math.min(clipped.right,client.right);}
      if (clipY) {clipped.top=Math.max(clipped.top,client.top);clipped.bottom=Math.min(clipped.bottom,client.bottom);}
    }
    return {element:identity(element),position:getComputedStyle(element).position,
      raw,approximateClippedBounds:clipped.right>clipped.left&&clipped.bottom>clipped.top?clipped:null,
      clippingAncestors:ancestors};
  }

  // Only these approved editor structures can separate clipped fields from footer actions.
  const duplication=shell.matches('form#device-duplication-form.device-review-dialog.device-duplication-dialog');
  const ticket=shell.matches('.service-desk-dialog');
  const account=shell.matches('[data-staff-account-modal] .account-management-modal > .modal[role="dialog"]');
  const generator=shell.matches('#modal-content.ipam-modal.ipam-subnet-generator');
  const preview=shell.matches('#modal-content.ipam-modal.ipam-subnet-preview');
  const ipam=generator || preview;
  const formSelector=generator?'form#subnet-batch-generator[data-ipam-subnet-creation]':'form#subnet-batch-preview[data-ipam-subnet-creation]';
  const regionRoot=ipam?shell.querySelector(':scope > '+formSelector):shell;
  const family=duplication?'Device duplication':ipam?(generator?'IPAM generator':'IPAM preview'):account?'Manage Account':ticket?'Service Desk':shell.matches('.device-editor-dialog')?'Device':null;
  const bodySelector=ipam?'.ipam-modal-body':account?'.users-modal-scroll.account-management-content':'.device-review-body';
  const footerSelector=ipam?'footer.ipam-modal-actions':account?'.modal-actions.account-management-footer':'.device-review-footer';
  const body=family && regionRoot?.querySelector(':scope > '+bodySelector);
  const footer=family && regionRoot?.querySelector(':scope > '+footerSelector);
  const scrollChecks = new Set();
  const inside = (r,b) => r.left>=b.left-.5 && r.right<=b.right+.5 &&
    r.top>=b.top-.5 && r.bottom<=b.bottom+.5;
  const clientBox = element => {
    const r=rect(element),left=r.left+element.clientLeft,top=r.top+element.clientTop;
    return {left,top,right:left+element.clientWidth,bottom:top+element.clientHeight};
  };
  const viewport = {left:0,top:0,right:innerWidth,bottom:innerHeight};
  const footerControls = footer ? [...footer.querySelectorAll('button')].filter(visible) : [];
  // Recognise the exact approved Device or duplication header. A generic
  // header, arbitrary sibling or overlay cannot satisfy this check.
  const header=duplication?shell.querySelector(':scope > header.device-review-head'):ipam?shell.querySelector(':scope > .ipam-modal-head'):family==='Device' && shell.querySelector(':scope > header.device-heading.device-review-head');
  const tabs=header && header.querySelector(':scope > .device-form-tabs[data-device-tabs="true"][role="tablist"]');
  const headerControls=header?[...header.querySelectorAll('button')].filter(visible):[];
  const validDeviceHeader=header && tabs && visible(header) && visible(tabs) && body &&
    headerControls.filter(node=>node.matches('.device-review-close[data-action="close-modal"]')).length===1 &&
    headerControls.filter(node=>tabs.contains(node) && node.matches('[role="tab"][aria-selected="true"]')).length===1 &&
    headerControls.every(node=>inside(rect(node),rect(header))) && inside(rect(header),box) &&
    inside(rect(header),viewport) && rect(header).bottom<=rect(body).top+.5;
  const validIpamHeader=ipam && header && body &&
    shell.querySelectorAll(':scope > .ipam-modal-head').length===1 &&
    shell.querySelectorAll(':scope > form').length===1 &&
    shell.querySelectorAll(':scope > '+formSelector).length===1 &&
    header.querySelector('h2')?.innerText===(generator?'Add Multiple Subnets':'Review Subnets') &&
    headerControls.length===1 && headerControls[0].matches('button.ipam-modal-close.app-modal-close[data-action="close-modal"]') &&
    visible(header) && inside(rect(header),box) && inside(rect(header),viewport) &&
    inside(rect(headerControls[0]),rect(header)) && rect(header).bottom<=rect(body).top+.5;
  const validDuplicationHeader=duplication && header && body &&
    shell.querySelectorAll(':scope > header.device-review-head').length===1 &&
    ['Duplicate Device','Duplicate Multiple Devices'].includes(header.querySelector('h2')?.innerText) &&
    headerControls.length===1 && headerControls[0].matches('button.device-review-close[data-action="close-modal"]') &&
    visible(header) && inside(rect(header),box) && inside(rect(header),viewport) &&
    inside(rect(headerControls[0]),rect(header)) && rect(header).bottom<=rect(body).top+.5;
  const validHeader=duplication?validDuplicationHeader:ipam?validIpamHeader:validDeviceHeader;
  const fixedControls=validHeader?[...headerControls,...footerControls]:footerControls;
  let validRegions = false;
  if (family) {
    validRegions = !!(body && footer && visible(body) && visible(footer) &&
      regionRoot.querySelectorAll(':scope > '+bodySelector).length===1 &&
      regionRoot.querySelectorAll(':scope > '+footerSelector).length===1 &&
      (!(ipam || duplication) || validHeader) &&
      ['auto','scroll'].includes(getComputedStyle(body).overflowY) &&
      rect(body).bottom<=rect(footer).top+.5 &&
      inside(rect(body),box) && inside(rect(footer),box) && inside(rect(footer),viewport) &&
      (account ? footerControls.length===1 && footerControls[0].matches('[data-action="users-done-editor"]')
        : ticket ? body.matches('[data-ticket-body]') && footer.matches('footer[data-ticket-footer]') &&
        footerControls.filter(action=>action.matches('[data-ticket-dismiss],[data-ticket-save-close]')).length===1
        : footerControls.length>=2) && footerControls.every(button=>inside(rect(button),rect(footer))));
    if (!validRegions) fail(bodySelector+' / '+footerSelector,
      {body:body&&bounds(rect(body)),footer:footer&&bounds(rect(footer))},
      'separate scrollable '+family+' body and fully contained footer');
  }
  function inFlow(node, region) {
    for (let el=node; el && el!==region; el=el.parentElement) {
      const css=getComputedStyle(el);
      if (!['static','relative'].includes(css.position) || css.transform!=='none') return false;
    }
    return true;
  }
  function clippedEditorPair(a,b) {
    if (!validRegions) return false;
    const field=body.contains(a)?a:body.contains(b)?b:null;
    const action=field===a?b:a;
    const region=footerControls.includes(action)?footer:validHeader && headerControls.includes(action)?header:null;
    if (!field || !region || !inFlow(field,body) || !inFlow(action,region)) return false;
    const r=rect(field), port=clientBox(body), f=rect(action);
    // Require separation at the actual vertical clipping boundary, not just
    // an arbitrary ancestor with overflow hidden.
    if (Math.min(r.bottom,port.bottom,f.bottom)-Math.max(r.top,port.top,f.top)>.5) return false;
    scrollChecks.add(field);
    return true;
  }
  function fullyReachable(node) {
    const r=rect(node), clipped=overlapDiagnostics(node).approximateClippedBounds;
    if (!clipped || !inside(r,clipped)) return false;
    const hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
    return !!hit && (hit===node || node.contains(hit));
  }

  function luminance(rgb) {
    return rgb.map(c => c/255).map(c => c <= .04045 ? c/12.92 : ((c+.055)/1.055)**2.4)
      .reduce((sum,c,i) => sum + c * [.2126,.7152,.0722][i], 0);
  }
  function contrast(node, selector, nonText) {
    const style = getComputedStyle(node);
    const colour = nonText ? style.borderTopColor : style.color;
    let parent = nonText ? node.parentElement : node;
    for (; parent; parent = parent.parentElement) {
      const bg = getComputedStyle(parent);
      if (bg.backgroundImage !== 'none' || bg.opacity !== '1') break;
      if (bg.backgroundColor === 'rgba(0, 0, 0, 0)') continue;
      if (![colour,bg.backgroundColor].every(c => c.startsWith('rgb('))) break;
      const [a,b] = [colour,bg.backgroundColor].map(c => luminance(c.match(/\d+/g).map(Number)));
      const ratio = (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      const size = parseFloat(style.fontSize);
      const minimum = nonText || size >= 24 || (size >= 56/3 && +style.fontWeight >= 700) ? 3 : 4.5;
      if (ratio < minimum) fail(selector, ratio, 'contrast >= ' + minimum);
      return;
    }
    manual.push({...context, selector, reason:'contrast needs manual review'});
  }

  // Scroll only user-scrollable ancestors. scrollIntoView would also reveal
  // controls trapped inside overflow:hidden and could conceal a real defect.
  function reachable(node) {
    const positions = [];
    try {
      for (let el=node.parentElement; el; el=el.parentElement) {
        const css=getComputedStyle(el);
        if (css.display==='contents') continue;
        const page=el===document.scrollingElement;
        const scrollable=value=>['auto','scroll'].includes(value) || (page && value==='visible');
        const r=rect(node), port=page ? viewport : clientBox(el);
        if (!inside(r,port)) {
          positions.push([el,el.scrollLeft,el.scrollTop]);
          el.scrollBy({behavior:'instant',
            top:scrollable(css.overflowY)?(r.top+r.bottom-port.top-port.bottom)/2:0,
            left:scrollable(css.overflowX)?(r.left+r.right-port.left-port.right)/2:0});
        }
      }
      if (fullyReachable(node)) return null;
      const r=rect(node), hit=document.elementFromPoint((r.left+r.right)/2,(r.top+r.bottom)/2);
      return {...overlapDiagnostics(node),hit:hit && identity(hit)};
    } finally {
      for (const [el,left,top] of positions.reverse()) el.scrollTo({left,top,behavior:'instant'});
    }
  }

  // Keep baseline checks independent. A fixture-specific rule for :scope,
  // form or the control list must not overwrite overflow or overlap checks.
  const checks = [
    [':scope',{bounded:true}],
    ['form',{bounded:true,optional:true}],
    ['input,select,textarea,button,[role="tab"]',{control:true,optional:true}],
    ...Object.entries(rules || {})
  ];
  if (!rules?.[required]) checks.push([required,{}]);
  for (const [selector, rule] of checks) {
    const all = selector === ':scope' ? [shell] : [...shell.querySelectorAll(selector)];
    const nodes = all.filter(visible);
    // A declared count of zero is a valid expectation for a hidden control.
    // Required fixture markers must still be visible.
    if ((selector === required && !nodes.length) ||
        (rule.count != null ? nodes.length !== rule.count : !nodes.length && !rule.optional))
      fail(selector, nodes.length, rule.count ?? 'visible control');
    if (rule.present != null && all.length !== rule.present) fail(selector,all.length,'DOM count '+rule.present);
    if (rule.allVisible && nodes.length !== all.length) fail(selector,nodes.length,all.length);
    for (const [index,node] of nodes.entries()) {
      const name = selector + '[' + index + ']';
      const r = rect(node), css = getComputedStyle(node);
      if (rule.bounded && node.scrollWidth > node.clientWidth) fail(name,node.scrollWidth,node.clientWidth);
      if (r.left < -.5 || r.right > innerWidth+.5 || r.left < box.left-.5 || r.right > box.right+.5) {
        let parent = node.parentElement;
        while (parent && parent !== shell && !['auto','scroll'].includes(getComputedStyle(parent).overflowX))
          parent = parent.parentElement;
        if (!parent || parent === shell || parent.scrollWidth <= parent.clientWidth)
          fail(name,[r.left,r.right],'inside shell and viewport');
      }
      if (rule.control || rule.distinct) {
        for (const other of nodes.slice(0,index)) {
          if (other.contains(node) || node.contains(other)) continue;
          if (revealPairs.get(node)===other || revealPairs.get(other)===node) continue;
          if (datePairs.get(node) === other || datePairs.get(other) === node) continue;
          const o = rect(other);
          if (Math.min(r.bottom,o.bottom)-Math.max(r.top,o.top) > .5 &&
              Math.min(r.right,o.right)-Math.max(r.left,o.left) > .5 &&
              !clippedEditorPair(node,other))
            fail(name,other.id || other.tagName,'no overlap',{
              current:overlapDiagnostics(node),previous:overlapDiagnostics(other),
              rawIntersection:{left:Math.max(r.left,o.left),top:Math.max(r.top,o.top),
                right:Math.min(r.right,o.right),bottom:Math.min(r.bottom,o.bottom)}
            });
        }
      }
      if ((rule.reachable || node.matches('.caffoot-search-trigger,.caffoot-uk-date-trigger') ||
          revealPairs.has(node) || [...revealPairs.values()].includes(node) || (rule.text && node.matches('button')) || footerControls.includes(node)) &&
          !node.disabled) {
        const obstruction=reachable(node);
        if (obstruction) fail(name,obstruction,'reachable action');
      }
      if (rule.readable && (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth))
        fail(name,[node.scrollWidth,node.scrollHeight],'unclipped label');
      for (const [key,value] of Object.entries(rule.css || {}))
        if (css[key] !== value) fail(name+' '+key,css[key],value);
      for (const [key,value] of Object.entries(rule.size || {}))
        if (Math.abs(r[key]-value) > .5) fail(name+' '+key,r[key],value);
      for (const [key,value] of Object.entries(rule.min || {}))
        if (r[key] < value) fail(name+' '+key,r[key],'>= '+value);
      if (rule.columns && css.gridTemplateColumns.split(' ').length !== rule.columns)
        fail(name,css.gridTemplateColumns,rule.columns+' columns');
      if (rule.siblings) {
        const spec=rule.siblings,children=[...node.querySelectorAll(spec.selector)].filter(visible);
        if(spec.count!=null&&children.length!==spec.count)fail(name,children.length,'sibling count '+spec.count);
        const content = spec.fieldContent && children.map((field,index)=>{
          const caption=field.querySelector(spec.fieldContent.caption);
          const controls=[...field.querySelectorAll(spec.fieldContent.control)].filter(visible);
          const errors=[...field.querySelectorAll(spec.fieldContent.error)];
          const fieldName=name+' field '+(index+1);
          if(!caption||!visible(caption)||controls.length!==1){
            fail(fieldName,controls.length,'a visible caption and one visible control');
            return rect(field);
          }
          const [control]=controls;
          const [error]=errors;
          const invalid=control.getAttribute('aria-invalid')==='true';
          const descriptions=(control.getAttribute('aria-describedby')||'').split(/\s+/);
          if((invalid||errors.length) && (!invalid||errors.length!==1||!visible(error)||!error.id||
              document.getElementById(error.id)!==error||!descriptions.includes(error.id)||!error.textContent.trim())){
            fail(fieldName,errors.length,'one visible associated error for this invalid control');
          }
          const bounds=[rect(caption),rect(control)];
          if(error&&visible(error)){
            const message=rect(error);
            const input=bounds[1];
            const gap=message.top-input.bottom;
            if(Math.abs(gap-spec.fieldContent.errorGap)>.5||Math.abs(message.left-input.left)>.5)
              fail(fieldName,gap,'adjacent error gap '+spec.fieldContent.errorGap+' and aligned left edge');
            bounds.push(message);
          }
          return {top:Math.min(...bounds.map(item=>item.top)),bottom:Math.max(...bounds.map(item=>item.bottom)),
            left:Math.min(...bounds.map(item=>item.left)),right:Math.max(...bounds.map(item=>item.right))};
        });
        for(let index=1;index<children.length;index++){
          const previous=rect(children[index-1]),current=rect(children[index]);
          const sameRow=Math.abs(current.top-previous.top)<=.5;
          const before=content?content[index-1]:previous,after=content?content[index]:current;
          const gap=sameRow?after.left-before.right:after.top-before.bottom;
          const minimum=sameRow?spec.column:spec.row;
          if(gap<minimum-.5)fail(name,{gap,sameRow},'sibling gap >= '+minimum);
          if(!sameRow&&Math.abs(current.left-rect(children[0]).left)>.5)fail(name,current.left,'wrapped sibling aligned to first column');
        }
      }
      if (rule.fieldGap!=null) {
        const label=node.querySelector(':scope > span,:scope > label');
        const control=[...node.querySelectorAll('input,select,textarea,.caffoot-search-trigger')].find(visible);
        if(!label||!control)fail(name,null,'visible label and control');
        else{
          const l=rect(label),c=rect(control),gap=c.top-l.bottom;
          if(Math.abs(gap-rule.fieldGap)>.5||Math.abs(c.left-l.left)>.5)fail(name,{gap,labelLeft:l.left,controlLeft:c.left},'aligned label with gap '+rule.fieldGap);
        }
      }
      if (rule.fieldError) {
        const spec=rule.fieldError;
        const errors=[...shell.querySelectorAll(spec.selector)].filter(visible);
        if (errors.length!==1) {
          fail(name,errors.length,'one visible field error');
        } else {
          const error=errors[0], message=error.innerText.trim(), errorBox=rect(error);
          const group=node.closest(spec.group);
          if (!message || !error.id || node.getAttribute('aria-invalid')!=='true' ||
              !(node.getAttribute('aria-describedby')||'').split(/\s+/).includes(error.id))
            fail(name,error.id,'one associated actionable field error');
          if (!group || !group.contains(error) || errorBox.top<r.bottom-.5)
            fail(name,spec.selector,'field error beside its control group');
          const duplicates=[...document.querySelectorAll(spec.duplicates || '[role="alert"],#toast-message')]
            .filter(other=>other!==error && !other.contains(error) && !error.contains(other) &&
              visible(other) && message && other.innerText.trim()===message);
          if (duplicates.length) fail(name,duplicates.length,'no duplicated visible field error');
        }
      }
      if (rule.next) {
        const next = node.parentElement.querySelector(rule.next);
        const gap = next && visible(next) ? rect(next).top-r.bottom : null;
        if (gap == null || (rule.gap != null ? Math.abs(gap-rule.gap) > .5 : gap < rule.minGap))
          fail(name,gap,'gap '+(rule.gap ?? '>= '+rule.minGap));
      }
      // Only application-owned text. Do not send values, record names,
      // user-authored options or validation messages to the wording check.
      if (rule.title || rule.text || (rule.control && node.matches('[role="tab"]'))) {
        const label = (rule.direct ? [...node.childNodes].filter(n=>n.nodeType===Node.TEXT_NODE)
          .map(n=>n.textContent).join(' ') : node.innerText).trim();
        labels.push([JSON.stringify({...context,selector:name}),label]);
      }
      if (rule.text && node.innerText.trim() !== rule.text) fail(name,node.innerText.trim(),rule.text);
      if (rule.contrast) contrast(node,name,rule.contrast === 'border');
    }
  }
  if (validRegions) {
    const originalTop=body.scrollTop, originalLeft=body.scrollLeft;
    const checklistPositions=new Map();
    const fixedBefore=fixedControls.map(button=>bounds(rect(button)));
    const settle=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    try {
      for (const field of scrollChecks) {
        // A Device checklist scrolls independently. Exercise that scroll as well
        // as the body, then apply the same full reachability and fixed-bar checks.
        const list=field.closest('.device-review-checklist');
        if(list&&body.contains(list)&&['auto','scroll'].includes(getComputedStyle(list).overflowY)){
          if(!checklistPositions.has(list))checklistPositions.set(list,list.scrollTop);
          const item=rect(field),view=clientBox(list);
          list.scrollTop+=(item.top+item.bottom-view.top-view.bottom)/2;
        }
        const r=rect(field),port=clientBox(body);
        body.scrollTo({top:body.scrollTop+(r.top+r.bottom-port.top-port.bottom)/2,
          left:originalLeft,behavior:'instant'});
        await settle();
        const fixedStillReachable=fixedControls.every((button,index)=>{
          const now=bounds(rect(button)),before=fixedBefore[index];
          return fullyReachable(button) && Object.keys(before).every(key=>Math.abs(now[key]-before[key])<=.5);
        });
        if (!fullyReachable(field) || !inside(rect(field),clientBox(body)) || !fixedStillReachable)
          fail(field.id||field.tagName,overlapDiagnostics(field),
            'scrollable '+family+' field fully reachable with unchanged reachable '+(validHeader?'header and footer':'footer'));
      }
    } finally {
      for(const [list,top] of checklistPositions)list.scrollTop=top;
      body.scrollTo({top:originalTop,left:originalLeft,behavior:'instant'});
      await settle();
    }
  }
  return {failures, manual, labels, geometry:[box.x,box.y,box.width,box.height]};
}

function coverage(ids, seen) {
  return ids.flatMap(id => widths.flatMap(w => themes.map(t => [id,w,t].join('/'))))
    .filter(key => !seen.has(key)).map(key => 'Missing required fixture '+key);
}

function layoutSuite(fixtures) {
  const seen = new Set(), errors = [], shells = new Map(), labels = [];
  async function measure(page,id) {
    const fixture = fixtures[id];
    if (!fixture?.required || !fixture.role || !fixture.source) throw Error('Incomplete fixture '+id);
    const old = page.viewportSize();
    // A preceding save can temporarily cover the next form. Never hide or remove a notification.
    await page.locator('#toast[data-notification-type="success"]:not(.opacity-0)').waitFor({state:'detached'});
    const dark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    const setTheme = value => page.evaluate(value => {
      if (typeof caffootApplyTheme !== 'function') {
        document.documentElement.classList.toggle('dark',value);
        return;
      }
      // Apply the real theme (including enhanced selects) without the full
      // rerender that would discard the conditional state being measured.
      const key='caffoot_theme_preference', original=localStorage.getItem(key);
      try {
        localStorage.setItem(key,value?'dark':'light');
        caffootApplyTheme();
      } finally {
        if (original===null) localStorage.removeItem(key);
        else localStorage.setItem(key,original);
      }
    },value);
    try {
      for (const width of [...widths,...(fixture.additionalWidths || [])]) {
        await page.setViewportSize({width,height:width === 1440 ? 950 : 844});
        for (const theme of themes) {
          await setTheme(theme === 'dark');
          const result = await page.evaluate(inspect,{...fixture,id,width,theme,rules:fixture.rules?.(width)});
          errors.push(...result.failures);
          labels.push(...(result.labels || []));
          if (result.manual.length) console.warn(JSON.stringify(result.manual));
          if (!result.geometry) continue;
          seen.add([id,width,theme].join('/'));
          if (fixture.stable) {
            const key = [fixture.stable,width,theme].join('/');
            const expected = shells.get(key);
            if (expected != null && Math.abs(result.geometry[2]-expected) > .5)
              errors.push({id,key,source:fixture.source,role:fixture.role,selector:fixture.root,actual:result.geometry[2],expected});
            else if (expected == null) shells.set(key,result.geometry[2]);
          }
        }
      }
    } finally {
      await setTheme(dark);
      await page.setViewportSize(old);
    }
  }
  function finish() {
    for (const fixture of Object.values(fixtures)) {
      if (fixture.stable && Object.values(fixtures).filter(f=>f.stable===fixture.stable).length<2)
        errors.push('Missing comparison state for '+fixture.stable);
    }
    const additional = Object.entries(fixtures).flatMap(([id,fixture]) =>
      (fixture.additionalWidths || []).flatMap(width => themes.map(theme => [id,width,theme].join('/'))));
    const findings = [...errors,...coverage(Object.keys(fixtures),seen),
      ...additional.filter(key=>!seen.has(key)).map(key=>'Missing required fixture '+key)];
    if (labels.length) {
      const check=spawnSync('python3',[path.join(__dirname,'../../scripts/check_ui.py'),'--rendered'],
        {input:JSON.stringify(labels),encoding:'utf8'});
      if (check.status!==0) findings.push(check.error?.message || check.stderr || check.stdout || 'Wording check failed');
    }
    if (findings.length) throw Error(findings.map(f => JSON.stringify(f)).join('\n'));
  }
  return {measure,finish};
}
// Check the rendered controls, including the visible trigger of an enhanced select.
async function checkAlignedFields(page, rows, {wrapLabel, boundary}={}) {
  const oldViewport=page.viewportSize();
  const dark=await page.evaluate(()=>document.documentElement.classList.contains('dark'));
  try {
    for(const width of [1440,390,320,...(boundary||[])]) {
      await page.setViewportSize({width,height:width===1440?950:844});
      for(const theme of ['light','dark']) {
        const results=await page.evaluate(({rows,theme,wrapLabel,width})=>{
          const previous=localStorage.getItem('caffoot_theme_preference');
          localStorage.setItem('caffoot_theme_preference',theme);
          caffootApplyTheme();
          if (previous===null) localStorage.removeItem('caffoot_theme_preference');
          else localStorage.setItem('caffoot_theme_preference',previous);
          const box=element=>{
            const native=element?.matches('.caffoot-search-native');
            const visible=native?element.nextElementSibling?.querySelector('button.caffoot-search-trigger'):element;
            const {left,right,top,bottom,height,width}=visible.getBoundingClientRect();
            return {left,right,top,bottom,height,width};
          };
          const label=width===1440&&wrapLabel?document.querySelector(wrapLabel):null;
          const original=label?.style.maxInlineSize;
          const normalHeight=label?.getBoundingClientRect().height;
          if(label) label.style.maxInlineSize='6em';
          try {
            return {
              wrap:label?label.getBoundingClientRect().height>normalHeight:null,
              overflow:document.documentElement.scrollWidth>innerWidth,
              rows:rows.map(row=>row.map(selector=>box(document.querySelector(selector))))
            };
          } finally {
            if(label) label.style.maxInlineSize=original;
          }
        },{rows,theme,wrapLabel,width});
        if(wrapLabel&&width===1440) assert.equal(results.wrap,true,wrapLabel+' wraps in the alignment stress check');
        assert.equal(results.overflow,false,theme+' '+width+' page overflow');
        for(const [index,boxes] of results.rows.entries()) {
          const [first,...rest]=boxes;
          for(const [offset,field] of rest.entries()) {
            const earlier=boxes[offset];
            const name=[theme,width,rows[index][offset+1]].join(' ');
            assert.ok(field.width>0 && field.height>0,name+' is visible');
            assert.ok(Math.abs(field.height-first.height)<.75,name+' control height: '+field.height+' vs '+first.height);
            if(width>720) {
              assert.ok(Math.abs(field.top-first.top)<.75 && field.left>=earlier.right,name+' aligned control row: '+JSON.stringify(boxes));
            } else {
              assert.ok(field.top>=earlier.bottom && Math.abs(field.left-first.left)<.75,name+' controls stack: '+JSON.stringify(boxes));
            }
          }
        }
      }
    }
  } finally {
    await page.setViewportSize(oldViewport);
    await page.evaluate(dark=>{
      const previous=localStorage.getItem('caffoot_theme_preference');
      localStorage.setItem('caffoot_theme_preference',dark?'dark':'light');
      caffootApplyTheme();
      if(previous===null) localStorage.removeItem('caffoot_theme_preference');
      else localStorage.setItem('caffoot_theme_preference',previous);
    },dark);
  }
}

module.exports = {layoutSuite,inspect,coverage,checkAlignedFields};

// Allow style changes to start, then measure the actual settled finite transitions.
async function settleAppearance(page){
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await page.evaluate(()=>Promise.allSettled(document.getAnimations().filter(animation=>Number.isFinite(animation.effect?.getTiming().iterations)).map(animation=>animation.finished)));
}

// Check the rendered validation treatment, not just the presence of a CSS class.
async function checkValidationAppearance(page, field, feedback, {light, name, capture=true,checkTextContrast=false}) {
  const original=page.viewportSize();
  const preference=await page.evaluate(()=>caffootThemePreference());
  if(checkTextContrast&&!await page.evaluate(()=>!!window.axe))
    await page.addScriptTag({path:process.env.CAFFOOT_AXE_SOURCE||require.resolve('axe-core/axe.min.js')});
  const applyTheme=mode=>{localStorage.setItem('caffoot_theme_preference',mode);caffootApplyTheme();};
  try {
    for(const dark of [false,true]){
      for(const width of [1440,390,320]){
        await page.setViewportSize({width,height:original.height});
        await page.evaluate(applyTheme,dark?'dark':'light');
        await settleAppearance(page);
        await feedback.waitFor();
        const errorId=await feedback.getAttribute('id');
        const restoreFocus=await page.evaluateHandle(()=>document.activeElement);
        const disabled=await field.isDisabled();
        if(!disabled){
          // Begin at the tested control, then exercise real reverse/forward tabbing.
          await field.focus();
          await page.keyboard.press('Tab');
          await page.keyboard.press('Shift+Tab');
          assert.ok(await field.evaluate(element=>element===document.activeElement&&element.matches(':focus-visible')),
            name+' keyboard returns to the invalid control');
        }
        assert.equal(await field.getAttribute('aria-invalid'),'true');
        assert.ok((await field.getAttribute('aria-describedby')).split(/\s+/).includes(errorId));
        const appearance=await field.evaluate((element,id)=>{
          const message=document.getElementById(id);
          const control=element.getBoundingClientRect(),hint=message.getBoundingClientRect();
          const colour=getComputedStyle(message).color;
          const surface=node=>{
            for(;node;node=node.parentElement){
              const value=getComputedStyle(node).backgroundColor;
              if(value!=='rgba(0, 0, 0, 0)'&&value!=='transparent')return value;
            }
            return 'rgb(255, 255, 255)';
          };
          return {colour,shadow:getComputedStyle(element).boxShadow,background:surface(message),
            controlBackground:surface(element),focusBackground:surface(element.parentElement),
            documentFits:document.documentElement.scrollWidth<=innerWidth,
            gap:hint.top-control.bottom,overflow:hint.left<0||hint.right>innerWidth,
            focus:getComputedStyle(element).outlineColor,focusWidth:getComputedStyle(element).outlineWidth,
            focused:element.matches(':focus-visible'), disabled:element.matches(':disabled')};
        },errorId);
        const context=name+' '+width+' '+(dark?'Dark':'Light');
        const danger=dark?'rgb(254, 205, 211)':light;
        assert.equal(appearance.colour,danger,context);
        assert.ok(appearance.shadow.includes(danger),context+' independent invalid cue: '+appearance.shadow);
        assert.ok(appearance.gap>=-1&&!appearance.overflow,context+' adjacent message inside the viewport');
        const luminance=colour=>colour.match(/\d+/g).slice(0,3).map(Number).map(value=>{
          const channel=value/255;
          return channel<=0.04045?channel/12.92:((channel+0.055)/1.055)**2.4;
        }).reduce((sum,channel,index)=>sum+channel*[0.2126,0.7152,0.0722][index],0);
        const contrast=(first,second)=>{
          const values=[luminance(first),luminance(second)].sort((a,b)=>b-a);
          return (values[0]+0.05)/(values[1]+0.05);
        };
        assert.ok(contrast(appearance.colour,appearance.background)>=4.5,context+' text contrast');
        if(!appearance.disabled)assert.ok(contrast(danger,appearance.controlBackground)>=3,context+' control contrast');
        assert.ok(appearance.documentFits,context+' document has no horizontal overflow');
        if(!appearance.disabled){
          assert.ok(appearance.focused,context+' keyboard focus');
          assert.notEqual(appearance.focus,danger,context+' distinct focus colour');
          assert.ok(parseFloat(appearance.focusWidth)>0,context+' visible keyboard focus');
          assert.ok(contrast(appearance.focus,appearance.focusBackground)>=3,context+' focus contrast');
          appearance.focusContrast=contrast(appearance.focus,appearance.focusBackground);
        }
        appearance.messageContrast=contrast(appearance.colour,appearance.background);
        if(checkTextContrast){
          const result=await field.evaluate(element=>window.axe.run(element.closest('form'),{runOnly:{type:'rule',values:['color-contrast']}}));
          assert.deepEqual(result.violations,[],context+' axe text contrast');
          for(const finding of result.incomplete){
            assert.equal(finding.id,'color-contrast',context+' unexpected incomplete rule');
            for(const node of finding.nodes){
              assert.ok(node.any.length&&node.any.every(check=>check.id==='color-contrast'&&check.data.messageKey==='bgImage'),context+' only native arrow backgrounds have manual evidence');
              for(const selector of node.target){
                const sample=await page.locator(selector).evaluate(element=>{
                  const css=getComputedStyle(element),canvas=document.createElement('canvas');
                  const painter=canvas.getContext('2d');painter.font=css.font;
                  return {native:element.matches('select.input:not([multiple]):not([size])'),image:decodeURIComponent(css.backgroundImage),
                    size:css.backgroundSize,position:css.backgroundPositionX,repeat:css.backgroundRepeat,
                    foreground:css.color,background:css.backgroundColor,opacity:css.opacity,filter:css.filter,
                    textWidth:painter.measureText(element.selectedOptions[0]?.textContent||'').width,
                    available:element.clientWidth-parseFloat(css.paddingLeft)-parseFloat(css.paddingRight),
                    reserved:parseFloat(css.paddingRight)};
                });
                const arrow=dark?'#8ea5bd':'#647b91';
                assert.ok(sample.native&&sample.image.includes('data:image/svg+xml,')&&sample.image.includes("d='m1 1 5 5 5-5'")&&sample.image.includes("stroke='"+arrow+"'"),context+' inspected native chevron only');
                assert.equal(sample.size,'12px 8px');assert.equal(sample.repeat,'no-repeat');
                assert.ok(sample.position.includes('11px')&&sample.reserved>=23&&sample.textWidth<=sample.available+1,context+' arrow is outside the selected text');
                assert.equal(sample.opacity,'1');assert.equal(sample.filter,'none');
                assert.ok(sample.foreground.startsWith('rgb(')&&sample.background.startsWith('rgb('),context+' measured opaque text surface');
                const textContrast=contrast(sample.foreground,sample.background),arrowContrast=contrast(dark?'rgb(142, 165, 189)':'rgb(100, 123, 145)',sample.background);
                assert.ok(textContrast>=4.5,context+' manually measured native text contrast');
                assert.ok(arrowContrast>=3,context+' native chevron contrast');
                console.log(context+' axe incomplete, independently measured '+selector+': '+JSON.stringify({...sample,textContrast,arrowContrast}));
              }
            }
          }
        }
        console.log(context+': '+JSON.stringify(appearance));
        if(capture&&process.env.CAFFOOT_VALIDATION_SCREENSHOTS){
          await page.locator('#toast[data-notification-type="success"]:not(.opacity-0)').waitFor({state:'detached'});
          if(name.endsWith('awaiting-revalidation'))await field.press('End');
          await feedback.evaluate(element=>element.scrollIntoView({block:'center',behavior:'instant'}));
          await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
          await page.screenshot({animations:'disabled',path:process.env.CAFFOOT_VALIDATION_SCREENSHOTS+'/'+name+'-'+width+'-'+(dark?'dark':'light')+'.png'});
        }
        await restoreFocus.evaluate(element=>{if(element?.isConnected)element.focus({preventScroll:true});});
        await restoreFocus.dispose();
      }
    }
  } finally {
    await page.setViewportSize(original);
    await page.evaluate(applyTheme,preference);
  }
}
module.exports.checkValidationAppearance=checkValidationAppearance;

function contrastRatio(first,second){
  const luminance=value=>value.match(/[\d.]+/g).slice(0,3).map(Number).map(c=>c/255)
    .map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((sum,c,i)=>sum+c*[.2126,.7152,.0722][i],0);
  const values=[luminance(first),luminance(second)].sort((a,b)=>b-a);
  return (values[0]+.05)/(values[1]+.05);
}
module.exports.contrastRatio=contrastRatio;

// Measure representative affected controls through real hover and keyboard states.
async function checkControlAppearance(page, controls, name, nextControl) {
  const original=page.viewportSize(),preference=await page.evaluate(()=>caffootThemePreference());
  try {
    for(const width of [1440,390,320])for(const theme of ['light','dark']){
      await page.setViewportSize({width,height:original.height});
      await page.evaluate(theme=>{localStorage.setItem('caffoot_theme_preference',theme);caffootApplyTheme();},theme);
      await settleAppearance(page);
      for(const [label,control] of Object.entries(controls)){
        assert.ok(await control.isVisible(),name+' '+label+' representative is visible');
        const context=[name,label,width,theme].join('/');
        const states=await control.isDisabled()?['disabled']:['ordinary','hover','keyboard'];
        for(const state of states){
          await page.mouse.move(0,0);
          await control.evaluate(element=>{if(element===document.activeElement)element.blur();});
          if(state==='hover')await control.hover();
          if(state==='keyboard'){
            await control.focus();
            if(nextControl){
              // At the first button in a native dialog, reverse Tab can leave the page.
              // Exercise both keys between known neighbours and verify both focus rings.
              await page.keyboard.press('Tab');
              assert.ok(await nextControl.evaluate(element=>element===document.activeElement&&element.matches(':focus-visible')),context+' next keyboard focus');
              await page.keyboard.press('Shift+Tab');
            }else{
              await page.keyboard.press('Shift+Tab');await page.keyboard.press('Tab');
            }
            assert.ok(await control.evaluate(element=>element===document.activeElement&&element.matches(':focus-visible')),context+' actual keyboard focus');
          }
          await settleAppearance(page);
          const sample=await control.evaluate(element=>{
            const css=getComputedStyle(element);
            const surface=node=>{
              for(;node;node=node.parentElement){
                const style=getComputedStyle(node);
                if(style.opacity!=='1'||style.filter!=='none')throw Error('Composite surface requires separate measurement');
                if(style.backgroundColor==='rgba(0, 0, 0, 0)')continue;
                if(!style.backgroundColor.startsWith('rgb('))throw Error('Non-opaque surface requires separate measurement');
                if(style.backgroundImage!=='none'&&!node.matches('select.input'))throw Error('Background image requires separate measurement');
                return style.backgroundColor;
              }
              return 'rgb(255, 255, 255)';
            };
            return {foreground:css.color,background:surface(element),adjacent:surface(element.parentElement),
              border:css.borderTopColor,borderWidth:css.borderTopWidth,outline:css.outlineColor,outlineWidth:css.outlineWidth,
              placeholder:element.getAttribute('placeholder')?getComputedStyle(element,'::placeholder').color:null,
              opacity:css.opacity,disabled:element.matches(':disabled'),invalid:element.getAttribute('aria-invalid'),
              boundaryRequired:element.matches('input,select,textarea,.caffoot-search-trigger'),
              namedAction:element.matches('button')&&!!element.innerText.trim(),
              selected:element.matches('select')?element.selectedOptions.length:null,hover:element.matches(':hover')};
          });
          if(!sample.disabled){
            assert.equal(sample.opacity,'1',context+' opaque enabled control');
            assert.ok(sample.foreground.startsWith('rgb('),context+' opaque foreground');
            sample.textRatio=contrastRatio(sample.foreground,sample.background);
            assert.ok(sample.textRatio>=4.5,context+' '+state+' text contrast '+sample.textRatio);
            if(sample.placeholder){sample.placeholderRatio=contrastRatio(sample.placeholder,sample.background);assert.ok(sample.placeholderRatio>=4.5,context+' placeholder contrast');}
            sample.boundaryRatio=Math.max(contrastRatio(sample.background,sample.adjacent),parseFloat(sample.borderWidth)>0&&sample.border.startsWith('rgb(')?Math.min(contrastRatio(sample.border,sample.adjacent),contrastRatio(sample.border,sample.background)):0);
            // Text-labelled actions identify themselves through their measured text.
            // A focused field may use its actual outline as its visible boundary.
            // Invalid insets remain independently required by checkValidationAppearance.
            if(sample.boundaryRequired&&sample.invalid!=='true'){
              const focusBoundary=state==='keyboard'&&parseFloat(sample.outlineWidth)>0?contrastRatio(sample.outline,sample.adjacent):0;
              assert.ok(Math.max(sample.boundaryRatio,focusBoundary)>=3,context+' '+state+' enabled boundary '+sample.boundaryRatio);
            }else if(!sample.boundaryRequired)assert.ok(sample.namedAction,context+' text identifies the action');
            if(state==='keyboard'){
              sample.focusRatio=contrastRatio(sample.outline,sample.adjacent);
              assert.ok(parseFloat(sample.outlineWidth)>0&&sample.focusRatio>=3,context+' focus contrast');
            }
            if(state==='hover')assert.equal(sample.hover,true,context+' real hovered state');
          }
          console.log(context+'/'+state+': '+JSON.stringify(sample));
        }
      }
    }
  } finally {
    await page.setViewportSize(original);
    await page.evaluate(theme=>{localStorage.setItem('caffoot_theme_preference',theme);caffootApplyTheme();},preference);
  }
}
module.exports.checkControlAppearance=checkControlAppearance;

// A fitting outer box can still let the selected text cover the background arrow.
async function checkNativeSelectCaption(select,expected) {
  const result=await select.evaluate(control=>{
    const style=getComputedStyle(control),box=control.getBoundingClientRect();
    const caption=control.querySelector('selectedcontent');
    const bounds=caption?.getBoundingClientRect();
    const end=box.right-parseFloat(style.borderRightWidth)-parseFloat(style.paddingRight);
    return {
      label:control.selectedOptions[0].textContent,
      arrow:style.backgroundImage!=='none'&&parseFloat(style.paddingRight)>=32,
      contained:control.scrollWidth<=control.clientWidth+1,
      clipped:style.appearance!=='base-select'||!!caption&&caption.textContent===control.selectedOptions[0].textContent&&
        bounds.width>0&&bounds.height>0&&bounds.left>=box.left&&bounds.right<=end+1&&
        getComputedStyle(caption).overflow==='hidden'&&getComputedStyle(caption).textOverflow==='ellipsis'
    };
  });
  assert.deepEqual(result,{label:expected,arrow:true,contained:true,clipped:true});
}
module.exports.checkNativeSelectCaption=checkNativeSelectCaption;
