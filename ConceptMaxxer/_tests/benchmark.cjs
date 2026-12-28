// node ConceptMaxxer/_tests/benchmark.cjs (requires the previous commit).
// Controlled comparison only. There is no Concepts API ground truth here.
// Both engines see the same history, disjoint held-out pools and random draws.
// Each held-out outcome is fixed before its pool is scored.
const fs=require('node:fs'),vm=require('node:vm'),{execFileSync}=require('node:child_process')
const root=__dirname.endsWith('_tests')?__dirname+'/..':__dirname
const original=fs.existsSync(root+'/original.worker.js')?fs.readFileSync(root+'/original.worker.js','utf8'):
 execFileSync('git',['show','4b4e65f05f41a02f84cf46c9a2d216ec4e881225:ConceptMaxxer/discovery.worker.js'],{cwd:root,encoding:'utf8'})
function load(code){return vm.runInNewContext(code+'\n;({Discovery,rng,encode,dot})')}
const v1=load(original),v2=load(fs.readFileSync(root+'/discovery.worker.js','utf8'))
const themes=[
 'Rain Storm Thunder Blizzard Ice Hail Lightning Cloud Snow Wind Tornado Hurricane',
 'Fox Wolf Rabbit Cat Dog Puppy Kitten Bird Deer Bear Eagle Zebra',
 'Apple Peach Fruit Cake Berry Juice Cherry Cranberry Strawberry Lemon Banana Pie',
 'Guitar Piano Music Song Drum Sound Artist Concert Rap Band Singer Album',
 'Tree Leaf Soil Plant Forest Moss Flower Rose Garden Seed Grass Jungle',
 'Star Planet Moon Sun Universe Orbit Rocket Alien Mars Space Galaxy Sky'
].map(s=>s.split(' '))
const starts=['Water','Fire','Earth','Air']
const names=[...starts,...themes.flat()],vectors=themes.map(group=>group.map(v1.encode))
const metrics=()=>({new:0,picks:0,correct:0,brier:0,total:0,distance:0,comparisons:0,ms:[]})
const scores={v1:metrics(),v2:metrics()}
const seeds=Array.from({length:16},(_,i)=>i+1)
for(const seed of [...seeds,...seeds.map(i=>i+1000)]){
 const random=v1.rng(1234567*seed)
 function shuffle(a){for(let i=a.length-1;i;i--){const k=Math.floor(random()*(i+1));[a[k],a[i]]=[a[i],a[k]]}return a}
 const rows=[],used=new Set(),inventory=[...starts],topics=[-1,-1,-1,-1]
 const available=themes.map(words=>shuffle(words.slice()))
 const addName=t=>{
  if(!available[t].length)t=available.findIndex(list=>list.length)
  topics.push(t);inventory.push(available[t].pop())
  return inventory.length-1
 }
 for(let k=4;k<16;k++){
  const a=k-1,b=Math.floor(random()*a)
  rows.push([a,b,addName(k%6)]);used.add(a*100+b)
 }
 const productive=shuffle([.1,.23,.34,.53,.65,.75])
 // Ingredient groups have different yields. Results often resemble one
 // ingredient, but can come from any topic, and may repeat or fail.
 function truth([a,b]){
  const topic=random()<.8?topics[random()<.5?a:b]:Math.floor(random()*themes.length)
  const fresh=random()<(productive[topics[a]]+productive[topics[b]])*.5
  return {fresh,topic,member:Math.floor(random()*12),hit:fresh||random()<.61}
 }
 while(inventory.length<names.length){
  const item=()=>4+Math.floor(random()*(inventory.length-4))
  let a=item(),b=item()
  if(a<b)[a,b]=[b,a]
  if(used.has(a*100+b))continue
  used.add(a*100+b)
  const {fresh,hit,topic}=truth([a,b])
  const known=topics.reduce((arr,t,i)=>t===topic?[...arr,i]:arr,[])
  const out=fresh?addName(topic):hit?known[Math.floor(random()*known.length)]:-1
  rows.push([a,b,out])
 }
 const pool=[]
 for(let a=4;a<inventory.length;a++)for(let b=4;b<a;b++)if(!used.has(a*100+b))pool.push([a,b,2+Math.floor(random()*6)])
 shuffle(pool)
 const batches=[]
 while(pool.length>=48){
  const pairs=pool.splice(0,48)
  batches.push({pairs,answers:pairs.map(truth),seed:Math.floor(random()*2**31)})
 }
 for(const [label,lib] of Object.entries({v1,v2})){
  const model=new lib.Discovery(),stats=scores[label],found=[]
  model.insert(inventory)
  for(const [a,b,c] of rows)model.learn(a,b,c,true)
  model.fit(true,[]);model.cluster()
  for(const {pairs,answers,seed} of batches){
   const t=performance.now()
   const {index}=model.rank({pairs,bias:30,variety:80,draw:lib.rng(seed)})
   stats.ms.push(performance.now()-t)
   const {fresh,topic,member}=answers[index]
   stats.picks++
   if(fresh){
    stats.new++
    const v=vectors[topic][member]
    for(const prev of found){stats.distance+=1-v1.dot(prev,v);stats.comparisons++}
    found.push(v)
   }
   for(let k=0;k<pairs.length;k++){
    const [a,b,c]=pairs[k],p=model.score(a,b,.3,.8,c).fresh
    stats.correct+=Number((p>=.5)===answers[k].fresh)
    stats.brier+=(p-answers[k].fresh)**2;stats.total++
   }
  }
 }
}
for(const [name,s] of Object.entries(scores)){
 s.ms.sort((a,b)=>a-b)
 console.log(name,{picks:s.picks,discoveryRate:s.new/s.picks,meanSemanticDistance:s.distance/s.comparisons,
  heldOutPairs:s.total,predictionAccuracy:s.correct/s.total,brier:s.brier/s.total,medianMsPer48:s.ms[s.ms.length>>1]})
}
