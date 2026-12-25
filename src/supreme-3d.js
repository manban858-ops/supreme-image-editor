/* Supreme 3D studio: real-time primitive/import renderer (three.js).
   Classic script (global scope). Exposes window.Sup3D = {open, place}.
   three.js is loaded lazily from CDN on first open (works offline for nothing
   else here — the modal shows an error toast without network).
   Blender: browsers cannot parse .blend files — import .glb / .gltf / .obj
   (Blender: File > Export > glTF 2.0 (.glb)). Imported materials are replaced
   by the studio material so the light/reflection controls keep working. */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup;
const T=(s)=>{try{return window.SupI18n?window.SupI18n.T(s):s}catch(e){return s}};
let THREE=null,GLTFLoader=null,OBJLoader=null;
async function ensureThree(){
  if(THREE)return true;
  const [t,g,o]=await Promise.all([
    import('https://cdn.jsdelivr.net/npm/three@0.160.0/+esm'),
    import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js/+esm'),
    import('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/OBJLoader.js/+esm'),
  ]);
  THREE=t;GLTFLoader=g.GLTFLoader;OBJLoader=o.OBJLoader;
  return true;
}
/* ---------- environment presets ("what is reflected") ---------- */
const ENVS={
  studio:{label:'Studio',top:'#3a3f46',bot:'#14161a',blobs:[['#ffffff',0.30,0.38,0.20,0.10],['#ffffff',0.66,0.34,0.16,0.08],['#cfe6ff',0.50,0.60,0.10,0.05]]},
  sunset:{label:'Sunset',top:'#2b1b4d',bot:'#0c0a12',blobs:[['#ff9a3c',0.50,0.55,0.10,0.09],['#ff5e62',0.30,0.42,0.22,0.10],['#ffd194',0.70,0.50,0.12,0.06]]},
  night:{label:'Night',top:'#05070f',bot:'#0a1020',blobs:[['#e8f1ff',0.72,0.22,0.06,0.06],['#8fa3c7',0.20,0.30,0.02,0.02],['#8fa3c7',0.40,0.18,0.015,0.015],['#8fa3c7',0.60,0.35,0.015,0.015]]},
  city:{label:'City',top:'#0d1420',bot:'#05070c',blobs:[['#ffd97a',0.25,0.55,0.05,0.03],['#9fd8ff',0.45,0.52,0.05,0.03],['#ffd97a',0.62,0.58,0.04,0.03],['#9fd8ff',0.78,0.50,0.05,0.03],['#ffffff',0.55,0.30,0.03,0.02]]},
  forest:{label:'Forest',top:'#0e2a16',bot:'#060d08',blobs:[['#b8e986',0.35,0.25,0.20,0.08],['#7fbf5f',0.65,0.22,0.18,0.08],['#e6f7c1',0.50,0.18,0.08,0.05]]},
};
function envTexture(name){
  const p=ENVS[name]||ENVS.studio;
  const c=document.createElement('canvas');c.width=512;c.height=256;
  const x=c.getContext('2d');
  const gr=x.createLinearGradient(0,0,0,256);
  gr.addColorStop(0,p.top);gr.addColorStop(0.55,p.top);gr.addColorStop(0.551,p.bot);gr.addColorStop(1,p.bot);
  x.fillStyle=gr;x.fillRect(0,0,512,256);
  for(const [col,fx,fy,rw,rh] of p.blobs){
    x.save();x.globalAlpha=0.95;x.fillStyle=col;
    x.beginPath();x.ellipse(fx*512,fy*256,rw*512,rh*256,0,0,7);x.fill();x.restore();
  }
  const tex=new THREE.CanvasTexture(c);
  tex.mapping=THREE.EquirectangularReflectionMapping;
  tex.colorSpace=THREE.SRGBColorSpace;
  return tex;
}
/* ---------- primitives ---------- */
function primGeo(kind){
  switch(kind){
    case 'cube':return new THREE.BoxGeometry(1.7,1.7,1.7);
    case 'sphere':return new THREE.SphereGeometry(1.05,48,32);
    case 'cylinder':return new THREE.CylinderGeometry(0.8,0.8,1.8,48);
    case 'cone':return new THREE.ConeGeometry(0.95,1.8,48);
    case 'torus':return new THREE.TorusGeometry(0.85,0.34,28,72);
    case 'knot':return new THREE.TorusKnotGeometry(0.68,0.24,160,24);
    case 'plane':return new THREE.PlaneGeometry(2.4,2.4);
    case 'capsule':return new THREE.CapsuleGeometry(0.6,1.2,12,28);
    case 'icosa':return new THREE.IcosahedronGeometry(1.15,0);
    case 'dodeca':return new THREE.DodecahedronGeometry(1.1,0);
    case 'octa':return new THREE.OctahedronGeometry(1.2,0);
    case 'tetra':return new THREE.TetrahedronGeometry(1.3,0);
    default:return new THREE.BoxGeometry(1.7,1.7,1.7);
  }
}
const PRIMS=[['cube','Cube'],['sphere','Sphere'],['cylinder','Cylinder'],['cone','Cone'],['torus','Torus'],['knot','Torus Knot'],['plane','Plane'],['capsule','Capsule'],['icosa','Icosahedron'],['dodeca','Dodecahedron'],['octa','Octahedron'],['tetra','Tetrahedron']];
/* ---------- studio state ---------- */
let R=null; // live renderer bundle, rebuilt per open
function defaults(){return {shape:'cube',rx:-18,ry:32,rz:0,scale:100,spin:false,spinSpeed:1.2,
  color:'#7c5cff',metal:0.35,rough:0.32,
  az:35,el:50,inten:2.2,amb:0.35,tone:'#ffffff',expose:1.0,
  reflect:true,env:'studio',envInt:1.0,fov:40,bgTrans:true,bg:'#191920',bgMode:'transparent',bgFit:'cover',bgIW:0,bgIH:0,imported:null,importName:'',matMode:'studio'}}
