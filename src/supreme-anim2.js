/* Supreme animation, part 2 — camera, motion paths, dope sheet and lip sync.
   Classic script; works through the hooks window.SupAnim exposes.
   - Camera: each frame keeps {x,y,z,r} (centre, zoom, roll°). Previews, thumbnails and
     every export look through it. Drag the frame on the canvas to pan, the corner to zoom,
     the top knob to roll. Tweens move the camera too.
   - Motion path: the active layer's path across frames, drawn on the canvas. Drag a dot
     to move that frame's position, or draw a path and send the layer along it.
   - Dope sheet: a grid of layers × frames. Click a cell to show/hide that layer in that frame.
   - Lip sync: reads the loudness of the sound track and picks a mouth drawing per frame
     from a folder (closed at the bottom, wide open at the top).
   Exposes window.SupAnimX. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,AN=()=>window.SupAnim;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const isGroup=(L)=>L&&L.type==='group';
const anim=()=>S().anim;
const open=()=>{try{return AN().isOpen()}catch(e){return false}};
const curF=()=>{const A=anim();return A&&A.frames[A.cur]};
const $=(s)=>document.querySelector(s);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

/* ================= camera ================= */
function defCam(){return {x:S().docW/2,y:S().docH/2,z:1,r:0}}
function camOn(on){
  if(!anim()||!!anim().camOn===!!on)return;
  AN().change(on?'Camera on':'Camera off',(A)=>{A.camOn=!!on;if(on){const c=S().cam||defCam();S().cam=Object.assign({},c);for(const f of A.frames)if(!f.cam)f.cam=Object.assign({},c)}});
  AN().bump();AN().drawAll();overlay();
}
const shot=()=>C().pushMerged('Camera shot',1500);
function setCam(c,record){
  const A=anim();if(!A)return;
  c.z=clamp(+c.z||1,0.1,20);S().cam=Object.assign({},c);
  if(record!==false){const f=curF();if(f)f.cam=Object.assign({},c)}
  overlay();scheduleRedraw();
}
let redrawQ=false;
function scheduleRedraw(){if(redrawQ)return;redrawQ=true;requestAnimationFrame(()=>{redrawQ=false;try{AN().drawAll()}catch(e){}})}
function camPane(){
  const el=$('#tlCamPane');if(!el)return;
  const A=anim(),on=!!(A&&A.camOn),c=S().cam||defCam();
  const sig=on+'|'+[c.x,c.y,c.z,c.r].map(v=>Math.round(v*100)).join(',');
  if(el.dataset.sig===sig)return;el.dataset.sig=sig;
  el.innerHTML=`<label class="tl-ck" title="Frame the shot: previews and exports look through the camera"><input type="checkbox" id="tlCamOn" ${on?'checked':''}> ${ico('video')} Use camera</label>
  ${on?`<div class="tl-hint">Drag the frame on the canvas to pan · corner to zoom · top knob to roll. Each frame keeps its own shot; tweens move between them.</div>
  <div class="tl-row">Pan X <input type="number" id="tlCamX" value="${Math.round(c.x)}" style="width:64px"> Y <input type="number" id="tlCamY" value="${Math.round(c.y)}" style="width:64px"></div>
  <div class="tl-row">Zoom <input type="range" id="tlCamZ" min="0.25" max="6" step="0.05" value="${c.z}" style="flex:1"><span style="width:38px;text-align:right">${c.z.toFixed(2)}×</span></div>
  <div class="tl-row">Roll <input type="range" id="tlCamR" min="-180" max="180" step="1" value="${Math.round(c.r)}" style="flex:1"><span style="width:38px;text-align:right">${Math.round(c.r)}°</span></div>
  <div class="tl-row"><button class="tb sm" id="tlCamReset">Reset shot</button><button class="tb sm" id="tlCamAll" title="Use this shot in every frame">Use in all frames</button></div>
  <div class="tl-row"><button class="tb sm" id="tlCamShake" title="Add a little random camera shake to every frame">Shake</button><button class="tb sm" id="tlCamPush" title="Zoom in slowly from the first frame to the last">Slow push-in</button></div>`:''}`;
  const q=(s)=>el.querySelector(s);
  q('#tlCamOn').onchange=(e)=>{camOn(e.target.checked);el.dataset.sig=''};
  if(!on)return;
  const cc=()=>Object.assign({},S().cam||defCam());
  q('#tlCamX').onchange=(e)=>{const c=cc();c.x=+e.target.value||0;setCam(c);shot()};
  q('#tlCamY').onchange=(e)=>{const c=cc();c.y=+e.target.value||0;setCam(c);shot()};
  q('#tlCamZ').oninput=(e)=>{const c=cc();c.z=+e.target.value;setCam(c)};
  q('#tlCamR').oninput=(e)=>{const c=cc();c.r=+e.target.value;setCam(c)};
  q('#tlCamZ').onchange=q('#tlCamR').onchange=shot;q('#tlCamReset').onclick=()=>{setCam(defCam());shot()};
  q('#tlCamAll').onclick=()=>{const c=cc();AN().change('Shot for all frames',(A)=>{for(const f of A.frames)f.cam=Object.assign({},c)});toast('Shot used in all frames')};
  q('#tlCamShake').onclick=()=>{const amp=Math.max(S().docW,S().docH)*0.006;AN().change('Camera shake',(A)=>{for(const f of A.frames){const b=f.cam||defCam();f.cam={x:b.x+(Math.random()*2-1)*amp,y:b.y+(Math.random()*2-1)*amp,z:b.z,r:b.r+(Math.random()*2-1)*0.6}}});toast('Shake added')};
  q('#tlCamPush').onclick=()=>{const A=anim(),n=A.frames.length;if(n<2){toast('Needs at least two frames');return}const b=A.frames[0].cam||defCam();AN().change('Camera push-in',()=>A.frames.forEach((f,i)=>{const t=i/(n-1),e=t*t*(3-2*t);f.cam={x:(f.cam||b).x,y:(f.cam||b).y,z:b.z*(1+0.35*e),r:(f.cam||b).r}}));toast('Push-in added')};
}

