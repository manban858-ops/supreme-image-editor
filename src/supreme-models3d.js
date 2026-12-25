/* Supreme ready-made models — free packs that are opened only when wanted, and real pictures of everything the library holds.
   A pack is one file in src/models: SupPacks.add(name, text), text = base64 of a deflated block: a list in JSON, then the points of all its models.
   Needs window.Sup3DKit. Exposes window.SupPacks (used by the pack files) and window.SupModels3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,BASE='src/models/',clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),uid=()=>K().T.MathUtils.generateUUID();
/* ---------------- opening a pack ---------------- */
const raw=Object.create(null),wait=Object.create(null),open=Object.create(null);
let IDX=null;
/* the text of a file: kept in the page itself (the version that is one single file) or fetched when needed */
function text(id){
  const el=document.querySelector('script[data-pack="'+id+'"]');if(el)return Promise.resolve(el.textContent.trim());if(raw[id])return Promise.resolve(raw[id]);if(wait[id])return wait[id].p;
  const w=wait[id]={};w.p=new Promise((ok,no)=>{w.ok=ok;w.no=no});const s=document.createElement('script');s.src=(id.startsWith('bin/')?'src/':BASE)+id+'.js';s.onerror=()=>{delete wait[id];s.remove();w.no(new Error('That part of the library could not be loaded. Check your connection.'))};s.onload=()=>s.remove();document.head.appendChild(s);return w.p;
}
async function inflate(b64){
  const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<u.length;i++)u[i]=bin.charCodeAt(i);
  if(window.DecompressionStream)try{return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer())}catch(e){}
  const z=await K().xload('libs/fflate.module.js');return z.inflateSync(u);
}
/* columns of numbers, high bytes first, then low bytes: that packs better */
function reader(u,o){return {u8(n){const a=u.subarray(o,o+n);o+=n;return a},u16(n){const a=new Uint16Array(n);for(let i=0;i<n;i++)a[i]=u[o+i]<<8|u[o+n+i];o+=2*n;return a}}}
const un=(v)=>(v>>>1)^-(v&1);
function unpackFile(u){const n=u[0]|u[1]<<8|u[2]<<16|u[3]<<24,head=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n)));return {head,r:reader(u,4+n)}}
function readMesh(r,p){
  const t=p.t*3,n=p.n,D=r.u16(t),idx=new Uint16Array(t),pos=new Float32Array(n*3),uv=new Float32Array(n*2),weld=new Uint32Array(n);let hw=0;for(let i=0;i<t;i++){const v=hw-D[i];idx[i]=v;if(v===hw)hw++}
  for(let k=0;k<3;k++){const a=r.u16(n);let v=0;for(let i=0;i<n;i++){v+=un(a[i]);pos[i*3+k]=p.o[k]+v/16383*p.s}}
  for(let k=0;k<2;k++){const a=r.u16(n);let v=0;for(let i=0;i<n;i++){v+=un(a[i]);uv[i*2+k]=k?1-v/4095:v/4095}}
  const w=r.u16(n);for(let i=0;i<n;i++)weld[i]=i-w[i];const g={pos,uv,idx,weld};
  if(p.k){const J=[0,1,2,3].map(()=>r.u8(n)),W=[1,2,3].map(()=>r.u8(n)),I=new Array(n*4),V=new Array(n*4);for(let i=0;i<n;i++){let s=255;for(let k=0;k<4;k++){I[i*4+k]=J[k][i];if(k){V[i*4+k]=Math.round(W[k-1][i]/255*1e4)/1e4;s-=W[k-1][i]}}V[i*4]=Math.round(s/255*1e4)/1e4}g.skin={idx:I,wt:V}}
  return g;
}
/* files that hold something else than models (the moves) are read by who asks */
const file=(id)=>text(id).then(inflate).then(unpackFile);
/* The programs that some features need (src/bin) as {name: {b: bytes, t: type}}. They are the page's own files, because claude.ai lets a page fetch
   nothing from anywhere else. say(part) hears how much of a large one has come. far: where they can be had if they are not here (the version in one file). */
