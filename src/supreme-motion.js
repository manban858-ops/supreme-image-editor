/* Supreme motion — ready-made motions for the timeline: pop in, slide, shake, float, and text that types itself or arrives letter by letter.
   A motion belongs to a layer's row (row.fx) and is worked out anew for every moment, so it stays adjustable: {k which one, t 'in' | 'out' | 'loop',
   n (frames it takes; in and out), a strength, d side it comes from (0 left, 1 top, 2 right, 3 bottom), sp speed (loop), e way of moving}.
   f(u, k) gives what it adds: dx, dy, sx, sy, r (turn), o (opacity), bl (blur), rev (uncovering), tx (what happens to the letters).
   u goes from 0 (not there yet) to 1 (in place); "out" runs the same thing backwards. Loops get the time in seconds instead. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>C().S,TK=()=>window.SupTracks,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),PI2=Math.PI*2;
const rnd=(i,s)=>{const x=Math.sin(i*127.1+(s||0)*311.7+1.37)*43758.5453;return x-Math.floor(x)};
// smooth random movement: the same time always gives the same place
const noise=(t,s)=>{const i=Math.floor(t),f=t-i,u=f*f*(3-2*f);return (rnd(i,s)*(1-u)+rnd(i+1,s)*u)*2-1};
const off=(k)=>k.d===0?[-(k.x+k.w),0]:k.d===1?[0,-(k.y+k.h)]:k.d===2?[k.W-k.x,0]:[0,k.H-k.y];
const side=(k,v)=>k.d===0?[-v,0]:k.d===1?[0,-v]:k.d===2?[v,0]:[0,v];
const rev=(kind,s)=>(u,k)=>({rev:{k:kind,p:u,d:k.d,s:s||0,b:[k.x,k.y,k.w,k.h]}}),tx=(kind)=>(u,k)=>({tx:[{k:kind,u:k.u,a:k.a,d:k.d}]});
/* e: how it moves by itself · dir: has a side it comes from · txt: for text only · n: usual length in seconds */
const IN={
  fade:{n:'Fade',e:'linear',f:(u)=>({o:u})},
  pop:{n:'Pop',e:'back',f:(u,k)=>({sx:u,sy:u,o:Math.min(1,k.u*6)})},
  rise:{n:'Rise',e:'out',dir:3,f:(u,k)=>{const [x,y]=side(k,Math.min(k.W,k.H)*.12*k.a*(1-u));return {dx:x,dy:y,o:Math.min(1,k.u*1.6)}}},
  slide:{n:'Slide',e:'out',dir:0,f:(u,k)=>{const [x,y]=off(k);return {dx:x*(1-u),dy:y*(1-u)}}},
  drop:{n:'Drop',e:'bounce',dir:1,s:.9,f:(u,k)=>{const [x,y]=off(k);return {dx:x*(1-u),dy:y*(1-u)}}},
  zoom:{n:'Zoom out',e:'out',f:(u,k)=>{const s=1+(1-u)*1.4*k.a;return {sx:s,sy:s,o:Math.min(1,k.u*2)}}},
  grow:{n:'Grow',e:'out',f:(u)=>({sx:u,sy:u})},
  spin:{n:'Spin',e:'out',f:(u,k)=>({r:-360*k.a*(1-u),sx:u,sy:u,o:Math.min(1,k.u*4)})},
  roll:{n:'Roll',e:'out',dir:0,s:.8,f:(u,k)=>{const [x,y]=off(k);return {dx:x*(1-u),dy:y*(1-u),r:(k.d===2||k.d===3?360:-360)*k.a*(1-u)}}},
  flip:{n:'Flip',e:'back',f:(u)=>({sx:u,sy:1})},
  stretch:{n:'Stretch',e:'elastic',s:.9,f:(u,k)=>({sx:1+(1-u)*.9*k.a,sy:Math.max(.02,1-(1-u)*.8*k.a),o:Math.min(1,k.u*8)})},
  swing:{n:'Swing',e:'out',s:.9,f:(u,k)=>({r:Math.cos(k.u*PI2*1.5)*38*k.a*(1-u),o:Math.min(1,k.u*5)})},
  blur:{n:'Blur',e:'out',f:(u,k)=>({bl:(1-u)*Math.min(k.W,k.H)*.05*k.a,o:Math.min(1,k.u*1.5)})},
  wipe:{n:'Wipe',e:'ease',dir:0,f:rev('wipe',.12)},
  iris:{n:'Circle',e:'ease',f:rev('iris')},
  split:{n:'Open up',e:'ease',dir:0,f:rev('split')},
  blinds:{n:'Blinds',e:'ease',dir:0,f:rev('blinds')},
  clock:{n:'Clock',e:'linear',s:.8,f:rev('clock')},
  diag:{n:'Corner',e:'ease',f:rev('diag')},
  glitch:{n:'Glitch',e:'linear',f:(u,k)=>{const q=Math.floor(k.u*14),v=(1-u)*k.a;return {dx:(rnd(q,1)-.5)*k.W*.09*v,dy:(rnd(q,2)-.5)*k.H*.03*v,sx:1+(rnd(q,3)-.5)*.35*v,o:u>=1?1:rnd(q,4)<.25*v?0:1}}},
  type:{n:'Type',txt:1,e:'linear',s:1.6,f:tx('type')},
  lfade:{n:'Letters fade',txt:1,e:'linear',s:1.2,f:tx('fade')},
  ldrop:{n:'Letters drop',txt:1,e:'linear',s:1.2,f:tx('drop')},
  lrise:{n:'Letters rise',txt:1,e:'linear',s:1.2,f:tx('rise')},
  lpop:{n:'Letters pop',txt:1,e:'linear',s:1.2,f:tx('pop')},
  lspin:{n:'Letters spin',txt:1,e:'linear',s:1.3,f:tx('spin')},
  words:{n:'Word by word',txt:1,e:'linear',s:1.4,f:tx('words')},
  mix:{n:'Shuffle',txt:1,e:'linear',s:1.4,f:tx('mix')}};
