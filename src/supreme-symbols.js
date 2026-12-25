/* Supreme symbols — reusable, linked artwork (like symbols in Animate).
   Layer › Convert to symbol (F8) turns a layer into a symbol. Place more instances from
   the Symbols library; each instance has its own position, size, rotation, opacity and
   frames, but they share one drawing: paint on any instance and all of them update.
   Model: S.symbols = {id:{name, canvas}};  instance layers carry L.sym = id.
   Exposes window.SupSymbols. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isGroup=(L)=>L&&L.type==='group';
const lib=()=>S().symbols||(S().symbols={});
function leaves(){const a=[];try{C().eachLeaf(null,L=>a.push(L))}catch(e){}return a}
function instances(id){return leaves().filter(L=>L.sym===id)}
function refresh(){try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}try{C().invalidateFlat();C().render()}catch(e){}}

// crop a canvas to its visible pixels → {c, x, y}
function trim(src){
  const w=src.width,h=src.height,d=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++){const r=y*w*4;for(let x=0;x<w;x++)if(d[r+x*4+3]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0)return null;
  const c=C().mkCanvas(x1-x0+1,y1-y0+1);c.getContext('2d').drawImage(src,-x0,-y0);return {c,x:x0,y:y0};
}
function convert(){
  const L=C().getActive();if(!L||isGroup(L)){toast('Select a picture layer to turn into a symbol');return null}
  if(L.sym&&lib()[L.sym]){toast('“'+L.name+'” is already an instance of “'+lib()[L.sym].name+'”');return null}
  const t=trim(L.canvas);if(!t){toast('That layer is empty');return null}
  // keep instance layers tight around the drawing so instances are easy to move and rotate
  L.canvas=t.c;L.x=(+L.x||0)+t.x;L.y=(+L.y||0)+t.y;L.pristine=null;
  const id='s'+Math.random().toString(36).slice(2,8);
  lib()[id]={name:L.name.replace(/ · frame \d+$/,''),canvas:C().cloneCanvas(L.canvas)};
  L.sym=id;mark(L);
  C().pushHistory('Convert to symbol');refresh();
  toast('“'+lib()[id].name+'” is now a symbol — place more from Layer › Symbols…');
  return id;
}
function place(id,x,y){
  const s=lib()[id];if(!s)return null;
  const c=C().cloneCanvas(s.canvas);
  const L=C().addLayer(s.name+' '+(instances(id).length+1),c);
  L.sym=id;
  L.x=Math.round((x!=null?x:S().docW/2)-c.width/2);L.y=Math.round((y!=null?y:S().docH/2)-c.height/2);mark(L);
  C().pushHistory('Place symbol');refresh();return L;
}
function breakLink(L){
  L=L||C().getActive();if(!L||!L.sym){toast('That layer isn’t a symbol instance');return}
  L.sym=null;delete L.symK;C().pushHistory('Break symbol link');refresh();toast('Link broken — “'+L.name+'” is now an ordinary layer');
}
function samePixels(a,b){
  if(a.width!==b.width||a.height!==b.height)return false;
  const da=a.getContext('2d',{willReadFrequently:true}).getImageData(0,0,a.width,a.height).data;
  const db=b.getContext('2d',{willReadFrequently:true}).getImageData(0,0,b.width,b.height).data;
  for(let i=0;i<da.length;i+=4)if(da[i+3]!==db[i+3]||(da[i+3]&&(da[i]!==db[i]||da[i+1]!==db[i+1]||da[i+2]!==db[i+2])))return false;
  return true;
}
/* The edited instance → master → every other instance.
   An instance shows the master stretched by L.symK (1,1 = as drawn) at its own place and turn. L._at remembers how it stood
   when everything last agreed, so an edit can be told from a move or a stretch, and be carried back into the master's own
   size and angle whatever the instance looks like. */
