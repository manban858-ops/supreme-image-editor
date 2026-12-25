/* Supreme Preferences: one dialog replacing the scattered settings modals.
   Sections: General / Interface / Tools / History / File Handling / Export /
   Performance / Canvas. Stored in localStorage 'supPrefs', applied at boot
   and live on OK. Edit > Preferences… (also reroutes the old View > Zoom
   speed… and Edit > Delete warnings… entries). */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup;
const T=(s)=>{try{return window.SupI18n?window.SupI18n.T(s):s}catch(e){return s}};
const DEFAULTS={
  lang:'en', uiScale:'normal', tooltips:true, showHints:false, fitCanvas:true, pasteTo:'new',
  canvasColor:'default', canvasCustom:'#282828',
  zoomSpeed:1, zoomWheel:'auto', brushSize:40, brushSmooth:35, brushSmoothOn:true,  lassoSmooth:45, lassoSmoothOn:true, lassoDensity:35, feather:0,
  maxHist:60, memCapMB:450, momentsPerHour:10, keepMoments:30,
  autosave:true, warnReset:false,
  exportFormat:'image/png', exportQuality:92, exportScale:100,
  newW:1600, newH:1000, newBg:'#ffffff',
};
const SECTIONS=['General','Interface','Tools','History','File Handling','Export','Performance','Canvas'];
function getPrefs(){
  let p={};try{p=JSON.parse(localStorage.getItem('supPrefs')||'{}')}catch(e){p={}}
  return Object.assign({},DEFAULTS,p);
}
function setPrefs(p){try{localStorage.setItem('supPrefs',JSON.stringify(p))}catch(e){}}
function applyPrefs(){{const q=getPrefs();if(q.keys&&window.SupKeyset&&(q.keys==='ps')!==window.SupKeyset.on)window.SupKeyset.set(q.keys,true)}
  const p=getPrefs();
  try{
    S().zoomSpeed=Math.max(0.25,Math.min(3,+p.zoomSpeed||1));
    S().zoomWheel=['ctrl','shift','alt'].includes(p.zoomWheel)?p.zoomWheel:'auto';
    S().maxHist=Math.max(4,Math.min(200,+p.maxHist||30));
    S().brush.size=Math.max(1,+p.brushSize||40);
    S().brushSmooth=Math.max(0,Math.min(100,Number.isFinite(+p.brushSmooth)&&p.brushSmooth!==''?+p.brushSmooth:35));
    S().brushSmoothOn=p.brushSmoothOn!==false;
    S().lassoSmooth=Math.max(0,Math.min(100,Number.isFinite(+p.lassoSmooth)&&p.lassoSmooth!==''?+p.lassoSmooth:45));
    S().lassoSmoothOn=p.lassoSmoothOn!==false;
    if(p.lassoDensity!=null)S().lassoDensity=Math.max(0,Math.min(100,+p.lassoDensity));
    if(window.SupI18n)window.SupI18n.setLang(p.lang||'en');
    if(!window.SupCustom)document.body.style.zoom=(p.uiScale==='large')?1.15:1;
    document.body.classList.toggle('no-tips',!p.tooltips);
    S().showHints=p.showHints===true;
    S().fitCanvasToImage=p.fitCanvas!==false;S().pasteOnto=p.pasteTo==='onto';
    const vp=document.querySelector('#viewPortEl');
    if(vp){
      vp.style.background='';
      vp.style.backgroundImage='';
      if(p.canvasColor==='checker'){vp.style.background='#2a2a2e';vp.style.backgroundImage='repeating-conic-gradient(#3a3a40 0% 25%, #2a2a2e 0% 50%)';vp.style.backgroundSize='24px 24px'}
      else if(p.canvasColor==='custom'){vp.style.background=p.canvasCustom||'#282828'}
    }
  }catch(e){}
}
/* one setting: what it is, a line about it, its control */
function row(label,inner,hint){return `<div class="pfR"><div><b>${label}</b>${hint?`<small>${hint}</small>`:''}</div><span>${inner}</span></div>`}
function num(id,val,min,max,unit){const n=`<input type="number" id="${id}" value="${val}" min="${min}" max="${max}" step="1">`;return `<span class="wnU">${n}${unit?`<i>${unit}</i>`:''}</span>`}
function sel(id,opts,val){return `<select id="${id}">${opts.map(o=>`<option value="${o[0]}"${o[0]===val?' selected':''}>${o[1]}</option>`).join('')}</select>`}
function sw(id,on,label){return `<input type="checkbox" class="wnSw" id="${id}" aria-label="${label}" title="${label}" ${on?'checked':''}>`}
function swRow(label,id,on,hint){return `<label class="pfR"><div><b>${label}</b><small>${hint}</small></div><span>${sw(id,on,label)}</span></label>`}
function sectionBody(sec,p){
  const L=window.SupI18n?window.SupI18n.NAMES:{en:'English'},list=(...r)=>'<div class="wnL">'+r.join('')+'</div>';
  if(sec==='General')return (window.SupNoAI?window.SupNoAI.row():'')+list(row(T('Language'),sel('pfLang',Object.keys(L).map(k=>[k,L[k]]),p.lang),'Menus and buttons'),
    row('Keyboard shortcuts',sel('pfKeys',[['own','Supreme'],['ps','Like Photoshop']],window.SupKeyset&&window.SupKeyset.on?'ps':'own'),'Change single ones in Edit › Keyboard shortcuts…'),
    row(T('UI scale'),`<button type="button" class="btn" id="pfCust">Customize…</button>`,'Size, colors and fonts of the editor'),
    swRow(T('Tooltips'),'pfTips',p.tooltips,'Names and shortcuts when you point at something'),
    swRow('Tool hints','pfHints',p.showHints===true,'Pop up how-to tips when using tools'))
    +'<div class="wnH">Pictures you add</div>'+list(swRow('Resize the canvas to fit','pfFitCanvas',p.fitCanvas!==false,'Small images are enlarged first'),
    row('Pasted pictures',sel('pfPasteTo',[['new','Get a layer of their own'],['onto','Go onto the layer you are on']],p.pasteTo==='onto'?'onto':'new')));
  if(sec==='Interface')return list(row(T('Canvas color'),sel('pfCanvas',[['default','Default dark'],['checker','Checkerboard'],['custom','Custom color…']],p.canvasColor),'The area around the page'),
    row('Custom color',`<input type="color" id="pfCanvasC" value="${p.canvasCustom}">`))
    +'<div class="wnH">Zooming</div>'+list(row(T('Zoom speed'),`<input type="range" id="pfZoom" min="0.25" max="3" step="0.05" value="${p.zoomSpeed}"><b id="pfZoomV" class="wnNum">${(+p.zoomSpeed).toFixed(2)}×</b>`),
    row(T('Mouse zoom key'),sel('pfZoomWheel',[['auto','Mouse wheel (touchpad scrolls)'],['alt','Alt + wheel'],['ctrl','Ctrl/⌘ + wheel'],['shift','Shift + wheel']],p.zoomWheel||'auto')));
  if(sec==='Tools')return '<div class="wnH">Brush</div>'+list(row('Brush size',num('pfBrush',p.brushSize,1,400,'px'),'When the editor starts'),
    row('Brush smoothing',num('pfBSm',p.brushSmooth,0,100,'%')+sw('pfBSmOn',p.brushSmoothOn,'Brush smoothing on'),'Steadies a shaky hand'))
    +'<div class="wnH">Selections</div>'+list(row('Lasso smoothing',num('pfLSm',p.lassoSmooth,0,100,'%')+sw('pfLSmOn',p.lassoSmoothOn,'Lasso smoothing on')),
    row('Lasso density',num('pfLDen',p.lassoDensity==null?35:p.lassoDensity,0,100,'%'),'How many points you can edit afterwards'),
    row('Default feather',num('pfFeather',p.feather,0,40,'px'),'Soft edge of new selections'));
  if(sec==='History')return list(row('Undo steps',num('pfHist',p.maxHist,4,200)),
    row('Memory cap',num('pfMem',p.memCapMB,50,4000,'MB'),'The oldest steps go first when it is full'))
    +'<div class="wnH">Backups</div>'+list(row('Backup moments per hour',num('pfMoments',p.momentsPerHour==null?10:p.momentsPerHour,0,60),'0 turns them off, 10 is one about every 6 minutes'),
    row('Keep moments',num('pfKeep',p.keepMoments==null?30:p.keepMoments,5,200),'File › Autosaves… shows them'));
  if(sec==='File Handling')return list(swRow('Autosave snapshots','pfAuto',p.autosave,'Backup moments and a copy to recover after a crash'),
    row('Delete warnings',`<button type="button" class="btn" id="pfWarnReset">Reset all warnings</button>`,'Every question you switched off is asked again'));
  if(sec==='Export')return list(row(T('Format'),sel('pfFmt',[['image/png','PNG'],['image/jpeg','JPEG'],['image/webp','WebP']].filter(x=>x[1]!=='WebP'||!window.SupCore||SupCore.canWebP()),p.exportFormat),'What File › Export… starts with'),
    row(T('Quality'),num('pfQ',p.exportQuality,1,100,'%'),'JPEG and WebP only'),
    row(T('Scale'),num('pfScale',p.exportScale,1,800,'%')));
  if(sec==='Performance')return list(row('History memory',num('pfMem2',p.memCapMB,50,4000,'MB'),'All undo steps together. The oldest go first. Lower it on a computer with little memory'));
  if(sec==='Canvas')return list(row('Default width',num('pfNW',p.newW,8,8192,'px'),'A new page starts with this size'),
    row('Default height',num('pfNH',p.newH,8,8192,'px')),
    row('Default fill',sel('pfNBg',[['#ffffff','White'],['#000000','Black'],['transparent','Transparent']],p.newBg)));
  return '';
}
function readSection(sec,p){
  const g=id=>{const el=document.querySelector('#'+id);return el};
  const num=id=>{const el=g(id);return el?+el.value:null};
  if(sec==='General'){p.lang=g('pfLang').value;const ks=g('pfKeys');if(ks)p.keys=ks.value==='ps'?'ps':'own';p.tooltips=g('pfTips').checked;const h=g('pfHints');if(h)p.showHints=h.checked;const fc=g('pfFitCanvas');if(fc)p.fitCanvas=fc.checked;const pt=g('pfPasteTo');if(pt)p.pasteTo=pt.value==='onto'?'onto':'new'}
  else if(sec==='Interface'){p.canvasColor=g('pfCanvas').value;p.canvasCustom=g('pfCanvasC').value;const z=g('pfZoom');if(z)p.zoomSpeed=+z.value;const zw=g('pfZoomWheel');if(zw)p.zoomWheel=zw.value}
  else if(sec==='Tools'){const a=num('pfBrush');if(a!=null)p.brushSize=a;const b=num('pfBSm');if(b!=null)p.brushSmooth=b;p.brushSmoothOn=g('pfBSmOn').checked;const c=num('pfLSm');if(c!=null)p.lassoSmooth=c;p.lassoSmoothOn=g('pfLSmOn').checked;const ld=num('pfLDen');if(ld!=null)p.lassoDensity=ld;const f=num('pfFeather');if(f!=null)p.feather=f}
  else if(sec==='History'){const a=num('pfHist');if(a!=null)p.maxHist=a;const m=num('pfMem');if(m!=null)p.memCapMB=m;const mo=num('pfMoments');if(mo!=null)p.momentsPerHour=mo;const k=num('pfKeep');if(k!=null)p.keepMoments=k}
  else if(sec==='File Handling'){p.autosave=g('pfAuto').checked}
  else if(sec==='Export'){p.exportFormat=g('pfFmt').value;const q=num('pfQ');if(q!=null)p.exportQuality=q;const s=num('pfScale');if(s!=null)p.exportScale=s}
  else if(sec==='Performance'){const m=num('pfMem2');if(m!=null)p.memCapMB=m}
  else if(sec==='Canvas'){const w=num('pfNW');if(w!=null)p.newW=w;const h=num('pfNH');if(h!=null)p.newH=h;p.newBg=g('pfNBg').value}
  return p;
}
let curSec='General';
// The dialog shell lives in supreme-ui (openModal access); SupUI.openPreferences
// renders sectionBody()/readSection() below into the real modal.
window.SupPrefs={getPrefs,setPrefs,applyPrefs,sectionBody,readSection,SECTIONS,
  get curSec(){return curSec}, set curSec(v){curSec=v}};
})();
