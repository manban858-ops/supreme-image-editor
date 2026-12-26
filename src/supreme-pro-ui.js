/* Supreme pro UI: Photoshop-style chrome around the pro tools.
     - Tool groups: one slot per family; hover (or right-click / long-press) a slot for its flyout of related tools.
       Shift+shortcut cycles a family. A "…" slot holds the extra tools.
     - Customize Toolbar: drag tools between groups and the Extra Tools list; presets; restore defaults.
     - Rich tooltips: buttons stay icon-only and say what they are when you hover them.
     - Contextual task bar under the canvas (Deselect, invert, feather, mask, fill… or gradient / frame controls).
     - Right-click on the canvas: a per-tool popup (brush picker, selection menu, gradient presets, layer picker…)
       with a ⚙ to choose what it shows.
     - Panels: close, clear or float any side panel as its own window; new Swatches, Properties and Files panels.
     - Light, Windows-style popup menus.
     - New Document window (Recent, Saved, Photo, Print, Art & Illustration, Web, Mobile, Film & Video…),
       colour mode / bit depth / profile / pixel aspect ratio.
     - Image › Analysis › Analyze…: checks guides, grid, rulers, samplers, counts, notes and layer alignment.
   Exposes window.SupProUI. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI,P=()=>window.SupPro;
const $=(s)=>document.querySelector(s);
const ico=(n,c)=>window.ico(n,c)||window.ico('circle',c);
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const tool=(id)=>((UI()&&UI().TOOLS)||[]).find(t=>t.id===id);
function setTool(id){const U=UI();if(!U)return;if(U.canUseTool&&!U.canUseTool(id)){toast('Select or create a paintable layer first');return}U.setTool(id);refreshToolbarState();refreshTaskbar()}

/* ================= menus helpers ================= */
function findMenuItem(pred,items){for(const it of (items||[])){if(!it||window.SupNoAI&&window.SupNoAI.hide(it))continue;if(pred(it))return it;const s=it.sub||it.items;if(Array.isArray(s)){const r=findMenuItem(pred,s);if(r)return r}}return null}
function menuFn(...labels){const M=UI()&&UI().MENUS;if(!M)return null;for(const l of labels){const it=findMenuItem(x=>x.label===l&&typeof x.fn==='function',M);if(it)return it.fn}return null}
function runMenu(...labels){const f=menuFn(...labels);if(f){try{f()}catch(e){console.warn(e)}return true}toast('Not available here');return false}

/* ================= popup menu (light, Windows-style) ================= */
let popEl=null,popOnClose=null;
function closePop(){closeSub();if(popEl){popEl.remove();popEl=null}const f=popOnClose;popOnClose=null;if(f)try{f()}catch(e){}}
function placePop(el,x,y,anchor){[x,y]=window.SupView.rawAt(x,y);document.body.appendChild(el);const r=el.getBoundingClientRect(),W=innerWidth,H=innerHeight;
  if(anchor){const a=anchor.getBoundingClientRect(),below=a.top<H/2;
    if(a.left<W*0.15||a.right>W*0.85&&a.bottom<H*0.85&&a.top>H*0.15&&false){}
    if(anchor.closest&&anchor.closest('#toolBtnsEl')&&a.top>H*0.6){x=a.left;y=a.top-r.height-6}else if(below){x=a.left;y=a.bottom+4}else{x=a.left;y=a.top-r.height-4}}
  el.style.left=clamp(x,4,W-r.width-4)+'px';el.style.top=clamp(y,4,H-r.height-4)+'px'}
/* items: {label, icon, key, checked, disabled, fn, sub, sep, html} */
function popupEl(items,opts){const el=document.createElement('div');items=items.filter(Boolean);if(window.SupNoAI)items=window.SupNoAI.list(items);const isSep=(it)=>it.sep||it.label==='—';items=items.filter((it,i,a)=>!isSep(it)||a.slice(0,i).some(q=>!isSep(q))&&a[i+1]&&!isSep(a[i+1])); // no line at the top, at the end or twice in a row
  el.className='winMenu'+(opts.cls?' '+opts.cls:'');el.setAttribute('role','menu');
  if(opts.title)el.innerHTML=`<div class="wmTitle">${esc(opts.title)}${opts.gear?`<button class="wmGear" title="Customize this menu">${ico('settings')}</button>`:''}</div>`;
  for(const it of items){
    if(isSep(it)){const h=document.createElement('div');h.className='wmSep';el.appendChild(h);continue}
    if(it.html){const d=document.createElement('div');d.className='wmHtml';d.innerHTML=it.html;if(it.wire)it.wire(d);el.appendChild(d);continue}
    const b=document.createElement('button');b.className='wmItem'+(it.disabled?' off':'');b.setAttribute('role','menuitem');
    b.innerHTML=`<span class="wmChk">${it.checked?ico('check'):''}</span><span class="wmIc">${it.icon?ico(it.icon):''}</span><span class="wmL">${esc(it.label)}</span><span class="wmK">${esc(it.key||'')}</span>${it.sub?`<span class="wmArr">${ico('chevron-right')}</span>`:''}`;
    if(it.sub){b.setAttribute('aria-haspopup','true');const go=()=>openSub(it.sub,b,el);b.onmouseenter=()=>{clearTimeout(subT);if(subOf!==b)subT=setTimeout(go,subEl?160:60)};b.onclick=(e)=>{e.stopPropagation();clearTimeout(subT);if(subOf!==b)go()}}
    else{b.onclick=(e)=>{e.stopPropagation();if(it.disabled)return;if(!it.keep)closePop();try{it.fn&&it.fn(e)}catch(err){console.warn(err)}};b.onmouseenter=()=>{clearTimeout(subT);if(subEl)subT=setTimeout(closeSub,220)}}
    el.appendChild(b)}
  el.addEventListener('scroll',closeSub);
  if(opts.gear){const g=el.querySelector('.wmGear');if(g)g.onclick=(e)=>{e.stopPropagation();opts.gear()}}
  if(el.querySelector('input[type=range]')&&window.SupWin)window.SupWin.fills(el);
  return el}
function popup(items,x,y,opts){closePop();opts=opts||{};const el=popupEl(items,opts);
  placePop(el,x,y,opts.anchor);popEl=el;popOnClose=opts.onClose||null;
  if(opts.hoverClose&&opts.anchor){let t=0;const leave=()=>{t=setTimeout(()=>{if(popEl===el&&!(subEl&&subEl.matches(':hover')))closePop()},260)},enter=()=>clearTimeout(t);el.addEventListener('mouseleave',leave);el.addEventListener('mouseenter',enter);opts.anchor.addEventListener('mouseleave',leave);opts.anchor.addEventListener('mouseenter',enter)}
  return el}
/* The side menu lives beside the menu, not inside it: inside it would be cut off by the menu's own edge. */
let subEl=null,subOf=null,subT=0;
function closeSub(){clearTimeout(subT);if(subEl){subEl.remove();subEl=null}if(subOf){subOf.classList.remove('open');subOf=null}}
function openSub(items,b,el){closeSub();if(!b.isConnected)return;const s=subMenu(typeof items==='function'?items():items);document.body.appendChild(s);const r=b.getBoundingClientRect(),m=el.getBoundingClientRect(),q=s.getBoundingClientRect();
  s.style.left=(m.right-3+q.width<=innerWidth-4?m.right-3:Math.max(4,m.left+3-q.width))+'px';s.style.top=clamp(r.top-5,4,Math.max(4,innerHeight-q.height-4))+'px';s.onmouseenter=()=>clearTimeout(subT);subEl=s;subOf=b;b.classList.add('open')}
function subMenu(items){const el=document.createElement('div');el.className='winMenu wmSubOpen';el.setAttribute('role','menu');for(const it of items){if(!it)continue;if(it.sep||it.label==='—'){const h=document.createElement('div');h.className='wmSep';el.appendChild(h);continue}
  const b=document.createElement('button');b.className='wmItem'+(it.disabled?' off':'');b.innerHTML=`<span class="wmChk">${it.checked?ico('check'):''}</span><span class="wmIc">${it.icon?ico(it.icon):''}</span><span class="wmL">${esc(it.label)}</span><span class="wmK">${esc(it.key||'')}</span>`;
  b.onclick=(e)=>{e.stopPropagation();if(it.disabled)return;closePop();try{it.fn&&it.fn(e)}catch(err){console.warn(err)}};el.appendChild(b)}return el}
document.addEventListener('pointerdown',(e)=>{if(popEl&&!popEl.contains(e.target)&&!(subEl&&subEl.contains(e.target))&&!(e.target.closest&&e.target.closest('.wmKeep')))closePop()},true);
window.addEventListener('keydown',(e)=>{if(e.key==='Escape'&&popEl){if(subEl)closeSub();else closePop();e.stopImmediatePropagation()}},true);
window.addEventListener('blur',()=>closePop());

/* another part of the editor owns the keyboard (dialog, 3D Studio, transform panel, point editor…) */
function keysBusy(){try{const mb=$('#modalBackEl');if(mb&&mb.classList.contains('show'))return true;if(window.Sup3D&&window.Sup3D.isOpen&&window.Sup3D.isOpen())return true;
  if(window.SupXForm&&window.SupXForm.isActive&&window.SupXForm.isActive())return true;if(S().lassoEdit||S().transform||S().xformOpen)return true;
  const ai=document.getElementById('aiWin');if(ai&&!ai.hidden&&ai.contains(document.activeElement))return true}catch(e){}return false}
/* ================= toolbar groups ================= */
const DEF_TB={groups:[['move'],['rectsel','ellipsesel','rowsel','colsel'],['lasso','polylasso'],['objsel','quicksel','wand'],['crop'],['plane','pcrop','pshape'],['frame'],['eyedropper','sampler','ruler','note','count','reference'],['heal','healbrush','patch'],['brush','mixer','recolor','histbrush'],['clone','patstamp'],['eraser','bgerase'],['gradient','fill'],['blur','sharpen','smudge'],['dodge','burn','sponge'],['pen'],['text'],['shape','outline'],['bone','puppet'],['hand','rotview','rotate'],['zoom'],['transform']],extras:[],show:{extras:true,arrows:true,seps:true},noExtraKeys:false};
const GROUP_KEYS={move:'V',rectsel:'M',ellipsesel:'M',lasso:'L',polylasso:'L',objsel:'W',quicksel:'W',wand:'W',crop:'C',pcrop:'C',frame:'K',eyedropper:'I',sampler:'I',ruler:'I',note:'I',count:'I',reference:'I',heal:'J',healbrush:'J',patch:'J',brush:'B',clone:'S',eraser:'E',bgerase:'E',gradient:'G',fill:'G',blur:'R',smudge:'R',pen:'P',text:'T',shape:'U',outline:'U',bone:'Q',puppet:'Q',hand:'H',rotate:'R',zoom:'Z',transform:'F'};
function tbCfg(){let c=LS.get('sup.tbcfg',null);if(!c||!Array.isArray(c.groups))c=JSON.parse(JSON.stringify(DEF_TB));
  const known=new Set(((UI()&&UI().TOOLS)||[]).map(t=>t.id));c.groups=c.groups.map(g=>(Array.isArray(g)?g:[]).filter(id=>known.has(id))).filter(g=>g.length);c.extras=(Array.isArray(c.extras)?c.extras:[]).filter(id=>known.has(id));
  const placed=new Set(c.groups.flat().concat(c.extras));for(const id of known)if(!placed.has(id)){const dg=DEF_TB.groups.findIndex(g=>g.includes(id));const host=dg>=0?c.groups.find(g=>g.some(x=>DEF_TB.groups[dg].includes(x))):null;if(host)host.push(id);else{/* the tools of all plugins share one button */const own=String(id).startsWith('plug.')&&c.groups.find(g=>String(g[0]).startsWith('plug.'));if(own)own.push(id);else c.groups.push([id])}}
  c.show=Object.assign({extras:true,arrows:true,seps:true},c.show||{});return c}
function keyOf(id){const own=window.SupKeyset&&window.SupKeyset.tool(id);if(own!=null)return own;const t=tool(id);return GROUP_KEYS[id]||(t&&t.key)||''}
const lastInGroup=LS.get('sup.tbLast',{});
function buildToolbar(){
  const bar=$('#toolBtnsEl');if(!bar)return;bar.innerHTML='';
  const q=($('#toolSearchEl')?.value||'').toLowerCase().trim(),cfg=tbCfg(),cur=S().tool;
  if(q){ // search shows every matching tool flat
    for(const t of (UI().TOOLS||[])){if(!(t.name.toLowerCase().includes(q)||t.id.includes(q)))continue;bar.appendChild(slotBtn([t.id],t.id,cfg))}
    if(!bar.children.length)bar.innerHTML='<div style="color:var(--x888888,#888888);font-size:11px;padding:8px">No tools match</div>';return}
  cfg.groups.forEach((g,gi)=>{let show=g.includes(cur)?cur:(lastInGroup[gi+':'+g[0]]&&g.includes(lastInGroup[gi+':'+g[0]])?lastInGroup[gi+':'+g[0]]:g[0]);
    const b=slotBtn(g,show,cfg);b.dataset.gi=gi;bar.appendChild(b);
    if(cfg.show.seps&&[0,4,6,7,12,17,18].includes(gi)&&gi<cfg.groups.length-1){const s=document.createElement('div');s.className='tsep';bar.appendChild(s)}});
  if(cfg.show.extras){const b=document.createElement('button');b.className='toolBtn tbExtra';b.title='Edit Toolbar…'+(cfg.extras.length?' · '+cfg.extras.length+' extra tool'+(cfg.extras.length>1?'s':''):'');b.innerHTML=ico('more-h','toolIc');
    b.onclick=(e)=>{e.stopPropagation();const items=cfg.extras.map(id=>{const t=tool(id);return {label:t.name,icon:t.icon,key:cfg.noExtraKeys?'':keyOf(id),checked:S().tool===id,fn:()=>setTool(id)}});if(items.length)items.push({sep:1});items.push({label:'Edit Toolbar…',icon:'settings',fn:customizeToolbar});popup(items,0,0,{anchor:b})};
    b.oncontextmenu=(e)=>{e.preventDefault();customizeToolbar()};bar.appendChild(b)}
  fitBar();
}
/* In a narrow window the search field turns into its icon first, then the tools move closer together. Only when that isn't enough there is a second row */
let fitQ=0,fitSeen=null;
function fitBar(){const box=$('#toolBarEl'),bar=$('#toolBtnsEl');if(!box||!bar)return;if(!fitSeen){fitSeen=new ResizeObserver(()=>fitBar());fitSeen.observe(box)}cancelAnimationFrame(fitQ);fitQ=requestAnimationFrame(()=>{if(document.activeElement&&document.activeElement.id==='toolSearchEl')return;const two=()=>{let t=null;for(const b of bar.children){if(!b.offsetParent||b.classList.contains('tsep'))continue;const y=b.offsetTop;if(t==null)t=y;else if(Math.abs(y-t)>8)return true}return false},C=box.classList;C.remove('fit1','fit2');if(!two())return;C.add('fit1');if(!two())return;C.add('fit2');if(two())C.remove('fit2')})}
function slotBtn(g,show,cfg){const t=tool(show)||{icon:'circle',name:show};
  const b=document.createElement('button');b.className='toolBtn'+(g.includes(S().tool)?' active':'')+(g.length>1&&cfg.show.arrows?' tbGroup':'');b.dataset.tool=show;
  const k=keyOf(show);b.title=t.name+(k?' ('+k+')':'');b.setAttribute('aria-label',t.name);b.innerHTML=ico(t.icon,'toolIc');
  const usable=!UI().canUseTool||UI().canUseTool(show);if(!usable){b.classList.add('off');b.title+=' — select or create a paintable layer first'}
  b.onclick=()=>{closePop();if(S().tool===show&&show==='hand'){C().fitZoom();return}setTool(show)};
  b.ondblclick=()=>{if(show==='hand')C().fitZoom();else if(show==='zoom')C().setZoom(1)};
  if(g.length>1){let ht=0;const open=()=>{const items=g.map(id=>{const T=tool(id);return {label:T.name,icon:T.icon,key:keyOf(id),checked:S().tool===id||(!g.includes(S().tool)&&id===show),fn:()=>{const gi=b.dataset.gi;if(gi!=null&&id!=='reference'){lastInGroup[gi+':'+g[0]]=id;LS.set('sup.tbLast',lastInGroup)}setTool(id);buildToolbar()}}});/* windows that belong to this family */for(const [id,l] of Object.entries(window.SupTbMore||{}))if(g.includes(id)&&l.length)items.push({sep:1},...l);popup(items,0,0,{anchor:b,hoverClose:true,cls:'wmFly'})};
    b.addEventListener('mouseenter',()=>{clearTimeout(ht);ht=setTimeout(()=>{if(b.matches(':hover'))open()},380)});b.addEventListener('mouseleave',()=>clearTimeout(ht));
    b.oncontextmenu=(e)=>{e.preventDefault();clearTimeout(ht);open()};
    let lp=0;b.addEventListener('pointerdown',(e)=>{if(e.pointerType!=='mouse'){lp=setTimeout(open,450)}});b.addEventListener('pointerup',()=>clearTimeout(lp))}
  return b}
