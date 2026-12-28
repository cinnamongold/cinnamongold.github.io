// ConceptMaxxer discovery engine. This worker is self-contained. No requests,
// accounts or serialized model files. Replaying the user's rows trains a fresh
// model, so an undo/import cannot leave training examples from another save.
'use strict'

// Assemble two small f32 WebAssembly kernels directly, keeping the readable
// implementation beside the app without a compiler dependency or opaque blob.
// Both compute a full dense layer. The second accumulates upstream error and
// changes each weight by rate * error * activation, using pre-update weights.
function makeKernels(){
 const u=n=>n<128?[n]:[(n&127)|128,...u(n>>>7)]
 const vec=a=>[...u(a.length),...a],section=(id,body)=>[id,...vec(body)]
 const str=s=>vec(Array.from(s,c=>c.charCodeAt(0)))
 const I=0x7f,F=0x7d,get=i=>[32,i],set=i=>[33,i],zero=[65,0],four=[65,4],add=106,mul=108
 const addr=(p,k)=>[...get(p),...get(k),...four,mul,add]
 const load=a=>[...a,42,2,0],store=[56,2,0],inc=(k,size)=>[...get(k),65,size,add,...set(k)]
 const loop=(k,max,body)=>[...zero,...set(k),3,64,...body,...inc(k,1),...get(k),...get(max),73,13,0,11]
 // Parameters x, weights, y or dy, width, height, [dx, rate].
 const body=back=>{
  const row=back?7:5,col=row+1,s=row+2
  const x=addr(0,col),y=addr(2,row),w=get(1),dx=addr(5,col)
  const op=back?[
   ...dx,...load(dx),...load(w),...get(s),148,146,...store,
   ...w,...load(w),...get(6),...get(s),148,...load(x),148,146,...store
  ]:[...get(s),...load(x),...load(w),148,146,...set(s)]
  return vec([2,2,I,1,F,...loop(row,4,[
   ...(back?load(y):[67,0,0,0,0]),...set(s),
   ...loop(col,3,[...op,...inc(1,4)]),
   ...(back?[]:[...y,...get(s),...store])
  ]),11])
 }
 const signature=args=>[96,...vec(args),0]
 const binary=new Uint8Array([0,97,115,109,1,0,0,0,
  ...section(1,[2,...signature([I,I,I,I,I]),...signature([I,I,I,I,I,I,F])]),
  ...section(3,[2,0,1]),...section(5,[1,0,2]),
  ...section(7,[3,...str('memory'),2,0,...str('forward'),0,0,...str('backward'),0,1]),
  ...section(10,[2,...body(false),...body(true)])])
 return new WebAssembly.Instance(new WebAssembly.Module(binary)).exports
}
const D=64,H=40,X=2*D+13,Y=D+3
const clamp=(v,lo=0,hi=1)=>Math.min(hi,Math.max(lo,v))
const vector=()=>new Float32Array(D)
function dot(a,b){let s=0;for(let k=0;k<D;k++)s+=a[k]*b[k];return s}
function add(a,b,f=1){for(let k=0;k<D;k++)a[k]+=f*b[k];return a}
function unit(v){const norm=Math.sqrt(dot(v,v))||1;for(let k=0;k<D;k++)v[k]/=norm;return v}
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619);return h>>>0}
function rng(seed){return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296}}
function randomVector(s){
 const rand=rng(hash(s)||7),v=vector()
 for(let i=0;i<D;i++)v[i]=rand()-.5
 return unit(v)
}
// Small original text corpus for cold start. Random indexing gives words
// sharing contexts similar vectors. No predefined category IDs or rules for
// specific pairs. New words share subwords, then gain context from recipes.
const corpus=`
rain cloud fog drizzle hail thunder storm wind lightning hurricane tornado snowfall blizzard sky atmosphere weather rainbow
winter frost snow ice glacier frozen cold arctic avalanche snowflake mountain hail sleet blizzard
sun heat summer sunlight desert drought warm fire flame sunrise sunset sky light season
weather climate air atmosphere storm pressure rain monsoon thunderstorm cyclone hurricane tornado typhoon flood
water river lake wave sea ocean rain stream spring flood current tide waterfall pond
island coast sand beach shore sea ocean coral reef lagoon palm shell tropical summer
earth stone rock mountain canyon cliff valley plain desert sand volcano cave land hill soil
cave rock mineral diamond crystal quartz gem metal gold copper iron ore silver mine
fire lava magma volcano eruption ash smoke flame heat burn steam explosion energy
forest tree branch wood leaf seed flower grass garden plant rain jungle roots moss oak
flower garden rose lily daisy tulip blossom pollen bee nectar honey spring plant
fruit apple banana berry strawberry cranberry peach pineapple raspberry blueberry orange grape cherry lemon juice mango pear
fruit strawberry cranberry apple sugar flavor berry juice soda smoothie sweet syrup candy
drink coffee tea water milk energy soda juice can beverage bottle lemonade cola caffeine flavor
food kitchen bread toast wheat pizza cheese meat meal sandwich butter flour egg milk
dessert ice cream sugar chocolate candy cookie cake pie vanilla strawberry sweet bakery
farm grass grain corn wheat harvest field barn crop chicken cow pig horse sheep goat
pet dog cat animal kitten puppy rabbit mouse bird hamster fish turtle fur paw
wildlife animal mammal forest fox wolf deer rabbit bear tiger lion elephant giraffe zebra panda monkey
animal zoo panda red raccoon koala kangaroo lion monkey bear leopard tiger wildlife
animal fish shark whale dolphin crab squid octopus shell water ocean sea coral
bird wing feather flight sky eagle owl duck chicken penguin parrot nest animal
animal insect butterfly bee ant spider worm fly beetle bug honey flower
dinosaur fossil dragon reptile lizard snake turtle crocodile egg animal
human person people man woman child boy girl family friend parent mother father baby
body head hand eye heart blood brain bone skin face hair tooth muscle human
life energy organism cell bacteria fungus food plant animal human evolution nature
health doctor hospital medicine illness disease virus bacteria cure blood nurse patient
house building apartment street road town city village school office shop store market
home house room window door wall roof floor glass brick wood stone building
table desk wood chair bed lamp sofa kitchen furniture room house
car road tire truck wheel motor engine fuel gasoline bus traffic vehicle taxi highway
train boat ship plane airplane flight travel transport car sea airport railway vehicle
electricity light energy lightning battery power engine solar wind fuel motor wire
machine computer robot technology engine motor metal tool factory steel industry
computer internet phone software program code screen game keyboard data network app
music singer song piano guitar artist concert album rock pop sound radio band dance rap
song sound voice rhythm drum piano guitar instrument melody music orchestra
book paper ink art writing author library story pencil pen letter typewriter
art artist painting paint color picture camera photo canvas drawing design film
movie actor film show television theater story comedy drama celebrity camera
game sport ball football basketball team soccer player tennis race swimming
shop business product store money coin gold bank cash trade price market sale
science chemistry physics atom matter energy light particle electron molecule gas
space planet earth sun star moon universe galaxy black hole orbit rocket alien mars
night dark sky star moon shadow dream sleep bed light midnight
time clock day night year minute second watch morning future past history
spring summer autumn fall winter season year month day weather time
magic wizard witch spell fairy ghost monster dragon vampire fantasy unicorn
king queen knight sword crown castle kingdom war soldier battle history
love fear anger happy sadness joy heart emotion friendship peace dream
red blue yellow green black white purple pink orange rainbow color paint light
city country world map land state earth continent nation border travel
plastic glass paper trash waste recycle bottle can pollution ocean metal
sand glass mirror light reflection lens window crystal water
tree wood paper book fire forest lumber axe log cabin
steam smoke fog vapor cloud air water heat gas mist
wind storm ocean wave hurricane flood rain disaster tornado tsunami earthquake
soil seed rain plant grass tree food farm crop forest
`
const tokens=s=>s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)||[]
const lexicon=new Map()
for(const [i,s] of corpus.trim().split('\n').entries()){
 const v=randomVector('context'+i)
 for(const word of new Set(tokens(s))){
  if(!lexicon.has(word))lexicon.set(word,vector())
  add(lexicon.get(word),v)
 }
}
for(const v of lexicon.values())unit(v)
function encode(name){
 const out=vector()
 for(const token of tokens(name)){
  const v=vector(),word=lexicon.get(token)||lexicon.get(token.replace(/s$/,''))
  if(word)add(v,word,2.7)
  const t='^'+token+'$'
  add(v,randomVector(token),.8)
  for(let k=0;k<t.length-2;k++)add(v,randomVector(t.slice(k,k+3)),.4/Math.sqrt(t.length/6))
  add(out,unit(v))
 }
 return dot(out,out)?unit(out):randomVector(name)
}
class Network{
 constructor(){
  this.wasm=makeKernels()
  const {memory}=this.wasm
  let offset=0
  const alloc=n=>{const v=new Float32Array(memory.buffer,offset,n);offset+=n*4;return v}
  this.x=alloc(X);this.h=alloc(H+1);this.y=alloc(Y);this.w=alloc(X*H);this.u=alloc((H+1)*Y)
  this.dx=alloc(X);this.dh=alloc(H+1);this.dy=alloc(Y)
  const init=rng(124375)
  for(let k=0;k<this.w.length;k++)this.w[k]=(init()-.5)*.42
  for(let k=0;k<this.u.length;k++)this.u[k]=(init()-.5)*.018
  this.h[H]=1;this.x[X-1]=1
 }
 predict(a,b){
  const {x,h,y,w,u,wasm}=this
  for(let k=0;k<D;k++){
   x[k]=a.v[k]+b.v[k];x[k+D]=Math.abs(a.v[k]-b.v[k])
  }
  let t=2*D
  x[t++]=dot(a.v,b.v);x[t++]=+(a===b)
  for(const f of ['hit','fresh','exposure','length','liked']){
   const v=a[f],z=b[f];x[t++]=(v+z)*.5;x[t++]=Math.abs(v-z)
  }
  wasm.forward(x.byteOffset,w.byteOffset,h.byteOffset,X,H)
  for(let k=0;k<H;k++)h[k]=h[k]/(1+Math.abs(h[k]))
  wasm.forward(h.byteOffset,u.byteOffset,y.byteOffset,H+1,Y)
  for(let k=0;k<3;k++)y[k]=1/(1+Math.exp(-y[k]))
  return y
 }
 train(a,b,target,fresh,liked){
  const {x,h,w,u,dy,dx,dh,wasm}=this,y=this.predict(a,b)
  dy[0]=+fresh-y[0];dy[1]=Number(!!target)-y[1]
  dy[2]=liked===null?0:((+liked)-y[2])*(liked?2:0.2)
  for(let k=0;k<D;k++)dy[k+3]=target?.v?(target.v[k]-y[k+3])*.42:0
  dh.fill(0);dx.fill(0)
  wasm.backward(h.byteOffset,u.byteOffset,dy.byteOffset,H+1,Y,dh.byteOffset,.034)
  for(let k=0;k<H;k++)dh[k]=clamp(dh[k],-1,1)*(1-Math.abs(h[k]))**2
  wasm.backward(x.byteOffset,w.byteOffset,dh.byteOffset,X,H,dx.byteOffset,.014)
 }
}
class Discovery{
 constructor(){
  this.net=new Network();this.concepts=[];this.clusters=[];this.seen=4
  this.recent=[];this.last=[];this.starred=new Set();this.rated=[];this.examples=[]
  this.count=0;this.sample=rng(903827)
 }
 insert(names){
  for(const name of names){
   const v=encode(name)
   this.concepts.push({name,v,base:v.slice(),sum:vector(),context:vector(),count:0,results:0,novel:0,hit:.5,fresh:.5,liked:0,exposure:0,length:Math.min(1,name.length/32)})
  }
 }
 learn(a,b,out,initial){
  const A=this.concepts[a],B=this.concepts[b],O=this.concepts[out]
  const fresh=out===this.seen
  if(fresh)this.seen++
  const example=[a,b,out,fresh]
  this.count++
  const slot=this.count<=4096?this.count-1:Math.floor(this.sample()*this.count)
  if(slot<4096)this.examples[slot]=example
  if(!initial)this.train(example)
  if(fresh){this.recent.unshift(out);if(this.recent.length>16)this.recent.pop()}
  this.last.unshift(a,b);if(this.last.length>24)this.last.length=24
  for(const item of A===B?[A]:[A,B]){
   item.count++;item.results+=Number(!!O);item.novel+=+fresh
   item.hit=(item.results+2)/(item.count+4);item.fresh=(item.novel+2)/(item.count+4)
   item.exposure=1-1/Math.sqrt(item.count+1)
   if(O&&O!==item)add(item.sum,O.base)
  }
  if(O){
   // Update a word from all the contexts in which it was produced.
   if(O!==A)add(O.context,A.base)
   if(O!==B&&B!==A)add(O.context,B.base)
   O.v=unit(add(O.base.slice(),unit(O.context.slice()),.44))
  }
 }
 train([a,b,out,fresh]){
  const A=this.concepts[a],B=this.concepts[b],O=this.concepts[out]
  this.net.train(A,B,O,fresh,O&&this.starred.size?this.starred.has(out):null)
 }
 fit(initial,ratings){
  this.starred=new Set(ratings)
  const liked=this.rated=this.examples.filter(e=>this.starred.has(e[2]))
  for(const item of this.concepts)item.liked=0
  for(const [a,b] of liked){this.concepts[a].liked=1;this.concepts[b].liked=1}
  const pool=this.examples
  if(!pool.length)return
  const steps=initial?Math.min(5500,pool.length*5):Math.min(18,pool.length)
  for(let p=0;p<steps;p++){
   const batch=liked.length&&p%8===3?liked:pool
   this.train(batch[Math.floor(this.sample()*batch.length)])
  }
 }
 cluster(){
  // Online, unlabeled prototypes. Count the whole collection separately from
  // the last discoveries, whose influence decays as other themes appear.
  const groups=this.clusters=[]
  for(const item of this.concepts){
   let max=-2,choice
   for(const g of groups){const s=dot(g.v,item.v);if(s>max){max=s;choice=g}}
   if(max<.34&&groups.length<96){
    choice={v:item.v.slice(),sum:vector(),size:0,heat:0};groups.push(choice)
   }
   choice.size++;choice.v=unit(add(choice.sum,item.v).slice());item.group=choice
   item.outcome=unit(item.sum.slice())
  }
  this.recent.forEach((id,k)=>{this.concepts[id].group.heat+=Math.exp(-k/4)})
  this.likes=Array.from(this.starred,id=>this.concepts[id]?.v).filter(Boolean).slice(-64)
 }
 score(a,b,bias,variety,cost){
  const A=this.concepts[a],B=this.concepts[b],out=this.net.predict(A,B),trust=this.count/(this.count+48)
  const fresh=(out[0]*.7+(A.fresh+B.fresh)*.15),hit=(out[1]*.72+(A.hit+B.hit)*.14)
  // Predict a result vector, blending the trained output with observed
  // outcomes of these ingredients. Retain a lexical prior on sparse histories.
  const pred=add(A.v.slice(),B.v)
  for(const k of [A,B])if(k.results)add(pred,k.outcome,1.4*k.results/(k.results+3))
  const learned=out.subarray(3)
  const confidence=clamp(Math.sqrt(dot(learned,learned))*2)*trust
  add(pred,unit(learned.slice()),2.6*confidence);unit(pred)
  let similarity=0,localHeat=0,density=0,interest=0
  for(let k=0;k<this.recent.length;k++){
   const item=this.concepts[this.recent[k]],decay=Math.exp(-k/5)
   similarity=Math.max(similarity,decay*dot(pred,item.v))
  }
  for(const g of this.clusters){
   const s=clamp((dot(pred,g.v)-.18)/.82)
   density=Math.max(density,s*(1-1/Math.sqrt(g.size)))
   localHeat=Math.max(localHeat,s*(1-Math.exp(-g.heat)))
  }
  for(const v of this.likes)interest=Math.max(interest,dot(pred,v))
  const same=clamp(dot(A.v,B.v))
  const crowd=g=>1-1/Math.sqrt(g.size)
  const repeated=(id)=>{const pos=this.last.indexOf(id);return pos<0?0:Math.exp(-pos/7)}
  const fatigue=.5*(repeated(a)+repeated(b))
  const related=.5*(1-Math.exp(-A.group.heat)+1-Math.exp(-B.group.heat))
  const penalty=.72*similarity+.56*localHeat+.37*density+.31*related+.17*(crowd(A.group)+crowd(B.group))
  const personal=this.likes.length ? .34*interest+.32*(out[2]-.5) : 0
  const score=(.35+.65*trust)*(1.35*fresh+.68*hit)+personal-.49*same-.21*fatigue-
   (.35*variety+.30*variety*variety)*penalty-.27*(A===B)-.39*bias*Math.log(cost)
  return {score,penalty,same,interest,fresh,hit}
 }
 rank(message){
  const {pairs,bias,variety,draw}=message
  let best=-Infinity,index=0,explain=''
  for(let k=0;k<pairs.length;k++){
   const [a,b,c]=pairs[k],r=this.score(a,b,bias/100,variety/100,c)
   // Gumbel sampling leaves a chance for unusual or uncertain candidates.
   const value=r.score-.085*Math.log(-Math.log(clamp(draw(),1e-9,.99999999)))
   if(value>best){
    best=value;index=k
    explain=r.interest>.52?'Similar to a favorite':this.recent.length&&r.penalty<.38&&variety>0?'Away from recent themes':r.same<.18?'Distant ingredients':r.fresh>.58?'Promising discovery history':'Exploring a new pairing'
   }
  }
  if(pairs.length===1)explain='Only eligible pair'
  return {index,explain,count:this.count,groups:this.clusters.length}
 }
}
let engine
function handle(data){
 const initial=!engine
 if(initial)engine=new Discovery()
 const {names,rows,ratings,offset}=data
 if(offset!==engine.count)throw Error('Stale training history')
 engine.insert(names)
 for(let i=0;i<rows.length;i+=3)engine.learn(rows[i],rows[i+1],rows[i+2],initial)
 engine.fit(initial,ratings)
 if(initial||names.length||rows.length||ratings.length!==engine.likes?.length)engine.cluster()
 return engine.rank({...data,draw:Math.random})
}
if(typeof self!=='undefined')self.onmessage=e=>{
 const token=e.data.token
 try{self.postMessage({token,...handle(e.data)})}
 catch(err){self.postMessage({token,error:String(err.message||err)})}
}
