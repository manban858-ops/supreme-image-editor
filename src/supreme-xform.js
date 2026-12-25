/* Supreme Free Transform: Photoshop-style options bar with Transform / Perspective / Warp.
   With a selection it edits the SELECTED pixels of the active layer live (Current Layer) or the flattened composite on
   a fresh top layer (Canvas). Without one it transforms whole layers — one, several or folders — through SupLayerXf, so
   pictures keep their original pixels and text and shapes stay editable. Corners keep the proportions (Shift frees
   them), Alt works from the centre, dragging outside the box turns it, Ctrl+corner distorts. Enter commits, Esc
   cancels. Exposes window.SupXForm. */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup;
const $=(s)=>document.querySelector(s);
function ov(){return document.querySelector('#overlayCanvasEl')}
function toDoc(e){const r=ov().getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH}}

/* ---------------- math + warp core ---------------- */
function triAffine(s0,s1,s2,d0,d1,d2){
  const det=s0.x*(s1.y-s2.y)-s1.x*(s0.y-s2.y)+s2.x*(s0.y-s1.y);
  if(Math.abs(det)<1e-9)return null;
  const a=(d0.x*(s1.y-s2.y)-d1.x*(s0.y-s2.y)+d2.x*(s0.y-s1.y))/det;
  const b=(d0.y*(s1.y-s2.y)-d1.y*(s0.y-s2.y)+d2.y*(s0.y-s1.y))/det;
  const c=(s0.x*(d1.x-d2.x)-s1.x*(d0.x-d2.x)+s2.x*(d0.x-d1.x))/det;
  const d=(s0.x*(d1.y-d2.y)-s1.x*(d0.y-d2.y)+s2.x*(d0.y-d1.y))/det;
  const e=(s0.x*(s1.y*d2.x-s2.y*d1.x)+s1.x*(s2.y*d0.x-s0.y*d2.x)+s2.x*(s0.y*d1.x-s1.y*d0.x))/det;
  const f=(s0.x*(s1.y*d2.y-s2.y*d1.y)+s1.x*(s2.y*d0.y-s0.y*d2.y)+s2.x*(s0.y*d1.y-s1.y*d0.y))/det;
  return [a,b,c,d,e,f];
}
// Offset a triangle's edges outward along their normals by eps (mitered
// corners via line intersection). Falls back to the input on degeneracy.
function triOffset(P,eps){
  try{
    const lines=[];
    for(let k=0;k<3;k++){
      const a=P[k],b=P[(k+1)%3],c=P[(k+2)%3];
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(len<1e-9)return P;
      let nx=dy/len,ny=-dx/len;
      const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      if((c.x-mx)*nx+(c.y-my)*ny>0){nx=-nx;ny=-ny}
      lines.push({nx,ny,d:nx*a.x+ny*a.y+eps});
    }
    const out=[];
    for(let k=0;k<3;k++){
      const L1=lines[(k+2)%3],L2=lines[k]; // edges meeting at P[k]
      const det=L1.nx*L2.ny-L1.ny*L2.nx;
      if(Math.abs(det)<1e-9)return P;
      out.push({
        x:(L1.d*L2.ny-L1.ny*L2.d)/det,
        y:(L1.nx*L2.d-L1.d*L2.nx)/det,
      });
    }
    for(const p of out)if(!isFinite(p.x)||!isFinite(p.y))return P;
    return out;
  }catch(e){return P}
}
function drawTri(g,src,s0,s1,s2,d0,d1,d2,smooth,ox,oy){
  const m=triAffine(s0,s1,s2,d0,d1,d2);if(!m)return;
  // Fuse with neighbors: offset each destination edge outward along its own
  // normal (exact miter via line intersections, so the shared edge of two
  // adjacent triangles stays coincident and the overlap is uniform). Canvas
  // clip edges are antialiased, so exactly-meeting triangles leave a hairline
  // seam (~75% alpha over white = visible white lattice; real transparent
  // cracks once deformed). The sampling transform is unchanged — the ~1px
  // overlap strip just resamples from just across the shared source edge.
  const P=triOffset([d0,d1,d2],0.55);
  const e0=P[0],e1=P[1],e2=P[2];
  g.save();g.beginPath();
  const X0=e0.x-(ox||0),Y0=e0.y-(oy||0),X1=e1.x-(ox||0),Y1=e1.y-(oy||0),X2=e2.x-(ox||0),Y2=e2.y-(oy||0);
  g.moveTo(X0,Y0);g.lineTo(X1,Y1);g.lineTo(X2,Y2);g.closePath();g.clip();
  // setTransform replaces the canvas transform, so fold the bbox offset in:
  g.setTransform(m[0],m[1],m[2],m[3],m[4]-(ox||0),m[5]-(oy||0));
  g.imageSmoothingEnabled=!!smooth;g.imageSmoothingQuality='high';
  g.drawImage(src,0,0);g.restore();
}
// lattice = rows (ny+1) x cols (nx+1) of doc-coord points; src is the
// unwarped bbox content (srcW x srcH). Draws into g, shifted by (ox,oy)
// (g is a bbox-sized canvas; doc coords minus the offset).
function warpMeshInto(g,src,lattice,nx,ny,smooth,order,ox,oy){
  const sw=src.width/nx,sh=src.height/ny;
  const cells=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)cells.push([i,j]);
  if(order===2)cells.reverse();
  else if(order===3)cells.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  else if(order===4)cells.sort((a,b)=>b[0]-a[0]||b[1]-a[1]);
  for(const [i,j] of cells){
    const p00=lattice[j][i],p10=lattice[j][i+1],p01=lattice[j+1][i],p11=lattice[j+1][i+1];
    const s00={x:i*sw,y:j*sh},s10={x:(i+1)*sw,y:j*sh},s01={x:i*sw,y:(j+1)*sh},s11={x:(i+1)*sw,y:(j+1)*sh};
    drawTri(g,src,s00,s10,s11,p00,p10,p11,smooth,ox,oy);
    drawTri(g,src,s00,s11,s01,p00,p11,p01,smooth,ox,oy);
  }
}
function bilinearQuad(q,u,v){ // q=[TL,TR,BR,BL]
  const a={x:q[0].x+(q[1].x-q[0].x)*u,y:q[0].y+(q[1].y-q[0].y)*u};
  const b={x:q[3].x+(q[2].x-q[3].x)*u,y:q[3].y+(q[2].y-q[3].y)*u};
  return {x:a.x+(b.x-a.x)*v,y:a.y+(b.y-a.y)*v};
}
/* Unit square → quad the way a camera sees it (straight lines stay straight, no crease down the middle). Null when the
   corners are folded over. */
