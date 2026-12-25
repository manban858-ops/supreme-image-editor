/* Supreme — 2D layers in 3D space.
   A 3D render layer carries a depth map (distance from the camera for every pixel).
   Any 2D layer can be given a depth too: a flat plane at one distance, or a tilted
   "floor" plane that runs from far at the top of the picture to near at the bottom.
   While compositing, each pixel of the 2D layer is hidden wherever a 3D surface is
   closer to the camera than the layer, so strokes slip behind pillars and show
   through doorways, live while you paint. Depth layers sort against the 3D layer
   wherever they sit in the layer stack. */
(function(){
'use strict';
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w|0);c.height=Math.max(1,h|0);return c};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------- which layers sort against which ---------- */
let plan=null;
const isOcc=(L)=>!!(L&&L.s3dDepth&&L.s3dDepth.c);
function leaves(){const out=[];(function w(a,vis){for(const L of a||[]){const v=vis&&L.visible!==false;if(L.type==='group')w(L.children,v);else out.push([L,v])}})(S().layers,true);return out}
function getPlan(){
  if(plan)return plan;
  const ls=leaves(),def=new Set(),after=new Map();
  for(let i=0;i<ls.length;i++){const [L,v]=ls[i];if(!v||!L.depth||!L.depth.on||isOcc(L))continue;
    let top=null;for(let j=i+1;j<ls.length;j++)if(ls[j][1]&&isOcc(ls[j][0]))top=ls[j][0];
    if(top){def.add(L.id);if(!after.has(top.id))after.set(top.id,[]);after.get(top.id).push(L)}}
  plan={def,after,occ:ls.filter(([L,v])=>v&&isOcc(L)).map(x=>x[0])};
  Promise.resolve().then(()=>{plan=null}); // valid for this composite only
  return plan;
}
function resetPlan(){plan=null}
function isDeferred(L){return !!(L&&L.depth&&L.depth.on&&getPlan().def.has(L.id))}
function afterList(L){return (L&&isOcc(L)&&getPlan().after.get(L.id))||[]}
function occluders(except){return getPlan().occ.filter(O=>O!==except)}
function anyOccluder(){let f=false;(function w(a){for(const L of a||[]){if(L.type==='group')w(L.children);else if(isOcc(L))f=true}})(S().layers);return f}

/* ---------- reading a depth map ---------- */
const ids=new WeakMap();let idN=0;const oid=(o)=>{if(!o)return 0;if(!ids.has(o))ids.set(o,++idN);return ids.get(o)};
const decCache=new WeakMap();
function decode(O){
  const dd=O.s3dDepth,cw=O.canvas.width,ch=O.canvas.height;
  let c=decCache.get(O);if(c&&c.dd===dd&&c.cv===O.canvas&&c.w===cw&&c.h===ch)return c;
  const t=mk(cw,ch),g=t.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=false;g.drawImage(dd.c,0,0,cw,ch);
  const px=g.getImageData(0,0,cw,ch).data,n=cw*ch,D=new Float32Array(n),far=dd.far;
  for(let i=0;i<n;i++){const j=i*4;if(px[j+3]<128)continue;D[i]=((px[j]<<16)|(px[j+1]<<8)|px[j+2])/16777215*far||1e-6}
  // a surface's soft (anti-aliased) rim has no depth of its own: give it the nearest neighbour's
  const E=new Float32Array(D);
  for(let y=0;y<ch;y++)for(let x=0;x<cw;x++){const i=y*cw+x;if(D[i])continue;let m=0;
    for(let dy=-1;dy<=1;dy++){const yy=y+dy;if(yy<0||yy>=ch)continue;for(let dx=-1;dx<=1;dx++){const xx=x+dx;if(xx<0||xx>=cw)continue;const v=D[yy*cw+xx];if(v&&(!m||v<m))m=v}}
    if(m)E[i]=m}
  const al=O.canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,cw,ch).data,A=new Uint8Array(n);for(let i=0;i<n;i++)A[i]=al[i*4+3];
  c={dd,cv:O.canvas,w:cw,h:ch,D:E,A};decCache.set(O,c);return c;
}
function planeZ(d,docY){if(d.mode==='floor'){const t=Math.max(0,Math.min(1,docY/S().docH));return d.top+(d.bottom-d.top)*t}return d.z}
function softOf(d){const r=range();return Math.max(1e-4,(d.soft==null?2:d.soft)/100*Math.max(0.01,r.hi-r.lo))}

