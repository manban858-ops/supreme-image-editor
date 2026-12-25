/* Supreme actions: do something once while recording, then play it on any picture, or on many (File › Batch process…).
   An action is a list of steps, and a step is plain data, never code:
     filter  {id, p}            a filter with its settings            adjust {id, p}      a colour adjustment
     cmd     {path, form}       a menu command, with what was filled in in its dialog
     set     {v, at}            settings of a layer: opacity, blend mode, name, effects…
     new     {v, W, H, x, y}    a text, fill or adjustment layer      move {x,y} · xf {m,x,y} · crop · sel · order · pick (which layer)
     fit     {w,h}              resize so the picture fits             say {t}             a message that waits
     none    {t}                something that can't be repeated (a brush stroke): kept in the list as a note
   Recording listens to undo steps: whatever makes one is described by the tool that did it (note), by the menu command that ran, or by
   comparing the layers before and after. Files that are opened may only name known filters, known settings and harmless commands.
   Exposes window.SupActions. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI,F=()=>window.SupFilters,A=()=>window.SupAdjust,FX=()=>window.SupFX,P=()=>window.SupProUI;
const $=(s)=>document.querySelector(s),ico=(n)=>{try{return window.ico(n)}catch(e){return ''}},toast=(m)=>{try{C().toast(m)}catch(e){}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=(o)=>o==null?o:JSON.parse(JSON.stringify(o)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),uid=()=>'a'+Math.random().toString(36).slice(2,9),r2=(v)=>Math.round(v*100)/100,own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const num=(v,a,b,d)=>v!=null&&v!==''&&Number.isFinite(+v)?clamp(+v,a,b):d,str=(v,n)=>String(v==null?'':v).slice(0,n);

/* ================= menu commands ================= */
const norm=(s)=>String(s||'').replace(/^✓\s*/,'').replace(/…$/,'').trim();
const ROOT=new Set(['Edit','Image','Layer','Select','Adjust','Filter','Effects']);
// commands that need the mouse, open files or change the program itself can't be part of an action
const NEVER=/^(Ask Claude|Undo|Redo|History|Preferences|Keyboard shortcuts|Toolbar|Define Brush Tip|Duplicate Into|Replace Contents|Export Contents|Edit Contents|Symbols|Save layer to library|Timeline|Play Animation|Last Filter.*|Keep Filters Editable|Liquify|Ruler Tool|Count Tool|Color Sampler Tool|Analyze.*|Object Selection Tool|Quick Selection Tool|Single Row.*|Remove object|Smart remove|Select and Mask|Edit Text|Warp Text|Edit lasso points|Transform selection.*|Free Transform|Browse all effects|Fireworks|Depth with 3D|Text Layer|Adjustment Properties|Layer Style|Load Selection|Save Selection|Mode & Profile|—)$/;
const SIZE=/^(Resize image|Canvas size|Rotate Canvas|Aspect ratio)$/; // dialogs that start from the picture's own size: only what was changed is repeated
function walk(fn){for(const m of UI().MENUS||[])if(ROOT.has(m.label))(function w(items,path){for(const it of items||[]){if(!it||it.label==='—'||window.SupNoAI&&window.SupNoAI.hide(it))continue;const p=path.concat(norm(it.label));if(it.sub)w(it.sub,p);else if(typeof it.fn==='function'&&!NEVER.test(p[p.length-1]))fn(it,p)}})(m.items,[m.label])}
function find(path){let r=null;const k=path.join('\n');walk((it,p)=>{if(!r&&p.join('\n')===k)r=it});if(!r)walk((it,p)=>{if(!r&&p[0]===path[0]&&p[p.length-1]===path[path.length-1])r=it});return r}
const allowed=(path)=>Array.isArray(path)&&path.length>1&&path.length<7&&ROOT.has(path[0])&&!NEVER.test(path[path.length-1])&&!!find(path);
function wrapMenus(){walk((it,p)=>{const d=Object.getOwnPropertyDescriptor(it,'fn');if(!d||!d.writable||it.fn._act)return;const f=it.fn,g=function(){return rec&&!playing?during(p,()=>f.apply(it,arguments)):f.apply(it,arguments)};g._act=true;it.fn=g})}
// undo steps made by buttons and shortcuts that do the same as a command
const LABEL=[[/^New layer$/,'Layer','New','Layer'],[/^New folder$/,'Layer','New','Folder'],[/^Duplicate /,'Layer','Duplicate Layer'],[/^(Delete layer|Delete .+|Cut layer)$/,'Layer','Delete'],[/^Add mask$/,'Layer','Raster Mask','Add / Show Mask'],[/^Apply mask$/,'Layer','Raster Mask','Apply Mask'],[/^Delete mask$/,'Layer','Raster Mask','Delete Mask'],[/^Merge down$/i,'Layer','Merge Down'],[/^Flatten$/,'Layer','Flatten Image'],[/^Group layers$/,'Layer','Group Layers'],[/^Clipping mask|^Clip/i,'Layer','Clipping Mask'],[/^Select all$/,'Select','Select all'],[/^(Deselect|desel)$/,'Select','Deselect'],[/^Inverse$/,'Select','Inverse'],[/^Rasterize layer$/,'Layer','Rasterize Layer'],[/^Rasterize layer style$/,'Layer','Rasterize Layer Style'],[/^Convert to smart container$/,'Layer','Smart Object','Convert to Smart Container'],[/^Flip horizontal$/i,'Image','Flip horizontal'],[/^Flip vertical$/i,'Image','Flip vertical'],[/^Fill with foreground$/i,'Edit','Fill with foreground']];

/* ================= looking at the layers ================= */
const PK=['name','visible','opacity','fill','blend','clip','locked','tag','maskOff','maskLink','maskDensity','maskFeather','fx','adj','fillSpec','textSpec'];
function snap(){const c=C(),m=new Map(),ids=[];c.eachItem(null,L=>{ids.push(L.id);const p={};for(const k of PK){const v=L[k];if(v!=null)p[k]=typeof v==='object'?JSON.stringify(v):v}m.set(L.id,{p,x:L.x||0,y:L.y||0,v:L.canvas?c.verOf(L.canvas):'',mv:L.mask?c.verOf(L.mask):'',mods:JSON.stringify(L.mods||[]),rot:+L.rot||0})});
  return {W:S().docW,H:S().docH,ids,top:S().layers.map(L=>L.id),m,act:S().activeId}}
const nameOf=(id)=>{const L=C().findItem(id);return L?L.name:''};
// what a text, fill or adjustment layer consists of, or null for one made of pixels
function specOf(L){const v={name:L.name};for(const k of ['opacity','fill','blend','clip'])if(L[k]!=null)v[k]=L[k];try{if(window.SupStyle.anyOn(L.fx))v.fx=clone(L.fx)}catch(e){}
  if(L.textSpec){const o=clone(L.textSpec),M=window.SupLayerXf.placeOf(L),x=M[0]*o.x+M[2]*o.y+M[4],y=M[1]*o.x+M[3]*o.y+M[5];v.textSpec=o;return {k:'new',v,W:S().docW,H:S().docH,x:r2(x),y:r2(y)}}
  if(L.adj){v.adj=clone(L.adj);return {k:'new',v}}if(L.fillSpec){v.fillSpec=clone(L.fillSpec);return {k:'new',v}}return null}