const LOOP={
  float:{n:'Float',f:(t,k)=>({dy:Math.sin(t*PI2/2.6)*k.H*.02*k.a})},
  bounce:{n:'Bounce',f:(t,k)=>({dy:-Math.abs(Math.sin(t*PI2/1.6))*k.H*.06*k.a})},
  pulse:{n:'Pulse',f:(t,k)=>{const s=1+Math.sin(t*PI2/1.4)*.06*k.a;return {sx:s,sy:s}}},
  heart:{n:'Heartbeat',f:(t,k)=>{const p=(t/1.2)%1,b=(c,w)=>Math.exp(-Math.pow((p-c)/w,2)),s=1+(b(.12,.05)+b(.34,.06)*.7)*.13*k.a;return {sx:s,sy:s}}},
  sway:{n:'Sway',f:(t,k)=>({r:Math.sin(t*PI2/2.4)*5*k.a})},
  shake:{n:'Shake',f:(t,k)=>({dx:noise(t*16,1)*k.W*.008*k.a,dy:noise(t*16,2)*k.W*.008*k.a,r:noise(t*14,3)*1.6*k.a})},
  wander:{n:'Wander',f:(t,k)=>({dx:noise(t*.6,5)*k.W*.03*k.a,dy:noise(t*.6,6)*k.H*.03*k.a,r:noise(t*.5,7)*4*k.a})},
  spin:{n:'Spin',f:(t,k)=>({r:360*t/3*Math.sign(k.a||1)})},
  jelly:{n:'Jelly',f:(t,k)=>{const s=Math.sin(t*PI2/.9)*.07*k.a;return {sx:1+s,sy:1-s}}},
  blink:{n:'Blink',f:(t)=>({o:(t/.9)%1<.6?1:0})},
  flicker:{n:'Flicker',f:(t,k)=>({o:1-Math.max(0,rnd(Math.floor(t*18),9)-.45)*.9*Math.min(1,k.a)})},
  wave:{n:'Letters wave',txt:1,f:(t,k)=>({tx:[{k:'wave',t,a:k.a}]})},
  dance:{n:'Letters dance',txt:1,f:(t,k)=>({tx:[{k:'dance',t,a:k.a}]})},
  rainbow:{n:'Rainbow',txt:1,f:(t,k)=>({tx:[{k:'rainbow',t,a:k.a}]})}};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k)?o[k]:null,def=(x)=>x&&own(x.t==='loop'?LOOP:IN,x.k);
// from files: only motions that exist, with sensible numbers
function clean(x){if(!x||typeof x!=='object')return null;const t=x.t==='loop'?'loop':x.t==='out'?'out':'in',o={k:String(x.k),t};if(!def(o))return null;const n=(v,d,a,b)=>Number.isFinite(+v)&&v!=null?clamp(+v,a,b):d;
  if(t==='loop')o.sp=n(x.sp,1,.05,10);else{o.n=Math.round(n(x.n,12,1,100000));if(def(o).dir!=null)o.d=n(x.d,def(o).dir,0,3)|0;if(typeof x.e==='string'&&own(TK().EASE,x.e))o.e=x.e}o.a=n(x.a,1,-5,5);if(x.tr)o.tr=1;return o}
