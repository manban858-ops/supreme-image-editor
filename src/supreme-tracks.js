/* Supreme tracks — the timeline in which every layer has a bar and keys of its own.
   This file is the part without buttons: what is stored, how the picture of a moment is worked out from it, and how changes made on the
   canvas become keys. The window is in supreme-tracksui.js, the ready-made motions in supreme-motion.js.

   Sup.anim.tk = {v, fps, len (frames), t (the moment shown), auto, loop, mb (motion blur), rows:{layer id: row}, snd:[sounds], cam}
   row = {in, out (null = to the end), v (shown at all), a:[x,y] (the point it turns and grows about, in the layer's own picture; for folders on
     the page), b:{p,s,r,o,bl} (how it is without keys), k:{p,s,r,o,bl:[{f,v,e}]}, fx:[ready-made motions], fit:[x,y,turn] (where its mask fits), cv}
   p place · s size · r turn · o opacity · bl blur. A key's e says how the way to the NEXT key is travelled.

   The layers on the page always show one moment. Everything that has keys is set from here (show), everything else is the layer's own.
   While the timeline is closed the layers are "at rest": as they are without any animation, so drawing goes on as if there were none.
   ap remembers how a layer was set; what differs from it later was done by the user and is written into the row (record). */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>C().S,isG=(L)=>!!(L&&L.type==='group'),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d)=>Number.isFinite(+v)&&v!==null&&v!==''?+v:d,r3=(v)=>Math.round(v*1000)/1000;
const copy=(o)=>o==null?o:JSON.parse(JSON.stringify(o)),opOf=(L)=>L.opacity==null?1:+L.opacity,rotOf=(L)=>+L.rot||0;
const PROPS={p:{n:'Position',d:2},s:{n:'Size',d:2},r:{n:'Rotation',d:1},o:{n:'Opacity',d:1},bl:{n:'Blur',d:1}};
/* ---------------- ways of getting from one key to the next ---------------- */
const bounce=(x)=>{const n=7.5625,d=2.75;if(x<1/d)return n*x*x;if(x<2/d)return n*(x-=1.5/d)*x+.75;if(x<2.5/d)return n*(x-=2.25/d)*x+.9375;return n*(x-=2.625/d)*x+.984375};
const EASE={
  ease:['Smooth',t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2],linear:['Even',t=>t],out:['Slows down',t=>1-Math.pow(1-t,3)],in:['Speeds up',t=>t*t*t],
  back:['Overshoots',t=>{const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)}],windup:['Swings back first',t=>{const c=1.70158;return (c+1)*t*t*t-c*t*t}],
  bounce:['Bounces',bounce],elastic:['Springs',t=>t<=0?0:t>=1?1:Math.pow(2,-10*t)*Math.sin((t*10-.75)*(2*Math.PI)/3)+1],hold:['Jumps',t=>t>=1?1:0]};
