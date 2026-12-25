/* Supreme rigging — bone rigs (with IK) and puppet warp.
   Classic script. Plugs into the tool engine via window.SupToolExt and into
   the options bar via window.SupOptExt.

   Bone rig  (S.rig)
     bones: [{id,name,parent,hx,hy,len,ang}]   rest pose, document pixels / radians
     binds: {layerId:{bone, vx, vy, r0}}       layer centre in the bone's frame + rest angle
     pose:  {d:{boneId:radians}, tx, ty}        rotation deltas + whole-rig offset
   Bound layers follow their bone (x, y, rot), which the timeline records per frame.
   Frames also keep the pose itself so tweens move along arcs instead of straight lines.

   Puppet warp (L.puppet)
     {src: canvas, pins:[{rx,ry,x,y}], out: canvas}   layer-local pixels
   The picture is cut into a triangle mesh and bent with rigid moving-least-squares,
   so the pins act like pushpins in rubber. Pins are recorded per frame too.
   Exposes window.SupRig. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isGroup=(L)=>L&&L.type==='group';
const DEG=180/Math.PI;

/* ================= bone rig ================= */
function rig(){const s=S();if(!s.rig)s.rig={bones:[],binds:{},pose:{d:{},tx:0,ty:0}};const r=s.rig;r.pose=r.pose||{d:{},tx:0,ty:0};r.pose.d=r.pose.d||{};r.binds=r.binds||{};return r}
const byId=(id)=>rig().bones.find(b=>b.id===id);
const rot=(x,y,a)=>{const c=Math.cos(a),s=Math.sin(a);return [x*c-y*s,x*s+y*c]};
// world transform of every bone for a pose
function worldAll(pose){
  const R=rig();pose=pose||R.pose;const out={};
  const get=(b)=>{
    if(out[b.id])return out[b.id];
    const d=+(pose.d&&pose.d[b.id])||0;
    const P=b.parent?byId(b.parent):null;
    let w;
    if(!P)w={hx:b.hx+(+pose.tx||0),hy:b.hy+(+pose.ty||0),a:b.ang+d};
    else{
      const WP=get(P);
      const [ox,oy]=rot(b.hx-P.hx,b.hy-P.hy,-P.ang);
      const [wx,wy]=rot(ox,oy,WP.a);
      w={hx:WP.hx+wx,hy:WP.hy+wy,a:WP.a+(b.ang-P.ang)+d};
    }
    w.tx=w.hx+Math.cos(w.a)*b.len;w.ty=w.hy+Math.sin(w.a)*b.len;
    out[b.id]=w;return w;
  };
  for(const b of R.bones)get(b);
  return out;
}
function leaves(){const a=[];try{C().eachLeaf(null,L=>a.push(L))}catch(e){}return a}
function layerById(id){return leaves().find(L=>L.id===id)}
// layer props (x,y,rot) that a pose gives every bound layer
function propsForPose(pose){
  const R=rig(),W=worldAll(pose),out={};
  for(const id in R.binds){
    const bd=R.binds[id],b=byId(bd.bone),w=W[bd.bone],L=layerById(id);
    if(!b||!w||!L)continue;
    const [cx,cy]=rot(bd.vx,bd.vy,w.a);
    const x=w.hx+cx-L.canvas.width/2,y=w.hy+cy-L.canvas.height/2;
    out[id]={x:Math.round(x*100)/100,y:Math.round(y*100)/100,rot:Math.round((bd.r0+(w.a-b.ang)*DEG)*100)/100};
  }
  return out;
}
function applyPoseToLayers(){
  const P=propsForPose();
  for(const L of leaves()){const p=P[L.id];if(p){L.x=p.x;L.y=p.y;L.rot=p.rot}}
}
function clonePose(p){p=p||rig().pose;return {d:Object.assign({},p.d||{}),tx:+p.tx||0,ty:+p.ty||0}}
function lerpAng(a,b,t){let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return a+d*t}
function lerpPose(a,b,t){
  const d={},ids=new Set([...Object.keys(a.d||{}),...Object.keys(b.d||{})]);
  for(const id of ids)d[id]=lerpAng(+(a.d||{})[id]||0,+(b.d||{})[id]||0,t);
  return {d,tx:(+a.tx||0)+((+b.tx||0)-(+a.tx||0))*t,ty:(+a.ty||0)+((+b.ty||0)-(+a.ty||0))*t};
}
function hasRig(){const r=S().rig;return !!(r&&r.bones&&r.bones.length)}
function poseIsRest(){const p=rig().pose;return !p.tx&&!p.ty&&!Object.values(p.d).some(v=>Math.abs(v)>1e-6)}

