/* Supreme animation — frame timeline, docked bottom panel.
   Classic script (shares globals with the other supreme-*.js files).

   Model (v2): S.anim = {v:2, frames:[{name, delay, vis:{id:bool}, props:{id:{x,y,op,rot}}}],
   cur, loop:'loop'|'pingpong'|'once', onion, onionN, onionOp, record}
   - A frame stores each layer's visibility AND its position / opacity / rotation,
     so layers can move, fade and turn between frames (Photoshop frame model).
   - Pixels are shared by all frames. Painting changes the layer in every frame.
   - With "Record" on (default), moving / hiding / fading a layer while the
     timeline is open updates only the selected frame.
   - Tween generates in-between frames (position, opacity, rotation, fades).
   - Thumbnails are cached and playback only redraws what changes.
   - Saved inside project files (ids remapped on open).
   Exposes window.SupAnim = {open, play, toggle, isOpen, refreshLive, fromLayers,
   toLayers, captureFrame, renderFrameTo, exportState, importState, reset}. */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup;
const T=(s)=>{try{return window.SupI18n?window.SupI18n.T(s):s}catch(e){return s}};
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ---------------- state ---------------- */
function anim(){
  const st=S();
  if(!st.anim)st.anim={v:2,frames:[],cur:0,loop:'loop',onion:false,onionN:1,onionOp:0.3,record:true};
  const A=st.anim;
  if(!A.loop)A.loop='loop';
  if(!A.onionN)A.onionN=1;
  if(A.onionOp==null)A.onionOp=0.3;
  if(A.record==null)A.record=true;
  if(!Array.isArray(A.frames))A.frames=[];
  for(const f of A.frames){if(!f.vis)f.vis={};if(!f.props)f.props={};if(!(+f.delay>0))f.delay=0.1}
  A.cur=clamp(A.cur|0,0,Math.max(0,A.frames.length-1));
  return A;
}
function items(){ // every layer and folder, depth-first
  const out=[];
  const walk=(arr)=>{for(const L of (arr||[])){out.push(L);if(L.type==='group')walk(L.children)}};
  try{walk(S().layers)}catch(e){}
  return out;
}
const isGroup=(L)=>L&&L.type==='group';
function liveState(){
  const vis={},props={};
  for(const L of items()){
    vis[L.id]=L.visible!==false;
    props[L.id]=isGroup(L)
      ?{op:(L.opacity==null?1:+L.opacity)}
      :{x:+L.x||0,y:+L.y||0,op:(L.opacity==null?1:+L.opacity),rot:+L.rot||0};
    if(L.puppet&&window.SupRig){const pn=window.SupRig.pinsOf(L);if(pn)props[L.id].pins=pn}
    if(L._an)props[L.id].an=JSON.parse(JSON.stringify(L._an)); // size, blur, uncovering and letters from the layer timeline
  }
  const out={vis,props};
  try{const pose=window.SupRig&&window.SupRig.getPose();if(pose)out.pose=pose}catch(e){}
  if(S().anim&&S().anim.camOn&&S().cam)out.cam=Object.assign({},S().cam);
  return out;
}
// put a frame's state onto the live layers (no render)
function applyState(f){
  for(const L of items()){
    if(f.vis[L.id]!==undefined)L.visible=!!f.vis[L.id];
    else if(!isGroup(L))L.visible=false; // layers made after this frame stay hidden in it
    const p=f.props&&f.props[L.id];
    if(p){
      if(p.op!=null)L.opacity=clamp(+p.op,0,1);
      if(!isGroup(L)){if(p.x!=null)L.x=+p.x;if(p.y!=null)L.y=+p.y;if(p.rot!=null)L.rot=+p.rot}
      if(p.pins&&L.puppet&&window.SupRig)try{window.SupRig.setPins(L,p.pins)}catch(e){}
      if(p.an)L._an=p.an;else if(L._an)delete L._an;
    }else if(L._an)delete L._an;
  }
  if(f.pose&&window.SupRig)try{window.SupRig.setPose(f.pose)}catch(e){}
  if(f.cam)S().cam=Object.assign({},f.cam);
}
function restoreLive(st){
  for(const L of items()){
    if(st.vis[L.id]===undefined)continue; // created since: leave as it is
    L.visible=!!st.vis[L.id];const p=st.props[L.id];if(p&&p.an)L._an=p.an;else if(L._an)delete L._an;
    if(p){if(p.op!=null)L.opacity=p.op;if(!isGroup(L)){if(p.x!=null)L.x=p.x;if(p.y!=null)L.y=p.y;if(p.rot!=null)L.rot=p.rot}
      if(p.pins&&L.puppet&&window.SupRig)try{window.SupRig.setPins(L,p.pins)}catch(e){}}
  }
  if(st.pose&&window.SupRig)try{window.SupRig.setPose(st.pose)}catch(e){}
  if(st.cam)S().cam=Object.assign({},st.cam);
}

/* ---------------- guarded side effects ---------------- */
let applying=0;           // >0 while we change layers ourselves (don't record)
let contentVer=0;         // bumps on any committed edit → invalidates thumbnails
const thumbCache=new Map();
/* What a frame shows, as words: only the layers that are visible in it, with the versions of their pictures. Drawing on one frame
   leaves the thumbnails of all others as they are. */
const looks=(L)=>{const V=C().verOf;return L.id+(isGroup(L)?'g':':'+V(L.canvas)+','+L.canvas.width+(L.fill==null||L.fill===1?'':'f'+L.fill)+(L.fx&&Object.keys(L.fx).length?JSON.stringify(L.fx):'')+(L.mods&&L.mods.length?JSON.stringify(L.mods):'')+(L.adj?JSON.stringify(L.adj):''))+(L.mask?'m'+V(L.mask)+','+L.maskDensity+','+L.maskFeather:'')+(L.blend||'')+(L.clip?'c':'')};
let words=null;function told(){if(words)return words;words=items().map(L=>[L,looks(L)]);Promise.resolve().then(()=>{words=null});return words}
function frameKey(f,w,h){let s=contentVer+'|'+w+'x'+h;const i=window.SupFilm?anim().frames.indexOf(f):-1;for(const [L,k] of told())if(f.vis[L.id])s+='|'+k+(f.props[L.id]?JSON.stringify(f.props[L.id]):'')+(L.film&&i>=0?'#'+window.SupFilm.frameOf(L,i):'');return s+(f.pose?JSON.stringify(f.pose):'')+(anim().camOn&&f.cam?JSON.stringify(f.cam):'')}
function showFrame(i,light){
  const A=anim(),f=A.frames[i];if(!f)return;
  applying++;
  try{applyState(f);if(window.SupFilm)window.SupFilm.toFrame(i);C().invalidateFlat();C().render()}catch(e){}
  // the Layers panel is rebuilt only when not playing (it is slow and nobody reads it mid-play)
  if(!light)try{if(typeof window.__tlOrigRefreshLayers==='function')window.__tlOrigRefreshLayers()}catch(e){}
  applying--;
}
// render frame i into canvas tc (any size) without disturbing the live view
function renderFrameTo(i,tc){
  const A=anim(),f=A.frames[i];if(!f||!tc)return false;
  const F=window.SupFilm&&window.SupFilm.used().length?window.SupFilm:null;if(!F)return renderStateTo(f,tc);
  const here=F.now(i),r=renderStateTo(f,tc);F.now(A.cur);return r&&here;
}
function renderStateTo(f,tc){
  const live=liveState();
  applying++;
  try{
    applyState(f);
    const flat=C().getFlatCanvas();
    const g=tc.getContext('2d');
    g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';
    g.clearRect(0,0,tc.width,tc.height);g.imageSmoothingQuality='high';
    const cam=anim().camOn&&f.cam;
    if(cam){ // look through the camera: centre (x,y), zoom z, roll r°
      const W=S().docW,H=S().docH;
      g.translate(tc.width/2,tc.height/2);g.scale(tc.width/W*(+cam.z||1),tc.height/H*(+cam.z||1));g.rotate(-(+cam.r||0)*Math.PI/180);g.translate(-(+cam.x),-(+cam.y));
      g.drawImage(flat,0,0);
    }else g.drawImage(flat,0,0,tc.width,tc.height);
    g.restore();
    return true;
  }catch(e){return false}
  finally{restoreLive(live);applying--}
}
/* for saving: films and the filters of plugins may need a moment until a frame is complete */
async function wholeFrame(i,tc){if(window.SupFilm)await window.SupFilm.readyAt(i);const P=window.SupPlug;if(P&&P.inUse())return P.sure(()=>renderFrameTo(i,tc));return renderFrameTo(i,tc)}
function frameImage(i,w,h){ // cached render of frame i at w×h
  const A=anim(),f=A.frames[i];if(!f)return null;
  const k=frameKey(f,w,h);
  let c=thumbCache.get(k);
  if(!c){
    c=document.createElement('canvas');c.width=w;c.height=h;
    if(!renderFrameTo(i,c))return null;
    if(thumbCache.size>600)thumbCache.clear();
    thumbCache.set(k,c);
  }
  oldPic.set(f,c);return c;
}
/* Thumbnails that are not ready are drawn a few at a time, the ones in view first; until then the old one stays. */
const oldPic=new WeakMap();let todo=[],pumping=0;
function pump(){if(pumping)return;pumping=requestAnimationFrame(()=>{pumping=0;if(!panelOpen||playing||!todo.length)return;if(window.SupTools&&window.SupTools._drawing&&window.SupTools._drawing()){pump();return}const s=$('#tlStrip'),l=s?s.scrollLeft-200:0,r=s?l+s.clientWidth+400:0,t0=performance.now();todo.sort((p,q)=>(p.d.offsetLeft<l||p.d.offsetLeft>r)-(q.d.offsetLeft<l||q.d.offsetLeft>r));let again=false;
  while(todo.length&&performance.now()-t0<14){const q=todo.shift();if(!q.c.isConnected)continue;const im=frameImage(q.i,q.c.width,q.c.height);if(im){const g=q.c.getContext('2d');g.clearRect(0,0,q.c.width,q.c.height);g.drawImage(im,0,0)}else if((q.n=(q.n||0)+1)<60){todo.push(q);again=true;break}}
  if(todo.length)again?setTimeout(pump,60):pump()})}

