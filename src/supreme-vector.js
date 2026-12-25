/* Supreme vector — Pen tool (P) with editable Bézier shapes, Illustrator-style.
   A vector layer keeps its shapes as paths (L.vector) and redraws its pixels from them.
     L.vector = {paths:[P]}
     P = {pts:[{x,y,ix,iy,ox,oy}], closed, sub:[{pts,closed}]   (extra parts / holes of a compound shape)
          stroke, width, dash, cap, join, fill, fillOn, fillType:'solid'|'grad', grad:{a,b,angle}, alpha}
   Modes: Pen · Line (freehand → curves) · Shape (rectangle, rounded, ellipse, polygon, star, line)
          · Knife (slice shapes apart) · Scissors (cut a path at a point) · Edit (select, transform box,
          points & handles, marquee).
   Vector menu: booleans (unite, minus front, intersect, exclude, divide), align & distribute,
   arrange, reverse / join / close / simplify / smooth, cut / copy / paste between layers and tabs.
   Painting on a vector layer turns it into pixels first. Exposes window.SupVector. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const isGroup=(L)=>L&&L.type==='group';
const st=()=>S().vec||(S().vec={mode:'pen',width:4,stroke:null,fill:null,fillOn:false,smooth:2,shape:'rect',sides:6,points:5,inner:0.45,radius:20,dash:'',fillType:'solid',grad:{a:'#ff7a3d',b:'#7a5cff',angle:90},alpha:1});
const KAPPA=0.5522847498;

function scale(){const o=document.querySelector('#overlayCanvasEl');if(!o)return 1;const r=o.getBoundingClientRect();return r.width/S().docW||1}
function fore(){return S().fore||'#000000'}
function back(){return S().back||'#ffffff'}
function vecLayer(){const L=C().getActive();return L&&!isGroup(L)&&L.vector?L:null}
function newVecLayer(){
  const c=C().mkCanvas(S().docW,S().docH);
  const n=1+(()=>{let k=0;C().eachLeaf(null,L=>{if(L.vector)k++});return k})();
  const L=C().addLayer('Vector '+n,c);L.x=0;L.y=0;L.vector={paths:[]};return L;
}
function ensureLayer(){
  let L=vecLayer();if(L)return L;
  L=newVecLayer();C().pushHistory('New vector layer');
  try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}
  return L;
}
const subs=(P)=>[P].concat(P.sub||[]);
function traceSub(g,sp){
  const p=sp.pts;if(!p.length)return;
  g.moveTo(p[0].x,p[0].y);
  for(let i=1;i<p.length;i++)g.bezierCurveTo(p[i-1].ox,p[i-1].oy,p[i].ix,p[i].iy,p[i].x,p[i].y);
  if(sp.closed&&p.length>2){const a=p[p.length-1],b=p[0];g.bezierCurveTo(a.ox,a.oy,b.ix,b.iy,b.x,b.y);g.closePath()}
}
function tracePath(g,P){for(const sp of subs(P))traceSub(g,sp)}
const DASHES={'':[],dash:[3,2],dot:[0,2],long:[6,3],dashdot:[4,2,0,2]};
function dashArr(P){const d=P.dash||'';if(DASHES[d])return DASHES[d].map(v=>v*Math.max(1,P.width));const n=String(d).split(/[ ,]+/).map(Number).filter(v=>v>=0);return n.length?n:[]}
function anyClosed(P){return subs(P).some(sp=>sp.closed&&sp.pts.length>2)}
function fillStyleFor(g,P){
  if(P.fillType==='grad'&&P.grad){const b=bbox(P),cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,a=(+P.grad.angle||0)*Math.PI/180,r=Math.abs(Math.cos(a))*(b.x1-b.x0)/2+Math.abs(Math.sin(a))*(b.y1-b.y0)/2;
    const gr=g.createLinearGradient(cx-Math.cos(a)*r,cy-Math.sin(a)*r,cx+Math.cos(a)*r,cy+Math.sin(a)*r);gr.addColorStop(0,P.grad.a||'#000');gr.addColorStop(1,P.grad.b||'#fff');return gr}
  return P.fill;
}
// parts of one shape cut holes into each other, unless the shape says that they add up (some shapes from the library)
const ruleOf=(P)=>P.rule==='evenodd'||P.sub&&P.sub.length&&P.rule!=='nonzero'?'evenodd':'nonzero';
function drawPathTo(g,P){
  if(!P.pts.length)return;
  g.globalAlpha=P.alpha==null?1:+P.alpha;
  if(P.pts.length===1&&!P.sub){if(P.width>0){g.fillStyle=P.stroke;g.beginPath();g.arc(P.pts[0].x,P.pts[0].y,P.width/2,0,Math.PI*2);g.fill()}return}
  g.beginPath();tracePath(g,P);
  if(P.fillOn&&anyClosed(P)){g.fillStyle=fillStyleFor(g,P);g.fill(ruleOf(P))}
  if(P.width>0){g.strokeStyle=P.stroke;g.lineWidth=P.width;g.lineCap=P.cap||'round';g.lineJoin=P.join||'round';g.setLineDash(dashArr(P));g.stroke();g.setLineDash([])}
}
function raster(L,quiet){
  if(!L||!L.vector)return;
  const W=S().docW,H=S().docH;
  if(L.canvas.width!==W||L.canvas.height!==H){L.canvas=C().mkCanvas(W,H)}
  const g=L.canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  for(const P of L.vector.paths)drawPathTo(g,P);
  g.restore();
  L.pristine=null;
  if(!quiet)try{C().invalidateFlat();C().render()}catch(e){}
}
/* Points are stored in the layer's own pixels. Once the layer has been moved or turned, bring them back to page
   coordinates before editing, so shapes can be drawn anywhere on the page (frames of an animation keep their offsets). */
function settle(L){
  if(!L||!L.vector||!(L.x||L.y||L.rot))return;if(S().anim&&S().anim.frames&&S().anim.frames.length)return;if(window.SupTracks&&window.SupTracks.has(L.id))return;
  const M=window.SupLayerXf?window.SupLayerXf.placeOf(L):[1,0,0,1,+L.x||0,+L.y||0];mapLayer(L,M);L.x=0;L.y=0;L.rot=0;raster(L,true);
}
// every point through a map of the plane; line widths, gradient directions follow
function mapLayer(L,M){
  const k=Math.sqrt(Math.abs(M[0]*M[3]-M[1]*M[2]))||1;
  for(const P of L.vector.paths||[]){mapPts(P,(x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]]);if(typeof P.width==='number')P.width=Math.round(P.width*k*1000)/1000;
    if(P.grad&&Math.abs(M[1])+Math.abs(M[2])>1e-6||P.grad&&(M[0]<0||M[3]<0)){const a=(+P.grad.angle||0)*Math.PI/180,x=Math.cos(a),y=Math.sin(a);P.grad=Object.assign({},P.grad,{angle:Math.round(Math.atan2(M[1]*x+M[3]*y,M[0]*x+M[2]*y)*180/Math.PI*10)/10})}}
}
/* A shape drawn with the Shape tool: its own layer, or added to the shape layer being worked on. */
function addShape(kind,x0,y0,x1,y1,o){
  const names={rect:'Rectangle',ellipse:'Ellipse',polygon:'Polygon',star:'Star',line:'Line',round:'Rounded rectangle',lib:window.SupShapeLib?window.SupShapeLib.cur.n:'Shape'},A0=C().getActive();
  const k=S().shape||{},P=Object.assign({stroke:'#000000',width:0,fill:'#000000',fillOn:true,dash:'',fillType:'solid',grad:{a:'#ff7a3d',b:'#7a5cff',angle:90},alpha:1,join:'miter',cap:kind==='line'?'butt':'round'},o,shapePts(kind,x0,y0,x1,y1,{sides:k.sides||6,points:k.points||5,inner:k.inner||0.45,radius:k.radius||20}));
  let L=k.same&&A0&&A0.vector&&!A0.locked?A0:null;
  if(L){settle(L);L.vector.paths.push(P)}else{const n=(names[kind]||'Shape')+' ';let c=1;C().eachLeaf(null,q=>{if(q.name&&q.name.startsWith(n))c++});L=C().addLayer(n+c,C().mkCanvas(S().docW,S().docH));L.x=0;L.y=0;L.vector={paths:[P]}}
  raster(L,true);C().pushHistory('Draw '+(names[kind]||'shape').toLowerCase());try{window.refreshLayersUI()}catch(e){}C().render();return L;
}
/* The outline of the closed shapes on a layer, for the side panel: read it, or change it with {on, color, width}. */
function outlineOf(L){const p=L&&L.vector?L.vector.paths.filter(P=>anyClosed(P)):[];if(!p.length)return null;const q=p.find(P=>P.width>0)||p[0];return {on:q.width>0,color:hex(q.stroke),width:q.width>0?q.width:q.wasW||4}}
function setOutline(L,o,live){
  if(!outlineOf(L))return;const k=window.SupTools.lockedOf(L);if(k){toast('“'+k.name+'” is locked');return}settle(L);
  for(const P of L.vector.paths){if(!anyClosed(P))continue;
    if(o.on===false){if(P.width>0)P.wasW=P.width;P.width=0}else if(o.on&&!(P.width>0))P.width=P.wasW||4;
    if(o.color)P.stroke=o.color;if(o.width!=null)P.width=Math.max(0,Math.min(400,+o.width||0))}
  raster(L);if(!live)C().pushHistory('Shape outline')}