/* ---------- on-canvas overlay (camera frame + motion path) ---------- */
let svg=null;
function scale(){const o=document.querySelector('#overlayCanvasEl');if(!o)return 1;const r=o.getBoundingClientRect();return r.width/S().docW||1}
function toDoc(e){const o=document.querySelector('#overlayCanvasEl'),r=o.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH}}
function leafCenter(L,p){const w=L.canvas.width,h=L.canvas.height;return [(p&&p.x!=null?+p.x:+L.x||0)+w/2,(p&&p.y!=null?+p.y:+L.y||0)+h/2]}
function overlay(){
  const stage=document.getElementById('stageEl');if(!stage)return;
  const A=anim(),show=open()&&A&&!AN().isPlaying()&&(A.camOn||A.showPath||pathDraw);
  if(!show){if(svg){svg.remove();svg=null}return}
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('class','animGuide');stage.appendChild(svg);svg.addEventListener('pointerdown',onDown)}
  const W=S().docW,H=S().docH,k=1/scale();
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('preserveAspectRatio','none');
  let h='';
  if(pathDraw)h+=`<rect class="catch" x="${-W}" y="${-H}" width="${W*3}" height="${H*3}"/>`+(pathPts.length>1?`<polyline class="drawn" points="${pathPts.map(p=>p.join(',')).join(' ')}"/>`:'');
  else if(A.showPath){
    const L=C().getActive();
    if(L&&!isGroup(L)){
      const pts=A.frames.map((f,i)=>({i,vis:!!f.vis[L.id],c:leafCenter(L,f.props[L.id])}));
      const vis=pts.filter(p=>p.vis);
      if(vis.length>1)h+=`<polyline class="path" points="${vis.map(p=>p.c.join(',')).join(' ')}"/>`;
      for(const p of vis)h+=`<circle class="pdot${p.i===A.cur?' cur':''}" data-pi="${p.i}" cx="${p.c[0]}" cy="${p.c[1]}" r="${(p.i===A.cur?6:4.5)*k}"/>`;
    }
  }
  if(A.camOn&&!pathDraw){
    const c=S().cam||defCam(),w=W/c.z,hh=H/c.z;
    h+=`<g transform="translate(${c.x} ${c.y}) rotate(${c.r})">
      <rect class="camHit" x="${-w/2}" y="${-hh/2}" width="${w}" height="${hh}" style="stroke-width:${14*k}"/>
      <rect class="cam" x="${-w/2}" y="${-hh/2}" width="${w}" height="${hh}"/>
      <line class="cam3" x1="${-w/6}" y1="${-hh/2}" x2="${-w/6}" y2="${hh/2}"/><line class="cam3" x1="${w/6}" y1="${-hh/2}" x2="${w/6}" y2="${hh/2}"/>
      <line class="cam3" x1="${-w/2}" y1="${-hh/6}" x2="${w/2}" y2="${-hh/6}"/><line class="cam3" x1="${-w/2}" y1="${hh/6}" x2="${w/2}" y2="${hh/6}"/>
      <circle class="camK" data-cam="zoom" cx="${w/2}" cy="${hh/2}" r="${7*k}"/>
      <line class="cam" x1="0" y1="${-hh/2}" x2="0" y2="${-hh/2-24*k}"/><circle class="camK" data-cam="roll" cx="0" cy="${-hh/2-24*k}" r="${6*k}"/>
      <text class="camT" x="${-w/2+6*k}" y="${-hh/2+16*k}" style="font-size:${12*k}px">CAM ${c.z.toFixed(2)}×</text></g>`;
  }
  svg.innerHTML=h;
}
let drag=null;
function onDown(e){
  const t=e.target,A=anim();if(!A)return;
  const p=toDoc(e);
  if(pathDraw){pathPts=[[p.x,p.y]];drag={kind:'draw'}}
  else if(t.dataset&&t.dataset.pi!=null){const i=+t.dataset.pi;const L=C().getActive();drag={kind:'dot',i,L,sx:p.x,sy:p.y,f:A.frames[i],px:+(A.frames[i].props[L.id]||{}).x||0,py:+(A.frames[i].props[L.id]||{}).y||0};if(i!==A.cur)AN().go(i)}
  else if(t.dataset&&t.dataset.cam){drag={kind:t.dataset.cam,c:Object.assign({},S().cam||defCam())}}
  else if(t.classList.contains('camHit')){drag={kind:'pan',sx:p.x,sy:p.y,c:Object.assign({},S().cam||defCam())}}
  else return;
  e.preventDefault();e.stopPropagation();
  try{svg.setPointerCapture(e.pointerId)}catch(err){}
  svg.onpointermove=onMove;svg.onpointerup=svg.onpointercancel=onUp;
}
function onMove(e){
  if(!drag)return;const p=toDoc(e),A=anim();
  if(drag.kind==='draw'){const l=pathPts[pathPts.length-1];if(Math.hypot(p.x-l[0],p.y-l[1])>2)pathPts.push([p.x,p.y]);overlay();return}
  if(drag.kind==='dot'){const L=drag.L,pr=drag.f.props[L.id]||(drag.f.props[L.id]={op:1,rot:0});pr.x=Math.round((drag.px+p.x-drag.sx)*100)/100;pr.y=Math.round((drag.py+p.y-drag.sy)*100)/100;if(drag.f===curF()){L.x=pr.x;L.y=pr.y;C().invalidateFlat();C().render()}overlay();scheduleRedraw();return}
  const c=Object.assign({},drag.c);
  if(drag.kind==='pan'){c.x=drag.c.x+(p.x-drag.sx);c.y=drag.c.y+(p.y-drag.sy)}
  else if(drag.kind==='zoom'){const d=Math.max(10,Math.hypot(p.x-c.x,p.y-c.y));c.z=clamp(Math.hypot(S().docW,S().docH)/2/d,0.1,20)}
  else if(drag.kind==='roll'){c.r=Math.atan2(p.x-c.x,-(p.y-c.y))*180/Math.PI;if(e.shiftKey)c.r=Math.round(c.r/15)*15}
  setCam(c);
}
function onUp(){
  const d=drag;drag=null;if(svg){svg.onpointermove=null;svg.onpointerup=null}
  if(!d)return;
  if(d.kind==='draw'){finishPath();return}
  if(d.kind==='dot')C().pushHistory('Move in frame');else shot();
  AN().bump();AN().drawAll();
}