let lastTool=null;function refreshToolbarState(){const t=S().tool;if(t===lastTool)return;lastTool=t;const cfg=tbCfg();const gi=t==='reference'?-1:cfg.groups.findIndex(g=>g.includes(t));if(gi>=0){lastInGroup[gi+':'+cfg.groups[gi][0]]=t;LS.set('sup.tbLast',lastInGroup)}buildToolbar();refreshTaskbar()}
setInterval(()=>{try{if(S()&&S().tool!==lastTool)refreshToolbarState()}catch(e){}},150);
// shortcuts: a family's letter picks its last-used tool, Shift+letter cycles through the family
window.addEventListener('keydown',(e)=>{const t=e.target,tag=((t&&t.tagName)||'').toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select'||(t&&t.isContentEditable))return;
  if(e.ctrlKey||e.metaKey||e.altKey||!/^[a-z]$/i.test(e.key||''))return;if(keysBusy())return;
  const L=e.key.toUpperCase(),cfg=tbCfg();const hidden=new Set(cfg.noExtraKeys?cfg.extras:[]);
  const gi=cfg.groups.findIndex(g=>g.some(id=>keyOf(id)===L&&!hidden.has(id)));
  let cand;if(gi>=0)cand=cfg.groups[gi].filter(id=>keyOf(id)===L);else{cand=cfg.extras.filter(id=>keyOf(id)===L&&!hidden.has(id));if(!cand.length)return}
  const cur=S().tool;let id;
  if(e.shiftKey){const i=cand.indexOf(cur);id=cand[(i+1)%cand.length]}
  else{if(cand.includes(cur)&&L!=='R')return void (e.preventDefault(),e.stopImmediatePropagation());const last=gi>=0?lastInGroup[gi+':'+cfg.groups[gi][0]]:null;id=cand.includes(last)?last:cand[0]}
  e.preventDefault();e.stopImmediatePropagation();setTool(id)},true);

