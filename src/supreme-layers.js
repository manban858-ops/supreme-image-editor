/* The Layers panel, laid out the way Photoshop does it: eye, picture, link, mask, name, lock.
     - Click the picture to work on the layer, click the mask to paint on the mask.
     - Drag rows to reorder them or drop them into a folder; Alt-drag copies. Drop on the bin to delete.
     - Double-click: name = rename, picture = open what it is (effects, text, adjustment, smart object, 3D), mask = its settings.
     - Ctrl-click a picture or mask loads it as a selection (Shift adds, Alt subtracts). Shift-click a mask switches it off,
       Alt-click shows it on its own. Alt-click an eye shows only that layer; drag down the eyes to switch many at once.
   window.refreshLayersUI() redraws the panel; small pictures are only redrawn when their layer changed. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const $=(s)=>document.querySelector(s),ico=(n,c)=>{try{return window.ico(n,c)}catch(e){return ''}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const isG=(L)=>C().isGroup(L),act=()=>C().getActive(),toast=(m)=>{try{C().toast(m)}catch(e){}};
const FXN={shadow:'Drop shadow',outerGlow:'Outer glow',innerGlow:'Inner glow',innerShadow:'Inner shadow',stroke:'Stroke',bevel:'Bevel',satin:'Satin',colorOverlay:'Color overlay',gradientOverlay:'Gradient overlay',material:'Material',extrude:'Block'};
const BLN=[['normal','Normal'],['dissolve','Dissolve'],0,['darken','Darken'],['multiply','Multiply'],['color-burn','Color Burn'],['linear-burn','Linear Burn'],['darker-color','Darker Color'],0,['lighten','Lighten'],['screen','Screen'],['color-dodge','Color Dodge'],['lighter','Linear Dodge (Add)'],['lighter-color','Lighter Color'],0,['overlay','Overlay'],['soft-light','Soft Light'],['hard-light','Hard Light'],['vivid-light','Vivid Light'],['linear-light','Linear Light'],['pin-light','Pin Light'],['hard-mix','Hard Mix'],0,['difference','Difference'],['exclusion','Exclusion'],['subtract','Subtract'],['divide','Divide'],0,['hue','Hue'],['saturation','Saturation'],['color','Color'],['luminosity','Luminosity']];
const TAGS=[['','None',''],['red','Red','#d4504e'],['orange','Orange','#d98a3d'],['yellow','Yellow','#d3b944'],['green','Green','#5ba55f'],['blue','Blue','#4a7fd6'],['violet','Violet','#8b62c9'],['gray','Gray','#85858d']];
const tagCol=(t)=>(TAGS.find(q=>q[0]===t)||[])[2]||'';
const blendVal=(L)=>isG(L)?(L.blend||'pass-through'):(!L.blend||L.blend==='source-over'?'normal':L.blend);
function blendName(L){const v=blendVal(L);return v==='pass-through'?'Pass Through':(BLN.find(b=>b&&b[0]===v)||[0,v])[1]}
function blendOptions(L){const v=L?blendVal(L):'normal';return (L&&isG(L)?`<option value="pass-through"${v==='pass-through'?' selected':''}>Pass Through</option><hr>`:'')+BLN.map(b=>b?`<option value="${b[0]}"${b[0]===v?' selected':''}>${b[1]}</option>`:'<hr>').join('')}
function setBlend(L,v){if(!L||L.locked)return;if(isG(L))L.blend=v==='pass-through'?undefined:v;else L.blend=v==='normal'?'source-over':v}
// what kind of thing a layer is, for its icon and for a double click
function kind(L){if(isG(L))return 'group';if(L.adj)return 'adj';if(L.fillSpec)return 'fill';if(L.textSpec)return 'text';if(L.s3d)return '3d';if(L.sym)return 'symbol';if(L.smart)return 'smart';if(L.vector)return 'shape';if(L.frame)return 'frame';if(L.plug)return 'plugin';return 'pixels'}
const BADGE={fill:'paint-bucket','3d':'box',symbol:'component',smart:'file-image',shape:'shapes',frame:'frame',plugin:'puzzle'};

/* ---------- small pictures ---------- */
const cache=new WeakMap();
function small(c,key,draw,W,H){
  const M=80,k0=Math.min(M/W,M/H),w=Math.max(1,Math.round(W*k0)),h=Math.max(1,Math.round(H*k0)),K=key+'|'+w+'x'+h,e=cache.get(c);if(e&&e.key===K)return e.t;
  const t=e&&e.t.width===w&&e.t.height===h?e.t:C().mkCanvas(w,h),g=t.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';
  const paint=(k,ox,oy)=>{g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,w,h);g.setTransform(k,0,0,k,-ox*k,-oy*k);draw(g)};paint(k0,0,0);
  if(c._thumbFit!==false){ // something tiny on a big page: come closer so it can be recognised
    const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>12){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
    if(x1>=0&&(x1-x0+1)<w*0.22&&(y1-y0+1)<h*0.22){const bw=(x1-x0+3)/k0,bh=(y1-y0+3)/k0,k=Math.min(w/bw,h/bh);paint(k,(x0-1)/k0-(w/k-bw)/2,(y0-1)/k0-(h/k-bh)/2)}}
  cache.set(c,{key:K,t});return t;
}
function layerThumb(L){const W=S().docW,H=S().docH;return small(L.canvas,[C().verOf(L.canvas),L.x||0,L.y||0,L.rot||0].join(),(g)=>{if(L.rot){g.translate(W/2,H/2);g.rotate(L.rot*Math.PI/180);g.translate(-W/2,-H/2)}C().drawBig(g,L.canvas,L.x||0,L.y||0)},W,H)}
function maskThumb(L){const m=L.mask;m._thumbFit=false;return small(m,'m'+C().verOf(m),(g)=>{g.fillStyle='#000';g.fillRect(0,0,m.width,m.height);C().drawBig(g,m,0,0)},m.width,m.height)}

