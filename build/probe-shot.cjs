const http=require('http'),fs=require('fs');const {connect}=require('./ws-lib.cjs');
const get=p=>new Promise((res,rej)=>http.get({host:'127.0.0.1',port:process.env.CDP_PORT,path:p},r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>res(JSON.parse(d)))}).on('error',rej));
(async()=>{const l=await get('/json');const pg=l.find(x=>x.type==='page'&&String(x.url).includes('tvplayer'));
const ws=await connect(pg.webSocketDebuggerUrl);let id=0;const w={};
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&w[m.id]){w[m.id](m);delete w[m.id]}};
const send=(m,p)=>new Promise(r=>{const k=++id;w[k]=r;ws.send(JSON.stringify({id:k,method:m,params:p||{}}))});
await send('Page.enable',{});
const ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,returnByValue:true});return r.result.result.value};
// 滚到左侧筛选行位置并截图整个窗口
const s=await send('Page.captureScreenshot',{format:'png'});
fs.writeFileSync('C:/Users/Administrator/tvdiag/filter-v6.png',Buffer.from(s.result.data,'base64'));
console.log('已截图');
process.exit(0)})();
