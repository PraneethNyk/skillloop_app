import {build} from './build-engine.js';
self.onmessage=e=>{
 try{const result=build(e.data,point=>self.postMessage({point}));self.postMessage({result})}
 catch(err){self.postMessage({error:err.message})}
};
