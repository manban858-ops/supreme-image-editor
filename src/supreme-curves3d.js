/* Supreme animation curves — every moving value of the 3D Studio as a line that can be bent: a graph and a key sheet in the dock.
   An object keeps its curves in R.cv = {channel:{k:[[frame,value,mode,handle,lf,lv,rf,rv]…],x:what happens outside}}.
   R.keys (whole poses at a frame) stays the common language of the studio: it is made from the curves, and what others change in it flows back.
   Needs window.Sup3DKit. Exposes window.SupCurves3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),R4=(v)=>Math.round(v*1e4)/1e4,DEG=180/Math.PI,LSK='sup3dCurves';
const MODES=['bez','lin','hold','bounce','elastic','back'],HT=['auto','flat','free','split'],EXT={hold:'Hold',loop:'Repeat',pp:'Back and forth',add:'Repeat, adding up',line:'Go straight on'};
const lin=(v)=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4),srgb=(v)=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;

/* ---------------- one curve ---------------- */
/* the handles of a key as offsets: to the left (lf<0) and right */
function handles(k,i){
  const a=k[i],p=k[i-1],n=k[i+1],dl=p?a[0]-p[0]:n?n[0]-a[0]:3,dr=n?n[0]-a[0]:dl,t=a[3]|0;if(t>=2)return [Math.min(0,+a[4]||0),+a[5]||0,Math.max(0,+a[6]||0),+a[7]||0];
  if(t===1||!p||!n||(a[1]-p[1])*(n[1]-a[1])<=0)return [-dl/3,0,dr/3,0];
  let s=(n[1]-p[1])/(n[0]-p[0]);/* never beyond the neighbors */const m1=3*(a[1]-p[1])/dl,m2=3*(n[1]-a[1])/dr;if(Math.abs(s)>Math.abs(m1))s=m1;if(Math.abs(s)>Math.abs(m2))s=m2;return [-dl/3,-s*dl/3,dr/3,s*dr/3];
}
function bez(f,f0,v0,f1,v1,f2,v2,f3,v3){ // value where the curve passes frame f
  const d=f3-f0,h1=f1-f0,h2=f3-f2;if(h1+h2>d){const s=d/(h1+h2);f1=f0+h1*s;v1=v0+(v1-v0)*s;f2=f3-h2*s;v2=v3+(v2-v3)*s}
  let a=0,b=1,t=(f-f0)/d;for(let i=0;i<24;i++){const u=1-t,x=u*u*u*f0+3*u*u*t*f1+3*u*t*t*f2+t*t*t*f3,e=x-f;if(Math.abs(e)<1e-5)break;if(e>0)b=t;else a=t;const g=3*u*u*(f1-f0)+6*u*t*(f2-f1)+3*t*t*(f3-f2);let n=g>1e-6?t-e/g:(a+b)/2;if(!(n>a&&n<b))n=(a+b)/2;t=n}
  const u=1-t;return u*u*u*v0+3*u*u*t*v1+3*u*t*t*v2+t*t*t*v3;
}
const EASE={3:(t)=>{const n=7.5625,d=2.75;return t<1/d?n*t*t:t<2/d?n*(t-=1.5/d)*t+.75:t<2.5/d?n*(t-=2.25/d)*t+.9375:n*(t-=2.625/d)*t+.984375},4:(t)=>t<=0?0:t>=1?1:Math.pow(2,-10*t)*Math.sin((t*10-.75)*2*Math.PI/3)+1,5:(t)=>{const c=1.70158;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)}};
function inside(k,f){
  let a=0,b=k.length-1;if(f<=k[0][0])return k[0][1];if(f>=k[b][0])return k[b][1];while(b-a>1){const m=(a+b)>>1;if(k[m][0]<=f)a=m;else b=m}
  const p=k[a],q=k[b],m=p[2]|0,d=q[0]-p[0];if(d<=0)return q[1];if(m===2)return p[1];const t=(f-p[0])/d;if(m===1)return p[1]+(q[1]-p[1])*t;if(m>2)return p[1]+(q[1]-p[1])*EASE[m](t);const h=handles(k,a),g=handles(k,b);return bez(f,p[0],p[1],p[0]+h[2],p[1]+h[3],q[0]+g[0],q[1]+g[1],q[0],q[1]);
}
function at(c,f){
  const k=c.k,n=k.length;if(!n)return 0;const a=k[0][0],b=k[n-1][0],x=c.x;if(n<2||!x||x==='hold'||(f>=a&&f<=b))return inside(k,f);const d=b-a;
  if(x==='line'){const e=.01,l=f<a;return l?k[0][1]+(inside(k,a+e)-k[0][1])/e*(f-a):k[n-1][1]+(k[n-1][1]-inside(k,b-e))/e*(f-b)}
  const t=Math.floor((f-a)/d),r=f-a-t*d;if(x==='pp')return inside(k,a+(t&1?d-r:r));return inside(k,a+r)+(x==='add'?(k[n-1][1]-k[0][1])*t:0);
}
const cleanCurve=(c)=>{if(!c||typeof c!=='object'||!Array.isArray(c.k))return null;const k=[];for(const e of c.k.slice(0,5000)){if(!Array.isArray(e)||!Number.isFinite(e[0])||!Number.isFinite(e[1]))continue;const o=[e[0],e[1],clamp(e[2]|0,0,5),clamp(e[3]|0,0,3)];if(o[3]>=2)for(let i=4;i<8;i++)o.push(Number.isFinite(e[i])?e[i]:0);k.push(o)}k.sort((a,b)=>a[0]-b[0]);return k.length?{k,x:EXT[c.x]?c.x:undefined}:null};
/* curves from a saved file: only known kinds of channels, only numbers */
const okName=(n)=>/^(?:[prs]\.[xyz]|rp\.[xyz]|c\.[rgb]|i|fov|sh\.[\w-]{1,48}|b\.[\w-]{1,48}\.[xyz]|mat\.(?:opacity|emisI|rough|metal)|con\.[\w-]{1,24}\.(?:inf|t|roll))$/.test(n);
const clean=(cv)=>{if(!cv||typeof cv!=='object')return undefined;const o={};let n=0;for(const c of Object.keys(cv)){if(!okName(c)||++n>4000)continue;const q=cleanCurve(cv[c]);if(q)o[c]=q}return n?o:undefined};