/* The difference between two moments as steps; null when it can't be told (pixels were painted) */
function diff(a,b){
  if(a.W!==b.W||a.H!==b.H)return null;const add=b.ids.filter(i=>!a.m.has(i)),gone=a.ids.filter(i=>!b.m.has(i)),out=[];if(gone.length||add.length>1)return null;
  if(add.length){const L=C().findItem(add[0]),s=L&&specOf(L);if(!s)return null;out.push(s)}
  for(const id of b.ids){const p=a.m.get(id),q=b.m.get(id);if(!p)continue;const v={},K=[];for(const k of PK)if(p.p[k]!==q.p[k])K.push(k);const at=id===b.act?undefined:nameOf(id),live=K.some(k=>k==='textSpec'||k==='fillSpec');
    if(q.mods!==p.mods)return null;if((p.v!==q.v||p.mv!==q.mv)&&!live&&!(p.v!==q.v&&q.p.textSpec))return null;
    const L=C().findItem(id);for(const k of K)v[k]=L[k]===undefined?null:clone(L[k]);if(v.textSpec&&(p.x!==q.x||p.y!==q.y||p.v!==q.v)&&q.p.textSpec){const t=JSON.parse(p.p.textSpec),u=clone(L.textSpec);if(JSON.stringify(Object.assign(t,{x:0,y:0}))===JSON.stringify(Object.assign(u,{x:0,y:0})))delete v.textSpec}
    if(Object.keys(v).length)out.push(Object.assign({k:'set',v},at?{at}:{}));
    else if(p.x!==q.x||p.y!==q.y){if(p.rot!==q.rot)return null;out.push(Object.assign({k:'move',x:r2(q.x-p.x),y:r2(q.y-p.y)},at?{at}:{}))}
    else if(p.rot!==q.rot)return null}
  if(!add.length&&a.top.join()!==b.top.join()&&a.top.length===b.top.length){const id=b.top.find(i=>{const r=a.top.filter(x=>x!==i),s=b.top.filter(x=>x!==i);return r.join()===s.join()});if(id)out.push({k:'order',at:nameOf(id),to:b.top.length-1-b.top.indexOf(id)});else return null}
  return out;
}

/* ================= recording ================= */
let rec=null,playing=null; // rec: {act, at, steps…, last: how the layers looked, active, noted, key, cmd, late, inputs}
const modal=()=>{const b=$('#modalBackEl');return !!(b&&b.classList.contains('show'))},box=()=>$('#modalBoxEl');
function start(id){
  if(rec||playing)return;let a=list.find(x=>x.id===id);if(!a){a={id:uid(),name:freeName('Action'),steps:[]};list.push(a)}
  wrapMenus();keys=keyMap();rec={act:a,n:0,last:snap(),active:S().activeId,noted:null,key:null,cmd:null,late:null,inputs:0,at:a.steps.length};open1.add(a.id);cur={a:a.id,s:-1};pill();draw();
}
function stop(){if(!rec)return;const a=rec.act;rec=null;pill();save();draw();toast(a.steps.length?'“'+a.name+'” has '+a.steps.length+' step'+(a.steps.length===1?'':'s'):'Nothing was recorded')}
function put(s){const a=rec.act.steps,q=rec.n>0?a[rec.at-1]:null;
  // the same setting again (a slider, arrow keys): one step
  if(q&&q.k==='set'&&s.k==='set'&&q.at===s.at&&Object.keys(s.v).join()===Object.keys(q.v).join())q.v=s.v;
  else if(q&&q.k==='move'&&s.k==='move'&&q.at===s.at){q.x=r2(q.x+s.x);q.y=r2(q.y+s.y)}
  else if(q&&q.k==='new'&&s.k==='set'&&!s.at&&['adj','fillSpec','textSpec'].some(k=>q.v[k]&&(s.v[k]||s.v.opacity!=null||s.v.blend)))Object.assign(q.v,s.v);
  else if(q&&q.k==='none'&&s.k==='none'&&q.t===s.t);
  else{a.splice(rec.at,0,s);rec.at++;rec.n++}
  pill();drawSoon()}
// another layer was picked since the last step
function picked(before){const id=before&&before.act;if(!id||id===rec.active||!before.m.has(id))return;const L=before.m.get(id);let more=[];try{more=window.SupMulti.selectedItems().filter(q=>q&&before.m.has(q.id)).map(q=>q.name)}catch(e){}put(Object.assign({k:'pick',name:L.p.name,to:before.ids.length-1-before.ids.indexOf(id)},more.length>1?{all:more}:{}))}
const done=()=>{rec.last=snap();rec.active=S().activeId;rec.noted=null};
// a tool tells what it is about to do
function note(s){if(rec&&!playing)rec.noted=clone(s)}
/* an undo step was made */
function step(label){
  if(!rec||playing)return;const now=snap(),before=rec.last;before.act=rec.actNow||before.act;const c=rec.cmd;
  if(c){c.hit=true;if(rec.noted&&!c.done){c.done=true;picked(before);put(rec.noted);done()}else if(c.done)done();return}
  if(rec.late&&rec.late===rec.inputs)return done(); // a command that takes its time
  let s=rec.noted;if(!s&&rec.key)s={k:'cmd',path:rec.key};
  if(!s){const d=diff(before,now);if(d&&d.length){picked(before);d.forEach(put);return done()}}
  if(!s)s=selStep(label);
  if(!s){const l=LABEL.find(q=>q[0].test(label));if(l)s={k:'cmd',path:l.slice(1)}}
  picked(before);put(s||{k:'none',t:str(label,60)});done();
}
function selStep(label){if(!/^(Selection|Lasso|sel|Select|Marquee|Magic wand)/i.test(label)||/all$/i.test(label))return null;const p=S().selPath;if(!p||!(p.kind==='rect'||p.kind==='ellipse'||p.kind==='poly'))return null;const o={k:'sel',kind:p.kind,W:S().docW,H:S().docH};if(p.kind==='poly')o.pts=p.pts.slice(0,1500).map(q=>[r2(q.x),r2(q.y)]);else Object.assign(o,{x:p.x,y:p.y,w:p.w,h:p.h});return o}
/* a menu command runs */
function during(path,fn){
  if(rec.cmd)return fn();const c=rec.cmd={path,hit:false,done:false},before=rec.last;before.act=S().activeId;rec.noted=null;const was=modal();let r;
  try{r=fn()}finally{if(!was&&modal())watch(c,before);else{if(!c.done){picked(before);put(better(before,{k:'cmd',path}));done()}rec.cmd=null;rec.late=rec.inputs}}
  return r}
// settings are better kept as settings than as a dialog that was filled in
function better(before,s){const d=diff(before,snap());return d&&d.length===1&&d[0].k==='set'?d[0]:s}
const fields=(b)=>[...b.querySelectorAll('input,select,textarea,button')].filter(e=>!e.closest('[data-x]')),isBtn=(e)=>e.tagName==='BUTTON',val=(e)=>e.type==='checkbox'||e.type==='radio'?e.checked:e.value;
function watch(c,before){c.box=box();c.ops=[];c.before=before}
function op(o){const L=rec.cmd.ops,q=L[L.length-1];if(q&&q[0]==='f'&&o[0]==='f'&&q[1]===o[1])q[2]=o[2];else if(L.length<400)L.push(o)}
function uiEvent(e){
  if(!rec||!rec.cmd||!rec.cmd.box||playing)return;const c=rec.cmd,b=c.box,t=e.target;if(!t||!t.closest||!b.contains(t))return;
  if(e.type==='input'||e.type==='change'){if(t.type==='file'||isBtn(t)||t.closest('.pdPrev'))return;const i=fields(b).indexOf(t);if(i>=0)op(['f',i,val(t)]);return}
  const w=t.closest('button');if(!w)return;if(!w.classList.contains('primary')){if(w.id!=='mCancel'&&!w.hasAttribute('data-close-modal')){const i=fields(b).indexOf(w);if(i>=0)op(['b',i])}return}
  const all=fields(b).map((q,i)=>isBtn(q)||q.type==='file'||q.closest('.pdPrev')?null:[i,val(q)]).filter(Boolean),last=c.path[c.path.length-1];
  // the last value of every field is the one it has now: a sum typed into a number box (“100+50”) has become its result meanwhile
  const F1=fields(b);c.ops.forEach((o,k)=>{if(o[0]==='f'&&F1[o[1]]&&!c.ops.some((q,n)=>n>k&&q[0]==='f'&&q[1]===o[1]))o[2]=val(F1[o[1]])});
  c.form=c.ops.some(o=>o[0]==='b')||SIZE.test(last)&&c.ops.length?{ops:c.ops}:{all};
  const t0=performance.now(),fin=()=>{if(!rec||rec.cmd!==c)return;if(modal()&&box()===b&&b.contains(w)&&performance.now()-t0<60000)return setTimeout(fin,60);if(!c.done){picked(c.before);put(better(c.before,{k:'cmd',path:c.path,form:c.form}));done()}rec.cmd=null;rec.late=rec.inputs};setTimeout(fin,0)}