function homography(q){
  const [a,b,c,d]=q,dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x,dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y,D=dx1*dy2-dx2*dy1;if(Math.abs(D)<1e-6)return null;
  const g=(dx3*dy2-dx2*dy3)/D,h=(dx1*dy3-dx3*dy1)/D;if(1+g<=0.02||1+h<=0.02||1+g+h<=0.02)return null;
  const m=[b.x-a.x+g*b.x,d.x-a.x+h*d.x,a.x,b.y-a.y+g*b.y,d.y-a.y+h*d.y,a.y];return (u,v)=>{const w=g*u+h*v+1;return {x:(m[0]*u+m[1]*v+m[2])/w,y:(m[3]*u+m[4]*v+m[5])/w}};
}
function perspLattice(q,n){const H=homography(q);if(!H)return latticeFromQuad(q,n,n);const lat=[];for(let j=0;j<=n;j++){const r=[];for(let i=0;i<=n;i++)r.push(H(i/n,j/n));lat.push(r)}return lat}
/* The warp grid's points joined by smooth curves instead of flat tiles (Catmull-Rom in both directions). */
function smoothLattice(lat,k){
  if(k<2)return lat;
  const line=(P)=>{const n=P.length-1,o=[],at=(i)=>i<0?{x:2*P[0].x-P[1].x,y:2*P[0].y-P[1].y}:i>n?{x:2*P[n].x-P[n-1].x,y:2*P[n].y-P[n-1].y}:P[i];
    for(let i=0;i<n;i++){const a=at(i-1),b=P[i],c=P[i+1],d=at(i+2);for(let s=0;s<k;s++){const t=s/k,t2=t*t,t3=t2*t,f=(p,q,r,z)=>0.5*(2*q+(r-p)*t+(2*p-5*q+4*r-z)*t2+(3*q-p-3*r+z)*t3);o.push({x:f(a.x,b.x,c.x,d.x),y:f(a.y,b.y,c.y,d.y)})}}o.push(P[n]);return o};
  const rows=lat.map(line),out=rows[0].map(()=>[]);const cols=rows[0].map((_,i)=>line(rows.map(r=>r[i])));
  const R=[];for(let j=0;j<cols[0].length;j++)R.push(cols.map(c=>c[j]));return R;
}
function latticeFromQuad(q,nx,ny){
  const lat=[];
  for(let j=0;j<=ny;j++){const row=[];for(let i=0;i<=nx;i++)row.push(bilinearQuad(q,i/nx,j/ny));lat.push(row)}
  return lat;
}
// Resample an existing lattice into a new (ndx x ndy) resolution, preserving
// any user deformation: each new node samples the old lattice bilinearly in
// parametric (u,v) space. Falls back to corners when there is no old grid.
function resampleLattice(old,odx,ody,ndx,ndy,corners){
  if(!old||!old.length||!old[0]||!old[0].length)return latticeFromQuad(corners,ndx,ndy);
  try{
    odx=Math.max(1,odx|0);ody=Math.max(1,ody|0);ndx=Math.max(1,ndx|0);ndy=Math.max(1,ndy|0);
    const lat=[];
    for(let j=0;j<=ndy;j++){
      const row=[];
      const v=j/ndy*ody,j0=Math.min(ody-1,Math.floor(v)),tv=v-j0;
      for(let i=0;i<=ndx;i++){
        const u=i/ndx*odx,i0=Math.min(odx-1,Math.floor(u)),tu=u-i0;
        const a=old[j0][i0],b=old[j0][i0+1],c=old[j0+1][i0],d=old[j0+1][i0+1];
        const top={x:a.x+(b.x-a.x)*tu,y:a.y+(b.y-a.y)*tu};
        const bot={x:c.x+(d.x-c.x)*tu,y:c.y+(d.y-c.y)*tu};
        row.push({x:top.x+(bot.x-top.x)*tv,y:top.y+(bot.y-top.y)*tv});
      }
      lat.push(row);
    }
    return lat;
  }catch(e){return latticeFromQuad(corners,ndx,ndy)}
}
// Sample a mesh lattice at normalized (u,v) in [0,1]^2 (bbox space).
function sampleLattice(lat,nx,ny,u,v){
  try{
    u=Math.max(0,Math.min(1,u));v=Math.max(0,Math.min(1,v));
    const fx=u*nx,fy=v*ny;
    const i0=Math.max(0,Math.min(nx-1,Math.floor(fx))),j0=Math.max(0,Math.min(ny-1,Math.floor(fy)));
    const tu=fx-i0,tv=fy-j0;
    const a=lat[j0][i0],b=lat[j0][i0+1],c=lat[j0+1][i0],d=lat[j0+1][i0+1];
    const top={x:a.x+(b.x-a.x)*tu,y:a.y+(b.y-a.y)*tu};
    const bot={x:c.x+(d.x-c.x)*tu,y:c.y+(d.y-c.y)*tu};
    return {x:top.x+(bot.x-top.x)*tv,y:top.y+(bot.y-top.y)*tv};
  }catch(e){return null}
}
// ---- true selection outline (so a lasso never looks like just a box) ----
// The session captures the vector selection at open; every tab warps those
// points through its live transform and strokes them over the handles.
function selShapePoly(shape){
  try{
    if(!shape)return null;
    if(shape.kind==='poly'&&shape.pts&&shape.pts.length>2)return shape.pts;
    if(shape.kind==='rect'){
      const x0=Math.min(shape.x,shape.x+shape.w),x1=Math.max(shape.x,shape.x+shape.w);
      const y0=Math.min(shape.y,shape.y+shape.h),y1=Math.max(shape.y,shape.y+shape.h);
      return [{x:x0,y:y0},{x:x1,y:y0},{x:x1,y:y1},{x:x0,y:y1}];
    }
    if(shape.kind==='ellipse'){
      const x0=Math.min(shape.x,shape.x+shape.w),x1=Math.max(shape.x,shape.x+shape.w);
      const y0=Math.min(shape.y,shape.y+shape.h),y1=Math.max(shape.y,shape.y+shape.h);
      const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=Math.abs(x1-x0)/2,ry=Math.abs(y1-y0)/2;
      const pts=[];for(let k=0;k<64;k++){const a=k/64*Math.PI*2;pts.push({x:cx+Math.cos(a)*rx,y:cy+Math.sin(a)*ry})}
      return pts;
    }
    return null; // mask / subject / wand: no vector outline
  }catch(e){return null}
}
function warpSelPt(pt){
  try{
    if(!XF||!pt)return null;
    const bb=XF.bb;
    if(!bb||!(bb.w>0)||!(bb.h>0))return {...pt};
    let u=(pt.x-bb.x)/bb.w,v=(pt.y-bb.y)/bb.h;
    u=Math.max(0,Math.min(1,u));v=Math.max(0,Math.min(1,v));
    if(XF.tab==='move'){
      const mv=XF.mv;
      const sx=mv.w/bb.w,sy=mv.h/bb.h;
      let lx=(pt.x-(bb.x+bb.w/2))*sx*(mv.flipH?-1:1);
      let ly=(pt.y-(bb.y+bb.h/2))*sy*(mv.flipV?-1:1);
      const t=mv.rot*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
      const cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;
      return {x:cx+lx*co-ly*si,y:cy+lx*si+ly*co};
    }
    if(XF.tab==='persp')return bilinearQuad(XF.pv.quad,u,v);
    const m=XF.mh;
    if(!m.latInit||!m.lat)return bilinearQuad(XF.pv.quad,u,v);
    return sampleLattice(m.lat,m.divX,m.divY,u,v)||{...pt};
  }catch(e){return {...pt}}
}
function pointInPoly(px,py,poly){
  try{
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const xi=poly[i].x,yi=poly[i].y,xj=poly[j].x,yj=poly[j].y;
      if(((yi>py)!==(yj>py))&&(px<(xj-xi)*(py-yi)/(yj-yi)+xi))inside=!inside;
    }
    return inside;
  }catch(e){return true}
}
// original RGB with blurred alpha (slightly tighter edge than a true
// gaussian-alpha feather, but GPU-cheap and looks the same at these radii)
function featherCanvas(src,px){
  if(!(px>0.5))return src;
  const w=src.width,h=src.height;
  const white=C().mkCanvas(w,h),wc=white.getContext('2d');
  wc.fillStyle='#fff';wc.fillRect(0,0,w,h);
  wc.save();wc.globalCompositeOperation='destination-in';wc.drawImage(src,0,0);wc.restore();
  const bl=C().mkCanvas(w,h),bc=bl.getContext('2d');
  bc.save();bc.filter=`blur(${Math.min(24,px)}px)`;bc.drawImage(white,0,0);bc.restore();
  const out=C().mkCanvas(w,h),oc=out.getContext('2d');
  oc.drawImage(bl,0,0);oc.save();oc.globalCompositeOperation='source-in';oc.drawImage(src,0,0);oc.restore();
  return out;
}

/* ---------------- per-gesture undo (Ctrl+Z / redo) ---------------- */
// Snapshots capture the active tab's geometry (+ tiling params, since those
// are slider-driven too). Pushed BEFORE a change (drag start, slider grab,
// discrete buttons); undo pops back to it, skipping no-op duplicates.
function geomSnap(){
  if(!XF)return null;
  if(XF.tab==='persp')return {tab:'persp',quad:XF.pv.quad.map(p=>({...p})),on:XF.pv.on,
    rx:XF.pvRx,ry:XF.pvRy,phx:XF.pvPhx,phy:XF.pvPhy,it:XF.pvInterp,mode:XF.pvRepeatMode};
  if(XF.tab==='mesh'){const m=XF.mh;
    return {tab:'mesh',lat:m.lat?m.lat.map(r=>r.map(p=>({...p}))):null,
      divX:m.divX,divY:m.divY,order:m.order,rx:m.rx,ry:m.ry,phx:m.phx,phy:m.phy,repeat:m.repeat}}
  return {tab:'move',mv:{...XF.mv}};
}
function pushGeom(){
  if(!XF)return;
  try{
    XF.hist.past.push(geomSnap());
    if(XF.hist.past.length>80)XF.hist.past.shift();
    XF.hist.future.length=0;
  }catch(e){}
}
function sameGeom(a,b){try{return JSON.stringify(a)===JSON.stringify(b)}catch(e){return false}}
function markDirty(){try{if(XF)XF.dirty=true}catch(e){}}
// geometry fingerprint for canvas drags: a press without an actual move
// (or a move that rounds back) must not count as a change, or an untouched
// commit would still punch-and-refill the pixels and leave a 1px rim
function geomKey(){
  try{
    if(!XF)return '';
    if(XF.tab==='move'){const m=XF.mv;return 'm'+[m.ox,m.oy,m.w,m.h,m.rot,m.flipH,m.flipV,m.repeat].join(',')}
    if(XF.tab==='persp'){return 'p'+XF.pv.on+'|'+XF.pv.quad.map(q=>q.x+','+q.y).join(';')}
    const mh=XF.mh;return 'h'+(mh.lat?mh.lat.map(r=>r.map(p=>p.x+','+p.y).join(';')).join('|'):'-');
  }catch(e){return ''}
}
function applyGeom(s){
  if(!XF||!s||s.tab!==XF.tab)return false;
  if(s.tab==='move'){XF.mv={...s.mv}}
  else if(s.tab==='persp'){XF.pv.quad=s.quad.map(p=>({...p}));XF.pv.on=s.on;
    XF.pvRx=s.rx;XF.pvRy=s.ry;XF.pvPhx=s.phx;XF.pvPhy=s.phy;XF.pvInterp=s.it;XF.pvRepeatMode=s.mode}
  else{const m=XF.mh;m.divX=s.divX;m.divY=s.divY;m.order=s.order;
    m.rx=s.rx;m.ry=s.ry;m.phx=s.phx;m.phy=s.phy;m.repeat=s.repeat;
    m.lat=s.lat?s.lat.map(r=>r.map(p=>({...p}))):null;m.latInit=!!s.lat;
    m._odx=s.divX;m._ody=s.divY;m.sel={i:0,j:0}}
  return true;
}
function undo(){
  if(!XF)return;
  const H=XF.hist;let cur=geomSnap(),s;
  while((s=H.past.pop())){
    if(s.tab!==XF.tab)continue; // other tab's step: drop it, keep looking
    if(!sameGeom(s,cur)){H.future.push(cur);applyGeom(s);refresh();return}
    cur=s;
  }
  cancel();try{C().toast('Transform cancelled')}catch(e){}
}
function redo(){
  if(!XF)return;
  const H=XF.hist;const s=H.future.pop();
  if(!s||s.tab!==XF.tab){try{C().toast('Nothing to redo')}catch(e){}return}
  H.past.push(geomSnap());applyGeom(s);refresh();
}

/* ---------------- state ---------------- */
let XF=null; // open session, null when closed
let rafId=0, compScratch=null;
function isActive(){return !!XF}

