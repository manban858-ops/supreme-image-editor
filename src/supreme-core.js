/* Supreme core: state, layers, history, selection, composite, io */
(function(){
"use strict";
const $=(s)=>document.querySelector(s);
window.$S=$;
function clamp(v,a,b){return v<a?a:v>b?b:v}
function uid(){return 'L'+Math.random().toString(36).slice(2,9)}
/* Messages. What was just done is only written, quietly, into the bar at the foot of the window (in 3D Studio: into the picture's corner) and fades. A note over the picture is kept for what a person has to know:
   something didn't work or is missing, or the editor waits for them. It goes by itself, or with the next click. act: [label, fn] puts a button behind it; a note that says why something didn't work gets a "Why?"
   that opens the help. show: true = a note in any case. Work that takes a moment ("Opening 3D Studio…") gets a note only when it is still going on after half a second. */
const NEEDS=/n['’]t\b|cannot|could not|\bnot\b|\bno\b|nothing(?! was changed)|\bnone\b|failed|error|mistake|wrong|unsupported|unavailable|missing|\bneed(s|ed)?\b|\bfirst\b(?! (frame|scene|to)\b)|\btoo \w+|\b(is|are) (locked|hidden|gone|empty|offline)\b|already|at least|at most|unable|invalid|problem|sorry|blocked|denied|the most\b|\blimit\b|\benough\b|as many\b|, please$|still (running|at work)|one thing at a time|fold over|switched off|\bthe (browser|only)\b|has to\b|\bworks? (on|when)\b|than \S+ \S+ can\b|share one\b/i,
  ASKS=/^(only|that|bad|something|the page had|effects go|selection covers|click|choose|select|pick(?! media)|use|enter|add|make|give|finish|copy (a|some|the)|close|drop the|hover|mark|wait|open a|alt-click|start on|draw a|drag (on|a)|put it in place|now press|hold)\b/i,
  BUSY=/…$|^one moment/i,FAILS=/n['’]t\b|cannot|could not|failed|error|mistake|wrong|problem/i;
const telling=(m)=>{m=String(m).replace(/“[^”]*”/g,'“”');return NEEDS.test(m)||ASKS.test(m)};
function murmur(m,busy){for(const id of ['#sayEl','#s3Quiet']){const e=$(id);if(!e)continue;clearTimeout(e._h);e.textContent=e.title=m;e.classList.toggle('on',!!m);if(m)e._h=setTimeout(()=>e.classList.remove('on'),busy?15000:4200)}}
function hush(){const t=$('#toastEl');clearTimeout(t._h);clearTimeout(t._w);t.style.display='none';t._busy=false}
function toast(m,ms,act,show){
  const t=$('#toastEl');m=String(m==null?'':m);if(!act)try{act=window.SupHelp&&window.SupHelp.why?window.SupHelp.why(m):null}catch(e){}
  const busy=!act&&!show&&BUSY.test(m),note=!!(act||show||!busy&&telling(m));
  // a note that has only just come up stays, even when something small is done right after it
  if(!note&&t.style.display!=='none'&&!t._busy&&performance.now()-t._at<1500){murmur(m,busy);return}
  hush();t.textContent=m;if(!note){murmur(m,busy);if(busy)t._w=setTimeout(()=>put(m,3600,null,true),500);return}
  murmur('');put(m,Math.max(+ms||0,act?5200:0,Math.min(7000,Math.max(2600,1500+m.length*45))),act)}
function put(m,ms,act,busy){
  const t=$('#toastEl'),x=document.createElement('span'),I=window.ico;x.textContent=m;t.textContent='';if(I)t.innerHTML=I(busy?'loader':FAILS.test(m)?'triangle-alert':'info').replace(/>\s+/g,'>').replace(/\s+</g,'<').trim();t.appendChild(x);
  if(act){const b=document.createElement('button');b.type='button';b.textContent=act[0];b.onclick=(e)=>{e.stopPropagation();hush();act[1]()};t.appendChild(b)}
  t.className=busy?'busy':FAILS.test(m)?'warn':'';t._busy=!!busy;t._act=!!act;t._at=performance.now();t.style.display='flex';
  // at the top of the picture, where it covers no buttons; at the top of the window when a window or the start page is open
  const over=document.querySelector('#modalBackEl.show,#startEl'),v=over?null:[...document.querySelectorAll('#s3View,#viewPortEl')].find(e=>e.offsetWidth>200&&(e.id==='s3View'||!$('#s3View'))),r=v&&v.getBoundingClientRect(),z=t.offsetWidth?t.getBoundingClientRect().width/t.offsetWidth||1:1;
  t.style.left=(r?r.left+r.width/2:innerWidth/2)/z+'px';t.style.top=(r?Math.max(8,r.top+(v.id==='s3View'?46:12)):14)/z+'px';t._h=setTimeout(hush,ms)}
window.addEventListener('pointerdown',(e)=>{const t=$('#toastEl');if(t&&t.style.display==='flex'&&!t._act&&!t._busy&&performance.now()-t._at>500&&!t.contains(e.target))hush()},true);
function showLoader(v){$('#loaderEl').classList.toggle('show',!!v)}
// while the wait circle covers the page, or a plugin is at work, keys don't reach what is under it either (reloading and the browser's own keys do). Escape stops the plugin
window.addEventListener('keydown',(e)=>{const l=document.getElementById('loaderEl'),p=document.querySelector('#modalBackEl.show')?null:document.getElementById('plugCover');if(p&&p.contains(e.target)&&/^(Enter| |Tab)$/.test(e.key))return;if(p&&e.key==='Escape')p.querySelector('button').click();if(!p&&(!l||!l.classList.contains('show'))||/^F\d+$/.test(e.key)||(e.ctrlKey||e.metaKey)&&/^[rwtl]$/i.test(e.key))return;e.preventDefault();e.stopImmediatePropagation()},true);
function hexToRgb(h){h=h.replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h,16);return {r:(n>>16)&255,g:(n>>8)&255,b:n&255}}
function rgbToHex(r,g,b){return '#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('')}
function rgbToHsv(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);const d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360}const s=mx===0?0:d/mx;return {h,s,v:mx}}
function hsvToRgb(h,s,v){h=((h%360)+360)%360;const c=v*s,x=c*(1-Math.abs(((h/60)%2)-1)),m=v-c;let r=0,g=0,b=0;if(h<60){r=c;g=x}else if(h<120){r=x;g=c}else if(h<180){g=c;b=x}else if(h<240){g=x;b=c}else if(h<300){r=x;b=c}else{r=c;b=x}return {r:Math.round((r+m)*255),g:Math.round((g+m)*255),b:Math.round((b+m)*255)}}

const S={
  docW:1600, docH:1000, zoom:0.5, zoomSpeed:1, zoomWheel:'auto',
  layers:[], activeId:null,
  history:[], hIndex:-1, maxHist:60,
  tool:'move', paintingTarget:'layer',
  fore:'#000000', back:'#ffffff',
  brush:{size:40,hardness:100,opacity:100,flow:100,spacing:15},
  eraser:{size:60,hardness:100,opacity:100},
  fillTol:32, wandTol:32, feather:0,
  text:{font:'Inter, Arial, Helvetica, sans-serif',size:72,bold:false,italic:false,color:'#000000',stroke:0,strokeColor:'#000000',leading:1.2,tracking:0,scaleX:100,scaleY:100,baseline:0,align:'left',boxW:0,indent:0,spaceBefore:0,spaceAfter:0,underline:false,hyphenate:false,bg:null},
  shape:{fill:'#7c5cff',stroke:'#ffffff',strokeW:4,outline:false,shape:'rect',filled:true},
  outline:{size:14,color:'#ffffff',position:'outside',opacity:100},
  gradient:{c1:'#7c5cff',c2:'#00d4ff',type:'linear'},
  clone:{size:60,hardness:80,opacity:100,src:null},
  brushSmooth:35, brushSmoothOn:true, lassoSmooth:45, lassoSmoothOn:true, lassoDensity:35, lineSmooth:35, lineSmoothOn:true,
  autoXform:true,
  scopesOn:false, scopeMode:'parade',
  bgerase:{size:70,tol:70},  blur:{size:40,strength:50}, smudge:{size:40,strength:60},
  dodgeBurn:{size:80,exposure:30,mode:'dodge'},
  grid:false, guides:[], snap:true,
  docName:'Untitled', canvasLocked:false, notes:[],
  transform:null, drawing:null,
  selPath:null, quick:{b:0,c:0,s:0,t:0},
};
window.Sup=S; window.supToast=toast;
// how-to hints ("Drag handles · Enter commits…") stay quiet unless Preferences › Show tool hints is on
window.supHint=(m,ms)=>{try{if(S.showHints===true)toast(m,ms)}catch(e){}}; window.supLoader=showLoader;

function mkCanvas(w,h){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}
function cloneCanvas(c){const n=mkCanvas(c.width,c.height);n.getContext('2d').drawImage(c,0,0);return n}
/* Every canvas counts its own changes. Anything that keeps a result made from a layer (masks, effects, modifiers,
   thumbnails, undo steps, "is anything selected") keys it on verOf(), so it can never show or save old pixels. */
(function(){const P=CanvasRenderingContext2D.prototype;if(P._supVer)return;
  for(const k of ['drawImage','putImageData','fill','stroke','fillRect','strokeRect','clearRect','fillText','strokeText','reset']){
    const fn=P[k];if(typeof fn!=='function')continue;
    P[k]=function(){const c=this.canvas;if(c)c._v=(c._v|0)+1;return fn.apply(this,arguments)}}
  Object.defineProperty(P,'_supVer',{value:true});
})();
let cvSeq=0;
function verOf(c){return c?(c._cid||(c._cid=++cvSeq))+'.'+(c._v|0)+'.'+c.width:'0'}
// an unchanging copy of a canvas; the same copy is handed out until the canvas changes
function snapCanvas(c){if(!c)return null;const v=verOf(c);if(c._snap&&c._snap.v===v)return c._snap.c;const n=cloneCanvas(c);c._snap={v,c:n};return n}
/* ---------- saved states of a canvas (for undo) ----------
   The states of one canvas form a chain. Only one of them is kept as a whole picture (`full`); every other one is described by the
   rectangle that differs from its neighbour, before (b) and after (a). A brush stroke on a comic page then costs a few hundred kilobytes
   of undo memory instead of 35 MB, and undoing it only touches that rectangle. `full` travels along the chain to where it is needed. */
class Saved{constructor(w,h){this.w=w;this.h=h;this.full=null;this.up=null;this.down=null;this.p=null}}
const regionOf=(c,x,y,w,h)=>{const t=mkCanvas(w,h);t.getContext('2d').drawImage(c,-x,-y);return t};
function putRegion(c,r,x,y){const g=c.getContext('2d',{willReadFrequently:true});g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.filter='none';g.clearRect(x,y,r.width,r.height);g.drawImage(r,x,y);g.restore()}
// the steps from one state to another along the chain, or null when they don't belong together
function route(from,to){if(from===to)return [];const a=[],b=[];for(let n=from;n;n=n.up){if(n===to)return a;if(!n.p)break;a.push([n.p,'b'])}for(let n=to;n;n=n.up){if(n===from)return b.reverse();if(!n.p)break;b.push([n.p,'a'])}return null}
const wholeNode=(s)=>{if(s.full)return s;for(let n=s.up;n;n=n.up)if(n.full)return n;for(let n=s.down;n;n=n.down)if(n.full)return n;return null};
// the whole picture of a saved state: to look at or copy from, never to paint on; it stays right until another state of the same canvas is asked for
function fullOf(s){if(!s||!(s instanceof Saved))return s;if(s.full)return s.full;const n=wholeNode(s),r=n&&route(n,s);if(!r)return null;for(const [p,k] of r)putRegion(n.full,p[k],p.x,p.y);s.full=n.full;n.full=null;return s.full}
// a canvas ready to be drawn on: a turn or mirror left over from how it was made would send the next brush stroke to the wrong place
function clean(c){const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.filter='none';return g}
/* A tool that knows where it painted says so (touched); then only that rectangle is saved. */
function saveState(c){if(!c)return null;const v=verOf(c),q=c._saved;if(q&&q.v===v)return q.s;clean(c);const H=c._hint,n=new Saved(c.width,c.height);
  if(q&&H&&H.v0===q.v&&H.v1===v&&q.s.w===c.width&&q.s.h===c.height&&(H.x1-H.x0)*(H.y1-H.y0)<c.width*c.height*0.45){const F0=fullOf(q.s);
    if(F0){const x=H.x0,y=H.y0,w=Math.max(1,H.x1-x),h=Math.max(1,H.y1-y);n.p={x,y,b:regionOf(F0,x,y,w,h),a:regionOf(c,x,y,w,h)};putRegion(F0,n.p.a,x,y);n.full=F0;q.s.full=null;n.up=q.s;q.s.down=n;c._saved={v,s:n};c._hint=null;return n}}
  n.full=cloneCanvas(c);c._saved={v,s:n};return n}
/* The picture of a layer as it was when the last undo step was made, without copying it when nothing has changed since: what a stroke starts from. */
function baseOf(c){const q=c._saved;if(q&&q.v===verOf(c)){const f=fullOf(q.s);if(f)return f}return cloneCanvas(c)}
// a cancelled stroke put the saved picture back: the canvas shows that state again
function unchanged(c,base){const q=c._saved;if(q&&q.s.full===base){q.v=verOf(c);c._hint=null}}
// a live canvas showing a saved state: the one in use is brought there step by step when it belongs to the same chain
function liveFrom(s,now){if(!s)return null;
  if(!(s instanceof Saved)){const c=cloneCanvas(s);return c}
  const q=now&&now._saved;if(q&&q.v===verOf(now)){if(q.s===s)return now;const r=route(q.s,s);if(r){for(const [p,k] of r){const v0=verOf(now);putRegion(now,p[k],p.x,p.y);touched(now,v0,p.x,p.y,p.x+p.a.width,p.y+p.a.height)}fullOf(s);now._saved={v:verOf(now),s};now._hint=null;return now}}
  const f=fullOf(s);if(!f)return mkCanvas(s.w,s.h);const c=cloneCanvas(f);c._saved={v:verOf(c),s};return c}
// states that left the undo list: the oldest one kept no longer needs the way back to them
function trimSaved(list){const keep=new Set();const see=(s)=>{if(s instanceof Saved)keep.add(s)};
  for(const h of list){see(h.selImg);(function w(a){for(const L of a||[]){see(L.canvas);see(L.mask);see(L.fmask);if(L.smart)see(L.smart.src);if(L.children)w(L.children)}})(h.layers)}
  // the whole picture of a chain must not leave with a dropped state
  for(const s of keep){if(s.full)continue;const n=wholeNode(s);if(n&&!keep.has(n))fullOf(s)}
  for(const s of keep){if(!s.up)continue;let a=s.up;while(a&&!keep.has(a))a=a.up;if(!a){s.up.down=null;s.up=null;s.p=null}}}
const savedBytes=(s)=>s instanceof Saved?(s.full?s.w*s.h*4:0)+(s.p?(s.p.a.width*s.p.a.height+s.p.b.width*s.p.b.height)*4:0):s?s.width*s.height*4:0;
// the layers of an undo step as ordinary layers, for looking at them (before/after)
function layersOf(h){const real=(L)=>{const n=Object.assign({},L);for(const k of ['canvas','mask','fmask'])if(n[k] instanceof Saved)n[k]=cloneCanvas(fullOf(n[k]));if(n.children)n.children=n.children.map(real);n._thumb=undefined;return n};return h.layers.map(real)}

// ---------- selection mask ----------
let selCanvas=mkCanvas(1600,1000), selCtx=clean(selCanvas);
let drawN=0,flatCache=null,flatN=0,flatDirty=true,renderQueued=false;
function invalidateFlat(){flatDirty=true}
let flatBuf=null,strokeCache=null;
function compositeInto(c){try{window.SupDepth&&window.SupDepth.resetPlan()}catch(e){}const x=c.getContext('2d');x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over';x.clearRect(0,0,c.width,c.height);drawList(x,S.layers);return c}
// a small picture of the page, w wide: from the sheet on screen when that shows the whole page
function smallPic(w){const h=Math.max(1,Math.round(w*S.docH/S.docW)),t=mkCanvas(w,h),g=t.getContext('2d'),v=view;g.imageSmoothingQuality='high';
  if(v&&v.cc&&v.ok&&!windowed()&&v.doc===S.docW+'x'+S.docH&&!strokeCache){const f=w/S.docW;g.setTransform(f/v.q,0,0,f/v.q,0,0);g.drawImage(v.cc,v.x,v.y)}
  else if(!flatDirty&&flatCache&&flatCache.width===S.docW&&flatCache.height===S.docH||isDeep()){g.setTransform(w/S.docW,0,0,w/S.docW,0,0);drawBig(g,getFlatCached(),0,0)}
  else{g.setTransform(w/S.docW,0,0,w/S.docW,0,0);drawList(g,S.layers)}g.setTransform(1,0,0,1,0,0);return t}
function getFlatCached(){
  if(!flatDirty&&flatCache&&flatCache.width===S.docW&&flatCache.height===S.docH)return flatCache;
  if(!flatBuf||flatBuf.width!==S.docW||flatBuf.height!==S.docH)flatBuf=mkCanvas(S.docW,S.docH);
  compositeInto(flatBuf);flatCache=flatBuf;flatDirty=false;flatN++;return flatCache;
}
// the colour of one pixel of the finished picture, without putting the whole picture together
let dot=null;
function pixelAt(px,py){px=Math.floor(px);py=Math.floor(py);if(px<0||py<0||px>=S.docW||py>=S.docH)return null;
  if(!flatDirty&&flatCache&&flatCache.width===S.docW&&flatCache.height===S.docH)return flatCache.getContext('2d').getImageData(px,py,1,1).data;
  try{window.SupDepth&&window.SupDepth.resetPlan()}catch(e){}dot=dot||mkCanvas(1,1);const g=dot.getContext('2d',{willReadFrequently:true});g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(0,0,1,1);g.setTransform(1,0,0,1,-px,-py);drawList(g,S.layers);return g.getImageData(0,0,1,1).data}

/* ---------- what is on screen ----------
   The stack is cut into pieces ("units": a layer, a layer with the ones clipped to it, a folder that has to be drawn as a whole) and put
   together on a sheet (view.cc) at full, half, quarter… size, whichever is closest to the zoom; there every layer can be copied pixel for pixel,
   which is many times faster than shrinking each of them. The sheet is then shrunk or enlarged onto the screen once.
   Everything below and above the pieces that change is kept as ready-made pictures, so a redraw costs about as much as drawing the one layer
   being worked on, however many there are. When a tool says which rectangle of a canvas it changed (touched), only that rectangle is put
   together and sent to the screen. What may be reused is decided by comparing a description of every piece (scan), so nothing has to be
   announced: a piece whose description or pixels differ is drawn again.
   Zoomed in, the page is much larger than the part you can see: then sheet and screen canvas only cover the visible part and some room round
   it, and they follow when you scroll. The rest of the page stands under them as a small soft picture (under), so that scrolling fast or
   zooming out never shows a hole. */
let view=null;
/* A canvas changed only inside this rectangle (canvas pixels) since it had version v0. The screen (_t) and the undo list (_hint) each add
   these up until they have used them; a change nobody told about breaks the row, and then the whole canvas counts as changed. */
function touched(c,v0,x0,y0,x1,y1){const v1=verOf(c),X0=Math.max(0,Math.floor(x0)),Y0=Math.max(0,Math.floor(y0)),X1=Math.min(c.width,Math.ceil(x1)),Y1=Math.min(c.height,Math.ceil(y1)),none=X1<=X0||Y1<=Y0;
  for(const k of ['_t','_hint','_ph']){const t=c[k];if(t&&t.v1===v0){t.v1=v1;if(none)continue;if(t.x1<=t.x0){t.x0=X0;t.y0=Y0;t.x1=X1;t.y1=Y1}else{t.x0=Math.min(t.x0,X0);t.y0=Math.min(t.y0,Y0);t.x1=Math.max(t.x1,X1);t.y1=Math.max(t.y1,Y1)}}else c[k]={v0,v1,x0:X0,y0:Y0,x1:none?X0:X1,y1:none?Y0:Y1}}}
// Blend If: a layer that shows only where it, or the picture below it, is light or dark enough (supreme-blendif.js)
const bifOf=(L)=>{const B=window.SupBlendIf;return B&&L&&L.bif&&B.on(L)?B:null},bifLow=(L)=>{const B=bifOf(L);return !!B&&B.under(L)};
function flatUnits(arr,out){for(const u of units(arr)){const L=u[0];if(u.length===1&&isGroup(L)&&L.visible!==false&&(!L.blend||L.blend==='pass-through')&&!msk(L)&&!(+L.rot)&&!L._an&&opOf(L)>=1&&!bifOf(L))flatUnits(L.children,out);else out.push(u)}return out}
function scan(L,o,ok){if(L.visible===false){o.s+=L.id+',-;';return}
  const rot=+L.rot||0,M=msk(L);o.s+=L.id+','+opOf(L)+','+(L.blend||'')+','+rot+(L.clip?',c':'')+(L.bif?',i'+JSON.stringify(L.bif):'')+(L._an?',a'+JSON.stringify(L._an):'')+';';if(L._an)ok=false;const ok0=ok;ok=ok&&!rot;
  const G=isGroup(L),st=!G&&!L.adj&&layerStyled(L),md=!G&&!L.adj&&!!(L.mods&&L.mods.length&&window.SupMods&&window.SupMods.active(L)),sc=strokeCache&&strokeCache.id===L.id;
  // masks lie on the page and don't turn with a layer's own turn; effects reach further than the painted spot
  if(M){const fe=maskFe(L);o.s+='m'+maskDens(L)+','+fe+(L._md?','+L._md:'')+';';o.c.push(M);o.v.push(verOf(M));o.at.push((G?ok:ok0)&&fe<=0.3&&!st&&!md?[0,0]:null)}
  if(G){o.s+='[';for(const q of L.children||[])scan(q,o,ok);o.s+=']';return}
  if(L.adj){o.s+=JSON.stringify(L.adj);return}
  o.s+=(L.x||0)+','+(L.y||0)+','+L.canvas.width+'x'+L.canvas.height+(st?JSON.stringify(L.fx)+L.fill+(sc?'d':''):'')+(md?'M'+window.SupMods.ver+JSON.stringify(L.mods)+(sc?'d':'')+(L.fmOff?'':L._fd||''):'')+';';
  o.c.push(L.canvas);o.v.push(verOf(L.canvas));o.at.push(ok&&!st&&!md?[L.x||0,L.y||0]:null);if(md&&L.fmask&&!L.fmOff){o.c.push(L.fmask);o.v.push(verOf(L.fmask));o.at.push(null)}}
const describe=(u)=>{const o={s:eyeKey,c:[],v:[],at:[]};for(const L of u)scan(L,o,true);return o};
const simpleUnit=(u)=>{const L=u[0];return !L.adj&&!bifLow(L)&&!u.some(q=>q.adj&&u.length===1)&&blendOf(L)==='source-over'&&!(isGroup(L)&&(!L.blend||L.blend==='pass-through')&&reaches(L.children))};
/* While an animation plays the page can be seen through its camera [x, y, zoom, turn]; nothing on the page changes. */
let eye=null,eyeKey='';
function lookThrough(c){const k=c?c.map(v=>+v.toFixed(4)).join():'';if(k===eyeKey)return false;eyeKey=k;if(!c){eye=null;return true}const a=-c[3]*Math.PI/180,z=c[2],co=Math.cos(a)*z,si=Math.sin(a)*z;eye=[co,si,-si,co,S.docW/2-co*c[0]+si*c[1],S.docH/2-si*c[0]-co*c[1]];return true}
const sheetXf=(g,W)=>{g.setTransform(W.q,0,0,W.q,-W.x,-W.y);if(eye)g.transform(eye[0],eye[1],eye[2],eye[3],eye[4],eye[5]);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high'};
// pieces that never change are drawn into as few pictures as possible; blend modes and adjustments have to stay separate
function ready(us,W,above){const mk=(q)=>{const c=mkCanvas(W.w,W.h),g=c.getContext('2d');for(const u of q){sheetXf(g,W);drawUnit(g,u);g.globalAlpha=1;g.globalCompositeOperation='source-over'}return c};
  if(!above)return us.some(u=>u[0].visible!==false||u[0].adj)?mk(us):null;
  const out=[];let run=[];const flush=()=>{if(run.length)out.push({c:mk(run)});run=[]};
  for(const u of us){const L=u[0];if(L.visible===false)continue;if(simpleUnit(u)){run.push(u);continue}flush();
    if(L.adj||bifLow(L)||(isGroup(L)&&blendOf(L)==='source-over'))out.push({live:u});else out.push({c:mk([[Object.assign({},L,{opacity:1,blend:isGroup(L)?'normal':'source-over'}),...u.slice(1)]]),op:opOf(L),bl:blendOf(L)})}
  flush();return out}
const lay=(x,c,op,bl,ox,oy,pg)=>{const B=bl&&ownBlend(bl);if(B){const t=mkCanvas(x.canvas.width,x.canvas.height);t.getContext('2d').drawImage(c,ox||0,oy||0);B.mix(x,t,bl,op,(ox||0)-(pg?pg.x:0),(oy||0)-(pg?pg.y:0));return}x.setTransform(1,0,0,1,ox||0,oy||0);x.globalAlpha=op==null?1:op;x.globalCompositeOperation=bl||'source-over';x.drawImage(c,0,0);x.globalAlpha=1;x.globalCompositeOperation='source-over'};
/* Half, quarter, eighth… size copies of a big picture, made once and then kept up to date rectangle by rectangle. Shrinking a page for the
   screen or a thumbnail reads the copy closest in size instead of every pixel of the page. */
function halve(s,d,r){const w=s.width,h=s.height;d=d||mkCanvas((w+1)>>1,(h+1)>>1);r=r||[0,0,d.width,d.height];const g=d.getContext('2d'),x=r[0],y=r[1],W=r[2]-x,H=r[3]-y;if(W<=0||H<=0)return d;
  g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(x,y,W,H);g.beginPath();g.rect(x,y,W,H);g.clip();g.setTransform(.5,0,0,.5,0,0);g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
  const sw=Math.min(w-2*x,2*W),sh=Math.min(h-2*y,2*H);g.drawImage(s,2*x,2*y,sw,sh,2*x,2*y,sw,sh);
  if((w&1)&&r[2]===d.width)g.drawImage(s,w-1,2*y,1,sh,w,2*y,1,sh);if((h&1)&&r[3]===d.height)g.drawImage(s,2*x,h-1,sw,1,2*x,h,sw,1);if((w&1)&&(h&1)&&r[2]===d.width&&r[3]===d.height)g.drawImage(s,w-1,h-1,1,1,w,h,1,1); // odd sizes: the last row and column count twice, so the edge stays solid
  g.restore();return d}
function smaller(c,n){let P=c._pyr;const v=verOf(c);if(!P||P.v!==v){const t=c._ph;
    if(P&&t&&t.v0===P.v&&t.v1===v&&P.w===c.width&&P.h===c.height){let r=[t.x0,t.y0,t.x1,t.y1];if(r[2]>r[0]&&r[3]>r[1])for(let i=0;i<P.l.length;i++){r=[r[0]>>1,r[1]>>1,Math.min(P.l[i].width,(r[2]+1)>>1),Math.min(P.l[i].height,(r[3]+1)>>1)];halve(i?P.l[i-1]:c,P.l[i],r)}P.v=v}
    else P=c._pyr={v,w:c.width,h:c.height,l:[]};c._ph=null}
  while(P.l.length<n)P.l.push(halve(P.l.length?P.l[P.l.length-1]:c));return P.l[n-1]}
/* Draws a picture under the current transform. Shrunk: smoothly from the copy closest in size. Enlarged: the best quality, except while things move. */
let rough=false;const levelFor=(s)=>Math.max(0,Math.min(6,Math.floor(Math.log2(1/Math.max(1e-6,s))+0.35)));
/* Where a picture that is mostly empty has anything at all, once somebody asked for it (inkBox): then only that part is drawn. */
function inkBox(c){const v=verOf(c);if(!c._ink||c._ink.v!==v){let b=null;try{b=alphaBounds(c,0)}catch(e){b={x:0,y:0,w:c.width,h:c.height}}c._ink={v,b:b||{x:0,y:0,w:1,h:1}}}return c._ink.b}
function partOf(c,f){const I=c._ink;if(!I||I.v!==verOf(c))return null;const b=I.b;if(b.w*b.h>c.width*c.height*.7)return null;const x=Math.max(0,Math.floor(b.x/f)-2),y=Math.max(0,Math.floor(b.y/f)-2);return [x,y,Math.min(Math.ceil(c.width/f),Math.ceil((b.x+b.w)/f)+2)-x,Math.min(Math.ceil(c.height/f),Math.ceil((b.y+b.h)/f)+2)-y]}
function drawBig(x,c,dx,dy){const m=x.getTransform(),s=Math.sqrt(Math.abs(m.a*m.d-m.b*m.c));
  const whole=(p)=>{if(p)x.drawImage(c,p[0],p[1],p[2],p[3],dx+p[0],dy+p[1],p[2],p[3]);else x.drawImage(c,dx,dy)};
  if(s>=0.999||c.width*c.height<4096){if(s>1.001)x.imageSmoothingQuality=rough?'low':'high';whole(partOf(c,1));return}
  const n=levelFor(s);x.imageSmoothingEnabled=true;
  if(!n){x.imageSmoothingQuality='low';whole(partOf(c,1));return}
  const q=smaller(c,n),f=1<<n,p=partOf(c,f);x.imageSmoothingQuality='low';if(p){p[2]=Math.min(p[2],q.width-p[0]);p[3]=Math.min(p[3],q.height-p[1]);x.drawImage(q,p[0],p[1],p[2],p[3],dx+p[0]*f,dy+p[1]*f,p[2]*f,p[3]*f)}else x.drawImage(q,dx,dy,q.width*f,q.height*f)}
let patch=null;const sized=(c,w,h)=>{if(!c)return mkCanvas(w,h);if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;const g=c.getContext('2d');g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.filter='none';g.clearRect(0,0,w,h);return c};
/* puts the pieces together on the canvas R, which stands at x0,y0 of the sheet */
function assemble(v,U,R,x0,y0){const g=R.getContext('2d'),W={q:v.q,x:v.x+x0,y:v.y+y0};if(v.below)lay(g,v.below,1,'',-x0,-y0);
  for(let i=v.p;i<=v.e;i++)if(U[i]){sheetXf(g,W);drawUnit(g,U[i]);g.globalAlpha=1;g.globalCompositeOperation='source-over'}
  for(const u of v.up)if(u.live){sheetXf(g,W);drawUnit(g,u.live);g.globalAlpha=1;g.globalCompositeOperation='source-over'}else lay(g,u.c,u.op,u.bl,-x0,-y0,v);
  g.setTransform(1,0,0,1,0,0);return R}
// the part of the page that can be seen, in screen pixels from the page's corner (the whole page measures bw × bh of them)
function seen(bw,bh){if(bw*bh<=2.2e6)return [0,0,bw,bh];const vp=$('#viewPortEl'),st=$('#stageEl');if(!vp||!st)return [0,0,bw,bh];let a=vp.getBoundingClientRect();const b=st.getBoundingClientRect();if(!b.width||!a.width)return [0,0,bw,bh];
  if(window.SupView.turned()){const P=[[a.left,a.top],[a.right,a.top],[a.right,a.bottom],[a.left,a.bottom]].map(p=>window.SupView.straight(p[0],p[1])),X=P.map(p=>p[0]),Y=P.map(p=>p[1]);a={left:Math.min(...X),right:Math.max(...X),top:Math.min(...Y),bottom:Math.max(...Y)}}
  const f=bw/b.width,x0=clamp((a.left-b.left)*f,0,bw),x1=clamp((a.right-b.left)*f,0,bw),y0=clamp((a.top-b.top)*f,0,bh),y1=clamp((a.bottom-b.top)*f,0,bh);return [Math.floor(x0),Math.floor(y0),Math.ceil(x1),Math.ceil(y1)]}
/* While an animation plays and the computer can't keep up, the sheet is made smaller by this many halvings. */
let coarse=0;function setCoarse(n){n=Math.max(0,Math.min(3,n|0));if(n===coarse)return;coarse=n;view=null}
const within=(s,v)=>s[0]>=v.sx&&s[1]>=v.sy&&s[2]<=v.sx+v.sw&&s[3]<=v.sy+v.sh;
/* what the sheet covers: sx,sy,sw,sh in screen pixels; x,y,w,h in its own pixels, q of them to a page pixel; r screen pixels to a sheet pixel */
function sheetFor(bw,bh,k){const v=view,s=seen(bw,bh);if(v&&v.bw===bw&&v.bh===bh&&v.k===k&&within(s,v))return v;
  const mx=Math.round((s[2]-s[0])*0.1)+40,my=Math.round((s[3]-s[1])*0.1)+40,sx=Math.max(0,s[0]-mx),sy=Math.max(0,s[1]-my),sw=Math.max(1,Math.min(bw,s[2]+mx)-sx),sh=Math.max(1,Math.min(bh,s[3]+my)-sy);
  const q=1/(1<<(levelFor(k)+coarse)),r=k/q,x=Math.floor(sx/r)-3,y=Math.floor(sy/r)-3;return {bw,bh,k,q,r,sx,sy,sw,sh,x,y,w:Math.ceil((sx+sw)/r)+3-x,h:Math.ceil((sy+sh)/r)+3-y}}
const isDeep=()=>{let d=false;if(window.SupDepth)eachLeaf(null,L=>{if(L.depth&&L.depth.on&&L.visible!==false)d=true});return d};
/* brings the sheet up to date and returns what changed on it: null (nothing), 'all', or a rectangle in sheet pixels */
function compose(bw,bh,k){
  const W=sheetFor(bw,bh,k),U=flatUnits(S.layers,[]),D=U.map(describe),doc=S.docW+'x'+S.docH;let v=view;
  const same=v===W&&v.doc===doc,act=()=>{const A=getActive(),i=A?U.findIndex(u=>u.some(L=>L===A||(isGroup(L)&&findItem(A.id,L.children)))):-1;return i<0?U.length-1:i};
  let a=-1,b=-1,box=null,known=true;
  if(same&&v.D.length===D.length){
    for(let i=0;i<D.length;i++){const o=v.D[i],n=D[i];let diff=o.s!==n.s||o.c.length!==n.c.length;if(diff)known=false;else for(let j=0;j<n.v.length;j++){if(o.v[j]===n.v[j])continue;diff=true;const t=n.c[j]._t,at=n.at[j];
          if(o.c[j]!==n.c[j]||!t||!at||t.v0!==o.v[j]||t.v1!==n.v[j]){known=false;continue}if(t.x1<=t.x0||t.y1<=t.y0)continue;const q=[t.x0+at[0],t.y0+at[1],t.x1+at[0],t.y1+at[1]];box=box?[Math.min(box[0],q[0]),Math.min(box[1],q[1]),Math.max(box[2],q[2]),Math.max(box[3],q[3])]:q}
      if(diff){if(a<0)a=i;b=i}}
    if(a<0&&v.ok)return null}
  else a=b=act();
  if(a<0){a=v?v.p:0;b=v?v.e:-1}
  const fresh=!same||v.D.length!==D.length||a<v.p||b>v.e;
  if(fresh){const cc=v&&v.cc&&v.w===W.w&&v.h===W.h?v.cc:mkCanvas(W.w,W.h);v=view=Object.assign({},W,{doc,p:Math.max(0,a),e:b,below:null,up:[],ok:false,cc});if(U.length){v.below=ready(U.slice(0,v.p),W,false);v.up=ready(U.slice(v.e+1),W,true)}}
  v.D=D;for(let i=v.p;i<=v.e;i++)if(D[i])for(const c of D[i].c)c._t=null;
  if(!fresh&&known&&v.ok){if(!box)return null;const m=1+Math.ceil(v.q); // whole sheet pixels, one more on each side for layers standing between them
    const x0=Math.max(0,Math.floor(box[0]*v.q)-m-v.x),y0=Math.max(0,Math.floor(box[1]*v.q)-m-v.y),x1=Math.min(v.w,Math.ceil(box[2]*v.q)+m-v.x),y1=Math.min(v.h,Math.ceil(box[3]*v.q)+m-v.y);if(x1<=x0||y1<=y0)return null;
    if((x1-x0)*(y1-y0)<v.w*v.h*0.7){patch=assemble(v,U,sized(patch,x1-x0,y1-y0),x0,y0);copyTo(v.cc.getContext('2d'),patch,x0,y0);return [x0,y0,x1,y1]}}
  assemble(v,U,sized(v.cc,v.w,v.h),0,0);v.ok=true;return 'all'}
// layers that sort themselves by 3D depth: the finished picture
function composeWhole(bw,bh,k){const f=getFlatCached(),W=sheetFor(bw,bh,k),v=view=Object.assign({},W,{D:[],ok:false,below:null,up:[],p:0,e:-1,doc:'',cc:sized(view&&view.cc,W.w,W.h)}),x=v.cc.getContext('2d');sheetXf(x,v);drawBig(x,f,0,0);x.setTransform(1,0,0,1,0,0);return 'all'}
// scrolling a large picture: bring in what came into view
let scrollQ=0;function scrolled(){const v=view;if(!v||scrollQ||(v.sw===v.bw&&v.sh===v.bh))return;const s=seen(v.bw,v.bh);if(s[2]<=s[0]||s[3]<=s[1]||within(s,v))return;under();scrollQ=requestAnimationFrame(()=>{scrollQ=0;try{render(true)}catch(e){}})}
function copyTo(g,R,x,y){g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.beginPath();g.rect(x,y,R.width,R.height);g.clip();g.globalCompositeOperation='copy';g.drawImage(R,x,y);g.restore()}
/* The sheet, or a rectangle of it, onto the screen. Only a small cut-out of a small change is handed over, because a canvas on the graphics
   card takes a picture from memory whole. */
let cut=null;
function show(ctx,part){const v=view,r=v.r;let R=v.cc,x0=0,y0=0,a=[v.sx,v.sy,v.sx+v.sw,v.sy+v.sh];
  if(part!=='all'){const p=3;x0=Math.max(0,part[0]-p*2);y0=Math.max(0,part[1]-p*2);const x1=Math.min(v.w,part[2]+p*2),y1=Math.min(v.h,part[3]+p*2);R=cut=sized(cut,x1-x0,y1-y0);cut.getContext('2d').drawImage(v.cc,-x0,-y0);
    a=[Math.max(a[0],Math.floor((v.x+part[0]-p)*r)),Math.max(a[1],Math.floor((v.y+part[1]-p)*r)),Math.min(a[2],Math.ceil((v.x+part[2]+p)*r)),Math.min(a[3],Math.ceil((v.y+part[3]+p)*r))]}
  if(a[2]<=a[0]||a[3]<=a[1])return;ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.beginPath();ctx.rect(a[0]-v.sx,a[1]-v.sy,a[2]-a[0],a[3]-a[1]);ctx.clip();ctx.globalCompositeOperation='copy';
  /* zoomed in, every pixel is a clean square. Below three screen pixels they would come out unequal, so there only whole steps are sharp */
  const sharp=S.sharpPx!==false&&v.q===1&&(r>=3||r>1.98&&Math.abs(r-2)<.02);ctx.imageSmoothingEnabled=!sharp;ctx.imageSmoothingQuality=v.k>1.001&&!v.rough?'high':'low';ctx.setTransform(r,0,0,r,-v.sx,-v.sy);ctx.drawImage(R,v.x+x0,v.y+y0);ctx.restore()}
/* Outlines and handles. For the tools #overlayCanvasEl is one canvas as large as the whole page on screen, however far you zoom in. Really
   only the part in view exists (#linesCanvasEl, same place as the screen canvas): its context moves everything by that part's corner. */
const lines={w:1,h:1,sx:0,sy:0},ZMAX=32;
function linesFor(ov,bw,bh){const cv=$('#linesCanvasEl'),L=lines,v=view;if(!cv)return;
  if(!ov._lines){ov._lines=cv;const x=cv.getContext('2d'),P=CanvasRenderingContext2D.prototype;
    x.setTransform=function(a,b,c,d,e,f){if(a&&typeof a==='object')return P.setTransform.call(x,a.a,a.b,a.c,a.d,a.e-L.sx,a.f-L.sy);return a===undefined?P.setTransform.call(x,1,0,0,1,-L.sx,-L.sy):P.setTransform.call(x,a,b,c,d,e-L.sx,f-L.sy)};
    x.resetTransform=()=>x.setTransform(1,0,0,1,0,0);x.getTransform=()=>{const m=P.getTransform.call(x);m.e+=L.sx;m.f+=L.sy;return m};
    ov.width=ov.height=1;Object.defineProperty(ov,'width',{configurable:true,get:()=>L.w,set(){}});Object.defineProperty(ov,'height',{configurable:true,get:()=>L.h,set(){}});ov.getContext=()=>x}
  L.w=bw;L.h=bh;if(!v){L.sx=L.sy=0;if(cv.width!==bw||cv.height!==bh){cv.width=Math.min(bw,4096);cv.height=Math.min(bh,4096)}return}
  const w=cv.width,h=cv.height;if(place(cv)){L.sx=v.sx;L.sy=v.sy;cv._clean=cv.width!==w||cv.height!==h?cv._v|0:-1}} // (another size: it is blank now)
// puts a screen canvas where the sheet stands; true when it has to be drawn anew
function place(disp){const v=view,key=[v.bw,v.bh,v.sx,v.sy,v.sw,v.sh].join();if(disp._at===key)return false;disp._at=key;const p=(a,b)=>a/b*100+'%';if(disp.width!==v.sw||disp.height!==v.sh){disp.width=v.sw;disp.height=v.sh}
  Object.assign(disp.style,{left:p(v.sx,v.bw),top:p(v.sy,v.bh),width:p(v.sw,v.bw),height:p(v.sh,v.bh)});return true}
const windowed=()=>!!view&&(view.sw<view.bw||view.sh<view.bh);
let low=null,lowT=0;
function under(){clearTimeout(lowT);const u=$('#underCanvasEl'),v=view;if(!u)return;if(!windowed()){if(u.style.display!=='none'){u.style.display='none';u.width=u.height=1;u._k='';low=null}return}
  const q=Math.min(1,Math.sqrt(8e5/(S.docW*S.docH))),w=Math.max(1,Math.round(S.docW*q)),h=Math.max(1,Math.round(S.docH*q)),deep=!v.D.length,key=(deep?verOf(getFlatCached()):v.D.map(o=>o.s+o.v.join()).join('~'))+'|'+w+'x'+h;
  if(!low||low.key!==key){low={key,c:sized(low&&low.c,w,h)};const g=low.c.getContext('2d');g.setTransform(w/S.docW,0,0,h/S.docH,0,0);if(deep)drawBig(g,getFlatCached(),0,0);else drawList(g,S.layers);g.setTransform(1,0,0,1,0,0)}
  const x0=Math.ceil(v.sx/v.bw*w)+(v.sx?1:0),y0=Math.ceil(v.sy/v.bh*h)+(v.sy?1:0),x1=Math.floor((v.sx+v.sw)/v.bw*w)-(v.sx+v.sw<v.bw?1:0),y1=Math.floor((v.sy+v.sh)/v.bh*h)-(v.sy+v.sh<v.bh?1:0),k=key+[x0,y0,x1,y1].join();if(u._k===k)return;u._k=k;
  if(u.width!==w||u.height!==h){u.width=w;u.height=h}const g=u.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(low.c,0,0);g.globalCompositeOperation='source-over';if(x1>x0&&y1>y0)g.clearRect(x0,y0,x1-x0,y1-y0);u.style.display='block'}
function underSoon(){clearTimeout(lowT);lowT=setTimeout(()=>{if(window.SupTools&&window.SupTools._drawing&&window.SupTools._drawing())return underSoon();try{under()}catch(e){}},350)}
/* Paint tools say when a stroke starts and ends: slow effects of that layer are shown in a quicker version meanwhile. */
function beginStrokeCache(){const A=getActive();strokeCache=A?{id:A.id}:null;return true}
function endStrokeCache(){strokeCache=null;flatDirty=true}
function renderSoon(){if(renderQueued)return;renderQueued=true;requestAnimationFrame(()=>{renderQueued=false;try{render()}catch(e){}})}
function selEnsure(){if(selCanvas.width!==S.docW||selCanvas.height!==S.docH){const old=selCanvas;selCanvas=mkCanvas(S.docW,S.docH);selCtx=clean(selCanvas);try{selCtx.drawImage(old,0,0)}catch(e){}}}
function selClear(silent){selEnsure();selCtx.save();selCtx.globalCompositeOperation='destination-out';selCtx.fillStyle='#000';selCtx.fillRect(0,0,selCanvas.width,selCanvas.height);selCtx.restore();S.selPath=null;if(!silent)render();}
// the outline alone goes to another place: b and path are the selection as it was when the drag began
function moveSel(b,path,dx,dy){dx=Math.round(dx);dy=Math.round(dy);selEnsure();selCtx.save();selCtx.setTransform(1,0,0,1,0,0);selCtx.globalAlpha=1;selCtx.globalCompositeOperation='copy';selCtx.drawImage(b,dx,dy);selCtx.restore();
  const k=path&&path.kind;S.selPath=k==='rect'||k==='ellipse'?Object.assign({},path,{x:path.x+dx,y:path.y+dy}):k==='poly'&&path.pts?Object.assign({},path,{pts:path.pts.map(q=>Object.assign({},q,{x:q.x+dx,y:q.y+dy}))}):{kind:'mask'}}
function selAll(){selEnsure();selCtx.save();selCtx.globalCompositeOperation='source-over';selCtx.fillStyle='#fff';selCtx.fillRect(0,0,selCanvas.width,selCanvas.height);selCtx.restore();S.selPath={kind:'mask'};render();}
function selInvert(){selEnsure();try{const d=selCtx.getImageData(0,0,selCanvas.width,selCanvas.height);const p=d.data;for(let i=0;i<p.length;i+=4){p[i]=p[i+1]=p[i+2]=255;p[i+3]=255-p[i+3]}selCtx.putImageData(d,0,0)}catch(e){}S.selPath={kind:'mask'};render();}
/* Is anything selected? A thumbnail answers most calls; only when that sees nothing is the whole mask read, because a
   small or 1-pixel selection disappears in a thumbnail (and tools would then act on the whole layer). */
let selCk={k:'',v:false},selBk={k:'',v:null};
function hasSel(){
  selEnsure();const k=verOf(selCanvas);if(selCk.k===k)return selCk.v;
  const v=hasSelQuick()||selScan();selCk={k,v};return v;
}
function selScan(){
  try{const W=selCanvas.width,H=selCanvas.height,step=1024;
    for(let y=0;y<H;y+=step){const d=new Uint32Array(selCtx.getImageData(0,y,W,Math.min(step,H-y)).data.buffer);for(let i=0;i<d.length;i++)if((d[i]>>>24)>12)return true}
    return false}catch(e){return !!S.selPath}
}
// exact box around everything selected, or null
function selBounds(){
  selEnsure();const k=verOf(selCanvas);if(selBk.k===k)return selBk.v&&Object.assign({},selBk.v);
  let r=null;try{r=alphaBounds(selCanvas,8)}catch(e){}
  selBk={k,v:r};return r&&Object.assign({},r);
}
// exact box of the pixels more opaque than `min` (0-255), or null when there are none
function alphaBounds(c,min){
  const W=c.width,H=c.height,m=min==null?0:min,d=new Uint32Array(c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data.buffer);let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y++){const r=y*W;let a=0;while(a<W&&(d[r+a]>>>24)<=m)a++;if(a===W)continue;let b=W-1;while((d[r+b]>>>24)<=m)b--;if(a<x0)x0=a;if(b>x1)x1=b;if(y<y0)y0=y;y1=y}
  return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1};
}
function selFeather(r){if(!r)return;selEnsure();selCtx.filter=`blur(${r}px)`;const c=cloneCanvas(selCanvas);selCtx.save();selCtx.globalCompositeOperation='source-over';selCtx.clearRect(0,0,selCanvas.width,selCanvas.height);selCtx.drawImage(c,0,0);selCtx.restore();selCtx.filter='none';S.selPath={kind:'mask'};render();}
// squared distance to the nearest 0 in f (Felzenszwalb & Huttenlocher), in place
function distSq(f,W,H){
  const n=Math.max(W,H),d=new Float64Array(n),g=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1);
  const line=(len)=>{let k=0;v[0]=0;z[0]=-1e20;z[1]=1e20;
    for(let q=1;q<len;q++){let s;do{const p=v[k];s=((g[q]+q*q)-(g[p]+p*p))/(2*q-2*p)}while(s<=z[k]&&--k>-1);k++;v[k]=q;z[k]=s;z[k+1]=1e20}
    k=0;for(let q=0;q<len;q++){while(z[k+1]<q)k++;const p=v[k];d[q]=(q-p)*(q-p)+g[p]}};
  for(let x=0;x<W;x++){for(let y=0;y<H;y++)g[y]=f[y*W+x];line(H);for(let y=0;y<H;y++)f[y*W+x]=d[y]}
  for(let y=0;y<H;y++){const r=y*W;for(let x=0;x<W;x++)g[x]=f[r+x];line(W);for(let x=0;x<W;x++)f[r+x]=d[x]}
  return f;
}
/* Expand (px>0) or contract (px<0) by an exact distance, with a clean anti-aliased edge and round corners. */
function selGrow(px){
  selEnsure();px=Math.max(-500,Math.min(500,Math.round(+px||0)));if(!px)return;
  const b=selBounds();if(!b)return;
  try{
    const pad=(px>0?px:0)+2,x0=Math.max(0,b.x-pad),y0=Math.max(0,b.y-pad),w=Math.min(S.docW,b.x+b.w+pad)-x0,h=Math.min(S.docH,b.y+b.h+pad)-y0;
    const id=selCtx.getImageData(x0,y0,w,h),d=id.data,N=w*h,f=new Float64Array(N),r=Math.abs(px);
    for(let i=0;i<N;i++){const on=d[i*4+3]>=128;f[i]=(px>0?on:!on)?0:1e12}
    distSq(f,w,h);
    for(let i=0;i<N;i++){const q=Math.sqrt(f[i]),a=d[i*4+3];let v=px>0?r+1-q:q-r;v=(v<0?0:v>1?1:v)*255;d[i*4]=d[i*4+1]=d[i*4+2]=255;d[i*4+3]=px>0?Math.max(a,v):Math.min(a,v)}
    selCtx.putImageData(id,x0,y0);
  }catch(e){console.warn(e)}
  S.selPath={kind:'mask'};render();
}
// a band of the given width along the selection's edge
function selBorder(px){
  selEnsure();px=Math.max(1,Math.min(200,Math.round(+px||1)));if(!hasSel())return;
  const keep=cloneCanvas(selCanvas);selGrow(-Math.floor(px/2)||-1);const inner=cloneCanvas(selCanvas);
  selCtx.save();selCtx.globalCompositeOperation='copy';selCtx.drawImage(keep,0,0);selCtx.restore();if(px>1)selGrow(Math.ceil(px/2));
  selCtx.save();selCtx.globalCompositeOperation='destination-out';selCtx.drawImage(inner,0,0);selCtx.restore();S.selPath={kind:'mask'};render();
}
// rounds off jagged corners and drops specks smaller than the radius
function selSmooth(r){
  selEnsure();r=Math.max(1,Math.min(100,+r||1));const b=selBounds();if(!b)return;
  const c=cloneCanvas(selCanvas);selCtx.save();selCtx.filter=`blur(${r}px)`;selCtx.clearRect(0,0,selCanvas.width,selCanvas.height);selCtx.drawImage(c,0,0);selCtx.restore();selCtx.filter='none';
  try{const pad=Math.ceil(r*3),x0=Math.max(0,b.x-pad),y0=Math.max(0,b.y-pad),w=Math.min(S.docW,b.x+b.w+pad)-x0,h=Math.min(S.docH,b.y+b.h+pad)-y0,id=selCtx.getImageData(x0,y0,w,h),d=id.data,k=Math.max(3,r*1.6);
    for(let i=3;i<d.length;i+=4){const v=(d[i]/255-0.5)*k+0.5;d[i-3]=d[i-2]=d[i-1]=255;d[i]=v<=0?0:v>=1?255:v*255}selCtx.putImageData(id,x0,y0)}catch(e){}
  S.selPath={kind:'mask'};render();
}

// rect/ellipse selection stores vector + rasterizes to mask
function selFromRect(x,y,w,h,mode='replace',ellipse=false,feather=0){
  selEnsure();
  // marquees snap to whole pixels (like Photoshop): a box edge that lands
  // mid-pixel leaves a half-selected row that later shows as a faint line
  {const x0=Math.round(Math.min(x,x+w)),y0=Math.round(Math.min(y,y+h)),x1=Math.round(Math.max(x,x+w)),y1=Math.round(Math.max(y,y+h));x=x0;y=y0;w=Math.max(1,x1-x0);h=Math.max(1,y1-y0)}
  if(mode==='replace'){selCtx.save();selCtx.globalCompositeOperation='destination-out';selCtx.fillStyle='#000';selCtx.fillRect(0,0,selCanvas.width,selCanvas.height);selCtx.restore();}
  selCtx.save();
  selCtx.globalCompositeOperation=mode==='subtract'?'destination-out':mode==='intersect'?'destination-in':'source-over';
  selCtx.fillStyle='#fff';
  if(feather>0)selCtx.filter=`blur(${feather}px)`;
  selCtx.beginPath();
  if(ellipse)selCtx.ellipse(x+w/2,y+h/2,Math.abs(w/2),Math.abs(h/2),0,0,Math.PI*2);
  else selCtx.rect(Math.min(x,x+w),Math.min(y,y+h),Math.abs(w),Math.abs(h));
  selCtx.fill();selCtx.restore();selCtx.filter='none';
  S.selPath=mode==='replace'&&!(feather>0)?{kind:ellipse?'ellipse':'rect',x,y,w,h}:{kind:'mask'};if(S.selPath.kind!=='mask')selSure=verOf(selCanvas);
  if(mode==='intersect'&&!hasSel())S.selPath=null;
  render();
}
function selFromPolygon(pts,mode='replace'){
  selEnsure();
  if(mode==='replace'){selCtx.save();selCtx.globalCompositeOperation='destination-out';selCtx.fillStyle='#000';selCtx.fillRect(0,0,selCanvas.width,selCanvas.height);selCtx.restore();}
  selCtx.save();selCtx.globalCompositeOperation=mode==='subtract'?'destination-out':mode==='intersect'?'destination-in':'source-over';selCtx.fillStyle='#fff';
  const fr=S.feather||0;if(fr>0)selCtx.filter=`blur(${fr}px)`;
  selCtx.beginPath();
  pts.forEach((p,i)=>i?selCtx.lineTo(p.x,p.y):selCtx.moveTo(p.x,p.y));selCtx.closePath();selCtx.fill();selCtx.restore();selCtx.filter='none';
  S.selPath=fr>0||mode!=='replace'?{kind:'mask'}:{kind:'poly',pts:pts.slice()};if(S.selPath.kind!=='mask')selSure=verOf(selCanvas);if(mode==='intersect'&&!hasSel())S.selPath=null;
  try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
  try{if(window.SupRig){window.SupRig.updateGuide(true);if(S.tool==='bone'&&window.SupUI)window.SupUI.buildOptions()}}catch(e){}
  render();
}
// magic wand flood fill on composite
function selWand(px,py,tol,mode='replace',contiguous=true){
  selEnsure();
  const comp=getFlatCanvas();const c=comp.getContext('2d',{willReadFrequently:true});
  let d;try{d=c.getImageData(0,0,comp.width,comp.height)}catch(e){return}
  const W=comp.width,H=comp.height;const idx=(py*W+px)*4;if(px<0||py<0||px>=W||py>=H)return;
  const tr=d.data[idx],tg=d.data[idx+1],tb=d.data[idx+2];
  const match=(i)=>Math.abs(d.data[i]-tr)<=tol&&Math.abs(d.data[i+1]-tg)<=tol&&Math.abs(d.data[i+2]-tb)<=tol;
  const out=new Uint8Array(W*H);
  if(contiguous){
    const seen=new Uint8Array(W*H);const st=[px+py*W];seen[px+py*W]=1;
    while(st.length){const p=st.pop();const x=p%W,y=(p/W)|0;const i=p*4;if(match(i)){out[p]=1;
      if(x>0&&!seen[p-1]){seen[p-1]=1;st.push(p-1)}if(x<W-1&&!seen[p+1]){seen[p+1]=1;st.push(p+1)}
      if(y>0&&!seen[p-W]){seen[p-W]=1;st.push(p-W)}if(y<H-1&&!seen[p+W]){seen[p+W]=1;st.push(p+W)}}}
  }else{for(let p=0;p<W*H;p++){if(match(p*4))out[p]=1}}
  const id=selCtx.getImageData(0,0,W,H);const sp=id.data;
  if(mode==='replace'){for(let p=0;p<W*H;p++)sp[p*4+3]=out[p]?255:0;}
  else if(mode==='add'){for(let p=0;p<W*H;p++)if(out[p])sp[p*4+3]=255;}
  else if(mode==='intersect'){for(let p=0;p<W*H;p++)if(!out[p])sp[p*4+3]=0;}
  else{for(let p=0;p<W*H;p++)if(out[p])sp[p*4+3]=0;}
  // force rgb white
  for(let p=0;p<W*H;p++){sp[p*4]=255;sp[p*4+1]=255;sp[p*4+2]=255}
  selCtx.putImageData(id,0,0);S.selPath={kind:'mask'};render();
}

// ---------- layers (+ folders) ----------
// Folders (groups): {id,name,type:'group',children:[...],collapsed,opacity,
// visible,locked,mask?,maskDensity,maskFeather,rot}. Leaves are plain layers.
// Render order: index 0 = bottom, in S.layers and in children alike.
function isGroup(L){return !!(L&&L.type==='group')}
function eachLeaf(arr,fn){for(const L of (arr||S.layers)){if(isGroup(L))eachLeaf(L.children,fn);else fn(L)}}
function eachItem(arr,fn){for(const L of (arr||S.layers)){fn(L);if(isGroup(L))eachItem(L.children,fn)}}
function leafCount(){let n=0;eachLeaf(null,()=>n++);return n}
function findItem(id,arr){for(const L of (arr||S.layers)){if(L.id===id)return L;if(isGroup(L)){const f=findItem(id,L.children);if(f)return f}}return null}
function parentOf(id,arr){const A=arr||S.layers;for(let i=0;i<A.length;i++){const L=A[i];if(L.id===id)return {arr:A,idx:i};if(isGroup(L)){const f=parentOf(id,L.children);if(f)return f}}return null}
/* Copies a layer or folder. `cp(canvas, live)` decides how pictures are copied: a real copy (duplicate), a shared
   unchanging copy (undo steps) or back to a live one (undo). Anything else a tool or add-on keeps on a layer comes along. */
const LAYER_KEYS=new Set(['id','name','type','children','collapsed','x','y','visible','opacity','fill','rot','blend','fx','locked','clip','mask','fmask','maskDensity','maskFeather','maskView','textSpec','smart','pristine','adj','fillSpec','canvas','puppet','sym','vector','s3d','mods','s3dPass','s3dPasses','s3dDepth','depth','frame']);
const plainCopy=(o)=>o==null?null:JSON.parse(JSON.stringify(o));
function extraProps(L){const r={};for(const k of Object.keys(L)){if(k[0]==='_'||LAYER_KEYS.has(k))continue;const v=L[k];if(v===undefined||typeof v==='function'||(v&&typeof v==='object'&&(v instanceof Node||v instanceof ImageData)))continue;try{r[k]=v&&typeof v==='object'?plainCopy(v):v}catch(e){}}return r}
function cloneItem(L,fresh,cp,live){
  cp=cp||cloneCanvas;const now=live?live.get(L.id):null,id=fresh?uid():L.id;
  const R=Object.assign(extraProps(L),{id,name:L.name,visible:L.visible!==false,opacity:L.opacity==null?1:L.opacity,rot:L.rot||0,locked:!!L.locked,clip:!!L.clip,
    mask:L.mask?cp(L.mask,now&&now.mask):null,maskDensity:L.maskDensity==null?100:L.maskDensity,maskFeather:L.maskFeather||0,maskView:!!L.maskView,s3dPasses:!!L.s3dPasses});
  if(isGroup(L))return Object.assign(R,{type:'group',collapsed:!!L.collapsed,blend:L.blend||null,children:(L.children||[]).map(c=>cloneItem(c,fresh,cp,live))});
  Object.assign(R,{x:L.x||0,y:L.y||0,fill:L.fill==null?1:L.fill,blend:L.blend,fx:deepFx(L.fx),canvas:L.film&&cp===saveState?L.canvas:cp(L.canvas,now&&now.canvas),fmask:L.fmask?cp(L.fmask,now&&now.fmask):undefined,
    textSpec:plainCopy(L.textSpec),adj:plainCopy(L.adj),fillSpec:plainCopy(L.fillSpec),vector:plainCopy(L.vector),mods:plainCopy(L.mods),
    smart:L.smart?Object.assign({},L.smart,{src:cp(L.smart.src,now&&now.smart&&now.smart.src)}):null,
    pristine:L.pristine?Object.assign({},L.pristine):null, // originals are never painted on, so they can be shared
    sym:L.sym||null,s3d:L.s3d||null,s3dPass:L.s3dPass||null,s3dDepth:L.s3dDepth||null,depth:L.depth?Object.assign({},L.depth):null});
  if(L.frame){R.frame=Object.assign({},L.frame);R._frameSrc=L._frameSrc||null}
  const P=L.puppet;if(P&&P.out===L.canvas)R.puppet={src:P.src,pins:P.pins.map(p=>Object.assign({},p)),out:R.canvas,sel:-1,density:P.density,showMesh:P.showMesh};
  return R;
}
function groupBounds(g){let x0=1/0,y0=1/0,x1=-1/0,y1=-1/0;eachLeaf(g.children,()=>{});const walk=(arr)=>{for(const L of arr){if(isGroup(L)){walk(L.children);continue}const lx=L.x||0,ly=L.y||0;x0=Math.min(x0,lx);y0=Math.min(y0,ly);x1=Math.max(x1,lx+L.canvas.width);y1=Math.max(y1,ly+L.canvas.height)}};walk(g.children||[]);if(!(x0<=x1))return null;return {x:x0,y:y0,w:x1-x0,h:y1-y0}}
// bake any item (leaf or group) to a single doc-sized leaf layer: its mask, clipping, styles and rotation go into
// the pixels; opacity and blend mode stay settings, so it looks the same as before
function bakeItem(item,name){
  const c=mkCanvas(S.docW,S.docH),x=c.getContext('2d');
  drawLayerInto(x,Object.assign({},item,{opacity:1,blend:null,visible:true,clip:false}),{op:1,vis:true});
  return {id:uid(),name:name||(item.name+' merged'),canvas:c,mask:null,x:0,y:0,visible:item.visible!==false,opacity:(item.opacity==null?1:item.opacity),fill:1,rot:0,blend:(item.blend&&item.blend!=='pass-through'?item.blend:'source-over'),fx:{shadow:0,glow:0,stroke:0},locked:!!item.locked,clip:!!item.clip,maskDensity:100,maskFeather:0,bif:item.bif&&window.SupBlendIf?window.SupBlendIf.rest(item.bif):undefined};
}
/* Text, vector and fill layers and smart containers redraw their pixels from live settings or contents. Once the pixels themselves are
   edited those no longer describe the picture, so the layer becomes an ordinary pixel layer (undo brings it back). */
function toPixels(L,quiet){
  if(!L||isGroup(L))return false;const kind=L.textSpec?'Text':L.vector?'Vector':L.fillSpec?'Fill':L.smart?'Container':L.plug?'Plugin':null;if(!kind)return false;
  L.textSpec=null;L.vector=null;L.fillSpec=null;L.smart=null;if(L.plug)L.plug=undefined;
  if(!quiet)toast(kind+(kind==='Container'?'':' layer')+' turned into pixels — undo to get it back');
  return true;
}
function getLayer(id){return findItem(id||S.activeId)}
// self-heal: if the recorded active id dangles (no layer/group carries it —
// e.g. after exotic undo/place sequences), fall back to the topmost leaf
// instead of bricking every tool that needs an active layer.
function getActive(){let L=getLayer();if(!L){const all=[];try{eachLeaf(null,x=>all.push(x))}catch(e){}if(all.length){L=all[all.length-1];S.activeId=L.id}}return L}
function addLayer(name,canvas,mask){
  const c=canvas||mkCanvas(S.docW,S.docH);
  const L={id:uid(),name:name||('Layer '+(leafCount()+1)),canvas:c,mask:mask||null,x:0,y:0,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:false};
  const act=getActive();
  if(act&&isGroup(act)){act.children.push(L)}
  else if(act){const p=parentOf(act.id);if(p)p.arr.splice(p.idx+1,0,L);else S.layers.push(L)}
  else S.layers.push(L);
  S.activeId=L.id;S.paintingTarget='layer';refreshLayersUI();render();return L;
}
function addFolder(name){
  const act=getActive();
  const G={id:uid(),name:name||('Folder '+(S.layers.length+1)),type:'group',children:[],collapsed:false,opacity:1,visible:true,locked:false,rot:0};
  if(act&&isGroup(act)){act.children.push(G)}
  else if(act){const p=parentOf(act.id);if(p)p.arr.splice(p.idx+1,0,G);else S.layers.push(G)}
  else S.layers.push(G);
  S.activeId=G.id;pushHistory('New folder');refreshLayersUI();render();return G;
}
function insertLayerAt(L,i){S.layers.splice(i,0,L);S.activeId=L.id;refreshLayersUI();render();}
function deleteLayer(id){
  const target=findItem(id||S.activeId);if(!target){toast('Nothing to delete');return}
  if(S.layers.length===1&&!isGroup(S.layers[0])&&leafCount()<=1){toast('At least one layer required');return}
  const p=parentOf(target.id);if(!p)return;
  p.arr.splice(p.idx,1);
  if(!S.layers.length){const bg={id:uid(),name:'Background',canvas:mkCanvas(S.docW,S.docH),mask:null,x:0,y:0,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:false};const bx=bg.canvas.getContext('2d');bx.fillStyle='#fff';bx.fillRect(0,0,S.docW,S.docH);S.layers.push(bg)}
  const sib=p.arr[Math.max(0,p.idx-1)]||S.layers[S.layers.length-1];
  S.activeId=sib?sib.id:S.layers[0].id;pushHistory('Delete '+(isGroup(target)?'folder':'layer'));refreshLayersUI();render();
}
function duplicateLayer(id){
  const L=getLayer(id);if(!L)return;
  const N=cloneItem(L,true);N.name=L.name+' copy';
  const p=parentOf(L.id);if(!p)return;
  p.arr.splice(p.idx+1,0,N);try{window.SupTracks&&window.SupTracks.twin(L,N)}catch(e){console.warn(e)}S.activeId=N.id;pushHistory('Duplicate '+(isGroup(L)?'folder':'layer'));refreshLayersUI();render();
}
function mergeDown(id){
  const act=getLayer(id||S.activeId);if(!act)return;
  const p=parentOf(act.id);if(!p||p.idx<=0){toast('Nothing below to merge');return}
  const bot=p.arr[p.idx-1],top=p.arr[p.idx];
  const c=mkCanvas(S.docW,S.docH),x=c.getContext('2d');
  // the pair is drawn the way it shows now: clipped if the top one is clipped to the bottom one, hidden layers left out
  const plain=(L)=>Object.assign({},L,{clip:false});
  if(top.clip&&!bot.clip)drawList(x,[bot,top]);else drawList(x,[plain(bot),plain(top)]);
  const M=freshLeaf(bot.name+' + '+top.name,c);M.id=bot.id;M.clip=!!(bot.clip);M.locked=!!bot.locked;M.visible=bot.visible!==false||top.visible!==false;
  if(!isGroup(bot)&&!bot.adj&&bot.blend)M.blend=bot.blend;if(bot.bif&&window.SupBlendIf){const r=window.SupBlendIf.rest(bot.bif);if(r)M.bif=r} // like Photoshop: the result keeps the lower layer's blend mode
  p.arr.splice(p.idx-1,2,M);S.activeId=M.id;pushHistory('Merge down');refreshLayersUI();render();
}
function freshLeaf(name,canvas){return {id:uid(),name:name||'Layer',canvas:canvas||mkCanvas(S.docW,S.docH),mask:null,x:0,y:0,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:false,maskDensity:100,maskFeather:0}}
function flattenAll(){
  // one plain layer has nothing to flatten; one layer with a mask, effects, opacity… does
  const only=S.layers.length===1&&!isGroup(S.layers[0])?S.layers[0]:null;
  if(only&&!only.mask&&!only.rot&&!layerStyled(only)&&!(only.mods&&only.mods.length)&&!only.adj&&(only.opacity==null||only.opacity===1)&&!only.bif&&(!only.blend||only.blend==='source-over'||only.blend==='normal')&&!only.x&&!only.y&&!only.textSpec&&!only.vector&&!only.fillSpec&&only.visible!==false&&only.canvas.width===S.docW&&only.canvas.height===S.docH){toast('Already flat');return}
  const c=getFlatCanvas();S.layers=[{id:uid(),name:'Background',canvas:c,mask:null,x:0,y:0,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:false}];S.activeId=S.layers[0].id;pushHistory('Flatten');refreshLayersUI();render();}
// everything that shows becomes one layer. Hidden layers stay, also those from inside a folder
function mergeVisible(){const vis=S.layers.filter(L=>L.visible!==false);let n=0,lk=null;const hid=(a)=>{const r=[];for(const L of a||[]){if(L.visible===false)r.push(L);else if(isGroup(L))r.push(...hid(L.children));else n++;if(L.locked&&L.visible!==false)lk=lk||L}return r},keep=new Map(vis.map(L=>[L,isGroup(L)?hid(L.children):(n++,[])]));for(const L of vis)if(L.locked)lk=lk||L;
  if(!n){toast('Nothing is visible');return}if(n<2&&vis.length<2&&!isGroup(vis[0])){toast('Only one layer is visible');return}if(lk){toast('“'+(lk.name||'Layer')+'” is locked');return}
  const M=freshLeaf(vis[0].name||'Layer',cloneCanvas(getFlatCanvas()));S.layers=S.layers.flatMap(L=>L===vis[0]?[M,...keep.get(L)]:keep.has(L)?keep.get(L):[L]);S.activeId=M.id;S.paintingTarget='layer';pushHistory('Merge visible');refreshLayersUI();render();return M}
// the same picture on a new layer, with the layers left as they are
function stampVisible(){const c=cloneCanvas(getFlatCanvas());if(!alphaBounds(c,0)){toast('Nothing is visible');return}const L=addLayer('Merged copy',c);L.x=0;L.y=0;pushHistory('Stamp visible');refreshLayersUI();render();return L}
function moveLayer(dir){const act=getActive();if(!act)return;const p=parentOf(act.id);if(!p)return;const j=p.idx+dir;if(j<0||j>=p.arr.length)return;const [L]=p.arr.splice(p.idx,1);p.arr.splice(j,0,L);pushHistory(dir>0?'Move layer up':'Move layer down');refreshLayersUI();render();}
function ensureMask(){const L=getActive();if(!L)return null;if(!L.mask){L.mask=mkCanvas(S.docW,S.docH);const mx=L.mask.getContext('2d');
  // with a selection, the mask shows just the selected part (like Photoshop); otherwise it shows everything
  if(hasSel()){mx.drawImage(selCanvas,0,0);mx.globalCompositeOperation='source-in';mx.fillStyle='#fff';mx.fillRect(0,0,S.docW,S.docH);mx.globalCompositeOperation='destination-over';mx.fillStyle='#000';mx.fillRect(0,0,S.docW,S.docH);mx.globalCompositeOperation='source-over'}
  else{mx.fillStyle='#fff';mx.fillRect(0,0,S.docW,S.docH)}
  if(L.maskDensity==null)L.maskDensity=100;if(L.maskFeather==null)L.maskFeather=0;pushHistory('Add mask')}refreshLayersUI();render();return L.mask}
function applyMask(){const L=getActive();if(!L||!L.mask)return;
  // folders hold no pixels: bake the (masked) composite down to one leaf
  if(isGroup(L)){const nb=bakeItem(L);nb.id=L.id;nb.name=L.name;
    const p=parentOf(L.id);if(!p)return;p.arr[p.idx]=nb;S.activeId=nb.id;pushHistory('Apply mask');refreshLayersUI();render();return}
  if(+L.rot)expandLayerToDoc(L);
  const ox=L.x||0,oy=L.y||0;const t=mkCanvas(S.docW,S.docH);const tx=t.getContext('2d');tx.drawImage(L.canvas,ox,oy);tx.save();tx.globalCompositeOperation='destination-in';try{tx.drawImage(effectiveMask(L)||L.mask,0,0)}catch(e){tx.drawImage(L.mask,0,0)}tx.restore();const x=L.canvas.getContext('2d');x.save();x.globalCompositeOperation='source-over';x.clearRect(0,0,L.canvas.width,L.canvas.height);x.drawImage(t,-ox,-oy);x.restore();L.mask=null;L.maskDensity=100;L.maskFeather=0;L.maskView=false;L.pristine=null;toPixels(L,true);pushHistory('Apply mask');refreshLayersUI();render();}

// pristine-pixel sources: every layer remembers its best-known pixels, so
// scaling down and back up resamples from the original, not from a copy of
// a copy. Paint/fx refresh it; wholesale replaces (crop/merge/resize) drop
// it so the next gesture re-captures the new best.
function rebakePristine(L){
  L=L||getActive();if(!L||isGroup(L))return;
  if(S.paintingTarget==='mask'||previewing)return;
  // the pixels were edited: the old original no longer matches (a new one is captured at the next transform)
  L.pristine=null;toPixels(L);
}
/* The box is stored together with where the layer was, so moving the layer needs no bookkeeping; an original whose
   layer picture was replaced since is ignored. */
function setPristine(L,canvas,x,y,w,h){L.pristine=canvas?{canvas,x:+x||0,y:+y||0,w:w||canvas.width,h:h||canvas.height,lx:L.x||0,ly:L.y||0,cw:L.canvas.width,ch:L.canvas.height}:null}
function pristineBox(L){
  const p=L&&L.pristine;if(!p||!p.canvas)return null;
  if(p.cw!=null&&(p.cw!==L.canvas.width||p.ch!==L.canvas.height))return null;
  const dx=p.lx==null?0:(L.x||0)-p.lx,dy=p.ly==null?0:(L.y||0)-p.ly;
  return {canvas:p.canvas,x:p.x+dx,y:p.y+dy,w:p.w||p.canvas.width,h:p.h||p.canvas.height};
}
/* Smart containers. L.smart = {src, doc, id, P, cw, ch}: src is the picture of the contents, doc its layers (when it has any), and P maps a
   pixel of the contents to a pixel of the layer's own picture. With P the contents can be drawn again, sharp, wherever the container was
   moved, turned, mirrored, stretched or slanted. Painting on a container turns it into pixels. */
const mulM=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
function placeM(L){const r=(+L.rot||0)*Math.PI/180,w=L.canvas.width/2,h=L.canvas.height/2,x=+L.x||0,y=+L.y||0;if(!r)return [1,0,0,1,x,y];const c=Math.cos(r),s=Math.sin(r);return [c,s,-s,c,x+w-c*w+s*h,y+h-s*w-c*h]}
function smartP(L){const q=L.smart;return q&&q.src&&q.P&&q.cw===L.canvas.width&&q.ch===L.canvas.height?q.P:null}
function noteSmart(L,P){L.smart=Object.assign({},L.smart,{P,cw:L.canvas.width,ch:L.canvas.height})}
// the contents as the original for the transform engine, turned and mirrored the way the layer shows them
function smartPristine(L){
  const P=smartP(L);if(!P)return;const s=L.smart.src,z=1e-6*(Math.abs(P[0])+Math.abs(P[1])+Math.abs(P[2])+Math.abs(P[3]));let o;
  if(Math.abs(P[1])<=z&&Math.abs(P[2])<=z)o=[Math.sign(P[0]),0,0,Math.sign(P[3]),0,0];else if(Math.abs(P[0])<=z&&Math.abs(P[3])<=z)o=[0,Math.sign(P[1]),Math.sign(P[2]),0,0,0];else{L.pristine=null;return}
  const a=mapPt(P,0,0),b=mapPt(P,s.width,s.height);
  setPristine(L,o[0]===1&&o[3]===1?s:xfCanvas(s,0,0,o,true).c,(L.x||0)+Math.min(a[0],b[0]),(L.y||0)+Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]));
}
function makeSmart(L,src,doc){L.smart={src:src||cloneCanvas(L.canvas),doc:doc||null,id:uid()};noteSmart(L,[1,0,0,1,0,0]);smartPristine(L)}
// new contents in the same place: same scale about the same middle; `fit` makes them fit the old ones' box instead
function setSmart(L,src,doc,fit){
  const q=L.smart,P0=smartP(L)||[L.canvas.width/q.src.width,0,0,L.canvas.height/q.src.height,0,0],k=fit?Math.min(q.src.width/src.width,q.src.height/src.height):1;
  const M=mulM(P0,[k,0,0,k,(q.src.width-src.width*k)/2,(q.src.height-src.height*k)/2]),at=placeM(L),r=xfCanvas(src,0,0,M,true),m=mapPt(at,r.x+r.c.width/2,r.y+r.c.height/2);
  L.canvas=r.c;L.x=m[0]-r.c.width/2;L.y=m[1]-r.c.height/2;if(!L.rot){L.x=Math.round(L.x);L.y=Math.round(L.y)}
  L.smart=Object.assign({},q,{src,doc:doc||null});noteSmart(L,mulM([1,0,0,1,-r.x,-r.y],M));smartPristine(L);if(L._style)delete L._style;if(L.puppet)L.puppet=null;
}
function setNaturalPristine(L,src,iw,ih){
  try{
    const cap=4096;let w=iw,h=ih;const m=Math.max(w,h);
    if(m>cap){w=Math.max(1,Math.round(w*cap/m));h=Math.max(1,Math.round(h*cap/m))}
    const c=mkCanvas(w,h),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,0,0,iw,ih,0,0,c.width,c.height);
    setPristine(L,c,L.x||0,L.y||0,L.canvas.width,L.canvas.height);
  }catch(e){L.pristine=null}
}
function deepFx(fx){try{return JSON.parse(JSON.stringify(fx||{shadow:0,glow:0,stroke:0}))}catch(e){return {shadow:0,glow:0,stroke:0}}}
function normFxLocal(fx){try{if(window.SupStyle&&window.SupStyle.normFx)return window.SupStyle.normFx(fx)}catch(e){}return fx||{shadow:0,glow:0,stroke:0}}
function layerStyled(L){try{if(window.SupStyle&&window.SupStyle.anyOn)return !!(L&&(window.SupStyle.anyOn(L.fx)||(L.fill!=null&&L.fill<1)))}catch(e){return false}return !!(L&&L.fx&&(L.fx.shadow||L.fx.glow||L.fx.stroke))}
// ---------- masks: density / feather / invert / rubylith ----------
// Masks are painted in black & white (luminance semantics): white reveals,
// black conceals. Composite + apply + selection all funnel through
// effectiveMask(), which converts luminance to alpha, scales by density and
// blurs by the feather radius. Returns null when there is no mask.
/* Finished pictures (masks, masked or styled layers) are kept until something they were made from changes.
   The least recently used go first when they add up to more than the limit. */
