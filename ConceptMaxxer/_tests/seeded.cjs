'use strict'
// Exercise the actual UI scripts and WASM worker across new page contexts.
const {env,source,back}=require('./test.cjs')
const assert=require('node:assert/strict')
const pause=()=>new Promise(r=>setImmediate(r))
const rows=['\0v2:0:1\0Steam','\0v2:2:3\0Dust','\0v2:4:2\0Cloud']
const equivalent=['\0v2:1:0\0steam','\0v2:3:2\0dust','\0v2:2:4\0cloud']
const state=(run)=>JSON.parse(run('JSON.stringify([j,i])'))
async function open(storage,session,history=rows){
 const {run,context}=env(source,storage,session)
 context.history=history
 run('ready=true;rebuild(history,true);render()')
 await pause()
 run('assert(!pending);assert(available(j,i));render()')
 return run
}
;(async()=>{
 for(const mode of ['strict','free','adaptive','neural']){
  const local=new Map([['cm-mode',mode],['cm-seed','50478']]),tab=new Map()
  // Deliberate, nondefault choice represents a result being shown to a user.
  let page=await open(local,tab)
  const original=state(page)
  page('choose();render()');await pause();assert.deepEqual(state(page),original)
  for(let q=0;q<5;q++){
   page=await open(local,tab)
   assert.deepEqual(state(page),original)
   assert.equal(page('n'),rows.length)
  }
  // Persist the exact orientation and identity even if a model's new rank
  // would choose a different pair. Equivalent sync histories still restore.
  page('let a=j,b=i;place(b,a);render()')
  const flipped=state(page)
  page=await open(local,tab,equivalent)
  assert.deepEqual(state(page),flipped)
  page=await open(local,new Map(),equivalent)
  assert.deepEqual(state(page),flipped)
  // Ignore an entry whose identity changed but its numeric length did not.
  const previous=local.get('cm-current-pair-v1'),changed=rows.slice()
  changed[2]='\0v2:4:2\0Mist'
  page=await open(local,new Map(),changed)
  assert.notEqual(JSON.parse(previous).history,page('historyKey()'))
  assert(page('available(j,i)'))
 }
 console.log('PASS repeated reloads across all four modes, same-content sync, new tabs and conflicting histories')
 const local=new Map([['cm-mode','neural'],['cm-seed','128']]),tab=new Map()
 let page=await open(local,tab)
 const original=state(page)
 page('vote(0,1);resetTaste();render()')
 assert.deepEqual(state(page),original)
 page=await open(local,tab)
 assert.deepEqual(state(page),original)
 // A deliberate pick in a second tab does not change the first tab's pair.
 const other=await open(local,new Map())
 other('for(let a=0;a<items.length;a++)for(let b=0;b<=a;b++)if(available(a,b)&&pairID(a,b)!==pairID(j,i)){place(a,b);render();break}')
 page=await open(local,tab)
 assert.deepEqual(state(page),original)
 // A stale pin cannot reintroduce a consumed pair.
 const next=rows.concat('\0v2:'+original[0]+':'+original[1]+'\0')
 page=await open(local,tab,next)
 assert.notDeepEqual(state(page),original)
 page('assert(available(j,i));assert(n===4)')
 // Corrective undo is stable even when the pair is outside strict's tier.
 page('mode="strict";localStorage.setItem("cm-mode","strict");rebuild(history.slice(0,-1),false,true);restoreUndo('+original[0]+','+original[1]+',"");render()')
 page=await open(local,tab)
 assert.deepEqual(state(page),original)
 assert(page('corrected'))
 console.log('PASS taste edits, separate tab state, advancing after a recorded pair and restoring an undo')
 // Integration through actual application read and record paths.
 const {run,context}=env(source,local,tab)
 context.history=rows
 run(back)
 run(`ready=true;rebuild(history,true);log=history.slice();render()
  persist=async(rows,v)=>{rev=v};kick=()=>{};read=async()=>{throw Error('unexpected recovery')}
  const prior=[j,i]`)
 await run('record("")')
 await pause()
 run('assert.equal(n,4);assert(!available(...prior));assert(available(j,i))')
 await run('record(null)')
 await pause()
 run('assert.equal(n,3);assert.deepEqual([j,i],prior);assert(corrected);assert(!pending)')
 const restored=await open(local,tab)
 assert(restored('corrected'))
 assert.deepEqual(state(restored),state(run))
 console.log('PASS record/undo and exact pair after page restart')
})().catch(e=>{console.error(e);process.exitCode=1})
