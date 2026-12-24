import {studio,connectStudio,mountStudio} from './studio.js';
import {skills,sections,workouts,byId,cardById,cards,sources} from './catalog.js';
import {blank,restore,day,streak,count,complete,record,gate,pending,shuffle,gateQuiz} from './progress.js';
import {icon as I} from './icons.js';
import {testsFor,pythonValue} from './grading.js';
const $=s=>document.querySelector(s),root=$('#root'),sheet=$('#sheet'),key='skillloop.v1';
const h=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const plural=(n,a,b=a+'s')=>n+' '+(n===1?a:b);
let p=blank(),page=location.hash==='#lab'?'lab':'learn',session=null,warning='',worker=null,deadline,proposal,toastTimer;
try{const raw=localStorage.getItem(key);if(raw)p=restore(JSON.parse(raw))}
catch{warning='Saved progress could not be read. You can still practise and export a backup.'}
function save(){
 try{localStorage.setItem(key,JSON.stringify(p))}
 catch{warning='Your browser cannot save progress. Export a backup before leaving.';notify(warning)}
}
function notify(s){clearTimeout(toastTimer);$('#toast').textContent=s;$('#toast').className='show';toastTimer=setTimeout(()=>$('#toast').className='',3200)}
const sectionFor=id=>sections.find(s=>s.id===id);
const skillFor=s=>skills.find(a=>a.id===s.skill);
const current=()=>sectionFor(p.section), active=()=>skillFor(current());
const doneCount=s=>s.workouts.filter(w=>complete(w,p)).length;
const pct=(a,b)=>Math.floor(a*100/b);
const btn=(act,text,classes='',id='',label='',extra='')=>`<button type="button" data-do="${act}" data-id="${h(id)}" class="${classes}" ${label?'aria-label="'+h(label)+'" title="'+h(label)+'"':''} ${extra}>${text}</button>`;
const ib=(act,icon,label,id='',extra='',size=21,fill=false)=>btn(act,I(icon,size,fill),'ib '+extra,id,label);
const badge=a=>`<span class="badge" style="--badge:${a.color}">${I(a.icon,24)}</span>`;
const refs=s=>`<details class="references"><summary>${I('book',17)} Section references ${I('down',16)}</summary><div>${s.refs.map(k=>`<a href="https://${sources[k][1]}" target="_blank" rel="noopener noreferrer">${h(sources[k][0])}</a>`).join('')}</div></details>`;
function modal(title,body,extra=''){
 sheet.className=extra;sheet.innerHTML=`<div class="sheethead"><h2 id="shtitle">${h(title)}</h2>${ib('close','close','Close')}</div><div class="sheetbody">${body}</div>`;
 sheet.setAttribute('aria-labelledby','shtitle');if(!sheet.open)sheet.showModal();sheet.scrollTop=0;
}
const close=()=>{if(sheet.open)sheet.close()};
const navigation=()=>`<nav aria-label="Main">${[['learn','book','Learn'],['practice','practice','Practice'],['lab','chip','Lab'],['saved','saved','Saved']].map(([id,ico,title])=>btn('nav',I(ico,20)+'<span>'+title+'</span>',page===id?'selected':'',id,'',page===id?'aria-current="page"':'')).join('')}</nav>`;
function header(){
 return `<header class="top"><div class="bar wrap">${btn('nav','<img src="./assets/loop.svg" alt="" width="33" height="33">SkillLoop','brand','learn')}${navigation()}<div class="controls">${installButton()}<i class="divider"></i>${ib('search','search','Search workouts')}${btn('stats',I('flame',19,true)+streak(p),'streak','',plural(streak(p),'day')+' in a row · View activity')}${ib('settings','settings','Settings')}</div></div></header>`;
}
function daily(){
 const n=p.activity[day()]||0;
 return `<button class="daily" data-do="stats"><span class="goalring" style="--prog:${Math.min(100,pct(n,p.goal))}%">${I('target',19)}</span><span><b>Daily goal</b><small>${n} / ${p.goal} steps</small></span>${I('next',17)}</button>`;
}
function chooseSkill(){
 modal('Choose a skill',skills.map(a=>{
  const ws=a.sections.flatMap(s=>s.workouts);
  return btn('skill',badge(a)+`<span class="desc">${h(a.name)}<small>${plural(a.sections.length,'section')} · ${ws.filter(w=>complete(w,p)).length}/${ws.length} workouts</small></span>`+I(a===active()?'check':'next',18),'pick '+(a===active()?'active':''),a.id)
 }).join(''));
}
const skillButton=()=>btn('skills',badge(active())+'<span>'+active().name+'</span>'+I('down',20),'skillpick');
function sectionList(a){
 return a.sections.map(s=>btn('section',`<span class="smicon">${I(s.icon,21)}</span><span class="desc">${h(s.name)}<small>${s.level?s.level+' · ':''}${plural(s.workouts.length,'workout')}</small></span>${doneCount(s)===s.workouts.length?I('check',19):s===current()?I('next',18):''}`,'row '+(s===current()?'current':''),s.id,'',s===current()?'aria-current="true"':'')).join('');
}
function sidebar(){
 return `<aside>${skillButton()}${ib('install','download','Install app','','mobileInstall')}<div class="sidebody"><div class="sidetitle">Sections</div>${sectionList(active())}</div><div class="sidelower">${daily()}</div></aside>`;
}
function nextWork(s){
 const w=byId.get(p.recent[s.id]);
 return w&&!complete(w,p)&&!gate(w,p)?w:s.workouts.find(w=>!complete(w,p))||s.workouts[0];
}
const installButton=()=>btn('install',I('download',19)+'<span>Install app</span>','install','','Install app');
function hero(s){
 const a=skillFor(s),n=doneCount(s),l=s.workouts.length,w=nextWork(s),i=a.sections.indexOf(s)+1;
 const ratio=pct(s.workouts.reduce((t,w)=>t+count(w,p),0),s.workouts.reduce((t,w)=>t+w.cards.length,0));
 const what=gate(w,p)?'Take checkpoint':n===l?'Review section':count(w,p)?'Resume workout':n?'Next workout':'Start workout';
 return `<div class="hero ${s.skill}"><div class="art"></div><div class="herotext">
 <div class="eyebrow desksection">${s.level?s.level+' · ':''}Section ${i} of ${a.sections.length}</div>${btn('sections',(s.level?s.level+' · '+i+'/'+a.sections.length:'Section '+i+' of '+a.sections.length)+I('down',16),'eyebrow chooseSection','','Choose section')}<h1>${h(s.name)}</h1>
 <div class="progressinfo"><div class="tinycaption"><span>${n} of ${l} workouts</span><span>${ratio}%</span></div><div class="track" role="progressbar" aria-valuenow="${ratio}" aria-valuemin="0" aria-valuemax="100" aria-label="Section progress"><div style="width:${ratio}%"></div></div></div>
 ${btn(n===l?'mixed':'open',I('bolt',18,true)+what,'primary',w.id)}</div></div>`;
}
function node(w,selected=false,list=false){
 const n=count(w,p),all=w.cards.length,done=n===all,locked=gate(w,p),isCode=w.cards[0].kind==='lab';
 const ico=locked?'lock':done?'check':isCode?'code':'bolt';
 const state=locked?'locked':done?'done':selected?(n?'here partial':'here'):'';
 return btn('open',`<span class="ring" style="--prog:${pct(n,all)}%"><span>${I(ico,list?20:31,ico==='bolt'||ico==='lock')}</span></span><span class="nodecopy"><b>${h(w.title)}</b><small>${n}/${all}${list?' steps':''}</small></span>${list?I('next',17):''}`,'node '+state+(list?' linear':''),w.id,'',locked?'aria-description="Pass a checkpoint to unlock"':'');
}
function path(s){
 let markup='',group=[];const selected=nextWork(s),list=p.view==='list';
 const flush=()=>{if(group.length)markup+='<div class="nodes '+p.view+'">'+group.join('')+'</div>';group=[]};
 for (const [i,w] of s.workouts.entries()){
  if(s.gates.includes(i)){
   flush(); const id=s.id+'/'+i,passed=p.gates.includes(id);
   markup+='<div class="gate">'+btn('gate',I(passed?'check':'lock',16)+(passed?'Checkpoint passed':'Pass the test to unlock'),'subtle',id)+'</div>';
  }
  group.push(node(w,w===selected,list));
 }
 flush();return markup;
}
function learn(){
 const s=current(),a=active(),i=a.sections.indexOf(s),next=a.sections[i+1];
 return `<main class="layout wrap">${sidebar()}<section class="workspace">

 ${hero(s)}
 ${(['training','finetune'].includes(a.id)||s.id==='llm')?btn('nav',I('chip',23)+'<span class="desc">Train a tiny Transformer<small>Compare full fine-tuning, LoRA and QLoRA on your device.</small></span>','studio-link','lab'):''}
 <div class="heading"><h2>Workouts</h2><div class="views">${ib('grid','grid','Grid view','',p.view==='grid'?'chosen':'',18)}${ib('list','list','List view','',p.view==='list'?'chosen':'',20)}</div></div>
 ${path(s)}<div class="pathend">${next?btn('section','Next section','subtle',next.id):btn('skills','Explore skills','subtle')}</div>
 ${refs(s)}</section></main>`;
}
function pool(s){return s.workouts.filter(w=>!gate(w,p)).flatMap(w=>w.cards.filter(c=>c.kind==='check'||c.kind==='lab'))}
function practice(){
 const s=current(),due=pending(p),miss=due.filter(id=>!p.review[id].level),all=pool(s),labs=workouts.filter(w=>!gate(w,p)&&w.cards.some(c=>c.kind==='lab'));
 return `<main class="wrap narrow"><div class="line"><h1>Practice</h1>${ib('stats','chart','View activity')}</div>
 ${btn('scope',I('layers',19)+h(active().name)+' · '+h(s.name)+I('down',18),'scope')}
 <div class="drill"><div class="eyebrow">Quick practice</div><h2>${h(s.name)}</h2><p>${plural(Math.min(5,all.length),'challenge')} from this section, shuffled each time.</p>${btn('mixed',I('practice')+'Start practice','primary')}</div>
 <div class="picklist">${btn('due',I('timer',24)+'<span class="desc">Due for review<small>'+plural(due.length,'step')+' due today</small></span>'+I('next'),'pick')}
 ${btn('miss',I('pulse',24)+'<span class="desc">Mistakes<small>'+plural(miss.length,'step')+' to retry</small></span>'+I('next'),'pick')}
 ${btn('labs',I('code',24)+'<span class="desc">Coding labs<small>'+labs.length+' Python challenges</small></span>'+I('next'),'pick')}</div>
 <p class="fine">Correct answers return after 1, 3, 7, 14 and 30 days. Missed questions are available right away. Practice scores are separate from your workout path.</p></main>`;
}
function saved(){
 const ids=[...new Set([...p.saved,...Object.keys(p.notes)])];
 return `<main class="wrap narrow"><h1>Saved</h1>${ids.length?'<div class="picklist">'+ids.map(id=>{
  const c=cardById.get(id),w=byId.get(c.workout);
  return btn('savedcard',I(p.saved.includes(id)?'saved':'pen',21,true)+`<span class="desc">${h(c.title||c.prompt)}<small>${h(w.title)} · Step ${w.cards.indexOf(c)+1}${p.notes[id]?'<br>'+h(p.notes[id]):''}</small></span>`+I('next',18),'pick',id);
 }).join('')+'</div>':`<div class="empty">${I('saved',40)}<h2>Keep a step for later</h2><p>Tap the bookmark in a workout to save a lesson, question or coding task here. Your notes appear here too.</p>${btn('nav','Browse workouts','primary','learn')}</div>`}</main>`;
}
function render(scroll=false){
 if(session){renderSession(scroll);return}
 document.title='SkillLoop · '+(page==='learn'?current().name:page==='practice'?'Practice':page==='lab'?'Training lab':'Saved');
 document.body.classList.remove('working');
 root.innerHTML=header()+(warning?'<p class="warning">'+h(warning)+'</p>':'')+(page==='learn'?learn():page==='practice'?practice():page==='lab'?studio():saved());
 if(page==='lab')mountStudio();
 if(scroll)window.scrollTo(0,0);
}
function selectSection(id){
 p.section=id;page='learn';if(location.hash==='#lab')history.replaceState(null,'',location.pathname+location.search);save();close();render(true);
}
function searchResults(query){
 const words=query.toLowerCase().trim().split(/\s+/);
 const matches=workouts.filter(w=>{
  const s=sectionFor(w.section),hay=(w.title+' '+s.name+' '+skillFor(s).name).toLowerCase();
  return words.every(word=>hay.includes(word));
 });
 return matches.length?matches.map(w=>btn('open',I(gate(w,p)?'lock':w.cards[0].kind==='lab'?'code':'bolt',18)+`<span class="desc">${h(w.title)}<small>${h(sectionFor(w.section).name)} · ${h(skillFor(sectionFor(w.section)).name)}</small></span>`+I('next',17),'pick',w.id)).join(''):'<p>No match. Try “Graders”, “Python” or “RAG”.</p>';
}
function stats(){
 const today=p.activity[day()]||0;
 modal('Your activity',`<div class="metrics"><div><b>${streak(p)}</b>Day streak</div><div><b>${workouts.filter(w=>complete(w,p)).length}</b>Workouts</div><div><b>${p.done.length}</b>Steps</div></div>
 <h3>Last 7 days</h3><div class="week">${Array.from({length:7},(_,i)=>{
  const n=p.activity[day(i-6)]||0;
  return `<div><small>${new Date(day(i-6)+'T12:00').toLocaleDateString('en',{weekday:'short'})}</small><b class="${n>=p.goal?'met':n?'some':''}">${n}</b></div>`;
 }).join('')}</div><h3>Daily goal</h3><div class="choices goals">${[3,5,10,15].map(n=>btn('goal',n+' steps',p.goal===n?'chosen':'',n)).join('')}</div>
 <p class="fine">You’ve completed ${plural(today,'step')} today. Finish a new step or answer a practice question correctly to keep your streak.</p>`);
}
function settings(){
 modal('Settings',`<p>Progress, notes and code stay in this browser. Export a backup before clearing site data or moving to another phone.</p>
 ${btn('install',I('download')+'Install app','pick')}${btn('stats',I('target')+'Daily goal and activity','pick')}
 ${btn('export',I('download')+'Export progress','pick')}${btn('import',I('copy')+'Import progress','pick')}
 <div class="fine">SkillLoop · ${skills.length} skills · ${workouts.length} workouts<br>Original study material with linked section references. Written answers are self-assessed. Python runs in a separate worker on your device. Run only code you trust.</div>
 <a class="notice" href="./notices.txt" target="_blank" rel="noopener">Licences and credits</a>`);
}
let offline='Checking offline availability…';
function install(){
 const standalone=window.matchMedia('(display-mode: standalone)').matches||navigator.standalone||window.installedHere;
 modal(standalone?'App installed':'Install SkillLoop',`<div class="installhead"><img src="./assets/icon-192.png" alt="" width="62" height="62"><div><b>SkillLoop</b><small id="offstatus">${offline}</small></div></div>
 ${standalone?'<p>SkillLoop is available from your home screen.</p>':`${window.installPrompt?btn('prompt',I('download')+'Install now','primary wide'):''}
 <h3>Android · Chrome</h3><p>Open this page in Chrome. Tap the three-dot menu and choose <b>Add to Home screen</b> or <b>Install app</b>. Confirm Install if prompted.</p>
 <h3>iPhone · Safari</h3><p>Open this page in Safari. Tap Share, choose <b>Add to Home Screen</b>, enable Open as Web App if shown, then tap Add.</p>`}
 <p class="fine">Open the app once online and wait for offline readiness. External reference links and sign-in need a connection. Back up your progress before changing browsers.</p>`);
}
function backup(){
 const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(p)],{type:'application/json'}));a.href=u;a.download='skillloop-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
}
$('#importer').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>8000000)throw Error();proposal=restore(JSON.parse(await file.text()));
 modal('Import progress?',`<p>This backup has ${plural(proposal.done.length,'completed step')}. Importing replaces the progress, saved steps and notes on this device.</p><div class="actions">${btn('close','Cancel','subtle')}${btn('restore','Import backup','primary')}</div>`)}
 catch{notify('Choose a valid SkillLoop JSON backup under 8 MB.')}
};

