import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import vm from 'node:vm';
import {skills,sections,byId,workouts,cards,cardById,sources} from '../dist/catalog.js';
import {day,restore,blank,record,gate,gateQuiz,complete,count,pending,streak} from '../dist/progress.js';
test('all subjects contain reachable, referenced workouts with stable identifiers',()=>{
 assert.equal(skills.length,6);
 assert.equal(sections.length,21);
 assert.equal(workouts.length,251);
 assert.equal(byId.size,workouts.length);
 assert.equal(cardById.size,cards.length);
 assert.deepEqual(sections[0].workouts.map(w=>w.cards.length),[10,9,14,11,9,12,10]);
 assert.equal(byId.get('evals-graders').cards.length,11);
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
test('all eight checkpoints can be reached and cleared in order',()=>{
 const p=blank();
 for(const s of sections)for(const i of s.gates){
   const w=s.workouts[i];assert.equal(gate(w,p),i);
   const set=gateQuiz(s,i);
   assert.ok(set.length>=3,s.id);
   assert.ok(set.every(c=>c.kind==='check'&&s.workouts.indexOf(byId.get(c.workout))<i));
   p.gates.push(s.id+'/'+i);assert.equal(gate(w,p),undefined);
 }
 assert.equal(p.gates.length,8);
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
