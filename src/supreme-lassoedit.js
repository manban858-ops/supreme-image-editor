/* Supreme lasso point editor: reshape a committed lasso/rect/ellipse selection.
   Lasso selections stay vector (S.selPath.pts) when drawn unfeathered; this
   sheet lets you grab those points AFTER release: drag anchors, drag edge
   dots to insert, Alt/right-click to delete, drag inside to move all.
   The live mask is recomputed as backup minus original-shape plus edited
   shape, so additive/subtractive unions drawn earlier are preserved.
   Enter commits ('Edit lasso points'), Esc cancels. Exposes window.SupLassoEdit. */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup;
const $=(s)=>document.querySelector(s);
function ov(){return document.querySelector('#overlayCanvasEl')}
function toDoc(e){const r=ov().getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH}}

/* ---------------- geometry helpers ---------------- */
function perpDist(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
  if(l2<1e-12)return Math.hypot(p.x-a.x,p.y-a.y);
  let t=((p.x-a.x)*dx+(p.y-a.y)*dy)/l2;t=Math.max(0,Math.min(1,t));
  return Math.hypot(p.x-(a.x+t*dx),p.y-(a.y+t*dy));
}
// Ramer-Douglas-Peucker on a closed loop (dense pointer trails -> usable anchors)
function simplify(pts,tol){
  if(pts.length<4)return pts.map(p=>({...p}));
  const src=pts.concat([{...pts[0]}]);
  const keep=new Array(src.length).fill(false);
  keep[0]=keep[src.length-1]=true;
  const stack=[[0,src.length-1]];
  while(stack.length){
    const [a,b]=stack.pop();
    let dmax=0,idx=-1;
    for(let i=a+1;i<b;i++){const d=perpDist(src[i],src[a],src[b]);if(d>dmax){dmax=d;idx=i}}
    if(dmax>tol){keep[idx]=true;stack.push([a,idx],[idx,b])}
  }
  const out=[];
  for(let i=0;i<src.length-1;i++)if(keep[i])out.push({...src[i]});
  return out.length>=3?out:pts.slice(0,3).map(p=>({...p}));
}
function pip(p,pts){
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const a=pts[i],b=pts[j];
    if(((a.y>p.y)!==(b.y>p.y))&&(p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x))inside=!inside;
  }
  return inside;
}
function fillPoly(g,pts){
  g.beginPath();
  pts.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));
  g.closePath();g.fill();
}
function segProj(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,l2=dx*dx+dy*dy;
  let t=l2<1e-12?0:((p.x-a.x)*dx+(p.y-a.y)*dy)/l2;t=Math.max(0,Math.min(1,t));
  return {x:a.x+t*dx,y:a.y+t*dy,t};
}

/* ---------------- state ---------------- */
let LE=null, rafId=0, scratch=null, lastCursor=null;
function isActive(){return !!LE}
function pushPts(){
  if(!LE)return;
  try{
    LE.past.push(LE.pts.map(p=>({...p})));
    if(LE.past.length>60)LE.past.shift();
    LE.future.length=0;
  }catch(e){}
}
function samePts(a,b){
  if(!a||!b||a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(Math.abs(a[i].x-b[i].x)>1e-9||Math.abs(a[i].y-b[i].y)>1e-9)return false;
  return true;
}
function undo(){
  if(!LE)return;
  let cur=LE.pts,s;
  while((s=LE.past.pop())){if(!samePts(s,cur)){LE.future.push(cur);LE.pts=s;LE.sel=-1;renderMask();return}cur=s}
  cancel();try{C().toast('Lasso edit cancelled')}catch(e){}
}
function redo(){
  if(!LE)return;
  const s=LE.future.pop();
  if(!s){try{C().toast('Nothing to redo')}catch(e){}return}
  LE.past.push(LE.pts.map(p=>({...p})));LE.pts=s;LE.sel=-1;renderMask();
}

function editableSource(){
  const sp=S().selPath;
  if(!sp||!C().hasSel())return {err:'Draw a lasso selection first'};
  if(sp.kind==='poly'&&sp.pts&&sp.pts.length>=3)return {pts:sp.pts.map(p=>({x:p.x,y:p.y}))};
  if(sp.kind==='rect'&&isFinite(sp.x)){
    const {x,y,w,h}=sp;
    return {pts:[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}]};
  }
  if(sp.kind==='ellipse'&&isFinite(sp.x)){
    const cx=sp.x+sp.w/2,cy=sp.y+sp.h/2,rx=Math.abs(sp.w/2),ry=Math.abs(sp.h/2),pts=[];
    for(let i=0;i<64;i++){const a=i/64*Math.PI*2;pts.push({x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry})}
    return {pts};
  }
  let why='This selection is raster-only (feather, wand, subject or grown)';
  if((S().feather||0)>0)why+=' — set Feather to 0 before drawing to keep lassos editable';
  return {err:why};
}

