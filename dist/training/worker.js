import {parseRows,prepare,train} from './trainer.js';
self.onmessage=({data})=>{
 try{
  const set=prepare(parseRows(data.raw));
  const result=train(set,data.options,point=>self.postMessage({point}));
  self.postMessage({result});
 }catch(e){self.postMessage({error:e.message})}
};