function selBBox(){
  try{
    const sc=C().selCanvas,W=sc.width,H=sc.height;
    const d=sc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data;
    let x0=W,y0=H,x1=-1,y1=-1;
    for(let y=0;y<H;y+=1){for(let x=0;x<W;x+=1){if(d[(y*W+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}}
    if(x1<0)return null;
    return {x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
  }catch(e){return null}
}

function open(){
  try{
    if(XF)return;onEnd=null;
    // point edits hand off to the transform: commit them first so the
    // transform works on the edited shape (one extra undo step, no lost work)
    if(window.SupLassoEdit&&window.SupLassoEdit.isActive()){try{window.SupLassoEdit.commit()}catch(e){}}
    if(window.SupTools&&window.SupTools.isLassoDrawing&&window.SupTools.isLassoDrawing()){C().toast('Finish the lasso loop first');return}
    if(!C().hasSel()){openLayer();return}
    if(S().paintingTarget==='mask'){const A=C().getActive();if(A&&A.adj){C().toast('An adjustment has no pixels to transform — press Ctrl+D to deselect first');return}S().paintingTarget='layer';try{window.refreshLayersUI()}catch(e){}}
    const bb=selBBox();
    if(!bb||bb.w<2||bb.h<2){C().toast('Selection is empty');return}
    const target='layer';
    let L=C().getActive();
    if(!L||L.locked){C().toast(L?'“'+L.name+'” is locked':'No editable layer');return}
    if(C().isGroup&&C().isGroup(L)){C().toast('Selection transform works on layers \u2014 select a layer inside the folder');return}
    if(target==='layer'){try{C().expandLayerToDoc(L)}catch(e){}}
    L=C().getActive();
    // source = selected pixels (layer content x selection mask)
    const src=C().mkCanvas(bb.w,bb.h),sg=src.getContext('2d');
    sg.drawImage(L.canvas,(L.x||0)-bb.x,(L.y||0)-bb.y);
    sg.save();sg.globalCompositeOperation='destination-in';
    sg.drawImage(C().selCanvas,bb.x,bb.y,bb.w,bb.h,0,0,bb.w,bb.h);sg.restore();
    if(!C().alphaBounds(src,0)){C().toast('The selected area of “'+L.name+'” is empty');return}
    const pristine=C().cloneCanvas(L.canvas),px0=L.x||0,py0=L.y||0;
    const q=[{x:bb.x,y:bb.y},{x:bb.x+bb.w,y:bb.y},{x:bb.x+bb.w,y:bb.y+bb.h},{x:bb.x,y:bb.y+bb.h}];
    // capture the true vector selection so the sheet can draw the lasso's
    // own outline (warped live) instead of only a bbox box
    let selShape=null;
    try{
      const sp=S().selPath;
      if(sp&&sp.kind==='poly'&&sp.pts&&sp.pts.length>2)selShape={kind:'poly',pts:sp.pts.map(p=>({x:p.x,y:p.y}))};
      else if(sp&&(sp.kind==='rect'||sp.kind==='ellipse'))selShape={kind:sp.kind,x:sp.x,y:sp.y,w:sp.w,h:sp.h};
      else selShape={kind:'mask'};
    }catch(e){selShape={kind:'mask'}}
    XF={
      tab:'move',target,layerId:L.id,savedTool:S().tool,bb,src,pristine,px0,py0,transLayerId:null,selShape,
      invokedFrom:(()=>{try{
        // direct opens (options/Inspector buttons) run with the caller's
        // tool still active; F/auto paths already flipped to transform and
        // left the real one in S().prevTool
        if(S().tool&&S().tool!=='transform')return S().tool;
        const p=S().prevTool||null;
        return (p&&p!=='transform')?p:null;
      }catch(e){return null}})(),
      mv:{ox:0,oy:0,w:bb.w,h:bb.h,rot:0,flipH:false,flipV:false,repeat:false},
      pv:{on:true,quad:q.map(p=>({...p}))},
      mh:{divX:3,divY:3,order:1,smooth:0,repeat:false,rx:1,ry:1,phx:0,phy:0,lat:null,latInit:false,interp:true},
      pvRx:1,pvRy:1,pvPhx:0,pvPhy:0,pvInterp:true,pvRepeatMode:'off',
      drag:null,composed:null,hist:{past:[],future:[]},h0:S().hIndex,dirty:false,
      punch:punchMask(bb),
    };
    S().xformOpen=true;
    buildPanel();refresh();startLoop();
    supHint('Drag handles · Enter commits · Esc cancels');
  }catch(e){try{C().toast('Transform failed: '+(e.message||e))}catch(_){}cleanup()}
}
/* Whole layers: the active one, every selected one, or a folder with all it holds. */
function openLayer(){
  const A=C().getActive();if(!A)return;
  let T=[A];try{const M=window.SupMulti,it=M&&M.selectedItems?M.selectedItems():null;if(it&&it.length>1&&it.includes(A))T=it}catch(e){}
  const lockedIn=(L)=>{for(let q=L;q;){if(q.locked)return q;q=parentGroup(q)}return null},stuck=T.map(lockedIn).find(Boolean);
  if(stuck){C().toast('“'+stuck.name+'” is locked — unlock it to transform');return}
  const ses=window.SupLayerXf.session(T);if(!ses){C().toast(A.adj?'An adjustment has no pixels to transform':'“'+A.name+'” is empty — nothing to transform');return}
  const bb=ses.bb,q=[{x:bb.x,y:bb.y},{x:bb.x+bb.w,y:bb.y},{x:bb.x+bb.w,y:bb.y+bb.h},{x:bb.x,y:bb.y+bb.h}],mv={ox:0,oy:0,w:bb.w,h:bb.h,rot:ses.rot,flipH:false,flipV:false,repeat:false};
  XF={tab:'move',target:'layer',whole:true,ses,layerId:A.id,savedTool:S().tool,bb,src:null,pristine:null,transLayerId:null,selShape:null,invokedFrom:(()=>{const t=S().tool!=='transform'?S().tool:S().prevTool;return t&&t!=='transform'?t:null})(),
    mv,mv0:Object.assign({},mv),pv:{on:true,quad:q.map(p=>({...p}))},mh:{divX:3,divY:3,order:1,smooth:0,repeat:false,rx:1,ry:1,phx:0,phy:0,lat:null,latInit:false,interp:true},
    pvRx:1,pvRy:1,pvPhx:0,pvPhy:0,pvInterp:true,pvRepeatMode:'off',drag:null,composed:null,hist:{past:[],future:[]},h0:S().hIndex,dirty:false,punch:null};
  S().xformOpen=true;buildPanel();startLoop();C().render();
}
function parentGroup(L){let f=null;C().eachItem(null,g=>{if(C().isGroup(g)&&(g.children||[]).includes(L))f=g});return f}
// box-local pixels → document for a box setting
function boxMatrix(mv,bb){const X=window.SupLayerXf,cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;return X.mul(X.about(mv.rot,cx,cy),[mv.w/bb.w*(mv.flipH?-1:1),0,0,mv.h/bb.h*(mv.flipV?-1:1),cx-bb.w/2*mv.w/bb.w*(mv.flipH?-1:1),cy-bb.h/2*mv.h/bb.h*(mv.flipV?-1:1)])}
function applyWhole(final){
  const X=window.SupLayerXf,s=XF.ses;
  if(XF.tab==='move'){const a=XF.mv,b=XF.mv0,only=a.w===b.w&&a.h===b.h&&a.rot===b.rot&&!a.flipH&&!a.flipV;s.apply(only?[1,0,0,1,a.ox,a.oy]:X.mul(boxMatrix(a,XF.bb),X.inv(boxMatrix(b,XF.bb))),final);return}
  XF.fine=!!final;s.cancel();
  for(const o of s.base){if(!o.box)continue;const L=o.L;XF.src=s.picture(o,XF.bb);const w=renderWarp();L.canvas=w.c;L.x=w.x;L.y=w.y;L.rot=0;L.pristine=null}
}
function cleanup(){
  try{if(XF&&XF.cur&&ov())ov().style.cursor=''}catch(e){}
  XF=null;try{S().xformOpen=false}catch(e){}
  try{S().prevTool=null}catch(e){}
  try{const p=$('#xformPanel');if(p)p.remove()}catch(e){}
  try{const st=$('#xformStyle');if(st)st.remove()}catch(e){}
  if(rafId){cancelAnimationFrame(rafId);rafId=0}
}

/* ---------------- warp + compose ---------------- */
function moveCorners(mv,bb){
  const cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;
  const t=mv.rot*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
  const loc=[{x:-mv.w/2,y:-mv.h/2},{x:mv.w/2,y:-mv.h/2},{x:mv.w/2,y:mv.h/2},{x:-mv.w/2,y:mv.h/2}];
  // canvas rotation is visually clockwise for positive degrees
  return loc.map(p=>({x:cx+p.x*co-p.y*si,y:cy+p.x*si+p.y*co}));
}
function renderWarp(){
  const W=S().docW,H=S().docH;
  let wc=C().mkCanvas(8,8),wx=0,wy=0,interp=true;
  if(XF.tab==='move'){
    const mv=XF.mv,bb=XF.bb;
    const corners=moveCorners(mv,bb);
    const xs=corners.map(p=>p.x),ys=corners.map(p=>p.y);
    wx=Math.floor(Math.min(...xs));wy=Math.floor(Math.min(...ys));
    const x1=Math.ceil(Math.max(...xs)),y1=Math.ceil(Math.max(...ys));
    const ww=Math.max(1,x1-wx),hh=Math.max(1,y1-wy);
    wc=C().mkCanvas(ww,hh);
    const g=wc.getContext('2d');
    g.translate(-wx,-wy);
    const cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;
    g.translate(cx,cy);g.rotate(mv.rot*Math.PI/180);
    g.scale(mv.flipH?-1:1,mv.flipV?-1:1);
    g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
    g.drawImage(XF.src,-mv.w/2,-mv.h/2,mv.w,mv.h);
  }else if(XF.tab==='persp'){
    const q=XF.pv.quad;
    const xs=q.map(p=>p.x),ys=q.map(p=>p.y);
    wx=Math.floor(Math.min(...xs));wy=Math.floor(Math.min(...ys));
    const ww=Math.max(1,Math.ceil(Math.max(...xs))-wx),hh=Math.max(1,Math.ceil(Math.max(...ys))-wy);
    wc=C().mkCanvas(ww,hh);
    const g=wc.getContext('2d');
    const n=XF.fine?28:14,lat=perspLattice(q.map(p=>({x:p.x,y:p.y})),n);
    warpMeshInto(g,XF.src,lat,n,n,XF.pvInterp,1,wx,wy);
    interp=XF.pvInterp;
  }else{
    const m=XF.mh;
    if(!m.latInit){m.lat=latticeFromQuad(XF.pv.quad,m.divX,m.divY);m.latInit=true}
    const k=Math.max(1,Math.round((XF.fine?40:20)/Math.max(m.divX,m.divY))),fine=smoothLattice(m.lat,k),flat=fine.flat();
    const xs=flat.map(p=>p.x),ys=flat.map(p=>p.y);
    wx=Math.floor(Math.min(...xs));wy=Math.floor(Math.min(...ys));
    const ww=Math.max(1,Math.ceil(Math.max(...xs))-wx),hh=Math.max(1,Math.ceil(Math.max(...ys))-wy);
    wc=C().mkCanvas(ww,hh);
    const g=wc.getContext('2d');
    warpMeshInto(g,XF.src,fine,m.divX*k,m.divY*k,true,m.order,wx,wy);
    wc=featherCanvas(wc,m.smooth/100*12);
  }
  return {c:wc,x:wx,y:wy,interp};
}
function tileInto(g,wc,dx,dy,dw,dh,tileW,tileH,phx,phy,interp){
  tileW=Math.max(1,tileW);tileH=Math.max(1,tileH);
  let sx=dx+phx*tileW,sy=dy+phy*tileH;
  // normalize start so the region is covered from its top-left
  sx=dx+(((sx-dx)%tileW)-tileW)%tileW;sy=dy+(((sy-dy)%tileH)-tileH)%tileH;
  g.save();g.imageSmoothingEnabled=interp!==false;g.imageSmoothingQuality='high';
  for(let y=sy;y<dy+dh;y+=tileH)for(let x=sx;x<dx+dw;x+=tileW)g.drawImage(wc,x,y,tileW,tileH);
  g.restore();
}
function compose(){
  const W=S().docW,H=S().docH;
  compScratch=compScratch||C().mkCanvas(8,8);
  if(compScratch.width!==W||compScratch.height!==H)compScratch=C().mkCanvas(W,H);
  const g=compScratch.getContext('2d');
  g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);g.restore();
  const w=renderWarp();XF.lastFree=null;
  let mode='off',rx=1,ry=1,phx=0,phy=0;
  if(XF.tab==='move'){mode=XF.mv.repeat?'inner':'off'}
  else if(XF.tab==='persp'){mode=XF.pvRepeatMode;rx=XF.pvRx;ry=XF.pvRy;phx=XF.pvPhx/100;phy=XF.pvPhy/100}
  else{mode=XF.mh.repeat?'inner':'off';rx=XF.mh.rx;ry=XF.mh.ry;phx=XF.mh.phx/100;phy=XF.mh.phy/100}
  const ww=w.c.width,hh=w.c.height;
  if(mode==='off'){XF.lastFree=w;g.save();g.imageSmoothingEnabled=w.interp!==false;g.drawImage(w.c,w.x,w.y);g.restore()}
  else{
    const tw=Math.max(1,ww*(rx||1)),th=Math.max(1,hh*(ry||1));
    if(mode==='inner')tileInto(g,w.c,w.x,w.y,ww,hh,tw,th,phx,phy,w.interp);
    else if(mode==='horizon')tileInto(g,w.c,0,w.y,W,hh,tw,th,phx,phy,w.interp);
    else tileInto(g,w.c,0,0,W,H,tw,th,phx,phy,w.interp);
  }
  XF.composed=compScratch;
  return compScratch;
}
function applyLive(final){
  if(!XF)return;
  if(XF.whole){applyWhole(final);C().render();return}
  XF.fine=!!final;
  const comp=compose();
  if(XF.target==='canvas'){
    const L=C().getActive();
    if(!L||L.id!==XF.transLayerId)return;
    const g=L.canvas.getContext('2d');
    g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,L.canvas.width,L.canvas.height);g.drawImage(comp,0,0);g.restore();
  }else{
    const L=C().getLayer(XF.layerId);
    if(!L)return;
    const g=L.canvas.getContext('2d');
    const free=XF.lastFree; // the bare result, which may reach past the page
    if(final&&free)try{if(C().growTo(L,free.x,free.y,free.x+free.c.width,free.y+free.c.height)){XF.grown=true}}catch(e){}
    const h=L.canvas.getContext('2d'),lx=L.x||0,ly=L.y||0;h.save();h.setTransform(1,0,0,1,0,0);
    h.clearRect(0,0,L.canvas.width,L.canvas.height);h.drawImage(XF.pristine,XF.px0-lx,XF.py0-ly);
    h.save();h.globalCompositeOperation='destination-out';h.drawImage(XF.punch||C().selCanvas,-lx,-ly);h.restore();
    if(free){h.imageSmoothingEnabled=free.interp!==false;h.drawImage(free.c,free.x-lx,free.y-ly)}else h.drawImage(comp,-lx,-ly);h.restore();
  }
  C().render();
}

/* ---------------- commit / cancel ---------------- */
// who opened the box may want to know how it ended (true: finished, false: thrown away)
let onEnd=null;const ended=(ok)=>{const f=onEnd;onEnd=null;if(f)try{f(ok)}catch(e){console.warn(e)}};
/* Mask used to cut the hole the transformed pixels leave behind.
   A hard selection still has a 1px anti-aliased rim; cutting that rim only
   partly left a faint ghost line of the old edge after the pixels moved.
   For hard selections the rim is cut fully instead (the moved piece keeps its
   own soft edge). Feathered selections are left soft on purpose. */
function punchMask(bb){
  try{
    const sc=C().selCanvas;if(!sc||!bb)return null;
    const id=sc.getContext('2d').getImageData(bb.x,bb.y,bb.w,bb.h),d=id.data;
    let partial=0;for(let i=3;i<d.length;i+=4){const a=d[i];if(a>0&&a<255)partial++}
    if(partial>4*(bb.w+bb.h)+16)return null; // wide soft band = feathered
    for(let i=3;i<d.length;i+=4)if(d[i]>0)d[i]=255;
    const m=C().mkCanvas(sc.width,sc.height);m.getContext('2d').putImageData(id,bb.x,bb.y);return m;
  }catch(e){return null}
}
function setTarget(t){
  if(!XF||XF.target===t)return;
  // leave current target clean, then switch
  const keepInv=XF.invokedFrom||null;
  markDirty();
  cancelSilent();
  // reopen preserving tab + geometry is complex; reopen fresh on same bbox
  XF=null;open();if(XF){if(keepInv&&!XF.invokedFrom)XF.invokedFrom=keepInv;if(t==='canvas')setTargetCanvas()}
}
function setTargetCanvas(){
  // capture flattened source BEFORE adding the working layer
  const bb=XF.bb;
  const flat=C().getFlatCanvas();
  const src=C().mkCanvas(bb.w,bb.h),sg=src.getContext('2d');
  sg.drawImage(flat,bb.x,bb.y,bb.w,bb.h,0,0,bb.w,bb.h);
  sg.save();sg.globalCompositeOperation='destination-in';
  sg.drawImage(C().selCanvas,bb.x,bb.y,bb.w,bb.h,0,0,bb.w,bb.h);sg.restore();
  XF.src=src;
  const prevActive=S().activeId;
  const L=C().addLayer('Transform',C().mkCanvas(S().docW,S().docH));
  XF.transLayerId=L.id;XF.prevActiveId=prevActive;XF.target='canvas';
}
function commit(){
  if(!XF)return;
  if(soonRaf){cancelAnimationFrame(soonRaf);soonRaf=0}
  // only hand the tool back when still parked on transform — never
  // override an explicit user switch away mid-session
  const back=(()=>{try{
    if(S().tool!=='transform')return null;
    const b=XF.invokedFrom||null;
    return (b&&b!=='transform')?b:null;
  }catch(e){return null}})();
  try{
    if(XF.whole){
      if(XF.dirty){
        if(XF.tab==='move'){applyWhole(true);XF.ses.commit('Free transform')}
        else{applyWhole(true);for(const o of XF.ses.base)if(o.box)C().toPixels(o.L);C().pushHistory(XF.tab==='persp'?'Perspective':'Warp')}
      }else XF.ses.cancel();
    }else if(XF.dirty){
      applyLive(true);
      if(XF.target==='layer'){
        const L=C().getLayer(XF.layerId);
        if(L){try{C().rebakePristine(L)}catch(e){}}
      }
      // new pixels: one history step
      C().pushHistory('Transform selection');
    }else{
      // untouched session: never punch-and-refill (that roundtrip leaves a
      // 1px rim that reads as a white outline box on flat color) — true
      // no-op, pixels restored, no history entry
      cancelSilent();
    }
    // done means done: clear the selection instead of leaving the
    // footprint ants behind (undo still restores everything)
    if(!XF.whole)try{C().selClear(true)}catch(e){try{S().selPath=null}catch(_){}}
    try{window.refreshLayersUI()}catch(e){}
    try{window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}
  }catch(e){try{C().toast('Commit failed: '+(e.message||e))}catch(_){}}
  cleanup();C().render();
  try{S().prevTool=null}catch(e){}
  if(back){try{if(window.SupUI&&window.SupUI.setTool)window.SupUI.setTool(back);else S().tool=back}catch(e){}C().render()}
  ended(true);
}
/* Something else is asked for while the box is open. A box that was used is finished, one that only stood there on offer goes away and leaves the selection as it is.
   keep: what was moved stays selected, so that the command that follows means just that. */
function leave(keep){
  if(!XF)return;if(!XF.dirty&&!onEnd){cancel();return}
  const piece=keep&&XF.dirty&&!XF.whole&&XF.target==='layer';commit();
  if(piece&&compScratch&&compScratch.width===S().docW&&compScratch.height===S().docH){const c=C().cloneCanvas(compScratch),g=c.getContext('2d');g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);C().selEnsure();const s=C().selCtx;s.save();s.setTransform(1,0,0,1,0,0);s.globalAlpha=1;s.globalCompositeOperation='copy';s.drawImage(c,0,0);s.restore();S().selPath={kind:'mask'};if(!C().hasSel())S().selPath=null;C().render()}
}
function cancelSilent(){
  if(!XF)return;
  if(XF.whole){try{XF.ses.cancel()}catch(e){console.warn(e)}return}
  try{
    if(XF.target==='canvas'&&XF.transLayerId){
      const i=S().layers.findIndex(l=>l.id===XF.transLayerId);
      if(i>=0)S().layers.splice(i,1);
      if(XF.prevActiveId)S().activeId=XF.prevActiveId;
      try{window.SupUI&&window.SupUI.refreshLayersUI&&window.SupUI.refreshLayersUI()}catch(e){}
    }else{
      const L=C().getLayer(XF.layerId);
      if(L){const g=L.canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,L.canvas.width,L.canvas.height);g.drawImage(XF.pristine,XF.px0-(L.x||0),XF.py0-(L.y||0));g.restore()}
    }
  }catch(e){}
}
function cancel(){
  if(!XF)return;
  const back=(()=>{try{
    if(S().tool!=='transform')return null;
    const b=XF.invokedFrom||null;
    return (b&&b!=='transform')?b:null;
  }catch(e){return null}})();
  cancelSilent();cleanup();C().render();
  if(back){try{if(window.SupUI&&window.SupUI.setTool)window.SupUI.setTool(back);else S().tool=back}catch(e){}C().render()}
  ended(false);
}

