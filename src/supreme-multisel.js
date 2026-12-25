/* Multi-select for layers and folders, the Windows Explorer way.
     - Ctrl/⌘-click toggles a layer, Shift-click selects a range, a plain click selects one.
     - Drag a selection box from empty space in the Layers panel (Ctrl-drag adds to what's selected).
     - Right-click: one menu that acts on everything selected — hide/show, lock, duplicate, delete,
       group into a folder, merge, rename with numbers, opacity, blend mode, align & distribute, export PNGs.
     - Delete/Backspace in the Layers panel deletes the selected layers; Esc clears; Ctrl+A selects all layers.
     - Move tool: dragging moves every selected layer together.
   State: Sup.selLayers (a Set of ids; the active layer is always in it). */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const $=(s)=>document.querySelector(s);
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let anchor=null,lastAct=null;

function sel(){let s=S().selLayers;if(!(s instanceof Set))s=S().selLayers=new Set();
  // drop ids that no longer exist; the active layer always counts as selected
  for(const id of [...s])if(!C().findItem(id))s.delete(id);
  // the active layer changed somewhere else (new layer, Move-tool pick, undo…): start over from it
  if(S().activeId!==lastAct){if(!s.has(S().activeId))s.clear();lastAct=S().activeId}
  if(S().activeId&&C().findItem(S().activeId))s.add(S().activeId);return s}
function rowsInOrder(){return [...document.querySelectorAll('#layersListEl .layerItem[data-id]')]}
function paint(){const s=sel(),multi=s.size>1;for(const r of rowsInOrder()){r.classList.toggle('multi',multi&&s.has(r.dataset.id))}
  const cnt=$('#msCount');if(cnt){cnt.textContent=multi?s.size+' selected':'';cnt.style.display=multi?'':'none'}}
function refresh(){try{window.refreshLayersUI()}catch(e){}paint()}
function selectedItems(){const s=sel(),out=[];C().eachItem?C().eachItem(null,(L)=>{if(s.has(L.id))out.push(L)}):walk(S().layers,(L)=>{if(s.has(L.id))out.push(L)});
  // a folder that's selected covers its children: don't act on both
  return out.filter(L=>!out.some(G=>G!==L&&C().isGroup(G)&&contains(G,L.id)))}
function walk(arr,fn){for(const L of arr||[]){fn(L);if(L.children)walk(L.children,fn)}}
function contains(G,id){let f=false;walk(G.children,(L)=>{if(L.id===id)f=true});return f}
function clearSel(){const s=sel();s.clear();if(S().activeId)s.add(S().activeId);paint()}
function selectAll(){const s=sel();walk(S().layers,(L)=>s.add(L.id));paint();toast(s.size+' layers selected')}

/* ---------- clicking rows ---------- */
function onRowClick(e){const row=e.target.closest('.layerItem[data-id]');if(!row)return;if(e.target.closest('.visBtn,input,button'))return;
  if(e.target.closest('.lyMk')&&(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)||e.target.closest('.lyTh')&&(e.ctrlKey||e.metaKey))return; // the panel's own shortcuts
  const id=row.dataset.id,s=sel();
  if(e.ctrlKey||e.metaKey){e.preventDefault();e.stopImmediatePropagation();
    if(s.has(id)&&s.size>1){s.delete(id);if(S().activeId===id){const next=[...s][s.size-1];S().activeId=next}}else{s.add(id);S().activeId=id}
    anchor=id;refresh();try{UI().refreshInspector()}catch(err){}return}
  if(e.shiftKey){e.preventDefault();e.stopImmediatePropagation();const rows=rowsInOrder().map(r=>r.dataset.id),a=rows.indexOf(anchor||S().activeId),b=rows.indexOf(id);
    if(a<0||b<0){s.add(id)}else{s.clear();for(let i=Math.min(a,b);i<=Math.max(a,b);i++)s.add(rows[i])}
    S().activeId=id;refresh();try{UI().refreshInspector()}catch(err){}return}
  // plain click: just this one (the editor's own handler makes it active)
  s.clear();anchor=id;setTimeout(paint,0)}

