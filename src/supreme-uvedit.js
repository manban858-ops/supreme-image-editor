/* Supreme layout editor — how the surface of a 3D model lies on its flat picture (UV): move, turn and scale the pieces, cut and unfold,
   relax, arrange. A mode of the 3D Studio; needs supreme-studio3d.js, supreme-uv.js and supreme-paint3d.js. Exposes window.SupUVEdit. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,U=()=>window.SupUV,P3=()=>window.SupPaint3D,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let E=null; // the open editor
const idxOf=(g)=>g.index?g.index.array:Uint32Array.from({length:g.attributes.position.count},(_,i)=>i);

/* ---------------- opening ---------------- */
async function enter(o,keep){
  const st=K().st;o=o&&o.isMesh?o:st.sel.find(x=>K().info(x).kind==='mesh');if(!o){K().toast('Select a mesh to change its layout');return}
  if(st.ext)K().extExit(true);const M=K().info(o).mat;let g=K().getBase(o);const I0=idxOf(g),c=U().check(g.attributes.uv&&g.attributes.uv.array,I0),mods=(K().info(o).mods3||[]).some(m=>m&&m.on!==false&&m.type==='bevel');
  if(M.proj&&M.proj!=='uv'||(+M.rep||1)!==1||+M.offX||+M.offY||+M.rot||mods||c.none||c.flat>.4){try{const r=await P3().fit(o,c.none||c.flat>.4);await o.userData.carry;if(r.did)K().commit('Layout')}catch(e){K().toast(e.message,0,null,true);return}}
  if(!K().st||st.ext)return;st.sel=[o];const e=E={o,mode:'island',view:null,sel:new Set(),checker:false,heat:false,carry:null,cutOn:false,cuts:cutsOf(o),last:-1};if(keep)Object.assign(e,keep,{o,sel:new Set(),cuts:keep.cuts&&keep.cutN===K().getBase(o).attributes.position.count?keep.cuts:new Set()});
  if(e.carry==null)e.carry=typeof M.map==='string'&&M.map.startsWith('paint:');read();
  st.ext={id:'uv',exit,down,move:()=>false,up:()=>false,key,tools,panel:null,undo:null,esc:()=>{if(E&&E.cutOn){E.cutOn=false;sync();return true}if(E&&E.sel.size){E.sel.clear();draw();return true}return false},again:()=>{const id=E.o.uuid,k=stateOf(E);return ()=>{const q=K().byUuid(id);if(q)enter(q,k)}},select:()=>{const s=K().st.sel;if(s.length===1&&E&&s[0]===E.o)return true;const n=s.find(x=>K().info(x).kind==='mesh');if(!n)return false;const k=stateOf(E);k.cuts=null;setTimeout(()=>{if(K().st)enter(n,k)},0);return true},hint:'Click a piece on the model or in the layout · drag to move · handles to scale and turn · wheel zooms'};
  build();K().attachGizmo();K().refreshUI();K().syncTop();fitView();draw();lines();
}
const stateOf=(e)=>({mode:e.mode,view:e.view,checker:e.checker,heat:e.heat,carry:e.carry,cutOn:e.cutOn,cuts:e.cuts,cutN:e.pos.length/3,back:e.back,angle:e.angle});
const cutsOf=(o)=>new Set(o.userData.uvCuts&&o.userData.uvCuts.n===K().getBase(o).attributes.position.count?o.userData.uvCuts.list:[]);
function read(){ // the layout as it is now
  const g=K().getBase(E.o);E.g=g;E.I=idxOf(g);E.pos=g.attributes.position.array;E.uv=Float32Array.from(g.attributes.uv.array);E.id=U().weld(E.pos);E.nb=U().neighbours(E.I,E.id);parts();E.img=null;const m=K().info(E.o).mat.map;
  if(m){if(m.startsWith('paint:'))E.img=P3().picCanvas(m);else{const e=E;K().imgCanvas(m).then(c=>{if(E===e){E.img=c;draw()}})}}
}
function parts(){const r=U().islands(E.uv,E.I,E.id);E.pt=r.pt;E.np=r.np;E.isl=r.isl;E.ni=r.n;
  const own=E.own=new Int32Array(r.np),I=E.I;for(let f=0;f<r.isl.length;f++)for(let k=0;k<3;k++)own[r.pt[I[f*3+k]]]=r.isl[f];
  E.vs=Array.from({length:r.np},()=>[]);for(let i=0;i<r.pt.length;i++)E.vs[r.pt[i]].push(i);
  // sides, each once; the ones that only one triangle uses are the outline
  const M=new Map();for(let f=0;f<I.length;f+=3)for(let k=0;k<3;k++){const a=r.pt[I[f+k]],b=r.pt[I[f+(k+1)%3]];if(a===b)continue;const q=a<b?a*r.np+b:b*r.np+a;M.set(q,(M.get(q)||0)+1)}const rim=[],inn=[];for(const [q,c] of M){const a=Math.floor(q/r.np),b=q%r.np;(c===1?rim:inn).push(a,b)}E.rim=rim;E.inn=inn;E.sel=new Set([...E.sel].filter(p=>p<r.np));
}
const at=(p)=>{const i=E.vs[p][0]*2;return [E.uv[i],E.uv[i+1]]};
const setPt=(p,x,y)=>{for(const i of E.vs[p]){E.uv[i*2]=x;E.uv[i*2+1]=y}};
function show(){ // on the model, right away
  const g=E.g,a=g.attributes.uv;a.array.set(E.uv);a.needsUpdate=true;if(E.o.geometry!==g&&!E.slow){E.slow=requestAnimationFrame(()=>{if(E){E.slow=0;K().reeval(E.o);lines()}})}}