/* ---------- the mask of 3D surfaces in front of a layer ---------- */
const maskCache=new WeakMap();
function maskFor(L){
  const occ=occluders(L);if(!occ.length)return null;
  const d=L.depth,W=S().docW,H=S().docH;
  const key=JSON.stringify([W,H,d.mode,d.z,d.top,d.bottom,d.soft,occ.map(O=>[oid(O),O.x|0,O.y|0,O.rot||0,O.canvas.width,O.canvas.height,oid(O.s3dDepth),oid(O.canvas)])]);
  const hit=maskCache.get(L);if(hit&&hit.key===key)return hit.c;
  const M=(hit&&hit.c&&hit.c.width===W&&hit.c.height===H)?hit.c:mk(W,H),g=M.getContext('2d');
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  const soft=softOf(d);
  for(const O of occ){
    const dc=decode(O),cw=dc.w,ch=dc.h,D=dc.D,A=dc.A,ox=O.x||0,oy=O.y||0;
    const t=mk(cw,ch),tx=t.getContext('2d'),im=tx.createImageData(cw,ch),o=im.data;
    for(let y=0;y<ch;y++){const zp=planeZ(d,oy+y),row=y*cw;
      for(let x=0;x<cw;x++){const i=row+x,dv=D[i];if(!dv)continue;
        let a=(zp-dv)/soft+0.5;if(a<=0)continue;if(a>1)a=1;
        o[i*4+3]=a*A[i]}}
    tx.putImageData(im,0,0);
    const rot=((O.rot||0)*Math.PI/180)||0;
    if(rot){g.save();g.translate(ox+cw/2,oy+ch/2);g.rotate(rot);g.drawImage(t,-cw/2,-ch/2);g.restore()}else g.drawImage(t,ox,oy);
  }
  maskCache.set(L,{key,c:M});
  if(panel&&panel.L===L)queueTint();
  return M;
}

/* ---------- drawing a depth layer ---------- */
let scratch=null;
function drawDepthLayer(x,L,ex,plain){
  const M=maskFor(L);if(!M)return false;
  const W=S().docW,H=S().docH;
  if(!scratch||scratch.width!==W||scratch.height!==H)scratch=mk(W,H);
  const sx=scratch.getContext('2d');sx.setTransform(1,0,0,1,0,0);sx.globalAlpha=1;sx.globalCompositeOperation='source-over';sx.clearRect(0,0,W,H);
  const b=L.blend;L.blend='source-over';try{plain(sx,L,ex)}finally{L.blend=b}
  sx.globalAlpha=1;sx.globalCompositeOperation='destination-out';sx.drawImage(M,0,0);sx.globalCompositeOperation='source-over';
  if(window.SupBlendX.has(b)&&x.canvas.width===W&&x.canvas.height===H)window.SupBlendX.mix(x,scratch,b,1,0,0);else{x.save();x.globalAlpha=1;try{x.globalCompositeOperation=(!b||b==='normal')?'source-over':b}catch(e){x.globalCompositeOperation='source-over'}
  x.drawImage(scratch,0,0);x.restore()}
  return true;
}

/* ---------- depth under a point ---------- */
function sampleAt(px,py){
  const occ=getPlan().occ.slice().reverse();
  for(const O of occ){const dc=decode(O),cw=dc.w,ch=dc.h;let u=px-(O.x||0),v=py-(O.y||0);
    const rot=((O.rot||0)*Math.PI/180)||0;if(rot){const cx=cw/2,cy=ch/2,dx=u-cx,dy=v-cy,c=Math.cos(-rot),s=Math.sin(-rot);u=cx+dx*c-dy*s;v=cy+dx*s+dy*c}
    u=Math.floor(u);v=Math.floor(v);if(u<0||v<0||u>=cw||v>=ch)continue;const z=dc.D[v*cw+u];if(z)return z}
  return null;
}
function range(){let lo=Infinity,hi=0,far=0;(function w(a){for(const L of a||[]){if(L.type==='group')w(L.children);else if(isOcc(L)){lo=Math.min(lo,L.s3dDepth.lo);hi=Math.max(hi,L.s3dDepth.hi);far=Math.max(far,L.s3dDepth.far)}}})(S().layers);
  if(!(hi>0))return {lo:0,hi:10,far:10};return {lo,hi,far}}

