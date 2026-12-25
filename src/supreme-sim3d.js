/* Supreme physics — the clockwork that cloth, hair and particles of the 3D Studio share, and the cloth itself.
   Time runs frame by frame from a run-up before the first frame; every frame is kept, so the timeline can be moved freely and a
   render always gets what the view showed. The numbers are crunched in supreme-simcore.js (WebAssembly). An object keeps only its
   settings: R.cloth={on,fab,pin,…}. Needs window.Sup3DKit. Exposes window.SupSim3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),R4=(v)=>Math.round(v*1e4)/1e4,BUDGET=22;
const num=(v,d,a,b)=>{v=+v;return Number.isFinite(v)?clamp(v,a,b):d};

/* ---------------- the core ---------------- */
let X=null,loading=null;const U=(p)=>p>>>0;
function bytes(){const s=atob(window.SUP_SIM),b=new Uint8Array(s.length);for(let i=0;i<s.length;i++)b[i]=s.charCodeAt(i);return b}
function core(){return WebAssembly.instantiate(bytes(),{}).then(r=>r.instance.exports)}
function load(){if(!loading)loading=core().then(x=>{X=x;dirty=true;return x}).catch(e=>{console.warn('physics',e);X=null;return null});return loading}
const put=(a)=>{const p=U(X.alloc(a.byteLength));if(!p)throw new Error('memory');new Uint8Array(X.memory.buffer,p,a.byteLength).set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));return p},F32=(p,n)=>new Float32Array(X.memory.buffer,U(p),n);
const place=(e,p,rep,out,o)=>{for(let i=0;i<rep.length;i++){const j=rep[i]*3,x=p[j],y=p[j+1],z=p[j+2];out[o+i*3]=e[0]*x+e[4]*y+e[8]*z+e[12];out[o+i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[o+i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}return out};

/* ---------------- meshes as plain points and faces ---------------- */
/* points that share a place are one; is the skin closed, has it sharp edges */
const topos=new WeakMap();
function topo(g,pos){
  const n=pos.length/3,e=topos.get(g);if(e&&e.n===n&&e.ix===g.index&&e.gd===(g.drawRange.count))return e;const id=window.SupUV.weld(pos),num=new Int32Array(n).fill(-1),map=new Int32Array(n),rep=[];for(let i=0;i<n;i++){let k=num[id[i]];if(k<0){k=num[id[i]]=rep.length;rep.push(i)}map[i]=k}
  const I=g.index?g.index.array:null,m=(I?I.length:n)-2,F=[];for(let f=0;f<m;f+=3){const a=map[I?I[f]:f],b=map[I?I[f+1]:f+1],c=map[I?I[f+2]:f+2];if(a!==b&&b!==c&&a!==c)F.push(a,b,c)}
  const N=rep.length,nt=F.length/3,nm=new Float32Array(nt*3);let two=0,odd=0,all=0,sharp=0,cap=1024;while(cap<nt*4)cap*=2;const ea=new Int32Array(cap).fill(-1),eb=new Int32Array(cap),et=new Int32Array(cap),ec=new Uint8Array(cap),ed=new Int8Array(cap),used=new Int32Array(nt*3);let ne=0;
  for(let t=0;t<nt;t++){const A=rep[F[t*3]]*3,B=rep[F[t*3+1]]*3,C=rep[F[t*3+2]]*3,ux=pos[B]-pos[A],uy=pos[B+1]-pos[A+1],uz=pos[B+2]-pos[A+2],vx=pos[C]-pos[A],vy=pos[C+1]-pos[A+1],vz=pos[C+2]-pos[A+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)||1;nm[t*3]=x/l;nm[t*3+1]=y/l;nm[t*3+2]=z/l}
  for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const a=F[t*3+k],b=F[t*3+(k+1)%3],fw=a<b,lo=fw?a:b,hi=fw?b:a;let h=(Math.imul(lo,73856093)^Math.imul(hi,19349663))>>>0;h=(h^h>>>15)&(cap-1);while(ea[h]>=0&&(ea[h]!==lo||eb[h]!==hi))h=(h+1)&(cap-1);if(ea[h]<0){ea[h]=lo;eb[h]=hi;et[h]=t;ec[h]=1;ed[h]=fw?1:-1;used[ne++]=h}else{if(ec[h]<200)ec[h]++;ed[h]+=fw?1:-1;if(ec[h]===2){const p=rep[a]*3,r=rep[b]*3,q=et[h]*3,l=Math.hypot(pos[p]-pos[r],pos[p+1]-pos[r+1],pos[p+2]-pos[r+2]);all+=l;if(nm[t*3]*nm[q]+nm[t*3+1]*nm[q+1]+nm[t*3+2]*nm[q+2]<.8)sharp+=l}}}
  const rim=new Uint8Array(N);for(let i=0;i<ne;i++){const h=used[i];if(ec[h]===2&&ed[h]===0)two++;else odd++;if(ec[h]===1){rim[ea[h]]=1;rim[eb[h]]=1}}
  const out={n,ix:g.index,gd:g.drawRange.count,map,rep:Int32Array.from(rep),F:Uint32Array.from(F),np:N,nt,closed:nt>3&&odd<=(two+odd)*.002,sharp:sharp>all*.03||nt<60,rim};topos.set(g,out);return out;
}
/* finer faces without a new form: every edge is halved until the mesh is fine enough to fall in folds */
function split(g,times){
  const T=K().T;let P=g.attributes.position.array,Uv=g.attributes.uv&&g.attributes.uv.array,C=g.attributes.color&&g.attributes.color.array,I=g.index?Array.from(g.index.array):Array.from({length:g.attributes.position.count},(_,i)=>i),n=P.length/3;
  for(let r=0;r<times;r++){if(I.length/3*4>120000)break;const M=new Map(),p=Array.from(P),w=Uv?Array.from(Uv):null,c=C?Array.from(C):null,J=[];const mid=(a,b)=>{const k=a<b?a*n+b:b*n+a;let m=M.get(k);if(m!=null)return m;m=p.length/3;for(let x=0;x<3;x++)p.push((P[a*3+x]+P[b*3+x])/2);if(w)w.push((Uv[a*2]+Uv[b*2])/2,(Uv[a*2+1]+Uv[b*2+1])/2);if(c)for(let x=0;x<3;x++)c.push((C[a*3+x]+C[b*3+x])/2);M.set(k,m);return m};
    for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],d=I[t+2],x=mid(a,b),y=mid(b,d),z=mid(d,a);J.push(a,x,z,x,b,y,z,y,d,x,y,z)}P=p;Uv=w;C=c;I=J;n=P.length/3}
  const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(P,3));if(Uv)o.setAttribute('uv',new T.Float32BufferAttribute(Uv,2));if(C)o.setAttribute('color',new T.Float32BufferAttribute(C,3));o.setIndex(I);return o;
}
/* how often: the points across the longest side (detail) decide */
function splits(g,detail){const P=g.attributes.position;if(!g.boundingBox)g.computeBoundingBox();const T=K().T,s=g.boundingBox.getSize(new T.Vector3()),big=Math.max(s.x,s.y,s.z),I=g.index?g.index.array:null,m=(I?I.length:P.count)-2,a=P.array;if(!(big>0)||m<1)return 0;let L=0,c=0;const st=Math.max(3,3*Math.floor(m/3/4000));for(let f=0;f<m;f+=st)for(let k=0;k<3;k++){const p=(I?I[f+k]:f+k)*3,q=(I?I[f+(k+1)%3]:f+(k+1)%3)*3;L+=Math.hypot(a[p]-a[q],a[p+1]-a[q+1],a[p+2]-a[q+2]);c++}
  const goal=big/detail*1.14,k=Math.ceil(Math.log2(L/c/goal)-.35);return clamp(k,0,7)}