function addBone(x0,y0,x1,y1,parent){
  const R=rig(),W=worldAll(),len=Math.hypot(x1-x0,y1-y0);if(len<3)return null;
  const aW=Math.atan2(y1-y0,x1-x0);
  const b={id:'b'+Math.random().toString(36).slice(2,8),name:'Bone '+(R.bones.length+1),parent:parent||null,len,hx:0,hy:0,ang:0};
  // store the rest pose so that, with this bone's own delta at 0, it lands where it was drawn
  if(parent){
    const P=byId(parent),WP=W[parent];
    const [ox,oy]=rot(x0-WP.hx,y0-WP.hy,-WP.a);const [rx,ry]=rot(ox,oy,P.ang);
    b.hx=P.hx+rx;b.hy=P.hy+ry;b.ang=P.ang+(aW-WP.a);
  }else{b.hx=x0-(+R.pose.tx||0);b.hy=y0-(+R.pose.ty||0);b.ang=aW}
  R.bones.push(b);R.sel=b.id;return b;
}
function deleteBone(id){
  const R=rig();const kill=new Set([id]);let grew=true;
  while(grew){grew=false;for(const b of R.bones)if(b.parent&&kill.has(b.parent)&&!kill.has(b.id)){kill.add(b.id);grew=true}}
  R.bones=R.bones.filter(b=>!kill.has(b.id));
  for(const k in R.binds)if(kill.has(R.binds[k].bone))delete R.binds[k];
  for(const k of kill)delete R.pose.d[k];
  if(kill.has(R.sel))R.sel=null;
}
function bindLayer(L,boneId){
  const R=rig(),b=byId(boneId),w=worldAll()[boneId];if(!L||!b||!w)return false;
  const cx=(+L.x||0)+L.canvas.width/2,cy=(+L.y||0)+L.canvas.height/2;
  const [vx,vy]=rot(cx-w.hx,cy-w.hy,-w.a);
  R.binds[L.id]={bone:boneId,vx,vy,r0:(+L.rot||0)-(w.a-b.ang)*DEG};
  return true;
}
// CCD inverse kinematics: turn the chain above `endId` so its tip reaches (x,y)
function solveIK(endId,x,y,maxLen){
  const R=rig(),chain=[];let b=byId(endId);
  while(b&&chain.length<(maxLen||8)){chain.push(b);b=b.parent?byId(b.parent):null}
  for(let it=0;it<14;it++){
    for(const jb of chain){
      const W=worldAll(),we=W[endId],wj=W[jb.id];
      const a1=Math.atan2(we.ty-wj.hy,we.tx-wj.hx),a2=Math.atan2(y-wj.hy,x-wj.hx);
      let da=a2-a1;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
      R.pose.d[jb.id]=(+R.pose.d[jb.id]||0)+da*0.9;
    }
    const we=worldAll()[endId];if(Math.hypot(we.tx-x,we.ty-y)<0.5)break;
  }
}

/* ---------- overlay ---------- */
let guide=null,lastSig='';
function scale(){const o=document.querySelector('#overlayCanvasEl');if(!o)return 1;const r=o.getBoundingClientRect();return r.width/S().docW||1}
function updateGuide(force){
  const t=S().tool,stage=document.getElementById('stageEl');if(!stage)return;
  const showRig=(t==='bone'&&hasRig())||(t==='bone'),showPup=t==='puppet';
  if(!showRig&&!showPup){if(guide){guide.remove();guide=null;lastSig=''}return}
  const W=S().docW,H=S().docH,k=1/scale();
  let h='';
  if(t==='bone'){
    const R=rig(),WW=worldAll();
    const bound=new Set(Object.values(R.binds).map(b=>b.bone));
    for(const b of R.bones){
      const w=WW[b.id],a=w.a,wd=Math.max(3*k,Math.min(b.len*0.12,14*k));
      const mx=w.hx+Math.cos(a)*b.len*0.18,my=w.hy+Math.sin(a)*b.len*0.18;
      const nx=-Math.sin(a)*wd,ny=Math.cos(a)*wd;
      const cls=(b.id===R.sel?'sel ':'')+(bound.has(b.id)?'bound':'');
      h+=`<polygon class="${cls}" points="${w.hx},${w.hy} ${mx+nx},${my+ny} ${w.tx},${w.ty} ${mx-nx},${my-ny}"/>`;
      h+=`<circle class="j" cx="${w.hx}" cy="${w.hy}" r="${4*k}"/><circle class="t" cx="${w.tx}" cy="${w.ty}" r="${3*k}"/>`;
    }
    if(drag&&drag.kind==='add')h+=`<line x1="${drag.x0}" y1="${drag.y0}" x2="${drag.x1}" y2="${drag.y1}" class="ghost"/>`;
    if(R.mode==='bind'){const L=C().getActive();if(L&&!isGroup(L)){const bd=R.binds[L.id];if(bd){const w=WW[bd.bone];if(w)h+=`<line class="link" x1="${w.hx}" y1="${w.hy}" x2="${(+L.x||0)+L.canvas.width/2}" y2="${(+L.y||0)+L.canvas.height/2}"/>`}}}
  }else{
    const L=C().getActive();
    if(L&&L.puppet){
      const ox=+L.x||0,oy=+L.y||0,P=L.puppet;
      if(P.showMesh&&P.lastMesh){h+=`<path class="mesh" d="${P.lastMesh}" transform="translate(${ox} ${oy})"/>`}
      P.pins.forEach((p,i)=>{h+=`<circle class="pin${i===P.sel?' sel':''}" cx="${p.x+ox}" cy="${p.y+oy}" r="${6*k}"/><circle class="pinc" cx="${p.x+ox}" cy="${p.y+oy}" r="${1.6*k}"/>`});
    }
  }
  const sig=t+'|'+W+'x'+H+'|'+h;if(!force&&sig===lastSig&&guide)return;lastSig=sig;
  if(!guide){guide=document.createElementNS('http://www.w3.org/2000/svg','svg');guide.setAttribute('class','rigGuide');guide.setAttribute('aria-hidden','true');stage.appendChild(guide)}
  guide.setAttribute('viewBox',`0 0 ${W} ${H}`);guide.setAttribute('preserveAspectRatio','none');
  guide.style.setProperty('--k',k);
  guide.innerHTML=h;
}
setInterval(()=>{try{updateGuide()}catch(e){}},200);

