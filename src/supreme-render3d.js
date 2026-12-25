/* Supreme high-quality render — follows the light through the scene of the 3D Studio (path tracing) on every core of the processor:
   soft shadows, light bouncing between things, real glass and mirrors, blur of the lens. The tracer itself is supreme-pt.js (WebAssembly);
   this file hands the scene over, spreads the work over workers, cleans the noise, develops the picture and holds the window.
   Needs window.Sup3DKit, window.SUP_PT and supreme-env3d.js. Exposes window.SupRender3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),S=27,IN=23,OUT=6,TS=64,MG=22,LSK='sup3dRender';
const F={BLEND:1,FLAT:2,VCOL:4,THIN:8,WIRE:16,NMAP:32,NOCAST:64,SEE:128,UNLIT:256,ADD:512};

/* ---------------- workers ---------------- */
function body(){
  let X=null,mk=0,OUTB=0,cap=0;const u=(p)=>p>>>0,put=(a)=>{const n=a.byteLength,p=u(X.alloc(n));if(!p)throw new Error('memory');new Uint8Array(X.memory.buffer,p,n).set(new Uint8Array(a.buffer,a.byteOffset,n));return p},F32=(p,n)=>new Float32Array(X.memory.buffer,p,n);
  const S=27,IN=23,OUT=6;
  self.onmessage=async(e)=>{const m=e.data;try{
    if(m.t==='init'){const r=await WebAssembly.instantiate(m.bytes,{});X=r.instance.exports;X.init();self.postMessage({t:'ready'})}
    else if(m.t==='scene'){
      if(m.tex){X.reset();const L=[];for(const t of m.tex)L.push(put(t.px),t.w,t.h,t.srgb?1:0);self.txp=put(Uint32Array.from(L.length?L:[0]));const E=m.env,ep=E.px?put(E.px):0;X.set_env(ep,E.w|0,E.h|0,E.str,E.rot,...E.amb,...E.sky,...E.gnd);mk=u(X.mark())}else X.release(mk);
      const g=m.geo;X.set_mesh(g.n,put(g.pos),put(g.nrm),g.uv?put(g.uv):0,put(g.mat),g.col?put(g.col):0);X.set_tables(put(m.mats),m.mats.length/32,self.txp,put(m.lights),m.nl);if(!X.build())throw new Error('memory');X.set_glow();cap=0;self.postMessage({t:'scene',id:m.id})}
    else if(m.t==='view'){X.set_cam(...m.cam);X.set_opts(...m.opts)}
    else{const nI=m.t==='tile'?m.w*m.h*S*4:m.w*m.h*IN*4+m.w*m.h*OUT*4+m.w*m.h*S*4;if(cap<nI){const p=u(X.alloc(nI));if(!p)throw new Error('memory');OUTB=p;cap=nI}
      if(m.t==='tile'){X.tile(m.x,m.y,m.w,m.h,m.s0,m.s1,OUTB);const r=F32(OUTB,m.w*m.h*S).slice();self.postMessage({t:'tile',id:m.id,job:m.job,buf:r},[r.buffer])}
      else{const n=m.w*m.h,z=OUTB+n*IN*4;F32(OUTB,n*IN).set(m.data);if(!X.clean(m.w,m.h,OUTB,z,m.k,m.r))throw new Error('memory');const r=F32(z,n*OUT).slice();self.postMessage({t:'clean',id:m.id,job:m.job,buf:r},[r.buffer])}}
  }catch(err){self.postMessage({t:'error',id:m.id,msg:String(err&&err.message||err)})}};
}
let bytes=null;
const wasm=()=>{if(!bytes){const s=atob(window.SUP_PT);bytes=new Uint8Array(s.length);for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i)}return bytes};
/* a team of workers that all know the same scene */
class Team{
  constructor(n){this.n=n;this.w=[];this.q=[];this.jobs=new Map();this.id=0;this.no=0;this.dead=false}
  async start(){
    const url=URL.createObjectURL(new Blob(['('+body+')()'],{type:'text/javascript'}));
    try{await Promise.all(Array.from({length:this.n},()=>new Promise((ok,no)=>{const w=new Worker(url);const t=setTimeout(()=>no(new Error('The workers did not start')),20000);w.busy=0;this.w.push(w);w.onerror=(e)=>{clearTimeout(t);no(new Error(e.message||'The workers did not start'))};w.onmessage=(e)=>{if(e.data.t==='ready'){clearTimeout(t);w.onmessage=(q)=>this.got(w,q.data);w.onerror=(x)=>this.fail(new Error(x.message||'A worker stopped'));ok()}else if(e.data.t==='error'){clearTimeout(t);no(new Error(e.data.msg))}};w.postMessage({t:'init',bytes:wasm()})})))}
    catch(e){this.stop();throw e}finally{URL.revokeObjectURL(url)}return this}
  got(w,m){if(m.t==='error'){this.fail(new Error(m.msg));return}if(m.t==='scene'){const j=this.loading;if(j&&m.id===j.id&&!--j.left){this.loading=null;j.ok()}return}
    w.busy--;const j=this.jobs.get(m.job);this.jobs.delete(m.job);if(j&&m.id===this.id)j.ok(m.buf);this.feed()}
  fail(e){this.error=e;const L=[...this.jobs.values()];this.jobs.clear();this.q=[];if(this.loading){const l=this.loading;this.loading=null;l.no(e)}for(const j of L)j.no(e);if(this.onfail)this.onfail(e)}
  scene(sc,keep){const id=++this.id;this.cancel();const p=new Promise((ok,no)=>{this.loading={id,left:this.w.length,ok,no}});for(const w of this.w){w.postMessage(Object.assign({t:'scene',id},{geo:sc.geo,mats:sc.mats,lights:sc.lights,nl:sc.nl},keep?{}:{tex:sc.tex,env:sc.env}));}return p}
  view(v){for(const w of this.w)w.postMessage({t:'view',cam:v.cam,opts:v.opts})}
  cancel(){this.q=[];this.jobs.clear()}
  ask(m,move){return new Promise((ok,no)=>{this.q.push({m,move,ok,no});this.feed()})}
  feed(){for(;;){if(!this.q.length&&this.more)this.more();if(!this.q.length)return;let w=null;for(const x of this.w)if(x.busy<2&&(!w||x.busy<w.busy))w=x;if(!w)return;const j=this.q.shift(),no=++this.no;this.jobs.set(no,j);w.busy++;w.postMessage(Object.assign(j.m,{id:this.id,job:no}),j.move||[])}}
  stop(){this.dead=true;for(const w of this.w)w.terminate();this.w=[];this.cancel()}
}
let team=null,idleT=0;
async function getTeam(max){
  clearTimeout(idleT);if(team&&!team.dead&&!team.error&&(!max||team.n<=max))return team;if(team)team.stop();team=null;
  if(typeof WebAssembly==='undefined'||!window.SUP_PT)throw new Error('This browser cannot run the high-quality render');
  const n=clamp((navigator.hardwareConcurrency||4)-(navigator.hardwareConcurrency>3?1:0),1,Math.min(16,max||16));team=await new Team(n).start();return team}
const letGo=(ms)=>{clearTimeout(idleT);idleT=setTimeout(()=>{if(team){team.stop();team=null}},ms==null?20000:ms)};

/* ---------------- the scene as plain lists of numbers ---------------- */
const px8=new Map(); // pictures already read
async function readTex(url,max){
  const k=max+'|'+url;if(!/^(paint|gen):/.test(url)&&px8.has(k))return px8.get(k);let im=null;
  if(url.startsWith('gen:')){const c=window.SupTex3D&&SupTex3D.pic(url);if(!c)return null;im=c}else if(url.startsWith('paint:')){const c=window.SupPaint3D&&SupPaint3D.picCanvas(url);if(!c)return null;im=c}else im=await new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>r(null);i.src=url});if(!im)return null;
  const w0=im.naturalWidth||im.width,h0=im.naturalHeight||im.height;if(!w0||!h0)return null;const q=Math.min(1,max/Math.max(w0,h0)),w=Math.max(1,Math.round(w0*q)),h=Math.max(1,Math.round(h0*q)),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(im,0,0,w,h);const t={w,h,px:g.getImageData(0,0,w,h).data};if(!/^(paint|gen):/.test(url)){px8.set(k,t);let n=0;for(const v of px8.values())n+=v.px.length;while(n>3e8&&px8.size>1){const f=px8.keys().next().value;n-=px8.get(f).px.length;px8.delete(f)}}return t}