// a colour dropped on a shape: the shape under the pointer gets it (its line, when it is only a line)
function recolor(L,col,p){if(!L||!L.vector)return false;settle(L);let P=null;if(p){const h=hitPath(L,local(L,p),4/scale());P=h&&h.path||h&&L.vector.paths[h.pi]||null}
  if(!P&&L.vector.paths.length===1)P=L.vector.paths[0];if(!P&&p){const q=local(L,p);for(let i=L.vector.paths.length-1;i>=0;i--)if(inside(L.vector.paths[i],q.x,q.y)){P=L.vector.paths[i];break}}
  if(!P)return false;if(anyClosed(P)&&(P.fillOn!==false||!(P.width>0))){P.fill=col;P.fillOn=true;P.fillType='solid'}else P.stroke=col;raster(L);return true}
/* Layer › Combine Shapes: the selected shapes of a layer, else all of them; several selected shape layers are joined first. */
async function combine(op){
  const M=window.SupMulti,it=M&&M.selectedItems?M.selectedItems().filter(L=>L.vector):[];let L=vecLayer();
  if(it.length>1){ // bottom layer first, so "subtract front" cuts with the upper ones
    L=it[0];it.forEach(settle);L.vector.paths=[].concat(...it.map(q=>q.vector.paths));for(const q of it.slice(1)){const p=C().parentOf(q.id);if(p)p.arr.splice(p.idx,1)}
    S().activeId=L.id;try{M.clearSel()}catch(e){}clearSel();raster(L,true)}
  if(!L){toast('Select a shape layer (draw one with the Shape or Pen tool)');return}
  settle(L);if(selected(L).length<2){if(L.vector.paths.length<2){toast('Two shapes are needed: hold Shift to pick two shape layers, or draw both on one layer');return}sel.paths=new Set(L.vector.paths.map((_,i)=>i));sel.pi=L.vector.paths.length-1;sel.ai=-1}
  await boolean(op);try{window.refreshLayersUI()}catch(e){}
}
function newPath(){const s=st();return {pts:[],closed:false,stroke:s.stroke||fore(),width:s.width==null||s.width===''?4:Math.max(0,+s.width||0),fill:s.fill||back(),fillOn:!!s.fillOn,dash:s.dash||'',fillType:s.fillType||'solid',grad:Object.assign({},s.grad),alpha:s.alpha==null?1:+s.alpha}}
const A=(x,y)=>({x,y,ix:x,iy:y,ox:x,oy:y});
const clone=(o)=>JSON.parse(JSON.stringify(o));

/* ---------- geometry ---------- */
function bez(a,b,t){const u=1-t;const P0=[a.x,a.y],P1=[a.ox,a.oy],P2=[b.ix,b.iy],P3=[b.x,b.y];return [0,1].map(k=>u*u*u*P0[k]+3*u*u*t*P1[k]+3*u*t*t*P2[k]+t*t*t*P3[k])}
function segs(sp){const s=[];for(let i=1;i<sp.pts.length;i++)s.push([sp.pts[i-1],sp.pts[i],i]);if(sp.closed&&sp.pts.length>2)s.push([sp.pts[sp.pts.length-1],sp.pts[0],sp.pts.length]);return s}
function nearSeg(sp,x,y){let best=null;for(const [a,b,i] of segs(sp)){let prev=[a.x,a.y];for(let k=1;k<=24;k++){const t=k/24,q=bez(a,b,t);const vx=q[0]-prev[0],vy=q[1]-prev[1],l2=vx*vx+vy*vy||1;const u=Math.max(0,Math.min(1,((x-prev[0])*vx+(y-prev[1])*vy)/l2));const d=Math.hypot(x-prev[0]-vx*u,y-prev[1]-vy*u);if(!best||d<best.d)best={d,i,t:(k-1+u)/24};prev=q}}return best}
function nearPath(P,x,y){let best=null;subs(P).forEach((sp,si)=>{const h=nearSeg(sp,x,y);if(h&&(!best||h.d<best.d))best=Object.assign(h,{si})});return best}
function bbox(P){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;const add=(x,y)=>{if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y};
  for(const sp of subs(P)){for(const a of sp.pts)add(a.x,a.y);for(const [a,b] of segs(sp))for(let k=1;k<12;k++){const q=bez(a,b,k/12);add(q[0],q[1])}}
  if(x0===Infinity)return {x0:0,y0:0,x1:0,y1:0};return {x0,y0,x1,y1}}
function unionBox(bs){return bs.reduce((u,b)=>({x0:Math.min(u.x0,b.x0),y0:Math.min(u.y0,b.y0),x1:Math.max(u.x1,b.x1),y1:Math.max(u.y1,b.y1)}),{x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity})}
function inside(P,x,y){if(!anyClosed(P))return false;const c=document.createElement('canvas').getContext('2d');c.beginPath();tracePath(c,P);return c.isPointInPath(x,y,ruleOf(P))}
function eachPt(P,fn){for(const sp of subs(P))for(const a of sp.pts)fn(a)}
function mapPts(P,f){eachPt(P,a=>{for(const [kx,ky] of [['x','y'],['ix','iy'],['ox','oy']]){const [nx,ny]=f(a[kx],a[ky]);a[kx]=nx;a[ky]=ny}})}
// split segment ending at index i (de Casteljau) → inserts a smooth anchor
function insertAt(sp,i,t){
  const n=sp.pts.length,a=sp.pts[i-1],b=sp.pts[i%n];
  const L=(p,q)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  const p0=[a.x,a.y],p1=[a.ox,a.oy],p2=[b.ix,b.iy],p3=[b.x,b.y];
  const q0=L(p0,p1),q1=L(p1,p2),q2=L(p2,p3),r0=L(q0,q1),r1=L(q1,q2),s=L(r0,r1);
  a.ox=q0[0];a.oy=q0[1];b.ix=q2[0];b.iy=q2[1];
  const m={x:s[0],y:s[1],ix:r0[0],iy:r0[1],ox:r1[0],oy:r1[1]};
  sp.pts.splice(i,0,m);return i;
}
function rdp(pts,eps){
  if(pts.length<3)return pts.slice();
  const keep=new Uint8Array(pts.length);keep[0]=keep[pts.length-1]=1;
  const stack=[[0,pts.length-1]];
  while(stack.length){const [s,e]=stack.pop();let md=0,mi=-1;const [ax,ay]=pts[s],[bx,by]=pts[e],dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy)||1;
    for(let i=s+1;i<e;i++){const d=Math.abs((pts[i][0]-ax)*dy-(pts[i][1]-ay)*dx)/L;if(d>md){md=d;mi=i}}
    if(md>eps&&mi>0){keep[mi]=1;stack.push([s,mi],[mi,e])}}
  return pts.filter((_,i)=>keep[i]);
}
function fit(pts){
  const out=pts.map(([x,y])=>A(x,y)),n=out.length;
  for(let i=0;i<n;i++){
    const p0=out[Math.max(0,i-1)],p2=out[Math.min(n-1,i+1)],p=out[i];
    const tx=(p2.x-p0.x)/6,ty=(p2.y-p0.y)/6;
    if(i>0){p.ix=p.x-tx;p.iy=p.y-ty}
    if(i<n-1){p.ox=p.x+tx;p.oy=p.y+ty}
  }
  return out;
}
function smoothPoint(sp,i){
  const p=sp.pts[i],n=sp.pts.length,pr=sp.pts[(i-1+n)%n],nx=sp.pts[(i+1)%n];
  if(!pr||!nx||n<2)return;
  const tx=(nx.x-pr.x)/6,ty=(nx.y-pr.y)/6;p.ix=p.x-tx;p.iy=p.y-ty;p.ox=p.x+tx;p.oy=p.y+ty;
}
const isCorner=(p)=>Math.hypot(p.ix-p.x,p.iy-p.y)<0.01&&Math.hypot(p.ox-p.x,p.oy-p.y)<0.01;