/* ---------- bone tool ---------- */
let drag=null;
function hitBone(p){
  const R=rig(),W=worldAll(),tol=10/scale();let best=null,bd=tol;
  for(const b of R.bones){
    const w=W[b.id];
    const dt=Math.hypot(p.x-w.tx,p.y-w.ty);if(dt<bd){bd=dt;best={b,part:'tail'}}
    const dh=Math.hypot(p.x-w.hx,p.y-w.hy);if(dh<bd){bd=dh;best={b,part:'head'}}
  }
  if(best)return best;
  for(const b of R.bones){// on the shaft
    const w=W[b.id],vx=w.tx-w.hx,vy=w.ty-w.hy,L2=vx*vx+vy*vy||1;
    const t=Math.max(0,Math.min(1,((p.x-w.hx)*vx+(p.y-w.hy)*vy)/L2));
    const d=Math.hypot(p.x-(w.hx+vx*t),p.y-(w.hy+vy*t));if(d<bd){bd=d;best={b,part:'shaft'}}
  }
  return best;
}
const boneTool={
  down(p,e){
    const R=rig(),mode=R.mode||'add',hit=hitBone(p);
    if(mode==='add'){
      let x0=p.x,y0=p.y,parent=null;
      if(hit&&hit.part==='tail'){const w=worldAll()[hit.b.id];x0=w.tx;y0=w.ty;parent=hit.b.id}
      else if(hit&&(hit.part==='head'||hit.part==='shaft')){R.sel=hit.b.id;rebuild();updateGuide(true);drag=null;return}
      drag={kind:'add',x0,y0,x1:p.x,y1:p.y,parent};
    }else if(mode==='bind'){
      if(!hit){supHint('Click a bone to bind the selected layer to it');return}
      const L=C().getActive();if(!L||isGroup(L)){toast('Select a layer first');return}
      R.sel=hit.b.id;
      if(R.binds[L.id]&&R.binds[L.id].bone===hit.b.id){delete R.binds[L.id];toast('Unbound “'+L.name+'”');try{C().pushHistory('Unbind layer')}catch(err){}}
      else{bindLayer(L,hit.b.id);toast('“'+L.name+'” follows '+hit.b.name);try{C().pushHistory('Bind layer')}catch(err){}}
      rebuild();updateGuide(true);
    }else{ // pose
      if(!hit){drag=null;return}
      R.sel=hit.b.id;
      const isRoot=!hit.b.parent;
      if(hit.part==='head'&&isRoot)drag={kind:'move',sx:p.x,sy:p.y,tx:+R.pose.tx||0,ty:+R.pose.ty||0};
      else if(e.altKey||hit.part!=='tail')drag={kind:'rot',id:hit.b.id};
      else drag={kind:'ik',id:hit.b.id};
    }
  },
  move(p,e){
    if(!drag)return;const R=rig();
    if(drag.kind==='add'){drag.x1=p.x;drag.y1=p.y;if(e.shiftKey){const a=Math.atan2(p.y-drag.y0,p.x-drag.x0),s=Math.PI/12,r=Math.hypot(p.x-drag.x0,p.y-drag.y0),q=Math.round(a/s)*s;drag.x1=drag.x0+Math.cos(q)*r;drag.y1=drag.y0+Math.sin(q)*r}updateGuide(true);return}
    if(drag.kind==='move'){R.pose.tx=drag.tx+p.x-drag.sx;R.pose.ty=drag.ty+p.y-drag.sy}
    else if(drag.kind==='rot'){
      const w=worldAll()[drag.id];const want=Math.atan2(p.y-w.hy,p.x-w.hx);
      let da=want-w.a;while(da>Math.PI)da-=2*Math.PI;while(da<-Math.PI)da+=2*Math.PI;
      R.pose.d[drag.id]=(+R.pose.d[drag.id]||0)+da;
    }else if(drag.kind==='ik')solveIK(drag.id,p.x,p.y,+R.ikLen||8);
    applyPoseToLayers();drag.moved=true;
    try{C().invalidateFlat();C().renderSoon?C().renderSoon():C().render()}catch(err){}
    updateGuide(true);
  },
  up(p,e){
    const d=drag;drag=null;if(!d)return;
    if(d.kind==='add'){const b=addBone(d.x0,d.y0,d.x1,d.y1,d.parent);if(b){try{C().pushHistory('Add bone')}catch(err){}toast(b.name+(d.parent?' added (child)':' added')+' — drag from its tip to chain another');rebuild()}updateGuide(true);return}
    if(d.moved){try{C().render();C().pushHistory('Pose')}catch(err){}}
    updateGuide(true);
  },
  hover(){}
};