/* ---------- Customize Toolbar ---------- */
function customizeToolbar(){closePop();const start=tbCfg();let cfg=JSON.parse(JSON.stringify(start));
  const box=UI().openModal(`<h2>Customize Toolbar</h2>
   <p class="ctbHelp">Drag tools into the order you like. Tools dropped onto each other share one slot. Tools you rarely need go into the list on the right: they move behind the “…” button at the end of the toolbar.</p>
   <div class="ctbWrap"><div class="ctbCol"><div class="ctbLab">Toolbar</div><div class="ctbList" id="ctbL"></div></div><div class="ctbCol"><div class="ctbLab">Extra Tools</div><div class="ctbList ctbExtras" id="ctbX"></div></div>
   <div class="ctbBtns"><button class="btn icBtn" id="ctbClear">${ico('trash-2')}<span>Clear Tools</span></button><button class="btn icBtn" id="ctbSave">${ico('download')}<span>Save Preset…</span></button><button class="btn icBtn" id="ctbLoad">${ico('upload')}<span>Load Preset…</span></button></div></div>
   <div class="ctbFoot"><span>Show:</span><button class="ctbShow" data-sh="extras" title="Show the “…” extra tools slot">${ico('more-h')}</button><button class="ctbShow" data-sh="arrows" title="Show family markers on grouped tools">${ico('corner-left-down')}</button><button class="ctbShow" data-sh="seps" title="Show separators between sections">${ico('minus')}</button>
   <label class="ctbChk wnDim"><input type="checkbox" id="ctbNoKeys"> No shortcuts for the extra tools</label></div>
   <div class="btnRow"><button class="btn" id="ctbReset">Restore Defaults</button><span style="flex:1"></span><button class="btn" id="ctbCancel">Cancel</button><button class="btn primary" id="ctbDone">Done</button></div>`);
  box.classList.add('wide','ctbBox');const q=(s)=>box.querySelector(s);let drag=null;
  const row=(id)=>{const t=tool(id);return `<div class="ctbRow" draggable="true" data-id="${id}" title="${esc(t.name)}">${ico(t.icon)}<span>${esc(t.name)}</span><kbd>${esc(keyOf(id))}</kbd></div>`};
  const draw=()=>{cfg.groups=cfg.groups.filter(g=>g.length);
    q('#ctbL').innerHTML=cfg.groups.map((g,gi)=>`<div class="ctbDrop" data-gap="${gi}"></div><div class="ctbGroup" data-g="${gi}">${g.map(row).join('')}</div>`).join('')+`<div class="ctbDrop" data-gap="${cfg.groups.length}"></div>`;
    q('#ctbX').innerHTML=cfg.extras.map(row).join('')||'<div class="ctbEmpty">Drag tools here to tuck them away</div>';
    box.querySelectorAll('.ctbShow').forEach(b=>b.classList.toggle('on',!!cfg.show[b.dataset.sh]));q('#ctbNoKeys').checked=!!cfg.noExtraKeys;
    box.querySelectorAll('.ctbRow').forEach(r=>{r.ondragstart=(e)=>{drag=r.dataset.id;e.dataTransfer.setData('text/plain',drag);e.dataTransfer.effectAllowed='move';r.classList.add('dragging')};r.ondragend=()=>{drag=null;box.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))}});
    const remove=(id)=>{for(const g of cfg.groups){const i=g.indexOf(id);if(i>=0)g.splice(i,1)}const j=cfg.extras.indexOf(id);if(j>=0)cfg.extras.splice(j,1)}; // in place: drop targets keep pointing at the same groups
    const zone=(el,onDrop)=>{el.ondragover=(e)=>{if(!drag)return;e.preventDefault();e.stopPropagation();el.classList.add('over')};el.ondragleave=()=>el.classList.remove('over');el.ondrop=(e)=>{e.preventDefault();e.stopPropagation();el.classList.remove('over');if(!drag)return;const id=drag;onDrop(id,e);drag=null;draw()}};
    box.querySelectorAll('.ctbGroup').forEach(G=>zone(G,(id,e)=>{const gg=cfg.groups[+G.dataset.g];if(!gg)return;const target=e.target.closest&&e.target.closest('.ctbRow');const before=target&&target.dataset.id!==id?target.dataset.id:null;remove(id);const at=before?gg.indexOf(before):-1;if(at>=0)gg.splice(at,0,id);else gg.push(id)}));
    box.querySelectorAll('.ctbDrop').forEach(D=>zone(D,(id)=>{const gap=+D.dataset.gap;const ref=cfg.groups[gap];remove(id);let at=ref?cfg.groups.indexOf(ref):cfg.groups.length;if(at<0)at=cfg.groups.length;cfg.groups.splice(at,0,[id])}));
    zone(q('#ctbX'),(id,e)=>{const target=e.target.closest&&e.target.closest('.ctbRow');remove(id);const at=target?cfg.extras.indexOf(target.dataset.id):-1;if(at>=0)cfg.extras.splice(at,0,id);else cfg.extras.push(id)})};
  box.querySelectorAll('.ctbShow').forEach(b=>b.onclick=()=>{cfg.show[b.dataset.sh]=!cfg.show[b.dataset.sh];draw()});
  q('#ctbNoKeys').onchange=(e)=>{cfg.noExtraKeys=e.target.checked};
  q('#ctbDone').onclick=()=>{if(!cfg.groups.some(g=>g.length)){cfg.groups=[['move']];cfg.extras=cfg.extras.filter(x=>x!=='move')}LS.set('sup.tbcfg',cfg);UI().closeModal();buildToolbar();toast('Toolbar updated')};
  q('#ctbCancel').onclick=()=>UI().closeModal();
  q('#ctbReset').onclick=()=>{cfg=JSON.parse(JSON.stringify(DEF_TB));cfg=Object.assign(cfg,{groups:tbCfgFrom(cfg).groups});draw()};
  q('#ctbClear').onclick=()=>{cfg.extras=cfg.extras.concat(cfg.groups.flat().filter(id=>id!=='move'));cfg.groups=[['move']];draw()};
  q('#ctbSave').onclick=()=>{const blob=new Blob([JSON.stringify({app:'supreme-toolbar',v:1,cfg},null,1)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='supreme-toolbar.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
  q('#ctbLoad').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=async()=>{try{const f=i.files[0];if(!f||f.size>200000)throw new Error('too big');const d=JSON.parse(await f.text());const c=d&&d.cfg;if(!c||!Array.isArray(c.groups))throw new Error('not a toolbar preset');
    const known=new Set(UI().TOOLS.map(t=>t.id));cfg={groups:c.groups.filter(Array.isArray).map(g=>g.filter(x=>typeof x==='string'&&known.has(x))).filter(g=>g.length).slice(0,60),extras:(Array.isArray(c.extras)?c.extras:[]).filter(x=>typeof x==='string'&&known.has(x)),show:{extras:!!(c.show||{}).extras,arrows:(c.show||{}).arrows!==false,seps:(c.show||{}).seps!==false},noExtraKeys:!!c.noExtraKeys};draw();supHint('Preset loaded — press Done to use it')}catch(e){toast('That file isn’t a toolbar preset')}};i.click()};
  draw()}
function tbCfgFrom(c){const save=LS.get('sup.tbcfg',null);LS.set('sup.tbcfg',c);const r=tbCfg();if(save)LS.set('sup.tbcfg',save);else{try{localStorage.removeItem('sup.tbcfg')}catch(e){}}return r}

/* ================= rich tooltips (icon-only UI) ================= */
let tipEl=null,tipT=0,tipFor=null;
function tipText(el){return el.getAttribute('data-tip')||''}
function showTip(el){const t=tipText(el);if(!t)return;if(!tipEl){tipEl=document.createElement('div');tipEl.className='supTip';document.body.appendChild(tipEl)}
  const m=t.match(/^(.*?)\s*\(([^()]{1,16})\)\s*(—.*)?$/);tipEl.innerHTML=m?`<b>${esc(m[1])}</b><kbd>${esc(m[2])}</kbd>${m[3]?`<span>${esc(m[3].replace(/^—\s*/,''))}</span>`:''}`:`<b>${esc(t.split(' — ')[0])}</b>${t.includes(' — ')?`<span>${esc(t.split(' — ').slice(1).join(' — '))}</span>`:''}`;
  tipEl.classList.add('show');const r=el.getBoundingClientRect(),tr=tipEl.getBoundingClientRect();let x=r.left+r.width/2-tr.width/2,y=r.bottom+8;if(y+tr.height>innerHeight-4)y=r.top-tr.height-8;
  tipEl.style.left=clamp(x,4,innerWidth-tr.width-4)+'px';tipEl.style.top=clamp(y,4,innerHeight-tr.height-4)+'px'}
function hideTip(){clearTimeout(tipT);tipFor=null;if(tipEl)tipEl.classList.remove('show')}
document.addEventListener('mouseover',(e)=>{if(LS.get('sup.richTips',true)===false)return;const el=e.target.closest&&e.target.closest('[title],[data-tip]');if(!el||el===tipFor)return;
  if(el.closest('.winMenu')||el.tagName==='CANVAS'||el.closest('#overlayCanvasEl'))return;
  if(el.hasAttribute('title')){const t=el.getAttribute('title');if(t){el.setAttribute('data-tip',t);if(!el.getAttribute('aria-label')&&!el.textContent.trim())el.setAttribute('aria-label',t)}el.removeAttribute('title')}
  hideTip();tipFor=el;tipT=setTimeout(()=>{if(tipFor===el&&el.isConnected&&el.matches(':hover')&&!popEl)showTip(el)},520)},true);
document.addEventListener('mouseout',(e)=>{if(tipFor&&!(e.relatedTarget&&tipFor.contains(e.relatedTarget)))hideTip()},true);
['pointerdown','wheel','keydown'].forEach(ev=>document.addEventListener(ev,hideTip,true));
// buttons that lost their words keep a name: label icon buttons from their own text
function labelIcons(){document.querySelectorAll('.icBtn,.iconBtn,.pill').forEach(b=>{if(b.hasAttribute('title')||b.hasAttribute('data-tip'))return;const s=b.querySelector('span');const t=(s&&s.textContent||b.textContent||'').trim();if(t)b.setAttribute('title',t)})}
let lblT=0;new MutationObserver(()=>{clearTimeout(lblT);lblT=setTimeout(labelIcons,150)}).observe(document.documentElement,{childList:true,subtree:true});
function iconOnly(on){document.body.classList.toggle('iconOnly',!!on);LS.set('sup.iconOnly',!!on)}

/* ================= contextual task bar ================= */
let tb=null;
function tbPos(){return LS.get('sup.taskbarPos',null)}
function taskbarOn(){return LS.get('sup.taskbar',true)!==false}
function ensureTaskbar(){if(tb)return tb;const main=$('#mainEl');if(!main)return null;tb=document.createElement('div');tb.id='supTaskbar';tb.setAttribute('role','toolbar');tb.setAttribute('aria-label','Contextual task bar');main.appendChild(tb);
  tb.addEventListener('pointerdown',(e)=>{const g=e.target.closest('.tbGrip');if(!g)return;e.preventDefault();const r=tb.getBoundingClientRect(),mr=main.getBoundingClientRect(),ox=e.clientX-r.left,oy=e.clientY-r.top;
    const mv=(ev)=>{const x=clamp(ev.clientX-mr.left-ox,0,mr.width-r.width),y=clamp(ev.clientY-mr.top-oy,0,mr.height-r.height);tb.style.left=x+'px';tb.style.top=y+'px';tb.style.bottom='auto';tb.style.transform='none';tb._pos={x:x/mr.width,y:y/mr.height}};
    const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);if(tb._pos)LS.set('sup.taskbarPos',tb._pos)};window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
  return tb}
function placeTaskbar(){if(!tb)return;const p=tbPos(),main=$('#mainEl');if(p&&main){const mr=main.getBoundingClientRect(),r=tb.getBoundingClientRect();tb.style.left=clamp(p.x*mr.width,0,Math.max(0,mr.width-r.width))+'px';tb.style.top=clamp(p.y*mr.height,0,Math.max(0,mr.height-r.height))+'px';tb.style.bottom='auto';tb.style.transform='none'}else{tb.style.left='';tb.style.top='';tb.style.bottom='';tb.style.transform='';tb.style.maxWidth='';
  // between columns of reference images the bar stands under the canvas, not over them
  if(main&&window.SupRefs&&window.SupRefs.sides()){const v=$('#viewPortEl').getBoundingClientRect(),mr=main.getBoundingClientRect();tb.style.left=(v.left+v.width/2-mr.left)+'px';tb.style.maxWidth=Math.max(120,v.width-16)+'px'}}}
function tbBtn(icon,tip,fn,text,cls){return {icon,tip,fn,text,cls}}
// buttons of AI features: gone when everything AI is removed (supreme-noai.js)
const noAI=()=>!!(window.SupNoAI&&window.SupNoAI.on),aiBtn=(b)=>noAI()?null:b;
function taskItems(){const t=S().tool,A=C().getActive(),hasSel=!C().hasSel||C().hasSel(),gs=P()&&P().gradSession;
  if(t==='gradient'||gs){const g=P().grad();return {kind:'grad',html:`<button class="tbGradSw" data-a="gpre" data-tip="Gradient presets — click to choose" style="background:${P().gradCss(g)}"></button><button class="tbB tbChev" data-a="gpre" data-tip="Gradient presets">${ico('chevron-down')}</button>
    <select class="tbSel" data-a="gtype" data-tip="Gradient type">${[['linear','Linear'],['radial','Radial'],['angle','Angle'],['reflected','Reflected'],['diamond','Diamond']].map(o=>`<option value="${o[0]}" ${g.type===o[0]?'selected':''}>${o[1]}</option>`).join('')}</select>
    <button class="tbB${g.reverse?' on':''}" data-a="grev" data-tip="Reverse colours">${ico('arrow-left-right')}</button><button class="tbB" data-a="gedit" data-tip="Edit gradient…">${ico('sliders-horizontal')}</button>
    <span class="tbMid" data-tip="Midpoint — where the two halves meet"><input type="range" min="5" max="95" value="${Math.round((g.bias||0.5)*100)}" data-a="gbias"></span>
    ${gs?`<button class="tbB" data-a="gok" data-tip="Apply gradient (Enter)">${ico('check')}</button><button class="tbB" data-a="gx" data-tip="Cancel (Esc)">${ico('x')}</button>`:''}`}}
  if(A&&A.frame&&(t==='frame'||t==='move')){return {kind:'frame',btns:[tbBtn('image-plus','Place image in frame…',()=>P().pickFrameImage(A),'Place image'),tbBtn('maximize-2','Fill frame',()=>P().refitFrame(A,'fill')),tbBtn('scan','Fit inside frame',()=>P().refitFrame(A,'fit')),tbBtn('trash-2','Clear frame',()=>P().clearFrame(A))]}}
  if(hasSel)return {kind:'sel',btns:[
    aiBtn(tbBtn('sparkles','Prompt to edit — ask Claude to change the selected area',()=>{try{window.SupAI.open()}catch(e){toast('Ask Claude isn’t available')}},'Prompt to edit')),
    tbBtn('brush','Modify the selection: feather, expand, contract',(e)=>popup([{label:'Feather…',fn:()=>runMenu('Feather…')},{label:'Expand +4',fn:()=>C().selGrow(4)},{label:'Contract −4',fn:()=>C().selGrow(-4)},{label:'Feather +2',fn:()=>C().selFeather(2)},{sep:1},{label:'Transform selection',fn:()=>runMenu('Transform selection (move/scale)')},{label:'Edit lasso points',fn:()=>runMenu('Edit lasso points')}],0,0,{anchor:e.currentTarget})),
    tbBtn('scan','Select and Mask: clean edges, hair and fur',()=>runMenu('Select and Mask…')),
    tbBtn('contrast','Invert selection (Shift+Ctrl+I)',()=>{C().selInvert();refreshTaskbar()}),
    tbBtn('square-dashed','Create mask from selection',()=>runMenu('Add / Show Mask')),
    tbBtn('paint-bucket','Fill selection with the foreground colour',()=>runMenu('Fill with foreground')),
    tbBtn('copy','New layer via copy (Ctrl+J)',()=>runMenu('Layer via Copy','Layer via copy')),
    tbBtn('crop','Crop to selection',()=>cropToSel()),
    tbBtn('more-h','More',(e)=>popup([{label:'Layer via Cut',fn:()=>runMenu('Layer via Cut','Layer via cut')},{label:'New guides from selection',fn:()=>P().guidesFromSel()},{label:'Select subject',ai:true,fn:()=>runMenu('Select Subject')},{sep:1},...tbMenu()],0,0,{anchor:e.currentTarget})),
    tbBtn('','Deselect (Ctrl+D)',()=>{C().selClear();refreshTaskbar()},'Deselect','tbText')]};
  const over=UI().pastedOver&&UI().pastedOver(),put=over?[tbBtn('layers-2','Make it part of '+over.name+' — it can’t be moved on its own any more then',()=>{UI().ontoBelow();lastTbSig='';refreshTaskbar()},'Put it on '+over.name)]:[];
  return {kind:'none',btns:[...put,aiBtn(tbBtn('user-round','Select subject',()=>runMenu('Select Subject'),'Select subject')),tbBtn('obj-select','Object selection tool (W)',()=>setTool('objsel')),noAI()?tbBtn('image-minus','Remove a plain background',()=>runMenu('Remove Plain Background…')):tbBtn('image-minus','Remove Background',()=>runMenu('Remove Background')),tbBtn('image-plus','Add an image from your device',()=>{const f=$('#fileInput');f?f.click():toast('Use File › Open')}),tbBtn('maximize-2','Free transform (F)',()=>setTool('transform')),tbBtn('frame','Frame tool (K)',()=>setTool('frame')),tbBtn('more-h','More',(e)=>popup(tbMenu(),0,0,{anchor:e.currentTarget}))]}}
function tbMenu(){return [{label:'Hide contextual task bar',fn:()=>{LS.set('sup.taskbar',false);refreshTaskbar();toast('Task bar hidden — View › Contextual Task Bar brings it back')}},{label:'Reset bar position',fn:()=>{try{localStorage.removeItem('sup.taskbarPos')}catch(e){}placeTaskbar()}},{label:(LS.get('sup.taskbarPin',false)?'✓ ':'')+'Pin bar position',fn:()=>LS.set('sup.taskbarPin',!LS.get('sup.taskbarPin',false))}]}
function cropToSel(){runMenu('Crop to selection')}
let lastTbSig='';
function refreshTaskbar(){const bar=ensureTaskbar();if(!bar)return;
  if(!taskbarOn()||document.body.classList.contains('panelsHidden')||!S().layers||!S().layers.length){bar.style.display='none';lastTbSig='';return}
  let it;try{it=taskItems();if(it.btns)it.btns=it.btns.filter(Boolean)}catch(e){bar.style.display='none';return}
  if(it.kind!=='sel'&&window.SupTracks&&window.SupTracks.active()){bar.style.display='none';lastTbSig='';return} // the page is small while the timeline is open
  const sig=it.kind+'|'+(it.html||it.btns.map(b=>b.tip).join(','));if(sig===lastTbSig&&bar.style.display!=='none')return;lastTbSig=sig;bar.style.display='';
  bar.innerHTML='<span class="tbGrip" data-tip="Drag to move the bar">'+ico('grip-vertical')+'</span>'+(it.html||it.btns.map((b,i)=>`<button class="tbB ${b.cls||''}${b.text&&!b.cls?' tbWide':''}" data-i="${i}" data-tip="${esc(b.tip)}" aria-label="${esc(b.tip.split(' — ')[0])}">${b.icon?ico(b.icon):''}${b.text?`<span>${esc(b.text)}</span>`:''}</button>`).join(''));
  if(it.btns)bar.querySelectorAll('[data-i]').forEach(el=>el.onclick=(e)=>{e.stopPropagation();it.btns[+el.dataset.i].fn(e)});
  if(it.html){bar.querySelectorAll('[data-a]').forEach(el=>{const a=el.dataset.a;
    if(a==='gpre')el.onclick=(e)=>gradientPopup(e.currentTarget);
    if(a==='gtype')el.onchange=()=>{P().grad().type=el.value;if(P().gradSession)P().live();P().refreshOpts();lastTbSig=''};
    if(a==='grev')el.onclick=()=>{const g=P().grad();g.reverse=!g.reverse;if(P().gradSession)P().live();P().refreshOpts();lastTbSig='';refreshTaskbar()};
    if(a==='gedit')el.onclick=()=>P().gradientEditor();
    if(a==='gbias'){el.oninput=()=>{P().grad().bias=clamp(+el.value/100,0.05,0.95);if(P().gradSession)P().live(true)};el.onchange=()=>{if(P().gradSession)P().live()}}
    if(a==='gok')el.onclick=()=>P().commitGrad();if(a==='gx')el.onclick=()=>P().cancelGrad()})}
  if(!LS.get('sup.taskbarPin',false)||!tbPos())placeTaskbar();else placeTaskbar()}
setInterval(()=>{try{if(window.SupTools&&window.SupTools._drawing&&window.SupTools._drawing())return;const sp=S().selPath;if(sp!==refreshTaskbar._sp){refreshTaskbar._sp=sp;refreshTaskbar._sel=!!sp&&C().hasSel()}const sel=refreshTaskbar._sel,k=(S().tool||'')+'|'+sel+'|'+S().activeId+'|'+S().hIndex+'|'+(P()&&P().gradSession?1:0);if(k!==refreshTaskbar._k){refreshTaskbar._k=k;lastTbSig='';refreshTaskbar()}}catch(e){}},300);
function gradientPopup(anchor){const G=P().GPRESETS,cu=P().customPresets();const groups=Object.assign({},G);if(cu.length)groups.Custom=cu.map(c=>[c.name,c.stops]);
  const html=`<div class="gpWrap">${Object.keys(groups).map(k=>`<details ${k==='Basics'?'open':''}><summary>${ico('folder')}<span>${esc(k)}</span></summary><div class="gpSw">${groups[k].map((it,i)=>`<button class="gpB" data-k="${esc(k)}" data-i="${i}" title="${esc(it[0])}" style="background:${P().presetCss(it[1])}"></button>`).join('')}</div></details>`).join('')}</div>`;
  const el=popup([{html,wire:(d)=>{d.querySelectorAll('.gpB').forEach(b=>b.onclick=()=>{const it=groups[b.dataset.k][+b.dataset.i];P().setPreset(it[1],it[0]);P().refreshOpts();lastTbSig='';refreshTaskbar();closePop()})}},{sep:1},{label:'Gradient Editor…',icon:'sliders-horizontal',fn:()=>P().gradientEditor()}],0,0,{anchor,title:'Gradients',cls:'wmWide'});return el}

/* ================= right-click popups ================= */
const BRUSHY=['brush','eraser','bgerase','clone','heal','healbrush','blur','smudge','quicksel','mixer','recolor','histbrush','patstamp'];
const SELY=['rectsel','ellipsesel','rowsel','colsel','lasso','polylasso','wand','objsel','patch'];
function ctxPrefs(kind,defs){const p=LS.get('sup.ctx.'+kind,null);const o={};for(const k of Object.keys(defs))o[k]=p&&k in p?!!p[k]:defs[k];return o}
const CTX={brush:{name:'Brushes',text:'Opens when you right-click with a brush, eraser or retouching tool.',ic:{size:'scaling',hard:'circle-dot',opacity:'droplet',flow:'waves',search:'search',recent:'history',presets:'folder'},
    how:{size:'1 to 2000 px',hard:'Crisp or soft edge',opacity:'How see-through a stroke is',flow:'How quickly the paint builds up',search:'Find a brush by its name',recent:'The last 8 brushes, for the Brush tool',presets:'All brushes sorted into folders, for the Brush tool'},make:(pr)=>brushItems(pr)},
  sel:{name:'Selections',text:'Opens when you right-click with a selection tool.',ic:{deselect:'x',inverse:'contrast',feather:'blend',transform:'maximize-2',viacopy:'copy',viacut:'scissors',fill:'paint-bucket',mask:'circle-half',crop:'crop',guides:'pencil-ruler',subject:'user-round',all:'scan'},how:{deselect:'Ctrl+D',all:'Ctrl+A',inverse:'Shift+Ctrl+I',viacopy:'Ctrl+J',viacut:'Shift+Ctrl+J'},make:(pr)=>selItems(pr)},
  gen:{name:'Canvas',text:'Opens when you right-click with any other tool.',ic:{undo:'undo-2',redo:'redo-2',paste:'clipboard-paste',selall:'scan',desel:'x',fit:'expand',hundred:'search',taskbar:'app-window',toolbar:'wrench'},how:{undo:'Ctrl+Z',redo:'Shift+Ctrl+Z',paste:'Ctrl+V',selall:'Ctrl+A',desel:'Ctrl+D',fit:'0',hundred:'1'},make:(pr)=>genItems(pr)}};
function customizePopup(kind,defs,labels){closePop();const cur=ctxPrefs(kind,defs),D=CTX[kind],small=kind!=='brush';
  const box=UI().openModal(`<h2 data-sub="${D.name}">Customize right-click menu</h2><p>${D.text} Pick what you want in it.</p><div class="wn2 menuC"><div class="wnL${small?' sm':''}">${Object.keys(defs).map(k=>`<label class="wnO"${k==='subject'?' data-ai':''}><i>${ico(D.ic[k]||'check')}</i><span>${esc(labels[k]||k)}${D.how[k]?`<small>${esc(D.how[k])}</small>`:''}</span><input type="checkbox" class="wnSw" data-k="${k}" ${cur[k]?'checked':''}></label>`).join('')}</div>
   <div data-x><div class="wnV top"></div><p class="wnN">What it looks like</p></div></div>
  <div class="btnRow"><button class="btn" id="cpReset">Restore defaults</button><span style="flex:1"></span><button class="btn" id="cpX">Cancel</button><button class="btn primary" id="cpOk">OK</button></div>`);
  const ck=[...box.querySelectorAll('.wnL [data-k]')],host=box.querySelector('.wnV'),now=()=>{const o={};for(const c of ck)o[c.dataset.k]=c.checked;return o};
  const show=()=>{const [it,o]=D.make(now());if(!it.some(q=>q&&!q.sep))it.push({label:'Nothing is switched on',disabled:true});const el=popupEl(it,Object.assign({},o,{gear:null}));el.inert=true;el.setAttribute('aria-hidden','true');host.replaceChildren(el)};
  for(const c of ck)c.onchange=show;show();
  box.querySelector('#cpX').onclick=()=>UI().closeModal();box.querySelector('#cpReset').onclick=()=>{for(const c of ck)c.checked=!!defs[c.dataset.k];show()};
  box.querySelector('#cpOk').onclick=()=>{LS.set('sup.ctx.'+kind,now());UI().closeModal();toast('Right-click menu updated')}}
function brushState(){const t=S().tool;const map={brush:'brush',eraser:'eraser',bgerase:'bgerase',clone:'clone',heal:'heal',healbrush:'healBrush',blur:'blur',smudge:'smudge'};if(t==='quicksel')return null;if(t==='healbrush')return window.SupHeal.own();if(window.SupBrushTools&&window.SupBrushTools[t])return window.SupBrushTools[t]();const k=map[t]||'brush';S()[k]=S()[k]||{size:40};return S()[k]}
const BP_DEF={size:true,hard:true,opacity:false,flow:false,search:true,recent:true,presets:true},BP_LAB={size:'Size',hard:'Hardness',opacity:'Opacity',flow:'Flow',search:'Search brushes',recent:'Recent brushes',presets:'Brush preset folders'};
function brushPopup(x,y){const t=S().tool;
  if(t==='quicksel'){const html=`<div class="bpRow"><label>Size:</label><input type="number" class="bpNum" id="bpS" min="4" max="300" value="${S().qsSize||30}"> px</div><input type="range" class="bpR" id="bpSR" min="4" max="300" value="${S().qsSize||30}">`;
    popup([{html,wire:(d)=>{const n=d.querySelector('#bpS'),r=d.querySelector('#bpSR');const set=(v)=>{S().qsSize=clamp(+v||30,4,300);n.value=S().qsSize;r.value=S().qsSize;P().refreshOpts()};n.oninput=()=>set(n.value);r.oninput=()=>set(r.value)}}],x,y,{title:'Quick Selection',cls:'wmWide wmKeep'});return}
  const [it,o]=brushItems(ctxPrefs('brush',BP_DEF));popup(it,x,y,o)}
/* what is in the menu of the brushes: [items, options for popup()] */
function brushItems(pr){const t=S().tool,B=brushState()||S().brush,hasH=B.hardness!=null,hasO=B.opacity!=null,hasF=B.flow!=null;
  const recent=LS.get('sup.recentBrushes',[]);const presets=(window.SupBrushX&&window.SupBrushX.presets)?window.SupBrushX.presets():[];
  const folders={'General Brushes':[],'Dry Media Brushes':[],'Wet Media Brushes':[],'Manga & Ink':[],'Special Effects Brushes':[],'My Brushes':[]};
  presets.forEach((p,i)=>{const n=p.name.toLowerCase();const f=/manga|ink|pen/.test(n)?'Manga & Ink':/pencil|chalk|grain/.test(n)?'Dry Media Brushes':/water|glaze|marker/.test(n)?'Wet Media Brushes':/air/.test(n)?'Special Effects Brushes':i<((window.SupBrushX||{}).BUILT||14)?(p.dyn?'Special Effects Brushes':'General Brushes'):'My Brushes';folders[f].push(i)});
  const tip=(p)=>{const sz=Math.max(4,Math.min(26,(p.size||20)/3)),h=(p.hardness==null?100:p.hardness);return `<i class="bpTip" style="width:${sz}px;height:${sz}px;background:radial-gradient(circle,#222 ${h*0.6}%,rgba(34,34,34,0) 72%)"></i>`};
  const html=`<div class="bpTop"><div class="bpPrev"><i id="bpPv"></i></div><div class="bpCtl">
    ${pr.size?`<div class="bpRow"><label>Size:</label><input type="number" class="bpNum" id="bpS" min="1" max="2000" value="${Math.round(B.size||20)}"> px</div><input type="range" class="bpR" id="bpSR" min="1" max="500" value="${Math.round(B.size||20)}">`:''}
    ${pr.hard&&hasH?`<div class="bpRow"><label>Hardness:</label><input type="number" class="bpNum" id="bpH" min="0" max="100" value="${Math.round(B.hardness)}"> %</div><input type="range" class="bpR" id="bpHR" min="0" max="100" value="${Math.round(B.hardness)}">`:''}
    ${pr.opacity&&hasO?`<div class="bpRow"><label>Opacity:</label><input type="number" class="bpNum" id="bpO" min="1" max="100" value="${Math.round(B.opacity)}"> %</div><input type="range" class="bpR" id="bpOR" min="1" max="100" value="${Math.round(B.opacity)}">`:''}
    ${pr.flow&&hasF?`<div class="bpRow"><label>Flow:</label><input type="number" class="bpNum" id="bpF" min="1" max="100" value="${Math.round(B.flow)}"> %</div><input type="range" class="bpR" id="bpFR" min="1" max="100" value="${Math.round(B.flow)}">`:''}
    </div></div>
    ${pr.search?`<div class="bpSearch">${ico('search')}<input id="bpQ" placeholder="Search Brushes"></div>`:''}
    ${pr.recent&&recent.length&&t==='brush'?`<div class="bpRecent">${recent.slice(0,8).map(n=>{const i=presets.findIndex(p=>p.name===n);return i<0?'':`<button class="bpRc" data-p="${i}" title="${esc(n)}">${tip(presets[i])}</button>`}).join('')}</div>`:''}
    ${pr.presets&&t==='brush'?`<div class="bpFolders" id="bpFo">${Object.keys(folders).filter(f=>folders[f].length).map(f=>`<details><summary>${ico('folder')}<span>${esc(f)}</span></summary>${folders[f].map(i=>`<button class="bpPre${S().brushPreset===presets[i].name?' on':''}" data-p="${i}">${tip(presets[i])}<span>${esc(presets[i].name)}</span><em>${presets[i].size}</em></button>`).join('')}</details>`).join('')}</div>`:''}`;
  return [[{html,wire:(d)=>{
    const pv=()=>{const e=d.querySelector('#bpPv');if(!e)return;const s=clamp((B.size||20)/2.2,4,60),h=B.hardness==null?100:B.hardness;e.style.width=e.style.height=s+'px';e.style.background=`radial-gradient(circle,#111 ${h*0.62}%,rgba(17,17,17,0) 71%)`};
    const pair=(n,r,key,mn,mx)=>{const N=d.querySelector(n),R=d.querySelector(r);if(!N)return;const set=(v)=>{B[key]=clamp(Math.round(+v||mn),mn,mx);N.value=B[key];R.value=Math.min(+R.max,B[key]);pv();try{UI().buildOptions();UI().refreshInspector&&UI().refreshInspector()}catch(e){}};N.oninput=()=>set(N.value);R.oninput=()=>set(R.value)};
    pair('#bpS','#bpSR','size',1,2000);pair('#bpH','#bpHR','hardness',0,100);pair('#bpO','#bpOR','opacity',1,100);pair('#bpF','#bpFR','flow',1,100);pv();
    const q=d.querySelector('#bpQ');if(q)q.oninput=()=>{const v=q.value.toLowerCase();d.querySelectorAll('.bpPre').forEach(b=>{const m=!v||b.textContent.toLowerCase().includes(v);b.style.display=m?'':'none'});d.querySelectorAll('.bpFolders details').forEach(det=>{if(v)det.open=[...det.querySelectorAll('.bpPre')].some(b=>b.style.display!=='none')})};
    d.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{const p=presets[+b.dataset.p];if(!p)return;try{window.SupBrushX.applyPreset(p)}catch(e){}const r=[p.name].concat(LS.get('sup.recentBrushes',[]).filter(n=>n!==p.name)).slice(0,8);LS.set('sup.recentBrushes',r);try{UI().buildOptions();UI().refreshInspector&&UI().refreshInspector()}catch(e){}closePop();toast('Brush: '+p.name)});
  }}],{title:(tool(t)||{}).name||'Brush',cls:'wmBrush wmKeep',gear:()=>customizePopup('brush',BP_DEF,BP_LAB)}]}