/* ---------- selection box in the Layers panel ---------- */
function wireBox(){const list=$('#layersListEl');if(!list||list._ms)return;list._ms=1;
  list.addEventListener('click',onRowClick,true);
  const pane=$('#layersPaneEl');
  // the list grows to fill the panel so there's always empty space to start a box from
  list.classList.add('msList');
  pane.addEventListener('pointerdown',(e)=>{if(e.button!==0)return;const inList=e.target===list||(e.target.closest&&e.target.closest('#layersListEl')&&!e.target.closest('.layerItem'));
    const onRowEdge=false;if(!inList&&!onRowEdge)return;
    e.preventDefault();const r0=list.getBoundingClientRect(),x0=e.clientX,y0=e.clientY,add=e.ctrlKey||e.metaKey,s=sel(),before=new Set(s);
    let box=null,moved=false;
    const mv=(ev)=>{if(!moved&&Math.hypot(ev.clientX-x0,ev.clientY-y0)<4)return;moved=true;
      if(!box){box=document.createElement('div');box.className='msBox';document.body.appendChild(box)}
      const x=Math.min(x0,ev.clientX),y=Math.min(y0,ev.clientY),w=Math.abs(ev.clientX-x0),h=Math.abs(ev.clientY-y0);Object.assign(box.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
      // auto-scroll while dragging past the edges
      const lr=pane.getBoundingClientRect();if(ev.clientY>lr.bottom-16)pane.scrollTop+=12;else if(ev.clientY<lr.top+16)pane.scrollTop-=12;
      s.clear();if(add)before.forEach(i=>s.add(i));let last=null;
      for(const row of rowsInOrder()){const rr=row.getBoundingClientRect();if(rr.bottom>=y&&rr.top<=y+h&&rr.right>=x&&rr.left<=x+w){s.add(row.dataset.id);last=row.dataset.id}}
      if(last){S().activeId=s.has(S().activeId)&&add?S().activeId:last}
      if(!s.size&&S().activeId)s.add(S().activeId);paint()};
    const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);if(box)box.remove();
      if(!moved){if(!add)clearSel();return}refresh();try{UI().refreshInspector()}catch(err){}const n=sel().size;if(n>1)supHint(n+' layers selected — right-click for actions')};
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
  // right-click menu
  pane.addEventListener('contextmenu',(e)=>{if(window.SupFilters&&e.target.closest('.lyF')){e.preventDefault();window.SupFilters.menu(e);return}const row=e.target.closest('.layerItem[data-id]');if(!row&&!e.target.closest('#layersListEl'))return;e.preventDefault();
    if(row){const s=sel();if(!s.has(row.dataset.id)){s.clear();S().activeId=row.dataset.id;anchor=row.dataset.id;refresh();C().render();try{UI().refreshInspector()}catch(err){}}}
    if(row&&e.target.closest('.lyMk')){const L=C().findItem(row.dataset.id);if(L&&L.mask){S().activeId=L.id;refresh();maskMenu(L,e.clientX,e.clientY);return}}
    menu(e.clientX,e.clientY)});
  // keys while the Layers panel has the pointer/focus
  pane.tabIndex=pane.tabIndex>=0?pane.tabIndex:-1;
  window.addEventListener('keydown',(e)=>{const t=e.target,tag=((t&&t.tagName)||'').toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select'||(t&&t.isContentEditable))return;
    const over=pane.matches(':hover')||pane.contains(document.activeElement)||(document.querySelector('.floatPanel #layersPaneEl')&&pane.matches(':hover'));if(!over)return;
    const s=sel(),box=()=>{const X=window.SupXForm,l=window.SupLassoEdit;return !!(S().xformOpen&&X&&X.isActive()||l&&l.isActive&&l.isActive()||S().transform)}; // Esc belongs to an open box first; other commands finish it
    if(box()){if(e.key==='Escape')return;if(e.key==='Delete'||e.key==='Backspace'?s.size>1||pane.contains(document.activeElement):(e.ctrlKey||e.metaKey)&&!e.shiftKey&&/^[ag]$/i.test(e.key))try{C().boxDone()}catch(err){}}
    if((e.key==='Delete'||e.key==='Backspace')&&!e.ctrlKey&&!e.metaKey){if(s.size>1||pane.contains(document.activeElement)){e.preventDefault();e.stopImmediatePropagation();del()}}
    else if(e.key==='Escape'&&s.size>1){e.preventDefault();e.stopImmediatePropagation();clearSel()}
    else if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==='a'||e.key==='A')){e.preventDefault();e.stopImmediatePropagation();selectAll()}
    else if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&(e.key==='g'||e.key==='G')&&s.size>1){e.preventDefault();e.stopImmediatePropagation();group()}
  },true);
  pane.addEventListener('pointerdown',()=>{try{pane.focus({preventScroll:true})}catch(e){}});
  // a small "N selected" badge in the panel header
  const head=$('#sideHeadEl');if(head&&!$('#msCount')){const c=document.createElement('span');c.id='msCount';c.className='msCount';c.style.display='none';c.title='Right-click a selected layer for actions · Esc to clear';head.insertBefore(c,head.querySelector('.paneMenuBtn')||head.querySelector('#sideCollapseBtn'))}
}