/* keeps the change; with "picture stays" the painted picture is moved along with the pieces */
async function keepIt(label,before){
  const o=E.o,R=K().info(o);show();K().markEdited(o);K().reeval(o);const slots=K().SLOTS.filter(s=>R.mat[s]);if(E.carry&&slots.length&&before){await P3().carry(o,{uv:before.uv,I:before.I},{uv:E.uv,I:E.I},slots);if(!E||E.o!==o)return;const m=R.mat.map;if(m&&m.startsWith('paint:'))E.img=P3().picCanvas(m)}if(E.checker)checker(true);K().commit(label);draw();
}
const before=()=>({uv:E.uv.slice(),I:E.I});

/* ---------------- the window ---------------- */
function build(){
  const st=K().st,ico=K().ico;let w=st.win.querySelector('.uvw');if(!w){w=document.createElement('div');w.className='uvw';st.view.after(w)}E.w=w;const room=()=>st.view.clientWidth+w.offsetWidth-220;
  w.innerHTML=`<div class="uvT"><b>Layout</b><span class="s3-seg"><button data-u="island" title="Work with whole pieces">Pieces</button><button data-u="point" title="Work with single points">Points</button></span>
   <button class="s3b" data-u="unfold" title="Cut and unfold the surface again">Unfold ${ico('chevron-down')}</button><button class="s3b" data-u="pack" title="Lay all pieces out without gaps, all at the same scale">Arrange</button><button class="s3b" data-u="relax" title="Even out stretched parts of the chosen pieces (all when nothing is chosen)">Relax</button>
   <button class="s3b i" data-u="turn" title="Turn a quarter" aria-label="Turn a quarter">${ico('rotate-cw')}</button><button class="s3b i" data-u="fx" title="Flip left to right" aria-label="Flip left to right">${ico('flip-horizontal-2')}</button><button class="s3b i" data-u="fy" title="Flip top to bottom" aria-label="Flip top to bottom">${ico('flip-vertical-2')}</button>
   <span style="flex:1"></span><button class="s3b i" data-u="fit" title="Show everything" aria-label="Show everything">${ico('maximize-2')}</button><button class="s3b i" data-u="more" title="More" aria-label="More">${ico('ellipsis')}</button><button class="s3b i" data-u="x" title="Close" aria-label="Close">${ico('x')}</button></div>
   <div class="uvC"><canvas></canvas></div><div class="uvB"><label class="s3ck" title="A pattern of squares on the model: where they are not square, the layout is stretched"><input type="checkbox" data-c="checker"> Test pattern</label><label class="s3ck" title="Red: too large on the picture, blue: too small"><input type="checkbox" data-c="heat"> Stretch</label><label class="s3ck" title="When pieces move, the painted picture moves with them, so the model keeps its look"><input type="checkbox" data-c="carry"> Picture stays on the model</label><label class="s3ck" title="Click edges on the model to mark where to cut; Shift-click marks the way from the last one"><input type="checkbox" data-c="cutOn"> Mark cuts</label><span class="uvI"></span></div><div class="uvZ" title="Drag to resize"></div>`;
  const cv=w.querySelector('canvas');E.cv=cv;w.querySelectorAll('[data-u]').forEach(b=>b.onclick=(e)=>act(b.dataset.u,b,e));w.querySelectorAll('[data-c]').forEach(c=>c.onchange=()=>{E[c.dataset.c]=c.checked;if(c.dataset.c==='checker')checker(c.checked);if(c.dataset.c==='cutOn')K().hint(c.checked?'Click edges on the model to cut there · Shift-click cuts all the way from the last one · then Unfold › Along my cuts':'');sync();draw()});
  try{const q=JSON.parse(localStorage.getItem('sup3dUV')||'null');if(q&&q.w>240)w.style.width=clamp(q.w,300,Math.max(300,room()))+'px'}catch(e){}
  const z=w.querySelector('.uvZ');z.onpointerdown=(e)=>{e.preventDefault();e.stopPropagation();z.setPointerCapture(e.pointerId);const x0=e.clientX,w0=w.offsetWidth;z.onpointermove=(v)=>{w.style.width=clamp(w0+x0-v.clientX,300,Math.max(300,room()))+'px'};z.onpointerup=()=>{z.onpointermove=null;try{localStorage.setItem('sup3dUV',JSON.stringify({w:w.offsetWidth}))}catch(_){}}};
  for(const ev of ['pointerdown','pointerup','click','dblclick','contextmenu'])w.addEventListener(ev,(e)=>{e.stopPropagation();if(ev==='contextmenu')e.preventDefault()});if(E.ro)E.ro.disconnect();E.ro=new ResizeObserver(()=>{if(E&&E.cv===cv)draw()});E.ro.observe(w.querySelector('.uvC'));wire(cv);sync();
}
function sync(){if(!E)return;const w=E.w;w.querySelectorAll('[data-u=island],[data-u=point]').forEach(b=>b.classList.toggle('on',E.mode===b.dataset.u));w.querySelectorAll('[data-c]').forEach(c=>c.checked=!!E[c.dataset.c]);const n=E.mode==='point'?E.sel.size:new Set([...E.sel].map(p=>E.own[p])).size;w.querySelector('.uvI').textContent=E.sel.size?n+(E.mode==='point'?' point':' piece')+(n===1?'':'s')+' chosen':E.ni+' piece'+(E.ni===1?'':'s')+(E.cuts.size?' · '+E.cuts.size+' cuts marked':'');const c=w.querySelector('[data-c=carry]').parentNode;c.hidden=!K().SLOTS.some(s=>K().info(E.o).mat[s])}
function size(){const b=E.cv.parentNode,r=window.devicePixelRatio||1,w=Math.max(2,b.clientWidth),h=Math.max(2,b.clientHeight);if(E.cv.width!==Math.round(w*r)||E.cv.height!==Math.round(h*r)){E.cv.width=Math.round(w*r);E.cv.height=Math.round(h*r)}return {w,h,r}}
function fitView(){const {w,h}=size();let x0=0,y0=0,x1=1,y1=1;for(let i=0;i<E.uv.length;i+=2){x0=Math.min(x0,E.uv[i]);x1=Math.max(x1,E.uv[i]);y0=Math.min(y0,E.uv[i+1]);y1=Math.max(y1,E.uv[i+1])}const k=Math.min((w-36)/(x1-x0),(h-36)/(y1-y0));if(!E.view||!isFinite(E.view.k))E.view={};E.view={k,x:w/2-(x0+x1)/2*k,y:h/2+(y0+y1)/2*k}}
const sx=(u)=>E.view.x+u*E.view.k,sy=(v)=>E.view.y-v*E.view.k,ux=(x)=>(x-E.view.x)/E.view.k,uy=(y)=>(E.view.y-y)/E.view.k;
let raf=0;function draw(){if(!raf)raf=requestAnimationFrame(()=>{raf=0;if(E)paintIt()})}
function paintIt(){
  const {w,h,r}=size(),g=E.cv.getContext('2d'),V=E.view;g.setTransform(r,0,0,r,0,0);g.fillStyle='#101114';g.fillRect(0,0,w,h);const X=sx(0),Y=sy(1),k=V.k;
  g.fillStyle='#24262c';g.fillRect(X,Y,k,k);if(E.checker||!E.img){const n=8;g.fillStyle=E.checker?'#4a4e58':'#2a2c33';for(let y=0;y<n;y++)for(let x=y%2;x<n;x+=2)g.fillRect(X+x*k/n,Y+y*k/n,k/n,k/n)}else{g.imageSmoothingEnabled=k<E.img.width*2;g.imageSmoothingQuality='high';g.drawImage(E.img,X,Y,k,k);g.fillStyle='rgba(16,17,20,.25)';g.fillRect(X,Y,k,k)}
  g.strokeStyle='#5a5e69';g.lineWidth=1;g.strokeRect(X+.5,Y+.5,k-1,k-1);
  const P=new Float32Array(E.np*2);for(let p=0;p<E.np;p++){const i=E.vs[p][0]*2;P[p*2]=sx(E.uv[i]);P[p*2+1]=sy(E.uv[i+1])}E.P=P;const on=E.sel,T=E.I.length/3;
  if(E.heat){const s=U().stretch(E.pos,E.uv,E.I);if(T<60000)for(let f=0;f<T;f++){const v=Math.log2(Math.max(1e-6,s[f])),c=clamp(v,-1.5,1.5)/1.5;g.fillStyle=c>0?`rgba(${70+185*c|0},${200-150*c|0},80,.6)`:`rgba(70,${200+110*c|0},${80-175*c|0},.6)`;const a=E.pt[E.I[f*3]]*2,b=E.pt[E.I[f*3+1]]*2,d=E.pt[E.I[f*3+2]]*2;g.beginPath();g.moveTo(P[a],P[a+1]);g.lineTo(P[b],P[b+1]);g.lineTo(P[d],P[d+1]);g.fill()}}
  if(on.size&&T<120000){g.fillStyle='rgba(255,160,40,.16)';g.beginPath();for(let f=0;f<T;f++){const a=E.pt[E.I[f*3]],b=E.pt[E.I[f*3+1]],d=E.pt[E.I[f*3+2]];if(!on.has(a)||!on.has(b)||!on.has(d))continue;g.moveTo(P[a*2],P[a*2+1]);g.lineTo(P[b*2],P[b*2+1]);g.lineTo(P[d*2],P[d*2+1]);g.closePath()}g.fill()}
  const seg=(L,pick)=>{let n=0;g.beginPath();for(let i=0;i<L.length;i+=2){const a=L[i]*2,b=L[i+1]*2,z=on.has(L[i])&&on.has(L[i+1]);if(z!==pick)continue;const x0=P[a],y0=P[a+1],x1=P[b],y1=P[b+1];if((x0<0&&x1<0)||(y0<0&&y1<0)||(x0>w&&x1>w)||(y0>h&&y1>h))continue;g.moveTo(x0,y0);g.lineTo(x1,y1);if(++n%20000===0){g.stroke();g.beginPath()}}g.stroke()};
  g.lineJoin='round';if(E.inn.length<240000||k>3000){g.lineWidth=.7;g.strokeStyle='rgba(150,190,255,.42)';seg(E.inn,false);g.strokeStyle='rgba(255,170,60,.75)';seg(E.inn,true)}g.lineWidth=1.4;g.strokeStyle='#8fbcff';seg(E.rim,false);g.strokeStyle='#ffa02e';seg(E.rim,true);
  if(E.mode==='point'&&(E.np<20000||k>2000)){for(const z of [false,true]){g.fillStyle=z?'#ffa02e':'#cfe0ff';for(let p=0;p<E.np;p++){if(on.has(p)!==z)continue;const x=P[p*2],y=P[p*2+1];if(x<-4||y<-4||x>w+4||y>h+4)continue;const q=z?2.6:1.7;g.fillRect(x-q,y-q,q*2,q*2)}}}
  const B=boxOf();if(B){const x=sx(B[0]),y=sy(B[3]),W=(B[2]-B[0])*k,H=(B[3]-B[1])*k;g.strokeStyle='#fff';g.lineWidth=1;g.setLineDash([4,3]);g.strokeRect(x,y,W,H);g.setLineDash([]);g.fillStyle='#fff';g.strokeStyle='#000a';for(const q of handles(B)){g.beginPath();if(q.k==='r')g.arc(q.x,q.y,5,0,7);else g.rect(q.x-3.5,q.y-3.5,7,7);g.fill();g.stroke()}}
  if(E.rect){const R=E.rect;g.fillStyle='rgba(90,140,255,.16)';g.strokeStyle='#6f9dff';g.lineWidth=1;g.fillRect(R[0],R[1],R[2]-R[0],R[3]-R[1]);g.strokeRect(R[0]+.5,R[1]+.5,R[2]-R[0],R[3]-R[1])}
}
function boxOf(){if(!E.sel.size||(E.mode==='point'&&E.sel.size<2))return null;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of E.sel){const [x,y]=at(p);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}return [x0,y0,x1,y1]}
function handles(B){const x0=sx(B[0]),x1=sx(B[2]),y0=sy(B[3]),y1=sy(B[1]),mx=(x0+x1)/2,my=(y0+y1)/2;return [{k:'nw',x:x0,y:y0},{k:'n',x:mx,y:y0},{k:'ne',x:x1,y:y0},{k:'e',x:x1,y:my},{k:'se',x:x1,y:y1},{k:'s',x:mx,y:y1},{k:'sw',x:x0,y:y1},{k:'w',x:x0,y:my},{k:'r',x:mx,y:y0-22}]}