function wrap180(a){return ((((a%360)+540)%360)+360)%360-180}
function hexRGB(h){const m=String(h||'#888888').replace('#','');const v=m.length===3?m.split('').map(c=>c+c).join(''):m;const n=parseInt(v,16)||0;return [n>>16&255,n>>8&255,n&255]}
function rgbStr(c){return 'rgb('+Math.max(0,Math.min(255,Math.round(c[0])))+','+Math.max(0,Math.min(255,Math.round(c[1])))+','+Math.max(0,Math.min(255,Math.round(c[2])))+')'}
function mixWhite(c,f){return [c[0]+(255-c[0])*f,c[1]+(255-c[1])*f,c[2]+(255-c[2])*f]}
function updateBulbOv(){
  if(!R)return;
  const ov=document.querySelector('#tdBulbOv');if(!ov)return;
  try{
    const v=R.key.position.clone().normalize().multiplyScalar(3.4);
    const behind=v.z<0;
    v.project(R.cam);
    const cv=document.querySelector('#tdCv');if(!cv)return;
    const r=cv.getBoundingClientRect();
    if(r.width<2)return;
    let sx=(v.x*0.5+0.5)*r.width,sy=(-v.y*0.5+0.5)*r.height;
    sx=Math.max(14,Math.min(r.width-14,sx));sy=Math.max(14,Math.min(r.height-14,sy));
    ov.style.transform='translate('+sx.toFixed(1)+'px,'+sy.toFixed(1)+'px)';
    ov.style.setProperty('--bb',R.st.tone);
    ov.classList.toggle('dim',behind);
  }catch(e){}
}
/* lucide icons (ISC, https://lucide.dev) — inlined subset */
const ICONS={
hand:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
orbit:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.341 6.484A10 10 0 0 1 10.266 21.85"/><path d="M3.659 17.516A10 10 0 0 1 13.74 2.152"/><circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/></svg>',
film:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/></svg>',
import:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m8 11 4 4 4-4"/><path d="M8 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-4"/></svg>',
layers:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z"/><path d="M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12"/><path d="M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"/></svg>',
reset:'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>'};
function buildScene(st){
  const cv=document.querySelector('#tdCv');
  const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
  renderer.setSize(560,420,false);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  const scene=new THREE.Scene();
  const cam=new THREE.PerspectiveCamera(st.fov,560/420,0.1,100);
  cam.position.set(0,0.6,5.2);cam.lookAt(0,0,0);
  const key=new THREE.DirectionalLight(st.tone,st.inten);
  const amb=new THREE.AmbientLight(0xffffff,st.amb);
  scene.add(key);scene.add(amb);
  const mat=new THREE.MeshStandardMaterial({color:st.color,metalness:st.metal,roughness:st.rough,envMapIntensity:st.envInt,side:THREE.DoubleSide});
  let holder=new THREE.Group();
  holder.add(new THREE.Mesh(primGeo(st.shape),mat));
  scene.add(holder);
  /* photo backdrop: a real 3D plane behind the model, so orbit/zoom/FOV all
     behave with true perspective (sized to cover in fitBg, every frame). */
  const bgPlane=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({fog:false,depthWrite:false,depthTest:false}));
  bgPlane.material.toneMapped=false;
  bgPlane.position.set(0,-0.81,-7);bgPlane.renderOrder=-10;bgPlane.frustumCulled=false;bgPlane.visible=false;
  scene.add(bgPlane);
  const pm=new THREE.PMREMGenerator(renderer);
  let envRT=null;
  function applyEnv(){
    try{if(envRT){envRT.dispose();envRT=null}}catch(e){}
    if(!st.reflect){scene.environment=null;return}
    try{envRT=pm.fromEquirectangular(envTexture(st.env));scene.environment=envRT.texture}catch(e){scene.environment=null}
  }
  applyEnv();cv.addEventListener('webglcontextrestored',()=>applyEnv());
  return {renderer,scene,cam,key,amb,mat,holder,pm,envRT,bgPlane,bgTex:null,
    dispose(){cancelAnimationFrame(this.raf);try{scene.traverse(o=>{if(o.geometry)o.geometry.dispose()})}catch(e){}try{mat.dispose()}catch(e){}try{if(this.bgTex)this.bgTex.dispose()}catch(e){}try{if(this.bgPlane){this.bgPlane.material.map=null;try{this.bgPlane.material.dispose()}catch(_){}}}catch(e){}try{if(envRT)envRT.dispose()}catch(e){}try{pm.dispose()}catch(e){}try{renderer.dispose()}catch(e){}}};
}
function applyState(){
  if(!R)return;const st=R.st;
  const el=st.el*Math.PI/180,az=st.az*Math.PI/180,r=10;
  R.key.position.set(r*Math.cos(el)*Math.sin(az),r*Math.sin(el),r*Math.cos(el)*Math.cos(az));
  R.key.color.set(st.tone);R.key.intensity=st.inten;
  R.amb.intensity=st.amb;
  R.mat.color.set(st.color);R.mat.metalness=st.metal;R.mat.roughness=st.rough;R.mat.envMapIntensity=st.envInt;
  R.cam.fov=st.fov;R.cam.updateProjectionMatrix();
  R.renderer.toneMappingExposure=st.expose;
  R.holder.rotation.set(st.rx*Math.PI/180,st.ry*Math.PI/180,st.rz*Math.PI/180);
  const s=st.scale/100;R.holder.scale.set(s,s,s);
  /* auto-fit: never let the object leave the frame, whatever the shape,
     scale or FOV (baked/placed renders use this too, so WYSIWYG holds).
     Exact single-pass fit: holder world points scale linearly about the
     origin, so each sampled surface vertex yields a direct upper bound on
     the scale factor from |ndc|<=M. Capped at ~2500 samples. */
  try{
    R.holder.updateWorldMatrix(true,true);
    R.cam.updateMatrixWorld();
    const pvM=new THREE.Matrix4().multiplyMatrices(R.cam.projectionMatrix,R.cam.matrixWorldInverse);
    const e=pvM.elements,M=0.88;
    let f=1;
    const consider=(px,py,pz)=>{
      const Xq=e[0]*px+e[4]*py+e[8]*pz,Yq=e[1]*px+e[5]*py+e[9]*pz,Wq=e[3]*px+e[7]*py+e[11]*pz;
      const Xc=e[12],Yc=e[13],Wc=e[15];
      let b=1;
      const a1=Xq-M*Wq,c1=M*Wc-Xc;
      if(a1>1e-9)b=c1/a1<b?c1/a1:b;else if(c1<0)b=0;
      const a2=-Xq-M*Wq,c2=M*Wc+Xc;
      if(a2>1e-9)b=c2/a2<b?c2/a2:b;else if(c2<0)b=0;
      const a3=Yq-M*Wq,c3=M*Wc-Yc;
      if(a3>1e-9)b=c3/a3<b?c3/a3:b;else if(c3<0)b=0;
      const a4=-Yq-M*Wq,c4=M*Wc+Yc;
      if(a4>1e-9)b=c4/a4<b?c4/a4:b;else if(c4<0)b=0;
      if(Wq<-1e-9)b=(Wc-0.05)/(-Wq)<b?(Wc-0.05)/(-Wq):b;
      if(b<f)f=b;
    };
    const tv=new THREE.Vector3();
    R.holder.traverse(o=>{
      if(o.isMesh&&o.geometry&&o.geometry.attributes&&o.geometry.attributes.position){
        const pos=o.geometry.attributes.position;
        const stride=Math.max(1,Math.ceil(pos.count/2500));
        for(let i=0;i<pos.count;i+=stride){
          tv.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld);
          consider(tv.x,tv.y,tv.z);
        }
      }
    });
    if(f<1){f=Math.max(0.02,f);R.holder.scale.set(s*f,s*f,s*f)}
  }catch(e){}
  R.renderer.setClearColor(st.bgMode==='color'?new THREE.Color(st.bg):0x000000,st.bgMode==='color'?1:0);
  try{fitBg()}catch(e){}
}
/* size the photo-backdrop plane so it exactly covers the frame (cover) or
   fits inside it (contain) at the current FOV. The plane center sits on the
   camera axis so it projects frame-centered; cover-crop is done via UVs. */
