/* Supreme workflow — document tabs, custom keyboard shortcuts, desktop app install.
   - Tabs: several documents open at once; each keeps its own layers, history,
     animation, rig, symbols, guides and selection. File › New tab, or the + button.
   - Keyboard shortcuts: Edit › Keyboard shortcuts… binds any menu command or tool
     to any key combination (saved in this browser).
   - Desktop app: File › Install desktop app (from the Claude desktop app).
   Exposes window.SupWork. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const esc=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

/* ================= document tabs ================= */
const KEYS=['snaps','histSrc','dguide','planes','quick','docKey','docW','docH','layers','activeId','history','hIndex','docName','notes','guides','transform','selPath','anim','rig','symbols','cam','zoom','canvasLocked','samplers','ruler','counts','comps','docMeta','guidesLocked','grade','paintingTarget','savedSels','dirty','refs','refsOff'];
const docs=[];let cur=0;
function snap(){const o={};for(const k of KEYS)o[k]=S()[k];return {st:o,sel:C().selCanvas}}
function stash(){if(!docs[cur])docs[cur]={};Object.assign(docs[cur],snap())}
/* Runs fn as if document i were open, without switching to it (used to read pictures of the other tabs). */
function withDoc(i,fn){
  const d=docs[i];if(i===cur||!d||!d.st)return fn();const st=S(),was={};for(const k of KEYS)was[k]=st[k];
  try{for(const k of KEYS)st[k]=d.st[k];return fn()}finally{for(const k of KEYS)st[k]=was[k]}
}
/* Untitled-1, Untitled-2 …: the first name that no other tab has. ahead: for a page that gets a tab of its own when something has been done in this one */
const busyTab=()=>{const st=S();return !!(st.dirty||(st.history||[]).length>1||(st.layers||[]).length>1)};
const freeName=(ahead)=>{const own=ahead&&busyTab(),l=names().filter((q,i)=>own||i!==cur).map(q=>q.name);let n=1;while(l.includes('Untitled-'+n))n++;return 'Untitled-'+n};
const names=()=>docs.map((d,i)=>{const q=i===cur?S():(d.st||{});return {name:q.docName||'Untitled',w:q.docW,h:q.docH,dpi:Math.max(1,+(q.docMeta&&q.docMeta.dpi)||72)}});
function closeTimeline(){try{if(window.SupAnim&&window.SupAnim.isOpen())window.SupAnim.toggle()}catch(e){}}
function refreshAll(){
  try{C().invalidateFlat()}catch(e){}
  try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}
  try{window.refreshHistUI&&window.refreshHistUI()}catch(e){}
  try{UI().refreshDocName();UI().refreshNotes()}catch(e){}
  try{window.SupRefs&&window.SupRefs.refresh()}catch(e){console.warn(e)}
  try{C().zoomFitSoon()}catch(e){}
  try{C().render()}catch(e){}
  try{UI().buildOptions()}catch(e){}
  try{window.SupRulers&&window.SupRulers.refresh&&window.SupRulers.refresh()}catch(e){}
  bar();
}
function load(i){
  const d=docs[i];if(!d||!d.st)return;
  for(const k of KEYS)S()[k]=d.st[k];
  if(d.sel)C().setSelCanvas(d.sel);
  cur=i;refreshAll();
}
const settle=()=>{try{const A=C().AutoSave;if(A.dirty&&A.db)A.snap(true,true)}catch(e){}}; // what was just done here is saved before the tab is left
function switchTo(i){
  if(i===cur||!docs[i])return;
  settle();closeTimeline();stash();load(i);
}
function newTab(ask){
  settle();closeTimeline();stash();
  docs.push({});cur=docs.length-1;
  C().newDocument(S().docW||1600,S().docH||1000,'#ffffff');S().docName=freeName();S().canvasLocked=false;
  stash();refreshAll();
  if(ask!==false)try{(UI().MENUS.find(m=>m.label==='File').items.find(i=>i.label==='New…').fn)()}catch(e){}
}
/* Opening or creating a document never replaces work: when something has been done in this tab, a new tab is used. */
function room(){if(!busyTab())return false;newTab(false);return true}
window.addEventListener('beforeunload',(e)=>{try{if(window.SupKeep&&window.SupKeep.leaving())return;stash();if(docs.some(d=>d&&d.st&&d.st.dirty)){e.preventDefault();e.returnValue=''}}catch(err){}});
/* Contents of a smart container: a document of their own in a tab; saving puts them back wherever the container is. */
const inContents=()=>{const d=docs[cur];return !!(d&&(d.pic||(d.of&&docs.includes(d.of.doc))))};
function openContents(L){
  const sm=L&&L.smart;if(!sm||!sm.src)return;if(!docs[cur])docs[cur]={};const parent=docs[cur],k=docs.findIndex(d=>d&&d.of&&d.of.doc===parent&&(d.of.id===L.id||(sm.id&&d.of.sid===sm.id)));if(k>=0){switchTo(k);return}
  const name=L.name,of={doc:parent,id:L.id,sid:sm.id},src=sm.src,data=sm.doc;newTab(false);const me=docs[cur];me.of=of;
  const done=()=>{if(docs[cur]!==me)return;S().docName=name+' — contents';S().dirty=false;S().canvasLocked=true;stash();refreshAll()};
  if(data){const p=C().applyProject(data);if(p&&p.then)p.then(done);else done()}
  else{C().newDocument(src.width,src.height,'transparent');const B=S().layers[0];B.name=name;B.canvas.getContext('2d').drawImage(src,Math.round((S().docW-src.width)/2),Math.round((S().docH-src.height)/2));S().history=[];S().hIndex=-1;C().pushHistory('Open contents');done()}
}
/* A picture that belongs to something else (the color picture of a 3D model): open it as a document, give it back when saved.
   o: {name, canvas, guide (a picture shown on top, left out when saving), bar (text), save(flat)→true when it went well, close()} */
