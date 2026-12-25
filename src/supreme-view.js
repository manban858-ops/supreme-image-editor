/* Supreme view: turning and mirroring the page on the screen, like paper on a desk, and ways to check a picture with fresh eyes.
   Only the look of the page turns; nothing in the picture changes. Every part of the editor works out "where on the page is the
   pointer" from the page's place on the screen, so while the page is turned, two things are translated here for all of them at once:
   - a pointer event over the page carries the position it would have if the page lay straight (the real one stays in _sx, _sy)
   - the page, and what lies on it, says where it would be if it lay straight
   Exposes window.SupView. Loaded before supreme-core.js. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI,$=(q)=>document.querySelector(q),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ico=(n)=>window.ico?window.ico(n):'';
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const PI=Math.PI,DEG=180/PI,real=Element.prototype.getBoundingClientRect;
let a=0,m=false,par=1,st=null; // angle in radians (clockwise), mirrored left to right, width of a pixel
const stage=()=>st&&st.isConnected?st:(st=document.getElementById('stageEl')),turned=()=>a!==0||m;
function centre(){const r=real.call(stage());return [(r.left+r.right)/2,(r.top+r.bottom)/2]}
// a point on the screen → where it would be if the page lay straight, and back
function straight(x,y){if(!turned())return [x,y];const [cx,cy]=centre(),dx=x-cx,dy=y-cy,c=Math.cos(a),s=Math.sin(a);let u=c*dx+s*dy;const v=c*dy-s*dx;if(m)u=-u;return [cx+u,cy+v]}
function turn(x,y){if(!turned())return [x,y];const [cx,cy]=centre();let u=x-cx;const v=y-cy,c=Math.cos(a),s=Math.sin(a);if(m)u=-u;return [cx+c*u-s*v,cy+s*u+c*v]}
Element.prototype.getBoundingClientRect=function(){
  const r=real.call(this);if(a===0&&!m)return r;const g=stage();if(!g||!g.contains(this))return r;
  const w=(this.offsetWidth||r.width)*par,h=this.offsetHeight||r.height,q=this===g?centre():straight((r.left+r.right)/2,(r.top+r.bottom)/2);return new DOMRect(q[0]-w/2,q[1]-h/2,w,h)};
const held=new Set();let last=null;
function over(e){if(held.has(e.pointerId))return true;const t=e.target,g=stage();return !!(g&&t&&t.nodeType===1&&(g.contains(t)||t.id==='viewPortEl'||t.id==='boardEl'))}
function fix(e){if(e._sx!=null)return;const x=e.clientX,y=e.clientY,q=straight(x,y);last={x:q[0],y:q[1],rx:x,ry:y};
  try{Object.defineProperties(e,{_sx:{value:x},_sy:{value:y},clientX:{value:q[0]},clientY:{value:q[1]},x:{value:q[0]},y:{value:q[1]}});if(e.getCoalescedEvents){const l=e.getCoalescedEvents();l.forEach(fix);Object.defineProperty(e,'getCoalescedEvents',{value:()=>l})}}catch(x){}}
for(const t of ['pointerdown','pointermove','pointerup','pointercancel','pointerover','pointerenter','mousedown','mousemove','mouseup','click','dblclick','auxclick','contextmenu','dragenter','dragover','drop','wheel','gesturestart','gesturechange'])window.addEventListener(t,(e)=>{
  if(t==='pointerup'||t==='pointercancel'){const id=e.pointerId;if(held.has(id))setTimeout(()=>held.delete(id),0)}
  if(!turned())return;const on=over(e);if(t==='pointerdown'&&on)held.add(e.pointerId);if(on)fix(e)},{capture:true,passive:true});
const raw=(e)=>e._sx!=null?[e._sx,e._sy]:[e.clientX,e.clientY];
// menus open where the pointer really is
const rawAt=(x,y)=>last&&turned()&&x===last.x&&y===last.y?[last.rx,last.ry]:[x,y];
// screen ↔ page
function docAt(x,y){const q=straight(x,y),r=stage().getBoundingClientRect();return [(q[0]-r.left)/r.width*S().docW,(q[1]-r.top)/r.height*S().docH]}
function screenAt(x,y){const r=stage().getBoundingClientRect();return turn(r.left+x/S().docW*r.width,r.top+y/S().docH*r.height)}
// a turned page needs more room than a straight one: its corners must be reachable too
function room(w,h){const g=stage();if(!g)return;if(!a){if(g.style.margin)g.style.margin='';return}const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a)),wp=w*par,W=wp*c+h*s,H=wp*s+h*c;g.style.margin=Math.max(0,Math.ceil((H-h)/2))+'px '+Math.max(0,Math.ceil((W-w)/2))+'px'}
const vp=()=>document.getElementById('viewPortEl');
function middle(){const r=vp().getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]}
function set(na,nm){na=((na+PI)%(2*PI)+2*PI)%(2*PI)-PI;if(Math.abs(na)<1e-4||Math.abs(na)>2*PI-1e-4)na=0;nm=!!nm;if(na===a&&nm===m)return;
  const [cx,cy]=middle(),p=docAt(cx,cy);a=na;m=nm;const g=stage();dress();room(g.offsetWidth,g.offsetHeight);
  C().centerOn(p[0],p[1]);document.body.classList.toggle('viewTurned',a!==0);document.body.classList.toggle('viewMirror',m);C().renderSoon?later():0;tell()}
function dress(){const g=stage(),x=par*(m?-1:1);if(!g)return;g.style.transformOrigin='50% 50%';g.style.transform=(a?`rotate(${a}rad)`:'')+(x!==1?` scaleX(${x})`:'')}
function setPar(v){v=+v>0?+v:1;par=v;dress();const g=stage();if(g)room(g.offsetWidth,g.offsetHeight)}
let lt=0;function later(){clearTimeout(lt);lt=setTimeout(()=>{try{C().render(true)}catch(e){}},60)}
const subs=new Set();function tell(){for(const f of subs)try{f()}catch(e){}}
// turns in steps, gliding there
let go=0;function glide(to,nm){cancelAnimationFrame(go);if(nm!=null&&nm!==m)set(a,nm);const still=window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches;let d=to-a;d=((d+PI)%(2*PI)+2*PI)%(2*PI)-PI;const from=a,t0=performance.now(),T=still?1:170;const step=(t)=>{const k=clamp((t-t0)/T,0,1),e=1-Math.pow(1-k,3);set(k>=1?to:from+d*e,m);if(k<1)go=requestAnimationFrame(step)};go=requestAnimationFrame(step)}
const target=()=>Math.round(a*DEG/15)*15/DEG;
const turnBy=(deg)=>glide(target()+deg/DEG),mirror=()=>{cancelAnimationFrame(go);set(m?a:a,!m);say(m?'The view is mirrored. Your picture stays as it is.':'')},reset=()=>glide(0,false);
let said={};function say(t){if(!t||said[t])return;said[t]=1;C().toast(t,2600)}

/* ---------------- turning by hand: the Rotate View tool, or Shift + Space and drag ---------------- */
let comp=null;
function compass(on){if(!on){if(comp){comp.remove();comp=null}return}if(!comp){comp=document.createElement('div');comp.id='vwCompass';comp.innerHTML=`<svg viewBox="-60 -60 120 120" aria-hidden="true"><circle r="54"/><g class="t">${Array.from({length:24},(_,i)=>`<path d="M0 ${i%6?-49:-44}V-54" transform="rotate(${i*15})"/>`).join('')}</g><g class="n"><path d="M0-42 9 0 0 42-9 0Z"/><path class="r" d="M0-42 9 0H-9Z"/></g></svg><b></b>`;document.body.appendChild(comp)}
  const [x,y]=middle();comp.style.left=x+'px';comp.style.top=y+'px';comp.querySelector('.n').setAttribute('transform','rotate('+a*DEG+')');const d=Math.round(a*DEG*10)/10;comp.querySelector('b').textContent=d+'°'}
