/* Supreme rulers, guides and smart snapping.
   - Rulers (View › Rulers, Ctrl+R) along the top and left of the canvas, in document pixels.
     Drag out of a ruler to make a guide; drag a guide with the Move tool; drag it off the canvas to delete.
   - Snapping (View › Snap): moving a layer snaps its edges and centre to the canvas edges and
     centre, to guides and to other layers, with pink smart guides showing what lined up.
   Exposes window.SupSnap = {snapMove, drawSnapLines, toggleRulers}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const RW=20;
let on=false,top=null,left=null,corner=null,raf=0,last='',cursor=null;
try{on=localStorage.getItem('supRulers')==='1'}catch(e){}
const vp=()=>document.getElementById('viewPortEl'),stage=()=>document.getElementById('stageEl');

/* ---------------- rulers ---------------- */
function build(){
  const main=document.getElementById('mainEl');if(!main||top)return;
  const mk=(cls)=>{const c=document.createElement('canvas');c.className='rulerCv '+cls;main.appendChild(c);return c};
  top=mk('rTop');left=mk('rLeft');corner=document.createElement('div');corner.className='rulerCorner';corner.title='Rulers (Ctrl+R)';main.appendChild(corner);
  top.title='Drag down to add a horizontal guide';left.title='Drag right to add a vertical guide';
  top.addEventListener('pointerdown',(e)=>newGuide(e,'h'));left.addEventListener('pointerdown',(e)=>newGuide(e,'v'));
  vp().addEventListener('pointermove',(e)=>{cursor={x:e.clientX,y:e.clientY};});
  vp().addEventListener('pointerleave',()=>{cursor=null});
}
function place(){
  const v=vp(),m=document.getElementById('mainEl');if(!v||!m||!top)return false;
  const vr=v.getBoundingClientRect(),mr=m.getBoundingClientRect(),z=parseFloat(getComputedStyle(m).zoom)||1;
  const l=(vr.left-mr.left)/z,t=(vr.top-mr.top)/z,w=v.clientWidth,h=v.clientHeight;
  const set=(el,x,y,W,H)=>{el.style.left=x+'px';el.style.top=y+'px';el.style.width=W+'px';el.style.height=H+'px'};
  set(top,l+RW,t,Math.max(0,w-RW),RW);set(left,l,t+RW,RW,Math.max(0,h-RW));set(corner,l,t,RW,RW);
  return true;
}
function niceStep(z){ // pixels of document per labelled tick, so labels are ~70 screen px apart
  const target=70/z,p=Math.pow(10,Math.floor(Math.log10(target)));for(const m of [1,2,5,10])if(p*m>=target)return p*m;return p*10;
}
function draw(){
  if(!on||!top)return;
  const st=stage();if(!st)return;
  place();
  const sr=st.getBoundingClientRect(),tr=top.getBoundingClientRect(),lr=left.getBoundingClientRect();
  const z=sr.width/Math.max(1,S().docW);
  const key=[sr.left,sr.top,sr.width,tr.width,lr.height,cursor&&cursor.x,cursor&&cursor.y].join('|');
  if(key===last)return;last=key;
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const css=getComputedStyle(document.documentElement);
  const bg=css.getPropertyValue('--chrome').trim()||'#16161a',ink=css.getPropertyValue('--dim').trim()||'#8d8d98',hi=css.getPropertyValue('--hi').trim()||'#ff8a2b';
  const drawOne=(cv,horiz)=>{
    const r=cv.getBoundingClientRect(),W=Math.max(1,Math.round(r.width*dpr)),H=Math.max(1,Math.round(r.height*dpr));
    if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
    const g=cv.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,r.width,r.height);
    g.fillStyle=bg;g.fillRect(0,0,r.width,r.height);
    const len=horiz?r.width:r.height,origin=horiz?sr.left-r.left:sr.top-r.top;
    const step=niceStep(z),minor=step/(step>=10?10:5);
    g.strokeStyle=ink;g.fillStyle=ink;g.lineWidth=1;g.font='9.5px Inter,system-ui,sans-serif';g.textBaseline='top';
    const d0=Math.floor((-origin)/z/minor)*minor,d1=(len-origin)/z;
    g.beginPath();
    for(let d=d0;d<=d1;d+=minor){
      const s=Math.round(origin+d*z)+0.5,major=Math.abs(d/step-Math.round(d/step))<1e-6,half=!major&&Math.abs((d*2/step)-Math.round(d*2/step))<1e-6;
      const tl=major?RW:half?RW*0.45:RW*0.25;
      if(horiz){g.moveTo(s,RW);g.lineTo(s,RW-tl)}else{g.moveTo(RW,s);g.lineTo(RW-tl,s)}
      if(major){const lab=String(Math.round(d));if(horiz)g.fillText(lab,s+3,2);else{g.save();g.translate(2,s+3);g.rotate(Math.PI/2);g.fillText(lab,0,-9);g.restore()}}
    }
    g.stroke();
    // guides & cursor
    g.fillStyle='rgba(0,212,255,.9)';
    for(const gd of S().guides||[]){if((gd.o==='v')!==horiz)continue;const s=origin+gd.p*z;if(horiz)g.fillRect(s-1,0,2,RW);else g.fillRect(0,s-1,RW,2)}
    if(cursor){const s=horiz?cursor.x-r.left:cursor.y-r.top;g.fillStyle=hi;if(horiz)g.fillRect(s-0.5,0,1,RW);else g.fillRect(0,s-0.5,RW,1)}
    g.fillStyle=css.getPropertyValue('--edge').trim()||'#000';if(horiz)g.fillRect(0,RW-1,r.width,1);else g.fillRect(RW-1,0,1,r.height);
  };
  drawOne(top,true);drawOne(left,false);
}
function loop(){raf=0;if(!on)return;try{draw()}catch(e){}raf=requestAnimationFrame(loop)}
function setRulers(v){
  on=!!v;try{localStorage.setItem('supRulers',on?'1':'0')}catch(e){}
  if(on){build();for(const el of [top,left,corner])el.hidden=false;vp().classList.add('withRulers');last='';if(!raf)raf=requestAnimationFrame(loop)}
  else{for(const el of [top,left,corner])if(el)el.hidden=true;const v=vp();if(v)v.classList.remove('withRulers')}
}
function toggleRulers(){setRulers(!on);try{C().toast(on?'Rulers on — drag from a ruler to add a guide':'Rulers off')}catch(e){}}