/* ---------- rows ---------- */
let filter='';
function subText(L){
  const p=[];if(!isG(L)||L.blend){const b=blendVal(L);if(b!=='normal'&&b!=='pass-through')p.push(blendName(L))}
  if(L.opacity!=null&&L.opacity<0.995)p.push(Math.round(L.opacity*100)+'%');if(L.fill!=null&&L.fill<0.995&&!isG(L))p.push('fill '+Math.round(L.fill*100)+'%');
  if(isG(L)){const n=(L.children||[]).length;p.unshift(n+(n===1?' item':' items'))}
  if((L.mods||[]).filter(m=>m&&m.on!==false).length)if(isG(L))p.push(L.mods.length+(L.mods.length===1?' modifier':' modifiers'));
  if(L.bif&&window.SupBlendIf&&window.SupBlendIf.on(L))p.push('blend if');
  let fx='';if(!isG(L)&&!L.adj){let n=[];try{n=window.SupStyle.enabledList(L.fx)}catch(e){}if(n.length)fx=`<b class="lyFx" title="Effects — double-click to edit">fx</b><span>${esc(n.map(k=>FXN[k]||k).join(', '))}</span>`}
  return p.length||fx?`<div class="lySub">${p.length?`<span>${esc(p.join(' · '))}</span>`:''}${fx}</div>`:'';
}
function row(L,depth){
  const A=L.id===S().activeId,g=isG(L),k=kind(L),onMask=(S().paintingTarget==='mask'&&!!L.mask)||(S().paintingTarget==='fmask'&&!!L.fmask),d=document.createElement('div');
  d.className='layerItem'+(A?' active':'')+(L.clip?' clipped':'')+(L.visible===false?' hid':'')+(g?' folder':'');d.dataset.id=L.id;
  if(S().selLayers&&S().selLayers.size>1&&S().selLayers.has(L.id))d.classList.add('multi');
  const col=tagCol(L.tag),nm=esc(L.name),vis=L.visible!==false;
  d.innerHTML=`<button class="iconBtn visBtn${vis?'':' off'}${col?' tagged':''}"${col?` style="--tag:${col}"`:''} title="${vis?'Hide':'Show'} · Alt+click shows only this" aria-label="${vis?'Hide':'Show'} ${nm}">${ico(vis?'eye':'eye-off')}</button>`+
    (depth||L.clip?`<i class="lyInd" style="width:${depth*13+(L.clip?15:0)}px">${L.clip?ico('corner-left-down'):''}</i>`:'')+
    (g?`<button class="lyFold" title="${L.collapsed?'Open':'Close'} the folder" aria-label="${L.collapsed?'Open':'Close'} ${nm}">${ico(L.collapsed?'chevron-right':'chevron-down')}</button>`:'')+
    `<span class="lyTh${A&&!onMask?' on':''} ${k}"></span>`+
    (L.mask?`<button class="lyLink${L.maskLink===false?' off':''}" title="${L.maskLink===false?'The mask stays put when the layer moves — click to link':'The mask moves with its layer — click to unlink'}" aria-label="Link mask">${ico('link')}</button><span class="lyMk${A&&onMask?' on':''}${L.maskOff?' dis':''}" title="Mask — click to paint on it · Shift+click switches it ${L.maskOff?'on':'off'} · Alt+click shows it"></span>`:'')+
    `<div class="nm"><div class="lyName" title="Double-click to rename"><span>${nm}</span></div>${subText(L)}</div>`+
    `<button class="lyLock${L.locked?' on':''}" title="${L.locked?'Locked — click to unlock':'Lock'}" aria-label="${L.locked?'Unlock':'Lock'} ${nm}">${ico(L.locked?'lock':'lock-open')}</button>`;
  const th=d.querySelector('.lyTh');
  if(k==='group')th.innerHTML=ico(L.collapsed?'folder':'folder-open');else if(k==='adj')th.innerHTML=ico(window.SupAdjust.iconOf(L));else if(k==='text')th.innerHTML=ico('type');
  else{try{th.appendChild(layerThumb(L))}catch(e){}if(BADGE[k])th.insertAdjacentHTML('beforeend','<i class="lyBd">'+ico(BADGE[k])+'</i>')}
  th.title={group:'Folder',adj:'Adjustment — double-click for its settings',fill:'Fill — double-click for its settings',text:'Text — double-click to edit',smart:'Smart object — double-click to edit its contents',symbol:'Symbol',shape:'Shape',frame:'Frame',plugin:'Made by a plugin — double-click to change it','3d':'3D — double-click to open in 3D Studio'}[k]||'Double-click for effects · Ctrl+click selects its pixels';
  if(L.mask)try{d.querySelector('.lyMk').appendChild(maskThumb(L))}catch(e){}
  return d;
}
function build(list){
  const q=filter.trim().toLowerCase(),out=[];
  const walk=(arr,depth)=>{for(let i=arr.length-1;i>=0;i--){const L=arr[i];if(q){if(String(L.name).toLowerCase().includes(q))out.push(row(L,0));if(isG(L))walk(L.children||[],0)}else{out.push(row(L,depth));if(window.SupFilters&&window.SupFilters.has(L))out.push(...window.SupFilters.rows(L,depth));if(isG(L)&&!L.collapsed)walk(L.children||[],depth+1)}}};
  walk(S().layers,0);list.replaceChildren(...out);if(!out.length&&q)list.innerHTML='<div class="lyNone">No layer is called that</div>';
}
function sync(){ // the controls above the list follow the active layer
  const A=act();if(!A)return;const set=(id,v,o)=>{const e=$(id);if(e&&document.activeElement!==e)e.value=v;const t=$(o);if(t)t.textContent=v+'%'},pc=(v)=>Math.round((v==null?1:v)*100);
  set('#layerOpRange',pc(A.opacity),'#layerOpVal');set('#layerFillRange',pc(A.fill),'#layerFillVal');const f=$('#layerFillRange');if(f)f.disabled=isG(A)||!!A.adj;
  const b=$('#blendSel');if(b&&document.activeElement!==b)b.innerHTML=blendOptions(A);
  if(!isG(A)&&!A.adj){try{const x=window.SupStyle.normFx(A.fx),v=(o)=>o.on?Math.round(o.size):0;for(const [id,o] of [['#fxShadowRange',x.shadow],['#fxGlowRange',x.outerGlow],['#fxStrokeRange',x.stroke]]){const e=$(id);if(e&&document.activeElement!==e)e.value=v(o)}}catch(e){}}
  const card=$('#layFxCard');if(card)card.style.display=isG(A)||A.adj?'none':'';
  const n=C().leafCount(),s=$('#lySearch');if(s)s.parentElement.style.display=n>14||filter?'':'none';
}
window.refreshLayersUI=function(){
  const list=$('#layersListEl');if(!list||!S().layers)return;if(drag&&drag.on)return;
  const A=act();if(A&&A.adj&&A.mask)S().paintingTarget='mask';else if(S().paintingTarget==='mask'&&A&&!A.mask)S().paintingTarget='layer';else if(S().paintingTarget==='fmask'&&!(A&&A.fmask))S().paintingTarget='layer';
  if(list.querySelector('.nm input')&&list.contains(document.activeElement))return; // a name is being typed
  build(list);sync();try{window.SupAdjust.sync()}catch(e){}try{UI().buildToolbar()}catch(e){}
};
/* The small pictures keep themselves up to date: whatever changed a layer, its row shows it a moment later. Only pictures whose layer really
   changed are drawn again, and never in the middle of a stroke. */