/* ---------------- frame operations ---------------- */
const lastDelay=()=>{const A=anim();return A.frames.length?A.frames[A.frames.length-1].delay:0.1};
function newFrame(name,st,delay){const f={name,delay:delay||lastDelay(),vis:st.vis,props:st.props};if(st.pose)f.pose=st.pose;if(st.cam)f.cam=st.cam;return f}
function captureFrame(delay){
  const A=anim();
  A.frames.splice(A.frames.length?A.cur+1:0,0,newFrame('Frame '+(A.frames.length+1),liveState(),delay));
  A.cur=A.frames.length===1?0:A.cur+1;
  renumber();
}
function captureBlank(){
  const A=anim(),st=liveState();
  for(const id in st.vis)st.vis[id]=false;
  for(const L of items())if(isGroup(L))st.vis[L.id]=true;
  A.frames.splice(A.frames.length?A.cur+1:0,0,newFrame('Frame',st));
  A.cur=A.frames.length===1?0:A.cur+1;
  renumber();
}
function renumber(){ // only auto names ("Frame N") are renumbered
  anim().frames.forEach((f,i)=>{if(/^Frame( \d+)?$/.test(f.name||'Frame'))f.name='Frame '+(i+1)});
}
function fromLayers(){
  const A=anim(),leaves=items().filter(L=>!isGroup(L));
  if(!leaves.length){toast('No layers');return 0}
  const base=liveState();
  A.frames=leaves.map(L=>{
    const vis={};for(const o of items())vis[o.id]=isGroup(o)?true:(o.id===L.id);
    return {name:L.name,delay:0.1,vis,props:JSON.parse(JSON.stringify(base.props))};
  });
  A.cur=0;
  return A.frames.length;
}
const makeFromLayers=()=>{let n=0;change('Frames from layers',()=>(n=fromLayers())>0);toast(n?n+' frames from layers':'No layers')};
function toLayers(){
  const A=anim();
  if(!A.frames.length){toast('No frames');return 0}
  const w=S().docW,h=S().docH,made=[];
  for(let i=0;i<A.frames.length;i++){
    const tc=document.createElement('canvas');tc.width=w;tc.height=h;
    if(renderFrameTo(i,tc))made.push([A.frames[i].name||('Frame '+(i+1)),tc]);
  }
  applying++;
  try{for(const [nm,c] of made)C().addLayer(nm,c)}catch(e){}
  applying--;
  if(made.length){C().pushHistory('Animation frames to layers');try{refreshLayersUI()}catch(e){}}
  return made.length;
}
const ease={
  linear:t=>t,
  inout:t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,
  in:t=>t*t,
  out:t=>1-(1-t)*(1-t),
  sine:t=>-(Math.cos(Math.PI*t)-1)/2,
  back:t=>{const c1=1.70158,c2=c1*1.525;return t<.5?(Math.pow(2*t,2)*((c2+1)*2*t-c2))/2:(Math.pow(2*t-2,2)*((c2+1)*(t*2-2)+c2)+2)/2},
  bounce:t=>{const f=(x)=>{const n=7.5625,d=2.75;if(x<1/d)return n*x*x;if(x<2/d)return n*(x-=1.5/d)*x+.75;if(x<2.5/d)return n*(x-=2.25/d)*x+.9375;return n*(x-=2.625/d)*x+.984375};return f(t)},
  elastic:t=>t===0||t===1?t:Math.pow(2,-10*t)*Math.sin((t*10-.75)*(2*Math.PI)/3)+1,
};
// insert n frames between frame i and i+1 (or the last→first when wrap)
function tween(i,n,curve){
  const A=anim();
  if(A.frames.length<2){toast('Need two frames to tween');return 0}
  const a=A.frames[i],bIdx=(i+1)%A.frames.length,b=A.frames[bIdx];
  if(!a||!b||i===bIdx)return 0;
  const ef=ease[curve]||ease.linear,out=[];
  const ids=new Set([...Object.keys(a.vis),...Object.keys(b.vis)]);
  for(let k=1;k<=n;k++){
    const t=ef(k/(n+1)),vis={},props={};
    for(const id of ids){
      const va=!!a.vis[id],vb=!!b.vis[id];
      const pa=a.props[id]||b.props[id]||{},pb=b.props[id]||a.props[id]||{};
      const lerp=(p,q,d)=>{p=p==null?d:+p;q=q==null?d:+q;return p+(q-p)*t};
      let op=lerp(pa.op,pb.op,1);
      if(va&&!vb)op=(pa.op==null?1:+pa.op)*(1-t);      // fade out
      else if(!va&&vb)op=(pb.op==null?1:+pb.op)*t;     // fade in
      vis[id]=va||vb;
      props[id]={op:clamp(op,0,1)};
      if(pa.x!=null||pb.x!=null){
        props[id].x=Math.round(lerp(pa.x,pb.x,0)*100)/100;
        props[id].y=Math.round(lerp(pa.y,pb.y,0)*100)/100;
        props[id].rot=Math.round(lerp(pa.rot,pb.rot,0)*100)/100;
      }
      if(pa.pins&&pb.pins&&pa.pins.length===pb.pins.length)props[id].pins=pa.pins.map((q,j)=>[Math.round((q[0]+(pb.pins[j][0]-q[0])*t)*100)/100,Math.round((q[1]+(pb.pins[j][1]-q[1])*t)*100)/100]);
      else if(pa.pins)props[id].pins=pa.pins.map(q=>q.slice());
    }
    const fr={name:'Frame',delay:a.delay,vis,props};
    // rigged layers swing along their bones (arcs), not in straight lines
    if(a.pose&&b.pose&&window.SupRig){try{const R=window.SupRig;fr.pose=R.lerpPose(a.pose,b.pose,t);const pp=R.propsForPose(fr.pose);for(const id in pp)if(props[id])Object.assign(props[id],pp[id])}catch(e){}}
    if(a.cam&&b.cam){const l=(k)=>(+a.cam[k])+((+b.cam[k])-(+a.cam[k]))*t;fr.cam={x:l('x'),y:l('y'),z:l('z'),r:l('r')}}
    out.push(fr);
  }
  A.frames.splice(i+1,0,...out);
  renumber();
  return out.length;
}
// frame order used for playback/export, honouring the loop mode
function sequence(){
  const A=anim(),n=A.frames.length,s=[];
  for(let i=0;i<n;i++)s.push(i);
  if(A.loop==='pingpong')for(let i=n-2;i>=1;i--)s.push(i);
  return s;
}

/* ---- keep recorded frames in sync with edits made on the canvas ---- */
let lastSeen={}; // id -> {c:canvas,x,y,w,h}
const states=()=>{const A=S().anim,F=A&&A.frames||[];return panelOpen&&preOpen?F.concat([preOpen]):F}; // everything that knows places of layers: the frames, and how the layers were before the timeline was opened
function noticeBakes(){
  // painting can "bake" a moved layer's offset into its pixels (offset → 0).
  // Shift that layer's stored positions in every frame by the same amount.
  const A=S().anim;if(!A||!A.frames)return;
  for(const L of items()){
    if(isGroup(L))continue;
    const o=lastSeen[L.id];
    if(o&&o.c!==L.canvas&&(+L.x||0)===0&&(+L.y||0)===0&&(o.x||o.y)){
      const grownToDoc=L.canvas.width===S().docW&&L.canvas.height===S().docH&&(o.w!==L.canvas.width||o.h!==L.canvas.height||o.x||o.y);
      if(grownToDoc)for(const f of states()){const p=f.props&&f.props[L.id];if(p&&p.x!=null){p.x-=o.x;p.y-=o.y}}
    }
    lastSeen[L.id]={c:L.canvas,x:+L.x||0,y:+L.y||0,w:L.canvas.width,h:L.canvas.height};
  }
}
// a layer's pixels were re-based (grown to the document, rotation baked in):
// move its stored position/rotation in every frame so it looks the same everywhere
function rebase(L,i){
  const A=S().anim;
  if(A&&A.frames){
    const nw=i.nw||S().docW,nh=i.nh||S().docH,Cx=nw/2,Cy=nh/2,dx=i.cx-((i.nx||0)+Cx),dy=i.cy-((i.ny||0)+Cy);
    for(const f of states()){const p=f.props&&f.props[L.id];if(!p||p.x==null)continue;
      const fx=p.x+i.w/2,fy=p.y+i.h/2,r=(+p.rot||0)-i.theta,a=r*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
      p.x=Math.round((fx-Cx-(dx*c-dy*s))*100)/100;p.y=Math.round((fy-Cy-(dx*s+dy*c))*100)/100;p.rot=Math.round(r*100)/100}
  }
  lastSeen[L.id]={c:L.canvas,x:+L.x||0,y:+L.y||0,w:L.canvas.width,h:L.canvas.height};
  contentVer++;
}
function seen(){for(const L of items())if(!isGroup(L))lastSeen[L.id]={c:L.canvas,x:+L.x||0,y:+L.y||0,w:L.canvas.width,h:L.canvas.height}}
function onEdit(pixels){
  if(tracksOn()){if(panelOpen&&!TU().isPlaying())TU().soon();return}
  if(applying)return;
  noticeBakes();
  if(!panelOpen||playing)return;
  take();
  scheduleRefresh();
}
// the layers as they are now go into the current frame
function take(all){const A=anim(),f=A.frames[A.cur];if(!f||!A.record&&!all)return;const st=liveState();f.vis=st.vis;f.props=st.props;if(st.pose)f.pose=st.pose;if(st.cam)f.cam=st.cam}

/* ---------------- undo ----------------
   Every step knows all frames. So making, deleting, timing and tweening them can be taken back, and going back never writes the look of
   one frame over another. Going to another frame is no step: undo and redo show the frame on which the change was made. */
let wrote=[],from=null,inStep=false;
function words4(){const F=S().anim.frames,old=wrote,out=F.map((f,i)=>{const t=JSON.stringify(f);for(const k of [i,i-1,i+1])if(old[k]===t)return old[k];return t});return wrote=old.length===out.length&&out.every((t,i)=>t===old[i])?old:out} // unchanged frames are kept only once
function snap(){
  const A=S().anim,at=from;from=null;if(!A||!Array.isArray(A.frames)||!A.frames.length)return null;
  const tr=tracksOn(),on=panelOpen&&!tr;if(!tr&&!applying){noticeBakes();if(on&&!playing)take()}
  return {w:words4(),cur:A.cur|0,at:at==null?A.cur|0:at,on,rest:on&&preOpen?JSON.stringify(preOpen):null,cam:!!A.camOn};
}
// what changed in the frames without being a step belongs to the step before
function amend(){
  const H=S().history,h=H&&H[S().hIndex];if(!h)return;const o=h.fr,s=snap()||{w:[],cur:0,at:0,cam:false};
  h.fr=o?Object.assign({},o,{w:s.w,cam:s.cam}):Object.assign(s,{on:false,rest:null});
}
/* A command that changes the frames themselves. fn does the work, false = nothing happened. merge: quick repeats become one step (ms). */
function change(label,fn,merge){
  stopPlay();const A=anim();amend();const at=A.cur;let r;inStep=true;try{r=fn(A)}finally{inStep=false}if(r===false)return false;
  const on=panelOpen&&!tracksOn();if(on)showFrame(anim().cur);
  from=at;try{if(merge)C().pushMerged(label,merge);else C().pushHistory(label)}finally{from=null}
  if(on)drawAll();return r;
}
// the same work asked for from outside (a script): no step of its own, so it belongs to the step before
const loose=(f)=>function(){const r=f.apply(null,arguments);if(!inStep)amend();return r};
// back in time: fr = what the step knew, at = the frame to show
function back(fr,at){
  const A=S().anim,open=panelOpen&&!tracksOn();if(playing){playing=false;cancelAnimationFrame(raf);raf=0;soundStop()}
  if(!fr){if(open&&A){preOpen=liveState();if(A.frames.length>1)applyState(A.frames[A.cur])}seen();return} // a step from before there was a timeline
  const a=anim(),had=new Map(),old=a.frames;for(const f of old){const t=JSON.stringify(f);(had.get(t)||had.set(t,[]).get(t)).push(f)}
  a.frames=fr.w.map((t,i)=>{const q=had.get(t);if(q&&q.length)return q.shift();const f=JSON.parse(t),o=old[i]&&oldPic.get(old[i]);if(o)oldPic.set(f,o);return f});wrote=fr.w;
  a.cur=clamp(at==null?fr.cur:at,0,Math.max(0,a.frames.length-1));a.camOn=fr.cam;
  if(!open){if(fr.on&&fr.rest&&a.frames.length>1)restoreLive(JSON.parse(fr.rest))}
  else if(!a.frames.length){preOpen=liveState();a.frames=[newFrame('Frame 1',liveState(),0.1)];a.cur=0}
  else{if(!fr.on)preOpen=liveState();else if(fr.rest)preOpen=JSON.parse(fr.rest);const f=a.frames[a.cur];if(!(fr.on&&a.cur===fr.cur))applyState(f);else if(f.cam)S().cam=Object.assign({},f.cam);if(window.SupFilm)try{window.SupFilm.toFrame(a.cur)}catch(e){}}
  seen();
}
let refreshQueued=false;
function scheduleRefresh(){
  if(refreshQueued)return;refreshQueued=true;
  requestAnimationFrame(()=>{refreshQueued=false;if(panelOpen&&!playing)drawAll()});
}
function hookEditor(){
  if(window.__tlHooked)return;window.__tlHooked=true;
  const wrap=(name,pixels)=>{
    const f=window[name];if(typeof f!=='function')return;
    if(name==='refreshLayersUI')window.__tlOrigRefreshLayers=f;
    window[name]=function(){const r=f.apply(this,arguments);try{onEdit(pixels)}catch(e){}return r};
  };
  wrap('refreshLayersUI',false);
  wrap('refreshHistUI',true);
}