function openPicture(o){
  if(!docs[cur])docs[cur]={};const back=docs[cur];newTab(false);const me=docs[cur];C().newDocument(o.canvas.width,o.canvas.height,'transparent');const B=S().layers[0];B.name='Picture';B.canvas.getContext('2d').drawImage(o.canvas,0,0);let gid=null;
  if(o.guide){const L=C().freshLeaf('Layout (guide, not saved)',o.guide);L.locked=true;L.opacity=.6;gid=L.id;S().layers.push(L)}
  me.pic={save:o.save,close:o.close,bar:o.bar,gid,back};S().activeId=B.id;S().history=[];S().hIndex=-1;C().pushHistory('Open picture');S().docName=o.name;S().dirty=false;S().canvasLocked=true;stash();refreshAll();
}
const picDoc=()=>docs[cur]&&docs[cur].pic?docs[cur]:null;
function savePicture(close){
  const me=picDoc();if(!me)return false;try{window.SupText&&window.SupText.active&&window.SupText.active()&&window.SupText.finish()}catch(e){}try{window.SupXForm&&window.SupXForm.isActive()&&window.SupXForm.commit()}catch(e){}
  const G=me.pic.gid&&C().getLayer(me.pic.gid),was=G&&G.visible;if(G)G.visible=false;let flat;try{flat=C().getFlatCanvas()}finally{if(G)G.visible=was}
  if(!me.pic.save(flat)){toast('The model this picture belongs to is gone — the picture stays open here');return true}S().dirty=false;toast('Picture updated on the model');if(close)leavePicture();return true;
}
function leavePicture(){const me=picDoc();if(!me)return;S().dirty=false;const done=me.pic.close,k=docs.indexOf(me.pic.back);if(docs.length>1){if(k>=0&&k!==cur)switchTo(k);const i=docs.indexOf(me);if(i>=0&&i!==cur){docs.splice(i,1);if(i<cur)cur--}bar()}if(done)done()}
function saveContents(close){
  if(picDoc())return savePicture(close);
  if(!inContents())return false;const me=docs[cur],of=me.of,k=docs.indexOf(of.doc),one=S().layers.length===1?S().layers[0]:null;try{window.SupText&&window.SupText.active&&window.SupText.active()&&window.SupText.finish()}catch(e){}try{window.SupXForm&&window.SupXForm.isActive()&&window.SupXForm.commit()}catch(e){}
  const flat=C().getFlatCanvas(),plain=one&&!C().isGroup(one)&&!one.textSpec&&!one.vector&&!one.fillSpec&&!one.adj&&!one.mask&&!one.smart&&!one.sym&&!one.s3d&&!one.rot&&(one.opacity==null||one.opacity===1)&&!C().layerStyled(one)&&!(one.mods&&one.mods.length)&&!one.x&&!one.y&&one.canvas.width===S().docW&&one.canvas.height===S().docH;
  const data=plain?null:JSON.parse(JSON.stringify(C().collectProject()));S().dirty=false;stash();switchTo(k);
  const n=UI().putContents(of.id,of.sid,flat,data);if(!n){toast('The container is gone from “'+(S().docName||'Untitled')+'” — these contents stay open in their tab');switchTo(docs.indexOf(me));return false}
  C().pushHistory('Edit contents');C().render();try{window.refreshLayersUI()}catch(e){}
  if(close){const i=docs.indexOf(me);docs.splice(i,1);if(i<cur)cur--;bar()}else switchTo(docs.indexOf(me));toast(n>1?n+' copies updated':'Contents updated');return true;
}
function contentsBar(){
  let el=document.getElementById('ctBarEl');const pd=picDoc(),on=pd||inContents();if(!on){if(el)el.remove();return}
  if(!el){el=document.createElement('div');el.id='ctBarEl';const t=document.getElementById('docTabsEl');t.parentNode.insertBefore(el,t.nextSibling)}
  if(pd){el.innerHTML=`<span>${esc(pd.pic.bar||'')}</span><button class="btn primary" data-a="done">${ico('check')}<span>Save and go back</span></button><button class="btn" data-a="save" title="Ctrl+S">Save</button><button class="btn" data-a="no">Close without saving</button>`;
    el.querySelector('[data-a=done]').onclick=()=>savePicture(true);el.querySelector('[data-a=save]').onclick=()=>savePicture();el.querySelector('[data-a=no]').onclick=leavePicture;return}
  const p=docs[cur].of.doc,pn=(p.st&&p.st.docName)||'Untitled';
  el.innerHTML=`<span>These are the contents of a container in <b>${esc(pn)}</b></span><button class="btn primary" data-a="done">${ico('check')}<span>Save and go back</span></button><button class="btn" data-a="save" title="Ctrl+S">Save</button><button class="btn" data-a="no">Close without saving</button>`;
  el.querySelector('[data-a=done]').onclick=()=>saveContents(true);el.querySelector('[data-a=save]').onclick=()=>saveContents();el.querySelector('[data-a=no]').onclick=()=>{S().dirty=false;const i=cur;const k=docs.indexOf(p);switchTo(k);docs.splice(i,1);if(i<cur)cur--;bar()};
}
async function closeTab(i){
  if(i==null)i=cur;if(docs.length<2){toast('This is the only open document');return}
  if(i===cur)stash();
  const d=docs[i],h=d&&d.st&&d.st.history;
  if(h&&h.length>1&&d.st.dirty!==false&&window.supConfirm){const ok=await window.supConfirm('Close “'+(d.st.docName||'Untitled')+'”? Unsaved changes will be lost (Autosave may still have a copy).');if(!ok)return}
  closeTimeline();if(d&&d.pic&&d.pic.close){const f=d.pic.close;setTimeout(f,0)}
  docs.splice(i,1);
  if(i===cur){cur=-1;load(d.of&&docs.includes(d.of.doc)?docs.indexOf(d.of.doc):Math.min(i,docs.length-1))}
  else{if(i<cur)cur--;bar()}
}
function bar(){
  setTimeout(contentsBar,0);
  let el=document.getElementById('docTabsEl');
  if(!el){
    el=document.createElement('div');el.id='docTabsEl';el.setAttribute('role','tablist');el.setAttribute('aria-label','Open documents');
    const main=document.getElementById('mainEl');if(!main)return;main.parentNode.insertBefore(el,main);
  }
  if(!docs.length)docs.push({});
  stashName();
  el.classList.toggle('single',docs.length<2); // File › New tab adds more
  el.innerHTML=docs.map((d,i)=>{const n=i===cur?(S().docName||'Untitled'):((d.st&&d.st.docName)||'Untitled');const w=i===cur?S().docW:d.st&&d.st.docW,h=i===cur?S().docH:d.st&&d.st.docH;
    return `<div class="dTab${i===cur?' on':''}" role="tab" aria-selected="${i===cur}" data-i="${i}" title="${esc(n)} · ${w}×${h}"><span class="dNm">${esc(n)}</span>${docs.length>1?`<button class="dX" data-x="${i}" aria-label="Close ${esc(n)}">${ico('x')}</button>`:''}</div>`}).join('')+
    `<button class="dNew" id="dNewBtn" title="New document in a new tab" aria-label="New tab">${ico('plus')}</button>`;
  el.querySelectorAll('.dTab').forEach(t=>t.onclick=(e)=>{if(e.target.closest('.dX'))return;switchTo(+t.dataset.i)});
  el.querySelectorAll('.dX').forEach(b=>b.onclick=(e)=>{e.stopPropagation();closeTab(+b.dataset.x)});
  el.querySelector('#dNewBtn').onclick=()=>newTab();
}
function stashName(){}
// keep the tab label in step with renames
setInterval(()=>{try{const el=document.querySelector('#docTabsEl .dTab.on .dNm');if(el&&el.textContent!==(S().docName||'Untitled'))bar()}catch(e){}},700);