/* ---------------- an object: from whole poses to curves and back ---------------- */
const eul=(q,near)=>{const T=K().T,e=new T.Euler().setFromQuaternion(new T.Quaternion().fromArray(q)),a=[e.x,e.y,e.z].map(v=>v*DEG);if(!near)return a;/* of the many ways to write the same turn the one closest to the last */const alt=[a[0]+180,180-a[1],a[2]+180],fit=(v)=>v.map((x,i)=>x-Math.round((x-near[i])/360)*360),A=fit(a),B=fit(alt),d=(v)=>v.reduce((s,x,i)=>s+Math.abs(x-near[i]),0);return d(B)<d(A)-1e-6?B:A};
const quat=(x,y,z)=>{const T=K().T;return new T.Quaternion().setFromEuler(new T.Euler(x/DEG,y/DEG,z/DEG))};
/* the values of one pose; near(channel) gives the turn it should stay close to */
function values(R,k,near,put){
  const X=['x','y','z'],turn=(c,q)=>{const e=eul(q,near(c));e.forEach((v,i)=>put(c+X[i],v));return e};
  k.p.forEach((v,i)=>put('p.'+X[i],v));turn('r.',k.q);k.s.forEach((v,i)=>put('s.'+X[i],v));if(k.c){const c=new (K().T.Color)(k.c);put('c.r',c.r);put('c.g',c.g);put('c.b',c.b)}if(k.i!=null)put('i',k.i);if(k.fov!=null)put('fov',k.fov);if(k.sh)for(const s in k.sh)put('sh.'+s,+k.sh[s]||0);if(k.x)for(const n in k.x)if(okName(n))put(n,+k.x[n]||0);
  if(k.pose||k.rp){for(const b of R.bones||[])turn('b.'+b.id+'.',(k.pose&&k.pose[b.id])||[0,0,0,1]);(k.rp||[0,0,0]).forEach((v,i)=>put('rp.'+X[i],v))}
}
function fromKeys(o){
  const R=K().info(o),L=R.keys||[],cv={},st=K().st;if(!L.length)return cv;const m=R.ease!==0&&+st.set.ease?[0,1]:[1,0],last={};
  for(const k of L)values(R,k,c=>last[c],(c,v)=>{(cv[c]=cv[c]||{k:[]}).k.push([k.f,R4(v),m[0],m[1]]);const g=/^(r\.|b\..+\.)([xyz])$/.exec(c);if(g)(last[g[1]]=last[g[1]]||[0,0,0])['xyz'.indexOf(g[2])]=v});
  /* bones that never move need one key, not one per pose */
  for(const c in cv)if(c.startsWith('b.')||c.startsWith('rp.')||c.startsWith('sh.')||c.startsWith('mat.')||c.startsWith('con.')){const k=cv[c].k;if(k.every(e=>Math.abs(e[1]-k[0][1])<1e-4))cv[c].k=[k[0]]}
  return cv;
}
/* a whole pose out of the curves; what has no curve stays as it is */
function snap(o,cv,f){
  const R=K().info(o),T=K().T,g=(c,d)=>cv[c]?at(cv[c],f):d,X=['x','y','z'],k={f,p:X.map((a,i)=>R4(g('p.'+a,o.position.getComponent(i)))),s:X.map((a,i)=>R4(g('s.'+a,o.scale.getComponent(i))))};
  k.q=cv['r.x']||cv['r.y']||cv['r.z']?quat(g('r.x',0),g('r.y',0),g('r.z',0)).toArray().map(R4):o.quaternion.toArray().map(R4);
  if(R.kind==='mesh')k.c=cv['c.r']||cv['c.g']||cv['c.b']?'#'+new T.Color(clamp(g('c.r',0),0,1),clamp(g('c.g',0),0,1),clamp(g('c.b',0),0,1)).getHexString():R.mat.color;if(R.kind==='light')k.i=R4(g('i',+R.light.intensity));if(R.kind==='camera')k.fov=R4(g('fov',+R.cam.fov));
  if(R.shapes&&R.shapes.length){k.sh={};for(const s of R.shapes)k.sh[s.id]=R4(clamp(g('sh.'+s.id,+s.v||0),0,1))}
  if(R.kind==='rig'){k.pose={};for(const b of R.bones||[]){const n='b.'+b.id+'.';if(!cv[n+'x']&&!cv[n+'y']&&!cv[n+'z']){if(R.pose&&R.pose[b.id])k.pose[b.id]=R.pose[b.id].slice();continue}const q=quat(g(n+'x',0),g(n+'y',0),g(n+'z',0)).toArray().map(R4);if(Math.abs(q[3])<.99999)k.pose[b.id]=q}const r=X.map((a,i)=>R4(g('rp.'+a,R.rootPos?R.rootPos[i]:0)));if(r.some(v=>Math.abs(v)>1e-6))k.rp=r}
  const x={};let any=false;for(const c in cv)if(/^(mat|con)\./.test(c)){x[c]=R4(at(cv[c],f));any=true}if(any)k.x=x;return k;
}
const seen=new WeakMap(); // the poses as they came out of the curves the last time
const note=(R)=>seen.set(R,new Map((R.keys||[]).map(k=>[k.f,JSON.stringify(k)])));
const frames=(cv)=>[...new Set(Object.values(cv).flatMap(c=>c.k.map(k=>Math.round(k[0]))))].sort((a,b)=>a-b);
function derive(o){const R=K().info(o);R.keys=frames(R.cv).filter(f=>f>=0&&f<=5000).map(f=>snap(o,R.cv,f));note(R)}
/* axes of one thing belong together: when only some are left, the others keep still */
function tidy(o,cv){const G={};for(const c in cv){cv[c].k=cv[c].k.filter(k=>Number.isFinite(k[0])&&Number.isFinite(k[1])).sort((a,b)=>a[0]-b[0]);const m=/^(.*\.)([xyzrgb])$/.exec(c);if(m)(G[m[1]]=G[m[1]]||[]).push(m[2])}
  for(const g in G){const has=(g==='c.'?['r','g','b']:['x','y','z']).filter(a=>cv[g+a]&&cv[g+a].k.length);if(has.length&&has.length<3)for(const a of g==='c.'?['r','g','b']:['x','y','z'])if(!has.includes(a))cv[g+a]={k:[[0,(cv[g+a]&&cv[g+a].was)||(/^s\./.test(g)?1:0)]]}}
  for(const c in cv){delete cv[c].was;if(!cv[c].k.length)delete cv[c]}return cv}
/* somebody pressed Key, took one away, or added blinks: only those frames change in the curves */
function merge(o){
  const R=K().info(o),was=seen.get(R),L=R.keys||[];if(!R.cv)return;if(!was){note(R);return}const now=new Map(L.map(k=>[k.f,JSON.stringify(k)]));let ch=false;const gone=[];for(const f of was.keys())if(!now.has(f))gone.push(f);const fresh=L.filter(k=>was.get(k.f)!==now.get(k.f));if(!gone.length&&!fresh.length)return;
  if(!L.length){delete R.cv;note(R);return}const cv=R.cv;
  for(const f of gone)for(const c in cv){const n=cv[c].k.length,q=cv[c].k.filter(k=>Math.round(k[0])!==f);if(q.length&&q.length<n){cv[c].k=q;ch=true}}
  for(const k of fresh)values(R,k,c=>cv[c+'x']&&cv[c+'y']&&cv[c+'z']?['x','y','z'].map(a=>at(cv[c+a],k.f)):undefined,(c,v)=>{v=R4(v);ch=true;const C=cv[c];if(!C){cv[c]={k:[[k.f,v,0,0]]};return}const e=C.k.find(e=>Math.round(e[0])===k.f);if(e){if(Math.abs(e[1]-v)>1e-4)e[1]=v}else if(!/^[pr]\./.test(c)&&C.k.length===1&&Math.abs(C.k[0][1]-v)<1e-3)return;else{C.k.push([k.f,v,0,0]);C.k.sort((a,b)=>a[0]-b[0])}});
  tidy(o,cv);derive(o);return ch;
}
/* the curves of an object, made from its poses the first time something is changed */
function own(o){const R=K().info(o);if(!R.cv){R.cv=fromKeys(o);note(R)}return R.cv}
/* what is shown: curves, or the poses drawn as curves */
const shownAs=new WeakMap();
function peek(o){const R=K().info(o);if(R.cv)return R.cv;if(!(R.keys||[]).length)return {};const s=R.keys.length+'|'+JSON.stringify(R.keys[0]).length+'|'+K().st.set.ease+'|'+R.ease,e=shownAs.get(R.keys);if(e&&e.s===s)return e.cv;const cv=fromKeys(o);shownAs.set(R.keys,{s,cv});return cv}
/* one more value of an object by name: how solid it is, how strongly a constraint pulls */
function extra(o,n,v){const R=K().info(o),m=/^(mat|con)\.(?:([\w-]+)\.)?(\w+)$/.exec(n);if(!m)return;if(m[1]==='mat'){if(!R.mat)return;if(v==null)return +R.mat[m[3]];if(Math.abs(+R.mat[m[3]]-v)<1e-5)return;const was=+R.mat.opacity<1;R.mat[m[3]]=m[3]==='emisI'?Math.max(0,v):clamp(v,0,1);const M=o.material;if(!M)return;if(m[3]==='opacity'){M.opacity=R.mat.opacity;const t=M.opacity<1||+R.mat.blend>0;if(M.transparent!==t){M.transparent=t;M.needsUpdate=true}void was}else if(m[3]==='emisI')M.emissiveIntensity=R.mat.emisI;else if(m[3]==='rough')M.roughness=R.mat.rough;else if(m[3]==='metal')M.metalness=R.mat.metal;return}
  const c=(R.cons||[]).find(q=>q.id===m[2]);if(!c)return;if(v==null)return +c[m[3]]||0;c[m[3]]=v}