/* ---------------- canvas interaction ---------------- */
function hitR(){return 12/(S().zoom||1)}
function mvHandlePts(){
  const mv=XF.mv,bb=XF.bb;
  const corners=moveCorners(mv,bb);
  const cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;
  const t=mv.rot*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
  const at=(lx,ly)=>({x:cx+lx*co-ly*si,y:cy+lx*si+ly*co});
  const edges=[at(0,-mv.h/2),at(mv.w/2,0),at(0,mv.h/2),at(-mv.w/2,0)];
  const rotH=at(0,-mv.h/2-26/(S().zoom||1));
  return {corners,edges,rotH,cx,cy};
}
function toLocal(mv,bb,p){
  const cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;
  const t=-mv.rot*Math.PI/180,co=Math.cos(t),si=Math.sin(t);
  const dx=p.x-cx,dy=p.y-cy;
  return {x:dx*co-dy*si,y:dx*si+dy*co,cx,cy};
}
function onDownInner(e){
  if(!XF||e.button===2)return;
  const p=toDoc(e),hr=hitR();
  const near=(q)=>Math.hypot(p.x-q.x,p.y-q.y)<hr;
  if(XF.tab==='move'){
    const mv=XF.mv,bb=XF.bb;
    const H=mvHandlePts();
    const c0={x:bb.x+mv.ox+mv.w/2,y:bb.y+mv.oy+mv.h/2},go=(d)=>{XF.drag=Object.assign({mv:Object.assign({},mv),c:c0,p},d);e.stopPropagation();e.preventDefault()};
    if(near(H.rotH)){go({k:'rot'});return}
    for(let i=0;i<4;i++)if(near(H.corners[i])){
      if(e.ctrlKey||e.metaKey){switchTab('persp');XF.drag={k:'pcorner',i};e.stopPropagation();e.preventDefault();return} // Photoshop: Ctrl+corner distorts
      go({k:'corner',i});return}
    for(let i=0;i<4;i++)if(near(H.edges[i])){
      if(e.ctrlKey||e.metaKey){switchTab('persp');XF.drag={k:'pedge',i,q:XF.pv.quad.map(z=>({...z})),p};e.stopPropagation();e.preventDefault();return} // Ctrl+side slants
      go({k:'edge',i});return}
    // inside rotated rect?
    const l=toLocal(mv,bb,p);
    if(Math.abs(l.x)<=mv.w/2+hr*0.3&&Math.abs(l.y)<=mv.h/2+hr*0.3){XF.drag={k:'move',sx:p.x-mv.ox,sy:p.y-mv.oy,ox:mv.ox,oy:mv.oy};e.stopPropagation();e.preventDefault();return}
    if(!SEL_TOOLS.has(S().tool==='transform'?XF.invokedFrom||S().prevTool:S().tool)){go({k:'turn',a0:Math.atan2(p.y-c0.y,p.x-c0.x)});return} // outside the box: turn it
    return outsideClick(p,[H.corners[0],H.corners[1],H.corners[2],H.corners[3]]);
  }
  if(XF.tab==='persp'){
    const q=XF.pv.quad;
    for(let i=0;i<4;i++)if(near(q[i])){XF.drag={k:'pcorner',i};e.stopPropagation();e.preventDefault();return}
    if(XF.pv.on&&inPoly(p,q)){XF.drag={k:'pall',q:q.map(z=>({...z})),p};e.stopPropagation();e.preventDefault();return}
    if(!XF.pv.on){
      // rect mode: reuse move-style corner resize on bbox of quad
      const xs=q.map(z=>z.x),ys=q.map(z=>z.y);
      const r={x:Math.min(...xs),y:Math.min(...ys),w:Math.max(...xs)-Math.min(...xs),h:Math.max(...ys)-Math.min(...ys)};
      const cs=[{x:r.x,y:r.y},{x:r.x+r.w,y:r.y},{x:r.x+r.w,y:r.y+r.h},{x:r.x,y:r.y+r.h}];
      for(let i=0;i<4;i++)if(near(cs[i])){XF.drag={k:'prect',i,r};e.stopPropagation();e.preventDefault();return}
      if(p.x>r.x&&p.x<r.x+r.w&&p.y>r.y&&p.y<r.y+r.h){XF.drag={k:'pmove',sx:p.x-r.x,sy:p.y-r.y};e.stopPropagation();e.preventDefault();return}
    }
    return outsideClick(p,q);
  }
  // mesh: nearest lattice point
  const m=XF.mh;
  if(!m.latInit){m.lat=latticeFromQuad(XF.pv.quad,m.divX,m.divY);m.latInit=true}
  let bi=0,bj=0,bd=1e9;
  for(let j=0;j<m.lat.length;j++)for(let i=0;i<m.lat[j].length;i++){
    const d=Math.hypot(p.x-m.lat[j][i].x,p.y-m.lat[j][i].y);
    if(d<bd){bd=d;bi=i;bj=j}
  }
  if(bd<hr*1.4){m.sel={i:bi,j:bj};XF.drag={k:'mesh'};e.stopPropagation();e.preventDefault();syncPanel();return}
  const L=m.lat,ny=L.length-1,nx=L[0].length-1,ring=[];
  for(let i=0;i<=nx;i++)ring.push(L[0][i]);for(let j=1;j<=ny;j++)ring.push(L[j][nx]);
  for(let i=nx-1;i>=0;i--)ring.push(L[ny][i]);for(let j=ny-1;j>0;j--)ring.push(L[j][0]);
  outsideClick(p,ring);
}
/* Photoshop-style: with a selection tool in hand, pressing OUTSIDE the
   transform box finishes the transform and drops the selection. The same
   press then falls through to the selection tool, so a drag starts a fresh
   marquee and a plain click simply leaves nothing selected. */