const SEL_DEF={deselect:true,inverse:true,feather:true,transform:true,viacopy:true,viacut:true,fill:true,mask:true,crop:true,guides:false,subject:true,all:true},SEL_LAB={deselect:'Deselect',inverse:'Select Inverse',feather:'Feather…',transform:'Transform Selection',viacopy:'Layer via Copy',viacut:'Layer via Cut',fill:'Fill',mask:'Add mask from selection',crop:'Crop to selection',guides:'New guides from selection',subject:'Select subject',all:'Select all'};
function selPopup(x,y){const [it,o]=selItems(ctxPrefs('sel',SEL_DEF));popup(it,x,y,o)}
function selItems(pr){const has=C().hasSel();const it=[];
  if(pr.deselect)it.push({label:'Deselect',key:'Ctrl+D',disabled:!has,fn:()=>C().selClear()});
  if(pr.all)it.push({label:'Select All',key:'Ctrl+A',fn:()=>C().selAll()});
  if(pr.inverse)it.push({label:'Select Inverse',key:'Shift+Ctrl+I',disabled:!has,fn:()=>C().selInvert()});
  if(pr.subject)it.push({label:'Select Subject',ai:true,fn:()=>runMenu('Select Subject')});
  if(pr.feather)it.push({label:'Feather…',disabled:!has,fn:()=>runMenu('Feather…')});
  if(pr.transform)it.push({label:'Transform Selection',disabled:!has,fn:()=>runMenu('Transform selection (move/scale)')});
  it.push({sep:1});
  if(pr.viacopy)it.push({label:'Layer via Copy',key:'Ctrl+J',disabled:!has,fn:()=>runMenu('Layer via Copy','Layer via copy')});
  if(pr.viacut)it.push({label:'Layer via Cut',key:'Shift+Ctrl+J',disabled:!has,fn:()=>runMenu('Layer via Cut','Layer via cut')});
  if(pr.fill)it.push({label:'Fill with Foreground',disabled:!has,fn:()=>runMenu('Fill with foreground')});
  if(pr.mask)it.push({label:'Mask from Selection',disabled:!has,fn:()=>runMenu('Add / Show Mask')});
  if(pr.crop)it.push({label:'Crop to Selection',disabled:!has,fn:cropToSel});
  if(pr.guides)it.push({label:'New Guides from Selection',disabled:!has,fn:()=>P().guidesFromSel()});
  return [it,{title:'Selection',gear:()=>customizePopup('sel',SEL_DEF,SEL_LAB)}]}
function layersAt(p){const out=[];try{C().eachLeaf(null,L=>{if(L.visible===false||!L.canvas)return;const lx=Math.floor(p.x-(L.x||0)),ly=Math.floor(p.y-(L.y||0));if(lx<0||ly<0||lx>=L.canvas.width||ly>=L.canvas.height)return;
  try{if(L.canvas.getContext('2d').getImageData(lx,ly,1,1).data[3]>8)out.push(L)}catch(e){}})}catch(e){}return out.reverse()}
function movePopup(x,y,p){const Ls=layersAt(p);const it=Ls.slice(0,15).map(L=>({label:L.name,icon:L.frame?'frame':'layers',checked:L.id===S().activeId,fn:()=>{S().activeId=L.id;try{C().render();UI().refreshInspector&&UI().refreshInspector();typeof refreshLayersUI==='function'&&refreshLayersUI()}catch(e){}try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}refreshTaskbar()}}));
  if(!it.length)it.push({label:'No layer here',disabled:true});it.push({sep:1},{label:'Free Transform',key:'F',fn:()=>setTool('transform')},{label:'Bring Forward',fn:()=>runMenu('Bring Forward')},{label:'Send Backward',fn:()=>runMenu('Send Backward')});
  popup(it,x,y,{title:'Layers under the pointer'})}
function eyePopup(x,y,p){const SZ=[[1,'Point Sample'],[3,'3 by 3 Average'],[5,'5 by 5 Average'],[11,'11 by 11 Average'],[31,'31 by 31 Average'],[51,'51 by 51 Average'],[101,'101 by 101 Average']];
  const c=P().sampleAt(p),h=P().hex(c);
  popup(SZ.map(s=>({label:s[1],checked:((S().eyeSize|0)||1)===s[0],fn:()=>{S().eyeSize=s[0];P().refreshOpts()}})).concat([{sep:1},{label:'Copy Color as HEX ('+h+')',fn:()=>{try{navigator.clipboard.writeText(h);toast('Copied '+h)}catch(e){C().toast(h,6000,null,true)}}},{label:'Copy as rgb()',fn:()=>{const t=`rgb(${c.r}, ${c.g}, ${c.b})`;try{navigator.clipboard.writeText(t);toast('Copied '+t)}catch(e){toast(t)}}}]),x,y,{title:'Sample'})}
const GEN_DEF={undo:true,redo:true,paste:true,selall:true,desel:true,fit:true,hundred:true,taskbar:false,toolbar:false},GEN_LAB={undo:'Undo',redo:'Redo',paste:'Paste',selall:'Select All',desel:'Deselect',fit:'Fit on Screen',hundred:'100%',taskbar:'Show/Hide task bar',toolbar:'Edit Toolbar…'};
function genPopup(x,y){const [it,o]=genItems(ctxPrefs('gen',GEN_DEF));popup(it,x,y,o)}
function genItems(pr){const it=[];
  if(pr.undo)it.push({label:'Undo',key:'Ctrl+Z',fn:()=>C().undo()});if(pr.redo)it.push({label:'Redo',key:'Shift+Ctrl+Z',fn:()=>C().redo()});if(pr.paste){it.push({label:'Paste',key:'Ctrl+V',fn:()=>runMenu('Paste')});const A=C().getActive();if(A&&!A.adj&&!C().isGroup(A))it.push({label:'Paste onto This Layer',fn:()=>UI().pasteOnto()});if(C().hasSel())it.push({label:'Paste into Selection',fn:()=>UI().pasteInto()})}
  it.push({sep:1});if(pr.selall)it.push({label:'Select All',key:'Ctrl+A',fn:()=>C().selAll()});if(pr.desel)it.push({label:'Deselect',key:'Ctrl+D',disabled:!C().hasSel(),fn:()=>C().selClear()});
  it.push({sep:1});if(pr.fit)it.push({label:'Fit on Screen',key:'0',fn:()=>C().fitZoom()});if(pr.hundred)it.push({label:'100%',key:'1',fn:()=>C().setZoom(1)});
  if(pr.taskbar)it.push({label:'Contextual Task Bar',checked:taskbarOn(),fn:()=>{LS.set('sup.taskbar',!taskbarOn());refreshTaskbar()}});if(pr.toolbar)it.push({label:'Edit Toolbar…',fn:customizeToolbar});
  return [it,{title:(tool(S().tool)||{}).name||'Canvas',gear:()=>customizePopup('gen',GEN_DEF,GEN_LAB)}]}
function canvasContext(e){const t=S().tool;const r=$('#overlayCanvasEl').getBoundingClientRect(),p={x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH};
  if(t==='polylasso'||(t==='pen')||(t==='bone')||(t==='puppet'))return false; // those tools use right-click themselves
  if(BRUSHY.includes(t))brushPopup(e.clientX,e.clientY);
  else if(SELY.includes(t))selPopup(e.clientX,e.clientY);
  else if(t==='gradient'){if(P().gradSession)return false;const a=document.createElement('span');{const q=window.SupView.raw(e);a.style.cssText=`position:fixed;left:${q[0]}px;top:${q[1]}px;width:1px;height:1px`};document.body.appendChild(a);gradientPopup(a);setTimeout(()=>a.remove(),0)}
  else if(t==='move'||t==='frame')movePopup(e.clientX,e.clientY,p);
  else if(['eyedropper','sampler'].includes(t))eyePopup(e.clientX,e.clientY,p);
  else genPopup(e.clientX,e.clientY);
  return true}
function wireCanvasContext(){const vp=$('#viewPortEl');if(!vp||vp._proCtx)return;vp._proCtx=1;
  vp.addEventListener('pointerdown',(e)=>{if(e.button!==2)return;if(!(e.target&&e.target.id==='overlayCanvasEl'))return;if(S().xformOpen||S().lassoEdit||S().transform)return;
    if(LS.get('sup.ctxOn',true)===false)return;const handled=canvasContext(e);if(handled){e.preventDefault();e.stopImmediatePropagation()}},true)}

/* ================= panels: close / clear / float + new panels ================= */
const PANES=[['inspectorPaneEl','Inspector'],['scopesPaneEl','Scopes'],['layersPaneEl','Layers'],['colorPaneEl','Color'],['adjustPaneEl','Adjust'],['gradePaneEl','Grade'],['histPaneEl','History'],['swatchesPaneEl','Swatches'],['propsPaneEl','Properties'],['filesPaneEl','Files'],['actionsPaneEl','Actions']],PANE_DRAW={};
const paneName=(id)=>(PANES.find(p=>p[0]===id)||[id,id])[1];
function addPane(id,label,icon,draw){if(draw)PANE_DRAW[id]=draw;if(!PANES.some(p=>p[0]===id))PANES.push([id,label]);if(document.getElementById(id))return;const tabs=$('#sideTabsEl'),side=$('#sideBarEl');if(!tabs||!side)return;
  const b=document.createElement('button');b.dataset.pane=id;b.textContent=label;b.style.setProperty('--ico',window.icoUrl(icon));tabs.appendChild(b);tabs.style.setProperty('--n',tabs.children.length); // so that all of them fit below each other
  const pane=document.createElement('div');pane.className='sidePane';pane.id=id;side.appendChild(pane);
  b.onclick=()=>{document.querySelectorAll('#sideTabsEl button').forEach(x=>x.classList.remove('active'));b.classList.add('active');document.querySelectorAll('.sidePane').forEach(p=>p.classList.toggle('active',p.id===id));refreshPane(id)}}
function refreshPane(id){try{if(id==='swatchesPaneEl')drawSwatches();else if(id==='propsPaneEl')drawProps();else if(id==='filesPaneEl')drawFiles();else if(PANE_DRAW[id])PANE_DRAW[id]()}catch(e){console.warn(e)}}
// Swatches
const SW_LIB={RGB:['#ff0000','#ffff00','#00ff00','#00ffff','#0000ff','#ff00ff','#ff8000','#80ff00','#00ff80','#0080ff','#8000ff','#ff0080'],
  CMYK:['#00aeef','#ec008c','#fff200','#231f20','#ed1c24','#00a651','#2e3192','#f7941d','#8dc63f','#662d91','#00a99d','#be1e2d'],
  Grayscale:['#000000','#1a1a1a','#333333','#4d4d4d','#666666','#808080','#999999','#b3b3b3','#cccccc','#e6e6e6','#f2f2f2','#ffffff'],
  Pastel:['#ffb3ba','#ffdfba','#ffffba','#baffc9','#bae1ff','#e0bbe4','#957dad','#d291bc','#fec8d8','#ffdfd3','#c9f2c7','#b5ead7'],
  Light:['#fff5f5','#fff9e6','#f5fff0','#f0fbff','#f6f0ff','#fff0f8','#fefae0','#e9f5db','#edf6f9','#f8edeb','#e3f2fd','#fce4ec'],
  Dark:['#1b1b2f','#162447','#1f4068','#2d132c','#3a0f1e','#0b3d2e','#2c2c54','#3d0c02','#1e3d59','#2e1a47','#14213d','#283618'],
  Skin:['#ffdbac','#f1c27d','#e0ac69','#c68642','#8d5524','#5c3a21','#fde7d4','#f6cba7','#d9a47f','#b07a56','#7a4b2a','#4a2c17']};
function mySwatches(){return LS.get('sup.swatches',{'My Swatches':[]})}
function drawSwatches(){const pane=document.getElementById('swatchesPaneEl');if(!pane)return;const mine=mySwatches(),q=(pane.querySelector('#swQ')||{}).value||'';const open=LS.get('sup.swOpen',{RGB:true,'My Swatches':true});
  const all=Object.assign({},mine,SW_LIB);
  pane.innerHTML=`<div class="swBar"><div class="swSearch">${ico('search')}<input id="swQ" placeholder="Search Swatches" value="${esc(q)}"></div><div class="swRecent" id="swRec">${LS.get('sup.swRecent',[]).slice(0,12).map(c=>`<button class="swC" data-c="${c}" style="background:${c}" title="${c}"></button>`).join('')}</div></div>
   <div class="swList">${Object.keys(all).map(k=>{const cols=all[k].filter(c=>!q||c.includes(q.toLowerCase())||k.toLowerCase().includes(q.toLowerCase()));if(q&&!cols.length)return '';return `<details data-k="${esc(k)}" ${open[k]||q?'open':''}><summary>${ico('folder')}<span>${esc(k)}</span>${k in mine&&k!=='My Swatches'?`<button class="swDelF" data-del="${esc(k)}" title="Delete folder">${ico('x')}</button>`:''}</summary><div class="swGrid">${cols.map(c=>`<button class="swC" data-c="${c}" data-f="${esc(k)}" style="background:${c}" title="${c}"></button>`).join('')}${k in mine?`<button class="swAdd" data-add="${esc(k)}" title="Add the foreground colour here">${ico('plus')}</button>`:''}</div></details>`}).join('')}</div>
   <div class="swFoot"><button class="iconBtn" id="swNewF" title="New swatch folder">${ico('folder-plus')}</button><button class="iconBtn" id="swNew" title="New swatch from the foreground colour">${ico('plus')}</button><span class="swHint">Click: foreground · Alt-click: background · Right-click: delete</span></div>`;
  const qi=pane.querySelector('#swQ');qi.oninput=()=>{const pos=qi.selectionStart;drawSwatches();const n=document.querySelector('#swQ');if(n){n.focus();try{n.setSelectionRange(pos,pos)}catch(e){}}};
  pane.querySelectorAll('details').forEach(d=>d.ontoggle=()=>{const o=LS.get('sup.swOpen',{});o[d.dataset.k]=d.open;LS.set('sup.swOpen',o)});
  pane.querySelectorAll('.swC').forEach(b=>{b.onclick=(e)=>{const c=b.dataset.c;if(e.altKey){S().back=c;const el=$('#backColorInput');if(el)el.value=c}else{S().fore=c;const el=$('#foreColorInput');if(el)el.value=c}try{UI().syncColorUI()}catch(err){}LS.set('sup.swRecent',[c].concat(LS.get('sup.swRecent',[]).filter(x=>x!==c)).slice(0,12));drawSwatches()};
    b.oncontextmenu=(e)=>{e.preventDefault();const f=b.dataset.f,m=mySwatches();if(f&&m[f]){m[f]=m[f].filter(x=>x!==b.dataset.c);LS.set('sup.swatches',m);drawSwatches()}}});
  pane.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{const m=mySwatches(),f=b.dataset.add;m[f]=(m[f]||[]);if(!m[f].includes(S().fore))m[f].push(S().fore);LS.set('sup.swatches',m);drawSwatches()});
  pane.querySelectorAll('[data-del]').forEach(b=>b.onclick=(e)=>{e.preventDefault();e.stopPropagation();const m=mySwatches();delete m[b.dataset.del];LS.set('sup.swatches',m);drawSwatches()});
  pane.querySelector('#swNew').onclick=()=>{const m=mySwatches();m['My Swatches']=m['My Swatches']||[];if(!m['My Swatches'].includes(S().fore))m['My Swatches'].push(S().fore);LS.set('sup.swatches',m);drawSwatches()};
  pane.querySelector('#swNewF').onclick=()=>{const m=mySwatches();let n=1;while(m['Folder '+n])n++;m['Folder '+n]=[];LS.set('sup.swatches',m);const o=LS.get('sup.swOpen',{});o['Folder '+n]=true;LS.set('sup.swOpen',o);drawSwatches()}}
