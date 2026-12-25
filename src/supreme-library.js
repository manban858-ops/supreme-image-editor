/* Supreme — your model library.
   Saved 3D models (from 3D Studio) and 2D pieces (layers, including vector and 3D layers)
   live in this browser's IndexedDB, so they're there in every project. They can be
   exported to a .supmodel.json file and imported on another machine. */
(function(){
'use strict';
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(n)=>window.ico?window.ico(n):'';
const UNSAFE=new Set(['__proto__','constructor','prototype']);
const reviver=(k,v)=>UNSAFE.has(k)?undefined:v;

/* ---------- storage ---------- */
let dbp=null;const mem=new Map();
function db(){
  if(dbp)return dbp;
  dbp=new Promise(res=>{try{const r=indexedDB.open('supreme-library',1);r.onupgradeneeded=()=>{r.result.createObjectStore('items',{keyPath:'id'})};r.onsuccess=()=>res(r.result);r.onerror=()=>res(null);r.onblocked=()=>res(null)}catch(e){res(null)}});
  return dbp;
}
const req=(r)=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function list(){try{const d=await db();if(!d)return [...mem.values()].sort((a,b)=>b.created-a.created);const t=d.transaction('items','readonly');const all=await req(t.objectStore('items').getAll());return all.sort((a,b)=>b.created-a.created)}catch(e){return [...mem.values()]}}
async function put(item){
  const it=Object.assign({id:'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),created:Date.now()},item);
  it.name=String(it.name||'Untitled').slice(0,80);
  try{const d=await db();if(!d){mem.set(it.id,it);return it}const t=d.transaction('items','readwrite');t.objectStore('items').put(it);await new Promise((res,rej)=>{t.oncomplete=res;t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})}
  catch(e){toast('Couldn’t save to the library (storage full?)');throw e}
  return it;
}
async function del(id){try{const d=await db();if(!d){mem.delete(id);return}const t=d.transaction('items','readwrite');t.objectStore('items').delete(id);await new Promise(r=>{t.oncomplete=r;t.onerror=r})}catch(e){}}
async function get(id){try{const d=await db();if(!d)return mem.get(id);return await req(d.transaction('items','readonly').objectStore('items').get(id))}catch(e){return null}}

/* ---------- 2D pieces ---------- */
function thumbOf(cv,max){max=max||192;const k=Math.min(1,max/Math.max(cv.width,cv.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(cv.width*k));c.height=Math.max(1,Math.round(cv.height*k));c.getContext('2d').drawImage(cv,0,0,c.width,c.height);return c.toDataURL('image/png')}
function trimmed(L){
  const cv=L.canvas,w=cv.width,h=cv.height,d=cv.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++){const r=y*w*4;for(let x=0;x<w;x++)if(d[r+x*4+3]>4){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0)return null;const c=document.createElement('canvas');c.width=x1-x0+1;c.height=y1-y0+1;c.getContext('2d').drawImage(cv,-x0,-y0);return {c,x:(L.x||0)+x0,y:(L.y||0)+y0};
}
async function saveLayer(L){
  L=L||(C().getActive&&C().getActive());if(!L)return toast('Select a layer to save');
  if(L.type==='group')return toast('Select a single layer (folders can’t be saved yet)');
  // vector and 3D layers keep their full canvas so they stay editable; others are trimmed to their pixels
  const keepWhole=!!(L.vector||L.s3d);const t=keepWhole?{c:L.canvas,x:L.x||0,y:L.y||0}:trimmed(L);
  if(!t)return toast('That layer is empty');
  const data={png:t.c.toDataURL('image/png'),w:t.c.width,h:t.c.height,x:t.x,y:t.y,docW:S().docW,docH:S().docH,
    blend:L.blend||null,opacity:L.opacity==null?1:L.opacity,fx:L.fx?JSON.parse(JSON.stringify(L.fx)):null,
    vector:L.vector&&keepWhole?JSON.parse(JSON.stringify(L.vector)):null,s3d:L.s3d||null,depth:L.depth||null,
    s3dDepth:L.s3dDepth&&L.s3dDepth.c?{png:L.s3dDepth.png||L.s3dDepth.c.toDataURL('image/png'),far:L.s3dDepth.far,lo:L.s3dDepth.lo,hi:L.s3dDepth.hi}:null};
  const tt=keepWhole?(trimmed(L)||t):t;
  const it=await put({kind:'2d',name:L.name||'Layer',thumb:thumbOf(tt.c),data});
  toast('Saved “'+it.name+'” to your library');return it;
}
const loadImg=(src)=>new Promise(res=>{if(typeof src!=='string'||!/^data:image\//.test(src)){res(null);return}const im=new Image();im.onload=()=>res(im.naturalWidth>16384||im.naturalHeight>16384?null:im);im.onerror=()=>res(null);im.src=src});
async function insert2D(it){
  const d=it.data||{},im=await loadImg(d.png);if(!im)return toast('That piece couldn’t be read');
  const c=C().mkCanvas(im.naturalWidth,im.naturalHeight);c.getContext('2d').drawImage(im,0,0);
  const L=C().addLayer(it.name||'Piece',c);
  // same spot if it was made for a document this size, otherwise centred
  const same=d.docW===S().docW&&d.docH===S().docH;
  L.x=same?(d.x|0):Math.round((S().docW-c.width)/2);L.y=same?(d.y|0):Math.round((S().docH-c.height)/2);
  if(d.blend)L.blend=String(d.blend);if(Number.isFinite(+d.opacity))L.opacity=Math.max(0,Math.min(1,+d.opacity));
  if(d.fx&&typeof d.fx==='object')L.fx=d.fx;
  if(d.vector&&Array.isArray(d.vector.paths))L.vector=d.vector;
  if(typeof d.s3d==='string')L.s3d=d.s3d;
  if(d.depth&&typeof d.depth==='object')L.depth=Object.assign({},d.depth);
  if(d.s3dDepth&&typeof d.s3dDepth.png==='string'){const di=await loadImg(d.s3dDepth.png);if(di){const dc=C().mkCanvas(di.naturalWidth,di.naturalHeight);dc.getContext('2d').drawImage(di,0,0);L.s3dDepth={c:dc,png:d.s3dDepth.png,far:+d.s3dDepth.far||10,lo:+d.s3dDepth.lo||0,hi:+d.s3dDepth.hi||10}}}
  try{C().pushHistory('Insert '+(it.name||'piece'));C().invalidateFlat();C().render();window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}
  toast('Inserted “'+it.name+'”');return L;
}

/* ---------- files ---------- */
async function exportItems(items,name){
  const blob=new Blob([JSON.stringify({app:'supreme-model',v:1,items:items.map(({id,...x})=>x)})],{type:'application/json'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=(name||'models').replace(/[^\w\- ]+/g,'').trim().slice(0,60)+'.supmodel.json';document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
}
async function importFile(f){
  if(!f)return 0;if(f.size>200*1024*1024){toast('That file is too big');return 0}
  let data;try{data=JSON.parse(await f.text(),reviver)}catch(e){toast('That isn’t a Supreme model file');return 0}
  if(!data||data.app!=='supreme-model'||!Array.isArray(data.items)){toast('That isn’t a Supreme model file');return 0}
  let n=0;for(const x of data.items.slice(0,500)){if(!x||(x.kind!=='3d'&&x.kind!=='2d')||!x.data||typeof x.data!=='object')continue;
    const thumb=typeof x.thumb==='string'&&/^data:image\/(png|jpeg|webp);/.test(x.thumb)?x.thumb:'';
    await put({kind:x.kind,name:String(x.name||'Model').slice(0,80),thumb,data:x.data});n++}
  toast(n?('Added '+n+' item'+(n===1?'':'s')+' to your library'):'Nothing to import in that file');return n;
}

/* ---------- library window ---------- */
let tab='3d';
async function open(which){
  if(which)tab=which;
  const box=UI().openModal(`<h2 style="display:flex;align-items:center;gap:8px">${ico('package')} Model library</h2>
    <p>Things you've saved for reuse, in every project. 3D models open in 3D Studio; 2D pieces go in as layers.</p>
    <div class="seg libTabs" role="tablist"><button role="tab" data-lt="3d">3D models</button><button role="tab" data-lt="2d">2D pieces</button></div>
    <div class="libGrid" id="libGrid"></div>
    <div class="btnRow" style="justify-content:space-between"><span style="display:flex;gap:6px"><button class="btn" id="libSave">${ico('plus')}<span>Save selected layer</span></button><button class="btn" id="libImp">${ico('upload')}<span>Import…</span></button><button class="btn" id="libExpAll">${ico('download')}<span>Export all</span></button></span><button class="btn primary" data-close-modal>Done</button></div>
    <input type="file" id="libFile" accept=".json,application/json" hidden>`);
  try{box.classList.add('wide')}catch(e){}
  const grid=box.querySelector('#libGrid');
  const draw=async()=>{
    box.querySelectorAll('[data-lt]').forEach(b=>{b.classList.toggle('on',b.dataset.lt===tab);b.setAttribute('aria-selected',b.dataset.lt===tab)});
    box.querySelector('#libSave').style.display=tab==='2d'?'':'none';
    const items=(await list()).filter(x=>x.kind===tab);
    grid.innerHTML=items.length?items.map((m,i)=>`<div class="libCard"><button class="libIns" data-li="${i}" title="${tab==='3d'?'Open in 3D Studio':'Insert as a layer'}"><img src="${esc(m.thumb||'')}" alt=""></button>
        <div class="libRow"><span class="libName" title="${esc(m.name)}">${esc(m.name)}</span>
        <button class="iconBtn" data-lr="${i}" title="Rename">${ico('pencil')}</button><button class="iconBtn" data-le="${i}" title="Export">${ico('download')}</button><button class="iconBtn" data-ld="${i}" title="Delete">${ico('trash-2')}</button></div></div>`).join('')
      :`<div class="wnEmpty">${ico(tab==='3d'?'box':'layers')}${tab==='3d'?'<b>No 3D models yet</b><span>In <b>Create › 3D › 3D Studio</b>, select objects and click '+ico('package')+' above the scene list.</span>':'<b>No 2D pieces yet</b><span>Select a layer and click <b>Save selected layer</b>, or use <b>Layer › Save layer to library</b>.</span>'}</div>`;
    grid.querySelectorAll('[data-li]').forEach(b=>b.onclick=async()=>{const m=items[+b.dataset.li];window.supCloseModal();if(m.kind==='3d'){if(!window.Sup3D)return;await window.Sup3D.insertModel(m.data);toast('Inserted “'+m.name+'”')}else await insert2D(m)});
    grid.querySelectorAll('[data-lr]').forEach(b=>b.onclick=()=>{const m=items[+b.dataset.lr],sp=b.parentElement.querySelector('.libName');
      // rename in place: Enter or clicking away saves, Esc cancels
      const inp=document.createElement('input');inp.value=m.name;inp.maxLength=80;inp.setAttribute('aria-label','Name');inp.style.cssText='flex:1;min-width:0;font-size:12px';sp.replaceWith(inp);inp.focus();inp.select();
      let done=false;const fin=async(save)=>{if(done)return;done=true;const n=inp.value.trim();if(save&&n&&n!==m.name){m.name=n.slice(0,80);await put(m)}draw()};
      inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')fin(true);else if(e.key==='Escape'){e.preventDefault();fin(false)}});inp.addEventListener('blur',()=>fin(true))});
    grid.querySelectorAll('[data-le]').forEach(b=>b.onclick=()=>{const m=items[+b.dataset.le];exportItems([m],m.name)});
    grid.querySelectorAll('[data-ld]').forEach(b=>b.onclick=async()=>{const m=items[+b.dataset.ld];const ok=window.supConfirm?await window.supConfirm('Delete “'+m.name+'” from your library?','Delete'):true;if(!ok)return;await del(m.id);draw()});
  };
  box.querySelectorAll('[data-lt]').forEach(b=>b.onclick=()=>{tab=b.dataset.lt;draw()});
  box.querySelector('#libSave').onclick=async()=>{await saveLayer();draw()};
  box.querySelector('#libImp').onclick=()=>box.querySelector('#libFile').click();
  box.querySelector('#libFile').onchange=async(e)=>{await importFile(e.target.files[0]);e.target.value='';draw()};
  box.querySelector('#libExpAll').onclick=async()=>{const all=await list();if(!all.length)return toast('Your library is empty');exportItems(all,'Supreme library')};
  draw();
}

function boot(){
  try{const M=UI().MENUS;
    const add=(menu,item,after)=>{const m=M.find(x=>x.label===menu);if(!m||m.items.some(i=>i&&i.label===item.label))return;let at=after?m.items.findIndex(i=>i&&i.label&&i.label.startsWith(after)):-1;m.items.splice(at<0?m.items.length:at+1,0,item)};
    add('File',{label:'Model library…',fn:()=>open()},'Open');
    add('Layer',{label:'Save layer to library',fn:()=>saveLayer()},'Depth with 3D');
    add('3D',{label:'Model library…',fn:()=>open('3d')},'3D Studio');
    UI().buildMenus&&UI().buildMenus()}catch(e){console.warn(e)}
  const st=document.createElement('style');st.textContent=`
.libTabs{display:flex;gap:4px;margin-bottom:10px}.libTabs button{padding:6px 14px;border-radius:min(var(--rad,0px),6px);border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer}.libTabs button.on{background:var(--accent,#3b82f6);border-color:transparent;color:#fff}
.libGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;max-height:52vh;overflow:auto;padding:2px}
.libCard{border:1px solid var(--line);border-radius:min(var(--rad,0px),8px);overflow:hidden;background:var(--panel2,#202127)}
.libIns{display:block;width:100%;padding:0;border:0;cursor:pointer;background:repeating-conic-gradient(#2a2a2f 0 25%,#202024 0 50%) 0 0/12px 12px}
.libIns img{display:block;width:100%;height:110px;object-fit:contain}.libIns:hover{outline:2px solid var(--accent,#3b82f6);outline-offset:-2px}
.libRow{display:flex;align-items:center;gap:2px;padding:4px 4px 4px 8px}.libName{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px}
.libRow .iconBtn{opacity:0;width:24px;padding:3px}.libCard:hover .libRow .iconBtn,.libRow .iconBtn:focus-visible{opacity:.7}.libRow .iconBtn:hover{opacity:1!important}
.libEmpty{grid-column:1/-1;padding:24px;color:var(--dim);text-align:center;line-height:1.6}`;
  document.head.appendChild(st);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,70));else setTimeout(boot,70);

window.SupLib={list,put,del,get,saveLayer,insert2D,open,importFile,exportItems};
})();
