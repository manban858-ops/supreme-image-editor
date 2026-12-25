/* Supreme quick mask and seamless painting.
   - Quick Mask: the selection becomes a red film that can be painted: white selects, black takes away, soft brushes make soft edges.
   - Seamless Pattern: copies of the page lie all around it, and paint that leaves on one side comes in on the other.
   Exposes window.SupQuick and window.SupWrap. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI,$=(q)=>document.querySelector(q),ico=(n)=>window.ico?window.ico(n):'';
const typing=(t)=>{const g=((t&&t.tagName)||'').toLowerCase();return g==='input'||g==='textarea'||g==='select'||(t&&t.isContentEditable)},busy=()=>window.SupProUI&&window.SupProUI.keysBusy&&window.SupProUI.keysBusy();

/* ================= Quick Mask ================= */
let chip=null,keep=null;
function gray(){const c=C().mkCanvas(S().docW,S().docH),g=c.getContext('2d',{willReadFrequently:true});g.fillStyle='#000';g.fillRect(0,0,c.width,c.height);if(C().hasSel())g.drawImage(C().selCanvas,0,0);return c}
function toSel(cv){const W=cv.width,H=cv.height,im=cv.getContext('2d').getImageData(0,0,W,H),d=im.data;let any=false;for(let i=0;i<d.length;i+=4){const a=d[i];d[i]=d[i+1]=d[i+2]=255;d[i+3]=a;if(a>1)any=true}const c=C().mkCanvas(W,H);c.getContext('2d').putImageData(im,0,0);C().setSelCanvas(c);S().selPath=any?{kind:'mask'}:null}
const on=()=>!!S().quick;
function enter(){if(on())return;const s=S();if(s.xformOpen||s.lassoEdit||s.transform)return;s.quick={cv:gray(),key:s.docKey};C().selClear(true);keep=[s.fore,s.back];s.fore='#ffffff';s.back='#000000';if(!/^(brush|eraser|gradient|fill)$/.test(s.tool))UI().setTool('brush');try{UI().syncColorUI();UI().buildOptions();UI().refreshInspector()}catch(e){}
  chip=document.createElement('div');chip.id='qmChip';chip.innerHTML=`${ico('scan')}<b>Quick Mask</b><button class="iconBtn" data-q="x" title="White selects, black takes away (X)">${ico('arrow-left-right')}<span>White / Black</span></button><button class="iconBtn" data-q="inv" title="Turn it around">${ico('contrast')}</button><button class="btn primary" data-q="ok">Done</button>`;document.getElementById('mainEl').appendChild(chip);place();
  chip.onclick=(e)=>{const b=e.target.closest('[data-q]');if(!b)return;if(b.dataset.q==='ok')leave();else if(b.dataset.q==='inv'){const g=s.quick.cv.getContext('2d');g.save();g.globalCompositeOperation='difference';g.fillStyle='#fff';g.fillRect(0,0,s.docW,s.docH);g.restore();C().pushHistory('Quick mask: inverse');C().render()}else{const t=s.fore;s.fore=s.back;s.back=t;try{UI().syncColorUI();UI().buildOptions()}catch(x){}}};C().render();try{UI().buildMenus()}catch(e){}}
function leave(quiet){if(!on())return;const s=S(),q=s.quick;s.quick=null;if(chip){chip.remove();chip=null}if(q.cv.width===s.docW&&q.cv.height===s.docH&&q.key===s.docKey&&!quiet)toSel(q.cv);if(keep){s.fore=keep[0];s.back=keep[1];keep=null}try{UI().syncColorUI();UI().buildOptions();UI().refreshInspector()}catch(e){}if(!quiet)C().pushHistory('Quick mask');C().render();try{UI().buildMenus()}catch(e){}}
// an undo step made while the film is on stores it as the selection it stands for
function before(){const q=S().quick;if(q&&q.cv.width===S().docW&&q.cv.height===S().docH)toSel(q.cv)}
function after(){if(on())C().selClear(true)}
function sync(){const s=S();if(!on())return;if(s.quick.key!==s.docKey){leave(true);return}s.quick.cv=gray();C().selClear(true)}
let film=null;
function overlay(x){const q=S().quick;if(!q)return;if(q.key!==S().docKey||q.cv.width!==S().docW||q.cv.height!==S().docH){setTimeout(()=>{if(on())q.key!==S().docKey?leave(true):sync()},0);return}const v=C().verOf(q.cv);if(!film||film.v!==v){const k=Math.min(1,900/Math.max(q.cv.width,q.cv.height)),w=Math.max(1,Math.round(q.cv.width*k)),h=Math.max(1,Math.round(q.cv.height*k)),c=film&&film.c.width===w&&film.c.height===h?film.c:C().mkCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.globalCompositeOperation='copy';g.imageSmoothingQuality='medium';g.drawImage(q.cv,0,0,w,h);const im=g.getImageData(0,0,w,h),d=im.data;for(let i=0;i<d.length;i+=4){d[i+3]=(255-d[i])*.5;d[i]=255;d[i+1]=0;d[i+2]=40}g.putImageData(im,0,0);film={v,c}}
  x.imageSmoothingEnabled=true;x.drawImage(film.c,0,0,S().docW,S().docH)}