/* ================= puppet warp ================= */
function bbox(c){
  const w=c.width,h=c.height,t=document.createElement('canvas');t.width=w;t.height=h;const tg=t.getContext('2d',{willReadFrequently:true});tg.drawImage(c,0,0);const d=tg.getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++){const r=y*w*4;for(let x=0;x<w;x++)if(d[r+x*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}
// rigid moving-least-squares map of a point
function mls(pins,vx,vy){
  const n=pins.length;if(!n)return [vx,vy];
  let sw=0,px=0,py=0,qx=0,qy=0;const ws=new Array(n);
  for(let i=0;i<n;i++){const p=pins[i],dx=p.rx-vx,dy=p.ry-vy,d2=dx*dx+dy*dy;if(d2<1e-6)return [p.x,p.y];const w=1/d2;ws[i]=w;sw+=w;px+=w*p.rx;py+=w*p.ry;qx+=w*p.x;qy+=w*p.y}
  px/=sw;py/=sw;qx/=sw;qy/=sw;
  let mr=0,mi=0; // Σ w q̂·conj(p̂)
  for(let i=0;i<n;i++){const p=pins[i],ax=p.rx-px,ay=p.ry-py,bx=p.x-qx,by=p.y-qy;mr+=ws[i]*(bx*ax+by*ay);mi+=ws[i]*(by*ax-bx*ay)}
  const m=Math.hypot(mr,mi);let c=1,s=0;if(m>1e-9){c=mr/m;s=mi/m}
  const ux=vx-px,uy=vy-py;return [ux*c-uy*s+qx,ux*s+uy*c+qy];
}
function pinsKey(P){return P.pins.map(p=>p.rx.toFixed(1)+','+p.ry.toFixed(1)+':'+p.x.toFixed(1)+','+p.y.toFixed(1)).join(';')}
function warp(L){
  const P=L.puppet;if(!P)return;
  const out=L.canvas,ctx=out.getContext('2d');
  const key=pinsKey(P);
  P.cache=P.cache||new Map();
  let bmp=P.cache.get(key);
  if(!bmp){
    const src=P.src,bb=P.bb||(P.bb=bbox(src)||{x:0,y:0,w:src.width,h:src.height});
    const N=Math.max(4,Math.min(40,+P.density||22));
    const cell=Math.max(4,Math.max(bb.w,bb.h)/N);
    const gx=Math.max(1,Math.ceil(bb.w/cell)),gy=Math.max(1,Math.ceil(bb.h/cell));
    const x0=bb.x-1,y0=bb.y-1,cw=(bb.w+2)/gx,ch=(bb.h+2)/gy;
    const V=[];for(let j=0;j<=gy;j++)for(let i=0;i<=gx;i++){const sx=x0+i*cw,sy=y0+j*ch;const [dx,dy]=mls(P.pins,sx,sy);V.push([sx,sy,dx,dy])}
    bmp=C().mkCanvas(out.width,out.height);const g=bmp.getContext('2d');
    let mesh='';
    const tri=(a,b,c)=>{
      const [s0x,s0y,d0x,d0y]=a,[s1x,s1y,d1x,d1y]=b,[s2x,s2y,d2x,d2y]=c;
      const den=(s1x-s0x)*(s2y-s0y)-(s2x-s0x)*(s1y-s0y);if(Math.abs(den)<1e-9)return;
      // affine that maps source triangle -> destination triangle
      const A=((d1x-d0x)*(s2y-s0y)-(d2x-d0x)*(s1y-s0y))/den,Cc=((d2x-d0x)*(s1x-s0x)-(d1x-d0x)*(s2x-s0x))/den;
      const B=((d1y-d0y)*(s2y-s0y)-(d2y-d0y)*(s1y-s0y))/den,D=((d2y-d0y)*(s1x-s0x)-(d1y-d0y)*(s2x-s0x))/den;
      const E=d0x-A*s0x-Cc*s0y,F=d0y-B*s0x-D*s0y;
      // grow the clip a little so neighbouring triangles don't show hairline seams
      const mx=(d0x+d1x+d2x)/3,my=(d0y+d1y+d2y)/3,gr=(x,y)=>{const vx=x-mx,vy=y-my,l=Math.hypot(vx,vy)||1;return [x+vx/l*0.7,y+vy/l*0.7]};
      const [e0x,e0y]=gr(d0x,d0y),[e1x,e1y]=gr(d1x,d1y),[e2x,e2y]=gr(d2x,d2y);
      g.save();g.beginPath();g.moveTo(e0x,e0y);g.lineTo(e1x,e1y);g.lineTo(e2x,e2y);g.closePath();g.clip();
      g.setTransform(A,B,Cc,D,E,F);g.drawImage(src,0,0);g.restore();
    };
    for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){
      const a=V[j*(gx+1)+i],b=V[j*(gx+1)+i+1],c=V[(j+1)*(gx+1)+i],d=V[(j+1)*(gx+1)+i+1];
      tri(a,b,d);tri(a,d,c);
      if(P.showMesh)mesh+=`M${a[2].toFixed(1)} ${a[3].toFixed(1)}L${b[2].toFixed(1)} ${b[3].toFixed(1)}L${d[2].toFixed(1)} ${d[3].toFixed(1)}L${c[2].toFixed(1)} ${c[3].toFixed(1)}Z`;
    }
    P.lastMesh=mesh;
    P.cache.set(key,bmp);if(P.cache.size>48)P.cache.delete(P.cache.keys().next().value);
  }
  ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.clearRect(0,0,out.width,out.height);ctx.drawImage(bmp,0,0);ctx.restore();
  P.out=out;
}
// where on the unbent picture does a (bent) point come from?
function restOf(P,x,y){
  let rx=x,ry=y;
  for(let i=0;i<20;i++){const [fx,fy]=mls(P.pins,rx,ry);const ex=x-fx,ey=y-fy;rx+=ex;ry+=ey;if(ex*ex+ey*ey<0.01)break}
  return [rx,ry];
}
function startPuppet(L){
  if(!L||isGroup(L)){toast('Select a picture layer');return null}
  if(L.locked){toast('That layer is locked');return null}
  if(L.puppet&&L.puppet.out!==L.canvas){L.puppet=null} // pixels were replaced since: start fresh
  if(L.puppet)return L.puppet;
  try{C().expandLayerToDoc(L);C().rebakePristine(L)}catch(e){} // bent text, shapes and containers are pixels from here on
  L.puppet={src:C().cloneCanvas(L.canvas),pins:[],out:L.canvas,sel:-1,density:S().puppetDensity||22,showMesh:!!S().puppetMesh};
  return L.puppet;
}
function bake(L,quiet){
  if(!L||!L.puppet)return false;
  L.puppet=null;
  try{C().pushHistory('Bake puppet warp')}catch(e){}
  if(!quiet)toast('Puppet warp baked into the pixels');
  updateGuide(true);return true;
}
function bakeIfPuppet(){const L=C().getActive();if(L&&L.puppet){L.puppet=null;toast('Puppet warp baked so you can paint');return true}return false}
function setPins(L,arr){
  const P=L&&L.puppet;if(!P||!Array.isArray(arr)||arr.length!==P.pins.length)return false;
  let ch=false;arr.forEach((q,i)=>{const p=P.pins[i];if(p.x!==q[0]||p.y!==q[1]){p.x=+q[0];p.y=+q[1];ch=true}});
  if(ch||P.out!==L.canvas)warp(L);return ch;
}
const pupTool={
  down(p,e){
    const L=C().getActive();const P=startPuppet(L);if(!P)return;
    const lx=p.x-(+L.x||0),ly=p.y-(+L.y||0),tol=10/scale();
    let hit=-1,bd=tol;P.pins.forEach((q,i)=>{const d=Math.hypot(q.x-lx,q.y-ly);if(d<bd){bd=d;hit=i}});
    if(hit>=0&&(e.altKey||e.button===2)){P.pins.splice(hit,1);P.sel=-1;warp(L);C().invalidateFlat();C().render();C().pushHistory('Remove pin');updateGuide(true);return}
    if(hit<0){
      const [rx,ry]=restOf(P,lx,ly);
      P.pins.push({rx,ry,x:lx,y:ly});hit=P.pins.length-1;
      if(P.pins.length===1)supHint('Pin added — add a few more, then drag one to bend');
    }
    P.sel=hit;drag={kind:'pin',L,i:hit,ox:lx-P.pins[hit].x,oy:ly-P.pins[hit].y,moved:false};
    updateGuide(true);
  },
  move(p,e){
    if(!drag||drag.kind!=='pin')return;const L=drag.L,P=L.puppet;if(!P)return;
    const q=P.pins[drag.i];q.x=p.x-(+L.x||0)-drag.ox;q.y=p.y-(+L.y||0)-drag.oy;drag.moved=true;
    if(!pending){pending=true;requestAnimationFrame(()=>{pending=false;if(!L.puppet)return;warp(L);try{C().invalidateFlat();C().render()}catch(err){}updateGuide(true)})}
  },
  up(){
    const d=drag;drag=null;if(!d||d.kind!=='pin')return;const L=d.L;
    if(L.puppet){warp(L);C().invalidateFlat();C().render();C().pushHistory(d.moved?'Move pin':'Add pin')}
    updateGuide(true);
  },
  hover(){}
};
let pending=false;
window.SupToolExt=Object.assign(window.SupToolExt||{},{bone:boneTool,puppet:pupTool});

/* ---------- options bar ---------- */
function rebuild(){try{window.SupUI.buildOptions()}catch(e){}}
const optExt={
  tools:['bone','puppet'],
  html(t){
    setTimeout(()=>updateGuide(true),0);
    if(t==='bone'){
      const R=rig(),m=R.mode||'add',sel=R.sel&&byId(R.sel);
      const nb=Object.keys(R.binds).length;
      return `<div class="segBtns" role="group" aria-label="Rig mode">${[['add','Add bones','plus'],['bind','Bind layer','link-2'],['pose','Pose','move-3d']].map(([v,l,i])=>`<button class="iconBtn${m===v?' on':''}" data-rigmode="${v}" title="${l}">${ico(i)}<span>${l}</span></button>`).join('')}</div>
      <span style="color:var(--x999999,#999999)">${m==='add'?'Drag to draw · start on a tip to chain':m==='bind'?'Pick a layer, click its bone':'Drag tip: IK · Alt: one bone · root: move'}</span>
      ${m==='pose'?`<label title="How many bones up the chain IK may bend">IK chain <input type="number" id="rigIK" min="1" max="12" value="${+R.ikLen||8}" style="width:48px"></label>`:''}
      <button class="iconBtn" id="rigReset" title="Put every bone back to its rest pose">${ico('rotate-ccw')}<span>Reset pose</span></button>
      ${sel?`<label title="Rename the selected bone">Bone <input id="rigName" value="${esc(sel.name)}" style="width:90px"></label><button class="iconBtn" id="rigDel" title="Delete the selected bone and its children">${ico('trash-2')}<span>Delete</span></button>`:''}
      <span style="color:var(--x999999,#999999)">${R.bones.length} bone${R.bones.length===1?'':'s'} · ${nb} bound</span>
      ${!R.bones.length?`<button class="iconBtn" id="rigEx" title="Open a ready-made rigged character to learn from">${ico('smile')}<span>Example rig</span></button>`:''}
      ${R.bones.length?`<button class="iconBtn" id="rigClear" title="Remove the whole rig (layers stay where they are)">${ico('x')}<span>Clear rig</span></button>`:''}`;
    }
    if(t==='puppet'){
      const L=C().getActive(),P=L&&L.puppet;
      return `<span style="color:var(--x999999,#999999)">Click to pin · drag a pin to bend · Alt-click removes a pin</span>
      <label title="Mesh detail: more = smoother bends, slower">Detail <input type="number" id="pupDen" min="6" max="40" value="${(P&&P.density)||S().puppetDensity||22}" style="width:48px"></label>
      <label><input type="checkbox" id="pupMesh" ${S().puppetMesh?'checked':''}> Show mesh</label>
      ${P?`<span style="color:var(--x999999,#999999)">${P.pins.length} pin${P.pins.length===1?'':'s'}</span><button class="iconBtn" id="pupBake" title="Make the bend permanent">${ico('check')}<span>Bake</span></button><button class="iconBtn" id="pupClear" title="Remove pins and restore the picture">${ico('x')}<span>Remove pins</span></button>`:''}`;
    }
    return '';
  },
  wire(el,t){
    if(t==='bone'){
      const R=rig();
      el.querySelectorAll('[data-rigmode]').forEach(b=>b.onclick=()=>{R.mode=b.dataset.rigmode;rebuild();updateGuide(true)});
      const ik=el.querySelector('#rigIK');if(ik)ik.onchange=()=>{R.ikLen=Math.max(1,Math.min(12,+ik.value||8))};
      const rs=el.querySelector('#rigReset');if(rs)rs.onclick=()=>{R.pose={d:{},tx:0,ty:0};applyPoseToLayers();C().invalidateFlat();C().render();C().pushHistory('Reset pose');updateGuide(true)};
      const nm=el.querySelector('#rigName');if(nm)nm.onchange=()=>{const b=byId(R.sel);if(b){b.name=nm.value.trim()||b.name;try{C().pushHistory('Rename bone')}catch(err){}}};
      const dl=el.querySelector('#rigDel');if(dl)dl.onclick=()=>{deleteBone(R.sel);try{C().pushHistory('Delete bone')}catch(err){}rebuild();updateGuide(true)};
      const ex=el.querySelector('#rigEx');if(ex)ex.onclick=()=>example();
      const cl=el.querySelector('#rigClear');if(cl)cl.onclick=async()=>{const ok=window.supConfirm?await window.supConfirm('Remove the whole rig? Layers stay where they are.'):true;if(!ok)return;S().rig=null;try{C().pushHistory('Clear rig')}catch(err){}rebuild();updateGuide(true)};
    }
    if(t==='puppet'){
      const L=C().getActive();
      const dn=el.querySelector('#pupDen');if(dn)dn.onchange=()=>{const v=Math.max(6,Math.min(40,+dn.value||22));S().puppetDensity=v;if(L&&L.puppet){L.puppet.density=v;L.puppet.cache=null;warp(L);C().invalidateFlat();C().render()}};
      const ms=el.querySelector('#pupMesh');if(ms)ms.onchange=()=>{S().puppetMesh=ms.checked;if(L&&L.puppet){L.puppet.showMesh=ms.checked;L.puppet.cache=null;warp(L)}updateGuide(true)};
      const bk=el.querySelector('#pupBake');if(bk)bk.onclick=()=>{bake(L);rebuild()};
      const cl=el.querySelector('#pupClear');if(cl)cl.onclick=()=>{if(!L||!L.puppet)return;const src=L.puppet.src;L.puppet=null;const g=L.canvas.getContext('2d');g.clearRect(0,0,L.canvas.width,L.canvas.height);g.drawImage(src,0,0);C().invalidateFlat();C().render();C().pushHistory('Remove pins');rebuild();updateGuide(true)};
    }
  }
};
window.SupOptExt=(window.SupOptExt||[]).concat([optExt]);

/* ---------- timeline + project hooks ---------- */
function pinsOf(L){return L&&L.puppet?L.puppet.pins.map(p=>[Math.round(p.x*100)/100,Math.round(p.y*100)/100]):null}
function exportRig(){const r=S().rig;if(!r||!r.bones||!r.bones.length)return null;return JSON.parse(JSON.stringify({bones:r.bones,binds:r.binds,pose:r.pose,ikLen:r.ikLen}))}
function importRig(d,idMap){
  if(!d||!Array.isArray(d.bones)||!d.bones.length){S().rig=null;return}
  const binds={};const db=d.binds&&typeof d.binds==='object'?d.binds:{};for(const k of Object.keys(db)){if(k==='__proto__'||k==='constructor'||k==='prototype')continue;const n=idMap?(Object.prototype.hasOwnProperty.call(idMap,k)?idMap[k]:null):k;if(n!=null)binds[n]=db[k]}
  S().rig={bones:d.bones.map(b=>({id:String(b.id),name:String(b.name||'Bone'),parent:b.parent?String(b.parent):null,hx:+b.hx||0,hy:+b.hy||0,len:+b.len||10,ang:+b.ang||0})),binds,pose:clonePose(d.pose||{}),ikLen:d.ikLen,mode:'pose'};
}
// puppet data for project files: rest picture + pins
function serPuppet(L){const P=L.puppet;if(!P||P.out!==L.canvas)return null;try{return {src:C().encPNG(P.src),pins:P.pins.map(p=>({rx:p.rx,ry:p.ry,x:p.x,y:p.y})),density:P.density}}catch(e){return null}}
function loadPuppet(L,d){
  if(!d||!d.src)return Promise.resolve();
  return new Promise(res=>{const im=new Image();im.onload=()=>{const c=C().mkCanvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);L.puppet={src:c,pins:(d.pins||[]).map(p=>({rx:+p.rx,ry:+p.ry,x:+p.x,y:+p.y})),out:L.canvas,sel:-1,density:d.density||22};res()};im.onerror=()=>res();im.src=d.src});
}