/* ---------------- mouse and keys in the window ---------------- */
function triAt(x,y){const P=E.P;for(let f=E.I.length/3-1;f>=0;f--){const a=E.pt[E.I[f*3]]*2,b=E.pt[E.I[f*3+1]]*2,c=E.pt[E.I[f*3+2]]*2,d1=(P[b]-P[a])*(y-P[a+1])-(P[b+1]-P[a+1])*(x-P[a]),d2=(P[c]-P[b])*(y-P[b+1])-(P[c+1]-P[b+1])*(x-P[b]),d3=(P[a]-P[c])*(y-P[c+1])-(P[a+1]-P[c+1])*(x-P[c]);if((d1>=0&&d2>=0&&d3>=0)||(d1<=0&&d2<=0&&d3<=0))return f}return -1}
function ptAt(x,y){let b=-1,d=100;for(let p=0;p<E.np;p++){const q=(E.P[p*2]-x)**2+(E.P[p*2+1]-y)**2;if(q<d){d=q;b=p}}return b}
const islPts=(k)=>{const o=[];for(let p=0;p<E.np;p++)if(E.own[p]===k)o.push(p);return o};
function choose(list,e,on){if(!e.shiftKey)E.sel.clear();const all=list.every(p=>E.sel.has(p));for(const p of list)e.shiftKey&&all&&on==null?E.sel.delete(p):E.sel.add(p);sync();draw()}
function wire(cv){
  const pos=(e)=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('wheel',(e)=>{e.preventDefault();e.stopPropagation();const [x,y]=pos(e),dy=e.deltaY*(e.deltaMode===1?33:1),f=clamp(Math.exp(-dy*(e.ctrlKey?.01:.0015)),.6,1.7),V=E.view,k=clamp(V.k*f,30,60000),q=k/V.k;V.x=x-(x-V.x)*q;V.y=y-(y-V.y)*q;V.k=k;draw()},{passive:false});
  cv.addEventListener('pointerdown',(e)=>{
    if(!E||!E.P)return;const [x,y]=pos(e);cv.setPointerCapture(e.pointerId);cv.focus&&cv.focus();if(e.button===1||e.button===2||E.space){e.preventDefault();const V=E.view,x0=V.x,y0=V.y;drag(cv,(v)=>{const [a,b]=pos(v);V.x=x0+a-x;V.y=y0+b-y;draw()});return}if(e.button)return;
    const B=boxOf(),h=B&&handles(B).find(q=>Math.hypot(q.x-x,q.y-y)<8);let moved=false;const was=before(),start=()=>{if(moved)return;moved=true;E.org=new Map([...E.sel].map(p=>[p,at(p)]))},end=(label)=>()=>{if(!moved)return;E.org=null;parts();sync();keepIt(label,was)};
    if(h){const cx=(B[0]+B[2])/2,cy=(B[1]+B[3])/2;
      if(h.k==='r'){const a0=Math.atan2(uy(y)-cy,ux(x)-cx);drag(cv,(v)=>{start();const [a,b]=pos(v);let t=Math.atan2(uy(b)-cy,ux(a)-cx)-a0;if(v.shiftKey)t=Math.round(t/(Math.PI/12))*Math.PI/12;const c=Math.cos(t),s=Math.sin(t);for(const [p,q] of E.org)setPt(p,cx+(q[0]-cx)*c-(q[1]-cy)*s,cy+(q[0]-cx)*s+(q[1]-cy)*c);show();draw()},end('Turn layout'));return}
      drag(cv,(v)=>{start();const [a,b]=pos(v),L=h.k.includes('w'),R=h.k.includes('e'),T=h.k.includes('n'),D=h.k.includes('s'),fx=v.altKey?cx:L?B[2]:B[0],fy=v.altKey?cy:T?B[1]:B[3],W=L?B[0]-fx:B[2]-fx,H=T?B[3]-fy:B[1]-fy;let kx=L||R?(W?(ux(a)-fx)/W:1):1,ky=T||D?(H?(uy(b)-fy)/H:1):1;if(h.k.length===2&&!v.shiftKey){const z=Math.abs(kx)>Math.abs(ky)?kx:ky;kx=ky=z}for(const [p,q] of E.org)setPt(p,fx+(q[0]-fx)*(kx||1e-3),fy+(q[1]-fy)*(ky||1e-3));show();draw()},end('Scale layout'));return}
    const p=E.mode==='point'?ptAt(x,y):-1,f=E.mode==='island'?triAt(x,y):-1,list=p>=0?[p]:f>=0?islPts(E.isl[f]):null;
    if(!list){const add=e.shiftKey,keep=add?new Set(E.sel):new Set();drag(cv,(v)=>{const [a,b]=pos(v);E.rect=[Math.min(x,a),Math.min(y,b),Math.max(x,a),Math.max(y,b)];draw()},()=>{const R=E.rect;E.rect=null;E.sel=keep;if(R&&(R[2]-R[0]>3||R[3]-R[1]>3)){const hit=new Set();for(let q=0;q<E.np;q++)if(E.P[q*2]>=R[0]&&E.P[q*2]<=R[2]&&E.P[q*2+1]>=R[1]&&E.P[q*2+1]<=R[3])hit.add(E.mode==='island'?E.own[q]:q);if(E.mode==='island'){for(let q=0;q<E.np;q++)if(hit.has(E.own[q]))E.sel.add(q)}else for(const q of hit)E.sel.add(q)}sync();draw();lines()});return}
    const had=list.every(q=>E.sel.has(q));if(!had||e.shiftKey){choose(list,e);lines()}let late=had&&!e.shiftKey&&list.length<E.sel.size;
    drag(cv,(v)=>{const [a,b]=pos(v);if(!moved&&Math.hypot(a-x,b-y)<3)return;late=false;start();let dx=ux(a)-ux(x),dy=uy(b)-uy(y);if(v.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}for(const [q,o] of E.org)setPt(q,o[0]+dx,o[1]+dy);show();draw()},()=>{if(late){choose(list,{shiftKey:false});lines()}end('Move layout')()});
  });
  cv.addEventListener('pointermove',(e)=>{if(e.buttons||!E||!E.P)return;const [x,y]=pos(e),B=boxOf(),h=B&&handles(B).find(q=>Math.hypot(q.x-x,q.y-y)<8);cv.style.cursor=h?({nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize',n:'ns-resize',s:'ns-resize',e:'ew-resize',w:'ew-resize',r:'grab'})[h.k]:(E.mode==='point'?ptAt(x,y)>=0:E.I.length<360000&&triAt(x,y)>=0)?'move':'default'});
}
function drag(cv,mv,up){const m=(e)=>{e.stopPropagation();mv(e)},u=()=>{cv.removeEventListener('pointermove',m);cv.removeEventListener('pointerup',u);cv.removeEventListener('pointercancel',u);if(up)up()};cv.addEventListener('pointermove',m);cv.addEventListener('pointerup',u);cv.addEventListener('pointercancel',u)}
function key(e,k,ctrl){
  if(!E)return false;if(ctrl&&k==='a'){E.sel=new Set(Array.from({length:E.np},(_,i)=>i));sync();draw();lines();return true}if(ctrl)return false;
  if(k===' '){return true}if(k==='a'){if(E.sel.size)E.sel.clear();else E.sel=new Set(Array.from({length:E.np},(_,i)=>i));sync();draw();lines();return true}if(k==='1'||k==='2'){act(k==='1'?'island':'point');return true}if(k==='p'){act('pack');return true}if(k==='u'){act('auto');return true}
  const d={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,1],arrowdown:[0,-1]}[k];if(d&&E.sel.size){const s=(e.shiftKey?10:1)/((E.img&&E.img.width)||1024),b=before();for(const p of E.sel){const [x,y]=at(p);setPt(p,x+d[0]*s,y+d[1]*s)}show();draw();clearTimeout(E.kt);E.kb=E.kb||b;E.kt=setTimeout(()=>{if(!E)return;const q=E.kb;E.kb=null;keepIt('Move layout',q)},400);return true}
  return k==='tab'?(K().extExit(),K().syncTop(),true):['delete','backspace','x','g','r','s','w','e','k','h'].includes(k);
}
/* clicks on the model */
function hit(e){const T=K().T,st=K().st,r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);return rc.intersectObject(E.o,false)[0]||null}
function down(e){
  if(e.button)return false;const h=hit(e);if(!h)return false;if(E.o.geometry!==E.g)return false;const f=h.faceIndex;if(E.cutOn){cutAt(h,e.shiftKey);return true}
  const x0=e.clientX,y0=e.clientY,up=(v)=>{window.removeEventListener('pointerup',up,true);if(E&&Math.hypot(v.clientX-x0,v.clientY-y0)<5){choose(E.mode==='island'?islPts(E.isl[f]):[0,1,2].map(k=>E.pt[E.I[f*3+k]]),e);lines()}};window.addEventListener('pointerup',up,true);return false}

/* ---------------- cuts on the model ---------------- */
const ek=(a,b)=>a<b?a+'_'+b:b+'_'+a;
function cutAt(h,path){
  const T=K().T,f=h.faceIndex,lp=E.o.worldToLocal(h.point.clone()),V=(i)=>new T.Vector3(E.pos[i*3],E.pos[i*3+1],E.pos[i*3+2]);let best=0,bd=1e9;for(let k=0;k<3;k++){const a=E.I[f*3+k],b=E.I[f*3+(k+1)%3],q=new T.Line3(V(a),V(b)).closestPointToPoint(lp,true,new T.Vector3()).distanceTo(lp);if(q<bd){bd=q;best=k}}
  const a=E.id[E.I[f*3+best]],b=E.id[E.I[f*3+(best+1)%3]],k=ek(a,b);if(path&&E.last>=0&&E.last!==a&&E.last!==b){const w=way(E.last,[a,b]);for(let i=0;i<w.length-1;i++)E.cuts.add(ek(w[i],w[i+1]));E.cuts.add(k);E.last=w[w.length-1]===a?b:a}else{if(E.cuts.has(k))E.cuts.delete(k);else E.cuts.add(k);const da=V(a).distanceTo(lp),db=V(b).distanceTo(lp);E.last=da<db?a:b}
  E.o.userData.uvCuts={n:E.pos.length/3,list:[...E.cuts]};sync();lines()}
function way(from,to){ // shortest way along the edges
  if(!E.graph){const G=E.graph=new Map(),add=(a,b,l)=>{let m=G.get(a);if(!m)G.set(a,m=[]);m.push([b,l])};for(let f=0;f<E.I.length;f+=3)for(let k=0;k<3;k++){const a=E.id[E.I[f+k]],b=E.id[E.I[f+(k+1)%3]];if(a===b)continue;const l=Math.hypot(E.pos[a*3]-E.pos[b*3],E.pos[a*3+1]-E.pos[b*3+1],E.pos[a*3+2]-E.pos[b*3+2]);add(a,b,l);add(b,a,l)}}
  const D=new Map([[from,0]]),prev=new Map(),H=[[0,from]],end=new Set(to);while(H.length){let m=0;if(H.length>64){H.sort((x,y)=>x[0]-y[0])}else for(let i=1;i<H.length;i++)if(H[i][0]<H[m][0])m=i;const [d,v]=H.splice(m,1)[0];if(d>D.get(v))continue;if(end.has(v)){const o=[v];let q=v;while(prev.has(q)){q=prev.get(q);o.push(q)}return o.reverse()}for(const [n,l] of E.graph.get(v)||[]){const z=d+l;if(!(D.get(n)<=z)){D.set(n,z);prev.set(n,v);H.push([z,n])}}}return [from]}
/* on the model: marked cuts in red, the outline of the chosen pieces in orange */
function lines(){
  const T=K().T;if(!E)return;if(E.ln){E.ln.parent&&E.ln.parent.remove(E.ln);E.ln.geometry.dispose()}E.ln=null;if(E.o.geometry!==E.g)return;const p=[],c=[],N=E.g.attributes.normal,z=E.g.boundingSphere?E.g.boundingSphere.radius*.0025:.002,push=(a,b,col)=>{for(const i of [a,b]){for(let k=0;k<3;k++)p.push(E.pos[i*3+k]+(N?N.array[i*3+k]*z:0));c.push(...col)}};
  if(E.sel.size&&E.rim.length<200000){const M=new Map();for(let f=0;f<E.I.length;f+=3)for(let k=0;k<3;k++){const a=E.I[f+k],b=E.I[f+(k+1)%3],q=E.pt[a]<E.pt[b]?E.pt[a]*E.np+E.pt[b]:E.pt[b]*E.np+E.pt[a];M.set(q,[a,b])}for(let i=0;i<E.rim.length;i+=2){if(!E.sel.has(E.rim[i])||!E.sel.has(E.rim[i+1]))continue;const a=E.rim[i],b=E.rim[i+1],e=M.get(a<b?a*E.np+b:b*E.np+a);if(e)push(e[0],e[1],[1,.63,.18])}}
  for(const s of E.cuts){const [a,b]=s.split('_').map(Number);push(a,b,[1,.18,.22])}if(!p.length)return;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));const l=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,depthTest:true,transparent:true}));l.userData.helper=true;l.renderOrder=11;E.o.add(l);E.ln=l;
}
/* ---------------- commands ---------------- */
let test=null;
function checker(on){const T=K().T,o=E.o;if(!on){if(E.real){o.material=E.real;E.real=null}K().applyMat(o);return}if(!test||test.r!==K().st.renderer){const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');for(let y=0;y<16;y++)for(let x=0;x<16;x++){g.fillStyle=(x+y)%2?'#e9eaee':'#5b7fd6';g.fillRect(x*64,y*64,64,64);g.fillStyle=(x+y)%2?'#8b93a5':'#dfe6ff';g.font='600 22px Inter,Arial';g.textAlign='center';g.textBaseline='middle';g.fillText('ABCDEFGHIJKLMNOP'[x]+(16-y),x*64+32,y*64+33)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;test={r:K().st.renderer,m:new T.MeshStandardMaterial({map:t,roughness:.8,side:T.DoubleSide})}}if(!E.real)E.real=o.material;o.material=test.m}
function turnSel(fn,label){const b=before(),L=E.sel.size?[...E.sel]:Array.from({length:E.np},(_,i)=>i);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of L){const [x,y]=at(p);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const cx=(x0+x1)/2,cy=(y0+y1)/2;for(const p of L){const [x,y]=at(p),[a,c]=fn(x-cx,y-cy);setPt(p,cx+a,cy+c)}parts();sync();draw();keepIt(label,b)}
async function unfold(opt,label){
  if(E.busy)return;const e=E,o=E.o,own=[...K().SLOTS].some(s=>K().info(o).mat[s])&&!E.carry;E.busy=true;try{await P3().unwrap(o,Object.assign({carry:!own},opt));await o.userData.carry;if(!E||E!==e)return;const g=K().getBase(o);o.userData.uvCuts=null;E.sel.clear();E.graph=null;const keepCuts=opt.seams;read();if(keepCuts){E.cuts=new Set()}else E.cuts=new Set();if(E.checker)checker(true);K().commit(label);fitView();sync();draw();lines()}catch(x){K().toast(x.message||'That did not work')}finally{if(E)E.busy=false}}
function project(kind){ // from the view, or wrapped around: only the chosen pieces, or everything
  const T=K().T,b=before(),o=E.o,faces=[];for(let f=0;f<E.I.length/3;f++){if(!E.sel.size||[0,1,2].every(k=>E.sel.has(E.pt[E.I[f*3+k]])))faces.push(f)}if(!faces.length)return;const g=new T.BufferGeometry(),n=E.I.length,pos=new Float32Array(n*3),uv=new Float32Array(n*2),from=new Uint32Array(n);for(let i=0;i<n;i++){const v=E.I[i];from[i]=v;for(let c=0;c<3;c++)pos[i*3+c]=E.pos[v*3+c];uv[i*2]=E.uv[v*2];uv[i*2+1]=E.uv[v*2+1]}
  const box=new T.Box3(),v=new T.Vector3();for(const f of faces)for(let k=0;k<3;k++)box.expandByPoint(v.fromArray(pos,(f*3+k)*3));const c=box.getCenter(new T.Vector3()),s=box.getSize(new T.Vector3()),S=Math.max(s.x,s.y,s.z)||1,nn=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3();o.updateMatrixWorld();const cam=K().st.cam;let r=[];
  for(const f of faces){const q=[0,1,2].map(k=>new T.Vector3().fromArray(pos,(f*3+k)*3));nn.crossVectors(p1.subVectors(q[1],q[0]),p2.subVectors(q[2],q[0])).normalize();const out=q.map(a=>{const x=a.x-c.x,y=a.y-c.y,z=a.z-c.z;if(kind==='view'){const w=a.clone().applyMatrix4(o.matrixWorld).project(cam);return [w.x*cam.aspect,w.y]}if(kind==='box'){const A=[Math.abs(nn.x),Math.abs(nn.y),Math.abs(nn.z)],m=A.indexOf(Math.max(...A)),sg=Math.sign(nn.getComponent(m))||1,cell=[[0,0],[1,0],[2,0]][m];const uv2=m===0?[-z*sg,y]:m===1?[x,-z*sg]:[x*sg,y];return [uv2[0]/S+cell[0]*1.05,uv2[1]/S+(sg>0?0:1.05)]}if(kind==='cyl')return [Math.atan2(x,z)/(2*Math.PI)*Math.PI*Math.max(s.x,s.z)/S,y/S];return [Math.atan2(x,z)/(2*Math.PI)*2,Math.asin(clamp(y/(Math.hypot(x,y,z)||1),-1,1))/Math.PI]});
    if(kind==='cyl'||kind==='sph'){const per=kind==='cyl'?Math.PI*Math.max(s.x,s.z)/S:2,m=Math.max(...out.map(a=>a[0]));for(const a of out)if(m-a[0]>per/2)a[0]+=per}r.push(out)}
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const t of r)for(const a of t){x0=Math.min(x0,a[0]);x1=Math.max(x1,a[0]);y0=Math.min(y0,a[1]);y1=Math.max(y1,a[1])}const k=.98/Math.max(x1-x0,y1-y0,1e-9),ox=.5-(x0+x1)/2*k,oy=.5-(y0+y1)/2*k;faces.forEach((f,i)=>r[i].forEach((a,j)=>{uv[(f*3+j)*2]=a[0]*k+ox;uv[(f*3+j)*2+1]=a[1]*k+oy}));
  // points that ended at the same place are one again
  const M=new Map(),nf=[],nu=[],ix=new Uint32Array(n);for(let i=0;i<n;i++){const q=from[i]+'|'+Math.round(uv[i*2]*1e5)+'|'+Math.round(uv[i*2+1]*1e5);let z=M.get(q);if(z===undefined){z=nf.length;M.set(q,z);nf.push(from[i]);nu.push(uv[i*2],uv[i*2+1])}ix[i]=z}
  unfold({result:{uv:Float32Array.from(nu),idx:ix,from:Uint32Array.from(nf)}},'Project layout')}
function relaxSel(){
  const b=before(),I=E.I,ids=E.sel.size?new Set([...E.sel].map(p=>E.own[p])):new Set(Array.from({length:E.ni},(_,i)=>i)),by=new Map();for(let f=0;f<E.isl.length;f++)if(ids.has(E.isl[f])){let L=by.get(E.isl[f]);if(!L)by.set(E.isl[f],L=[]);L.push(f)}let bad=0;
  for(const L of by.values()){const no=new Map(),tri=new Int32Array(L.length*3),P=[],u=[];L.forEach((f,i)=>{for(let k=0;k<3;k++){const p=E.pt[I[f*3+k]];let q=no.get(p);if(q===undefined){q=no.size;no.set(p,q);const v=E.vs[p][0];P.push(E.pos[v*3],E.pos[v*3+1],E.pos[v*3+2]);u.push(E.uv[v*2],E.uv[v*2+1])}tri[i*3+k]=q}});
    const Q={tri,P:Float64Array.from(P),n:no.size};let U0=Float64Array.from(u),a2=0,a3=0,neg=0;Q.rest=U().restTris(Q);for(let i=0;i<L.length;i++){const a=tri[i*3]*2,b2=tri[i*3+1]*2,c=tri[i*3+2]*2,s=(U0[b2]-U0[a])*(U0[c+1]-U0[a+1])-(U0[b2+1]-U0[a+1])*(U0[c]-U0[a]);a2+=Math.abs(s)/2;a3+=Q.rest.A[i];if(s<0)neg++}const flip=neg>L.length/2,s=Math.sqrt(a3/Math.max(a2,1e-12));for(let i=0;i<U0.length;i+=2){U0[i]*=s*(flip?-1:1);U0[i+1]*=s}
    let cx=0,cy=0;for(let i=0;i<U0.length;i+=2){cx+=U0[i];cy+=U0[i+1]}const n=U0.length/2,r=U().relax(Q,U0,12,50);if(U().flips(r,tri,Q.rest.A)>U().flips(U0,tri,Q.rest.A)){bad++;continue}let dx=0,dy=0;for(let i=0;i<r.length;i+=2){dx+=r[i];dy+=r[i+1]}for(const [p,q] of no){const x=(r[q*2]-dx/n+cx/n)/s*(flip?-1:1),y=(r[q*2+1]-dy/n+cy/n)/s;setPt(p,x,y)}}
  parts();sync();draw();keepIt('Relax layout',b);if(bad)K().toast('Some pieces would fold over and were left as they are')}
function act(a,btn,ev){
  if(!E)return;const menu=(items)=>{if(ev)ev.stopPropagation();K().popMenu(btn,items)};
  if(a==='x'){const back=E.back;K().extExit();K().syncTop();return back&&back()}if(a==='island'||a==='point'){E.mode=a;if(a==='island'){const s=new Set([...E.sel].map(p=>E.own[p]));for(let p=0;p<E.np;p++)if(s.has(E.own[p]))E.sel.add(p)}sync();draw();return}
  if(a==='fit'){fitView();draw();return}if(a==='turn')return turnSel((x,y)=>[-y,x],'Turn layout');if(a==='fx')return turnSel((x,y)=>[-x,y],'Flip layout');if(a==='fy')return turnSel((x,y)=>[x,-y],'Flip layout');
  if(a==='pack'){const b=before();E.uv.set(U().repack(E.pos,E.uv,E.I,{}).uv);parts();fitView();sync();draw();return keepIt('Arrange layout',b)}if(a==='relax')return relaxSel();if(a==='auto')return unfold({angle:E.angle||66},'Unfold');
  if(a==='unfold')return menu([['Automatically (U)',()=>unfold({angle:E.angle||66},'Unfold')],['In fewer, larger pieces',()=>unfold({angle:80},'Unfold')],['In more, flatter pieces',()=>unfold({angle:45},'Unfold')],['Along my cuts',()=>{if(!E.cuts.size){E.cutOn=true;sync();K().hint('Click edges on the model to cut there · Shift-click cuts all the way from the last one');K().toast('Mark some cuts on the model first');return}const c=new Uint8Array(E.I.length);for(let i=0;i<E.I.length;i++){const f=i-i%3;if(E.cuts.has(ek(E.id[E.I[i]],E.id[E.I[f+(i%3+1)%3]])))c[i]=1}unfold({seams:true,cuts:c},'Unfold along cuts')}],['-'],['From this view',()=>project('view')],['As a box',()=>project('box')],['Around a cylinder',()=>project('cyl')],['Around a ball',()=>project('sph')]]);
  if(a==='more')return menu([['Choose everything (A)',()=>{E.sel=new Set(Array.from({length:E.np},(_,i)=>i));sync();draw();lines()}],['Mark cuts where the pieces end now',()=>{E.cuts=new Set();for(let f=0;f<E.I.length/3;f++)for(let k=0;k<3;k++){const g=E.nb[f*3+k];if(g>=0&&E.isl[g]!==E.isl[f])E.cuts.add(ek(E.id[E.I[f*3+k]],E.id[E.I[f*3+(k+1)%3]]))}sync();lines()}],['Clear the marked cuts',()=>{E.cuts.clear();E.o.userData.uvCuts=null;sync();lines()}],['-'],['Save the layout as a picture…',()=>{const n=2048,c=P3().guide(E.o.geometry,n,n);c.toBlob(b=>b&&K().download(b,(E.o.name||'model').replace(/[^\w\- ]+/g,'_')+'-layout.png'))}],['Edit the picture in 2D…',()=>{const o=E.o;K().extExit(true);P3().edit2D(o)}]]);
}
function tools(et){et.innerHTML=''}
function exit(){const e=E;if(!e)return;E=null;if(e.kb){K().commit('Move layout')}if(e.real){e.o.material=e.real;K().applyMat(e.o)}if(e.ln){e.ln.parent&&e.ln.parent.remove(e.ln);e.ln.geometry.dispose()}if(e.ro)e.ro.disconnect();if(e.w)setTimeout(()=>{if(!E||E.w!==e.w)e.w.remove()},0);try{K().reeval(e.o)}catch(x){}}
/* opened from the paint mode, closing goes back to painting */
async function open(o){const st=K().st;let back=null;if(st.ext&&st.ext.id==='paint'){const ids=P3().s.ids.slice();back=()=>{const L=ids.map(K().byUuid).filter(Boolean);if(L.length)P3().enter(L,true).then(()=>K().syncTop())};await P3().idle();K().extExit(true)}await enter(o);if(E)E.back=back}

const css=document.createElement('style');css.textContent=`#s3dWin .uvw{position:relative;flex:none;width:min(36vw,560px);display:flex;flex-direction:column;background:var(--panel,#18191d);border-left:1px solid var(--line2,#34353c);z-index:4}
#s3dWin .uvT,#s3dWin .uvB{display:flex;align-items:center;gap:5px;flex-wrap:wrap;padding:6px 8px;border-bottom:1px solid var(--edge,#2b2d33)}#s3dWin .uvB{border:0;border-top:1px solid var(--edge,#2b2d33);gap:12px;font-size:11.5px}#s3dWin .uvT b{margin-right:4px}#s3dWin .uvT .i{padding:5px 6px}#s3dWin .uvI{color:var(--dim);margin-left:auto}#s3dWin .uvB [hidden]{display:none}
#s3dWin .uvC{flex:1;min-height:0;position:relative}#s3dWin .uvC canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}#s3dWin .uvZ{position:absolute;left:-3px;top:0;bottom:0;width:6px;cursor:col-resize}#s3dWin .uvZ:hover{background:var(--acc,#4f7cff);opacity:.5}`;document.head.appendChild(css);
function boot(){const k=K();if(!k||!window.SupPaint3D){setTimeout(boot,60);return}k.MODES3.uv={label:'Layout',title:'Layout editor',bar:false,enter}}
boot();
window.SupUVEdit={open,enter,get e(){return E},act,project,at,draw,unfold,fitView};
})();
