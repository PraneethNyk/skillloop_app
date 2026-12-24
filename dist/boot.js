window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();window.installPrompt=e});
window.addEventListener('appinstalled',()=>{window.installPrompt=null;window.installedHere=true});
window.setTimeout(()=>{
 const boot=document.querySelector('.boot');
 if(boot) boot.innerHTML='<p>SkillLoop could not load. Check your connection and try again.</p><button onclick="location.reload()">Reload</button>';
},9000);