// Properties
function layerBounds(L){try{if(!L||!L.canvas)return null;const c=L.canvas,W=c.width,H=c.height,sc=Math.min(1,500/Math.max(W,H)),w=Math.max(1,Math.round(W*sc)),h=Math.max(1,Math.round(H*sc));const t=C().mkCanvas(w,h),g=t.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0,w,h);const d=g.getImageData(0,0,w,h).data;let x0=w,y0=h,x1=-1,y1=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}if(x1<0)return null;const bx=Math.round(x0/sc),by=Math.round(y0/sc);return {x:bx+(L.x||0),y:by+(L.y||0),w:Math.min(W-bx,Math.round((x1-x0+1)/sc)),h:Math.min(H-by,Math.round((y1-y0+1)/sc))}}catch(e){return null}}
function meta(){return Object.assign({dpi:72,mode:'RGB Color',bits:8,profile:'sRGB IEC61966-2.1',par:1,parName:'Square Pixels'},S().docMeta||{})}
function drawProps(){const pane=document.getElementById('propsPaneEl');if(!pane)return;const M=meta(),A=C().getActive(),isG=A&&C().isGroup&&C().isGroup(A),b=A&&!isG?layerBounds(A):null;
  pane.innerHTML=`<div class="ppHead">${ico('file')}<b>Document Properties</b></div>
  <details open><summary>Canvas</summary><div class="ppGrid"><button class="ppLink${LS.get('sup.ppLink',false)?' on':''}" id="ppLink" title="Keep proportions">${ico('link-2')}</button>
   <label>W</label><input type="number" id="ppW" value="${S().docW}" min="8" max="8192"><span>px</span><label>X</label><input disabled value="0"><span>px</span>
   <label>H</label><input type="number" id="ppH" value="${S().docH}" min="8" max="8192"><span>px</span><label>Y</label><input disabled value="0"><span>px</span></div>
   <div class="ppOri"><button class="ppO${S().docH>=S().docW?' on':''}" id="ppPort" title="Portrait">${ico('portrait')}</button><button class="ppO${S().docW>S().docH?' on':''}" id="ppLand" title="Landscape">${ico('landscape')}</button></div>
   <div class="ppLine">Resolution: ${M.dpi} pixels/inch</div><div class="ppLine">Mode: ${esc(M.mode)} · ${M.bits} bit</div><div class="ppLine">Profile: ${esc(M.profile)}</div>${M.par!==1?`<div class="ppLine">Pixel aspect: ${esc(M.parName)}</div>`:''}</details>
  <details open><summary>Rulers &amp; Grids</summary><div class="ppLine"><label class="pfOpt"><input type="checkbox" id="ppGrid" ${P().gridCfg().on?'checked':''}> Grid</label> <label class="pfOpt"><input type="checkbox" id="ppSnap" ${P().gridCfg().snap?'checked':''}> Snap</label> <button class="iconBtn" id="ppGridDlg" title="Grid & guide settings">${ico('settings')}</button></div><div class="ppLine">Guides: ${(S().guides||[]).length}${S().guidesLocked?' (locked)':''}</div></details>
  ${A?`<details open><summary>${isG?'Folder':'Layer'}: ${esc(A.name)}</summary>${b?`<div class="ppLine">Bounds: ${b.w} × ${b.h} at ${b.x}, ${b.y}</div>`:'<div class="ppLine">Empty layer</div>'}<div class="ppLine">Opacity ${Math.round((A.opacity==null?1:A.opacity)*100)}% · Rotation ${Math.round(A.rot||0)}°${A.frame?` · Frame ${Math.round(A.frame.w)}×${Math.round(A.frame.h)}`:''}</div></details>`:''}
  <div class="ppBtns"><button class="btn" id="ppResize">Image Size…</button><button class="btn" id="ppCanvas">Canvas Size…</button><button class="btn" id="ppMode">Mode…</button></div>`;
  const q=(s)=>pane.querySelector(s);const ar=S().docW/S().docH;
  q('#ppLink').onclick=()=>{LS.set('sup.ppLink',!LS.get('sup.ppLink',false));drawProps()};
  const apply=(w,h)=>{w=clamp(Math.round(w)||S().docW,8,8192);h=clamp(Math.round(h)||S().docH,8,8192);if(w===S().docW&&h===S().docH)return;C().canvasSize(w,h,'center');C().fitZoom();C().render();drawProps()};
  q('#ppW').onchange=()=>{const w=+q('#ppW').value;apply(w,LS.get('sup.ppLink',false)?w/ar:S().docH)};q('#ppH').onchange=()=>{const h=+q('#ppH').value;apply(LS.get('sup.ppLink',false)?h*ar:S().docW,h)};
  q('#ppPort').onclick=()=>{if(S().docW>S().docH)apply(S().docH,S().docW)};q('#ppLand').onclick=()=>{if(S().docH>S().docW)apply(S().docH,S().docW)};
  q('#ppGrid').onchange=(e)=>{P().setGrid({on:e.target.checked})};q('#ppSnap').onchange=(e)=>{P().setGrid({snap:e.target.checked})};q('#ppGridDlg').onclick=()=>P().gridDialog();
  q('#ppResize').onclick=()=>runMenu('Resize image…');q('#ppCanvas').onclick=()=>runMenu('Canvas size…');q('#ppMode').onclick=modeDialog}
// Files
async function autosaves(){try{const A=C().AutoSave;if(A&&A.list)return await A.list()}catch(e){}return []}
async function drawFiles(){const pane=document.getElementById('filesPaneEl');if(!pane)return;const W=window.SupWork,n=W?W.docs():1,cur=W?W.current():0;const recents=LS.get('sup.recentDocs',[]);
  pane.innerHTML=`<div class="flBtns"><button class="iconBtn" id="flNew" title="New document (Ctrl+N)">${ico('plus')}</button><button class="iconBtn" id="flOpen" title="Open image…">${ico('folder-open')}</button><button class="iconBtn" id="flProj" title="Open project…">${ico('file')}</button><button class="iconBtn" id="flSave" title="Save project">${ico('download')}</button><button class="iconBtn" id="flExport" title="Export…">${ico('upload')}</button></div>
  <details open><summary>Open documents (${n})</summary><div class="flList" id="flDocs"></div></details>
  <details open><summary>Recent sizes</summary><div class="flList">${recents.map((r,i)=>`<button class="flItem" data-rec="${i}">${ico('file-image')}<span>${esc(r.name)}</span><em>${r.w}×${r.h}</em></button>`).join('')||'<div class="flEmpty">Documents you create show up here</div>'}</div></details>
  <details><summary>Autosaves</summary><div class="flList" id="flAuto"><div class="flEmpty">Loading…</div></div></details>`;
  const q=(s)=>pane.querySelector(s);
  q('#flDocs').innerHTML=Array.from({length:n},(_,i)=>`<button class="flItem${i===cur?' on':''}" data-doc="${i}">${ico('image-plus')}<span>${i===cur?esc(S().docName||'Untitled'):'Document '+(i+1)}</span><em>${i===cur?S().docW+'×'+S().docH:''}</em></button>`).join('');
  q('#flDocs').querySelectorAll('[data-doc]').forEach(b=>b.onclick=()=>{try{W.switchTo(+b.dataset.doc);setTimeout(drawFiles,100)}catch(e){}});
  pane.querySelectorAll('[data-rec]').forEach(b=>b.onclick=()=>{const r=recents[+b.dataset.rec];if(r)newDoc(false,r)});
  q('#flNew').onclick=()=>runMenu('New…');q('#flOpen').onclick=()=>{const f=$('#fileInput');f&&f.click()};q('#flProj').onclick=()=>{const f=$('#projectInput');f&&f.click()};q('#flSave').onclick=()=>C().downloadProject();q('#flExport').onclick=()=>runMenu('Export…');
  const as=await autosaves();const el=q('#flAuto');if(el)el.innerHTML=(as||[]).slice(0,12).map(a=>`<button class="flItem" data-auto="${esc(a.id)}" title="Open this moment">${ico('history')}<span>${esc(a.name||a.docName||'Autosave')}</span><em>${new Date(a.when||a.id).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}</em></button>`).join('')+`<button class="btn" id="flAutoBtn" style="margin:6px">Open autosaves…</button>`;
  pane.querySelectorAll('[data-auto]').forEach(b=>b.onclick=()=>UI().restoreMoment(+b.dataset.auto));
  const ab=q('#flAutoBtn');if(ab)ab.onclick=()=>runMenu('Autosaves…')}
// panel menu (≡), floating windows
function floats(){return LS.get('sup.floats',{})}
function paneMenu(id,x,y,anchor){const fl=!!document.querySelector('.floatPanel[data-pane="'+id+'"]');const it=[
  {label:fl?'Dock to sidebar':'Float as window',icon:fl?'panel-right-open':'external-link',fn:()=>fl?dock(id):floatPane(id)},
  {label:'Close panel',icon:'x',fn:()=>closePane(id)},
  {label:'Clear '+paneName(id),icon:'trash-2',disabled:!clearable(id),fn:()=>clearPane(id)},
  {sep:1},{label:'Show all panels',fn:()=>{try{window.SupCustom.set('hiddenTabs',[])}catch(e){}}},{label:'Reset panel layout',fn:()=>{Object.keys(floats()).forEach(dock);try{window.SupCustom.set('hiddenTabs',[])}catch(e){}}}];
  popup(it,x,y,{anchor,title:paneName(id)})}
function clearable(id){return ['histPaneEl','swatchesPaneEl','layersPaneEl','filesPaneEl','scopesPaneEl','adjustPaneEl','gradePaneEl','colorPaneEl'].includes(id)}
async function clearPane(id){const ok=async(m)=>window.supConfirm?await window.supConfirm(m):true;
  if(id==='histPaneEl'){if(!await ok('Clear the undo history? You won’t be able to undo past this point.'))return;try{const h=S().history,cur=h[S().hIndex];S().history=cur?[cur]:[];S().hIndex=S().history.length-1;typeof refreshHistUI==='function'&&refreshHistUI();window.refreshHistUI&&window.refreshHistUI()}catch(e){}try{C().pushHistory('History cleared')}catch(e){}toast('History cleared')}
  else if(id==='swatchesPaneEl'){if(!await ok('Remove all your own swatches and recent colours?'))return;LS.set('sup.swatches',{'My Swatches':[]});LS.set('sup.swRecent',[]);drawSwatches()}
  else if(id==='layersPaneEl'){if(!await ok('Delete every empty layer?'))return;let n=0;const kill=[];C().eachLeaf(null,L=>{if(!L.canvas||L.frame)return;const b=layerBounds(L);if(!b)kill.push(L)});if(kill.length>=C().leafCount()){kill.pop()}for(const L of kill){try{S().activeId=L.id;C().deleteLayer();n++}catch(e){}}C().pushHistory('Delete empty layers');toast(n?'Removed '+n+' empty layer'+(n>1?'s':''):'No empty layers')}
  else if(id==='filesPaneEl'){LS.set('sup.recentDocs',[]);drawFiles()}
  else if(id==='adjustPaneEl'){const b=$('#qResetBtn');if(b)b.click();toast('Quick adjust sliders cleared')}
  else if(id==='gradePaneEl'){if(!await ok('Reset every colour-grade control?'))return;const b=document.querySelector('#gResetAll');if(b)b.click();else{try{window.SupFX.gradeResetAll()}catch(e){}}toast('Grade cleared')}
  else if(id==='colorPaneEl'){S().fore='#000000';S().back='#ffffff';try{UI().syncColorUI()}catch(e){}LS.set('sup.swRecent',[]);toast('Colours reset to black / white')}
  else if(id==='scopesPaneEl'){const c=$('#scopeCanvasEl');if(c)c.getContext('2d').clearRect(0,0,c.width,c.height)}}
function closePane(id){if(document.querySelector('.floatPanel[data-pane="'+id+'"]'))dock(id,true);try{const h=window.SupCustom.get().hiddenTabs||[];if(!h.includes(id))window.SupCustom.set('hiddenTabs',h.concat([id]))}catch(e){}toast(paneName(id)+' closed — View › Panels brings it back')}
function floatPane(id,pos){const pane=document.getElementById(id);if(!pane||pane.closest('.floatPanel'))return;
  const w=document.createElement('div');w.className='floatPanel';w.dataset.pane=id;const f=pos||floats()[id]||{x:innerWidth-700,y:120,w:300,h:380};
  w.style.left=clamp(f.x,0,innerWidth-120)+'px';w.style.top=clamp(f.y,0,innerHeight-60)+'px';w.style.width=clamp(f.w,200,900)+'px';w.style.height=clamp(f.h,140,900)+'px';
  w.innerHTML=`<div class="fpHead"><span class="fpT">${esc(paneName(id))}</span><button class="fpB" data-m title="Panel menu">${ico('menu')}</button><button class="fpB" data-d title="Dock back into the sidebar">${ico('panel-right-open')}</button><button class="fpB" data-x title="Close">${ico('x')}</button></div><div class="fpBody"></div>`;
  pane._home={parent:pane.parentNode,next:pane.nextSibling};w.querySelector('.fpBody').appendChild(pane);pane.classList.add('floating','active');document.body.appendChild(w);
  // the sidebar's tab switching clears .active on every pane; a floated pane stays live (its refreshers check .active)
  try{pane._mo=new MutationObserver(()=>{if(pane.classList.contains('floating')&&!pane.classList.contains('active'))pane.classList.add('active')});pane._mo.observe(pane,{attributes:true,attributeFilter:['class']})}catch(e){}
  const tab=document.querySelector('#sideTabsEl button[data-pane="'+id+'"]');if(tab)tab.classList.add('floated');
  if(tab&&tab.classList.contains('active')){const other=[...document.querySelectorAll('#sideTabsEl button')].find(b=>b!==tab&&!b.classList.contains('floated')&&getComputedStyle(b).display!=='none');if(other)other.click()}
  const save=()=>{const r=w.getBoundingClientRect(),o=floats();o[id]={x:r.left,y:r.top,w:r.width,h:r.height};LS.set('sup.floats',o)};
  w.querySelector('.fpHead').addEventListener('pointerdown',(e)=>{if(e.target.closest('.fpB'))return;e.preventDefault();const r=w.getBoundingClientRect(),ox=e.clientX-r.left,oy=e.clientY-r.top;
    const mv=(ev)=>{w.style.left=clamp(ev.clientX-ox,0,innerWidth-80)+'px';w.style.top=clamp(ev.clientY-oy,0,innerHeight-30)+'px'};const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);save()};window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up)});
  new ResizeObserver(()=>{clearTimeout(w._rt);w._rt=setTimeout(save,200)}).observe(w);
  w.querySelector('[data-m]').onclick=(e)=>paneMenu(id,0,0,e.currentTarget);w.querySelector('[data-d]').onclick=()=>dock(id);w.querySelector('[data-x]').onclick=()=>closePane(id);
  w.addEventListener('pointerdown',()=>{document.querySelectorAll('.floatPanel').forEach(x=>x.style.zIndex=400);w.style.zIndex=401});
  save();refreshPane(id);try{if(id==='inspectorPaneEl')UI().refreshInspector()}catch(e){}}
function dock(id,silent){const w=document.querySelector('.floatPanel[data-pane="'+id+'"]');const pane=document.getElementById(id);if(w&&pane){const h=pane._home;try{pane._mo&&pane._mo.disconnect()}catch(e){}pane.classList.remove('floating');{const t=document.querySelector('#sideTabsEl button[data-pane="'+id+'"]');pane.classList.toggle('active',!!(t&&t.classList.contains('active')))}if(h&&h.parent&&h.parent.isConnected){h.parent.insertBefore(pane,h.next&&h.next.parentNode===h.parent?h.next:null)}else $('#sideBarEl').appendChild(pane);w.remove()}
  const o=floats();delete o[id];LS.set('sup.floats',o);const tab=document.querySelector('#sideTabsEl button[data-pane="'+id+'"]');if(tab){tab.classList.remove('floated');if(!silent)tab.click()}}
function wirePanels(){const tabs=$('#sideTabsEl');if(!tabs||tabs._pro)return;tabs._pro=1;
  addPane('swatchesPaneEl','Swatches','grid-3x3');addPane('propsPaneEl','Properties','info');addPane('filesPaneEl','Files','folder-open');
  tabs.addEventListener('contextmenu',(e)=>{const b=e.target.closest('button[data-pane]');if(!b)return;e.preventDefault();paneMenu(b.dataset.pane,e.clientX,e.clientY)});
  tabs.addEventListener('click',(e)=>{const b=e.target.closest('button[data-pane]');if(!b)return;const w=document.querySelector('.floatPanel[data-pane="'+b.dataset.pane+'"]');if(w){e.stopImmediatePropagation();w.style.zIndex=402;w.animate([{boxShadow:'0 0 0 3px var(--acc)'},{boxShadow:'0 0 0 0 transparent'}],{duration:600})}else refreshPane(b.dataset.pane)},true);
  // a ≡ menu button in the sidebar header for the active panel
  const head=$('#sideHeadEl');if(head&&!head.querySelector('.paneMenuBtn')){const b=document.createElement('button');b.className='icBtn paneMenuBtn';b.title='Panel menu: float, close or clear this panel';b.innerHTML=ico('menu');head.insertBefore(b,head.querySelector('#sideCollapseBtn'));
    b.onclick=(e)=>{e.stopPropagation();const a=document.querySelector('#sideTabsEl button.active');if(a)paneMenu(a.dataset.pane,0,0,b)}}
  const fl=floats();Object.keys(fl).forEach(id=>{if(document.getElementById(id))floatPane(id,fl[id])});
  // live refresh of the new panels
  setInterval(()=>{try{const sig=S().docW+'x'+S().docH+'|'+S().activeId+'|'+S().hIndex+'|'+(S().guides||[]).length+'|'+JSON.stringify(S().docMeta||{});if(sig===wirePanels._sig)return;wirePanels._sig=sig;
    for(const id of ['propsPaneEl','filesPaneEl']){const p=document.getElementById(id);if(p&&(p.classList.contains('active')||p.classList.contains('floating'))&&!p.contains(document.activeElement))refreshPane(id)}}catch(e){}},500)}