/* ---------- actions on everything selected ---------- */
function commit(label){C().pushHistory(label);refresh();C().render();try{UI().refreshInspector()}catch(e){}}
function setAll(fn,label){const it=selectedItems();if(!it.length)return;it.forEach(fn);commit(label)}
function del(){const it=selectedItems();if(!it.length)return;
  let leaves=0;walk(S().layers,(L)=>{if(!C().isGroup(L))leaves++});let gone=0;for(const L of it){if(C().isGroup(L))walk(L.children,(x)=>{if(!C().isGroup(x))gone++});else gone++}
  if(gone>=leaves){toast('Can’t delete every layer — keep at least one');return}
  for(const L of it){const p=C().parentOf(L.id);if(p)p.arr.splice(p.idx,1)}
  const all=[];walk(S().layers,(L)=>all.push(L));const next=all.filter(L=>!C().isGroup(L)).pop()||all[all.length-1];S().activeId=next?next.id:null;sel().clear();
  commit('Delete '+it.length+' layer'+(it.length>1?'s':''));toast('Deleted '+it.length)}
function dup(){const it=selectedItems();const ns=new Set();for(const L of it){const p=C().parentOf(L.id);if(!p)continue;const N=C().cloneItem(L,true);N.name=L.name+' copy';p.arr.splice(p.arr.indexOf(L)+1,0,N);ns.add(N.id)}
  const s=sel();s.clear();ns.forEach(i=>s.add(i));S().activeId=[...ns].pop();commit('Duplicate '+it.length)}
function group(){const it=selectedItems();if(!it.length)return;
  // the folder goes where the topmost selected item was, in that item's container
  const all=[];walk(S().layers,(L)=>all.push(L));const ordered=all.filter(L=>it.includes(L));
  const top=ordered[ordered.length-1],tp=C().parentOf(top.id);const host=tp.arr;
  const G={id:C().uid(),name:'Group '+(1+all.filter(L=>C().isGroup(L)).length),type:'group',children:[],collapsed:false,opacity:1,visible:true,locked:false,rot:0};
  host.splice(tp.idx+1,0,G);
  for(const L of ordered){const p=C().parentOf(L.id);if(p&&p.arr[p.idx]===L&&L!==G){p.arr.splice(p.idx,1);G.children.push(L)}}
  const s=sel();s.clear();s.add(G.id);S().activeId=G.id;commit('Group '+ordered.length+' layers');toast('Grouped into “'+G.name+'”')}
function ungroup(){const it=selectedItems().filter(L=>C().isGroup(L));if(!it.length){toast('Select a folder to ungroup');return}
  for(const G of it){const p=C().parentOf(G.id);if(!p)continue;p.arr.splice(p.idx,1,...G.children)}const s=sel();s.clear();commit('Ungroup')}