const pics=new Map();let picBytes=0;const PIC_MAX=360*1048576;
function picGet(id,key){const e=pics.get(id);if(!e||e.key!==key)return null;pics.delete(id);pics.set(id,e);return e}
function picPut(id,key,c,dx,dy){
  const o=pics.get(id);if(o){picBytes-=o.n;pics.delete(id)}
  const e={key,c,dx:dx||0,dy:dy||0,n:c.width*c.height*4};pics.set(id,e);picBytes+=e.n;
  for(const [k,v] of pics){if(picBytes<=PIC_MAX||k===id)break;pics.delete(k);picBytes-=v.n}
  return e;
}
const maskDens=(L)=>(L.maskDensity==null?100:+L.maskDensity)/100,maskFe=(L)=>Math.max(0,+L.maskFeather||0);
const maskKey=(L)=>verOf(L.mask)+','+maskDens(L)+','+maskFe(L);
// black/white picture → alpha. Density below 100% lets the hidden part show through (like Photoshop).
function lumToAlpha(d,dens){
  const p=new Uint32Array(d.buffer,d.byteOffset,d.length>>2),lift=(1-dens)*255,k=dens;
  for(let i=0;i<p.length;i++){const v=p[i],a=v>>>24;let l=v&255;const g=(v>>>8)&255,b=(v>>>16)&255;if(g!==l||b!==l)l=l*0.299+g*0.587+b*0.114;
    l=a===255?l:l*a/255;p[i]=((lift+l*k+0.5)<<24|0xffffff)>>>0}
}
const msk=(L)=>L&&L.mask&&!L.maskOff?L.mask:null;
function effectiveMask(L){
  if(!L||!L.mask)return null;
  const id='m'+L.id,key=maskKey(L),hit=picGet(id,key);if(hit)return hit.c;
  try{
    const dens=maskDens(L),fe=maskFe(L),W=L.mask.width,H=L.mask.height;
    const src=L.mask.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H);lumToAlpha(src.data,dens);
    let out=mkCanvas(W,H);out.getContext('2d').putImageData(src,0,0);
    if(fe>0.3)out=softCopy(out,Math.min(250,fe));
    return picPut(id,key,out).c;
  }catch(e){return L.mask}
}
// blur whose edges keep their value (a white mask stays white at the picture's border)
function softCopy(c,r){
  const W=c.width,H=c.height,p=Math.ceil(r*3),t=mkCanvas(W+p*2,H+p*2),g=t.getContext('2d');
  g.drawImage(c,0,0,W,1,p,0,W,p);g.drawImage(c,0,H-1,W,1,p,H+p,W,p);g.drawImage(c,0,0,1,H,0,p,p,H);g.drawImage(c,W-1,0,1,H,W+p,p,p,H);
  g.drawImage(c,0,0,1,1,0,0,p,p);g.drawImage(c,W-1,0,1,1,W+p,0,p,p);g.drawImage(c,0,H-1,1,1,0,H+p,p,p);g.drawImage(c,W-1,H-1,1,1,W+p,H+p,p,p);
  g.drawImage(c,p,p);const o=mkCanvas(W,H),x=o.getContext('2d');x.filter=`blur(${r}px)`;x.drawImage(t,-p,-p);x.filter='none';return o;
}
// painting on a mask changes one small area: bring just that area of the finished mask up to date
function maskPatch(L,x,y,w,h,before){
  const e=pics.get('m'+L.id);if(!e||!L.mask||maskFe(L)>0.3)return;
  const now=maskKey(L),cid=L.mask._cid+'.';if(e.key!==now.replace(cid+(L.mask._v|0)+'.',cid+before+'.'))return;
  x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));w=Math.min(L.mask.width-x,Math.ceil(w));h=Math.min(L.mask.height-y,Math.ceil(h));if(w<=0||h<=0){e.key=now;return}
  const im=L.mask.getContext('2d',{willReadFrequently:true}).getImageData(x,y,w,h);lumToAlpha(im.data,maskDens(L));e.c.getContext('2d').putImageData(im,x,y);e.key=now;
}
function fmAlpha(L){const m=L.fmask,id='f'+L.id,key=verOf(m),hit=picGet(id,key);if(hit)return hit.c;const im=m.getContext('2d',{willReadFrequently:true}).getImageData(0,0,m.width,m.height);lumToAlpha(im.data,1);const o=mkCanvas(m.width,m.height);o.getContext('2d').putImageData(im,0,0);return picPut(id,key,o).c}
function fmPatch(L,x,y,w,h,before){const m=L.fmask,e=m&&pics.get('f'+L.id);if(!e||e.key!==m._cid+'.'+before+'.'+m.width)return;x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));w=Math.min(m.width-x,Math.ceil(w));h=Math.min(m.height-y,Math.ceil(h));
  if(w>0&&h>0){const im=m.getContext('2d',{willReadFrequently:true}).getImageData(x,y,w,h);lumToAlpha(im.data,1);e.c.getContext('2d').putImageData(im,x,y)}e.key=verOf(m)}