function fitBg(){
  if(!R||!R.bgPlane)return;
  const st=R.st,pl=R.bgPlane,tex=R.bgTex;
  if(st.bgMode!=='image'||!tex){pl.visible=false;return}
  pl.visible=true;
  const fov=st.fov*Math.PI/180,D=5.2-(-7);
  const H=2*D*Math.tan(fov/2),W=H*(560/420);
  const iw=st.bgIW||1,ih=st.bgIH||1,imgA=iw/ih,frA=W/H;
  try{tex.wrapS=tex.wrapT=THREE.ClampToEdgeWrapping}catch(e){}
  /* cover uses a 2x oversized plane with the frame mapped to its center,
     so camera sweeps (Preview perspective) reveal edge bleed — stretched edge
     pixels — instead of transparency, while the rested view matches flat. */
  const K=2.0, mg=(1-1/K)/2;
  if(st.bgFit==='contain'){
    tex.repeat.set(1,1);tex.offset.set(0,0);
    let pw,ph;if(imgA>frA){pw=W;ph=W/imgA}else{ph=H;pw=H*imgA}
    pw*=1.04;ph*=1.04; // margin for the camera's downward tilt (z-facing plane)
    pl.scale.set(pw,ph,1);
  }else{
    pl.scale.set(W*K,H*K,1);
    let cw,ch,cl,cb;
    if(st.bgFit==='stretch'){cw=1;ch=1;cl=0;cb=0} // full photo squeezed to the frame
    else if(imgA>frA){cw=frA/imgA;ch=1;cl=(1-cw)/2;cb=0}
    else{cw=1;ch=imgA/frA;cl=0;cb=(1-ch)/2}
    tex.repeat.set(cw*K,ch*K);
    tex.offset.set(cl-mg*cw*K,cb-mg*ch*K);
  }
  pl.position.set(0,-0.81,-7);
}
function loop(){
  if(!R)return;
  if(R.st.spin&&!R._drag)R.st.ry=wrap180(R.st.ry+(+R.st.spinSpeed||0));
  applyState();
  /* perspective-preview sweep: dolly the camera on a short arc so a photo
     backdrop reveals itself as a real plane in 3D space, then restore. */
  if(R._prev){const t=(performance.now()-R._prev)/1600;
    if(t>=1){R._prev=0;R.cam.position.set(0,0.6,5.2);R.cam.lookAt(0,0,0)}
    else{const a=Math.sin(t*Math.PI*2)*0.35,rad=5.24;
      R.cam.position.set(Math.sin(a)*rad,0.6+Math.sin(t*Math.PI)*0.5,Math.cos(a)*rad);
      R.cam.lookAt(0,0,0)}}
  try{R.renderer.render(R.scene,R.cam)}catch(e){}
  R.raf=requestAnimationFrame(loop);
  try{drawStage()}catch(e){}
  try{updateBulbOv()}catch(e){}
  const ry0=document.querySelector('#tdRy');if(ry0&&document.activeElement!==ry0){ry0.value=Math.round(R.st.ry);try{const mn=+ry0.min,mx=+ry0.max;ry0.style.setProperty('--p',(((+ry0.value-mn)/Math.max(1e-6,mx-mn))*100).toFixed(1)+'%')}catch(e){}}
}
/* 2D lighting plot: bulb position = Around/Height, drawn in the light's color.
   Redraws only when az/el/tone/intensity change (called every frame from loop). */