function inPoly(p,q){let r=false;for(let i=0,j=q.length-1;i<q.length;j=i++){const a=q[i],b=q[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/((b.y-a.y)||1e-9)+a.x)r=!r}return r}
const SEL_TOOLS=new Set(['rectsel','ellipsesel','lasso','polylasso','rowsel','colsel','wand','objsel','quicksel','patch']);
function outsideClick(p,poly){
  try{
    if(!XF)return;
    const t=S().tool,from=(t==='transform')?(XF.invokedFrom||S().prevTool):t;
    if(!SEL_TOOLS.has(from))return;
    if(poly&&poly.length>2){
      // a little slack around the edge so near-misses on the outline don't commit
      let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/((b.y-a.y)||1e-9)+a.x)inside=!inside}
      if(inside)return;
      const hr=hitR();for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j],dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/l));if(Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)<hr*0.6)return}
    }
    commit();
  }catch(e){}
}
function onDown(e){
  if(!XF)return;
  const had=!!XF.drag;
  onDownInner(e);
  // a new canvas drag just started: snapshot pre-drag geometry for Ctrl+Z
  if(XF&&XF.drag&&!had){
    try{pushGeom()}catch(_){}
    // keep the drag alive when the pointer leaves the canvas element
    // (handles live past the border now) — toDoc() extrapolates fine
    try{ov().setPointerCapture(e.pointerId)}catch(_){}
  }
}
function onMove(e){
  if(!XF)return;
  if(!XF.drag){hoverCursor(e);return}
  if(!e.buttons){XF.drag=null;return}
  e.stopPropagation();
  const p=toDoc(e);
  // handles may travel past the canvas edge (stretch/move off-canvas):
  // allow a one-doc margin on every side instead of pinning to the border.
  // The margin also bounds the warp canvas (~9x doc worst case) so a wild
  // drag can't allocate an absurd bitmap. Commit still clips to the doc.
  const mx0=-S().docW,mx1=S().docW*2,my0=-S().docH,my1=S().docH*2;
  p.x=Math.max(mx0,Math.min(mx1,p.x));p.y=Math.max(my0,Math.min(my1,p.y));
  const d=XF.drag;
  const _k0=geomKey();
  if(XF.tab==='move'){
    const mv=XF.mv,bb=XF.bb;
    if(d.k==='move'){
      let ox=p.x-d.sx,oy=p.y-d.sy;if(e.shiftKey){if(Math.abs(ox-d.ox)>Math.abs(oy-d.oy))oy=d.oy;else ox=d.ox} // Shift: straight across or down
      mv.ox=Math.round(ox);mv.oy=Math.round(oy);
    }
    else if(d.k==='turn'){let a=d.mv.rot+(Math.atan2(p.y-d.c.y,p.x-d.c.x)-d.a0)*180/Math.PI;if(e.shiftKey)a=Math.round(a/15)*15;mv.rot=Math.round((((a+180)%360+360)%360-180)*10)/10}
    else if(d.k==='rot'){
      const c={x:bb.x+mv.ox+mv.w/2,y:bb.y+mv.oy+mv.h/2};
      let a=Math.atan2(p.y-c.y,p.x-c.x)*180/Math.PI+90;
      while(a>180)a-=360;while(a<-180)a+=360;
      if(e.shiftKey)a=Math.round(a/15)*15;
      mv.rot=Math.round(a*10)/10;
    }else if(d.k==='corner'||d.k==='edge'){
      /* the opposite corner or side stays put; Alt works from the centre. Corners keep the proportions while the link in
         the options bar is on, and Shift does the opposite, as in Photoshop. */
      const m0=d.mv,sx=d.k==='corner'?[-1,1,1,-1][d.i]:[0,1,0,-1][d.i],sy=d.k==='corner'?[-1,-1,1,1][d.i]:[-1,0,1,0][d.i],t=m0.rot*Math.PI/180,co=Math.cos(t),si=Math.sin(t),mid=e.altKey;
      const at=(lx,ly)=>({x:d.c.x+lx*co-ly*si,y:d.c.y+lx*si+ly*co}),A=mid?d.c:at(-sx*m0.w/2,-sy*m0.h/2);
      const g=at(sx*m0.w/2,sy*m0.h/2),qx=p.x-d.p.x+g.x-A.x,qy=p.y-d.p.y+g.y-A.y,vx=(qx*co+qy*si)*(sx||1),vy=(-qx*si+qy*co)*(sy||1),f=mid?2:1;
      let nw=sx?vx*f:m0.w,nh=sy?vy*f:m0.h;
      if(d.k==='corner'&&(XF.link!==false)!==!!e.shiftKey){const k=(nw*m0.w+nh*m0.h)/(m0.w*m0.w+m0.h*m0.h);nw=m0.w*k;nh=m0.h*k}
      const fw=nw<0,fh=nh<0;nw=Math.max(1,Math.abs(nw));nh=Math.max(1,Math.abs(nh));
      if(!mv.rot){nw=Math.round(nw);nh=Math.round(nh)}
      mv.w=nw;mv.h=nh;mv.flipH=m0.flipH!==fw;mv.flipV=m0.flipV!==fh; // dragged past the other side: mirrored
      const hx=mid?0:sx*nw/2*(fw?-1:1),hy=mid?0:sy*nh/2*(fh?-1:1),cx=A.x+hx*co-hy*si,cy=A.y+hx*si+hy*co;
      mv.ox=cx-bb.x-nw/2;mv.oy=cy-bb.y-nh/2;
    }
  }else if(XF.tab==='persp'){
    const q=XF.pv.quad;
    if(d.k==='pcorner'){q[d.i]={x:p.x,y:p.y}}
    else if(d.k==='pedge'){const e2=[[0,1],[1,2],[2,3],[3,0]][d.i],a=d.q[e2[0]],b=d.q[e2[1]],ux=b.x-a.x,uy=b.y-a.y,l=Math.hypot(ux,uy)||1,m=((p.x-d.p.x)*ux+(p.y-d.p.y)*uy)/l,dx=e.shiftKey?p.x-d.p.x:ux/l*m,dy=e.shiftKey?p.y-d.p.y:uy/l*m;for(const k of e2)q[k]={x:d.q[k].x+dx,y:d.q[k].y+dy}}
    else if(d.k==='pall'){for(let k=0;k<4;k++)q[k]={x:d.q[k].x+p.x-d.p.x,y:d.q[k].y+p.y-d.p.y}}
    else if(d.k==='prect'){
      const r0=d.r;let x0=r0.x,y0=r0.y,x1=r0.x+r0.w,y1=r0.y+r0.h;
      if(d.i===0){x0=p.x;y0=p.y}else if(d.i===1){x1=p.x;y0=p.y}
      else if(d.i===2){x1=p.x;y1=p.y}else{x0=p.x;y1=p.y}
      const nx0=Math.min(x0,x1),ny0=Math.min(y0,y1);
      XF.pv.quad=[{x:nx0,y:ny0},{x:Math.max(x0,x1),y:ny0},{x:Math.max(x0,x1),y:Math.max(y0,y1)},{x:nx0,y:Math.max(y0,y1)}];
    }else if(d.k==='pmove'){
      const w=q[1].x-q[0].x,h=q[3].y-q[0].y;
      const nx=p.x-d.sx,ny=p.y-d.sy;
      XF.pv.quad=[{x:nx,y:ny},{x:nx+w,y:ny},{x:nx+w,y:ny+h},{x:nx,y:ny+h}];
    }
  }else{
    const m=XF.mh;
    if(d.k==='mesh'&&m.sel){m.lat[m.sel.j][m.sel.i]={x:p.x,y:p.y}}
  }
  if(_k0!==geomKey())markDirty();
  refreshSoon();
}
// heavy pictures: at most one redraw per screen frame while dragging
let soonRaf=0;
function refreshSoon(){if(soonRaf)return;soonRaf=requestAnimationFrame(()=>{soonRaf=0;if(XF)refresh()})}
function hoverCursor(e){
  try{const o=ov(),p=toDoc(e),hr=hitR(),near=(q)=>Math.hypot(p.x-q.x,p.y-q.y)<hr;let c='';
    if(XF.tab==='move'){const H=mvHandlePts(),mv=XF.mv,dir=(a)=>['ew-resize','nwse-resize','ns-resize','nesw-resize'][((Math.round(a/45)%4)+4)%4];
      if(near(H.rotH))c='grab';else{for(let i=0;i<4&&!c;i++)if(near(H.corners[i]))c=dir(mv.rot+Math.atan2([-1,-1,1,1][i]*mv.h,[-1,1,1,-1][i]*mv.w)*180/Math.PI);for(let i=0;i<4&&!c;i++)if(near(H.edges[i]))c=dir(mv.rot+[90,0,90,0][i])}
      if(!c){const l=toLocal(mv,XF.bb,p);c=Math.abs(l.x)<=mv.w/2&&Math.abs(l.y)<=mv.h/2?'move':SEL_TOOLS.has(S().tool==='transform'?XF.invokedFrom||S().prevTool:S().tool)?'':'grab'}}
    else if(XF.tab==='persp')c=XF.pv.quad.some(near)?'crosshair':inPoly(p,XF.pv.quad)?'move':'';
    if(o.style.cursor!==c)o.style.cursor=c;XF.cur=true}catch(err){}
}
// arrow keys move the box one pixel (ten with Shift)
function nudge(dx,dy){if(!XF)return false;pushGeom();markDirty();if(XF.tab==='move'){XF.mv.ox+=dx;XF.mv.oy+=dy}else if(XF.tab==='persp')XF.pv.quad.forEach(q=>{q.x+=dx;q.y+=dy});else if(XF.mh.lat)XF.mh.lat.flat().forEach(q=>{q.x+=dx;q.y+=dy});refresh();return true}
function onUp(e){
  if(!XF)return;
  if(XF.drag){XF.drag=null;try{e&&e.stopPropagation&&e.stopPropagation()}catch(_){}}
}