for(const t of ['input','change','click'])document.addEventListener(t,uiEvent,true);
// a dialog that was closed without OK is not a step
setInterval(()=>{if(rec&&rec.cmd&&rec.cmd.box&&!rec.cmd.form&&!modal())rec.cmd=null;if(rec)rec.actNow=S().activeId},120);
let keys=new Map();const keyId=(m,k)=>(m.c?'C':'')+(m.a?'A':'')+(m.s?'S':'')+':'+k.toUpperCase();
function keyMap(){const m=new Map();walk((it,p)=>{if(!it.key)return;const a=String(it.key).split('+').map(s=>s.trim()),k=a.pop()||'+';const id=keyId({c:a.some(s=>/ctrl/i.test(s)),a:a.some(s=>/alt/i.test(s)),s:a.some(s=>/shift/i.test(s))},k==='Bksp'?'BACKSPACE':k);if(!m.has(id))m.set(id,p)});return m}
addEventListener('pointerdown',()=>{if(rec){rec.inputs++;rec.noted=null}},true);
addEventListener('keydown',(e)=>{if(!rec)return;rec.inputs++;if(!modal())rec.noted=null;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||''))return;const k=/^Key/.test(e.code)?e.code.slice(3):/^Digit/.test(e.code)?e.code.slice(5):e.key==='Delete'?'BACKSPACE':e.key,p=keys.get(keyId({c:e.ctrlKey||e.metaKey,a:e.altKey,s:e.shiftKey},k));if(!p)return;const was=modal(),before=rec.last;before.act=S().activeId;rec.key=p;setTimeout(()=>{if(!rec)return;rec.key=null;if(!was&&modal()&&!rec.cmd){rec.cmd={path:p,hit:false,done:false};watch(rec.cmd,before)}},0)},true);

/* ================= playing ================= */
const frame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0))),nap=(ms)=>new Promise(r=>setTimeout(r,ms));
async function until(f,ms){const t=performance.now();while(!f()){if(performance.now()-t>ms||(playing&&playing.stop))return false;await nap(20)}return true}
const busy=()=>{const l=$('#loaderEl'),b=box();return !!(l&&l.classList.contains('show')||b&&b.dataset.busy)};
const act=()=>C().getActive();
function byName(name,to){let r=null;C().eachItem(null,L=>{if(L.name===name)r=L});if(!r&&to!=null){const a=[];C().eachItem(null,L=>a.push(L));r=a[a.length-1-to]||null}return r}
const target=(s)=>{const L=s.at?byName(s.at):act();if(!L)throw new Error('there is no layer '+(s.at?'“'+s.at+'”':''));return L};
const free=(L)=>{const k=window.SupTools.lockedOf(L);if(k)throw new Error('“'+k.name+'” is locked');return L};
function setField(e,v){if(!e||e.disabled||isBtn(e))return;if(e.type==='checkbox'||e.type==='radio'){if(e.checked!==!!v&&!(e.type==='radio'&&!v))e.click();return}const s=String(v);if(e.value===s)return;e.value=s;for(const t of ['input','change'])e.dispatchEvent(new Event(t,{bubbles:true}))}
function fill(f){const b=box();for(const q of f.all||[])setField(fields(b)[q[0]],q[1]);for(const o of f.ops||[]){const e=fields(b)[o[1]];if(!e)continue;if(o[0]==='b'){if(isBtn(e)&&!e.classList.contains('primary'))e.click()}else setField(e,o[2])}}
function apply(L,v){ // settings onto a layer
  for(const k of Object.keys(v)){const x=clone(v[k]);
    if(k==='textSpec'){if(!L.textSpec||!x)continue;const o=window.SupText.norm(x),n=window.SupText.norm(L.textSpec);o.x=n.x;o.y=n.y;const M=window.SupLayerXf.placeOf(L);window.SupText.place(L,o,M[0]*n.x+M[2]*n.y+M[4],M[1]*n.x+M[3]*n.y+M[5],L.rot)}
    else if(k==='fillSpec'){if(L.fillSpec){L.fillSpec=x;C().renderFill(L)}}else if(k==='adj'){if(L.adj)L.adj=x}
    else if(x===null)delete L[k];else L[k]=x}}