/* Merges what is seen: folders once (not again for their children), clipped layers as they are clipped. */
function merge(){if(window.SupPlug&&window.SupPlug.busy()){window.SupPlug.sure(()=>C().getFlatCanvas()).then(merge);return}const it=selectedItems();if(it.length<2){toast('Select two or more layers to merge');return}
  const all=[];walk(S().layers,(L)=>all.push(L));const roots=all.filter(L=>it.includes(L)&&!it.some(G=>G!==L&&C().isGroup(G)&&contains(G,L.id)));
  if(roots.length<2&&!(roots[0]&&C().isGroup(roots[0]))){toast('Select two or more layers to merge');return}
  const lk=roots.find(L=>L.locked);if(lk){toast('“'+lk.name+'” is locked — unlock it to merge');return}
  // the layer a clipped one is cut by; when that isn't being merged too, the result stays clipped to it
  const baseOf=(L)=>{const p=C().parentOf(L.id);if(!p)return null;let i=p.idx;while(i>=0&&p.arr[i].clip)i--;return i>=0?p.arr[i]:null};
  const c=C().mkCanvas(S().docW,S().docH),x=c.getContext('2d'),loose=roots.map(L=>!!L.clip&&!roots.includes(baseOf(L)));
  C().drawList(x,roots.map((L,i)=>loose[i]?Object.assign({},L,{clip:false}):L));
  const top=roots[roots.length-1],low=roots[0],p=C().parentOf(top.id),plain=!C().isGroup(low)&&!low.adj;
  const M=C().freshLeaf(roots.length>1?low.name+' + '+top.name:low.name,c);M.clip=loose.every(Boolean)&&roots.every(L=>baseOf(L)===baseOf(roots[0]));if(plain&&low.blend)M.blend=low.blend;
  p.arr.splice(p.idx+1,0,M);for(const L of roots){const q=C().parentOf(L.id);if(q)q.arr.splice(q.idx,1)}
  const s=sel();s.clear();S().activeId=M.id;commit('Merge '+roots.length+' layers');toast('Merged '+roots.length+' layers')}
function renameAll(){const it=selectedItems();const box=UI().openModal(`<h2 data-size="S">Rename ${it.length} layers</h2><label class="wnF"><span>Name</span><input type="text" id="msName" value="${esc((it[0]&&it[0].name||'Layer').replace(/\s*\d+$/,''))}"></label>
  <div class="wnL">${window.SupWin.row('First number',`<input type="number" id="msStart" value="1" min="0">`)}<label class="pfR"><div><b>01, 02…</b><small>Numbers with a zero in front</small></div><span><input type="checkbox" class="wnSw" id="msPad"></span></label></div><p class="wnN" id="msPrev"></p>
  <div class="btnRow"><button class="btn" id="msX">Cancel</button><button class="btn primary" id="msOk">Rename</button></div>`);
  const q=(s)=>box.querySelector(s);const names=()=>{const b=q('#msName').value||'Layer',st=+q('#msStart').value||0,pad=q('#msPad').checked;const w=String(st+it.length-1).length;return it.map((_,i)=>b+' '+(pad?String(st+i).padStart(Math.max(2,w),'0'):st+i))};
  const pv=()=>{q('#msPrev').textContent=names().slice(0,4).join(', ')+(it.length>4?', …':'')};box.querySelectorAll('input').forEach(i=>i.oninput=pv);pv();
  q('#msX').onclick=()=>UI().closeModal();q('#msOk').onclick=()=>{const n=names();it.forEach((L,i)=>L.name=n[i].slice(0,80));UI().closeModal();commit('Rename '+it.length)}}
