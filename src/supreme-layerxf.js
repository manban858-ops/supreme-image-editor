/* Supreme layer transforms: one engine for moving, scaling, turning, flipping and skewing whole layers.
   A session remembers how the layers were; apply(T) shows them under the affine map T (always worked out from the
   remembered state, so dragging back and forth never costs quality); commit() finishes; cancel() restores.
     · picture layers scale from their original pixels and keep their turn as a setting (L.rot)
     · text changes its size, stretch and turn and is set again, so it stays sharp and editable
     · shapes move their points · folders and several layers go together · linked masks follow
   Exposes window.SupLayerXf. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const isG=(L)=>L&&L.type==='group';
const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
const inv=(M)=>C().invM(M),pt=(M,x,y)=>C().mapPt(M,x,y);
const about=(deg,cx,cy)=>{const a=deg*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return [c,s,-s,c,cx-c*cx+s*cy,cy-s*cx-c*cy]};
const linked=(L)=>L.maskLink!==false;
// canvas pixel → document point for a layer as it stands
function placeOf(o){const w=o.canvas.width,h=o.canvas.height,m=[1,0,0,1,o.x||0,o.y||0];return o.rot?mul(m,about(o.rot,w/2,h/2)):m}
// box of what a layer shows, in its own (unturned) pixels
function innerBox(L){
  if(L.fillSpec||L.adj)return null;
  const b=C().alphaBounds(L.canvas,0);return b;
}
/* Split a map of the plane into mirror · turn · stretch · slant. */
function split(M){
  const tryit=(fx)=>{const a=fx?-M[0]:M[0],b=fx?-M[1]:M[1],c=M[2],d=M[3],sx=Math.hypot(a,b)||1e-6,det=a*d-b*c;return {flip:fx,rot:Math.atan2(b,a)*180/Math.PI,sx,sy:det/sx,m:(a*c+b*d)/sx}};
  const det=M[0]*M[3]-M[1]*M[2];if(det>=0)return tryit(false);
  const h=tryit(true),v=(()=>{const N=[M[0],M[1],-M[2],-M[3]],a=N[0],b=N[1],sx=Math.hypot(a,b)||1e-6;return {flipV:true,rot:Math.atan2(b,a)*180/Math.PI,sx,sy:(a*N[3]-b*N[2])/sx,m:(a*N[2]+b*N[3])/sx}})();
  return Math.abs(v.rot)<Math.abs(h.rot)-1e-6?v:h;
}
const LIM=16000,AREA=12e7;
function capture(L){
  const P=C().pristineBox(L),b=innerBox(L);
  const o={L,canvas:L.canvas,x:L.x||0,y:L.y||0,rot:+L.rot||0,mask:L.mask,fmask:L.fmask,maskEdge:null,pristine:L.pristine,P,textSpec:L.textSpec?JSON.parse(JSON.stringify(L.textSpec)):null,vector:L.vector?JSON.parse(JSON.stringify(L.vector)):null,smart:L.smart,frame:L.frame?Object.assign({},L.frame):null,s3dDepth:L.s3dDepth,puppet:L.puppet,symK:L.symK||null};
  o.box=b;
  // work on just the drawn part of a page-sized picture layer
  if(b&&!L.textSpec&&!L.vector&&!L.s3dDepth&&!L.frame&&!L.puppet&&!L.sym&&(b.w<L.canvas.width||b.h<L.canvas.height)){
    const c=C().mkCanvas(b.w,b.h);c.getContext('2d').drawImage(L.canvas,-b.x,-b.y);const q=pt(placeOf(o),b.x+b.w/2,b.y+b.h/2);
    o.work={canvas:c,x:q[0]-b.w/2,y:q[1]-b.h/2,rot:o.rot,P:P?Object.assign({},P,{x:P.x-(o.x+b.x)+(q[0]-b.w/2),y:P.y-(o.y+b.y)+(q[1]-b.h/2)}):null};
  }else o.work={canvas:L.canvas,x:o.x,y:o.y,rot:o.rot,P};
  return o;
}
function restore(o){const L=o.L;L.canvas=o.canvas;L.x=o.x;L.y=o.y;L.rot=o.rot;L.mask=o.mask;if(o.fmask)L.fmask=o.fmask;L.pristine=o.pristine;L.textSpec=o.textSpec?JSON.parse(JSON.stringify(o.textSpec)):null;L.vector=o.vector?JSON.parse(JSON.stringify(o.vector)):null;L.smart=o.smart;if(o.frame)L.frame=Object.assign({},o.frame);L.s3dDepth=o.s3dDepth;L.puppet=o.puppet;if(o.symK)L.symK=o.symK;else delete L.symK}
function moveMask(o,T,final){
  const L=o.L;if(o.fmask)L.fmask=underT(o,'fmask',T);if(o.mask&&linked(L))L.mask=underT(o,'mask',T);
}
function underT(o,k,T){const f=o['_'+k]||(o['_'+k]=C().flatMask(o[k])),n=C().mkCanvas(S().docW,S().docH),whole=T[0]===1&&T[3]===1&&!T[1]&&!T[2];
  C().drawMask(n.getContext('2d'),f,whole?[1,0,0,1,Math.round(T[4]),Math.round(T[5])]:T);return n;
}
/* Put one remembered layer under T. `final`: full quality and bookkeeping for later transforms. */
function put(o,T,final){
  const P=o.smart&&C().smartP({smart:o.smart,canvas:o.canvas});if(o.smart)o.L.smart=o.smart;put0(o,T,final,P&&mul(placeOf(o),P));
  if(P)C().noteSmart(o.L,mul(C().invM(placeOf(o.L)),mul(T,mul(placeOf(o),P))));
}
function put0(o,T,final,sm){
  const L=o.L,K=o.work,same=T[0]===1&&T[3]===1&&!T[1]&&!T[2];
  moveMask(o,T,final);
  if(L.adj||L.fillSpec)return;
  if(o.vector){L.vector=JSON.parse(JSON.stringify(o.vector));window.SupVector.mapLayer(L,mul(T,placeOf(o)));L.x=0;L.y=0;L.rot=0;if(L.canvas===o.canvas)L.canvas=C().mkCanvas(S().docW,S().docH);window.SupVector.raster(L,true);return} // on a canvas of its own: the remembered picture stays as it was for Esc
  if(same){ // only moved: whole pixels for unturned layers, so nothing gets soft
    L.canvas=o.canvas;L.pristine=o.pristine;L.rot=o.rot;L.x=o.x+(o.rot?T[4]:Math.round(T[4]));L.y=o.y+(o.rot?T[5]:Math.round(T[5]));
    if(o.textSpec)L.textSpec=JSON.parse(JSON.stringify(o.textSpec));return}
  const N=mul(T,placeOf(K)),d=split(N),slant=Math.abs(d.m)>0.0015*Math.max(d.sx,Math.abs(d.sy)),w0=K.canvas.width,h0=K.canvas.height;
  let rot=((d.rot+540)%360)-180;if(Math.abs(rot)<1e-4)rot=0;if(Math.abs(rot+180)<1e-4)rot=180;
  if(o.textSpec&&window.SupText&&window.SupText.affine){window.SupText.affine(L,o,N,d,rot);return}
  const A=Math.max(1e-6,w0*d.sx*h0*d.sy),lim=Math.min(1,LIM/Math.max(1,w0*d.sx),LIM/Math.max(1,h0*d.sy),Math.sqrt(AREA/A));
  const src=K.P&&K.P.canvas?K.P:null;
  if(sm&&(slant||!src)){const r=C().xfCanvas(o.smart.src,0,0,mul(T,sm),true);L.canvas=r.c;L.x=r.x;L.y=r.y;L.rot=0;L.pristine=null;if(L.puppet)L.puppet=null;return}
  if(slant){
    // a slanted picture can't be kept as size + turn: draw it once from the best pixels available
    let M=N,c=K.canvas;if(src){c=src.canvas;M=mul(N,[src.w/c.width,0,0,src.h/c.height,src.x-K.x,src.y-K.y])}
    const r=C().xfCanvas(c,0,0,M,true);L.canvas=r.c;L.x=r.x;L.y=r.y;L.rot=0;L.pristine=null;if(L.puppet)L.puppet=null;return}
  const c=pt(N,w0/2,h0/2),w=w0*d.sx*lim,h=h0*d.sy*lim;let x0,y0,wi,hi;
  if(!rot){x0=Math.round(c[0]-w/2);y0=Math.round(c[1]-h/2);wi=Math.max(1,Math.round(c[0]+w/2)-x0);hi=Math.max(1,Math.round(c[1]+h/2)-y0)}
  else{wi=Math.max(1,Math.round(w));hi=Math.max(1,Math.round(h));x0=c[0]-wi/2;y0=c[1]-hi/2;if(rot%90===0){x0=Math.round(x0*2)/2;y0=Math.round(y0*2)/2}}
  const fx=wi/w0,fy=hi/h0,flips=d.flip||d.flipV;
  if(wi===w0&&hi===h0&&!flips){L.canvas=K.canvas;L.pristine=K.P?{canvas:K.P.canvas,x:K.P.x-K.x+x0,y:K.P.y-K.y+y0,w:K.P.w,h:K.P.h,lx:x0,ly:y0,cw:w0,ch:h0}:o.pristine&&!K.P?null:null}
  else{
    const n=C().mkCanvas(wi,hi),g=n.getContext('2d');g.imageSmoothingQuality='high';
    if(d.flip){g.translate(wi,0);g.scale(-1,1)}if(d.flipV){g.translate(0,hi);g.scale(1,-1)}
    const b=src?{x:(src.x-K.x)*fx,y:(src.y-K.y)*fy,w:src.w*fx,h:src.h*fy}:{x:0,y:0,w:wi,h:hi};
    if(final)C().drawScaled(g,src?src.canvas:K.canvas,b.x,b.y,b.w,b.h);else{g.imageSmoothingQuality='medium';g.drawImage(src?src.canvas:K.canvas,b.x,b.y,b.w,b.h)}L.canvas=n;L.pristine=null;
    if(final){ // remember the original pixels, mirrored if need be, for the next transform
      let q=src?src.canvas:K.canvas;if(flips){const m=C().mkCanvas(q.width,q.height),k=m.getContext('2d');if(d.flip){k.translate(m.width,0);k.scale(-1,1)}else{k.translate(0,m.height);k.scale(1,-1)}k.drawImage(q,0,0);q=m}
      const bx=d.flip?wi-b.x-b.w:b.x,by=d.flipV?hi-b.y-b.h:b.y;C().setPristine(Object.assign(L,{x:x0,y:y0}),q,x0+bx,y0+by,b.w,b.h);
    }
  }
  L.x=x0;L.y=y0;L.rot=rot;if(L.pristine){L.pristine.lx=x0;L.pristine.ly=y0}
  if(o.frame)L.frame=Object.assign({},o.frame,{x:(d.flip?w0-o.frame.x-o.frame.w:o.frame.x)*fx,y:(d.flipV?h0-o.frame.y-o.frame.h:o.frame.y)*fy,w:o.frame.w*fx,h:o.frame.h*fy});
  if(L.sym)L.symK=[(o.symK?o.symK[0]:1)*fx*(d.flip?-1:1),(o.symK?o.symK[1]:1)*fy*(d.flipV?-1:1)];
  if(L.puppet&&L.canvas!==o.canvas)L.puppet=null;
}
/* The box round a set of layers: turned with the layer when there is just one. */
function leavesOf(targets){const out=[];const w=(L)=>{if(isG(L))(L.children||[]).forEach(w);else out.push(L)};targets.forEach(w);return out}
function docBox(o){const b=o.box;if(!b)return null;const M=placeOf(o),P=[[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]].map(p=>pt(M,p[0],p[1])),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y}}
function session(targets){
  targets=(targets||[]).filter(Boolean);const base=leavesOf(targets).filter(L=>!L.adj||L.mask).map(capture),shown=base.filter(o=>o.box);
  if(!shown.length)return null;
  let bb,rot=0;
  if(shown.length===1){const o=shown[0],b=o.box,c=pt(placeOf(o),b.x+b.w/2,b.y+b.h/2);rot=o.rot;bb={x:c[0]-b.w/2,y:c[1]-b.h/2,w:b.w,h:b.h}}
  else{const B=shown.map(docBox),x=Math.min(...B.map(b=>b.x)),y=Math.min(...B.map(b=>b.y));bb={x,y,w:Math.max(...B.map(b=>b.x+b.w))-x,h:Math.max(...B.map(b=>b.y+b.h))-y}}
  // a folder's own mask goes along too
  const gm=[];(function w(a){for(const L of a)if(isG(L)){if(L.mask&&linked(L))gm.push({L,mask:L.mask});w(L.children||[])}})(targets);
  // turned folders keep their own turn about their box, which moves with the layers: bake it into the children first
  const s={targets,base,bb,rot,T:[1,0,0,1,0,0],
    apply(T,final){s.T=T;for(const o of base)put(o,T,!!final);for(const o of gm)o.L.mask=underT(o,'mask',T)},
    cancel(){for(const o of base)restore(o);for(const o of gm)o.L.mask=o.mask},
    commit(label){for(const o of base)put(o,s.T,true);const xf=frameMaps(s);
      try{window.SupAnim&&window.SupAnim.seen&&window.SupAnim.seen()}catch(e){}try{if(window.SupRig)for(const o of base)window.SupRig.rebind(o.L)}catch(e){}
      try{if(window.SupActions&&!/^Flip/.test(label||'')){const T=s.T,x=bb.x+bb.w/2,y=bb.y+bb.h/2;window.SupActions.note({k:'xf',m:T.slice(0,4),x:T[0]*x+T[2]*y+T[4]-x,y:T[1]*x+T[3]*y+T[5]-y})}}catch(e){}
      if(label!==null)C().pushHistory(label||'Free transform',xf);return true},
    // the layers' picture without effects, cut to the box, for perspective and warp
    picture(o,box){const c=C().mkCanvas(Math.max(1,Math.round(box.w)),Math.max(1,Math.round(box.h))),g=c.getContext('2d'),K=o.work,M=placeOf(K),src=K.P&&K.P.canvas?K.P:null;g.imageSmoothingQuality='high';
      const R=rot?about(-rot,box.x+box.w/2,box.y+box.h/2):[1,0,0,1,0,0],Q=mul([c.width/box.w,0,0,c.height/box.h,-box.x*c.width/box.w,-box.y*c.height/box.h],mul(R,M));g.setTransform(...Q);
      if(src)g.drawImage(src.canvas,src.x-K.x,src.y-K.y,src.w,src.h);else g.drawImage(K.canvas,0,0);return c}
  };
  return s;
}
/* Pixels are shared by all animation frames, but every frame has its own place for the layer. When the picture changed
   size, move the stored places so the drawing's middle stays where that frame had it. */