const NAME={opacity:'Opacity',fill:'Fill',blend:'Blend mode',name:'Name',visible:'Visibility',clip:'Clipping mask',locked:'Lock',tag:'Color label',maskOff:'Mask on/off',maskLink:'Mask link',maskDensity:'Mask density',maskFeather:'Mask feather',fx:'Layer style',adj:'Adjustment',fillSpec:'Fill settings',textSpec:'Text'};
const RUN={
  filter(s,o){const D=ownF(s.id);if(String(s.id).startsWith('plug.')&&!(D&&D.again))throw new Error('the plugin “'+(s.p.pl||s.p.n)+'” isn’t here. Plugins › Browse Plugins…');if(D){free(act());D.again(s.p);return wait(s,o)}const f=F().FILTERS[s.id];free(act());F().open(s.id,{p:s.p,now:!(s.ask&&!o.quiet)||!f.f.length});return wait(s,o)},
  adjust(s,o){const L=free(act()),K=A().KINDS[s.id];if(s.ask&&!o.quiet&&s.id!=='invert'){A().dialog(s.id,s.p);return wait(s,o)}if(F().isLive(L))F().add(L,'a.'+s.id,A().clean({k:s.id,p:s.p}).p);else if(UI().needLeaf(K.name)!==false)FX().applyAdj(A().clean({k:s.id,p:s.p}),K.name)},
  async cmd(s,o){const it=find(s.path);if(!it)throw new Error('this command doesn’t exist here');if(!UI().menuEnabled(it))throw new Error('this can’t be used here right now');
    await it.fn();await frame();
    if(s.form){if(!await until(modal,4000))return;const b=box();if(s.ask&&!o.quiet){fill(s.form);await until(()=>!modal(),36e5)}else{fill(s.form);await frame();const p=b.querySelector('.btnRow .primary')||b.querySelector('button.primary');if(!p)throw new Error('its dialog looks different now');p.click();if(!await until(()=>!modal()||box().querySelector('.primary')!==p,120000)&&modal())window.supCloseModal()}}
    else if(modal()){if(o.quiet){window.supCloseModal();throw new Error('it asked a question')}await until(()=>!modal(),36e5)}
    await until(()=>!busy(),120000)},
  set(s){const L=target(s);apply(L,s.v);C().pushHistory(Object.keys(s.v).map(k=>NAME[k]||k)[0]||'Settings')},
  new(s){const v=s.v;let L;
    if(v.textSpec){const k=Math.min(S().docW/s.W,S().docH/s.H)||1,o=window.SupText.norm(v.textSpec),x=s.x/s.W*S().docW,y=s.y/s.H*S().docH;window.SupText.finish();L=C().addLayer(v.name||'Text',C().mkCanvas(1,1));window.SupText.place(L,o,x,y,0);if(Math.abs(k-1)>0.001)window.SupText.mapLayer(L,[k,0,0,k,x-k*x,y-k*y])}
    else if(v.adj){A().add(v.adj.k);A().close();L=act();L.adj=clone(v.adj)}else{A().addFill(v.fillSpec.kind||'solid');A().close();L=act();L.fillSpec=clone(v.fillSpec);C().renderFill(L)}
    for(const k of ['name','opacity','fill','blend','fx','clip'])if(v[k]!=null)L[k]=clone(v[k]);S().paintingTarget='layer';C().pushHistory('New '+(v.textSpec?'text':v.adj?'adjustment':'fill')+' layer')},
  move(s){const L=free(target(s));C().shiftLayer(L,s.x,s.y);C().pushHistory('Move layer')},
  xf(s){const L=free(act()),q=window.SupLayerXf.session([L]);if(!q)throw new Error('the layer is empty');const X=q.bb.x+q.bb.w/2,Y=q.bb.y+q.bb.h/2,m=s.m;q.apply([m[0],m[1],m[2],m[3],X+s.x-m[0]*X-m[2]*Y,Y+s.y-m[1]*X-m[3]*Y]);q.commit('Free transform')},
  crop(s){const kx=S().docW/s.W,ky=S().docH/s.H,t=S().tool;UI().setTool('crop');window.SupCrop.set({angle:s.a||0,keep:!!s.keep});window.SupCrop.set({x:Math.round(s.x*kx),y:Math.round(s.y*ky),w:Math.max(1,Math.round(s.w*kx)),h:Math.max(1,Math.round(s.h*ky))});window.SupCrop.apply();UI().setTool(t)},
  sel(s){const kx=S().docW/s.W,ky=S().docH/s.H;if(s.kind==='poly')C().selFromPolygon(s.pts.map(p=>({x:p[0]*kx,y:p[1]*ky})));else C().selFromRect(s.x*kx,s.y*ky,s.w*kx,s.h*ky,'replace',s.kind==='ellipse');C().pushHistory('Selection')},
  order(s){const L=byName(s.at);if(!L)throw new Error('there is no layer “'+s.at+'”');const p=C().parentOf(L.id);p.arr.splice(p.idx,1);S().layers.splice(clamp(S().layers.length-s.to,0,S().layers.length),0,L);C().pushHistory('Move layer')},
  pick(s){const L=byName(s.name,s.to);if(!L)throw new Error('there is no layer “'+s.name+'”');S().activeId=L.id;S().paintingTarget='layer';const m=S().selLayers;if(m&&m.clear){m.clear();if(s.all)for(const n of s.all){const q=byName(n);if(q)m.add(q.id)}}},
  fit(s){const k=Math.min(s.w/S().docW,s.h/S().docH);if(k<1||(s.up&&k>1))C().resizeImage(Math.max(1,Math.round(S().docW*k)),Math.max(1,Math.round(S().docH*k)))},
  say(s,o){if(o.quiet)return;return new Promise(r=>{UI().openModal(`<h2 data-size="S" data-ic="message-square">${esc(playing.a.name)}</h2><p class="wnBig" style="white-space:pre-wrap">${esc(s.t)}</p><div class="btnRow"><button class="btn" id="mCancel">Stop here</button><button class="btn primary" id="mOk">Continue</button></div>`);box().querySelector('#mCancel').onclick=()=>{if(playing)playing.stop=true;window.supCloseModal()};box().querySelector('#mOk').onclick=()=>window.supCloseModal();until(()=>!modal(),36e5).then(r)})},
  none(){},
};
async function wait(s,o){if(s.ask&&!o.quiet){await until(modal,1500);await until(()=>!modal(),36e5)}}
const errOf=(e)=>String(e&&e.message||e).slice(0,140);
/* Plays an action. Returns {ok, n: steps done, failed:[[number, name, why]]}. quiet: no questions (batch), a step that can't be done is skipped. */
async function play(id,o){
  o=o||{};const a=typeof id==='object'?id:list.find(x=>x.id===id);if(!a||playing||rec)return {ok:false,n:0,failed:[]};if(modal()&&!o.quiet)return {ok:false,n:0,failed:[]};
  try{window.SupText.finish()}catch(e){}const run=playing={a,i:-1,stop:false},failed=[];let n=0;if(!o.quiet){pill();draw()}
  try{for(let i=o.from||0;i<a.steps.length&&!run.stop;i++){const s=a.steps[i];if(s.off||s.k==='none')continue;run.i=i;if(!o.quiet){pill();mark()}
      try{await RUN[s.k](s,o);n++}catch(e){failed.push([i+1,title(s),errOf(e)]);if(!o.quiet){run.stop=true;toast('Step '+(i+1)+' “'+title(s)+'”: '+errOf(e))}}
      C().render();if(window.SupPlug&&window.SupPlug.busy())await window.SupPlug.sure(()=>C().getFlatCanvas());/* the next step may need the finished picture */if(!o.quiet||i%4===3)await frame();if(o.one)break}
  }finally{playing=null;try{C().render();window.refreshLayersUI();UI().refreshInspector()}catch(e){}if(!o.quiet){pill();draw();if(!failed.length&&!o.one&&!run.stop&&n)toast('“'+a.name+'” done')}}
  return {ok:!failed.length&&!run.stop,n,failed};
}

/* ================= words ================= */
function title(s){try{switch(s.k){
  case 'filter':return ownF(s.id)?ownF(s.id).name:String(s.id).startsWith('plug.')?s.p.n:F().FILTERS[s.id].name;case 'adjust':return A().KINDS[s.id].name;case 'cmd':return s.path[s.path.length-1];
  case 'set':{const k=Object.keys(s.v);return k.length===1?NAME[k[0]]||k[0]:k.map(q=>NAME[q]||q).join(', ')}
  case 'new':return s.v.textSpec?'Text “'+str(s.v.textSpec.str,24)+'”':s.v.adj?'New '+A().KINDS[s.v.adj.k].name+' layer':'New fill layer';
  case 'move':return 'Move layer';case 'xf':return 'Transform';case 'crop':return 'Crop';case 'sel':return s.kind==='poly'?'Lasso selection':s.kind==='ellipse'?'Oval selection':'Rectangle selection';
  case 'order':return 'Move “'+s.at+'” in the stack';case 'pick':return s.all?'Select '+s.all.length+' layers':'Select layer “'+s.name+'”';case 'fit':return 'Fit into '+s.w+' × '+s.h+' px';case 'say':return 'Message';case 'none':return s.t}}catch(e){}return 'Step'}
function info(s){try{const N=(v)=>typeof v==='number'?r2(v):typeof v==='boolean'?(v?'yes':'no'):String(v);switch(s.k){
  case 'filter':if(String(s.id).startsWith('plug.'))return s.p.pl&&s.p.pl!==s.p.n?'from '+s.p.pl:'from a plugin';if(ownF(s.id))return Object.keys(s.p||{}).length+' values';return F().FILTERS[s.id].f.map(q=>{let v=s.p[q.k];if(q.opts){const o=q.opts.find(z=>String(z[0])===String(v));if(o)v=o[1]}return q.label+' '+N(v)}).join(' · ');
  case 'cmd':return s.form?'with '+(s.form.all?s.form.all.length:s.form.ops.length)+' settings':'';
  case 'set':{const v=s.v,o=[];if(v.opacity!=null)o.push(Math.round(v.opacity*100)+'%');if(v.fill!=null)o.push('fill '+Math.round(v.fill*100)+'%');if(v.blend)o.push(window.SupLayers.blendName({blend:v.blend}));if(v.name)o.push('“'+v.name+'”');if(v.visible!=null)o.push(v.visible===false?'hidden':'shown');if(s.at)o.push('on “'+s.at+'”');return o.join(' · ')}
  case 'move':return s.x+', '+s.y+' px'+(s.at?' · “'+s.at+'”':'');case 'xf':{const m=s.m,a=Math.atan2(m[1],m[0])*180/PI2;return Math.round(Math.hypot(m[0],m[1])*100)+'% × '+Math.round(Math.hypot(m[2],m[3])*100)+'%'+(Math.abs(a)>0.05?' · '+r2(a)+'°':'')}
  case 'crop':return s.w+' × '+s.h+(s.a?' · '+r2(s.a)+'°':'');case 'sel':return s.w?Math.round(s.w)+' × '+Math.round(s.h):'';case 'say':return str(s.t,60);case 'none':return 'not repeated';case 'fit':return s.up?'also enlarges':'only shrinks'}}catch(e){}return ''}