/* painting on a rotated or offset 3D layer bakes it to the document: move its depth along */
function expand(L,ox,oy,rot,w0,h0){
  const dd=L.s3dDepth;if(!dd||!dd.c)return;
  const n=mk(S().docW,S().docH),g=n.getContext('2d');g.imageSmoothingEnabled=false;
  if(rot){g.translate(ox+w0/2,oy+h0/2);g.rotate(rot*Math.PI/180);g.drawImage(dd.c,-w0/2,-h0/2,w0,h0)}else g.drawImage(dd.c,ox,oy,w0,h0);
  // rotation leaves blended pixels at the edges of each surface: drop anything not fully covered
  const im=g.getImageData(0,0,n.width,n.height),p=im.data;for(let i=3;i<p.length;i+=4)if(p[i]<255)p[i]=0;g.setTransform(1,0,0,1,0,0);g.putImageData(im,0,0);
  L.s3dDepth={c:n,far:dd.far,lo:dd.lo,hi:dd.hi};
}

/* ---------- panel ---------- */
let panel=null,tintCv=null,tintQ=false;
function defaults(){const r=range(),mid=(r.lo+r.hi)/2;return {on:true,mode:'flat',z:+mid.toFixed(2),top:+(r.hi*1.05).toFixed(2),bottom:+(r.lo*0.9).toFixed(2),soft:2}}
function active(){try{const A=C().getActive();return A&&A.type!=='group'?A:null}catch(e){return null}}
function changed(push){try{resetPlan();C().invalidateFlat();C().render()}catch(e){}if(push)try{C().pushHistory('Layer depth')}catch(e){}queueTint();syncOpt()}
function fmt(v){return (Math.round(v*100)/100).toString()}
function sliderRow(id,label,val,r){const lo=Math.max(0,r.lo-(r.hi-r.lo)*0.25),hi=r.hi+(r.hi-r.lo)*0.25+0.01,st=Math.max(0.001,(hi-lo)/400);
  return `<div class="dpRow"><label for="${id}">${label}</label><input type="range" id="${id}" min="${fmt(lo)}" max="${fmt(hi)}" step="${st}" value="${val}"><input type="number" id="${id}N" step="${st}" value="${fmt(val)}"><button class="iconBtn dpPick" data-pick="${id}" title="Pick from the 3D render: click a surface on the canvas">${window.ico?window.ico('pipette'):'⌖'}</button></div>`}