const st=document.createElement('style');
st.textContent=`.rigGuide{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:4;overflow:visible}
.rigGuide polygon{fill:color-mix(in srgb,var(--acc,#6c8cff) 35%,transparent);stroke:var(--acc,#6c8cff);stroke-width:1.5;vector-effect:non-scaling-stroke}
.rigGuide polygon.bound{fill:color-mix(in srgb,#3ddc97 35%,transparent);stroke:#3ddc97}
.rigGuide polygon.sel{stroke:#fff;stroke-width:2.5}
.rigGuide circle.j{fill:#fff;stroke:#111;stroke-width:1;vector-effect:non-scaling-stroke}
.rigGuide circle.t{fill:var(--acc,#6c8cff);stroke:#fff;stroke-width:1;vector-effect:non-scaling-stroke}
.rigGuide line.ghost{stroke:#fff;stroke-width:2;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}
.rigGuide line.link{stroke:#3ddc97;stroke-width:1.5;stroke-dasharray:4 4;vector-effect:non-scaling-stroke}
.rigGuide circle.pin{fill:rgba(255,214,0,.25);stroke:#ffd600;stroke-width:2;vector-effect:non-scaling-stroke}
.rigGuide circle.pin.sel{fill:rgba(255,214,0,.6);stroke:#fff}
.rigGuide circle.pinc{fill:#111}
.rigGuide path.mesh{fill:none;stroke:rgba(255,255,255,.35);stroke-width:.6;vector-effect:non-scaling-stroke}
.segBtns{display:inline-flex;gap:2px}.segBtns .iconBtn.on{background:var(--acc,#6c8cff);color:#fff}`;
document.head.appendChild(st);