let hand=null;
function start(x,y){cancelAnimationFrame(go);const [cx,cy]=middle();hand={cx,cy,t:Math.atan2(y-cy,x-cx),a,moved:false};compass(true)}
function drag(x,y,e){const h=hand;if(!h)return;if(Math.hypot(x-h.cx,y-h.cy)<6)return;let n=h.a+Math.atan2(y-h.cy,x-h.cx)-h.t;if(e&&e.shiftKey&&!space)n=Math.round(n*DEG/15)*15/DEG;else{const q=Math.round(n/(PI/2))*(PI/2);if(Math.abs(n-q)<2.4/DEG)n=q}h.moved=true;set(n,m);compass(true)}
function stop(){if(!hand)return;hand=null;compass(false);later()}
let space=false,shiftSpace=null;
const typing=(t)=>{const g=((t&&t.tagName)||'').toLowerCase();return g==='input'||g==='textarea'||g==='select'||(t&&t.isContentEditable)};
window.addEventListener('keydown',(e)=>{if(e.code==='Space'&&e.shiftKey&&!typing(e.target)&&!(window.Sup3D&&window.Sup3D.isOpen&&window.Sup3D.isOpen())&&!(window.SupTools&&window.SupTools._drawing())){space=true;e.preventDefault();e.stopImmediatePropagation()}},true);
window.addEventListener('keyup',(e)=>{if(e.code==='Space'||e.key==='Shift'){space=false}},true);window.addEventListener('blur',()=>{space=false});
window.addEventListener('pointerdown',(e)=>{if(!space||e.button!==0||!over(e))return;e.preventDefault();e.stopImmediatePropagation();const [x,y]=raw(e);start(x,y);shiftSpace=e.pointerId},true);
window.addEventListener('pointermove',(e)=>{if(shiftSpace==null||e.pointerId!==shiftSpace)return;e.stopImmediatePropagation();const [x,y]=raw(e);drag(x,y,e)},true);
for(const t of ['pointerup','pointercancel'])window.addEventListener(t,(e)=>{if(shiftSpace==null||e.pointerId!==shiftSpace)return;shiftSpace=null;e.stopImmediatePropagation();stop()},true);

