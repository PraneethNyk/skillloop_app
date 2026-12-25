import {evidence} from './evidence.js';
import {icon as I} from './icons.js';

const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const groups={stock:'Stock',quote:'Total price',decline:'Unsupported',blocked:'Blocked'};
const tabs=['Agent runs','Try the host','Build yours'];
const label={baseline:'Agent A',revised:'Agent B',personal:'Your run'};
const jump=(id,title)=>`<button class="gb-link" data-do="open" data-id="${h(id)}">${h(title)} ${I('next',15)}</button>`;
const button=(act,title,cls='subtle')=>`<button type="button" class="${cls}" data-transfer="${act}">${title}</button>`;
const select=(key,title,items,sel)=>`<label>${title}<select data-field="${key}">${Object.entries(items).map(([k,v])=>`<option value="${h(k)}" ${String(sel)===k?'selected':''}>${h(v)}</option>`).join('')}</select></label>`;
export function same(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(b);
 return Object.keys(a).length===keys.length&&keys.every(k=>Object.hasOwn(a,k)&&same(a[k],b[k]));
}
export function review(report){
 if(!Array.isArray(report?.trials)||report.trials.length!==evidence.core.length)throw Error('Choose a results.json with all 90 trials from this kit.');
 return evidence.core.map((t,i)=>{
  const row=report.trials[i];
  if(!['kind','query','catalog','allowed','budget','expected'].every(k=>same(row?.[k],t[k])))throw Error('Trial '+(i+1)+' does not match this edition. Run assess.py from this kit.');
  const a=row.actual;
  if(!a||typeof a!=='object'||Array.isArray(a))throw Error('Trial '+(i+1)+' has no result object.');
  return {...t,personal:a};
 });
}
const score=(rows,k)=>rows.filter(t=>same(t[k],t.expected)).length;
const rate=(rows,k)=>score(rows,k)+'/'+rows.length;
const small=(o)=>h(JSON.stringify(o)?.slice(0,240));
const result=(r)=>Array.isArray(r.calls)&&r.calls.every(c=>typeof c==='string')&&typeof r.status==='string'?
 h([r.status,r.value??'—',r.calls.join(' → ')||'No calls'].join('  ·  ').slice(0,180)):small(r);