/* ================= example rig ================= */
// draws a simple character on separate layers, rigs it, and animates a wave
function part(w,h,draw){const c=C().mkCanvas(w,h);const g=c.getContext('2d');g.lineJoin='round';g.lineCap='round';draw(g,w,h);return c}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function limb(w,h,fill,line,joint){return part(w,h,(g)=>{rr(g,3,3,w-6,h-6,(w-6)/2);g.fillStyle=fill;g.fill();g.lineWidth=4;g.strokeStyle=line;g.stroke();if(joint){g.beginPath();g.arc(w/2,h-w/2,w/2-9,0,Math.PI*2);g.fillStyle='rgba(255,255,255,.35)';g.fill()}})}
async function example(){
  const W=1200,H=800;
  try{if(window.SupWork)window.SupWork.room()}catch(e){}
  try{if(window.SupAnim&&window.SupAnim.isOpen())window.SupAnim.toggle()}catch(e){}
  C().newDocument(W,H,'#f3efe6');S().docName='Example rig';S().canvasLocked=false;try{window.SupUI.refreshDocName()}catch(e){}
  const skin='#f2c39b',skinL='#9a6a48',shirt='#3f7be0',shirtL='#1f4c99',pants='#33384a',pantsL='#191c26';
  const add=(name,c,x,y)=>{const L=C().addLayer(name,c);L.x=x;L.y=y;return L};
  // layer order = drawing order (first is at the back)
  const lUA=add('Left upper arm',limb(38,120,shirt,shirtL,true),521,312);
  const lFA=add('Left forearm',limb(34,120,skin,skinL,true),523,418);
  const lTh=add('Left thigh',limb(44,130,pants,pantsL,true),548,490);
  const lSh=add('Left shin',limb(40,130,pants,pantsL,false),550,605);
  const rTh=add('Right thigh',limb(44,130,pants,pantsL,true),608,490);
  const rSh=add('Right shin',limb(40,130,pants,pantsL,false),610,605);
  const torso=add('Torso',part(140,220,(g,w,h)=>{rr(g,4,4,w-8,h-8,34);g.fillStyle=shirt;g.fill();g.lineWidth=4;g.strokeStyle=shirtL;g.stroke();g.fillStyle='rgba(255,255,255,.18)';rr(g,22,24,w-44,40,16);g.fill()}),530,290);
  const head=add('Head',part(130,140,(g,w,h)=>{g.beginPath();g.ellipse(w/2,h/2+4,58,62,0,0,Math.PI*2);g.fillStyle=skin;g.fill();g.lineWidth=4;g.strokeStyle=skinL;g.stroke();
    g.fillStyle='#3a2a20';g.beginPath();g.ellipse(w/2,24,56,22,0,Math.PI,0);g.fill();
    g.fillStyle='#222';g.beginPath();g.arc(w/2-20,h/2,6,0,7);g.arc(w/2+20,h/2,6,0,7);g.fill();
    g.strokeStyle='#7a3b2a';g.lineWidth=4;g.beginPath();g.arc(w/2,h/2+16,18,0.2*Math.PI,0.8*Math.PI);g.stroke()}),535,160);
  const rUA=add('Right upper arm',limb(38,120,shirt,shirtL,true),641,312);
  const rFA=add('Right forearm',limb(34,120,skin,skinL,true),643,418);
  const hand=add('Right hand',part(46,46,(g)=>{g.beginPath();g.arc(23,23,19,0,7);g.fillStyle=skin;g.fill();g.lineWidth=4;g.strokeStyle=skinL;g.stroke()}),637,520);
  // bones (drawn at rest; y grows downward)
  S().rig={bones:[],binds:{},pose:{d:{},tx:0,ty:0},mode:'pose',ikLen:3};
  const R=rig();
  const nm=(b,n)=>{b.name=n;return b};
  const spine=nm(addBone(600,500,600,300,null),'Spine');
  const neck=nm(addBone(600,300,600,200,spine.id),'Head');
  const rU=nm(addBone(660,330,660,430,spine.id),'Right upper arm'),rF=nm(addBone(660,430,660,530,rU.id),'Right forearm'),rH=nm(addBone(660,530,660,560,rF.id),'Right hand');
  const lU=nm(addBone(540,330,540,430,spine.id),'Left upper arm'),lF=nm(addBone(540,430,540,530,lU.id),'Left forearm');
  const rT=nm(addBone(630,505,630,615,spine.id),'Right thigh'),rS=nm(addBone(630,615,630,725,rT.id),'Right shin');
  const lT=nm(addBone(570,505,570,615,spine.id),'Left thigh'),lS=nm(addBone(570,615,570,725,lT.id),'Left shin');
  [[torso,spine],[head,neck],[rUA,rU],[rFA,rF],[hand,rH],[lUA,lU],[lFA,lF],[rTh,rT],[rSh,rS],[lTh,lT],[lSh,lS]].forEach(([L,b])=>bindLayer(L,b.id));
  R.sel=null;
  C().pushHistory('Example rig');
  // animate: wave hello
  const AN=window.SupAnim;
  const pose=(d)=>{R.pose={d:Object.assign({},d),tx:0,ty:0};applyPoseToLayers()};
  const up=-2.35;
  const keys=[
    {},
    {[rU.id]:up,[rF.id]:-0.55,[neck.id]:0.08,[lU.id]:0.12,[spine.id]:0.03},
    {[rU.id]:up,[rF.id]:0.45,[neck.id]:-0.04,[lU.id]:0.05,[spine.id]:0.01},
    {[rU.id]:up,[rF.id]:-0.55,[neck.id]:0.08,[lU.id]:0.12,[spine.id]:0.03},
    {[rU.id]:up,[rF.id]:0.45,[neck.id]:-0.04,[lU.id]:0.05,[spine.id]:0.01},
  ];
  pose(keys[0]);
  if(AN){
    try{AN.open({mode:'frames'})}catch(e){}
    await new Promise(r=>setTimeout(r,60));
    const A=S().anim;
    A.frames.length=1;A.frames[0].delay=0.25;A.frames[0].name='Rest';
    keys.slice(1).forEach((k,i)=>{pose(k);const st=AN.liveState();A.frames.push({name:i===0?'Arm up':'Wave '+i,delay:0.08,vis:st.vis,props:st.props,pose:st.pose})});
    pose(keys[0]);{const st=AN.liveState();A.frames.push({name:'Back to rest',delay:0.3,vis:st.vis,props:st.props,pose:st.pose})}
    for(let i=A.frames.length-2;i>=0;i--)AN.tween(i,i===0||i===A.frames.length-2?4:2,'inout');
    A.frames.forEach((f,i)=>{if(/^Frame/.test(f.name))f.name='Frame '+(i+1)});
    AN.go(0);if(AN.amend)AN.amend();
  }
  try{window.SupUI.setTool('bone')}catch(e){}
  R.mode='pose';rebuild();
  try{C().zoomFitSoon()}catch(e){}
  updateGuide(true);
  coach();
}
function coach(){
  const box=window.SupUI.openModal(`<h2 style="display:flex;align-items:center;gap:8px">${ico('bone')} Example rig</h2>
  <p>This character is made of <b>11 separate layers</b> (head, torso, each arm and leg piece). A <b>skeleton of bones</b> sits on top, and each layer is <b>bound</b> to one bone, so it moves when that bone moves.</p>
  <p><b>Try it now</b> (the Bone rig tool is already set to <b>Pose</b>):</p>
  <ul><li>Press <b>Play</b> in the timeline to watch him wave.</li>
  <li>Drag the little dot at the end of his right <b>hand</b>: the whole arm bends to follow (that’s IK).</li>
  <li><b>Alt</b>-drag a bone to turn just that one. Drag the joint at his hips to move him.</li>
  <li>Click a frame, change the pose, and it’s saved into that frame.</li></ul>
  <p><b>To rig your own drawing:</b></p>
  <ol><li>Draw each body part on <b>its own layer</b> (a rig moves layers, so parts that bend must be separate).</li>
  <li>Bone tool → <b>Add bones</b>: drag from the hips up to the neck. Then start a drag <b>on the tip</b> of a bone to grow the next one (shoulder → elbow → wrist).</li>
  <li><b>Bind layer</b>: pick a layer in the Layers panel, then click its bone. Repeat for each part.</li>
  <li><b>Pose</b>: drag tips to pose it. Open the timeline (F6 adds a frame) to animate.</li></ol>
  <div class="btnRow"><button class="btn" id="exHelp">Read the full guide</button><button class="btn primary" id="mOk">Got it</button></div>`);
  box.querySelector('#mOk').onclick=()=>window.supCloseModal();
  box.querySelector('#exHelp').onclick=()=>{window.supCloseModal();try{window.SupHelp.open('anim-rig')}catch(e){}};
}
// add to the Help menu (after the Help Center rebuilds it)
setTimeout(function addMenu(){try{const h=window.SupUI.MENUS.find(m=>m.label==='Help');if(!h)return;if(!h.items.some(i=>i.label==='Help Center')){setTimeout(addMenu,200);return}
  if(!h.items.some(i=>i.label==='Example: rigged character')){const at=h.items.findIndex(i=>i.label==='Animation guide');h.items.splice(at+1,0,{label:'Example: rigged character',fn:example})}}catch(e){}},400);