function invertMask(){
  const L=getActive();if(!L||!L.mask){toast('No mask to invert');return}
  try{
    const m=L.mask,x=m.getContext('2d');
    // erased parts count as black, so they become white
    const id=x.getImageData(0,0,m.width,m.height),d=id.data;for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;d[i]=255-d[i]*a;d[i+1]=255-d[i+1]*a;d[i+2]=255-d[i+2]*a;d[i+3]=255}x.putImageData(id,0,0);
  }catch(e){}
  pushHistory('Invert mask');render();
}
function selFromMask(){
  const L=getActive();if(!L||!L.mask){toast('No mask on active layer');return false}
  try{
    const eff=effectiveMask(L);if(!eff)return false;
    selEnsure();
    const W=S.docW,H=S.docH;
    const t=mkCanvas(W,H),tx=t.getContext('2d',{willReadFrequently:true});
    tx.drawImage(eff,0,0,W,H);
    const d=tx.getImageData(0,0,W,H),p=d.data;
    selCtx.save();selCtx.globalCompositeOperation='source-over';selCtx.clearRect(0,0,W,H);selCtx.restore();
    const out=selCtx.createImageData(W,H),od=out.data;
    for(let i=0;i<p.length;i+=4){od[i]=od[i+1]=od[i+2]=255;od[i+3]=p[i+3]}
    selCtx.putImageData(out,0,0);S.selPath={kind:'mask'};render();
    return true;
  }catch(e){return false}
}
/* The finished look of one layer: modifiers, then its mask, then layer effects (which follow the mask's edge), as
   {c, dx, dy}: a canvas to draw at the layer's x+dx, y+dy. A plain layer is simply its own canvas. */