/* ---------- shapes ---------- */
function shapePts(kind,x0,y0,x1,y1,o){
  const x=Math.min(x0,x1),y=Math.min(y0,y1),w=Math.abs(x1-x0),h=Math.abs(y1-y0),cx=x+w/2,cy=y+h/2;
  if(kind==='line')return {pts:[A(x0,y0),A(x1,y1)],closed:false};
  if(kind==='lib'&&window.SupShapeLib)return window.SupShapeLib.pts(x,y,Math.max(1,w),Math.max(1,h));
  if(kind==='rect')return {pts:[A(x,y),A(x+w,y),A(x+w,y+h),A(x,y+h)],closed:true};
  if(kind==='ellipse'){const rx=w/2,ry=h/2,kx=rx*KAPPA,ky=ry*KAPPA;return {closed:true,pts:[
    {x:cx,y:y,ix:cx-kx,iy:y,ox:cx+kx,oy:y},{x:x+w,y:cy,ix:x+w,iy:cy-ky,ox:x+w,oy:cy+ky},{x:cx,y:y+h,ix:cx+kx,iy:y+h,ox:cx-kx,oy:y+h},{x:x,y:cy,ix:x,iy:cy+ky,ox:x,oy:cy-ky}]}}
  if(kind==='round'){const r=Math.max(0,Math.min(+o.radius||0,w/2,h/2)),k=r*(1-KAPPA);if(r<0.5)return shapePts('rect',x0,y0,x1,y1,o);return {closed:true,pts:[
    {x:x+r,y:y,ix:x+k,iy:y,ox:x+r,oy:y},{x:x+w-r,y:y,ix:x+w-r,iy:y,ox:x+w-k,oy:y},{x:x+w,y:y+r,ix:x+w,iy:y+k,ox:x+w,oy:y+r},{x:x+w,y:y+h-r,ix:x+w,iy:y+h-r,ox:x+w,oy:y+h-k},
    {x:x+w-r,y:y+h,ix:x+w-k,iy:y+h,ox:x+w-r,oy:y+h},{x:x+r,y:y+h,ix:x+r,iy:y+h,ox:x+k,oy:y+h},{x:x,y:y+h-r,ix:x,iy:y+h-k,ox:x,oy:y+h-r},{x:x,y:y+r,ix:x,iy:y+r,ox:x,oy:y+k}]}}
  const n=kind==='star'?Math.max(3,+o.points||5)*2:Math.max(3,+o.sides||6),rx=w/2,ry=h/2,pts=[];
  for(let i=0;i<n;i++){const a=-Math.PI/2+i/n*Math.PI*2,k=kind==='star'&&i%2?Math.max(0.05,Math.min(0.95,+o.inner||0.45)):1;pts.push(A(cx+Math.cos(a)*rx*k,cy+Math.sin(a)*ry*k))}
  return {pts,closed:true};
}

/* ---------- selection ---------- */
let drawing=null; // {L, pi} path being drawn with the pen
let drag=null;
let sel={paths:new Set(),pi:-1,si:0,ai:-1};
function setSel(pi,add){if(!add)sel.paths.clear();if(pi>=0){if(add&&sel.paths.has(pi)&&sel.pi===pi){sel.paths.delete(pi);pi=sel.paths.size?[...sel.paths].pop():-1}else sel.paths.add(pi)}sel.pi=pi;sel.si=0;sel.ai=-1}
function clearSel(){sel={paths:new Set(),pi:-1,si:0,ai:-1}}
function selected(L){L=L||vecLayer();if(!L)return [];return [...sel.paths].filter(i=>L.vector.paths[i]).sort((a,b)=>a-b)}
function local(L,p){return {x:p.x-(+L.x||0),y:p.y-(+L.y||0)}}
function finish(){if(!drawing)return;const L=drawing.L,P=L.vector&&L.vector.paths[drawing.pi];drawing=null;if(P&&P.pts.length<1){L.vector.paths.splice(L.vector.paths.indexOf(P),1);clearSel()}raster(L);guide()}
function hitPath(L,q,tol){
  for(let pi=L.vector.paths.length-1;pi>=0;pi--){const P=L.vector.paths[pi];const h=nearPath(P,q.x,q.y);if(h&&h.d<Math.max(tol,P.width/2+2))return {pi,h};if(P.fillOn&&inside(P,q.x,q.y))return {pi,h:null}}
  return null;
}
function selBox(L){const ps=selected(L).map(i=>L.vector.paths[i]);if(!ps.length)return null;return unionBox(ps.map(bbox))}
function boxHandles(b){const xs=[b.x0,(b.x0+b.x1)/2,b.x1],ys=[b.y0,(b.y0+b.y1)/2,b.y1],out=[];for(let j=0;j<3;j++)for(let i=0;i<3;i++)if(i!==1||j!==1)out.push({i,j,x:xs[i],y:ys[j]});return out}

