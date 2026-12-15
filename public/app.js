const canvas = document.querySelector('#sky');
const ctx = canvas.getContext('2d');
const people = new Map();
const colors = {'#ffc19e':'#de9979','#9edcfb':'#7eb4d9','#d8b6ff':'#bda3dc','#a8e6ca':'#92c7ae','#f9dc91':'#e6c276'};
let ownId, socket, width, height, lastSent=0, reconnect, connected=false;
const status=document.querySelector('#status'), count=document.querySelector('#count'), moment=document.querySelector('#moment');

// Shared movements received from the server
function resize(){
  const rect=canvas.getBoundingClientRect(), d=Math.min(devicePixelRatio,2);
  width=rect.width; height=rect.height;
  canvas.width=width*d; canvas.height=height*d; ctx.setTransform(d,0,0,d,0,0);
}
window.addEventListener('resize',resize);resize();
function add(p){
  if(people.has(p.id)){Object.assign(people.get(p.id),{tx:p.x,ty:p.y,leaving:false});return;}
  people.set(p.id,{...p,tx:p.x,ty:p.y,alpha:0,trail:[]});
}
function connect(){
  socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/live');
  socket.onopen=()=>{connected=true;status.textContent='Connected';};
  socket.onmessage=e=>{
    const data=JSON.parse(e.data);
    if(data.type==='welcome'){people.clear();ownId=data.id;data.people.forEach(add);}
    if(data.type==='move'||data.type==='join')add(data.person);
    if(data.type==='leave'&&people.has(data.id))people.get(data.id).leaving=true;
  };
  socket.onclose=()=>{connected=false;status.textContent='Reconnecting...';for(const p of people.values())p.leaving=true;clearTimeout(reconnect);reconnect=setTimeout(connect,1500);};
}
connect();
function move(x,y){
  const p=people.get(ownId);if(!p||!connected)return;
  x=Math.max(.03,Math.min(.97,x));y=Math.max(.06,Math.min(.94,y));
  p.tx=x;p.ty=y;
  if(performance.now()-lastSent>=32&&socket.readyState===1){lastSent=performance.now();socket.send(JSON.stringify({type:'move',x,y}));}
}
function pointer(e){const r=canvas.getBoundingClientRect();move((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);}
canvas.addEventListener('pointermove',pointer);
canvas.addEventListener('pointerdown',pointer);
canvas.addEventListener('keydown',e=>{
  const p=people.get(ownId);if(!p)return;
  const d={ArrowLeft:[-.025,0],ArrowRight:[.025,0],ArrowUp:[0,-.025],ArrowDown:[0,.025]}[e.key];
  if(d){e.preventDefault();move(p.tx+d[0],p.ty+d[1]);}
});
document.querySelector('#invite').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);document.querySelector('#invite').textContent='Copied!';}
  catch{prompt('Copy this link:',location.href);}
};

