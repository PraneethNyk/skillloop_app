import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {methods,prepare,parseRows,train,makeNet,pass,pack,unpack,initial,restoreNet,predict} from '../dist/training/trainer.js';
import {plan,presets} from '../dist/training/planner.js';
import {skills,sections,workouts,cards,byId} from '../dist/catalog.js';
import {restore,blank} from '../dist/progress.js';
const raw=readFileSync('dist/training/notes.jsonl','utf8');
const rows=parseRows(raw),set=prepare(rows);
test('each course has a unique section ID and older learners can recover progress',()=>{
 assert.equal(new Set(sections.map(s=>s.id)).size,sections.length);
 assert.equal(new Set(skills.map(s=>s.id)).size,skills.length);
 const legacy = cards.filter(c=>!skills.find(s=>s.id==='builder').sections.some(s=>s.id===byId.get(c.workout).section));
 assert.equal(legacy.length,2345);
 assert.equal(legacy.filter(c=>Number.isInteger(Number(c.id.split('/')[1]))).length,861);
 assert.equal(cards.filter(c=>c.kind==='lab').length,369);
 assert.equal(workouts.length,369);
 const p=blank();p.section='ops';p.done.push(byId.get('evals-graders').cards[0].id);
 assert.deepEqual(restore(p),p);
 assert.equal(sections.find(s=>s.id==='ops').skill,'ai');
 for(const name of ['training','finetune','systems','defence','infra']){
  const s=skills.find(a=>a.id===name);
  assert.ok(s.sections.length>=3);
  assert.ok(s.sections.at(-1).workouts.at(-1).cards.some(c=>c.kind==='lab'));
 }
});
test('reject invalid files, missing rights metadata, overlap and unrepresentable answers',()=>{
 const modify=(index,changes)=>rows.map((r,i)=>JSON.stringify(i===index?{...r,...changes}:r)).join('\n');
 for(const fields of [{text:rows[0].text},{source:rows[0].source},{group:rows[0].group},{license:'unknown'},{author:''},{prompt:rows[0].prompt},{id:rows[0].id},{split:'oops'}])assert.throws(()=>parseRows(modify(3,fields)));
 assert.throws(()=>parseRows('null'));
 assert.throws(()=>parseRows(''));
 assert.throws(()=>prepare(parseRows(modify(3,{answer:'unseenlabel'}))));
 assert.ok(!set.tokens.includes('teacher'));
 assert.equal(set.counts.sft.train,16);
 assert.equal(set.counts.sft.validation,4);
 assert.equal(set.counts.pretrain.train,183);
});
test('causality and response-only masking',()=>{
 const m=makeNet(12,'pretrain');
 const a=pass(m,{ids:[0,4,5,6],start:0});
 const b=pass(m,{ids:[0,4,8,7],start:0});
 assert.equal(a.predicted,b.predicted);
 const seq=[0,4,5,6,8];
 const first=pass(m,{ids:seq.slice(0,3),start:0});
 const full=pass(m,{ids:seq,start:0});
 const tail=pass(m,{ids:seq,start:2});
 assert.equal(tail.n,2);
 assert.ok(Math.abs(first.loss+tail.loss-full.loss)<1e-9);
});
test('finite-difference checks cover attention, embeddings, output and low-rank factors',()=>{
 const e={ids:[0,2,4,3,1],start:1},model=makeNet(6,'pretrain');
 const probe=(m,p,i)=>{
  const x=p.w[i],d=1e-5;
  p.w[i]=x+d;const pos=pass(m,e).loss;
  p.w[i]=x-d;const neg=pass(m,e).loss;
  p.w[i]=x;
  const estimate=(pos-neg)/(2*d);
  assert.ok(Math.abs(p.g[i]-estimate)<1e-6,[estimate,p.g[i]].join(' vs '));
 };
 pass(model,e,true);
 for(const p of model.params)for(const i of [0,3,22])probe(model,p,i);
 for(const mode of ['lora','qlora']){
  const m=makeNet(6,mode,initial(6),2);
  for(const l of Object.values(m.layers))if(l.B)l.B.w[0]=.15;
  pass(m,e,true);
  for(const p of m.params)probe(m,p,0);
 }
});
test('packed weights and exact endpoints on partial blocks',()=>{
 const x=[...Array(64).fill(0),-3,3,0],q=pack(x);
 assert.equal(q.codes.length,34);assert.equal(q.scales.length,2);
 assert.deepEqual([...unpack(q)],x);
});
test('train and reload all four variants, leaving the starting weights untouched',()=>{
 const results={};
 for(const mode of methods){
  const base=results.pretrain?.weights,original=JSON.stringify(base);
  const m=train(set,{mode,steps:80,base});
  results[mode]=m;
  assert.equal(JSON.stringify(base),original);
  assert.equal(m.curve.length,9);
  assert.ok(m.curve.at(-1).train<m.curve[0].train);
  assert.ok(m.curve.every(v=>Number.isFinite(v.validation)));
  const net=restoreNet(set,base,JSON.parse(JSON.stringify(m)));
  if(mode!=='pretrain')assert.deepEqual(m.prediction,rows.filter(r=>r.split==='validation').map(r=>predict(set,net,r.prompt).token));
 }
 assert.equal(results.pretrain.trainable,5408);
 assert.equal(results.lora.trainable,1380);
 assert.equal(results.qlora.trainable,results.lora.trainable);
 assert.equal(results.lora.curve[0].train,results.full.curve[0].train);
 assert.equal(Object.keys(results.qlora.packed).length,7);
 assert.equal(Object.keys(results.qlora.weights).length,0);
 assert.equal(results.qlora.adapters.head.scale,2);
 assert.throws(()=>train(set,{mode:'full'}));
 assert.throws(()=>train(set,{steps:0}));
});
test('planner counts independent replicas and global throughput exactly once',()=>{
 const r=plan([1000,20000,4,1024,2,8,100000]);
 assert.equal(r.perStep,65536);
 assert.equal(r.steps,305176);
 assert.equal(r.flops,1.2e20);
 assert.equal(r.ratio,20);
 assert.ok(Math.abs(r.hours-55.55555556)<1e-6);
 for(const p of presets)assert.ok(plan(p.slice(1)).hours>0);
 for(const val of [0,'',-2,.1,NaN])assert.throws(()=>plan([1000,20000,val,1024,2,8,100000]));
});