function drawStage(){
  if(!R)return;
  const cv=document.querySelector('#tdStage');if(!cv)return;
  const st=R.st;
  const key=st.az+'|'+st.el+'|'+st.tone+'|'+st.inten+'|'+st.shape+'|'+st.color;
  if(R._stageKey===key)return;R._stageKey=key;
  const x=cv.getContext('2d'),W=cv.width,H=cv.height,pad=24;
  const bx=pad+(st.az+180)/360*(W-2*pad);
  const by=pad+(90-st.el)/110*(H-2*pad);
  const cx=W/2,cy=H/2+10;
  const inten=Math.max(0,Math.min(1,st.inten/2.5));
  x.clearRect(0,0,W,H);
  x.save();x.strokeStyle=st.tone;x.globalAlpha=0.22+0.5*inten;
  x.setLineDash([5,5]);x.lineWidth=1.5;
  x.beginPath();x.moveTo(bx,by);x.lineTo(cx,cy);x.stroke();x.restore();
  const gl=x.createRadialGradient(bx,by,2,bx,by,36);
  gl.addColorStop(0,st.tone);gl.addColorStop(1,'rgba(0,0,0,0)');
  x.save();x.globalAlpha=0.3+0.45*inten;x.fillStyle=gl;
  x.beginPath();x.arc(bx,by,36,0,7);x.fill();x.restore();
  /* object silhouette in its own color, shaded away from the light */
  const dx=cx-bx,dy=cy-by,m=Math.hypot(dx,dy)||1;
  const col=hexRGB(st.color);
  const lg=x.createLinearGradient(cx-dx/m*26,cy-dy/m*26,cx+dx/m*26,cy+dy/m*26);
  lg.addColorStop(0,rgbStr(mixWhite(col,0.3+0.4*inten)));
  lg.addColorStop(0.55,rgbStr(col));
  lg.addColorStop(1,rgbStr([col[0]*0.22,col[1]*0.22,col[2]*0.22]));
  x.fillStyle=lg;x.strokeStyle='rgba(255,255,255,0.18)';x.lineWidth=1.5;
  const r=19,kind=st.shape;
  const poly=(n,rot)=>{for(let i=0;i<n;i++){const a=rot+i*2*Math.PI/n;const px=cx+Math.cos(a)*r,py=cy+Math.sin(a)*r;if(i)x.lineTo(px,py);else x.moveTo(px,py)}x.closePath()};
  x.beginPath();
  if(kind==='cube')x.rect(cx-r,cy-r,r*2,r*2);
  else if(kind==='cylinder')x.rect(cx-r*0.7,cy-r*1.05,r*1.4,r*2.1);
  else if(kind==='capsule'){if(x.roundRect)x.roundRect(cx-r*0.6,cy-r*1.05,r*1.2,r*2.1,r*0.6);else x.rect(cx-r*0.6,cy-r*1.05,r*1.2,r*2.1)}
  else if(kind==='cone'){x.moveTo(cx,cy-r*1.15);x.lineTo(cx+r*0.95,cy+r*0.85);x.lineTo(cx-r*0.95,cy+r*0.85);x.closePath()}
  else if(kind==='plane'){x.moveTo(cx-r*1.2,cy);x.lineTo(cx,cy-r*0.55);x.lineTo(cx+r*1.2,cy);x.lineTo(cx,cy+r*0.55);x.closePath()}
  else if(kind==='tetra')poly(3,-Math.PI/2);
  else if(kind==='octa')poly(4,0);
  else if(kind==='icosa')poly(6,0);
  else if(kind==='dodeca')poly(5,-Math.PI/2);
  else if(kind==='torus'||kind==='knot')x.arc(cx,cy,r*0.66,0,7);
  else x.arc(cx,cy,r,0,7);
  if(kind==='torus'||kind==='knot'){x.lineWidth=9;x.strokeStyle=lg;x.stroke()}
  else{x.fill();x.stroke()}
  x.save();x.strokeStyle=st.tone;x.globalAlpha=0.9;x.lineWidth=2;x.lineCap='round';
  for(let i=0;i<8;i++){const a=i*Math.PI/4+Math.PI/8;
    x.beginPath();x.moveTo(bx+Math.cos(a)*12,by+Math.sin(a)*12);
    x.lineTo(bx+Math.cos(a)*17,by+Math.sin(a)*17);x.stroke()}
  x.restore();
  x.fillStyle=st.tone;x.beginPath();x.arc(bx,by,8,0,7);x.fill();
  x.fillStyle='#0b0b0f';x.fillRect(bx-4,by+7,8,6);
  x.fillStyle=st.tone;x.fillRect(bx-4,by+11,8,1.5);
}
function applyMatMode(){
  if(!R)return;const st=R.st;
  try{R.holder.traverse(o=>{if(o.isMesh){
    const om=o.userData?o.userData.origMat:null;
    o.material=(st.matMode==='orig'&&om)?om:R.mat;
  }})}catch(e){}
}
function setShape(kind){
  if(!R)return;const st=R.st;st.shape=kind;
  try{
    R.scene.remove(R.holder);
    R.holder.traverse(o=>{
      if(!o.isMesh)return;
      let p=o,shared=false;
      while(p){if(p===st.imported){shared=true;break}p=p.parent}
      if(shared)return; // still referenced by st.imported — never dispose
      try{if(o.geometry)o.geometry.dispose()}catch(e){}
      try{if(o.material&&o.material!==R.mat){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{try{if(m&&m.dispose)m.dispose()}catch(e){}})}}catch(e){}
    });
  }catch(e){}
  R.holder=new THREE.Group();
  if(kind==='__import'&&st.imported){R.holder.add(st.imported)}
  else R.holder.add(new THREE.Mesh(primGeo(kind),R.mat));
  R.scene.add(R.holder);
  applyMatMode();
  const sel=document.querySelector('#tdShape');if(sel)sel.value=kind;
}
function normalizeImport(root){
  const box=new THREE.Box3().setFromObject(root);
  const size=new THREE.Vector3();box.getSize(size);
  const ctr=new THREE.Vector3();box.getCenter(ctr);
  const m=Math.max(size.x,size.y,size.z)||1;
  const g=new THREE.Group();
  root.position.sub(ctr);
  g.add(root);
  const s=2.2/m;g.scale.set(s,s,s);
  return g;
}
function importFile(file){
  if(!R||!file)return;
  const ext=(file.name.split('.').pop()||'').toLowerCase();
  if(['glb','gltf','obj'].indexOf(ext)<0){C().toast('Use .glb, .gltf or .obj (Blender: File > Export > glTF)');return}
  const url=URL.createObjectURL(file);
  const done=(root,label)=>{
    try{
      const norm=normalizeImport(root);
      let hasOrig=false;
      norm.traverse(o=>{if(o.isMesh){if(o.material)hasOrig=true;o.userData.origMat=o.material||null;o.castShadow=false;o.receiveShadow=false}});
      if(R.st.imported){try{R.holder.remove(R.st.imported)}catch(e){}}
      R.st.imported=norm;R.st.importName=file.name;
      if(hasOrig)R.st.matMode='orig';
      setShape('__import');
      try{const ms=document.querySelector('#tdMat');if(ms)ms.value=R.st.matMode;const mv=document.querySelector('#tdMatV');if(mv)mv.textContent=R.st.matMode==='orig'?'model':'plain'}catch(e){}
      const tag=document.querySelector('#tdImpTag');if(tag)tag.textContent='Imported: '+file.name;
      C().toast(hasOrig?'Imported '+file.name+' — showing original colors':'Imported '+file.name);
    }catch(e){C().toast('Import failed')}finally{try{URL.revokeObjectURL(url)}catch(e){}}
  };
  if(ext==='obj'){
    new OBJLoader().load(url,(group)=>done(group),undefined,()=>{C().toast('OBJ parse failed');try{URL.revokeObjectURL(url)}catch(e){}});
  }else{
    new GLTFLoader().loadAsync(url).then((gltf)=>done(gltf.scene||new THREE.Group())).catch(()=>{C().toast('glTF parse failed');try{URL.revokeObjectURL(url)}catch(e){}});
  }
}
/* photo backdrop: load an image file onto the 3D backdrop plane (downscaled
   to <=2048px). The modal UI is synced to image mode on success. */