/* ---------------- overlay handles ---------------- */
function drawHandles(){
  if(!XF)return;
  const o=ov();if(!o||!o.width)return;
  const x=o.getContext('2d'),k=o.width/Math.max(1,S().docW);
  x.save();x.setTransform(k,0,0,k,0,0);
  const hr=hitR();
  const dot=(px,py,r,fill)=>{x.save();x.beginPath();x.arc(px,py,r,0,Math.PI*2);x.fillStyle=fill||'#fff';x.fill();x.lineWidth=2/(S().zoom||1);x.strokeStyle='#111';x.stroke();x.restore()};
  const box=(px,py,s,fill)=>{x.save();x.fillStyle=fill||'#fff';x.fillRect(px-s/2,py-s/2,s,s);x.lineWidth=1.5/(S().zoom||1);x.strokeStyle='#111';x.strokeRect(px-s/2,py-s/2,s,s);x.restore()};
  x.save();
  if(XF.tab==='move'){
    const H=mvHandlePts();
    x.strokeStyle='#00d4ff';x.lineWidth=2/(S().zoom||1);
    x.beginPath();
    const cs=moveCorners(XF.mv,XF.bb);
    cs.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.closePath();x.stroke();
    // rotate spoke
    x.beginPath();x.moveTo(H.cx,H.cy);x.lineTo(H.rotH.x,H.rotH.y);x.stroke();
    const hs=9/(S().zoom||1);
    cs.forEach(p=>box(p.x,p.y,hs));
    H.edges.forEach(p=>box(p.x,p.y,hs*0.8));
    dot(H.rotH.x,H.rotH.y,hs*0.55,'#00d4ff');
  }else if(XF.tab==='persp'){
    const q=XF.pv.quad;
    x.strokeStyle='#5aa9ff';x.lineWidth=2/(S().zoom||1);
    x.beginPath();q.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.closePath();x.stroke();
    q.forEach(p=>dot(p.x,p.y,8/(S().zoom||1),'#fff'));
  }else{
    const m=XF.mh;
    if(m.latInit){
      x.strokeStyle='rgba(90,169,255,.85)';x.lineWidth=1.2/(S().zoom||1);
      const kk=Math.max(1,Math.round(20/Math.max(m.divX,m.divY))),F=smoothLattice(m.lat,kk);
      for(let j=0;j<F.length;j+=kk){x.beginPath();F[j].forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.stroke()}
      for(let i=0;i<F[0].length;i+=kk){x.beginPath();F.forEach((row,j)=>j?x.lineTo(row[i].x,row[i].y):x.moveTo(row[i].x,row[i].y));x.stroke()}
      // dim lattice nodes that sit outside the true lasso shape: the mesh
      // still warps the bbox, but the eye reads which nodes move pixels
      let poly=null;
      try{poly=selShapePoly(XF.selShape)}catch(e){poly=null}
      for(let j=0;j<m.lat.length;j++)for(let i=0;i<m.lat[j].length;i++){
        const sel=m.sel&&m.sel.i===i&&m.sel.j===j;
        let outside=false;
        if(poly){
          try{
            const u=i/m.divX,v=j/m.divY;
            outside=!pointInPoly(XF.bb.x+u*XF.bb.w,XF.bb.y+v*XF.bb.h,poly);
          }catch(e){outside=false}
        }
        const r=sel?9/(S().zoom||1):6/(S().zoom||1);
        dot(m.lat[j][i].x,m.lat[j][i].y,r,sel?'#ffd166':(outside?'rgba(255,255,255,.35)':'#fff'));
      }
    }
  }
  // true selection outline, warped live through the active tab: a lasso
  // reads as its own loop (not a box), a rect/ellipse as its own shape
  try{
    const poly=selShapePoly(XF.selShape);
    if(poly&&poly.length>2){
      const wpts=[];
      for(const p of poly){const q=warpSelPt(p);if(q&&isFinite(q.x)&&isFinite(q.y))wpts.push(q)}
      if(wpts.length>2){
        x.save();
        x.lineJoin='round';x.lineCap='round';
        x.beginPath();wpts.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.closePath();
        x.strokeStyle='rgba(0,0,0,.85)';x.lineWidth=3/(S().zoom||1);x.stroke();
        x.beginPath();wpts.forEach((p,i)=>i?x.lineTo(p.x,p.y):x.moveTo(p.x,p.y));x.closePath();
        x.strokeStyle='#fff';x.lineWidth=1.4/(S().zoom||1);
        try{x.setLineDash([7/(S().zoom||1),5/(S().zoom||1)])}catch(e){}
        x.stroke();x.setLineDash([]);
        x.restore();
      }
    }
  }catch(e){}
  x.restore();x.restore();
}
function startLoop(){
  if(rafId)cancelAnimationFrame(rafId);
  const tick=()=>{
    if(!XF){rafId=0;return}
    // bail guards: tool switched or layer vanished mid-session
    try{
      if(S().hIndex!==XF.h0){cleanup();try{C().render()}catch(e){}return} // history jumped out from under us (menu/panel): abort WITHOUT repainting (pixels already restored)
      if(S().tool!==XF.savedTool){leave();return} // another tool finishes it, like in Photoshop (Esc drops it, Ctrl+Z takes it back)
      if(XF.target==='layer'&&(!C().findItem(XF.layerId)||C().findItem(XF.layerId).locked)){cancel();return}
      if(XF.target==='canvas'&&!C().getLayer(XF.transLayerId)){cancel();return}
    }catch(e){try{cancel()}catch(_){}return}
    try{drawHandles()}catch(e){}
    rafId=requestAnimationFrame(tick);
  };
  rafId=requestAnimationFrame(tick);
}
function refresh(){
  if(!XF)return;
  try{applyLive()}catch(e){try{XF.lastErr=String(e&&e.message||e)}catch(_){}}
  try{syncPanel()}catch(e){}
}