const refine=(o,g)=>{const R=K().info(o);if(!R.cloth||!+R.cloth.on)return null;const k=splits(g,R.cloth.detail);return k?split(g,k):null};
refine.on=(o)=>{const R=K().info(o);return !!(R&&R.cloth&&+R.cloth.on)};

/* ---------------- the world ---------------- */
const KINDS=[];let W=null,dirty=true,busy=false,scene=0,own=null,mode='',live=null,lastErr='';
const shown=(o)=>{for(let q=o;q&&q!==K().st.root;q=q.parent)if(!q.visible)return false;return true};
const inWork=(o)=>{const st=K().st;return !!(st.edit&&st.edit.obj===o||st.sculpt&&st.sculpt.obj===o||st.ext&&st.ext.holdSim&&st.ext.holdSim(o))};
/* a mesh that follows a rig or is cloth keeps its undisturbed shape in a record beside the drawn one */
function body(o){const g=o.geometry,P=g.attributes.position,J=o.userData.jig;return J&&J.geo===g&&J.n===P.count?J:K().jigInit(o)}
const hashes=new WeakMap();
function hash(a){let e=hashes.get(a);if(e&&e.v===a.version)return e.h;const f=a.array,v=f instanceof Float32Array?new Uint32Array(f.buffer,f.byteOffset,f.length):f;let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v[i],16777619);hashes.set(a,{v:a.version,h});return h>>>0}
/* everything the outcome depends on; as long as it stays the same, so do the frames */
function sig(){
  const k=K(),st=k.st,s=st.set,L=[s.fps,s.wind,s.windDir,s.windUp,s.gust,s.grav,+s.ground||+s.floor?1:0,s.ease];
  for(const o of k.userObjects()){const R=k.info(o),moves=(R.keys&&R.keys.length)||R.cv;if((R.kind==='light'||R.kind==='camera')&&!R.cons)continue;const keyed=(n)=>!!(R.cv&&Object.keys(R.cv).some(c=>c.startsWith(n)))||(R.keys||[]).some(q=>n==='b.'?q.pose:n==='sh.'?q.sh:n==='con.'?q.x:false);
    L.push(o.uuid,shown(o)?1:0,o.parent&&o.parent!==st.root?o.parent.uuid:0,inWork(o)?1:0,moves?0:[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()].map(v=>Math.round(v*1e5)).join(),R.keys&&R.keys.length?JSON.stringify(R.keys):0,R.cv?JSON.stringify(R.cv):0,R.ease,R.cons?JSON.stringify(R.cons,(n,v)=>(n==='inf'||n==='t')&&keyed('con.')?undefined:v):0,R.phys);
    if(R.kind==='mesh'){const g=k.getBase(o),P=g.attributes.position;L.push(hash(P),P.count,g.index?g.index.count:0,R.mods3?JSON.stringify(R.mods3):0,R.skin?R.skin.rig+(R.skin.wt?R.skin.wt.length+':'+R.skin.wt[1]+R.skin.wt[Math.floor(R.skin.wt.length/2)|0]:''):0,R.shapes&&!keyed('sh.')?R.shapes.map(q=>q.v).join():0,R.jiggle&&+R.jiggle.on?1:0)}
    if(R.kind==='rig')L.push(JSON.stringify(R.bones).length,keyed('b.')?0:JSON.stringify([R.pose,R.rootPos]));if(R.kind==='path')L.push(JSON.stringify(R.path));for(const kd of KINDS)if(R[kd.id])L.push(kd.sig?kd.sig(R[kd.id],o):JSON.stringify(R[kd.id]))}
  return L.join('|');
}
/* the scene at a frame, for the time a frame is worked out */
function goTo(f){const k=K(),st=k.st,was=st.frame;if(scene===f)return;busy=true;try{st.frame=f;k.applyFrame(f);scene=f}finally{st.frame=was;busy=false}}
/* what you moved by hand and did not key yet must survive that */
function keepLive(){const k=K(),st=k.st,L=[];for(const o of k.userObjects()){const R=k.info(o);if(!(R.keys&&R.keys.length)&&!R.cv)continue;const m=o.material&&o.material.color?o.material:null;L.push({o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone(),c:m?m.color.clone():null,op:m?m.opacity:0,ei:m?m.emissiveIntensity:0,i:o.intensity,fov:o.fov,pose:R.pose,rp:R.rootPos,sh:R.shapes?R.shapes.map(q=>q.v):null,con:R.cons?R.cons.map(c=>[c.inf,c.t]):null})}
  return ()=>{for(const e of L){const o=e.o,R=k.info(o);o.position.copy(e.p);o.quaternion.copy(e.q);o.scale.copy(e.s);if(e.c){o.material.color.copy(e.c);o.material.opacity=e.op;o.material.emissiveIntensity=e.ei}if(e.i!=null)o.intensity=e.i;if(e.fov!=null&&o.fov!==e.fov){o.fov=e.fov;o.updateProjectionMatrix()}if(e.sh&&R.shapes&&R.shapes.some((q,i)=>q.v!==e.sh[i])){R.shapes.forEach((q,i)=>q.v=e.sh[i]);k.applyShapes(o)}if(e.con)R.cons.forEach((c,i)=>{if(e.con[i]){c.inf=e.con[i][0];if(e.con[i][1]!=null)c.t=e.con[i][1]}});if(R.kind==='rig'){R.pose=e.pose;R.rootPos=e.rp;k.rigApplyPose(o)}}if(window.SupConstr3D)SupConstr3D.solve();st.root.updateMatrixWorld(true)}}
