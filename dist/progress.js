import {byId,skills,sections,cardById} from './catalog.js';
export function blank(){
 return {schema:1,section:'llm',view:'grid',done:[],saved:[],gates:[],activity:{},review:{},drafts:{},goal:5,notes:{},journal:{},recent:{}};
}
export function restore(x){
 if(!x||x.schema!==1||!Array.isArray(x.done)||!Array.isArray(x.saved)||!Array.isArray(x.gates)) throw Error('This is not a SkillLoop backup.');
 const p=blank();
 const known=[...cardById.keys()];
 for(const name of ['done','saved'])p[name]=known.filter(id=>x[name].includes(id));
 for(const s of sections){
  if(s.id===x.section)p.section=s.id;
  for(const i of s.gates)if(x.gates.includes(s.id+'/'+i))p.gates.push(s.id+'/'+i);
  if(s.workouts.some(w=>w.id===x.recent?.[s.id]))p.recent[s.id]=x.recent[s.id];
 }
 for(const id of known){
  for(const n of ['drafts','notes'])if(typeof x[n]?.[id]==='string')p[n][id]=x[n][id].slice(0,32000);
  const entry=x.journal?.[id];
  if(cardById.get(id).study&&entry&&typeof entry==='object'){
   const j=p.journal[id]={};
   for(const field of ['input','observed','a0','a1','a2','a3']){
    if(typeof entry[field]==='string')j[field]=entry[field].slice(0,field==='observed'?4000:2500);
   }
   if(entry.signed===true)j.signed=true;
  }
  const r=x.review?.[id];
  if(r&&Number.isSafeInteger(r.due)&&Number.isInteger(r.level)&&r.level>=0&&r.level<=5)p.review[id]={level:r.level,due:r.due};
 }
 for(const [k,n] of Object.entries(x.activity||{}))if(/^\d{4}-\d\d-\d\d$/.test(k)&&Number.isSafeInteger(n)&&n>0)p.activity[k]=n;
 if([3,5,10,15].includes(x.goal))p.goal=x.goal;
 if(x.view==='list')p.view='list';
 return p;
}
export function day(delta=0,now=new Date()){
 const d=new Date(now.getFullYear(),now.getMonth(),now.getDate()+delta);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
export function streak(p){
 let offset=p.activity[day()]?0:1,n=0;
 while(p.activity[day(-offset-n)])n++;
 return n;
}
export const count=(w,p)=>w.cards.filter(c=>p.done.includes(c.id)).length;
export const complete=(w,p)=>count(w,p)===w.cards.length;
export function gate(w,p) {
 const s=sections.find(s=>s.id===w.section);
 return s.gates.find(i=>s.workouts.indexOf(w)>=i&&!p.gates.includes(s.id+'/'+i));
}
export function record(p,card,ok,mode,now=Date.now()){
 const id=card.id;
 if(ok){
  const fresh=!p.done.includes(id);
  if(fresh&&mode==='workout')p.done.push(id);
  if(fresh||mode!=='workout'||p.review[id]?.level===0)p.activity[day()]=(p.activity[day()]||0)+1;
 }
 if(card.kind!=='read'&&!card.study){
  const r=p.review[id],level=ok?Math.min(5,(r?.level||0)+1):0;
  p.review[id]={level,due:now+[0,1,3,7,14,30][level]*86400000};
 }
}
export const pending=(p,now=Date.now())=>Object.keys(p.review).filter(id=>p.review[id].due<=now&&!gate(byId.get(cardById.get(id).workout),p)).sort((a,b)=>p.review[a].due-p.review[b].due);
export const shuffle=items=>{
 let a=items.slice();
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];
 }
 return a;
};
export function gateQuiz(s,i){
 const from=s.gates[s.gates.indexOf(i)-1]||0;
 return shuffle(s.workouts.slice(from,i).flatMap(w=>w.cards.filter(c=>c.kind==='check'))).slice(0,5);
}


export function reviewReady(entry){
 return [0,1,2,3].every(i=>entry?.['a'+i]?.trim());
}