/* the studio asks for a frame */
function pose(o,f){
  const R=K().info(o),cv=R.cv;if(!cv)return false;const g=(c)=>at(cv[c],f),X=['x','y','z'];X.forEach((a,i)=>{if(cv['p.'+a])o.position.setComponent(i,g('p.'+a));if(cv['s.'+a])o.scale.setComponent(i,g('s.'+a))});if(cv['r.x'])o.quaternion.copy(quat(g('r.x'),cv['r.y']?g('r.y'):0,cv['r.z']?g('r.z'):0));
  if(cv['c.r']&&o.material)o.material.color.setRGB(clamp(g('c.r'),0,1),clamp(g('c.g'),0,1),clamp(g('c.b'),0,1));if(cv.i)o.intensity=Math.max(0,g('i'));if(cv.fov&&o.isPerspectiveCamera){o.fov=clamp(g('fov'),1,170);o.updateProjectionMatrix()}
  if(R.shapes){let ch=false;for(const s of R.shapes){const c=cv['sh.'+s.id];if(!c)continue;const v=clamp(at(c,f),0,1);if(Math.abs(v-(+s.v||0))>1e-5){s.v=v;ch=true}}if(ch)K().applyShapes(o)}
  if(R.kind==='rig'){const out=Object.assign({},R.pose);let any=false;for(const b of R.bones||[]){const n='b.'+b.id+'.';if(!cv[n+'x'])continue;any=true;out[b.id]=quat(g(n+'x'),cv[n+'y']?g(n+'y'):0,cv[n+'z']?g(n+'z'):0).toArray().map(R4)}if(cv['rp.x']){const r=X.map(a=>cv['rp.'+a]?R4(g('rp.'+a)):0);R.rootPos=r.some(v=>v)?r:undefined;any=true}if(any){R.pose=out;K().rigApplyPose(o)}}
  for(const c in cv)if(c.startsWith('mat.')||c.startsWith('con.'))extra(o,c,g(c));return true;
}
/* a longer list of poses, one per frame, for files that know no curves */
const dense=(o,n)=>{const R=K().info(o),L=[];for(let f=0;f<n;f++)L.push(snap(o,R.cv,f));return L};

/* ---------------- names ---------------- */
const COL={x:'#ff5c5c',y:'#6fdc55',z:'#5c9dff',r:'#ff6b6b',g:'#6fdc55',b:'#5c9dff'},TURN={x:'#ffa35c',y:'#d2e65a',z:'#5ce0e6'},SIZE={x:'#ff7ac8',y:'#5ae6a8',z:'#a08cff'},GN={'p.':'Position','r.':'Rotation°','s.':'Scale','c.':'Color','rp.':'Hips move','mat.':'Material','sh.':'Face shapes'},MN={opacity:'Opacity',emisI:'Glow',rough:'Rough',metal:'Metal'},CN={inf:'Influence',t:'Along the path',roll:'Roll'};
const hueOf=(i)=>`hsl(${(i*47+30)%360} 80% 65%)`;
function groups(o,cv){ // channels in the order people expect
  const R=K().info(o),out=[],by={};for(const c in cv){let g,l,col;const m=/^(p|r|s|c|rp)\.(\w)$/.exec(c);if(m){g=GN[m[1]+'.'];l=m[2].toUpperCase();col=(m[1]==='r'?TURN:m[1]==='s'?SIZE:COL)[m[2]]}else if(c==='i'){g='Light';l='Strength';col='#ffd23f'}else if(c==='fov'){g='Camera';l='Field of view';col='#7fd1ff'}
    else if(c.startsWith('mat.')){g='Material';l=MN[c.slice(4)];col=hueOf(3+Object.keys(MN).indexOf(c.slice(4)))}else if(c.startsWith('sh.')){const s=(R.shapes||[]).find(q=>q.id===c.slice(3));if(!s)continue;g='Face shapes';l=s.name;col=hueOf((R.shapes||[]).indexOf(s))}
    else if(c.startsWith('b.')){const q=/^b\.(.+)\.(\w)$/.exec(c),b=(R.bones||[]).find(x=>x.id===q[1]);if(!b)continue;g=b.name;l=q[2].toUpperCase();col=TURN[q[2]]}else if(c.startsWith('con.')){const q=c.split('.'),n=(R.cons||[]).find(x=>x.id===q[1]);if(!n)continue;const y=window.SupConstr3D&&SupConstr3D.TYPES[n.type];g=(y?y.l:'Constraint')+(n.name?' · '+n.name:'');l=CN[q[2]]||q[2];col=hueOf(8+q[2].length)}else continue;
    if(!by[g]){by[g]={n:g,L:[]};out.push(by[g])}by[g].L.push({c,l,col})}
  const ord=['Position','Rotation°','Scale','Hips move','Light','Camera','Color','Material','Face shapes'],bo=(R.bones||[]).map(b=>b.name);out.sort((a,b)=>{const p=(g)=>{const i=ord.indexOf(g.n);return i>=0?i:100+bo.indexOf(g.n)};return p(a)-p(b)});for(const g of out)g.L.sort((a,b)=>a.l.length===1&&b.l.length===1?'XYZRGB'.indexOf(a.l)-'XYZRGB'.indexOf(b.l):0);return out;
}
const flatC=(c)=>c.k.every(k=>Math.abs(k[1]-c.k[0][1])<1e-5&&(k[3]|0)<2);

/* ---------------- the panel ---------------- */
let G=null;
const pref=()=>{let p={};try{p=JSON.parse(localStorage.getItem(LSK)||'{}')||{}}catch(e){}return {view:p.view==='keys'?'keys':'graph',norm:typeof p.norm==='boolean'?p.norm:'auto',snap:p.snap!==false,all:!!p.all}},keep=()=>{try{localStorage.setItem(LSK,JSON.stringify({view:G.view,norm:G.norm,snap:G.snap,all:G.all}))}catch(e){}};
const objs=()=>{const st=K().st;if(!st)return [];const L=st.sel.filter(o=>K().info(o));/* a mesh on a rig moves with it */return L.slice(-6)};
function draw(body,tools){
  const old=G;G=Object.assign({body,tools,sel:new Set(),pick:new Set(),shut:new Set(),x0:-1,sx:14,y0:0,sy:40,fitDue:true,scroll:0},pref(),old&&old.body===body?{}:{},old?{sel:old.sel,pick:old.pick,shut:old.shut,x0:old.x0,sx:old.sx,y0:old.y0,sy:old.sy,fitDue:old.fitDue,sig:old.sig,clip:old.clip}:{});G.body=body;G.tools=tools;
  body.innerHTML=`<div class="cv-list"></div><div class="cv-main"><canvas tabindex="0" aria-label="Animation curves"></canvas></div>`;body.classList.add('cv');G.list=body.querySelector('.cv-list');G.cv=body.querySelector('canvas');wire();
  const ro=new ResizeObserver(()=>{if(G&&G.cv.isConnected)paint();else ro.disconnect()});ro.observe(G.cv.parentNode);bar();list();if(G.fitDue)fit();paint();
}
function bar(){
  const ico=K().ico,b=(d,i,t,on,l)=>`<button data-cv="${d}" class="${on?'on':''}" title="${t}">${i?ico(i):''}${l||''}</button>`;
  G.tools.innerHTML=`<span class="cv-t"><span class="s3-seg">${b('graph','spline','Curves: bend how the values change',G.view==='graph','Curves')}${b('keys','diamond','Keys: move them in time',G.view==='keys','Keys')}</span>
   <span class="s3-seg">${b('m0','spline','Smooth (S)','','Smooth')}${b('m1','minus','Straight line (L)','','Line')}${b('m2','corner-down-right','Stays until the next key (H)','','Hold')}</span>
   <button data-cv="ease" title="Ready-made ways to start, stop, bounce and overshoot">Ease ${ico('chevron-down')}</button><button data-cv="ext" title="What happens before the first and after the last key">Repeat ${ico('chevron-down')}</button>
   <label class="s3ck" title="Frame of the chosen keys">Frame <input type="number" class="cv-f" step="1"></label><label class="s3ck" title="Value of the chosen keys">Value <input type="number" class="cv-v" step="0.1"></label>
   ${b('norm','arrow-up-down','Every curve drawn as high as the others, to compare their timing',isN())}${b('fit','scan','Show everything (Home), or the chosen keys (F)')}<button data-cv="more" title="More">${ico('ellipsis')}</button></span>`;
  const q=(s)=>G.tools.querySelector(s);G.tools.querySelectorAll('[data-cv]').forEach(x=>x.onclick=(e)=>{e.stopPropagation();cmd(x.dataset.cv,x)});const nf=q('.cv-f'),nv=q('.cv-v');for(const i of [nf,nv]){i.onkeydown=(e)=>{e.stopPropagation();if(e.key==='Enter')i.blur()}}
  nf.onchange=()=>{const v=Math.round(+nf.value)-1;if(nf.value===''||!Number.isFinite(v))return numbers();const L=chosen();if(!L.length)return;const d=v-Math.min(...L.map(s=>s.k[0]));edit('Move keys',()=>shift(chosen(),d,0))};nv.onchange=()=>{const v=+nv.value;if(nv.value===''||!Number.isFinite(v))return numbers();edit('Key value',()=>{for(const s of chosen())s.k[1]=v})};numbers();
}
/* the curves on show: chosen ones, or all that move */
function shown(){
  const out=[];for(const o of objs()){const cv=peek(o);for(const g of groups(o,cv))for(const c of g.L){const id=o.uuid+'|'+c.c;if(G.pick.size?G.pick.has(id):G.all||!flatC(cv[c.c])||(g.n==='Position'&&(K().info(o).keys||[]).length))out.push({id,o,c:c.c,col:c.col,g:g.n,l:c.l,C:cv[c.c]})}}return out;
}
function list(){
  const L=objs(),esc=K().esc,ico=K().ico;let h='';if(!L.length)h='<div class="s3-empty">Select an object to see how it moves.</div>';
  for(const o of L){const cv=peek(o),gs=groups(o,cv);h+=`<div class="cv-o">${esc(o.name)}</div>`;if(!gs.length){h+='<div class="s3-empty">No keys yet. Move to a frame, place the object and press Key (K).</div>';continue}
    for(const g of gs){const gid=o.uuid+'|'+g.n,ids=g.L.map(c=>o.uuid+'|'+c.c),on=ids.every(i=>G.pick.has(i)),shut=G.shut.has(gid)?!(on||ids.some(i=>G.pick.has(i))):false;h+=`<div class="cv-g${on?' on':''}" data-g="${esc(ids.join(','))}"><button class="cv-c" data-sh="${esc(gid)}" aria-label="Fold">${ico(shut?'chevron-right':'chevron-down')}</button><span>${esc(g.n)}</span></div>`;if(!shut)for(const c of g.L){const id=o.uuid+'|'+c.c;h+=`<div class="cv-r${G.pick.has(id)?' on':''}${flatC(cv[c.c])?' still':''}" data-c="${esc(id)}"><i style="background:${c.col}"></i><span>${esc(c.l)}</span><output>${num(at(cv[c.c],K().st.frame))}</output></div>`}}}
  const y=G.list.scrollTop;G.list.innerHTML=h;G.list.scrollTop=y;
  const tap=(ids,e)=>{if(e.ctrlKey||e.metaKey||e.shiftKey){const all=ids.every(i=>G.pick.has(i));for(const i of ids)all?G.pick.delete(i):G.pick.add(i)}else if(G.pick.size===ids.length&&ids.every(i=>G.pick.has(i)))G.pick.clear();else G.pick=new Set(ids);for(const s of [...G.sel])if(G.pick.size&&!G.pick.has(s.split('#')[0]))G.sel.delete(s);list();fit();paint();numbers()};
  G.list.querySelectorAll('[data-c]').forEach(r=>r.onclick=(e)=>tap([r.dataset.c],e));G.list.querySelectorAll('[data-g]').forEach(r=>r.onclick=(e)=>{if(e.target.closest('[data-sh]'))return;tap(r.dataset.g.split(','),e)});G.list.querySelectorAll('[data-sh]').forEach(b=>b.onclick=(e)=>{e.stopPropagation();const g=b.dataset.sh;G.shut.has(g)?G.shut.delete(g):G.shut.add(g);list()});
}
const num=(v)=>Math.abs(v)>=100?v.toFixed(0):Math.abs(v)>=10?v.toFixed(1):(+v.toFixed(2)).toString();
/* chosen keys are remembered as curve#frame, so they survive every rebuilding */
const sid=(id,k)=>id+'#'+R4(k[0]);
function chosen(L){const out=[];for(const s of L||shown())s.C.k.forEach((k,i)=>{if(G.sel.has(sid(s.id,k)))out.push({s,k,i})});return out}
function numbers(){if(!G)return;const L=chosen(),f=G.tools.querySelector('.cv-f'),v=G.tools.querySelector('.cv-v');if(!f)return;f.disabled=v.disabled=!L.length;f.value=L.length&&L.every(s=>s.k[0]===L[0].k[0])?R4(L[0].k[0]+1):'';v.value=L.length&&L.every(s=>Math.abs(s.k[1]-L[0].k[1])<1e-6)?R4(L[0].k[1]):'';f.placeholder=v.placeholder=L.length>1?'—':''}