/* something is in the way of cloth, hair and particles unless it is told not to be */
const posOf=(o)=>{const R=K().info(o);return R.jiggle&&+R.jiggle.on?o.geometry.attributes.position.array:K().posed(o)};
const restOf=(o)=>{const J=o.userData.jig;return J&&J.geo===o.geometry?J.rest:o.geometry.attributes.position.array};
function addCol(o,off){const k=K(),t=topo(o.geometry,restOf(o));if(!t.nt)return -1;const p=place(o.matrixWorld.elements,posOf(o),t.rep,new Float32Array(t.np*3),0);for(let i=0;i<p.length;i++)if(!Number.isFinite(p[i])||Math.abs(p[i])>1e6)return -1;const id=X.col_new(t.np,t.nt,put(p),put(t.F),t.closed?1:0,t.sharp?1:0,.5);if(id<0)return -1;if(off)X.col_on(id,0);const c={o,id,t,g:o.geometry,m:o.matrixWorld.elements.slice(),v:mark(o),mv:0};W.cols.push(c);return id}
const mark=(o)=>{const J=o.userData.jig;return J&&J.sk&&J.geo===o.geometry?J.sk.lastSig:o.geometry.uuid+':'+o.geometry.attributes.position.version};
function feedCols(){for(const c of W.cols){const o=c.o;if(!o.parent)continue;const pos=posOf(o),e=o.matrixWorld.elements,v=mark(o);if(o.geometry.attributes.position.count!==c.t.n)continue;if(v!==c.v||c.m.some((q,i)=>q!==e[i])){c.v=v;c.m=e.slice();const p=X.col_next(c.id);place(e,pos,c.t.rep,F32(p,c.t.np*3),0);X.col_done(c.id,1);c.mv=1}else if(c.mv){X.col_next(c.id);X.col_done(c.id,0);c.mv=0}}}
const forces=()=>{const s=K().st.set,w=num(s.wind,0,0,200),a=num(s.windDir,0,-3600,3600)*Math.PI/180,u=num(s.windUp,0,-90,90)*Math.PI/180,g=num(s.grav,1,-10,10);return {g:-9.81*g,w:[w*Math.cos(u)*Math.sin(a),w*Math.sin(u),w*Math.cos(u)*Math.cos(a)],gust:num(s.gust,.5,0,2)}};
function build(key,isLive){
  const k=K(),st=k.st,fps=isLive?30:clamp(+st.set.fps||24,1,120);hideAll();W=null;const items=[];for(const kd of KINDS)for(const o of kd.find())if(!inWork(o))items.push({kd,o,uuid:o.uuid,id:-1,pre:0});if(!items.length)return null;
  X.reset();W={key,items,has:new Set(items.map(i=>i.uuid)),cols:[],frames:[],next:0,first:0,dt:1/fps,fps,calm:0,steady:-1,live:!!isLive,n:Math.max(1,+st.set.frames||1)};if(!isLive)goTo(0);st.root.updateMatrixWorld(true);
  const f=forces(),taken=new Set(items.filter(i=>i.kd.id==='cloth').map(i=>i.o)),from=new Set(items.map(i=>i.kd.source&&i.kd.source(i.o)).filter(Boolean));let sub=1;for(const i of items)sub=Math.max(sub,i.kd.sub?i.kd.sub(i.o):1);W.sub=Math.min(120,Math.max(1,Math.ceil(sub*24/fps)));
  X.world(0,f.g,0,...f.w,f.gust,st.ground.position.y,+st.set.ground||+st.set.floor?1:0,W.sub,W.dt,1234);W.windy=f.w.some(v=>v!==0);
  for(const o of k.userObjects()){const R=k.info(o);if(R.kind!=='mesh'||taken.has(o)||!shown(o)||!o.geometry||!o.geometry.attributes.position)continue;if(R.phys===0&&!from.has(o))continue;addCol(o,R.phys===0)}
  for(const kd of KINDS)if(kd.room)kd.room(items.filter(i=>i.kd===kd));for(const i of items){i.pre=isLive?0:Math.round(clamp(i.kd.pre?i.kd.pre(i.o):0,0,30)*fps);i.kd.make(i)}
  if(!X.ready()||X.full())throw new Error('memory');W.pre=Math.max(0,...items.map(i=>i.pre));W.next=-W.pre+1;for(const i of items)if(i.kd.on)i.kd.on(i,i.pre>=W.pre);if(!W.pre){W.frames[0]=items.map(i=>i.kd.take(i));W.next=1}
  /* nothing moves by itself: once all is at rest, the rest of the frames are the same */
  W.quiet=!W.live&&!W.windy&&items.every(i=>!i.kd.restless);W.still=W.quiet&&!k.userObjects().some(o=>{const R=k.info(o);return R.keys&&R.keys.length>1||R.cv||R.jiggle&&+R.jiggle.on||(R.cons||[]).some(c=>c.on!==0&&(c.type==='spin'||c.type==='shake'))});return W;
}
/* one frame more; the scene stands at that frame (at the first one during the run-up) */
function step(){
  const n=W.next;K().st.root.updateMatrixWorld(true);feedCols();for(const i of W.items){if(i.kd.on)i.kd.on(i,n>-i.pre);i.kd.feed(i,n)}X.clock((n-1)*W.dt);X.calm(n<=0&&!W.windy&&!W.live&&n>-W.pre*.5?5:0);if(!X.step())throw new Error('memory');
  W.calm=W.quiet&&X.murmur()<.0015&&X.restless()<.025?W.calm+1:0;
  /* the first frame waits until all has come to rest, but not forever */
  if(n===0&&W.pre&&W.quiet&&W.calm<2&&(W.extra=(W.extra||0)+1)<W.fps*3){W.next=0;return}
  if(n>=0)W.frames[n]=W.items.map(i=>i.kd.take(i));W.next=n+1;if(W.calm>=6){if(n<0&&W.items.every(i=>n>-i.pre+8)){W.next=0;W.calm=5}else if(n>=0&&W.still)W.steady=n}
}
const has=(f)=>W&&(W.steady>=0&&f>=W.steady?W.frames[W.steady]:W.frames[f]);
function show(L){for(let i=0;i<W.items.length;i++){const it=W.items[i],s=L?L[i]:it.kd.take(it);if(L&&it.sh===s&&(!it.kd.fresh||it.kd.fresh(it)))continue;it.sh=L?s:null;if(it.o.parent)it.kd.show(it,s)}}
function hideAll(){if(!W)return;for(const it of W.items)try{it.kd.hide(it)}catch(e){console.warn(e)}}
function fail(e){const m=e&&e.message==='memory'?'The physics need more memory than there is. Lower the detail':String(e&&e.message||e);console.warn('physics',e);if(m!==lastErr){lastErr=m;K().toast(m)}hideAll();W=null;broken=lastKey}
let broken=null,lastKey='';
let anyV=false,anyAt=-1e9,anyF=true;const any=()=>{const t=performance.now();if(anyF||t-anyAt>300){anyF=false;anyAt=t;anyV=KINDS.some(kd=>kd.find().length)}return anyV};
/* brings the frames up to f; ms: as long as that may take */
function reach(f,ms){
  const t0=performance.now();let keep=null;if(scene!==f||W.next<=f)keep=keepLive();
  try{do{goTo(Math.max(0,W.next));step()}while(!has(f)&&performance.now()-t0<ms)}finally{if(scene!==f){goTo(f)}if(keep)keep()}
}
function relink(){const k=K();for(const i of W.items){if(i.o.parent&&k.byUuid(i.uuid)===i.o)continue;const o=k.byUuid(i.uuid);if(!o||i.t&&o.geometry.attributes.position.count!==i.t.n)return false;i.o=o;i.sh=undefined}for(const c of W.cols)if(!c.o.parent){const o=k.byUuid(c.o.uuid);if(!o||!o.geometry||o.geometry.attributes.position.count!==c.t.n)return false;c.o=o}return true}
function check(){ // is there still the same thing to work out?
  if(!dirty)return;dirty=false;lastKey=sig();if(W&&W.key===lastKey){if(relink())return;W=null}if(broken===lastKey){W=null;return}broken=null;const keep=keepLive(),f=K().st.frame;try{build(lastKey)}finally{goTo(f);keep()}
}
function tick(dt){
  const k=K(),st=k&&k.st;if(!st){W=null;own=null;live=null;return}if(st!==own){own=st;W=null;dirty=anyF=true;live=null;scene=st.frame}
  if(!any()){if(W){hideAll();W=null;progress()}return}if(!X){load();return}const m=(st.edit?st.edit.obj.uuid:'')+(st.sculpt?st.sculpt.obj.uuid:'')+(st.ext?st.ext.id:'')+(st.pose?'p':'');if(m!==mode){mode=m;dirty=true}
  try{if(live){liveTick(dt);return}if(st.giz.dragging||st.gizBusy)return;check();if(!W)return;const f=st.frame,L=has(f);if(L){show(L);if(!st.playing)ahead(st);return}reach(f,st.playing?40:BUDGET);const R=has(f);if(R)show(R);else if(f===0)show(null);progress()}catch(e){fail(e)}
}
/* nobody needs the device right now: the frames that follow are worked out in advance, so that playing is smooth */
const weigh=(L)=>L.reduce((a,x)=>a+(x?x.byteLength||Object.values(x).reduce((b,y)=>b+(y&&y.byteLength||0),0):0),0);
function ahead(st){
  const n=Math.max(1,+st.set.frames||1);if(W.next<1||W.next>=n||W.steady>=0||st.edit||st.sculpt||st.pose||st.ext||performance.now()-(st.touch||0)<700)return;if(W.size==null)W.size=weigh(W.frames[W.next-1]||[]);if(W.size*W.next>4e8)return;
  const t0=performance.now(),back=keepLive();try{do{goTo(W.next);step()}while(W.next<n&&W.steady<0&&performance.now()-t0<28)}finally{goTo(st.frame);back()}progress()}