// where a picture of the layer (its canvas, moved by dx,dy) stands on the page, turned about the middle of the layer; right angles land exactly on whole pixels
/* What the animation does to a layer on top of its place and turn, only while it is shown at some moment: L._an = {sx, sy (size), blur, rev (how much
   of it is uncovered), tx (letters one by one), fit (where its mask fits), m (folders: the whole move as a matrix)}. Never saved, never copied. */
const anS=(L)=>{const a=L._an;return a&&a.sx!=null&&(a.sx!==1||a.sy!==1)?a:null},bent=(L)=>!!(+L.rot)||!!anS(L);
const fitAt=(L)=>{const f=L._an&&L._an.fit;return f?{canvas:L.canvas,x:f[0],y:f[1],rot:f[2]}:null},fitM=(L)=>{const f=fitAt(L);return f?mulM(picM(L,0,0),invM(picM(f,0,0))):null};
// leaves only the part of the page picture that is uncovered: k kind, p 0…1, d side it starts from (0 left, 1 top, 2 right, 3 bottom), b box, s softness
function uncover(g,R){const [x,y,w,h]=R.b,p=clamp(+R.p||0,0,1),d=R.d|0,s=clamp(+R.s||0,0,1),side=(d&1)?h:w;g.globalAlpha=1;g.globalCompositeOperation='destination-in';g.fillStyle='#000';g.beginPath();
  if(R.k==='iris'){const r=Math.hypot(w,h)/2*p*(1+s*.4);if(s>0&&r>0){const q=g.createRadialGradient(x+w/2,y+h/2,r*(1-s*.4),x+w/2,y+h/2,r);q.addColorStop(0,'#000');q.addColorStop(1,'#0000');g.fillStyle=q}g.arc(x+w/2,y+h/2,Math.max(0,r),0,Math.PI*2)}
  else if(R.k==='clock'){const a=-Math.PI/2;if(p>=1)g.rect(x-w,y-h,w*3,h*3);else if(p>0){g.moveTo(x+w/2,y+h/2);g.arc(x+w/2,y+h/2,Math.hypot(w,h),a,a+Math.PI*2*p);g.closePath()}}
  else if(R.k==='blinds'){const n=R.n||8;for(let i=0;i<n;i++)if(d&1)g.rect(x,y+h*i/n,w,h/n*p+(p>=1?1:0));else g.rect(x+w*i/n,y,w/n*p+(p>=1?1:0),h)}
  else if(R.k==='split'){if(d&1)g.rect(x,y+h/2*(1-p),w,h*p);else g.rect(x+w/2*(1-p),y,w*p,h)}
  else if(R.k==='box')g.rect(x+w/2*(1-p),y+h/2*(1-p),w*p,h*p);
  else if(R.k==='diag'){const q=(w+h)*p;g.moveTo(x,y);g.lineTo(x+q,y);g.lineTo(x,y+q);g.closePath()}
  else{const S2=side*s,q=p*(side+S2),a=[[x+q,y],[x,y+q],[x+w-q,y],[x,y+h-q]][d],b=[[x+q-S2,y],[x,y+q-S2],[x+w-q+S2,y],[x,y+h-q+S2]][d];if(s>0){const l=g.createLinearGradient(b[0],b[1],a[0],a[1]);l.addColorStop(0,'#000');l.addColorStop(1,'#0000');g.fillStyle=l}
    if(d===0)g.rect(x-w,y-h,w+q,h*3);else if(d===1)g.rect(x-w,y-h,w*3,h+q);else if(d===2)g.rect(x+w-q,y-h,w+q,h*3);else g.rect(x-w,y+h-q,w*3,h+q)}
  g.fill();g.globalCompositeOperation='source-over'}
function picM(L,dx,dy){const w=L.canvas.width,h=L.canvas.height,lx=L.x||0,ly=L.y||0,rot=+L.rot||0,z=anS(L);if(!rot&&!z)return [1,0,0,1,lx+dx,ly+dy];
  if(z){const a=rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=dx-w/2,y=dy-h/2;return [c*z.sx,s*z.sx,-s*z.sy,c*z.sy,lx+w/2+c*z.sx*x-s*z.sy*y,ly+h/2+s*z.sx*x+c*z.sy*y]}
  const sq=Math.abs(rot%90)<1e-6&&Math.abs(rot%180)>1e-6&&((w+h)&1)?0.5:0,a=rot*Math.PI/180,q=Math.abs(rot%90)<1e-6,c=q?Math.round(Math.cos(a)):Math.cos(a),s=q?Math.round(Math.sin(a)):Math.sin(a),x=dx-w/2,y=dy-h/2;return [c,s,-s,c,lx+w/2+sq+c*x-s*y,ly+h/2+sq+s*x+c*y]}
// draws something that lies on the page (a mask, moved by mx,my) onto such a picture
function onPic(g,m,L,dx,dy,mx,my){const Q=invM(picM(L,dx,dy));g.setTransform(Q[0],Q[1],Q[2],Q[3],Q[4],Q[5]);g.imageSmoothingQuality='high';g.drawImage(m,mx||0,my||0);g.setTransform(1,0,0,1,0,0)}
function layerPic(L){
  let c=L.canvas,dx=0,dy=0;
  if(L._an&&L._an.tx&&window.SupTracks){try{const r=window.SupTracks.letters(L);if(r){c=r.c;dx=r.dx;dy=r.dy}}catch(e){console.warn(e)}}
  else if(L.mods&&L.mods.length&&window.SupMods){try{const r=window.SupMods.apply(L);if(r&&r.c){c=r.c;dx=r.dx||0;dy=r.dy||0}}catch(e){console.warn(e)}}
  const styled=layerStyled(L)&&window.SupStyle&&window.SupStyle.styled;
  const M=msk(L);if(!M&&!styled)return {c,dx,dy};
  const at=fitAt(L)||L,md=at===L&&L._md||[0,0],lx=(at.x||0)+dx-md[0],ly=(at.y||0)+dy-md[1],draft=styled&&(strokeCache&&strokeCache.id===L.id||L._an&&L._an.tx&&window.SupTracksUI&&window.SupTracksUI.isPlaying());
  const key=verOf(c)+(M?'|m'+maskKey(L)+','+lx+','+ly+','+(+at.rot||0)+(at===L&&anS(L)?','+L._an.sx+','+L._an.sy:''):'')+(styled?'|s'+JSON.stringify(L.fx)+','+L.fill+(draft?'d':''):'')+'|'+dx+','+dy;
  const hit=picGet(L.id,key);if(hit)return hit;
  let p=c;
  if(M){p=mkCanvas(c.width,c.height);const g=p.getContext('2d');g.drawImage(c,0,0);g.globalCompositeOperation='destination-in';onPic(g,effectiveMask(L)||L.mask,at,dx,dy,md[0],md[1])}
  if(styled){try{const st=window.SupStyle.styled(p,L.fx,L.fill,draft);if(st){p=st.c;dx+=st.dx;dy+=st.dy}}catch(e){console.warn(e)}}
  return picPut(L.id,key,p,dx,dy);
}
const blendOf=(L)=>(!L.blend||L.blend==='normal'||L.blend==='pass-through')?'source-over':L.blend;
const opOf=(L)=>L.opacity==null?1:+L.opacity;
// blend modes that browsers don't have (supreme-blendx.js)
const ownBlend=(bl)=>{const B=window.SupBlendX;return B&&B.has(bl)?B:null};
// a finished picture t, as large as x's canvas, goes onto it
function putOver(x,t,bl,op,blur){const m=x.getTransform(),B=ownBlend(bl);if(B){let q=t;if(blur){q=mkCanvas(t.width,t.height);const g=q.getContext('2d');g.filter=blur;g.drawImage(t,0,0);g.filter='none'}B.mix(x,q,bl,op,m.e,m.f);return}x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=op;x.globalCompositeOperation=bl;if(blur)x.filter=blur;x.drawImage(t,0,0);x.restore()}
// true when a folder holds something that reacts to what is below the folder (a blend mode or an adjustment)
function reaches(arr){for(const L of arr||[]){if(L.visible===false)continue;if(L.adj||blendOf(L)!=='source-over'||bifLow(L))return true;if(isGroup(L)&&!msk(L)&&!L.rot&&!L._an&&reaches(L.children))return true}return false}
function drawGroup(x,L,ex){
  const kids=L.children||[],rot=((+L.rot||0)*Math.PI/180)||0,op=opOf(L)*ex.op,bl=blendOf(L),an=L._an,through=!rot&&!an&&(!L.blend||L.blend==='pass-through');
  if(op<=0)return;
  if(through&&!msk(L)&&op>=1){drawList(x,kids);return}
  const W=x.canvas.width,H=x.canvas.height,m=x.getTransform();
  const scratch=(copy)=>{const t=mkCanvas(W,H),g=t.getContext('2d');if(copy)g.drawImage(x.canvas,0,0);g.setTransform(m);return [t,g]};
  if(through&&reaches(kids)){
    // the folder's layers blend with the picture below, then the folder's opacity and mask fade between before and after
    const [b,bg]=scratch(true);drawList(bg,kids);
    const [r,rg]=scratch(true);const eff=msk(L)?effectiveMask(L)||L.mask:null;
    if(eff){
      const [mk,mg]=scratch(false);mg.globalAlpha=op;drawBig(mg,eff,0,0);
      rg.globalCompositeOperation='destination-out';rg.setTransform(1,0,0,1,0,0);rg.drawImage(mk,0,0);
      bg.globalAlpha=1;bg.setTransform(1,0,0,1,0,0);bg.globalCompositeOperation='destination-in';bg.drawImage(mk,0,0);
      rg.globalCompositeOperation='lighter';rg.drawImage(b,0,0);
    }else{
      rg.setTransform(1,0,0,1,0,0);rg.globalCompositeOperation='copy';rg.globalAlpha=1-op;rg.drawImage(x.canvas,0,0);rg.globalCompositeOperation='lighter';rg.globalAlpha=op;rg.drawImage(b,0,0);
    }
    x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='copy';x.drawImage(r,0,0);x.restore();return;
  }
  const [t,g]=scratch(false);if(an&&an.m)g.transform(an.m[0],an.m[1],an.m[2],an.m[3],an.m[4],an.m[5]);
  if(rot){const bb=groupBounds(L)||{x:S.docW/2,y:S.docH/2,w:0,h:0},cx=bb.x+bb.w/2,cy=bb.y+bb.h/2;g.translate(cx,cy);g.rotate(rot);g.translate(-cx,-cy)}
  drawList(g,kids);
  if(msk(L)){const md=L._md||[0,0];g.globalAlpha=1;g.globalCompositeOperation='destination-in';drawBig(g,effectiveMask(L)||L.mask,md[0],md[1])}
  if(an&&an.rev){if(an.rev.pg)g.setTransform(m);uncover(g,an.rev)}
  putOver(x,t,bl,op,an&&an.blur>.3?`blur(${an.blur*Math.hypot(m.a,m.b)}px)`:'');
}
function drawLayerInto(x,L,ex){
  ex=ex||{op:1,vis:true};
  if(!L||!ex.vis||L.visible===false)return;
  if(L.bif&&!L.adj){const B=bifOf(L);if(B){const op=opOf(L)*ex.op;if(op<=0)return;const t=mkCanvas(x.canvas.width,x.canvas.height),g=t.getContext('2d');g.setTransform(x.getTransform());
    drawLayerInto(g,Object.assign({},L,{opacity:1,blend:isGroup(L)?'normal':'source-over',bif:null}),Object.assign({},ex,{op:1}));B.sift(t,L,x.canvas);putOver(x,t,blendOf(L),op);return}}
  if(isGroup(L)){drawGroup(x,L,ex);return}
  if(L.adj){drawAdj(x,L,ex);return}
  const D=window.SupDepth;
  if(D){
    if(!ex._depthDraw&&D.isDeferred(L))return; // drawn right after the 3D layer it sorts against
    if(L.depth&&L.depth.on&&D.drawDepthLayer(x,L,ex,drawLeafPlain))return;
    drawLeafPlain(x,L,ex);
    for(const d of D.afterList(L))drawLayerInto(x,d,{op:1,vis:true,_depthDraw:true});
    return;
  }
  drawLeafPlain(x,L,ex);
}
const shrunk=(x)=>{const m=x.getTransform();return Math.abs(m.a*m.d-m.b*m.c)<0.998};
function drawLeafPlain(x,L,ex){
  const op=opOf(L)*(ex?ex.op:1);if(op<=0||!L.canvas||!(L.canvas._v|0))return; // a canvas nothing was ever drawn on
  // A mask on a picture that is shown smaller or turned, or on just a piece of the page, is put on right here instead of on the whole layer first
  const M=msk(L),an=L._an,tilt=bent(L),put=(g,p)=>{const Q=picM(L,p.dx,p.dy);if(tilt)g.transform(Q[0],Q[1],Q[2],Q[3],Q[4],Q[5]);drawBig(g,p.c,tilt?0:Q[4],tilt?0:Q[5])};
  if(an&&(an.rev||an.blur>.3)){const k=x.getTransform(),t=mkCanvas(x.canvas.width,x.canvas.height),g=t.getContext('2d');g.setTransform(k);const a2=Object.assign({},an,{rev:null,blur:0});drawLeafPlain(g,Object.assign({},L,{_an:a2,opacity:1,blend:'source-over'}),{op:1,vis:true});
    if(an.rev){g.setTransform(k);const q=an.rev.pg?null:an.fit?fitM(L):null;if(q)g.transform(q[0],q[1],q[2],q[3],q[4],q[5]);uncover(g,an.rev)}putOver(x,t,blendOf(L),op,an.blur>.3?`blur(${an.blur*Math.hypot(k.a,k.b)}px)`:'');return}
  if(M&&!layerStyled(L)&&!(L.mods&&L.mods.length&&window.SupMods&&window.SupMods.active(L))&&!(an&&an.tx)&&(tilt||shrunk(x)||(Number.isInteger(+L.x||0)&&Number.isInteger(+L.y||0)&&x.canvas.width*x.canvas.height<S.docW*S.docH*0.6))){
    const t=mkCanvas(x.canvas.width,x.canvas.height),g=t.getContext('2d'),md=(L._md||[0,0]).slice(),m=x.getTransform();g.setTransform(m);put(g,{c:L.canvas,dx:0,dy:0});g.setTransform(m);const fm=fitM(L);if(fm){g.transform(fm[0],fm[1],fm[2],fm[3],fm[4],fm[5]);md[0]=md[1]=0}g.globalCompositeOperation='destination-in';drawBig(g,effectiveMask(L)||M,md[0],md[1]);putOver(x,t,blendOf(L),op);return}
  if(ownBlend(blendOf(L))){const t=mkCanvas(x.canvas.width,x.canvas.height),g=t.getContext('2d');g.setTransform(x.getTransform());put(g,layerPic(L));putOver(x,t,blendOf(L),op);return}
  x.save();x.globalAlpha=op;x.globalCompositeOperation=blendOf(L);put(x,layerPic(L));x.restore();
}
/* Adjustment layer: reads the picture made so far, changes its colours and puts them back through the layer's mask,
   opacity and blend mode. Transparency is never changed. `only` limits it to a clipping base. */
function drawAdj(x,L,ex){
  const A=window.SupAdjust,op=opOf(L)*(ex?ex.op:1);if(!A||op<=0)return;
  const W=x.canvas.width,H=x.canvas.height,m=x.getTransform();
  let im;try{im=x.getImageData(0,0,W,H)}catch(e){return}
  const d=im.data,bl=blendOf(L),plain=bl==='source-over';
  const t=mkCanvas(W,H),g=t.getContext('2d');let base=null;
  if(!plain){base=mkCanvas(W,H);const o=new ImageData(new Uint8ClampedArray(d),W,H);for(let i=3;i<d.length;i+=4)if(o.data[i])o.data[i]=255;base.getContext('2d').putImageData(o,0,0)}
  const B=bifOf(L),fl=B&&B.factors(L,d,true);A.run(d,L.adj,W,H);const fo=B&&B.factors(L,d,false);for(let i=3;i<d.length;i+=4)if(d[i])d[i]=fl||fo?255*(fl?fl[i>>2]:1)*(fo?fo[i>>2]:1):255;
  g.putImageData(im,0,0);
  if(msk(L)){g.setTransform(m);g.globalCompositeOperation='destination-in';drawBig(g,effectiveMask(L)||L.mask,0,0);g.setTransform(1,0,0,1,0,0)}
  x.save();x.setTransform(1,0,0,1,0,0);
  if(plain){x.globalAlpha=op;x.globalCompositeOperation='source-atop';x.drawImage(t,0,0)}
  else{const b=base.getContext('2d'),X=ownBlend(bl);if(X)X.mix(b,t,bl,op,m.e,m.f);else{b.globalAlpha=op;b.globalCompositeOperation=bl;b.drawImage(t,0,0)}x.globalAlpha=1;x.globalCompositeOperation='source-atop';x.drawImage(base,0,0)}
  x.restore();
}
// composite helpers
/* Painting needs a layer that covers the whole page. The layer grows to the page plus whatever it holds beyond the
   edges (nothing that was moved off the canvas is lost), and a turned layer gets its turn baked in. */
function expandLayerToDoc(L){
  if(!L||L.locked||isGroup(L)||L.adj)return false;
  const ox=L.x||0,oy=L.y||0,rot=+L.rot||0,w0=L.canvas.width,h0=L.canvas.height,W=S.docW,H=S.docH;
  if(!rot&&Number.isInteger(ox)&&Number.isInteger(oy)&&ox<=0&&oy<=0&&ox+w0>=W&&oy+h0>=H)return false;
  try{
    const a=rot*Math.PI/180,c=rot?Math.cos(a):1,s=rot?Math.sin(a):0,cx=ox+w0/2,cy=oy+h0/2,M=[c,s,-s,c,cx-c*cx+s*cy,cy-s*cx-c*cy];
    let x0=0,y0=0,x1=W,y1=H;const b=alphaBounds(L.canvas,0);
    if(b)for(const p of [[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]]){const q=mapPt(M,ox+p[0],oy+p[1]);x0=Math.min(x0,Math.floor(q[0]+1e-4));y0=Math.min(y0,Math.floor(q[1]+1e-4));x1=Math.max(x1,Math.ceil(q[0]-1e-4));y1=Math.max(y1,Math.ceil(q[1]-1e-4))}
    if((x1-x0)*(y1-y0)>Math.max(6*W*H,6e6)||x1-x0>16000||y1-y0>16000){x0=0;y0=0;x1=W;y1=H} // far away and huge: keep the page only
    const cut=[x0,y0,x1,y1],r=xfCanvas(L.canvas,ox,oy,M,true,cut);
    if(L.s3dDepth)try{xfDepth(L,ox,oy,M,cut)}catch(e){console.warn(e)}
    const P=!rot?pristineBox(L):null,F=L.frame;
    if(F){F.x+=ox-x0;F.y+=oy-y0}
    L.canvas=r.c;L.x=x0;L.y=y0;L.rot=0;
    if(P)setPristine(L,P.canvas,P.x,P.y,P.w,P.h);else L.pristine=null;
    // keep animation frames and rig bindings pointing at the same picture
    try{window.SupAnim&&window.SupAnim.rebase&&window.SupAnim.rebase(L,{ox,oy,w:w0,h:h0,cx,cy,theta:rot,nx:x0,ny:y0,nw:x1-x0,nh:y1-y0})}catch(e){console.warn(e)}
    try{window.SupRig&&window.SupRig.rebind&&window.SupRig.rebind(L)}catch(e){console.warn(e)}
    return true;
  }catch(e){return false}
}
// enlarge an unturned layer so it also covers this area of the document
function growTo(L,x0,y0,x1,y1){
  const ox=L.x||0,oy=L.y||0;x0=Math.min(ox,Math.floor(x0));y0=Math.min(oy,Math.floor(y0));x1=Math.max(ox+L.canvas.width,Math.ceil(x1));y1=Math.max(oy+L.canvas.height,Math.ceil(y1));
  if((x0===ox&&y0===oy&&x1===ox+L.canvas.width&&y1===oy+L.canvas.height)||x1-x0>16000||y1-y0>16000||(x1-x0)*(y1-y0)>12e7)return false;
  const n=mkCanvas(x1-x0,y1-y0);n.getContext('2d').drawImage(L.canvas,ox-x0,oy-y0);const w0=L.canvas.width,h0=L.canvas.height;
  if(L.frame){L.frame.x+=ox-x0;L.frame.y+=oy-y0}if(L.s3dDepth)xfDepth(L,ox,oy,[1,0,0,1,0,0],[x0,y0,x1,y1]);
  L.canvas=n;L.x=x0;L.y=y0;try{window.SupAnim&&window.SupAnim.rebase&&window.SupAnim.rebase(L,{ox,oy,w:w0,h:h0,cx:ox+w0/2,cy:oy+h0/2,theta:0,nx:x0,ny:y0,nw:x1-x0,nh:y1-y0})}catch(e){}
  try{window.SupRig&&window.SupRig.rebind&&window.SupRig.rebind(L)}catch(e){}return true;
}
function getFlatCanvas(){const c=mkCanvas(S.docW,S.docH);const x=c.getContext('2d');drawList(x,S.layers);return c}
// Draw a stack of layers, honouring clipping masks: a layer with .clip shows only
// where the nearest unclipped layer below it (its base) has pixels.
function drawList(x,arr,ex){for(const u of units(arr))drawUnit(x,u,ex)}
// a stack split into pieces that are drawn on their own: a layer plus the layers clipped to it
function units(arr){const out=[];arr=arr||[];for(let i=0;i<arr.length;){let j=i+1;while(j<arr.length&&arr[j].clip)j++;out.push(arr.slice(i,j));i=j}return out}
function drawUnit(x,u,ex){if(u.length===1||u[0].adj)for(const L of u)drawLayerInto(x,L,ex);else drawClipGroup(x,u[0],u.slice(1),ex)}
function drawClipGroup(x,base,clips,ex){
  ex=ex||{op:1,vis:true};
  if(!(base.visible!==false&&ex.vis))return; // hidden base hides everything clipped to it
  const W=x.canvas.width,H=x.canvas.height,m=x.getTransform();
  const mk=()=>{const t=mkCanvas(W,H),g=t.getContext('2d');g.setTransform(m);return [t,g]},flat=(g)=>{g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;return g};
  const [bc,bx]=mk();drawLayerInto(bx,Object.assign({},base,{opacity:1,blend:isGroup(base)?'normal':'source-over',bif:null}),{op:1,vis:true});
  const acc=mkCanvas(W,H),a=acc.getContext('2d');a.drawImage(bc,0,0);
  for(const c of clips){
    if(c.visible===false)continue;
    if(c.adj){a.setTransform(m);drawAdj(a,c);flat(a);continue}
    const [t,g]=mk();drawLayerInto(g,Object.assign({},c,{blend:isGroup(c)?'normal':'source-over',bif:null}),{op:1,vis:true});
    const bl=blendOf(c),B=bifOf(c);if(B)B.sift(t,c,acc);
    if(bl==='source-over'){a.globalCompositeOperation='source-atop';a.drawImage(t,0,0);a.globalCompositeOperation='source-over'}
    else{
      const mc=mkCanvas(W,H),mx=mc.getContext('2d');mx.drawImage(acc,0,0);const X=ownBlend(bl);if(X)X.mix(mx,t,bl,1,m.e,m.f);else{mx.globalCompositeOperation=bl;mx.drawImage(t,0,0)}
      a.globalCompositeOperation='source-atop';a.drawImage(mc,0,0);a.globalCompositeOperation='source-over';
    }
  }
  const B=bifOf(base);if(B)B.sift(acc,base,x.canvas);
  putOver(x,acc,blendOf(base),opOf(base)*ex.op);
}
function hasClips(arr){for(const L of (arr||S.layers)){if(L.clip)return true;if(isGroup(L)&&hasClips(L.children))return true}return false}
function toggleClip(){
  const L=getActive();if(!L){toast('No active layer');return}
  const p=parentOf(L.id);const arr=p?p.arr:S.layers;const i=arr.indexOf(L);
  if(!L.clip&&i<=0){toast('Clipping needs a layer below this one');return}
  L.clip=!L.clip;pushHistory(L.clip?'Create clipping mask':'Release clipping mask');refreshLayersUI();render();
  toast(L.clip?'Clipped to the layer below':'Clipping mask released');
}