/* ---- where things are ---- */
/* curves of very different size (a turn of 90, a step of 1) are drawn as high as each other unless someone chose otherwise */
const isN=()=>G.norm==='auto'?!!G.auto:G.norm;
const RULER=22,size=()=>[G.cv.clientWidth,G.cv.clientHeight],X=(f)=>(f-G.x0)*G.sx,F=(x)=>x/G.sx+G.x0,nrm=(s)=>{if(!isN())return [0,1];let q=G.nm&&G.nm.get(s.id);if(!q){let a=Infinity,b=-Infinity;for(const k of s.C.k){a=Math.min(a,k[1]);b=Math.max(b,k[1])}q=b-a<1e-6?[a,1]:[a,1/(b-a)];(G.nm=G.nm||new Map()).set(s.id,q)}return q};
const Y=(s,v)=>{const [o,k]=nrm(s);return size()[1]-((v-o)*k-G.y0)*G.sy},V=(s,y)=>{const [o,k]=nrm(s);return ((size()[1]-y)/G.sy+G.y0)/k+o};
function fit(only){
  const L=shown(),[w,h]=size();if(!w||!h){G.fitDue=true;return}G.fitDue=false;G.nm=null;if(!only&&G.norm==='auto'){const r=L.map(s=>{let a=Infinity,b=-Infinity;for(const k of s.C.k){a=Math.min(a,k[1]);b=Math.max(b,k[1])}return b-a}).filter(v=>v>1e-4),was=G.auto;G.auto=r.length>1&&Math.max(...r)/Math.min(...r)>12;if(was!==G.auto){const b=G.tools.querySelector('[data-cv=norm]');if(b)b.classList.toggle('on',G.auto)}}let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;const add=(f,v,s)=>{const [o,k]=nrm(s);a=Math.min(a,f);b=Math.max(b,f);v=(v-o)*k;c=Math.min(c,v);d=Math.max(d,v)};
  const S=only&&chosen(L);if(S&&S.length){for(const s of S)add(s.k[0],s.k[1],s.s);if(a===b){a-=5;b+=5}}else{for(const s of L){for(const k of s.C.k)add(k[0],k[1],s);const n=s.C.k.length;if(n>1)for(let i=0;i<=24;i++){const f=s.C.k[0][0]+(s.C.k[n-1][0]-s.C.k[0][0])*i/24;add(f,at(s.C,f),s)}}a=Math.min(a,0);b=Math.max(b,K().st.set.frames-1)}
  if(!(b>a)){a=0;b=Math.max(1,K().st.set.frames-1)}if(!(d>c)){const m=Number.isFinite(c)?c:0;c=m-1;d=m+1}const pv=(d-c)*.12,lx=G.view==='keys'?118:26;G.sx=clamp((w-lx-34)/(b-a),.5,200);G.x0=a-lx/G.sx;G.sy=Math.max(1e-6,(h-RULER)/(d-c+pv*2));G.y0=c-pv;
}
const step=(px,unit)=>{const r=px/unit,p=Math.pow(10,Math.floor(Math.log10(r)));for(const m of [1,2,5,10])if(m*p>=r)return m*p;return 10*p};
function paint(){
  if(!G||!G.cv||!G.cv.isConnected)return;const [w,h]=size(),r=Math.min(2,window.devicePixelRatio||1),c=G.cv;if(!w||!h)return;if(c.width!==Math.round(w*r)||c.height!==Math.round(h*r)){c.width=Math.round(w*r);c.height=Math.round(h*r)}const g=c.getContext('2d'),st=K().st,cs=getComputedStyle(st.win),col=(n,d)=>cs.getPropertyValue(n).trim()||d,txt=col('--dim','#9a9aa5'),line=col('--line2','#34353c'),acc=col('--acc','#4f7cff');g.setTransform(r,0,0,r,0,0);g.fillStyle=col('--well','#101114');g.fillRect(0,0,w,h);
  /* the frames that play */
  g.fillStyle='rgba(255,255,255,.035)';g.fillRect(X(0),0,(st.set.frames-1)*G.sx,h);g.font='10px Inter,system-ui,sans-serif';g.textBaseline='middle';
  const L=shown(),sf=Math.max(1,step(56,G.sx));g.strokeStyle=line;g.lineWidth=1;g.beginPath();for(let f=Math.ceil(F(0)/sf)*sf;X(f)<w;f+=sf){const x=Math.round(X(f))+.5;g.moveTo(x,RULER);g.lineTo(x,h)}
  if(G.view==='graph'){const sv=step(34,G.sy);for(let v=Math.ceil(G.y0/sv)*sv,n=0;n<200;v+=sv,n++){const y=Math.round(h-(v-G.y0)*G.sy)+.5;if(y<RULER)break;g.moveTo(0,y);g.lineTo(w,y)}g.stroke();if(!isN()){g.fillStyle=txt;g.textAlign='left';for(let v=Math.ceil(G.y0/sv)*sv,n=0;n<200;v+=sv,n++){const y=h-(v-G.y0)*G.sy;if(y<RULER+6)break;g.fillText(String(+v.toFixed(6)),4,y-6)}}graph(g,L,w,h,acc)}else{g.stroke();sheet(g,L,w,h,acc,txt,line)}
  /* ruler and the current frame */
  g.fillStyle=col('--chrome','#1b1c20');g.fillRect(0,0,w,RULER);g.fillStyle=txt;g.textAlign='center';for(let f=Math.ceil(F(0)/sf)*sf;X(f)<w;f+=sf)g.fillText(String(f+1),X(f),RULER/2);g.strokeStyle=line;g.beginPath();g.moveTo(0,RULER-.5);g.lineTo(w,RULER-.5);g.stroke();
  const x=X(st.frame);g.strokeStyle='#ffb020';g.beginPath();g.moveTo(x,0);g.lineTo(x,h);g.stroke();const t=String(st.frame+1),tw=g.measureText(t).width+10;g.fillStyle='#ffb020';g.beginPath();g.roundRect?g.roundRect(x-tw/2,3,tw,16,3):g.rect(x-tw/2,3,tw,16);g.fill();g.fillStyle='#1a1300';g.fillText(t,x,11.5);
  if(G.box){const [a,b,q,d]=G.box;g.fillStyle='rgba(79,124,255,.15)';g.strokeStyle=acc;g.fillRect(Math.min(a,q),Math.min(b,d),Math.abs(q-a),Math.abs(d-b));g.strokeRect(Math.min(a,q)+.5,Math.min(b,d)+.5,Math.abs(q-a),Math.abs(d-b))}
  if(!L.length){g.fillStyle=txt;g.textAlign='center';g.font='12px Inter,system-ui,sans-serif';const o=objs();g.fillText(!o.length?'Select something that moves':'No keys yet — press Key (K) at two frames',w/2,h/2)}
}
function graph(g,L,w,h,acc){
  g.save();g.beginPath();g.rect(0,RULER,w,h);g.clip();
  for(const s of L){const k=s.C.k,n=k.length;g.strokeStyle=s.col;g.lineWidth=1.6;const a=Math.max(0,X(k[0][0])),b=Math.min(w,X(k[n-1][0]));const run=(p,q,dash)=>{if(q<=p)return;g.setLineDash(dash?[4,4]:[]);g.globalAlpha=dash?.45:1;g.beginPath();let first=true;for(let x=p;x<=q+1;x+=2){const y=clamp(Y(s,at(s.C,F(Math.min(x,q)))),-1e4,1e5);first?g.moveTo(Math.min(x,q),y):g.lineTo(Math.min(x,q),y);first=false}g.stroke()};if(n>1)run(a,b,false);run(0,Math.min(w,X(k[0][0])),true);run(Math.max(0,X(k[n-1][0])),w,true);
    /* a jump is a jump, not a slope */g.setLineDash([]);g.globalAlpha=1}
  G.hits=[];for(const s of L)s.C.k.forEach((k,i)=>{const x=X(k[0]),y=Y(s,k[1]),on=G.sel.has(sid(s.id,k));if(x<-60||x>w+60)return;
    if(on&&(k[2]|0)===0||on&&i&&(s.C.k[i-1][2]|0)===0){const H=handles(s.C.k,i),pre=i>0&&(s.C.k[i-1][2]|0)===0,post=i<s.C.k.length-1&&(k[2]|0)===0;for(const [side,yes,df,dv] of [['l',pre,H[0],H[1]],['r',post,H[2],H[3]]]){if(!yes)continue;const hx=X(k[0]+df),hy=Y(s,k[1]+dv);g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=1;g.beginPath();g.moveTo(x,y);g.lineTo(hx,hy);g.stroke();g.fillStyle='#fff';g.beginPath();g.arc(hx,hy,3,0,7);g.fill();G.hits.push({t:side,s,k,i,x:hx,y:hy})}}
    g.fillStyle=on?'#fff':s.col;g.strokeStyle=on?acc:'#000';g.lineWidth=on?2:1;g.beginPath();g.rect(x-3.5,y-3.5,7,7);g.fill();g.stroke();G.hits.push({t:'k',s,k,i,x,y})});
  g.restore();
}
function sheet(g,L,w,h,acc,txt,line){
  /* one row for every group, one for each of its curves when it is alone */
  const rows=[],by=new Map();for(const s of L){const id=s.o.uuid+'|'+s.g;let r=by.get(id);if(!r){by.set(id,r={n:(objs().length>1?s.o.name+' · ':'')+s.g,L:[]});rows.push(r)}r.L.push(s)}
  const R=[];if(rows.length>1)R.push({n:'All keys',L,all:true});for(const r of rows){R.push(r);if(rows.length===1)for(const s of r.L)R.push({n:s.l,L:[s],col:s.col})}
  const H=22;G.maxS=Math.max(0,R.length*H-(h-RULER));G.scroll=clamp(G.scroll||0,0,G.maxS);G.hits=[];g.save();g.beginPath();g.rect(0,RULER,w,h);g.clip();
  R.forEach((r,j)=>{const y=RULER+j*H-G.scroll;if(y>h||y<-H)return;if(j&1){g.fillStyle='rgba(255,255,255,.03)';g.fillRect(0,y,w,H)}const at2=new Map();for(const s of r.L)s.C.k.forEach((k,i)=>{const f=R4(k[0]);let e=at2.get(f);if(!e)at2.set(f,e=[]);e.push({s,k,i})});
    const fs=[...at2.keys()].sort((a,b)=>a-b);g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=6;for(let i=1;i<fs.length;i++){const p=at2.get(fs[i-1]);if(p.some(e=>{const n=e.s.C.k[e.i+1];return n&&(Math.abs(n[1]-e.k[1])>1e-5)})){g.beginPath();g.moveTo(X(fs[i-1]),y+H/2);g.lineTo(X(fs[i]),y+H/2);g.stroke()}}
    for(const f of fs){const E=at2.get(f),x=X(f),on=E.some(e=>G.sel.has(sid(e.s.id,e.k)));if(x<-10||x>w+10)continue;g.save();g.translate(x,y+H/2);g.rotate(Math.PI/4);g.fillStyle=on?'#ffb020':r.col||(r.all?'#cfd2da':'#9fb4ff');g.strokeStyle='#000';g.lineWidth=1;g.fillRect(-4.5,-4.5,9,9);g.strokeRect(-4.5,-4.5,9,9);g.restore();G.hits.push({t:'d',E,x,y:y+H/2})}
    g.fillStyle=txt;g.textAlign='left';g.font='11px Inter,system-ui,sans-serif';const tw=g.measureText(r.n).width;g.fillStyle='rgba(16,17,20,.75)';g.fillRect(0,y+3,tw+10,H-6);g.fillStyle=txt;g.fillText(r.n,5,y+H/2+.5)});g.restore();void acc;void line;
}

