/* Supreme crop — a box with handles, like Photoshop's Crop tool.
   Picking the tool puts a box round the page (or round the selection). Drag its edges and corners, or just drag across the
   picture to draw a box; once there is one, drag inside to move it and outside to draw another; it may reach beyond the page to add space. Enter or a double-click crops, Esc starts over.
   Straighten turns the picture under the box; everything becomes one undo step.
   The box is made of page elements inside #stageEl, placed in percent, so it follows every zoom by itself.
   Exposes window.SupCrop = {start, stop, apply, reset, box, set}. */
(function(){
"use strict";
const $=(q)=>document.querySelector(q),S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI;
const ico=(n)=>{try{return window.ico(n)||''}catch(e){return ''}},clamp=(v,a,b)=>v<a?a:v>b?b:v,MAX=8192;
const RAT=[['','Any shape'],['page','Same as the page'],['1:1','1 : 1'],['4:5','4 : 5'],['5:7','5 : 7'],['2:3','2 : 3'],['3:4','3 : 4'],['16:9','16 : 9'],['21:9','21 : 9'],['210:297','A4 paper'],['9:19.5','Phone']];
const HS=['nw','n','ne','e','se','s','sw','w'],CUR={nw:'nwse',se:'nwse',ne:'nesw',sw:'nesw',n:'ns',s:'ns',e:'ew',w:'ew'};
let b=null,el=null,page='',ang=0,own=false; // own: the box was changed by hand
const opt={ratio:'',flip:false,keep:false};
const on=()=>S().tool==='crop';
function ratio(){if(!opt.ratio)return 0;const q=opt.ratio==='page'?[S().docW,S().docH]:opt.ratio.split(':').map(Number),r=q[0]/q[1];return opt.flip?1/r:r}
const full=()=>({x:0,y:0,w:S().docW,h:S().docH});
const changed=()=>!!b&&(ang!==0||b.x!==0||b.y!==0||b.w!==S().docW||b.h!==S().docH);
// the largest box of a shape that fits the page, also when the picture is turned under it
function fitBox(r){
  const W=S().docW,H=S().docH,a=Math.abs(ang)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);r=r||W/H;
  // a box of w,h fits a page turned by a when w·c+h·s ≤ W and w·s+h·c ≤ H
  const h=Math.min(W/(r*c+s),H/(r*s+c)),w=h*r,q={w:Math.max(1,Math.floor(w+1e-6)),h:Math.max(1,Math.floor(h+1e-6))};q.x=Math.round((W-q.w)/2);q.y=Math.round((H-q.h)/2);return q;
}
function start(){
  stop(true);page=S().docW+'x'+S().docH;ang=0;own=false;const sel=C().hasSel()&&C().selBounds?C().selBounds():null;
  b=sel&&sel.w>1&&sel.h>1?{x:Math.round(sel.x),y:Math.round(sel.y),w:Math.round(sel.w),h:Math.round(sel.h)}:opt.ratio?fitBox(ratio()):full();
  el=document.createElement('div');el.id='cropBox';el.innerHTML='<i class="g v" style="left:33.33%"></i><i class="g v" style="left:66.66%"></i><i class="g h" style="top:33.33%"></i><i class="g h" style="top:66.66%"></i>'+HS.map(h=>`<b data-h="${h}" class="${h.length>1?'c':'e'}" style="${h.includes('n')?'top:0':h.includes('s')?'top:100%':'top:50%'};${h.includes('w')?'left:0':h.includes('e')?'left:100%':'left:50%'};cursor:${CUR[h]}-resize"></b>`).join('')+'<span></span>';
  $('#stageEl').appendChild(el);el.addEventListener('pointerdown',down);el.addEventListener('dblclick',()=>apply());draw();
}
function stop(quiet){if(el){el.remove();el=null}b=null;ang=0;drag=null;const d=$('#picEl');if(d&&d.style.transform){d.style.transform='';d.style.overflow=''}if(!quiet)bar()}
function draw(){
  if(!el||!b)return;const W=S().docW,H=S().docH,p=(v,n)=>v/n*100+'%';Object.assign(el.style,{left:p(b.x,W),top:p(b.y,H),width:p(b.w,W),height:p(b.h,H)});
  el.lastChild.textContent=b.w+' × '+b.h+(ang?'  '+ang+'°':'');$('#picEl').style.transform=ang?`rotate(${ang}deg)`:'';el.classList.toggle('same',!changed());bar();
}
// numbers on the options bar follow the box without rebuilding the bar
function bar(){const w=$('#crW'),h=$('#crH'),a=document.activeElement;if(!w||!b)return;if(a!==w)w.value=b.w;if(a!==h)h.value=b.h;const g=$('#crA');if(g&&a!==g)g.value=ang;for(const id of ['#crOk','#crNo']){const k=$(id);if(k)k.disabled=!changed()}}
/* ---------- dragging ---------- */
let drag=null;
const docPt=(e)=>{const r=$('#stageEl').getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH,k:r.width/S().docW}};
const snap=(v,list,t)=>{let q=v,d=t;for(const z of list)if(Math.abs(v-z)<d){d=Math.abs(v-z);q=z}return q};
function down(e){
  if(e.button!==0||!b)return;e.preventDefault();e.stopPropagation();const h=e.target.dataset&&e.target.dataset.h;drag={h:h||'in',b:Object.assign({},b),p:docPt(e)};
  try{el.setPointerCapture(e.pointerId)}catch(_){}el.onpointermove=move;el.onpointerup=el.onpointercancel=()=>{drag=null;if(el)el.onpointermove=el.onpointerup=el.onpointercancel=null};
}
function move(e){
  if(!drag||!b)return;const p=docPt(e),o=drag.b,dx=p.x-drag.p.x,dy=p.y-drag.p.y,W=S().docW,H=S().docH,t=6/p.k;own=true;
  if(drag.h==='in'){let x=o.x+dx,y=o.y+dy;if(!e.ctrlKey&&!e.metaKey){const l=snap(x,[0],t),r=snap(x+o.w,[W],t),c=snap(x+o.w/2,[W/2],t);x=l!==x?l:r!==x+o.w?r-o.w:c!==x+o.w/2?c-o.w/2:x;const u=snap(y,[0],t),d=snap(y+o.h,[H],t),m=snap(y+o.h/2,[H/2],t);y=u!==y?u:d!==y+o.h?d-o.h:m!==y+o.h/2?m-o.h/2:y}
    b.x=Math.round(x);b.y=Math.round(y);draw();return}
  size(drag.h,o,dx,dy,e,t);draw();
}
// h: the handle being pulled; the other side stays, or the middle with Alt
function size(h,o,dx,dy,e,t){
  const W=S().docW,H=S().docH,free=e.ctrlKey||e.metaKey,mid=e.altKey,r=ratio()||(e.shiftKey?o.w/o.h:0);let x0=o.x,y0=o.y,x1=o.x+o.w,y1=o.y+o.h;
  if(h.includes('w'))x0=free?x0+dx:snap(x0+dx,[0,W],t);if(h.includes('e'))x1=free?x1+dx:snap(x1+dx,[0,W],t);if(h.includes('n'))y0=free?y0+dy:snap(y0+dy,[0,H],t);if(h.includes('s'))y1=free?y1+dy:snap(y1+dy,[0,H],t);
  if(mid){const cx=o.x+o.w/2,cy=o.y+o.h/2;if(h.includes('w'))x1=2*cx-x0;if(h.includes('e'))x0=2*cx-x1;if(h.includes('n'))y1=2*cy-y0;if(h.includes('s'))y0=2*cy-y1}
  // pulled past the other side: turn over
  if(x0>x1)[x0,x1]=[x1,x0];if(y0>y1)[y0,y1]=[y1,y0];let w=Math.max(1,x1-x0),g=Math.max(1,y1-y0);
  if(r){
    if(h==='e'||h==='w')g=w/r;else if(h==='n'||h==='s')w=g*r;else if(w/g>r)g=w/r;else w=g*r;
    const cx=(x0+x1)/2,cy=(y0+y1)/2;if(h==='n'||h==='s'||mid){x0=(mid?o.x+o.w/2:o.x+o.w/2)-w/2}else if(h.includes('w'))x0=x1-w;if(h==='e'||h==='w'||mid)y0=(o.y+o.h/2)-g/2;else if(h.includes('n'))y0=y1-g;
  }
  w=clamp(Math.round(w),1,MAX);g=clamp(Math.round(g),1,MAX);b={x:Math.round(x0),y:Math.round(y0),w,h:g};
}
// drawing a new box: the press began outside the old one
const tool={
  down(p,e){if(!b)start();tool.o={x:Math.round(p.x),y:Math.round(p.y)};tool.was=Object.assign({},b)},
  move(p,e){const o=tool.o;if(!o||!b)return;const t=6/((ov().getBoundingClientRect().width||1)/S().docW),px=snap(p.x,[0,S().docW],t),py=snap(p.y,[0,S().docH],t);if(!tool.go&&Math.hypot(p.x-o.x,p.y-o.y)<t)return;tool.go=true;own=true;size((py<o.y?'n':'s')+(px<o.x?'w':'e'),{x:o.x,y:o.y,w:0,h:0},px-o.x,py-o.y,{ctrlKey:true,altKey:e.altKey,shiftKey:false},t);
    if(e.shiftKey&&!ratio()){const m=Math.max(b.w,b.h);b=Object.assign({},b,{x:px<o.x?o.x-m:o.x,y:py<o.y?o.y-m:o.y,w:m,h:m})}draw()},
  up(){tool.o=null;tool.go=false},cancel(){if(tool.was&&tool.go){b=tool.was;draw()}tool.o=null;tool.go=false},hover(){}
};
const ov=()=>$('#overlayCanvasEl');
/* ---------- doing it ---------- */
function apply(){
  if(!b||!changed())return false;const q=b,W=S().docW,H=S().docH,a=ang*Math.PI/180;if(C().hasSel())C().selClear(true); // it only marked the place
  try{if(window.SupActions)window.SupActions.note(Object.assign({k:'crop',x:q.x,y:q.y,w:q.w,h:q.h,W,H},a?{a:ang}:{},opt.keep?{keep:true}:{}))}catch(e){}
  stop(true);
  if(a){const c=Math.cos(a),s=Math.sin(a);C().docXf({kind:'turn',M:[c,s,-s,c,W/2-c*W/2+s*H/2-q.x,H/2-s*W/2-c*H/2-q.y],w:q.w,h:q.h,label:'Crop'})}
  else C().cropTo(q.x,q.y,q.w,q.h,'Crop',!opt.keep);
  C().fitZoom();if(on())start();try{UI().refreshInspector()}catch(e){}return true;
}
function reset(){if(on())start()}
function set(o){if(!b)start();if(o.ratio!==undefined)opt.ratio=o.ratio;if(o.flip!==undefined)opt.flip=o.flip;if(o.keep!==undefined)opt.keep=o.keep;
  if(o.angle!==undefined){ang=clamp(Math.round((+o.angle||0)*10)/10,-45,45);if(!own)b=ang||ratio()?fitBox(ratio()):full()}
  if(o.w||o.h){const r=ratio(),cx=b.x+b.w/2,cy=b.y+b.h/2;let w=clamp(Math.round(+o.w||b.w),1,MAX),h=clamp(Math.round(+o.h||b.h),1,MAX);if(r){if(o.w)h=clamp(Math.round(w/r),1,MAX);else w=clamp(Math.round(h*r),1,MAX)}b={x:Math.round(cx-w/2),y:Math.round(cy-h/2),w,h};own=true}
  if((o.ratio!==undefined||o.flip!==undefined)&&ratio()){const q=fitBox(ratio());if(own&&!ang){const cx=b.x+b.w/2,cy=b.y+b.h/2,k=Math.min(1,Math.sqrt(b.w*b.h/(q.w*q.h)));q.w=Math.max(1,Math.round(q.w*k));q.h=Math.max(1,Math.round(q.h*k));q.x=clamp(Math.round(cx-q.w/2),0,S().docW-q.w);q.y=clamp(Math.round(cy-q.h/2),0,S().docH-q.h)}b=q}
  draw()}
