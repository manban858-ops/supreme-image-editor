/* Supreme key sets: the editor's own keys, or the ones that Photoshop uses. Keys that somebody has set in the Keyboard shortcuts window win over both.
   In both sets Alt+[ and Alt+] go to the layer below or above, Alt+, and Alt+. to the lowest and the highest one.
   Exposes window.SupKeyset = {on, set('ps'|'own'), toggle, keyFor(id), taken(key), tool(id), rows(), …}. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI,LSK='sup.keyset',clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),toast=(t,m)=>C().toast(t,m);
let on=false;try{on=localStorage.getItem(LSK)==='ps'}catch(e){}
/* keys → the place in the menus. The first key of a command is the one that is shown */
const PS={'Ctrl+E':'Layer › Merge Down','Ctrl+Shift+E':'Layer › Merge Visible','Ctrl+Alt+Shift+E':'Layer › Stamp Visible','Ctrl+M':'Adjust › Curves…','Ctrl+Shift+U':'Adjust › Grayscale','Ctrl+Alt+Shift+B':'Adjust › Black & White…','Ctrl+Shift+L':'Adjust › Auto Tone','Ctrl+Alt+Shift+L':'Adjust › Auto contrast','Ctrl+Shift+B':'Adjust › Auto Color','Ctrl+Shift+A':'Filter › Develop…',
  'Ctrl+Alt+Shift+C':'Edit › Content-Aware Scale…','Ctrl+Alt+Shift+W':'File › Export…','Ctrl+Alt+Shift+S':'File › Export…','Ctrl+K':'Edit › Preferences…','Ctrl+F':'View › Command palette…','Q':'Select › Edit in Quick Mask','Shift+Backspace':'Edit › Fill…','Shift+F6':'Select › Modify › Feather…','Shift+F7':'Select › Inverse','Ctrl+Alt+A':'Select › All Layers','Ctrl+Alt+Shift+N':'Layer › New › Layer','Ctrl+Alt+I':'Image › Resize image…','Ctrl+Alt+C':'Image › Canvas size…','Ctrl+Alt+Shift+K':'Edit › Keyboard shortcuts…','Alt+F9':'File › Actions…'};
// keys that work anyway, but are shown differently because their short form means something else now
const SHOW={'Edit › Fill with foreground':'Alt+Bksp','View › Fit on screen':'Ctrl+0','View › Actual pixels (100%)':'Ctrl+1','View › Zoom in (+)':'Ctrl++','View › Zoom out (−)':'Ctrl+-','Select › Edit in Quick Mask':'Q'};
const TOOL={bone:'',puppet:'',rotate:'',blur:'',smudge:'',sharpen:'',histbrush:'Y',rotview:'R'};
const BLEND={N:'normal',I:'dissolve',K:'darken',M:'multiply',B:'color-burn',A:'linear-burn',G:'lighten',S:'screen',D:'color-dodge',W:'lighter',O:'overlay',F:'soft-light',H:'hard-light',V:'vivid-light',J:'linear-light',Z:'pin-light',L:'hard-mix',E:'difference',X:'exclusion',U:'hue',T:'saturation',C:'color',Y:'luminosity',P:'pass-through'};
const back={};for(const k in PS)if(!back[PS[k]])back[PS[k]]=k;
// one spelling for all: Ctrl, Alt, Shift, key
function norm(k){if(!k)return '';const p=String(k).split('+').map(x=>x.trim()),last=p.pop()||'+',m=new Set(p.filter(Boolean).map(x=>x.toLowerCase()));let l=last==='Bksp'?'Backspace':last.length===1?last.toUpperCase():last;return (m.has('ctrl')||m.has('⌘')?'Ctrl+':'')+(m.has('alt')?'Alt+':'')+(m.has('shift')?'Shift+':'')+l}
const taken=(k)=>{const n=norm(k);return !!PS[n]||/^(Shift\+)?\d$/.test(n)||/^Alt\+Shift\+[A-Z]$/.test(n)&&!!BLEND[n.slice(-1)]};
// what the menus show for a command ("m:Layer › Merge Down"), or null when the set has nothing to say about it
function keyFor(id,def){if(!on)return null;const p=String(id).replace(/^m:/,'');if(SHOW[p])return SHOW[p];const d=def&&!taken(def)?def:'';return d||back[p]||(def?'':null)}

