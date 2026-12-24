// node reopen.mjs skillloop-model.json lora "Which theme fits work?"
import {readFileSync} from 'node:fs';
import {restoreNet,predict} from './trainer.js';
const [file,mode='lora',prompt='Which theme fits work?']=process.argv.slice(2);
const artifact=JSON.parse(readFileSync(file,'utf8'));
if(artifact.format!=='skillloop-1'||!artifact.results?.[mode])throw Error('Use an exported run containing this method.');
const net=restoreNet(artifact,artifact.results.pretrain.weights,artifact.results[mode]);
console.log(predict(artifact,net,prompt));