/* ---------------- fresh eyes: the picture in gray, blurred, or as someone colorblind sees it ---------------- */
const LOOK=[['gray','Gray','contrast','grayscale(1)','Only light and dark: is the picture still easy to read?'],['two','Three Tones','layers-2','url(#vwTones)','Dark, middle and light, nothing between'],['squint','Squint','eye-closed','','Blurred, as if you squint: what stands out first?'],['protan','No Red','eye','url(#vwProtan)','As someone sees it who can’t see red (protanopia)'],['deutan','No Green','eye','url(#vwDeutan)','As someone sees it who can’t see green (deuteranopia)'],['tritan','No Blue','eye','url(#vwTritan)','As someone sees it who can’t see blue (tritanopia)']];
let look=null;
const MATS={vwProtan:'0.152 1.053 -0.205 0 0 0.115 0.786 0.099 0 0 -0.004 -0.048 1.052 0 0',vwDeutan:'0.367 0.861 -0.228 0 0 0.280 0.673 0.047 0 0 -0.012 0.043 0.969 0 0',vwTritan:'1.256 -0.077 -0.179 0 0 -0.078 0.931 0.148 0 0 0.005 0.691 0.304 0 0'};
function defs(){if(document.getElementById('vwDefs'))return;const s=document.createElement('div');s.id='vwDefs';s.setAttribute('aria-hidden','true');s.style.cssText='position:absolute;width:0;height:0;overflow:hidden';
  s.innerHTML=`<svg width="0" height="0">${Object.entries(MATS).map(([id,v])=>`<filter id="${id}" color-interpolation-filters="${/^vwCh/.test(id)?'sRGB':'linearRGB'}"><feColorMatrix values="${v} 0 0 0 1 0"/></filter>`).join('')}<filter id="vwTones" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="discrete" tableValues="0.08 0.5 0.95"/><feFuncG type="discrete" tableValues="0.08 0.5 0.95"/><feFuncB type="discrete" tableValues="0.08 0.5 0.95"/></feComponentTransfer></filter></svg>`;document.body.appendChild(s)}