const oct=(x,y,z)=>{const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1;let a=x/l,b=y/l;if(z<0){const c=(1-Math.abs(b))*(a<0?-1:1);b=(1-Math.abs(a))*(b<0?-1:1);a=c}const q=(v)=>{v=(v+1)*32767.5+.5|0;return v<0?0:v>65535?65535:v};return (q(a)|(q(b)<<16))>>>0};
/* does the surface close around a volume, and which way does it face? */
function solid(pos,n){const id=window.SupUV?SupUV.weld(pos):null;if(!id)return {closed:false,vol:0};const E=new Map();let vol=0;for(let i=0;i<n;i++){const a=id[i*3],b=id[i*3+1],c=id[i*3+2];if(a===b||b===c||a===c)continue;for(const [p,q] of [[a,b],[b,c],[c,a]]){const k=p<q?p*4294967+q:q*4294967+p;E.set(k,(E.get(k)||0)+(p<q?1:-1)*1+1000)}const o=i*9;vol+=pos[o]*(pos[o+4]*pos[o+8]-pos[o+5]*pos[o+7])-pos[o+1]*(pos[o+3]*pos[o+8]-pos[o+5]*pos[o+6])+pos[o+2]*(pos[o+3]*pos[o+7]-pos[o+4]*pos[o+6])}let open=0;for(const v of E.values())if(v!==2000)open++;return {closed:open<=E.size*.002,vol}}
const shown=(o)=>{for(let q=o;q;q=q.parent)if(!q.visible)return false;return true};
/* everything the tracer has to know. o: w,h,clear (background stays empty),cam */
async function gather(o){
  const k=K(),st=k.st,T=k.T,set=st.set;if(k.HOOK.flush)await k.HOOK.flush();if(!K().st)throw new Error('closed');k.jigStep(1e-4);
  st.scene.updateMatrixWorld(true);const list=[];st.root.traverse(m=>{if(!(m.isMesh||m.isInstancedMesh)||!m.geometry||!m.geometry.attributes.position||!shown(m))return;const R=k.info(m);if(R&&R.kind==='mesh')list.push({m,M:R.mat});else if(m.userData.s3dPart){const own=k.info(m.userData.s3dPart),make=m.userData.s3dTris,g=make?make(o.cam||view(),o):null;if(!own||make&&!g)return;const u=g?g.userData:{};list.push({m,g,M:u.mat||m.userData.s3dMat||own.mat,color:m.instanceColor,Ms:u.mats,which:u.which,per:u.per||1,cast:u.noCast==null?null:!u.noCast})}});
  if(+set.floor)list.push({m:st.floor,M:Object.assign(k.DEF_MAT(),{color:set.floorColor,rough:.9}),plain:true});
  let n=0;const cnt=(x)=>{const g=x.g||x.m.geometry,c=Math.floor((g.index?g.index.count:g.attributes.position.count)/3);return c*(x.m.isInstancedMesh?x.m.count:1)};for(const x of list)n+=cnt(x);if(n>6e6)throw new Error('The scene has '+(n/1e6).toFixed(1)+' million triangles. The high-quality render can take up to 6 million');
  const pos=new Float32Array(n*9),nrm=new Uint32Array(n*3),uv=new Float32Array(n*6),mat=new Uint32Array(n);let col=null,at=0,anyUV=false;const mats=[],tex=[],texAt=new Map(),want=[];
  const lum=(c)=>.2126*c.r+.7152*c.g+.0722*c.b,C=new T.Color(),texId=(url,srgb)=>{if(typeof url!=='string'||!url)return -1;const q=(srgb?'c|':'d|')+url;if(texAt.has(q))return texAt.get(q);const i=want.length;want.push({url,srgb});texAt.set(q,i);return i};
  for(const x of list){
    const m=x.m,M=x.M,g=x.g||m.geometry,P=g.attributes.position,N=g.attributes.normal,UVa=g.attributes.uv,I=g.index,A=g.attributes.color,vc=+M.vcol&&A,tris=Math.floor((I?I.count:P.count)/3),base=at,W=new T.Matrix4(),nm=new T.Matrix3(),copies=m.isInstancedMesh?m.count:1,inst=new T.Matrix4();
    const c=Math.cos((+M.rot||0)*Math.PI/180),s=Math.sin((+M.rot||0)*Math.PI/180),rep=+M.rep||1,ux=[rep*c,rep*s,-rep*(c*.5+s*.5)+.5+(+M.offX||0)],uy=[-rep*s,rep*c,-rep*(-s*.5+c*.5)+.5+(+M.offY||0)],hasT=!!(M.map||M.bump||M.roughMap||M.metalMap||M.emisMap);if(hasT)anyUV=true;if(vc&&!col)col=new Uint32Array(n*3).fill(0x3fffffff);
    const pa=P.isInterleavedBufferAttribute||!(P.array instanceof Float32Array)?null:P.array,na=N&&!N.isInterleavedBufferAttribute&&N.array instanceof Float32Array?N.array:null;
    for(let cp=0;cp<copies;cp++){W.copy(m.matrixWorld);if(m.isInstancedMesh){m.getMatrixAt(cp,inst);W.multiply(inst)}const e=W.elements,flip=W.determinant()<0;nm.getNormalMatrix(W);const q=nm.elements;let mi=mats.length/32;if(cp&&!x.color)mi=mats.length/32-1;
      for(let t=0;t<tris;t++){let bad=false;for(let v=0;v<3;v++){const w=flip&&v?3-v:v,i=I?I.getX(t*3+w):t*3+w,X=pa?pa[i*3]:P.getX(i),Y=pa?pa[i*3+1]:P.getY(i),Z=pa?pa[i*3+2]:P.getZ(i),o9=at*9+v*3,wx=e[0]*X+e[4]*Y+e[8]*Z+e[12],wy=e[1]*X+e[5]*Y+e[9]*Z+e[13],wz=e[2]*X+e[6]*Y+e[10]*Z+e[14];if(!(Math.abs(wx)+Math.abs(wy)+Math.abs(wz)<1e9)){bad=true;break}pos[o9]=wx;pos[o9+1]=wy;pos[o9+2]=wz;
          if(N){const a=na?na[i*3]:N.getX(i),b=na?na[i*3+1]:N.getY(i),d=na?na[i*3+2]:N.getZ(i);nrm[at*3+v]=oct(q[0]*a+q[3]*b+q[6]*d,q[1]*a+q[4]*b+q[7]*d,q[2]*a+q[5]*b+q[8]*d)}
          if(hasT&&UVa){const a=UVa.getX(i),b=UVa.getY(i);uv[at*6+v*2]=ux[0]*a+ux[1]*b+ux[2];uv[at*6+v*2+1]=uy[0]*a+uy[1]*b+uy[2]}
          if(vc){const z=(f)=>Math.round(Math.sqrt(clamp(f,0,1))*1023);col[at*3+v]=(z(A.getX(i))|(z(A.getY(i))<<10)|(z(A.getZ(i))<<20))>>>0}}
        if(bad)continue;mat[at]=x.Ms?mi+x.which[Math.floor(t/x.per)]:mi;at++}
      if(cp&&!x.color)continue;
      /* the material, or several: particles have one for every shade */
      for(const M of x.Ms||[x.M]){if(M.air){const E=new T.Color(M.emis);mats.push(0,0,0,0,1,0,1.45,0,.1,E.r,E.g,E.b,clamp(+M.opacity,0,1),0,F.ADD|F.BLEND|F.SEE|F.NOCAST,1,Math.max(0,+M.emisI||0),1,texId(M.map,true),-1,-1,-1,-1,.002,0,0,0,0,0,0,0,0);continue}
      const an=m.material&&m.material.color&&(k.info(m)||{}).keys&&(k.info(m).keys||[]).some(z=>z.c)&&!m.userData.wv;C.set(M.color);if(an)C.copy(m.material.color);if(x.color){const ic=new T.Color();m.getColorAt(cp,ic);C.multiply(ic)}
      const glass=clamp(+M.glass||0,0,1);let fl=(+M.flat||!N?F.FLAT:0)|(vc?F.VCOL:0)|(+M.wire?F.WIRE:0)|(+M.blend?F.BLEND:0);if(M.bump&&M.bumpType==='normal')fl|=F.NMAP;if(!(x.cast==null?m.castShadow||x.plain:x.cast))fl|=F.NOCAST;
      const cut=M.fine?0:+M.blend?Math.max(.05,+M.alphaCut||0):+M.alphaCut||0,op=clamp(+M.opacity,0,1);if(op<1||cut>0||+M.blend||+M.wire||glass>0)fl|=F.SEE;
      if(glass>0){const z=solid(pos.subarray(base*9,at*9),at-base);if(!z.closed)fl|=F.THIN;else if(z.vol<0)for(let t=base;t<at;t++){for(let c2=0;c2<3;c2++){const a=t*9+3+c2,b=t*9+6+c2,v=pos[a];pos[a]=pos[b];pos[b]=v}for(let c2=0;c2<2;c2++){const a=t*6+2+c2,b=t*6+4+c2,v=uv[a];uv[a]=uv[b];uv[b]=v}const v=nrm[t*3+1];nrm[t*3+1]=nrm[t*3+2];nrm[t*3+2]=v}}
      const E=new T.Color(M.emis),ei=+M.emisI||0,bs=+M.bumpS||1,ns=hasT&&UVa;mats.push(C.r,C.g,C.b,clamp(+M.metal||0,0,1),clamp(+M.rough||0,.04,1),glass,1.45,clamp(+M.clear||0,0,1),.1,E.r*ei,E.g*ei,E.b*ei,op,cut,fl,bs*2,bs,+M.bumpFY?-bs:bs,ns?texId(M.map,true):-1,ns?texId(M.roughMap,false):-1,ns?texId(M.metalMap,false):-1,ns?texId(M.emisMap,true):-1,ns?texId(M.bump,false):-1,.7*2*o.ty/o.h,1,0,0,0,0,0,0,0)}}
  }
  /* pictures; smaller ones when every worker would need too much memory */
  const nw=clamp((navigator.hardwareConcurrency||4)-1,1,16);let max=want.length*16*nw>1500?1024:2048;const tx=[];for(const t of want){const r=await readTex(t.url,max);tx.push(r?{w:r.w,h:r.h,px:r.px,srgb:t.srgb}:{w:1,h:1,px:new Uint8ClampedArray([255,255,255,255]),srgb:t.srgb})}if(!K().st)throw new Error('closed');
  for(let i=0;i<mats.length;i+=32){const t=mats[i+21];if(t>=0){const p=tx[t].px;let s=0,c=0;for(let j=0;j<p.length;j+=4*Math.max(1,Math.floor(p.length/40000))){s+=Math.pow((p[j]*.2126+p[j+1]*.7152+p[j+2]*.0722)/255,2.2);c++}mats[i+24]=Math.max(1e-4,s/c)}}
  /* lamps */
  const L=[],amb=[0,0,0],sky=[0,0,0],gnd=[0,0,0],add=(a,c,f)=>{a[0]+=c.r*f;a[1]+=c.g*f;a[2]+=c.b*f};if(st.amb)add(amb,st.amb.color,st.amb.intensity/Math.PI);
  for(const l of k.userObjects()){const R=k.info(l);if(R.kind!=='light'||!shown(l)||!(l.intensity>0))continue;if(l.isAmbientLight){add(amb,l.color,l.intensity/Math.PI);continue}if(l.isHemisphereLight){add(sky,l.color,l.intensity/Math.PI);add(gnd,l.groundColor,l.intensity/Math.PI);continue}
    const p=l.getWorldPosition(new T.Vector3()),d=(l.target?l.target.getWorldPosition(new T.Vector3()):new T.Vector3()).sub(p).normalize(),I=l.intensity,sz=clamp(R.light.size==null?.15:+R.light.size||0,0,1);if(!d.lengthSq())d.set(0,-1,0);
    const ty=l.isDirectionalLight?0:l.isSpotLight?2:1;L.push(ty,p.x,p.y,p.z,d.x,d.y,d.z,l.color.r*I,l.color.g*I,l.color.b*I,ty?Math.max(.004,sz*.5):Math.max(.0006,sz*.2),ty===2?Math.cos(l.angle):0,ty===2?Math.cos(l.angle*(1-l.penumbra)):0,ty?+l.distance||0:0,ty===1||+R.light.shadow?1:0,0)}
  for(const f of k.HOOK.lamps||[])for(const q of f())if(L.length<16*200)L.push(1,q.p.x,q.p.y,q.p.z,0,-1,0,q.c.r*q.i,q.c.g*q.i,q.c.b*q.i,q.r,0,0,0,1,0);
  const E=window.SupEnv3D?SupEnv3D.forRender(set,k.envCanvas):null,str=k.envI();
  return {geo:{n:at,pos:at===n?pos:pos.slice(0,at*9),nrm:at===n?nrm:nrm.slice(0,at*3),uv:anyUV?(at===n?uv:uv.slice(0,at*6)):null,mat:at===n?mat:mat.slice(0,at),col:col?(at===n?col:col.slice(0,at*3)):null},mats:Float32Array.from(mats.length?mats:new Array(32).fill(0)),lights:Float32Array.from(L.length?L:[0]),nl:L.length/16,tex:tx,texKey:want.map(t=>t.url.slice(0,40)+t.url.length+t.srgb).join('|')+'|'+(window.SupEnv3D?SupEnv3D.key(set):set.env)+'|'+[...amb,...sky,...gnd,str].join(),env:{px:E&&str>0?E.px:null,w:E?E.w:0,h:E?E.h:0,str,rot:E?E.rot:0,amb,sky,gnd},paint:want.some(t=>t.url.startsWith('paint:')),tris:at};
}
/* where the picture is taken from */
function shot(cam,w,h){
  const k=K(),T=k.T,st=k.st;cam.updateMatrixWorld(true);const e=cam.matrixWorld.elements,v=(i,s)=>{const a=[e[i]*s,e[i+1]*s,e[i+2]*s],l=Math.hypot(...a)||1;return a.map(q=>q/l)},ty=Math.tan(cam.fov*Math.PI/360)/(cam.zoom||1),R=k.info(cam)&&k.info(cam).cam;let lens=0,focus=5;
  if(R&&R.dof){focus=Math.max(.05,+R.focus||5);lens=Math.min(.014/(+R.fstop||2.8)*focus,.08)*2*focus*ty}
  return {ty,cam:[e[12],e[13],e[14],...v(0,1),...v(4,1),...v(8,-1),ty*w/h,ty,lens,focus,w,h]};
}

