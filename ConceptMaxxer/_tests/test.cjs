'use strict'
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict')
const root=__dirname.endsWith('_tests')?__dirname+'/..':__dirname
const code=f=>fs.readFileSync(root+'/'+f,'utf8')
const previous=()=>fs.existsSync(root+'/base.html')?code('base.html'):require('node:child_process').execFileSync('git',['show','5aa2129d64bca7c5bb36698c78a13fda924f696f:ConceptMaxxer/index.html'],{cwd:root,encoding:'utf8'})
const worker=code('discovery.worker.js')
const programs=html=>[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
const [source,back]=programs(code('index.html'))
new vm.Script(back)
function env(src,storage=new Map,session=new Map){
 const nodes=new Map
 class Element{
  constructor(){this.dataset={};this.style={setProperty(){}};this.classList={add(){},remove(){},toggle(){}};this.children=[];this.value='';this.elements={mode:{value:'strict'}}}
  addEventListener(){}append(...v){this.children.push(...v)}replaceChildren(...v){this.children=v}setAttribute(){}querySelector(){return new Element()}showModal(){this.open=true}close(){this.open=false}focus(){}select(){}
 }
 class MockWorker{
  constructor(){this.worker=vm.createContext({});vm.runInContext(worker,this.worker)}
  postMessage(data){this.worker.data=data;const result=vm.runInContext('handle(data)',this.worker)
   queueMicrotask(()=>{if(!this.closed)this.onmessage({data:{...result,token:data.token}})})
  }
  terminate(){this.closed=true}
 }
 const doc={getElementById(k){if(!nodes.has(k))nodes.set(k,new Element());return nodes.get(k)},querySelector:()=>null,querySelectorAll:()=>[],head:new Element(),createElement:()=>new Element()}
 const context=vm.createContext({console,crypto,URL,location:{href:'http://localhost/'},assert,localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},sessionStorage:{getItem:k=>session.get(k)??null,setItem:(k,v)=>session.set(k,String(v)),removeItem:k=>session.delete(k)},document:doc,navigator:{},window:{},setTimeout,clearTimeout,Worker:MockWorker,TextEncoder,Buffer,addEventListener(){},indexedDB:{open(){return {}}}})
 const run=s=>vm.runInContext(s,context)
 run(src)
 return {run,context}
}
module.exports={env,source,back}
if(require.main===module)(async()=>{
 const old=env(programs(previous())[0])
 const legacy=old.run(`(()=>{
  localSeed=237433;rebuild([]);const rows=[],pairs=[]
  for(let q=0;q<900;q++){
   chain=q%3===1;focusKey=q%7===2?'fire':'';choose()
   let a=j,b=i,s=slot;choose(false,false)
   let result=q%4===0?'Concept '+q:q%3===0?'Water':''
   let row='\\0'+seed+(chain||a!==j||b!==i?':'+a+':'+b:'')+'\\0'+result
   j=a;i=b;slot=s;pairs.push([a,b]);rows.push(row);step(row)
  }
  chain=false;focusKey='';choose()
  return {rows,pairs,next:[j,i],tested,items,recipes}
 })()`)
 const {run,context}=env(source)
 context.legacy=legacy
 run(`localSeed=237433;rebuild(legacy.rows);ready=true;render()
  for(let z=0;z<n;z++){assert.equal(historyData[z*3],legacy.pairs[z][0]);assert.equal(historyData[z*3+1],legacy.pairs[z][1])}
  assert.equal(j,legacy.next[0]);assert.equal(i,legacy.next[1])
  for(const [x,y] of [[tested,legacy.tested],[items,legacy.items],[recipes,legacy.recipes]])assert.equal(JSON.stringify(x),JSON.stringify(y))`)
 console.log('PASS 900 pre-upgrade seeded and explicit rows, histories, complexities, heatmap and next pick identical')
 run(`rebuild(['Smoke','Water','','','Fog','','Air','','','']);assert.equal(n,10);assert.equal(level,2)
 mode='free';rebuild([])
 function put(a,b,x=''){place(a,b);const r=encodedResult(x);log.push(r);step(r)}
 log=[];put(0,1,'Steam');put(4,2,'Cloud');put(5,3,'Rain');put(6,0,'Storm')
 assert.equal(items[7].c,5);put(0,0,'Cloud');assert.equal(items[7].c,4)
 assert.throws(()=>step('\\0v2:1:0\\0Duplicate'));assert.throws(()=>step('\\0v2:10:1\\0oops'))
 mode='strict';choose();assert.equal(level,1);assert.equal(progress().done,2);assert.equal(progress().total,10)
 while(n<tri(items.length)){
  let min=999
  for(let a=0;a<items.length;a++)for(let b=0;b<=a;b++)if(available(a,b))min=Math.min(min,Math.max(items[a].c,items[b].c))
  assert.equal(Math.max(items[j].c,items[i].c),min);put(j,i)
 }
 assert.equal(n,36);assert.equal(tested.every(v=>v===8),true);render()
 `)
 console.log('PASS shorter-recipe propagation, old unseeded logs, invalid pairs, exact strict order after free picks, exhaustion')
 run(`mode='strict';log=[];rebuild([]);const seen=new Set()
 function track(q){
  assert(j<items.length&&i<items.length)
  const a=j,b=i,tag=pairID(a,b)
  assert(!seen.has(tag));seen.add(tag);assert(available(a,b))
  if(mode==='strict')assert.equal(Math.max(items[a].c,items[b].c),level)
  const pin=ids.get(focusKey)
  if(eligibleRemaining(pin))assert(a===pin||b===pin)
  const x=q%3===0&&q<285?'Item '+q:q%4===1?items[(q*29)%items.length].name:''
  const row=encodedResult(x);log.push(row);step(row)
  assert(!available(a,b));assert(!available(b,a))
  if(q%143===11){
   const old=JSON.stringify([items,tested,recipes])
   rebuild(log.slice(0,-1));restoreUndo(a,b,row);assert.equal(j,a);assert.equal(i,b)
   rebuild(log);assert.equal(JSON.stringify([items,tested,recipes]),old)
  }
 }
 for(let q=0;q<4000;q++){
  if(q%9===0){mode=['strict','free','adaptive'][(q/9)%3];chain=q%4===0;focusKey=q%5===0?'fire':'';choose()}
  track(q)
 }
 mode='strict';choose()
 while(n<tri(items.length))track(n)
 assert.equal(n,tri(99));assert.equal(seen.size,n);assert(tested.every(v=>v===items.length))
 `)
 console.log('PASS every one of 4,950 unordered pairs exactly once, switching modes, undo, replay, focus and chaining')
 run(`mode='free';chain=false;focusKey='';rebuild([]);const counts=new Int32Array(10)
 for(let q=0;q<25000;q++){seed=q+1;choose();counts[pairID(j,i)]++}
 assert(counts.every(k=>Math.abs(k-2500)<350))
 log=[];put(0,1,'New');put(4,1,'Next');put(5,2,'Third')
 mode='adaptive';let low=0,high=0
 for(let q=0;q<5000;q++){
  seed=q+1;bias=0;choose();low+=Math.max(items[j].c,items[i].c)
  bias=100;choose();high+=Math.max(items[j].c,items[i].c)
 }
 assert(high<low*.65)
 mode='strict';chain=false;log=[];rebuild([]);put(j,i,'Smoke');mode='free';place(4,1);input.value='Draft'
 $('modeForm').elements.mode.value='strict';$('modeForm').onsubmit({preventDefault(){}})
 assert.equal(j,4);assert(encodedResult('Draft').startsWith('\\0v2:'));input.value=''
 `)
 console.log('PASS uniform unrestricted picks, adaptive preference, preserving a pending higher-tier draft')
 run(back)
 run(`persist=async()=>{};kick=()=>{};read=async()=>{throw Error('unexpected recovery')};mode='free';focusKey='';chain=false;rebuild([]);log=[]`)
 await run(`record('Vapor')`)
 run(`assert.equal(n,1);place(4,0);input.value='Collect';$('modeForm').elements.mode.value='strict';$('modeForm').onsubmit({preventDefault(){}});assert.equal(j,4)`)
 await run(`record('Collect')`)
 run(`assert.equal(n,2);assert.equal(items.length,6);assert.equal(level,1)`)
 await run(`record(null)`)
 run(`assert.equal(n,1);assert.equal(j,4);assert.equal(i,0);assert.equal(input.value,'Collect');assert(corrected)`)
 await run(`record('Corrected')`)
 run(`assert.equal(n,2);assert.equal(items[5].name,'Corrected');rebuild(log);assert.equal(n,2)`)
 console.log('PASS record, draft across mode switch, undo and corrected pair')
 run(`mode='neural';chain=false;focusKey='';rebuild([]);log=[];render()`)
 for(let k=0;k<80;k++){
  await new Promise(r=>setImmediate(r))
  run(`assert.equal(failure,'');assert.equal(pending,null);assert(available(j,i));assert.equal(trainingCount,n)`)
  await run(`record(${k%3===0?JSON.stringify('Idea '+k):"''"})`)
 }
 await new Promise(r=>setImmediate(r))
 run(`assert.equal(n,80);assert(!failure);assert.equal(trainingCount,80);choose();mode='free';stopBrain();choose();const stablePair=[j,i]`)
 await new Promise(r=>setImmediate(r))
 run(`assert.equal(j,stablePair[0]);assert.equal(i,stablePair[1]);mode='neural';Worker=undefined;choose();assert(failure);assert(!pending);assert(available(j,i));mode='strict';stopBrain()`)
 console.log('PASS real WASM over 80 worker predictions, app integration, stale result cancellation and unavailable-worker fallback')
})().catch(e=>{console.error(e);process.exitCode=1})