const ez=(e,t)=>(EASE[e]||EASE.ease)[1](clamp(t,0,1));
/* ---------------- what is stored ---------------- */
const blank=()=>({v:1,fps:24,len:120,t:0,auto:true,loop:true,mb:{on:false,sh:.5},rows:{},snd:[],cam:null});
const holder=()=>{const st=S();if(!st.anim)st.anim={v:2,frames:[],cur:0,loop:'loop',onion:false,onionN:1,onionOp:.3,record:true};return st.anim};
function tk(mk){const a=S().anim;if(a&&a.tk)return a.tk;return mk?holder().tk=blank():null}
const row=(id)=>{const t=tk();return t&&Object.prototype.hasOwnProperty.call(t.rows,id)?t.rows[id]:null};
/* A bar without an end goes on to the end of the folder around it, or of the timeline. */
const ends=new WeakMap();
function spans(){const t=tk();if(!t)return;(function w(a,i,o){for(const L of a||[]){const T=row(L.id);if(T)ends.set(T,o);if(isG(L))w(L.children,T?Math.max(i,T.in):i,T&&T.out!=null?Math.min(o,T.out):o)}})(S().layers,0,t.len)}
const endOf=(T,t)=>{if(T&&T.out!=null)return T.out;const o=T&&ends.get(T);return o==null?(t||tk()).len:o};
// from when to when a layer without a row of its own is seen
function around(L){const t=tk(true);let r=[0,t.len];(function w(a,i,o){for(const q of a||[]){if(q===L){r=[i,o];return true}if(isG(q)){const T=row(q.id);if(w(q.children,T?Math.max(i,T.in):i,T?Math.min(o,T.out!=null?T.out:o):o))return true}}return false})(S().layers,0,t.len);return r}
const all=()=>{const o=[];(function w(a){for(const L of a||[]){o.push(L);if(isG(L))w(L.children)}})(S().layers);return o};
/* ---------------- place, turn and size about a point ---------------- */
const rs=(r,sx,sy,x,y)=>{const a=r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [c*sx*x-s*sy*y,s*sx*x+c*sy*y]};
const pt=(M,x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]],mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
const inv=(M)=>{const d=M[0]*M[3]-M[1]*M[2]||1e-12;return [M[3]/d,-M[1]/d,-M[2]/d,M[0]/d,(M[2]*M[5]-M[3]*M[4])/d,(M[1]*M[4]-M[0]*M[5])/d]};
const onPage=(w,h,x,y,r)=>{const q=rs(r,1,1,-w/2,-h/2),a=r*Math.PI/180;return [Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),x+w/2+q[0],y+h/2+q[1]]};
// the layer's own x,y for a place p of its row, and back
function toXY(T,w,h,p,r,sx,sy){if(!r&&sx===1&&sy===1)return [p[0],p[1]];const x=T.a[0]-w/2,y=T.a[1]-h/2,q=rs(r,sx,sy,x,y);return [p[0]+x-q[0],p[1]+y-q[1]]}
function fromXY(T,w,h,x,y,r,sx,sy){if(!r&&sx===1&&sy===1)return [x,y];const u=T.a[0]-w/2,v=T.a[1]-h/2,q=rs(r,sx,sy,u,v);return [x+q[0]-u,y+q[1]-v]}
/* ---------------- rows ---------------- */
// the middle of what can be seen on a layer, in its own picture
const inks=new WeakMap();
function inkOf(L){const c=L.canvas;if(L.adj||L.fillSpec||L.film)return {x:0,y:0,w:c.width,h:c.height};const v=C().verOf(c),h=inks.get(c);if(h&&h.v===v)return Object.assign({},h.b);let b=null;try{b=C().alphaBounds(c,6)}catch(e){}b=b||{x:0,y:0,w:c.width,h:c.height};inks.set(c,{v,b});return Object.assign({},b)}
// the box of a layer or folder on the page, as it stands now
function boxOf(L){if(isG(L)){let b=null;for(const q of L.children||[]){if(q.visible===false&&!row(q.id))continue;const z=boxOf(q);if(z)b=b?[Math.min(b[0],z.x),Math.min(b[1],z.y),Math.max(b[2],z.x+z.w),Math.max(b[3],z.y+z.h)]:[z.x,z.y,z.x+z.w,z.y+z.h]}return b?{x:b[0],y:b[1],w:b[2]-b[0],h:b[3]-b[1]}:null}
  if(L.adj)return null;const b=inkOf(L),M=C().picM(L,0,0),P=[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].map(p=>pt(M,p[0],p[1])),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);return {x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)}}
/* A row for a layer that has none yet. `was` is how the layer looked before the change that is being recorded. */
function need(L,was){const t=tk(true),have=row(L.id);if(have)return have;const g=isG(L),q=was||{x:+L.x||0,y:+L.y||0,rot:rotOf(L),op:opOf(L),vis:L.visible!==false},T={in:around(L)[0],out:null,v:q.vis,k:{},fx:[]};
  if(g){const b=boxOf(L)||{x:0,y:0,w:S().docW,h:S().docH};T.a=[r3(b.x+b.w/2),r3(b.y+b.h/2)];T.b={p:[0,0],s:[1,1],r:0,o:q.op,bl:0}}
  else{const b=inkOf(L);T.a=[b.x+b.w/2,b.y+b.h/2];T.fit=[q.x,q.y,q.rot];T.b={s:[1,1],r:q.rot,o:q.op,bl:0};T.b.p=fromXY(T,L.canvas.width,L.canvas.height,q.x,q.y,q.rot,1,1)}
  t.rows[L.id]=T;spans();return T}
