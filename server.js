const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const A=900,R=Math.random,BOTS=30,players=new Map(),changed=new Set();let nid=1;
const rnd=()=>{const a=R()*6.283,d=Math.sqrt(R())*(A-3);return[Math.round(Math.cos(a)*d),Math.round(Math.sin(a)*d)]};
const flakes=Array.from({length:22200},(_,i)=>[...rnd(),i>=21000?1:0]),grid=new Map();
const key=(x,z)=>Math.floor(x/20)+','+Math.floor(z/20);
const cell=k=>grid.get(k)||grid.set(k,new Set()).get(k);
flakes.forEach((f,i)=>cell(key(f[0],f[1])).add(i));
const html=path.join(__dirname,'public','index.html');
const server=http.createServer((q,res)=>{res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});fs.createReadStream(html).pipe(res)});
const wss=new WebSocketServer({server,maxPayload:300000});
function spawn(o){const[x,z]=rnd(),id=nid++,p={id,x:x*.8,z:z*.8,dx:0,dz:1,r:.8,safe:3,fast:0,...o};players.set(id,p);send(info(p));return p}
const info=p=>({t:'join',id:p.id,n:p.n,c:p.c,st:p.st,sk:p.sk});
const send=m=>{const s=JSON.stringify(m);for(const c of wss.clients)if(c.readyState===1&&c.pid&&c.bufferedAmount<1e6)c.send(s)};
const addBot=()=>spawn({bot:true,n:['Frost','Nova','Pixel','Ghost','Turbo','Luna','Viper','Yuki'][R()*8|0]+(R()*99|0)+' (bot)',c:'#2b6de0',r:.8+R()*2});
wss.on('connection',ws=>{ws.on('error',()=>{});ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
 if(m.t==='join'&&!players.has(ws.pid)){const st=m.st||{},hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d;
  const p=spawn({n:String(m.n||'Oyuncu').replace('(bot)','').slice(0,12),c:hex(m.c,'#ff5a36'),st:{hat:st.hat%5|0,scarf:hex(st.scarf,'#ffd60a'),pants:hex(st.pants,'#223a55'),acc:st.acc%3|0},
   sk:typeof m.sk==='string'&&m.sk.startsWith('data:image/png;base64,')?m.sk:undefined});
  ws.pid=p.id;ws.send(JSON.stringify({t:'hello',id:p.id,f:flakes,all:[...players.values()].map(info)}))}
 const p=players.get(ws.pid);if(p&&m.t==='in'){const x=+m.x||0,z=+m.z||0,l=Math.hypot(x,z);if(l){p.ix=x/l;p.iz=z/l}p.b=!!m.b}});
 ws.on('close',()=>{if(players.delete(ws.pid))send({t:'left',id:ws.pid})})});
function think(p){let best=25,to=null,flee=false;
 for(const o of players.values()){if(o===p)continue;const d=Math.hypot(o.x-p.x,o.z-p.z);
  if(o.r>p.r*1.01&&d<o.r+6){to=o;flee=true;break}if(p.r>o.r*1.01&&!o.safe&&d<best){best=d;to=o}}
 if(Math.hypot(p.x,p.z)>A-10){p.ix=-p.x/A;p.iz=-p.z/A;return}
 if(to){const s=flee?-1:1,l=Math.hypot(to.x-p.x,to.z-p.z)||1;p.ix=s*(to.x-p.x)/l;p.iz=s*(to.z-p.z)/l}
 else if(R()<.02||p.ix===undefined){const a=R()*6.283;p.ix=Math.cos(a);p.iz=Math.sin(a)}}
const dt=1/30;let n=0;
setInterval(()=>{
 let bots=0;for(const p of players.values())if(p.bot)bots++;if(bots<BOTS)addBot();
 for(const p of players.values()){p.safe=Math.max(0,p.safe-dt);if(p.bot)think(p);
  p.dx+=((p.ix||0)-p.dx)*.25;p.dz+=((p.iz||1e-3)-p.dz)*.25;const l=Math.hypot(p.dx,p.dz)||1;p.dx/=l;p.dz/=l;
  let sp=(p.bot?8:13)+p.r*.1;p.fast=p.b&&p.r>1.2?1:0;if(p.fast){sp*=1.7;p.r-=dt*(.12+p.r*.02)}
  p.x+=p.dx*sp*dt;p.z+=p.dz*sp*dt;const d=Math.hypot(p.x,p.z);if(d>A+200){p.x*=(A+200)/d;p.z*=(A+200)/d}
  const grow=a=>p.r=Math.min(A,p.r+a/(1+p.r*.5));grow(sp*dt*.002);
  const reach=Math.min(p.r+1,60);
  for(let x=p.x-reach;x<p.x+reach+20;x+=20)for(let z=p.z-reach;z<p.z+reach+20;z+=20)for(const i of[...grid.get(key(x,z))||[]]){const f=flakes[i];
   if(Math.hypot(f[0]-p.x,f[1]-p.z)<p.r+.6){grow(f[2]?.2:.05);cell(key(f[0],f[1])).delete(i);[f[0],f[1]]=rnd();cell(key(f[0],f[1])).add(i);changed.add(i)}}
  if(d>A){p.r-=dt*(.35+p.r*.2);if(p.r<.45){players.delete(p.id);send({t:'melt',id:p.id})}}}
 for(const a of players.values())for(const b of players.values())if(a!==b&&players.has(a.id)&&!b.safe&&a.r>b.r*1.01&&Math.hypot(a.x-b.x,a.z-b.z)<a.r){
  players.delete(b.id);a.r=Math.min(A,Math.cbrt(a.r**3+b.r**3*.6));send({t:'eat',a:a.id,b:b.id})}
 if(n++%2===0){const q=v=>Math.round(v*100)/100;
  send({t:'s',p:[...players.values()].map(p=>[p.id,q(p.x),q(p.z),q(p.dx),q(p.dz),q(p.r),p.fast]),f:[...changed].map(i=>[i,flakes[i][0],flakes[i][1]])});changed.clear()}
},1000*dt);
server.listen(process.env.PORT||3000,()=>console.log('Kartopu Savaşı: http://localhost:'+(process.env.PORT||3000)));