/* ---------------- one render ---------------- */
class Render{
  /* o: w,h,spp,err (stop where the noise is below),bounces,see (clear glass shows what is behind the picture),seed */
  constructor(o){this.o=o;this.w=o.w;this.h=o.h;this.tiles=[];const nx=Math.ceil(o.w/TS),ny=Math.ceil(o.h/TS);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)this.tiles.push({x:x*TS,y:y*TS,w:Math.min(TS,o.w-x*TS),h:Math.min(TS,o.h-y*TS),n:0,asked:0,busy:0,err:1,acc:null});this.nx=nx;this.ny=ny;
    /* a very large picture is made in bands, so the sums of the samples fit into memory */
    const per=Math.max(1,Math.floor(3.2e6/(o.w*TS)));this.bands=o.w*o.h>(o.bandPx||4.2e6)?Math.ceil(ny/(this.per=o.bandPx?Math.max(1,Math.floor(o.bandPx/(o.w*TS))):per)):1;if(this.bands<2)this.per=ny;this.res=null;this.t0=performance.now();this.spent=0;this.done=false}
  goal(t){return this.stopNow?Math.min(this.o.spp,2):t.ok?t.n:this.o.spp}
  async run(team,on){
    this.team=team;this.on=on||{};const {w,h}=this;this.res=this.res||new Float32Array(w*h*OUT);this.dead=false;
    for(let b=0;b<this.bands;b++){await this.band(b);if(this.dead)return false;if(this.o.clean!==false||this.bands>1)await this.tidy(b);if(this.dead)return false}
    if(this.o.clean===false&&this.bands===1)this.raw();this.done=true;return true;
  }
  band(b){
    const L=this.tiles.slice(b*this.per*this.nx,Math.min(this.tiles.length,(b+1)*this.per*this.nx)),cx=this.w/2,cy=(L[0].y+L[L.length-1].y+TS)/2;L.sort((p,q)=>Math.hypot(p.x+p.w/2-cx,p.y+p.h/2-cy)-Math.hypot(q.x+q.w/2-cx,q.y+q.h/2-cy));const tm=this.team;
    return new Promise((ok,no)=>{let open=0;const end=()=>{tm.more=null;tm.onfail=null;ok()};this.wake=()=>{if(this.dead){end();return}tm.feed();if(!open)end()};tm.onfail=(e)=>{tm.more=null;no(e)};
      const next=()=>{if(this.dead)return;let t=null;for(const q of L)if(!q.busy&&q.n<this.goal(q)&&(!t||q.n<t.n))t=q;if(!t)return;let k=t.n<4?2:t.n<16?4:t.n<64?8:16;const g=this.goal(t);k=Math.min(k,g-t.n);if(k&1)k++;t.busy=1;open++;const s0=t.n;
        tm.ask({t:'tile',x:t.x,y:t.y,w:t.w,h:t.h,s0,s1:s0+k}).then(a=>{open--;t.busy=0;if(this.dead){if(!open)end();return}if(t.acc){const c=t.acc;for(let i=0;i<c.length;i++)c[i]+=a[i]}else t.acc=a;t.n+=k;this.judge(t);if(this.on.tile)this.on.tile(t);tm.feed();if(!open)end()},no)};
      tm.more=next;tm.feed();if(!open)end()})}
  /* how much the two halves of the samples still differ, as the eye sees it */
  judge(t){const a=t.acc,n=t.w*t.h,hb=t.n/2,x=+K().st.set.exposure||1;let s=0;for(let i=0;i<n;i++){const o=i*S,c1=a[o+4]+a[o+5]+a[o+6],c0=a[o]+a[o+1]+a[o+2]-c1,l=(v)=>{v=Math.max(0,v*x/hb/3);return Math.sqrt(v/(1+v))},d=(l(c0)-l(c1))*.5,g0=a[o+14]-a[o+16],g1=a[o+16],e=g0>0&&g1>0?((a[o+15]-a[o+17])/g0-a[o+17]/g1)*.2:0;s+=d*d+e*e}t.err=Math.sqrt(s/n);const e=this.o.err;if(e>0&&t.n>=16&&t.err<e*(t.n<32?.7:1))t.ok=true}
  /* noise halves with four times the samples: that tells how many a tile will still take */
  progress(){let a=0,b=0;const {spp,err}=this.o;for(const t of this.tiles){const p=t.w*t.h,need=this.stopNow?Math.max(t.n,2):t.ok?t.n:!err?spp:t.n>=8?clamp(t.n*(t.err/err)**2*1.15,Math.min(spp,Math.max(16,t.n+4)),spp):Math.min(spp,48);b+=p*need;a+=p*Math.min(t.n,need)}return b?a/b:0}
  samples(){let s=0,p=0;for(const t of this.tiles){s+=t.w*t.h*t.n;p+=t.w*t.h}return s/p}
  /* means of a region, from the tiles it touches */
  region(x0,y0,w,h){const o=new Float32Array(w*h*IN),{nx}=this;for(let ty=Math.floor(y0/TS);ty<=Math.floor((y0+h-1)/TS);ty++)for(let tx=Math.floor(x0/TS);tx<=Math.floor((x0+w-1)/TS);tx++){const t=this.tiles[ty*nx+tx];if(!t.acc)continue;const m=t.mean&&t.meanN===t.n?t.mean:(t.meanN=t.n,t.mean=means(t.acc,t.w*t.h,t.n));const ax=Math.max(x0,t.x),bx=Math.min(x0+w,t.x+t.w);for(let y=Math.max(y0,t.y);y<Math.min(y0+h,t.y+t.h);y++){const s=((y-t.y)*t.w+ax-t.x)*IN;o.set(m.subarray(s,s+(bx-ax)*IN),((y-y0)*w+ax-x0)*IN)}}return o}
  async tidy(b){
    const {w,h}=this,last=b===this.bands-1,y0=b?this.cut:0,y1=last?h:Math.min(h,(b+1)*this.per*TS)-MG;this.cut=y1;const jobs=[],D=176;this.state='clean';if(this.on.state)this.on.state();let n=0;
    for(let y=y0;y<y1;y+=D)for(let x=0;x<w;x+=D){const cw=Math.min(D,w-x),ch=Math.min(D,y1-y);jobs.push([x,y,cw,ch])}
    const one=async([x,y,cw,ch])=>{
      /* where nothing is, there is nothing to clean */
      let calm=true;for(const t of this.tiles)if(t.x<x+cw&&t.x+t.w>x&&t.y<y+ch&&t.y+t.h>y&&(t.err>1e-7||!t.acc)){calm=false;break}if(calm){const m=this.region(x,y,cw,ch);for(let j=0;j<ch;j++)for(let i=0;i<cw;i++)plain(m,(j*cw+i)*IN,this.res,((y+j)*w+x+i)*OUT);n++;if(this.on.cleaned)this.on.cleaned(x,y,cw,ch,n/jobs.length);return}
      const ax=Math.max(0,x-MG),ay=Math.max(0,y-MG),bx=Math.min(w,x+cw+MG),by=Math.min(h,y+ch+MG),W=bx-ax,H=by-ay,d=this.region(ax,ay,W,H),r=await this.team.ask({t:'clean',w:W,h:H,data:d,k:this.o.strength||1,r:7},[d.buffer]);if(this.dead)return;for(let j=0;j<ch;j++){const s=((y+j-ay)*W+x-ax)*OUT;this.res.set(r.subarray(s,s+cw*OUT),((y+j)*w+x)*OUT)}n++;if(this.on.cleaned)this.on.cleaned(x,y,cw,ch,n/jobs.length)};
    this.team.more=null;let bad=null;this.team.onfail=(e)=>{bad=e};let i=0;const lane=async()=>{while(i<jobs.length&&!this.dead&&!bad)await one(jobs[i++])};await Promise.all(Array.from({length:Math.min(jobs.length,this.team.n+2)},lane));this.team.onfail=null;if(bad)throw bad;for(const t of this.tiles)t.mean=null;
    if(this.bands>1)for(const t of this.tiles)if(t.acc&&(last||t.y+t.h<=y1-MG)){this.haze(t);t.acc=null}this.state='';
  }
  raw(){const {w}=this;for(const t of this.tiles){if(!t.acc)continue;const m=means(t.acc,t.w*t.h,t.n);for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++)plain(m,(y*t.w+x)*IN,this.res,((t.y+y)*w+t.x+x)*OUT)}}
  /* fog of every pixel */
  haze(t){const w=this.w,o=this.fog||(this.fog=new Float32Array(w*this.h));for(let y=0;y<t.h;y++)for(let x=0;x<t.w;x++){const i=(y*t.w+x)*S,c=t.acc[i+19];o[(t.y+y)*w+t.x+x]=c>0?t.acc[i+18]/c:0}}
  fogOf(){for(const t of this.tiles)if(t.acc)this.haze(t);return this.fog}
  stop(){this.stopNow=true;if(this.wake)this.wake()}
  kill(){this.dead=true;if(this.team){this.team.cancel();this.team.more=null}if(this.wake)this.wake()}
}
/* the same as means() of the tracer, for the page itself */
function means(a,px,n){const z=new Float32Array(px*IN),hb=Math.floor(n/2),ha=n-hb,k1=1/n,ka=ha?1/ha:0,kb=hb?1/hb:ka;for(let i=0,p=0,q=0;i<px;i++,p+=S,q+=IN){const f=a[p+25],k=f>0?1/f:0,f2=a[p+26],two=f>f2&&f2>0,qa=two?1/(f-f2):0,qb=two?1/f2:0;for(let c=0;c<3;c++){z[q+c]=(a[p+c]-a[p+4+c])*ka;z[q+3+c]=hb?a[p+4+c]*kb:z[q+c];z[q+6+c]=k?a[p+7+c]*k:1;z[q+9+c]=a[p+10+c]*k}z[q+12]=a[p+13]*k;z[q+13]=a[p+19]*k1;const A=a[p+14]-a[p+16];z[q+14]=A>0?(a[p+15]-a[p+17])/A:1;z[q+15]=a[p+16]>0?a[p+17]/a[p+16]:z[q+14];if(!(A>0))z[q+14]=z[q+15];const la=.2126*a[p+7]+.7152*a[p+8]+.0722*a[p+9],nn=.6*a[p+10]+.64*a[p+11]+.48*a[p+12];z[q+16]=((la-a[p+20])*qa-a[p+20]*qb)*.5;z[q+17]=((nn-a[p+21])*qa-a[p+21]*qb)*.5;z[q+18]=((a[p+13]-a[p+22])*qa-a[p+22]*qb)*.5;z[q+19]=((a[p+19]-a[p+23])*ka-a[p+23]*kb)*.5;const ca=a[p+19]-a[p+23],cb=a[p+23];z[q+20]=ca>0?(a[p+3]-a[p+24])/ca:cb>0?a[p+24]/cb:1;z[q+21]=cb>0?a[p+24]/cb:z[q+20];z[q+22]=a[p+19]>0?a[p+18]/a[p+19]:0}return z}
const plain=(m,s,o,d)=>{for(let c=0;c<3;c++)o[d+c]=(m[s+c]+m[s+3+c])*.5;o[d+3]=(m[s+14]+m[s+15])*.5;o[d+4]=m[s+13];o[d+5]=(m[s+20]+m[s+21])*.5};