function opacityAll(){const it=selectedItems();const v0=Math.round(((it[0]&&it[0].opacity)==null?1:it[0].opacity)*100);const box=UI().openModal(`<h2 data-size="S" data-kind="Live">Opacity for ${it.length} layers</h2><div class="frow"><input type="range" id="msOp" min="0" max="100" value="${v0}" style="flex:1" aria-label="Opacity"><output id="msOpV" class="wnNum">${v0}%</output></div><div class="btnRow"><button class="btn" id="msX">Cancel</button><button class="btn primary" id="msOk">Apply</button></div>`);
  const was=it.map(L=>L.opacity);const r=box.querySelector('#msOp');r.oninput=()=>{box.querySelector('#msOpV').textContent=r.value+'%';it.forEach(L=>L.opacity=+r.value/100);C().render()};
  const no=()=>{it.forEach((L,i)=>L.opacity=was[i]);UI().closeModal();C().render()};UI().onDismiss(no);box.querySelector('#msX').onclick=()=>UI().closeModal();box.querySelector('#msOk').onclick=()=>{UI().onDismiss(null);UI().closeModal();commit('Opacity')}}
function boundsOf(L){try{if(C().isGroup(L)){const b=C().groupBounds(L);return b&&isFinite(b.x)?{x:b.x,y:b.y,w:b.w,h:b.h}:null}
  const c=L.canvas,W=c.width,H=c.height,sc=Math.min(1,400/Math.max(W,H)),w=Math.max(1,Math.round(W*sc)),h=Math.max(1,Math.round(H*sc));const t=C().mkCanvas(w,h),g=t.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0,w,h);const d=g.getImageData(0,0,w,h).data;
  let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}if(x1<0)return null;
  return {x:x0/sc+(L.x||0),y:y0/sc+(L.y||0),w:(x1-x0+1)/sc,h:(y1-y0+1)/sc}}catch(e){return null}}
function shift(L,dx,dy){C().shiftLayer(L,dx,dy)}
function align(mode){const it=selectedItems().map(L=>({L,b:boundsOf(L)})).filter(o=>o.b);if(!it.length)return;
  const useCanvas=it.length===1;const U=useCanvas?{x:0,y:0,w:S().docW,h:S().docH}:(()=>{const x0=Math.min(...it.map(o=>o.b.x)),y0=Math.min(...it.map(o=>o.b.y)),x1=Math.max(...it.map(o=>o.b.x+o.b.w)),y1=Math.max(...it.map(o=>o.b.y+o.b.h));return {x:x0,y:y0,w:x1-x0,h:y1-y0}})();
  for(const {L,b} of it){let dx=0,dy=0;
    if(mode==='left')dx=U.x-b.x;else if(mode==='hcenter')dx=U.x+U.w/2-(b.x+b.w/2);else if(mode==='right')dx=U.x+U.w-(b.x+b.w);
    else if(mode==='top')dy=U.y-b.y;else if(mode==='vcenter')dy=U.y+U.h/2-(b.y+b.h/2);else if(mode==='bottom')dy=U.y+U.h-(b.y+b.h);
    shift(L,Math.round(dx),Math.round(dy))}
  commit('Align '+mode)}
function distribute(axis){const it=selectedItems().map(L=>({L,b:boundsOf(L)})).filter(o=>o.b);if(it.length<3){toast('Distribute needs three or more layers');return}
  const k=axis==='h'?'x':'y',sz=axis==='h'?'w':'h';it.sort((a,b)=>(a.b[k]+a.b[sz]/2)-(b.b[k]+b.b[sz]/2));
  const first=it[0].b[k]+it[0].b[sz]/2,last=it[it.length-1].b[k]+it[it.length-1].b[sz]/2,step=(last-first)/(it.length-1);
  it.forEach((o,i)=>{const want=first+step*i,cur=o.b[k]+o.b[sz]/2,d=Math.round(want-cur);shift(o.L,axis==='h'?d:0,axis==='h'?0:d)});commit('Distribute')}
async function exportPNGs(){const it=selectedItems();if((it.length>1||(it[0]&&C().isGroup(it[0])))&&window.SupExport){window.SupExport.layers('selected');return}for(const L of it){const c=C().mkCanvas(S().docW,S().docH);C().drawLayerInto(c.getContext('2d'),L);
  const b=await new Promise(r=>c.toBlob(r,'image/png'));if(!b)continue;const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=(L.name||'layer').replace(/[^\w\- ]+/g,'_').slice(0,60)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);await new Promise(r=>setTimeout(r,180))}
  toast('Exported '+it.length+' PNG'+(it.length>1?'s':''))}