/* called when the scene has gone to a frame */
function after(f){scene=f;if(busy||!W||live)return;const st=K().st;if(!st)return;if(dirty&&!st.playing)return;const L=has(f);if(L){show(L);return}if(st.playing&&W.next===f){try{step();const R=has(f);if(R)show(R);progress()}catch(e){fail(e)}}}
/* the playback waits while frames are missing */
const hold=()=>{const st=K().st;if(!W||live||!st||!any())return dirty&&!!X&&any();const f=st.frame;if(!has(f))return true;const n=(f+1)%st.set.frames;return !has(n)&&W.next!==n&&W.next<=n};
/* a picture is taken: whatever is missing is worked out now */
function settle(){const k=K(),st=k&&k.st;if(!st||!X||live||!any())return;try{check();if(!W)return;const f=st.frame;if(!has(f))reach(f,120000);const L=has(f);if(L)show(L);progress()}catch(e){fail(e)}}

/* ---------------- live: the things react while you move something ---------------- */
function liveTick(dt){const st=K().st;st.root.updateMatrixWorld(true);if(!W||!W.live){live.acc=0;build('live',true);if(!W){stopLive();return}if(live.from)live.from(W)}live.acc=Math.min(.15,(live.acc||0)+Math.max(0,dt));let n=0;while(live.acc>=W.dt&&n++<3){live.acc-=W.dt;step();W.frames.length=0;live.t++}if(n)show(null)}
function startLive(){const k=K(),st=k.st;if(!X||live)return;if(st.playing){st.playing=false;k.syncTime()}live={acc:0,t:0};hideAll();W=null}
function stopLive(){if(!live)return;live=null;hideAll();W=null;dirty=true;progress()}

/* ---------------- how far the frames are ---------------- */
function progress(){const st=K().st;if(!st)return;const s=st.win.querySelector('#s3Scrub');if(!s)return;let b=st.win.querySelector('.s3-simbar');if(!b){b=document.createElement('i');b.className='s3-simbar';s.parentNode.insertBefore(b,s)}const n=Math.max(1,(+st.set.frames||1)-1),e=W&&!W.live?(W.steady>=0?n:Math.max(0,W.next-1)):-1;b.hidden=e<0;if(e<0)return;const r=s.getBoundingClientRect(),p=s.parentNode.getBoundingClientRect();b.style.left=r.left-p.left+8+'px';b.style.width=Math.max(0,(r.width-16)*Math.min(1,e/n))+'px';b.title='Physics worked out up to frame '+Math.min(e+1,n+1)}