const card=()=>session.items[session.at];
const phase=()=>session.states[session.at];
let returnY=0;
function start(items,mode,title,index=0,info={}){
 if(!items.length){notify('No questions are waiting. Try a quick practice set.');return}
 close();stopCode();if(!session)returnY=window.scrollY;
 session={mode,title,items,at:index,states:items.map(c=>({choices:c.choices?shuffle(c.choices):[],tab:'Task',text:p.drafts[c.id]||'',passed:false})),...info};
 if(!history.state?.work)history.pushState({work:true},'',location.pathname+location.search+'#workout');
 render(true);
}
function showGate(id){
 const [sid,n]=id.split('/'),s=sectionFor(sid),i=Number(n),qs=gateQuiz(s,i);
 const earlier=s.gates.find(g=>g<i&&!p.gates.includes(sid+'/'+g));
 if(earlier)return showGate(sid+'/'+earlier);
 const passed=p.gates.includes(id);
 modal('Section checkpoint',`<h3>${h(s.name)}</h3><p>Answer at least ${Math.ceil(qs.length*.8)} of ${qs.length} questions correctly on your first try to unlock the next group of workouts. You can repeat this test anytime.</p>
 ${btn('test',passed?'Retake test':'Start test','primary wide',id)}${btn('section','Review section','subtle wide',sid)}`);
}
function openWorkout(w,at){
 const lock=gate(w,p);
 if(lock)return showGate(w.section+'/'+lock);
 p.section=w.section;p.recent[w.section]=w.id;save();
 start(w.cards,'workout',w.title,at??Math.max(0,w.cards.findIndex(c=>!p.done.includes(c.id))),{work:w});
}
function dismiss(){
 close();stopCode();session=null;render();window.scrollTo(0,returnY);
}
function leave(){
 if(history.state?.work)history.back();else dismiss();
}
window.addEventListener('popstate',()=>{if(session)dismiss();else if(location.hash==='#workout')history.replaceState(null,'',location.pathname+location.search)});
function example(text){
 return text?`<div class="example"><div>${btn('copy',I('copy',15)+'Copy','copy')}</div><pre>${h(text)}</pre></div>`:'';
}
function stepTop(c){
 const s=session,saved=p.saved.includes(c.id);
 const ticks=s.items.map((v,i)=>`<span class="${i===s.at?'active ':''}${s.states[i].passed||s.mode==='workout'&&p.done.includes(v.id)?'done':s.states[i].ended?'miss':''}"></span>`).join('');
 return `<div class="stephead"><div class="stepbar">${ib(s.at&&s.mode!=='test'?'previous':'leave','back',s.at&&s.mode!=='test'?'Previous step':'Leave workout','','',25)}<div class="stepcenter"><h1>${h(s.title)}</h1><div class="ticks" aria-label="Step ${s.at+1} of ${s.items.length}">${ticks}</div></div>${ib('leave','close','Close workout','','',24)}</div></div>
 <div class="stepmeta"><span class="tag">${h(c.tag||({lab:'Coding',write:'Test yourself',check:s.mode==='test'?'Checkpoint':'Quick check'})[c.kind])}</span><span class="stepnum">${s.at+1} / ${s.items.length}</span><div class="grow"></div>${ib('note','pen','Your notes','',p.notes[c.id]?'mint':'',19)}${ib('bookmark','saved',saved?'Remove bookmark':'Save step','',saved?'mint':'',20,saved)}</div>`;
}
function readView(c){
 return `<h2>${h(c.title)}</h2><div class="prose">${h(c.body)}</div>${example(c.example)}`;
}
function questionView(c,st){
 const choices=st.choices.map((v,i)=>{
  const correct=v===c.choices[0],chosen=st.pick===i;
  const cls=st.ended?(correct?'good':chosen?'bad':''):chosen?'chosen':'';
  return btn('choose',`<span class="letter">${String.fromCharCode(65+i)}</span><span>${h(v)}</span>`+(st.ended&&(correct||chosen)?I(correct?'check':'close',19):''),'option '+cls,i,'',st.ended?'disabled':'aria-pressed="'+chosen+'"');
 }).join('');
 return `<h2 class="prompt">${h(c.prompt)}</h2>${example(c.example)}${c.kind==='write'?`<label class="write"><span>Your answer</span><textarea id="answer" rows="5" maxlength="6000" placeholder="Type your answer…" ${st.revealed?'readonly':''}>${h(st.text)}</textarea></label>`:('<div class="optionlist">'+choices+'</div>')}
 ${st.ended||st.revealed?`<div role="status" class="feedback ${st.passed?'good':st.ended?'bad':'ref'}"><b>${st.revealed?'Compare with this answer':st.passed?'Correct':'Not quite'}</b><p>${h(c.why)}</p>${st.revealed&&!st.ended?'<small>Self-check · Did you cover the key idea?</small>':''}</div>`:''}`;
}
function labView(c,st){
 const tabs='<div class="tabs">'+['Task','Code','Output'].map(t=>btn('tab',t,st.tab===t?'chosen':'',t)).join('')+'</div>';
 let body;
 if(st.tab==='Task'){
  body=`<h2>${h(c.title)}</h2><div class="prose">${h(c.prompt)}</div><h3>Example cases</h3>${example(c.cases.slice(0,3).map(([args,v])=>c.name+'('+args.map(pythonValue).join(', ')+') → '+pythonValue(v)).join('\n'))}<p class="fine">Write a function that returns the result. Run all ${c.cases.length} tests to complete this step.</p>`;
 }else if(st.tab==='Code'){
  body=`<div class="editor"><div><span>main.py</span>${btn('resetcode','Reset','textbtn')}</div><textarea id="editor" aria-label="Python code" wrap="off" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" maxlength="32000">${h(st.hasEdited||Object.hasOwn(p.drafts,c.id)?st.text:c.starter)}</textarea><div class="edittools">${['    ',':','(',')','[',']','=','_','"'].map(ch=>btn('insert',ch==='    '?'Indent':h(ch),'textbtn',ch)).join('')}</div></div>
   <p class="fine">Python 3.12 · Standard library · Runs on this device. Use only trusted code.</p>${st.runs?btn('solution',I('book',17)+'View solution','textbtn'):''}`;
 }else{
  const result=st.result;
  body=st.running?`<div class="empty" role="status"><div class="spinner"></div><p id="running">${st.ready?'Running tests…':'Starting Python…'}</p></div>`:
   st.error?`<div class="feedback bad"><b>Couldn’t run this code</b><pre>${h(st.error)}</pre></div>`:
   !result?'<div class="empty"><p>Run your code to see the test results.</p></div>':
   `<h2 class="${st.passed?'mint':''}">${result.rows.filter(r=>r.ok).length} of ${c.cases.length} tests passed</h2>
    ${result.log?example(result.log):''}<div class="cases">${result.rows.map((r,i)=>`<details ${r.ok?'':'open'}><summary class="${r.ok?'mint':'coral'}">${I(r.ok?'check':'close',17)} Test ${i+1} · ${r.ok?'Passed':'Failed'}</summary><pre>${h(c.name+'('+r.given+')\nExpected  '+r.expected+'\nReceived  '+r.actual)}</pre></details>`).join('')}</div>`;
  if(st.runs&&!st.running)body+=btn('solution',I('book',17)+'View solution','textbtn');
 }
 return tabs+body;
}
function footer(c,st){
 const s=session,last=s.at===s.items.length-1;
 const next=btn('next',last?'Finish':'Next','primary');
 const skip=btn('skip','Skip','subtle');
 const hint=ib('hint','bulb','Hint','','help',22);
 let buttons='';
 if(c.kind==='read')buttons=ib('refs','book','Section references','','help')+btn('note',I('pen',18)+'Note','subtle note')+next;
 else if(c.kind==='lab'){
  buttons=hint+(st.running?btn('stop','Stop','subtle'):st.tab==='Task'?btn('tab','Give it a try','primary','Code')+skip:st.tab==='Code'?btn('run',I('play',16,true)+'Run tests','primary')+skip:st.passed?btn('tab','Code','subtle','Code')+next:btn('tab','Edit code','primary','Code')+skip);
 }else if(st.ended)buttons=(st.passed||s.mode==='test'?'':btn('retry','Try again','subtle'))+next;
 else if(st.revealed)buttons=btn('selfno','Needs work','subtle')+btn('selfyes','I got it','primary');
 else buttons=(s.mode==='test'?'':hint)+btn(c.kind==='check'?'check':'compare',c.kind==='check'?'Check answer':'Compare answer','primary','', '',(c.kind==='check'?st.pick==null:!st.text.trim())?'disabled':'')+skip;
 return '<div class="stepfoot"><div>'+buttons+'</div></div>';
}
function renderSession(scroll=true){
 document.body.classList.add('working');document.title=session.title+' · SkillLoop';
 if(session.finished)return summary();
 const c=card(),st=phase(),w=byId.get(c.workout);
 root.innerHTML=`<main class="reader">${stepTop(c)}<article>${c.kind==='read'?readView(c):c.kind==='lab'?labView(c,st):questionView(c,st)}
 ${c.kind==='lab'&&st.tab!=='Task'?'':refs(sectionFor(w.section))}</article>${footer(c,st)}</main>`;
 if(scroll)window.scrollTo(0,0);
 if(!scroll&&$('.feedback'))$('.feedback').scrollIntoView({block:'nearest',behavior:'smooth'});
}
function grade(ok){
 const c=card(),st=phase();
 if(st.ended)return;
 st.passed=ok;st.ended=true;st.first??=ok;
 record(p,c,ok,session.mode);save();
}
function advance(skip=false){
 const c=card(),st=phase();stopCode();
 if(!skip&&c.kind==='read'&&!st.ended)grade(true);
 if(skip){st.skipped=true;st.first??=false;if(c.kind!=='read'&&!st.ended)grade(false)}
 if(session.at===session.items.length-1){session.finished=true;return summary()}
 session.at++;renderSession();
}
function summary(){
 const s=session,w=s.work;
 let right=s.states.filter(v=>v.first).length,n=s.items.length;
 const test=s.mode==='test',done=w?complete(w,p):test?right>=Math.ceil(n*.8):right===n;
 const misses=s.states.flatMap((v,i)=>!v.passed?[s.items[i]]:[]);
 if(test&&done&&!p.gates.includes(s.gate)){p.gates.push(s.gate);save()}
 const title=w?done?'Workout complete':'Progress saved':test?done?'Checkpoint passed':'Keep practising':'Practice complete';
 let text=w?count(w,p)+' of '+n+' steps completed.':right+' of '+n+' correct on the first try.';
 if(test)text+=done?' The next group is open.':' You need '+Math.ceil(n*.8)+' correct to pass.';
 const section=w&&sectionFor(w.section);
 const next=w&&nextWork(section);
 const extra=w&&!done?btn('resume','Finish remaining steps','primary wide',w.id):w&&done&&next&&!complete(next,p)?btn('open','Next workout','primary wide',next.id):test&&!done?btn('test','Retry checkpoint','primary wide',s.gate):!w&&!test&&misses.length?btn('retryset','Review missed steps','primary wide'):'';
 root.innerHTML=`<main class="summary"><div><span class="seal">${I(done?'check':'bolt',43,!done)}</span><h1>${title}</h1><p>${text}</p>${extra}${btn('leave',page==='learn'?'Back to section':page==='saved'?'Back to saved':page==='lab'?'Back to lab':'Back to practice',extra?'subtle wide':'primary wide')}</div></main>`;window.scrollTo(0,0);
}
function stopCode(){
 clearTimeout(deadline);if(worker)worker.terminate();worker=null;
 if(session&&phase())phase().running=false;
}
function runLab(){
 stopCode();const c=card(),st=phase();st.tab='Output';st.running=true;st.ready=false;st.error='';st.result=null;st.runs=(st.runs||0)+1;st.passed=false;st.ended=false;
 renderSession();
 const failed=msg=>{stopCode();st.error=msg;renderSession()};
 try{
  worker=new Worker('./python-worker.js');
  deadline=setTimeout(()=>failed('Python took too long to load. Reconnect and try again.'),45000);
  worker.onerror=()=>failed('Python was unable to start. Reopen the app while connected and try again.');
  worker.onmessage=({data})=>{
   if(data.ready){st.ready=true;if($('#running'))$('#running').textContent='Running tests…';clearTimeout(deadline);deadline=setTimeout(()=>failed('Time limit reached. Check for a loop without a stopping condition.'),4500);return}
   if(data.error)return failed(data.error);
   if(!Array.isArray(data.result?.rows)||data.result.rows.length!==c.cases.length)return failed('The run did not return all test results.');
   stopCode();st.result=data.result;grade(st.result.rows.every(r=>r.ok===true));renderSession();
  };
  worker.postMessage(testsFor(c,st.hasEdited||Object.hasOwn(p.drafts,c.id)?st.text:c.starter));
 }catch{failed('The browser could not start Python. Try a supported browser with WebAssembly enabled.')}
}

