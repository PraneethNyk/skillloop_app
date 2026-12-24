// Recreate the unmodified WebAssembly runtime from the pinned registry tarball.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,rmSync,readFileSync,copyFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const tmp=mkdtempSync(join(tmpdir(),'skillloop-'));
const sri='RUSVJlhQdfWfgO9hVHCiXoG+nVZQRS5D9FzgpLJ/VcgGBLSAKoPL8kTiOikxbHQm1kRISeWUBdulEgO26qpSRA==';
const files=['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'];
try{
 const options={cwd:tmp,stdio:'inherit'};
 execFileSync(process.platform==='win32'?'cmd.exe':'npm',[...(process.platform==='win32'?['/d','/c','npm']:[]),'pack','pyodide@0.27.7','--ignore-scripts'],options);
 const name='pyodide-0.27.7.tgz';
 if(createHash('sha512').update(readFileSync(join(tmp,name))).digest('base64')!==sri)throw Error('Unexpected package content');
 execFileSync('tar',['-xzf',name,...files.map(f=>'package/'+f)],options);
 const dir=new URL('./dist/runtime/',import.meta.url);
 mkdirSync(dir,{recursive:true});
 for(const file of files)copyFileSync(join(tmp,'package',file),new URL(file,dir));
}finally{rmSync(tmp,{recursive:true,force:true})}
