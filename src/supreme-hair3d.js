/* Supreme hair — hair, fur and grass on the models of the 3D Studio. A few hundred leading strands (R.hair.g: root, then the way from
   there to every further point, as the mesh was built) are combed and cut with brushes; thousands of hairs grow between them, clump,
   curl and frizz. The strands can swing (supreme-sim3d.js). The hairs are drawn as bands that always face the eye, and handed to the
   high-quality render and to files as plain triangles. Needs window.Sup3DKit and window.SupSim3D. Exposes window.SupHair3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,S3=()=>window.SupSim3D,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),KP=8,LSK='sup3dHair',R4=(v)=>Math.round(v*1e4)/1e4;
const has=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d,rand=(s)=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^(s>>>15),1|s);t=(t+Math.imul(t^(t>>>7),61|t))^t;return ((t^(t>>>14))>>>0)/4294967296};
/* lengths count in parts of the size of the thing it grows on */
const PRE={
  fur:{l:'Short fur',lay:.8,where:'all',len:.05,n:28000,root:.0044,tip:.0006,lvar:.35,clump:.25,cshape:3,curl:0,turns:0,frizz:.004,droop:.35,stray:.03,c1:'#4a3322',c2:'#b98a5c',cvar:.25,shine:.35,seg:5},
  long:{l:'Long fur',lay:.75,where:'all',len:.14,n:24000,root:.0032,tip:.0005,lvar:.35,clump:.5,cshape:3,curl:0,turns:0,frizz:.007,droop:.7,stray:.03,c1:'#5d5148',c2:'#e6ddd0',cvar:.2,shine:.35,seg:8},
  hair:{l:'Hair',lay:.9,where:'head',len:.32,n:18000,root:.0016,tip:.0005,lvar:.2,clump:.4,cshape:2.4,curl:0,turns:0,frizz:.004,droop:1.5,stray:.03,c1:'#20140d',c2:'#6d4526',cvar:.2,shine:.6,seg:12},
  curly:{l:'Curls',lay:.7,where:'head',len:.27,n:9000,root:.0024,tip:.001,lvar:.15,clump:.8,cshape:5,curl:.02,turns:4,frizz:.002,droop:1.1,stray:.03,c1:'#1b110c',c2:'#4d2d1a',cvar:.2,shine:.55,seg:28},
  spikes:{l:'Spikes',lay:.12,where:'head',len:.16,n:12000,root:.0032,tip:.0004,lvar:.1,clump:.92,cshape:2.6,curl:0,turns:0,frizz:0,droop:0,stray:.01,c1:'#2b2b30',c2:'#d9b23c',cvar:.12,shine:.55,seg:6},
  grass:{l:'Grass',where:'up',len:.05,n:16000,root:.0042,tip:.0003,lvar:.55,clump:.15,cshape:2,curl:0,turns:0,frizz:.006,droop:.55,stray:.1,c1:'#28501a',c2:'#93c24a',cvar:.4,shine:.25,seg:5},
  bristles:{l:'Bristles',where:'up',len:.09,n:6000,root:.003,tip:.0022,lvar:.02,clump:0,cshape:2,curl:0,turns:0,frizz:0,droop:0,stray:0,c1:'#d8d2c4',c2:'#f4f0e6',cvar:.08,shine:.4,seg:4}};
const WHERE={all:'Everywhere',up:'Faces that look up',head:'Top of the head',paint:'Only where I brush it on'};
const NUM={len:[.2,.0005,100],n:[12000,50,80000],root:[.003,.00002,1],tip:[.0006,0,1],lvar:[.3,0,1],clump:[.3,0,1],cshape:[3,.2,12],curl:[0,0,5],turns:[5,0,60],frizz:[.005,0,5],droop:[.5,0,4],stray:[.03,0,1],cvar:[.2,0,1],shine:[.4,0,1],seg:[8,3,32],stiff:[.45,0,1],settle:[1,0,20],seed:[1,0,1e9],size:[1,1e-4,1e5]};
function clean(h,kind){
  if(kind!=='mesh'||!h||typeof h!=='object'||!Array.isArray(h.g))return null;const o={on:+h.on?1:0,kind:has(PRE,h.kind)?h.kind:'custom',where:has(WHERE,h.where)?h.where:'all',move:+h.move?1:0,skin:+h.skin?1:0,c1:hex(h.c1,'#4a3322'),c2:hex(h.c2,'#b98a5c')};for(const k in NUM){const v=+h[k];o[k]=Number.isFinite(v)?clamp(v,NUM[k][1],NUM[k][2]):NUM[k][0]}o.n=Math.round(o.n);o.seg=Math.round(o.seg);o.seed=Math.round(o.seed);
  const m=Math.min(3000,Math.floor(h.g.length/(KP*3))),g=[];for(let i=0;i<m;i++){const s=h.g.slice(i*KP*3,(i+1)*KP*3).map(Number);if(s.every(v=>Number.isFinite(v)&&Math.abs(v)<1e6))g.push(...s)}o.g=g;return o}
const isOn=(o)=>{const R=K().info(o);return !!(R&&R.kind==='mesh'&&R.hair&&+R.hair.on)};

/* ---------------- a core of its own for the still work: roots, filling, combing ---------------- */
let Y=null;const U=(p)=>p>>>0,yput=(X,a)=>{const p=U(X.alloc(a.byteLength));if(!p)throw new Error('memory');new Uint8Array(X.memory.buffer,p,a.byteLength).set(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));return p},yf=(X,p,n)=>new Float32Array(X.memory.buffer,U(p),n);