/* ---------------- panel UI ---------------- */
function css(){
  return `
  #xformPanel{position:fixed;z-index:300;display:flex;align-items:center;gap:6px;padding:0 8px;background:var(--panel,#1e1f24);border-bottom:1px solid var(--line,#2c2d33);color:var(--txt,#e6e6ea);font:12px/1 Inter,"Segoe UI",system-ui,sans-serif;white-space:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:none;box-sizing:border-box}
  #xformPanel::-webkit-scrollbar{display:none}
  #xformPanel .xf-sep{width:1px;align-self:stretch;margin:7px 4px;background:var(--line2,#3a3b42);flex:none}
  #xformPanel .xf-tool{display:flex;align-items:center;gap:6px;font-weight:600;flex:none;margin-right:2px}
  #xformPanel .xf-tool .ic{width:16px;height:16px}
  #xformPanel .xf-f{display:inline-flex;align-items:center;gap:4px;flex:none}
  #xformPanel .xf-f>span{color:var(--dim,#9a9aa5)}
  #xformPanel .xf-f input[type=number]{width:62px;height:22px;padding:0 5px;background:var(--panel2,#141519);color:inherit;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px);font:inherit;font-variant-numeric:tabular-nums}
  #xformPanel .xf-f input[type=number]:focus{outline:none;border-color:var(--acc,#3d7bff)}
  #xformPanel .xf-f em{font-style:normal;color:var(--dim,#9a9aa5);margin-left:-2px}
  #xformPanel select{height:22px;background:var(--panel2,#141519);color:inherit;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px);font:inherit;padding:0 4px}
  #xformPanel .xf-chk{display:inline-flex;align-items:center;gap:5px;flex:none;cursor:pointer}
  #xformPanel .xf-ib{flex:none;width:26px;height:24px;display:grid;place-items:center;background:transparent;border:1px solid transparent;border-radius:min(var(--rad,0px),3px);color:inherit;cursor:pointer;padding:0}
  #xformPanel .xf-ib:hover{background:rgba(255,255,255,.08);border-color:var(--line2,#3a3b42)}
  #xformPanel .xf-ib.on{background:rgba(61,123,255,.22);border-color:var(--acc,#3d7bff)}
  #xformPanel .xf-ib .ic{width:16px;height:16px}
  #xformPanel .xf-modes{display:inline-flex;flex:none;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px);overflow:hidden}
  #xformPanel .xf-modes button{background:transparent;border:0;color:inherit;height:22px;padding:0 8px;display:inline-flex;align-items:center;gap:5px;cursor:pointer;font:inherit}
  #xformPanel .xf-modes button+button{border-left:1px solid var(--line2,#3a3b42)}
  #xformPanel .xf-modes button.on{background:var(--acc,#3d7bff);color:#fff}
  #xformPanel .xf-modes .ic{width:14px;height:14px}
  #xformPanel .xf-ref{display:grid;grid-template-columns:repeat(3,7px);gap:2px;padding:3px;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),2px);flex:none}
  #xformPanel .xf-ref i{width:7px;height:7px;border:1px solid var(--dim,#9a9aa5);box-sizing:border-box;cursor:pointer}
  #xformPanel .xf-ref i.on{background:var(--txt,#e6e6ea);border-color:var(--txt,#e6e6ea)}
  #xformPanel .xf-end{margin-left:auto;display:flex;gap:4px;flex:none;padding-left:8px}
  #xformPanel .xf-x,#xformPanel .xf-ok{width:30px;height:24px;display:grid;place-items:center;border-radius:min(var(--rad,0px),3px);border:1px solid var(--line2,#3a3b42);background:transparent;color:inherit;cursor:pointer;padding:0}
  #xformPanel .xf-ok{background:var(--acc,#3d7bff);border-color:var(--acc,#3d7bff);color:#fff}
  #xformPanel .xf-x:hover{background:rgba(255,255,255,.08)}
  #xformPanel .xf-ok .ic,#xformPanel .xf-x .ic{width:16px;height:16px}
  `;
}
function el(html){const d=document.createElement('div');d.innerHTML=html;return d.firstChild}
function panelPos(){return null}
function clampPanel(){}
function resetPanelPos(){}
/* the bar sits exactly over the editor's options bar, like Photoshop's Free Transform options */
function placeBar(){const p=$('#xformPanel');if(!p)return;const host=$('#toolOptionsEl');let r=host&&host.getBoundingClientRect();
  if(!r||!r.width||!r.height){const tb=$('#topBarEl');const t=tb?tb.getBoundingClientRect():{bottom:44};r={left:0,top:t.bottom,width:innerWidth,height:36}}
  Object.assign(p.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:Math.max(32,r.height)+'px'})}
const pct=(v)=>Math.round(v*10)/10;
/* numeric field: label, number box, unit; Enter/blur/arrow keys apply; shows live values while handles are dragged */
function num(parent,label,unit,step,get,set,tip){
  const f=el(`<label class="xf-f" title="${tip||label}"><span>${label}</span><input type="number" step="${step}"><em>${unit||''}</em></label>`);
  const inp=f.querySelector('input');const show=()=>{if(document.activeElement!==inp)inp.value=pct(get())};
  inp.addEventListener('focus',()=>{pushGeom();inp.select()});
  inp.addEventListener('input',()=>{const v=parseFloat(inp.value);if(isFinite(v)){markDirty();set(v);refresh()}});
  inp.addEventListener('keydown',(e)=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();inp.blur()}else if(e.key==='Escape'){e.stopPropagation();inp.blur()}});
  inp.addEventListener('blur',show);
  show();parent.appendChild(f);syncers.push(show);return f}
function chk(parent,label,get,set,tip){const f=el(`<label class="xf-chk" title="${tip||label}"><input type="checkbox"><span>${label}</span></label>`);const cb=f.querySelector('input');cb.checked=!!get();
  cb.onchange=()=>{pushGeom();markDirty();set(cb.checked);refresh()};parent.appendChild(f);syncers.push(()=>{cb.checked=!!get()});return f}
function pick(parent,label,opts,get,set,tip){const f=el(`<label class="xf-f" title="${tip||label}">${label?`<span>${label}</span>`:''}<select></select></label>`);const sl=f.querySelector('select');
  sl.innerHTML=opts.map(o=>`<option value="${o.value}">${o.label}</option>`).join('');sl.value=get();sl.onchange=()=>{pushGeom();markDirty();set(sl.value);refresh()};parent.appendChild(f);syncers.push(()=>{if(document.activeElement!==sl)sl.value=get()});return f}