const PI2=Math.PI,ICON={filter:'sparkles',adjust:'sun-medium',cmd:'chevron-right',set:'sliders-horizontal',new:'plus',move:'move',xf:'scale-3d',crop:'crop',sel:'square-dashed',order:'layers',pick:'pointer',fit:'maximize-2',say:'info',none:'eye-off'};

/* ================= the list of actions ================= */
// every value of a file is checked; anything unknown is left out
function cleanStep(s){
  if(!s||typeof s!=='object')return null;const o={k:String(s.k)};if(s.off)o.off=true;if(s.ask)o.ask=true;const n=num,dim=()=>{o.W=n(s.W,1,20000,1000);o.H=n(s.H,1,20000,1000)};
  switch(o.k){
    case 'filter':if(/^plug\.[\w.-]{1,140}$/.test(s.id)){o.id=s.id;o.p=plugP(s.p);return o}if(ownF(s.id)&&ownF(s.id).tidy){o.id=s.id;o.p=ownF(s.id).tidy(s.p);return o}if(!own(F().FILTERS,s.id))return null;o.id=s.id;o.p=F().clean(F().FILTERS[s.id],s.p||{});return o;
    case 'adjust':if(!own(A().KINDS,s.id))return null;o.id=s.id;o.p=A().clean({k:s.id,p:s.p||null}).p;return o;
    case 'cmd':{if(!Array.isArray(s.path))return null;o.path=s.path.map(q=>norm(str(q,60)));if(!allowed(o.path))return null;if(s.form&&typeof s.form==='object'){const v=(q)=>typeof q==='boolean'?q:str(q,2000),i=(q)=>Number.isInteger(q)&&q>=0&&q<1000;o.form={};if(Array.isArray(s.form.all))o.form.all=s.form.all.slice(0,400).filter(q=>Array.isArray(q)&&i(q[0])).map(q=>[q[0],v(q[1])]);if(Array.isArray(s.form.ops))o.form.ops=s.form.ops.slice(0,400).filter(q=>Array.isArray(q)&&i(q[1])&&(q[0]==='f'||q[0]==='b')).map(q=>q[0]==='b'?['b',q[1]]:['f',q[1],v(q[2])])}return o}
    case 'set':{o.v=cleanProps(s.v);if(s.at)o.at=str(s.at,120);return Object.keys(o.v).length?o:null}
    case 'new':{o.v=cleanProps(s.v);if(!o.v.textSpec&&!o.v.adj&&!o.v.fillSpec)return null;dim();o.x=n(s.x,-1e5,1e5,0);o.y=n(s.y,-1e5,1e5,0);return o}
    case 'move':o.x=n(s.x,-1e5,1e5,0);o.y=n(s.y,-1e5,1e5,0);if(s.at)o.at=str(s.at,120);return o;
    case 'xf':if(!Array.isArray(s.m)||s.m.length!==4)return null;o.m=s.m.map((v,i)=>n(v,-100,100,i%3?0:1));if(Math.abs(o.m[0]*o.m[3]-o.m[1]*o.m[2])<1e-5)return null;o.x=n(s.x,-1e5,1e5,0);o.y=n(s.y,-1e5,1e5,0);return o;
    case 'crop':dim();o.x=n(s.x,-2e4,2e4,0);o.y=n(s.y,-2e4,2e4,0);o.w=n(s.w,1,2e4,100);o.h=n(s.h,1,2e4,100);if(s.a)o.a=n(s.a,-45,45,0);if(s.keep)o.keep=true;return o;
    case 'sel':dim();o.kind=['rect','ellipse','poly'].includes(s.kind)?s.kind:'rect';if(o.kind==='poly'){if(!Array.isArray(s.pts))return null;o.pts=s.pts.slice(0,1500).filter(Array.isArray).map(p=>[n(p[0],-1e5,1e5,0),n(p[1],-1e5,1e5,0)]);return o.pts.length>2?o:null}o.x=n(s.x,-1e5,1e5,0);o.y=n(s.y,-1e5,1e5,0);o.w=n(s.w,1,1e5,1);o.h=n(s.h,1,1e5,1);return o;
    case 'order':o.at=str(s.at,120);o.to=n(s.to,0,2000,0)|0;return o;
    case 'pick':o.name=str(s.name,120);if(s.to!=null)o.to=n(s.to,0,5000,0)|0;if(Array.isArray(s.all))o.all=s.all.slice(0,200).map(q=>str(q,120));return o;
    case 'fit':o.w=n(s.w,1,8192,1600)|0;o.h=n(s.h,1,8192,1600)|0;if(s.up)o.up=true;return o;
    case 'say':o.t=str(s.t,1000);return o;case 'none':o.t=str(s.t,60);return o}
  return null}
/* a filter of a plugin: kept even when the plugin isn't here (yet) */
function plugP(p){const v={};p=p&&typeof p==='object'?p:{};if(p.v&&typeof p.v==='object')for(const k of Object.keys(p.v).slice(0,80)){const x=p.v[k];if(/^[A-Za-z_$][\w$]{0,39}$/.test(k)&&!/^(__proto__|constructor|prototype)$/.test(k)&&(typeof x==='boolean'||typeof x==='number'&&isFinite(x)||typeof x==='string'))v[k]=typeof x==='string'?x.slice(0,20000):x}return {v,seed:num(p.seed,0,1e9,1),n:str(p.n,60)||'Plugin filter',pl:str(p.pl,60)}}
const BLENDS=/^[a-z-]{1,24}$/;
function cleanProps(v){const o={};if(!v||typeof v!=='object')return o;
  for(const k of PK){if(!own(v,k))continue;const x=v[k];
    if(k==='opacity'||k==='fill')o[k]=num(x,0,1,1);else if(k==='name')o[k]=str(x,120)||'Layer';else if(k==='blend')o[k]=x&&BLENDS.test(String(x))?String(x):null;else if(k==='visible')o[k]=x!==false;else if(k==='clip'||k==='locked')o[k]=!!x;
    else if(k==='maskOff'||k==='maskLink')o[k]=x==null?null:!!x;else if(k==='tag')o[k]=x&&/^[a-z]{1,12}$/.test(String(x))?String(x):null;else if(k==='maskDensity')o[k]=num(x,0,100,100);else if(k==='maskFeather')o[k]=num(x,0,1000,0);
    else if(k==='fx')o[k]=window.SupStyle.normFx(x&&typeof x==='object'?x:null);
    else if(k==='adj'){if(x&&own(A().KINDS,x.k))o[k]=A().clean({k:x.k,p:x.p})}else if(k==='fillSpec'){const q=A().cleanFill(x);if(q)o[k]=q}else if(k==='textSpec'){const q=C().cleanText(x);if(q)o[k]=q}}
  return o}