// a motion as it is put on a layer: about half a second, text a little longer
function fresh(k,t,fps,len){const D=own(t==='loop'?LOOP:IN,k);if(!D)return null;const x={k,t,a:1};if(t==='loop')x.sp=1;else{x.n=Math.max(2,Math.min(Math.round((D.s||.6)*fps),Math.max(2,Math.floor(len*(t==='in'?.6:.5)))));if(D.dir!=null)x.d=D.dir}return x}
const add=(m,q)=>{if(q.dx)m.dx+=q.dx;if(q.dy)m.dy+=q.dy;if(q.sx!=null){m.sx*=q.sx;m.sy*=q.sy==null?q.sx:q.sy}if(q.r)m.r+=q.r;if(q.o!=null)m.o*=q.o;if(q.bl)m.bl+=q.bl;if(q.rev)m.rev=q.rev;if(q.tx)m.tx=(m.tx||[]).concat(q.tx)};
/* What the motions of a row add at frame f. i, o: first frame and end of its bar. */
function at(T,L,f,i,o,t){let m=null,k=null;
  for(const x of T.fx){const D=def(x);if(!D||D.txt&&!(L&&L.textSpec))continue;let u=0,sec=0;
    if(x.t==='loop')sec=(f-i)/t.fps*(x.sp||1);else if(x.t==='in'){if(f>=i+x.n)continue;u=clamp((f-i)/x.n,0,1)}else{if(f<o-x.n)continue;u=clamp((o-f)/x.n,0,1)}
    if(!k){const b=T._box||(T._box=null,restBox(T,L)),W=S().docW,H=S().docH;k={x:b.x,y:b.y,w:b.w,h:b.h,W,H}}
    if(!m)m={dx:0,dy:0,sx:1,sy:1,r:0,o:1,bl:0,rev:null,tx:null};k.a=x.a==null?1:x.a;k.d=x.d==null?D.dir||0:x.d;k.u=u;
    add(m,D.f(x.t==='loop'?sec:TK().ez(x.e||D.e||'linear',u),k))}
  return m}
// where the layer is on the page without animation: what sides, wipes and circles are measured from
const boxes=new WeakMap();
function restBox(T,L){if(L.type==='group'&&T.tag==='scene')return {x:0,y:0,w:S().docW,h:S().docH};if(L.adj||L.fillSpec)return {x:0,y:0,w:S().docW,h:S().docH};
  if(L.type==='group')return TK().boxOf(L)||{x:0,y:0,w:S().docW,h:S().docH};
  const p=T.b.p,key=[C().verOf(L.canvas),p,T.b.r].join(),h=boxes.get(L);if(h&&h.key===key)return h.b;const b=TK().inkOf(L),w=L.canvas.width,q=TK().toXY(T,w,L.canvas.height,p,T.b.r,1,1),M=TK().onPage(w,L.canvas.height,q[0],q[1],T.b.r),P=[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].map(a=>TK().pt(M,a[0],a[1])),xs=P.map(a=>a[0]),ys=P.map(a=>a[1]);
  const r={x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};boxes.set(L,{key,b:r});return r}
/* ---------------- letters ---------------- */
const EZ=(e,u)=>TK().ez(e,u);
/* What one letter does. i: its number, n: how many there are, w, wn: the same for words, z: its size, x: the motion {k,u | t,a,d} */
function letter(x,i,n,w,wn,z){const byWord=x.k==='words',N=byWord?wn:n,I=byWord?w:i,d=N<2?1:Math.max(.16,1/(1+(N-1)*.3)),u=x.u==null?1:clamp((x.u-(1-d)*(N<2?0:I/(N-1)))/d,0,1),a=x.a==null?1:x.a;
  switch(x.k){
    case 'type':return {o:x.u>=1||I<Math.floor(x.u*N+1e-6)?1:0};
    case 'fade':return {o:u};
    case 'drop':{const q=EZ('bounce',u);return {dy:-(1-q)*z*2.2*a,o:Math.min(1,u*4)}}
    case 'rise':{const q=EZ('out',u);return {dy:(1-q)*z*.9*a,o:Math.min(1,u*2)}}
    case 'pop':{const q=EZ('back',u);return {s:q,o:Math.min(1,u*5)}}
    case 'spin':{const q=EZ('out',u);return {s:q,r:(1-q)*-270*a,o:Math.min(1,u*3)}}
    case 'words':{const q=EZ('back',u);return {s:.4+.6*q,o:Math.min(1,u*3)}}
    case 'mix':return u>=1?{}:u<=0?{o:0}:{o:.75,ch:'ABCDEFGHJKLMNPRSTUVWXYZ23456789#%&@'[Math.floor(rnd(i,Math.floor(x.u*34))*34)]};
    case 'wave':return {dy:Math.sin(x.t*PI2/1.5-i*.55)*z*.14*a};
    case 'dance':return {r:noise(x.t*3.2+i*7,i)*14*a,dy:noise(x.t*3.2+i*3,i+50)*z*.07*a,s:1+noise(x.t*3+i,i+90)*.07*a};
    case 'rainbow':return {c:`hsl(${((x.t*110+i*24)%360).toFixed(0)},95%,${62}%)`}}
  return {}}