function scorecard(rows,keys,extra=false){
 const stats=[['All trials',rows],...Object.keys(groups).map(k=>[groups[k],rows.filter(x=>x.kind===k)])];
 if(extra)stats.push(['Extra probes',evidence.extra]);
 return `<table class="tc-table"><caption>Exact status, value and ordered calls</caption><thead><tr><th>Test</th>${keys.map(k=>'<th>'+label[k]+'</th>').join('')}</tr></thead>
 <tbody>${stats.map(([name,list])=>`<tr><th>${name}</th>${keys.map(k=>`<td class="${score(list,k)===list.length?'mint':'tc-warn'}">${rate(list,k)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
function detail(t,keys){
 return `<div class="tc-trace"><p><b>“${h(t.query)}”</b></p>
 ${t.catalog?`<small>Call limit ${t.budget} · Allowed tools ${h(t.allowed.join(', '))}</small><details><summary>Catalog snapshot</summary><code>${small(t.catalog)}</code></details>`:''}
 <div class="tc-line"><small>Expected</small><code>${result(t.expected)}</code></div>
 ${keys.map(k=>`<div class="tc-line"><small>${label[k]}</small><code class="${same(t[k],t.expected)?'mint':'tc-warn'}">${result(t[k])}</code></div>`).join('')}
 ${t.personal&&!same(t.personal,t.expected)?`<p>Submitted result</p><code>${small(t.personal)}</code>`:''}</div>`;
}
function audit(){
 return `<div class="gb-heading"><div class="eyebrow">Independent build test</div><h2>Can the model run a shop?</h2></div>
 <p>Two coding agents started with empty files. They trained separate PyTorch decoders, then built tools to check stock, quote prices and refuse unsupported actions.</p>
 ${scorecard(evidence.core,['baseline','revised'],true)}
 <div class="tc-caution"><b>Both models missed two extra probes.</b> A missing quantity led both to look up stock. Inspect the traces below, then try adding a confirmation step.</div>
 <details class="gb-details"><summary>How the test worked</summary>
 <p>A read the original lessons. B read the expanded lessons and a six-row travel example. Both had prior programming knowledge. They received the same assignment without the grader, solution or pretrained weights.</p>
 <p>We retrained both submissions and reloaded them in separate processes. There were 36 requests at two catalog values, plus 18 permission or budget checks. Each model had two exact normalized training matches among the 36 requests. Removing those pairs left 66/68 for A and 68/68 for B. Similar phrasing can still overlap.</p>
 <p>The nine extra probes were chosen during review. They are separate from the frozen score. Two independent implementations cannot isolate the effect of a lesson change or measure a new learner’s progress.</p>
 <p>B’s one-block, four-head decoder trained on original text, then 6,500 instruction pairs. Its sampled answer loss fell from 6.95 to 0.00069. It still made incorrect calls. This small text task cannot establish GPT-6.3 Astra capability or recover its private training recipe.</p>
 ${jump('shipgpt-separate-model-and-harness','Separate model and host errors')}</details>
 <h3>Inspect a recorded trial</h3><div id="tc-replay"></div>
 <div class="gb-row">${button('tab1','Try the host '+I('next',16),'primary')}${button('tab2','Build yours')}</div>`;
}
const examples=[
 ['Quote','how much for 3 fern','quote'],['Stock','how many fern do we have','stock'],
 ['Missing quantity','what is the price for fern','stock'],['Unknown action','move the rugs in stock','stock']
];
export function simulate(index,grant,budget,store,accept){
 const [,query,proposal]=examples[index],plan=proposal==='quote'?['price','multiply']:['stock'];
 const calls=[],steps=['Model proposed '+plan.join(' → ')];
 if(!accept)return {query,calls,steps:[...steps,'Confirmation withheld. No access.'],status:'decline',value:null};
 if(plan.length>budget||plan.includes(grant)){
  return {query,calls,steps:[...steps,'The full plan exceeds its permissions or budget.'],status:'blocked',value:null};
 }
 const item=index===3?'rugs':'fern';
 let value;
 if(proposal==='quote'){
  calls.push('price');
  const price=store?17:0;
  steps.push('price('+item+') → '+price);
  calls.push('multiply');value=price*3;steps.push('multiply('+price+', 3) → '+value);
 }else{
  calls.push('stock');value=store?12:item==='rugs'?4:0;steps.push('stock('+item+') → '+value);
 }
 return {query,calls,steps,value,status:'ok'};
}
function simulator(){
 return `<div class="gb-heading"><div class="eyebrow">Host simulator</div><h2>Stop a mistaken call</h2></div>
 <p>Replay four routes from B with a simulated store. Try the missing quantity. The model proposed stock. Would you approve that read?</p>
 ${select('case','Request',Object.fromEntries(examples.map(([t],i)=>[i,t])),2)}
 <div id="tc-proposal"></div>
 <div class="gb-pair">${select('grant','Permission',{all:'All granted',price:'No price',multiply:'No multiply',stock:'No stock'},'all')}
 ${select('limit','Call budget',{0:'0 calls',1:'1 call',2:'2 calls'},2)}</div>
 ${select('store','Store snapshot',{0:'Original · includes zero',1:'Updated · new values'},0)}
 <div class="gb-row">${button('deny','Decline','subtle')}${button('allow','Approve plan','primary')}</div>
 <div id="tc-exec" role="status"></div>
 <details class="gb-details"><summary>Experiment with the controller</summary><p>Choose a quote and take away multiply permission. Check that the host makes zero calls. Restore it and change the snapshot. The plan stays the same while the value changes. A valid permission cannot correct a mistaken intent.</p>
 ${jump('toolruntime-enforce-a-budget','Practise preflight checks')}</details>
 <p class="gb-tip">These routes are fixed. The phone simulates host decisions with synthetic data. Train the real model using the project kit.</p>`;
}
function build(){
 return `<div class="gb-heading"><div class="eyebrow">Laptop project · CPU</div><h2>Start with an empty file</h2></div>
 <p>Use Python 3.12 and PyTorch. Train an inventory assistant from random weights. A stock request needs one read. A quote needs two calls. The catalog can change after training.</p>
 <ol class="tc-list">
 <li><b>Follow a six-row example.</b> Read BUILD_STEPS.md. Run the two travel scripts to trace tokens, gradients, command probabilities and a checkpoint reload.</li>
 <li><b>Write your own student.py.</b> Follow assignment.md before opening either example solution. Implement train, load and answer in the mine folder. Keep the model separate from catalog values.</li>
 <li><b>Freeze and test.</b> Run the commands below from inside the extracted folder. Inspect the first failure and try a new set of wording families after fixing it.</li></ol>
 <div class="tc-code"><code>python -m pip install torch==2.8.0
python bridge.py
python minibatches.py
python run.py mine</code></div>
 <p>The last command trains your submission in a new process, reloads it and writes mine/results.json. Use a fresh directory for each experiment. Run only code you trust.</p>
 <a class="gb-kit" href="./SkillLoop-Practicum.zip" download>${I('download',19)} Download project kit</a>
 <h3>Check your results</h3>
 <p>Select the results.json from the 90-case exercise. The browser compares each returned value, status and call list to the frozen answer key. This cannot verify how your program produced the trace.</p>
 <label class="tc-import">Review locally<input type="file" id="tc-file" accept=".json,application/json"></label>
 <div role="status" id="tc-message"></div><div id="tc-score"></div><div id="tc-replay"></div>
 <details class="gb-details"><summary>Go beyond a passing score</summary>
 <p>Vary one factor per run. Repeat with at least three seeds and separate paraphrase families. Compare unknown words, negation, ambiguous arguments and a changed catalog. Record missed requests and unauthorized reads separately.</p>
 <p>Next, add a durable task log. Restart after the first action, revoke the second permission, and check that no replay duplicates a call. Treat a multimodal timetable, longer context and distributed training as separate experiments.</p>
 ${jump('shipgpt-set-release-gates','Choose a release threshold')}</details>`;
}
export function transfer(section='corpus'){
 return `<main class="wrap gb tc"><div class="gb-titles"><button class="gb-back" data-do="section" data-id="${h(section)}">${I('back',16)} Chapter</button>
 <a class="gb-kit" href="./SkillLoop-Practicum.zip" download>${I('download',17)} Project kit</a></div>
 <h1>From a blank file</h1><p>Build a model and its tool harness, then test both.</p>
 <div class="sl-tabs">${tabs.map((name,i)=>button('tab'+i,name,i===0?'on':'')).join('')}</div>
 <section class="gb-card" id="tc-panel">${audit()}</section>
 <button class="gb-back" data-do="nav" data-id="builder">${I('chip',17)} Train the smaller phone model</button></main>`;
}
function inspect(rows,keys,withExtra){
 const el=document.querySelector('#tc-replay');
 const presets={...(withExtra?{extra:'Extra probes'}:{}),miss:'Misses in the 90',all:'All 90',...groups};
 el.innerHTML=select('filter','Trial group',presets,withExtra?'extra':'miss')+'<div id="tc-case"></div><div id="tc-detail"></div>';
 const filter=el.querySelector('select'),target=el.querySelector('#tc-case'),info=el.querySelector('#tc-detail');
 filter.onchange=()=>{
  const k=filter.value,last=keys.at(-1);
  const chosen=k==='extra'?[...evidence.extra].sort((a,b)=>Number(same(a[last],a.expected))-Number(same(b[last],b.expected))):
      rows.filter(t=>k==='all'||(k==='miss'?keys.some(key=>!same(t[key],t.expected)):t.kind===k));
  info.innerHTML='';
  if(!chosen.length){target.innerHTML='<p>No recorded misses. Try new phrasing families next.</p>';return}
  target.innerHTML=select('trial','Request',Object.fromEntries(chosen.map((t,i)=>[i,(i+1)+'. '+t.query])),0);
  const choice=target.querySelector('select');
  choice.onchange=()=>{info.innerHTML=detail(chosen[choice.value],keys)};
  choice.onchange();
 };
 filter.onchange();
}
export function mountTransfer(){
 const root=document.querySelector('main.tc'),panel=root.querySelector('#tc-panel');
 const val=k=>panel.querySelector('[data-field="'+k+'"]').value;
 function draw(accept){
  const i=+val('case'),out=simulate(i,val('grant'),+val('limit'),+val('store'),accept);
  panel.querySelector('#tc-proposal').innerHTML=`<div class="tc-trace"><p>“${h(out.query)}”</p><code>${h(out.steps[0])}</code></div>`;
  panel.querySelector('#tc-exec').innerHTML=accept==null?'':`<div class="gb-result"><small>Terminal state · ${out.calls.length} calls</small><strong>${out.status}${out.value==null?'':' · '+out.value}</strong><code>${h(out.steps.slice(1).join('\n'))}</code>
  <p>${i>=2?(out.calls.length?'Wrong action. The request did not authorize a stock lookup.':'No data read. Ask for a clear request before proceeding.'):out.status==='blocked'?'The controller stopped before the first call.':out.status==='ok'?'The host used this snapshot’s values.':'No approval, no calls.'}</p></div>`;
 }
 function importer(){
  const input=panel.querySelector('#tc-file'),msg=panel.querySelector('#tc-message');
  input.onchange=async()=>{
   const file=input.files[0];if(!file)return;
   const node=panel.querySelector('#tc-score');
   node.innerHTML=panel.querySelector('#tc-replay').innerHTML='';
   try{
    if(file.size>1000000)throw Error('Choose a report smaller than 1 MB.');
    const rows=review(JSON.parse(await file.text()));
    if(!input.isConnected||file!==input.files[0])return;
    msg.textContent='Matched '+rate(rows,'personal')+' exact outcomes. Results stay in this view.';
    node.innerHTML=scorecard(rows,['personal','revised']);
    inspect(rows,['personal'],false);
   }catch(err){msg.textContent=err instanceof SyntaxError?'Choose a valid JSON report.':err.message}
  };
 }
 function open(n){
  root.querySelectorAll('.sl-tabs button').forEach((b,i)=>{
   b.classList.toggle('on',n===i);b.setAttribute('aria-pressed',String(n===i));
  });
  panel.innerHTML=[audit,simulator,build][n]();
  if(!n)inspect(evidence.core,['baseline','revised'],true);
  if(n===1){draw();panel.querySelectorAll('select').forEach(s=>s.onchange=()=>draw())}
  if(n===2)importer();
 }
 root.addEventListener('click',e=>{
  const act=e.target.closest('[data-transfer]')?.dataset.transfer;
  if(!act)return;
  if(act.startsWith('tab')){
   const n=Number(act.slice(-1));open(n);
   if(root.querySelector('.sl-tabs').getBoundingClientRect().top<65)root.querySelector('.sl-tabs').scrollIntoView({block:'start'});
  }else draw(act==='allow');
 });
 open(0);
}