function open(){
  if(!panel){
    const el=document.createElement('div');el.id='depthWin';el.setAttribute('role','dialog');el.setAttribute('aria-label','Depth with 3D');
    el.innerHTML='<div class="dpHead"><b>Depth with 3D</b><button class="iconBtn" id="dpX" title="Close">'+(window.ico?window.ico('x'):'×')+'</button></div><div id="dpBody"></div>';
    document.body.appendChild(el);el.querySelector('#dpX').onclick=close;
    el.addEventListener('keydown',e=>e.stopPropagation());
    // drag by the header
    const hd=el.querySelector('.dpHead');hd.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;const r=el.getBoundingClientRect(),sx=e.clientX-r.left,sy=e.clientY-r.top;
      const mv=(ev)=>{el.style.left=Math.max(0,Math.min(innerWidth-60,ev.clientX-sx))+'px';el.style.top=Math.max(0,Math.min(innerHeight-40,ev.clientY-sy))+'px';el.style.right='auto';el.style.bottom='auto'};
      const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up)});
    panel={el,L:null,lastId:null,timer:setInterval(()=>{const A=active();if((A&&A.id)!==panel.lastId)draw()},400),tint:true};
  }
  panel.el.style.display='';draw();
}
function close(){if(!panel)return;clearInterval(panel.timer);panel.el.remove();panel=null;pickEnd();if(tintCv)tintCv.style.display='none'}
function draw(){
  if(!panel)return;const A=active(),b=panel.el.querySelector('#dpBody');panel.L=A;panel.lastId=A&&A.id;
  if(!anyOccluder()){b.innerHTML='<p class="dpHint">Place a 3D render on the canvas first (<b>Create › 3D › 3D Studio…</b>, then <b>Place on canvas</b>). It is saved with a depth map, and any 2D layer can then sit in front of, behind or between its surfaces.</p>';queueTint();return}
  if(!A){b.innerHTML='<p class="dpHint">Select a layer to give it a depth.</p>';queueTint();return}
  if(isOcc(A)){b.innerHTML='<p class="dpHint"><b>'+esc(A.name)+'</b> is a 3D render: it provides the depth. Select a paint layer to place it among the 3D surfaces.</p><div class="btnRow"><button class="btn" id="dpNew">New paint layer in depth</button></div>';b.querySelector('#dpNew').onclick=newLayer;queueTint();return}
  const d=A.depth||defaults(),r=range(),on=!!(A.depth&&A.depth.on);
  b.innerHTML=`<div class="dpLayer">${esc(A.name)}</div>
    <label class="dpChk"><input type="checkbox" id="dpOn" ${on?'checked':''}> Hide this layer behind closer 3D surfaces</label>
    <div id="dpOpts" style="${on?'':'opacity:.45;pointer-events:none'}">
      <div class="seg dpSeg" role="radiogroup" aria-label="Plane"><button role="radio" data-mode="flat" aria-checked="${d.mode!=='floor'}" class="${d.mode!=='floor'?'on':''}">Flat</button><button role="radio" data-mode="floor" aria-checked="${d.mode==='floor'}" class="${d.mode==='floor'?'on':''}">Floor (tilted)</button></div>
      ${d.mode==='floor'?sliderRow('dpTop','Top edge',d.top,r)+sliderRow('dpBot','Bottom edge',d.bottom,r):sliderRow('dpZ','Depth',d.z,r)}
      <div class="dpRow"><label for="dpSoft">Soft edge</label><input type="range" id="dpSoft" min="0" max="20" step="0.5" value="${d.soft==null?2:d.soft}"><span class="dpVal">${fmt(d.soft==null?2:d.soft)}%</span></div>
      <label class="dpChk"><input type="checkbox" id="dpTint" ${panel.tint?'checked':''}> Tint the 3D surfaces in front of this layer</label>
      <p class="dpHint">Scene units from the camera. The 3D render spans ${fmt(r.lo)} – ${fmt(r.hi)}. Paint freely: strokes behind a closer surface are hidden, strokes in front stay on top.</p>
    </div>
    <div class="btnRow"><button class="btn" id="dpNew">New paint layer here</button></div>`;
  const set=(k,v)=>{A.depth=Object.assign(A.depth||defaults(),{[k]:v});};
  b.querySelector('#dpOn').onchange=(e)=>{if(e.target.checked){A.depth=Object.assign(A.depth||defaults(),{on:true})}else if(A.depth)A.depth.on=false;changed(true);draw()};
  b.querySelectorAll('[data-mode]').forEach(x=>x.onclick=()=>{set('mode',x.dataset.mode);changed(true);draw()});
  const bind=(id,k)=>{const s=b.querySelector('#'+id);if(!s)return;const n=b.querySelector('#'+id+'N');
    s.oninput=()=>{set(k,+s.value);n.value=fmt(+s.value);changed(false)};s.onchange=()=>changed(true);
    n.onchange=()=>{const v=+n.value;if(!Number.isFinite(v)||v<0)return;set(k,v);s.value=v;changed(true)}};
  bind('dpZ','z');bind('dpTop','top');bind('dpBot','bottom');
  const sf=b.querySelector('#dpSoft');sf.oninput=()=>{set('soft',+sf.value);b.querySelector('.dpVal').textContent=fmt(+sf.value)+'%';changed(false)};sf.onchange=()=>changed(true);
  b.querySelector('#dpTint').onchange=(e)=>{panel.tint=e.target.checked;queueTint()};
  b.querySelectorAll('[data-pick]').forEach(x=>x.onclick=()=>pickStart(x.dataset.pick));
  b.querySelector('#dpNew').onclick=newLayer;
  queueTint();
}
function newLayer(){
  const A=active(),d=Object.assign({},(A&&A.depth&&!isOcc(A))?A.depth:defaults(),{on:true});
  try{const L=C().addLayer('Depth paint',C().mkCanvas(S().docW,S().docH));L.depth=d;C().pushHistory('New depth layer');window.refreshLayersUI&&window.refreshLayersUI();changed(false);
    try{UI().setTool('brush')}catch(e){}toast('New layer at depth '+fmt(d.mode==='floor'?d.bottom:d.z)+' — paint away')}catch(e){console.warn(e)}
  draw();
}