/* ---------------- the skin ---------------- */
function frame(P,a,b,c,out,o){a*=3;b*=3;c*=3;let ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2];const vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;l=Math.hypot(ux,uy,uz)||1;ux/=l;uy/=l;uz/=l;out[o]=ux;out[o+1]=uy;out[o+2]=uz;out[o+3]=ny*uz-nz*uy;out[o+4]=nz*ux-nx*uz;out[o+5]=nx*uy-ny*ux;out[o+6]=nx;out[o+7]=ny;out[o+8]=nz}
const baseTris=(g)=>g.index?g.index.array:Uint32Array.from({length:g.attributes.position.count},(_,i)=>i);
const spot=(P,a,b,c,u,v,out,o)=>{const w=1-u-v;for(let x=0;x<3;x++)out[o+x]=P[a*3+x]*w+P[b*3+x]*u+P[c*3+x]*v};
function sizeOf(o){const P=S3().restOf(o),lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<P.length;i++){const x=i%3;if(P[i]<lo[x])lo[x]=P[i];if(P[i]>hi[x])hi[x]=P[i]}return {lo,hi,big:Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2])||1}}
/* soft directions out of the skin: half the face, half the round of the form */
function outward(g,P){const t=S3().topo(g,P),n=new Float32Array(t.np*3),I=t.F;for(let f=0;f<I.length;f+=3){const A=t.rep[I[f]]*3,B=t.rep[I[f+1]]*3,C=t.rep[I[f+2]]*3,ux=P[B]-P[A],uy=P[B+1]-P[A+1],uz=P[B+2]-P[A+2],vx=P[C]-P[A],vy=P[C+1]-P[A+1],vz=P[C+2]-P[A+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(let k=0;k<3;k++){const q=I[f+k]*3;n[q]+=x;n[q+1]+=y;n[q+2]+=z}}for(let i=0;i<t.np;i++){const l=Math.hypot(n[i*3],n[i*3+1],n[i*3+2])||1;n[i*3]/=l;n[i*3+1]/=l;n[i*3+2]/=l}return {t,n}}
/* which faces grow hair: a weight per face */
function region(o,where){
  const g=o.geometry,P=S3().restOf(o),I=baseTris(g),m=Math.floor(I.length/3),W=new Float32Array(m),S=sizeOf(o),T=K().T;let up=null;if(where==='up'){o.updateWorldMatrix(true,false);up=new T.Vector3(0,1,0).applyQuaternion(o.getWorldQuaternion(new T.Quaternion()).invert())}
  /* the head: from the bones when there are some, else the top of the form */
  let hd=null;if(where==='head'){const rig=K().skinOf(o),R=rig&&K().rigOf(rig),b=R&&R.bones.find(q=>/head/i.test(q.name));if(b){rig.updateMatrixWorld(true);o.updateMatrixWorld(true);const M=o.matrixWorld.clone().invert().multiply(rig.matrixWorld),a=new T.Vector3(...b.head).applyMatrix4(M),c=new T.Vector3(...b.tail).applyMatrix4(M);let lo=1e9,hi=-1e9,z0=1e9,z1=-1e9;const h=Math.abs(c.y-a.y)||S.big*.12;for(let i=0;i<P.length;i+=3)if(P[i+1]>a.y+h*.1&&Math.abs(P[i]-a.x)<h*1.2){lo=Math.min(lo,P[i+1]);hi=Math.max(hi,P[i+1]);z0=Math.min(z0,P[i+2]);z1=Math.max(z1,P[i+2])}hd={y0:lo,y1:hi,z0,z1,x:a.x,w:h*1.3}}else hd={y0:S.lo[1],y1:S.hi[1],z0:S.lo[2],z1:S.hi[2],x:(S.lo[0]+S.hi[0])/2,w:1e9}}
  for(let f=0;f<m;f++){const a=I[f*3]*3,b=I[f*3+1]*3,c=I[f*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz);if(!(l>0))continue;let w=l/2;
    if(up)w*=(nx*up.x+ny*up.y+nz*up.z)/l>.55?1:0;if(hd){const x=(P[a]+P[b]+P[c])/3-hd.x,y=((P[a+1]+P[b+1]+P[c+1])/3-hd.y0)/(hd.y1-hd.y0||1),z=((P[a+2]+P[b+2]+P[c+2])/3-hd.z0)/(hd.z1-hd.z0||1);/* down to the neck at the back, high above the face at the front */const line=.34+.44*Math.pow(clamp((z-.35)/.5,0,1),1.2);w*=y>line&&Math.abs(x)<hd.w?1:0}W[f]=w}
  return W;
}
/* evenly spread spots on the weighted faces; not closer than r to each other */
function scatter(o,W,want,rnd,keep){
  const g=o.geometry,P=S3().restOf(o),I=baseTris(g),m=W.length,cd=new Float64Array(m);let A=0;for(let f=0;f<m;f++){A+=W[f];cd[f]=A}if(!(A>0))return [];const r=Math.sqrt(A/want)*.78,cell=r,G=new Map(),key=(x,y,z)=>x*73856093^y*19349663^z*83492791,out=[],add=(p)=>{const k=key(Math.floor(p[0]/cell),Math.floor(p[1]/cell),Math.floor(p[2]/cell));if(!G.has(k))G.set(k,[]);G.get(k).push(p)};if(keep)for(const p of keep)add(p);
  const free=(p)=>{const X=Math.floor(p[0]/cell),Y2=Math.floor(p[1]/cell),Z=Math.floor(p[2]/cell);for(let x=X-1;x<=X+1;x++)for(let y=Y2-1;y<=Y2+1;y++)for(let z=Z-1;z<=Z+1;z++)for(const q of G.get(key(x,y,z))||[])if((q[0]-p[0])**2+(q[1]-p[1])**2+(q[2]-p[2])**2<r*r)return false;return true};
  for(let t=0;t<want*14&&out.length<want;t++){const x=rnd()*A;let lo=0,hi=m-1;while(lo<hi){const q=(lo+hi)>>1;if(cd[q]<x)lo=q+1;else hi=q}let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}const p=[0,0,0];spot(P,I[lo*3],I[lo*3+1],I[lo*3+2],u,v,p,0);if(!free(p))continue;add(p);p.f=lo;p.u=u;p.v=v;out.push(p)}return out;
}
/* new leading strands: out of the skin, then lying down the way fur and hair grow (forward is +z, up is +y); lay: 0 stands, 1 lies flat */
const WAY={all:[0,-.8,-.5],head:[0,-.2,-.8],paint:[0,-.5,-.6],up:[0,0,0]};
function strands(o,L,len,lay,where){lay=lay||0;const S=sizeOf(o),mid=[0,1,2].map(x=>(S.lo[x]+S.hi[x])/2);const g=o.geometry,P=S3().restOf(o),I=baseTris(g),{t,n}=outward(g,P),out=[];for(const p of L){const a=I[p.f*3],b=I[p.f*3+1],c=I[p.f*3+2],w=1-p.u-p.v,N=[0,0,0],F=new Float32Array(9);frame(P,a,b,c,F,0);for(let x=0;x<3;x++)N[x]=(n[t.map[a]*3+x]*w+n[t.map[b]*3+x]*p.u+n[t.map[c]*3+x]*p.v)*.7+F[6+x]*.3;const l=Math.hypot(...N)||1;for(let x=0;x<3;x++)N[x]/=l;const v=(WAY[where]||WAY.all).slice();if(where==='head')v[0]=clamp((p[0]-mid[0])/S.big*3.2,-.9,.9);const d=v[0]*N[0]+v[1]*N[1]+v[2]*N[2],q=[0,0,0];out.push(p[0],p[1],p[2]);for(let k=1;k<KP;k++){const s=lay*clamp(.25+k/(KP-1)*1.3,0,1),e=[0,0,0];let m=0;for(let x=0;x<3;x++){e[x]=N[x]*(1-s*.86)+(v[x]-N[x]*d)*s;m+=e[x]*e[x]}m=Math.sqrt(m)||1;for(let x=0;x<3;x++){q[x]+=e[x]/m*len/(KP-1);out.push(q[x])}}}return out.map(v=>Math.round(v*1e5)/1e5)}
function grow(o,kind,opt){
  const k=K(),R=k.info(o),p=PRE[kind]||PRE.fur,S=sizeOf(o),h=Object.assign({on:1,kind,move:0,skin:0,stiff:.45,settle:1,seed:Math.floor(Math.random()*1e6),size:R4(S.big)},p,opt||{});delete h.l;for(const q of ['len','root','tip','curl','frizz'])h[q]=(opt&&opt[q]!=null)?opt[q]:p[q]*S.big;if(p.turns)h.turns=p.turns;
  const rnd=rand(h.seed),W=h.where==='paint'?null:region(o,h.where),L=W?scatter(o,W,h.where==='head'?320:460,rnd):[];h.g=W?strands(o,L,h.len,h.lay,h.where):[];delete h.lay;if(W&&!L.length&&h.where!=='paint'){k.toast(h.where==='up'?'No face of this mesh looks up':'Nothing found to grow it on: choose Everywhere');return null}R.hair=clean(h,'mesh');R.hair.move=h.move?1:0;if(['all','up'].includes(h.where)&&R.mat&&!R.mat.map&&String(R.mat.color).toLowerCase()===k.DEF_MAT().color){/* plain gray skin would shine through */R.mat.color='#'+new k.T.Color(h.c1).lerp(new k.T.Color(h.c2),.3).getHexString();k.applyMat(o)}flag=true;k.commit('Hair');k.refreshUI();return R.hair}
