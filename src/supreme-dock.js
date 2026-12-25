/* Supreme side bar — the layers always stay in view: the upper half shows the panel that is picked, the lower half the layers.
   The line between them can be dragged; a double click puts it back, the arrow folds the layers away. The color box moves to the tool
   settings while a painting tool is in the hand. Settings live in SupCustom (layersDock, layersH). Exposes window.SupDock. */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),LY='layersPaneEl',ico=(n)=>window.ico?window.ico(n):window.supIco?window.supIco(n):'';
const cfg=()=>window.SupCustom?window.SupCustom.get():{},put=(k,v)=>{if(window.SupCustom)window.SupCustom.set(k,v)};
const PAINTS=new Set(['brush','fill','pencil','mixer','colorreplace','symbolbrush','airbrush']);
let head=null,folded=false;try{folded=localStorage.getItem('sup.lyFold')==='1'}catch(e){}
const zoomOf=(el)=>parseFloat(getComputedStyle(el).zoom)||1;
/* room for both? on phones and very low windows the layers go back to being one panel among the others */
const room=()=>innerWidth>760&&innerHeight>=520&&!matchMedia('(max-width:640px)').matches;
const wanted=()=>{const c=cfg(),p=$('#'+LY);return c.layersDock!==false&&room()&&!(c.hiddenTabs||[]).includes(LY)&&!!p&&p.parentNode===$('#sideBarEl')};
function apply(){
  const side=$('#sideBarEl');if(!side||!head)return;const on=wanted(),was=document.body.classList.contains('lyDock');document.body.classList.toggle('lyDock',on);document.body.classList.toggle('lyFold',on&&folded);head.hidden=!on;
  if(on){const h=+cfg().layersH;side.style.setProperty('--lyH',(Number.isFinite(h)?clamp(h,15,85):50)+'%');const t=$('#sideTabsEl [data-pane="'+LY+'"]');if(t&&t.classList.contains('active')){const o=$('#sideTabsEl [data-pane="inspectorPaneEl"]');t.classList.remove('active');$('#'+LY).classList.remove('active');if(o)o.click()}}
  if(on!==was)title();const b=head.querySelector('[data-f]');b.innerHTML=ico(folded?'chevron-up':'chevron-down');b.title=folded?'Show the layers':'Fold the layers away';
}
/* the name of what is shown above */
function title(){
  const s=$('#sideHeadEl>span:first-child'),a=$('#sideTabsEl button.active');if(!s||!a)return;let n=a.textContent.trim();if(a.dataset.pane==='inspectorPaneEl')n=window.SupUI&&SupUI.toolTitle?SupUI.toolTitle():n;if(s.textContent!==n)s.textContent=n;s.title=n;
}
/* the color box has one place at a time: in the color panel, or below the settings of a tool that paints */
function color(){
  const host=$('#inspColor'),pane=$('#colorPaneEl');if(!host||!pane)return;const a=$('#sideTabsEl button.active'),S=window.SupCore&&SupCore.S,here=!!(a&&a.dataset.pane==='inspectorPaneEl'&&S&&PAINTS.has(S.tool)&&(!window.SupUI||!SupUI.inspPart||SupUI.inspPart()==='controls')),L=['#svBoxEl','#hueEl'].map(q=>$(q)),fore=$('#foreColorInput'),row=fore&&fore.closest('.row');
  if(row&&!row._mark){row._mark=document.createComment('fore');row.before(row._mark)}if(here){if(L[0].parentNode!==host)host.append(...L,row)}else if(L[0].parentNode===host){pane.prepend(...L);if(row)row._mark.after(row)}host.hidden=!here;
}
function sync(){title();color()}
function build(){
  const side=$('#sideBarEl'),pane=$('#'+LY),tabs=$('#sideTabsEl');if(!side||!pane||!tabs||!window.SupCustom)return setTimeout(build,60);
  head=document.createElement('div');head.id='lyHeadEl';head.setAttribute('role','separator');head.setAttribute('aria-orientation','horizontal');head.tabIndex=0;head.title='Drag to share the room between the panels. Double-click: half and half';head.innerHTML=`<b>Layers</b><span id="lyCount"></span><button class="icBtn" data-m title="Layers panel menu" aria-label="Layers panel menu">${ico('menu')}</button><button class="icBtn" data-f aria-label="Fold or unfold the layers"></button>`;pane.before(head);
  const h=document.createElement('div');h.id='inspColor';h.hidden=true;$('#inspectorPaneEl').appendChild(h);
  const setH=(y)=>{const r=side.getBoundingClientRect(),z=zoomOf(side);void z;return clamp((r.bottom-y)/r.height*100,15,85)};
  head.addEventListener('pointerdown',(e)=>{if(e.button||e.target.closest('button'))return;e.preventDefault();if(folded)return fold(false);head.setPointerCapture(e.pointerId);let v=null;const y0=e.clientY,off=e.clientY-head.getBoundingClientRect().bottom,mv=(ev)=>{if(v==null&&Math.abs(ev.clientY-y0)<3)return;v=setH(ev.clientY-off);side.style.setProperty('--lyH',v+'%')},up=()=>{head.removeEventListener('pointermove',mv);head.removeEventListener('pointerup',up);head.removeEventListener('pointercancel',up);if(v!=null)put('layersH',Math.round(v*10)/10)};head.addEventListener('pointermove',mv);head.addEventListener('pointerup',up);head.addEventListener('pointercancel',up)});
  head.addEventListener('dblclick',(e)=>{if(!e.target.closest('button'))put('layersH',50)});
  head.addEventListener('keydown',(e)=>{const d=e.key==='ArrowUp'?4:e.key==='ArrowDown'?-4:0;if(d&&e.target===head){e.preventDefault();e.stopPropagation();put('layersH',clamp((+cfg().layersH||50)+d,15,85))}else if((e.key==='Enter'||e.key===' ')&&e.target===head){e.preventDefault();e.stopPropagation();fold(!folded)}});
  head.querySelector('[data-f]').onclick=()=>fold(!folded);head.querySelector('[data-m]').onclick=(e)=>{e.stopPropagation();if(window.SupPanels)SupPanels.menu(LY,e.currentTarget)};
  // the Layers button of the bar: they are there already, so it points at them
  tabs.addEventListener('click',(e)=>{const b=e.target.closest('button[data-pane]');if(!b||b.dataset.pane!==LY||!document.body.classList.contains('lyDock'))return;e.stopImmediatePropagation();e.preventDefault();if(folded)fold(false);else if(e.isTrusted){pane.animate([{boxShadow:'inset 0 0 0 2px var(--acc,#3d7bff)'},{boxShadow:'inset 0 0 0 2px transparent'}],{duration:500})}},true);
  new MutationObserver(sync).observe(tabs,{subtree:true,attributes:true,attributeFilter:['class']});new MutationObserver(apply).observe(side,{childList:true});
  addEventListener('resize',apply);apply();sync();
}
function fold(v){folded=!!v;try{localStorage.setItem('sup.lyFold',folded?'1':'0')}catch(e){}apply()}
const css=document.createElement('style');css.textContent=`
#sideHeadEl>span:first-child{display:block!important;visibility:visible!important;font:600 12px/1.2 var(--ui-font,Inter),sans-serif;color:var(--txt);text-transform:none;letter-spacing:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#sideHeadEl{height:30px;min-height:30px!important;padding:0 6px 0 12px!important;background:var(--chrome,#1b1c20)}#sideHeadEl .paneMenuBtn,#sideHeadEl #sideCollapseBtn{background:transparent!important;border:0!important;color:var(--dim)!important;width:26px;height:24px;padding:0!important;display:grid;place-items:center;box-shadow:none!important}#sideHeadEl .paneMenuBtn:hover,#sideHeadEl #sideCollapseBtn:hover{color:var(--txt)!important;background:var(--hover,#ffffff14)!important}#sideHeadEl button svg{width:15px;height:15px;margin:0}
#lyHeadEl{grid-column:1;grid-row:3;display:flex;align-items:center;gap:6px;height:28px;padding:0 6px 0 12px;background:var(--chrome,#1b1c20);border-top:1px solid var(--edge,#0d0d10);border-bottom:1px solid var(--line);cursor:row-resize;-webkit-user-select:none;user-select:none;touch-action:none;position:relative;font-size:12px}#lyHeadEl[hidden]{display:none}#lyHeadEl b{font-weight:600}#lyHeadEl::before{content:"";position:absolute;left:calc(50% - 14px);top:2px;width:28px;height:2px;background:var(--line2);opacity:.9}#lyHeadEl:hover::before{background:var(--acc)}#lyCount{color:var(--dim);font-size:11px;flex:1}#lyHeadEl button{background:transparent;border:0;color:var(--dim);width:24px;height:22px;display:grid;place-items:center;cursor:pointer;padding:0}#lyHeadEl button:hover{color:var(--txt);background:var(--hover,#ffffff14)}#lyHeadEl button svg{width:14px;height:14px;margin:0}
body.lyDock #sideBarEl{grid-template-rows:auto minmax(0,1fr) auto minmax(0,var(--lyH,50%))}body.lyDock.lyFold #sideBarEl{grid-template-rows:auto minmax(0,1fr) auto 0}body.lyDock #sideTabsEl{grid-row:2/-1}body.lyDock #sideBarEl>.sidePane{grid-row:2}body.lyDock.sideLeft #lyHeadEl{grid-column:2}
body.lyDock #sideBarEl>#layersPaneEl{display:block!important;grid-row:4;padding:0 10px}body.lyDock.lyFold #sideBarEl>#layersPaneEl{display:none!important}body.lyDock #sideTabsEl [data-pane=layersPaneEl]{color:var(--txt)}
#lyTop{position:sticky;top:0;z-index:4;background:var(--panel);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:2px 12px;padding:7px 0 6px}#lyTop .row{margin:0;gap:6px;min-width:0}#lyTop .row:first-child,#lyTop .lyFind{grid-column:1/-1}#lyTop .row label{min-width:0!important;flex:none}#lyTop .row b{min-width:32px!important;text-align:right;font-size:11px;font-weight:600}#lyTop .row:first-child label{width:42px}#layersPaneEl{padding-top:0!important}body.lyDock #layFxCard{display:none!important}
#inspColor{margin-top:8px}#inspColor[hidden]{display:none}#inspColor #svBoxEl{height:clamp(80px,11.5vh,170px)}.inspNm{text-transform:none;letter-spacing:0;font-weight:600;color:var(--dim)}#inspectorEl .inspSec:first-of-type{border-top:0;margin-top:2px;padding-top:6px}#inspectorEl [data-k='layer.xy'] input{width:62px}#inspColor .row{margin:8px 0 0}#inspColor .row label{display:none}
.inspTabs{align-items:center;gap:2px}.inspTabs button{padding:6px 4px!important;font-size:11.5px!important;font-weight:600!important;white-space:nowrap}.inspTabs .inspIconBtn{flex:none;padding:5px!important}.inspTabs .inspIconBtn svg{width:14px;height:14px}
#gradeEl [style*='grid-template-columns']{grid-template-columns:minmax(0,1fr) minmax(0,1fr)!important}#gradeEl [style*='grid-template-columns']>*{min-width:0}#gradeEl .inspRow>label{width:auto;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#gradeEl .inspRow input[type=number]{width:54px!important;min-width:0}#gradeEl .card{padding:10px}
@media (max-width:640px){#lyHeadEl{display:none}}`;document.head.appendChild(css);
window.SupDock={apply,sync,title,color,fold,get folded(){return folded}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(build,40));else setTimeout(build,40);
})();