function open(){
  try{
    // toggle: clicking Points while already editing commits (turns it off)
    if(LE){commit();return}
    if(window.SupTools&&window.SupTools.isLassoDrawing&&window.SupTools.isLassoDrawing()){C().toast('Finish the lasso loop first');return}
    if(window.SupXForm&&window.SupXForm.isActive()){C().toast('Finish the transform first');return}
    if(S().transform){C().toast('Finish the free transform first');return}
    // editing points is a lasso-tool activity: switch there so the
    // Done/Cancel row is always visible (otherwise there'd be no off switch)
    try{if(S().tool!=='lasso'&&window.SupUI&&window.SupUI.setTool)window.SupUI.setTool('lasso')}catch(e){S().tool='lasso'}
    const src=editableSource();
    if(src.err){C().toast(src.err,0,null,true);return}
    if(src.pts.length<3){C().toast('Selection is empty');return}
    let tol=1.5,pts=simplify(src.pts,tol);
    try{
      const d=Math.max(0,Math.min(100,+(S().lassoDensity??35)));
      tol=0.8+(100-d)/100*4; // 0.8 dense … 4.8 sparse; default 35 → ~3.4
      pts=simplify(src.pts,tol);
      const cap=Math.round(60+d*1.2); // 60 … 180 anchors; default ~102
      let guard=tol;
      while(pts.length>cap&&guard<16){guard*=1.6;pts=simplify(src.pts,guard)}
    }catch(e){}
    LE={
      pts,dense:src.pts.map(p=>({...p})),base:S().selPath?JSON.parse(JSON.stringify(S().selPath)):null,
      backup:C().cloneCanvas(C().selCanvas),drag:null,sel:-1,
      past:[],future:[],h0:S().hIndex,savedTool:S().tool,
    };
    S().lassoEdit=true;
    renderMask();
    try{window.SupUI&&window.SupUI.buildOptions&&window.SupUI.buildOptions()}catch(e){}
    try{window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}
    startLoop();
    supHint('Drag points · drag the round handles to insert · Alt/right-click deletes · Enter done');
  }catch(e){try{C().toast('Lasso edit failed: '+(e.message||e))}catch(_){}cleanup()}
}
function cleanup(){
  LE=null;try{S().lassoEdit=false}catch(e){}
  if(rafId){cancelAnimationFrame(rafId);rafId=0}
  try{window.SupUI&&window.SupUI.buildOptions&&window.SupUI.buildOptions()}catch(e){}
  lastCursor=null;try{if(ov())ov().style.cursor=''}catch(e){}
}
function renderMask(){
  if(!LE)return;
  try{
    const W=S().docW,H=S().docH;
    if(!scratch||scratch.width!==W||scratch.height!==H)scratch=C().mkCanvas(W,H);
    const g=scratch.getContext('2d');
    g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.drawImage(LE.backup,0,0);
    g.globalCompositeOperation='destination-out';g.fillStyle='#000';fillPoly(g,LE.dense);
    g.globalCompositeOperation='source-over';g.fillStyle='#fff';fillPoly(g,LE.pts);
    g.restore();
    C().selEnsure();
    const sc=C().selCtx;
    sc.save();sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,W,H);sc.drawImage(scratch,0,0);sc.restore();
    S().selPath={kind:'poly',pts:LE.pts.map(p=>({...p}))};
    const info=$('#leInfo');if(info)info.textContent=LE.pts.length+' pts';
  }catch(e){try{LE.lastErr=String(e&&e.message||e)}catch(_){}}
  C().render();
}
function commit(){
  if(!LE)return;
  try{
    renderMask();
    try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
    C().pushHistory('Edit lasso points');
  }catch(e){try{C().toast('Commit failed: '+(e.message||e))}catch(_){}}
  cleanup();C().render();
}
function cancelSilent(){
  if(!LE)return;
  try{
    const W=S().docW,H=S().docH;
    C().selEnsure();
    const sc=C().selCtx;
    sc.save();sc.setTransform(1,0,0,1,0,0);sc.clearRect(0,0,W,H);sc.drawImage(LE.backup,0,0);sc.restore();
    S().selPath=LE.base?JSON.parse(JSON.stringify(LE.base)):null;
  }catch(e){}
}
function cancel(){
  if(!LE)return;
  cancelSilent();cleanup();C().render();
}