/* ---------- tool ---------- */
const tool={
  down(p,e){
    const s=st(),tol=9/scale();
    {const V=vecLayer();if(V){const lk=window.SupTools&&window.SupTools.lockedOf&&window.SupTools.lockedOf(V);if(lk){toast('“'+lk.name+'” is locked — click its lock to edit it');return}settle(V)}}
    if(s.mode==='edit'){
      const L=vecLayer();if(!L){toast('Select a vector layer to edit (or draw one with the Pen)');return}
      const q=local(L,p);
      const SP=L.vector.paths[sel.pi];
      // handles of the active path
      if(SP)for(const [si,sp] of subs(SP).entries())for(let i=0;i<sp.pts.length;i++){const a=sp.pts[i];for(const h of ['i','o']){if(Math.hypot(a[h+'x']-q.x,a[h+'y']-q.y)<tol&&!isCorner(a)){drag={kind:'h',L,pi:sel.pi,si,ai:i,h,alt:e.altKey};return}}}
      // transform box handles (scale) and the zone just outside the corners (rotate)
      const B=sel.ai<0?selBox(L):null;
      if(B&&(B.x1-B.x0>2||B.y1-B.y0>2)){
        for(const H of boxHandles(B)){if(Math.hypot(H.x-q.x,H.y-q.y)<tol){drag={kind:'scale',L,B,H,o:selected(L).map(i=>[i,clone(L.vector.paths[i])]),alt:e.altKey};return}}
        for(const H of boxHandles(B))if(H.i!==1&&H.j!==1){const d=Math.hypot(H.x-q.x,H.y-q.y);if(d<tol*3&&(q.x<B.x0||q.x>B.x1||q.y<B.y0||q.y>B.y1)){const cx=(B.x0+B.x1)/2,cy=(B.y0+B.y1)/2;drag={kind:'rot',L,cx,cy,a0:Math.atan2(q.y-cy,q.x-cx),o:selected(L).map(i=>[i,clone(L.vector.paths[i])])};return}}
      }
      // anchors
      for(let pi=L.vector.paths.length-1;pi>=0;pi--){const P=L.vector.paths[pi];for(const [si,sp] of subs(P).entries())for(let i=0;i<sp.pts.length;i++){const a=sp.pts[i];if(Math.hypot(a.x-q.x,a.y-q.y)<tol&&sel.paths.has(pi)){
        if(!sel.paths.has(pi))setSel(pi,e.shiftKey);sel.pi=pi;sel.si=si;sel.ai=i;
        if(e.altKey){if(isCorner(a))smoothPoint(sp,i);else{a.ix=a.x;a.iy=a.y;a.ox=a.x;a.oy=a.y}raster(L);C().pushHistory('Convert point');rebuild();guide();return}
        drag={kind:'a',L,pi,si,ai:i,sx:q.x,sy:q.y,o:Object.assign({},a)};rebuild();guide();return}}}
      // paths
      const hit=hitPath(L,q,tol);
      if(hit){const {pi,h}=hit;
        if(h&&pi===sel.pi&&(e.ctrlKey||e.metaKey)){const sp=subs(L.vector.paths[pi])[h.si];const i=insertAt(sp,h.i,h.t);sel.si=h.si;sel.ai=i;raster(L);C().pushHistory('Add point');guide();return}
        if(e.shiftKey)setSel(pi,true);else if(!sel.paths.has(pi))setSel(pi,false);else{sel.pi=pi;sel.ai=-1}
        drag={kind:'move',L,sx:q.x,sy:q.y,o:selected(L).map(i=>[i,clone(L.vector.paths[i])]),dup:e.altKey};rebuild();guide();return}
      if(!e.shiftKey)clearSel();
      drag={kind:'marq',L,x0:q.x,y0:q.y,x1:q.x,y1:q.y,add:e.shiftKey};rebuild();guide();return;
    }
    if(s.mode==='scissors'){
      const L=vecLayer();if(!L)return toast('Select a vector layer');const q=local(L,p);const hit=hitPath(L,q,tol);
      if(!hit||!hit.h)return supHint('Click on a path’s outline to cut it there');snipAt(L,hit.pi,hit.h);return;
    }
    const L=ensureLayer();const q=local(L,p);
    if(s.mode==='line'){drag={kind:'free',L,pts:[[q.x,q.y]]};return}
    if(s.mode==='knife'){drag={kind:'knife',L,pts:[[q.x,q.y]]};return}
    if(s.mode==='shape'){if(drawing)finish();const P=newPath();P.fillOn=s.shape!=='line'&&!!s.fillOn;L.vector.paths.push(P);const pi=L.vector.paths.length-1;setSel(pi);drag={kind:'shape',L,pi,x0:q.x,y0:q.y};Object.assign(P,shapePts(s.shape,q.x,q.y,q.x,q.y,s));return}
    // pen
    if(drawing&&drawing.L!==L)finish();
    if(drawing){
      const P=L.vector.paths[drawing.pi];const f=P.pts[0];
      if(P.pts.length>=2&&Math.hypot(f.x-q.x,f.y-q.y)<tol){P.closed=true;drag={kind:'close',L};raster(L);return}
      P.pts.push(A(q.x,q.y));drag={kind:'new',L,pi:drawing.pi,ai:P.pts.length-1};raster(L);guide();return;
    }
    L.vector.paths.push(newPath());const pi=L.vector.paths.length-1;L.vector.paths[pi].pts.push(A(q.x,q.y));
    drawing={L,pi};setSel(pi);sel.ai=0;drag={kind:'new',L,pi,ai:0};raster(L);guide();rebuild();
  },
  move(p,e){
    if(!drag)return;const L=drag.L,q=local(L,p);
    if(drag.kind==='free'||drag.kind==='knife'){const l=drag.pts[drag.pts.length-1];if(Math.hypot(q.x-l[0],q.y-l[1])>1.2)drag.pts.push([q.x,q.y]);guide(drag.pts,drag.kind);return}
    if(drag.kind==='marq'){window.SupTools.carry(drag,q,'x0','y0');drag.x1=q.x;drag.y1=q.y;guide();return}
    if(drag.kind==='shape'){
      window.SupTools.carry(drag,q,'x0','y0');const s=st();let x1=q.x,y1=q.y,x0=drag.x0,y0=drag.y0;
      if(e.shiftKey){if(s.shape==='line'){const a=Math.atan2(y1-y0,x1-x0),r=Math.hypot(x1-x0,y1-y0),k=Math.round(a/(Math.PI/4))*(Math.PI/4);x1=x0+Math.cos(k)*r;y1=y0+Math.sin(k)*r}else{const m=Math.max(Math.abs(x1-x0),Math.abs(y1-y0));x1=x0+Math.sign(x1-x0||1)*m;y1=y0+Math.sign(y1-y0||1)*m}}
      if(e.altKey&&s.shape!=='line'){x0=drag.x0-(x1-drag.x0);y0=drag.y0-(y1-drag.y0)}
      Object.assign(L.vector.paths[drag.pi],shapePts(s.shape,x0,y0,x1,y1,s));drag.moved=true;
    }
    else if(drag.kind==='new'){const a=L.vector.paths[drag.pi].pts[drag.ai];a.ox=q.x;a.oy=q.y;a.ix=2*a.x-q.x;a.iy=2*a.y-q.y}
    else if(drag.kind==='a'){const a=subs(L.vector.paths[drag.pi])[drag.si].pts[drag.ai],o=drag.o,dx=q.x-drag.sx,dy=q.y-drag.sy;a.x=o.x+dx;a.y=o.y+dy;a.ix=o.ix+dx;a.iy=o.iy+dy;a.ox=o.ox+dx;a.oy=o.oy+dy}
    else if(drag.kind==='h'){const a=subs(L.vector.paths[drag.pi])[drag.si].pts[drag.ai],h=drag.h,o=h==='i'?'o':'i';a[h+'x']=q.x;a[h+'y']=q.y;if(!drag.alt&&!e.altKey){const len=Math.hypot(a[o+'x']-a.x,a[o+'y']-a.y),dx=a.x-q.x,dy=a.y-q.y,l=Math.hypot(dx,dy)||1;a[o+'x']=a.x+dx/l*len;a[o+'y']=a.y+dy/l*len}}
    else if(drag.kind==='move'){
      if(drag.dup&&!drag.duped){drag.duped=true;// Alt-drag: leave copies behind
        const add=drag.o.map(([i,P])=>clone(P));L.vector.paths.push(...add);const start=L.vector.paths.length-add.length;sel.paths=new Set(add.map((_,k)=>start+k));sel.pi=start+add.length-1;drag.o=add.map((P,k)=>[start+k,clone(P)])}
      let dx=q.x-drag.sx,dy=q.y-drag.sy;if(e.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}
      for(const [i,O] of drag.o){const P=L.vector.paths[i];const src=clone(O);mapPts(src,(x,y)=>[x+dx,y+dy]);Object.assign(P,{pts:src.pts,sub:src.sub})}}
    else if(drag.kind==='scale'){
      const B=drag.B,H=drag.H,ax=drag.alt||e.altKey?(B.x0+B.x1)/2:H.i===0?B.x1:H.i===2?B.x0:null,ay=drag.alt||e.altKey?(B.y0+B.y1)/2:H.j===0?B.y1:H.j===2?B.y0:null;
      let sx=1,sy=1;if(ax!=null&&H.i!==1)sx=(q.x-ax)/((H.x-ax)||1);if(ay!=null&&H.j!==1)sy=(q.y-ay)/((H.y-ay)||1);
      if(e.shiftKey&&H.i!==1&&H.j!==1){const m=Math.max(Math.abs(sx),Math.abs(sy));sx=Math.sign(sx||1)*m;sy=Math.sign(sy||1)*m}
      const fx=ax==null?0:ax,fy=ay==null?0:ay;
      for(const [i,O] of drag.o){const src=clone(O);mapPts(src,(x,y)=>[ax==null?x:fx+(x-fx)*sx,ay==null?y:fy+(y-fy)*sy]);const P=L.vector.paths[i];Object.assign(P,{pts:src.pts,sub:src.sub});if(O.width&&e.ctrlKey)P.width=O.width*Math.sqrt(Math.abs(sx*sy))}}
    else if(drag.kind==='rot'){
      let a=Math.atan2(q.y-drag.cy,q.x-drag.cx)-drag.a0;if(e.shiftKey)a=Math.round(a/(Math.PI/12))*(Math.PI/12);const c=Math.cos(a),s2=Math.sin(a);drag.ang=a;
      for(const [i,O] of drag.o){const src=clone(O);mapPts(src,(x,y)=>[drag.cx+(x-drag.cx)*c-(y-drag.cy)*s2,drag.cy+(x-drag.cx)*s2+(y-drag.cy)*c]);const P=L.vector.paths[i];Object.assign(P,{pts:src.pts,sub:src.sub})}}
    else return;
    drag.moved=true;
    if(!pend){pend=true;requestAnimationFrame(()=>{pend=false;raster(L);guide()})}
  },
  up(){
    const d=drag;drag=null;if(!d)return;const L=d.L;
    if(d.kind==='free'){
      const s=st();if(d.pts.length<2){guide();return}
      const simp=rdp(d.pts,Math.max(0.5,(+s.smooth||2))/scale());
      const P=newPath();P.pts=fit(simp);L.vector.paths.push(P);setSel(L.vector.paths.length-1);
      raster(L);C().pushHistory('Vector line');guide();rebuild();return;
    }
    if(d.kind==='knife'){if(d.pts.length>=2)knife(L,d.pts);guide();return}
    if(d.kind==='marq'){const x0=Math.min(d.x0,d.x1),x1=Math.max(d.x0,d.x1),y0=Math.min(d.y0,d.y1),y1=Math.max(d.y0,d.y1);
      if(x1-x0>2||y1-y0>2){L.vector.paths.forEach((P,i)=>{const b=bbox(P);if(b.x1>=x0&&b.x0<=x1&&b.y1>=y0&&b.y0<=y1){sel.paths.add(i);sel.pi=i}})}
      sel.ai=-1;guide();rebuild();return}
    if(d.kind==='shape'){const P=L.vector.paths[d.pi],b=bbox(P);if(!d.moved||(b.x1-b.x0<2&&b.y1-b.y0<2)){L.vector.paths.splice(d.pi,1);clearSel();raster(L);guide();return}raster(L);C().pushHistory('Shape');guide();rebuild();return}
    if(d.kind==='close'){raster(L);C().pushHistory('Close path');drawing=null;guide();rebuild();return}
    raster(L);
    if(d.kind==='new')C().pushHistory(L.vector.paths[d.pi]&&L.vector.paths[d.pi].pts.length===1?'Pen':'Pen point');
    else if(d.moved)C().pushHistory({move:d.dup?'Duplicate paths':'Move paths',scale:'Scale paths',rot:'Rotate paths'}[d.kind]||'Edit path');
    guide();
  },
  hover(p){if(drawing&&st().mode==='pen'){hoverPt=local(drawing.L,p);guide()}}
};
let pend=false,hoverPt=null;
window.SupToolExt=Object.assign(window.SupToolExt||{},{pen:tool});

/* ---------- scissors & knife ---------- */
function snipAt(L,pi,h){
  const P=L.vector.paths[pi],sp=subs(P)[h.si];
  const i=insertAt(sp,h.i,Math.max(0.001,Math.min(0.999,h.t)));
  const n=sp.pts.length;
  if(sp.closed){ // open the loop at the cut
    const rot=sp.pts.slice(i).concat(sp.pts.slice(0,i));const end=Object.assign({},rot[0]);rot[0].ix=rot[0].x;rot[0].iy=rot[0].y;end.ox=end.x;end.oy=end.y;rot.push(end);sp.pts=rot;sp.closed=false;
    if(h.si>0){P.sub.splice(h.si-1,1);const np=Object.assign(clone(P),{pts:sp.pts,closed:false,sub:undefined});L.vector.paths.splice(pi+1,0,np)}
  }else{ // split into two paths
    const a=sp.pts.slice(0,i+1),b=sp.pts.slice(i).map(x=>Object.assign({},x));a[a.length-1].ox=a[a.length-1].x;a[a.length-1].oy=a[a.length-1].y;b[0].ix=b[0].x;b[0].iy=b[0].y;
    sp.pts=a;const np=Object.assign(clone(P),{pts:b,closed:false,sub:undefined});L.vector.paths.splice(pi+1,0,np);
  }
  setSel(pi);raster(L);C().pushHistory('Scissors');guide();rebuild();supHint('Cut — drag the pieces apart with Edit');
}