/* ---------- options bar, keys, following the document ---------- */
const optHTML=()=>`<select id="crR" title="Shape of the box" aria-label="Shape">${RAT.map(r=>`<option value="${r[0]}" ${r[0]===opt.ratio?'selected':''}>${r[1]}</option>`).join('')}</select><button class="iconBtn" id="crF" title="Upright or lying" aria-label="Swap width and height">${ico('arrow-left-right')}</button>
  <label>W <input type="number" id="crW" min="1" max="${MAX}"></label><label>H <input type="number" id="crH" min="1" max="${MAX}"></label><label title="Turns the picture under the box">Straighten <input type="number" id="crA" min="-45" max="45" step="0.1" value="${ang}">°</label>
  <label title="On: layers keep what lies outside the new page, so it can be moved back in"><input type="checkbox" id="crK" ${opt.keep?'checked':''}> Keep cropped parts</label>
  <button class="iconBtn" id="crNo" title="Start over (Esc)" aria-label="Start over">${ico('x')}</button><button class="iconBtn crOk" id="crOk" title="Crop (Enter or double-click)">${ico('check')}<span>Crop</span></button>`;
function wire(e){
  const q=(s)=>e.querySelector(s);if(!q('#crR'))return;q('#crR').onchange=(v)=>{set({ratio:v.target.value,flip:false})};q('#crF').onclick=()=>{if(ratio())set({flip:!opt.flip});else set({w:b.h,h:b.w})};
  for(const [id,k] of [['#crW','w'],['#crH','h']])q(id).onchange=(v)=>set({[k]:+v.target.value});q('#crA').oninput=(v)=>set({angle:+v.target.value});q('#crK').onchange=(v)=>set({keep:v.target.checked});q('#crNo').onclick=reset;q('#crOk').onclick=apply;bar();
}
window.addEventListener('keydown',(e)=>{
  if(!el||!on()||e.ctrlKey||e.metaKey||e.altKey)return;const t=e.target,tg=((t&&t.tagName)||'').toLowerCase(),m=$('#modalBackEl');if((m&&m.classList.contains('show'))||tg==='textarea'||tg==='select'||(t&&t.isContentEditable))return;
  if(tg==='input'){if(e.key==='Enter'&&/^cr[WHA]$/.test(t.id)){e.preventDefault();e.stopImmediatePropagation();t.blur()}return}
  if(e.key==='Enter'){if(!changed())return;e.preventDefault();e.stopImmediatePropagation();apply()}
  else if(e.key==='Escape'){if(!changed())return;e.preventDefault();e.stopImmediatePropagation();reset()}
  else{const a={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!a||!changed())return;e.preventDefault();e.stopImmediatePropagation();const k=e.shiftKey?10:1;b.x+=a[0]*k;b.y+=a[1]*k;own=true;draw()}
},true);
const css=document.createElement('style');css.textContent=`
#cropBox{position:absolute;z-index:6;box-sizing:border-box;cursor:move;touch-action:none;box-shadow:0 0 0 9999px rgba(0,0,0,.55);outline:1px solid #fff;background:transparent}
#cropBox.same{box-shadow:none;pointer-events:none}#cropBox.same b{pointer-events:auto}#cropBox .g{position:absolute;background:#ffffff8c;box-shadow:0 0 0 .5px #0006;pointer-events:none}#cropBox .g.v{top:0;bottom:0;width:1px}#cropBox .g.h{left:0;right:0;height:1px}
#cropBox b{position:absolute;width:24px;height:24px;margin:-12px;touch-action:none}#cropBox b::after{content:"";position:absolute;inset:7px;background:#fff;border:1px solid #3d7bff;box-shadow:0 0 0 1px #0006}#cropBox b.e::after{border-radius:50%;inset:8px}
#cropBox>span{position:absolute;left:50%;top:100%;transform:translate(-50%,12px);background:#000b;color:#fff;font:11px/1.6 Inter,system-ui,sans-serif;padding:0 7px;border-radius:min(var(--rad,0px),3px);white-space:nowrap;pointer-events:none}#cropBox.same>span{display:none}
body:has(#cropBox) #supTaskbar{visibility:hidden}/* it would lie over the handles */
#toolOptionsEl .crOk:not(:disabled){background:var(--acc,#3d7bff);border-color:var(--acc,#3d7bff);color:#fff}`;document.head.appendChild(css);
function boot(){
  if(!UI()||!C()||!ov()){setTimeout(boot,60);return}
  window.SupToolExt=Object.assign(window.SupToolExt||{},{crop:tool});
  // the options bar is rebuilt whenever another tool is picked: the box comes and goes with it
  (window.SupOptExt=window.SupOptExt||[]).push({tools:['crop'],html:(t)=>{if(t==='crop'){if(!b)start()}else if(b)stop(true);return t==='crop'?optHTML():''},wire:(e,t)=>{if(t==='crop')wire(e)}});
  // another document, another size (undo, resize, tabs): start over
  (window.SupOverlayHooks=window.SupOverlayHooks||[]).push(()=>{if(b&&page!==S().docW+'x'+S().docH&&!drag){if(on())start();else stop(true)}});
}
boot();
window.SupCrop={start,stop,apply,reset,set,box:()=>b&&Object.assign({angle:ang},b),changed};
})();