const kOf=(L)=>Array.isArray(L.symK)&&L.symK[0]&&L.symK[1]?L.symK:[1,1];
function mark(L){L._at={x:+L.x||0,y:+L.y||0,rot:+L.rot||0,k:kOf(L).slice(),w:L.canvas.width,h:L.canvas.height,c:L.canvas,v:C().verOf(L.canvas)}}
const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
// pixel of a picture → document, for a picture of w×h at x,y turned about its middle
const at=(x,y,w,h,rot)=>{const a=(rot||0)*Math.PI/180,c=Math.cos(a),n=Math.sin(a);return [c,n,-n,c,x+w/2-c*w/2+n*h/2,y+h/2-n*w/2-c*h/2]};
// the master as one instance shows it
function shown(m,k){const w=Math.max(1,Math.round(m.width*Math.abs(k[0]))),h=Math.max(1,Math.round(m.height*Math.abs(k[1])));if(k[0]===1&&k[1]===1)return C().cloneCanvas(m);const c=C().mkCanvas(w,h),g=c.getContext('2d');if(k[0]<0){g.translate(w,0);g.scale(-1,1)}if(k[1]<0){g.translate(0,h);g.scale(1,-1)}C().drawScaled(g,m,0,0,w,h);return c}
function shiftFrames(O,dx,dy){const A=S().anim;if(!A||!A.frames||(!dx&&!dy))return;for(const f of window.SupAnim&&window.SupAnim.states?window.SupAnim.states():A.frames){const p=f.props&&f.props[O.id];if(p&&p.x!=null){p.x+=dx;p.y+=dy}}}
// shows the new master on an instance; ox,oy = how far the master grew to the left and top, in master pixels
function renew(O,m,ox,oy,base){
  const A=base||O._at||{x:+O.x||0,y:+O.y||0,rot:+O.rot||0,k:kOf(O),w:O.canvas.width,h:O.canvas.height},k=A.k,c=shown(m,k),a=A.rot*Math.PI/180,cs=Math.cos(a),sn=Math.sin(a);
  const dX=-(k[0]<0?m.width-ox-A.w/Math.abs(k[0]):ox)*Math.abs(k[0]),dY=-(k[1]<0?m.height-oy-A.h/Math.abs(k[1]):oy)*Math.abs(k[1]),u=dX+(c.width-A.w)/2,v=dY+(c.height-A.h)/2,cx=A.x+A.w/2+cs*u-sn*v,cy=A.y+A.h/2+sn*u+cs*v;
  const x0=+O.x||0,y0=+O.y||0;O.canvas=c;O.rot=A.rot;O.x=A.rot?cx-c.width/2:Math.round(cx-c.width/2);O.y=A.rot?cy-c.height/2:Math.round(cy-c.height/2);O.pristine=null;if(!base)shiftFrames(O,O.x-x0,O.y-y0);mark(O);
}
function pushFrom(L){
  const s=lib()[L.sym],A=L._at;if(!s)return false;const k=kOf(L);
  if(!A){mark(L);if(k[0]!==1||k[1]!==1||samePixels(L.canvas,s.canvas))return false;L._at.w=s.canvas.width;L._at.h=s.canvas.height}
  else if(A.c===L.canvas&&A.v===C().verOf(L.canvas)){if(A.x!==L.x||A.y!==L.y||A.rot!==(+L.rot||0))mark(L);return false}
  else if(A.k[0]!==k[0]||A.k[1]!==k[1]){mark(L);return false} // stretched, not painted
  const B=L._at===A?A:L._at,plain=k[0]===1&&k[1]===1&&!B.rot&&!L.rot;let ox=0,oy=0,m;
  if(plain){if(samePixels(L.canvas,s.canvas)){mark(L);return false} // only as large as the drawing, not the whole page
    const dx=Math.round((+L.x||0)-B.x),dy=Math.round((+L.y||0)-B.y),b=C().alphaBounds(L.canvas,0);let x0=0,y0=0,x1=s.canvas.width,y1=s.canvas.height;if(b){x0=Math.min(x0,b.x+dx);y0=Math.min(y0,b.y+dy);x1=Math.max(x1,b.x+b.w+dx);y1=Math.max(y1,b.y+b.h+dy)}
    m=C().mkCanvas(x1-x0,y1-y0);m.getContext('2d').drawImage(L.canvas,dx-x0,dy-y0);ox=-x0;oy=-y0}
  else{ // back into the master's own size and angle
    const K=[B.k[0],0,0,B.k[1],B.k[0]<0?B.w:0,B.k[1]<0?B.h:0],M=mul(C().invM(mul(at(B.x,B.y,B.w,B.h,B.rot),K)),at(+L.x||0,+L.y||0,L.canvas.width,L.canvas.height,+L.rot||0)),b=C().alphaBounds(L.canvas,0);
    let x0=0,y0=0,x1=s.canvas.width,y1=s.canvas.height;if(b)for(const p of [[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]]){const q=C().mapPt(M,p[0],p[1]);x0=Math.min(x0,Math.floor(q[0]+0.01));y0=Math.min(y0,Math.floor(q[1]+0.01));x1=Math.max(x1,Math.ceil(q[0]-0.01));y1=Math.max(y1,Math.ceil(q[1]-0.01))}
    m=C().xfCanvas(L.canvas,0,0,M,true,[x0,y0,x1,y1]).c;ox=-x0;oy=-y0}
  s.canvas=m;for(const O of instances(L.sym))if(O!==L)renew(O,m,ox,oy);renew(L,m,ox,oy,B);return true;
}
let busy=false;
function sync(){
  if(busy)return;busy=true;
  try{const A0=C().getActive(),all=leaves().filter(O=>O.sym&&lib()[O.sym]),done=new Set();
    // copies that were only moved, turned or stretched since last time (several can be, at once)
    for(const O of all){const A=O._at,k=kOf(O);if(!A)mark(O);else if(A.k[0]!==k[0]||A.k[1]!==k[1]||(A.c===O.canvas&&A.v===C().verOf(O.canvas)&&(A.x!==O.x||A.y!==O.y||A.rot!==(+O.rot||0))))mark(O)}
    // painted ones: the layer being worked on wins
    if(A0&&all.includes(A0))all.unshift(A0);
    for(const O of all){if(done.has(O.sym))continue;if(pushFrom(O)){done.add(O.sym);C().invalidateFlat()}}}
  catch(e){console.warn(e)}finally{busy=false}
}
/* After the document was resized, turned or mirrored the drawings follow: the master is taken from an instance again. */
function relink(o){
  const seen=new Set(),L0=leaves().filter(L=>L.sym);
  if(o&&o.kind==='turn'&&Math.abs(o.M[0])<0.5)for(const L of L0)if(L.symK)L.symK=[L.symK[1],L.symK[0]];
  for(const L of L0){const s=lib()[L.sym];if(!s){L.sym=null;delete L.symK;continue}
    if(o&&!seen.has(L.sym)){seen.add(L.sym);const all=L0.filter(q=>q.sym===L.sym),q=all.find(z=>kOf(z)[0]===1&&kOf(z)[1]===1)||L,k=kOf(q);s.canvas=k[0]===1&&k[1]===1?C().cloneCanvas(q.canvas):shown(q.canvas,[1/k[0],1/k[1]])}}
  for(const L of L0)if(L.sym)mark(L);
}
// undo steps remember the masters too (called by the core for every step)
function snap(){const l=lib(),o={};for(const id in l)o[id]={name:l[id].name,c:C().snapCanvas(l[id].canvas)};return o}
function back(o){if(o){const n={};for(const id in o)n[id]={name:o[id].name,canvas:C().cloneCanvas(o[id].c)};S().symbols=n}relink()}

