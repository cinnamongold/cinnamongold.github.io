'use strict'
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {env,source}=require('./test.cjs')
const root=__dirname.endsWith('_tests')?__dirname+'/..':__dirname
const script=fs.readFileSync(root+'/discovery.worker.js','utf8')
const worker=(extra={})=>vm.runInNewContext(script+'\n;({Discovery,mixTaste,tune,preferences,readVectors,handle,respond,get:()=>engine,rng})',{TextDecoder,setTimeout,...extra})
const lib=worker()
const pause=()=>new Promise(resolve=>setImmediate(resolve))
const names=['Water','Fire','Earth','Air','Ice','Steam','Cloud','Fox','Song']
const rows=Int32Array.from([0,1,4,2,3,5,4,5,6,4,2,7,0,7,8,0,2,-1])
const request={names,rows,offset:0,ratings:[],votes:[],pairs:[[0,3,1],[7,8,3]],auto:true}
const event={row:0,a:0,b:1,out:4,sign:1,cost:1}
function preliminary(){
 assert.equal(lib.mixTaste(1,0),.8);assert.equal(lib.mixTaste(0,1),.2)
 const profiles=new Map([[0,{pair:[1,1,1],result:[0,0,0]}],[1,{pair:[1,1,1],result:[0,0,0]}]])
 const recent=[...Array(60)].map((_,i)=>({...event,row:i%2,sign:i<30?-1:1}))
 assert(lib.tune(recent,profiles).weirdness>0)
 assert(lib.tune(recent.reverse(),profiles).weirdness<0)
 const first=lib.handle(request)
 const engine=lib.get(),before=engine.checkpoint()
 assert.equal(first.restored,0);assert.equal(engine.critic,null)
 assert.deepEqual(Object.values(first.delta),[0,0,0,0])
 const rank=()=>engine.rank({...request,bias:0,variety:0,draw:()=>.5})
 const score=(a,b)=>engine.score(a,b,0,0,1)
 const baseline=score(0,3).score
 engine.feedback([event],[])
 const star=score(0,3).score,likePick=rank().index
 assert(star>baseline&&score(0,3).interest>score(7,8).interest)
 assert(engine.delta.exploration>0)
 assert.equal(lib.preferences({auto:true,locks:{exploration:true},exploration:8},engine.delta).exploration,8)
 assert.equal(lib.preferences({auto:false,exploration:8},engine.delta).exploration,8)
 engine.feedback([{...event,sign:-1}],[])
 assert(score(0,3).score<baseline);assert.notEqual(rank().index,likePick)
 assert(engine.delta.exploration<0)
 assert.deepEqual(before,engine.checkpoint())
 engine.feedback([],[])
 assert.equal(score(0,3).score,baseline)
 engine.feedback([], [4]);assert(!engine.critic.heads[0]&&engine.critic.heads[1])
 engine.feedback([{...event,row:5,b:2,out:-1}],[])
 assert(engine.critic.heads[0]&&!engine.critic.heads[1])
 assert.deepEqual(before,engine.checkpoint())
 console.log('PASS neutral, opposing ratings, recency, 80/20, locks, result-only legacy stars and failed pairs')
 const replay=worker()
 assert.equal(replay.handle(request,before).restored,6)
 assert.deepEqual([...replay.get().net.w],[...before.w])
 const changed=worker()
 assert.equal(changed.handle({...request,names:[...names.slice(0,-1),'Other']},before).restored,0)
 assert.equal(worker().handle({...request,rows:rows.slice(0,-3)},before).restored,0)
 const longer=worker()
 assert.equal(longer.handle({...request,rows:Int32Array.from([...rows,1,3,-1])},before).restored,6)
 assert.notDeepEqual([...longer.get().net.w],[...before.w])
 const oldRows=worker()
 oldRows.handle({...request,rows:Int32Array.from([...rows,...Array(550).fill([1,3,-1]).flat()]),votes:[event]})
 assert(oldRows.get().profiles.has(0));assert(oldRows.get().profiles.size<=31)
 assert.equal(oldRows.get().recent.length,5)
 const memory=new lib.Discovery()
 memory.insert([...names,...Array.from({length:510},(_,i)=>'Discovery '+i)])
 for(let i=4;i<519;i++)memory.learn(0,1,i,true)
 assert.equal(memory.recent.length,500);assert.equal(memory.recent[0],518)
 console.log('PASS checkpoint restore and suffix training, stale log rejection, bounded memory')
 // Vectors are data, never JavaScript. Exercise the actual safetensors and
 // WordPiece path without requiring a network connection in the test runner.
 const header=Buffer.from(JSON.stringify({embeddings:{shape:[3,64],dtype:'F32',data_offsets:[0,768]}}).padEnd(120))
 const weights=new ArrayBuffer(128+768)
 new DataView(weights).setUint32(0,120,true);new Uint8Array(weights,8,120).set(header)
 const array=new Float32Array(weights,128);array[0]=1;array[65]=1;array[130]=1
 const encoder=lib.readVectors({weights,vocab:{the:0,cat:1,'##s':2}})
 assert(encoder('CÁTS')[1]>.7&&encoder('cats')[2]>.7)
 assert.equal(encoder('cat')[1],1);assert(encoder('unlisted').every(Number.isFinite))
 assert.throws(()=>lib.readVectors({weights:weights.slice(0,150),vocab:{the:0}}))
 console.log('PASS safetensors, word pieces, Unicode and unknown words')
}
async function app(){
 const {run}=env(source)
 run(`
 ready=true;mode='free';rebuild([]);log=[]
 place(0,1);log.push(encodedResult('Steam'));step(log[0]);render()
 const current=[j,i],originalLog=JSON.stringify(log)
 vote(0,1);assert.equal(activeVotes()[0].sign,1)
 vote(0,-1);assert.equal(activeVotes().length,1);assert.equal(activeVotes()[0].sign,-1)
 vote(0,-1);assert.equal(activeVotes().length,0);vote(0,1)
 assert.deepEqual([j,i],current)
 $('openPicker').onclick();$('modeForm').elements.mode.value='neural'
 $('autoTune').checked=true;updateControls();$('exploration').value=17
 $('modeForm').oninput({target:{id:'exploration'}})
 $('modeForm').onsubmit({preventDefault(){}})
 `)
 await pause()
 run(`
 assert(!failure);assert(learned.exploration>0);assert.equal(locks.exploration,17)
 $('openPicker').onclick();assert.equal(effective('exploration'),17)
 $('explorationLock').onclick();assert.equal(effective('exploration'),exploration+learned.exploration)
 $('autoTune').checked=false;updateControls();assert.equal(effective('exploration'),exploration)
 const keyBefore=localStorage.getItem(tasteKey)
 assert.equal(JSON.parse(keyBefore).votes.length,1)
 assert.equal(JSON.parse(keyBefore).locks.exploration,17)
 $('settings').close();mode='free';rebuild([]);assert.equal(activeVotes().length,0)
 place(0,1);step(encodedResult('Different'));assert.equal(activeVotes().length,0)
 rebuild(log);assert.equal(activeVotes().length,1)
 mode='neural';choose();resetTaste()
 `)
 await pause()
 run(`
 assert(!failure);assert.equal(activeVotes().length,0);assert.equal(Object.keys(learned).length,0)
 assert.equal(JSON.stringify(log),originalLog);assert.equal(items[4].name,'Steam')
 assert.equal(locks.exploration,17);assert.equal(n,1)
 `)
 console.log('PASS rating toggle, undo, different imports, locked control, in-flight reset and save integrity')
}
async function fallback(){
 const replies=[]
 const service=worker({self:{postMessage:v=>replies.push(v)},fetch:async()=>{throw Error('offline')},AbortSignal})
 await service.respond({...request,token:1,pretrained:true})
 await pause()
 assert(replies.some(v=>v.token===1&&Number.isInteger(v.index)&&!v.pretrained))
 assert(replies.some(v=>v.modelStatus?.includes('unavailable')))
 console.log('PASS offline ranking when cache and download both fail')
}
;(async()=>{preliminary();await app();await fallback()})().catch(e=>{console.error(e);process.exitCode=1})