/* ================= cloth ================= */
const FAB={cotton:{l:'Cotton',fold:32,give:20,mass:.2,grip:.45},silk:{l:'Silk',fold:8,give:12,mass:.09,grip:.2},wool:{l:'Wool',fold:48,give:45,mass:.4,grip:.65},denim:{l:'Denim',fold:58,give:8,mass:.45,grip:.5},leather:{l:'Leather',fold:72,give:5,mass:.9,grip:.5},rubber:{l:'Rubber',fold:62,give:76,mass:1.1,grip:.9}};
const PINS={edge:'One edge',corners:'Two corners',four:'Four corners',rim:'All around',paint:'Painted places',none:'Nothing: it falls'};
const DEF=()=>({on:1,fab:'cotton',fold:32,give:20,mass:.2,grip:.45,air:1,gap:.012,press:0,self:0,pin:'none',detail:40,settle:2,q:2});
function cleanCloth(c,kind){if(kind!=='mesh'||!c||typeof c!=='object')return null;const d=DEF(),o={on:+c.on?1:0,fab:Object.prototype.hasOwnProperty.call(FAB,c.fab)?c.fab:'custom',pin:Object.prototype.hasOwnProperty.call(PINS,c.pin)?c.pin:'none'};for(const [k,a,b] of [['fold',0,100],['give',0,100],['mass',.02,20],['grip',0,1],['air',0,5],['gap',.0005,1],['press',0,5],['self',0,1],['detail',4,200],['settle',0,30],['q',1,4]])o[k]=num(c[k],d[k],a,b);o.self=o.self>=.5?1:0;o.q=Math.round(o.q);if(Array.isArray(c.w)&&c.w.length<2e6)o.w=c.w.map(v=>num(v,0,0,1));return o}
const isCloth=(o)=>{const R=K().info(o);return !!(R&&R.kind==='mesh'&&R.cloth&&+R.cloth.on)};
/* the places that are held, from the way it hangs at the first frame */
function pinsOf(o,t,wp){
  const c=K().info(o).cloth,n=t.np,w=new Float32Array(n);if(c.pin==='none')return w;if(c.pin==='paint'){const v=painted(o,t);if(v)w.set(v);return w}
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<n;i++)for(let x=0;x<3;x++){const v=wp[i*3+x];if(v<lo[x])lo[x]=v;if(v>hi[x])hi[x]=v}const S=hi.map((v,x)=>v-lo[x]),big=Math.max(...S)||1;
  if(c.pin==='rim'){for(let i=0;i<n;i++)if(t.rim[i])w[i]=1;return w}
  const flat=S[1]<big*.12,ax=flat?2:1,far=(i)=>flat?wp[i*3+2]-lo[2]:hi[1]-wp[i*3+1],band=S[ax]*.012+1e-5; // lying flat: the edge at the back; upright: the top
  if(c.pin==='edge'){let k=0;for(let i=0;i<n;i++)if(far(i)<=band){w[i]=1;k++}return w}
  const side=S[0]>=(flat?S[1]:S[2])?0:flat?1:2,pick=(f)=>{let b=0,bv=1e18;for(let i=0;i<n;i++){const v=f(i);if(v<bv){bv=v;b=i}}w[b]=1};
  const corner=(l,r)=>pick(i=>{const a=(l?far(i):S[ax]-far(i))/S[ax],b=(r?hi[side]-wp[i*3+side]:wp[i*3+side]-lo[side])/(S[side]||1);return a*a+b*b});corner(1,0);corner(1,1);if(c.pin==='four'){corner(0,0);corner(0,1)}return w;
}
/* painted places belong to the points of the editable mesh; finer points take from the nearest */
function painted(o,t){
  const c=K().info(o).cloth,b=K().getBase(o).attributes.position,B=b.array,m=b.count,w=c.w;if(!w||w.length!==m)return null;const P=restOf(o),out=new Float32Array(t.np);if(t.n===m&&!((K().info(o).mods3||[]).some(q=>q&&q.on!==false))){for(let i=0;i<t.np;i++)out[i]=w[t.rep[i]];return out}
  let big=0;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<m*3;i++){const x=i%3;lo[x]=Math.min(lo[x],B[i]);hi[x]=Math.max(hi[x],B[i])}big=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])||1;
  // between the points of the editable mesh the value runs evenly: weigh the nearest few
  const cell=big/Math.max(1,Math.cbrt(m)),G=new Map(),key=(x,y,z)=>x+','+y+','+z,at=(v,x)=>Math.floor((v-lo[x])/cell);for(let i=0;i<m;i++){const k=key(at(B[i*3],0),at(B[i*3+1],1),at(B[i*3+2],2));if(!G.has(k))G.set(k,[]);G.get(k).push(i)}
  for(let q=0;q<t.np;q++){const j=t.rep[q]*3,p=[P[j],P[j+1],P[j+2]],c0=p.map((v,x)=>at(v,x));let L=[];for(let r=1;r<6&&L.length<3;r++){L=[];for(let x=-r;x<=r;x++)for(let y=-r;y<=r;y++)for(let z=-r;z<=r;z++){const g=G.get(key(c0[0]+x,c0[1]+y,c0[2]+z));if(g)for(const i of g)L.push([Math.hypot(B[i*3]-p[0],B[i*3+1]-p[1],B[i*3+2]-p[2]),i])}}
    L.sort((a,b2)=>a[0]-b2[0]);if(!L.length)continue;if(L[0][0]<cell*1e-4){out[q]=w[L[0][1]];continue}let s=0,v=0;const far=L[Math.min(L.length-1,3)][0]*1.0001;for(const [d,i] of L.slice(0,4)){const f=Math.max(0,1/d-1/far);s+=f;v+=f*w[i]}out[q]=s?v/s:w[L[0][1]]}return out;
}
const Cloth={id:'cloth',
  find:()=>K().userObjects().filter(o=>isCloth(o)&&shown(o)&&!inWork(o)),sig:(c)=>JSON.stringify(c),sub:(o)=>[4,8,16,30][K().info(o).cloth.q-1]||8,pre:(o)=>K().info(o).cloth.settle,
  room(L){let n=0,t=0;for(const i of L){const J=body(i.o);i.t=topo(i.o.geometry,J.rest);n+=i.t.np;t+=i.t.nt}if(L.length&&!X.cloth_room(n,t))throw new Error('memory')},
  make(i){const o=i.o,c=K().info(o).cloth,t=i.t,e=o.matrixWorld.elements,rest=place(e,restOf(o),t.rep,new Float32Array(t.np*3),0),now=place(e,K().posed(o),t.rep,new Float32Array(t.np*3),0),pin=pinsOf(o,t,now),r=put(rest);
    i.held=pin.some(v=>v>=.999);const ks=1e4*Math.pow(10,-c.give*.03),q=[ks,1e-6*Math.pow(10,c.fold*.05),c.mass,.6,c.grip,c.gap,c.air,1,t.closed?c.press:0,ks>300?1.03:ks>80?1.3:0,c.self];
    i.id=X.cloth_new(t.np,r,put(now),put(pin),t.nt,put(t.F),t.closed?1:0,put(Float32Array.from(q)));if(i.id<0)throw new Error('memory');X.cloth_rest(i.id,r)},
  feed(i){place(i.o.matrixWorld.elements,K().posed(i.o),i.t.rep,F32(X.cloth_pins(i.id),i.t.np*3),0)},on(i,v){X.cloth_on(i.id,v?1:0)},
  take(i){const T=K().T,n=i.t.np,e=new T.Matrix4().copy(i.o.matrixWorld).invert().elements,p=F32(X.cloth_pos(i.id),n*3),out=new Float32Array(n*3);for(let j=0;j<n*3;j+=3){const x=p[j],y=p[j+1],z=p[j+2];out[j]=e[0]*x+e[4]*y+e[8]*z+e[12];out[j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[j+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}return out},
  fresh:(i)=>{const J=i.o.userData.jig;return !!(J&&J.sim===W&&J.geo===i.o.geometry)},
  show(i,s){const o=i.o,J=body(o),g=J.geo,A=g.attributes.position,a=A.array,m=i.t.map;if(m.length!==J.n)return;if(J.sim!==W){J.sim=W;g.userData=Object.assign({},g.userData,{weld:Uint32Array.from(m,k=>i.t.rep[k])})}for(let v=0;v<m.length;v++){const k=m[v]*3;a[v*3]=s[k];a[v*3+1]=s[k+1];a[v*3+2]=s[k+2]}A.needsUpdate=true;K().calcNormals(g);g.boundingBox=null;g.boundingSphere=null;o.frustumCulled=false},
  hide(i){const o=i.o,J=o.userData.jig;if(J&&J.sim){delete J.sim;K().jigReset(o)}},
};
KINDS.push(Cloth);
/* the solver looks after its points; a rig or the jiggle must leave them alone */
const soft=(o)=>!!(W&&W.has.has(o.uuid)&&isCloth(o)&&!inWork(o));

/* ---------------- doing things with it ---------------- */
function turnOn(o,opt){const k=K(),R=k.info(o);if(R.kind!=='mesh')return;R.cloth=Object.assign(DEF(),R.cloth||{},{on:1},opt||{});if(R.jiggle)R.jiggle.on=0;if(!opt||!opt.pin){/* what stands upright or is worn is held by its top; what lies flat falls */const T=k.T,b=new T.Box3().setFromObject(o),s=b.getSize(new T.Vector3());R.cloth.pin=R.skin||s.y>Math.max(s.x,s.z)*.45&&!topo(k.getBase(o),k.getBase(o).attributes.position.array).closed?'edge':'none'}
  k.jigReset(o);k.reeval(o);dirty=true;k.commit('Cloth');k.refreshUI();return R.cloth}
function turnOff(o){const k=K(),R=k.info(o);if(!R.cloth)return;if(W)hideAll();W=null;dirty=true;delete R.cloth;k.jigReset(o);k.reeval(o);k.commit('Remove cloth');k.refreshUI()}
/* the folds as they are now become the shape of the mesh */
function keepShape(o){
  const k=K(),T=k.T,R=k.info(o);if(!isCloth(o))return false;if(!live)settle();if(R.skin)k.unbindMesh(o);const g0=o.geometry,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(g0.attributes.position.array),3));if(g0.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(Float32Array.from(g0.attributes.uv.array),2));if(g0.attributes.color)g.setAttribute('color',new T.Float32BufferAttribute(Float32Array.from(g0.attributes.color.array),3));if(g0.index)g.setIndex(Array.from(g0.index.array));const w=g0.userData.weld;if(w&&w.length===g.attributes.position.count)g.userData.weld=Uint32Array.from(w);k.calcNormals(g);
  delete o.userData.jig;delete R.cloth;delete R.shapes;R.mods3=[];if(live){live=null}W=null;dirty=true;o.frustumCulled=true;k.markEdited(o);k.setBase(o,g);k.commit('Keep cloth shape');k.refreshUI();return true}
/* new things from the Add menu */
function sheet(kind){
  const k=K(),T=k.T,st=k.st,q={sheet:[2.4,2.4,0,2.2,0,'Cloth','none'],flag:[1.8,1.2,1,1.9,0,'Flag','side'],curtain:[2,2,1,1.2,0,'Curtain','edge']}[kind]||[2,2,0,2,0,'Cloth','none'],r=k.newRec('mesh',{prim:'plane',params:{w:q[0],h:q[1],seg:1}});
  const m=k.makeMesh(new T.PlaneGeometry(1,1),r);let top=0;if(kind==='sheet'){const b=new T.Box3();for(const o of k.userObjects())if(['mesh','rig','group'].includes(k.info(o).kind)&&shown(o)&&o.parent===st.root)k.visBox(o,b);top=b.isEmpty()?0:b.max.y;if(!b.isEmpty()){const c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());m.position.set(R4(c.x),0,R4(c.z));r.params.w=r.params.h=R4(clamp(Math.max(s.x,s.z)*1.9,1,12))}}
  m.position.y=kind==='sheet'?R4(top+.35):q[3];if(q[2])m.rotation.x=Math.PI/2;r.mat=Object.assign(k.DEF_MAT(),{color:{sheet:'#c8434b',flag:'#2f6fd6',curtain:'#8d5a9e'}[kind]||'#c8434b',rough:.85});r.cloth=Object.assign(DEF(),{pin:q[6]==='side'?'none':q[6],settle:kind==='sheet'?3:2,detail:kind==='sheet'?50:40});if(kind==='curtain')r.cloth.fold=26;
  k.applyMat(m);k.addNew(m,q[5]);k.rebuildGeo(m);if(q[6]==='side')holdSide(m);if(kind==='curtain'){const h=new T.PlaneGeometry(q[0],q[1],72,40),P=h.attributes.position;h.rotateX(-Math.PI/2);for(let i=0;i<P.count;i++)P.setY(i,Math.sin(P.getX(i)*Math.PI*9)*.045*(1+.25*Math.sin(P.getX(i)*5+1)));k.calcNormals(h);k.markEdited(m);k.setBase(m,h)}if((kind==='flag'||kind==='curtain')&&!(+st.set.wind>0)){st.set.wind=kind==='flag'?6:1.2;st.set.windDir=kind==='flag'?90:0}dirty=true;k.commit('Add '+q[5].toLowerCase());k.refreshUI();return m}
