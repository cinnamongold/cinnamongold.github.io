const fs=require('fs'),vm=require('vm'),assert=require('assert/strict')
const script=fs.readFileSync(__dirname+(__dirname.endsWith('_tests')?'/..':'')+'/discovery.worker.js','utf8')
const {Discovery,Network,rng,encode,dot,handle}=vm.runInNewContext(script+'\n;({Discovery,Network,rng,encode,dot,handle})')
const engine=new Discovery()
const inventory=['Water','Fire','Earth','Air','Cat','Fox','Wolf','Apple','Strawberry','Juice','Car','Guitar','Rain','Storm','Tornado','Hurricane','Lightning','Hail','Blizzard','Thunder','Weather']
engine.insert(inventory)
let tried=new Set(),row=0
const id=(a,b)=>Math.max(a,b)*100+Math.min(a,b)
for(let k=4;k<inventory.length;k++){
 const a=(k<12?k%4:3),b=(k<12?Math.floor((k-4)/4)+k%4:k-1)
 let partner=b
 while(tried.has(id(a,partner)))partner=(partner+1)%k
 tried.add(id(a,partner));engine.learn(a,partner,k,true)
}
engine.fit(true,[]);engine.cluster()
const pairs=[]
for(let a=0;a<inventory.length;a++)for(let b=0;b<a;b++)if(!tried.has(id(a,b)))pairs.push([a,b,2])
const report={}
for(const variety of [0,40,80,100]){
 let weatherInputs=0,weatherPairs=0;let rand=rng(74538),hist=new Map
 const scores=pairs.map(([a,b])=>engine.score(a,b,0,variety/100,2).score)
 for(let run=0;run<3000;run++){
  let top=-999,index=0
  for(let k=0;k<pairs.length;k++){
   const rank=scores[k]-.085*Math.log(-Math.log(rand()))
   if(rank>top){index=k;top=rank}
  }
  const [a,b]=pairs[index];weatherInputs+=Number(a>=12)+Number(b>=12);weatherPairs+=Number(a>=12||b>=12)
  hist.set(inventory[a]+' + '+inventory[b],(hist.get(inventory[a]+' + '+inventory[b])||0)+1)
 }
 report[variety]={weatherInputShare:weatherInputs/6000,weatherPairs:weatherPairs/3000,top:[...hist.entries()].sort((a,b)=>b[1]-a[1]).slice(0,4)}
}
console.log(JSON.stringify(report));assert(report[100].weatherPairs<report[0].weatherPairs)
const data=[...Array(1500)].map((_,i)=>'Concept '+i)
const rows=[];for(let i=0;i<40000;i++)rows.push(i%900,(i*7+3)%800,i<1496?i+4:(i%4===0?i%1500:-1))
const req={names:data,rows:Int32Array.from(rows),offset:0,ratings:[],pairs:[...Array(384)].map((_,p)=>[p*3,p+100,4]),bias:25,variety:80}
let t=performance.now();let sample=handle(req);console.log('40k synthetic history, initial worker ms',Math.round(performance.now()-t),sample)
const ms=[]
for(let i=0;i<10;i++){
 t=performance.now();handle({...req,names:[],rows:Int32Array.from([i,i+1,-1]),offset:40000+i});ms.push(Math.round(performance.now()-t))
}
console.log('incremental worker ms',ms)
// Identical names for the compared groups across both trials. Swap ONLY
// what those groups have produced. The preference should reverse.
function learnedShift(swap){
 const model=new Discovery()
 const ingredients=['Water','Fire','Earth','Air','Key','Tape','Lid','Clock','Coin','Phone','Rug','Radio']
 const extras=['Cat','Fox','Panda','Bear','Wolf','Tornado','Hurricane','Storm','Cyclone','Hail']
 model.insert([...ingredients,...extras])
 const pool=[]
 for(let a=0;a<12;a++)for(let b=0;b<=a;b++)pool.push([a,b])
 const consumed=new Set()
 for(let k=4;k<22;k++){
  let a=k<12?0:1,b=k<12?k-4:k-12
  while(consumed.has(id(a,b))){a++;if(a>=k)throw Error('no space')}
  model.learn(a,b,k,true);consumed.add(id(a,b))
 }
 for(const [a,b] of pool){
  if(consumed.has(id(a,b))||a<4||b<4)continue
  if(a<8&&b<8||a>=8&&b>=8)continue
  const low=(a+b)%5
  model.learn(a,b,(a+b)%2===0?12+low:17+low,true)
 }
 // Expose two sets of ingredients to different OUTCOME themes via starters.
 for(let a=4;a<12;a++)for(let b=0;b<4;b++){
  if(!consumed.has(id(a,b)))model.learn(a,b,((a<8)!==swap?12:17)+(a+b)%5,true)
 }
 model.fit(true,[]);model.cluster()
 const diff=[]
 for(const group of [4,8]){
  let penalty=0,n=0
  for(let a=group;a<group+4;a++)for(let b=group;b<a;b++){
   penalty+=model.score(a,b,0,1,2).penalty;n++
  }
  diff.push(penalty/n)
 }
 return diff
}
const base=learnedShift(false),switched=learnedShift(true)
console.log('weather-like result penalty by ingredient set before and after outcome swap',base,switched)
assert(base[0]<base[1]&&switched[1]<switched[0])