let seenN=-1;
function freshThumbs(){
  const core=C(),list=$('#layersListEl');if(!core||!S()||!S().layers||core.drawN===seenN||document.hidden||!list||!list.offsetParent||drag&&drag.on)return;
  if(window.SupTools&&window.SupTools._drawing&&window.SupTools._drawing())return;seenN=core.drawN;
  const by=new Map();core.eachItem(null,L=>by.set(String(L.id),L));
  const put=(box,t)=>{const o=box&&box.querySelector('canvas');if(o&&o!==t)o.replaceWith(t)};
  for(const r of list.querySelectorAll('.layerItem[data-id]')){const L=by.get(r.dataset.id);if(!L)continue;try{const b=r.querySelector('.lyTh');if(L.canvas&&b&&b.querySelector('canvas'))put(b,layerThumb(L));if(L.mask)put(r.querySelector('.lyMk'),maskThumb(L))}catch(e){}}
}
setInterval(freshThumbs,120);
const redraw=()=>{C().render();window.refreshLayersUI();try{UI().refreshInspector()}catch(e){}};

/* ---------- renaming ---------- */
function rename(id){
  const L=C().findItem(id),r=document.querySelector(`#layersListEl .layerItem[data-id="${CSS.escape(String(id))}"]`);if(!L||!r)return;const n=r.querySelector('.lyName'),i=document.createElement('input');
  i.value=L.name;i.maxLength=120;i.setAttribute('aria-label','Layer name');n.replaceChildren(i);i.focus();i.select();let done=false;
  const end=(ok,step)=>{if(done)return;done=true;const v=i.value.trim();if(ok&&v&&v!==L.name){L.name=v;C().pushHistory('Rename layer')}i.remove();window.refreshLayersUI();
    if(step){const rows=[...document.querySelectorAll('#layersListEl .layerItem')],at=rows.findIndex(q=>q.dataset.id===id)+step;if(rows[at]){S().activeId=rows[at].dataset.id;redraw();rename(rows[at].dataset.id)}}};
  i.onblur=()=>end(true);i.onkeydown=(e)=>{e.stopPropagation();if(e.key==='Enter')end(true);else if(e.key==='Escape')end(false);else if(e.key==='Tab'){e.preventDefault();end(true,e.shiftKey?-1:1)}};i.onclick=i.ondblclick=i.onpointerdown=(e)=>e.stopPropagation();
}
/* ---------- clicks ---------- */
let solo=null;
function eye(L,alt){
  if(alt){ // only this layer (and what it sits in); once more brings the others back
    const all=[];C().eachItem(null,q=>all.push(q));if(solo&&solo.id===L.id){for(const [q,v] of solo.was)if(all.includes(q))q.visible=v;solo=null;C().pushHistory('Show layers');redraw();return}
    solo={id:L.id,was:all.map(q=>[q,q.visible!==false])};const holds=(G)=>G===L||(isG(G)&&(G.children||[]).some(holds)),inside=new Set();if(isG(L))C().eachItem(L.children,q=>inside.add(q));
    for(const q of all)if(!inside.has(q))q.visible=holds(q);C().pushHistory('Show only this layer');redraw();return}
  solo=null;L.visible=L.visible===false;C().pushMerged('Layer visibility');redraw();
}
function pick(L,mask){const t=mask||(L.adj&&L.mask)?'mask':'layer';if(S().activeId===L.id&&S().paintingTarget===t&&!(L.maskView&&!mask))return;S().activeId=L.id;S().paintingTarget=t;if(!mask&&L.maskView)L.maskView=undefined;redraw()}
function openIt(L){
  const k=kind(L);S().activeId=L.id;if(k!=='adj')S().paintingTarget='layer';window.refreshLayersUI();
  if(k==='adj'||k==='fill')return window.SupAdjust.open(L);if(k==='text')return UI().editTextLayer();if(k==='group'){L.collapsed=!L.collapsed;return window.refreshLayersUI()}
  if(k==='3d')return window.Sup3D.open(null,L);if(k==='smart'&&L.smart.src)return UI().modalSmartEdit();if(k==='plugin'&&window.SupPlug)return window.SupPlug.editLayer(L);return UI().modalLayerStyle();
}
const itemOf=(e)=>{const r=e.target.closest&&e.target.closest('.layerItem[data-id]');return r?C().findItem(r.dataset.id):null};
function onClick(e){
  if(window.SupFilters&&window.SupFilters.click(e))return;
  const L=itemOf(e);if(!L||e.target.closest('input'))return;const T=(s)=>e.target.closest(s),ctrl=e.ctrlKey||e.metaKey;
  if(e.detail===2&&!ctrl&&!e.shiftKey&&!e.altKey&&!T('button'))return onDbl(e); // counted by the browser, so it works even when the first click redrew the row
  if(T('.visBtn'))return eye(L,e.altKey);
  if(T('.lyFold')){L.collapsed=!L.collapsed;window.refreshLayersUI();return}
  if(T('.lyLock')){L.locked=!L.locked;C().pushHistory(L.locked?'Lock layer':'Unlock layer');redraw();return}
  if(T('.lyLink')){L.maskLink=L.maskLink===false?undefined:false;C().pushHistory(L.maskLink===false?'Unlink mask':'Link mask');redraw();return}
  const mask=!!T('.lyMk'),th=!!T('.lyTh');
  if(ctrl&&(mask||(th&&!L.adj))){UI().selFromLayer(L,e.shiftKey&&e.altKey?'intersect':e.shiftKey?'add':e.altKey?'subtract':'replace',mask);redraw();return}
  if(mask&&e.shiftKey){L.maskOff=L.maskOff?undefined:true;C().pushHistory(L.maskOff?'Disable mask':'Enable mask');redraw();return}
  if(mask&&e.altKey){const v=!L.maskView;C().eachItem(null,q=>{if(q.maskView)q.maskView=undefined});S().activeId=L.id;S().paintingTarget='mask';L.maskView=v||undefined;redraw();if(v)toast('Showing the mask — Alt+click it again to go back');return}
  pick(L,mask);
}
function onDbl(e){
  const L=itemOf(e);if(!L||e.target.closest('input,.visBtn,.lyLock,.lyLink,.lyFold'))return;e.preventDefault();e.stopPropagation();
  if(e.target.closest('.lyName'))return rename(L.id);if(e.target.closest('.lyMk')){S().activeId=L.id;S().paintingTarget='mask';window.refreshLayersUI();return UI().modalMaskProps()}
  if(e.target.closest('.lyFx')){S().activeId=L.id;return UI().modalLayerStyle()}openIt(L);
}