/* ---------------- interaction ---------------- */
function hitR(){return 13/(S().zoom||1)}
function midPts(){const p=LE.pts,o=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];o.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,seg:i})}return o}
function clampP(p){return {x:Math.max(0,Math.min(S().docW,p.x)),y:Math.max(0,Math.min(S().docH,p.y))}}
function onDown(e){
  if(!LE||e.button===1)return;
  const p=clampP(toDoc(e));
  if(e.button===2){
    // right-click anchor = delete
    const hr=hitR();
    let bi=-1,bd=1e9;
    LE.pts.forEach((q,i)=>{const d=Math.hypot(p.x-q.x,p.y-q.y);if(d<bd){bd=d;bi=i}});
    if(bi>=0&&bd<hr){e.preventDefault();e.stopPropagation();delIdx(bi)}
    else{e.preventDefault();e.stopPropagation()}
    return;
  }
  const hr=hitR();
  let bi=-1,bd=1e9;
  LE.pts.forEach((q,i)=>{const d=Math.hypot(p.x-q.x,p.y-q.y);if(d<bd){bd=d;bi=i}});
  if(bi>=0&&bd<hr){
    e.stopPropagation();e.preventDefault();
    if(e.altKey){delIdx(bi);return}
    LE.sel=bi;pushPts();LE.drag={k:'pt',i:bi};
    return;
  }
  const mids=midPts();
  let mi=-1,md=1e9;
  mids.forEach((m,i)=>{const d=Math.hypot(p.x-m.x,p.y-m.y);if(d<md){md=d;mi=i}});
  if(mi>=0&&md<hr*0.9){
    e.stopPropagation();e.preventDefault();
    pushPts();
    const at=mids[mi].seg+1,ins=clampP({x:mids[mi].x,y:mids[mi].y});
    LE.pts.splice(at,0,ins);LE.sel=at;LE.drag={k:'pt',i:at};
    renderMask();return;
  }
  if(pip(p,LE.pts)){
    e.stopPropagation();e.preventDefault();
    pushPts();
    LE.drag={k:'all',sx:p.x,sy:p.y,base:LE.pts.map(q=>({...q}))};
    return;
  }
  // click outside: leave the session alone (explicit Done/Cancel)
}
function delIdx(i){
  if(!LE||LE.pts.length<=3){try{C().toast('A lasso needs at least 3 points')}catch(e){}return}
  pushPts();
  LE.pts.splice(i,1);LE.sel=-1;renderMask();
}
function onMove(e){
  if(!LE)return;
  const p=clampP(toDoc(e));
  if(LE.drag){
    e.stopPropagation();
    if(LE.drag.k==='pt'){LE.pts[LE.drag.i]=p}
    else{const dx=p.x-LE.drag.sx,dy=p.y-LE.drag.sy;LE.pts=LE.drag.base.map(q=>clampP({x:q.x+dx,y:q.y+dy}))}
    renderMask();return;
  }
  // hover cursor
  try{
    const hr=hitR();
    const onPt=LE.pts.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<hr);
    const cur=onPt?'grab':(pip(p,LE.pts)?'move':'');
    if(cur!==lastCursor){ov().style.cursor=cur;lastCursor=cur}
  }catch(err){}
}
function onUp(e){
  if(!LE)return;
  if(LE.drag){LE.drag=null;try{e&&e.stopPropagation&&e.stopPropagation()}catch(_){}}
}
function onDbl(e){
  if(!LE)return;
  e.stopPropagation();e.preventDefault();
  const p=clampP(toDoc(e));
  let bi=0,bd=1e9,bp=null;
  LE.pts.forEach((a,i)=>{
    const b=LE.pts[(i+1)%LE.pts.length];
    const q=segProj(p,a,b),d=Math.hypot(p.x-q.x,p.y-q.y);
    if(d<bd){bd=d;bi=i;bp=q}
  });
  if(bp&&bd<hitR()*2){pushPts();LE.pts.splice(bi+1,0,clampP({x:bp.x,y:bp.y}));LE.sel=bi+1;renderMask()}
}
function onCtx(e){if(LE){e.preventDefault();e.stopPropagation()}}

