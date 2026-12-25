import {parseRows,prepare,methods,methodsText,restoreNet,predict} from './training/trainer.js';
import {plan,presets,fields} from './training/planner.js';
import {icon as I} from './icons.js';
const $=s=>document.querySelector(s), h=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>n.toLocaleString('en-US',{maximumFractionDigits:3});
let panel='train',raw='',rows=[],data,source='',waiting=false,done={},worker,mode='pretrain',steps=80,rank=4,preview=[],error='',preset=1,values=presets[preset].slice(1),all=false,custom=false;
const btn=(id,txt,style='subtle',disabled=false)=>'<button class="'+style+'" type="button" data-ex="'+id+'" '+(disabled?'disabled':'')+'>'+txt+'</button>';
const options=(a,x)=>a.map(n=>'<option '+(+x===+n?'selected':'')+'>'+n+'</option>').join('');
const deck=[['corpus','Build a GPT from scratch','Train a small model and build its tool harness.'],['pre','Pre-training','Understand the loss and build a training pipeline.'],['booklab','Vedabase project','Curate sources and test an original study aid.'],['fullft','Fine-tuning','Adapt the model and compare update rules.'],['secai','AI security','Trace risks and test permissions in a local sandbox.'],['memory','Systems & cryptography','Study memory, concurrency and vetted APIs.'],['serving','LLM infrastructure','Budget memory and benchmark a serving system.']];
const badge=(n,t)=>'<div><b>'+n+'</b><small>'+t+'</small></div>';
const link='<a class="kit" href="./SkillLoop-Training.zip" download>'+I('download',17)+'Download project</a>';
export function studio(){
 return '<main class="wrap sl-studio"><div class="line sl-head"><h1>Training lab</h1>'+link+'</div><button data-do="nav" data-id="builder" class="studio-link">'+I('layers',22)+'<span class="desc">Model workshop<small>Train a GPT from scratch and run its tool harness.</small></span></button><div class="sl-tabs">'+[['train','Experiment'],['scale','Scale planner'],['guide','Field guide']].map(([id,t])=>btn('panel-'+id,t,panel===id?'on':'')).join('')+'</div><div id="sl-panel"></div></main>';
}
function redraw(){
 const host=$('#sl-panel');if(!host)return;
 host.innerHTML=panel==='train'?experiment():panel==='scale'?planner():guide();
 if(panel==='scale')calculate();
 if(panel==='train'&&!data&&!waiting&&!error)sample();
}
export function mountStudio(){redraw()}
function setData(text,title,isCustom=false){
 const r=parseRows(text),prepared=prepare(r);
 data=prepared;raw=text;rows=r;source=title;custom=isCustom;error='';done={};preview=[];mode='pretrain';
}
async function sample(){
 waiting=true;
 try{
  const res=await fetch('./training/notes.jsonl');
  if(!res.ok)throw Error();
  setData(await res.text(),'Original study notes');
 }catch{error='Could not load the practice notes. Reconnect and retry.'}
 waiting=false;redraw();
}
function sourceCard(){
 const n=rows.filter(r=>r.split==='train').length;
 return '<div class="sl-card sl-source"><div class="eyebrow">Vedabase study project</div><h2>'+h(source)+'</h2><p>'+(custom?'Working with your local file. Check the provenance of every passage.':'Train on original reflections linked to Bhagavad-gītā As It Is. The notes contain no book passages.')+'</p>'+
 '<div class="sl-nums">'+badge(n,'Training rows')+badge(rows.length-n,'Held out')+badge(data.tokens.length,'Vocabulary')+'</div>'+
 '<details><summary>Inspect data &amp; import</summary><p>These rows stay in this tab. Reloading clears the experiment. Download your results before switching data.</p><div class="sl-rows">'+rows.slice(0,15).map(r=>'<details><summary>'+h(r.id)+' · '+h(r.split)+'</summary><p>'+h(r.text)+'</p><p>'+h(r.prompt)+' · '+h(r.answer)+'</p><small>'+h([r.work,r.author,r.edition,r.part,r.license].join(' · '))+'</small><p>'+(/^https:\/\/vedabase\.io\/en\/library\//.test(r.source)?'<a href="'+h(r.source)+'" rel="noopener noreferrer" target="_blank">Read source on Vedabase</a>':h(r.source))+'</p></details>').join('')+'</div>'+
 '<p>Use one JSON object per line, with the same fields as the sample. Keep each source and group in one split. Use distinct questions and short answers. The phone model uses at most 512 vocabulary entries and 400 rows.</p><p><a href="./training/notes.jsonl" download>Download sample JSONL</a> · <a href="https://bbt.info/information/permissions/" target="_blank" rel="noopener noreferrer">BBT permissions</a></p>'+
 '<label class="rights"><input type="checkbox" id="sl-rights" '+(worker?'disabled':'')+'>I have permission to train on the text in my file.</label><label class="subtle sl-import">Choose a local JSONL<input id="sl-corpus" type="file" accept=".jsonl,.txt,.ndjson" disabled></label>'+(custom?btn('reset','Load sample','textbtn',!!worker):'')+'</details></div>';
}
function chart(points){
 const w=320,b=124,left=31,width=279,high=Math.max(1,Math.ceil(Math.max(...points.flatMap(r=>[r.validation,r.train])))),last=points.at(-1);
 const x=p=>left+width*p.step/Math.max(1,last.step),y=v=>b-v/high*110;
 const pl=(k,color)=>'<polyline points="'+points.map(p=>x(p)+','+y(p[k])).join(' ')+'" stroke="'+color+'" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="'+x(last)+'" cy="'+y(last[k])+'" r="3.5" fill="'+color+'"/>';
 return '<svg class="lossplot" role="img" aria-label="Loss by update. Final train '+fmt(last.train)+', final validation '+fmt(last.validation)+'" viewBox="0 0 '+w+' 150">'+[high,high/2,0].map(v=>'<path d="M31 '+y(v)+'H310" stroke="#41465a" stroke-dasharray="3 4"/><text x="22" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>').join('')+pl('train','#88f3d0')+pl('validation','#c6a6ff')+'<text x="31" y="144">0</text><text x="169" y="144" text-anchor="middle">Updates</text><text x="310" y="144" text-anchor="end">'+last.step+'</text></svg>';
}
function results(){
 const run=done[mode],pts=preview.length?preview:run?.curve;
 if(!pts?.length)return '<div class="sl-card sl-empty">'+I('chart',30)+'<h2>Watch the model learn</h2><p>Run pre-training to plot the loss on the training notes and on passages the model never trains on.</p></div>';
 const end=pts.at(-1),best=pts.reduce((a,b)=>a.validation<=b.validation?a:b);
 const base=mode==='pretrain',nt=data.counts[base?'pretrain':'sft'];
 return '<div class="sl-card"><div class="line"><h2>Loss per token</h2><small>'+methodsText[mode]+'</small></div><div class="sl-legend"><span>Train <b>'+fmt(end.train)+'</b></span><span>Validation <b>'+fmt(end.validation)+'</b></span></div>'+chart(pts)+
 '<p>'+(end.validation>best.validation+.02&&end.train<best.train?'Training loss fell while validation loss rose. Look for overfitting. ':'')+'Lowest measured validation loss was '+fmt(best.validation)+' at update '+best.step+'.</p>'+
 '<small>'+nt.train+' training and '+nt.validation+' validation targets. '+(base?data.oov+' held-out tokens use the unknown symbol.':'Only answer tokens and the end marker are scored.')+'</small></div>';
}
function compare(){
 const list=methods.slice(1).map(k=>done[k]).filter(Boolean);
 if(!list.length)return '';
 return '<div class="sl-card"><h2>Compare tuning runs</h2><p>Same starting checkpoint, questions and sampling order. Each method has its own learning rate. The sample is too small to rank methods reliably.</p><table><thead><tr><th>Method</th><th>Trainable</th><th>Val. loss</th></tr></thead><tbody>'+list.map(m=>'<tr><th>'+btn('method-'+m.mode,methodsText[m.mode]+(m.mode!=='full'?' · r'+m.rank:''),'textbtn')+'</th><td>'+fmt(m.trainable)+'</td><td>'+fmt(m.curve.at(-1).validation)+'</td></tr>').join('')+'</tbody></table><small>'+steps+' updates per run. Compare validation loss only for the same objective.</small></div>';
}
function probe(){
 const m=done[mode];
 if(!m||mode==='pretrain'||worker)return '';
 const val=rows.filter(r=>r.split==='validation');
 return '<div class="sl-card"><h2>Check a prediction</h2><p>Predict just the first answer token. The model can be wrong. Check the notes and primary source before drawing conclusions.</p>'+
 '<label>Question<input id="sl-question" type="text" maxlength="350" value="'+h(val[0].prompt)+'"></label>'+btn('ask','Predict first token','subtle wide')+'<p id="sl-answer" role="status"></p><details><summary>View held-out answers</summary>'+val.slice(0,12).map((r,i)=>'<p>'+h(r.prompt)+'<br>Predicted <b>'+h(m.prediction[i])+'</b> · Expected <b>'+h(r.answer)+'</b></p>').join('')+'</details></div>';
}
function experiment(){
 const alert=error?'<div class="sl-error" role="alert">'+h(error)+'</div>':'';
 if(!data)return alert+(waiting?'Loading study notes…':btn('reset','Retry'));
 const running=!!worker,pre=mode==='pretrain',adjustable=mode==='lora'||mode==='qlora';
 const descriptions={pretrain:'Predict the next token in each note. Start with random weights in a one-head Transformer.',full:'Update all weights on questions and answers. Ignore the prompt in the loss.',lora:'Freeze the base. Train two low-rank matrices for each linear projection.',qlora:'Pack frozen linear weights into 4-bit NF4 groups and train adapters. The phone demo decodes to floating point for arithmetic.'};
 return alert+'<div class="sl-columns"><div>'+sourceCard()+'<div class="sl-card"><div class="eyebrow">'+(pre?'Step 1 of 2':'Step 2 of 2')+'</div><h2>'+(pre?'Pre-train a tiny model':'Fine-tune the base')+'</h2><div class="sl-methods">'+methods.map(k=>btn('method-'+k,k==='pretrain'?'Base':methodsText[k],k===mode?'on':'',running||k!=='pretrain'&&!done.pretrain)).join('')+'</div><p>'+descriptions[mode]+'</p>'+
 '<div class="sl-fields"><label>Updates<select id="sl-updates" '+(running?'disabled':'')+'>'+options([20,40,80,160],steps)+'</select></label><label>Adapter rank<select id="sl-rank" '+(!adjustable||running?'disabled':'')+'>'+options([2,4,8],rank)+'</select></label></div>'+
 (running?'<progress max="'+steps+'" value="'+(preview.at(-1)?.step||0)+'"></progress>'+btn('stop','Stop training','subtle wide'):btn('run',I('play',17,true)+(pre?(done.pretrain?'Re-run pre-training':'Run pre-training'):'Run '+(mode==='full'?'full fine-tuning':methodsText[mode])),'primary wide')+
 (done.pretrain?btn('compare','Run all three methods','subtle wide')+'<p class="sl-ok">'+I('check',16)+' Base ready · '+fmt(done.pretrain.trainable)+' parameters</p>':'<small class="sl-tip">Pre-train once to unlock the three tuning methods.</small>'))+
 '<details><summary>What changes in each run?</summary><p>Changing updates clears all runs. Changing rank clears adapter runs. Every tuning run starts from the final base checkpoint. The one-layer model uses width 16, context 32, Adam and a batch of four sequences. The optimiser clips the gradient norm to one.</p><p>In this demo NF4 uses one floating-point scale per 64 values. Embeddings stay in full precision. The phone keeps decoded copies, so memory use differs from GPU QLoRA.</p></details></div></div>'+
 '<div><div id="sl-result">'+results()+'</div>'+probe()+compare()+(done.pretrain&&!running?btn('export',I('download',17)+'Save model &amp; metrics','subtle wide')+'<p class="fine">Includes a vocabulary, model weights and first-token predictions. Keep this file private. The downloadable project explains how to reopen it.</p>':'')+
 '<div class="sl-foot">'+btn('path-pre',I('book',19)+'Pre-training lessons','textbtn')+btn('path-booklab',I('book',19)+'Vedabase walkthrough','textbtn')+'</div></div></div>';
}
function planner(){
 return '<div class="sl-columns"><div class="sl-card"><h2>Budget a training run</h2><p>Choose an illustrative setup. Replace the speed with a measured rate across the whole job.</p><label>Starting configuration<select id="sl-preset">'+presets.map((v,i)=>'<option value="'+i+'" '+(preset===i?'selected':'')+'>'+v[0]+'</option>').join('')+'</select></label><div class="sl-fields">'+fields.map((k,i)=>'<label>'+k+'<input type="number" step="any" min="0" inputmode="decimal" data-num="'+i+'" value="'+h(values[i])+'"></label>').join('')+'</div></div><div><div class="sl-card" aria-live="polite" id="sl-budget"></div><div class="sl-card"><h2>How to scale</h2><p>'+[
 'Run node run.mjs on a laptop. Check labels, confirm a small batch can be memorised, then reload the checkpoint and compare predictions.',
 'Measure the longest batch after warm-up. Lower the microbatch or use activation checkpointing for memory. Increase gradient accumulation to restore the global batch.',
 'Use one worker per GPU and unique samples per replica. Verify the same token budget and track time lost to gradient communication. Consider sharding if replicas do not fit.',
 'Count only independent data replicas here. Map tensor groups to fast links, split layers across pipeline stages, and test recovery on a small allocation before scaling.'
 ][preset]+'</p>'+btn('path-scale','Open scaling lessons','textbtn')+'</div></div></div>';
}
function calculate(){
 const out=$('#sl-budget');if(!out)return;
 try{
  const r=plan(values);
  out.innerHTML='<div class="eyebrow">Dense pre-training estimate</div><div class="sl-budget">'+[[fmt(r.perStep),'Tokens per update'],[fmt(r.steps),'Updates, rounded up'],[fmt(r.hours),'Hours of compute'],[r.flops.toExponential(2),'Approximate FLOPs'],[fmt(r.gib),'GiB of model state'],[fmt(r.ratio),'Tokens per parameter']].map(([v,k])=>badge(v,k)).join('')+'</div><p>Tokens per update = replicas × context × sequences × accumulation. Time uses the token budget divided by global throughput, excluding evaluation and saving.</p><p>6 × parameters × tokens estimates dense training work. State assumes 16 bytes per parameter before sharding, with mixed precision and Adam. Activations, scratch space and communication add memory. These estimates do not guarantee a fit.</p>';
 }catch(e){out.textContent=e.message}
}
function guide(){
 return '<div class="sl-columns"><div class="sl-card"><h2>From a note to a model</h2><ol><li>Inspect how the original notes link to Prabhupāda’s Bhagavad-gītā As It Is. Reserve whole source groups for validation.</li><li>Run the base and find the update with the lowest validation loss. Explain why the last update may be worse.</li><li>Compare all three methods. Try rank 2, then 8. Track the number of weights updated and the held-out first token.</li><li>Save the run. Download the project to reproduce it in Node or use the separate PyTorch pipeline on a workstation.</li></ol>'+link+'<p>Unzip and start in the project folder. Read README.md before using your own data. Its research exercises include a mock policy review, an authenticated encryption check and a cache study.</p><pre>node run.mjs notes.jsonl run01 80 4</pre><p>Do not treat generated answers as a quotation. For textual study, verify the passage and author in the original edition.</p><p><a href="https://vedabase.io/en/library/bg/" target="_blank" rel="noopener noreferrer">Bhagavad-gītā As It Is</a> · <a href="https://bbt.info/information/permissions/" target="_blank" rel="noopener noreferrer">Permission policy</a></p></div><div class="sl-card"><h2>Related paths</h2>'+deck.map(([id,title,body])=>btn('path-'+id,I('book',20)+'<span class="desc">'+title+'<small>'+body+'</small></span>','pick')).join('')+'</div></div>';
}
function halt(){worker?.terminate();worker=null;preview=[];all=false}
function fail(e){halt();error=e.message||String(e);redraw();$('#sl-panel')?.scrollIntoView({block:'start'})}
function run(next,compareAll=false){
 if(worker)return;
 try{
  mode=next;error='';preview=[];all=compareAll;
  const w=worker=new Worker(new URL('./training/worker.js',import.meta.url),{type:'module'});
  w.onerror=()=>fail(Error('Training could not start. Reopen the lab online or run the downloaded project in Node.'));
  w.onmessage=({data:msg})=>{
   if(w!==worker)return;
   if(msg.error)return fail(Error(msg.error));
   if(msg.point){
    preview.push(msg.point);
    if($('#sl-result'))$('#sl-result').innerHTML=results();
    if($('.sl-studio progress'))$('.sl-studio progress').value=msg.point.step;
    return;
   }
   const again=all&&mode!=='qlora';
   halt();if(mode==='pretrain')done={};
   done[mode]=msg.result;
   if(again)return run(methods[methods.indexOf(mode)+1],true);
   redraw();
  };
  w.postMessage({raw,options:{mode,base:mode==='pretrain'?undefined:done.pretrain.weights,rank,steps}});
  redraw();
 }catch(e){fail(e)}
}
function saveRun(){
 const url=URL.createObjectURL(new Blob([JSON.stringify({format:'skillloop-1',tokens:data.tokens,counts:data.counts,results:done})],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download='skillloop-model.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
export function connectStudio(select){
 document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-ex]');if(!b||b.disabled)return;
  const [op,val]=b.dataset.ex.split('-');
  if(op==='path')return select(val);
  if(op==='run')return run(mode);
  if(op==='compare')return run('full',true);
  if(op==='export')return saveRun();
  if(op==='reset')return sample();
  if(op==='stop')halt();
  if(op==='method'){if(worker)return;mode=val;error=''}
  if(op==='panel')panel=val;
  if(op==='ask'){
   const out=$('#sl-answer');
   try{const v=predict(data,restoreNet(data,done.pretrain.weights,done[mode]),$('#sl-question').value);out.textContent='Prediction · '+v.token+'   /   Unknown prompt tokens · '+v.unknown}
   catch(e){out.textContent=e.message}
   return;
  }
  if(op==='panel')document.querySelector('.sl-studio').outerHTML=studio();
  redraw();
 });
 document.addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.num!=null){values[+el.dataset.num]=el.value;calculate()}
 });
 document.addEventListener('change',async e=>{
  const el=e.target;
  if(el.id==='sl-rights')$('#sl-corpus').disabled=!el.checked;
  if(el.id==='sl-corpus'&&el.files.length&&$('#sl-rights').checked&&!worker){
   const file=el.files[0];
   try{if(file.size>1000000)throw Error('Use a file under 1 MB.');const text=await file.text();if(worker)return;setData(text,file.name,true);redraw()}catch(e){fail(e)}
  }
  if(el.id==='sl-preset'){preset=+el.value;values=presets[preset].slice(1);redraw()}
  if(el.id==='sl-updates'){steps=+el.value;done={};mode='pretrain';redraw()}
  if(el.id==='sl-rank'){rank=+el.value;delete done.lora;delete done.qlora;redraw()}
 });
}