/* ---------------- changing things ---------------- */
/* makes the shown poses real curves first, runs fn on them, then everything follows */
function edit(label,fn,live){
  const ids=new Set(shown().map(s=>s.o));for(const o of ids)if(!K().info(o).cv){own(o)}/* the same keys again, now in the real curves */const r=fn();settle(ids,live);if(!live)K().commit(label);return r}
function settle(ids,live){const st=K().st;for(const o of ids){const R=K().info(o);if(!R.cv)continue;if(!live){dedupe(R.cv);tidy(o,R.cv);if(!Object.keys(R.cv).length)delete R.cv;if(R.cv)derive(o);else{R.keys=[];note(R)}}}K().applyFrame(st.frame);if(!live){K().syncTime();K().syncProps&&K().syncProps();list();numbers()}paint()}
/* two keys of a curve on one frame: the chosen one stays */
function dedupe(cv){for(const c in cv){const k=cv[c].k;k.sort((a,b)=>a[0]-b[0]);for(let i=k.length-1;i>0;i--)if(Math.abs(k[i][0]-k[i-1][0])<1e-3){k.splice(k[i].hot?i-1:i,1)}for(const e of k)delete e.hot}}
function shift(L,df,dv){for(const s of L){G.sel.delete(sid(s.s.id,s.k));s.k[0]=R4(s.k[0]+df);s.k[1]+=dv;s.k.hot=true}for(const s of L){G.sel.add(sid(s.s.id,s.k));s.s.C.k.sort((a,b)=>a[0]-b[0])}}
/* a key on the curve that does not change its shape */
function insert(s,f){const k=s.C.k;if(k.some(e=>Math.abs(e[0]-f)<1e-3))return k.find(e=>Math.abs(e[0]-f)<1e-3);const v=at(s.C,f),i=k.findIndex(e=>e[0]>f),e=[R4(f),v,0,0];if(i>0&&(k[i-1][2]|0)===0){const a=k[i-1],b=k[i],A=handles(k,i-1),B=handles(k,i),P=[[a[0],a[1]],[a[0]+A[2],a[1]+A[3]],[b[0]+B[0],b[1]+B[1]],[b[0],b[1]]];let lo=0,hi=1;for(let n=0;n<40;n++){const t=(lo+hi)/2,u=1-t,x=u*u*u*P[0][0]+3*u*u*t*P[1][0]+3*u*t*t*P[2][0]+t*t*t*P[3][0];if(x<f)lo=t;else hi=t}const t=(lo+hi)/2,m=(p,q)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],q1=m(P[0],P[1]),q2=m(P[1],P[2]),q3=m(P[2],P[3]),r1=m(q1,q2),r2=m(q2,q3);
    const free=(z,H)=>{if((z[3]|0)<2){z[3]=2;z[4]=H[0];z[5]=H[1];z[6]=H[2];z[7]=H[3]}};free(a,A);free(b,B);a[6]=q1[0]-a[0];a[7]=q1[1]-a[1];if(a[3]===2&&i-1>0)a[3]=3;b[4]=q3[0]-b[0];b[5]=q3[1]-b[1];if(b[3]===2&&i<k.length-1)b[3]=3;e[3]=2;e[4]=r1[0]-f;e[5]=r1[1]-v;e[6]=r2[0]-f;e[7]=r2[1]-v}else if(i>0)e[2]=k[i-1][2]>2?1:k[i-1][2];
  if(i<0)k.push(e);else k.splice(i,0,e);return e}
