/* Supreme windows: the frame every dialog gets (supreme-windows.css has the look).
   openModal() calls dress() for each new window: title bar with an icon (grab it to move the window, double-click puts it back), close button,
   filled sliders. Buttons added here carry data-x, so recorded actions, which count a window's fields, never notice them.
   Exposes window.SupWin = {dress, quick, sel (small picture of the selection), paper (the page after a change of its size), sw, size}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,ico=(n)=>window.ico?window.ico(n):'',clamp=(v,a,b)=>v<a?a:v>b?b:v;
/* the icon for a title: the first match; a window can name one itself with <h2 data-ic="…"> */
const IC=[[/^(delete|clear) |\bwill be gone/i,'trash-2'],[/^merge/i,'merge'],[/^flatten/i,'layers'],[/^apply .*\?/i,'circle-check'],[/url/i,'link'],[/^rename/i,'text-cursor-input'],[/autosave/i,'calendar-clock'],
 [/layers to files/i,'files'],[/pdf/i,'file-text'],[/export animation|import video/i,'clapperboard'],[/export|download/i,'file-down'],[/^scripts/i,'code'],[/batch/i,'images'],[/preference/i,'settings'],[/profile/i,'palette'],
 [/^resize|fit picture/i,'scaling'],[/canvas size/i,'expand'],[/aspect/i,'ratio'],[/^rotate/i,'rotate-cw'],[/remove (background|object)/i,'scissors'],[/smart remove/i,'wand-sparkles'],[/layer style/i,'square-function'],[/color range/i,'pipette'],
 [/^expand/i,'expand'],[/^contract/i,'shrink'],[/^feather/i,'blend'],[/^smooth/i,'spline'],[/^border/i,'square-dashed'],[/^save selection/i,'save'],[/^load selection/i,'folder-open'],
 [/guide layout/i,'columns-2'],[/guide/i,'pencil-ruler'],[/grid/i,'grid-3x3'],[/toolbar/i,'wrench'],[/right-click/i,'mouse-pointer-click'],[/workspace/i,'layout-dashboard'],[/effects/i,'sparkles'],[/firework/i,'party-popper'],
 [/speed lines/i,'zap'],[/focus lines/i,'sun-dim'],[/screentone/i,'grip'],[/gradient/i,'blend'],[/illustrated/i,'book-open'],[/shortcut/i,'keyboard'],[/note/i,'sticky-note'],[/mask/i,'circle-half'],[/skipped/i,'triangle-alert'],
 [/^turn the/i,'arrow-left-right'],[/^opacity/i,'droplet'],[/^message/i,'message-square'],[/supreme image editor/i,'info'],[/^fill/i,'paint-bucket'],[/^stroke/i,'square'],[/^duplicate/i,'copy'],[/module/i,'puzzle'],[/action|name/i,'text-cursor-input']];
const GR={Blur:'droplets',Distort:'waves',Noise:'grip',Pixelate:'grid-3x3',Render:'cloud',Sharpen:'triangle',Stylize:'brush',Other:'circle-half',Effects:'sparkles'};
function icon(t){
  try{const F=window.SupFilters&&window.SupFilters.FILTERS;if(F)for(const k in F)if(F[k].name===t)return GR[F[k].g]||'sparkles'}catch(e){}
  try{const A=window.SupAdjust;if(A)for(const k in A.KINDS)if(A.KINDS[k].name===t||String(A.KINDS[k].name).toLowerCase()===t.toLowerCase())return A.KINDS[k].icon||'sliders-horizontal'}catch(e){}
  for(const [r,n] of IC)if(r.test(t))return n;return 'app-window'}