/* ---------- paper.js booleans ---------- */
let paper=null;
async function ensurePaper(){
  if(paper)return paper;
  const m=await import('https://cdn.jsdelivr.net/npm/paper@0.12.17/+esm');const P=m.default||m;
  paper=new P.PaperScope();paper.setup(new paper.Size(10,10));return paper;
}
function toPaper(P){
  const mk=(sp)=>new paper.Path({segments:sp.pts.map(a=>new paper.Segment(new paper.Point(a.x,a.y),new paper.Point(a.ix-a.x,a.iy-a.y),new paper.Point(a.ox-a.x,a.oy-a.y))),closed:!!sp.closed,insert:false});
  const parts=subs(P).filter(sp=>sp.pts.length>1);
  if(parts.length===1){const p=mk(parts[0]);return p}
  return new paper.CompoundPath({children:parts.map(mk),insert:false,fillRule:ruleOf(P)});
}
function spFromPaper(path){return {closed:path.closed,pts:path.segments.map(s=>({x:s.point.x,y:s.point.y,ix:s.point.x+s.handleIn.x,iy:s.point.y+s.handleIn.y,ox:s.point.x+s.handleOut.x,oy:s.point.y+s.handleOut.y}))}}
function fromPaper(item,style){
  const kids=(item.className==='CompoundPath'?item.children:[item]).filter(c=>c.segments&&c.segments.length>1);
  if(!kids.length)return null;
  const sps=kids.map(spFromPaper),out=clone(style);out.pts=sps[0].pts;out.closed=sps[0].closed;out.sub=sps.length>1?sps.slice(1):undefined;if(!out.sub)delete out.sub;return out;
}
// a compound result → separate shapes (holes stay with the shape around them)
function splitPieces(item,style){
  const kids=(item.className==='CompoundPath'?item.children.slice():[item]).filter(c=>c.segments&&c.segments.length>1&&Math.abs(c.area||0)>0.5);
  const info=kids.map(c=>({c,a:Math.abs(c.area),pt:c.interiorPoint||c.firstSegment.point,owner:null,depth:0}));
  for(const k of info){for(const o of info){if(o===k||o.a<=k.a)continue;if(o.c.contains(k.pt)){k.depth++;if(!k.owner||o.a<k.owner.a)k.owner=o}}}
  const outers=info.filter(k=>k.depth%2===0),res=[];
  for(const o of outers){const holes=info.filter(k=>k.depth%2===1&&k.owner===o);const sp=[spFromPaper(o.c)].concat(holes.map(h=>spFromPaper(h.c)));const P=clone(style);P.pts=sp[0].pts;P.closed=true;if(sp.length>1)P.sub=sp.slice(1);else delete P.sub;res.push(P)}
  return res;
}
const styleOf=(P)=>{const s=clone(P);delete s.pts;delete s.sub;delete s.closed;return s};
async function boolean(op){
  const L=vecLayer();const ids=selected(L);
  if(!L||ids.length<2)return toast('Select two or more shapes first (Edit mode: Shift-click, or drag a box)');
  try{await ensurePaper()}catch(e){return toast('Booleans need an internet connection the first time (paper.js)')}
  const paths=ids.map(i=>L.vector.paths[i]),items=paths.map(toPaper),base=styleOf(paths[0]);base.fillOn=true;
  let result=[];
  try{
    if(op==='divide'){
      let pieces=[{it:items[0],st:styleOf(paths[0])}];
      for(let k=1;k<items.length;k++){const q=items[k],next=[];let cover=null;
        for(const pc of pieces){const a=pc.it.intersect(q,{insert:false}),b=pc.it.subtract(q,{insert:false});if(!a.isEmpty())next.push({it:a,st:styleOf(paths[k])});if(!b.isEmpty())next.push({it:b,st:pc.st});cover=cover?cover.unite(pc.it,{insert:false}):pc.it}
        const rest=cover?q.subtract(cover,{insert:false}):q;if(!rest.isEmpty())next.push({it:rest,st:styleOf(paths[k])});pieces=next}
      for(const pc of pieces){const st2=pc.st;st2.fillOn=true;result.push(...splitPieces(pc.it,st2))}
    }else{
      let acc=items[0];
      for(let k=1;k<items.length;k++){acc=op==='unite'?acc.unite(items[k],{insert:false}):op==='subtract'?acc.subtract(items[k],{insert:false}):op==='intersect'?acc.intersect(items[k],{insert:false}):acc.exclude(items[k],{insert:false})}
      if(acc.isEmpty())return toast('Nothing is left — the shapes don’t overlap that way');
      const P=fromPaper(acc,base);if(P)result=[P];
    }
  }catch(e){console.warn(e);return toast('That operation failed on these shapes')}
  if(!result.length)return toast('Nothing is left');
  const at=ids[0];for(const i of ids.slice().reverse())L.vector.paths.splice(i,1);L.vector.paths.splice(at,0,...result);
  sel.paths=new Set(result.map((_,k)=>at+k));sel.pi=at;sel.ai=-1;
  raster(L);C().pushHistory({unite:'Unite',subtract:'Minus front',intersect:'Intersect',exclude:'Exclude',divide:'Divide'}[op]);guide();rebuild();
  toast({unite:'Merged into one shape',subtract:'Cut out',intersect:'Kept the overlap',exclude:'Removed the overlap',divide:'Divided into '+result.length+' pieces'}[op]);
}
async function knife(L,pts){
  try{await ensurePaper()}catch(e){return toast('The knife needs an internet connection the first time (paper.js)')}
  // the cut: a very thin shape along the stroke
  const w=0.6,left=[],right=[];
  for(let i=0;i<pts.length;i++){const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1,nx=-dy/l*w,ny=dx/l*w;left.push([pts[i][0]+nx,pts[i][1]+ny]);right.push([pts[i][0]-nx,pts[i][1]-ny])}
  const blade=new paper.Path({segments:left.concat(right.reverse()),closed:true,insert:false});
  const line=new paper.Path({segments:pts,insert:false});
  const targets=sel.paths.size?selected(L):L.vector.paths.map((_,i)=>i);
  let cut=0;const out=[];
  L.vector.paths.forEach((P,i)=>{
    if(!targets.includes(i)){out.push(P);return}
    const it=toPaper(P);
    if(anyClosed(P)&&P.fillOn!==false){const r=it.subtract(blade,{insert:false});const pieces=splitPieces(r,styleOf(P));if(pieces.length>1){cut++;out.push(...pieces);return}}
    else if(!anyClosed(P)&&it.className==='Path'){const xs=it.getIntersections(line);if(xs.length){const offs=xs.map(x=>x.offset).sort((a,b)=>b-a);let cur=it;const parts=[];for(const o of offs){const rest=cur.splitAt(o);if(rest)parts.unshift(rest)}parts.unshift(cur);
      if(parts.length>1){cut++;for(const pp of parts){const sp=spFromPaper(pp);const NP=Object.assign(styleOf(P),{pts:sp.pts,closed:false});out.push(NP)}return}}}
    out.push(P);
  });
  if(!cut){supHint('Drag the knife right across a shape to slice it');return}
  L.vector.paths=out;clearSel();raster(L);C().pushHistory('Knife');rebuild();toast('Sliced '+cut+' shape'+(cut>1?'s':'')+' — use Edit to pull the pieces apart');
}