/* ---------------- docked panel ---------------- */
/* Two timelines share this panel: a track for every layer (supreme-tracks.js, A.mode 'tracks') and frame by frame (everything in this file). */
const TR=()=>window.SupTracks,TU=()=>window.SupTracksUI,tracksOn=()=>{const A=S().anim;return !!(A&&A.mode==='tracks'&&TU())};
let preOpen=null,playing=false,panelOpen=false,dragIdx=-1,raf=0,seqPos=0,nextAt=0;
let prefs={thumb:260,loop:'loop',onionN:1,onionA:1,onionOp:0.3,tweenN:4,tweenEase:'inout',speed:1};
const spd=()=>Math.max(0.1,+prefs.speed||1);
try{const p=JSON.parse(localStorage.getItem('supTimeline')||'{}');if(p&&typeof p==='object'){prefs=Object.assign(prefs,p);if(!p.v2){prefs.thumb=260;prefs.v2=1}}}catch(e){}
function savePrefs(){try{localStorage.setItem('supTimeline',JSON.stringify(prefs))}catch(e){}}
const bar=()=>document.querySelector('#timelineBarEl');
const $=(s)=>document.querySelector(s);
const DELAYS=[['0.04','24 fps'],['0.0667','15 fps'],['0.0833','12 fps'],['0.1','0.1 s'],['0.2','0.2 s'],['0.5','0.5 s'],['1','1 s'],['2','2 s']];

function ensureBar(){
  if(bar())return bar();
  const st=document.createElement('style');
  st.textContent=`
#timelineBarEl{--tl-bg:#18181c;--tl-well:#111114;--tl-line:#2a2a31;--tl-dim:#8b8b96;--tl-hi:#ff7a1a;
  display:grid;grid-template-columns:232px minmax(0,1fr) 298px;gap:0;background:var(--tl-bg);border-top:1px solid #0c0c0f;height:236px;flex:none;overflow:hidden;font-size:11.5px;color:#d9d9e0}
#timelineBarEl[hidden]{display:none}
#timelineBarEl button{font:inherit}
#timelineBarEl .tl-col{display:flex;flex-direction:column;min-width:0;min-height:0;padding:10px;gap:8px}
#timelineBarEl .tl-col+.tl-col{border-left:1px solid var(--tl-line)}
#timelineBarEl .tl-label{font-size:10px;font-weight:700;letter-spacing:.9px;text-transform:uppercase;color:var(--tl-dim);display:flex;align-items:center;gap:8px;min-height:22px}
#timelineBarEl .tl-label .grow{flex:1}
#timelineBarEl .tl-prevBox{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:var(--tl-well);border:1px solid var(--tl-line);position:relative}
#timelineBarEl #tlPrev{max-width:100%;max-height:100%;display:block;background:repeating-conic-gradient(#34343b 0 25%,#28282e 0 50%) 0 0/12px 12px}
#timelineBarEl .tl-badge{position:absolute;left:6px;top:6px;background:#000a;color:#fff;font-size:10px;padding:1px 6px;font-variant-numeric:tabular-nums}
#timelineBarEl .tl-transport{display:flex;gap:4px}
#timelineBarEl .tb{background:#26262c;border:1px solid #34343c;color:#e8e8ee;height:30px;min-width:32px;padding:0 8px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:5px;white-space:nowrap}
#timelineBarEl .tb:hover{background:#30303a;border-color:#44444e}
#timelineBarEl .tb:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
#timelineBarEl .tb.play{flex:1;background:var(--acc);border-color:var(--acc);color:#fff;font-weight:700}
#timelineBarEl .tb.play:hover{filter:brightness(1.1)}
#timelineBarEl .tb.play.on{background:#3a3a44;border-color:#4a4a55}
#timelineBarEl .tb.on{background:#2c3a5e;border-color:var(--acc)}
#timelineBarEl .tb svg{width:14px;height:14px;fill:currentColor;flex:none}
#timelineBarEl .tb.sm{height:26px;min-width:0;padding:0 8px;font-size:11px}#timelineBarEl .tb.sm.i{width:28px;padding:0}#timelineBarEl .tb.i .ic{width:14px;height:14px}
body.lyDock:not(.lyFold) #timelineBarEl #tlLayers{display:none!important}
#timelineBarEl .tl-row .tb,#timelineBarEl .tl-row .tb.play{flex:0 0 auto}
#timelineBarEl .tl-row{row-gap:6px}
#timelineBarEl select,#timelineBarEl input[type=number]{background:var(--tl-well);border:1px solid #34343c;color:#e8e8ee;height:26px;padding:0 5px;font:inherit;font-size:11px}
#timelineBarEl input[type=number]{width:62px;font-variant-numeric:tabular-nums}
#timelineBarEl input[type=range]{accent-color:var(--acc)}
#timelineBarEl #tlStrip{flex:1;display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;padding:8px;background:var(--tl-well);border:1px solid var(--tl-line);min-height:0;align-items:flex-start;outline:none;scroll-snap-type:x proximity}
#timelineBarEl #tlStrip:focus-visible{border-color:var(--acc)}
#timelineBarEl .tl-fr{flex:none;background:#1f1f25;border:1px solid #303038;padding:4px;cursor:pointer;position:relative;scroll-snap-align:center;transition:transform .12s}
#timelineBarEl .tl-fr:hover{border-color:#4a4a55}
#timelineBarEl .tl-fr.cur{border-color:var(--tl-hi);box-shadow:0 0 0 1px var(--tl-hi)}
#timelineBarEl .tl-fr.dropBefore{box-shadow:-4px 0 0 var(--acc2)}
#timelineBarEl .tl-fr.dropAfter{box-shadow:4px 0 0 var(--acc2)}
#timelineBarEl .tl-fr canvas{display:block;background:repeating-conic-gradient(#34343b 0 25%,#28282e 0 50%) 0 0/8px 8px}
#timelineBarEl .tl-frFoot{display:flex;align-items:center;gap:4px;margin-top:4px;font-size:10px}
#timelineBarEl .tl-frNo{color:#fff;font-weight:700;font-variant-numeric:tabular-nums}
#timelineBarEl .tl-frNm{flex:1;color:var(--tl-dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
#timelineBarEl .tl-frNm input{width:100%;background:#0b0b0d;border:1px solid var(--acc);color:#fff;font-size:10px;padding:1px 3px}
#timelineBarEl .tl-frDl{color:var(--tl-dim);font-variant-numeric:tabular-nums;cursor:pointer;padding:0 2px}
#timelineBarEl .tl-frDl:hover{color:#fff;background:#ffffff14}
#timelineBarEl .tl-addFr{flex:none;align-self:stretch;width:54px;border:1px dashed #3a3a44;background:transparent;color:var(--tl-dim);cursor:pointer;font-size:22px}
#timelineBarEl .tl-addFr:hover{color:#fff;border-color:var(--acc)}
#timelineBarEl .tl-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
#timelineBarEl .tl-sec{display:flex;flex-direction:column;gap:6px;padding-bottom:8px;border-bottom:1px solid var(--tl-line)}
#timelineBarEl .tl-sec:last-child{border-bottom:0}
#timelineBarEl .tl-right{overflow-y:auto}
#timelineBarEl .tl-tabs{display:flex;flex-wrap:wrap;gap:0;border:1px solid #34343c}
#timelineBarEl .tl-tabs button{flex:1 1 auto;min-width:max-content;background:transparent;border:0;color:var(--tl-dim);padding:5px 5px;cursor:pointer;font-size:11px;font-weight:600;white-space:nowrap}
#timelineBarEl .tl-tabs button.on{background:#2a2a31;color:#fff}
#timelineBarEl .tl-pane{display:none;flex-direction:column;gap:8px}
#timelineBarEl .tl-pane.on{display:flex}
#timelineBarEl #tlLayers{display:flex;flex-direction:column;gap:1px;max-height:120px;overflow-y:auto}
#timelineBarEl .tl-lr{display:flex;align-items:center;gap:6px;padding:3px 4px;color:#d0d0d8;white-space:nowrap;overflow:hidden}
#timelineBarEl .tl-lr:hover{background:#ffffff0a}
#timelineBarEl .tl-lr.off{color:#5c5c66}
#timelineBarEl .tl-eye{background:transparent;border:0;cursor:pointer;width:22px;height:20px;padding:0;color:var(--acc2);flex:none;display:inline-flex;align-items:center;justify-content:center}
#timelineBarEl .tl-eye svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2}
#timelineBarEl .tl-lr.off .tl-eye{color:#4a4a55}
#timelineBarEl .tl-lnm{flex:1;overflow:hidden;text-overflow:ellipsis}
#timelineBarEl .tl-lop{color:var(--tl-dim);font-variant-numeric:tabular-nums;font-size:10px}
#timelineBarEl label.tl-ck{display:flex;align-items:center;gap:6px;cursor:pointer;color:#d0d0d8}
#timelineBarEl label.tl-ck input{accent-color:var(--acc)}
#timelineBarEl .tl-hint{color:var(--tl-dim);font-size:10.5px;line-height:1.35}
#timelineBarEl .tl-x{margin-left:auto;background:transparent;border:0;color:var(--tl-dim);cursor:pointer;width:24px;height:22px;font-size:14px}
#timelineBarEl .tl-x:hover{color:#fff;background:#ffffff18}
#timelineBarEl .tl-dur{color:#e8e8ee;font-variant-numeric:tabular-nums;font-weight:600;letter-spacing:0;text-transform:none}
@media (max-width:900px){#timelineBarEl{grid-template-columns:170px minmax(0,1fr) 210px}}
@media (max-width:640px){#timelineBarEl{grid-template-columns:1fr;height:auto;max-height:52vh;overflow-y:auto}
  #timelineBarEl .tl-col+.tl-col{border-left:0;border-top:1px solid var(--tl-line)}
  #timelineBarEl .tl-prevBox{height:110px;flex:none}#timelineBarEl #tlStrip{min-height:120px}}
@media (prefers-reduced-motion:reduce){#timelineBarEl .tl-fr{transition:none}}
.tlOnionCv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;mix-blend-mode:normal}
#timelineBarEl .tb .ic{width:13px;height:13px}`;
  document.head.appendChild(st);
  const ic={
    first:'<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    prev:'<svg viewBox="0 0 24 24"><path d="M18 5v14L7 12zM5 5h2v14H5z" transform="translate(1 0)"/></svg>',
    play:'<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8z"/></svg>',
    pause:'<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    next:'<svg viewBox="0 0 24 24"><path d="M6 5v14l11-7zM17 5h2v14h-2z"/></svg>',
    last:'<svg viewBox="0 0 24 24"><path d="M4 5v14l11-7zM16 5h2v14h-2z"/></svg>',
  };
  window.__tlIc=ic;
  const el=document.createElement('div');
  el.id='timelineBarEl';el.setAttribute('hidden','');el.setAttribute('role','region');el.setAttribute('aria-label','Animation timeline');
  el.innerHTML=`
<div class="tl-col">
  <div class="tl-label"><span>Preview</span><span class="grow"></span><span class="tl-dur" id="tlPos">0 / 0</span></div>
  <div class="tl-prevBox"><canvas id="tlPrev" width="200" height="110"></canvas><span class="tl-badge" id="tlFps"></span></div>
  <div class="tl-transport">
    <button class="tb" id="tlFirst" title="First frame (Home)" aria-label="First frame">${ic.first}</button>
    <button class="tb" id="tlPrevF" title="Previous frame (←)" aria-label="Previous frame">${ic.prev}</button>
    <button class="tb play" id="tlPlay" title="Play / pause (Space)" aria-label="Play">${ic.play}<span>Play</span></button>
    <button class="tb" id="tlNextF" title="Next frame (→)" aria-label="Next frame">${ic.next}</button>
    <button class="tb" id="tlLast" title="Last frame (End)" aria-label="Last frame">${ic.last}</button>
  </div>
</div>
<div class="tl-col">
  <div class="tl-label"><span class="tkSeg"><button id="tlToTk" title="A track for every layer: keys to drag, ready-made motions">Layers</button><button class="on" title="Frame by frame: draw every picture">Frames</button></span><span class="tl-dur" id="tlTotal"></span><span class="grow"></span>
    <select id="tlLoop" title="Playback mode"><option value="loop">Loop</option><option value="pingpong">Ping-pong</option><option value="once">Once</option></select>
    <select id="tlSpeed" title="Playback speed (preview only)"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option><option value="4">4×</option></select>
    <label class="tl-ck" title="Ghost the previous frames in the preview"><input type="checkbox" id="tlOnion"> Onion</label>
    <button class="tb sm" id="tlDopeBtn" title="Dope sheet: every layer against every frame">${window.ico?window.ico('table-2'):''}Dope sheet</button>
    <input type="range" id="tlZoom" min="48" max="320" step="8" title="Thumbnail size" style="width:80px" aria-label="Thumbnail size">
    <button class="tl-x" id="tlClose" title="Close timeline" aria-label="Close timeline">${window.ico('x')}</button>
  </div>
  <div id="tlDope" hidden></div>
  <div id="tlStrip" tabindex="0" title="Click to select · double-click a name to rename · click a delay to change it · drag to reorder · Space / ← → / Delete"></div>
</div>
<div class="tl-col tl-right">
  <div class="tl-tabs" role="tablist">
    <button class="on" data-tab="frame">Frame</button><button data-tab="tween">Tween</button><button data-tab="cam">Camera</button><button data-tab="lip">Lip sync</button><button data-tab="export">Export</button>
  </div>
  <div class="tl-pane on" data-pane="frame">
    <div class="tl-row">
      <button class="tb sm" id="tlAdd" title="Duplicate this frame after it (F6)">+ Frame</button>
      <button class="tb sm play" id="tlDraw" title="New frame with its own empty drawing layer — for frame-by-frame animation (F7)">${window.ico?window.ico('pen-line'):''}Draw frame</button>
      <button class="tb sm i" id="tlBlank" title="New empty frame" aria-label="New empty frame">${window.ico?window.ico('square-dashed'):'Blank'}</button>
      <button class="tb sm i" id="tlDel" title="Delete frame (Delete)" aria-label="Delete frame">${window.ico?window.ico('trash-2'):'Delete'}</button>
      <button class="tb sm i" id="tlRev" title="Reverse frame order" aria-label="Reverse frame order">${window.ico?window.ico('arrow-left-right'):'Reverse'}</button>
    </div>
    <div class="tl-row">Delay <select id="tlDelaySel" title="Delay presets"></select>
      <input type="number" id="tlDelay" min="0.01" max="10" step="0.01" aria-label="Delay in seconds">
      <button class="tb sm" id="tlDelayAll" title="Use this delay for every frame">All</button></div>
    <label class="tl-ck" title="Painting, erasing and other pixel tools change only the selected frame (the frame gets its own copy of the layer the first time)"><input type="checkbox" id="tlPerFrame"> Draw only on this frame</label>
    <label class="tl-ck" title="Moving, hiding or fading a layer updates only the selected frame"><input type="checkbox" id="tlRec"> Record layer changes to this frame</label>
    <div id="tlLayers" aria-label="Layers in this frame"></div>
  </div>
  <div class="tl-pane" data-pane="tween">
    <div class="tl-hint">Adds frames between the selected frame and the next one, blending position, opacity and rotation. Layers that appear or disappear fade.</div>
    <div class="tl-row">Frames <input type="number" id="tlTwN" min="1" max="60" step="1">
      <select id="tlTwE"><option value="linear">Linear</option><option value="inout">Ease in-out</option><option value="in">Ease in</option><option value="out">Ease out</option><option value="sine">Sine (gentle)</option><option value="back">Back (overshoot)</option><option value="bounce">Bounce</option><option value="elastic">Elastic</option></select></div>
    <div class="tl-row"><button class="tb sm play" id="tlTween">Tween to next frame</button></div>
    <div id="tlPathPane"></div>
    <div class="tl-hint" style="margin-top:4px">Onion skin (turn on with “Onion” above): earlier frames show red, later frames green, right on the canvas.</div>
    <div class="tl-row">Before <select id="tlOnionN"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select>
      After <select id="tlOnionA"><option value="0">0</option><option value="1">1</option><option value="2">2</option><option value="3">3</option></select>
      <input type="range" id="tlOnionOp" min="10" max="80" step="5" style="flex:1;min-width:60px" aria-label="Onion opacity"></div>
  </div>
  <div class="tl-pane" data-pane="cam"><div id="tlCamPane"></div></div>
  <div class="tl-pane" data-pane="lip"><div id="tlLipPane"></div></div>
  <div class="tl-pane" data-pane="export">
    <div class="tl-row">Size <select id="tlScale"><option value="0.25">25%</option><option value="0.5">50%</option><option value="1" selected>100%</option></select></div>
    <div class="tl-row">
      <button class="tb sm play" id="tlGIF" title="Animated GIF (keeps transparency)">GIF</button>
      <button class="tb sm" id="tlVid" title="Video, clear video, pictures: choose size and quality">Video…</button>
      <button class="tb sm" id="tlStripB" title="Sprite sheet PNG">Sprite sheet</button>
      <button class="tb sm" id="tlHtml" title="A web page that plays the animation (with sound) in any browser">HTML5</button>
    </div>
    <div class="tl-row">${window.ico?window.ico('music'):''}<span id="tlSndName" class="tl-hint" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">No sound</span>
      <button class="tb sm" id="tlSnd" title="Add a sound track (plays with the animation and goes into video and HTML5 export)">Add sound…</button>
      <button class="tb sm" id="tlSndX" title="Remove sound" aria-label="Remove sound" hidden>${window.ico?window.ico('x'):''}</button></div>
    <div class="tl-row">
      <button class="tb sm" id="tlFromLay" title="Replace frames: one frame per layer">Frames from layers</button>
      <button class="tb sm" id="tlToLay" title="Bake each frame into a new layer">Frames to layers</button>
    </div>
    <div class="tl-hint" id="tlExpInfo"></div>
  </div>
</div>`;
  const anchor=$('#toolBarEl');
  if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(el,anchor);
  else document.body.appendChild(el);
  wireBar(el);
  return el;
}

