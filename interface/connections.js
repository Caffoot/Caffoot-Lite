// Connection dialogues save independently. Keep unrelated equipment edits in the open form.
const connections = (() => {
    const switches = ['Switch','Layer 3 Switch','Router','Firewall'];
    const infrastructure = [...switches,'Server - Physical','Access Point','Wireless LAN Controller','NAS'];
    const injector = '__caffoot_builtin_poe_injector__';
    const recorder = '__caffoot_builtin_nvr__';
    const supplies = ['UPS','PDU','pdu_horizontal','pdu_vertical'];
    const powerTypes = [...infrastructure,...supplies,injector,recorder,'IP Camera'];
    const logical = [...infrastructure,'Server - Virtual','Virtual Machine'];
    const networkKinds = ['network','poeOut','wallNetwork'];
    let saved = {links:[],dependencies:[],memberships:[],sockets:[],subnetVlans:{},definitions:[]};
    let rights = {}, edits = {}, revisions = {}, post, refresh;
    const html = value => escapeHtml(String(value ?? ''));
    const button = (action,label) => '<button type="button" class="btn btn-outline" data-connect="'+html(action)+'">'+html(label)+'</button>';
    const option = (value,label,selected=false) => '<option value="'+html(value)+'"'+(selected?' selected':'')+'>'+html(label)+'</option>';
    const select = (key,label,choices) => '<label>'+label+'<select data-input="'+key+'">'+choices+'</select></label>';
    const input = (key,label,value='',attrs='') => '<label>'+label+'<input data-input="'+key+'" value="'+html(value)+'" '+attrs+'></label>';
    const control = (root,key) => root.querySelector('[data-input="'+key+'"]');
    const value = (root,key) => control(root,key)?.value.trim() || '';
    const error = (root,key,message) => ({field:control(root,key),message});
    const owner = point => Object.hasOwn(point,'device') ? 'd:'+point.device : Object.hasOwn(point,'accessory') ? 'r:'+point.accessory : 's:'+JSON.stringify([point.location,point.kind,point.label,point.feed]);
    const same = (a,b) => owner(a)===owner(b) && a.kind===b.kind && a.socket===b.socket && a.number===b.number &&
        a.interface===b.interface && (a.label||'').toLowerCase()===(b.label||'').toLowerCase();
    const lookup = point => point.device ? appState.devices.find(row=>row.id===point.device)
        : point.accessory ? appState.rackAccessories.find(row=>row.id===point.accessory) : null;
    const isVirtual = row => row.isVirtual || ['Server - Virtual','Virtual Machine'].includes(row.type);
    const rack = row => appState.racks.find(item=>item.id===row?.rackId);
    const name = row => row?.name || rackAccessoryTypeDefinitions[row?.type]?.label || 'Not Recorded';
    const block = id => appState.subnets.find(row=>row.id===id)?.name || 'Unassigned';
    function vlanName(id,scope=false) {
        const vlan=appState.vlans.find(row=>row.id===id);
        return vlan ? 'VLAN '+vlan.vlanId+' — '+vlan.name+(scope?' · '+block(vlan.parentId):'')
            : id===false?'Not A Member':'Not Recorded';
    }
    // These are separate Ethernet connections. Never add one to a numbered range.
    function managementInfo(row){
        if(!row||isVirtual(row)||row.manualModel||!switches.includes(row.type))return;
        const fact=exactDeviceModel(row.type,row.manufacturer,row.model);
        const jack=fact?.managementSocket,total=Number(row.typeDetails?.portCount);
        if(!jack||fact.status!=='Verified'||!total||total!==Number(fact.f.portCount)||
            fact.g?.reduce((sum,bank)=>sum+bank[0],0)!==total)return;
        const network=recordedNetwork(row.id);
        const inventory=network.portInventory;
        if(network.portGroups?.length||row.portEdits)return;
        if(inventory){
            const {baseline,groups,bindings,network:space}=inventory;
            if(space.retired.length||Object.keys(space.overrides).length||Object.keys(groups).length||
                Object.keys(bindings).length||space.allocated.reduce((sum,run)=>sum+run.length,0)!==total||
                baseline.mode==='copper'||baseline.identity&&
                JSON.stringify(baseline.identity)!==JSON.stringify([row.type,row.manufacturer,row.model]))return;
        }
        const caption=jack.face?(jack.mark||'Management')+' · '+jack.face:'Management Ethernet';
        return {...jack,caption};
    }
    function portName(point) {
        const row=lookup(point), type=row?.type;
        if(point.socket==='management')return managementInfo(row)?.caption||'Management Ethernet';
        if(point.location)return point.label || 'Socket Not Recorded';
        if(point.interface)return recordedNetwork(point.device).networkInterfaces?.find(item=>item.id===point.interface)?.name || 'Not Recorded';
        if(point.label)return point.label;
        const title=({powerOutput:'Outlet',powerInput:type==='Server - Physical'?'PSU':'Power Input',
            network:type===injector?'Data In':'Port',poeOut:'PoE Out'})[point.kind];
        const inventory=point.device&&recordedNetwork(point.device).portInventory;
        const mapped=point.kind==='network' && inventory && Object.entries(inventory.bindings).find(([,ordinal])=>
            portPosition(inventory.network,ordinal)===point.number);
        const alias=mapped && recordedNetwork(point.device).networkInterfaces?.find(item=>item.id===mapped[0])?.name;
        const physical=point.kind==='network'&&inventory&&point.number&&switches.includes(type)&&effectiveSocket(inventory,point.number,{}).label;
        const position=title+(point.number?' '+point.number:' Not Recorded');
        return [...new Set([position,physical,alias].filter(Boolean))].join(' · ');
    }
    function caption(point) {
        const row=lookup(point);
        return [point.location?'Wall Socket':name(row),portName(point),point.location||rack(row)?.name].filter(Boolean).join(' · ');
    }
    function readMembership(port,draft) {
        return draft?.memberships.find(item=>same(item.port,port)) || saved.memberships.find(item=>same(item.port,port))
            || {native:null,tags:null};
    }
    function membershipText(item) {
        return 'Untagged: '+vlanName(item.native)+' · Tagged: '+(item.tags===null?'Not Recorded':
            item.tags.length?item.tags.map(key=>vlanName(key)).join(', '):'Not A Member');
    }
    // Tagged VLANs are a set. A different IPAM display order is not an edit.
    function sameMembership(left,right) {
        return left===right || (Array.isArray(left)&&Array.isArray(right)&&left.length===right.length&&
            left.every(id=>right.includes(id)));
    }
    // Keep the native choice separate from the set of IPAM tags.
    function membershipControls(ports,draft) {
        if(!rights.IPAM)return '';
        const rows=ports.map(port=>readMembership(port,draft)), first=rows[0];
        const mixed=key=>rows.some(row=>!sameMembership(row[key],first[key]));
        const vlans=appState.vlans;
        const labels=new Set(vlans.map(v=>vlanName(v.id)));
        const describe=id=>vlanName(id,labels.size!==vlans.length);
        const native=mixed('native')?null:first.native;
        const different=mixed('tags');
        const keep=different ? '<div class="tag-states"><label class="connection-check">'+
            '<input type="checkbox" data-tag-state="keep" checked>Keep Existing VLANs</label></div>' : '';
        return '<h4>VLAN Membership</h4><div class="port-membership">'+
            select('native','Untagged VLAN (Native)',(mixed('native')?option('keep','Keep Mixed Values',true):'')+
                option('unknown','Not Recorded',!mixed('native')&&native===null)+option('none','Not A Member',native===false)+
                vlans.map(v=>option('id:'+v.id,describe(v.id),native===v.id)).join(''))+
            '<fieldset class="tagged-members"><legend id="tagged-label">Tagged VLANs</legend>'+
            '<button type="button" class="caffoot-search-trigger" data-tag-trigger aria-expanded="false" '+
            'aria-controls="tagged-choices" aria-labelledby="tagged-label tagged-caption"><span id="tagged-caption"></span></button>'+
            '<div id="tagged-choices" class="caffoot-search-popup" hidden><div data-tag-options>'+
            vlans.map(v=>'<label class="connection-check"><input type="checkbox" data-vlan="'+html(v.id)+'" '+
                (!different&&first.tags?.includes(v.id)?'checked':'')+'>'+html(describe(v.id))+'</label>').join('')+'</div>'+keep+'</div>'+
            (!vlans.length?'<p>Define VLANs in IPAM first.</p>':'')+
            '</fieldset></div>';
    }
    function bindTaggedDropdown(root,refreshCaption) {
        const field=root.querySelector('.tagged-members');
        const trigger=field.querySelector('[data-tag-trigger]');
        const popup=field.querySelector('#tagged-choices');
        function close(restore=false) {
            if(popup.hidden)return;
            popup.hidden=true;
            trigger.setAttribute('aria-expanded','false');
            if(restore)trigger.focus({preventScroll:true});
        }
        function open() {
            const rect=trigger.getBoundingClientRect();
            const below=root.querySelector('[data-prompt-edit="cancel"]').getBoundingClientRect().top-rect.bottom-5;
            const above=rect.top-8;
            popup.style.width=rect.width+'px';
            popup.style.left=rect.left+'px';
            popup.style.maxHeight=Math.min(270,Math.max(above,below))+'px';
            popup.hidden=false;
            const height=popup.offsetHeight;
            popup.style.top=(height<=below?rect.bottom+4:rect.top-height-4)+'px';
            trigger.setAttribute('aria-expanded','true');
        }
        trigger.addEventListener('click',()=>{
            // WebKit can leave focus on the dialogue after a pointer click.
            trigger.focus({preventScroll:true});
            if(popup.hidden)open();
            else close();
        });
        field.addEventListener('keydown',event=>{
            if(event.key==='Escape'&&!popup.hidden){
                event.preventDefault();
                close(true);
            }
            if(event.key!=='ArrowDown'&&event.key!=='ArrowUp')return;
            event.preventDefault();
            if(popup.hidden)open();
            const choices=[...popup.querySelectorAll('input:enabled')];
            const index=choices.indexOf(event.target);
            const next=event.key==='ArrowDown'?index+1:index<0?choices.length-1:index-1;
            choices[next]?.focus();
        });
        root.addEventListener('click',event=>{if(!field.contains(event.target))close();},true);
        root.addEventListener('focusin',event=>{
            if(event.target!==root&&!field.contains(event.target))close();
        });
        root.querySelector('.device-port-body').addEventListener('scroll',()=>close(popup.contains(document.activeElement)));
        const observer=new ResizeObserver(()=>{
            refreshCaption();
            if(!popup.hidden)open();
        });
        observer.observe(trigger);
        root.addEventListener('close',()=>observer.disconnect(),{once:true});
    }
    function bindMembership(root,ports,draft) {
        const native=control(root,'native');
        if(!native)return;
        const boxes=[...root.querySelectorAll('[data-vlan]')];
        const mixed=root.querySelector('[data-tag-state="keep"]');
        const rows=ports.map(port=>readMembership(port,draft));
        const trigger=root.querySelector('[data-tag-trigger]');
        const caption=trigger.querySelector('span');
        const options=root.querySelector('[data-tag-options]');
        function refreshCaption() {
            const names=boxes.filter(box=>box.checked).map(box=>box.parentElement.textContent);
            const unknown=rows[0].tags===null&&!options.dataset.edited;
            caption.textContent=mixed?.checked?'Keep Existing VLANs':names.length?names.join(', '):
                unknown?'Not Recorded':'No Tagged VLANs';
            trigger.disabled=!mixed&&!boxes.some(box=>!box.disabled);
            if(!mixed?.checked&&names.length&&caption.scrollWidth>caption.clientWidth)
                caption.textContent=names.length+(names.length===1?' VLAN Selected':' VLANs Selected');
        }
        function update(event) {
            const src=event?.target;
            if(mixed && src===mixed)mixed.checked=true;
            if(mixed && src?.hasAttribute('data-vlan'))mixed.checked=false;
            const keep=mixed?.checked;
            let removed=false;
            for(const box of boxes){
                const id=box.dataset.vlan;
                box.indeterminate=false;
                if(keep){
                    const count=rows.filter(row=>row.tags?.includes(id)).length;
                    box.indeterminate=count>0&&count<rows.length;
                    box.checked=count===rows.length;
                }
                const excluded=native.value==='id:'+id;
                box.closest('label').hidden=excluded;
                box.disabled=excluded;
                if(excluded){
                    removed ||= box.checked;
                    box.checked=false;
                    box.indeterminate=false;
                }
            }
            if(src?.hasAttribute('data-vlan') || (src===native && removed && !keep))
                options.dataset.edited='true';
            refreshCaption();
        }
        bindTaggedDropdown(root,refreshCaption);
        root.addEventListener('change',update);
        update();
    }
    function membershipChanges(root,ports,draft) {
        if(!control(root,'native'))return [];
        const selected=[...root.querySelectorAll('[data-vlan]:checked')].map(box=>box.dataset.vlan);
        const state=root.querySelector('[data-tag-state]:checked')?.dataset.tagState;
        const first=root.querySelector('[data-tag-trigger]');
        const nativeMode=value(root,'native');
        const edited=root.querySelector('[data-tag-options]').dataset.edited==='true';
        const known=id=>appState.vlans.some(v=>v.id===id);
        if(!nativeMode||nativeMode.startsWith('id:')&&!known(nativeMode.slice(3)))
            return error(root,'native','Review the current VLANs in IPAM.');
        if(selected.some(id=>!known(id)))return {field:first,message:'Review the current VLANs in IPAM.'};
        const changes=[];
        for(const port of ports){
            const previous=readMembership(port,draft);
            const native=nativeMode==='keep'?previous.native:nativeMode==='unknown'?null:nativeMode==='none'?false:nativeMode.slice(3);
            // Preserve unknown membership until someone explicitly edits the tags.
            // Keeping mixed values removes only conflicts with the new native VLAN.
            const tags=state==='keep'?(previous.tags===null?null:previous.tags.filter(id=>id!==native)):
                !edited && previous.tags===null ? null : selected;
            if(tags?.includes(native))return error(root,'native','Choose different tagged and untagged VLANs on each port.');
            if(previous.native!==native||!sameMembership(previous.tags,tags))changes.push({port,native,tags});
        }
        return changes;
    }

    function vlanRows(vlans) {
        return vlans.map(v=>{
            const members=saved.memberships.filter(item=>item.native===v.id||item.tags?.includes(v.id));
            const devices=new Set(members.map(row=>row.port.device));
            const networks=appState.subnets.filter(s=>saved.subnetVlans[s.id]===v.id);
            return '<div class="ipam-subnet-row"><div><strong>'+html(vlanName(v.id))+'</strong><p>'+
                html(networks.map(s=>s.cidr).join(', ')||'No Linked Subnets')+'</p>'+
                (rights.Devices?'<details data-members><summary>'+formatInventoryCount(devices.size,'Device')+' · '+formatInventoryCount(members.length,'Port')+'</summary>'+
                '<div class="connection-grid">'+input('search','Search Devices')+select('filter','Membership',['All','Tagged','Untagged'].map(x=>option(x,x)).join(''))+'</div>'+
                [...devices].map(id=>'<details data-member-device><summary>'+html(name(lookup({device:id})))+'</summary>'+
                    members.filter(m=>m.port.device===id).map(m=>'<p data-member-mode="'+(m.native===v.id?'Untagged':'Tagged')+'">'+
                        html(portName(m.port)+' · '+membershipText(m))+'</p>').join('')+'</details>').join('')+'</details>':'')+
                '</div><div class="ipam-subnet-row-actions">'+(edits.IPAM?button('vlan:'+v.id,'Edit VLAN')+
                '<button type="button" class="btn btn-outline" data-action="delete-vlan" data-id="'+html(v.id)+'">Delete VLAN</button>':'')+'</div></div>';
        }).join('');
    }
    function modal(trigger,title,body,submit,validate,action='Save') {
        return portPrompt(trigger,trigger,title,body,action,submit,validate);
    }
    function editVlan(trigger,row) {
        const blocks=appState.subnets.filter(s=>s.kind==='container');
        modal(trigger,row?'Edit VLAN':'Add VLAN','<div class="connection-grid">'+
            input('number','VLAN ID',row?.vlanId,'type="number" min="1" max="4094"')+input('name','Name',row?.name)+
            select('scope','IP Address Block',option('','Unassigned')+blocks.map(b=>option(b.id,b.name,row?.parentId===b.id)).join(''))+
            input('description','Description (Optional)',row?.description)+'</div>',async root=>{
                const record={...(row||{id:'vlan_'+crypto.randomUUID(),color:'indigo'}),vlanId:Number(value(root,'number')),
                    name:value(root,'name'),description:value(root,'description')};
                if(value(root,'scope'))record.parentId=value(root,'scope');else delete record.parentId;
                await post('/api/ipam/subnets/save',{changes:[{collection:'vlans',id:record.id,expected:row||null,record}],expectedVlans:[]});
                await refresh();
            },root=>{
                const number=Number(value(root,'number'));
                if(!Number.isInteger(number)||number<1||number>4094)return error(root,'number','Enter a VLAN ID from 1 to 4094.');
                if(!value(root,'name'))return error(root,'name','Enter a name.');
                if(appState.vlans.some(v=>v.id!==row?.id&&Number(v.vlanId)===number&&(v.parentId||'')===value(root,'scope')))
                    return error(root,'number','Choose an unused VLAN ID in this IP Address Block.');
            });
    }
    function subnetChoices(form) {
        const field=form.querySelector('#sub-vlan'),parent=form.querySelector('#sub-parent');
        if(!field)return;
        const choices=document.createElement('datalist');
        choices.id='subnet-vlan-choices';
        field.setAttribute('list',choices.id);
        field.after(choices);
        const update=()=>choices.innerHTML=appState.vlans.filter(v=>(v.parentId||'')===(parent?.value||''))
            .map(v=>option(v.vlanId,v.name)).join('');
        parent?.addEventListener('change',update);
        update();
    }
    document.addEventListener('input',event=>{
        const panel=event.target.closest('[data-members]');
        if(!panel)return;
        for(const group of panel.querySelectorAll('[data-member-device]')){
            const mode=value(panel,'filter');
            for(const row of group.querySelectorAll('[data-member-mode]'))row.hidden=mode!=='All'&&row.dataset.memberMode!==mode;
            group.hidden=!group.querySelector('summary').textContent.toLowerCase().includes(value(panel,'search').toLowerCase())||
                !group.querySelector('[data-member-mode]:not([hidden])');
        }
    });
    document.addEventListener('click',event=>{
        const trigger=event.target.closest('[data-connect]');
        if(!trigger)return;
        const key=trigger.dataset.connect;
        if(key.startsWith('vlan:')&&edits.IPAM)editVlan(trigger,appState.vlans.find(v=>v.id===key.slice(5)));
        if(key==='sockets'&&edits.Devices)manageSockets(trigger);
    });

    function locationOptions(selected) {
        return option('','Select Location')+getUniqueDeviceLocations().map(item=>option(item,item,item===selected)).join('');
    }
    function manageSockets(trigger) {
        const root=modal(trigger,'Add Sockets', '<div class="connection-grid">'+
            select('kind','Socket Type',option('wallNetwork','Network')+option('wallPower','Power'))+
            select('location','Location',locationOptions())+
            select('mode','Quantity',option('single','Individual')+option('range','Bulk'))+
            input('reference','Socket Reference')+'</div><div data-bulk class="connection-grid">'+
            input('prefix','Socket Prefix (Optional)')+input('start','Start Number','1','type="number" min="1"')+
            input('end','End Number','1','type="number" min="1"')+'</div><p data-preview></p><div data-sockets></div>',
            async root=>{
                const references=referencesFor(root);
                await post('/api/inventory/sockets',{kind:value(root,'kind'),location:value(root,'location'),references});
                await refresh(false);
                showToast('Sockets saved.');
            },root=>{
                if(!value(root,'location'))return error(root,'location','Select a Location.');
                if(!referencesFor(root).length)return error(root,value(root,'mode')==='range'?'end':'reference','Enter a reference or a valid range of positive whole numbers.');
            },'Add Sockets');
        function referencesFor(dialog) {
            if(value(dialog,'mode')==='single')return [value(dialog,'reference')].filter(Boolean);
            const start=Number(value(dialog,'start')),end=Number(value(dialog,'end'));
            // Larger ranges cannot fit in one inventory request.
            if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<1||end<start||end-start>1048576)return [];
            const prefix=value(dialog,'prefix');
            return Array.from({length:end-start+1},(_,i)=>prefix+(start+i));
        }
        function update() {
            const single=value(root,'mode')==='single';
            root.querySelector('[data-bulk]').hidden=single;
            control(root,'reference').parentElement.hidden=!single;
            const refs=referencesFor(root);
            root.querySelector('[data-preview]').textContent=refs.length+' Sockets · '+refs.slice(0,8).join(', ')+(refs.length>8?' … '+refs.at(-1):'');
            root.querySelector('[data-sockets]').innerHTML=saved.sockets.filter(p=>p.location===value(root,'location')&&p.kind===value(root,'kind'))
                .map(p=>'<div class="connection-line">'+html(p.label)+' '+(occupied(p,saved)?'Connected':button('remove:'+p.id,'Remove Socket'))+'</div>').join('');
        }
        root.addEventListener('input',update);
        root.addEventListener('click',async event=>{
            const task=event.target.closest('[data-connect]')?.dataset.connect;
            if(!task?.startsWith('remove:')||!confirm('Remove this socket from the Location?'))return;
            try {
                await post('/api/inventory/sockets',{remove:task.slice(7)});
                await refresh(false);
                update();
            } catch(e){ showToast(e.message,'error'); }
        });
        update();
    }

    function occupied(point,data) {
        return data.links.filter(link=>same(point,link.source)||same(point,link.target)).length;
    }
    function available(point,data) {
        return occupied(point,data)<(point.accessory&&point.kind==='network'?2:1);
    }
    function numbered(key,label,total,data,base,optional=false,jack=null) {
        const empty=option('',optional?'Not Recorded':'Select '+label);
        const free=jack&&available({...base,socket:'management'},data);
        const extra=jack?'<option value="management"'+(free?'':' disabled')+'>'+html(jack.caption)+(free?'':' · Connected')+'</option>':'';
        if(total>256){
            const field=input(key,label+(optional?' (Optional)':''),'','type="number" min="1" max="'+total+'"');
            return jack?select('connector','Connector',option('','Numbered Port')+extra)+field:field;
        }
        return select(key,label,empty+Array.from({length:total},(_,i)=>{
            const point={...base,number:i+1};
            return available(point,data)?option(i+1,portName(point)):'';
        }).join('')+extra);
    }
    const devicePoint = row => ({device:row.id});
    const rackPoint = row => ({accessory:row.id});
    function physicalInterfaces(row){
        const ids=saved.physicalInterfaces?.[row.id]||[];
        return (recordedNetwork(row.id).networkInterfaces||[]).filter(item=>ids.includes(item.id));
    }
    function hasNetworkPort(row){
        if(isVirtual(row))return false;
        if(switches.includes(row.type))return Number(row.typeDetails?.portCount)>0;
        if(row.type===injector)return Number(row.typeDetails?.poeChannelCount)>0;
        return !!(saved.ordinaryPorts?.[row.id]||saved.physicalInterfaces?.[row.id]?.length);
    }
    function portsFull(id,data){
        const limit=saved.portLimits?.[id];
        return !!limit&&data.links.filter(link=>link.kind==='network'&&
            (link.source.device===id||link.target.device===id)).length>=limit;
    }
    function portReference(name){
        return name.trim().toLowerCase().replace(/^port\s*0*([0-9]+)$/,'port $1');
    }
    function portError(point,data){
        if(!point.device||point.kind!=='network'||point.socket)return;
        const id=point.device,limit=saved.portLimits?.[id];
        if(!saved.ordinaryPorts?.[id]&&!saved.physicalInterfaces?.[id])return;
        const reference=portReference(portName(point));
        if(limit&&/^port [0-9]+$/.test(reference)){
            const number=Number(reference.slice(5));
            if(number<1||number>limit)return 'Choose a port from 1 to '+limit+'.';
        }
        if(!point.interface&&(recordedNetwork(id).networkInterfaces||[]).some(item=>
                item.name&&portReference(item.name)===reference))return 'Select the saved interface.';
        if(data.links.some(link=>[link.source,link.target].some(end=>end.device===id&&
                end.kind==='network'&&portReference(portName(end))===reference)))return 'Choose an available port.';
    }
    function ordinaryFields(row,base,data){
        const total=saved.ordinaryPorts?.[row.id]||0;
        const interfaces=physicalInterfaces(row);
        const point={...base,kind:'network'};
        const choices=interfaces.map(item=>!portError({...point,interface:item.id},data)?option('saved:'+item.id,item.name):'');
        // Keep very large quantities sparse, just as for a numbered Switch.
        if(total>256)choices.unshift(option('number','Numbered Port'));
        else for(let number=total;number>0;number--){
            const label='Port '+number;
            if(!portError({...point,number},data))
                choices.unshift(option('port:'+number,label));
        }
        return select('interface','Port',option('','Select Port')+choices.join('')+option('custom','Record A Port'))+
            '<div hidden>'+input('label','Port Reference')+'</div>'+
            (total>256?'<div hidden>'+numbered('number','Port',total,data,point)+'</div>':'');
    }
    function displayPortFields(root){
        const selected=value(root,'interface');
        control(root,'label').parentElement.parentElement.hidden=selected!=='custom';
        const number=control(root,'number');
        if(number)number.parentElement.parentElement.hidden=selected!=='number';
    }
    function connectorFields(row,base,data,power=false,key='number') {
        const details=Object.hasOwn(base,'accessory')?row:row.typeDetails||{};
        const kind=power?'powerOutput':'network';
        const total=Number(power?(row.type==='UPS'?details.powerOutlets:details.pduOutletCount):
            row.type===injector?details.poeChannelCount:details.portCount)||0;
        if(row.type===injector&&!power)return select('channel','Connector',option('network','Data In')+option('poeOut','PoE Out'))+
            '<div data-channel-port>'+numbered(key,'Port',total,data,{...base,kind})+'</div>';
        if(power||switches.includes(row.type)||Object.hasOwn(base,'accessory'))return numbered(key,power?'Outlet':'Port',total,data,{...base,kind},power,power||base.accessory?null:managementInfo(row));
        return ordinaryFields(row,base,data);
    }
    function changeChannel(root,row,base,data) {
        const kind=value(root,'channel'),previous=value(root,'number');
        const panel=root.querySelector('[data-channel-port]');
        panel.innerHTML=numbered('number','Port',Number(row.typeDetails.poeChannelCount),data,{...base,kind});
        const field=control(panel,'number');
        if(!previous)return;
        if(available({...base,kind,number:Number(previous)},data))field.value=previous;
        else showIndependentFieldErrors(panel,[{field,message:'That port is already connected. Choose another port.',
            corrected:()=>!!field.value&&available({...base,kind,number:Number(field.value)},data)}],
            {id:'connection-channel-error',className:'device-editor-field-error',focus:false});
    }
    function toggleNumber(root){
        const field=control(root,'number');
        field.disabled=value(root,'connector')==='management';
        field.closest('label').hidden=field.disabled;
    }
    function readConnector(root,base,kind) {
        const point={...base,kind:value(root,'channel')||kind};
        if(value(root,'connector')==='management'||value(root,'number')==='management')point.socket='management';
        else if(control(root,'interface')){
            const selected=value(root,'interface');
            if(selected.startsWith('saved:'))point.interface=selected.slice(6);
            if(selected.startsWith('port:'))point.number=Number(selected.slice(5));
            if(selected==='custom')point.label=value(root,'label');
            if(selected==='number')point.number=Number(value(root,'number'));
        }
        else if(value(root,'number'))point.number=Number(value(root,'number'));
        return point;
    }
    function portField(root){
        if(value(root,'interface')==='custom')return 'label';
        return control(root,'interface')&&value(root,'interface')!=='number'?'interface':'number';
    }
    function linkEditor(local,row,data,power=false,optional=false) {
        const kind=power?'wallPower':'wallNetwork';
        const possible=[...(edits.Devices?appState.devices.filter(d=>power?!isVirtual(d):hasNetworkPort(d)&&!portsFull(d.id,data)).map(devicePoint):[]),
            ...(edits.Racks?appState.rackAccessories.filter(a=>power?supplies.includes(a.type):a.type==='patch').map(rackPoint):[])];
        const modes=(optional?option('','No New Connection'):'')+(power?option('PDU','PDU')+option('UPS','UPS'):option('equipment','Equipment',optional))+
            (edits.Devices?option('wall','Wall Socket'):'');
        const markup='<div data-endpoint-editor>'+(optional?'<h4>Connect Port</h4>':'')+
            select('mode',power?'Power Source':'Connect To',modes)+'<div data-peer></div></div>';
        let peers=[];
        function bind(root){
            const panel=root.querySelector('[data-peer]');
            const equipment=lookup(local);
            const savedLocation=local.accessory?rack(equipment)?.location:equipment?.location;
            let location=savedLocation==='Unknown'?'':savedLocation;
            function source(){
                const mode=value(root,'mode');
                if(!mode){panel.innerHTML='';return;}
                if(mode==='wall'){
                    panel.innerHTML=select('location','Location',locationOptions(location))+'<div data-wall></div>';
                    wall();
                    return;
                }
                peers=possible.filter(p=>owner(p)!==owner(local)&&(!power||(mode==='UPS'?lookup(p).type==='UPS':supplies.includes(lookup(p).type)&&lookup(p).type!=='UPS')));
                panel.innerHTML=select('peer',power?mode:'Equipment',option('','Select Equipment')+peers.map((p,i)=>{
                    const item=lookup(p);
                    return option(i,[name(item),rack(item)?.name||item.location].filter(Boolean).join(' · '));
                }).join(''))+'<div data-peer-fields class="connection-grid"></div><div data-poe></div>';
            }
            function wall(){
                const location=value(root,'location');
                const sockets=saved.sockets.filter(p=>p.location===location&&p.kind===kind);
                root.querySelector('[data-wall]').innerHTML=
                    '<div class="connection-line">'+input('socket','Socket Reference'+(power?' (Optional)':''),'','list="socket-list"')+
                    '</div><datalist id="socket-list">'+sockets.map(p=>option(p.label,occupied(p,data)?'Connected':'Available')).join('')+
                    '</datalist><p data-socket-state aria-live="polite">Choose an existing reference or type a new one.</p>';
            }
            function peerFields(){
                const peer=peers[value(root,'peer')];
                root.querySelector('[data-peer-fields]').innerHTML=peer?connectorFields(lookup(peer),peer,data,power):'';
                poe(false);
            }
            function poe(keep=true){
                const peer=peers[value(root,'peer')];
                const box=root.querySelector('[data-poe]');
                if(!box||power)return;
                if(!peer||local.socket||value(root,'number')==='management'||value(root,'connector')==='management'){
                    box.replaceChildren();return;
                }
                const checked=keep&&control(box,'poe')?.checked;
                const supplier=value(box,'supplier')||(box.dataset.reverse==='true'?'there':'here');
                const suppliesPower=(type,kind)=>switches.includes(type)||type===recorder||kind==='poeOut';
                const here=suppliesPower(row.type,local.kind),there=suppliesPower(lookup(peer).type,value(root,'channel'));
                box.innerHTML=here||there?'<h4>Power</h4><label class="connection-check"><input type="checkbox" data-input="poe">Provides PoE Power</label>'+
                    (here&&there?select('supplier','Power Source',option('here',name(row))+option('there',name(lookup(peer)))):''):'';
                box.dataset.reverse=String(!here&&there);
                if(checked){
                    if(supplier==='here'?here:there){
                        control(box,'poe').checked=true;
                        if(here&&there)control(box,'supplier').value=supplier;
                    }else{
                        box.insertAdjacentHTML('beforeend','<p role="status">The selected connector cannot supply PoE. Check the power source.</p>');
                    }
                }
            }
            root.addEventListener('input',event=>{
                if(event.target!==control(root,'socket'))return;
                const reference=value(root,'socket');
                const point=socket(root);
                root.querySelector('[data-socket-state]').textContent=point?(occupied(point,data)?'Connected':'Available'):
                    reference?'Save adds this socket to the selected Location.':'Choose an existing reference or type a new one.';
            });
            root.addEventListener('change',event=>{
                const key=event.target.dataset.input;
                if(key==='poe')root.querySelector('[data-poe] [role="status"]')?.remove();
                if(key==='mode')source();
                if(key==='location'){
                    location=value(root,'location');
                    wall();
                }
                if(key==='peer')peerFields();
                if(key==='connector')toggleNumber(root);
                if(key==='number'||key==='connector')poe();
                if(key==='interface')displayPortFields(root);
                if(key==='channel'){
                    const peer=peers[value(root,'peer')];
                    changeChannel(root,lookup(peer),peer,data);
                    poe();
                }
            });
            source();
            return point=>{
                const changed=local.kind!==point.kind||local.socket!==point.socket;
                local=point;
                if(changed)poe();
            };
        }
        function socket(root){
            const location=value(root,'location'),reference=value(root,'socket').toLowerCase();
            return saved.sockets.find(p=>p.kind===kind&&p.location===location&&p.label.toLowerCase()===reference);
        }
        function read(root) {
            const mode=value(root,'mode');
            if(!mode||optional&&mode==='equipment'&&!value(root,'peer'))return {};
            let remote;
            if(mode==='wall'){
                const location=value(root,'location'),label=value(root,'socket');
                if(!location)return error(root,'location','Choose a Location.');
                if(!label&&!power)return error(root,'socket','Choose or enter a socket reference.');
                const existing=socket(root);
                if(existing&&occupied(existing,data))return error(root,'socket','Choose an available socket reference.');
                remote={kind,location,label:existing?.label||label,create:!!label&&!existing};
            }else{
                const peer=peers[value(root,'peer')];
                if(!peer)return error(root,'peer','Choose equipment.');
                remote=readConnector(root,peer,power?'powerOutput':'network');
                if(!power&&!remote.socket&&!remote.number&&!remote.interface&&!remote.label)return error(root,portField(root),'Choose or enter a port.');
                const issue=portError(remote,data);
                if(issue)return error(root,portField(root),issue);
                if((remote.number||!power)&&!available(remote,data))return error(root,portField(root),'Choose an available connector.');
            }
            const poe=!!control(root,'poe')?.checked;
            if((local.socket||remote.socket)&&(poe||local.kind==='poeOut'||remote.kind==='poeOut'))
                return error(root,'peer','Choose a network port without PoE output.');
            const reverse=power||poe&&(value(root,'supplier')==='there'||root.querySelector('[data-poe]')?.dataset.reverse==='true');
            return {link:{kind:power?'power':'network',source:reverse?remote:local,target:reverse?local:remote,poe}};
        }
        return {markup,bind,read};
    }


    function related(base,data) {
        return data.links.filter(link=>[link.source,link.target].some(point=>owner(point)===owner(base)));
    }
    function rowsFor(base,data,edit=false) {
        const rows=[];
        for(const link of related(base,data)){
            const outgoing=owner(base)===owner(link.source);
            const local=outgoing?link.source:link.target,remote=outgoing?link.target:link.source;
            const title=link.kind==='network'?'Network Connections':'Power';
            rows.push({title,item:link,label:portName(local)+(link.kind==='power'?(outgoing?' Supplies ':' From '):' ↔ ')+
                caption(remote)+(link.poe?(outgoing?' · Provides PoE Power':' · Receives PoE Power'):'')});
        }
        if(Object.hasOwn(base,'device'))for(const item of data.dependencies){
            if(item.device!==base.device&&item.provider!==base.device)continue;
            const outgoing=item.device===base.device;
            rows.push({title:outgoing?'Depends On':'Used By',item,label:[name(lookup({device:outgoing?item.provider:item.device})),
                item.category,item.notes].filter(Boolean).join(' · ')});
        }
        function section(title,inline=false){
            const items=rows.map(({title:group,label,item},index)=>group!==title?'':'<div class="connection-line" data-connection-row="'+index+'" tabindex="-1"><span>'+html(label)+'</span>'+
                (edit&&(!item.source||[item.source,item.target].every(p=>p.accessory?edits.Racks:edits.Devices))?
                    button('disconnect:'+index,item.source?'Disconnect':'Remove Dependency'):'')+'</div>').join('');
            return items?(inline?'':'<h4>'+title+'</h4>')+items:'';
        }
        const power=section('Power');
        const other=section('Network Connections')+section('Depends On')+section('Used By');
        return {body:other+power,other,power,rows,feedLines:section('Power',true)};
    }
    function details(base) {
        const body=rowsFor(base,saved).body;
        const membership=saved.memberships.filter(m=>sameOwner(base,m.port)).map(m=>
            '<p>'+html(portName(m.port)+' · '+membershipText(m))+'</p>').join('');
        return body||membership?'<section class="connection-card">'+body+(membership?'<h4>VLAN Membership</h4>'+membership:'')+'</section>':'';
    }
    function sameOwner(a,b){return owner(a)===owner(b);}

    function install(form,record,draft,accessory=false) {
        const state=structuredClone(draft||{links:[],dependencies:[],remove:[],memberships:[]});
        const current=accessory?{accessory:record.id}:{device:record?.id||''};
        const localKey=accessory?'accessory':'device';
        const original=structuredClone(saved);
        const expected={...revisions};
        const host=document.createElement('section');
        host.className='form-section-card device-review-panel full connection-card';
        const container=accessory?form:form.querySelector('#device-form-panel-networking .device-review-grid')||form.querySelector('#device-form-panel-networking');
        if(!container)return;
        if(accessory)form.querySelector('[type="submit"]')?.closest('footer,.modal-actions,.rack-form-actions')?.before(host);
        if(!host.isConnected)container.append(host);
        const powerHost=document.createElement('div');
        const powerCard=accessory?host:powerHost;
        powerHost.className='connection-card device-input-feeds';
        const readRow=()=>accessory?{...record,type:form.elements.type.value,portCount:form.elements.portCount?.value}:
            {...record,manufacturer:form.querySelector('#dev-manufacturer')?.value,model:form.querySelector('#dev-model')?.value,
                manualModel:!!form.activeModelFacts&&!form.activeModelFacts(),
                portEdits:form.hasPortEdits?.()||!!form.querySelector('#device-port-groups [data-field]'),
                id:current.device,type:form.querySelector('#dev-type').value,name:form.querySelector('#dev-name').value,
                isVirtual:isVirtualDeviceForm(),typeDetails:Object.fromEntries([...form.querySelectorAll('[data-device-detail-field]')].map(
                    node=>[node.dataset.deviceDetailField,node.value]))};
        function data(){
            const keep=item=>!state.remove.some(row=>row.id===item.id);
            return {links:original.links.filter(keep).concat(state.links),dependencies:original.dependencies.filter(keep).concat(state.dependencies)};
        }
        // The injector drawing alternates Data In and PoE Out, then shows its shared input.
        form.powerPeer=(index,total)=>{
            const point={...current,kind:'powerOutput',number:index};
            if(readRow().type===injector){
                point.kind=index===total?'powerInput':index%2?'network':'poeOut';
                point.number=index===total?1:Math.ceil(index/2);
            }
            for(const link of data().links){
                if(same(point,link.source))return caption(link.target);
                if(same(point,link.target))return caption(link.source);
            }
            return '';
        };
        function changed(){
            form.editReservationDirty=true;
            render();
            form.refreshHardwareVisibility?.();
            form.presentModelFacts?.();
        }
        // Keep the saved result out of the equipment form's pending changes.
        async function saveRelationship(table,addition,ports,memberships){
            const peers={};
            const devices=table==='links'?[addition?.source.device,addition?.target.device]:[addition.provider];
            for(const id of devices)if(id&&id!==current.device)peers[id]=expected[id];
            const connections={[table]:addition?[addition]:[],revisions:peers};
            if(ports)connections.memberships=memberships;
            const result=accessory?await post('/api/inventory/connections/save',{
                accessoryId:current.accessory,expectedRecord:record,connections
            }):await form.saveRelationship(connections,ports);
            for(const id of Object.keys(peers))revisions[id]=++expected[id];
            if(result.item){
                original[table].push(result.item);
                saved[table].push(result.item);
            }
            for(const item of memberships||[]){
                saved.memberships=saved.memberships.filter(row=>!same(row.port,item.port));
                if(item.native!==null||item.tags!==null)saved.memberships.push(item);
            }
            for(const socket of result.sockets)if(!saved.sockets.some(item=>item.id===socket.id))saved.sockets.push(socket);
            if(!form.isConnected)return;
            const field=control(powerCard,'input');
            if(addition?.kind==='power'&&field)field.value='';
            render();
            form.refreshHardwareVisibility?.();
            form.presentModelFacts?.();
            return result.portInventory;
        }
        const saveFirst='<p>Save the '+(accessory?'accessory':'Device')+' before adding connections.</p>';
        const savedType=row=>record?.id&&record.type===row.type&&isVirtual(record)===isVirtual(row);
        function ports(numbers) {
            const points=numbers.map(number=>({...current,kind:'network',number}));
            const local=points[0],row=readRow(),model=data();
            const cable=points.length===1&&available(local,model)?linkEditor(local,row,model,false,true):null;
            const existing=points.length===1?model.links.filter(l=>same(local,l.source)||same(local,l.target)):[];
            return {
                body:existing.map(link=>'<h4>Network Connection</h4><p>'+html(caption(same(local,link.source)?link.target:link.source))+'</p>').join('')+
                    (cable?.markup||'')+membershipControls(points,state),
                bind(root){cable?.bind(root);bindMembership(root,points,state);},
                validate(root){
                    const result=cable?.read(root);
                    if(result?.message)return result;
                    const rows=membershipChanges(root,points,state);
                    if(rows.message)return rows;
                },
                save(root,updates,adopt){
                    const link=cable?.read(root).link;
                    const memberships=membershipChanges(root,points,state);
                    if(!link&&!memberships.length&&!Object.keys(updates).length)return;
                    return saveRelationship('links',link,{numbers,updates,adopt},memberships);
                }
            };
        }
        function patchPorts(row){
            const drawing=CaffootEquipmentGraphics.svg({type:'patch',portCount:row.portCount});
            if(!drawing)return;
            const face=document.createElement('div');
            face.className='equipment-face patch-ports';
            face.setAttribute('role','group');
            face.setAttribute('aria-label',name(row)+' ports');
            face.innerHTML=drawing;
            face.firstElementChild.removeAttribute('aria-hidden');
            const model=data();
            for(const port of face.querySelectorAll('[data-art-port]')){
                const number=Number(port.dataset.artPort);
                const count=occupied({...current,kind:'network',number},model);
                port.setAttribute('role','button');
                port.setAttribute('aria-label','Port '+number+' · '+count+' of 2 connections');
                if(count>=2){
                    port.setAttribute('aria-disabled','true');
                    continue;
                }
                port.dataset.connect='network:'+number;
                port.dataset.endpoint=number;
                port.setAttribute('tabindex','0');
                port.onkeydown=event=>{
                    if(!['Enter',' '].includes(event.key))return;
                    event.preventDefault();
                    openNetwork(port,row,false,number);
                };
            }
            host.querySelector('.connection-actions').before(face);
        }
        function openNetwork(trigger,row,management=false,number){
            const field=connectorFields(row,current,data());
            const root=modal(trigger,'Network Connection','<p>'+html(name(row))+'</p><div data-local>'+field+'</div><div data-remote></div>',dialog=>{
                return saveRelationship('links',dialog.cable.read(dialog.querySelector('[data-remote]')).link);
            },dialog=>{
                const point=readConnector(dialog.querySelector('[data-local]'),current,'network');
                const local=dialog.querySelector('[data-local]');
                const key=portField(local);
                if(!point.socket&&!point.number&&!point.label&&!point.interface)return error(local,key,'Select or enter a port.');
                const issue=portError(point,data());
                if(issue)return error(local,key,issue);
                if(!available(point,data()))return error(local,key,'Choose an available port.');
                const remote=dialog.querySelector('[data-remote]');
                const result=dialog.cable.read(remote);
                if(result.message)return result;
            });
            const remote=root.querySelector('[data-remote]'),localRoot=root.querySelector('[data-local]');
            if(number)control(localRoot,'number').value=number;
            if(management){
                (control(localRoot,'connector')||control(localRoot,'number')).value='management';
                if(control(localRoot,'connector'))toggleNumber(localRoot);
                root.addEventListener('close',()=>requestAnimationFrame(()=>
                    form.closest('.device-editor-dialog')?.querySelector('[data-management-port]')?.focus()));
            }
            const readLocal=()=>readConnector(localRoot,current,'network');
            root.cable=linkEditor(readLocal(),row,data());
            remote.innerHTML=root.cable.markup;
            // Keep the other end of the cable in place while the user corrects this end.
            const updateLocal=root.cable.bind(remote);
            localRoot.addEventListener('input',event=>{
                if(event.target.dataset.input==='connector')toggleNumber(localRoot);
                if(event.target.dataset.input==='channel')changeChannel(localRoot,row,current,data());
                const point=readLocal();
                if(event.target.dataset.input==='interface')displayPortFields(localRoot);
                updateLocal(point);
            });
        }
        function openPower(trigger,row,number) {
            const local={...current,kind:'powerInput',...(number?{number}:{})};
            const editor=linkEditor(local,row,data(),true);
            const root=modal(trigger,'Power Connection','<p>'+html(name(row)+' · '+(number?portName(local):'Power Input'))+'</p>'+editor.markup,
                dialog=>saveRelationship('links',editor.read(dialog).link),dialog=>{
                    const result=editor.read(dialog);
                    if(result.message)return result;
                });
            editor.bind(root);
        }
        function dependency(trigger) {
            const choices=appState.devices.filter(d=>logical.includes(d.type)&&d.id!==current.device&&d.id!==record?.virtualHostId);
            modal(trigger,'Add Dependency',select('provider','Depends On',option('','Select Equipment')+choices.map(d=>option(d.id,d.name)).join(''))+
                select('category','Dependency Type (Optional)',option('','Select Dependency Type')+
                    ['Storage','Network Infrastructure','DNS Service','DHCP Service','Authentication','Application Service','Other'].map(x=>option(x,x)).join(''))+
                '<label>Notes (Optional)<textarea rows="3" placeholder="Enter Notes" data-input="notes"></textarea></label>',
                root=>saveRelationship('dependencies',{device:current.device,provider:value(root,'provider'),
                    category:value(root,'category'),notes:value(root,'notes')}),root=>{
                    if(!value(root,'provider'))return error(root,'provider','Choose equipment.');
                    if(data().dependencies.some(item=>item.device===current.device&&item.provider===value(root,'provider')&&item.category===value(root,'category')))
                        return error(root,'provider','This dependency is already recorded.');
                });
        }
        function renderManagement(row,rows){
            const slot={...current,kind:'network',socket:'management'};
            const index=rows.findIndex(({item})=>item.source&&(same(item.source,slot)||same(item.target,slot)));
            const link=rows[index]?.item;
            const info=savedType(row)&&managementInfo(record)&&managementInfo(row);
            const panel=form.querySelector('#device-detail-fields-panel');
            const dialog=form.closest('.device-editor-dialog');
            const old=dialog.querySelector('[data-management-port]');
            let strip=form.querySelector('.management-socket');
            form.managementPreview=null;
            if((!info&&!link)||!panel){
                old?.remove();strip?.remove();dialog.refreshEquipmentPreview?.();return;
            }
            if(!strip){
                strip=document.createElement('div');
                strip.className='management-socket';
                panel.prepend(strip);
            }
            const peer=link?caption(same(slot,link.source)?link.target:link.source):'';
            const name=info?.caption||'Management Ethernet';
            const button=old||document.createElement('button');
            button.type='button';
            button.className='btn btn-outline management-jack';
            button.dataset.managementPort='';
            button.dataset.busy=String(!!link);
            button.innerHTML=window.caffootEquipmentPreview.jack+html(name);
            const description=document.createElement('p');
            description.className='device-review-quiet';
            description.textContent=(info?info.medium+' · '+info.rates+' Mb/s · ':'Review the recorded connection. ')+
                (link?'Connected · '+peer:'Connect Management Port');
            button.title=description.textContent;
            button.setAttribute('aria-label',link?'View '+name+' connection to '+peer:'Connect '+name+' port');
            button.onclick=()=>{
                if(!link){openNetwork(button,readRow(),true);return;}
                dialog.querySelector('#device-form-tab-networking').click();
                const item=host.querySelector('[data-connect="disconnect:'+index+'"]')||
                    host.querySelector('[data-connection-row="'+index+'"]');
                item?.scrollIntoView({block:'center'});
                item?.focus();
            };
            if(!old||!old.closest('.equipment-face'))strip.replaceChildren(button,description);
            else strip.replaceChildren(description);
            form.managementPreview={...info,caption:name,connected:!!link};
            dialog.refreshEquipmentPreview?.();
        }
        function render() {
            const row=readRow(),type=row.type;
            const groups=rowsFor(current,data(),true);
            const {rows}=groups;
            if(!accessory)renderManagement(row,rows);
            const body=accessory?groups.body:groups.other;
            const inputsField=form.querySelector('[data-device-detail-field="powerInputCount"]');
            const grid=inputsField?.closest('.device-review-form-grid');
            const inputGroup=inputsField?.closest('.device-review-field');
            if(inputGroup&&grid){
                let section=inputGroup.closest('.device-power-section');
                if(!section){
                    section=document.createElement('div');
                    section.className='device-power-section';
                    const hints=grid.parentElement.querySelector('.device-port-guidance');
                    if(hints&&hints.parentElement===grid.parentElement)grid.append(hints);
                    grid.append(section);
                    section.append(inputGroup);
                }
                if(powerHost.parentElement!==section)section.append(powerHost);
            }else if(!accessory)form.querySelector('#device-form-panel-hardware .device-review-grid')?.append(powerHost);
            const physical=!isVirtual(row);
            const inputs=Number(row.typeDetails?.powerInputCount)||0;
            const power=physical&&powerTypes.includes(type);
            const network=physical&&(accessory?type==='patch':hasNetworkPort(savedType(row)?record:row));
            const deps=!accessory&&logical.includes(type);
            const recorded=savedType(row);
            const connect=network&&recorded&&(accessory||!portsFull(current.device,data()))?button('network','Network Connection'):'';
            const pending=!accessory&&!network&&['Ethernet','Fibre'].includes(row.typeDetails.networkConnection);
            const guidance=pending||!recorded&&(network||deps)?saveFirst:'';
            const ports=Array.from({length:inputs>32?0:inputs||1},(_,i)=>inputs?i+1:0);
            const previous=control(powerCard,'input');
            const recordedInputs=Number(record?.typeDetails?.powerInputCount)||0;
            const needsSave=power&&(!recorded||inputs!==recordedInputs);
            const feeds=needsSave?saveFirst:power?(inputs>32?input('input','Power Input','','type="number" min="1" max="'+inputs+'"')+button('power','Power Connection'):
                ports.filter(number=>available({...current,kind:'powerInput',number:number||undefined},data())).map(number=>
                    button('power:'+number,number?'Connect '+(type==='Server - Physical'?'PSU ':'Input ')+number:'Power Connection')).join('')):'';
            powerHost.hidden=accessory||!type||!(feeds||groups.power);
            powerHost.innerHTML=powerHost.hidden?'':'<h4>Power Connections</h4>'+
                groups.feedLines+(feeds?'<div class="connection-actions">'+feeds+'</div>':'');
            host.hidden=!type||!(body||guidance||connect||(accessory&&feeds)||deps);
            host.innerHTML='<h3>Connections</h3>'+guidance+'<div class="connection-actions">'+connect+(accessory?feeds:'')+
                (deps&&recorded?button('depend','Add Dependency'):'')+'</div>'+body;
            if(accessory&&connect&&Number(row.portCount)===record.portCount)patchPorts(record);
            const field=control(powerCard,'input');
            function powerError(){
                const number=Number(field.value);
                if(!Number.isSafeInteger(number)||number<1||number>inputs)return 'Enter a whole number from 1 to '+inputs+'.';
                return available({...current,kind:'powerInput',number},data())?'':'Power input '+number+' is already connected. Choose another input.';
            }
            function checkPower(focus){
                const message=powerError();
                if(message)showIndependentFieldErrors(powerCard,[{field,message,currentMessage:powerError}],
                    {id:'power-input-error',className:'device-editor-field-error',focus});
                if(message&&focus)field.closest('.connection-actions').scrollIntoView({block:'center'});
                return !message;
            }
            if(field&&previous){
                field.value=previous.value;
                if(previous.hasAttribute('aria-invalid'))checkPower(false);
            }
            host.onclick=powerHost.onclick=event=>{
                const trigger=event.target.closest('[data-connect]');
                if(!trigger)return;
                const [action,index]=trigger.dataset.connect.split(':');
                if(action==='network')openNetwork(trigger,record,false,Number(index));
                if(action==='power'){
                    if(field&&!checkPower(true))return;
                    const number=Number(index??field?.value);
                    openPower(trigger,row,number);
                }
                if(action==='depend')dependency(trigger);
                if(action==='disconnect'){
                    const item=rows[index].item;
                    if(!confirm(item.source?'Disconnect only this recorded connection?':'Remove this dependency?'))return;
                    const table=item.source?'links':'dependencies';
                    if(item.id)state.remove.push({id:item.id,table});
                    else state[table]=state[table].filter(entry=>entry!==item);
                    changed();
                }
            };
        }
        form.addEventListener('change',event=>{
            if(event.target.matches('#dev-type,#dev-manufacturer-select,#dev-model-select,#dev-deployment,[name="type"],[data-device-detail-field]'))render();
        });
        form.refreshConnections=render;
        form.addEventListener('input',event=>{
            if(event.target.matches('[data-device-detail-field="powerInputCount"]'))render();
            if(!accessory&&event.target.matches('#dev-model-custom,#dev-manufacturer-custom,[data-device-detail-field="portCount"]'))
                renderManagement(readRow(),rowsFor(current,data(),true).rows);
        });
        form.addEventListener('click',event=>{if(event.target.closest('#device-form-tab-networking,#device-form-tab-hardware'))render();});
        form.connectionDraft=()=>structuredClone(state);
        form.connectionPorts=ports;
        form.connectionPayload=id=>{
            if(!Object.values(state).some(list=>list.length))return;
            const result=structuredClone(state);
            result.revisions={};
            function resolve(point){
                if(point[localKey]==='')point[localKey]=id;
                if(point.device&&point.device!==id)result.revisions[point.device]=expected[point.device];
            }
            for(const link of result.links){resolve(link.source);resolve(link.target);}
            for(const item of result.memberships)resolve(item.port);
            for(const item of result.dependencies){resolve(item);resolve({device:item.provider});}
            for(const removal of result.remove){
                const item=original[removal.table].find(row=>row.id===removal.id);
                if(item.source){resolve(item.source);resolve(item.target);}
                else {resolve(item);resolve({device:item.provider});}
            }
            return result;
        };
        render();
    }

    function reviewMove(base,from,to,trigger) {
        const links=related(base,saved);
        if(!from||!to||from===to||!links.length)return Promise.resolve(true);
        const rackName=id=>appState.racks.find(r=>r.id===id)?.name||'Not Recorded';
        return new Promise(resolve=>{
            const row=lookup(base);
            function table(kind,title){
                const items=links.filter(link=>link.kind===kind);
                if(!items.length)return '';
                return '<h4>'+title+' · '+formatInventoryCount(items.length,'Connection')+'</h4>'+
                    '<table><thead><tr><th scope="col">'+(kind==='power'?'Power Connector':'Interface')+'</th>'+
                    '<th scope="col">Connected To</th></tr></thead><tbody>'+items.map(item=>{
                        const local=sameOwner(base,item.source)?item.source:item.target;
                        const peer=local===item.source?item.target:item.source;
                        return '<tr><td>'+html(portName(local))+'</td><td>'+html(caption(peer))+'</td></tr>';
                    }).join('')+'</tbody></table>';
            }
            const type=rackAccessoryTypeDefinitions[row.type]?.label||publicDeviceTypeName(row.type);
            const body='<strong>'+html(name(row))+'</strong><p>'+html(type)+'</p><div class="connection-grid">'+
                '<div class="connection-card">Current Rack<br>'+html(rackName(from))+'</div><div class="connection-card">Destination Rack<br>'+html(rackName(to))+'</div></div>'+
                table('network','Network Connections')+table('power','Power Connections')+
                '<p>Moving this Device will not change its documented connections. You can update them through Device Details.</p>';
            const dialog=modal(trigger||document.body,'Review Connections',body,()=>resolve(true),null,'Confirm Move');
            dialog.addEventListener('close',()=>resolve(false));
        });
    }
    return {reload:()=>refresh(false),install,managementInfo,details,reviewMove,powerTypes,portName,caption,owner,vlanName,membershipText,readMembership,
        vlanRows,subnetChoices,name,rack,lookup,same,networkKinds,button,
        get saved(){return saved;},get rights(){return rights;},get edits(){return edits;},
        update(data,read,edit,versions,send,reload){
            saved=data;rights=read;edits=edit;revisions=versions;post=send;refresh=reload;
        }};
})();