/* ---------- library window ---------- */
function thumb(c,size){const k=Math.min(size/c.width,size/c.height,1),t=C().mkCanvas(Math.max(1,Math.round(c.width*k)),Math.max(1,Math.round(c.height*k)));t.getContext('2d').drawImage(c,0,0,t.width,t.height);return t.toDataURL()}
function library(){
  const ids=Object.keys(lib());
  const box=UI().openModal(`<h2 style="display:flex;align-items:center;gap:8px">${ico('layers-2')} Symbols</h2>
    <p>One drawing, many copies. Paint on any instance and every copy updates; each copy keeps its own position, size, rotation and frames.</p>
    <div class="symGrid">${ids.length?ids.map(id=>{const s=lib()[id],n=instances(id).length;return `<div class="symCard" data-id="${id}"><div class="symTh"><img src="${thumb(s.canvas,120)}" alt=""></div>
      <input class="symNm" value="${esc(s.name)}" aria-label="Symbol name"><div class="symMeta">${n} instance${n===1?'':'s'} · ${s.canvas.width}×${s.canvas.height}</div>
      <div class="symBtns"><button class="btn primary" data-act="place">${ico('plus')}<span>Place</span></button><button class="btn" data-act="sel" title="Select an instance">${ico('move')}</button><button class="btn" data-act="del" title="Delete symbol (instances become ordinary layers)">${ico('trash-2')}</button></div></div>`}).join(''):`<div class="wnEmpty">${ico('layers-2')}<b>No symbols yet</b><span>Turn the layer you are on into one with the button below, or press <kbd>F8</kbd> any time.</span></div>`}</div>
    <div class="btnRow" style="justify-content:space-between"><button class="btn" id="symConv">${ico('plus')}<span>Convert active layer (F8)</span></button><button class="btn primary" id="mOk">Done</button></div>`);
  try{box.classList.add('wide')}catch(e){}
  box.querySelector('#mOk').onclick=()=>window.supCloseModal();
  box.querySelector('#symConv').onclick=()=>{if(convert())library()};
  box.querySelectorAll('.symCard').forEach(card=>{
    const id=card.dataset.id;
    card.querySelector('.symNm').onchange=(e)=>{const v=e.target.value.trim().slice(0,80);if(v&&v!==lib()[id].name){lib()[id].name=v;C().pushHistory('Rename symbol')}};
    card.querySelector('[data-act=place]').onclick=()=>{place(id);library()};
    card.querySelector('[data-act=sel]').onclick=()=>{const L=instances(id)[0];if(L){S().activeId=L.id;refresh();window.supCloseModal()}else toast('No instances on the canvas')};
    card.querySelector('[data-act=del]').onclick=()=>{for(const L of instances(id)){L.sym=null;delete L.symK}delete lib()[id];C().pushHistory('Delete symbol');library()};
  });
}

