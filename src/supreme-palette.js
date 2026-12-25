/* Supreme command palette — Ctrl/Cmd+K. Type to find and run anything:
   every menu item (with its path), tools, side panels, layers, Customize pages.
   Ranks by fuzzy match, then by how often you use each command.
   Exposes window.SupPalette = {open, close, commands}. */
(function(){
"use strict";
const ico=(n)=>window.ico?window.ico(n):'';
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let el=null,input=null,list=null,items=[],shown=[],sel=0;
let usage={};try{usage=JSON.parse(localStorage.getItem('supPaletteUse')||'{}')||{}}catch(e){usage={}}
function bump(id){usage[id]=(usage[id]||0)+1;try{localStorage.setItem('supPaletteUse',JSON.stringify(usage))}catch(e){}}

const MENU_ICON={File:'copy',Edit:'pencil',Image:'crop',Layer:'layers',Select:'square-dashed',Adjust:'sun-medium',Filter:'droplet',Effects:'wand-sparkles','3D':'box',View:'eye',Help:'info'};
function commands(){
  const out=[],UI=window.SupUI||{};
  // menus (recursively, skipping separators and disabled stubs)
  const walk=(arr,path,top)=>{for(const it of arr||[]){
    if(!it||it.label==='—'||window.SupNoAI&&window.SupNoAI.hide(it))continue;
    if(it.sub){walk(it.sub,path.concat(it.label),top);continue}
    if(!it.fn||it.dis===true)continue;
    const name=String(it.label).replace(/…$/,'');
    out.push({id:'m:'+path.concat(it.label).join('/'),name,path:path.join(' › '),key:it.key||'',icon:MENU_ICON[top]||'chevron-right',
      enabled:()=>{try{return UI.menuEnabled?UI.menuEnabled(it):true}catch(e){return true}},run:()=>UI.runItem?UI.runItem(it,top):it.fn()});
  }};
  for(const m of UI.MENUS||[])walk(m.items,[m.label],m.label);
  // tools
  for(const t of UI.TOOLS||[])out.push({id:'t:'+t.id,name:t.name,path:'Tool',key:t.key,icon:t.icon,run:()=>UI.setTool&&UI.setTool(t.id)});
  // side panels
  document.querySelectorAll('#sideTabsEl button').forEach(b=>{
    const nm=b.textContent.trim();out.push({id:'p:'+b.dataset.pane,name:nm+' panel',path:'Show panel',icon:'layers',run:()=>{document.body.classList.remove('sideHidden','panelsHidden');b.click()}});
  });
  // layers
  try{
    const C=window.SupCore,S=window.Sup;
    const walkL=(arr)=>{for(const L of arr||[]){out.push({id:'l:'+L.id,name:L.name,path:'Select layer',icon:L.type==='group'?'folder':'layers',transient:true,
      run:()=>{S.activeId=L.id;try{refreshLayersUI()}catch(e){}try{C.render()}catch(e){}try{UI.refreshInspector&&UI.refreshInspector()}catch(e){}}});if(L.type==='group')walkL(L.children)}};
    walkL([...(S.layers||[])].reverse());
  }catch(e){}
  // customize pages + a few direct toggles
  const cust=(tab,label)=>({id:'c:'+tab,name:'Customize: '+label,path:'Customize',icon:'sliders-horizontal',run:()=>{window.SupCustom&&window.SupCustom.open();setTimeout(()=>{const b=document.querySelector(`#supCustWin [data-tab="${tab}"]`);b&&b.click()},0)}});
  out.push(cust('look','Theme, colors, scale, font'),cust('layout','Layout and sizes'),cust('panels','Side panel tabs'),cust('tools','Tool bar'),cust('canvas','Canvas background and checkerboard'),cust('share','Import / export settings'));
  if(window.SupCustom){
    const tog=(k,label)=>out.push({id:'ct:'+k,name:label,path:'Customize',icon:'sliders-horizontal',run:()=>{const c=window.SupCustom.get();window.SupCustom.set(k,!c[k])}});
    tog('sideLeft','Move side panel to the other side');tog('dockTop','Move tool bar top / bottom');tog('showStatus','Show / hide status bar');tog('showOptions','Show / hide tool options bar');
  }
  // extra commands registered by other modules
  for(const x of extra)if(!(window.SupNoAI&&window.SupNoAI.hide(x)))out.push(x);
  return out;
}
const extra=[];
function register(cmd){extra.push(cmd)}

// fuzzy score: consecutive and word-start matches score higher; 0 = no match
function score(q,text){
  q=q.toLowerCase();const t=text.toLowerCase();
  if(!q)return 1;
  const idx=t.indexOf(q);if(idx>=0)return 1000-idx*2+(idx===0||/\W/.test(t[idx-1])?200:0);
  let s=0,ti=0,run=0,first=-1,n=0;
  for(const ch of q){
    if(ch===' '){continue}
    const f=t.indexOf(ch,ti);if(f<0)return 0;
    if(first<0)first=f;n++;
    run=(f===ti)?run+1:0;s+=1+run*3+((f===0||/\W/.test(t[f-1]))?6:0);ti=f+1;
  }
  // letters scattered across the whole name aren't a real match
  if(ti-first>Math.max(n*2,n+4))return 0;
  return s;
}
function filter(){
  const q=input.value.trim();
  const scored=[];
  for(const c of items){
    const hay=c.name+' '+(c.path||'');
    let sc=score(q,c.name)*2;if(!sc)sc=score(q,hay);if(!sc)continue;
    if(c.enabled&&!c.enabled())sc*=0.3;
    sc+=Math.min(400,(usage[c.id]||0)*(q?15:60));
    scored.push([sc,c]);
  }
  scored.sort((a,b)=>b[0]-a[0]);
  shown=scored.slice(0,60).map(x=>x[1]);
  if(!q){ // empty: recent first, then common commands
    const rec=items.filter(c=>usage[c.id]).sort((a,b)=>usage[b.id]-usage[a.id]).slice(0,8);
    const rest=items.filter(c=>!usage[c.id]&&!c.transient).slice(0,40);
    shown=rec.concat(rest);
  }
  sel=0;draw();
}
function draw(){
  const q=input.value.trim();
  list.innerHTML=shown.length?shown.map((c,i)=>{
    const off=c.enabled&&!c.enabled();
    return `<li role="option" id="cp-o${i}" aria-selected="${i===sel}" class="${i===sel?'on':''}${off?' off':''}" data-i="${i}">${ico(c.icon||'chevron-right')}<span class="cp-nm">${hl(c.name,q)}</span><span class="cp-path">${esc(c.path||'')}</span>${c.key?`<kbd>${esc(c.key)}</kbd>`:''}</li>`}).join('')
    :`<li class="cp-empty">Nothing matches “${esc(q)}”</li>`;
  input.setAttribute('aria-activedescendant',shown.length?'cp-o'+sel:'');
  const on=list.querySelector('li.on');if(on)on.scrollIntoView({block:'nearest'});
  const hint=el.querySelector('.cp-count');if(hint)hint.textContent=shown.length+' of '+items.length;
}
function hl(name,q){ // bold the matched letters
  if(!q)return esc(name);
  const t=name.toLowerCase(),ql=q.toLowerCase();const i=t.indexOf(ql);
  if(i>=0)return esc(name.slice(0,i))+'<b>'+esc(name.slice(i,i+q.length))+'</b>'+esc(name.slice(i+q.length));
  let out='',qi=0;for(const ch of name){if(qi<ql.length&&ch.toLowerCase()===ql[qi]){out+='<b>'+esc(ch)+'</b>';qi++}else out+=esc(ch)}return out;
}
function run(i){
  const c=shown[i];if(!c)return;
  if(c.enabled&&!c.enabled()){try{window.SupCore.toast(c.name+' isn’t available right now')}catch(e){}return}
  if(!c.transient)bump(c.id);
  close();
  setTimeout(()=>{try{c.run()}catch(e){console.warn(e);try{window.SupCore.toast('Could not run '+c.name)}catch(_){}}},0);
}
function build(){
  const st=document.createElement('style');
  st.textContent=`
#cpBack{position:fixed;inset:0;background:#0008;z-index:900;display:flex;justify-content:center;align-items:flex-start;padding-top:min(14vh,120px)}
#cpBack[hidden]{display:none}
#cpBox{width:min(620px,94vw);max-height:min(560px,76vh);display:flex;flex-direction:column;background:var(--menu,#1d1d22);border:1px solid var(--line2,#33333c);box-shadow:0 30px 100px #000,0 0 0 1px #000;color:var(--txt,#e6e6ec);font:13px/1.4 var(--ui-font,Inter,system-ui,sans-serif);border-radius:var(--rad,0px);overflow:hidden}
#cpBox .cp-in{display:flex;align-items:center;gap:10px;padding:0 14px;border-bottom:1px solid var(--line,#26262d)}
#cpBox .cp-in .ic{width:18px;height:18px;color:var(--dim,#8d8d98)}
#cpBox input{flex:1;height:52px;background:transparent;border:0;outline:0;color:inherit;font:inherit;font-size:16px}
#cpBox .cp-count{color:var(--dim,#8d8d98);font-size:11px;font-variant-numeric:tabular-nums;white-space:nowrap}
#cpBox ul{list-style:none;margin:0;padding:6px;overflow-y:auto;flex:1}
#cpBox li{display:flex;align-items:center;gap:10px;padding:0 10px;min-height:38px;cursor:pointer;border-radius:max(0px,calc(var(--rad,0px) - 2px))}
#cpBox li .ic{width:16px;height:16px;color:var(--dim,#8d8d98);flex:none}
#cpBox li.on{background:var(--acc,#3d7bff);color:#fff}
#cpBox li.on .ic,#cpBox li.on .cp-path,#cpBox li.on kbd{color:#ffffffd0}
#cpBox li.off{opacity:.45}
#cpBox .cp-nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#cpBox .cp-nm b{color:var(--hi,#ff8a2b);font-weight:700}
#cpBox li.on .cp-nm b{color:#fff;text-decoration:underline}
#cpBox .cp-path{color:var(--dim,#8d8d98);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:42%}
#cpBox kbd{font:11px/1 var(--ui-font,Inter,sans-serif);color:var(--dim,#8d8d98);border:1px solid var(--line2,#33333c);padding:3px 6px;background:transparent}
#cpBox .cp-empty{color:var(--dim,#8d8d98);justify-content:center;cursor:default;min-height:80px}
#cpBox .cp-foot{display:flex;gap:16px;padding:8px 14px;border-top:1px solid var(--line,#26262d);color:var(--dim,#8d8d98);font-size:11px}
#cpBox .cp-foot kbd{margin-right:4px}
@media (prefers-reduced-motion:no-preference){#cpBox{animation:cpIn .12s ease-out}@keyframes cpIn{from{transform:translateY(-6px);opacity:0}}}`;
  document.head.appendChild(st);
  el=document.createElement('div');el.id='cpBack';el.hidden=true;
  el.innerHTML=`<div id="cpBox" role="dialog" aria-label="Command palette"><div class="cp-in">${ico('search')}<input type="text" placeholder="Search commands, tools, layers, settings…" role="combobox" aria-expanded="true" aria-controls="cpList" autocomplete="off" spellcheck="false"><span class="cp-count"></span></div>
    <ul id="cpList" role="listbox"></ul><div class="cp-foot"><span><kbd>↑</kbd><kbd>↓</kbd>move</span><span><kbd>Enter</kbd>run</span><span><kbd>Esc</kbd>close</span></div></div>`;
  document.body.appendChild(el);
  input=el.querySelector('input');list=el.querySelector('ul');
  input.addEventListener('input',filter);
  input.addEventListener('keydown',(e)=>{
    e.stopPropagation();
    if(e.key==='ArrowDown'){e.preventDefault();sel=Math.min(shown.length-1,sel+1);draw()}
    else if(e.key==='ArrowUp'){e.preventDefault();sel=Math.max(0,sel-1);draw()}
    else if(e.key==='PageDown'){e.preventDefault();sel=Math.min(shown.length-1,sel+8);draw()}
    else if(e.key==='PageUp'){e.preventDefault();sel=Math.max(0,sel-8);draw()}
    else if(e.key==='Enter'){e.preventDefault();run(sel)}
    else if(e.key==='Escape'){e.preventDefault();close()}
  });
  input.addEventListener('keyup',e=>e.stopPropagation());
  list.addEventListener('mousemove',(e)=>{const li=e.target.closest('li[data-i]');if(li&&+li.dataset.i!==sel){sel=+li.dataset.i;draw()}});
  list.addEventListener('click',(e)=>{const li=e.target.closest('li[data-i]');if(li)run(+li.dataset.i)});
  el.addEventListener('pointerdown',(e)=>{if(e.target===el)close()});
}
let lastFocus=null;
function open(q){
  if(!el)build();
  lastFocus=document.activeElement;
  items=commands();
  el.hidden=false;input.value=q||'';filter();
  input.focus();setTimeout(()=>input.focus(),0);
}
function close(){if(el)el.hidden=true;try{lastFocus&&lastFocus.focus&&lastFocus.focus()}catch(e){}}
window.addEventListener('keydown',(e)=>{
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&(e.key==='k'||e.key==='K')){
    e.preventDefault();e.stopPropagation();
    if(el&&!el.hidden)close();else open();
  }
},true);
window.SupPalette={open,close,commands,register};
// a visible way in: top-bar search button
function addButton(){
  const qa=document.getElementById('quickActionsEl');if(!qa||document.getElementById('paletteBtn'))return;
  const b=document.createElement('button');b.id='paletteBtn';b.className='pill icBtn';b.title='Command palette (Ctrl+K)';
  b.innerHTML=ico('search')+'<span>Search</span><kbd style="white-space:nowrap;margin-left:6px;font-size:10px;padding:1px 5px;border:1px solid var(--line2);color:var(--dim)">Ctrl K</kbd>';
  b.onclick=()=>open();qa.insertBefore(b,qa.firstChild);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(addButton,0));else setTimeout(addButton,0);
})();