/* ---------------- the value at a moment ---------------- */
const mix=(a,b,u)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*u):a+(b-a)*u;
function val(K,b,f,curved){if(!K||!K.length)return b;const n=K.length;if(f<=K[0].f)return K[0].v;if(f>=K[n-1].f)return K[n-1].v;
  let i=0;while(i<n-2&&f>=K[i+1].f)i++;const A=K[i],B=K[i+1],u=ez(A.e,(f-A.f)/Math.max(1e-6,B.f-A.f));
  if(curved&&n>2&&A.e!=='hold'){const P=K[Math.max(0,i-1)].v,Q=K[Math.min(n-1,i+2)].v,u2=u*u,u3=u2*u;return A.v.map((v,j)=>.5*((2*v)+(-P[j]+B.v[j])*u+(2*P[j]-5*v+4*B.v[j]-Q[j])*u2+(-P[j]+3*v-3*B.v[j]+Q[j])*u3))}
  return mix(A.v,B.v,u)}
function lookAt(T,f,L){const t=tk(),k=T.k,b=T.b,i=T.in,o=endOf(T,t),q={p:val(k.p,b.p,f,T.cv),s:val(k.s,b.s,f),r:val(k.r,b.r,f),o:val(k.o,b.o,f),bl:val(k.bl,b.bl||0,f),on:T.v&&f>=i&&f<o};
  if(q.on&&T.fx&&T.fx.length&&window.SupMotion)q.m=window.SupMotion.at(T,L,f,i,o,t);return q}
/* ---------------- showing a moment ---------------- */
let ap=new Map(),busy=0,rest=true;
const mark=(L)=>ap.set(L.id,isG(L)?{g:1,op:opOf(L),vis:L.visible!==false}:{c:L.canvas,w:L.canvas.width,h:L.canvas.height,x:+L.x||0,y:+L.y||0,rot:rotOf(L),op:opOf(L),vis:L.visible!==false});
const markAll=()=>{ap=new Map();for(const L of all())mark(L)};
function put(L,T,q){const m=q.m;let p=q.p,sx=q.s[0],sy=q.s[1],r=q.r,o=q.o,bl=q.bl||0;const an={};let any=false;
  if(m){if(m.dx||m.dy)p=[p[0]+(m.dx||0),p[1]+(m.dy||0)];if(m.sx!=null){sx*=m.sx;sy*=m.sy}if(m.r)r+=m.r;if(m.o!=null)o*=m.o;if(m.bl)bl+=m.bl;if(m.rev){an.rev=m.rev;any=true}if(m.tx&&L.textSpec){an.tx=m.tx;any=true}}
  if(bl>.3){an.blur=Math.round(bl*10)/10;any=true}
  if(isG(L)){if(p[0]||p[1]||r||sx!==1||sy!==1){const q2=rs(r,sx,sy,-T.a[0],-T.a[1]),a=r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);an.m=[c*sx,s*sx,-s*sy,c*sy,p[0]+T.a[0]+q2[0],p[1]+T.a[1]+q2[1]].map(v=>Math.round(v*1e5)/1e5);any=true}}
  else if(!L.adj){const w=L.canvas.width,h=L.canvas.height,z=toXY(T,w,h,p,r,sx,sy);L.x=r3(z[0]);L.y=r3(z[1]);L.rot=r3(((r+540)%360+360)%360-180);sx=r3(Math.abs(sx)<1e-3?1e-3*(sx<0?-1:1):sx);sy=r3(Math.abs(sy)<1e-3?1e-3*(sy<0?-1:1):sy);if(sx!==1||sy!==1){an.sx=sx;an.sy=sy;any=true}
    if(L.mask&&L.maskLink!==false&&T.fit&&(any||Math.abs(L.x-T.fit[0])>.001||Math.abs(L.y-T.fit[1])>.001||Math.abs(L.rot-T.fit[2])>.001)){an.fit=T.fit;any=true}}
  L.opacity=clamp(r3(o),0,1);L.visible=!!q.on;if(any)L._an=an;else if(L._an)delete L._an}