function setBgImage(file){
  if(!R||!file)return;
  if(!file.type||file.type.indexOf('image/')!==0){C().toast('Choose an image file');return}
  const url=URL.createObjectURL(file);
  const img=new Image();
  img.onload=()=>{
    try{
      const mx=2048,w0=img.naturalWidth||1,h0=img.naturalHeight||1;
      const k=Math.min(1,mx/Math.max(w0,h0));
      const cw=Math.max(1,Math.round(w0*k)),ch=Math.max(1,Math.round(h0*k));
      const c=document.createElement('canvas');c.width=cw;c.height=ch;
      c.getContext('2d').drawImage(img,0,0,cw,ch);
      try{URL.revokeObjectURL(url)}catch(e){}
      if(!R)return;
      try{if(R.bgTex)R.bgTex.dispose()}catch(e){}
      const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
      R.bgTex=tex;R.st.bgIW=cw;R.st.bgIH=ch;
      try{R.bgPlane.material.map=tex;R.bgPlane.material.needsUpdate=true}catch(e){}
      try{
        const t2=document.createElement('canvas');const tk=Math.min(1,160/Math.max(cw,ch));
        t2.width=Math.max(1,Math.round(cw*tk));t2.height=Math.max(1,Math.round(ch*tk));
        t2.getContext('2d').drawImage(c,0,0,t2.width,t2.height);
        const th=document.querySelector('#tdBgThumb');if(th){th.src=t2.toDataURL();th.style.display='block'}
      }catch(e){}
      R.st.bgMode='image';R.st.bgTrans=false;
      try{const m=document.querySelector('#tdBgM');if(m)m.value='image';
        for(const id of ['#tdBgImgRow','#tdBgFitRow','#tdBgPrevRow','#tdBgHint']){const el=document.querySelector(id);if(el)el.hidden=false}
        const col=document.querySelector('#tdBg');if(col)col.hidden=true;
      }catch(e){}
      supHint('Photo backdrop set — Preview perspective shows the depth');
    }catch(e){C().toast('Could not read that image')}
  };
  img.onerror=()=>{try{URL.revokeObjectURL(url)}catch(e){}C().toast('Could not read that image')};
  img.src=url;
}
function clearBgImage(){
  if(!R)return;
  try{if(R.bgTex)R.bgTex.dispose()}catch(e){}
  R.bgTex=null;
  try{if(R.bgPlane){R.bgPlane.material.map=null;R.bgPlane.material.needsUpdate=true;R.bgPlane.visible=false}}catch(e){}
  R.st.bgIW=0;R.st.bgIH=0;
  try{const th=document.querySelector('#tdBgThumb');if(th){th.removeAttribute('src');th.style.display='none'}}catch(e){}
}
function renderViewToDoc(){
  const st=R.st;
  try{R.renderer.render(R.scene,R.cam)}catch(e){}
  const src=R.renderer.domElement;
  const scale=Math.min(2,1600/src.width);
  const w=Math.round(src.width*scale),h=Math.round(src.height*scale);
  const c=C().mkCanvas(w,h),x=c.getContext('2d');
  x.drawImage(src,0,0,w,h);
  const full=C().mkCanvas(S().docW,S().docH),fx=full.getContext('2d');
  if(st.bgMode==='color'){fx.fillStyle=st.bg;fx.fillRect(0,0,full.width,full.height)}
  fx.drawImage(c,Math.round((full.width-w)/2),Math.round((full.height-h)/2));
  return full;
}
async function bakeSpin(box){
  if(!R||R.baking)return;R.baking=true;
  const st=R.st,g=(id)=>box.querySelector(id);
  const btn=g('#tdBake');
  const n=Math.max(4,Math.min(72,+(g('#tdFrames')?g('#tdFrames').value:24)||24));
  const startRy=st.ry,wasSpin=st.spin;st.spin=false;
  const oldTxt=btn.innerHTML;btn.disabled=true;
  try{
    const ids=[];
    for(let i=0;i<n;i++){
      st.ry=wrap180(startRy+i*360/n);applyState();
      const L=C().addLayer('Spin '+(i+1)+' / '+n,renderViewToDoc());
      ids.push(L.id);
      btn.innerHTML='Baking '+(i+1)+' / '+n+'…';
      await new Promise(r=>setTimeout(r,0));
    }
    const Sj=S();if(!Sj.anim)Sj.anim={frames:[],cur:0,onion:false};
    const A=Sj.anim,leaves=[];
    try{C().eachLeaf(null,(L)=>leaves.push(L))}catch(e){}
    const byId={};for(const L of leaves)byId[L.id]=L;
    for(const id of ids){
      const vis={};for(const L of leaves)vis[L.id]=(L.id===id);
      try{const walk=(arr)=>{for(const G of (arr||[])){if(G.type==='group'){vis[G.id]=true;walk(G.children)}}};walk(Sj.layers)}catch(e){}
      A.frames.push({name:(byId[id]?byId[id].name:'Spin'),vis,delay:0.08});
    }
    A.cur=0;
    C().pushHistory('Bake 3D spin ('+n+' frames)');
    try{refreshLayersUI()}catch(e){}
    try{if(window.SupUI&&window.SupUI.refreshInspector)window.SupUI.refreshInspector()}catch(e){}
    C().toast('Spin baked: '+n+' frames — open Animation > Timeline to play & export');
  }catch(e){C().toast('Spin bake failed')}
  st.ry=startRy;st.spin=wasSpin;applyState();
  btn.disabled=false;btn.innerHTML=oldTxt;R.baking=false;
  try{if(R){R.dispose();R=null}}catch(e){}
  try{window.SupUI.closeModal()}catch(e){}
}
function place(){
  if(!R)return;
  const st=R.st;
  C().addLayer('3D '+(st.shape==='__import'?(st.importName||'object'):st.shape),renderViewToDoc());
  C().pushHistory('Place 3D');
  try{refreshLayersUI()}catch(e){}
  try{if(window.SupUI&&window.SupUI.refreshInspector)window.SupUI.refreshInspector()}catch(e){}
  C().toast('3D placed as new layer');
}
function open(preset){
  let st=defaults();
  if(preset&&PRIMS.some(([v])=>v===preset))st.shape=preset;
  const boxHtml=`<style>
  #modalBoxEl .td3-sub{color:#9a9aa5;font-size:12px;margin:2px 0 12px;line-height:1.55}
  #modalBoxEl .td3-sub b{color:#dcdce3}
  #modalBoxEl .td3-grid{display:grid;grid-template-columns:minmax(300px,1.2fr) minmax(290px,1fr);gap:14px;align-items:start}
  @media(max-width:780px){#modalBoxEl .td3-grid{grid-template-columns:1fr}}
  #modalBoxEl .td3-card{background:#1b1b21;border:1px solid #ffffff14;border-radius:min(var(--rad,0px),12px);padding:12px 12px 6px;margin:0 0 12px}
  #modalBoxEl .td3-side>.td3-card:last-child,#modalBoxEl .td3-main>.td3-card:last-child{margin-bottom:0}
  #modalBoxEl #tdCv{width:100%;height:auto;aspect-ratio:4/3;display:block;border-radius:min(var(--rad,0px),10px);border:1px solid #ffffff17;background:repeating-conic-gradient(#38383f 0 25%,#2a2a31 0 50%) 0 0/22px 22px}
  #modalBoxEl .td3-sec{font-size:10.5px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#8f8f9b;margin:12px 0 2px;padding-top:10px;border-top:1px solid #ffffff12}
  #modalBoxEl .td3-card>.td3-sec:first-child{margin-top:4px;padding-top:0;border-top:0}
  #modalBoxEl .td3-row{display:flex;align-items:center;gap:10px;margin:8px 0}
  #modalBoxEl .td3-row>label{color:#a2a2ad;font-size:12px;min-width:62px;flex:none}
  #modalBoxEl .td3-val{min-width:54px;flex:none;text-align:right;font-size:11.5px;font-weight:600;font-variant-numeric:tabular-nums;background:#101015;border:1px solid #ffffff14;color:#ececf1;border-radius:min(var(--rad,0px),7px);padding:4px 8px}
  #modalBoxEl .td3-row input[type=range]{--p:50%;-webkit-appearance:none;appearance:none;flex:1;min-width:0;height:20px;background:transparent;cursor:pointer;margin:0;padding:0}
  #modalBoxEl .td3-row input[type=range]::-webkit-slider-runnable-track{height:6px;border-radius:var(--rad,0px);background:linear-gradient(90deg,var(--acc,#7c5cff) var(--p),#3d3d49 var(--p))}
  #modalBoxEl .td3-row input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;appearance:none;width:14px;height:14px;border-radius:50%;background:#fff;border:2px solid var(--acc,#7c5cff);margin-top:-4px;box-shadow:0 1px 6px rgba(0,0,0,.6)}
  #modalBoxEl .td3-row input[type=range]::-moz-range-track{height:6px;border-radius:var(--rad,0px);background:#3d3d49}
  #modalBoxEl .td3-row input[type=range]::-moz-range-progress{height:6px;border-radius:var(--rad,0px);background:var(--acc,#7c5cff)}
  #modalBoxEl .td3-row input[type=range]::-moz-range-thumb{width:10px;height:10px;border-radius:50%;background:#fff;border:2px solid var(--acc,#7c5cff)}
  #modalBoxEl .td3-row select{flex:1;min-width:0;background:#101015;border:1px solid #ffffff1f;color:#fff;border-radius:min(var(--rad,0px),8px);padding:7px 8px;font-size:12px}
  #modalBoxEl .td3-row input[type=color]{width:40px;height:26px;flex:none;padding:2px;background:#101015;border:1px solid #ffffff2b;border-radius:min(var(--rad,0px),7px);cursor:pointer}
  #modalBoxEl .td3-row input[type=color]::-webkit-color-swatch-wrapper{padding:1px}
  #modalBoxEl .td3-row input[type=color]::-webkit-color-swatch{border:0;border-radius:min(var(--rad,0px),5px)}
  #modalBoxEl .td3-row input[type=color]::-moz-color-swatch{border:0;border-radius:min(var(--rad,0px),5px)}
  #modalBoxEl .td3-check{display:flex;align-items:center;gap:8px;color:#c9c9d2;font-size:12px;cursor:pointer;flex:none}
  #modalBoxEl .td3-check input{width:15px;height:15px;accent-color:var(--acc,#7c5cff);cursor:pointer;margin:0}
  #modalBoxEl .td3-import{color:#77777f;font-size:11.5px;margin:7px 0 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #modalBoxEl .td3-foot{margin-top:12px}
  #modalBoxEl .td3-ic{display:inline-flex;width:14px;height:14px;flex:none}
  #modalBoxEl .td3-ic svg{width:100%;height:100%}
  #modalBoxEl .btn .td3-ic{width:15px;height:15px}
  #modalBoxEl .td3-row .btn,#modalBoxEl .td3-foot .btn{display:inline-flex;align-items:center;gap:7px}
  #modalBoxEl .td3-secbtn{display:flex;align-items:center;justify-content:space-between}
  #modalBoxEl .td3-link{background:transparent;border:0;color:#8f8f9b;font-size:11.5px;text-transform:none;letter-spacing:0;cursor:pointer;display:inline-flex;align-items:center;gap:5px;padding:2px 4px;border-radius:min(var(--rad,0px),6px);font-weight:400}
  #modalBoxEl .td3-link:hover{color:#fff;background:#ffffff14}
  #modalBoxEl .td3-link .td3-ic{width:13px;height:13px}
  #modalBoxEl .td3-hint{display:flex;align-items:center;gap:7px;color:#77777f;font-size:11.5px;margin:8px 0 2px}
  #modalBoxEl #tdCv{cursor:grab;touch-action:none}
  #modalBoxEl .td3-view{position:relative}
  #modalBoxEl #tdBulbOv{position:absolute;left:0;top:0;width:26px;height:26px;margin:-13px 0 0 -13px;pointer-events:none;border-radius:50%;background:radial-gradient(circle,#ffffff 0 22%,var(--bb,#ffffff) 26%,rgba(0,0,0,0) 70%);filter:drop-shadow(0 0 7px var(--bb,#ffffff));opacity:.95;z-index:2}
  #modalBoxEl #tdBulbOv.dim{opacity:.3;filter:none;border:1px dashed rgba(255,255,255,.6);background:transparent}
  #modalBoxEl #tdStage{width:100%;height:auto;aspect-ratio:32/14;display:block;border-radius:min(var(--rad,0px),10px);background:#101015;border:1px solid #ffffff14;cursor:crosshair;touch-action:none;margin:8px 0 2px}
  #modalBoxEl #tdBgThumb{width:44px;height:33px;object-fit:cover;border-radius:min(var(--rad,0px),6px);border:1px solid #ffffff22;flex:none;display:none}
  </style>
  <div class="td3-head"><h2>3D Studio</h2>
  <p class="td3-sub">Primitives, studio lighting and reflections. <b>Render &amp; Place</b> bakes the view into a new layer. Blender files come in via <b>.glb / .gltf / .obj</b> (Blender: File &gt; Export &gt; glTF 2.0) — .blend itself can't be read by browsers.</p></div>
  <div class="td3-grid">
  <div class="td3-main"><div class="td3-card">
    <div class="td3-view"><canvas id="tdCv" width="560" height="420"></canvas><div id="tdBulbOv" title="Light direction"></div></div>
    <div class="td3-hint"><span class="td3-ic">${ICONS.hand}</span><span>Drag the preview to orbit · Scroll to zoom · Right-drag for fine control</span></div>
    <div class="td3-row"><label>Shape</label><select id="tdShape">${PRIMS.map(([v,l])=>`<option value="${v}">${l}</option>`).join('')}<option value="__import">Imported Object</option></select><button class="btn" id="tdImp"><span class="td3-ic">${ICONS.import}</span> Import…</button></div>
    <div class="td3-import"><span id="tdImpTag">No object imported yet</span><input type="file" id="tdFile" accept=".glb,.gltf,.obj" style="display:none"></div>
    <div class="td3-sec td3-secbtn"><span>Transform</span><button class="td3-link" id="tdReset"><span class="td3-ic">${ICONS.reset}</span> Reset view</button></div>
    <div class="td3-row"><label>Rotate X</label><input type="range" id="tdRx" min="-180" max="180" value="-18"><span class="td3-val" id="tdRxV">-18°</span></div>
    <div class="td3-row"><label>Rotate Y</label><input type="range" id="tdRy" min="-180" max="180" value="32"><span class="td3-val" id="tdRyV">32°</span></div>
    <div class="td3-row"><label>Rotate Z</label><input type="range" id="tdRz" min="-180" max="180" value="0"><span class="td3-val" id="tdRzV">0°</span></div>
    <div class="td3-row"><label>Scale</label><input type="range" id="tdSc" min="10" max="300" value="100"><span class="td3-val" id="tdScV">100%</span></div>
  </div>
  <div class="td3-card"><div class="td3-sec">Spin animation</div>
    <div class="td3-row"><label class="td3-check"><input type="checkbox" id="tdSpin"><span class="td3-ic">${ICONS.orbit}</span><span>Turntable spin</span></label><input type="range" id="tdSpd" min="0" max="300" value="120" title="Spin speed"><span class="td3-val" id="tdSpdV">1.2</span></div>
    <div class="td3-row"><label>Frames</label><select id="tdFrames"><option value="12">12</option><option value="16">16</option><option value="24" selected>24</option><option value="36">36</option><option value="48">48</option></select><button class="btn primary" id="tdBake"><span class="td3-ic">${ICONS.film}</span> Bake spin</button></div>
    <div class="td3-hint"><span>Bakes a full 360° turn into layers + Timeline frames — play it or export GIF / WebM.</span></div>
  </div></div>
  <div class="td3-side">
    <div class="td3-card"><div class="td3-sec">Surface</div>
    <div class="td3-row"><label>Paint</label><select id="tdMat" title="Original colors uses the imported model's own materials"><option value="orig">Original colors</option><option value="studio">Plain color</option></select><span class="td3-val" id="tdMatV">model</span></div>
    <div class="td3-row"><label>Color</label><input type="color" id="tdCol" value="#7c5cff"><span class="td3-val" id="tdColV">#7c5cff</span></div>
    <div class="td3-row"><label>Metal</label><input type="range" id="tdMet" min="0" max="100" value="35"><span class="td3-val" id="tdMetV">35</span></div>
    <div class="td3-row"><label>Rough</label><input type="range" id="tdRgh" min="0" max="100" value="32"><span class="td3-val" id="tdRghV">32</span></div>
    </div>
    <div class="td3-card"><div class="td3-sec">Light</div>
    <canvas id="tdStage" width="320" height="140"></canvas>
    <div class="td3-hint"><span>Drag the bulb to aim the light.</span></div>
    <div class="td3-row"><label>Around</label><input type="range" id="tdAz" min="-180" max="180" value="35"><span class="td3-val" id="tdAzV">35°</span></div>
    <div class="td3-row"><label>Height</label><input type="range" id="tdEl" min="-20" max="90" value="50"><span class="td3-val" id="tdElV">50°</span></div>
    <div class="td3-row"><label>Bright</label><input type="range" id="tdInt" min="0" max="500" value="220"><span class="td3-val" id="tdIntV">2.2</span></div>
    <div class="td3-row"><label>Dark</label><input type="range" id="tdAmb" min="0" max="200" value="35"><span class="td3-val" id="tdAmbV">0.35</span></div>
    <div class="td3-row"><label>Tone</label><input type="color" id="tdTone" value="#ffffff"><input type="range" id="tdExp" min="20" max="250" value="100" title="Exposure"><span class="td3-val" id="tdExpV">1.0</span></div>
    </div>
    <div class="td3-card"><div class="td3-sec">Reflections</div>
    <div class="td3-row"><label class="td3-check"><input type="checkbox" id="tdRef" checked><span>Reflect</span></label><select id="tdEnv">${Object.keys(ENVS).map(k=>`<option value="${k}">${ENVS[k].label}</option>`).join('')}</select></div>
    <div class="td3-row"><label>Amount</label><input type="range" id="tdEnvI" min="0" max="200" value="100"><span class="td3-val" id="tdEnvIV">1.0</span></div>
    </div>
    <div class="td3-card"><div class="td3-sec">Camera</div>
    <div class="td3-row"><label>Field °</label><input type="range" id="tdFov" min="15" max="120" value="40"><span class="td3-val" id="tdFovV">40°</span></div>
    <div class="td3-row"><label>Backdrop</label><select id="tdBgM"><option value="transparent">Transparent</option><option value="color">Solid color</option><option value="image">Photo image</option></select><input type="color" id="tdBg" value="#191920" title="Backdrop color"></div>
    <div class="td3-row" id="tdBgImgRow" hidden><img id="tdBgThumb" alt="" width="44" height="33"><button class="btn" id="tdBgImg">Choose…</button><button class="td3-link" id="tdBgClear">Remove</button><input type="file" id="tdBgFile" accept="image/*" style="display:none"></div>
    <div class="td3-row" id="tdBgFitRow" hidden><label>Fit</label><select id="tdBgFit"><option value="cover">Fill frame</option><option value="contain">Fit whole photo</option><option value="stretch">Stretch to frame</option></select></div>
    <div class="td3-row" id="tdBgPrevRow" hidden><button class="btn" id="tdBgPrev" title="Sweep the camera to preview the photo in 3D perspective"><span class="td3-ic">${ICONS.orbit}</span> Preview perspective</button></div>
    <div class="td3-hint" id="tdBgHint" hidden><span>The photo sits in 3D space behind the model — orbit, zoom or Preview perspective to see the depth. Bakes and placements include it.</span></div>
    </div>
  </div></div>
  <div class="btnRow td3-foot"><button class="btn" id="mCancel">Close</button><button class="btn primary" id="tdPlace"><span class="td3-ic">${ICONS.layers}</span> Render &amp; Place</button></div>`;
  const openModal=window.SupUI.openModal,closeModal=window.SupUI.closeModal;
  const finish=()=>{try{if(R){R.dispose();R=null}}catch(e){}try{closeModal()}catch(e){}};
  try{window.supLoader&&window.supLoader(true)}catch(e){}
  ensureThree().then(()=>{
    try{window.supLoader&&window.supLoader(false)}catch(e){}
    const box=openModal(boxHtml);
    try{box.classList.add('wide')}catch(e){}
    R={st};R.st=st;
    let built;try{built=buildScene(st)}catch(e){console.warn(e);R=null;closeModal();if(window.SupKeep)window.SupKeep.no3d();return}Object.assign(R,built);
    const g=(id)=>box.querySelector(id);
    const num=(id,key,div,fmt)=>{
      const el=g(id),lab=g(id+'V');
      el.oninput=()=>{st[key]=+el.value/div;if(lab)lab.textContent=fmt(+el.value/div);if(key==='ry')return};
    };
    g('#tdShape').value=st.shape;
    g('#tdShape').onchange=(e)=>{if(e.target.value==='__import'&&!st.imported){C().toast('Import an object first');e.target.value=st.shape;return}setShape(e.target.value)};
    g('#tdImp').onclick=()=>g('#tdFile').click();
    g('#tdFile').onchange=(e)=>{if(e.target.files[0])importFile(e.target.files[0]);e.target.value=''};
    num('#tdRx','rx',1,v=>Math.round(v)+'°');num('#tdRy','ry',1,v=>Math.round(v)+'°');num('#tdRz','rz',1,v=>Math.round(v)+'°');
    num('#tdSc','scale',1,v=>Math.round(v)+'%');
    g('#tdSpin').onchange=(e)=>st.spin=e.target.checked;
    num('#tdSpd','spinSpeed',100,v=>(Math.round(v*100)/100).toFixed(1));
    g('#tdReset').onclick=()=>{st.rx=-18;st.ry=32;st.rz=0;st.scale=100;syncT()};
    g('#tdBake').onclick=()=>bakeSpin(box);
    const setRange=(id,val,fmt)=>{const el=g(id);if(!el)return;el.value=Math.round(val);const lab=g(id+'V');if(lab)lab.textContent=fmt(val);try{const mn=+el.min||0,mx=+el.max||0;el.style.setProperty('--p',(((+el.value-mn)/Math.max(1e-6,mx-mn))*100).toFixed(1)+'%')}catch(e){}};
    const syncT=()=>{setRange('#tdRx',st.rx,v=>Math.round(v)+'°');setRange('#tdRy',st.ry,v=>Math.round(v)+'°');setRange('#tdRz',st.rz,v=>Math.round(v)+'°');setRange('#tdSc',st.scale,v=>Math.round(v)+'%')};
    const syncL=()=>{setRange('#tdAz',st.az,v=>Math.round(v)+'°');setRange('#tdEl',st.el,v=>Math.round(v)+'°')};
    try{
      const cv2=g('#tdCv');
      let drag2=null,fine=false;
      cv2.addEventListener('contextmenu',(e)=>e.preventDefault());
      cv2.addEventListener('pointerdown',(e)=>{
        drag2={x:e.clientX,y:e.clientY,rx:st.rx,ry:st.ry};fine=(e.button===2||e.shiftKey);
        R._drag=true;try{cv2.setPointerCapture(e.pointerId)}catch(_){}cv2.style.cursor='grabbing';
      });
      cv2.addEventListener('pointermove',(e)=>{
        if(!drag2)return;
        const k=fine?0.12:0.45;
        st.ry=wrap180(drag2.ry+(e.clientX-drag2.x)*k);
        st.rx=Math.max(-180,Math.min(180,drag2.rx-(e.clientY-drag2.y)*k*0.8));
        syncT();
      });
      const endDrag=()=>{drag2=null;R._drag=false;try{cv2.style.cursor='grab'}catch(e){}};
      cv2.addEventListener('pointerup',endDrag);
      cv2.addEventListener('pointercancel',endDrag);
      cv2.addEventListener('wheel',(e)=>{
        e.preventDefault();
        st.scale=Math.max(10,Math.min(300,Math.round(st.scale*(e.deltaY>0?0.93:1.07))));
        syncT();
      },{passive:false});
      const stg=g('#tdStage');
      if(stg){
        const aim=(e)=>{
          const r=stg.getBoundingClientRect();
          const px=(e.clientX-r.left)/Math.max(1,r.width)*stg.width;
          const py=(e.clientY-r.top)/Math.max(1,r.height)*stg.height;
          const pad=24;
          st.az=Math.max(-180,Math.min(180,(px-pad)/(stg.width-2*pad)*360-180));
          st.el=Math.max(-20,Math.min(90,90-(py-pad)/(stg.height-2*pad)*110));
          syncL();
        };
        let aiming=false;
        stg.addEventListener('pointerdown',(e)=>{aiming=true;try{stg.setPointerCapture(e.pointerId)}catch(_){}aim(e)});
        stg.addEventListener('pointermove',(e)=>{if(aiming)aim(e)});
        stg.addEventListener('pointerup',()=>{aiming=false});
        stg.addEventListener('pointercancel',()=>{aiming=false});
      }
    }catch(e){}
    g('#tdCol').oninput=(e)=>{st.color=e.target.value;const hv=g('#tdColV');if(hv)hv.textContent=e.target.value;if(st.matMode!=='studio'){st.matMode='studio';const mm=g('#tdMat');if(mm)mm.value='studio';const mv=g('#tdMatV');if(mv)mv.textContent='plain';applyMatMode()}};
    const syncMatV=()=>{const mv=g('#tdMatV');if(mv)mv.textContent=st.matMode==='orig'?'model':'plain'};
    g('#tdMat').value=st.matMode;syncMatV();
    g('#tdMat').onchange=(e)=>{st.matMode=e.target.value;syncMatV();applyMatMode()};
    num('#tdMet','metal',100,v=>Math.round(v*100));num('#tdRgh','rough',100,v=>Math.round(v*100));
    num('#tdAz','az',1,v=>Math.round(v)+'°');num('#tdEl','el',1,v=>Math.round(v)+'°');
    num('#tdInt','inten',100,v=>(Math.round(v*100)/100).toFixed(1));num('#tdAmb','amb',100,v=>(Math.round(v*100)/100).toFixed(2));
    g('#tdTone').oninput=(e)=>st.tone=e.target.value;
    num('#tdExp','expose',100,v=>(Math.round(v*100)/100).toFixed(1));
    g('#tdRef').onchange=(e)=>{st.reflect=e.target.checked;try{if(R){if(st.reflect){let rt=null;try{rt=R.pm.fromEquirectangular(envTexture(st.env));R.scene.environment=rt.texture;if(R.envRT)try{R.envRT.dispose()}catch(_){}R.envRT=rt}catch(err){}}else{R.scene.environment=null}}}catch(err){}};
    g('#tdEnv').onchange=(e)=>{st.env=e.target.value;try{if(R&&st.reflect){let rt=null;try{rt=R.pm.fromEquirectangular(envTexture(st.env));R.scene.environment=rt.texture;if(R.envRT)try{R.envRT.dispose()}catch(_){}R.envRT=rt}catch(err){}}}catch(err){}};
    num('#tdEnvI','envInt',100,v=>(Math.round(v*100)/100).toFixed(1));
    num('#tdFov','fov',1,v=>Math.round(v)+'°');
    const syncBgUI=()=>{const m=st.bgMode;g('#tdBgM').value=m;g('#tdBg').hidden=(m!=='color');const has=!!(R&&R.bgTex);g('#tdBgImgRow').hidden=(m!=='image');g('#tdBgFitRow').hidden=(m!=='image');g('#tdBgPrevRow').hidden=(m!=='image');g('#tdBgHint').hidden=(m!=='image');const th=g('#tdBgThumb');if(th)th.style.display=(m==='image'&&has)?'block':'none'};
    const setBgMode=(m)=>{st.bgMode=m;st.bgTrans=(m==='transparent');syncBgUI()};
    g('#tdBgM').onchange=(e)=>{const m=e.target.value;if(m==='image'&&!(R&&R.bgTex)){setBgMode('image');g('#tdBgFile').click()}else setBgMode(m)};
    g('#tdBg').oninput=(e)=>{st.bg=e.target.value;if(st.bgMode!=='color')setBgMode('color')};
    g('#tdBgImg').onclick=()=>g('#tdBgFile').click();
    g('#tdBgFile').onchange=(e)=>{if(e.target.files[0])setBgImage(e.target.files[0]);e.target.value=''};
    g('#tdBgClear').onclick=()=>{clearBgImage();setBgMode('transparent')};
    g('#tdBgFit').onchange=(e)=>{st.bgFit=e.target.value};
    g('#tdBgPrev').onclick=()=>{if(st.bgMode!=='image'||!(R&&R.bgTex)){C().toast('Choose a photo backdrop first');return}R._prev=performance.now()};
    syncBgUI();
    g('#tdPlace').onclick=()=>{place();finish()};
    try{box.querySelectorAll('.td3-row input[type=range]').forEach(el=>{const paint=()=>{try{const mn=+el.min||0,mx=+el.max||0;el.style.setProperty('--p',(((+el.value-mn)/Math.max(1e-6,mx-mn))*100).toFixed(1)+'%')}catch(e){}};el.addEventListener('input',paint);paint()})}catch(e){}
    box.querySelector('#mCancel').onclick=finish;
    try{const back=document.querySelector('#modalBackEl');back.onclick=(e)=>{if(e.target===back)finish()}}catch(e){}
    R.raf=requestAnimationFrame(loop);
  }).catch(()=>{try{window.supLoader&&window.supLoader(false)}catch(e){}C().toast('3D engine failed to load (network?)')});
}
window.Sup3D={open,place:()=>place()};
})();