function render(keepFlat){
  if(!keepFlat)drawN++; // the layer list looks at this to know when its pictures may be old
  if(holdDraw){flatDirty=true;return}
  selEnsure();
  // NOTE: the flat cache is intentionally NOT invalidated here. Pixel edits
  // must show through the default path (keepFlat falsy), while zoom/pan-only
  // renders — e.g. every frame of a smooth-zoom gesture — pass true and reuse
  // the cached composite instead of re-stacking every layer 60x/second.
  if(!keepFlat)flatDirty=true;
  const disp=$('#displayCanvasEl'),ov=$('#overlayCanvasEl'),stage=$('#stageEl');
  if(!disp)return;
  // the picture is shown at zoom × pixel density, sharp at every zoom; bw × bh is the size of the whole page in screen pixels
  const dpr=Math.min(2,(window.devicePixelRatio||1)||1),k=S.zoom*dpr,bw=Math.max(1,Math.round(S.docW*k)),bh=Math.max(1,Math.round(S.docH*k));
  if(!disp._lost){disp._lost=true;disp.addEventListener('contextrestored',()=>{disp._at='';render(true)})}
  const wpx=Math.max(1,Math.round(S.docW*S.zoom)),hpx=Math.max(1,Math.round(S.docH*S.zoom));
  stage.style.width=wpx+'px';stage.style.height=hpx+'px';window.SupView.room(wpx,hpx);
  // An ordinary canvas on purpose: a low-latency (desynchronized) one shows its picture before or after the page moves it, which
  // flickers while zooming and scrolling. Everything is composed off-screen first and shown in one step.
  const ctx=disp._ctx||(disp._ctx=disp.getContext('2d',{alpha:true}));
  // enlarged pictures: a quicker way of smoothing while redraws follow each other, the best one as soon as they stop
  const t0=performance.now();clearTimeout(render._fine);let part=null;
  try{part=isDeep()?composeWhole(bw,bh,k):compose(bw,bh,k)}catch(e){console.warn(e);view=null}
  linesFor(ov,bw,bh);if(view){if(place(disp)){part='all';under()}else if(part&&windowed())underSoon();
    if(part==='all'){view.rough=k>1.001&&t0-render._t<160&&render._ms>14;show(ctx,part);render._t=performance.now();render._ms=render._t-t0}else if(part)show(ctx,part);
    if(view.rough){const later=()=>{if(window.SupTools&&window.SupTools._drawing&&window.SupTools._drawing()){render._fine=setTimeout(later,250);return}if(view){view.rough=false;show(ctx,'all')}};render._fine=setTimeout(later,220)}}
  drawOverlay();
  const dz=$('#docSizeEl');if(dz){const n=leafCount();say(dz,`${S.docW} × ${S.docH}px · ${n} layer${n===1?'':'s'}`)}
  const z=$('#zoomEl');if(z){say(z,(S.zoom*100).toFixed(3)+'%');z.title='Zoom (drag-style precision 0.001)'};
  const al=$('#activeLayerEl');const A=getActive();if(al)say(al,A?(A.name+(S.paintingTarget==='mask'?' [mask]':S.paintingTarget==='fmask'?' [filter mask]':'')):'—');
  const op=$('#layerOpRange');if(op&&A&&document.activeElement!==op){const v=String(Math.round(A.opacity*100));if(op.value!==v)op.value=v;say($('#layerOpVal'),v+'%')}
  const bs=$('#blendSel');if(bs&&A&&document.activeElement!==bs)bs.value=isGroup(A)?A.blend||'pass-through':!A.blend||A.blend==='source-over'?'normal':A.blend;
  const mem=$('#memEl');if(mem){let px=S.docW*S.docH*S.layers.length*4/1048576;say(mem,`≈${px.toFixed(1)} MB`)}
}
// text is only written when it changed: writing it again makes the browser lay the page out again
const say=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t};

/* the marching outline of a selection: a pixel thin on the screen and equally dashed at every zoom. Where drawing it takes long, it marches slower */
let antsPhase=0,antsAt=0,antsCost=0;setInterval(()=>{if(document.hidden)return;try{if(S.xformOpen||S.lassoEdit)return} catch(e){} const t=performance.now();if(t-antsAt<Math.max(110,Math.min(900,antsCost*40)))return;antsAt=t;antsPhase=(antsPhase+1)%8;try{if(hasSel()){drawOverlay();antsCost=performance.now()-t}}catch(e){}},130);
function ants(x,line,w){const u=1/Math.max(.001,S.zoom);x.lineJoin='miter';x.lineCap='butt';x.lineWidth=(w||1.25)*u;x.strokeStyle='#000';x.setLineDash([]);line();x.strokeStyle='#fff';x.setLineDash([4*u,4*u]);x.lineDashOffset=-antsPhase*u;line();x.setLineDash([])}
// a straight edge falls on whole pixels of the screen, so it stays sharp
const onPx=(v,at,k)=>(Math.round(v*k-at-.5)+.5+at)/k;
// (a canvas that is blank and stays blank is left alone: clearing it would make the browser send all of it to the screen again)
function drawOverlay(){
  const ov=$('#overlayCanvasEl'),cv=ov&&ov._lines;if(!cv)return;const x=ov.getContext('2d');x.setTransform(1,0,0,1,0,0);if((cv._v|0)!==cv._clean)x.clearRect(0,0,ov.width,ov.height);
  const v0=cv._v|0;cv._clean=-1;try{paintOverlay(ov,x)}finally{if((cv._v|0)===v0)cv._clean=v0}
}
function paintOverlay(ov,x){
  const k=ov.width/Math.max(1,S.docW);x.setTransform(k,0,0,k,0,0);
  // grid
  if(S.grid){x.save();x.strokeStyle='rgba(255,255,255,.08)';x.lineWidth=1;const step=64;for(let gx=0;gx<=S.docW;gx+=step){x.beginPath();x.moveTo(gx+.5,0);x.lineTo(gx+.5,S.docH);x.stroke()}for(let gy=0;gy<=S.docH;gy+=step){x.beginPath();x.moveTo(0,gy+.5);x.lineTo(S.docW,gy+.5);x.stroke()}x.restore()}
  // guides
  x.save();x.strokeStyle=S.guideColor||'rgba(0,212,255,.8)';x.lineWidth=1/Math.max(.05,k);x.setLineDash([6/Math.max(.05,k),4/Math.max(.05,k)]);for(const g of S.guides){x.beginPath();if(g.o==='v'){x.moveTo(g.p,0);x.lineTo(g.p,S.docH)}else{x.moveTo(0,g.p);x.lineTo(S.docW,g.p)}x.stroke()}x.restore();x.setLineDash([]);
  // the pixel grid shows where one pixel ends and the next begins, from 600% on
  if(S.zoom>=6&&S.pixelGrid!==false&&S.showExtras!==false){const L=lines,cv=ov._lines,x0=clamp(Math.floor(L.sx/k),0,S.docW),x1=clamp(Math.ceil((L.sx+cv.width)/k),0,S.docW),y0=clamp(Math.floor(L.sy/k),0,S.docH),y1=clamp(Math.ceil((L.sy+cv.height)/k),0,S.docH);
    x.save();x.setLineDash([]);x.lineWidth=1/k;x.strokeStyle='rgba(128,128,128,'+Math.min(.42,.16+(S.zoom-6)*.02)+')';x.beginPath();for(let i=Math.max(1,x0);i<x1;i++){const q=onPx(i,L.sx,k);x.moveTo(q,y0);x.lineTo(q,y1)}for(let i=Math.max(1,y0);i<y1;i++){const q=onPx(i,L.sy,k);x.moveTo(x0,q);x.lineTo(x1,q)}x.stroke();x.restore()}
  // rubylith mask view: translucent red where the active mask conceals
  // add-on overlays (grid, frames, samplers, ruler, count marks…) draw in document space
  if(window.SupOverlayHooks)for(const h of window.SupOverlayHooks){try{x.save();h(x,k);x.restore()}catch(e){try{x.restore()}catch(_){}}}
  try{
    const AL=getActive();
    if(AL&&AL.mask&&(AL.maskView||S.maskView)){
      const eff=effectiveMask(AL);
      if(eff){
        const cw=ov._lines.width,ch=ov._lines.height,key=verOf(eff)+'|'+ov.width+'x'+ov.height+'|'+[cw,ch,lines.sx,lines.sy].join();let q=drawOverlay._red;
        if(!q||q.key!==key){q=drawOverlay._red={key,c:sized(q&&q.c,cw,ch)};const tx=q.c.getContext('2d');tx.fillStyle='rgba(255,0,60,0.55)';tx.fillRect(0,0,cw,ch);tx.globalCompositeOperation='destination-out';tx.setTransform(k,0,0,k,-lines.sx,-lines.sy);drawBig(tx,eff,0,0)}
        x.save();x.setTransform(1,0,0,1,lines.sx,lines.sy);x.drawImage(q.c,0,0);x.restore();
      }
    }
  }catch(e){}
 // transform box
 if(S.transform){const t=S.transform;x.save();x.strokeStyle='#00d4ff';x.lineWidth=2/Math.max(.2,S.zoom);x.strokeRect(t.x,t.y,t.w,t.h);const hs=8/Math.max(.2,S.zoom);x.fillStyle='#fff';const pts=[[t.x,t.y],[t.x+t.w/2,t.y],[t.x+t.w,t.y],[t.x+t.w,t.y+t.h/2],[t.x+t.w,t.y+t.h],[t.x+t.w/2,t.y+t.h],[t.x,t.y+t.h],[t.x,t.y+t.h/2]];for(const p of pts){x.fillRect(p[0]-hs/2,p[1]-hs/2,hs,hs);x.strokeRect(p[0]-hs/2,p[1]-hs/2,hs,hs)}x.restore();return}
  if(S.transform){const t=S.transform;x.save();x.strokeStyle='#00d4ff';x.lineWidth=2/Math.max(.2,S.zoom);x.strokeRect(t.x,t.y,t.w,t.h);const hs=8/Math.max(.2,S.zoom);x.fillStyle='#fff';const pts=[[t.x,t.y],[t.x+t.w/2,t.y],[t.x+t.w,t.y],[t.x+t.w,t.y+t.h/2],[t.x+t.w,t.y+t.h],[t.x+t.w/2,t.y+t.h],[t.x,t.y+t.h],[t.x,t.y+t.h/2]];for(const p of pts){x.fillRect(p[0]-hs/2,p[1]-hs/2,hs,hs);x.strokeRect(p[0]-hs/2,p[1]-hs/2,hs,hs)}x.restore();return}
  // selection-transform + point-edit sessions draw their own handles on this
  // same overlay: keep the stale source-mask ants hidden while the live
  // object moves, otherwise the old outline lingers like an afterglow
  if(S.xformOpen||S.lassoEdit)return;
  // selection ants
  try{
    // Fast-out when nothing is selected. Note hasSel() (full-res mask read)
    // only runs when a mask-type path exists AND the quick check found no edge
    // — the common no-selection case costs just the 64x40 thumbnail read.
    if(!hasSel())return;
    x.save();
  // full-canvas selection: no edges to march, so stroke the doc border —
  // otherwise Select All shows nothing at all
  if(!S.selPath||S.selPath.kind==='mask'){
    try{
      const W=S.docW,H=S.docH;
      if(allSelected()){const u=.75/S.zoom;ants(x,()=>x.strokeRect(u,u,W-2*u,H-2*u));x.restore();return}
    }catch(e){}
  }
    // vector fast path
    if(S.selPath&&S.selPath.kind==='poly'&&S.selPath.pts&&S.selPath.pts.length>2){
      // Stroke the TRUE polygon, not a blocky raster approximation, so the
      // committed ants sit exactly on the line you drew.
      const pts=S.selPath.pts;
      const build=(xx)=>{pts.forEach((q,i)=>i?xx.lineTo(q.x,q.y):xx.moveTo(q.x,q.y));xx.closePath()};
      ants(x,()=>{x.beginPath();build(x);x.stroke()});x.restore();return;
    }
    if(S.selPath&&S.selPath.kind!=='mask'&&S.selPath.kind!=='poly'){
      const p=S.selPath,oval=p.kind==='ellipse',x0=onPx(Math.min(p.x,p.x+p.w),lines.sx,k),y0=onPx(Math.min(p.y,p.y+p.h),lines.sy,k),x1=onPx(Math.max(p.x,p.x+p.w),lines.sx,k),y1=onPx(Math.max(p.y,p.y+p.h),lines.sy,k);
      ants(x,()=>{x.beginPath();if(oval)x.ellipse(p.x+p.w/2,p.y+p.h/2,Math.abs(p.w/2),Math.abs(p.h/2),0,0,Math.PI*2);else x.rect(x0,y0,x1-x0,y1-y0);x.stroke()},oval?0:1);x.restore();return;
    }
    // smooth contour ants for mask-kind selections (marching squares,
    // interpolated + content-hash cached): silky like vector lassos, never
    // woven/shaggy the way the old per-cell rect stroking looked
    let path=maskContourPath();
    if(!path){ // too small for the outline tracer: box it, so a tiny selection never looks like none
      const b=selBounds();if(!b){x.restore();return}
      path=new Path2D();path.rect(b.x,b.y,b.w,b.h);
    }
    ants(x,()=>x.stroke(path));x.restore();
  }catch(e){}
}
let allCk={k:'',v:false};
function allSelected(){const k=verOf(selCanvas);if(allCk.k===k)return allCk.v;const t=mkCanvas(64,40),g=t.getContext('2d',{willReadFrequently:true});g.drawImage(selCanvas,0,0,64,40);const d=g.getImageData(0,0,64,40).data;let m=255;for(let i=3;i<d.length;i+=8)if(d[i]<m)m=d[i];allCk={k,v:m>200};return allCk.v}
function hasSelQuick(){try{const t=hasSelQuick._c||(hasSelQuick._c=mkCanvas(64,40)),tc=t.getContext('2d',{willReadFrequently:true});tc.clearRect(0,0,64,40);tc.drawImage(selCanvas,0,0,64,40);const d=tc.getImageData(0,0,64,40).data;for(let i=3;i<d.length;i+=4)if(d[i]>14)return true;return false}catch(e){return false}}

// ---------- smooth selection contour (marching squares, cached) ----------
// Mask-kind selections (feathered lasso, wand/subject, transform footprints)
// get the same silky ants as vector lassos: trace the real alpha contour with
// linear interpolation (smooth even sampled at <=560px wide) into ONE path.
// Recomputed only when the mask content hash changes; the 450ms march tick
// then just re-strokes the cached path.
let contourCache={key:'',path:null};
let contourScratch=null;
function maskContourKey(){return verOf(selCanvas)+':'+S.docW+'x'+S.docH}
function maskContourPath(){
  try{
    const W=S.docW,H=S.docH,T=128;
    const key=maskContourKey();
    if(key&&contourCache.key===key&&contourCache.path)return contourCache.path;
    const tw=Math.max(160,Math.min(560,Math.round(W/2))),th=Math.max(2,Math.round(tw*H/Math.max(1,W)));
    if(!contourScratch||contourScratch.width!==tw||contourScratch.height!==th)contourScratch=mkCanvas(tw,th);
    const tc=contourScratch.getContext('2d',{willReadFrequently:true});
    tc.save();tc.setTransform(1,0,0,1,0,0);tc.clearRect(0,0,tw,th);tc.drawImage(selCanvas,0,0,tw,th);tc.restore();
    const d=tc.getImageData(0,0,tw,th).data;
    const sx=W/tw,sy=H/th;
    const A=(x,y)=>d[(y*tw+x)*4+3];
    const path=new Path2D();let n=0;
    const mid=(ax,ay,av,bx,by,bv)=>{let t=(T-av)/(bv-av);if(!(t>0))t=0;else if(!(t<1))t=1;return [ax+(bx-ax)*t,ay+(by-ay)*t]};
    const line=(ax,ay,bx,by)=>{path.moveTo(ax,ay);path.lineTo(bx,by);n++};
    for(let y=0;y<th-1;y++)for(let x=0;x<tw-1;x++){
      const av=A(x,y),bv=A(x+1,y),cv=A(x+1,y+1),ev=A(x,y+1);
      let idx=0;if(av>T)idx|=8;if(bv>T)idx|=4;if(cv>T)idx|=2;if(ev>T)idx|=1;
      if(idx===0||idx===15)continue;
      const ax=x*sx,ay=y*sy,bx=(x+1)*sx,by=y*sy,cx=(x+1)*sx,cy=(y+1)*sy,ex=x*sx,ey=(y+1)*sy;
      const Tp=mid(ax,ay,av,bx,by,bv),Rp=mid(bx,by,bv,cx,cy,cv),Bp=mid(ex,ey,ev,cx,cy,cv),Lp=mid(ax,ay,av,ex,ey,ev);
      switch(idx){
        case 1:case 14:line(Lp[0],Lp[1],Bp[0],Bp[1]);break;
        case 2:case 13:line(Bp[0],Bp[1],Rp[0],Rp[1]);break;
        case 3:case 12:line(Lp[0],Lp[1],Rp[0],Rp[1]);break;
        case 4:case 11:line(Tp[0],Tp[1],Rp[0],Rp[1]);break;
        case 6:case 9:line(Tp[0],Tp[1],Bp[0],Bp[1]);break;
        case 7:case 8:line(Tp[0],Tp[1],Lp[0],Lp[1]);break;
        case 5:{const m=(av+bv+cv+ev)/4;if(m>T){line(Tp[0],Tp[1],Lp[0],Lp[1]);line(Bp[0],Bp[1],Rp[0],Rp[1])}else{line(Tp[0],Tp[1],Rp[0],Rp[1]);line(Bp[0],Bp[1],Lp[0],Lp[1])}break}
        case 10:{const m=(av+bv+cv+ev)/4;if(m>T){line(Tp[0],Tp[1],Rp[0],Rp[1]);line(Bp[0],Bp[1],Lp[0],Lp[1])}else{line(Tp[0],Tp[1],Lp[0],Lp[1]);line(Bp[0],Bp[1],Rp[0],Rp[1])}break}
      }
    }
    const out=n>0?path:null;
    contourCache={key,path:out};
    return out;
  }catch(e){return null}
}

// ---------- history ----------
/* An undo step stores copies of the pictures that changed since the step before; everything else is shared with it.
   Shared copies are never painted on: going back in time puts a fresh copy on the canvas. */
let lastUp=0;window.addEventListener('pointerup',()=>{lastUp=performance.now()},true);
function snapshotLayers(){return S.layers.map(L=>cloneItem(L,false,saveState))}
// nothing selected needs no picture at all; an outline only the part it covers
function saveSel(){if(!hasSel())return null;const v=verOf(selCanvas),q=selCanvas._sel;if(q&&q.v===v)return q.s;const p=S.selPath;let b=null;if(p&&(p.kind==='rect'||p.kind==='ellipse')&&p.w>0)b=[p.x,p.y,p.x+p.w,p.y+p.h];else if(p&&p.kind==='poly'&&p.pts&&p.pts.length){b=[1/0,1/0,-1/0,-1/0];for(const z of p.pts){b[0]=Math.min(b[0],z.x);b[1]=Math.min(b[1],z.y);b[2]=Math.max(b[2],z.x);b[3]=Math.max(b[3],z.y)}}
  const W=selCanvas.width,H=selCanvas.height,sure=b&&selSure===v,x=sure?Math.max(0,Math.floor(b[0])-3):0,y=sure?Math.max(0,Math.floor(b[1])-3):0,w=sure?Math.min(W,Math.ceil(b[2])+3)-x:W,h=sure?Math.min(H,Math.ceil(b[3])+3)-y:H,s={w:W,h:H,x,y,c:regionOf(selCanvas,x,y,Math.max(1,w),Math.max(1,h))};selCanvas._sel={v,s};return s}
let selSure=''; // the version of the selection that is exactly its outline and nothing else
function loadSel(s,now){const fit=now&&now.width===S.docW&&now.height===S.docH;if(s&&now&&now._sel&&now._sel.s===s&&now._sel.v===verOf(now))return now;if(!s){if(fit&&!hasSel())return now;return mkCanvas(S.docW,S.docH)}const c=mkCanvas(s.w,s.h);c.getContext('2d').drawImage(s.c,s.x,s.y);c._sel={v:verOf(c),s};return c}
function hintHistory(){} // (older tools announce which layer they paint; no longer needed)
/* While a dialog previews its effect nothing is recorded: the one real step is made when it is applied. */
let previewing=false,heldLabel=null,holdDraw=0;
function beginPreview(){previewing=true;heldLabel=null}
function endPreview(){previewing=false;const l=heldLabel;heldLabel=null;return l}
// several steps, one redraw
function hold(on){holdDraw=Math.max(0,holdDraw+(on?1:-1))}
function snapDoc(){let x=null;try{x=window.SupPro&&window.SupPro.exportDoc?window.SupPro.exportDoc():null;if(x)x={samplers:plainCopy(x.samplers),ruler:plainCopy(x.ruler),counts:plainCopy(x.counts),comps:(S.comps||[]).map(c=>Object.assign({},c)),planes:S.planes||null}}catch(e){}return {guides:plainCopy(S.guides)||[],notes:plainCopy(S.notes)||[],marks:x,sels:(S.savedSels||[]).slice()}}
function snapRig(){try{return S.rig&&S.rig.bones&&S.rig.bones.length?JSON.parse(JSON.stringify({bones:S.rig.bones,binds:S.rig.binds,pose:S.rig.pose,ikLen:S.rig.ikLen,mode:S.rig.mode,sel:S.rig.sel})):null}catch(e){return null}}
function pushHistory(label,xf){
  try{if(window.SupText)window.SupText.settle()}catch(e){}
  if(previewing){heldLabel=label||'Edit';return}
  try{window.SupTracks&&window.SupTracks.sync()}catch(e){console.warn(e)} // what was just changed goes into the timeline's keys first
  const qk=S.quick&&window.SupQuick;if(qk)try{qk.before()}catch(e){console.warn(e)}
  strokeCache=null;const sy=window.SupSymbols,syOn=sy&&sy.sync&&S.symbols&&Object.keys(S.symbols).length;if(syOn)try{sy.sync()}catch(e){console.warn(e)}
  try{if(!findItem(S.activeId)){const all=[];eachLeaf(null,x=>all.push(x));if(all.length)S.activeId=all[all.length-1].id}}catch(e){}
  S.history=S.history.slice(0,S.hIndex+1);
  let fr=null;try{if(window.SupAnim&&window.SupAnim.snap)fr=window.SupAnim.snap()}catch(e){console.warn(e)}
  let gradeSnap=null;try{gradeSnap=S.grade?JSON.parse(JSON.stringify(S.grade)):null}catch(e){gradeSnap=null}
  S.history.push({label:label||'Edit',docW:S.docW,docH:S.docH,layers:snapshotLayers(),activeId:S.activeId,target:S.paintingTarget,sel:S.selPath?plainCopy(S.selPath):null,selImg:saveSel(),grade:gradeSnap,syms:sy&&sy.snap&&S.symbols?sy.snap():null,rig:snapRig(),doc:snapDoc(),tl:window.SupTracks?window.SupTracks.snap():null,fr,xf:xf||null});
  S.dirty=true;
  // memory guard: each snapshot ≈ layers×doc pixels; cap count and bytes.
  // The MB cap comes from Preferences (History > Memory cap); default 450 MB.
  while(S.history.length>S.maxHist)S.history.shift();
  try{
    let capMB=450;
    try{const p=window.SupPrefs?window.SupPrefs.getPrefs():null;if(p&&+p.memCapMB>0)capMB=Math.max(50,Math.min(4000,+p.memCapMB))}catch(e){}
    // real pixel memory of each snapshot: every layer in every folder, plus masks and the selection
    // pixels shared between snapshots (unchanged layers) are counted once
    const seen=new Set(),cv=(c)=>{if(!c||seen.has(c))return 0;seen.add(c);return savedBytes(c)},sizes=[];let bytes=0,gone=0;
    for(const h of S.history){let n=h.selImg&&!seen.has(h.selImg)?(seen.add(h.selImg),savedBytes(h.selImg.c)):0;for(const q of (h.doc&&h.doc.sels)||[])n+=cv(q.c);(function w(a){for(const L of a||[]){n+=cv(L.canvas)+cv(L.mask)+cv(L.fmask)+(L.smart?cv(L.smart.src):0);if(L.children)w(L.children)}})(h.layers);sizes.push(n);bytes+=n}
    const keep=bytes>capMB*1048576*2?2:4;while(S.history.length>keep&&bytes>capMB*1048576){S.history.shift();bytes-=sizes[gone++]}
    trimSaved(S.history.concat((S.snaps||[]).map(q=>q.h),S.histSrc?[S.histSrc]:[]));
  }catch(e){console.warn(e)}
  if(qk)try{qk.after()}catch(e){console.warn(e)}
  S.hIndex=S.history.length-1;refreshHistUI();
  try{if(window.SupActions)window.SupActions.step(label||'Edit')}catch(e){console.warn(e)}
  try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
  try{AutoSave.touch()}catch(e){}
}
// quick repeats of the same small change (arrow keys, wheel steps) count as one undo step
let mergeAt=0;
function pushMerged(label,ms){
  if(previewing)return;const now=performance.now(),top=S.history[S.hIndex];
  if(top&&top.merge===label&&S.hIndex===S.history.length-1&&S.hIndex>0&&now-mergeAt<(ms||1200)){S.history.splice(S.hIndex,1);S.hIndex--}
  pushHistory(label);const h=S.history[S.hIndex];if(h)h.merge=label;mergeAt=now;
}
function restoreHist(i){
  strokeCache=null;flatDirty=true;previewing=false;
  if(i<0||i>=S.history.length)return;const from=S.hIndex;S.hIndex=i;const h=S.history[i];
  // reference images on the canvas follow the document when it is resized or turned back (and frames that this step knows nothing about)
  try{for(let k=from;k>i;k--)frameXf(S.history[k]&&S.history[k].xf,true,!!h.fr);for(let k=from+1;k<=i;k++)frameXf(S.history[k].xf,false,!!h.fr)}catch(e){console.warn(e)}
  const live=new Map();eachItem(null,L=>live.set(L.id,L));
  S.docW=h.docW;S.docH=h.docH;S.layers=h.layers.map(L=>cloneItem(L,false,liveFrom,live));
  try{window.SupAnim&&window.SupAnim.seen&&window.SupAnim.seen()}catch(e){} // going back in time is not a repaint: frames keep their positions
  // the rig travels with its character: bones, bindings and pose come back with the layers
  try{const keep=S.rig&&S.rig.mode;S.rig=h.rig?JSON.parse(JSON.stringify(h.rig)):null;if(S.rig&&keep)S.rig.mode=keep}catch(e){S.rig=null}
  S.activeId=h.activeId;if(!findItem(S.activeId)){const all=[];try{eachLeaf(null,x=>all.push(x))}catch(e){}if(all.length)S.activeId=all[all.length-1].id}
  {const A=getActive();S.paintingTarget=A&&A.mask&&(A.adj||(h.target||S.paintingTarget)==='mask')?'mask':A&&A.fmask&&(h.target||S.paintingTarget)==='fmask'?'fmask':'layer'}
  selCanvas=loadSel(h.selImg,selCanvas);selCtx=clean(selCanvas);S.selPath=h.sel?JSON.parse(JSON.stringify(h.sel)):null;
  if(h.doc){S.savedSels=(h.doc.sels||[]).slice();S.guides=plainCopy(h.doc.guides)||[];S.notes=plainCopy(h.doc.notes)||[];if(h.doc.marks){S.samplers=plainCopy(h.doc.marks.samplers)||[];S.ruler=plainCopy(h.doc.marks.ruler);S.counts=plainCopy(h.doc.marks.counts);S.planes=h.doc.marks.planes||null;if(h.doc.marks.comps){S.comps=h.doc.marks.comps.map(c=>Object.assign({},c));if(window.SupComps)window.SupComps.draw(true)}}
    try{window.SupUI&&window.SupUI.refreshNotes&&window.SupUI.refreshNotes()}catch(e){}}
  try{window.SupSymbols&&window.SupSymbols.back&&(h.syms||S.symbols)&&window.SupSymbols.back(h.syms)}catch(e){console.warn(e)}
  try{const n=S.history[i<from?i+1:i];if(window.SupAnim&&window.SupAnim.back)window.SupAnim.back(h.fr,n&&n.fr?(i<from?n.fr.at:n.fr.cur):null)}catch(e){console.warn(e)} // the frames of the animation, and the one on which the change was made
  try{window.SupTracks&&window.SupTracks.back(h.tl)}catch(e){console.warn(e)}
  if(S.quick&&window.SupQuick)try{window.SupQuick.sync()}catch(e){console.warn(e)}
  S.dirty=true;S.transform=null;refreshLayersUI();refreshHistUI();render();
  try{S.grade=(h.grade?JSON.parse(JSON.stringify(h.grade)):null)}catch(e){}
  try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
  try{if(window.SupUI&&window.SupUI.cancelGradePreview)window.SupUI.cancelGradePreview()}catch(e){}
  try{if(window.SupUI&&window.SupUI.syncGradeUI)window.SupUI.syncGradeUI(true)}catch(e){}
}
function undo(){if(S.hIndex>0)restoreHist(S.hIndex-1);else toast('Nothing to undo')}
function redo(){if(S.hIndex<S.history.length-1)restoreHist(S.hIndex+1);else toast('Nothing to redo')}

