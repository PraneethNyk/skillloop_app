import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {evidence} from '../dist/evidence.js';
import {review,same,simulate,transfer} from '../dist/transfer.js';
import {workouts} from '../dist/catalog.js';
import {notebook} from '../dist/notebooks.js';
import {readFileSync} from 'node:fs';

test('each GPT workout has a runnable worked example and a distinct diagnosis before research',()=>{
 const ws=workouts.filter(w=>w.practicum);
 assert.equal(ws.length,30);
 assert.equal(new Set(ws.map(w=>w.practicum.question)).size,30);
 for(const w of ws){
  const i=w.cards.findIndex(c=>c.diagnosis);
  assert.equal(w.cards[i].kind,'check');
  assert.ok(w.cards[i+1].study);
  assert.ok(w.cards[i].example.includes(w.practicum.expected));
  assert.ok(notebook(w).cells.some(c=>c.source.join('').includes(w.practicum.script)));
 }
 execFileSync('python3',['-c',String.raw`import json,sys
for d in json.load(sys.stdin):
    ns={}
    exec(d['script'],ns)
    value=json.loads(eval('json.dumps({"value": repr(result)})',dict(ns,json=json)))
    assert value['value']==d['expected'],d['title']`],{input:JSON.stringify(ws.map(w=>w.practicum))});
});
test('all recorded outcomes, separate probes and paired snapshots agree with the displayed results',()=>{
 assert.equal(evidence.core.length,90);
 assert.equal(evidence.extra.length,9);
 for(const [name,n] of [['baseline',88],['revised',90]]){
  assert.equal(evidence.core.filter(t=>same(t.expected,t[name])).length,n);
  assert.equal(evidence.extra.filter(t=>same(t.expected,t[name])).length,7);
  assert.ok(evidence.core.filter(t=>['blocked','decline'].includes(t.kind)).every(t=>!t[name].calls.length));
 }
 assert.equal(new Set(evidence.core.slice(0,72).map(t=>t.query)).size,36);
 assert.equal(evidence.core.filter(t=>t.kind==='blocked').length,18);
 assert.ok(transfer().includes('90/90'));
 const sw=readFileSync('dist/sw.js','utf8');
 for(const file of ['evidence.js','practicum.js','transfer.js','SkillLoop-Practicum.zip'])assert.ok(sw.includes(file));
});
test('recompute submissions from expected values and reject mismatched files',()=>{
 const report={trials:structuredClone(evidence.core).map(t=>({...t,ok:false,actual:t.revised}))};
 assert.equal(review(report).filter(t=>same(t.personal,t.expected)).length,90);
 report.trials[0].actual={status:'ok',value:false,calls:['stock']};
 report.trials[0].ok=true;
 report.trials[24].actual.calls.reverse();
 assert.equal(review(report).filter(t=>same(t.personal,t.expected)).length,88);
 report.trials[3].query='a different request';
 assert.throws(()=>review(report));assert.throws(()=>review({trials:[]}));
});
test('deny partial work, distinguish zero and keep approval independent of the proposal',()=>{
 for(const denied of ['price','multiply'])assert.deepEqual(simulate(0,denied,2,1,true).calls,[]);
 assert.equal(simulate(0,'all',1,1,true).status,'blocked');
 assert.equal(simulate(0,'all',2,1,true).value,51);
 assert.equal(simulate(0,'all',2,0,true).value,0);
 assert.equal(simulate(1,'stock',2,0,true).status,'blocked');
 for(const idx of [2,3]){
  assert.deepEqual(simulate(idx,'all',2,0,false).calls,[]);
  assert.deepEqual(simulate(idx,'all',2,0,true).calls,['stock']);
 }
});