/* ---------- arrange, align, path ops, clipboard ---------- */
function needSel(n){const L=vecLayer();const ids=selected(L);if(!L||ids.length<(n||1)){toast(n>1?'Select '+n+' or more shapes (Edit mode, Shift-click)':'Select a shape first (Pen › Edit)');return null}return {L,ids}}
function arrange(how){
  const r=needSel();if(!r)return;const {L,ids}=r,arr=L.vector.paths,picked=ids.map(i=>arr[i]);
  if(how==='front'||how==='back'){const rest=arr.filter((_,i)=>!ids.includes(i));L.vector.paths=how==='front'?rest.concat(picked):picked.concat(rest)}
  else{const a=arr.slice(),list=how==='forward'?ids.slice().reverse():ids;for(const i of list){const j=how==='forward'?i+1:i-1;if(j<0||j>=a.length||ids.includes(j))continue;[a[i],a[j]]=[a[j],a[i]]}L.vector.paths=a}
  sel.paths=new Set(picked.map(P=>L.vector.paths.indexOf(P)));sel.pi=L.vector.paths.indexOf(picked[picked.length-1]);
  raster(L);C().pushHistory('Arrange');guide();
}
function align(how){
  const r=needSel();if(!r)return;const {L,ids}=r,boxes=ids.map(i=>bbox(L.vector.paths[i]));
  const T=ids.length>1?unionBox(boxes):{x0:-(+L.x||0),y0:-(+L.y||0),x1:S().docW-(+L.x||0),y1:S().docH-(+L.y||0)};
  if(how==='dh'||how==='dv'){if(ids.length<3)return toast('Distribute needs three or more shapes');const k=how==='dh'?'x':'y',ord=ids.map((id,n)=>({id,b:boxes[n],c:(boxes[n][k+'0']+boxes[n][k+'1'])/2})).sort((a,b)=>a.c-b.c),first=ord[0].c,last=ord[ord.length-1].c;
    ord.forEach((o,n)=>{const want=first+(last-first)*n/(ord.length-1),d=want-o.c;mapPts(L.vector.paths[o.id],(x,y)=>k==='x'?[x+d,y]:[x,y+d])})}
  else ids.forEach((id,n)=>{const b=boxes[n];let dx=0,dy=0;
    if(how==='l')dx=T.x0-b.x0;if(how==='r')dx=T.x1-b.x1;if(how==='ch')dx=(T.x0+T.x1)/2-(b.x0+b.x1)/2;if(how==='t')dy=T.y0-b.y0;if(how==='b')dy=T.y1-b.y1;if(how==='cv')dy=(T.y0+T.y1)/2-(b.y0+b.y1)/2;
    mapPts(L.vector.paths[id],(x,y)=>[x+dx,y+dy])});
  raster(L);C().pushHistory('Align');guide();
}
function pathOp(how){
  const r=needSel();if(!r)return;const {L,ids}=r;
  if(how==='join'){const ps=ids.map(i=>L.vector.paths[i]).filter(P=>!P.closed&&!P.sub);if(ps.length<2){const P=L.vector.paths[ids[0]];if(ps.length===1&&!P.closed){P.closed=true;raster(L);C().pushHistory('Close path');return}return toast('Select two open paths to join')}
    const [a,b]=ps,ea=a.pts[a.pts.length-1],sa=a.pts[0],eb=b.pts[b.pts.length-1],sb=b.pts[0],d=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
    const opts=[[d(ea,sb),()=>a.pts.concat(b.pts)],[d(ea,eb),()=>a.pts.concat(rev(b.pts))],[d(sa,eb),()=>b.pts.concat(a.pts)],[d(sa,sb),()=>rev(a.pts).concat(b.pts)]].sort((x,y)=>x[0]-y[0]);
    a.pts=opts[0][1]();L.vector.paths.splice(L.vector.paths.indexOf(b),1);clearSel();setSel(L.vector.paths.indexOf(a));raster(L);C().pushHistory('Join paths');guide();return}
  for(const i of ids){const P=L.vector.paths[i];
    if(how==='reverse')for(const sp of subs(P))sp.pts=rev(sp.pts);
    if(how==='close')for(const sp of subs(P))sp.closed=!sp.closed;
  }
  raster(L);C().pushHistory({reverse:'Reverse path',close:'Open / close path'}[how]);guide();
}
function rev(pts){return pts.slice().reverse().map(a=>({x:a.x,y:a.y,ix:a.ox,iy:a.oy,ox:a.ix,oy:a.iy}))}
async function paperOp(how){
  const r=needSel();if(!r)return;try{await ensurePaper()}catch(e){return toast('Needs an internet connection the first time (paper.js)')}
  const {L,ids}=r;
  for(const i of ids){const P=L.vector.paths[i],it=toPaper(P);const kids=it.className==='CompoundPath'?it.children:[it];
    for(const k of kids){if(how==='simplify')k.simplify(2.5);else if(how==='smooth')k.smooth({type:'continuous'});else if(how==='flatten')k.flatten(1.5)}
    const N=fromPaper(it,styleOf(P));if(N)L.vector.paths[i]=N}
  raster(L);C().pushHistory({simplify:'Simplify path',smooth:'Smooth path',flatten:'Flatten curves'}[how]);guide();
}
const CLIP='supVecClip';
function copy(cut){
  const r=needSel();if(!r)return false;const {L,ids}=r,ox=+L.x||0,oy=+L.y||0;
  const data=ids.map(i=>{const P=clone(L.vector.paths[i]);mapPts(P,(x,y)=>[x+ox,y+oy]);return P});
  try{localStorage.setItem(CLIP,JSON.stringify(data))}catch(e){}window.__supVecClip=data;
  if(cut){for(const i of ids.slice().reverse())L.vector.paths.splice(i,1);clearSel();raster(L);C().pushHistory('Cut paths');guide()}
  toast((cut?'Cut ':'Copied ')+data.length+' shape'+(data.length>1?'s':''));return true;
}
function paste(inPlace){
  let data=window.__supVecClip;try{const s=localStorage.getItem(CLIP);if(s)data=JSON.parse(s)}catch(e){}
  if(!data||!data.length){toast('Nothing to paste — copy some vector shapes first');return false}
  const L=ensureLayer();settle(L);const ox=+L.x||0,oy=+L.y||0,off=inPlace?0:12;
  const add=data.map(P=>{const Q=clone(P);mapPts(Q,(x,y)=>[x-ox+off,y-oy+off]);return Q});
  L.vector.paths.push(...add);const start=L.vector.paths.length-add.length;sel.paths=new Set(add.map((_,k)=>start+k));sel.pi=L.vector.paths.length-1;sel.ai=-1;
  if(st().mode!=='edit'){st().mode='edit'}
  raster(L);C().pushHistory('Paste paths');guide();rebuild();return true;
}
function duplicate(){if(copy(false))paste(false)}
function selectAll(){const L=vecLayer();if(!L)return false;sel.paths=new Set(L.vector.paths.map((_,i)=>i));sel.pi=L.vector.paths.length-1;sel.ai=-1;if(st().mode!=='edit'){st().mode='edit';rebuild()}guide();return true}
function delSel(){
  const L=vecLayer();if(!L)return false;const P=L.vector.paths[sel.pi];
  if(P&&sel.ai>=0){const sp=subs(P)[sel.si];if(sp&&sp.pts.length>2){sp.pts.splice(sel.ai,1);sel.ai=-1;raster(L);C().pushHistory('Delete point');guide();return true}}
  const ids=selected(L);if(!ids.length)return false;for(const i of ids.slice().reverse())L.vector.paths.splice(i,1);clearSel();drawing=null;raster(L);C().pushHistory('Delete shapes');guide();rebuild();return true;
}
function nudge(dx,dy){const L=vecLayer();const ids=selected(L);if(!ids.length)return false;for(const i of ids)mapPts(L.vector.paths[i],(x,y)=>[x+dx,y+dy]);raster(L);clearTimeout(nudge.t);nudge.t=setTimeout(()=>C().pushHistory('Nudge paths'),400);guide();return true}

/* ---------- overlay ---------- */
let svg=null;
function dOf(sp){const p=sp.pts;if(!p.length)return '';let d=`M${p[0].x} ${p[0].y}`;for(let i=1;i<p.length;i++)d+=`C${p[i-1].ox} ${p[i-1].oy} ${p[i].ix} ${p[i].iy} ${p[i].x} ${p[i].y}`;if(sp.closed&&p.length>2)d+=`C${p[p.length-1].ox} ${p[p.length-1].oy} ${p[0].ix} ${p[0].iy} ${p[0].x} ${p[0].y}Z`;return d}
function guide(free,kind){
  const stage=document.getElementById('stageEl');if(!stage)return;
  if(S().tool!=='pen'){if(svg){svg.remove();svg=null}if(drawing)finish();return}
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','vecGuide');stage.appendChild(svg)}
  const W=S().docW,H=S().docH,k=1/scale();svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('preserveAspectRatio','none');
  let h='';const L=vecLayer(),m=st().mode;
  if(free&&free.length>1)h+=`<polyline class="${kind==='knife'?'knife':'free'}" points="${free.map(p=>p.join(',')).join(' ')}" transform="translate(${+drag.L.x||0} ${+drag.L.y||0})" style="stroke-width:${kind==='knife'?1.5*k:(+st().width||4)}"/>`;
  if(L){
    const ox=+L.x||0,oy=+L.y||0;h+=`<g transform="translate(${ox} ${oy})">`;
    L.vector.paths.forEach((P,pi)=>{
      const on=sel.paths.has(pi)||(drawing&&drawing.pi===pi),act=pi===sel.pi;
      h+=`<path class="${on?'on':'off'}" d="${subs(P).map(dOf).join('')}"/>`;
      if((on&&m!=='line')||m==='edit'&&false){
        subs(P).forEach((sp,si)=>sp.pts.forEach((a,i)=>{
          if(act&&!isCorner(a)&&(m==='edit'||m==='pen')){h+=`<line class="hl" x1="${a.ix}" y1="${a.iy}" x2="${a.ox}" y2="${a.oy}"/><circle class="hd" cx="${a.ix}" cy="${a.iy}" r="${3.5*k}"/><circle class="hd" cx="${a.ox}" cy="${a.oy}" r="${3.5*k}"/>`}
          const s=4.5*k;h+=`<rect class="an${act&&si===sel.si&&i===sel.ai?' sel':''}${!act?' dim':''}${drawing&&drawing.pi===pi&&i===0&&sp.pts.length>1?' first':''}" x="${a.x-s}" y="${a.y-s}" width="${s*2}" height="${s*2}"/>`;
        }));
      }
    });
    if(m==='edit'&&sel.ai<0){const B=selBox(L);if(B&&(B.x1-B.x0>2||B.y1-B.y0>2)){h+=`<rect class="tbox" x="${B.x0}" y="${B.y0}" width="${B.x1-B.x0}" height="${B.y1-B.y0}"/>`;for(const Hh of boxHandles(B)){const s=4*k;h+=`<rect class="th" x="${Hh.x-s}" y="${Hh.y-s}" width="${s*2}" height="${s*2}"/>`}}}
    if(drag&&drag.kind==='marq')h+=`<rect class="marq" x="${Math.min(drag.x0,drag.x1)}" y="${Math.min(drag.y0,drag.y1)}" width="${Math.abs(drag.x1-drag.x0)}" height="${Math.abs(drag.y1-drag.y0)}"/>`;
    if(drawing&&hoverPt){const P=L.vector.paths[drawing.pi];const a=P&&P.pts[P.pts.length-1];if(a)h+=`<path class="rubber" d="M${a.x} ${a.y}C${a.ox} ${a.oy} ${hoverPt.x} ${hoverPt.y} ${hoverPt.x} ${hoverPt.y}"/>`}
    h+='</g>';
  }
  svg.innerHTML=h;
}
setInterval(()=>{try{if(S().tool!=='pen'){if(svg||drawing)guide()}}catch(e){}},250);