// ---------- doc ops ----------
const newKey=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8),keyOf=(k)=>{let used=[];try{used=window.SupWork?window.SupWork.keys():[]}catch(e){}return typeof k==='string'&&/^[a-z0-9]{8,24}$/.test(k)&&!used.includes(k)?k:newKey()}; // names one document in the list of last projects
function newDocument(w,h,bg){
  w=clamp(Math.round(w)||1600,8,8192);h=clamp(Math.round(h)||1000,8,8192);
  S.docW=w;S.docH=h;S.layers=[];S.history=[];S.hIndex=-1;S.transform=null;S.selPath=null;
  try{window.SupAnim&&window.SupAnim.reset&&window.SupAnim.reset()}catch(e){}S.rig=null;S.symbols={};
  S.docKey=newKey();S.notes=[];S.guides=[];S.savedSels=[];S.snaps=[];S.histSrc=null;S.dguide=null;S.planes=null;S.quick=null; // a new document starts clean: no leftover sticky notes or guides
  try{window.SupPro&&window.SupPro.importDoc&&window.SupPro.importDoc(null)}catch(e){}
  try{window.SupUI&&window.SupUI.refreshNotes&&window.SupUI.refreshNotes()}catch(e){}
  selCanvas=mkCanvas(w,h);selCtx=clean(selCanvas);selClear(true);
  const bgC=mkCanvas(w,h);const bx=bgC.getContext('2d');
  if(bg==='transparent'){bx.clearRect(0,0,w,h)}else{bx.fillStyle=bg||'#ffffff';bx.fillRect(0,0,w,h)}
  S.layers.push({id:uid(),name:'Background',canvas:bgC,mask:null,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:false});
  S.layers[S.layers.length-1].x=0;S.layers[S.layers.length-1].y=0;
  S.paintingTarget='layer';S.activeId=S.layers[0].id;zoomFitSoon();pushHistory('New document');S.dirty=false;refreshLayersUI();refreshHistUI();render();
}
function fitZoom(){const vp=$('#viewPortEl');if(!vp)return;const r=vp.getBoundingClientRect(),va=window.SupView.angle,vc=Math.abs(Math.cos(va)),vs=Math.abs(Math.sin(va));const zx=(r.width-80)/(S.docW*vc+S.docH*vs),zy=(r.height-80)/(S.docW*vs+S.docH*vc);S.zoom=clamp(Math.min(zx,zy,2),0.02,8);if(!isFinite(S.zoom)||S.zoom<=0)S.zoom=0.5;S.zoomTarget=S.zoom;render();pasteboard(false);centerOn(S.docW/2,S.docH/2);lastCenter=[S.docW/2,S.docH/2]}
// when the view changes size (panel collapsed, window resized) keep the same part of the picture in the middle
let lastCenter=null;
try{const vpE=document.getElementById('viewPortEl');let vw=vpE.clientWidth,vh=vpE.clientHeight; // a scroll that only comes from the new size (not handled yet) must not count as the user moving the view
  vpE.addEventListener('scroll',()=>{if(vpE.clientWidth===vw&&vpE.clientHeight===vh)lastCenter=viewCenter();scrolled()},{passive:true});
  let roRaf=0;new ResizeObserver(()=>{cancelAnimationFrame(roRaf);roRaf=requestAnimationFrame(()=>{try{const c=lastCenter;vw=vpE.clientWidth;vh=vpE.clientHeight;pasteboard(false);if(c)centerOn(c[0],c[1]);lastCenter=viewCenter()}catch(e){}})}).observe(vpE)}catch(e){}
function zoomFitSoon(){try{fitZoom()}catch(e){}requestAnimationFrame(()=>{try{const vp=$('#viewPortEl');if(!vp)return;const r=vp.getBoundingClientRect();if(r.width<50||r.height<50)return;fitZoom()}catch(e){}})}
/* during a zoom gesture only the stage's size changes: the existing pixels stretch on the GPU, and the
   sharp re-render happens once the zoom settles (re-allocating and re-sampling big canvases every frame was what made zooming judder) */
function layoutZoom(){const stage=$('#stageEl');if(!stage)return;try{under()}catch(e){}const w=Math.max(1,Math.round(S.docW*S.zoom)),h=Math.max(1,Math.round(S.docH*S.zoom));stage.style.width=w+'px';stage.style.height=h+'px';window.SupView.room(w,h)}
/* Pasteboard: the view has room around the picture (half the view on every side), like Photoshop, so the
   picture can always scroll — zooming keeps the point under the cursor fixed even when the picture is small.
   The room is inside #boardEl, not padding of the view itself: that would keep the view from ever getting smaller. */
function stageOffset(){const st=$('#stageEl');if(st&&st.style.translate)st.style.translate=''}
function pasteboard(keep){const vp=$('#viewPortEl'),stage=$('#stageEl'),bd=$('#boardEl');if(!vp||!stage||!bd)return;
  const px=Math.max(40,Math.round(vp.clientWidth/2)),py=Math.max(40,Math.round(vp.clientHeight/2));
  const cur=bd.style.padding,want=py+'px '+px+'px';if(cur===want)return;
  const c=keep!==false?viewCenter():null;bd.style.padding=want;if(c)centerOn(c[0],c[1])}
function viewCenter(){const vp=$('#viewPortEl'),stage=$('#stageEl');if(!vp||!stage)return null;const r=stage.getBoundingClientRect(),v=vp.getBoundingClientRect();if(!r.width||!r.height)return null;if(window.SupView.turned())return window.SupView.docAt(v.left+v.width/2,v.top+v.height/2);
  return [(v.left+v.width/2-r.left)/r.width*S.docW,(v.top+v.height/2-r.top)/r.height*S.docH]}
function centerOn(x,y){const vp=$('#viewPortEl'),stage=$('#stageEl');if(!vp||!stage)return;const r=stage.getBoundingClientRect(),v=vp.getBoundingClientRect();if(window.SupView.turned()){const q=window.SupView.screenAt(x,y);vp.scrollLeft+=q[0]-(v.left+v.width/2);vp.scrollTop+=q[1]-(v.top+v.height/2);return}
  vp.scrollLeft+=(r.left+x/S.docW*r.width)-(v.left+v.width/2);vp.scrollTop+=(r.top+y/S.docH*r.height)-(v.top+v.height/2)}
function setZoom(z){const c=viewCenter();S.zoom=clamp(z,0.02,ZMAX);S.zoomTarget=S.zoom;render();if(c)centerOn(c[0],c[1])}
// speed-scaled zoom step (1x = classic 1.2x/1.25x steps); used by the zoom
// tool, the +/− keys and the View menu so "zoom speed" is one global knob
function zoomStepFactor(f){const s=clamp(+((S.zoomSpeed==null?1:S.zoomSpeed))||1,0.25,3);return f>=1?1+(f-1)*s:1/(1+(1/f-1)*s)}
function zoomBy(f){setZoom(S.zoom*zoomStepFactor(f))}
/* ---------- whole-document geometry ----------
   Image size, canvas size, crop, aspect and rotate all come through docXf(), so layers, masks, the selection, guides,
   rulers, count marks, notes, bones, animation frames, frames and live text/shapes move together and stay editable.
     M     [a,b,c,d,e,f]: old document point → new one        w,h   new document size
     kind  'shift' (crop / extend) · 'scale' · 'turn'         trim  cut pixel layers to the new canvas (crop) */
const mapPt=(M,x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]];
const invM=(M)=>{const D=M[0]*M[3]-M[1]*M[2]||1e-9;return [M[3]/D,-M[1]/D,-M[2]/D,M[0]/D,(M[2]*M[5]-M[3]*M[4])/D,(M[1]*M[4]-M[0]*M[5])/D]};
// a picture placed at x,y in the old document → the picture and place it has in the new one
function xfCanvas(c,x,y,M,smooth,cut){ // cut: [x0,y0,x1,y1] of the wanted area in the new document
  const P=[[x,y],[x+c.width,y],[x,y+c.height],[x+c.width,y+c.height]].map(p=>mapPt(M,p[0],p[1])),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]),e=1e-4;
  let x0=Math.floor(Math.min(...xs)+e),y0=Math.floor(Math.min(...ys)+e),x1=Math.ceil(Math.max(...xs)-e),y1=Math.ceil(Math.max(...ys)-e);
  const straight=Math.abs(M[1])<1e-9&&Math.abs(M[2])<1e-9&&M[0]>0&&M[3]>0;
  if(straight){x0=Math.round(Math.min(...xs));y0=Math.round(Math.min(...ys));x1=Math.max(x0+1,Math.round(Math.max(...xs)));y1=Math.max(y0+1,Math.round(Math.max(...ys)))}
  if(cut)[x0,y0,x1,y1]=cut;
  const n=mkCanvas(x1-x0,y1-y0),g=n.getContext('2d');g.imageSmoothingEnabled=smooth!==false;g.imageSmoothingQuality='high';
  if(straight&&!cut){const src=smooth!==false&&(n.width*2<c.width||n.height*2<c.height)?hqScale(c,c.width,c.height,n.width,n.height):c;g.drawImage(src,0,0,n.width,n.height)}
  else{g.setTransform(M[0],M[1],M[2],M[3],M[4]-x0,M[5]-y0);g.drawImage(c,x,y);g.setTransform(1,0,0,1,0,0)}
  return {c:n,x:x0,y:y0};
}
function xfDepth(L,x,y,M,cut){const dd=L.s3dDepth;if(!dd||!dd.c)return;
  let s=dd.c;if(s.width!==L.canvas.width||s.height!==L.canvas.height){s=mkCanvas(L.canvas.width,L.canvas.height);const g=s.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(dd.c,0,0,s.width,s.height)}
  const n=xfCanvas(s,x,y,M,false,cut).c,g=n.getContext('2d'),im=g.getImageData(0,0,n.width,n.height),p=im.data;for(let i=3;i<p.length;i+=4)if(p[i]<255)p[i]=0;g.putImageData(im,0,0);
  L.s3dDepth={c:n,far:dd.far,lo:dd.lo,hi:dd.hi}}
// erased (see-through) parts of a mask hide, exactly like black: make them black so the mask can be moved and scaled
function flatMask(m){const n=mkCanvas(m.width,m.height),g=n.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,n.width,n.height);g.drawImage(m,0,0);return n}
function shifted(m,dx,dy){const n=mkCanvas(S.docW,S.docH),g=n.getContext('2d');drawMask(g,flatMask(m),[1,0,0,1,Math.round(dx),Math.round(dy)]);return n}
// draws a (flat) mask under the map M; what it shows at each spot of its border goes on beyond it
function drawMask(g,m,M,smooth){const w=m.width,h=m.height,B=30000,c=m.getContext('2d'),W=g.canvas.width,H=g.canvas.height,e=maskEdge(m);g.setTransform(1,0,0,1,0,0);g.fillStyle=e;g.fillRect(0,0,W,H);g.setTransform(M[0],M[1],M[2],M[3],M[4],M[5]);g.imageSmoothingQuality='high';
  const R=[c.getImageData(0,0,w,1).data,c.getImageData(0,h-1,w,1).data,c.getImageData(0,0,1,h).data,c.getImageData(w-1,0,1,h).data];if(R.some(d=>{for(let i=4;i<d.length;i+=4)if(d[i]!==d[0])return true;return d[0]!==R[0][0]})){ // not the same all the way round
    const col=(d,i)=>`rgb(${d[i]},${d[i+1]},${d[i+2]})`,z=(w-1)*4;g.imageSmoothingEnabled=false;for(const [x,y,f] of [[-B,-B,col(R[0],0)],[w-1,-B,col(R[0],z)],[-B,h-1,col(R[1],0)],[w-1,h-1,col(R[1],z)]]){g.fillStyle=f;g.fillRect(x,y,B+1,B+1)}
    g.drawImage(m,0,0,w,1,0,-B,w,B+1);g.drawImage(m,0,h-1,w,1,0,h-1,w,B+1);g.drawImage(m,0,0,1,h,-B,0,B+1,h);g.drawImage(m,w-1,0,1,h,w-1,0,B+1,h)}
  g.imageSmoothingEnabled=smooth!==false;g.drawImage(m,0,0);g.setTransform(1,0,0,1,0,0)}
function shiftMask(L,dx,dy){if(!L||!L.mask||(!dx&&!dy))return;L.mask=shifted(L.mask,dx,dy)}
// the mask of a layer's live filters always goes with its layer
function shiftFm(L,dx,dy){if(!L||!L.fmask||(!dx&&!dy))return;L.fmask=shifted(L.fmask,dx,dy)}
// move a layer or folder, with every mask that is linked to its layer
function shiftLayer(L,dx,dy){if(!L||(!dx&&!dy))return;if(isGroup(L))(L.children||[]).forEach(c=>shiftLayer(c,dx,dy));else if(!L.adj&&!L.fillSpec){L.x=(L.x||0)+dx;L.y=(L.y||0)+dy}if(L.mask&&L.maskLink!==false)shiftMask(L,dx,dy);if(L.fmask)shiftFm(L,dx,dy)}
// what a mask shows beyond the old canvas: whatever most of its border shows
function maskEdge(m){try{const g=m.getContext('2d',{willReadFrequently:true}),W=m.width,H=m.height;let s=0,n=0;for(const [x,y,w,h] of [[0,0,W,1],[0,H-1,W,1],[0,0,1,H],[W-1,0,1,H]]){const d=g.getImageData(x,y,w,h).data;for(let i=0;i<d.length;i+=4){s+=d[i]*d[i+3]/255;n++}}return s/n>127?'#fff':'#000'}catch(e){return '#000'}}
const FX_PX=['size','distance'],modPx=(t)=>MOD_PX[t]||(window.SupMods&&window.SupMods.pxOf(t))||[],MOD_PX={shadow:['distance','blur'],longshadow:['length'],extrude:['depth'],outline:['width'],glow:['size'],blur:['radius'],motion:['distance'],mirror:['gap'],repeat:['dx','dy'],pixelate:['size'],wave:['amp','len'],roundoff:['radius']};
function scaleFx(L,k){
  const r=(v)=>Math.round(v*k*10)/10;
  if(L.fx)for(const n of Object.keys(L.fx)){const o=L.fx[n];if(typeof o==='number'){if(o>0)L.fx[n]=Math.max(0.5,r(o))}else if(o&&typeof o==='object')for(const p of FX_PX)if(typeof o[p]==='number'&&o[p]>0)o[p]=Math.max(0.5,r(o[p]))}
  if(L.mods)for(const m of L.mods)if(m&&m.p)for(const p of modPx(String(m.type)))if(typeof m.p[p]==='number')m.p[p]=r(m.p[p]);
}
/* Frames of an animation remember each layer's place, turn and the camera: xf.lay[id] = [a,b,c,d,e,f, s, r] maps a
   stored place to the new one and a stored angle to s·angle + r. The same record undoes it. */
function frameXf(xf,back,known){
  if(xf&&xf.M&&window.SupRefs)try{window.SupRefs.xf(back?invM(xf.M):xf.M)}catch(e){console.warn(e)} // reference images that lie on the canvas
  const A=S.anim;if(known||!xf||!A||!A.frames)return;const fix=(v)=>Math.round(v*100)/100,all=window.SupAnim&&window.SupAnim.states?window.SupAnim.states():A.frames;
  if(xf.fr){for(const q of xf.fr){const p=q.f.props&&q.f.props[q.id];if(!p||p.x==null)continue;const s=back?-1:1;p.x=fix(p.x+s*q.dx);p.y=fix(p.y+s*q.dy)}try{window.SupAnim&&window.SupAnim.bump&&window.SupAnim.bump()}catch(e){}}
  if(!xf.lay)return;const M=back?invM(xf.M):xf.M;
  for(const f of all){
    for(const id in f.props||{}){const p=f.props[id],m=xf.lay[id];if(!m||p.x==null)continue;const q=mapPt(back?invM(m):m,+p.x,+p.y);p.x=fix(q[0]);p.y=fix(q[1]);
      if(p.rot!=null)p.rot=fix(back?(p.rot-m[7])/m[6]:p.rot*m[6]+m[7])}
    if(f.pose){const x=+f.pose.tx||0,y=+f.pose.ty||0;f.pose.tx=M[0]*x+M[2]*y;f.pose.ty=M[1]*x+M[3]*y}
    if(f.cam)f.cam=camXf(f.cam,M);
  }
  try{window.SupAnim&&window.SupAnim.bump&&window.SupAnim.bump()}catch(e){}
}
function camXf(c,M){const q=mapPt(M,+c.x||0,+c.y||0),flip=M[0]*M[3]-M[1]*M[2]<0;return Object.assign({},c,{x:q[0],y:q[1],r:flip?-(+c.r||0):(+c.r||0)+Math.atan2(M[1],M[0])*180/Math.PI})}
function docXf(o){
  try{if(window.SupUI&&window.SupUI.boxAside)window.SupUI.boxAside()}catch(e){console.warn(e)} // an open transform box remembers the layers as they were: finish it first
  const tk0=window.SupTracks&&window.SupTracks.tk()?window.SupTracks.before():null;
  const M=o.M,W=o.w,H=o.h,W0=S.docW,H0=S.docH,kind=o.kind,smooth=o.smooth!==false,kx=Math.hypot(M[0],M[1]),ky=Math.hypot(M[2],M[3]),k=Math.sqrt(kx*ky)||1,ang=Math.atan2(M[1],M[0]),deg=ang*180/Math.PI;
  const right=Math.abs(deg/90-Math.round(deg/90))<1e-6,frames=!!(S.anim&&S.anim.frames&&S.anim.frames.length)||!!(tk0&&Object.keys(window.SupTracks.tk().rows).length),lay={},live=[];
  const lin=[M[0],M[1],M[2],M[3]],flip=kind==='flip'?-1:1;
  if(S.dguide){const q=S.dguide;q.vp=q.vp.map(p=>mapPt(M,p[0],p[1]));q.size=Math.max(4,q.size*k)}
  if(S.planes)S.planes=S.planes.map(o=>Object.assign({},o,{q:o.q.map(p=>mapPt(M,p[0],p[1])),f:o.f&&kind!=='shift'?o.f*k:o.f}));
  // how a layer's stored position in every animation frame changes: its centre moves with the document
  const track=(L,w0,h0,ox,oy,r0)=>{const w=L.canvas.width,h=L.canvas.height;
    const f=(x,y)=>{const c=mapPt(M,x+w0/2,y+h0/2);return [c[0]-w/2,c[1]-h/2]},z=f(0,0);
    // keep the live position exact: rounding is absorbed in the offset
    const now=f(ox,oy);lay[L.id]=[...lin,z[0]+(L.x-now[0]),z[1]+(L.y-now[1]),flip,(+L.rot||0)-flip*r0]};
  const one=(L)=>{
    const ox=L.x||0,oy=L.y||0,w0=L.canvas.width,h0=L.canvas.height,rot=+L.rot||0;
    if(kind==='scale')scaleFx(L,k);
    if(L.adj)return;
    if(L.puppet&&kind!=='shift')L.puppet=null;
    if(L.vector&&L.vector.paths&&window.SupVector&&window.SupVector.mapLayer){
      // shapes are redrawn from their points, so they stay sharp
      const mul=(A,B)=>[A[0]*B[0]+A[2]*B[1],A[1]*B[0]+A[3]*B[1],A[0]*B[2]+A[2]*B[3],A[1]*B[2]+A[3]*B[3],A[0]*B[4]+A[2]*B[5]+A[4],A[1]*B[4]+A[3]*B[5]+A[5]];
      live.push(L);
      if(frames){ // keep the layer's own turn and place, because every frame has its own
        const c=mapPt(M,ox+w0/2,oy+h0/2);window.SupVector.mapLayer(L,mul([1,0,0,1,W/2,H/2],mul([...lin,0,0],[1,0,0,1,-w0/2,-h0/2])));
        L.x=Math.round((c[0]-W/2)*100)/100;L.y=Math.round((c[1]-H/2)*100)/100;L.rot=flip*rot;lay[L.id]=[...lin,L.x-(M[0]*ox+M[2]*oy),L.y-(M[1]*ox+M[3]*oy),flip,0];return}
      const a=rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),px=w0/2,py=h0/2;
      window.SupVector.mapLayer(L,mul(M,[c,s,-s,c,ox+px-c*px+s*py,oy+py-s*px-c*py]));L.x=0;L.y=0;L.rot=0;lay[L.id]=[...lin,-(M[0]*ox+M[2]*oy),-(M[1]*ox+M[3]*oy),flip,-flip*rot];return;
    }
    if(L.fillSpec){live.push(L);L.x=0;L.y=0;L.rot=0;return}
    if(kind==='shift'){
      const nx=Math.round(ox+M[4]),ny=Math.round(oy+M[5]);
      const keep=L.textSpec||L.smart||L.sym||L.puppet||L.frame||rot||frames||(L.mods&&L.mods.length)||!o.trim||(nx>=0&&ny>=0&&nx+w0<=W&&ny+h0<=H);
      if(keep){L.x=nx;L.y=ny}
      else{const T=[1,0,0,1,Math.round(M[4]),Math.round(M[5])],r=xfCanvas(L.canvas,ox,oy,T,false,[0,0,W,H]);xfDepth(L,ox,oy,T,[0,0,W,H]);L.canvas=r.c;L.x=0;L.y=0;L.pristine=null}
      if(keep)track(L,w0,h0,ox,oy,rot);else lay[L.id]=[1,0,0,1,-ox,-oy,1,0];return;
    }
    if(L.textSpec&&window.SupText&&window.SupText.mapLayer&&window.SupText.mapLayer(L,M,kind,kx,ky,deg)){track(L,w0,h0,ox,oy,rot);return}
    if(kind==='scale'){
      let src=L.canvas,sx=ox,sy=oy;
      if(rot&&Math.abs(kx-ky)>1e-6){const a=rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),cx=ox+w0/2,cy=oy+h0/2,r=xfCanvas(src,ox,oy,[c,s,-s,c,cx-c*cx+s*cy,cy-s*cx-c*cy],true);src=r.c;sx=r.x;sy=r.y;L.rot=0;L.pristine=null;if(L.s3dDepth){xfDepth(L,ox,oy,[c,s,-s,c,cx-c*cx+s*cy,cy-s*cx-c*cy]);}}
      const P=smooth?pristineBox(L):null;
      if(P&&P.canvas){ // resample from the original pixels, so a picture that was scaled down can grow back sharp
        const x0=Math.round(sx*kx+M[4]),y0=Math.round(sy*ky+M[5]),x1=Math.max(x0+1,Math.round((sx+src.width)*kx+M[4])),y1=Math.max(y0+1,Math.round((sy+src.height)*ky+M[5])),n=mkCanvas(x1-x0,y1-y0),g=n.getContext('2d');
        const fx=(x1-x0)/src.width,fy=(y1-y0)/src.height,b={x:(P.x-sx)*fx,y:(P.y-sy)*fy,w:P.w*fx,h:P.h*fy};g.imageSmoothingQuality='high';drawScaled(g,P.canvas,b.x,b.y,b.w,b.h);
        L.canvas=n;L.x=x0;L.y=y0;setPristine(L,P.canvas,x0+b.x,y0+b.y,b.w,b.h);
      }else{const r=xfCanvas(src,sx,sy,M,smooth);L.canvas=r.c;L.x=r.x;L.y=r.y;L.pristine=null}
      if(L.frame){const F=L.frame;F.x*=kx;F.y*=ky;F.w*=kx;F.h*=ky}
    }else{
      L.rot=flip*rot;
      if((L.smart||L.sym||frames)&&!right){ // placed pictures keep their pixels and simply lean
        const c=mapPt(M,ox+w0/2,oy+h0/2);L.x=Math.round(c[0]-w0/2);L.y=Math.round(c[1]-h0/2);L.rot=((rot+deg+540)%360)-180;
      }else{
        const P=right?pristineBox(L):null,r=xfCanvas(L.canvas,ox,oy,M,true);xfDepth(L,ox,oy,M);
        if(L.frame){if(right){const a=mapPt(M,ox+L.frame.x,oy+L.frame.y),b=mapPt(M,ox+L.frame.x+L.frame.w,oy+L.frame.y+L.frame.h);Object.assign(L.frame,{x:Math.min(a[0],b[0])-r.x,y:Math.min(a[1],b[1])-r.y,w:Math.abs(a[0]-b[0]),h:Math.abs(a[1]-b[1])});L._frameSrc=null}else L.frame=null}
        L.canvas=r.c;L.x=r.x;L.y=r.y;L.pristine=null;
        if(P){const a=mapPt(M,P.x,P.y),b=mapPt(M,P.x+P.w,P.y+P.h);setPristine(L,xfCanvas(P.canvas,0,0,[Math.round(M[0]),Math.round(M[1]),Math.round(M[2]),Math.round(M[3]),0,0],true).c,Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]))}
      }
    }
    track(L,w0,h0,ox,oy,rot);
  };
  eachLeaf(null,(L)=>{const P=smartP(L),at=P&&placeM(L);one(L);if(P){noteSmart(L,mulM(invM(placeM(L)),mulM(M,mulM(at,P))));if(!L.pristine)smartPristine(L)}});
  const maskXf=(m)=>{const n=mkCanvas(W,H);drawMask(n.getContext('2d'),flatMask(m),kind==='scale'?[W/m.width,0,0,H/m.height,0,0]:M,smooth);return n};
  const redraw=(c,edge)=>{const n=mkCanvas(W,H),g=n.getContext('2d');if(edge){g.fillStyle=edge;g.fillRect(0,0,W,H)}g.imageSmoothingEnabled=smooth;g.imageSmoothingQuality='high';g.setTransform(...(kind==='scale'?[W/c.width,0,0,H/c.height,0,0]:M));g.drawImage(c,0,0);return n};
  eachItem(null,(L)=>{if(L.mask){L.mask=maskXf(L.mask);if(kind==='scale'&&L.maskFeather)L.maskFeather=Math.round(L.maskFeather*k*10)/10}if(L.fmask)L.fmask=maskXf(L.fmask)});
  if(S.savedSels&&S.savedSels.length)S.savedSels=S.savedSels.map(q=>({name:q.name,c:redraw(q.c)}));
  selCanvas=redraw(selCanvas);selCtx=clean(selCanvas);
  const sp=S.selPath;if(sp){if(kind!=='turn'&&(sp.kind==='rect'||sp.kind==='ellipse')){const a=mapPt(M,sp.x,sp.y);S.selPath=Object.assign({},sp,{x:a[0],y:a[1],w:sp.w*kx,h:sp.h*ky})}else if(sp.kind==='poly'&&sp.pts)S.selPath=Object.assign({},sp,{pts:sp.pts.map(p=>{const a=mapPt(M,p.x,p.y);return {x:a[0],y:a[1]}})});else S.selPath={kind:'mask'}}
  S.docW=W;S.docH=H;S.transform=null;
  // guides, colour samplers, ruler, count marks, notes, clone source
  const mv=(p)=>{const a=mapPt(M,+p.x||0,+p.y||0);p.x=a[0];p.y=a[1]};
  S.guides=(S.guides||[]).map(g=>{if(kind==='turn'&&!right)return g;const a=g.o==='v'?mapPt(M,g.p,0):mapPt(M,0,g.p),swap=Math.abs(M[0])<0.5&&kind==='turn',v=(g.o==='v')!==swap;return Object.assign({},g,{o:v?'v':'h',p:Math.round((v?a[0]:a[1])*100)/100})}).filter(g=>g.p>=0&&g.p<=(g.o==='v'?W:H));
  (S.samplers||[]).forEach(mv);(S.notes||[]).forEach(n=>{if(n.x!=null)mv(n)});if(S.counts&&S.counts.groups)S.counts.groups.forEach(g=>(g.marks||[]).forEach(mv));
  if(S.ruler){const a=mapPt(M,S.ruler.x0,S.ruler.y0),b=mapPt(M,S.ruler.x1,S.ruler.y1);S.ruler=Object.assign({},S.ruler,{x0:a[0],y0:a[1],x1:b[0],y1:b[1]})}
  if(S.clone&&S.clone.src)mv(S.clone.src);if(S.cam)S.cam=camXf(S.cam,M);
  // bones
  try{const R=S.rig;if(R&&R.bones&&R.bones.length){for(const b of R.bones){const t=mapPt(M,b.hx+Math.cos(b.ang)*b.len,b.hy+Math.sin(b.ang)*b.len),q=mapPt(M,b.hx,b.hy);b.hx=q[0];b.hy=q[1];b.len=Math.hypot(t[0]-q[0],t[1]-q[1]);b.ang=Math.atan2(t[1]-q[1],t[0]-q[0])}
    if(R.pose){const x=+R.pose.tx||0,y=+R.pose.ty||0;R.pose.tx=M[0]*x+M[2]*y;R.pose.ty=M[1]*x+M[3]*y}
    eachLeaf(null,L=>{try{window.SupRig&&window.SupRig.rebind(L)}catch(e){}})}}catch(e){console.warn(e)}
  for(const L of live){if(L.fillSpec)renderFill(L);else try{window.SupVector.raster(L,true)}catch(e){console.warn(e)}}
  const xf={M,lay};frameXf(xf,false);try{if(tk0)window.SupTracks.pageChanged(M,kind==='flip',tk0)}catch(e){console.warn(e)}
  try{window.SupSymbols&&window.SupSymbols.relink&&window.SupSymbols.relink({M,kind})}catch(e){}
  try{window.SupAnim&&window.SupAnim.seen&&window.SupAnim.seen()}catch(e){}
  flatDirty=true;if(o.label)pushHistory(o.label,xf);refreshLayersUI();render();return xf;
}
// big reductions go through half-size steps so fine detail doesn't sparkle
function drawScaled(g,src,x,y,w,h){let s=src;if(w*2<src.width||h*2<src.height){const m=g.getTransform();if(Math.abs(m.b)<1e-9)s=hqScale(src,src.width,src.height,Math.max(1,Math.min(src.width,Math.round(Math.abs(w*m.a)))),Math.max(1,Math.min(src.height,Math.round(Math.abs(h*m.d)))))}g.drawImage(s,x,y,w,h)}
// solid colour / gradient / pattern layers draw themselves to whatever size the document is
function renderFill(L){
  const F=L.fillSpec;if(!F)return;const W=S.docW,H=S.docH;if(L.canvas.width!==W||L.canvas.height!==H)L.canvas=mkCanvas(W,H);
  const g=L.canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,W,H);
  try{if(window.SupAdjust&&window.SupAdjust.paintFill)window.SupAdjust.paintFill(g,F,W,H);else{g.fillStyle=F.color||'#000';g.fillRect(0,0,W,H)}}catch(e){console.warn(e)}g.restore();
}
const okSide=(v)=>clamp(Math.round(v)||1,1,8192);
function resizeImage(nw,nh,smooth=true){
  nw=okSide(nw);nh=okSide(nh);if(nw===S.docW&&nh===S.docH)return;
  docXf({kind:'scale',M:[nw/S.docW,0,0,nh/S.docH,0,0],w:nw,h:nh,smooth,label:`Resize ${nw}x${nh}`});
}
/* Keep the part of the document inside the box (which may also reach beyond the old canvas). */
function cropTo(x,y,w,h,label,trim){
  x=Math.round(x);y=Math.round(y);w=okSide(w);h=okSide(h);
  docXf({kind:'shift',M:[1,0,0,1,-x,-y],w,h,trim:trim!==false,label:label===undefined?'Crop':label});
}
function canvasSize(nw,nh,anchor='center',fill='#00000000',noHist){
  nw=okSide(nw);nh=okSide(nh);
  const dx=anchor.includes('left')?0:anchor.includes('right')?nw-S.docW:Math.round((nw-S.docW)/2);
  const dy=anchor.includes('top')?0:anchor.includes('bottom')?nh-S.docH:Math.round((nh-S.docH)/2);
  const oW=S.docW,oH=S.docH,color=fill&&fill!=='#00000000'&&fill!=='transparent'?fill:null;
  const xf=docXf({kind:'shift',M:[1,0,0,1,dx,dy],w:nw,h:nh,trim:false,label:null});
  // colour only the new area, on the bottom layer when that is a plain picture reaching the old edges (a photo or paper), otherwise on a backdrop
  if(color&&(nw>oW||nh>oH)){
    const b=S.layers[0],plain=b&&!isGroup(b)&&!b.adj&&!b.textSpec&&!b.vector&&!b.fillSpec&&!b.smart&&!b.sym&&!b.frame&&!b.rot&&!b.mask&&!(b.mods&&b.mods.length)&&b.x===dx&&b.y===dy&&b.canvas.width>=oW&&b.canvas.height>=oH;
    const paint=(g)=>{g.save();g.beginPath();g.rect(0,0,nw,nh);g.rect(dx,dy,oW,oH);g.clip('evenodd');g.fillStyle=color;g.fillRect(0,0,nw,nh);g.restore()};
    if(plain){const n=mkCanvas(nw,nh),g=n.getContext('2d');paint(g);g.drawImage(b.canvas,b.x,b.y);b.canvas=n;b.x=0;b.y=0;b.pristine=null}
    else{const L=freshLeaf('Canvas extension');paint(L.canvas.getContext('2d'));S.layers.unshift(L)}
  }
  if(!noHist)pushHistory('Canvas size',xf);refreshLayersUI();render();return xf; // (whoever writes the step hands it on, so that undo takes frames and references back, too)
}
function rotateCanvas(deg){
  const q=((deg%360)+360)%360;if(!q)return;const w=S.docW,h=S.docH,a=q*Math.PI/180,sq=q%90===0,c=sq?Math.round(Math.cos(a)):Math.cos(a),s=sq?Math.round(Math.sin(a)):Math.sin(a);
  const nw=Math.min(8192,Math.round(Math.abs(w*c)+Math.abs(h*s))),nh=Math.min(8192,Math.round(Math.abs(w*s)+Math.abs(h*c)));
  docXf({kind:'turn',M:[c,s,-s,c,nw/2-c*w/2+s*h/2,nh/2-s*w/2-c*h/2],w:nw,h:nh,label:'Rotate canvas'});
}
function flipCanvas(horiz){
  const W=S.docW,H=S.docH;
  docXf({kind:'flip',M:horiz?[-1,0,0,1,W,0]:[1,0,0,-1,0,H],w:W,h:H,label:horiz?'Flip canvas horizontal':'Flip canvas vertical'});
}