/* a flag is held along its left side: that is painted, so it can be changed */
function holdSide(m){const k=K(),R=k.info(m),g=k.getBase(m),P=g.attributes.position;let lo=1e9,hi=-1e9;for(let i=0;i<P.count;i++){lo=Math.min(lo,P.getX(i));hi=Math.max(hi,P.getX(i))}if(P.count<100){/* four corners cannot tell a side: finer points first */const h=split(g,5);k.calcNormals(h);k.markEdited(m);k.setBase(m,h);return holdSide(m)}R.cloth.pin='paint';R.cloth.w=Array.from({length:P.count},(_,i)=>P.getX(i)<lo+(hi-lo)*.004?1:0)}

/* ---------------- the hand: pull at the cloth while it falls ---------------- */
let G=null;
function enterLive(){
  const k=K(),st=k.st;if(!X){load().then(()=>K().st&&k.toast('Ready now'));return}if(!any()){k.toast('Make something cloth first');return}startLive();G={drag:null};
  st.ext={id:'simlive',gizmo:true,hint:'Live: move things with the gizmo and watch · drag the cloth itself to pull it',down:grabAt,move:dragTo,up:letGo,exit:()=>{letGo();G=null;stopLive()},esc:()=>false,select:()=>true,again:()=>()=>k.extEnter('simlive'),
    tools(et){et.innerHTML=`<span class="s3ck">${k.ico('hand')} Live</span><button data-l="keep" title="The folds stay as they are now and become the shape of the mesh">${k.ico('check')}Keep this shape</button><button data-l="again" title="From the beginning">${k.ico('rotate-ccw')}Start over</button><button data-l="done">Done</button>`;et.querySelector('[data-l=done]').onclick=()=>{k.extExit();k.syncTop()};et.querySelector('[data-l=again]').onclick=()=>{hideAll();W=null};et.querySelector('[data-l=keep]').onclick=keepAll},
    key:(e,q,ctrl)=>{if(!ctrl&&q==='enter'){keepAll();return true}return false}};
  k.attachGizmo();k.syncTop();k.drawProps();
}
function keepAll(){const k=K(),st=k.st,sel=st.sel.filter(isCloth),L=(sel.length?sel:Cloth.find());if(!L.length)return;for(const o of [...L]){/* the others go on from here */const W0=W;keepShape(o);live=live||null;W=W0&&W0.live?W0:null}live=null;W=null;if(st.ext&&st.ext.id==='simlive')st.ext=null;G=null;dirty=true;k.attachGizmo();k.refreshUI();k.syncTop();k.toast(L.length===1?'“'+L[0].name+'” keeps this shape':'The cloths keep their shape')}
function grabAt(e){
  if(e.button!==0||!W||!W.live)return false;const k=K(),T=k.T,st=k.st;if(st.giz.axis)return false;const r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);const all=rc.intersectObjects(st.root.children,true).filter(h=>k.info(h.object)&&h.object.visible),h=all[0];if(!h||!soft(h.object))return false;const it=W.items.find(i=>i.o===h.object),p=F32(X.cloth_pos(it.id),it.t.np*3);let b=0,bd=1e18;for(let i=0;i<it.t.np;i++){const d=(p[i*3]-h.point.x)**2+(p[i*3+1]-h.point.y)**2+(p[i*3+2]-h.point.z)**2;if(d<bd){bd=d;b=i}}
  X.hold(it.id,b,h.point.x,h.point.y,h.point.z);G.drag={pl:new T.Plane().setFromNormalAndCoplanarPoint(st.cam.getWorldDirection(new T.Vector3()),h.point.clone())};st.orbit.enabled=false;return true}
function dragTo(e){if(!G||!G.drag)return false;const k=K(),T=k.T,st=k.st,r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);const p=rc.ray.intersectPlane(G.drag.pl,new T.Vector3());if(p&&X)X.hold_to(p.x,Math.max(p.y,st.ground.position.y),p.z);return true}
function letGo(){if(!G||!G.drag)return false;G.drag=null;if(X)X.hold(-1,0,0,0,0);K().st.orbit.enabled=true;return true}

