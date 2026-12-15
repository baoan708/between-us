const assert = require('node:assert/strict');
const {spawn}=require('node:child_process');
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT:'39417'}});
const clients=[];
function connect(){
 return new Promise((resolve,reject)=>{
 const ws=new WebSocket('ws://127.0.0.1:39417/live'); clients.push(ws);
 const queue=[]; let wake;
 ws.onmessage=e=>{queue.push(JSON.parse(e.data));wake?.();};
 ws.onerror=reject;
 const next=async(type)=>{while(true){const i=queue.findIndex(m=>m.type===type);if(i>=0)return queue.splice(i,1)[0];await new Promise(r=>wake=r);}};
 ws.onopen=()=>resolve({ws,next});
 });
}
(async()=>{
 const timeout=setTimeout(()=>{console.error('Timed out');process.exit(1);},7000);
 try {
 await new Promise(r=>server.stdout.once('data',r));
 assert.equal((await fetch('http://127.0.0.1:39417/')).status,200);
 const a=await connect(), aw=await a.next('welcome');
 const b=await connect(), bw=await b.next('welcome');
 assert.equal(bw.people.length,2);
 assert.equal((await a.next('join')).person.id,aw.id);
 assert.equal((await a.next('join')).person.id,bw.id);
 a.ws.send(JSON.stringify({type:'move',x:.45,y:.63}));
 const update=await b.next('move');
 assert.equal(update.person.id,aw.id);assert.equal(update.person.x,.45);assert.equal(update.person.y,.63);
 b.ws.close();assert.equal((await a.next('leave')).id,bw.id);
 console.log('PASS: HTTP, two independent clients, join, shared movement, and departure.');
 } finally {clearTimeout(timeout);clients.forEach(c=>c.close());server.kill();}
})().catch(e=>{console.error(e);process.exitCode=1;});