function setLook(k){look=look===k?null:k;const p=document.getElementById('picEl');if(!p)return;if(look)defs();const L=LOOK.find(x=>x[0]===look);const css=!L?'':look==='squint'?`blur(${Math.round(clamp(Math.min(vp().clientWidth,vp().clientHeight)*.012,4,14))}px)`:L[3];if(css)p.style.setProperty('--vwLook',css);else p.style.removeProperty('--vwLook');chip();tell()}
let chipEl=null;
function chip(){const L=LOOK.find(x=>x[0]===look);if(!L){if(chipEl){chipEl.remove();chipEl=null}return}if(!chipEl){chipEl=document.createElement('button');chipEl.id='vwChip';chipEl.type='button';chipEl.onclick=()=>setLook(look);document.getElementById('mainEl').appendChild(chipEl)}chipEl.innerHTML=`${ico(L[2])}<span>${L[1]}</span>${ico('x')}`;chipEl.title='Only the view. Click to see your colors again';place()}
function place(){if(!chipEl)return;const v=vp().getBoundingClientRect(),q=document.getElementById('mainEl').getBoundingClientRect();chipEl.style.left=v.left-q.left+v.width/2+'px';chipEl.style.top=v.top-q.top+10+'px'}
addEventListener('resize',place);

/* ---------------- Navigator: the whole picture, small, with a frame around what you see ---------------- */
let nv=null,seenKey='',busyNav=0;
function navDraw(){const h=document.getElementById('naviPaneEl');if(!h)return;if(!h.firstChild){h.innerHTML=`<div class="nvPic"><canvas></canvas><svg><path class="sh"/><path class="fr"/></svg></div>
 <div class="nvRow"><button class="iconBtn" data-n="out" title="Zoom out (−)">${ico('zoom-out')}</button><input type="range" data-n="zoom" min="0" max="1000" aria-label="Zoom"><button class="iconBtn" data-n="in" title="Zoom in (+)">${ico('zoom-in')}</button><input type="text" inputmode="decimal" data-n="pct" aria-label="Zoom in percent"></div>
 <div class="nvRow"><button class="iconBtn" data-n="fit" title="Fit on screen (0)">Fit</button><button class="iconBtn" data-n="full" title="Actual pixels (1)">100%</button></div>
 <h4>Turn the view</h4>
 <div class="nvRow"><button class="iconBtn" data-n="left" title="Turn 15° to the left">${ico('rotate-ccw')}</button><input type="range" data-n="turn" min="-180" max="180" step="1" aria-label="Turn the view"><button class="iconBtn" data-n="right" title="Turn 15° to the right">${ico('rotate-cw')}</button><input type="text" inputmode="decimal" data-n="deg" aria-label="Turn in degrees"></div>
 <div class="nvRow"><button class="iconBtn" data-n="mirror" title="Mirror the view to spot mistakes">${ico('flip-horizontal-2')}<span>Mirror</span></button><button class="iconBtn" data-n="reset" title="Back to straight">${ico('undo-2')}<span>Straight</span></button></div>
 <h4>Fresh eyes</h4>
 <div class="nvLook">${LOOK.filter(l=>!/^ch/.test(l[0])).map(l=>`<button class="iconBtn" data-l="${l[0]}" title="${l[4]}">${ico(l[2])}<span>${l[1]}</span></button>`).join('')}</div><p class="nvTip">All of this only changes how you see the picture. Hold Shift and Space, then drag, to turn the page by hand.</p>`;
    nv={h,c:h.querySelector('canvas'),svg:h.querySelector('svg'),q:(k)=>h.querySelector(`[data-n=${k}]`)};wire()}
  seenKey='';navTick()}