// A small solar system, shared by every visitor
const stars=Array.from({length:190},(_,i)=>({
  x:((i*137.53)%1000)/1000,
  y:((i*319.17+76)%1000)/1000,
  r:.45+(i%6)*.16,
  a:.16+(i%8)*.069
}));
function circle(x,y,r,color,alpha=1){
  ctx.globalAlpha=alpha;ctx.fillStyle=color;ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
}
function orbit(x,y,rx,ry,angle,color,alpha=1){
  ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=1;
  ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;
}
const solarPlanets=[
  {color:'#a7a09b',size:.006,phase:1.2},
  {color:'#cfaa72',size:.010,phase:3.4},
  {color:'#6e9bba',size:.011,phase:5.5},
  {color:'#b97862',size:.009,phase:2.4},
  {color:'#d0ad90',band:'#866957',size:.024,phase:.42},
  {color:'#d4bd82',band:'#e8d3a4',size:.020,phase:3.58},
  {color:'#9ac4c6',band:'#d1ddd5',size:.014,phase:1.45},
  {color:'#667eae',size:.013,phase:4.76}
];function draw(t){
  ctx.fillStyle='#101724';ctx.fillRect(0,0,width,height);
  for(const s of stars){
    circle(s.x*width,s.y*height,s.r,'#f2f4ff',s.a*(.86+.14*Math.sin(t*.001+s.x*20)));
  }
  const cx=width*.55,cy=height*.49,scale=Math.min(width,height);
  // Eight background planets follow their own paths around the sun.
  const extent=Math.min(width*.45,height*.74);
  const tilt=-.22;
  for(let i=0;i<8;i++){
    const rx=extent*(.18+i*.105);
    const ry=rx*.57;
    orbit(cx,cy,rx,ry,tilt,'#8794a8',.21);
    const planet=solarPlanets[i];
    const theta=planet.phase+t*.00012/(1+i*.31);
    const px=Math.cos(theta)*rx,py=Math.sin(theta)*ry;
    const x=cx+px*Math.cos(tilt)-py*Math.sin(tilt);
    const y=cy+px*Math.sin(tilt)+py*Math.cos(tilt);
    const r=Math.max(3,scale*planet.size);
    circle(x,y,r,planet.color,.94);
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
    circle(x+r*.64,y+r*.23,r,'#101724',.31);
    if(i===4||i===5){
      ctx.globalAlpha=.34;ctx.strokeStyle=planet.band;ctx.lineWidth=Math.max(1,r*.15);
      for(let j=-2;j<=2;j++){ctx.beginPath();ctx.moveTo(x-r,y+j*r*.3);ctx.quadraticCurveTo(x,y+j*r*.3+2,x+r,y+j*r*.3-1);ctx.stroke();}
      ctx.globalAlpha=1;
    }
    ctx.restore();
    if(i===5||i===6)orbit(x,y,r*1.85,r*.54,tilt-.16,planet.band,.85);
    if(i===2){const m=t*.0015;circle(x+Math.cos(m)*(r+8),y+Math.sin(m)*(r+8)*.63,2,'#bfc2bd',.9);}
  }
  const sunRadius=scale*.039;
  circle(cx,cy,sunRadius*1.55,'#edb862',.055);
  circle(cx,cy,sunRadius*1.25,'#f4bd6b',.16);
  circle(cx,cy,sunRadius,'#edb862',1);
  circle(cx-sunRadius*.18,cy-sunRadius*.18,sunRadius*.76,'#f5d18e',.75);
  const visible=[...people.values()];
  for(const p of visible){
    p.alpha+=((p.leaving?0:1)-p.alpha)*.05;
    if(p.leaving&&p.alpha<.01){people.delete(p.id);continue;}
    p.x+=(p.tx-p.x)*.12;p.y+=(p.ty-p.y)*.12;
    if(!p.leaving&&(p.trail.length===0||Math.hypot(p.x-p.trail.at(-1)[0],p.y-p.trail.at(-1)[1])>.0012))p.trail.push([p.x,p.y]);
    if(p.trail.length>115)p.trail.shift();
  }
  // When planets meet, they briefly form a shared orbit.
  const near=new Set();
  for(let i=0;i<visible.length;i++)for(let j=i+1;j<visible.length;j++){
    const a=visible[i],b=visible[j];if(a.leaving||b.leaving)continue;
    const ax=a.x*width,ay=a.y*height,bx=b.x*width,by=b.y*height;
    const d=Math.hypot(ax-bx,ay-by),reach=scale*.29;
    if(d<reach){
      near.add(a.id);near.add(b.id);
      const mx=(ax+bx)/2,my=(ay+by)/2;
      const strength=1-d/reach,angle=Math.atan2(by-ay,bx-ax);
      const rad=Math.max(30,d*.64+18);
      orbit(mx,my,rad,rad*.48,angle,'#f0d7a6',.35+strength*.55);
      orbit(mx,my,rad+8,rad*.48+5,angle,'#f0d7a6',.12+strength*.25);
      const theta=t*.0015,ox=Math.cos(theta)*rad,oy=Math.sin(theta)*rad*.48;
      circle(mx+ox*Math.cos(angle)-oy*Math.sin(angle),my+ox*Math.sin(angle)+oy*Math.cos(angle),2.5,'#f4dfb3',.95);
      circle(mx,my,3+strength*3,'#f4dfb3',.35+strength*.35);
    }
  }
  for(const p of visible){
    const x=p.x*width,y=p.y*height,ink=colors[p.color]||'#b7becb';
    ctx.strokeStyle=ink;ctx.lineWidth=1.7;ctx.lineCap='round';
    for(let i=1;i<p.trail.length;i++){
      ctx.globalAlpha=p.alpha*(i/p.trail.length)*.48;
      ctx.beginPath();ctx.moveTo(p.trail[i-1][0]*width,p.trail[i-1][1]*height);
      ctx.lineTo(p.trail[i][0]*width,p.trail[i][1]*height);ctx.stroke();
    }
    ctx.globalAlpha=1;
    const r=12+scale*.006;
    circle(x,y,r+4,ink,p.alpha*.11);
    circle(x,y,r,ink,p.alpha);
    // Simple shaded crescent, with a ring crossing the planet
    ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
    circle(x+r*.55,y+r*.25,r*.98,'#101724',p.alpha*.30);
    ctx.restore();
    orbit(x,y,r*1.7,r*.46,-.32,ink,p.alpha*.65);
    if(p.id===ownId){
      ctx.font='12px Arial';ctx.fillStyle='#e7e4d9';ctx.globalAlpha=p.alpha;
      ctx.fillText('your planet',x+r+10,y-9);ctx.globalAlpha=1;
    }
  }
  const n=visible.filter(p=>!p.leaving).length;
  count.textContent=n+' '+(n===1?'visitor':'visitors')+' connected';
  status.textContent=connected?(near.has(ownId)?'Sharing an orbit':''):'Reconnecting...';
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);