/* pick a depth by clicking the canvas */
let pickFor=null;
function pickStart(id){pickFor=id;document.body.classList.add('dpPicking');supHint('Click a 3D surface on the canvas to take its depth (Esc cancels)');
  addEventListener('pointerdown',pickDown,true);addEventListener('keydown',pickKey,true)}
function pickEnd(){pickFor=null;document.body.classList.remove('dpPicking');removeEventListener('pointerdown',pickDown,true);removeEventListener('keydown',pickKey,true)}
function pickKey(e){if(e.key==='Escape'){e.stopPropagation();pickEnd()}}
function pickDown(e){
  const cv=document.getElementById('overlayCanvasEl');if(!cv||!pickFor)return;const r=cv.getBoundingClientRect();
  if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom){if(!e.target.closest('#depthWin'))pickEnd();return}
  e.preventDefault();e.stopImmediatePropagation();
  const x=(e.clientX-r.left)/r.width*S().docW,y=(e.clientY-r.top)/r.height*S().docH,z=sampleAt(x,y),id=pickFor;pickEnd();
  if(z==null){toast('No 3D surface there');return}
  const A=active();if(!A)return;const k={dpZ:'z',dpTop:'top',dpBot:'bottom'}[id]||'z';
  // just in front of the clicked surface, so paint there shows on it
  A.depth=Object.assign(A.depth||defaults(),{on:true,[k]:+(z*0.995).toFixed(3)});changed(true);draw();toast('Depth set to '+fmt(z));
}

/* tint: show which 3D surfaces cover the active depth layer */
function queueTint(){if(tintQ)return;tintQ=true;requestAnimationFrame(()=>{tintQ=false;drawTint()})}
function drawTint(){
  const stage=document.getElementById('stageEl');if(!stage)return;
  if(!tintCv){tintCv=document.createElement('canvas');tintCv.id='depthTint';tintCv.setAttribute('aria-hidden','true');stage.appendChild(tintCv)}
  const L=panel&&panel.L;if(!panel||!panel.tint||!L||!L.depth||!L.depth.on||!occluders(L).length){tintCv.style.display='none';return}
  const M=maskFor(L);if(!M){tintCv.style.display='none';return}
  const W=S().docW,H=S().docH,k=Math.min(1,1200/Math.max(W,H));
  tintCv.width=Math.max(1,Math.round(W*k));tintCv.height=Math.max(1,Math.round(H*k));
  const g=tintCv.getContext('2d');g.clearRect(0,0,tintCv.width,tintCv.height);g.drawImage(M,0,0,tintCv.width,tintCv.height);
  g.globalCompositeOperation='source-in';g.fillStyle='rgba(255,64,160,0.38)';g.fillRect(0,0,tintCv.width,tintCv.height);g.globalCompositeOperation='source-over';
  tintCv.style.display='';
}

