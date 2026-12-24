// Content format. Correct choices are always first here, shuffled only for presentation.
export const read=(title,body,example='',tag='Must know')=>({kind:'read',title,body,example,tag});
export const check=(prompt,choices,why,example='')=>({kind:'check',prompt,choices:choices.split('~'),why,example});
export const write=(prompt,why,example='')=>({kind:'write',prompt,why,example});
export const lab=(title,prompt,args,cases,hint,solution,starter='    pass',name='solve')=>({
  title,kind:'lab',prompt,cases,hint,solution,starter:'def '+name+'('+args+'):\n'+starter+'\n',name,args
});
export const workout=(title,...cards)=>({title,cards});
export const section=(id,name,icon,refs,workouts,gates=[])=>({id,name,icon,refs:refs.split(' '),workouts,gates});
export const skill=(id,name,icon,color,sections)=>({id,name,icon,color,sections});
// One line per short workout. Use ~ between choices and \\n in examples.
export function lessons(rows) {
  return rows.trim().split('\n').filter(Boolean).map(line=>{
    const [title,body,example,prompt,choices,why,p2,c2,w2,...rest]=line.replaceAll('\\n','\n').split('|');
    if (rest.length || !why || !c2) throw Error('Malformed lesson '+title);
    const second=w2?check(p2,c2,w2):write(p2,c2);
    return workout(title,read(title,body,example),check(prompt,choices,why),second);
  });
}
export function exercises(rows) {
  return rows.trim().split('\n').filter(Boolean).map(line=>{
    const [title,example,prompt,choices,why,...extra]=line.replaceAll('\\n','\n').split('|');
    if(extra.length||!why) throw Error('Malformed exercise '+title);
    return workout(title,check(prompt,choices,why,example));
  });
}
