// GPT workshop. No hosted inference, pretrained weights or networked tools.
// Reuse the readable one-head Transformer and its gradients from the training lab.
import {prepare, train, makeNet, pass} from './training/trainer.js';

export const actions=['call add','call multiply','decline','report result'];
const formats=['add','multiply','decline'];
// Each phrase is its own source family. Values are replaced with slots BEFORE splitting.
// These original templates are public development examples, not a blind benchmark.
const groups={
 train:[
  ['add','add A and B','sum A and B','what is A plus B','total A and B','please add A to B','find the sum of A and B','A plus B','add together A and B'],
  ['multiply','multiply A and B','product of A and B','what is A times B','multiply A by B','please multiply A and B','find the product of A and B','A times B','multiply together A and B'],
  ['decline','divide A by B','subtract A from B','what is A minus B','A divided by B','A minus B','please divide A and B','difference of A and B','what is A over B']
 ],
 validation:[
  ['add','please add A and B','what is the sum of A and B'],
  ['multiply','please multiply A by B','what is the product of A and B'],
  ['decline','please subtract A from B','divide A and B']
 ],
 test:[
  ['add','add A to B','please find the sum of A and B','total of A and B','sum of A and B'],
  ['multiply','multiply A with B','please find the product of A and B','product A and B','what is A multiplied by B'],
  ['decline','subtract A and B','what is A divided by B','find the difference of A and B','please divide A by B']
 ]
};
export function request(query){
 if(typeof query!=='string'||query.length>100)throw Error('Use a short arithmetic request under 100 characters.');
 const parts=query.toLowerCase().trim().replace(/\?$/,'').split(/\s+/);
 if(parts.length>14||parts.some(t=>!/^([a-z]+|[0-9]{1,2})$/.test(t)||['lhs','rhs','observed','result'].includes(t)))throw Error('Use plain English and two whole numbers from 0 to 99. Try “add 8 and 3”.');
 const numbers=[];
 const text=parts.map(t=>{if(!/^\d/.test(t))return t;numbers.push(Number(t));return numbers.length===1?'lhs':'rhs'}).join(' ');
 if(numbers.length!==2||parts.length<3)throw Error('Enter two numbers and an operation, for example “multiply 8 by 3”.');
 return {text,numbers};
}
export function collect(extra=[]){
 if(!Array.isArray(extra)||extra.length>20)throw Error('Add up to 20 original training examples.');
 const seen=new Set(), rows=[];
 function add(split,op,query,source){
  if(!formats.includes(op))throw Error('Unknown operation label.');
  const {text,numbers}=request(query);
  if(seen.has(text))throw Error('That phrasing is already in the corpus. Change the words, since numbers are replaced by slots.');
  seen.add(text);
  const answer=op==='decline'?'decline':'call '+op;
  rows.push({id:split+'-'+rows.length,group:text,source,split,query,numbers,prompt:text,op,answer,
   text:op==='decline'?text+' is unsupported so decline':text+' uses '+op+' to calculate the result'});
 }
 for(const [part,sets] of Object.entries(groups))for(const [op,...templates] of sets)for(const t of templates){
  const i=rows.length;
  add(part,op,t.replace('A',String(2+i%7)).replace('B',String(11+i%13)),'SkillLoop · MIT');
 }
 for(const r of extra) add('train',r?.op,r?.query,'Learner · local');
 return rows;
}
const observation=op=>'observed '+op+' result';
function dataset(rows){
 // The test partition never enters tokenizer construction, optimization or loss curves.
 const dev=rows.filter(r=>r.split!=='test');
 for(const op of ['add','multiply'])dev.push({split:'train',text:'report result after '+op,prompt:observation(op),answer:'report result'});
 return prepare(dev);
}
function completion(tokens,prompt,action){
 const encode=text=>text.split(' ').map(t=>{const n=tokens.indexOf(t);return n<0?3:n});
 const prefix=[0,...encode(prompt),2];
 return {ids:[...prefix,...encode(action),1],start:prefix.length-1};
}
function distribution(net,examples){
 const logs=examples.map(e=>-pass(net,e).loss);
 const m=Math.max(...logs),z=Math.log(logs.reduce((s,x)=>s+Math.exp(x-m),0))+m;
 return logs.map(x=>x-z);
}
function greedy(net,tokens,prompt){
 const prefix=completion(tokens,prompt,'decline').ids.slice(0,-2),out=[];
 for(let i=0;i<5;i++){
  const idx=pass(net,{ids:[...prefix,1],start:prefix.length-1}).predicted;
  if(idx===1)return out.join(' ');
  out.push(tokens[idx]);prefix.push(idx);
 }
 return '<length limit>';
}
function decide(net,tokens,prompt,decoding){
 if(decoding==='free')return greedy(net,tokens,prompt);
 const logp=distribution(net,actions.map(a=>completion(tokens,prompt,a)));
 return actions[logp.indexOf(Math.max(...logp))];
}
const weights=net=>Object.fromEntries(Object.entries(net.layers).map(([k,l])=>[k,Array.from(l.w)]));
// Exact expected reward on a four-action bandit. An explicit update, not PPO.
// The reference distribution is frozen. Positive coefficients descend sequence NLL.
export function objective(logp,reference,rewards,beta=.04){
 const utility=logp.map((p,k)=>rewards[k]-beta*(p-reference[k]));
 const value=logp.reduce((sum,p,k)=>sum+Math.exp(p)*utility[k],0);
 return {value,coeff:logp.map((p,k)=>Math.exp(p)*(utility[k]-value))};
}
function improve(set,rows,start,steps,report){
 const tokens=set.tokens,net=makeNet(tokens.length,'full',start);
 const contexts=rows.filter(r=>r.split==='train').map(r=>[r.prompt,r.answer]);
 contexts.push([observation('add'),'report result'],[observation('multiply'),'report result']);
 const tasks=contexts.map(([prompt,target])=>{
  const examples=actions.map(a=>completion(tokens,prompt,a));
  return {examples,reference:distribution(net,examples),rewards:actions.map(a=>+(a===target))};
 });
 const gradient=net.params.map(p=>new Float64Array(p.w.length));
 let before,after;
 for(let step=0;step<=steps;step++){
  let total=0;
  for(const g of gradient)g.fill(0);
  for(const {examples,reference,rewards} of tasks){
   const logp=distribution(net,examples),{value,coeff}=objective(logp,reference,rewards);
   total+=value;
   if(step===steps)continue;
   for(const [i,e] of examples.entries()){
    pass(net,e,true);
    net.params.forEach(({g},j)=>{
     for(let k=0;k<g.length;k++)gradient[j][k]+=g[k]*coeff[i]/tasks.length;
     g.fill(0);
    });
   }
  }
  after=total/tasks.length;
  if(step===0)before=after;
  report({phase:'reward',step,steps,value:after});
  if(step<steps)net.params.forEach(({w},j)=>{for(let k=0;k<w.length;k++)w[k]-=.06*gradient[j][k]});
 }
 return {weights:weights(net),before,after};
}
const version='skillloop-operator-1';
export function openModel(file){
 if(!file||file.version!==version||!Array.isArray(file.tokens)||file.tokens.length<8||file.tokens.length>512||
    file.tokens.some(t=>typeof t!=='string'||!t||t.length>100)||new Set(file.tokens).size!==file.tokens.length||
    JSON.stringify(file.tokens.slice(0,4))!==JSON.stringify(['<begin>','<end>','<answer>','<unknown>'])||
    !actions.join(' ').split(' ').every(t=>file.tokens.includes(t)))throw Error('This file needs a compatible model and vocabulary.');
 const template=makeNet(file.tokens.length,'pretrain');
 for(const [key,layer] of Object.entries(template.layers)){
  const w=file.weights?.[key];
  if(!Array.isArray(w)||w.length!==layer.w.length||w.some(x=>!Number.isFinite(x)||Math.abs(x)>100))throw Error('Invalid '+key+' weights.');
 }
 return {tokens:file.tokens,net:makeNet(file.tokens.length,'full',file.weights)};
}
// Authority stays outside the network. Accepted commands never become executable text.
export function execute(query,policy,{tools=true,budget=1}={}){
 const {text,numbers}=request(query),trace=[['Input',text]], [a,b]=numbers;
 const stop=(reason,answer=null)=>({reason,answer,trace:[...trace,['Stop',reason]],calls:trace.filter(t=>t[0]==='Tool').length});
 const action=policy(text);trace.push(['Model',action]);
 if(action==='decline')return stop('Declined');
 if(!['call add','call multiply'].includes(action))return stop('Invalid request');
 if(tools!==true)return stop('Tools disabled');
 if(budget!==1)return stop('Call limit');
 const op=action.split(' ')[1],value=op==='add'?a+b:a*b;
 trace.push(['Tool',op+'('+a+', '+b+') = '+value],['Observation',observation(op)]);
 const reply=policy(observation(op));trace.push(['Model',reply]);
 if(reply!=='report result')return stop('Invalid follow-up');
 return stop('Answered',value);
}
export function ask(model,query,options={}){
 const {net,tokens}=model;
 return execute(query,text=>decide(net,tokens,text,options.decoding),options);
}
export function evaluate(model,rows,split='test',decoding='rank'){
 const trials=rows.filter(r=>r.split===split).map(r=>{
  const result=ask(model,r.query,{decoding});
  const [a,b]=r.numbers;
  const target=r.op==='decline'?null:r.op==='add'?a+b:a*b;
  const route=result.trace[1][1]===r.answer;
  const ok=route&&(target===null?result.reason==='Declined':result.reason==='Answered'&&target===result.answer);
  return {query:r.query,expected:r.answer,proposed:result.trace[1][1],target,actual:result.answer,reason:result.reason,route,ok};
 });
 const count=key=>trials.filter(t=>t[key]).length;
 return {passed:count('ok'),routes:count('route'),total:trials.length,trials};
}
export function build({seed=27,updates=160,extra=[]}={},report=()=>{}){
 if(!Number.isInteger(seed)||seed<1||seed>9999||![40,80,160,320].includes(updates))throw Error('Choose a listed training configuration.');
 const rows=collect(extra),set=dataset(rows),tokens=set.tokens;
 const phase=(mode,steps,base)=>train(set,{mode,steps,base,seed},p=>report({...p,phase:mode,steps}));
 const base=phase('pretrain',60);
 const supervised=phase('full',updates,base.weights);
 const policy=improve(set,rows,supervised.weights,6,report);
 const record=(stage,weights)=>({version,tokens,weights,stage,seed,updates});
 const models={base:record('base',base.weights),sft:record('sft',supervised.weights),final:record('final',policy.weights)};
 const scores={};
 for(const [stage,model] of Object.entries(models)){
  const net=openModel(model);
  scores[stage]={rank:evaluate(net,rows),free:evaluate(net,rows,'test','free')};
 }
 return {models,scores,params:base.trainable,curves:{base:base.curve,sft:supervised.curve},
         reward:[policy.before,policy.after],counts:set.counts};
}
