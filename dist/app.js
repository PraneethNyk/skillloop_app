import {transfer,mountTransfer} from './transfer.js';
import {builderLab,mountBuilder} from './build-lab.js';
import {studio,connectStudio,mountStudio} from './studio.js';
import {skills,sections,workouts,byId,cardById,cards,sources} from './catalog.js';
import {blank,restore,day,streak,count,complete,record,gate,pending,shuffle,gateQuiz} from './progress.js';
import {icon as I} from './icons.js';
import {stages,descriptions,studyLabels,projectLabels,studyHints,projectHints,reference} from './mastery.js';
import {companion,notebook} from './notebooks.js';
import {reviewReady} from './progress.js';
import {experimentFor,testsFor,pythonValue} from './grading.js';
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
const navActive=id=>page===id||((page==='builder'||page==='transfer')&&id==='lab');
const navigation=()=>`<nav aria-label="Main">${[['learn','book','Learn'],['practice','practice','Practice'],['lab','chip','Lab'],['saved','saved','Saved']].map(([id,ico,title])=>btn('nav',I(ico,20)+'<span>'+title+'</span>',navActive(id)?'selected':'',id,'',navActive(id)?'aria-current="page"':'')).join('')}</nav>`;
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
 const n=count(w,p),all=w.cards.length,done=n===all,locked=gate(w,p),isCode=w.cards.some(v=>v.kind==='lab'&&v.id.endsWith('/0'));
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
 ${btn('guide',I('layers',19)+'<span class="desc">Six stages per workout<small>From first principles to a section project</small></span>'+I('next',16),'guidebtn')}
 ${a.id==='builder'?btn('nav',I('chip',24)+'<span class="desc">Model workshop<small>Train a decoder, run tools and test the complete system.</small></span>','studio-link','builder')+btn('nav',I('target',24)+'<span class="desc">From a blank file<small>Build a new model and harness. Compare 90 test runs.</small></span>','studio-link gb-feature','transfer'):['llm','pre','fullft','serving'].includes(s.id)?btn('section',I('layers',23)+'<span class="desc">Build a GPT from scratch<small>New chapter · From corpus to model and tool harness</small></span>','studio-link gb-feature','corpus'):''}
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
 return `<main class="wrap narrow"><h1>Saved</h1>${logbook()}<h2>Bookmarks &amp; notes</h2>${ids.length?'<div class="picklist">'+ids.map(id=>{
  const c=cardById.get(id),w=byId.get(c.workout);
  return btn('savedcard',I(p.saved.includes(id)?'saved':'pen',21,true)+`<span class="desc">${h(c.title||c.prompt)}<small>${h(w.title)} · Step ${w.cards.indexOf(c)+1}${p.notes[id]?'<br>'+h(p.notes[id]):''}</small></span>`+I('next',18),'pick',id);
 }).join('')+'</div>':`<div class="empty">${I('saved',40)}<h2>Keep a step for later</h2><p>Tap the bookmark in a workout to save a lesson, question or coding task here. Your notes appear here too.</p>${btn('nav','Browse workouts','primary','learn')}</div>`}</main>`;
}
function render(scroll=false){
 if(session){renderSession(scroll);return}
 document.title='SkillLoop · '+(page==='learn'?current().name:page==='practice'?'Practice':page==='lab'?'Training lab':page==='transfer'?'Build challenge':page==='builder'?'Model workshop':'Saved');
 document.body.classList.remove('working');
 root.innerHTML=header()+(warning?'<p class="warning">'+h(warning)+'</p>':'')+(page==='learn'?learn():page==='practice'?practice():page==='lab'?studio():page==='transfer'?transfer(active().id==='builder'?p.section:'corpus'):page==='builder'?builderLab(active().id==='builder'?p.section:'corpus'):saved());
 if(page==='lab')mountStudio();
 if(page==='builder')mountBuilder();
 if(page==='transfer')mountTransfer();
 if(scroll)window.scrollTo(0,0);
}
function selectSection(id){
 p.section=id;page='learn';history.replaceState(null,'',location.pathname+location.search+(current().skill==='builder'?'#build-gpt/'+id:''));save();close();render(true);
}
function searchResults(query){
 const words=query.toLowerCase().trim().split(/\s+/);
 const matches=workouts.filter(w=>{
  const s=sectionFor(w.section),hay=(w.title+' '+s.name+' '+skillFor(s).name+' '+(companion(w)?.name||'')+(s.skill==='builder'?' GPT-6.3 GPT 6.3 Astra harness':'')).toLowerCase();
  return words.every(word=>hay.includes(word));
 });
 return matches.length?matches.map(w=>btn('open',I(gate(w,p)?'lock':w.cards.some(v=>v.kind==='lab'&&v.id.endsWith('/0'))?'code':'bolt',18)+`<span class="desc">${h(w.title)}<small>${h(sectionFor(w.section).name)} · ${h(skillFor(sectionFor(w.section)).name)}</small></span>`+I('next',17),'pick',w.id)).join(''):'<p>No match. Try “Graders”, “Python” or “RAG”.</p>';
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
 try{if(file.size>48000000)throw Error();proposal=restore(JSON.parse(await file.text()));
 modal('Import progress?',`<p>This backup has ${plural(proposal.done.length,'completed step')}. Importing replaces the progress, saved steps and notes on this device.</p><div class="actions">${btn('close','Cancel','subtle')}${btn('restore','Import backup','primary')}</div>`)}
 catch{notify('Choose a valid SkillLoop JSON backup under 48 MB.')}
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
function downloadText(name,body,type){
 const a=document.createElement('a'),url=URL.createObjectURL(new Blob([body],{type}));
 a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function projectGuide(){
 const s=current(), last=s.workouts.at(-1).cards.at(-1);
 modal(s.name,`<p>${h(s.intro)}</p><div class="milestones">${stages.map((v,i)=>`<div><span>${i+1}</span><div><b>${v}</b><p>${descriptions[i]}</p></div></div>`).join('')}</div>
 <div class="box study"><div class="kicker">Section project</div><p>${h(s.project)}</p><small>Complete the project in the final workout. Your notes and research stay on this device.</small></div>
 ${btn('open','Continue learning','primary wide',nextWork(s).id)}${btn('savedcard',p.done.includes(last.id)?'Review project':'Open project brief','subtle wide',last.id)}${refs(s)}`);
}
function notebookButton(w,allowRef=false){
 const title=companion(w)?.name||'Python';
 return `<div class="booktools">${btn('notebook',I('download',17)+title+' notebook','textbtn',w.id)}${allowRef?btn('solvedbook','Worked copy','textbtn',w.id):''}</div>`;
}
function experimentId(c){
 return c.study?c.id:c.workout+'/research';
}
function bench(c,st){
 const code=cardById.get(c.experiment),entry=p.journal[experimentId(c)]||{};
 const input=entry.input??JSON.stringify(code.cases[0][0]), result=st.trace;
 const draft=!!p.drafts[code.id]?.trim();
 return `<section class="box bench"><div class="kicker">${I('code',17)} Test a variation</div>
 <p>${h(code.prompt)}</p>
 <div class="samplebar">${code.cases.slice(0,4).map((pair,i)=>btn('sample','Case '+(i+1),JSON.stringify(pair[0])===input?'chosen':'',i)).join('')}</div>
 <label>Arguments for <code>${h(code.name+'('+code.args+')')}</code>
 <textarea id="trial" aria-label="Experiment arguments" rows="2" spellcheck="false" maxlength="2500" ${st.running?'readonly':''}>${h(input)}</textarea></label>
 <small>Use a JSON list of arguments. Keep the outer brackets. Change one value and predict the result before running.</small>
 <div class="bench-actions">${st.running?btn('stop','Stop run','subtle'):btn('trace',I('play',15,true)+'Run reference','subtle')+(draft?btn('comparecode','Compare my code','textbtn'):'')}</div>
 ${st.running?'<p id="running" role="status">Starting Python…</p>':''}
 ${st.error?'<div class="feedback bad" role="alert">'+h(st.error)+'</div>':''}
 ${entry.observed?`<div class="observed" role="status"><b>Last observation</b><pre>${h(entry.observed)}</pre></div>`:''}
 ${result?.steps?.length?`<details class="trace" open><summary>Reference trace · first ${result.steps.length} events</summary><small>Each line shows the state just before it runs.</small><pre>${h(result.steps.join('\n\n'))}</pre></details>`:''}
 </section>`;
}
function caseStudy(c,open=false){
 const f=c.fieldwork;
 if(!f)return '';
 return `<details class="reopen box study" ${open?'open':''}><summary>${h(f.title)}</summary><div class="kicker">Section case study · illustrative</div><p>${h(f.example)}</p><b>How to investigate</b><p>${h(f.extension)}</p></details>`;
}
function studyView(c,st,w){
 const entry=p.journal[c.id]||{},labels=c.project?projectLabels:studyLabels,hints=c.project?projectHints:studyHints;
 const reviewing=st.revealed, signed=entry.signed&&p.done.includes(c.id);
 return `<div class="kicker">${c.project?'Section project · '+h(sectionFor(w.section).name):'Independent investigation'}</div>
 <h2 class="prompt researchq">${h(c.prompt)}</h2>
 ${c.project?`<div class="box"><b>Connect the section</b><p>${h(sectionFor(w.section).intro)}</p></div>`:`<div class="box"><b>Suggested method</b><p>${h(c.why)}</p><small>The small code exercise tests a mechanism. Use a separate experiment for claims about real systems.</small></div>`}
 ${!reviewing?caseStudy(c):''}${!c.project&&!reviewing?`<details class="reopen" ${st.showBench?'open':''}><summary>Experiment with your code</summary>${bench(c,st)}</details>`:''}
 ${entry.observed&&reviewing?`<div class="observed"><b>Recorded observation</b><pre>${h(entry.observed)}</pre></div>`:''}
 <div class="kicker">${signed?'Self-reviewed':'Research log'} · saved on this device</div>
 ${labels.map((title,i)=>`<label class="write studyfield"><span>${i+1}. ${title}</span><small>${h(hints[i])}</small>${reviewing?`<div class="response">${h(entry['a'+i])}</div>`:`<textarea data-answer="a${i}" aria-label="${title}" rows="3" maxlength="2500">${h(entry['a'+i])}</textarea>`}</label>`).join('')}
 ${reviewing?`<div class="box study" id="rubric"><b>Self-review</b><p>Mark the work complete only after checking each claim. This review records your judgement.</p>
 ${(c.project?['I connected at least two concepts in a concrete design.','I tested a normal case and a failure case against a baseline.','I documented a limitation and how to detect it.']:['My claim could be disproved by a specific result.','I reported evidence and separated it from my prediction.','I named a limitation and proposed a follow-up experiment.']).map((v,i)=>`<label class="criteria"><input type="checkbox" data-criterion="${i}" ${st.criteria?.[i]?'checked':''}>${v}</label>`).join('')}</div>`:'<p class="fine">Complete all four fields to review your work. You can leave and resume a draft.</p>'}
 ${notebookButton(w,p.done.includes(w.cards.find(c=>c.kind==='lab').id))}`;
}
function logbook(){
 const written=cards.filter(c=>c.study&&Object.values(p.journal[c.id]||{}).some(v=>typeof v==='string'&&v.trim()));
 return `<div class="logbook"><div class="line"><h2>Research log</h2>${written.length?btn('journal',I('download',16)+'Export','textbtn'):''}</div>
 ${written.length?written.map(c=>btn('savedcard',I(c.project?'layers':'pen',19)+`<span class="desc">${h(c.project?sectionFor(byId.get(c.workout).section).name+' project':byId.get(c.workout).title)}<small>${p.journal[c.id].signed?'Self-reviewed':'Draft'} · ${h(c.prompt)}</small></span>`+I('next',16),'pick',c.id)).join(''):'<p class="fine">Your observations, investigations and section projects will appear here as you work.</p>'}</div>`;
}
function exportJournal(){
 const pages=cards.filter(c=>c.study&&p.journal[c.id]).map(c=>{
  const w=byId.get(c.workout),e=p.journal[c.id];
  const labels=c.project?projectLabels:studyLabels;
  return ['## '+sectionFor(w.section).name+' · '+(c.project?'Project':w.title),e.signed?'Self-reviewed':'Draft',c.prompt,e.observed||'',...labels.map((v,i)=>'### '+v+'\n\n'+(e['a'+i]||''))].join('\n\n');
 });
 downloadText('SkillLoop-research-'+day()+'.md','# SkillLoop research log\n\n'+pages.join('\n\n---\n\n'),'text/markdown');
}
function updateSample(raw){
 const c=card(),st=phase(),entry=p.journal[experimentId(c)]??={};
 entry.input=raw;st.trace=null;st.error='';save();
}
function runExperiment(compare){
 const c=card(),st=phase(),code=cardById.get(c.experiment),raw=$('#trial').value;
 updateSample(raw);st.showBench=true;
 const fail=msg=>{stopCode();st.error=String(msg);renderSession(false)};
 try{
  const source=experimentFor(code,raw,compare?p.drafts[code.id]:'');
  stopCode();st.running=true;renderSession(false);
  runPython(source,fail,result=>{
   if(typeof result?.reference!=='string'||!Array.isArray(result.steps))return fail('Missing observation. Please try another input.');
   stopCode();st.trace=result;
   const entry=p.journal[experimentId(c)];
   entry.observed=('Input  '+raw+'\nReference  '+result.reference+(compare?'\nMy code  '+result.mine:'')).slice(0,4000);
   save();renderSession(false);
   $('.observed')?.scrollIntoView({block:'nearest',behavior:'smooth'});
  });
 }catch(err){fail(err.message)}
}
function runPython(source,fail,done){
 const active=worker=new Worker('./python-worker.js');
 deadline=setTimeout(()=>fail('Python took too long to load. Reconnect and try again.'),45000);
 active.onerror=()=>{if(worker===active)fail('Unable to start Python. Open the app online and try again.')};
 active.onmessage=({data})=>{
  if(worker!==active)return;
  if(data.ready){
   phase().ready=true;
   if($('#running'))$('#running').textContent='Running Python…';
   clearTimeout(deadline);deadline=setTimeout(()=>fail('Time limit reached. Use smaller inputs and check loop exit conditions.'),4500);return;
  }
  if(data.error)return fail(data.error);
  done(data.result);
 };
 active.postMessage(source);
}

function stepTop(c){
 const s=session,saved=p.saved.includes(c.id);
 const ticks=s.items.map((v,i)=>`<span class="${i===s.at?'active ':''}${s.states[i].passed||s.mode==='workout'&&p.done.includes(v.id)?'done':s.states[i].ended?'miss':''}"></span>`).join('');
 return `<div class="stephead"><div class="stepbar">${ib(s.at&&s.mode!=='test'?'previous':'leave','back',s.at&&s.mode!=='test'?'Previous step':'Leave workout','','',25)}<div class="stepcenter"><h1>${h(s.title)}</h1><div class="ticks" aria-label="Step ${s.at+1} of ${s.items.length}">${ticks}</div></div>${ib('leave','close','Close workout','','',24)}</div></div>
 ${s.mode==='workout'?`<div class="stagebar" aria-label="Learning stages">${stages.map((v,i)=>`<span class="${i===c.stage?'here':i<c.stage?'past':''}" ${i===c.stage?'aria-current="step"':''}>${v}</span>`).join('')}</div>`:''}
 <div class="stepmeta"><span class="tag">${s.mode==='workout'?h(['First principles','Quick check','Intermediate','Code practice','Advanced','Research'][c.stage]):s.mode==='test'?'Checkpoint':h(stages[c.stage])}</span><span class="stepnum">${s.at+1} / ${s.items.length}</span><div class="grow"></div>${ib('note','pen','Your notes','',p.notes[c.id]?'mint':'',19)}${ib('bookmark','saved',saved?'Remove bookmark':'Save step','',saved?'mint':'',20,saved)}</div>`;
}
function probe(d,st){
 return `<section class="box study probe"><div class="kicker">${I('code',17)} Worked example</div>
 <h3>${h(d.title)}</h3><p>${h(d.lesson)}</p>${example(d.script)}
 <p>Predict <code>result</code>, then run the example.</p>
 ${btn('probe',I('play',16,true)+(st.running?'Running…':'Run example'),'subtle','','',''+(st.running?'disabled':''))}
 <div role="status">${st.probe?example(st.probe):''}${st.error?'<p>'+h(st.error)+'</p>':''}</div>
 <details class="reopen"><summary>Expected output</summary>${example(d.expected)}</details></section>`;
}
function runProbe(){
 const st=phase(),d=byId.get(card().workout).practicum;
 if(!d||!card().task||st.running)return;
 stopCode();st.running=true;st.error='';st.probe='';renderSession(false);
 const finish=(value,error='')=>{stopCode();st.probe=value;st.error=error;renderSession(false)};
 try{
  runPython(d.script+'\nimport json\njson.dumps({"value": repr(result)})',err=>finish('',err),
   ({value})=>finish('result = '+value,value===d.expected?'':'Unexpected output. Compare it with the expected value.'));
 }catch(err){finish('',err.message)}
}
function readView(c){
 const w=byId.get(c.workout),fw=companion(w);
 const advanced=!!c.experiment;
 const lab=advanced?cardById.get(c.experiment):null;
 const tried=advanced&&(p.done.includes(lab.id)||session.states[session.items.indexOf(lab)]?.runs);
 return `<h2>${h(c.title)}</h2>${c.lead?`<div class="lead">${h(c.lead)}</div>`:''}<div class="prose">${h(c.body)}</div>
 ${c.task?`<h3 class="subhead">The rule to implement</h3><p class="prose">${h(c.task)}</p>`:''}
 ${example(c.example)}
 ${c.goal?`<details class="reopen goal"><summary>What you’ll build</summary><p>${h(c.goal)}</p></details>`:''}
 ${w.practicum&&c.task?probe(w.practicum,phase()):""}
 ${c.contrast?`<h3 class="subhead">Predict a second case</h3>${example(c.secondInput)}<details class="reopen"><summary>Reveal the result</summary>${example(c.contrast)}<p>Which part of the rule explains the change? Check the return type as well as the value.</p></details>`:''}
 ${caseStudy(c,true)}
 ${advanced&&w.practicum?`<h3 class="subhead">Try it in your project</h3><p class="prose">${h(w.practicum.challenge)}</p>`:""}
 ${advanced?`${bench(c,phase())}
 ${tried?`<details class="reopen"><summary>Compare with a worked solution</summary>${example(reference(lab))}</details>`:''}
 <div class="box study"><div class="kicker">${fw?fw.name:'Python'} workshop</div>
 ${fw?`<p>${h(fw.lesson)}</p><p>${h(fw.task)}</p><details class="reopen"><summary>Inspect the integration</summary><small>The notebook binds your function to solution and supplies cases.</small>${example(fw.script)}</details>`:'<p>Implement a second approach in the notebook. Compare it with your first solution on a new boundary case. Which assumptions do they share?</p>'}
 <small>Open in Jupyter or Colab. Review code before running. Extra packages may need an internet connection.</small>
 ${notebookButton(w,tried)}</div>`:''}`;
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
  body=`<h2>${h(c.title)}</h2><div class="prose">${h(c.prompt)}</div><h3>Example cases</h3>${example(c.cases.slice(0,2).map(([args,v])=>c.name+'('+args.map(pythonValue).join(', ')+') → '+pythonValue(v)).join('\n'))}<p class="fine">Write a function that returns the result. Run all ${c.cases.length} tests to complete this step.</p>${notebookButton(byId.get(c.workout))}`;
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
 if(c.study){
  if(st.revealed)buttons=btn('editstudy','Edit','subtle')+btn('submitstudy',c.project?'Finish project':'Save review','primary','','',st.criteria?.filter(Boolean).length===3?'':'disabled');
  else buttons=btn('reviewstudy','Review work','primary','','',reviewReady(p.journal[c.id])?'':'disabled')+skip;
 }else if(c.kind==='read')buttons=ib('refs','book','Section references','','help')+btn('note',I('pen',18)+'Note','subtle note')+next;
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
 root.innerHTML=`<main class="reader">${stepTop(c)}<article>${c.study?studyView(c,st,w):c.kind==='read'?readView(c):c.kind==='lab'?labView(c,st):questionView(c,st)}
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
  runPython(testsFor(c,st.hasEdited||Object.hasOwn(p.drafts,c.id)?st.text:c.starter),failed,result=>{
   if(!Array.isArray(result?.rows)||result.rows.length!==c.cases.length)return failed('The run did not return all test results.');
   stopCode();st.result=result;grade(result.rows.every(r=>r.ok===true));renderSession();
  });
 }catch{failed('The browser could not start Python. Try a supported browser with WebAssembly enabled.')}
}

const showSections=()=>modal('Choose a section',skillButton()+sectionList(active()));
const select=a=>{const sid=a.sections.find(s=>p.recent[s.id]&&doneCount(s)<s.workouts.length)?.id||a.sections[0].id;selectSection(sid)};
const practiceSet=ids=>ids.slice(0,10).map(id=>cardById.get(id));
function giveNotebook(id,solved=false){
 const w=byId.get(id);
 downloadText(id+(solved?'-worked':'')+'.ipynb',JSON.stringify(notebook(w,solved),null,1),'application/x-ipynb+json');
}
const actions={
 probe:runProbe,guide:projectGuide, journal:exportJournal, notebook:id=>giveNotebook(id),solvedbook:id=>giveNotebook(id,true),
 trace:()=>runExperiment(false),comparecode:()=>runExperiment(true),
 sample:id=>{stopCode();phase().showBench=true;updateSample(JSON.stringify(cardById.get(card().experiment).cases[Number(id)][0]));renderSession(false)},
 reviewstudy:()=>{if(!reviewReady(p.journal[card().id]))return;stopCode();phase().revealed=true;phase().criteria=[];renderSession(false);$('#rubric')?.scrollIntoView({block:'center'})},
 editstudy:()=>{phase().revealed=false;renderSession()},
 submitstudy:()=>{
  const st=phase(),c=card();
  if(!reviewReady(p.journal[c.id])||st.criteria?.filter(Boolean).length!==3)return;
  p.journal[c.id].signed=true;st.ended=false;grade(true);save();advance();
 },
 close,settings,stats,install,skills:chooseSkill,sections:showSections,scope:showSections,
 skill:id=>{const a=skills.find(a=>a.id===id);if(page==='practice'){p.section=a.sections[0].id;save();render();showSections()}else select(a)},
 section:id=>{if(page==='practice'){close();p.section=id;save();render(true)}else selectSection(id)},
 nav:id=>{page=id;close();history.replaceState(null,'',location.pathname+location.search+(id==='lab'?'#lab':id==='transfer'?'#build-check':id==='builder'?'#gpt-lab':id==='learn'&&current().skill==='builder'?'#build-gpt/'+p.section:''));render(true)},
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
 confirmreset:()=>{close();phase().text=card().starter;phase().passed=false;phase().ended=false;delete p.drafts[card().id];phase().result=null;phase().error='';save();renderSession()},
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
 if(el.id==='trial'){
   updateSample(el.value);
   document.querySelectorAll('.samplebar .chosen').forEach(b=>b.classList.remove('chosen'));
   $('.trace')?.remove();
 }
 if(el.dataset.answer){
  const c=card(),entry=p.journal[c.id]??={};
  entry[el.dataset.answer]=el.value;
  if(entry.signed){
   delete entry.signed;p.done=p.done.filter(id=>id!==c.id);
   phase().passed=false;phase().ended=false;
  }
  $('[data-do="reviewstudy"]').disabled=!reviewReady(entry);save();
 }
 if(el.dataset.criterion){
  phase().criteria[Number(el.dataset.criterion)]=el.checked;
  $('[data-do="submitstudy"]').disabled=phase().criteria.filter(Boolean).length!==3;
 }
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
function applyRoute(){
 if(location.hash==='#lab')page='lab';
 else if(location.hash==='#build-check')page='transfer';
 else if(location.hash==='#gpt-lab')page='builder';
 else if(location.hash==='#build-gpt'||location.hash.startsWith('#build-gpt/')){
  const chapter=location.hash.split('/')[1];
  p.section=sectionFor(chapter)?.skill==='builder'?chapter:'corpus';page='learn';
 }else return false;
 return true;
}
window.addEventListener('hashchange',()=>{if(!session&&applyRoute()){close();render(true)}});
applyRoute();
if(location.hash==='#workout')history.replaceState(null,'',location.pathname+location.search);
render();