/* ---------------- guides: create / move / delete ---------------- */
function docPt(e){const sr=stage().getBoundingClientRect();return {x:(e.clientX-sr.left)/sr.width*S().docW,y:(e.clientY-sr.top)/sr.height*S().docH,inside:e.clientX>=sr.left&&e.clientX<=sr.right&&e.clientY>=sr.top&&e.clientY<=sr.bottom}}
function dragGuide(e,g,isNew){
  e.preventDefault();e.stopPropagation();
  const tgt=e.currentTarget||e.target;try{tgt.setPointerCapture(e.pointerId)}catch(_){}
  document.body.classList.add(g.o==='v'?'guideDragV':'guideDragH');
  const was=isNew?null:g.p;let done=false;
  const mv=(ev)=>{const p=docPt(ev);let v=g.o==='v'?p.x:p.y;
    if(S().snap!==false&&!ev.shiftKey){const z=stage().getBoundingClientRect().width/S().docW,th=6/z;const lim=g.o==='v'?S().docW:S().docH;for(const c of [0,lim/2,lim])if(Math.abs(v-c)<th)v=c}
    g.p=Math.round(v);g._out=!p.inside;try{C().render()}catch(_){}last=''};
  const up=(ev)=>{if(done)return;done=true;tgt.removeEventListener('pointermove',mv);tgt.removeEventListener('pointerup',up);tgt.removeEventListener('pointercancel',up);document.body.classList.remove('guideDragV','guideDragH');
    if(g._out){const i=S().guides.indexOf(g);if(i>=0)S().guides.splice(i,1);if(!isNew)try{C().toast('Guide removed')}catch(_){}}
    const gone=g._out;delete g._out;if(isNew?!gone:gone||g.p!==was)try{C().pushHistory(isNew?'New guide':gone?'Delete guide':'Move guide')}catch(_){}
    try{C().render()}catch(_){}last=''};
  tgt.addEventListener('pointermove',mv);tgt.addEventListener('pointerup',up);tgt.addEventListener('pointercancel',up);
}
function newGuide(e,o){if(e.button!==0)return;const g={o,p:0,_out:true};S().guides.push(g);dragGuide(e,g,true)}
// Move tool: grab an existing guide (before the tool sees the click)
function grabGuide(e){
  if(e.button!==0||S().tool!=='move'||S().guidesLocked||!(S().guides||[]).length)return;
  const sr=stage().getBoundingClientRect(),z=sr.width/S().docW;
  for(const g of S().guides){const s=g.o==='v'?sr.left+g.p*z:sr.top+g.p*z,c=g.o==='v'?e.clientX:e.clientY;
    if(Math.abs(s-c)<=4){dragGuide(e,g,false);e.stopImmediatePropagation();return}}
}
function hoverGuide(e){
  if(S().tool!=='move'||!(S().guides||[]).length)return;
  const ovl=document.getElementById('overlayCanvasEl');if(!ovl)return;
  const sr=stage().getBoundingClientRect(),z=sr.width/S().docW;let cur='';
  for(const g of S().guides){const s=g.o==='v'?sr.left+g.p*z:sr.top+g.p*z,c=g.o==='v'?e.clientX:e.clientY;if(Math.abs(s-c)<=4){cur=g.o==='v'?'col-resize':'row-resize';break}}
  ovl.style.cursor=cur;
}