/* Sets every layer that has a row to the moment f (whole frames, or parts of one for motion blur). */
function apply(f){const t=tk();if(!t)return;spans();busy++;try{for(const L of all()){const T=row(L.id);if(L.film&&window.SupFilm)window.SupFilm.to(L,T,f,t);if(T)put(L,T,lookAt(T,f,L));else if(L._an)delete L._an}}finally{busy--}}
/* Everything as it is without animation. */
function atRest(){const t=tk();busy++;try{for(const L of all()){const T=t&&row(L.id);if(L._an)delete L._an;if(!T)continue;if(L.film&&window.SupFilm)window.SupFilm.to(L,T,T.in,t);const b=T.b;
    if(!isG(L)&&!L.adj){const z=toXY(T,L.canvas.width,L.canvas.height,b.p,b.r,1,1);L.x=r3(z[0]);L.y=r3(z[1]);L.rot=r3(b.r);
      if(L.mask&&L.maskLink!==false&&T.fit){const dx=Math.round(L.x-T.fit[0]),dy=Math.round(L.y-T.fit[1]);if(dx||dy)C().shiftMask(L,dx,dy)}T.fit=[L.x,L.y,L.rot]}
    L.opacity=b.o;L.visible=T.v}}finally{busy--}}
/* ---------------- changes made on the canvas ---------------- */
function keyAt(K,f){return K?K.find(k=>Math.abs(k.f-f)<.5):null}
function setKey(T,q,f,v,e){const K=T.k[q]||(T.k[q]=[]),o=keyAt(K,f);if(o){o.v=copy(v);if(e)o.e=e;return o}const prev=K.filter(k=>k.f<f).pop(),k={f,v:copy(v),e:e||(prev?prev.e:'ease')};K.push(k);K.sort((a,b)=>a.f-b.f);return k}
/* A value was changed at the moment shown: into the key there, into two new keys (automatic keys: the start keeps what it was), or for good. */
function set(T,q,v,f,force){const t=tk(),K=T.k[q];if(K&&K.length){setKey(T,q,f,v);return true}if(force||t.auto&&f>T.in){if(f>T.in&&!force)T.k[q]=[{f:T.in,v:copy(T.b[q]),e:'ease'}];setKey(T,q,f,v);return true}T.b[q]=copy(v);return true}
function shift(T,q,d){const add=(v)=>Array.isArray(v)?v.map((x,i)=>x+d[i]):v+d;T.b[q]=add(T.b[q]);for(const k of T.k[q]||[])k.v=add(k.v)}
/* The layer got a different picture (grown by painting, retyped, turned pixels): its contents stayed where they were on the page, so its
   point and all its places are carried over to the new picture. */
function carry(L,T,a,M){const Mo=onPage(a.w,a.h,a.x,a.y,a.rot),w=L.canvas.width,h=L.canvas.height,Mn=onPage(w,h,+L.x||0,+L.y||0,rotOf(L)),D=pt(Mo,T.a[0],T.a[1]),A=pt(inv(Mn),D[0],D[1]),th=rotOf(L)-a.rot,F=T.fit;
  if(F){const G=mul(onPage(a.w,a.h,F[0],F[1],F[2]),mul(inv(Mo),Mn)),c=pt(G,w/2,h/2);T.fit=[r3(c[0]-w/2),r3(c[1]-h/2),r3(F[2]+th)]}
  const d=[T.a[0]-A[0],T.a[1]-A[1]];if(Math.abs(d[0])>1e-6||Math.abs(d[1])>1e-6)shift(T,'p',d);if(Math.abs(th)>1e-6)shift(T,'r',th);T.a=A.map(v=>Math.round(v*1e4)/1e4)}
