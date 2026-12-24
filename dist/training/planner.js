// The rate is measured end-to-end training throughput across ALL workers.
export const presets=[
 ['CPU pilot',1,0.1,1,128,2,2,3000],
 ['Single GPU',125,2500,1,1024,4,8,25000],
 ['8 GPUs',1000,20000,8,2048,2,8,140000],
 ['Multi-node',7000,140000,16,4096,1,8,380000]
];
export const fields=['Parameters (M)','Tokens (M)','Data replicas','Context length','Sequences / replica','Accumulation steps','Global tokens / sec'];
export function plan(values){
 const [m,t,r,c,b,a,s]=Array.from(values,Number);
 if(values.length!==7||![m,t,r,c,b,a,s].every(v=>Number.isFinite(v)&&v>0)||![r,c,b,a].every(Number.isSafeInteger)||m>1e7||t>1e10||!Number.isSafeInteger(m*1e6)||!Number.isSafeInteger(t*1e6)||r>65536||c>1e7||b>1e6||a>1e6||s>1e12||s<.001)throw Error('Enter positive values. Replica, context and batch fields need whole numbers within range.');
 const tokens=t*1e6,n=m*1e6,perStep=r*c*b*a;
 if(!Number.isSafeInteger(perStep))throw Error('The batch size is too large.');
 return {perStep,steps:Math.ceil(tokens/perStep),hours:tokens/s/3600,flops:6*n*tokens,gib:n*16/2**30,ratio:t/m};
}
