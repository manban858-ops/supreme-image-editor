/* Supreme UI: menus, toolbar, panels, modals, io, shortcuts */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup, FX=()=>window.SupFX;
const $=(s)=>document.querySelector(s);
const T=(s)=>{try{return window.SupI18n?window.SupI18n.T(s):s}catch(e){return s}};
// escape text that goes into innerHTML (menu labels can be user-made, e.g. workspace names)
const escT=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const TOOLS=[
 {id:'move',icon:'move',mi:'open_with',name:'Move',key:'V'},
 {id:'rectsel',icon:'square-dashed',mi:'crop_free',name:'Rect select',key:'M'},
 {id:'lasso',icon:'lasso',mi:'gesture',name:'Lasso',key:'L'},
 {id:'wand',icon:'wand-sparkles',mi:'auto_fix_high',name:'Magic wand',key:'W'},
 {id:'crop',icon:'crop',mi:'crop',name:'Crop',key:'C'},
 {id:'plane',icon:'persp-plane',mi:'',name:'Perspective Planes',key:''},
 {id:'pcrop',icon:'persp-crop',mi:'',name:'Perspective Crop',key:'C'},
 {id:'pshape',icon:'persp-shape',mi:'',name:'Perspective Shapes',key:''},
 {id:'brush',icon:'brush',mi:'brush',name:'Brush',key:'B'},
 {id:'eraser',icon:'eraser',mi:'ink_eraser',name:'Eraser',key:'E'},
 {id:'bgerase',icon:'image-minus',mi:'layers_clear',name:'BG eraser',key:'K'},
 {id:'fill',icon:'paint-bucket',mi:'format_color_fill',name:'Paint bucket',key:'G'},
 {id:'gradient',icon:'blend',mi:'gradient',name:'Gradient',key:'G'},
 {id:'text',icon:'type',mi:'text_fields',name:'Text',key:'T'},
 {id:'shape',icon:'shapes',mi:'category',name:'Shape',key:'U'},
 {id:'pen',icon:'pen-tool',mi:'',name:'Pen (vector)',key:'P'},
  {id:'outline',icon:'circle-dashed',mi:'panorama_fish_eye',name:'Outline',key:''},
  {id:'bone',icon:'bone',mi:'',name:'Bone rig',key:'Q'},
  {id:'puppet',icon:'pin',mi:'',name:'Puppet warp',key:'A'},
  {id:'eyedropper',icon:'pipette',mi:'colorize',name:'Eyedropper',key:'I'},
 {id:'clone',icon:'stamp',mi:'content_copy',name:'Clone stamp',key:'S'},
 {id:'heal',icon:'bandage',mi:'healing',name:'Spot healing',key:'J'},
 {id:'healbrush',icon:'heal-brush',mi:'',name:'Healing brush',key:'J'},
 {id:'patch',icon:'patch',mi:'',name:'Patch',key:'J'},
 {id:'blur',icon:'droplet',mi:'blur_on',name:'Blur',key:'R'},
 {id:'sharpen',icon:'triangle',mi:'',name:'Sharpen',key:'R'},
 {id:'smudge',icon:'pointer',mi:'fingerprint',name:'Smudge',key:'N'},
 {id:'dodge',icon:'lollipop',mi:'',name:'Dodge (lighten)',key:'O'},
 {id:'burn',icon:'hand-grab',mi:'',name:'Burn (darken)',key:'O'},
 {id:'sponge',icon:'droplets',mi:'',name:'Sponge (color)',key:'O'},
 {id:'hand',icon:'hand',mi:'pan_tool',name:'Hand',key:'H'},
 {id:'zoom',icon:'zoom-in',mi:'zoom_in',name:'Zoom',key:'Z'},
 {id:'rotate',icon:'rotate-cw',mi:'rotate_right',name:'Rotate',key:'Y'},
 {id:'transform',icon:'maximize-2',mi:'open_in_full',name:'Free transform',key:'F'},
];

// ---------- modal ----------
/* dialogs that change the picture live show it right inside the box, zoomed to the selection,
   with "hold to see before" — the dimmed canvas behind the dialog is hard to judge */
const PV_TITLES=/^(Blend If|Duotone gradient map|Levels|Curves|Solid Color Fill|Gradient Fill|Mask properties|Layer Style|Gradient map|Selective color)/i;
let pvNext=false,pvRun=null;
function selBoxQuick(){try{if(!C().hasSel())return null;const sc=C().selCanvas,w=sc.width,h=sc.height,d=sc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2)if(d[(y*w+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}return x1<0?null:{x0,y0,x1,y1}}catch(e){return null}}
/* The picture on the left, the settings on the right. The wheel zooms into the picture, dragging moves it, the first button shows it as it was. */
function attachPreview(box){
  if(box.querySelector('.mPv'))return;
  const kids=[...box.children],h2=kids[0]&&kids[0].tagName==='H2'?kids[0]:null,row=[...kids].reverse().find(k=>k.classList&&k.classList.contains('btnRow'));
  const grid=document.createElement('div');grid.className='mPvGrid wnGrow';const side=document.createElement('div');side.className='mPv';
  const ctl=document.createElement('div');ctl.className='mPvCtl';for(const k of kids)if(k!==h2&&k!==row)ctl.appendChild(k);
  grid.appendChild(side);grid.appendChild(ctl);if(row)box.insertBefore(grid,row);else box.appendChild(grid);box.classList.add('pvWide');
  // a selection limits filters, so the picture shows that part; a layer style and a mask are about the whole layer
  const W=S().docW,H=S().docH,sb=h2&&/^(Layer Style|Blend If|Mask properties)/.test(h2.dataset.en||h2.textContent.trim())?null:selBoxQuick(),pad=sb?Math.max(16,Math.round(Math.max(sb.x1-sb.x0,sb.y1-sb.y0)*0.08)):0;
  const all=sb?{x:Math.max(0,sb.x0-pad),y:Math.max(0,sb.y0-pad),w:Math.min(W,sb.x1+pad)-Math.max(0,sb.x0-pad),h:Math.min(H,sb.y1+pad)-Math.max(0,sb.y0-pad)}:{x:0,y:0,w:W,h:H};let v=Object.assign({},all);
  const narrow=innerWidth<=760,mw=narrow?Math.max(160,innerWidth*.94-28):Math.min(506,innerWidth*.94-354),mh=Math.min(400,innerHeight*(narrow?.3:.5)),k0=Math.min(mw/v.w,mh/v.h,8);
  const cv=document.createElement('canvas');cv.width=Math.max(60,Math.round(v.w*k0));cv.height=Math.max(60,Math.round(v.h*k0));cv.setAttribute('aria-label','Preview');
  const st=document.createElement('div');st.className='mPvS';st.appendChild(cv);const bar=document.createElement('div');bar.className='mPvU';bar.dataset.x='1';
  bar.innerHTML=`<button type="button" class="mPvB" title="Press and hold to compare with how it was">${ico('eye')}<em style="font-style:normal">Hold to see before</em></button><span></span><button type="button" data-z="out" title="Zoom out" aria-label="Zoom out">${ico('zoom-out')}</button><button type="button" data-z="in" title="Zoom in (mouse wheel)" aria-label="Zoom in">${ico('zoom-in')}</button><button type="button" data-z="fit" title="Show all of it">Fit</button>`;
  side.appendChild(st);side.appendChild(bar);const b=bar.querySelector('.mPvB'),lab=bar.querySelector('span');
  const g=cv.getContext('2d'),full=W*H<=24e6?C().cloneCanvas(C().getFlatCached()):null; // the picture as it was, for looking at details
  const shot=(dst,f)=>{const x=dst.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,dst.width,dst.height);
    // transparent areas show the usual checkerboard
    x.save();x.fillStyle='#e6e6e9';const t=8;for(let yy=0;yy<dst.height;yy+=t)for(let xx=(yy/t)%2?t:0;xx<dst.width;xx+=t*2)x.fillRect(xx,yy,t,t);x.restore();
    x.imageSmoothingEnabled=dst.width/v.w<2;x.imageSmoothingQuality='high';x.drawImage(f,v.x,v.y,v.w,v.h,0,0,dst.width,dst.height)};
  const before=document.createElement('canvas');before.width=cv.width;before.height=cv.height;if(!full)shot(before,C().getFlatCached());
  let holding=false,seen='';const zoomed=()=>v.w<all.w-.5,look=()=>{seen='';lab.textContent=Math.round(cv.width/v.w*100)+' %';cv.style.cursor=zoomed()?'grab':full?'zoom-in':'';for(const q of bar.querySelectorAll('[data-z]'))q.disabled=!full||(q.dataset.z==='in'?v.w<=12:!zoomed())};
  const zoom=(f,px,py)=>{if(!full)return;const w=Math.min(all.w,Math.max(8,v.w/f)),r=w/v.w,fx=px==null?.5:px,fy=py==null?.5:py;v={x:v.x+(v.w-w)*fx,y:v.y+v.h*(1-r)*fy,w,h:v.h*r};keep()};
  const keep=()=>{v.x=Math.max(all.x,Math.min(all.x+all.w-v.w,v.x));v.y=Math.max(all.y,Math.min(all.y+all.h-v.h,v.y));look()};
  bar.addEventListener('click',(e)=>{const q=e.target.closest('[data-z]');if(!q)return;if(q.dataset.z==='fit'){v=Object.assign({},all);look()}else zoom(q.dataset.z==='in'?1.6:1/1.6)});
  cv.addEventListener('wheel',(e)=>{if(!full)return;e.preventDefault();const r=cv.getBoundingClientRect();zoom(Math.exp(-Math.max(-120,Math.min(120,e.deltaY))*.0035),(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height)},{passive:false});
  cv.addEventListener('pointerdown',(e)=>{if(e.button||!zoomed())return;e.preventDefault();cv.setPointerCapture(e.pointerId);cv.style.cursor='grabbing';let x=e.clientX,y=e.clientY;const k=()=>v.w/cv.getBoundingClientRect().width,mv=(q)=>{v.x-=(q.clientX-x)*k();v.y-=(q.clientY-y)*k();x=q.clientX;y=q.clientY;keep();cv.style.cursor='grabbing'},up=()=>{cv.removeEventListener('pointermove',mv);look()};cv.addEventListener('pointermove',mv);cv.addEventListener('pointerup',up,{once:true});cv.addEventListener('pointercancel',up,{once:true})});
  const hold=(on)=>{if(holding===on)return;holding=on;seen='';b.classList.toggle('on',on);b.querySelector('em').textContent=on?'Before':'Hold to see before'};
  b.addEventListener('pointerdown',e=>{e.preventDefault();hold(true)});for(const ev of ['pointerup','pointerleave','pointercancel'])b.addEventListener(ev,()=>hold(false));
  b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();hold(true)}});b.addEventListener('keyup',()=>hold(false));
  // follow every change while this dialog is open; it is only drawn again when the picture or the view changed
  const me={};pvRun=me;look();
  const tick=()=>{if(pvRun!==me||!document.body.contains(cv))return;let f=null;try{f=C().getFlatCached()}catch(e){}
    const sig=holding+'|'+C().flatStamp()+'|'+v.x+','+v.y+','+v.w;if(f&&sig!==seen){seen=sig;if(holding&&!full){g.clearRect(0,0,cv.width,cv.height);g.drawImage(before,0,0)}else shot(cv,holding?full:f)}
    setTimeout(()=>requestAnimationFrame(tick),90)};
  tick();
}
// what Esc, the backdrop or another dialog opening does to the current one (null = just close)
let modalDismiss=null,backDown=false;
function dismissModal(){const f=modalDismiss;modalDismiss=null;if(f){f();return}const c=$('#modalBoxEl').querySelector('#mCancel')||[...$('#modalBoxEl').querySelectorAll('.btnRow .btn:not(.primary)')].find(b=>{const t=b.textContent.trim();return t==='Cancel'||t===T('Cancel')});if(c&&!c.disabled&&typeof c.onclick==='function')c.onclick();if($('#modalBackEl').classList.contains('show')&&!($('#modalBoxEl').dataset.busy))closeModal()}
function openModal(html){
  try{window.SupStart&&window.SupStart.hide()}catch(e){}
  const back=$('#modalBackEl'),box=$('#modalBoxEl');
  if(modalDismiss){const f=modalDismiss;modalDismiss=null;try{f()}catch(e){console.warn(e)}}delete box.dataset.busy;
  if(box.life)box.life.abort();box.life=new AbortController(); // listeners a dialog puts on the box end with it: {signal:box.life.signal}
  box.className='';pvRun=null; // each dialog starts plain: size classes from the last one must not leak
  box.innerHTML=html;back.classList.add('show');
  // a press that began inside the dialog (dragging a slider, selecting text) never closes it
  back.onpointerdown=(e)=>{backDown=e.target===back};
  back.onclick=(e)=>{if(e.target===back&&backDown)dismissModal();backDown=false};
  // auto-localize chrome: buttons + titles whose whole text is a known key
  try{
    box.querySelectorAll('button').forEach(b=>{if(!b.children.length){const t=b.textContent.trim();if(t){const tr=T(t);if(tr!==t)b.textContent=tr}}});
    box.querySelectorAll('h2').forEach(h=>{if(!h.children.length){const t=h.textContent.trim();if(t){const tr=T(t);if(tr!==t){h.dataset.en=t;h.textContent=tr}}}});
  }catch(e){}
  try{const h=box.querySelector('h2');if(pvNext||(h&&PV_TITLES.test(h.dataset.en||h.textContent.trim())))attachPreview(box)}catch(e){console.warn(e)}pvNext=false;
  try{window.SupWin.dress(box)}catch(e){console.warn(e)}
  // the first box is ready for typing (not on touch screens, where that would bring up the keyboard)
  // a window without one is ready for Enter: the main button has it, or Cancel where something is gone for good
  const h1=box.firstElementChild;setTimeout(()=>{const main=box.querySelector('.btnRow .btn.primary');if(!h1||!h1.isConnected||box.contains(document.activeElement)||!main)return;const f=matchMedia('(pointer:coarse)').matches?null:[...box.querySelectorAll('input[type=number],input[type=text],input:not([type])')].find(q=>q.offsetParent&&!q.disabled&&!q.readOnly&&!q.closest('[inert]'));
    const area=f?null:[...box.querySelectorAll('textarea')].find(q=>q.offsetParent&&!q.disabled&&!q.readOnly);if(area){if(!matchMedia('(pointer:coarse)').matches){area.focus({preventScroll:true});try{area.setSelectionRange(0,0)}catch(_){}}return}
    if(f){f.focus({preventScroll:true});try{f.select()}catch(_){}}else{const b=box.querySelector('.wnTip.bad')&&box.querySelector('.btnRow .btn:not(.primary)')||main;if(!b.disabled)b.focus({preventScroll:true})}},0);
  return box;
}
function closeModal(){if(modalDismiss){const f=modalDismiss;modalDismiss=null;f();return} // closed by something else: the same as Cancel, so a preview never stays behind
  $('#modalBackEl').classList.remove('show');try{const b=$('#modalBoxEl');b.classList.remove('wide');if(b.life)b.life.abort()}catch(e){}}
window.supCloseModal=closeModal;

// ---------- delete warnings ----------
// Lightweight confirm system for destructive actions. Each kind warns once per
// action until the user ticks "don't warn me again" (stored in localStorage);
// Edit > Delete warnings re-enables or tunes them. Everything except
// history-clear is undoable, so the dialog is a safety net, not a lock.
const WARN_KINDS=[['layer','Delete layer'],['content','Delete / cut pixels'],['merge','Merge down'],['flatten','Flatten image'],['mask','Apply / delete mask'],['history','Clear history']];
let warnPrefs={};try{warnPrefs=JSON.parse(localStorage.getItem('supWarn')||'{}')||{}}catch(e){warnPrefs={}}
// deleting and cutting pixels only asks when that was switched on (Edit › Delete warnings): Ctrl+Z brings them back
function warnOn(kind){return kind==='content'?warnPrefs[kind]===true:warnPrefs[kind]!==false}
function setWarn(kind,on){warnPrefs[kind]=on!==false;try{localStorage.setItem('supWarn',JSON.stringify(warnPrefs))}catch(e){}}
function confirmDestructive(kind,title,msg,okLabel){
  if(!warnOn(kind))return Promise.resolve(true);
  return new Promise(res=>{
    const back=/ Undo with Ctrl\+Z\.$/.test(msg),gone=/ This cannot be undone\.$/.test(msg); // what can be taken back is said in a line of its own
    const box=openModal(`<h2 data-size="S"${/^(delete|clear)/i.test(title)?' data-kind="Bad"':''}>${title}</h2><p class="wnBig">${msg.replace(/ (Undo with Ctrl\+Z|This cannot be undone)\.$/,'')}</p>
    ${back?'<p class="wnTip">'+ico('undo-2')+'<span><kbd>Ctrl+Z</kbd> brings it back.</span></p>':gone?'<p class="wnTip bad">'+ico('triangle-alert')+'<span>This cannot be undone.</span></p>':''}
    <div class="frow"><label class="wnDim"><input type="checkbox" id="wAgain"> Don't warn me about this again</label></div>
    <div class="btnRow"><button class="btn" id="wCancel">Cancel</button><button class="btn primary" id="wOk">${okLabel||'Delete'}</button></div>`);
    box.querySelector('#wCancel').onclick=()=>{closeModal();res(false)};
    box.querySelector('#wOk').onclick=()=>{try{if(box.querySelector('#wAgain').checked)setWarn(kind,false)}catch(e){}closeModal();res(true)};
  });
}
function openPreferences(section){
  const P=window.SupPrefs;if(!P)return;
  P.curSec=section||P.curSec||'General';
  let p=P.getPrefs();
  const PI={General:'sliders-horizontal',Interface:'monitor',Tools:'brush',History:'history','File Handling':'hard-drive',Export:'file-down',Performance:'circle-gauge',Canvas:'image'};
  const box=openModal(`<h2 data-ic="settings">${T('Preferences…').replace(/…$/,'')}</h2>
  <div class="wnNav wnGrow"><nav id="pfNav" aria-label="Sections"></nav><div id="pfBody"></div></div>
  <div class="btnRow"><button class="btn" id="pfResetSec">Reset Section</button><span style="flex:1"></span><button class="btn" id="pfCancel">${T('Cancel')}</button><button class="btn primary" id="pfOk">${T('OK')}</button></div>`);
  const draw=()=>{
    box.querySelector('#pfNav').innerHTML=P.SECTIONS.map(s=>`<button type="button" data-sec="${s}" class="${s===P.curSec?'on':''}"${s===P.curSec?' aria-current="true"':''}>${ico(PI[s]||'settings')}<span>${T(s)}</span></button>`).join('');
    box.querySelectorAll('#pfNav [data-sec]').forEach(b=>b.onclick=()=>{p=P.readSection(P.curSec,p);P.curSec=b.dataset.sec;draw();const n=box.querySelector('#pfNav .on');if(n)n.focus()});
    box.querySelector('#pfBody').innerHTML=P.sectionBody(P.curSec,p);const cu=box.querySelector('#pfCust');if(cu)cu.onclick=()=>{closeModal();window.SupCustom.open()};
    const cc=box.querySelector('#pfCanvas'),cr=box.querySelector('#pfCanvasC');if(cc&&cr){const s=()=>{cr.closest('.pfR').hidden=cc.value!=='custom'};cc.onchange=s;s()}
    const zr=box.querySelector('#pfZoom'),zv=box.querySelector('#pfZoomV');
    if(zr)zr.oninput=()=>{if(zv)zv.textContent=(+zr.value).toFixed(2)+'×'};
    const wr=box.querySelector('#pfWarnReset');
    if(wr)wr.onclick=()=>{warnPrefs={};try{localStorage.setItem('supWarn','{}')}catch(e){}C().toast('All warnings re-enabled')};
  };
  draw();
  box.querySelector('#pfResetSec').onclick=()=>{
    const fresh={}; // defaults for this section only: drop its keys, re-read defaults
    const d={General:['lang','uiScale','tooltips'],Interface:['canvasColor','canvasCustom','zoomSpeed'],Tools:['brushSize','brushSmooth','brushSmoothOn','lassoSmooth','lassoSmoothOn','feather'],History:['maxHist'],Performance:['memCapMB'],'File Handling':[],Export:['exportFormat','exportQuality','exportScale'],Canvas:['newW','newH','newBg']}[P.curSec]||[];
    const defs={lang:'en',uiScale:'normal',tooltips:true,canvasColor:'default',canvasCustom:'#282828',zoomSpeed:1,brushSize:40,brushSmooth:35,brushSmoothOn:true,lassoSmooth:45,lassoSmoothOn:true,feather:0,maxHist:60,memCapMB:450,exportFormat:'image/png',exportQuality:92,exportScale:100,newW:1600,newH:1000,newBg:'#ffffff'};
    for(const k of d)p[k]=defs[k];
    P.setPrefs(p);draw();
  };
  box.querySelector('#pfCancel').onclick=closeModal;
  box.querySelector('#pfOk').onclick=()=>{p=P.readSection(P.curSec,p);P.setPrefs(p);P.applyPrefs();closeModal();C().toast('Preferences saved')};
}

// ---------- menus ----------
const ADJ=(fn)=>window.SupAdjust.ORDER.map(k=>k==='-'?{label:'—'}:{label:window.SupAdjust.KINDS[k].name+(k==='invert'?'':'…'),en:()=>!!layAct(),fn:()=>fn(k)});
const hasShapes=()=>{const L=layAct();return !!(L&&L.vector)};
const selDo=(fn,label)=>()=>{fn();C().pushHistory(label);try{refreshInspector()}catch(e){}};
const needSel=()=>{try{return C().hasSel()}catch(e){return false}};
const MENUS=[
 {label:'File',items:[
   {label:'New…',key:'Ctrl+N',fn:modalNew},
   {label:'Start screen',fn:showWelcome},
   {label:'Open image / video…',key:'Ctrl+O',fn:()=>$('#fileInput').click()},
   {label:'Open from URL…',fn:modalOpenURL},
   {label:'Paste from clipboard',fn:pasteImage},
   {label:'—'},
   {label:'Save project…',key:'Ctrl+S',fn:saveNow},
   {label:'Open project…',fn:()=>$('#projectInput').click()},
   {label:'Rename project…',fn:modalRename},
   {label:'—'},
   {label:'Add sticky note',fn:addStickyNote},
   {label:'Autosaves…',fn:modalAutosaves},
   {label:'—'},
   {label:'Export…',key:'Ctrl+E',fn:modalExport},
   {label:'Copy flattened to clipboard',fn:copyFlat},
   {label:'—'},
   {label:'Scripts…',fn:()=>window.SupScript.open()},
 ]},
 {label:'Edit',items:[
   {label:'Undo',key:'Ctrl+Z',fn:()=>{if(window.SupXForm&&window.SupXForm.isActive()){try{window.SupXForm.undo()}catch(_){}return}if(window.SupLassoEdit&&window.SupLassoEdit.isActive()){try{window.SupLassoEdit.undo()}catch(_){}return}if(S().transform){try{window.SupTools&&window.SupTools.cancelTransform&&window.SupTools.cancelTransform()}catch(_){}C().toast('Transform cancelled');return}C().undo()}},
   {label:'Redo',key:'Ctrl+Shift+Z',fn:()=>{if(window.SupXForm&&window.SupXForm.isActive()){try{window.SupXForm.redo()}catch(_){}return}if(window.SupLassoEdit&&window.SupLassoEdit.isActive()){try{window.SupLassoEdit.redo()}catch(_){}return}if(S().transform){C().toast('Nothing to redo');return}C().redo()}},
   {label:'History',fn:()=>showPane('histPaneEl')},
   {label:'—'},
   {label:'Cut',key:'Ctrl+X',fn:cutLayer},
   {label:'Copy',key:'Ctrl+C',fn:copyLayer},
   {label:'Copy Merged',key:'Ctrl+Shift+C',fn:copyMerged},
   {label:'Paste',key:'Ctrl+V',fn:pasteImage},
   {label:'Paste Special',sub:[
     {label:'Paste onto This Layer',key:'Ctrl+Shift+V',en:()=>layIsLeaf(),fn:pasteOnto},
     {label:'Paste into Selection',key:'Alt+Shift+Ctrl+V',en:needSel,fn:pasteInto}]},
   {label:'—'},
   {label:'Fill…',key:'Shift+F5',en:()=>!!layAct(),fn:modalFill},
   {label:'Stroke…',en:()=>!!layAct(),fn:modalStroke},
   {label:'—'},
   {label:'Free Transform',key:'Ctrl+T',en:()=>!!layAct(),fn:()=>setTool('transform')},
   {label:'Define Brush Tip…',fn:()=>window.SupBrushX.defineTipFromImage()},
   {label:'—'},
   {label:'Duplicate layer',fn:()=>C().duplicateLayer()},
   {label:'Delete',key:'Backspace',fn:()=>clearInsideSel()},
   {label:'Layer via copy',key:'Ctrl+J',fn:()=>layerViaCopy(false)},
   {label:'Layer via cut',key:'Shift+Ctrl+J',fn:()=>layerViaCopy(true)},
   {label:'Fill with foreground',key:'Shift+Bksp',fn:fillForeground},
   {label:'Preferences…',fn:()=>openPreferences('General')},
   {label:'—'},
   {label:'Select all',key:'Ctrl+A',fn:selAllNow},
   {label:'Deselect all',key:'Ctrl+Shift+A',en:needSel,fn:deselectNow},
 ]},
 {label:'Image',items:[
   {label:'Resize image…',fn:modalResize},
   {label:'Canvas size…',fn:modalCanvas},
   {label:'Aspect ratio…',fn:modalAspect},
   {label:'—'},
   {label:'Rotate 90° CW',fn:()=>C().rotateCanvas(90)},
   {label:'Rotate 90° CCW',fn:()=>C().rotateCanvas(-90)},
   {label:'Rotate Canvas…',fn:modalRotateCanvas},
   {label:'Rotate 180°',fn:()=>C().rotateCanvas(180)},
   {label:'Flip Canvas Horizontal',fn:()=>C().flipCanvas(true)},
   {label:'Flip Canvas Vertical',fn:()=>C().flipCanvas(false)},
   {label:'—'},
   {label:'Flip horizontal',en:()=>!!layAct(),fn:flipH},
   {label:'Flip vertical',en:()=>!!layAct(),fn:flipV},
   {label:'Crop to selection',en:needSel,fn:cropToSelection},
   {label:'—'},
   {label:'Remove Background',ai:true,fn:()=>window.SupPhotoAI.removeBackground()},{label:'Remove Plain Background…',fn:modalBgRemove},
   {label:'Remove object…',fn:modalRemoveObject},
   {label:'Smart remove…',fn:modalSmartRemove},
 ]},
 {label:'Layer',items:[
   {label:'New',sub:[
     {label:'Layer',key:'Shift+Ctrl+N',fn:()=>{C().addLayer();C().pushHistory('New layer')}},
     {label:'Folder',fn:()=>C().addFolder()},
     {label:'Layer via Copy',key:'Ctrl+J',en:()=>!!layAct(),fn:()=>layerViaCopy(false)},
     {label:'Layer via Cut',key:'Shift+Ctrl+J',en:()=>layIsLeaf()&&C().hasSel(),fn:()=>layerViaCopy(true)},
   ]},
   {label:'Duplicate Layer',en:()=>!!layAct(),fn:()=>C().duplicateLayer()},
   {label:'Duplicate Into…',en:()=>layIsLeaf(),fn:duplicateIntoNew},
   {label:'Delete',en:()=>layCanDel(),fn:deleteLayerWarn},
   {label:'—'},
   {label:'Text',sub:[
     {label:'Text Layer…',fn:newTextLayer},
   ]},
   {label:'Layer Style',en:()=>layIsLeaf(),sub:[
     {label:'Layer Style…',fn:modalLayerStyle},
     {label:'Copy Layer Style',en:()=>layStyled(),fn:copyStyle},{label:'Paste Layer Style',en:()=>!!styleClip&&!!layAct(),fn:pasteStyle},{label:'Clear Layer Style',en:()=>layStyled(),fn:clearLayerStyle},
   ]},
   {label:'New Fill Layer',sub:[
     {label:'Solid Color…',fn:fillSolidNew},
     {label:'Gradient…',fn:fillGradientNew},
     {label:'Pattern…',fn:()=>window.SupAdjust.addFill('pat')},
   ]},
   {label:'New Adjustment Layer',en:()=>!!layAct(),sub:ADJ(k=>window.SupAdjust.add(k))},
   {label:'Adjustment Properties…',en:()=>{const L=layAct();return !!(L&&(L.adj||L.fillSpec))},fn:()=>window.SupAdjust.open()},
   {label:'Raster Mask',en:()=>!!layAct(),sub:[
     {label:'Add / Show Mask',fn:()=>C().ensureMask()},
     {label:'Mask Properties…',en:()=>layHasMask(),fn:modalMaskProps},
     {label:'Selection from Mask',en:()=>layHasMask(),fn:()=>C().selFromMask()},
     {label:'Apply Mask',en:()=>layHasMask(),fn:applyMaskWarn},
     {label:'Delete Mask',en:()=>layHasMask(),fn:deleteMaskWarn},
     {label:'Move Mask With Layer (Link)',en:()=>layHasMask(),fn:()=>{const L=layAct();L.maskLink=L.maskLink===false;C().pushHistory(L.maskLink?'Link mask':'Unlink mask');refreshLayersUI();C().toast(L.maskLink?'The mask moves with its layer':'The mask stays put when the layer moves')}},
   ]},
   {label:'Vector Mask',en:()=>layIsLeaf(),sub:[
     {label:'Convert to Raster Mask',fn:()=>C().ensureMask()},
   ]},
   {label:'Clipping Mask',key:'Alt+Ctrl+G',fn:()=>C().toggleClip()},
   {label:'Smart Object',en:()=>!!layAct(),sub:[
     {label:'Convert to Smart Container',en:()=>!!layAct()&&!layIsSmart(),fn:convertSmart},
     {label:'New Container via Copy',en:()=>layIsSmart(),fn:smartCopy},
     {label:'—'},
     {label:'Edit Contents…',en:()=>layIsSmart(),fn:modalSmartEdit},
     {label:'Replace Contents…',en:()=>layIsSmart(),fn:smartReplace},
     {label:'Export Contents…',en:()=>layIsSmart(),fn:smartExport},
     {label:'—'},
     {label:'Reset Transform',en:()=>layIsSmart(),fn:smartRestore},
     {label:'Use Current Look as Contents',en:()=>layIsSmart(),fn:smartRebake},
     {label:'Rasterize',en:()=>layIsSmart(),fn:smartRasterize},
   ]},
   {label:'Rasterize Layer',en:()=>canRaster(layAct()),fn:rasterizeLayer},
   {label:'Rasterize Layer Style',en:()=>layStyled(),fn:rasterizeLayerStyle},
   {label:'Group Layers',key:'Ctrl+G',en:()=>!!layAct(),fn:groupActiveLayers},
   {label:'Arrange',en:()=>layCanArrange(),sub:[
     {label:'Bring to Front',fn:()=>arrangeActive('front')},
     {label:'Bring Forward',fn:()=>arrangeActive('forward')},
     {label:'Send Backward',fn:()=>arrangeActive('backward')},
     {label:'Send to Back',fn:()=>arrangeActive('back')},
   ]},
   {label:'Combine Shapes',sub:[
     {label:'Unite Shapes',en:hasShapes,fn:()=>window.SupVector.combine('unite')},
     {label:'Subtract Front Shape',en:hasShapes,fn:()=>window.SupVector.combine('subtract')},
     {label:'Intersect Shape Areas',en:hasShapes,fn:()=>window.SupVector.combine('intersect')},
     {label:'Exclude Overlapping Shapes',en:hasShapes,fn:()=>window.SupVector.combine('exclude')},
   ]},
   {label:'Edit Text…',en:()=>{try{const L=C().getActive();return !!(L&&!(C().isGroup&&C().isGroup(L))&&L.textSpec)}catch(e){return false}},fn:()=>editTextLayer()},
   {label:'Warp Text…',en:()=>{try{const L=C().getActive();return !!(L&&L.textSpec)}catch(e){return false}},fn:()=>window.SupTextWarp.open()},
   {label:'Animation',sub:[
     {label:'Timeline',fn:()=>window.SupAnim.toggle()},
     {label:'Play Animation',en:()=>{try{const A=window.Sup.anim;return !!(A&&(A.frames.length>1||A.tk&&Object.keys(A.tk.rows).length))}catch(e){return false}},fn:()=>window.SupAnim.play()},
     {label:'—'},
     {label:'Make Frames From Layers',fn:()=>window.SupAnim.makeFromLayers()},
     {label:'Flatten Frames to Layers',en:()=>{try{return (window.Sup.anim&&window.Sup.anim.frames.length>0)}catch(e){return false}},fn:()=>{const n=window.SupAnim.toLayers()}},
   ]},
   {label:'Merge Down',key:'Ctrl+M',en:()=>layCanMerge(),fn:mergeDownWarn},
   {label:'Merge Visible',en:()=>C().leafCount()>1,fn:()=>C().mergeVisible()},
   {label:'Stamp Visible',en:()=>!!layAct(),fn:()=>C().stampVisible()},
   {label:'Flatten Image',en:()=>!!layAct(),fn:flattenWarn},
  ]},
 {label:'Select',items:[
   {label:'Select all',key:'Ctrl+A',fn:selAllNow},
   {label:'All Layers',fn:()=>window.SupMulti.selectAll()},
   {label:'Deselect',key:'Ctrl+D',en:needSel,fn:deselectNow},
   {label:'Reselect',key:'Shift+Ctrl+D',en:()=>!!lastSel,fn:reselectNow},
   {label:'Inverse',key:'Shift+Ctrl+I',fn:selDo(()=>C().selInvert(),'Inverse')},
   {label:'—'},
   {label:'Select Subject',ai:true,fn:()=>window.SupUI.selectSubjectFlow()},
   {label:'Color Range…',fn:modalColorRange},
   {label:'Select and Mask…',key:'Alt+Ctrl+R',en:()=>!!layAct(),fn:()=>window.SupMatte.open()},
   {label:'Load Layer as Selection',en:()=>layIsLeaf(),fn:()=>selFromLayer(layAct(),'replace')},
   {label:'—'},
   {label:'Modify',en:needSel,sub:[
     {label:'Border…',fn:()=>selAmount('Border',1,200,10,v=>C().selBorder(v))},
     {label:'Smooth…',fn:()=>selAmount('Smooth',1,100,6,v=>C().selSmooth(v))},
     {label:'Expand…',fn:()=>selAmount('Expand',1,200,8,v=>C().selGrow(v))},
     {label:'Contract…',fn:()=>selAmount('Contract',1,200,8,v=>C().selGrow(-v))},
     {label:'Feather…',fn:modalFeather},
   ]},
   {label:'Feather…',en:needSel,fn:modalFeather},
    {label:'Feather +2',en:needSel,fn:selDo(()=>C().selFeather(2),'Feather')},
    {label:'Expand +4',en:needSel,fn:selDo(()=>C().selGrow(4),'Expand')},
    {label:'Contract −4',en:needSel,fn:selDo(()=>C().selGrow(-4),'Contract')},
    {label:'Transform selection (move/scale)',key:'F',fn:()=>{try{window.SupTools.startTransform()}catch(e){C().toast('Transform failed')}}},
     {label:'—'},
     {label:'Edit lasso points',fn:()=>{try{window.SupLassoEdit.open()}catch(e){C().toast('Lasso edit failed')}}},
     {label:'—'},
     {label:'Save Selection…',en:needSel,fn:saveSelection},
     {label:'Load Selection…',en:()=>!!(S().savedSels&&S().savedSels.length),fn:loadSelection},
  ]},
  {label:'Adjust',items:[
    {label:'Brightness/Contrast…',fn:()=>window.SupAdjust.dialog('brightness')},
   {label:'Hue/Saturation…',key:'Ctrl+U',fn:()=>window.SupAdjust.dialog('huesat')},
   {label:'Exposure…',fn:()=>window.SupAdjust.dialog('exposure')},
   {label:'Temperature…',fn:()=>window.SupAdjust.dialog('temp')},
   {label:'Shadows/Highlights…',fn:()=>window.SupFilters.open('shadows')},
   {label:'Levels…',key:'Ctrl+L',fn:modalLevels},
   {label:'Curves…',fn:modalCurves},
   {label:'Vibrance…',fn:()=>window.SupAdjust.dialog('vibrance')},
   {label:'Color Balance…',key:'Ctrl+B',fn:()=>window.SupAdjust.dialog('balance')},
   {label:'Black & White…',fn:()=>window.SupAdjust.dialog('bw')},
   {label:'Photo Filter…',fn:()=>window.SupAdjust.dialog('photo')},
   {label:'Channel Mixer…',fn:()=>window.SupAdjust.dialog('mixer')},
   {label:'Color Lookup…',fn:()=>window.SupAdjust.dialog('lookup')},
   {label:'Threshold…',fn:()=>window.SupAdjust.dialog('threshold')},
   {label:'Posterize…',fn:()=>window.SupAdjust.dialog('posterize')},
   {label:'—'},
   {label:'Auto Tone',fn:()=>window.SupFilters.open('autoTone')},
   {label:'Auto contrast',fn:()=>window.SupFilters.open('autoContrast')},
   {label:'Auto Color',fn:()=>window.SupFilters.open('autoColor')},
   {label:'Grayscale',fn:()=>window.SupFilters.isLive()?window.SupFilters.add(C().getActive(),'a.bw',window.SupAdjust.clean({k:'bw',p:null}).p):FX().grayscale()},
   {label:'Invert',key:'Ctrl+I',fn:()=>window.SupAdjust.dialog('invert')},
   {label:'Sepia',fn:()=>window.SupFilters.open('sepia')},
 ]},
 {label:'Filter',items:[
   {label:'Gaussian blur…',fn:()=>modalSliders('Gaussian blur',[{k:'r',label:'Radius',min:0.1,max:100,step:0.1,val:6,hard:250}],(v)=>{FX().gaussianBlur(v.r)},'Gaussian blur')},
   {label:'Box blur…',fn:()=>modalSliders('Box blur',[{k:'r',label:'Radius',min:1,max:20,val:3}],(v)=>{FX().boxBlur(v.r)},'Box blur')},
   {label:'Motion blur…',fn:()=>modalSliders('Motion blur',[{k:'a',label:'Angle',min:-90,max:90,val:0},{k:'d',label:'Distance',min:2,max:250,val:20,hard:999}],(v)=>{FX().motionBlur(v.a,v.d)},'Motion blur')},
   {label:'Radial blur…',fn:()=>modalSliders('Radial blur',[{k:'m',label:'Method',opts:[['zoom','Zoom'],['spin','Spin']],val:'zoom'},{k:'a',label:'Amount',min:1,max:100,val:25}],(v)=>{FX().radialBlur(v.a,v.m)},'Radial blur')},
   {label:'Surface blur…',fn:()=>modalSliders('Surface blur',[{k:'r',label:'Radius',min:1,max:20,val:5},{k:'t',label:'Threshold',min:2,max:100,val:20}],(v)=>{FX().surfaceBlur(v.r,v.t)},'Surface blur')},
   {label:'Unsharp mask…',fn:()=>modalSliders('Unsharp mask',[{k:'a',label:'Amount %',min:1,max:500,val:100},{k:'r',label:'Radius',min:0.4,max:50,step:0.1,val:1.5},{k:'t',label:'Threshold',min:0,max:100,val:0}],(v)=>{FX().unsharp(v.a,v.r,v.t)},'Unsharp mask')},
   {label:'High pass…',fn:()=>modalSliders('High pass',[{k:'r',label:'Radius',min:0.4,max:100,step:0.1,val:4}],(v)=>{FX().highPass(v.r)},'High pass')},
   {label:'Sharpen…',fn:()=>modalSliders('Sharpen',[{k:'a',label:'Amount',min:0,max:200,val:60}],(v)=>{FX().sharpen(v.a)},'Sharpen')},
   {label:'Add noise…',fn:()=>modalSliders('Add noise',[{k:'a',label:'Amount',min:0,max:100,val:20}],(v)=>{FX().noise(v.a)},'Noise')},
   {label:'Pixelate…',fn:()=>modalSliders('Pixelate',[{k:'s',label:'Cell size',min:2,max:80,val:14}],(v)=>{FX().pixelate(v.s,false)},'Pixelate',true)},
   {label:'Vignette…',fn:()=>modalSliders('Vignette',[{k:'s',label:'Strength',min:0,max:100,val:60}],(v)=>{FX().vignette(v.s,false)},'Vignette',true)},
   {label:'Chromatic aberration…',fn:()=>modalSliders('Chromatic aberration',[{k:'a',label:'Shift',min:0,max:20,val:4}],(v)=>{FX().chromatic(v.a,false)},'Chromatic aberration',true)},
   {label:'—'},
   {label:'Emboss',fn:()=>FX().emboss()},
   {label:'Find edges',fn:()=>FX().edgeDetect()},
   {label:'Solarize',fn:()=>FX().solarize()},
   {label:'Oil paint (fast)',fn:()=>FX().oilLike(3)},
 ]},
 {label:'Effects',items:[
   {label:'Browse all effects…',fn:modalEffects},
   {label:'—'},
   {label:'3D extrude…',fn:()=>modalSliders('3D extrude',[{k:'d',label:'Depth',min:1,max:24,val:12},{k:'a',label:'Angle°',min:0,max:360,val:45}],(v)=>{FX().extrude3d(v.d,v.a)},'3D extrude')},
   {label:'Highlight bloom…',fn:()=>modalSliders('Highlight bloom',[{k:'s',label:'Strength',min:0,max:100,val:50}],(v)=>{FX().bloom(v.s)},'Bloom')},
   {label:'Light refraction (glass)…',fn:()=>modalSliders('Glass refraction',[{k:'a',label:'Amount',min:0,max:40,val:18}],(v)=>{FX().glassRefract(v.a)},'Glass refraction')},
   {label:'—'},
   {label:'Duotone…',fn:modalDuotone},
   {label:'Plasma shader…',fn:()=>modalSliders('Plasma shader',[{k:'s',label:'Scale',min:1,max:20,val:5}],(v)=>{FX().plasma(v.s)},'Plasma')},
   {label:'Scanlines…',fn:()=>modalSliders('Scanlines',[{k:'g',label:'Gap',min:1,max:12,val:3},{k:'s',label:'Strength',min:0,max:100,val:30}],(v)=>{FX().scanlines(v.g,v.s)},'Scanlines')},
   {label:'Canvas texture (weave)…',fn:()=>modalSliders('Canvas texture',[{k:'s',label:'Strength',min:0,max:100,val:40}],(v)=>{FX().weave(v.s)},'Texture')},
   {label:'Film grain…',fn:()=>modalSliders('Film grain',[{k:'a',label:'Amount',min:0,max:100,val:20}],(v)=>{FX().noise(v.a)},'Grain')},
   {label:'Remove noise (denoise)…',fn:()=>modalSliders('Remove noise',[{k:'s',label:'Strength',min:0,max:100,val:65}],(v)=>{FX().denoise(v.s)},'Denoise')},
   {label:'—'},
   {label:'Fireworks…',fn:()=>modalSliders('Fireworks',[{k:'c',label:'Bursts',min:1,max:12,val:5}],(v)=>{FX().fireworks(v.c)},'Fireworks',true)},
 ]},
 {label:'3D',items:[
   {label:'3D Studio…',fn:()=>window.Sup3D.open()},
   {label:'Place Shape',sub:[
     {label:'Cube',fn:()=>window.Sup3D.open('cube')},
     {label:'Sphere',fn:()=>window.Sup3D.open('sphere')},
     {label:'Cylinder',fn:()=>window.Sup3D.open('cylinder')},
     {label:'Cone',fn:()=>window.Sup3D.open('cone')},
     {label:'Torus',fn:()=>window.Sup3D.open('torus')},
     {label:'Torus Knot',fn:()=>window.Sup3D.open('knot')},
     {label:'Plane',fn:()=>window.Sup3D.open('plane')},
     {label:'Capsule',fn:()=>window.Sup3D.open('capsule')},
     {label:'Icosahedron',fn:()=>window.Sup3D.open('icosa')},
     {label:'Dodecahedron',fn:()=>window.Sup3D.open('dodeca')},
     {label:'Octahedron',fn:()=>window.Sup3D.open('octa')},
     {label:'Tetrahedron',fn:()=>window.Sup3D.open('tetra')},
   ]},
   {label:'Import Blender Object… (.glb/.obj)',fn:()=>window.Sup3D.open()},
  ]},
 {label:'View',items:[
   {label:'Command palette…',key:'Ctrl+K',fn:()=>window.SupPalette&&window.SupPalette.open()},
   {label:'Customize…',fn:()=>window.SupCustom&&window.SupCustom.open()},
   {label:'—'},
   {label:'Zoom in (+)',key:'+',fn:()=>C().zoomBy(1.2)},
   {label:'Zoom out (−)',key:'−',fn:()=>C().zoomBy(1/1.2)},
   {label:'Fit on screen',key:'0',fn:()=>C().fitZoom()},
   {label:'Actual pixels (100%)',key:'1',fn:()=>C().setZoom(1)},
   {label:'Toggle grid',fn:()=>{S().grid=!S().grid;C().render()}},
   {label:'Toggle scopes (RGB parade)',fn:toggleScopes},
   {label:'Add guide…',fn:modalGuide},
   {label:'Clear guides',fn:()=>{if(!S().guides.length)return;S().guides=[];pushGuides('Clear guides')}},
   {label:'Toggle panels',key:'Tab',fn:()=>document.body.classList.toggle('panelsHidden')},
    {label:'Toggle sidebar',key:'\\',fn:()=>toggleSidebar()},
   {label:'Reset panel layout',fn:resetLayout},
 ]},
{label:'Help',items:[
   {label:'Illustrated guide…',fn:modalGuide2},
   {label:'Shortcuts…',fn:modalShortcuts},
   {label:'About Supreme',fn:about},
 ]},
];
function menuEnabled(it){
  try{if(typeof it.en==='function')return !!it.en()}catch(e){return false}
  return it.dis!==true;
}
/* A menu opens under its name, a submenu beside its entry. Without enough room it moves up or to the other side, gets tighter rows, and scrolls when even that is too tall. */
function seatMenu(m,of,side){
  const st=m.style,W=innerWidth,H=innerHeight;m.classList.remove('tight');st.cssText='display:block;position:fixed;left:0;top:0;right:auto;bottom:auto;max-height:none;overflow:visible';
  const z=m.offsetWidth?m.getBoundingClientRect().width/m.offsetWidth||1:1,A=of.getBoundingClientRect(),up=side?6:A.bottom,room=H-6-up;let q=m.getBoundingClientRect();
  if(q.height>room&&!matchMedia('(pointer:coarse)').matches){m.classList.add('tight');q=m.getBoundingClientRect()}
  const w=q.width,h=Math.min(q.height,room);let x=side?A.right-2:A.left,y=side?Math.max(6,Math.min(A.top-5,H-6-h)):up;if(x+w>W-4)x=side&&A.left+2-w>=4?A.left+2-w:Math.max(4,W-4-w);
  st.left=x/z+'px';st.top=y/z+'px';if(q.height>room+1){st.maxHeight=room/z+'px';st.overflow='hidden auto'}st.display='';
}
/* Every command of a menu goes through here. An open transform box is finished first, unless the command only looks at the picture or is about the box itself. */
const BOX_STAYS=/^(Undo|Redo|History|Preferences…|Toolbar…|Keyboard shortcuts…|Ask Claude…|Free Transform)$/;
function boxAside(keep){try{const X=window.SupXForm;if(X&&X.isActive())X.leave(keep!==false)}catch(e){console.warn(e)}}
function runItem(it,root){if(root!=='View'&&root!=='Help'&&!BOX_STAYS.test(String(it.label||'')))boxAside();return it.fn&&it.fn()}
function renderMenuItems(host,items,root){
  if(window.SupNoAI)items=window.SupNoAI.list(items);
  items=items.filter((it,i)=>it&&(it.label!=='—'||i>0&&i<items.length-1&&items[i-1]&&items[i-1].label!=='—')); // no line at the very top or bottom, and never two in a row
  for(const it of items){
    if(it.label==='—'){const hr=document.createElement('hr');host.appendChild(hr);continue}
    if(it.sub){
      const wrap=document.createElement('div');wrap.className='subWrap';
      const b=document.createElement('button');b.className='subBtn';
      const off=!menuEnabled(it);
      if(off){b.disabled=true;wrap.classList.add('off')}
      b.innerHTML=`<span>${escT(T(it.label))}</span><span class="k">›</span>`;
      const sub=document.createElement('div');sub.className='sub';
      renderMenuItems(sub,it.sub,root);if(!off)wrap.addEventListener('pointerenter',()=>seatMenu(sub,b,true));
      wrap.appendChild(b);wrap.appendChild(sub);host.appendChild(wrap);
      continue;
    }
    const b=document.createElement('button');
    if(!menuEnabled(it)){b.disabled=true;b.classList.add('off')}
    b.innerHTML=`<span>${escT(T(it.label))}</span>${it.key?`<span class="k">${escT(it.key)}</span>`:''}`;
    b.onclick=()=>{if(b.disabled)return;document.querySelectorAll('.menuBtn.open').forEach(x=>x.classList.remove('open'));runItem(it,root)};
    host.appendChild(b);
  }
}
// buttons marked data-close-modal close the dialog (no inline onclick, so the page can block inline handlers)
document.addEventListener('click',(e)=>{const b=e.target&&e.target.closest&&e.target.closest('[data-close-modal]');if(b&&window.supCloseModal)window.supCloseModal()});
// the menu bar shows related menus folded into one another; the menus themselves stay
// separate underneath, so anything that adds items to "3D" still works
const MENU_FOLD=[
  {into:'Image',menus:[['Adjust','Adjustments']]},
  {into:'Filter',menus:[['Effects','Effects']]},
  {into:'Create',menus:[['Vector','Vector'],['3D','3D'],['Comic','Comic']],before:'View'},
];
function foldedMenus(){
  const byL=new Map(MENUS.map(m=>[m.label,m])),gone=new Set(),extra=new Map();
  for(const f of MENU_FOLD){const subs=[];for(const [lab,as] of f.menus){const m=byL.get(lab);if(m&&m.items&&m.items.length){subs.push({label:as,sub:m.items});gone.add(lab)}}if(subs.length)extra.set(f.into,subs)}
  const out=[];
  for(const m of MENUS){if(gone.has(m.label))continue;
    for(const f of MENU_FOLD)if(f.before===m.label&&!byL.has(f.into)&&extra.has(f.into))out.push({label:f.into,items:extra.get(f.into)});
    const add=byL.has(m.label)&&extra.get(m.label)&&MENU_FOLD.some(f=>f.into===m.label&&byL.has(m.label));
    out.push(add?{label:m.label,items:m.items.concat([{label:'—'}],extra.get(m.label))}:m)}
  for(const f of MENU_FOLD)if(!byL.has(f.into)&&extra.has(f.into)&&!out.some(m=>m.label===f.into))out.push({label:f.into,items:extra.get(f.into)});
  return out;
}
function buildMenus(){
  const bar=$('#menuBarEl');if(!bar)return;bar.innerHTML='';
  foldedMenus().forEach((m,mi)=>{
    const d=document.createElement('div');d.className='menuBtn';
    d.innerHTML=`<button>${escT(T(m.label))}</button><div class="drop"></div>`;
    const drop=d.querySelector('.drop');
    renderMenuItems(drop,m.items,m.label);
    d.querySelector('button').onclick=(e)=>{
      const was=d.classList.contains('open');
      buildMenus(); // re-evaluate enabled/disabled + labels on every open
      if(!was){const nd=$('#menuBarEl').children[mi];if(nd){nd.classList.add('open');seatMenu(nd.querySelector('.drop'),nd.firstChild,false)}}
      e.stopPropagation();
    };
    bar.appendChild(d);
  });
  if(!buildMenus.wired){buildMenus.wired=true;
    window.addEventListener('click',(e)=>{const t=e.target;if(t&&t.closest&&t.closest('#layersPaneEl')&&(t.closest('button,.layerItem,select,input')))boxAside()},true);
    bar.addEventListener('scroll',(e)=>{const t=e.target;if(t!==bar&&t.querySelectorAll)for(const w of t.querySelectorAll('.subWrap:hover'))if(!w.classList.contains('off'))seatMenu(w.lastChild,w.firstChild,true)},true);window.addEventListener('resize',()=>document.querySelectorAll('.menuBtn.open').forEach(x=>x.classList.remove('open')));document.addEventListener('click',()=>document.querySelectorAll('.menuBtn.open').forEach(x=>x.classList.remove('open')))}
}

// ---------- toolbar ----------
function buildToolbar(){
  if(window.SupProUI&&window.SupProUI.buildToolbar){try{return window.SupProUI.buildToolbar()}catch(e){console.warn(e)}}
  const bar=$('#toolBtnsEl');if(!bar)return;bar.innerHTML='';
  const q=($('#toolSearchEl')?.value||'').toLowerCase();
  const groups=[['move'],['rectsel','lasso','wand'],['crop'],['brush','eraser','bgerase','fill','gradient'],['text','shape','pen','outline'],['bone','puppet'],['eyedropper','clone','heal'],['blur','smudge'],['hand','zoom'],['rotate','transform']];
  groups.forEach((g,gi)=>{
    let shown=0;
    g.forEach(id=>{
      const t=TOOLS.find(t=>t.id===id);if(!t)return;
      if(q&&!(t.name.toLowerCase().includes(q)||t.id.includes(q)))return;
      shown++;
      const b=document.createElement('button');b.className='toolBtn'+(S().tool===id?' active':'');b.dataset.tool=id;b.title=`${T(t.name)} (${t.key})`;
      b.innerHTML=window.ico(t.icon,'toolIc');
      if(!canUseTool(id)){b.disabled=true;b.classList.add('off');b.title+=' — select or create a paintable layer first'}
      b.onclick=()=>{if(b.disabled){C().toast('Select or create a paintable layer first');return}setTool(id)};
      bar.appendChild(b);
    });
    if(shown&&gi<groups.length-1){const s=document.createElement('div');s.className='tsep';bar.appendChild(s)}
  });
  if(!bar.children.length){bar.innerHTML='<div style="color:var(--x666666,#666666);font-size:11px;padding:8px">No tools match</div>'}
}
const LEAF_TOOLS=['puppet','outline'];
function canUseTool(id){
  if(LEAF_TOOLS.indexOf(id)<0)return true;
  try{const A=C().getActive();return !!(A&&!(C().isGroup&&C().isGroup(A))&&!A.locked)}catch(e){return true}
}
function setTool(id,skipStart){
  // in the layer timeline sizes and turns are animated: the handles of the Move tool do it, without touching the pixels
  if(id==='transform'&&window.SupTracks&&window.SupTracks.active()){id='move';try{C().toast('Drag the handles: size and turn become part of the animation')}catch(e){}}
  const prev=S().tool;
  S().tool=id;if(window.SupRefs)window.SupRefs.tool(id);if(window.SupTracks&&window.SupTracks.active()){if(window.SupCamTrack&&window.SupCamTrack.active()){window.SupCamTrack.select(false);window.SupTracksUI.soon()}window.SupTracksUI.guide()}
  document.querySelectorAll('.toolBtn').forEach(b=>b.classList.toggle('active',b.dataset.tool===id));
  if(id==='transform'&&!skipStart){try{S().prevTool=prev}catch(e){}window.SupTools.startTransform();}
  // one global color: tools that lay down a single color pick up the
  // foreground chip on switch, so your picked color follows you instead of
  // each tool showing its own white/black default. (Layers that already
  // carry an outline keep their own stroke — see below.)
  if(id!=='text'&&window.SupText&&window.SupText.active())window.SupText.finish();
  if(id==='text'&&prev!=='text'){try{S().text.color=S().fore}catch(e){}}
  if(id==='shape'){try{S().shape.fill=S().fore}catch(e){}}
  if(id==='outline'){
    // outline state always exists; adopt the active layer's stroke if it has
    // one, otherwise follow the foreground chip (single global color) and
    // paint that onto the layer once (single history entry, tip only)
    S().outline=S().outline||{size:14,color:'#ffffff',position:'outside',opacity:100};
    try{S().outline.color=S().fore}catch(e){}
    try{
      const L=C().getActive();
      if(L&&!(C().isGroup&&C().isGroup(L))&&!L.locked){
        let cur=null;
        try{cur=window.SupStyle?window.SupStyle.normFx(L.fx).stroke:(L.fx||{}).stroke}catch(e){}
        if(cur&&cur.on){
          S().outline={size:cur.size??14,color:cur.color||'#ffffff',position:cur.position||'outside',opacity:cur.opacity??100};
        }else if(L.canvas){
          // selecting a tool must never destroy the redo stack: only
          // auto-apply the default outline when already at the history tip.
          // With redo entries pending the layer is left untouched (the tool
          // stays fully usable — scrub/click applies + pushes as one edit).
          let atTip=true;
          try{atTip=S().hIndex>=S().history.length-1}catch(e){atTip=true}
          if(atTip)window.SupTools?.outlineApply?.(L,true);
        }
      }
    }catch(e){}
  }
  buildOptions();refreshInspector();C().render();
}
// DaVinci-style scrub: drag a label left/right to change its value (Shift = fine). Double-click resets.
function bindScrub(el,get,set,opt={}){
  el.classList.add('scr');
  el.title=((el.title||'')+' · drag ←/→ to adjust'+(opt.reset!==undefined?' · double-click resets':'')).trim();
  el.addEventListener('pointerdown',e=>{
    e.preventDefault();
    const x0=e.clientX,v0=get();let moved=false;
    el.classList.add('scrubbing');
    try{el.setPointerCapture(e.pointerId)}catch(_){}
    const per=opt.per||(((opt.max??100)-(opt.min??0))/250)||1;
    const mv=ev=>{
      const dx=ev.clientX-x0;if(Math.abs(dx)>1)moved=true;
      let v=v0+dx*per*(ev.shiftKey?0.1:1);
      if(opt.min!==undefined)v=Math.max(opt.min,v);
      if(opt.max!==undefined)v=Math.max(opt.min,Math.min(opt.max,v));
      v=Math.round(v*1000)/1000;
      set(v);
    };
    const up=()=>{el.classList.remove('scrubbing');el.removeEventListener('pointermove',mv);el.removeEventListener('pointerup',up);if(moved&&opt.push)C().pushHistory(opt.push)};
    el.addEventListener('pointermove',mv);el.addEventListener('pointerup',up);
  });
  if(opt.reset!==undefined)el.addEventListener('dblclick',()=>opt.reset());
}
// math in spin boxes: type 100+25*2 or 50% — evaluated on change
function calcExpr(str,base){
  let s=String(str).trim();if(!s)return NaN;
  s=s.replace(/(\d+(?:\.\d+)?)\s*%/g,(_,x)=>'('+x+'/100*'+base+')');
  if(!/^[\d\s+\-*/().]+$/.test(s))return NaN;
  try{
    let i=0;
    const ws=()=>{while(s[i]===' ')i++};
    function expr(){let v=term();for(;;){ws();if(s[i]==='+'){i++;v+=term()}else if(s[i]==='-'&&s[i-1]!==undefined){i++;v-=term()}else return v}return v}
    function term(){let v=factor();for(;;){ws();if(s[i]==='*'){i++;v*=factor()}else if(s[i]==='/'){i++;const d=factor();v/=d}else return v}return v}
    function factor(){ws();let neg=false;if(s[i]==='-'){neg=true;i++}else if(s[i]==='+'){i++}ws();
      let v;if(s[i]==='('){i++;v=expr();ws();if(s[i]===')')i++;else return NaN}
      else{let st=i;while(i<s.length&&/[\d.]/.test(s[i]))i++;if(st===i)return NaN;v=parseFloat(s.slice(st,i))}
      return neg?-v:v}
    const v=expr();ws();return (i>=s.length&&isFinite(v))?v:NaN;
  }catch(e){return NaN}
}
/* Number boxes. Clicking or tabbing into one selects the number, the arrow keys step it (Shift = ten times), what is typed stays within the
   limits of the box, and sums can be typed: 100+25*2, 50%, or just *2 to double what is there. For a sum the box turns into a text box until it is done. */
function wireMathInputs(){
  const isNum=(el)=>el&&el.tagName==='INPUT'&&(el.type==='number'||el.dataset.mathType),LOOK=['width','minWidth','maxWidth','height','boxSizing','flex','padding','margin','font','textAlign','color','background','border','borderRadius','fontVariantNumeric'];
  const toText=(el,text)=>{const cs=getComputedStyle(el),was=LOOK.map(k=>cs[k]),own=el.getAttribute('style');el.dataset.mathType='1';el.type='text';const now=getComputedStyle(el);LOOK.forEach((k,i)=>{if(now[k]!==was[i])el.style[k]=was[i]});el._ownStyle=own;el.value=text;try{el.setSelectionRange(text.length,text.length)}catch(_){}el.dispatchEvent(new Event('input',{bubbles:true}))};
  const back=(el)=>{if(!el.dataset.mathType)return;el.type='number';delete el.dataset.mathType;if(el._ownStyle==null)el.removeAttribute('style');else el.setAttribute('style',el._ownStyle);delete el._ownStyle};
  const within=(el,v)=>{if(el.min!=='')v=Math.max(+el.min,v);if(el.max!=='')v=Math.min(+el.max,v);return v},digits=(v)=>(String(v).split('.')[1]||'').length;
  let fresh=null,all=null,stepT=0,stepEl=null,before='',pressed=0;
  const pick=(el)=>{try{el.select();all=el}catch(_){}};
  const stepped=()=>{clearTimeout(stepT);const el=stepEl;stepEl=null;if(!el||!el.isConnected)return;el._stepping=true;try{el.dispatchEvent(new Event('change',{bubbles:true}))}finally{el._stepping=false}el._was=el.value};
  document.addEventListener('pointerdown',(e)=>{pressed=performance.now();fresh=null;all=null;const el=e.target;if(isNum(el)&&document.activeElement!==el&&!el.disabled)fresh={el,x:e.clientX,y:e.clientY}},true);
  document.addEventListener('focusin',e=>{const el=e.target;if(!isNum(el))return;el._was=el.value;if(!/math:/.test(el.title||''))el.title=((el.title||'')+' · math: 100+25*2, 50%').replace(/^ · /,'');if(performance.now()-pressed>60)pick(el)});
  // the press that gave the focus also sets the text cursor: select when it ends, unless part of the number was dragged over
  document.addEventListener('pointerup',(e)=>{const f=fresh;fresh=null;if(f&&document.activeElement===f.el&&Math.hypot(e.clientX-f.x,e.clientY-f.y)<4)setTimeout(()=>{if(document.activeElement===f.el)pick(f.el)},0)},true);
  document.addEventListener('keydown',e=>{
    const el=e.target;if(!isNum(el)||el.readOnly||el.disabled||e.isComposing)return;const whole=all===el;if(!/^(Shift|Control|Alt|Meta)$/.test(e.key))all=null;if(e.ctrlKey||e.metaKey||e.defaultPrevented)return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();e.stopPropagation();const v0=parseFloat(el.value),st=el.step===''||el.step==='any'?1:+el.step||1,v=within(el,(isFinite(v0)?v0:0)+(e.key==='ArrowUp'?1:-1)*st*(e.shiftKey?10:1));
      el.value=String(+v.toFixed(Math.min(6,Math.max(digits(st),digits(isFinite(v0)?v0:0)))));el.dispatchEvent(new Event('input',{bubbles:true}));if(stepEl&&stepEl!==el)stepped();stepEl=el;clearTimeout(stepT);stepT=setTimeout(stepped,350);pick(el);return;
    }
    if(el.type!=='number')return;before=el.value;
    if(e.altKey||!/^[+*/()%]$/.test(e.key))return;e.preventDefault();toText(el,(whole&&/[()]/.test(e.key)?'':before)+e.key);
  });
  // “100-”: a minus behind the number starts a sum, one in front makes it negative
  document.addEventListener('input',e=>{const el=e.target;if(el&&el.tagName==='INPUT'&&el.type==='number'&&e.data==='-'&&before!==''&&el.validity.badInput&&el.value==='')toText(el,before+'-')},true);
  document.addEventListener('paste',e=>{const el=e.target;if(!isNum(el)||el.type!=='number')return;const t=(e.clipboardData&&e.clipboardData.getData('text')||'').trim().replace(/,(?=\d{1,2}$)/,'.');if(!/^[+\-*/%().\d\s]{1,60}$/.test(t))return;if(isFinite(+t)){if(t.includes('.')||t===''){e.preventDefault();el.value=t;el.dispatchEvent(new Event('input',{bubbles:true}))}return}e.preventDefault();toText(el,t)});
  document.addEventListener('change',e=>{
    const el=e.target;if(!isNum(el)||el._stepping)return;if(stepEl===el){clearTimeout(stepT);stepEl=null}
    const raw=el.value.trim();
    if(el.dataset.mathType){
      let base=parseFloat(el._was);if(!isFinite(base)||+el.max===100)base=100; // 50% is half of what was there; in boxes that hold a percentage it is 50
      const v=calcExpr(raw,base),ok=raw!==''&&isFinite(v);back(el);el.value=ok?String(Math.round(within(el,v)*1000)/1000):el._was;
    }else if(raw!==''&&isFinite(+raw)&&within(el,+raw)!==+raw)el.value=String(within(el,+raw));
    el._was=el.value;
  },true);
  // Enter: done, the keys work on the picture again
  document.addEventListener('keydown',e=>{const el=e.target;if(e.key!=='Enter'||!isNum(el)||e.isComposing)return;if(stepEl===el)stepped();if(el.dataset.mathType)el.dispatchEvent(new Event('change',{bubbles:true}));if(el.closest('#modalBoxEl')||e.defaultPrevented)return;setTimeout(()=>{if(document.activeElement===el)el.blur()},0)});
  document.addEventListener('focusout',e=>{
    const el=e.target;if(stepEl===el)stepped();all=null;
    if(!el||el.tagName!=='INPUT'||!el.dataset.mathType)return;
    setTimeout(()=>{try{if(el.isConnected&&el.dataset.mathType&&document.activeElement!==el)el.dispatchEvent(new Event('change',{bubbles:true}))}catch(_){}},0); // the browser only reports what was typed after the box had changed
  },true);
  // Esc: what was typed is taken back. In a dialog Esc goes on and closes it.
  document.addEventListener('keydown',e=>{
    const el=e.target;if(e.key!=='Escape'||!isNum(el)||el._was===undefined)return;const typed=!!el.dataset.mathType||el.value!==el._was,w=el._was;back(el);if(stepEl===el){clearTimeout(stepT);stepEl=null}
    if(el.closest('#modalBoxEl')){if(typed)el.value=w;return}
    e.stopPropagation();try{if(typed){el.value=w;el.dispatchEvent(new Event('input',{bubbles:true}));el._stepping=true;el.dispatchEvent(new Event('change',{bubbles:true}));el._stepping=false}el.blur()}catch(_){}
  },true);
  // Enter in a box of a dialog is its main button, as everywhere
  let main=null;const shown=(b)=>b&&b.isConnected&&b.offsetParent&&!b.disabled,open=()=>$('#modalBackEl').classList.contains('show');
  document.addEventListener('keydown',e=>{main=null;if(e.key!=='Enter'||e.isComposing||!open())return;const el=e.target,box=el&&el.closest&&el.closest('#modalBoxEl');if(!box||el.tagName!=='INPUT'||/^(button|submit|file|color|search)$/.test(el.type)||el.onkeydown||el.dataset.enter==='own')return;const b=[...box.querySelectorAll('.btnRow .btn.primary')].filter(shown);if(b.length===1)main=b[0]},true);
  document.addEventListener('keydown',e=>{const b=main;main=null;if(!b||e.key!=='Enter'||e.defaultPrevented)return;setTimeout(()=>{if(open()&&shown(b))b.click()},0)});
}
// live outline-color preview: a native <input type=color> fires `input`
// dozens of times/sec while dragging. outlineApply()+render() per event
// (x2 — it renders AND the caller rendered again) rebuilds the full-res
// stroke + full composite every tick, so the picker lags behind the
// pointer. Instead mutate just the color in place and coalesce to one
// rAF render; commit (history) once on change.
function outlineColorLive(hex){
  try{
    const O=S().outline||(S().outline={size:14,color:'#ffffff',position:'outside',opacity:100});
    O.color=hex;
    const L=C().getActive();
    if(L&&!(L.locked||(C().isGroup&&C().isGroup(L)))){
      L.fx=L.fx||{};
      if(!L.fx.stroke||typeof L.fx.stroke!=='object')L.fx.stroke={on:true,size:Math.max(1,Math.round(O.size)),color:hex,position:O.position,opacity:O.opacity};
      else L.fx.stroke.color=hex;
      if(L._style)delete L._style;
    }
  }catch(e){}
  try{if(C().renderSoon)C().renderSoon();else C().render()}catch(e){}
}
function outlineColorCommit(){
  try{C().render()}catch(e){}
  try{C().pushHistory('Outline')}catch(e){}
  try{refreshInspector()}catch(e){}
}
function buildOptions(){
  try{if(window.SupPro&&window.SupPro.optionsFor&&window.SupPro.optionsFor())return}catch(e){console.warn(e)}
  const el=$('#toolOptionsEl');const t=S().tool;const B=S().brush;
  const num=(label,val,min,max,fn,width=90)=>`<label>${label} <input type="number" value="${val}" min="${min}" max="${max}" style="width:${width}px" data-k="${label}"></label>`;
  let h=`<b style="min-width:90px">${esc(T((TOOLS.find(x=>x.id===t)||{name:t}).name))}</b>`;
  const rng=(k,label,val,min,max)=>`<span class="scr" data-sr="${k}" data-min="${min}" data-max="${max}">${label}</span> <input type="number" data-n="${k}" value="${val}" min="${min}" max="${max}" style="width:64px" title="Drag label ←/→ or type math">`;
  if(t==='brush')h+=`${window.SupBrushX&&window.SupBrushX.leadHTML?window.SupBrushX.leadHTML():''}${rng('brush.size','Size',B.size,1,1000)}${rng('brush.hard','Hardness',B.hardness,0,100)}${rng('brush.op','Opacity',B.opacity,1,100)}${rng('brush.flow','Flow',B.flow,1,100)}<span class="scr" id="optSmoothLab" title="Stroke stabilizer">Smooth</span> <input type="number" id="optSmooth" min="0" max="100" value="${S().brushSmooth??35}" style="width:60px"><label title="Stabilizer on/off"><input type="checkbox" id="optSmoothOn" ${S().brushSmoothOn===false?'':'checked'}> <span id="optSmoothState" class="sr-only">${S().brushSmoothOn===false?'Disabled':'Enabled'}</span></label><label>Color <input type="color" id="optFore" value="${S().fore}"></label>`;
  else if(t==='eraser')h+=`${rng('eraser.size','Size',S().eraser.size,1,1000)}${rng('eraser.hard','Hardness',S().eraser.hardness,0,100)}${rng('eraser.op','Opacity',S().eraser.opacity,1,100)}`;
  else if(t==='fill')h+=`<label>Color <input type="color" id="optFore" value="${S().fore}"></label>${rng('fillTol','Tolerance',S().fillTol,0,200)}<span style="color:var(--x999999,#999999);font-size:12px">Click to fill · respects selection</span>`;
  else if(t==='gradient')h+=`<label>C1 <input type="color" id="gC1" value="${S().gradient.c1}"></label><label>C2 <input type="color" id="gC2" value="${S().gradient.c2}"></label><label>Type <select id="gType"><option value="linear">Linear</option><option value="radial">Radial</option></select></label><span style="color:var(--x999999,#999999)">Drag on canvas</span>`;
  else if(t==='wand')h+=`${rng('wandTol','Tolerance',S().wandTol,0,200)}<label title="Off: selects this color everywhere, not only where it touches"><input type="checkbox" id="optContig" ${S().wandContiguous===false?'':'checked'}> Contiguous</label><button class="iconBtn" id="selXformBtn" title="Move / scale the selected pixels (F)">${ico('maximize-2')}<span>Transform</span></button><button class="iconBtn" id="selClearBtn2">${ico('x')}<span>Clear</span></button><label title="Selection release drops straight into Transform (same as F)"><input type="checkbox" id="optAutoXf" ${S().autoXform===false?'':'checked'}> Auto-transform</label><span style="color:var(--x999999,#999999)">Click = select + transform · drag inside moves · handles scale · Enter commits · Esc cancels · Shift add · Alt subtract</span>`;
  else if(t==='rectsel'||t==='ellipsesel')h+=`${rng('feather','Feather',S().feather,0,40)}<button class="iconBtn" id="selXformBtn" title="Move / scale the selected pixels (F)">${ico('maximize-2')}<span>Transform</span></button><button class="iconBtn" id="selClearBtn2">${ico('x')}<span>Clear</span></button><label title="Selection release drops straight into Transform (same as F)"><input type="checkbox" id="optAutoXf" ${S().autoXform===false?'':'checked'}> Auto-transform</label><span style="color:var(--x999999,#999999)">Release = transform · drag inside moves · handles scale · Enter commits · Esc cancels · Shift add · Alt subtract</span>`;
  else if(t==='lasso'&&S().lassoEdit)h+=`<button class="iconBtn" id="leDone">${ico('check')}<span>Done (Enter)</span></button><button class="iconBtn" id="leCancel">${ico('x')}<span>Cancel (Esc)</span></button><b id="leInfo" style="color:var(--xffffff,#ffffff)"></b><span style="color:var(--x999999,#999999)">drag square points · drag round points to insert · Alt/right-click deletes · drag inside moves all · Ctrl+Z steps back</span>`;
  else if(t==='lasso')h+=`${rng('feather','Feather',S().feather,0,40)}<span class="scr" id="optLassoSmLab" title="Outline smoothing">Smooth</span> <input type="number" id="optLassoSm" min="0" max="100" value="${S().lassoSmooth??45}" style="width:60px"><label><input type="checkbox" id="optLassoSmOn" ${S().lassoSmoothOn===false?'':'checked'}> <span id="optLassoSmState">${S().lassoSmoothOn===false?'Disabled':'Enabled'}</span></label>${rng('lassoDensity','Density',S().lassoDensity??35,0,100)}<button class="iconBtn" id="lassoUndoBtn">${ico('undo-2')}<span>Undo point (Bksp)</span></button><button class="iconBtn" id="lassoClearBtn">${ico('x')}<span>Clear</span></button><button class="iconBtn" id="lassoSubjectBtn" data-ai>${ico('user-round')}<span>Subject</span></button><button class="iconBtn" id="lassoEditBtn" title="Reshape the lasso after release">${ico('pencil')}<span>Points</span></button><button class="iconBtn" id="lassoXformBtn" title="Transform selection">${ico('maximize-2')}<span>Transform</span></button><label title="Loop release drops straight into Transform (same as F)"><input type="checkbox" id="optAutoXf" ${S().autoXform===false?'':'checked'}> Auto-transform</label><span style="color:var(--x999999,#999999)">Release = transform · drag moves · handles scale · Shift add · Alt subtract</span>`;
  else if(t==='text'&&window.SupText)h+=window.SupText.optHTML();
  else if(t==='shape')h+=`<label>Shape <select id="shShape"><option value="rect">Rect</option><option value="ellipse">Ellipse</option><option value="line">Line</option><option value="polygon">Polygon</option><option value="star">Star</option>${window.SupShapeLib?'<option value="lib">Library shape</option>':''}</select></label>${S().shape.shape==='lib'&&window.SupShapeLib?`<button class="iconBtn shPick" id="shLib" title="Pick another shape from the library">${window.SupShapeLib.svg(window.SupShapeLib.cur)}<span>${escT(window.SupShapeLib.cur.n)}</span></button>`:''}${S().shape.shape==='line'?`<label>Color <input type="color" id="shFill" value="${S().shape.fill}"></label>${rng('shape.w','Thickness',S().shape.strokeW,1,40)}`:`<label>Fill <input type="color" id="shFill" value="${S().shape.fill}"></label><label title="Draw a line around new shapes"><input type="checkbox" id="shOut" ${S().shape.outline?'checked':''}> Outline</label>${S().shape.outline?`<input type="color" id="shStroke" value="${S().shape.stroke}" title="Outline color" aria-label="Outline color">${rng('shape.w','Width',S().shape.strokeW,1,40)}`:''}`}`;
  else if(t==='outline'){const O=S().outline||(S().outline={size:14,color:'#ffffff',position:'outside',opacity:100});h+=`${rng('outline.size','Size',O.size,1,120)}<label>Color <input type="color" id="optOutlineCol" value="${O.color}"></label><label>Position <select id="optOutlinePos"><option value="outside">Outside</option><option value="center">Center</option><option value="inside">Inside</option></select></label>${rng('outline.op','Opacity',O.opacity,0,100)}<button class="iconBtn" id="optOutlineClear">Clear</button><span style="color:var(--x999999,#999999)">Click any drawing to outline it · follows the layer</span>`}
  else if(t==='clone')h+=`${rng('clone.size','Size',S().clone.size,4,300)}${rng('clone.op','Opacity',S().clone.opacity,1,100)}<label title="On: the source follows the brush from stroke to stroke. Off: every stroke starts at the source again"><input type="checkbox" id="optAligned" ${S().clone.aligned===false?'':'checked'}> Aligned</label><label>Sample <select id="optSample"><option value="current"${S().clone.sample==='all'?'':' selected'}>Current layer</option><option value="all"${S().clone.sample==='all'?' selected':''}>All layers</option></select></label><span style="color:var(--x999999,#999999)">Alt-click source, then paint</span>`;
  else if(t==='heal'){S().heal=S().heal||{size:40};h+=`${rng('heal.size','Size',S().heal.size,4,300)}<span style="color:var(--x999999,#999999)">Paint over a spot, scratch or small object — it’s rebuilt from its surroundings when you let go</span>`}
  else if(t==='bgerase'){S().bgerase=S().bgerase||{size:70,tol:70};h+=`${rng('bgerase.size','Size',S().bgerase.size,4,300)}${rng('bgerase.tol','Tolerance',S().bgerase.tol,4,200)}<span style="color:var(--x999999,#999999)">Erases colors similar to stroke start</span>`}
  else if(t==='blur')h+=`${rng('blur.size','Size',S().blur.size,4,300)}${rng('blur.str','Strength',S().blur.strength,1,100)}`;
  else if(t==='sharpen'){const o=brushOf(t)();h+=`${rng('sharpen.size','Size',o.size,4,500)}${rng('sharpen.strength','Strength',o.strength,1,100)}`}
  else if(t==='dodge'||t==='burn'){const o=brushOf(t)();h+=`${rng('dodgeBurn.size','Size',o.size,4,500)}${rng('dodgeBurn.exposure','Exposure',o.exposure,1,100)}<label>Range <select id="optRange"><option value="shadows">Shadows</option><option value="mid">Midtones</option><option value="highlights">Highlights</option></select></label><span style="color:var(--x999999,#999999)">${t==='dodge'?'Paint to lighten · Alt darkens':'Paint to darken · Alt lightens'}</span>`}
  else if(t==='sponge'){const o=brushOf(t)();h+=`${rng('sponge.size','Size',o.size,4,500)}${rng('sponge.strength','Flow',o.strength,1,100)}<label>Mode <select id="optSponge"><option value="desaturate">Desaturate</option><option value="saturate">Saturate</option></select></label>`}
  else if(t==='smudge')h+=`${rng('smudge.size','Size',S().smudge.size,4,500)}${rng('smudge.str','Strength',S().smudge.strength,1,100)}`;
  else if(t==='crop'){}
  else if(t==='move')h+=`<label title="Clicking a layer on the canvas selects it. Ctrl+click does the same for one click">Auto-Select <select id="optAutoSel"><option value="off"${!S().autoSelect?' selected':''}>Off</option><option value="layer"${S().autoSelect===true?' selected':''}>Layer</option><option value="group"${S().autoSelect==='group'?' selected':''}>Group</option></select></label><button class="iconBtn" id="selXformBtn" title="Scale the selection (F)">${ico('maximize-2')}<span>Transform</span></button><span style="color:var(--x999999,#999999)">Drag inside selection to move it · outside moves layer · F scales</span>`;
  else if(t==='transform')h+=`<button class="iconBtn" id="tCommit">${ico('check')}<span>Commit (Enter)</span></button><button class="iconBtn" id="tCancel">${ico('x')}<span>Cancel (Esc)</span></button><span style="color:var(--x999999,#999999)">Drag inside to move · corners/edges to scale · Enter commits + clears selection · V moves without panel</span>`;
  else if(t==='rotate'){const L=C().getActive();const av=L?Math.round((L.rot||0)*10)/10:0;h+=`<span class="scr" id="optRotLab" title="Non-destructive layer angle">Angle°</span> <input type="number" id="optRot" min="-180" max="180" value="${av}" style="width:70px"><button class="iconBtn" id="rotReset">Reset</button><span style="color:var(--x999999,#999999)">Drag on canvas to rotate · baked on merge/flatten</span>`}
  else if(t==='zoom'){const zw=(S().zoomWheel==='ctrl'?'Ctrl/⌘+wheel':S().zoomWheel==='shift'?'Shift+wheel':S().zoomWheel==='alt'?'Alt+wheel':'the mouse wheel or a pinch');h+=`${rng('zoom.speed','Speed',+(S().zoomSpeed==null?1:S().zoomSpeed)||1,0.25,3)}<span style="color:var(--x999999,#999999);font-size:12px">Click = in · Alt-click = out · ${zw} or trackpad-pinch zooms (Preferences > Interface)</span>`}
  else if(!(window.SupOptExt||[]).some(x=>x.tools&&x.tools.includes(t)))h+=`<span style="color:var(--x999999,#999999)">Click / drag on canvas</span>`;
  try{if(window.SupBrushX)h+=window.SupBrushX.optionsHTML(t)}catch(e){}if(t!=='text'&&window.SupText&&window.SupText.panelOpen&&window.SupText.panelOpen())window.SupText.closePanel();
  for(const x of (window.SupOptExt||[])){try{h+=x.html(t)||''}catch(e){console.warn(e)}}
  el.innerHTML=h;
  try{window.SupBrushX&&window.SupBrushX.wire(el,t)}catch(e){}
  for(const x of (window.SupOptExt||[])){try{x.wire&&x.wire(el,t)}catch(e){console.warn(e)}}

  const optGet=(path)=>{
    const [grp,k]=path.split('.');
    const map={brush:S().brush,eraser:S().eraser,blur:S().blur,smudge:S().smudge,dodgeBurn:S().dodgeBurn,sharpen:S().sharpen,sponge:S().sponge,clone:S().clone,shape:S().shape,bgerase:S().bgerase,heal:(S().heal||(S().heal={size:40})),outline:(S().outline||{size:14,color:'#ffffff',position:'outside',opacity:100})};
    if(grp==='fillTol')return S().fillTol;if(grp==='wandTol')return S().wandTol;if(grp==='feather')return S().feather;
    if(grp==='lassoDensity')return S().lassoDensity??35;
    if(grp==='zoom')return +(S().zoomSpeed==null?1:S().zoomSpeed)||1;
    if(grp==='bgerase'&&k==='tol')return S().bgerase.tol;
    if(grp==='blur'&&k==='str')return S().blur.strength;if(grp==='smudge'&&k==='str')return S().smudge.strength;

    if(grp==='clone')return k==='op'?S().clone.opacity:S().clone.size;
    if(grp==='shape'&&k==='w')return S().shape.strokeW;
    if(map[grp]){const key={size:'size',hard:'hardness',op:'opacity',flow:'flow'}[k]||k;return map[grp][key]}
    return 0;
  };
  const optSet=(path,val)=>{
    const [grp,k]=path.split('.');
    const map={brush:S().brush,eraser:S().eraser,blur:S().blur,smudge:S().smudge,dodgeBurn:S().dodgeBurn,sharpen:S().sharpen,sponge:S().sponge,clone:S().clone,shape:S().shape,bgerase:S().bgerase,heal:(S().heal||(S().heal={size:40})),outline:(S().outline||{size:14,color:'#ffffff',position:'outside',opacity:100})};
    if(grp==='outline'){
      const O=S().outline||(S().outline={size:14,color:'#ffffff',position:'outside',opacity:100});
      if(k==='size')O.size=Math.max(1,Math.min(120,val));
      else if(k==='op')O.opacity=Math.max(0,Math.min(100,val));
      try{window.SupTools?.outlineApply?.(C().getActive(),false)}catch(e){}
    }
    else if(grp==='fillTol')S().fillTol=val;else if(grp==='wandTol')S().wandTol=val;else if(grp==='feather')S().feather=val;
    else if(grp==='lassoDensity')S().lassoDensity=Math.max(0,Math.min(100,val));
    else if(grp==='zoom')S().zoomSpeed=Math.max(0.25,Math.min(3,+val||1));
    else if(grp==='bgerase'&&k==='tol')S().bgerase.tol=val;
    else if(grp==='blur'&&k==='str')S().blur.strength=val;else if(grp==='smudge'&&k==='str')S().smudge.strength=val;

    else if(grp==='clone'&&(k==='op'))S().clone.opacity=val;else if(grp==='clone')S().clone.size=val;
    else if(grp==='shape'&&k==='w')S().shape.strokeW=val;
    else if(map[grp]){const key={size:'size',hard:'hardness',op:'opacity',flow:'flow'}[k]||k;map[grp][key]=val}
    C().render();
  };
  el.querySelectorAll('[data-n]').forEach(inp=>{
    const path=inp.dataset.n;
    inp.onchange=()=>{if(String(inp.value).trim()===''){buildOptions();return}const v=+inp.value;if(isFinite(v)){optSet(path,v);if(path.startsWith('outline.'))C().pushHistory('Outline')}refreshInspector()};
  });  el.querySelectorAll('[data-sr]').forEach(lab=>{
    const path=lab.dataset.sr,min=+lab.dataset.min,max=+lab.dataset.max;
    bindScrub(lab,()=>optGet(path),(v)=>{const fl=path==='zoom.speed';const vv=fl?Math.round(v*100)/100:Math.round(v);optSet(path,vv);const inp=el.querySelector('[data-n="'+path+'"]');if(inp&&document.activeElement!==inp)inp.value=vv;refreshInspector()},{min,max,per:(max-min)/250,push:path.startsWith('outline.')?'Outline':undefined});
  });
  const q=(s)=>el.querySelector(s);
  if(q('#optRange')){const o=brushOf(t)();q('#optRange').value=o.range||'mid';q('#optRange').onchange=e=>{o.range=e.target.value}}
  if(q('#optSponge')){const o=brushOf('sponge')();q('#optSponge').value=o.mode||'desaturate';q('#optSponge').onchange=e=>{o.mode=e.target.value}}
  if(q('#optAutoSel'))q('#optAutoSel').onchange=e=>{S().autoSelect=e.target.value==='off'?false:e.target.value==='group'?'group':true};
  if(q('#optAligned'))q('#optAligned').onchange=e=>{S().clone.aligned=e.target.checked};
  if(q('#optSample'))q('#optSample').onchange=e=>{S().clone.sample=e.target.value};
  if(q('#optContig'))q('#optContig').onchange=e=>{S().wandContiguous=e.target.checked};
  if(q('#optFore'))q('#optFore').oninput=(e)=>{S().fore=e.target.value;syncColorUI()};
  if(q('#optSmooth'))q('#optSmooth').onchange=e=>{S().brushSmooth=+e.target.value||0;refreshInspector()};
  if(q('#optSmoothLab'))bindScrub(q('#optSmoothLab'),()=>S().brushSmooth??35,(v)=>{S().brushSmooth=Math.round(v);const i2=q('#optSmooth');if(i2)i2.value=Math.round(v);refreshInspector()},{min:0,max:100,per:0.4});
  if(q('#optSmoothOn'))q('#optSmoothOn').onchange=e=>{S().brushSmoothOn=e.target.checked;const s=q('#optSmoothState');if(s)s.textContent=e.target.checked?'Enabled':'Disabled';refreshInspector()};
  if(q('#optLassoSm'))q('#optLassoSm').onchange=e=>{S().lassoSmooth=+e.target.value||0;refreshInspector()};
  if(q('#optLassoSmLab'))bindScrub(q('#optLassoSmLab'),()=>S().lassoSmooth??45,(v)=>{S().lassoSmooth=Math.round(v);const i2=q('#optLassoSm');if(i2)i2.value=Math.round(v);refreshInspector()},{min:0,max:100,per:0.4});
  if(q('#optLassoSmOn'))q('#optLassoSmOn').onchange=e=>{S().lassoSmoothOn=e.target.checked;const s=q('#optLassoSmState');if(s)s.textContent=e.target.checked?'Enabled':'Disabled';refreshInspector()};
  if(q('#lassoUndoBtn'))q('#lassoUndoBtn').onclick=()=>{try{window.SupTools.lassoUndoPoint()}catch(e){}};
  if(q('#lassoClearBtn'))q('#lassoClearBtn').onclick=()=>{C().selClear()};
  if(q('#lassoSubjectBtn'))q('#lassoSubjectBtn').onclick=()=>selectSubjectFlow();
  if(q('#lassoXformBtn'))q('#lassoXformBtn').onclick=()=>{try{window.SupXForm.open()}catch(e){C().toast('Transform failed')}};
  if(q('#selXformBtn'))q('#selXformBtn').onclick=()=>{try{window.SupTools.startTransform()}catch(e){C().toast('Transform failed')}};
  if(q('#selClearBtn2'))q('#selClearBtn2').onclick=()=>{C().selClear()};
  if(q('#optAutoXf'))q('#optAutoXf').onchange=e=>{S().autoXform=e.target.checked;refreshInspector()};
  if(q('#lassoEditBtn'))q('#lassoEditBtn').onclick=()=>{try{window.SupLassoEdit.open()}catch(e){C().toast('Lasso edit failed')}};
  if(q('#leDone'))q('#leDone').onclick=()=>{try{window.SupLassoEdit.commit()}catch(e){}};
  if(q('#leCancel'))q('#leCancel').onclick=()=>{try{window.SupLassoEdit.cancel()}catch(e){}};
  if(q('#gC1'))q('#gC1').oninput=e=>S().gradient.c1=e.target.value;
  if(q('#gC2'))q('#gC2').oninput=e=>S().gradient.c2=e.target.value;
  if(q('#gType')){q('#gType').value=S().gradient.type;q('#gType').onchange=e=>S().gradient.type=e.target.value}
  if(q('#shLib'))q('#shLib').onclick=()=>window.SupShapeLib.show();
  if(q('#shShape')){q('#shShape').value=S().shape.shape;q('#shShape').onchange=e=>{S().shape.shape=e.target.value;buildOptions()}}
  if(q('#shOut'))q('#shOut').onchange=e=>{S().shape.outline=e.target.checked;if(!(S().shape.strokeW>0))S().shape.strokeW=4;buildOptions();refreshInspector()};
  if(q('#shFill'))q('#shFill').oninput=e=>S().shape.fill=e.target.value;
  if(q('#shStroke'))q('#shStroke').oninput=e=>S().shape.stroke=e.target.value;
  if(q('#optOutlineCol')){q('#optOutlineCol').oninput=e=>outlineColorLive(e.target.value);q('#optOutlineCol').onchange=()=>outlineColorCommit()}
  if(q('#optOutlinePos')){q('#optOutlinePos').value=(S().outline||{}).position||'outside';q('#optOutlinePos').onchange=e=>{const O=S().outline||(S().outline={size:14,color:'#ffffff',position:'outside',opacity:100});O.position=e.target.value;try{window.SupTools?.outlineApply?.(C().getActive(),false)}catch(_){}C().render();C().pushHistory('Outline');refreshInspector()}}
  if(q('#optOutlineClear'))q('#optOutlineClear').onclick=()=>{try{window.SupTools.outlineClear(true)}catch(e){}buildOptions();refreshInspector()};
  if(q('#optFeather'))q('#optFeather').oninput=e=>S().feather=Math.max(0,+e.target.value||0);
  if(t==='text'&&window.SupText)window.SupText.optWire(el);
  if(q('#tCommit'))q('#tCommit').onclick=()=>window.SupTools.commitTransform();
  if(q('#tCancel'))q('#tCancel').onclick=()=>window.SupTools.cancelTransform();
  if(q('#optRot'))q('#optRot').onchange=e=>{const L=C().getActive();if(!L)return;let v=+e.target.value;if(!isFinite(v))v=0;L.rot=Math.max(-180,Math.min(180,Math.round(v*10)/10));C().render();refreshInspector()};
  if(q('#optRotLab'))bindScrub(q('#optRotLab'),()=>{const L=C().getActive();return L?(L.rot||0):0},(v)=>{const L=C().getActive();if(!L)return;v=Math.max(-180,Math.min(180,Math.round(v*10)/10));L.rot=v;const i2=q('#optRot');if(i2&&document.activeElement!==i2)i2.value=v;C().render();refreshInspector()},{min:-180,max:180,per:0.5});
  if(q('#rotReset'))q('#rotReset').onclick=()=>{const L=C().getActive();if(!L)return;L.rot=0;if(L._style)delete L._style;C().pushHistory('Reset rotation');C().render();buildOptions();refreshInspector()};
}

// ---------- layers / history panels ----------
// the Layers panel itself: supreme-layers.js
function renameActive(){const L=C().getActive();if(L&&window.SupLayers)window.SupLayers.rename(L.id)}
window.refreshHistUI=function(){
  const list=$('#historyListEl');if(!list)return;list.innerHTML='';
  S().history.forEach((h,i)=>{
    const d=document.createElement('div');d.className='histItem'+(i===S().hIndex?' cur':'');d.textContent=`${i+1}. ${h.label}`;
    d.onclick=()=>C().restoreHist(i);list.appendChild(d);
  });
  list.scrollTop=list.scrollHeight;
};

// ---------- color ----------
function syncColorUI(){
  const f=S().fore;$('#foreColorInput').value=f;$('#hexInput').value=f;
  const tf=$('#toolForeColorEl');if(tf&&tf.value!==f)tf.value=f;
  const tb=$('#toolBackColorEl');if(tb&&tb.value!==S().back)tb.value=S().back;
  const bk=$('#backColorInput');if(bk&&bk.value!==S().back)bk.value=S().back;
  const {r,g,b}=C().hexToRgb(f);
  $('#rRange').value=r;$('#gRange').value=g;$('#bRange').value=b;
  $('#rVal').textContent=r;$('#gVal').textContent=g;$('#bVal').textContent=b;
  const {h,s,v}=C().rgbToHsv(r,g,b);
  if(document.activeElement!==$('#hueEl'))$('#hueEl').value=Math.round(h);
  paintSV(h);$('#svCurEl').style.left=(s*100)+'%';$('#svCurEl').style.top=((1-v)*100)+'%';
}
function paintSV(h){
  const box=$('#svBoxEl');const c=document.createElement('canvas');c.width=260;c.height=150;
  const x=c.getContext('2d');
  const g1=x.createLinearGradient(0,0,260,0);const pure=C().hsvToRgb(h,1,1);
  g1.addColorStop(0,'#000');g1.addColorStop(0,'#fff'); // base
  x.fillStyle='#fff';x.fillRect(0,0,260,150);
  const g2=x.createLinearGradient(0,0,260,0);g2.addColorStop(0,'#fff');g2.addColorStop(1,`rgb(${pure.r},${pure.g},${pure.b})`);x.fillStyle=g2;x.fillRect(0,0,260,150);
  const g3=x.createLinearGradient(0,0,0,150);g3.addColorStop(0,'rgba(0,0,0,0)');g3.addColorStop(1,'rgba(0,0,0,1)');x.fillStyle=g3;x.fillRect(0,0,260,150);
  box.style.background=`url(${c.toDataURL()})`;box.style.backgroundSize='cover';
}
function buildColor(){
  const hues=$('#hueEl');
  const upd=()=>{const h=+hues.value;const sEl=$('#svBoxEl');paintSV(h);
    // keep sv pos -> recompute color
    const left=parseFloat($('#svCurEl').style.left||'100%')/100,top=parseFloat($('#svCurEl').style.top||'0%')/100;
    const {r,g,b}=C().hsvToRgb(h,Math.min(1,Math.max(0,left)),1-Math.min(1,Math.max(0,top)));
    S().fore=C().rgbToHex(r,g,b);$('#foreColorInput').value=S().fore;$('#hexInput').value=S().fore;
    $('#rRange').value=r;$('#gRange').value=g;$('#bRange').value=b;$('#rVal').textContent=r;$('#gVal').textContent=g;$('#bVal').textContent=b;
  };
  hues.oninput=upd;
  const box=$('#svBoxEl');
  const setFromBox=(e)=>{const r=box.getBoundingClientRect();const px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
    $('#svCurEl').style.left=(px*100)+'%';$('#svCurEl').style.top=(py*100)+'%';upd()};
  box.onpointerdown=(e)=>{try{box.setPointerCapture(e.pointerId)}catch(err){}setFromBox(e);const mv=(ev)=>setFromBox(ev);box.onpointermove=mv;box.onpointerup=()=>box.onpointermove=null};
  $('#foreColorInput').oninput=e=>{S().fore=e.target.value;syncColorUI();buildOptions()};
  $('#backColorInput').oninput=e=>{S().back=e.target.value;syncColorUI()};
  $('#hexInput').onchange=e=>{let v=e.target.value.trim();if(!v.startsWith('#'))v='#'+v;if(/^#[0-9a-f]{6}$/i.test(v)||/^#[0-9a-f]{3}$/i.test(v)){S().fore=v;syncColorUI();buildOptions()}};
  $('#swapBtn').onclick=()=>{const t=S().fore;S().fore=S().back;S().back=t;syncColorUI()};
  const tfr=$('#toolForeColorEl');if(tfr)tfr.oninput=e=>{S().fore=e.target.value;syncColorUI();buildOptions()};
  const tbr=$('#toolBackColorEl');if(tbr)tbr.oninput=e=>{S().back=e.target.value;syncColorUI()};
  const tsw=$('#toolSwapBtn');if(tsw)tsw.onclick=()=>{const t=S().fore;S().fore=S().back;S().back=t;syncColorUI()};
  [['rRange','rVal','r'],['gRange','gVal','g'],['bRange','bVal','b']].forEach(([a,b,ch])=>{
    $('#'+a).oninput=()=>{const c=C().hexToRgb(S().fore);c[ch]=+$('#'+a).value;S().fore=C().rgbToHex(c.r,c.g,c.b);$('#'+b).textContent=$('#'+a).value;$('#foreColorInput').value=S().fore;$('#hexInput').value=S().fore;buildOptions()};
  });
  const sw=['#000000','#ffffff','#ff3b30','#ff9500','#ffcc00','#34c759','#0a84ff','#7c5cff','#ff2d92','#00d4ff','#8e8e93','#c7c7cc'];
  const ctn=$('#swatchCtn');sw.forEach(h=>{const d=document.createElement('div');d.style.background=h;d.title=h;d.onclick=()=>{S().fore=h;syncColorUI();buildOptions()};ctn.appendChild(d)});
}

// ---------- primary grade (Resolve-style wheels) ----------
function gNum(id,label,val,min,max,step){
  return `<div class="inspRow"><label>${label}</label><input type="number" id="${id}" value="${val}" min="${min}" max="${max}" step="${step}" style="width:76px" title="Editable — math OK"></div>`;
}
const WHEEL_SZ=112,WHEEL_DPR=2,wheelBgCache={};
function wheelBg(){
  // static background (hue ring + well + crosshair) rendered once — per-move
  // redraws just blit this, then the luminance arc + puck, so the ball tracks
  // the pointer instead of queuing behind 4 full redraws
  if(wheelBgCache.cv)return wheelBgCache.cv;
  const SZ=WHEEL_SZ,dpr=WHEEL_DPR;
  const bg=document.createElement('canvas');bg.width=SZ*dpr;bg.height=SZ*dpr;
  const x=bg.getContext('2d');x.scale(dpr,dpr);
  const cx=SZ/2,cy=SZ/2,R=SZ/2-6;
  for(let i=0;i<72;i++){
    x.beginPath();x.strokeStyle=`hsl(${i*5},90%,55%)`;x.lineWidth=7;
    x.arc(cx,cy,R-4,i*5*Math.PI/180,(i+1)*5*Math.PI/180);x.stroke();
  }
  x.beginPath();x.fillStyle='#101014';x.arc(cx,cy,R-8,0,Math.PI*2);x.fill();
  x.strokeStyle='rgba(255,255,255,.18)';x.lineWidth=1;
  x.beginPath();x.moveTo(cx-R+8,cy);x.lineTo(cx+R-8,cy);x.moveTo(cx,cy-R+8);x.lineTo(cx,cy+R-8);x.stroke();
  wheelBgCache.cv=bg;return bg;
}
function drawGradeWheel(cv,st){
  const SZ=WHEEL_SZ,dpr=WHEEL_DPR;
  // size once — resetting width every draw reallocates + wipes state, and
  // rewriting style.* every move forces needless style recalcs
  if(cv.width!==SZ*dpr||cv.height!==SZ*dpr){cv.width=SZ*dpr;cv.height=SZ*dpr;cv.style.width=SZ+'px';cv.style.height=SZ+'px'}
  const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);
  const cx=SZ/2,cy=SZ/2,R=SZ/2-6;
  x.clearRect(0,0,SZ,SZ);
  x.drawImage(wheelBg(),0,0,SZ,SZ);
  // master luminance ring (white arc = positive, gray = negative)
  const m=st.m||0;
  if(Math.abs(m)>0.005){
    x.beginPath();x.strokeStyle=m>=0?'rgba(255,255,255,.85)':'rgba(140,140,150,.7)';x.lineWidth=3;
    x.arc(cx,cy,R-1,-Math.PI/2,-Math.PI/2+m*Math.PI,m<0);x.stroke();
  }
  // puck
  const px=cx+st.x*(R-10),py=cy+st.y*(R-10);
  x.beginPath();x.fillStyle='#fff';x.arc(px,py,5,0,Math.PI*2);x.fill();
  x.beginPath();x.strokeStyle='#000';x.lineWidth=1.5;x.arc(px,py,5,0,Math.PI*2);x.stroke();
  x.beginPath();x.fillStyle='#000';x.arc(cx,cy,1.6,0,Math.PI*2);x.fill();
}
function drawGradeWheels(only){
  try{
    const G=FX().gradeState();
    if(only){const cv=document.querySelector('#gWheel-'+only);if(cv)drawGradeWheel(cv,G[only]);return}
    for(const w of ['lift','gamma','gain','offset']){
      const cv=document.querySelector('#gWheel-'+w);if(cv)drawGradeWheel(cv,G[w]);
    }
  }catch(e){}
}
let gPrevQueued=false,gPrevToken=0,gPrevLast=0,gPrevTimer=null,gradeDragging=false,gradeDragDepth=0;
function gradePrevSoon(){
  // During a wheel drag the full-res preview (putImageData + per-pixel grade
  // over the whole layer) takes hundreds of ms on big docs — running it every
  // frame blocks pointermove handling and the puck visibly lags the cursor.
  // So while dragging, preview at most every ~120ms; release always commits
  // the exact final state via gradeCommit.
  if(gradeDragging){
    // Cooperative chunked preview (restarts cheaply on each move, yields
    // between row-strips so puck redraws stay live) — see gradePreviewLive.
    try{FX().gradePreviewLive()}catch(e){}
    return;
  }
  if(gPrevQueued)return;gPrevQueued=true;
  const tok=gPrevToken;
  requestAnimationFrame(()=>{gPrevQueued=false;if(tok!==gPrevToken)return;try{FX().gradePreview()}catch(e){}});
}
function cancelGradePreview(){gPrevToken++;gPrevQueued=false;if(gPrevTimer){clearTimeout(gPrevTimer);gPrevTimer=null}try{FX().gradeLiveAbort()}catch(e){}}
function buildGrade(){
  const host=$('#gradeEl');if(!host||host.dataset.built)return;host.dataset.built='1';
  const G=()=>FX().gradeState();
  host.innerHTML=`<div class="card"><b>Primaries — editable</b>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px;margin-top:4px">
    ${gNum('gTemp','Temp',0,-1,1,0.05)}${gNum('gTint','Tint',0,-1,1,0.05)}
    ${gNum('gCont','Contrast',1,0,4,0.001)}${gNum('gPivot','Pivot',0.435,0,1,0.001)}
    </div></div>
    <div class="card"><b>Color wheels</b> <span style="color:var(--x666666,#666666);font-size:11px">drag: slow = fine · fast = far · click = jump</span><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px">
    ${['lift','gamma','gain','offset'].map(w=>`<div style="text-align:center">
      <div style="display:flex;align-items:center;justify-content:center;gap:6px;margin-bottom:2px"><b style="text-transform:capitalize">${w}</b><button class="iconBtn" id="gReset-${w}" title="Reset ${w}" aria-label="Reset ${w}">${ico('rotate-ccw')}</button></div>
      <canvas id="gWheel-${w}" style="cursor:crosshair;touch-action:none"></canvas>
      <div class="inspRow" style="margin-top:2px"><label>Level</label><input type="number" id="gM-${w}" value="0" min="-1" max="1" step="0.01" style="width:64px"></div>
      <input type="range" id="gS-${w}" min="-1" max="1" step="0.01" value="0" style="width:100%">
    </div>`).join('')}
    </div></div>
    <div class="card"><b>Mix</b>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:0 10px;margin-top:4px">
    ${gNum('gBoost','Color Boost',0,-100,100,1)}${gNum('gShadow','Shadows',0,-100,100,1)}
    ${gNum('gHigh','Highlights',0,-100,100,1)}${gNum('gSat','Saturation',50,0,100,1)}
    ${gNum('gHue','Hue',50,0,100,1)}${gNum('gLum','Lum Mix',100,0,100,1)}
    </div>
    <div class="row"><button class="iconBtn" id="gResetAll">Reset all</button><span style="color:var(--x666666,#666666);font-size:11px">Live on active layer</span></div>
    </div>`;
  const needBase=()=>{if(!C().getActive()){C().toast('No active layer');return false}return true};
  const setNum=(id,get,set)=>{
    const el=host.querySelector('#'+id);if(!el)return;
    el.addEventListener('input',()=>{if(!needBase())return;const v=parseFloat(el.value);if(isFinite(v)){set(v);gradePrevSoon()}});
    el.addEventListener('change',()=>{syncGradeUI();cancelGradePreview();try{FX().gradeCommit()}catch(e){}});
  };
  setNum('gTemp',0,v=>G().temp=v);setNum('gTint',0,v=>G().tint=v);
  setNum('gCont',1,v=>G().contrast=v);setNum('gPivot',0.435,v=>G().pivot=v);
  setNum('gBoost',0,v=>G().boost=v);setNum('gShadow',0,v=>G().shadow=v);
  setNum('gHigh',0,v=>G().high=v);setNum('gSat',50,v=>G().sat=v);
  setNum('gHue',50,v=>G().hue=v);setNum('gLum',100,v=>G().lum=v);
  for(const w of ['lift','gamma','gain','offset']){
    const cv=host.querySelector('#gWheel-'+w);
    // DaVinci-style puck feel: RELATIVE drag with velocity-scaled gain. The
    // puck moves slower than the cursor (you travel far to cross the wheel);
    // slow pointer motion = micro adjustments, fast flicks = large throws.
    // A plain click (no drag) still jumps the puck to the click point.
    const jumpPuck=e=>{
      const r=cv.getBoundingClientRect();
      let dx=((e.clientX-r.left)-r.width/2)/(r.width/2-5),dy=((e.clientY-r.top)-r.height/2)/(r.height/2-5);
      const d=Math.hypot(dx,dy);if(d>1){dx/=d;dy/=d}
      G()[w].x=Math.round(dx*1000)/1000;G()[w].y=Math.round(dy*1000)/1000;
    };
    const GMIN=0.07,GMAX=1.6,TAU=1.1,MAXSTEP=0.25;
    cv.addEventListener('pointerdown',e=>{if(!needBase())return;try{cv.setPointerCapture(e.pointerId)}catch(err){}
      const before=JSON.stringify(G()[w]);
      gradeDragDepth++;gradeDragging=true;
      const r=cv.getBoundingClientRect(),unit=Math.max(8,r.width/2-5);
      let lx=e.clientX,ly=e.clientY,lt=e.timeStamp||performance.now(),spd=0,moved=false;
      const st=G()[w];let px=st.x,py=st.y;
      drawGradeWheels(w);gradePrevSoon();
      const mv2=ev=>{
        const now=ev.timeStamp||performance.now();
        let dx=ev.clientX-lx,dy=ev.clientY-ly;
        const dt=Math.max(1,now-lt);
        const dist=Math.hypot(dx,dy);
        if(!moved&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<3&&dist<3){lx=ev.clientX;ly=ev.clientY;lt=now;return}
        moved=true;
        const inst=Math.min(8,dist/dt);
        spd=spd?spd*0.7+inst*0.3:inst;
        const gain=GMIN+(GMAX-GMIN)*(1-Math.exp(-spd/TAU));
        let nx=px+dx/unit*gain,ny=py+dy/unit*gain;
        // clamp per-event step so event bursts can't teleport the puck
        const sx=nx-px,sy=ny-py,sl=Math.hypot(sx,sy);
        if(sl>MAXSTEP){nx=px+sx/sl*MAXSTEP;ny=py+sy/sl*MAXSTEP}
        const dd=Math.hypot(nx,ny);if(dd>1){nx/=dd;ny/=dd}
        px=Math.round(nx*1000)/1000;py=Math.round(ny*1000)/1000;
        G()[w].x=px;G()[w].y=py;
        lx=ev.clientX;ly=ev.clientY;lt=now;
        drawGradeWheels(w);gradePrevSoon();
      };
      const up2=upEv=>{cv.removeEventListener('pointermove',mv2);cv.removeEventListener('pointerup',up2);cv.removeEventListener('pointercancel',up2);
        gradeDragDepth=Math.max(0,gradeDragDepth-1);if(!gradeDragDepth)gradeDragging=false;
        if(!moved&&upEv&&upEv.type!=='pointercancel'){jumpPuck(upEv);drawGradeWheels(w);gradePrevSoon()}
        if(JSON.stringify(G()[w])!==before){cancelGradePreview();try{FX().gradeCommit()}catch(err){}}else{drawGradeWheels(w);gradePrevSoon()}};
      cv.addEventListener('pointermove',mv2);cv.addEventListener('pointerup',up2);cv.addEventListener('pointercancel',up2);e.preventDefault()});
    const mEl=host.querySelector('#gM-'+w),sEl=host.querySelector('#gS-'+w);
    const mSet=v=>{G()[w].m=v;if(mEl&&document.activeElement!==mEl)mEl.value=v;if(sEl)sEl.value=v;drawGradeWheels(w)};
    if(mEl){mEl.addEventListener('input',()=>{if(!needBase())return;const v=parseFloat(mEl.value);if(isFinite(v)){G()[w].m=Math.max(-1,Math.min(1,v));if(sEl)sEl.value=G()[w].m;drawGradeWheels(w);gradePrevSoon()}});
      mEl.addEventListener('change',()=>{syncGradeUI();cancelGradePreview();try{FX().gradeCommit()}catch(e){}})}
    if(sEl){sEl.addEventListener('input',()=>{if(!needBase())return;G()[w].m=+sEl.value;if(mEl&&document.activeElement!==mEl)mEl.value=+sEl.value;drawGradeWheels(w);gradePrevSoon()});
      sEl.addEventListener('change',()=>{syncGradeUI();cancelGradePreview();try{FX().gradeCommit()}catch(e){}})}
    host.querySelector('#gReset-'+w).onclick=()=>{cancelGradePreview();try{FX().gradeResetWheel(w)}catch(e){}syncGradeUI()};
  }
  host.querySelector('#gResetAll').onclick=()=>{cancelGradePreview();try{FX().gradeResetAll()}catch(e){}syncGradeUI()};
  drawGradeWheels();
}
function syncGradeUI(force){
  const host=$('#gradeEl');if(!host||!host.dataset.built)return;
  let G;try{G=FX().gradeState()}catch(e){return}
  const set=(id,v)=>{const el=host.querySelector('#'+id);if(el&&(force||document.activeElement!==el))el.value=v};
  set('gTemp',G.temp);set('gTint',G.tint);set('gCont',G.contrast);set('gPivot',G.pivot);
  set('gBoost',G.boost);set('gShadow',G.shadow);set('gHigh',G.high);
  set('gSat',G.sat);set('gHue',G.hue);set('gLum',G.lum);
  for(const w of ['lift','gamma','gain','offset']){set('gM-'+w,G[w].m);const s=host.querySelector('#gS-'+w);if(s&&(force||document.activeElement!==s))s.value=G[w].m}
  drawGradeWheels();
}
function buildAdjustPanel(){
  const adj=[['Bright','Adjust'],['HSL','Adjust'],['Levels','Adjust'],['Curves','Adjust'],['Invert','Adjust'],['Gray','Adjust'],['Blur','Filter'],['Sharp','Filter'],['Noise','Filter'],['Pixel','Filter'],['Vig','Filter']];
  const ac=$('#adjustBtnsCtn');ac.innerHTML='';
  const map={Bright:()=>window.SupAdjust.dialog('brightness'),HSL:()=>window.SupAdjust.dialog('huesat'),Levels:modalLevels,Curves:modalCurves,Invert:()=>window.SupAdjust.dialog('invert'),Gray:()=>window.SupAdjust.dialog('bw')};
  Object.keys(map).forEach(k=>{const b=document.createElement('button');b.className='iconBtn';b.textContent=k;b.onclick=map[k];ac.appendChild(b)});
  const fc=$('#filterBtnsCtn');fc.innerHTML='';
  const go=(k)=>()=>window.SupFilters.open(k),fm={Blur:go('gaussianBlur'),Sharp:go('sharpen'),Noise:go('noise'),Pixel:go('pixelate'),Vig:go('vignette'),Emboss:go('emboss'),Edges:go('edgeDetect')};
  Object.keys(fm).forEach(k=>{const b=document.createElement('button');b.className='iconBtn';b.textContent=k;b.onclick=fm[k];fc.appendChild(b)});
  $('#qApplyBtn').onclick=()=>{const b=+$('#qBright').value,c=+$('#qContrast').value,s=+$('#qSat').value,t=+$('#qTemp').value;
    if(!needLeaf('Quick adjust'))return;
    FX().guarded(()=>{const q=FX().targetCtx(),ctx=q.ctx,img=ctx.getImageData(0,0,q.canvas.width,q.canvas.height),d=img.data;
    const cf=(1+Math.tan((c/100*Math.PI)/4));
    for(let p=0;p<d.length;p+=4){let r=d[p]*cf+b*1.28+c*.64,g=d[p+1]*cf+b*1.28+c*.64,bl=d[p+2]*cf+b*1.28+c*.64;
      // sat approx
      const avg=(r+g+bl)/3;const f=1+s/100;r=avg+(r-avg)*f;g=avg+(g-avg)*f;bl=avg+(bl-avg)*f;
      r+=t*1.1;bl-=t*1.1;
      d[p]=r;d[p+1]=g;d[p+2]=bl}
    ctx.putImageData(img,0,0);C().pushHistory('Quick adjust')});
  };
  $('#qResetBtn').onclick=()=>{['qBright','qContrast','qSat','qTemp'].forEach(id=>$('#'+id).value=0)};
}

// ---------- backup helpers for live modals ----------
/* A dialog that shows its effect live works on the layer itself but records nothing: OK puts the layer back and applies
   the effect once (one undo step), anything else puts it back and leaves no trace. */
function backupLayer(){const L=C().getActive();if(!L||(C().isGroup(L)&&!L.mask))return null;return {id:L.id,canvas:L.canvas?C().snapCanvas(L.canvas):null,mask:L.mask?C().snapCanvas(L.mask):null,fmask:L.fmask?C().snapCanvas(L.fmask):null,x:L.x,y:L.y,rot:L.rot,pristine:L.pristine,textSpec:L.textSpec,vector:L.vector,fillSpec:L.fillSpec,frame:L.frame?Object.assign({},L.frame):null,layers:S().layers.slice(),active:S().activeId,target:S().paintingTarget}}
// pixel-op guard: folders hold no pixels — point the user at a leaf instead
function needLeaf(action){
  const L=C().getActive();if(!L){C().toast('No layer');return null}
  if(C().isGroup(L)&&!(S().paintingTarget==='mask'&&L.mask)){C().toast((action||'That')+' works on layers — select a layer inside the folder');return null}
  const lk=window.SupTools&&window.SupTools.lockedOf?window.SupTools.lockedOf(L):L.locked?L:null;if(lk){C().toast('“'+lk.name+'” is locked — click its lock to edit it');return null}
  return L}
function restoreBackup(bk,quiet){
  if(!bk)return;if(S().layers.length!==bk.layers.length||S().activeId!==bk.active){S().layers=bk.layers.slice();S().activeId=bk.active}
  const L=C().findItem(bk.id);if(!L)return;if(bk.canvas)L.canvas=C().cloneCanvas(bk.canvas);L.mask=bk.mask?C().cloneCanvas(bk.mask):null;if(bk.fmask)L.fmask=C().cloneCanvas(bk.fmask);
  if(bk.canvas)for(const k of ['x','y','rot','pristine','textSpec','vector','fillSpec'])L[k]=bk[k];if(bk.frame)L.frame=Object.assign({},bk.frame);S().paintingTarget=bk.target;
  if(!quiet)C().render()}
/* build(host, update) makes the controls and calls update() when a value changes; apply() runs the effect. */
/* raw: the window edits settings instead of pixels, so there is nothing to put back: apply(shown) redraws, done(ok) keeps or drops the change */
function previewDialog(o){
  if(!o.raw&&!needLeaf(o.title))return null;const bk=o.raw?null:backupLayer();let open=true,raf=0;
  if(o.preview!==false)pvNext=true;
  const box=openModal(`<h2>${o.title}</h2>${o.intro?`<p style="color:var(--x999999,#999999)">${o.intro}</p>`:''}<div class="pdBody"></div><div class="btnRow"><label class="pdPrev"><input type="checkbox" checked> Preview</label><span style="flex:1"></span><button class="btn" id="mCancel">${T('Cancel')}</button><button class="btn primary" id="mOk">${o.ok||T('Apply')}</button></div>`);
  if(o.wide)box.classList.add('wide');const show=box.querySelector('.pdPrev input');
  const run=()=>{raf=0;if(!open)return;if(o.raw){try{o.apply(show.checked)}catch(e){console.warn(e)}return}C().hold(true);try{restoreBackup(bk,true);if(show.checked){C().beginPreview();o.apply(true)}}catch(e){console.warn(e)}finally{C().hold(false)}C().render()};
  const update=()=>{if(open&&!raf)raf=requestAnimationFrame(run)};show.onchange=update;
  const end=(ok)=>{
    if(!open)return;open=false;if(raf)cancelAnimationFrame(raf);modalDismiss=null;closeModal();if(o.raw){try{o.done(ok)}catch(e){console.warn(e)}return}
    C().hold(true);try{restoreBackup(bk,true);const base=C().findItem(bk.id),v0=base&&C().verOf(base.canvas);if(ok){C().beginPreview();const r=o.apply(false);const l=C().endPreview();if(r!==false){const now=C().findItem(bk.id);if(now&&now.canvas&&C().verOf(now.canvas)!==v0)C().rebakePristine(now);C().pushHistory(o.label||l||o.title)}}else C().endPreview()}
    catch(e){console.warn(e);C().endPreview();C().toast('That didn’t work on this layer')}finally{C().hold(false)}
    C().render();refreshLayersUI()};
  modalDismiss=()=>end(false);box.querySelector('#mCancel').onclick=()=>end(false);box.querySelector('#mOk').onclick=()=>end(true);
  o.build(box.querySelector('.pdBody'),update,box);if(o.start!==false)update();return {box,update,end};
}
function modalLevels(){window.SupAdjust.dialog('levels')}
function modalCurves(){window.SupAdjust.dialog('curves')}

// ---------- Inspector (Resolve-style) ----------
let inspTab='tools',inspSub='controls',inspSig='__init__';
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TOOL_DEFAULTS={
  brush:{size:40,hardness:100,opacity:100,flow:100,spacing:15},
  eraser:{size:60,hardness:100,opacity:100},
  bgerase:{size:70,tol:70},
  clone:{size:60,hardness:80,opacity:100},healBrush:{size:60,hardness:70,aligned:true,sample:'current',mode:'source-over',diffusion:5},patchTool:{use:'source',diffusion:5,opacity:100},
  blur:{size:40,strength:50},smudge:{size:40,strength:60},dodgeBurn:{size:80,exposure:30},
  shape:{strokeW:4,outline:false},text:{size:72,leading:1.2,tracking:0},
  outline:{size:14,color:'#ffffff',position:'outside',opacity:100},
};
function inspectorSig(){const L=C().getActive();return S().tool+'|'+(L&&L.mods?L.mods.map(m=>m.id+(m.on===false?'0':'1')).join(','):'')+'|'+(L?L.id+'~'+L.name+'~'+(L.x||0)+','+(L.y||0)+'~'+L.opacity+'~'+(L.fill==null?1:L.fill)+'~'+(L.rot||0)+'~'+L.blend+'~'+L.visible+'~'+L.locked+'~'+(L.fx?JSON.stringify(window.SupStyle?window.SupStyle.normFx(L.fx):L.fx):'')+'~'+(L.vector&&window.SupVector?JSON.stringify(window.SupVector.outlineOf(L)):'')+'~'+(L.maskDensity==null?100:L.maskDensity)+':'+(L.maskFeather||0)+':'+(L.maskView?1:0):'-')+'|'+S().layers.length+'|'+inspTab+'|'+inspSub+'|'+S().paintingTarget+'|'+S().fore+'|'+S().grid}
function inspRow(label,inner,key){
  return `<div class="inspRow" data-k="${key||''}"><label>${label}</label>${inner}</div>`;
}
function inspSlider(label,min,max,step,val,ns){
  // DaVinci-style: drag the label to scrub (no bar), edit the number directly (math OK), diamond resets
  return inspRow(`<span class="scr" data-insps="${ns}" data-min="${min}" data-max="${max}" data-step="${step}">${label}</span>`,`<input type="number" data-inspn="${ns}" min="${min}" max="${max}" step="${step}" value="${val}" title="Drag label ←/→ or type math"><button class="dia" data-reset="${ns}" title="Reset" aria-label="Reset">${ico('diamond')}</button>`,ns);
}
const PUSHES={'layer.x':'Move','layer.y':'Move','layer.opacity':'Layer opacity','layer.fill':'Layer fill','mask.density':'Mask density','mask.feather':'Mask feather'};
function inspPush(ns){const T0=window.SupText;if(ns.startsWith('text.')&&(T0.active()||!((C().getActive()||{}).textSpec)))return;const l=PUSHES[ns]||(ns.startsWith('outline.')?'Outline':ns.startsWith('fx.')?'Layer effects':ns.startsWith('text.')?'Text style':'');if(l)C().pushMerged(l,700)}
// the quick shadow / glow / stroke sliders change only the size of that one effect and keep the rest of its settings
function quickFx(L,k,v){if(!L||C().isGroup(L)||L.adj)return;const f=window.SupStyle.normFx(L.fx),o=f[k==='glow'?'outerGlow':k];if(!o)return;if(v>0){if(!o.on&&k==='shadow')o.distance=Math.round(v/2);o.on=true;o.size=v}else o.on=false;L.fx=f}
function setBlendNow(v){const T=xfTargets().filter(L=>!L.locked);if(!T.length){C().toast('That layer is locked');return}for(const L of T)window.SupLayers.setBlend(L,v);C().pushHistory('Blend mode');C().render();refreshLayersUI();refreshInspector()}
function inspGet(ns){
  const [g,k]=ns.split('.');
  if(g==='lasso'&&k==='sm')return S().lassoSmooth??45;
  if(g==='lasso'&&k==='density')return S().lassoDensity??35;
  if(g==='brush'&&(k==='smooth'))return S().brushSmooth??35;
  if(g==='layer'){const L=C().getActive();if(!L)return 0;if(k==='x')return L.x||0;if(k==='y')return L.y||0;if(k==='opacity')return Math.round((L.opacity==null?1:L.opacity)*100);if(k==='fill')return Math.round((L.fill==null?1:L.fill)*100);return 0}
  if(g==='mask'){const L=C().getActive();if(!L||!L.mask)return 0;if(k==='density')return (L.maskDensity==null?100:L.maskDensity);if(k==='feather')return L.maskFeather||0;return 0}
  if(g==='outline'){const O=S().outline||{};if(k==='size')return O.size??14;if(k==='op'||k==='opacity')return O.opacity??100;return 0}
  if(g==='text')return window.SupText.now()[k]??0;
  const o=S()[g];if(!o)return 0;
  const map={hard:'hardness',op:'opacity',str:'strength',exp:'exposure',w:'strokeW',tol:'tol'};
  return o[map[k]||k]??0;
}
function inspSet(ns,val){
  const [g,k]=ns.split('.');
  if(g==='lasso'&&k==='sm'){S().lassoSmooth=Math.max(0,Math.min(100,val));buildOptions();return}
  if(g==='lasso'&&k==='density'){S().lassoDensity=Math.max(0,Math.min(100,val));buildOptions();return}
  if(g==='brush'&&k==='smooth'){S().brushSmooth=Math.max(0,Math.min(100,val));buildOptions();return}
  if(g==='sel'&&k==='feather'){S().feather=Math.max(0,val);C().render();buildOptions();return}
  if(g==='fill'&&k==='tol'){S().fillTol=Math.max(0,val);buildOptions();return}
  if(g==='wand'&&k==='tol'){S().wandTol=Math.max(0,val);buildOptions();return}
  if(g==='outline'){const O=S().outline||(S().outline={size:14,color:'#ffffff',position:'outside',opacity:100});if(k==='size')O.size=Math.max(1,Math.min(120,val));else if(k==='op'||k==='opacity')O.opacity=Math.max(0,Math.min(100,val));try{window.SupTools?.outlineApply?.(C().getActive(),false)}catch(e){}C().render();buildOptions();return}
  if(g==='fx'){const L=C().getActive();if(L){quickFx(L,k,+val);C().render()}return}
  if(g==='layer'){const L=C().getActive();if(!L)return;if(k==='x')C().shiftLayer(L,Math.round(val)-(L.x||0),0);else if(k==='y')C().shiftLayer(L,0,Math.round(val)-(L.y||0));else if(k==='opacity')L.opacity=Math.max(0,Math.min(1,val/100));else if(k==='fill'){L.fill=Math.max(0,Math.min(1,val/100));if(L._style)delete L._style}if(k==='fill'||k==='opacity'){/* live, no history until scrub release */}C().render();refreshLayersUI();return}
  if(g==='mask'){const L=C().getActive();if(!L||!L.mask)return;if(k==='density')L.maskDensity=Math.max(0,Math.min(100,val));else if(k==='feather')L.maskFeather=Math.max(0,Math.min(60,val));if(L._style)delete L._style;C().render();refreshLayersUI();return}
  if(g==='text'){window.SupText.style({[k]:+val},true);return}
  const o=S()[g];if(!o)return;
  const map={hard:'hardness',op:'opacity',str:'strength',exp:'exposure',w:'strokeW'};
  const key=map[k]||k;o[key]=+val;C().render();
  if(g==='brush'||g==='eraser'||g==='bgerase'||g==='clone'||g==='blur'||g==='smudge'||g==='dodgeBurn'||g==='shape'||g==='healBrush'||g==='patchTool')buildOptions();
}
function inspReset(ns){
  const [g,k]=ns.split('.');
  if(g==='outline'){S().outline={size:14,color:'#ffffff',position:'outside',opacity:100};try{window.SupTools?.outlineApply?.(C().getActive(),true)}catch(e){}buildOptions();refreshInspector();return}
  if(g==='brush'&&k==='smooth'){S().brushSmooth=35;S().brushSmoothOn=true;buildOptions();refreshInspector();C().render();return}
  if(g==='lasso'&&k==='sm'){S().lassoSmooth=45;S().lassoSmoothOn=true;buildOptions();refreshInspector();C().render();return}
  if(g==='lasso'&&k==='density'){S().lassoDensity=35;buildOptions();refreshInspector();return}
  if(g==='sel'){S().feather=0;buildOptions();refreshInspector();return}
  if(g==='fill'){S().fillTol=32;buildOptions();refreshInspector();return}
  if(g==='wand'){S().wandTol=32;buildOptions();refreshInspector();return}
  if(g==='layer'){const L=C().getActive();if(!L)return;if(k==='x'||k==='y'){C().shiftLayer(L,k==='x'?-(L.x||0):0,k==='y'?-(L.y||0):0);C().pushHistory('Reset position');C().render();refreshLayersUI();refreshInspector()}return}
  const d=TOOL_DEFAULTS[g];if(!d)return;
  const map={hard:'hardness',op:'opacity',str:'strength',exp:'exposure',w:'strokeW'};
  const key=map[k]||k;
  if(d[key]!==undefined){S()[g][key]=d[key];buildOptions();refreshInspector();C().render()}
}
/* the outline of a shape that is already drawn: on or off, color, width */
function shapeOutlineRows(L,head){
  const o=window.SupVector&&window.SupVector.outlineOf(L);if(!o)return '';
  return (head?`<div class="inspSec">Selected shape: <span class="inspNm">${esc(L.name)}</span></div>`:'')+inspRow('Outline',`<input type="checkbox" id="inspShOut" aria-label="Outline" ${o.on?'checked':''}>${o.on?`<input type="color" id="inspShCol" value="${o.color}" style="flex:1;height:26px;min-width:30px" title="Outline color" aria-label="Outline color"><input type="number" id="inspShW" min="1" max="400" step="0.5" value="${o.width}" style="width:56px" title="Width in pixels" aria-label="Outline width">`:''}`,'shape.outline')}
function wireShapeOutline(host){
  const set=(v,live)=>{window.SupVector.setOutline(C().getActive(),v,live);if(!live){refreshLayersUI();refreshInspector()}},q=(s)=>host.querySelector(s),a=q('#inspShOut'),c=q('#inspShCol'),w=q('#inspShW');
  if(a)a.onchange=()=>set({on:a.checked});if(c){c.oninput=()=>set({color:c.value},true);c.onchange=()=>set({color:c.value})}if(w)w.onchange=()=>set({width:Math.max(1,+w.value||1)})}
function toolControlRows(t){
  try{if(window.SupPro&&window.SupPro.inspectorHTML){const ph=window.SupPro.inspectorHTML(t);if(ph!=null)return ph}}catch(e){console.warn(e)}
  const R=[];
  if(t==='brush'){R.push(inspSlider('Smoothing',0,100,1,S().brushSmooth??35,'brush.smooth'),inspRow('Stabilizer',`<label class="inspCheck" style="margin:0"><input type="checkbox" id="inspBrushSmOn" ${S().brushSmoothOn===false?'':'checked'}> <span id="inspBrushSmState">${S().brushSmoothOn===false?'Disabled':'Enabled'}</span></label>`,'brush.on'))}
  const B=S().brush,E=S().eraser,BG=S().bgerase||(S().bgerase={size:70,tol:70});
  if(t==='brush'){R.push(inspSlider('Size',1,400,1,B.size,'brush.size'),inspSlider('Hardness',0,100,1,B.hardness,'brush.hard'),inspSlider('Opacity',1,100,1,B.opacity,'brush.op'),inspSlider('Flow',1,100,1,B.flow,'brush.flow'),inspSlider('Spacing',1,200,1,B.spacing,'brush.spacing'))}
  else if(t==='eraser'){R.push(inspSlider('Size',1,400,1,E.size,'eraser.size'),inspSlider('Hardness',0,100,1,E.hardness,'eraser.hard'),inspSlider('Opacity',1,100,1,E.opacity,'eraser.op'))}
  else if(t==='bgerase'){R.push(inspSlider('Size',4,300,1,BG.size,'bgerase.size'),inspSlider('Tolerance',4,200,1,BG.tol,'bgerase.tol'))}
  else if(t==='clone'){R.push(inspSlider('Size',4,300,1,S().clone.size,'clone.size'),inspSlider('Opacity',1,100,1,S().clone.opacity,'clone.op'));
    R.push(`<div class="inspHint">${S().clone.src?`Source @ ${Math.round(S().clone.src.x)}, ${Math.round(S().clone.src.y)}`:'Alt-click canvas to set source'}</div>`)}
  else if(t==='sharpen'||t==='dodge'||t==='burn'||t==='sponge'){const o=brushOf(t)(),g=t==='dodge'||t==='burn'?'dodgeBurn':t,k=t==='sharpen'?['strength','Strength']:t==='sponge'?['strength','Flow']:['exposure','Exposure'];R.push(inspSlider('Size',4,500,1,o.size,g+'.size'),inspSlider(k[1],1,100,1,o[k[0]],g+'.'+k[0]))}
  else if(t==='healbrush'){const o=brushOf(t)();R.push(inspSlider('Size',4,500,1,o.size,'healBrush.size'),inspSlider('Hardness',0,100,1,o.hardness,'healBrush.hard'),inspSlider('Diffusion',1,7,1,o.diffusion,'healBrush.diffusion'),`<div class="inspHint">${o.src?`Source @ ${Math.round(o.src.x)}, ${Math.round(o.src.y)}`:'Alt-click a clean spot to copy from'}</div>`)}
  else if(t==='patch'){const o=window.SupHeal.pat();R.push(inspSlider('Opacity',1,100,1,o.opacity,'patchTool.op'),inspSlider('Diffusion',1,7,1,o.diffusion,'patchTool.diffusion'))}
  else if(t==='blur'){R.push(inspSlider('Size',4,300,1,S().blur.size,'blur.size'),inspSlider('Strength',1,100,1,S().blur.strength,'blur.str'))}
  else if(t==='smudge'){R.push(inspSlider('Size',4,300,1,S().smudge.size,'smudge.size'),inspSlider('Strength',1,100,1,S().smudge.strength,'smudge.str'))}
  else if(t==='fill'){R.push(inspSlider('Tolerance',0,200,1,S().fillTol,'fill.tol'))}
  else if(t==='gradient'){R.push(inspRow('Color 1',`<input type="color" data-inspc="gradient.c1" value="${S().gradient.c1}" style="flex:1;height:26px">`,'gradient.c1'),inspRow('Color 2',`<input type="color" data-inspc="gradient.c2" value="${S().gradient.c2}" style="flex:1;height:26px">`,'gradient.c2'),inspRow('Type',`<select data-inspc="gradient.type"><option value="linear"${S().gradient.type==='linear'?' selected':''}>Linear</option><option value="radial"${S().gradient.type==='radial'?' selected':''}>Radial</option></select>`,'gradient.type'))}
  else if(t==='wand'){R.push(inspSlider('Tolerance',0,200,1,S().wandTol,'wand.tol'),inspRow('Auto',`<label class="inspCheck" style="margin:0"><input type="checkbox" id="inspAutoXf" ${S().autoXform===false?'':'checked'}> Transform on click</label>`,'sel.auto'),inspRow('Selection',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspSelXform2" style="flex:1">${ico('maximize-2')}<span>Transform</span></button><button class="iconBtn" id="inspSelClear2" style="flex:1">Clear</button></div>`,'sel.xf2'))}
  else if(t==='rectsel'||t==='ellipsesel'){R.push(inspSlider('Feather',0,40,1,S().feather,'sel.feather'),inspRow('Auto',`<label class="inspCheck" style="margin:0"><input type="checkbox" id="inspAutoXf" ${S().autoXform===false?'':'checked'}> Transform on release</label>`,'sel.auto'),inspRow('Selection',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspSelXform2" style="flex:1">${ico('maximize-2')}<span>Transform</span></button><button class="iconBtn" id="inspSelClear2" style="flex:1">Clear</button></div>`,'sel.xf2'),`<div class="inspHint">Release drops into Transform — drag to move, handles scale.<br>Enter commits · Esc cancels.</div>`)}
  else if(t==='lasso'){R.push(inspSlider('Feather',0,40,1,S().feather,'sel.feather'),inspSlider('Smooth',0,100,1,S().lassoSmooth??45,'lasso.sm'),inspSlider('Density',0,100,1,S().lassoDensity??35,'lasso.density'),inspRow('Stabilizer',`<label class="inspCheck" style="margin:0"><input type="checkbox" id="inspLassoOn" ${S().lassoSmoothOn===false?'':'checked'}> <span id="inspLassoState">${S().lassoSmoothOn===false?'Disabled':'Enabled'}</span></label>`,'lasso.on'),inspRow('Auto',`<label class="inspCheck" style="margin:0"><input type="checkbox" id="inspAutoXf" ${S().autoXform===false?'':'checked'}> Transform on release</label>`,'sel.auto'),inspRow('Lasso',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspLassoEdit" style="flex:1">${ico('pencil')}<span>Points</span></button><button class="iconBtn" id="inspLassoXform" style="flex:1">Transform</button></div>`,'lasso.xf'))}
  else if(t==='text'){const T0=window.SupText?window.SupText.now():S().text;
    R.push(`<div class="inspSec">${T('Character')}</div>`);
    R.push(inspRow('Font',`<select data-inspc="text.font" style="flex:1;min-width:0">${textFontOptions(T0.font)}</select>`,'text.font'));
    R.push(inspSlider('Size px',4,600,1,T0.size,'text.size'));
    R.push(inspRow('Color',`<input type="color" data-inspc="text.color" value="${T0.color}" style="flex:1;height:26px">`,'text.color'));
    R.push(`<div class="inspRow" data-k="text.style"><label>Style</label><div style="display:flex;gap:4px"><button class="iconBtn tgB${T0.bold?' on':''}" data-tgl="bold" title="Bold" style="font-weight:700">B</button><button class="iconBtn tgB${T0.italic?' on':''}" data-tgl="italic" title="Italic" style="font-style:italic">I</button><button class="iconBtn tgB${T0.underline?' on':''}" data-tgl="underline" title="Underline" style="text-decoration:underline">U</button></div></div>`);
    R.push(inspSlider('Leading',0.5,4,0.05,T0.leading??1.2,'text.leading'));
    R.push(inspSlider('Tracking',-20,100,0.5,T0.tracking??0,'text.tracking'));
    R.push(inspSlider('W scale %',10,400,1,T0.scaleX??100,'text.scaleX')+inspSlider('H scale %',10,400,1,T0.scaleY??100,'text.scaleY'));
    R.push(inspSlider('Baseline px',-500,500,1,T0.baseline??0,'text.baseline'));
    R.push(inspSlider('Stroke px',0,60,1,T0.stroke??0,'text.stroke'));
    R.push(inspRow('Stroke col',`<input type="color" data-inspc="text.strokeColor" value="${T0.strokeColor||'#000000'}" style="flex:1;height:26px">`,'text.strokeColor'));
    R.push(inspRow('Backdrop',`<input type="color" data-inspc="text.bg" value="${T0.bg||'#ffffff'}" style="flex:1;height:26px" title="enable with fill checkbox"><label style="margin-left:6px"><input type="checkbox" data-tglbg ${T0.bg?'checked':''}> fill</label>`,'text.bg'));
    R.push(`<div class="inspSec">${T('Paragraph')}</div>`);
    const al=T0.align||'left';
    R.push(`<div class="inspRow" data-k="text.align"><label>Align</label><div style="display:flex;gap:4px">${[['left',ico('align-left')],['center',ico('align-center')],['right',ico('align-right')],['justify',ico('align-justify')]].map(([v,ic])=>`<button class="iconBtn tgB${al===v?' on':''}" data-align="${v}" title="${v}">${ic}</button>`).join('')}</div></div>`);
    R.push(inspSlider('Box width px',0,8000,10,T0.boxW??0,'text.boxW'));
    R.push(inspSlider('Indent px',0,1000,1,T0.indent??0,'text.indent'));
    R.push(inspSlider('Space before',0,500,1,T0.spaceBefore??0,'text.spaceBefore')+inspSlider('after',0,500,1,T0.spaceAfter??0,'text.spaceAfter'));
    R.push(`<div class="inspCheck"><label><input type="checkbox" data-tglhy ${T0.hyphenate?'checked':''}> Hyphenate long words</label></div>`);
  }
  else if(t==='shape'){R.push(inspRow('Shape',`<select data-inspc="shape.kind">${[['rect','Rectangle'],['ellipse','Ellipse'],['line','Line'],['polygon','Polygon'],['star','Star'],...(window.SupShapeLib?[['lib','Library shape']]:[])].map(s=>`<option value="${s[0]}"${S().shape.shape===s[0]?' selected':''}>${s[1]}</option>`).join('')}</select>`,'shape.kind'),inspRow('Fill',`<input type="color" data-inspc="shape.fill" value="${S().shape.fill}" style="flex:1;height:26px">`,'shape.fill'));if(S().shape.outline||S().shape.shape==='line')R.push(inspSlider(S().shape.shape==='line'?'Thickness':'Outline width',1,40,1,S().shape.strokeW,'shape.w'));R.push(shapeOutlineRows(C().getActive(),true))}
  else if(t==='outline'){const O=S().outline||{size:14,color:'#ffffff',position:'outside',opacity:100};
    R.push(inspSlider('Size px',1,120,1,O.size,'outline.size'),inspSlider('Opacity %',0,100,1,O.opacity,'outline.op'));
    R.push(inspRow('Color',`<input type="color" data-inspc="outline.color" value="${O.color}" style="flex:1;height:26px">`,'outline.color'));
    R.push(inspRow('Position',`<select data-inspc="outline.position" style="flex:1"><option value="outside"${O.position==='outside'?' selected':''}>Outside</option><option value="center"${O.position==='center'?' selected':''}>Center</option><option value="inside"${O.position==='inside'?' selected':''}>Inside</option></select>`,'outline.position'));
    R.push(inspRow('Outline',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspOutlineClear" style="flex:1">Clear outline</button></div>`,'outline.clear'));
    R.push(`<div class="inspHint">Click the canvas to outline any drawing.<br>The outline is live fx — it follows the layer when you move, scale or rotate it.</div>`)}
  else if(t==='move'){R.push(inspRow('Selection',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspSelXform2" style="flex:1">${ico('maximize-2')}<span>Transform</span></button></div>`,'sel.xf2'),`<div class="inspHint">Drag inside the selection to move it.<br>Drag outside to move the whole layer.<br>F scales the selection.</div>`)}
  else if(t==='rotate'){R.push(`<div class="inspHint">Drag the canvas to rotate the active layer (non-destructive).<br>Angle in the options bar · Reset returns to 0° · baked on merge/flatten.</div>`)}
  else if(t==='transform'){R.push(inspRow('Selection',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspMoveTool" style="flex:1">V Move</button></div>`,'sel.mv'),`<div class="inspHint">Drag corners/edges to scale, inside to move.<br>Enter commits + clears the selection · Esc keeps it.<br>Commit hands your previous tool back.</div>`)}
  else if(t==='crop'){R.push(`<div class="inspHint">Drag across the part to keep, or pull the handles. Drag inside the box to move it.<br>Enter crops, Esc starts over.</div>`)}
  else if(t==='eyedropper'){R.push(`<div class="inspHint">Click to sample foreground.<br>Alt-click samples background.</div>`)}
  else{R.push(`<div class="inspHint">${t==='hand'?'Drag to pan (or hold Space).':'Scroll or +/- to zoom.'}</div>`)}
  return R.join('');
}
const inspPart=()=>inspTab==='modifiers'?'modifiers':inspSub,toolTitle=()=>{const t=TOOLS.find(x=>x.id===S().tool),L=C().getActive(),p=inspPart();return p==='controls'?T((t||{name:S().tool}).name)+(S().paintingTarget==='mask'?' · mask':''):p==='settings'?T('Canvas'):L?L.name:T('No layer')};
/* tools without settings of their own show the layer they work on */
const bareTool=()=>['move','hand','zoom','rotate','transform','eyedropper','crop'].includes(S().tool);
/* what stands in the bar at the top is not shown a second time at the side */
const TWIN={'brush.smooth':'#optSmooth','brush.on':'#optSmoothOn','fill.tol':'[data-n=fillTol]','wand.tol':'[data-n=wandTol]','sel.feather':'[data-n=feather]','lasso.sm':'#optLassoSm','lasso.on':'#optLassoSmOn','lasso.density':'[data-n=lassoDensity]','sel.xf2':'#selXformBtn','sel.xf':'#selXformBtn','gradient.c1':'#gC1','gradient.c2':'#gC2','gradient.type':'#gType','shape.kind':'#shShape','shape.fill':'#shFill','outline.color':'#optOutlineCol','outline.position':'#optOutlinePos','text.font':'#txoFont','text.size':'#txoSize','text.color':'#txoCol','text.style':'.txT[data-t]','text.align':'.txT[data-al]'};
function dropTwins(host){const bar=$('#toolOptionsEl');if(!bar||getComputedStyle(bar).display==='none')return;const w=bar.getBoundingClientRect(),seen=(q)=>{const e=q&&bar.querySelector(q);if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.right<=w.right+2&&r.bottom<=w.bottom+2};for(const r of host.querySelectorAll('.inspRow[data-k]')){const k=r.dataset.k;if(k&&(seen(TWIN[k])||seen('[data-n="'+CSS.escape(k)+'"]')))r.remove()}}
function refreshInspector(){
  const host=$('#inspectorEl');if(!host)return;
  const L=C().getActive();
  const part=inspPart(),tb=(a,k,l,t)=>`<button class="${part===k?'active':''}" data-${a}="${k}" title="${t}">${T(l)}</button>`;
  let h=`<div class="inspTabs">${tb('isub','controls','Tool','More settings of the tool in your hand')}${tb('isub','image','Layer','Place, size and mask of the active layer')}${tb('itab','modifiers','Modifiers','Changes that stay editable, stacked on the active layer')}${tb('isub','settings','Canvas','Grid, guides and other settings of the document')}<button class="inspIconBtn" data-iact="reset" title="Set this tool back to its usual settings" aria-label="Reset this tool">${ico('rotate-ccw')}</button></div>`;
  if(inspTab==='modifiers'){
    h+=`<div class="inspSec">Layer FX — ${L?L.name:'—'}</div>`;
    if(L){let names=[];try{if(window.SupStyle&&window.SupStyle.enabledList)names=window.SupStyle.enabledList(L.fx)}catch(e){}h+=`<div class="inspRow"><label>Effects</label><span style="color:var(--x9ab8ff,#9ab8ff)">${names.length?names.join(', '):'none'}</span><button class="iconBtn" id="inspFxOpen">Style…</button></div>`}
    else h+=`<div class="inspHint">No active layer</div>`;
    try{if(window.SupMods&&L)h+=window.SupMods.panelHTML(L)}catch(e){console.warn(e)}
    h+=`<div class="inspHint">Modifiers apply to the active layer only.</div>`;
  }else if(inspSub==='controls'&&!bareTool()){
    h+=toolControlRows(S().tool);
  }else if(inspSub==='image'||inspSub==='controls'){
    if(L){
      const isG=L.type==='group',below=document.body.classList.contains('lyDock')&&!document.body.classList.contains('lyFold');
      h+=`<div class="inspSec">${isG?'Folder':'Layer'}: <span class="inspNm">${esc(L.name)}</span></div>`;
      if(!below)h+=inspRow('Name',`<input type="text" id="inspName" value="${L.name.replace(/"/g,'&quot;')}" style="flex:1;background:var(--x0f0f13,#0f0f13);border:1px solid var(--line);color:var(--xffffff,#ffffff);border-radius:min(var(--rad,0px),6px);padding:5px;min-width:0">`,'name');
      try{if(L&&L.textSpec&&!isG)h+=inspRow('Text',`<div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspEditText" style="flex:1;padding:0 6px;white-space:nowrap">Edit text…</button><button class="iconBtn" id="inspWarp" style="flex:1;padding:0 6px;white-space:nowrap">Warp…</button></div>`,'edittext')}catch(e){}
      if(isG){let _nc=0;try{C().eachLeaf(L.children,()=>_nc++)}catch(e){}
        h+=inspRow('Contents',`<span style="color:var(--x999999,#999999)">${_nc} layer${_nc===1?'':'s'}${L.collapsed?' · collapsed':''}</span>`,'count');
      }else{
        const xy=(k)=>`<span class="scr" data-insps="layer.${k}" data-min="-8192" data-max="8192" data-step="1">${k.toUpperCase()}</span><input type="number" data-inspn="layer.${k}" min="-8192" max="8192" step="1" value="${Math.round(L[k]||0)}" style="width:20px;flex:1 1 20px;min-width:0" title="Drag the letter or type, sums work too">`;h+=inspRow('Position',xy('x')+xy('y'),'layer.xy');
        h+=inspRow('Size',`<span style="color:var(--x999999,#999999)">${L.canvas.width} × ${L.canvas.height}px</span>`,'size');
      }
      h+=shapeOutlineRows(L);
      if(!below)h+=inspSlider('Opacity',0,100,1,Math.round((L.opacity==null?1:L.opacity)*100),'layer.opacity');
      if(!isG&&!below)h+=inspSlider('Fill',0,100,1,Math.round((L.fill==null?1:L.fill)*100),'layer.fill');
      if(L.mask){
        h+=`<div class="inspSec">Mask</div>`;
        h+=inspSlider('Density',0,100,1,(L.maskDensity==null?100:L.maskDensity),'mask.density');
        h+=inspSlider('Feather',0,60,1,L.maskFeather||0,'mask.feather');
        h+=`<div class="inspRow"><label>Mask</label><div style="display:flex;gap:6px;flex:1"><button class="iconBtn" id="inspMaskProps" style="flex:1">Properties…</button><button class="iconBtn" id="inspMaskSel" style="flex:1" title="Load mask as selection">${ico('arrow-left-right')}<span>Selection</span></button></div></div>`;
      }
      if(!below)h+=inspRow('Blend',`<select id="inspBlend">${window.SupLayers.blendOptions(L)}</select>`,'blend');
      if(!below)h+=`<div class="inspCheck"><label><input type="checkbox" id="inspVis" ${L.visible?'checked':''}> Visible</label><label style="margin-left:12px"><input type="checkbox" id="inspLock" ${L.locked?'checked':''}> Locked</label></div>`;
      h+=`<div class="inspSec">Document</div>`;
      h+=inspRow('Canvas',`<span style="color:var(--x999999,#999999)">${S().docW} × ${S().docH}px · ${C().leafCount()} layer${C().leafCount()===1?'':'s'}</span>`,'doc');
    }else h+=`<div class="inspHint">No layers</div>`;
  }else{
    h+=`<div class="inspSec">Canvas</div>`;
    h+=`<div class="inspCheck"><label><input type="checkbox" id="inspGrid" ${S().grid?'checked':''}> Grid overlay</label></div>`;
    h+=inspRow('Guides',`<span style="color:var(--x999999,#999999)">${S().guides.length} guides</span><button class="iconBtn" id="inspGuideAdd">Add</button><button class="iconBtn" id="inspGuideClr">Clear</button>`,'guides');
    h+=`<div class="inspSec">Selection</div>`;
    h+=inspSlider('Feather',0,40,1,S().feather,'sel.feather');
    h+=inspRow('Fill tol',`<input type="number" data-inspn="fill.tol" min="0" max="200" value="${S().fillTol}" style="width:64px;background:var(--x0f0f13,#0f0f13);border:1px solid var(--line);color:var(--xffffff,#ffffff);border-radius:min(var(--rad,0px),6px);padding:5px">`,'fill.tol');
    h+=inspRow('Wand tol',`<input type="number" data-inspn="wand.tol" min="0" max="200" value="${S().wandTol}" style="width:64px;background:var(--x0f0f13,#0f0f13);border:1px solid var(--line);color:var(--xffffff,#ffffff);border-radius:min(var(--rad,0px),6px);padding:5px">`,'wand.tol');
    h+=`<div class="inspSec">History</div>`;
    h+=inspRow('States',`<span style="color:var(--x999999,#999999)">${S().hIndex+1} / ${S().history.length}</span><button class="iconBtn" id="inspHistClr">Clear</button>`,'hist');
    h+=`<div class="inspSec">Panels</div>`;
    h+=inspRow('Layout',`<button class="iconBtn" id="inspResetLayout">Reset layout</button>`,'layout');
  }
  host.innerHTML=h;if(part==='controls')dropTwins(host);
  inspSig=inspectorSig();try{window.SupDock&&window.SupDock.sync()}catch(e){}
  if(inspTab==='modifiers'){try{window.SupMods&&window.SupMods.wirePanel(host,L)}catch(e){console.warn(e)}}
  host.querySelectorAll('[data-itab]').forEach(b=>b.onclick=()=>{inspTab=b.dataset.itab;refreshInspector()});
  host.querySelectorAll('[data-isub]').forEach(b=>b.onclick=()=>{inspTab='tools';inspSub=b.dataset.isub;refreshInspector()});
  host.querySelectorAll('[data-iact]').forEach(b=>b.onclick=()=>{
    const a=b.dataset.iact;const A=C().getActive();
    if(a==='color'){document.querySelector('[data-pane="colorPaneEl"]')?.click()}
    else if(a==='lock'&&A){A.locked=!A.locked;C().pushHistory(A.locked?'Lock layer':'Unlock layer');refreshLayersUI();refreshInspector()}
    else if(a==='reset'){const own={healbrush:'healBrush',patch:'patchTool',dodge:'dodgeBurn',burn:'dodgeBurn'}[S().tool]||S().tool,d=TOOL_DEFAULTS[own];if(d&&S()[own])Object.assign(S()[own],JSON.parse(JSON.stringify(d)));if(S().tool==='outline'){try{window.SupTools?.outlineApply?.(C().getActive(),true)}catch(e){}}buildOptions();refreshInspector();C().toast('Tool reset')}
  });
  host.querySelectorAll('[data-insps]').forEach(lab=>{
    const ns=lab.dataset.insps,min=+lab.dataset.min,max=+lab.dataset.max;
    const push=PUSHES[ns]||(ns.startsWith('fx.')?'Layer effects':ns.startsWith('outline.')?'Outline':ns.startsWith('text.')&&(C().getActive()||{}).textSpec&&!window.SupText.active()?'Text style':null);
    bindScrub(lab,()=>inspGet(ns),(v)=>{inspSet(ns,Math.round(v*1000)/1000);const inp=host.querySelector('[data-inspn="'+ns+'"]');if(inp&&document.activeElement!==inp)inp.value=Math.round(v*1000)/1000;}, {min,max,per:(max-min)/250,push,reset:()=>inspReset(ns)});
  });
  host.querySelectorAll('[data-insp]:not([data-insps])').forEach(r=>{
    const ns=r.dataset.insp;
    if(ns.startsWith('fx.'))return; // bound by the FX binder below
    r.oninput=()=>{inspSet(ns,+r.value);const n=host.querySelector(`[data-inspn="${ns}"]`);if(n&&document.activeElement!==n)n.value=r.value};
    r.onchange=()=>inspPush(ns);
  });
  host.querySelectorAll('[data-inspn]').forEach(nn=>{
    nn.onchange=()=>{const v=+nn.value;if(isFinite(v)){inspSet(nn.dataset.inspn,v);inspPush(nn.dataset.inspn)}refreshInspector()};
  });
  host.querySelectorAll('[data-reset]').forEach(b=>b.onclick=()=>inspReset(b.dataset.reset));wireShapeOutline(host);
  host.querySelectorAll('[data-inspc]').forEach(c=>{
    if(c.dataset.inspc==='outline.color')c.onchange=()=>{outlineColorCommit();try{buildOptions()}catch(e){}};
    c.oninput=()=>{
      const [g,k]=c.dataset.inspc.split('.');
      if(g==='gradient'){S().gradient[k]=c.value}
      else if(g==='text'){window.SupText.style({[k]:c.value},c.type==='color');return}
      else if(g==='shape'){if(k==='kind')S().shape.shape=c.value;else S().shape[k]=c.value}
      else if(g==='outline'){outlineColorLive(c.value);return}
      buildOptions();
    };
  });
  const nb=host.querySelector('#inspBlend');if(nb)nb.onchange=()=>setBlendNow(nb.value);
  const nm=host.querySelector('#inspName');if(nm)nm.onchange=()=>{const A=C().getActive();if(A&&nm.value.trim()&&nm.value!==A.name){A.name=nm.value.trim().slice(0,120);C().pushHistory('Rename layer');refreshLayersUI()}refreshInspector()};
  const wt=host.querySelector('#inspWarp');if(wt)wt.onclick=()=>window.SupTextWarp.open();
  const et=host.querySelector('#inspEditText');if(et)et.onclick=()=>{try{editTextLayer()}catch(e){C().toast('Edit failed')}};
  const vs=host.querySelector('#inspVis');if(vs)vs.onchange=()=>{const A=C().getActive();if(A){A.visible=vs.checked;C().pushMerged('Layer visibility');C().render();refreshLayersUI()}};
  const lk=host.querySelector('#inspLock');if(lk)lk.onchange=()=>{const A=C().getActive();if(A){A.locked=lk.checked;C().pushHistory(A.locked?'Lock layer':'Unlock layer');refreshLayersUI()}};
  const bo=host.querySelector('#inspBrushSmOn');if(bo)bo.onchange=()=>{S().brushSmoothOn=bo.checked;const s=host.querySelector('#inspBrushSmState');if(s)s.textContent=bo.checked?'Enabled':'Disabled';buildOptions()};
  const lo=host.querySelector('#inspLassoOn');if(lo)lo.onchange=()=>{S().lassoSmoothOn=lo.checked;const s=host.querySelector('#inspLassoState');if(s)s.textContent=lo.checked?'Enabled':'Disabled';buildOptions()};
  const ax=host.querySelector('#inspAutoXf');if(ax)ax.onchange=()=>{S().autoXform=ax.checked;buildOptions()};
  const gr=host.querySelector('#inspGrid');if(gr)gr.onchange=()=>{S().grid=gr.checked;C().render()};
  const ga=host.querySelector('#inspGuideAdd');if(ga)ga.onclick=modalGuide;
  const lxf=host.querySelector('#inspLassoXform');if(lxf)lxf.onclick=()=>{try{window.SupXForm.open()}catch(e){C().toast('Transform failed')}};
  const sx2=host.querySelector('#inspSelXform2');if(sx2)sx2.onclick=()=>{try{window.SupTools.startTransform()}catch(e){C().toast('Transform failed')}};
  const sc2=host.querySelector('#inspSelClear2');if(sc2)sc2.onclick=()=>{C().selClear()};
  const mvT=host.querySelector('#inspMoveTool');if(mvT)mvT.onclick=()=>{try{if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit()}catch(e){}setTool('move')};
  const ocl=host.querySelector('#inspOutlineClear');if(ocl)ocl.onclick=()=>{try{window.SupTools.outlineClear(true)}catch(e){}buildOptions();refreshInspector()};
  const led=host.querySelector('#inspLassoEdit');if(led)led.onclick=()=>{try{window.SupLassoEdit.open()}catch(e){C().toast('Lasso edit failed')}};
  // text Character/Paragraph toggles
  host.querySelectorAll('[data-tgl]').forEach(b=>b.onclick=()=>{const k=b.dataset.tgl;window.SupText.style({[k]:!window.SupText.now()[k]});refreshInspector()});
  host.querySelectorAll('[data-align]').forEach(b=>b.onclick=()=>{window.SupText.style({align:b.dataset.align});refreshInspector()});
  host.querySelectorAll('[data-tglbg]').forEach(c=>c.onchange=()=>{window.SupText.style({bg:c.checked?(host.querySelector('[data-inspc="text.bg"]')||{}).value||'#ffffff':null});refreshInspector()});
  host.querySelectorAll('[data-tglhy]').forEach(c=>c.onchange=()=>{window.SupText.style({hyphenate:c.checked});refreshInspector()});
  const gc=host.querySelector('#inspGuideClr');if(gc)gc.onclick=()=>{if(S().guides.length){S().guides=[];pushGuides('Clear guides')}refreshInspector()};
  const hc=host.querySelector('#inspHistClr');if(hc)hc.onclick=()=>{const cur=S().history[S().hIndex];S().history=cur?[cur]:[];S().hIndex=S().history.length-1;refreshHistUI();refreshInspector()};
  const rl=host.querySelector('#inspResetLayout');if(rl)rl.onclick=resetLayout;
  const fxo=host.querySelector('#inspFxOpen');if(fxo)fxo.onclick=()=>{try{modalLayerStyle()}catch(e){C().toast('Layer Style failed')}};
  const mpr=host.querySelector('#inspMaskProps');if(mpr)mpr.onclick=()=>{try{modalMaskProps()}catch(e){C().toast('Mask properties failed')}};
  const msl=host.querySelector('#inspMaskSel');if(msl)msl.onclick=()=>C().selFromMask();
  // fx sliders (modifiers)
  host.querySelectorAll('[data-insp="fx.shadow"],[data-insp="fx.glow"],[data-insp="fx.stroke"]').forEach(r=>{
    r.oninput=()=>{const A=C().getActive();if(!A)return;const k=r.dataset.insp.split('.')[1];quickFx(A,k,+r.value);C().render();const n=host.querySelector(`[data-inspn="${r.dataset.insp}"]`);if(n)n.value=r.value};
    r.onchange=()=>{C().pushHistory('Layer effects');refreshLayersUI()};
  });
  host.querySelectorAll('[data-reset="fx.shadow"],[data-reset="fx.glow"],[data-reset="fx.stroke"]').forEach(b=>b.onclick=()=>{const A=C().getActive();if(A){quickFx(A,b.dataset.reset.split('.')[1],0);C().pushHistory('Layer effects');C().render();refreshLayersUI();refreshInspector()}});
}
function modalDuotone(){
  let a='#1a1a40',b='#ffd166';
  previewDialog({title:'Duotone gradient map',label:'Duotone',apply:()=>FX().duotone(a,b,'Duotone'),build:(h,up)=>{h.innerHTML=`<div class="frow"><label style="min-width:70px">Shadows</label><input type="color" id="duA" value="${a}"><label style="margin-left:8px">Highlights</label><input type="color" id="duB" value="${b}"></div>`;
    h.querySelector('#duA').oninput=e=>{a=e.target.value;up()};h.querySelector('#duB').oninput=e=>{b=e.target.value;up()}}});
}
// ---------- generic slider dialog ----------
/* rows of settings from a list: ranges, choices, ticks and colours; v holds the values, up() is called after every change */
function fieldRows(h,f,v,up){h.innerHTML='';
  for(const s of f){const row=document.createElement('div');row.className='fRow';const l=document.createElement('label');l.textContent=T(s.label);row.appendChild(l);const add=(e,wide)=>{e.setAttribute('aria-label',s.label);if(wide)e.classList.add('fWide');row.appendChild(e);return e};
    if(s.opts){const q=add(document.createElement('select'));for(const [val,lab] of s.opts){const o=document.createElement('option');o.value=val;o.textContent=T(lab);q.appendChild(o)}q.value=v[s.k];q.onchange=()=>{v[s.k]=q.value;up()}}
    else if(s.check){const q=add(document.createElement('input'),true);q.type='checkbox';q.style.justifySelf='start';q.checked=!!v[s.k];q.onchange=()=>{v[s.k]=q.checked;up()}}
    else if(s.color){const q=add(document.createElement('input'),true);q.type='color';q.value=v[s.k];q.oninput=()=>{v[s.k]=q.value;up()}}
    else{const r=add(document.createElement('input')),n=add(document.createElement('input'));r.type='range';n.type='number';for(const e of [r,n]){e.min=s.min;e.max=e===n?s.hard||s.max:s.max;e.step=s.step||1;e.value=v[s.k]}
      r.oninput=()=>{v[s.k]=+r.value;n.value=r.value;up()};n.oninput=()=>{if(n.value===''||!Number.isFinite(+n.value))return;v[s.k]=Math.max(s.min,Math.min(s.hard||s.max,+n.value));r.value=v[s.k];up()};n.onchange=()=>{n.value=v[s.k]};
      l.title='Double-click to go back to the start value';l.ondblclick=()=>{v[s.k]=s.val;r.value=n.value=s.val;up()}}
    h.appendChild(row)}}
function modalSliders(title,sliders,onInput,label,noLive){
  const vals={};sliders.forEach(s=>vals[s.k]=s.val);
  return previewDialog({title,label:label||title,start:noLive!=='final',preview:noLive!=='final',apply:(live)=>{if(live&&noLive==='final')return;return onInput(vals,null)},build:(h,up)=>{
    h.innerHTML='<div id="mSliders"></div>';const ctn=h.firstChild;
    sliders.forEach(s=>{
      const row=document.createElement('div');row.className='frow';row.innerHTML=`<label style="min-width:110px">${s.label}</label>`;
      if(s.opts){const q=document.createElement('select');q.style.flex='1';q.innerHTML=s.opts.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('');q.value=s.val;q.onchange=()=>{vals[s.k]=q.value;up()};row.appendChild(q);ctn.appendChild(row);return}
      const r=document.createElement('input');r.type='range';r.min=s.min;r.max=s.max;r.step=s.step||1;r.value=s.val;r.setAttribute('aria-label',s.label);
      const n=document.createElement('input');n.type='number';n.min=s.min;n.max=s.max;n.step=s.step||1;n.value=s.val;n.style.width='76px';n.setAttribute('aria-label',s.label);
      r.oninput=()=>{vals[s.k]=+r.value;n.value=r.value;up()};
      n.onchange=()=>{const v=Math.max(s.min,Math.min(s.hard||s.max,+n.value||0));vals[s.k]=v;n.value=v;r.value=v;up()};
      row.children[0].ondblclick=()=>{vals[s.k]=s.val;r.value=n.value=s.val;up()};
      row.appendChild(r);row.appendChild(n);ctn.appendChild(row);
    })}});
}

function modalEffects(){
  const items=[
   ...Object.keys(window.SupFilters.FILTERS).filter(k=>window.SupFilters.FILTERS[k].g!=='Adjust').map(k=>{const q=window.SupFilters.FILTERS[k];return [q.name,q.g,()=>window.SupFilters.open(k),k]}),
   ['Fireworks','Bursts on a new layer',()=>modalSliders('Fireworks',[{k:'c',label:'Bursts',min:1,max:12,val:5}],(v)=>{FX().fireworks(v.c)},'Fireworks',true)],
  ];
  const groups=['All',...new Set(items.map(t=>t[1]).filter(g=>g&&!/new layer/.test(g)))];let grp='All',text='';
  const box=openModal(`<h2 data-sub="${items.length}">Effects browser</h2><div class="fxTop"><span class="wnS1">${ico('search')}<input type="text" id="fxQ" placeholder="Search effects…" aria-label="Search effects"></span><div class="wnQ" id="fxG" data-x>${groups.map(g=>`<button type="button" data-g="${g}">${g}</button>`).join('')}</div></div><div id="fxGrid" class="wnGrow" data-x></div><div class="btnRow"><button class="btn primary" id="mOk">Close</button></div>`);
  box.classList.add('wide','fxB');box.querySelector('#mOk').onclick=closeModal;const grid=box.querySelector('#fxGrid');
  // small pictures of what each effect does to this picture; they appear one after the other, so the window opens at once
  const PW=168,PH=112,L=C().getActive(),src=C().mkCanvas(PW,PH),sg=src.getContext('2d',{willReadFrequently:true});let pics=true;
  try{let f=null;if(L&&L.canvas&&!C().isGroup(L)&&!L.adj&&C().alphaBounds(L.canvas,8))f=L.canvas;f=f&&f.width*f.height>PW*PH?f:C().getFlatCached();const k=Math.max(PW/f.width,PH/f.height);sg.fillStyle='#fff';sg.fillRect(0,0,PW,PH);sg.imageSmoothingQuality='high';sg.drawImage(f,(PW-f.width*k)/2,(PH-f.height*k)/2,f.width*k,f.height*k);
    // an empty page shows nothing: a small landscape stands in
    const d=sg.getImageData(0,0,PW,PH).data;let lo=255,hi=0;for(let i=0;i<d.length;i+=16){const v=(d[i]+d[i+1]*2+d[i+2])>>2;if(v<lo)lo=v;if(v>hi)hi=v}
    if(hi-lo<12){const q=sg.createLinearGradient(0,0,0,PH);q.addColorStop(0,'#4f9be0');q.addColorStop(.6,'#f8d7a4');q.addColorStop(.61,'#4f8d3f');q.addColorStop(1,'#234a1c');sg.fillStyle=q;sg.fillRect(0,0,PW,PH);sg.fillStyle='#fff4c8';sg.beginPath();sg.arc(128,28,11,0,7);sg.fill();sg.fillStyle='#51607c';sg.beginPath();sg.moveTo(0,70);sg.lineTo(34,30);sg.lineTo(62,60);sg.lineTo(84,40);sg.lineTo(120,70);sg.fill();sg.fillStyle='#8a4a2a';sg.fillRect(38,62,40,28);sg.fillStyle='#b03024';sg.beginPath();sg.moveTo(32,63);sg.lineTo(58,44);sg.lineTo(84,63);sg.fill();sg.fillStyle='#ffe9a0';sg.fillRect(45,70,9,9);sg.fillRect(62,70,9,9)}}catch(e){pics=false}
  const done=new Map(),draw=()=>{
    const t=text.trim().toLowerCase(),show=items.filter(q=>(grp==='All'||q[1]===grp)&&(q[0]+' '+q[1]).toLowerCase().includes(t));grid.innerHTML='';box.querySelectorAll('[data-g]').forEach(b=>b.classList.toggle('on',b.dataset.g===grp));
    for(const [name,g,fn,id] of show){const c=document.createElement('button');c.type='button';c.className='wzCard fxC';c.innerHTML='<i></i><b></b><span></span>';c.children[1].textContent=name;c.children[2].textContent=g;const p=c.children[0];if(id&&pics){if(done.has(id))p.appendChild(done.get(id));else c._id=id}else p.innerHTML=ico(id?'sparkles':'party-popper');c.onclick=()=>fn();grid.appendChild(c)}
    if(!show.length)grid.innerHTML=`<div class="wnEmpty">${ico('search')}<b>No effect is called that</b><span>Try another word or pick “All”.</span></div>`};
  const next=()=>{if(!grid.isConnected)return;const r=grid.getBoundingClientRect(),t0=performance.now();
    for(const c of grid.children){if(!c._id)continue;const q=c.getBoundingClientRect();if(q.bottom<r.top-80||q.top>r.bottom+160)continue;const id=c._id;c._id=null;const cv=C().mkCanvas(PW,PH);cv.getContext('2d').drawImage(src,0,0);
      try{const D=window.SupFilters.FILTERS[id],v={};for(const s of D.f)v[s.k]=s.val;if(id==='offset'){v.x=50;v.y=26}if(id==='lensFix')v.k=60;window.SupFilters.exec(cv,D,v,{q:1,seed:5,L:null,x:0,y:0});c.children[0].appendChild(cv);done.set(id,cv)}catch(e){c.children[0].innerHTML=ico('sparkles')}
      if(performance.now()-t0>14)break}
    setTimeout(next,12)};
  box.querySelector('#fxQ').oninput=e=>{text=e.target.value;draw()};box.querySelector('#fxG').onclick=(e)=>{const b=e.target.closest('[data-g]');if(b){grp=b.dataset.g;draw();grid.scrollTop=0}};
  draw();if(pics)setTimeout(next,30);
}
function modalGuide2(){
const S1="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='4' y='4' width='110' height='112' rx='8' fill='#1d1d22'/><rect x='12' y='12' width='94' height='14' rx='4' fill='#33333b'/><rect x='16' y='34' width='22' height='22' rx='6' fill='#2b2b32' stroke='#55555f'/><rect x='44' y='34' width='22' height='22' rx='6' fill='#2f6bff'/><rect x='72' y='34' width='22' height='22' rx='6' fill='#2b2b32' stroke='#55555f'/><rect x='16' y='62' width='22' height='22' rx='6' fill='#2b2b32' stroke='#55555f'/><rect x='44' y='62' width='22' height='22' rx='6' fill='#2b2b32' stroke='#55555f'/></svg>";
const S2="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='12' y='76' width='94' height='28' rx='6' fill='#2b2b32' stroke='#55555f'/><rect x='18' y='44' width='94' height='28' rx='6' fill='#3a3a6a' stroke='#4d7cfe'/><rect x='12' y='12' width='94' height='28' rx='6' fill='#2b2b32' stroke='#55555f'/></svg>";
const S3="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='4' y='4' width='110' height='112' rx='8' fill='#101014'/><path d='M25 35 C 45 15, 70 25, 85 45 S 95 95, 60 105 S 20 85, 25 35' fill='none' stroke='#fff' stroke-width='2' stroke-dasharray='5 3'/><circle cx='25' cy='35' r='4' fill='#37c6ff'/></svg>";
const S4="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='4' y='4' width='110' height='112' rx='8' fill='#1d1d22'/><text x='14' y='36' fill='#fff' font-size='12'>Size</text><line x1='14' y1='42' x2='66' y2='42' stroke='#55555f'/><polygon points='66,38 76,42 66,46' fill='#37c6ff'/><rect x='80' y='26' width='26' height='18' rx='4' fill='#0f0f13' stroke='#55555f'/></svg>";
const S5="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='4' y='4' width='110' height='112' rx='8' fill='#0b0b0d'/><path d='M12 100 L38 100 L46 55 L54 55 L62 100' stroke='#ff5f57' fill='none' stroke-width='2'/><path d='M62 100 L78 100 L84 70 L90 70 L96 100' stroke='#5fff6b' fill='none' stroke-width='2'/><path d='M38 45 L100 15' stroke='#4da3ff' fill='none' stroke-width='2'/></svg>";
const S6="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='4' y='4' width='110' height='112' rx='8' fill='#1d1d22'/><g fill='#ffd166'><circle cx='40' cy='38' r='3'/><circle cx='60' cy='28' r='2'/><circle cx='75' cy='46' r='2.5'/><circle cx='50' cy='56' r='2'/></g><path d='M40 40 L28 68 M60 30 L55 64 M75 48 L84 70' stroke='#ff5f57' opacity='.6'/></svg>";
const S7="<svg width='118' height='120' viewBox='0 0 118 120'><rect x='4' y='4' width='110' height='112' rx='8' fill='#1d1d22'/><rect x='18' y='16' width='82' height='52' rx='4' fill='#101014' stroke='#55555f'/><rect x='24' y='52' width='70' height='8' rx='2' fill='#33333b'/><rect x='18' y='76' width='82' height='16' rx='4' fill='#2f6bff'/></svg>";
const sec=(t,svg,body)=>'<div class="guideSec"><h3>'+t+'</h3><div class="gb">'+svg+'<div>'+body+'</div></div></div>';
const box=openModal('<h2>Illustrated guide</h2><div class="wnGrow wnScr">'
+sec('1 - Icon toolbar',S1,'<p>The left bar is <b>icons only</b> - hover any icon for its name and shortcut key. The search box above it still filters by tool name.</p><p>Pick a tool, then tune it in the <b>options bar</b> under the menus: every value there is draggable, and every number takes math.</p>')
+sec('2 - Layers and Smart containers',S2,'<p>Layers stack bottom to top. The <b>diamond badge</b> marks a Smart container: use <b>Layer - Convert to Smart container</b>, then free-transform (<b>F</b>) resamples from pristine pixels, so scaling and rotating never build up blur.</p><p>Restore any time with <b>Smart: restore pristine</b>, lock in a new source with <b>re-bake</b>, finish with <b>Rasterize</b>.</p>')
+sec('3 - Selections: lasso and subject',S3,'<p><b>Lasso</b> (<b>L</b>): draw, and each stroke is smoothed while Stabilizer is on. Press <b>Backspace</b> mid-draw, or the Undo point button, to step back one point - a slip never ruins the outline.</p><p data-ai>Transparent art? <b>Select - Select subject</b> wraps the outline automatically, then drag the handles to stretch or elongate and press <b>Enter</b>.</p>')
+sec('4 - DaVinci scrub values',S4,'<p>No slider bars: <b>drag any label left or right</b> to change its value (<b>Shift</b> = fine, <b>double-click</b> = reset). The number box stays editable and understands math: try <b>100+25*2</b> or <b>50%</b>.</p><p>Zoom in the status bar reads three decimals, e.g. 31.250%.</p>')
+sec('5 - Reading scopes',S5,'<p>The <b>Scopes</b> tab shows an RGB Parade like DaVinci: left is shadows, right is highlights, height is 0-1023. A healthy image fills the middle; clipping flat-lines at the top.</p>')
+sec('6 - Effects browser',S6,'<p><b>Effects - Browse all effects</b> lists everything with search: <b>3D extrude, highlight bloom, glass refraction, duotone, plasma shader, scanlines, canvas texture, film grain, denoise</b> and <b>fireworks</b>. Most respect the active selection.</p>')
+sec('7 - Names, notes and safety nets',S7,'<p><b>Double-click the project name</b> in the top bar to rename it - it travels with saves, autosaves and exports.</p><p><b>File - Add sticky note</b> pins a reminder <b>outside the drawing</b>. <b>File - Autosaves</b> lists every snapshot with thumbnails: restore any point or save one manually. Snapshots also fire on their own while you work.</p>')
+'</div><div class="btnRow"><button class="btn primary" id="mOk">Got it</button></div>');
box.querySelector('#mOk').onclick=closeModal;
}
// ---------- new-project picker (template dialog) ----------
// One shared builder for File > New… and the welcome wizard: category tabs,
// aspect-true template cards, and a right rail (name / W×H + units / DPI /
// background / fixed 8-bit sRGB / Create). Pixels are the source of truth;
// Inches mode converts through DPI on Create.
const NP_CATS=[
 {cat:'Social',dpi:72,t:[['FB Page Cover',1640,664],['FB Event Image',1920,1080],['FB Group Header',1640,856],['Instagram',1080,1080],['Insta Story',1080,1920],['Insta Portrait',1080,1350],['Youtube Thumbnail',1280,720],['Youtube Profile',800,800],['Youtube Cover',2560,1440],['Twitter Profile',400,400],['Twitter Header',1500,500]]},
 {cat:'Print',dpi:300,t:[['Letter',2550,3300],['A4',2480,3508],['A3',3508,4960],['4 × 6 in',1200,1800],['5 × 7 in',1500,2100],['8 × 10 in',2400,3000]]},
 {cat:'Photo',dpi:300,t:[['Photo 16:10',1600,1000],['Photo 3:2',2400,1800],['Square',1080,1080],['4 × 6 in',1200,1800],['5 × 7 in',1500,2100],['8 × 10 in',2400,3000]]},
 {cat:'Screen',dpi:72,t:[['Full HD',1920,1080],['QHD',2560,1440],['4K UHD',3840,2160],['Laptop',1366,768],['Square',1080,1080],['Leaderboard',728,90]]},
 {cat:'Mobile',dpi:72,t:[['Story',1080,1920],['Portrait',1080,1350],['Square',1080,1080],['iPhone',1170,2532],['Android',1080,2400]]},
 {cat:'Manga',dpi:350,layout:'Manga',t:[['Manga page (B5)',2508,3541],['Manga page (A4)',2894,4093],['Manga page (A5)',2039,2894],['Manuscript (B4)',3541,5016],['Two-page spread',5016,3541],['4-koma strip',1063,3307]]},
 {cat:'Comic',dpi:300,layout:'Comic',t:[['US comic page',1988,3075],['Graphic novel 6 × 9',1800,2700],['Comic strip',3600,1100],['Sunday page',3300,2200],['Square comic',2048,2048]]},
 {cat:'Webtoon',dpi:72,layout:'Webtoon',t:[['Webtoon episode',800,6400],['Webtoon (tall)',800,8000],['Webtoon panel',800,1280],['Vertical scroll 1080',1080,6480]]},
 {cat:'Storyboard',dpi:150,layout:'Storyboard',t:[['Storyboard sheet',3508,2480],['Storyboard (portrait)',2480,3508],['Single frame 16:9',1920,1080]]},
 {cat:'Ads',dpi:72,t:[['Leaderboard',728,90],['Large Leaderboard',970,90],['Half Page',300,600],['Rectangle',336,280],['Skyscraper',160,600],['Mobile Banner',320,100]]},
];
function newProjectDialog(welcome){
  if(window.SupProUI&&window.SupProUI.newDoc){try{return window.SupProUI.newDoc(welcome)}catch(e){console.warn(e)}}
  const P=window.SupPrefs?window.SupPrefs.getPrefs():{newW:1600,newH:1000,newBg:'#ffffff'};
  let pxW=Math.min(8192,Math.max(8,Math.round(+P.newW||1600))),pxH=Math.min(8192,Math.max(8,Math.round(+P.newH||1000)));
  let bg=P.newBg||'#ffffff',name='Untitled',unit='px',dpi=72,cat=NP_CATS[0].cat,sel=null;
  const box=openModal(`<h2 style="display:flex;align-items:center;justify-content:space-between">New Project<button class="npX" id="npX" title="Close" aria-label="Close">${ico('x')}</button></h2>
  <div class="npWrap"><div class="npLeft"><div class="npTabs" id="npTabs"></div><div class="npGrid" id="npGrid"></div>
  ${welcome?'<div class="npMediaRow"><button class="btn icBtn" id="npMedia">'+ico('image-plus')+'<span>Add image / video…</span></button><button class="btn" id="npProj">Open project…</button><button class="btn icBtn" id="npSkip" style="opacity:.75"><span>Skip this</span>'+ico('arrow-right')+'</button></div>':''}
  </div><div class="npRight">
   <div><label class="npLab">Name</label><input type="text" id="npName" value="Untitled" maxlength="60"></div>
   <div><label class="npLab">Width &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Height</label><div class="npWHRow"><input type="number" id="npW" min="1" step="any"><button class="npSwap" id="npSwap" title="Swap width / height" aria-label="Swap width and height">${ico('arrow-left-right')}</button><input type="number" id="npH" min="1" step="any"><select id="npUnit" style="flex:none;width:88px"><option value="px">Pixels</option><option value="in">Inches</option></select></div></div>
   <div><label class="npLab">DPI</label><div class="npWHRow"><input type="number" id="npDpi" min="1" max="1200" step="1" style="flex:none;width:88px"><select disabled title="Resolution unit"><option>Pixels / Inch</option></select></div></div>
   <div><label class="npLab">Background</label><div class="npBgRow"><select id="npBg"><option value="#ffffff">White</option><option value="#000000">Black</option><option value="transparent">Transparent</option></select><span class="npSw" id="npSw"></span></div></div>
   <div><label class="npLab">Mode</label><div class="npWHRow"><select disabled title="Only RGB in this editor"><option>RGB</option></select><select disabled title="Only 8-bit in this editor"><option>8 bit</option></select></div></div>
   <div><label class="npLab">Profile</label><select disabled title="Only sRGB in this editor"><option>sRGB</option></select></div>
   <div class="npMeta" id="npMeta"></div>
   <button class="btn primary npCreate" id="npCreate">Create</button>
  </div></div>`);
  box.classList.add('wide');
  const q=s=>box.querySelector(s);
  const paint=()=>{
    if(document.activeElement!==q('#npW'))q('#npW').value=unit==='px'?pxW:+(pxW/dpi).toFixed(2);
    if(document.activeElement!==q('#npH'))q('#npH').value=unit==='px'?pxH:+(pxH/dpi).toFixed(2);
    if(document.activeElement!==q('#npDpi'))q('#npDpi').value=dpi;
    q('#npUnit').value=unit;q('#npBg').value=bg;if(document.activeElement!==q('#npName'))q('#npName').value=name;
    const sw=q('#npSw');sw.classList.toggle('trans',bg==='transparent');sw.style.background=bg==='transparent'?'':bg;
    q('#npMeta').textContent=`${pxW} × ${pxH} px · ${(pxW*pxH/1e6).toFixed(1)} MP`;
    box.querySelectorAll('.npCard').forEach(c=>c.classList.toggle('sel',!!sel&&c.dataset.cat===sel.cat&&+c.dataset.i===sel.i));
  };
  const drawTabs=()=>{q('#npTabs').innerHTML=NP_CATS.map(c=>`<button data-cat="${c.cat}" class="${c.cat===cat?'on':''}">${c.cat}</button>`).join('');
    q('#npTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{cat=b.dataset.cat;drawGrid()});};
  const drawGrid=()=>{
    drawTabs();
    const Cc=NP_CATS.find(c=>c.cat===cat);
    q('#npGrid').innerHTML=Cc.t.map((t,i)=>{
      const s=Math.min(100/t[1],76/t[2]),tw=Math.max(10,Math.round(t[1]*s)),th=Math.max(10,Math.round(t[2]*s));
      return `<div class="npCard" data-cat="${cat}" data-i="${i}"><div class="npThumb"><i style="width:${tw}px;height:${th}px"></i></div><b>${t[0]}</b><span>${t[1]} × ${t[2]} px</span></div>`;
    }).join('');
    q('#npGrid').querySelectorAll('.npCard').forEach(c=>c.onclick=()=>{
      const C2=NP_CATS.find(x=>x.cat===c.dataset.cat),t=C2.t[+c.dataset.i];
      sel={cat:c.dataset.cat,i:+c.dataset.i};
      name=t[0];pxW=Math.min(8192,Math.max(8,t[1]));pxH=Math.min(8192,Math.max(8,t[2]));
      dpi=C2.dpi||72;unit='px';
      paint();
    });
    paint();
  };
  const read=()=>{
    const w=+q('#npW').value,h=+q('#npH').value;
    if(unit==='px'){if(w>0)pxW=Math.min(8192,Math.max(8,Math.round(w)));if(h>0)pxH=Math.min(8192,Math.max(8,Math.round(h)))}
    else{if(w>0)pxW=Math.min(8192,Math.max(8,Math.round(w*dpi)));if(h>0)pxH=Math.min(8192,Math.max(8,Math.round(h*dpi)))}
    const d=+q('#npDpi').value;if(d>=1&&d<=1200)dpi=Math.round(d);
    name=(q('#npName').value||'').slice(0,60)||'Untitled';bg=q('#npBg').value||'#ffffff';
  };
  q('#npW').oninput=()=>{sel=null;read();paint()};
  q('#npH').oninput=()=>{sel=null;read();paint()};
  q('#npDpi').oninput=()=>{read();paint()};
  q('#npName').oninput=()=>{name=(q('#npName').value||'').slice(0,60)};
  q('#npBg').onchange=()=>{bg=q('#npBg').value;paint()};
  q('#npUnit').onchange=()=>{read();unit=q('#npUnit').value;paint()};
  q('#npSwap').onclick=()=>{read();const t=pxW;pxW=pxH;pxH=t;paint()};
  q('#npX').onclick=closeModal;
  const finish=(w,h,b,n)=>{closeModal();C().newDocument(w,h,b);S().canvasLocked=true;S().docName=n||'Untitled';refreshDocName()};
  q('#npCreate').onclick=()=>{read();const lay=sel&&(NP_CATS.find(x=>x.cat===sel.cat)||{}).layout;finish(pxW,pxH,bg,name);
    // comic, manga, webtoon and storyboard pages open the panel layout straight away
    if(lay&&window.SupManga)setTimeout(()=>window.SupManga.openLayout(lay),250)};
  if(welcome){
    q('#npSkip').onclick=()=>finish(1600,1000,'#ffffff','Untitled');
    q('#npMedia').onclick=()=>{read();$('#fileInput').click();C().toast('Pick media — it lands on your new canvas');finish(pxW,pxH,bg,name)};
    q('#npProj').onclick=()=>{closeModal();$('#projectInput').click()};
  }
  drawGrid();
}
// ---------- file modals ----------
function modalNew(){newProjectDialog(false)}
function modalResize(){
  const dw=S().docW,dh=S().docH;let asp=dw/dh;
  const sw=window.SupWin.sw,box=openModal(`<h2 data-sub="${dw} × ${dh} px">Resize image</h2>
  <div class="wn2"><div>
   <div class="wnWH"><label class="wnF"><span>Width</span><span class="wnU"><input type="number" id="rW" value="${dw}" min="8" max="8192"><i>px</i></span></label><label class="wnF"><span>Height</span><span class="wnU"><input type="number" id="rH" value="${dh}" min="8" max="8192"><i>px</i></span></label><button type="button" class="wnIcB" id="rSwap" title="Swap width and height" aria-label="Swap width and height">${ico('arrow-left-right')}</button></div>
   <div class="wnL">${sw('rLock',true,'link','Lock aspect','Width and height change together')}${sw('rSm',true,'spline','Smooth','Turn it off to keep pixel art crisp')}</div>
   <div class="wnH">Scale</div><div class="wnQ"><button type="button" data-x data-sc="0.25">25%</button><button type="button" data-sc="0.5">50%</button><button type="button" data-sc="1">100%</button><button type="button" data-sc="2">200%</button><button type="button" data-x data-sc="4">400%</button></div>
  </div><div><div class="wnV"><canvas id="rPrev" aria-label="Preview"></canvas></div><p class="wnN" id="rInfo"></p></div></div>
  <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Resize</button></div>`);
  const rW=box.querySelector('#rW'),rH=box.querySelector('#rH'),
        rLock=box.querySelector('#rLock'),rSm=box.querySelector('#rSm'),
        info=box.querySelector('#rInfo'),prev=box.querySelector('#rPrev');
  const flat=C().getFlatCanvas();
  const cur=()=>({w:Math.min(8192,Math.max(8,Math.round(+rW.value)||dw)),h:Math.min(8192,Math.max(8,Math.round(+rH.value)||dh))});
  let t=null;
  const upd=()=>{
    clearTimeout(t);
    t=setTimeout(()=>{
      const {w,h}=cur();
      info.innerHTML=`<b>${w} × ${h} px</b> · ${Math.round(w/dw*100)}% · ${(w*h/1e6).toFixed(2)} megapixels${Math.abs(w/h-dw/dh)>.01*dw/dh?'<br>The picture gets stretched':''}`;
      box.querySelectorAll('[data-sc]').forEach(b=>b.classList.toggle('on',w===Math.max(8,Math.min(8192,Math.round(dw*b.dataset.sc)))&&h===Math.max(8,Math.min(8192,Math.round(dh*b.dataset.sc)))));
      const sc=Math.min(1,440/Math.max(w,h)),pw=Math.max(1,Math.round(w*sc)),ph=Math.max(1,Math.round(h*sc));
      prev.width=pw;prev.height=ph;prev.classList.toggle('px',!rSm.checked);
      const x=prev.getContext('2d');x.imageSmoothingEnabled=rSm.checked;x.imageSmoothingQuality='high';
      x.clearRect(0,0,pw,ph);x.drawImage(flat,0,0,pw,ph);
    },t===null?0:100);
  };
  rW.oninput=()=>{if(rLock.checked&&+rW.value>0)rH.value=Math.max(8,Math.min(8192,Math.round(rW.value/asp)));upd()};
  rH.oninput=()=>{if(rLock.checked&&+rH.value>0)rW.value=Math.max(8,Math.min(8192,Math.round(rH.value*asp)));upd()};
  rSm.onchange=upd;
  rLock.onchange=()=>{const {w,h}=cur();if(rLock.checked&&w>0&&h>0)asp=w/h};
  box.querySelector('#rSwap').onclick=()=>{const a=rW.value;rW.value=rH.value;rH.value=a;if(rLock.checked)asp=(+rH.value>0&&+rW.value>0)?(+rW.value/+rH.value):asp;upd()};
  box.querySelectorAll('[data-sc]').forEach(b=>b.onclick=()=>{const s=+b.dataset.sc;asp=dw/dh;rW.value=Math.max(8,Math.min(8192,Math.round(dw*s)));rH.value=rLock.checked?Math.max(8,Math.min(8192,Math.round(rW.value/asp))):Math.max(8,Math.min(8192,Math.round(dh*s)));upd()});
  const commit=()=>{const {w,h}=cur();closeModal();C().resizeImage(w,h,rSm.checked);S().canvasLocked=true};
  box.querySelector('#mCancel').onclick=closeModal;
  box.querySelector('#mOk').onclick=commit;
  box.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT'){if(e.target.dataset.mathType)e.target.dispatchEvent(new Event('change',{bubbles:true}));e.preventDefault();e.stopPropagation();commit()}},{signal:box.life.signal});
  upd();
}
function modalCanvas(){
  const W=S().docW,H=S().docH,A=[['top-left','top','top-right'],['left','center','right'],['bottom-left','bottom','bottom-right']];let anc='center';
  const box=openModal(`<h2 data-sub="${W} × ${H} px">Canvas size</h2><div class="wn2"><div>
   <div class="wnWH two"><label class="wnF"><span>Width</span><span class="wnU"><input type="number" id="cW" min="1" max="8192" value="${W}"><i>px</i></span></label><label class="wnF"><span>Height</span><span class="wnU"><input type="number" id="cH" min="1" max="8192" value="${H}"><i>px</i></span></label></div>
   <div class="wnL">${window.SupWin.sw('cR',false,'plus','Relative (add this much)','Type 100 to get 100 px more, −100 to cut off 100 px')}</div>
   <div class="wnH">Anchor</div><div class="wnAnc"><div class="cAnc" id="cAnc">${A.flat().map(a=>`<button type="button" data-a="${a}" class="${a==='center'?'on':''}" title="${a.replace('-',' ')}" aria-label="Anchor ${a.replace('-',' ')}"></button>`).join('')}</div><span class="wnN" id="cHow"></span></div>
   <div class="wnH">New area</div><div class="frow"><select id="cF" style="flex:1"><option value="transparent">Transparent</option><option value="fore">Foreground color</option><option value="back">Background color</option><option value="#ffffff">White</option><option value="#000000">Black</option><option value="other">Other…</option></select><input type="color" id="cC" value="#ffffff" style="display:none"></div>
  </div><div><div class="wnV"><canvas id="cPrev" aria-label="Preview"></canvas></div><p class="wnN" id="cInfo"></p></div></div>
  <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Apply</button></div>`);
  const q=(s)=>box.querySelector(s);q('#cAnc').onclick=(e)=>{const b=e.target.closest('[data-a]');if(!b)return;anc=b.dataset.a;box.querySelectorAll('[data-a]').forEach(x=>x.classList.toggle('on',x===b))};q('#cF').onchange=()=>{q('#cC').style.display=q('#cF').value==='other'?'':'none'};
  q('#cR').onchange=()=>{const r=q('#cR').checked;q('#cW').value=r?0:W;q('#cH').value=r?0:H;q('#cW').min=q('#cH').min=r?-8191:1};
  // the picture on the right follows every change
  const page=window.SupWin.paper(q('#cPrev'),222,200);const show=()=>{if(!q('#cR'))return;const r=q('#cR').checked,lim=(v)=>Math.max(1,Math.min(8192,Math.round(v))),w=lim((+q('#cW').value||0)+(r?W:0)),h=lim((+q('#cH').value||0)+(r?H:0)),f=q('#cF').value,at=(a,b,d)=>anc.includes(a)?0:anc.includes(b)?d:Math.round(d/2);
    page({w,h,M:[1,0,0,1,at('left','right',w-W),at('top','bottom',h-H)],fill:f==='transparent'?null:f==='fore'?S().fore:f==='back'?S().back:f==='other'?q('#cC').value:f});
    const say=(d,a,b)=>d?Math.abs(d)+' px '+(d>0?a:b):'',l=[say(w-W,'wider','narrower'),say(h-H,'taller','shorter')].filter(Boolean);q('#cInfo').innerHTML=`<b>${w} × ${h} px</b><br>${l.length?l.join(', '):'same size as now'}${w<W||h<H?'<br><span class="wnRed">Red gets cut off</span>':''}`;
    q('#cHow').textContent=anc==='center'?'The picture stays in the middle, the change happens on all sides.':'The picture stays at the '+anc.replace('-',' ')+', the change happens on the other sides.'};
  for(const t of ['input','change','click'])box.addEventListener(t,()=>setTimeout(show,0),{signal:box.life.signal});show();
  q('#mCancel').onclick=closeModal;q('#mOk').onclick=()=>{const r=q('#cR').checked,w=(+q('#cW').value||0)+(r?W:0),h=(+q('#cH').value||0)+(r?H:0),f=q('#cF').value,c=f==='fore'?S().fore:f==='back'?S().back:f==='other'?q('#cC').value:f;closeModal();if(w<1||h<1){C().toast('The canvas needs to be at least 1 px');return}C().canvasSize(w,h,anc,c);S().canvasLocked=true;C().fitZoom()};
}
let lastSel=null; // for Reselect
function deselectNow(){if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit();if(!C().hasSel())return;lastSel={c:C().snapCanvas(C().selCanvas),p:S().selPath?JSON.parse(JSON.stringify(S().selPath)):null};C().selClear();C().pushHistory('Deselect');refreshInspector()}
function reselectNow(){if(!lastSel||lastSel.c.width!==S().docW||lastSel.c.height!==S().docH){C().toast('Nothing to reselect');return}C().setSelCanvas(C().cloneCanvas(lastSel.c));S().selPath=lastSel.p;C().pushHistory('Reselect');C().render()}
function selAllNow(){C().selAll();C().pushHistory('Select all');refreshInspector()}
function setSelection(c,mode){const g=C().selCtx;C().selEnsure();g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation={replace:'copy',add:'source-over',subtract:'destination-out',intersect:'destination-in'}[mode]||'copy';g.drawImage(c,0,0);g.restore();S().selPath=C().hasSel()?{kind:'mask'}:null;C().render()}
// what a layer shows (or its mask) becomes the selection: Ctrl+click on a thumbnail
function selFromLayer(L,mode,mask){
  if(!L)return;const c=C().mkCanvas(S().docW,S().docH),g=c.getContext('2d');if(mask){const e=C().effectiveMask(L);if(e)g.drawImage(e,0,0)}else if(C().isGroup(L))C().drawLayerInto(g,Object.assign({},L,{opacity:1,visible:true,blend:'normal'}));else{const q=Object.assign({},L,{opacity:1,visible:true,fx:null,fill:1,blend:'source-over',clip:false});C().drawUnit(g,[q])}
  g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);setSelection(c,mode);C().pushHistory(mask?'Load mask as selection':'Load layer as selection')}
function selAmount(title,min,max,val,fn){
  const keep=C().snapCanvas(C().selCanvas),path=S().selPath;let v=val,open=true;const back=()=>{C().setSelCanvas(C().cloneCanvas(keep));S().selPath=path};
  const HOW={Feather:'Softens the edge, so it fades out',Expand:'Makes the selection bigger all around',Contract:'Makes the selection smaller all around',Smooth:'Rounds off corners and bumps',Border:'Keeps only a band along the edge'};
  const box=openModal(`<h2 data-size="S" data-kind="Live">${title} selection</h2><p>${HOW[title]||''}</p><div class="wnV"><canvas id="sPic" aria-label="The selection"></canvas></div><div class="frow wnAmt"><label>By</label><input type="range" id="sR" min="${min}" max="${max}" value="${val}" style="flex:1"><span class="wnU" style="width:76px"><input type="number" id="sN" min="${min}" max="${max}" value="${val}"><i>px</i></span></div><div id="sQ"></div><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">OK</button></div>`);
  const pic=window.SupWin.sel(box.querySelector('#sPic'),370,200);
  const r=box.querySelector('#sR'),n=box.querySelector('#sN'),run=()=>{back();fn(v);pic()};window.SupWin.quick(box.querySelector('#sQ'),[1,2,5,10,25,50,100].filter(q=>q>=min&&q<=max).map(q=>[q,q+' px']),n);let q=0;const up=()=>{cancelAnimationFrame(q);q=requestAnimationFrame(()=>{if(open)run()})};
  r.oninput=()=>{v=+r.value;n.value=v;up()};n.oninput=()=>{v=Math.max(min,Math.min(max,+n.value||min));r.value=v;up()};
  const end=(ok)=>{if(!open)return;open=false;cancelAnimationFrame(q);modalDismiss=null;closeModal();back();if(ok){fn(v);C().pushHistory(title)}C().render()};modalDismiss=()=>end(false);box.querySelector('#mCancel').onclick=()=>end(false);box.querySelector('#mOk').onclick=()=>end(true);run();
}
function modalFeather(){if(!C().hasSel()){C().toast('Make a selection first');return}selAmount('Feather',1,250,4,v=>C().selFeather(v))}
/* Color Range: everything close to the picked colours, softly. Click the preview to pick, Shift adds a colour, Alt removes. */
function modalColorRange(){
  const flat=C().getFlatCanvas(),W=flat.width,H=flat.height,k=Math.min(1,420/W,380/H),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k)),sm=C().mkCanvas(w,h);sm.getContext('2d').drawImage(flat,0,0,w,h);
  const sd=sm.getContext('2d').getImageData(0,0,w,h).data,limit=C().hasSel()?C().snapCanvas(C().selCanvas):null;let picks=[],fuzz=40,inv=false;
  const box=openModal(`<h2>Color range</h2><div class="crP"><figure><canvas id="crC" width="${w}" height="${h}" style="cursor:crosshair"></canvas><figcaption>Picture</figcaption></figure><figure><canvas id="crM" width="${w}" height="${h}"></canvas><figcaption>Selected</figcaption></figure></div><p style="color:var(--x999999,#999999);margin:0 0 8px;font-size:12px">Click a color in the picture · Shift+click adds another · Alt+click takes one away${limit?' · only inside the current selection':''}</p>
   <div class="frow"><label style="min-width:80px">Fuzziness</label><input type="range" id="crF" min="1" max="200" value="${fuzz}" style="flex:1"><b id="crV">${fuzz}</b></div><div class="frow"><label><input type="checkbox" id="crI"> Invert</label></div>
   <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Select</button></div>`);
  const amt=(r,g,b)=>{let best=0;for(const p of picks){const d=Math.sqrt((r-p[0])**2*0.9+(g-p[1])**2*1.2+(b-p[2])**2*0.9),a=d<=fuzz*0.5?1:d>=fuzz*1.5?0:1-(d-fuzz*0.5)/fuzz;if(a>best)best=a}return inv?1-best:best};
  box.classList.add('wide');const cv=box.querySelector('#crC'),g=box.querySelector('#crM').getContext('2d');cv.getContext('2d').drawImage(sm,0,0);const draw=()=>{const im=g.createImageData(w,h);for(let i=0;i<sd.length;i+=4){const a=sd[i+3]?amt(sd[i],sd[i+1],sd[i+2])*sd[i+3]:0;im.data[i]=im.data[i+1]=im.data[i+2]=a;im.data[i+3]=255}g.putImageData(im,0,0)};
  const f=C().hexToRgb(S().fore);picks=[[f.r,f.g,f.b]];draw();
  cv.onpointerdown=(e)=>{const r=cv.getBoundingClientRect(),x=Math.min(w-1,Math.max(0,Math.floor((e.clientX-r.left)/r.width*w))),y=Math.min(h-1,Math.max(0,Math.floor((e.clientY-r.top)/r.height*h))),i=(y*w+x)*4,c=[sd[i],sd[i+1],sd[i+2]];if(e.altKey)picks=picks.filter(p=>Math.hypot(p[0]-c[0],p[1]-c[1],p[2]-c[2])>fuzz);else if(e.shiftKey)picks.push(c);else picks=[c];draw()};
  box.querySelector('#crF').oninput=(e)=>{fuzz=+e.target.value;box.querySelector('#crV').textContent=fuzz;draw()};box.querySelector('#crI').onchange=(e)=>{inv=e.target.checked;draw()};
  box.querySelector('#mCancel').onclick=closeModal;box.querySelector('#mOk').onclick=()=>{closeModal();const c=C().mkCanvas(W,H),q=c.getContext('2d'),im=flat.getContext('2d').getImageData(0,0,W,H),d=im.data;for(let i=0;i<d.length;i+=4){const a=d[i+3]?amt(d[i],d[i+1],d[i+2])*d[i+3]:0;d[i]=d[i+1]=d[i+2]=255;d[i+3]=a}q.putImageData(im,0,0);if(limit){q.globalCompositeOperation='destination-in';q.drawImage(limit,0,0)}setSelection(c,'replace');C().pushHistory('Color range');if(!C().hasSel())C().toast('No pixels match those colors')};
}
function saveSelection(){const a=S().savedSels||(S().savedSels=[]);const box=openModal(`<h2 data-size="S">Save selection</h2><div class="wnV"><canvas id="svP" aria-label="The selection"></canvas></div><label class="wnF"><span>Name</span><input type="text" id="svN" maxlength="60" value="Selection ${a.length+1}"></label><p class="wnN">Select › Load Selection… brings it back.</p><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Save</button></div>`);const n=box.querySelector('#svN');window.SupWin.sel(box.querySelector('#svP'),370,190)();setTimeout(()=>n.select(),30);
  box.querySelector('#mCancel').onclick=closeModal;const ok=()=>{a.push({name:n.value.trim().slice(0,60)||'Selection',c:C().snapCanvas(C().selCanvas)});closeModal();C().pushHistory('Save selection');C().toast('Selection saved — Select › Load Selection… brings it back')};box.querySelector('#mOk').onclick=ok;n.onkeydown=(e)=>{if(e.key==='Enter')ok()}}
function loadSelection(){const a=S().savedSels||[];const box=openModal(`<h2 data-size="M" data-sub="${a.length} saved">Load selection</h2><div class="svL">${a.map((q,i)=>`<label class="svI"><input type="radio" name="svS" value="${i}" ${i===a.length-1?'checked':''}><img src="${(()=>{const t=C().mkCanvas(72,Math.max(1,72*q.c.height/q.c.width)),g=t.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,t.width,t.height);g.drawImage(q.c,0,0,t.width,t.height);return t.toDataURL()})()}" alt=""><span>${escT(q.name)}</span><button class="btn wnIcB" data-d="${i}" title="Delete this selection" aria-label="Delete ${escT(q.name)}">${ico('trash-2')}</button></label>`).join('')}</div>
   <div class="frow"><label>Operation</label><select id="svM" style="flex:1"><option value="replace">New selection</option><option value="add">Add to selection</option><option value="subtract">Subtract from selection</option><option value="intersect">Intersect with selection</option></select></div><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Load</button></div>`);
  box.querySelectorAll('[data-d]').forEach(b=>b.onclick=(e)=>{e.preventDefault();a.splice(+b.dataset.d,1);C().pushHistory('Delete saved selection');if(a.length)loadSelection();else closeModal()});box.querySelector('#mCancel').onclick=closeModal;
  box.querySelector('#mOk').onclick=()=>{const i=+(box.querySelector('[name=svS]:checked')||{}).value,q=a[i],m=box.querySelector('#svM').value;closeModal();if(!q)return;const c=C().mkCanvas(S().docW,S().docH);c.getContext('2d').drawImage(q.c,0,0,c.width,c.height);setSelection(c,m);C().pushHistory('Load selection')}}
function modalOpenURL(){
  const box=openModal(`<h2 data-size="M">Open from URL</h2><label class="wnF"><span>Address of the picture</span><input type="text" id="uUrl" placeholder="https://…" inputmode="url" autocomplete="off" spellcheck="false"></label><p class="wnN">Use the address of the picture itself: right-click it on the web page and choose “Copy image address”. Some sites don’t let other pages load their pictures. Then download it and drop the file here.</p><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Open</button></div>`);
  box.querySelector('#mCancel').onclick=closeModal;box.querySelector('#uUrl').onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();box.querySelector('#mOk').click()}};
  box.querySelector('#mOk').onclick=()=>{
    const u=box.querySelector('#uUrl').value.trim();if(!u){box.querySelector('#uUrl').focus();return}closeModal();
    const img=new Image();img.crossOrigin='anonymous';
    img.onload=()=>C().loadImageToLayer(img,'URL image');img.onerror=()=>C().toast('This picture couldn’t be loaded from there. Download it and drop the file here');
    img.src=u;
  };
}
function modalExport(){
  const P=window.SupPrefs?window.SupPrefs.getPrefs():{};
  const defFmt=P.exportFormat||'image/png',defQ=P.exportQuality==null?92:P.exportQuality,defS=P.exportScale==null?100:P.exportScale;
  const box=openModal(`<h2>Export As</h2>
   <div class="wn2 half"><div>
     <div class="frow"><label>Format</label><select id="eF" style="flex:1"><option value="image/png">PNG (lossless)</option>${C().canWebP()?'<option value="image/webp">WebP</option>':''}<option value="image/jpeg">JPEG</option><option value="pdf">PDF…</option></select></div>
     <div class="frow"><label>Quality</label><input type="range" id="eQ" min="10" max="100" value="${defQ}" style="flex:1" aria-label="Quality"><b id="eQv" class="wnNum" style="min-width:28px">${defQ}</b></div>
     <div class="frow"><label>Scale</label><select id="eS" style="flex:1" aria-label="Scale"><option value="25">25%</option><option value="50">50%</option><option value="100">100%</option><option value="200">200%</option><option value="300">300%</option></select><span class="wnU" style="width:92px"><input type="number" id="eSn" min="1" max="800" value="${defS}" title="Custom %" aria-label="Scale in percent"><i>%</i></span></div>
     <div class="frow" id="eMtR" style="display:none"><label>Background</label><input type="color" id="eMt" value="#ffffff" title="JPEG has no transparency: see-through areas get this color"><span class="wnN" style="margin:0">for see-through areas</span></div>
     <div class="wnH"><span>File size</span><span id="eDim">—</span></div>
     <div class="frow eSum"><b id="eEst">…</b><span id="eDelta"></span></div>
     <div class="eCmp" id="eCmp" aria-label="Size of each format"></div>
    </div>
    <div><div class="eTop"><span class="wnN">Preview of the exported file</span>
      <div class="wnG" role="group"><button id="eFit" class="on">Fit</button><button id="eOne">100%</button></div></div>
      <div class="ePrevBox"><canvas id="ePrev"></canvas><span class="eBadge" id="eBadge"></span></div></div>
   </div>
   <div class="btnRow"><button class="btn" id="eCopy">Copy</button><span style="flex:1"></span><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="eDl">Download</button></div>`);
  const fSel=box.querySelector('#eF'),qR=box.querySelector('#eQ'),qV=box.querySelector('#eQv'),sS=box.querySelector('#eS'),sN=box.querySelector('#eSn');
  fSel.value=defFmt==='image/webp'&&!C().canWebP()?'image/png':defFmt;sS.value=[25,50,100,200,300].includes(+defS)?String(defS):'100';if(![25,50,100,200,300].includes(+defS))sN.value=defS;
  qV.textContent=qR.value;qR.oninput=()=>{qV.textContent=qR.value;scheduleEst()};
  const mt=()=>{box.querySelector('#eMtR').style.display=fSel.value==='image/jpeg'?'':'none'};fSel.onchange=()=>{if(fSel.value==='pdf'){closeModal();window.SupExport&&window.SupExport.pdf();return}mt();scheduleEst()};mt();box.querySelector('#eMt').onchange=()=>scheduleEst();sS.onchange=()=>{sN.value=sS.value;scheduleEst()};sN.onchange=()=>scheduleEst();
  const scale=()=>Math.max(1,Math.min(800,+sN.value||100))/100;
  const sized=(sc)=>{const f=C().getFlatCanvas();return sc===1?f:C().hqScale(f,f.width,f.height,Math.max(1,Math.round(f.width*sc)),Math.max(1,Math.round(f.height*sc)))};
  const make=async()=>{
    const mime=fSel.value,q=+qR.value/100,sc=scale();
    if(window.SupPlug&&window.SupPlug.inUse())await window.SupPlug.sure(()=>C().getFlatCanvas());
    let flat=sized(sc);if(mime==='image/jpeg')flat=C().onMatte(flat,box.querySelector('#eMt').value);
    return await new Promise(res=>flat.toBlob(b=>res(b),mime,q));
  };
  // preview shows the ENCODED file (so JPEG/WebP artefacts are visible), fit or at 100% detail
  let prevMode='fit',lastBmp=null;
  const fmtSize=(n)=>{const kb=n/1024;return kb>1024?(kb/1024).toFixed(2)+' MB':kb.toFixed(kb<10?1:0)+' KB'};
  const drawPrev=()=>{try{
    if(!box.querySelector('#ePrev'))return;
    const flat=C().getFlatCanvas();box.querySelector('#eDim').textContent=`${Math.round(flat.width*scale())} × ${Math.round(flat.height*scale())} px${scale()===1?'':' (from '+flat.width+' × '+flat.height+')'}`;
    const src=lastBmp||flat,pv=box.querySelector('#ePrev'),wrap=box.querySelector('.ePrevBox');
    const W=Math.max(160,wrap.clientWidth||300),H=Math.max(120,Math.min(320,Math.round(W*0.75)));
    pv.width=W;pv.height=H;const g=pv.getContext('2d');g.clearRect(0,0,W,H);
    if(prevMode==='fit'){const k=Math.min(W/src.width,H/src.height,1);const w=src.width*k,h=src.height*k;g.imageSmoothingQuality='high';g.drawImage(src,(W-w)/2,(H-h)/2,w,h)}
    else{g.imageSmoothingEnabled=false;g.drawImage(src,Math.max(0,(src.width-W)/2),Math.max(0,(src.height-H)/2),W,H,0,0,W,H)}
    box.querySelector('#eBadge').textContent=lastBmp?(prevMode==='fit'?'encoded':'encoded · 100%'):'original';
  }catch(e){}};
  let estT=0,estN=0;
  async function scheduleEst(){if(!box.querySelector('#eCmp'))return;drawPrev();const my=++estN;box.querySelector('#eEst').textContent='…';box.querySelector('#eDelta').textContent='';qR.disabled=fSel.value==='image/png';qR.parentElement.style.opacity=qR.disabled?.45:1;clearTimeout(estT);estT=setTimeout(async()=>{try{
      const b=await make();if(my!==estN||!box.querySelector('#eCmp'))return;
      box.querySelector('#eEst').textContent=b?fmtSize(b.size):'failed';
      if(b){try{lastBmp=await createImageBitmap(b)}catch(e){lastBmp=null}if(!box.querySelector('#eCmp'))return;drawPrev()}
      // compare every format at the same scale (quality applies to WebP/JPEG)
      const cmp=box.querySelector('#eCmp');const fmts=[['image/png','PNG'],['image/webp','WebP'],['image/jpeg','JPEG']].filter(x=>x[1]!=='WebP'||C().canWebP());
      const sizes=await Promise.all(fmts.map(async([m])=>{if(m===fSel.value)return b?b.size:0;let f=sized(scale());if(m==='image/jpeg')f=C().onMatte(f,box.querySelector('#eMt').value);const x=await new Promise(r=>f.toBlob(r,m,+qR.value/100));return x?x.size:0}));
      if(my!==estN||!box.querySelector('#eCmp'))return;
      const min=Math.min(...sizes.filter(Boolean));const mx=Math.max(...sizes);
      cmp.innerHTML=fmts.map(([m,l],i)=>`<button data-f="${m}" class="${m===fSel.value?'on':''}" title="Use ${l}"><span>${l}</span><i style="width:${mx?Math.max(4,Math.round(sizes[i]/mx*100)):0}%"></i><b>${sizes[i]?fmtSize(sizes[i]):'—'}</b>${sizes[i]===min?'<em>smallest</em>':''}</button>`).join('');
      cmp.querySelectorAll('button').forEach(bt=>bt.onclick=()=>{fSel.value=bt.dataset.f;mt();scheduleEst()});
      const png=sizes[0];if(b&&png&&fSel.value!=='image/png'){const pct=Math.round((1-b.size/png)*100);box.querySelector('#eDelta').textContent=pct>0?` · ${pct}% smaller than PNG`:` · ${-pct}% larger than PNG`}
    }catch(e){const x=box.querySelector('#eEst');if(x)x.textContent='failed'}},300)}
  box.querySelector('#eFit').onclick=()=>{prevMode='fit';box.querySelector('#eFit').classList.add('on');box.querySelector('#eOne').classList.remove('on');drawPrev()};
  box.querySelector('#eOne').onclick=()=>{prevMode='one';box.querySelector('#eOne').classList.add('on');box.querySelector('#eFit').classList.remove('on');drawPrev()};
  box.querySelector('#mCancel').onclick=closeModal;
  box.querySelector('#eDl').onclick=async()=>{C().showLoader(true);const b=await make();C().showLoader(false);if(!b){C().toast('Export failed');return}
    const a=document.createElement('a');a.href=URL.createObjectURL(b);const slug=(S().docName||'supreme').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'')||'supreme';a.download=slug+'.'+(fSel.value==='image/jpeg'?'jpg':fSel.value.split('/')[1]);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);closeModal()};
  box.querySelector('#eCopy').onclick=async()=>{try{C().showLoader(true);await C().toClipboard(make);C().showLoader(false);C().toast('Copied to clipboard')}catch(e){C().showLoader(false);C().toast('Copy failed — try download')}};
  drawPrev();scheduleEst();
}
async function copyFlat(){
  try{await C().toClipboard(()=>C().exportFlat('image/png'));C().toast('Copied')}catch(e){C().toast('Copy failed')}
}
function showPane(id){
  try{const b=document.querySelector('#sideTabsEl button[data-pane="'+id+'"]');if(b)b.click()}catch(e){}
}
/* Copy keeps its own clipboard next to the system one, so pasting inside the editor lands exactly where it was copied
   from and works even where the browser blocks clipboard access. With nothing selected, whole layers are copied. */
let clip=null;
const sampleOf=(c)=>{const t=C().mkCanvas(12,12);t.getContext('2d').drawImage(c,0,0,12,12);return t.getContext('2d').getImageData(0,0,12,12).data};
function copyLayer(){
  const L=C().getActive();if(!L)return false;let c=null,x=0,y=0;const T=xfTargets(),sel=C().hasSel(),onMask=S().paintingTarget==='mask'&&L.mask;
  if(!sel&&!onMask){clip={items:T.map(q=>C().cloneItem(q)),t:Date.now()};c=C().mkCanvas(S().docW,S().docH);const g=c.getContext('2d');for(const q of T)C().drawLayerInto(g,Object.assign({},q,{visible:true}));const b=C().alphaBounds(c,0);if(b){const t=C().mkCanvas(b.w,b.h);t.getContext('2d').drawImage(c,-b.x,-b.y);c=t;clip.x=b.x;clip.y=b.y}clip.canvas=c;C().toast(T.length>1?T.length+' layers copied':'“'+L.name+'” copied')}
  else{
    const full=C().mkCanvas(S().docW,S().docH),g=full.getContext('2d');if(onMask)g.drawImage(L.mask,0,0);else if(L.adj)return C().toast('An adjustment has no pixels to copy'),false;else C().drawUnit(g,[Object.assign({},L,{opacity:1,visible:true,blend:'source-over',clip:false,fx:C().isGroup(L)?L.fx:null})]);
    if(sel){g.globalCompositeOperation='destination-in';g.drawImage(C().selCanvas,0,0)}const b=C().alphaBounds(full,0);if(!b){C().toast('The selected area of “'+L.name+'” is empty');return false}
    c=C().mkCanvas(b.w,b.h);c.getContext('2d').drawImage(full,-b.x,-b.y);x=b.x;y=b.y;clip={canvas:c,x,y,t:Date.now()};C().toast('Copied')}
  clip.id=C().uid();clip.sample=sampleOf(c);clip.sys=false;toSystem(clip,c);return true;
}
function cutLayer(){const L=C().getActive();if(!L||!needLeafOrGroup('Cut'))return;if(!C().hasSel()&&S().paintingTarget!=='mask'&&C().leafCount()>1){if(copyLayer()){const T=xfTargets();for(const q of T){const p=C().parentOf(q.id);if(p)p.arr.splice(p.idx,1)}if(!S().layers.length)S().layers.push(C().freshLeaf('Layer 1'));S().activeId=null;C().getActive();C().pushHistory('Cut layer');C().render();refreshLayersUI()}return}
  if(copyLayer())clearNow('Cut')}
function needLeafOrGroup(a){const L=C().getActive();if(!L)return null;return C().isGroup(L)&&!C().hasSel()?L:needLeaf(a)}
function pasteClip(){
  if(!clip)return false;C().boxDone();
  if(clip.items){const A=C().getActive(),p=A&&C().parentOf(A.id);let at=p?p.idx+1:S().layers.length,arr=p?p.arr:S().layers,last=null;for(const q of clip.items){const N=C().cloneItem(q,true);arr.splice(at++,0,N);last=N;C().eachItem([N],z=>{if(z.fillSpec)C().renderFill(z);if(z.mask&&(z.mask.width!==S().docW||z.mask.height!==S().docH)){const m=C().mkCanvas(S().docW,S().docH),g=m.getContext('2d');g.fillStyle=C().maskEdge(z.mask);g.fillRect(0,0,m.width,m.height);g.drawImage(z.mask,0,0);z.mask=m}})}
    if(last){S().activeId=last.id;S().paintingTarget='layer'}C().pushHistory('Paste');if(last)S().pasted=last.id;refreshLayersUI();C().render();return true}
  if(S().paintingTarget==='mask'){const A=C().getActive();if(A&&A.mask){const g=A.mask.getContext('2d');g.drawImage(clip.canvas,clip.x,clip.y);C().pushHistory('Paste into mask');C().render();return true}}
  const L=C().addLayer('Pasted',C().cloneCanvas(clip.canvas)),w=clip.canvas.width,h=clip.canvas.height;let x=clip.x,y=clip.y;if(x>=S().docW||y>=S().docH||x+w<=0||y+h<=0){x=Math.round((S().docW-w)/2);y=Math.round((S().docH-h)/2)}
  L.x=x;L.y=y;C().selClear(true);C().pushHistory('Paste');S().pasted=L.id;refreshLayersUI();C().render();return true;
}
/* ---- onto a layer, into a selection ----
   A paste makes a layer of its own. These two put the picture somewhere else: onto the layer that is active, or behind the selection like through a
   window. The clipboard is often only handed over with Ctrl+V, so a command from the menu may have to wait for the keys. */
let pasteTo=null,awayAt=0;window.addEventListener('blur',()=>{awayAt=Date.now()});window.addEventListener('keydown',(e)=>{if(e.key==='Escape')pasteTo=null},true);
const waiting=()=>{const o=pasteTo;pasteTo=null;return o&&Date.now()-o.t<9e4&&(o.how==='into'?C().hasSel():S().activeId===o.id)?o:null};
const nameOf=(L)=>'“'+String(L.name||'Layer').slice(0,40)+'”';
// all steps since h0 count as one
function oneStep(h0,label){const H=S().history,i=H.indexOf(h0),n=S().hIndex;if(i>=0&&n>i){H[n].label=label;H.splice(i+1,n-i-1);S().hIndex=i+1}try{window.refreshHistUI()}catch(e){}}
/* N's picture becomes part of T; T keeps its mask, effects, opacity and place. */
function stampOn(T,N){C().expandLayerToDoc(T);if(!N.rot){const x=N.x||0,y=N.y||0,X=Math.max(T.x+T.canvas.width,x+N.canvas.width)-Math.min(T.x,x),Y=Math.max(T.y+T.canvas.height,y+N.canvas.height)-Math.min(T.y,y);if(X*Y<=Math.max(4*S().docW*S().docH,6e6))C().growTo(T,x,y,x+N.canvas.width,y+N.canvas.height)}const g=T.canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,-(T.x||0),-(T.y||0));C().drawLayerInto(g,Object.assign({},N,{visible:true,clip:false}));g.restore();const p=C().parentOf(N.id);if(p)p.arr.splice(p.idx,1);S().activeId=T.id;S().paintingTarget='layer';C().rebakePristine(T)}
function pasteOnto(){const L=needLeaf('Pasting');if(!L)return;if(L.adj){C().toast('An adjustment has no pixels to paste on');return}if(!window.SupTools.shown(L)){C().toast(nameOf(L)+' is hidden — show it first');return}return armPaste({how:'onto',id:L.id,name:nameOf(L)})}
function pasteInto(){if(!C().hasSel()){C().toast('Make a selection first');return}return armPaste({how:'into',name:'the selection'})}
const emptyFrame=()=>{const L=C().getActive();return L&&L.frame&&(L.frame.empty||S().tool==='frame')&&window.SupPro&&window.SupTools.shown(L)&&!window.SupTools.lockedOf(L)?L:null};
function toFrame(L,b){C().boxDone();if(b){window.SupPro.placeInFrame(L,b);return}window.SupPro.fillFrame(L,C().cloneCanvas(clip.canvas))}
function pasteHome(){const L=S().pasteOnto?C().getActive():null;return L&&S().paintingTarget!=='mask'&&!C().isGroup(L)&&!L.adj&&!L.textSpec&&!L.fillSpec&&!L.vector&&!L.smart&&!L.s3d&&!L.frame&&!window.SupTools.lockedOf(L)&&window.SupTools.shown(L)?{how:'onto',id:L.id,name:nameOf(L)}:null}
async function armPaste(o){
  let b=null,no=false;try{for(const it of await navigator.clipboard.read()){const t=it.types.find(q=>q.startsWith('image/'));if(t){b=await it.getType(t);break}}}catch(e){no=true}
  if(b)return placePaste(o,b);if(clip&&(!no||clip.t>awayAt))return placePaste(o,null);
  o.t=Date.now();pasteTo=o;C().toast('Now press Ctrl+V: the picture goes '+(o.how==='onto'?'onto ':'into ')+o.name,7000)}
async function placePaste(o,b){
  pasteTo=null;C().boxDone();const T=o.how==='onto'?C().findItem(o.id):C().getActive(),W=S().docW,H=S().docH;if(!T||o.how==='into'&&!C().hasSel())return false;let pic,w,h,x,y;
  if(b){let im=null;try{im=await createImageBitmap(b)}catch(e){C().toast('That picture can’t be opened');return false}pic=C().mkCanvas(im.width,im.height);pic.getContext('2d').drawImage(im,0,0)}else pic=C().cloneCanvas(clip.canvas);
  const iw=pic.width,ih=pic.height,box=o.how==='into'?C().selBounds():null;if(box){const k=Math.max(box.w/iw,box.h/ih);w=Math.max(1,Math.round(iw*k));h=Math.max(1,Math.round(ih*k));x=Math.round(box.x+(box.w-w)/2);y=Math.round(box.y+(box.h-h)/2)}
  else{const k=Math.min(1,W/iw,H/ih);w=Math.max(1,Math.round(iw*k));h=Math.max(1,Math.round(ih*k));x=Math.round((W-w)/2);y=Math.round((H-h)/2);if(!b&&clip.x!=null&&clip.x<W&&clip.y<H&&clip.x+iw>0&&clip.y+ih>0){w=iw;h=ih;x=clip.x;y=clip.y}}
  if(o.how==='onto'&&T.frame&&T.frame.empty){toFrame(T,b);return true}
  const h0=S().history[S().hIndex],c=w===iw&&h===ih?C().cloneCanvas(pic):C().cloneCanvas(C().hqScale(pic,iw,ih,w,h));if(o.how==='onto')S().activeId=T.id;S().paintingTarget='layer';const N=C().addLayer('Pasted',c);N.x=x;N.y=y;try{C().setPristine(N,pic,x,y,w,h)}catch(e){}
  if(box){C().ensureMask();N.maskLink=false;S().paintingTarget='layer';C().selClear(true);C().pushHistory('Paste into selection');oneStep(h0,'Paste into selection');refreshLayersUI();C().render();setTool('move');C().toast('Drag the picture to choose the part you see, F makes it larger or smaller',5000);return true}
  C().selClear(true);C().pushHistory('Paste');refreshLayersUI();C().render();let over=false;
  const end=(ok)=>{if(over)return;over=true;const H=S().history,i=H.indexOf(h0),n=C().findItem(N.id),t=C().findItem(T.id);if(!ok||!n||!t){if(i>=0){C().restoreHist(i);H.length=i+1;try{window.refreshHistUI()}catch(e){}}return}
    stampOn(t,n);C().pushHistory('Paste onto layer');oneStep(h0,'Paste onto layer');refreshLayersUI();C().render();C().toast('Now part of '+nameOf(t))};
  if(S().tool==='transform')setTool('move');setTool('transform');if(!window.SupXForm.isActive()){end(true);return true}window.SupXForm.onEnd(end);C().toast('Put it in place, then press Enter: it becomes part of '+nameOf(T)+'. Esc drops it.',7000);return true}
/* The picture that was just added and the plain layer right below it: the bar under the canvas offers to put the one onto the other. */
function pastedOver(){const N=C().getActive();if(!N||S().pasted!==N.id||C().isGroup(N)||N.adj||N.locked)return null;const p=C().parentOf(N.id),T=p&&p.idx>0?p.arr[p.idx-1]:null;if(!T||C().isGroup(T)||T.adj||window.SupTools.lockedOf(T)||T.visible===false)return null;const H=S().history;for(let i=S().hIndex;i>0;i--){const l=H[i].label||'';if(/^(Paste|Place image)/.test(l))return {N,T,name:nameOf(T)};if(!/^(Move|Nudge|Free transform|Transform|Rotate|Flip|Opacity|Canvas size)/i.test(l))return null}return null}
function ontoBelow(){const q=pastedOver();if(!q)return;stampOn(q.T,q.N);C().pushHistory('Put on the layer below');refreshLayersUI();C().render();C().toast('Now part of '+q.name)}
// a picture from the system clipboard is ours when it is the same size and looks the same as the last copy
async function isOurs(b){if(!clip||!clip.canvas)return false;try{const bm=await createImageBitmap(b),c=clip.canvas;if(bm.width!==c.width||bm.height!==c.height)return false;const s=sampleOf(bm);let d=0;for(let i=0;i<s.length;i++)d+=Math.abs(s[i]-clip.sample[i]);return d/s.length<4}catch(e){return false}}
async function pasteBlob(b){if(await isOurs(b)){pasteClip();return}const f=b instanceof File&&b.name&&b.name!=='image.png'?b:new File([b],'Pasted.png',{type:b.type||'image/png'});C().loadFile(f)}
// everything you see, inside the selection
function copyMerged(){const f=C().getFlatCanvas(),c=C().cloneCanvas(f);let b={x:0,y:0,w:c.width,h:c.height};if(C().hasSel()){const g=c.getContext('2d');g.globalCompositeOperation='destination-in';g.drawImage(C().selCanvas,0,0);b=C().alphaBounds(c,0)}if(!b){C().toast('Nothing visible in the selection');return}
  const t=C().mkCanvas(b.w,b.h);t.getContext('2d').drawImage(c,-b.x,-b.y);clip={canvas:t,x:b.x,y:b.y,t:Date.now(),id:C().uid()};clip.sample=sampleOf(t);toSystem(clip,t);C().toast('Copied what you see')}
// also hands the picture to the system clipboard, where the browser allows that
function toSystem(mine,c){try{C().toClipboard(()=>new Promise(r=>c.toBlob(r,'image/png'))).then(()=>{mine.sys=true}).catch(()=>{})}catch(e){}}
/* Files from a drop, the clipboard or the Open dialog go where they belong: models to the 3D Studio, projects and
   Photoshop files to their own tab, pictures and videos onto the canvas. */
function openFiles(list){
  try{window.SupStart&&window.SupStart.hide()}catch(e){}
  const fs=[...(list||[])].filter(Boolean);if(!fs.length)return;const X=window.Sup3D,ext=(f)=>String(f.name||'').split('.').pop().toLowerCase();
  if(X&&X.importFiles&&(fs.some(X.isModel)||X.isOpen())){X.importFiles(fs);return}
  for(const f of fs){const x=ext(f);if(x==='psd'||x==='psb'){window.SupPSD.open(f)}else if(x==='abr')window.SupPSD.brushes(f);else if(window.SupPlug&&window.SupPlug.opens(f.name))window.SupPlug.openFile(f);else if(x==='js'&&window.SupPlugUI)window.SupPlugUI.fromFile(f);else if(x==='json'||f.type==='application/json')C().openProjectFile(f);else C().loadFile(f)}
}
// the menu command: ask the browser for the clipboard, else use our own copy
async function pasteImage(){
  try{const items=await navigator.clipboard.read();for(const it of items){const t=it.types.find(q=>q.startsWith('image/'));if(t){await pasteBlob(await it.getType(t));return}}}catch(e){if(pasteClip())return;C().toast('The browser blocks the clipboard here — press Ctrl+V instead');return}
  if(!pasteClip())C().toast('Nothing to paste — copy a picture or a layer first');
}
/* What Delete and Fill work on: the layer's pixels, or its mask when that is targeted; always through the selection. */
function paintArea(label,draw){
  if(!needLeaf(label))return false;const L=C().getActive();if(!window.SupTools.shown(L)){C().toast('“'+L.name+'” is hidden — show it first');return false}
  const T=window.SupTools.activeTarget();if(!T)return false;const W=S().docW,H=S().docH,t=C().mkCanvas(W,H),g=t.getContext('2d'),x=T.canvas.getContext('2d');draw(g,W,H,T);g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;if(C().hasSel()&&!T.free){g.globalCompositeOperation='destination-in';g.drawImage(C().selCanvas,0,0)}if(T.keep&&!T.isMask){g.globalCompositeOperation='destination-in';g.drawImage(T.canvas,T.ox,T.oy)}
  x.save();x.setTransform(1,0,0,1,0,0);if(T.erase)x.globalCompositeOperation='destination-out';else if(T.mode&&window.SupBlendX.has(T.mode)){const q=C().mkCanvas(x.canvas.width,x.canvas.height);q.getContext('2d').drawImage(t,-T.ox,-T.oy);window.SupBlendX.mix(x,q,T.mode,T.op==null?1:T.op,-T.ox,-T.oy);T._done=true}else if(T.mode)x.globalCompositeOperation=T.mode;if(!T._done){if(T.op!=null)x.globalAlpha=T.op;x.drawImage(t,-T.ox,-T.oy)}x.restore();if(!T.isMask)C().rebakePristine(T.layer);C().pushHistory(label);C().render();return true}
const grayOf=(hex)=>{const c=C().hexToRgb(hex),v=Math.round(0.299*c.r+0.587*c.g+0.114*c.b);return `rgb(${v},${v},${v})`};
function clearNow(label){
  const L=C().getActive();if(!L)return;if(!C().hasSel()&&S().paintingTarget==='layer'&&!L.adj&&!C().isGroup(L)){if(!needLeaf('Clear'))return;L.canvas=C().mkCanvas(L.canvas.width,L.canvas.height);C().rebakePristine(L);C().pushHistory(label||'Delete');C().render();return}
  paintArea(label||'Delete',(g,W,H,T)=>{if(T.isMask)g.fillStyle=grayOf(S().back);else{T.erase=true;g.fillStyle='#000'}g.fillRect(0,0,W,H)});
}
function fillWith(hex,label){const A=C().getActive();if(A&&!C().hasSel()&&S().paintingTarget==='layer'){if(A.textSpec){if(needLeaf(label))window.SupText.style({color:hex});return}if(A.fillSpec&&A.fillSpec.t==='solid'){if(needLeaf(label)){A.fillSpec=window.SupAdjust.cleanFill(Object.assign({},A.fillSpec,{color:hex}));C().renderFill(A);C().pushHistory(label);C().render();refreshLayersUI()}return}}paintArea(label,(g,W,H,T)=>{g.fillStyle=T.isMask?grayOf(hex):hex;g.fillRect(0,0,W,H)})}
// Edit › Fill… and Edit › Stroke…
const modeOpts=(v)=>window.SupLayers.BLN.filter(Boolean).map(b=>{const k=b[0]==='normal'?'source-over':b[0];return `<option value="${k}" ${k===v?'selected':''}>${b[1]}</option>`}).join('');
const adjNum=(k,l,v,a,b)=>`<div class="adjR"><label>${l}</label><input type="number" data-k="${k}" min="${a}" max="${b}" value="${v}"><input type="range" data-k="${k}" min="${a}" max="${b}" value="${v}" aria-label="${l}"></div>`;
function wireAdj(host,o,update,more){host.querySelectorAll('[data-k]').forEach(i=>{const k=i.dataset.k,ev=i.type==='checkbox'||i.tagName==='SELECT'?'onchange':'oninput';i[ev]=()=>{if(i.type==='number'||i.type==='range'){const n=i.type==='range'?'number':'range',v=Math.max(+i.min,Math.min(+i.max,+i.value||0));o[k]=v;const t=host.querySelector(`input[data-k="${k}"][type=${n}]`);if(t)t.value=v}else o[k]=i.type==='checkbox'?i.checked:i.value;more&&more();update()}})}
let lastFill={use:'fore',color:'#ff8800',pat:'dots',size:40,mode:'source-over',op:100,keep:false},lastStroke={size:4,pos:'center',mode:'source-over',op:100};
function modalFill(){
  const A=window.SupAdjust;A.css();const o=Object.assign({},lastFill),col=()=>({fore:S().fore,back:S().back,other:o.color,black:'#000000',gray:'#808080',white:'#ffffff'})[o.use]||S().fore;
  previewDialog({title:'Fill',label:'Fill',build:(host,update)=>{host.innerHTML=`<div class="adj"><div class="adjS"><label>Contents</label><select data-k="use">${[['fore','Foreground color'],['back','Background color'],['other','Color…'],['pat','Pattern'],['black','Black'],['gray','50% gray'],['white','White']].map(q=>`<option value="${q[0]}" ${q[0]===o.use?'selected':''}>${q[1]}</option>`).join('')}</select></div>
     <div class="adjS" data-w="other"><label>Color</label><input type="color" data-k="color" value="${o.color}"></div><div class="adjS" data-w="pat"><label>Pattern</label><select data-k="pat">${Object.keys(A.PATS).map(q=>`<option value="${q}" ${q===o.pat?'selected':''}>${A.PATS[q][0]}</option>`).join('')}</select></div><div data-w="pat">${adjNum('size','Size',o.size,4,400)}</div>
     <div class="adjS"><label>Mode</label><select data-k="mode">${modeOpts(o.mode)}</select></div>${adjNum('op','Opacity %',o.op,1,100)}<label class="adjC"><input type="checkbox" data-k="keep" ${o.keep?'checked':''}> Only where the layer already has paint</label></div>`;
     const vis=()=>host.querySelectorAll('[data-w]').forEach(e=>e.style.display=e.dataset.w===o.use?'':'none');vis();wireAdj(host,o,update,vis)},
   apply:(pv)=>{if(!pv)lastFill=Object.assign({},o,{keep:false});return paintArea('Fill',(g,W,H,T)=>{T.mode=o.mode;T.op=o.op/100;T.keep=o.keep;if(o.use==='pat')A.paintFill(g,{t:'pat',pat:o.pat,size:o.size,fg:S().fore,bg:null,angle:0},W,H);else{g.fillStyle=T.isMask?grayOf(col()):col();g.fillRect(0,0,W,H)}})}});
}
function modalStroke(){ // along the selection, or round everything on the layer
  const L=C().getActive();if(!L)return;window.SupAdjust.css();const o=Object.assign({},lastStroke,{color:S().fore}),sel=C().hasSel();if(!sel&&!C().isGroup(L)&&!C().alphaBounds(L.canvas,0)){C().toast('Make a selection first');return}
  const edge=C().mkCanvas(S().docW,S().docH);{const e=edge.getContext('2d');if(sel)e.drawImage(C().selCanvas,0,0);else C().drawUnit(e,[Object.assign({},L,{opacity:1,fill:1,visible:true,blend:'source-over',clip:false,fx:null,mask:null})])}
  previewDialog({title:'Stroke',label:'Stroke',build:(host,update)=>{host.innerHTML=`<div class="adj">${adjNum('size','Width px',o.size,1,250)}<div class="adjS"><label>Color</label><input type="color" data-k="color" value="${o.color}"></div><div class="adjS"><label>Location</label><select data-k="pos">${[['inside','Inside'],['center','Center'],['outside','Outside']].map(q=>`<option value="${q[0]}" ${q[0]===o.pos?'selected':''}>${q[1]}</option>`).join('')}</select></div>
     <div class="adjS"><label>Mode</label><select data-k="mode">${modeOpts(o.mode)}</select></div>${adjNum('op','Opacity %',o.op,1,100)}</div>`;wireAdj(host,o,update)},
   apply:(pv)=>{if(!pv)lastStroke=Object.assign({},o,{color:undefined});return paintArea('Stroke',(g,W,H,T)=>{T.free=true;T.mode=o.mode;T.op=o.op/100;const q=C().freshLeaf('s',edge);q.fill=0;q.fx=window.SupStyle.normFx({stroke:{on:true,size:o.size,position:o.pos,color:T.isMask?C().rgbToHex(...(()=>{const c=C().hexToRgb(o.color),v=Math.round(0.299*c.r+0.587*c.g+0.114*c.b);return [v,v,v]})()):o.color,opacity:100}});const p=C().layerPic(q);g.drawImage(p.c,p.dx,p.dy)})}});
}
function fillForeground(){fillWith(S().fore,'Fill foreground')}
function fillBackground(){fillWith(S().back,'Fill background')}
function layerViaCopy(cut){
  const L=C().getActive();if(!L)return;if(!C().hasSel()){if(!cut)C().duplicateLayer();else C().toast('Select an area to cut to a new layer');return}
  if(!needLeaf('Layer via copy')||L.adj)return;if(cut)C().expandLayerToDoc(L);
  const c=C().mkCanvas(S().docW,S().docH),x=c.getContext('2d');C().drawUnit(x,[Object.assign({},L,{opacity:1,visible:true,blend:'source-over',clip:false,fx:null,mask:null,fill:1})]);x.globalCompositeOperation='destination-in';x.drawImage(C().selCanvas,0,0);const b=C().alphaBounds(c,0);if(!b){C().toast('The selected area of “'+L.name+'” is empty');return}
  const t=C().mkCanvas(b.w,b.h);t.getContext('2d').drawImage(c,-b.x,-b.y);const pm=cut&&window.SupXForm.punchFor&&window.SupXForm.punchFor(),sc=pm||C().snapCanvas(C().selCanvas);
  const N=C().addLayer(cut?'Layer via cut':'Layer via copy',t);N.x=b.x;N.y=b.y;for(const k of ['opacity','blend'])N[k]=L[k];
  if(cut){const g=L.canvas.getContext('2d');g.save();g.globalCompositeOperation='destination-out';g.drawImage(sc,-(L.x||0),-(L.y||0));g.restore();C().rebakePristine(L)}
  C().selClear(true);C().pushHistory(cut?'Layer via cut':'Layer via copy');refreshLayersUI();C().render();
}
// Delete: the selected pixels, or everything on the layer; folders, text, shapes and adjustments go as a whole
function clearInsideSel(){
  const L=C().getActive();if(!L)return;const whole=!C().hasSel()&&S().paintingTarget==='layer',odd=C().isGroup(L)||L.adj||L.fillSpec||L.textSpec||L.vector||L.sym||L.s3d;
  let many=false;try{many=window.SupMulti.selectedItems().length>1}catch(e){}
  if(whole&&(odd||many)){if(many)window.SupMulti.del();else deleteLayerWarn();return}
  confirmDestructive('content','Delete pixels?',(whole?'Clear the whole active layer?':'Clear the pixels inside the selection?')+' Undo with Ctrl+Z.','Delete').then(ok=>{if(ok)clearNow()});
}
function deleteLayerWarn(){
  const L=C().getActive();if(!L)return;
  if(C().leafCount()<=1){C().toast('At least one layer required');return}
  const nm=String(L.name||'Layer').replace(/</g,'&lt;');
  confirmDestructive('layer','Delete layer?','Delete “'+nm+'”? Undo with Ctrl+Z.','Delete layer').then(ok=>{if(ok)C().deleteLayer()});
}
function mergeDownWarn(){
  const L=C().getActive();if(!L)return;
  if(C().leafCount()<=1){C().toast('Nothing below to merge');return}
  const nm=String(L.name||'Layer').replace(/</g,'&lt;');
  confirmDestructive('merge','Merge down?','Merge “'+nm+'” into the layer below? The top layer is removed. Undo with Ctrl+Z.','Merge').then(ok=>{if(ok)C().mergeDown()});
}
function flattenWarn(){
  if(C().leafCount()<=1)return;
  confirmDestructive('flatten','Flatten image?','Collapse all '+S().layers.length+' layers into one? Undo with Ctrl+Z.','Flatten').then(ok=>{if(ok)C().flattenAll()});
}
function applyMaskWarn(){
  const L=C().getActive();if(!L||!L.mask)return;
  confirmDestructive('mask','Apply mask?','Bake the mask into the layer and remove the mask? Undo with Ctrl+Z.','Apply').then(ok=>{if(ok)C().applyMask()});
}
function deleteMaskWarn(){
  const L=C().getActive();if(!L||!L.mask){C().toast('No mask to delete');return}
  confirmDestructive('mask','Delete mask?','Remove the mask without applying it? Undo with Ctrl+Z.','Delete mask').then(ok=>{if(ok)dropMask(L)});
}
function dropMask(L){L.mask=null;L.maskOff=L.maskView=undefined;if(S().paintingTarget==='mask')S().paintingTarget='layer';C().pushHistory('Delete mask');C().render();refreshLayersUI();refreshInspector()}
function clearHistWarn(){
  confirmDestructive('history','Clear history?','Forget all undo steps? This cannot be undone.','Clear').then(ok=>{
    if(!ok)return;const cur=S().history[S().hIndex];S().history=cur?[cur]:[];S().hIndex=S().history.length-1;refreshHistUI();
  });
}
function xfTargets(){const A=C().getActive();if(!A)return [];try{const it=window.SupMulti&&window.SupMulti.selectedItems();if(it&&it.length>1&&it.includes(A))return it}catch(e){}return [A]}
function xfGuard(){const T=xfTargets();if(!T.length)return null;const lk=T.map(L=>window.SupTools.lockedOf(L)).find(Boolean);if(lk){C().toast('“'+lk.name+'” is locked — click its lock to edit it');return null}return T}
function flipLayer(h){const T=xfGuard();if(!T)return;if(C().hasSel()&&T.length===1&&!C().isGroup(T[0])&&!T[0].adj){try{window.SupXForm.open();if(window.SupXForm.isActive()){window.SupXForm.set(h?{flipH:true}:{flipV:true});window.SupXForm.commit()}}catch(e){console.warn(e)}return}
  if(!window.SupLayerXf.flip(T,h))C().toast('“'+T[0].name+'” is empty — nothing to flip');refreshLayersUI();refreshInspector()}
function flipH(){flipLayer(true)}
function flipV(){flipLayer(false)}
function modalRotateCanvas(){
  const box=openModal(`<h2 data-size="M">Rotate canvas</h2><div class="wn2"><div>
   <label class="wnF"><span>Angle</span><span class="wnU"><input type="number" id="rcA" value="90" step="0.1" min="-360" max="360"><i>°</i></span></label><div id="rcQ"></div>
   <div class="wnH">Direction</div><div class="wnG" role="radiogroup" aria-label="Direction"><label><input type="radio" name="rcD" value="1" checked>${ico('rotate-cw')}Clockwise</label><label title="Counter-clockwise"><input type="radio" name="rcD" value="-1">${ico('rotate-ccw')}Counter</label></div>
  </div><div><div class="wnV"><canvas id="rcP" aria-label="Preview"></canvas></div><p class="wnN" id="rcI"></p></div></div><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Rotate</button></div>`);
  const page=window.SupWin.paper(box.querySelector('#rcP'),222,190),show=()=>{const i=box.querySelector('#rcA');if(!i)return;const W=S().docW,H=S().docH,t=((+i.value||0)*+box.querySelector('[name=rcD]:checked').value)*Math.PI/180,c=Math.cos(t),s=Math.sin(t),w=Math.min(8192,Math.round(Math.abs(W*c)+Math.abs(H*s))),h=Math.min(8192,Math.round(Math.abs(W*s)+Math.abs(H*c)));page({w,h,M:[c,s,-s,c,w/2-c*W/2+s*H/2,h/2-s*W/2-c*H/2]});box.querySelector('#rcI').innerHTML=`<b>${w} × ${h} px</b>`};
  window.SupWin.quick(box.querySelector('#rcQ'),[[15,'15°'],[45,'45°'],[90,'90°'],[180,'180°']],box.querySelector('#rcA'));for(const t of ['input','change'])box.addEventListener(t,show,{signal:box.life.signal});show();
  box.querySelector('#mCancel').onclick=closeModal;box.querySelector('#mOk').onclick=()=>{const a=(+box.querySelector('#rcA').value||0)*+box.querySelector('[name=rcD]:checked').value;closeModal();if(a){C().rotateCanvas(a);C().fitZoom()}};
}
function cropToSelection(){const b=C().selBounds();if(!b){C().toast('Make a selection first');return}C().cropTo(b.x,b.y,b.w,b.h,null);C().selClear(true);C().pushHistory('Crop to selection');C().render();C().fitZoom()}
function toggleTarget(){
  const L=C().getActive();if(!L)return;
  if(!L.mask){C().ensureMask();S().paintingTarget='mask'}else S().paintingTarget=S().paintingTarget==='mask'?'layer':'mask';
  C().render();refreshLayersUI();refreshInspector();C().toast('Painting: '+S().paintingTarget);}

// ---------- Layer-menu availability (greyed until the right layer exists) ----------
function saveNow(){if(window.SupWork&&window.SupWork.inContents&&window.SupWork.inContents())window.SupWork.saveContents();else C().downloadProject()}
function layAct(){try{return C().getActive()}catch(e){return null}}
function layIsLeaf(){const L=layAct();return !!(L&&!(C().isGroup&&C().isGroup(L)))}
function layHasMask(){const L=layAct();return !!(L&&L.mask)}
function layIsSmart(){const L=layAct();return !!(L&&!L.type&&L.smart)}
function layCanDel(){const L=layAct();return !!(L&&(C().leafCount()>1||(S().layers||[]).length>1))}
function layCanMerge(){const L=layAct();if(!L)return false;try{const p=C().parentOf(L.id);if(p&&p.arr.length>1)return true}catch(e){}return C().leafCount()>1}
function layCanArrange(){const L=layAct();if(!L)return false;try{const p=C().parentOf(L.id);return !!(p&&p.arr.length>1)}catch(e){return false}}
function layStyled(){try{const L=layAct();return !!(L&&!L.type&&window.SupStyle&&window.SupStyle.anyOn(L.fx))}catch(e){return false}}
function groupActiveLayers(){
  const A=C().getActive();if(!A){C().toast('Nothing to group');return}
  try{if(window.SupMulti&&window.SupMulti.selectedItems().length>1){window.SupMulti.group();return}}catch(e){}
  const p=C().parentOf(A.id);if(!p||p.idx<0)return;let n=1;C().eachItem(null,L=>{if(C().isGroup(L))n++});
  // a layer clipped to the one below stays clipped as a folder, so the picture doesn't change
  const G={id:C().uid(),name:'Group '+n,type:'group',children:[A],collapsed:false,opacity:1,visible:true,locked:false,rot:0,clip:!!A.clip};A.clip=false;
  p.arr[p.idx]=G;S().activeId=G.id;C().pushHistory('Group layers');C().render();refreshLayersUI();refreshInspector();
}
function arrangeActive(where){
  const L=C().getActive();if(!L)return;const p=C().parentOf(L.id);if(!p||p.arr.length<2){C().toast('Nothing to arrange');return}
  const i=p.idx,n=p.arr.length-1,j=where==='front'?n:where==='back'?0:where==='forward'?Math.min(n,i+1):Math.max(0,i-1);if(j===i)return;
  p.arr.splice(i,1);p.arr.splice(j,0,L);C().pushHistory({front:'Bring to front',back:'Send to back',forward:'Bring forward',backward:'Send backward'}[where]||'Arrange');C().render();refreshLayersUI();
}
function duplicateIntoNew(){
  const L=C().getActive();if(!L)return;const N=C().cloneItem(L,true),w=S().docW,h=S().docH,nm=S().docName||'Untitled';N.clip=false;N.visible=true;
  if(window.SupWork)window.SupWork.newTab(false);C().newDocument(w,h,'transparent');S().docName=nm+' — '+L.name;refreshDocName();S().layers=[N];S().activeId=N.id;S().canvasLocked=true;S().history=[];S().hIndex=-1;C().pushHistory('Duplicate into new');C().render();refreshLayersUI();refreshInspector();C().toast('Opened in its own tab');
}
function clearLayerStyle(){
  const L=C().getActive();if(!L||(C().isGroup&&C().isGroup(L)))return;
  try{L.fx=window.SupStyle?window.SupStyle.DEF():{}}catch(e){L.fx={}}
  if(L._style)delete L._style;
  C().pushHistory('Clear layer style');C().render();refreshLayersUI();refreshInspector();
}
function rasterizeLayerStyle(){
  if(window.SupPlug&&window.SupPlug.busy()){window.SupPlug.sure(()=>C().getFlatCanvas()).then(rasterizeLayerStyle);return}
  const L=C().getActive();if(!L||C().isGroup(L)||!needLeaf('Rasterize'))return;const m=L.mask;L.mask=null;const p=C().layerPic(Object.assign({},L));L.mask=m; // the mask stays a mask
  const c=C().cloneCanvas(p.c);if(L.rot){const w=L.canvas.width,h=L.canvas.height,M=window.SupLayerXf.placeOf(L),q=C().mapPt(M,p.dx+c.width/2,p.dy+c.height/2);L.x=q[0]-c.width/2;L.y=q[1]-c.height/2}else{L.x=(L.x||0)+p.dx;L.y=(L.y||0)+p.dy}
  L.canvas=c;L.fill=1;L.fx=window.SupStyle.DEF();L.mods=[];L.fmask=undefined;L.fmOff=undefined;C().toPixels(L,true);L.pristine=null;C().pushHistory('Rasterize layer style');C().render();refreshLayersUI();refreshInspector();
}
function newTextLayer(){openTextAt({x:Math.round(S().docW/2),y:Math.round(S().docH/2)},{align:'center'})}
function fillSolidNew(){window.SupAdjust.addFill('solid')}
function fillGradientNew(){window.SupAdjust.addFill('grad')}

// ---------- text (Character + Paragraph) ----------
const TEXT_FONTS=[
 ['Sans','Inter, Arial, Helvetica, sans-serif','Arial, Helvetica, sans-serif','Verdana, Geneva, sans-serif','Tahoma, Geneva, sans-serif','Trebuchet MS, Verdana, sans-serif','Impact, Charcoal, sans-serif','Arial Black, Gadget, sans-serif','Comic Sans MS, Comic Sans, cursive'],
 ['Serif','Georgia, Times New Roman, serif','Times New Roman, Times, serif','Garamond, Baskerville, serif','Palatino, Palatino Linotype, serif','Didot, Bodoni MT, serif'],
 ['Mono','Courier New, Courier, monospace','Menlo, Consolas, monospace','Consolas, Monaco, monospace'],
 ['CJK','Hiragino Sans, Hiragino Kaku Gothic ProN, Noto Sans JP, Meiryo, MS Gothic, sans-serif','Microsoft YaHei, PingFang SC, SimHei, sans-serif','Malgun Gothic, Apple SD Gothic Neo, Noto Sans KR, sans-serif'],
 ['Fun','Brush Script MT, cursive'],
];
// ---------- text fonts that actually exist + custom fonts ----------
// Canvas silently falls back when a face is missing, so detect availability
// with the classic width-compare trick and mark absent faces in the picker.
const FONT_PROBE='Hamburgefonstiv0123456789';
const FONT_OK={};
function firstFamily(stack){try{return String(stack).split(',')[0].trim().replace(/^["']+|["']+$/g,'')}catch(e){return 'sans-serif'}}
function fontAvailable(fam){
  if(!fam)return false;
  if(FONT_OK[fam]!==undefined)return FONT_OK[fam];
  let ok=true;
  try{
    const c=document.createElement('canvas'),x=c.getContext('2d');
    const base=['monospace','sans-serif','serif'].map(g=>{x.font='72px '+g;return x.measureText(FONT_PROBE).width});
    x.font='72px "'+fam+'", monospace';const m0=x.measureText(FONT_PROBE).width;
    x.font='72px "'+fam+'", sans-serif';const m1=x.measureText(FONT_PROBE).width;
    x.font='72px "'+fam+'", serif';const m2=x.measureText(FONT_PROBE).width;
    ok=(m0!==base[0]||m1!==base[1]||m2!==base[2]);
  }catch(e){ok=true}
  FONT_OK[fam]=ok;return ok;
}
// custom fonts: google faces persist (localStorage), uploads live session-only
let CUSTOM_FONTS=[];
try{CUSTOM_FONTS=JSON.parse(localStorage.getItem('supFonts')||'[]')||[]}catch(e){CUSTOM_FONTS=[]}
if(!Array.isArray(CUSTOM_FONTS))CUSTOM_FONTS=[];
// only keep entries that pass the same check as when they were added
CUSTOM_FONTS=CUSTOM_FONTS.filter(f=>f&&f.kind==='google'&&/^[A-Za-z0-9 ]{2,40}$/.test(String(f.name))).map(f=>({kind:'google',name:String(f.name),stack:"'"+f.name+"', sans-serif"}));
const SESSION_FONTS=[];
// bundled fonts ship with the app (src/fonts/) — always available, no download
const BUNDLED_FONTS=[
  {kind:'bundled',name:'Bangers',stack:"'Bangers', Impact, sans-serif",faces:[['src/fonts/bangers.woff2']]},
  {kind:'bundled',name:'Luckiest Guy',stack:"'Luckiest Guy', Impact, sans-serif",faces:[['src/fonts/luckiest-guy.woff2']]},
  {kind:'bundled',name:'Rubik Mono One',stack:"'Rubik Mono One', Impact, sans-serif",faces:[['src/fonts/rubik-mono-one.woff2']]},
  {kind:'bundled',name:'Permanent Marker',stack:"'Permanent Marker', cursive",faces:[['src/fonts/permanent-marker.woff2']]},
  {kind:'bundled',name:'Comic Neue',stack:"'Comic Neue', 'Comic Sans MS', cursive",faces:[['src/fonts/comic-neue-400-normal.woff2'],['src/fonts/comic-neue-700-normal.woff2','700'],['src/fonts/comic-neue-400-italic.woff2','400','italic'],['src/fonts/comic-neue-700-italic.woff2','700','italic']]},
  {kind:'bundled',name:'Anton',stack:"'Anton', Impact, sans-serif",faces:[['src/fonts/anton.woff2']]},
  {kind:'bundled',name:'Montserrat',stack:"'Montserrat', Inter, sans-serif",faces:[['src/fonts/montserrat-500.woff2'],['src/fonts/montserrat-800.woff2','700']]},
  {kind:'bundled',name:'Playfair Display',stack:"'Playfair Display', Georgia, serif",faces:[['src/fonts/playfair-400.woff2'],['src/fonts/playfair-700.woff2','700'],['src/fonts/playfair-400-italic.woff2','400','italic']]},
  {kind:'bundled',name:'Pacifico',stack:"'Pacifico', cursive",faces:[['src/fonts/pacifico.woff2']]},
  {kind:'bundled',name:'Press Start 2P',stack:"'Press Start 2P', monospace",faces:[['src/fonts/press-start-2p.woff2']]}];
function saveCustomFonts(){try{localStorage.setItem('supFonts',JSON.stringify(CUSTOM_FONTS.filter(f=>f&&f.kind==='google'&&f.name&&f.stack).slice(0,40)))}catch(e){}}
function customFontEntries(){
  const out=[],seen={};
  for(const f of BUNDLED_FONTS.concat(CUSTOM_FONTS,SESSION_FONTS)){
    if(f&&f.name&&f.stack&&!seen[f.name]){seen[f.name]=1;out.push(f)}
  }
  return out;
}
function textFontOptions(sel){
  let h='';
  const customs=customFontEntries();
  if(sel&&!customs.some(c=>c.stack===sel)&&!TEXT_FONTS.some(g=>g.includes(sel)))h+='<option value="'+escT(sel)+'" selected style="font-family:'+escT(sel)+'">'+escT(firstFamily(sel))+(fontAvailable(firstFamily(sel))?'':' (missing)')+'</option>';
  if(customs.length){
    h+='<optgroup label="Comic & my fonts">';
    for(const c of customs)h+='<option value="'+escT(c.stack)+'"'+(c.stack===sel?' selected':'')+' style="font-family:'+escT(c.stack)+'">'+escT(c.name)+'</option>';
    h+='</optgroup>';
  }
  for(const [grp,...fams] of TEXT_FONTS){
    h+='<optgroup label="'+grp+'">';
    for(const f of fams){
      const fam=firstFamily(f),ok=fontAvailable(fam);
      h+='<option value="'+f+'"'+(f===sel?' selected':'')+' style="font-family:'+f+'"'+(ok?'':' data-missing="1"')+'>'+fam+(ok?'':' (missing)')+'</option>';
    }
    h+='</optgroup>';
  }
  return h;
}
// wait for a face (loaded via link, Google fetch or upload) before baking
// pixels, so the canvas can't silently bake the fallback mid-load
const FONT_LOADED={};
async function ensureFont(stack,size,bold,italic){
  const fam=firstFamily(stack);if(!fam)return false;
  const key=fam+'|'+Math.round(size)+'|'+(bold?1:0)+'|'+(italic?1:0);
  if(FONT_LOADED[key])return true;
  const style=(italic?'italic ':'')+(bold?'700 ':'')+Math.max(8,Math.round(size))+'px "'+fam+'"';
  try{
    await Promise.race([
      (async()=>{try{await document.fonts.load(style,FONT_PROBE)}catch(e){}try{await document.fonts.ready}catch(e){}})(),
      new Promise(res=>setTimeout(res,3000))]);
  }catch(e){}
  let ok=false;
  try{ok=document.fonts.check(style,FONT_PROBE)}catch(e){ok=true}
  if(ok)FONT_LOADED[key]=true;
  return ok;
}
const webFonts=new Map();
function webFont(name){if(!webFonts.has(name))webFonts.set(name,(async()=>{
    for(const q of [':ital,wght@0,400;0,700;1,400;1,700',':wght@400;700','']){
      const l=document.createElement('link');l.rel='stylesheet';l.dataset.gfont=name;l.href='https://fonts.googleapis.com/css2?family='+name.replace(/ /g,'+')+q+'&display=swap';
      const ok=await new Promise(r=>{l.onload=()=>r(true);l.onerror=()=>r(false);setTimeout(()=>r(false),8000);document.head.appendChild(l)});if(ok)return true;l.remove()}
    const base='https://cdn.jsdelivr.net/npm/@fontsource/'+name.toLowerCase().replace(/ /g,'-')+'/',slug=name.toLowerCase().replace(/ /g,'-');let n=0;
    try{const r=await fetch(base+'metadata.json');if(!r.ok)return false;const m=await r.json(),has=(a,v)=>Array.isArray(a)&&a.map(String).includes(String(v));
      for(const w of ['400','700'])for(const s of ['normal','italic'])for(const set of ['latin','japanese']){if(!has(m.weights,w)||!has(m.styles,s)||!has(m.subsets,set))continue;
        try{const q=await fetch(base+'files/'+slug+'-'+set+'-'+w+'-'+s+'.woff2');if(!q.ok)continue;const f=new FontFace(name,await q.arrayBuffer(),Object.assign({weight:w,style:s},set==='japanese'?{unicodeRange:'U+3000-30FF,U+31F0-31FF,U+3400-9FFF,U+F900-FAFF,U+FF00-FFEF'}:{}));await f.load();document.fonts.add(f);n++}catch(e){}}}catch(e){}
    return n>0})().then(ok=>{if(!ok)webFonts.delete(name);return ok}));return webFonts.get(name)}
async function loadGoogleFont(name){
  name=String(name||'').trim().replace(/\s+/g,' ');
  if(!/^[A-Za-z0-9 ]{2,40}$/.test(name)){C().toast('Enter a Google Fonts name (e.g. Pacifico)');return false}
  try{window.supLoader&&window.supLoader(true)}catch(e){}
  try{
    await webFont(name);
    const stack="'"+name+"', sans-serif";
    const ok=await ensureFont(stack,72,true,true);
    if(ok){
      if(!CUSTOM_FONTS.some(f=>f.name===name))CUSTOM_FONTS.push({kind:'google',name:name,stack:stack});
      saveCustomFonts();
      C().toast('Font added: '+name);
      return true;
    }
    C().toast('Could not load '+name+' — check the spelling');
    return false;
  }catch(e){C().toast('Could not load '+name+' (network?)');return false}
  finally{try{window.supLoader&&window.supLoader(false)}catch(e){}}
}
async function uploadFontFile(file){
  if(!file)return false;
  if(!/\.(ttf|otf|woff2?)$/i.test(file.name||'')){C().toast('Use a .ttf, .otf or .woff file');return false}
  const stem=String(file.name).replace(/\.[^.]+$/,'').replace(/[^A-Za-z0-9 ]/g,' ').trim().replace(/\s+/g,' ').slice(0,40)||'Custom';
  try{window.supLoader&&window.supLoader(true)}catch(e){}
  try{
    const buf=await file.arrayBuffer();
    const face=new FontFace(stem,buf);
    await face.load();document.fonts.add(face);
    if(!SESSION_FONTS.some(f=>f.name===stem)&&!CUSTOM_FONTS.some(f=>f.name===stem))SESSION_FONTS.push({kind:'file',name:stem,stack:"'"+stem+"', sans-serif"});lastUpload="'"+stem+"', sans-serif";
    C().toast('Font installed for this session: '+stem);
    return true;
  }catch(e){C().toast('Could not read that font file');return false}
  finally{try{window.supLoader&&window.supLoader(false)}catch(e){}}
}
function bootCustomFonts(){
  try{for(const f of CUSTOM_FONTS){
    if(!f||f.kind!=='google'||!f.name)continue;
    webFont(f.name);
  }}catch(e){}
}
try{bootCustomFonts()}catch(e){}
// bundled faces (src/fonts/): fetch + register silently at boot — the
// picker lists them regardless, falling back until the file arrives
async function bootBundledFonts(){
  await Promise.all(BUNDLED_FONTS.flatMap(f=>f.faces.map(async([file,weight,style])=>{
    try{const res=await fetch(file);if(!res.ok)return;const face=new FontFace(f.name,await res.arrayBuffer(),{weight:weight||'400',style:style||'normal'});await face.load();document.fonts.add(face)}catch(e){}
  })));
}
let bundled=Promise.resolve();try{bundled=bootBundledFonts()}catch(e){}
// fonts installed on this computer, when the browser lets the page list them
let lastUpload='';
function addLocalFonts(names){let n=0;for(const f of names){const name=String(f).replace(/[^\p{L}\p{N} ._-]/gu,'').trim().slice(0,60);if(!name||SESSION_FONTS.some(q=>q.name===name)||CUSTOM_FONTS.some(q=>q.name===name))continue;SESSION_FONTS.push({kind:'local',name,stack:"'"+name+"', sans-serif"});n++}SESSION_FONTS.sort((a,b)=>a.name.localeCompare(b.name));return n}
// typing happens on the canvas: supreme-text.js
function openTextAt(p,preset){if(S().tool!=='text')setTool('text');return window.SupText.create(p?p.x:S().docW/2,p?p.y:S().docH/2,preset||{})}
function editTextLayer(){window.SupText.edit()}

// ---------- background removal / guides / layout ----------
// ---------- Mask properties (density / feather / invert / rubylith) ----------
function modalMaskProps(){
  const L=C().getActive();if(!L){C().toast('No layer');return}
  if(!L.mask){C().toast('No mask — use Add / show mask first');return}
  if(L.maskDensity==null)L.maskDensity=100;if(L.maskFeather==null)L.maskFeather=0;
  const box=openModal(`<h2 data-sub="${escT(L.name||'')}">Mask properties</h2>
  <div class="frow"><label title="How strongly the mask hides">Density</label><input type="range" id="mkD" min="0" max="100" value="${L.maskDensity}" style="flex:1"><b id="mkDv">${L.maskDensity}%</b></div>
  <div class="frow"><label title="How soft the edge of the mask is">Feather</label><input type="range" id="mkF" min="0" max="60" value="${L.maskFeather}" style="flex:1"><b id="mkFv">${L.maskFeather}px</b></div>
  <div class="wnL">${window.SupWin.sw('mkR',!!L.maskView,'eye','Rubylith view','Red shows what is hidden')}</div>
  <div class="wnB2"><button class="btn icBtn" id="mkInv">${ico('contrast')}<span>Invert mask</span></button><button class="btn icBtn" id="mkSel">${ico('square-dashed')}<span>Selection from mask</span></button></div>
  <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Done</button></div>`);
  const was={maskDensity:L.maskDensity,maskFeather:L.maskFeather,maskView:L.maskView},m0=C().snapCanvas(L.mask),h0=S().hIndex;
  const dR=box.querySelector('#mkD'),fR=box.querySelector('#mkF'),rC=box.querySelector('#mkR');
  dR.oninput=()=>{L.maskDensity=+dR.value;box.querySelector('#mkDv').textContent=dR.value+'%';if(L._style)delete L._style;C().render()};
  fR.oninput=()=>{L.maskFeather=+fR.value;box.querySelector('#mkFv').textContent=fR.value+'px';if(L._style)delete L._style;C().render()};
  rC.onchange=()=>{L.maskView=rC.checked;C().render()};
  box.querySelector('#mkInv').onclick=()=>{C().beginPreview();C().invertMask();C().endPreview()};
  box.querySelector('#mkSel').onclick=()=>{C().selFromMask();};
  modalDismiss=()=>{Object.assign(L,was);L.mask=C().cloneCanvas(m0);closeModal();C().render();refreshLayersUI()};box.querySelector('#mCancel').onclick=dismissModal;
  box.querySelector('#mOk').onclick=()=>{modalDismiss=null;closeModal();C().pushHistory('Mask properties');C().render();refreshLayersUI();refreshInspector()};
}
// ---------- Layer Style (Photoshop-style fx) ----------
const STYLE_DEFS=[
 ['shadow','Drop Shadow'],['outerGlow','Outer Glow'],['innerShadow','Inner Shadow'],['innerGlow','Inner Glow'],
 ['stroke','Stroke'],['bevel','Bevel & Emboss'],['satin','Satin'],['colorOverlay','Color Overlay'],['gradientOverlay','Gradient Overlay'],['material','Material'],['extrude','Block (3D)'],
];
function styleParamsHTML(fx,sel){
 const v=(p,d)=>{try{const o=fx[sel]||{};return o[p]!=null?o[p]:d}catch(e){return d}};
 const num=(p,min,max,lab)=>`<label style="min-width:120px;color:var(--x999999,#999999)">${lab||p}</label><input type="range" data-sp="${p}" min="${min}" max="${max}" value="${v(p,(min+max)/2)}" style="flex:1"><b data-sv="${p}">${v(p,(min+max)/2)}</b>`;
 const col=(p,lab)=>`<label style="min-width:120px;color:var(--x999999,#999999)">${lab||p}</label><input type="color" data-sp="${p}" value="${v(p,'#ffffff')}">`;
 let h='';
 if(sel==='shadow')h=`<div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${num('angle',0,360,'Angle°')}</div><div class="frow">${num('distance',0,100,'Distance')}</div><div class="frow">${num('size',0,100,'Size')}</div><div class="frow">${col('color','Color')}</div>`;
 else if(sel==='outerGlow')h=`<div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${num('size',0,120,'Size')}</div><div class="frow">${num('spread',0,100,'Spread')}</div><div class="frow">${col('color','Color')}</div>`;
 else if(sel==='innerShadow')h=`<div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${num('angle',0,360,'Angle°')}</div><div class="frow">${num('distance',0,100,'Distance')}</div><div class="frow">${num('size',0,100,'Size')}</div><div class="frow">${col('color','Color')}</div>`;
 else if(sel==='innerGlow')h=`<div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${num('size',0,120,'Size')}</div><div class="frow">${col('color','Color')}</div>`;
 else if(sel==='stroke')h=`<div class="frow">${num('size',1,60,'Size px')}</div><div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow"><label style="min-width:120px;color:var(--x999999,#999999)">Position</label><select data-sp="position"><option value="outside">Outside</option><option value="center">Center</option><option value="inside">Inside</option></select></div><div class="frow">${col('color','Color')}</div>`;
 else if(sel==='bevel')h=`<div class="frow">${num('size',1,40,'Size')}</div><div class="frow">${num('depth',0,200,'Depth %')}</div><div class="frow">${num('angle',0,360,'Angle°')}</div><div class="frow">${col('light','Light')}</div><div class="frow">${col('dark','Shadow')}</div>`;
 else if(sel==='satin')h=`<div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${num('angle',0,360,'Angle°')}</div><div class="frow">${num('distance',0,100,'Distance')}</div><div class="frow">${col('color','Color')}</div>`;
 else if(sel==='colorOverlay')h=`<div class="frow">${col('color','Color')}</div><div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow"><label style="min-width:120px;color:var(--x999999,#999999)">Blend</label><select data-sp="blend"><option value="normal">Normal</option><option value="multiply">Multiply</option><option value="screen">Screen</option><option value="overlay">Overlay</option></select></div>`;
 else if(sel==='gradientOverlay')h=`<div class="frow">${col('c1','Color 1')}</div><div class="frow">${col('c2','Color 2')}</div><div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${num('angle',0,360,'Angle°')}</div>`;
 else if(sel==='material'){const K=(window.SupMaterial||{}).KINDS||{},k=v('kind','gold');h=`<div class="frow"><label style="min-width:120px;color:var(--x999999,#999999)">Material</label><select data-sp="kind">${Object.keys(K).map(q=>`<option value="${q}">${K[q][0]}</option>`).join('')}</select></div><div class="frow">${num('size',1,120,'Edge')}</div><div class="frow">${num('depth',0,300,'Height %')}</div><div class="frow">${num('shine',0,100,'Shine')}</div><div class="frow">${num('scale',20,400,'Pattern size %')}</div><div class="frow">${num('angle',0,360,'Light from°')}</div><div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${col('color','Color (glass, jelly, plastic, neon, candy, felt)')}</div>`}
 else if(sel==='extrude')h=`<div class="frow">${num('depth',1,300,'Depth')}</div><div class="frow">${num('angle',0,360,'Direction°')}</div><div class="frow">${num('opacity',0,100,'Opacity %')}</div><div class="frow">${col('color','Color')}</div>`;
 else h=`<p style="color:var(--x999999,#999999)">Blending Options: opacity and fill live on the layer itself. Toggle effects on the left, tune on the right.</p>`;
 return h;
}
function modalLayerStyle(){
 const L=C().getActive();if(!L){C().toast('No layer');return}
 if(!needLeaf('Layer styles'))return
 let origFx;try{origFx=JSON.parse(JSON.stringify(L.fx||{}))}catch(e){origFx=L.fx}
 let fx;try{fx=window.SupStyle?window.SupStyle.normFx(L.fx):JSON.parse(JSON.stringify(L.fx||{}))}catch(e){fx=L.fx||{}}
 try{fx=JSON.parse(JSON.stringify(fx))}catch(e){}
 let sel='shadow';const BI=window.SupBlendIf,bif0=L.bif,bif=BI?BI.clean(L.bif)||{}:{};let biP=null;const biSet=()=>{const n=BI.clean(bif);if(n)L.bif=n;else delete L.bif};
 const box=openModal(`<h2 data-sub="${escT(L.name||'')}">Layer Style</h2>
 <div class="lsG"><div id="lsList" role="group" aria-label="Effects"></div><div id="lsBody"></div></div>
 <div class="btnRow"><button class="btn" id="lsReset">Reset</button><span style="flex:1"></span><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">OK</button></div>`);
 box.classList.add('lsBox');
 const draw=()=>{
  const list=box.querySelector('#lsList');
  list.innerHTML=STYLE_DEFS.map(([k,lab])=>`<label class="lsI${k===sel?' on':''}" data-ls="${k}"><input type="checkbox" data-lson="${k}" ${fx[k]&&fx[k].on?'checked':''} title="Switch on or off"><span>${lab}</span></label>`).join('');
  if(BI)list.insertAdjacentHTML('beforeend',`<label class="lsI${sel==='bif'?' on':''}" data-ls="bif"><input type="checkbox" data-lson="bif" ${BI.on({bif})?'checked':''} title="Switch off"><span>Blend If</span></label>`);
  // the name only opens the settings, the box switches the effect
  list.querySelectorAll('[data-ls]').forEach(r=>r.onclick=e=>{if(e.target.dataset.lson)return;e.preventDefault();sel=r.dataset.ls;draw()});
  list.querySelectorAll('[data-lson]').forEach(cb=>cb.onchange=()=>{const k=cb.dataset.lson;if(k==='bif'){if(!cb.checked){for(const c of Object.keys(bif))delete bif[c];biSet();applyLive()}sel='bif';draw();return}fx[k]=fx[k]||{};fx[k].on=cb.checked;if(cb.checked)sel=k;applyLive();draw()});
  const body=box.querySelector('#lsBody'),on=!!(fx[sel]&&fx[sel].on);
  if(sel==='bif'){body.innerHTML='<h3>Blend If</h3><div></div>';biP=biP||BI.pics(L);BI.controls(body.lastElementChild,bif,biP,()=>{biSet();applyLive();const c=list.querySelector('[data-lson=bif]');if(c)c.checked=BI.on(L)});return}
  body.innerHTML=`<h3>${(STYLE_DEFS.find(d=>d[0]===sel)||[])[1]||'Blending Options'}</h3><p class="wnN" ${on?'hidden':''}>Off. Change a setting to switch it on.</p>`+styleParamsHTML(fx,sel);
  body.querySelectorAll('[data-sp]').forEach(inp=>{
   if(inp.tagName==='SELECT')inp.value=(fx[sel]||{})[inp.dataset.sp]??inp.value;
   const upd=()=>{let val=inp.type==='checkbox'?inp.checked:inp.value;if(inp.type==='range'||inp.type==='number')val=+val;fx[sel]=fx[sel]||{};fx[sel][inp.dataset.sp]=val;const b=body.querySelector(`[data-sv="${inp.dataset.sp}"]`);if(b)b.textContent=val;
    if(!fx[sel].on){fx[sel].on=true;const c=list.querySelector(`[data-lson="${sel}"]`);if(c)c.checked=true;body.querySelector('.wnN').hidden=true}applyLive()};
   inp.oninput=upd;inp.onchange=upd;
  });
 };
 const applyLive=()=>{try{L.fx=JSON.parse(JSON.stringify(fx));if(L._style)delete L._style;C().render();refreshLayersUI()}catch(e){}};
 draw();applyLive();
 box.querySelector('#mCancel').onclick=()=>{try{L.fx=origFx;if(L._style)delete L._style;if(bif0)L.bif=bif0;else delete L.bif}catch(e){}closeModal();C().render();refreshLayersUI();refreshInspector()};
 box.querySelector('#lsReset').onclick=()=>{try{fx=window.SupStyle?window.SupStyle.DEF():{shadow:{on:false},outerGlow:{on:false},stroke:{on:false}}}catch(e){fx={}};for(const c of Object.keys(bif))delete bif[c];if(BI)biSet();sel='shadow';applyLive();draw()};
 box.querySelector('#mOk').onclick=()=>{L.fx=fx;if(L._style)delete L._style;C().pushHistory('Layer Style');closeModal();C().render();refreshLayersUI();refreshInspector()};
}
function modalBgRemove(){
  let v=32;previewDialog({title:'Remove background',label:'Remove background',intro:'Clears everything that is connected to the edge of the picture and has a similar color. Raise the tolerance for uneven backgrounds.',apply:()=>FX().removeBackground(v,'Remove background'),build:(h,up)=>{
    h.innerHTML=`<div class="frow"><label style="min-width:90px">Tolerance</label><input type="range" id="bgT" min="5" max="140" value="32" style="flex:1"><b id="bgTv">32</b></div><p class="wnN">For hair and fine edges, go over it with the BG eraser at a low tolerance afterwards.</p>`;
    h.querySelector('#bgT').oninput=e=>{v=+e.target.value;h.querySelector('#bgTv').textContent=v;up()}}});
}
function modalRemoveObject(){
  if(!needLeaf('Remove object'))return;if(!C().hasSel()){C().toast('Select the character first — Lasso (L), Rect (M) or Wand (W) — then choose Remove object');return}
  let v=2;previewDialog({title:'Remove object',label:'Remove object',intro:'Fills the selected area with the color around it. Draw a lasso around the thing you want gone, then apply.',apply:()=>FX().removeObject(v,'Remove object'),build:(h,up)=>{
    h.innerHTML=`<div class="frow"><label style="min-width:90px">Edge grow</label><input type="range" id="roG" min="0" max="12" value="2" style="flex:1"><b id="roGv">2</b></div><p class="wnN">Edge grow takes in the soft fringe around the subject. Works on backgrounds of one color.</p>`;
    h.querySelector('#roG').oninput=e=>{v=+e.target.value;h.querySelector('#roGv').textContent=v;up()}}});
}
function modalSmartRemove(){
  const L=C().getActive();if(!L){C().toast('No layer');return}
  if(!needLeaf('Smart remove'))return
  try{if(!C().hasSel()){C().toast('Select the area to rebuild first — Lasso (L), Rect (M) or Wand (W). Tip: the Wand grabs a solid character in one click.');return}}catch(e){}
  const bk=backupLayer();
  const box=openModal(`<h2 data-size="M">Smart remove</h2><p>Rebuilds the selected area from what is around it. Good for busy backgrounds, where Remove object would leave one flat color.</p>
  <div class="wnV"><canvas id="srP" aria-label="The selected area"></canvas></div>
  <div class="frow"><label title="Takes in a little more around the selection">Edge grow</label><input type="range" id="srG" min="0" max="12" value="3" style="flex:1"><b id="srGv" class="wnNum">3</b></div>
  <div class="frow" id="srProgRow" style="display:none"><label>Working</label><div class="wnBar"><i id="srProg"></i></div><b id="srPct" class="wnNum">0%</b></div>
  <p class="wnTip">${ico('info')}<span>Select the <b>whole</b> thing with a small margin around it, up to the edge of the page if it touches one. What stays outside is used to fill the hole.</span></p>
  <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Remove</button></div>`);
  window.SupWin.sel(box.querySelector('#srP'),500,190)();
  let cancelled=false,running=false;
  const setBar=(f)=>{const p=box.querySelector('#srProg');if(p)p.style.width=Math.round(f*100)+'%';const t=box.querySelector('#srPct');if(t)t.textContent=Math.round(f*100)+'%'};
  box.querySelector('#srG').oninput=()=>{box.querySelector('#srGv').textContent=box.querySelector('#srG').value};
  box.querySelector('#mCancel').onclick=()=>{if(running){cancelled=true;C().toast('Cancelling…');return}restoreBackup(bk);closeModal();C().render()};
  box.querySelector('#mOk').onclick=async()=>{
    if(running)return;running=true;cancelled=false;box.dataset.busy='1';C().beginPreview();
    box.querySelector('#mOk').disabled=true;box.querySelector('#srG').disabled=true;
    box.querySelector('#srProgRow').style.display='flex';
    restoreBackup(bk);
    const g=+box.querySelector('#srG').value;
    // a place nearby that fits well as a whole beats rebuilding from many small pieces, and takes no time
    let ok=false;try{const A=C().getActive();if(!(+A.rot)){const m=C().mkCanvas(S().docW,S().docH),x=m.getContext('2d');if(g)x.filter='blur('+g+'px)';for(let i=0;i<(g?8:1);i++)x.drawImage(C().selCanvas,0,0);x.filter='none';
      ok=!!window.SupHeal.spot({canvas:A.canvas,ctx:A.canvas.getContext('2d',{willReadFrequently:true}),isMask:false,ox:A.x||0,oy:A.y||0,layer:A},m,700)}}catch(e){console.warn(e)}
    if(!ok)try{ok=await FX().smartRemove(g,{onProgress:setBar,isCancelled:()=>cancelled})}catch(e){console.warn(e)}
    running=false;C().endPreview();delete box.dataset.busy;
    if(!ok||cancelled){restoreBackup(bk);closeModal();C().render();return}
    closeModal();C().rebakePristine();C().pushHistory('Smart remove');C().render();
  };
}
function pushGuides(l){C().pushHistory(l||'Guides');C().render()}
function modalGuide(){
  const box=openModal(`<h2>Add guide</h2>
  <div class="frow"><label style="min-width:90px">Orientation</label><select id="gO"><option value="v">Vertical</option><option value="h">Horizontal</option></select></div>
  <div class="frow"><label style="min-width:90px">Position px</label><input type="number" id="gP" value="200"></div>
  <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Add</button></div>`);
  box.querySelector('#mCancel').onclick=closeModal;
  box.querySelector('#mOk').onclick=()=>{const o=box.querySelector('#gO').value,p=Math.max(0,+box.querySelector('#gP').value||0);closeModal();S().guides.push({o,p});pushGuides('New guide')};
}
function resetLayout(){
  try{localStorage.removeItem('sup.sideW');localStorage.removeItem('sup.toolW');localStorage.removeItem('sup.sideHidden')}catch(e){}
  const sb=$('#sideBarEl');if(sb)sb.style.width='340px';
  document.body.classList.remove('panelsHidden');document.body.classList.remove('sideHidden');C().render();C().toast('Layout reset');
}
function toggleSidebar(force){
  const hide=force!==undefined?!!force:!document.body.classList.contains('sideHidden');
  document.body.classList.toggle('sideHidden',hide);
  try{localStorage.setItem('sup.sideHidden',hide?'1':'0')}catch(e){}
  try{C().render()}catch(e){}
  return hide;
}
function initResizable(){
  const sb=$('#sideBarEl'),rz=$('#sideResizeEl');
  try{
    const sw=+localStorage.getItem('sup.sideW');if(sw>=200&&sw<=900)sb.style.width=sw+'px';
  }catch(e){}
  const mk=(handle,target,dir,min,max,save)=>{
    if(!handle||!target)return;
    handle.addEventListener('pointerdown',e=>{
      const sx=e.clientX,start=target.offsetWidth;try{handle.setPointerCapture(e.pointerId)}catch(err){}
      const mv=ev=>{let w=Math.max(min,Math.min(max,start+(ev.clientX-sx)*dir));target.style.width=w+'px';if(save){try{localStorage.setItem(save,w)}catch(err){}}C().render()};
      const up=()=>{handle.removeEventListener('pointermove',mv);handle.removeEventListener('pointerup',up)};
      handle.addEventListener('pointermove',mv);handle.addEventListener('pointerup',up);e.preventDefault();
    });
  };
  if(rz)mk(rz,sb,-1,200,560,'sup.sideW');
}

// ---------- shortcuts ----------
function modalShortcuts(){
  openModal(`<h2>Shortcuts</h2><div style="columns:2;font-size:13px">
  ${[['Drag label ←/→','Scrub any value (Shift=fine, 2×click=reset)'],['100+25*2','Type math into any number box'],['Bksp in lasso','Undo last lasso point'],['F then drag','Smart containers never blur'],['V','Move'],['Y','Rotate layer (non-destructive)'],['M','Rect select'],['L','Lasso'],['W','Magic wand'],['C','Crop'],['B','Brush (right-drag = erase)'],['E','Eraser'],['K','BG eraser'],['G','Bucket / gradient (tap to toggle)'],['T','Text'],['U','Shape'],['I','Eyedropper'],['S','Clone (Alt-click = source)'],['R','Blur'],['N','Smudge'],['H','Hand (or hold Space)'],['Z','Zoom'],['F','Free transform'],['[ / ]','Brush size'],['X','Swap colors'],['D','Black / white'],['←↑↓→','Nudge layer (Shift = ×10)'],['Tab','Hide all panels'],['Space / ← →','Timeline play & step (panel focused)'],['\\','Toggle sidebar'],['Ctrl+Z / Y','Undo / redo'],['Ctrl+A / D','Select / deselect'],['Ctrl+I','Invert'],['Del','Clear selection'],['Ctrl+X','Cut'],['Ctrl+C','Copy'],['Ctrl+V','Paste'],['Ctrl+Shift+Z','Redo'],['Ctrl+Shift+A','Deselect all'],['Ctrl+G','Group layers'],['Ctrl+S','Save project'],['Ctrl+E','Export'],['Ctrl+O','Open image'],['Ctrl+N','New'],['Space','Pan'],[(window.Sup&&window.Sup.zoomWheel==='ctrl'?'Ctrl/⌘+wheel':window.Sup&&window.Sup.zoomWheel==='shift'?'Shift+wheel':'Alt+wheel'),'Zoom (mouse)'],['Enter','Commit transform'],['Esc','Cancel / close'],['View > Zoom speed','Wheel / +/− speed (0.25–3×)'],['Del / Bksp','Warns first (Edit > Delete warnings)']].map(([k,v])=>`<div><kbd>${k}</kbd> ${v}</div>`).join('')}
  </div><div class="btnRow"><button class="btn primary" data-close-modal>Close</button></div>`);
}

// ---------- samples ----------
function sampleArt(kind){
  let c=C().mkCanvas(S().docW,S().docH);const x=c.getContext('2d');
  if(kind==='sunset'){const g=x.createLinearGradient(0,0,0,S().docH);g.addColorStop(0,'#1a1a40');g.addColorStop(.5,'#ff5e78');g.addColorStop(1,'#ffb347');x.fillStyle=g;x.fillRect(0,0,S().docW,S().docH);
    x.fillStyle='#ffe9a3';x.beginPath();x.arc(S().docW*.5,S().docH*.62,120,0,7);x.fill();
    x.fillStyle='#2b2b4a';x.fillRect(0,S().docH*.72,S().docW,S().docH*.28);}
  else if(kind==='ocean'){const g=x.createLinearGradient(0,0,0,S().docH);g.addColorStop(0,'#00d4ff');g.addColorStop(1,'#0a2a6b');x.fillStyle=g;x.fillRect(0,0,S().docW,S().docH);
    x.fillStyle='rgba(255,255,255,.5)';for(let i=0;i<40;i++){x.beginPath();x.ellipse(Math.random()*S().docW,Math.random()*S().docH,40+Math.random()*80,6,0,0,7);x.fill()}}
  else{const g=x.createLinearGradient(0,0,S().docW,S().docH);g.addColorStop(0,'#0b0b18');g.addColorStop(1,'#231a4a');x.fillStyle=g;x.fillRect(0,0,S().docW,S().docH);
    x.strokeStyle='#00d4ff';for(let i=0;i<12;i++){x.beginPath();x.moveTo(0,i*100);x.lineTo(S().docW,i*100);x.stroke()}x.strokeStyle='#ff2d92';for(let i=0;i<16;i++){x.beginPath();x.moveTo(i*140,0);x.lineTo(i*140,S().docH);x.stroke()}}
  C().addLayer('Sample '+kind,c);C().pushHistory('Sample art');
}


// ---------- aspect ratio ----------
function modalAspect(){
  const W=S().docW,H=S().docH,R=[[1,1,'Square'],[4,3,'Classic'],[3,2,'Photo'],[16,9,'Widescreen'],[21,9,'Ultrawide'],[4,5,'Portrait post'],[3,4,'Tablet'],[2,3,'Photo, upright'],[9,16,'Story'],[2,1,'Panorama']];
  const now=R.find(r=>Math.abs(r[0]/r[1]-W/H)<.004),shape=(a,b)=>{const k=30/Math.max(a,b);return `width:${Math.round(a*k)}px;height:${Math.round(b*k)}px`};
  const MODES=[['crop','Crop to fit','Trims what is too much','crop'],['letterbox','Letterbox (expand)','Adds empty room','expand'],['stretch','Stretch','Squeezes the picture','move-diagonal']];
  const box=openModal(`<h2 data-sub="${W} × ${H} px">Aspect ratio</h2><div class="wn2"><div>
   <div class="wzGrid five" data-x>${R.map(r=>`<button type="button" class="wzCard" data-ar="${r[0]}:${r[1]}"><i><u style="${shape(r[0],r[1])}"></u></i><b>${r[0]} : ${r[1]}</b><span>${r[2]}</span></button>`).join('')}</div>
   <div class="frow"><label>Custom</label><input type="number" id="arN" value="${now?now[0]:16}" min="1" step="any" style="width:70px" aria-label="Width part"> : <input type="number" id="arD" value="${now?now[1]:9}" min="1" step="any" style="width:70px" aria-label="Height part"><select id="arMode" hidden aria-label="How">${MODES.map(m=>`<option value="${m[0]}">${m[1]}</option>`).join('')}</select></div>
   <div class="wnL" id="arHow" data-x role="radiogroup" aria-label="How the picture gets this shape">${MODES.map(m=>`<label class="wnO"><i>${ico(m[3])}</i><span>${m[1]}<small>${m[2]}</small></span><input type="radio" name="arM" value="${m[0]}" ${m[0]==='crop'?'checked':''}></label>`).join('')}</div>
  </div><div><div class="wnV"><canvas id="arP" aria-label="Preview"></canvas></div><p class="wnN" id="arI"></p></div></div>
  <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Apply</button></div>`);
  const q=(s)=>box.querySelector(s),N=q('#arN'),D=q('#arD'),mode=q('#arMode'),page=window.SupWin.paper(q('#arP'),222,190);
  const show=()=>{const n=+N.value,d=+D.value,ok=n>0&&d>0,t=ok?n/d:W/H,c=W/H;let w=W,h=H,M=[1,0,0,1,0,0];
    if(mode.value==='stretch'){h=Math.round(W/t);M=[1,0,0,h/H,0,0]}else{if((mode.value==='letterbox')===(t>c))w=Math.round(H*t);else h=Math.round(W/t);M=[1,0,0,1,Math.round((w-W)/2),Math.round((h-H)/2)]}
    page({w,h,M});q('#arI').innerHTML=`<b>${w} × ${h} px</b>${mode.value==='crop'&&(w<W||h<H)?'<br><span class="wnRed">Red gets cut off</span>':''}`;q('#mOk').disabled=!ok;
    box.querySelectorAll('[data-ar]').forEach(b=>{const r=b.dataset.ar.split(':'),on=+r[0]===n&&+r[1]===d;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});box.querySelectorAll('[name=arM]').forEach(r=>{r.checked=r.value===mode.value})};
  const apply=()=>{const n=+N.value||16,d=+D.value||9,m=mode.value;closeModal();C().setAspect(n,d,m);S().canvasLocked=true};
  const set=(e,v)=>{e.value=v;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))};
  box.querySelectorAll('[data-ar]').forEach(c=>{c.onclick=()=>{const r=c.dataset.ar.split(':');set(N,r[0]);set(D,r[1])};c.ondblclick=apply});
  q('#arHow').onchange=(e)=>{e.stopPropagation();set(mode,e.target.value)};for(const t of ['input','change'])box.addEventListener(t,show,{signal:box.life.signal});
  for(const i of [N,D])i.onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();apply()}};q('#mCancel').onclick=closeModal;q('#mOk').onclick=apply;show();
}
// ---------- subject select + transform ----------
function selectSubjectFlow(){
  const ok=C().selSubject(14);
  if(!ok)return;
  supHint('Subject selected — drag handles to stretch / elongate, Enter commits');
  try{window.SupTools.startTransform()}catch(e){}
  setTool('transform',true);buildOptions();refreshInspector();
}
// ---------- scopes (RGB parade like DaVinci) ----------
let scopeTimer=0;
function toggleScopes(force){
  S().scopesOn=(force!==undefined)?!!force:!S().scopesOn;
  const bar=$('#scopesBarEl');if(bar)bar.classList.toggle('show',S().scopesOn);
  const pane=document.querySelector('[data-pane="scopesPaneEl"]');
  if(S().scopesOn){drawScopes();if(pane)pane.click()}
  C().render();
}
function drawScopes(){
  try{
    const mode=$('#scopeModeSel')?$('#scopeModeSel').value:(($('#scopeStripModeSel')||{}).value||S().scopeMode||'parade');
    S().scopeMode=mode;
    const flat=C().getFlatCached?C().getFlatCached():C().getFlatCanvas();
    const paint=(cv)=>{
      if(!cv)return;
      drawScopeOnto(cv,flat,mode);
    };
    paint($('#scopeCanvasEl'));paint($('#scopeStripCanvasEl'));
  }catch(e){}
}
function drawScopeOnto(cv,flat,mode){
  const x=cv.getContext('2d');const W=cv.width,H=cv.height;
  x.fillStyle='#0b0b0d';x.fillRect(0,0,W,H);
  // grid + scale labels
  x.strokeStyle='#232329';x.fillStyle='#6a6a75';x.font='9px Inter,Arial';x.lineWidth=1;
  const marks=[0,128,256,384,512,640,768,896,1023];
  marks.forEach(m=>{const y=H-4-(m/1023)*(H-14);x.beginPath();x.moveTo(24,y);x.lineTo(W-2,y);x.stroke();if(m%256===0)x.fillText(String(m),2,y+3)});
  let data=null,sw=0,sh=0;
  try{
    sw=Math.min(160,flat.width);sh=Math.min(120,flat.height);
    const t=document.createElement('canvas');t.width=sw;t.height=sh;
    t.getContext('2d').drawImage(flat,0,0,sw,sh);
    data=t.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sw,sh).data;
  }catch(e){return}
  const plot=(ch,color,x0,x1)=>{
    x.strokeStyle=color;x.lineWidth=1;x.beginPath();
    for(let px=0;px<(x1-x0);px++){
      const col=Math.floor(px/(x1-x0)*sw);
      let acc=0,n=0;
      for(let py=0;py<sh;py+=2){const v=data[(py*sw+col)*4+ch];acc+=v;n++}
      const avg=n?acc/n:0;
      const y=H-4-(avg/255)*(H-14);
      px?x.lineTo(x0+px,y):x.moveTo(x0,y);
    }
    x.stroke();
  };
  if(mode==='histogram'){
    const hist=[new Array(64).fill(0),new Array(64).fill(0),new Array(64).fill(0)];
    for(let i=0;i<data.length;i+=8){hist[0][data[i]>>2]++;hist[1][data[i+1]>>2]++;hist[2][data[i+2]>>2]++}
    const mx=Math.max(1,...hist[0],...hist[1],...hist[2]);
    const cols=['#ff5f57','#5fff6b','#4da3ff'];
    hist.forEach((hh,ci)=>{
      x.strokeStyle=cols[ci];x.beginPath();
      hh.forEach((v,i)=>{const px=24+i/64*(W-26),py=H-4-v/mx*(H-14);i?x.lineTo(px,py):x.moveTo(px,py)});
      x.stroke();
    });
    return;
  }
  if(mode==='waveform'){
    x.strokeStyle='#e8e8ec';x.lineWidth=1;x.beginPath();
    for(let px=0;px<W-24;px++){
      const col=Math.floor(px/(W-24)*sw);
      let acc=0,n=0;
      for(let py=0;py<sh;py+=2){const i=(py*sw+col)*4;acc+=0.299*data[i]+0.587*data[i+1]+0.114*data[i+2];n++}
      const y=H-4-((n?acc/n:0)/255)*(H-14);
      px?x.lineTo(24+px,y):x.moveTo(24,y);
    }
    x.stroke();return;
  }
  if(mode==='vectorscope'){
    x.strokeStyle='#33333b';x.beginPath();x.arc((W+24)/2,H/2,Math.min(W-24,H)/2-4,0,7);x.stroke();
    x.fillStyle='#ff5f57';
    for(let i=0;i<data.length;i+=64){
      const r=data[i],g=data[i+1],b=data[i+2];
      const mx=Math.max(r,g,b),mn=Math.min(r,g,b);
      if(mx-mn<24)continue;
      const cx=(W+24)/2,cy=H/2,R=Math.min(W-24,H)/2-6;
      const ang=Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b);
      const sat=(mx-mn)/255;
      x.fillRect(cx+Math.cos(ang)*sat*R-1,cy+Math.sin(ang)*sat*R-1,2,2);
    }
    return;
  }
  // parade: R | G | B thirds
  const w3=(W-24)/3;
  plot(0,'rgba(255,95,87,.95)',24,24+w3);
  plot(1,'rgba(95,255,107,.95)',24+w3,24+w3*2);
  plot(2,'rgba(77,163,255,.95)',24+w3*2,24+w3*3);
  x.fillStyle='#8a8a95';
  x.fillText('R',24+w3/2-3,H-1);x.fillText('G',24+w3*1.5-3,H-1);x.fillText('B',24+w3*2.5-3,H-1);
}
function scheduleScopes(){
  const now=Date.now();
  if(now-scopeTimer<900)return;scopeTimer=now;
  try{if(S().scopesOn)drawScopes();else{const m=$('#scopeModeSel');if(m&&$('#scopesPaneEl')&&$('#scopesPaneEl').classList.contains('active'))drawScopes()}}catch(e){}
}
// ---------- welcome wizard ----------
window.supWelcome=showWelcome;
function showWelcome(){if(window.SupStart)window.SupStart.show();else newProjectDialog(true)}


// ---------- smart containers: any layers as one, contents stay editable ----------
function selLayers(){let it=[C().getActive()];try{const m=window.SupMulti.selectedItems();if(m.length>1&&m.includes(it[0]))it=m}catch(e){}return it.filter(Boolean)}
// everything a layer shows, effects included, as a box on the page (may reach beyond it)
function shownBox(items){
  const W=S().docW,H=S().docH;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const add=(x,y)=>{if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y},page=()=>{add(0,0);add(W,H)};
  const w=(a,turned)=>{for(const L of a){if(C().isGroup(L)){w(L.children||[],turned||L.rot);continue}if(L.adj)continue;if(L.fillSpec||turned){page();continue}
    const p=C().layerPic(L),b=C().alphaBounds(p.c,0);if(!b)continue;const M=C().placeM(L);for(const q of [[b.x,b.y],[b.x+b.w,b.y],[b.x,b.y+b.h],[b.x+b.w,b.y+b.h]]){const z=C().mapPt(M,q[0]+p.dx,q[1]+p.dy);add(z[0],z[1])}}};
  w(items,0);if(x1<=x0||y1<=y0)return null;x0=Math.floor(x0+0.01);y0=Math.floor(y0+0.01);x1=Math.ceil(x1-0.01);y1=Math.ceil(y1-0.01);
  if(x1-x0>8192||y1-y0>8192){x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(W,x1);y1=Math.min(H,y1)}return {x:x0,y:y0,w:Math.max(1,x1-x0),h:Math.max(1,y1-y0)}
}
// some layers as a small document of their own, cut to box b: {src: how they look, doc: the layers}
function packLayers(items,b,name){
  const s=S(),c=C(),K=['layers','docW','docH','activeId','anim','rig','notes','guides','savedSels','symbols','docName','selPath','paintingTarget','samplers','ruler','counts','comps','cam','transform'],was={},sel=c.selCanvas;for(const k of K)was[k]=s[k];
  c.hold(true);
  try{const sy={};for(const k in was.symbols||{})sy[k]=Object.assign({},was.symbols[k]);
    Object.assign(s,{layers:items.map(L=>c.cloneItem(L,false)),anim:null,rig:null,notes:[],guides:[],savedSels:[],symbols:sy,docName:name,selPath:null,paintingTarget:'layer',samplers:[],ruler:null,counts:null,comps:[],cam:null,transform:null});s.activeId=s.layers[s.layers.length-1].id;
    if(items.length===1){const L=s.layers[0];L.opacity=1;L.visible=true;L.clip=false;L.locked=false;L.blend=c.isGroup(L)?null:'source-over'}else s.layers[0].clip=false;
    c.docXf({kind:'shift',M:[1,0,0,1,-b.x,-b.y],w:b.w,h:b.h,trim:false,label:null});
    return {src:c.getFlatCanvas(),doc:JSON.parse(JSON.stringify(c.collectProject()))};
  }finally{for(const k of K)s[k]=was[k];c.setSelCanvas(sel);c.hold(false)}
}
function convertSmart(){
  const it=selLayers();if(!it.length){C().toast('No layer');return}const L=it[0],one=it.length===1,g=one&&C().isGroup(L);
  if(one&&L.smart){C().toast('Already a smart container — double-click it to edit its contents');return}if(one&&L.adj){C().toast('An adjustment has no picture of its own — select it together with the layers it changes');return}
  const lk=it.map(q=>window.SupTools.lockedOf(q)).find(Boolean);if(lk){C().toast('“'+lk.name+'” is locked — unlock it first');return}
  const styled=(q)=>{try{return window.SupStyle.anyOn(q.fx)}catch(e){return false}},frames=(S().anim&&S().anim.frames)||[];
  if(one&&!g&&!L.textSpec&&!L.vector&&!L.fillSpec&&!L.s3d&&!L.sym&&!L.mask&&!L.frame&&!styled(L)&&!(L.mods&&L.mods.length)){ // a plain picture: only its drawn part
    const b=C().alphaBounds(L.canvas,0);if(!b){C().toast('“'+L.name+'” is empty');return}const P=C().pristineBox(L);
    if(P&&P.canvas&&!L.rot&&(P.w<P.canvas.width-1||P.h<P.canvas.height-1)&&P.x<=(L.x||0)+b.x+1&&P.y<=(L.y||0)+b.y+1&&P.x+P.w>=(L.x||0)+b.x+b.w-1&&P.y+P.h>=(L.y||0)+b.y+b.h-1){ // it was scaled down: keep the big original
      L.smart={src:P.canvas,doc:null,id:C().uid()};C().noteSmart(L,[P.w/P.canvas.width,0,0,P.h/P.canvas.height,P.x-(L.x||0),P.y-(L.y||0)])}
    else{if(!L.rot&&!frames.length&&(b.w<L.canvas.width||b.h<L.canvas.height)){const n=C().mkCanvas(b.w,b.h);n.getContext('2d').drawImage(L.canvas,-b.x,-b.y);L.canvas=n;L.x=(L.x||0)+b.x;L.y=(L.y||0)+b.y}C().makeSmart(L)}
  }else{
    const b=shownBox(it);if(!b){C().toast('Nothing to see on '+(one?'“'+L.name+'”':'these layers')+' yet');return}
    const p=packLayers(it,b,one?L.name:it[it.length-1].name),M=C().freshLeaf(one?L.name:it[it.length-1].name,C().cloneCanvas(p.src));M.x=b.x;M.y=b.y;
    if(one){M.opacity=L.opacity==null?1:L.opacity;M.blend=L.blend&&L.blend!=='pass-through'?L.blend:'source-over';M.clip=!!L.clip;M.visible=L.visible!==false;if(L.tag)M.tag=L.tag}else M.clip=!!it[0].clip;
    C().makeSmart(M,p.src,p.doc);for(const f of frames)if(f.vis)f.vis[M.id]=it.some(q=>f.vis[q.id]!==false);
    const top=C().parentOf(it[it.length-1].id);top.arr.splice(top.idx+1,0,M);for(const q of it){const z=C().parentOf(q.id);if(z)z.arr.splice(z.idx,1)}S().activeId=M.id;S().paintingTarget='layer';
  }
  C().pushHistory('Convert to smart container');C().render();refreshLayersUI();refreshInspector();C().toast('Smart container: scale and turn it freely, double-click it to edit what’s inside');
}
function smartNow(){const L=C().getActive();if(!L||!L.smart||!L.smart.src){C().toast('Select a smart container first');return null}return L}
function smartRestore(){ // its own size, upright, about the same middle
  const L=smartNow();if(!L)return;const s=L.smart,m=C().mapPt(C().placeM(L),L.canvas.width/2,L.canvas.height/2);L.canvas=C().cloneCanvas(s.src);L.rot=0;L.x=Math.round(m[0]-s.src.width/2);L.y=Math.round(m[1]-s.src.height/2);
  C().noteSmart(L,[1,0,0,1,0,0]);C().smartPristine(L);C().pushHistory('Reset container');C().render();refreshLayersUI();refreshInspector();
}
function smartRebake(){const L=smartNow();if(!L)return;C().makeSmart(L);C().pushHistory('Re-bake source');C().render();refreshLayersUI();C().toast('What you see is the container’s contents now')}
function smartCopy(){const L=smartNow();if(!L)return;C().duplicateLayer();const N=C().getActive();if(N&&N.smart&&N!==L){N.smart=Object.assign({},N.smart,{id:C().uid()});C().toast('This copy has contents of its own')}}
function smartExport(){const L=smartNow();if(!L)return;L.smart.src.toBlob(b=>{if(!b)return;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(String(L.name||'').replace(/[^\p{L}\p{N} ._-]+/gu,'').trim()||'contents')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),8000)},'image/png')}
function smartReplace(){
  const L=smartNow();if(!L)return;const id=L.id,i=document.createElement('input');i.type='file';i.accept='image/*';
  i.onchange=()=>{const f=i.files[0];if(!f)return;const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{URL.revokeObjectURL(u);const q=C().findItem(id);if(!q||!q.smart)return;const k=Math.min(1,8192/Math.max(im.naturalWidth,im.naturalHeight)),c=C().mkCanvas(im.naturalWidth*k,im.naturalHeight*k),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(im,0,0,c.width,c.height);putContents(id,q.smart.id,c,null,true);C().pushHistory('Replace contents');C().render();refreshLayersUI();refreshInspector()};im.onerror=()=>{URL.revokeObjectURL(u);C().toast('That picture can’t be opened')};im.src=u};i.click();
}
// every copy of the container gets the new contents, each in its own place; returns how many
function putContents(id,sid,src,doc,fit){let n=0;C().eachLeaf(null,q=>{if(q.smart&&(q.id===id||(sid&&q.smart.id===sid))){C().setSmart(q,src,doc,fit);n++}});return n}
/* text, shapes, fills, containers and 3D layers become ordinary pixels */
function canRaster(L){return !!(L&&!C().isGroup(L)&&(L.textSpec||L.vector||L.fillSpec||L.smart||L.s3d||L.sym))}
function rasterizeLayer(){const L=C().getActive();if(!canRaster(L))return;C().toPixels(L,true);L.smart=null;if(L.s3d){L.s3d=null;L.s3dDepth=null}if(L.sym){L.sym=null;delete L.symK}C().pushHistory('Rasterize layer');C().render();refreshLayersUI();refreshInspector()}
let styleClip=null; // effects copied from a layer
function copyStyle(){const L=C().getActive();if(!L)return;styleClip={fx:C().deepFx(L.fx),fill:L.fill==null?1:L.fill};C().toast('Layer style copied')}
function pasteStyle(){if(!styleClip)return;let it=[C().getActive()];try{const m=window.SupMulti.selectedItems();if(m.length>1)it=m}catch(e){}it=it.filter(L=>L&&!L.adj);if(!it.length)return;for(const L of it){L.fx=C().deepFx(styleClip.fx);if(!C().isGroup(L))L.fill=styleClip.fill;if(L._style)delete L._style}C().pushHistory('Paste layer style');C().render();refreshLayersUI();refreshInspector()}
const styledL=(L)=>{try{return !!window.SupStyle.anyOn(L.fx)}catch(e){return false}};
const layerCmds={maskProps:()=>modalMaskProps(),applyMask:applyMaskWarn,deleteMask:deleteMaskWarn,copyStyle,pasteStyle,clearStyle:()=>clearLayerStyle(),rasterStyle:()=>rasterizeLayerStyle(),hasStyle:()=>!!styleClip,styled:styledL,canRaster,raster:rasterizeLayer,smart:()=>convertSmart(),mergeDown:()=>mergeDownWarn()};
function smartRasterize(){rasterizeLayer()}
function modalSmartEdit(){const L=smartNow();if(!L)return;if(!C().smartP(L)){C().makeSmart(L)}window.SupWork.openContents(L)}
// ---------- project name ----------
function refreshDocName(){const el=$('#docNameEl');if(el)el.textContent=S().docName||'Untitled';document.title=(S().docName||'Untitled')+' — Supreme Image Editor'}
function modalRename(){
  const box=openModal(`<h2 data-size="S">Rename project</h2><label class="wnF"><span>Name</span><input type="text" id="rnName" value="${(S().docName||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;')}" maxlength="80"></label><p class="wnN">Saved projects and exported files get this name.</p><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Rename</button></div>`);
  box.querySelector('#mCancel').onclick=closeModal;
  box.querySelector('#rnName').onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();box.querySelector('#mOk').click()}};
  box.querySelector('#mOk').onclick=()=>{S().docName=box.querySelector('#rnName').value.trim()||'Untitled';closeModal();refreshDocName()};
}
// ---------- sticky notes (live outside the drawing) ----------
let noteDrag=null,noteRotDrag=null;
function notesSig(){return (S().notes||[]).map(x=>x.id+':'+x.x+','+x.y+':'+(x.text||'').length+':'+(x.color||'')+':'+(x.rot||0)).join('|')+'@'+Math.round(S().zoom*1000)}
function addStickyNote(){
  const vp=$('#viewPortEl'),st=$('#stageEl');
  const z=S().zoom||1;
  const nx=S().docW+Math.round(30/z),ny=Math.max(0,Math.round((vp.scrollTop-st.offsetTop)/z));
  const note={id:'n'+Date.now().toString(36),x:nx,y:ny,text:'',color:'#fff7c2',rot:0};
  S().notes.push(note);refreshNotes();openNoteEditor(note.id);
  supHint('Note pinned outside the drawing — drag it anywhere');
}
function refreshNotes(){
  const st=$('#stageEl');if(!st)return;
  st.querySelectorAll('.noteDiv').forEach(d=>d.remove());
  const z=S().zoom||1;
  for(const nt of (S().notes||[])){
    const d=document.createElement('div');d.className='noteDiv';d.dataset.note=nt.id;
    d.style.left=(nt.x*z)+'px';d.style.top=(nt.y*z)+'px';d.style.background=nt.color||'#fff7c2';
    if(nt.rot)d.style.transform=`rotate(${nt.rot}deg)`;else d.style.transform='';
    d.innerHTML='<div class="nh"><span style="display:inline-flex;align-items:center;gap:4px">'+ico('sticky-note')+'note</span><button data-nrot title="Drag to rotate · click resets" aria-label="Rotate note">'+ico('rotate-cw')+'</button><button data-nx title="Delete" aria-label="Delete note">'+ico('x')+'</button></div><div class="nb"></div>';
    d.querySelector('.nb').textContent=nt.text||'double-click to write…';
    const head=d.querySelector('.nh');
    // drag-to-rotate grip (mirrors the transform panel's ⋮⋮ grab guide):
    // drag around the note center to spin it live; a plain click resets to 0°
    const grip=d.querySelector('[data-nrot]');
    grip.addEventListener('pointerdown',e=>{
      e.stopPropagation();e.preventDefault();
      try{grip.setPointerCapture(e.pointerId)}catch(_){}
      const r=d.getBoundingClientRect(),cx0=r.left+r.width/2,cy0=r.top+r.height/2;
      const a0=Math.atan2(e.clientY-cy0,e.clientX-cx0),r0=nt.rot||0;
      let moved=false;grip.style.cursor='grabbing';
      noteRotDrag={id:nt.id};
      const mv=ev=>{
        if(!noteRotDrag||noteRotDrag.id!==nt.id)return;
        let deg=r0+(Math.atan2(ev.clientY-cy0,ev.clientX-cx0)-a0)*180/Math.PI;
        deg=((deg+180)%360+360)%360-180;
        if(Math.abs(deg-r0)>1.5)moved=true;
        if(ev.shiftKey)deg=Math.round(deg/15)*15; // snap
        nt.rot=Math.round(deg*10)/10;
        d.style.transform=nt.rot?`rotate(${nt.rot}deg)`:'';
      };
      const up=ev=>{
        grip.removeEventListener('pointermove',mv);grip.removeEventListener('pointerup',up);grip.removeEventListener('pointercancel',up);
        grip.style.cursor='';noteRotDrag=null;
        if(!moved){nt.rot=0;d.style.transform=''} // plain click = reset
      };
      grip.addEventListener('pointermove',mv);grip.addEventListener('pointerup',up);grip.addEventListener('pointercancel',up);
    });
    head.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target.closest('button'))return; // let header buttons (✕) receive real clicks: capturing would retarget pointerup to the header and the click would never fire
      noteDrag={id:nt.id,sx:e.clientX,sy:e.clientY,ox:nt.x,oy:nt.y};try{head.setPointerCapture(e.pointerId)}catch(_){}
      const mv=ev=>{if(!noteDrag||noteDrag.id!==nt.id)return;const zz=S().zoom||1;nt.x=Math.round(noteDrag.ox+(ev.clientX-noteDrag.sx)/zz);nt.y=Math.round(noteDrag.oy+(ev.clientY-noteDrag.sy)/zz);d.style.left=(nt.x*zz)+'px';d.style.top=(nt.y*zz)+'px'};
      const up=()=>{noteDrag=null;head.removeEventListener('pointermove',mv);head.removeEventListener('pointerup',up)};
      head.addEventListener('pointermove',mv);head.addEventListener('pointerup',up);e.preventDefault()});
    d.querySelector('[data-nx]').onclick=e=>{e.stopPropagation();S().notes=S().notes.filter(x=>x.id!==nt.id);refreshNotes()};
    d.querySelector('.nb').ondblclick=e=>{e.stopPropagation();openNoteEditor(nt.id)};
    d.addEventListener('pointerdown',e=>e.stopPropagation());
    st.appendChild(d);
  }
}
function openNoteEditor(id){
  const nt=(S().notes||[]).find(x=>x.id===id);if(!nt)return;
  const box=openModal(`<h2 data-size="M">Sticky note</h2><textarea id="ntText" rows="6" class="ntEd" aria-label="Text of the note" placeholder="Write something…" style="--nt:${/^#[0-9a-f]{3,8}$/i.test(nt.color||'')?nt.color:'#fff7c2'}">${escT(nt.text||'')}</textarea>
  <div class="frow"><label>Color</label>${['#fff7c2','#ffd9e8','#d9f2ff','#dfffd9','#f3e2ff'].map((c,i)=>`<button class="ntCol" data-c="${c}" style="background:${c}" title="${['Yellow','Pink','Blue','Green','Purple'][i]}" aria-label="${['Yellow','Pink','Blue','Green','Purple'][i]}">${nt.color===c?ico('check'):''}</button>`).join('')}</div>
  <div class="frow"><label>Rotation</label><input type="range" id="ntRot" min="-180" max="180" value="${nt.rot||0}" style="flex:1"><b id="ntRotV" class="wnNum">${nt.rot||0}°</b></div>
  <p class="wnN">You can also turn the note with the handle in its header. Shift turns it in steps of 15°.</p>
  <div class="btnRow"><button class="btn wnDel" id="ntDel">${ico('trash-2')}<span>Delete</span></button><span style="flex:1"></span><button class="btn primary" id="mOk">Done</button></div>`);
  box.querySelectorAll('.ntCol').forEach(b=>b.onclick=()=>{nt.color=b.dataset.c;box.querySelector('#ntText').style.setProperty('--nt',nt.color);box.querySelectorAll('.ntCol').forEach(x=>x.textContent='');b.innerHTML=ico('check');refreshNotes()});
  const rotR=box.querySelector('#ntRot');if(rotR)rotR.oninput=()=>{nt.rot=+rotR.value;box.querySelector('#ntRotV').textContent=rotR.value+'°';refreshNotes()};
  box.querySelector('#ntDel').onclick=()=>{S().notes=S().notes.filter(x=>x.id!==id);closeModal();refreshNotes()};
  const showIt=()=>{try{C().centerOn(nt.x+120,nt.y+60)}catch(e){}};
  box.querySelector('#mOk').onclick=()=>{nt.text=box.querySelector('#ntText').value;closeModal();refreshNotes();showIt()};
}
// ---------- autosaves browser ----------
function momentSum(r,k){
  r=Math.max(0,Math.min(60,+r||0));k=Math.max(5,Math.min(200,+k||30));
  let when;
  if(r<=0)when='off';
  else{const m=60/r;when=m>=1?('every ≈'+Math.round(m)+' min'):('every ≈'+Math.round(m*60)+' sec')}
  return 'Backup moments '+when+' while you draw · keeping last '+k;
}
function modalAutosaves(){
  let pr={momentsPerHour:10,keepMoments:30};
  try{pr=window.SupPrefs.getPrefs()}catch(e){}
  const box=openModal(`<h2 data-size="M">Autosaves</h2><p>The editor keeps snapshots of your work as you go. Go back to any of them, or save one right now.</p>
  <div class="wnC asSet"><div class="frow"><span>Save</span><input type="number" id="asMomR" value="${Math.max(0,Math.min(60,+pr.momentsPerHour||0))}" min="0" max="60" style="width:64px" aria-label="Snapshots per hour"><span>times per hour and keep the last</span><input type="number" id="asKeep" value="${Math.max(5,Math.min(200,+pr.keepMoments||30))}" min="5" max="200" style="width:64px" aria-label="How many to keep"></div>
  <div class="wnN" id="asSum">${momentSum(pr.momentsPerHour,pr.keepMoments)}</div></div>
  <div class="wnH"><span>Snapshots</span><span><button class="btn icBtn" id="asSnap">${ico('plus')}<span>Save snapshot now</span></button></span></div>
  <div id="asList" class="wnGrow"><div class="wnEmpty">${ico('loader-circle')}<span>Loading…</span></div></div>
  <div class="btnRow"><button class="btn primary" id="mOk">Close</button></div>`);
  box.querySelector('#mOk').onclick=closeModal;
  box.querySelector('#asSnap').onclick=async()=>{C().showLoader(true);await C().AutoSave.snap(true);C().showLoader(false);refreshAutosaveList()};
  const upd=async()=>{
    try{
      const p=window.SupPrefs.getPrefs();
      p.momentsPerHour=Math.max(0,Math.min(60,+box.querySelector('#asMomR').value||0));
      p.keepMoments=Math.max(5,Math.min(200,+box.querySelector('#asKeep').value||30));
      window.SupPrefs.setPrefs(p);
      box.querySelector('#asSum').textContent=momentSum(p.momentsPerHour,p.keepMoments);
      const n=await C().AutoSave.prune(p.keepMoments);if(n>p.keepMoments)refreshAutosaveList()
    }catch(e){}
  };
  box.querySelector('#asMomR').onchange=upd;box.querySelector('#asKeep').onchange=upd;
  window._asBox=box;refreshAutosaveList();
}
// a saved moment opens next to the current work (in its own tab), never over it
async function restoreMoment(id,said){
  C().showLoader(true);let it=null;try{it=await C().AutoSave.get(id)}catch(e){}C().showLoader(false);if(!it||!it.data){C().toast('That snapshot can’t be read any more');return}
  if(window.SupFilm)await window.SupFilm.fetchFor(it.data);closeModal();let tab=false;try{tab=window.SupWork&&window.SupWork.room()}catch(e){}C().applyProject(it.data);refreshNotes();refreshDocName();C().toast(said?'“'+(S().docName||'Untitled')+'” is open':tab?'Snapshot opened in its own tab':'Snapshot restored')}
async function refreshAutosaveList(){
  const box=window._asBox||document.querySelector('#modalBoxEl');if(!box)return;
  const list=box.querySelector('#asList');if(!list||!box.contains(list))return;
  let items=[];try{items=await C().AutoSave.list()}catch(e){}
  if(!items.length){list.innerHTML=`<div class="wnEmpty">${ico('calendar-clock')}<b>No snapshots yet</b><span>Keep working and they appear here.</span></div>`;return}
  list.innerHTML='';const ago=(t)=>{const m=Math.round((Date.now()-t)/6e4);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+(Math.round(m/1440)===1?' day ago':' days ago')};
  for(const it of items){
    const d=document.createElement('div'),when=new Date(it.when||it.id);d.className='asI';
    d.innerHTML=`<span class="asP"><img alt=""></span><span class="asT"><b>${escT(it.name||'Untitled')}</b><small>${ago(+when)} · ${escT(when.toLocaleString([],{dateStyle:'medium',timeStyle:'short'}))} · ${it.docW|0} × ${it.docH|0} px</small></span><button class="btn">Restore</button><button class="btn wnIcB" title="Delete" aria-label="Delete snapshot">${ico('trash-2')}</button>`;
    const im=d.querySelector('img');if(it.thumb)im.src=it.thumb;else im.remove();const [rb,db]=d.querySelectorAll('button');
    rb.onclick=()=>restoreMoment(it.id);
    db.onclick=async()=>{await C().AutoSave.del(it.id);refreshAutosaveList()};
    list.appendChild(d);
  }
}

// ---------- keyboard ----------
function nudgeLayer(dx,dy,big){
  const st=big?10:1;dx*=st;dy*=st;if(window.SupLassoEdit&&window.SupLassoEdit.isActive())return;const L=C().getActive();if(!L)return;
  // with a selection the selected pixels move; otherwise every selected layer or folder does
  if(C().hasSel()&&S().paintingTarget!=='mask'&&!C().isGroup(L)&&!L.adj&&!L.fillSpec){if(!needLeaf('Moving'))return;if(window.SupTools.nudgeSelection(dx,dy)){C().pushMerged('Nudge selection');C().render()}return}
  const T=xfGuard();if(!T)return;for(const q of T)C().shiftLayer(q,dx,dy);C().pushMerged('Nudge');C().render();
}
function togglePair(a,b){setTool(S().tool===a?b:a)}
// what a key means while a box is open: 'look' leaves the box alone, 'go' is a command (what was moved stays selected for it), 'tool' another tool, anything else is nothing
function boxKey(e){const k=e.key||'',c=e.ctrlKey||e.metaKey,l=k.length===1&&/^Key[A-Z]$/.test(e.code||'')&&!/^[\x20-\x7e]$/.test(k)?e.code.slice(3).toLowerCase():k.toLowerCase();
  if(/^[01+=\-_]$/.test(k)&&!e.altKey||!c&&!e.altKey&&/^(tab|\\|x|d)$/.test(l))return 'look';
  if(c&&e.altKey)return /^[frgicv]$/.test(l)?'go':'';if(c)return l==='t'?'':/^([adicnjgesoumlbx]|\[|\]|\{|\}|backspace|delete|v)$/.test(l)?'go':'';if(l==='delete'||l==='backspace')return 'go';if(e.altKey)return '';
  return l==='f2'||l==='f5'&&e.shiftKey?'go':/^[vlwcbektuoisjqapnhzymgr]$/.test(l)?'tool':''}
function bindKeys(){
  window.addEventListener('keydown',e=>{
    const tag=(e.target.tagName||'').toLowerCase();
    if(tag==='input'||tag==='textarea'||tag==='select'){
      const t=e.target;
      if(e.key==='Escape'&&$('#modalBackEl').classList.contains('show')&&tag!=='select'){e.preventDefault();dismissModal();return}
      const numCtl=t&&(t.type==='range'||t.type==='number'||t.dataset.mathType||(t.closest&&t.closest('#gradeEl')));
      if(numCtl&&(e.ctrlKey||e.metaKey)){
        const k2=(e.key||'').toLowerCase();
        // a transform / point-edit session owns undo even when one of its
        // sliders holds focus (range inputs grab focus on drag) - otherwise
        // Ctrl+Z falls into global history: either a 'Nothing to undo' no-op
        // or a history yank that silently aborts the live session
        if(window.SupXForm&&window.SupXForm.isActive()){
          if(k2==='z'&&!e.shiftKey){e.preventDefault();try{window.SupXForm.undo()}catch(_){}return}
          if(k2==='y'||(k2==='z'&&e.shiftKey)){e.preventDefault();try{window.SupXForm.redo()}catch(_){}return}
          return;
        }
        if(window.SupLassoEdit&&window.SupLassoEdit.isActive()){
          if(k2==='z'&&!e.shiftKey){e.preventDefault();try{window.SupLassoEdit.undo()}catch(_){}return}
          if(k2==='y'||(k2==='z'&&e.shiftKey)){e.preventDefault();try{window.SupLassoEdit.redo()}catch(_){}return}
          return;
        }
        if(S().transform){
          if(k2==='z'&&!e.shiftKey){e.preventDefault();try{window.SupTools&&window.SupTools.cancelTransform&&window.SupTools.cancelTransform()}catch(_){}C().toast('Transform cancelled');return}
          if(k2==='y'||(k2==='z'&&e.shiftKey)){e.preventDefault();C().toast('Nothing to redo');return}
          return;
        }
        if(k2==='z'&&!e.shiftKey){e.preventDefault();C().undo();return}
        if(k2==='y'||(k2==='z'&&e.shiftKey)){e.preventDefault();C().redo();return}
      }
      return;
    }
    if(e.key==='Escape'){if($('#modalBackEl').classList.contains('show')){e.preventDefault();dismissModal();return}}
    if($('#modalBackEl').classList.contains('show'))return; // don't drive canvas while a dialog is open
    if(window.SupXForm&&window.SupXForm.isActive()){
      if(e.key==='Enter'){e.preventDefault();try{window.SupXForm.commit()}catch(_){}return}
      if(e.key==='Escape'){e.preventDefault();try{window.SupXForm.cancel()}catch(_){}return}
      const ku=(e.key||'').toLowerCase();
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&ku==='z'&&!e.shiftKey){e.preventDefault();try{window.SupXForm.undo()}catch(_){}return}
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&(ku==='y'||(ku==='z'&&e.shiftKey))){e.preventDefault();try{window.SupXForm.redo()}catch(_){}return}
      const ar={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(ar&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();const st=e.shiftKey?10:1;try{window.SupXForm.nudge(ar[0]*st,ar[1]*st)}catch(_){}return}
      const w=boxKey(e);if(!w)return;if(w!=='look')boxAside(w==='go'); // the box is only an offer: the usual keys do what they always do
    }
    if(window.SupLassoEdit&&window.SupLassoEdit.isActive()){
      if(e.key==='Enter'){e.preventDefault();try{window.SupLassoEdit.commit()}catch(_){}return}
      if(e.key==='Escape'){e.preventDefault();try{window.SupLassoEdit.cancel()}catch(_){}return}
      const kl=(e.key||'').toLowerCase();
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&kl==='z'&&!e.shiftKey){e.preventDefault();try{window.SupLassoEdit.undo()}catch(_){}return}
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&(kl==='y'||(kl==='z'&&e.shiftKey))){e.preventDefault();try{window.SupLassoEdit.redo()}catch(_){}return}
      const w=boxKey(e);if(!w||e.key==='Delete'||e.key==='Backspace')return;if(w!=='look')try{window.SupLassoEdit.commit()}catch(_){}
    }
    if(S().transform){
      // uncommitted free-transform: Ctrl+Z drops the transform (it must not
      // reach global undo, which would revert an older step AND strand the box)
      const kt=(e.key||'').toLowerCase();
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&kt==='z'&&!e.shiftKey){e.preventDefault();try{window.SupTools&&window.SupTools.cancelTransform&&window.SupTools.cancelTransform()}catch(_){}C().toast('Transform cancelled');return}
      if((e.ctrlKey||e.metaKey)&&!e.altKey&&(kt==='y'||(kt==='z'&&e.shiftKey))){e.preventDefault();C().toast('Nothing to redo');return}
    }
    const k=e.key||'',ctrl=e.ctrlKey||e.metaKey,sh=e.shiftKey,alt=e.altKey,go=(f)=>{e.preventDefault();f()};
    // letters go by position when the keyboard types another alphabet, so Ctrl+Z works on a Greek or Russian layout too
    const kl=k.length>1||/^[\x20-\x7e]$/.test(k)?k.toLowerCase():/^Key[A-Z]$/.test(e.code||'')?e.code.slice(3).toLowerCase():k.toLowerCase();
    if(ctrl&&alt){const m={f:()=>window.SupFilters.again(),r:()=>window.SupMatte.open(),g:()=>C().toggleClip(),i:modalResize,c:modalCanvas,z:()=>C().undo(),v:sh?pasteInto:null}[kl];if(m)go(m);return}
    if(ctrl){
      const m=sh?{z:()=>C().redo(),a:deselectNow,d:reselectNow,i:()=>{C().selInvert();C().pushHistory('Inverse')},n:newLayerNow,j:()=>layerViaCopy(true),c:copyMerged,g:()=>window.SupMulti&&window.SupMulti.ungroup(),
          e:modalExport,s:saveNow,v:pasteOnto,'[':()=>arrangeActive('back'),'{':()=>arrangeActive('back'),']':()=>arrangeActive('front'),'}':()=>arrangeActive('front'),'+':()=>C().zoomBy(1.25),'_':()=>C().zoomBy(0.8)}
        :{z:()=>C().undo(),y:()=>C().redo(),a:selAllNow,d:deselectNow,i:()=>FX().invert(),e:modalExport,s:saveNow,o:()=>$('#fileInput').click(),n:modalNew,t:()=>setTool('transform'),m:mergeDownWarn,g:groupActiveLayers,
          u:()=>window.SupAdjust.dialog('huesat'),l:modalLevels,b:()=>window.SupAdjust.dialog('balance'),j:()=>layerViaCopy(false),x:cutLayer,'0':()=>C().fitZoom(),'1':()=>C().setZoom(1),'=':()=>C().zoomBy(1.25),'+':()=>C().zoomBy(1.25),'-':()=>C().zoomBy(0.8),
          '[':()=>arrangeActive('backward'),']':()=>arrangeActive('forward'),backspace:fillBackground,delete:fillBackground};
      // text marked on the page (Help, a message) copies as usual; pasting is handled when the browser hands over the clipboard
      if(kl==='c'&&!sh){if(!String(window.getSelection&&window.getSelection()||''))copyLayer();return}
      if(m[kl])go(m[kl]);return}
    if(k==='Backspace'&&window.SupTools&&window.SupTools.isLassoDrawing&&window.SupTools.isLassoDrawing()){try{if(window.SupTools.lassoUndoPoint()){e.preventDefault();return}}catch(err){}}
    if((k==='Backspace'||k==='Delete')&&(sh||alt)){go(fillForeground);return}
    if(alt)return;
    if(k==='Delete'||k==='Backspace'){go(clearInsideSel);return}
    if(k==='Tab'){go(()=>{document.body.classList.toggle('panelsHidden');C().render()});return}
    if(k==='F2'){go(renameActive);return}
    if(k==='F5'&&sh){go(modalFill);return}
    if(k==='\\'){go(toggleSidebar);return}
    const ar={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[k];if(ar){go(()=>nudgeLayer(ar[0],ar[1],sh));return}
    if(k==='['||k===']'){adjBrush(k===']'?1:-1);return}
    if(k==='{'||k==='}'){adjHard(k==='}'?25:-25);return}
    if(kl==='x'){const t=S().fore;S().fore=S().back;S().back=t;syncColorUI();buildOptions();refreshInspector();return}
    if(kl==='d'){S().fore='#000000';S().back='#ffffff';syncColorUI();buildOptions();refreshInspector();return}
    if(k===' ')return; // pan handled in tools
    if(kl==='m'){setTool('rectsel');return}
    if(kl==='g'){togglePair('fill','gradient');return}
    if(kl==='r'){setTool('blur');return}
    const map={v:'move',l:'lasso',w:'wand',c:'crop',b:'brush',e:'eraser',k:'bgerase',t:'text',u:'shape',o:'dodge',i:'eyedropper',s:'clone',j:'heal',q:'bone',a:'puppet',p:'pen',n:'smudge',h:'hand',z:'zoom',y:'rotate',f:'transform'};
    if(map[kl]){setTool(map[kl]);return}
    if(k==='+'||k==='=')C().zoomBy(1.2);
    if(k==='-'||k==='_')C().zoomBy(1/1.2);
    if(k==='0')C().fitZoom();
    if(k==='1')C().setZoom(1);
  });
}
function newLayerNow(){C().addLayer();C().pushHistory('New layer')}
// where a brush-like tool keeps its size
function brushOf(t){const s=S(),own=(k,d)=>s[k]||(s[k]=d);if(String(t).startsWith('plug.')&&window.SupPlug)return ()=>window.SupPlug.brush(t);
  return {brush:()=>s.brush,eraser:()=>s.eraser,clone:()=>s.clone,bgerase:()=>own('bgerase',{size:70,tol:70}),heal:()=>own('heal',{size:40}),healbrush:()=>window.SupHeal.own(),blur:()=>s.blur,sharpen:()=>own('sharpen',{size:40,strength:50}),smudge:()=>s.smudge,
    dodge:()=>own('dodgeBurn',{size:80,exposure:30}),burn:()=>own('dodgeBurn',{size:80,exposure:30}),sponge:()=>own('sponge',{size:80,strength:40,mode:'desaturate'})}[t]||(window.SupBrushTools&&window.SupBrushTools[t])}
const MAX_SIZE={brush:1000,eraser:1000};
// [ and ]: small steps for small brushes, larger ones for large brushes
function adjBrush(d){
  const t=S().tool,step=(v)=>v<10?1:v<50?5:v<100?10:v<200?25:v<300?50:100,next=(v)=>{if(d>0){const q=step(v);return Math.floor(v/q)*q+q}const q=step(v-0.01);return Math.ceil(v/q)*q-q};
  if(t==='quicksel'){S().qsSize=Math.max(4,Math.min(300,next(S().qsSize||30)));buildOptions();C().render();return}
  const f=brushOf(t);if(!f)return;const o=f();o.size=Math.max(t==='brush'||t==='eraser'?1:4,Math.min(MAX_SIZE[t]||500,Math.round(next(o.size||60))));
  buildOptions();refreshInspector();try{C().drawOverlay()}catch(e){}
}
function adjHard(d){const f=brushOf(S().tool),o=f&&f();if(!o||o.hardness==null)return;o.hardness=Math.max(0,Math.min(100,o.hardness+d));buildOptions();refreshInspector()}

// ---------- init ----------
let __supInitDone=false;
function init(){
  if(__supInitDone)return;__supInitDone=true;
  buildMenus();buildToolbar();
  const bs=$('#blendSel');bs.onchange=()=>{setBlendNow(bs.value);bs.blur()};
  const sld=(id,out,key,label)=>{const r=$(id);if(!r)return;r.oninput=()=>{for(const L of xfTargets())if(!L.locked&&!(key==='fill'&&(C().isGroup(L)||L.adj)))L[key]=+r.value/100;$(out).textContent=r.value+'%';C().render()};r.onchange=()=>{C().pushHistory(label);refreshLayersUI();refreshInspector()}};
  sld('#layerOpRange','#layerOpVal','opacity','Layer opacity');sld('#layerFillRange','#layerFillVal','fill','Layer fill');
  const on=(id,f)=>{const b=$(id);if(b)b.onclick=f};
  on('#addLayerBtn',newLayerNow);on('#addFolderBtn',()=>C().addFolder());on('#dupLayerBtn',()=>{try{if(window.SupMulti.selectedItems().length>1)return window.SupMulti.dup()}catch(e){}C().duplicateLayer()});
  on('#delLayerBtn',()=>{try{if(window.SupMulti.selectedItems().length>1)return window.SupMulti.del()}catch(e){}deleteLayerWarn()});on('#mergeBtn',()=>{try{if(window.SupMulti.selectedItems().length>1)return window.SupMulti.merge()}catch(e){}mergeDownWarn()});
  on('#maskBtn',()=>{const L=C().getActive();if(!L)return;if(L.mask){S().paintingTarget=S().paintingTarget==='mask'?'layer':'mask';refreshLayersUI();refreshInspector()}else{C().ensureMask();S().paintingTarget='mask';refreshLayersUI()}});
  for(const [id,k] of [['#fxShadowRange','shadow'],['#fxGlowRange','glow'],['#fxStrokeRange','stroke']]){const r=$(id);if(r){r.oninput=()=>{quickFx(C().getActive(),k,+r.value);C().render()};r.onchange=()=>{C().pushHistory('Layer effects');refreshLayersUI()}}}
  document.querySelectorAll('#sideTabsEl button').forEach(b=>b.onclick=()=>{
    document.querySelectorAll('#sideTabsEl button').forEach(x=>x.classList.remove('active'));b.classList.add('active');
    document.querySelectorAll('.sidePane').forEach(p=>p.classList.toggle('active',p.id===b.dataset.pane));
    if(b.dataset.pane==='gradePaneEl'){syncGradeUI()}
  });
  const exB=$('#exportBtn');if(exB)exB.onclick=modalExport;
  const svB=$('#saveProjBtn');if(svB)svB.onclick=saveNow;
  const scB=$('#scopesBtn');if(scB)scB.onclick=()=>toggleScopes();
  const smS=$('#scopeModeSel');if(smS)smS.onchange=()=>{S().scopeMode=smS.value;const s2=$('#scopeStripModeSel');if(s2)s2.value=smS.value;drawScopes()};
  const ssS=$('#scopeStripModeSel');if(ssS)ssS.onchange=()=>{S().scopeMode=ssS.value;if(smS)smS.value=ssS.value;drawScopes()};
  const scR=$('#scopesRefreshBtn');if(scR)scR.onclick=drawScopes;
  const pj=$('#projectInput');if(pj)pj.onchange=e=>{if(e.target.files[0])C().openProjectFile(e.target.files[0]);e.target.value=''};
  wireMathInputs();
  try{
    if(document.fonts&&document.fonts.load){
      const miOk=()=>{let ok=false;try{document.fonts.forEach(f=>{if(/Material Symbols Outlined/.test(f.family)&&f.status==='loaded')ok=true})}catch(e){}return ok};
      document.fonts.load('24px "Material Symbols Outlined"','open_with').then(fs=>{
        if(!(fs&&fs.length)&&!miOk())document.body.classList.add('no-mi');
      }).catch(()=>document.body.classList.add('no-mi'));
      setTimeout(()=>{if(!miOk())document.body.classList.add('no-mi')},2500);
      // if the font arrives late, bring the icons back
      document.fonts.addEventListener&&document.fonts.addEventListener('loadingdone',()=>{if(miOk())document.body.classList.remove('no-mi')});
    }
  }catch(e){}
  const dn=$('#docNameEl');if(dn)dn.ondblclick=modalRename;
  refreshDocName();refreshNotes();
  try{C().AutoSave.open()}catch(e){}
  $('#fitBtn').onclick=()=>C().fitZoom();$('#zoom100Btn').onclick=()=>C().setZoom(1);
  $('#clearHistBtn').onclick=clearHistWarn;
  buildColor();buildAdjustPanel();buildGrade();buildOptions();
  syncColorUI();refreshInspector();syncGradeUI();
  const ts=$('#toolSearchEl');if(ts)ts.addEventListener('input',buildToolbar);
  initResizable();
  try{
    if(localStorage.getItem('sup.sideHidden')==='1')document.body.classList.add('sideHidden');
  }catch(e){}
  const scB2=$('#sideCollapseBtn');if(scB2)scB2.onclick=()=>toggleSidebar(true);
  const srB=$('#sideReopenBtn');if(srB)srB.onclick=()=>toggleSidebar(false);
  // scopes auto-refresh (throttled inside scheduleScopes)
  setInterval(()=>{try{if(S().scopesOn)drawScopes()}catch(e){}},1500);
  window.supScopesAuto=true;
  // keep inspector in sync with canvas-side changes (undo, move drags, nudges)
  let lastNotesSig='__none__';
  setInterval(()=>{try{
    try{
      const ns=notesSig();
      if(ns!==lastNotesSig&&!noteDrag&&!noteRotDrag&&!document.querySelector('#modalBackEl.show')){lastNotesSig=ns;refreshNotes()}
    }catch(e){}
    try{scheduleScopes()}catch(e){}
    if(!$('#inspectorPaneEl')||!$('#inspectorPaneEl').classList.contains('active'))return;
    if(document.activeElement&&$('#inspectorEl').contains(document.activeElement)&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
    const s=inspectorSig();if(s!==inspSig){refreshInspector();try{scheduleScopes()}catch(e){}}
  }catch(e){}},600);
  // file input
  $('#fileInput').onchange=e=>{const l=[...e.target.files];e.target.value='';openFiles(l)};
  // drag drop
  window.addEventListener('dragover',e=>e.preventDefault());
  window.addEventListener('drop',e=>{e.preventDefault();const l=[...((e.dataTransfer||{}).files||[])];if(l.length)openFiles(l)});
  // the clipboard: Ctrl+C leaves a marker, so Ctrl+V knows when the newest copy is one of ours
  const typing=(e)=>{const t=e.target;return !!(t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||'')||t.isContentEditable))||$('#modalBackEl').classList.contains('show')||!!(window.Sup3D&&window.Sup3D.isOpen&&window.Sup3D.isOpen())};
  window.addEventListener('copy',e=>{if(typing(e)||!clip||Date.now()-clip.t>1500||String(window.getSelection()||''))return;try{e.clipboardData.setData('text/html','<!--supreme:'+clip.id+'-->');e.preventDefault()}catch(err){}});
  window.addEventListener('paste',e=>{
    if(typing(e))return;const d=e.clipboardData;if(!d)return;const h=d.getData('text/html')||'',to=waiting();if(clip&&h.includes('supreme:'+clip.id)){e.preventDefault();const fr=emptyFrame(),q=to||(clip.items?null:pasteHome());if(fr&&clip.canvas&&(!to||to.how==='onto'))toFrame(fr);else if(q)placePaste(q,null);else pasteClip();return}
    let l=[...d.files];if(!l.length)l=[...d.items].filter(i=>i.kind==='file').map(i=>i.getAsFile()).filter(Boolean);
    {const f=l.find(q=>/^image\//.test(q.type)&&!/\.psd$/i.test(q.name)),fr=f&&S().tool!=='reference'&&(!to||to.how==='onto')?emptyFrame():null;if(fr){e.preventDefault();toFrame(fr,f);return}}
    if(to||S().pasteOnto){const f=l.find(q=>/^image\//.test(q.type)&&!/\.psd$/i.test(q.name)),q=to||(S().tool==='reference'?null:pasteHome());if(f&&q){e.preventDefault();isOurs(f).then(o=>placePaste(q,o?null:f));return}}
    if(l.length){e.preventDefault();if(l.length===1&&l[0].type.startsWith('image/')&&!/\.(psd|json)$/i.test(l[0].name))pasteBlob(l[0]);else openFiles(l);return}
    const t=(d.getData('text/plain')||'').trim();
    if(clip&&!t){pasteClip();return}
    if(t&&window.SupText&&window.SupText.paste){e.preventDefault();C().boxDone();window.SupText.paste(t);return}
    if(!pasteClip())C().toast('Nothing to paste — copy a picture or a layer first')});
  bindKeys();
  window.SupTools.bindCanvas();
  // start blank; template picker collects size + optional media (skip = defaults)
  const _bp=window.SupPrefs?window.SupPrefs.getPrefs():null;
  C().newDocument(_bp?+_bp.newW||1600:1600,_bp?+_bp.newH||1000:1000,_bp?_bp.newBg||'#ffffff':'#ffffff');
  try{window.SupPrefs&&window.SupPrefs.applyPrefs()}catch(e){}
  S().canvasLocked=false;S().docName='Untitled';S().notes=[];
  setTool('brush');
  setTimeout(()=>{try{if(!(window.SupKeep&&window.SupKeep.coming())&&!(window.SupPlugUI&&window.SupPlugUI.linked))showWelcome()}catch(e){}},250); // (not when the open pictures of a moment ago are on their way back, or somebody comes from the page about plugins)
  window.addEventListener('resize',()=>{C().render();layoutTitle()});
  layoutTitle();
  try{if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>layoutTitle())}catch(e){}
}
// center the project name in the free space between menus and actions (Resolve-style, never overlaps)
function layoutTitle(){
  try{
    const bar=$('#topBarEl'),t=$('#docNameEl'),menus=$('#menuBarEl'),acts=$('#quickActionsEl');
    if(!bar||!t||!menus||!acts)return;
    const wb=bar.getBoundingClientRect(),wm=menus.getBoundingClientRect(),wa=acts.getBoundingClientRect();
    const left=wm.right-wb.left+4, right=wa.left-wb.left-4;
    t.style.left=Math.max(0,left)+'px';t.style.width=Math.max(40,right-left)+'px';
  }catch(e){}
}
function about(){return openModal(`<h2 data-size="S">About Supreme</h2><div class="wnAb"><i>${ico('palette')}</i><b>Supreme Image Editor</b><span>Photos, drawing, comics, animation and 3D in one place.</span></div><div class="wnMade">${ico('bot')}<div><b>This editor is vibe-coded</b><p>An AI wrote the code: Claude, made by Anthropic. The ideas, the wishes, the trying out and the bug reports come from a human. Fonts, 3D models, icons and libraries made by other people are listed with the source code.</p><p>Free and open source (MIT license): <a href="https://github.com/manban858-ops/supreme-image-editor" target="_blank" rel="noopener noreferrer">github.com/manban858-ops/supreme-image-editor</a></p></div></div><div class="wnL sm">${[['Open pictures','Drop them anywhere'],['Paste a picture','<kbd>Ctrl+V</kbd>'],['Move the view','<kbd>Space</kbd> and drag'],['Finish a transform or crop','<kbd>Enter</kbd>'],['Find any command','<kbd>Ctrl+K</kbd>']].map(q=>`<div class="wnO"><span>${q[0]}<small>${q[1]}</small></span></div>`).join('')}</div><div class="btnRow"><button class="btn primary" data-close-modal>Done</button></div>`)}
window.SupUI={about,brushOf,xfTargets,setBlend:setBlendNow,dismissModal,runItem,boxAside,pasteOnto,pasteInto,placePaste,pastedOver,ontoBelow,clipPic:(d)=>clip&&String(d.getData('text/html')||'').includes('supreme:'+clip.id)?clip.canvas:null,math:calcExpr,fontsReady:()=>bundled,toolTitle,inspPart,webFont,fieldRows,buildMenus,showModifiers:()=>{inspTab='modifiers';try{showPane('inspectorPaneEl')}catch(e){}refreshInspector()},putContents,onDismiss:(f)=>{modalDismiss=f},layerCmds,editTextLayer,textFontOptions,ensureFont,loadGoogleFont,uploadFontFile,addLocalFonts,lastFont:()=>lastUpload,bindScrub,deleteLayerWarn,selFromLayer,setSelection,needLeaf,previewDialog,quickFx,restoreMoment,openFiles,copyMerged,pasteClip,nudgeLayer,renameActive,newProjectDialog,openNoteEditor,canUseTool,attachPreview,openModal,closeModal,setTool,buildMenus,buildToolbar,buildOptions,syncColorUI,syncGradeUI,cancelGradePreview,openTextAt,modalExport,modalLayerStyle,modalMaskProps,modalSmartEdit,refreshInspector,refreshDocName,refreshNotes,refreshAutosaveList,modalAutosaves,modalEffects,modalGuide2,convertSmart,smartRestore,smartRebake,smartRasterize,selectSubjectFlow,toggleScopes,toggleSidebar};
try{window.SupUI.MENUS=MENUS;window.SupUI.TOOLS=TOOLS;window.SupUI.menuEnabled=menuEnabled}catch(e){}
document.addEventListener('DOMContentLoaded',init);
// engine injects after parse; DOMContentLoaded emulated — also boot if already complete
if(document.readyState==='complete'||document.readyState==='interactive')setTimeout(()=>{try{if(!$('#menuBarEl').children.length)init()}catch(e){}},0);
})();