/* ---------------- developing: light values to a picture, with the tone curves of the studio ---------------- */
const s8=new Uint8ClampedArray(4097);for(let i=0;i<=4096;i++){const v=i/4096;s8[i]=Math.round(255*(v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055))}
const toS=(v)=>v<=0?0:v>=1?1:v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
const curve=(name,x)=>{
  const fit=(v)=>(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081);
  if(name==='none')return (r,g,b,o)=>{o[0]=r;o[1]=g;o[2]=b}; // like the studio: no curve, no exposure
  if(name==='soft')return (r,g,b,o)=>{r*=x;g*=x;b*=x;o[0]=r/(1+r);o[1]=g/(1+g);o[2]=b/(1+b)};
  if(name==='neutral'){const p=(v)=>{v=clamp((Math.log2(Math.max(v,1e-10))+12.47393)/16.500019,0,1);const a=v*v,b=a*a;return 15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232},w=(v)=>Math.pow(Math.max(0,v),2.2);
    return (r,g,b,o)=>{let R=(.6274*r+.3293*g+.0433*b)*x,G=(.0691*r+.9195*g+.0113*b)*x,B=(.0164*r+.088*g+.8956*b)*x;const a=p(.856627153315983*R+.0951212405381588*G+.0482516061458583*B),c=p(.137318972929847*R+.761241990602591*G+.101439036467562*B),d=p(.11189821299995*R+.0767994186031903*G+.811302368396859*B);R=w(1.1271005818144368*a-.11060664309660323*c-.016493938717834573*d);G=w(-.1413297634984383*a+1.157823702216272*c-.016493938717834257*d);B=w(-.14132976349843826*a-.11060664309660294*c+1.2519364065950405*d);o[0]=1.6605*R-.5876*G-.0728*B;o[1]=-.1246*R+1.1329*G-.0083*B;o[2]=-.0182*R-.1006*G+1.1187*B}}
  x/=.6;return (r,g,b,o)=>{r*=x;g*=x;b*=x;const a=fit(.59719*r+.35458*g+.04823*b),c=fit(.076*r+.90834*g+.01566*b),d=fit(.0284*r+.13383*g+.83777*b);o[0]=1.60475*a-.53108*c-.07367*d;o[1]=-.10208*a+1.10813*c-.00605*d;o[2]=-.00327*a-.07276*c+1.07602*d};
};
/* light that spills over from bright spots, at several widths */
function glow(res,w,h,from,amount){
  let cw=Math.max(1,w>>1),ch=Math.max(1,h>>1),cur=new Float32Array(cw*ch*3);for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){let r=0,g=0,b=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++){const o=(Math.min(h-1,y*2+j)*w+Math.min(w-1,x*2+i))*OUT;r+=res[o];g+=res[o+1];b+=res[o+2]}r/=4;g/=4;b/=4;const l=.299*r+.587*g+.114*b,k=clamp((l-from)/.01,0,1);const o=(y*cw+x)*3;cur[o]=r*k;cur[o+1]=g*k;cur[o+2]=b*k}
  const out=new Float32Array(w*h*3),wt=[1,.8,.6,.4,.2].map(f=>f+(1.2-f-f)*.4);
  for(let lv=0;lv<5;lv++){const rad=[3,5,7,9,11][lv],sg=rad/3*1.4,ke=[];let s=0;for(let i=-rad;i<=rad;i++){const v=Math.exp(-i*i/(2*sg*sg));ke.push(v);s+=v}const tmp=new Float32Array(cur.length),bl=new Float32Array(cur.length);
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)for(let c=0;c<3;c++){let v=0;for(let i=-rad;i<=rad;i++)v+=cur[(y*cw+clamp(x+i,0,cw-1))*3+c]*ke[i+rad];tmp[(y*cw+x)*3+c]=v/s}
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++)for(let c=0;c<3;c++){let v=0;for(let i=-rad;i<=rad;i++)v+=tmp[(clamp(y+i,0,ch-1)*cw+x)*3+c]*ke[i+rad];bl[(y*cw+x)*3+c]=v/s}
    const f=wt[lv]*amount;for(let y=0;y<h;y++){const v=clamp((y+.5)*ch/h-.5,0,ch-1),y0=v|0,y1=Math.min(ch-1,y0+1),fy=v-y0;for(let x=0;x<w;x++){const u=clamp((x+.5)*cw/w-.5,0,cw-1),x0=u|0,x1=Math.min(cw-1,x0+1),fx=u-x0,A=(y0*cw+x0)*3,B=(y0*cw+x1)*3,C=(y1*cw+x0)*3,D=(y1*cw+x1)*3,o=(y*w+x)*3;for(let c=0;c<3;c++)out[o+c]+=f*((bl[A+c]*(1-fx)+bl[B+c]*fx)*(1-fy)+(bl[C+c]*(1-fx)+bl[D+c]*fx)*fy)}}
    const nw=Math.max(1,cw>>1),nh=Math.max(1,ch>>1),nx=new Float32Array(nw*nh*3);for(let y=0;y<nh;y++)for(let x=0;x<nw;x++)for(let c=0;c<3;c++){let v=0;for(let j=0;j<2;j++)for(let i=0;i<2;i++)v+=bl[(Math.min(ch-1,y*2+j)*cw+Math.min(cw-1,x*2+i))*3+c];nx[(y*nw+x)*3+c]=v/4}cur=nx;cw=nw;ch=nh}
  return out;
}
/* o: exposure,tone,ground (how dark shadows on it are),back (canvas behind, or null),fog,fogColor,bloom */
function ink(res,w,h,o){
  const im=new ImageData(w,h),d=im.data,f=curve(o.tone,+o.exposure||1),t=[0,0,0],u=[0,0,0],gs=2*clamp(+o.ground||0,0,1),bk=o.back?o.back.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data:null,B=o.bloom,fc=o.fogColor||[0,0,0];
  for(let i=0,n=w*h;i<n;i++){const p=i*OUT,q=i*4,cv=clamp(res[p+4],0,1),so=clamp(res[p+5],0,1);let r=0,g=0,b=0,a=0;
    if(cv>.0005){const k=1/cv;let lr=res[p]*k,lg=res[p+1]*k,lb=res[p+2]*k;if(B){lr+=B[i*3];lg+=B[i*3+1];lb+=B[i*3+2]}f(lr,lg,lb,t);t[0]=toS(t[0]);t[1]=toS(t[1]);t[2]=toS(t[2]);if(o.fog){const z=o.fog[i];t[0]+=(fc[0]-t[0])*z;t[1]+=(fc[1]-t[1])*z;t[2]+=(fc[2]-t[2])*z}const m=so>=.999?1:Math.max(so,t[0],t[1],t[2]);r=t[0]*cv;g=t[1]*cv;b=t[2]*cv;a=cv*m}
    const sh=gs&&res[p+3]<.9995?1-Math.pow(Math.max(0,res[p+3]),gs):0;let x=0,y=0,z=0;
    if(B&&cv<1){const lr=B[i*3],lg=B[i*3+1],lb=B[i*3+2];if(lr+lg+lb>.002){f(lr,lg,lb,u);x=toS(u[0])*(1-cv);y=toS(u[1])*(1-cv);z=toS(u[2])*(1-cv)}}
    if(bk){const k=(1-a)*(1-sh)/255,X=bk[q]*k,Y=bk[q+1]*k,Z=bk[q+2]*k;d[q]=(r+X+x*(1-X))*255+.5;d[q+1]=(g+Y+y*(1-Y))*255+.5;d[q+2]=(b+Z+z*(1-Z))*255+.5;d[q+3]=255;continue}
    if(x+y+z>0){r+=x;g+=y;b+=z;a+=Math.max(x,y,z)*(1-a)}

    const A=a+(1-a)*sh;if(A>.0015){const k=255/A;d[q]=r*k+.5;d[q+1]=g*k+.5;d[q+2]=b*k+.5;d[q+3]=A*255+.5}}
  return im;
}
function develop(res,w,h,o,out){const c=out||document.createElement('canvas');if(c.width!==w||c.height!==h){c.width=w;c.height=h}c.getContext('2d').putImageData(ink(res,w,h,o),0,0);return c}