/* ================= keyboard shortcuts ================= */
const KS='supKeys';
let binds={};try{binds=JSON.parse(localStorage.getItem(KS)||'{}')||{}}catch(e){binds={}}
function saveBinds(){try{localStorage.setItem(KS,JSON.stringify(binds))}catch(e){}}
function commands(){
  const out=[];
  const walk=(items,path)=>{for(const it of items||[]){if(!it||!it.label||it.label==='—'||window.SupNoAI&&window.SupNoAI.hide(it))continue;const p=path.concat(it.label);if(it.sub)walk(it.sub,p);else if(typeof it.fn==='function')out.push({id:'m:'+p.join(' › '),label:p.join(' › '),def:it.def||it.key||'',it})}};
  try{for(const m of UI().MENUS)walk(m.items,[m.label])}catch(e){}
  try{for(const t of UI().TOOLS)out.push({id:'t:'+t.id,label:'Tool › '+t.name,def:t.key||'',tool:t.id})}catch(e){}
  return out;
}
function combo(e){
  let k=e.key;if(!k||['Control','Shift','Alt','Meta'].includes(k))return '';
  if(k===' ')k='Space';else if(k.length===1)k=k.toUpperCase();
  if(e.code&&/^Key[A-Z]$/.test(e.code))k=e.code.slice(3);else if(e.code&&/^Digit\d$/.test(e.code))k=e.code.slice(5);
  return (e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+k;
}
function run(c){if(c.tool){try{UI().setTool(c.tool)}catch(e){}return}try{UI().runItem?UI().runItem(c.it,String(c.label||'').split(' › ')[0]):c.it.fn()}catch(e){console.warn(e)}}
// show custom keys in the menus
function labelMenus(){
  const all=commands();
  for(const c of all){if(!c.it)continue;if(c.it.def==null)c.it.def=c.it.key||'';const set=window.SupKeyset&&window.SupKeyset.keyFor(c.id,c.it.def);c.it.key=binds[c.id]||(set==null?c.it.def:set)||undefined}
  try{UI().buildMenus()}catch(e){}
}
let capturing=null;
window.addEventListener('keydown',(e)=>{
  if(capturing){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();const k=combo(e);if(e.key==='Escape'&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){capturing(null);return}if(k)capturing(k);return}
  const t=e.target;if(t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable))return;
  const k=combo(e);if(!k)return;
  for(const id in binds){if(binds[id]===k){const c=commands().find(x=>x.id===id);if(c){e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();run(c);return}}}
},true);
function shortcuts(){
  const all=commands();
  const box=UI().openModal(`<h2>Keyboard shortcuts</h2>
    <div class="ksTop">${window.SupKeyset.html()}<small>Used to Photoshop? Take its keys. Shortcuts that you set yourself always win.</small></div>
    <p>Click a shortcut, then press the keys you want. Esc cancels.</p>
    <div class="frow"><span class="wnS1" style="flex:1">${ico('search')}<input type="text" id="ksQ" placeholder="Search commands or keys…" aria-label="Search commands or keys"></span><button class="btn" id="ksReset">Reset all</button></div>
    <div class="ksList" id="ksList"></div>
    <div class="btnRow"><button class="btn primary" id="mOk">Done</button></div>`);
  try{box.classList.add('wide')}catch(e){}
  const list=box.querySelector('#ksList'),q=box.querySelector('#ksQ');
  const shown=(c)=>{if(c.tool){const t=window.SupKeyset.tool(c.tool);return t==null?c.def:t}const k=window.SupKeyset.keyFor(c.id,c.def);return k==null?c.def:k};
  const draw=()=>{
    const f=q.value.trim().toLowerCase();let head='';
    list.innerHTML=all.filter(c=>!f||c.label.toLowerCase().includes(f)||(binds[c.id]||shown(c)||'').toLowerCase().includes(f)).map(c=>{const mine=binds[c.id],p=String(c.label).split(' › '),h=p.length>1?p.shift():'More',top=h!==head?`<div class="ksH">${esc(h)}</div>`:'',key=mine||shown(c);head=h;
      return top+`<div class="ksRow"><span class="ksL">${p.map((q,i)=>i<p.length-1?`<small>${esc(q)} › </small>`:esc(q)).join('')}</span><button class="ksK${mine?' mine':''}${key?'':' no'}" data-id="${esc(c.id)}" title="Click, then press the keys you want">${key?esc(key):'Add'}</button>${mine?`<button class="ksX" data-x="${esc(c.id)}" title="Back to default" aria-label="Back to default">${ico('rotate-ccw')}</button>`:'<span class="ksX"></span>'}</div>`}).join('')||`<div class="wnEmpty" style="border:0">${ico('search')}<b>No command is called that</b></div>`;
    list.querySelectorAll('.ksK').forEach(b=>b.onclick=()=>{
      b.textContent='Press keys…';b.classList.add('wait');
      capturing=(k)=>{capturing=null;if(k){for(const id in binds)if(binds[id]===k&&id!==b.dataset.id){const o=all.find(x=>x.id===id);toast('Moved '+k+' from “'+(o?o.label:id)+'”');delete binds[id]}binds[b.dataset.id]=k;saveBinds();labelMenus()}draw()};
    });
    list.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{delete binds[b.dataset.x];saveBinds();labelMenus();draw()});
  };
  q.oninput=draw;draw();window.SupKeyset.wire(box,draw);
  box.querySelector('#ksReset').onclick=()=>{binds={};saveBinds();labelMenus();draw();toast('Shortcuts reset')};
  box.querySelector('#mOk').onclick=()=>{capturing=null;window.supCloseModal()};
}