/* ---------------- snapping while moving a layer ---------------- */
let boundsCache=new WeakMap();
function opaqueBounds(L){ // content bounds of a layer in doc coords (cached per canvas+size)
  const c=L.canvas;if(!c)return null;
  let b=boundsCache.get(c);
  if(!b||b.w!==c.width||b.h!==c.height||b.v!==c.__ver){
    const k=Math.min(1,256/Math.max(c.width,c.height)),w=Math.max(1,Math.round(c.width*k)),h=Math.max(1,Math.round(c.height*k));
    const t=document.createElement('canvas');t.width=w;t.height=h;const g=t.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0,w,h);
    const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    b=x1<0?{empty:true}:{x0:x0/k,y0:y0/k,x1:(x1+1)/k,y1:(y1+1)/k};b.w=c.width;b.h=c.height;b.v=c.__ver;boundsCache.set(c,b);
  }
  if(b.empty)return null;
  return {x0:(L.x||0)+b.x0,y0:(L.y||0)+b.y0,x1:(L.x||0)+b.x1,y1:(L.y||0)+b.y1};
}
let drag=null;
function snapMove(L,nx,ny,ev){
  if(S().snap===false||(ev&&ev.shiftKey)){drag=null;return {x:nx,y:ny,lines:[]}}
  if(!drag||drag.id!==L.id){ // targets are gathered once per drag (bounds measured fresh)
    boundsCache=new WeakMap();
    const W=S().docW,H=S().docH,tx=[0,W/2,W],ty=[0,H/2,H];
    for(const g of S().guides||[])(g.o==='v'?tx:ty).push(g.p);
    try{const G=window.SupPro&&window.SupPro.gridCfg();if(G&&G.on&&G.snap){const st=Math.max(2,(+G.every||100)/Math.max(1,G.subs|0));if(W/st<=400&&H/st<=400){for(let v=st;v<W;v+=st)tx.push(v);for(let v=st;v<H;v+=st)ty.push(v)}}}catch(e){}
    try{C().eachLeaf(null,(o)=>{if(o.id===L.id||o.visible===false)return;const b=opaqueBounds(o);if(!b)return;tx.push(b.x0,(b.x0+b.x1)/2,b.x1);ty.push(b.y0,(b.y0+b.y1)/2,b.y1)})}catch(e){}
    const own=(()=>{const ox=L.x,oy=L.y;L.x=0;L.y=0;const b=opaqueBounds(L);L.x=ox;L.y=oy;return b})();
    drag={id:L.id,tx,ty,own};
  }
  const own=drag.own;if(!own)return {x:nx,y:ny,lines:[]};
  const z=(stage().getBoundingClientRect().width/S().docW)||1,th=7/z;
  const edgesX=[own.x0,(own.x0+own.x1)/2,own.x1].map(v=>v+nx),edgesY=[own.y0,(own.y0+own.y1)/2,own.y1].map(v=>v+ny);
  const best=(edges,targets)=>{let bd=th+1,off=0,at=null;for(const e of edges)for(const t of targets){const d=t-e;if(Math.abs(d)<Math.abs(bd)){bd=d;off=d;at=t}}return Math.abs(bd)<=th?{off,at}:null};
  const bx=best(edgesX,drag.tx),by=best(edgesY,drag.ty);
  const x=nx+(bx?Math.round(bx.off):0),y=ny+(by?Math.round(by.off):0),lines=[];
  if(bx)lines.push({o:'v',p:bx.at});if(by)lines.push({o:'h',p:by.at});
  return {x,y,lines};
}
function endDrag(){drag=null}
function drawSnapLines(lines){
  if(!lines||!lines.length)return;
  const ov=document.getElementById('overlayCanvasEl');if(!ov)return;const x=ov.getContext('2d'),k=ov.width/S().docW;
  x.save();x.setTransform(k,0,0,k,0,0);x.strokeStyle='#ff3fa4';x.lineWidth=1.5/k;
  for(const l of lines){x.beginPath();if(l.o==='v'){x.moveTo(l.p,0);x.lineTo(l.p,S().docH)}else{x.moveTo(0,l.p);x.lineTo(S().docW,l.p)}x.stroke()}
  x.restore();
}