/* ---------- project files ---------- */
function exportLib(){const o={};for(const id in lib()){const s=lib()[id];try{o[id]={name:s.name,png:C().encPNG(s.canvas)}}catch(e){}}return Object.keys(o).length?o:null}
async function importLib(d){
  S().symbols={};if(!d||typeof d!=='object')return;
  for(const id in d){const s=d[id];if(!s||!/^data:image\//.test(String(s.png||''))||!/^[\w-]{1,40}$/.test(id))continue;
    await new Promise(res=>{const im=new Image();im.onload=()=>{const c=C().mkCanvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);S().symbols[id]={name:String(s.name||'Symbol'),canvas:c};res()};im.onerror=()=>res();im.src=s.png});
  }
}

const st=document.createElement('style');
st.textContent=`.symGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;max-height:56vh;overflow:auto;margin-bottom:12px}
.symCard{border:1px solid var(--line2,#333);background:var(--well,#151518);padding:8px;display:flex;flex-direction:column;gap:6px}
.symTh{height:120px;display:flex;align-items:center;justify-content:center;background:repeating-conic-gradient(#2a2a2f 0 25%,#202024 0 50%) 0 0/14px 14px}
.symTh img{max-width:100%;max-height:120px}
.symNm{background:transparent;border:1px solid transparent;color:var(--txt,#eee);font-weight:600;padding:2px 4px}.symNm:focus{border-color:var(--acc)}
.symMeta{color:var(--dim,#999);font-size:11px}.symBtns{display:flex;gap:4px}.symBtns .btn{padding:4px 8px}.symBtns .primary{flex:1}`;
document.head.appendChild(st);

function boot(){
  try{
    const M=UI().MENUS,lay=M.find(m=>m.label==='Layer');
    if(lay&&!lay.items.some(i=>i.label==='Convert to symbol')){
      lay.items.push({label:'—'},{label:'Convert to symbol',key:'F8',fn:convert},{label:'Symbols…',fn:library},{label:'Break symbol link',fn:()=>breakLink()});
    }
  }catch(e){}
  window.addEventListener('keydown',(e)=>{const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;if(e.key==='F8'){e.preventDefault();convert()}},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupSymbols={sync,snap,back,convert,place,breakLink,library,sync,relink,instances,exportLib,importLib,lib};
})();