/* ---------- one layer: the menu Photoshop has on a layer and on its mask ---------- */
function maskItems(L){const U=UI().layerCmds,has=!!L.mask,sel=C().hasSel()&&C().selBounds&&!!C().selBounds();
  const make=(hide)=>{C().beginPreview();try{C().ensureMask();if(hide)C().invertMask()}finally{C().endPreview()}C().pushHistory('Add mask');C().render();refresh()};
  return has?[
    {label:L.maskOff?'Enable Mask':'Disable Mask',icon:L.maskOff?'eye':'eye-off',fn:()=>{L.maskOff=L.maskOff?undefined:true;C().pushHistory(L.maskOff?'Disable mask':'Enable mask');C().render();refresh()}},
    {label:'Apply Mask',icon:'check',disabled:!!(L.adj||C().isGroup(L)),fn:U.applyMask},{label:'Delete Mask',icon:'trash-2',fn:U.deleteMask},{sep:1},
    {label:'Mask to Selection',icon:'square-dashed',fn:()=>UI().selFromLayer(L,'replace',true)},{label:'Add Mask to Selection',icon:'plus',disabled:!sel,fn:()=>UI().selFromLayer(L,'add',true)},{label:'Subtract Mask from Selection',icon:'minus',disabled:!sel,fn:()=>UI().selFromLayer(L,'subtract',true)},{sep:1},
    {label:'Invert Mask',icon:'contrast',fn:()=>{C().invertMask();refresh()}},{label:'Mask Moves With Layer',checked:L.maskLink!==false,fn:()=>{L.maskLink=L.maskLink===false;C().pushHistory(L.maskLink?'Link mask':'Unlink mask');refresh()}},{label:'Select and Mask…',icon:'scan',fn:()=>window.SupMatte.open({mask:true})},{label:'Mask Properties…',icon:'sliders-horizontal',fn:U.maskProps}]
   :[{label:sel?'Show the Selected Area':'Show Everything',icon:'square',fn:()=>make(false)},{label:sel?'Hide the Selected Area':'Hide Everything',icon:'square-dashed',fn:()=>make(true)}]}
function one(L){const U=UI().layerCmds,Y=window.SupLayers,G=C().isGroup(L),kind=L.textSpec?'Edit Text':L.adj?'Adjustment Settings…':L.fillSpec?'Fill Settings…':L.smart?'Edit Contents…':L.s3d?'Open in 3D Studio…':null,pix=!G&&!L.adj;
  return [
    {label:'Blending Options…',icon:'sparkles',fn:()=>Y.blendOptions(L)},kind?{label:kind,icon:'pencil',fn:()=>Y.openIt(L)}:null,L.textSpec?{label:'Warp Text…',icon:'warp-text',fn:()=>window.SupTextWarp.open()}:null,{sep:1},
    {label:'Duplicate',icon:'copy',key:'Ctrl+J',fn:dup},{label:'Delete',icon:'trash-2',key:'Del',fn:del},{label:'Rename',icon:'pencil',key:'F2',fn:()=>UI().renameActive()},
    pix?{label:'Paste onto This Layer',icon:'clipboard-paste',key:'Ctrl+Shift+V',fn:()=>UI().pasteOnto()}:null,
    {label:L.visible===false?'Show':'Hide',icon:L.visible===false?'eye':'eye-off',fn:()=>setAll(q=>q.visible=L.visible===false?true:false,L.visible===false?'Show layer':'Hide layer')},{label:L.locked?'Unlock':'Lock',icon:L.locked?'lock-open':'lock',fn:()=>setAll(q=>q.locked=!L.locked,L.locked?'Unlock layer':'Lock layer')},{sep:1},
    {label:'Group into Folder',icon:'folder-plus',key:'Ctrl+G',fn:group},G?{label:'Ungroup',icon:'folder-open',fn:ungroup}:null,
    {label:'Mask',icon:'scan',sub:maskItems(L)},{label:'Clipping Mask',icon:'corner-left-down',checked:!!L.clip,key:'Alt+Ctrl+G',fn:()=>C().toggleClip()},
    {label:'Layer Style',icon:'sparkles',sub:[{label:'Copy Layer Style',disabled:!U.styled(L),fn:U.copyStyle},{label:'Paste Layer Style',disabled:!U.hasStyle(),fn:U.pasteStyle},{label:'Clear Layer Style',disabled:!U.styled(L),fn:U.clearStyle},{sep:1},{label:'Rasterize Layer Style',disabled:!pix||!U.styled(L),fn:U.rasterStyle}]},{sep:1},
    !L.adj&&!L.smart?{label:'Convert to Smart Container',icon:'box',fn:U.smart}:null,U.canRaster(L)?{label:'Rasterize Layer',icon:'image',fn:U.raster}:null,
    {label:'Merge Down',icon:'layers',key:'Ctrl+M',fn:U.mergeDown},{sep:1}]}
