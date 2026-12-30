// Exercise the production projection's layout with a ring and multiple paths.
// Keep all edges, including the two directions of a mutual dependency.
const assert = require('node:assert/strict');
const {run} = require('../fixtures/browser-session.cjs');

async function checkRoutes({page}){
  const groups=await page.evaluate(()=>{
    function draw(view,links){
      const nodes=[...new Set(links.flatMap(link=>link.slice(0,2)))].map(id=>({id,label:id,row:{type:'Server - Physical'}}));
      const edges=links.map(([source,target,kind,label])=>({source,target,kind,label,directed:true}));
      return topology.layout({view,nodes,edges,overall:false});
    }
    const supplies=[
      ['West','Backup','power','Socket 1'],['East','Backup','power','Socket 2'],
      ['Backup','Host','power','Outlet 1\n→ PSU 1'],['Backup','Rail','power','Outlet 2'],
      ['Rail','Host','power','Outlet 3\n→ PSU 2'],['Rail','Switch','power','Outlet 4'],
      ['Switch','Camera','power','PoE · Port 1\n→ CAM-IN']
    ];
    const providers=[
      ['Host','Storage','dependency','Depends On · Storage'],
      ['Host','Switch','dependency','Depends On · Network Infrastructure'],
      ['Host','Guest','hosting','Hosts VM'],
      ['Storage','Replica','dependency','Depends On · Application Service'],
      ['Replica','Storage','dependency','Depends On · Storage']
    ];
    function installation(reverse){
      // A switch is fed through two power levels below its network neighbour.
      // Keep both parallel cables, the third path via a relay and both host feeds.
      const network=[
        ['A','B'],['A','B'],['A','Relay'],['Relay','B'],['B','Panel'],['Panel','Host'],
        ['B','Wall'],['B','Storage'],['A','Management']
      ].map(([source,target],i)=>({source,target,kind:'network',label:'Cable '+i,directed:false,
        item:{source:{number:i+1},target:{number:i+1}}}));
      const edges=network.concat([
        ...supplies.slice(0,5),['Rail','B','power','Outlet 4'],['Rail','Relay','power','Outlet 5'],
        ['Host','Guest','hosting','Hosts VM'],['Host','Storage','dependency','Depends On · Storage'],
        ['B','VLAN','logical','Tagged']
      ].map(([source,target,kind,label])=>({source,target,kind,label,directed:kind!=='logical'})));
      if(reverse)edges.reverse();
      const nodes=[...new Set(edges.flatMap(e=>[e.source,e.target]))].map(id=>({
        id,label:id,logical:id==='VLAN',row:{type:['A','B'].includes(id)?'Switch':'Server - Physical'}
      }));
      return topology.layout({view:'Overall',overall:true,nodes,edges});
    }
    return [draw('Power',supplies),draw('Dependencies',providers),draw('Dependencies',providers.slice().reverse()),
      installation(false),installation(true)];
  });
  for(const [index,{nodes,edges}] of groups.entries()){
    const get=id=>nodes.find(n=>n.id===id);
    const level=id=>get(id).level;
    if(index>=3){
      assert.equal(edges.length,19);
      assert.equal(edges.filter(e=>e.kind==='network'&&!e.directed).length,9);
      assert.ok(edges.some(e=>e.source==='B'&&e.target==='VLAN'&&e.kind==='logical'));
      assert.ok(edges.some(e=>e.source==='Host'&&e.target==='Storage'&&e.kind==='dependency'));
      for(const edge of edges.filter(e=>['hosting','power'].includes(e.kind))){
        assert.ok(edge.directed&&level(edge.source)<level(edge.target));
      }
      assert.equal(new Set(edges.filter(e=>e.kind==='power'&&e.target==='Host').map(e=>String(e.route.at(-1)))).size,2);
      for(const child of ['Panel','Wall','Storage'])assert.ok(level('B')<level(child));
      assert.ok(level('Panel')<level('Host')&&level('Host')<level('Guest'));
      const uplinks=edges.filter(e=>e.source==='A'&&e.target==='B');
      assert.equal(uplinks.length,2);
      for(const edge of uplinks)for(const [x] of edge.route){
        assert.ok(x>=Math.min(get('A').x,get('B').x)&&x<=Math.max(get('A').x,get('B').x)+get('B').width);
      }
    }else if(index){
      assert.equal(edges.length,5);
      assert.equal(level('Replica'),level('Storage'));
      assert.ok(level('Storage')<level('Host')&&level('Switch')<level('Host')&&level('Host')<level('Guest'));
      assert.ok(edges.some(e=>e.source==='Replica'&&e.target==='Storage'));
      assert.ok(edges.some(e=>e.source==='Storage'&&e.target==='Replica'));
    }else{
      assert.equal(edges.length,7);
      assert.equal(level('East'),level('West'));
      assert.ok(edges.every(e=>level(e.source)<level(e.target)));
      assert.equal(new Set(edges.filter(e=>e.target==='Host').map(e=>String(e.route.at(-1)))).size,2);
    }
    for(const edge of edges){
      for(const [id,[x,y]] of [[edge.source,edge.route[0]],[edge.target,edge.route.at(-1)]]){
        const tile=get(id);
        if(index>=3&&get(edge.source).level===get(edge.target).level&&edge.route.length===2){
          assert.ok([tile.x,tile.x+tile.width].includes(x)&&y===tile.y+tile.height/2);
        }else assert.ok(x>=tile.x&&x<=tile.x+tile.width&&[tile.y,tile.y+tile.height].includes(y));
      }
      for(const other of edges.filter(e=>e!==edge)){
        const {labelX:x,labelY:y,width:w,height:h}=other;
        assert.ok(Math.abs(edge.labelX-x)>=(edge.width+w)/2||Math.abs(edge.labelY-y)>=(edge.height+h)/2);
        for(let i=1;i<edge.route.length;i++){
          const [a,b]=edge.route[i-1],[c,d]=edge.route[i];
          assert.ok(Math.max(a,c)<=x-w/2-5||Math.min(a,c)>=x+w/2+5||
            Math.max(b,d)<=y-h/2-5||Math.min(b,d)>=y+h/2+5,
            edge.label+' needs clearance from '+other.label);
        }
      }
    }
  }
}
if(require.main===module)run(checkRoutes).catch(error=>{console.error(error);process.exitCode=1;});
