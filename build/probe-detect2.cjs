const http=require('http'),fs=require('fs');const {connect}=require('./ws-lib.cjs');
const get=p=>new Promise((res,rej)=>http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(JSON.parse(d)))}).on('error',rej));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const l=await get('/json');const pg=l.find(x=>x.type==='page'&&String(x.url).includes('tvplayer'));
const ws=await connect(pg.webSocketDebuggerUrl);let id=0;const w={};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&w[m.id]){w[m.id](m);delete w[m.id]}};
const send=(m,p)=>new Promise(r=>{const k=++id;w[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.result.exceptionDetails)return 'EXC';return r.result.result.value};
if(process.env.RELOAD==='1'){await send('Page.reload',{ignoreCache:true});await sleep(3500)}
for(let i=0;i<25;i++){const ok=await ev("document.readyState==='complete'&&!!document.getElementById('srcProg')");if(ok===true)break;await sleep(1000)}
console.log(await ev("(function(){document.getElementById('btnImport').click();var b=[].slice.call(document.querySelectorAll('button')).filter(function(x){return x.textContent.trim()==='已导入源'})[0];if(b)b.click();return '弹窗/页签就绪: '+!!b})()"));
console.log('检测前摘要:', await ev("document.getElementById('healthSum').textContent"));
console.log(await ev("(function(){var b=document.querySelector('[data-detbtn]');b.click();return '已点检测本源'})()"));
await sleep(1200);
console.log('1.2 秒后摘要:', await ev("document.getElementById('healthSum').textContent"));
console.log('进度文字:', await ev("document.getElementById('srcProgTxt').textContent"));
const s=await send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync('C:/Users/Administrator/tvdiag/detect-progress2.png',Buffer.from(s.result.data,'base64'));
console.log('已截图 detect-progress2.png');
process.exit(0)})();