/* ---------------- what the scene asks for ---------------- */
const isClear=(set)=>!!+set.transparent||set.bg==='none'||(set.placeBg!=='keep'&&set.bg!=='color');
/* the background alone, drawn by the studio itself */
function backdrop(w,h){const st=K().st,off=[];for(const o of st.root.children)if(o.visible){o.visible=false;off.push(o)}const g=st.ground.visible,f=st.floor.visible;st.ground.visible=st.floor.visible=false;const s=st.set,b=s.bloom,a=s.ao;s.bloom=0;s.ao=0;try{return K().renderImage(w,h,false)}finally{for(const o of off)o.visible=true;st.ground.visible=g;st.floor.visible=f;s.bloom=b;s.ao=a}}
const Q={draft:{l:'Draft',spp:16,err:.03,b:5},good:{l:'Good',spp:128,err:.012,b:8},best:{l:'Best',spp:512,err:.005,b:12}};
const view=()=>{const st=K().st;return (+st.set.useCam&&K().sceneCam())||st.cam};
function setup(o){ // the settings the tracer needs
  const st=K().st,set=st.set,s=shot(o.cam||view(),o.w,o.h),x=+set.exposure||1,see=o.clear||set.bg!=='env'||set.env==='studio';return {cam:s.cam,ty:s.ty,see,opts:[o.bounces||8,see?1:0,0,5/x,+set.ground&&!+set.floor&&!o.noGround?1:0,st.ground.position.y,o.seed||1,+set.fog>0?+set.fog*.08:0,.95]}}