const far=(a,b)=>Math.abs(a-b)>.0015;
/* Compares every layer with how it was set and writes what the user changed into the rows. Returns true when something was written. */
function record(){const t=tk();if(!t||busy)return false;let ch=false;const f=t.t,open=!rest;
  // a folder moved as a whole gets the move itself, its layers stay
  if(open){const G=C().getActive();if(G&&isG(G)&&(row(G.id)||t.auto&&f>0)){const lv=[];C().eachLeaf(G.children,L=>{if(!L.adj&&!L.fillSpec)lv.push(L)});const d=lv.map(L=>{const a=ap.get(L.id);return a&&a.c===L.canvas?[(+L.x||0)-a.x,(+L.y||0)-a.y]:null});
      if(d.length&&d[0]&&(far(d[0][0],0)||far(d[0][1],0))&&d.every(q=>q&&!far(q[0],d[0][0])&&!far(q[1],d[0][1]))){const [dx,dy]=d[0];for(const L of lv){L.x-=dx;L.y-=dy;if(L.mask&&L.maskLink!==false)C().shiftMask(L,-dx,-dy)}if(G.mask&&G.maskLink!==false)C().shiftMask(G,-dx,-dy);
        const T=need(G),v=val(T.k.p,T.b.p,f,T.cv);set(T,'p',[r3(v[0]+dx),r3(v[1]+dy)],f);ch=true}}}
  for(const L of all()){const a=ap.get(L.id);if(!a){mark(L);continue}let T=row(L.id);const g=isG(L);
    if(!g){if(a.c!==L.canvas||a.w!==L.canvas.width||a.h!==L.canvas.height){if(T&&!L.adj){carry(L,T,a);ch=true}a.c=L.canvas;a.w=L.canvas.width;a.h=L.canvas.height;a.x=+L.x||0;a.y=+L.y||0;a.rot=rotOf(L)}
      const x=+L.x||0,y=+L.y||0,r=rotOf(L),mv=far(x,a.x)||far(y,a.y),tn=far(r,a.rot);
      if((mv||tn)&&!L.adj&&!L.fillSpec&&(T||open&&t.auto&&f>0)){const w=a.w,h=a.h;if(!T)T=need(L,a);
        const z=open?lookAt(T,f,L):{s:[1,1]},m=z.m||{},sx=z.s[0]*(m.sx==null?1:m.sx),sy=z.s[1]*(m.sy==null?1:m.sy),p0=fromXY(T,w,h,a.x,a.y,a.rot,sx,sy),p1=fromXY(T,w,h,x,y,r,sx,sy),d=[p1[0]-p0[0],p1[1]-p0[1]];let dr=r-a.rot;dr=((dr+540)%360+360)%360-180;
        if(!open){if(mv||tn)shift(T,'p',d);if(tn)shift(T,'r',dr)}
        else{if(far(d[0],0)||far(d[1],0))set(T,'p',[r3(z.p[0]+d[0]),r3(z.p[1]+d[1])],f);if(tn)set(T,'r',r3(z.r+dr),f)}
        // the mask went along with the drag: it fits the layer at its new place now
        if(L.mask&&L.maskLink!==false&&T.fit&&mv){T.fit=[r3(T.fit[0]+x-a.x),r3(T.fit[1]+y-a.y),T.fit[2]]}ch=true}}
    const o=opOf(L),vis=L.visible!==false;
    if(far(o,a.op)&&(T||open&&t.auto&&f>0)){if(!T)T=need(L,a);if(!open){T.b.o=o;if(T.k.o)for(const k of T.k.o)k.v=clamp(a.op>.02?k.v*o/a.op:o,0,1)}else{const z=lookAt(T,f,L),k=z.m&&z.m.o!=null?z.m.o:1;set(T,'o',clamp(k>.05?r3(o/k):o,0,1),f)}ch=true}
    if(vis!==a.vis&&T){T.v=vis;ch=true}}
  if(ch){if(open)apply(f);markAll()}return ch}
