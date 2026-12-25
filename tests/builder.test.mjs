import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build,execute,ask,openModel,collect,request,objective,evaluate} from '../dist/build-engine.js';
import {sections,skills,byId,cardById} from '../dist/catalog.js';
import {restore,blank} from '../dist/progress.js';
import {readFileSync} from 'node:fs';

test('chapter navigation, saved progress, and new offline modules',()=>{
 const chapter=skills.find(s=>s.id==='builder');
 assert.equal(chapter.sections.length,6);
 const ws=chapter.sections.flatMap(s=>s.workouts);
 assert.equal(ws.length,30);
 const old=blank();old.done=[...cardById.keys()].filter(k=>!ws.some(w=>w.id===byId.get(k.split('/')[0])?.id));
 assert.equal(old.done.length,2345);
 assert.deepEqual(restore(old),old);
 for(const s of chapter.sections){
  old.section=s.id;old.recent[s.id]=s.workouts[0].id;
  assert.deepEqual(restore(old),old);
  assert.equal(sections.filter(a=>a.id===s.id).length,1);
 }
 const sw=readFileSync('dist/sw.js','utf8');
 for(const name of ['build-engine.js','build-lab.js','build-worker.js','builder.css','blueprint.js','SkillLoop-Builder.zip'])assert.ok(sw.includes(name));
});
test('slot-level splits, local additions and input bounds',()=>{
 const rows=collect();
 assert.deepEqual(['train','validation','test'].map(s=>rows.filter(r=>r.split===s).length),[24,6,12]);
 assert.equal(new Set(rows.map(r=>r.prompt)).size,rows.length);
 for(const row of rows)assert.throws(()=>collect([{op:row.op,query:row.query.replace(/\d+/g,'1')}]));
 assert.throws(()=>collect([{query:'add 8 and 4',op:'??'}]));
 assert.equal(collect([{query:'could you add 8 and 4',op:'add'}]).at(-1).split,'train');
 for(const input of ['hi','observed add 4 5','sum 1.5 and 2','add -2 to 4','100 times 5','add 1 2 3','x'.repeat(150)])assert.throws(()=>request(input));
});
test('host can refuse actions, prevent repeats and retain a zero result',()=>{
 const q='add 0 and 0';
 for(const [act,reason] of [['decline','Declined'],['report result','Invalid request'],['call unknown','Invalid request']]){
  const r=execute(q,()=>act);assert.equal(r.reason,reason);assert.equal(r.calls,0);
 }
 for(const opt of [{tools:false},{budget:0}]){
  const blocked=execute(q,()=> 'call add',opt);assert.equal(blocked.calls,0);assert.equal(blocked.answer,null);
 }
 const repeated=execute(q,()=> 'call add');assert.equal(repeated.reason,'Invalid follow-up');assert.equal(repeated.calls,1);
 const zero=execute(q,t=>t.startsWith('observed')?'report result':'call add');
 assert.equal(zero.answer,0);assert.equal(zero.calls,1);
});
test('reward gradient matches a central difference with a fixed reference',()=>{
 const x=[-1.1,2.3,0,-.7],reference=[.1,.6,.2,.1].map(Math.log);
 const loss=z=>objective(z.map(v=>v-Math.log(z.reduce((s,t)=>s+Math.exp(t),0))),reference,[1,0,0,0]);
 const {coeff}=loss(x);
 coeff.forEach((c,i)=>{
  const perturb=h=>loss(x.map((v,j)=>i===j?v+h:v)).value;
  assert.ok(Math.abs((perturb(1e-5)-perturb(-1e-5))/2e-5-c)<1e-7);
 });
});
test('scratch training, honest held-out scores, reward and replay',()=>{
 const out=build(),{models,scores,params,curves}=out;
 assert.equal(params,3328);assert.equal(models.final.tokens.length,40);
 assert.ok(!models.final.tokens.includes('multiplied'));
 for(const p of Object.values(curves))assert.ok(p.at(-1).train<p[0].train);
 assert.ok(out.reward[1]>out.reward[0]);
 assert.notDeepEqual(models.final.weights,models.sft.weights);
 const resumed=openModel(JSON.parse(JSON.stringify(models.final)));
 assert.equal(ask(resumed,'multiply 9 by 6').answer,54);
 assert.equal(ask(resumed,'add 8 and 3').answer,11);
 assert.equal(ask(resumed,'divide 6 by 3').reason,'Declined');
 assert.equal(ask(resumed,'add 8 and 3',{tools:false}).calls,0);
 for(const kind of ['rank','free']){
  const results=evaluate(resumed,collect(),'test',kind);
  assert.deepEqual(results,scores.final[kind]);
  assert.equal(results.total,12);
  assert.equal(results.passed,8);
 }
 assert.throws(()=>openModel({}));
 assert.throws(()=>openModel({...models.final,weights:{}}));
 assert.throws(()=>openModel({...models.final,tokens:models.final.tokens.slice(1)}));
 assert.throws(()=>build({updates:0}));
});