/* pictures and surroundings go over again only when they changed */
async function give(tm,sc){const keep=tm.texKey===sc.texKey&&!sc.paint;tm.texKey=null;await tm.scene(sc,keep);tm.texKey=sc.texKey}
/* from the scene to a finished picture without a window, for animations and tests */
async function still(o,on){
  const v=setup(o),sc=await gather({w:o.w,h:o.h,ty:v.ty}),tm=await getTeam();await give(tm,sc);tm.view(v);const r=new Render(Object.assign({see:v.see},o));if(o.signal)o.signal.r=r;if(r.dead)return null;const good=await r.run(tm,on);if(!good)return null;return {r,sc};
}
function finish(r,o){ // o.clear, o.back
  const set=K().st.set,B=+set.bloom?glow(r.res,r.w,r.h,+set.bloomT||.85,+set.bloomS||.6):null,fog=+set.fog>0?r.fogOf():null;let fc=null;if(fog){const c=new (K().T.Color)(set.bg==='color'?set.bgColor:'#9aa4b0');const h=c.getHex(K().T.SRGBColorSpace);fc=[(h>>16)/255,(h>>8&255)/255,(h&255)/255]}
  return develop(r.res,r.w,r.h,{exposure:set.exposure,tone:set.tone,ground:+set.ground&&!+set.floor?set.groundOp:0,back:o.back,fog,fogColor:fc,bloom:B},o.out);
}