const back=()=>document.getElementById('modalBackEl');
/* ---------- the frame ---------- */
function dress(box){
  const h=box.firstElementChild,B=back();box.style.translate='';if(B)B.classList.remove('moved');
  if(!h||h.tagName!=='H2'||h.querySelector('.npX')||box.querySelector('.ndHead'))return;
  box.classList.add('wn');if(h.dataset.size)box.classList.add('wn'+h.dataset.size);if(h.dataset.kind)box.classList.add('wn'+h.dataset.kind);h.classList.add('wnT');h.removeAttribute('style');h.id=h.id||'wnTitle';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby',h.id);
  const tile=document.createElement('span'),tx=document.createElement('span'),own=h.querySelector(':scope>svg');tile.className='wnI';tx.className='wnTx';if(h.dataset.sub)tx.dataset.sub=h.dataset.sub;
  if(own)tile.appendChild(own);while(h.firstChild)tx.appendChild(h.firstChild);if(!own)tile.innerHTML=ico(h.dataset.ic||icon(h.dataset.en||tx.textContent.trim()));
  const x=document.createElement('button');x.type='button';x.className='wnX';x.dataset.x='1';x.title='Close (Esc)';x.setAttribute('aria-label','Close');x.innerHTML=ico('x');x.onclick=()=>window.SupUI.dismissModal();h.append(tile,tx,x);
  move(box,h);fills(box);
  box.classList.remove('in');void box.offsetWidth;box.classList.add('in');
}
function move(box,h){
  const at=()=>{const m=/^(-?[\d.]+)px(?: (-?[\d.]+)px)?/.exec(box.style.translate||'');return m?[+m[1],+(m[2]||0)]:[0,0]};
  h.addEventListener('dblclick',(e)=>{if(e.target.closest('button'))return;box.style.translate='';back().classList.remove('moved')});
  h.addEventListener('pointerdown',(e)=>{
    if(e.button||e.target.closest('button,input,select,a'))return;const r=box.getBoundingClientRect(),k=r.width/(box.offsetWidth||r.width)||1,o=at(),x0=e.clientX,y0=e.clientY;h.classList.add('mv');try{h.setPointerCapture(e.pointerId)}catch(_){}
    const go=(q)=>{const dx=clamp(q.clientX-x0,110-r.right,innerWidth-110-r.left),dy=clamp(q.clientY-y0,-r.top,innerHeight-46-r.top);if(Math.hypot(dx,dy)>3||back().classList.contains('moved')){back().classList.add('moved');box.style.translate=(o[0]+dx/k)+'px '+(o[1]+dy/k)+'px'}};
    const end=()=>{h.classList.remove('mv');h.removeEventListener('pointermove',go);h.removeEventListener('pointerup',end);h.removeEventListener('pointercancel',end)};h.addEventListener('pointermove',go);h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end)});
}
/* Tab goes around inside of the window and never reaches the page behind it */
addEventListener('keydown',(e)=>{
  if(e.key!=='Tab'||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented)return;const B=back(),a=document.activeElement;if(!B||!B.classList.contains('show'))return;const box=B.firstElementChild;
  if(a&&a!==document.body&&!box.contains(a)&&a.closest('.winMenu,#cpBack,[role=dialog]'))return; // something else lies on top of it
  const l=[...box.querySelectorAll('button,input,select,textarea,a[href],summary,[tabindex]')].filter(q=>!q.disabled&&q.tabIndex>=0&&q.offsetParent&&!q.closest('[inert]'));if(!l.length)return;
  const i=l.indexOf(a),n=e.shiftKey?(i<=0?l.length-1:-1):(i<0||i===l.length-1?0:-1);if(n>=0){e.preventDefault();l[n].focus()}},true);
/* sliders show how far they are pulled */
const fill=(r)=>{const a=+r.min||0,b=r.max===''?100:+r.max;r.style.setProperty('--p',(b>a?clamp((+r.value-a)/(b-a),0,1)*100:0).toFixed(1)+'%');if(a<0&&b>0)r.style.setProperty('--z',(-a/(b-a)*100).toFixed(1)+'%')}; // --z: sliders with a zero in the middle are filled from there
function fills(box){
  const all=()=>{for(const r of box.querySelectorAll('input[type=range]'))fill(r)};all();const sig=box.life?{signal:box.life.signal}:undefined;let q=0;const soon=()=>{if(!q)q=requestAnimationFrame(()=>{q=0;all()})};
  for(const t of ['input','change','click','dblclick'])box.addEventListener(t,soon,sig);const o=new MutationObserver(soon);o.observe(box,{childList:true,subtree:true});if(box.life)box.life.signal.addEventListener('abort',()=>o.disconnect());
}
/* a row of quick values for a field: quick(host, [[value, label] …], input) */
function quick(host,list,input,after){
  host.classList.add('wnQ');host.dataset.x='1';host.innerHTML=list.map(([v,l])=>`<button type="button" data-v="${v}">${l==null?v:l}</button>`).join('');const mark=()=>host.querySelectorAll('button').forEach(b=>b.classList.toggle('on',+b.dataset.v===+input.value));
  host.onclick=(e)=>{const b=e.target.closest('button');if(!b)return;input.value=b.dataset.v;for(const t of ['input','change'])input.dispatchEvent(new Event(t,{bubbles:true}));mark();if(after)after()};
  const box=host.closest('#modalBoxEl');if(box)box.addEventListener('input',()=>setTimeout(mark,0),box.life?{signal:box.life.signal}:undefined);mark();return mark}
/* the size a picture gets in a frame of w × h */
function size(W,H,w,h){const k=Math.min(w/W,h/H,1);return [Math.max(1,Math.round(W*k)),Math.max(1,Math.round(H*k)),k]}
/* a small picture of the page with everything outside of the selection darkened; draw() again after the selection changed */
function sel(cv,w,h){
  const f=C().getFlatCached(),W=S().docW,H=S().docH,[a,b]=size(W,H,w,h),pic=C().mkCanvas(a,b),g0=pic.getContext('2d');cv.width=a;cv.height=b;g0.fillStyle='#fff';g0.fillRect(0,0,a,b);g0.imageSmoothingQuality='high';g0.drawImage(f,0,0,a,b);
  const veil=C().mkCanvas(a,b),v=veil.getContext('2d'),rim=C().mkCanvas(a,b),r=rim.getContext('2d'),g=cv.getContext('2d');
  return ()=>{const m=C().selCanvas;v.globalCompositeOperation='copy';v.imageSmoothingQuality='high';v.drawImage(m,0,0,a,b);
    r.globalCompositeOperation='copy';r.drawImage(veil,0,0);r.globalCompositeOperation='source-over';for(const [x,y] of [[1,0],[-1,0],[0,1],[0,-1]])r.drawImage(veil,x,y);r.globalCompositeOperation='destination-out';r.drawImage(veil,0,0);r.globalCompositeOperation='source-in';r.fillStyle='#3d8bff';r.fillRect(0,0,a,b);
    v.globalCompositeOperation='source-out';v.fillStyle='rgba(10,10,16,.68)';v.fillRect(0,0,a,b);
    g.clearRect(0,0,a,b);g.drawImage(pic,0,0);g.drawImage(veil,0,0);g.drawImage(rim,0,0);g.drawImage(rim,0,0)}}