function cur(){const A=anim();return A.frames[A.cur]}
function selectFrame(i){
  const A=anim();if(!A.frames.length)return;
  A.cur=clamp(i,0,A.frames.length-1);
  showFrame(A.cur);drawAll();
}
function prevSize(){
  const box=document.querySelector('#timelineBarEl .tl-prevBox');
  const bw=box?Math.max(60,box.clientWidth-2):200,bh=box?Math.max(40,box.clientHeight-2):110;
  const s=Math.min(bw/S().docW,bh/S().docH);
  return [Math.max(1,Math.round(S().docW*s)),Math.max(1,Math.round(S().docH*s))];
}
function drawPreview(){
  const A=anim(),cv=$('#tlPrev');
  if(!cv||!panelOpen)return;
  const [w,h]=prevSize(),dpr=Math.min(2,window.devicePixelRatio||1);
  const W=Math.round(w*dpr),H=Math.round(h*dpr);
  if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
  cv.style.width=w+'px';cv.style.height=h+'px';
  const g=cv.getContext('2d');g.clearRect(0,0,W,H);
  if(!A.frames.length){g.fillStyle='#888';g.font=(12*dpr)+'px sans-serif';g.textAlign='center';g.fillText('No frames',W/2,H/2);return}
  if(A.onion&&A.frames.length>1&&!playing){
    const n=clamp(A.onionN==null?1:A.onionN|0,0,3);
    for(let k=n;k>=1;k--){
      const idx=((A.cur-k)%A.frames.length+A.frames.length)%A.frames.length;
      const im=frameImage(idx,W,H);if(!im)continue;
      g.save();g.globalAlpha=Math.max(0.05,A.onionOp*(1-(k-1)/n));g.drawImage(im,0,0);g.restore();
    }
    g.save();g.globalAlpha=0.999;
  }
  const im=frameImage(A.cur,W,H);if(im)g.drawImage(im,0,0);
  if(A.onion&&A.frames.length>1&&!playing)g.restore();
}
function thumbSize(){
  // fill the strip's height; the size slider can only make thumbnails smaller
  const strip=$('#tlStrip'),avail=strip?Math.max(40,strip.clientHeight-16-24-12):120;
  const byH=Math.round(avail*S().docW/S().docH);
  const w=Math.max(40,Math.min(prefs.thumb|0||260,byH,320));
  return [w,Math.max(1,Math.round(w*S().docH/S().docW))];
}
function drawStrip(){
  const A=anim(),strip=$('#tlStrip');
  if(!strip||!panelOpen)return;
  const keep=strip.scrollLeft;
  const [tw,th]=thumbSize(),dpr=Math.min(2,window.devicePixelRatio||1);
  const frag=document.createDocumentFragment();todo=[];
  A.frames.forEach((f,i)=>{
    const d=document.createElement('div');
    d.className='tl-fr'+(i===A.cur?' cur':'');d.draggable=true;d.dataset.i=i;
    d.setAttribute('role','button');d.setAttribute('aria-label','Frame '+(i+1));
    const c=document.createElement('canvas');c.width=Math.round(tw*dpr);c.height=Math.round(th*dpr);c.style.width=tw+'px';c.style.height=th+'px';
    const im=thumbCache.get(frameKey(f,c.width,c.height));if(im)c.getContext('2d').drawImage(im,0,0);else{const o=oldPic.get(f);if(o)c.getContext('2d').drawImage(o,0,0,c.width,c.height);todo.push({i,c,d})}
    d.appendChild(c);
    const foot=document.createElement('div');foot.className='tl-frFoot';foot.style.width=tw+'px';
    const no=document.createElement('span');no.className='tl-frNo';no.textContent=i+1;
    const nm=document.createElement('span');nm.className='tl-frNm';
    nm.textContent=/^Frame \d+$/.test(f.name)?'':f.name;nm.title='Double-click to rename';
    nm.ondblclick=(e)=>{e.stopPropagation();renameFrame(i,nm)};
    no.ondblclick=nm.ondblclick;
    const dl=document.createElement('span');dl.className='tl-frDl';dl.textContent=fmtDelay(f.delay);dl.title='Click to change delay';
    dl.onclick=(e)=>{e.stopPropagation();if(playing)stopPlay();selectFrame(i);const x=$('#tlDelay');if(x){x.focus();x.select()}};
    foot.append(no,nm,dl);d.appendChild(foot);
    d.onclick=()=>{if(playing)stopPlay();selectFrame(i);strip.focus({preventScroll:true})};
    d.ondragstart=(e)=>{dragIdx=i;try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i))}catch(_){}};
    d.ondragover=(e)=>{if(dragIdx<0||dragIdx===i)return;e.preventDefault();
      const r=d.getBoundingClientRect(),after=(e.clientX-r.left)>r.width/2;
      d.classList.toggle('dropBefore',!after);d.classList.toggle('dropAfter',after);d._after=after};
    d.ondragleave=()=>d.classList.remove('dropBefore','dropAfter');
    d.ondrop=(e)=>{e.preventDefault();e.stopPropagation();moveFrame(dragIdx,i,d._after);dragIdx=-1};
    d.ondragend=()=>{dragIdx=-1;strip.querySelectorAll('.tl-fr').forEach(x=>x.classList.remove('dropBefore','dropAfter'))};
    frag.appendChild(d);
  });
  const add=document.createElement('button');add.className='tl-addFr';add.innerHTML=window.ico('plus');add.title='Add frame (duplicate of the selected one)';add.setAttribute('aria-label','Add frame');
  add.onclick=(e)=>{e.stopPropagation();addFrame()};
  frag.appendChild(add);
  strip.replaceChildren(frag);
  strip.scrollLeft=keep;
  revealCur();if(todo.length)pump();
}
function revealCur(){
  const strip=$('#tlStrip'),A=anim();if(!strip)return;
  const sel=strip.children[A.cur];if(!sel)return;
  const l=sel.offsetLeft-strip.offsetLeft,r=l+sel.offsetWidth;
  if(l<strip.scrollLeft)strip.scrollLeft=l-8;
  else if(r>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=r-strip.clientWidth+8;
}
function markCur(){ // cheap highlight update (used during playback)
  const strip=$('#tlStrip'),A=anim();if(!strip)return;
  for(const ch of strip.children){if(ch.classList.contains('tl-fr'))ch.classList.toggle('cur',+ch.dataset.i===A.cur)}
  revealCur();
}
function fmtDelay(d){d=+d||0;return d<1?(Math.round(d*1000)+'ms'):(d.toFixed(d%1?1:0)+'s')}
function renameFrame(i,el){
  const A=anim(),f=A.frames[i],row=$('#tlStrip')&&$('#tlStrip').children[i];if(!f)return;
  if(row&&row.querySelector('.tl-frNm'))el=row.querySelector('.tl-frNm'); // the first click has just drawn the strip again
  const inp=document.createElement('input');inp.value=f.name;inp.maxLength=60;inp.setAttribute('aria-label','Name of the frame');
  el.textContent='';el.appendChild(inp);inp.focus();inp.select();
  let done=false;
  const commit=()=>{if(done)return;done=true;const n=inp.value.trim().slice(0,60);if(n&&n!==f.name)change('Rename frame',()=>{f.name=n});else drawStrip()};
  inp.onblur=commit;
  inp.onkeydown=(e)=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();commit()}if(e.key==='Escape'){inp.value=f.name;commit()}};
  inp.onclick=(e)=>e.stopPropagation();inp.onpointerdown=(e)=>e.stopPropagation();
}
function moveFrame(from,to,after){
  const A=anim();if(from<0||from>=A.frames.length)return;
  let idx=after?to+1:to;if(from<idx)idx--;idx=clamp(idx,0,A.frames.length-1);
  if(idx===from){selectFrame(idx);return}
  change('Move frame',()=>{const [f]=A.frames.splice(from,1);A.frames.splice(idx,0,f);A.cur=idx;renumber()});
}
const eyeOn='<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const eyeOff='<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.9 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/></svg>';
function drawLayerList(){
  const el=$('#tlLayers');if(!el||!panelOpen)return;
  const f=cur(),frag=document.createDocumentFragment();
  const walk=(arr,depth)=>{
    for(const L of [...(arr||[])].reverse()){ // top layer first, like the Layers panel
      const on=!f||f.vis[L.id]===undefined?(L.visible!==false):!!f.vis[L.id];
      const p=f&&f.props[L.id];
      const d=document.createElement('div');d.className='tl-lr'+(on?'':' off');d.style.paddingLeft=(4+depth*12)+'px';
      const eye=document.createElement('button');eye.className='tl-eye';eye.innerHTML=on?eyeOn:eyeOff;
      eye.title=on?'Hide in this frame':'Show in this frame';eye.setAttribute('aria-label',(on?'Hide ':'Show ')+L.name);
      eye.onclick=()=>{
        const A2=anim(),f2=A2.frames[A2.cur];if(!f2)return;
        change(on?'Hide in frame':'Show in frame',()=>{f2.vis[L.id]=!on});
      };
      const nm=document.createElement('span');nm.className='tl-lnm';nm.textContent=L.name;if(isGroup(L))nm.insertAdjacentHTML('afterbegin',window.ico('folder')+' ');nm.title=L.name;
      const op=document.createElement('span');op.className='tl-lop';
      op.textContent=p&&p.op!=null&&p.op<0.995?Math.round(p.op*100)+'%':'';
      d.append(eye,nm,op);frag.appendChild(d);
      if(isGroup(L))walk(L.children,depth+1);
    }
  };
  walk(S().layers,0);
  if(!frag.childNodes.length){const n=document.createElement('div');n.className='tl-hint';n.textContent='No layers';frag.appendChild(n)}
  el.replaceChildren(frag);
}
function totalDur(){let t=0;for(const i of sequence())t+=+anim().frames[i].delay||0;return t}
function syncControls(){
  const A=anim(),f=cur();
  const pos=$('#tlPos');if(pos)pos.textContent=A.frames.length?((A.cur+1)+' / '+A.frames.length):'0 / 0';
  const tot=$('#tlTotal');if(tot)tot.textContent=A.frames.length?(A.frames.length+' · '+totalDur().toFixed(2)+'s'):'';
  const fps=$('#tlFps');if(fps)fps.textContent=f?fmtDelay(f.delay):'';
  const dl=$('#tlDelay');if(dl&&f&&document.activeElement!==dl)dl.value=(+f.delay).toFixed(3).replace(/0+$/,'').replace(/\.$/,'');
  const ds=$('#tlDelaySel');if(ds&&f){const m=DELAYS.find(d=>Math.abs(+d[0]-f.delay)<0.0005);ds.value=m?m[0]:''}
  const set=(s,v,prop)=>{const e=$(s);if(e&&document.activeElement!==e)e[prop||'value']=v};
  set('#tlLoop',A.loop);set('#tlOnion',!!A.onion,'checked');set('#tlRec',!!A.record,'checked');set('#tlPerFrame',A.perFrame!==false,'checked');
  set('#tlOnionN',String(clamp(A.onionN==null?1:A.onionN|0,0,3)));set('#tlOnionOp',Math.round(A.onionOp*100));
  set('#tlZoom',prefs.thumb);set('#tlSpeed',String(prefs.speed||1));set('#tlOnionA',String(clamp(prefs.onionA??1,0,3)));set('#tlTwN',prefs.tweenN);set('#tlTwE',prefs.tweenEase);
  const pb=$('#tlPlay'),ic=window.__tlIc;
  if(pb&&ic){pb.innerHTML=(playing?ic.pause:ic.play)+'<span>'+(playing?'Pause':'Play')+'</span>';pb.classList.toggle('on',playing);pb.setAttribute('aria-label',playing?'Pause':'Play')}
  const info=$('#tlExpInfo');
  if(info){const sc=+($('#tlScale')||{}).value||1;info.textContent=A.frames.length?`${sequence().length} frames · ${Math.round(S().docW*sc)}×${Math.round(S().docH*sc)} · ${totalDur().toFixed(2)}s`+(A.loop==='once'?' · plays once':A.loop==='pingpong'?' · ping-pong':' · loops'):''}
}
function drawAll(){if(!panelOpen)return;drawPreview();drawStrip();drawLayerList();syncControls();drawOnion();syncSound();try{window.SupAnimX&&window.SupAnimX.refresh()}catch(e){}}
function refreshLive(){if(tracksOn()){if(panelOpen)TU().soon();return}if(panelOpen&&!playing)scheduleRefresh()}