/* ================= what the keys do ================= */
const combo=(e)=>{let k=e.key;if(!k||/^(Control|Shift|Alt|Meta|AltGraph|Dead)$/.test(k)&&!/^(Key|Digit|Bracket|Comma|Period|Slash|Minus|Equal)/.test(e.code||''))return '';if(/^Key[A-Z]$/.test(e.code||''))k=e.code.slice(3);else if(/^Digit\d$/.test(e.code||''))k=e.code.slice(5);else{const m={BracketLeft:'[',BracketRight:']',Comma:',',Period:'.',Slash:'/',Minus:'-',Equal:'='}[e.code];if(m&&(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey))k=m;else if(k.length===1)k=k.toUpperCase()}return (e.ctrlKey||e.metaKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+k};
const busy=()=>{const m=document.getElementById('modalBackEl');return !!(m&&m.classList.contains('show')||window.Sup3D&&window.Sup3D.isOpen&&window.Sup3D.isOpen()||document.querySelector('#loaderEl.show')||S().transform||window.SupLassoEdit&&window.SupLassoEdit.isActive()||window.SupTools._drawing&&window.SupTools._drawing()||window.SupText&&window.SupText.active())};
function item(path){const p=path.split(' › '),M=UI().MENUS.find(m=>m.label===p[0]);let l=M&&M.items,it=null;for(const n of p.slice(1)){it=(typeof l==='function'?l():l||[]).find(i=>i&&i.label===n);if(!it)return null;l=it.sub}return it}
function menu(path){const it=item(path);if(!it||window.SupNoAI&&window.SupNoAI.hide(it))return false;UI().runItem(it,path.split(' › ')[0]);return true}
/* 1 to 9 and 0: 10 to 90 and 100 %. Two digits quickly one after the other: exactly that much */
let dig=null,late=0;
const flush=()=>{if(late){clearTimeout(late);const f=late_;late=0;late_=null;f()}};let late_=null;
function percent(n,shift){const now=performance.now(),two=dig&&dig.s===shift&&dig.k===S().tool+'|'+S().activeId&&now-dig.t<700;const v=two?dig.n*10+n:n?n*10:100;dig=two?null:{n,s:shift,t:now,k:S().tool+'|'+S().activeId};
  const f=UI().brushOf(S().tool),b=f&&f();if(b){const k=shift?(b.flow!=null?'flow':null):['opacity','strength','exposure','flow'].find(x=>b[x]!=null);if(!k)return;b[k]=Math.max(1,v);UI().buildOptions();UI().refreshInspector();return}
  const k=shift?'fill':'opacity',T=UI().xfTargets().filter(L=>!L.locked&&!(shift&&(C().isGroup(L)||L.adj)));if(!T.length){toast('That layer is locked');return}for(const L of T)L[k]=v/100;C().render();window.refreshLayersUI();UI().refreshInspector();clearTimeout(late);late_=()=>C().pushHistory(shift?'Layer fill':'Layer opacity');late=setTimeout(()=>flush(),650)}
function blend(v){const L=window.SupLayers;if(v==='pass-through'){const A=C().getActive();if(A&&C().isGroup(A))UI().setBlend(v);return}if(!L.BLN.some(b=>b&&b[0]===v))return;const n=L.BLN.find(b=>b&&b[0]===v)[1];
  // with the brush in hand it is the brush that changes, as in Photoshop
  if(S().tool==='brush'){if(window.SupBlendX.has(v)){toast('The brush can’t use '+n+'. Take another tool to change the layer',2600);return}S().brush.blend=v==='normal'?'source-over':v;UI().buildOptions();UI().refreshInspector();toast('Brush: '+n,1400);return}
  UI().setBlend(v);toast(n,1200)}
function step(d){const l=window.SupLayers.BLN.filter(Boolean).map(b=>b[0]),A=C().getActive();if(!A)return;const b=!A.blend||A.blend==='source-over'?'normal':A.blend,i=l.indexOf(b);blend(l[((i<0?0:i)+d+l.length)%l.length])}
// layers from the lowest to the highest, those in closed folders left out
const rows=()=>{const r=[],w=(a)=>{for(const L of a){if(C().isGroup(L)&&!L.collapsed)w(L.children||[]);r.push(L)}};w(S().layers);return r};
function pick(how){const l=rows(),i=l.findIndex(L=>L.id===S().activeId);if(!l.length)return;const n=how==='low'?0:how==='high'?l.length-1:clamp((i<0?0:i)+(how==='up'?1:-1),0,l.length-1);if(l[n].id===S().activeId)return;S().activeId=l[n].id;S().paintingTarget='layer';try{window.SupMulti.clearSel&&window.SupMulti.clearSel()}catch(e){}window.refreshLayersUI();UI().refreshInspector();C().render()}
const own={'Alt+[':()=>pick('down'),'Alt+]':()=>pick('up'),'Alt+,':()=>pick('low'),'Alt+.':()=>pick('high')};
const more={'Ctrl+,':()=>{const L=C().getActive();if(!L)return;for(const q of UI().xfTargets())q.visible=q.visible===false;C().pushHistory(L.visible===false?'Hide layer':'Show layer');window.refreshLayersUI();C().render()},'Ctrl+/':()=>{const T=UI().xfTargets();if(!T.length)return;const v=!T.every(L=>L.locked);for(const L of T)L.locked=v;C().pushHistory(v?'Lock layer':'Unlock layer');window.refreshLayersUI();UI().refreshInspector()},
  'A':()=>{if(!window.SupVector)return;window.SupVector.state().mode='edit';UI().setTool('pen')},'Shift+=':()=>step(1),'Shift+-':()=>step(-1)};
function down(e){if(e.defaultPrevented||e.isComposing||e.repeat&&/^(Shift\+)?\d$/.test(combo(e)))return;const t=e.target,tg=((t&&t.tagName)||'').toLowerCase();if(tg==='textarea'||tg==='select'||t&&t.isContentEditable||tg==='input'&&!/^(range|checkbox|radio|color|button)$/.test(t.type))return;const k=combo(e);if(!k)return;
  const n=e.key==='+'&&/^Numpad/.test(e.code||'')?'':k,W=window.SupWork;if(!n||W&&(W.waiting&&W.waiting()||W.bound&&W.bound(k)))return;const f=own[k]||on&&(more[k]||PS[k]||/^(Shift\+)?\d$/.test(k)||/^Alt\+Shift\+[A-Z]$/.test(k)&&BLEND[k.slice(-1)]);if(!f||busy()||t&&t.closest&&t.closest('#tkEl,#animEl,#helpWin,.sidePane input'))return;
  const aside=()=>{const X=window.SupXForm;if(X&&X.isActive())UI().boxAside(true)};const stop=()=>{e.preventDefault();e.stopImmediatePropagation()};
  if(!/^(Shift\+)?\d$/.test(k)){dig=null;flush()}
  if(own[k]){stop();aside();own[k]();return}if(more[k]){stop();aside();more[k]();return}if(/^(Shift\+)?\d$/.test(k)){stop();percent(+k.slice(-1),k[0]==='S');return}if(PS[k]){if(!item(PS[k]))return;stop();aside();menu(PS[k]);return}stop();blend(BLEND[k.slice(-1)])}
window.SupKeys.first.push(down);
// a step that waits for a second digit is made before anything else happens
addEventListener('pointerdown',()=>{dig=null;flush()},true);addEventListener('keydown',(e)=>{if(late&&(e.ctrlKey||e.metaKey))flush()},true);

function set(v,quiet){const n=v==='ps'||v===true;if(n!==on){on=n;try{localStorage.setItem(LSK,n?'ps':'own');const P=window.SupPrefs;if(P){const q=P.getPrefs();if(q.keys!==(n?'ps':'own')){q.keys=n?'ps':'own';P.setPrefs(q)}}}catch(e){}try{window.SupWork.labels()}catch(e){}try{window.SupProUI.buildToolbar()}catch(e){}try{window.SupHelp.refresh()}catch(e){}}if(!quiet)toast(on?'Photoshop keys are on. 1 to 9 set the opacity, Ctrl+E merges':'Supreme’s own keys are on',3600)}
// for the help and the shortcuts window
const LIST=[['1 … 9, 0','Opacity 10 to 90, 100 % (two digits quickly: exact)'],['Shift+1 … 0','Flow of the brush, or fill of the layer'],['Shift++ / Shift+-','Next / previous blend mode'],['Alt+Shift+M','Multiply. N Normal, S Screen, O Overlay, F Soft Light, K Darken, G Lighten, C Color, Y Luminosity …'],['Q','Quick mask'],['A','Change paths and points'],['R','Turn the view'],['Y','History brush'],['Ctrl+,','Show or hide the layer'],['Ctrl+/','Lock the layer']];
const swap=(el)=>{el.querySelectorAll('.ksSet button').forEach(b=>{const v=(b.dataset.s==='ps')===on;b.classList.toggle('on',v);b.setAttribute('aria-pressed',v)})};
const html=()=>`<div class="wnG ksSet" role="group" aria-label="Which keys"><button type="button" data-s="own">Supreme</button><button type="button" data-s="ps">Like Photoshop</button></div>`;
function wire(el,f){el.querySelectorAll('.ksSet button').forEach(b=>b.onclick=()=>{set(b.dataset.s);swap(el);if(f)f()});swap(el)}
const LAYER=[['Alt+[ / Alt+]','Go to the layer below / above'],['Alt+, / Alt+.','Go to the lowest / highest layer']];
window.SupKeyset={get on(){return on},set,toggle:()=>set(on?'own':'ps'),keyFor,taken,tool:(id)=>on&&id in TOOL?TOOL[id]:null,html,wire,LIST,LAYER,PS,BLEND,norm,flush,key:(p)=>back[p]};
const css=document.createElement('style');css.textContent='.ksTop{display:flex;align-items:center;gap:12px;margin:2px 0 12px}.ksTop .wnG{display:flex}.ksTop .wnG button{min-width:112px}.ksTop small{color:var(--dim);font-size:12px;line-height:1.4}';document.head.appendChild(css);
})();