window.SupPanels={menu:(id,b)=>paneMenu(id,0,0,b),float:floatPane,dock};
function windowMenu(){return PANES.map(([id,l])=>({label:l,checked:!((window.SupCustom&&window.SupCustom.get().hiddenTabs)||[]).includes(id),fn:()=>{const h=(window.SupCustom.get().hiddenTabs||[]);if(h.includes(id)){window.SupCustom.set('hiddenTabs',h.filter(x=>x!==id));setTimeout(()=>{const b=document.querySelector('#sideTabsEl button[data-pane="'+id+'"]');b&&b.click()},30)}else closePane(id)}}))}

/* ================= colour mode / profiles / pixel aspect ================= */
const PROFILES=['Working RGB: sRGB IEC61966-2.1',"Don't Color Manage",'Adobe RGB (1998)','Apple RGB','ColorMatch RGB','image P3','ProPhoto RGB','sRGB IEC61966-2.1','ACES Academy Color Encoding Specification SMPTE ST 2065-1','ACEScct','ACEScg ACES Working Space AMPAS S-2014-004','ARRI LogC3 Wide Color Gamut - EI 1000','Display P3','Rec. ITU-R BT.709-5','Rec. ITU-R BT.2020','Gray Gamma 2.2','Dot Gain 20%','U.S. Web Coated (SWOP) v2','Coated FOGRA39 (ISO 12647-2:2004)'];
const PARS=[['Square Pixels',1],['D1/DV NTSC (0.91)',0.9091],['D1/DV PAL (1.09)',1.0940],['D1/DV NTSC Widescreen (1.21)',1.2121],['HDV 1080/DVCPRO HD 720 (1.33)',1.3333],['D1/DV PAL Widescreen (1.46)',1.4587],['Anamorphic 2:1 (2)',2],['DVCPRO HD 1080 (1.5)',1.5]];
const MODES=['Bitmap','Grayscale','Duotone','Indexed Color','RGB Color','CMYK Color','Lab Color','Multichannel'];
function applyDisplayMode(){const M=meta(),dc=$('#picEl');if(dc){dc.style.filter=M.mode==='Grayscale'||M.mode==='Bitmap'||M.mode==='Duotone'?'grayscale(1)':M.mode==='CMYK Color'&&LS.get('sup.proof',true)?'saturate(.86) contrast(.97)':''}
  const st=$('#stageEl');if(st){const on=M.par!==1&&S().parCorrect!==false;window.SupView.setPar(on?M.par:1)}
  const old=window.SupCore&&window.SupCore._proFlat;}
function setMeta(o){S().docMeta=Object.assign(meta(),o);applyDisplayMode();try{C().render()}catch(e){}}
async function setMode(m){const M=meta();if(m===M.mode)return;
  if(m==='Grayscale'||m==='Bitmap'){const ok=window.supConfirm?await window.supConfirm('Convert to '+m+'? Colour is removed from every layer (undo brings it back).'):true;if(!ok)return;
    C().eachLeaf(null,L=>{if(!L.canvas)return;const g=L.canvas.getContext('2d',{willReadFrequently:true}),im=g.getImageData(0,0,L.canvas.width,L.canvas.height),d=im.data;for(let i=0;i<d.length;i+=4){let v=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];if(m==='Bitmap')v=v<128?0:255;d[i]=d[i+1]=d[i+2]=v}g.putImageData(im,0,0)});
    setMeta({mode:m,bits:m==='Bitmap'?1:8});C().pushHistory('Mode: '+m)}
  else{setMeta({mode:m});C().pushHistory('Mode: '+m)}
  toast('Mode: '+m+(m==='CMYK Color'?' (soft-proofed on screen; files still export as RGB)':m==='Lab Color'||m==='Multichannel'||m==='Indexed Color'?' (recorded; editing stays RGB)':''))}
function modeDialog(){const M=meta();const box=UI().openModal(`<h2 data-size="M">Mode &amp; Color Profile</h2><div class="wnL">
  ${window.SupWin.row('Color mode',`<select id="mdM">${MODES.map(m=>`<option ${m===M.mode?'selected':''}>${m}</option>`).join('')}</select><select id="mdB" aria-label="Bits per channel">${[8,16,32].map(b=>`<option value="${b}" ${b===M.bits?'selected':''}>${b} Bits/Channel</option>`).join('')}</select>`)}
  ${window.SupWin.row('Profile',`<select id="mdP">${PROFILES.map(p=>`<option ${p===M.profile?'selected':''}>${esc(p)}</option>`).join('')}</select>`)}
</div>
  <div class="wnH">Pixels</div><div class="wnL">
  ${window.SupWin.row('Pixel aspect',`<select id="mdA">${PARS.map(p=>`<option value="${p[1]}" ${p[0]===M.parName?'selected':''}>${esc(p[0])}</option>`).join('')}</select>`,'For video formats with stretched pixels')}
  <label class="pfR"><div><b>Aspect correction</b><small>Show the picture the way a TV would</small></div><span><input type="checkbox" class="wnSw" id="mdC" ${S().parCorrect!==false?'checked':''}></span></label>
  ${window.SupWin.row('Resolution',`<span class="wnU"><input type="number" id="mdR" min="1" max="9600" value="${M.dpi}"><i>ppi</i></span>`,'Pixels per inch, for printing')}</div>
  <div class="wnH">Screen</div><div class="wnL">
  <label class="pfR"><div><b>Soft-proof CMYK</b><small>Preview how print colors come out</small></div><span><input type="checkbox" class="wnSw" id="mdProof" ${LS.get('sup.proof',true)?'checked':''}></span></label></div>
  <p class="wnN">The editor paints in 8-bit sRGB. Grayscale and Bitmap convert the pixels. Other modes, the bit depth and the profile are kept in the document and shown as a preview where possible.</p>
  <div class="btnRow"><button class="btn" id="mdX">Cancel</button><button class="btn primary" id="mdOk">OK</button></div>`);
  const q=(s)=>box.querySelector(s);q('#mdX').onclick=()=>UI().closeModal();
  q('#mdOk').onclick=async()=>{const pa=PARS.find(p=>String(p[1])===q('#mdA').value)||PARS[0];LS.set('sup.proof',q('#mdProof').checked);S().parCorrect=q('#mdC').checked;
    setMeta({bits:+q('#mdB').value,profile:q('#mdP').value,par:pa[1],parName:pa[0],dpi:clamp(+q('#mdR').value||72,1,9600)});const m=q('#mdM').value;UI().closeModal();await setMode(m);applyDisplayMode()}}
function wrapFlat(){const Co=C();if(!Co||Co._proFlat)return;const orig=Co.getFlatCanvas;if(typeof orig!=='function')return;
  Co.getFlatCanvas=function(){const c=orig.apply(this,arguments);const M=S().docMeta;if(!M||(M.mode!=='Grayscale'&&M.mode!=='Bitmap'))return c;
    const o=Co.mkCanvas(c.width,c.height),g=o.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0);const im=g.getImageData(0,0,o.width,o.height),d=im.data;for(let i=0;i<d.length;i+=4){let v=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];if(M.mode==='Bitmap')v=v<128?0:255;d[i]=d[i+1]=d[i+2]=v}g.putImageData(im,0,0);return o};
  Co._proFlat=true}

