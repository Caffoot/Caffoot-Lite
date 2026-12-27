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
    const virtual=row=>row.isVirtual||['Server - Virtual','Virtual Machine'].includes(row.type);
    function graphic(row) {
        const descriptor={type:row.type,isVirtual:virtual(row),mountType:row.mountType,rackUHeight:row.rackUHeight,
            pduMountingOrientation:row.pduMountingOrientation};
        for(const key of ['portCount','powerOutlets','pduOutletCount','poeChannelCount','cameraType','printerType','scannerType','ipPhoneType'])
            descriptor[key]=row.typeDetails?.[key]??row[key];
        return CaffootEquipmentGraphics.svg(descriptor)?descriptor:null;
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
        for(const row of appState.devices){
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
                {row,location:place(row),position,graphic:graphic(row)});
        }
        for(const point of [...saved.sockets,...saved.links.flatMap(item=>[item.source,item.target])]){
            if(!point.location)continue;
            const power=point.kind==='wallPower';
            if(power?!showPower:!showNetwork)continue;
            add(owner(point),['Wall Socket',power?'Power':'Network',point.location,portName(point)].join('\n'),
                {location:point.location,socket:true});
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
                const label=(detail||overall?portName(a)+' ↔ '+portName(b):'Network')+(poe?' · PoE':'');
                const ends=[a,b].filter(p=>p.device&&['Switch','Router','Firewall','Layer 3 Switch'].includes(lookup(p)?.type));
                const description=connections.rights.IPAM?ends.map(p=>caption(p)+' · '+membershipText(readMembership(p))).join('\n'):'';
                link('network',source,target,label,poe,{item});
                addRow('Network',source,target,[caption(a)+(poe?' · Provides PoE Power':''),caption(b),description||unknown],{item});
            }
            if(showPower&&(kind==='power'||poe)){
                const label=poe?'PoE · '+portName(a):detail||overall?'Power · '+portName(a)+' → '+portName(b):'Power';
                if(!overall||!poe)link('power',source,target,label,true,{item});
                addRow('Power',target,source,[poe?name(lookup(b))+' · PoE':caption(b),a.location?'Wall Socket · '+a.location:name(lookup(a)),portName(a)],{item});
            }
        }
        if(showDependencies){
            for(const item of saved.dependencies){
                const source='d:'+item.device,target='d:'+item.provider;
                link('dependency',source,target,'Depends On'+(item.category?' · '+item.category:''),true);
                addRow('Dependencies',source,target,[name(lookup({device:item.device})),name(lookup({device:item.provider})),
                    [item.category||unknown,item.notes].filter(Boolean).join(' · ')]);
            }
            for(const row of appState.devices.filter(row=>row.virtualHostId&&virtual(row))){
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
            if(!['Switch','Layer 3 Switch','Router','Firewall'].includes(lookup(port)?.type)||readMembership(port).port)continue;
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
        return {title,nodes:[...visible].map(id=>nodes.get(id)),edges:displayed,
            list:{title:title+' · Connection List',columns:['Location','Section','Equipment / Input','Connection / Position','Details'],rows:lines}};
    }


    // Lay out one connected component at a time. Walk each identity once, even in a ring.
    function layout(graph) {
        const index=new Map(graph.nodes.map(n=>[n.id,n]));
        const neighbours=new Map(graph.nodes.map(n=>[n.id,[]]));
        const measured=document.createElement('canvas').getContext('2d');
        measured.font='bold 14px sans-serif';
        const lineCount=(text,width)=>text.split('\n').reduce((sum,line)=>{
            let count=1,used=0;
            for(const word of line.split(/(\s+)/)){
                const w=measured.measureText(word).width;
                if(used+w>width){count++;used=0;}
                count+=Math.floor(w/width);
                used+=w%width;
            }
            return sum+count;
        },0);
        for(const node of graph.nodes){
            node.width=232;
            node.height=24+lineCount(node.label,207)*19+(node.graphic?60:node.wireless?28:0);
            node.incoming=0;
        }
        for(const edge of graph.edges){
            neighbours.get(edge.source).push(index.get(edge.target));
            neighbours.get(edge.target).push(index.get(edge.source));
            if(edge.directed)index.get(edge.target).incoming++;
        }
        const priority=node=>node.logical?60:node.socket&&node.label.includes('Power')?-1:
            (node.incoming?20:0)+(rank(node.row||{})<0?10:rank(node.row));
        const order=(a,b)=>priority(a)-priority(b)||compare(a.location,b.location)||
            compare(a.position,b.position)||compare(a.label,b.label);
        const sorted=graph.nodes.slice().sort(order),isolated=[];
        const pitch=268;
        let top=26,wide=0;
        function arrange(layers,edges){
            const width=Math.max(...layers.map(layer=>layer.length))*pitch;
            let bypass=width;
            for(const layer of layers)layer.forEach((n,i)=>{n.x=(width-pitch*layer.length)/2+i*pitch+18;});
            for(const [level,layer] of layers.entries()){
                const bottom=top+Math.max(...layer.map(n=>n.height));
                for(const node of layer)node.y=top;
                top=bottom+18;
                const outgoing=edges.filter(e=>Math.min(index.get(e.source).level,index.get(e.target).level)===level);
                const counters=new Map();
                function terminal(node){
                    const count=counters.get(node)||0;
                    counters.set(node,count+1);
                    return node.x+116+(count%2?-1:1)*Math.ceil(count/2)*Math.min(28,185/neighbours.get(node.id).length);
                }
                const lanes=[];
                for(const edge of outgoing){
                    const a=index.get(edge.source),b=index.get(edge.target);
                    const [start,end]=a.level<=b.level?[a,b]:[b,a];
                    const x1=terminal(start),x2=terminal(end);
                    const label=(x1+x2)/2;
                    let lane=lanes.find(item=>item.spans.every(([left,right])=>Math.max(x1,x2,label+116)<left||Math.min(x1,x2,label-116)>right));
                    if(!lane){lane={spans:[],height:0,links:[]};lanes.push(lane);}
                    lane.spans.push([Math.min(x1,x2,label-116),Math.max(x1,x2,label+116)]);
                    lane.height=Math.max(lane.height,18*lineCount(edge.label,213)+14);
                    lane.links.push({edge,start,end,x1,x2,label,reverse:start!==a});
                }
                for(const lane of lanes){
                    const y=top+lane.height/2;
                    for(const {edge,start,end,x1,x2,label,reverse} of lane.links){
                        const route=[[x1,start.y+start.height],[x1,y]];
                        if(end.level>level+1){
                            bypass+=20;
                            route.push([bypass,y]);
                            edge.bypass={x:bypass,x2};
                            edge.labelX=x1;
                        }else{
                            route.push([x2,y],[x2,end.level===level?end.y+end.height:0]);
                            edge.labelX=label;
                        }
                        edge.labelY=y;
                        edge.route=route;
                        edge.reverse=reverse;
                    }
                    top+=lane.height;
                }
                top+=24;
            }
            for(const edge of edges){
                const end=index.get(edge.reverse?edge.source:edge.target);
                if(edge.bypass){
                    const {x,x2}=edge.bypass;
                    edge.route.push([x,end.y-12],[x2,end.y-12],[x2,end.y]);
                }else if(!edge.route.at(-1)[1])edge.route.at(-1)[1]=end.y;
                if(edge.reverse)edge.route.reverse();
            }
            wide=Math.max(wide,bypass+18);
        }
        for(const root of sorted){
            if(root.level!==undefined)continue;
            if(!neighbours.get(root.id).length){isolated.push(root);continue;}
            const layers=[],queue=[root],ids=new Set();
            root.level=0;
            for(const node of queue){
                ids.add(node.id);
                (layers[node.level]??=[]).push(node);
                for(const child of neighbours.get(node.id).sort(order)){
                    if(child.level!==undefined)continue;
                    child.level=node.level+1;
                    queue.push(child);
                }
            }
            arrange(layers,graph.edges.filter(e=>ids.has(e.source)));
        }
        for(let i=0;i<isolated.length;i+=3)arrange([isolated.slice(i,i+3)],[]);
        graph.width=wide;
        graph.height=top;
        graph.groups=graph.nodes.filter(n=>n.logical).map(n=>({
            x:n.x-7,y:n.y-7,width:n.width+14,height:n.height+14,label:''
        }));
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
            const art=node.graphic?'<img alt="" src="'+html(CaffootEquipmentGraphics.image(node.graphic))+'">':
                node.wireless?'<svg role="img" aria-label="Wi-Fi" width="24" height="24" stroke="currentColor" fill="none">'+
                    wirelessSymbol().map(points=>'<polyline points="'+points.map(p=>p.join(',')).join(' ')+'"/>').join('')+'</svg>':'';
            return '<'+(button?'button type="button" data-action="view-device" data-id="'+html(node.device)+'"':'div')+
                ' class="topology-node'+(node.logical?' logical':'')+'" style="left:'+node.x+'px;top:'+node.y+'px;width:'+
                node.width+'px;height:'+node.height+'px">'+art+'<span>'+html(node.label)+'</span></'+(button?'button':'div')+'>';
        }
        const wires=graph.edges.map(edge=>{
            const points=edge.route.map(p=>p.join(',')).join(' ');
            return '<polyline stroke="'+edge.colour+'" points="'+points+'"'+
                (edge.directed?' marker-end="url(#topology-end)"':'')+
                (edge.kind==='logical'||edge.kind==='wireless'?' stroke-dasharray="6 4"':'')+'/>';
        });
        const labels=graph.edges.map(e=>'<span class="topology-label" style="top:'+e.labelY+'px;left:'+e.labelX+
            'px;border-color:'+e.colour+'">'+html(e.label)+'</span>');
        return '<div class="topology-viewport" tabindex="0" role="region" aria-label="Scrollable Topology Diagram">'+
            '<div class="topology-sheet"><div class="topology-canvas" style="width:'+graph.width+'px;height:'+graph.height+'px">'+
            '<svg width="'+graph.width+'" height="'+graph.height+'" fill="none" aria-hidden="true" stroke-width="2">'+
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
        const start=graph.nodes.reduce((first,node)=>node.y<first.y?node:first);
        resize(Math.min(1,(viewport.clientWidth-10)/start.width));
        viewport.scrollLeft=Math.max(0,(start.x+start.width/2)*zoom-viewport.clientWidth/2);
        for(const button of root.querySelectorAll('[data-zoom]'))button.onclick=()=>{
            const change=Number(button.dataset.zoom);
            const centre=(viewport.scrollLeft+viewport.clientWidth/2)/zoom;
            const middle=(viewport.scrollTop+viewport.clientHeight/2)/zoom;
            resize(change?Math.max(.1,Math.min(3,zoom+change)):Math.min(1,(viewport.clientWidth-4)/graph.width,(viewport.clientHeight-4)/graph.height));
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
            const locations=[...new Set([...appState.devices,...appState.rackAccessories].map(place)
                .concat(connections.saved.sockets.map(p=>p.location)))].sort(compare);
            if(!locations.includes(options.location))options.location='';
            if(!appState.vlans.some(v=>v.id===options.vlan))options.vlan='';
            if(!appState.subnets.some(s=>s.id===options.network))options.network='';
            const graph=layout(project());
            const toolbar=['Overall','Network','Dependencies','Power'].map(tab=>button('data-view="'+tab+'"',tab,view===tab)).join('');
            const downloads=(list?['PDF','CSV','TXT']:['PDF','Draw.io']).map(format=>button('data-export="'+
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