/* ================= desktop app ================= */
let desk=null,deskState='unknown';
async function initDesk(){
  try{if(!window.claude||typeof window.claude.use!=='function')return;desk=await window.claude.use('desktop');if(desk&&desk.install)deskState=await desk.install.state()}catch(e){desk=null}
}
async function installDesk(){
  if(!desk)await initDesk();
  if(desk&&desk.fs){toast('You’re already using the desktop app');return}
  if(desk&&desk.install){
    try{const st=await desk.install.state();
      if(st==='installed'){if(desk.install.open){desk.install.open();return}toast('Already installed — open it from your apps');return}
      if(st==='available'){await desk.install.request();return}
    }catch(e){console.warn(e)}
  }
  UI().openModal(`<h2 data-size="M" data-ic="monitor-down">Desktop app</h2>
    <p>Supreme can run as its own app with a window and icon on Mac, Windows and Linux.</p>
    <p style="color:var(--dim)">Open this page inside the <b><span data-ai>Claude </span>desktop app</b>, then choose <b>File › Install desktop app</b> again. (Installing isn’t available from a regular browser tab.)</p>
    <div class="btnRow"><button class="btn primary" data-close-modal>OK</button></div>`);
}

/* ================= boot ================= */
const st=document.createElement('style');
st.textContent=`#docTabsEl{display:flex;align-items:stretch;gap:1px;height:28px;flex:none;background:var(--chrome-lo,var(--chrome));border-bottom:1px solid var(--edge);padding:0 6px;overflow-x:auto;scrollbar-width:none}
#docTabsEl .dTab{display:flex;align-items:center;gap:6px;padding:0 6px 0 12px;max-width:220px;color:var(--dim);cursor:pointer;font-size:12px;border-right:1px solid var(--line);-webkit-user-select:none;user-select:none}
#docTabsEl .dTab:hover{color:var(--txt);background:var(--panel2)}
#docTabsEl .dTab.on{color:var(--txt);background:var(--panel);box-shadow:inset 0 -2px 0 var(--acc)}
#docTabsEl .dNm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#docTabsEl .dX,#docTabsEl .dNew{background:transparent;border:0;color:inherit;display:flex;align-items:center;justify-content:center;width:20px;height:20px;padding:0;cursor:pointer;opacity:.6;align-self:center}
#docTabsEl .dX:hover,#docTabsEl .dNew:hover{opacity:1;background:var(--btnH,#333)}
#docTabsEl .dX svg,#docTabsEl .dNew svg{width:13px;height:13px}
#docTabsEl .dNew{margin-left:4px;color:var(--txt)}
.ksList{height:min(430px,52vh);overflow:auto;border:1px solid var(--line);border-radius:min(var(--rad,0px),8px);background:var(--panel2);margin:4px 0 0;scrollbar-width:thin}
.ksH{position:sticky;top:0;z-index:1;padding:7px 14px;background:var(--chrome);border-bottom:1px solid var(--line);color:var(--dim);font-size:11px;font-weight:600;letter-spacing:.05em;text-transform:uppercase}
.ksRow{display:flex;align-items:center;gap:8px;min-height:36px;padding:0 6px 0 14px;border-bottom:1px solid var(--line);font-size:13px}.ksRow:hover{background:color-mix(in srgb,var(--txt) 4%,transparent)}
.ksL{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ksL small{color:var(--dim);font-size:12px}
.ksK{min-width:44px;background:var(--panel);border:1px solid var(--line2);border-bottom-width:2px;border-radius:min(var(--rad,0px),5px);color:var(--txt);padding:3px 9px;font:500 12px Inter,system-ui,sans-serif;cursor:pointer;text-align:center}.ksK:hover{border-color:var(--dim)}
.ksK.no{background:none;border-color:transparent;color:var(--dim);opacity:0}.ksRow:hover .ksK.no,.ksK.no:focus-visible,.ksK.no.wait{opacity:1}
.ksK.mine{border-color:var(--acc);color:var(--acc)}.ksK.wait{background:var(--acc);border-color:var(--acc);color:#fff}@media (hover:none){.ksK.no{opacity:1}}
.ksX{width:24px;height:24px;background:transparent;border:0;color:var(--dim);cursor:pointer;display:flex;align-items:center;justify-content:center}.ksX svg{width:14px;height:14px}`;
document.head.appendChild(st);