/* ---------------- playback (rAF clock, drift-free) ---------------- */
function stopPlay(){
  if(!playing)return;
  playing=false;cancelAnimationFrame(raf);raf=0;soundStop();
  showFrame(anim().cur);drawAll();
}
function step(d){
  const A=anim();if(!A.frames.length)return;
  if(playing)stopPlay();
  selectFrame((A.cur+d+A.frames.length)%A.frames.length);
}
function togglePlay(){
  const A=anim();
  if(playing){stopPlay();return}
  if(A.frames.length<2){toast(T('Add at least 2 frames'));return}
  const seq=sequence();
  seqPos=Math.max(0,seq.indexOf(A.cur));
  if(A.loop==='once'&&A.cur>=A.frames.length-1){seqPos=0;A.cur=0;showFrame(0)}
  playing=true;syncControls();drawPreview();
  nextAt=performance.now()+Math.max(0.01,+A.frames[A.cur].delay)*1000/spd();
  soundStart(seqStartTime(seqPos));
  const tick=(now)=>{
    if(!playing)return;
    if(now>=nextAt){
      const A2=anim(),s=sequence();
      if(!A2.frames.length){stopPlay();return}
      let guard=0;
      while(now>=nextAt&&guard++<1000){
        seqPos++;
        if(seqPos>=s.length){if(A2.loop==='once'){stopPlay();return}seqPos=0;soundStart(0)}
        A2.cur=s[seqPos];
        nextAt+=Math.max(0.01,+A2.frames[A2.cur].delay)*1000/spd();
      }
      if(now-nextAt>1000)nextAt=now; // tab was hidden: don't fast-forward
      showFrame(A2.cur,true);drawPreview();markCur();
      const pos=$('#tlPos');if(pos)pos.textContent=(A2.cur+1)+' / '+A2.frames.length;
      const fps=$('#tlFps');if(fps)fps.textContent=fmtDelay(A2.frames[A2.cur].delay);
    }
    raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
}

/* ---------------- frame commands ---------------- */
function addFrame(){change('New frame',()=>captureFrame())}
function delFrame(){
  const A=anim();if(!A.frames.length)return;
  if(A.frames.length===1){stopPlay();toast('A timeline keeps at least one frame');return}
  change('Delete frame',()=>{A.frames.splice(A.cur,1);A.cur=clamp(A.cur,0,A.frames.length-1);renumber()});
}

/* ---------------- export ---------------- */
function loader(on){try{window.supLoader&&window.supLoader(on)}catch(e){}}
function save(blob,name){
  if(window.supSave){const u=URL.createObjectURL(blob);window.supSave(name,u).then(h=>{if(!h)plainDownload(u,name)});return}
  plainDownload(URL.createObjectURL(blob),name);
}
function plainDownload(url,name){try{const a=document.createElement('a');a.href=url;a.download=name;a.click()}catch(e){toast('Download failed')}}
function baseName(){return ((S().docName||'animation').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'animation')}
function expScale(){return +($('#tlScale')||{}).value||1}
async function exportGIF(){
  const A=anim();if(A.frames.length<2){toast('Need at least 2 frames');return}
  stopPlay();loader(true);
  try{
    const lib=await import('https://cdn.jsdelivr.net/npm/gifenc@1.0.3/dist/gifenc.esm.js');
    const sc=expScale(),w=Math.max(8,Math.round(S().docW*sc)),h=Math.max(8,Math.round(S().docH*sc));
    const tc=document.createElement('canvas');tc.width=w;tc.height=h;
    const g=tc.getContext('2d',{willReadFrequently:true});
    const gif=lib.GIFEncoder();
    const seq=sequence();let first=true;
    for(const i of seq){
      await wholeFrame(i,tc);
      const d=g.getImageData(0,0,w,h).data;
      // 1-bit alpha: soft edges become solid, fully clear pixels become transparent
      let hasClear=false;for(let p=3;p<d.length;p+=4){if(d[p]<128){d[p]=0;hasClear=true}else d[p]=255}
      const pal=lib.quantize(d,256,{format:'rgba4444',oneBitAlpha:true,clearAlpha:true,clearAlphaThreshold:0});
      const idx=lib.applyPalette(d,pal,'rgba4444');
      let ti=-1;if(hasClear)ti=pal.findIndex(c=>c[3]===0);
      const opt={palette:pal,delay:Math.max(20,Math.round((+A.frames[i].delay||0.1)*1000)),dispose:2};
      if(ti>=0){opt.transparent=true;opt.transparentIndex=ti}
      if(first){opt.repeat=A.loop==='once'?-1:0;first=false}
      gif.writeFrame(idx,w,h,opt);
      await new Promise(r=>setTimeout(r,0));
    }
    gif.finish();
    save(new Blob([gif.bytes()],{type:'image/gif'}),baseName()+'.gif');
  }catch(e){console.warn(e);toast('GIF export failed — check your connection')}
  loader(false);
}
async function exportVideo(){
  const A=anim();if(A.frames.length<2){toast('Need at least 2 frames');return}
  const MR=window.MediaRecorder;
  if(!MR||!HTMLCanvasElement.prototype.captureStream){toast('Video export isn’t supported in this browser');return}
  const types=['video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];
  const mime=types.find(t=>{try{return MR.isTypeSupported(t)}catch(e){return false}});
  if(!mime){toast('Video export isn’t supported in this browser');return}
  stopPlay();loader(true);
  try{
    const sc=expScale();
    let w=Math.max(16,Math.round(S().docW*sc)),h=Math.max(16,Math.round(S().docH*sc));w+=w%2;h+=h%2; // even sizes for H.264
    const tc=document.createElement('canvas');tc.width=w;tc.height=h;
    const g=tc.getContext('2d');
    const fr=document.createElement('canvas');fr.width=w;fr.height=h;
    const stream=tc.captureStream(30);
    let actx=null,asrc=null;
    try{const A0=anim();if(A0.sound){actx=new (window.AudioContext||window.webkitAudioContext)();const ab=b64ToBuf(A0.sound.url);const buf=await actx.decodeAudioData(ab);const dest=actx.createMediaStreamDestination();asrc=actx.createBufferSource();asrc.buffer=buf;asrc.connect(dest);dest.stream.getAudioTracks().forEach(t=>stream.addTrack(t))}}catch(e){console.warn('sound skipped',e);asrc=null}
    const rec=new MR(stream,{mimeType:mime,videoBitsPerSecond:Math.min(16e6,Math.max(2e6,w*h*6))});
    const chunks=[];rec.ondataavailable=(e)=>{if(e.data&&e.data.size)chunks.push(e.data)};
    const done=new Promise(res=>{rec.onstop=res});
    // pre-render frames so recording timing is exact
    const seq=sequence(),imgs={};
    for(const i of new Set(seq)){const c=document.createElement('canvas');c.width=w;c.height=h;renderFrameTo(i,c);imgs[i]=c}
    const paint=(i)=>{g.fillStyle=mime.includes('mp4')?'#ffffff':'#000000';g.fillRect(0,0,w,h);g.drawImage(imgs[i],0,0)};
    paint(seq[0]);
    rec.start(250);try{asrc&&asrc.start()}catch(e){}
    const loops=A.loop==='once'?1:Math.max(1,Math.min(10,Math.ceil(3/Math.max(0.01,totalDur()))));
    for(let L=0;L<loops;L++)for(const i of seq){
      paint(i);
      await new Promise(r=>setTimeout(r,Math.max(16,Math.round((+A.frames[i].delay||0.1)*1000))));
    }
    rec.stop();await done;try{asrc&&asrc.stop();actx&&actx.close()}catch(e){}
    const ext=mime.includes('mp4')?'mp4':'webm';
    const blob=new Blob(chunks,{type:mime.split(';')[0]});
    if(!blob.size)throw new Error('empty');
    save(blob,baseName()+'.'+ext);
  }catch(e){console.warn(e);toast('Video export failed')}
  loader(false);
}
async function exportSheet(){
  const A=anim();if(!A.frames.length){toast('No frames');return}
  stopPlay();
  const sc=expScale(),w=Math.max(1,Math.round(S().docW*sc)),h=Math.max(1,Math.round(S().docH*sc)),n=A.frames.length;
  const cols=Math.max(1,Math.min(n,Math.ceil(Math.sqrt(n*h/w)))),rows=Math.ceil(n/cols);
  if(cols*w>16384||rows*h>16384){toast('Sprite sheet too large — lower the size');return}
  const tc=document.createElement('canvas');tc.width=cols*w;tc.height=rows*h;
  const g=tc.getContext('2d');
  for(let i=0;i<A.frames.length;i++){const c=document.createElement('canvas');c.width=w;c.height=h;await wholeFrame(i,c);g.drawImage(c,(i%cols)*w,Math.floor(i/cols)*h)}
  tc.toBlob(b=>{if(b)save(b,baseName()+'-sheet.png');else toast('Export failed')},'image/png');
}

/* ---------------- sound track ---------------- */
let snd=null;
function b64ToBuf(u){const i=u.indexOf(',');const bin=atob(u.slice(i+1));const a=new Uint8Array(bin.length);for(let k=0;k<bin.length;k++)a[k]=bin.charCodeAt(k);return a.buffer}
function seqStartTime(pos){const A=anim(),s=sequence();let t=0;for(let i=0;i<pos&&i<s.length;i++)t+=+A.frames[s[i]].delay||0;return t}
function soundStart(at){
  const A=anim();if(!A.sound)return;
  try{if(!snd){snd=new Audio(A.sound.url)}snd.playbackRate=spd();snd.currentTime=Math.max(0,at||0);const p=snd.play();if(p&&p.catch)p.catch(()=>{})}catch(e){}
}
function soundStop(){try{if(snd)snd.pause()}catch(e){}}
function syncSound(){
  const A=anim(),nm=$('#tlSndName'),x=$('#tlSndX'),b=$('#tlSnd');
  if(nm)nm.textContent=A.sound?A.sound.name:'No sound';
  if(x)x.hidden=!A.sound;if(b)b.textContent=A.sound?'Replace…':'Add sound…';
}
function pickSound(){
  const i=document.createElement('input');i.type='file';i.accept='audio/*';
  i.onchange=()=>{const f=i.files[0];if(!f)return;
    if(f.size>20*1048576){toast('Sound files up to 20 MB, please');return}
    const r=new FileReader();r.onload=()=>{soundStop();snd=null;anim().sound={name:f.name,url:String(r.result)};syncSound();supHint('Sound added — it plays with the animation')};r.readAsDataURL(f)};
  i.click();
}

/* ---------------- onion skin on the canvas ---------------- */
let onionCv=null;
function hideOnion(){if(onionCv){onionCv.remove();onionCv=null}}
function drawOnion(){
  const A=anim();
  const before=clamp(A.onionN==null?1:A.onionN|0,0,3),after=clamp(prefs.onionA==null?1:prefs.onionA|0,0,3);
  if(!panelOpen||!A.onion||playing||A.frames.length<2||(!before&&!after)){hideOnion();return}
  const stage=document.getElementById('stageEl');if(!stage)return;
  if(!onionCv){onionCv=document.createElement('canvas');onionCv.className='tlOnionCv';onionCv.setAttribute('aria-hidden','true');stage.appendChild(onionCv)}
  const k=Math.min(1,1400/Math.max(S().docW,S().docH)),W=Math.max(1,Math.round(S().docW*k)),H=Math.max(1,Math.round(S().docH*k));
  if(onionCv.width!==W||onionCv.height!==H){onionCv.width=W;onionCv.height=H}
  const g=onionCv.getContext('2d');g.clearRect(0,0,W,H);
  const t=document.createElement('canvas');t.width=W;t.height=H;const tg=t.getContext('2d');
  const curF=A.frames[A.cur];
  // ghost only what differs from the current frame (a static background stays clean)
  const diffImage=(idx)=>{
    const f=A.frames[idx];if(!f)return null;
    const g2={vis:Object.assign({},f.vis),props:f.props};
    for(const L of items()){
      if(isGroup(L))continue;const id=L.id;
      if(f.vis[id]&&curF.vis[id]&&JSON.stringify(f.props[id]||null)===JSON.stringify(curF.props[id]||null))g2.vis[id]=false;
    }
    const k=frameKey(g2,W,H)+'|onion';let c=thumbCache.get(k);
    if(!c){c=document.createElement('canvas');c.width=W;c.height=H;if(!renderStateTo(g2,c))return null;thumbCache.set(k,c)}
    return c;
  };
  const ghost=(idx,col,alpha)=>{
    const im=diffImage(idx);if(!im)return;
    tg.globalCompositeOperation='copy';tg.drawImage(im,0,0);tg.globalCompositeOperation='source-atop';tg.fillStyle=col;tg.fillRect(0,0,W,H);
    g.globalAlpha=alpha;g.drawImage(t,0,0);g.globalAlpha=1;
  };
  const op=A.onionOp||0.3;
  for(let j=before;j>=1;j--){const i=A.cur-j;if(i>=0)ghost(i,'rgba(255,70,70,0.75)',op*(1-(j-1)/(before+1)))}
  for(let j=after;j>=1;j--){const i=A.cur+j;if(i<A.frames.length)ghost(i,'rgba(60,220,110,0.75)',op*(1-(j-1)/(after+1)))}
}

/* ---------------- drawing only on the current frame ----------------
   Layers are shared by frames. When "Draw only on this frame" is on and you start
   painting on a layer that shows in other frames too, this frame gets its own copy
   of that layer first (copy-on-write), so the other frames stay as they were. */
let cowTold=false;
function beforePaint(){
  if(window.SupFilm)window.SupFilm.beforePaint();
  if(tracksOn())return panelOpen?TU().beforePaint():false;
  if(!panelOpen||playing)return false;
  const A=anim();if(A.frames.length<2||A.perFrame===false)return false;
  let L=C().getActive();if(!L||isGroup(L)||L.locked)return false;
  const f=A.frames[A.cur];if(!f)return false;
  // the selected layer isn't in this frame (e.g. another frame's copy): use the matching one that is
  if(!f.vis[L.id]){
    const base=L.name.replace(/ · frame \d+$/,'');let alt=null;
    for(const it of items()){if(!isGroup(it)&&f.vis[it.id]&&it.name.replace(/ · frame \d+$/,'')===base){alt=it;break}}
    if(!alt){toast('“'+L.name+'” isn’t shown in this frame — pick a layer that is, or use Draw frame (F7)');return false}
    L=alt;S().activeId=alt.id;
    try{if(typeof window.__tlOrigRefreshLayers==='function')window.__tlOrigRefreshLayers()}catch(e){}
  }
  const shownIn=A.frames.filter(x=>x.vis[L.id]).length;
  if(shownIn<=1){try{C().render()}catch(e){}return true}
  applying++;
  let N=null;
  try{
    N=C().addLayer(L.name.replace(/ · frame \d+$/,'')+' · frame '+(A.cur+1),C().cloneCanvas(L.canvas));
    N.x=L.x||0;N.y=L.y||0;N.opacity=L.opacity==null?1:L.opacity;N.blend=L.blend;N.rot=L.rot||0;N.fill=L.fill==null?1:L.fill;N.clip=!!L.clip;N.cel=true;
    try{N.fx=JSON.parse(JSON.stringify(L.fx||{}))}catch(e){}
    if(L.mask)N.mask=C().cloneCanvas(L.mask);
    for(const k of ['maskDensity','maskFeather','maskLink','textSpec','vector','fillSpec','mods','depth'])if(L[k]!=null)N[k]=typeof L[k]==='object'?JSON.parse(JSON.stringify(L[k])):L[k];
    L.visible=false;N.visible=true;
  }catch(e){N=null}
  applying--;
  if(!N)return false;
  f.vis[L.id]=false;f.vis[N.id]=true;
  f.props[N.id]=Object.assign({},f.props[L.id]||{x:N.x,y:N.y,op:N.opacity,rot:N.rot});
  // a rigged part's frame copy follows the same bone
  try{const R=S().rig;if(R&&R.binds&&R.binds[L.id])R.binds[N.id]=Object.assign({},R.binds[L.id])}catch(e){}
  S().activeId=N.id;contentVer++;
  try{C().invalidateFlat();C().render()}catch(e){}
  try{if(typeof window.__tlOrigRefreshLayers==='function')window.__tlOrigRefreshLayers()}catch(e){}
  scheduleRefresh();
  if(!cowTold){cowTold=true;toast('Drawing only on frame '+(A.cur+1)+' — this frame now has its own copy of “'+L.name+'”')}
  return true;
}

/* ---------------- frame-by-frame drawing ---------------- */
const isCel=(L)=>!!(L&&!isGroup(L)&&(L.cel||/^Drawing \d+$/.test(L.name||'')));
function drawFrame(){let n=0;change('Draw frame',()=>{n=newDrawing()});toast('Draw on “Drawing '+n+'” — the last frame shows in red (onion skin)')}
function newDrawing(){
  const A=anim();
  if(!A.frames.length)captureFrame(0.1);else captureFrame();
  let n=1;for(const L of items())if(isCel(L))n++;
  applying++;
  let L=null;
  try{L=C().addLayer('Drawing '+n);L.cel=true}catch(e){}
  applying--;
  const f=cur();
  if(f&&L){
    const st=liveState();
    for(const it of items())if(isCel(it))st.vis[it.id]=(it===L); // previous drawings are hidden in the new frame
    f.vis=st.vis;f.props=st.props;if(st.pose)f.pose=st.pose;if(st.cam)f.cam=st.cam;
    showFrame(A.cur);
  }
  try{window.SupUI.setTool('brush')}catch(e){}
  if(!A.onion){A.onion=true}
  return n;
}

/* ---------------- HTML5 export ---------------- */
function exportHTML(){
  const A=anim();if(A.frames.length<2){toast('Need at least 2 frames');return}
  stopPlay();loader(true);
  setTimeout(async()=>{try{
    const sc=Math.min(expScale(),1600/Math.max(S().docW,S().docH));
    const w=Math.max(8,Math.round(S().docW*sc)),h=Math.max(8,Math.round(S().docH*sc));
    const imgs=[];for(let i=0;i<A.frames.length;i++){const c=document.createElement('canvas');c.width=w;c.height=h;await wholeFrame(i,c);
      let u=c.toDataURL('image/webp',0.9);if(!/^data:image\/webp/.test(u))u=c.toDataURL('image/png');imgs.push(u)}
    const data={w,h,frames:imgs,delays:A.frames.map(f=>+f.delay||0.1),seq:sequence(),once:A.loop==='once',sound:A.sound?A.sound.url:null};
    const title=(S().docName||'Animation').replace(/[<>&"]/g,'');
    const html=`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>html,body{margin:0;height:100%;background:#111;color:#eee;font:14px system-ui,sans-serif}main{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px;box-sizing:border-box}
canvas{max-width:100%;max-height:82vh;height:auto;background:repeating-conic-gradient(#2a2a2a 0 25%,#222 0 50%) 0 0/16px 16px;box-shadow:0 20px 60px #000a}
button{font:inherit;background:#2b2b31;color:#fff;border:1px solid #444;padding:8px 16px;cursor:pointer}button:focus-visible{outline:2px solid #4d8dff}</style></head>
<body><main><canvas id="c" width="${w}" height="${h}" aria-label="${title}"></canvas><div><button id="p">Pause</button> ${data.sound?'<button id="s">Sound on</button>':''}</div></main>
<script>const D=${JSON.stringify(data).replace(/</g,'\\u003c')};
const c=document.getElementById('c'),g=c.getContext('2d'),im=D.frames.map(u=>{const i=new Image();i.src=u;return i});
let pos=0,playing=true,next=0,au=D.sound?new Audio(D.sound):null;
function show(){const i=im[D.seq[pos]];const d=()=>{g.clearRect(0,0,c.width,c.height);g.drawImage(i,0,0)};if(i.complete)d();else i.onload=d}
let soundOn=false,ended=false;const pb=document.getElementById('p'),sb=document.getElementById('s');
function restart(){pos=0;ended=false;show();next=performance.now()+D.delays[D.seq[0]]*1000;if(au&&soundOn){au.currentTime=0;au.play().catch(()=>{})}}
function tick(t){if(playing&&t>=next){pos++;if(pos>=D.seq.length){if(D.once){playing=false;ended=true;pos=D.seq.length-1;pb.textContent='Replay';if(au)au.pause();requestAnimationFrame(tick);return}pos=0;if(au&&soundOn)au.currentTime=0}show();next=t+D.delays[D.seq[pos]]*1000}requestAnimationFrame(tick)}
restart();requestAnimationFrame(tick);
pb.onclick=()=>{if(ended){playing=true;pb.textContent='Pause';restart();return}playing=!playing;pb.textContent=playing?'Pause':'Play';if(!playing){if(au)au.pause()}else{next=performance.now();if(au&&soundOn)au.play().catch(()=>{})}};
if(sb)sb.onclick=()=>{soundOn=!soundOn;sb.textContent=soundOn?'Sound off':'Sound on';if(soundOn){playing=true;pb.textContent='Pause';restart()}else au.pause()};
<\/script></body></html>`;
    save(new Blob([html],{type:'text/html'}),baseName()+'.html');
  }catch(e){console.warn(e);toast('HTML5 export failed')}
  loader(false)},20);
}

/* ---------------- wiring ---------------- */
function wireBar(el){
  const q=(s)=>el.querySelector(s);
  const ds=q('#tlDelaySel');ds.innerHTML='<option value="">Custom</option>'+DELAYS.map(d=>`<option value="${d[0]}">${d[1]}</option>`).join('');
  q('#tlFirst').onclick=()=>{stopPlay();selectFrame(0)};
  q('#tlLast').onclick=()=>{stopPlay();selectFrame(anim().frames.length-1)};
  q('#tlPrevF').onclick=()=>step(-1);
  q('#tlNextF').onclick=()=>step(1);
  q('#tlPlay').onclick=togglePlay;
  q('#tlClose').onclick=()=>closeTimeline();q('#tlToTk').onclick=()=>mode('tracks');
  q('#tlLoop').onchange=(e)=>{anim().loop=e.target.value;prefs.loop=e.target.value;savePrefs();syncControls()};
  q('#tlZoom').oninput=(e)=>{prefs.thumb=+e.target.value||260;savePrefs();drawStrip()};
  q('#tlOnion').onchange=(e)=>{anim().onion=e.target.checked;drawOnion();drawPreview()};
  q('#tlRec').onchange=(e)=>{anim().record=e.target.checked};
  q('#tlPerFrame').onchange=(e)=>{anim().perFrame=e.target.checked};
  q('#tlOnionN').onchange=(e)=>{anim().onionN=clamp(+e.target.value,0,3);prefs.onionN=anim().onionN;savePrefs();drawOnion();drawPreview()};
  q('#tlOnionOp').oninput=(e)=>{anim().onionOp=(+e.target.value||30)/100;prefs.onionOp=anim().onionOp;savePrefs();drawOnion();drawPreview()};
  el.querySelectorAll('.tl-tabs button').forEach(b=>b.onclick=()=>{
    el.querySelectorAll('.tl-tabs button').forEach(x=>x.classList.toggle('on',x===b));
    el.querySelectorAll('.tl-pane').forEach(p=>p.classList.toggle('on',p.dataset.pane===b.dataset.tab));
  });
  q('#tlAdd').onclick=addFrame;
  q('#tlBlank').onclick=()=>change('New empty frame',()=>captureBlank());
  q('#tlDel').onclick=delFrame;
  q('#tlRev').onclick=()=>{if(anim().frames.length>1)change('Reverse frames',(A)=>{A.frames.reverse();A.cur=A.frames.length-1-A.cur;renumber()})};
  const setDelay=(v)=>{const f=cur(),d=clamp(+v>0?+v:0.1,0.01,10);if(!f)return;if(Math.abs(f.delay-d)<1e-9){syncControls();return}change('Frame delay',()=>{cur().delay=d},1500)};
  q('#tlDelay').onchange=(e)=>setDelay(e.target.value);
  q('#tlDelay').onkeydown=(e)=>{e.stopPropagation();if(e.key==='Enter'){setDelay(e.target.value);e.target.blur()}};
  ds.onchange=(e)=>{if(e.target.value)setDelay(e.target.value)};
  q('#tlDelayAll').onclick=()=>{const f=cur();if(!f)return;if(anim().frames.some(x=>x.delay!==f.delay))change('Delay of all frames',(A)=>{for(const x of A.frames)x.delay=f.delay});toast('Every frame: '+fmtDelay(f.delay))};
  q('#tlTwN').onchange=(e)=>{prefs.tweenN=clamp(Math.round(+e.target.value)||4,1,60);savePrefs();syncControls()};
  q('#tlTwE').onchange=(e)=>{prefs.tweenEase=e.target.value;savePrefs()};
  q('#tlTween').onclick=()=>{
    stopPlay();const A=anim();
    if(A.cur>=A.frames.length-1&&A.frames.length>1){toast('Select a frame that has a next frame');return}
    let n=0;change('Tween',()=>(n=tween(A.cur,prefs.tweenN,prefs.tweenEase))>0);
    if(n)toast(n+' frames added');
  };
  q('#tlScale').onchange=syncControls;
  q('#tlGIF').onclick=exportGIF;
  q('#tlVid').onclick=()=>window.SupMovie?window.SupMovie.open():exportVideo();
  q('#tlStripB').onclick=exportSheet;
  q('#tlHtml').onclick=exportHTML;
  q('#tlDraw').onclick=drawFrame;
  q('#tlSpeed').onchange=(e)=>{prefs.speed=+e.target.value||1;savePrefs();if(snd)snd.playbackRate=spd()};
  q('#tlOnionA').onchange=(e)=>{prefs.onionA=clamp(+e.target.value,0,3);savePrefs();drawOnion();drawPreview()};
  q('#tlSnd').onclick=pickSound;
  q('#tlSndX').onclick=()=>{soundStop();anim().sound=null;snd=null;syncSound()};
  q('#tlFromLay').onclick=makeFromLayers;
  q('#tlToLay').onclick=()=>{stopPlay();const n=toLayers();showFrame(anim().cur);drawAll();toast(n?n+' layers created':'No frames')};
  el.addEventListener('keydown',(e)=>{
    const t=e.target;if(t.tagName==='INPUT'||t.tagName==='SELECT'||t.tagName==='TEXTAREA'||t.isContentEditable)return;
    const k=e.key;let hit=true;
    if(k===' ')togglePlay();
    else if(k==='ArrowLeft')step(-1);
    else if(k==='ArrowRight')step(1);
    else if(k==='Home'){stopPlay();selectFrame(0)}
    else if(k==='End'){stopPlay();selectFrame(anim().frames.length-1)}
    else if((k==='Delete'||k==='Backspace')&&t.closest('#tlStrip'))delFrame();
    else if((k==='n'||k==='N')&&!e.ctrlKey&&!e.metaKey)addFrame();
    else if(k==='F6')addFrame();
    else if(k==='F7')drawFrame();
    else hit=false;
    if(hit){e.preventDefault();e.stopPropagation()}
  });
  let ro;try{ro=new ResizeObserver(()=>requestAnimationFrame(()=>{if(panelOpen&&!playing)drawPreview()}));ro.observe(q('.tl-prevBox'));let lastH=0;const ro2=new ResizeObserver(()=>requestAnimationFrame(()=>{const h=q('#tlStrip').clientHeight;if(panelOpen&&!playing&&Math.abs(h-lastH)>4){lastH=h;drawStrip()}}));ro2.observe(q('#tlStrip'))}catch(e){}
}
/* The timeline takes a good part of the window: the page is made to fit into what is left, and gets its old size back afterwards. */
let seenAt=null;
function fitPage(on){const vp=$('#viewPortEl');if(!vp||!C().setZoom)return;if(!on){const s=seenAt;seenAt=null;if(s&&s.key===S().docKey&&Math.abs(S().zoom-s.fit)<1e-4)requestAnimationFrame(()=>{C().setZoom(s.zoom);C().centerOn(s.at[0],s.at[1])});return}
  const w0=vp.clientWidth,h0=vp.clientHeight,at=C().viewCenter()||[S().docW/2,S().docH/2],z0=S().zoom,whole=S().docW*z0<=w0+2&&S().docH*z0<=(seenAt?1e9:h0*2.2);
  requestAnimationFrame(()=>{if(!panelOpen||!whole)return;const w=vp.clientWidth,h=vp.clientHeight,z=Math.min((w-50)/S().docW,(h-36)/S().docH);if(S().docH*z0<=h-6&&S().docW*z0<=w-6||!(z>0.01))return;C().setZoom(z);C().centerOn(S().docW/2,S().docH/2);if(!seenAt)seenAt={zoom:z0,fit:S().zoom,at,key:S().docKey};else seenAt.fit=S().zoom})}
/* Which of the two opens: the one the document uses; a new document takes the one used last (tracks at first). */
function openTimeline(opts){
  opts=opts||{};
  hookEditor();
  const A=anim();if(!panelOpen)fitPage(true);
  if(TU()&&(opts.mode||A.mode)==='tracks'||TU()&&opts.any&&!A.mode&&A.frames.length<2&&prefs.mode!=='frames'){
    A.mode='tracks';if(playing)stopPlay();hideOnion();const el=ensureBar();el.hidden=false;panelOpen=true;preOpen=null;TU().open(el);
    try{window.dispatchEvent(new Event('resize'))}catch(e){}
    if(opts.autoplay)TU().play();else try{TU().el().focus({preventScroll:true})}catch(e){}return el}
  if(A.mode==='tracks'&&TU()){if(panelOpen)TU().close();else TR().close();panelOpen=false;preOpen=null}A.mode='frames';
  A.loop=A.frames.length?A.loop:(prefs.loop||'loop');A.onionN=prefs.onionN||1;A.onionOp=(prefs.onionOp==null?0.3:prefs.onionOp);
  if(!panelOpen)preOpen=liveState();
  const el=ensureBar();
  el.hidden=false;panelOpen=true;
  if(playing)stopPlay();
  if(!A.frames.length)captureFrame(0.1);
  A.cur=clamp(A.cur,0,A.frames.length-1);
  noticeBakes();const one=A.frames.length===1;if(one)take(true); // one single frame is no animation yet: it shows the layers as they are
  showFrame(A.cur);if(one)amend();
  drawAll();
  try{window.dispatchEvent(new Event('resize'))}catch(e){}
  if(opts.autoplay&&A.frames.length>1)togglePlay();
  else try{$('#tlStrip').focus({preventScroll:true})}catch(e){}
  return el;
}
function closeTimeline(){
  if(panelOpen)fitPage(false);
  if(tracksOn()&&panelOpen){panelOpen=false;TU().close();const el=bar();if(el)el.hidden=true;try{refreshLayersUI()}catch(e){}try{window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}try{window.dispatchEvent(new Event('resize'))}catch(e){}return}
  if(playing)stopPlay();
  panelOpen=false;hideOnion();
  // leave the canvas showing the selected frame only if the user recorded into it;
  // otherwise put layers back exactly as they were before the timeline opened
  if(preOpen){if(anim().frames.length>1){applying++;try{restoreLive(preOpen);C().invalidateFlat();C().render()}catch(e){}applying--}preOpen=null}
  const el=bar();if(el)el.hidden=true;
  try{refreshLayersUI()}catch(e){}
  try{window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}
  try{window.dispatchEvent(new Event('resize'))}catch(e){}
}
function toggleTimeline(){if(panelOpen)closeTimeline();else openTimeline({any:true})}
/* From one timeline to the other. What was made in the first can come along; otherwise it stays where it is, for going back. */
async function mode(m){
  let step1='';const A=anim(),was=A.mode||'frames';if(m===was&&panelOpen)return;const go=()=>{if(panelOpen)closeTimeline();prefs.mode=m;savePrefs();openTimeline({mode:m})};
  if(m==='tracks'){if(A.frames.length>1&&window.SupTimeSwap&&!(A.tk&&Object.keys(A.tk.rows).length)){const r=await window.SupTimeSwap.ask('tracks',A.frames.length);if(r==null)return;if(r){amend();if(panelOpen)closeTimeline();window.SupTimeSwap.toTracks();step1='Turn frames into tracks'}}}
  else if(A.tk&&Object.keys(A.tk.rows).length&&window.SupTimeSwap){const r=await window.SupTimeSwap.ask('frames',A.tk.len);if(r==null)return;if(r){amend();if(panelOpen)closeTimeline();window.SupTimeSwap.toFrames();step1='Turn tracks into frames'}}
  go();if(step1)C().pushHistory(step1)}

/* ---------------- project save / open ---------------- */
function exportState(){
  const A=S().anim,tk=TR()?TR().save():null;if(!A||!tk&&(!A.frames||!A.frames.length))return null;
  return JSON.parse(JSON.stringify({v:2,mode:A.mode==='tracks'?'tracks':undefined,tk:tk||undefined,frames:A.frames||[],cur:A.cur,loop:A.loop,onion:!!A.onion,record:A.record!==false,perFrame:A.perFrame!==false,sound:A.sound||null,camOn:!!A.camOn,showPath:!!A.showPath,lip:A.lip||null}));
}
function importState(data,idMap){
  if(playing)stopPlay();
  const tracks=data&&typeof data==='object'&&data.tk&&TR();if(tracks&&!Array.isArray(data.frames))data.frames=[];
  if(!data||!Array.isArray(data.frames)||!data.frames.length&&!tracks){S().anim=null;thumbCache.clear();if(panelOpen)closeTimeline();return}
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const map=(o)=>{const r={};if(!o||typeof o!=='object')return r;for(const k of Object.keys(o)){if(k==='__proto__'||k==='constructor'||k==='prototype')continue;const n=idMap?(own(idMap,k)?idMap[k]:null):k;if(n!=null)r[n]=o[k]}return r};
  const safe=(P)=>{for(const k of Object.keys(P)){const p=P[k];if(!p||typeof p!=='object')P[k]={op:1};else if(p.an){p.an=TR()?TR().cleanAn(p.an):undefined;if(!p.an)delete p.an}}return P};
  S().anim={v:2,frames:data.frames.map(f=>({name:String(f.name||'Frame'),delay:clamp(+f.delay||0.1,0.01,10),vis:map(f.vis),props:safe(map(f.props)),pose:f.pose&&typeof f.pose==='object'?f.pose:undefined,cam:f.cam&&typeof f.cam==='object'?{x:+f.cam.x||0,y:+f.cam.y||0,z:+f.cam.z||1,r:+f.cam.r||0}:undefined})),camOn:!!data.camOn,showPath:!!data.showPath,lip:data.lip&&typeof data.lip==='object'?data.lip:null,
    cur:data.cur|0,loop:['loop','pingpong','once'].includes(data.loop)?data.loop:'loop',onion:!!data.onion,onionN:prefs.onionN,onionOp:prefs.onionOp,record:data.record!==false,perFrame:data.perFrame!==false,
    sound:data.sound&&typeof data.sound.url==='string'&&/^data:audio\//.test(data.sound.url)?{name:String(data.sound.name||'Sound'),url:data.sound.url}:null};
  snd=null;lastSeen={};
  thumbCache.clear();contentVer++;
  if(tracks){S().anim.mode=data.mode==='tracks'?'tracks':'frames';TR().load(data.tk,idMap);try{C().invalidateFlat();C().render()}catch(e){}if(S().anim.mode==='tracks'){if(panelOpen)TU().open(bar());return}}
  if(panelOpen){preOpen=liveState();showFrame(anim().cur);drawAll()}
}
function reset(){if(playing)stopPlay();if(TU()){if(TU().isPlaying())TU().pause(true);if(panelOpen&&bar())bar().classList.remove('tkOn');TR().reset()}S().anim=null;lastSeen={};thumbCache.clear();contentVer++;if(panelOpen){panelOpen=false;preOpen=null;const el=bar();if(el)el.hidden=true}}

// Space / arrows anywhere (outside text fields) while the timeline is open and the canvas isn't busy
window.addEventListener('keydown',(e)=>{
  if(!panelOpen&&(e.key==='F7'||e.key==='F6')&&!(e.target&&/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))){e.preventDefault();openTimeline({mode:'frames'});if(e.key==='F7')drawFrame();else addFrame();return}
  if(tracksOn()){const t=e.target;if(!panelOpen||e.defaultPrevented||e.ctrlKey||e.metaKey||t&&(/INPUT|SELECT|TEXTAREA/.test(t.tagName)||t.isContentEditable))return;if(e.key===','||e.key==='.'){e.preventDefault();TU().step(e.key===','?-1:1)}return}
  if(!panelOpen||e.defaultPrevented)return;
  const t=e.target;if(t&&(t.tagName==='INPUT'||t.tagName==='SELECT'||t.tagName==='TEXTAREA'||t.isContentEditable))return;
  if(t&&t.closest&&t.closest('#timelineBarEl'))return; // handled by the panel
  if(e.key==='F6'){e.preventDefault();addFrame();return}
  if(e.key==='F7'){e.preventDefault();drawFrame();return}
  if(e.key===','&&!e.ctrlKey&&!e.metaKey){e.preventDefault();step(-1)}
  else if(e.key==='.'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();step(1)}
},true);

window.SupAnim={snap,back,amend,change,states,makeFromLayers,beforePaint,mode,tracksOn,bar,save,baseName,open:openTimeline,play(){openTimeline({autoplay:true,any:true})},toggle:toggleTimeline,isOpen:()=>panelOpen,refreshLive,
  fromLayers:loose(fromLayers),toLayers,captureFrame:loose(captureFrame),renderFrameTo,exportState,importState,reset,tween:loose(tween),
  showFrame,drawAll,liveState,applyState,rebase,seen,go(i){if(tracksOn()){TU().go(i);return}const A=anim();if(!A.frames[i])return;A.cur=i;showFrame(i);drawAll()},bump(){contentVer++;thumbCache.clear()},isPlaying:()=>playing||!!(TU()&&TU().isPlaying()),items};
})();
