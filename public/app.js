const canvas=document.querySelector('#sky'),ctx=canvas.getContext('2d');
const people=new Map(), stars=Array.from({length:110},()=>({x:Math.random(),y:Math.random(),r:Math.random()*1.2,a:.1+Math.random()*.5}));
let ownId, socket, width,height, lastSent=0, reconnect, connected=false;
const status=document.querySelector('#status'), count=document.querySelector('#count'), moment=document.querySelector('#moment');
function resize(){const rect=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio,2);width=rect.width;height=rect.height;canvas.width=width*d;canvas.height=height*d;ctx.setTransform(d,0,0,d,0,0);}
window.addEventListener('resize',resize);resize();
function add(p){const existing=people.get(p.id);if(existing){Object.assign(existing,{tx:p.x,ty:p.y,leaving:false});return;}people.set(p.id,{...p,tx:p.x,ty:p.y,alpha:0,trail:[]});}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/live');
  socket.onopen=()=>{connected=true;status.textContent='● LIVE';};
  socket.onmessage=e=>{
    const data=JSON.parse(e.data);
    if(data.type==='welcome'){people.clear();ownId=data.id;data.people.forEach(add);}
    if(data.type==='move'||data.type==='join')add(data.person);
    if(data.type==='leave'&&people.has(data.id))people.get(data.id).leaving=true;
  };
  socket.onclose=()=>{connected=false;status.textContent='RECONNECTING';for(const p of people.values())p.leaving=true;clearTimeout(reconnect);reconnect=setTimeout(connect,1500);};
}
connect();
function move(x,y){const p=people.get(ownId);if(!p||!connected)return;x=Math.max(.015,Math.min(.985,x));y=Math.max(.03,Math.min(.97,y));p.tx=x;p.ty=y;if(performance.now()-lastSent>=32&&socket.readyState===1){lastSent=performance.now();socket.send(JSON.stringify({type:'move',x,y}));}}
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();move((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);});
canvas.addEventListener('pointerdown',e=>{const r=canvas.getBoundingClientRect();move((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);});
canvas.addEventListener('keydown',e=>{const p=people.get(ownId);if(!p)return;const d={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.key];if(d){e.preventDefault();move(p.tx+d[0],p.ty+d[1]);}});
document.querySelector('#invite').onclick=async()=>{try{await navigator.clipboard.writeText(location.href);document.querySelector('#invite').textContent='Link copied ✓';}catch{prompt('Copy this link:',location.href);}};
function glow(x,y,r,color,alpha){const g=ctx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);ctx.globalAlpha=1;}
function draw(t){
  ctx.fillStyle='#090b10';ctx.fillRect(0,0,width,height);
  for(const s of stars){ctx.globalAlpha=s.a*(.75+.25*Math.sin(t*.001+s.x*20));ctx.fillStyle='#b9c6d6';ctx.beginPath();ctx.arc(s.x*width,s.y*height,s.r,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;
  const visible=[...people.values()];let close=false;
  for(const p of visible){p.alpha+=( (p.leaving?0:1)-p.alpha)*.045;if(p.leaving&&p.alpha<.012){people.delete(p.id);continue;}p.x+=(p.tx-p.x)*.14;p.y+=(p.ty-p.y)*.14;p.trail.push([p.x,p.y]);if(p.trail.length>32)p.trail.shift();}
  for(let i=0;i<visible.length;i++)for(let j=i+1;j<visible.length;j++){
    const a=visible[i],b=visible[j],ax=a.x*width,ay=a.y*height,bx=b.x*width,by=b.y*height,d=Math.hypot(ax-bx,ay-by),reach=Math.min(width,height)*.34;
    if(d<reach&&!a.leaving&&!b.leaving){const strength=1-d/reach;close=true;glow((ax+bx)/2,(ay+by)/2,110,'#f2bda6',strength*.48);ctx.strokeStyle='#f6dfc8';ctx.lineWidth=1;ctx.globalAlpha=strength*.85;for(let k=0;k<4;k++){ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo((ax+bx)/2+Math.sin(t*.001+k)*20,(ay+by)/2+Math.cos(t*.001+k)*20,bx,by);ctx.stroke();}ctx.globalAlpha=1;}
  }
  for(const p of visible){const x=p.x*width,y=p.y*height;for(let i=0;i<p.trail.length;i+=3){const q=p.trail[i];glow(q[0]*width,q[1]*height,12,p.color,p.alpha*i/p.trail.length*.13);}glow(x,y,48,p.color,p.alpha*.65);glow(x,y,13,p.color,p.alpha);ctx.globalAlpha=p.alpha;ctx.fillStyle='#fff9ef';ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();if(p.id===ownId){ctx.fillStyle='#c5b9b0';ctx.font='10px monospace';ctx.fillText('YOU',x+12,y-10);}ctx.globalAlpha=1;}
  const n=visible.filter(p=>!p.leaving).length;count.textContent=n+' '+(n===1?'LIGHT':'LIGHTS')+' PRESENT';moment.textContent=close?'A MOMENT OF CONNECTION':n<2?'INVITE ANOTHER LIGHT':'MOVE CLOSER';
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
