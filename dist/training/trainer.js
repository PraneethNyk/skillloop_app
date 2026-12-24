// Small causal decoder for learning. All optimisation and scoring happen locally.
// Rows are [sequence, features]. Matrix weights use [input, output] order.
const f=n=>new Float64Array(n);
const rng=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const PRE='pretrain', D=16,H=32,T=32;
export const methods=['pretrain','full','lora','qlora'];
export const methodsText={pretrain:'Pre-training',full:'Full',lora:'LoRA',qlora:'QLoRA'};
const normalize=s=>s.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
export function parseRows(raw){
 if(typeof raw!=='string'||raw.length>1000000)throw Error('Use a UTF-8 JSONL file up to 1 MB.');
 const lines=raw.trim().split(/\r?\n/);
 if(lines.length>400)throw Error('Use at most 400 short passages on a phone. For more data use the Python project.');
 const ids=new Set(),groups=new Map(),seen=new Set(),questions=new Set(),sources=new Map();
 const rows=lines.map((line,i)=>{
  const problem=why=>{throw Error('Row '+(i+1)+' — '+why)};
  let r;
  try{r=JSON.parse(line)}catch{problem('expected one JSON object per line.')}
  for(const k of ['id','group','work','author','edition','part','source','license','split','text','prompt','answer']){
   if(typeof r?.[k]!=='string'||!r[k].trim())problem('missing '+k+'.');
   r[k]=r[k].normalize('NFC').trim();
  }
  if(!['train','validation'].includes(r.split))problem('split must be train or validation.');
  if(/^(unknown|none|pending|unverified|n\/a|\?)$/i.test(r.license))problem('verify training rights before import.');
  if(ids.has(normalize(r.id)))problem('duplicate id.');
  ids.add(normalize(r.id));
  for(const [k,set] of [['group',groups],['source',sources]]){
   const key=normalize(r[k]);
   if(set.has(key)&&set.get(key)!==r.split)problem('keep the same '+k+' in one split.');
   set.set(key,r.split);
  }
  for(const [k,set] of [['text',seen],['prompt',questions]]){
   if(set.has(normalize(r[k])))problem('repeated '+k+'.');
   set.add(normalize(r[k]));
  }
  return r;
 });
 if(rows.filter(r=>r.split==='train').length<2||!rows.some(r=>r.split==='validation'))throw Error('Provide at least two training rows and one separate validation row.');
 return rows;
}
const words=s=>normalize(s).match(/[\p{L}\p{M}\p{N}]+|[^\s]/gu)||[];
export function prepare(rows){
 const vocab=new Map([['<begin>',0],['<end>',1],['<answer>',2],['<unknown>',3]]);
 for(const r of rows)if(r.split==='train')for(const key of ['text','prompt','answer'])for(const word of words(r[key]))if(!vocab.has(word))vocab.set(word,vocab.size);
 if(vocab.size>512)throw Error('Use up to 512 different training tokens in the phone lab. Try a smaller sample or use the Python project.');
 const encode=s=>words(s).map(w=>vocab.get(w)??3);
 const data={pretrain:{train:[],validation:[]},sft:{train:[],validation:[]}};
 for(const r of rows){
  const text=[0,...encode(r.text),1];
  for(let i=0;i<text.length-1;i+=T)data.pretrain[r.split].push({ids:text.slice(i,i+T+1),start:0});
  const prompt=[0,...encode(r.prompt),2],answer=encode(r.answer);
  if(prompt.length+answer.length>T)throw Error('Shorten the question and answer in '+r.id+' to 30 tokens total.');
  if(answer.includes(3))throw Error('The answer for '+r.id+' includes words outside the training vocabulary. Use known labels for this tiny model.');
  data.sft[r.split].push({ids:[...prompt,...answer,1],start:prompt.length-1});
 }
 const counts={};
 for(const [name,split] of Object.entries(data)){
  counts[name]={};
  for(const [k,examples] of Object.entries(split))counts[name][k]=examples.reduce((n,e)=>n+e.ids.length-1-e.start,0);
 }
 const held=data.pretrain.validation.flatMap(e=>e.ids.slice(1));
 return {tokens:[...vocab.keys()],data,counts,oov:held.filter(x=>x===3).length};
}
// NF4 code points, normalized in groups of 64. Two 4-bit indices per byte.
// Scale factors remain in floating point. No paged optimizer or double quantization.
const nf=[-1,-.6961928,-.52507305,-.39491749,-.28444138,-.18477343,-.09105004,0,.07958030,.16093020,.24611230,.33791524,.44070983,.562617,.72295684,1];
export function pack(x){
 const scales=[],codes=new Uint8Array(Math.ceil(x.length/2));
 for(let i=0;i<x.length;i+=64){
  const scale=Math.max(...Array.from(x.slice(i,i+64),Math.abs))||1;
  scales.push(scale);
  for(let j=i;j<Math.min(x.length,i+64);j++){
   const u=x[j]/scale;
   let k=0;
   while(k<15&&u>(nf[k]+nf[k+1])/2)k++;
   codes[j>>1]|=k<<(4*(j%2));
  }
 }
 return {n:x.length,scales,codes:Array.from(codes)};
}
export function unpack(q){
 return Float64Array.from({length:q.n},(_,i)=>nf[(q.codes[i>>1]>>(4*(i%2)))&15]*q.scales[i>>6]);
}
function shape(n){return {embed:[n,D],q:[D,D],k:[D,D],v:[D,D],o:[D,D],up:[D,H],down:[H,D],head:[D,n]}}
export function initial(n,seed=27){
 const rand=rng(seed),weights={};
 for(const [key,[a,b]] of Object.entries(shape(n))){
  const scale=key==='embed'?.6:Math.sqrt(6/(a+b));
  weights[key]=Float64Array.from({length:a*b},()=>scale*(2*rand()-1));
 }
 return weights;
}
function param(w){return {w,g:f(w.length),m:f(w.length),v:f(w.length)}}
export function makeNet(vocab,mode,base,rank=4,seed=27){
 if(!methods.includes(mode)||![2,4,8].includes(rank))throw Error('Unknown training configuration.');
 if(mode!==PRE&&!base)throw Error('Run pre-training first.');
 const weights=base||initial(vocab,seed),params=[],layers={},rand=rng(seed);
 const adapter=mode==='lora'||mode==='qlora';
 for(const [key,[a,b]] of Object.entries(shape(vocab))){
  const layer=layers[key]={a,b,w:Float64Array.from(weights[key])};
  if(layer.w.length!==a*b)throw Error('Incompatible base checkpoint.');
  if(!adapter){const p=param(layer.w);params.push(p);layer.grad=p.g}
  else if(key!=='embed'){
   if(mode==='qlora'){layer.q=pack(layer.w);layer.w=unpack(layer.q)}
   layer.A=param(Float64Array.from({length:a*rank},()=> (rand()-.5)*2/Math.sqrt(a)));
   layer.B=param(f(rank*b));layer.rank=rank;layer.scale=2; // alpha = 2r
   params.push(layer.A,layer.B);
  }
 }
 return {layers,params,trainable:params.reduce((n,p)=>n+p.w.length,0),vocab,mode,rank};
}
function project(x,a,b,w){
 const n=x.length/a,y=f(n*b);
 for(let i=0;i<n;i++)for(let j=0;j<a;j++){
  const t=x[i*a+j];
  for(let k=0;k<b;k++)y[i*b+k]+=t*w[j*b+k];
 }
 return y;
}
function derivative(x,dy,a,b,w,g,scale=1){
 const dx=f(x.length);
 for(let i=0;i<x.length/a;i++)for(let j=0;j<a;j++){
  const t=x[i*a+j];
  let sum=0;
  for(let k=0;k<b;k++){
   const d=dy[i*b+k]*scale;
   sum+=w[j*b+k]*d;
   if(g)g[j*b+k]+=t*d;
  }
  dx[i*a+j]=sum;
 }
 return dx;
}
function add(x,y,s=1){for(let i=0;i<x.length;i++)x[i]+=s*y[i];return x}
function linear(x,l){
 const {a,b,w,A,B,rank,scale}=l;
 const y=project(x,a,b,w),mid=A&&project(x,a,rank,A.w);
 if(A)add(y,project(mid,rank,b,B.w),scale);
 return {y,back(dy){
  const dx=derivative(x,dy,a,b,w,l.grad);
  if(A){
   const dm=derivative(mid,dy,rank,b,B.w,B.g,scale);
   add(dx,derivative(x,dm,a,rank,A.w,A.g));
  }
  return dx;
 }};
}
function probabilities(z,i,n){
 let max=-Infinity,s=0;
 for(let j=i;j<i+n;j++)max=Math.max(max,z[j]);
 for(let j=i;j<i+n;j++){z[j]=Math.exp(z[j]-max);s+=z[j]}
 for(let j=i;j<i+n;j++)z[j]/=s;
}
function attention(Q,K,V,N){
 const a=f(N*N),y=f(N*D),factor=1/Math.sqrt(D);
 for(let i=0;i<N;i++){
  for(let j=0;j<=i;j++)for(let k=0;k<D;k++)a[i*N+j]+=Q[i*D+k]*K[j*D+k]*factor;
  probabilities(a,i*N,i+1);
  for(let j=0;j<=i;j++)for(let k=0;k<D;k++)y[i*D+k]+=a[i*N+j]*V[j*D+k];
 }
 return {y,back(dy){
  const dq=f(Q.length),dk=f(K.length),dv=f(V.length),da=f(N);
  for(let i=0;i<N;i++){
   let dot=0;
   for(let j=0;j<=i;j++){
    da[j]=0;
    for(let k=0;k<D;k++){
     dv[j*D+k]+=a[i*N+j]*dy[i*D+k];
     da[j]+=dy[i*D+k]*V[j*D+k];
    }
    dot+=a[i*N+j]*da[j];
   }
   for(let j=0;j<=i;j++){
    const d=(da[j]-dot)*a[i*N+j]*factor;
    for(let k=0;k<D;k++){
     dq[i*D+k]+=d*K[j*D+k];
     dk[j*D+k]+=d*Q[i*D+k];
    }
   }
  }
  return [dq,dk,dv];
 }};
}
// Predict token i+1 from positions <= i. For SFT only the answer and EOS contribute.
export function pass(net,{ids,start},back=false){
 const {layers:l,vocab}=net,N=ids.length-1,X=f(N*D);
 for(let i=0;i<N;i++)for(let k=0;k<D;k++){
  const theta=i/Math.pow(1000,2*Math.floor(k/2)/D);
  X[i*D+k]=l.embed.w[ids[i]*D+k]+.2*(k%2?Math.cos(theta):Math.sin(theta));
 }
 const Q=linear(X,l.q),K=linear(X,l.k),V=linear(X,l.v);
 const ctx=attention(Q.y,K.y,V.y,N),out=linear(ctx.y,l.o);
 const x1=add(out.y,X),up=linear(x1,l.up),t=up.y.map(Math.tanh);
 const down=linear(t,l.down),x2=add(down.y,x1);
 const head=linear(x2,l.head),p=head.y;
 let loss=0,hits=0,predicted=-1;
 for(let i=0;i<N;i++){
  const off=i*vocab;
  if(i<start){p.fill(0,off,off+vocab);continue}
  probabilities(p,off,vocab);
  let best=0;
  for(let j=1;j<vocab;j++)if(p[off+j]>p[off+best])best=j;
  if(i===start)predicted=best;
  const target=ids[i+1];hits+=Number(target===best);
  loss-=Math.log(Math.max(1e-300,p[off+target]));
  p[off+target]--;
 }
 if(back){
  const d2=head.back(p),dt=down.back(d2);
  for(let i=0;i<t.length;i++)dt[i]*=1-t[i]*t[i];
  const d1=add(up.back(dt),d2);
  const [dq,dk,dv]=ctx.back(out.back(d1)),dx=add(add(add(Q.back(dq),K.back(dk)),V.back(dv)),d1);
  if(l.embed.grad)for(let i=0;i<N;i++)for(let k=0;k<D;k++)l.embed.grad[ids[i]*D+k]+=dx[i*D+k];
 }
 return {loss,n:N-start,hits,predicted};
}
function optimize(params,step,nt,lr){
 let norm2=0;
 for(const p of params)for(const g of p.g)norm2+=g*g;
 const divisor=Math.max(nt,Math.sqrt(norm2));
 const mcor=1-Math.pow(.9,step),vcor=1-Math.pow(.999,step);
 for(const {w,g,m,v} of params)for(let i=0;i<w.length;i++){
  const grad=g[i]/divisor;g[i]=0;
  m[i]=.9*m[i]+.1*grad;v[i]=.999*v[i]+.001*grad*grad;
  w[i]-=lr*(m[i]/mcor)/(Math.sqrt(v[i]/vcor)+1e-8);
 }
}
function measure(net,examples){
 let loss=0,n=0,hits=0;
 const predictions=[];
 for(const e of examples){
  const p=pass(net,e);loss+=p.loss;n+=p.n;hits+=p.hits;
  predictions.push(p.predicted);
 }
 if(!Number.isFinite(loss))throw Error('Training diverged. Check the data and restart.');
 return {loss:loss/n,accuracy:hits/n,predictions};
}
export function train(set,{mode=PRE,base,rank=4,steps=80,seed=27}={},progress=()=>{}){
 if(!Number.isInteger(steps)||steps<1||steps>1500)throw Error('Choose between 1 and 1500 updates.');
 const net=makeNet(set.tokens.length,mode,base,rank,seed),r=rng(seed+3);
 const {train,validation}=set.data[mode===PRE?'pretrain':'sft'];
 const curve=[],batch=4;
 for(let step=0;step<=steps;step++){
  if(step){
   let total=0;
   for(let i=0;i<batch;i++)total+=pass(net,train[Math.floor(r()*train.length)],true).n;
   optimize(net.params,step,total,mode===PRE?.007:mode==='full'?.005:.009);
  }
  if(step%Math.ceil(steps/8)===0||step===steps){
   const a=measure(net,train),b=measure(net,validation);
   const point={step,train:a.loss,validation:b.loss,accuracy:b.accuracy};
   curve.push(point);progress(point);
  }
 }
 const weights={},adapters={},packed={};
 for(const [key,l] of Object.entries(net.layers)){
  if(l.grad)weights[key]=Array.from(l.w);
  if(l.A)adapters[key]={a:Array.from(l.A.w),b:Array.from(l.B.w),scale:l.scale};
  if(l.q)packed[key]=l.q;
 }
 const prediction=measure(net,validation).predictions.map(i=>set.tokens[i]);
 return {mode,steps,seed,rank,curve,trainable:net.trainable,weights,adapters,packed,prediction};
}
export function restoreNet(set,base,result){
 const net=makeNet(set.tokens.length,result.mode,Object.keys(result.weights).length?result.weights:base,result.rank,result.seed);
 for(const [key,a] of Object.entries(result.adapters)){
  const layer=net.layers[key];
  if(result.packed[key])layer.w=unpack(result.packed[key]);
  layer.A.w.set(a.a);layer.B.w.set(a.b);layer.scale=a.scale;
 }
 return net;
}
export function predict(set,net,prompt){
 const tokens=words(prompt);
 const ids=[0,...tokens.map(t=>{const i=set.tokens.indexOf(t);return i<0?3:i}),2,1];
 if(ids.length>T+1||tokens.length===0)throw Error('Ask a short question of 1 to 30 tokens.');
 return {token:set.tokens[pass(net,{ids,start:ids.length-2}).predicted],unknown:ids.filter(x=>x===3).length};
}