/* ---------- dragging rows ---------- */
let drag=null;
// takes the items out and puts them above/below a row or into a folder; copies them instead with Alt
function moveItems(items,target,where,copy){
  const order=[];C().eachItem(null,L=>{if(items.includes(L)&&!order.some(G=>isG(G)&&holdsId(G,L.id)))order.push(L)});if(!order.length)return false;
  if(!copy&&order.some(L=>L===target||(isG(L)&&holdsId(L,target.id))))return false;
  const p=where==='into'?{arr:target.children,at:target.children.length}:(()=>{const q=C().parentOf(target.id);return {arr:q.arr,at:q.idx+(where==='above'?1:0)}})(),sig=()=>{const a=[];C().eachItem(null,L=>a.push(L.id+(isG(L)?'('+(L.children||[]).length+')':'')));return a.join()},s0=sig();
  const mv=copy?order.map(L=>C().cloneItem(L,true)):order;if(!copy)for(const L of order){const q=C().parentOf(L.id);if(q.arr===p.arr&&q.idx<p.at)p.at--;q.arr.splice(q.idx,1)}
  p.arr.splice(p.at,0,...mv);const above=p.arr[p.at+mv.length];
  if(p.at===0)mv[0].clip=false;else if(above&&above.clip)mv.forEach(L=>{L.clip=true}); // dropped inside a clipping group: joins it
  if(!copy&&sig()===s0)return false;
  if(where==='into')target.collapsed=false;S().activeId=mv[mv.length-1].id;const s=S().selLayers;if(s&&s.clear){s.clear();mv.forEach(L=>s.add(L.id))}
  C().pushHistory(copy?'Duplicate layer':'Move layer');return true;
}
function holdsId(G,id){return (G.children||[]).some(q=>q.id===id||(isG(q)&&holdsId(q,id)))}
function spot(y){ // where a drop at this height would land
  const rows=[...document.querySelectorAll('#layersListEl .layerItem')];if(!rows.length)return null;
  for(const r of rows){const b=r.getBoundingClientRect();if(y>b.bottom)continue;const L=C().findItem(r.dataset.id);if(!L)return null;const f=(y-b.top)/b.height;
    if(isG(L)){if(f<0.28)return {r,L,where:'above'};if(f>0.75&&(L.collapsed||!(L.children||[]).length))return {r,L,where:'below'};return {r,L,where:'into'}}
    return {r,L,where:f<0.5?'above':'below'}}
  const r=rows[rows.length-1];return {r,L:S().layers[0],where:'below'};
}
function wire(){
  const list=$('#layersListEl');if(!list||list._ly)return;list._ly=1;list.addEventListener('click',onClick);list.addEventListener('dblclick',(e)=>{if(e.isTrusted)e.stopPropagation();else onDbl(e)});
  let eat=false;window.addEventListener('click',(e)=>{if(eat){eat=false;e.stopPropagation();e.preventDefault()}},true);
  list.addEventListener('pointerdown',(e)=>{
    if(e.button)return;if(window.SupFilters&&window.SupFilters.down(e))return;const L=itemOf(e);if(!L)return;eat=false;
    if(e.target.closest('.visBtn')){ // drag along the eyes
      const v=L.visible===false,done=new Set();let on=false;const mv=(ev)=>{const q=document.elementFromPoint(ev.clientX,ev.clientY),b=q&&q.closest&&q.closest('#layersListEl .layerItem'),M=b&&C().findItem(b.dataset.id);if(!M||(!on&&M===L))return;on=true;for(const Z of [L,M])if(!done.has(Z)){done.add(Z);Z.visible=v;const rw=document.querySelector(`#layersListEl .layerItem[data-id="${CSS.escape(String(Z.id))}"]`);if(rw){rw.classList.toggle('hid',!v);const bt=rw.querySelector('.visBtn');bt.classList.toggle('off',!v);bt.innerHTML=ico(v?'eye':'eye-off')}}C().render()};
      const up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',up);if(on){eat=true;setTimeout(()=>{eat=false},50);C().pushHistory('Layer visibility');redraw()}};addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',up);return}
    if(e.target.closest('button,input')||filter)return;
    const x0=e.clientX,y0=e.clientY,touch=e.pointerType==='touch';let hold=touch?setTimeout(()=>begin(),380):0,line=null,ghost=null,cur=null,copy=false,scr=0,last=e;
    const me=drag={on:false};
    const begin=()=>{hold=0;let it=[L];try{const s=window.SupMulti.selectedItems();if(s.length>1&&s.includes(L))it=s}catch(err){}me.items=it;me.on=true;document.body.classList.add('lyDragging');
      line=document.createElement('div');line.className='lyLine';ghost=document.createElement('div');ghost.className='lyGhost';ghost.textContent=it.length>1?it.length+' layers':L.name;document.body.append(line,ghost);for(const q of it){const r=list.querySelector(`[data-id="${CSS.escape(String(q.id))}"]`);if(r)r.classList.add('lyGone')}
      const pane=$('#layersPaneEl');scr=setInterval(()=>{const b=pane.getBoundingClientRect();if(last.clientY<b.top+24)pane.scrollTop-=9;else if(last.clientY>b.bottom-24)pane.scrollTop+=9;else return;show(last)},30);show(last)};
    const show=(ev)=>{ghost.style.left=ev.clientX+12+'px';ghost.style.top=ev.clientY+8+'px';copy=ev.altKey;ghost.classList.toggle('copy',copy);list.querySelectorAll('.dropInto').forEach(r=>r.classList.remove('dropInto'));
      const b=list.getBoundingClientRect(),over=document.elementFromPoint(ev.clientX,ev.clientY),bin=over&&over.closest&&over.closest('#delLayerBtn'),plus=over&&over.closest&&over.closest('#addLayerBtn');document.querySelectorAll('.lyHot').forEach(q=>q.classList.remove('lyHot'));
      cur=bin?{bin}:plus?{plus}:ev.clientX<b.left-60||ev.clientX>b.right+60?null:spot(ev.clientY);if(bin||plus)(bin||plus).classList.add('lyHot');
      if(cur&&cur.r&&!copy&&me.items.some(q=>q===cur.L||(isG(q)&&holdsId(q,cur.L.id))))cur=null;
      if(!cur||!cur.r||cur.where==='into'){line.style.display='none';if(cur&&cur.r)cur.r.classList.add('dropInto');return}
      const r=cur.r.getBoundingClientRect(),ind=cur.r.querySelector('.lyInd'),x=r.left+28+(ind?ind.offsetWidth:0);Object.assign(line.style,{display:'',left:x+'px',width:Math.max(20,r.right-x)+'px',top:(cur.where==='above'?r.top:r.bottom)-1+'px'})};
    const mv=(ev)=>{last=ev;if(!me.on){if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<6)return;if(touch){end();return}begin()}else show(ev)};
    const end=(ok)=>{clearTimeout(hold);clearInterval(scr);removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',off);removeEventListener('keydown',key,true);document.body.classList.remove('lyDragging');document.querySelectorAll('.lyHot').forEach(q=>q.classList.remove('lyHot'));if(line)line.remove();if(ghost)ghost.remove();
      const was=me.on;drag=null;if(!was)return;eat=true;setTimeout(()=>{eat=false},50);
      if(ok&&cur){if(cur.bin){S().activeId=L.id;if(me.items.length>1)window.SupMulti.del();else UI().deleteLayerWarn()}else if(cur.plus)moveItems(me.items,me.items[me.items.length-1],'above',true);else moveItems(me.items,cur.L,cur.where,copy)}
      redraw()};
    const up=(ev)=>{if(me.on)show(ev);end(true)},off=()=>end(false),key=(ev)=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();end(false)}else if(ev.key==='Alt'){ev.preventDefault();if(me.on)show(Object.assign({},{clientX:last.clientX,clientY:last.clientY,altKey:true}))}};
    addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',off);addEventListener('keydown',key,true);
  });
  // a finger scrolls the list until a long press picks a row up
  list.addEventListener('touchmove',(e)=>{if(drag&&drag.on)e.preventDefault()},{passive:false});
}
/* ---------- the buttons under the list ---------- */
function adjMenu(b){
  const A=window.SupAdjust,P=window.SupProUI;if(!P)return;
  P.popup([{label:'Solid Color…',icon:'paint-bucket',fn:()=>A.addFill('solid')},{label:'Gradient…',icon:'blend',fn:()=>A.addFill('grad')},{label:'Pattern…',icon:'grid-2x2',fn:()=>A.addFill('pat')},{sep:1},...A.ORDER.map(k=>k==='-'?{sep:1}:{label:A.KINDS[k].name+(k==='invert'?'':'…'),icon:A.KINDS[k].icon,fn:()=>A.add(k)})],0,0,{anchor:b});
}
function boot(){
  if(!UI()||!C()||!$('#layersListEl')){setTimeout(boot,60);return}
  wire();const on=(id,f)=>{const b=$(id);if(b)b.onclick=(e)=>f(b,e)};
  on('#lyFxBtn',()=>{const L=act();if(!L)return;if(isG(L)||L.adj){toast('Effects go on picture, text and shape layers');return}UI().modalLayerStyle()});on('#lyAdjBtn',(b)=>adjMenu(b));
  const s=$('#lySearch');if(s){s.oninput=()=>{filter=s.value;window.refreshLayersUI()};s.onkeydown=(e)=>{e.stopPropagation();if(e.key==='Escape'){s.value=filter='';window.refreshLayersUI();s.blur()}}}
  window.refreshLayersUI();
}
const css=document.createElement('style');
css.textContent=`#layersListEl{gap:0!important}
.layerItem{display:flex;align-items:center;gap:6px;padding:3px 4px 3px 2px;border-radius:0;min-height:calc(var(--lyT,40px)*.86 + 6px);-webkit-user-select:none;user-select:none;-webkit-user-select:none;position:relative;cursor:default}
.layerItem canvas{width:auto!important;height:auto!important;max-width:100%;max-height:100%;border-radius:0!important;display:block}
.layerItem .lyTh,.layerItem .lyMk{position:relative;flex:none;width:var(--lyT,40px);height:calc(var(--lyT,40px)*.86);display:flex;align-items:center;justify-content:center}
.layerItem .lyTh canvas,.layerItem .lyMk canvas{outline:1px solid #0009;box-shadow:none}
.layerItem .lyTh.on canvas,.layerItem .lyMk.on canvas{outline:2px solid #fff;outline-offset:1px}
.layerItem .lyTh.group,.layerItem .lyTh.adj,.layerItem .lyTh.text{color:var(--txt)}.layerItem .lyTh.group svg{width:20px;height:20px}.layerItem .lyTh.group{width:26px}
.layerItem .lyTh.adj,.layerItem .lyTh.text{background:var(--well,#17171b);border:1px solid var(--line2,#3a3a42)}.layerItem .lyTh.adj svg,.layerItem .lyTh.text svg{width:18px;height:18px}
.layerItem .lyTh.adj.on,.layerItem .lyTh.text.on{border-color:#fff}
.lyBd{position:absolute;right:-2px;bottom:-2px;width:14px;height:14px;background:var(--panel,#222);border:1px solid var(--line2,#444);display:flex;align-items:center;justify-content:center;color:var(--txt)}.lyBd svg{width:9px;height:9px}
.layerItem .lyMk.dis::after{content:"";position:absolute;inset:0;background:linear-gradient(45deg,transparent 47%,#ff4a4a 47%,#ff4a4a 53%,transparent 53%),linear-gradient(-45deg,transparent 47%,#ff4a4a 47%,#ff4a4a 53%,transparent 53%)}
.layerItem .visBtn,.layerItem .lyFold,.lyLink,.lyLock{flex:none;background:transparent;border:0;color:var(--txt);padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer;min-width:0;border-radius:0}
.layerItem .visBtn{width:24px;height:28px}.layerItem .visBtn svg{width:15px;height:15px;margin:0}.layerItem .visBtn.off{opacity:.35}.layerItem .lyFold{width:16px;height:26px;margin-right:-4px;color:var(--dim)}.layerItem .lyFold svg{width:14px;height:14px}
.lyLink{width:12px;height:24px;margin:0 -4px;color:var(--dim)}.lyLink svg{width:11px;height:11px;transform:rotate(-45deg)}.lyLink.off svg{opacity:.15}.lyLink.off:hover svg{opacity:.6}
.lyLock{width:22px;height:26px;color:var(--txt);opacity:0}.lyLock svg{width:13px;height:13px}.lyLock.on{opacity:.9}.layerItem:hover .lyLock:not(.on),.lyLock:focus-visible{opacity:.4}.layerItem .lyLock:hover{opacity:1!important}
.lyInd{flex:none;display:flex;justify-content:flex-end;color:var(--dim)}.lyInd svg{width:12px;height:12px}
.layerItem .nm{flex:1;min-width:0;white-space:normal}.lyName{display:flex;overflow:hidden;white-space:nowrap}.lyName span{overflow:hidden;text-overflow:ellipsis}.layerItem.folder .lyName{font-weight:600}.layerItem.hid .nm,.layerItem.hid .lyTh,.layerItem.hid .lyMk{opacity:.45}
.lySub{display:flex;gap:5px;color:var(--dim);font-size:10.5px;margin-top:1px;overflow:hidden;white-space:nowrap}.lySub span{overflow:hidden;text-overflow:ellipsis}.lyFx{color:var(--hi,#6fa8ff);font-style:italic;font-weight:700;cursor:pointer;flex:none}
.layerItem.clipped{border-left:1px solid transparent!important}.layerItem.dropInto{box-shadow:inset 0 0 0 2px var(--acc,#3d7bff)!important}.layerItem.lyGone{opacity:.4}
.lyLine{position:fixed;height:2px;background:var(--acc,#3d7bff);z-index:3000;pointer-events:none}.lyLine::before{content:"";position:absolute;left:-4px;top:-3px;width:8px;height:8px;border-radius:50%;background:inherit}
.lyGhost{position:fixed;z-index:3001;pointer-events:none;background:var(--panel2,#2a2a30);color:var(--txt);border:1px solid var(--line2);padding:4px 9px;font-size:12px;max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.lyGhost.copy::before{content:"+ ";color:#6fd08c;font-weight:700}
body.lyDragging,body.lyDragging *{cursor:grabbing!important}.lyNone{padding:14px;color:var(--dim);text-align:center}
#layBar{display:flex;gap:2px;position:sticky;bottom:-1px;background:var(--panel);border-top:1px solid var(--line);padding:4px 2px;z-index:3;justify-content:space-between}#layBar .iconBtn{flex:1;min-width:0;padding:6px 0;justify-content:center;background:transparent;border-color:transparent}#layBar .iconBtn svg{width:16px;height:16px;margin:0}#layBar .iconBtn:hover,#layBar .lyHot{background:var(--hover,#ffffff1a)}
#layFxCard>summary{cursor:pointer;padding:2px 0;font-weight:600}.lyFind{margin:4px 0}.lyFind input{width:100%}`;
document.head.appendChild(css);
window.SupLayers={rename,blendOptions,blendName,setBlend,BLN,FXN,TAGS,moveItems,kind,openIt,adjMenu,layerThumb,maskThumb,get filter(){return filter}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
})();
