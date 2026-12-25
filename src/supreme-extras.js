/* Supreme extras: workflow wins that don't belong to one panel.
   - Paste a colour code (#9C3E35, 9C3E35, #abc, rgb(…), hsl(…)) anywhere → brush colour
   - Image palette: extract the main colours of the picture (Color panel)
   - Before / after: drag a divider across the canvas to compare with the original
   Exposes window.SupExtras = {setFore, extractPalette, toggleSplit}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const ico=(n)=>window.ico?window.ico(n):'';
const typing=(t)=>t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable);
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------- colours ---------------- */
const probe=document.createElement('canvas').getContext('2d');
function parseColor(txt){
  const t=String(txt||'').trim();
  if(!t||t.length>48)return null;
  let css=null;
  if(/^#?[0-9a-f]{6}$/i.test(t))css='#'+t.replace('#','');
  else if(/^#[0-9a-f]{3}$/i.test(t))css=t;
  else if(/^(rgb|rgba|hsl|hsla)\(\s*[-\d.%\s,\/deg]+\)$/i.test(t))css=t;
  if(!css)return null;
  probe.fillStyle='#010203';probe.fillStyle=css;
  const v=probe.fillStyle;
  if(v==='#010203'&&!/^#?010203$/i.test(t))return null;
  if(v[0]==='#')return v.toLowerCase();
  const m=/rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v);if(!m)return null;
  return '#'+[m[1],m[2],m[3]].map(n=>(+n).toString(16).padStart(2,'0')).join('');
}
function setFore(hex,back){
  try{
    if(back){S().back=hex;const b=document.getElementById('backColorInput');if(b)b.value=hex;const tb=document.getElementById('toolBackColorEl');if(tb)tb.value=hex}
    else{
      S().fore=hex;
      for(const id of ['foreColorInput','toolForeColorEl','optFore','tCol']){const el=document.getElementById(id);if(el&&el.type==='color')el.value=hex}
      const hx=document.getElementById('hexInput');if(hx)hx.value=hex;
    }
    window.SupUI&&window.SupUI.syncColorUI&&window.SupUI.syncColorUI();
    window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector();
  }catch(e){}
}
window.addEventListener('paste',(e)=>{
  if(typing(e.target))return;
  let txt='';try{txt=e.clipboardData.getData('text/plain')}catch(err){}
  const hex=parseColor(txt);if(!hex)return;
  e.preventDefault();e.stopImmediatePropagation();
  setFore(hex,e.altKey);
  toastSwatch(hex);
},true);
function toastSwatch(hex){
  const t=document.getElementById('toastEl');
  toast('Brush color '+hex.toUpperCase());
  try{if(t){t.insertAdjacentHTML('afterbegin',`<i style="display:inline-block;width:12px;height:12px;background:${hex};margin-right:8px;vertical-align:-1px;box-shadow:0 0 0 1px #fff6"></i>`)}}catch(e){}
}

/* ---------------- image palette (median cut) ---------------- */
function extractPalette(n){
  n=n||8;
  const flat=C().getFlatCanvas();const k=Math.min(1,140/Math.max(flat.width,flat.height));
  const w=Math.max(1,Math.round(flat.width*k)),h=Math.max(1,Math.round(flat.height*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(flat,0,0,w,h);const d=g.getImageData(0,0,w,h).data;
  const px=[];for(let i=0;i<d.length;i+=4){if(d[i+3]>200)px.push([d[i],d[i+1],d[i+2]])}
  if(!px.length)return [];
  let boxes=[px];
  while(boxes.length<n){
    let bi=-1,best=-1,ax=0;
    boxes.forEach((b,i)=>{if(b.length<2)return;for(let a=0;a<3;a++){let lo=255,hi=0;for(const p of b){if(p[a]<lo)lo=p[a];if(p[a]>hi)hi=p[a]}const r=(hi-lo)*Math.sqrt(b.length);if(r>best){best=r;bi=i;ax=a}}});
    if(bi<0)break;
    const b=boxes[bi].sort((p,q)=>p[ax]-q[ax]),mid=b.length>>1;
    boxes.splice(bi,1,b.slice(0,mid),b.slice(mid));
  }
  let cents=boxes.filter(b=>b.length).map(b=>{const s=[0,0,0];for(const p of b){s[0]+=p[0];s[1]+=p[1];s[2]+=p[2]}return s.map(v=>v/b.length)});
  // refine with a few k-means passes so colours snap to real regions, not blends
  let counts=[];
  for(let it=0;it<8;it++){
    const sum=cents.map(()=>[0,0,0]);counts=cents.map(()=>0);
    for(const p of px){let bi=0,bd=1e9;for(let i=0;i<cents.length;i++){const c=cents[i],dd=(p[0]-c[0])**2+(p[1]-c[1])**2+(p[2]-c[2])**2;if(dd<bd){bd=dd;bi=i}}sum[bi][0]+=p[0];sum[bi][1]+=p[1];sum[bi][2]+=p[2];counts[bi]++}
    cents=cents.map((c,i)=>counts[i]?sum[i].map(v=>v/counts[i]):c);
  }
  // merge near-duplicates
  const cols=[];cents.forEach((c,i)=>{if(!counts[i])return;const r=c.map(Math.round);const d=cols.find(o=>Math.hypot(o.rgb[0]-r[0],o.rgb[1]-r[1],o.rgb[2]-r[2])<12);if(d)d.n+=counts[i];else cols.push({rgb:r,n:counts[i]})});
  cols.sort((a,b)=>(.299*a.rgb[0]+.587*a.rgb[1]+.114*a.rgb[2])-(.299*b.rgb[0]+.587*b.rgb[1]+.114*b.rgb[2]));
  return cols.map(c=>({hex:'#'+c.rgb.map(v=>v.toString(16).padStart(2,'0')).join(''),share:c.n/px.length}));
}
function paletteCard(){
  const pane=document.getElementById('colorPaneEl');if(!pane||document.getElementById('imgPalCard'))return;
  const card=document.createElement('div');card.className='card';card.id='imgPalCard';
  card.innerHTML=`<b>Image palette</b><div class="row" style="gap:6px"><button class="iconBtn icBtn" id="imgPalBtn">${ico('pipette')}<span>Extract from image</span></button><button class="iconBtn icBtn" id="imgPalCopy" title="Copy all codes" style="display:none">${ico('copy')}<span>Copy</span></button></div>
    <div class="imgPal" id="imgPal" aria-label="Colors found in the image"></div>
    <div style="color:var(--dim);font-size:11px;margin-top:6px">Click a color for the brush · Alt-click sets the background color · paste any color code (Ctrl+V) to use it</div>`;
  pane.appendChild(card);
  const out=card.querySelector('#imgPal'),cp=card.querySelector('#imgPalCopy');
  let last=[];
  card.querySelector('#imgPalBtn').onclick=()=>{
    last=extractPalette(8);
    out.innerHTML=last.map(c=>`<button style="background:${c.hex}" data-hex="${c.hex}" title="${c.hex.toUpperCase()} · ${Math.round(c.share*100)}% of the image" aria-label="Use ${c.hex}"><span>${c.hex.toUpperCase()}</span></button>`).join('');
    cp.style.display=last.length?'':'none';
  };
  out.addEventListener('click',(e)=>{const b=e.target.closest('button[data-hex]');if(!b)return;setFore(b.dataset.hex,e.altKey);toast((e.altKey?'Background ':'Brush ')+'color '+b.dataset.hex.toUpperCase())});
  cp.onclick=async()=>{try{await navigator.clipboard.writeText(last.map(c=>c.hex.toUpperCase()).join(' '));toast('Copied '+last.length+' colors')}catch(e){toast('Copy failed')}};
}

/* ---------------- before / after split ---------------- */
let split=null;
function toggleSplit(){
  if(split){split.wrap.remove();split=null;toast('Before / after off');return false}
  const st=S();const h=(st.history||[]).find(x=>x.docW===st.docW&&x.docH===st.docH&&x.layers);
  if(!h){toast('Nothing to compare yet — make an edit first');return false}
  const c=document.createElement('canvas');c.width=st.docW;c.height=st.docH;
  try{C().drawList(c.getContext('2d'),C().layersOf(h))}catch(e){toast('Could not build the before image');return false}
  const stage=document.getElementById('stageEl');if(!stage)return false;
  const wrap=document.createElement('div');wrap.className='splitWrap';
  wrap.innerHTML=`<canvas aria-hidden="true"></canvas><div class="splitLine"><button class="splitKnob" title="Drag to compare · double-click to close" aria-label="Before and after divider">${ico('columns-2')}</button></div><span class="splitTag l">Before</span><span class="splitTag r">After</span>`;
  wrap.querySelector('canvas').replaceWith(c);c.className='splitBefore';
  stage.appendChild(wrap);
  split={wrap,c,x:50};
  const set=(pct)=>{split.x=Math.max(0,Math.min(100,pct));c.style.clipPath=`inset(0 ${100-split.x}% 0 0)`;wrap.querySelector('.splitLine').style.left=split.x+'%'};
  set(50);
  const knob=wrap.querySelector('.splitKnob');
  knob.addEventListener('pointerdown',(e)=>{
    e.preventDefault();e.stopPropagation();try{knob.setPointerCapture(e.pointerId)}catch(err){}
    const mv=(ev)=>{const r=stage.getBoundingClientRect();set((ev.clientX-r.left)/r.width*100)};
    const up=()=>{knob.removeEventListener('pointermove',mv);knob.removeEventListener('pointerup',up)};
    knob.addEventListener('pointermove',mv);knob.addEventListener('pointerup',up);
  });
  knob.addEventListener('dblclick',()=>toggleSplit());
  knob.addEventListener('keydown',(e)=>{if(e.key==='ArrowLeft'){e.preventDefault();set(split.x-2)}else if(e.key==='ArrowRight'){e.preventDefault();set(split.x+2)}else if(e.key==='Escape'){toggleSplit()}e.stopPropagation()});
  supHint('Before / after — drag the divider');
  return true;
}

/* ---------------- styles + menu wiring ---------------- */
function styles(){
  const st=document.createElement('style');
  st.textContent=`
.imgPal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;margin-top:8px}
.imgPal button{height:38px;border:0;cursor:pointer;position:relative;box-shadow:inset 0 0 0 1px #0005;border-radius:var(--rad,0)}
.imgPal button span{position:absolute;left:3px;bottom:2px;font-size:9px;font-weight:700;color:#fff;text-shadow:0 1px 2px #000;opacity:0;transition:opacity .1s}
.imgPal button:hover span,.imgPal button:focus-visible span{opacity:1}
.splitWrap{position:absolute;inset:0;pointer-events:none;z-index:4}
.splitBefore{position:absolute;inset:0;width:100%;height:100%;display:block}
.splitLine{position:absolute;top:0;bottom:0;width:0;border-left:2px solid #fff;box-shadow:0 0 0 1px #0007;transform:translateX(-1px)}
.splitKnob{pointer-events:auto;position:absolute;top:50%;left:0;transform:translate(-50%,-50%);width:36px;height:36px;border-radius:50%;border:2px solid #fff;background:var(--acc,#3d7bff);color:#fff;cursor:ew-resize;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 16px #000a;touch-action:none}
.splitKnob .ic{width:18px;height:18px}
.splitTag{position:absolute;top:10px;background:#000b;color:#fff;font:600 11px/1 var(--ui-font,Inter,sans-serif);padding:5px 8px;letter-spacing:.4px}
.splitTag.l{left:10px}.splitTag.r{right:10px}`;
  document.head.appendChild(st);
}
function wireMenus(){
  try{
    const M=window.SupUI&&window.SupUI.MENUS;if(!M)return;
    const view=M.find(m=>m.label==='View');
    if(view&&!view.items.some(i=>i.label==='Before / after'))view.items.splice(3,0,{label:'Before / after',key:'',fn:()=>toggleSplit()});
  }catch(e){}
  try{window.SupPalette&&window.SupPalette.register({id:'x:pal',name:'Extract palette from image',path:'Color',icon:'palette',run:()=>{const b=document.querySelector('#sideTabsEl [data-pane=colorPaneEl]');b&&b.click();setTimeout(()=>{const x=document.getElementById('imgPalBtn');x&&x.click()},50)}})}catch(e){}
}
function boot(){styles();paletteCard();wireMenus()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupExtras={setFore,extractPalette,toggleSplit,parseColor};
})();