/* options bar: depth slider next to the brush while painting on a depth layer */
let optEl=null;
function syncOpt(){if(!optEl)return;const A=active(),w=optEl.querySelector('.dpOpt');if(!w)return;const on=!!(A&&A.depth&&A.depth.on&&A.depth.mode!=='floor');w.style.display=on?'inline-flex':'none';if(on){const s=w.querySelector('input');if(document.activeElement!==s){const r=range();s.min=Math.max(0,r.lo-(r.hi-r.lo)*0.25);s.max=r.hi+(r.hi-r.lo)*0.25+0.01;s.step=Math.max(0.001,(s.max-s.min)/400);s.value=A.depth.z}w.querySelector('.dpOv').textContent=fmt(A.depth.z)}}
window.SupOptExt=window.SupOptExt||[];
window.SupOptExt.push({tools:['brush','eraser','smudge','blur','clone','heal','healbrush','bucket','gradient','shape','text','pen'],
  html:()=>'<span class="dpOpt" style="display:none;align-items:center;gap:6px" title="This layer\'s depth among the 3D surfaces (Layer › Depth with 3D…)"><span class="lbl">Depth</span><input type="range" style="width:110px" aria-label="Layer depth"><span class="dpOv" style="min-width:34px;color:var(--dim)"></span></span>',
  wire:(el)=>{optEl=el;const w=el.querySelector('.dpOpt');if(!w)return;const s=w.querySelector('input');
    s.oninput=()=>{const A=active();if(!A||!A.depth)return;A.depth.z=+s.value;w.querySelector('.dpOv').textContent=fmt(+s.value);changed(false);if(panel)draw()};
    s.onchange=()=>changed(true);
    syncOpt();}});
// follows layer changes made elsewhere (layers panel, undo)
setInterval(()=>{if(optEl&&document.body.contains(optEl))syncOpt()},500);

/* ---------- menus, styles ---------- */
function boot(){
  try{const M=UI().MENUS;const add=(menu,after)=>{const m=M.find(x=>x.label===menu);if(!m||m.items.some(i=>i&&i.label==='Depth with 3D…'))return;let at=m.items.findIndex(i=>i&&i.label&&i.label.startsWith(after));m.items.splice(at<0?m.items.length:at+1,0,{label:'Depth with 3D…',fn:open})};
    add('Layer','Layer style');add('3D','3D Studio');UI().buildMenus&&UI().buildMenus()}catch(e){console.warn(e)}
  const st=document.createElement('style');st.textContent=`
#depthWin{position:fixed;right:18px;bottom:64px;width:300px;z-index:440;background:var(--panel,#1c1c21);color:var(--txt,#e8e8ec);border:1px solid var(--line,#33333b);border-radius:min(var(--rad,0px),10px);box-shadow:0 14px 40px rgba(0,0,0,.45);font-size:12px}
#depthWin .dpHead{display:flex;align-items:center;justify-content:space-between;padding:8px 10px;border-bottom:1px solid var(--line,#33333b);cursor:move}
#depthWin #dpBody{padding:10px}
#depthWin .dpLayer{font-weight:600;margin-bottom:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#depthWin .dpChk{display:flex;gap:6px;align-items:center;margin:6px 0}
#depthWin .dpRow{display:grid;grid-template-columns:72px 1fr 58px 26px;gap:6px;align-items:center;margin:6px 0}
#depthWin .dpRow input[type=number]{width:100%}
#depthWin .dpRow .dpVal{grid-column:3/5;color:var(--dim)}
#depthWin .dpSeg{display:flex;gap:4px;margin:8px 0}#depthWin .dpSeg button{flex:1;padding:5px;border-radius:min(var(--rad,0px),6px);border:1px solid var(--line,#33333b);background:transparent;color:inherit;cursor:pointer}#depthWin .dpSeg button.on{background:var(--accent,#3b82f6);border-color:transparent;color:#fff}
#depthWin .dpHint{color:var(--dim,#9a9aa5);margin:6px 0;line-height:1.45}
#depthTint{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2}
body.dpPicking #displayCanvasEl,body.dpPicking #overlayCanvasEl{cursor:crosshair!important}`;
  document.head.appendChild(st);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,60));else setTimeout(boot,60);

window.SupDepth={isDeferred,afterList,drawDepthLayer,resetPlan,maskFor,sampleAt,range,expand,open,close,decode,isOcc};
})();