function remove(o){const R=K().info(o);if(!R.hair)return;delete R.hair;drop(o);flag=true;S3().touch();K().commit('Remove hair');K().refreshUI()}

/* ---------------- from leading strands to hairs ---------------- */
const RT=new WeakMap(),live=new Set();let flag=true;
const hash=(a)=>{let h=2166136261;for(let i=0;i<a.length;i++)h=Math.imul(h^Math.round(a[i]*1e5),16777619);return (h>>>0)+':'+a.length};
/* everything that hangs on the skin and the settings but not on time */
function roots(o,h){
  const g=o.geometry,P=S3().restOf(o),I=baseTris(g),m=Math.floor(h.g.length/(KP*3)),r={g,n:m,I,count:g.attributes.position.count,tri:new Uint32Array(m*3),ba:new Float32Array(m*2),fr:new Float32Array(m*9),off:new Float32Array(m*KP*3),len:new Float32Array(m)};if(!m)return Object.assign(r,{kids:null});
  Y.reset();const t=S3().topo(g,P),q=new Float32Array(t.np*3);for(let i=0;i<t.np;i++)for(let x=0;x<3;x++)q[i*3+x]=P[t.rep[i]*3+x];const col=Y.col_new(t.np,t.nt,yput(Y,q),yput(Y,t.F),t.closed?1:0,0,0);if(col<0)throw new Error('memory');
  for(let i=0;i<m;i++){const s=i*KP*3,e=yf(Y,Y.place(col,h.g[s],h.g[s+1],h.g[s+2]),4),f=e[0]*3;for(let x=0;x<3;x++)r.tri[i*3+x]=t.rep[t.F[f+x]];r.ba[i*2]=e[1];r.ba[i*2+1]=e[2];frame(P,r.tri[i*3],r.tri[i*3+1],r.tri[i*3+2],r.fr,i*9);let l=0,px=0,py=0,pz=0;for(let k=1;k<KP;k++){const x=h.g[s+k*3],y=h.g[s+k*3+1],z=h.g[s+k*3+2];r.off[s+k*3]=x;r.off[s+k*3+1]=y;r.off[s+k*3+2]=z;l+=Math.hypot(x-px,y-py,z-pz);px=x;py=y;pz=z}r.len[i]=l}
  r.kids=kids(o,h,r,P,I);return r;
}
/* how far apart the leading strands stand */
function spacing(h){const g=h.g,m=Math.floor(g.length/(KP*3));if(m<2)return h.len||1;let s=0,c=0;const st=Math.max(1,Math.floor(m/60));for(let i=0;i<m;i+=st){let b=1e18;for(let j=0;j<m;j++){if(j===i)continue;const d=(g[i*KP*3]-g[j*KP*3])**2+(g[i*KP*3+1]-g[j*KP*3+1])**2+(g[i*KP*3+2]-g[j*KP*3+2])**2;if(d<b)b=d}s+=Math.sqrt(b);c++}return s/c}
function kids(o,h,r,P,I){
  const m=r.n,G=h.g,sp=r.sp=m<2?h.size*.04:spacing(h),R=sp*1.45,cell=R,grid=new Map(),key=(x,y,z)=>x*73856093^y*19349663^z*83492791;for(let i=0;i<m;i++){const s=i*KP*3,k=key(Math.floor(G[s]/cell),Math.floor(G[s+1]/cell),Math.floor(G[s+2]/cell));if(!grid.has(k))grid.set(k,[]);grid.get(k).push(i)}
  /* only faces near a strand can grow anything */
  const nt=Math.floor(I.length/3),cd=new Float64Array(nt),near=(x,y,z,rad)=>{const X=Math.floor(x/cell),Y2=Math.floor(y/cell),Z=Math.floor(z/cell),q=Math.max(1,Math.ceil(rad/cell));if(q>3)return true;for(let a=X-q;a<=X+q;a++)for(let b=Y2-q;b<=Y2+q;b++)for(let c=Z-q;c<=Z+q;c++)if(grid.has(key(a,b,c)))return true;return false};let A=0;
  for(let f=0;f<nt;f++){const a=I[f*3]*3,b=I[f*3+1]*3,c=I[f*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],ar=Math.hypot(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx)/2;if(ar>0){const cx=(P[a]+P[b]+P[c])/3,cy=(P[a+1]+P[b+1]+P[c+1])/3,cz=(P[a+2]+P[b+2]+P[c+2])/3,rad=Math.max(Math.hypot(P[a]-cx,P[a+1]-cy,P[a+2]-cz),Math.hypot(P[b]-cx,P[b+1]-cy,P[b+2]-cz),Math.hypot(P[c]-cx,P[c+1]-cy,P[c+2]-cz));if(near(cx,cy,cz,rad+R))A+=ar}cd[f]=A}
  const n=h.n,rnd=rand(h.seed^0x5bd1e995),tri=new Uint32Array(n*3),ba=new Float32Array(n*2),gi=new Int32Array(n*3),gw=new Float32Array(n*3),cut=new Float32Array(n),face=new Uint32Array(n);let c=0;if(!(A>0))return {n:0};const p=[0,0,0],F=new Float32Array(9);
  for(let t=0;t<n*5&&c<n;t++){const x=rnd()*A;let lo=0,hi=nt-1;while(lo<hi){const q=(lo+hi)>>1;if(cd[q]<x)lo=q+1;else hi=q}let u=rnd(),v=rnd();if(u+v>1){u=1-u;v=1-v}const a=I[lo*3],b=I[lo*3+1],d=I[lo*3+2];spot(P,a,b,d,u,v,p,0);const X=Math.floor(p[0]/cell),Y2=Math.floor(p[1]/cell),Z=Math.floor(p[2]/cell);let i0=-1,i1=-1,i2=-1,d0=R*R,d1=1e18,d2=1e18;
    for(let xx=X-1;xx<=X+1;xx++)for(let yy=Y2-1;yy<=Y2+1;yy++)for(let zz=Z-1;zz<=Z+1;zz++){const L=grid.get(key(xx,yy,zz));if(!L)continue;for(const i of L){const s=i*KP*3,e=(G[s]-p[0])**2+(G[s+1]-p[1])**2+(G[s+2]-p[2])**2;if(i===i0||i===i1||i===i2)continue;if(e<d0){i2=i1;d2=d1;i1=i0;d1=d0;i0=i;d0=e}else if(e<d1){i2=i1;d2=d1;i1=i;d1=e}else if(e<d2){i2=i;d2=e}}}
    if(i0<0)continue;frame(P,a,b,d,F,0);if(F[6]*r.fr[i0*9+6]+F[7]*r.fr[i0*9+7]+F[8]*r.fr[i0*9+8]<.1)continue;/* the edge of the patch thins out */if(d0>(sp*.95)**2&&rnd()<(Math.sqrt(d0)/sp-.95)/.5)continue;
    const w=(i,e)=>{if(i<0||e>=R*R*2.6)return 0;const s=i*KP*3+(KP-1)*3,s0=i0*KP*3+(KP-1)*3,l=r.len[i]*r.len[i0]||1,dt=(G[s]*G[s0]+G[s+1]*G[s0+1]+G[s+2]*G[s0+2])/l;return dt<-.15?0:1/(e+sp*sp*.02)};
    const w0=1/(d0+sp*sp*.02),w1=w(i1,d1),w2=w(i2,d2),W=w0+w1+w2;tri[c*3]=a;tri[c*3+1]=b;tri[c*3+2]=d;ba[c*2]=u;ba[c*2+1]=v;gi[c*3]=i0;gi[c*3+1]=Math.max(0,i1);gi[c*3+2]=Math.max(0,i2);gw[c*3]=w0/W;gw[c*3+1]=w1/W;gw[c*3+2]=w2/W;const z=rnd();cut[c]=1-h.lvar*z*z;face[c]=lo;c++}
  return {n:c,tri:tri.subarray(0,c*3),ba:ba.subarray(0,c*2),gi:gi.subarray(0,c*3),gw:gw.subarray(0,c*3),cut:cut.subarray(0,c)};
}
/* where the leading strands are on the skin as it is now, hanging down as far as they are soft (in the space of the mesh) */
function lead(o,h,r,surf,plain){
  const m=r.n,out=new Float32Array(m*KP*3),F=new Float32Array(9),T=K().T,D=h.droop&&!plain?new T.Vector3(0,-1,0).applyQuaternion(o.getWorldQuaternion(new T.Quaternion()).invert()):null;for(let i=0;i<m;i++){const a=r.tri[i*3],b=r.tri[i*3+1],c=r.tri[i*3+2],s=i*KP*3,R=r.fr,z=i*9;spot(surf,a,b,c,r.ba[i*2],r.ba[i*2+1],out,s);frame(surf,a,b,c,F,0);let px=0,py=0,pz=0,x0=out[s],y0=out[s+1],z0=out[s+2];
    for(let k=1;k<KP;k++){const x=r.off[s+k*3],y=r.off[s+k*3+1],q=r.off[s+k*3+2],dx=x-px,dy=y-py,dz=q-pz;px=x;py=y;pz=q;const u=dx*R[z]+dy*R[z+1]+dz*R[z+2],v=dx*R[z+3]+dy*R[z+4]+dz*R[z+5],w=dx*R[z+6]+dy*R[z+7]+dz*R[z+8];let ex=F[0]*u+F[3]*v+F[6]*w,ey=F[1]*u+F[4]*v+F[7]*w,ez=F[2]*u+F[5]*v+F[8]*w;if(D){const l=Math.hypot(ex,ey,ez),f=h.droop*k/(KP-1)*1.25;let fx=ex/l+D.x*f,fy=ey/l+D.y*f,fz=ez/l+D.z*f;const n=Math.hypot(fx,fy,fz)||1;ex=fx/n*l;ey=fy/n*l;ez=fz/n*l;if(!(l>0))ex=ey=ez=0}
      x0+=ex;y0+=ey;z0+=ez;out[s+k*3]=x0;out[s+k*3+1]=y0;out[s+k*3+2]=z0}}
  return out;
}
/* strands that hang must not run through the body */
function clear(o,h,r,surf,L){
  const X=Y;X.reset();const t=S3().topo(o.geometry,S3().restOf(o)),q=new Float32Array(t.np*3);for(let i=0;i<t.np;i++)for(let x=0;x<3;x++)q[i*3+x]=surf[t.rep[i]*3+x];if(!t.closed)return L;const col=X.col_new(t.np,t.nt,yput(X,q),yput(X,t.F),1,0,0);if(col<0)return L;const th=h.size*.004;
  for(let i=0;i<r.n;i++){const s=i*KP*3;for(let k=1;k<KP;k++){const j=s+k*3,l=Math.hypot(r.off[j]-r.off[j-3],r.off[j+1]-r.off[j-2],r.off[j+2]-r.off[j-1]);for(let it=0;it<2;it++){const e=yf(X,X.outside(col,L[j],L[j+1],L[j+2],th,h.len*1.5),4);if(!e[3])break;let dx=e[0]-L[j-3],dy=e[1]-L[j-2],dz=e[2]-L[j-1];const d=Math.hypot(dx,dy,dz)||1,mx=L[j]=L[j-3]+dx/d*l,my=L[j+1]=L[j-2]+dy/d*l,mz=L[j+2]=L[j-1]+dz/d*l;void mx,my,mz}
      /* the rest of the strand goes along */if(k<KP-1){const nx=L[j+3],ny=L[j+4],nz=L[j+5];let dx=nx-L[j],dy=ny-L[j+1],dz=nz-L[j+2];const l2=Math.hypot(r.off[j+3]-r.off[j],r.off[j+4]-r.off[j+1],r.off[j+5]-r.off[j+2]),d=Math.hypot(dx,dy,dz)||1;L[j+3]=L[j]+dx/d*l2;L[j+4]=L[j+1]+dy/d*l2;L[j+5]=L[j+2]+dz/d*l2}}}
  return L;
}
function fill(o,h,r,surf,L,S){
  const c=r.kids,X=Y;X.reset();const s=yput(X,surf instanceof Float32Array?surf:Float32Array.from(surf)),tri=yput(X,c.tri),ba=yput(X,c.ba),g=yput(X,L),gi=yput(X,c.gi),gw=yput(X,c.gw),cut=yput(X,c.cut),q=yput(X,Float32Array.from([h.clump,h.cshape,h.curl,h.turns/Math.max(h.len,1e-6),h.frizz,(4+h.turns*1.5)/Math.max(h.len,1e-6),h.root*.5,h.tip*.5,.3,h.stray])),out=U(X.alloc(c.n*S*16));if(!out)throw new Error('memory');X.fill(c.n,S,s,tri,ba,KP,g,gi,gw,cut,q,h.seed>>>0,out);return yf(X,out,c.n*S*4);
}