const need=()=>{const L=chosen();if(!L.length)K().toast('Choose some keys first');return L};
function setMode(m){if(!need().length)return;edit('Key shape',()=>{for(const s of chosen()){s.k[2]=m;if(m===0&&(s.k[3]|0)!==0){s.k[3]=0;s.k.length=4}}})}
function setHandle(t){if(!need().length)return;edit('Handles',()=>{for(const s of chosen()){const H=handles(s.s.C.k,s.i);s.k[2]=0;s.k[3]=t;if(t>=2){s.k[4]=H[0];s.k[5]=H[1];s.k[6]=H[2];s.k[7]=H[3]}else s.k.length=4}})}
/* shapes for the way from one key to the next: how much of the way the handles lean, and how high */
const SHAPES={'Slow start':[.42,0,0,0],'Slow stop':[0,0,.58,0],'Slow start and stop':[.42,0,.42,0],'Very slow start and stop':[.8,0,.8,0],'Quick start, long stop':[.12,.55,.7,0],'Overshoot':[.3,.6,.35,.5]};
function shape(n){if(!need().length)return;edit(n,()=>{for(const s of chosen()){const k=s.s.C.k,b=k[s.i+1];if(!b)continue;const a=s.k,d=b[0]-a[0],v=b[1]-a[1],[f1,u1,f2,u2]=SHAPES[n],A=handles(k,s.i),B=handles(k,s.i+1);a[2]=0;const st=f1===0?[d/3,v/3]:[f1*d,u1*v],en=f2===0?[-d/3,-v/3]:[-f2*d,n==='Overshoot'?u2*v:-u2*v];a[3]=s.i?3:2;a[4]=A[0];a[5]=A[1];a[6]=st[0];a[7]=st[1];b[3]=s.i+2<k.length?3:2;b[4]=en[0];b[5]=en[1];b[6]=B[2];b[7]=B[3]}})}
function copy(cut){const L=need();if(!L.length)return;const f0=Math.min(...L.map(s=>s.k[0]));G.clip=L.map(s=>({c:s.s.c,k:[s.k[0]-f0,...s.k.slice(1)]}));if(cut)remove();else K().toast(L.length+' key'+(L.length===1?'':'s')+' copied')}
function paste(){if(!G.clip||!G.clip.length)return K().toast('Copy some keys first');const o=objs().slice(-1)[0];if(!o)return;const f=K().st.frame;edit('Paste keys',()=>{const cv=own(o);G.sel.clear();for(const e of G.clip){const C=cv[e.c]||(cv[e.c]={k:[]}),k=[R4(e.k[0]+f),...e.k.slice(1)],i=C.k.findIndex(q=>Math.abs(q[0]-k[0])<1e-3);if(i>=0)C.k.splice(i,1);C.k.push(k);G.sel.add(sid(o.uuid+'|'+e.c,k));C.k.sort((a,b)=>a[0]-b[0])}})}
function remove(){const L=need();if(!L.length)return;edit('Delete keys',()=>{for(const s of chosen()){const C=s.s.C,i=C.k.indexOf(s.k);C.was=s.k[1];if(i>=0)C.k.splice(i,1)}G.sel.clear()})}
function reverse(){const L=need();if(L.length<2)return;edit('Reverse in time',()=>{const S=chosen(),a=Math.min(...S.map(s=>s.k[0])),b=Math.max(...S.map(s=>s.k[0]));G.sel.clear();for(const s of S){const k=s.k,H=handles(s.s.C.k,s.i);s.H=H}for(const s of S){const k=s.k;k[0]=R4(a+b-k[0]);if((k[3]|0)>=2){const [lf,lv,rf,rv]=s.H;k[4]=-rf;k[5]=rv;k[6]=-lf;k[7]=lv}G.sel.add(sid(s.s.id,k))}for(const s of S)s.s.C.k.sort((x,y)=>x[0]-y[0])})}
function stretch(q){const L=need();if(L.length<2)return;edit('Change speed',()=>{const S=chosen(),a=Math.min(...S.map(s=>s.k[0]));G.sel.clear();for(const s of S){s.k[0]=R4(G.snap?Math.round(a+(s.k[0]-a)*q):a+(s.k[0]-a)*q);if((s.k[3]|0)>=2){s.k[4]*=q;s.k[6]*=q}s.k.hot=true;G.sel.add(sid(s.s.id,s.k))}})}
/* keys the curve can do without */
function simplify(){edit('Clean up keys',()=>{let n=0;for(const s of shown()){const k=s.C.k;if(k.length<3)continue;let a=Infinity,b=-Infinity;for(const e of k){a=Math.min(a,e[1]);b=Math.max(b,e[1])}const tol=Math.max(1e-4,(b-a)*.012);for(let i=k.length-2;i>0;i--){if((k[i][2]|0)===2||(k[i-1][2]|0)===2)continue;const old=[];for(let j=0;j<=8;j++){const f=k[i-1][0]+(k[i+1][0]-k[i-1][0])*j/8;old.push([f,at(s.C,f)])}const e=k.splice(i,1)[0];if(old.some(([f,v])=>Math.abs(at(s.C,f)-v)>tol))k.splice(i,0,e);else n++}}G.sel.clear();K().toast(n?n+' key'+(n===1?'':'s')+' less, the same motion':'Nothing to clean up')})}
function bake(){edit('A key on every frame',()=>{for(const s of shown()){const k=s.C.k;if(k.length<2)continue;const a=Math.round(k[0][0]),b=s.C.x&&s.C.x!=='hold'?Math.max(K().st.set.frames-1,Math.round(k[k.length-1][0])):Math.round(k[k.length-1][0]),n=[];for(let f=a;f<=b&&n.length<3000;f++)n.push([f,at(s.C,f),0,0]);s.C.k.splice(0,k.length,...n);delete s.C.x}G.sel.clear()})}
function wiggle(){edit('Shake',()=>{for(const s of shown()){const k=s.C.k;const n=K().st.set.frames;let a=Infinity,b=-Infinity;for(const e of k){a=Math.min(a,e[1]);b=Math.max(b,e[1])}const amp=/^(r|b)\./.test(s.c)?4:s.c.startsWith('p.')||s.c.startsWith('rp.')?.06:Math.max(.02,(b-a)*.08),q=[];let seed=0;for(const c of s.id)seed=(seed*31+c.charCodeAt(0))>>>0;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296*2-1};for(let f=0;f<n;f+=3)q.push([f,at(s.C,f)+rnd()*amp,0,0]);s.C.k.splice(0,k.length,...q)}G.sel.clear()})}
function cmd(c,btn){
  if(c==='graph'||c==='keys'){G.view=c;keep();bar();fit();paint()}else if(c==='norm'){G.norm=!isN();keep();bar();fit();paint()}else if(c==='fit'){fit(G.sel.size>0);paint()}else if(/^m\d$/.test(c))setMode(+c[1]);
  else if(c==='ease')K().popMenu(btn,[...Object.keys(SHAPES).map(n=>[n,()=>shape(n)]),['-'],['Bounce',()=>setMode(3)],['Springy',()=>setMode(4)],['Back a little, then on',()=>setMode(5)],['-'],['Handles by themselves',()=>setHandle(0)],['Flat handles',()=>setHandle(1)],['Handles apart',()=>setHandle(3)]]);
  else if(c==='ext')K().popMenu(btn,Object.entries(EXT).map(([k,l])=>[l+(shown().length&&shown().every(s=>(s.C.x||'hold')===k)?'  ✓':''),()=>{if(!shown().length)return K().toast('Select something that moves');edit('Repeat',()=>{for(const s of shown())if(k==='hold')delete s.C.x;else s.C.x=k});if(k!=='hold')K().toast('“'+l+'” for every curve on show')}]));
  else if(c==='more')K().popMenu(btn,[['Add a key here',()=>addHere()],['Copy',()=>copy()],['Cut',()=>copy(true)],['Paste at this frame',paste],['Delete',remove],['-'],['Half as fast',()=>stretch(2)],['Twice as fast',()=>stretch(.5)],['Reverse in time',reverse],['-'],['Clean up keys',simplify],['A key on every frame',bake],['Shake a little',wiggle],['-'],[(G.snap?'✓ ':'')+'Whole frames only',()=>{G.snap=!G.snap;keep()}],[(G.all?'✓ ':'')+'Show curves that stand still',()=>{G.all=!G.all;keep();fit();paint()}]]);
}
function addHere(){const L=shown();if(!L.length)return K().toast('Select something that moves');const f=K().st.frame;edit('Add key',()=>{G.sel.clear();for(const s of shown()){insert(s,f);G.sel.add(sid(s.id,[f]))}})}