function cleanAction(a){if(!a||typeof a!=='object'||!Array.isArray(a.steps))return null;return {id:uid(),name:str(a.name,80)||'Action',steps:a.steps.slice(0,500).map(q=>{try{return cleanStep(q)}catch(e){return null}}).filter(Boolean)}}
const T0=(str,x)=>Object.assign({str,font:'Inter, Arial, Helvetica, sans-serif',size:34,color:'#ffffff',bold:true,align:'right'},x);
const STARTERS=[
  {name:'Vintage photo',steps:[{k:'adjust',id:'curves',p:{rgb:[[0,26],[70,78],[190,204],[255,238]]}},{k:'adjust',id:'photo',p:{color:'#ec8a00',den:30,lum:true}},{k:'adjust',id:'vibrance',p:{v:-15,s:-14}},{k:'filter',id:'vignette',p:{s:50}},{k:'filter',id:'grain',p:{a:12,s:1}}]},
  {name:'Soft glow',steps:[{k:'cmd',path:['Layer','Duplicate Layer']},{k:'filter',id:'gaussianBlur',p:{r:16}},{k:'set',v:{name:'Glow',blend:'screen',opacity:0.45}}]},
  {name:'Clean up scanned line art',steps:[{k:'adjust',id:'bw',p:{}},{k:'filter',id:'median',p:{r:1}},{k:'adjust',id:'levels',p:{rgb:[70,0.9,205,0,255]}}]},
  {name:'Comic print',steps:[{k:'filter',id:'surfaceBlur',p:{r:6,t:28}},{k:'adjust',id:'vibrance',p:{v:45,s:12}},{k:'adjust',id:'posterize',p:{n:7}},{k:'filter',id:'halftone',p:{s:5}}]},
  {name:'Sticker outline',steps:[{k:'set',v:{fx:{stroke:{on:true,size:14,position:'outside',color:'#ffffff',opacity:100},shadow:{on:true,opacity:45,angle:120,distance:6,size:14,color:'#000000'}}}}]},
  {name:'Watermark',steps:[{k:'new',W:1600,H:1000,x:1560,y:965,v:{name:'Watermark',opacity:0.55,textSpec:T0('© Your name')}}]},
  {name:'Web size: 1600 px, sharpened',steps:[{k:'cmd',path:['Layer','Flatten Image']},{k:'fit',w:1600,h:1600},{k:'filter',id:'unsharp',p:{a:70,r:0.8,t:2}}]},
];
let list=[],cur={a:null,s:-1};const open1=new Set(),LSK='sup.actions.v1';
const freeName=(n)=>{let i=1,s=n;while(list.some(a=>a.name===s))s=n+' '+(++i);return s};
function load(){let d=null;try{d=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}const src=d&&Array.isArray(d.actions)?d.actions:STARTERS;list=src.slice(0,300).map(cleanAction).filter(Boolean);cur={a:list[0]?list[0].id:null,s:-1}}
function save(){try{localStorage.setItem(LSK,JSON.stringify({v:1,actions:list.map(a=>({name:a.name,steps:a.steps}))}))}catch(e){toast('There is no room left in this browser to keep your actions — save them to a file')}}
function exportFile(one){const a=one?list.filter(x=>x.id===one):list;if(!a.length)return;const b=new Blob([JSON.stringify({app:'supreme-actions',v:1,actions:a.map(x=>({name:x.name,steps:x.steps}))},null,1)],{type:'application/json'}),l=document.createElement('a');l.href=URL.createObjectURL(b);l.download=(one?a[0].name.replace(/[^\p{L}\p{N} ._-]+/gu,'').trim()||'action':'supreme-actions')+'.actions.json';l.click();setTimeout(()=>URL.revokeObjectURL(l.href),8000)}
async function importFile(f){try{if(f.size>8e6)throw 0;const d=JSON.parse(await f.text(),(k,v)=>k==='__proto__'||k==='constructor'||k==='prototype'?undefined:v);if(!d||!Array.isArray(d.actions))throw 0;const all=d.actions.slice(0,200).map(cleanAction).filter(Boolean),lost=d.actions.reduce((n,a)=>n+(a&&Array.isArray(a.steps)?a.steps.length:0),0)-all.reduce((n,a)=>n+a.steps.length,0);if(!all.length)throw 0;for(const a of all){a.name=freeName(a.name);list.push(a)}cur={a:all[0].id,s:-1};open1.add(all[0].id);save();draw();toast(all.length+' action'+(all.length===1?'':'s')+' added'+(lost?' — '+lost+' unknown step'+(lost===1?'':'s')+' left out':''))}catch(e){toast('“'+f.name+'” isn’t an actions file')}}
function pickFile(){const i=document.createElement('input');i.type='file';i.accept='.json,application/json';i.onchange=()=>{if(i.files[0])importFile(i.files[0])};i.click()}

/* ================= the panel ================= */
const PANE='actionsPaneEl',pane=()=>document.getElementById(PANE),A1=()=>list.find(a=>a.id===cur.a);
let dq=0;function drawSoon(){if(!dq)dq=requestAnimationFrame(()=>{dq=0;draw()})}
function draw(){
  const p=pane();if(!p)return;const keep=p.querySelector('.acL'),y=keep?keep.scrollTop:0,a=A1();
  const rows=list.map(x=>{const on=open1.has(x.id),R=rec&&rec.act===x,Q=playing&&playing.a===x;
    return `<div class="acA${cur.a===x.id&&cur.s<0?' on':''}${R?' rec':''}" data-a="${x.id}"><button class="acT" data-do="fold" title="${on?'Fold':'Show'} the steps" aria-label="${on?'Fold':'Show'} the steps">${ico(on?'chevron-down':'chevron-right')}</button><span class="acN">${esc(x.name)}</span><em>${x.steps.length||''}</em><button class="acP" data-do="play" title="Play" aria-label="Play ${esc(x.name)}">${ico('play')}</button></div>`+
      (on?x.steps.map((s,i)=>`<div class="acS${cur.a===x.id&&cur.s===i?' on':''}${s.off?' off':''}${s.k==='none'?' none':''}${Q&&playing.i===i?' now':''}" data-a="${x.id}" data-s="${i}">${s.k==='none'?'<i class="acX"></i>':`<input type="checkbox" data-do="on" ${s.off?'':'checked'} title="Play this step" aria-label="Play this step">`}${ico(ICON[s.k]||'chevron-right')}<span class="acN"><b>${esc(title(s))}</b><small>${esc(info(s))}</small></span>${canAsk(s)?`<button class="acQ${s.ask?' on':''}" data-do="ask" title="${s.ask?'Opens its dialog while playing':'Open its dialog while playing'}" aria-label="Open its dialog while playing">${ico('sliders-horizontal')}</button>`:''}</div>`).join('')+(x.steps.length?'':`<div class="acE">${R?'Do something: every step you make appears here.':'No steps yet. Press Record.'}</div>`):'')}).join('');
  p.innerHTML=`<div class="acH"><b>Actions</b><button class="iconBtn" data-do="menu" title="More" aria-label="More">${ico('ellipsis')}</button></div><div class="acL" tabindex="0" role="listbox" aria-label="Actions">${rows||'<div class="acE">No actions yet. Press Record, do something, press Stop.</div>'}</div>
   <div class="acB"><button data-do="stop" title="Stop" aria-label="Stop" ${rec||playing?'':'disabled'}>${ico('square')}</button><button data-do="rec" class="${rec?'on':''}" title="${rec?'Recording…':a?'Record into “'+esc(a.name)+'”':'Record'}" aria-label="Record" ${rec||playing?'disabled':''}><i class="acDot"></i></button><button data-do="playSel" title="Play${cur.s>=0?' from the marked step':''}" aria-label="Play" ${!a||!a.steps.length||rec||playing?'disabled':''}>${ico('play')}</button><button data-do="new" title="New action" aria-label="New action" ${rec||playing?'disabled':''}>${ico('plus')}</button><button data-do="del" title="Delete" aria-label="Delete" ${!a||rec||playing?'disabled':''}>${ico('trash-2')}</button></div>`;
  p.querySelector('.acL').scrollTop=y;if(rec){const e=p.querySelectorAll(`.acS[data-a="${rec.act.id}"]`)[rec.at-1];if(e)e.scrollIntoView({block:'nearest'})}
}
function mark(){const p=pane();if(!p||!playing)return;p.querySelectorAll('.acS.now').forEach(e=>e.classList.remove('now'));const e=p.querySelector(`.acS[data-a="${playing.a.id}"][data-s="${playing.i}"]`);if(e){e.classList.add('now');e.scrollIntoView({block:'nearest'})}}
// filters with a window of their own (Develop)
function ownF(id){const D=window.SupMods&&typeof id==='string'&&Object.prototype.hasOwnProperty.call(window.SupMods.MODS,'d.'+id)?window.SupMods.MODS['d.'+id]:null;return D&&D.again?D:null}
const canAsk=(s)=>s.k==='filter'?!ownF(s.id)&&F().FILTERS[s.id].f.length>0:s.k==='adjust'?s.id!=='invert':s.k==='cmd'&&!!s.form;
// a small sign over the picture, so nobody forgets that a recording runs
function pill(){let e=$('#acPill');if(!rec&&!(playing&&playing.i>=0&&playing.a.steps.length>1)){if(e)e.remove();return}if(!e){e=document.createElement('div');e.id='acPill';e.setAttribute('role','status');($('#mainEl')||document.body).appendChild(e);e.onclick=(ev)=>{if(ev.target.closest('button')){if(rec)stop();else if(playing)playing.stop=true}};e.addEventListener('pointerdown',ev=>ev.stopPropagation())}
  e.innerHTML=rec?`<i class="acDot"></i><span>Recording “${esc(rec.act.name)}”: ${rec.n} step${rec.n===1?'':'s'}</span><button>Stop</button>`:`<span>“${esc(playing.a.name)}”: ${playing.i+1} of ${playing.a.steps.length}</span><button>Stop</button>`}
