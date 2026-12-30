// The diagram, installation list and local downloads share the same authorised records.
const topology = (() => {
    const {owner,same,portName,caption,lookup,rack,membershipText,readMembership,vlanName,name}=connections;
    const html=value=>escapeHtml(String(value??''));
    const unknown='Not Recorded';
    const injector='__caffoot_builtin_poe_injector__';
    const defaults={view:'Overall',location:'',network:'',vlan:'',detail:false,list:false};
    let options={...defaults};
    const hues={power:'#137657',network:'#24619b',logical:'#7052a3',hosting:'#16734b',dependency:'#99421a',wireless:'#476887'};
    const typeName=row=>rackAccessoryTypeDefinitions[row.type]?.label||publicDeviceTypeName(row.type);
    const place=row=>rack(row)?.location||(!row.rackId&&row.location)||unknown;
    const rank=row=>['UPS','PDU','Firewall','Router','Layer 3 Switch','Switch','Server - Physical'].indexOf(row.type);
    const option=(id,label,value)=>'<option value="'+html(id)+'"'+(id===value?' selected':'')+'>'+html(label)+'</option>';
    const compare=(a,b)=>String(a).localeCompare(String(b),'en-GB',{numeric:true});
    function graphic(row) {
        const descriptor=savedEquipmentDescriptor(row);
        return descriptor&&window.caffootEquipmentPreview.drawing(descriptor,false).svg;
    }
    function placement(row) {
        const housing=rack(row);
        if(!housing)return '';
        const start=row.rackUStart||row.startU, height=row.rackUHeight||row.heightU||(row.rackUEnd&&row.rackUEnd-start+1);
        const shelf=appState.rackAccessories.find(item=>item.id===row.rackShelfAccessoryId);
        const unit=shelf?shelf.startU:start;
        const end=Number(unit)+Number(shelf?.heightU||height||1)-1;
        return [housing.name,shelf?.name, (shelf?.face||row.face||'front')==='rear'?'Rear':'Front',
            row.side||row.rackSide,unit?'U'+unit+(end>unit?'–U'+end:''):unknown].filter(Boolean).join(' · ');
    }
    function wirelessSymbol() {
        const arc = radius => Array.from({length:13}, (_, i) => {
            const angle = (i - 6) * Math.PI / 24;
            return [12 + Math.sin(angle) * radius, 20 - Math.cos(angle) * radius];
        });
        const dot = Array.from({length:13}, (_, i) => {
            const angle = i * Math.PI / 6;
            return [12 + Math.cos(angle), 20 + Math.sin(angle)];
        });
        return [arc(13), arc(9), arc(5), dot];
    }
    function wallPoints() {
        const {sockets,links}=connections.saved;
        return [...sockets,...links.flatMap(item=>[item.source,item.target])].filter(point=>point.location);
    }
    function project(filter=options) {
        const {view,location,network,vlan,detail}=filter;
        const overall=view==='Overall',showNetwork=overall||view==='Network',showPower=overall||view==='Power';
        const showDependencies=overall||view==='Dependencies';
        const nodes=new Map(),edges=[],entries=[],saved=connections.saved;
        const add=(id,label,extra={})=>nodes.set(id,{id,label,...extra});
        const addRow=(kind,source,target,columns,extra={})=>entries.push({kind,source,target,columns,...extra});
        function link(kind,source,target,label,directed=false,extra={}){
            if(!nodes.has(source)||!nodes.has(target))return;
            edges.push({source,target,label,kind,directed,colour:hues[kind],...extra});
        }
        for(const row of devicesAtCurrentLocations(appState.devices)){
            const addressRows=deviceAddressRows(row);
            const addresses=addressRows.map(a=>a.address).filter(Boolean);
            const position=placement(row);
            const lines=[row.name,publicDeviceTypeName(row.type),[place(row),position].filter(Boolean).join(' · ')];
            if(showNetwork&&addresses.length)lines.push(addresses.join(', '));
            add('d:'+row.id,lines.join('\n'),{device:row.id,row,graphic:graphic(row),location:place(row),position});
        }
        for(const row of appState.rackAccessories){
            const position=placement(row);
            add('r:'+row.id,[name(row),typeName(row),place(row),position].filter(Boolean).join('\n'),
                {row,location:place(row),position,graphic:CaffootEquipmentGraphics.svg({type:row.type,portCount:row.portCount,pduOutletCount:row.pduOutletCount})});
        }
        for(const point of wallPoints()){
            const power=point.kind==='wallPower';
            if(power?!showPower:!showNetwork)continue;
            add(owner(point),['Wall Socket',power?'Power':'Network',point.location,portName(point)].join('\n'),
                {location:point.location,socket:true,wallPower:power});
        }
        if(showNetwork){
            for(const row of appState.vlans)add('v:'+row.id,vlanName(row.id,true),{logical:true});
            for(const row of appState.subnets.filter(s=>(s.kind||'network')==='network')){
                const id='n:'+row.id,vid=saved.subnetVlans[row.id];
                const label=[row.name,row.cidr,vid?vlanName(vid):row.vlan?'Recorded VLAN '+row.vlan:''].filter(Boolean).join('\n');
                add(id,label,{logical:true});
                if(vid)link('logical',id,'v:'+vid,'Subnet VLAN');
                addRow('Subnets',id,vid?'v:'+vid:null,[row.name,row.cidr,vid?vlanName(vid,true):row.vlan?'Recorded VLAN '+row.vlan:unknown]);
            }
            for(const row of appState.devices){
                const source='d:'+row.id;
                if(row.typeDetails?.networkConnection==='Wi-Fi'){
                    add('wifi','Wi-Fi',{wireless:true});
                    link('wireless','wifi',source,'Wireless');
                    addRow('Network',source,null,[row.name,'Wi-Fi',unknown]);
                }
                for(const address of deviceAddressRows(row)){
                    const subnet=address.mode==='managed'&&appState.subnets.find(s=>(s.kind||'network')==='network'&&
                        (address.subnetId?s.id===address.subnetId:ipBelongsToSubnet(address.address,s.cidr)));
                    if(!subnet)continue;
                    link('logical',source,'n:'+subnet.id,'Recorded Address');
                    addRow('Addresses',source,'n:'+subnet.id,[row.name,address.address,subnet.cidr]);
                }
            }
            for(const item of saved.memberships){
                const source=owner(item.port);
                const title=portName(item.port);
                for(const key of [item.native,...(item.tags||[])].filter(Boolean))
                    link('logical',source,'v:'+key,title+' · '+(item.native===key?'Untagged':'Tagged'),false,{port:item.port});
                addRow('VLAN Membership',source,null,[caption(item.port),vlanName(item.native,true),
                    item.tags===null?unknown:item.tags.length?item.tags.map(id=>vlanName(id,true)).join(', '):'Not A Member'],{item});
            }
        }
        for(const item of saved.links){
            const {source:a,target:b,kind,poe}=item;
            const source=owner(a),target=owner(b);
            if(kind==='network'&&showNetwork){
                const sameNumber=overall&&a.device&&b.device&&a.number&&a.number===b.number&&a.kind===b.kind;
                const connector=point=>sameNumber?name(lookup(point))+' · '+portName(point):portName(point);
                const label=(detail||overall?connector(a)+' ↔ '+connector(b):'Network')+(poe?' · PoE':'');
                const ends=[a,b].filter(p=>p.device&&!p.socket&&['Switch','Router','Firewall','Layer 3 Switch'].includes(lookup(p)?.type));
                const description=connections.rights.IPAM?ends.map(p=>caption(p)+' · '+membershipText(readMembership(p))).join('\n'):'';
                link('network',source,target,label,poe,{item});
                addRow('Network',source,target,[caption(a)+(poe?' · Provides PoE Power':''),caption(b),description||unknown],{item});
            }
            if(showPower&&(kind==='power'||poe)){
                const label=poe?'PoE · '+portName(a)+(detail?'\n→ '+portName(b):''):detail||overall?
                    (a.location&&!a.label?'':'Power · ')+portName(a)+'\n→ '+portName(b):'Power';
                if(!overall||!poe)link('power',source,target,label,true,{item});
                addRow('Power',target,source,[poe?caption(b)+' · PoE':caption(b),a.location?'Wall Socket · '+a.location:name(lookup(a)),portName(a)],{item});
            }
        }
        if(showDependencies){
            for(const item of saved.dependencies){
                const source='d:'+item.device,target='d:'+item.provider;
                link('dependency',source,target,'Depends On'+(item.category?' · '+item.category:''),true);
                addRow('Dependencies',source,target,[name(lookup({device:item.device})),name(lookup({device:item.provider})),
                    [item.category||unknown,item.notes].filter(Boolean).join(' · ')]);
            }
            for(const row of appState.devices.filter(row=>row.virtualHostId&&isRecordedVirtualMachine(row))){
                const host='d:'+row.virtualHostId,guest='d:'+row.id;
                link('hosting',host,guest,'Hosts VM',true);
                if(nodes.has(host))addRow('Dependencies',guest,host,[row.name,nodes.get(host).row.name,'VM Hosting']);
            }
        }
        // Keep a selected logical scope separate from arbitrary neighbours on other networks.
        const selected=new Set();
        const incident=id=>edges.filter(e=>e.source===id||e.target===id);
        const other=(e,id)=>e.source===id?e.target:e.source;
        const byNetwork=new Set(network?['n:'+network]:[]);
        if(network&&saved.subnetVlans[network])byNetwork.add('v:'+saved.subnetVlans[network]);
        if(vlan)byNetwork.add('v:'+vlan);
        if(vlan&&!network)for(const [id,vid] of Object.entries(saved.subnetVlans))if(vlan===vid)byNetwork.add('n:'+id);
        if(network&&vlan&&saved.subnetVlans[network]!==vlan)byNetwork.clear();
        const inScope=point=>saved.memberships.some(m=>same(m.port,point)&&[m.native,...(m.tags||[])].some(id=>byNetwork.has('v:'+id)));
        const connectedInScope=id=>incident(id).some(e=>e.kind==='network'&&[e.item.source,e.item.target].some(inScope));
        for(const node of nodes.values()){
            if(location&&node.location!==location)continue;
            if((network||vlan)&&!byNetwork.has(node.id)&&!incident(node.id).some(e=>byNetwork.has(other(e,node.id)))&&
                !(location&&connectedInScope(node.id)))continue;
            if(!overall&&!showNetwork&&!incident(node.id).length)continue;
            if(!overall&&showNetwork&&!node.logical&&!node.socket&&!node.wireless&&!incident(node.id).length&&!entries.some(item=>item.source===node.id))continue;
            selected.add(node.id);
        }
        const visible=new Set(selected);
        function matchesCable(edge){
            if(!network&&!vlan)return true;
            return [edge.item.source,edge.item.target].some(point=>inScope(point)||
                incident(owner(point)).some(e=>e.kind==='logical'&&e.target.startsWith('n:')&&byNetwork.has(e.target)));
        }
        for(const edge of edges)if(selected.has(edge.source)||selected.has(edge.target)){
            if(edge.kind==='network'&&!matchesCable(edge))continue;
            if((network||vlan)&&edge.kind==='logical'&&!byNetwork.has(edge.target))continue;
            visible.add(edge.source);visible.add(edge.target);
        }
        // Extend a documented cable through the same patch socket or the matching injector channel.
        const paths=new Set();
        const queue=edges.filter(e=>e.kind==='network'&&matchesCable(e)&&(selected.has(e.source)||selected.has(e.target)));
        for(const edge of queue){
            if(paths.has(edge))continue;
            paths.add(edge);
            visible.add(edge.source);visible.add(edge.target);
            for(const point of [edge.item.source,edge.item.target]){
                if(!point.accessory&&lookup(point)?.type!==injector)continue;
                for(const candidate of incident(owner(point))){
                    if(candidate.kind!=='network'||paths.has(candidate))continue;
                    if([candidate.item.source,candidate.item.target].some(p=>owner(p)===owner(point)&&p.number===point.number))queue.push(candidate);
                }
            }
        }
        for(const id of visible)if(id.startsWith('n:')&&saved.subnetVlans[id.slice(2)])visible.add('v:'+saved.subnetVlans[id.slice(2)]);
        const cables=new Set([...paths].map(e=>e.item));
        const ports=[...cables].flatMap(item=>[item.source,item.target]);
        const relevantPort=point=>selected.has(owner(point))||ports.some(other=>same(point,other));
        for(const edge of edges){
            if(edge.port&&relevantPort(edge.port)&&(!(network||vlan)||byNetwork.has(edge.target)))visible.add(edge.target);
        }
        const displayed=edges.filter(e=>visible.has(e.source)&&visible.has(e.target)&&
            (e.kind!=='network'||paths.has(e))&&(!e.port||relevantPort(e.port)));
        if(connections.rights.IPAM)for(const port of ports){
            if(port.socket||!['Switch','Layer 3 Switch','Router','Firewall'].includes(lookup(port)?.type)||readMembership(port).port)continue;
            addRow('VLAN Membership',owner(port),null,[caption(port),unknown,unknown],{item:{port}});
        }
        for(const id of visible){
            const node=nodes.get(id);
            if(node.row&&node.position)addRow('Installation',id,null,[name(node.row),node.position,typeName(node.row)]);
            if(node.row?.type===injector&&showNetwork&&(detail||overall)){
                const channels=new Set([...cables].flatMap(l=>[l.source,l.target]).filter(p=>owner(p)===id).map(p=>p.number));
                for(const number of channels){
                    const pair='Data In '+number+' ↔ PoE Out '+number;
                    node.label+='\n'+pair;
                    addRow('Network',id,null,[name(node.row),pair,'Internal Pair']);
                }
            }
        }
        const groups=['Installation','Network','Addresses','Subnets','VLAN Membership','Power','Dependencies'];
        const lines=entries.filter(item=>visible.has(item.source)&&(!item.target||visible.has(item.target))&&
            (item.kind!=='Network'||!item.item||cables.has(item.item))&&
            (item.kind!=='VLAN Membership'||relevantPort(item.item.port)&&
                (!(network||vlan)||[item.item.native,...(item.item.tags||[])].some(id=>byNetwork.has('v:'+id)))))
            .map(item=>[nodes.get(item.source).location||unknown,item.kind,...item.columns])
            .sort((a,b)=>Number(b[0]===location)-Number(a[0]===location)||Number(a[0]===unknown)-Number(b[0]===unknown)||
                compare(a[0],b[0])||groups.indexOf(a[1])-groups.indexOf(b[1])||compare(a[2],b[2]));
        const title=[view+' Topology',location&&[...nodes.values()].some(n=>n.location===location)?location:'',network&&nodes.get('n:'+network)?.label.split('\n')[0],vlan&&vlanName(vlan),
            detail&&(view==='Power'?'Outlet Detail':'Port Detail')].filter(Boolean).join(' · ');
        return {title,view,overall,nodes:[...visible].map(id=>nodes.get(id)),edges:displayed,
            list:{title:title+' · Connection List',columns:['Location','Section','Equipment / Input','Connection / Position','Details'],rows:lines}};
    }

    // A WAN describes a service on an authorised Device. It is never an inventory item or cable.
    function addWanLabels(graph) {
        for(const node of graph.nodes.slice()){
            if(!node.device)continue;
            const services=recordedNetwork(node.device).wanConnections||[];
            if(!services.length)continue;
            const descriptions=services.map(service=>{
                const role=wanConnectionValueLabels[service.role];
                return [service.provider,[role,'WAN'].filter(Boolean).join(' '),service.method].filter(Boolean).join('\n');
            });
            const id='wan:'+node.id;
            graph.nodes.push({id,label:descriptions.join('\n'),service:true,primary:services.some(item=>item.role==='primary')});
            graph.edges.push({source:id,target:node.id,label:'Recorded WAN',kind:'wan',colour:hues.wireless});
        }
    }

    // Collapse cycles for placement only. Follow supply and hosting from source to load,
    // and dependencies from provider to consumer. Keep the original edges and arrows.
    function supplyLevels(nodes,edges,includeDependencies,branches){
        const next=new Map(nodes.map(node=>[node.id,[]]));
        const prior=new Map(nodes.map(node=>[node.id,[]]));
        for(const {kind,source,target,item} of edges){
            const dependency=kind==='dependency'&&includeDependencies;
            if(!dependency&&kind!=='hosting'&&kind!=='power'&&!item?.poe)continue;
            if(!next.has(source)||!next.has(target))continue;
            const [from,to]=dependency?[target,source]:[source,target];
            next.get(from).push(to);
            prior.get(to).push(from);
        }
        // Preserve the physical walk when a supply moves a switch down. Never let
        // a layout preference reverse a feed or put a guest above its host.
        if(branches)for(const node of nodes){
            for(const child of branches.get(node)){
                if(next.get(node.id).includes(child.id))continue;
                const below=new Set([child.id]);
                for(const id of below){
                    if(id===node.id)break;
                    for(const target of next.get(id))below.add(target);
                }
                if(below.has(node.id))continue;
                next.get(node.id).push(child.id);
                prior.get(child.id).push(node.id);
            }
        }
        // Iterative finishing order also handles long chains without a recursion limit.
        const order=[],seen=new Set();
        for(const {id} of nodes){
            const stack=[[id,false]];
            while(stack.length){
                const [key,done]=stack.pop();
                if(done){order.push(key);continue;}
                if(seen.has(key))continue;
                seen.add(key);
                stack.push([key,true]);
                for(const child of next.get(key))if(!seen.has(child))stack.push([child,false]);
            }
        }
        const levels=new Map(),minimum=new Map(nodes.map(n=>[n.id,n.level]));
        for(const key of order.reverse()){
            if(levels.has(key))continue;
            const peers=new Set([key]);
            let level=0;
            for(const id of peers){
                level=Math.max(level,minimum.get(id));
                for(const parent of prior.get(id)){
                    if(levels.has(parent))level=Math.max(level,levels.get(parent)+1);
                    else peers.add(parent);
                }
            }
            for(const id of peers)levels.set(id,level);
        }
        return levels;
    }

    // Choose positions using cables and VM hosts only. Every visible edge is routed afterwards,
    // including additional gateways, rings, parallel feeds and links across branches.
    function overallRows(graph,index) {
        const links=new Map(graph.nodes.map(node=>[node,[]]));
        const children=new Map(graph.nodes.map(node=>[node,[]]));
        const hosts=new Map(),services=new Map();
        for(const edge of graph.edges){
            const a=index.get(edge.source),b=index.get(edge.target);
            links.get(a).push({peer:b,edge});
            links.get(b).push({peer:a,edge});
            if(edge.kind==='hosting')hosts.set(b,a);
            if(edge.kind==='wan')services.set(b,a);
        }
        const has=(node,kind)=>links.get(node).some(link=>link.edge.kind===kind);
        const order=(a,b)=>compare(a.label,b.label)||compare(a.id,b.id);
        const priority=node=>{
            if(services.has(node))return services.get(node).primary?-1:0;
            const type=node.row?.type;
            if(type==='Router'||type==='Firewall')return 1;
            if(type==='Layer 3 Switch'||type==='Switch')return 2;
            if(node.row?.type===injector||node.id.startsWith('r:'))return 3;
            return 4;
        };
        const byRole=(a,b)=>priority(a)-priority(b)||order(a,b);
        const roots=[],supplies=[],logical=[],clients=[],loose=[];
        const main=new Set();
        for(const node of graph.nodes.slice().sort(byRole)){
            if(node.service||node.wireless)continue;
            if(node.logical)logical.push(node);
            else if(!links.get(node).length)loose.push(node);
            else if(has(node,'network')||has(node,'hosting')||services.has(node))main.add(node);
            else if(has(node,'wireless'))clients.push(node);
            else if(links.get(node).some(link=>link.edge.kind==='power'&&link.edge.source===node.id))supplies.push(node);
            else main.add(node);
        }
        const placed=new Set();
        const physical=node=>{
            const port=({edge})=>edge.item?.[edge.source===node.id?'source':'target'].number||0;
            return links.get(node).filter(({edge})=>edge.kind==='network')
                .sort((a,b)=>port(a)-port(b)||byRole(a.peer,b.peer)).map(link=>link.peer);
        };
        // Seed each physical installation independently. Guests always follow the recorded host.
        for(const seed of main){
            if(placed.has(seed)||hosts.has(seed))continue;
            const candidates=[seed];
            if(priority(seed)<=1){
                const component=new Set([seed]);
                for(const node of component){
                    for(const peer of physical(node)){
                        if(placed.has(peer)||hosts.has(peer)||component.has(peer))continue;
                        component.add(peer);
                        if(priority(peer)<=priority(seed)||services.has(peer))candidates.push(peer);
                    }
                }
            }
            const queue=candidates.sort(byRole);
            for(const node of queue){
                roots.push(node);
                placed.add(node);
            }
            for(const node of queue){
                const guests=links.get(node).filter(link=>hosts.get(link.peer)===node).map(link=>link.peer);
                const peers=physical(node).filter(peer=>!hosts.has(peer));
                for(const child of [...peers,...guests.sort(order)]){
                    if(placed.has(child))continue;
                    children.get(node).push(child);
                    placed.add(child);
                    queue.push(child);
                }
            }
        }
        // Keep historical records visible even if a malformed host cycle has no root.
        for(const node of main)if(!placed.has(node))roots.push(node);
        const rows=[],pitch=244,margin=20;
        function place(node,level,centre){
            node.level=level;
            node.x=centre-node.width/2;
            (rows[level]??=[]).push(node);
        }
        const walk=roots.slice(),span=new Map();
        for(const node of walk){
            const branch=children.get(node);
            // Supply runs enter from the left, logical records from the right.
            // Keep siblings with a physical supply and VLANs beside their VLANs.
            if(supplies.length&&branch.length>1){
                const powered=branch.filter(peer=>has(peer,'power'));
                if(powered.length>1){
                    powered.sort((a,b)=>Number(has(a,'logical'))-Number(has(b,'logical')));
                    let i=0;
                    for(const [j,peer] of branch.entries())if(has(peer,'power'))branch[j]=powered[i++];
                }
            }
            walk.push(...branch);
        }
        for(const node of walk.slice().reverse()){
            const width=children.get(node).reduce((sum,child)=>sum+span.get(child),0);
            span.set(node,Math.max(pitch,width));
        }
        const branchWidth=roots.reduce((sum,node)=>sum+span.get(node),0);
        const first=services.size?1:0;
        let cursor=0;
        for(const node of roots){
            place(node,first,cursor+span.get(node)/2);
            cursor+=span.get(node);
        }
        for(const node of walk){
            const centre=node.x+node.width/2;
            let start=centre-span.get(node)/2;
            for(const child of children.get(node)){
                place(child,node.level+1,start+span.get(child)/2);
                start+=span.get(child);
            }
        }
        // A virtual gateway stays below its host. Its WAN still belongs in the service row.
        let serviceEnd=0;
        for(const node of [...services.keys()].sort((a,b)=>a.x-b.x)){
            const centre=Math.max(node.x+node.width/2,serviceEnd+pitch/2);
            place(services.get(node),0,centre);
            serviceEnd=centre+pitch/2;
        }
        // Independent sources share a row. Keep the existing physical branch order.
        for(const node of supplies)node.level=first;
        const levels=supplyLevels([...walk,...supplies],graph.edges,false,children);
        const counts=new Map();
        for(const node of supplies){
            node.level=levels.get(node.id);
            counts.set(node.level,(counts.get(node.level)||0)+1);
        }
        if(supplies.length||graph.edges.some(edge=>edge.item?.poe)){
            const existing=rows.flat();
            rows.length=0;
            for(const node of existing){
                const level=levels.get(node.id)??node.level;
                place(node,level,node.x+node.width/2);
            }
            for(const row of rows){
                let start=0;
                for(const node of (row||[]).sort((a,b)=>a.x-b.x)){
                    node.x=Math.max(node.x,start);
                    start=node.x+pitch;
                }
            }
        }
        // Keep logical rows near their documented ports when the branch moves.
        const logicalLevel=new Map();
        for(const node of logical){
            const attached=links.get(node).map(link=>levels.get(link.peer.id)).filter(Number.isFinite);
            logicalLevel.set(node,supplies.length&&attached.length?Math.min(...attached):first);
        }
        const linked=node=>supplies.length&&links.get(node).some(link=>link.peer.logical);
        logical.sort((a,b)=>logicalLevel.get(a)-logicalLevel.get(b)||compare(a.id[0],b.id[0])||
            Number(linked(a))-Number(linked(b))||order(a,b));
        const supplyWidth=Math.max(0,...counts.values())*pitch;
        const middle=Math.max(branchWidth,serviceEnd,...rows.flat().map(node=>node.x+node.width+30));
        const networkWidth=supplyWidth+middle+(logical.length?pitch:0);
        const hub=index.get('wifi');
        const groupWidth=count=>Math.max(350,Math.min(6,Math.ceil(Math.sqrt(count*2)),count)*pitch+12);
        const gap=hub&&loose.length?26:0;
        let wifiWidth=hub?groupWidth(clients.length):0;
        let looseWidth=loose.length?groupWidth(loose.length):0;
        const spare=Math.max(0,networkWidth-wifiWidth-looseWidth-gap);
        if(hub)wifiWidth+=spare*(loose.length?2/3:1);
        if(loose.length)looseWidth+=spare*(hub?1/3:1);
        graph.width=Math.max(networkWidth,wifiWidth+looseWidth+gap)+2*margin;
        const left=(graph.width-networkWidth)/2;
        for(const node of rows.flat())node.x+=left+supplyWidth;
        for(const node of supplies){
            const column=counts.get(node.level)-1;
            place(node,node.level,left+(column+0.5)*pitch);
            counts.set(node.level,column);
        }
        let nextRow=Infinity;
        for(let i=logical.length-1;i>=0;i--){
            const node=logical[i];
            nextRow=Math.max(first+i,Math.min(nextRow-1,logicalLevel.get(node)));
            place(node,nextRow,left+networkWidth-pitch/2);
        }
        const occupied=rows.filter(row=>row?.length);
        rows.length=0;
        for(const row of occupied){
            for(const node of row)node.level=rows.length;
            rows.push(row);
        }
        const footer=rows.length;
        graph.groups=[];
        function group(nodes,x,width,label,details,offset){
            const columns=Math.floor((width-12)/pitch);
            nodes.forEach((node,i)=>{
                const row=Math.floor(i/columns);
                const count=Math.min(columns,nodes.length-row*columns);
                place(node,footer+offset+row,x+width/2+(i%columns-(count-1)/2)*Math.min(328,(width-12)/count));
            });
            graph.groups.push({label,details,x,width,first:footer,last:Math.max(footer,footer+offset+Math.ceil(nodes.length/columns)-1)});
        }
        const start=margin;
        if(hub){
            place(hub,footer,start+wifiWidth/2);
            group(clients,start,wifiWidth,'Wi-Fi Devices',['Recorded Wi-Fi only. No access point inferred.'],1);
        }
        if(loose.length)group(loose,start+wifiWidth+gap,looseWidth,'Unconnected Equipment',
            ['No documented connection in this view.'],hub&&clients.length?1:0);
        graph.start=walk.map(node=>services.get(node)).find(Boolean)||roots[0]||rows[0]?.[0];
        return rows;
    }

    // Keep connector tracks in the space between rows. Long links go around intervening tiles.
    // Allow four clear pixels beyond the stroke, including a pixel for rounding.
    const captionGap=6;
    function routeRows(graph,index,rows) {
        const bands=rows.map(()=>[]),ends=new Map(),direct=[];
        const header=graph.groups[0]?.first;
        const centre=node=>node.x+node.width/2;
        function terminal(node,side,other,wire,key){
            const face=node.id+':'+side;
            if(!ends.has(face))ends.set(face,[]);
            ends.get(face).push({node,other,wire,key});
        }
        let left=0,right=graph.width;
        for(const edge of graph.edges){
            const from=index.get(edge.source),to=index.get(edge.target);
            const [a,b]=from.level<=to.level?[from,to]:[to,from];
            const wire={a,b,edge,reverse:a!==from};
            const level=a.level,same=level===b.level;
            const adjacent=same&&Math.abs(centre(a)-centre(b))>a.width+edge.width+16&&
                !rows[level].some(node=>node.x>Math.min(a.x,b.x)&&node.x<Math.max(a.x,b.x));
            if(adjacent&&!direct.some(w=>w.a===a&&w.b===b||w.b===a&&w.a===b)){
                direct.push(wire);
                continue;
            }
            terminal(a,'bottom',b,wire,'start');
            terminal(b,same?'bottom':'top',a,wire,'end');
            if(b.level>level+1){
                const west=centre(a)+centre(b)<graph.width;
                wire.outside=west?(left-=14):(right+=14);
                bands[b.level-1].push({wire,arrival:true});
            }
            bands[level].push({wire,arrival:false});
        }
        // Outer power runs leave and arrive on the outside of the terminal group.
        // A longer feed passes outside shorter feeds to the same destination.
        const track=port=>graph.overall&&port.wire.edge.kind==='power'&&port.wire.outside!==undefined?
            port.wire.outside:centre(port.other);
        if(graph.overall)for(const side of [-1,1]){
            const runs=bands.flat().filter(({arrival,wire})=>arrival&&wire.edge.kind==='power'&&
                (side===-1?wire.outside<0:wire.outside>graph.width)).map(part=>part.wire);
            const tracks=runs.map(w=>w.outside).sort((a,b)=>side*(b-a));
            runs.sort((a,b)=>a.a.level-b.a.level||b.b.level-a.b.level);
            runs.forEach((wire,i)=>wire.outside=tracks[i]);
        }
        for(const ports of ends.values()){
            ports.sort((a,b)=>track(a)-track(b));
            ports.forEach(({node,wire,key},i)=>{
                wire[key]=centre(node)+(i-(ports.length-1)/2)*Math.min(36,(node.width-30)/ports.length);
            });
        }
        // A gap in a physical branch need not send its cables around the entire
        // installation. Continue down a free column when intervening tiles allow.
        if(graph.overall)for(const {wire,arrival} of bands.flat()){
            if(!arrival||wire.edge.kind!=='network')continue;
            const between=rows.slice(wire.a.level+1,wire.b.level).flat();
            const clear=x=>between.every(node=>x<=node.x-12||x>=node.x+node.width+12);
            if(clear(wire.end))wire.outside=wire.end;
            else if(clear(wire.start))wire.outside=wire.start;
        }
        let y=20;
        for(const [level,row] of rows.entries()){
            if(level===header){
                for(const group of graph.groups)group.y=y;
                y+=64;
            }
            const height=Math.max(...row.map(node=>node.height));
            for(const node of row)node.y=y+(height-node.height)/2;
            y+=height;
            const lanes=[],band=bands[level];
            for(const segment of band){
                const {wire,arrival}=segment;
                const {start,end,outside}=wire;
                segment.x1=arrival?outside:start;
                segment.x2=arrival?end:outside??end;
                // Keep the text on the leg nearest the destination for a long route.
                segment.label=arrival||outside===undefined;
            }
            const length=part=>Math.abs(part.x1-part.x2);
            const stops=band.flatMap(part=>[part.x1,part.x2]);
            // Fan out the longest runs first. On approach, leave the shortest label above the other inputs.
            const converging=new Set(band.map(part=>part.wire.b)).size<band.length;
            const priority=part=>converging&&(!graph.overall||part.wire.edge.kind!=='power')?length(part):-length(part);
            for(const segment of band.sort((a,b)=>priority(a)-priority(b))){
                const {wire,x1,x2,label,arrival}=segment;
                const {edge}=wire;
                const low=Math.min(x1,x2),high=Math.max(x1,x2);
                const half=label?edge.width/2+captionGap:0;
                let mid=(low+high)/2;
                if(label){
                    const free=x=>stops.every(stop=>stop===x1||stop===x2||Math.abs(x-stop)>half);
                    const centred=arrival||wire.a.level===wire.b.level||graph.overall&&wire.edge.kind==='power';
                    const candidates=centred?[mid,x2,x1]:[x2,mid,x1];
                    mid=candidates.find(x=>x>=low&&x<=high&&x>=half&&x<=graph.width-half&&free(x))??mid;
                    mid=Math.max(half,Math.min(graph.width-half,mid));
                    edge.labelX=mid;
                }
                const start=Math.min(low,mid-half),end=Math.max(high,mid+half);
                let lane=lanes.find(slot=>slot.ranges.every(range=>range.end+6<start||range.start>end+6));
                if(!lane){lane={height:10,ranges:[]};lanes.push(lane);}
                lane.ranges.push({start,end,wire,arrival,label});
                if(label)lane.height=Math.max(lane.height,edge.height);
            }
            y+=12;
            for(const lane of lanes){
                for(const {wire,arrival,label} of lane.ranges){
                    const mid=y+lane.height/2;
                    if(label)wire.edge.labelY=mid;
                    if(arrival)wire.last=mid;
                    else wire.first=mid;
                }
                y+=lane.height+2*captionGap;
            }
            y+=lanes.length?8:18;
            for(const group of graph.groups)if(group.last===level)group.height=y-group.y;
            if(level+1===header)y+=12;
        }
        for(const {a,b,edge} of direct){
            const x1=a.x+(a.x<b.x?a.width:0),x2=b.x+(b.x<a.x?b.width:0);
            edge.labelX=(x1+x2)/2;
            edge.labelY=a.y+a.height/2;
            edge.route=[[x1,edge.labelY],[x2,edge.labelY]];
        }
        for(const {wire,arrival} of bands.flat()){
            if(arrival)continue;
            const {a,b,edge,start,end,first,last,outside,reverse}=wire;
            const route=[[start,a.y+a.height],[start,first]];
            if(outside!==undefined)route.push([outside,first],[outside,last]);
            route.push([end,last??first],[end,b.level===a.level?b.y+b.height:b.y]);
            edge.route=reverse?route.reverse():route;
        }
        const shift=left?12-left:0;
        graph.width=right+shift+12;
        graph.height=y+12;
        for(const item of [...graph.nodes,...graph.groups])item.x+=shift;
        for(const edge of graph.edges){
            edge.labelX+=shift;
            for(const point of edge.route)point[0]+=shift;
        }
    }

    function layoutOverall(graph,index,measure,wrap) {
        let height=140;
        for(const node of graph.nodes){
            node.width=184;
            const [name,...details]=node.label.split('\n');
            measure.font='700 16px system-ui';
            const title=wrap(name,164);
            node.titleLines=title.length;
            measure.font='500 14px system-ui';
            node.lines=title.concat(details.flatMap(line=>wrap(line,164)));
            node.artHeight=node.graphic?37:0;
            node.artTop=12;
            node.textTop=node.graphic?57:undefined;
            if(node.service)node.height=14+18*node.lines.length;
            else if(node.wireless)node.height=54;
            else height=Math.max(height,68+node.lines.length*18);
        }
        // If a recorded name or address wraps, allow the same additional lines on every equipment tile.
        for(const node of graph.nodes)node.height??=height;
        const rows=overallRows(graph,index);
        routeRows(graph,index,rows);
        return clearCaptions(graph);
    }

    // Lay out one connected component at a time. Walk each identity once, even in a ring.
    // A breadth-first layer keeps every wire between neighbours or within one row.
    // Put separate installations beside each other where space permits.
    function layout(graph) {
        if(graph.overall)addWanLabels(graph);
        const index=new Map(graph.nodes.map(node=>[node.id,node]));

        const measure=document.createElement('canvas').getContext('2d');
        const pitch=216, margin=12;
        const wrap=(value,width)=>window.caffootTopologyExports.wrappedLines(value,measure,width);
        measure.font='600 13px system-ui';
        for(const edge of graph.edges){
            edge.lines=wrap(edge.label,pitch-46);
            edge.width=Math.ceil(Math.max(...edge.lines.map(line=>measure.measureText(line).width)))+20;
            edge.height=16*edge.lines.length+8;
        }
        if(graph.overall)return layoutOverall(graph,index,measure,wrap);
        const neighbours=new Map(graph.nodes.map(node=>[node,[]]));
        measure.font='700 15px system-ui';
        for(const node of graph.nodes){
            node.width=pitch-2*margin;
            node.artHeight=node.graphic?37:0;
            node.lines=wrap(node.label,node.width-20);
            node.height=14+node.lines.length*18+(node.graphic?node.artHeight+4:node.wireless?26:0);
            node.incoming=0;
        }
        for(const edge of graph.edges){
            const from=index.get(edge.source),to=index.get(edge.target);
            neighbours.get(from).push(to);
            neighbours.get(to).push(from);
            if(edge.directed)to.incoming++;
            if(edge.kind==='hosting')from.host=true;
        }
        const priority=node=>node.logical?60:node.wallPower?-2:node.host?-1:
            (node.incoming?20:0)+(rank(node.row||{})<0?10:rank(node.row));
        const order=(a,b)=>priority(a)-priority(b)||compare(a.location,b.location)||
            compare(a.position,b.position)||compare(a.label,b.label);
        const sorted=graph.nodes.slice().sort(order);
        const components=[];
        const ordered=graph.view==='Power'||graph.view==='Dependencies';
        const levels=ordered&&supplyLevels(graph.nodes.map(n=>({id:n.id,level:0})),graph.edges,true);
        for(const root of sorted){
            if(root.level!==undefined)continue;
            // Keep independent supplies at the top of the same connected installation.
            const rows=[],queue=[root];
            if(root.wallPower){
                const connected=new Set(queue);
                for(const node of connected){
                    for(const other of neighbours.get(node))connected.add(other);
                    if(node.wallPower&&node!==root)queue.push(node);
                }
            }
            for(const node of queue)node.level=0;
            for(const node of queue){
                (rows[node.level]??=[]).push(node);
                for(const next of neighbours.get(node).sort(order)){
                    if(next.level!==undefined)continue;
                    next.level=node.level+1;
                    queue.push(next);
                }
            }
            if(ordered){
                rows.length=0;
                for(const node of queue){
                    node.level=levels.get(node.id);
                    (rows[node.level]??=[]).push(node);
                }
            }
            const component={rows,columns:Math.max(...rows.map(row=>row.length)),links:rows.map(()=>[])};
            for(const node of queue)node.component=component;
            components.push(component);
        }
        for(const edge of graph.edges){
            const from=index.get(edge.source),to=index.get(edge.target);
            const [start,end]=from.level<=to.level?[from,to]:[to,from];
            start.component.links[start.level].push({start,end,edge,reverse:start!==from});
        }
        for(const component of components){
            const {rows,columns,links}=component;
            for(const row of rows)row.forEach((node,i)=>{
                node.x=(columns-row.length)*pitch/2+i*pitch+margin;
                delete node.component;
            });
            if(ordered){
                const section={nodes:rows.flat(),edges:links.flat().map(w=>w.edge),width:columns*pitch,groups:[]};
                routeRows(section,index,rows);
                component.columns=Math.ceil(section.width/pitch);
                component.height=section.height;
                continue;
            }
            let y=margin;
            for(const [level,row] of rows.entries()){
                for(const node of row)node.y=y;
                y+=Math.max(...row.map(node=>node.height));
                const wires=links[level];
                if(!wires.length)continue;
                // Spread the terminals in destination order, including opposing and parallel links.
                const terminals=new Map();
                function attach(node,side,other,wire,key){
                    const face=node.id+side;
                    if(!terminals.has(face))terminals.set(face,[]);
                    terminals.get(face).push({node,other,wire,key});
                }
                for(const wire of wires){
                    attach(wire.start,'bottom',wire.end,wire,'a');
                    attach(wire.end,wire.end.level===level?'bottom':'top',wire.start,wire,'b');
                }
                for(const ports of terminals.values()){
                    ports.sort((a,b)=>a.other.x-b.other.x);
                    ports.forEach(({node,wire,key},i)=>{
                        const offset=(i-(ports.length-1)/2)*Math.min(36,(node.width-30)/ports.length);
                        wire[key]=node.x+node.width/2+offset;
                    });
                }
                // Route the outside branches of a fan first and the inside joins first.
                const lanes=[];
                const span=wire=>Math.abs(wire.a-wire.b)*(terminals.get(wire.start.id+'bottom').length>1?-1:1);
                for(const wire of wires.sort((a,b)=>span(a)-span(b))){
                    const {a,b,edge}=wire;
                    const half=edge.width/2+captionGap;
                    const midpoint=(a+b)/2;
                    // Place long labels clear of neighbouring vertical runs where possible.
                    const low=Math.min(a,b),high=Math.max(a,b);
                    const stops=[low,high];
                    for(const other of wires){
                        for(const x of [other.a,other.b])if(x>low&&x<high)stops.push(x);
                    }
                    stops.sort((x,y)=>x-y);
                    let centre=Math.max(half,Math.min(columns*pitch-half,midpoint)),space=2*half;
                    for(let i=1;i<stops.length;i++){
                        const gap=stops[i]-stops[i-1];
                        if(gap>space){space=gap;centre=stops[i]-gap/2;}
                    }
                    const left=Math.min(a,b,centre-half),right=Math.max(a,b,centre+half);
                    let lane=lanes.find(item=>item.wires.every(w=>w.right+5<left||right+5<w.left));
                    if(!lane){lane={height:0,wires:[]};lanes.push(lane);}
                    lane.height=Math.max(lane.height,edge.height);
                    lane.wires.push({...wire,left,right});
                    edge.labelX=centre;
                }
                y+=12;
                for(const lane of lanes){
                    for(const {edge,a,b,start,end} of lane.wires){
                        const mid=y+lane.height/2;
                        edge.labelY=mid;
                        edge.route=[[a,start.y+start.height],[a,mid],[b,mid],[b,end.level===level?end.y+end.height:0]];
                    }
                    y+=lane.height+2*captionGap;
                }
                y+=8;
            }
            for(const {edge,end,reverse} of links.flat()){
                if(!edge.route.at(-1)[1])edge.route.at(-1)[1]=end.y;
                if(reverse)edge.route.reverse();
            }
            component.height=y+margin;
        }
        const area=components.reduce((total,c)=>total+c.columns*pitch*c.height,0);
        const columns=Math.max(1,...components.map(c=>c.columns),Math.ceil(Math.sqrt(area*1.95)/pitch));
        const skyline=Array(columns).fill(0);
        let width=0;
        for(const component of components.sort((a,b)=>b.columns-a.columns||b.height-a.height)){
            const size=component.columns;
            let first=0,top=Infinity;
            for(let start=0;start<=columns-size;start++){
                const base=Math.max(...skyline.slice(start,start+size));
                if(base<top){first=start;top=base;}
            }
            skyline.fill(top+component.height,first,first+size);
            const left=first*pitch;
            width=Math.max(width,left+size*pitch);
            for(const node of component.rows.flat()){node.x+=left;node.y+=top;}
            for(const {edge} of component.links.flat()){
                edge.route=edge.route.map(([x,y])=>[x+left,y+top]);
                edge.labelX+=left;
                edge.labelY+=top;
            }
        }
        graph.width=width;
        graph.height=Math.max(...skyline);
        graph.groups=graph.nodes.filter(n=>n.logical).map(n=>({
            x:n.x-5,y:n.y-5,width:n.width+10,height:n.height+10,label:''
        }));
        return clearCaptions(graph);
    }

    // A vertical approach can pass behind a caption on another lane. Skirt just that
    // caption using the gap between lanes, retaining the exact anchors at both ends.
    function clearCaptions(graph){
        const boxes=graph.edges.map(edge=>({edge,left:edge.labelX-edge.width/2-captionGap,right:edge.labelX+edge.width/2+captionGap,
            top:edge.labelY-edge.height/2-captionGap,bottom:edge.labelY+edge.height/2+captionGap})).sort((a,b)=>a.top-b.top);
        for(const edge of graph.edges){
            const route=[edge.route[0]];
            for(const point of edge.route.slice(1)){
                const [x,y]=route.at(-1),end=point[1];
                if(x===point[0]&&y!==end){
                    const crossing=boxes.filter(b=>b.edge!==edge&&b.left<x&&x<b.right&&
                        b.top>Math.min(y,end)&&b.bottom<Math.max(y,end));
                    if(y>end)crossing.reverse();
                    for(const box of crossing){
                        const side=x-box.left<box.right-x?box.left:box.right;
                        const [before,after]=y<end?[box.top,box.bottom]:[box.bottom,box.top];
                        route.push([x,before],[side,before],[side,after],[x,after]);
                    }
                }
                route.push(point);
            }
            edge.route=route;
        }
        return graph;
    }

    const headings={
        Installation:['Equipment','Rack Position','Type'],
        Network:['Equipment / Port','Connected To','VLAN'],
        Power:['Equipment / Input','Power Source','Outlet'],
        Dependencies:['Equipment','Depends On','Dependency Type / Notes'],
        Addresses:['Equipment','IP Address','Subnet'],
        Subnets:['Network','Subnet','VLAN'],
        'VLAN Membership':['Port','Untagged VLAN','Tagged VLANs']
    };
    function listMarkup(rows) {
        let markup='',previous='';
        for(let i=0;i<rows.length;){
            const [location,kind]=rows[i];
            if(previous!==location)markup+='<h3>'+html(location)+'</h3>';
            previous=location;
            const first=i;
            markup+='<div class="topology-table"><table><caption>'+html(kind)+'</caption><thead><tr>'+
                headings[kind].map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>';
            while(i<rows.length&&rows[i][0]===location&&rows[i][1]===kind){
                markup+='<tr>'+rows[i++].slice(2).map(v=>'<td>'+html(v)+'</td>').join('')+'</tr>';
            }
            const unit=({Network:'Connection',Power:'Power Connection',Dependencies:'Dependency'})[kind]||'Record';
            markup+='</tbody></table></div><p>'+formatInventoryCount(i-first,'Documented '+unit,kind==='Dependencies'?'Documented Dependencies':'Documented '+unit+'s')+'</p>';
        }
        return markup||'<p>No documented connections or installation records match these filters.</p>';
    }
    function diagramMarkup(graph){
        function card(node){
            const button=!!node.device;
            const art=node.graphic?'<img alt="" src="'+'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(node.graphic)+'">':
                node.wireless?'<svg role="img" aria-label="Wi-Fi" width="24" height="24" stroke="currentColor" fill="none">'+
                    wirelessSymbol().map(points=>'<polyline points="'+points.map(p=>p.join(',')).join(' ')+'"/>').join('')+'</svg>':'';
            const lines=graph.overall?'<strong>'+html(node.lines.slice(0,node.titleLines).join('\n'))+'</strong>'+
                html(node.lines.slice(node.titleLines).join('\n')):html(node.lines.join('\n'));
            return '<'+(button?'button type="button" data-action="view-device" data-id="'+html(node.device)+'"':'div')+
                ' class="topology-node'+(node.logical?' logical':'')+(node.graphic?' illustrated':'')+(node.wireless?' wireless':'')+'" style="left:'+node.x+'px;top:'+node.y+'px;width:'+
                node.width+'px;height:'+node.height+'px">'+art+'<span>'+lines+'</span></'+(button?'button':'div')+'>';
        }
        const groups=graph.groups.filter(group=>group.label).map(group=>
            '<div class="topology-group" style="left:'+group.x+'px;top:'+group.y+'px;width:'+group.width+
            'px;height:'+group.height+'px"><strong>'+html(group.label)+'</strong>'+html(group.details.join(' '))+'</div>');
        const wires=graph.edges.map(edge=>{
            const points=edge.route.map(p=>p.join(',')).join(' ');
            return '<polyline class="route-'+edge.kind+'" stroke="'+edge.colour+'" points="'+points+'"'+
                (edge.directed?' marker-end="url(#topology-end)"':'')+
                (edge.kind==='logical'||edge.kind==='wireless'||edge.kind==='wan'?' stroke-dasharray="6 4"':'')+'/>';
        });
        const labels=graph.edges.map(e=>'<span class="topology-label route-'+e.kind+'" style="top:'+e.labelY+'px;left:'+e.labelX+
            'px;--route:'+e.colour+'">'+html(e.lines.join('\n'))+'</span>');
        return '<div class="topology-viewport'+(graph.overall?' topology-overall':'')+'" tabindex="0" role="region" aria-label="Scrollable Topology Diagram">'+
            '<div class="topology-sheet"><div class="topology-canvas'+(graph.overall?' overall':'')+'" style="width:'+graph.width+'px;height:'+graph.height+'px">'+
            groups.join('')+'<svg width="'+graph.width+'" height="'+graph.height+'" fill="none" aria-hidden="true" stroke-width="2">'+
            '<defs><marker id="topology-end" orient="auto" markerWidth="7" markerHeight="7" refX="6" refY="3">'+
            '<path d="M0,0 L6,3 L0,6 Z" fill="currentColor"/></marker></defs>'+wires.join('')+'</svg>'+
            labels.join('')+graph.nodes.map(card).join('')+'</div></div></div>';
    }

    function enableNavigation(root,graph){
        const viewport=root.querySelector('.topology-viewport');
        if(!viewport)return;
        let zoom=1,drag;
        function resize(value){
            zoom=value;
            viewport.querySelector('.topology-sheet').style.cssText='width:'+graph.width*zoom+'px;height:'+graph.height*zoom+'px';
            viewport.querySelector('.topology-canvas').style.transform='scale('+zoom+')';
            root.querySelector('output').textContent=Math.round(zoom*100)+'%';
        }
        const start=graph.start||graph.nodes.reduce((first,node)=>node.y<first.y?node:first);
        const fit=()=>Math.min(1,(viewport.clientWidth-4)/graph.width,(viewport.clientHeight-4)/graph.height);
        resize(Math.min(1,(viewport.clientWidth-10)/start.width,Math.max(.86,fit())));
        viewport.scrollLeft=Math.max(0,(start.x+start.width/2)*zoom-viewport.clientWidth/2);
        for(const button of root.querySelectorAll('[data-zoom]'))button.onclick=()=>{
            const change=Number(button.dataset.zoom);
            const centre=(viewport.scrollLeft+viewport.clientWidth/2)/zoom;
            const middle=(viewport.scrollTop+viewport.clientHeight/2)/zoom;
            resize(change?Math.max(.1,Math.min(3,zoom+change)):fit());
            if(change)viewport.scrollTo(centre*zoom-viewport.clientWidth/2,middle*zoom-viewport.clientHeight/2);
        };
        viewport.onpointerdown=event=>{
            if(event.target.closest('button')||event.button||event.pointerType!=='mouse')return;
            viewport.setPointerCapture(event.pointerId);
            drag=[event.clientX+viewport.scrollLeft,event.clientY+viewport.scrollTop];
        };
        viewport.onpointermove=event=>{
            if(drag)viewport.scrollTo(drag[0]-event.clientX,drag[1]-event.clientY);
        };
        viewport.onlostpointercapture=()=>{drag=null;};
    }
    function mount(root,refresh){
        if(!['Devices','IPAM','Racks'].some(area=>connections.rights[area])){
            root.innerHTML='<div class="topology-panel"><h2>Overall Topology</h2><p>No authorised records are available.</p></div>';
            return;
        }
        const button=(attr,text,active)=>'<button type="button" class="btn '+(active?'btn-primary':'btn-outline')+'" '+
            attr+(active===undefined?'':' aria-pressed="'+active+'"')+'>'+text+'</button>';
        function filter(key,label,all,choices){
            return '<label>'+label+'<select data-filter="'+key+'">'+option('',all,options[key])+
                choices.map(([id,name])=>option(id,name,options[key])).join('')+'</select></label>';
        }
        function render(focus){
            const {view,list,detail}=options;
            const network=['Overall','Network'].includes(view)&&connections.rights.IPAM;
            if(!network){options.network='';options.vlan='';}
            const locations=[...new Set([...devicesAtCurrentLocations(appState.devices),...appState.rackAccessories].map(place)
                .concat(wallPoints().map(p=>p.location)))].sort(compare);
            if(!locations.includes(options.location))options.location='';
            if(!appState.vlans.some(v=>v.id===options.vlan))options.vlan='';
            if(!appState.subnets.some(s=>s.id===options.network))options.network='';
            const graph=list?project():layout(project());
            const toolbar=['Overall','Network','Dependencies','Power'].map(tab=>button('data-view="'+tab+'"',tab,view===tab)).join('');
            const downloads=(list?['PDF','CSV','TXT']:['PDF','Draw.io','Excalidraw']).map(format=>button('data-export="'+
                format.toLowerCase().replace('.','')+'"',format)).join('');
            const filters=filter('location','Location','All Locations',locations.map(value=>[value,value]))+
                (network?filter('network','Network','All Networks',appState.subnets.filter(s=>(s.kind||'network')==='network')
                    .map(s=>[s.id,[s.name,s.cidr].filter(Boolean).join(' · ')]))+
                    filter('vlan','VLAN','All VLANs',appState.vlans.map(v=>[v.id,vlanName(v.id,true)])):'');
            const mode=!list&&['Network','Power'].includes(view)?button('data-detail="0"','Overview',!detail)+
                button('data-detail="1"',view==='Power'?'Outlet Detail':'Port Detail',detail):'';
            const zoom=button('data-zoom="-0.1" aria-label="Zoom Out"','−')+'<output>100%</output>'+
                button('data-zoom="0.1" aria-label="Zoom In"','+')+button('data-zoom="0"','Fit');
            const toggle=button('data-list',list?'← Diagram':'Connection List →',list);
            const memberships=graph.list.rows.filter(row=>row[1]==='VLAN Membership');
            root.innerHTML='<div class="topology-bar"><div role="group" aria-label="Topology View">'+toolbar+
                '</div><div>'+(list?'Download':'Export')+downloads+'</div></div><div class="topology-filters">'+filters+mode+
                '</div><div class="topology-panel"><div class="topology-bar"><h2>'+(list?'Connection List':view+' Topology')+
                '</h2><div>'+(list?'':graph.nodes.length?zoom:'')+toggle+'</div></div>'+
                (list?listMarkup(graph.list.rows):graph.nodes.length?diagramMarkup(graph):'<p>No authorised records match these filters.</p>')+
                '<p>Documented connections only. Not live status.</p></div>'+
                (!list&&detail&&view==='Network'&&memberships.length?'<div class="topology-panel"><h2>Documented Port Membership</h2>'+
                    listMarkup(memberships)+'</div>':'');
            enableNavigation(root,graph);
            if(focus)root.querySelector(focus)?.focus({preventScroll:true});
        }
        root.onchange=event=>{
            const key=event.target.dataset.filter;
            if(!key)return;
            options[key]=event.target.value;
            render('[data-filter="'+key+'"]');
        };
        root.onclick=async event=>{
            const button=event.target.closest('button');
            if(!button)return;
            const data=button.dataset;
            if(data.export){
                const selected={...options};
                button.disabled=true;
                try{
                    if(!await refresh(false)||!root.isConnected)return;
                    if(!connections.rights.IPAM&&(selected.network||selected.vlan))throw Error('IPAM access changed.');
                    const projection=project(selected);
                    if(selected.list)window.caffootTopologyExports.downloadConnectionList(data.export,projection.list);
                    else await window.caffootTopologyExports.downloadDiagram(data.export,layout(projection));
                }catch(error){showToast('Unable to download this selection. Refresh and try again.','error');}
                finally{button.disabled=false;}
                return;
            }
            if(data.view){
                options.view=data.view;options.detail=false;
                render('[data-view="'+data.view+'"]');
            }else if(data.detail){
                options.detail=data.detail==='1';
                render('[data-detail="'+data.detail+'"]');
            }else if(data.list!==undefined){
                options.list=!options.list;
                render('[data-list]');
            }
        };
        render();
    }
    return {mount,project,layout,wirelessSymbol};
})();