/* ---------------- the page itself was cropped, turned or resized by M ---------------- */
function pageChanged(M,flip,before){const t=tk();if(!t)return;const s=flip?-1:1;
  for(const L of all()){const T=row(L.id);if(!T)continue;const lin=(v)=>[M[0]*v[0]+M[2]*v[1],M[1]*v[0]+M[3]*v[1]];
    if(isG(L)){T.a=pt(M,T.a[0],T.a[1]);T.b.p=lin(T.b.p);for(const k of T.k.p||[])k.v=lin(k.v);T.b.r*=s;for(const k of T.k.r||[])k.v*=s;continue}
    const a=before.get(L.id);if(!a||L.adj)continue;const w=L.canvas.width,h=L.canvas.height,D=pt(M,...pt(onPage(a.w,a.h,a.x,a.y,a.rot),T.a[0],T.a[1])),A=pt(inv(onPage(w,h,+L.x||0,+L.y||0,rotOf(L))),D[0],D[1]),off=rotOf(L)-s*a.rot;
    const mp=(p)=>{const q=pt(M,p[0]+T.a[0],p[1]+T.a[1]);return [r3(q[0]-A[0]),r3(q[1]-A[1])]},mr=(r)=>r3(s*r+off);T.b.p=mp(T.b.p);for(const k of T.k.p||[])k.v=mp(k.v);T.b.r=mr(T.b.r);for(const k of T.k.r||[])k.v=mr(k.v);
    const kk=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]));if(Math.abs(kk-1)>1e-6){T.b.bl*=kk;for(const k of T.k.bl||[])k.v*=kk}
    if(T.fit){const c0=pt(M,a.x+a.w/2,a.y+a.h/2),e=[(+L.x||0)+w/2-c0[0],(+L.y||0)+h/2-c0[1]],c=pt(M,T.fit[0]+a.w/2,T.fit[1]+a.h/2);T.fit=[r3(c[0]+e[0]-w/2),r3(c[1]+e[1]-h/2),mr(T.fit[2])]}T.a=A.map(r3)}
  if(t.cam)for(const k of t.cam){const c=C().camXf({x:k.v[0],y:k.v[1],z:k.v[2],r:k.v[3]},M);k.v=[c.x,c.y,c.z,c.r]}
  if(!rest)apply(t.t);markAll()}
const before=()=>{sync();const m=new Map();for(const L of all())if(!isG(L))m.set(L.id,{w:L.canvas.width,h:L.canvas.height,x:+L.x||0,y:+L.y||0,rot:rotOf(L)});return m};
/* ---------------- undo ---------------- */
let last=null; // the newest description handed to the undo list: the same words are kept only once
function sync(){try{return record()}catch(e){console.warn(e);return false}}
function snap(){const t=tk();if(!t)return null;const s=JSON.stringify({fps:t.fps,len:t.len,loop:t.loop,mb:t.mb,rows:t.rows,snd:t.snd,cam:t.cam});if(last&&last===s)return last;return last=s}
function back(s){const t0=tk();if(!s){if(t0){const a=S().anim;a.tk=null;if(a.mode==='tracks'){tk(true);a.tk.t=0}if(!rest)apply(0)}markAll();return}
  const t=tk(true),n=JSON.parse(s);for(const k of Object.keys(n))t[k]=n[k];t.t=clamp(t.t,0,Math.max(0,t.len-1));if(rest){busy++;try{for(const L of all())if(L._an)delete L._an}finally{busy--}atRest()}else apply(t.t);markAll()}
/* ---------------- files ---------------- */
const okE=(e)=>typeof e==='string'&&Object.prototype.hasOwnProperty.call(EASE,e)?e:'ease';
const fin=(v,d,a,b)=>clamp(num(v,d),a,b),BIG=1e6;
function cleanVal(q,v){if(PROPS[q].d===2){const d=q==='s'?1:0,a=Array.isArray(v)?v:[];return [fin(a[0],d,-BIG,BIG),fin(a[1],d,-BIG,BIG)]}return q==='o'?fin(v,1,0,1):q==='bl'?fin(v,0,0,2000):fin(v,0,-BIG,BIG)}
function cleanKeys(q,K,len){if(!Array.isArray(K))return [];const seen=new Set();return K.slice(0,5000).filter(k=>k&&typeof k==='object').map(k=>({f:Math.round(fin(k.f,0,0,BIG)),v:cleanVal(q,k.v),e:okE(k.e)})).sort((a,b)=>a.f-b.f).filter(k=>!seen.has(k.f)&&seen.add(k.f))}
function cleanRow(o){if(!o||typeof o!=='object')return null;const b=o.b&&typeof o.b==='object'?o.b:{},T={in:Math.round(fin(o.in,0,0,BIG)),out:o.out==null?null:Math.round(fin(o.out,1,1,BIG)),v:o.v!==false,a:cleanVal('p',o.a),b:{},k:{},fx:[]};if(T.out!=null&&T.out<=T.in)T.out=T.in+1;
  for(const q of Object.keys(PROPS)){T.b[q]=cleanVal(q,b[q]);const K=cleanKeys(q,o.k&&o.k[q]);if(K.length)T.k[q]=K}if(Array.isArray(o.fit))T.fit=[fin(o.fit[0],0,-BIG,BIG),fin(o.fit[1],0,-BIG,BIG),fin(o.fit[2],0,-BIG,BIG)];if(o.cv)T.cv=true;
  if(Array.isArray(o.fx)&&window.SupMotion)T.fx=o.fx.slice(0,40).map(window.SupMotion.clean).filter(Boolean);if(o.off!=null)T.off=Math.round(fin(o.off,0,-BIG,BIG));if(o.sp!=null)T.sp=fin(o.sp,1,.05,20);if(typeof o.tag==='string'&&/^[\w-]{1,24}$/.test(o.tag))T.tag=o.tag;if(o.tr&&typeof o.tr==='object'&&window.SupScenes&&Object.prototype.hasOwnProperty.call(window.SupScenes.TR,o.tr.k))T.tr={k:String(o.tr.k),n:Math.round(fin(o.tr.n,12,1,BIG)),d:o.tr.d==null?null:fin(o.tr.d,0,0,3)|0};return T}