const join=(A,B)=>{const o=Object.assign({},A);if(B.dx)o.dx=(o.dx||0)+B.dx;if(B.dy)o.dy=(o.dy||0)+B.dy;if(B.s!=null)o.s=(o.s==null?1:o.s)*B.s;if(B.r)o.r=(o.r||0)+B.r;if(B.o!=null)o.o=(o.o==null?1:o.o)*B.o;if(B.c)o.c=B.c;if(B.ch)o.ch=B.ch;return o};
/* Draws letters G ({t,x,y,w,s,i,wi}) under the current transform; put(g,q,ch,stroke,color) draws one of them with its start at 0,0. */
const states=(G,X)=>{const n=G.length?G[G.length-1].i+1:0,wn=G.length?G[G.length-1].wi+1:0,W=X.some(x=>x.k==='words')?new Map():null;
  // words grow about their own middle, so their letters keep together
  if(W)for(const q of G){const w=W.get(q.wi)||[1e9,-1e9];w[0]=Math.min(w[0],q.x);w[1]=Math.max(w[1],q.x+q.w);W.set(q.wi,w)}
  return G.map(q=>X.map(x=>{const a=letter(x,q.i,n,q.wi,wn,q.s.size);if(x.k==='words'&&a.s!=null){const w=W.get(q.wi);a.dx=(q.x+q.w/2-(w[0]+w[1])/2)*(a.s-1)}return a}).reduce(join,{}))};
function drawLetters(g,G,X,put,stroked,st){const n=G.length?G[G.length-1].i+1:0;st=st||states(G,X);
  for(const pass of stroked?[1,0]:[0])G.forEach((q,j)=>{const a=st[j],o=a.o==null?1:a.o,s=a.s==null?1:a.s;if(o<=.003||Math.abs(s)<.004)return;const h=q.s.size*.34;g.save();g.globalAlpha*=clamp(o,0,1);g.translate(q.x+q.w/2+(a.dx||0),q.y-h+(a.dy||0));if(a.r)g.rotate(a.r*Math.PI/180);if(s!==1)g.scale(s,s);g.translate(-q.w/2,h);put(g,q,a.ch||q.t,!!pass,a.c);g.restore()});
  // the blinking line after the last typed letter
  const ty=X.find(x=>x.k==='type'&&x.u<1);if(ty&&G.length){const c=Math.floor(ty.u*n+1e-6),q=G.find(z=>z.i===c)||G[G.length-1];if(Math.floor(ty.u*24)%4<3){g.fillStyle=q.s.color;g.fillRect(q.x-q.s.size*.02,q.y-q.s.size*.76,Math.max(1,q.s.size*.05),q.s.size*.95)}}}
