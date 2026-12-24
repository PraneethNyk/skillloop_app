// Run each submission in a disposable web worker. No Python source is posted to a server.
importScripts('./runtime/pyodide.js');
self.onmessage=async ({data})=>{
 try{
  const py=await loadPyodide({indexURL:new URL('./runtime/',self.location.href).href,fullStdLib:false});
  self.postMessage({ready:true});
  const result=py.runPython(data);
  self.postMessage({result:JSON.parse(result)});
 }catch(err){self.postMessage({error:String(err).slice(-1800)})}
};
