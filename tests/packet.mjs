// Rebuild learner-facing text from the course. No answer implementations or grader inputs.
import {readFileSync} from 'node:fs';
import {skills} from '../dist/catalog.js';
const b=skills.find(s=>s.id==='builder');
const after=process.argv[2]==='revised';
for(const s of b.sections){
 console.log('#',s.name,'\n',s.intro,'\n');
 for(const w of s.workouts){
  console.log('##',w.title);
  const d=w.practicum;
  if(after)console.log(d.title,d.lesson,d.script,'Expected '+d.expected,d.challenge);
  for(const c of w.cards){
   if(!after&&c.diagnosis)continue;
   console.log([c.title,c.body,c.example,c.prompt,c.choices?.join(' OR '),c.why,c.task,c.contrast,c.hint,c.fieldwork?.example,c.fieldwork?.extension,c.cases&&JSON.stringify(c.cases),c.starter].filter(Boolean).join('\n')+'\n');
  }
 }
}
if(after)for(const file of ['BUILD_STEPS.md','bridge.py'])process.stdout.write(readFileSync(new URL('../dist/'+file,import.meta.url)));