/* ================= New Document window ================= */
const ND=[
 {cat:'Photo',items:[['Landscape, 6 × 4',6,4,'in',300],['Portrait, 4 × 6',4,6,'in',300],['Landscape, 7 × 5',7,5,'in',300],['Portrait, 5 × 7',5,7,'in',300],['Landscape, 10 × 8',10,8,'in',300],['Portrait, 8 × 10',8,10,'in',300],['Square, 5 × 5',5,5,'in',300],['Photo 3:2',2400,1600,'px',300],['Photo 16:10',1600,1000,'px',72]]},
 {cat:'Print',items:[['Letter',8.5,11,'in',300],['Legal',8.5,14,'in',300],['Tabloid',11,17,'in',300],['A4',210,297,'mm',300],['A5',148,210,'mm',300],['A3',297,420,'mm',300],['B5',176,250,'mm',300],['Business card',3.5,2,'in',300],['Postcard',6,4,'in',300]]},
 {cat:'Art & Illustration',items:[['Poster 18 × 24',18,24,'in',150],['Art print 11 × 14',11,14,'in',300],['Square 12 × 12',12,12,'in',200],['Sketch 2048',2048,1536,'px',150],['Concept 4K',3840,2160,'px',150],['Canvas 3000',3000,3000,'px',300]]},
 {cat:'Web',items:[['Web Large',1920,1080,'px',72],['Web Medium',1440,900,'px',72],['Web Common',1366,768,'px',72],['Web Small',1280,800,'px',72],['Web Minimum',1024,768,'px',72],['Hero banner',2560,1080,'px',72],['MacBook Pro 16',3456,2234,'px',72]]},
 {cat:'Mobile',items:[['iPhone 15 Pro',1179,2556,'px',72],['iPhone 15 Pro Max',1290,2796,'px',72],['iPhone SE',750,1334,'px',72],['Pixel 8',1080,2400,'px',72],['Android 1080p',1080,1920,'px',72],['iPad Pro 12.9',2048,2732,'px',72],['iPad mini',1488,2266,'px',72],['Apple Watch 45mm',396,484,'px',72]]},
 {cat:'Film & Video',items:[['HDTV 1080p',1920,1080,'px',72],['HDTV 720p',1280,720,'px',72],['UHD 4K',3840,2160,'px',72],['DCI 4K',4096,2160,'px',72],['UHD 8K',7680,4320,'px',72],['NTSC DV',720,480,'px',72,'D1/DV NTSC (0.91)'],['PAL D1/DV',720,576,'px',72,'D1/DV PAL (1.09)'],['HDV 1080',1440,1080,'px',72,'HDV 1080/DVCPRO HD 720 (1.33)'],['Vertical video',1080,1920,'px',72]]},
 {cat:'Social',items:[['Instagram post',1080,1080,'px',72],['Instagram portrait',1080,1350,'px',72],['Story / Reel',1080,1920,'px',72],['YouTube thumbnail',1280,720,'px',72],['YouTube banner',2560,1440,'px',72],['X header',1500,500,'px',72],['Facebook cover',1640,664,'px',72],['LinkedIn banner',1584,396,'px',72],['Pinterest pin',1000,1500,'px',72]]},
 {cat:'Comics',items:[['Manga page (B5)',2508,3541,'px',350,null,'Manga'],['Manga page (A4)',2894,4093,'px',350,null,'Manga'],['US comic page',1988,3075,'px',300,null,'Comic'],['Comic strip',3600,1100,'px',300,null,'Comic'],['Webtoon episode',800,6400,'px',72,null,'Webtoon'],['Storyboard sheet',3508,2480,'px',150,null,'Storyboard']]},
 {cat:'Ads',items:[['Leaderboard',728,90,'px',72],['Large Leaderboard',970,90,'px',72],['Half Page',300,600,'px',72],['Rectangle',336,280,'px',72],['Skyscraper',160,600,'px',72],['Mobile Banner',320,100,'px',72]]},
];
const UNITS=[['px','Pixels'],['in','Inches'],['cm','Centimeters'],['mm','Millimeters'],['pt','Points'],['pica','Picas']];
const perIn={in:1,cm:2.54,mm:25.4,pt:72,pica:6};
function toPx(v,u,dpi){return u==='px'?v:v/perIn[u]*dpi}
function fromPx(px,u,dpi){return u==='px'?px:px/dpi*perIn[u]}
const plainN=(n)=>/^Untitled-\d+$/.test(n)?'Untitled':n; // one entry for every size, not one for every Untitled-1, Untitled-2 …
function newDoc(welcome,preset,from){
  const prefs=window.SupPrefs?window.SupPrefs.getPrefs():{};
  let st={name:window.SupWork?window.SupWork.freeName(true):'Untitled-1',w:Math.round(+prefs.newW||1600),h:Math.round(+prefs.newH||1000),unit:'px',dpi:72,resU:'in',mode:'RGB Color',bits:8,bg:'White',bgc:'#ffffff',profile:"Don't Color Manage",par:'Square Pixels',art:false,layout:null};
  const recents=LS.get('sup.recentDocs',[]);let cat=from||(recents.length?'Recent':'Photo'),selKey=null;
  if(preset)Object.assign(st,{name:preset.name,w:preset.w,h:preset.h,dpi:preset.dpi||72,mode:preset.mode||'RGB Color',bits:preset.bits||8,bg:preset.bg||'White',bgc:preset.bgc||'#ffffff',profile:preset.profile||st.profile,par:preset.par||'Square Pixels',art:!!preset.art});
  const box=UI().openModal(`<div class="ndHead"><span>New Document</span><button class="ndX" id="ndX" title="Close" aria-label="Close">${ico('x')}</button></div>
  <div class="ndTabs" id="ndTabs"></div>
  <div class="ndBody"><div class="ndLeft">
    <div class="ndHero" id="ndHero"><button class="ndHeroX" id="ndHeroX" title="Hide">${ico('x')}</button><h3>Let’s start something new.</h3><p>Start with your own document settings or from a range of document presets to get working quickly.</p></div>
    <div class="ndSecT" id="ndSecT"></div><div class="ndGrid" id="ndGrid"></div>
    ${welcome?`<div class="ndWelcome"><button class="btn icBtn" id="npMedia">${ico('image-plus')}<span>Add image / video…</span></button><button class="btn" id="npProj">Open project…</button><button class="btn icBtn" id="npSkip">${ico('arrow-right')}<span>Skip</span></button></div>`:''}
    <div class="ndSearch">${ico('search')}<input id="ndQ" placeholder="Search presets (e.g. A4, 1080, story)"></div>
  </div><div class="ndRight">
    <div class="ndLab">PRESET DETAILS</div>
    <div class="ndNameRow"><input id="ndName" maxlength="60"><button class="ndSave" id="ndSave" title="Save these settings as a preset">${ico('download')}</button></div>
    <div class="ndF"><label>Width</label><div class="ndRow"><input type="number" id="ndW" step="any" min="0"><select id="ndU">${UNITS.map(u=>`<option value="${u[0]}">${u[1]}</option>`).join('')}</select></div></div>
    <div class="ndF ndHRow"><div><label>Height</label><input type="number" id="ndH" step="any" min="0"></div><div><label>Orientation</label><div class="ndOri"><button id="ndPort" title="Portrait">${ico('portrait')}</button><button id="ndLand" title="Landscape">${ico('landscape')}</button></div></div><div><label>Artboards</label><input type="checkbox" id="ndArt"></div></div>
    <div class="ndF"><label>Resolution</label><div class="ndRow"><input type="number" id="ndR" min="1" max="9600"><select id="ndRU"><option value="in">Pixels/Inch</option><option value="cm">Pixels/Centimeter</option></select></div></div>
    <div class="ndF"><label>Color Mode</label><div class="ndRow"><select id="ndM">${['Bitmap','Grayscale','RGB Color','CMYK Color','Lab Color'].map(m=>`<option>${m}</option>`).join('')}</select><select id="ndB" style="flex:0 0 96px"><option value="8">8 bit</option><option value="16">16 bit</option><option value="32">32 bit</option></select></div></div>
    <div class="ndF"><label>Background Contents</label><div class="ndRow"><select id="ndBg"><option>White</option><option>Black</option><option>Background Color</option><option>Transparent</option><option>Custom…</option></select><label class="ndSw" id="ndSw"><input type="color" id="ndBgc"></label></div></div>
    <details class="ndAdv" id="ndAdv"><summary>Advanced Options</summary>
      <div class="ndF"><label>Color Profile</label><select id="ndP">${PROFILES.map(p=>`<option>${esc(p)}</option>`).join('')}</select></div>
      <div class="ndF"><label>Pixel Aspect Ratio</label><select id="ndA">${PARS.map(p=>`<option>${esc(p[0])}</option>`).join('')}</select></div></details>
    <div class="ndMeta" id="ndMeta"></div>
    <div class="ndBtns"><button class="btn primary" id="ndCreate">Create</button><button class="btn" id="ndClose">Close</button></div>
  </div></div>`);
  box.classList.add('wide','ndBox');const q=(s)=>box.querySelector(s);
  if(LS.get('sup.ndHeroHidden',false))q('#ndHero').style.display='none';
  q('#ndHeroX').onclick=()=>{q('#ndHero').style.display='none';LS.set('sup.ndHeroHidden',true)};
  const px=()=>({w:clamp(Math.round(st.w),1,8192),h:clamp(Math.round(st.h),1,8192)});
  const dpiIn=()=>st.resU==='cm'?st.dpi*2.54:st.dpi;
  const paint=()=>{const P2=px();const d=dpiIn();
    if(document.activeElement!==q('#ndW'))q('#ndW').value=+fromPx(st.w,st.unit,d).toFixed(st.unit==='px'?0:2);
    if(document.activeElement!==q('#ndH'))q('#ndH').value=+fromPx(st.h,st.unit,d).toFixed(st.unit==='px'?0:2);
    if(document.activeElement!==q('#ndName'))q('#ndName').value=st.name;q('#ndU').value=st.unit;if(document.activeElement!==q('#ndR'))q('#ndR').value=+st.dpi.toFixed(2);q('#ndRU').value=st.resU;q('#ndM').value=st.mode;q('#ndB').value=String(st.bits);q('#ndBg').value=st.bg;q('#ndBgc').value=st.bgc;q('#ndP').value=st.profile;q('#ndA').value=st.par;q('#ndArt').checked=st.art;
    q('#ndPort').classList.toggle('on',st.h>=st.w);q('#ndLand').classList.toggle('on',st.w>st.h);
    const sw=q('#ndSw');const bgv=bgValue();sw.classList.toggle('trans',bgv==='transparent');sw.style.background=bgv==='transparent'?'':bgv;
    const big=st.w>8192||st.h>8192;q('#ndMeta').innerHTML=`${P2.w} × ${P2.h} px · ${(P2.w*P2.h/1e6).toFixed(1)} MP · ${(P2.w*P2.h*4/1048576).toFixed(1)} MB${big?' <b style="color:var(--xe5484d,#e5484d)">· capped at 8192 px</b>':''}`;
    box.querySelectorAll('.ndCard').forEach(c=>c.classList.toggle('sel',c.dataset.key===selKey))};
  const bgValue=()=>st.bg==='White'?'#ffffff':st.bg==='Black'?'#000000':st.bg==='Transparent'?'transparent':st.bg==='Background Color'?(S().back||'#ffffff'):st.bgc;
  const cats=['Recent','Saved'].concat(ND.map(c=>c.cat));
  const itemsOf=(c)=>{if(c==='Recent'){const r=LS.get('sup.recentDocs',[]).map(x=>({name:plainN(x.name),w:x.w,h:x.h,dpi:x.dpi||72,sub:x.w+' x '+x.h+' px @ '+(x.dpi||72)+' ppi',spec:x,icon:'file-image'}));return [{name:'Clipboard',w:0,h:0,sub:'Size of the image you copied',clip:true,icon:'clipboard'},{name:'Default Supreme Size',w:1600,h:1000,dpi:72,sub:'1600 x 1000 px @ 72 ppi',icon:'file-image'}].concat(r)}
    if(c==='Saved'){return LS.get('sup.savedDocPresets',[]).map((x,i)=>({name:x.name,w:x.w,h:x.h,dpi:x.dpi||72,sub:x.w+' x '+x.h+' px @ '+(x.dpi||72)+' ppi',spec:x,saved:i,icon:'file'}))}
    const C2=ND.find(x=>x.cat===c);return C2.items.map(it=>{const [n,w,h,u,dpi,par,lay]=it,W=toPx(w,u,dpi),H=toPx(h,u,dpi);return {name:n,w:W,h:H,dpi,u,uw:w,uh:h,par,layout:lay,sub:u==='px'?`${Math.round(W)} x ${Math.round(H)} px @ ${dpi} ppi`:`${w} x ${h} ${u} @ ${dpi} ppi`}})};
  const card=(it,key)=>{const s=Math.min(62/Math.max(1,it.w),48/Math.max(1,it.h));const tw=Math.max(10,Math.round(it.w*s)),th=Math.max(10,Math.round(it.h*s));
    return `<div class="ndCard" data-key="${esc(key)}" tabindex="0">${it.icon?`<div class="ndIcon">${ico(it.icon)}</div>`:`<div class="ndThumb"><i style="width:${tw}px;height:${th}px"></i></div>`}<b>${esc(it.name)}</b><span>${esc(it.sub)}</span>${it.saved!=null?`<button class="ndDel" data-del="${it.saved}" title="Delete preset">${ico('x')}</button>`:''}</div>`};
  let shown=[];
  const draw=()=>{q('#ndTabs').innerHTML=cats.map(c=>`<button class="${c===cat?'on':''}" data-c="${esc(c)}">${c==='Recent'?ico('history')+' ':''}${esc(c)}</button>`).join('');
    q('#ndTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{cat=b.dataset.c;q('#ndQ').value='';draw()});
    const qq=(q('#ndQ').value||'').toLowerCase().trim();
    if(qq){shown=[];ND.forEach(c=>itemsOf(c.cat).forEach(it=>{if((it.name+' '+it.sub+' '+c.cat).toLowerCase().includes(qq))shown.push(it)}));q('#ndSecT').textContent='MATCHING PRESETS ('+shown.length+')'}
    else{shown=itemsOf(cat);q('#ndSecT').textContent=cat==='Recent'?'YOUR RECENT ITEMS ('+(shown.length-1)+')':cat==='Saved'?'SAVED PRESETS ('+shown.length+')':'BLANK DOCUMENT PRESETS ('+shown.length+')'}
    q('#ndGrid').innerHTML=shown.map((it,i)=>card(it,i+':'+it.name)).join('')||'<div class="ndEmpty">'+(cat==='Saved'?'Save your settings with the download icon next to the name.':'Nothing matches.')+'</div>';
    q('#ndGrid').querySelectorAll('.ndCard').forEach(el=>{const it=shown[parseInt(el.dataset.key,10)];
      el.onclick=async(e)=>{if(e.target.closest('.ndDel')){const a=LS.get('sup.savedDocPresets',[]);a.splice(+e.target.closest('.ndDel').dataset.del,1);LS.set('sup.savedDocPresets',a);draw();return}
        selKey=el.dataset.key;
        if(it.clip){try{const items=await navigator.clipboard.read();for(const ci of items){const ty=ci.types.find(t=>/^image\//.test(t));if(ty){const b=await ci.getType(ty);const bm=await createImageBitmap(b);st.w=bm.width;st.h=bm.height;st.name='Clipboard';paint();return}}toast('No image on the clipboard')}catch(err){toast('The browser didn’t allow reading the clipboard')}return}
        if(it.spec){Object.assign(st,{name:/^Untitled(-\d+)?$/.test(it.spec.name)&&window.SupWork?window.SupWork.freeName(true):it.spec.name,w:it.spec.w,h:it.spec.h,dpi:it.spec.dpi||72,mode:it.spec.mode||'RGB Color',bits:it.spec.bits||8,bg:it.spec.bg||'White',bgc:it.spec.bgc||'#ffffff',profile:it.spec.profile||st.profile,par:it.spec.par||'Square Pixels',art:!!it.spec.art,layout:it.spec.layout||null,resU:'in',unit:'px'})}
        else{Object.assign(st,{name:it.name,w:it.w,h:it.h,dpi:it.dpi||72,resU:'in',unit:it.u&&it.u!=='px'?it.u:'px',par:it.par||'Square Pixels',layout:it.layout||null})}
        paint()};
      el.ondblclick=()=>{if(!it.clip)create()}});
    paint()};
  const readWH=()=>{const d=dpiIn(),w=+q('#ndW').value,h=+q('#ndH').value;if(w>0)st.w=toPx(w,st.unit,d);if(h>0)st.h=toPx(h,st.unit,d)};
  q('#ndW').oninput=()=>{selKey=null;st.layout=null;readWH();paint()};q('#ndH').oninput=()=>{selKey=null;st.layout=null;readWH();paint()};
  q('#ndU').onchange=()=>{st.unit=q('#ndU').value;paint()};
  q('#ndR').oninput=()=>{const v=+q('#ndR').value;if(v>0){const keepPhysical=st.unit!=='px';const oldD=dpiIn();st.dpi=v;if(keepPhysical){const k=dpiIn()/oldD;st.w*=k;st.h*=k}}paint()};
  q('#ndRU').onchange=()=>{const was=st.resU;st.resU=q('#ndRU').value;st.dpi=was==='in'&&st.resU==='cm'?st.dpi/2.54:was==='cm'&&st.resU==='in'?st.dpi*2.54:st.dpi;paint()};
  q('#ndName').oninput=()=>{st.name=q('#ndName').value.slice(0,60)};
  q('#ndM').onchange=()=>{st.mode=q('#ndM').value;if(st.mode==='Bitmap')st.bits=8;paint()};q('#ndB').onchange=()=>{st.bits=+q('#ndB').value};
  q('#ndBg').onchange=()=>{st.bg=q('#ndBg').value;if(st.bg==='Custom…')q('#ndBgc').click();paint()};q('#ndBgc').oninput=()=>{st.bgc=q('#ndBgc').value;st.bg='Custom…';paint()};
  q('#ndP').onchange=()=>{st.profile=q('#ndP').value};q('#ndA').onchange=()=>{st.par=q('#ndA').value};q('#ndArt').onchange=()=>{st.art=q('#ndArt').checked};
  q('#ndPort').onclick=()=>{if(st.w>st.h){const t=st.w;st.w=st.h;st.h=t}paint()};q('#ndLand').onclick=()=>{if(st.h>st.w){const t=st.w;st.w=st.h;st.h=t}paint()};
  q('#ndQ').oninput=draw;
  q('#ndSave').onclick=()=>{const P2=px();const a=LS.get('sup.savedDocPresets',[]);a.push({name:st.name||'Preset',w:P2.w,h:P2.h,dpi:Math.round(dpiIn()),mode:st.mode,bits:st.bits,bg:st.bg,bgc:st.bgc,profile:st.profile,par:st.par,art:st.art});LS.set('sup.savedDocPresets',a.slice(-40));toast('Saved preset “'+(st.name||'Preset')+'”');cat='Saved';draw()};
  q('#ndClose').onclick=()=>UI().closeModal();q('#ndX').onclick=()=>UI().closeModal();
  const create=()=>{readWH();const P2=px(),dpi=Math.round(dpiIn()),bgv=bgValue(),name=(st.name||'Untitled').slice(0,60);UI().closeModal();
    try{window.SupWork&&window.SupWork.room()}catch(e){}
    C().newDocument(P2.w,P2.h,bgv);S().canvasLocked=true;S().docName=name;try{UI().refreshDocName()}catch(e){}
    const pa=PARS.find(p=>p[0]===st.par)||PARS[0];S().docMeta={dpi,mode:st.mode,bits:st.mode==='Bitmap'?1:st.bits,profile:st.profile,par:pa[1],parName:pa[0]};
    if(st.mode==='Grayscale'||st.mode==='Bitmap'){try{C().eachLeaf(null,L=>{const g=L.canvas.getContext('2d'),im=g.getImageData(0,0,L.canvas.width,L.canvas.height),d=im.data;for(let i=0;i<d.length;i+=4){const v=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];d[i]=d[i+1]=d[i+2]=v}g.putImageData(im,0,0)})}catch(e){}}
    if(st.art){try{const L=S().layers[0];const G={id:C().uid(),name:'Artboard 1',type:'group',children:[L],collapsed:false,opacity:1,visible:true,locked:false,rot:0};S().layers=[G];S().activeId=L.id;C().pushHistory('Artboard')}catch(e){}}
    applyDisplayMode();try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}C().render();
    const r=LS.get('sup.recentDocs',[]).filter(x=>!(x.w===P2.w&&x.h===P2.h&&plainN(x.name)===plainN(name)));r.unshift({name:plainN(name),w:P2.w,h:P2.h,dpi,mode:st.mode,bits:st.bits,bg:st.bg,bgc:st.bgc,profile:st.profile,par:st.par,art:st.art,layout:st.layout});LS.set('sup.recentDocs',r.slice(0,10));
    if(st.layout&&window.SupManga)setTimeout(()=>window.SupManga.openLayout(st.layout),250)};
  q('#ndCreate').onclick=create;
  box.addEventListener('keydown',(e)=>{if(e.key==='Enter'&&e.target.tagName!=='BUTTON'&&!e.target.closest('.ndSearch')){if(e.target.dataset.mathType)e.target.dispatchEvent(new Event('change',{bubbles:true}));e.preventDefault();create()}},{signal:box.life.signal});
  if(welcome){q('#npSkip').onclick=()=>{UI().closeModal();C().newDocument(1600,1000,'#ffffff');S().canvasLocked=true;S().docName='Untitled';try{UI().refreshDocName()}catch(e){}};
    q('#npMedia').onclick=()=>{create();setTimeout(()=>{const f=$('#fileInput');f&&f.click()},50);toast('Pick media — it lands on your new canvas')};
    q('#npProj').onclick=()=>{UI().closeModal();const f=$('#projectInput');f&&f.click()}}
  draw();box.scrollTop=0;setTimeout(()=>{try{q('#ndCreate').focus({preventScroll:true})}catch(e){}},30)}

/* ================= Analyze ================= */
function analyze(){const W=S().docW,H=S().docH,M=meta(),G=S().guides||[],g=P().gridCfg(),issues=[],fixes=[];
  const fmt=(v)=>(Math.round(v*100)/100).toString();
  // guides
  const vs=G.filter(x=>x.o==='v').map(x=>x.p).sort((a,b)=>a-b),hs=G.filter(x=>x.o==='h').map(x=>x.p).sort((a,b)=>a-b);
  const off=G.filter(x=>x.p<0||x.p>(x.o==='v'?W:H));if(off.length){issues.push(['warn',off.length+' guide'+(off.length>1?'s are':' is')+' outside the picture']);fixes.push(['Remove off-canvas guides',()=>{S().guides=G.filter(x=>!off.includes(x))}])}
  const dup=[];const chk=(arr,o)=>{for(let i=1;i<arr.length;i++)if(Math.abs(arr[i]-arr[i-1])<1.0)dup.push({o,p:arr[i]})};chk(vs,'v');chk(hs,'h');
  if(dup.length){issues.push(['warn',dup.length+' guide'+(dup.length>1?'s sit':' sits')+' within 1 px of another (duplicates)']);fixes.push(['Merge duplicate guides',()=>{const out=[];for(const x of S().guides){if(!out.some(y=>y.o===x.o&&Math.abs(y.p-x.p)<1))out.push(x)}S().guides=out}])}
  const frac=G.filter(x=>Math.abs(x.p-Math.round(x.p))>0.01);if(frac.length){issues.push(['info',frac.length+' guide'+(frac.length>1?'s are':' is')+' on a sub-pixel position (edges may blur when snapped)']);fixes.push(['Round guides to whole pixels',()=>{S().guides.forEach(x=>x.p=Math.round(x.p))}])}
  const near=G.filter(x=>{const c=(x.o==='v'?W:H)/2;return Math.abs(x.p-c)>0.01&&Math.abs(x.p-c)<=3});if(near.length){issues.push(['warn',near.length+' guide'+(near.length>1?'s are':' is')+' 1–3 px off the centre line']);fixes.push(['Snap near-centre guides to the centre',()=>{S().guides.forEach(x=>{const c=(x.o==='v'?W:H)/2;if(Math.abs(x.p-c)<=3)x.p=c})}])}
  const thirds=[];for(const x of G){const L=x.o==='v'?W:H;for(const f of [1/3,2/3])if(Math.abs(x.p-L*f)<=2)thirds.push(x)}
  const sym=(arr,L)=>{let pairs=0,un=0;for(const p of arr){if(Math.abs(p-L/2)<0.5)continue;if(arr.some(q=>Math.abs(q-(L-p))<=1))pairs++;else un++}return {pairs:pairs/2,un}};const sv=sym(vs,W),sh=sym(hs,H);
  if(sv.un+sh.un>0&&sv.pairs+sh.pairs>0)issues.push(['info',(sv.un+sh.un)+' guide'+((sv.un+sh.un)>1?'s have':' has')+' no mirror partner (layout isn’t symmetric)']);
  // spacing rhythm for columns
  const gaps=(arr)=>arr.slice(1).map((p,i)=>p-arr[i]).filter(g=>g>=1);for(const [arr,o] of [[vs,'Vertical'],[hs,'Horizontal']]){const gg=gaps(arr);const inner=gg.length>=4?gg.slice(1,-1):gg;if(inner.length<3)continue;const cl=[];for(const v of inner){if(!cl.some(c=>Math.abs(c-v)<=1))cl.push(v)}if(cl.length>2)issues.push(['info',o+' guides don’t follow a steady column/gutter rhythm (spacings '+cl.slice(0,6).map(v=>Math.round(v)).join(', ')+' px)'])}
  // grid
  if(g.on){const ev=+g.every||100;if(W%ev||H%ev)issues.push(['info','Grid ('+ev+' px) doesn’t divide the canvas evenly ('+W+'×'+H+')']);const offGrid=G.filter(x=>Math.abs(x.p/((ev)/(g.subs||1))-Math.round(x.p/((ev)/(g.subs||1))))>0.02);if(offGrid.length&&G.length)issues.push(['info',offGrid.length+' guide'+(offGrid.length>1?'s don’t':' doesn’t')+' land on a grid line'])}
  // layers vs guides
  const layerRows=[];const targetsX=vs.concat([0,W/2,W]),targetsY=hs.concat([0,H/2,H]);
  try{C().eachLeaf(null,L=>{if(L.visible===false||!L.canvas)return;const b=layerBounds(L);if(!b)return;const ex=[b.x,b.x+b.w/2,b.x+b.w],ey=[b.y,b.y+b.h/2,b.y+b.h];
    let on=0,miss=[];for(const e of ex)for(const t of targetsX){const d=Math.abs(e-t);if(d<0.6)on++;else if(d<=3)miss.push(['x',e,t])}for(const e of ey)for(const t of targetsY){const d=Math.abs(e-t);if(d<0.6)on++;else if(d<=3)miss.push(['y',e,t])}
    layerRows.push({L,b,on,miss});if(miss.length)issues.push(['warn','“'+L.name+'” is '+miss.length+'× within 3 px of a guide/centre/edge but not on it'])})}catch(e){}
  // sampler / ruler / count / notes
  const sam=(S().samplers||[]).map((q,i)=>{const c=P().sampleAt(q);return {i:i+1,x:q.x,y:q.y,hex:P().hex(c),c}});
  const R=P().rulerInfo(),cnt=S().counts,notes=S().notes||[];
  if((S().samplers||[]).some(q=>q.x<0||q.y<0||q.x>=W||q.y>=H))issues.push(['warn','A colour sampler is outside the picture']);
  if(cnt)for(const gg of cnt.groups){const outside=gg.marks.filter(m=>m.x<0||m.y<0||m.x>W||m.y>H).length;if(outside)issues.push(['warn',outside+' count mark'+(outside>1?'s':'')+' in “'+gg.name+'” are outside the picture']);
    for(let i=0;i<gg.marks.length;i++)for(let j=i+1;j<gg.marks.length;j++)if(Math.hypot(gg.marks[i].x-gg.marks[j].x,gg.marks[i].y-gg.marks[j].y)<3){issues.push(['warn','“'+gg.name+'” has marks '+(i+1)+' and '+(j+1)+' on top of each other (double count?)']);break}}
  if(R&&Math.abs(R.ang%90)>0.05&&Math.abs(R.ang%90)<5)issues.push(['info','The ruler line is '+fmt(Math.abs(((R.ang%90)+90)%90>45?90-((R.ang%90)+90)%90:((R.ang%90)+90)%90))+'° off level/plumb — Straighten Layer can fix it']);
  const html=`<h2 style="display:flex;align-items:center;gap:8px">${ico('chart')} Analyze</h2>
  <div class="anWrap"><div class="anCol">
   <div class="anSec"><b>Checks</b>${issues.length?`<ul class="anList">${issues.map(i=>`<li class="an-${i[0]}">${ico(i[0]==='warn'?'triangle-alert':'info')}<span>${esc(i[1])}</span></li>`).join('')}</ul>`:`<div class="anOk">${ico('circle-check')} Everything lines up — no problems found.</div>`}
   ${fixes.length?`<div class="anFix">${fixes.map((f,i)=>`<button class="btn" data-fix="${i}">${esc(f[0])}</button>`).join('')}<button class="btn primary" id="anFixAll">Fix all</button></div>`:''}</div>
   <div class="anSec"><b>Document</b><table class="anT"><tr><td>Size</td><td>${W} × ${H} px (${fmt(W/M.dpi)} × ${fmt(H/M.dpi)} in @ ${M.dpi} ppi)</td></tr><tr><td>Mode</td><td>${esc(M.mode)}, ${M.bits} bit</td></tr><tr><td>Profile</td><td>${esc(M.profile)}</td></tr><tr><td>Pixel aspect</td><td>${esc(M.parName)}</td></tr><tr><td>Layers</td><td>${C().leafCount()}</td></tr><tr><td>Grid</td><td>${g.on?`every ${g.every} px, ${g.subs} subdivisions${g.snap?', snapping':''}`:'off'}</td></tr></table></div>
   <div class="anSec"><b>Guides (${G.length})</b>${G.length?`<table class="anT"><tr><th>#</th><th>Orientation</th><th>Position</th><th>%</th><th>Notes</th></tr>${G.map((x,i)=>{const L=x.o==='v'?W:H,n=[];if(Math.abs(x.p-L/2)<0.5)n.push('centre');if(thirds.includes(x))n.push('rule of thirds');if(x.p<0||x.p>L)n.push('off-canvas');return `<tr><td>${i+1}</td><td>${x.o==='v'?'Vertical':'Horizontal'}</td><td>${fmt(x.p)} px</td><td>${fmt(x.p/L*100)}%</td><td>${n.join(', ')}</td></tr>`}).join('')}</table>`:'<div class="anDim">No guides. Drag from a ruler or use View › Guides.</div>'}</div>
  </div><div class="anCol">
   <div class="anSec"><b>Ruler</b>${R?`<table class="anT"><tr><td>Start</td><td>${fmt(R.x)}, ${fmt(R.y)}</td></tr><tr><td>W × H</td><td>${fmt(R.w)} × ${fmt(R.h)} px</td></tr><tr><td>Length</td><td>${fmt(R.len)} px (${fmt(R.len/M.dpi)} in)</td></tr><tr><td>Angle</td><td>${fmt(R.ang)}°</td></tr></table>`:'<div class="anDim">No measurement. Use the Ruler tool (I).</div>'}</div>
   <div class="anSec"><b>Colour samplers (${sam.length})</b>${sam.length?`<table class="anT"><tr><th>#</th><th>X, Y</th><th>Colour</th><th>RGB</th></tr>${sam.map(s=>`<tr><td>${s.i}</td><td>${s.x}, ${s.y}</td><td><i class="anSw" style="background:${s.hex}"></i>${s.hex}</td><td>${s.c.r}, ${s.c.g}, ${s.c.b}</td></tr>`).join('')}</table>`:'<div class="anDim">None placed.</div>'}</div>
   <div class="anSec"><b>Counts</b>${cnt&&cnt.groups.some(x=>x.marks.length)?`<table class="anT">${cnt.groups.map(x=>`<tr><td><i class="anSw" style="background:${x.color};border-radius:50%"></i>${esc(x.name)}</td><td>${x.marks.length}</td></tr>`).join('')}<tr><td><b>Total</b></td><td><b>${cnt.groups.reduce((a,x)=>a+x.marks.length,0)}</b></td></tr></table>`:'<div class="anDim">Nothing counted.</div>'}</div>
   <div class="anSec"><b>Notes (${notes.length})</b>${notes.length?`<ul class="anNotes">${notes.slice(0,30).map(n=>`<li><b>${esc(n.author||'Note')}</b> ${esc(n.date||'')} — ${esc(String(n.text||'(empty)').slice(0,120))}</li>`).join('')}</ul>`:'<div class="anDim">No notes.</div>'}</div>
   <div class="anSec"><b>Layer alignment</b>${layerRows.length?`<table class="anT"><tr><th>Layer</th><th>Bounds</th><th>On guides</th><th>Near misses</th></tr>${layerRows.slice(0,40).map(r=>`<tr><td>${esc(r.L.name)}</td><td>${r.b.w}×${r.b.h} @ ${r.b.x},${r.b.y}</td><td>${r.on}</td><td>${r.miss.length?r.miss.map(m=>m[0]+' '+fmt(m[1])+'→'+fmt(m[2])).slice(0,3).join('; '):'—'}</td></tr>`).join('')}</table>`:'<div class="anDim">No visible pixel layers.</div>'}</div>
  </div></div>
  <div class="btnRow"><button class="btn" id="anCsv">${ico('download')} Export data (CSV)</button><button class="btn" id="anRe">${ico('refresh')} Re-check</button><span style="flex:1"></span><button class="btn primary" id="anOk">Close</button></div>`;
  const box=UI().openModal(html);box.classList.add('wide','anBox');const q=(s)=>box.querySelector(s);
  box.querySelectorAll('[data-fix]').forEach(b=>b.onclick=()=>{fixes[+b.dataset.fix][1]();C().pushHistory('Fix guides');C().render();UI().closeModal();analyze();toast('Fixed')});
  const fa=q('#anFixAll');if(fa)fa.onclick=()=>{fixes.forEach(f=>f[1]());C().pushHistory('Fix guides');C().render();UI().closeModal();analyze();toast('Applied '+fixes.length+' fix'+(fixes.length>1?'es':''))};
  q('#anRe').onclick=()=>{UI().closeModal();analyze()};q('#anOk').onclick=()=>UI().closeModal();
  q('#anCsv').onclick=()=>{const rows=[['kind','name','x','y','w','h','value']];G.forEach((x,i)=>rows.push(['guide',x.o==='v'?'vertical':'horizontal',x.o==='v'?x.p:'',x.o==='h'?x.p:'','','','']));
    if(R)rows.push(['ruler','',R.x,R.y,R.w,R.h,'len '+fmt(R.len)+' ang '+fmt(R.ang)]);sam.forEach(s=>rows.push(['sampler','#'+s.i,s.x,s.y,'','',s.hex]));
    if(cnt)cnt.groups.forEach(x=>x.marks.forEach((m,i)=>rows.push(['count',x.name+' #'+(i+1),m.x,m.y,'','',''])));layerRows.forEach(r=>rows.push(['layer',r.L.name,r.b.x,r.b.y,r.b.w,r.b.h,'on '+r.on+' / near '+r.miss.length]));
    issues.forEach(i=>rows.push(['check',i[0],'','','','',i[1]]));
    const csv=rows.map(r=>r.map(v=>{const s=String(v);return /[",\n]/.test(s)||/^[=+\-@]/.test(s)?'"'+(/^[=+\-@]/.test(s)?"'":'')+s.replace(/"/g,'""')+'"':s}).join(',')).join('\n');
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download=(S().docName||'document')+'-analysis.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)};
  return {issues,guides:G.length,layers:layerRows.length}}

/* ================= menus ================= */
function patchMenus(){const M=UI()&&UI().MENUS;if(!M||M._pro)return false;M._pro=true;
  const view=M.find(m=>m.label==='View'),img=M.find(m=>m.label==='Image'),edit=M.find(m=>m.label==='Edit'),sel=M.find(m=>m.label==='Select');
  const lazy=(o,fn)=>{Object.defineProperty(o,'sub',{get:fn,enumerable:true,configurable:true});return o};
  if(view){const it=view.items;const gi=it.findIndex(x=>x.label==='Toggle grid');
    const gridItem={key:"Ctrl+'",fn:()=>{const g=P().gridCfg();P().setGrid({on:!g.on});toast(!g.on?'Grid on':'Grid off')}};
    Object.defineProperty(gridItem,'label',{get:()=>(P().gridCfg().on?'✓ ':'')+'Grid',enumerable:true,configurable:true});
    if(gi>=0)it.splice(gi,1,gridItem);else it.push(gridItem);
    const ai=it.findIndex(x=>x.label==='Add guide…');const guides=lazy({label:'Guides'},()=>P().guideMenuItems());
    if(ai>=0)it.splice(ai,1,guides);else it.push(guides);
    const ci=it.findIndex(x=>x.label==='Clear guides');if(ci>=0)it.splice(ci,1);
    const at=it.indexOf(gridItem)+1;S().pixelGrid=LS.get('sup.pixelGrid',true)!==false;S().sharpPx=LS.get('sup.sharpPx',true)!==false;
    it.splice(at,0,{label:'Grid & Guides Settings…',fn:()=>P().gridDialog()},{_l:()=>(S().pixelGrid!==false?'✓ ':'')+'Pixel Grid',fn:()=>{S().pixelGrid=S().pixelGrid===false;LS.set('sup.pixelGrid',S().pixelGrid);C().render();toast(S().pixelGrid?'Pixel grid on: it shows from 600% on':'Pixel grid off')}},{_l:()=>(S().sharpPx!==false?'✓ ':'')+'Sharp Pixels When Zoomed In',fn:()=>{S().sharpPx=S().sharpPx===false;LS.set('sup.sharpPx',S().sharpPx);C().dropView();C().render()}},{_l:()=>(P().gridCfg().snap?'✓ ':'')+'Snap to Grid',fn:()=>{const g=P().gridCfg();P().setGrid({snap:!g.snap,on:g.on||!g.snap});toast(!g.snap?'Snap to grid on':'Snap to grid off')}},
      {_l:()=>(S().showExtras!==false?'✓ ':'')+'Extras',key:'Ctrl+H',fn:()=>{S().showExtras=S().showExtras===false;C().render()}},
      lazy({label:'Pixel Aspect Ratio'},()=>PARS.map(p=>({label:(meta().parName===p[0]?'✓ ':'')+p[0],fn:()=>{setMeta({par:p[1],parName:p[0]})}})).concat([{label:'—'},{label:(S().parCorrect!==false?'✓ ':'')+'Pixel Aspect Ratio Correction',fn:()=>{S().parCorrect=S().parCorrect===false;applyDisplayMode()}}])),
      {label:'—'},{_l:()=>(taskbarOn()?'✓ ':'')+'Contextual Task Bar',fn:()=>{LS.set('sup.taskbar',!taskbarOn());refreshTaskbar()}},
      lazy({label:'Panels'},()=>windowMenu().map(x=>Object.assign(x,{label:(x.checked?'✓ ':'')+x.label}))),
      {_l:()=>(document.body.classList.contains('iconOnly')?'✓ ':'')+'Icon-only Buttons',fn:()=>iconOnly(!document.body.classList.contains('iconOnly'))},
      {_l:()=>(document.body.classList.contains('winMenus')?'✓ ':'')+'Light Menus',fn:()=>{const on=!document.body.classList.contains('winMenus');document.body.classList.toggle('winMenus',on);LS.set('sup.winMenus',on)}},
      {label:'Edit Toolbar…',fn:customizeToolbar})}
  if(view)for(const x of view.items)if(x&&x._l){const f=x._l;Object.defineProperty(x,'label',{get:f,enumerable:true,configurable:true})}
  if(img){const it=img.items;let at=it.findIndex(x=>x.label==='Resize image…');if(at<0)at=0;
    it.splice(at,0,lazy({label:'Mode'},()=>MODES.map(m=>({label:(meta().mode===m?'✓ ':'')+m,fn:()=>setMode(m)})).concat([{label:'—'},...[8,16,32].map(b=>({label:(meta().bits===b?'✓ ':'')+b+' Bits/Channel',fn:()=>{setMeta({bits:b});toast(b+' bits/channel recorded (editing stays 8-bit)')}})),{label:'—'},{label:'Mode & Profile…',fn:modeDialog}])),{label:'—'});
    it.push({label:'—'},lazy({label:'Analysis'},()=>[{label:'Analyze Guides, Rulers & Data…',fn:analyze},{label:'Ruler Tool',key:'I',fn:()=>setTool('ruler')},{label:'Count Tool',key:'I',fn:()=>setTool('count')},{label:'Color Sampler Tool',key:'I',fn:()=>setTool('sampler')}]))}
  if(edit){const it=edit.items;const pi=it.findIndex(x=>x.label==='Preferences…');const ins=[{label:'Assign Profile…',fn:modeDialog},{label:'Convert to Profile…',fn:modeDialog},{label:'Toolbar…',fn:customizeToolbar}];if(pi>=0)it.splice(pi,0,...ins);else it.push(...ins)}
  if(sel){const it=sel.items;const si=it.findIndex(x=>x.label==='Select Subject');it.splice(si+1,0,{label:'Object Selection Tool',key:'W',fn:()=>setTool('objsel')},{label:'Quick Selection Tool',key:'W',fn:()=>setTool('quicksel')},{label:'Single Row / Column Marquee',fn:()=>setTool('rowsel')});it.push({label:'—'},{label:'New Guides from Selection',fn:()=>P().guidesFromSel()})}
  try{UI().buildMenus()}catch(e){}return true}
// Ctrl+' grid, Ctrl+H extras, Alt+Ctrl+; lock guides
window.addEventListener('keydown',(e)=>{const t=e.target,tag=((t&&t.tagName)||'').toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select'||(t&&t.isContentEditable))return;if(keysBusy())return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key==="'"){e.preventDefault();e.stopImmediatePropagation();const g=P().gridCfg();P().setGrid({on:!g.on})}
  else if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&(e.key==='h'||e.key==='H')){e.preventDefault();e.stopImmediatePropagation();S().showExtras=S().showExtras===false;C().render()}
  else if((e.ctrlKey||e.metaKey)&&e.altKey&&e.key===';'){e.preventDefault();S().guidesLocked=!S().guidesLocked;toast(S().guidesLocked?'Guides locked':'Guides unlocked')}},true);

/* ================= boot ================= */
function docChanged(){applyDisplayMode();lastTbSig='';refreshTaskbar();try{for(const id of ['propsPaneEl','filesPaneEl'])refreshPane(id)}catch(e){}}
function boot(){if(!UI()||!UI().MENUS||!P()||!$('#toolBtnsEl')){setTimeout(boot,80);return}
  document.body.classList.toggle('winMenus',LS.get('sup.winMenus',true)!==false);iconOnly(LS.get('sup.iconOnly',true)!==false);
  try{S().guideColor=LS.get('sup.guideColor',null)||undefined}catch(e){}
  patchMenus();wrapFlat();buildToolbar();wireCanvasContext();wirePanels();labelIcons();refreshTaskbar();applyDisplayMode();
  const sv=$('#saveProjBtn');if(sv&&!sv.querySelector('svg')){sv.innerHTML=ico('download')+'<span>Save</span>';sv.classList.add('icBtn')}
  const ex=$('#exportBtn');if(ex&&!ex.querySelector('svg')){ex.innerHTML=ico('upload')+'<span>Export</span>';ex.classList.add('icBtn');ex.title='Export…'}
  window.addEventListener('resize',()=>placeTaskbar())}
window.SupProUI={placeTaskbar,addPane,buildToolbar,customizeToolbar,refreshTaskbar,gradientPopup,popup,closePop,newDoc,analyze,modeDialog,setMode,floatPane,dock,closePane,paneMenu,drawSwatches,drawProps,drawFiles,docChanged,tbCfg,canvasContext,brushPopup,selPopup,iconOnly};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,30));else setTimeout(boot,30);
})();
