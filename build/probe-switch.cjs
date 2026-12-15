const http=require('http');const {connect}=require('./ws-lib.cjs');
function getJSON(p){return new Promise((res,rej)=>{http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d))}catch(e){rej(e)}})}).on('error',rej)})}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const list=await getJSON('/json');const page=list.find(p=>p.type==='page');const ws=await connect(page.webSocketDebuggerUrl);
let id=0;const waiters={};ws.onmessage=e=>{let m;try{m=JSON.parse(e.data)}catch(x){return}if(m.id&&waiters[m.id]){waiters[m.id](m);delete waiters[m.id]}};
const send=(m,p)=>new Promise(r=>{const k=++id;waiters[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
await send('Runtime.enable',{});
const ev=async(e)=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)return 'EXC '+JSON.stringify(r.result.exceptionDetails.exception).slice(0,150);return r.result.result.value};
console.log(await ev(`(function(){
  var t=Array.from(document.querySelectorAll('.name')).find(function(e){return e.textContent.trim()==='CGTN纪录'});
  if(!t) return '没找到频道';
  var item=t.closest('[class]')||t.parentElement;
  (t.parentElement||t).click();
  return '已点击 ' + t.textContent.trim() + ' 父类=' + (t.parentElement.className||'');
})()`));
for(let i=0;i<4;i++){await sleep(4000);console.log(await ev(`(function(){
  var v=document.getElementById('video'),st=document.getElementById('subState'),m=document.getElementById('subLineMain');
  var box=document.getElementById('subBox'),sc=document.getElementById('screen').getBoundingClientRect(),r=box.getBoundingClientRect();
  return '视频=' + (v?(v.paused?'暂停':'播放')+ ' '+(v.currentTime||0).toFixed(1)+'s':'无') + ' 状态=' + (st?st.textContent:'-') + ' 字幕=' + JSON.stringify((m?m.textContent:'').slice(0,36)) + ' 底距=' + Math.round(sc.bottom-r.bottom) + ' 宽=' + Math.round(r.width) + ' 字号=' + getComputedStyle(m).fontSize;
})()`));}
process.exit(0)})().catch(e=>{console.error(e.message);process.exit(1)});