const tagItems=(it)=>window.SupLayers.TAGS.map(t=>({label:t[1],checked:(it[0]&&it[0].tag||'')===t[0],fn:()=>setAll(L=>{if(t[0])L.tag=t[0];else delete L.tag},'Layer color')}));
function maskMenu(L,x,y){window.SupProUI.popup(maskItems(L),x,y,{title:'Mask — '+L.name})}
function menu(x,y){const it=selectedItems(),n=it.length,P=window.SupProUI;if(!P)return;
  if(n===1){const L=it[0];P.popup([...one(L),{label:'Color',icon:'palette',sub:tagItems(it)},{label:'Opacity…',icon:'contrast',fn:opacityAll},{label:'Align to Canvas',icon:'move',sub:[['Left','left'],['Horizontal centre','hcenter'],['Right','right'],['Top','top'],['Vertical centre','vcenter'],['Bottom','bottom']].map(q=>({label:q[0],fn:()=>align(q[1])}))},{label:'Export as PNG',icon:'download',fn:exportPNGs},{label:'Select All Layers',icon:'layers',key:'Ctrl+A',fn:selectAll}].filter(Boolean),x,y,{title:L.name});return}
  const anyHidden=it.some(L=>L.visible===false),anyUnlocked=it.some(L=>!L.locked),anyGroup=it.some(L=>C().isGroup(L));
  const items=[
    {label:anyHidden?'Show':'Hide',icon:anyHidden?'eye':'eye-off',fn:()=>setAll(L=>L.visible=anyHidden,anyHidden?'Show layers':'Hide layers')},
    {label:anyUnlocked?'Lock':'Unlock',icon:anyUnlocked?'lock':'lock-open',fn:()=>setAll(L=>L.locked=anyUnlocked,anyUnlocked?'Lock layers':'Unlock layers')},
    {sep:1},
    {label:'Duplicate',icon:'copy',key:'',fn:dup},
    {label:'Group into Folder',icon:'folder-plus',key:'Ctrl+G',fn:group},
    {label:'Ungroup',icon:'folder-open',disabled:!anyGroup,fn:ungroup},
    {label:'Merge Selected',icon:'layers',key:'',disabled:n<2,fn:merge},
    {label:'Convert to Smart Container',icon:'box',fn:UI().layerCmds.smart},
    {label:'Delete',icon:'trash-2',key:'Del',fn:del},
    {sep:1},
    {label:'Rename…',icon:'pencil',fn:renameAll},
    {label:'Color',icon:'palette',sub:tagItems(it)},
    {label:'Opacity…',icon:'contrast',fn:opacityAll},
    {label:'Paste Layer Style',icon:'sparkles',disabled:!UI().layerCmds.hasStyle(),fn:UI().layerCmds.pasteStyle},
    {label:'Blend Mode',sub:window.SupLayers.BLN.map(b=>b?{label:b[1],fn:()=>setAll(L=>window.SupLayers.setBlend(L,b[0]),'Blend mode')}:{sep:1})},
    {label:'Align',sub:[{label:'Left edges',fn:()=>align('left')},{label:'Horizontal centres',fn:()=>align('hcenter')},{label:'Right edges',fn:()=>align('right')},{sep:1},{label:'Top edges',fn:()=>align('top')},{label:'Vertical centres',fn:()=>align('vcenter')},{label:'Bottom edges',fn:()=>align('bottom')}]},
    {label:'Distribute',sub:[{label:'Horizontally',disabled:n<3,fn:()=>distribute('h')},{label:'Vertically',disabled:n<3,fn:()=>distribute('v')}]},
    {sep:1},
    {label:'Export to Files…',icon:'download',fn:exportPNGs},
    {sep:1},
    {label:'Select All Layers',key:'Ctrl+A',fn:selectAll},
    {label:'Clear Selection',key:'Esc',disabled:n<2,fn:clearSel},
  ];
  P.popup(items,x,y,{title:n>1?n+' layers selected':(it[0]?it[0].name:'Layer')})}