/* ---------------- the window ---------------- */
let W=null;
const prefs=()=>{const d={q:'good',spp:256,b:8,clean:1,strength:1,scale:1};try{const o=JSON.parse(localStorage.getItem(LSK)||'{}');if(Q[o.q]||o.q==='own')d.q=o.q;for(const [k,a,b] of [['spp',2,8192],['b',1,32],['strength',.3,3],['scale',.25,4]])if(isFinite(o[k]))d[k]=clamp(+o[k],a,b);d.clean=o.clean===0?0:1}catch(e){}return d},keepPrefs=()=>{try{localStorage.setItem(LSK,JSON.stringify(W.o))}catch(e){}};
const time=(s)=>s<1?'less than a second':s<90?Math.round(s)+' s':s<5400?Math.round(s/60)+' min':(s/3600).toFixed(1)+' h';
const sizeNow=()=>{const [w,h]=K().outSize(),k=W?W.o.scale:1;return [clamp(Math.round(w*k),16,8192),clamp(Math.round(h*k),16,8192)]};
function open(){
  const k=K(),st=k&&k.st;if(!st||W)return;if(k.extExit)k.extExit(true);k.beforeShot&&k.beforeShot();if(st.playing){st.playing=false;k.syncTime()}
  const el=document.createElement('div');el.className='s3-rw';el.setAttribute('role','dialog');el.setAttribute('aria-label','High-quality render');const ico=k.ico;W={el,o:prefs(),z:0,px:0,py:0,anim:false,from:0,to:Math.max(0,(+st.set.frames||1)-1)};
  el.innerHTML=`<div class="rw-top"><b>${ico('aperture')} High-quality render</b><div class="rw-bar" role="progressbar" aria-label="Progress"><i></i></div><span class="rw-st"></span><button class="s3b s3pri" data-r="go">${ico('play')}<span>Render</span></button><div class="s3-dd"><button class="s3b" data-r="save" disabled>${ico('download')} Save</button><div class="s3-menu right"><button data-s="png">Picture (.png)</button><button data-s="hdr">Light values (.hdr)</button></div></div><button class="s3b s3pri" data-r="place" disabled title="Puts this picture on the canvas as a 3D layer you can open again">${ico('check')} Place on canvas</button><button class="s3b" data-r="x" title="Close (Esc)">${ico('x')}</button></div>
   <div class="rw-main"><div class="rw-view"><canvas></canvas><div class="rw-zoom"><button data-z="fit">Fit</button><button data-z="1">100%</button><output></output></div></div><div class="rw-side s3-props"></div></div>`;
  st.win.appendChild(el);st.paused=true;W.cv=el.querySelector('.rw-view canvas');const q=(s)=>el.querySelector(s);q('[data-r=x]').onclick=close;q('[data-r=go]').onclick=()=>W.run?halt():go();q('[data-r=place]').onclick=place;q('[data-r=save]').onclick=(e)=>{e.stopPropagation();q('.rw-top .s3-dd').classList.toggle('open')};el.addEventListener('pointerdown',(e)=>{if(!e.target.closest('.rw-top .s3-dd'))q('.rw-top .s3-dd').classList.remove('open')});
  q('[data-s=png]').onclick=()=>{q('.rw-top .s3-dd').classList.remove('open');if(W.pic)W.pic.toBlob(b=>K().download(b,'supreme-render.png'))};q('[data-s=hdr]').onclick=()=>{q('.rw-top .s3-dd').classList.remove('open');saveHDR()};
  el.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>zoom(b.dataset.z==='fit'?0:1));const v=q('.rw-view');v.addEventListener('wheel',(e)=>{e.preventDefault();const r=v.getBoundingClientRect(),z0=scaleNow(),z=clamp(z0*Math.exp(-e.deltaY*(e.deltaMode===1?33:1)*(e.ctrlKey?.01:.0015)),.05,16),x=e.clientX-r.left-r.width/2-W.px,y=e.clientY-r.top-r.height/2-W.py;W.px+=x-x*z/z0;W.py+=y-y*z/z0;W.z=z;fit()},{passive:false});
  v.addEventListener('pointerdown',(e)=>{if(e.target.closest('button')||e.button>1)return;v.setPointerCapture(e.pointerId);const s=[e.clientX-W.px,e.clientY-W.py];if(!W.z)W.z=scaleNow();const mv=(m)=>{W.px=m.clientX-s[0];W.py=m.clientY-s[1];fit()},up=()=>{v.removeEventListener('pointermove',mv);v.removeEventListener('pointerup',up);v.removeEventListener('pointercancel',up)};v.addEventListener('pointermove',mv);v.addEventListener('pointerup',up);v.addEventListener('pointercancel',up)});v.addEventListener('dblclick',()=>zoom(W.z?0:1));
  W.key=(e)=>{if(!W)return;const inp=e.target.closest&&e.target.closest('input,select,textarea');if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}if(!inp||!inp.matches('input[type=number],input[type=text],textarea')){if(!e.ctrlKey&&!e.metaKey&&e.key==='Enter'&&!W.run&&!(e.target.tagName==='BUTTON')){e.preventDefault();go()}}e.stopImmediatePropagation()};window.addEventListener('keydown',W.key,true);W.ro=new ResizeObserver(()=>{if(W)requestAnimationFrame(()=>W&&fit())});W.ro.observe(v);
  preview();side();fit();status('Ready');q('[data-r=go]').focus();
}
const scaleNow=()=>{if(W.z)return W.z;const r=W.el.querySelector('.rw-view').getBoundingClientRect();return Math.min((r.width-40)/W.cv.width,(r.height-40)/W.cv.height,1)};
function zoom(z){W.z=z;W.px=W.py=0;fit()}
function fit(){const z=scaleNow(),c=W.cv;c.style.width=c.width*z+'px';c.style.height=c.height*z+'px';c.style.transform=`translate(calc(-50% + ${W.px}px),calc(-50% + ${W.py}px))`;c.style.imageRendering=z>2?'pixelated':'auto';W.el.querySelector('.rw-zoom output').textContent=Math.round(z*100)+'%'}
function preview(){const [w,h]=sizeNow(),k=Math.min(1,1600/Math.max(w,h)),c=W.cv;W.clear=isClear(K().st.set);let im=null;try{im=K().renderImage(Math.max(1,Math.round(w*k)),Math.max(1,Math.round(h*k)),W.clear)}catch(e){console.warn(e)}c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';if(im)g.drawImage(im,0,0,w,h);c.classList.toggle('clear',W.clear);W.quick=im;W.pic=null;buttons()}
function status(t,p){if(!W)return;W.el.querySelector('.rw-st').textContent=t;if(p!=null){W.el.querySelector('.rw-bar i').style.width=(p*100).toFixed(1)+'%';W.el.querySelector('.rw-bar').setAttribute('aria-valuenow',Math.round(p*100))}}
function buttons(){const q=(s)=>W.el.querySelector(s),r=!!W.run;q('[data-r=go] span').textContent=r?(W.anim?'Stop':'Stop here'):W.pic&&!W.anim?'Render again':W.anim?'Render animation':'Render';q('[data-r=go]').title=r?(W.anim?'Stops; nothing is added to the timeline':'Finishes with the samples made so far'):'Enter';q('[data-r=go]').classList.toggle('s3pri',!r&&!W.pic);q('[data-r=place]').disabled=q('[data-r=save]').disabled=r||!W.pic;W.el.querySelectorAll('.rw-side [data-lock]').forEach(e=>e.disabled=r)}
function side(){
  const k=K(),st=k.st,s=st.set,o=W.o,el=W.el.querySelector('.rw-side'),fld=k.fld,[w,h]=sizeNow(),q=o.q==='own'?null:Q[o.q];
  el.innerHTML=`<div class="s3-seg rw-seg"><button data-an="0" class="${W.anim?'':'on'}" data-lock>One picture</button><button data-an="1" class="${W.anim?'on':''}" data-lock>Animation</button></div>
  ${W.anim?`<div class="s3-sec">Frames</div>${fld('From, to',`<input type="number" id="rwF" min="1" max="${st.set.frames}" value="${W.from+1}" data-lock style="width:62px"> – <input type="number" id="rwT" min="1" max="${st.set.frames}" value="${W.to+1}" data-lock style="width:62px">`)}<div class="s3-note">Every frame is rendered this way and lands in the timeline.</div>`:''}
  <div class="s3-sec">Quality</div><div class="s3-seg rw-seg">${Object.entries(Q).map(([a,v])=>`<button data-q="${a}" class="${o.q===a?'on':''}" data-lock>${v.l}</button>`).join('')}<button data-q="own" class="${o.q==='own'?'on':''}" data-lock>Custom</button></div>
  ${o.q==='own'?fld('Samples',`<input type="number" id="rwN" min="2" max="8192" step="2" value="${o.spp}" data-lock title="Rays of light per pixel. Twice as many take twice as long">`)+fld('Light bounces',`<input type="number" id="rwB" min="1" max="32" value="${o.b}" data-lock title="How often light may bounce on before it is let go">`):`<div class="s3-note">${{draft:'A quick look at light and shadow.',good:'Clean enough for most pictures.',best:'For the final picture. Takes about four times as long as Good.'}[o.q]}</div>`}
  ${fld('Clean up noise',`<label class="s3ck" title="Removes the grain that is left and keeps edges and textures sharp"><input type="checkbox" id="rwC" ${o.clean?'checked':''} data-lock> on</label>${o.clean?`<input type="range" id="rwS" min="0.3" max="3" step="0.05" value="${o.strength}" data-lock title="How strongly">`:''}`)}
  ${fld('Size',`<select id="rwZ" data-lock>${[[.25,'¼'],[.5,'½'],[1,'Full'],[1.5,'1½ ×'],[2,'2 ×'],[3,'3 ×'],[4,'4 ×']].map(([v,l])=>`<option value="${v}" ${o.scale===v?'selected':''}>${l}</option>`).join('')}</select><output class="rw-sz">${w} × ${h}</output>`)}
  ${fld('Background',`<select id="rwG" data-lock><option value="auto" ${W.clear?'selected':''}>Objects over my canvas</option><option value="keep" ${W.clear?'':'selected'}>With the 3D background</option></select>`)}
  <div class="s3-sec">Develop</div><div class="s3-note">These also work on the finished picture.</div>
  ${fld('Exposure',`<input type="range" id="rwE" min="0.2" max="3" step="0.02" value="${s.exposure}">`)}
  ${fld('Tone',`<select id="rwO"><option value="aces" ${!['neutral','soft','none'].includes(s.tone)?'selected':''}>Filmic (punchy)</option><option value="neutral" ${s.tone==='neutral'?'selected':''}>Neutral (true colors)</option><option value="soft" ${s.tone==='soft'?'selected':''}>Soft</option><option value="none" ${s.tone==='none'?'selected':''}>None</option></select>`)}
  ${fld('Glow',`<label class="s3ck"><input type="checkbox" id="rwL" ${+s.bloom?'checked':''}> on</label>${+s.bloom?`<input type="range" id="rwLS" min="0" max="2.5" step="0.05" value="${s.bloomS}" title="Strength">`:''}`)}
  ${+s.ground&&!+s.floor?fld('Ground shadow',`<input type="range" id="rwD" min="0" max="1" step="0.02" value="${s.groundOp}">`):''}
  <div class="rw-info"></div>`;
  const $=(i)=>el.querySelector('#'+i),on=(i,f,ev)=>{const e=$(i);if(e)e[ev||'onchange']=()=>f(e)},num=(e)=>clamp(Math.round(+e.value||0),+e.min,+e.max);
  el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{o.q=b.dataset.q;keepPrefs();side();buttons()});el.querySelectorAll('[data-an]').forEach(b=>b.onclick=()=>{W.anim=b.dataset.an==='1';side();buttons()});
  on('rwN',e=>{o.spp=num(e)+num(e)%2;e.value=o.spp;keepPrefs()});on('rwB',e=>{o.b=num(e);e.value=o.b;keepPrefs()});on('rwC',e=>{o.clean=e.checked?1:0;keepPrefs();side();again()});on('rwS',e=>{o.strength=+e.value;keepPrefs();again()});on('rwZ',e=>{o.scale=+e.value;keepPrefs();preview();side();zoom(0)});
  on('rwG',e=>{s.placeBg=e.value;if(e.value==='keep'){if(s.bg==='none')s.bg='env';s.transparent=0}else if(s.bg==='color')s.bg='env';k.applySettings();k.commit('Background');preview();side()});on('rwF',e=>{W.from=Math.min(num(e)-1,W.to);e.value=W.from+1});on('rwT',e=>{W.to=Math.max(num(e)-1,W.from);e.value=W.to+1});
  let r=0;const dev=()=>{if(!r)r=setTimeout(()=>{r=0;if(W){k.applySettings();if(W.done)develop1();else if(!W.run)preview()}},60)};
  on('rwE',e=>{s.exposure=+e.value;dev()},'oninput');on('rwLS',e=>{s.bloomS=+e.value;dev()},'oninput');on('rwD',e=>{s.groundOp=+e.value;dev()},'oninput');for(const i of ['rwE','rwLS','rwD'])on(i,()=>{dev();k.commit('Develop')});on('rwO',e=>{s.tone=e.value;dev();k.commit('Develop')});on('rwL',e=>{s.bloom=e.checked?1:0;dev();k.commit('Develop');side()});info();buttons();
}
function info(){if(!W)return;const e=W.el.querySelector('.rw-info');if(e)e.textContent=W.sc?`${W.sc.tris.toLocaleString()} triangles · ${W.done?Math.round(W.done.samples()):0} samples per pixel on average · ${time(W.took||0)}`:''}
const planOf=()=>{const o=W.o,q=o.q==='own'?{spp:o.spp,err:0,b:o.b}:Q[o.q];return {spp:q.spp,err:q.err,bounces:q.b,clean:!!o.clean,strength:o.strength}};
async function go(){
  if(!W||W.run)return;if(W.anim)return film();const me=W,[w,h]=sizeNow(),run=W.run={};W.done=null;preview();buttons();const p=planOf();status('Reading the scene…',0);let tick=0;
  try{
    if(w*h>4e7)throw new Error('That is more than 40 million pixels. Choose a smaller size');const v=setup({w,h,bounces:p.bounces,clear:W.clear}),sc=await gather({w,h,ty:v.ty});if(W!==me||W.run!==run)return;if(!sc.tris)throw new Error('There is nothing to render yet');W.sc=sc;status('Starting…');const tm=await getTeam();if(W!==me||W.run!==run)return;
    W.back=W.clear?null:backdrop(w,h);await give(tm,sc);if(W!==me||W.run!==run)return;tm.view(v);const r=run.r=new Render(Object.assign({w,h,see:v.see},p)),t0=performance.now(),g=W.cv.getContext('2d');run.t0=t0;
    const look=()=>{const a=r.progress(),t=(performance.now()-t0)/1000;if(r.state==='clean')status('Cleaning up noise…',1);else status(r.stopNow?'Finishing…':a>.02&&t>1.5?`${Math.floor(a*100)}% · about ${time(t/a*(1-a))} left`:`${Math.floor(a*100)}%`,a)};tick=setInterval(()=>{if(W===me)look()},250);
    const S1=K().st.set,opt=()=>({exposure:S1.exposure,tone:S1.tone,ground:+S1.ground&&!+S1.floor?S1.groundOp:0});
    const good=await r.run(tm,{state:look,tile:(t)=>{if(W!==me||me.cv.width!==w)return;const m=means(t.acc,t.w*t.h,t.n),a=new Float32Array(t.w*t.h*OUT);for(let i=0;i<t.w*t.h;i++)plain(m,i*IN,a,i*OUT);bit(g,a,t.x,t.y,t.w,t.h,opt())},cleaned:(x,y,cw,ch)=>{if(W!==me||me.cv.width!==w)return;const a=new Float32Array(cw*ch*OUT);for(let j=0;j<ch;j++){const s=((y+j)*w+x)*OUT;a.set(r.res.subarray(s,s+cw*OUT),j*cw*OUT)}bit(g,a,x,y,cw,ch,opt())}});
    if(!good||W!==me)return;W.took=(performance.now()-t0)/1000;W.done=r;develop1();status('Done in '+time(W.took),1);info();
  }catch(e){if(W===me&&e.message!=='closed'){console.warn(e);fail(e)}}finally{clearInterval(tick);if(W===me&&W.run===run){W.run=null;buttons()}letGo(60000)}
}
const fail=(e)=>{const m=e.message==='memory'?'The scene needs more memory than this device gives. Close other tabs, or make its textures or its point count smaller':e.message||'The render stopped';if(team){team.stop();team=null}status(m,0);K().toast(m)};
/* one tile on the screen while the render runs */
function bit(g,a,x,y,w,h,o){let back=null;if(W.back){back=document.createElement('canvas');back.width=w;back.height=h;back.getContext('2d').drawImage(W.back,x,y,w,h,0,0,w,h)}g.putImageData(ink(a,w,h,Object.assign(o,{back})),x,y)}
function develop1(){if(!W||!W.done)return;const c=finish(W.done,{back:W.back});W.pic=c;const g=W.cv.getContext('2d');if(W.cv.width!==c.width||W.cv.height!==c.height){W.cv.width=c.width;W.cv.height=c.height;fit()}g.clearRect(0,0,c.width,c.height);g.drawImage(c,0,0);buttons()}
/* the noise filter was changed: only that part again */
async function again(){if(!W||!W.done||W.run||W.done.bands>1)return;const me=W,r=W.done;W.run={r};buttons();try{const tm=await getTeam();r.team=tm;r.o.clean=!!W.o.clean;r.o.strength=W.o.strength;r.on={};r.dead=false;if(r.o.clean){status('Cleaning up noise…');await r.tidy(0)}else r.raw();if(W!==me)return;develop1();status('Done',1)}catch(e){if(W===me)fail(e)}finally{if(W===me){W.run=null;buttons()}letGo(60000)}}
function halt(){const r=W.run&&W.run.r;if(W.anim){W.run.off=true;if(r)r.kill();return}if(r)r.stop();else{W.run=null;buttons();status('Ready',0)}}
async function film(){
  const me=W,run=W.run={},k=K(),st=k.st,p=planOf(),a=W.from,b=W.to,n=b-a+1,[w,h]=k.outSize();buttons();let i=0;const t0=performance.now(),box={};Object.defineProperty(box,'r',{set(v){run.r=v;if(run.off)v.kill()/* stopped while the scene was still being read */}});
  const frame=async()=>{if(run.off||W!==me)return null;const o=await still(Object.assign({w,h,clear:true,signal:box},p),{tile:null});if(!o||run.off||W!==me)return null;const c=finish(o.r,{back:null});i++;const g=me.cv.getContext('2d');if(me.cv.width!==w){me.cv.width=w;me.cv.height=h;me.cv.classList.add('clear');fit()}g.clearRect(0,0,w,h);g.drawImage(c,0,0);const t=(performance.now()-t0)/1000;status(`Frame ${i} of ${n}${i<n?` · about ${time(t/i*(n-i))} left`:''}`,i/n);return c};
  status(`Frame 1 of ${n}…`,0);
  try{const ok=await k.renderToTimeline({frame,from:a,to:b,before:()=>{if(W===me)close()}});if(!ok&&W===me)status('Stopped',0)}catch(e){if(W===me&&e.message!=='closed'){console.warn(e);fail(e)}}finally{if(W===me){W.run=null;buttons()}letGo(20000)}
}
async function place(){if(!W||!W.pic)return;const c=W.pic,k=K();close();await k.placeLayer({beauty:c});k.closeStudio()}
function saveHDR(){const r=W&&W.done;if(!r||!window.SupEnv3D)return;const n=r.w*r.h,rgb=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++)rgb[i*3+c]=Math.max(0,r.res[i*OUT+c]);K().download(new Blob([SupEnv3D.writeHDR({w:r.w,h:r.h,rgb})],{type:'image/vnd.radiance'}),'supreme-render.hdr')}
function close(){if(!W)return;const w=W;W=null;if(w.run){w.run.off=true;if(w.run.r)w.run.r.kill()}window.removeEventListener('keydown',w.key,true);w.ro.disconnect();w.el.remove();const st=K()&&K().st;if(st)st.paused=false;letGo(8000)}