/* ---------------- wiring ---------------- */
const st=document.createElement('style');
st.textContent=`.rulerCv,.rulerCorner{position:absolute;z-index:6;display:block}
.rulerCv[hidden],.rulerCorner[hidden]{display:none}
.rTop{cursor:row-resize}.rLeft{cursor:col-resize}
.rulerCorner{background:var(--chrome,#16161a);border-right:1px solid var(--edge,#000);border-bottom:1px solid var(--edge,#000)}
#viewPortEl.withRulers{padding:${40+RW}px 40px 40px ${40+RW}px}
body.guideDragV,body.guideDragV *{cursor:col-resize!important}
body.guideDragH,body.guideDragH *{cursor:row-resize!important}`;
document.head.appendChild(st);
function boot(){
  try{
    const M=window.SupUI.MENUS,view=M.find(m=>m.label==='View');
    if(view&&!view.items.some(i=>i.label==='Rulers')){
      const at=view.items.findIndex(i=>i.label==='Add guide…');
      view.items.splice(at,0,{label:'Rulers',key:'Ctrl+R',fn:toggleRulers},{label:'Snap to guides & layers',fn:()=>{S().snap=S().snap===false;try{C().toast(S().snap!==false?'Snapping on (hold Shift to move freely)':'Snapping off')}catch(e){}}});
    }
  }catch(e){}
  window.addEventListener('keydown',(e)=>{const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&(e.key==='r'||e.key==='R')){e.preventDefault();e.stopPropagation();toggleRulers()}},true);
  const ovl=document.getElementById('overlayCanvasEl');
  if(ovl){ovl.addEventListener('pointerdown',grabGuide,true);ovl.addEventListener('pointermove',hoverGuide)}
  window.addEventListener('pointerup',endDrag);
  window.addEventListener('resize',()=>{last=''});
  try{window.SupPalette&&window.SupPalette.register({id:'x:rulers',name:'Show / hide rulers',path:'View',icon:'grid-3x3',run:toggleRulers})}catch(e){}
  if(on)setRulers(true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupSnap={snapMove,drawSnapLines,toggleRulers,setRulers,endDrag};
})();