/* What goes into a project file. Layers get new names when it is opened: `ids` maps the old ones. */
function save(){const t=tk();if(!t)return null;const here=new Set(all().map(L=>L.id)),rows={};for(const id of Object.keys(t.rows))if(here.has(id))rows[id]=t.rows[id];if(!Object.keys(rows).length&&!t.snd.length&&!t.cam&&(S().anim.mode!=='tracks'||t.len===120&&t.fps===24))return null;
  return copy({v:1,fps:t.fps,len:t.len,t:t.t,auto:t.auto,loop:t.loop,mb:t.mb,rows,cam:t.cam,snd:t.snd.map(s=>window.SupSound?window.SupSound.out(s):s)})}
function load(d,ids){if(!d||typeof d!=='object')return false;const t=blank();t.fps=fin(d.fps,24,1,120);t.len=Math.round(fin(d.len,120,1,200000));t.t=clamp(Math.round(fin(d.t,0,0,BIG)),0,t.len-1);t.auto=d.auto!==false;t.loop=d.loop!==false;t.mb={on:!!(d.mb&&d.mb.on),sh:fin(d.mb&&d.mb.sh,.5,.05,1)};
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);if(d.rows&&typeof d.rows==='object')for(const k of Object.keys(d.rows).slice(0,5000)){const id=ids?(own(ids,k)?ids[k]:null):k,T=id!=null&&id!=='__proto__'?cleanRow(d.rows[k]):null;if(T)t.rows[id]=T}
  if(Array.isArray(d.cam))t.cam=cleanCam(d.cam);if(Array.isArray(d.snd)&&window.SupSound)t.snd=d.snd.slice(0,40).map(window.SupSound.clean).filter(Boolean);holder().tk=t;last=null;rest=true;atRest();markAll();return true}
/* What a frame from a file says about a layer's size, blur, uncovering and letters (see L._an in supreme-core.js). */
function cleanAn(a){if(!a||typeof a!=='object')return undefined;const o={};if(a.sx!=null||a.sy!=null){o.sx=fin(a.sx,1,-200,200);o.sy=fin(a.sy,1,-200,200)}if(a.blur!=null)o.blur=fin(a.blur,0,0,2000);const six=(m,n)=>Array.isArray(m)?Array.from({length:n},(_,i)=>fin(m[i],0,-BIG,BIG)):null;if(a.m)o.m=six(a.m,6);if(a.fit)o.fit=six(a.fit,3);
  if(a.rev&&typeof a.rev==='object')o.rev={k:String(a.rev.k).slice(0,12),p:fin(a.rev.p,1,0,1),d:fin(a.rev.d,0,0,3)|0,s:fin(a.rev.s,0,0,1),b:six(a.rev.b,4)||[0,0,1,1]};
  if(Array.isArray(a.tx))o.tx=a.tx.slice(0,8).filter(x=>x&&typeof x==='object').map(x=>{const q={k:String(x.k).slice(0,12),a:fin(x.a,1,-10,10)};if(x.u!=null)q.u=fin(x.u,1,0,1);if(x.t!=null)q.t=fin(x.t,0,-BIG,BIG);if(x.d!=null)q.d=fin(x.d,0,0,3);return q});return Object.keys(o).length?o:undefined}