function ibtn(parent,icon,tip,fn,isOn){const b=el(`<button class="xf-ib" title="${tip}" aria-label="${tip}">${window.ico(icon)}</button>`);b.onclick=()=>{fn();if(isOn)b.classList.toggle('on',!!isOn())};if(isOn)b.classList.toggle('on',!!isOn());parent.appendChild(b);if(isOn)syncers.push(()=>b.classList.toggle('on',!!isOn()));return b}
function sep(parent){parent.appendChild(el('<span class="xf-sep"></span>'))}
// legacy helpers some callers still use
function srow(parent,label,valText,min,max,step,val,oninput,fmt){let cur=val;num(parent,label,'',step,()=>cur,(v)=>{cur=Math.max(min,Math.min(max,v));oninput(cur)});return {set:(v)=>{cur=v;syncPanel()},row:null}}
function trow(parent,label,val,onchange){let cur=!!val;chk(parent,label,()=>cur,(v)=>{cur=v;onchange(v)});return {set:(v)=>{cur=!!v},row:null}}
function segrow(parent,label,opts,val,onchange){let cur=val;pick(parent,label,opts,()=>cur,(v)=>{cur=v;onchange(v)});return {set:(v)=>{cur=v},row:null}}
const syncers=[];
function buildPanel(){
  try{const o=$('#xformPanel');if(o)o.remove()}catch(e){}
  try{const o=$('#xformStyle');if(o)o.remove()}catch(e){}
  const st=document.createElement('style');st.id='xformStyle';st.textContent=css();document.head.appendChild(st);
  syncers.length=0;
  const p=document.createElement('div');p.id='xformPanel';p.setAttribute('role','toolbar');p.setAttribute('aria-label','Transform options');
  p.title='Enter commits · Esc cancels · Ctrl+Z steps back · Shift frees or locks the proportions · Alt works from the centre · drag outside the box to turn';
  p.innerHTML=`<span class="xf-tool">${window.ico('maximize-2')}<b>Transform</b></span><span class="xf-body" style="display:contents"></span>
    <span class="xf-end"><button class="xf-x" title="Cancel transform (Esc)" aria-label="Cancel">${window.ico('ban')}</button><button class="xf-ok" title="Commit transform (Enter)" aria-label="Commit">${window.ico('check')}</button></span>`;
  document.body.appendChild(p);
  p.querySelector('.xf-ok').onclick=()=>commit();
  p.querySelector('.xf-x').onclick=()=>cancel();
  p.addEventListener('pointerdown',e=>e.stopPropagation());
  placeBar();window.addEventListener('resize',placeBar);
  paintTabs();paintBody();
}
function paintTabs(){}
function paintBody(){
  const p=$('#xformPanel');if(!p||!XF)return;
  const body=p.querySelector('.xf-body');body.innerHTML='';syncers.length=0;
  // mode switch: Transform / Perspective / Warp, as in Photoshop's options bar
  const modes=el(`<span class="xf-modes" role="group" aria-label="Transform mode"></span>`);
  for(const [t,icn,lab,tip] of [['move','maximize-2','Transform','Move, scale, rotate'],['persp','scan','Perspective','Drag the four corners'],['mesh','grid-3x3','Warp','Bend with a mesh grid']]){
    const b=el(`<button title="${tip}" class="${XF.tab===t?'on':''}">${window.ico(icn)}<span>${lab}</span></button>`);b.onclick=()=>switchTab(t);modes.appendChild(b)}
  body.appendChild(modes);sep(body);
  if(XF.tab==='move')paintMove(body);
  else if(XF.tab==='persp')paintPersp(body);
  else paintMesh(body);
  placeBar();
}
function switchTab(t){
  if(!XF||XF.tab===t)return;
  XF.tab=t;XF.drag=null;
  const bb=XF.bb;
  if(t==='persp'){
    if(!XF.pvSeeded){XF.pv.quad=moveCorners(XF.mv,bb);XF.pvSeeded=true}
  }else if(t==='mesh'){
    const m=XF.mh;
    if(!m.latInit){m.lat=latticeFromQuad(XF.pvSeeded?XF.pv.quad:[{x:bb.x,y:bb.y},{x:bb.x+bb.w,y:bb.y},{x:bb.x+bb.w,y:bb.y+bb.h},{x:bb.x,y:bb.y+bb.h}],m.divX,m.divY);m.latInit=true;m.sel={i:0,j:0}}
  }else{
    const q=XF.pv.quad,xs=q.map(z=>z.x),ys=q.map(z=>z.y);
    const nx=Math.min(...xs),ny=Math.min(...ys);
    XF.mv.w=Math.max(2,Math.round(Math.max(...xs)-nx));XF.mv.h=Math.max(2,Math.round(Math.max(...ys)-ny));
    XF.mv.ox=nx-bb.x;XF.mv.oy=ny-bb.y;XF.mv.rot=0;
  }
  paintTabs();paintBody();refresh();
}
function paintMove(body){
  const mv=XF.mv,bb=XF.bb;
  if(!XF.ref)XF.ref={x:0.5,y:0.5};
  // reference point locator: X/Y show (and W/H scale around) this point of the box
  const ref=el(`<span class="xf-ref" title="Reference point: X/Y report it, and W/H scale around it">${[0,0.5,1].map(y=>[0,0.5,1].map(x=>`<i data-x="${x}" data-y="${y}"></i>`).join('')).join('')}</span>`);
  const paintRef=()=>ref.querySelectorAll('i').forEach(i=>i.classList.toggle('on',+i.dataset.x===XF.ref.x&&+i.dataset.y===XF.ref.y));
  ref.querySelectorAll('i').forEach(i=>i.onclick=()=>{XF.ref={x:+i.dataset.x,y:+i.dataset.y};paintRef();syncPanel()});paintRef();body.appendChild(ref);
  // reference point position in document pixels (unrotated box, which is what the numbers mean in Photoshop too)
  const refX=()=>bb.x+mv.ox+mv.w*XF.ref.x,refY=()=>bb.y+mv.oy+mv.h*XF.ref.y;
  num(body,'X','px',1,refX,(v)=>{mv.ox=v-bb.x-mv.w*XF.ref.x},'Horizontal position of the reference point');
  num(body,'Y','px',1,refY,(v)=>{mv.oy=v-bb.y-mv.h*XF.ref.y},'Vertical position of the reference point');
  sep(body);
  if(XF.link==null)XF.link=true;
  const scaleTo=(nw,nh)=>{const ax=refX(),ay=refY();mv.w=Math.max(2,nw);mv.h=Math.max(2,nh);mv.ox=ax-bb.x-mv.w*XF.ref.x;mv.oy=ay-bb.y-mv.h*XF.ref.y};
  num(body,'W','%',1,()=>mv.w/bb.w*100*(mv.flipH?-1:1),(v)=>{if(!v)return;if(v<0!==mv.flipH)mv.flipH=v<0;const w=bb.w*Math.abs(v)/100;scaleTo(w,XF.link?bb.h*Math.abs(v)/100:mv.h)},'Width (negative flips)');
  ibtn(body,XF.link?'link-2':'unlink-2','Maintain aspect ratio',()=>{XF.link=!XF.link;paintBody()},()=>XF.link);
  num(body,'H','%',1,()=>mv.h/bb.h*100*(mv.flipV?-1:1),(v)=>{if(!v)return;if(v<0!==mv.flipV)mv.flipV=v<0;const h=bb.h*Math.abs(v)/100;scaleTo(XF.link?bb.w*Math.abs(v)/100:mv.w,h)},'Height (negative flips)');
  sep(body);
  num(body,'∠','°',0.1,()=>mv.rot,(v)=>{let r=((v+180)%360+360)%360-180;mv.rot=Math.round(r*10)/10},'Rotation angle');
  ibtn(body,'rotate-cw','Rotate 90° clockwise',()=>{pushGeom();markDirty();mv.rot=((Math.round(mv.rot+90)%360)+360)%360;if(mv.rot>180)mv.rot-=360;refresh()});
  ibtn(body,'flip-horizontal-2','Flip horizontal',()=>{pushGeom();markDirty();mv.flipH=!mv.flipH;refresh()},()=>mv.flipH);
  ibtn(body,'flip-vertical-2','Flip vertical',()=>{pushGeom();markDirty();mv.flipV=!mv.flipV;refresh()},()=>mv.flipV);
  sep(body);
  if(!XF.whole)chk(body,'Repeat',()=>mv.repeat,(v)=>{mv.repeat=v},'Tile the transformed pixels across the layer');
  ibtn(body,'scan-search','Zoom to the transform box',()=>{
    const cx=bb.x+mv.ox+mv.w/2,cy=bb.y+mv.oy+mv.h/2;const vp=$('#viewPortEl');if(!vp)return;const r=vp.getBoundingClientRect();
    C().setZoom(Math.max(0.02,Math.min(8,(r.width-120)/Math.max(1,mv.w),(r.height-120)/Math.max(1,mv.h))));requestAnimationFrame(()=>{try{C().centerOn(cx,cy)}catch(e){}})});
}
function paintPersp(body){
  chk(body,'Perspective',()=>XF.pv.on,(v)=>{
    XF.pv.on=v;
    if(!v){const q=XF.pv.quad,xs=q.map(z=>z.x),ys=q.map(z=>z.y);
      const nx=Math.min(...xs),ny=Math.min(...ys),nx1=Math.max(...xs),ny1=Math.max(...ys);
      XF.pv.quad=[{x:nx,y:ny},{x:nx1,y:ny},{x:nx1,y:ny1},{x:nx,y:ny1}]}
  },'Off keeps the corners in a rectangle');
  sep(body);
  if(!XF.whole){pick(body,'Repeat',[{label:'Off',value:'off'},{label:'Inner',value:'inner'},{label:'Horizon',value:'horizon'},{label:'Full',value:'full'}],()=>XF.pvRepeatMode,(v)=>{XF.pvRepeatMode=v},'Tile the result');
  num(body,'×','',0.05,()=>XF.pvRx,(v)=>{XF.pvRx=Math.max(0.2,Math.min(4,v))},'Repeat count across');
  num(body,'×','',0.05,()=>XF.pvRy,(v)=>{XF.pvRy=Math.max(0.2,Math.min(4,v))},'Repeat count down');
  num(body,'Phase','%',1,()=>XF.pvPhx,(v)=>{XF.pvPhx=Math.round(Math.max(-100,Math.min(100,v)))},'Horizontal tile offset');
  num(body,'','%',1,()=>XF.pvPhy,(v)=>{XF.pvPhy=Math.round(Math.max(-100,Math.min(100,v)))},'Vertical tile offset');
  sep(body)}
  chk(body,'Smooth',()=>XF.pvInterp,(v)=>{XF.pvInterp=v},'Interpolation (smooth resampling)');
  if(XF.whole)return;
  const tf=pick(body,'Target',[{label:'Current Layer',value:'layer'},{label:'Canvas',value:'canvas'}],()=>XF.target,()=>{},'Canvas puts the result on a new top layer');
  tf.querySelector('select').onchange=(e)=>{setTarget(e.target.value);paintBody()};
}
function paintMesh(body){
  const m=XF.mh;
  pick(body,'Grid',[1,2,3,4,5,6,8,10,12,16,20].map(n=>({label:n+' × '+n,value:String(n)})).concat([{label:'Custom',value:'custom'}]),()=>m.divX===m.divY&&[1,2,3,4,5,6,8,10,12,16,20].includes(m.divX)?String(m.divX):'custom',(v)=>{if(v==='custom')return;m.divX=m.divY=+v;rebuildLat()},'Warp grid size');
  num(body,'','',1,()=>m.divX,(v)=>{m.divX=Math.max(1,Math.min(20,Math.round(v)));rebuildLat()},'Columns');
  num(body,'×','',1,()=>m.divY,(v)=>{m.divY=Math.max(1,Math.min(20,Math.round(v)));rebuildLat()},'Rows');
  sep(body);
  num(body,'Order','',1,()=>m.order,(v)=>{m.order=Math.max(1,Math.min(4,Math.round(v)))},'Draw order when folds overlap');
  num(body,'Smooth','%',1,()=>m.smooth,(v)=>{m.smooth=Math.max(0,Math.min(100,Math.round(v)))},'Feather the result edge');
  sep(body);
  if(!XF.whole){
  chk(body,'Repeat',()=>m.repeat,(v)=>{m.repeat=v},'Tile the warped pixels');
  num(body,'×','',0.05,()=>m.rx,(v)=>{m.rx=Math.max(0.2,Math.min(4,v))},'Repeat count across');
  num(body,'×','',0.05,()=>m.ry,(v)=>{m.ry=Math.max(0.2,Math.min(4,v))},'Repeat count down');
  num(body,'Phase','%',1,()=>m.phx,(v)=>{m.phx=Math.round(Math.max(-100,Math.min(100,v)))},'Horizontal tile offset');
  num(body,'','%',1,()=>m.phy,(v)=>{m.phy=Math.round(Math.max(-100,Math.min(100,v)))},'Vertical tile offset')}
  ibtn(body,'refresh','Reset the warp grid',()=>{pushGeom();markDirty();m.latInit=false;m.lat=null;const bb2=XF.bb;m.lat=latticeFromQuad(XF.pvSeeded?XF.pv.quad:[{x:bb2.x,y:bb2.y},{x:bb2.x+bb2.w,y:bb2.y},{x:bb2.x+bb2.w,y:bb2.y+bb2.h},{x:bb2.x,y:bb2.y+bb2.h}],m.divX,m.divY);m._odx=m.divX;m._ody=m.divY;m.latInit=true;refresh()});
}
function rebuildLat(){
  const m=XF.mh;
  const old=m.lat,odx=m._odx||3,ody=m._ody||3;
  const corners=old?[old[0][0],old[0][odx],old[ody][odx],old[ody][0]]:XF.pv.quad;
  // keep user deformation: resample the old grid instead of resetting to corners
  m.lat=resampleLattice(old,odx,ody,m.divX,m.divY,corners);
  m._odx=m.divX;m._ody=m.divY;m.latInit=true;
  m.sel={i:0,j:0};
}
function syncPanel(){for(const f of syncers){try{f()}catch(e){}}}

/* ---------------- wiring ---------------- */
function bind(){
  const o=ov();if(!o||o._xfBound)return;o._xfBound=true;
  // capture: run before the tools' own handler so an outside press can finish
  // the transform and hand the same press to the selection tool
  o.addEventListener('pointerdown',onDown,true);
  o.addEventListener('pointermove',onMove);
  window.addEventListener('pointerup',onUp);
}
if(document.readyState!=='loading')bind();
else document.addEventListener('DOMContentLoaded',bind);
window.SupXForm={onEnd:(f)=>{onEnd=f},leave,punchFor:()=>{try{return punchMask(selBBox())}catch(e){return null}},open,commit,cancel,isActive,undo,redo,nudge,startLoop:()=>{},_dbg:()=>XF,
  // for tests and scripts: change the box the way the options bar does
  set(o){if(!XF)return false;pushGeom();markDirty();Object.assign(XF.mv,o);refresh();return true}};
})();