const zMin=()=>.02,zMax=()=>C().ZMAX||64,zTo=(v)=>zMin()*Math.pow(zMax()/zMin(),v/1000),zAt=(z)=>1000*Math.log(z/zMin())/Math.log(zMax()/zMin());
function wire(){const {h,q,c}=nv;q('zoom').oninput=(e)=>C().setZoom(zTo(+e.target.value));q('in').onclick=()=>C().zoomBy(1.25);q('out').onclick=()=>C().zoomBy(.8);q('fit').onclick=()=>C().fitZoom();q('full').onclick=()=>C().setZoom(1);
  const num=(e)=>parseFloat(String(e.target.value).replace(',','.').replace(/[^\d.\-]/g,''));q('pct').onchange=(e)=>{const v=num(e);if(v>0)C().setZoom(clamp(v/100,zMin(),zMax()));seenKey=''};q('deg').onchange=(e)=>{const v=num(e);if(isFinite(v))glide(v/DEG);seenKey=''};
  q('turn').oninput=(e)=>{cancelAnimationFrame(go);let v=+e.target.value;if(Math.abs(v)<4)v=0;set(v/DEG,m)};q('turn').ondblclick=reset;q('left').onclick=()=>turnBy(-15);q('right').onclick=()=>turnBy(15);q('mirror').onclick=mirror;q('reset').onclick=reset;
  h.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>setLook(b.dataset.l));
  const pic=h.querySelector('.nvPic'),to=(e)=>{const r=c.getBoundingClientRect();C().centerOn((e.clientX-r.left)/r.width*S().docW,(e.clientY-r.top)/r.height*S().docH)};
  pic.onpointerdown=(e)=>{if(e.button)return;e.preventDefault();pic.setPointerCapture(e.pointerId);to(e);pic.onpointermove=to;pic.onpointerup=pic.onpointercancel=()=>{pic.onpointermove=null}};
  pic.addEventListener('wheel',(e)=>{e.preventDefault();C().setZoom(clamp(S().zoom*Math.exp(-clamp(e.deltaY,-120,120)*.002),zMin(),zMax()))},{passive:false})}
let drawn=-1;
function navTick(){if(!nv||!nv.h.offsetParent||document.hidden||!S()||!S().docW)return;const s=S(),v=vp(),k=[s.docW,s.docH,s.zoom,v.scrollLeft,v.scrollTop,v.clientWidth,v.clientHeight,a,m,look,nv.h.clientWidth].join();
  if(C().drawN!==drawn&&!(window.SupTools&&window.SupTools._drawing())&&performance.now()>busyNav){drawn=C().drawN;const t=performance.now(),W=Math.max(40,nv.h.querySelector('.nvPic').clientWidth-2),H=Math.min(260,Math.round(W*s.docH/s.docW)),w=Math.round(H*s.docW/s.docH),d=Math.min(2,devicePixelRatio||1);const c=nv.c;c.width=Math.max(1,w*d);c.height=Math.max(1,H*d);c.style.width=w+'px';c.style.height=H+'px';const g=c.getContext('2d');g.imageSmoothingQuality='high';try{g.drawImage(C().getFlatCached(),0,0,c.width,c.height)}catch(e){}busyNav=performance.now()+Math.max(120,(performance.now()-t)*8);seenKey=''}
  if(k===seenKey)return;seenKey=k;const c=nv.c,w=c.clientWidth,h=c.clientHeight,r=v.getBoundingClientRect(),P=[[r.left,r.top],[r.right,r.top],[r.right,r.bottom],[r.left,r.bottom]].map(p=>docAt(p[0],p[1])).map(p=>[p[0]/s.docW*w,p[1]/s.docH*h]),d='M'+P.map(p=>p.map(n=>n.toFixed(1)).join(' ')).join('L')+'Z';
  nv.svg.setAttribute('viewBox',`0 0 ${w} ${h}`);nv.svg.style.width=w+'px';nv.svg.style.height=h+'px';nv.svg.querySelector('.fr').setAttribute('d',d);nv.svg.querySelector('.sh').setAttribute('d',`M0 0H${w}V${h}H0Z`+d);
  const put=(q,x)=>{if(document.activeElement!==q)q.value=x};put(nv.q('zoom'),zAt(s.zoom));put(nv.q('pct'),(s.zoom*100<10?Math.round(s.zoom*1000)/10:Math.round(s.zoom*100))+'%');put(nv.q('turn'),Math.round(a*DEG));put(nv.q('deg'),Math.round(a*DEG)+'°');nv.q('mirror').classList.toggle('on',m);nv.h.querySelectorAll('[data-l]').forEach(b=>b.classList.toggle('on',b.dataset.l===look))}