/* ---------- keys ---------- */
window.addEventListener('keydown',(e)=>{
  if(S().tool!=='pen')return;const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;
  const ctrl=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();let used=false;
  if(e.key==='Enter'||e.key==='Escape'){if(drawing){finish();C().pushHistory('Path');rebuild();used=true}else if(e.key==='Escape'&&sel.paths.size){clearSel();guide();rebuild();used=true}}
  else if((e.key==='Delete'||e.key==='Backspace')&&!ctrl)used=delSel();
  else if(ctrl&&k==='c'&&!e.shiftKey)used=selected().length?copy(false):false;
  else if(ctrl&&k==='x')used=selected().length?copy(true):false;
  else if(ctrl&&k==='v')used=(window.__supVecClip||localStorage.getItem(CLIP))?paste(e.shiftKey):false;
  else if(ctrl&&k==='d')used=selected().length?(duplicate(),true):false;
  else if(ctrl&&k==='a'&&vecLayer())used=selectAll();
  else if(ctrl&&k===']'){if(selected().length){arrange(e.shiftKey?'front':'forward');used=true}}
  else if(ctrl&&k==='['){if(selected().length){arrange(e.shiftKey?'back':'backward');used=true}}
  else if(!ctrl&&e.key.startsWith('Arrow')&&selected().length){const d=e.shiftKey?10:1;used=nudge(e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0,e.key==='ArrowUp'?-d:e.key==='ArrowDown'?d:0)}
  if(used){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation()}
},true);

/* ---------- options bar ---------- */
function rebuild(){try{window.SupUI.buildOptions()}catch(e){}}
function selPaths(){const L=vecLayer();return L?selected(L).map(i=>L.vector.paths[i]):[]}
function applyStyle(k,v){const s=st();s[k]=v;const ps=selPaths();if(ps.length){for(const P of ps){if(k==='grad')P.grad=Object.assign({},v);else P[k]=v}raster(vecLayer());C().pushHistory('Path style')}}
const hex=(c)=>/^#[0-9a-f]{6}$/i.test(c||'')?c:'#000000';
const MODES=[['pen','Pen','pen-tool','Click for corners, drag for curves, click the first point to close, Enter to finish'],['line','Line','spline','Draw freehand — turned into smooth, editable curves'],['shape','Shape','shapes','Drag to draw a rectangle, ellipse, polygon, star or line · Shift keeps it even · Alt draws from the centre'],['knife','Knife','slice','Drag across shapes to slice them into pieces'],['scissors','Scissors','scissors','Click a path’s outline to cut it open there'],['edit','Edit','move','Select (Shift adds, drag a box), move, scale & rotate with the box, drag points and handles · Alt-drag copies · Alt-click: curve/corner · Ctrl-click: add point']];
const SHAPES=[['rect','Rectangle'],['round','Rounded rectangle'],['ellipse','Ellipse'],['polygon','Polygon'],['star','Star'],['line','Straight line']];
const opt={
  tools:['pen'],
  html(t){
    if(t!=='pen')return '';
    setTimeout(()=>guide(),0);
    const s=st(),ps=selPaths(),P=ps[ps.length-1],m=s.mode;
    const stroke=P?P.stroke:(s.stroke||fore()),fill=P?P.fill:(s.fill||back()),w=P?P.width:s.width,fo=P?P.fillOn:s.fillOn,ft=P?(P.fillType||'solid'):(s.fillType||'solid'),gr=P&&P.grad?P.grad:s.grad,dash=P?(P.dash||''):(s.dash||''),al=P&&P.alpha!=null?P.alpha:(s.alpha==null?1:s.alpha);
    return `<div class="segBtns" role="group" aria-label="Pen mode">${MODES.map(([v,l,i,tip])=>`<button class="iconBtn${m===v?' on':''}" data-vmode="${v}" title="${tip}">${ico(i)}<span>${l}</span></button>`).join('')}</div>
      ${m==='shape'?`<select id="vShape" title="Shape">${SHAPES.map(([v,l])=>`<option value="${v}" ${s.shape===v?'selected':''}>${l}</option>`).join('')}</select>${s.shape==='polygon'?`<label>Sides <input type="number" id="vSides" min="3" max="40" value="${s.sides}" style="width:46px"></label>`:''}${s.shape==='star'?`<label>Points <input type="number" id="vPts" min="3" max="40" value="${s.points}" style="width:46px"></label><label title="Inner radius">Inner <input type="number" id="vInner" min="0.05" max="0.95" step="0.05" value="${s.inner}" style="width:52px"></label>`:''}${s.shape==='round'?`<label>Radius <input type="number" id="vRad" min="0" max="500" value="${s.radius}" style="width:52px"></label>`:''}`:''}
      <label title="Line colour">Stroke <input type="color" id="vStroke" value="${hex(stroke)}"></label>
      <label title="Line width (0 = no line)">Width <input type="number" id="vW" min="0" max="400" step="0.5" value="${w}" style="width:52px"></label>
      <select id="vDash" title="Line style">${[['','Solid'],['dash','Dashed'],['dot','Dotted'],['long','Long dash'],['dashdot','Dash-dot']].map(([v,l])=>`<option value="${v}" ${dash===v?'selected':''}>${l}</option>`).join('')}</select>
      <label title="Fill closed shapes"><input type="checkbox" id="vFillOn" ${fo?'checked':''}> Fill</label>
      <select id="vFT" title="Fill type"><option value="solid" ${ft==='solid'?'selected':''}>Colour</option><option value="grad" ${ft==='grad'?'selected':''}>Gradient</option></select>
      ${ft==='grad'?`<input type="color" id="vGA" value="${hex(gr.a)}" title="Gradient start"><input type="color" id="vGB" value="${hex(gr.b)}" title="Gradient end"><input type="number" id="vGAng" value="${gr.angle}" min="-360" max="360" step="15" style="width:52px" title="Gradient angle">`:`<input type="color" id="vFill" value="${hex(fill)}" title="Fill colour">`}
      <label title="Opacity">Op <input type="number" id="vAl" min="0" max="100" step="5" value="${Math.round(al*100)}" style="width:58px"></label>
      ${m==='line'?`<label title="Higher = fewer points, smoother curve">Smooth <input type="number" id="vSm" min="0.5" max="20" step="0.5" value="${s.smooth||2}" style="width:48px"></label>`:''}
      ${ps.length>=2?`<span class="vBool">${[['unite','combine','Unite'],['subtract','square-minus','Minus front'],['intersect','blend','Intersect'],['exclude','square-dashed','Exclude'],['divide','split','Divide']].map(([op,i,l])=>`<button class="iconBtn" data-vbool="${op}" title="${l}">${ico(i)||''}<span>${l}</span></button>`).join('')}</span>`:''}
      ${vecLayer()?`<button class="iconBtn" id="vSvg" title="Download this layer as an SVG file">${ico('download')}<span>SVG</span></button><button class="iconBtn" id="vRaster" title="Turn this vector layer into ordinary pixels">${ico('file-image')}<span>Rasterize</span></button>`:''}`;
  },
  wire(el,t){
    if(t!=='pen')return;
    el.querySelectorAll('[data-vmode]').forEach(b=>b.onclick=()=>{if(drawing)finish();const s=st();s.mode=b.dataset.vmode;if(s.mode==='shape'&&!s._shapeInit){s._shapeInit=1;s.fillOn=true}rebuild();guide()});
    const q=(s)=>el.querySelector(s),on=(id,ev,fn)=>{const x=q(id);if(x)x[ev]=fn};
    on('#vShape','onchange',(e)=>{st().shape=e.target.value;rebuild()});on('#vSides','onchange',(e)=>{st().sides=Math.max(3,Math.min(40,+e.target.value||6))});on('#vPts','onchange',(e)=>{st().points=Math.max(3,Math.min(40,+e.target.value||5))});on('#vInner','onchange',(e)=>{st().inner=Math.max(0.05,Math.min(0.95,+e.target.value||0.45))});on('#vRad','onchange',(e)=>{st().radius=Math.max(0,+e.target.value||0)});
    on('#vStroke','onchange',(e)=>applyStyle('stroke',e.target.value));
    on('#vW','onchange',(e)=>applyStyle('width',Math.max(0,Math.min(400,+e.target.value||0))));
    on('#vDash','onchange',(e)=>applyStyle('dash',e.target.value));
    on('#vFillOn','onchange',(e)=>applyStyle('fillOn',e.target.checked));
    on('#vFT','onchange',(e)=>{applyStyle('fillType',e.target.value);if(e.target.value==='grad')applyStyle('fillOn',true);rebuild()});
    on('#vFill','onchange',(e)=>applyStyle('fill',e.target.value));
    const g=()=>({a:q('#vGA').value,b:q('#vGB').value,angle:+q('#vGAng').value||0});on('#vGA','onchange',()=>applyStyle('grad',g()));on('#vGB','onchange',()=>applyStyle('grad',g()));on('#vGAng','onchange',()=>applyStyle('grad',g()));
    on('#vAl','onchange',(e)=>applyStyle('alpha',Math.max(0,Math.min(100,+e.target.value))/100));
    on('#vSm','onchange',(e)=>{st().smooth=Math.max(0.5,Math.min(20,+e.target.value||2))});
    el.querySelectorAll('[data-vbool]').forEach(b=>b.onclick=()=>boolean(b.dataset.vbool));
    on('#vSvg','onclick',()=>exportSVG());
    on('#vRaster','onclick',()=>{const L=vecLayer();if(L){L.vector=null;C().pushHistory('Rasterize vector');toast('Vector layer is now pixels');rebuild();guide()}});
  }
};
window.SupOptExt=(window.SupOptExt||[]).concat([opt]);

