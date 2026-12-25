import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {skills,sections,byId,workouts,cards,cardById,sources} from '../dist/catalog.js';
import {day,restore,blank,record,gate,gateQuiz,complete,count,pending,streak} from '../dist/progress.js';
test('all subjects contain reachable, referenced workouts with stable identifiers',()=>{
 assert.equal(skills.length,12);
 assert.equal(sections.length,44);
 assert.equal(workouts.length,369);
 assert.equal(byId.size,workouts.length);
 assert.equal(cardById.size,cards.length);
 assert.deepEqual(sections[0].workouts.map(w=>w.cards.filter(c=>/\/[0-9]+$/.test(c.id)).length),[10,9,14,11,9,12,10]);
 assert.equal(byId.get('evals-graders').cards.filter(c=>Number.isInteger(Number(c.id.split('/')[1]))).length,11);
 for(const s of sections){
  assert.ok(s.refs.length&&s.workouts.length,s.id);
  for(const ref of s.refs)assert.ok(sources[ref]?.[1],ref);
  for(const w of s.workouts){
   assert.ok(w.cards.length>0&&w.cards.some(c=>c.kind!=='read'),w.id);
   for(const c of w.cards){
    assert.ok(['check','read','write','lab'].includes(c.kind));
    if(c.kind==='check'){
     assert.ok(c.prompt&&c.why&&c.example,c.id);
     assert.ok(c.choices.every(v=>v.trim().length),c.id);
     assert.equal(new Set(c.choices).size,3,c.id);
    }
    if(c.kind==='read')assert.ok(c.title&&c.body,c.id);
    if(c.kind==='write')assert.ok(c.prompt&&c.why,c.id);
    if(c.kind==='lab')assert.ok(c.cases.length>=3&&c.solution&&c.starter,c.id);
   }
  }
 }
});
test('a mistake is immediately reviewable and does not count as completion',()=>{
 const p=blank(),w=workouts[0],c=w.cards[1];
 record(p,c,false,'workout',10);assert.equal(count(w,p),0);assert.deepEqual(pending(p,11),[c.id]);
 record(p,c,true,'workout',20);assert.equal(count(w,p),1);assert.equal(pending(p,21).length,0);
 assert.deepEqual(pending(p,20+86400000),[c.id]);
 record(p,c,true,'practice',30);assert.equal(p.review[c.id].level,2);
 assert.equal(p.review[c.id].due,30+3*86400000);
 record(p,c,false,'practice',40);assert.equal(p.review[c.id].level,0);
 record(p,w.cards[3],true,'practice',50);assert.equal(count(w,p),1);
 for(const c of w.cards)record(p,c,true,'workout');
 assert.ok(complete(w,p));assert.equal(count(w,p),w.cards.length);
});
test('all checkpoints can be reached and cleared in order',()=>{
 const p=blank();
 for(const s of sections)for(const i of s.gates){
   const w=s.workouts[i];assert.equal(gate(w,p),i);
   const set=gateQuiz(s,i);
   assert.ok(set.length>=3,s.id);
   assert.ok(set.every(c=>c.kind==='check'&&s.workouts.indexOf(byId.get(c.workout))<i));
   p.gates.push(s.id+'/'+i);assert.equal(gate(w,p),undefined);
 }
 assert.equal(p.gates.length,31);
 assert.ok(workouts.every(w=>!gate(w,p)));
});
test('progress and notes survive backup, unknown cards are ignored',()=>{
 const p=blank(),c=cards[1];record(p,c,true,'workout',100);p.drafts[c.id]='text';p.notes[c.id]='My idea';p.saved.push(c.id);p.recent.llm=workouts[0].id;
 const x=JSON.parse(JSON.stringify(p));x.saved.push('missing');x.review.unknown={due:99};
 assert.deepEqual(restore(x),p);
 assert.throws(()=>restore({schema:8}));
 assert.throws(()=>restore({}));
});
test('day boundaries use local dates and support leap years',()=>{
 assert.equal(day(-1,new Date(2024,2,1,1)),'2024-02-29');
 assert.equal(day(1,new Date(2026,11,31)),'2027-01-01');
 const p=blank();p.activity[day(-1)]=3;p.activity[day(-2)]=2;
 assert.equal(streak(p),2);p.activity[day()]=1;assert.equal(streak(p),3);
});
test('PWA icons, cache and relative subpath deployment',()=>{
 const base=new URL('https://example.com/skillloop/sw.js');
 const shell=readFileSync('dist/sw.js','utf8');
 const {CORE,PYFILES}=vm.runInNewContext(shell+';({CORE,PYFILES})',{URL,self:{location:base,addEventListener(){}}});
 for(const name of [...CORE,...PYFILES]){
  assert.ok(existsSync('dist/'+name),name);
  assert.ok(new URL(name,base).pathname.startsWith('/skillloop/'));
 }
 const manifest=JSON.parse(readFileSync('dist/manifest.webmanifest'));
 assert.equal(manifest.display,'standalone');
 for(const item of manifest.icons){
   const png=readFileSync('dist/'+item.src);
   assert.equal(item.sizes,png.readUInt32BE(16)+'x'+png.readUInt32BE(20));
 }
});