/* ---------- Move tool drags every selected layer ---------- */
let drag=null;
function wireMove(){const ov=$('#overlayCanvasEl');if(!ov||ov._ms)return;ov._ms=1;
  ov.addEventListener('pointerdown',(e)=>{if(e.button!==0||S().tool!=='move')return;const s=sel();if(s.size<2)return;const A=C().getActive();if(!A)return;
    const h0=S().hIndex;
    const others=selectedItems().filter(L=>L.id!==A.id&&!(C().isGroup(L)&&contains(L,A.id))&&!(C().isGroup(A)&&contains(A,L.id)));
    const pos=(L)=>{if(C().isGroup(L)){const o=[];walk(L.children,(c)=>{if(!C().isGroup(c))o.push([c,c.x||0,c.y||0])});return o}return [[L,L.x||0,L.y||0]]};
    drag={A,h0,ax:refPos(A),others:others.flatMap(pos)};
    const tick=()=>{if(!drag)return;const now=refPos(drag.A),dx=now[0]-drag.ax[0],dy=now[1]-drag.ax[1];for(const [L,x0,y0] of drag.others){L.x=x0+dx;L.y=y0+dy}C().render();drag.raf=requestAnimationFrame(tick)};drag.raf=requestAnimationFrame(tick)},true);
  window.addEventListener('pointerup',()=>{if(!drag)return;cancelAnimationFrame(drag.raf);const d=drag;drag=null;const now=refPos(d.A),dx=now[0]-d.ax[0],dy=now[1]-d.ax[1];for(const [L,x0,y0] of d.others){L.x=x0+dx;L.y=y0+dy}
    C().render();
    // after the editor records the active layer's move, fold the other layers into that same undo step
    setTimeout(()=>{if(!(dx||dy))return;try{if(S().hIndex===d.h0+1){const h=S().history[S().hIndex];S().history.splice(S().hIndex,1);S().hIndex--;C().pushHistory(h.label||'Move')}else C().pushHistory('Move '+(d.others.length+1)+' layers')}catch(e){}},0)},true)}
function refPos(L){if(C().isGroup(L)){let f=null;walk(L.children,(c)=>{if(!f&&!C().isGroup(c))f=c});return f?[f.x||0,f.y||0]:[0,0]}return [L.x||0,L.y||0]}

function boot(){if(!window.refreshLayersUI||!C()||!$('#layersListEl')||!window.SupProUI){setTimeout(boot,80);return}
  const orig=window.refreshLayersUI;window.refreshLayersUI=function(){const r=orig.apply(this,arguments);try{paint()}catch(e){}return r};
  wireBox();wireMove();paint();
  // a new or reopened document starts with just its active layer selected
  let lastDoc=null;setInterval(()=>{const k=S().layers;if(k!==lastDoc){lastDoc=k}},1000);
}
window.SupMulti={sel,selectedItems,selectAll,clearSel,del,dup,group,ungroup,merge,align,distribute,menu,exportPNGs};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,50));else setTimeout(boot,50);
})();