function ask(t,v,ok){UI().openModal(`<h2 data-size="S">${esc(t)}</h2><label class="wnF"><span>Name</span><input type="text" id="acNm" maxlength="80" value="${esc(v)}"></label><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">OK</button></div>`);const b=box(),i=b.querySelector('#acNm');i.focus();i.select();const go=()=>{const s=i.value.trim();if(!s)return;window.supCloseModal();ok(s)};b.querySelector('#mCancel').onclick=()=>window.supCloseModal();b.querySelector('#mOk').onclick=go;i.onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();go()}}}
const renameA=(a)=>ask('Rename action',a.name,(s)=>{a.name=str(s,80);save();draw()});
function newAction(andRecord){ask('New action',freeName('Action'),(s)=>{const a={id:uid(),name:freeName(str(s,80)),steps:[]};list.push(a);cur={a:a.id,s:-1};save();if(andRecord)start(a.id);else draw()})}
function delSel(){const a=A1();if(!a)return;if(cur.s>=0){a.steps.splice(cur.s,1);cur.s=Math.min(cur.s,a.steps.length-1);save();draw();return}
  const go=()=>{const i=list.indexOf(a);list.splice(i,1);cur={a:(list[i]||list[i-1]||{}).id||null,s:-1};save();draw()};if(a.steps.length<1)return go();UI().openModal(`<h2 data-size="S" data-kind="Bad">Delete “${esc(a.name)}”?</h2><p class="wnBig">Its ${a.steps.length} step${a.steps.length===1?'':'s'} will be gone.</p><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Delete</button></div>`);const b=box();b.querySelector('#mCancel').onclick=()=>window.supCloseModal();b.querySelector('#mOk').onclick=()=>{window.supCloseModal();go()}}
function moveStep(d){const a=A1(),i=cur.s,j=i+d;if(!a||i<0||j<0||j>=a.steps.length)return;[a.steps[i],a.steps[j]]=[a.steps[j],a.steps[i]];cur.s=j;save();draw()}
function insert(s){let a=A1();if(!a){a={id:uid(),name:freeName('Action'),steps:[]};list.push(a);cur={a:a.id,s:-1}}const i=cur.s>=0?cur.s+1:a.steps.length;a.steps.splice(i,0,s);cur.s=i;open1.add(a.id);save();draw()}
function insertFit(){UI().openModal(`<h2 data-size="S">Fit picture</h2><p>Resizes the picture so it fits into this size, without changing its proportions.</p><div class="wnWH two"><label class="wnF"><span>Width</span><span class="wnU"><input type="number" id="acW" value="1600" min="1" max="8192"><i>px</i></span></label><label class="wnF"><span>Height</span><span class="wnU"><input type="number" id="acHh" value="1600" min="1" max="8192"><i>px</i></span></label></div><div class="wnL">${window.SupWin.sw('acUp',false,'expand','Enlarge smaller pictures too')}</div><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Add step</button></div>`);const b=box();b.querySelector('#mCancel').onclick=()=>window.supCloseModal();b.querySelector('#mOk').onclick=()=>{const s=cleanStep({k:'fit',w:b.querySelector('#acW').value,h:b.querySelector('#acHh').value,up:b.querySelector('#acUp').checked});window.supCloseModal();insert(s)}}
function insertSay(){UI().openModal(`<h2 data-size="S">Message</h2><p>Playing waits here and shows this text.</p><textarea id="acTx" rows="4" style="width:100%" maxlength="1000" aria-label="Text"></textarea><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Add step</button></div>`);const b=box(),t=b.querySelector('#acTx');t.focus();b.querySelector('#mCancel').onclick=()=>window.supCloseModal();b.querySelector('#mOk').onclick=()=>{const v=t.value.trim();if(!v)return;window.supCloseModal();insert({k:'say',t:str(v,1000)})}}
function menuAt(x,y){const a=A1(),s=a&&cur.s>=0?a.steps[cur.s]:null,no=!!(rec||playing);
  const it=s?[{label:'Play This Step Only',icon:'play',disabled:no||s.k==='none',fn:()=>play(a.id,{from:cur.s,one:true})},{label:'Play from Here',icon:'play',disabled:no,fn:()=>play(a.id,{from:cur.s})},{sep:1},{label:'Record More Steps after This One',icon:'plus',disabled:no,fn:()=>{const i=cur.s+1;start(a.id);if(rec)rec.at=i}},{label:'Move Up',icon:'arrow-up',disabled:no||cur.s<1,fn:()=>moveStep(-1)},{label:'Move Down',icon:'arrow-down',disabled:no||cur.s>=a.steps.length-1,fn:()=>moveStep(1)},{label:'Duplicate',icon:'copy',disabled:no,fn:()=>insert(clone(s))},{label:'Delete Step',icon:'trash-2',disabled:no,fn:delSel},{sep:1}]
    :a?[{label:'Play',icon:'play',disabled:no||!a.steps.length,fn:()=>play(a.id)},{label:'Record More Steps',icon:'plus',disabled:no,fn:()=>start(a.id)},{label:'Use on Many Pictures…',icon:'image-plus',disabled:no||!a.steps.length,fn:()=>window.SupPhoto2.batch(a.id)},{sep:1},{label:'Rename…',icon:'pencil',disabled:no,fn:()=>renameA(a)},{label:'Duplicate',icon:'copy',disabled:no,fn:()=>{const n={id:uid(),name:freeName(a.name+' copy'),steps:clone(a.steps)};list.splice(list.indexOf(a)+1,0,n);cur={a:n.id,s:-1};save();draw()}},{label:'Delete',icon:'trash-2',disabled:no,fn:delSel},{sep:1}]:[];
  it.push({label:'Insert “Fit Picture”…',icon:'maximize-2',disabled:no,fn:insertFit},{label:'Insert a Message…',icon:'info',disabled:no,fn:insertSay},{sep:1},{label:'New Action…',icon:'plus',disabled:no,fn:()=>newAction(false)},{label:'Open Actions File…',icon:'folder-open',disabled:no,fn:pickFile},{label:a?'Save “'+str(a.name,24)+'” to a File…':'Save to a File…',icon:'download',disabled:!a,fn:()=>exportFile(a.id)},{label:'Save All to a File…',icon:'download',disabled:!list.length,fn:()=>exportFile()},{label:'Bring Back the Examples',icon:'rotate-ccw',disabled:no,fn:()=>{for(const q of STARTERS)if(!list.some(z=>z.name===q.name)){const c=cleanAction(q);if(c)list.push(c)}save();draw()}});
  P().popup(it,x,y,{title:s?title(s):a?a.name:'Actions'})}
