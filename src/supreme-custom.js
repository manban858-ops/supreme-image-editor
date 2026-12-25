/* Supreme Customize — every look & layout setting in one live window.
   Settings live in localStorage 'supCustom' and are applied as one generated
   stylesheet (#supCustomCSS) plus a few body classes, so nothing else in the
   editor has to know about them. Exposes window.SupCustom = {open, close, get,
   set, reset, apply}. Also owns the resize handles that aren't the sidebar's. */
(function(){
"use strict";
const KEY='supCustom';
const TABS=[['inspectorPaneEl','Inspector'],['scopesPaneEl','Scopes'],['layersPaneEl','Layers'],['colorPaneEl','Color'],['adjustPaneEl','Adjust'],['gradePaneEl','Grade'],['histPaneEl','History'],['swatchesPaneEl','Swatches'],['propsPaneEl','Properties'],['filesPaneEl','Files']];
const TOOLS=[['move','Move'],['rectsel','Rect select'],['lasso','Lasso'],['wand','Magic wand'],['crop','Crop'],['brush','Brush'],['eraser','Eraser'],['bgerase','BG eraser'],['fill','Paint bucket'],['gradient','Gradient'],['text','Text'],['shape','Shape'],['outline','Outline'],['eyedropper','Eyedropper'],['clone','Clone stamp'],['heal','Spot healing'],['pen','Pen (vector)'],['bone','Bone rig'],['puppet','Puppet warp'],['blur','Blur'],['smudge','Smudge'],['hand','Hand'],['zoom','Zoom'],['rotate','Rotate'],['transform','Free transform']];
const TOOL_ICONS={pen:'pen-tool',move:'move',rectsel:'square-dashed',lasso:'lasso',wand:'wand-sparkles',crop:'crop',brush:'brush',eraser:'eraser',bgerase:'image-minus',fill:'paint-bucket',gradient:'blend',text:'type',shape:'shapes',outline:'circle-dashed',eyedropper:'pipette',clone:'stamp',heal:'bandage',bone:'bone',puppet:'pin',blur:'droplet',smudge:'pointer',hand:'hand',zoom:'zoom-in',rotate:'rotate-cw',transform:'maximize-2'};
const THEMES={
  graphite:{name:'Graphite',bg:'#111114',panel:'#19191d',panel2:'#202026',well:'#0d0d10',line:'#26262d',line2:'#33333c',chrome:'#16161a',chromeLo:'#141417',rail:'#15151a',edge:'#08080a',view:'#0b0b0d',menu:'#1d1d22',dot:'#1d1d23',btn:'#24242a',btnH:'#2e2e36',txt:'#e6e6ec',dim:'#8d8d98'},
  midnight:{name:'Midnight',bg:'#0c1020',panel:'#121830',panel2:'#19203c',well:'#090c18',line:'#222a48',line2:'#2e3758',chrome:'#0f1428',chromeLo:'#0d1224',rail:'#0e1326',edge:'#05070f',view:'#070a14',menu:'#141b34',dot:'#18203a',btn:'#1b2342',btnH:'#242d52',txt:'#e4e8f6',dim:'#8b93b3'},
  carbon:{name:'Carbon',bg:'#0a0a0a',panel:'#121212',panel2:'#1a1a1a',well:'#060606',line:'#222222',line2:'#2e2e2e',chrome:'#0f0f0f',chromeLo:'#0d0d0d',rail:'#0e0e0e',edge:'#000000',view:'#050505',menu:'#161616',dot:'#171717',btn:'#1d1d1d',btnH:'#262626',txt:'#ececec',dim:'#8c8c8c'},
  mocha:{name:'Mocha',bg:'#16110e',panel:'#1e1814',panel2:'#272019',well:'#100c0a',line:'#30271f',line2:'#3d3228',chrome:'#1b1511',chromeLo:'#18130f',rail:'#1a1410',edge:'#090605',view:'#0d0a08',menu:'#221b16',dot:'#241c16',btn:'#2a221b',btnH:'#352b22',txt:'#efe6dc',dim:'#a39484'},
  christmas:{name:'Christmas',sw:{chrome:'#0d1c15',panel:'#d62839',panel2:'#f2c14e'},acc:'#d62839',hi:'#f2c14e',festive:1,bg:'#0b1712',panel:'#10211a',panel2:'#163024',well:'#07110d',line:'#1f3a2d',line2:'#2a4a3a',chrome:'#0d1c15',chromeLo:'#0b1912',rail:'#0c1a14',edge:'#040a07',view:'#06100b',menu:'#122619',dot:'#15291f',btn:'#18301f',btnH:'#20402a',txt:'#f3efe6',dim:'#a9b8a8'},
  forest:{name:'Forest',bg:'#0d1310',panel:'#131b17',panel2:'#1a241f',well:'#080d0a',line:'#223029',line2:'#2d3d35',chrome:'#101814',chromeLo:'#0e1512',rail:'#0f1613',edge:'#040705',view:'#070b09',menu:'#151f1a',dot:'#17221c',btn:'#1c2822',btnH:'#25342c',txt:'#e3eee8',dim:'#8aa196'},
  light:{name:'Light',sw:{chrome:'#fafafa',panel:'#f5f5f3',panel2:'#ebebe7'},light:'invert(1) hue-rotate(180deg)',lview:'#d4d6dc',bg:'#141417',panel:'#0a0a0c',panel2:'#141418',well:'#030304',line:'#24242a',line2:'#33333b',chrome:'#050506',chromeLo:'#0b0b0d',rail:'#0c0c0e',edge:'#3a3a40',view:'#2b2b2f',menu:'#000000',dot:'#2c2c31',btn:'#18181d',btnH:'#222228',txt:'#e8e8ee',dim:'#90909a'},
  paper:{name:'Paper',sw:{chrome:'#faf5ea',panel:'#f3ebdc',panel2:'#e8dcc6'},light:'invert(1) hue-rotate(180deg) sepia(.18)',lview:'#ddd5c8',bg:'#141417',panel:'#0a0a0c',panel2:'#141418',well:'#030304',line:'#24242a',line2:'#33333b',chrome:'#050506',chromeLo:'#0b0b0d',rail:'#0c0c0e',edge:'#3a3a40',view:'#2b2b2f',menu:'#000000',dot:'#2c2c31',btn:'#18181d',btnH:'#222228',txt:'#e8e8ee',dim:'#90909a'},
  slate:{name:'Slate',bg:'#1a1d22',panel:'#22262d',panel2:'#2a2f37',well:'#15181c',line:'#323842',line2:'#3e4550',chrome:'#1f232a',chromeLo:'#1c2026',rail:'#1e2228',edge:'#101215',view:'#13161a',menu:'#262b33',dot:'#272c34',btn:'#2d333c',btnH:'#373e48',txt:'#e8ebf0',dim:'#97a0ad'},
};
// light themes: supreme-light.js turns the colours of all rules round; here is only what it can't know (colours written at elements, the ground behind the page)
const LIGHT_X=["#0b0b0d", "#0f0f13", "#101014", "#141419", "#1b1b21", "#222222", "#4ad08a", "#666666", "#777777", "#888888", "#999999", "#9ab8ff", "#bbbbbb", "#cccccc", "#d7ffb0", "#e5484d", "#ff6b6b", "#ffffff"],LIGHT_CSS=`html{color-scheme:light}
html #viewPortEl{background-color:var(--lightView)}
html{${LIGHT_X.map(h=>'--x'+h.slice(1)+':'+h).join(';')}}
`;
const ACCENTS=['#3d7bff','#7c5cff','#e0457b','#ff8a2b','#f2c94c','#27c281','#18b6c9','#e8e8ee'];
const FONTS={inter:['Inter','Inter'],plex:['IBM Plex Sans','IBM+Plex+Sans:wght@400;500;600;700'],dmsans:['DM Sans','DM+Sans:wght@400;500;600;700;800'],manrope:['Manrope','Manrope:wght@400;500;600;700;800'],roboto:['Roboto','Roboto:wght@400;500;700;900'],system:['system-ui',null]};
const DEF={
  theme:'graphite',accent:'#3d7bff',hi:'#ff8a2b',snow:true,scale:100,font:'inter',radius:0,
  sideLeft:false,dockTop:false,toolSize:36,sideW:340,tlH:236,layersDock:true,layersH:50,
  showStatus:true,showOptions:true,showTabLabels:true,showSearch:true,showChips:true,showLogo:true,
  tabs:TABS.map(t=>t[0]),hiddenTabs:[],tools:TOOLS.map(t=>t[0]),hiddenTools:[],
  viewColor:'',dotGrid:true,checkSize:16,checkA:'#2f2f36',checkB:'#24242a',stageShadow:true,layerThumb:40,
};
let cfg=load();
function load(){
  let c={};try{c=JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch(e){c={}}
  const o=Object.assign({},DEF,c);
  if(c.sideW==null){try{const sw=+localStorage.getItem('sup.sideW');if(sw>=200&&sw<=900)o.sideW=sw}catch(e){}}
  // keep tab/tool lists complete if the editor gains new ones
  const fix=(list,all)=>{const ids=all.map(a=>a[0]);const out=(Array.isArray(list)?list:[]).filter(x=>ids.includes(x));for(const id of ids)if(!out.includes(id))out.push(id);return out};
  o.tabs=fix(o.tabs,TABS);o.tools=fix(o.tools,TOOLS);
  if(!Array.isArray(o.hiddenTabs))o.hiddenTabs=[];if(!Array.isArray(o.hiddenTools))o.hiddenTools=[];
  if(!THEMES[o.theme])o.theme='graphite';if(!FONTS[o.font])o.font='inter';
  return o;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(cfg))}catch(e){}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hexOk=(h)=>/^#[0-9a-f]{6}$/i.test(h||'');
function mix(a,b,t){ // hex blend
  const p=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const A=p(a),B=p(b);
  return '#'+A.map((v,i)=>Math.round(v+(B[i]-v)*t).toString(16).padStart(2,'0')).join('');
}

/* ---------------- holiday touches (Christmas theme) ----------------
   Snow falls gently in the space around the picture (it's the viewport's background, so it
   never covers your work) and pauses while you draw; a candy-cane stripe and a Santa hat. */
const SNOW=(x,y,r,a)=>`radial-gradient(circle at ${x}% ${y}%,rgba(255,255,255,${a}) 0 ${r}px,transparent ${r+1}px)`;
// flakes on tiles of unrelated sizes, so the repeats never line up; bigger flakes are nearer and fall faster
const FLAKES=(()=>{const L=[];let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  const tiles=[131,149,163,181,197,211,229,241,263,277,293,311,331,347,367,389,401,421,443,467];
  tiles.forEach((t,i)=>{const near=i/(tiles.length-1);L.push({img:SNOW(Math.round(rnd()*100),Math.round(rnd()*100),+(1+near*2).toFixed(1),+(0.55-near*0.3).toFixed(2)),t,w:Math.round(t*(2.2+rnd()*1.6)),x:Math.round(rnd()*t)})});return L})();
const FESTIVE_CSS=`
#viewPortEl{background-color:var(--view);background-image:${FLAKES.map(f=>f.img).join(',')};
  background-size:${FLAKES.map(f=>f.w+'px '+f.t+'px').join(',')};animation:supSnow 18s linear infinite}
@keyframes supSnow{from{background-position:${FLAKES.map(f=>f.x+'px 0').join(',')}}to{background-position:${FLAKES.map(f=>f.x+'px '+(f.t*3)+'px').join(',')}}}
body.snowPause #viewPortEl{animation-play-state:paused}
@media (prefers-reduced-motion:reduce){#viewPortEl{animation:none!important}}
#topBarEl{border-bottom:3px solid transparent!important;border-image:repeating-linear-gradient(-45deg,#d62839 0 7px,#f3efe6 7px 14px) 3!important}
#logoEl{position:relative}
#logoEl::after{content:"";position:absolute;left:-4px;top:-10px;width:20px;height:15px;transform:rotate(-20deg);pointer-events:none;
  background:center/contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 30'%3E%3Cpath d='M6 22 C10 8 22 2 32 6 C28 10 27 16 28 22 Z' fill='%23d62839'/%3E%3Crect x='3' y='20' width='28' height='7' rx='3.5' fill='%23f3efe6'/%3E%3Ccircle cx='34' cy='7' r='4.5' fill='%23f3efe6'/%3E%3C/svg%3E")}
#modalBoxEl,#supCustWin{border-top:2px solid var(--hi)!important}
`;
// pause the snow while you're drawing or dragging on the canvas
(function(){let on=false;addEventListener('pointerdown',e=>{if(document.documentElement.dataset.festive&&e.target.closest&&e.target.closest('#viewPortEl')){on=true;document.body.classList.add('snowPause')}},true);
  addEventListener('pointerup',()=>{if(on){on=false;document.body.classList.remove('snowPause')}},true)})();
/* ---------------- apply ---------------- */
let fontLinked={};
function apply(){
  const c=cfg,T=THEMES[c.theme]||THEMES.graphite;
  const acc=T.acc&&(!hexOk(c.accent)||c.accent===DEF.accent)?T.acc:(hexOk(c.accent)?c.accent:DEF.accent),hi=T.hi&&(!hexOk(c.hi)||c.hi===DEF.hi)?T.hi:(hexOk(c.hi)?c.hi:DEF.hi);
  const sc=clamp(+c.scale||100,70,160)/100;
  const F=FONTS[c.font]||FONTS.inter;
  if(F[1]&&!fontLinked[c.font]){fontLinked[c.font]=1;const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+F[1]+'&display=swap';document.head.appendChild(l)}
  const ff=(F[0]==='system-ui'?'system-ui':'"'+F[0]+'",system-ui')+',"Segoe UI",Roboto,Arial,sans-serif';
  const ts=clamp(+c.toolSize||36,24,60),r=clamp(+c.radius||0,0,16);
  const order=(arr)=>arr.map((id,i)=>i).join();
  const toolsReordered=c.tools.join()!==DEF.tools.join();
  const chk=T.light&&c.checkA===DEF.checkA&&c.checkB===DEF.checkB?['#ffffff','#e2e3e8']:[hexOk(c.checkA)?c.checkA:DEF.checkA,hexOk(c.checkB)?c.checkB:DEF.checkB];
  let css=`:root{--bg:${T.bg};--panel:${T.panel};--panel2:${T.panel2};--well:${T.well};--line:${T.line};--line2:${T.line2};--chrome:${T.chrome};--chrome-lo:${T.chromeLo};--rail:${T.rail};--edge:${T.edge};--view:${hexOk(c.viewColor)?c.viewColor:T.view};--menu:${T.menu};--dot:${T.dot};--btn:${T.btn};--btn-h:${T.btnH};--txt:${T.txt};--dim:${T.dim};--faint:${mix(T.dim,T.panel,0.35)};
  --acc:${acc};--acc-h:${mix(acc,'#ffffff',0.18)};--acc2:${mix(acc,'#38cfff',0.5)};--hi:${hi};--ui-font:${ff};--rad:${r}px}
body,button,input,select,textarea{font-family:var(--ui-font)}
#topBarEl,#toolOptionsEl,#sideBarEl,#toolBarEl,#statusBarEl,#timelineBarEl,#scopesBarEl,#modalBoxEl,#xformPanel,#supCustWin,#toastEl,#sideReopenBtn{zoom:${sc}}
#toolBtnsEl .toolBtn{width:${ts}px;height:${ts}px}
#toolBtnsEl .toolBtn .toolIc{width:${Math.round(ts*0.53)}px;height:${Math.round(ts*0.53)}px}
:root{--lyT:${clamp(+c.layerThumb||40,24,96)}px}
html #timelineBarEl{height:${clamp(+c.tlH||236,150,700)}px}
#checkerEl{background:repeating-conic-gradient(${chk[0]} 0 25%,${chk[1]} 0 50%) 0 0/${clamp(+c.checkSize||16,4,64)}px ${clamp(+c.checkSize||16,4,64)}px}
`;
  if(!c.dotGrid)css+='#viewPortEl{background-image:none}\n';
  if(T.festive)css+=FESTIVE_CSS+(c.snow===false?'#viewPortEl{animation:none!important;background-image:none!important}\n':'');
  document.documentElement.dataset.festive=T.festive?'1':'';
  if(T.light)css+=`#viewPortEl{--lightView:${hexOk(c.viewColor)?c.viewColor:T.lview}}\n`+LIGHT_CSS;
  document.documentElement.dataset.light=T.light?'1':'';
  if(!c.stageShadow)css+='#stageEl{box-shadow:0 0 0 1px #0006}\n';
  if(r>0){
    css+=`html .pill,html .toolBtn,html .iconBtn,html .btn,html .card,html .layerItem,html #toastEl,html .drop,html .sub,html #menuBarEl .menuBtn>button,html .histItem,html kbd,html #svBoxEl,html .swatches div,html #toolSearchEl,html #toolOptionsEl input,html #toolOptionsEl select,html .npCard,html .npRight,html .npRight input,html .npRight select,html #docNameEl,html .guideSec,html .inspTabs,html .inspTabs button,html .inspToolRow,html #sideTabsEl button,html .sidePane select,html .sidePane input[type=text],html .inspRow input,html .inspRow select,html #timelineBarEl .tb,html #timelineBarEl select,html #timelineBarEl input[type=number],html #timelineBarEl .tl-fr,html #timelineBarEl #tlStrip,html #timelineBarEl .tl-prevBox,html #timelineBarEl .tl-tabs,html #supCustWin button,html #supCustWin select,html #supCustWin input,html #supCustWin .cw-card{border-radius:${r}px!important}
html #modalBoxEl,html #supCustWin{border-radius:${Math.min(18,r+4)}px!important}
html #toolBtnsEl .toolBtn.active{box-shadow:inset 0 0 0 1px var(--hi)}\n`;
  }
  // layout
  if(c.sideLeft)css+=`#mainEl{flex-direction:row-reverse}
#sideBarEl{border-left:0!important;border-right:1px solid var(--edge)!important;grid-template-columns:${c.showTabLabels?62:48}px minmax(0,1fr)!important}
#sideTabsEl{grid-column:1!important;border-left:0!important;border-right:1px solid var(--line)!important}
.sidePane{grid-column:2!important}
#sideTabsEl button{border-left:0!important;border-right:2px solid transparent!important}
#sideTabsEl button.active{border-right-color:var(--hi)!important}
#sideReopenBtn{right:auto!important;left:0;border-radius:0 min(var(--rad,0px),6px) min(var(--rad,0px),6px) 0;border-left:0;border-right:1px solid var(--line2)}\n`;
  else if(!c.showTabLabels)css+='#sideBarEl{grid-template-columns:minmax(0,1fr) 48px}\n';
  if(!c.showTabLabels)css+='#sideTabsEl button{font-size:0!important;padding:11px 0!important;gap:0!important}\n';
  if(c.dockTop)css+=`#topBarEl{order:-3}#toolBarEl{order:-2;border-top:0!important;border-bottom:1px solid var(--edge)}#toolOptionsEl{order:-1}\n`;
  if(!c.showStatus)css+='#statusBarEl{display:none!important}\n';
  if(!c.showOptions)css+='#toolOptionsEl{display:none!important}\n';
  if(!c.showSearch)css+='#toolSearchEl{display:none!important}\n';
  if(!c.showChips)css+='#toolColorsEl{display:none!important}\n';
  if(!c.showLogo)css+='#logoEl{font-size:0!important;gap:0!important}\n';
  c.tabs.forEach((id,i)=>{css+=`#sideTabsEl button[data-pane="${id}"]{order:${i}}\n`});
  c.hiddenTabs.forEach(id=>{css+=`#sideTabsEl button[data-pane="${id}"]{display:none!important}\n`});
  if(toolsReordered)c.tools.forEach((id,i)=>{css+=`#toolBtnsEl .toolBtn[data-tool="${id}"]{order:${i}}\n`});
  c.hiddenTools.forEach(id=>{css+=`#toolBtnsEl .toolBtn[data-tool="${id}"]{display:none!important}\n`});
  if(toolsReordered||c.hiddenTools.length)css+='#toolBtnsEl .tsep{display:none}\n';
  let st=document.getElementById('supCustomCSS');
  if(!st){st=document.createElement('style');st.id='supCustomCSS'}
  document.head.appendChild(st); // always last, so it wins over styles added later
  st.textContent=css;try{window.SupLight&&window.SupLight.set(T.light?{sepia:/sepia/.test(T.light)?.18:0}:null)}catch(e){console.warn(e)}
  document.body.classList.toggle('sideLeft',!!c.sideLeft);
  document.body.classList.toggle('dockTop',!!c.dockTop);
  document.body.style.zoom=''; // scale is applied to the chrome only, never the canvas
  const sb=document.getElementById('sideBarEl');
  if(sb){const w=clamp(+c.sideW||340,200,900);sb.style.width=w+'px';try{localStorage.setItem('sup.sideW',w)}catch(e){}}
  // if the visible tab got hidden, switch to the first visible one
  try{
    const act=document.querySelector('#sideTabsEl button.active');
    if(act&&c.hiddenTabs.includes(act.dataset.pane)){const first=c.tabs.find(id=>!c.hiddenTabs.includes(id));const b=first&&document.querySelector(`#sideTabsEl button[data-pane="${first}"]`);if(b)b.click()}
    // if the current tool was hidden, keep it working but nothing else to do
  }catch(e){}
  try{window.SupCore&&window.SupCore.render&&window.SupCore.render()}catch(e){}
  try{window.dispatchEvent(new Event('resize'))}catch(e){}try{window.SupDock&&window.SupDock.apply()}catch(e){}
}
function set(k,v,noSave){cfg[k]=v;if(!noSave)save();apply()}
function reset(){cfg=JSON.parse(JSON.stringify(DEF));save();apply();if(win)render()}

/* ---------------- resize handles ---------------- */
function zoomOf(el){try{return parseFloat(getComputedStyle(el).zoom)||1}catch(e){return 1}}
function dragSize(handle,onMove,onEnd){
  handle.addEventListener('pointerdown',(e)=>{
    if(e.button!==0)return;e.preventDefault();
    const sx=e.clientX,sy=e.clientY;try{handle.setPointerCapture(e.pointerId)}catch(err){}
    document.body.classList.add('cwResizing');
    const st=onMove(null);
    const mv=(ev)=>onMove({dx:ev.clientX-sx,dy:ev.clientY-sy,st});
    const up=()=>{handle.removeEventListener('pointermove',mv);handle.removeEventListener('pointerup',up);handle.removeEventListener('pointercancel',up);document.body.classList.remove('cwResizing');onEnd&&onEnd()};
    handle.addEventListener('pointermove',mv);handle.addEventListener('pointerup',up);handle.addEventListener('pointercancel',up);
  });
  handle.addEventListener('dblclick',()=>{onEnd&&onEnd(true)});
}
function timelineHandle(){
  const tl=document.getElementById('timelineBarEl');if(!tl||tl.querySelector('.tlResize'))return;
  const h=document.createElement('div');h.className='tlResize';h.title='Drag to resize the timeline · double-click to reset';h.setAttribute('role','separator');h.setAttribute('aria-orientation','horizontal');
  tl.appendChild(h);
  dragSize(h,(m)=>{
    if(!m)return {h:tl.getBoundingClientRect().height/zoomOf(tl)};
    const dir=-1; // the handle is on the top edge, facing the canvas
    cfg.tlH=Math.round(clamp(m.st.h+dir*m.dy/zoomOf(tl),150,700));apply();
  },(reset)=>{if(reset){cfg.tlH=DEF.tlH;apply()}save();try{window.SupAnim&&window.SupAnim.refreshLive()}catch(e){}});
}
function watchTimeline(){
  timelineHandle();
  try{new MutationObserver(()=>timelineHandle()).observe(document.body,{childList:true})}catch(e){}
}
function sidebarHandle(){
  // replace the old fixed-direction handler: works on either side and at any UI scale
  const old=document.getElementById('sideResizeEl');if(!old)return;
  const h=old.cloneNode(true);old.replaceWith(h);
  h.title='Drag to resize the panel · double-click to reset';
  dragSize(h,(m)=>{
    const sb=document.getElementById('sideBarEl');
    if(!m)return {w:sb.getBoundingClientRect().width/zoomOf(sb)};
    const dir=cfg.sideLeft?1:-1;
    cfg.sideW=Math.round(clamp(m.st.w+dir*m.dx/zoomOf(sb),200,900));apply();
  },(reset)=>{if(reset){cfg.sideW=DEF.sideW;apply()}save();if(win)render()});
}

/* ---------------- window ---------------- */
let win=null,tab='look';
const ico=(n)=>window.ico?window.ico(n):'';
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function injectStyles(){
  if(document.getElementById('supCustWinCSS'))return;
  const st=document.createElement('style');st.id='supCustWinCSS';
  st.textContent=`
#supCustWin{position:fixed;top:64px;right:24px;width:380px;height:min(640px,calc(100vh - 100px));min-width:300px;min-height:260px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);
  background:var(--menu);color:var(--txt);border:1px solid var(--line2);box-shadow:0 30px 90px #000c,0 0 0 1px #000;z-index:450;display:flex;flex-direction:column;resize:both;overflow:hidden;font-size:12px}
#supCustWin[hidden]{display:none}
#supCustWin .cw-head{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 14px;border-bottom:1px solid var(--line);cursor:move;-webkit-user-select:none;user-select:none;touch-action:none}
#supCustWin .cw-head h3{margin:0;font-size:13px;font-weight:700;flex:1}
#supCustWin .cw-x{background:transparent;border:0;color:var(--dim);width:30px;height:28px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
#supCustWin .cw-x:hover{color:#fff;background:var(--hover)}
#supCustWin .cw-tabs{display:flex;gap:0;padding:0 8px;border-bottom:1px solid var(--line);overflow-x:auto;flex:none}
#supCustWin .cw-tabs button{background:transparent;border:0;border-bottom:2px solid transparent;color:var(--dim);padding:9px 10px;cursor:pointer;font-size:11.5px;font-weight:600;white-space:nowrap}
#supCustWin .cw-tabs button.on{color:#fff;border-bottom-color:var(--hi)}
#supCustWin .cw-body{flex:1;overflow-y:auto;padding:12px 14px 16px;min-height:0}
#supCustWin .cw-sec{font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:var(--dim);margin:14px 0 8px}
#supCustWin .cw-sec:first-child{margin-top:2px}
#supCustWin .cw-row{display:flex;align-items:center;gap:10px;min-height:32px;margin:2px 0}
#supCustWin .cw-row>label{flex:0 0 112px;color:var(--dim)}
#supCustWin .cw-row>.cw-ctl{flex:1;min-width:0;display:flex;align-items:center;gap:8px}
#supCustWin input[type=range]{flex:1;min-width:0;accent-color:var(--acc)}
#supCustWin .cw-val{min-width:46px;text-align:right;font-variant-numeric:tabular-nums;color:var(--txt)}
#supCustWin select,#supCustWin input[type=text]{background:var(--well);border:1px solid var(--line2);color:var(--txt);height:28px;padding:0 7px;font:inherit;min-width:0;flex:1}
#supCustWin input[type=color]{width:34px;height:28px;padding:0;border:1px solid var(--line2);background:var(--well);cursor:pointer;flex:none}
#supCustWin .cw-seg{display:inline-flex;border:1px solid var(--line2);flex:1}
#supCustWin .cw-seg button{flex:1;background:transparent;border:0;color:var(--dim);height:28px;cursor:pointer;font:inherit;display:inline-flex;align-items:center;justify-content:center;gap:5px}
#supCustWin .cw-seg button.on{background:var(--sel);color:#fff}
#supCustWin .cw-seg .ic{width:14px;height:14px}
#supCustWin .cw-themes{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#supCustWin .cw-theme{border:1px solid var(--line2);background:transparent;padding:6px;cursor:pointer;color:var(--txt);text-align:left;font:inherit}
#supCustWin .cw-theme.on{border-color:var(--hi);box-shadow:0 0 0 1px var(--hi)}
#supCustWin .cw-theme i{display:flex;height:34px;margin-bottom:5px;overflow:hidden}
#supCustWin .cw-theme i b{flex:1}
#supCustWin .cw-dots{display:flex;gap:6px;flex-wrap:wrap}
#supCustWin .cw-dot{width:22px;height:22px;border:2px solid transparent;cursor:pointer;padding:0;box-shadow:inset 0 0 0 1px #0006}
#supCustWin .cw-dot.on{border-color:#fff}
#supCustWin .cw-list{border:1px solid var(--line);background:var(--well)}
#supCustWin .cw-item{display:flex;align-items:center;gap:8px;padding:4px 6px 4px 8px;border-bottom:1px solid var(--line);min-height:34px}
#supCustWin .cw-item:last-child{border-bottom:0}
#supCustWin .cw-item.off{opacity:.45}
#supCustWin .cw-item .nm{flex:1;display:flex;align-items:center;gap:8px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#supCustWin .cw-item .nm .ic{width:15px;height:15px;color:var(--dim)}
#supCustWin .cw-mini{background:transparent;border:1px solid transparent;color:var(--dim);width:28px;height:26px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
#supCustWin .cw-mini:hover:not(:disabled){color:#fff;background:var(--hover);border-color:var(--line2)}
#supCustWin .cw-mini:disabled{opacity:.25;cursor:default}
#supCustWin .cw-mini .ic{width:14px;height:14px}
#supCustWin .cw-hint{color:var(--dim);font-size:11px;line-height:1.45;margin:4px 0 8px}
#supCustWin .cw-foot{display:flex;gap:6px;padding:10px 14px;border-top:1px solid var(--line);flex-wrap:wrap;flex:none}
#supCustWin .cw-foot button{background:var(--btn);border:1px solid var(--line2);color:var(--txt);height:30px;padding:0 11px;cursor:pointer;font:inherit;display:inline-flex;align-items:center;gap:6px}
#supCustWin .cw-foot button:hover{background:var(--btn-h)}
#supCustWin .cw-foot .ic{width:14px;height:14px}
#supCustWin .cw-foot .sp{flex:1}
#supCustWin textarea{width:100%;height:110px;background:var(--well);border:1px solid var(--line2);color:var(--txt);font:11px/1.4 ui-monospace,Menlo,monospace;padding:8px;resize:vertical;box-sizing:border-box}
#supCustWin button:focus-visible,#supCustWin input:focus-visible,#supCustWin select:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
.tlResize{position:absolute;left:0;right:0;top:-3px;height:7px;cursor:ns-resize;z-index:5}
.tlResize:hover,.cwResizing .tlResize{background:var(--acc)}
#timelineBarEl{position:relative}
body.cwResizing,body.cwResizing *{cursor:ns-resize!important;-webkit-user-select:none;user-select:none!important}
body.cwResizing.sideDrag,body.cwResizing.sideDrag *{cursor:col-resize!important}
#modalBoxEl{resize:both;max-width:96vw!important;max-height:94vh!important;min-width:280px;min-height:140px}
#modalBoxEl{width:min(720px,94vw)}
#modalBoxEl.wide{width:min(980px,96vw)}

@media (max-width:640px){#supCustWin{left:8px!important;right:8px!important;top:auto!important;bottom:8px;width:auto!important;height:70vh!important}}`;
  document.head.appendChild(st);
}
function openWin(){
  injectStyles();
  if(!win){
    win=document.createElement('div');win.id='supCustWin';win.setAttribute('role','dialog');win.setAttribute('aria-label','Customize');
    win.innerHTML=`<div class="cw-head"><h3>Customize</h3><button class="cw-x" id="cwClose" title="Close" aria-label="Close">${ico('x')}</button></div>
      <div class="cw-tabs" role="tablist"></div><div class="cw-body"></div>
      <div class="cw-foot"><button id="cwReset" title="Restore every setting">${ico('rotate-ccw')}Reset all</button><span class="sp"></span>
      <button id="cwExport" title="Copy your settings as text">${ico('copy')}Copy</button><button id="cwImport" title="Paste settings copied earlier">${ico('arrow-down')}Import</button></div>`;
    document.body.appendChild(win);
    win.querySelector('#cwClose').onclick=closeWin;
    win.querySelector('#cwReset').onclick=()=>{reset();toast('Customization reset')};
    win.querySelector('#cwExport').onclick=async()=>{
      const txt=JSON.stringify(cfg);
      try{await navigator.clipboard.writeText(txt);toast('Settings copied')}catch(e){tab='share';render();toast('Copy the text below')}
    };
    win.querySelector('#cwImport').onclick=()=>{tab='share';render()};
    // drag by header
    const head=win.querySelector('.cw-head');
    head.addEventListener('pointerdown',(e)=>{
      if(e.target.closest('button'))return;e.preventDefault();
      const r=win.getBoundingClientRect(),z=zoomOf(win),sx=e.clientX,sy=e.clientY;
      try{head.setPointerCapture(e.pointerId)}catch(err){}
      const mv=(ev)=>{const x=clamp(r.left+ev.clientX-sx,-r.width*z+80,innerWidth-80),y=clamp(r.top+ev.clientY-sy,0,innerHeight-40);
        win.style.left=(x/z)+'px';win.style.top=(y/z)+'px';win.style.right='auto'};
      const up=()=>{head.removeEventListener('pointermove',mv);head.removeEventListener('pointerup',up)};
      head.addEventListener('pointermove',mv);head.addEventListener('pointerup',up);
    });
    win.addEventListener('keydown',(e)=>{e.stopPropagation();if(e.key==='Escape')closeWin()});
    win.addEventListener('keyup',(e)=>e.stopPropagation());
  }
  win.hidden=false;render();
  try{win.querySelector('.cw-tabs button.on').focus()}catch(e){}
}
function closeWin(){if(win)win.hidden=true}
function toast(m){try{window.SupCore.toast(m)}catch(e){}}

function row(label,ctl){return `<div class="cw-row"><label>${label}</label><div class="cw-ctl">${ctl}</div></div>`}
function rng(k,min,max,step,unit){return `<input type="range" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${cfg[k]}" aria-label="${k}"><span class="cw-val" data-v="${k}">${cfg[k]}${unit||''}</span>`}
function chk(k,label){return `<label class="cw-row" style="cursor:pointer;gap:10px"><input type="checkbox" data-k="${k}" ${cfg[k]?'checked':''} style="accent-color:var(--acc);width:16px;height:16px;margin:0"><span>${label}</span></label>`}
function seg(k,opts){return `<div class="cw-seg" role="group">${opts.map(([v,l,ic])=>`<button data-seg="${k}" data-val="${v}" class="${String(cfg[k])===String(v)?'on':''}">${ic?ico(ic):''}${l}</button>`).join('')}</div>`}
function col(k){return `<input type="color" data-k="${k}" value="${hexOk(cfg[k])?cfg[k]:'#000000'}" aria-label="${k}">`}
function orderList(kind){
  const all=kind==='tabs'?TABS:TOOLS,list=cfg[kind],hidden=kind==='tabs'?cfg.hiddenTabs:cfg.hiddenTools;
  const nameOf=(id)=>(all.find(a=>a[0]===id)||[id,id])[1];
  const icon=(id)=>kind==='tools'?ico(TOOL_ICONS[id]):'';
  return `<div class="cw-list">${list.map((id,i)=>{const off=hidden.includes(id);
    return `<div class="cw-item${off?' off':''}"><span class="nm">${icon(id)}${esc(nameOf(id))}</span>
      <button class="cw-mini" data-vis="${kind}:${id}" title="${off?'Show':'Hide'}" aria-label="${off?'Show':'Hide'} ${esc(nameOf(id))}">${ico(off?'eye-off':'eye')}</button>
      <button class="cw-mini" data-mv="${kind}:${i}:-1" ${i===0?'disabled':''} title="Move up" aria-label="Move ${esc(nameOf(id))} up">${ico('arrow-up')}</button>
      <button class="cw-mini" data-mv="${kind}:${i}:1" ${i===list.length-1?'disabled':''} title="Move down" aria-label="Move ${esc(nameOf(id))} down">${ico('arrow-down')}</button></div>`}).join('')}</div>`;
}
function render(){
  if(!win)return;
  const tabs=[['look','Look'],['layout','Layout'],['panels','Panels'],['tools','Tools'],['canvas','Canvas'],['share','Import / export']];
  win.querySelector('.cw-tabs').innerHTML=tabs.map(([k,l])=>`<button role="tab" data-tab="${k}" class="${tab===k?'on':''}" aria-selected="${tab===k}">${l}</button>`).join('');
  let h='';
  if(tab==='look'){
    const festiveRow=THEMES[cfg.theme]&&THEMES[cfg.theme].festive?`<label class="cw-row" style="display:flex;gap:8px;align-items:center;margin:8px 0 0"><input type="checkbox" id="cwSnow" ${cfg.snow!==false?'checked':''}> Falling snow around the canvas</label>`:'';
    h+=`<div class="cw-sec">Theme</div><div class="cw-themes">${Object.entries(THEMES).map(([k,t])=>`<button class="cw-theme${cfg.theme===k?' on':''}" data-theme="${k}"><i><b style="background:${(t.sw||t).chrome}"></b><b style="background:${(t.sw||t).panel}"></b><b style="background:${(t.sw||t).panel2}"></b><b style="background:${cfg.accent};flex:.5"></b></i>${t.name}</button>`).join('')}</div>${festiveRow}`;
    h+=`<div class="cw-sec">Colors</div>`;
    h+=row('Accent',`${col('accent')}<div class="cw-dots">${ACCENTS.map(a=>`<button class="cw-dot${cfg.accent===a?' on':''}" data-acc="${a}" style="background:${a}" title="${a}" aria-label="Accent ${a}"></button>`).join('')}</div>`);
    h+=row('Selection',`${col('hi')}<div class="cw-dots">${['#ff8a2b','#f2c94c','#27c281','#18b6c9','#e0457b','#ffffff'].map(a=>`<button class="cw-dot${cfg.hi===a?' on':''}" data-hi="${a}" style="background:${a}" title="${a}" aria-label="Selection ${a}"></button>`).join('')}</div>`);
    h+=`<div class="cw-sec">Interface</div>`;
    h+=row('Scale',rng('scale',70,160,5,'%'));
    h+=row('Font',`<select data-k="font">${Object.entries(FONTS).map(([k,f])=>`<option value="${k}" ${cfg.font===k?'selected':''}>${f[0]==='system-ui'?'System':f[0]}</option>`).join('')}</select>`);
    h+=row('Corners',rng('radius',0,16,1,'px'));
    h+=`<div class="cw-hint">Scale changes menus, panels and buttons. Your image is never resized.</div>`;
  }else if(tab==='layout'){
    h+=`<div class="cw-sec">Arrangement</div>`;
    h+=row('Side panel',seg('sideLeft',[[false,'Right','panel-right-close'],[true,'Left','panel-right-open']]));
    h+=row('Tool bar',seg('dockTop',[[false,'Bottom','arrow-down'],[true,'Top','arrow-up']]));
    h+=`<div class="cw-sec">Sizes</div>`;
    h+=row('Panel width',rng('sideW',200,900,10,'px'));
    h+=row('Tool buttons',rng('toolSize',24,60,2,'px'));
    h+=row('Timeline height',rng('tlH',150,700,10,'px'));
    h+=row('Layer thumbnails',rng('layerThumb',24,96,4,'px'));
    h+=`<div class="cw-hint">You can also drag the panel edge and the top of the timeline. Double-click a drag edge to reset it. Dialogs and the transform panel resize from their bottom-right corner.</div>`;
    h+=`<div class="cw-sec">Show</div>`;
    h+=chk('layersDock','Layers always in the lower half of the side panel')+chk('showOptions','Tool options bar')+chk('showStatus','Status bar')+chk('showTabLabels','Panel tab labels')+chk('showSearch','Tool search box')+chk('showChips','Color chips in the tool bar')+chk('showLogo','Logo name');
  }else if(tab==='panels'){
    h+=`<div class="cw-sec">Side panel tabs</div><div class="cw-hint">Reorder the tabs, or hide ones you don't use.</div>`+orderList('tabs');
  }else if(tab==='tools'){
    h+=`<div class="cw-sec">Tool bar</div><div class="cw-hint">Reorder tools or hide them. Hidden tools still work from their keyboard shortcuts.</div>`+orderList('tools');
  }else if(tab==='canvas'){
    h+=`<div class="cw-sec">Workspace</div>`;
    h+=row('Background',`${col('viewColor')}<button class="cw-mini" data-clear="viewColor" title="Use the theme color" aria-label="Use theme color">${ico('rotate-ccw')}</button>`);
    h+=chk('dotGrid','Dot grid behind the canvas')+chk('stageShadow','Drop shadow under the canvas');
    h+=`<div class="cw-sec">Transparency checkerboard</div>`;
    h+=row('Square size',rng('checkSize',4,64,2,'px'));
    h+=row('Colors',`${col('checkA')}${col('checkB')}<button class="cw-mini" data-checkpreset="dark" title="Dark" aria-label="Dark checkerboard">${ico('circle')}</button><button class="cw-mini" data-checkpreset="light" title="Light" aria-label="Light checkerboard">${ico('sun-medium')}</button>`);
  }else if(tab==='share'){
    h+=`<div class="cw-sec">Export</div><div class="cw-hint">Copy this text to keep your setup or move it to another browser.</div><textarea id="cwOut" readonly>${esc(JSON.stringify(cfg))}</textarea>`;
    h+=`<div class="cw-sec">Import</div><div class="cw-hint">Paste settings text here, then press Apply.</div><textarea id="cwIn" placeholder='{"theme":"midnight", …}'></textarea>
      <div class="cw-row" style="justify-content:flex-end"><button class="cw-mini" id="cwApplyIn" style="width:auto;padding:0 12px;border-color:var(--line2);color:var(--txt)">${ico('check')}&nbsp;Apply</button></div>`;
  }
  const body=win.querySelector('.cw-body');const keep=body.scrollTop;body.innerHTML=h;body.scrollTop=keep;
  wire();
}
function wire(){
  const q=(s)=>[...win.querySelectorAll(s)];
  q('.cw-tabs button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;win.querySelector('.cw-body').scrollTop=0;render()});
  q('[data-theme]').forEach(b=>b.onclick=()=>{set('theme',b.dataset.theme);render()});
  {const sn=document.getElementById('cwSnow');if(sn)sn.onchange=()=>{set('snow',sn.checked)}}
  q('[data-acc]').forEach(b=>b.onclick=()=>{set('accent',b.dataset.acc);render()});
  q('[data-hi]').forEach(b=>b.onclick=()=>{set('hi',b.dataset.hi);render()});
  q('input[type=range][data-k]').forEach(i=>{
    i.oninput=()=>{const k=i.dataset.k;cfg[k]=+i.value;const v=win.querySelector(`[data-v="${k}"]`);if(v)v.textContent=i.value+(k==='scale'?'%':'px');apply()};
    i.onchange=()=>save();
  });
  q('input[type=color][data-k]').forEach(i=>{i.oninput=()=>{cfg[i.dataset.k]=i.value;apply()};i.onchange=()=>{save();render()}});
  q('input[type=checkbox][data-k]').forEach(i=>i.onchange=()=>set(i.dataset.k,i.checked));
  q('select[data-k]').forEach(s=>s.onchange=()=>set(s.dataset.k,s.value));
  q('[data-seg]').forEach(b=>b.onclick=()=>{const v=b.dataset.val;set(b.dataset.seg,v==='true'?true:v==='false'?false:v);render()});
  q('[data-clear]').forEach(b=>b.onclick=()=>{set(b.dataset.clear,'');render()});
  q('[data-checkpreset]').forEach(b=>b.onclick=()=>{const d=b.dataset.checkpreset==='light';cfg.checkA=d?'#ffffff':'#2f2f36';cfg.checkB=d?'#d9d9de':'#24242a';save();apply();render()});
  q('[data-vis]').forEach(b=>b.onclick=()=>{
    const [kind,id]=b.dataset.vis.split(':');const key=kind==='tabs'?'hiddenTabs':'hiddenTools';
    const arr=cfg[key];const i=arr.indexOf(id);
    if(i>=0)arr.splice(i,1);else{
      const total=(kind==='tabs'?TABS:TOOLS).length;
      if(arr.length>=total-1){toast('Keep at least one visible');return}
      arr.push(id);
    }
    save();apply();render();
  });
  q('[data-mv]').forEach(b=>b.onclick=()=>{
    const [kind,i,d]=b.dataset.mv.split(':');const a=cfg[kind],x=+i,y=x+(+d);if(y<0||y>=a.length)return;
    [a[x],a[y]]=[a[y],a[x]];save();apply();render();
    try{win.querySelector(`[data-mv="${kind}:${y}:${d}"]`)?.focus()}catch(e){}
  });
  const ap=win.querySelector('#cwApplyIn');
  if(ap)ap.onclick=()=>{
    try{const o=JSON.parse(win.querySelector('#cwIn').value);if(!o||typeof o!=='object')throw 0;
      const clean={};for(const k of Object.keys(DEF))if(k in o)clean[k]=o[k];
      localStorage.setItem(KEY,JSON.stringify(Object.assign({},cfg,clean)));cfg=load();apply();render();toast('Settings imported')}
    catch(e){toast('That text isn’t valid settings')}
  };
}

/* ---------------- boot ---------------- */
function boot(){
  injectStyles();
  apply();
  sidebarHandle();
  watchTimeline();
  // top-bar button
  const qa=document.getElementById('quickActionsEl');
  if(qa&&!document.getElementById('customizeBtn')){
    const b=document.createElement('button');b.className='pill icBtn';b.id='customizeBtn';b.title='Customize the look and layout';
    b.innerHTML=ico('sliders-horizontal')+'<span>Customize</span>';b.onclick=()=>{if(win&&!win.hidden)closeWin();else openWin()};
    qa.insertBefore(b,qa.firstChild);
  }
  // modal: forget a size the user dragged when a new dialog opens
  try{
    const box=document.getElementById('modalBoxEl');
    new MutationObserver(()=>{box.style.width='';box.style.height=''}).observe(box,{childList:true});
  }catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
function holiday(){if(cfg.theme==='christmas'){set('theme',cfg.prevTheme&&THEMES[cfg.prevTheme]&&cfg.prevTheme!=='christmas'?cfg.prevTheme:'graphite')}else{cfg.prevTheme=cfg.theme;set('theme','christmas');try{window.SupCore.toast('Merry Christmas! Switch back any time: View › Holiday theme')}catch(e){}}}
setTimeout(()=>{try{const M=window.SupUI.MENUS,v=M.find(m=>m.label==='View');if(v&&!v.items.some(i=>i.label==='Holiday theme'))v.items.splice(2,0,{label:'Holiday theme',fn:holiday});window.SupUI.buildMenus()}catch(e){}},120);
window.SupCustom={holiday,open:openWin,close:closeWin,get:()=>JSON.parse(JSON.stringify(cfg)),set,reset,apply};
})();