/* ---------------- pointer and keys ---------------- */
function pickAt(x,y,r){let b=null,bd=r||8;for(const h of G.hits||[]){const d=Math.max(Math.abs(h.x-x),Math.abs(h.y-y))-(h.t==='l'||h.t==='r'?1:0);if(d<=bd){bd=d;b=h}}return b}
function curveAt(x,y){let b=null,bd=7;for(const s of shown()){const d=Math.abs(Y(s,at(s.C,F(x)))-y);if(d<bd){bd=d;b=s}}return b}
function wire(){
  const c=G.cv,pos=(e)=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};let D=null;
  const scrub=(x)=>{const st=K().st,f=clamp(Math.round(F(x)),0,st.set.frames-1);if(f!==st.frame){st.frame=f;K().applyFrame(f);K().syncTime()}paint()};
  c.addEventListener('pointerdown',(e)=>{c.focus({preventScroll:true});const [x,y]=pos(e);c.setPointerCapture(e.pointerId);if(e.button===1||e.button===2||(e.button===0&&G.space)){D={t:'pan',x,y,x0:G.x0,y0:G.y0,s0:G.scroll,b:e.button,far:0};e.preventDefault();return}if(e.button)return;if(y<RULER){D={t:'time'};K().st.playing=false;scrub(x);return}
    const h=pickAt(x,y),add=e.shiftKey||e.ctrlKey||e.metaKey;if(h&&(h.t==='l'||h.t==='r')){D={t:'handle',h,x,y,moved:false,id:sid(h.s.id,h.k)};return}
    if(h){const ids=h.t==='d'?h.E.map(q=>sid(q.s.id,q.k)):[sid(h.s.id,h.k)],on=ids.every(i=>G.sel.has(i));if(add){for(const i of ids)on?G.sel.delete(i):G.sel.add(i)}else if(!on)G.sel=new Set(ids);D={t:'move',x,y,df:0,dv:0,moved:false,s:h.s||null,y0:h.s?h.k[1]:0,solo:!add&&on?ids:null};numbers();paint();return}
    if(!add)D={t:'box',x,y,base:new Set()};else D={t:'box',x,y,base:new Set(G.sel)};if(!add)G.sel.clear();G.box=[x,y,x,y];numbers();paint()});
  c.addEventListener('pointermove',(e)=>{const [x,y]=pos(e);if(!D){const h=y>RULER&&pickAt(x,y);c.style.cursor=y<RULER?'ew-resize':h?(G.view==='keys'?'ew-resize':'move'):'';return}
    if(D.t==='pan'){D.far=Math.max(D.far,Math.hypot(x-D.x,y-D.y));G.x0=D.x0-(x-D.x)/G.sx;if(G.view==='keys')G.scroll=D.s0-(y-D.y);else G.y0=D.y0+(y-D.y)/G.sy;paint();return}if(D.t==='time')return scrub(x);
    if(D.t==='box'){G.box=[D.x,D.y,x,y];const a=Math.min(D.x,x),b=Math.max(D.x,x),q=Math.min(D.y,y),d=Math.max(D.y,y);G.sel=new Set(D.base);for(const h of G.hits)if(h.x>=a&&h.x<=b&&h.y>=q&&h.y<=d){if(h.t==='k')G.sel.add(sid(h.s.id,h.k));else if(h.t==='d')for(const z of h.E)G.sel.add(sid(z.s.id,z.k))}numbers();paint();return}
    if(!D.moved){if(Math.hypot(x-D.x,y-D.y)<3)return;D.moved=true;D.ids=new Set(shown().map(s=>s.o));for(const o of D.ids)if(!K().info(o).cv)own(o);if(D.t==='move'){D.L=chosen();D.from=D.L.map(s=>[s.k[0],s.k[1]]);if(D.s)D.s=shown().find(s=>s.id===D.s.id)}else{const s=shown().find(q=>q.id===D.h.s.id);D.s=s;D.k=s&&s.C.k.find(k=>sid(s.id,k)===D.id);if(!D.k){D=null;return}const i=s.C.k.indexOf(D.k),H=handles(s.C.k,i);if((D.k[3]|0)<2){D.k[3]=2;D.k[4]=H[0];D.k[5]=H[1];D.k[6]=H[2];D.k[7]=H[3]}D.H=H}}
    if(D.t==='move'){let df=(x-D.x)/G.sx,dy=y-D.y;if(G.view==='keys')dy=0;else if(e.shiftKey){if(Math.abs(x-D.x)>Math.abs(dy))dy=0;else df=0}if(G.snap!==e.altKey)df=Math.round(df);G.sel.clear();D.L.forEach((s,i)=>{const [f,v]=D.from[i],k=nrm(s.s)[1];s.k[0]=R4(f+df);s.k[1]=v-dy/G.sy/k;s.k.hot=true;G.sel.add(sid(s.s.id,s.k))});for(const s of D.L)s.s.C.k.sort((a,b)=>a[0]-b[0]);settle(D.ids,true);numbers()}
    else{const k=D.k,f=F(x),v=V(D.s,y);if(e.altKey)k[3]=3;const side=D.h.t;if(side==='l'){k[4]=Math.min(-.01,f-k[0]);k[5]=v-k[1];if(e.shiftKey)k[5]=0;if(k[3]===2&&k[6]>0){const m=k[5]/k[4];k[7]=m*k[6]}}else{k[6]=Math.max(.01,f-k[0]);k[7]=v-k[1];if(e.shiftKey)k[7]=0;if(k[3]===2&&k[4]<0){const m=k[7]/k[6];k[5]=m*k[4]}}settle(D.ids,true)}});
  const up=(e)=>{const d=D;D=null;if(!d)return;if(d.t==='box'){G.box=null;if(Math.hypot(...((p)=>[p[0]-d.x,p[1]-d.y])(pos(e)))<4&&G.view==='graph'){const s=curveAt(d.x,d.y);if(s&&!d.base.size){for(const k of s.C.k)G.sel.add(sid(s.id,k))}}numbers();paint()}
    else if(d.t==='pan'&&d.b===2&&d.far<4)menu(e);else if((d.t==='move'||d.t==='handle')&&d.moved){settle(d.ids,false);K().commit(d.t==='move'?'Move keys':'Bend curve')}else if(d.t==='move'&&d.solo){G.sel=new Set(d.solo);numbers();paint()}};
  c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);c.addEventListener('contextmenu',(e)=>e.preventDefault());
  c.addEventListener('dblclick',(e)=>{const [x,y]=pos(e);if(y<RULER||pickAt(x,y)||G.view!=='graph')return;const s=curveAt(x,y);if(!s)return;const f=G.snap?Math.round(F(x)):F(x);edit('Add key',()=>{const q=shown().find(z=>z.id===s.id);insert(q,f);G.sel=new Set([sid(q.id,[f])])})});
  c.addEventListener('wheel',(e)=>{e.preventDefault();e.stopPropagation();const [x,y]=pos(e),u=e.deltaMode===1?33:1,dx=e.deltaX*u,dy=e.deltaY*u;if(Math.abs(dx)>Math.abs(dy)&&!e.shiftKey){G.x0+=dx/G.sx;paint();return}if(G.view==='keys'&&!e.ctrlKey&&!e.shiftKey&&G.maxS>0&&!e.altKey){G.scroll=clamp(G.scroll+dy,0,G.maxS);paint();return}const k=Math.exp(-(dy||dx)*(e.ctrlKey?.01:.0016)),f=F(x);if(!e.shiftKey){G.sx=clamp(G.sx*k,.3,400);G.x0=f-x/G.sx}if(e.shiftKey||e.ctrlKey){const h=size()[1],v=(h-y)/G.sy+G.y0;G.sy=clamp(G.sy*k,1e-5,1e6);G.y0=v-(h-y)/G.sy}paint()},{passive:false});
}
function menu(e){const p={getBoundingClientRect:()=>({left:e.clientX,right:e.clientX+160,top:e.clientY,bottom:e.clientY})};const h=pickAt(e.clientX-G.cv.getBoundingClientRect().left,e.clientY-G.cv.getBoundingClientRect().top);if(h&&h.t==='k'&&!G.sel.has(sid(h.s.id,h.k))){G.sel=new Set([sid(h.s.id,h.k)]);paint();numbers()}K().popMenu(p,[['Smooth',()=>setMode(0)],['Straight line',()=>setMode(1)],['Hold',()=>setMode(2)],['-'],['Slow start and stop',()=>shape('Slow start and stop')],['Overshoot',()=>shape('Overshoot')],['Bounce',()=>setMode(3)],['-'],['Add a key here',addHere],['Copy',()=>copy()],['Paste at this frame',paste],['Delete',remove]])}
/* the graph takes the keys while it has the focus */
function keys(e){
  if(!G||!G.cv||document.activeElement!==G.cv||!G.cv.isConnected)return false;const k=e.key.toLowerCase(),c=e.ctrlKey||e.metaKey;let used=true;
  if(c&&k==='a'){G.sel.clear();for(const s of shown())for(const q of s.C.k)G.sel.add(sid(s.id,q));numbers();paint()}else if(c&&k==='c')copy();else if(c&&k==='x')copy(true);else if(c&&k==='v')paste();else if(c)return false;
  else if(k==='delete'||k==='backspace'||k==='x')remove();else if(k==='s')setMode(0);else if(k==='l')setMode(1);else if(k==='h')setMode(2);else if(k==='f'){fit(true);paint()}else if(k==='home'){fit();paint()}else if(k==='i'||k==='k')addHere();else if(k==='escape'){if(G.sel.size){G.sel.clear();numbers();paint()}else G.cv.blur()}
  else if(k.startsWith('arrow')){const L=chosen();if(L.length&&!(e.altKey)){const f=k==='arrowleft'?-1:k==='arrowright'?1:0,v=k==='arrowup'?1:k==='arrowdown'?-1:0,big=e.shiftKey?10:1;edit('Move keys',()=>{const S=chosen();for(const s of S)s.dv=v*(/^(r|b)\./.test(s.s.c)?1:.01)*big;for(const s of S)shift([s],f*big,s.dv)})}else return false}else used=false;
  if(used){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()}return used;
}
/* the studio tells: another frame, another selection, undo */
function time(){if(G&&G.cv&&G.cv.isConnected){paint();const st=K().st;if(!st.playing)G.list.querySelectorAll('[data-c]').forEach(r=>{const [u,c]=r.dataset.c.split('|'),o=K().byUuid(u);if(!o)return;const q=peek(o)[c];if(q)r.querySelector('output').textContent=num(at(q,st.frame))})}}
function ui(){if(!G||!G.cv||!G.cv.isConnected)return;const sig=objs().map(o=>o.uuid).join();const other=sig!==G.sig;G.sig=sig;if(other){G.sel.clear();G.pick.clear()}list();if(other)fit();numbers();paint()}
function onCommit(){for(const o of K().userObjects()){const R=K().info(o);if(R.cv)merge(o)}}