// ---------- io ----------
// High-quality resample: halve/double in steps so big up- or down-scales stay
// smooth instead of blocky (one giant drawImage jump looks pixelated/soft).
function hqScale(img,iw,ih,w,h){
  let src=img,cw=iw,ch=ih;
  const step=(nw,nh)=>{const c=mkCanvas(nw,nh),x=c.getContext('2d');x.imageSmoothingEnabled=true;x.imageSmoothingQuality='high';x.drawImage(src,0,0,cw,ch,0,0,nw,nh);src=c;cw=nw;ch=nh};
  while(cw*2<w&&ch*2<h)step(cw*2,ch*2);          // enlarge in 2x steps
  while(cw/2>w&&ch/2>h)step(Math.round(cw/2),Math.round(ch/2)); // shrink in halves
  if(cw!==w||ch!==h||src===img)step(w,h);
  return src;
}
// Size an inserted picture takes: small pictures grow (aspect kept) until they
// fill the current canvas on one side; pictures already bigger keep their exact
// pixel size. Capped to the editor's 8192 px limit.
function insertSize(iw,ih){
  const up=Math.max(1,Math.min(S.docW/iw,S.docH/ih));
  let w=iw*up,h=ih*up;const m=Math.max(w,h);if(m>8192){w=w*8192/m;h=h*8192/m}
  return {w:Math.max(8,Math.round(w)),h:Math.max(8,Math.round(h))};
}
// an open transform box is finished first; a new layer would make it vanish
function boxDone(){try{const X=window.SupXForm;if(X&&X.isActive())X.commit()}catch(e){console.warn(e)}}
function loadImageToLayer(img,label){
  boxDone();
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  if(!iw||!ih){toast('Could not read image');return}
  // the user asked for this explicitly (Preferences › Inserted images), so it wins over a chosen canvas size
  const fit=S.fitCanvasToImage!==false;
  if(isFreshDoc()&&(fit||!S.canvasLocked)){
    const L=S.layers[0];const t=fit?insertSize(iw,ih):{w:Math.min(iw,8192),h:Math.min(Math.round(Math.min(iw,8192)*ih/iw),8192)};
    resizeCanvasTo(L,t.w,t.h);
    S.docW=L.canvas.width;S.docH=L.canvas.height;selCanvas=mkCanvas(S.docW,S.docH);selCtx=clean(selCanvas);
    L.x=0;L.y=0;const g=L.canvas.getContext('2d');g.clearRect(0,0,S.docW,S.docH);g.drawImage(hqScale(img,iw,ih,S.docW,S.docH),0,0);L.name=label||'Background';setNaturalPristine(L,img,iw,ih);pushHistory('Open image');refreshLayersUI();zoomFitSoon();return;
  }
  if(fit){
    // canvas snaps to the (enlarged if small) picture; existing layers stay centred on it
    const t=insertSize(iw,ih);
    const xf=t.w!==S.docW||t.h!==S.docH?canvasSize(t.w,t.h,'center','#00000000',true):null;
    const c=mkCanvas(S.docW,S.docH);c.getContext('2d').drawImage(hqScale(img,iw,ih,S.docW,S.docH),0,0);
    const L=addLayer(label||'Image',c);L.x=0;L.y=0;setNaturalPristine(L,img,iw,ih);pushHistory('Place image',xf);S.pasted=L.id;render();refreshLayersUI();try{zoomFitSoon()}catch(e){}return;
  }
  // place at natural size (fitted only if larger than doc), centered — keeps full image data off-canvas
  const scale=Math.min(1,S.docW/iw,S.docH/ih);const w=Math.max(1,Math.round(iw*scale)),h=Math.max(1,Math.round(ih*scale));
  const c=mkCanvas(w,h);c.getContext('2d').drawImage(hqScale(img,iw,ih,w,h),0,0);
  const L=addLayer(label||'Image',c);L.x=Math.round((S.docW-w)/2);L.y=Math.round((S.docH-h)/2);setNaturalPristine(L,img,iw,ih);pushHistory('Place image');S.pasted=L.id;render();refreshLayersUI();
}
function resizeCanvasTo(L,w,h){const n=mkCanvas(w,h);n.getContext('2d').drawImage(L.canvas,0,0,w,h);L.canvas=n;L.x=0;L.y=0;if(L.mask){const m=mkCanvas(w,h);m.getContext('2d').drawImage(L.mask,0,0,w,h);L.mask=m}if(L.fmask){const m=mkCanvas(w,h);m.getContext('2d').drawImage(L.fmask,0,0,w,h);L.fmask=m}}
function isBlankCanvas(c){try{return !alphaBounds(c,0)}catch(e){return false}}
// an untouched document: one empty (or never edited white) layer
function isFreshDoc(){const L=S.layers[0];return S.layers.length===1&&!isGroup(L)&&!L.mask&&!L.textSpec&&!L.vector&&!L.adj&&!L.fillSpec&&!L.s3d&&isBlankCanvas(L.canvas)}
const extOf=(n)=>{const m=/\.([a-z0-9]+)$/i.exec(String(n||''));return m?m[1].toLowerCase():''};
const IMG_EXT=['png','jpg','jpeg','jfif','webp','gif','bmp','svg','avif','ico','apng','tif','tiff'],VID_EXT=['mp4','webm','mov','m4v','ogv','mkv'];
function loadFile(file){
  if(!file){toast('Not a file');return}
  const t=file.type||'',x=extOf(file.name);
  if(t.startsWith('video/')||(!t&&VID_EXT.includes(x))){loadVideoFile(file);return}
  if(!t.startsWith('image/')&&!IMG_EXT.includes(x)){toast('“'+(file.name||'That file')+'” isn’t a picture or video');return}
  const nm=(file.name||'Image').replace(/\.\w+$/,''),url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{URL.revokeObjectURL(url);
    // vector files without a pixel size: draw them big enough to be useful
    if(/svg/.test(t)||x==='svg'){const w=img.naturalWidth||1024,h=img.naturalHeight||1024,k=Math.max(1,Math.min(2048/w,2048/h)),c=mkCanvas(w*k,h*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);loadImageToLayer(c,nm)}
    else loadImageToLayer(img,nm)};
  img.onerror=()=>{URL.revokeObjectURL(url);toast('This browser can’t open “'+(file.name||'that file')+'”'+(/tif/.test(x+t)?' — save it as PNG or JPEG first':''))};img.src=url;
}
// JPEG has no transparency: see-through areas become white (or the given colour), never black
function onMatte(c,color){const n=mkCanvas(c.width,c.height),g=n.getContext('2d');g.fillStyle=color||'#ffffff';g.fillRect(0,0,n.width,n.height);g.drawImage(c,0,0);return n}
// Safari can't write WebP: asked for one, it hands out a PNG
let webp=null;const canWebP=()=>webp==null?(webp=/^data:image\/webp/.test(mkCanvas(1,1).toDataURL('image/webp'))):webp;
// a picture for the system's clipboard. Safari allows that only right away, with the picture to follow; and every browser wants a PNG
function toClipboard(make){const p=Promise.resolve(make()).then(async(b)=>{if(!b)throw new Error('no picture');if(b.type==='image/png')return b;const m=await createImageBitmap(b),c=mkCanvas(m.width,m.height);c.getContext('2d').drawImage(m,0,0);return new Promise(r=>c.toBlob(r,'image/png'))});
  p.catch(()=>{});const put=(x)=>navigator.clipboard.write([new ClipboardItem({'image/png':x})]);try{return put(p)}catch(e){return e instanceof TypeError&&navigator.clipboard&&window.ClipboardItem?p.then(put):Promise.reject(e)}}
async function exportFlat(mime='image/png',q=0.92,matte){
  if(window.SupPlug&&window.SupPlug.inUse())await window.SupPlug.sure(()=>getFlatCanvas()); // filters of plugins that are still at work
  let c=(window.SupCore&&window.SupCore.getFlatCanvas)?window.SupCore.getFlatCanvas():getFlatCanvas();if(mime==='image/jpeg')c=onMatte(c,matte);return new Promise(res=>c.toBlob(b=>res(b),mime,q));
}

// ---------- stroke / lasso smoothing ----------
function chaikin(pts,closed=true,iters=1){
  let p=pts.slice();
  for(let k=0;k<iters;k++){
    if(p.length<3)break;
    const out=[];
    const n=p.length;
    const m=closed?n:n-1;
    for(let i=0;i<m;i++){
      const a=p[i],b=p[(i+1)%n];
      if(!closed&&i===m-1&&i===n-2){out.push(a);out.push(b);break}
      out.push({x:a.x*0.75+b.x*0.25,y:a.y*0.75+b.y*0.25});
      out.push({x:a.x*0.25+b.x*0.75,y:a.y*0.25+b.y*0.75});
    }
    if(!closed){out.unshift(p[0]);out.push(p[p.length-1])}
    p=out;
  }
  return p;
}
function smoothPolyline(pts,amount){
  // amount 0..100 -> 0,1,2 chaikin iters on open polyline
  if(!pts||pts.length<4||!amount)return pts;
  const it=amount>66?2:1;
  return chaikin(pts,false,it);
}
// exponential smoothing for freehand: returns filtered point
function expSmooth(prev,raw,t){ // t 0..1 follow factor
  if(!prev)return {x:raw.x,y:raw.y};
  return {x:prev.x+(raw.x-prev.x)*t,y:prev.y+(raw.y-prev.y)*t};
}

// ---------- subject select (transparent / alpha) ----------
function selSubject(threshold=12){
  selEnsure();
  const L=getLayer();if(!L){toast('No active layer');return false}
  if(isGroup(L)){toast('Select a layer inside the folder');return false}
  const ns=mkCanvas(S.docW,S.docH),nx=ns.getContext('2d',{willReadFrequently:true});
  drawLeafPlain(nx,Object.assign({},L,{opacity:1,blend:'source-over',mask:null,fx:null,fill:1}),{op:1});
  let out;try{out=nx.getImageData(0,0,S.docW,S.docH)}catch(e){return false}
  const od=out.data;for(let i=0;i<od.length;i+=4){od[i]=od[i+1]=od[i+2]=255;od[i+3]=od[i+3]>threshold?255:0}
  // clear + write
  selCtx.save();selCtx.globalCompositeOperation='destination-out';selCtx.fillStyle='#000';selCtx.fillRect(0,0,S.docW,S.docH);selCtx.restore();
  selCtx.putImageData(out,0,0);
  // if nothing opaque found, fall back to luminance key on flattened?
  let found=false;for(let i=3;i<od.length;i+=4){if(od[i]){found=true;break}}
  if(!found){toast('No opaque subject found');render();return false}
  // feather 1px to kill jaggies
  try{selFeather(0.6)}catch(e){}
  S.selPath={kind:'mask',subject:true};
  render();
  return true;
}
function subjectBounds(){
  const L=getLayer();if(!L||isGroup(L))return null;
  try{
    const ctx=L.canvas.getContext('2d');const W=L.canvas.width,H=L.canvas.height;
    const st=2;const d=ctx.getImageData(0,0,W,H).data;
    let minX=W,minY=H,maxX=0,maxY=0,found=false;
    for(let y=0;y<H;y+=st)for(let x=0;x<W;x+=st){if(d[(y*W+x)*4+3]>12){found=true;if(x<minX)minX=x;if(y<minY)minY=y;if(x>maxX)maxX=x;if(y>maxY)maxY=y}}
    if(!found)return null;
    return {x:minX+(L.x||0),y:minY+(L.y||0),w:Math.max(4,maxX-minX),h:Math.max(4,maxY-minY)};
  }catch(e){return null}
}

// ---------- aspect ratio ----------
function setAspect(num,den,mode='crop'){
  num=+num;den=+den;if(!(num>0)||!(den>0)){toast('Bad ratio');return}
  const target=num/den;
  const cur=S.docW/S.docH;
  if(Math.abs(cur-target)<0.001){toast('Already '+num+':'+den);return}
  let nw=S.docW,nh=S.docH;
  if(mode==='stretch'){ // exact stretch to ratio keeping area-ish: keep width, adjust height
    nh=Math.round(S.docW/target);nw=S.docW;
    resizeImage(nw,nh,true);
  }else if(mode==='letterbox'){
    if(target>cur){nw=Math.round(S.docH*target)}else{nh=Math.round(S.docW/target)}
    // expand canvas only (never crop), transparent fill
    canvasSize(nw,nh,'center','transparent');
  }else{ // crop: shrink the long side
    if(target>cur){nh=Math.round(S.docW/target)}else{nw=Math.round(S.docH*target)}
    // crop via canvasSize centered (layers keep offsets, cropped visually)
    // use destructive crop like crop tool for exact pixel size
    cropTo((S.docW-nw)/2,(S.docH-nh)/2,nw,nh,'Aspect '+num+':'+den);
  }
  try{fitZoom()}catch(e){}
}

// ---------- project save / open ----------
/* Pictures in a project are PNGs. Saving to a file encodes them on the spot. Autosave only notes which canvases it needs; the ones that changed
   since the last time are encoded by a helper thread, so saving a page with many layers doesn't interrupt drawing. */
let encDefer=null;
function encPNG(c){if(!encDefer)return c.toDataURL('image/png');const k='\u0000png'+encDefer.length;encDefer.push([k,c]);return k}
let pngW=null,pngN=0;const pngWait=new Map(),pngKept=new WeakMap();
function pngWorker(){if(pngW!==null)return pngW;try{
    const run=()=>{onmessage=async(e)=>{const {id,bmp}=e.data;try{const c=new OffscreenCanvas(bmp.width,bmp.height),g=c.getContext('bitmaprenderer');if(g)g.transferFromImageBitmap(bmp);else c.getContext('2d').drawImage(bmp,0,0);postMessage({id,blob:await c.convertToBlob({type:'image/png'})})}catch(x){postMessage({id,blob:null})}}};
    if(!window.OffscreenCanvas||!window.createImageBitmap)throw 0;
    pngW=new Worker(URL.createObjectURL(new Blob(['('+run+')()'],{type:'text/javascript'})));
    pngW.onmessage=(e)=>{const f=pngWait.get(e.data.id);pngWait.delete(e.data.id);if(f)f(e.data.blob)};
    pngW.onerror=()=>{pngW=false;for(const f of pngWait.values())f(null);pngWait.clear()}}catch(e){pngW=false}
  return pngW}
// the picture as it is right now, as a PNG file (a promise); the same file again until the canvas changes
function pngOf(c){const v=verOf(c)+'x'+c.height,q=pngKept.get(c);if(q&&q.v===v)return q.p;const w=pngWorker(),plain=()=>new Promise(r=>c.toBlob(r,'image/png'));
  const p=!w?plain():createImageBitmap(c).then(bmp=>new Promise(r=>{const id=++pngN;pngWait.set(id,r);w.postMessage({id,bmp},[bmp])})).catch(()=>null).then(b=>b||(verOf(c)+'x'+c.height===v?plain():null));
  pngKept.set(c,{v,p});p.then(b=>{if(!b&&(pngKept.get(c)||{}).p===p)pngKept.delete(c)});return p}
// {data, pngs}: the project with a short code in place of every picture, and the PNG file for each code
async function collectParts(){encDefer=[];let data,jobs;try{data=collectProject();jobs=encDefer.map(([k,c])=>[k,pngOf(c)])}finally{encDefer=null}
  const pngs={};for(const [k,p] of jobs){const b=await p;if(!b)throw new Error('png');pngs[k]=b}return {data,pngs}}
const blobUrl=(b)=>new Promise(r=>{const f=new FileReader();f.onload=()=>r(String(f.result));f.onerror=()=>r('');f.readAsDataURL(b)});
async function joinParts(data,pngs){const map=new Map();for(const k of Object.keys(pngs||{}))map.set(k,await blobUrl(pngs[k]));
  const fix=(o)=>{for(const k of Object.keys(o)){const v=o[k];if(typeof v==='string'){if(v[0]==='\u0000'&&map.has(v))o[k]=map.get(v)}else if(v&&typeof v==='object'&&!ArrayBuffer.isView(v))fix(v)}};if(map.size)fix(data);return data}
