// Run with node. Use the same lightweight UI harness as the pair tests.
const {env,source,back}=require('./test.cjs')
const {run}=env(source)
run(back)
run(String.raw`
(async()=>{
 let written,metadata
 kick=()=>{}
 persist=async(rows,v,from,meta)=>{rev=v;metadata=meta}
 fs={runTransaction:async(db,fn)=>fn({get:async()=>({data:()=>remote}),set:(x,val)=>{written=val}})}
 const a='\0v2:0:1\0Steam',b='\0v2:2:3\0Dust',c='\0v2:1:1\0',wrong='\0v2:1:3\0Steam'
 function setup(local,server,text='',length=0){
  cloud={};base='prior';baseN=length;rev='device';dirty=true;ready=true
  written=null;metadata=null;clearReview();waitingForDraft=false
  remote={rev:'cloud',n:server.length,tail:server}
  log=local;rebuild(log);input.value=text
 }
 setup([a],[a],'draft')
 const first=[j,i]
 await syncNow()
 assert(!collision&&!dirty&&metadata);assert.equal(input.value,'draft');assert.deepEqual(first,[j,i])
 assert.equal(written,null);assert.equal(base,'cloud')
 setup([a],['\0v2:1:0\0steam'],'draft')
 await syncNow();assert(!collision&&!dirty&&metadata);assert.equal(input.value,'draft')
 setup([a,b],[a],'draft',1)
 await syncNow();assert(!collision&&!dirty);assert.deepEqual(written.tail,[a,b]);assert.equal(input.value,'draft')
 setup([a],[a,b],'draft')
 await syncNow();assert(!collision&&waitingForDraft);assert.equal(n,1);assert.equal(input.value,'draft')
 input.value='';await syncNow();assert.equal(n,2);assert(!collision&&!dirty)
 setup([a],[wrong]);await syncNow();assert(collision&&!written)
 setup([a],['\0v2:0:1\0Mist']);await syncNow();assert(collision&&!written)
 setup([a,b,c],[a],'',2);await syncNow();assert(collision&&!written)
 setup([a],[a,b,c],'',2);await syncNow();assert(collision&&!written)
 setup([],[],'draft');await syncNow();assert(!collision&&!dirty)
 setup([a,b],[a]);dirty=false;await syncNow();assert.equal(n,1);assert(!collision)
 setup([a,b],[a]);fs.runTransaction=async(db,fn)=>fn({get:async()=>({data:()=>({rev:'changed'})}),set:()=>assert.fail()})
 await syncNow();assert(!written&&dirty);assert.equal(base,'prior')
 setup([],[]);mode='strict';const explicit=[]
 for(let z=0;z<900;z++){
  const x=z%3?'':'Item '+z
  explicit.push('\0v2:'+i+':'+j+'\0'+x)
  const row=encodedResult(x);log.push(row);step(row)
 }
 const seeded=log.slice()
 rebuild(explicit);log=explicit
 assert.equal(matchingPrefix(seeded),'equivalent')
 assert.equal(matchingPrefix(seeded.slice(0,-1).concat('wrong')),false)
 console.log('PASS sync scenarios including conflicts, drafts, concurrent write rejection and 900 differently encoded pairs')
})()`).catch(e=>{console.error(e);process.exitCode=1})