/* A text layer with its letters moved: {c, dx, dy}, dx,dy from the corner of the layer's own picture. */
function letters(L){const X=L._an&&L._an.tx;if(!X||!L.textSpec||!window.SupText.glyphs)return null;const T=window.SupText.glyphs(L);if(!T)return bent(L,X);
  // only as large as the letters reach at this moment
  const st=states(T.g,X),M=T.M,k=Math.max(Math.hypot(M[0],M[1]),Math.hypot(M[2],M[3]));let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;if(T.box){x0=T.box[0];y0=T.box[1];x1=T.box[2];y1=T.box[3]}
  T.g.forEach((q,j)=>{const a=st[j],s=a.s==null?1:Math.abs(a.s),o=a.o==null?1:a.o;if(o<=.003||s<.004)return;const z=q.s.size,cx=q.x+q.w/2+(a.dx||0),cy=q.y-z*.34+(a.dy||0),X0=M[0]*cx+M[2]*cy+M[4],Y0=M[1]*cx+M[3]*cy+M[5],r=(a.r?Math.hypot(q.w/2+z*.3,z*.95):0)*s*k,w=a.r?r:(q.w/2+z*.3)*s*k,h=a.r?r:z*.95*s*k;x0=Math.min(x0,X0-w);x1=Math.max(x1,X0+w);y0=Math.min(y0,Y0-h);y1=Math.max(y1,Y0+h)});
  if(x1<x0)return {c:C().mkCanvas(1,1),dx:0,dy:0};const e=Math.ceil((T.stroked?T.sw*k:0)+3);x0=Math.floor(x0)-e;y0=Math.floor(y0)-e;const w=Math.ceil(x1)+e-x0,h=Math.ceil(y1)+e-y0;if(w*h>6e7)return null;
  const c=C().mkCanvas(w,h),g=c.getContext('2d');g.setTransform(M[0],M[1],M[2],M[3],M[4]-x0,M[5]-y0);T.start(g);drawLetters(g,T.g,X,T.put,T.stroked,st);g.setTransform(1,0,0,1,0,0);return {c,dx:x0,dy:y0}}
// text on a curve can't be taken apart: it fades or is uncovered from the left instead
function bent(L,X){const x=X.find(q=>q.u!=null);if(!x||x.u>=1)return null;const w=L.canvas.width,h=L.canvas.height,c=C().mkCanvas(w,h),g=c.getContext('2d');if(x.k==='type'||x.k==='mix'){g.beginPath();g.rect(0,0,w*x.u,h);g.clip()}else g.globalAlpha=x.u;g.drawImage(L.canvas,0,0);return {c,dx:0,dy:0}}
/* ---------------- small moving pictures of the motions ---------------- */
const demo=(w)=>{const s='Text',G=[],z=w*.3,f=`800 ${z}px Montserrat, Inter, sans-serif`,m=document.createElement('canvas').getContext('2d');m.font=f;const all=m.measureText(s).width;let x=-all/2;[...s].forEach((t,i)=>{const cw=m.measureText(t).width;G.push({t,x,y:z*.34,w:cw,s:{size:z,color:'#fff'},i,wi:i>1?1:0});x+=cw});return {G,f}};
let demoText=null;
/* Draws the motion x (as in a row) into the canvas c at the time ms: one run, a short rest, and again. */
function preview(c,x,ms){const D=def(x),g=c.getContext('2d'),W=c.width,H=c.height;if(!D)return;g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.clearRect(0,0,W,H);
  const b=W*.34,k={W,H,x:(W-b)/2,y:(H-b)/2,w:b,h:b,a:(x.a||1)*(x.t==='loop'?1.7:1),d:x.d==null?D.dir||0:x.d},s=ms/1000,run=(D.s||.7)*1.15,tot=run+.75;let q,m={dx:0,dy:0,sx:1,sy:1,r:0,o:1,bl:0,rev:null,tx:null};
  if(x.t==='loop')q=D.f(s,k);else{const p=s%tot;k.u=x.t==='in'?clamp(p/run,0,1):clamp(1-(p-.45)/run,0,1);q=D.f(TK().ez(x.e||D.e||'linear',k.u),k)}add(m,q);
  if(m.o<=0)return;g.globalAlpha=clamp(m.o,0,1);const col=getComputedStyle(document.documentElement).getPropertyValue('--acc').trim()||'#3d7bff';if(m.bl)g.filter=`blur(${m.bl}px)`;
  g.translate(W/2+m.dx,H/2+m.dy);g.rotate(m.r*Math.PI/180);g.scale(m.sx,m.sy);
  if(D.txt){demoText=demoText||demo(W);if(demoText.w!==W){demoText=demo(W);demoText.w=W}g.font=demoText.f;drawLetters(g,demoText.G,m.tx||[],(g,z,ch,st,c2)=>{g.fillStyle=c2||'#fff';g.fillText(ch,0,0)},false)}
  else{const r=b*.2;g.fillStyle=col;g.beginPath();g.roundRect(-b/2,-b/2,b,b,r);g.fill();g.fillStyle='#ffffffd0';g.beginPath();g.arc(-b*.16,-b*.16,b*.1,0,PI2);g.fill()}
  g.filter='none';g.setTransform(1,0,0,1,0,0);if(m.rev)C().uncover(g,m.rev)}
window.SupMotion={IN,LOOP,def,clean,fresh,at,letters,preview,restBox,rnd,noise};
})();