/* ---------------- drawing ---------------- */
const PARS=`uniform highp sampler2D hT;uniform ivec2 hD;uniform float hPix,hW;uniform vec3 hA,hB;uniform float hDark;attribute vec2 hk;attribute vec3 hc;varying vec3 hCol;vec3 hV,hN,hP;
void hairAt(){int k=int(hk.y+.5),i=gl_InstanceID;ivec2 b=ivec2((i%hD.y)*hD.x,i/hD.y);vec4 p=texelFetch(hT,b+ivec2(k,0),0);vec3 a=texelFetch(hT,b+ivec2(max(k-1,0),0),0).xyz,c=texelFetch(hT,b+ivec2(min(k+1,hD.x-1),0),0).xyz;hP=p.xyz;hV=(modelViewMatrix*vec4(hP,1.)).xyz;
 vec3 t=(modelViewMatrix*vec4(c-a,0.)).xyz;float tl=length(t);t=tl>0.?t/tl:vec3(0.,1.,0.);bool per=projectionMatrix[2][3]<-.5;vec3 v=per?normalize(-hV):vec3(0.,0.,1.),s=cross(t,v);float sl=length(s);s=sl>1e-4?s/sl:vec3(1.,0.,0.);float u=hk.y/float(hD.x-1),w=max(p.w*hW*length(modelViewMatrix[0].xyz),(per?-hV.z:1.)*hPix*(.5-.28*u));
 hN=normalize(normalize(v-t*dot(v,t))*.74+s*hk.x*.67);hV+=s*hk.x*w;hCol=mix(hA,hB,pow(u,1.15))*hc*mix(hDark,1.,smoothstep(0.,.55,u));}
`;
const PIX={value:0},WID={value:1};
/* a device that cannot keep up draws fewer, thicker hairs while you work; pictures always get all of them */
const slow={f:1,t:.02,n:0,wait:90,up:false,off:false};
function pace(dt){if(!(dt>0)||dt>1.5||slow.off)return;slow.t+=(dt-slow.t)*.25;slow.n++;if(slow.t>.1&&slow.f>.13&&slow.n>5){slow.f/=1.7;slow.n=0;slow.t=.05;if(slow.up)slow.wait=Math.min(6000,slow.wait*3);slow.up=false}else if(slow.t<.028&&slow.f<1&&slow.n>slow.wait){/* quick again: some come back; when that was too many, it waits longer the next time */slow.f=Math.min(1,slow.f*1.7001);slow.n=0;slow.up=true}}
const share=(o,g)=>{const e=RT.get(o),n=e&&e.n||0,f=K().st&&K().st.inLoop&&!slow.off?slow.f:1;g.instanceCount=Math.ceil(n*f);WID.value=f<1?Math.min(3,Math.pow(f,-.55)):1};
function inject(m,u,kind){m.onBeforeCompile=(sh)=>{Object.assign(sh.uniforms,u);let v=sh.vertexShader.replace('#include <common>','#include <common>\n'+PARS).replace('#include <begin_vertex>','hairAt();vec3 transformed=hP;').replace('#include <project_vertex>','vec4 mvPosition=vec4(hV,1.);gl_Position=projectionMatrix*mvPosition;');if(kind==='lit')v=v.replace('#include <beginnormal_vertex>','hairAt();vec3 objectNormal=vec3(0.,0.,1.);').replace('#include <defaultnormal_vertex>','vec3 transformedNormal=hN;');sh.vertexShader=v;if(kind==='lit'||kind==='flat')sh.fragmentShader='varying vec3 hCol;\n'+sh.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=hCol;')};m.customProgramCacheKey=()=>'supHair-'+kind;return m}
function mesh(o,h){
  const T=K().T,g=new T.InstancedBufferGeometry(),S=h.seg+1,hk=new Float32Array(S*4),I=[];for(let k=0;k<S;k++){hk.set([-1,k,1,k],k*4);if(k<S-1)I.push(k*2,k*2+1,k*2+2,k*2+2,k*2+1,k*2+3)}g.setAttribute('position',new T.BufferAttribute(new Float32Array(S*6),3));g.setAttribute('hk',new T.BufferAttribute(hk,2));g.setIndex(I);
  const u={hT:{value:null},hD:{value:new T.Vector2(S,1)},hPix:PIX,hW:WID,hA:{value:new T.Color()},hB:{value:new T.Color()},hDark:{value:.5}},m=new T.Mesh(g,inject(new T.MeshPhysicalMaterial({roughness:.6,shadowSide:T.DoubleSide}),u,'lit'));m.name='hair';m.userData.s3dPart=o;m.userData.hair=true;m.raycast=()=>{};m.castShadow=m.receiveShadow=true;m.frustumCulled=false;
  m.customDepthMaterial=inject(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking}),u,'depth');m.customDistanceMaterial=inject(new T.MeshDistanceMaterial(),u,'dist');const v=new T.Vector2();m.onBeforeRender=(r,sc,cam)=>{const t=r.getRenderTarget(),H=t?t.height:r.getDrawingBufferSize(v).y;PIX.value=cam.isPerspectiveCamera?2*Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1)/H:0;share(o,g)};m.onBeforeShadow=()=>{PIX.value=0;share(o,g)};
  const flat=inject(new T.MeshBasicMaterial({toneMapped:false}),u,'flat'),grey=inject(new T.MeshPhysicalMaterial({roughness:.75,color:'#9aa0a8'}),{...u,hA:{value:new T.Color(1,1,1)},hB:{value:new T.Color(1,1,1)}},'lit');grey.customProgramCacheKey=()=>'supHair-lit';m.userData.shade=(mode)=>mode==='flat'?flat:mode==='xray'||mode==='normals'||mode==='wire'?grey:grey;m.userData.s3dTris=(cam)=>tris(o,cam);m.userData.free=()=>{g.dispose();if(u.hT.value)u.hT.value.dispose();for(const x of [m.material,m.customDepthMaterial,m.customDistanceMaterial,flat,grey])x.dispose()};
  m.userData.u=u;return m;
}
function drop(o){const e=RT.get(o);RT.delete(o);live.delete(o);if(e&&e.m){if(e.m.parent)e.m.parent.remove(e.m);e.m.userData.free()}}
/* the color of the skin under every root */
function skinColors(o,r){
  const T=K().T,M=K().info(o).mat||{},c=r.kids,uv=o.geometry.attributes.uv,out=new Float32Array(c.n*3),b=new T.Color(M.color||'#ffffff');let px=null,w=0,H=0;if(M.map&&uv){const im=typeof M.map==='string'&&M.map.startsWith('paint:')?window.SupPaint3D&&SupPaint3D.picCanvas(M.map):o.material&&o.material.map&&o.material.map.image;if(im&&(im.naturalWidth||im.width)){w=Math.min(1024,im.naturalWidth||im.width);H=Math.min(1024,im.naturalHeight||im.height);const q=document.createElement('canvas');q.width=w;q.height=H;const g=q.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,w,H);try{px=g.getImageData(0,0,w,H).data}catch(e){}}else if(im)setTimeout(()=>{flag=true;const e=RT.get(o);if(e)e.kc=''},400)}
  const s=new T.Color(),wr=(v)=>v-Math.floor(v),rep=+M.rep||1;for(let i=0;i<c.n;i++){s.copy(b);if(px){const a=c.tri[i*3],d=c.tri[i*3+1],e=c.tri[i*3+2],u=c.ba[i*2],v=c.ba[i*2+1],z=1-u-v,x=uv.getX(a)*z+uv.getX(d)*u+uv.getX(e)*v,y=uv.getY(a)*z+uv.getY(d)*u+uv.getY(e)*v,p=(Math.min(H-1,Math.floor((1-wr((y-.5)*rep+.5))*H))*w+Math.min(w-1,Math.floor(wr((x-.5)*rep+.5)*w)))*4;s.r*=((px[p]/255+.055)/1.055)**2.4;s.g*=((px[p+1]/255+.055)/1.055)**2.4;s.b*=((px[p+2]/255+.055)/1.055)**2.4}out[i*3]=s.r;out[i*3+1]=s.g;out[i*3+2]=s.b}return out;
}
function colors(o,h,e){
  const T=K().T,r=e.r,n=r.kids.n,a=new Float32Array(n*3),rnd=rand(h.seed+77),sk=h.skin?skinColors(o,r):null;for(let i=0;i<n;i++){const v=1+(rnd()*2-1)*h.cvar,w=(rnd()*2-1)*h.cvar*.16;a[i*3]=v*(1+w);a[i*3+1]=v;a[i*3+2]=v*(1-w);if(sk)for(let x=0;x<3;x++)a[i*3+x]*=sk[i*3+x]}e.m.geometry.setAttribute('hc',new T.InstancedBufferAttribute(a,3));e.col=a;
}
/* the skin at this moment */
const surfOf=(o)=>{const J=o.userData.jig;return S3().soft(o)||!J?o.geometry.attributes.position.array:K().posed(o)};
const markOf=(o)=>{const J=o.userData.jig;return S3().soft(o)?'c'+(J&&J.geo.attributes.position.version):J&&J.sk&&J.geo===o.geometry?J.sk.lastSig:o.geometry.uuid+':'+(J?'':o.geometry.attributes.position.version)};
/* brings the hairs of a mesh up to date; swing: leading strands from the physics */
function update(o,force){
  const k=K(),T=k.T,h=k.info(o).hair;if(!Y||!o.geometry||!o.geometry.attributes.position)return;let e=RT.get(o);if(!e){e={ka:'',kb:'',kc:'',m:null,sim:null};RT.set(o,e);live.add(o)}
  const g=o.geometry,rest=S3().restOf(o),n=g.attributes.position.count,ka=e.ka&&!flag&&!force&&e.r&&e.r.count===n&&(e.r.g===g)?e.ka:[hash(h.g),n,g.index?g.index.count:0,hash(rest.length>30000?rest.subarray(0,30000):rest),h.n,h.seed,h.lvar,h.len,h.size].join('|');
  if(ka!==e.ka){e.ka=ka;e.r=roots(o,h);e.kb=e.kc=''}e.r.g=g;const r=e.r,S=h.seg+1;if(!r.kids||!r.kids.n){if(e.m)e.m.visible=false;return}
  if(!e.m||e.m.userData.u.hD.value.x!==S){if(e.m){if(e.m.parent)e.m.parent.remove(e.m);e.m.userData.free()}e.m=mesh(o,h);e.kb=e.kc=''}const m=e.m;if(m.parent!==o)o.add(m);m.visible=!S3().inWork(o);if(!m.visible)return;
  const cc=[h.cvar,h.skin,h.skin?JSON.stringify([(k.info(o).mat||{}).map&&String(k.info(o).mat.map).slice(0,60)+String(k.info(o).mat.map).length,(k.info(o).mat||{}).color,(k.info(o).mat||{}).rep]):0,e.ka].join();if(cc!==e.kc){e.kc=cc;colors(o,h,e)}
  const u=m.userData.u,w='#ffffff';u.hA.value.set(h.skin?w:h.c1);u.hB.value.set(h.skin?w:h.c2);m.material.roughness=clamp(.95-h.shine*.72,.05,1);m.material.envMapIntensity=k.envI();m.castShadow=o.castShadow;m.receiveShadow=o.receiveShadow;
  let turn='';if(h.droop&&!e.sim){const q=o.getWorldQuaternion(new T.Quaternion());turn=[q.x,q.y,q.z,q.w].map(v=>Math.round(v*200)).join()}const kb=[h.clump,h.cshape,h.curl,h.turns,h.frizz,h.root,h.tip,h.stray,h.droop,h.seg,turn,markOf(o),e.sim?e.sim.no:''].join('|');if(kb===e.kb&&!force)return;e.kb=kb;
  const surf=surfOf(o),L=e.sim?e.sim.L:still(o,h,r,surf);e.L=L;paint(o,h,e,surf,L);
}
/* without physics: combed, hanging, kept out of the body */
const still=(o,h,r,surf)=>{const L=lead(o,h,r,surf);return h.droop?clear(o,h,r,surf,L):L};
function paint(o,h,e,surf,L){
  const T=K().T,S=h.seg+1,n=e.r.kids.n,data=fill(o,h,e.r,surf,L,S),u=e.m.userData.u,row=Math.max(1,Math.floor(2048/S)),H=Math.ceil(n/row),W=row*S;let t=u.hT.value;if(!t||t.image.width!==W||t.image.height!==H){if(t)t.dispose();t=new T.DataTexture(new Float32Array(W*H*4),W,H,T.RGBAFormat,T.FloatType);t.minFilter=t.magFilter=T.NearestFilter;t.generateMipmaps=false;u.hT.value=t}
  t.image.data.set(data);t.needsUpdate=true;u.hD.value.set(S,row);const g=e.m.geometry;g.instanceCount=n;e.n=n;e.S=S;const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<L.length;i+=3)for(let x=0;x<3;x++){const v=L[i+x];if(v<lo[x])lo[x]=v;if(v>hi[x])hi[x]=v}g.boundingBox=new T.Box3(new T.Vector3(...lo),new T.Vector3(...hi)).expandByScalar(h.curl+h.frizz+h.root);g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere());
}
/* the hairs as triangles that face the camera (or lie flat, for files) */
function tris(o,cam,part){
  const e=RT.get(o),h=K().info(o).hair;if(!e||!e.m||!e.n)return null;const T=K().T,S=e.S,every=part?Math.max(1,Math.ceil(e.n/part)):1,n=Math.ceil(e.n/every),D=e.m.userData.u.hT.value.image.data,row=e.m.userData.u.hD.value.y,W=row*S,P=new Float32Array(n*S*6),N=new Float32Array(n*S*6),C=new Float32Array(n*S*6),I=new Uint32Array(n*(S-1)*6),a=new T.Color(h.skin?'#ffffff':h.c1),b=new T.Color(h.skin?'#ffffff':h.c2),wide=every>1?Math.min(4,every**.6):1;
  let ex=0,ey=0,ez=0;if(cam){o.updateWorldMatrix(true,false);const v=new T.Vector3().setFromMatrixPosition(cam.matrixWorld).applyMatrix4(o.matrixWorld.clone().invert());ex=v.x;ey=v.y;ez=v.z}
  for(let q=0;q<n;q++){const i=q*every,x0=(Math.floor(i/row)*W+(i%row)*S)*4;for(let s=0;s<S;s++){const p=x0+s*4,u0=x0+Math.max(0,s-1)*4,u1=x0+Math.min(S-1,s+1)*4;let tx=D[u1]-D[u0],ty=D[u1+1]-D[u0+1],tz=D[u1+2]-D[u0+2],l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;let vx=ex-D[p],vy=ey-D[p+1],vz=ez-D[p+2];if(!cam){vx=e.r?.3:1;vy=1;vz=.2}l=Math.hypot(vx,vy,vz)||1;vx/=l;vy/=l;vz/=l;let sx=ty*vz-tz*vy,sy=tz*vx-tx*vz,sz=tx*vy-ty*vx;l=Math.hypot(sx,sy,sz);if(l<1e-5){sx=1;sy=sz=0;l=1}sx/=l;sy/=l;sz/=l;const d=vx*tx+vy*ty+vz*tz;let nx=vx-tx*d,ny=vy-ty*d,nz=vz-tz*d;l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;const w=D[p+3]*wide,u=Math.pow(s/(S-1),1.15),j=(q*S+s)*6;
      for(let z=0;z<2;z++){const g=z?1:-1,o2=j+z*3;P[o2]=D[p]+sx*w*g;P[o2+1]=D[p+1]+sy*w*g;P[o2+2]=D[p+2]+sz*w*g;N[o2]=nx*.74+sx*.67*g;N[o2+1]=ny*.74+sy*.67*g;N[o2+2]=nz*.74+sz*.67*g;C[o2]=clamp((a.r+(b.r-a.r)*u)*e.col[i*3],0,1);C[o2+1]=clamp((a.g+(b.g-a.g)*u)*e.col[i*3+1],0,1);C[o2+2]=clamp((a.b+(b.b-a.b)*u)*e.col[i*3+2],0,1)}
      if(s<S-1){const z=(q*(S-1)+s)*6,v=(q*S+s)*2;I[z]=v;I[z+1]=v+1;I[z+2]=v+2;I[z+3]=v+2;I[z+4]=v+1;I[z+5]=v+3}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('color',new T.BufferAttribute(C,3));g.setIndex(new T.BufferAttribute(I,1));g.userData.mat=partMat(o);return g;
}
const partMat=(o)=>{const h=K().info(o).hair;return Object.assign(K().DEF_MAT(),{color:'#ffffff',vcol:1,rough:clamp(.95-h.shine*.72,.05,1)})};
/* the hairs as an ordinary mesh */
function toMesh(o){const k=K(),T=k.T;S3().settle();update(o,true);const g=tris(o,null,12000);if(!g)return null;const m=k.makeMesh(g,k.newRec('mesh',{mat:partMat(o)}));m.userData.s3d.prim=null;delete m.userData.s3d.prim;m.name='Hair mesh';(o.parent||k.st.root).add(m);m.position.copy(o.position);m.quaternion.copy(o.quaternion);m.scale.copy(o.scale);k.info(o).hair.on=0;drop(o);flag=true;k.applyMat(m);k.commit('Hair to mesh');k.select([m]);k.refreshUI();return m}

/* ---------------- every tick ---------------- */
let own=null;
function tick(dt){
  const k=K(),st=k&&k.st;if(list.length)pace(dt);if(!st){own=null;for(const o of [...live])drop(o);return}if(st!==own){own=st;flag=true}if(!Y){if(!waiting){waiting=true;S3().core().then(x=>{Y=x;flag=true}).catch(()=>{})}return}
  if(flag){list=k.userObjects().filter(isOn);for(const o of [...live])if(!list.includes(o))drop(o)}if(!list.length){flag=false;return}for(const o of list){if(!o.parent||!K().info(o).hair)continue;try{update(o)}catch(e){console.warn('hair',e);if(!told){told=true;k.toast('This hair needs more memory than there is')}}}flag=false;
}
let list=[],waiting=false,told=false;
/* pictures, files: everything has to be up to date now */
function settle(){if(!Y||!K().st)return;flag=true;tick(0)}

/* ---------------- swinging: the leading strands in the physics ---------------- */
const world=(o,L)=>{const e=o.matrixWorld.elements,out=new Float32Array(L.length);for(let i=0;i<L.length;i+=3){const x=L[i],y=L[i+1],z=L[i+2];out[i]=e[0]*x+e[4]*y+e[8]*z+e[12];out[i+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[i+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}return out};
const Sim={id:'hair',find:()=>K().userObjects().filter(o=>isOn(o)&&+K().info(o).hair.move&&S3().shown(o)&&K().info(o).hair.g.length&&Y),sig:(h)=>h.on?[hash(h.g),h.move,h.stiff,h.droop,h.settle,h.len,h.size].join():'',sub:()=>8,pre:(o)=>K().info(o).hair.settle,
  make(i){const o=i.o,h=K().info(o).hair;let e=RT.get(o);if(!e||!e.r||e.r.count!==o.geometry.attributes.position.count)i.r=roots(o,h);else i.r=e.r;const r=i.r,surf=K().posed(o),L=world(o,still(o,h,r,surf)),c=S3().W.cols.find(q=>q.o===o),X=S3().X,s=h.stiff,sc=o.getWorldScale(new (K().T.Vector3)()).x;i.id=X.hair_new(r.n,KP,S3().put(L),c?c.id:-1,S3().put(Float32Array.from([s,3.2-1.4*s,.55*(1-s*.8),1.1*(1-s*.6),h.size*sc*.004])));if(i.id<0)throw new Error('memory')},
  feed(i){const o=i.o,h=K().info(o).hair,L=world(o,still(o,h,i.r,K().posed(o)));S3().F32(S3().X.hair_goal(i.id),L.length).set(L)},on(i,v){S3().X.hair_on(i.id,v?1:0)},
  take(i){const T=K().T,n=i.r.n*KP*3,e=new T.Matrix4().copy(i.o.matrixWorld).invert().elements,p=S3().F32(S3().X.hair_pos(i.id),n),out=new Float32Array(n);for(let j=0;j<n;j+=3){const x=p[j],y=p[j+1],z=p[j+2];out[j]=e[0]*x+e[4]*y+e[8]*z+e[12];out[j+1]=e[1]*x+e[5]*y+e[9]*z+e[13];out[j+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}return out},
  show(i,s){let e=RT.get(i.o);if(!e){flag=true;return}e.sim={L:s,no:++simNo}},hide(i){const e=RT.get(i.o);if(e){e.sim=null}}};
let simNo=0;

const css=document.createElement('style');css.textContent='#s3dWin .hrC{display:flex;gap:6px;align-items:center}#s3dWin .hrC input[type=color]{width:42px}';document.head.appendChild(css);
window.SupHair3D={PRE,WHERE,NUM,KP,clean,isOn,grow,remove,region,scatter,strands,roots,spacing,lead,still,clear,fill,update,tris,partMat,toMesh,settle,tick,RT,sizeOf,surfOf,get Y(){return Y},touch:()=>{flag=true},drop,frame,spot,baseTris,world,rand,yput,yf,Sim,hash,slow,pace};
function boot(){
  const k=K();if(!k||!S3()){setTimeout(boot,60);return}const H=k.HOOK,push=(n,v)=>(H[n]=H[n]||[]).push(v);S3().KINDS.push(Sim);push('tick',tick);push('settle',settle);push('close',()=>{for(const o of [...live])drop(o);list=[];own=null});push('commit',()=>{flag=true});push('ui',()=>{flag=true});H.recs=Object.assign(H.recs||{},{hair:clean});
  /* passes that draw everything with one material cannot bend the bands: they get triangles for the moment */
  push('flat',(cam)=>{const L=[];for(const o of live){const e=RT.get(o);if(!e||!e.m||!e.m.visible||!S3().shown(o))continue;const g=tris(o,cam);if(!g)continue;const T=K().T,m=new T.Mesh(g,e.m.material);m.frustumCulled=false;o.add(m);e.m.visible=false;L.push([o,m,e.m])}return ()=>{for(const [o,m,h] of L){o.remove(m);m.geometry.dispose();h.visible=true}}});
}
boot();
})();