const css=document.createElement('style');css.textContent=`#s3dWin .s3-dbody.cv{display:flex;min-height:0}#s3dWin .cv-list{width:190px;flex:none;overflow:auto;border-right:1px solid var(--edge,#2b2d33);padding:4px 0}#s3dWin .cv-main{flex:1;position:relative;min-width:0}#s3dWin .cv-main canvas{position:absolute;inset:0;width:100%;height:100%;outline:none;touch-action:none}#s3dWin .cv-main canvas:focus{box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc,#4f7cff) 60%,transparent)}
#s3dWin .cv-o{padding:4px 10px;font-weight:700}#s3dWin .cv-g,#s3dWin .cv-r{display:flex;align-items:center;gap:6px;padding:3px 10px 3px 6px;cursor:pointer}#s3dWin .cv-r{padding-left:28px}#s3dWin .cv-g:hover,#s3dWin .cv-r:hover{background:var(--panel2,#202127)}#s3dWin .cv-g.on,#s3dWin .cv-r.on{background:color-mix(in srgb,var(--acc,#4f7cff) 25%,transparent)}#s3dWin .cv-r i{width:9px;height:9px;border-radius:min(var(--rad,0px),2px);flex:none}#s3dWin .cv-r span,#s3dWin .cv-g span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#s3dWin .cv-r output{color:var(--dim,#9a9aa5);font-size:11px;font-variant-numeric:tabular-nums}#s3dWin .cv-r.still span{opacity:.6}#s3dWin .cv-c{background:transparent;border:0;padding:0;display:flex;cursor:pointer;color:var(--dim,#9a9aa5)}#s3dWin .cv-c svg{width:12px;height:12px}
#s3dWin .cv-t{display:flex;align-items:center;gap:6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}#s3dWin .cv-t button{display:inline-flex;align-items:center;gap:4px;background:var(--btn,#26272d);border:1px solid var(--line2,#34353c);padding:3px 7px;cursor:pointer;white-space:nowrap}#s3dWin .cv-t button:hover{background:var(--btnH,#2f3037)}#s3dWin .cv-t button.on{background:var(--acc,#4f7cff);border-color:var(--acc,#4f7cff);color:#fff}#s3dWin .cv-t svg{width:13px;height:13px}#s3dWin .cv-t input[type=number]{width:58px}`;document.head.appendChild(css);
function boot(){const k=K();if(!k){setTimeout(boot,60);return}(k.HOOK.docks=k.HOOK.docks||{}).curves={label:'Curves',icon:'spline',draw,h:300};k.HOOK.curve=pose;(k.HOOK.commit=k.HOOK.commit||[]).push(onCommit);(k.HOOK.time=k.HOOK.time||[]).push(time);(k.HOOK.ui=k.HOOK.ui||[]).push(ui);(k.HOOK.keys=k.HOOK.keys||[]).push(keys);k.HOOK.cleanCurves=clean;k.HOOK.noteCurves=(R)=>note(R);k.HOOK.extra=extra;k.HOOK.stillValue=(o,n,v)=>{const R=K().info(o),cv=R.cv;if(!cv)return;const put=(c,x)=>{if(cv[c]&&flatC(cv[c]))for(const e of cv[c].k)e[1]=x};if(n==='color'){const q=new (K().T.Color)(v);put('c.r',q.r);put('c.g',q.g);put('c.b',q.b)}else put('mat.'+n,v);note(R)};k.HOOK.dense=dense}
boot();
window.SupCurves3D={at,inside,handles,fromKeys,own,peek,derive,merge,snap,pose,extra,insert,clean,tidy,dense,groups,edit,setMode,setHandle,shape,remove,copy,paste,reverse,stretch,simplify,bake,cmd,shown,chosen,sid,fit,paint,get g(){return G}};
})();