setInterval(navTick,90);subs.add(()=>{seenKey='';if(nv&&nv.h.offsetParent)requestAnimationFrame(navTick)});

/* ---------------- menu, tool, styles ---------------- */
const css=document.createElement('style');css.textContent=`
#picEl>canvas{filter:var(--vwLook,none)}body.viewTurned .rulerCv,body.viewTurned .rulerCorner{visibility:hidden}
#vwCompass{position:fixed;z-index:60;width:120px;height:120px;margin:-60px 0 0 -60px;pointer-events:none}#vwCompass svg{width:100%;height:100%;overflow:visible}#vwCompass circle{fill:#0009;stroke:#fff6;stroke-width:1}#vwCompass .t path{stroke:#fff9;stroke-width:1.5}#vwCompass .n path{fill:#e9e9ee}#vwCompass .n .r{fill:var(--acc,#3d7bff)}#vwCompass b{position:absolute;left:50%;top:100%;transform:translate(-50%,8px);background:#000c;color:#fff;padding:3px 8px;font:600 12px/1.3 var(--ui-font,Inter),sans-serif;font-variant-numeric:tabular-nums}
#vwChip{position:absolute;z-index:30;transform:translateX(-50%);display:flex;align-items:center;gap:7px;height:28px;padding:0 9px;background:var(--panel,#1b1c20);border:1px solid var(--acc,#3d7bff);color:var(--txt,#eee);font:600 12px/1 var(--ui-font,Inter),sans-serif;cursor:pointer;box-shadow:0 6px 18px #0008}#vwChip .ic{width:14px;height:14px}
#naviPaneEl .nvPic{position:relative;display:grid;place-items:center;background:var(--well,#111114);border:1px solid var(--line,#34343c);cursor:crosshair;touch-action:none;margin-bottom:8px;min-height:60px;overflow:hidden}#naviPaneEl .nvPic canvas{display:block;background:repeating-conic-gradient(#8a8a92 0 25%,#b6b6be 0 50%) 0 0/12px 12px;grid-area:1/1}#naviPaneEl .nvPic svg{grid-area:1/1;pointer-events:none;overflow:hidden}#naviPaneEl .nvPic .sh{fill:#0008;fill-rule:evenodd}#naviPaneEl .nvPic .fr{fill:none;stroke:#ff4d5e;stroke-width:1.5}
#naviPaneEl .nvRow{display:flex;gap:6px;align-items:center;margin:6px 0}#naviPaneEl .nvRow input[type=range]{flex:1;min-width:0;accent-color:var(--acc)}#naviPaneEl .nvRow input[type=text]{width:54px;height:26px;text-align:right;background:var(--well,#111114);border:1px solid var(--line,#34343c);color:var(--txt,#eee);padding:0 6px;font:inherit;font-variant-numeric:tabular-nums}#naviPaneEl .nvRow .iconBtn{flex:none}#naviPaneEl .nvRow .iconBtn span{margin-left:5px}#naviPaneEl h4{margin:14px 0 4px;font:600 12px/1.3 var(--ui-font,Inter),sans-serif;color:var(--dim)}
#naviPaneEl .nvLook{display:grid;grid-template-columns:1fr 1fr;gap:6px}#naviPaneEl .nvLook .iconBtn{justify-content:flex-start;gap:7px;text-align:left;min-width:0}#naviPaneEl .nvLook span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#naviPaneEl .iconBtn.on{border-color:var(--acc,#3d7bff);box-shadow:inset 0 0 0 1px var(--acc,#3d7bff)}#naviPaneEl .nvTip{color:var(--dim);font-size:11.5px;line-height:1.45;margin:12px 0 4px}`;document.head.appendChild(css);
function menuItems(){return [{label:'Turn the View',sub:[{label:'Turn Left 15°',fn:()=>turnBy(-15)},{label:'Turn Right 15°',fn:()=>turnBy(15)},{label:'Upside Down',fn:()=>glide(a+PI)},{get label(){return (m?'✓ ':'')+'Mirror the View'},key:'Alt+M',fn:mirror},{label:'—'},{label:'Back to Straight',key:'Shift+0',fn:reset}]},{label:'Fresh Eyes',sub:LOOK.filter(l=>!/^ch/.test(l[0])).map(l=>({get label(){return (look===l[0]?'✓ ':'')+l[1]},fn:()=>setLook(l[0])}))}]}
function boot(){if(!window.SupCore||!UI()||!UI().MENUS||!window.SupProUI||!window.SupProUI.addPane||!window.SupToolExt||!document.querySelector('#sideTabsEl [data-pane=filesPaneEl]')){setTimeout(boot,70);return}
  const T=UI().TOOLS;if(!T.some(t=>t.id==='rotview')){const i=T.findIndex(t=>t.id==='hand');T.splice(i+1,0,{id:'rotview',icon:'rotate-3d',mi:'',name:'Rotate View',key:''})}
  window.SupToolExt.rotview={down(p,e){const [x,y]=raw(e);start(x,y)},move(p,e){const [x,y]=raw(e);drag(x,y,e)},up(){if(hand&&!hand.moved)reset();stop()},cancel(){stop()}};
  (window.SupOptExt=window.SupOptExt||[]).push({tools:['rotview'],html:(t)=>t!=='rotview'?'':`<span style="color:var(--x999999,#999)">Drag around the middle to turn the page · Shift: steps of 15° · click: straight again</span><button class="iconBtn" id="vwMir">${ico('flip-horizontal-2')}<span>Mirror</span></button><button class="iconBtn" id="vwRst">${ico('undo-2')}<span>Straight</span></button>`,wire:(el)=>{const a=el.querySelector('#vwMir'),b=el.querySelector('#vwRst');if(a)a.onclick=mirror;if(b)b.onclick=reset}});
  window.SupProUI.addPane('naviPaneEl','Navigator','compass',navDraw);
  const V=UI().MENUS.find(x=>x.label==='View');if(V&&!V.items.some(i=>i.label==='Turn the View')){const i=V.items.findIndex(x=>x.label==='Actual pixels (100%)');V.items.splice(i<0?0:i+1,0,...menuItems())}try{UI().buildMenus()}catch(e){}}
window.addEventListener('keydown',(e)=>{if(e.ctrlKey||e.metaKey||e.altKey===e.shiftKey||typing(e.target)||window.SupProUI&&window.SupProUI.keysBusy&&window.SupProUI.keysBusy())return;if(e.altKey&&e.code==='KeyM'){e.preventDefault();e.stopImmediatePropagation();mirror()}else if(e.shiftKey&&e.code==='Digit0'){e.preventDefault();e.stopImmediatePropagation();reset()}},true);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,60));else setTimeout(boot,60);
window.SupView={LOOK,MATS,setPar,get angle(){return a},get mirrored(){return m},get look(){return look},turned,straight,turn,raw,rawAt,docAt,screenAt,room,set,glide,turnBy,mirror,reset,setLook,on:(f)=>subs.add(f),navDraw,_start:start,_drag:drag,_stop:stop};
})();