/* ================= motion path ================= */
let pathDraw=false,pathPts=[];
function pathPane(){
  const el=$('#tlPathPane');if(!el)return;const A=anim();if(!A)return;
  const sig=(A.showPath?1:0)+'|'+(pathDraw?1:0);if(el.dataset.sig===sig)return;el.dataset.sig=sig;
  el.innerHTML=`<div class="tl-hint" style="margin-top:4px">${ico('route')} Motion path</div>
  <label class="tl-ck" title="Show the selected layer’s path across frames; drag a dot to move it in that frame"><input type="checkbox" id="tlPathShow" ${A.showPath?'checked':''}> Show path on canvas</label>
  <div class="tl-row"><button class="tb sm ${pathDraw?'play':''}" id="tlPathDraw" title="Draw a path on the canvas; the selected layer follows it over new frames">${pathDraw?'Drawing… (Esc)':'Draw path to follow'}</button>
  </div><div class="tl-row">Over <input type="number" id="tlPathN" min="2" max="240" value="${+S().pathFrames||12}" style="width:52px"> frames <label class="tl-ck"><input type="checkbox" id="tlPathOrient" ${S().pathOrient?'checked':''}> Turn along path</label></div>`;
  el.querySelector('#tlPathShow').onchange=(e)=>{A.showPath=e.target.checked;el.dataset.sig='';overlay()};
  el.querySelector('#tlPathN').onchange=(e)=>{S().pathFrames=Math.max(2,Math.min(240,+e.target.value||12))};
  el.querySelector('#tlPathOrient').onchange=(e)=>{S().pathOrient=e.target.checked};
  el.querySelector('#tlPathDraw').onclick=()=>{
    if(pathDraw){pathDraw=false;pathPts=[];el.dataset.sig='';pathPane();overlay();return}
    const L=C().getActive();if(!L||isGroup(L)){toast('Select the layer that should follow the path');return}
    pathDraw=true;pathPts=[];el.dataset.sig='';pathPane();overlay();supHint('Drag on the canvas to draw the path');
  };
}
window.addEventListener('keydown',(e)=>{if(pathDraw&&e.key==='Escape'){pathDraw=false;pathPts=[];const el=$('#tlPathPane');if(el)el.dataset.sig='';pathPane();overlay()}},true);
function finishPath(){
  pathDraw=false;const el=$('#tlPathPane');if(el)el.dataset.sig='';
  const pts=pathPts;pathPts=[];
  if(pts.length<2){pathPane();overlay();return}
  const n=Math.max(2,Math.min(240,Math.round(+(S().pathFrames||12))));
  followPath(pts,n);pathPane();overlay();
}
function followPath(pts,n){
  const A=anim(),L=C().getActive();if(!A||!L||isGroup(L))return;
  // arc-length table
  const len=[0];for(let i=1;i<pts.length;i++)len.push(len[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
  const T=len[len.length-1]||1;
  const at=(s)=>{let i=1;while(i<len.length-1&&len[i]<s)i++;const a=pts[i-1],b=pts[i],u=(s-len[i-1])/((len[i]-len[i-1])||1);return [a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,Math.atan2(b[1]-a[1],b[0]-a[0])]};
  AN().change('Follow path',()=>{
  const start=A.cur,base=A.frames[start];
  // make sure there are n frames from the current one on
  while(A.frames.length<start+n){const src=A.frames[A.frames.length-1];A.frames.push(JSON.parse(JSON.stringify(Object.assign({},src,{name:'Frame'}))))}
  const w=L.canvas.width,h=L.canvas.height,r0=+((base.props[L.id]||{}).rot)||0,a0=at(0)[2];
  for(let k=0;k<n;k++){
    const f=A.frames[start+k],[x,y,a]=at(T*k/(n-1));
    const pr=f.props[L.id]=Object.assign({op:1,rot:0},f.props[L.id]||{});
    pr.x=Math.round((x-w/2)*100)/100;pr.y=Math.round((y-h/2)*100)/100;f.vis[L.id]=true;
    if(S().pathOrient)pr.rot=Math.round((r0+(a-a0)*180/Math.PI)*100)/100;
  }
  A.frames.forEach((f,i)=>{if(/^Frame( \d+)?$/.test(f.name))f.name='Frame '+(i+1)});
  A.showPath=true});AN().bump();AN().drawAll();
  toast('“'+L.name+'” follows the path over '+n+' frames');
}

/* ================= dope sheet ================= */
let dopeOn=false;
function dope(){
  const box=$('#tlDope'),strip=$('#tlStrip'),btn=$('#tlDopeBtn');if(!box||!strip)return;
  if(btn){btn.classList.toggle('on',dopeOn);btn.setAttribute('aria-pressed',dopeOn);if(!btn.dataset.w){btn.dataset.w=1;btn.onclick=()=>{dopeOn=!dopeOn;dope()}}}
  box.hidden=!dopeOn;strip.hidden=dopeOn;
  if(!dopeOn)return;
  const A=anim();if(!A)return;
  const rows=[];const walk=(arr,d)=>{for(const L of [...(arr||[])].reverse()){rows.push([L,d]);if(isGroup(L)&&!L.collapsed)walk(L.children,d+1)}};walk(S().layers,0);
  const lid=S().activeId;
  let h=`<table class="dope"><thead><tr><th class="dn">Layer</th>${A.frames.map((f,i)=>`<th class="${i===A.cur?'cur':''}" data-f="${i}" title="${esc(f.name)}">${i+1}</th>`).join('')}</tr></thead><tbody>`;
  for(const [L,d] of rows){
    h+=`<tr class="${L.id===lid?'act':''}"><td class="dn" data-l="${L.id}" style="padding-left:${4+d*10}px" title="${esc(L.name)}">${isGroup(L)?ico('folder')+' ':''}${esc(L.name)}</td>`;
    let prev=null;
    A.frames.forEach((f,i)=>{
      const on=f.vis[L.id]===undefined?false:!!f.vis[L.id];
      const pj=JSON.stringify(f.props[L.id]||null);const key=on&&(prev===null||pj!==prev);prev=on?pj:null;
      h+=`<td class="c${on?' on':''}${key?' key':''}${i===A.cur?' cur':''}" data-l="${L.id}" data-f="${i}"></td>`;
    });
    h+='</tr>';
  }
  h+='</tbody></table>';
  box.innerHTML=h;
  box.querySelectorAll('[data-f]').forEach(td=>td.onclick=(e)=>{
    const i=+td.dataset.f,id=td.dataset.l;
    if(id)S().activeId=id;
    AN().go(i);
    if(id&&!e.shiftKey&&!e.altKey)AN().change(anim().frames[i].vis[id]?'Hide in frame':'Show in frame',(A)=>{const f=A.frames[i];f.vis[id]=!f.vis[id];if(f.vis[id]&&!f.props[id]){const L=AN().items().find(x=>x.id===id);if(L)f.props[id]=isGroup(L)?{op:1}:{x:+L.x||0,y:+L.y||0,op:1,rot:+L.rot||0}}});
  });
  box.querySelectorAll('td.dn').forEach(td=>td.onclick=()=>{S().activeId=td.dataset.l;try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}dope();overlay()});
  const c=box.querySelector('th.cur');if(c&&box.dataset.lastCur!==String(A.cur)){box.dataset.lastCur=A.cur;c.scrollIntoView({block:'nearest',inline:'nearest'})}
}

/* ================= lip sync ================= */
let audioBuf=null,audioUrl='';
async function decode(){
  const A=anim();if(!A||!A.sound)return null;
  if(audioBuf&&audioUrl===A.sound.url)return audioBuf;
  const b64=A.sound.url.split(',')[1]||'';const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
  const Ctx=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const ac=new Ctx(1,44100,44100);
  audioBuf=await new Promise((res,rej)=>{const p=ac.decodeAudioData(u.buffer,res,rej);if(p&&p.then)p.then(res,rej)});audioUrl=A.sound.url;
  return audioBuf;
}
function levels(buf,starts,durs){
  const ch=buf.getChannelData(0),sr=buf.sampleRate,out=[];
  for(let i=0;i<starts.length;i++){
    const a=Math.floor(starts[i]*sr),b=Math.min(ch.length,Math.floor((starts[i]+durs[i])*sr));let s=0,n=0;
    for(let j=a;j<b;j+=4){s+=ch[j]*ch[j];n++}
    out.push(n?Math.sqrt(s/n):0);
  }
  return out;
}
function mouthFolders(){const out=[];const walk=(arr)=>{for(const L of arr||[])if(isGroup(L)){if((L.children||[]).length>=2)out.push(L);walk(L.children)}};walk(S().layers);return out}
function lipPane(){
  const el=$('#tlLipPane');if(!el)return;const A=anim();if(!A)return;
  const folders=mouthFolders(),lip=A.lip||{};
  const sig=(A.sound?A.sound.name:'')+'|'+folders.map(f=>f.id+':'+f.children.length).join(',')+'|'+(lip.folder||'')+'|'+A.frames.length;
  if(el.dataset.sig===sig)return;el.dataset.sig=sig;
  el.innerHTML=`<div class="tl-hint">${ico('mic')} Put your mouth drawings in a folder, from <b>closed</b> (bottom) to <b>wide open</b> (top). Add a voice track on the Export tab, then press Sync.</div>
  <div class="tl-row">Mouth folder <select id="tlLipF" style="flex:1;min-width:0">${folders.length?folders.map(f=>`<option value="${f.id}" ${lip.folder===f.id?'selected':''}>${esc(f.name)} (${f.children.length})</option>`).join(''):'<option value="">No folder with 2+ layers</option>'}</select></div>
  <div class="tl-row">Frames/sec <select id="tlLipFps">${[8,10,12,15,24].map(v=>`<option ${(+lip.fps||12)===v?'selected':''}>${v}</option>`).join('')}</select>
    <label class="tl-ck" title="Ignore quiet background noise"><input type="range" id="tlLipGate" min="0" max="40" value="${lip.gate==null?8:lip.gate}" style="width:70px"> Gate</label></div>
  <div class="tl-row"><button class="tb sm play" id="tlLipGo" ${A.sound&&folders.length?'':'disabled'}>Sync to sound</button><span class="tl-hint" id="tlLipMsg">${A.sound?esc(A.sound.name):'No sound yet'}</span></div>
  <canvas id="tlLipWave" height="56" style="width:100%;height:56px;background:var(--tl-well,#111);border:1px solid var(--tl-line,#333);cursor:pointer" title="Click a frame’s slot to cycle its mouth shape"></canvas>`;
  const q=(s)=>el.querySelector(s);
  const save=()=>{A.lip={folder:q('#tlLipF').value,fps:+q('#tlLipFps').value,gate:+q('#tlLipGate').value}};
  q('#tlLipF').onchange=save;q('#tlLipFps').onchange=save;q('#tlLipGate').onchange=save;
  q('#tlLipGo').onclick=async()=>{save();try{await syncLips()}catch(err){console.warn(err);toast('Could not read that sound: '+(err&&err.message||err))}};
  q('#tlLipWave').onclick=(e)=>{
    const r=e.target.getBoundingClientRect(),x=(e.clientX-r.left)/r.width;
    const st=frameTimes(),T=st.total||1;let i=st.starts.findIndex((s,k)=>x*T>=s&&x*T<s+st.durs[k]);if(i<0)return;
    const G=folderById(A.lip&&A.lip.folder);if(!G)return;
    AN().go(i);AN().change('Mouth shape',(A)=>{const kids=G.children,f=A.frames[i];let cur=kids.findIndex(k=>f.vis[k.id]);cur=(cur+1)%kids.length;
    kids.forEach((k,j)=>f.vis[k.id]=j===cur);f.vis[G.id]=true});
  };
  drawWave();
}
function folderById(id){let r=null;const walk=(arr)=>{for(const L of arr||[]){if(L.id===id)r=L;if(isGroup(L))walk(L.children)}};walk(S().layers);return r}
function frameTimes(){const A=anim(),starts=[],durs=[];let t=0;for(const f of A.frames){starts.push(t);durs.push(+f.delay||0.1);t+=+f.delay||0.1}return {starts,durs,total:t}}
async function drawWave(){
  const cv=$('#tlLipWave');if(!cv)return;const A=anim();
  const w=Math.max(100,cv.clientWidth||200);cv.width=w;const g=cv.getContext('2d');g.clearRect(0,0,w,56);
  const st=frameTimes();
  let buf=null;try{buf=A.sound?await decode():null}catch(e){}
  const T=Math.max(st.total,buf?buf.duration:0)||1;
  if(buf){const ch=buf.getChannelData(0),step=Math.max(1,Math.floor(ch.length/w));g.fillStyle='rgba(120,160,255,.7)';for(let x=0;x<w;x++){const a=Math.floor(x/w*T*buf.sampleRate);let m=0;for(let j=a;j<a+step&&j<ch.length;j+=8)m=Math.max(m,Math.abs(ch[j]));g.fillRect(x,28-m*26,1,Math.max(1,m*52))}}
  g.fillStyle='rgba(255,255,255,.25)';st.starts.forEach((s,i)=>{const x=s/T*w;g.fillRect(x,0,1,56);if(i===A.cur){g.fillStyle='rgba(255,200,0,.25)';g.fillRect(x,0,st.durs[i]/T*w,56);g.fillStyle='rgba(255,255,255,.25)'}});
}
async function syncLips(){
  const A=anim(),lip=A.lip||{},G=folderById(lip.folder);
  if(!A.sound){toast('Add a sound on the Export tab first');return}
  if(!G){toast('Pick the folder with your mouth drawings');return}
  const buf=await decode();const fps=+lip.fps||12,dt=1/fps;let need=0;
  AN().change('Lip sync',()=>{
  // enough frames to cover the sound
  need=Math.ceil(buf.duration*fps);
  if(A.frames.length<need){const src=A.frames[A.frames.length-1];while(A.frames.length<need)A.frames.push(JSON.parse(JSON.stringify(Object.assign({},src,{name:'Frame '+(A.frames.length+1)}))))}
  // frames that fall inside the sound play at the lip-sync rate
  for(let i=0;i<Math.min(need,A.frames.length);i++)A.frames[i].delay=dt;
  const st=frameTimes(),lv=levels(buf,st.starts,st.durs);
  const peak=Math.max(1e-6,...lv),gate=(lip.gate==null?8:+lip.gate)/100;
  const kids=G.children,n=kids.length; // index 0 = bottom = closed
  let prev=0;
  A.frames.forEach((f,i)=>{
    let v=(lv[i]||0)/peak;v=v<gate?0:(v-gate)/(1-gate);
    let k=Math.round(Math.pow(v,0.7)*(n-1));
    prev=k;
    kids.forEach((c,j)=>f.vis[c.id]=j===k);f.vis[G.id]=true;
  });
  A.cur=0});AN().bump();AN().drawAll();
  const m=$('#tlLipMsg');if(m)m.textContent='Synced '+need+' frames';
  toast('Lip sync: '+need+' frames at '+fps+' fps');
}

/* ================= refresh ================= */
function refresh(){
  if(!open())return;
  try{camPane()}catch(e){console.warn(e)}
  try{pathPane()}catch(e){console.warn(e)}
  try{lipPane()}catch(e){console.warn(e)}
  try{dope()}catch(e){console.warn(e)}
  try{overlay()}catch(e){}
  try{const el=$('#tlLipPane');if(el&&el.offsetParent)drawWave()}catch(e){}
}
setInterval(()=>{try{if(!open()){if(svg){svg.remove();svg=null}}else overlay()}catch(e){}},300);

const st=document.createElement('style');
st.textContent=`.animGuide{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;overflow:visible}
.animGuide .camHit{fill:none;stroke:transparent;pointer-events:stroke;cursor:move;vector-effect:non-scaling-stroke}
.animGuide .cam{fill:none;stroke:#ffb020;stroke-width:2;vector-effect:non-scaling-stroke;pointer-events:none}
.animGuide .cam3{stroke:rgba(255,176,32,.35);stroke-width:1;vector-effect:non-scaling-stroke}
.animGuide .camK{fill:#ffb020;stroke:#111;stroke-width:1;vector-effect:non-scaling-stroke;pointer-events:all;cursor:pointer}
.animGuide .camT{fill:#ffb020;font-family:Inter,sans-serif;font-weight:700}
.animGuide .path{fill:none;stroke:#ff5fa2;stroke-width:1.5;stroke-dasharray:5 4;vector-effect:non-scaling-stroke}
.animGuide .pdot{fill:#ff5fa2;stroke:#fff;stroke-width:1;vector-effect:non-scaling-stroke;pointer-events:all;cursor:grab}
.animGuide .pdot.cur{fill:#fff;stroke:#ff5fa2;stroke-width:2}
.animGuide .catch{fill:rgba(0,0,0,.001);pointer-events:all;cursor:crosshair}
.animGuide .drawn{fill:none;stroke:#ff5fa2;stroke-width:2.5;vector-effect:non-scaling-stroke}
#timelineBarEl #tlDope{flex:1;overflow:auto;background:var(--tl-well);border:1px solid var(--tl-line);min-height:0}
#timelineBarEl .dope{border-collapse:collapse;font-size:11px;-webkit-user-select:none;user-select:none}
#timelineBarEl .dope th,#timelineBarEl .dope td{border:1px solid var(--tl-line,#2c2c33);padding:0}
#timelineBarEl .dope th{position:sticky;top:0;background:#1d1d22;color:var(--tl-dim);min-width:20px;height:20px;font-weight:600;cursor:pointer}
#timelineBarEl .dope th.cur{background:var(--acc,#4f7cff);color:#fff}
#timelineBarEl .dope .dn{position:sticky;left:0;background:#1d1d22;text-align:left;min-width:120px;max-width:160px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:6px;cursor:pointer;color:#ddd;z-index:1}
#timelineBarEl .dope th.dn{z-index:2}
#timelineBarEl .dope tr.act .dn{color:#fff;background:#2a2a33}
#timelineBarEl .dope td.c{width:20px;height:20px;cursor:pointer}
#timelineBarEl .dope td.c.on{background:rgba(120,150,255,.35)}
#timelineBarEl .dope td.c.key{background:rgba(120,150,255,.55);box-shadow:inset 0 0 0 4px rgba(0,0,0,0)}
#timelineBarEl .dope td.c.key::after{content:'';display:block;width:6px;height:6px;border-radius:50%;background:#fff;margin:auto}
#timelineBarEl .dope td.c.cur{outline:1px solid var(--acc,#4f7cff);outline-offset:-1px}`;
document.head.appendChild(st);

window.SupAnimX={refresh,camOn,setCam,followPath,syncLips,dope:()=>{dopeOn=!dopeOn;dope()},overlay};
})();
