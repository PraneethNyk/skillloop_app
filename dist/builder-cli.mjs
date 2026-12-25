// Run this file from the extracted project with Node 22 or newer.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {build,collect,ask,evaluate,openModel} from './build-engine.js';
const read=file=>JSON.parse(readFileSync(file,'utf8'));
const json=data=>JSON.stringify(data,null,2)+'\n';
const [command,path,...flags]=process.argv.slice(2);
const usage='Use train DIR [updates] [seed] [corpus.json], ask CHECKPOINT "request" [free] [off] or evaluate CHECKPOINT.';
function exportData(rows){
 const records=rows.filter(r=>r.split!=='test').map(r=>({
  id:r.id,group:r.group,work:'Arithmetic tools',author:r.source==='Learner · local'?'Local contributor':'SkillLoop contributors',
  edition:'1',part:'Example',source:'local/'+r.id,license:r.source==='Learner · local'?'Local use only':'MIT',
  split:r.split,text:r.text,prompt:r.prompt,answer:r.answer
 }));
 for(const op of ['add','multiply']){
  const id='observe-'+op;
  records.push({id,group:id,work:'Arithmetic tools',author:'SkillLoop contributors',edition:'1',part:'Observation',
   source:'local/'+id,license:'MIT',split:'train',text:'report result after '+op,prompt:'observed '+op+' result',answer:'report result'});
 }
 return records.map(r=>JSON.stringify(r)).join('\n')+'\n';
}
try{
 if(!path)throw Error(usage);
 if(command==='train'){
  const [steps='160',seed='27',file]=flags;
  const extra=file?read(file).filter(r=>r.source==='Learner · local').map(({query,op})=>({query,op})):[];
  const rows=collect(extra);
  const {models,...metrics}=build({seed:Number(seed),updates:Number(steps),extra});
  mkdirSync(path,{recursive:false});
  const store=(name,data)=>writeFileSync(join(path,name),data,{flag:'wx',mode:0o600});
  for(const [name,model] of Object.entries(models))store(name+'.json',json(model));
  store('report.json',json(metrics));
  store('corpus.json',json(rows));
  store('training.jsonl',exportData(rows));
  store('test.json',json(rows.filter(r=>r.split==='test').map(({query,op})=>({query,op}))));
  for(const [k,v] of Object.entries(metrics.scores))console.log(k,'greedy',v.free.passed,'ranked',v.rank.passed,'of',v.rank.total);
  console.log('Parameters',metrics.params,'training objective',metrics.reward);
 }else if(command==='ask'){
  const [query,decoder='rank',permission='on']=flags;
  if(!['rank','free'].includes(decoder)||!['on','off'].includes(permission))throw Error(usage);
  console.log(json(ask(openModel(read(path)),query,{decoding:decoder,tools:permission==='on'})));
 }else if(command==='evaluate'){
  const model=openModel(read(path));
  console.log(json({rank:evaluate(model,collect()),free:evaluate(model,collect(),'test','free')}));
 }else throw Error(usage);
}catch(e){console.error(e.message);process.exitCode=1}