/* ---------------- handles overlay ---------------- */
function drawHandles(){
  if(!LE)return;
  const o=ov();if(!o||!o.width)return;
  const x=o.getContext('2d'),k=o.width/Math.max(1,S().docW);
  x.save();x.setTransform(k,0,0,k,0,0);
  const hr=hitR();
  // outline
  x.save();x.strokeStyle='#00d4ff';x.lineWidth=2/(S().zoom||1);
  x.beginPath();
  LE.pts.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));
  x.closePath();x.stroke();x.restore();
  // midpoints (insert targets)
  const mids=midPts(),mr=4.5/(S().zoom||1);
  x.save();
  mids.forEach(m=>{
    x.beginPath();x.arc(m.x,m.y,mr,0,Math.PI*2);
    x.fillStyle='rgba(255,255,255,.85)';x.fill();
    x.lineWidth=1.2/(S().zoom||1);x.strokeStyle='#111';x.stroke();
  });
  x.restore();
  // anchors
  const s=10/(S().zoom||1);
  LE.pts.forEach((p,i)=>{
    x.save();
    x.fillStyle=(i===LE.sel)?'#ffd166':'#fff';
    x.fillRect(p.x-s/2,p.y-s/2,s,s);
    x.lineWidth=1.5/(S().zoom||1);x.strokeStyle='#111';
    x.strokeRect(p.x-s/2,p.y-s/2,s,s);
    x.restore();
  });
  x.restore();
}
function startLoop(){
  if(rafId)cancelAnimationFrame(rafId);
  const tick=()=>{
    if(!LE){rafId=0;return}
    try{
      if(S().hIndex!==LE.h0){cleanup();try{C().render()}catch(e){}return}
      if(S().tool!==LE.savedTool){cancel();return}
    }catch(e){try{cancel()}catch(_){}return}
    try{drawHandles()}catch(e){}
    rafId=requestAnimationFrame(tick);
  };
  rafId=requestAnimationFrame(tick);
}

/* ---------------- wiring ---------------- */
function bind(){
  const o=ov();if(!o||o._leBound)return;o._leBound=true;
  o.addEventListener('pointerdown',onDown);
  o.addEventListener('pointermove',onMove);
  o.addEventListener('dblclick',onDbl);
  o.addEventListener('contextmenu',onCtx);
  window.addEventListener('pointerup',onUp);
}
if(document.readyState!=='loading')bind();
else document.addEventListener('DOMContentLoaded',bind);
window.SupLassoEdit={open,commit,cancel,isActive,undo,redo,_dbg:()=>LE};
})();
