import {collect,ask,openModel,evaluate} from './build-engine.js';
import {icon as I} from './icons.js';
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const labels={base:'Base',sft:'Supervised',final:'Reward',loaded:'Imported'};
const phases={pretrain:'Pre-training',full:'Supervised tuning',reward:'Reward optimization'};
const stages=['Data','Train','Harness','Evaluate'];
let step=0,extra=[],updates=160,seed=27,run,worker,catchup,point,note='',error='',trace,stage='final',mode='rank',tools=true,query='add 8 and 3',draft='',target='add';
const fmt=x=>x.toFixed(3);
const button=(id,label,cls='subtle',disabled=false)=>`<button class="${cls}" data-b="${h(id)}" type="button" ${disabled?'disabled':''}>${label}</button>`;
const options=(obj,value)=>Object.entries(obj).map(([k,v])=>`<option value="${h(k)}" ${k===String(value)?'selected':''}>${h(v)}</option>`).join('');
const go=(n,t,style='primary')=>button('step'+n,t,style);
const badge=(n,t)=>`<div><b>${n}</b><small>${t}</small></div>`;
const select=(id,title,opts,value)=>`<label>${title}<select id="gb-${id}">${options(opts,value)}</select></label>`;
const chosen=()=>run.models[stage];
const chooseModel=()=>select('stage','Checkpoint',Object.fromEntries(Object.keys(run.models).map(k=>[k,labels[k]])),stage);
const chooseMode=()=>select('mode','Decoding',{rank:'Rank actions',free:'Greedy'},mode);
const input=(id,label,value,hint='')=>`<label>${label}<input id="gb-${id}" type="text" autocomplete="off" maxlength="100" value="${h(value)}" placeholder="${h(hint)}" /></label>`;
const heading=(over,title,body)=>`<div class="gb-heading"><div class="eyebrow">${over}</div><h2>${title}</h2><p>${body}</p></div>`;
const kit='<a class="gb-kit" href="./SkillLoop-Builder.zip" download>'+I('download',18)+'Project ZIP</a>';
const importer='<input type="file" id="gb-file" accept=".json,application/json" hidden>'+button('import',I('download',17)+'Load model','subtle');
export function builderLab(section){
 return `<main class="wrap gb"><div class="gb-titles"><button class="gb-back" data-do="section" data-id="${h(section)}">${I('back',16)} Back to chapter</button>${kit}</div>
 <h1>Model workshop</h1>
 <p>Train a tiny GPT from scratch, then give it two calculator tools. All computation stays in this tab.</p>
 <div id="gb-panel"></div></main>`;
}
function dataView(){
 const rows=collect(extra);
 return heading('Corpus','Start with original requests','The model learns when to add, multiply or decline. We replace numbers with slots before checking for duplicate wording. The host keeps the numbers for the calculator.')+
 `<div class="gb-stats">${badge(24+extra.length,'Training')}${badge(6,'Validation')}${badge(12,'Test')}</div>
 <div class="gb-sample"><span>Original request</span><strong>multiply 9 by 6</strong><span>Model input</span><code>multiply lhs by rhs</code><span>Target response</span><code>call multiply</code></div>
 <p>We add two training examples to teach the model how to report tool results. The vocabulary comes from the training split alone.</p>
 <div class="gb-row">${go(1,'Set up training')}${importer}</div>
 <details class="gb-details" ${draft||extra.length?'open':''}><summary>Add training examples · ${extra.length}/20</summary>
 <p>Write an original request with two whole numbers from 0 to 99. Use plain English. Keep private data out of the corpus. Adding or removing an example clears the current run.</p>
 ${input('draft','New phrasing',draft,'could you add 7 and 9')}
 <div class="gb-pair">${select('target','Correct action',{add:'Add',multiply:'Multiply',decline:'Decline'},target)}${button('add','Add example','subtle',!!worker||extra.length>=20)}</div>
 ${extra.map((r,i)=>`<div class="gb-extra"><div>${h(r.query)} <small>${h(r.op)}</small></div>${button('remove'+i,'Remove','gb-link',!!worker)}</div>`).join('')}
 </details>
 <details class="gb-details"><summary>Inspect corpus and sources</summary><p>Built-in examples are original and MIT licensed. Added examples stay in this tab. Test phrasings are public diagnostics. Set aside fresh cases before making a performance claim.</p>
 ${['train','validation','test'].map(k=>'<h3>'+h(k)+'</h3>'+rows.filter(r=>r.split===k).map(r=>'<div class="gb-case"><span>'+h(r.query)+'<small>'+h(r.source)+'</small></span><code>'+h(r.answer)+'</code></div>').join('')).join('')}
 ${button('rows','Save corpus JSON')}</details>`;
}
function curve(points,title){
 const last=points.at(-1),first=points[0],max=Math.max(...points.flatMap(p=>[p.train,p.validation]))*1.05||1;
 const line=(key,color)=>`<polyline fill="none" stroke="${color}" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round" points="${points.map(p=>(6+324*p.step/last.step)+','+(106-100*p[key]/max)).join(' ')}"/>`;
 return `<figure><figcaption>${title} · ${last.step} updates</figcaption>
 <svg role="img" aria-label="${title} training loss from ${fmt(first.train)} to ${fmt(last.train)}, validation loss from ${fmt(first.validation)} to ${fmt(last.validation)}" viewBox="0 0 336 112"><path d="M5 6H331M5 56H331M5 106H331" fill="none" stroke="#393f52"/>${line('train','var(--mint)')}${line('validation','var(--violet)')}</svg>
 <div class="gb-legend"><span>Train ${fmt(last.train)}</span><span>Validation ${fmt(last.validation)}</span></div></figure>`;
}
function trainView(){
 const progress=point?Math.round(point.step*100/point.steps):0;
 return heading('Training','Start from random weights','The decoder learns the next word, learns complete action sequences, then improves the probability of labelled commands. No model download or API key is needed.')+
 `<div class="gb-sequence"><div><b>01</b><span>Pre-train<small>60 updates on short original sentences</small></span></div><div><b>02</b><span>Supervise<small>Score only assistant actions and their end tokens</small></span></div><div><b>03</b><span>Optimize reward<small>6 updates over four possible commands</small></span></div></div>
 ${worker?`<div role="status" class="gb-progress">${point?h(phases[point.phase])+' · '+progress+'%':'Starting the worker…'}<progress max="100" value="${progress}"></progress></div>${button('cancel','Cancel run')}`:
 `<div class="gb-pair">${select('updates','Supervised steps',{40:40,80:80,160:160,320:320},updates)}${select('seed','Random seed',{7:7,27:27,42:42,103:103},seed)}</div>
 <div class="gb-row">${button('train',I('bolt',19,true)+(run?'Train again':'Train model'),'primary')}${run?go(2,'Try harness','subtle'):importer}</div>`}
 ${run?.curves&&!worker?`<div class="gb-stats">${badge(run.params.toLocaleString('en-US'),'Parameters')}${badge(run.models.final.tokens.length,'Vocabulary')}${badge(run.models.final.seed,'Run seed')}</div>
 <div class="gb-plots">${curve(run.curves.base,'Pre-training')}${curve(run.curves.sft,'Supervised')}</div>
 <p>Each chart shows loss in nats per scored token, from step 0 to the last step. The vertical scales differ. Look for a widening gap between training and validation.</p>
 <div class="gb-result"><small>Training objective · after ${run.models.final.updates} supervised updates</small><strong>${run.reward[0].toFixed(6)} to ${run.reward[1].toFixed(6)}</strong><p>This is expected command reward minus a penalty for drifting from the supervised model. Test performance can stay flat or fall.</p></div>`:''}
 <details class="gb-details"><summary>Inside the decoder</summary><p>One causal attention head, width 16, fixed sinusoidal positions, a 32-unit tanh feed-forward layer and a 32-position context. The optimizer uses Adam for language training and supervised updates. The last phase enumerates four possible actions and differentiates a regularized expected reward. This is a small text experiment. GPT-6.3 Astra is a reference for the chapter. Its parameters and training recipe are not included.</p></details>`;
}
function monitor(){
 if(!trace)return '';
 return `<div class="gb-result" role="status"><small>${h(trace.reason)} · ${trace.calls} tool call${trace.calls===1?'':'s'}</small>
 <strong>${trace.answer===null?'No numeric answer':'Result '+trace.answer}</strong>
 ${trace.trace.map(([label,detail])=>`<div class="gb-event"><span>${label}</span><code>${h(detail)}</code></div>`).join('')}
 <p>Check the requested operation yourself. A valid call can still choose the wrong tool.</p></div>`;
}
function harnessView(){
 return heading('Runtime','Follow a tool call','The model proposes a command. The harness checks permission, binds two operands and runs at most one local tool. A second model decision determines whether to show the result.')+
 `<div class="gb-pair">${chooseModel()}${chooseMode()}</div>
 ${input('query','Request',query)}
 <div class="gb-presets">${['add 8 and 3','multiply 9 by 6','divide 6 by 3'].map((s,i)=>button('example'+i,s,'')).join('')}</div>
 <label class="gb-toggle"><input type="checkbox" id="gb-tools" ${tools?'checked':''}>Allow calculator tools</label>
 <div class="gb-row">${button('ask','Run request','primary')}${go(3,'Evaluate','subtle')}</div>
 <div id="gb-output">${monitor()}</div>
 <details class="gb-details"><summary>How decoding changes the outcome</summary><p>Rank actions scores the complete commands “call add”, “call multiply”, “decline” and “report result”, including the end token. Greedy chooses the most likely token at each position and stops after at most five generated tokens. The host rejects malformed actions in either mode.</p></details>
 <div class="gb-row">${button('save',I('download',18)+'Save checkpoint')}${importer}</div>`;
}
function reportView(){
 const data=run.scores[stage][mode],failed=data.trials.filter(t=>!t.ok);
 return heading('Evaluation','Compare complete tasks','These 12 fixed test requests use enabled tools. Passing requires the correct route and result, or an explicit decline for unsupported requests.')+
 `<table><caption>Tasks passed out of 12</caption><thead><tr><th>Checkpoint</th><th>Greedy</th><th>Ranked</th></tr></thead><tbody>${Object.entries(run.scores).map(([k,s])=>'<tr><th>'+labels[k]+'</th><td>'+s.free.passed+'</td><td>'+s.rank.passed+'</td></tr>').join('')}</tbody></table>
 <div class="gb-pair">${chooseModel()}${chooseMode()}</div>
 <div class="gb-stats">${badge(data.routes+'/12','Routes')}${badge(data.passed+'/12','Passed')}${badge(failed.length,'Failed')}</div>
 <p>${failed.length?'Replay a failure below. Try a different checkpoint or disable the tools and watch the trace.':'All visible cases passed. Try unfamiliar phrasings with a separate answer key before drawing conclusions.'}</p>
 <div class="gb-row">${button('save',I('download',18)+'Save checkpoint','primary')}${button('scores','Save report')}</div>
 <div class="gb-trials">${data.trials.map((t,i)=>[t,i]).sort(([a],[b])=>Number(a.ok)-Number(b.ok)).map(([t,i])=>`<div class="gb-case"><div><b class="${t.ok?'mint':'coral'}">${t.ok?'Passed':'Failed'}</b> · ${h(t.query)}<small>Expected ${h(t.expected)}${t.target!==null?' · '+t.target:''}</small><small>Observed ${h(t.proposed||'empty')}${t.actual!==null?' · '+t.actual:' · '+h(t.reason)}</small></div>${button('replay'+i,'Replay','gb-link')}</div>`).join('')}</div>
 <p>The model is a teaching exercise. A high score on these public examples cannot establish general arithmetic or reasoning ability.</p><button class="gb-link" data-do="nav" data-id="transfer">Try the 90-case build challenge →</button>`;
}
function redraw(){
 const host=$('#gb-panel');if(!host)return;
 const body=step===0?dataView():step===1?trainView():run?(step===2?harnessView():reportView()):
 heading('Before you begin','A model is needed','Train from random weights or import a checkpoint you saved from this workshop.')+'<div class="gb-row">'+go(1,'Set up training')+importer+'</div>';
 host.innerHTML=`<div class="sl-tabs">${stages.map((s,i)=>`<button data-b="step${i}" class="${i===step?'on':''}" ${i===step?'aria-current="step"':''} ${worker?'disabled':''}>${s}</button>`).join('')}</div>
 <section class="gb-card">${note?'<div class="gb-note" role="status">'+h(note)+'</div>':''}${body}
 <p id="gb-error" role="alert" class="coral">${h(error)}</p></section>
 <p class="gb-tip">Your model and added examples stay in memory. Save a checkpoint and the corpus separately before reloading. The checkpoint includes vocabulary words.</p>`;
}
export function mountBuilder(){redraw()}
function show(n){
 step=n;redraw();$('#gb-panel')?.scrollIntoView({block:'start'});
}
function stop(){worker?.terminate();worker=null;clearTimeout(catchup);point=null}
function fail(reason){
 error=reason||'Could not finish. Please retry.';const alert=$('#gb-error');
 if(alert){alert.textContent=error;alert.scrollIntoView({block:'nearest'})}
}
function trainNow(){
 if(worker)return;
 worker=new Worker(new URL('./build-worker.js',import.meta.url),{type:'module'});
 function halt(message){stop();redraw();fail(message)}
 catchup=setTimeout(()=>halt('Training timed out. Try fewer steps.'),120000);
 worker.onerror=e=>halt(e.message||'Training worker unavailable. Reload online and retry.');
 worker.onmessage=({data})=>{
  if(data.error){halt(data.error);return}
  if(data.point){point=data.point;redraw();return}
  run=data.result;stop();trace=null;stage='final';mode='rank';tools=true;note='Training complete. Try the harness or compare checkpoints.';redraw();
 };
 worker.postMessage({extra,seed,updates});redraw();
}
function saveJson(value,name){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 link.download='skillloop-'+name+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}
function predict(){
 trace=null;
 try{trace=ask(openModel(chosen()),query,{tools,decoding:mode});redraw();$('#gb-output')?.scrollIntoView({block:'nearest'})}
 catch(e){redraw();fail(e.message)}
}
async function loadFile(file){
 if(!file||worker)return;
 try{
  if(file.size>1500000)throw Error('Choose a checkpoint under 1.5 MB.');
  const parsed=JSON.parse(await file.text()),loaded=openModel(parsed);
  if(worker)throw Error('Wait for the run to finish and import again.');
  const scores={rank:evaluate(loaded,collect()),free:evaluate(loaded,collect(),'test','free')};
  const model={version:parsed.version,tokens:loaded.tokens,stage:'loaded',weights:Object.fromEntries(Object.keys(loaded.net.layers).map(k=>[k,parsed.weights[k]]))};
  run={models:{loaded:model},scores:{loaded:scores}};stage='loaded';trace=null;tools=true;error='';note='Checkpoint loaded and evaluated on the public test requests.';show(2);
 }catch(e){fail('Import failed. '+e.message)}
}
function act(k){
 if(worker&&k!=='cancel')return;
 note='';error='';
 const msg=$('#gb-error');if(msg)msg.textContent='';
 if(k.startsWith('step'))return show(+k.slice(4));
 if(k==='import')return $('#gb-file').click();
 if(k==='train')return trainNow();
 if(k==='cancel'){stop();note='Run cancelled.';redraw();return}
 if(k==='add'||k.startsWith('remove')){
  const proposed=k==='add'?[...extra,{op:target,query:draft.trim()}]:extra.filter((_,i)=>i!==+k.slice(6));
  collect(proposed);extra=proposed;run=trace=null;draft='';note=k==='add'?'Training example added.':'Training example removed.';redraw();return;
 }
 if(k==='rows')return saveJson(collect(extra),'corpus');
 if(k==='ask')return predict();
 if(k.startsWith('example')){query=['add 8 and 3','multiply 9 by 6','divide 6 by 3'][+k.slice(7)];trace=null;redraw();return}
 if(k.startsWith('replay')){
  query=run.scores[stage][mode].trials[+k.slice(6)].query;tools=true;step=2;predict();$('#gb-panel')?.scrollIntoView({block:'start'});return;
 }
 if(k==='save')return saveJson(chosen(),'model-'+stage);
 if(k==='scores')return saveJson({protocol:'skillloop-operator-1',seed:chosen().seed,updates:chosen().updates,scores:run.scores,curves:run.curves,reward:run.reward},'evaluation');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-b]');if(!b||b.disabled)return;
 try{act(b.dataset.b)}catch(err){if(worker){stop();redraw()}fail(err.message)}
});
document.addEventListener('change',e=>{
 const {id,value}=e.target;
 if(!id.startsWith('gb-'))return;
 if(id==='gb-file'){const f=e.target.files[0];e.target.value='';loadFile(f);return}
 if(id==='gb-seed')seed=+value;
 if(id==='gb-updates')updates=+value;
 if(id==='gb-target')target=value;
 if(id==='gb-stage')stage=value;
 if(id==='gb-mode')mode=value;
 if(id==='gb-tools')tools=e.target.checked;
 if(['gb-stage','gb-mode','gb-tools'].includes(id)){error=note='';trace=null;redraw();$('#'+id)?.focus({preventScroll:true})}
});
document.addEventListener('input',e=>{
 if(e.target.id==='gb-draft')draft=e.target.value;
 if(e.target.id==='gb-query'){query=e.target.value;trace=null;const box=$('#gb-output');if(box)box.textContent=''}
});
document.addEventListener('keydown',e=>{
 if(e.key==='Enter'&&!e.isComposing&&['gb-query','gb-draft'].includes(e.target.id)){e.preventDefault();try{act(e.target.id==='gb-query'?'ask':'add')}catch(err){fail(err.message)}}
});
