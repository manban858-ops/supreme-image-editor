/* Supreme 3D Studio — a full scene editor (three.js).
   Objects: primitives (cube, sphere, cylinder, cone, torus, capsule, …), 3D text in any font,
   extrude / revolve from layers and vector paths, imported .glb/.gltf/.obj, lights, a camera.
   Editing: outliner, move / rotate / scale gizmos with snapping, duplicate, group, undo.
   Modeling: Edit mode (vertices & faces), extrude, delete, subdivide (smooth), flip,
   booleans (union / subtract / intersect) between meshes.
   Look: per-object materials (colour, metal, rough, glass, glow, textures from layers or files),
   lights with soft shadows, environments, ground shadow catcher, fog, exposure.
   Animation: keyframes for objects, lights and camera; play; render into the timeline.
   Output: place a render as a layer (re-editable), export .glb / .obj, save with the project.
   Exposes window.Sup3D (replaces the older single-object studio). */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const toast=(m,ms,act,show)=>{try{C().toast(m,ms,act,show)}catch(e){}try{logMsg(toastType(String(m)),m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const R4=(v)=>Math.round(v*1e4)/1e4;
const V='0.160.0',CDN='https://cdn.jsdelivr.net/npm/three@'+V;
let T=null,L$={};
async function loadThree(){
  if(T)return T;
  const ex=(p)=>import(CDN+'/examples/jsm/'+p+'/+esm');
  const [three,orbit,trans,gltf,obj,gexp,oexp,bgu]=await Promise.all([import(CDN+'/+esm'),ex('controls/OrbitControls.js'),ex('controls/TransformControls.js'),ex('loaders/GLTFLoader.js'),ex('loaders/OBJLoader.js'),ex('exporters/GLTFExporter.js'),ex('exporters/OBJExporter.js'),ex('utils/BufferGeometryUtils.js')]);
  T=three;L$={OrbitControls:orbit.OrbitControls,TransformControls:trans.TransformControls,GLTFLoader:gltf.GLTFLoader,OBJLoader:obj.OBJLoader,GLTFExporter:gexp.GLTFExporter,OBJExporter:oexp.OBJExporter,BGU:bgu};
  return T;
}

/* ================= environments ================= */
const ENVS={
  studio:{label:'Studio',top:'#3a3f46',bot:'#14161a',blobs:[['#ffffff',0.30,0.38,0.20,0.10],['#ffffff',0.66,0.34,0.16,0.08],['#cfe6ff',0.50,0.60,0.10,0.05]]},
  daylight:{label:'Daylight',top:'#8fc3ff',bot:'#6b6256',blobs:[['#fffbe8',0.62,0.22,0.06,0.06],['#ffffff',0.3,0.35,0.25,0.06]]},
  sunset:{label:'Sunset',top:'#2b1b4d',bot:'#0c0a12',blobs:[['#ff9a3c',0.50,0.55,0.10,0.09],['#ff5e62',0.30,0.42,0.22,0.10],['#ffd194',0.70,0.50,0.12,0.06]]},
  night:{label:'Night',top:'#05070f',bot:'#0a1020',blobs:[['#e8f1ff',0.72,0.22,0.06,0.06],['#8fa3c7',0.20,0.30,0.02,0.02],['#8fa3c7',0.40,0.18,0.015,0.015]]},
  city:{label:'City',top:'#0d1420',bot:'#05070c',blobs:[['#ffd97a',0.25,0.55,0.05,0.03],['#9fd8ff',0.45,0.52,0.05,0.03],['#ffd97a',0.62,0.58,0.04,0.03],['#9fd8ff',0.78,0.50,0.05,0.03]]},
  forest:{label:'Forest',top:'#0e2a16',bot:'#060d08',blobs:[['#b8e986',0.35,0.25,0.20,0.08],['#7fbf5f',0.65,0.22,0.18,0.08],['#e6f7c1',0.50,0.18,0.08,0.05]]},
  neon:{label:'Neon',top:'#12001f',bot:'#05000a',blobs:[['#ff2bd6',0.25,0.45,0.08,0.20],['#2bf3ff',0.75,0.45,0.08,0.20],['#ffffff',0.5,0.2,0.2,0.03]]},
};
function envCanvas(name){
  const p=ENVS[name]||ENVS.studio,c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');
  const gr=x.createLinearGradient(0,0,0,256);gr.addColorStop(0,p.top);gr.addColorStop(0.5,p.top);gr.addColorStop(0.52,p.bot);gr.addColorStop(1,p.bot);x.fillStyle=gr;x.fillRect(0,0,512,256);
  for(const [col,fx,fy,rw,rh] of p.blobs){x.save();x.filter='blur(6px)';x.fillStyle=col;x.beginPath();x.ellipse(fx*512,fy*256,rw*512,rh*256,0,0,7);x.fill();x.restore()}
  return c;
}

/* ================= primitives ================= */
const PRIMS={
  cube:{label:'Cube',p:{w:1,h:1,d:1,seg:1,bevel:0}},
  sphere:{label:'Sphere',p:{r:0.6,seg:48}},
  cylinder:{label:'Cylinder',p:{rt:0.5,rb:0.5,h:1.2,seg:48,open:0}},
  cone:{label:'Cone',p:{r:0.6,h:1.2,seg:48}},
  torus:{label:'Torus',p:{r:0.55,tube:0.2,seg:64}},
  knot:{label:'Torus knot',p:{r:0.45,tube:0.15,p:2,q:3}},
  plane:{label:'Plane',p:{w:2,h:2,seg:1}},
  capsule:{label:'Capsule',p:{r:0.35,h:0.8}},
  ico:{label:'Icosphere',p:{r:0.6,detail:2}},
  tetra:{label:'Pyramid',p:{r:0.7}},
  octa:{label:'Octahedron',p:{r:0.6}},
  dodeca:{label:'Dodecahedron',p:{r:0.6}},
  ring:{label:'Ring',p:{ri:0.3,ro:0.6,seg:48}},
  tube:{label:'Spring',p:{r:0.5,tube:0.08,turns:4,h:1.2}},
  stairs:{label:'Stairs',p:{steps:6,w:1.2,h:1,d:1.4}},
  arch:{label:'Arch',p:{r:0.6,t:0.2,d:0.3}},
  star:{label:'Star (3D)',p:{points:5,ro:0.7,ri:0.32,d:0.25}},
};
const PNAMES={w:'Width',h:'Height',d:'Depth',seg:'Segments',bevel:'Bevel',r:'Radius',rt:'Top radius',rb:'Bottom radius',open:'Open ends',tube:'Tube',p:'P',q:'Q',detail:'Detail',ri:'Inner radius',ro:'Outer radius',turns:'Turns',steps:'Steps',t:'Thickness',points:'Points'};
function primGeo(kind,p){
  const G=T;p=Object.assign({},(PRIMS[kind]||PRIMS.cube).p,p||{});
  const n=(v,a,b)=>Math.max(a,Math.min(b,+v||a));
  switch(kind){
    case 'sphere':return new G.SphereGeometry(p.r,n(p.seg,6,128),n(Math.round(p.seg*0.66),4,96));
    case 'cylinder':return new G.CylinderGeometry(p.rt,p.rb,p.h,n(p.seg,3,128),1,!!+p.open);
    case 'cone':return new G.ConeGeometry(p.r,p.h,n(p.seg,3,128));
    case 'torus':return new G.TorusGeometry(p.r,p.tube,24,n(p.seg,6,200));
    case 'knot':return new G.TorusKnotGeometry(p.r,p.tube,160,20,n(p.p,1,9),n(p.q,1,9));
    case 'plane':{const g=new G.PlaneGeometry(p.w,p.h,n(p.seg,1,64),n(p.seg,1,64));g.rotateX(-Math.PI/2);return g}
    case 'capsule':return new G.CapsuleGeometry(p.r,p.h,8,32);
    case 'ico':return new G.IcosahedronGeometry(p.r,n(p.detail,0,6));
    case 'tetra':return new G.TetrahedronGeometry(p.r);
    case 'octa':return new G.OctahedronGeometry(p.r);
    case 'dodeca':return new G.DodecahedronGeometry(p.r);
    case 'ring':{const g=new G.RingGeometry(p.ri,p.ro,n(p.seg,3,128));return g}
    case 'tube':{const turns=n(p.turns,1,20);class Helix extends G.Curve{getPoint(t,o=new G.Vector3()){const a=t*turns*Math.PI*2;return o.set(Math.cos(a)*p.r,(t-0.5)*p.h,Math.sin(a)*p.r)}}return new G.TubeGeometry(new Helix(),Math.round(60*turns),p.tube,12,false)}
    case 'stairs':{const k=n(p.steps,1,40),parts=[];for(let i=0;i<k;i++){const g=new G.BoxGeometry(p.w,p.h/k*(i+1),p.d/k);g.translate(0,p.h/k*(i+1)/2-p.h/2,-p.d/2+p.d/k*(i+0.5));parts.push(g)}return L$.BGU.mergeGeometries(parts)}
    case 'arch':{const sh=new G.Shape();sh.absarc(0,0,p.r+p.t,0,Math.PI,false);sh.lineTo(-p.r,0);sh.absarc(0,0,p.r,Math.PI,0,true);sh.lineTo(p.r+p.t,0);const g=new G.ExtrudeGeometry(sh,{depth:p.d,bevelEnabled:false,curveSegments:32});g.translate(0,-p.r/2,-p.d/2);return g}
    case 'star':{const k=n(p.points,3,24),sh=new G.Shape();for(let i=0;i<k*2;i++){const a=i/(k*2)*Math.PI*2+Math.PI/2,r=i%2?p.ri:p.ro;i?sh.lineTo(Math.cos(a)*r,Math.sin(a)*r):sh.moveTo(Math.cos(a)*r,Math.sin(a)*r)}const g=new G.ExtrudeGeometry(sh,{depth:p.d,bevelEnabled:true,bevelThickness:0.03,bevelSize:0.03,bevelSegments:2});g.translate(0,0,-p.d/2);return g}
    default:{
      const g=+p.bevel>0?roundedBox(p.w,p.h,p.d,+p.bevel):new G.BoxGeometry(p.w,p.h,p.d,n(p.seg,1,32),n(p.seg,1,32),n(p.seg,1,32));return g}
  }
}
function roundedBox(w,h,d,r){
  const G=T;r=Math.min(r,w/2-1e-3,h/2-1e-3);const sh=new G.Shape(),x=-w/2,y=-h/2;
  sh.moveTo(x+r,y);sh.lineTo(x+w-r,y);sh.quadraticCurveTo(x+w,y,x+w,y+r);sh.lineTo(x+w,y+h-r);sh.quadraticCurveTo(x+w,y+h,x+w-r,y+h);sh.lineTo(x+r,y+h);sh.quadraticCurveTo(x,y+h,x,y+h-r);sh.lineTo(x,y+r);sh.quadraticCurveTo(x,y,x+r,y);
  const bz=Math.min(r,d/2-1e-3);const g=new G.ExtrudeGeometry(sh,{depth:Math.max(1e-3,d-bz*2),bevelEnabled:true,bevelThickness:bz,bevelSize:bz*0.98,bevelSegments:4,curveSegments:6});g.translate(0,0,-(d-bz*2)/2);return g;
}

/* ================= tracing: picture / text → shapes ================= */
// boundary of pixels with alpha>=thr → closed loops (inside kept on the left)
function traceAlpha(cv,thr){
  const w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  const A=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&d[(y*w+x)*4+3]>=thr;
  const next=new Map(),key=(x,y)=>y*(w+1)+x;
  const add=(x1,y1,x2,y2)=>{const k=key(x1,y1);if(!next.has(k))next.set(k,[]);next.get(k).push([x2,y2])};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(!A(x,y))continue;
    if(!A(x,y-1))add(x,y,x+1,y);if(!A(x+1,y))add(x+1,y,x+1,y+1);if(!A(x,y+1))add(x+1,y+1,x,y+1);if(!A(x-1,y))add(x,y+1,x,y)}
  const loops=[];
  for(const [k0,arr] of next){while(arr.length){let [x,y]=[k0%(w+1),Math.floor(k0/(w+1))];const loop=[[x,y]];let cur=arr.pop(),guard=0;
    while(cur&&guard++<1e7){const [nx,ny]=cur;if(nx===loop[0][0]&&ny===loop[0][1])break;loop.push([nx,ny]);const a=next.get(key(nx,ny));cur=a&&a.length?a.pop():null}
    if(loop.length>3)loops.push(loop)}}
  return loops;
}
function rdpLoop(pts,eps){
  if(pts.length<4)return pts;
  const rd=(a)=>{if(a.length<3)return a;const keep=new Uint8Array(a.length);keep[0]=keep[a.length-1]=1;const st=[[0,a.length-1]];
    while(st.length){const [s,e]=st.pop();let md=0,mi=-1;const [ax,ay]=a[s],[bx,by]=a[e],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1;for(let i=s+1;i<e;i++){const dd=Math.abs((a[i][0]-ax)*dy-(a[i][1]-ay)*dx)/L;if(dd>md){md=dd;mi=i}}if(md>eps&&mi>0){keep[mi]=1;st.push([s,mi],[mi,e])}}
    return a.filter((_,i)=>keep[i])};
  const half=Math.floor(pts.length/2);const a=rd(pts.slice(0,half+1)),b=rd(pts.slice(half).concat([pts[0]]));
  return a.slice(0,-1).concat(b.slice(0,-1));
}
const area=(p)=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
function inPoly(pt,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if(((yi>pt[1])!==(yj>pt[1]))&&(pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi))c=!c}return c}
// loops in pixels → THREE.Shapes (y flipped), scaled so the larger side = size
function loopsToShapes(loops,cw,ch,size){
  const G=T,sc=size/Math.max(cw,ch),cx=cw/2,cy=ch/2;
  const polys=loops.map(l=>rdpLoop(l,0.75)).filter(p=>p.length>=3&&Math.abs(area(p))>4);
  const outers=[],holes=[];for(const p of polys)(area(p)>0?outers:holes).push(p);
  const sh=outers.map(o=>({o,s:new G.Shape(o.map(([x,y])=>new G.Vector2((x-cx)*sc,(cy-y)*sc)).reverse())}));
  for(const h of holes){let best=null,ba=Infinity;for(const o of sh){if(inPoly(h[0],o.o)){const a=Math.abs(area(o.o));if(a<ba){ba=a;best=o}}}
    if(best)best.s.holes.push(new G.Path(h.map(([x,y])=>new G.Vector2((x-cx)*sc,(cy-y)*sc)).reverse()))}
  return sh.map(o=>o.s);
}
function extrudeShapes(shapes,depth,bevel,curveSeg){
  const G=T;if(!shapes.length)return null;
  const g=new G.ExtrudeGeometry(shapes,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel*0.8,bevelSegments:3,curveSegments:curveSeg||8});
  g.computeBoundingBox();const b=g.boundingBox;g.translate(-(b.min.x+b.max.x)/2,-(b.min.y+b.max.y)/2,-(b.min.z+b.max.z)/2);
  // planar UVs on the front so a texture shows the picture
  const pos=g.attributes.position,uv=g.attributes.uv,sx=b.max.x-b.min.x||1,sy=b.max.y-b.min.y||1;
  for(let i=0;i<pos.count;i++)uv.setXY(i,(pos.getX(i)+sx/2)/sx,(pos.getY(i)+sy/2)/sy);
  return g;
}
function textCanvas(text,font,weight,italic){
  const lines=String(text||'Text').split('\n'),px=160;
  const c=document.createElement('canvas'),x=c.getContext('2d');const f=`${italic?'italic ':''}${weight||700} ${px}px ${font||'Inter, Arial, sans-serif'}`;
  x.font=f;const w=Math.ceil(Math.max(...lines.map(l=>x.measureText(l).width)))+40,h=Math.ceil(lines.length*px*1.2)+40;
  c.width=Math.min(4096,w);c.height=Math.min(4096,h);x.font=f;x.fillStyle='#000';x.textBaseline='top';lines.forEach((l,i)=>x.fillText(l,20,20+i*px*1.2));return c;
}
function textGeo(p){
  const cv=textCanvas(p.text,p.font,p.weight,+p.italic);
  const shapes=loopsToShapes(traceAlpha(cv,110),cv.width,cv.height,Math.max(0.2,+p.size||2));
  return extrudeShapes(shapes,+p.depth||0.3,+p.bevel||0,4)||new T.BoxGeometry(1,0.2,0.2);
}
function layerGeo(layerCanvas,p){
  // trim and downscale for tracing
  const src=layerCanvas,max=600,k=Math.min(1,max/Math.max(src.width,src.height));
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(src.width*k));c.height=Math.max(1,Math.round(src.height*k));c.getContext('2d').drawImage(src,0,0,c.width,c.height);
  const shapes=loopsToShapes(traceAlpha(c,64),c.width,c.height,Math.max(0.2,+p.size||2));
  return extrudeShapes(shapes,+p.depth||0.2,+p.bevel||0,4);
}
// vector path (Supreme pen paths) → THREE.Path points
function vecPathPts(P,steps){
  const pts=[],p=P.pts,n=p.length,seg=(a,b)=>{for(let k=0;k<steps;k++){const t=k/steps,u=1-t;pts.push([u*u*u*a.x+3*u*u*t*a.ox+3*u*t*t*b.ix+t*t*t*b.x,u*u*u*a.y+3*u*u*t*a.oy+3*u*t*t*b.iy+t*t*t*b.y])}};
  for(let i=1;i<n;i++)seg(p[i-1],p[i]);if(P.closed&&n>2)seg(p[n-1],p[0]);else if(n)pts.push([p[n-1].x,p[n-1].y]);return pts;
}

/* ================= CSG (BSP; after csg.js by Evan Wallace) ================= */
const EPS=1e-5;
class Vtx{constructor(p,n,uv){this.p=p;this.n=n;this.uv=uv}clone(){return new Vtx(this.p.slice(),this.n.slice(),this.uv.slice())}flip(){this.n=this.n.map(v=>-v)}lerp(o,t){const L=(a,b)=>a.map((v,i)=>v+(b[i]-v)*t);return new Vtx(L(this.p,o.p),L(this.n,o.n),L(this.uv,o.uv))}}
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=(a)=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)};
class Plane{constructor(n,w){this.n=n;this.w=w}static from(a,b,c){const n=unit(cross(sub(b,a),sub(c,a)));return new Plane(n,dot(n,a))}clone(){return new Plane(this.n.slice(),this.w)}flip(){this.n=this.n.map(v=>-v);this.w=-this.w}
  split(poly,cf,cb,f,b){const types=[];let pt=0;for(const v of poly.v){const t=dot(this.n,v.p)-this.w,ty=t<-EPS?2:t>EPS?1:0;pt|=ty;types.push(ty)}
    if(pt===0)(dot(this.n,poly.plane.n)>0?cf:cb).push(poly);else if(pt===1)f.push(poly);else if(pt===2)b.push(poly);
    else{const fv=[],bv=[];for(let i=0;i<poly.v.length;i++){const j=(i+1)%poly.v.length,ti=types[i],tj=types[j],vi=poly.v[i],vj=poly.v[j];if(ti!==2)fv.push(vi);if(ti!==1)bv.push(ti!==2?vi.clone():vi);
      if((ti|tj)===3){const t=(this.w-dot(this.n,vi.p))/dot(this.n,sub(vj.p,vi.p)),v=vi.lerp(vj,t);fv.push(v);bv.push(v.clone())}}
      if(fv.length>=3)f.push(new Poly(fv));if(bv.length>=3)b.push(new Poly(bv))}}}
class Poly{constructor(v){this.v=v;this.plane=Plane.from(v[0].p,v[1].p,v[2].p)}clone(){const p=new Poly(this.v.map(x=>x.clone()));return p}flip(){this.v.reverse().forEach(x=>x.flip());this.plane.flip()}}
class Node{constructor(polys){this.plane=null;this.front=null;this.back=null;this.polys=[];if(polys)this.build(polys)}
  invert(){for(const p of this.polys)p.flip();if(this.plane)this.plane.flip();if(this.front)this.front.invert();if(this.back)this.back.invert();const t=this.front;this.front=this.back;this.back=t}
  clip(polys){if(!this.plane)return polys.slice();let f=[],b=[];for(const p of polys)this.plane.split(p,f,b,f,b);if(this.front)f=this.front.clip(f);b=this.back?this.back.clip(b):[];return f.concat(b)}
  clipTo(bsp){this.polys=bsp.clip(this.polys);if(this.front)this.front.clipTo(bsp);if(this.back)this.back.clipTo(bsp)}
  all(){let p=this.polys.slice();if(this.front)p=p.concat(this.front.all());if(this.back)p=p.concat(this.back.all());return p}
  build(polys){if(!polys.length)return;if(!this.plane)this.plane=polys[0].plane.clone();const f=[],b=[];for(const p of polys)this.plane.split(p,this.polys,this.polys,f,b);
    if(f.length){if(!this.front)this.front=new Node();this.front.build(f)}if(b.length){if(!this.back)this.back=new Node();this.back.build(b)}}}
function meshToPolys(mesh){
  mesh.updateMatrixWorld(true);let g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();g.applyMatrix4(mesh.matrixWorld);if(!g.attributes.normal)g.computeVertexNormals();
  const P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,out=[];
  for(let i=0;i<P.count;i+=3){const vs=[0,1,2].map(k=>new Vtx([P.getX(i+k),P.getY(i+k),P.getZ(i+k)],[N.getX(i+k),N.getY(i+k),N.getZ(i+k)],U?[U.getX(i+k),U.getY(i+k)]:[0,0]));
    const a=vs[0].p,b=vs[1].p,c=vs[2].p;if(Math.hypot(...cross(sub(b,a),sub(c,a)))<1e-12)continue;out.push(new Poly(vs))}
  return out;
}
function csg(op,A,B){
  const a=new Node(meshToPolys(A).map(p=>p.clone())),b=new Node(meshToPolys(B).map(p=>p.clone()));
  if(op==='union'){a.clipTo(b);b.clipTo(a);b.invert();b.clipTo(a);b.invert();a.build(b.all())}
  else if(op==='subtract'){a.invert();a.clipTo(b);b.clipTo(a);b.invert();b.clipTo(a);b.invert();a.build(b.all());a.invert()}
  else{a.invert();b.clipTo(a);b.invert();a.clipTo(b);b.clipTo(a);a.build(b.all());a.invert()}
  const polys=a.all(),pos=[],nor=[],uv=[];
  for(const p of polys)for(let i=2;i<p.v.length;i++)for(const v of [p.v[0],p.v[i-1],p.v[i]]){pos.push(...v.p);nor.push(...v.n);uv.push(...v.uv)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  return g; // in world space
}

/* ================= mesh editing helpers ================= */
function toIndexed(g){
  let h=g.clone();if(h.attributes.normal)h.deleteAttribute('normal');
  for(const k of Object.keys(h.attributes))if(k!=='position'&&k!=='uv')h.deleteAttribute(k);
  if(!h.attributes.uv)h.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(h.attributes.position.count*2),2));
  if(h.index)h=h.toNonIndexed();h=L$.BGU.mergeVertices(h,1e-4);h.computeVertexNormals();return h;
}
// Loop subdivision (smooth)
function subdivide(g0,crease){
  const g=crease?g0:toIndexed(g0),P=g.attributes.position,I=g.index.array,U=g.attributes.uv,n=P.count;
  const pos=[];for(let i=0;i<n;i++)pos.push([P.getX(i),P.getY(i),P.getZ(i)]);const uvs=[];for(let i=0;i<n;i++)uvs.push(U?[U.getX(i),U.getY(i)]:[0,0]);
  const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a,edges=new Map(),nb=Array.from({length:n},()=>new Set());
  for(let f=0;f<I.length;f+=3){const t=[I[f],I[f+1],I[f+2]];for(let k=0;k<3;k++){const a=t[k],b=t[(k+1)%3],c=t[(k+2)%3],K=ek(a,b);if(!edges.has(K))edges.set(K,{a,b,opp:[]});edges.get(K).opp.push(c);nb[a].add(b);nb[b].add(a)}}
  // sharp edges (crease) behave like borders so hard corners stay hard
  const tn=[];for(let f=0;f<I.length;f+=3){const a=pos[I[f]],b=pos[I[f+1]],c=pos[I[f+2]];tn.push(unit(cross(sub(b,a),sub(c,a))))}
  if(crease){const lim=Math.cos(crease*Math.PI/180),fa=new Map();for(let f=0;f<I.length;f+=3)for(let k=0;k<3;k++){const K=ek(I[f+k],I[f+(k+1)%3]);if(!fa.has(K))fa.set(K,[]);fa.get(K).push(f/3)}
    for(const [K,e] of edges){const fs=fa.get(K)||[];if(fs.length===2&&dot(tn[fs[0]],tn[fs[1]])<lim)e.sharp=true}}
  const isB=(e)=>e.opp.length<2||e.sharp;
  const bnd=new Set();for(const e of edges.values())if(isB(e)){bnd.add(e.a);bnd.add(e.b)}
  const np=pos.map((p,i)=>{if(bnd.has(i)){const ns=[...nb[i]].filter(j=>isB(edges.get(ek(i,j))));if(ns.length===2)return p.map((v,k)=>0.75*v+0.125*(pos[ns[0]][k]+pos[ns[1]][k]));if(ns.length>2)return p.slice()}
    const k=nb[i].size,beta=k>3?3/(8*k):3/16,s=[0,0,0];for(const j of nb[i])for(let c=0;c<3;c++)s[c]+=pos[j][c];return p.map((v,c)=>v*(1-k*beta)+beta*s[c])});
  const nuv=uvs.map(u=>u.slice());
  const mid=new Map();
  for(const [K,e] of edges){const {a,b,opp}=e;let p;if(opp.length===2&&!e.sharp)p=pos[a].map((v,c)=>0.375*(v+pos[b][c])+0.125*(pos[opp[0]][c]+pos[opp[1]][c]));else p=pos[a].map((v,c)=>(v+pos[b][c])/2);
    np.push(p);nuv.push([(uvs[a][0]+uvs[b][0])/2,(uvs[a][1]+uvs[b][1])/2]);mid.set(K,np.length-1)}
  const idx=[];for(let f=0;f<I.length;f+=3){const [a,b,c]=[I[f],I[f+1],I[f+2]],ab=mid.get(ek(a,b)),bc=mid.get(ek(b,c)),ca=mid.get(ek(c,a));idx.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)}
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(np.flat(),3));out.setAttribute('uv',new T.Float32BufferAttribute(nuv.flat(),2));out.setIndex(idx);out.computeVertexNormals();return out;
}
// extrude the faces whose corners are all selected; returns new geometry and the new selection
function extrudeSel(g,sel,dist){
  const P=g.attributes.position,I=Array.from(g.index.array),U=g.attributes.uv;
  const faces=[];for(let f=0;f<I.length;f+=3)if(sel.has(I[f])&&sel.has(I[f+1])&&sel.has(I[f+2]))faces.push(f);
  if(!faces.length)return null;
  const pos=[],uvs=[];for(let i=0;i<P.count;i++){pos.push([P.getX(i),P.getY(i),P.getZ(i)]);uvs.push(U?[U.getX(i),U.getY(i)]:[0,0])}
  // average normal of the region
  let nrm=[0,0,0];for(const f of faces){const a=pos[I[f]],b=pos[I[f+1]],c=pos[I[f+2]],n=cross(sub(b,a),sub(c,a));nrm=nrm.map((v,k)=>v+n[k])}nrm=unit(nrm);
  const used=new Set();for(const f of faces)for(let k=0;k<3;k++)used.add(I[f+k]);
  const map=new Map();for(const v of used){pos.push(pos[v].map((x,k)=>x+nrm[k]*dist));uvs.push(uvs[v].slice());map.set(v,pos.length-1)}
  const ecount=new Map(),ek=(a,b)=>a+'_'+b;
  for(const f of faces)for(let k=0;k<3;k++){const a=I[f+k],b=I[f+(k+1)%3];const r=ek(b,a);if(ecount.has(r))ecount.delete(r);else ecount.set(ek(a,b),[a,b])}
  for(const f of faces)for(let k=0;k<3;k++)I[f+k]=map.get(I[f+k]);
  for(const [a,b] of ecount.values()){const a2=map.get(a),b2=map.get(b);I.push(a,b,b2,a,b2,a2)}
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos.flat(),3));out.setAttribute('uv',new T.Float32BufferAttribute(uvs.flat(),2));out.setIndex(I);out.computeVertexNormals();
  return {g:out,sel:new Set(map.values())};
}
function deleteSel(g,sel){
  const I=g.index.array,keep=[];for(let f=0;f<I.length;f+=3)if(!(sel.has(I[f])||sel.has(I[f+1])||sel.has(I[f+2])))keep.push(I[f],I[f+1],I[f+2]);
  const out=g.clone();out.setIndex(keep);out.computeVertexNormals();return out;
}


/* ================= non-destructive modifiers (evaluated on top of the editable mesh) ================= */
const MOD3={
  bevel:{name:'Bevel',p:{width:['Width',0.005,0.5,0.005,0.06],segments:['Segments',1,8,1,3],angle:['Sharp angle°',5,90,1,30]}},
  subsurf:{name:'Subdivision surface',p:{levels:['Levels',1,3,1,1]}},
  mirror:{name:'Mirror',p:{x:['check',true],y:['check',false],z:['check',false]}},
  array:{name:'Array',p:{count:['Count',2,30,1,3],ox:['Offset X',-3,3,0.05,1.1],oy:['Offset Y',-3,3,0.05,0],oz:['Offset Z',-3,3,0.05,0]}},
};
const mclean=(t,p)=>{const d=mdef(t);if(!p||typeof p!=='object')return d;for(const k of Object.keys(MOD3[t].p)){if(!(k in p))continue;const s=MOD3[t].p[k];if(s[0]==='check')d[k]=!!p[k];else{const n=+p[k];if(Number.isFinite(n))d[k]=Math.max(s[1],Math.min(s[2],n))}}return d};
const mdef=(t)=>{const d={};for(const k in MOD3[t].p){const s=MOD3[t].p[k];d[k]=s[0]==='check'?s[1]:s[4]}return d};
function soup(g){const h=g.index?g.toNonIndexed():g.clone();for(const k of Object.keys(h.attributes))if(k!=='position'&&k!=='uv')h.deleteAttribute(k);if(!h.attributes.uv)h.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(h.attributes.position.count*2),2));return h}
function mergeSoups(list){const g=new T.BufferGeometry();for(const [k,s] of [['position',3],['uv',2]]){let n=0;for(const h of list)n+=h.attributes[k].array.length;const a=new Float32Array(n);n=0;for(const h of list){a.set(h.attributes[k].array,n);n+=h.attributes[k].array.length}g.setAttribute(k,new T.BufferAttribute(a,s))}return g}
function mirrorSoup(h,axis){const m=h.clone(),P=m.attributes.position,U=m.attributes.uv,k=axis==='x'?0:axis==='y'?1:2;for(let i=0;i<P.count;i++)P.setComponent(i,k,-P.getComponent(i,k));
  for(let i=0;i<P.count;i+=3){for(let c=0;c<3;c++){const t=P.getComponent(i+1,c);P.setComponent(i+1,c,P.getComponent(i+2,c));P.setComponent(i+2,c,t)}for(let c=0;c<2;c++){const t=U.getComponent(i+1,c);U.setComponent(i+1,c,U.getComponent(i+2,c));U.setComponent(i+2,c,t)}}return m}
// bevel every sharp edge: shrink each flat-ish island, bridge sharp edges with rounded strips, cap corners
function bevelGeo(g0,w,segs,ang){
  const h=soup(g0),P=h.attributes.position,U=h.attributes.uv,nt=P.count/3;
  const vid=new Int32Array(P.count),pts=[],key=new Map();
  for(let i=0;i<P.count;i++){const x=P.getX(i),y=P.getY(i),z=P.getZ(i),k=x.toFixed(4)+','+y.toFixed(4)+','+z.toFixed(4);let v=key.get(k);if(v==null){v=pts.length;key.set(k,v);pts.push([x,y,z])}vid[i]=v}
  const tn=[];for(let t=0;t<nt;t++){const a=pts[vid[t*3]],b=pts[vid[t*3+1]],c=pts[vid[t*3+2]];tn.push(unit(cross(sub(b,a),sub(c,a))))}
  const edges=new Map(),ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
  for(let t=0;t<nt;t++)for(let k=0;k<3;k++){const a=vid[t*3+k],b=vid[t*3+(k+1)%3];if(a===b)continue;const K=ek(a,b);let e=edges.get(K);if(!e){e={a:Math.min(a,b),b:Math.max(a,b),tris:[]};edges.set(K,e)}e.tris.push(t)}
  const lim=Math.cos(ang*Math.PI/180);
  // islands: triangles joined across smooth edges
  const par=new Int32Array(nt).map((_,i)=>i),find=(x)=>{while(par[x]!==x){par[x]=par[par[x]];x=par[x]}return x};
  const sharp=[];for(const e of edges.values()){if(e.tris.length!==2)continue;const [t1,t2]=e.tris;if(dot(tn[t1],tn[t2])<lim){e.sharp=true;sharp.push(e)}else{const a=find(t1),b=find(t2);if(a!==b)par[a]=b}}
  if(!sharp.length)return g0;
  const isl=new Int32Array(nt);for(let t=0;t<nt;t++)isl[t]=find(t);
  // shortest sharp edge at each vertex limits the width
  const vlim=new Float32Array(pts.length).fill(Infinity);for(const e of sharp){const l=Math.hypot(...sub(pts[e.a],pts[e.b]));vlim[e.a]=Math.min(vlim[e.a],l);vlim[e.b]=Math.min(vlim[e.b],l)}
  // inward directions per (island, vertex) from the sharp edges that border that island
  const dirs=new Map(),ik=(I,v)=>I+':'+v;
  for(const e of sharp)for(const t of e.tris){const I=isl[t],n=tn[t],ed=unit(sub(pts[e.b],pts[e.a]));let d=unit(cross(n,ed));
    const third=[0,1,2].map(k=>vid[t*3+k]).find(v=>v!==e.a&&v!==e.b);if(third!=null&&dot(d,sub(pts[third],pts[e.a]))<0)d=d.map(x=>-x);
    for(const v of [e.a,e.b]){const K=ik(I,v);if(!dirs.has(K))dirs.set(K,[]);const L=dirs.get(K);if(!L.some(q=>dot(q,d)>0.999))L.push(d)}}
  const inst=new Map();const instPos=(I,v)=>{const K=ik(I,v);if(inst.has(K))return inst.get(K);const L=dirs.get(K),p=pts[v];let q=p;
    if(L&&L.length){const ww=Math.min(w,vlim[v]*0.45);let s=[0,0,0];for(const d of L)s=s.map((x,i)=>x+d[i]);if(L.length===2){const k=ww/(1+dot(L[0],L[1]));q=p.map((x,i)=>x+s[i]*k)}else{const l=Math.hypot(...s)||1;q=p.map((x,i)=>x+s[i]/l*ww)}}
    inst.set(K,q);return q};
  const out=[],uvs=[],push=(a,b,c,ua,ub,uc,want)=>{const n=cross(sub(b,a),sub(c,a));if(Math.hypot(...n)<1e-12)return;if(want&&dot(n,want)<0){[b,c]=[c,b];[ub,uc]=[uc,ub]}out.push(...a,...b,...c);uvs.push(...ua,...ub,...uc)};
  const uvAt=(i)=>[U.getX(i),U.getY(i)];
  for(let t=0;t<nt;t++){const I=isl[t],c=[0,1,2].map(k=>instPos(I,vid[t*3+k]));push(c[0],c[1],c[2],uvAt(t*3),uvAt(t*3+1),uvAt(t*3+2),null)}
  // islands meeting at each vertex, and the centre of the rounded surface there
  const isAt=new Map();for(const e of sharp)for(const t of e.tris)for(const v of [e.a,e.b]){if(!isAt.has(v))isAt.set(v,new Set());isAt.get(v).add(isl[t])}
  const ctr=new Map();const centre=(v)=>{if(ctr.has(v))return ctr.get(v);const I=[...(isAt.get(v)||[])],k=I.length;let c=pts[v].slice();
    if(k>=2){let s0=[0,0,0];for(const i of I){const q=instPos(i,v);s0=s0.map((x,j)=>x+q[j]-pts[v][j])}c=pts[v].map((x,j)=>x+s0[j]/(k-1))}ctr.set(v,c);return c};
  const arc=(C,p1,p2,t)=>{const r1=Math.hypot(...sub(p1,C)),r2=Math.hypot(...sub(p2,C)),q=p1.map((x,i)=>x+(p2[i]-x)*t),d=unit(sub(q,C)),r=r1+(r2-r1)*t;return C.map((x,i)=>x+d[i]*r)};
  const rows=new Map();
  const profile=(v,I1,I2)=>{const p1=instPos(I1,v),p2=instPos(I2,v),C=centre(v),r=[];for(let k=0;k<=segs;k++)r.push(segs===1?(k===0?p1:p2):arc(C,p1,p2,k/segs));return r};
  for(const e of sharp){const [t1,t2]=e.tris,I1=isl[t1],I2=isl[t2];if(I1===I2)continue;const ra=profile(e.a,I1,I2),rb=profile(e.b,I1,I2),want=unit(tn[t1].map((x,i)=>x+tn[t2][i])),u0=uvAt(t1*3);
    for(let k=0;k<segs;k++){push(ra[k],rb[k],rb[k+1],u0,u0,u0,want);push(ra[k],rb[k+1],ra[k+1],u0,u0,u0,want)}
    for(const [v,r] of [[e.a,ra],[e.b,rb]]){if(!rows.has(v))rows.set(v,[]);rows.get(v).push(r)}}
  // corners where three or more islands meet: a curved patch on the sphere around the corner's centre
  for(const [v,list] of rows){const I=[...(isAt.get(v)||[])];if(I.length<3)continue;
    const C=centre(v),inst=I.map(i=>instPos(i,v));let nv=[0,0,0];for(const q of inst)nv=nv.map((x,i)=>x+pts[v][i]-q[i]);nv=unit(nv);const u0=[0,0];
    if(I.length===3){const [A,B,Cc]=inst,n=segs,rA=Math.hypot(...sub(A,C)),rB=Math.hypot(...sub(B,C)),rC=Math.hypot(...sub(Cc,C));
      const P=(i,j)=>{const k=n-i-j,q=A.map((x,m)=>(x*i+B[m]*j+Cc[m]*k)/n);if(n===1)return q;const d=unit(sub(q,C)),r=(rA*i+rB*j+rC*k)/n;return C.map((x,m)=>x+d[m]*r)};
      for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){push(P(i,j),P(i+1,j),P(i,j+1),u0,u0,u0,nv);if(i+j<n-1)push(P(i+1,j),P(i+1,j+1),P(i,j+1),u0,u0,u0,nv)}}
    else{const ring=[];for(const r of list)for(const p of r)if(!ring.some(q=>Math.hypot(...sub(p,q))<1e-6))ring.push(p);if(ring.length<3)continue;
      const ax=unit(Math.abs(nv[0])<0.9?cross(nv,[1,0,0]):cross(nv,[0,1,0])),ay=cross(nv,ax),avg=ring.reduce((s0,p)=>s0.map((x,i)=>x+p[i]/ring.length),[0,0,0]);
      ring.sort((p,q)=>{const a2=sub(p,avg),b2=sub(q,avg);return Math.atan2(dot(a2,ay),dot(a2,ax))-Math.atan2(dot(b2,ay),dot(b2,ax))});
      const r0=ring.reduce((s0,p)=>s0+Math.hypot(...sub(p,C)),0)/ring.length,c=segs===1?avg:C.map((x,i)=>x+unit(sub(avg,C))[i]*r0);
      for(let k=0;k<ring.length;k++)push(c,ring[k],ring[(k+1)%ring.length],u0,u0,u0,nv)}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(out,3));g.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));return g;
}
function projectUV(g,mode){
  const h=soup(g);h.computeBoundingBox();const b=h.boundingBox,sz=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),S=Math.max(sz.x,sz.y,sz.z)||1,P=h.attributes.position,U=h.attributes.uv;
  for(let i=0;i<P.count;i+=3){const a=[P.getX(i),P.getY(i),P.getZ(i)],bb=[P.getX(i+1),P.getY(i+1),P.getZ(i+1)],cc=[P.getX(i+2),P.getY(i+2),P.getZ(i+2)],n=cross(sub(bb,a),sub(cc,a)),ax=Math.abs(n[0])>=Math.abs(n[1])&&Math.abs(n[0])>=Math.abs(n[2])?0:Math.abs(n[1])>=Math.abs(n[2])?1:2;
    let seamU=null;
    for(let k=0;k<3;k++){const x=P.getX(i+k)-c.x,y=P.getY(i+k)-c.y,z=P.getZ(i+k)-c.z;let u,v;
      if(mode==='box'){const sg=Math.sign(n[ax])||1;if(ax===0){u=-z*sg;v=y}else if(ax===1){u=x;v=-z*sg}else{u=x*sg;v=y}u=u/S+0.5;v=v/S+0.5}
      else if(mode==='planar'){u=x/S+0.5;v=y/S+0.5}
      else if(mode==='cyl'){u=Math.atan2(x,z)/(2*Math.PI)+0.5;v=(y)/S+0.5}
      else{const r=Math.hypot(x,y,z)||1;u=Math.atan2(x,z)/(2*Math.PI)+0.5;v=1-Math.acos(Math.max(-1,Math.min(1,y/r)))/Math.PI}
      U.setXY(i+k,u,v)}
    if(mode==='cyl'||mode==='sph'){// keep triangles that straddle the seam from smearing the whole texture
      const us=[U.getX(i),U.getX(i+1),U.getX(i+2)];if(Math.max(...us)-Math.min(...us)>0.5)for(let k=0;k<3;k++)if(us[k]<0.5)U.setX(i+k,us[k]+1)}}
  return h;
}
// smooth normals only across gentle angles (rounded bevels shade smoothly, flat faces stay flat)
function autoSmooth(g,deg){
  const P=g.attributes.position,n=P.count,lim=Math.cos((deg||40)*Math.PI/180),fn=[],key=new Map(),grp=new Int32Array(n);
  for(let i=0;i<n;i+=3){const a=[P.getX(i),P.getY(i),P.getZ(i)],b=[P.getX(i+1),P.getY(i+1),P.getZ(i+1)],c=[P.getX(i+2),P.getY(i+2),P.getZ(i+2)],v=cross(sub(b,a),sub(c,a));fn.push(v,v,v)}
  for(let i=0;i<n;i++){const k=P.getX(i).toFixed(4)+','+P.getY(i).toFixed(4)+','+P.getZ(i).toFixed(4);let gi=key.get(k);if(gi==null){gi=key.size;key.set(k,gi)}grp[i]=gi}
  const members=new Map();for(let i=0;i<n;i++){const L=members.get(grp[i]);if(L)L.push(i);else members.set(grp[i],[i])}
  const N=new Float32Array(n*3);
  for(let i=0;i<n;i++){const f=unit(fn[i]);let s0=[0,0,0];for(const j of members.get(grp[i])){const u=unit(fn[j]);if(dot(u,f)>=lim){s0[0]+=fn[j][0];s0[1]+=fn[j][1];s0[2]+=fn[j][2]}}const u=unit(s0);N[i*3]=u[0];N[i*3+1]=u[1];N[i*3+2]=u[2]}
  g.setAttribute('normal',new T.BufferAttribute(N,3));
}
/* Face shapes: named changes of form that sliders mix in. R.shapes=[{id,name,v,i,d}]: slider value 0…1, the points that move and how far.
   They count from the editable mesh, so its points must stay the same; when a tool changes them, HOOK.commit carries the shapes over. */
const shapesOn=(R)=>Array.isArray(R.shapes)&&R.shapes.some(s=>+s.v);
function shapeInto(R,base,out){out.set(base);for(const s of R.shapes||[]){const v=+s.v||0;if(!v)continue;const I=s.i,D=s.d;for(let k=0;k<I.length;k++){const j=I[k]*3;out[j]+=D[k*3]*v;out[j+1]+=D[k*3+1]*v;out[j+2]+=D[k*3+2]*v}}return out}
function shaped(o,base){
  const R=info(o);if(!shapesOn(R))return base;let g=o.userData.shG;if(!g||g.userData.from!==base||g.attributes.position.count!==base.attributes.position.count){g=base.clone();g.userData=Object.assign({},base.userData,{from:base});o.userData.shG=g}
  shapeInto(R,base.attributes.position.array,g.attributes.position.array);g.attributes.position.needsUpdate=true;calcNormals(g);g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function applyShapes(o){ // a slider moved
  const R=info(o),J=o.userData.jig,b=getBase(o),n=b.attributes.position.count;if(st&&st.sculpt&&st.sculpt.obj===o)return;
  if(J&&J.geo===o.geometry&&J.n===n&&!(R.mods3||[]).some(m=>m&&m.on!==false)){shapeInto(R,b.attributes.position.array,J.rest);if(J.sk)J.sk.lastSig='';J.kick=true;J.sleep=false;return}
  jigReset(o);reeval(o);
}
function evalGeo(o,base){
  const R=info(o);if(!R||R.kind!=='mesh')return base;base=shaped(o,base);
  const mods=(Array.isArray(R.mods3)?R.mods3:[]).slice(0,16).filter(m=>m&&m.on!==false&&Object.prototype.hasOwnProperty.call(MOD3,m.type)),proj=(R.mat&&R.mat.proj)||'uv',fine=HOOK.refine&&HOOK.refine.on(o);
  if(!mods.length&&proj==='uv'&&!fine)return base;
  let g=base;
  try{
    for(const m of mods){const p=mclean(m.type,m.p);
      if(m.type==='bevel')g=bevelGeo(g,+p.width,Math.round(+p.segments),+p.angle);
      else if(m.type==='subsurf'){let h=g;for(let k=0;k<Math.round(+p.levels);k++){if(h.attributes.position.count>60000)break;h=subdivide(h)}g=h}
      else if(m.type==='mirror'){let h=soup(g);for(const a of ['x','y','z'])if(p[a])h=mergeSoups([h,mirrorSoup(h,a)]);g=h}
      else if(m.type==='array'){const h=soup(g);h.computeBoundingBox();const sz=h.boundingBox.getSize(new T.Vector3()),n=Math.max(1,Math.round(+p.count)),list=[];
        for(let k=0;k<n;k++){const c=h.clone();c.translate(sz.x*p.ox*k,sz.y*p.oy*k,sz.z*p.oz*k);list.push(c)}g=mergeSoups(list)}}
    if(proj!=='uv')g=projectUV(g,proj);
    if(fine){const q=HOOK.refine(o,g);if(q)g=q}
  }catch(e){console.warn('modifier',e);g=base}
  if(g!==base){if(g.index)g.computeVertexNormals();else autoSmooth(g,(info(o).mat&&+info(o).mat.flat)?0.1:40);g.computeBoundingBox();g.computeBoundingSphere()}
  return g;
}
window.__s3dEval=evalGeo;

/* ================= studio state ================= */
let st=null;
/* Modes that live in files of their own (painting, face shapes, weights …). MODES3[id]={label,title,enter()}; enter() sets st.ext={id,exit(silent),
   down(e),move(e),up(e),key(e),tools(el),panel(el),frame(dt),select(),undo(dir),gizmo}. SLOTS: the pictures a material can hold. */
const MODES3={},HOOK={tex:null,url:null,thumb:null},SLOTS=['map','bump','roughMap','metalMap','emisMap','aoMap'];
function extExit(silent){if(!st||!st.ext)return;const x=st.ext;st.ext=null;try{x.exit&&x.exit(silent)}catch(e){console.warn(e)}if(!silent){attachGizmo();refreshUI()}}
function extEnter(id){if(!st||!MODES3[id])return;if(st.ext)extExit(true);if(st.pose)exitPose();exitEdit(true);exitSculpt(true);if(st.playing){st.playing=false;syncTime()}return MODES3[id].enter()}
/* The mesh gets new points: new point i is the old point from[i]. Everything kept per point (weights, colours, shapes) goes along. */
function remapPoints(o,g,from){
  const R=info(o),b=getBase(o),n=from.length;jigReset(o);delete o.userData.jig;
  if(R.skin&&Array.isArray(R.skin.idx)){const k=R.skin.idx.length/b.attributes.position.count;if(Number.isInteger(k)&&k>0){const a=new Array(n*k),w=new Array(n*k);for(let i=0;i<n;i++)for(let c=0;c<k;c++){a[i*k+c]=R.skin.idx[from[i]*k+c];w[i*k+c]=R.skin.wt[from[i]*k+c]}R.skin.idx=a;R.skin.wt=w}}
  if(b.attributes.color&&!g.attributes.color){const A=b.attributes.color.array,c=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)c[i*3+k]=A[from[i]*3+k];g.setAttribute('color',new T.Float32BufferAttribute(c,3))}
  const W=b.userData.weld&&b.userData.weld.length===b.attributes.position.count?b.userData.weld:null,first=new Map(),w=new Uint32Array(n);for(let i=0;i<n;i++){const k=W?W[from[i]]:from[i];if(!first.has(k))first.set(k,i);w[i]=first.get(k)}g.userData.weld=w;
  for(const f of HOOK.remap||[])try{f(o,from,b)}catch(e){console.warn(e)}
}
const DEF_SET=()=>({env:'studio',envRot:0,envI:1,envBlur:0,hdri:null,skyEl:35,skyAz:140,skyHaze:1.5,skySun:1,bg:'env',bgColor:'#20232a',exposure:1,ground:1,groundOp:0.35,floor:0,floorColor:'#9aa0a8',grid:1,fog:0,amb:0.25,wind:0,windDir:0,windUp:0,gust:0.5,grav:1,frames:48,fps:24,useCam:1,rw:0,rh:0,transparent:0,placeBg:'auto',showBones:0,ao:0,aoI:1,bloom:0,bloomS:0.6,bloomT:0.85,tone:'aces',ease:1,bg2d:0,pBeauty:1,pShadow:0,pDepth:0,snd:[],mbl:0});
const DEF_MAT=()=>({color:'#c9ccd3',metal:0,rough:0.42,emis:'#000000',emisI:0,opacity:1,glass:0,clear:0,flat:0,wire:0,map:null,rep:1,offX:0,offY:0,rot:0,proj:'uv',bump:null,bumpType:'bump',bumpS:1,bumpFY:0,roughMap:null,metalMap:null,emisMap:null,aoMap:null,blend:0,alphaCut:0,vcol:0});
const MAT_PRESETS={
  Plastic:{color:'#e2483d',metal:0,rough:0.35,clear:0.3},Clay:{color:'#c9b8a6',metal:0,rough:0.95},Rubber:{color:'#222428',metal:0,rough:0.9},
  Metal:{color:'#b9bec7',metal:1,rough:0.3},Chrome:{color:'#ffffff',metal:1,rough:0.04},Gold:{color:'#e8b44a',metal:1,rough:0.22},Copper:{color:'#d4835a',metal:1,rough:0.3},
  Glass:{color:'#f4fbff',metal:0,rough:0.06,glass:1,opacity:1,clear:1},Ice:{color:'#cfeaff',metal:0,rough:0.25,glass:0.85},Neon:{color:'#2bf3ff',emis:'#2bf3ff',emisI:2.5,rough:0.4},
  Car_paint:{color:'#1446c8',metal:0.6,rough:0.25,clear:1},Matte_black:{color:'#151517',rough:0.7},Toon_white:{color:'#f4f4f4',rough:1,flat:1},
};
const isHelper=(o)=>o&&o.userData&&o.userData.helper;
// stands on its own: in the scene itself or in a ready-made place
const onTop=(o)=>!!o.parent&&(o.parent===st.root||!!(info(o.parent)||{}).scn);
const info=(o)=>o&&o.userData&&o.userData.s3d;
function userObjects(){const out=[];st.root.traverse(o=>{if(o!==st.root&&info(o)&&!isHelper(o))out.push(o)});return out}
function byUuid(id){return userObjects().find(o=>o.uuid===id)}
const imgCache=new Map();
function texFrom(url,M,kind){
  if(url.startsWith('gen:'))return window.SupTex3D?window.SupTex3D.tex(url,M,kind):null;
  if(HOOK.tex&&url.startsWith('paint:')){const t=HOOK.tex(url,M,kind);if(t)return t}
  let im=imgCache.get(url);if(!im){im=new Image();im.src=url;im._s=new T.Source(im);imgCache.set(url,im)}
  const t=new T.Texture(im);if(im._s)t.source=im._s;t.colorSpace=kind==='color'?T.SRGBColorSpace:T.NoColorSpace;
  if(im.complete&&im.naturalWidth)t.needsUpdate=true;else im.addEventListener('load',()=>{t.needsUpdate=true},{once:true});
  t.wrapS=t.wrapT=T.RepeatWrapping;const rep=+M.rep||1;t.repeat.set(rep,rep);t.offset.set(+M.offX||0,+M.offY||0);t.center.set(0.5,0.5);t.rotation=(+M.rot||0)*Math.PI/180;return t;
}
function applyMat(o){wake();
  const M=Object.assign(DEF_MAT(),info(o).mat||{});info(o).mat=M;
  let m=o.material;if(!m||!m.isMeshPhysicalMaterial){m=new T.MeshPhysicalMaterial();o.material=m}
  m.color.set(M.color);m.metalness=+M.metal;m.roughness=+M.rough;m.emissive.set(M.emis);m.emissiveIntensity=+M.emisI;
  m.transmission=+M.glass;m.thickness=0.35;m.specularIntensity=1;m.envMapIntensity=(+M.glass>0?1.6:1)*envI();m.ior=1.45;m.clearcoat=+M.clear;m.clearcoatRoughness=0.1;
  m.opacity=+M.opacity;m.transparent=m.opacity<1;m.wireframe=!!+M.wire;m.flatShading=!!+M.flat;m.side=T.DoubleSide;
  const vc=!!(+M.vcol&&o.geometry&&o.geometry.attributes.color);if(!o.userData.wv)m.vertexColors=vc;if(+M.blend){m.transparent=true;m.alphaTest=Math.max(0.05,+M.alphaCut||0)}else m.alphaTest=+M.alphaCut||0;
  const slot=(k,url,kind)=>{const key=url?[M.rep,M.offX,M.offY,M.rot,kind].join():'',t=m[k];if(t&&t.userData.url===url&&t.userData.key===key)return;if(t)t.dispose();m[k]=url?texFrom(url,M,kind):null;if(m[k]){m[k].userData.url=url;m[k].userData.key=key}m.needsUpdate=true};
  const nrm=M.bump&&M.bumpType==='normal',S1=+M.bumpS||1;
  slot('map',M.map,'color');slot('normalMap',nrm?M.bump:null,'data');slot('bumpMap',M.bump&&!nrm?M.bump:null,'data');slot('roughnessMap',M.roughMap,'data');slot('metalnessMap',M.metalMap,'data');slot('emissiveMap',M.emisMap,'color');slot('aoMap',M.aoMap,'data');
  if(m.normalMap)m.normalScale.set(S1,+M.bumpFY?-S1:S1);if(m.bumpMap)m.bumpScale=S1*2;
  m.needsUpdate=true;
}
function wearMat(o,id){if(window.SupTex3D){window.SupTex3D.wear(o,id);return}const M=info(o).mat||{};info(o).mat=Object.assign(DEF_MAT(),{map:M.map,rep:M.rep},MAT_PRESETS[id]);applyMat(o)}
function newRec(kind,extra){return Object.assign({kind,keys:[],mat:DEF_MAT()},extra||{})}
function makeMesh(geo,rec){const m=new T.Mesh(geo,null);m.userData.s3d=rec;m.userData.base=geo;m.castShadow=true;m.receiveShadow=true;applyMat(m);return m}
function rebuildGeo(o){
  const R=info(o);let g=null;
  if(R.prim==='text')g=textGeo(R.params);
  else if(R.prim==='extrude'&&R.params.src){/* rebuilt from stored image */g=R._srcCanvas?layerGeo(R._srcCanvas,R.params):null}
  else if(R.prim==='lathe'&&R.params.pts)g=latheGeo(R.params);
  else if(R.prim&&PRIMS[R.prim])g=primGeo(R.prim,R.params);
  if(g)setBase(o,g)
}
function latheGeo(p){const pts=p.pts.map(([x,y])=>new T.Vector2(x,y));return new T.LatheGeometry(pts,Math.max(8,Math.min(128,+p.seg||48)))}
/* lights & camera */
function makeLight(type,rec){
  let l;rec=rec||newRec('light',{light:{type,color:'#ffffff',intensity:type==='hemi'?0.8:type==='ambient'?0.3:type==='dir'?2.2:30,distance:0,angle:30,penumbra:0.4,shadow:type==='dir'||type==='spot'?1:0}});
  const Lr=rec.light;
  if(type==='dir')l=new T.DirectionalLight();else if(type==='spot')l=new T.SpotLight();else if(type==='hemi')l=new T.HemisphereLight('#ffffff','#444444');else if(type==='ambient')l=new T.AmbientLight();else l=new T.PointLight();
  l.userData.s3d=rec;lightProps(l);
  if(l.shadow){l.shadow.mapSize.set(2048,2048);l.shadow.bias=-0.0004;l.shadow.normalBias=0.02;if(l.isDirectionalLight){const c=l.shadow.camera;c.left=c.bottom=-6;c.right=c.top=6;c.near=0.1;c.far=40}l.shadow.radius=4}
  if(l.target){l.target.position.fromArray(Array.isArray(Lr.aim)?Lr.aim:[0,0,0]);st.scene.add(l.target)}
  // a pickable handle
  const h=new T.Mesh(new T.SphereGeometry(0.12,12,8),new T.MeshBasicMaterial({color:'#ffd23f',wireframe:true}));h.userData.helper=true;h.userData.pick=l;l.add(h);
  return l;
}
function lightProps(l){const Lr=info(l).light;l.color.set(Lr.color);l.intensity=+Lr.intensity;if('distance' in l)l.distance=+Lr.distance;if(l.isSpotLight){l.angle=(+Lr.angle||30)*Math.PI/180;l.penumbra=+Lr.penumbra}if(l.shadow)l.castShadow=!!+Lr.shadow}
function makeCamera(rec){
  const c=new T.PerspectiveCamera(rec&&rec.cam?+rec.cam.fov:40,16/9,0.05,200);if(rec&&rec.cam&&rec.cam.focal)c.setFocalLength(+rec.cam.focal);c.userData.s3d=rec||newRec('camera',{cam:{fov:40}});
  const h=new T.Mesh(new T.ConeGeometry(0.18,0.32,4),new T.MeshBasicMaterial({color:'#7fd1ff',wireframe:true}));h.rotation.x=-Math.PI/2;h.position.z=0.18;h.userData.helper=true;h.userData.pick=c;c.add(h);
  return c;
}

/* ================= save / load ================= */
const arr=(a)=>Array.from(a,v=>R4(v));
function serObj(o,light){
  const R=info(o),rec={mods3:R.mods3&&R.mods3.length?JSON.parse(JSON.stringify(R.mods3)):undefined,id:o.uuid,name:o.name,parent:o.parent&&o.parent!==st.root?o.parent.uuid:null,kind:R.kind,visible:o.visible,p:arr(o.position.toArray()),q:arr(o.quaternion.toArray()),s:arr(o.scale.toArray()),keys:R.keys||[],cv:R.cv,cons:R.cons&&R.cons.length?R.cons:undefined,ease:R.ease,jiggle:R.jiggle?Object.assign({},R.jiggle):undefined};
  if(R.kind==='mesh'){rec.mat=Object.assign({},R.mat);if(!light&&HOOK.url)for(const k of SLOTS)if(typeof rec.mat[k]==='string'&&rec.mat[k].startsWith('paint:'))rec.mat[k]=HOOK.url(rec.mat[k]);rec.cast=o.castShadow;rec.recv=o.receiveShadow;
    if(R.prim){rec.prim=R.prim;rec.params=Object.assign({},R.params)}
    else{const g=getBase(o),i=g.index,A=g.attributes,w=g.userData.weld&&g.userData.weld.length===A.position.count?g.userData.weld:null,col=A.color&&!o.userData.wv?A.color:null;
      rec.geo=light?{pos:shared(A.position,A.position.array),uv:A.uv?shared(A.uv,A.uv.array):null,idx:i?shared(i,i.array):null}:{pos:arr(A.position.array),uv:A.uv?arr(A.uv.array):null,idx:i?Array.from(i.array):null};
      if(w)rec.geo.weld=light?shared(w,w):Array.from(w);if(col)rec.geo.col=light?shared(col,col.array):Array.from(col.array,v=>Math.round(v*1000)/1000)}}
  if(R.kind==='light')rec.light=Object.assign({},R.light);
  if(R.kind==='path'&&R.path)rec.path=JSON.parse(JSON.stringify(R.path));
  if(R.kind==='camera')rec.cam=Object.assign({},R.cam);
  if(R.kind==='rig'){rec.bones=JSON.parse(JSON.stringify(R.bones||[]));rec.pose=JSON.parse(JSON.stringify(R.pose||{}));if(R.rootPos)rec.rootPos=R.rootPos.slice();if(R.pt)rec.pt=JSON.parse(JSON.stringify(R.pt))}
  if(R.kind==='mesh'&&R.shapes&&R.shapes.length)rec.shapes=R.shapes.map(s=>({id:s.id,name:s.name,v:+s.v||0,i:light?shared(s.i,s.i):Array.from(s.i),d:light?shared(s.d,s.d):Array.from(s.d,v=>Math.round(v*1e6)/1e6)}));
  if(R.kind==='mesh'&&R.skin){rec.skin={rig:R.skin.rig};if(Array.isArray(R.skin.idx)){rec.skin.idx=R.skin.idx;rec.skin.wt=R.skin.wt}}
  for(const n in HOOK.recs||{})if(R[n]!=null)rec[n]=R[n];
  return rec;
}
function serialize(){const D={v:2,set:Object.assign({},st.set),frame:st.frame,objects:userObjects().map(o=>serObj(o))},n=new Map();for(const k in HOOK.sets||{})D.set[k]=HOOK.sets[k].out(D.set[k]);for(const r of D.objects)if(r.mat)for(const k of SLOTS){const u=r.mat[k];if(typeof u==='string'&&u.length>300)n.set(u,(n.get(u)||0)+1)}const pics=[...n].filter(e=>e[1]>1).map(e=>e[0]);if(pics.length){D.pics=pics;const at=new Map(pics.map((u,i)=>[u,'pic:'+i]));for(const r of D.objects)if(r.mat)for(const k of SLOTS)if(at.has(r.mat[k]))r.mat[k]=at.get(r.mat[k])}return D}
/* and handed back to each of them when the scene is opened */
function unshare(D){const P=D&&Array.isArray(D.pics)?D.pics:null;if(!P)return D;for(const r of Array.isArray(D.objects)?D.objects:[])if(r&&r.mat&&typeof r.mat==='object')for(const k of SLOTS){const m=typeof r.mat[k]==='string'&&/^pic:(\d{1,5})$/.exec(r.mat[k]);if(m)r.mat[k]=typeof P[+m[1]]==='string'?P[+m[1]]:null}return D}
function clearScene(){extExit(true);try{st.giz.detach()}catch(e){}for(const b of st.boxes||[])st.scene.remove(b);st.boxes=[];for(const o of [...st.root.children]){st.root.remove(o);o.traverse(x=>{if(x.geometry)x.geometry.dispose()})}for(const t of st.targets||[])st.scene.remove(t);st.targets=[];st.sel=[];exitEdit(true);exitSculpt(true)}
/* A saved scene may have passed through other hands. Only plain values of the right kind get in, and no text that a page could read as markup.
   Names and typed text stay as they are: they are escaped wherever they are shown. */
const MARK=/[<>"'`&]/g,HEX6=/^#[0-9a-f]{6}$/i,WORD=/^[\w-]{1,40}$/,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const fin=(v,d)=>{const n=typeof v==='number'?v:typeof v==='boolean'?+v:typeof v==='string'&&v.trim()?+v:NaN;return Number.isFinite(n)?n:d};
const hexOf=(v,d)=>typeof v!=='string'?d:HEX6.test(v)?v:/^#[0-9a-f]{3}$/i.test(v)?'#'+[...v.slice(1)].map(c=>c+c).join(''):d;
const vecOf=(a,d)=>Array.isArray(a)&&a.length>=d.length&&d.every((_,i)=>Number.isFinite(a[i]))?a.slice(0,d.length):d.slice();
function scrub(v,key,deep){
  if(typeof v==='string')return key==='name'||key==='text'?v.slice(0,20000):v.length>2000?(v.search(MARK)<0?v:''):v.replace(MARK,'');
  if(v===null||typeof v!=='object')return typeof v==='function'?undefined:v;if(ArrayBuffer.isView(v))return v;if(deep>40)return undefined;
  if(Array.isArray(v)){let out=v;for(let i=0;i<v.length;i++){const x=v[i];if(typeof x==='number')continue;let y=scrub(x,key,deep+1);if(y===undefined)y=null;if(y!==x){if(out===v)out=v.slice();out[i]=y}}return out}
  const out={};for(const k of Object.keys(v)){const q=k.replace(MARK,'').slice(0,200);if(!q||q==='__proto__'||q==='constructor'||q==='prototype')continue;const y=scrub(v[k],q,deep+1);if(y!==undefined)out[q]=y}return out}
// a value of the same kind as the usual one, or the usual one
const alike=(v,d)=>typeof d==='number'?fin(v,d):typeof d==='string'?(d[0]==='#'?hexOf(v,d):typeof v==='string'&&WORD.test(v)?v:d):v;
function cleanSet(s){const out=DEF_SET();if(!s||typeof s!=='object')return out;for(const k of Object.keys(out))if(own(s,k))out[k]=alike(scrub(s[k],k,0),out[k]);if(!out.hdri||typeof out.hdri!=='object'||typeof out.hdri.url!=='string')out.hdri=null;else out.hdri={name:String(out.hdri.name||'HDRI').slice(0,200),url:out.hdri.url};for(const k in HOOK.sets||{})out[k]=HOOK.sets[k].clean(s[k]);
  out.frames=Math.round(Math.min(1e5,Math.max(1,out.frames)));out.fps=Math.min(240,Math.max(1,out.fps));out.rw=Math.min(16384,Math.max(0,Math.round(out.rw)));out.rh=Math.min(16384,Math.max(0,Math.round(out.rh)));return out}
function cleanMat(m){const out=DEF_MAT();if(!m||typeof m!=='object')return out;for(const k of Object.keys(m)){if(!own(out,k)){if(typeof m[k]!=='object')out[k]=m[k];continue}out[k]=out[k]===null?(typeof m[k]==='string'&&/^(data:image\/|paint:|blob:|gen:[a-z]{2,20}:[cnrme]$)/.test(m[k])&&(m[k].slice(0,4)!=='gen:'||window.SupTex3D&&window.SupTex3D.parse(m[k]))?m[k]:null):alike(m[k],out[k])}return out}
const nums=(o,d)=>{const out=Object.assign({},d);if(o&&typeof o==='object')for(const k of Object.keys(o)){const n=fin(o[k],null);if(n!=null)out[k]=n}return out};
const cleanPt=(p)=>{const o={};if(p&&typeof p==='object')for(const b of Object.keys(p))if(Array.isArray(p[b])&&p[b].length===3&&p[b].every(Number.isFinite))o[b]=p[b].slice();return Object.keys(o).length?o:undefined};
function cleanKey(k){
  if(!k||typeof k!=='object'||!Number.isFinite(k.f)||k.f<0||k.f>1e6)return null;const q={f:Math.round(k.f),p:vecOf(k.p,[0,0,0]),q:vecOf(k.q,[0,0,0,1]),s:vecOf(k.s,[1,1,1])};
  if(k.c!=null){const c=hexOf(k.c,null);if(c)q.c=c}for(const n of ['i','fov'])if(k[n]!=null){const v=fin(k[n],null);if(v!=null)q[n]=v}for(const n of ['x','sh'])if(k[n]&&typeof k[n]==='object')q[n]=nums(k[n]);
  if(k.rp)q.rp=vecOf(k.rp,[0,0,0]);if(k.pose&&typeof k.pose==='object'){q.pose={};for(const b of Object.keys(k.pose))if(Array.isArray(k.pose[b])&&k.pose[b].length===4&&k.pose[b].every(Number.isFinite))q.pose[b]=k.pose[b]}if(k.pt)q.pt=cleanPt(k.pt);return q}
function cleanParams(prim,p){
  p=p&&typeof p==='object'?p:{};if(prim==='text')return {text:String(p.text==null?'Text':p.text).slice(0,2000),font:typeof p.font==='string'?p.font.slice(0,200):'Inter, Arial, sans-serif',weight:fin(p.weight,800),italic:fin(p.italic,0),size:fin(p.size,2.4),depth:fin(p.depth,.35),bevel:fin(p.bevel,.03)};
  if(prim==='extrude')return Object.assign(nums(p,{size:2.4,depth:.25,bevel:.02}),{src:typeof p.src==='string'&&/^data:image\//.test(p.src)?p.src:''});
  if(prim==='lathe'){const L=(Array.isArray(p.pts)?p.pts:[]).filter(a=>Array.isArray(a)&&Number.isFinite(a[0])&&Number.isFinite(a[1])).slice(0,2000);return {pts:L.length>1?L.map(a=>[a[0],a[1]]):[[0,0],[.5,0],[.5,1]],seg:fin(p.seg,64)}}
  const D=PRIMS[prim].p,out={};for(const k of Object.keys(D))out[k]=fin(p[k],D[k]);return out}
const listOf=(a)=>ArrayBuffer.isView(a)&&!(a instanceof DataView)?a:Array.isArray(a)?a:null;
function cleanGeo(g){
  if(!g||typeof g!=='object')return null;const P=listOf(g.pos);if(!P||P.length<9)return null;const n=Math.floor(P.length/3),pos=new Float32Array(n*3);for(let i=0;i<n*3;i++){const v=+P[i];pos[i]=Number.isFinite(v)?v:0}
  const out={pos,uv:null,idx:null},U=listOf(g.uv),I=listOf(g.idx);if(U&&U.length>=n*2){out.uv=new Float32Array(n*2);for(let i=0;i<n*2;i++){const v=+U[i];out.uv[i]=Number.isFinite(v)?v:0}}
  if(I){const q=new Uint32Array(Math.floor(I.length/3)*3);let m=0;for(let i=0;i+2<I.length;i+=3){const a=I[i],b=I[i+1],c=I[i+2];if(a>=0&&b>=0&&c>=0&&a<n&&b<n&&c<n){q[m++]=a;q[m++]=b;q[m++]=c}}if(!m)return null;out.idx=m===q.length?q:q.slice(0,m)}
  for(const k of ['weld','col'])if(listOf(g[k]))out[k]=g[k];return out}
const KINDS3=['mesh','light','camera','group','rig','path','empty','fx'];
function cleanRec(r){
  r=scrub(r,'',0);if(!r||!KINDS3.includes(r.kind))return null;if(typeof r.id!=='string'||!r.id||r.id.length>120)r.id=T.MathUtils.generateUUID();r.name=typeof r.name==='string'||typeof r.name==='number'?String(r.name).slice(0,300):'Object';
  r.p=vecOf(r.p,[0,0,0]);r.q=vecOf(r.q,[0,0,0,1]);r.s=vecOf(r.s,[1,1,1]);if(!r.q.some(v=>v))r.q=[0,0,0,1];r.keys=(Array.isArray(r.keys)?r.keys:[]).slice(0,1e5).map(cleanKey).filter(Boolean).sort((a,b)=>a.f-b.f);r.ease=r.ease==null?undefined:fin(r.ease,1);
  if(r.kind==='light'){const aim=r.light&&Array.isArray(r.light.aim)?vecOf(r.light.aim,[0,0,0]):null,l=nums(r.light,{intensity:1,distance:0,angle:30,penumbra:.4,shadow:0});l.type=r.light&&['dir','spot','hemi','ambient','point'].includes(r.light.type)?r.light.type:'point';l.color=hexOf(r.light&&r.light.color,'#ffffff');if(aim)l.aim=aim;r.light=l}
  if(r.kind==='camera'){const c=nums(r.cam,{fov:40});c.fov=Math.min(170,Math.max(1,c.fov));if(c.focal!=null&&!(c.focal>0))delete c.focal;r.cam=c}
  if(r.kind==='mesh'){r.mat=cleanMat(r.mat);if(Array.isArray(r.mods3))r.mods3=r.mods3.slice(0,40).filter(m=>m&&typeof m==='object'&&own(MOD3,m.type)).map(m=>({id:typeof m.id==='string'?m.id.slice(0,40):'m'+Math.random().toString(36).slice(2,7),type:m.type,on:m.on!==false,p:mclean(m.type,m.p)}));
    if(r.prim!=null&&!(typeof r.prim==='string'&&(own(PRIMS,r.prim)||['text','extrude','lathe'].includes(r.prim))))delete r.prim;if(r.geo)r.geo=cleanGeo(r.geo);if(!r.prim&&!r.geo)r.prim='cube';if(r.prim)r.params=cleanParams(r.prim,r.params)}
  if(r.kind==='rig'){const L=Array.isArray(r.bones)?r.bones.filter(b=>b&&typeof b==='object'):[],up=new Map(L.map(b=>[b.id,b.parent]));for(const b of L){let q=b.parent,n=0;while(q!=null&&up.has(q)&&n++<=L.length)q=up.get(q);if(q!=null||n>L.length||b.parent!=null&&!up.has(b.parent))b.parent=null}r.bones=L}
  return r}
async function deserialize(data,mine){
  data=unshare(data&&typeof data==='object'?data:{});
  const pz=st.pose?{u:st.pose.rig.uuid,b:st.pose.bone}:null;st.pose=null;
  clearScene();if(mine){st.set=DEF_SET();for(const k of Object.keys(st.set))if(k in data.set)st.set[k]=data.set[k]}else st.set=cleanSet(data.set);
  await buildObjects(data.objects,mine);
  if(HOOK.moves&&userObjects().some(o=>(info(o).moves||[]).some(s=>!String(s.m).startsWith('own:'))))await HOOK.moves.ready();if(!st)return;
  if(pz){const r=byUuid(pz.u);if(r&&rigOf(r)){st.pose={rig:r,bone:null};st.sel=[r];rigBuild(r);if(pz.b&&boneById(rigOf(r),pz.b))selectBone(pz.b)}}
  st.frame=Math.max(0,Math.min(Math.round(fin(data.frame,0)),st.set.frames-1));applySettings();refreshUI();
}
function cleanShapes(L){const out=[];for(const s of L.slice(0,600)){if(!s||typeof s!=='object'||!s.i||!s.d)continue;const n=Math.min(s.i.length|0,(s.d.length/3)|0),i=Uint32Array.from({length:n},(_,k)=>s.i[k]>>>0),d=Float32Array.from({length:n*3},(_,k)=>Number.isFinite(+s.d[k])?+s.d[k]:0);out.push({id:typeof s.id==='string'?s.id.slice(0,40):'s'+Math.random().toString(36).slice(2,8),name:String(s.name||'Shape').slice(0,60),v:Math.max(0,Math.min(1,+s.v||0)),i,d})}return out}
// builds objects from saved records; returns the top-level ones it made
async function buildObjects(list,mine){
  const made=Object.create(null),roots=[];
  for(const r0 of (Array.isArray(list)?list:[]).slice(0,3000)){if(!r0||typeof r0!=='object')continue;const r=mine?r0:cleanRec(r0);if(!r)continue;
    let o=null;const rec={kind:r.kind,keys:r.keys||[],ease:r.ease};if(r.cv&&HOOK.cleanCurves){rec.cv=HOOK.cleanCurves(r.cv);if(rec.cv)HOOK.noteCurves(rec);else delete rec.cv}if(r.cons&&HOOK.cleanCons){rec.cons=HOOK.cleanCons(r.cons);if(!rec.cons)delete rec.cons}
    for(const n in HOOK.recs||{})if(r[n]!=null&&typeof r[n]==='object'||typeof r[n]==='number'){const v=HOOK.recs[n](r[n],r.kind);if(v!=null)rec[n]=v}
    if(r.jiggle&&typeof r.jiggle==='object'){const d=JIG_DEF(),n=(v,a)=>Number.isFinite(+v)?Math.max(0,Math.min(a,+v)):null;rec.jiggle={on:+r.jiggle.on?1:0,bounce:n(r.jiggle.bounce,1)??d.bounce,wobble:n(r.jiggle.wobble,1)??d.wobble,amount:n(r.jiggle.amount,2)??d.amount,anchor:['bottom','top','center','none'].includes(r.jiggle.anchor)?r.jiggle.anchor:'bottom'}}
    if(r.kind==='rig'){const num=(v)=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)?v.map(Number):[0,0,0];
      rec.bones=(Array.isArray(r.bones)?r.bones:[]).slice(0,4096).filter(b=>b&&typeof b.id==='string').map(b=>({id:b.id,name:String(b.name||'Bone').slice(0,60),head:num(b.head),tail:num(b.tail),parent:typeof b.parent==='string'?b.parent:null}));
      rec.pose={};if(r.pose&&typeof r.pose==='object')for(const k of Object.keys(r.pose)){const q0=r.pose[k];if(Array.isArray(q0)&&q0.length===4&&q0.every(Number.isFinite))rec.pose[k]=q0}
      if(Array.isArray(r.rootPos))rec.rootPos=num(r.rootPos);if(r.pt){const pt=cleanPt(r.pt);if(pt)rec.pt=pt}}
    if(r.kind==='mesh'){
      if(r.skin&&typeof r.skin.rig==='string'){rec.skin={rig:r.skin.rig};if(Array.isArray(r.skin.idx)&&Array.isArray(r.skin.wt)&&r.skin.idx.length===r.skin.wt.length&&r.skin.idx.length<4e6){rec.skin.idx=r.skin.idx;rec.skin.wt=r.skin.wt}}
      rec.mat=r.mat;if(Array.isArray(r.mods3))rec.mods3=r.mods3;if(Array.isArray(r.shapes))rec.shapes=cleanShapes(r.shapes);
      if(r.prim){rec.prim=r.prim;rec.params=r.params||{};
        if(r.prim==='extrude'&&rec.params.src){rec._srcCanvas=await imgCanvas(rec.params.src)}
      }
      let g=null;
      if(rec.prim){const tmp={geometry:new T.BufferGeometry(),userData:{s3d:Object.assign({},rec,{mods3:[]})}};rebuildGeo(tmp);g=tmp.userData.base||tmp.geometry}
      if(!g||!g.attributes.position){g=new T.BufferGeometry();if(r.geo){g.setAttribute('position',new T.Float32BufferAttribute(r.geo.pos,3));if(r.geo.uv)g.setAttribute('uv',new T.Float32BufferAttribute(r.geo.uv,2));if(r.geo.idx)g.setIndex(ArrayBuffer.isView(r.geo.idx)?new T.BufferAttribute(r.geo.idx.slice(),1):r.geo.idx);const n=g.attributes.position.count,W=r.geo.weld,K=r.geo.col;if(W&&W.length===n){const q=Uint32Array.from(W);if(q.every(v=>v<n))g.userData.weld=q}if(K&&K.length===n*3)g.setAttribute('color',new T.Float32BufferAttribute(K,3));calcNormals(g)}}
      if(rec.shapes){const n=g.attributes.position.count;rec.shapes=rec.shapes.filter(s=>s.i.every(v=>v<n));if(!rec.shapes.length)delete rec.shapes}
      o=makeMesh(g,rec);o.castShadow=r.cast!==false;o.receiveShadow=r.recv!==false;reeval(o);
    }else if(r.kind==='light'){rec.light=r.light;o=makeLight(r.light.type,rec);if(o.target)st.targets.push(o.target)}
    else if(r.kind==='camera'){rec.cam=r.cam||{fov:40};o=makeCamera(rec)}
    else{o=new T.Group();if(r.kind==='path'&&HOOK.cleanPath)rec.path=HOOK.cleanPath(r.path);o.userData.s3d=rec}
    if(r.id)o.uuid=r.id;
    o.name=r.name||'Object';o.visible=r.visible!==false;o.position.fromArray(r.p||[0,0,0]);if(r.q)o.quaternion.fromArray(r.q);o.scale.fromArray(r.s||[1,1,1]);
    made[r.id]=o;if(r.parent&&made[r.parent])made[r.parent].add(o);else{st.root.add(o);roots.push(o)}
  }
  for(const id in made)if(rigOf(made[id]))rigBuild(made[id]);
  return roots;
}
/* ---------- model library (shared with the 2D side, see supreme-library.js) ---------- */
function selRoots(){const sel=st.sel.filter(o=>info(o)&&info(o).kind!=='camera');return sel.filter(o=>{let p=o.parent;while(p&&p!==st.root){if(sel.includes(p))return false;p=p.parent}return true})}
function modelThumb(objs){
  const r=st.renderer,old=new T.Vector2();r.getSize(old);const pr=r.getPixelRatio(),W=192,H=144;
  const hid=[];st.scene.traverse(o=>{if(o.visible&&(o.isMesh||o.isLine||o.isPoints||o.isSprite)){let p=o,keep=false;while(p){if(objs.includes(p)){keep=true;break}p=p.parent}if(!keep){o.visible=false;hid.push(o)}}});
  const box=new T.Box3();for(const o of objs)box.expandByObject(o);
  const cam=new T.PerspectiveCamera(35,W/H,0.01,1000);const c=box.isEmpty()?new T.Vector3():box.getCenter(new T.Vector3()),rad=box.isEmpty()?1:box.getBoundingSphere(new T.Sphere()).radius||1;
  const dir=new T.Vector3(1,0.7,1.4).normalize();cam.position.copy(c).addScaledVector(dir,rad/Math.sin(35*Math.PI/360)*1.15);cam.lookAt(c);
  const bg=st.scene.background,fog=st.scene.fog;st.scene.background=null;st.scene.fog=null;
  r.setPixelRatio(1);r.setSize(W,H,false);r.render(st.scene,cam);
  const out=document.createElement('canvas');out.width=W;out.height=H;out.getContext('2d').drawImage(r.domElement,0,0,W,H);
  r.setPixelRatio(pr);r.setSize(old.x,old.y,false);st.scene.background=bg;st.scene.fog=fog;for(const o of hid)o.visible=true;
  return out.toDataURL('image/png');
}
async function saveToLibrary(){if(HOOK.flush)await HOOK.flush();
  const roots=selRoots();if(!roots.length)return toast('Select the objects to save first');
  if(!window.SupLib)return toast('The library isn’t available');
  const ids=new Set();for(const o of roots)o.traverse(x=>{if(info(x)&&!isHelper(x))ids.add(x.uuid)});
  const objects=userObjects().filter(o=>ids.has(o.uuid)).map(o=>serObj(o));
  // keep the model's own position: centre it on the floor at the origin
  const box=new T.Box3();for(const o of roots)box.expandByObject(o);const c=box.isEmpty()?new T.Vector3():box.getCenter(new T.Vector3());
  for(const r of objects)if(!r.parent||!ids.has(r.parent)){r.parent=null;r.p=[r.p[0]-c.x,r.p[1]-(box.isEmpty()?0:box.min.y),r.p[2]-c.z]}
  const name=roots.length===1?roots[0].name:roots[0].name+' + '+(roots.length-1);
  await window.SupLib.put({kind:'3d',name,thumb:modelThumb(roots),data:{v:2,objects}});
  toast('Saved “'+name+'” to your library');
}
async function insertModel(data){
  const list=(data&&Array.isArray(data.objects))?JSON.parse(JSON.stringify(data.objects)):[];if(!list.length)return [];
  const map={};for(const r of list){const n=T.MathUtils.generateUUID();if(r.id)map[r.id]=n;r.id=n}
  for(const r of list){r.parent=r.parent&&map[r.parent]?map[r.parent]:null;if(r.skin&&r.skin.rig)r.skin.rig=map[r.skin.rig]||null;if(r.skin&&!r.skin.rig)delete r.skin;if(Array.isArray(r.cons))for(const c of r.cons)if(c&&typeof c==='object')for(const k of ['target','pole'])if(c[k])c[k]=map[c[k]]||(byUuid(c[k])?c[k]:undefined);for(const f of HOOK.renames||[])try{f(r,map)}catch(e){console.warn(e)}}
  const roots=await buildObjects(list);
  for(const o of roots)o.traverse(x=>{const R=info(x);if(R&&R.kind==='light'&&x.target&&!st.targets.includes(x.target))st.targets.push(x.target)});
  refreshUI();select(roots);commit('Insert model');return roots;
}
async function libraryPicker(){
  if(!window.SupLib)return toast('The library isn’t available');
  const items=(await window.SupLib.list()).filter(x=>x.kind==='3d');
  const box=document.createElement('div');box.className='s3-pick';
  box.innerHTML=`<div class="s3-pickc"><div class="s3-h">Your 3D models <span><button class="s3i" id="pkSave" title="Save the selected objects to the library">${ico('package')} Save selection</button><button class="s3i" id="pkX">${ico('x')}</button></span></div>
    ${items.length?`<div class="s3-pickg">${items.map((m,i)=>`<div class="s3-libc"><button data-pk="${i}" title="Insert “${esc(m.name)}”"><img src="${esc(m.thumb||'')}" alt=""><span>${esc(m.name)}</span></button><button class="s3-libx" data-pkdel="${i}" title="Delete from library">${ico('trash-2')}</button></div>`).join('')}</div>`
      :`<p style="padding:16px;color:var(--dim,#9a9aa5)">Nothing saved yet. Select objects and click <b>Save selection</b> (or the ${ico('package')} button above the scene list). Saved models are kept in this browser and work in every project.</p>`}</div>`;
  st.win.appendChild(box);const done=()=>box.remove();box.querySelector('#pkX').onclick=done;box.onclick=(e)=>{if(e.target===box)done()};
  box.querySelector('#pkSave').onclick=async()=>{done();await saveToLibrary()};
  box.querySelectorAll('[data-pk]').forEach(b=>b.onclick=async()=>{done();await insertModel(items[+b.dataset.pk].data);toast('Inserted “'+items[+b.dataset.pk].name+'”')});
  box.querySelectorAll('[data-pkdel]').forEach(b=>b.onclick=async()=>{const m=items[+b.dataset.pkdel];const ok=window.supConfirm?await window.supConfirm('Delete “'+m.name+'” from your library?','Delete'):true;if(!ok)return;await window.SupLib.del(m.id);done();libraryPicker()});
}
function imgCanvas(url){if(typeof url==='string'&&url.startsWith('gen:')&&window.SupTex3D){const c=window.SupTex3D.pic(url);if(!c)return Promise.resolve(null);const d=document.createElement('canvas');d.width=c.width;d.height=c.height;d.getContext('2d').drawImage(c,0,0);return Promise.resolve(d)}return new Promise(res=>{const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);res(c)};im.onerror=()=>res(null);im.src=url})}

/* ---------- undo ---------- */
/* A step holds the scene as text; the heavy parts (points, weights, pictures) are kept beside it and shared by every
   step in which they didn't change, so a big character costs its memory once and not sixty times. */
const heavy=new WeakMap();
function hashOf(a){let h=2166136261,k=5381;const v=a instanceof Float32Array?new Uint32Array(a.buffer,a.byteOffset,a.length):a,plain=Array.isArray(a);for(let i=0;i<v.length;i++){const x=plain?Math.round(v[i]*1e5)|0:v[i];h=Math.imul(h^x,16777619);k=(Math.imul(k,33)+x)|0}return (h>>>0)*2097152+((k>>>0)&0x1fffff)}
function shared(owner,a){
  const h=hashOf(a),e=heavy.get(owner),same=(b)=>b&&b._h===h&&b.length===a.length&&b.constructor===a.constructor;if(same(e))return e;
  let c=null;const top=st.hist[st.hi];if(top)for(const b of top.B)if(same(b)){c=b;break}if(!c){c=a.slice();Object.defineProperty(c,'_h',{value:h})}heavy.set(owner,c);return c}
function snapshot(){
  const B=[],at=new Map(),ref=(v)=>{let i=at.get(v);if(i==null){i=B.length;B.push(v);at.set(v,i)}return {$big:i}};
  const s=JSON.stringify({v:2,set:Object.assign({},st.set),frame:st.frame,objects:userObjects().map(o=>serObj(o,true))},(k,v)=>ArrayBuffer.isView(v)?ref(v):typeof v==='string'&&v.length>2000?ref(v):Array.isArray(v)&&v.length>400&&typeof v[0]==='number'?ref(shared(v,v)):v);return {s,B}}
function unpack(e){return JSON.parse(e.s,(k,v)=>{if(!v||typeof v!=='object'||!Number.isInteger(v.$big))return v;const b=e.B[v.$big];return Array.isArray(b)?b.slice():b})}
const sameStep=(a,b)=>!!a&&!!b&&a.s===b.s&&a.B.length===b.B.length&&a.B.every((v,i)=>v===b.B[i]);
function commit(label){
  if(!st)return;wake();for(const f of HOOK.commit||[])try{f(label)}catch(e){console.warn(e)}const e=snapshot();
  if(sameStep(st.hist[st.hi],e))return;
  st.hist=st.hist.slice(0,st.hi+1);st.hist.push(e);if(label)try{logMsg('info',label)}catch(err){}if(st.hist.length>60)st.hist.shift();st.hi=st.hist.length-1;st.dirty=st.hist.length>1||!!window.__s3dLast; // the scene as it opened is nothing to lose
  if(label)st.lastLabel=label;
}
// quick steps back and forth wait for each other: rebuilding a scene takes a moment
let stepping=null;
function goStep(d){const run=async()=>{if(!st)return;if(st.ext&&st.ext.undo&&await st.ext.undo(d))return;const sc=st.sculpt&&{u:st.sculpt.obj.uuid,shape:st.sculpt.shape,b:st.sculpt.brush,s:st.sculpt.str,r:st.sculpt.r,y:st.sculpt.sym},again=sc?()=>{const o=byUuid(sc.u);if(!o||info(o).kind!=='mesh')return;if(sc.shape){if(!(info(o).shapes||[]).some(s=>s.id===sc.shape))return;sculptShape(o,sc.shape)}else{if(info(o).prim)return;st.sel=[o];enterSculpt(true)}if(st.sculpt){Object.assign(st.sculpt,{brush:sc.b,str:sc.s,r:sc.r,sym:sc.y});buildGrid()}}:st.ext&&st.ext.again&&st.ext.again(),to=st.hi+d;if(to<0)return toast('Nothing to undo');if(to>=st.hist.length)return toast('Nothing to redo');st.hi=to;const sel=st.sel.map(o=>o.uuid);await deserialize(unpack(st.hist[to]),true);if(!st)return;st.sel=sel.map(byUuid).filter(Boolean);refreshUI();if(again){again();syncTop()}};return stepping=(stepping||Promise.resolve()).then(run,run)}
async function undo(){if(!st||(st.hi<=0&&!stepping))return toast('Nothing to undo');return goStep(-1)}
async function redo(){if(!st)return;return goStep(1)}

/* ================= viewport ================= */
function setupScene(canvas){
  const r=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,alpha:true});
  r.setPixelRatio(Math.min(2,window.devicePixelRatio||1));r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;
  r.toneMapping=T.ACESFilmicToneMapping;r.outputColorSpace=T.SRGBColorSpace;
  const scene=new T.Scene(),root=new T.Group();root.name='root';scene.add(root);
  const cam=new T.PerspectiveCamera(45,1,0.05,500);cam.position.set(4.5,3.4,6.5);
  const orbit=new L$.OrbitControls(cam,canvas);orbit.target.set(0,0.6,0);orbit.enableDamping=true;orbit.dampingFactor=0.12;orbit.minDistance=0.1;orbit.maxDistance=120;orbit.update();
  const giz=new L$.TransformControls(cam,canvas);giz.setSize(0.9);scene.add(giz);
  const grid=new T.GridHelper(20,40,0x666a73,0x3a3d44);grid.material.transparent=true;grid.material.opacity=0.55;grid.userData.helper=true;scene.add(grid);
  const ground=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShadowMaterial({opacity:0.35}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;ground.userData.ground=true;scene.add(ground);
  const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshStandardMaterial({color:'#9aa0a8',roughness:0.9}));floor.rotation.x=-Math.PI/2;floor.position.y=-0.001;floor.receiveShadow=true;floor.visible=false;scene.add(floor);
  const pmrem=new T.PMREMGenerator(r);
  const helpers=new T.Group();helpers.userData.helper=true;scene.add(helpers);
  return {renderer:r,scene,root,cam,orbit,giz,grid,ground,floor,pmrem,helpers};
}
const envI=()=>{const v=+(st&&st.set.envI);return Number.isFinite(v)?Math.max(0,Math.min(20,v)):1};
/* the surroundings, made again only when something about them changed; quick: small ones while a slider is dragged */
function setEnv(quick){
  const s=st.set,E=window.SupEnv3D,key=(E?E.key(s):s.env)+(quick?'|quick':'');if(st.envKey===key)return;let r=null;try{r=E?E.make(s,envCanvas,quick):null}catch(e){console.warn(e)}
  if(!r){if(st.envRT)return;const t=new T.CanvasTexture(envCanvas('studio'));t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;r={light:t,back:t}}
  const old=[st.envRT,st.envTex,st.envLight];st.envRT=st.pmrem.fromEquirectangular(r.light);st.envLight=r.light;st.envTex=r.back;st.envKey=key;for(const o of old)if(o)o.dispose();
}
/* the sun of the sky is a lamp in the scene, so it can cast shadows */
function followSun(make){
  const s=st.set,E=window.SupEnv3D;if(s.env!=='sky'||!+s.skySun||!E)return;let l=userObjects().find(o=>o.isDirectionalLight);if(!l){if(!make)return;l=makeLight('dir');l.name='Sun';st.root.add(l);if(l.target)st.targets.push(l.target)}
  const q=E.sunOf(s),R=info(l).light,p=new T.Vector3(...q.dir);p.y=Math.max(p.y,.02);l.position.copy(p.normalize().multiplyScalar(9));R.color='#'+new T.Color(...q.color).getHexString();R.intensity=Math.round(q.strength*100)/100;lightProps(l);
}
function applySettings(){wake();
  const s=st.set,sc=st.scene;
  setEnv();sc.environment=st.envRT?st.envRT.texture:null;sc.backgroundIntensity=s.bg==='env'&&s.env!=='studio'?envI():1;sc.backgroundBlurriness=s.bg==='env'?Math.max(0,Math.min(1,+s.envBlur||0)):0;
  for(const m of [st.floor.material,...userObjects().filter(o=>info(o).kind==='mesh'&&o.material).map(o=>o.material)])m.envMapIntensity=(m.transmission>0?1.6:1)*envI();
  sc.background=s.bg==='env'?st.envTex:s.bg==='color'?new T.Color(s.bgColor):null;
  st.renderer.toneMappingExposure=+s.exposure;
  st.renderer.toneMapping=s.tone==='neutral'&&T.AgXToneMapping?T.AgXToneMapping:s.tone==='soft'?T.ReinhardToneMapping:s.tone==='none'?T.NoToneMapping:T.ACESFilmicToneMapping;
  st.fxKey=null;if((+s.ao||+s.bloom)&&!L$.GTAO)loadFX().then(()=>{st&&(st.fxKey=null)}).catch(()=>toast('Effects need an internet connection the first time'));
  st.ground.visible=!!+s.ground&&!+s.floor;st.ground.material.opacity=+s.groundOp;
  st.floor.visible=!!+s.floor;st.floor.material.color.set(s.floorColor);
  st.grid.visible=!!+s.grid;
  sc.fog=+s.fog>0?new T.FogExp2(s.bg==='color'?s.bgColor:'#9aa4b0',+s.fog*0.08):null;
  if(!st.amb){st.amb=new T.AmbientLight('#ffffff',0.25);sc.add(st.amb)}st.amb.intensity=+s.amb;
}
function pickHDRI(){const i=document.createElement('input');i.type='file';i.accept='.hdr,.exr,.pic,image/*';i.onchange=()=>i.files[0]&&loadHDRI(i.files[0]);i.click()}
async function loadHDRI(f){
  if(!window.SupEnv3D||!st)return;toast('Reading '+f.name+'…');await new Promise(r=>setTimeout(r,30));try{const r=await SupEnv3D.load(f);if(!st)return;st.set.hdri=r.hdri;st.set.env='hdri';applySettings();commit('Load HDRI');drawProps();toast(r.wide?'“'+r.hdri.name+'” now lights the scene':'“'+r.hdri.name+'” now lights the scene. A panorama is twice as wide as high; this picture is stretched to fit')}catch(e){console.warn(e);toast(e.message||'This file could not be read')}
}
function refreshBg2d(){
  if(!st||!+st.set.bg2d)return;
  try{const L=st.layerId&&findLayer(st.layerId),was=L?L.visible:null;if(L)L.visible=false;const flat=C().getFlatCanvas();if(L)L.visible=was;
    if(st.bg2dTex)st.bg2dTex.dispose();st.bg2dTex=new T.CanvasTexture(flat);st.bg2dTex.colorSpace=T.SRGBColorSpace}catch(e){console.warn(e)}
}
/* ---------- look effects: ambient occlusion and glow ---------- */
async function loadFX(){
  await loadPost();if(L$.GTAO)return;const ex=(p)=>import(CDN+'/examples/jsm/'+p+'/+esm');
  const [ga,ub]=await Promise.all([ex('postprocessing/GTAOPass.js'),ex('postprocessing/UnrealBloomPass.js')]);L$.GTAO=ga.GTAOPass;L$.Bloom=ub.UnrealBloomPass;
}
const fxOn=()=>st&&(+st.set.ao||+st.set.bloom)&&L$.GTAO;
function fxPasses(comp,cam,w,h,opt){
  const s=st.set;comp.addPass(new L$.RenderPass(st.scene,cam));
  if(+s.ao){const g=new L$.GTAO(st.scene,cam,w,h);g.blendIntensity=Math.max(0,Math.min(2,+s.aoI||1));try{g.updateGtaoMaterial({radius:0.6,distanceFallOff:1,thickness:1.2});g.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:6,rings:2,samples:16})}catch(e){}comp.addPass(g)}
  if(opt&&opt.dof)comp.addPass(opt.dof);
  if(+s.bloom)comp.addPass(new L$.Bloom(new T.Vector2(w,h),+s.bloomS||0.6,0.4,+s.bloomT||0.85));
  comp.addPass(new L$.OutputPass());return comp;
}
function fxViewport(){
  if(!fxOn())return false;const r=st.renderer,sz=r.getSize(new T.Vector2()),pr=r.getPixelRatio(),key=[sz.x,sz.y,pr,st.set.ao,st.set.aoI,st.set.bloom,st.set.bloomS,st.set.bloomT].join('|');
  if(st.fxKey!==key||!st.fx){if(st.fx)try{st.fx.dispose()}catch(e){}const c=new L$.EffectComposer(r);c.setPixelRatio(pr);c.setSize(sz.x,sz.y);fxPasses(c,st.cam,sz.x*pr,sz.y*pr);st.fx=c;st.fxKey=key}
  st.fx.render();return true;
}
async function loadPost(){
  if(L$.Bokeh)return;const ex=(p)=>import(CDN+'/examples/jsm/'+p+'/+esm');
  const [ec,rp,bp,op]=await Promise.all([ex('postprocessing/EffectComposer.js'),ex('postprocessing/RenderPass.js'),ex('postprocessing/BokehPass.js'),ex('postprocessing/OutputPass.js')]);
  L$.EffectComposer=ec.EffectComposer;L$.RenderPass=rp.RenderPass;L$.Bokeh=bp.BokehPass;L$.OutputPass=op.OutputPass;
}
// zoom limits follow the size of the scene, so you can't scroll out into empty space and lose everything
let saneN=0;
function keepCamSane(){
  const c=st.cam,o=st.orbit;
  if(![c.position.x,c.position.y,c.position.z,o.target.x,o.target.y,o.target.z].every(Number.isFinite)){o.target.set(0,0.6,0);c.position.set(4.5,3.4,6.5);c.up.set(0,1,0)}
  if(saneN--<=0){saneN=30;const box=new T.Box3(),b=new T.Box3(),fine=(v)=>Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z);
    for(const x of userObjects()){if(!fine(x.position))x.position.set(0,0,0);if(!fine(x.quaternion)||!Number.isFinite(x.quaternion.w))x.quaternion.set(0,0,0,1);if(!fine(x.scale))x.scale.set(1,1,1);b.makeEmpty().expandByObject(x);if(!b.isEmpty()&&fine(b.min)&&fine(b.max))box.union(b)}
    let rad=box.isEmpty()?3:Math.max(1,box.getBoundingSphere(new T.Sphere()).radius+box.getCenter(new T.Vector3()).length());if(!(rad<1e7))rad=1e7;const sh=Math.min(26,Math.max(6,rad*.8));for(const l of userObjects())if(l.isDirectionalLight&&l.shadow&&Math.abs(l.shadow.camera.right-sh)>sh*.12){const q=l.shadow.camera;q.left=q.bottom=-sh;q.right=q.top=sh;q.near=sh>6?-sh*2:.1;q.far=40+sh*2;q.updateProjectionMatrix();if(l.shadow.map){l.shadow.map.dispose();l.shadow.map=null}l.shadow.mapSize.set(sh>9?4096:2048,sh>9?4096:2048)}
    o.maxDistance=Math.max(60,rad*8);const far=Math.max(500,o.maxDistance*3+rad*4);if(c.far!==far){c.far=far;c.updateProjectionMatrix()}}
  const d=c.position.distanceTo(o.target);if(d>o.maxDistance*1.01){c.position.sub(o.target).setLength(o.maxDistance).add(o.target)}
  if(o.target.length()>o.maxDistance*2)o.target.setLength(o.maxDistance*2);
}
function frameAll(){const s=st.sel,m=userObjects().filter(o=>info(o).kind==='mesh'||info(o).kind==='group');st.sel=m.length?m:[];focusSel();st.sel=s;if(!userObjects().length){st.orbit.target.set(0,0.6,0);st.cam.position.set(4.5,3.4,6.5)}}
/* side bars: fold away (T / N, or the panel buttons), drag the inner edge to resize; remembered */
function sideLayout(){let L=null;try{L=JSON.parse(localStorage.getItem('sup3dLayout')||'null')}catch(e){}const small=innerWidth<1500;return Object.assign({L:{open:!small,w:220},R:{open:true,w:small?270:290}},L||{})}
function setupSidebars(){
  const lay=sideLayout(),q2=(sel)=>st.win.querySelector(sel);
  const apply=()=>{for(const k of ['L','R']){const el=q2('#s3'+k);if(!el)continue;const o=lay[k];el.classList.toggle('folded',!o.open);el.style.width=o.open?Math.max(160,Math.min(520,o.w|0))+'px':''}
    try{localStorage.setItem('sup3dLayout',JSON.stringify(lay))}catch(e){}};
  st.toggleSide=(k)=>{lay[k].open=!lay[k].open;apply()};
  st.win.querySelectorAll('[data-fold],[data-rail]').forEach(b=>b.onclick=()=>st.toggleSide(b.dataset.fold||b.dataset.rail));
  st.win.querySelectorAll('[data-rz]').forEach(h=>h.addEventListener('pointerdown',e=>{
    const k=h.dataset.rz,el=q2('#s3'+k),x0=e.clientX,w0=el.getBoundingClientRect().width;h.setPointerCapture(e.pointerId);el.classList.add('sizing');
    const mv=(ev)=>{lay[k].w=Math.max(160,Math.min(520,w0+(k==='L'?ev.clientX-x0:x0-ev.clientX)));apply()};
    const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);el.classList.remove('sizing')};
    h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up)}));
  apply();
}
/* only the picture: the panels step aside and come back as they were */
function bigView(on){if(!st)return;st.big=on==null?!st.big:!!on;st.win.classList.toggle('s3-big',st.big);const b=q('#s3Big');if(b){b.innerHTML=ico(st.big?'minimize-2':'maximize-2')+(st.big?'<span>Panels</span>':'');b.title=st.big?'Bring the panels back (Shift+Space)':'Only the picture: hide all panels (Shift+Space)'}resize()}
// the camera that is on the air at this frame
function sceneCam(){return HOOK.cam?HOOK.cam():userObjects().find(o=>info(o).kind==='camera')}
function resize(){
  if(!st)return;const box=st.view,w=Math.max(10,box.clientWidth),h=Math.max(10,box.clientHeight);
  st.renderer.setSize(w,h,false);st.cam.aspect=w/h;st.cam.updateProjectionMatrix();wake();
}
let raf=0,lastT=0,seen=0,drawnT=0;
/* When nothing moves and nobody touches anything, the picture stays as it is and the device can rest.
   Four times a second it is drawn all the same, should something have changed unnoticed. */
const wake=()=>{if(st)st.touch=performance.now()};
const WAKES=['pointermove','pointerdown','pointerup','wheel','keydown','keyup','input','change','click','dragover','drop','touchmove'];
function due(t){
  let s=0,k=1;const c=st.lookThrough&&sceneCam()||st.cam,add=(o)=>{k=k*1.013+.71;if(k>900)k-=899;const p=o.position,q=o.quaternion,z=o.scale;s+=k*(p.x*1.1+p.y*2.3+p.z*3.7+q.x*5.1+q.y*6.7+q.z*7.9+q.w*8.3+z.x*9.1+z.y*10.3+z.z*11.9);const g=o.geometry;if(g&&g.attributes)for(const n in g.attributes)s+=k*(g.attributes[n].version||0);const u=o.userData.u;if(u&&u.hT&&u.hT.value)s+=k*u.hT.value.version};
  add(c);s+=(c.fov||0)*13.7+(c.zoom||1)*17.9;st.root.traverseVisible(add);const same=s===seen;seen=s;
  st.resting=same&&!st.playing&&!st.giz.dragging&&!st.gizBusy&&!(st.ext&&(st.ext.frame||st.ext.id==='simlive'))&&t-(st.touch||0)>1500;if(st.resting&&t>=drawnT&&t-drawnT<240)return false;drawnT=t;return true}
function loop(t){
  if(!st)return;raf=requestAnimationFrame(loop);if(st.win.style.display==='none'||st.paused){lastT=0;return}
  const now=st.playing&&HOOK.clock?HOOK.clock():null; // with sound the pictures follow the clock
  if(now!=null){if(now!==st.frame){st.frame=now;applyFrame(now);syncTime();if(!st)return}st.acc=0}
  else if(st.playing){st.acc=(st.acc||0)+(lastT?(t-lastT)/1000:0);const step=1/(+st.set.fps||24);let n=0;while(st&&st.playing&&st.acc>=step){if(HOOK.hold&&HOOK.hold()||n++>4){st.acc=0;break}st.acc-=step;st.frame=(st.frame+1)%st.set.frames;applyFrame(st.frame);syncTime()}if(!st)return}
  const fdt=lastT?(t-lastT)/1000:0;lastT=t;keepCamSane();st.orbit.update();
  for(const g of HOOK.tick||[])try{g(fdt)}catch(e){console.warn(e)}
  try{jigStep(fdt)}catch(e){console.warn(e)}
  if(st.ext&&st.ext.frame)try{st.ext.frame(fdt)}catch(e){console.warn(e)}
  if(!due(t))return;
  // camera frustum preview + selection boxes
  for(const b of st.boxes){const o=b.object;if(!o||!rigOf(o)){b.update();continue}o.traverse(m=>{const g=m.isMesh&&!m.userData.helper&&m.geometry,v=g&&g.attributes.position&&g.attributes.position.version;if(g&&g.userData.boxV!==v){g.userData.boxV=v;g.computeBoundingBox()}});const x=visBox(o,new T.Box3());if(x.isEmpty()){b.update();continue}const l=x.min,h=x.max,P=b.geometry.attributes.position;[[h.x,h.y,h.z],[l.x,h.y,h.z],[l.x,l.y,h.z],[h.x,l.y,h.z],[h.x,h.y,l.z],[l.x,h.y,l.z],[l.x,l.y,l.z],[h.x,l.y,l.z]].forEach((p,i)=>P.setXYZ(i,...p));P.needsUpdate=true;b.geometry.computeBoundingSphere()}
  const sc=st.lookThrough&&sceneCam();st.inLoop=true;st.frames=(st.frames||0)+1;
  try{
  if(sc){// frame the shot at the document's shape, like a camera viewfinder
    const r=st.renderer,sz=r.getSize(new T.Vector2()),[ow,oh]=outSize(),a=ow/oh;let vw=sz.x,vh=sz.x/a;if(vh>sz.y){vh=sz.y;vw=sz.y*a}const vx=(sz.x-vw)/2,vy=(sz.y-vh)/2;
    r.setScissorTest(false);r.setClearColor(0x0b0c0f,1);r.clear();r.setClearColor(0x000000,0);
    r.setViewport(vx,vy,vw,vh);r.setScissor(vx,vy,vw,vh);r.setScissorTest(true);sc.aspect=a;sc.updateProjectionMatrix();
    const bg=st.scene.background;if(+st.set.bg2d&&st.bg2dTex)st.scene.background=st.bg2dTex;
    r.render(st.scene,sc);st.scene.background=bg;r.setScissorTest(false);r.setViewport(0,0,sz.x,sz.y);
  }else if(!fxViewport())st.renderer.render(st.scene,st.cam);
  }finally{st.inLoop=false}
  try{drawAxis()}catch(e){}
}

/* ================= selection & gizmo ================= */
function select(list,add){
  if(st.pose&&!(list.length===1&&list[0]===st.pose.rig)){weightView(false);const r=st.pose.rig;st.pose=null;if(r.parent)rigBuild(r)}
  if(!add)st.sel=[];
  for(const o of list){const i=st.sel.indexOf(o);if(i>=0&&add)st.sel.splice(i,1);else if(i<0)st.sel.push(o)}
  if(st.ext&&st.ext.select){if(st.ext.select()===false)extExit(true)}else if(st.ext&&!st.ext.gizmo)extExit(true);
  attachGizmo();try{rigShowBones()}catch(e){}refreshUI();
}
function attachGizmo(){
  st.giz.detach();for(const b of st.boxes)st.scene.remove(b);st.boxes=[];
  if(st.pose){if(st.pose.ik&&st.ikProxy){st.giz.attach(st.ikProxy);return}const j=st.pose.bone&&rigRT(st.pose.rig)&&rigRT(st.pose.rig).map.get(st.pose.bone);if(j)st.giz.attach(j);return}
  if(st.ext&&typeof st.ext.gizmo==='function'){st.ext.gizmo();return}
  if(st.sculpt||(st.ext&&!st.ext.gizmo))return;
  if(st.edit){if(st.edit.sel.size){placePivot();st.giz.attach(st.edit.pivot)}return}
  const o=st.sel[st.sel.length-1];if(o){st.giz.attach(o)}
  for(const s of st.sel){if(info(s).kind==='mesh'||info(s).kind==='group'||info(s).kind==='rig'){const b=new T.BoxHelper(s,s===o?0xffb020:0xff7a30);b.userData.helper=true;st.scene.add(b);st.boxes.push(b)}}
}
function pickAt(e){
  const rect=st.canvas.getBoundingClientRect(),m=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
  const rc=new T.Raycaster();rc.setFromCamera(m,st.cam);
  const hits=rc.intersectObjects((looseBounds(),st.root.children),true).filter(h=>h.object.visible!==false||h.object.userData.pick);
  for(const h of hits){let o=h.object;if(o.userData.pick)return o.userData.pick;if(isHelper(o))continue;
    // pick the top-most group under root (click selects the whole imported model), Alt picks the part
    if(!e.altKey){while(o.parent&&o.parent!==st.root&&!onTop(o))o=o.parent}
    if(info(o))return o}
  return null;
}
let gizStart=null;
function onGizDown(){
  st.orbit.enabled=false;
  if(st.pose)return;
  if(st.edit){const E=st.edit;E.pivot.updateMatrixWorld();E.m0=E.pivot.matrixWorld.clone();const P=E.obj.geometry.attributes.position;E.obj.updateMatrixWorld();E.start=new Map();for(const i of E.sel)E.start.set(i,new T.Vector3(P.getX(i),P.getY(i),P.getZ(i)).applyMatrix4(E.obj.matrixWorld));
    E.soft=null;if(st.prop.on){const n=P.count,ws=[],sel=[...E.start.values()];E.dmin=new Float32Array(n).fill(Infinity);E.wstart=new Array(n);const v=new T.Vector3();
      const step=Math.max(1,Math.floor(sel.length/400));for(let i=0;i<n;i++){if(E.sel.has(i))continue;v.set(P.getX(i),P.getY(i),P.getZ(i)).applyMatrix4(E.obj.matrixWorld);let d=Infinity;for(let k=0;k<sel.length;k+=step){const q=sel[k].distanceTo(v);if(q<d)d=q}E.dmin[i]=d;E.wstart[i]=v.clone()}
      E.soft=propWeights(E);propRing(true)}
    return}
  const a=st.giz.object;if(!a)return;a.updateMatrixWorld();gizStart={a,m0:a.matrixWorld.clone(),others:st.sel.filter(o=>o!==a).map(o=>{o.updateMatrixWorld();return {o,m:o.matrixWorld.clone()}})};
}
function onGizChange(){
  if(st.ext&&st.ext.giz){st.ext.giz('change');return}
  if(st.pose){if(st.pose.ik)ikSolve();else poseFromGizmo();return}
  if(st.edit&&st.edit.start){const E=st.edit;E.pivot.updateMatrixWorld();const D=E.pivot.matrixWorld.clone().multiply(E.m0.clone().invert()),inv=E.obj.matrixWorld.clone().invert(),P=E.obj.geometry.attributes.position;
    for(const [i,w] of E.start){const v=w.clone().applyMatrix4(D).applyMatrix4(inv);P.setXYZ(i,v.x,v.y,v.z)}
    if(E.soft){for(let i=0;i<E.soft.length;i++){const f=E.soft[i];if(!f)continue;const w=E.wstart[i],moved=w.clone().applyMatrix4(D),v=w.clone().lerp(moved,f).applyMatrix4(inv);P.setXYZ(i,v.x,v.y,v.z)}propRing(true)}
    P.needsUpdate=true;calcNormals(E.obj.geometry);E.obj.geometry.computeBoundingSphere();E.obj.geometry.computeBoundingBox();drawOverlay();return}
  if(!gizStart)return;const a=gizStart.a;a.updateMatrixWorld();const D=a.matrixWorld.clone().multiply(gizStart.m0.clone().invert());
  for(const {o,m} of gizStart.others){const w=D.clone().multiply(m);const pinv=o.parent.matrixWorld.clone().invert();w.premultiply(pinv);w.decompose(o.position,o.quaternion,o.scale)}
  syncProps();
}
function onGizUp(){
  if(st.ext&&st.ext.giz){st.orbit.enabled=true;gizStart=null;st.ext.giz('up');return}
  st.orbit.enabled=true;
  if(st.pose){if(st.pose.ik)ikSolve();else poseFromGizmo();if(st.autoKey)setKey(st.pose.rig,st.frame,true);commit('Pose');drawProps();return}
  if(st.edit){propRing(false);if(st.edit.start){st.edit.start=null;st.edit.soft=null;markEdited(st.edit.obj);rebuildTopology();drawOverlay();commit('Edit mesh')}return}
  if(st.autoKey)for(const o of st.sel)setKey(o,st.frame,true);
  gizStart=null;commit('Transform');refreshUI();
}

/* ================= base geometry (what you edit) vs. what you see ================= */
/* Normals that stay smooth across texture seams and sharp at the model's own hard edges: points that share a place and a
   direction in the file are shaded as one (g.userData.weld says which belong together). */
let nBuf=null;
function calcNormals(g){
  const P=g.attributes.position,w=g.userData&&g.userData.weld,n=P?P.count:0;if(!w||w.length!==n||!(P.array instanceof Float32Array)||P.isInterleavedBufferAttribute)return g.computeVertexNormals();
  const p=P.array,I=g.index?g.index.array:null,m=I?I.length:n;if(!nBuf||nBuf.length<n*3)nBuf=new Float32Array(n*3);const A=nBuf;A.fill(0,0,n*3);
  /* each face counts at a corner by its angle there, the way modeling programs do it: broad, flat sides stay flat beside a bevel */
  const fine=m<240000;for(let f=0;f+2<m;f+=3){const a=I?I[f]:f,b=I?I[f+1]:f+1,c=I?I[f+2]:f+2,ax=p[a*3],ay=p[a*3+1],az=p[a*3+2],ux=p[b*3]-ax,uy=p[b*3+1]-ay,uz=p[b*3+2]-az,vx=p[c*3]-ax,vy=p[c*3+1]-ay,vz=p[c*3+2]-az,x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;
    if(fine){const l=Math.sqrt(x*x+y*y+z*z);if(!(l>0))continue;const wa=Math.atan2(l,ux*vx+uy*vy+uz*vz)/l,wb=Math.atan2(l,ux*(ux-vx)+uy*(uy-vy)+uz*(uz-vz))/l,wc=Math.PI/l-wa-wb;let k=w[a]*3;A[k]+=x*wa;A[k+1]+=y*wa;A[k+2]+=z*wa;k=w[b]*3;A[k]+=x*wb;A[k+1]+=y*wb;A[k+2]+=z*wb;k=w[c]*3;A[k]+=x*wc;A[k+1]+=y*wc;A[k+2]+=z*wc;continue}
    let k=w[a]*3;A[k]+=x;A[k+1]+=y;A[k+2]+=z;k=w[b]*3;A[k]+=x;A[k+1]+=y;A[k+2]+=z;k=w[c]*3;A[k]+=x;A[k+1]+=y;A[k+2]+=z}
  let N=g.attributes.normal;if(!N||N.count!==n||!(N.array instanceof Float32Array)){N=new T.BufferAttribute(new Float32Array(n*3),3);g.setAttribute('normal',N)}const o=N.array;
  for(let i=0;i<n;i++){const k=w[i]*3,x=A[k],y=A[k+1],z=A[k+2],l=Math.sqrt(x*x+y*y+z*z)||1;o[i*3]=x/l;o[i*3+1]=y/l;o[i*3+2]=z/l}N.needsUpdate=true;
}
function getBase(o){return o.userData.base||o.geometry}
/* a body moved by bones or physics has outgrown its old bounds: a click asks for new ones first */
function looseBounds(){for(const o of userObjects())if(o.userData.jig&&o.geometry){o.geometry.boundingBox=null;o.geometry.boundingSphere=null}}
function setBase(o,g){const old=getBase(o);o.userData.base=g;if(old&&old!==g&&old!==o.geometry)try{old.dispose()}catch(e){}reeval(o)}
function reeval(o){
  if(st&&st.sculpt&&st.sculpt.obj===o&&st.sculpt.shape)return;
  if(st&&((st.edit&&st.edit.obj===o)||(st.sculpt&&st.sculpt.obj===o))){o.geometry=getBase(o);return}
  const g=window.__s3dEval?window.__s3dEval(o,getBase(o)):getBase(o);
  if(o.geometry!==g&&o.geometry!==getBase(o))try{o.geometry.dispose()}catch(e){}
  o.geometry=g;
}

/* ================= edit mode ================= */
// selection lives on vertices (actual indices, coincident ones together); edges and faces are derived
function markEdited(o){const R=info(o);if(R.prim){R.prim=null;R.params=null}}
const EM={vert:'Vertex',edge:'Edge',face:'Face'};
function enterEdit(){
  const o=st.sel[st.sel.length-1];if(!o||info(o).kind!=='mesh'){toast('Select a mesh to edit its points, edges and faces');return}
  extExit(true);exitSculpt(true);exitEdit(true);
  o.userData.base=toIndexed(getBase(o));o.geometry=o.userData.base;
  const pivot=new T.Object3D();pivot.userData.helper=true;st.scene.add(pivot);
  st.edit={obj:o,sel:new Set(),pivot,sm:st.editSM||'vert',amount:st.editAmount||0.25};
  rebuildTopology();drawOverlay();
  st.giz.detach();refreshUI();supHint('Edit mode · 1 vertex · 2 edge · 3 face · E extrude · I inset · Ctrl+B bevel · Ctrl+R loop cut · right-click for more');
}
function exitEdit(silent){
  if(!st||!st.edit)return;const E=st.edit,o=E.obj;
  for(const k of ['points','wire','faceOv','loopOv','propRing'])if(E[k]){(E[k].parent||st.scene).remove(E[k]);try{E[k].geometry.dispose()}catch(e){}}
  st.scene.remove(E.pivot);st.edit=null;
  try{o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere()}catch(e){}
  reeval(o);
  if(!silent){attachGizmo();refreshUI()}
}
function geomOf(E){return E.obj.geometry}
function rebuildTopology(){
  const E=st.edit,g=geomOf(E),P=g.attributes.position,I=g.index.array,n=P.count;
  // coincident vertices form one group (seams keep separate indices but move together)
  const map=new Map();E.groupOf=new Int32Array(n);E.groups=[];
  for(let i=0;i<n;i++){const k=P.getX(i).toFixed(4)+','+P.getY(i).toFixed(4)+','+P.getZ(i).toFixed(4);let gi=map.get(k);if(gi==null){gi=E.groups.length;map.set(k,gi);E.groups.push([])}E.groups[gi].push(i);E.groupOf[i]=gi}
  // triangles, normals, edges (by group); hide quad diagonals like Blender
  const tri=[],nrm=[];const v=(i)=>[P.getX(i),P.getY(i),P.getZ(i)];
  for(let f=0;f<I.length;f+=3){tri.push([I[f],I[f+1],I[f+2]]);const a=v(I[f]),b=v(I[f+1]),c=v(I[f+2]);nrm.push(unit(cross(sub(b,a),sub(c,a))))}
  const edges=new Map(),ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
  tri.forEach((t,ti)=>{for(let k=0;k<3;k++){const ga=E.groupOf[t[k]],gb=E.groupOf[t[(k+1)%3]];if(ga===gb)continue;const K=ek(ga,gb);let e=edges.get(K);if(!e){e={a:Math.min(ga,gb),b:Math.max(ga,gb),tris:[]};edges.set(K,e)}e.tris.push(ti)}});
  const len=(e)=>{const p=v(E.groups[e.a][0]),q=v(E.groups[e.b][0]);return Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2])};
  const longest=(ti)=>{const t=tri[ti];let best=null,bl=-1;for(let k=0;k<3;k++){const ga=E.groupOf[t[k]],gb=E.groupOf[t[(k+1)%3]];const e=edges.get(ek(ga,gb));if(!e)continue;const l=len(e);if(l>bl){bl=l;best=e}}return best};
  E.partner=new Int32Array(tri.length).fill(-1);
  for(const e of edges.values()){
    e.diag=false;
    if(e.tris.length===2){const [t1,t2]=e.tris;if(dot(nrm[t1],nrm[t2])>0.9995&&longest(t1)===e&&longest(t2)===e){e.diag=true;E.partner[t1]=t2;E.partner[t2]=t1}}
  }
  E.tri=tri;E.nrm=nrm;E.edges=[...edges.values()];E.edgeMap=edges;E.ek=ek;
}
const gSel=(E,gi)=>E.sel.has(E.groups[gi][0]);
function selGroup(E,gi,on){for(const i of E.groups[gi])on?E.sel.add(i):E.sel.delete(i)}
function drawOverlay(){
  const E=st.edit;if(!E)return;const P=geomOf(E).attributes.position,o=E.obj;
  const gp=(gi)=>{const i=E.groups[gi][0];return [P.getX(i),P.getY(i),P.getZ(i)]};
  // edges
  const vis=E.edges.filter(e=>!e.diag),lp=new Float32Array(vis.length*6),lc=new Float32Array(vis.length*6);
  vis.forEach((e,k)=>{const a=gp(e.a),b=gp(e.b),on=gSel(E,e.a)&&gSel(E,e.b);lp.set(a,k*6);lp.set(b,k*6+3);const c=on?[1,0.6,0.1]:[0.05,0.06,0.08];lc.set(c,k*6);lc.set(c,k*6+3)});
  if(!E.wire){E.wire=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.9,depthTest:true}));E.wire.userData.helper=true;E.wire.renderOrder=9;o.add(E.wire)}
  E.wire.geometry.setAttribute('position',new T.BufferAttribute(lp,3));E.wire.geometry.setAttribute('color',new T.BufferAttribute(lc,3));E.wire.geometry.computeBoundingSphere();
  // points (vertex mode)
  const pos=new Float32Array(E.groups.length*3),col=new Float32Array(E.groups.length*3);
  E.groups.forEach((arr,gi)=>{pos.set(gp(gi),gi*3);const s=gSel(E,gi);col.set(s?[1,0.6,0.1]:[0.08,0.08,0.1],gi*3)});
  if(!E.points){E.points=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:7,sizeAttenuation:false,vertexColors:true,depthTest:false}));E.points.userData.helper=true;E.points.renderOrder=10;o.add(E.points)}
  E.points.geometry.setAttribute('position',new T.BufferAttribute(pos,3));E.points.geometry.setAttribute('color',new T.BufferAttribute(col,3));E.points.geometry.computeBoundingSphere();E.points.visible=E.sm==='vert';
  // selected faces
  const fi=[];E.tri.forEach(t=>{if(E.sel.has(t[0])&&E.sel.has(t[1])&&E.sel.has(t[2]))fi.push(t[0],t[1],t[2])});
  if(!E.faceOv){E.faceOv=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:'#ff9a1a',transparent:true,opacity:0.35,depthTest:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));E.faceOv.userData.helper=true;E.faceOv.renderOrder=8;o.add(E.faceOv)}
  E.faceOv.geometry.setAttribute('position',P);E.faceOv.geometry.setIndex(fi);E.faceOv.geometry.computeBoundingSphere();
}
function placePivot(){const E=st.edit,P=geomOf(E).attributes.position,c=new T.Vector3();let n=0;E.obj.updateMatrixWorld();for(const i of E.sel){c.add(new T.Vector3(P.getX(i),P.getY(i),P.getZ(i)));n++}if(n)c.divideScalar(n);c.applyMatrix4(E.obj.matrixWorld);E.pivot.position.copy(c);E.pivot.quaternion.identity();E.pivot.scale.set(1,1,1);E.pivot.updateMatrixWorld()}
function screenOf(E,rect){const P=geomOf(E).attributes.position,v=new T.Vector3(),out=new Float32Array(E.groups.length*3);E.obj.updateMatrixWorld();
  E.groups.forEach((arr,gi)=>{v.set(P.getX(arr[0]),P.getY(arr[0]),P.getZ(arr[0])).applyMatrix4(E.obj.matrixWorld).project(st.cam);out[gi*3]=(v.x+1)/2*rect.width;out[gi*3+1]=(1-v.y)/2*rect.height;out[gi*3+2]=v.z});return out}
function nearestEdge(E,mx,my,rect,filter){
  const sp=screenOf(E,rect);let best=null,bd=10;
  for(const e of E.edges){if(e.diag||(filter&&!filter(e)))continue;const ax=sp[e.a*3],ay=sp[e.a*3+1],bx=sp[e.b*3],by=sp[e.b*3+1];if(sp[e.a*3+2]>1||sp[e.b*3+2]>1)continue;
    const vx=bx-ax,vy=by-ay,l2=vx*vx+vy*vy||1,t=Math.max(0,Math.min(1,((mx-ax)*vx+(my-ay)*vy)/l2)),d=Math.hypot(mx-ax-vx*t,my-ay-vy*t);if(d<bd){bd=d;best=e}}
  return best;
}
function editPick(e){
  const E=st.edit,rect=st.canvas.getBoundingClientRect(),mx=e.clientX-rect.left,my=e.clientY-rect.top;
  if(E.loop){applyLoopCut(mx,my,rect);return}
  const add=e.shiftKey;let hit=false;
  if(E.sm==='vert'){const sp=screenOf(E,rect);let best=-1,bd=14;for(let gi=0;gi<E.groups.length;gi++){if(sp[gi*3+2]>1)continue;const d=Math.hypot(sp[gi*3]-mx,sp[gi*3+1]-my);if(d<bd){bd=d;best=gi}}
    if(!add)E.sel.clear();if(best>=0){hit=true;selGroup(E,best,!(add&&gSel(E,best)))}}
  else if(E.sm==='edge'){const ed=nearestEdge(E,mx,my,rect);if(!add)E.sel.clear();if(ed){hit=true;const on=!(add&&gSel(E,ed.a)&&gSel(E,ed.b));selGroup(E,ed.a,on);selGroup(E,ed.b,on)}}
  else{const rc=new T.Raycaster();rc.setFromCamera(new T.Vector2(mx/rect.width*2-1,-(my/rect.height)*2+1),st.cam);const h=rc.intersectObject(E.obj,false)[0];if(!add)E.sel.clear();
    if(h&&h.faceIndex!=null){hit=true;const tis=[h.faceIndex];if(E.partner[h.faceIndex]>=0)tis.push(E.partner[h.faceIndex]);const all=tis.every(ti=>E.tri[ti].every(i=>E.sel.has(i)));const on=!(add&&all);for(const ti of tis)for(const i of E.tri[ti])selGroup(E,E.groupOf[i],on)}}
  drawOverlay();attachGizmo();refreshUI();
}
function editAll(){const E=st.edit;if(!E)return;const n=geomOf(E).attributes.position.count;if(E.sel.size===n)E.sel.clear();else for(let i=0;i<n;i++)E.sel.add(i);drawOverlay();attachGizmo();refreshUI()}
function setSM(sm){st.editSM=sm;if(st.edit){st.edit.sm=sm;drawOverlay();syncTop()}}
function replaceEditGeo(g,sel,label){
  const E=st.edit,old=geomOf(E);E.obj.userData.base=g;E.obj.geometry=g;if(old!==g)try{old.dispose()}catch(e){}
  if(sel)E.sel=sel;markEdited(E.obj);rebuildTopology();drawOverlay();attachGizmo();if(label)commit(label);refreshUI();
}
function selCentroid(E,set){const P=geomOf(E).attributes.position,c=[0,0,0];let n=0;for(const i of set){c[0]+=P.getX(i);c[1]+=P.getY(i);c[2]+=P.getZ(i);n++}return n?c.map(v=>v/n):c}
function editExtrude(){
  const E=st.edit;if(!E||!E.sel.size)return toast('Select faces (or edges) to extrude');
  let r=extrudeSel(geomOf(E),E.sel,0.25);
  if(!r)r=extrudeEdges(geomOf(E),E);
  if(!r)return toast('Select whole faces, or edges on an open border, to extrude');
  replaceEditGeo(r.g,r.sel,'Extrude');st.giz.setMode('translate');syncTop();supHint('Extruded — drag the arrows to pull it');
}
// edges → new faces (for open borders: a plane's edge, a cut hole)
function extrudeEdges(g,E){
  const es=E.edges.filter(e=>!e.diag&&gSel(E,e.a)&&gSel(E,e.b));if(!es.length)return null;
  const P=g.attributes.position,U=g.attributes.uv,I=Array.from(g.index.array),pos=[],uvs=[];for(let i=0;i<P.count;i++){pos.push([P.getX(i),P.getY(i),P.getZ(i)]);uvs.push(U?[U.getX(i),U.getY(i)]:[0,0])}
  const dup=new Map(),nv=(gi)=>{if(!dup.has(gi)){const i=E.groups[gi][0];pos.push(pos[i].slice());uvs.push(uvs[i].slice());dup.set(gi,pos.length-1)}return dup.get(gi)};
  for(const e of es){const t=E.tri[e.tris[0]];// keep the winding of the face it borders
    let a=E.groups[e.a][0],b=E.groups[e.b][0];if(t){for(let k=0;k<3;k++){if(E.groupOf[t[k]]===e.a&&E.groupOf[t[(k+1)%3]]===e.b){[a,b]=[E.groups[e.b][0],E.groups[e.a][0]]}}}
    const a2=nv(E.groupOf[a]),b2=nv(E.groupOf[b]);I.push(a,b,b2,a,b2,a2)}
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos.flat(),3));out.setAttribute('uv',new T.Float32BufferAttribute(uvs.flat(),2));out.setIndex(I);out.computeVertexNormals();
  return {g:out,sel:new Set(dup.values())};
}
function scaleSelTo(g,set,c,k){const P=g.attributes.position;for(const i of set){P.setXYZ(i,c[0]+(P.getX(i)-c[0])*k,c[1]+(P.getY(i)-c[1])*k,c[2]+(P.getZ(i)-c[2])*k)}P.needsUpdate=true;g.computeVertexNormals()}
function editInset(){
  const E=st.edit;if(!E||!E.sel.size)return toast('Select faces to inset');
  const c=selCentroid(E,E.sel);const r=extrudeSel(geomOf(E),E.sel,0);if(!r)return toast('Select whole faces to inset');
  scaleSelTo(r.g,r.sel,c,1-E.amount);replaceEditGeo(r.g,r.sel,'Inset');st.giz.setMode('scale');syncTop();toast('Inset — scale (S) or move (G) the new face');
}
function editBevel(){
  const E=st.edit;if(!E||!E.sel.size)return toast('Select faces to bevel their edges');
  const g=geomOf(E),P=g.attributes.position,c=selCentroid(E,E.sel);let rr=0,n=0;for(const i of E.sel){rr+=Math.hypot(P.getX(i)-c[0],P.getY(i)-c[1],P.getZ(i)-c[2]);n++}rr/=Math.max(1,n);
  const w=rr*E.amount*0.6;const r=extrudeSel(g,E.sel,w);if(!r)return toast('Select whole faces to bevel (or use the Bevel modifier for every edge)');
const P2=r.g.attributes.position;let cc=[0,0,0],m=0;for(const i of r.sel){cc[0]+=P2.getX(i);cc[1]+=P2.getY(i);cc[2]+=P2.getZ(i);m++}cc=cc.map(v=>v/Math.max(1,m));
  scaleSelTo(r.g,r.sel,cc,1-E.amount*0.6);replaceEditGeo(r.g,r.sel,'Bevel');toast('Bevelled');
}
function midSubdivide(g0){ // split every triangle in four without smoothing (keeps the shape)
  const g=g0.index?g0:toIndexed(g0),P=g.attributes.position,U=g.attributes.uv,I=g.index.array,pos=[],uv=[];
  for(let i=0;i<P.count;i++){pos.push(P.getX(i),P.getY(i),P.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0)}
  const mid=new Map(),m=(a,b)=>{const K=a<b?a+'_'+b:b+'_'+a;let v=mid.get(K);if(v==null){v=pos.length/3;for(let k=0;k<3;k++)pos.push((pos[a*3+k]+pos[b*3+k])/2);uv.push((uv[a*2]+uv[b*2])/2,(uv[a*2+1]+uv[b*2+1])/2);mid.set(K,v)}return v};
  const idx=[];for(let f=0;f<I.length;f+=3){const a=I[f],b=I[f+1],c=I[f+2],ab=m(a,b),bc=m(b,c),ca=m(c,a);idx.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)}
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));out.setIndex(idx);out.computeVertexNormals();return out;
}
function editSubdivide(smooth){const E=st.edit;if(!E)return subdiv();if(geomOf(E).attributes.position.count>80000)return toast('That mesh is already very detailed');const g=smooth?subdivide(geomOf(E)):midSubdivide(geomOf(E));replaceEditGeo(g,new Set(),smooth?'Smooth subdivide':'Subdivide')}
function editMerge(mode){
  const E=st.edit;if(!E)return;const g=geomOf(E),P=g.attributes.position;
  if(mode==='center'){if(E.sel.size<2)return toast('Select two or more points to merge');const c=selCentroid(E,E.sel);for(const i of E.sel)P.setXYZ(i,c[0],c[1],c[2])}
  else{const tol=Math.max(1e-4,(g.boundingSphere?g.boundingSphere.radius:1)*0.002),targets=E.sel.size?[...E.sel]:[...Array(P.count).keys()];const grid=new Map(),key=(x,y,z)=>Math.round(x/tol)+','+Math.round(y/tol)+','+Math.round(z/tol);
    for(const i of targets){const k=key(P.getX(i),P.getY(i),P.getZ(i));if(grid.has(k)){const j=grid.get(k);P.setXYZ(i,P.getX(j),P.getY(j),P.getZ(j))}else grid.set(k,i)}}
  // drop triangles that collapsed
  const I=g.index.array,keep=[],same=(a,b)=>Math.abs(P.getX(a)-P.getX(b))<1e-6&&Math.abs(P.getY(a)-P.getY(b))<1e-6&&Math.abs(P.getZ(a)-P.getZ(b))<1e-6;
  for(let f=0;f<I.length;f+=3){const a=I[f],b=I[f+1],c=I[f+2];if(same(a,b)||same(b,c)||same(c,a))continue;keep.push(a,b,c)}
  const out=g.clone();out.setIndex(keep);out.attributes.position.needsUpdate=true;out.computeVertexNormals();replaceEditGeo(out,mode==='center'?E.sel:new Set(),mode==='center'?'Merge at centre':'Merge by distance');
}
function editDelete(){const E=st.edit;if(!E||!E.sel.size)return;replaceEditGeo(deleteSel(geomOf(E),E.sel),new Set(),'Delete')}

/* ---------- loop cut (Ctrl+R) ---------- */
// quads = pairs of triangles sharing a hidden diagonal; a ring runs across opposite sides of quads
function quadsOf(E){
  if(E._quads)return E._quads;const quads=[],side=new Map(),done=new Set();
  E.tri.forEach((t,ti)=>{const pj=E.partner[ti];if(pj<0||done.has(ti))return;done.add(ti);done.add(pj);const u=E.tri[pj];
    // loop order following t's winding, with u's extra corner between the diagonal ends
    const shared=t.filter(i=>u.some(j=>E.groupOf[j]===E.groupOf[i]));const extra=u.find(j=>!t.some(i=>E.groupOf[i]===E.groupOf[j]));if(shared.length!==2||extra==null)return;
    let k=0;while(!(shared.includes(t[k])&&shared.includes(t[(k+1)%3])))k++;
    const loop=[t[(k+1)%3],t[(k+2)%3],t[k]];// shared edge is t[k]→t[k+1]; insert extra after t[k]
    const q=[loop[0],loop[1],loop[2],extra];// order: t[k+1], t[k+2], t[k], extra → wait: walk t from k+1
    quads.push({c:q,tris:[ti,pj]});});
  quads.forEach((q,qi)=>{for(let s=0;s<4;s++){const a=E.groupOf[q.c[s]],b=E.groupOf[q.c[(s+1)%4]];const K=E.ek(a,b);if(!side.has(K))side.set(K,[]);side.get(K).push([qi,s])}});
  E._quads={quads,side};return E._quads;
}
function ringFrom(E,edge){
  const {quads,side}=quadsOf(E),K=E.ek(edge.a,edge.b),start=side.get(K);if(!start||!start.length)return null;
  const out=[],seen=new Set();
  const walk=(qi,s)=>{while(qi!=null&&!seen.has(qi)){seen.add(qi);out.push([qi,s]);const q=quads[qi],os=(s+2)%4,a=E.groupOf[q.c[os]],b=E.groupOf[q.c[(os+1)%4]];const nx=(side.get(E.ek(a,b))||[]).find(([j])=>j!==qi);if(!nx)break;qi=nx[0];s=nx[1]}};
  walk(start[0][0],start[0][1]);if(start[1]&&!seen.has(start[1][0]))walk(start[1][0],start[1][1]);
  return out;
}
function loopPreview(mx,my,rect){
  const E=st.edit;if(!E||!E.loop)return;const ed=nearestEdge(E,mx,my,rect,(e)=>quadsOf(E).side.has(E.ek(e.a,e.b)));
  if(E.loopOv){E.obj.remove(E.loopOv);E.loopOv.geometry.dispose();E.loopOv=null}
  E.loopEdge=ed;if(!ed)return;const ring=ringFrom(E,ed);if(!ring)return;const P=geomOf(E).attributes.position,pts=[];
  const mp=(i,j)=>[(P.getX(i)+P.getX(j))/2,(P.getY(i)+P.getY(j))/2,(P.getZ(i)+P.getZ(j))/2];
  for(const [qi,s] of ring){const q=quadsOf(E).quads[qi].c;pts.push(...mp(q[s],q[(s+1)%4]),...mp(q[(s+2)%4],q[(s+3)%4]))}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));E.loopOv=new T.LineSegments(g,new T.LineBasicMaterial({color:'#ffd23f',depthTest:false}));E.loopOv.userData.helper=true;E.loopOv.renderOrder=11;E.obj.add(E.loopOv);
}
function applyLoopCut(mx,my,rect){
  const E=st.edit;loopPreview(mx,my,rect);const ed=E.loopEdge;if(!ed){return toast('Hover an edge on a four-sided face')}
  const ring=ringFrom(E,ed);if(!ring)return;const g=geomOf(E),P=g.attributes.position,U=g.attributes.uv,pos=[],uv=[];
  for(let i=0;i<P.count;i++){pos.push(P.getX(i),P.getY(i),P.getZ(i));uv.push(U?U.getX(i):0,U?U.getY(i):0)}
  const mids=new Map(),mid=(a,b)=>{const K=a<b?a+'_'+b:b+'_'+a;let v=mids.get(K);if(v==null){v=pos.length/3;for(let k=0;k<3;k++)pos.push((pos[a*3+k]+pos[b*3+k])/2);uv.push((uv[a*2]+uv[b*2])/2,(uv[a*2+1]+uv[b*2+1])/2);mids.set(K,v)}return v};
  const drop=new Set(),add=[],newSel=new Set(),{quads}=quadsOf(E);
  for(const [qi,s] of ring){const q=quads[qi],c=[0,1,2,3].map(k=>q.c[(s+k)%4]);// c0→c1 is the cut side, c2→c3 the opposite side
    const m01=mid(c[0],c[1]),m23=mid(c[2],c[3]);newSel.add(m01);newSel.add(m23);
    for(const ti of q.tris)drop.add(ti);
    add.push(c[0],m01,m23, c[0],m23,c[3], m01,c[1],c[2], m01,c[2],m23)}
  const I=[];E.tri.forEach((t,ti)=>{if(!drop.has(ti))I.push(...t)});I.push(...add);
  const out=new T.BufferGeometry();out.setAttribute('position',new T.Float32BufferAttribute(pos,3));out.setAttribute('uv',new T.Float32BufferAttribute(uv,2));out.setIndex(I);out.computeVertexNormals();
  E.loop=false;if(E.loopOv){E.obj.remove(E.loopOv);E.loopOv=null}E._quads=null;
  replaceEditGeo(out,newSel,'Loop cut');st.giz.setMode('translate');syncTop();toast('Loop cut — slide it with the arrows');
}
function startLoopCut(){const E=st.edit;if(!E)return;E.loop=true;E._quads=null;supHint('Loop cut: hover an edge, click to cut · Esc cancels');syncTop()}

/* ---------- proportional editing ---------- */
function propWeights(E){
  const r=st.prop.r,w=new Float32Array(E.dmin.length);
  for(let i=0;i<w.length;i++){const d=E.dmin[i];if(d<r){const t=1-d/r;w[i]=t*t*(3-2*t)}}return w;
}
function propRing(show){
  const E=st.edit;if(!E)return;
  if(!show){if(E.propRing){st.scene.remove(E.propRing);E.propRing=null}return}
  if(!E.propRing){E.propRing=new T.Mesh(new T.RingGeometry(0.97,1,96),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0.6,depthTest:false,side:T.DoubleSide}));E.propRing.userData.helper=true;E.propRing.renderOrder=12;st.scene.add(E.propRing)}
  E.propRing.position.copy(E.pivot.position);E.propRing.quaternion.copy(st.cam.quaternion);E.propRing.scale.setScalar(st.prop.r);
}

/* ---------- right-click menu ---------- */
function ctxMenu(e,fromTree){
  e.preventDefault();if(!st)return;closeCtx();
  const items=st.edit?[['Extrude','E',editExtrude],['Inset','I',editInset],['Bevel faces','Ctrl+B',editBevel],['Loop cut','Ctrl+R',startLoopCut],['—'],['Subdivide','',()=>editSubdivide(false)],['Smooth subdivide','',()=>editSubdivide(true)],['Merge at centre','M',()=>editMerge('center')],['Merge by distance','',()=>editMerge('dist')],['—'],['Select all','A',editAll],['Delete','X',editDelete],['—'],[(st.prop.on?'✓ ':'')+'Proportional editing','O',toggleProp],['Done (Object mode)','Tab',()=>{exitEdit();syncTop()}]]
    :st.sculpt?[]:[...(st.sel.length?[[st.sel.some(o=>!o.visible)?'Show':'Hide','',()=>{const show=st.sel.some(o=>!o.visible);for(const o of st.sel)o.visible=show;commit(show?'Show':'Hide');refreshUI()}]]:[]),['Duplicate','Shift+D',duplicate],['Delete','X',del],['Group','Ctrl+G',group],['Ungroup','Ctrl+Shift+G',ungroup],
      ...(st.sel.length>1?[['—'],['Rename all…','',renameSel],['Align left / X min','',()=>alignSel('x','min')],['Align centres X','',()=>alignSel('x','mid')],['Align Z centres','',()=>alignSel('z','mid')],['Stack on the floor','',()=>{for(const o of selRoots())dropToGroundKeepXZ(o);commit('Drop to floor');refreshUI()}],['Distribute along X','',()=>distSel('x')],['Distribute along Z','',()=>distSel('z')]]:[]),
      ['—'],['Select all','Ctrl+A',selectAll3],['Invert selection','Ctrl+I',()=>{const all=pickable(),cur=new Set(st.sel);select(all.filter(o=>!cur.has(o)),false)}],['Clear selection','',()=>select([],false)],['—'],['Edit mode','Tab',()=>{enterEdit();syncTop()}],['Sculpt mode','Ctrl+Tab',()=>{enterSculpt();syncTop()}],...(MODES3.paint?[['Paint mode','',()=>{extEnter('paint');syncTop()}],['Layout editor (UV)…','',()=>window.SupUVEdit&&window.SupUVEdit.open()]]:[]),...(MODES3.weights&&st.sel.some(o=>rigOf(o)||skinOf(o))?[['Paint weights…','',()=>{extEnter('weights');syncTop()}]]:[]),['—'],['Focus','F',focusSel],['Key this frame','K',()=>q('#s3Key').click()]];
  if(!items.length)return;
  const m=document.createElement('div');m.className='s3-ctx';m.style.left=e.clientX+'px';m.style.top=e.clientY+'px';
  m.innerHTML=(!st.edit&&!st.sculpt&&st.sel.length>1?`<div class="s3-ctxT">${st.sel.length} objects selected</div>`:'')+items.map((it,i)=>it[0]==='—'?'<hr>':`<button data-ci="${i}"><span>${esc(it[0])}</span><kbd>${esc(it[1]||'')}</kbd></button>`).join('');
  st.win.appendChild(m);const r=m.getBoundingClientRect();if(r.bottom>innerHeight)m.style.top=Math.max(4,e.clientY-r.height)+'px';if(r.right>innerWidth)m.style.left=Math.max(4,e.clientX-r.width)+'px';
  m.querySelectorAll('[data-ci]').forEach(b=>b.onclick=()=>{closeCtx();items[+b.dataset.ci][2]()});
  st.ctx=m;
}
/* ---- multi-object helpers ---- */
function pickable(){return [...st.root.children].filter(o=>info(o)&&!isHelper(o))}
function selectAll3(){select(pickable().filter(o=>info(o).kind!=='camera'),false);toast(st.sel.length+' objects selected')}
function boxOf(o){o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o);if(b.isEmpty()){const p=o.getWorldPosition(new T.Vector3());b.setFromCenterAndSize(p,new T.Vector3(0.01,0.01,0.01))}return b}
function alignSel(ax,how){const L=selRoots();if(L.length<2)return;const bs=L.map(boxOf);const v=how==='min'?Math.min(...bs.map(b=>b.min[ax])):bs.reduce((a,b)=>a+(b.min[ax]+b.max[ax])/2,0)/bs.length;
  L.forEach((o,i)=>{const b=bs[i],cur=how==='min'?b.min[ax]:(b.min[ax]+b.max[ax])/2;o.position[ax]+=v-cur});commit('Align');refreshUI()}
function distSel(ax){const L=selRoots();if(L.length<3){toast('Distribute needs three or more objects');return}const it=L.map(o=>{const b=boxOf(o);return {o,c:(b.min[ax]+b.max[ax])/2}}).sort((a,b)=>a.c-b.c);
  const a=it[0].c,z=it[it.length-1].c,step=(z-a)/(it.length-1);it.forEach((x,i)=>{x.o.position[ax]+=a+step*i-x.c});commit('Distribute');refreshUI()}
function renameSel(){const base=prompt('Name for the '+st.sel.length+' objects (numbers are added):',(st.sel[0]&&st.sel[0].name||'Object').replace(/\s*\d+$/,''));if(base==null)return;
  st.sel.forEach((o,i)=>o.name=(base.trim()||'Object').slice(0,60)+' '+(i+1));commit('Rename');refreshUI()}
/* box select: drag from empty space in the scene list, or Ctrl+drag in the viewport (Shift adds) */
function wireBoxSelect(){
  const tree=q('#s3Tree');
  const box=(x0,y0,onMove,onDone)=>{let el=null,moved=false;const mv=(ev)=>{if(!moved&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<4)return;moved=true;if(!el){el=document.createElement('div');el.className='s3-box';st.win.appendChild(el)}
      const x=Math.min(x0,ev.clientX),y=Math.min(y0,ev.clientY),w=Math.abs(ev.clientX-x0),h=Math.abs(ev.clientY-y0);Object.assign(el.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});onMove({x,y,w,h},ev)};
    const up=(ev)=>{window.removeEventListener('pointermove',mv,true);window.removeEventListener('pointerup',up,true);if(el)el.remove();onDone(moved,ev)};window.addEventListener('pointermove',mv,true);window.addEventListener('pointerup',up,true)};
  tree.addEventListener('pointerdown',(e)=>{if(e.button!==0||e.target.closest('.s3-row,button,input'))return;e.preventDefault();const add=e.ctrlKey||e.metaKey||e.shiftKey,before=add?st.sel.slice():[];
    box(e.clientX,e.clientY,(r)=>{const hit=[];for(const row of tree.querySelectorAll('.s3-row')){const b=row.getBoundingClientRect();if(b.bottom>=r.y&&b.top<=r.y+r.h&&b.right>=r.x&&b.left<=r.x+r.w){const o=byUuid(row.dataset.u);if(o)hit.push(o)}}
      st.sel=before.concat(hit.filter(o=>!before.includes(o)));tree.querySelectorAll('.s3-row').forEach(row=>row.classList.toggle('on',st.sel.some(o=>o.uuid===row.dataset.u)))},
      (moved)=>{if(!moved){if(!add)select([],false);return}select(st.sel.slice(),false);if(st.sel.length>1)toast(st.sel.length+' objects selected — right-click for actions')})});
  st.view.addEventListener('pointerdown',(e)=>{if(e.button!==0||!(e.ctrlKey||e.metaKey)||e.target!==st.canvas||st.edit||st.sculpt||st.pose||st.giz.dragging||st.gizBusy)return;
    const add=e.shiftKey,before=add?st.sel.slice():[],was=st.orbit.enabled;st.orbit.enabled=false;e.stopPropagation();
    const cr=st.canvas.getBoundingClientRect(),cand=pickable().filter(o=>o.visible!==false&&info(o).kind!=='camera'&&!(info(o).kind==='light'&&!o.isObject3D));
    const proj=(o)=>{const b=boxOf(o),pts=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const v=new T.Vector3(x,y,z).project(st.cam);if(v.z<1)pts.push([cr.left+(v.x+1)/2*cr.width,cr.top+(1-v.y)/2*cr.height])}
      if(!pts.length)return null;return {x0:Math.min(...pts.map(p=>p[0])),y0:Math.min(...pts.map(p=>p[1])),x1:Math.max(...pts.map(p=>p[0])),y1:Math.max(...pts.map(p=>p[1]))}};
    const rects=new Map(cand.map(o=>[o,proj(o)]));
    box(e.clientX,e.clientY,(r)=>{const hit=cand.filter(o=>{const b=rects.get(o);return b&&b.x1>=r.x&&b.x0<=r.x+r.w&&b.y1>=r.y&&b.y0<=r.y+r.h});st.sel=before.concat(hit.filter(o=>!before.includes(o)));attachGizmo()},
      (moved)=>{st.orbit.enabled=was;if(moved){select(st.sel.slice(),false);if(st.sel.length>1)toast(st.sel.length+' objects selected — right-click for actions')}})},true);
}
function closeCtx(){if(st&&st.ctx){st.ctx.remove();st.ctx=null}}
function toggleProp(){st.prop.on=!st.prop.on;syncTop();toast(st.prop.on?'Proportional editing on — scroll while dragging to change the reach':'Proportional editing off')}

/* ================= sculpt mode ================= */
const BRUSHES=[['draw','Draw','Raise the surface (Ctrl lowers)'],['clay','Clay','Build up flat layers like clay strips'],['smooth','Smooth','Relax bumps (or hold Shift with any brush)'],['grab','Grab','Drag a patch of the surface'],['inflate','Inflate','Puff the surface out along its normals'],['crease','Crease','Cut a sharp groove (Ctrl makes a ridge)'],['flatten','Flatten','Level the surface to a plane']];
/* Sculpting a face shape: the points stay as they are, only how far they move is stored. */
function sculptShape(o,id){
  const R=info(o),sh=(R.shapes||[]).find(s=>s.id===id);if(!sh)return;extExit(true);exitEdit(true);exitSculpt(true);if(st.pose)exitPose();jigReset(o);st.sel=[o];
  const b=getBase(o),P=b.attributes.position.array,n=b.attributes.position.count,id0=window.SupUV.weld(P),no=new Map(),of=new Uint32Array(n),rep=[];for(let i=0;i<n;i++){let q=no.get(id0[i]);if(q===undefined){q=rep.length;no.set(id0[i],q);rep.push(i)}of[i]=q}
  const v=b.clone();v.userData=Object.assign({},b.userData);const VP=v.attributes.position.array;for(let k=0;k<sh.i.length;k++)for(let c=0;c<3;c++)VP[sh.i[k]*3+c]+=sh.d[k*3+c];
  const g=new T.BufferGeometry(),p=new Float32Array(rep.length*3),rest=new Float32Array(rep.length*3),I=b.index?b.index.array:null,m=I?I.length:n,idx=new Uint32Array(m);rep.forEach((i,q)=>{for(let c=0;c<3;c++){p[q*3+c]=VP[i*3+c];rest[q*3+c]=P[i*3+c]}});for(let i=0;i<m;i++)idx[i]=of[I?I[i]:i];
  g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();calcNormals(v);v.computeBoundingSphere();v.computeBoundingBox();if(o.geometry!==b&&o.geometry!==o.userData.shG)try{o.geometry.dispose()}catch(e){}o.geometry=v;
  let saved=null;try{saved=JSON.parse(localStorage.getItem('sup3dSculpt')||'null')}catch(e){}const sy=(st.sculptPrefs&&st.sculptPrefs.sym)||(saved&&saved.sym)||{},av=(Math.abs(o.scale.x)+Math.abs(o.scale.y)+Math.abs(o.scale.z))/3;
  st.sculpt={obj:o,g,of,rest,shape:id,brush:'grab',str:.5,sym:{x:!!sy.x,y:!!sy.y,z:!!sy.z},r:v.boundingSphere.radius*av*.12};buildSculptData();st.giz.detach();for(const q of st.boxes)st.scene.remove(q);st.boxes=[];refreshUI();supHint('Shape “'+sh.name+'” · push and pull the surface · Back undoes parts of it · Esc when it is right');
}
function keepShape(){ // what was sculpted, as distances from the plain mesh
  const S=st.sculpt,o=S.obj,sh=(info(o).shapes||[]).find(s=>s.id===S.shape);if(!sh)return;const P=getBase(o).attributes.position.array,V=o.geometry.attributes.position.array,n=P.length/3,I=[],D=[],lim=(o.geometry.boundingSphere?o.geometry.boundingSphere.radius:1)*2e-6;
  for(let i=0;i<n;i++){const x=V[i*3]-P[i*3],y=V[i*3+1]-P[i*3+1],z=V[i*3+2]-P[i*3+2];if(Math.abs(x)+Math.abs(y)+Math.abs(z)>lim){I.push(i);D.push(x,y,z)}}sh.i=Uint32Array.from(I);sh.d=Float32Array.from(D);sh.v=1;
}
function enterSculpt(quiet){
  const o=st.sel[st.sel.length-1];if(!o||info(o).kind!=='mesh'){toast('Select a mesh to sculpt');return}
  extExit(true);exitEdit(true);exitSculpt(true);
  // sculpting needs one connected surface: weld seams by position, then add detail
  const b0=getBase(o),pic=SLOTS.some(s=>info(o).mat[s]),lay=b0.attributes.uv&&window.SupUV&&(pic||(!info(o).prim&&window.SupUV.check(b0.attributes.uv.array,b0.index?b0.index.array:Uint32Array.from({length:b0.attributes.position.count},(_,i)=>i)).over<.03));
  let v=lay?withUV(b0):null,g=b0.clone();for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k);if(g.index)g=g.toNonIndexed();g=L$.BGU.mergeVertices(g,1e-4);
  let n=0;while(!(quiet===true)&&g.attributes.position.count<(st.sculptDetail||20000)&&g.attributes.position.count*4<=70000&&n<6){g=subdivide(g,35);for(const k of Object.keys(g.attributes))if(k!=='position')g.deleteAttribute(k);if(v)v=splitUV(v);n++}
  g.computeVertexNormals();
  const show=v?joined(v,g):g;o.userData.base=show;o.geometry=show;markEdited(o);
  g.computeBoundingSphere();const s=o.scale,avg=(Math.abs(s.x)+Math.abs(s.y)+Math.abs(s.z))/3;
  // mirroring is off unless you turn it on; your last choice is remembered between sessions
  let saved=null;try{saved=JSON.parse(localStorage.getItem('sup3dSculpt')||'null')}catch(e){}
  st.sculpt=Object.assign({obj:o,brush:'draw',str:0.5,sym:{x:false,y:false,z:false}},saved&&typeof saved==='object'?{brush:saved.brush||'draw',str:+saved.str||0.5,sym:{x:!!(saved.sym&&saved.sym.x),y:!!(saved.sym&&saved.sym.y),z:!!(saved.sym&&saved.sym.z)}}:{},st.sculptPrefs||{},{obj:o,g,of:v?show.userData.of:null});
  if(!st.sculpt.r)st.sculpt.r=g.boundingSphere.radius*avg*0.18;
  buildSculptData();st.giz.detach();for(const b of st.boxes)st.scene.remove(b);st.boxes=[];
  refreshUI();if(n)commit('Sculpt detail');supHint('Sculpt mode · drag on the surface · Ctrl inverts · Shift smooths · [ ] size');
}
/* A model with a picture has the points along the cuts of its layout twice. Sculpting works on a closed copy (S.g); S.of says which point of the
   copy each visible point follows. The layout is kept as {uv, idx}, triangle for triangle like the copy. */
function withUV(g){const I=g.index?g.index.array:Uint32Array.from({length:g.attributes.position.count},(_,i)=>i);return {uv:Array.from(g.attributes.uv.array),idx:Array.from(I)}}
function splitUV(v){ // every triangle in four, in the same order as subdivide()
  const uv=v.uv.slice(),I=v.idx,n0=uv.length/2,mid=new Map(),out=[],m=(a,b)=>{const k=a<b?a*n0+b:b*n0+a;let q=mid.get(k);if(q===undefined){q=uv.length/2;mid.set(k,q);uv.push((uv[a*2]+uv[b*2])/2,(uv[a*2+1]+uv[b*2+1])/2)}return q};
  for(let f=0;f<I.length;f+=3){const a=I[f],b=I[f+1],c=I[f+2],ab=m(a,b),bc=m(b,c),ca=m(c,a);out.push(a,ab,ca,ab,b,bc,ca,bc,c,ab,bc,ca)}return {uv,idx:out}}
function joined(v,g){ // the visible mesh: a point for every pair of place and spot on the picture
  const G=g.index.array,n=v.uv.length/2,key=new Map(),of=[],uv=[],idx=new Uint32Array(G.length);for(let i=0;i<G.length;i++){const k=v.idx[i]*(g.attributes.position.count+1)+G[i];let q=key.get(k);if(q===undefined){q=of.length;key.set(k,q);of.push(G[i]);uv.push(v.uv[v.idx[i]*2],v.uv[v.idx[i]*2+1])}idx[i]=q}
  const P=g.attributes.position.array,N=g.attributes.normal.array,p=new Float32Array(of.length*3),q=new Float32Array(of.length*3);of.forEach((s,i)=>{for(let c=0;c<3;c++){p[i*3+c]=P[s*3+c];q[i*3+c]=N[s*3+c]}});
  const h=new T.BufferGeometry();h.setAttribute('position',new T.BufferAttribute(p,3));h.setAttribute('normal',new T.BufferAttribute(q,3));h.setAttribute('uv',new T.Float32BufferAttribute(uv,2));h.setIndex(new T.BufferAttribute(idx,1));const first=new Map(),w=new Uint32Array(of.length);of.forEach((s,i)=>{if(!first.has(s))first.set(s,i);w[i]=first.get(s)});h.userData.weld=w;h.userData.of=Uint32Array.from(of);return h;
}
function sculptPut(list){ // from the closed copy to the visible points
  const S=st.sculpt;if(!S||!S.of)return;const V=S.obj.geometry,p=V.attributes.position,n=V.attributes.normal,P=S.g.attributes.position.array,N=S.g.attributes.normal.array;
  if(!S.vl){const c=S.g.attributes.position.count,o=new Uint32Array(c+1);for(const s of S.of)o[s+1]++;for(let i=0;i<c;i++)o[i+1]+=o[i];const l=new Uint32Array(S.of.length),at=o.slice();S.of.forEach((s,i)=>{l[at[s]++]=i});S.vo=o;S.vl=l}
  const one=(s)=>{for(let k=S.vo[s];k<S.vo[s+1];k++){const i=S.vl[k]*3;for(let c=0;c<3;c++){p.array[i+c]=P[s*3+c];n.array[i+c]=N[s*3+c]}}};if(list)for(const s of list)one(s);else for(let s=0;s<S.vo.length-1;s++)one(s);p.needsUpdate=true;n.needsUpdate=true;
}
function exitSculpt(silent){
  if(!st||!st.sculpt)return;const S=st.sculpt;st.sculptPrefs={brush:S.brush==='back'?'draw':S.brush,str:S.str,sym:S.sym,r:S.r};try{localStorage.setItem('sup3dSculpt',JSON.stringify({brush:st.sculptPrefs.brush,str:S.str,sym:S.sym}))}catch(e){}
  if(S.mirrorRings){for(const g of S.mirrorRings)st.scene.remove(g);S.mirrorRings=null}
  if(S.ring){st.scene.remove(S.ring);S.ring=null}st.sculpt=null;
  try{S.obj.geometry.computeBoundingBox();S.obj.geometry.computeBoundingSphere()}catch(e){}reeval(S.obj);
  if(!silent){attachGizmo();refreshUI()}
}
function buildSculptData(){
  const S=st.sculpt,g=S.g,P=g.attributes.position,I=g.index.array,n=P.count;S.vl=null;
  // neighbours (CSR)
  const cnt=new Int32Array(n);for(let f=0;f<I.length;f+=3){cnt[I[f]]+=2;cnt[I[f+1]]+=2;cnt[I[f+2]]+=2}
  const off=new Int32Array(n+1);for(let i=0;i<n;i++)off[i+1]=off[i]+cnt[i];const nb=new Int32Array(off[n]),fill=off.slice(0,n);
  for(let f=0;f<I.length;f+=3){const a=I[f],b=I[f+1],c=I[f+2];nb[fill[a]++]=b;nb[fill[a]++]=c;nb[fill[b]++]=a;nb[fill[b]++]=c;nb[fill[c]++]=a;nb[fill[c]++]=b}
  const fc=new Int32Array(n);for(let f=0;f<I.length;f++)fc[I[f]]++;const fo=new Int32Array(n+1);for(let i=0;i<n;i++)fo[i+1]=fo[i]+fc[i];const vf=new Int32Array(fo[n]),ff=fo.slice(0,n);for(let f=0;f<I.length;f++)vf[ff[I[f]]++]=(f/3)|0;
  S.off=off;S.nb=nb;S.fo=fo;S.vf=vf;S.touched=new Set();buildGrid();
}
function buildGrid(){
  const S=st.sculpt,P=S.g.attributes.position,cell=Math.max(1e-4,localR()),grid=new Map();
  for(let i=0;i<P.count;i++){const k=Math.floor(P.getX(i)/cell)+','+Math.floor(P.getY(i)/cell)+','+Math.floor(P.getZ(i)/cell);let a=grid.get(k);if(!a){a=[];grid.set(k,a)}a.push(i)}
  S.grid=grid;S.cell=cell;
}
function localR(){const S=st.sculpt,s=S.obj.scale;return S.r/((Math.abs(s.x)+Math.abs(s.y)+Math.abs(s.z))/3||1)}
function near(cx,cy,cz,r){
  const S=st.sculpt,P=S.g.attributes.position,c=S.cell,out=[],r2=r*r;
  const x0=Math.floor((cx-r)/c),x1=Math.floor((cx+r)/c),y0=Math.floor((cy-r)/c),y1=Math.floor((cy+r)/c),z0=Math.floor((cz-r)/c),z1=Math.floor((cz+r)/c);
  for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++){const a=S.grid.get(x+','+y+','+z);if(!a)continue;for(const i of a){const dx=P.getX(i)-cx,dy=P.getY(i)-cy,dz=P.getZ(i)-cz,d2=dx*dx+dy*dy+dz*dz;if(d2<r2)out.push(i,Math.sqrt(d2))}}
  return out; // flat [index, distance, …]
}
const fall=(d,r)=>{const t=1-d/r;return t<=0?0:t*t*(3-2*t)};
function symCenters(p){const S=st.sculpt,out=[[p.x,p.y,p.z,1,1,1]];for(const ax of ['x','y','z']){if(!S.sym[ax])continue;const k=ax==='x'?0:ax==='y'?1:2;const add=out.map(c=>{const m=c.slice();m[k]=-m[k];m[3+k]=-m[3+k];return m});out.push(...add)}return out}
function dab(hitLocal,invert,smoothMode){
  const S=st.sculpt,g=S.g,P=g.attributes.position,N=g.attributes.normal,r=localR();
  const brush=smoothMode?'smooth':S.brush,str=S.str*(brush==='smooth'?1:0.35);
  for(const c of symCenters(hitLocal)){
    const hits=near(c[0],c[1],c[2],r);if(!hits.length)continue;
    // area normal & centre
    let an=[0,0,0],ac=[0,0,0],wsum=0;for(let k=0;k<hits.length;k+=2){const i=hits[k],w=fall(hits[k+1],r);an[0]+=N.getX(i)*w;an[1]+=N.getY(i)*w;an[2]+=N.getZ(i)*w;ac[0]+=P.getX(i)*w;ac[1]+=P.getY(i)*w;ac[2]+=P.getZ(i)*w;wsum+=w}
    an=unit(an);ac=ac.map(v=>v/(wsum||1));const sign=invert?-1:1,amt=r*str;
    for(let k=0;k<hits.length;k+=2){const i=hits[k],f=fall(hits[k+1],r);if(f<=0)continue;let x=P.getX(i),y=P.getY(i),z=P.getZ(i);
      if(brush==='draw'){x+=an[0]*amt*f*sign*0.5;y+=an[1]*amt*f*sign*0.5;z+=an[2]*amt*f*sign*0.5}
      else if(brush==='inflate'){x+=N.getX(i)*amt*f*sign*0.4;y+=N.getY(i)*amt*f*sign*0.4;z+=N.getZ(i)*amt*f*sign*0.4}
      else if(brush==='clay'||brush==='flatten'){const lift=brush==='clay'?r*0.12*sign:0,px=ac[0]+an[0]*lift,py=ac[1]+an[1]*lift,pz=ac[2]+an[2]*lift,d=(x-px)*an[0]+(y-py)*an[1]+(z-pz)*an[2];
        if(brush==='clay'&&(sign>0?d>0:d<0))continue;const k2=Math.min(1,str*1.6)*f;x-=an[0]*d*k2;y-=an[1]*d*k2;z-=an[2]*d*k2}
      else if(brush==='crease'){const k2=f*f;x-=an[0]*amt*k2*sign*0.6;y-=an[1]*amt*k2*sign*0.6;z-=an[2]*amt*k2*sign*0.6;const pin=str*0.18*f;x+=(c[0]-x)*pin;y+=(c[1]-y)*pin;z+=(c[2]-z)*pin}
      else if(brush==='back'){if(S.rest){const k2=Math.min(1,str*1.5)*f;x+=(S.rest[i*3]-x)*k2;y+=(S.rest[i*3+1]-y)*k2;z+=(S.rest[i*3+2]-z)*k2}}
      else if(brush==='smooth'){const s0=S.off[i],s1=S.off[i+1];if(s1<=s0)continue;let mx=0,my=0,mz=0;for(let j=s0;j<s1;j++){const q=S.nb[j];mx+=P.getX(q);my+=P.getY(q);mz+=P.getZ(q)}const m=s1-s0,k2=Math.min(1,str)*f;x+=(mx/m-x)*k2;y+=(my/m-y)*k2;z+=(mz/m-z)*k2}
      P.setXYZ(i,x,y,z);S.touched.add(i)}
  }
  P.needsUpdate=true;
}
// recompute normals only around what the brush touched
function sculptNormals(){
  const S=st.sculpt;if(!S||!S.touched.size)return;const g=S.g,P=g.attributes.position,N=g.attributes.normal,I=g.index.array;
  const faces=new Set();for(const v of S.touched)for(let k=S.fo[v];k<S.fo[v+1];k++)faces.add(S.vf[k]);
  const fn=new Map();for(const f of faces){const a=I[f*3],b=I[f*3+1],c=I[f*3+2];const ax=P.getX(a),ay=P.getY(a),az=P.getZ(a),ux=P.getX(b)-ax,uy=P.getY(b)-ay,uz=P.getZ(b)-az,vx=P.getX(c)-ax,vy=P.getY(c)-ay,vz=P.getZ(c)-az;fn.set(f,[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx])}
  const verts=new Set();for(const f of faces){verts.add(I[f*3]);verts.add(I[f*3+1]);verts.add(I[f*3+2])}
  for(const v of verts){let x=0,y=0,z=0;for(let k=S.fo[v];k<S.fo[v+1];k++){const f=S.vf[k];let n=fn.get(f);if(!n){const a=I[f*3],b=I[f*3+1],c=I[f*3+2];const ax=P.getX(a),ay=P.getY(a),az=P.getZ(a),ux=P.getX(b)-ax,uy=P.getY(b)-ay,uz=P.getZ(b)-az,vx=P.getX(c)-ax,vy=P.getY(c)-ay,vz=P.getZ(c)-az;n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];fn.set(f,n)}x+=n[0];y+=n[1];z+=n[2]}const l=Math.hypot(x,y,z)||1;N.setXYZ(v,x/l,y/l,z/l)}
  N.needsUpdate=true;sculptPut(verts);S.touched.clear();
}
function sculptHit(e){
  const S=st.sculpt,rect=st.canvas.getBoundingClientRect(),m=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
  const rc=new T.Raycaster();rc.setFromCamera(m,st.cam);const h=rc.intersectObject(S.obj,false)[0];return h||null;
}
function ringAt(h){
  const S=st.sculpt;if(!S)return;
  if(!S.ring){const g=new T.Group();const a=new T.Mesh(new T.RingGeometry(0.96,1,64),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0.85,depthTest:false,side:T.DoubleSide}));const b=new T.Mesh(new T.RingGeometry(0.48,0.5,48),new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0.35,depthTest:false,side:T.DoubleSide}));g.add(a,b);g.userData.helper=true;g.renderOrder=12;a.renderOrder=b.renderOrder=12;st.scene.add(g);S.ring=g}
  if(!h){S.ring.visible=false;if(S.mirrorRings)S.mirrorRings.forEach(g=>g.visible=false);return}
  S.ring.visible=true;S.ring.position.copy(h.point);const n=h.face?h.face.normal.clone().transformDirection(S.obj.matrixWorld):new T.Vector3(0,1,0);
  S.ring.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);S.ring.scale.setScalar(S.r);S.ring.position.addScaledVector(n,S.r*0.01);
  S.ring.children[0].material.color.set(S.brush==='grab'?'#7fd1ff':'#ffffff');
  // a fainter ring wherever a mirrored copy of the stroke lands
  const lp=S.obj.worldToLocal(h.point.clone()),ln=h.face?h.face.normal.clone():new T.Vector3(0,0,1),cs=symCenters(lp).slice(1);
  S.mirrorRings=S.mirrorRings||[];
  while(S.mirrorRings.length<cs.length){const g=S.ring.clone(true);g.traverse(c=>{if(c.material){c.material=c.material.clone();c.material.opacity*=0.5}});g.userData.helper=true;st.scene.add(g);S.mirrorRings.push(g)}
  S.mirrorRings.forEach((g,i)=>{const c=cs[i];if(!c){g.visible=false;return}g.visible=true;
    g.position.copy(S.obj.localToWorld(new T.Vector3(c[0],c[1],c[2])));
    const nn=new T.Vector3(ln.x*c[3],ln.y*c[4],ln.z*c[5]).transformDirection(S.obj.matrixWorld);
    g.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),nn);g.scale.setScalar(S.r);g.position.addScaledVector(nn,S.r*0.01)});
}
function sculptDown(e){
  const S=st.sculpt;if(!S||e.button!==0)return false;const h=sculptHit(e);if(!h)return false;
  S.obj.updateMatrixWorld();const inv=S.obj.matrixWorld.clone().invert(),lp=h.point.clone().applyMatrix4(inv);
  S.stroke={last:h.point.clone(),inv,invert:e.ctrlKey||e.metaKey,smooth:e.shiftKey};
  if(S.brush==='grab'&&!e.shiftKey){const P=S.g.attributes.position,r=localR(),list=[];for(const c of symCenters(lp)){const hits=near(c[0],c[1],c[2],r);for(let k=0;k<hits.length;k+=2)list.push([hits[k],fall(hits[k+1],r),P.getX(hits[k]),P.getY(hits[k]),P.getZ(hits[k]),c[3],c[4],c[5]])}
    S.stroke.grab=list;S.stroke.plane=new T.Plane().setFromNormalAndCoplanarPoint(st.cam.getWorldDirection(new T.Vector3()).negate(),h.point);S.stroke.start=h.point.clone()}
  else{dab(lp,S.stroke.invert,S.stroke.smooth);sculptNormals()}
  ringAt(h);return true;
}
function sculptMove(e){
  const S=st.sculpt;if(!S)return;
  if(!S.stroke){ringAt(sculptHit(e));return}
  const St=S.stroke;
  if(St.grab){const rect=st.canvas.getBoundingClientRect(),m=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1),rc=new T.Raycaster();rc.setFromCamera(m,st.cam);const p=new T.Vector3();if(!rc.ray.intersectPlane(St.plane,p))return;
    const ld=p.clone().applyMatrix4(St.inv).sub(St.start.clone().applyMatrix4(St.inv)),P=S.g.attributes.position;
    // each symmetric copy moves mirrored
    const seen=new Set();for(const [i,f,x,y,z,sx,sy,sz] of St.grab){if(seen.has(i))continue;seen.add(i);P.setXYZ(i,x+ld.x*f*sx,y+ld.y*f*sy,z+ld.z*f*sz)}
    for(const [i] of St.grab)S.touched.add(i);P.needsUpdate=true;sculptNormals();ringAt({point:p,face:null});return}
  const h=sculptHit(e);ringAt(h);if(!h)return;
  const step=S.r*0.18;let dist=h.point.distanceTo(St.last);if(dist<step)return;
  const dir=h.point.clone().sub(St.last).normalize();
  while(dist>=step){St.last.addScaledVector(dir,step);dist-=step;dab(St.last.clone().applyMatrix4(St.inv),St.invert,St.smooth||e.shiftKey)}
  sculptNormals();
}
function sculptUp(){const S=st.sculpt;if(!S||!S.stroke)return;S.stroke=null;S.touched.clear();calcNormals(S.g);sculptPut();S.obj.geometry.computeBoundingSphere();buildGrid();if(S.shape){keepShape();commit('Sculpt shape')}else commit('Sculpt')}
function sculptMore(){const S=st.sculpt;if(!S||S.shape)return;const g=S.g,old=S.obj.geometry;if(g.attributes.position.count>150000)return toast('That’s as detailed as it can go here');let h=midSubdivide(g);h.deleteAttribute('uv');h=L$.BGU.mergeVertices(h.toNonIndexed(),1e-5);h.computeVertexNormals();
  const v=S.of?joined(splitUV(withUV(old)),h):h;S.g=h;S.of=S.of?v.userData.of:null;S.obj.userData.base=v;S.obj.geometry=v;old.dispose();if(g!==old)g.dispose();buildSculptData();commit('More detail');syncTop();toast(h.attributes.position.count.toLocaleString()+' points')}
function sculptSmoothAll(){const S=st.sculpt;if(!S)return;const P=S.g.attributes.position,n=P.count,tmp=new Float32Array(n*3);for(let i=0;i<n;i++){const s0=S.off[i],s1=S.off[i+1];let mx=0,my=0,mz=0;for(let j=s0;j<s1;j++){const q=S.nb[j];mx+=P.getX(q);my+=P.getY(q);mz+=P.getZ(q)}const m=Math.max(1,s1-s0);tmp[i*3]=P.getX(i)*0.5+mx/m*0.5;tmp[i*3+1]=P.getY(i)*0.5+my/m*0.5;tmp[i*3+2]=P.getZ(i)*0.5+mz/m*0.5}P.array.set(tmp);P.needsUpdate=true;S.g.computeVertexNormals();sculptPut();buildGrid();if(S.shape)keepShape();commit('Smooth all')}

/* ================= objects ================= */
function uniqueName(base){const names=new Set(userObjects().map(o=>o.name));if(!names.has(base))return base;let i=2;while(names.has(base+' '+i))i++;return base+' '+i}
function dropToGround(o){o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o);if(isFinite(b.min.y))o.position.y+=-b.min.y}
function addObj(o,name,ground){
  o.name=uniqueName(name);st.root.add(o);if(ground!==false&&info(o).kind==='mesh')dropToGround(o);
  // new objects go to a free spot so they don't pile up
  if(info(o).kind==='mesh'||info(o).kind==='group')placeFree(o);
  select([o]);commit('Add '+name);return o;
}
function placeFree(o){
  const others=userObjects().filter(x=>x!==o&&['mesh','group','rig'].includes(info(x).kind)&&x.visible&&onTop(x)&&!info(x).scn);
  if(!others.length)return;
  // floors don't take up room
  const boxes=others.map(x=>visBox(x,new T.Box3())).filter(b=>!b.isEmpty()&&b.max.y>.08).map(b=>b.expandByScalar(0.15));
  // someone who is walking right now also keeps the spot where the walk begins
  others.forEach(x=>{if(info(x).kind!=='rig')return;const b=visBox(x,new T.Box3());if(b.isEmpty())return;const p=x.getWorldPosition(new T.Vector3()),c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());if(Math.hypot(c.x-p.x,c.z-p.z)>.25)boxes.push(new T.Box3(new T.Vector3(p.x-Math.min(.6,s.x/2),b.min.y,p.z-Math.min(.6,s.z/2)),new T.Vector3(p.x+Math.min(.6,s.x/2),b.max.y,p.z+Math.min(.6,s.z/2))).expandByScalar(.15))});
  o.updateMatrixWorld(true);const b0=new T.Box3().setFromObject(o),sz=b0.getSize(new T.Vector3()),step=Math.max(1,Math.max(sz.x,sz.z)+0.3);
  const baseX=o.position.x,baseZ=o.position.z;
  for(let ring=0;ring<12;ring++)for(let i=-ring;i<=ring;i++)for(const [dx,dz] of [[i,-ring],[i,ring],[-ring,i],[ring,i]]){
    o.position.x=baseX+dx*step;o.position.z=baseZ+dz*step;o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o);
    if(!boxes.some(x=>x.intersectsBox(b)))return}
  o.position.x=baseX;o.position.z=baseZ;
}
function addPrim(kind){const R=newRec('mesh',{prim:kind,params:Object.assign({},PRIMS[kind].p)});return addObj(makeMesh(primGeo(kind),R),PRIMS[kind].label)}
function addText(text){
  const params={text:text||'Supreme',font:'Inter, Arial, sans-serif',weight:800,italic:0,size:2.4,depth:0.35,bevel:0.03};
  const R=newRec('mesh',{prim:'text',params,mat:Object.assign(DEF_MAT(),{color:'#ff8a3d',metal:0.2,rough:0.3,clear:0.6})});
  return addObj(makeMesh(textGeo(params),R),'Text');
}
function addExtrudeLayer(pick){
  if(pick===true)return layerPicker();
  const L=pick||C().getActive();if(!L||L.type==='group'||!L.canvas){toast('Pick a picture layer to extrude');return}
  const t=trimCanvas(L.canvas);if(!t){toast('That layer is empty');return}
  const src=t.toDataURL('image/png'),params={src,size:2.4,depth:0.25,bevel:0.02};
  const g=layerGeo(t,params);if(!g){toast('Couldn’t find a shape in that layer');return}
  const R=newRec('mesh',{prim:'extrude',params,_srcCanvas:t,mat:Object.assign(DEF_MAT(),{map:src,rough:0.5})});
  const o=addObj(makeMesh(g,R),L.name+' 3D');return o;
}
function layerPicker(){
  const list=[];try{C().eachLeaf(null,L=>{if(L.canvas&&!L.s3d)list.push(L)})}catch(e){}
  if(!list.length)return toast('No picture layers to extrude');
  const box=document.createElement('div');box.className='s3-pick';
  box.innerHTML=`<div class="s3-pickc"><div class="s3-h">Extrude a 2D layer or text <button class="s3i" id="pkX">${ico('x')}</button></div><div class="s3-pickg">${list.map((L,i)=>{let src='';try{const c=document.createElement('canvas'),k=Math.min(1,96/Math.max(L.canvas.width,L.canvas.height));c.width=Math.max(1,L.canvas.width*k);c.height=Math.max(1,L.canvas.height*k);c.getContext('2d').drawImage(L.canvas,0,0,c.width,c.height);src=c.toDataURL()}catch(e){}return `<button data-pk="${i}"><img src="${src}" alt=""><span>${esc(L.name)}${L.textSpec?' (text)':''}</span></button>`}).join('')}</div><div class="s3-note" style="padding:0 12px 12px">The layer’s outline becomes the shape and its picture goes on the front. Set depth and bevel in the Object tab.</div></div>`;
  st.win.appendChild(box);box.querySelector('#pkX').onclick=()=>box.remove();box.onclick=(e)=>{if(e.target===box)box.remove()};
  box.querySelectorAll('[data-pk]').forEach(b=>b.onclick=()=>{box.remove();addExtrudeLayer(list[+b.dataset.pk])});
}
function trimCanvas(src){
  const w=src.width,h=src.height,d=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>20){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)return null;const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;c.getContext('2d').drawImage(src,-x0,-y0);return c;
}
function addLathe(){
  const L=C().getActive();const P=L&&L.vector&&L.vector.paths&&L.vector.paths[0];
  let pts;
  if(P&&P.pts.length>=2){const raw=vecPathPts(P,12),minx=Math.min(...raw.map(p=>p[0])),miny=Math.min(...raw.map(p=>p[1])),maxy=Math.max(...raw.map(p=>p[1])),k=2/Math.max(1,maxy-miny);pts=raw.map(([x,y])=>[R4((x-minx)*k),R4((maxy-y)*k)])}
  else{pts=[[0,0],[0.45,0],[0.5,0.1],[0.35,0.5],[0.25,0.9],[0.32,1.25],[0.4,1.4]];supHint('Tip: draw a profile with the Pen tool on a vector layer, then Revolve it. Here’s a vase to start.')}
  const R=newRec('mesh',{prim:'lathe',params:{pts,seg:64},mat:Object.assign(DEF_MAT(),{color:'#e9e4da',rough:0.25,clear:0.8})});
  return addObj(makeMesh(latheGeo(R.params),R),'Revolve');
}
function addLight(type){const l=makeLight(type);if(l.target)st.targets.push(l.target);const pos={dir:[4,6,3],spot:[-3,5,3],point:[0,2.5,2],hemi:[0,5,0],ambient:[0,4,0]}[type]||[0,3,0];l.position.set(...pos);l.name=uniqueName({dir:'Sun',spot:'Spotlight',point:'Point light',hemi:'Sky light',ambient:'Ambient'}[type]||'Light');st.root.add(l);select([l]);commit('Add light');return l}
function addCamera(){if(sceneCam()&&HOOK.addCam)return HOOK.addCam();const c=makeCamera();c.name='Camera';c.position.copy(st.cam.position);c.quaternion.copy(st.cam.quaternion);info(c).cam.fov=st.cam.fov;c.fov=st.cam.fov;st.root.add(c);select([c]);commit('Add camera')}
function cloneObj(o){
  const R=info(o);let n;
  if(R.kind==='mesh'){const r=Object.assign({},JSON.parse(JSON.stringify(Object.assign({},R,{_srcCanvas:undefined,shapes:undefined}))),{keys:JSON.parse(JSON.stringify(R.keys||[]))});if(R.shapes)r.shapes=R.shapes.map(s=>Object.assign({},s));r._srcCanvas=R._srcCanvas;n=makeMesh(getBase(o).clone(),r);reeval(n);n.castShadow=o.castShadow;n.receiveShadow=o.receiveShadow}
  else if(R.kind==='light'){n=makeLight(R.light.type,JSON.parse(JSON.stringify(R)));if(n.target)st.targets.push(n.target)}
  else if(R.kind==='camera'){const r=JSON.parse(JSON.stringify(R));delete r.cuts;n=makeCamera(r);n.fov=o.fov;n.updateProjectionMatrix()}
  else{n=new T.Group();n.userData.s3d=JSON.parse(JSON.stringify(R));for(const ch of o.children){if(isHelper(ch))continue;const c=cloneObj(ch);if(c)n.add(c)}}
  if(rigOf(n)){n.traverse(x=>{const r=info(x);if(r&&r.skin)r.skin=Object.assign({},r.skin,{rig:n.uuid})});rigBuild(n)}
  n.name=o.name;n.position.copy(o.position);n.quaternion.copy(o.quaternion);n.scale.copy(o.scale);n.visible=o.visible;return n;
}
function duplicate(){const out=[];for(const o of st.sel){const n=cloneObj(o);if(!n)continue;n.name=uniqueName(o.name);(o.parent||st.root).add(n);n.position.x+=0.5;out.push(n)}if(out.length){select(out);st.giz.setMode('translate');commit('Duplicate')}}
function del(){if(st.edit)return editDelete();if(!st.sel.length)return;for(const o of st.sel){if(o.target)st.scene.remove(o.target);o.parent&&o.parent.remove(o)}st.sel=[];attachGizmo();commit('Delete');refreshUI()}
function group(){
  if(st.sel.length<1)return;const g=new T.Group();g.userData.s3d=newRec('group');g.name=uniqueName('Group');
  const box=new T.Box3();for(const o of st.sel)box.expandByObject(o);/* things without a body: their places count */if(box.isEmpty())for(const o of st.sel)box.expandByPoint(o.getWorldPosition(new T.Vector3()));const c=box.getCenter(new T.Vector3());c.y=box.min.y;g.position.copy(c);st.root.add(g);g.updateMatrixWorld();
  for(const o of st.sel)g.attach(o);select([g]);commit('Group');
}
function ungroup(){const out=[];for(const o of st.sel){if(info(o).kind!=='group')continue;for(const ch of [...o.children]){if(isHelper(ch))continue;st.root.attach(ch);out.push(ch)}o.parent.remove(o)}if(out.length){select(out);commit('Ungroup')}}
function setView(v){
  if(v==='cam'){if(!sceneCam())return toast('Add a camera first (Light › Camera)');st.lookThrough=!st.lookThrough;q('#s3Look').checked=st.lookThrough;refreshBg2d();return}
  if(v==='all'){frameAll();return}
  st.lookThrough=false;q('#s3Look').checked=false;
  const t=st.orbit.target,d=st.cam.position.distanceTo(t)||8,dir={front:[0,0,1],side:[1,0,0],top:[0,1,0.0001],iso:[0.577,0.577,0.577]}[v];
  st.cam.position.set(t.x+dir[0]*d,t.y+dir[1]*d,t.z+dir[2]*d);st.cam.lookAt(t);st.orbit.update();
}
// frame what you can see: hidden parts (and their children) don't count
function visBox(o,box){box=box||new T.Box3();o.updateWorldMatrix(true,true);
  (function walk(x){if(x.visible===false||isHelper(x)||x.userData.helper)return;if(x.isMesh&&x.geometry){if(!x.geometry.boundingBox)x.geometry.computeBoundingBox();box.union(x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld))}else if(!x.children.length&&x!==st.root)box.expandByPoint(x.getWorldPosition(new T.Vector3()));for(const c of x.children)walk(c)})(o);return box}
function focusSel(){const box=new T.Box3();for(const o of (st.sel.length?st.sel:userObjects()))visBox(o,box);if(box.isEmpty())for(const o of (st.sel.length?st.sel:userObjects()))box.expandByObject(o);if(box.isEmpty())return;const c=box.getCenter(new T.Vector3()),r=box.getSize(new T.Vector3()).length()||2;const dir=st.cam.position.clone().sub(st.orbit.target).normalize();st.orbit.target.copy(c);st.cam.position.copy(c.clone().add(dir.multiplyScalar(r*1.4+0.5)))}
function boolOp(op){
  const ms=st.sel.filter(o=>info(o).kind==='mesh');if(ms.length<2)return toast('Select two shapes: first the one to keep, then the cutter (Shift-click)');
  const [A,B]=ms;let g;try{g=csg(op,A,B)}catch(e){console.warn(e);return toast('That boolean failed — try simpler shapes')}
  if(!g.attributes.position.count)return toast('Nothing left after '+op);
  A.updateMatrixWorld();g.applyMatrix4(A.matrixWorld.clone().invert());
  const merged=toIndexed(g);info(A).mods3=[];setBase(A,merged);markEdited(A);
  B.parent.remove(B);select([A]);commit('Boolean '+op);toast({union:'Joined',subtract:'Cut out',intersect:'Kept the overlap'}[op]);
}
function subdiv(){if(st.edit)return editSubdivide(true);const o=st.sel.find(o=>info(o).kind==='mesh');if(!o)return;if(getBase(o).attributes.position.count>60000)return toast('That mesh is already very detailed');setBase(o,subdivide(getBase(o)));markEdited(o);commit('Subdivide');refreshUI()}
function flipNormals(){const o=st.sel.find(o=>info(o).kind==='mesh');if(!o)return;const g=toIndexed(getBase(o)),I=g.index.array;for(let f=0;f<I.length;f+=3){const t=I[f+1];I[f+1]=I[f+2];I[f+2]=t}g.index.needsUpdate=true;g.computeVertexNormals();setBase(o,g);markEdited(o);commit('Flip normals')}
function arrayCopies(count,dx,dy,dz,rot){const o=st.sel[st.sel.length-1];if(!o)return;const out=[o];for(let i=1;i<count;i++){const n=cloneObj(o);if(!n)break;n.name=uniqueName(o.name);n.position.x+=dx*i;n.position.y+=dy*i;n.position.z+=dz*i;n.rotation.y+=rot*Math.PI/180*i;(o.parent||st.root).add(n);out.push(n)}select(out);commit('Array')}
function mirrorX(){const o=st.sel[st.sel.length-1];if(!o)return;const n=cloneObj(o);if(!n)return;n.name=uniqueName(o.name+' mirror');n.position.x=-o.position.x;n.scale.x=-o.scale.x;n.rotation.y=-o.rotation.y;n.rotation.z=-o.rotation.z;(o.parent||st.root).add(n);select([o,n]);commit('Mirror')}
/* rigged imports (Mixamo, Blender, our own .glb): skeleton → rig, file weights kept, first animation → keys */
const MIXAMO={Hips:'Hips',Spine:'Spine',Spine1:'Chest',Spine2:'Chest2',Neck:'Neck',Head:'Head',LeftShoulder:'Shoulder.L',LeftArm:'UpperArm.L',LeftForeArm:'Forearm.L',LeftHand:'Hand.L',RightShoulder:'Shoulder.R',RightArm:'UpperArm.R',RightForeArm:'Forearm.R',RightHand:'Hand.R',LeftUpLeg:'Thigh.L',LeftLeg:'Shin.L',LeftFoot:'Foot.L',RightUpLeg:'Thigh.R',RightLeg:'Shin.R',RightFoot:'Foot.R'};
function niceBone(n){n=String(n||'Bone').replace(/^mixamorig\d*[:_]?/i,'');if(MIXAMO[n])return MIXAMO[n];return n.replace(/_(L|R)$/,'.$1').slice(0,60)}
/* ---------- reading imported models ----------
   A file's picture is redrawn once into the orientation the studio uses (glTF stores pictures the other way up). */
let blit=null;
// glTF counts texture rows from the top: the points are turned to match, so the pictures stay the right way up
const topDown=(x)=>{const t=x&&(x.map||x.normalMap||x.emissiveMap||x.roughnessMap||x.metalnessMap||x.aoMap||x.bumpMap);return !!t&&t.flipY===false};
function texURL(t,o){
  if(!t||!t.image)return null;o=o||{};const im=t.image,W=im.width||im.videoWidth||im.naturalWidth,H=im.height||im.videoHeight||im.naturalHeight;if(!W||!H)return null;
  const key=(o.alpha?'a':'')+(o.data?'d':'')+(o.td?'t':''),turn=(t.flipY===false)!==!!o.td;t.userData=t.userData||{};const seen=t.userData.urls=t.userData.urls||{};if(seen[key])return seen[key];
  const M=o.max||2048,k=Math.min(1,M/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');let ok=false;
  try{if(typeof im.data==='undefined'&&!t.isCompressedTexture){if(turn){g.translate(0,h);g.scale(1,-1)}g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,h);ok=true}}catch(e){}
  if(!ok)try{ // compressed or raw pictures can't be drawn on a page: let the graphics card copy them
    const r=st.renderer,col=t.colorSpace===T.SRGBColorSpace;if(!blit){const cam=new T.OrthographicCamera(-1,1,1,-1,0,1),sc=new T.Scene(),mt=new T.ShaderMaterial({uniforms:{t:{value:null},s:{value:0},f:{value:0}},vertexShader:'varying vec2 v;uniform float f;void main(){v=vec2(uv.x,f>0.5?1.0-uv.y:uv.y);gl_Position=vec4(position.xy,0.0,1.0);}',fragmentShader:'uniform sampler2D t;uniform float s;varying vec2 v;void main(){vec4 c=texture2D(t,v);if(s>0.5)c.rgb=mix(c.rgb*12.92,1.055*pow(max(c.rgb,vec3(0.0)),vec3(1.0/2.4))-0.055,step(0.0031308,c.rgb));gl_FragColor=c;}',depthTest:false});sc.add(new T.Mesh(new T.PlaneGeometry(2,2),mt));blit={cam,sc,mt}}
    const rt=new T.WebGLRenderTarget(w,h),old=r.getRenderTarget(),tm=r.toneMapping,px=new Uint8Array(w*h*4);blit.mt.uniforms.t.value=t;blit.mt.uniforms.s.value=col?1:0;blit.mt.uniforms.f.value=0;r.toneMapping=T.NoToneMapping;r.setRenderTarget(rt);r.clear();r.render(blit.sc,blit.cam);r.readRenderTargetPixels(rt,0,0,w,h,px);r.setRenderTarget(old);r.toneMapping=tm;rt.dispose();
    const id=g.createImageData(w,h);for(let y=0;y<h;y++){const r=o.td?y:h-1-y;id.data.set(px.subarray(r*w*4,(r+1)*w*4),y*w*4)}g.setTransform(1,0,0,1,0,0);g.putImageData(id,0,0);ok=true}catch(e){console.warn(e)}
  if(!ok)return null;let clear=false;if(o.alpha){const q=document.createElement('canvas');q.width=q.height=64;const z=q.getContext('2d',{willReadFrequently:true});z.drawImage(c,0,0,64,64);const d=z.getImageData(0,0,64,64).data;for(let i=3;i<d.length;i+=4)if(d[i]<250){clear=true;break}}
  let url=c.toDataURL('image/webp',o.data?0.95:0.9);if(!/^data:image\/webp/.test(url))url=c.toDataURL(clear?'image/png':'image/jpeg',0.9);return seen[key]=url;
}
const texHasHoles=(url)=>!!url&&/^data:image\/(webp|png)/.test(url);
// the material of any 3D format, as studio settings
function matOf(sm){
  const M=DEF_MAT();if(!sm)return M;const hex=(c)=>'#'+c.getHexString(),basic=sm.isMeshBasicMaterial,td=topDown(sm);
  if(sm.color)M.color=hex(sm.color);if(sm.metalness!=null)M.metal=Math.max(0,Math.min(1,sm.metalness));
  if(sm.roughness!=null)M.rough=Math.max(0,Math.min(1,sm.roughness));else if(sm.shininess!=null)M.rough=Math.max(0.15,Math.min(1,Math.pow(2/(Math.max(0,sm.shininess)+2),0.25)));else M.rough=0.8;
  const see=!!sm.transparent||sm.alphaTest>0;if(sm.opacity<1&&sm.transparent)M.opacity=Math.max(0.05,sm.opacity);if(sm.flatShading)M.flat=1;if(sm.wireframe)M.wire=1;if(sm.transmission>0)M.glass=Math.min(1,sm.transmission);if(sm.clearcoat>0)M.clear=Math.min(1,sm.clearcoat);
  M.map=texURL(sm.map,{alpha:see,td});if(M.map&&see&&texHasHoles(M.map)){if(sm.alphaTest>0&&!sm.transparent)M.alphaCut=Math.min(0.95,sm.alphaTest);else M.blend=1}
  if(!M.map&&sm.alphaMap)M.map=null;
  if(sm.normalMap){M.bump=texURL(sm.normalMap,{data:1,td});if(M.bump){M.bumpType='normal';M.bumpS=Math.min(3,Math.abs(sm.normalScale?sm.normalScale.x:1)||1);M.bumpFY=sm.normalScale&&sm.normalScale.y<0?1:0}}else if(sm.bumpMap){M.bump=texURL(sm.bumpMap,{data:1,td});if(M.bump)M.bumpS=Math.min(3,Math.abs(+sm.bumpScale||1)/2||0.5)}
  if(sm.roughnessMap)M.roughMap=texURL(sm.roughnessMap,{data:1,td});if(sm.metalnessMap)M.metalMap=texURL(sm.metalnessMap,{data:1,td});if(sm.aoMap)M.aoMap=texURL(sm.aoMap,{data:1,max:1024,td});
  if(sm.emissive&&(sm.emissive.r+sm.emissive.g+sm.emissive.b)>0.004){M.emis=hex(sm.emissive);M.emisI=Math.min(5,sm.emissiveIntensity==null?1:sm.emissiveIntensity);if(sm.emissiveMap)M.emisMap=texURL(sm.emissiveMap,{td})}
  if(basic){M.emis=M.color;M.emisI=1;M.emisMap=M.map;M.color='#000000';M.rough=1} // “unlit” models keep their exact colours
  if(sm.vertexColors)M.vcol=1;return M;
}
/* One piece per material, holding only the points it uses, indexed, with the shading of the file. at(i, out) gives the
   place of point i; extra attributes (weights) come along through keep(i). */
function pieces(m,at){
  const g=m.geometry,A=g.attributes,P=A.position;if(!P)return [];const ms=Array.isArray(m.material)?m.material:[m.material],total=g.index?g.index.count:P.count,sets=new Map();
  if(ms.length>1&&g.groups&&g.groups.length)for(const q of g.groups){const k=ms[q.materialIndex]?q.materialIndex:0;if(!sets.has(k))sets.set(k,[]);sets.get(k).push([q.start,Math.min(total,q.start+q.count)])}else sets.set(0,[[0,total]]);
  const uvT=ms.map(x=>{const t=x&&(x.map||x.normalMap||x.emissiveMap||x.roughnessMap||x.metalnessMap||x.aoMap||x.bumpMap),td=topDown(x);if(!t)return null;const ch=t.channel>0&&A['uv'+t.channel]?A['uv'+t.channel]:A.uv;let M=null;try{if(t.matrixAutoUpdate)t.updateMatrix();const e=t.matrix.elements;if(Math.abs(e[0]-1)+Math.abs(e[4]-1)+Math.abs(e[1])+Math.abs(e[3])+Math.abs(e[6])+Math.abs(e[7])>1e-5)M=e.slice()}catch(err){}return {ch,M,td}});
  const out=[],v=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m.matrixWorld),flip=!m.isSkinnedMesh&&m.matrixWorld.determinant()<0;
  for(const [k,ranges] of sets){
    const to=new Int32Array(P.count).fill(-1),src=[],idx=[];for(const [a,b] of ranges)for(let i=a;i<b;i++){const q=g.index?g.index.getX(i):i;if(q>=P.count)continue;if(to[q]<0){to[q]=src.length;src.push(q)}idx.push(to[q])}
    idx.length-=idx.length%3;if(!idx.length)continue;const n=src.length,pos=new Float32Array(n*3),nor=A.normal?new Float32Array(n*3):null,U=uvT[k]||{ch:A.uv},uv=U.ch?new Float32Array(n*2):null,col=A.color&&ms[k]&&ms[k].vertexColors?new Float32Array(n*3):null;
    for(let i=0;i<n;i++){const q=src[i];at(q,v);pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z;if(nor){v.fromBufferAttribute(A.normal,q).applyMatrix3(nm).normalize();nor[i*3]=v.x;nor[i*3+1]=v.y;nor[i*3+2]=v.z}
      if(uv){let x=U.ch.getX(q),y=U.ch.getY(q);if(U.M){const e=U.M,x2=e[0]*x+e[3]*y+e[6];y=e[1]*x+e[4]*y+e[7];x=x2}uv[i*2]=x;uv[i*2+1]=U.td?1-y:y}if(col){col[i*3]=A.color.getX(q);col[i*3+1]=A.color.getY(q);col[i*3+2]=A.color.getZ(q)}}
    if(flip)for(let f=0;f<idx.length;f+=3){const t=idx[f+1];idx[f+1]=idx[f+2];idx[f+2]=t}
    out.push(Object.assign(weldPiece(pos,nor,uv,col,idx,!g.index||!nor),{mat:ms[k]||ms[0],src,multi:sets.size>1}));
  }
  return out;
}
// joins points that are the same in every way and notes which others share a place and a direction
function weldPiece(pos,nor,uv,col,idx,join){
  let n=pos.length/3,mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<n;i++)for(let k=0;k<3;k++){const v=pos[i*3+k];if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v}
  const size=Math.max(mx[0]-mn[0],mx[1]-mn[1],mx[2]-mn[2],1e-9),q=1e5/size,cell=(i,k)=>Math.round((pos[i*3+k]-mn[k])*q);
  const table=(keys)=>{let c=1;while(c<n*2)c<<=1;const T0=new Int32Array(c).fill(-1),next=new Int32Array(n).fill(-1);return {find(i,same){let h=keys(i)&(c-1);for(let j=T0[h];j>=0;j=next[j])if(same(i,j))return j;next[i]=T0[h];T0[h]=i;return i}}};
  const X=new Int32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)X[i*3+k]=cell(i,k);const hp=(i)=>(Math.imul(X[i*3],73856093)^Math.imul(X[i*3+1],19349663)^Math.imul(X[i*3+2],83492791))>>>0,sp=(a,b)=>X[a*3]===X[b*3]&&X[a*3+1]===X[b*3+1]&&X[a*3+2]===X[b*3+2];
  if(!nor){ // no shading in the file: smooth, with edges sharper than 40° kept
    const Fn=idx.length/3,fn=new Float32Array(Fn*3),near=new Map(),Tb=table(hp),rep=new Int32Array(n);for(let i=0;i<n;i++)rep[i]=Tb.find(i,sp);
    for(let f=0;f<Fn;f++){const a=idx[f*3]*3,b=idx[f*3+1]*3,c=idx[f*3+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2];fn[f*3]=uy*vz-uz*vy;fn[f*3+1]=uz*vx-ux*vz;fn[f*3+2]=ux*vy-uy*vx}
    const cnt=new Int32Array(n+1);for(let e=0;e<idx.length;e++)cnt[rep[idx[e]]+1]++;for(let i=0;i<n;i++)cnt[i+1]+=cnt[i];const fill=cnt.slice(),lst=new Int32Array(idx.length);for(let e=0;e<idx.length;e++)lst[fill[rep[idx[e]]]++]=(e/3)|0;
    const N=idx.length,p2=new Float32Array(N*3),n2=new Float32Array(N*3),u2=uv?new Float32Array(N*2):null,c2=col?new Float32Array(N*3):null,cs=Math.cos(40*Math.PI/180),src=new Int32Array(N);
    for(let e=0;e<N;e++){const i=idx[e],f=(e/3)|0,x=fn[f*3],y=fn[f*3+1],z=fn[f*3+2],l=Math.hypot(x,y,z)||1;let sx=0,sy=0,sz=0;for(let j=cnt[rep[i]];j<cnt[rep[i]+1];j++){const t=lst[j]*3,l2=Math.hypot(fn[t],fn[t+1],fn[t+2])||1;if((fn[t]*x+fn[t+1]*y+fn[t+2]*z)/(l*l2)>=cs){sx+=fn[t];sy+=fn[t+1];sz+=fn[t+2]}}const L=Math.hypot(sx,sy,sz)||1;
      n2[e*3]=sx/L;n2[e*3+1]=sy/L;n2[e*3+2]=sz/L;for(let k=0;k<3;k++){p2[e*3+k]=pos[i*3+k];if(c2)c2[e*3+k]=col[i*3+k]}if(u2){u2[e*2]=uv[i*2];u2[e*2+1]=uv[i*2+1]}src[e]=i}
    const r=weldPiece(p2,n2,u2,c2,Array.from({length:N},(_,i)=>i),true);r.from=r.from?r.from.map(i=>src[i]):Array.from(src);return r}
  let from=null;
  if(join){const eq=(a,b)=>sp(a,b)&&Math.abs(nor[a*3]-nor[b*3])+Math.abs(nor[a*3+1]-nor[b*3+1])+Math.abs(nor[a*3+2]-nor[b*3+2])<0.02&&(!uv||Math.abs(uv[a*2]-uv[b*2])+Math.abs(uv[a*2+1]-uv[b*2+1])<1e-5)&&(!col||Math.abs(col[a*3]-col[b*3])+Math.abs(col[a*3+1]-col[b*3+1])+Math.abs(col[a*3+2]-col[b*3+2])<0.004);
    const Tb=table(hp),to=new Int32Array(n);from=[];const slot=new Int32Array(n).fill(-1);for(let i=0;i<n;i++){const r=Tb.find(i,eq);if(slot[r]<0){slot[r]=from.length;from.push(r)}to[i]=slot[r]}
    if(from.length<n){const pk=(a,k)=>{const r=new Float32Array(from.length*k);for(let i=0;i<from.length;i++)for(let j=0;j<k;j++)r[i*k+j]=a[from[i]*k+j];return r};pos=pk(pos,3);nor=pk(nor,3);if(uv)uv=pk(uv,2);if(col)col=pk(col,3);idx=idx.map(i=>to[i]);const y=new Int32Array(from.length*3);for(let i=0;i<from.length;i++)for(let k=0;k<3;k++)y[i*3+k]=X[from[i]*3+k];X.set(y);n=from.length}else from=null}
  const Tw=table(hp),W=new Uint32Array(n);for(let i=0;i<n;i++)W[i]=Tw.find(i,(a,b)=>sp(a,b)&&nor[a*3]*nor[b*3]+nor[a*3+1]*nor[b*3+1]+nor[a*3+2]*nor[b*3+2]>0.97);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));if(uv)geo.setAttribute('uv',new T.BufferAttribute(uv,2));if(col)geo.setAttribute('color',new T.BufferAttribute(col,3));geo.setIndex(new T.BufferAttribute(n>65535?Uint32Array.from(idx):Uint16Array.from(idx),1));geo.userData.weld=W;return {geo,from};
}
const partAt=(m)=>(i,o)=>{if(m.getVertexPosition)m.getVertexPosition(i,o);else o.fromBufferAttribute(m.geometry.attributes.position,i);o.applyMatrix4(m.matrixWorld)};
/* The changes of form a file brings along (morph targets, blend shapes) become face shapes. rest() switches them off while the pieces are read. */
function morphRest(m){const f=m.morphTargetInfluences,L=m.geometry.morphAttributes&&m.geometry.morphAttributes.position;if(!f||!L||!L.length)return null;const was=f.slice();for(let i=0;i<f.length;i++)f[i]=0;return was}
function morphsOf(m,p,at,was,made){
  if(!was)return;const g=m.geometry,L=g.morphAttributes.position,P0=g.attributes.position,rel=g.morphTargetsRelative,f=m.morphTargetInfluences,names=[];for(const k of Object.keys(m.morphTargetDictionary||{}))names[m.morphTargetDictionary[k]]=k;
  const n=p.geo.attributes.position.count,B=p.geo.attributes.position.array,src=(i)=>p.src[p.from?p.from[i]:i],v=new T.Vector3();p.geo.computeBoundingSphere();const lim=p.geo.boundingSphere.radius*1e-5,out=[],map=[];
  for(let t=0;t<Math.min(L.length,f.length,400);t++){const A=L[t],I=[],Dv=[];f[t]=1;for(let i=0;i<n;i++){const q=src(i);if(rel?!A.getX(q)&&!A.getY(q)&&!A.getZ(q):A.getX(q)===P0.getX(q)&&A.getY(q)===P0.getY(q)&&A.getZ(q)===P0.getZ(q))continue;at(q,v);const x=v.x-B[i*3],y=v.y-B[i*3+1],z=v.z-B[i*3+2];if(Math.abs(x)+Math.abs(y)+Math.abs(z)>lim){I.push(i);Dv.push(x,y,z)}}f[t]=0;if(!I.length)continue;out.push({id:'m'+t+Math.random().toString(36).slice(2,6),name:String(names[t]||'Shape '+(t+1)).slice(0,60),v:Math.max(0,Math.min(1,was[t]||0)),i:Uint32Array.from(I),d:Float32Array.from(Dv)});map.push(t)}
  if(out.length&&made)made.push({m,map,shapes:out});return out.length?out:undefined;
}
const hasMorphKeys=(clip)=>!!clip&&clip.tracks.some(t=>/morphTargetInfluences/.test(t.name));
const pieceName=(m,p,def)=>(m.name||def)+(p.multi&&p.mat&&p.mat.name?' · '+p.mat.name:'');
function morphKey(q,f){q.shapes.forEach((s,i)=>{s.v=Math.max(0,Math.min(1,+q.m.morphTargetInfluences[q.map[i]]||0))});const R=info(q.o);(R.keys=R.keys||[]).push(snapKey(q.o,f))}
/* numbers of a point, also where a file keeps all its lists woven into one */
const compOf=(a,i,k)=>a.getComponent?a.getComponent(i,k):k===0?a.getX(i):k===1?a.getY(i):k===2?a.getZ(i):a.getW(i);
function importRigged(obj3,anims,name){
  const skm=[];obj3.traverse(m=>{if(m.isSkinnedMesh&&m.skeleton)skm.push(m)});
  obj3.updateMatrixWorld(true);for(const m of skm){try{m.skeleton.update()}catch(e){}}
  // one bone list for every skinned part (files often give each mesh its own Skeleton over shared bones)
  const bones=[],idx=new Map();for(const m of skm)for(const b of m.skeleton.bones)if(b&&!idx.has(b)){idx.set(b,bones.length);bones.push(b)}
  // Rest pose straight from the scene as three.js draws it (world space). Using the files' inverse bind
  // matrices instead breaks on models whose root node scales/rotates the skeleton (Sketchfab's cm → m,
  // Z-up → Y-up): the bones then sit in another space from the mesh, and the mesh shrinks to nothing.
  const restW=bones.map(b=>b.matrixWorld.clone());
  const head=restW.map(m=>new T.Vector3().setFromMatrixPosition(m)),bq=restW.map(m=>{const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3();m.decompose(p,q,s);return q});
  const size=new T.Box3().setFromPoints(head.length?head:[new T.Vector3()]).getSize(new T.Vector3()).length()||1;
  const used=new Set(),B=bones.map((b,i)=>{let nm=niceBone(b.name),n=nm,k=2;while(used.has(n))n=nm+' '+(k++);used.add(n);
    const kids=b.children.filter(c=>idx.has(c)).map(c=>head[idx.get(c)]);
    let tail;if(kids.length){tail=kids.reduce((a,v)=>a.add(v),new T.Vector3()).multiplyScalar(1/kids.length)}else{const par=b.parent&&idx.has(b.parent)?head[idx.get(b.parent)]:null;const len=par?Math.max(size*0.02,head[i].distanceTo(par)*0.6):size*0.05;tail=head[i].clone().add(new T.Vector3(0,1,0).applyQuaternion(bq[i]).multiplyScalar(len))}
    if(tail.distanceTo(head[i])<size*0.005)tail=head[i].clone().add(new T.Vector3(0,size*0.03,0));
    return {id:'i'+i+'_'+Date.now().toString(36),name:n,head:arr(head[i].toArray()),tail:arr(tail.toArray()),parent:null}});
  bones.forEach((b,i)=>{if(b.parent&&idx.has(b.parent))B[i].parent=B[idx.get(b.parent)].id});
  const rig=newRig(B,name);
  // skinned parts: each vertex where it is actually drawn at rest, with the file's weights remapped to the shared bone list
  const made=[],v=new T.Vector3(),tf=(m,i,out)=>(m.applyBoneTransform?m.applyBoneTransform(i,out):m.boneTransform(i,out));
  for(const m of skm){
    const g=m.geometry,P=g.attributes.position,at=(i,o)=>{if(m.getVertexPosition)m.getVertexPosition(i,o);else{o.fromBufferAttribute(P,i);tf(m,i,o)}o.applyMatrix4(m.matrixWorld)};
    const si=g.attributes.skinIndex,sw=g.attributes.skinWeight,map=m.skeleton.bones.map(b=>idx.has(b)?idx.get(b):0);
    const was=morphRest(m);for(const p of pieces(m,at)){const sh=morphsOf(m,p,at,was,made);
      const mm=makeMesh(p.geo,newRec('mesh',Object.assign({mat:matOf(p.mat)},sh?{shapes:sh}:{})));if(sh)made[made.length-1].o=mm;mm.name=pieceName(m,p,'Body');if(m.visible===false)mm.visible=false;rig.add(mm);
      const n=p.geo.attributes.position.count,src=(i)=>p.src[p.from?p.from[i]:i];
      if(si&&sw){const I=new Array(n*4),W=new Array(n*4);for(let q=0;q<n;q++){const o=src(q);for(let k=0;k<4;k++){I[q*4+k]=map[compOf(si,o,k)]||0;W[q*4+k]=+compOf(sw,o,k).toFixed(4)}}info(mm).skin={rig:rig.uuid,idx:I,wt:W}}
      else info(mm).skin={rig:rig.uuid};
    }
    if(was)was.forEach((x,i)=>{m.morphTargetInfluences[i]=x});
  }
  // plain (unskinned) parts — eyes, teeth, armour pieces… — follow the bone they hang from
  const rigid=[];obj3.traverse(m=>{if(m.isMesh&&!m.isSkinnedMesh)rigid.push(m)});
  for(const m of rigid){
    let p=m.parent,bi=-1;while(p){if(idx.has(p)){bi=idx.get(p);break}p=p.parent}
    const was=morphRest(m);for(const p of pieces(m,partAt(m))){const sh=morphsOf(m,p,partAt(m),was,made);
      const mm=makeMesh(p.geo,newRec('mesh',Object.assign({mat:matOf(p.mat)},sh?{shapes:sh}:{})));if(sh)made[made.length-1].o=mm;mm.name=pieceName(m,p,'Part');if(m.visible===false)mm.visible=false;rig.add(mm);
      const n=p.geo.attributes.position.count;
      if(bi>=0){const I=new Array(n*4).fill(0),W=new Array(n*4).fill(0);for(let q=0;q<n;q++){I[q*4]=bi;W[q*4]=1}info(mm).skin={rig:rig.uuid,idx:I,wt:W}}else info(mm).skin={rig:rig.uuid};
    }
    if(was)was.forEach((x,i)=>{m.morphTargetInfluences[i]=x});
  }
  // the animations, sampled as poses (world rotation change of each bone, made relative to its parent): with the moves panel each becomes a move
  const clip=(anims||[]).find(c=>c&&c.duration>0),R0=rigOf(rig);let asMoves=false;
  if(clip&&HOOK.moves){
    const bqi=bq.map(q=>q.clone().invert()),FP=HOOK.moves.FPS,ri=bones.findIndex(b=>!(b.parent&&idx.has(b.parent))),L=[];let all=0;
    for(const c of anims.slice(0,300)){if(!c||!(c.duration>0)||all>60000)continue;const mix=new T.AnimationMixer(obj3);mix.clipAction(c).play();const n=Math.min(20000,Math.max(1,Math.round(c.duration*FP))),P=[];all+=n;
      for(let f=0;f<=n;f++){mix.setTime(Math.min(c.duration*(1-1e-7),f/FP));obj3.updateMatrixWorld(true);const d=bones.map((b,i)=>b.getWorldQuaternion(new T.Quaternion()).multiply(bqi[i])),pose={},pt={},wp=bones.map(b=>b.getWorldPosition(new T.Vector3()));bones.forEach((b,i)=>{const pi=b.parent&&idx.has(b.parent)?idx.get(b.parent):-1,inv=pi>=0?d[pi].clone().invert():null,q=(inv?inv.clone().multiply(d[i]):d[i].clone()).normalize();if(Math.abs(q.w)<0.99999)pose[B[i].id]=q.toArray();if(inv)pt[B[i].id]=wp[i].clone().sub(wp[pi]).applyQuaternion(inv).sub(head[i]).add(head[pi]).toArray();else if(i!==ri)pt[B[i].id]=wp[i].clone().sub(head[i]).sub(wp[ri]).add(head[ri]).toArray()});P.push({pose,pt,rp:bones[ri].getWorldPosition(new T.Vector3()).sub(head[ri]).toArray()})}
      mix.stopAllAction();mix.uncacheRoot(obj3);L.push(HOOK.moves.clipOf(c.name||'Animation '+(L.length+1),R0,P,null,size*.004))}
    if(L.length){HOOK.moves.fromFile(rig,L);asMoves=true}
  }
  if(clip&&(!asMoves||hasMorphKeys(clip)&&made.length)){
    const mix=new T.AnimationMixer(obj3);mix.clipAction(clip).play();const fps=+st.set.fps||24,n=Math.max(2,Math.round(clip.duration*fps)),step=n>120?Math.ceil(n/120):1,R=rigOf(rig);R.keys=[];
    const bqi=bq.map(q=>q.clone().invert()),mk=hasMorphKeys(clip);
    for(let f=0;f<=n;f+=step){mix.setTime(Math.min(clip.duration,f/fps));obj3.updateMatrixWorld(true);
      const d=bones.map((b,i)=>b.getWorldQuaternion(new T.Quaternion()).multiply(bqi[i]));
      R.pose={};bones.forEach((b,i)=>{const pi=b.parent&&idx.has(b.parent)?idx.get(b.parent):-1;const q=pi>=0?d[pi].clone().invert().multiply(d[i]):d[i].clone();q.normalize();if(Math.abs(q.w)<0.99999)R.pose[B[i].id]=arr(q.toArray())});
      const ri=bones.findIndex(b=>!(b.parent&&idx.has(b.parent))),rp=bones[ri].getWorldPosition(new T.Vector3()).sub(head[ri]);R.rootPos=rp.lengthSq()>1e-10?arr(rp.toArray()):undefined;
      if(!asMoves)R.keys.push(snapKey(rig,Math.round(f)));if(mk)for(const q of made)morphKey(q,Math.round(f))}
    st.set.frames=Math.max(st.set.frames|0,n+1);if(asMoves){R.pose={};R.rootPos=undefined}applyFrame(0);
  }else if(asMoves)applyFrame(0);
  for(const q of made)reeval(q.o);return rig;
}
/* ---------- model import: many formats, multi-file and .zip packages ----------
   glTF/GLB (incl. Draco, KTX2 and meshopt compression), FBX, OBJ (+MTL), Collada .dae, USDZ, STL, PLY, 3DS,
   3MF, VRML .wrl, MagicaVoxel .vox, AMF. Pick the model together with its .bin / texture files, or a .zip
   the way Sketchfab and other sites hand them out: files are matched by name, whatever folder they were in. */
const MODEL_EXT=['glb','gltf','vrm','fbx','blend','obj','dae','usdz','usda','usdc','3mf','stl','ply','3ds','wrl','vrml','vox','amf'];
// the file picker lists 3D models (and .zip packages) only; loose textures / .bin files can still be
// added by switching the dialog to “All files”, or are picked up from a .zip
const IMPORT_ACCEPT='.'+MODEL_EXT.join(',.')+',.zip';
const xload=(p)=>import(CDN+'/examples/jsm/'+p+'/+esm');
const XL={};async function X(name,path){if(!XL[name])XL[name]=await xload(path);return XL[name]}
async function unzipTo(map,file){
  const {unzipSync}=await X('fflate','libs/fflate.module.js');
  if(file.size>400*1048576)throw new Error('That .zip is over 400 MB');
  const files=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:(f)=>!/(^|\/)(__MACOSX|\.)/.test(f.name)&&f.originalSize<300*1048576});
  for(const [path,data] of Object.entries(files)){if(path.endsWith('/'))continue;const nm=path.split('/').pop();map.set(path.toLowerCase(),new File([data],nm));if(!map.has(nm.toLowerCase()))map.set(nm.toLowerCase(),new File([data],nm))}
}
/* Blender .blend: read directly (meshes, object placement, material colours from the Principled BSDF).
   Compressed files (zstd in Blender 3.0+, gzip before that) are unpacked first. */
async function loadBlend(f){
  if(!window.SupBlend)throw new Error('the .blend reader didn’t load');
  let u8=new Uint8Array(await f.arrayBuffer());const kind=window.SupBlend.isCompressed(u8);
  if(kind==='zstd'){const z=await import('https://cdn.jsdelivr.net/npm/fzstd@0.1.1/+esm');u8=z.decompress(u8)}
  else if(kind==='gzip'){const {gunzipSync}=await X('fflate','libs/fflate.module.js');u8=gunzipSync(u8)}
  const r=window.SupBlend.parse(u8);
  if(!r.objects.length)throw new Error(r.objectCount?'no mesh objects in this .blend (only lights, cameras or other types)':'this .blend has no objects');
  const root=new T.Group();root.name=f.name.replace(/\.[^.]+$/,'');
  const lin=(c)=>new T.Color().setRGB(c[0],c[1],c[2]);
  for(const o of r.objects){
    const P=o.positions,O=o.offsets,CV=o.corners,UV=o.uv,MI=o.matIndex,m=o.matrix,nf=O.length-1;
    // world position, then Blender's Z-up turned into Y-up
    const wp=(v)=>{const x=P[v*3],y=P[v*3+1],z=P[v*3+2];const X=m[0]*x+m[4]*y+m[8]*z+m[12],Y=m[1]*x+m[5]*y+m[9]*z+m[13],Z=m[2]*x+m[6]*y+m[10]*z+m[14];return [X,Z,-Y]};
    const W=new Float32Array((P.length/3)*3);for(let v=0;v<P.length/3;v++){const q=wp(v);W[v*3]=q[0];W[v*3+1]=q[1];W[v*3+2]=q[2]}
    const det=m[0]*(m[5]*m[10]-m[9]*m[6])-m[4]*(m[1]*m[10]-m[9]*m[2])+m[8]*(m[1]*m[6]-m[5]*m[2]);const flip=det<0;
    const groups=new Map();
    for(let fi=0;fi<nf;fi++){const a=O[fi],b=O[fi+1];if(b-a<3)continue;const g=MI?Math.max(0,MI[fi]):0;let L=groups.get(g);if(!L){L={pos:[],uv:[],sh:0,n:0};groups.set(g,L)}L.n++;if(o.sharp&&o.sharp[fi])L.sh++;
      for(let k=a+1;k<b-1;k++){const tri=flip?[a,k+1,k]:[a,k,k+1];for(const c of tri){const v=CV[c];L.pos.push(W[v*3],W[v*3+1],W[v*3+2]);if(UV)L.uv.push(UV[c*2],UV[c*2+1])}}}
    for(const [gi,L] of groups){if(!L.pos.length)continue;L.flat=L.sh>L.n/2;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(L.pos,3));if(UV&&L.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(L.uv,2));
      let gm=g;try{gm=L$.BGU.mergeVertices(g,1e-6)}catch(e){}gm.computeVertexNormals();
      const s=o.slots[gi]||o.slots[0];const mat=new T.MeshStandardMaterial({color:s?lin(s.color):new T.Color(0xbfc4cc),metalness:s?Math.min(1,Math.max(0,s.metal)):0,roughness:s?Math.min(1,Math.max(0,s.rough)):0.5});
      if(s&&s.alpha<0.999){mat.transparent=true;mat.opacity=Math.max(0.05,s.alpha)}
      if(s&&s.emis&&+s.emisI>0){mat.emissive=lin(s.emis);mat.emissiveIntensity=s.emisI}
      if(L.flat)mat.flatShading=true;
      const mesh=new T.Mesh(gm,mat);mesh.name=o.name+(groups.size>1&&s?' · '+s.name:'');if(o.hidden)mesh.visible=false;root.add(mesh)}
  }
  try{logMsg('info','Read Blender '+String(r.version).replace(/^0?(\d)(\d\d)$/,'$1.$2')+' file: '+r.objects.length+' mesh object'+(r.objects.length===1?'':'s')+' (modifiers and textures from node trees aren’t applied)')}catch(e){}
  return root;
}
async function importFile(f){return importFiles([f])}
async function importFiles(list){
  const map=new Map();let busy=null;
  try{
    for(const f of list){if(/\.zip$/i.test(f.name)){busy=busy||toast('Unpacking '+f.name+'…');await unzipTo(map,f)}else{map.set(f.name.toLowerCase(),f)}}
    // the model: best format first (a package may hold e.g. both .gltf and .fbx)
    let main=null;for(const ext of MODEL_EXT){for(const [k,f] of map){if(k.endsWith('.'+ext)){main=f;break}}if(main)break}
    if(!main){const names=[...map.keys()].map(k=>k.split('/').pop());
      if(names.some(n=>/\.(max|c4d|ma|mb|skp)$/.test(n)))return toast('That’s a native app file — export it as .glb, .fbx or .obj first');
      return toast('No 3D model found. Supported: '+MODEL_EXT.filter(e=>e!=='usda'&&e!=='usdc'&&e!=='vrml').join(', ')+' (or a .zip of them)')}
    await importModel(main,map);
  }catch(e){console.warn(e);const m=String(e&&e.message||e);const b=m.match(/load buffer "([^"]+)"/);
    toast(b?'This model needs “'+b[1]+'” — select it together with the model (and its textures), or import the whole .zip':'Couldn’t import that: '+m.slice(0,140))}
}
/* The box the model is fitted and framed by. Some downloads park extra parts far away from the model
   (alternate pieces, props, a hidden base): counted in, they shrink the real model to a speck. Parts
   that sit well clear of where most of the geometry is get hidden (they stay in the scene list) and
   are left out of the fit. */
function mainBox(root){
  root.updateMatrixWorld(true);const parts=[];
  root.traverse(o=>{if(!o.isMesh||!o.geometry||!o.geometry.attributes.position||isHelper(o)||o.userData.helper)return;if(o.parent&&o.parent.userData&&o.parent.userData.helper)return;
    o.geometry.computeBoundingBox();const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);if(b.isEmpty())return;parts.push({o,b,n:o.geometry.attributes.position.count,c:b.getCenter(new T.Vector3())})});
  const all=new T.Box3();for(const p of parts)all.union(p.b);
  if(parts.length<2)return {box:all.isEmpty()?new T.Box3(new T.Vector3(-1,0,-1),new T.Vector3(1,2,1)):all,stray:[]};
  // vertex-weighted median centre, then grow the core from the parts nearest to it until it holds ~90% of the vertices
  const med=(k)=>{const a=parts.map(p=>[p.c[k],p.n]).sort((x,y)=>x[0]-y[0]);const tot=a.reduce((s,x)=>s+x[1],0);let s=0;for(const x of a){s+=x[1];if(s>=tot/2)return x[0]}return a[a.length-1][0]};
  const m=new T.Vector3(med('x'),med('y'),med('z'));const order=parts.slice().sort((a,b)=>a.c.distanceTo(m)-b.c.distanceTo(m));
  const tot=parts.reduce((s,p)=>s+p.n,0);const core=new T.Box3();let got=0;for(const p of order){core.union(p.b);got+=p.n;if(got>=tot*0.9)break}
  const reach=core.clone().expandByScalar(Math.max(core.getSize(new T.Vector3()).length()*1.5,1e-6));
  const keep=new T.Box3(),stray=[];for(const p of parts){if(reach.intersectsBox(p.b))keep.union(p.b);else stray.push(p.o)}
  const allSize=all.getSize(new T.Vector3()).length(),keepSize=keep.getSize(new T.Vector3()).length();
  if(!stray.length||keepSize>allSize*0.6)return {box:all,stray:[]};
  for(const o of stray)o.visible=false;
  try{logMsg('warn',stray.length+' part'+(stray.length>1?'s':'')+' far away from the model '+(stray.length>1?'were':'was')+' hidden: '+stray.slice(0,4).map(o=>o.name).join(', ')+(stray.length>4?'…':'')+' — show them with the eye in the scene list')}catch(e){}
  setTimeout(()=>toast(stray.length+' stray part'+(stray.length>1?'s':'')+' far from the model hidden — see the scene list'),1800);
  return {box:keep,stray};
}
/* the unpackers for squeezed models are files of this page (claude.ai lets nothing be fetched from elsewhere); without them they come from the net */
const decoders={};
async function decoder(id,here,there){try{here(await(decoders[id]=decoders[id]||window.SupModels3D.bin(id)))}catch(e){delete decoders[id];there()}}
async function importModel(f,map){
  const name=f.name.replace(/\.[^.]+$/,''),ext=f.name.split('.').pop().toLowerCase();
  const urls=new Map(),blobURL=(file)=>{if(!urls.has(file))urls.set(file,URL.createObjectURL(file));return urls.get(file)};
  const mainURL=blobURL(f);
  const manager=new T.LoadingManager(),spent=[];let own=null;
  // a texture or .bin the model asks for → the matching file the user gave us (by path, then by bare name)
  manager.setURLModifier((url)=>{if(own&&own[url])return own[url];if(url===mainURL||/^data:/.test(url)||[...urls.values()].includes(url))return url;
    // relative names resolve against the blob: URL of the model, e.g. blob:https://site/scene.bin → scene.bin
    let u=url;try{u=decodeURIComponent(url)}catch(e){}u=u.replace(/^blob:[a-z]+:\/\/[^/]+\//i,'').replace(/^[a-z]+:\/\/[^/]+\//i,'').split(/[?#]/)[0].replace(/\\/g,'/');
    const low=u.toLowerCase(),bare=low.split('/').pop();
    let hit=null;for(const [k,v] of map){if(low.endsWith(k)||k.endsWith('/'+low.replace(/^\.?\//,''))){hit=v;break}}
    if(!hit)hit=map.get(bare)||null;
    if(!hit){const stem=bare.replace(/\.[^.]+$/,'');for(const [k,v] of map){const b=k.split('/').pop();if(b.replace(/\.[^.]+$/,'')===stem&&/\.(png|jpe?g|webp|tga|bmp|gif|ktx2)$/.test(b)){hit=v;break}}}
    if(hit)return blobURL(hit);
    missing.add(bare);return /\.(png|jpe?g|webp|tga|bmp|gif|ktx2|dds)$/.test(bare)?'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=':url});
  const missing=new Set();
  let pend=0,onIdle=null;{const st0=manager.itemStart.bind(manager),en0=manager.itemEnd.bind(manager),er0=manager.itemError.bind(manager);
    manager.itemStart=(u)=>{pend++;st0(u)};const done=()=>{pend=Math.max(0,pend-1);if(!pend&&onIdle)onIdle()};manager.itemEnd=(u)=>{en0(u);done()};manager.itemError=(u)=>{er0(u)}}
  const idle=()=>new Promise(r=>{if(!pend)return r();onIdle=r;setTimeout(r,10000)});
  const load=(Loader)=>new Promise((res,rej)=>{const l=new Loader(manager);l.load(mainURL,res,undefined,rej)});
  let obj3,anims=[];
  toast('Importing '+f.name+'…');
  try{
    if(ext==='glb'||ext==='gltf'||ext==='vrm'){
      const l=new L$.GLTFLoader(manager);
      try{const {DRACOLoader}=await X('draco','loaders/DRACOLoader.js');const d=new DRACOLoader();spent.push(d);await decoder('draco',(P)=>{d._loadLibrary=async(u,t)=>{const x=P[u].b;return t==='text'?new TextDecoder().decode(x):x.slice().buffer}},()=>d.setDecoderPath(CDN+'/examples/jsm/libs/draco/gltf/'));l.setDRACOLoader(d)}catch(e){console.warn(e)}
      try{const {KTX2Loader}=await X('ktx2','loaders/KTX2Loader.js');const k=new KTX2Loader(manager);spent.push(k);await decoder('basis',(P)=>{own=P.urls;if(!own){own=Object.create(null);for(const n of Object.keys(P))own[n]=URL.createObjectURL(new Blob([P[n].b],{type:P[n].t}));Object.defineProperty(P,'urls',{value:own})}k.setTranscoderPath('')},()=>k.setTranscoderPath(CDN+'/examples/jsm/libs/basis/'));if(st&&st.renderer)k.detectSupport(st.renderer);l.setKTX2Loader(k)}catch(e){}
      try{const {MeshoptDecoder}=await X('meshopt','libs/meshopt_decoder.module.js');l.setMeshoptDecoder(MeshoptDecoder)}catch(e){}
      // parse the bytes we already have instead of fetching the file again (fewer moving parts in sandboxed frames)
      const gl=await new Promise(async(res,rej)=>{try{l.parse(await f.arrayBuffer(),'',res,rej)}catch(e){rej(e)}});obj3=gl.scene||gl.scenes&&gl.scenes[0];anims=gl.animations||[];
    }else if(ext==='obj'){
      const ol=new L$.OBJLoader(manager);
      const txt=await f.text();const ml=(txt.match(/^mtllib\s+(.+)$/m)||[])[1];
      if(ml){const mf=map.get(ml.trim().toLowerCase())||map.get(ml.trim().split(/[\\/]/).pop().toLowerCase())||[...map.values()].find(v=>/\.mtl$/i.test(v.name));
        if(mf){try{const {MTLLoader}=await X('mtl','loaders/MTLLoader.js');const mats=new MTLLoader(manager).parse(await mf.text(),'');mats.preload();ol.setMaterials(mats)}catch(e){console.warn(e)}}}
      obj3=ol.parse(txt);
    }else if(ext==='fbx'){const {FBXLoader}=await X('fbx','loaders/FBXLoader.js');obj3=await load(FBXLoader);anims=obj3.animations||[]}
    else if(ext==='dae'){const {ColladaLoader}=await X('dae','loaders/ColladaLoader.js');const r=await load(ColladaLoader);obj3=r.scene;anims=r.scene&&r.scene.animations||[]}
    else if(ext==='usdz'||ext==='usda'||ext==='usdc'){const {USDZLoader}=await X('usdz','loaders/USDZLoader.js');obj3=await load(USDZLoader)}
    else if(ext==='blend'){obj3=await loadBlend(f)}
    else if(ext==='3mf'){const {ThreeMFLoader}=await X('3mf','loaders/3MFLoader.js');obj3=await load(ThreeMFLoader)}
    else if(ext==='3ds'){const {TDSLoader}=await X('3ds','loaders/TDSLoader.js');obj3=await load(TDSLoader)}
    else if(ext==='wrl'||ext==='vrml'){const {VRMLLoader}=await X('vrml','loaders/VRMLLoader.js');obj3=await load(VRMLLoader)}
    else if(ext==='amf'){const {AMFLoader}=await X('amf','loaders/AMFLoader.js');obj3=await load(AMFLoader)}
    else if(ext==='stl'||ext==='ply'){const mod=ext==='stl'?await X('stl','loaders/STLLoader.js'):await X('ply','loaders/PLYLoader.js');const g=await load(ext==='stl'?mod.STLLoader:mod.PLYLoader);
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color:g.attributes.color?0xffffff:0xbfc4cc,vertexColors:!!g.attributes.color}));obj3=new T.Group();obj3.add(m)}
    else if(ext==='vox'){const {VOXLoader,VOXMesh}=await X('vox','loaders/VOXLoader.js');const chunks=await load(VOXLoader);obj3=new T.Group();for(const c of chunks){const m=new VOXMesh(c);m.scale.setScalar(0.1);obj3.add(m)}}
  }finally{for(const x of spent)try{x.dispose()}catch(e){}setTimeout(()=>{for(const u of urls.values())URL.revokeObjectURL(u)},60000)}
  if(!obj3)throw new Error('the file was empty');
  await new Promise(r=>setTimeout(r,30));await idle(); // textures (e.g. from an .mtl) finish loading before we copy them
  obj3.userData._anims=anims;
  if(missing.size)setTimeout(()=>toast('Imported — '+missing.size+' texture/file'+(missing.size>1?'s were':' was')+' missing ('+[...missing].slice(0,3).join(', ')+'). Pick them together with the model or import the .zip'),1400);
  obj3.updateMatrixWorld(true);
  {let sk=false;obj3.traverse(m=>{if(m.isSkinnedMesh&&m.skeleton&&m.skeleton.bones.length)sk=true});
   if(sk){try{const rig=importRigged(obj3,obj3.userData._anims,name);const fit=mainBox(rig),box=fit.box,size=box.getSize(new T.Vector3()).length()||1,k=2.5/size;rig.scale.setScalar(k);const c=box.getCenter(new T.Vector3());rig.position.set(-c.x*k,-box.min.y*k,-c.z*k);
     select([rig]);focusSel();commit('Import '+name);toast('Imported a rigged model'+((rigOf(rig).keys||[]).length?' with its animation — press Space to play':' — choose Pose to move it'));return}catch(e){console.warn(e);toast('Couldn’t read the skeleton; importing it as a still model')}}}
  const grp=new T.Group();grp.userData.s3d=newRec('group');
  const meshes=[];obj3.traverse(m=>{if(m.isMesh)meshes.push(m)});
  const made=[];for(const m of meshes){const was=morphRest(m);for(const p of pieces(m,partAt(m))){const sh=morphsOf(m,p,partAt(m),was,made),mm=makeMesh(p.geo,newRec('mesh',Object.assign({mat:matOf(p.mat)},sh?{shapes:sh}:{})));if(sh)made[made.length-1].o=mm;mm.name=pieceName(m,p,'Part');let v=true;for(let q=m;q&&q!==obj3.parent;q=q.parent)if(q.visible===false)v=false;if(!v)mm.visible=false;grp.add(mm)}if(was)was.forEach((x,i)=>{m.morphTargetInfluences[i]=x})}
  const clip=(anims||[]).find(hasMorphKeys);if(clip&&made.length&&clip.duration>0){const mix=new T.AnimationMixer(obj3);mix.clipAction(clip).play();const fps=+st.set.fps||24,n=Math.max(2,Math.round(clip.duration*fps)),step=n>240?Math.ceil(n/240):1;for(let f=0;f<=n;f+=step){mix.setTime(Math.min(clip.duration,f/fps));for(const q of made)morphKey(q,Math.round(f))}st.set.frames=Math.max(st.set.frames|0,n+1)}for(const q of made)reeval(q.o);
  if(!meshes.length)return toast('No meshes in that file');
  // fit to ~2.5 units and sit on the ground
  const fit=mainBox(grp),box=fit.box,size=box.getSize(new T.Vector3()).length()||1,k=2.5/size;grp.scale.setScalar(k);
  const c=box.getCenter(new T.Vector3());grp.position.set(-c.x*k,0,-c.z*k);addObj(grp,name);focusSel();
}

/* ================= animation ================= */
function snapKey(o,f){const R=info(o),k={f,p:arr(o.position.toArray()),q:arr(o.quaternion.toArray()),s:arr(o.scale.toArray())};if(R.kind==='rig'){k.pose=JSON.parse(JSON.stringify(R.pose||{}));if(R.rootPos)k.rp=R.rootPos.slice();if(R.pt)k.pt=JSON.parse(JSON.stringify(R.pt))}if(R.kind==='mesh')k.c=R.mat.color;if(R.shapes&&R.shapes.length){k.sh={};for(const s of R.shapes)k.sh[s.id]=R4(+s.v||0)}if(R.kind==='light')k.i=+R.light.intensity;if(R.kind==='camera')k.fov=+R.cam.fov;{const x={};if(R.kind==='mesh'){x['mat.opacity']=+R.mat.opacity;x['mat.emisI']=+R.mat.emisI||0}for(const c of R.cons||[])for(const n of ['inf','t'])if(Number.isFinite(c[n]))x['con.'+c.id+'.'+n]=c[n];if(Object.keys(x).length)k.x=x}return k}
function setKey(o,f,quiet){const R=info(o);if(R.kind==='rig'||R.kind==='group')o.traverse(x=>{const q=info(x);if(x!==o&&q&&q.kind==='mesh'&&q.shapes&&q.shapes.length)setKey(x,f,true)});R.keys=(R.keys||[]).filter(k=>k.f!==f);R.keys.push(snapKey(o,f));R.keys.sort((a,b)=>a.f-b.f);if(!quiet){commit('Key');refreshUI();toast('Key at frame '+(f+1))}}
/* keys remember color, opacity and glow. Where these do not change over time, a new one goes for all keys; where they do, for the key at this frame */
function matKeys(o,k){
  const R=info(o),L=R.keys||[];if(!L.length||!['color','opacity','emisI'].includes(k))return;const get=(q)=>k==='color'?q.c:q.x&&q.x['mat.'+k],same=L.every(q=>get(q)===get(L[0])),v=k==='color'?R.mat.color:+R.mat[k]||0;
  for(const q of L){if(!same&&q.f!==st.frame)continue;if(k==='color'){if(q.c!=null)q.c=v}else if(q.x&&('mat.'+k)in q.x)q.x['mat.'+k]=v}
  if(R.cv&&same&&HOOK.stillValue)HOOK.stillValue(o,k,v);
}
function delKey(o,f){const R=info(o);R.keys=(R.keys||[]).filter(k=>k.f!==f);commit('Delete key');refreshUI()}
const ease=(t)=>t*t*(3-2*t);
function lerpHex(a,b,t){const A=new T.Color(a),B=new T.Color(b);return '#'+A.lerp(B,t).getHexString()}
/* ---------- jiggle physics ----------
   Every point of a jiggly mesh is a little spring that chases where the point should be.
   Move the object (gizmo, animation, rig) and the free end lags, overshoots and settles;
   the anchored end stays put. Runs in the viewport, in playback and in Render to timeline. */
const JIG_DEF=()=>({on:1,bounce:0.5,wobble:0.4,amount:1,anchor:'bottom'});
function jigOf(o){const R=info(o);return R&&R.kind==='mesh'&&R.jiggle&&+R.jiggle.on?R.jiggle:null}
function jigReset(o){const J=o.userData.jig;if(!J)return;if(J.geo===o.geometry&&J.geo.attributes.position.count===J.n){J.geo.attributes.position.array.set(J.rest);J.geo.attributes.position.needsUpdate=true;calcNormals(J.geo)}delete o.userData.jig;o.frustumCulled=true}
function jigResetAll(){if(!st)return;for(const o of userObjects())jigReset(o)}
function jigInit(o,P){
  // never deform the editable shape itself
  if(o.geometry===getBase(o)){o.geometry=o.geometry.clone();P=o.geometry.attributes.position}
  const g=o.geometry,n=P.count,rest=Float32Array.from(P.array),w=new Float32Array(n),jg=jigOf(o)||{anchor:'-'};
  let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];for(let i=0;i<n;i++)for(let k=0;k<3;k++){const v=rest[i*3+k];if(v<mn[k])mn[k]=v;if(v>mx[k])mx[k]=v}
  const H=Math.max(1e-6,mx[1]-mn[1]),cx=(mn[0]+mx[0])/2,cy=(mn[1]+mx[1])/2,cz=(mn[2]+mx[2])/2,rad=Math.max(1e-6,Math.hypot(mx[0]-cx,mx[1]-cy,mx[2]-cz));
  for(let i=0;i<n;i++){const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2];let t;
    switch(jg.anchor){case 'top':t=(mx[1]-y)/H;break;case 'center':t=Math.hypot(x-cx,y-cy,z-cz)/rad;break;case 'none':t=1;break;default:t=(y-mn[1])/H}
    w[i]=Math.pow(Math.max(0,Math.min(1,t)),1.4)}
  const J={geo:g,n,rest,w,X:new Float32Array(n*3),V:new Float32Array(n*3),lastM:null,sleep:false,size:rad,anchor:jg.anchor,tick:0};if(jg.anchor==='-')J.w.fill(0);
  o.userData.jig=J;o.frustumCulled=false;return J;
}
function jigStep(dt){
  if(!st||!(dt>0))return;dt=Math.min(dt,1/15);
  for(const o of userObjects()){
    if(HOOK.soft&&HOOK.soft(o))continue;
    const jg=jigOf(o),rig=skinOf(o);
    if((!jg&&!rig)||(st.edit&&st.edit.obj===o)||(st.sculpt&&st.sculpt.obj===o)||!o.visible){if(o.userData.jig)jigReset(o);continue}
    const P=o.geometry&&o.geometry.attributes.position;if(!P)continue;
    let J=o.userData.jig;if(!J||J.geo!==o.geometry||J.n!==P.count||J.anchor!==(jg?jg.anchor:'-'))J=jigInit(o,o.geometry.attributes.position);
    const Pa=o.geometry.attributes.position,a=Pa.array;
    // bones first (where each point should be), then the jiggle chases that
    const tg=(rig&&skinPose(o,J))||J.rest;
    if(!jg){if(J.sk&&J.sk.fresh){a.set(tg);Pa.needsUpdate=true;calcNormals(o.geometry);J.sk.fresh=false}continue}
    if(J.sk&&J.sk.fresh){J.sk.fresh=false;J.sleep=false;J.kick=true}
    o.updateMatrixWorld(true);const M=o.matrixWorld.elements,moved=!J.lastM||M.some((v,i)=>Math.abs(v-J.lastM[i])>1e-7);
    if(!J.lastM){for(let i=0;i<J.n;i++){const x=tg[i*3],y=tg[i*3+1],z=tg[i*3+2];J.X[i*3]=M[0]*x+M[4]*y+M[8]*z+M[12];J.X[i*3+1]=M[1]*x+M[5]*y+M[9]*z+M[13];J.X[i*3+2]=M[2]*x+M[6]*y+M[10]*z+M[14]}}
    J.lastM=M.slice();
    if(J.sleep&&!moved&&!J.kick)continue;J.kick=false;
    const k=30+(+jg.bounce||0)*370,zeta=0.04+(1-(+jg.wobble||0))*0.6,c=2*zeta*Math.sqrt(k),amt=+jg.amount||0,maxOff=J.size*0.5;
    const n=Math.max(1,Math.ceil(dt*240)),h=dt/n;
    const inv=o.matrixWorld.clone().invert().elements;let maxV=0,maxD=0;
    for(let i=0;i<J.n;i++){const w=J.w[i];const i3=i*3;
      const rx=tg[i3],ry=tg[i3+1],rz=tg[i3+2];
      const tx=M[0]*rx+M[4]*ry+M[8]*rz+M[12],ty=M[1]*rx+M[5]*ry+M[9]*rz+M[13],tz=M[2]*rx+M[6]*ry+M[10]*rz+M[14];
      if(!w){J.X[i3]=tx;J.X[i3+1]=ty;J.X[i3+2]=tz;J.V[i3]=J.V[i3+1]=J.V[i3+2]=0;a[i3]=rx;a[i3+1]=ry;a[i3+2]=rz;continue}
      let X=J.X[i3],Y=J.X[i3+1],Z=J.X[i3+2],vx=J.V[i3],vy=J.V[i3+1],vz=J.V[i3+2];
      for(let s2=0;s2<n;s2++){vx+=(k*(tx-X)-c*vx)*h;vy+=(k*(ty-Y)-c*vy)*h;vz+=(k*(tz-Z)-c*vz)*h;X+=vx*h;Y+=vy*h;Z+=vz*h}
      let dx=X-tx,dy=Y-ty,dz=Z-tz;const dl=Math.hypot(dx,dy,dz);if(dl>maxOff){const f=maxOff/dl;dx*=f;dy*=f;dz*=f;X=tx+dx;Y=ty+dy;Z=tz+dz}
      J.X[i3]=X;J.X[i3+1]=Y;J.X[i3+2]=Z;J.V[i3]=vx;J.V[i3+1]=vy;J.V[i3+2]=vz;
      const sp=Math.abs(vx)+Math.abs(vy)+Math.abs(vz);if(sp>maxV)maxV=sp;if(dl>maxD)maxD=dl;
      // back into the object's own space, scaled by this point's freedom
      const lx=inv[0]*X+inv[4]*Y+inv[8]*Z+inv[12],ly=inv[1]*X+inv[5]*Y+inv[9]*Z+inv[13],lz=inv[2]*X+inv[6]*Y+inv[10]*Z+inv[14];
      const m=w*amt;a[i3]=rx+(lx-rx)*m;a[i3+1]=ry+(ly-ry)*m;a[i3+2]=rz+(lz-rz)*m}
    Pa.needsUpdate=true;
    if(J.n<40000||(J.tick++&1)===0)calcNormals(o.geometry);
    // asleep once everything has settled; wakes when the object moves again
    J.sleep=maxV<J.size*1e-3&&maxD<J.size*1e-3;
    if(J.sleep){a.set(tg);Pa.needsUpdate=true;calcNormals(o.geometry)}
  }
}
/* where the points of a mesh are right now without cloth or jiggle: pose and sliders only */
function posed(o){
  const P=o.geometry&&o.geometry.attributes.position;if(!P)return null;const rig=skinOf(o),J0=o.userData.jig;if(!rig&&!J0)return P.array;
  let J=J0;if(!J||J.geo!==o.geometry||J.n!==P.count)J=jigInit(o,P);return (rig&&skinPose(o,J))||J.rest;
}
function jigPoke(o){const J=o.userData.jig||(jigOf(o)&&o.geometry&&jigInit(o,o.geometry.attributes.position));if(!J)return;
  o.updateMatrixWorld(true);if(!J.lastM){jigStep(1/60);}const d=new T.Vector3(Math.random()-0.5,1,Math.random()-0.5).normalize().multiplyScalar(J.size*2.6);
  for(let i=0;i<J.n;i++){const w=J.w[i];J.V[i*3]+=d.x*w;J.V[i*3+1]+=d.y*w;J.V[i*3+2]+=d.z*w}J.sleep=false;J.kick=true}
/* ---------- 3D character rigging ----------
   A rig is an object holding a tree of bones (head → tail, in the rig's own space).
   Meshes bound to it get automatic weights (nearest bones, blended at the joints) and
   follow the pose. Pose mode: click a bone, rotate it with the gizmo; keys store the
   pose, so characters animate on the timeline and in Render to timeline. */
const V3=(a)=>new T.Vector3().fromArray(a);
function rigOf(o){const R=info(o);return R&&R.kind==='rig'?R:null}
function boneById(R,id){return (R.bones||[]).find(b=>b.id===id)}
function rigBuild(o){
  const R=rigOf(o);if(!R)return null;
  if(o.userData.rigRT){o.remove(o.userData.rigRT.root);o.userData.rigRT.root.traverse(x=>{if(x.geometry)x.geometry.dispose()})}
  const root=new T.Group();root.userData.helper=true;root.name='bones';
  const RT={root,map:new Map(),vis:new Map()};
  const sel=st&&st.pose&&st.pose.rig===o?st.pose.bone:st&&st.ext&&st.ext.rig===o?st.ext.bone:null;
  for(const b of R.bones||[]){
    const par=b.parent?RT.map.get(b.parent):null,ph=b.parent&&boneById(R,b.parent)?V3(boneById(R,b.parent).head):new T.Vector3();
    const j=new T.Object3D();j.position.copy(V3(b.head).sub(par?ph:new T.Vector3()));
    if(!b.parent&&R.rootPos)j.position.add(V3(R.rootPos));if(R.pt&&R.pt[b.id])j.position.add(V3(R.pt[b.id]));
    const q0=R.pose&&R.pose[b.id];if(q0)j.quaternion.fromArray(q0);
    (par||root).add(j);RT.map.set(b.id,j);
    // the bone you see: a slim spike from head to tail
    const dir=V3(b.tail).sub(V3(b.head)),len=Math.max(1e-4,dir.length());
    const g=new T.ConeGeometry(Math.max(0.012,len*0.09),len,4,1);g.translate(0,len/2,0);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({color:b.id===sel?'#ffb020':'#7fb4ff',transparent:true,opacity:b.id===sel?0.95:0.6,depthTest:false,wireframe:false}));
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());m.renderOrder=20;m.userData.helper=true;m.userData.boneOf={rig:o,id:b.id};
    j.add(m);RT.vis.set(b.id,m);
  }
  root.visible=!!(st&&(st.pose&&st.pose.rig===o||st.sel.includes(o)||+st.set.showBones));
  o.add(root);o.userData.rigRT=RT;o.userData.rigSig=JSON.stringify(R.bones);return RT;
}
function rigRT(o){const R=rigOf(o);if(!R)return null;if(!o.userData.rigRT||o.userData.rigSig!==JSON.stringify(R.bones))rigBuild(o);return o.userData.rigRT}
function rigShowBones(){if(!st)return;for(const o of userObjects()){const RT=rigOf(o)&&rigRT(o);if(RT)RT.root.visible=!!(st.pose&&st.pose.rig===o||st.sel.includes(o)||st.sel.some(s=>s.parent===o)||+st.set.showBones)}}
// pose → bones
function rigApplyPose(o){const R=rigOf(o),RT=rigRT(o);if(!R||!RT)return;for(const b of R.bones){const j=RT.map.get(b.id);if(!j)continue;const q0=R.pose&&R.pose[b.id];if(q0)j.quaternion.fromArray(q0);else j.quaternion.identity();
  if(!b.parent){j.position.copy(V3(b.head));if(R.rootPos)j.position.add(V3(R.rootPos))}const d=R.pt&&R.pt[b.id];if(d||j.userData.off){if(b.parent){const p=boneById(R,b.parent);j.position.copy(V3(b.head));if(p)j.position.sub(V3(p.head))}if(d)j.position.add(V3(d));j.userData.off=!!d}}}
function skinOf(o){const R=info(o);if(!R||R.kind!=='mesh'||!R.skin||!R.skin.rig)return null;let r=null;st.root.traverse(x=>{if(!r&&x.uuid===R.skin.rig&&rigOf(x))r=x});return r}
// automatic weights: each point leans on the bones nearest to it, blended smoothly at joints
function skinWeights(o,J,rig){
  const R=rigOf(rig),S0=info(o).skin,imp=S0&&Array.isArray(S0.idx)&&S0.idx.length===J.n*4&&Array.isArray(S0.wt)&&S0.wt.length===J.n*4,sig=JSON.stringify(R.bones)+'|'+J.n+(imp?'|file':'');if(J.sk&&J.sk.sig===sig)return J.sk;
  if(imp){const nb=R.bones.length;const idx=Uint16Array.from(S0.idx,v=>Math.min(nb-1,Math.max(0,v|0))),wt=Float32Array.from(S0.wt,v=>Math.max(0,+v||0));for(let i=0;i<J.n;i++){let s=0;for(let k=0;k<4;k++)s+=wt[i*4+k];if(s>0)for(let k=0;k<4;k++)wt[i*4+k]/=s;else{wt[i*4]=1}}J.sk={sig,idx,wt,posed:new Float32Array(J.n*3),lastSig:''};return J.sk}
  rig.updateMatrixWorld(true);o.updateMatrixWorld(true);
  const m2r=rig.matrixWorld.clone().invert().multiply(o.matrixWorld).elements,B=R.bones,nb=B.length,n=J.n;
  const hx=B.map(b=>b.head),tx=B.map(b=>b.tail);const idx=new Uint16Array(n*4),wt=new Float32Array(n*4);
  const d=new Float32Array(nb);
  for(let i=0;i<n;i++){const x0=J.rest[i*3],y0=J.rest[i*3+1],z0=J.rest[i*3+2];
    const x=m2r[0]*x0+m2r[4]*y0+m2r[8]*z0+m2r[12],y=m2r[1]*x0+m2r[5]*y0+m2r[9]*z0+m2r[13],z=m2r[2]*x0+m2r[6]*y0+m2r[10]*z0+m2r[14];
    for(let b=0;b<nb;b++){const h=hx[b],t=tx[b],ax=t[0]-h[0],ay=t[1]-h[1],az=t[2]-h[2],L2=ax*ax+ay*ay+az*az||1e-9;let u=((x-h[0])*ax+(y-h[1])*ay+(z-h[2])*az)/L2;u=u<0?0:u>1?1:u;
      const px=h[0]+ax*u-x,py=h[1]+ay*u-y,pz=h[2]+az*u-z;d[b]=Math.sqrt(px*px+py*py+pz*pz)+1e-4}
    // four nearest bones, weight ∝ 1/d⁴
    const best=[-1,-1,-1,-1],bw=[0,0,0,0];
    for(let b=0;b<nb;b++){const w=1/Math.pow(d[b],4);for(let k=0;k<4;k++){if(w>bw[k]){for(let m=3;m>k;m--){bw[m]=bw[m-1];best[m]=best[m-1]}bw[k]=w;best[k]=b;break}}}
    let s=0;for(let k=0;k<4;k++)if(best[k]>=0)s+=bw[k];
    for(let k=0;k<4;k++){idx[i*4+k]=best[k]<0?0:best[k];wt[i*4+k]=best[k]<0?0:bw[k]/s}}
  J.sk={sig,idx,wt,posed:new Float32Array(n*3),lastSig:''};return J.sk;
}
// posed positions (mesh space) for a bound mesh
function skinPose(o,J){
  const rig=skinOf(o);if(!rig)return null;const R=rigOf(rig),RT=rigRT(rig);if(!RT||!R.bones.length)return null;
  const W=skinWeights(o,J,rig);rig.updateMatrixWorld(true);o.updateMatrixWorld(true);
  const rigInv=rig.matrixWorld.clone().invert(),m2r=rigInv.clone().multiply(o.matrixWorld),r2m=m2r.clone().invert();
  const A=R.bones.map(b=>{const j=RT.map.get(b.id);const K=rigInv.clone().multiply(j.matrixWorld).multiply(new T.Matrix4().makeTranslation(-b.head[0],-b.head[1],-b.head[2]));return r2m.clone().multiply(K).multiply(m2r).elements});
  const sig=A.map(e=>e.map(v=>v.toFixed(5)).join(',')).join(';');if(sig===W.lastSig)return W.posed;W.lastSig=sig;
  const P=W.posed,rs=J.rest,n=J.n;
  for(let i=0;i<n;i++){const x=rs[i*3],y=rs[i*3+1],z=rs[i*3+2];let ox=0,oy=0,oz=0;
    for(let k=0;k<4;k++){const w=W.wt[i*4+k];if(!w)continue;const e=A[W.idx[i*4+k]];ox+=w*(e[0]*x+e[4]*y+e[8]*z+e[12]);oy+=w*(e[1]*x+e[5]*y+e[9]*z+e[13]);oz+=w*(e[2]*x+e[6]*y+e[10]*z+e[14])}
    P[i*3]=ox;P[i*3+1]=oy;P[i*3+2]=oz}
  W.fresh=true;return P;
}
// rig templates
let boneN=0;const bid=()=>'b'+Date.now().toString(36)+(boneN++).toString(36);
function humanBones(H,sx,cz){
  sx=sx||1;cz=cz||0;const B=[],add=(name,head,tail,parent)=>{const b={id:bid(),name,head:[head[0]*sx,head[1]*H,cz+(head[2]||0)*H],tail:[tail[0]*sx,tail[1]*H,cz+(tail[2]||0)*H],parent:parent?parent.id:null};B.push(b);return b};
  const hips=add('Hips',[0,0.53],[0,0.62]),spine=add('Spine',[0,0.62],[0,0.73],hips),chest=add('Chest',[0,0.73],[0,0.82],spine),neck=add('Neck',[0,0.82],[0,0.88],chest);add('Head',[0,0.88],[0,1.0],neck);
  for(const [s,L] of [[1,'L'],[-1,'R']]){const sh=add('Shoulder.'+L,[s*0.03*H,0.8],[s*0.1*H,0.8],chest),ua=add('UpperArm.'+L,[s*0.1*H,0.8],[s*0.27*H,0.8],sh),fa=add('Forearm.'+L,[s*0.27*H,0.8],[s*0.44*H,0.8],ua);add('Hand.'+L,[s*0.44*H,0.8],[s*0.5*H,0.8],fa);
    const th=add('Thigh.'+L,[s*0.06*H,0.52],[s*0.06*H,0.28],hips),sn=add('Shin.'+L,[s*0.06*H,0.28],[s*0.06*H,0.05],th);add('Foot.'+L,[s*0.06*H,0.05],[s*0.06*H,0.01,0.07],sn)}
  return B;
}
function newRig(bones,name){const o=new T.Group();o.userData.s3d={kind:'rig',keys:[],bones,pose:{}};o.name=uniqueName(name||'Rig');st.root.add(o);rigBuild(o);return o}
function bindMesh(mesh,rig){
  const R=info(mesh);if(!R||R.kind!=='mesh')return;
  // keep where it is, but ride along with the rig
  mesh.updateMatrixWorld(true);rig.updateMatrixWorld(true);const w=mesh.matrixWorld.clone();rig.add(mesh);mesh.matrixWorld.copy(w);const local=rig.matrixWorld.clone().invert().multiply(w);local.decompose(mesh.position,mesh.quaternion,mesh.scale);
  R.skin={rig:rig.uuid};if(mesh.userData.jig){jigReset(mesh)}
}
function unbindMesh(mesh){const R=info(mesh);if(!R||!R.skin)return;delete R.skin;jigReset(mesh);mesh.updateMatrixWorld(true);const w=mesh.matrixWorld.clone();st.root.add(mesh);w.decompose(mesh.position,mesh.quaternion,mesh.scale)}
function autoRig(mesh){
  mesh=mesh||st.sel.find(o=>info(o).kind==='mesh');if(!mesh)return toast('Select a mesh to rig');
  mesh.updateMatrixWorld(true);const box=new T.Box3().setFromObject(mesh),sz=box.getSize(new T.Vector3()),c=box.getCenter(new T.Vector3());
  const H=Math.max(0.05,sz.y),sx=Math.min(1.4,Math.max(0.3,sz.x/H));
  const rig=newRig(humanBones(H,sx,0),mesh.name+' rig');rig.position.set(c.x,box.min.y,c.z);rig.updateMatrixWorld(true);
  bindMesh(mesh,rig);select([rig]);commit('Auto-rig');toast('Rigged — choose Pose to move the bones');return rig;
}
function addCharacter(){
  const BGU=L$.BGU,parts=[],H=1.8;
  const cyl=(r1,r2,len,seg)=>new T.CylinderGeometry(r1,r2,len,16,seg||14,false);
  const put=(g,x,y,z,rz,rx)=>{if(rx)g.rotateX(rx);if(rz)g.rotateZ(rz);g.translate(x,y,z);parts.push(g.index?g.toNonIndexed():g)};
  put(cyl(0.15,0.13,0.5,12),0,1.14,0);                    // torso
  put(new T.SphereGeometry(0.15,16,12),0,0.92,0);           // hips
  put(new T.SphereGeometry(0.16,18,14),0,1.36,0);           // chest
  put(cyl(0.05,0.055,0.14,4),0,1.53,0);                     // neck
  put(new T.SphereGeometry(0.12,22,16),0,1.69,0.01);        // head
  for(const s of [1,-1]){
    put(new T.SphereGeometry(0.065,12,10),s*0.19,1.44,0);   // shoulder
    put(cyl(0.055,0.042,0.66,18),s*0.52,1.44,0,Math.PI/2);  // arm
    put(new T.SphereGeometry(0.05,12,10),s*0.88,1.44,0);    // hand
    put(cyl(0.085,0.055,0.86,20),s*0.11,0.5,0);             // leg
    const ft=new T.BoxGeometry(0.1,0.06,0.22,2,1,3);put(ft,s*0.11,0.03,0.05);
  }
  for(const g of parts){if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2))}
  let g=BGU.mergeGeometries(parts.map(p=>{const q=new T.BufferGeometry();q.setAttribute('position',p.attributes.position);q.setAttribute('uv',p.attributes.uv);return q}),false);
  g=BGU.mergeVertices(g,1e-5);g.computeVertexNormals();
  const R=newRec('mesh',{});R.mat.color='#d9a37e';R.mat.rough=0.6;
  const mesh=makeMesh(g,R);mesh.name=uniqueName('Character');st.root.add(mesh);mesh.castShadow=mesh.receiveShadow=true;
  const rig=newRig(humanBones(H,1,0),'Character rig');bindMesh(mesh,rig);
  placeFree(rig);select([rig]);focusSel();commit('Add character');supHint('Rigged character added — choose Pose, click a bone and rotate it');return rig;
}
/* pose mode */
function enterPose(rig){
  rig=rig||st.sel.find(o=>rigOf(o))||(st.sel[0]&&st.sel[0].parent&&rigOf(st.sel[0].parent)?st.sel[0].parent:null);
  if(!rig){toast('Select a rig (or a character) first');return false}
  exitEdit(true);exitSculpt(true);st.pose={rig,bone:null};st.sel=[rig];st.giz.detach();for(const b of st.boxes)st.scene.remove(b);st.boxes=[];
  rigBuild(rig);rigShowBones();syncTop();drawTree();drawProps();supHint('Pose mode: click a bone, then rotate it (Esc to leave)');return true;
}
function exitPose(){if(!st.pose)return;st.pose.ik=null;weightView(false);const rig=st.pose.rig;st.pose=null;st.giz.detach();try{st.giz.setMode(st.gizMode0||'translate')}catch(e){}if(rig.parent)rigBuild(rig);select([rig])}
function pickBone(e){
  const rig=st.pose.rig,RT=rigRT(rig);if(!RT)return null;const rect=st.canvas.getBoundingClientRect(),m=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
  const rc=new T.Raycaster();rc.setFromCamera(m,st.cam);const hits=rc.intersectObjects([...RT.vis.values()],false);if(hits.length)return hits[0].object.userData.boneOf.id;
  // clicking the body picks the bone that moves that spot most
  looseBounds();const skinned=[];rig.traverse(x=>{if(x.isMesh&&info(x)&&info(x).skin&&info(x).skin.rig===rig.uuid&&x.userData.jig&&x.userData.jig.sk)skinned.push(x)});
  const mh=rc.intersectObjects(skinned,false)[0];
  if(mh&&mh.face){const J=mh.object.userData.jig,W=J.sk,R=rigOf(rig);let best=-1,bw=0;for(const v of [mh.face.a,mh.face.b,mh.face.c])for(let k=0;k<4;k++){const w=W.wt[v*4+k];if(w>bw){bw=w;best=W.idx[v*4+k]}}if(best>=0&&R.bones[best])return R.bones[best].id}
  // nothing hit exactly: the bone whose spike passes closest to the click
  let best=null,bd=Infinity;const v=new T.Vector3();for(const [id,mv] of RT.vis){mv.updateMatrixWorld(true);const b=boneById(rigOf(rig),id);const j=RT.map.get(id);const hw=j.getWorldPosition(new T.Vector3());const tw=v.set(0,new T.Vector3().fromArray(b.tail).sub(new T.Vector3().fromArray(b.head)).length(),0).applyMatrix4(mv.matrixWorld).clone();
    const cp=new T.Vector3();rc.ray.distanceSqToSegment(hw,tw,null,cp);const d=rc.ray.distanceToPoint(cp)/st.cam.position.distanceTo(cp);if(d<bd){bd=d;best=id}}
  return bd<0.03?best:null;
}
function selectBone(id){
  if(!st.pose)return;st.pose.bone=id;st.pose.ik=null;const RT=rigRT(st.pose.rig);rigBuild(st.pose.rig);const j=id&&rigRT(st.pose.rig).map.get(id);
  st.giz.detach();if(j){const R=rigOf(st.pose.rig),b=boneById(R,id);if(st.giz.mode==='scale')st.giz.setMode('rotate');if(st.giz.mode==='translate'&&b.parent)st.giz.setMode('rotate');st.giz.attach(j)}
  drawProps();syncTop();
}
function poseFromGizmo(){if(!st.pose||!st.pose.bone)return;const rig=st.pose.rig,R=rigOf(rig),j=rigRT(rig).map.get(st.pose.bone),b=boneById(R,st.pose.bone);R.pose=R.pose||{};R.pose[b.id]=arr(j.quaternion.toArray());
  if(!b.parent){const d=j.position.clone().sub(V3(b.head));R.rootPos=d.lengthSq()>1e-12?arr(d.toArray()):undefined}}
function resetPose(all){if(!st.pose)return;const R=rigOf(st.pose.rig);if(all){R.pose={};delete R.rootPos;delete R.pt}else if(st.pose.bone){delete R.pose[st.pose.bone];const b=boneById(R,st.pose.bone);if(b&&!b.parent)delete R.rootPos}rigApplyPose(st.pose.rig);commit('Reset pose');drawProps()}
function applyFrame(f){
  for(const o of userObjects()){const R=info(o),K=R.keys;if(R.cv&&HOOK.curve&&HOOK.curve(o,f))continue;if(!K||!K.length)continue;
    let a=K[0],b=K[K.length-1];if(f<=a.f)b=a;else if(f>=b.f)a=b;else for(let i=1;i<K.length;i++)if(K[i].f>=f){a=K[i-1];b=K[i];break}
    let t=a===b?0:(f-a.f)/(b.f-a.f);if(R.ease!==0&&st.set.ease)t=ease(t);
    o.position.fromArray(a.p).lerp(new T.Vector3().fromArray(b.p),t);
    o.quaternion.fromArray(a.q).slerp(new T.Quaternion().fromArray(b.q),t);
    o.scale.fromArray(a.s).lerp(new T.Vector3().fromArray(b.s),t);
    if((a.sh||b.sh)&&R.shapes){let ch=false;for(const s of R.shapes){const p=a.sh&&s.id in a.sh?+a.sh[s.id]:null,q=b.sh&&s.id in b.sh?+b.sh[s.id]:null;if(p==null&&q==null)continue;const v=Math.max(0,Math.min(1,(p==null?q:p)+((q==null?p:q)-(p==null?q:p))*t));if(Math.abs(v-(+s.v||0))>1e-5){s.v=v;ch=true}}if(ch)applyShapes(o)}
    if(a.c&&b.c&&o.material){o.material.color.set(lerpHex(a.c,b.c,t))}
    if(R.kind==='rig'&&(a.pose||b.pose)){const pa=a.pose||{},pb=b.pose||{},out={};for(const id of new Set([...Object.keys(pa),...Object.keys(pb)])){const qa=new T.Quaternion().fromArray(pa[id]||[0,0,0,1]),qb=new T.Quaternion().fromArray(pb[id]||[0,0,0,1]);out[id]=arr(qa.slerp(qb,t).toArray())}R.pose=out;
      const ra=V3(a.rp||[0,0,0]),rb=V3(b.rp||[0,0,0]);const rp=ra.lerp(rb,t);R.rootPos=rp.lengthSq()>1e-12?arr(rp.toArray()):undefined;if(a.pt||b.pt){const x=a.pt||{},y=b.pt||{},u={};for(const id of new Set([...Object.keys(x),...Object.keys(y)]))u[id]=arr(V3(x[id]||[0,0,0]).lerp(V3(y[id]||[0,0,0]),t).toArray());R.pt=u}else delete R.pt;rigApplyPose(o)}
    if(a.i!=null&&b.i!=null)o.intensity=a.i+(b.i-a.i)*t;
    if(a.fov!=null&&b.fov!=null&&o.isPerspectiveCamera){o.fov=a.fov+(b.fov-a.fov)*t;o.updateProjectionMatrix()}
    if(a.x&&b.x&&HOOK.extra)for(const n in a.x)if(n in b.x)HOOK.extra(o,n,a.x[n]+(b.x[n]-a.x[n])*t);
  }
  for(const g of HOOK.after||[])try{g(f)}catch(e){console.warn(e)}
}

/* ================= rendering ================= */
const settled=()=>{for(const f of HOOK.settle||[])try{f()}catch(e){console.warn(e)}},bodied=(cam)=>{const L=[];for(const f of HOOK.flat||[])try{const u=f(cam);if(u)L.push(u)}catch(e){console.warn(e)}return ()=>{for(const u of L)try{u()}catch(e){console.warn(e)}}};
function renderImage(w,h,transparent,pass){
  pass=pass||'beauty';settled();
  const r=st.renderer,old=new T.Vector2();r.getSize(old);const pr=r.getPixelRatio();
  const hid=[];const hide=(o)=>{if(o&&o.visible){o.visible=false;hid.push(o)}};
  hide(st.grid);hide(st.giz);for(const b of st.boxes)hide(b);st.scene.traverse(o=>{if(o.userData&&o.userData.helper&&o!==st.helpers)hide(o)});
  const bg=st.scene.background,fog=st.scene.fog;if(transparent)st.scene.background=null;
  const cam=(+st.set.useCam&&sceneCam())||st.cam,ca=cam.aspect,cn=cam.near,cf=cam.far;cam.aspect=w/h;cam.updateProjectionMatrix();
  const restore=[];
  if(pass==='shadow'){ // only the shadows that land on the ground
    st.scene.background=null;st.scene.fog=null;for(const o of userObjects())if(info(o).kind==='mesh'&&o.material){restore.push([o.material,o.material.colorWrite,o.material.depthWrite]);o.material.colorWrite=false;o.material.depthWrite=false}
    restore.push(['ground',st.ground.visible,st.ground.material.opacity]);st.ground.visible=true;st.ground.material.opacity=Math.max(0.5,+st.set.groundOp);hide(st.floor);
  }
  if(pass==='depth'){ // white = near, black = far
    const box=new T.Box3();for(const o of userObjects())if(info(o).kind==='mesh'&&o.visible)box.expandByObject(o);
    if(!box.isEmpty()){const sph=box.getBoundingSphere(new T.Sphere()),d=cam.position.distanceTo(sph.center);cam.near=Math.max(0.01,d-sph.radius*1.05);cam.far=d+sph.radius*1.05;cam.updateProjectionMatrix()}
    st.scene.background=new T.Color(0x000000);st.scene.fog=null;st.scene.overrideMaterial=new T.MeshDepthMaterial({side:T.DoubleSide});hide(st.ground);hide(st.floor);
  }
  const unbody=pass==='depth'?bodied(cam):null;
  r.setPixelRatio(1);r.setSize(w,h,false);
  const R=info(cam)&&info(cam).cam,dof=pass==='beauty'&&cam!==st.cam&&R&&R.dof&&L$.Bokeh;let fxCv=null;
  if(pass==='beauty'&&fxOn()){const comp=new L$.EffectComposer(r);comp.setPixelRatio(1);comp.setSize(w,h);fxPasses(comp,cam,w,h,{dof:dof?new L$.Bokeh(st.scene,cam,{focus:+R.focus||5,aperture:0.014/(+R.fstop||2.8),maxblur:0.02}):null});comp.render();comp.dispose&&comp.dispose();
    // effects flatten transparency: keep the effect colours, take coverage from a plain render
    if(transparent){fxCv=document.createElement('canvas');fxCv.width=w;fxCv.height=h;fxCv.getContext('2d').drawImage(r.domElement,0,0,w,h);const cc=new T.Color(),ca0=r.getClearAlpha();r.getClearColor(cc);r.setRenderTarget(null);r.setClearColor(0x000000,0);r.autoClear=true;r.clear(true,true,true);r.render(st.scene,cam);r.setClearColor(cc,ca0)}}
  else if(dof){const comp=new L$.EffectComposer(r);comp.setPixelRatio(1);comp.setSize(w,h);comp.addPass(new L$.RenderPass(st.scene,cam));
    comp.addPass(new L$.Bokeh(st.scene,cam,{focus:+R.focus||5,aperture:0.014/(+R.fstop||2.8),maxblur:0.02}));comp.addPass(new L$.OutputPass());comp.render();comp.dispose&&comp.dispose()}
  else r.render(st.scene,cam);
  const out=document.createElement('canvas');out.width=w;out.height=h;out.getContext('2d').drawImage(r.domElement,0,0,w,h);
  if(fxCv){const g=out.getContext('2d'),A=g.getImageData(0,0,w,h),F=fxCv.getContext('2d').getImageData(0,0,w,h).data,a=A.data;
    for(let i=0;i<a.length;i+=4){const a0=a[i+3];if(a0>0){a[i]=F[i];a[i+1]=F[i+1];a[i+2]=F[i+2]}else{const m=Math.max(F[i],F[i+1],F[i+2]);if(m>10){a[i]=Math.min(255,F[i]*255/m);a[i+1]=Math.min(255,F[i+1]*255/m);a[i+2]=Math.min(255,F[i+2]*255/m);a[i+3]=(m-10)*255/245}}}
    g.putImageData(A,0,0)}
  if(pass==='depth'){st.scene.overrideMaterial.dispose();st.scene.overrideMaterial=null}if(unbody)unbody();
  for(const x of restore){if(x[0]==='ground'){st.ground.visible=x[1];st.ground.material.opacity=x[2]}else{x[0].colorWrite=x[1];x[0].depthWrite=x[2]}}
  r.setPixelRatio(pr);r.setSize(old.x,old.y,false);cam.aspect=ca;cam.near=cn;cam.far=cf;cam.updateProjectionMatrix();st.scene.background=bg;st.scene.fog=fog;for(const o of hid)o.visible=true;
  return out;
}
// Linear depth (distance along the camera's view axis, in scene units) for every pixel,
// packed into 24-bit RGB. 2D layers use it to hide behind 3D surfaces (see supreme-depth.js).
function renderLinDepth(w,h){
  settled();
  const r=st.renderer,old=new T.Vector2();r.getSize(old);const pr=r.getPixelRatio();
  const hid=[];const hide=(o)=>{if(o&&o.visible){o.visible=false;hid.push(o)}};
  hide(st.grid);hide(st.giz);hide(st.ground);hide(st.floor);for(const b of st.boxes)hide(b);st.scene.traverse(o=>{if(o.userData&&o.userData.helper&&o!==st.helpers)hide(o)});
  for(const o of userObjects()){const k=info(o).kind;if(k==='light'||k==='camera')o.traverse(c=>{if(c.isMesh||c.isLine||c.isSprite||c.isPoints)hide(c)})}
  const bg=st.scene.background,fog=st.scene.fog;st.scene.background=null;st.scene.fog=null;
  const cam=(+st.set.useCam&&sceneCam())||st.cam,ca=cam.aspect;cam.aspect=w/h;cam.updateProjectionMatrix();cam.updateMatrixWorld();const unbody=bodied(cam);
  // the farthest point of the scene sets the scale
  const box=new T.Box3();for(const o of userObjects())if(info(o).kind!=='light'&&info(o).kind!=='camera'&&o.visible)box.expandByObject(o);
  let far=10;if(!box.isEmpty()){const cs=[];for(let i=0;i<8;i++)cs.push(new T.Vector3(i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z));far=Math.max(0.5,...cs.map(v=>v.applyMatrix4(cam.matrixWorldInverse).z*-1))*1.05}
  const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{uFar:{value:far}},toneMapped:false,
    vertexShader:'varying float vz;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vz=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader:'precision highp float;uniform float uFar;varying float vz;void main(){float v=floor(clamp(vz/uFar,0.0,1.0)*16777215.0+0.5);float r=floor(v/65536.0);float g=floor((v-r*65536.0)/256.0);float b=v-r*65536.0-g*256.0;gl_FragColor=vec4(r/255.0,g/255.0,b/255.0,1.0);}'});
  st.scene.overrideMaterial=mat;
  const rt=new T.WebGLRenderTarget(w,h,{type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:true,samples:0});
  const cc=new T.Color();r.getClearColor(cc);const ca0=r.getClearAlpha();
  r.setPixelRatio(1);r.setRenderTarget(rt);r.setClearColor(0x000000,0);r.clear(true,true,true);r.render(st.scene,cam);
  const buf=new Uint8Array(w*h*4);r.readRenderTargetPixels(rt,0,0,w,h,buf);
  r.setRenderTarget(null);r.setClearColor(cc,ca0);r.setPixelRatio(pr);r.setSize(old.x,old.y,false);rt.dispose();mat.dispose();st.scene.overrideMaterial=null;unbody();
  cam.aspect=ca;cam.updateProjectionMatrix();st.scene.background=bg;st.scene.fog=fog;for(const o of hid)o.visible=true;
  // flip to canvas rows; alpha 255 = surface, 0 = empty
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),im=g.createImageData(w,h),d=im.data;
  let lo=Infinity,hi=0;
  for(let y=0;y<h;y++){const sr=(h-1-y)*w*4,dr=y*w*4;for(let x=0;x<w*4;x+=4){if(buf[sr+x+3]<128)continue;const R0=buf[sr+x],G0=buf[sr+x+1],B0=buf[sr+x+2];d[dr+x]=R0;d[dr+x+1]=G0;d[dr+x+2]=B0;d[dr+x+3]=255;
    const z=((R0<<16)|(G0<<8)|B0)/16777215*far;if(z<lo)lo=z;if(z>hi)hi=z}}
  g.putImageData(im,0,0);
  if(!(hi>0)){lo=0;hi=far}
  return {c,far,lo,hi};
}
async function needPost(){if((+st.set.ao||+st.set.bloom)&&!L$.GTAO){try{await loadFX()}catch(e){}}const cam=(+st.set.useCam&&sceneCam());if(cam&&info(cam).cam&&info(cam).cam.dof){try{await loadPost()}catch(e){toast('Depth of field needs an internet connection the first time')}}}
function outSize(){return [+st.set.rw||S().docW,+st.set.rh||S().docH]}
function parentOf(L,arr,par){arr=arr||S().layers;for(const x of arr){if(x===L)return par||null;if(x.children){const r=parentOf(L,x.children,x);if(r!==undefined)return r}}return undefined}
/* Point the scene camera so everything you can see fills the shot (keeps its viewing direction). */
function frameCamera(cam,objs,pad){
  cam=cam||sceneCam();if(!cam)return false;const box=new T.Box3();for(const o of (objs||userObjects().filter(o=>o.visible!==false&&o.parent===st.root&&['mesh','group','rig'].includes(info(o).kind))))visBox(o,box);
  if(box.isEmpty())return false;const sp=box.getBoundingSphere(new T.Sphere());const [w,h]=outSize();const asp=w/h;
  const vf=T.MathUtils.degToRad(cam.fov)/2,hf=Math.atan(Math.tan(vf)*asp),half=Math.min(vf,hf);
  const dist=sp.radius*(pad||1.12)/Math.sin(half);const dir=new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion).normalize();
  cam.position.copy(sp.center).addScaledVector(dir,-dist);cam.lookAt(sp.center);cam.near=Math.max(0.01,dist/1000);cam.far=Math.max(500,dist*20);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  st.camAuto={p:cam.position.clone(),q:cam.quaternion.clone()};return true}
// the starting camera follows what you add until you move it yourself
function camUntouched(cam){if(cam&&!st.camAuto&&cam.position.distanceTo(new T.Vector3(4.2,3,6.2))<1e-3&&!(info(cam).keys||[]).length){const fwd=new T.Vector3(0,0,-1).applyQuaternion(cam.quaternion),want=new T.Vector3(0,0.6,0).sub(cam.position).normalize();if(fwd.dot(want)>0.9999)return true}
  const a=st.camAuto;return !!(a&&cam&&cam.position.distanceTo(a.p)<1e-4&&Math.abs(cam.quaternion.dot(a.q))>0.99999&&!(info(cam).keys||[]).length)}
/* a camera nobody has touched is aimed at the objects first */
function beforeShot(){const cam=+st.set.useCam&&sceneCam();if(cam&&camUntouched(cam)&&frameCamera(cam))commit('Frame camera')}
async function placeLayer(opt){
  if(!(opt&&opt.beauty))beforeShot();
  if(HOOK.flush)await HOOK.flush();extExit(true);await needPost();
  const [w,h]=outSize(),set=st.set,data=JSON.stringify(serialize());
  const want=[['beauty','3D render',+set.pBeauty!==0],['shadow','Shadows',!!+set.pShadow],['depth','Z-depth',!!+set.pDepth]].filter(x=>x[2]);
  if(!want.length)want.push(['beauty','3D render',true]);
  const toLayerCanvas=(img)=>{const c=C().mkCanvas(S().docW,S().docH);c.getContext('2d').drawImage(img,0,0,S().docW,S().docH);return c};
  // unless you chose a background colour (or 'With 3D background'), only the objects are placed, over your canvas
  const clear=!!+set.transparent||set.bg==='none'||(set.placeBg!=='keep'&&set.bg!=='color');
  const imgs=want.map(([pass])=>pass==='beauty'&&opt&&opt.beauty?opt.beauty:renderImage(w,h,pass==='depth'?false:(clear||pass==='shadow'),pass));
  let L=st.layerId&&findLayer(st.layerId);if(L&&L.film)L=null;
  if(want.length===1&&want[0][0]==='beauty'){
    const c=toLayerCanvas(imgs[0]);
    const zd=renderLinDepth(w,h);
    if(L){L.canvas=c;L.x=0;L.y=0;L.rot=0;L.s3d=data;L.s3dDepth=zd;L.pristine=null;C().pushHistory('Update 3D layer');toast('3D layer updated')}
    else{L=C().addLayer('3D render',c);L.s3d=data;L.s3dDepth=zd;st.layerId=L.id;C().pushHistory('Place 3D render');toast('Placed as a 3D layer — Create › 3D › Edit 3D layer reopens it')}
  }else{
    // a folder holding one layer per pass; the beauty layer carries the scene
    let G=L?parentOf(L):null;if(G&&!G.s3dPasses)G=null;
    const made=[];
    want.forEach(([pass,name],i)=>{const c=toLayerCanvas(imgs[i]);let X=G?(G.children||[]).find(k=>k.s3dPass===pass):null;
      if(X){X.canvas=c;X.x=0;X.y=0;X.pristine=null}else{X=C().addLayer(name,c);X.s3dPass=pass;if(pass==='shadow')X.blend='multiply';if(pass==='depth')X.visible=false;made.push(X)}
      if(pass==='beauty'||(!want.some(w2=>w2[0]==='beauty')&&i===0)){X.s3d=data;X.s3dDepth=renderLinDepth(w,h);st.layerId=X.id}});
    if(!G){S().layers=S().layers.filter(l=>!made.includes(l));const order={shadow:0,beauty:1,depth:2};made.sort((a,b)=>order[a.s3dPass]-order[b.s3dPass]);
      G={id:'g3p'+Math.random().toString(36).slice(2,7),name:'3D render',type:'group',children:made,visible:true,opacity:1,s3dPasses:true};S().layers.push(G)}
    else{for(const X of made){S().layers=S().layers.filter(l=>l!==X);G.children.push(X)}}
    C().pushHistory(L?'Update 3D render':'Place 3D render');toast('Placed '+want.map(x=>x[1]).join(', ')+' as separate layers');
  }
  st.dirty=false;try{C().invalidateFlat();C().render();window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}
}
function findLayer(id){let r=null;try{C().eachLeaf(null,L=>{if(L.id===id)r=L})}catch(e){}return r}
/* opt.frame draws one frame (or gives nothing: stop); opt.from, opt.to: only these */
async function renderToTimeline(opt){
  const A0=window.SupAnim;if(!A0)return false;opt=opt&&opt.frame?opt:null;
  const f0=opt?opt.from:0,n=opt?opt.to-opt.from+1:Math.max(1,+st.set.frames||1),[w,h]=outSize(),fps=+st.set.fps||24,was=st.frame;
  const btn=st.win.querySelector('#s3RT');if(btn)btn.disabled=true;
  // each frame goes straight into a layer trimmed to what was drawn, so long renders stay light on memory
  const W=S().docW,H=S().docH,est=n*W*H*4/1048576;
  if(est>700&&window.supConfirm&&!(await window.supConfirm('That’s '+n+' full-size frames (about '+Math.round(est)+' MB before trimming). It may be slow on this device. Render anyway?','Render'))){if(btn)btn.disabled=false;return false}
  await needPost();if(!st)return false;const frames=[];jigResetAll();st.frame=0;applyFrame(0);jigStep(1/fps);
  for(let k=0;k<f0+n;k++){st.frame=k;applyFrame(k);if(k)jigStep(1/fps);const f=k-f0;if(f<0)continue;const im=opt?await opt.frame(k):renderImage(w,h,true);if(!st)return false;if(!im){st.frame=was;applyFrame(was);if(btn)btn.disabled=false;return false}
    const full=C().mkCanvas(W,H),g=full.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,W,H);im.width=im.height=0;
    const d=g.getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;for(let y=0;y<H;y++){const r=y*W*4;for(let x=0;x<W;x++)if(d[r+x*4+3]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
    let c=full,ox=0,oy=0;if(x1<0){c=C().mkCanvas(1,1)}else if(x1-x0+1<W||y1-y0+1<H){c=C().mkCanvas(x1-x0+1,y1-y0+1);c.getContext('2d').drawImage(full,-x0,-y0);ox=x0;oy=y0;full.width=full.height=0}
    frames.push({c,ox,oy});if(!opt&&f%6===5){toast('Rendering '+(f+1)+' / '+n);await new Promise(r=>setTimeout(r,0));if(!st)return false}}
  st.frame=was;applyFrame(was);if(btn)btn.disabled=false;
  // one layer per frame inside a folder; each frame of the timeline shows its own render
  const layers=frames.map((fr,i)=>{const L=C().addLayer('3D frame '+(i+1),fr.c);L.x=fr.ox;L.y=fr.oy;return L});
  const G={id:'g3d'+Math.random().toString(36).slice(2,7),name:'3D animation',type:'group',children:layers,visible:true,opacity:1,collapsed:true};
  S().layers=S().layers.filter(l=>!layers.includes(l));S().layers.push(G);C().pushHistory('Render 3D animation');
  if(opt&&opt.before)opt.before();close(true);
  if(!A0.isOpen()||A0.tracksOn())A0.open({mode:'frames'});await new Promise(r=>setTimeout(r,80));
  const A=S().anim;while(A.frames.length<n){const s=JSON.parse(JSON.stringify(A.frames[A.frames.length-1]));s.name='Frame';A.frames.push(s)}
  A.frames.forEach((f,i)=>{if(i<n){f.delay=1/fps;layers.forEach((L,j)=>f.vis[L.id]=j===i);f.vis[G.id]=true}else{layers.forEach(L=>f.vis[L.id]=false)}
    if(/^Frame( \d+)?$/.test(f.name||'Frame'))f.name='Frame '+(i+1)});
  A0.go(0);A0.bump();A0.drawAll();toast('Rendered '+n+' frames into the timeline');return true;
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}
// .glb keeps the scene's structure, rigs (skeleton + weights) and every keyframe as an animation
function exportGLB(){
  extExit();
  try{
  settled();
  jigStep(1e-4); // make sure every bound mesh has its weights
  const baked=HOOK.bake?HOOK.bake():null,keysOf=(o)=>(baked&&baked.get(o.uuid))||info(o).keys||[];
  const root=new T.Group();root.name='Scene';const fps=+st.set.fps||24,clips=[];const used=new Set();
  const nm=(s)=>{let b=String(s||'node').replace(/[^\w-]+/g,'_')||'node',n=b,i=2;while(used.has(n))n=b+'_'+(i++);used.add(n);return n};
  const tracks=[];const keyTracks=(node,K)=>{if(!K||!K.length)return;const t=K.map(k=>k.f/fps);
    tracks.push(new T.VectorKeyframeTrack(node.name+'.position',t,K.flatMap(k=>k.p)),new T.QuaternionKeyframeTrack(node.name+'.quaternion',t,K.flatMap(k=>k.q)),new T.VectorKeyframeTrack(node.name+'.scale',t,K.flatMap(k=>k.s)))};
  const restGeo=(o)=>{const g=o.geometry.clone();const J=o.userData.jig;if(J&&J.geo===o.geometry&&J.n===g.attributes.position.count){g.setAttribute('position',new T.Float32BufferAttribute(J.rest.slice(),3));calcNormals(g)}return g};
  const withShapes=(o)=>{const R=info(o);return R.shapes&&R.shapes.length&&!(R.mods3||[]).some(m=>m&&m.on!==false)&&(!R.mat||!R.mat.proj||R.mat.proj==='uv')};
  const geoOf=(o)=>{if(HOOK.soft&&HOOK.soft(o))return o.geometry.clone();if(!withShapes(o))return restGeo(o);const R=info(o),g=getBase(o).clone(),n=g.attributes.position.count;if(!g.attributes.normal)calcNormals(g);g.morphTargetsRelative=true;g.morphAttributes.position=R.shapes.map(s=>{const a=new Float32Array(n*3);for(let k=0;k<s.i.length;k++)for(let c=0;c<3;c++)a[s.i[k]*3+c]=s.d[k*3+c];const b=new T.BufferAttribute(a,3);b.name=s.name;return b});return g};
  const shapeKeys=(node,o)=>{if(!withShapes(o))return;const R=info(o),K=keysOf(o).filter(k=>k.sh);node.morphTargetInfluences=R.shapes.map(s=>+s.v||0);if(K.length)tracks.push(new T.NumberKeyframeTrack(node.name+'.morphTargetInfluences',K.map(k=>k.f/fps),K.flatMap(k=>R.shapes.map(s=>+k.sh[s.id]||0))))};
  const pending=[],rigInfo=new Map();
  const copy=(o,par)=>{const R=info(o);if(!R||isHelper(o)||!o.visible||R.kind==='path'||R.kind==='fx')return;let n=null;
    if(R.kind==='mesh'){
      const rig=skinOf(o);
      if(rig&&o.parent===rig){pending.push({o,rigSrc:rig});return}
      n=new T.Mesh(geoOf(o),o.material);n.castShadow=o.castShadow;n.receiveShadow=o.receiveShadow}
    else if(R.kind==='light'&&(o.isHemisphereLight||o.isAmbientLight))return; // glTF can't hold these
    else if(R.kind==='light'||R.kind==='camera'){const ud=o.userData,kids=o.children;o.userData={};o.children=[];try{n=o.clone(false)}finally{o.userData=ud;o.children=kids}}
    else n=new T.Group();
    n.name=nm(o.name);n.position.copy(o.position);n.quaternion.copy(o.quaternion);n.scale.copy(o.scale);if(baked&&baked.has(o.uuid)){const k0=baked.get(o.uuid)[0];n.position.fromArray(k0.p);n.quaternion.fromArray(k0.q);n.scale.fromArray(k0.s)}par.add(n);{const K=keysOf(o);if(!(baked&&baked.has(o.uuid)&&K.length<2))keyTracks(n,K)}if(R.kind==='mesh'){shapeKeys(n,o);for(const f of HOOK.glb||[])try{f(o,n,nm)}catch(e){console.warn(e)}}
    if(R.kind==='rig'){
      // bones in rest pose; the pose and keyed poses become bone animation
      const bones=new Map(),Rb=R.bones||[];
      for(const b of Rb){const bone=new T.Bone();bone.name=nm(b.name);const p=b.parent&&bones.get(b.parent),ph=b.parent&&boneById(R,b.parent)?V3(boneById(R,b.parent).head):new T.Vector3();bone.position.copy(V3(b.head).sub(p?ph:new T.Vector3()));(p||n).add(bone);bones.set(b.id,bone)}
      rigInfo.set(n,{bones,R});
      const K=keysOf(o);if(K.length){const t=K.map(k=>k.f/fps);
        for(const b of Rb){const bone=bones.get(b.id);tracks.push(new T.QuaternionKeyframeTrack(bone.name+'.quaternion',t,K.flatMap(k=>(k.pose&&k.pose[b.id])||[0,0,0,1])));
          const pt=K.some(k=>k.pt&&k.pt[b.id]),ph=b.parent&&boneById(R,b.parent);if(!b.parent||pt)tracks.push(new T.VectorKeyframeTrack(bone.name+'.position',t,K.flatMap(k=>{const v=V3(b.head);if(ph)v.sub(V3(ph.head));else v.add(V3(k.rp||[0,0,0]));if(k.pt&&k.pt[b.id])v.add(V3(k.pt[b.id]));return v.toArray()})))}}
      else for(const b of Rb){const q0=R.pose&&R.pose[b.id];if(q0)bones.get(b.id).quaternion.fromArray(q0)}
      for(const c of o.children)copy(c,n);
      for(const pd of pending.filter(x=>x.rigSrc===o)){
        const m=pd.o,J=m.userData.jig;const W=J&&J.sk;if(!W){continue}
        const g=geoOf(m),nv=g.attributes.position.count;g.setAttribute('skinIndex',new T.Uint16BufferAttribute(W.idx.slice(0,nv*4),4));g.setAttribute('skinWeight',new T.Float32BufferAttribute(W.wt.slice(0,nv*4),4));
        const sm=new T.SkinnedMesh(g,m.material);sm.name=nm(m.name);sm.position.copy(m.position);sm.quaternion.copy(m.quaternion);sm.scale.copy(m.scale);sm.castShadow=m.castShadow;n.add(sm);shapeKeys(sm,m);
        pd.sm=sm;pd.rigCopy=n}
      return}
    for(const c of o.children)copy(c,n);
  };
  for(const o of st.root.children)copy(o,root);
  // bind skinned meshes with every bone at rest, then put the still pose back on
  root.updateMatrixWorld(true);
  for(const pd of pending){if(!pd.sm)continue;const E=rigInfo.get(pd.rigCopy),order=E.R.bones.map(b=>E.bones.get(b.id));
    const saved=order.map(b=>b.quaternion.clone());order.forEach(b=>b.quaternion.identity());root.updateMatrixWorld(true);
    pd.sm.bind(new T.Skeleton(order),pd.sm.matrixWorld);order.forEach((b,i)=>b.quaternion.copy(saved[i]));}
  root.updateMatrixWorld(true);
  root.traverse(x=>{x.userData={}}); // editor-only data stays out of the file
  if(tracks.length)clips.push(new T.AnimationClip('Animation',-1,tracks));
  new L$.GLTFExporter().parse(root,(res)=>{download(new Blob([res],{type:'model/gltf-binary'}),'supreme-scene.glb');toast('Exported .glb'+(clips.length?' with animation':'')+(pending.length?' and rigs':''))},(e)=>{console.warn(e);toast('Export failed')},{binary:true,onlyVisible:true,animations:clips});
  }catch(e){console.warn(e.stack);toast('Export failed: '+(e.message||e))}
}
function exportOBJ(){extExit();const tmp=new T.Group();for(const o of userObjects())if(info(o).kind==='mesh'&&o.visible){o.updateMatrixWorld();const m=new T.Mesh(o.geometry.clone().applyMatrix4(o.matrixWorld),o.material);m.name=o.name;tmp.add(m)}download(new Blob([new L$.OBJExporter().parse(tmp)],{type:'text/plain'}),'supreme-scene.obj');toast('Exported .obj')}

/* ================= UI ================= */
const KIND_ICO={mesh:'box',light:'sun',camera:'video',group:'folder',rig:'bone',path:'spline',empty:'crosshair',fx:'sparkles'};
function numIn(id,val,step,title){return `<input type="number" id="${id}" value="${R4(val)}" step="${step||0.1}" ${title?`title="${title}"`:''}>`}
function buildWin(){
  const w=document.createElement('div');w.id='s3dWin';w.setAttribute('role','dialog');w.setAttribute('aria-label','3D Studio');
  const prim=Object.keys(PRIMS).map(k=>`<button data-add="${k}">${esc(PRIMS[k].label)}</button>`).join('');
  w.innerHTML=`<div class="s3-top">
    <b class="s3-logo">${ico('box')} <span>3D Studio</span></b>
    <div class="s3-dd"><button class="s3b">${ico('plus')} Add</button><div class="s3-menu s3-menu2">${HOOK.adds&&HOOK.adds.describe&&window.claude?'<button data-ai data-add="describe" title="Say what you want, Claude builds it from parts you can edit">Describe it, Claude builds it…</button><hr data-ai>':''}${HOOK.assets?`<button data-lib="p:Outdoors">Ready-made scene…</button>${HOOK.adds&&HOOK.adds.maker?'<button data-add="maker" title="Body, face, hair and clothes from sliders and pictures">Make a character…</button>':''}<button data-lib="c:Characters">Ready-made character…</button><button data-lib="">Ready-made model…</button><hr>`:''}<div class="s3-two">${prim}</div><hr><button data-add="text">3D text</button><button data-add="extrude" title="Turn any layer (a logo, a drawing, text, a vector shape) into a 3D object">Extrude 2D layer / text…</button><button data-add="lathe" title="Spin a Pen-tool profile around an axis: vases, bottles, columns">Revolve vector path</button><hr>${HOOK.adds&&HOOK.adds.fx?'<button data-add="fx" title="Fire, smoke, snow, rain, confetti, cloth, fur">Effects: fire, snow, cloth…</button><hr>':''}<button data-add="character" title="A plain figure with a full skeleton, ready to pose">Plain figure with bones</button><button data-add="armature" title="A single bone to build your own skeleton from">Armature (bones)</button><hr>${HOOK.adds?'<button data-add="path" title="A line other objects can move along">Path</button><button data-add="circle" title="A round path">Circle path</button><button data-add="empty" title="A point that shows only while you work: something to look at, to follow or to hold on to">Handle</button><hr>':''}<button data-add="library">From my library…</button><button data-add="import" title="glTF/GLB, FBX, OBJ+MTL, DAE, USDZ, STL, PLY, 3DS, 3MF, VRML, VOX, AMF — or a .zip with textures. Select the model and its .bin/texture files together.">Import model…</button></div></div>
    <div class="s3-dd"><button class="s3b" data-lb="2" title="Light">${ico('sun')} Light</button><div class="s3-menu"><button data-light="dir">Sun (directional)</button><button data-light="spot">Spotlight</button><button data-light="point">Point light</button><button data-light="hemi">Sky light</button><button data-light="ambient">Ambient</button><hr><button data-add="camera">Camera</button></div></div>
    <span class="s3-sep"></span>
    <div class="s3-seg" id="s3Mode"><button data-gm="translate" title="Move (G)">${ico('move')}</button><button data-gm="rotate" title="Rotate (R)">${ico('rotate-cw')}</button><button data-gm="scale" title="Scale (S)">${ico('maximize-2')}</button></div>
    <button class="s3b" id="s3Space" title="Gizmo in world or local axes">World</button>
    <label class="s3ck" title="Snap moves to 0.25, turns to 15°, scale to 0.1"><input type="checkbox" id="s3Snap"> Snap</label>
    <span class="s3-sep"></span>
    <div class="s3-seg" id="s3EM"><button data-em="object" title="Object mode">Object</button><button data-em="edit" title="Edit vertices, edges and faces (Tab)">Edit</button><button data-em="sculpt" title="Sculpt the surface with brushes">Sculpt</button>${Object.keys(MODES3).filter(k=>MODES3[k].bar!==false).map(k=>`<button data-em="${k}" title="${esc(MODES3[k].title)}">${esc(MODES3[k].label)}</button>`).join('')}<button data-em="pose" title="Pose a rig: click a bone and rotate it">Pose</button></div>
    <div class="s3-seg" id="s3SM"><button data-sm="vert" title="Vertex select (1)">${ico('circle-dot')}</button><button data-sm="edge" title="Edge select (2)">${ico('minus')}</button><button data-sm="face" title="Face select (3)">${ico('square')}</button></div>
    <button class="s3b" id="s3Prop" title="Proportional editing (O): moving a point pulls its neighbours. Scroll while dragging to change the reach">${ico('magnet')}<span>Proportional</span></button>
    <span class="s3-sep"></span>
    <button class="s3b" id="s3Undo" title="Undo (Ctrl+Z)">${ico('undo-2')}</button><button class="s3b" id="s3Redo" title="Redo (Ctrl+Y)">${ico('redo-2')}</button>
    <span style="flex:1"></span>
    <label class="s3ck" title="View through the scene camera"><input type="checkbox" id="s3Look"> Camera view</label>
    ${window.SupRender3D?`<button class="s3b" data-lb id="s3HQ" title="A picture with real light: soft shadows, reflections, glass, light that bounces around">${ico('aperture')} Render</button>`:''}
    <div class="s3-dd"><button class="s3b" data-lb title="Export">${ico('download')} Export</button><div class="s3-menu right"><button id="s3GLB">Model (.glb)</button><button id="s3OBJ">Model (.obj)</button><button id="s3PNG">Image (.png)</button></div></div>
    <button class="s3b s3pri" id="s3Place" title="Put the render on the canvas as a 3D layer you can reopen">${ico('check')} Place on canvas</button>
    <button class="s3b" id="s3Close" title="Close (Esc)">${ico('x')}</button>
  </div>
  <div class="s3-main">
    <div class="s3-left" id="s3L"><button class="s3-rail" data-rail="L" title="Show the scene list (T)">${ico('panel-right-open')}<span>Scene</span></button><div class="s3-rz" data-rz="L" title="Drag to resize"></div><div class="s3-h">Scene <span><button class="s3i s3flip" data-fold="L" title="Hide the scene list (T)">${ico('panel-right-close')}</button><button class="s3i" id="s3Lib" title="Save selection to your model library">${ico('package')}</button><button class="s3i" id="s3Grp" title="Group (Ctrl+G)">${ico('folder')}</button><button class="s3i" id="s3Dup" title="Duplicate (Shift+D)">${ico('copy')}</button><button class="s3i" id="s3Del" title="Delete (X)">${ico('trash-2')}</button></span></div><div id="s3Tree" class="s3-tree"></div></div>
    <div class="s3-view" id="s3View"><canvas id="s3Canvas"></canvas><div class="s3-views">${['Front','Side','Top','Iso'].map(v=>`<button data-view="${v.toLowerCase()}" title="${v} view">${v}</button>`).join('')}<button data-view="all" title="Zoom to fit everything (Home, or double-click empty space)">Fit</button><button data-view="cam" title="Look through the scene camera">${ico('video')}</button><button id="s3Big" title="Only the picture: hide all panels (Shift+Space)">${ico('maximize-2')}</button></div><div class="s3-quiet" id="s3Quiet" role="status" aria-live="polite"></div><div class="s3-hint" id="s3Hint"></div><div class="s3-etools" id="s3ET"></div></div>
    <div class="s3-right" id="s3R"><button class="s3-rail" data-rail="R" title="Show properties (N)">${ico('panel-right-close')}<span>Properties</span></button><div class="s3-rz" data-rz="R" title="Drag to resize"></div><div class="s3-tabs"><button data-pt="obj" class="on">Object</button><button data-pt="mat">Material</button><button data-pt="scene">Scene</button><button class="s3i s3fold" data-fold="R" title="Hide properties (N)">${ico('panel-right-close')}</button></div><div id="s3Props" class="s3-props"></div></div>
  </div>
  <div class="s3-bot">
    <button class="s3b" id="s3Play" title="Play (Space)">${ico('play')}</button>
    <span class="s3-fr">Frame <input type="number" id="s3F" min="1" style="width:56px"></span>
    <div class="s3-track"><input type="range" id="s3Scrub" min="0" value="0"><div id="s3Keys" class="s3-keys"></div></div>
    <button class="s3b" id="s3Key" title="Key the selection at this frame (K)">${ico('diamond')} Key</button>
    <button class="s3b" id="s3UnKey" title="Remove the selection’s key at this frame">${ico('x')}</button>
    <label class="s3ck" title="Moving things records a key automatically"><input type="checkbox" id="s3Auto"> Auto-key</label>
    <span class="s3-fr">Length <input type="number" id="s3Len" min="1" max="600" style="width:56px"></span>
    <span class="s3-fr">FPS <input type="number" id="s3Fps" min="1" max="60" style="width:46px"></span>
    <button class="s3b" id="s3RT" title="Render every frame into the Supreme timeline">${ico('film')} Render to timeline</button>
  </div>
  <input type="file" id="s3File" multiple hidden>`;
  document.body.appendChild(w);return w;
}
function q(s){return st.win.querySelector(s)}
function wireWin(){
  const w=st.win;
  w.querySelectorAll('.s3-dd>.s3b').forEach(b=>b.onclick=(e)=>{e.stopPropagation();const open=b.parentNode.classList.contains('open');w.querySelectorAll('.s3-dd').forEach(d=>d.classList.remove('open'));if(!open)b.parentNode.classList.add('open')});
  w.addEventListener('click',()=>w.querySelectorAll('.s3-dd').forEach(d=>d.classList.remove('open')));
  w.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const k=b.dataset.add;if(PRIMS[k])addPrim(k);else if(HOOK.adds&&HOOK.adds[k])HOOK.adds[k]();else if(k==='text')addText();else if(k==='extrude')layerPicker();else if(k==='lathe')addLathe();else if(k==='camera')addCamera();else if(k==='import')q('#s3File').click();else if(k==='library')libraryPicker();else if(k==='character')addCharacter();else if(k==='armature'){const r=newRig([{id:bid(),name:'Bone',head:[0,0,0],tail:[0,1,0],parent:null}],'Armature');placeFree(r);select([r]);commit('Add armature')}});
  w.querySelectorAll('[data-lib]').forEach(b=>b.onclick=()=>{if(b.dataset.lib)st.dock.folder=b.dataset.lib;else if(!st.dock.folder.startsWith('c:')||st.dock.folder==='c:Characters')st.dock.folder='c:Nature';st.dock.q='';dockShow('project')});
  w.querySelectorAll('[data-light]').forEach(b=>b.onclick=()=>addLight(b.dataset.light));
  q('#s3Big').onclick=()=>bigView();q('#s3File').setAttribute('accept',IMPORT_ACCEPT);
  q('#s3File').onchange=(e)=>{const fl=[...e.target.files];e.target.value='';if(fl.length)importFiles(fl)};
  // drop models (or a .zip, or a model with its textures) anywhere on the 3D Studio
  w.addEventListener('dragover',(e)=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files')){e.preventDefault();e.stopPropagation()}});
  w.addEventListener('drop',(e)=>{const fl=e.dataTransfer?[...e.dataTransfer.files]:[];if(!fl.length)return;e.preventDefault();e.stopPropagation();if(fl.length===1&&/\.(hdr|exr)$/i.test(fl[0].name))return loadHDRI(fl[0]);importFiles(fl)});
  w.querySelectorAll('[data-gm]').forEach(b=>b.onclick=()=>{st.giz.setMode(b.dataset.gm);syncTop()});
  q('#s3Space').onclick=()=>{st.giz.setSpace(st.giz.space==='world'?'local':'world');syncTop()};
  q('#s3Snap').onchange=(e)=>{const on=e.target.checked;st.giz.setTranslationSnap(on?0.25:null);st.giz.setRotationSnap(on?Math.PI/12:null);st.giz.setScaleSnap(on?0.1:null)};
  w.querySelectorAll('[data-em]').forEach(b=>b.onclick=()=>{const m=b.dataset.em;if(st.ext&&st.ext.id===m)return;if(MODES3[m]){extEnter(m);syncTop();return}if(st.ext)extExit(m!=='object');if(m!=='pose'&&st.pose)exitPose();if(m==='edit')enterEdit();else if(m==='sculpt')enterSculpt();else if(m==='pose')enterPose();else{exitEdit();exitSculpt()}syncTop()});
  w.querySelectorAll('[data-sm]').forEach(b=>b.onclick=()=>setSM(b.dataset.sm));
  q('#s3Prop').onclick=toggleProp;
  q('#s3Undo').onclick=undo;q('#s3Redo').onclick=redo;
  q('#s3Look').onchange=(e)=>{st.lookThrough=e.target.checked;if(st.lookThrough&&!sceneCam()){toast('Add a camera first (Light › Camera)');e.target.checked=false;st.lookThrough=false}refreshBg2d()};
  w.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
  q('#s3Lib').onclick=saveToLibrary;q('#s3GLB').onclick=exportGLB;q('#s3OBJ').onclick=exportOBJ;q('#s3PNG').onclick=async()=>{await needPost();const [w2,h2]=outSize();renderImage(w2,h2,!!+st.set.transparent||st.set.bg==='none').toBlob(b=>download(b,'supreme-3d.png'))};
  q('#s3Place').onclick=async()=>{await placeLayer();close(true)};{const b=q('#s3HQ');if(b)b.onclick=()=>window.SupRender3D.open()}
  q('#s3Close').onclick=()=>close();
  q('#s3Grp').onclick=group;q('#s3Dup').onclick=duplicate;q('#s3Del').onclick=del;
  w.querySelectorAll('[data-pt]').forEach(b=>b.onclick=()=>setTab(b.dataset.pt));
  // timeline
  q('#s3Play').onclick=()=>{st.playing=!st.playing;st.acc=0;syncTime()};
  q('#s3Scrub').oninput=(e)=>{st.frame=+e.target.value;applyFrame(st.frame);syncTime();syncProps()};
  q('#s3F').onchange=(e)=>{st.frame=Math.max(0,Math.min(st.set.frames-1,(+e.target.value||1)-1));applyFrame(st.frame);syncTime()};
  q('#s3Key').onclick=()=>{if(!st.sel.length)return toast('Select something to key');for(const o of st.sel)setKey(o,st.frame,true);commit('Key');refreshUI();toast('Key at frame '+(st.frame+1))};
  q('#s3UnKey').onclick=()=>{for(const o of st.sel)info(o).keys=(info(o).keys||[]).filter(k=>k.f!==st.frame);commit('Delete key');refreshUI()};
  q('#s3Auto').onchange=(e)=>{st.autoKey=e.target.checked};
  q('#s3Len').onchange=(e)=>{st.set.frames=Math.max(1,Math.min(600,+e.target.value||48));st.frame=Math.min(st.frame,st.set.frames-1);commit('Length');syncTime()};
  q('#s3Fps').onchange=(e)=>{st.set.fps=Math.max(1,Math.min(60,+e.target.value||24));commit('FPS')};
  q('#s3RT').onclick=renderToTimeline;
  // viewport clicks (not drags) select
  let down=null;
  st.canvas.addEventListener('pointerdown',(e)=>{down={x:e.clientX,y:e.clientY}});
  // sculpt strokes and loop-cut previews get the pointer before the orbit controls do
  st.view.addEventListener('pointerdown',(e)=>{closeCtx();if(e.button===2)st.rdown={x:e.clientX,y:e.clientY};if(st.ext&&st.ext.down&&e.target===st.canvas&&st.ext.down(e)){e.preventDefault();e.stopPropagation();try{st.view.setPointerCapture(e.pointerId)}catch(err){}return}if(st.sculpt&&e.target===st.canvas&&sculptDown(e)){e.preventDefault();e.stopPropagation();try{st.view.setPointerCapture(e.pointerId)}catch(err){}}},true);
  st.view.addEventListener('pointermove',(e)=>{if(st.ext){if(st.ext.move&&st.ext.move(e))e.stopPropagation();return}if(st.pose&&!e.buttons&&e.target===st.canvas){const now=performance.now();if(!st._ph||now-st._ph>60){st._ph=now;const id=pickBone(e);st.canvas.style.cursor=id?'pointer':'';const b=id&&boneById(rigOf(st.pose.rig),id);q('#s3Hint').textContent=b?b.name+' — click to select':'Click a bone or a body part · Esc to leave pose mode'}}
    if(st.sculpt){sculptMove(e);if(st.sculpt&&st.sculpt.stroke){e.stopPropagation()}}else if(st.edit&&st.edit.loop){const r=st.canvas.getBoundingClientRect();loopPreview(e.clientX-r.left,e.clientY-r.top,r)}},true);
  for(const ev of ['pointerup','pointercancel'])st.view.addEventListener(ev,(e)=>{if(st.ext&&st.ext.up&&st.ext.up(e))e.stopPropagation()},true);
  st.view.addEventListener('pointerleave',()=>{if(st.ext&&st.ext.leave)st.ext.leave()});
  st.view.addEventListener('pointerup',(e)=>{if(st.sculpt&&st.sculpt.stroke){sculptUp();e.stopPropagation();refreshUI()}},true);
  // Safari pinch (Mac trackpad, iPad): zoom toward the orbit centre
  {let g0=1;const dolly=(f)=>{const o=st.orbit,c=st.cam,d=c.position.clone().sub(o.target);const L=Math.max(o.minDistance||0.05,Math.min(o.maxDistance||1e4,d.length()/f));c.position.copy(o.target).add(d.setLength(L));o.update()};
   st.view.addEventListener('gesturestart',e=>{e.preventDefault();g0=e.scale||1},{passive:false});
   st.view.addEventListener('gesturechange',e=>{e.preventDefault();const sc=e.scale||1,f=sc/g0;g0=sc;if(f>0&&isFinite(f))dolly(f)},{passive:false});
   st.view.addEventListener('gestureend',e=>e.preventDefault(),{passive:false})}
  st.view.addEventListener('wheel',(e)=>{if(st.edit&&st.prop.on&&st.gizBusy&&st.edit.dmin){e.preventDefault();e.stopPropagation();st.prop.r*=e.deltaY>0?0.9:1.1;st.edit.soft=propWeights(st.edit);onGizChange()}},{capture:true,passive:false});
  wireBoxSelect();
  st.canvas.addEventListener('contextmenu',(e)=>{e.preventDefault();if(st.ext&&!st.ext.pick){if(st.ext.menu&&!(st.rdown&&Math.hypot(e.clientX-st.rdown.x,e.clientY-st.rdown.y)>5))st.ext.menu(e);return}if(st.rdown&&Math.hypot(e.clientX-st.rdown.x,e.clientY-st.rdown.y)>5)return;if(st.edit&&st.edit.loop){st.edit.loop=false;syncTop();return}ctxMenu(e)});
  st.canvas.addEventListener('pointerup',(e)=>{if(st.sculpt||(st.ext&&!st.ext.pick))return;if(!down||st.giz.dragging)return;const moved=Math.hypot(e.clientX-down.x,e.clientY-down.y);down=null;if(moved>4||st.gizBusy)return;
    if(st.edit)return editPick(e);
    if(st.pose){selectBone(pickBone(e));return}
    const o=pickAt(e);
    if(st.pickFor){const g=st.pickFor;st.pickFor=null;g(o);return}
    if(st.pickFocus){const cam=st.pickFocus;st.pickFocus=null;if(o){info(cam).cam.focus=R4(cam.position.distanceTo(new T.Box3().setFromObject(o).getCenter(new T.Vector3())));commit('Focus');toast('Focused on '+o.name)}select([cam]);return}
    select(o?[o]:[],e.shiftKey)});
  st.canvas.addEventListener('dblclick',()=>{if(st.edit||st.ext)return;if(st.sel.length)focusSel();else frameAll()});
  st.giz.addEventListener('mouseDown',()=>{st.gizBusy=true;onGizDown()});
  st.giz.addEventListener('objectChange',onGizChange);
  st.giz.addEventListener('mouseUp',()=>{onGizUp();setTimeout(()=>st.gizBusy=false,0)});
  st.ro=new ResizeObserver(()=>{cancelAnimationFrame(st._roRaf);st._roRaf=requestAnimationFrame(()=>resize())});st.ro.observe(st.view);
  setupSidebars();
  try{if(!localStorage.getItem('sup3dNew2')){localStorage.setItem('sup3dNew2','1');setTimeout(()=>toast('New in 3D Studio: rigged characters, posing & IK, jiggle and gravity physics, glow, your model library. Help › What’s new'),900)}}catch(e){}
}
function setTab(t){st.tab=t;st.win.querySelectorAll('[data-pt]').forEach(x=>x.classList.toggle('on',x.dataset.pt===t));drawProps()}
function syncTop(){
  if(!st)return;st.win.querySelectorAll('[data-gm]').forEach(b=>b.classList.toggle('on',st.giz.mode===b.dataset.gm));
  q('#s3Space').textContent=st.giz.space==='world'?'World':'Local';
  const mode=st.ext?st.ext.id:st.edit?'edit':st.sculpt?'sculpt':st.pose?'pose':'object';
  st.win.querySelectorAll('[data-em]').forEach(b=>b.classList.toggle('on',b.dataset.em===mode));
  q('#s3SM').style.display=st.edit?'':'none';q('#s3Prop').style.display=st.edit?'':'none';q('#s3Prop').classList.toggle('on',!!st.prop.on);
  st.win.querySelectorAll('[data-sm]').forEach(b=>b.classList.toggle('on',st.edit&&st.edit.sm===b.dataset.sm));
  st.win.querySelectorAll('#s3Mode button').forEach(b=>b.disabled=!!st.sculpt||!!(st.ext&&!st.ext.gizmo));
  const et=q('#s3ET');
  if(st.ext){if(st.ext.tools)st.ext.tools(et);else et.innerHTML='';if(st.ext.hint!=null)q('#s3Hint').textContent=st.ext.hint;return}
  if(st.edit){const E=st.edit;
    et.innerHTML=E.loop?`<span>Loop cut: hover an edge, click to cut</span><button data-et="loopx">Cancel (Esc)</button>`:`<span>${E.sel.size?E.sel.size+' points':EM[E.sm]+' mode'}</span><label class="s3ck" title="How far Inset and Bevel go">Amount <input type="number" id="s3Amt" min="0.02" max="0.9" step="0.05" value="${E.amount}" style="width:58px"></label>
      <button data-et="ext" title="E">Extrude</button><button data-et="ins" title="I">Inset</button><button data-et="bev" title="Ctrl+B">Bevel</button><button data-et="loop" title="Ctrl+R">Loop cut</button><button data-et="sub">Subdivide</button><button data-et="mrg" title="M">Merge</button><button data-et="del" title="X">Delete</button>
      ${st.prop.on?`<label class="s3ck" title="Reach of proportional editing">Reach <input type="number" id="s3PR" min="0.01" step="0.1" value="${R4(st.prop.r)}" style="width:62px"></label>`:''}<button data-et="done">Done (Tab)</button>`;
    const amt=et.querySelector('#s3Amt');if(amt)amt.onchange=()=>{E.amount=st.editAmount=Math.max(0.02,Math.min(0.9,+amt.value||0.25))};
    const pr=et.querySelector('#s3PR');if(pr)pr.onchange=()=>{st.prop.r=Math.max(0.01,+pr.value||0.5)};
  }else if(st.sculpt){const Sc=st.sculpt,maxR=(Sc.obj.geometry.boundingSphere?Sc.obj.geometry.boundingSphere.radius:1)*Math.abs(Sc.obj.scale.x||1);
    const shp=Sc.shape&&(info(Sc.obj).shapes||[]).find(s=>s.id===Sc.shape);et.innerHTML=`${shp?`<span>Shape: ${esc(shp.name)}</span>`:''}${BRUSHES.concat(shp?[['back','Back','Bring the plain form back under the brush']]:[]).map(([id,l,tip],n)=>`<button data-br="${id}" class="${Sc.brush===id?'on':''}" title="${tip} (${n+1})">${l}</button>`).join('')}
      <label class="s3ck" title="Brush size ( [ and ] )">Radius <input type="range" id="s3BR" min="${R4(maxR*0.01)}" max="${R4(maxR*0.8)}" step="${R4(maxR*0.002)}" value="${Sc.r}" style="width:90px"></label>
      <label class="s3ck" title="Brush strength ( Shift+[ and Shift+] )">Strength <input type="range" id="s3BS" min="0.02" max="1" step="0.01" value="${Sc.str}" style="width:80px"></label>
      <span class="s3ck" title="Mirror each stroke to the other side of the object">Mirror</span><span class="s3-sym" role="group" aria-label="Mirror strokes">${['x','y','z'].map(a=>`<button data-sym="${a}" class="${Sc.sym[a]?'on':''}" aria-pressed="${!!Sc.sym[a]}" title="${Sc.sym[a]?'Mirroring across '+a.toUpperCase()+' — click to stop':'Mirror strokes across '+a.toUpperCase()}">${a.toUpperCase()}</button>`).join('')}</span>
      ${shp?'':'<button data-et="more" title="Split every face to add detail">More detail</button>'}<button data-et="sall" title="Relax the whole surface a little">Smooth all</button><span>${Sc.g.attributes.position.count.toLocaleString()} pts</span><button data-et="sdone">Done</button>`;
    et.querySelectorAll('[data-br]').forEach(b=>b.onclick=()=>{Sc.brush=b.dataset.br;syncTop()});
    et.querySelectorAll('[data-sym]').forEach(b=>b.onclick=()=>{Sc.sym[b.dataset.sym]=!Sc.sym[b.dataset.sym];try{localStorage.setItem('sup3dSculpt',JSON.stringify({brush:Sc.brush,str:Sc.str,sym:Sc.sym}))}catch(e){}toast(['x','y','z'].some(a=>Sc.sym[a])?'Mirroring across '+['x','y','z'].filter(a=>Sc.sym[a]).join(', ').toUpperCase():'Mirroring off');syncTop()});
    et.querySelector('#s3BR').oninput=(e)=>{Sc.r=+e.target.value;if(Sc.ring)Sc.ring.scale.setScalar(Sc.r)};et.querySelector('#s3BR').onchange=()=>buildGrid();
    et.querySelector('#s3BS').oninput=(e)=>{Sc.str=+e.target.value};
  }else et.innerHTML='';
  et.querySelectorAll('[data-et]').forEach(b=>b.onclick=()=>({ext:editExtrude,ins:editInset,bev:editBevel,loop:startLoopCut,loopx:()=>{st.edit.loop=false;if(st.edit.loopOv){st.edit.obj.remove(st.edit.loopOv);st.edit.loopOv=null}syncTop()},sub:()=>editSubdivide(false),mrg:()=>editMerge('center'),del:editDelete,done:()=>{exitEdit();syncTop()},more:sculptMore,sall:sculptSmoothAll,sdone:()=>{exitSculpt();syncTop()}})[b.dataset.et]());
  q('#s3Hint').textContent=st.edit||st.sculpt?'':(userObjects().length?'Click to select · drag to orbit · right-drag to pan · scroll to zoom · double-click to focus':'Add something from the Add menu');
}
function syncTime(){
  if(!st)return;const sc=q('#s3Scrub');sc.max=st.set.frames-1;sc.value=st.frame;q('#s3F').value=st.frame+1;q('#s3Len').value=st.set.frames;q('#s3Fps').value=st.set.fps;
  q('#s3Play').innerHTML=ico(st.playing?'pause':'play');
  const o=st.sel[st.sel.length-1],K=o?(info(o).keys||[]):[];
  q('#s3Keys').innerHTML=K.map(k=>`<i style="left:${st.set.frames>1?k.f/(st.set.frames-1)*100:0}%" class="${k.f===st.frame?'on':''}" title="Frame ${k.f+1}"></i>`).join('');
  for(const g of HOOK.time||[])try{g()}catch(e){console.warn(e)}
}
/* Which folders of the scene list are closed: big ones are until you open them; a folder with something selected in it is always open. */
function treeShut(o){const R=info(o),m=st.shut||(st.shut=new Map());if(st.sel.some(x=>{for(let p=x.parent;p&&p!==st.root;p=p.parent)if(p===o)return true;return false}))return false;if(m.has(o.uuid))return m.get(o.uuid);return !!R.scn||o.children.filter(c=>info(c)&&!isHelper(c)).length>8}
function drawTree(){
  const el=q('#s3Tree'),top0=el.scrollTop;let h='';
  const walk=(par,depth)=>{for(const o of par.children){if(isHelper(o)||!info(o))continue;const R=info(o),on=st.sel.includes(o),box=(R.kind==='group'||R.kind==='rig')&&o.children.some(c=>info(c)&&!isHelper(c)),shut=box&&treeShut(o);
    h+=`<div class="s3-row${on?' on':''}" data-u="${o.uuid}" style="padding-left:${4+depth*14}px">${box?`<button class="s3-tw${shut?'':' open'}" data-tw="${o.uuid}" title="${shut?'Open':'Close'}" aria-label="${shut?'Open':'Close'}">${ico('chevron-right')}</button>`:'<i class="s3-tw"></i>'}${ico(KIND_ICO[R.kind]||'box')}<span class="s3-nm">${esc(o.name)}</span>${(R.keys&&R.keys.length)?`<i class="s3-k" title="Animated">${ico('diamond')}</i>`:''}<button class="s3-eye" data-eye="${o.uuid}" title="Show / hide">${ico(o.visible?'eye':'eye-off')}</button></div>`;
    if(box&&!shut)walk(o,depth+1)}};
  walk(st.root,0);el.innerHTML=h||'<div class="s3-empty">Empty scene</div>';el.scrollTop=top0;
  el.querySelectorAll('[data-tw]').forEach(b=>{b.onclick=(e)=>{e.stopPropagation();const o=byUuid(b.dataset.tw);if(!o)return;const v=!treeShut(o);if(v&&st.sel.some(x=>{for(let p=x.parent;p&&p!==st.root;p=p.parent)if(p===o)return true;return false}))select([o]);st.shut.set(o.uuid,v);drawTree()};b.ondblclick=(e)=>e.stopPropagation()});
  if(st.sel.length>1)el.insertAdjacentHTML('afterbegin',`<div class="s3-msel">${st.sel.length} selected · right-click for actions</div>`);
  el.querySelectorAll('.s3-row').forEach(r=>{r.onclick=(e)=>{if(e.target.closest('.s3-eye'))return;const o=byUuid(r.dataset.u);if(!o)return;exitEdit(true);
      // Windows-style: Ctrl/⌘ toggles, Shift selects the range from the last clicked row, a plain click picks one
      if(e.shiftKey&&!(e.ctrlKey||e.metaKey)&&st.anchor&&byUuid(st.anchor)){const rows=[...el.querySelectorAll('.s3-row')].map(x=>x.dataset.u),a=rows.indexOf(st.anchor),b=rows.indexOf(o.uuid);
        if(a>=0&&b>=0){const list=rows.slice(Math.min(a,b),Math.max(a,b)+1).map(byUuid).filter(Boolean);const last=list.indexOf(o);if(last>=0){list.splice(last,1);list.push(o)}select(list,false);return}}
      st.anchor=o.uuid;select([o],e.ctrlKey||e.metaKey||e.shiftKey)};
    r.oncontextmenu=(e)=>{e.preventDefault();const o=byUuid(r.dataset.u);if(!o)return;if(!st.sel.includes(o)){exitEdit(true);st.anchor=o.uuid;select([o],false)}ctxMenu(e,true)};
    r.ondblclick=()=>{const o=byUuid(r.dataset.u);const nm=r.querySelector('.s3-nm');const inp=document.createElement('input');inp.value=o.name;nm.replaceWith(inp);inp.focus();inp.select();const done=()=>{o.name=inp.value.trim()||o.name;commit('Rename');refreshUI()};inp.onblur=done;inp.onkeydown=(e)=>{if(e.key==='Enter')inp.blur();e.stopPropagation()}}});
  el.querySelectorAll('[data-eye]').forEach(b=>b.onclick=()=>{const o=byUuid(b.dataset.eye);o.visible=!o.visible;commit('Visibility');drawTree()});
}
const fld=(label,html)=>`<label class="s3-f"><span>${label}</span>${html}</label>`;
const vec3=(id,v,step)=>`<div class="s3-v3">${['x','y','z'].map((a,i)=>numIn(id+a,v[i],step,a.toUpperCase())).join('')}</div>`;
/* IK: drag the end of a limb and the two bones above it bend to reach */
function ikChain(R,b){const p=b&&b.parent&&boneById(R,b.parent),g=p&&p.parent&&boneById(R,p.parent);return p&&g?[p,g]:null}
function ikStart(){
  if(!st.pose||!st.pose.bone)return toast('Pick a hand, foot or other end bone first');
  const rig=st.pose.rig,R=rigOf(rig),b=boneById(R,st.pose.bone),ch=ikChain(R,b);if(!ch)return toast('This bone needs two bones above it for IK');
  const RT=rigRT(rig),j=RT.map.get(b.id);j.updateMatrixWorld(true);
  if(!st.ikProxy){st.ikProxy=new T.Object3D();st.ikProxy.userData.helper=true;st.scene.add(st.ikProxy)}
  st.ikProxy.position.copy(j.getWorldPosition(new T.Vector3()));st.ikProxy.quaternion.identity();
  st.pose.ik={end:b.id,chain:ch.map(x=>x.id)};st.giz.detach();st.giz.setMode('translate');st.giz.attach(st.ikProxy);drawProps();syncTop();
}
function ikStop(){if(!st.pose||!st.pose.ik)return;st.pose.ik=null;st.giz.detach();const j=st.pose.bone&&rigRT(st.pose.rig).map.get(st.pose.bone);if(j){st.giz.setMode('rotate');st.giz.attach(j)}drawProps();syncTop()}
function ikSolve(){
  const P=st.pose,rig=P.rig,R=rigOf(rig),RT=rigRT(rig),end=RT.map.get(P.ik.end),target=st.ikProxy.getWorldPosition(new T.Vector3());
  const chain=P.ik.chain.map(id=>RT.map.get(id));
  for(let it=0;it<12;it++){
    for(const j of chain){
      rig.updateMatrixWorld(true);const jp=j.getWorldPosition(new T.Vector3()),ep=end.getWorldPosition(new T.Vector3());
      const a=ep.clone().sub(jp),c=target.clone().sub(jp);if(a.lengthSq()<1e-10||c.lengthSq()<1e-10)continue;
      const qw=new T.Quaternion().setFromUnitVectors(a.normalize(),c.normalize());
      const jw=j.getWorldQuaternion(new T.Quaternion()),pw=j.parent.getWorldQuaternion(new T.Quaternion());
      j.quaternion.copy(pw.clone().invert().multiply(qw).multiply(jw));
    }
    rig.updateMatrixWorld(true);if(end.getWorldPosition(new T.Vector3()).distanceTo(target)<1e-3)break;
  }
  R.pose=R.pose||{};for(const id of P.ik.chain)R.pose[id]=arr(RT.map.get(id).quaternion.toArray());
}
/* one-click animations for humanoid rigs (the bone names Supreme's rigs use) */
const ANIMS={
  walk:{label:'Walk',len:24,f:(t)=>{const s=Math.sin(t*2*Math.PI),c=Math.cos(t*2*Math.PI),k=(x)=>Math.max(0,x);return {
    'Thigh.L':[-0.45*s,0,0],'Thigh.R':[0.45*s,0,0],'Shin.L':[0.7*k(c),0,0],'Shin.R':[0.7*k(-c),0,0],'Foot.L':[0.2*s,0,0],'Foot.R':[-0.2*s,0,0],
    'UpperArm.L':[0.35*s,0,-1.2],'UpperArm.R':[-0.35*s,0,1.2],'Forearm.L':[-0.25-0.15*s,0,0],'Forearm.R':[-0.25+0.15*s,0,0],
    'Spine':[0,0.08*s,0],'Chest':[0,-0.1*s,0],'Head':[0,0.05*s,0],_root:[0,-0.025+0.025*Math.cos(t*4*Math.PI),0]}}},
  wave:{label:'Wave',len:24,f:(t)=>{const s=Math.sin(t*4*Math.PI);return {'UpperArm.L':[0,0,-1.2],'UpperArm.R':[0,0,-0.35],'Forearm.R':[0,0,-1.3+0.45*s],'Hand.R':[0,0,0.2*s],'Head':[0,0,0.12],'Chest':[0,0,0.04]}}},
  jump:{label:'Jump',len:28,f:(t)=>{const crouch=t<0.25?t/0.25:t>0.85?(1-t)/0.15:0,air=t>0.3&&t<0.85?Math.sin((t-0.3)/0.55*Math.PI):0;const arms=t<0.3?0.4*crouch:-1.2*air;
    return {'Thigh.L':[-0.9*crouch-0.3*air,0,0],'Thigh.R':[-0.9*crouch-0.3*air,0,0],'Shin.L':[1.5*crouch+0.5*air,0,0],'Shin.R':[1.5*crouch+0.5*air,0,0],'Foot.L':[-0.6*crouch,0,0],'Foot.R':[-0.6*crouch,0,0],
      'Spine':[0.35*crouch,0,0],'UpperArm.L':[arms,0,-1.25+0.9*air],'UpperArm.R':[arms,0,1.25-0.9*air],_root:[0,-0.32*crouch+0.55*air,0]}}},
  idle:{label:'Idle',len:48,f:(t)=>{const s=Math.sin(t*2*Math.PI),s2=Math.sin(t*4*Math.PI);return {'Chest':[-0.04*s,0,0],'Spine':[0.02*s,0,0],'Head':[0.04*s2,0.12*Math.sin(t*2*Math.PI+1),0],'UpperArm.L':[0,0,-1.25+0.03*s],'UpperArm.R':[0,0,1.25-0.03*s],'Forearm.L':[-0.15,0,0],'Forearm.R':[-0.15,0,0],_root:[0,-0.008+0.008*s,0]}}},
};
function canAnimate(rig){const R=rigOf(rig);return !!(R&&['Thigh.L','UpperArm.L','Spine'].every(n=>R.bones.some(b=>b.name===n)))}
function applyAnim(rig,name){
  const A=ANIMS[name],R=rigOf(rig);if(!A||!R)return;const byName={};for(const b of R.bones)byName[b.name]=b;
  const H=Math.max(0.1,...R.bones.map(b=>Math.max(b.head[1],b.tail[1])));
  // replace this rig's keys with the cycle; the last frame matches the first so it loops cleanly
  R.keys=[];const step=2;
  for(let f=0;f<=A.len;f+=step){const t=f/A.len,P=A.f(t);R.pose={};
    for(const k in P){if(k==='_root')continue;const b=byName[k];if(!b)continue;const e=P[k];R.pose[b.id]=arr(new T.Quaternion().setFromEuler(new T.Euler(e[0],e[1],e[2])).toArray())}
    R.rootPos=P._root?P._root.map(v=>v*H/1.8):undefined;rigApplyPose(rig);R.keys.push(snapKey(rig,f))}
  st.set.frames=Math.max(2,A.len+1);st.frame=0;applyFrame(0);commit(A.label+' animation');refreshUI();toast(A.label+' animation keyed over '+A.len+' frames — press Space to play');
}
/* weight view: colour bound meshes by how much the selected bone moves each spot */
function weightView(on){
  if(!st.pose)on=false;st.wview=!!on;
  const rig=st.pose&&st.pose.rig,R=rig&&rigOf(rig),bi=R&&st.pose.bone?R.bones.findIndex(b=>b.id===st.pose.bone):-1;
  for(const o of userObjects()){const S0=info(o).skin;if(!S0||!o.geometry)continue;
    const mat=o.material,J=o.userData.jig;
    if(!on||!rig||S0.rig!==rig.uuid||!J||!J.sk){if(o.userData.wv){o.geometry.deleteAttribute('color');mat.vertexColors=false;mat.needsUpdate=true;o.userData.wv=false;applyMat(o)}continue}
    const n=J.n,col=new Float32Array(n*3),W=J.sk;
    for(let i=0;i<n;i++){let w=0;for(let k=0;k<4;k++)if(W.idx[i*4+k]===bi)w+=W.wt[i*4+k];
      // blue → green → yellow → red
      const r=Math.min(1,Math.max(0,w*2-0.5)*1.4),g=w<0.5?w*2:2-w*2,b=Math.max(0,1-w*2.2);col[i*3]=r;col[i*3+1]=Math.max(0.05,g);col[i*3+2]=b}
    o.geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));mat.vertexColors=true;mat.color.set('#ffffff');mat.map=null;mat.needsUpdate=true;o.userData.wv=true}
}
/* smooth weights: blends each point's bone weights with its neighbours' and keeps the four strongest */
function smoothWeights(rig,iters){
  iters=iters||3;const R=rigOf(rig),nb=R.bones.length;let done=0;
  rig.traverse(o=>{const S0=info(o)&&info(o).skin;if(!S0||S0.rig!==rig.uuid)return;jigStep(1e-4);const J=o.userData.jig;if(!J||!J.sk)return;
    const n=J.n,g=o.geometry,idx=g.index?g.index.array:null;
    // neighbours from triangles (points at the same place count as one)
    const key=(i)=>J.rest[i*3].toFixed(4)+','+J.rest[i*3+1].toFixed(4)+','+J.rest[i*3+2].toFixed(4),grp=new Map(),rep=new Int32Array(n);
    for(let i=0;i<n;i++){const k=key(i);if(!grp.has(k))grp.set(k,i);rep[i]=grp.get(k)}
    const nbr=Array.from({length:n},()=>new Set());const tri=idx?idx.length:n;
    for(let t=0;t<tri;t+=3){const a=rep[idx?idx[t]:t],b=rep[idx?idx[t+1]:t+1],c=rep[idx?idx[t+2]:t+2];nbr[a].add(b).add(c);nbr[b].add(a).add(c);nbr[c].add(a).add(b)}
    let D=new Float32Array(n*nb);for(let i=0;i<n;i++)for(let k=0;k<4;k++)D[rep[i]*nb+J.sk.idx[i*4+k]]+=J.sk.wt[i*4+k];
    for(let it=0;it<iters;it++){const E=new Float32Array(D);for(let i=0;i<n;i++){if(rep[i]!==i||!nbr[i].size)continue;const m=1/(nbr[i].size+1);for(let b=0;b<nb;b++){let s=D[i*nb+b];for(const j of nbr[i])s+=D[j*nb+b];E[i*nb+b]=s*m}}D=E}
    const I=new Array(n*4),Wt=new Array(n*4);
    for(let i=0;i<n;i++){const r=rep[i]*nb,best=[-1,-1,-1,-1],bw=[0,0,0,0];for(let b=0;b<nb;b++){const w=D[r+b];for(let k=0;k<4;k++){if(w>bw[k]){for(let q=3;q>k;q--){bw[q]=bw[q-1];best[q]=best[q-1]}bw[k]=w;best[k]=b;break}}}
      const s=bw.reduce((a,v)=>a+v,0)||1;for(let k=0;k<4;k++){I[i*4+k]=best[k]<0?0:best[k];Wt[i*4+k]=best[k]<0?0:+(bw[k]/s).toFixed(4)}}
    S0.idx=I;S0.wt=Wt;J.sk=null;done++});
  if(done){jigStep(1e-4);if(st.wview)weightView(true);commit('Smooth weights');toast('Smoothed weights on '+done+' mesh'+(done===1?'':'es'))}else toast('Bind a mesh to this rig first');
}
/* gravity: the selection falls, bounces off the floor and each other, rolls and settles; baked into keys */
function dropPhysics(opts){
  opts=Object.assign({bounce:0.45,spread:0,frames:0},opts||{});
  const objs=st.sel.filter(o=>{const k=info(o).kind;return k==='mesh'||k==='group'||k==='rig'});if(!objs.length)return toast('Select the objects to drop');
  const fps=+st.set.fps||24,F=opts.frames||Math.max(24,+st.set.frames||48),dt=1/fps,sub=8,h=dt/sub,g=9.81;
  const B=objs.map(o=>{o.updateMatrixWorld(true);const box=new T.Box3().setFromObject(o),c=box.getCenter(new T.Vector3()),sz=box.getSize(new T.Vector3());
    return {o,off:c.clone().sub(o.position),r:Math.max(0.02,(sz.x+sz.y+sz.z)/6),hb:Math.max(0.01,c.y-box.min.y),p:c.clone(),v:new T.Vector3((Math.random()-0.5)*opts.spread,0,(Math.random()-0.5)*opts.spread),w:new T.Vector3(),q:o.quaternion.clone(),m:Math.max(0.05,sz.x*sz.y*sz.z)}});
  // keys start from where things are now
  for(const b of B)info(b.o).keys=(info(b.o).keys||[]).filter(k=>k.f<st.frame);
  const startF=st.frame;let settled=0;
  for(let f=0;f<=F;f++){
    if(f){for(let s=0;s<sub;s++){
      for(const b of B){b.v.y-=g*h;b.p.addScaledVector(b.v,h);
        if(b.p.y-b.hb<0){b.p.y=b.hb;if(b.v.y<0){b.v.y=-b.v.y*opts.bounce;if(Math.abs(b.v.y)<0.15)b.v.y=0}
          b.v.x*=0.985;b.v.z*=0.985;// rolling: spin to match sliding
          b.w.set(b.v.z/b.r,0,-b.v.x/b.r)}
        const wl=b.w.length();if(wl>1e-5){b.q.premultiply(new T.Quaternion().setFromAxisAngle(b.w.clone().multiplyScalar(1/wl),wl*h));b.w.multiplyScalar(0.995)}}
      for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++){const a=B[i],c=B[j],d=c.p.clone().sub(a.p),L=d.length(),R=a.r+c.r;if(L>=R||L<1e-6)continue;
        const nrm=d.multiplyScalar(1/L),pen=R-L,ta=c.m/(a.m+c.m),tc=a.m/(a.m+c.m);a.p.addScaledVector(nrm,-pen*ta);c.p.addScaledVector(nrm,pen*tc);
        const rel=c.v.clone().sub(a.v).dot(nrm);if(rel<0){const J=-(1+opts.bounce)*rel/(1/a.m+1/c.m);a.v.addScaledVector(nrm,-J/a.m);c.v.addScaledVector(nrm,J/c.m);
          const tan=c.v.clone().sub(a.v).addScaledVector(nrm,-c.v.clone().sub(a.v).dot(nrm));a.w.add(new T.Vector3().crossVectors(nrm,tan).multiplyScalar(0.5/a.r));c.w.add(new T.Vector3().crossVectors(tan,nrm).multiplyScalar(0.5/c.r))}}}}
    // write the frame
    for(const b of B){const o=b.o,par=o.parent;o.quaternion.copy(b.q);const off=b.off.clone();o.position.copy(b.p).sub(off);
      if(par&&par!==st.root){par.updateMatrixWorld(true);o.position.applyMatrix4(par.matrixWorld.clone().invert())}}
    if(f%2===0||f===F)for(const b of B)setKey(b.o,startF+f,true);
    if(B.every(b=>b.v.lengthSq()<1e-4&&b.w.lengthSq()<1e-4&&b.p.y-b.hb<1e-3)){if(++settled>6){for(const b of B)setKey(b.o,startF+f,true);break}}
  }
  st.set.frames=Math.max(st.set.frames,startF+F+1);applyFrame(st.frame);commit('Drop with gravity');refreshUI();toast('Physics baked into keys — press Space to play');
}
/* ---------- rig panels ---------- */
const mirrorName=(n)=>/\.L$/.test(n)?n.replace(/\.L$/,'.R'):/\.R$/.test(n)?n.replace(/\.R$/,'.L'):null;
function posePanel(el){
  const rig=st.pose.rig,R=rigOf(rig),b=st.pose.bone&&boneById(R,st.pose.bone),RT=rigRT(rig);
  let h=`<div class="s3-sec">Pose · ${esc(rig.name)}</div>`;
  if(b){const j=RT.map.get(b.id),e=new T.Euler().setFromQuaternion(j.quaternion);
    h+=`${fld('Bone',`<b>${esc(b.name)}</b>`)}${fld('Rotate°',vec3('pr',[e.x,e.y,e.z].map(v=>v*180/Math.PI),5))}
      ${ikChain(R,b)?`<div class="s3-btns"><button id="pbIK" class="${st.pose.ik?'on':''}" title="Drag this bone's joint and let the limb bend to follow">${st.pose.ik?'Stop dragging (IK)':'Drag limb (IK)'}</button></div>`:''}
      <div class="s3-btns"><button id="pbR" title="Back to the rest position">Reset bone</button>${mirrorName(b.name)?`<button id="pbM" title="Copy this bone's pose to ${esc(mirrorName(b.name))}, mirrored">Mirror to other side</button>`:''}</div>`;
  }else h+=`<div class="s3-note">Click a bone in the view (or below), then rotate it with the gizmo. The root bone can also be moved (G).</div>`;
  h+=`<div class="s3-btns"><button id="pbC" title="Copy the whole pose">Copy pose</button><button id="pbP" ${st.poseClip?'':'disabled'} title="Paste the copied pose">Paste</button><button id="pbF" ${st.poseClip?'':'disabled'} title="Paste it flipped left ↔ right">Paste flipped</button></div>
    <div class="s3-btns"><button id="pbK" title="Key the whole pose at this frame (K)">Key pose</button><button id="pbA" title="Every bone back to rest">Reset all</button><button id="pbX" title="Leave pose mode (Esc)">Done</button></div>
    <div class="s3-sec">Weights</div><label class="s3ck" title="Colour the body by how much the selected bone moves it (red = fully, blue = not at all)"><input type="checkbox" id="pbWV" ${st.wview?'checked':''}> Show the selected bone's weights</label><div class="s3-btns"><button id="pbSW" title="Blend weights with their neighbours for softer bends">Smooth weights</button>${MODES3.weights?'<button id="pbPW" title="Paint with a brush how much this bone moves each spot">Paint weights…</button>':''}</div>
    <div class="s3-sec">Bones</div><div class="s3-bones">${(R.bones||[]).map(x=>{let d=0,p=x.parent;while(p&&d<20){d++;p=(boneById(R,p)||{}).parent}return `<button data-bone="${x.id}" class="${b&&b.id===x.id?'on':''}" style="padding-left:${6+d*10}px">${ico('bone')} ${esc(x.name)}${R.pose&&R.pose[x.id]?' •':''}</button>`}).join('')}</div>`;
  for(const f of HOOK.panels||[])try{h+=f.html(rig,'pose')||''}catch(e){console.warn(e)}
  el.innerHTML=h;for(const f of HOOK.panels||[])try{f.wire(el,rig,'pose')}catch(e){console.warn(e)}
  const $=(s)=>el.querySelector(s);
  el.querySelectorAll('[data-bone]').forEach(x=>x.onclick=()=>selectBone(x.dataset.bone));
  if(b){const j=RT.map.get(b.id);const rd=()=>{const v=['x','y','z'].map(a=>(+$('#pr'+a).value||0)*Math.PI/180);j.quaternion.setFromEuler(new T.Euler(v[0],v[1],v[2]));poseFromGizmo();if(st.autoKey)setKey(rig,st.frame,true);commit('Pose')};
    for(const a of ['x','y','z'])$('#pr'+a).onchange=rd;
    $('#pbR').onclick=()=>resetPose(false);
    const m=$('#pbM');if(m)m.onclick=()=>{const t=R.bones.find(x=>x.name===mirrorName(b.name));if(!t)return toast('No bone called '+mirrorName(b.name));const q0=R.pose[b.id]||[0,0,0,1];R.pose[t.id]=[q0[0],-q0[1],-q0[2],q0[3]];rigApplyPose(rig);commit('Mirror pose');drawProps();toast('Mirrored to '+t.name)};}
  $('#pbWV').onchange=(ev)=>weightView(ev.target.checked);$('#pbSW').onclick=()=>smoothWeights(rig);if(st.wview)weightView(true);{const w=$('#pbPW');if(w)w.onclick=()=>{st.wantBone=st.pose.bone;st.wantRig=rig;extEnter('weights');syncTop()}}
  const ikb=$('#pbIK');if(ikb)ikb.onclick=()=>st.pose.ik?ikStop():ikStart();
  $('#pbC').onclick=()=>{const byN={};for(const x of R.bones)byN[x.name]=R.pose&&R.pose[x.id]?R.pose[x.id].slice():null;st.poseClip={byN,rp:R.rootPos?R.rootPos.slice():null};toast('Pose copied');drawProps()};
  const paste=(flip)=>{const C0=st.poseClip;if(!C0)return;R.pose={};for(const x of R.bones){let src=x.name;if(flip){const mn=mirrorName(x.name);if(mn)src=mn}const q0=C0.byN[src];if(q0)R.pose[x.id]=flip?[q0[0],-q0[1],-q0[2],q0[3]]:q0.slice()}
    R.rootPos=C0.rp?(flip?[-C0.rp[0],C0.rp[1],C0.rp[2]]:C0.rp.slice()):undefined;rigApplyPose(rig);if(st.autoKey)setKey(rig,st.frame,true);commit(flip?'Paste pose flipped':'Paste pose');drawProps()};
  $('#pbP').onclick=()=>paste(false);$('#pbF').onclick=()=>paste(true);
  $('#pbK').onclick=()=>{setKey(rig,st.frame)};$('#pbA').onclick=()=>resetPose(true);$('#pbX').onclick=()=>{exitPose();syncTop()};
}
function rigPanelHTML(o){
  const R=rigOf(o),bound=[];o.traverse(x=>{if(info(x)&&info(x).skin&&info(x).skin.rig===o.uuid)bound.push(x)});
  const others=st.sel.filter(x=>x!==o&&info(x).kind==='mesh');
  const eb=st.rigEditBone&&boneById(R,st.rigEditBone)||R.bones[0];
  let h=`<div class="s3-sec">Rig</div><div class="s3-note">${R.bones.length} bone${R.bones.length===1?'':'s'} · ${bound.length} mesh${bound.length===1?'':'es'} bound</div>
    <div class="s3-btns"><button id="rgPose" class="s3pri" title="Pose the bones">Pose mode</button><button id="rgBind" ${others.length?'':'disabled'} title="${others.length?'Bind the selected meshes with automatic weights':'Shift-click a mesh to bind it to this rig'}">Bind ${others.length||''} mesh${others.length===1?'':'es'}</button>${bound.length?'<button id="rgUnb" title="Detach every mesh from this rig">Unbind all</button>':''}</div>
    ${HOOK.moves?HOOK.moves.quick(o):''}<div class="s3-sec">Bones</div>
    ${fld('Show bones',`<label class="s3ck"><input type="checkbox" id="rgShow" ${+st.set.showBones?'checked':''}> always</label>`)}
    <div class="s3-sec">Edit bones <small>(rest position)</small></div>`;
  if(eb){h+=`${fld('Bone',`<select id="rgSel">${R.bones.map(x=>`<option value="${x.id}" ${x.id===eb.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`)}
    ${fld('Name',`<input id="rgN" value="${esc(eb.name)}">`)}${fld('Head',vec3('rgH',eb.head,0.05))}${fld('Tail',vec3('rgT',eb.tail,0.05))}`}
  h+=`<div class="s3-btns"><button id="rgSW" title="Blend weights with their neighbours for softer bends">Smooth weights</button>${MODES3.weights&&bound.length?'<button id="rgPW" title="Paint with a brush how much each bone moves each spot">Paint weights…</button>':''}<button id="rgAdd" title="Add a bone continuing from the end of this one">Add child bone</button>${eb&&R.bones.length>1?'<button id="rgDel">Delete bone</button>':''}</div>`;
  return h;
}
function wireRigPanel(o,el){
  const R=rigOf(o),$=(s)=>el.querySelector(s);if(!R)return;
  const eb=st.rigEditBone&&boneById(R,st.rigEditBone)||R.bones[0];
  $('#rgPose').onclick=()=>enterPose(o);
  if(HOOK.moves)HOOK.moves.wireQuick(el,o);
  const bd=$('#rgBind');if(bd)bd.onclick=()=>{const ms=st.sel.filter(x=>x!==o&&info(x).kind==='mesh');for(const m of ms)bindMesh(m,o);select([o]);commit('Bind to rig');toast('Bound '+ms.length+' mesh'+(ms.length===1?'':'es')+' — try Pose mode')};
  const ub=$('#rgUnb');if(ub)ub.onclick=()=>{const list=[];o.traverse(x=>{if(info(x)&&info(x).skin&&info(x).skin.rig===o.uuid)list.push(x)});for(const m of list)unbindMesh(m);commit('Unbind');refreshUI()};
  $('#rgShow').onchange=(ev)=>{st.set.showBones=ev.target.checked?1:0;rigShowBones();commit('Show bones')};
  const sl=$('#rgSel');if(sl)sl.onchange=()=>{st.rigEditBone=sl.value;drawProps()};
  if(eb){$('#rgN').onchange=(ev)=>{eb.name=ev.target.value.trim().slice(0,60)||eb.name;commit('Rename bone');drawProps()};
    const rv=(id)=>['x','y','z'].map(a=>+$('#'+id+a).value||0);
    for(const a of ['x','y','z']){$('#rgH'+a).onchange=()=>{eb.head=rv('rgH');rigBuild(o);commit('Edit bone')};$('#rgT'+a).onchange=()=>{eb.tail=rv('rgT');rigBuild(o);commit('Edit bone')}}}
  $('#rgSW').onclick=()=>smoothWeights(o);{const w=$('#rgPW');if(w)w.onclick=()=>{st.wantBone=eb&&eb.id;st.wantRig=o;extEnter('weights');syncTop()}}
  $('#rgAdd').onclick=()=>{const p=eb||{tail:[0,0,0],head:[0,-1,0],id:null};const dir=V3(p.tail).sub(V3(p.head));const len=Math.max(0.1,dir.length()*0.8);dir.normalize();
    const nb={id:bid(),name:'Bone '+(R.bones.length+1),head:p.tail.slice(),tail:arr(V3(p.tail).addScaledVector(dir,len).toArray()),parent:p.id};R.bones.push(nb);st.rigEditBone=nb.id;rigBuild(o);commit('Add bone');drawProps()};
  const dl=$('#rgDel');if(dl)dl.onclick=()=>{const kids=R.bones.filter(x=>x.parent===eb.id);for(const k of kids)k.parent=eb.parent;const gone=R.bones.indexOf(eb),heir=Math.max(0,R.bones.findIndex(x=>x.id===(eb.parent||(kids[0]&&kids[0].id))));o.traverse(m=>{const S0=info(m)&&info(m).skin;if(S0&&S0.rig===o.uuid&&Array.isArray(S0.idx)){const to=(v)=>{if(v===gone)v=heir;return v>gone?v-1:v};S0.idx=S0.idx.map(to);if(m.userData.jig)m.userData.jig.sk=null}});R.bones=R.bones.filter(x=>x!==eb);if(R.pose)delete R.pose[eb.id];st.rigEditBone=null;rigBuild(o);commit('Delete bone');drawProps()};
}
function drawPropsBase(){
  const el=q('#s3Props'),o=st.sel[st.sel.length-1],tab=st.tab||'obj';let h='';
  if(tab==='scene'){
    const s=st.set;
    h+=`<div class="s3-sec">Environment</div>${fld('Lighting',`<select id="pEnv">${window.SupEnv3D?`<optgroup label="Real light">${s.hdri&&s.hdri.name?`<option value="hdri" ${s.env==='hdri'?'selected':''}>${esc(s.hdri.name)}</option>`:''}${SupEnv3D.NAMES.map(([k,l])=>`<option value="${k}" ${s.env===k?'selected':''}>${l}</option>`).join('')}</optgroup>`:''}<optgroup label="Simple">${Object.keys(ENVS).map(k=>`<option value="${k}" ${s.env===k?'selected':''}>${ENVS[k].label}</option>`).join('')}</optgroup></select>`)}
    ${window.SupEnv3D?`<div class="s3-btns"><button id="pHdr" title="A panorama photo as light and background: .hdr, .exr, or a wide picture">${ico('image-plus')} Load HDRI…</button></div>`:''}
    ${s.env==='sky'?fld('Sun height',`<input type="range" id="pSkE" min="-12" max="90" step="0.5" value="${s.skyEl}"><output>${Math.round(s.skyEl)}°</output>`)+fld('Sun direction',`<input type="range" id="pSkA" min="0" max="360" step="1" value="${s.skyAz}"><output>${Math.round(s.skyAz)}°</output>`)+fld('Haze',`<input type="range" id="pSkH" min="0" max="10" step="0.1" value="${s.skyHaze}">`)+fld('Sun light',`<label class="s3ck" title="The Sun lamp of the scene takes its place, color and strength from the sky"><input type="checkbox" id="pSkS" ${+s.skySun?'checked':''}> follows the sky</label>`):fld('Turn',`<input type="range" id="pEnR" min="-180" max="180" step="1" value="${s.envRot}" title="Turns the light around the scene"><output>${Math.round(s.envRot)}°</output>`)}
    ${fld('Strength',`<input type="range" id="pEnI" min="0" max="3" step="0.02" value="${Math.min(3,envI())}"><output>${Math.round(envI()*100)}%</output>`)}
    ${fld('Background',`<select id="pBg"><option value="env" ${s.bg==='env'?'selected':''}>Environment</option><option value="color" ${s.bg==='color'?'selected':''}>Colour</option><option value="none" ${s.bg==='none'?'selected':''}>Transparent</option></select>`)}
    ${s.bg==='color'?fld('Colour',`<input type="color" id="pBgC" value="${s.bgColor}">`):''}${s.bg==='env'?fld('Blur it',`<input type="range" id="pEnB" min="0" max="1" step="0.01" value="${s.envBlur}" title="A soft background; the light stays the same">`):''}
    ${fld('Exposure',`<input type="range" id="pExp" min="0.2" max="3" step="0.05" value="${s.exposure}">`)}
    ${fld('Ambient',`<input type="range" id="pAmb" min="0" max="2" step="0.05" value="${s.amb}">`)}
    ${fld('Fog',`<input type="range" id="pFog" min="0" max="1" step="0.02" value="${s.fog}">`)}
    <div class="s3-sec">Look</div>
    ${fld('Tone',`<select id="pTone" title="How bright colours are fitted to the screen"><option value="aces" ${s.tone!=='neutral'&&s.tone!=='soft'&&s.tone!=='none'?'selected':''}>Filmic (punchy)</option>${T.AgXToneMapping?`<option value="neutral" ${s.tone==='neutral'?'selected':''}>Neutral (true colours)</option>`:''}<option value="soft" ${s.tone==='soft'?'selected':''}>Soft</option><option value="none" ${s.tone==='none'?'selected':''}>None</option></select>`)}
    ${fld('Ambient occlusion',`<label class="s3ck" title="Soft contact shadows in creases and where objects meet"><input type="checkbox" id="pAO" ${+s.ao?'checked':''}> on</label>${+s.ao?`<input type="range" id="pAOI" min="0.2" max="2" step="0.05" value="${s.aoI}" title="Strength">`:''}`)}
    ${fld('Glow',`<label class="s3ck" title="Bright and glowing materials bleed light (bloom)"><input type="checkbox" id="pBl" ${+s.bloom?'checked':''}> on</label>`)}
    ${+s.bloom?fld('Glow strength',`<input type="range" id="pBlS" min="0" max="2.5" step="0.05" value="${s.bloomS}">`)+fld('Glow from',`<input type="range" id="pBlT" min="0" max="1.5" step="0.02" value="${s.bloomT}" title="Only parts brighter than this glow">`):''}
    <div class="s3-sec">Ground</div>
    ${fld('Shadow catcher',`<input type="checkbox" id="pGr" ${+s.ground?'checked':''}>`)}${fld('Shadow strength',`<input type="range" id="pGrO" min="0" max="1" step="0.05" value="${s.groundOp}">`)}
    ${fld('Solid floor',`<input type="checkbox" id="pFl" ${+s.floor?'checked':''}> <input type="color" id="pFlC" value="${s.floorColor}">`)}
    ${fld('Grid',`<input type="checkbox" id="pGd" ${+s.grid?'checked':''}>`)}
    ${(HOOK.scene||[]).map(p=>p.html(s)).join('')}<div class="s3-sec">Output</div>
    ${fld('Size',`<input type="number" id="pRW" value="${s.rw||S().docW}" style="width:64px"> × <input type="number" id="pRH" value="${s.rh||S().docH}" style="width:64px">`)}
    ${fld('Place on canvas',`<select id="pPBg" title="What Place on canvas puts on your picture"><option value="auto" ${s.placeBg!=='keep'?'selected':''}>Objects over my canvas</option><option value="keep" ${s.placeBg==='keep'?'selected':''}>With the 3D background</option></select>`)}
    ${fld('Transparent PNG',`<input type="checkbox" id="pTr" ${+s.transparent?'checked':''}>`)}
    ${fld('Use scene camera',`<input type="checkbox" id="pUC" ${+s.useCam?'checked':''}>`)}
    ${fld('Place as layers',`<label class="s3ck"><input type="checkbox" id="pPB" ${+s.pBeauty!==0?'checked':''}> Beauty</label><label class="s3ck"><input type="checkbox" id="pPS" ${+s.pShadow?'checked':''}> Shadows</label><label class="s3ck"><input type="checkbox" id="pPD" ${+s.pDepth?'checked':''}> Z-depth</label>`)}
    <div class="s3-sec">Compositing</div>
    ${fld('Show 2D canvas',`<label class="s3ck" title="In Camera view, your document shows behind the 3D scene so you can match perspective"><input type="checkbox" id="pB2" ${+s.bg2d?'checked':''}> behind camera view</label>`)}
    ${+s.bg2d?`<div class="s3-btns"><button id="pB2R" title="Pick up changes you made on the canvas">Refresh canvas</button></div>`:''}
    ${fld('Smooth motion',`<input type="checkbox" id="pEase" ${+s.ease?'checked':''} title="Ease in and out between keys">`)}`;
    el.innerHTML=h;for(const p of HOOK.scene||[])try{p.wire(el,s)}catch(e){console.warn(e)}
    const bind=(id,k,num,rebuild)=>{const e=el.querySelector('#'+id);if(!e)return;e[e.type==='range'?'oninput':'onchange']=()=>{s[k]=e.type==='checkbox'?(e.checked?1:0):num?+e.value:e.value;applySettings();if(rebuild)drawProps();if(e.type!=='range')commit('Scene')};if(e.type==='range')e.onchange=()=>commit('Scene')};
    {const $=(id)=>el.querySelector('#'+id),live=(id,k,o)=>{const e=$(id);if(!e)return;const out=e.parentNode.querySelector('output');let r=0;
        e.oninput=()=>{s[k]=+e.value;if(out)out.textContent=o(+e.value);if(!r)r=requestAnimationFrame(()=>{r=0;if(!st)return;if(k!=='envI'&&k!=='envBlur')setEnv(true);followSun();applySettings2()})};e.onchange=()=>{if(r)cancelAnimationFrame(r);r=0;followSun();applySettings();commit('Surroundings')}},deg=(v)=>Math.round(v)+'°';
      const applySettings2=()=>{const k=st.envKey;st.scene.environment=st.envRT?st.envRT.texture:null;if(s.bg==='env')st.scene.background=st.envTex;st.scene.backgroundIntensity=s.bg==='env'?envI():1;st.scene.backgroundBlurriness=s.bg==='env'?+s.envBlur||0:0;if(k===st.envKey)for(const m of [st.floor.material,...userObjects().filter(o=>info(o).kind==='mesh'&&o.material).map(o=>o.material)])m.envMapIntensity=(m.transmission>0?1.6:1)*envI()};
      live('pSkE','skyEl',deg);live('pSkA','skyAz',deg);live('pSkH','skyHaze');live('pEnR','envRot',deg);live('pEnI','envI',(v)=>Math.round(v*100)+'%');live('pEnB','envBlur');
      const sf=$('pSkS');if(sf)sf.onchange=()=>{s.skySun=sf.checked?1:0;followSun(true);commit('Scene');drawTree()};const hb=$('pHdr');if(hb)hb.onclick=()=>pickHDRI();
      $('pEnv').onchange=()=>{s.env=$('pEnv').value;followSun(true);applySettings();commit('Surroundings');drawTree();drawProps()}}
    bind('pPBg','placeBg',0);bind('pTone','tone',0);bind('pAO','ao',0,1);bind('pAOI','aoI',1);bind('pBl','bloom',0,1);bind('pBlS','bloomS',1);bind('pBlT','bloomT',1);bind('pBg','bg',0,1);bind('pBgC','bgColor',0);bind('pExp','exposure',1);bind('pAmb','amb',1);bind('pFog','fog',1);bind('pGr','ground');bind('pGrO','groundOp',1);bind('pFl','floor');bind('pFlC','floorColor',0);bind('pGd','grid');bind('pRW','rw',1);bind('pRH','rh',1);bind('pTr','transparent');bind('pUC','useCam');bind('pPB','pBeauty');bind('pPS','pShadow');bind('pPD','pDepth');
    const b2=el.querySelector('#pB2');if(b2)b2.onchange=()=>{s.bg2d=b2.checked?1:0;if(s.bg2d){refreshBg2d();if(!st.lookThrough&&sceneCam()){st.lookThrough=true;q('#s3Look').checked=true}}commit('Scene');drawProps()};
    const b2r=el.querySelector('#pB2R');if(b2r)b2r.onclick=()=>{refreshBg2d();toast('Canvas refreshed')};bind('pEase','ease');
    return;
  }
  if(tab==='obj'&&st.ext&&st.ext.panel){st.ext.panel(el,o);return}
  if(!o){el.innerHTML=`<div class="s3-empty">Select an object to see its settings.<br><br>Tip: Shift-click a second shape to use booleans (cut one shape out of another).</div>`;return}
  const R=info(o);
  if(tab==='mat'){
    if(R.kind!=='mesh'){el.innerHTML='<div class="s3-empty">Lights and cameras have no material.</div>';return}
    const M=R.mat;
    h+=`<div class="s3-btns"><button data-matlib title="Wood, brick, stone, cloth, leather, grass, metal: they open below">${ico('brick-wall')} Wood, brick, cloth, grass…</button></div><div class="s3-pre">${Object.keys(MAT_PRESETS).filter(k=>!MAT_PRESETS[k].group).map(k=>`<button data-mp="${k}" style="--c:${MAT_PRESETS[k].color}" title="${k.replace('_',' ')}"><i></i>${k.replace('_',' ')}</button>`).join('')}</div>
    ${fld('Colour',`<input type="color" id="mC" value="${M.color}">`)}${fld('Metal',`<input type="range" id="mM" min="0" max="1" step="0.01" value="${M.metal}">`)}${fld('Rough',`<input type="range" id="mR" min="0" max="1" step="0.01" value="${M.rough}">`)}
    ${fld('Glass',`<input type="range" id="mG" min="0" max="1" step="0.01" value="${M.glass}">`)}${fld('Clear coat',`<input type="range" id="mCl" min="0" max="1" step="0.01" value="${M.clear}">`)}${fld('Opacity',`<input type="range" id="mO" min="0.05" max="1" step="0.01" value="${M.opacity}">`)}
    ${fld('Glow',`<input type="color" id="mE" value="${M.emis}"> <input type="range" id="mEI" min="0" max="5" step="0.05" value="${M.emisI}" style="width:90px">`)}
    ${fld('Flat shading',`<input type="checkbox" id="mF" ${+M.flat?'checked':''}>`)}${fld('Wireframe',`<input type="checkbox" id="mW" ${+M.wire?'checked':''}>`)}
    ${MODES3.paint?`<div class="s3-btns"><button id="mPaint" title="Paint colors and materials straight onto the model">${ico('brush')} Paint on it</button><button id="mUV" title="How the surface lies on its picture (UV)">${ico('scan')} Layout editor…</button></div>`:''}
    ${slotHTML('map','Colour texture',M)}
    ${M.map||M.bump||M.roughMap?`<div class="s3-sec">Mapping</div>
    ${fld('Projection',`<select id="mProj">${[['uv','UV (from the shape)'],['box','Box'],['planar','Planar'],['cyl','Cylindrical'],['sph','Spherical']].map(([v,l])=>`<option value="${v}" ${M.proj===v?'selected':''}>${l}</option>`).join('')}</select>`)}
    ${fld('Repeat',`<input type="number" id="mRep" min="0.1" max="50" step="0.5" value="${M.rep||1}" style="width:64px">`)}
    ${fld('Offset',`<input type="number" id="mOX" step="0.05" value="${M.offX||0}" style="width:64px"> <input type="number" id="mOY" step="0.05" value="${M.offY||0}" style="width:64px">`)}
    ${fld('Rotation°',`<input type="range" id="mRot" min="-180" max="180" step="1" value="${M.rot||0}">`)}`:''}
    ${slotHTML('bump','Bump / normal map',M)}
    ${M.bump?fld('Type',`<select id="mBT"><option value="bump" ${M.bumpType!=='normal'?'selected':''}>Bump (greyscale height)</option><option value="normal" ${M.bumpType==='normal'?'selected':''}>Normal map (purple)</option></select>`)+fld('Strength',`<input type="range" id="mBS" min="0" max="3" step="0.05" value="${M.bumpS}">`):''}
    ${slotHTML('roughMap','Roughness map',M)}
    ${slotHTML('metalMap','Metalness map',M)}
    ${slotHTML('emisMap','Glow map',M)}
    ${slotHTML('aoMap','Contact shadow (AO) map',M)}
    ${M.map?fld('See-through picture',`<input type="checkbox" id="mBl" title="Uses the transparency of the colour texture" ${+M.blend?'checked':''}>`):''}
    <input type="file" id="mFile" accept="image/*" hidden>`;
    el.innerHTML=h;
    {const a=el.querySelector('#mPaint'),b=el.querySelector('#mUV');if(a)a.onclick=()=>{extEnter('paint');syncTop()};if(b)b.onclick=()=>window.SupUVEdit&&window.SupUVEdit.open(o)}
    const set=(k,v,c)=>{for(const s of st.sel.filter(x=>info(x).kind==='mesh')){info(s).mat[k]=v;applyMat(s);matKeys(s,k)}if(c)commit('Material')};
    const rng=(id,k)=>{const e=el.querySelector('#'+id);e.oninput=()=>set(k,+e.value);e.onchange=()=>commit('Material')};
    el.querySelector('#mC').oninput=(e)=>set('color',e.target.value);el.querySelector('#mC').onchange=()=>commit('Material');
    rng('mM','metal');rng('mR','rough');rng('mG','glass');rng('mCl','clear');rng('mO','opacity');rng('mEI','emisI');
    el.querySelector('#mE').oninput=(e)=>{set('emis',e.target.value);if(!+R.mat.emisI)set('emisI',1.5)};el.querySelector('#mE').onchange=()=>{commit('Material');drawProps()};
    {const bl=el.querySelector('#mBl');if(bl)bl.onchange=()=>set('blend',bl.checked?1:0,1)}
    el.querySelector('#mF').onchange=(e)=>set('flat',e.target.checked?1:0,1);el.querySelector('#mW').onchange=(e)=>set('wire',e.target.checked?1:0,1);
    el.querySelectorAll('[data-mp]').forEach(b=>b.onclick=()=>{for(const s of st.sel.filter(x=>info(x).kind==='mesh')){wearMat(s,b.dataset.mp);for(const k of ['color','opacity','emisI'])matKeys(s,k)}commit('Material');drawProps()});
    const mlb=el.querySelector('[data-matlib]');if(mlb)mlb.onclick=()=>{if(!st.dock.folder.startsWith('m:'))st.dock.folder='m:Wood';st.dock.q='';dockShow('project')};
    const meshes=()=>st.sel.filter(x=>info(x).kind==='mesh');
    let fileSlot='map';
    const fit=(c,max,fmt)=>{const k=Math.min(1,max/Math.max(c.width,c.height)),d=document.createElement('canvas');d.width=Math.max(1,Math.round(c.width*k));d.height=Math.max(1,Math.round(c.height*k));d.getContext('2d').drawImage(c,0,0,d.width,d.height);return d.toDataURL(fmt||'image/png',0.9)};
    el.querySelectorAll('[data-slotx]').forEach(b=>b.onclick=()=>{set(b.dataset.slotx,null,1);drawProps()});
    el.querySelectorAll('[data-slotl]').forEach(sl=>sl.onchange=()=>{const L=findLayer(sl.value);if(!L)return;set(sl.dataset.slotl,fit(L.canvas,1024),1);drawProps()});
    el.querySelectorAll('[data-slotf]').forEach(b=>b.onclick=()=>{fileSlot=b.dataset.slotf;el.querySelector('#mFile').click()});
    el.querySelector('#mFile').onchange=(e)=>{const f=e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>{imgCanvas(r.result).then(c=>{set(fileSlot,fit(c,1024,fileSlot==='map'?'image/jpeg':'image/png'),1);drawProps()})};r.readAsDataURL(f)};
    const rp=el.querySelector('#mRep');if(rp)rp.onchange=()=>set('rep',+rp.value||1,1);
    const ox=el.querySelector('#mOX');if(ox)ox.onchange=()=>set('offX',+ox.value||0,1);const oy=el.querySelector('#mOY');if(oy)oy.onchange=()=>set('offY',+oy.value||0,1);
    const ro=el.querySelector('#mRot');if(ro){ro.oninput=()=>set('rot',+ro.value);ro.onchange=()=>commit('Material')}
    const pj=el.querySelector('#mProj');if(pj)pj.onchange=()=>{for(const s2 of meshes()){info(s2).mat.proj=pj.value;reeval(s2)}commit('Projection')};
    const bt=el.querySelector('#mBT');if(bt)bt.onchange=()=>set('bumpType',bt.value,1);
    const bs=el.querySelector('#mBS');if(bs){bs.oninput=()=>set('bumpS',+bs.value);bs.onchange=()=>commit('Material')}
    return;
  }
  if(st.ext&&st.ext.panel){st.ext.panel(el,o);return}
  if(st.pose){posePanel(el);return}
  // object tab
  const e=new T.Euler().setFromQuaternion(o.quaternion);
  h+=`${fld('Name',`<input id="oN" value="${esc(o.name)}">`)}
  <div class="s3-sec">Transform</div>${fld('Position',vec3('oP',o.position.toArray(),0.1))}${fld('Rotation°',vec3('oR',[e.x,e.y,e.z].map(v=>v*180/Math.PI),5))}${fld('Scale',vec3('oS',o.scale.toArray(),0.1))}`;
  if(R.kind==='mesh'){
    h+=`${fld('Shadows',`<label class="s3ck"><input type="checkbox" id="oCS" ${o.castShadow?'checked':''}> cast</label><label class="s3ck"><input type="checkbox" id="oRS" ${o.receiveShadow?'checked':''}> receive</label>`)}`;
    if(R.prim==='text'){const p=R.params;h+=`<div class="s3-sec">Text</div><textarea id="tT" rows="2">${esc(p.text)}</textarea>${fld('Font',`<select id="tF">${['Inter, Arial, sans-serif','Arial Black, Arial, sans-serif','Georgia, serif','Times New Roman, serif','Courier New, monospace','Impact, sans-serif','Comic Sans MS, cursive','Trebuchet MS, sans-serif','Verdana, sans-serif','Brush Script MT, cursive','Palatino, serif'].map(f=>`<option value="${esc(f)}" ${p.font===f?'selected':''}>${esc(f.split(',')[0])}</option>`).join('')}</select>`)}
      ${fld('Weight',`<select id="tW">${[400,700,800,900].map(v=>`<option ${+p.weight===v?'selected':''}>${v}</option>`).join('')}</select> <label class="s3ck"><input type="checkbox" id="tI" ${+p.italic?'checked':''}> italic</label>`)}${fld('Size',numIn('tS',p.size,0.1))}${fld('Depth',numIn('tD',p.depth,0.05))}${fld('Bevel',numIn('tB',p.bevel,0.01))}`}
    else if(R.prim==='extrude'){const p=R.params;h+=`<div class="s3-sec">Extrusion</div>${fld('Size',numIn('xS',p.size,0.1))}${fld('Depth',numIn('xD',p.depth,0.05))}${fld('Bevel',numIn('xB',p.bevel,0.01))}`}
    else if(R.prim==='lathe'){h+=`<div class="s3-sec">Revolve</div>${fld('Segments',numIn('lS',R.params.seg,4))}`}
    else if(R.prim&&PRIMS[R.prim]){h+=`<div class="s3-sec">${esc(PRIMS[R.prim].label)}</div>`+Object.keys(R.params).map(k=>fld(PNAMES[k]||k,numIn('gp_'+k,R.params[k],['seg','detail','points','steps','turns','p','q','open'].includes(k)?1:0.05))).join('')}
    else h+=`<div class="s3-note">Edited mesh · ${o.geometry.attributes.position.count} points</div>`;
    h+=`<div class="s3-sec">Modeling</div><div class="s3-btns">${R.skin?'<button id="bUnb" title="Stop following the rig">Unbind from rig</button>':'<button id="bRig" title="Add a humanoid skeleton fitted to this mesh and bind it">Auto-rig</button>'}<button id="bEdit" title="Edit points, edges and faces (Tab)">Edit mode</button><button id="bSculpt" title="Sculpt with brushes">Sculpt</button><button id="bSub" title="Smooth it by splitting every face">Subdivide</button><button id="bSmooth" title="Smooth vs. faceted look">${+R.mat.flat?'Smooth shading':'Flat shading'}</button><button id="bFlip">Flip faces</button><button id="bMir" title="Mirrored copy across X">Mirror X</button><button id="bArr" title="Row of copies">Array…</button></div>`;
    const ms=st.sel.filter(x=>info(x).kind==='mesh');
    for(const f of HOOK.panels||[])try{h+=f.html(o)||''}catch(e){console.warn(e)}
    const M3=R.mods3||[];
    h+=`<div class="s3-sec">Modifiers <small>(non-destructive, top runs first)</small></div><select id="mdAdd" style="width:100%"><option value="">+ Add modifier…</option>${Object.keys(MOD3).map(k=>`<option value="${k}">${MOD3[k].name}</option>`).join('')}</select>`;
    M3.forEach((m,i)=>{const D=MOD3[m.type];if(!D)return;const pp=Object.assign(mdef(m.type),m.p||{});
      h+=`<div class="s3-mod${m.on===false?' off':''}"><div class="s3-modt"><input type="checkbox" data-mdon="${i}" ${m.on!==false?'checked':''}><b>${D.name}</b><button class="s3i" data-mdup="${i}" ${i?'':'disabled'} title="Up">${ico('arrow-up')}</button><button class="s3i" data-mddn="${i}" ${i<M3.length-1?'':'disabled'} title="Down">${ico('arrow-down')}</button><button class="s3i" data-mdx="${i}" title="Remove">${ico('trash-2')}</button></div>`;
      for(const k in D.p){const sp=D.p[k];h+=sp[0]==='check'?`<label class="s3ck s3-mc"><input type="checkbox" data-mdp="${i}" data-k="${k}" ${pp[k]?'checked':''}> ${k.toUpperCase()}</label>`:`<label class="s3-f"><span>${sp[0]}</span><input type="range" min="${sp[1]}" max="${sp[2]}" step="${sp[3]}" value="${pp[k]}" data-mdp="${i}" data-k="${k}"><output>${pp[k]}</output></label>`}
      h+='</div>'});
    if(M3.length)h+=`<div class="s3-btns"><button id="mdApply" title="Make the modifiers permanent so you can edit the result">Apply all</button></div>`;
    {const jg=R.jiggle||JIG_DEF(),on=!!(R.jiggle&&+R.jiggle.on);
    h+=`<div class="s3-sec">Jiggle physics</div>${fld('Jiggle',`<label class="s3ck"><input type="checkbox" id="jOn" ${on?'checked':''}> wobble when it moves</label>`)}
      ${on?fld('Held at',`<select id="jAn"><option value="bottom" ${jg.anchor==='bottom'?'selected':''}>Bottom</option><option value="top" ${jg.anchor==='top'?'selected':''}>Top (hanging)</option><option value="center" ${jg.anchor==='center'?'selected':''}>Centre (blob)</option><option value="none" ${jg.anchor==='none'?'selected':''}>Nowhere (floaty)</option></select>`)
        +fld('Bounce',`<input type="range" id="jB" min="0" max="1" step="0.01" value="${jg.bounce}" title="Low: slow and floppy · High: quick and springy">`)
        +fld('Wobble',`<input type="range" id="jW" min="0" max="1" step="0.01" value="${jg.wobble}" title="How long it keeps wobbling before it settles">`)
        +fld('Amount',`<input type="range" id="jA" min="0" max="2" step="0.01" value="${jg.amount}">`)
        +`<div class="s3-btns"><button id="jPoke" title="Give it a nudge to see the jiggle">Poke it</button></div>`:''}`;}
    h+=`<div class="s3-sec">Booleans ${ms.length<2?'<small>(Shift-click a second shape)</small>':''}</div><div class="s3-btns"><button data-bool="union" ${ms.length<2?'disabled':''} title="Join the shapes into one">Union</button><button data-bool="subtract" ${ms.length<2?'disabled':''} title="Cut the second shape out of the first">Subtract</button><button data-bool="intersect" ${ms.length<2?'disabled':''} title="Keep only where they overlap">Intersect</button></div>`;
  }
  if(R.kind==='light'){const Lr=R.light;h+=`<div class="s3-sec">Light</div>${fld('Colour',`<input type="color" id="lC" value="${Lr.color}">`)}${fld('Strength',`<input type="range" id="lI" min="0" max="${Lr.type==='dir'||Lr.type==='hemi'||Lr.type==='ambient'?8:200}" step="0.1" value="${Lr.intensity}">`)}
    ${Lr.type==='spot'?fld('Cone°',`<input type="range" id="lA" min="5" max="85" value="${Lr.angle}">`)+fld('Softness',`<input type="range" id="lP" min="0" max="1" step="0.05" value="${Lr.penumbra}">`):''}
    ${Lr.type==='dir'||Lr.type==='spot'||Lr.type==='point'?fld('Shadows',`<input type="checkbox" id="lS" ${+Lr.shadow?'checked':''}>`)+(window.SupRender3D?fld('Lamp size',`<input type="range" id="lZ" min="0" max="1" step="0.01" value="${Lr.size==null?.15:+Lr.size||0}" title="A large lamp gives soft shadows. Shows in the high-quality render">`):''):''}`}
  if(R.kind==='camera'){const fl=Math.round(R.cam.focal||o.getFocalLength());h+=`<div class="s3-sec">Camera</div>${fld('Focal length',`<input type="range" id="cFL" min="10" max="200" step="1" value="${fl}"><output>${fl}mm</output>`)}
    <div class="s3-btns"><button id="cFrame" title="Move the camera so every visible object fills the shot">Frame all objects</button><button id="cSet" title="Move the camera to match your current view">Match my view</button><button id="cLook" title="Look through this camera">Look through</button></div>
    <div class="s3-sec">Depth of field</div>${fld('Blur background',`<input type="checkbox" id="cDOF" ${R.cam.dof?'checked':''}>`)}
    ${R.cam.dof?fld('Focus distance',`<input type="number" id="cFD" min="0.05" step="0.1" value="${R4(R.cam.focus||5)}" style="width:70px"> <button id="cFS" title="Focus on the selected object">Focus on…</button>`)+fld('Aperture',`<select id="cAP">${[1.4,2,2.8,4,5.6,8,11,16,22].map(f=>`<option value="${f}" ${(+R.cam.fstop||2.8)===f?'selected':''}>f/${f}</option>`).join('')}</select>`)+'<div class="s3-note">Depth of field shows in renders (Place on canvas, PNG, timeline).</div>':''}`}
  if(R.kind==='rig')h+=(HOOK.look?HOOK.look(o):'')+rigPanelHTML(o);
  if(R.kind==='mesh'||R.kind==='group'||R.kind==='rig')h+=`<div class="s3-sec">Physics</div>${fld('Bounce',`<input type="range" id="phB" min="0" max="0.9" step="0.05" value="${st.physB==null?0.45:st.physB}">`)}${fld('Scatter',`<input type="range" id="phS" min="0" max="3" step="0.1" value="${st.physS||0}" title="A random sideways push for each object">`)}<div class="s3-btns"><button id="phGo" title="Let the selected objects fall from where they are, bounce and settle; the motion is saved as keys">Drop with gravity</button></div>`;
  if(R.kind!=='mesh')for(const f of HOOK.panels||[])try{h+=f.html(o)||''}catch(e){console.warn(e)}
  h+=`<div class="s3-sec">Animation</div><div class="s3-note">${(R.keys||[]).length} key${(R.keys||[]).length===1?'':'s'}. Move to a frame, pose it, press Key (K).</div>${HOOK.docks&&HOOK.docks.curves?`<div class="s3-btns"><button id="oCurves" title="Bend how it moves: slow starts, bounces, loops">${ico('spline')} Curves…</button></div>`:''}`;
  el.innerHTML=h;
  // wiring
  const $=(s)=>el.querySelector(s);
  {const cb=$('#oCurves');if(cb)cb.onclick=()=>dockShow('curves')}
  $('#oN').onchange=(ev)=>{o.name=ev.target.value.trim()||o.name;commit('Rename');drawTree()};
  const tr=()=>{o.position.set(+$('#oPx').value,+$('#oPy').value,+$('#oPz').value);o.rotation.set(...['x','y','z'].map(a=>+$('#oR'+a).value*Math.PI/180));o.scale.set(+$('#oSx').value||1e-3,+$('#oSy').value||1e-3,+$('#oSz').value||1e-3);if(st.autoKey)setKey(o,st.frame,true);commit('Transform')};
  el.querySelectorAll('.s3-v3 input').forEach(i=>i.onchange=tr);
  if(R.kind==='mesh'){
    $('#oCS').onchange=(ev)=>{o.castShadow=ev.target.checked;commit('Shadows')};$('#oRS').onchange=(ev)=>{o.receiveShadow=ev.target.checked;commit('Shadows')};
    const regen=(fn)=>{fn();rebuildGeo(o);if(info(o).kind==='mesh'&&R.prim!=='plane'&&R.prim!=='ring')dropToGroundKeepXZ(o);commit('Shape');attachGizmo()};
    if(R.prim==='text'){$('#tT').onchange=(ev)=>regen(()=>R.params.text=ev.target.value||'Text');$('#tF').onchange=(ev)=>regen(()=>R.params.font=ev.target.value);$('#tW').onchange=(ev)=>regen(()=>R.params.weight=+ev.target.value);$('#tI').onchange=(ev)=>regen(()=>R.params.italic=ev.target.checked?1:0);
      $('#tS').onchange=(ev)=>regen(()=>R.params.size=Math.max(0.1,+ev.target.value));$('#tD').onchange=(ev)=>regen(()=>R.params.depth=Math.max(0.01,+ev.target.value));$('#tB').onchange=(ev)=>regen(()=>R.params.bevel=Math.max(0,+ev.target.value))}
    else if(R.prim==='extrude'){$('#xS').onchange=(ev)=>regen(()=>R.params.size=Math.max(0.1,+ev.target.value));$('#xD').onchange=(ev)=>regen(()=>R.params.depth=Math.max(0.01,+ev.target.value));$('#xB').onchange=(ev)=>regen(()=>R.params.bevel=Math.max(0,+ev.target.value))}
    else if(R.prim==='lathe'){$('#lS').onchange=(ev)=>regen(()=>R.params.seg=+ev.target.value)}
    else if(R.prim&&PRIMS[R.prim])for(const k of Object.keys(R.params)){const i=$('#gp_'+k);if(i)i.onchange=()=>regen(()=>R.params[k]=+i.value)}
    {const br=$('#bRig');if(br)br.onclick=()=>autoRig(o);const bu=$('#bUnb');if(bu)bu.onclick=()=>{unbindMesh(o);commit('Unbind');refreshUI()}}
    $('#bEdit').onclick=()=>{enterEdit();syncTop()};$('#bSculpt').onclick=()=>{enterSculpt();syncTop()};$('#bSub').onclick=subdiv;$('#bSmooth').onclick=()=>{R.mat.flat=+R.mat.flat?0:1;applyMat(o);commit('Shading');drawProps()};$('#bFlip').onclick=flipNormals;$('#bMir').onclick=mirrorX;
    $('#bArr').onclick=arrayDialog;
    el.querySelectorAll('[data-bool]').forEach(b=>b.onclick=()=>boolOp(b.dataset.bool));
    const md=$('#mdAdd');if(md)md.onchange=()=>{if(!md.value)return;R.mods3=(R.mods3||[]).concat([{id:'m'+Math.random().toString(36).slice(2,7),type:md.value,on:true,p:mdef(md.value)}]);reeval(o);commit('Add '+MOD3[md.value].name);drawProps()};
    const mv=(i,j)=>{const a=R.mods3;[a[i],a[j]]=[a[j],a[i]];reeval(o);commit('Reorder modifiers');drawProps()};
    el.querySelectorAll('[data-mdup]').forEach(b=>b.onclick=()=>mv(+b.dataset.mdup,+b.dataset.mdup-1));el.querySelectorAll('[data-mddn]').forEach(b=>b.onclick=()=>mv(+b.dataset.mddn,+b.dataset.mddn+1));
    el.querySelectorAll('[data-mdx]').forEach(b=>b.onclick=()=>{R.mods3.splice(+b.dataset.mdx,1);reeval(o);commit('Remove modifier');drawProps()});
    el.querySelectorAll('[data-mdon]').forEach(b=>b.onchange=()=>{R.mods3[+b.dataset.mdon].on=b.checked;reeval(o);commit('Toggle modifier');drawProps()});
    let mq=0;const later=()=>{if(mq)return;mq=requestAnimationFrame(()=>{mq=0;reeval(o);attachGizmo()})};
    el.querySelectorAll('[data-mdp]').forEach(inp=>{const m=R.mods3[+inp.dataset.mdp],k=inp.dataset.k;const val=()=>inp.type==='checkbox'?inp.checked:+inp.value;
      const heavy=m.type==='bevel'||m.type==='subsurf';
      inp[inp.type==='range'&&!heavy?'oninput':'onchange']=()=>{m.p=Object.assign(mdef(m.type),m.p||{},{[k]:val()});const out=inp.parentNode.querySelector('output');if(out)out.textContent=inp.value;later();if(inp.type!=='range'||heavy)commit('Modifier')};
      if(inp.type==='range'){inp.addEventListener('input',()=>{const out=inp.parentNode.querySelector('output');if(out)out.textContent=inp.value});if(!heavy)inp.onchange=()=>commit('Modifier')}});
    {const jset=(k,v,c)=>{R.jiggle=Object.assign(R.jiggle||JIG_DEF(),{[k]:v});if(k==='anchor'||k==='on')jigReset(o);if(c)commit('Jiggle')};
     const jo=$('#jOn');if(jo)jo.onchange=()=>{jset('on',jo.checked?1:0,1);drawProps();if(jo.checked)setTimeout(()=>jigPoke(o),50)};
     const an=$('#jAn');if(an)an.onchange=()=>{jset('anchor',an.value,1);setTimeout(()=>jigPoke(o),50)};
     for(const [id,k] of [['jB','bounce'],['jW','wobble'],['jA','amount']]){const e2=$('#'+id);if(e2){e2.oninput=()=>jset(k,+e2.value);e2.onchange=()=>{commit('Jiggle');jigPoke(o)}}}
     const pk=$('#jPoke');if(pk)pk.onclick=()=>jigPoke(o)}
    const ap=$('#mdApply');if(ap)ap.onclick=()=>{const g=toIndexed(o.geometry);R.mods3=[];if(R.mat)R.mat.proj='uv';setBase(o,g);markEdited(o);commit('Apply modifiers');drawProps();toast('Modifiers applied')};
  }
  if(R.kind==='rig')wireRigPanel(o,el);
  for(const f of HOOK.panels||[])try{f.wire(el,o)}catch(e){console.warn(e)}
  {const pb=$('#phB'),ps=$('#phS'),pg=$('#phGo');if(pb){pb.oninput=()=>{st.physB=+pb.value};ps.oninput=()=>{st.physS=+ps.value};pg.onclick=()=>dropPhysics({bounce:st.physB==null?0.45:st.physB,spread:st.physS||0})}}
  if(R.kind==='light'){const Lr=R.light,up=(k,v,c)=>{Lr[k]=v;lightProps(o);if(c)commit('Light')};
    $('#lC').oninput=(ev)=>up('color',ev.target.value);$('#lC').onchange=()=>commit('Light');$('#lI').oninput=(ev)=>up('intensity',+ev.target.value);$('#lI').onchange=()=>commit('Light');
    if($('#lA')){$('#lA').oninput=(ev)=>up('angle',+ev.target.value);$('#lA').onchange=()=>commit('Light');$('#lP').oninput=(ev)=>up('penumbra',+ev.target.value);$('#lP').onchange=()=>commit('Light')}
    if($('#lZ')){$('#lZ').oninput=(ev)=>up('size',+ev.target.value);$('#lZ').onchange=()=>commit('Light')}if($('#lS'))$('#lS').onchange=(ev)=>up('shadow',ev.target.checked?1:0,1)}
  if(R.kind==='camera'){$('#cFL').oninput=(ev)=>{R.cam.focal=+ev.target.value;o.setFocalLength(R.cam.focal);R.cam.fov=o.fov;ev.target.parentNode.querySelector('output').textContent=R.cam.focal+'mm'};$('#cFL').onchange=()=>commit('Camera');
    $('#cFrame').onclick=()=>{if(frameCamera(o)){st.camAuto=null;commit('Frame camera');drawProps()}else toast('Nothing visible to frame')};
    $('#cSet').onclick=()=>{o.position.copy(st.cam.position);o.quaternion.copy(st.cam.quaternion);commit('Camera');drawProps()};
    $('#cLook').onclick=()=>{q('#s3Look').checked=true;st.lookThrough=true;refreshBg2d()};
    $('#cDOF').onchange=(ev)=>{R.cam.dof=ev.target.checked;if(R.cam.dof&&!R.cam.focus){const t=st.sel.find(x=>x!==o)||userObjects().find(x=>info(x).kind==='mesh');R.cam.focus=t?R4(o.position.distanceTo(new T.Box3().setFromObject(t).getCenter(new T.Vector3()))):5}commit('Camera');drawProps();if(R.cam.dof)loadPost().catch(()=>toast('Depth of field needs an internet connection the first time'))};
    if($('#cFD')){$('#cFD').onchange=(ev)=>{R.cam.focus=Math.max(0.05,+ev.target.value||5);commit('Camera')};$('#cAP').onchange=(ev)=>{R.cam.fstop=+ev.target.value;commit('Camera')};
      $('#cFS').onclick=()=>{supHint('Click the object to focus on');st.pickFocus=o}}}
}
function dropToGroundKeepXZ(o){const x=o.position.x,z=o.position.z;o.position.y=0;dropToGround(o);o.position.x=x;o.position.z=z}
function arrayDialog(){
  const el=q('#s3Props'),box=document.createElement('div');box.className='s3-pop';
  box.innerHTML=`<b>Array</b>${fld('Copies',numIn('aN',5,1))}${fld('Step X',numIn('aX',1.2,0.1))}${fld('Step Y',numIn('aY',0,0.1))}${fld('Step Z',numIn('aZ',0,0.1))}${fld('Turn°',numIn('aR',0,5))}<div class="s3-btns"><button id="aGo">Make copies</button><button id="aNo">Cancel</button></div>`;
  el.prepend(box);box.querySelector('#aNo').onclick=()=>box.remove();
  box.querySelector('#aGo').onclick=()=>{arrayCopies(Math.max(2,Math.min(100,+box.querySelector('#aN').value||2)),+box.querySelector('#aX').value,+box.querySelector('#aY').value,+box.querySelector('#aZ').value,+box.querySelector('#aR').value);box.remove()};
}
function slotHTML(slot,label,M){
  const v=M[slot];return `<div class="s3-sec">${label}</div>${v?`<div class="s3-tex"><img src="${esc(v.startsWith('paint:')&&HOOK.thumb?HOOK.thumb(v):v)}" alt=""><button data-slotx="${slot}">Remove</button></div>`:''}
  <div class="s3-f"><span>From layer</span><select data-slotl="${slot}"><option value="">Choose a layer…</option>${layerOpts()}</select></div>
  <div class="s3-f"><span>From file</span><button data-slotf="${slot}">Choose image…</button></div>`;
}
function layerOpts(){let h='';try{C().eachLeaf(null,L=>{if(L.canvas)h+=`<option value="${L.id}">${esc(L.name)}</option>`})}catch(e){}return h}
function syncProps(){if(!st)return;const o=st.sel[st.sel.length-1];if(!o||(st.tab||'obj')!=='obj')return;const el=q('#s3Props');if(!el.querySelector('#oPx'))return;
  const e=new T.Euler().setFromQuaternion(o.quaternion);const set=(id,v)=>{const i=el.querySelector('#'+id);if(i&&document.activeElement!==i)i.value=R4(v)};
  ['x','y','z'].forEach((a,k)=>{set('oP'+a,o.position.getComponent(k));set('oR'+a,[e.x,e.y,e.z][k]*180/Math.PI);set('oS'+a,o.scale.getComponent(k))})}
function refreshUI(){if(!st)return;wake();drawTree();drawProps();syncTop();syncTime();for(const g of HOOK.ui||[])try{g()}catch(e){console.warn(e)}}

/* ================= keyboard ================= */
function onKey(e){
  if(!st||st.win.style.display==='none'||st.paused)return;for(const g of HOOK.keys||[])if(g(e))return;const t=e.target;// a slider or check box that was just used doesn't take the shortcut keys, only the keys it needs itself
  const soft=t&&t.tagName==='INPUT'&&/^(checkbox|radio|range|color|button)$/.test(t.type)&&!/^(Arrow|Home$|End$|Page|Enter$|Tab$| $)/.test(e.key),typing=t&&!soft&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable);
  if(e.key==='Escape'&&!typing){e.preventDefault();e.stopPropagation();if(st.ctx)closeCtx();else if(st.edit&&st.edit.loop){st.edit.loop=false;if(st.edit.loopOv){st.edit.obj.remove(st.edit.loopOv);st.edit.loopOv=null}syncTop()}else if(st.edit){exitEdit();syncTop()}else if(st.sculpt){exitSculpt();syncTop()}else if(st.ext){if(!(st.ext.esc&&st.ext.esc())){extExit();syncTop()}}else if(st.pose){exitPose();syncTop()}else if(st.sel.length)select([]);else close();return}
  if(typing)return;
  const k=e.key.toLowerCase(),ctrl=e.ctrlKey||e.metaKey;let used=true;
  if(!ctrl&&!e.altKey&&(k==='t'||k==='n')&&st.toggleSide&&!(st.edit||st.sculpt&&k==='n')){e.preventDefault();st.toggleSide(k==='t'?'L':'R');return}
  if(e.key==='Home'){e.preventDefault();e.stopPropagation();frameAll();return}
  if(k===' '&&e.shiftKey&&!ctrl){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();bigView();return}
  if(st.ext&&st.ext.key&&st.ext.key(e,k,ctrl)){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return}
  // sculpt keys
  if(st.sculpt&&!ctrl){const Sc=st.sculpt;
    if(/^[1-7]$/.test(k)){Sc.brush=BRUSHES[+k-1][0];syncTop()}
    else if(e.key==='['||e.key===']'||e.key==='{'||e.key==='}'){const up=e.key===']'||e.key==='}';if(e.shiftKey)Sc.str=Math.max(0.02,Math.min(1,Sc.str+(up?0.05:-0.05)));else{Sc.r*=up?1.15:1/1.15;buildGrid();if(Sc.ring)Sc.ring.scale.setScalar(Sc.r)}syncTop()}
    else if(k==='tab'){exitSculpt();syncTop()}
    else if(k===' '){st.playing=!st.playing;syncTime()}
    else used=false;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();if(used||k.length===1)return}
  // edit-mode keys
  if(st.edit){used=true;
    if(!ctrl&&(k==='1'||k==='2'||k==='3'))setSM(['vert','edge','face'][+k-1]);
    else if(!ctrl&&k==='i')editInset();
    else if(ctrl&&k==='b')editBevel();
    else if(ctrl&&k==='r')startLoopCut();
    else if(!ctrl&&k==='m')editMerge('center');
    else if(!ctrl&&k==='o')toggleProp();
    else used=false;
    if(used){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();return}used=true}
  if(ctrl&&k==='z'&&!e.shiftKey)undo();else if(ctrl&&(k==='y'||(k==='z'&&e.shiftKey)))redo();
  else if(ctrl&&k==='a'&&!st.edit&&!st.sculpt&&!st.pose)selectAll3();
  else if(ctrl&&k==='i'&&!st.edit&&!st.sculpt&&!st.pose){const all=pickable(),cur=new Set(st.sel);select(all.filter(o=>!cur.has(o)),false)}
  else if(ctrl&&k==='g'){e.shiftKey?ungroup():group()}
  else if(ctrl&&k==='d'||(e.shiftKey&&k==='d'))duplicate();
  else if(ctrl)used=false;
  else if(k==='tab'){st.edit?exitEdit():enterEdit();syncTop()}
  else if(k==='g'||k==='w'){st.giz.setMode('translate');syncTop()}else if(k==='r'||k==='e'&&!st.edit){st.giz.setMode('rotate');syncTop()}else if(k==='s'){st.giz.setMode('scale');syncTop()}
  else if(k==='e'&&st.edit)editExtrude();else if(k==='a'&&st.edit)editAll();
  else if(k==='x'||k==='delete'||k==='backspace')del();
  else if(k==='f'||k==='.')focusSel();else if(k==='k')q('#s3Key').click();else if(k===' '){st.playing=!st.playing;st.acc=0;syncTime()}
  else if(k==='h'){for(const o of st.sel)o.visible=!o.visible;commit('Hide');drawTree()}
  else used=false;
  if(used){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()}else if(!ctrl){e.stopPropagation();e.stopImmediatePropagation()}
}

/* ================= open / close ================= */
/* The browser can take the graphics away from the view: a driver that hangs, too many 3D pages at once. three.js goes on by itself when they come
   back; what only lived on the graphics card, the light of the surroundings, is made again. */
function watchView(cv){
  let box=null,t=0;const mine=()=>st&&st.canvas===cv,away=()=>{clearTimeout(t);if(box)box.remove();box=null},
    tell=(msg,go)=>{away();if(!mine())return;box=document.createElement('div');box.id='s3Lost';box.setAttribute('role','status');const p=document.createElement('p');p.textContent=msg;box.appendChild(p);if(go){const b=document.createElement('button');b.className='s3b on';b.textContent='Start the view again';b.onclick=()=>{away();newView().catch(e=>console.warn(e))};box.appendChild(b)}(st.view||st.win).appendChild(box)};
  cv.addEventListener('webglcontextlost',(e)=>{if(!mine())return;e.preventDefault();tell('The 3D view lost its graphics for a moment. Your scene is safe.');t=setTimeout(()=>tell('The 3D view lost its graphics. Your scene is safe.',true),5000)});
  cv.addEventListener('webglcontextrestored',()=>{if(!mine())return;away();st.envKey='';try{applySettings();resize()}catch(e){console.warn(e)}wake()});
}
/* the same scene in a new view */
async function newView(){const e=snapshot(),id=st.layerId,fr=st.frame;await close(true);window.__s3dLast=e;await open();if(!st)return;if(id||st.layerId){await deserialize(unpack(e),true);if(!st)return;st.layerId=id;st.hist=[];st.hi=-1;commit()}if(fr){st.frame=fr;applyFrame(fr);syncTime()}refreshUI()}
async function open(kind,layer){
  if(st){if(st.win.style.display==='none'){st.win.style.display='';resize();refreshUI()}if(kind)runAdd(kind);return}
  toast('Opening 3D Studio…');
  try{await loadThree()}catch(e){console.warn(e);toast('3D needs an internet connection to load (three.js)');return}
  const win=buildWin();
  st={win,canvas:win.querySelector('#s3Canvas'),view:win.querySelector('#s3View'),sel:[],boxes:[],targets:[],hist:[],hi:-1,frame:0,set:DEF_SET(),tab:'obj',prop:{on:false,r:0.6}};
  let V;try{V=setupScene(st.canvas)}catch(e){console.warn(e);win.remove();st=null;if(window.SupKeep)SupKeep.no3d();else toast('This browser gives the page no 3D graphics');return} // (nothing in the window would answer)
  Object.assign(st,V);watchView(st.canvas);applySettings();wireWin();try{unityInit()}catch(e){console.warn(e)}resize();
  window.addEventListener('keydown',onKey,true);window.addEventListener('keydown',wake,true);for(const n of WAKES)st.win.addEventListener(n,wake,{capture:true,passive:true});wake();
  if(!layer){const A=C().getActive();if(A&&A.s3d&&!kind)layer=A}
  if(layer&&layer.s3d){st.layerId=layer.id;await deserialize(JSON.parse(layer.s3d,(k,v)=>k==='__proto__'||k==='constructor'||k==='prototype'?undefined:v))}
  else if(window.__s3dLast&&!kind){await deserialize(unpack(window.__s3dLast),true)}
  else{ // a fresh scene: sun + sky + camera + a starter shape
    const sun=makeLight('dir');sun.position.set(4,7,3);sun.name='Sun';st.root.add(sun);st.targets.push(sun.target);
    const sky=makeLight('hemi');sky.position.set(0,5,0);sky.name='Sky light';info(sky).light.intensity=0.6;lightProps(sky);st.root.add(sky);
    const cam=makeCamera();cam.name='Camera';cam.position.set(4.2,3,6.2);cam.lookAt(0,0.6,0);st.root.add(cam);st.camAuto={p:cam.position.clone(),q:cam.quaternion.clone()};
    const R=newRec('mesh',{prim:kind&&PRIMS[kind]?kind:'cube',params:Object.assign({},PRIMS[kind&&PRIMS[kind]?kind:'cube'].p)});
    if(kind==='import'){} // the picked model goes in instead of a starter shape
    else if(kind!=='text'){const m=makeMesh(primGeo(R.prim),R);m.name=PRIMS[R.prim].label;st.root.add(m);dropToGround(m);st.sel=[m]}
    else addText();
  }
  st.giz.setMode('translate');commit();attachGizmo();refreshUI();focusSel();
  cancelAnimationFrame(raf);raf=requestAnimationFrame(loop);
}
/* Menu › Import model: the file picker has to open right away, while the click still counts as the
   user's (browsers block it once the 3D engine has taken a few seconds to load). The studio opens
   alongside it and the chosen files go straight in. */
function importFromMenu(){
  if(st){q('#s3File').click();return}
  const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.accept=IMPORT_ACCEPT;inp.style.display='none';document.body.appendChild(inp);
  const ready=open('import');
  inp.onchange=async()=>{const fl=[...inp.files];inp.remove();if(!fl.length)return;await ready;if(st)await importFiles(fl)};
  window.addEventListener('focus',()=>setTimeout(()=>{if(!inp.files||!inp.files.length)inp.remove()},1500),{once:true});
  inp.click();
}
function runAdd(kind){if(PRIMS[kind])addPrim(kind);else if(kind==='text')addText();else if(kind==='extrude')addExtrudeLayer();else if(kind==='lathe')addLathe();else if(kind==='import')q('#s3File').click()}
async function close(force){
  if(!st)return;
  if(!force&&st.dirty&&window.supConfirm){const ok=await window.supConfirm('Close 3D Studio without placing it on the canvas? (Your scene is kept until you reload.)');if(!ok||!st)return}
  if(window.SupRender3D&&SupRender3D.w)SupRender3D.close();cancelAnimationFrame(st._roRaf);
  extExit(true);try{if(st.hist.length>1||window.__s3dLast||st.layerId)window.__s3dLast=snapshot()}catch(e){}
  for(const f of HOOK.close||[])try{f()}catch(e){console.warn(e)}
  cancelAnimationFrame(raf);window.removeEventListener('keydown',onKey,true);window.removeEventListener('keydown',wake,true);try{st.ro.disconnect()}catch(e){}
  try{st.giz.dispose();st.orbit.dispose();st.renderer.dispose()}catch(e){}
  try{unityTeardown()}catch(e){}
  st.win.remove();st=null;
}

/* ================= Unity-style Inspector · Project / Console dock · viewport overlays ================= */
const LOG=[];
function logMsg(type,msg){
  msg=String(msg==null?'':msg).replace(/\s+/g,' ').trim().slice(0,400);if(!msg)return;
  LOG.push({type,msg,t:new Date().toTimeString().slice(0,8)});if(LOG.length>600)LOG.splice(0,LOG.length-600);
  if(st&&st.dock&&st.dock.tab==='console'&&st.dock.open)drawConsole();dockBadge();
}
const toastType=(m)=>/couldn|could not|can.?t|cannot|failed|error|not supported|needs|unsupported|nothing to|no (object|mesh|shape|camera|bone|rig)/i.test(m)?'warn':'info';

/* ---------- fold state (remembered per section title) ---------- */
function foldState(){if(!st.fold){try{st.fold=JSON.parse(localStorage.getItem('sup3dFold')||'{}')||{}}catch(e){st.fold={}}}return st.fold}
function saveFold(){try{localStorage.setItem('sup3dFold',JSON.stringify(st.fold||{}))}catch(e){}}

const SEC_ICO={face:'smile',film:'clapperboard','face shapes':'sliders-horizontal',constraints:'link',path:'spline',cloth:'shirt','hair and fur':'brush',particles:'sparkles','wind and gravity':'wind',collisions:'shield','what is held':'pin',combing:'brush','all of it':'component',transform:'move-3d',text:'type',extrusion:'layers-3',revolve:'rotate-cw',modeling:'pen-tool',modifiers:'sliders-horizontal','jiggle physics':'activity',booleans:'combine',light:'sun',camera:'video','depth of field':'scan',physics:'gauge',animation:'diamond',environment:'sun-medium',look:'eye',ground:'grid-3x3',output:'file-image',compositing:'layers',material:'palette','colour texture':'file-image','bump / normal map':'mountain','roughness map':'waves',mapping:'grid-3x3',rig:'bone',armature:'bone',bones:'bone',bone:'bone',pose:'bone','try it out':'play',show:'eye','whole body':'user-round'};
function kindLabel(o){const R=info(o);if(!R)return '';if(R.kind==='mesh')return R.prim&&PRIMS[R.prim]?PRIMS[R.prim].label+' mesh':R.prim==='text'?'3D text':'Mesh';
  if(R.kind==='path')return 'Path';if(R.kind==='empty')return 'Handle';if(R.kind==='fx')return 'Particles';
  if(R.kind==='light')return ({dir:'Directional light',spot:'Spot light',point:'Point light',hemi:'Sky light',ambient:'Ambient light'})[R.light.type]||'Light';
  if(R.kind==='rig'&&o.children.some(c=>c.isMesh&&info(c)))return 'Character';return ({camera:'Camera',group:'Group',rig:'Armature'})[R.kind]||R.kind}
function inspTarget(){const lk=st.inspLock&&byUuid(st.inspLock);if(st.inspLock&&!lk)st.inspLock=null;return lk||st.sel[st.sel.length-1]}

function drawProps(){
  if(!st)return;const el=q('#s3Props'),tab=st.tab||'obj';
  const lk=st.inspLock&&byUuid(st.inspLock);if(st.inspLock&&!lk){st.inspLock=null;syncLockBtn()}
  const swap=lk&&tab!=='scene'&&!(st.sel.length===1&&st.sel[0]===lk);const keep=st.sel;if(swap)st.sel=[lk];
  try{drawPropsBase()}finally{if(swap&&st.sel.length===1&&st.sel[0]===lk)st.sel=keep}
  try{enhanceInspector(el,tab)}catch(e){console.warn('inspector',e)}
}
function syncLockBtn(){const b=st&&st.win.querySelector('#s3ILock');if(!b)return;b.classList.toggle('on',!!st.inspLock);b.innerHTML=ico(st.inspLock?'lock':'lock-open');b.title=st.inspLock?'Inspector locked to “'+(byUuid(st.inspLock)||{}).name+'” — click to unlock':'Lock the Inspector to this object'}

function enhanceInspector(el,tab){
  const o=inspTarget(),fs=foldState();
  // ---- header: icon · active toggle · name · kind ----
  if(tab!=='scene'&&o&&info(o)&&!el.querySelector('.s3-empty')){
    const R=info(o),hd=document.createElement('div');hd.className='s3-ihead';
    const multi=st.sel.length>1&&!st.inspLock;
    hd.innerHTML=`<div class="s3-iico k-${R.kind}">${ico(KIND_ICO[R.kind]||'box')}</div><div class="s3-icol"><div class="s3-irow"><input type="checkbox" class="s3-iact" title="Active — show or hide it in the scene" ${o.visible?'checked':''}><span class="s3-iname"></span><button class="s3i s3-ihm" title="More">${ico('grip-vertical')}</button></div><div class="s3-isub">${esc(kindLabel(o))}${multi?` · <b>${st.sel.length} selected</b>`:''}${st.inspLock?` · ${ico('lock')} locked`:''}</div></div>`;
    const nameIn=el.querySelector('#oN');const slot=hd.querySelector('.s3-iname');
    if(nameIn){const row=nameIn.closest('.s3-f');slot.appendChild(nameIn);nameIn.title='Name';if(row)row.remove()}
    else{const ni=document.createElement('input');ni.value=o.name;ni.onchange=()=>{o.name=ni.value.trim()||o.name;commit('Rename');drawTree()};slot.appendChild(ni)}
    hd.querySelector('.s3-iact').onchange=(e)=>{o.visible=e.target.checked;commit(o.visible?'Show':'Hide');drawTree()};
    hd.querySelector('.s3-ihm').onclick=(e)=>{e.stopPropagation();popMenu(e.currentTarget,[
      ['Focus in view',()=>{const k=st.sel;st.sel=[o];focusSel();st.sel=k}],
      ['Duplicate',()=>{select([o]);duplicate()}],
      [st.inspLock?'Unlock Inspector':'Lock Inspector here',()=>toggleLock(o)],
      ['Copy name',()=>{try{navigator.clipboard.writeText(o.name)}catch(er){}}],
      ['-'],['Delete',()=>{select([o]);const b=q('#s3Del');if(b)b.click()}]])};
    el.prepend(hd);
  }
  // ---- sections → Unity-style component foldouts ----
  const kids=[...el.children];let comp=null,body=null;
  const mk=(title,icoName,first)=>{
    const c=document.createElement('div');c.className='s3-comp';const key=tab+':'+title.toLowerCase();
    if(fs[key])c.classList.add('shut');
    c.innerHTML=`<div class="s3-ch"><i class="s3-car">${ico('chevron-down')}</i><i class="s3-cico">${ico(icoName||'box')}</i><span class="s3-ct"></span><button class="s3i s3-cm" title="Component menu">${ico('grip-vertical')}</button></div><div class="s3-cb"></div>`;
    c.querySelector('.s3-ct').innerHTML=first;
    c.querySelector('.s3-ch').onclick=(e)=>{if(e.target.closest('.s3-cm,input,button'))return;c.classList.toggle('shut');fs[key]=c.classList.contains('shut');saveFold()};
    c.querySelector('.s3-cm').onclick=(e)=>{e.stopPropagation();compMenu(e.currentTarget,title,c)};
    return c};
  if(tab==='mat'&&o&&info(o)&&info(o).kind==='mesh'){ // leading material fields get their own "Material" component
    const lead=[];for(const k of kids){if(k.classList.contains('s3-sec'))break;if(!k.classList.contains('s3-ihead'))lead.push(k)}
    if(lead.length){comp=mk('Material','palette','Material');body=comp.querySelector('.s3-cb');lead[0].before(comp);for(const k of lead)body.appendChild(k)}
  }
  for(const k of kids){
    if(k.classList.contains('s3-ihead')||(comp&&body.contains(k)))continue;
    if(k.classList.contains('s3-sec')){
      const t=(k.childNodes[0]&&k.childNodes[0].nodeType===3?k.childNodes[0].textContent:k.textContent).trim();
      comp=mk(t,SEC_ICO[t.toLowerCase()]||'box',k.innerHTML);body=comp.querySelector('.s3-cb');k.replaceWith(comp);continue}
    if(comp&&k.tagName!=='INPUT')body.appendChild(k);
  }
  // ---- Unity-style X / Y / Z fields: drag the letter to scrub ----
  el.querySelectorAll('.s3-v3 input').forEach(inp=>{
    if(inp.parentNode.classList.contains('s3-ax'))return;const a=(inp.id.slice(-1)||'').toLowerCase();if(!'xyz'.includes(a))return;
    const w=document.createElement('span');w.className='s3-ax';const b=document.createElement('b');b.className='ax-'+a;b.textContent=a.toUpperCase();b.title='Drag to change';
    inp.before(w);w.appendChild(b);w.appendChild(inp);
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);const x0=e.clientX,v0=+inp.value||0,st0=+inp.step||0.1;let moved=false;
      const per=inp.id.startsWith('oR')?0.5:inp.id.startsWith('oS')?0.01:Math.max(0.005,st0/10);
      const mv=(ev)=>{const d=ev.clientX-x0;if(!moved&&Math.abs(d)<2)return;moved=true;const f=ev.shiftKey?4:ev.altKey?0.25:1;inp.value=R4(v0+d*per*f);liveTransform(inp)};
      const up=()=>{b.removeEventListener('pointermove',mv);b.removeEventListener('pointerup',up);if(moved)inp.dispatchEvent(new Event('change'))};
      b.addEventListener('pointermove',mv);b.addEventListener('pointerup',up)});
  });
  // ---- Add Component ----
  if(tab==='obj'&&o&&info(o)&&!st.pose){
    const box=document.createElement('div');box.className='s3-addc';box.innerHTML=`<button>${ico('plus')} Add Component</button>`;
    box.firstChild.onclick=(e)=>{e.stopPropagation();addComponentMenu(box.firstChild,o)};el.appendChild(box);
  }
}
function liveTransform(inp){const o=inspTarget();if(!o||!/^o[PRS][xyz]$/.test(inp.id))return;const el=q('#s3Props'),g=(id)=>+(el.querySelector('#'+id)||{}).value||0;
  o.position.set(g('oPx'),g('oPy'),g('oPz'));o.rotation.set(g('oRx')*Math.PI/180,g('oRy')*Math.PI/180,g('oRz')*Math.PI/180);o.scale.set(g('oSx')||1e-3,g('oSy')||1e-3,g('oSz')||1e-3)}
function toggleLock(o){o=o||st.sel[st.sel.length-1];if(st.inspLock){st.inspLock=null}else{if(!o)return toast('Select an object to lock the Inspector to');st.inspLock=o.uuid}syncLockBtn();drawProps()}
let clipXf=null;
function compMenu(btn,title,c){
  const t=title.toLowerCase(),o=inspTarget(),items=[];
  if(t==='transform'&&o){
    items.push(['Reset',()=>{o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);if(info(o).kind==='mesh')dropToGround(o);commit('Reset transform');attachGizmo();drawProps()}],
      ['Reset position',()=>{o.position.set(0,0,0);if(info(o).kind==='mesh')dropToGround(o);commit('Reset position');drawProps()}],
      ['Reset rotation',()=>{o.rotation.set(0,0,0);commit('Reset rotation');drawProps()}],
      ['Reset scale',()=>{o.scale.set(1,1,1);commit('Reset scale');drawProps()}],['-'],
      ['Copy component',()=>{clipXf={p:o.position.toArray(),q:o.quaternion.toArray(),s:o.scale.toArray()};logMsg('info','Copied transform of '+o.name)}],
      ['Paste component values',()=>{if(!clipXf)return toast('Copy a transform first');for(const x of (st.inspLock?[o]:st.sel)){x.position.fromArray(clipXf.p);x.quaternion.fromArray(clipXf.q);x.scale.fromArray(clipXf.s)}commit('Paste transform');attachGizmo();drawProps()},!clipXf]);
  }
  if(t==='modifiers'&&o&&info(o).mods3&&info(o).mods3.length)items.push(['Remove all modifiers',()=>{info(o).mods3=[];reeval(o);commit('Remove modifiers');drawProps()}],['-']);
  if(t==='jiggle physics'&&o&&info(o).jiggle&&+info(o).jiggle.on)items.push(['Remove component',()=>{info(o).jiggle.on=0;jigReset(o);commit('Remove jiggle');drawProps()}],['-']);
  items.push(['Collapse all',()=>setAllFold(true)],['Expand all',()=>setAllFold(false)]);
  popMenu(btn,items);
}
function setAllFold(shut){const fs=foldState(),tab=st.tab||'obj';q('#s3Props').querySelectorAll('.s3-comp').forEach(c=>{c.classList.toggle('shut',shut);fs[tab+':'+c.querySelector('.s3-ct').textContent.trim().toLowerCase()]=shut});saveFold()}
function addComponentMenu(btn,o){
  const R=info(o),el=q('#s3Props'),list=[];
  const click=(sel)=>()=>{const b=el.querySelector(sel);if(b)b.click()};
  if(R.kind==='mesh'){
    for(const k of Object.keys(MOD3))list.push(['Modifier',MOD3[k].name,()=>{const s=el.querySelector('#mdAdd');if(s){s.value=k;s.dispatchEvent(new Event('change'))}}]);
    list.push(['Physics','Jiggle physics',()=>{const j=el.querySelector('#jOn');if(j&&!j.checked){j.checked=true;j.dispatchEvent(new Event('change'))}else toast('Jiggle physics is already on')}]);
    for(const f of HOOK.comps||[])for(const c of f(o)||[])list.push(c);
    if(el.querySelector('#bRig'))list.push(['Rigging','Auto-rig (humanoid skeleton)',click('#bRig')]);
    list.push(['Rendering','Material',()=>{const b=st.win.querySelector('[data-pt="mat"]');if(b)b.click()}]);
  }
  if(R.kind==='mesh'||R.kind==='group'||R.kind==='rig')list.push(['Physics','Drop with physics',click('#phGo')]);
  list.push(['Animation','Keyframe at this frame',()=>{const b=q('#s3Key');if(b)b.click()}]);
  if(!sceneCam())list.push(['Rendering','Scene camera',()=>addCamera()]);
  // searchable popup
  closePops();const pop=document.createElement('div');pop.className='s3-acpop';
  pop.innerHTML=`<div class="s3-acs">${ico('search')}<input placeholder="Search components"></div><div class="s3-acl"></div>`;
  const L=pop.querySelector('.s3-acl'),inp=pop.querySelector('input');
  const paint=()=>{const f=inp.value.trim().toLowerCase();let h='',last='';list.forEach((it,i)=>{if(f&&!(it[1]+' '+it[0]).toLowerCase().includes(f))return;if(it[0]!==last){h+=`<div class="s3-acg">${esc(it[0])}</div>`;last=it[0]}h+=`<button data-i="${i}">${esc(it[1])}</button>`});L.innerHTML=h||'<div class="s3-acg">No match</div>';
    L.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{pop.remove();list[+b.dataset.i][2]()})};
  inp.oninput=paint;inp.onkeydown=(e)=>{if(e.key==='Enter'){const b=L.querySelector('[data-i]');if(b)b.click()}if(e.key==='Escape'){e.stopPropagation();pop.remove()}};paint();
  st.win.appendChild(pop);const r=btn.getBoundingClientRect(),pw=Math.min(280,r.width);pop.style.width=Math.max(240,pw)+'px';
  pop.style.left=Math.max(6,Math.min(innerWidth-pop.offsetWidth-6,r.left+r.width/2-pop.offsetWidth/2))+'px';
  const top=r.top-pop.offsetHeight-4;pop.style.top=(top>6?top:r.bottom+4)+'px';setTimeout(()=>inp.focus(),0);
}
function closePops(){if(st)st.win.querySelectorAll('.s3-acpop,.s3-pmenu').forEach(p=>p.remove())}
function popMenu(btn,items){
  closePops();const m=document.createElement('div');m.className='s3-pmenu';
  m.innerHTML=items.map((it,i)=>it[0]==='-'?'<hr>':`<button data-i="${i}" ${it[2]?'disabled':''}>${esc(it[0])}</button>`).join('');
  m.querySelectorAll('[data-i]').forEach(b=>b.onclick=(e)=>{e.stopPropagation();m.remove();items[+b.dataset.i][1]()});
  st.win.appendChild(m);const r=btn.getBoundingClientRect();
  m.style.left=Math.max(6,Math.min(innerWidth-m.offsetWidth-6,r.right-m.offsetWidth))+'px';const t=r.bottom+3;m.style.top=(t+m.offsetHeight>innerHeight-6?Math.max(6,r.top-m.offsetHeight-3):t)+'px';
}

/* ---------- Project / Console dock ---------- */
function dockLayout(){let d=null;try{d=JSON.parse(localStorage.getItem('sup3dDock')||'null')}catch(e){}return Object.assign({open:true,h:innerHeight<850?186:214,tab:'project',folder:'c:Characters',size:76},d&&d.v===2?d:d?{open:d.open,tab:d.tab}:{},{v:2})}
function saveDock(){try{const d=st.dock;localStorage.setItem('sup3dDock',JSON.stringify({v:2,open:d.open,h:d.h,hx:d.hx,tab:d.tab,folder:d.folder,size:d.size}))}catch(e){}}
const FOLDERS=[
  {id:'places',label:'Ready-made scenes',ico:'image',head:1},{id:'*places'},
  {id:'models',label:'Ready-made models',ico:'library',head:1},{id:'*models'},
  {id:'library',label:'Saved by me',ico:'package',sub:1},
  {id:'basics',label:'Basics',ico:'shapes',head:1},
  {id:'shapes',label:'Shapes',ico:'box',sub:1},{id:'lights',label:'Lights',ico:'lamp',sub:1},{id:'rigs',label:'Bones and camera',ico:'bone',sub:1},{id:'scene',label:'In this scene',ico:'list',sub:1},
  {id:'mats',label:'Materials',ico:'palette',head:1},{id:'*mats'}];
const matGroup=(k)=>MAT_PRESETS[k].group||'Plain',matGroups=()=>[...new Set(Object.keys(MAT_PRESETS).map(matGroup))].sort((a,b)=>(a==='Plain')-(b==='Plain')),MAT_ICO={Wood:'trees','Stone and brick':'brick-wall',Ground:'mountain','Cloth and leather':'shirt',Metal:'wrench','Paper and more':'shapes',Plain:'palette'};
const folders=()=>FOLDERS.flatMap(f=>f.id==='*models'?(HOOK.assets?HOOK.assets.folders():[]):f.id==='*places'?(HOOK.places?HOOK.places.groups().map(([g,i])=>({id:'p:'+g,label:g,ico:i,sub:1})):[]):f.id==='*mats'?matGroups().map(g=>({id:'m:'+g,label:g,ico:MAT_ICO[g]||'palette',sub:1})):[f]);
const FOOT0='Drag it into the picture, double-click it, or press +';
const PRIM_ICO={cube:'box',sphere:'circle',cylinder:'cylinder',cone:'cone',torus:'torus',plane:'square',ring:'circle-dot',capsule:'cylinder'};
async function assetsFor(folder){
  const out=[];if(folder==='c:Characters'&&HOOK.people)return [...await HOOK.people(),...await HOOK.assets.get(folder)];if(folder.startsWith('c:')&&HOOK.assets)return HOOK.assets.get(folder);
  if(folder==='places'||folder.startsWith('p:'))return HOOK.places?HOOK.places.items(folder.slice(2)==='aces'?'':folder.slice(2)):[];
  if(folder==='shapes'){for(const k of Object.keys(PRIMS))out.push({kind:'shape',id:k,name:PRIMS[k].label,ico:PRIM_ICO[k]||'cuboid',th:'shape:/'+k});
    out.push({kind:'shape',id:'text',name:'3D Text',ico:'type'},{kind:'shape',id:'lathe',name:'Revolve',ico:'rotate-cw'},{kind:'shape',id:'extrude',name:'Extrude layer',ico:'layers-3'},{kind:'shape',id:'import',name:'Import file…',ico:'upload'})}
  else if(folder==='materials'||folder.startsWith('m:')){for(const k of Object.keys(MAT_PRESETS))if(folder==='materials'||matGroup(k)===folder.slice(2))out.push({kind:'mat',id:k,name:MAT_PRESETS[k].name||k.replace('_',' '),m:MAT_PRESETS[k],th:'mat:/'+k})}
  else if(folder==='lights'){for(const [k,n,i] of [['dir','Sun','sun'],['point','Point light','circle-dot'],['spot','Spot light','cone'],['hemi','Sky light','sun-medium'],['ambient','Ambient light','sparkles']])out.push({kind:'light',id:k,name:n,ico:i})}
  else if(folder==='rigs'){out.push({kind:'add',id:'character',name:'Character',ico:'user-round'},{kind:'add',id:'armature',name:'Armature',ico:'bone'},{kind:'add',id:'camera',name:'Camera',ico:'video'})}
  else if(folder==='scene'){for(const o of userObjects()){if(!onTop(o)||info(o).scn)continue;const R=info(o);out.push({kind:'obj',id:o.uuid,name:o.name,ico:KIND_ICO[R.kind]||'box',on:st.sel.includes(o)})}}
  else if(folder==='library'){try{if(window.SupLib)for(const m of (await window.SupLib.list()).filter(x=>x.kind==='3d'))out.push({kind:'lib',id:m.id,name:m.name,thumb:m.thumb,data:m.data})}catch(e){}}
  return out;
}
function matSwatch(m){const c=m.color||'#ccc',e=m.emis&&m.emis!=='#000000'?m.emis:null,met=+m.metal||0,gl=+m.glass||0;
  return `radial-gradient(circle at 34% 30%, ${met>0.5?'#fff':'rgba(255,255,255,.75)'} 0, ${c} ${met>0.5?'28%':'38%'}, ${e||c} 62%, ${met>0.5?'#111':'rgba(0,0,0,.65)'} 100%)${gl?';opacity:.75':''}`}
function dockInit(){
  const w=st.win,main=w.querySelector('.s3-main'),bot=w.querySelector('.s3-bot');
  st.dock=Object.assign(dockLayout(),{sel:null});
  const d=document.createElement('div');d.className='s3-dock';d.id='s3Dock';
  d.innerHTML=`<div class="s3-drz" title="Drag to resize"></div>
  <div class="s3-dtabs"><button data-dt="project">${ico('library')} Library</button><button data-dt="console">${ico('message-square')} Console<i class="s3-dbadge"></i></button>${Object.entries(HOOK.docks||{}).map(([k,v])=>`<button data-dt="${k}">${ico(v.icon)} ${esc(v.label)}</button>`).join('')}
   <span class="s3-dsp"></span><span class="s3-dtools"></span><button class="s3i" id="s3DFold" title="Show / hide this panel">${ico('chevron-down')}</button></div>
  <div class="s3-dbody"></div>`;
  main.after(d);
  d.querySelectorAll('[data-dt]').forEach(b=>b.onclick=()=>{st.dock.tab=b.dataset.dt;if(!st.dock.open)st.dock.open=true;dockApply();saveDock()});
  d.querySelector('#s3DFold').onclick=()=>{st.dock.open=!st.dock.open;dockApply();saveDock()};
  d.querySelector('.s3-drz').addEventListener('pointerdown',e=>{const h=e.currentTarget;h.setPointerCapture(e.pointerId);const y0=e.clientY,h0=dockH();if(!st.dock.open){st.dock.open=true}
    const mv=(ev)=>{const v=Math.max(110,Math.min(innerHeight*0.6,h0+(y0-ev.clientY)));if(dockOwn())st.dock.hx=v;else st.dock.h=v;dockApply(true)};
    const up=()=>{h.removeEventListener('pointermove',mv);h.removeEventListener('pointerup',up);saveDock();dockApply()};h.addEventListener('pointermove',mv);h.addEventListener('pointerup',up)});
  // Inspector title bar (Unity: "Inspector" tab with lock + menu)
  const R=w.querySelector('#s3R'),tabs=R&&R.querySelector('.s3-tabs');
  if(tabs){const t=document.createElement('div');t.className='s3-ititle';t.innerHTML=`<span>${ico('info')} Inspector</span><span><button class="s3i" id="s3ILock"></button><button class="s3i" id="s3IMenu" title="Inspector menu">${ico('grip-vertical')}</button></span>`;tabs.before(t);
    t.querySelector('#s3ILock').onclick=()=>toggleLock();
    t.querySelector('#s3IMenu').onclick=(e)=>{e.stopPropagation();popMenu(e.currentTarget,[['Collapse all components',()=>setAllFold(true)],['Expand all components',()=>setAllFold(false)],['-'],[st.inspLock?'Unlock':'Lock to selection',()=>toggleLock()],['Show Project panel',()=>{st.dock.open=true;st.dock.tab='project';dockApply();saveDock()}],['Show Console',()=>{st.dock.open=true;st.dock.tab='console';dockApply();saveDock()}]])};
    syncLockBtn()}
  // while locked, edits in the Inspector act on the locked object
  const P=q('#s3Props');let held=null;
  const on=()=>{const lk=st.inspLock&&byUuid(st.inspLock);if(lk&&!(st.sel.length===1&&st.sel[0]===lk)){held=st.sel;st.sel=[lk]}};
  const off=()=>{if(held){const lk=st.inspLock&&byUuid(st.inspLock);if(st.sel.length===1&&st.sel[0]===lk)st.sel=held;held=null}};
  for(const ty of ['click','change','input']){P.addEventListener(ty,on,true);P.addEventListener(ty,off,false)}
  w.addEventListener('click',(e)=>{if(!e.target.closest('.s3-acpop,.s3-pmenu'))closePops()});
  // drops from the Project panel into the viewport
  st.view.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('text/x-s3asset')){e.preventDefault();e.dataTransfer.dropEffect='copy'}});
  st.view.addEventListener('drop',e=>{const raw=e.dataTransfer.getData('text/x-s3asset');if(!raw)return;e.preventDefault();e.stopPropagation();try{dropAsset(JSON.parse(raw),e)}catch(er){logMsg('error','Drop failed: '+er.message)}});
  dockApply();
}
/* panels such as the curves want more height than the asset list, and keep their own */
const dockOwn=()=>(HOOK.docks||{})[st.dock.tab],dockH=()=>{const o=dockOwn();return o?Math.min(innerHeight*.6,st.dock.hx||o.h||st.dock.h):st.dock.h};
function dockShow(tab){if(!st)return;if(st.big)bigView(false);st.dock.open=true;st.dock.tab=tab;dockApply();saveDock()}
function dockApply(sizingOnly){
  const d=st.win.querySelector('#s3Dock');if(!d)return;const D=st.dock;
  d.classList.toggle('shut',!D.open);d.style.height=D.open?dockH()+'px':'';
  d.querySelectorAll('[data-dt]').forEach(b=>b.classList.toggle('on',b.dataset.dt===D.tab&&D.open));
  d.querySelector('#s3DFold').innerHTML=ico(D.open?'chevron-down':'arrow-up');
  if(!sizingOnly){if(D.open){const o=dockOwn(),b=d.querySelector('.s3-dbody');b.className='s3-dbody';if(o)o.draw(b,d.querySelector('.s3-dtools'));else if(D.tab==='console')drawConsole();else drawProject()}else{d.querySelector('.s3-dbody').innerHTML='';d.querySelector('.s3-dtools').innerHTML=''}}
  try{resize()}catch(e){}dockBadge();
}
function dockBadge(){if(!st)return;const b=st.win.querySelector('.s3-dbadge');if(!b)return;const w=LOG.filter(x=>x.type==='warn').length,er=LOG.filter(x=>x.type==='error').length;b.textContent=er?er:w?w:'';b.className='s3-dbadge'+(er?' err':w?' warn':'')}
async function drawProject(){
  const d=st.win.querySelector('#s3Dock'),D=st.dock,body=d.querySelector('.s3-dbody'),tools=d.querySelector('.s3-dtools');
  tools.innerHTML=`<label class="s3-dsearch">${ico('search')}<input id="s3PSearch" placeholder="Search everything" value="${esc(D.q||'')}"></label><input type="range" id="s3PSize" min="44" max="110" value="${D.size}" title="Icon size">`;
  const FL=folders(),fol=FL.find(f=>f.id===D.folder&&!f.head)||FL.find(f=>f.id==='shapes'),real=fol.id;
  body.innerHTML=`<div class="s3-ptree">${FL.map(f=>`<div class="s3-pf${f.head?' pf-head':''}${f.sub?' pf-sub':''}${f.fav?' pf-fav':''}${f.id===D.folder?' on':''}" data-f="${f.id}">${f.head?`<i class="s3-car">${ico('chevron-down')}</i>`:''}${ico(f.ico)}<span>${esc(f.label)}</span></div>`).join('')}</div>
   <div class="s3-pmain"><div class="s3-pcrumb">${esc(fol.label)}</div><div class="s3-pgrid" style="--ts:${D.size}px"><div class="s3-pload">Loading…</div></div><div class="s3-pfoot" id="s3PFoot">${ico('info')} ${FOOT0}</div></div>`;
  body.querySelectorAll('[data-f]').forEach(r=>r.onclick=()=>{const f=FL.find(x=>x.id===r.dataset.f);if(f.head)return;D.folder=f.id;D.q='';saveDock();drawProject()});
  {const tr=body.querySelector('.s3-ptree'),a=tr&&tr.querySelector('.s3-pf.on');if(tr){tr.scrollTop=st.dock.scr||0;tr.onscroll=()=>{if(st)st.dock.scr=tr.scrollTop};if(a){const r=a.getBoundingClientRect(),q=tr.getBoundingClientRect();if(r.top<q.top||r.bottom>q.bottom)tr.scrollTop+=r.top-q.top-q.height/2+r.height}}}
  const sz=tools.querySelector('#s3PSize');sz.oninput=()=>{D.size=+sz.value;const g=body.querySelector('.s3-pgrid');if(g)g.style.setProperty('--ts',D.size+'px')};sz.onchange=saveDock;
  const se=tools.querySelector('#s3PSearch');se.oninput=()=>{D.q=se.value;paintGrid()};se.onkeydown=(e)=>e.stopPropagation();
  let all=null;
  const paintGrid=async()=>{
    const tok=st.dock.tok=(st.dock.tok||0)+1;
    const g=body.querySelector('.s3-pgrid');if(!g)return;const f=(D.q||'').trim().toLowerCase();
    let items;if(f){if(!all){all=[];for(const id of ['places','shapes','materials','lights','rigs','library'])all.push(...(await assetsFor(id)).map(x=>Object.assign(x,{folder:id})))}items=all.filter(x=>x.name.toLowerCase().includes(f));if(HOOK.people)items=items.concat((await HOOK.people()).filter(x=>x.name.toLowerCase().includes(f)));if(HOOK.assets)try{items=items.concat(await HOOK.assets.search(f))}catch(e){console.warn(e.message||e)}}
    else try{items=(await assetsFor(real)).map(x=>Object.assign(x,{folder:real}))}catch(e){if(g.isConnected)g.innerHTML=`<div class="s3-pload">${esc(e.message||'This part of the library didn’t load.')}</div>`;return}
    if(!st||!g.isConnected||st.dock.tok!==tok)return;st.dock.items=items;g.classList.toggle('wide',items.length>0&&items.every(a=>a.wide));
    g.innerHTML=items.length?items.map((a,i)=>`<div class="s3-pa${a.on?' on':''}${a.wide?' wide':''}" data-a="${i}" draggable="true" title="${esc(a.name)}"><div class="s3-pi"${a.th&&HOOK.assets?` data-th="${esc(a.th)}"`:''}>${a.th&&HOOK.assets?'':a.kind==='mat'?`<i class="s3-sw" style="background:${matSwatch(a.m)}"></i>`:a.thumb?`<img src="${esc(a.thumb)}" alt="">`:ico(a.ico||'box')}</div><span>${esc(a.name)}</span>${a.kind==='obj'?'':`<button class="s3-padd" data-put="${i}" title="${a.kind==='mat'?'Put it on what is selected':a.kind==='place'?'Build it around your scene':'Add to the scene'}">${ico(a.kind==='mat'?'paint-bucket':'plus')}</button>`}</div>`).join('')
      :`<div class="s3-pload">${f?'Nothing called “'+esc(f)+'”':real==='library'?'Nothing saved yet. Select something and use the package button above the scene list: it is kept here for every project.':real==='scene'?'The scene is empty.':'Empty'}</div>`;
    if(HOOK.assets)HOOK.assets.paint(g);g.querySelectorAll('[data-put]').forEach(b=>{b.onclick=(e)=>{e.stopPropagation();useAsset(items[+b.dataset.put])};b.ondblclick=(e)=>e.stopPropagation()});
    g.querySelectorAll('[data-a]').forEach(t=>{const a=items[+t.dataset.a];
      t.onclick=()=>{g.querySelectorAll('.s3-pa.sel').forEach(x=>x.classList.remove('sel'));t.classList.add('sel');const ft=body.querySelector('#s3PFoot');if(ft)ft.innerHTML=`${a.kind==='mat'?ico('palette'):ico(a.ico||'box')} <b>${esc(a.name)}</b> · ${esc((FL.find(x=>x.id===a.folder)||{}).label||'')} · ${FOOT0}`;if(a.kind==='obj'){const o=byUuid(a.id);if(o)select([o])}};
      t.ondblclick=()=>useAsset(a);
      t.ondragstart=(e)=>{e.dataTransfer.setData('text/x-s3asset',JSON.stringify({kind:a.kind,id:a.id,name:a.name}));e.dataTransfer.effectAllowed='copy'}});
  };
  paintGrid();
}
async function useAsset(a,at){
  let made=null;if(a.use){try{await a.use(at)}catch(e){console.warn(e);toast(e.message||'That didn’t load')}return}if(a.kind==='ready'&&HOOK.assets){try{await HOOK.assets.use(a,at)}catch(e){console.warn(e);toast(e.message||'That didn’t load')}return}
  if(a.kind==='place'&&HOOK.places)return HOOK.places.use(a);
  if(a.kind==='shape'){if(PRIMS[a.id])made=addPrim(a.id);else if(a.id==='text')addText();else if(a.id==='lathe')addLathe();else if(a.id==='extrude')layerPicker();else if(a.id==='import')return q('#s3File').click()}
  else if(a.kind==='light')addLight(a.id);
  else if(a.kind==='add'){if(a.id==='character')addCharacter();else if(a.id==='camera')addCamera();else{const b=st.win.querySelector('[data-add="armature"]');if(b)b.click()}}
  else if(a.kind==='mat'){const tg=at&&at.target?[at.target]:st.sel.filter(x=>info(x).kind==='mesh');if(!tg.length)return toast('Select a shape (or drop the material onto one)');
    for(const s of tg)wearMat(s,a.id);commit('Material '+a.name);logMsg('info','Applied '+a.name+' to '+tg.map(x=>x.name).join(', '));drawProps();return}
  else if(a.kind==='obj'){const o=byUuid(a.id);if(o){select([o]);focusSel()}return}
  else if(a.kind==='lib'){const items=window.SupLib?(await window.SupLib.list()):[];const m=items.find(x=>x.id===a.id);if(!m)return;const roots=await insertModel(m.data);made=roots&&roots[0];logMsg('info','Inserted “'+m.name+'”')}
  if(at&&at.point){const o=made||st.sel[st.sel.length-1];if(o&&info(o)&&info(o).kind!=='light'){o.position.x=at.point.x;o.position.z=at.point.z;if(info(o).kind==='mesh')dropToGroundKeepXZ(o);commit('Place');attachGizmo();syncProps()}}
}
function dropAsset(a,e){
  const rect=st.canvas.getBoundingClientRect(),m=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
  const rc=new T.Raycaster();rc.setFromCamera(m,st.cam);
  if(a.kind==='mat'){const hit=rc.intersectObjects(st.root.children,true).find(h=>h.object.isMesh&&!isHelper(h.object)&&info(h.object)&&info(h.object).kind==='mesh');
    if(!hit)return toast('Drop the material onto a shape');return useAsset(a,{target:hit.object})}
  const p=new T.Vector3();if(!rc.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),p))p.set(0,0,0);if(a.kind==='ready'){const on=rc.intersectObjects(st.root.children,true).find(h=>h.object.isMesh&&!isHelper(h.object)&&!h.object.userData.helper&&info(h.object)&&info(h.object).kind==='mesh'&&h.face&&h.face.normal.clone().transformDirection(h.object.matrixWorld).y>.7);const hit=rc.intersectObjects(st.root.children,true).find(h=>h.object.isMesh&&!h.object.userData.helper&&info(h.object)),rg=hit&&hit.object.parent&&rigOf(hit.object.parent)?hit.object.parent:null;if(rg&&a.id&&/^gear\//.test(a.id)&&HOOK.moves)return useAsset(a,{on:rg});if(on)p.copy(on.point);else p.clampLength(0,60)}
  const item=(st.dock.items||[]).find(x=>x.kind===a.kind&&x.id===a.id)||a;return useAsset(item,{point:p});
}
function drawConsole(){
  const d=st.win.querySelector('#s3Dock'),D=st.dock,body=d.querySelector('.s3-dbody'),tools=d.querySelector('.s3-dtools');
  if(D.collapse==null)D.collapse=true;D.show=D.show||{info:1,warn:1,error:1};
  const n=(t)=>LOG.filter(x=>x.type===t).length;
  tools.innerHTML=`<button class="s3-cb2" id="s3CClr">Clear</button><button class="s3-cb2${D.collapse?' on':''}" id="s3CCol">Collapse</button><span class="s3-csep"></span>
    <button class="s3-cf${D.show.info?' on':''}" data-cf="info" title="Messages">${ico('info')}${n('info')}</button><button class="s3-cf w${D.show.warn?' on':''}" data-cf="warn" title="Warnings">${ico('triangle-alert')}${n('warn')}</button><button class="s3-cf e${D.show.error?' on':''}" data-cf="error" title="Errors">${ico('circle-x')}${n('error')}</button>`;
  tools.querySelector('#s3CClr').onclick=()=>{LOG.length=0;drawConsole();dockBadge()};
  tools.querySelector('#s3CCol').onclick=()=>{D.collapse=!D.collapse;drawConsole()};
  tools.querySelectorAll('[data-cf]').forEach(b=>b.onclick=()=>{D.show[b.dataset.cf]=D.show[b.dataset.cf]?0:1;drawConsole()});
  let rows=LOG.filter(x=>D.show[x.type]);
  if(D.collapse){const map=new Map();for(const r of rows){const k=r.type+'|'+r.msg;const e=map.get(k);if(e){e.n++;e.t=r.t}else map.set(k,Object.assign({n:1},r))}rows=[...map.values()].sort((a,b)=>a.t<b.t?-1:1)}
  const IC={info:'info',warn:'triangle-alert',error:'circle-x'};
  body.innerHTML=`<div class="s3-clist">${rows.length?rows.slice(-300).map(r=>`<div class="s3-cr ${r.type}">${ico(IC[r.type])}<time>[${r.t}]</time><span>${esc(r.msg)}</span>${r.n>1?`<b>${r.n}</b>`:''}</div>`).join(''):'<div class="s3-pload">Nothing logged yet — actions, warnings and errors from 3D Studio show up here.</div>'}</div>`;
  const l=body.querySelector('.s3-clist');l.scrollTop=l.scrollHeight;
}
/* capture warnings / errors while the studio is open */
function consoleHook(){
  const ow=console.warn,oe=console.error;
  const fmt=(a)=>a.map(x=>x instanceof Error?x.message:typeof x==='object'?(()=>{try{return JSON.stringify(x).slice(0,200)}catch(e){return String(x)}})():String(x)).join(' ');
  const dull=(a)=>/^[IW]\d{4} \d\d:/.test(String(a[0])); // the chatter of a program that runs in here
  console.warn=function(...a){try{if(!dull(a))logMsg('warn',fmt(a))}catch(e){}return ow.apply(this,a)};
  console.error=function(...a){try{if(!dull(a))logMsg('error',fmt(a))}catch(e){}return oe.apply(this,a)};
  const onErr=(e)=>{if(/ResizeObserver loop/.test(e.message||''))return;logMsg('error',(e.message||'Error')+(e.filename?' ('+String(e.filename).split('/').pop()+':'+e.lineno+')':''))};
  const onRej=(e)=>{const r=e.reason;logMsg('error','Unhandled: '+(r&&r.message||String(r)))};
  window.addEventListener('error',onErr);window.addEventListener('unhandledrejection',onRej);
  st.unhook=()=>{console.warn=ow;console.error=oe;window.removeEventListener('error',onErr);window.removeEventListener('unhandledrejection',onRej)};
}

/* ---------- viewport: shading modes, stats, orientation gizmo ---------- */
const SHADE_MATS={};
function shadeMat(mode,skinned){const k=mode+(skinned?'s':'');if(SHADE_MATS[k])return SHADE_MATS[k];let m;
  if(mode==='solid')m=new T.MeshStandardMaterial({color:0xbfc2c8,roughness:0.75,metalness:0});
  else if(mode==='wire')m=new T.MeshBasicMaterial({color:0x8fb4ff,wireframe:true});
  else if(mode==='normals')m=new T.MeshNormalMaterial();
  else if(mode==='flat')m=new T.MeshBasicMaterial({color:0xffffff});
  else m=new T.MeshStandardMaterial({color:0x9fc4ff,roughness:0.6,transparent:true,opacity:0.32,depthWrite:false,side:T.DoubleSide});
  return SHADE_MATS[k]=m}
/* the colours alone, without light and shadow */
function flatMat(o){const s=o.material,f=o.userData._flat||(o.userData._flat=new T.MeshBasicMaterial({side:T.DoubleSide,toneMapped:false})),k=(s.map?1:0)+(s.vertexColors?2:0)+(s.map&&s.map.isVideoTexture?4:0);f.color.copy(s.color);f.map=s.map;f.transparent=s.transparent;f.opacity=s.opacity;f.alphaTest=s.alphaTest;f.vertexColors=s.vertexColors;if(f.userData.k!==k){f.userData.k=k;f.needsUpdate=true}return f}
function shadeSwap(on){const mode=st.shade;st.root.traverse(o=>{if(!o.isMesh||isHelper(o)||o.userData.helper)return;
  if(on){if(o.userData._sm!==undefined)return;o.userData._sm=o.material;o.material=o.userData.shade?o.userData.shade(mode):mode==='flat'?flatMat(o):shadeMat(mode,o.isSkinnedMesh)}else if(o.userData._sm!==undefined){o.material=o.userData._sm;delete o.userData._sm}})}
function viewportInit(){
  const v=st.view;st.shade=localStorage.getItem('sup3dShade')||'lit';st.stats=localStorage.getItem('sup3dStats')==='1';
  const bar=document.createElement('div');bar.className='s3-shade';
  bar.innerHTML=[['lit','Lit','sun','Full lighting and materials'],['flat','Colors','palette','The colors alone, without light and shadow'],['solid','Solid','circle','Plain grey clay — see the shape clearly'],['wire','Wire','grid-3x3','Wireframe — see every edge'],['xray','X-ray','eye','See-through — find hidden objects'],['normals','Normals','compass','Surface directions as colors']].map(([k,l,i,t])=>`<button data-sh="${k}" title="${t}">${ico(i)}<span>${l}</span></button>`).join('')+`<span class="s3-ssep"></span><button data-stat title="Show scene statistics (objects, polygons, FPS)">${ico('gauge')}<span>Stats</span></button>`+`<span class="s3-ssep"></span><label class="s3-zs" title="Zoom scale — drag to zoom, double-click for 1x">Scale <input type="range" id="s3ZS" min="-1" max="1.3" step="0.005" value="0"><output id="s3ZO">1.0x</output></label>`;
  v.appendChild(bar);
  const stats=document.createElement('div');stats.className='s3-stats';v.appendChild(stats);
  const gz=document.createElement('canvas');gz.className='s3-gizmo';gz.width=gz.height=180;gz.title='Click an axis to look along it';v.appendChild(gz);st.axisCv=gz;
  const sync=()=>{bar.querySelectorAll('[data-sh]').forEach(b=>b.classList.toggle('on',b.dataset.sh===st.shade));bar.querySelector('[data-stat]').classList.toggle('on',st.stats);stats.style.display=st.stats?'':'none'};
  bar.querySelectorAll('[data-sh]').forEach(b=>b.onclick=()=>{st.shade=b.dataset.sh;try{localStorage.setItem('sup3dShade',st.shade)}catch(e){}sync()});
  bar.querySelector('[data-stat]').onclick=()=>{st.stats=!st.stats;try{localStorage.setItem('sup3dStats',st.stats?'1':'0')}catch(e){}sync()};
  sync();
  // ---- zoom: smooth steps for any mouse or trackpad, and a Scale slider (1x = the starting view) ----
  st.orbit.enableZoom=false;st.zoomRef=8.39;
  const zs=bar.querySelector('#s3ZS'),zo=bar.querySelector('#s3ZO');
  zs.oninput=()=>{setZoomScale(Math.pow(10,+zs.value))};zs.ondblclick=()=>{setZoomScale(1);syncZoom(true)};
  zs.addEventListener('pointerdown',()=>{st.zsDrag=true});window.addEventListener('pointerup',()=>{if(st)st.zsDrag=false});
  st.view.addEventListener('wheel',(e)=>{if(e.defaultPrevented||!st||e.target.closest('.s3-shade,.s3-etools,.s3-views,.s3-stats'))return;
    if(st.sculpt&&(e.ctrlKey||e.altKey))return;e.preventDefault();
    let dy=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);
    // pinch on a trackpad arrives as ctrl+wheel with small deltas: make it a bit livelier
    const k=e.ctrlKey?0.01:0.0015*(+st.zoomSpeed||1);let f=Math.exp(-dy*k);f=Math.max(0.7,Math.min(1.43,f));zoomBy(f)},{passive:false});
  // only the live viewport is shaded — renders, exports and Place on canvas stay fully lit
  const r=st.renderer,orig=r.render.bind(r);st.frames=0;
  r.render=function(scene,cam){if(st&&!st.inLoop)wake();/* something else used the canvas: the view comes back at once */if(st&&st.inLoop&&scene===st.scene&&st.shade&&st.shade!=='lit'){shadeSwap(true);try{return orig(scene,cam)}finally{shadeSwap(false)}}return orig(scene,cam)};
  let lastS=performance.now(),fr=0;
  st.statTimer=setInterval(()=>{if(!st)return;const now=performance.now(),fps=Math.round((st.frames-fr)*1000/(now-lastS));fr=st.frames;lastS=now;if(!st.stats)return;
    let objs=0,verts=0,tris=0,lights=0;for(const o of userObjects()){const R=info(o);objs++;if(R.kind==='light')lights++}
    st.root.traverse(o=>{if(!o.isMesh||isHelper(o)||o.userData.helper||!o.geometry||!o.geometry.attributes||!o.geometry.attributes.position)return;const g=o.geometry;verts+=g.attributes.position.count;tris+=Math.round((g.index?g.index.count:g.attributes.position.count)/3)});
    const s0=st.sel[st.sel.length-1];const ri=r.info&&r.info.render;
    stats.innerHTML=`${st.resting?'<b>At rest</b>':`<b>${fps||0}</b> FPS`}<br>Objects <b>${objs}</b> · Lights <b>${lights}</b><br>Vertices <b>${verts.toLocaleString()}</b><br>Triangles <b>${tris.toLocaleString()}</b>${ri?`<br>Draw calls <b>${ri.calls}</b>`:''}${s0?`<br>Selected <b>${esc(s0.name)}</b>`:''}`},500);
  gz.addEventListener('click',e=>{const hit=(st.axisHits||[]).find(h=>Math.hypot(h.x-e.offsetX*(gz.width/gz.clientWidth),h.y-e.offsetY*(gz.height/gz.clientHeight))<20);if(!hit)return;
    const t=st.orbit.target,dist=st.cam.position.distanceTo(t),dir=new T.Vector3(...hit.v);st.cam.position.copy(t).addScaledVector(dir,dist);if(Math.abs(dir.y)>0.99)st.cam.up.set(0,1,0);st.cam.lookAt(t);st.orbit.update()});
}
// f>1 zooms in. Zooming in past the orbit centre carries the centre forward,
// so you can keep flying in instead of getting stuck right on top of it.
function zoomBy(f){const o=st.orbit,c=st.cam,d=c.position.clone().sub(o.target);let L=d.length()/f;const minD=0.25;
  if(L<minD&&f>1){const fwd=d.clone().normalize().negate();o.target.addScaledVector(fwd,minD-L);L=minD}
  L=Math.min(o.maxDistance||1e4,Math.max(0.02,L));c.position.copy(o.target).add(d.setLength(L));o.update();syncZoom()}
function setZoomScale(sc){const o=st.orbit,c=st.cam,d=c.position.clone().sub(o.target);const L=Math.max(0.02,Math.min(o.maxDistance||1e4,st.zoomRef/Math.max(0.01,sc)));c.position.copy(o.target).add(d.setLength(L));o.update();syncZoom(true)}
function syncZoom(force){const zs=st.win.querySelector('#s3ZS'),zo=st.win.querySelector('#s3ZO');if(!zs)return;const sc=st.zoomRef/Math.max(1e-4,st.cam.position.distanceTo(st.orbit.target));
  if(force||!st.zsDrag)zs.value=Math.max(-1,Math.min(1.3,Math.log10(sc)));zo.textContent=(sc<1?sc.toFixed(2):sc<10?sc.toFixed(1):Math.round(sc))+'x'}
function drawAxis(){if(st){st._zf=(st._zf||0)+1;if(st._zf%6===0)syncZoom()}const cv=st.axisCv;if(!cv||!cv.isConnected)return;const g=cv.getContext('2d'),W=cv.width,c=W/2,R=W*0.34;g.clearRect(0,0,W,W);
  const q2=st.cam.quaternion.clone().invert(),ax=[['X','#ff5c5c',[1,0,0]],['Y','#7ddf5b',[0,1,0]],['Z','#5c9dff',[0,0,1]],['-X','#ff5c5c',[-1,0,0]],['-Y','#7ddf5b',[0,-1,0]],['-Z','#5c9dff',[0,0,-1]]];
  const pts=ax.map(([n,col,v])=>{const p=new T.Vector3(...v).applyQuaternion(q2);return {n,col,v,x:c+p.x*R,y:c-p.y*R,z:p.z}}).sort((a,b)=>a.z-b.z);st.axisHits=pts;
  g.fillStyle='rgba(20,21,26,.55)';g.beginPath();g.arc(c,c,W*0.47,0,7);g.fill();
  for(const p of pts){const pos=p.n[0]!=='-';g.globalAlpha=p.z<0?0.55:1;if(pos){g.strokeStyle=p.col;g.lineWidth=5;g.beginPath();g.moveTo(c,c);g.lineTo(p.x,p.y);g.stroke()}
    g.fillStyle=pos?p.col:'rgba(30,32,38,.95)';g.beginPath();g.arc(p.x,p.y,pos?17:12,0,7);g.fill();if(!pos){g.strokeStyle=p.col;g.lineWidth=3;g.stroke()}
    if(pos){g.fillStyle='#111';g.font='bold 18px Inter,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(p.n,p.x,p.y+1)}}
  g.globalAlpha=1}
function unityInit(){viewportInit();dockInit();consoleHook();logMsg('info','3D Studio opened')}
function unityTeardown(){try{st.unhook&&st.unhook()}catch(e){}try{clearInterval(st.statTimer)}catch(e){}}

/* ================= menus ================= */
const css=document.createElement('style');
css.textContent=`#s3dWin{position:fixed;inset:0;z-index:900;display:flex;flex-direction:column;background:var(--bg,#141417);color:var(--txt,#e8e8ee);font:12px Inter,system-ui,sans-serif}
#s3dWin button{font:inherit;color:inherit}
#s3dWin .s3-top,#s3dWin .s3-bot{display:flex;align-items:center;gap:6px;padding:6px 10px;background:var(--chrome,#1b1c20);border-bottom:1px solid var(--edge,#2b2d33);flex:none;flex-wrap:wrap}
#s3dWin .s3-bot{border-top:1px solid var(--edge,#2b2d33);border-bottom:0}
#s3dWin .s3-logo{display:flex;align-items:center;gap:6px;margin-right:8px;font-weight:800;letter-spacing:.3px}
#s3dWin svg{width:15px;height:15px;flex:none}@media(max-width:1420px){#s3dWin .s3-logo span{display:none}#s3dWin .s3-logo{margin-right:2px}#s3dWin .s3-top{gap:4px}#s3dWin .s3-top .s3-sep{margin:0 1px}}@media(max-width:1340px){#s3dWin .s3-top [data-lb='']{font-size:0;gap:0;padding-left:8px;padding-right:8px}}@media(max-width:1190px){#s3dWin .s3-top [data-lb='2']{font-size:0;gap:0;padding-left:8px;padding-right:8px}}
#s3dWin .s3b,#s3dWin .s3-seg button,#s3dWin .s3-btns button,#s3dWin .s3-etools button,#s3dWin .s3-pre button,#s3dWin .s3-tex button,#s3dWin .s3-f button{display:inline-flex;align-items:center;gap:5px;background:var(--btn,#26272d);border:1px solid var(--line2,#34353c);padding:5px 9px;cursor:pointer}
#s3dWin .s3b:hover,#s3dWin .s3-btns button:hover{background:var(--btnH,#2f3037)}
#s3dWin .s3pri{background:var(--acc,#4f7cff);border-color:var(--acc,#4f7cff);color:#fff;font-weight:700}
#s3dWin button:disabled{opacity:.4;cursor:default}
#s3dWin .s3-seg{display:inline-flex}#s3dWin .s3-seg button{border-right-width:0}#s3dWin .s3-seg button:last-child{border-right-width:1px}
#s3dWin .s3-seg button.on{background:var(--acc,#4f7cff);color:#fff;border-color:var(--acc,#4f7cff)}
#s3dWin .s3-sep{width:1px;height:20px;background:var(--line2,#34353c);margin:0 4px}
#s3dWin .s3ck{display:inline-flex;align-items:center;gap:4px;cursor:pointer;white-space:nowrap}
#s3dWin .s3-dd{position:relative}
#s3dWin .s3-menu{display:none;position:absolute;top:100%;left:0;margin-top:4px;min-width:210px;background:var(--menu,#1f2025);border:1px solid var(--line2,#34353c);box-shadow:0 10px 30px rgba(0,0,0,.45);z-index:5;padding:4px;max-height:70vh;overflow:auto}
#s3dWin .s3-menu.right{left:auto;right:0}
#s3dWin .s3-dd.open .s3-menu{display:block}
#s3dWin .s3-menu button{display:block;width:100%;text-align:left;background:transparent;border:0;padding:6px 10px;cursor:pointer}
#s3dWin .s3-menu button:hover{background:var(--acc,#4f7cff);color:#fff}
#s3dWin .s3-menu hr{border:0;border-top:1px solid var(--line2,#34353c);margin:4px 0}
#s3dWin .s3-main{flex:1;display:flex;min-height:0}
#s3dWin .s3-left{width:220px;flex:none;border-right:1px solid var(--edge,#2b2d33);background:var(--panel,#18191d);display:flex;flex-direction:column;min-height:0}
#s3dWin .s3-right{width:290px;flex:none;border-left:1px solid var(--edge,#2b2d33);background:var(--panel,#18191d);display:flex;flex-direction:column;min-height:0}
#s3dWin .s3-h{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;font-weight:700;text-transform:uppercase;font-size:10px;letter-spacing:.6px;color:var(--dim,#9a9aa5)}
#s3dWin .s3-h .s3i{background:transparent!important;border:0!important;box-shadow:none!important;cursor:pointer;padding:3px;opacity:.8;color:var(--txt,#e8e8ee)!important;width:auto;height:auto;min-width:0}#s3dWin .s3-i:hover{opacity:1}
#s3dWin .s3-tree{flex:1;overflow:auto}
#s3dWin .s3-row{display:flex;align-items:center;gap:6px;padding:5px 8px;cursor:pointer;border-left:2px solid transparent}
#s3dWin .s3-row:hover{background:var(--panel2,#202127)}#s3dWin .s3-row.on{background:color-mix(in srgb,var(--acc,#4f7cff) 22%,transparent);border-left-color:var(--acc,#4f7cff)}
#s3dWin .s3-nm{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#s3dWin .s3-row input{flex:1;min-width:0;background:var(--well,#0f0f12);border:1px solid var(--acc);color:inherit;padding:2px 4px}
#s3dWin .s3-eye{background:transparent;border:0;cursor:pointer;opacity:.6;padding:0}#s3dWin .s3-k{opacity:.7;color:#ffb020;display:flex}
#s3dWin .s3-empty{color:var(--dim,#9a9aa5);padding:14px;line-height:1.5}
#s3dWin .s3-view{flex:1;position:relative;min-width:0;background:#0d0e11}
#s3dWin #s3Canvas{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
#s3Lost{position:absolute;inset:0;z-index:11;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center;background:rgba(13,14,17,.86);color:#e8e8ee;font-size:13.5px}#s3Lost p{margin:0;max-width:420px;line-height:1.5}
#s3dWin .s3-quiet{position:absolute;left:10px;bottom:26px;max-width:calc(100% - 330px);color:rgba(255,255,255,.86);pointer-events:none;text-shadow:0 1px 2px #000}
#s3dWin .s3-hint{position:absolute;left:10px;bottom:8px;max-width:calc(100% - 330px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:rgba(255,255,255,.55);pointer-events:none;text-shadow:0 1px 2px #000}
#s3dWin .s3-etools{position:absolute;left:10px;top:46px;z-index:3;display:flex;gap:4px;align-items:center;background:rgba(20,21,26,.85);padding:4px 6px;border:1px solid rgba(255,255,255,.1)}
#s3dWin .s3-etools:empty{display:none}#s3dWin .s3-etools button{white-space:nowrap}#s3dWin .s3-etools span{white-space:nowrap}#s3dWin .s3-etools span{padding:0 6px;color:#ffb020;font-weight:600}
#s3dWin .s3-tabs{display:flex;border-bottom:1px solid var(--edge,#2b2d33)}
#s3dWin .s3-tabs button{flex:1;background:transparent;border:0;padding:9px;cursor:pointer;color:var(--dim,#9a9aa5);font-weight:700;text-transform:uppercase;font-size:10px;letter-spacing:.6px}
#s3dWin .s3-tabs button.on{color:var(--txt,#fff);box-shadow:inset 0 -2px 0 var(--acc,#4f7cff)}
#s3dWin .s3-props{flex:1;overflow:auto;padding:8px 10px 20px}
#s3dWin .s3-sec{margin:14px 0 6px;font-weight:700;text-transform:uppercase;font-size:10px;letter-spacing:.6px;color:var(--dim,#9a9aa5)}
#s3dWin .s3-sec small{text-transform:none;font-weight:400;letter-spacing:0}
#s3dWin .s3-f{display:flex;align-items:center;gap:8px;margin:5px 0}#s3dWin .s3-f>span{width:86px;flex:none;color:var(--dim,#9a9aa5)}
#s3dWin .s3-f input[type=range]{flex:1;min-width:0}
#s3dWin input[type=number],#s3dWin input:not([type]),#s3dWin select,#s3dWin textarea{background:var(--well,#0f0f12);border:1px solid var(--line2,#34353c);color:inherit;padding:4px 6px;font:inherit;min-width:0}
#s3dWin textarea{width:100%;resize:vertical}
#s3dWin .s3-f>input:not([type]),#s3dWin .s3-f>select{flex:1}
#s3dWin .s3-v3{display:flex;gap:3px;flex:1}#s3dWin .s3-v3 input{width:100%}
#s3dWin .s3-btns{display:flex;flex-wrap:wrap;gap:4px}
#s3dWin .s3-note{color:var(--dim,#9a9aa5);margin:6px 0}
#s3dWin .s3-pre{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
#s3dWin .s3-pre button{font-size:11px;padding:4px 5px;justify-content:flex-start}#s3dWin .s3-pre i{width:12px;height:12px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(255,255,255,.25)}
#s3dWin .s3-tex{display:flex;align-items:center;gap:8px}#s3dWin .s3-tex img{width:56px;height:56px;object-fit:cover;border:1px solid var(--line2)}
#s3dWin .s3-pop{border:1px solid var(--acc,#4f7cff);padding:8px;margin-bottom:8px;background:var(--panel2,#202127)}
#s3dWin .s3-fr{display:inline-flex;align-items:center;gap:4px;color:var(--dim,#9a9aa5)}
#s3dWin .s3-track{flex:1;position:relative;min-width:160px;display:flex;align-items:center}
#s3dWin .s3-track input{width:100%}
#s3dWin .s3-keys{position:absolute;left:8px;right:8px;top:-4px;height:8px;pointer-events:none}
#s3dWin .s3-keys i{position:absolute;width:8px;height:8px;background:#ffb020;transform:translateX(-50%) rotate(45deg)}#s3dWin .s3-keys i.on{background:#fff}
#s3dWin input[type=range]::-webkit-slider-runnable-track{background:#4a4c57}
#s3dWin input[type=range]::-moz-range-track{background:#4a4c57}
#s3dWin .s3-views{position:absolute;right:10px;bottom:8px;display:flex;gap:2px;background:rgba(20,21,26,.8);padding:3px;border:1px solid rgba(255,255,255,.08)}
#s3dWin .s3-views button{background:transparent;border:0;padding:4px 8px;cursor:pointer;color:#cfd2da;font-size:11px;display:flex;align-items:center}#s3dWin .s3-views button:hover{background:var(--acc,#4f7cff);color:#fff}
#s3dWin .s3-mod{border:1px solid var(--line2,#34353c);background:var(--panel2,#202127);padding:6px 8px;margin:6px 0}#s3dWin .s3-mod.off{opacity:.55}
#s3dWin .s3-modt{display:flex;align-items:center;gap:6px;margin-bottom:4px}#s3dWin .s3-modt b{flex:1}
#s3dWin .s3-mod .s3-f>span{width:96px}#s3dWin .s3-mod output{width:38px;text-align:right;font-size:11px;color:var(--dim)}#s3dWin .s3-mc{margin-right:10px}
#s3dWin .s3-i,#s3dWin .s3-modt .s3i{background:transparent;border:0;cursor:pointer;color:var(--dim,#999);padding:2px;display:flex}#s3dWin .s3-modt .s3i:disabled{opacity:.25}
#s3dWin .s3-pick{position:absolute;inset:0;background:rgba(0,0,0,.55);z-index:15;display:flex;align-items:center;justify-content:center}
#s3dWin .s3-pickc{background:var(--panel,#18191d);border:1px solid var(--line2,#34353c);width:min(720px,92vw);max-height:80vh;display:flex;flex-direction:column}
#s3dWin .s3-pickg{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;padding:12px;overflow:auto}
#s3dWin .s3-pickg button{display:flex;flex-direction:column;align-items:center;gap:6px;background:var(--well,#0f0f12);border:1px solid var(--line2,#34353c);padding:8px;cursor:pointer}
#s3dWin .s3-pickg button:hover{border-color:var(--acc,#4f7cff)}#s3dWin .s3-pickg img{max-width:100%;height:72px;object-fit:contain;background:repeating-conic-gradient(#2a2a2f 0 25%,#202024 0 50%) 0 0/12px 12px}
#s3dWin .s3-bones{display:flex;flex-direction:column;max-height:260px;overflow:auto;border:1px solid var(--edge,#2b2d33);border-radius:min(var(--rad,0px),6px)}
#s3dWin .s3-bones button{display:flex;align-items:center;gap:6px;text-align:left;background:transparent;border:0;border-radius:0;padding:4px 6px;cursor:pointer;font-size:12px}
#s3dWin .s3-bones button:hover{background:var(--panel2,#202127)}#s3dWin .s3-bones button.on{background:color-mix(in srgb,var(--acc,#4f7cff) 25%,transparent)}
#s3dWin .s3-libc{position:relative;display:flex}#s3dWin .s3-libc>button:first-child{flex:1}#s3dWin .s3-libx{position:absolute!important;top:4px;right:4px;padding:3px!important;opacity:0;background:var(--panel,#18191d)!important}#s3dWin .s3-libc:hover .s3-libx,#s3dWin .s3-libx:focus{opacity:1}
#s3dWin .s3-pickg span{font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:100%}
#s3dWin .s3-etools{flex-wrap:wrap;max-width:calc(100% - 122px);box-sizing:border-box}#s3dWin .s3-view:has(.s3-etools:not(:empty)) .s3-stats{top:auto;bottom:44px}
#s3dWin .s3-etools button.on,#s3dWin .s3-sym button.on,#s3dWin #s3Prop.on{background:var(--acc,#4f7cff);border-color:var(--acc,#4f7cff);color:#fff}
#s3dWin .s3-etools .s3ck{color:#ddd}#s3dWin .s3-etools input[type=number]{background:#0f0f12}
#s3dWin .s3-sym{display:inline-flex}#s3dWin .s3-sym button{min-width:26px;justify-content:center;border-right-width:0}#s3dWin .s3-sym button:last-child{border-right-width:1px}
#s3dWin .s3-ctx{position:fixed;z-index:20;min-width:220px;background:var(--menu,#1f2025);border:1px solid var(--line2,#34353c);box-shadow:0 10px 30px rgba(0,0,0,.5);padding:4px}
#s3dWin .s3-ctx button{display:flex;width:100%;justify-content:space-between;gap:16px;background:transparent;border:0;padding:6px 10px;cursor:pointer;text-align:left}
#s3dWin .s3-ctx button:hover{background:var(--acc,#4f7cff);color:#fff}#s3dWin .s3-ctx kbd{font:11px ui-monospace,monospace;opacity:.6}
#s3dWin .s3-ctx hr{border:0;border-top:1px solid var(--line2,#34353c);margin:4px 0}
@media (max-width:900px){#s3dWin .s3-left:not(.folded){width:150px!important}#s3dWin .s3-right:not(.folded){width:230px!important}}
@media (max-width:760px){#s3dWin .s3-views,#s3dWin .s3-shade{max-width:calc(100% - 12px);overflow-x:auto;overflow-y:hidden;scrollbar-width:none;box-sizing:border-box}#s3dWin .s3-views{right:6px}#s3dWin .s3-shade{left:6px;transform:none}#s3dWin .s3-views>*,#s3dWin .s3-shade>*{flex:none}#s3dWin .s3-dtabs{overflow-x:auto;scrollbar-width:none}#s3dWin .s3-dtabs>*{flex:none}}
#s3dWin .s3-left,#s3dWin .s3-right{position:relative;transition:width .16s ease}
#s3dWin .s3-left.sizing,#s3dWin .s3-right.sizing{transition:none}
#s3dWin .s3-rz{position:absolute;top:0;bottom:0;width:6px;cursor:col-resize;z-index:3}
#s3dWin .s3-left .s3-rz{right:-3px}#s3dWin .s3-right .s3-rz{left:-3px}
#s3dWin .s3-rz:hover,#s3dWin .sizing .s3-rz{background:var(--acc,#4f7cff);opacity:.5}
#s3dWin .s3-rail{display:none}
#s3dWin .folded{width:30px!important}
#s3dWin .folded>*:not(.s3-rail){display:none!important}
#s3dWin .folded .s3-rail{display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;height:100%;padding:10px 0;background:transparent;border:0;color:var(--dim,#9a9aa5);cursor:pointer}
#s3dWin .folded .s3-rail:hover{color:var(--txt,#e8e8ec);background:rgba(255,255,255,.04)}
#s3dWin .folded .s3-rail span{writing-mode:vertical-rl;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
#s3dWin .s3-left .s3-rail svg,#s3dWin .s3flip svg{transform:scaleX(-1)}
#s3dWin .s3-tabs{display:flex;align-items:stretch}#s3dWin .s3-tabs .s3fold{margin-left:auto;flex:none}`;
document.head.appendChild(css);

function boot(){
  try{
    const M=window.SupUI.MENUS,m=M.find(x=>x.label==='3D');if(!m)return;
    m.items.length=0;
    m.items.push({label:'3D Studio…',key:'Alt+3',fn:()=>open()},
      {label:'New shape',sub:Object.keys(PRIMS).map(k=>({label:PRIMS[k].label,fn:()=>open(k)}))},
      {label:'3D text',fn:()=>open('text')},
      {label:'Extrude active layer to 3D',fn:()=>open('extrude')},
      {label:'Revolve vector path',fn:()=>open('lathe')},
      {label:'Import model (.glb, .fbx, .obj, .blend, .zip …)…',fn:()=>importFromMenu()},
      {label:'—'},
      {label:'Edit 3D layer',fn:()=>{const L=C().getActive();if(L&&L.s3d)open(null,L);else toast('Select a 3D layer (one placed from the 3D Studio)')}});
  }catch(e){console.warn(e)}
  window.addEventListener('keydown',(e)=>{if(st)return;const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;if(e.altKey&&!e.ctrlKey&&e.code==='Digit3'){e.preventDefault();open()}});
  // double-click a 3D layer on the canvas to edit it
  document.addEventListener('dblclick',(e)=>{if(st)return;if(!e.target.closest||!e.target.closest('#stageEl,#viewPortEl'))return;const L=C().getActive();if(L&&L.s3d&&(S().tool==='move'))open(null,L)});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,30));else setTimeout(boot,30);
/* for the files that add modes and tools to the studio */
window.Sup3DKit={makeCamera,makeLight,lightProps,DEF_SET,onTop,serialize,PRIMS,primGeo,MAT_PRESETS,buildObjects,insertModel,newRig,addObj,bid,posePanel:()=>drawProps(),enterPose,addNew:(o,name)=>{o.name=uniqueName(name);st.root.add(o);select([o]);commit('Add '+name);return o},uniqueName,dockShow,dockFold:(v)=>{const w=!!st.dock.open;st.dock.open=v;dockApply();return w},syncProps,snapKey,attachGizmo,pickAt,DEF_MAT,beforeShot,placeLayer,renderToTimeline,closeStudio:()=>close(true),applySettings,setEnv,envCanvas,envI,followSun,loadHDRI,looseBounds,rigBuild,rigShowBones,applyShapes,shapeInto,sculptShape,exitSculptMode:()=>exitSculpt(),jigStep,skinWeights,weightView,smoothWeights,pieces,setTab,get st(){return st},get T(){return T},get L$(){return L$},CDN,xload,MODES3,HOOK,SLOTS,DEF_MAT,info,isHelper,userObjects,byUuid,selRoots,getBase,setBase,reeval,applyMat,texFrom,imgCanvas,calcNormals,commit,snapshot,unpack,select,attachGizmo,refreshUI,drawProps,drawTree,syncTop,syncTime,syncProps,
  toast,ico,esc,fld,R4,arr,q,markEdited,toIndexed,soup,remapPoints,posed,jigInit:(o)=>jigInit(o,o.geometry.attributes.position),rebuildGeo,unbindMesh,setAnchor:(u)=>{st.anchor=u},extExit,extEnter,exitEdit,exitSculpt,exitPose,enterEdit,rigOf,rigRT,skinOf,boneById,jigReset,jigOf,rigApplyPose,applyFrame,setKey,popMenu,closePops,download,placeFree,uniqueName,newRec,makeMesh,renderImage,applySettings,outSize,sceneCam,needPost,hint:(t)=>supHint(t),numIn,vec3,findLayer,refreshBg2d,addObj,mirrorName,lerpHex,ease,undo,redo,goStep,visBox,focusSel,drawOverlay,rebuildTopology,close,resize};
window.Sup3D={open,place:()=>st&&placeLayer(),isOpen:()=>!!st,isModel:(f)=>{const x=String(f&&f.name||'').split('.').pop().toLowerCase();return MODEL_EXT.includes(x)||x==='zip'},
  // files dropped on the window: opens the studio when it isn't open yet
  importFiles:async(fl)=>{const l=[...fl];if(!st)await open('import');if(st)await importFiles(l)},
  // open the studio (a new scene if none is open) and drop a saved model into it
  insertModel:async(data)=>{if(!st)await open();await new Promise(r=>setTimeout(r,60));return insertModel(data)},
  _t:()=>({peek:()=>unpack(st.hist[st.hi]),snapshot,unpack,calcNormals,st,T,dropPhysics,weightView,smoothWeights,exportGLB,importFile,importFiles,importRigged,ikStart,ikStop,ikSolve,applyAnim,ANIMS,canAnimate,addCharacter,autoRig,enterPose,exitPose,selectBone,poseFromGizmo,rigOf,rigRT,skinOf,bindMesh,newRig,humanBones,resetPose,jigStep,jigPoke,jigResetAll,saveToLibrary,insertModel,libraryPicker,modelThumb,buildObjects,getBase,reeval,refreshBg2d,bevelGeo,ringFrom,startLoopCut,applyLoopCut,editInset,editBevel,editMerge,editSubdivide,setSM,attachGizmo,onGizDown,onGizChange,onGizUp,enterSculpt,exitSculpt,dab,sculptNormals,sculptMore,addPrim,addText,addLight,addCamera,addExtrudeLayer,addLathe,boolOp,subdiv,enterEdit,exitEdit,editAll,editExtrude,editDelete,select,setKey,applyFrame,renderImage,placeLayer,renderToTimeline,serialize,deserialize,undo,redo,duplicate,group,ungroup,arrayCopies,mirrorX,csg,traceAlpha,commit,userObjects,close})};
})();