function place(){if(!chip)return;const v=$('#viewPortEl').getBoundingClientRect(),m=document.getElementById('mainEl').getBoundingClientRect();chip.style.left=v.left-m.left+v.width/2+'px';chip.style.top=v.top-m.top+10+'px'}
addEventListener('resize',place);

/* ================= Seamless Pattern ================= */
let cv=null,last=-1,wrap=false,t0=0;
function copies(P){const W=S().docW,H=S().docH,R=window.SupTools.strokeSize(S().tool)*.76+6,o=[];P.forEach((p,k)=>{const x=((p[0]%W)+W)%W,y=((p[1]%H)+H)%H;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const a=x+i*W,b=y+j*H;if(a>-R&&a<W+R&&b>-R&&b<H+R)o.push([a,b,p[2]!=null?p[2]:k])}});return o}
function setWrap(v){v=!!v;if(v===wrap)return;wrap=v;document.body.classList.toggle('wrapOn',v);if(v){cv=document.createElement('canvas');cv.id='wrapCv';const st=document.getElementById('stageEl');st.insertBefore(cv,st.firstChild);cv.addEventListener('pointerdown',(e)=>{if(e.pointerType==='touch'&&!e.isPrimary)return;window.SupTools._press(e)});cv.addEventListener('contextmenu',(e)=>e.preventDefault());last=-1;const vp=$('#viewPortEl').getBoundingClientRect(),z=Math.min((vp.width-60)/S().docW,(vp.height-60)/S().docH)*.62;C().setZoom(z);C().centerOn(S().docW/2,S().docH/2);tick()}else if(cv){cv.remove();cv=null;C().fitZoom()}try{UI().buildMenus()}catch(e){}}
function tick(){if(!wrap||!cv)return;requestAnimationFrame(tick);const n=C().drawN,now=performance.now();if(n===last&&cv._d===S().docW+'x'+S().docH||now-t0<(window.SupTools._drawing()?70:40))return;last=n;t0=now;cv._d=S().docW+'x'+S().docH;const d=Math.min(2,devicePixelRatio||1),w=Math.max(8,Math.min(620,Math.round(S().docW*S().zoom*d))),h=Math.max(1,Math.round(w*S().docH/S().docW)),p=C().smallPic(w);if(cv.width!==w*3||cv.height!==h*3){cv.width=w*3;cv.height=h*3}const g=cv.getContext('2d');g.globalCompositeOperation='copy';g.fillStyle=g.createPattern(p,'repeat');g.fillRect(0,0,w*3,h*3);t0=performance.now()+Math.min(120,(performance.now()-now)*3)}

const css=document.createElement('style');css.textContent=`#qmChip{position:absolute;z-index:32;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:5px 6px 5px 10px;background:var(--panel,#1b1c20);border:1px solid #ff2a50;color:var(--txt,#eee);font:600 12px/1 var(--ui-font,Inter),sans-serif;box-shadow:0 8px 24px #0009;white-space:nowrap}#qmChip>.ic{width:15px;height:15px;color:#ff5a74}#qmChip .iconBtn{height:28px}#qmChip .iconBtn span{margin-left:6px}#qmChip .btn{height:28px;padding:0 14px}
#wrapCv{position:absolute;left:-100%;top:-100%;width:300%;height:300%;cursor:inherit}.wrapOn #stageEl{box-shadow:none!important}.wrapOn #picEl,.wrapOn #checkerEl{outline:1px dashed #ffffff80;outline-offset:0}`;document.head.appendChild(css);
window.addEventListener('keydown',(e)=>{if(e.code!=='KeyQ'||!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||typing(e.target)||busy()||window.SupTools._drawing())return;e.preventDefault();e.stopImmediatePropagation();on()?leave():enter()},true);
window.addEventListener('keydown',(e)=>{if(e.key==='Escape'&&on()&&!typing(e.target)&&!busy()&&!window.SupTools._drawing()&&!document.querySelector('.winMenu,#flBox')){e.preventDefault();e.stopImmediatePropagation();leave()}});
function boot(){if(!window.SupCore||!UI()||!UI().MENUS||!window.SupOverlayHooks||!window.SupTools){setTimeout(boot,70);return}window.SupOverlayHooks.push(overlay);const M=UI().MENUS,s=M.find(m=>m.label==='Select'),v=M.find(m=>m.label==='View');
  if(s&&!s.items.some(i=>/Quick Mask/.test(i.label||''))){const i=s.items.findIndex(x=>/Select and Mask/i.test(x.label||''));s.items.splice(i<0?s.items.length:i+1,0,{get label(){return on()?'Leave Quick Mask':'Edit in Quick Mask'},key:'Alt+Q',fn:()=>on()?leave():enter()})}
  if(v&&!v.items.some(i=>/Seamless/.test(i.label||''))){const i=v.items.findIndex(x=>x.label==='Drawing Guide');v.items.splice(i<0?1:i+1,0,{get label(){return (wrap?'✓ ':'')+'Seamless Pattern Mode'},fn:()=>setWrap(!wrap)})}try{UI().buildMenus()}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,60));else setTimeout(boot,60);
window.SupQuick={on,enter,leave,before,after,sync};window.SupWrap={on:()=>wrap,copies,set:setWrap};
})();
