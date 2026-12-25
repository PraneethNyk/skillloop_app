import {fieldwork} from './fieldwork.js';
import {guides} from './lesson-data.js';
import {read,lab,write} from './courses/model.js';
import {pythonValue} from './grading.js';

export const stages=['Intro','Check','Explore','Code','Advanced','Research'];
export const descriptions=[
 'Build a mental model and see the concept in context.',
 'Make a prediction and check the reasoning behind the answer.',
 'Work through the mechanism and the input and output contract.',
 'Implement the idea in Python and test your solution.',
 'Change an input, inspect edge cases and reason about trade-offs.',
 'Test a hypothesis, document evidence and propose an extension.'
];
export const studyLabels=['Hypothesis','Method','Evidence','Next experiment'];
export const projectLabels=['Design','Implementation','Validation','Limitations'];
export const studyHints=[
 'What will change, in which direction, and why?',
 'Name a baseline, one variable, a control and a measure of success.',
 'Describe what you observed. Give a value or counterexample and explain what it means.',
 'Which alternative explanation remains? Propose a new test that could rule it out.'
];
export const projectHints=[
 'Define the user need, constraints and the design you chose.',
 'Provide an implementation, worked example or trace connecting at least two ideas from this section.',
 'Show results for a typical case and a difficult case. Compare with a baseline.',
 'Identify where your approach fails, how you would detect it and what you would change.'
];
export const call=(c,[args])=>c.name+'('+args.map(pythonValue).join(', ')+')';
export const worked=(c,pair)=>call(c,pair)+'\n→ '+pythonValue(pair[1]);
export const reference=c=>'def '+c.name+'('+c.args+'):\n'+c.solution;
function prediction(c) {
 const answers=c.cases.map(t=>pythonValue(t[1]));
 const choices=[...new Set([...answers,'None','A runtime error','No result'])].slice(0,3);
 return {kind:'check',prompt:'Which result follows from this rule?',example:c.prompt+'\n\n'+call(c,c.cases[0]),choices,why:c.hint+' The result is '+answers[0]+'.'};
}
export function expand(sections){
 for(const s of sections){
  const {intro,protocol,project,tasks}=guides[s.id];
  if(tasks.length!==s.workouts.length)throw Error('Missing lesson in '+s.id);
  Object.assign(s,{intro,project,protocol});
  s.workouts.forEach((w,i)=>{
   const t=tasks[i], orig=w.cards.slice();
   const originalLab=orig.find(c=>c.kind==='lab');
   if(!!originalLab===!!t.cases)throw Error('Lab mismatch '+w.id);
   const code=originalLab||lab(w.title,t.prompt,'x',t.cases,t.why,t.solution);
   const hasIntro=orig[0]?.kind==='read';
   const first=hasIntro?orig.shift():read(w.title,t.why);
   const workedSection=fieldwork[s.id];
   if(!workedSection?.extension)throw Error('Missing section example '+s.id);
   if(!hasIntro){
    first.body+='\n\n'+(originalLab?code.prompt:t.prompt);
    first.example=originalLab?'Input to trace\n'+call(code,code.cases[0]):orig[0].example.split('\n').slice(0,-1).join('\n');
   }
   const question=orig[0]?.kind==='check'?orig.shift():prediction(code);
   const extra=orig.filter(c=>c!==code);
   const next=[];
   function put(c,stage,key){
    if(!c.id){c.id=w.id+'/'+key;c.workout=w.id}
    c.stage=stage;next.push(c);
   }
   if(!i)first.lead=intro;
   if(hasIntro)first.goal=code.prompt;
   if(originalLab&&!hasIntro)first.body=t.why+'\n\n'+code.hint;
   put(first,0,'intro');
   put(question,1,'predict');
   // Keep long walkthroughs coherent. The grader's advanced checks use its lab result.
   const long=extra.length>1&&!originalLab;
   if(long)extra.forEach(c=>put(c,2));
   const mechanism=originalLab?(t.why+" "+code.hint):question.why+(!hasIntro?'':'\n\n'+t.why);
   const trace=read('Work through the example',mechanism,worked(code,code.cases[0]));
   trace.task=code.prompt;
   trace.contrast=worked(code,code.cases[1]);
   trace.secondInput=call(code,code.cases[1]);
   if(!i)trace.fieldwork=workedSection;
   put(trace,2,'walkthrough');
   put(code,3,'code');
   if(!long&&originalLab)extra.forEach(c=>put(c,4));
   const beyond=read('Beyond the example',t.advanced);
   beyond.experiment=code.id;
   put(beyond,4,'advanced');
   if(!long&&!originalLab)extra.forEach(c=>put(c,4));
   const study=write(t.research,protocol);
   study.study=true;study.fieldwork=workedSection;
   study.experiment=code.id;
   put(study,5,'research');
   if(i===s.workouts.length-1){
    const capstone=write(project,projectHints.join(' '));
    capstone.study=capstone.project=true;
    put(capstone,5,'project');
   }
   w.cards=next;
  });
 }
}