/* what the page is going to look like: draw({w, h, M, fill}) shows a page of w × h with the old picture placed on it by the matrix M. What falls off the
   page stays visible in faint red, new room gets the fill colour or the checkerboard. The picture frame itself is always mw × mh. */
function paper(cv,mw,mh){
  const W=S().docW,H=S().docH,[a,b]=size(W,H,1000,1000),pic=C().mkCanvas(a,b),p=pic.getContext('2d'),q=clamp(devicePixelRatio||1,1,2);p.imageSmoothingQuality='high';p.drawImage(C().getFlatCached(),0,0,a,b);
  cv.width=Math.round(mw*q);cv.height=Math.round(mh*q);cv.style.width=mw+'px';cv.style.aspectRatio=mw+'/'+mh;const g=cv.getContext('2d'),tile=C().mkCanvas(16,16),t=tile.getContext('2d');t.fillStyle='#fff';t.fillRect(0,0,16,16);t.fillStyle='#dcdce2';t.fillRect(0,0,8,8);t.fillRect(8,8,8,8);
  return ({w,h,M,fill,ghost,lines,color})=>{
    M=M||[1,0,0,1,0,0];const at=(x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]],Q=[at(0,0),at(W,0),at(W,H),at(0,H)],X=[0,w,...Q.map(o=>o[0])],Y=[0,h,...Q.map(o=>o[1])];if(ghost){X.push(ghost[0]);Y.push(ghost[1])}
    const x0=Math.min(...X),x1=Math.max(...X),y0=Math.min(...Y),y1=Math.max(...Y),k=Math.min((mw-4)/Math.max(1,x1-x0),(mh-4)/Math.max(1,y1-y0)),ox=(mw-(x1-x0)*k)/2-x0*k,oy=(mh-(y1-y0)*k)/2-y0*k;
    const base=()=>g.setTransform(q*k,0,0,q*k,q*ox,q*oy),old=()=>{g.beginPath();Q.forEach((o,i)=>i?g.lineTo(o[0],o[1]):g.moveTo(o[0],o[1]));g.closePath()},put=()=>{g.save();g.transform(...M);g.imageSmoothingQuality='high';g.drawImage(pic,0,0,W,H);g.restore()};
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);base();g.globalAlpha=.3;put();g.globalAlpha=1;old();g.fillStyle='rgba(255,64,64,.28)';g.fill();
    g.save();g.beginPath();g.rect(0,0,w,h);g.clip();g.setTransform(q,0,0,q,q*ox,q*oy);g.fillStyle=g.createPattern(tile,'repeat');g.fillRect(-1,-1,w*k+2,h*k+2);base();if(fill){g.fillStyle=fill;g.beginPath();g.rect(0,0,w,h);Q.forEach((o,i)=>i?g.lineTo(o[0],o[1]):g.moveTo(o[0],o[1]));g.closePath();g.fill('evenodd')}put();g.restore();
    g.setTransform(q,0,0,q,q*ox,q*oy);g.lineWidth=1.5;g.strokeStyle='#3d8bff';g.strokeRect(0,0,w*k,h*k);if(ghost){g.setLineDash([4,3]);g.lineWidth=1;g.strokeStyle='#9a9aa6';g.strokeRect(0,0,ghost[0]*k,ghost[1]*k);g.setLineDash([])}
    if(lines){g.lineWidth=1;g.strokeStyle=color||'#00d4ff';g.shadowColor='rgba(0,0,0,.6)';g.shadowBlur=1.5;for(const [o,p] of lines){g.beginPath();if(o==='v'){g.moveTo(p*k,-oy);g.lineTo(p*k,mh)}else{g.moveTo(-ox,p*k);g.lineTo(mw,p*k)}g.stroke()}g.shadowBlur=0}}}
/* markup used by many windows: a row with a switch */
const sw=(id,on,ic,label,hint)=>`<label class="wnO">${ic?`<i>${ico(ic)}</i>`:''}<span>${label}${hint?`<small>${hint}</small>`:''}</span><input type="checkbox" class="wnSw" id="${id}" ${on?'checked':''}></label>`;
/* a setting with its control on the right */
const row=(label,inner,hint)=>`<div class="pfR"><div><b>${label}</b>${hint?`<small>${hint}</small>`:''}</div><span>${inner}</span></div>`;
window.SupWin={dress,quick,sel,size,icon,fill,fills,paper,sw,row};
})();