// moving / rotating / transforming a rigged part re-attaches it where you put it,
// so the next pose doesn't snap it back
const REATTACH=/^(Move layer|Rotate layer|Free transform|Nudge|Flip H|Flip V|Reset rotation|Align)/;
(function hookMoves(){
  const core=C();if(!core||core.__rigMoveHook)return;core.__rigMoveHook=true;
  const ph=core.pushHistory;
  core.pushHistory=function(label){
    try{if(REATTACH.test(String(label||''))&&hasRig()){const R=rig(),P=propsForPose();
      for(const L of leaves()){const p=P[L.id];if(!p||!R.binds[L.id])continue;
        if(Math.abs(p.x-(+L.x||0))>0.01||Math.abs(p.y-(+L.y||0))>0.01||Math.abs(p.rot-(+L.rot||0))>0.01)bindLayer(L,R.binds[L.id].bone)}}}catch(e){console.warn(e)}
    return ph.apply(this,arguments);
  };
})();
// re-attach a layer whose canvas was re-based, against the live pose
function rebind(L){const R=S().rig;if(!R||!R.binds||!R.binds[L.id])return;bindLayer(L,R.binds[L.id].bone)}
window.SupRig={rig,worldAll,propsForPose,applyPoseToLayers,clonePose,lerpPose,hasRig,poseIsRest,addBone,deleteBone,bindLayer,solveIK,updateGuide,
  warp,mls,startPuppet,bake,bakeIfPuppet,setPins,pinsOf,exportRig,importRig,serPuppet,loadPuppet,
  example,coach,rebind,
  getPose:()=>hasRig()?clonePose():null,
  setPose(p){if(!hasRig()||!p)return;rig().pose=clonePose(p);updateGuide()}};
})();