/* ---------- SVG ---------- */
function toSVG(L){
  const W=S().docW,H=S().docH,defs=[];
  const ps=L.vector.paths.map((P,n)=>{const d=subs(P).map(sp=>{const p=sp.pts;if(!p.length)return '';let s=`M${p[0].x.toFixed(2)} ${p[0].y.toFixed(2)}`;for(let i=1;i<p.length;i++)s+=`C${[p[i-1].ox,p[i-1].oy,p[i].ix,p[i].iy,p[i].x,p[i].y].map(v=>v.toFixed(2)).join(' ')}`;if(sp.closed&&p.length>2){const a=p[p.length-1],b=p[0];s+=`C${[a.ox,a.oy,b.ix,b.iy,b.x,b.y].map(v=>v.toFixed(2)).join(' ')}Z`}return s}).join('');
    let fill='none';if(P.fillOn&&anyClosed(P)){if(P.fillType==='grad'&&P.grad){const id='g'+n,a=(+P.grad.angle||0)*Math.PI/180;defs.push(`<linearGradient id="${id}" x1="${(0.5-Math.cos(a)/2).toFixed(3)}" y1="${(0.5-Math.sin(a)/2).toFixed(3)}" x2="${(0.5+Math.cos(a)/2).toFixed(3)}" y2="${(0.5+Math.sin(a)/2).toFixed(3)}"><stop offset="0" stop-color="${P.grad.a}"/><stop offset="1" stop-color="${P.grad.b}"/></linearGradient>`);fill=`url(#${id})`}else fill=P.fill}
    const da=dashArr(P);
    return `<path d="${d}" fill="${fill}"${ruleOf(P)==='evenodd'?' fill-rule="evenodd"':''} stroke="${P.width>0?P.stroke:'none'}" stroke-width="${P.width}" stroke-linecap="${P.cap||'round'}" stroke-linejoin="${P.join||'round'}"${da.length?` stroke-dasharray="${da.join(' ')}"`:''}${P.alpha!=null&&+P.alpha<1?` opacity="${P.alpha}"`:''}/>`}).join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n${defs.length?`  <defs>${defs.join('')}</defs>\n`:''}  <g transform="translate(${+L.x||0} ${+L.y||0})">\n  ${ps}\n  </g>\n</svg>\n`;
}
function exportSVG(){
  const L=vecLayer();if(!L){toast('Select a vector layer');return}
  const url=URL.createObjectURL(new Blob([toSVG(L)],{type:'image/svg+xml'}));
  const a=document.createElement('a');a.href=url;a.download=(L.name||'vector').replace(/[^\w\- ]+/g,'')+'.svg';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),4000);
}
function bakeIfVector(){return false} // painting turns the layer into pixels when the stroke is finished (one undo step brings the shapes back)

/* ---------- Vector menu ---------- */
function useEdit(fn){return ()=>{if(S().tool!=='pen'){try{window.SupUI.setTool('pen')}catch(e){}}fn()}}
function bootMenu(){
  try{
    const M=window.SupUI.MENUS;if(M.some(m=>m.label==='Vector'))return;
    const at=M.findIndex(m=>m.label==='3D');
    M.splice(at<0?M.length-1:at,0,{label:'Vector',items:[
      {label:'Pen tool',key:'P',fn:()=>{window.SupUI.setTool('pen');st().mode='pen';rebuild()}},
      {label:'Shape tool',fn:()=>{window.SupUI.setTool('pen');const s=st();s.mode='shape';if(!s._shapeInit){s._shapeInit=1;s.fillOn=true}rebuild()}},
      {label:'Knife',fn:()=>{window.SupUI.setTool('pen');st().mode='knife';rebuild()}},
      {label:'Scissors',fn:()=>{window.SupUI.setTool('pen');st().mode='scissors';rebuild()}},
      {label:'—'},
      {label:'Unite',fn:useEdit(()=>boolean('unite'))},{label:'Minus front',fn:useEdit(()=>boolean('subtract'))},{label:'Intersect',fn:useEdit(()=>boolean('intersect'))},{label:'Exclude',fn:useEdit(()=>boolean('exclude'))},{label:'Divide',fn:useEdit(()=>boolean('divide'))},
      {label:'—'},
      {label:'Align',sub:[{label:'Left',fn:()=>align('l')},{label:'Centre',fn:()=>align('ch')},{label:'Right',fn:()=>align('r')},{label:'Top',fn:()=>align('t')},{label:'Middle',fn:()=>align('cv')},{label:'Bottom',fn:()=>align('b')},{label:'—'},{label:'Distribute horizontally',fn:()=>align('dh')},{label:'Distribute vertically',fn:()=>align('dv')}]},
      {label:'Arrange',sub:[{label:'Bring to front',fn:()=>arrange('front')},{label:'Bring forward',fn:()=>arrange('forward')},{label:'Send backward',fn:()=>arrange('backward')},{label:'Send to back',fn:()=>arrange('back')}]},
      {label:'Path',sub:[{label:'Join / close',fn:()=>pathOp('join')},{label:'Open / close',fn:()=>pathOp('close')},{label:'Reverse direction',fn:()=>pathOp('reverse')},{label:'Simplify',fn:()=>paperOp('simplify')},{label:'Smooth',fn:()=>paperOp('smooth')},{label:'Flatten curves',fn:()=>paperOp('flatten')}]},
      {label:'—'},
      {label:'Cut shapes',fn:useEdit(()=>copy(true))},{label:'Copy shapes',fn:useEdit(()=>copy(false))},{label:'Paste shapes',fn:useEdit(()=>paste(false))},{label:'Paste in place',fn:useEdit(()=>paste(true))},{label:'Duplicate shapes',fn:useEdit(duplicate)},{label:'Select all shapes',fn:useEdit(selectAll)},
      {label:'—'},
      {label:'Export layer as SVG',fn:exportSVG},
    ]});
    window.SupUI.buildMenus&&window.SupUI.buildMenus();
  }catch(e){console.warn(e)}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(bootMenu,20));else setTimeout(bootMenu,20);

const css=document.createElement('style');
css.textContent=`.vecGuide{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;overflow:visible}
.vecGuide path.on{fill:none;stroke:#29b6ff;stroke-width:1.2;vector-effect:non-scaling-stroke}
.vecGuide path.off{fill:none;stroke:rgba(41,182,255,.3);stroke-width:1;vector-effect:non-scaling-stroke}
.vecGuide path.rubber{fill:none;stroke:#29b6ff;stroke-width:1;stroke-dasharray:4 3;vector-effect:non-scaling-stroke}
.vecGuide polyline.free{fill:none;stroke:rgba(41,182,255,.8);stroke-linecap:round;stroke-linejoin:round}
.vecGuide polyline.knife{fill:none;stroke:#ff3b5c;stroke-dasharray:6 4;vector-effect:non-scaling-stroke}
.vecGuide .an{fill:#fff;stroke:#29b6ff;stroke-width:1;vector-effect:non-scaling-stroke}
.vecGuide .an.sel{fill:#29b6ff}.vecGuide .an.dim{opacity:.5}.vecGuide .an.first{fill:#ffd600}
.vecGuide .hl{stroke:#29b6ff;stroke-width:1;vector-effect:non-scaling-stroke}
.vecGuide .hd{fill:#29b6ff;stroke:#fff;stroke-width:1;vector-effect:non-scaling-stroke}
.vecGuide .tbox{fill:none;stroke:#29b6ff;stroke-width:1;stroke-dasharray:3 3;vector-effect:non-scaling-stroke}
.vecGuide .th{fill:#fff;stroke:#29b6ff;stroke-width:1;vector-effect:non-scaling-stroke}
.vecGuide .marq{fill:rgba(41,182,255,.08);stroke:#29b6ff;stroke-width:1;stroke-dasharray:4 3;vector-effect:non-scaling-stroke}
#toolOptionsEl .vBool{display:inline-flex;gap:2px}`;
document.head.appendChild(css);

window.SupVector={recolor,outlineOf,setOutline,settle,mapLayer,addShape,combine,raster,toSVG,exportSVG,bakeIfVector,finish,state:st,newVecLayer,fit,rdp,
  boolean,knife,snipAt,align,arrange,pathOp,paperOp,copy,paste,duplicate,selectAll,delSel,shapePts,bbox,
  select:(ids)=>{sel.paths=new Set(ids);sel.pi=ids.length?ids[ids.length-1]:-1;sel.ai=-1;guide();rebuild()},selection:()=>[...sel.paths]};
})();