const cleanCam=(K)=>{const a=(Array.isArray(K)?K:[]).slice(0,5000).filter(k=>k&&Array.isArray(k.v)).map(k=>({f:Math.round(fin(k.f,0,0,BIG)),v:[fin(k.v[0],0,-BIG,BIG),fin(k.v[1],0,-BIG,BIG),fin(k.v[2],1,.01,100),fin(k.v[3],0,-BIG,BIG)],e:okE(k.e)})).sort((x,y)=>x.f-y.f);return a.length?a:null};
/* ---------------- a layer was copied: its row comes along ---------------- */
function twin(A,B){const t=tk();if(!t||!A||!B)return;const T=row(A.id);if(T)t.rows[B.id]=copy(T);mark(B);if(isG(A)&&isG(B))A.children.forEach((c,i)=>twin(c,B.children[i]))}
/* ---------------- opening, closing, going to a moment ---------------- */
// most layers are nearly empty pictures as large as the page: knowing where they have something makes every frame cheaper
function inkAll(){for(const L of all())if(!isG(L)&&!L.adj&&L.canvas&&!L.film)try{C().inkBox(L.canvas)}catch(e){}}
function open(){const t=tk(true);sync();rest=false;apply(t.t);markAll()}
function close(){if(rest)return;sync();rest=true;atRest();markAll()}
function go(f){const t=tk(true);if(!rest)sync();t.t=clamp(f,0,Math.max(0,t.len-1));if(!rest){apply(t.t);markAll()}}
function reset(){last=null;rest=true;ap=new Map()}
const camAt=(f)=>{const t=tk();return t&&t.cam&&t.cam.length?val(t.cam,null,f):null};
/* The picture of one moment on the canvas c (any size), without touching what is on screen. cam: through the camera. */
function draw(f,c,o){const t=tk();if(!t)return false;o=o||{};const live=new Map();for(const L of all())live.set(L,[L.x,L.y,L.rot,L.opacity,L.visible,L._an]);const g=c.getContext('2d'),W=S().docW,H=S().docH;
  const one=(x,q)=>{apply(q);x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';if(o.bg){x.fillStyle=o.bg;x.fillRect(0,0,c.width,c.height)}else x.clearRect(0,0,c.width,c.height);x.setTransform(c.width/W,0,0,c.height/H,0,0);x.imageSmoothingQuality='high';
    const k=o.cam!==false&&camAt(q);if(k){x.translate(W/2,H/2);x.scale(k[2],k[2]);x.rotate(-k[3]*Math.PI/180);x.translate(-k[0],-k[1])}try{window.SupDepth&&window.SupDepth.resetPlan()}catch(e){}C().drawList(x,S().layers);x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over'};
  busy++;try{const n=o.blur&&t.mb&&t.mb.on?Math.max(2,o.samples||12):1;if(n<2)one(g,f);
    else{const sh=t.mb.sh||.5,tmp=C().mkCanvas(c.width,c.height),x=tmp.getContext('2d');for(let i=0;i<n;i++){one(x,f+(i/(n-1)-.5)*sh);const a=1/(i+1);g.setTransform(1,0,0,1,0,0);if(!i){g.globalCompositeOperation='copy';g.globalAlpha=1;g.drawImage(tmp,0,0)}else{g.globalCompositeOperation='destination-out';g.globalAlpha=a;g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);g.globalCompositeOperation='lighter';g.drawImage(tmp,0,0)}}g.globalAlpha=1;g.globalCompositeOperation='source-over'}
    return true}finally{for(const [L,v] of live){L.x=v[0];L.y=v[1];L.rot=v[2];L.opacity=v[3];L.visible=v[4];if(v[5])L._an=v[5];else delete L._an}if(window.SupFilm)window.SupFilm.back(rest?null:t.t);busy--}}
window.SupTracks={tk,row,need,all,isG,PROPS,EASE,ez,val,lookAt,apply,atRest,record,sync,snap,back,save,load,open,close,go,reset,twin,set,setKey,keyAt,shift,carry,pageChanged,before,markAll,draw,camAt,boxOf,inkOf,inkAll,endOf,spans,around,toXY,fromXY,pt,mul,inv,onPage,rs,r3,cleanCam,cleanAn,
  isRest:()=>rest,active:()=>!rest,has:(id)=>!!row(id),letters:(L)=>window.SupMotion?window.SupMotion.letters(L):null,_ap:()=>ap};
})();