const showSections=()=>modal('Choose a section',skillButton()+sectionList(active()));
const select=a=>{const sid=a.sections.find(s=>p.recent[s.id]&&doneCount(s)<s.workouts.length)?.id||a.sections[0].id;selectSection(sid)};
const practiceSet=ids=>ids.slice(0,10).map(id=>cardById.get(id));
const actions={
 close,settings,stats,install,skills:chooseSkill,sections:showSections,scope:showSections,
 skill:id=>{const a=skills.find(a=>a.id===id);if(page==='practice'){p.section=a.sections[0].id;save();render();showSections()}else select(a)},
 section:id=>{if(page==='practice'){close();p.section=id;save();render(true)}else selectSection(id)},
 nav:id=>{page=id;close();history.replaceState(null,'',location.pathname+location.search+(id==='lab'?'#lab':''));render(true)},
 grid:()=>{p.view='grid';save();render()},list:()=>{p.view='list';save();render()},
 open:id=>openWorkout(byId.get(id)),resume:id=>openWorkout(byId.get(id)),
 gate:showGate,
 test:id=>{const [sid,n]=id.split('/');p.section=sid;save();start(gateQuiz(current(),Number(n)),'test','Section checkpoint',0,{gate:id})},
 mixed:()=>start(shuffle(pool(current())).slice(0,5),'practice',current().name),
 due:()=>start(practiceSet(pending(p)),'practice','Due for review'),
 miss:()=>start(practiceSet(pending(p).filter(id=>!p.review[id].level)),'practice','Mistakes'),
 labs:()=>modal('Coding labs',workouts.filter(w=>!gate(w,p)&&w.cards.some(c=>c.kind==='lab')).map(w=>btn('savedcard',I('code',20)+'<span class="desc">'+h(w.cards.find(c=>c.kind==='lab').title)+'<small>'+h(sectionFor(w.section).name)+'</small></span>'+I('next',17),'pick',w.cards.find(c=>c.kind==='lab').id)).join('')),
 savedcard:id=>{const c=cardById.get(id),w=byId.get(c.workout);openWorkout(w,w.cards.indexOf(c))},
 search:()=>{modal('Find a workout','<input id="search" type="search" placeholder="Search skills, sections and workouts" autocomplete="off" aria-label="Search"><div id="results">'+searchResults('')+'</div>','search');$('#search').focus()},
 goal:id=>{p.goal=Number(id);save();render();stats()},
 export:backup,import:()=>$('#importer').click(),restore:()=>{p=proposal;proposal=null;save();close();render(true);notify('Backup imported')},
 prompt:async()=>{if(!window.installPrompt)return install();try{const e=window.installPrompt;window.installPrompt=null;await e.prompt();const {outcome}=await e.userChoice;if(outcome==='accepted'){close();notify('Installation requested')}else install()}catch{install()}},
 leave,previous:()=>{stopCode();session.at=Math.max(0,session.at-1);renderSession()},
 choose:id=>{phase().pick=Number(id);renderSession(false)},
 check:()=>{const st=phase();grade(st.choices[st.pick]===card().choices[0]);renderSession(false)},
 compare:()=>{phase().revealed=true;renderSession(false)},
 selfyes:()=>{grade(true);advance()},selfno:()=>{grade(false);advance()},
 retry:()=>{const st=phase();st.ended=false;st.revealed=false;st.pick=null;st.skipped=false;renderSession()},
 retryset:()=>start(session.items.filter((c,i)=>!session.states[i].passed),'practice','Review missed steps'),
 next:()=>advance(),skip:()=>advance(true),
 bookmark:()=>{const id=card().id;if(p.saved.includes(id))p.saved=p.saved.filter(k=>k!==id);else p.saved.unshift(id);save();renderSession(false);notify(p.saved.includes(id)?'Step saved':'Bookmark removed')},
 note:()=>{modal('Your note',`<textarea id="note" rows="6" maxlength="4000" placeholder="What do you want to remember?">${h(p.notes[card().id])}</textarea><div class="actions">${btn('close','Cancel','subtle')}${btn('savenote','Save note','primary')}</div>`);$('#note').focus()},
 savenote:()=>{const id=card().id,text=$('#note').value.trim();if(text)p.notes[id]=text;else delete p.notes[id];save();close();renderSession(false);notify(text?'Note saved':'Note removed')},
 refs:()=>modal('Section references',refs(sectionFor(byId.get(card().workout).section)).replace('<details','<details open')),
 hint:()=>{const c=card(),w=byId.get(c.workout);const r=w.cards.slice(0,w.cards.indexOf(c)).reverse().find(x=>x.kind==='read');
 modal('Hint',c.kind==='lab'?'<p>'+h(c.hint)+'</p>':r?'<h3>'+h(r.title)+'</h3><div class="prose">'+h(r.body)+'</div>'+example(r.example):'<p>'+h(c.why)+'</p>')},
 tab:id=>{if(phase().running)return;phase().tab=id;renderSession()},
 run:runLab,stop:()=>{stopCode();phase().error='Run stopped. Edit your code to try again.';renderSession()},
 resetcode:()=>modal('Reset this code?',`<p>Your edits to this problem will be replaced with its starter code.</p><div class="actions">${btn('close','Cancel','subtle')}${btn('confirmreset','Reset code','primary')}</div>`),
 confirmreset:()=>{close();phase().text=card().starter;delete p.drafts[card().id];phase().result=null;phase().error='';save();renderSession()},
 solution:()=>{const c=card();modal('One solution','<p>'+h(c.hint)+'</p>'+example('def '+c.name+'('+c.args+'):\n'+c.solution))},
 insert:ch=>{const el=$('#editor');el.setRangeText(ch,el.selectionStart,el.selectionEnd,'end');el.focus();el.dispatchEvent(new Event('input',{bubbles:true}))},
 copy:async(_,b)=>{const v=b.closest('.example').querySelector('pre').textContent;try{await navigator.clipboard.writeText(v);notify('Copied')}catch{const r=document.createRange();r.selectNodeContents(b.closest('.example').querySelector('pre'));const sel=getSelection();sel.removeAllRanges();sel.addRange(r);notify('Text selected. Choose Copy.')}}
};
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-do]');if(!b||b.disabled)return;
 actions[b.dataset.do]?.(b.dataset.id,b)
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='search')$('#results').innerHTML=searchResults(el.value);
 if(el.id==='editor'||el.id==='answer'){
  const st=phase();st.hasEdited=true;st.text=p.drafts[card().id]=el.value;
  if(el.id==='answer')$('[data-do="compare"]').disabled=!el.value.trim();
  else{st.result=null;st.error='';st.passed=false;st.ended=false}
  save();
 }
});
document.addEventListener('keydown',e=>{
 if(sheet.open)return;
 if(e.target.id==='editor'&&e.key==='Tab'&&!e.shiftKey){e.preventDefault();actions.insert('    ')}
 if(e.target.id==='editor'&&e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();runLab()}
 if(e.key==='Escape'&&session)leave();
 if(!session&&!e.target.matches('textarea,input,select')&&e.key==='/'&&!e.metaKey&&!e.ctrlKey){e.preventDefault();actions.search()}
});
sheet.addEventListener('click',e=>{if(e.target===sheet){const r=sheet.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
window.addEventListener('storage',e=>{if(!session&&!sheet.open&&e.key===key&&e.newValue){try{p=restore(JSON.parse(e.newValue));render()}catch{}}});
function statusText(t){offline=t;if($('#offstatus'))$('#offstatus').textContent=t}
if('serviceWorker' in navigator){
 navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.offline)statusText(e.data.offline)});
 navigator.serviceWorker.register('./sw.js').then(async()=>{
   const reg=await navigator.serviceWorker.ready;reg.active?.postMessage('status');
 }).catch(()=>statusText('Offline storage unavailable in this browser.'));
 setTimeout(()=>{if(offline.startsWith('Checking'))statusText('Open online to finish offline setup.')},20000)
}else statusText('This browser requires a connection.');
connectStudio(selectSection);
window.addEventListener('hashchange',()=>{if(!session&&location.hash==='#lab'){page='lab';close();render(true)}});
if(location.hash==='#workout')history.replaceState(null,'',location.pathname+location.search);
render();