function collectProject(){
  const serItem=(L)=>{
    const ext=extraProps(L),more=Object.keys(ext).length?{ext}:{};
    if(isGroup(L))return {...more,blend:L.blend||null,maskView:!!L.maskView,s3dPasses:!!L.s3dPasses,aid:L.id,type:'group',name:L.name,collapsed:!!L.collapsed,opacity:(L.opacity==null?1:L.opacity),visible:L.visible!==false,locked:!!L.locked,clip:!!L.clip,rot:L.rot||0,maskDensity:(L.maskDensity==null?100:L.maskDensity),maskFeather:L.maskFeather||0,mask:L.mask?encPNG(L.mask):null,children:(L.children||[]).map(serItem)};
    const PB=L.smart?pristineBox(L):null;
    return {...more,maskView:!!L.maskView,textSpec:L.textSpec||undefined,adj:L.adj||undefined,fillSpec:L.fillSpec||undefined,aid:L.id,name:L.name,x:L.x||0,y:L.y||0,w:L.canvas.width,h:L.canvas.height,visible:L.visible,opacity:L.opacity,fill:(L.fill==null?1:L.fill),rot:L.rot||0,blend:L.blend,locked:!!L.locked,clip:!!L.clip,fx:deepFx(L.fx),maskDensity:(L.maskDensity==null?100:L.maskDensity),maskFeather:L.maskFeather||0,png:encPNG(L.canvas),frame:L.frame?{kind:L.frame.kind,x:L.frame.x,y:L.frame.y,w:L.frame.w,h:L.frame.h,fit:L.frame.fit,empty:!!L.frame.empty}:undefined,puppet:(window.SupRig&&L.puppet)?window.SupRig.serPuppet(L):null,sym:L.sym||null,vector:L.vector||null,s3d:L.s3d||null,mods:L.mods&&L.mods.length?L.mods:null,fmask:L.fmask?encPNG(L.fmask):undefined,s3dDepth:L.s3dDepth&&L.s3dDepth.c?{png:L.s3dDepth.png||(encDefer?encPNG(L.s3dDepth.c):(L.s3dDepth.png=encPNG(L.s3dDepth.c))),far:L.s3dDepth.far,lo:L.s3dDepth.lo,hi:L.s3dDepth.hi}:null,depth:L.depth||null,s3dPass:L.s3dPass||null,mask:L.mask?encPNG(L.mask):null,smart:L.smart&&L.smart.src?{png:encPNG(L.smart.src),bx:L.smart.bx,by:L.smart.by,sx:L.smart.sx,sy:L.smart.sy,rot:L.smart.rot||0,box:PB&&PB.canvas===L.smart.src?[PB.x,PB.y,PB.w,PB.h]:undefined,P:smartP(L)||undefined,doc:L.smart.doc||undefined,id:L.smart.id}:null};
  };
  const layers=S.layers.map(serItem);
  return {app:'supreme-editor',v:2,docW:S.docW,docH:S.docH,docKey:S.docKey,docName:S.docName||'Untitled',notes:(S.notes||[]).map(n=>({...n})),layers,active:S.activeId,guides:S.guides||[],dguide:S.dguide||undefined,fore:S.fore,back:S.back,anim:(window.SupAnim&&window.SupAnim.exportState)?window.SupAnim.exportState():null,rig:window.SupRig?window.SupRig.exportRig():null,symbols:window.SupSymbols?window.SupSymbols.exportLib():null,extra:(window.SupPro&&window.SupPro.exportDoc)?window.SupPro.exportDoc():null,sels:S.savedSels&&S.savedSels.length?S.savedSels.map(q=>({name:q.name,png:encPNG(q.c)})):undefined};
}
async function downloadProject(){
  const data=collectProject();if(window.SupFilm&&window.SupFilm.used().length){showLoader(true);try{data.films=await window.SupFilm.out()}finally{showLoader(false)}}
  const blob=new Blob([JSON.stringify(data)],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(String(S.docName||'').replace(/[^\p{L}\p{N} ._-]+/gu,'').trim()||'supreme-project')+'.supreme.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),8000);
  S.dirty=false;toast('Project saved ('+leafCount()+' layer'+(leafCount()===1?'':'s')+')');
}
function openProjectFile(file){
  if(!file)return;
  const rd=new FileReader();
  rd.onload=()=>{
    try{
      const data=JSON.parse(rd.result,safeReviver);
      if(!data||data.docW==null||!Array.isArray(data.layers))throw new Error('bad file');
      try{window.SupWork&&window.SupWork.room()}catch(e){}
      applyProject(data);if(file.name)S.docName=file.name.replace(/\.supreme\.json$/i,'').replace(/\.json$/i,'').slice(0,80);try{window.SupUI&&window.SupUI.refreshDocName()}catch(e){}
    }catch(e){console.warn(e);toast('“'+(file.name||'That file')+'” isn’t a Supreme project')}
  };
  rd.readAsText(file);
}
// keys that could reach Object.prototype if copied around; never needed in a project
const UNSAFE_KEYS=new Set(['__proto__','constructor','prototype']);
function safeReviver(k,v){return UNSAFE_KEYS.has(k)?undefined:v}
const MAX_SIDE=16384,MAX_AREA=16384*16384,MAX_ITEMS=2000,MAX_DEPTH=24;
// live settings from a file: every value is checked, because some of them end up in form fields
const okColor=(v,d)=>/^#[0-9a-f]{3,8}$/i.test(String(v))?String(v):d,okNum=(v,a,b,d)=>v!=null&&v!==''&&Number.isFinite(+v)?clamp(+v,a,b):d;
function cleanText(t){
  if(!t||typeof t!=='object')return null;
  const n=okNum,o={v:+t.v||0,str:String(t.str==null?'':t.str).slice(0,50000),font:String(t.font||'Inter, Arial').replace(/[^\p{L}\p{N} ,'._-]/gu,'').slice(0,200),size:n(t.size,1,8000,72),color:okColor(t.color,'#000000'),bold:!!t.bold,italic:!!t.italic,underline:!!t.underline,strike:!!t.strike,caps:!!t.caps,
    align:['left','center','right','justify'].includes(t.align)?t.align:'left',leading:n(t.leading,0.1,10,1.2),tracking:n(t.tracking,-500,2000,0),scaleX:n(t.scaleX,-4000,4000,100)||100,scaleY:n(t.scaleY,-4000,4000,100)||100,boxW:n(t.boxW,0,40000,0),boxH:n(t.boxH,0,40000,0),baseline:n(t.baseline,-8000,8000,0),
    stroke:n(t.stroke,0,2000,0),strokeColor:okColor(t.strokeColor,'#000000'),bg:okColor(t.bg,null),indent:n(t.indent,0,8000,0),spaceBefore:n(t.spaceBefore,0,8000,0),spaceAfter:n(t.spaceAfter,0,8000,0),hyphenate:!!t.hyphenate,skew:n(t.skew,-85,85,0),x:n(t.x,-1e6,1e6,0),y:n(t.y,-1e6,1e6,0)};
  // letters with a look of their own
  if(Array.isArray(t.runs))o.runs=t.runs.slice(0,2000).filter(r=>r&&typeof r==='object'&&+r.n>0).map(r=>{const q={n:Math.min(50000,Math.floor(+r.n))};if(r.font!=null)q.font=String(r.font).replace(/[^\p{L}\p{N} ,'._-]/gu,'').slice(0,200);if(r.size!=null)q.size=n(r.size,1,8000,72);if(r.color!=null)q.color=okColor(r.color,'#000000');for(const k of ['bold','italic','underline','strike','caps'])if(r[k]!=null)q[k]=!!r[k];if(r.tracking!=null)q.tracking=n(r.tracking,-500,2000,0);if(r.baseline!=null)q.baseline=n(r.baseline,-8000,8000,0);return q});
  if(window.SupTextWarp)Object.assign(o,window.SupTextWarp.clean(t));
  return o;
}
// anything else a tool kept on the layer (comic panel layout, colour tag…): plain data only
function takeExtras(L,x){if(!x||typeof x!=='object'||Array.isArray(x))return;let n=0;for(const k of Object.keys(x)){if(++n>40||k[0]==='_'||LAYER_KEYS.has(k)||UNSAFE_KEYS.has(k)||!/^[\w$]{1,40}$/.test(k))continue;const v=x[k];if(typeof v==='function')continue;try{if(JSON.stringify(v).length<4e6)L[k]=v}catch(e){}}}
function applyProject(data){
  const films=data&&typeof data==='object'?data.films:null;if(films)data=Object.assign({},data,{films:undefined}); // video clips are large: read on their own, not copied first
  try{data=JSON.parse(JSON.stringify(data),safeReviver)}catch(e){toast('Could not open project');return}
  let itemCount=0;
  const W=Math.min(8192,Math.max(8,data.docW|0)),H=Math.min(8192,Math.max(8,data.docH|0));
  S.docW=W;S.docH=H;S.layers=[];S.history=[];S.hIndex=-1;S.transform=null;S.selPath=null;
  selCanvas=mkCanvas(W,H);selCtx=clean(selCanvas);selClear(true);
  S.guides=Array.isArray(data.guides)?data.guides.slice(0,64):[];S.savedSels=[];
  try{window.SupPro&&window.SupPro.importDoc&&window.SupPro.importDoc(data.extra||null)}catch(e){console.warn(e)}
  S.snaps=[];S.histSrc=null;S.quick=null;S.dguide=window.SupGuides?window.SupGuides.clean(data.dguide):null;
  S.docKey=keyOf(data.docKey);S.docName=data.docName||'Untitled';S.canvasLocked=true;S.notes=Array.isArray(data.notes)?data.notes.slice(0,200).filter(x=>x&&typeof x==='object').map(x=>({...x,text:String(x.text||'').slice(0,5000)})):[];
  try{window.SupUI&&(window.SupUI.refreshDocName(),window.SupUI.refreshNotes())}catch(e){}
  if(data.fore)S.fore=okColor(data.fore,S.fore);if(data.back)S.back=okColor(data.back,S.back);
  let pending=0;const idMap={};
  try{window.SupAnim&&window.SupAnim.reset&&window.SupAnim.reset()}catch(e){}
  // images bigger than the editor can hold are skipped instead of crashing the tab
  const loadImg=(src)=>new Promise(res=>{if(!src||typeof src!=='string'){res(null);return}const im=new Image();im.onload=()=>{const w=im.naturalWidth,h=im.naturalHeight;res(w>MAX_SIDE||h>MAX_SIDE||w*h>MAX_AREA?null:im)};im.onerror=()=>res(null);im.src=src});
  const decodeItem=async(ld,i,depth)=>{
    if(!ld||typeof ld!=='object'||++itemCount>MAX_ITEMS||(depth|0)>MAX_DEPTH)return null;
    if(ld.name!=null)ld.name=String(ld.name).slice(0,200);
    if(ld&&(ld.type==='group'&&!ld.png)){
      const G={s3dPasses:!!ld.s3dPasses,id:uid(),name:ld.name||('Folder '+(i+1)),type:'group',children:[],collapsed:!!ld.collapsed,opacity:(ld.opacity==null?1:+ld.opacity),visible:ld.visible!==false,locked:!!ld.locked,clip:!!ld.clip,rot:ld.rot||0,mask:null,maskDensity:(ld.maskDensity==null?100:+ld.maskDensity),maskFeather:ld.maskFeather||0};
      if(ld.aid!=null)idMap[ld.aid]=G.id;if(typeof ld.blend==='string')G.blend=ld.blend;G.maskView=!!ld.maskView;takeExtras(G,ld.ext);
      if(ld.mask){const mi=await loadImg(ld.mask);if(mi){const m=mkCanvas(mi.naturalWidth||W,mi.naturalHeight||H);m.getContext('2d').drawImage(mi,0,0);G.mask=m}}
      const kids=Array.isArray(ld.children)?ld.children:[];for(let k=0;k<kids.length;k++){const c=await decodeItem(kids[k],k,(depth|0)+1);if(c)G.children.push(c)}
      return G;
    }
    // leaf (v1 files have no type field)
    const img=await loadImg(ld.png);
    const c=mkCanvas((img&&img.naturalWidth)||W,(img&&img.naturalHeight)||H);if(img)c.getContext('2d').drawImage(img,0,0);
    const L={id:uid(),name:ld.name||('Layer '+(i+1)),canvas:mkCanvas(c.width,c.height),mask:null,x:ld.x||0,y:ld.y||0,visible:ld.visible!==false,opacity:(ld.opacity==null?1:+ld.opacity),fill:(ld.fill==null?1:+ld.fill),rot:ld.rot||0,blend:ld.blend||'source-over',fx:deepFx(ld.fx),locked:!!ld.locked,clip:!!ld.clip,maskDensity:(ld.maskDensity==null?100:+ld.maskDensity),maskFeather:ld.maskFeather||0};
    L.canvas=c;L.smart=null;if(ld.aid!=null)idMap[ld.aid]=L.id;
    if(ld.smart&&ld.smart.png){const si=await loadImg(ld.smart.png);if(si){const sm=mkCanvas(si.naturalWidth||c.width,si.naturalHeight||c.height);sm.getContext('2d').drawImage(si,0,0);const q=ld.smart,D=q.doc;L.smart={src:sm,id:typeof q.id==='string'?q.id.slice(0,40):uid(),doc:D&&typeof D==='object'&&D.docW&&Array.isArray(D.layers)?D:null};const b=q.box;if(Array.isArray(q.P)&&q.P.length===6&&q.P.every(v=>Number.isFinite(+v))){noteSmart(L,q.P.map(Number));smartPristine(L)}else if(Array.isArray(b)&&b.length===4&&b.every(v=>Number.isFinite(+v))&&b[2]>0&&b[3]>0){setPristine(L,sm,+b[0],+b[1],+b[2],+b[3]);noteSmart(L,[b[2]/sm.width,0,0,b[3]/sm.height,b[0]-(L.x||0),b[1]-(L.y||0)])}}}
    if(ld.mask){const mi=await loadImg(ld.mask);if(mi){const m=mkCanvas(mi.naturalWidth||W,mi.naturalHeight||H);m.getContext('2d').drawImage(mi,0,0);L.mask=m}}
    if(ld.fmask){const mi=await loadImg(ld.fmask);if(mi){const m=mkCanvas(W,H);m.getContext('2d').drawImage(mi,0,0);L.fmask=m}}
    if(ld.sym)L.sym=String(ld.sym);
    L.maskView=!!ld.maskView;takeExtras(L,ld.ext);if(L.film){if(window.SupFilm)window.SupFilm.clean(L);else delete L.film}
    if(ld.textSpec)L.textSpec=cleanText(ld.textSpec);
    if(ld.adj&&window.SupAdjust)L.adj=window.SupAdjust.clean(ld.adj);
    if(ld.fillSpec&&window.SupAdjust){L.fillSpec=window.SupAdjust.cleanFill(ld.fillSpec);if(L.fillSpec){L.x=L.y=L.rot=0;renderFill(L)}}
    if(ld.vector&&Array.isArray(ld.vector.paths))L.vector=ld.vector;
    if(typeof ld.s3d==='string')L.s3d=ld.s3d;
    if(Array.isArray(ld.mods))L.mods=ld.mods.filter(m=>m&&typeof m==='object'&&typeof m.type==='string').slice(0,200);
    if(ld.s3dPass)L.s3dPass=ld.s3dPass;
    if(ld.s3dDepth&&typeof ld.s3dDepth.png==='string'&&Number.isFinite(+ld.s3dDepth.far)&&+ld.s3dDepth.far>0){const di=await loadImg(ld.s3dDepth.png);if(di){const dc=mkCanvas(di.naturalWidth,di.naturalHeight);dc.getContext('2d').drawImage(di,0,0);L.s3dDepth={c:dc,png:ld.s3dDepth.png,far:+ld.s3dDepth.far,lo:+ld.s3dDepth.lo||0,hi:+ld.s3dDepth.hi||+ld.s3dDepth.far}}}
    if(ld.depth&&typeof ld.depth==='object'){const n=(v,d)=>Number.isFinite(+v)?+v:d;L.depth={on:!!ld.depth.on,mode:ld.depth.mode==='floor'?'floor':'flat',z:n(ld.depth.z,5),top:n(ld.depth.top,10),bottom:n(ld.depth.bottom,2),soft:Math.max(0,Math.min(100,n(ld.depth.soft,2)))}}
    if(ld.puppet&&window.SupRig){try{await window.SupRig.loadPuppet(L,ld.puppet)}catch(e){}}
    if(ld.frame&&typeof ld.frame==='object'){const f=ld.frame,n=(v)=>Number.isFinite(+v)?+v:0;L.frame={kind:f.kind==='ellipse'?'ellipse':'rect',x:n(f.x),y:n(f.y),w:Math.max(1,n(f.w)),h:Math.max(1,n(f.h)),fit:f.fit==='fit'?'fit':'fill',empty:!!f.empty}}
    return L;
  };
  if(!data.layers.length){pushHistory('Open project');refreshLayersUI();refreshHistUI();render();return}
  showLoader(true);
  return (async()=>{
    if(films&&window.SupFilm)try{await window.SupFilm.into(films);if(window.SupRefs)window.SupRefs.refresh()}catch(e){console.warn(e)}
    const out=[];
    for(let i=0;i<data.layers.length;i++){try{out.push(await decodeItem(data.layers[i],i))}catch(e){}}
    S.layers=out.filter(Boolean);
    if(!S.layers.length){const bg=mkCanvas(W,H);bg.getContext('2d').fillStyle='#fff';bg.getContext('2d').fillRect(0,0,W,H);S.layers=[{id:uid(),name:'Background',canvas:bg,mask:null,x:0,y:0,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:false}]}
    // the layer that was being worked on, or else the top one
    const lastTop=S.layers[S.layers.length-1],was=data.active!=null&&Object.prototype.hasOwnProperty.call(idMap,data.active)?idMap[data.active]:null;
    S.activeId=was&&findItem(was)?was:lastTop?lastTop.id:null;S.paintingTarget='layer';{const A=getActive();if(A&&A.adj&&A.mask)S.paintingTarget='mask'}
    showLoader(false);fitZoom();
    try{window.SupRig&&window.SupRig.importRig(data.rig,idMap)}catch(e){}
    try{if(window.SupSymbols){await window.SupSymbols.importLib(data.symbols);window.SupSymbols.relink()}}catch(e){}
    if(Array.isArray(data.sels)){const got=[];for(const q of data.sels.slice(0,64)){if(!q||!/^data:image\/png/.test(String(q.png||'')))continue;const im=await loadImg(q.png);if(im){const k=mkCanvas(S.docW,S.docH);k.getContext('2d').drawImage(im,0,0,S.docW,S.docH);got.push({name:String(q.name||'Selection').slice(0,60),c:k})}}S.savedSels=got}
    try{if(data.anim&&window.SupAnim&&window.SupAnim.importState)window.SupAnim.importState(data.anim,idMap)}catch(e){}
    pushHistory('Open project');S.dirty=false;refreshLayersUI();refreshHistUI();render();
    try{window.SupUI&&window.SupUI.syncColorUI&&window.SupUI.syncColorUI()}catch(e){}
  })();
}

// ---------- media (image + video frame) ----------
function loadVideoFile(file){
  if(window.SupFilm){window.SupFilm.ask(file);return} // the whole clip, or one picture of it
  try{
    const url=URL.createObjectURL(file);
    const v=document.createElement('video');
    v.muted=true;v.playsInline=true;v.preload='auto';v.src=url;
    v.onloadeddata=()=>{
      try{v.currentTime=Math.min(0.1,(v.duration||1)/3)}catch(e){grab()}
    };
    v.onseeked=grab;v.onerror=()=>{URL.revokeObjectURL(url);toast('Could not read video')};
    function grab(){
      try{
        const iw=v.videoWidth||1280,ih=v.videoHeight||720;
        if(!iw||!ih){toast('No video frame');return}
        const c=mkCanvas(iw,ih);c.getContext('2d').drawImage(v,0,0,iw,ih);
        // reuse image path
        const fake={naturalWidth:iw,naturalHeight:ih,width:iw,height:ih,_cv:c};
        // draw from canvas directly
        if(isFreshDoc()&&!S.canvasLocked){
          const L=S.layers[0];resizeCanvasTo(L,Math.min(iw,8192),Math.min(Math.round(Math.min(iw,8192)*ih/iw),8192));
          S.docW=L.canvas.width;S.docH=L.canvas.height;selCanvas=mkCanvas(S.docW,S.docH);selCtx=clean(selCanvas);
          L.x=0;L.y=0;L.canvas.getContext('2d').drawImage(c,0,0,S.docW,S.docH);L.name=(file.name||'Video').replace(/\.\w+$/,'');
          setNaturalPristine(L,c,iw,ih);pushHistory('Place video frame');refreshLayersUI();render();
        }else{
          const scale=Math.min(1,S.docW/iw,S.docH/ih);const w=Math.max(1,Math.round(iw*scale)),h=Math.max(1,Math.round(ih*scale));
          const cc=mkCanvas(w,h);cc.getContext('2d').drawImage(c,0,0,w,h);
          const L2=addLayer((file.name||'Video').replace(/\.\w+$/,''),cc);L2.x=Math.round((S.docW-w)/2);L2.y=Math.round((S.docH-h)/2);setNaturalPristine(L2,c,iw,ih);pushHistory('Place video frame');render();refreshLayersUI();
        }
      }catch(e){toast('Video import failed')}
      finally{URL.revokeObjectURL(url)}
    }
  }catch(e){toast('Video import failed')}
}

// ---------- autosave (IndexedDB, full project snapshots) ----------
const AutoSave={
  db:null, timer:null, dirty:false, lastErr:'', lastMoment:0, lastSnap:0, made:Object.create(null),
  open(){return new Promise(res=>{try{
    const r=indexedDB.open('supreme-editor',1);
    r.onupgradeneeded=()=>{try{r.result.createObjectStore('autosaves',{keyPath:'id'})}catch(e){}};
    r.onsuccess=()=>{AutoSave.db=r.result;res(true)};
    r.onerror=()=>res(false);
  }catch(e){res(false)}})},
  touch(){AutoSave.dirty=true;if(AutoSave.timer)return;AutoSave.timer=setTimeout(()=>{AutoSave.timer=null;AutoSave.snap(false)},4000)},
  async snap(manual,quiet){
    const whole=()=>!window.SupKeep||window.SupKeep.whole();if(!whole())return null; // (the graphics crashed and the pictures are empty: the last good save stays)
    if(!AutoSave.db){const ok=await AutoSave.open();if(!ok){if(manual&&!quiet)toast('Autosave unavailable in this browser');return null}}
    // never in the middle of a stroke: wait until the pointer has been still for a moment, and for the save before this one
    if(!manual&&(AutoSave.busy||window.SupTools&&window.SupTools._drawing&&window.SupTools._drawing()||performance.now()-lastUp<1500)){if(!AutoSave.timer)AutoSave.timer=setTimeout(()=>{AutoSave.timer=null;AutoSave.snap(false)},2000);return null}
    try{
      AutoSave.busy=true;AutoSave.dirty=false;
      const th=smallPic(192),when=Date.now(),worked=(S.history||[]).length>1,keeping=window.SupFilm?window.SupFilm.keep():[],{data,pngs}=await collectParts();
      const clips=await keeping;
      const entry={films:clips,id:when,name:data.docName||'Untitled',when:new Date(when).toISOString(),thumb:th.toDataURL('image/jpeg',0.72),docW:data.docW,docH:data.docH,data,pngs};
      const put=(v)=>new Promise((res,rej)=>{const tx=AutoSave.db.transaction('autosaves','readwrite');tx.objectStore('autosaves').put(v);tx.oncomplete=res;tx.onerror=tx.onabort=()=>rej(tx.error)});
      if(!whole())return null;
      try{await put(entry)}catch(e){await joinParts(data,pngs);delete entry.pngs;await put(entry)} // (a browser that can't keep files in its database gets them as text)
      if(data.docKey)AutoSave.made[data.docKey]=when;
      if(window.SupStart&&worked)window.SupStart.note({id:when,key:data.docKey||newKey(),name:entry.name,w:data.docW,h:data.docH,thumb:entry.thumb});
      // prune to newest keepMoments (Preferences > History); the last moment of every project on the start screen stays
      let keep=30;
      try{const p0=window.SupPrefs?window.SupPrefs.getPrefs():null;if(p0&&+p0.keepMoments>0)keep=Math.max(5,Math.min(200,+p0.keepMoments))}catch(e){}
      await AutoSave.prune(keep);if(AutoSave.gone&&!AutoSave.swept&&window.SupFilm){AutoSave.swept=true;AutoSave.filmIds().then(s=>{if(s)window.SupFilm.sweep(s)})}
      AutoSave.lastMoment=Date.now();AutoSave.lastSnap=Date.now();
      if(manual&&!quiet)toast('Snapshot saved');
      try{window.SupUI&&window.SupUI.refreshAutosaveList&&window.SupUI.refreshAutosaveList()}catch(e){}
      return entry.id;
    }catch(e){AutoSave.dirty=true;if(manual&&!quiet)toast('Autosave failed');return null}finally{AutoSave.busy=false}
  },
  // newest first, without the pictures themselves (reading every saved project at once could fill the memory)
  list(){return new Promise(res=>{try{
    if(!AutoSave.db){res([]);return}
    const out=[],tx=AutoSave.db.transaction('autosaves','readonly'),q=tx.objectStore('autosaves').openCursor(null,'prev');
    q.onsuccess=()=>{const c=q.result;if(!c){res(out.sort((a,b)=>b.id-a.id));return}const v=c.value;out.push({id:v.id,name:v.name,when:v.when,thumb:v.thumb,docW:v.docW,docH:v.docH,layers:v.data&&v.data.layers?v.data.layers.length:0});c.continue()};q.onerror=()=>res(out);
  }catch(e){res([])}})},
  ids(){return new Promise(res=>{try{
    if(!AutoSave.db){res([]);return}
    const q=AutoSave.db.transaction('autosaves','readonly').objectStore('autosaves').getAllKeys();q.onsuccess=()=>res((q.result||[]).slice().sort((a,b)=>b-a));q.onerror=()=>res([]);
  }catch(e){res([])}})},
  // keep the newest `keep`, drop the oldest
  async prune(keep){const ids=await AutoSave.ids(),open=window.SupWork?window.SupWork.tabs().map(t=>AutoSave.made[t.key]):[],hold=new Set([...(window.SupStart?window.SupStart.ids():[]),...open]);for(const id of ids.slice(Math.max(1,keep|0)))if(!hold.has(id)){await AutoSave.del(id);AutoSave.gone=true}return ids.length},
  // which video clips the saved moments still need
  filmIds(){return new Promise(res=>{const s=new Set();try{const q=AutoSave.db.transaction('autosaves','readonly').objectStore('autosaves').openCursor();q.onsuccess=()=>{const c=q.result;if(!c){res(s);return}for(const id of c.value.films||[])s.add(id);c.continue()};q.onerror=()=>res(null)}catch(e){res(null)}})},
  get(id){return new Promise(res=>{try{
    const tx=AutoSave.db.transaction('autosaves','readonly');const q=tx.objectStore('autosaves').get(id);
    q.onsuccess=async()=>{const v=q.result||null;if(v&&v.pngs){try{await joinParts(v.data,v.pngs)}catch(e){}delete v.pngs}res(v)};q.onerror=()=>res(null);
  }catch(e){res(null)}})},
  del(id){return new Promise(res=>{try{
    const tx=AutoSave.db.transaction('autosaves','readwrite');tx.objectStore('autosaves').delete(id);tx.oncomplete=()=>res(true);tx.onerror=()=>res(false);
  }catch(e){res(false)}})},
};
// Backup moments: steady time-based snapshots while you draw (Preferences >
// History > "Backup moments per hour", default 10 = one every ~6 min), plus
// crash-recovery snaps shortly after edits and when work sits unsaved.
setInterval(()=>{
  try{
    if(!AutoSave.dirty)return;
    let auto=true,rate=10;
    try{
      const p=window.SupPrefs?window.SupPrefs.getPrefs():null;
      if(p){auto=p.autosave!==false;rate=Math.max(0,Math.min(60,+p.momentsPerHour||0))}
    }catch(e){}
    if(!auto)return;
    const now=Date.now();
    if(rate>0&&now-(AutoSave.lastMoment||0)>=3600000/rate)AutoSave.snap(false);
    else if(now-(AutoSave.lastSnap||0)>5*60*1000)AutoSave.snap(false);
  }catch(e){}
},20000);

// expose
window.SupCore={mergeVisible,stampVisible,ZMAX,drawOverlay,S,clamp,uid,mkCanvas,cloneCanvas,toast:toast,telling,showLoader,hexToRgb,rgbToHex,rgbToHsv,hsvToRgb,
 maskContourPath,uncover,camXf,lookThrough,setCoarse,inkBox,get coarse(){return coarse},clean,picM,onPic,encPNG,smallPic,drawBig,touched,unchanged,baseOf,layersOf,fullOf,saveState,pixelAt,get _view(){return view},dropView(){view=null},shiftFm,fmAlpha,fmPatch,cloneItem,bakeItem,freshLeaf,toPixels,verOf,alphaBounds,selBounds,selBorder,selSmooth,isFreshDoc,isBlankCanvas,cropTo,flipCanvas,docXf,mapPt,setPristine,pristineBox,renderFill,cleanText,okColor,okNum,layerPic,units,drawUnit,maskPatch,hqScale,drawScaled,distSq,beginPreview,endPreview,hold,get previewing(){return previewing},onMatte,extOf,softCopy,snapCanvas,growTo,maskEdge,xfCanvas,invM,mulM,placeM,smartP,noteSmart,smartPristine,makeSmart,setSmart,findItem,getLayer,getActive,addLayer,addFolder,deleteLayer,duplicateLayer,mergeDown,flattenAll,moveLayer,ensureMask,applyMask,invertMask,selFromMask,effectiveMask,drawLayerInto,deepFx,layerStyled,isGroup,eachLeaf,eachItem,parentOf,groupBounds,leafCount,
 getFlatCanvas,getFlatCached,compositeInto,drawList,toggleClip,hasClips,beginStrokeCache,endStrokeCache,render,renderSoon,invalidateFlat,expandLayerToDoc,newDocument,fitZoom,zoomFitSoon,layoutZoom,stageOffset,pasteboard,centerOn,viewCenter,setZoom,zoomBy,resizeImage,canvasSize,rotateCanvas,setAspect,
 selClear,moveSel,selAll,selInvert,selFeather,selGrow,selFromRect,selFromPolygon,selWand,hasSel,selEnsure,selSubject,subjectBounds,chaikin,smoothPolyline,expSmooth,
 get drawN(){return drawN},flatStamp:()=>{getFlatCached();return flatN},canWebP,toClipboard,pushHistory,pushMerged,shiftMask,shiftLayer,flatMask,hintHistory,drawMask,undo,redo,restoreHist,rebakePristine,boxDone,loadImageToLayer,loadFile,exportFlat,downloadProject,openProjectFile,applyProject,collectProject,loadVideoFile,
 AutoSave,get selCanvas(){return selCanvas},get selCtx(){return selCtx},setSelCanvas(c){selCanvas=c;selCtx=clean(c);flatDirty=true}
};
})();