function frameMaps(s){
  const A=S().anim;if(!A||!A.frames||!A.frames.length)return null;const fr=[];
  for(const o of s.base){const L=o.L;if(!o.box||(L.canvas===o.canvas&&!o.vector&&!o.textSpec))continue;const nb=innerBox(L);if(!nb)continue;
    for(const f of window.SupAnim&&window.SupAnim.states?window.SupAnim.states():A.frames){const p=f.props&&f.props[L.id];if(!p||p.x==null)continue;const r=+p.rot||0,c=pt(placeOf({canvas:o.canvas,x:+p.x,y:+p.y,rot:r}),o.box.x+o.box.w/2,o.box.y+o.box.h/2),n=pt(placeOf({canvas:L.canvas,x:0,y:0,rot:r}),nb.x+nb.w/2,nb.y+nb.h/2);
      const dx=c[0]-n[0]-p.x,dy=c[1]-n[1]-p.y;if(Math.abs(dx)<0.01&&Math.abs(dy)<0.01)continue;fr.push({f,id:L.id,dx,dy});p.x=Math.round((p.x+dx)*100)/100;p.y=Math.round((p.y+dy)*100)/100}}
  try{fr.length&&window.SupAnim&&window.SupAnim.bump&&window.SupAnim.bump()}catch(e){}
  return fr.length?{fr}:null;
}
/* one-shot helpers */
function run(targets,T,label){const s=session(targets);if(!s)return false;s.apply(T);s.commit(label);C().render();return true}
function flip(targets,horiz){const s=session(targets);if(!s)return false;const cx=s.bb.x+s.bb.w/2,cy=s.bb.y+s.bb.h/2;s.apply(horiz?[-1,0,0,1,2*cx,0]:[1,0,0,-1,0,2*cy]);s.commit(horiz?'Flip horizontal':'Flip vertical');C().render();return true}
function turn(targets,deg){const s=session(targets);if(!s)return false;s.apply(about(deg,s.bb.x+s.bb.w/2,s.bb.y+s.bb.h/2));s.commit('Rotate '+deg+'°');C().render();return true}
window.SupLayerXf={session,run,flip,turn,mul,inv,about,split,placeOf,leavesOf,docBox,innerBox,capture};
})();