function boot(){
  try{
    const M=UI().MENUS,file=M.find(m=>m.label==='File'),edit=M.find(m=>m.label==='Edit');
    if(file&&!file.items.some(i=>i.label==='New tab')){
      const at=file.items.findIndex(i=>i.label==='New…');
      file.items.splice(at+1,0,{label:'New tab',key:'Alt+Shift+N',fn:()=>newTab()},{label:'Close tab',fn:()=>closeTab()});
      file.items.push({label:'—'},{label:'Install desktop app…',fn:installDesk});
    }
    if(edit&&!edit.items.some(i=>i.label==='Keyboard shortcuts…'))edit.items.push({label:'—'},{label:'Keyboard shortcuts…',key:'Alt+Shift+K',fn:shortcuts});
  }catch(e){console.warn(e)}
  labelMenus();
  window.addEventListener('keydown',(e)=>{const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;
    if(window.SupKeyset.on&&e.altKey&&e.shiftKey&&!e.ctrlKey&&/^Key/.test(e.code||''))return;if(e.altKey&&e.shiftKey&&!e.ctrlKey&&e.code==='KeyN'){e.preventDefault();newTab()}
    else if(e.altKey&&e.shiftKey&&!e.ctrlKey&&e.code==='KeyK'){e.preventDefault();shortcuts()}
    else if(e.ctrlKey&&!e.shiftKey&&e.altKey&&(e.key==='ArrowRight'||e.key==='ArrowLeft')&&docs.length>1){e.preventDefault();switchTo((cur+(e.key==='ArrowRight'?1:-1)+docs.length)%docs.length)}
  });
  docs.push({});cur=0;bar();
  setTimeout(initDesk,500);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupWork={tabs:()=>docs.map((d,i)=>({key:i===cur?S().docKey:d.st&&d.st.docKey,cur:i===cur,pic:!!d.pic})),keys:()=>docs.map((d,i)=>i===cur?null:d.st&&d.st.docKey).filter(Boolean),openPicture,withDoc,names,freeName,openContents,saveContents,inContents,room,newTab,closeTab,switchTo,docs:()=>docs.length,current:()=>cur,shortcuts,binds:()=>Object.assign({},binds),bound:(k)=>{for(const id in binds)if(binds[id]===k)return true;return false},waiting:()=>!!capturing,labels:labelMenus,installDesk};
})();

/* tool options bar: fades at the edge when there's more to the right, and a normal mouse wheel scrolls it sideways */
(function(){const el=()=>document.getElementById('toolOptionsEl');
  const sync=()=>{const e=el();if(!e)return;e.classList.toggle('ovfR',e.scrollLeft+e.clientWidth<e.scrollWidth-2);e.classList.toggle('ovfL',e.scrollLeft>2)};
  const hook=()=>{const e=el();if(!e||e._ovf)return;e._ovf=1;e.addEventListener('scroll',sync,{passive:true});
    e.addEventListener('wheel',(ev)=>{if(ev.target.closest('select,input'))return;if(Math.abs(ev.deltaY)>Math.abs(ev.deltaX)&&e.scrollWidth>e.clientWidth){e.scrollLeft+=ev.deltaY;ev.preventDefault()}},{passive:false});
    new MutationObserver(()=>requestAnimationFrame(sync)).observe(e,{childList:true,subtree:false});addEventListener('resize',sync);sync()};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(hook,200));else setTimeout(hook,200);})();
