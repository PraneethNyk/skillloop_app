// node run.mjs [notes.jsonl] [new output folder] [steps] [rank]
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {parseRows,prepare,train,methods,restoreNet,predict} from './trainer.js';
const [source='notes.jsonl',directory='run-'+Date.now(),updates='80',rank='4']=process.argv.slice(2);
const raw=readFileSync(source,'utf8'),rows=parseRows(raw),set=prepare(rows);
const results={};
mkdirSync(directory,{recursive:false,mode:0o700});
console.log('Training targets and validation targets',set.counts,'unknown validation tokens',set.oov);
for(const mode of methods){
 const m=train(set,{mode,base:results.pretrain?.weights,steps:+updates,rank:+rank});
 results[mode]=m;
 const p=join(directory,mode+'.json');
 writeFileSync(p,JSON.stringify({tokens:set.tokens,result:m}),{mode:0o600});
 const restored=restoreNet(set,results.pretrain.weights,JSON.parse(readFileSync(p,'utf8')).result);
 const last=m.curve.at(-1),best=m.curve.reduce((a,b)=>a.validation<b.validation?a:b);
 console.log(mode,{parameters:m.trainable,initialTrain:m.curve[0].train,initialValidation:m.curve[0].validation,trainLoss:last.train,validationLoss:last.validation,bestMeasuredStep:best.step});
 if(mode!=='pretrain')console.table(rows.filter(r=>r.split==='validation').map(r=>({id:r.id,firstPrediction:predict(set,restored,r.prompt).token,answer:r.answer})));
}
console.log('Keep the base with the adapters. Outputs are private by default.',directory);