/* ---------------- panel ---------------- */
const slider=(id,l,v,a,b,s,t,f)=>K().fld(l,`<input type="range" data-ph="${id}" min="${a}" max="${b}" step="${s}" value="${v}" title="${t||''}"><output>${f?f(v):v}</output>`);
const FMT={mass:v=>(+v).toFixed(2)+' kg/m²',settle:v=>(+v)+' s',gap:v=>(+v).toFixed(3),press:v=>+v?Math.round(v*100)+'%':'off',grip:v=>Math.round(v*100)+'%',air:v=>Math.round(v*100)+'%',fold:v=>v+'%',give:v=>v+'%',detail:v=>v};
function html(o,where){
  if(where==='pose')return '';const k=K(),R=k.info(o),ico=k.ico;if(R.kind!=='mesh')return '';const c=R.cloth&&+R.cloth.on?R.cloth:null,fld=k.fld;let h='';
  if(c){const t=topo(o.geometry,restOf(o));h=`<div class="s3-sec">Cloth</div>${fld('Fabric',`<select data-ph="fab">${Object.entries(FAB).map(([a,v])=>`<option value="${a}"${c.fab===a?' selected':''}>${v.l}</option>`).join('')}${c.fab==='custom'?'<option value="custom" selected>Custom</option>':''}</select>`)}${fld('Held by',`<select data-ph="pin">${Object.entries(PINS).map(([a,v])=>`<option value="${a}"${c.pin===a?' selected':''}>${v}</option>`).join('')}</select>`)}
    <div class="s3-btns"><button data-pb="paint" title="Paint with a brush which places are held">${ico('brush')} Paint what is held…</button><button data-pb="live" title="It falls right now, and you can move things and pull at it">${ico('hand')} Play with it</button><button data-pb="keep" title="The folds as they are now become the shape of the mesh">${ico('check')} Keep this shape</button></div>
    ${slider('settle','Settle first',c.settle,0,10,.5,'So long it hangs and calms down before the first frame. 0: it starts as you modeled it',FMT.settle)}${slider('detail','Detail',c.detail,10,120,1,'Points across. More points make finer folds and take longer',FMT.detail)}
    <details class="s3-more"${more?' open':''}><summary>Fine tuning</summary>${slider('fold','Stiffness',c.fold,0,100,1,'How much it resists folding',FMT.fold)}${slider('give','Stretch',c.give,0,100,1,'How far it gives way when it is pulled',FMT.give)}${slider('mass','Weight',c.mass,.05,3,.01,'Heavy cloth hangs straight, light cloth flies',FMT.mass)}${slider('grip','Grip',c.grip,0,1,.01,'How well it holds on to what it touches',FMT.grip)}${slider('air','Air',c.air,0,3,.05,'How much air and wind push it about',FMT.air)}${slider('gap','Distance',c.gap,.002,.08,.001,'Space it keeps from what it lies on',FMT.gap)}${t.closed?slider('press','Inflate',c.press,0,2.5,.05,'Air inside, as in a cushion or a balloon',FMT.press):''}
    ${fld('Layers',`<label class="s3ck" title="Folds do not pass through each other. Takes longer"><input type="checkbox" data-ph="self"${+c.self?' checked':''}> keep apart</label>`)}${fld('Accuracy',`<select data-ph="q">${['Draft','Normal','Fine','Finest'].map((l,i)=>`<option value="${i+1}"${c.q===i+1?' selected':''}>${l}</option>`).join('')}</select>`)}</details>
    <div class="s3-btns"><button data-pb="wind" title="Opens the Scene tab">${ico('wind')} Wind and gravity…</button><button data-pb="off">${ico('trash-2')} Remove cloth</button></div>`}
  else if(R.kind==='mesh')h=`<div class="s3-sec">Cloth</div><div class="s3-note">Turns this mesh into fabric that falls, folds and blows in the wind.</div><div class="s3-btns"><button data-pb="on">${ico('shirt')} Make it cloth</button></div>`;
  if(any()||R.phys===0)h+=isCloth(o)?'':`<div class="s3-sec">Collisions</div>${fld('Bump into it',`<label class="s3ck" title="Cloth, hair and particles bump into this mesh"><input type="checkbox" data-ph="phys"${R.phys===0?'':' checked'}> cloth, hair, particles</label>`)}`;
  return h;
}
let more=false;
function wire(el,o){
  const k=K(),R=k.info(o),c=R.cloth;el.querySelectorAll('.s3-more').forEach(d=>d.ontoggle=()=>{more=d.open});const each=()=>{const L=k.st.sel.filter(isCloth);return L.includes(o)?L:[o]};
  const set=(n,v,label)=>{for(const x of each()){const q=k.info(x).cloth;if(n==='fab'){q.fab=v;if(FAB[v])Object.assign(q,{fold:FAB[v].fold,give:FAB[v].give,mass:FAB[v].mass,grip:FAB[v].grip})}else{q[n]=v;if(['fold','give','mass','grip'].includes(n))q.fab='custom'}if(n==='detail'){k.jigReset(x);k.reeval(x)}}dirty=true;if(label){k.commit(label);k.drawProps()}};
  el.querySelectorAll('[data-ph]').forEach(e=>{const n=e.dataset.ph;if(n==='phys'){e.onchange=()=>{for(const x of k.st.sel.length?k.st.sel:[o]){const q=k.info(x);if(q&&q.kind==='mesh'){if(e.checked)delete q.phys;else q.phys=0}}dirty=true;k.commit('Collisions')};return}if(!c)return;
    if(e.type==='range'){const out=e.parentNode.querySelector('output');e.oninput=()=>{if(out)out.textContent=(FMT[n]||String)(e.value)};e.onchange=()=>set(n,+e.value,'Cloth')}else if(e.type==='checkbox')e.onchange=()=>set(n,e.checked?1:0,'Cloth');else e.onchange=()=>{const v=n==='q'?+e.value:e.value;if(n==='pin'&&v==='paint'&&!c.w){enterPins(o);return}set(n,v,'Cloth')}});
  el.querySelectorAll('[data-pb]').forEach(b=>b.onclick=()=>{const a=b.dataset.pb;if(a==='on')turnOn(o);else if(a==='off')for(const x of each())turnOff(x);else if(a==='keep'){if(keepShape(o))k.toast('“'+o.name+'” keeps this shape')}else if(a==='live')k.extEnter('simlive');else if(a==='paint')enterPins(o);else if(a==='wind')toWind()});
}
function toWind(){const k=K();k.setTab('scene');const s=k.st.win.querySelector('[data-pw=wind]');if(s){const c=s.closest('.s3-comp');if(c)c.classList.remove('shut');s.scrollIntoView({block:'center'})}}
const sceneHTML=(s)=>`<div class="s3-sec">Wind and gravity</div>${K().fld('Wind',`<input type="range" data-pw="wind" min="0" max="25" step="0.1" value="${s.wind}" title="Meters per second, for cloth, hair and particles"><output>${s.wind} m/s</output>`)}${K().fld('Blows toward',`<input type="range" data-pw="windDir" min="-180" max="180" step="1" value="${s.windDir}" title="0: toward you, 90: to the right"><output>${s.windDir}°</output>`)}${K().fld('Upward',`<input type="range" data-pw="windUp" min="-90" max="90" step="1" value="${s.windUp}"><output>${s.windUp}°</output>`)}${K().fld('Gusts',`<input type="range" data-pw="gust" min="0" max="1.5" step="0.05" value="${s.gust}"><output>${Math.round(s.gust*100)}%</output>`)}${K().fld('Gravity',`<input type="range" data-pw="grav" min="0" max="2" step="0.01" value="${s.grav}" title="100% is Earth, 17% the Moon"><output>${Math.round(s.grav*100)}%</output>`)}`;
const sceneWire=(el,s)=>el.querySelectorAll('[data-pw]').forEach(e=>{const n=e.dataset.pw,out=e.parentNode.querySelector('output');e.oninput=()=>{out.textContent=n==='wind'?e.value+' m/s':n==='gust'||n==='grav'?Math.round(e.value*100)+'%':e.value+'°'};e.onchange=()=>{s[n]=+e.value;dirty=true;K().commit('Wind and gravity')}});