const css=document.createElement('style');css.textContent=`#s3dWin .s3-rw{position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;background:var(--bg,#141417)}
#s3dWin .rw-top{display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--chrome,#1b1c20);border-bottom:1px solid var(--edge,#2b2d33);flex:none}#s3dWin .rw-top b{display:flex;align-items:center;gap:6px;white-space:nowrap}
#s3dWin .rw-bar{flex:1;min-width:60px;height:6px;border-radius:min(var(--rad,0px),3px);background:var(--well,#0f0f12);overflow:hidden}#s3dWin .rw-bar i{display:block;height:100%;width:0;background:var(--acc,#4f7cff);transition:width .2s}
#s3dWin .rw-st{color:var(--dim,#9a9aa5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:46%;font-variant-numeric:tabular-nums}
#s3dWin .rw-main{flex:1;display:flex;min-height:0}#s3dWin .rw-view{flex:1;position:relative;overflow:hidden;min-width:0;background:#0d0e11;cursor:grab;touch-action:none}#s3dWin .rw-view:active{cursor:grabbing}
#s3dWin .rw-view canvas{position:absolute;left:50%;top:50%;box-shadow:0 0 0 1px #0008}#s3dWin .rw-view canvas.clear{background:repeating-conic-gradient(#94959b 0 25%,#808187 0 50%) 0 0/16px 16px}
#s3dWin .rw-zoom{position:absolute;left:10px;bottom:10px;display:flex;align-items:center;gap:4px;background:rgba(20,21,26,.85);border:1px solid rgba(255,255,255,.1);padding:3px 6px}#s3dWin .rw-zoom button{background:transparent;border:0;padding:4px 7px;cursor:pointer}#s3dWin .rw-zoom button:hover{color:#fff;background:var(--btnH,#2f3037)}#s3dWin .rw-zoom output{min-width:40px;text-align:right;color:var(--dim,#9a9aa5)}
#s3dWin .rw-side{width:290px;flex:none;border-left:1px solid var(--edge,#2b2d33);background:var(--panel,#18191d)}#s3dWin .rw-seg{display:flex;margin:4px 0 6px}#s3dWin .rw-seg button{flex:1;justify-content:center;padding:6px 4px}#s3dWin .rw-side .s3-note{margin:4px 0 8px}#s3dWin .rw-sz{color:var(--dim,#9a9aa5);white-space:nowrap}#s3dWin .rw-info{margin-top:14px;color:var(--dim,#9a9aa5);line-height:1.5}
#s3dWin .rw-top .s3-menu{min-width:170px}@media(max-width:760px){#s3dWin .rw-main{flex-direction:column}#s3dWin .rw-side{width:auto;max-height:45%;border-left:0;border-top:1px solid var(--edge,#2b2d33)}#s3dWin .rw-top{flex-wrap:wrap}}`;document.head.appendChild(css);
window.SupRender3D={open,close,get w(){return W},still,finish,gather,setup,Render,getTeam,letGo,develop,curve,toS,means,glow,backdrop,Q,isClear,go,view};
})();