import {fieldwork} from '../dist/fieldwork.js';
import {notebook} from '../dist/notebooks.js';
import {experimentFor} from '../dist/grading.js';
import {reviewReady} from '../dist/progress.js';
test('every topic has a teaching card, question, worked case, Python lab, deeper application and investigation',()=>{
 const studies=new Set(),questions=new Set();
 assert.equal(cards.length,2561);
 for(const s of sections){
  assert.ok(s.intro&&s.protocol&&s.project&&fieldwork[s.id]?.extension,s.id);
  assert.ok(s.workouts[0].cards[0].lead);
  assert.equal(s.workouts.flatMap(w=>w.cards).filter(c=>c.project).length,1);
  assert.ok(s.workouts.at(-1).cards.at(-1).project);
  for(const w of s.workouts){
   const path=w.cards.map(c=>c.stage);
   assert.deepEqual([...new Set(path)],[0,1,2,3,4,5],w.id);
   assert.deepEqual(path,path.slice().sort(),w.id);
   assert.equal(w.cards[0].kind,'read');
   assert.equal(w.cards[1].kind,'check');
   assert.equal(w.cards.filter(c=>c.kind==='lab').length,1);
   const lab=w.cards.find(c=>c.kind==='lab');
   assert.equal(lab.stage,3);
   assert.ok(w.cards.some(c=>c.stage===2&&c.task&&c.example&&c.contrast));
   assert.ok(w.cards.some(c=>c.stage===4&&c.experiment===lab.id&&c.body));
   const research=w.cards.find(c=>c.study&&!c.project);
   assert.ok(research?.fieldwork?.example&&research.prompt.endsWith('?'),w.id);
   assert.equal(research.experiment,lab.id);
   studies.add(research.prompt);questions.add(lab.prompt);
   const nb=notebook(w);
   assert.equal(nb.nbformat,4);
   assert.equal(nb.cells[1].source.join(''),lab.starter);
   assert.ok(nb.cells.every(c=>Array.isArray(c.source)));
   for(const [args] of lab.cases)assert.doesNotThrow(()=>experimentFor(lab,JSON.stringify(args)));
   assert.throws(()=>experimentFor(lab,'{}'));
   assert.throws(()=>experimentFor(lab,'not JSON'));
  }
 }
 assert.equal(studies.size,369);
 assert.equal(questions.size,369);
});
test('legacy numeric IDs stay contiguous and retain state as new steps are introduced',()=>{
 const old=blank();delete old.journal;
 for(const w of workouts){
  if(sections.find(s=>s.id===w.section).skill==='builder')continue;
  const ids=w.cards.filter(c=>/\/\d+$/.test(c.id)).map(c=>c.id);
  for(let i=0;i<ids.length;i++)assert.ok(ids.includes(w.id+'/'+i));
  old.done.push(...ids);
 }
 old.saved=[old.done[0],old.done.at(-1)];old.notes[old.saved[0]]='my note';
 const p=restore(old);
 assert.equal(p.done.length,861);assert.deepEqual(p.notes,old.notes);assert.deepEqual(p.saved,old.saved);
 assert.ok(workouts.every(w=>!complete(w,p)));
});
test('research notes and evidence round trip and stay outside of timed reviews',()=>{
 const p=blank(),study=cards.find(c=>c.study),entry=p.journal[study.id]={a0:'claim',a1:'method',a2:'evidence',a3:' '};
 assert.ok(!reviewReady(entry));
 entry.a3='future work';entry.observed='observed output';entry.input='[[1,3]]';entry.signed=true;
 assert.ok(reviewReady(entry));
 record(p,study,true,'workout');
 assert.ok(!p.review[study.id]);
 const backup=JSON.parse(JSON.stringify(p));backup.journal.missing={a1:'bogus'};
 assert.deepEqual(restore(backup),p);
});