/* ---------------- painting what is held ---------------- */
let B=null;const LSK='sup3dPins';
function enterPins(o,again){
  const k=K(),st=k.st,R=k.info(o);if(!isCloth(o))return;if(st.ext)k.extExit(true);if(st.playing){st.playing=false;k.syncTime()}st.sel=[o];const d={size:36,tool:'hold'};try{Object.assign(d,JSON.parse(localStorage.getItem(LSK)||'{}'))}catch(e){}
  hideAll();W=null;dirty=true;let g=k.getBase(o);const s=splits(g,R.cloth.detail);if(s){/* the brush needs points to paint on */const h=split(g,s),w=R.cloth.w;k.calcNormals(h);k.jigReset(o);k.markEdited(o);k.setBase(o,h);if(w&&w.length!==h.attributes.position.count)delete R.cloth.w;g=k.getBase(o)}
  k.jigReset(o);k.reeval(o);const n=g.attributes.position.count;if(!R.cloth.w||R.cloth.w.length!==n){const t=topo(g,g.attributes.position.array),was=R.cloth.pin,p=was==='paint'?new Float32Array(t.np):(()=>{o.updateMatrixWorld(true);return pinsOf(o,t,place(o.matrixWorld.elements,g.attributes.position.array,t.rep,new Float32Array(t.np*3),0))})();R.cloth.w=Array.from({length:n},(_,i)=>p[t.map[i]])}R.cloth.pin='paint';
  B={o,R,t:topo(g,g.attributes.position.array),size:clamp(+d.size||36,3,400),tool:['hold','free'].includes(d.tool)?d.tool:'hold',str:null};
  st.ext={id:'pins',holdSim:(x)=>x===o,exit:exitPins,down:pinDown,move:pinMove,up:pinUp,leave:()=>{if(B&&B.ring)B.ring.hidden=true},key:pinKey,tools:pinTools,panel:pinPanel,select:()=>st.sel.length===1&&st.sel[0]===o,again:()=>{const id=o.uuid;return ()=>{const x=k.byUuid(id);if(x&&isCloth(x))enterPins(x,true)}},hint:'Drag on the cloth: red places are held · Ctrl frees them · [ and ] change the size'};
  if((st.tab||'obj')!=='obj')k.setTab('obj');k.attachGizmo();tint();if(!again)k.commit('Held places');k.refreshUI();k.syncTop();
}
const holdMat=(o)=>{const T=K().T;if(o.userData.wv)return;const m=o.material;o.userData.wv=true;m.vertexColors=true;m.color.set('#ffffff');m.map=null;m.needsUpdate=true};
function tint(){const T=K().T,o=B.o,g=o.geometry,n=g.attributes.position.count;let w=B.R.cloth.w;if(w.length!==n){const t=topo(g,g.attributes.position.array),v=painted(o,t);w=v?Array.from({length:n},(_,i)=>v[t.map[i]]):new Array(n).fill(0)}let c=g.attributes.color;if(!c||c.count!==n||!B.col){c=B.col=new T.BufferAttribute(new Float32Array(n*3),3);g.setAttribute('color',c)}for(let i=0;i<n;i++){const v=w[i];c.array[i*3]=.18+.75*v;c.array[i*3+1]=.36-.24*v;c.array[i*3+2]=.62-.5*v}c.needsUpdate=true;holdMat(o)}
function pinHit(e){const T=K().T,st=K().st,r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);return rc.intersectObject(B.o,false)[0]||null}
function pinDab(h,free){const T=K().T,st=K().st,o=B.o,g=K().getBase(o),P=g.attributes.position.array,t=B.t,w=B.R.cloth.w,R=B.size*2*Math.tan(st.cam.fov*Math.PI/360)*st.cam.position.distanceTo(h.point)/st.canvas.clientHeight,s=o.getWorldScale(new T.Vector3()),lp=o.worldToLocal(h.point.clone()),r=R/((Math.abs(s.x)+Math.abs(s.y)+Math.abs(s.z))/3||1),v=free?0:1;let any2=false,bd=1e18,b=0;const put2=(q)=>{for(let i=0;i<t.n;i++)if(t.map[i]===q)w[i]=v},hit=new Set();for(let q=0;q<t.np;q++){const j=t.rep[q]*3,d=(P[j]-lp.x)**2+(P[j+1]-lp.y)**2+(P[j+2]-lp.z)**2;if(d<bd){bd=d;b=q}if(d<r*r){hit.add(q);any2=true}}if(!any2)hit.add(b);for(let i=0;i<t.n;i++)if(hit.has(t.map[i]))w[i]=v}
function pinRing(e){const st=K().st;let el=B.ring;if(!el){el=B.ring=document.createElement('div');el.className='s3-ring';el.innerHTML='<i></i>';st.view.appendChild(el)}const b=st.view.getBoundingClientRect();el.hidden=!(e.target===st.canvas||B.str);const r=B.size,c=el.firstChild;el.style.transform=`translate(${e.clientX-b.left}px,${e.clientY-b.top}px)`;c.style.width=c.style.height=r*2+'px';c.style.margin=`${-r}px 0 0 ${-r}px`}
function pinDown(e){if(!B||e.button)return false;pinRing(e);const h=pinHit(e);if(!h)return false;B.str={x:e.clientX,y:e.clientY};pinDab(h,(B.tool==='free')!==(e.ctrlKey||e.metaKey));tint();return true}
function pinMove(e){if(!B)return false;pinRing(e);const s=B.str;if(!s)return false;const n=Math.max(1,Math.ceil(Math.hypot(e.clientX-s.x,e.clientY-s.y)/Math.max(2,B.size*.35))),x0=s.x,y0=s.y;for(let i=1;i<=n;i++){const h=pinHit({clientX:x0+(e.clientX-x0)*i/n,clientY:y0+(e.clientY-y0)*i/n});if(h)pinDab(h,(B.tool==='free')!==(e.ctrlKey||e.metaKey))}s.x=e.clientX;s.y=e.clientY;tint();return true}
function pinUp(){if(!B||!B.str)return false;B.str=null;K().commit('Held places');return true}
const keepPins=()=>{try{localStorage.setItem(LSK,JSON.stringify({size:B.size,tool:B.tool}))}catch(e){}};
function pinTools(et){const k=K();et.innerHTML=`<button data-t="hold" class="${B.tool==='hold'?'on':''}" title="Red places stay where they are (B)">${k.ico('lock')}Hold</button><button data-t="free" class="${B.tool==='free'?'on':''}" title="Blue places move freely (E)">${k.ico('lock-open')}Free</button><label class="s3ck">Size <input type="range" min="3" max="400" value="${Math.round(B.size)}" style="width:84px"></label><button data-t="done">Done</button>`;et.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{if(b.dataset.t==='done'){k.extExit();k.syncTop();return}B.tool=b.dataset.t;keepPins();k.syncTop()});et.querySelector('input').oninput=(e)=>{B.size=+e.target.value;keepPins()}}
function pinPanel(el){const k=K();el.innerHTML=`<div class="s3-sec">What is held</div><div class="s3-note">Red places stay with the object, everything else is moved by the physics.</div><div class="s3-btns"><button data-a="1">Hold everything</button><button data-a="0">Hold nothing</button></div>`;el.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{B.R.cloth.w.fill(+b.dataset.a);tint();k.commit('Held places')})}
function pinKey(e,q,ctrl){if(!B||ctrl)return false;if(e.key==='['||e.key===']'){B.size=clamp(B.size*(e.key===']'?1.15:1/1.15),3,400);keepPins();K().syncTop();return true}if(q==='b'||q==='e'){B.tool=q==='b'?'hold':'free';keepPins();K().syncTop();return true}if(q==='tab'){K().extExit();K().syncTop();return true}return ['g','r','w','k','h','x','s','delete','backspace'].includes(q)}
function exitPins(){const b=B;if(!b)return;if(b.str){b.str=null;K().commit('Held places')}B=null;if(b.ring)b.ring.remove();const o=b.o,k=K();if(o.userData.wv){o.userData.wv=false;const had=k.getBase(o).attributes.color;if(o.geometry===k.getBase(o)&&b.col&&had===b.col)o.geometry.deleteAttribute('color');k.jigReset(o);k.reeval(o);k.applyMat(o)}dirty=true}

const css=document.createElement('style');css.textContent=`#s3dWin .s3-simbar{position:absolute;height:3px;bottom:6px;background:#38a3ff;border-radius:min(var(--rad,0px),2px);opacity:.75;pointer-events:none;z-index:0}#s3dWin .s3-more{margin:4px 0 8px}#s3dWin .s3-more>summary{cursor:pointer;color:var(--dim,#9a9aa5);padding:5px 0;-webkit-user-select:none;user-select:none}#s3dWin .s3-more>summary:hover{color:var(--txt,#e8e8ec)}#s3dWin .s3-more[open]>summary{margin-bottom:3px}`;document.head.appendChild(css);
function boot(){
  const k=K();if(!k||!window.SupUV){setTimeout(boot,60);return}const H=k.HOOK,push=(n,v)=>(H[n]=H[n]||[]).push(v);push('panels',{html,wire});push('after',after);push('tick',tick);push('settle',settle);push('close',()=>{W=null;own=null;live=null;dirty=true;if(X&&X.memory.buffer.byteLength>4e7){/* a large room is given back */X=null;loading=null}});push('commit',()=>{dirty=anyF=true});push('ui',()=>{dirty=anyF=true});push('time',progress);push('scene',{html:sceneHTML,wire:sceneWire});H.soft=soft;H.hold=hold;H.refine=refine;
  H.recs=Object.assign(H.recs||{},{cloth:cleanCloth,phys:(v)=>+v===0?0:null});H.adds=Object.assign(H.adds||{},{cloth:()=>sheet('sheet'),flag:()=>sheet('flag'),curtain:()=>sheet('curtain')});push('comps',(o)=>K().info(o).kind==='mesh'&&!isCloth(o)?[['Physics','Cloth',()=>turnOn(o)]]:[]);k.MODES3.simlive={label:'Live',title:'Cloth that reacts while you move things',bar:false,enter:enterLive};k.MODES3.pins={label:'Held places',bar:false,enter:()=>{const o=K().st.sel.find(isCloth);if(o)enterPins(o)}};
  load();
}
boot();
window.SupSim3D={load,core,KINDS,get X(){return X},get W(){return W},get live(){return live},get dirty(){return dirty},touch:()=>{dirty=anyF=true},topo,split,splits,refine,settle,reach,has,turnOn,turnOff,keepShape,sheet,pinsOf,enterPins,cleanCloth,isCloth,soft,DEF,FAB,PINS,put,F32,place,U,num,shown,inWork,body,restOf,sig,any,toWind,forces,slider,FMT,get pins(){return B},fail};
})();