function wire(){const p=pane();if(!p||p._ac)return;p._ac=1;
  p.addEventListener('click',(e)=>{const b=e.target.closest('[data-do]'),r=e.target.closest('[data-a]'),d=b&&b.dataset.do;if(r&&!rec){cur={a:r.dataset.a,s:r.dataset.s==null?-1:+r.dataset.s}}const a=A1();
    if(d==='fold'){const id=r.dataset.a;if(open1.has(id))open1.delete(id);else open1.add(id)}else if(d==='play')return void play(r.dataset.a);else if(d==='on'){a.steps[cur.s].off=!e.target.checked||undefined;if(!a.steps[cur.s].off)delete a.steps[cur.s].off;save()}else if(d==='ask'){const s=a.steps[cur.s];if(s.ask)delete s.ask;else s.ask=true;save()}
    else if(d==='stop'){if(rec)return stop();if(playing)playing.stop=true}else if(d==='rec'){if(!a)return newAction(true);return start(a.id)}else if(d==='playSel')return void play(cur.a,{from:Math.max(0,cur.s)});else if(d==='new')return newAction(true);else if(d==='del')return delSel();else if(d==='menu'){const q=b.getBoundingClientRect();return menuAt(q.left,q.bottom)}
    if(r||d)draw()});
  p.addEventListener('dblclick',(e)=>{const r=e.target.closest('.acA');if(r&&!e.target.closest('button')&&!rec&&!playing){const a=list.find(x=>x.id===r.dataset.a);if(a)renameA(a)}});
  p.addEventListener('contextmenu',(e)=>{const r=e.target.closest('[data-a]');if(!e.target.closest('.acL'))return;e.preventDefault();if(r){cur={a:r.dataset.a,s:r.dataset.s==null?-1:+r.dataset.s};draw()}menuAt(e.clientX,e.clientY)});
  p.addEventListener('keydown',(e)=>{if(!e.target.closest('.acL')||rec||playing)return;const k=e.key;if(k==='Delete'||k==='Backspace'){e.preventDefault();e.stopPropagation();delSel()}else if(e.altKey&&(k==='ArrowUp'||k==='ArrowDown')){e.preventDefault();e.stopPropagation();moveStep(k==='ArrowUp'?-1:1)}else if(k==='Enter'){e.preventDefault();e.stopPropagation();play(cur.a,{from:Math.max(0,cur.s)})}})}
function show(){try{document.body.classList.remove('sideHidden','panelsHidden')}catch(e){}const b=document.querySelector(`#sideTabsEl [data-pane="${PANE}"]`);if(b){b.style.display='';b.click()}}
const css=document.createElement('style');
css.textContent=`#actionsPaneEl.active,#actionsPaneEl.floating{display:flex;flex-direction:column;min-height:0;padding:0!important}.acH{display:flex;align-items:center;padding:8px 8px 6px 12px;border-bottom:1px solid var(--line)}.acH b{flex:1}.acH .iconBtn{width:28px;height:26px;padding:0;display:grid;place-items:center}
.acL{flex:1;overflow:auto;min-height:120px;outline:0;padding:4px 0}.acA,.acS{display:flex;align-items:center;gap:6px;cursor:default;-webkit-user-select:none;user-select:none;-webkit-user-select:none}.acA{height:32px;padding:0 6px 0 4px}.acA:hover,.acS:hover{background:color-mix(in srgb,var(--txt) 6%,transparent)}.acA.on,.acS.on{background:var(--sel,#2b3f73)}.acN{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.acA em{font-style:normal;color:var(--dim);font-size:11px}
.acL button{background:none;border:0;color:var(--dim);width:24px;height:24px;padding:0;display:grid;place-items:center;border-radius:min(var(--rad,0px),4px);cursor:pointer;flex:none}.acL button:hover{color:var(--txt);background:#ffffff14}.acL svg{width:14px;height:14px;flex:none}.acP{opacity:0}.acA:hover .acP,.acA.on .acP{opacity:1}
.acS{min-height:36px;padding:3px 6px 3px 26px}.acS>svg{color:var(--dim)}.acS b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis}.acS small{display:block;color:var(--dim);font-size:10.5px;overflow:hidden;text-overflow:ellipsis}.acS.off .acN,.acS.none .acN{opacity:.45}.acX{width:13px}.acS.now{box-shadow:inset 3px 0 0 var(--acc,#3d7bff)}.acQ{opacity:.35}.acQ.on{opacity:1;color:var(--acc,#3d7bff)!important}.acS:hover .acQ{opacity:1}.acS input{margin:0;accent-color:var(--acc,#3d7bff)}
.acE{padding:8px 14px 8px 30px;color:var(--dim);font-size:12px}.acB{display:flex;justify-content:center;gap:4px;padding:6px;border-top:1px solid var(--line)}.acB button{width:34px;height:30px;display:grid;place-items:center;background:none;border:1px solid transparent;border-radius:min(var(--rad,0px),4px);color:var(--txt);cursor:pointer}.acB button:hover:not(:disabled){background:color-mix(in srgb,var(--txt) 10%,transparent)}.acB button:disabled{opacity:.35;cursor:default}.acB svg{width:16px;height:16px}
.acDot{width:12px;height:12px;border-radius:50%;background:#e5484d;display:inline-block;flex:none}.acB .on .acDot,.acA.rec::after,#acPill .acDot{animation:acBl 1.4s infinite}.acA.rec::after{content:'';width:8px;height:8px;border-radius:50%;background:#e5484d}@keyframes acBl{50%{opacity:.35}}@media(prefers-reduced-motion:reduce){.acB .on .acDot,.acA.rec::after,#acPill .acDot{animation:none}}
#acPill{position:absolute;top:10px;left:50%;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:9px;padding:5px 6px 5px 12px;background:var(--panel,#1e1f24);border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),6px);box-shadow:0 6px 20px #0008;font-size:12.5px;color:var(--txt);white-space:nowrap}#acPill button{background:var(--panel2,#2a2b31);color:var(--txt);border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),4px);padding:4px 10px;cursor:pointer;font:inherit}`;
document.head.appendChild(css);
function boot(){
  if(!UI()||!UI().MENUS||!F()||!A()||!P()||!P().addPane||!$('#sideTabsEl [data-pane=filesPaneEl]')||!window.SupText){setTimeout(boot,80);return}
  load();P().addPane(PANE,'Actions','circle-play',()=>{wire();draw()});wire();draw();
  const M=UI().MENUS,f=M.find(m=>m.label==='File');if(f&&!f.items.some(i=>i.label==='Actions…')){const at=f.items.findIndex(i=>i.label==='Scripts…');f.items.splice(at<0?f.items.length:at,0,{label:'Actions…',fn:show})}try{UI().buildMenus()}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupActions={note,step,play,start,stop,show,draw,importFile,exportFile,cleanAction,cleanStep,add(a){const c=cleanAction(a);if(c){list.push(c);save();draw()}return c},get list(){return list},get recording(){return rec?rec.act:null},get playing(){return !!playing},title,info};
})();
