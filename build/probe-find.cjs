const http=require('http');const {connect}=require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
(async()=>{const list=await getJSON('/json');const page=list.find(p=>p.type==='page');const ws=await connect(page.webSocketDebuggerUrl);
let id=0;const waiters={};ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
await send('Runtime.enable',{});
const r=await send('Runtime.evaluate',{expression:`(function(){
  var items=document.querySelectorAll('[data-ch], .ch, .channel, li');
  var names=[];
  document.querySelectorAll('*').forEach(function(e){ if(e.children.length===0 && /CGTN|CCTV-13|新闻/.test(e.textContent||'')) names.push(e.tagName+'.'+e.className+' :: '+e.textContent.trim().slice(0,20)); });
  return '候选: ' + names.slice(0,8).join(' | ');
})()`,returnByValue:true});
console.log(r.result.result.value);process.exit(0)})().catch(e=>{console.error(e.message);process.exit(1)});
