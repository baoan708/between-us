const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const clients = new Map();
const colors = ['#ffc19e','#9edcfb','#d8b6ff','#a8e6ca','#f9dc91'];
const files = {'/':'index.html','/app.js':'app.js','/style.css':'style.css'};
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css'};
const server = http.createServer((req,res) => {
  const file = files[new URL(req.url, 'http://localhost').pathname];
  if (!file) { res.writeHead(404); return res.end('Not found'); }
  res.writeHead(200, {'Content-Type':types[path.extname(file)], 'Cache-Control':'no-cache'});
  fs.createReadStream(path.join(__dirname,'public',file)).pipe(res);
});

// WebSocket frames and shared state
function frame(op, payload) {
  const data = Buffer.from(payload);
  const header = data.length < 126 ? Buffer.from([0x80|op,data.length]) :
    Buffer.from([0x80|op,126,data.length>>8,data.length&255]);
  return Buffer.concat([header,data]);
}
function send(socket, data) {
  if (!socket.destroyed && socket.writableLength < 65536)
    socket.write(frame(1, JSON.stringify(data)));
}
function broadcast(data) { for (const socket of clients.keys()) send(socket,data); }
server.on('upgrade',(req,socket,head) => {
  const key = req.headers['sec-websocket-key'];
  if (req.url !== '/live' || req.headers.upgrade?.toLowerCase() !== 'websocket' || !key || clients.size >= 60) return socket.destroy();
  const accept = crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  const person = {id:crypto.randomUUID(),x:0.2+Math.random()*0.6,y:0.25+Math.random()*0.5,color:colors[clients.size%colors.length]};
  clients.set(socket,person);
  send(socket,{type:'welcome',id:person.id,people:[...clients.values()]});
  broadcast({type:'join',person});
  let buffer = Buffer.alloc(0), last = 0;
  function receive(chunk) {
    buffer = Buffer.concat([buffer,chunk]);
    if (buffer.length > 65536) return socket.destroy();
    while (buffer.length >= 2) {
      const op = buffer[0]&15, masked = buffer[1]&128;
      let size = buffer[1]&127, offset = 2;
      if (!(buffer[0]&128) || !masked || size===127) return socket.destroy();
      if (size===126) { if(buffer.length<4)return; size=buffer.readUInt16BE(2); offset=4; }
      if(size>4096) return socket.destroy();
      if(buffer.length<offset+4+size)return;
      const mask=buffer.subarray(offset,offset+4), data=Buffer.from(buffer.subarray(offset+4,offset+4+size));
      buffer=buffer.subarray(offset+4+size);
      for(let i=0;i<size;i++)data[i]^=mask[i%4];
      if(op===8){socket.end(frame(8,Buffer.alloc(0)));return;}
      if(op===9){socket.write(frame(10,data));continue;}
      if(op!==1)continue;
      if(Date.now()-last<24)continue;
      last=Date.now();
      try {
        const msg=JSON.parse(data.toString());
        if(msg.type==='move' && Number.isFinite(msg.x) && Number.isFinite(msg.y)){
          person.x=Math.max(0,Math.min(1,msg.x)); person.y=Math.max(0,Math.min(1,msg.y));
          broadcast({type:'move',person});
        }
      } catch {}
    }
  }
  socket.on('data',receive);
  if(head.length)receive(head);
  const leave=()=>{if(clients.delete(socket))broadcast({type:'leave',id:person.id});};
  socket.on('close',leave);socket.on('error',()=>{leave();socket.destroy();});
});
server.listen(process.env.PORT || 3000,'0.0.0.0',()=>console.log('Between Us is running'));