async function bin(id,say,far){
  if(/^(ai-|pose-)/.test(id)&&window.SupNoAI)window.SupNoAI.stop(); // everything AI is removed: none of it is loaded
  let s=null;if(document.querySelector('script[data-pack="bin/'+id+'"]'))s=await text('bin/'+id);
  if(!s)try{const r=await fetch('src/bin/'+id+'.js');if(!r.ok)throw new Error(r.status);const all=+(SIZE[id]||0);let t='';if(r.body&&r.body.getReader){const R=r.body.getReader(),D=new TextDecoder();let n=0;for(;;){const {done,value}=await R.read();if(done)break;n+=value.length;t+=D.decode(value,{stream:true});if(say)say(Math.min(1,n/(all||n*2)))}t+=D.decode()}else t=await r.text();const a=t.indexOf('","'),b=t.lastIndexOf('")');if(!/^SupPacks\.add\(/.test(t)||a<0||b<a)throw new Error('not a pack');s=t.slice(a+3,b)}catch(e){if(!far)s=await text('bin/'+id);else{const O={};let i=0;for(const n of far.names){const r=await fetch(far.url+n);if(!r.ok)throw new Error('This part could not be loaded. Check your connection.');O[n]={b:new Uint8Array(await r.arrayBuffer()),t:/\.wasm$/.test(n)?'application/wasm':/\.js$/.test(n)?'text/javascript':'application/octet-stream'};if(say)say(++i/far.names.length)}return O}}
  const {head,r}=unpackFile(await inflate(s)),O={};delete raw['bin/'+id];delete wait['bin/'+id];for(const [n,l,t] of head.files)O[n]={b:r.u8(l),t};if(say)say(1);return O;
}
const SIZE={'pose-wasm':2445780,'pose-data':3140392,'pose-net':8020775,'ai-face':1751566,'ai-u2netp':2837400,'ai-sr-photo':3038590,'ai-sr-art':1553332,'ai-depth':18244603};
function pack(id){
  if(open[id])return open[id];if(id==='nature')return open[id]=Promise.resolve(window.SupNature3D?SupNature3D.pack():{id,models:[],by:''});
  const p=file(id).then(({head,r})=>{for(const m of head.models)for(const q of m.m)q.g=readMesh(r,q);head.tex=head.tex.map(t=>'data:image/png;base64,'+t);head.id=id;delete raw[id];return head});p.catch(()=>{delete open[id]});return open[id]=p;
}
const find=(P,name)=>P.models.find(m=>m.n===name);
/* ---------------- what there is ---------------- */
async function index(){
  if(IDX)return IDX;const u=JSON.parse(await text('index')),L=[];for(const p of u)for(const [n,c,g,s] of p.m)L.push({key:p.id+'/'+n,pack:p.id,n,c,g:g||'',s:s||null});if(window.SupNature3D)for(const m of SupNature3D.list())L.push({key:'nature/'+m.n,pack:'nature',n:m.n,c:m.c,g:m.g});
  L.sort((a,b)=>a.n.localeCompare(b.n,undefined,{numeric:true}));const by=Object.create(null);for(const m of L)(by[m.c]=by[m.c]||[]).push(m);return IDX={all:L,by,packs:u};
}
const CATS=[['Characters','user-round'],['Nature','trees'],['Buildings','building'],['Vehicles','car'],['Street','traffic-cone'],['Furniture','armchair'],['Kitchen','cooking-pot'],['Food','sandwich'],['Medieval','castle'],['Dungeon','door-open'],['Spooky','ghost'],['Space','rocket'],['Props','package'],['Things to hold','sword'],['Map tiles','hexagon']];
/* a search that knows other words for a thing as well */
function match(m,words){const s=(m.n+' '+m.c+' '+m.g).toLowerCase();return words.every(w=>s.includes(w))}
/* ---------------- records the studio can build ---------------- */
function matOf(P,p){return p.mat?Object.assign({},p.mat):{color:'#ffffff',map:P.tex[p.x||0],rough:.5,metal:0}}
function geoOf(p){const g=p.g;return {pos:g.pos,uv:g.uv||null,idx:g.idx||null,weld:g.weld||null,col:g.col||null}}
function records(P,m,opt){
  opt=opt||{};const root=uid(),at={p:opt.p||[0,0,0],q:opt.q||[0,0,0,1],s:opt.s||[1,1,1]},parts=m.make?m.make(opt.seed):m.m,L=[];
  if(m.r){const B=P.bones,ids=B.map((_,i)=>'b'+i+Math.random().toString(36).slice(2,7));L.push(Object.assign({id:root,name:m.n,kind:'rig',bones:B.map((b,i)=>({id:ids[i],name:b[0],parent:b[1]<0?null:ids[b[1]],head:b[2].slice(),tail:b[3].slice()})),pose:{}},at));
    for(const p of parts){const n=p.g.pos.length/3;let s=p.g.skin;if(!s){const idx=new Array(n*4).fill(0),wt=new Array(n*4).fill(0);for(let i=0;i<n;i++){idx[i*4]=p.b;wt[i*4]=1}s={idx,wt}}L.push({id:uid(),name:p.name,kind:'mesh',parent:root,visible:!p.h,mat:matOf(P,p),geo:geoOf(p),skin:{rig:root,idx:s.idx.slice(),wt:s.wt.slice()}})}return L}
  if(parts.length===1)return [Object.assign({id:root,name:m.n,kind:'mesh',mat:matOf(P,parts[0]),geo:geoOf(parts[0])},at)];
  L.push(Object.assign({id:root,name:m.n,kind:'group'},at));parts.forEach((p,i)=>L.push({id:uid(),name:p.name||(i?'Part '+(i+1):'Body'),kind:'mesh',parent:root,mat:matOf(P,p),geo:geoOf(p),p:p.p||[0,0,0]}));return L;
}
/* several at once, for ready-made scenes: [{key,p,turn,s,seed}] → top objects */
async function build(list){
  const P={};for(const e of list){const id=e.key.split('/')[0];if(!P[id])P[id]=await pack(id)}const L=[],T=K().T;
  for(const e of list){const i=e.key.indexOf('/'),A=P[e.key.slice(0,i)],m=find(A,e.key.slice(i+1));if(!m){console.warn('No model '+e.key);continue}const s=e.s==null?1:e.s,R=records(A,m,{p:e.p,q:new T.Quaternion().setFromEuler(new T.Euler(0,(e.turn||0)*Math.PI/180,0)).toArray(),s:Array.isArray(s)?s:[s,s,s],seed:e.seed});if(e.name)R[0].name=e.name;L.push(...R)}
  return K().buildObjects(L);
}
/* lying things and wall pieces that reach below their own origin are lifted onto the floor, clouds go up */
function settleDown(o,m){const T=K().T;if(/^Cloud/.test(m.n)){o.position.y=4;return}if(m.c==='Nature'&&m.pack!=='nature')return;o.updateMatrixWorld(true);const b=K().visBox(o,new T.Box3());if(Number.isFinite(b.min.y)&&b.min.y<-.02)o.position.y-=b.min.y}
/* is it well in the picture? if not, the view goes there */
function look(o){
  const k=K(),T=k.T,c=k.st.cam,b=k.visBox(o,new T.Box3());if(b.isEmpty())return;c.updateMatrixWorld(true);let out=0,x0=9,x1=-9,y0=9,y1=-9;const v=new T.Vector3();
  for(let i=0;i<8;i++){v.set(i&1?b.max.x:b.min.x,i&2?b.max.y:b.min.y,i&4?b.max.z:b.min.z).project(c);if(v.z>1||Math.abs(v.x)>1||Math.abs(v.y)>1)out++;x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y)}
  if(out||Math.max(x1-x0,y1-y0)<.12)k.focusSel();
}
let seedN=0;
async function add(key,opt){
  opt=opt||{};const k=K(),i=key.indexOf('/'),P=await pack(key.slice(0,i)),m=find(P,key.slice(i+1));if(!k.st)return null;if(!m)throw new Error('That model isn’t in the library');
  if(Array.isArray(opt.at))opt.at={x:+opt.at[0]||0,y:+opt.at[1]||0,z:+opt.at[2]||0};
  if(m.c==='Things to hold'&&k.HOOK.moves&&!opt.at){const h=await k.HOOK.moves.hold(P,m,opt.on);if(h)return h[0]}
  const nm=k.uniqueName(m.n),o=(await k.buildObjects(records(P,m,{seed:opt.seed!=null?opt.seed:m.make?1+(seedN++):0})))[0];if(!o)return null;o.name=nm;settleDown(o,m);if(m.r&&window.SupMoves3D)await SupMoves3D.stand(o).catch(()=>{});const y=o.position.y;
  if(opt.at){o.position.set(opt.at.x,y+opt.at.y,opt.at.z)}else k.placeFree(o);k.select([o]);if(!opt.at)look(o);k.commit('Add '+m.n);k.refreshUI();
  if(m.r)k.hint('Now give '+(/^[A-Z]/.test(m.n)?'the '+m.n.toLowerCase():'it')+' something to do: open Moves below the picture');return o;
}
/* ---------------- real pictures ---------------- */
const pics=new Map(),W=176,H=176,COLS=8,ROWS=5;let TR=null,queue=[],busy=false;
function studio(){
  if(TR)return TR;const k=K(),T=k.T,c=document.createElement('canvas');c.width=W*COLS;c.height=H*ROWS;const r=new T.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setPixelRatio(1);r.setSize(W*COLS,H*ROWS,false);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.1;r.outputColorSpace=T.SRGBColorSpace;r.setScissorTest(true);r.setClearColor(0,0);
  const sc=new T.Scene(),pm=new T.PMREMGenerator(r),t=new T.CanvasTexture(k.envCanvas('studio'));t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;sc.environment=pm.fromEquirectangular(t).texture;t.dispose();pm.dispose();const sun=new T.DirectionalLight('#fff',2);sun.position.set(3,6,5);sc.add(sun,new T.HemisphereLight('#ffffff','#5a5a66',.7));
  c.addEventListener('webglcontextlost',()=>{if(TR&&TR.c===c)TR=null}); // the next pictures get a new one
  return TR={r,sc,c,cam:new T.PerspectiveCamera(28,W/H,.01,500),tex:new Map()};
}
function drop(){if(!TR)return;try{for(const t of TR.tex.values())t.dispose();TR.r.dispose();TR.r.forceContextLoss()}catch(e){}TR=null}
async function texture(url){const S=studio(),T=K().T;if(S.tex.has(url))return S.tex.get(url);const im=new Image();im.src=url;try{await im.decode()}catch(e){}const t=new T.Texture(im);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;if(TR!==S)return t;S.tex.set(url,t);return t}
async function bodyOf(P,m){
  const T=K().T,g=new T.Group(),parts=m.make?m.make(1):m.m,pose=m.r&&window.SupMoves3D?await SupMoves3D.standingBody(P).catch(()=>null):null;
  for(const p of parts){if(p.h)continue;const G=new T.BufferGeometry(),a=p.g;G.setAttribute('position',new T.BufferAttribute(pose?pose(p):a.pos,3));if(a.uv)G.setAttribute('uv',new T.BufferAttribute(a.uv,2));if(a.idx)G.setIndex(new T.BufferAttribute(a.idx,1));if(a.col)G.setAttribute('color',new T.BufferAttribute(a.col instanceof Float32Array?a.col:Float32Array.from(a.col),3));if(a.weld)G.userData.weld=a.weld;K().calcNormals(G);
    const M=p.mat||{},t=p.mat?null:await texture(P.tex[p.x||0]),mt=new T.MeshStandardMaterial({color:M.color||'#ffffff',map:t,roughness:M.rough==null?.5:M.rough,metalness:M.metal||0,vertexColors:!!a.col,side:T.DoubleSide,transparent:M.opacity<1,opacity:M.opacity==null?1:M.opacity});if(M.emis&&M.emisI){mt.emissive.set(M.emis);mt.emissiveIntensity=M.emisI}const o=new T.Mesh(G,mt);if(p.p)o.position.fromArray(p.p);g.add(o)}
  return g;
}
/* one picture of one thing on its tile */
function shoot(S,o,i,view){
  const T=K().T,box=new T.Box3().setFromObject(o),c=box.getCenter(new T.Vector3()),r=(box.getBoundingSphere(new T.Sphere()).radius||1),cam=S.cam,d=new T.Vector3(...(view||[1,.62,1.35])).normalize();let far=r/Math.sin(cam.fov*Math.PI/360);
  /* close enough to fill the tile whatever the form */
  cam.position.copy(c).addScaledVector(d,far);cam.lookAt(c);cam.updateMatrixWorld(true);cam.near=Math.max(.001,far-r*1.5);cam.far=far+r*2;cam.updateProjectionMatrix();let m=0;const v=new T.Vector3();o.updateMatrixWorld(true);o.traverse(x=>{if(!x.isMesh)return;const P=x.geometry.attributes.position,st=Math.max(1,Math.floor(P.count/400));for(let q=0;q<P.count;q+=st){v.fromBufferAttribute(P,q).applyMatrix4(x.matrixWorld).project(cam);m=Math.max(m,Math.abs(v.x),Math.abs(v.y))}});if(m>0&&m<2){far*=clamp(m*1.1,.3,1.25);cam.position.copy(c).addScaledVector(d,far);cam.near=Math.max(.001,far-r*1.5);cam.far=far+r*2;cam.updateProjectionMatrix()}
  const x=(i%COLS)*W,y=(ROWS-1-Math.floor(i/COLS))*H;S.r.setViewport(x,y,W,H);S.r.setScissor(x,y,W,H);S.r.clear();S.sc.add(o);S.r.render(S.sc,cam);S.sc.remove(o);
}
const cut=(S,i)=>{const c=document.createElement('canvas');c.width=W;c.height=H;c.getContext('2d').drawImage(S.c,(i%COLS)*W,Math.floor(i/COLS)*H,W,H,0,0,W,H);return c};
const free=(o)=>o.traverse(x=>{if(x.geometry&&!x.userData.keep)x.geometry.dispose();if(x.material&&!x.userData.keep)x.material.dispose()});
const MAKE={ // how to make the things that are not in packs
  shape:(id)=>{const k=K();const m=k.makeMesh(k.primGeo(id),k.newRec('mesh',{}));m.material.color.set('#9db4e8');return m},
  mat:async(id)=>{const X=window.SupTex3D,real=X&&X.S[id];if(real)await X.need(id,X.LOW);const k=K(),T=k.T,M=(k.MAT_PRESETS[id]);if(!k.st)return null;if(X)X.small=true;try{const m=k.makeMesh(new T.SphereGeometry(.6,48,32),k.newRec('mesh',{mat:Object.assign(k.DEF_MAT(),M,real?{rep:Math.max(.6,Math.min(3,1.1/real.s))}:{})}));if(real){k.reeval(m)}m.userData.ball=1;return m}finally{if(X)X.small=false}}
};
const show=(key)=>{for(const el of document.querySelectorAll('[data-th]'))if(el.dataset.th===key&&!el.querySelector('canvas'))put(el,key)};
function put(el,key){const c=pics.get(key);if(!c)return false;const d=c.isConnected?copy(c):c;el.textContent='';el.appendChild(d);el.classList.remove('wait');return true}
const copy=(c)=>{const d=document.createElement('canvas');d.width=c.width;d.height=c.height;d.getContext('2d').drawImage(c,0,0);return d};
async function run(){
  if(busy)return;busy=true;
  try{while(queue.length){const st=K().st;if(!st)break;const job=queue.splice(0,COLS*ROWS).filter(k=>!pics.has(k));if(!job.length)continue;const objs=[];
    for(const key of job){let o=null,view=null;try{const i=key.indexOf('/'),kind=key.slice(0,i),id=key.slice(i+1);if(kind==='shape:'||kind==='mat:')o=await MAKE[kind.slice(0,-1)](id);else{const P=await pack(kind),m=find(P,id);if(m){o=await bodyOf(P,m);view=m.r?[.55,.22,1.3]:m.view||null}}if(o&&o.userData.ball)view=[0,.12,1]}catch(e){console.warn(e.message||e)}objs.push([key,o,view])}
    if(!K().st)break;const S=studio();objs.forEach(([,o,view],i)=>{if(o)try{shoot(S,o,i,view)}catch(e){console.warn(e)}});objs.forEach(([key,o],i)=>{pics.set(key,o?cut(S,i):document.createElement('canvas'));if(o)free(o);show(key)});await new Promise(r=>setTimeout(r))}
  }finally{busy=false}
}
/* fills every tile below el that asks for a picture; those out of sight wait until they are scrolled to */
let eye=null;
function paint(el){
  if(eye)eye.disconnect();const L=[...el.querySelectorAll('[data-th]')].filter(t=>!put(t,t.dataset.th));if(!L.length)return;for(const t of L)t.classList.add('wait');
  eye=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting){eye.unobserve(e.target);const k=e.target.dataset.th;if(!put(e.target,k)&&!queue.includes(k))queue.push(k)}run()},{root:null,rootMargin:'250px'});for(const t of L)eye.observe(t);
}
/* ---------------- in the panel below the picture ---------------- */
const item=(m)=>({kind:'ready',id:m.key,name:m.n,th:m.key,folder:'c:'+m.c});
const assets={
  folders:()=>CATS.map(([c,i])=>({id:'c:'+c,label:c,ico:i,sub:1})),
  async get(f){const I=await index();return (I.by[f.slice(2)]||[]).map(item)},
  async search(s){const w=s.toLowerCase().split(/\s+/).filter(Boolean),I=await index();return I.all.filter(m=>match(m,w)).sort((a,b)=>(b.n.toLowerCase().startsWith(w[0])?1:0)-(a.n.toLowerCase().startsWith(w[0])?1:0)).slice(0,240).map(item)},
  use:(a,at)=>add(a.id,at&&at.on?{on:at.on}:at&&at.point?{at:at.point}:null),paint};
window.SupPacks={add(id,s){raw[id]=s;const w=wait[id];if(w){delete wait[id];w.ok(s)}}};
function boot(){const k=K();if(!k){setTimeout(boot,60);return}k.HOOK.assets=assets;(k.HOOK.close=k.HOOK.close||[]).push(()=>{queue=[];drop()})}
boot();
window.SupModels3D={bin,index,pack,file,add,build,records,find,paint,pics,studio,shoot,cut,texture,free,copy,W,H,COLS,ROWS,un,CATS,look};
})();
