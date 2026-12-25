/* Supreme brush extras: symmetry painting, brush presets, and the spot-healing helper.
   - Symmetry (brush + eraser): mirror left/right, top/bottom, four-way, or radial (2–32 spokes)
     around the canvas centre, with a guide drawn over the canvas.
   - Presets: built-in brushes plus your own saved ones (kept in this browser).
   Exposes window.SupBrushX = {optionsHTML, wire, points, updateGuide, presets}. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore;
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function sym(){const s=S();if(!s.sym)s.sym={mode:'off',n:6};return s.sym}

/* ---------- symmetry ---------- */
// mirrored copies of a doc-space point (always includes the point itself)
function points(x,y){const P=mirrored(x,y);return window.SupWrap&&window.SupWrap.on()?window.SupWrap.copies(P):P}
function mirrored(x,y){
  const m=sym();if(!m||m.mode==='off')return [[x,y]];
  const cx=S().docW/2,cy=S().docH/2,out=[[x,y]];
  if(m.mode==='v'||m.mode==='vh')out.push([2*cx-x,y]);
  if(m.mode==='h'||m.mode==='vh')out.push([x,2*cy-y]);
  if(m.mode==='vh')out.push([2*cx-x,2*cy-y]);
  if(m.mode==='radial'){
    const n=Math.max(2,Math.min(32,m.n|0||6)),dx=x-cx,dy=y-cy;
    for(let i=1;i<n;i++){const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);out.push([cx+dx*c-dy*s,cy+dx*s+dy*c])}
  }
  return out;
}
let guide=null;
function updateGuide(){
  const t=S().tool,m=sym(),on=m.mode!=='off'&&(t==='brush'||t==='eraser');
  const stage=document.getElementById('stageEl');if(!stage)return;
  if(!on){if(guide){guide.remove();guide=null}return}
  if(!guide){guide=document.createElementNS('http://www.w3.org/2000/svg','svg');guide.setAttribute('class','symGuide');guide.setAttribute('aria-hidden','true');stage.appendChild(guide)}
  const W=S().docW,H=S().docH,cx=W/2,cy=H/2;
  guide.setAttribute('viewBox',`0 0 ${W} ${H}`);guide.setAttribute('preserveAspectRatio','none');
  let l=[];
  if(m.mode==='v'||m.mode==='vh')l.push([cx,0,cx,H]);
  if(m.mode==='h'||m.mode==='vh')l.push([0,cy,W,cy]);
  if(m.mode==='radial'){const n=Math.max(2,Math.min(32,m.n|0||6)),R=Math.hypot(W,H);for(let i=0;i<n;i++){const a=-Math.PI/2+i*2*Math.PI/n;l.push([cx,cy,cx+Math.cos(a)*R,cy+Math.sin(a)*R])}}
  guide.innerHTML=l.map(([a,b,c,d])=>`<line x1="${a}" y1="${b}" x2="${c}" y2="${d}" vector-effect="non-scaling-stroke"/>`).join('')+`<circle cx="${cx}" cy="${cy}" r="1" vector-effect="non-scaling-stroke"/>`;
}

/* ---------- brush tips ----------
   round (default, handled by the tools), chalk, pencil (grain), watercolor, and
   'custom' — a tip made from your own picture. Each textured tip keeps a few random
   variants so strokes don't repeat a pattern; they're drawn at a random angle. */
const tipCache=new Map();
function rnd(seed){let t=seed+0x6D2B79F5;return()=>{t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function makeTip(kind,size,color,v){
  const pad=2,dim=Math.max(3,Math.ceil(size)+pad*2),m=dim/2,r=size/2;
  const c=document.createElement('canvas');c.width=c.height=dim;const g=c.getContext('2d');
  const R=rnd(v*977+Math.round(size)*31+kind.length);
  if(kind==='custom'||kind.startsWith('t:')){
    const src=kind==='custom'?customTip():(tips.get(kind.slice(2))||{}).canvas;if(!src)return null;
    const k=size/Math.max(src.width,src.height);g.drawImage(src,m-src.width*k/2,m-src.height*k/2,src.width*k,src.height*k);
    g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,dim,dim);
    return {c,m,rotate:false};
  }
  g.fillStyle=color;
  if(kind==='chalk'){ // broken, dry edge: many small specks inside the circle
    const n=Math.max(30,Math.round(r*r*1.6));
    for(let i=0;i<n;i++){const a=R()*Math.PI*2,d=Math.sqrt(R())*r,s=Math.max(0.6,r*0.09*(0.5+R()));g.globalAlpha=0.35+R()*0.65;g.fillRect(m+Math.cos(a)*d-s/2,m+Math.sin(a)*d-s/2,s,s)}
    return {c,m,rotate:true,alpha:0.85};
  }
  if(kind==='pencil'){ // graphite grain: dense fine dots, hard edge
    const n=Math.max(20,Math.round(r*r*3));
    for(let i=0;i<n;i++){const a=R()*Math.PI*2,d=Math.sqrt(R())*r;g.globalAlpha=0.25+R()*0.6;g.fillRect(m+Math.cos(a)*d,m+Math.sin(a)*d,Math.max(0.6,r*0.06),Math.max(0.6,r*0.06))}
    return {c,m,rotate:true,alpha:0.9};
  }
  if(kind==='water'){ // pale centre, darker irregular rim (pigment pooling)
    g.beginPath();const pts=24;for(let i=0;i<=pts;i++){const a=i/pts*Math.PI*2,rr=r*(0.82+R()*0.18);const x=m+Math.cos(a)*rr,y=m+Math.sin(a)*rr;i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();
    const gr=g.createRadialGradient(m,m,0,m,m,r);gr.addColorStop(0,'rgba(0,0,0,0.25)');gr.addColorStop(0.75,'rgba(0,0,0,0.45)');gr.addColorStop(0.95,'rgba(0,0,0,0.85)');gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle=gr;g.fill();g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,dim,dim);
    return {c,m,rotate:true,alpha:0.55};
  }
  return null;
}
// paper grain: a tiling noise texture anchored to the canvas. Strokes are masked by it, so
// going over the same spot doesn't fill the grain in (like chalk or pencil on real paper).
const grains={};
function grain(kind){
  if(kind!=='chalk'&&kind!=='pencil')return null;
  if(grains[kind])return grains[kind];
  const N=kind==='chalk'?256:192,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
  const im=g.createImageData(N,N),d=im.data,R=rnd(kind==='chalk'?11:23);
  // value noise at two scales
  const cell=kind==='chalk'?6:2,gw=Math.ceil(N/cell)+1,grid=new Float32Array(gw*gw);for(let i=0;i<grid.length;i++)grid[i]=R();
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const gx=x/cell,gy=y/cell,ix=Math.floor(gx)%(gw-1),iy=Math.floor(gy)%(gw-1),fx=gx-Math.floor(gx),fy=gy-Math.floor(gy);
    const v00=grid[iy*gw+ix],v10=grid[iy*gw+ix+1],v01=grid[(iy+1)*gw+ix],v11=grid[(iy+1)*gw+ix+1];
    let v=(v00*(1-fx)+v10*fx)*(1-fy)+(v01*(1-fx)+v11*fx)*fy;v=v*0.7+R()*0.3;
    const a=kind==='chalk'?Math.max(0,Math.min(1,(v-0.38)*3.2)):Math.max(0,Math.min(1,(v-0.25)*1.8));
    d[(y*N+x)*4+3]=Math.round(a*255);
  }
  g.putImageData(im,0,0);grains[kind]=c;return c;
}
function tipSprite(kind,size,color){
  if(kind==='chalk'||kind==='pencil')return null; // round dab; the grain is applied to the stroke
  if(kind==='custom'&&!customTip()||kind.startsWith('t:')&&!tips.has(kind.slice(2)))return null;
  const v=Math.floor(Math.random()*4),key=kind+'|'+Math.round(size*2)/2+'|'+color+'|'+v+(kind==='custom'?'|'+customVer:'');
  let t=tipCache.get(key);if(t)return t;
  t=makeTip(kind,size,color,v);if(!t)return null;
  if(tipCache.size>160)tipCache.delete(tipCache.keys().next().value);
  tipCache.set(key,t);return t;
}
/* ---------- tip library: brushes from Photoshop (.abr) files and pictures, kept in this browser ---------- */
const tips=new Map();let tipsRead=false;
async function readTips(){
  if(tipsRead||!window.SupLib)return;tipsRead=true;
  try{for(const it of await window.SupLib.list()){if(it.kind!=='tip'||!it.data||!/^data:image\/(png|webp);/.test(String(it.data.url||'')))continue;await new Promise(res=>{const im=new Image();im.onload=()=>{const c=C().mkCanvas(im.width,im.height);c.getContext('2d').drawImage(im,0,0);tips.set(String(it.id),{name:String(it.name||'Brush').slice(0,40),canvas:c,spacing:+it.data.spacing||0});res()};im.onerror=()=>res();im.src=it.data.url})}if(tips.size)rebuild()}catch(e){console.warn(e)}
}
// adds tips to the library and picks the first one; returns how many
function addTips(list){
  let first=null,n=0;for(const t of list.slice(0,400)){let c=t.canvas;const k=Math.min(1,800/Math.max(c.width,c.height));if(k<1){const q=C().mkCanvas(Math.max(1,c.width*k),Math.max(1,c.height*k));const g=q.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,q.width,q.height);c=q}
    const id='n'+Date.now().toString(36)+(n++);tips.set(id,{name:t.name,canvas:c,spacing:t.spacing||0});if(!first)first=id;
    try{if(window.SupLib)window.SupLib.put({kind:'tip',name:t.name,thumb:'',data:{url:c.toDataURL('image/png'),spacing:t.spacing||0}}).then(it=>{if(it&&it.id!=null)tips.get(id).lib=it.id}).catch(()=>{})}catch(e){}}
  if(first)useTip('t:'+first);return n;
}
function useTip(k){const B=S().brush;B.tip=k;const t=k.startsWith('t:')&&tips.get(k.slice(2));if(t){if(t.spacing)B.spacing=Math.max(1,Math.min(1000,t.spacing));if(B.size<30)B.size=Math.min(300,Math.max(30,Math.round(Math.max(t.canvas.width,t.canvas.height)/2)))}S().brushPreset='';if(S().tool!=='brush')window.SupUI.setTool('brush');rebuild()}
async function dropTip(id){const t=tips.get(id);tips.delete(id);S().brush.tip='round';try{if(window.SupLib)await window.SupLib.del(t&&t.lib!=null?t.lib:isNaN(+id)?id:+id)}catch(e){}rebuild();toast('Tip deleted')}
let customCv=null,customVer=0;
function customTip(){
  if(customCv)return customCv;
  try{const u=localStorage.getItem('supCustomTip');if(u){const im=new Image();im.onload=()=>{const c=document.createElement('canvas');c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0);customCv=c;customVer++};im.src=u}}catch(e){}
  return null;
}
// Make a tip from the selection (or the whole active layer): dark & opaque = paint, light/transparent = none
function defineTipFromImage(){
  const core=C();const L=core.getActive();if(!L||L.type==='group'){toast('Select a layer with the picture first');return}
  let x0=0,y0=0,x1=S().docW,y1=S().docH;
  const flat=core.getFlatCanvas();
  try{if(core.hasSel()){const sc=core.selCanvas,d=sc.getContext('2d').getImageData(0,0,sc.width,sc.height).data;let a=sc.width,b=sc.height,c2=-1,e2=-1;
    for(let y=0;y<sc.height;y+=2)for(let x=0;x<sc.width;x+=2)if(d[(y*sc.width+x)*4+3]>20){if(x<a)a=x;if(x>c2)c2=x;if(y<b)b=y;if(y>e2)e2=y}
    if(c2>a&&e2>b){x0=a;y0=b;x1=c2+2;y1=e2+2}}}catch(e){}
  const w=x1-x0,h=y1-y0,k=Math.min(1,200/Math.max(w,h));
  const c=document.createElement('canvas');c.width=Math.max(4,Math.round(w*k));c.height=Math.max(4,Math.round(h*k));
  const g=c.getContext('2d');g.drawImage(flat,x0,y0,w,h,0,0,c.width,c.height);
  const im=g.getImageData(0,0,c.width,c.height),d=im.data;
  for(let i=0;i<d.length;i+=4){const lum=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2])/255;const a=(1-lum)*(d[i+3]/255);d[i]=d[i+1]=d[i+2]=0;d[i+3]=Math.round(a*255)}
  g.putImageData(im,0,0);
  customCv=c;customVer++;tipCache.clear();
  try{localStorage.setItem('supCustomTip',c.toDataURL('image/png'))}catch(e){}
  S().brush.tip='custom';toast('Brush tip made from '+(core.hasSel()?'the selection':'the image')+' — dark areas paint');rebuild();
}

/* ---------- presets ---------- */
const BUILTIN=[
  {name:'Round (hard)',size:24,hardness:100,opacity:100,flow:100,spacing:8,smooth:30},
  {name:'Round (soft)',size:60,hardness:0,opacity:100,flow:60,spacing:10,smooth:30},
  {name:'Airbrush',size:120,hardness:0,opacity:40,flow:12,spacing:6,smooth:20},
  {name:'Pencil',size:3,hardness:100,opacity:100,flow:100,spacing:4,smooth:10},
  {name:'Inking pen',size:8,hardness:95,opacity:100,flow:100,spacing:5,smooth:60},
  {name:'Marker',size:28,hardness:85,opacity:70,flow:100,spacing:6,smooth:35},
  {name:'Glaze',size:80,hardness:30,opacity:25,flow:100,spacing:8,smooth:30},
  {name:'Chalk',size:34,hardness:90,opacity:100,flow:80,spacing:18,smooth:20,tip:'chalk'},
  {name:'Pencil (grain)',size:7,hardness:100,opacity:85,flow:90,spacing:12,smooth:40,tip:'pencil'},
  {name:'Watercolor',size:70,hardness:40,opacity:70,flow:35,spacing:14,smooth:35,tip:'water'},
  {name:'G-pen (manga)',size:9,hardness:100,opacity:100,flow:100,spacing:4,smooth:45},
  {name:'Maru pen (manga)',size:3,hardness:100,opacity:100,flow:100,spacing:3,smooth:35},
  {name:'Kabura pen (manga)',size:5,hardness:100,opacity:100,flow:100,spacing:3,smooth:40},
  {name:'Spatter',size:26,hardness:100,opacity:100,flow:100,spacing:40,smooth:10,dyn:{size:90,scatter:220,both:true,count:3}},
  {name:'Confetti',size:22,hardness:100,opacity:100,flow:100,spacing:70,smooth:20,dyn:{size:60,hue:100,scatter:260,both:true,count:2,angle:100,round:45}},
  {name:'Calligraphy',size:26,hardness:100,opacity:100,flow:100,spacing:4,smooth:45,dyn:{ang:-40,round:18}},
  {name:'Brush pen (manga)',size:16,hardness:92,opacity:100,flow:100,spacing:4,smooth:55},
];
function custom(){try{return JSON.parse(localStorage.getItem('supBrushPresets')||'[]')||[]}catch(e){return []}}
function saveCustom(a){try{localStorage.setItem('supBrushPresets',JSON.stringify(a))}catch(e){}}
function presets(){return BUILTIN.concat(custom())}
function applyPreset(p){
  const B=S().brush;B.size=p.size;B.hardness=p.hardness;B.opacity=p.opacity;B.flow=p.flow;B.spacing=p.spacing;B.tip=p.tip||'round';B.dyn=p.dyn?Object.assign({},p.dyn):null;
  if(p.smooth!=null){S().brushSmooth=p.smooth;S().brushSmoothOn=p.smooth>0}
  S().brushPreset=p.name;
}

/* ---------- brush settings (jitter, scatter, angle, roundness) ---------- */
const D0={size:0,op:0,hue:0,scatter:0,both:false,count:1,ang:0,angle:0,follow:false,round:100};
const DN=[['size','Size jitter',0,100,'%'],['op','Opacity jitter',0,100,'%'],['hue','Color jitter',0,100,'%'],0,['scatter','Scatter',0,1000,'%'],['count','Dabs per step',1,16,''],0,['ang','Angle',-180,180,'°'],['angle','Angle jitter',0,100,'%'],['round','Roundness',3,100,'%'],0,['spacing','Spacing',1,1000,'%']];
const dynOf=()=>Object.assign({},D0,S().brush.dyn||{});
function dyn(){const d=S().brush.dyn;if(!d)return null;const q=dynOf();return Object.keys(D0).some(k=>q[k]!==D0[k])?q:null}
let panel=null;
function settings(){
  if(panel){panel.remove();panel=null;rebuild();return}window.dispatchEvent(new CustomEvent('supPanel',{detail:'brPanel'}));const A=window.SupAdjust,ico=window.ico;A.css();panel=document.createElement('div');panel.className='fpanel';panel.id='brPanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Brush settings');document.body.appendChild(panel);
  let pos=null;try{pos=JSON.parse(localStorage.getItem('supBrushPos')||'null')}catch(e){}const vp=document.getElementById('viewPortEl').getBoundingClientRect();panel.style.left=(pos?Math.max(0,Math.min(innerWidth-120,pos[0])):Math.max(8,vp.right-306))+'px';panel.style.top=(pos?Math.max(40,Math.min(innerHeight-120,pos[1])):vp.top+12)+'px';
  panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')settings()});panel.addEventListener('pointerdown',e=>e.stopPropagation());draw();rebuild();
}
window.addEventListener('supPanel',(e)=>{if(panel&&e.detail!=='brPanel')settings()});
function draw(){
  if(!panel)return;const ico=window.ico,d=dynOf(),B=S().brush;d.spacing=B.spacing;
  panel.innerHTML=`<div class="adjHd">${ico('brush')}<span>Brush settings</span><button class="i" data-a="x" title="Close (Esc)" aria-label="Close">${ico('x')}</button></div><div class="adjBody"><div class="adj"><canvas id="brPv" width="540" height="130" style="width:100%;height:65px;background:#fff;border-radius:min(var(--rad,0px),3px)"></canvas>
   ${DN.map(q=>q?`<div class="adjR"><label>${q[1]}${q[4]?' '+q[4]:''}</label><input type="number" data-k="${q[0]}" min="${q[2]}" max="${q[3]}" value="${Math.round(d[q[0]])}"><input type="range" data-k="${q[0]}" min="${q[2]}" max="${q[0]==='scatter'?400:q[0]==='spacing'?300:q[3]}" value="${Math.round(d[q[0]])}" aria-label="${q[1]}"></div>`:'').join('')}
   <div class="adjS" title="Averaged: evens out shaky movement. Pulled string: the brush follows only once the cursor is a string’s length away — for slow, perfectly smooth lines"><label>Stabilizer</label><select id="optStab"><option value="smooth" ${S().stabMode!=='string'?'selected':''}>Averaged</option><option value="string" ${S().stabMode==='string'?'selected':''}>Pulled string</option></select></div>${S().stabMode==='string'?`<div class="adjR"><label title="In screen pixels">String length</label><input type="number" id="optStrLen" min="4" max="200" value="${+S().stringLen||30}"></div>`:''}
   <label class="adjC"><input type="checkbox" data-c="follow" ${d.follow?'checked':''}> Turn with the stroke</label><label class="adjC"><input type="checkbox" data-c="both" ${d.both?'checked':''}> Scatter along the stroke too</label></div></div><div class="adjFt"><button class="i" data-a="reset" title="Reset" aria-label="Reset">${ico('rotate-ccw')}</button></div>`;
  const set=(k,v)=>{if(k==='spacing')B.spacing=v;else B.dyn=Object.assign(dynOf(),{[k]:v});S().brushPreset='';pv()};
  panel.querySelectorAll('input[data-k]').forEach(i=>{const o=panel.querySelector(`input[data-k="${i.dataset.k}"][type=${i.type==='range'?'number':'range'}]`);i.oninput=()=>{const v=Math.max(+i.min,Math.min(+o.max>+i.max?+o.max:+i.max,+i.value||0));o.value=v;set(i.dataset.k,v)};i.onchange=()=>{i.oninput();rebuild()}});
  panel.querySelectorAll('[data-c]').forEach(i=>i.onchange=()=>set(i.dataset.c,i.checked));{const sb=panel.querySelector('#optStab');sb.onchange=()=>{S().stabMode=sb.value;if(sb.value==='string')S().brushSmoothOn=true;draw();rebuild()};const sl=panel.querySelector('#optStrLen');if(sl)sl.onchange=()=>{sl.value=S().stringLen=Math.max(4,Math.min(200,+sl.value||30))}}panel.querySelector('[data-a=x]').onclick=settings;panel.querySelector('[data-a=reset]').onclick=()=>{B.dyn=null;B.spacing=15;draw();rebuild()};
  window.SupAdjust.dragHead(panel,panel.querySelector('.adjHd'),'supBrushPos');pv();
}
let pvT=0;function pv(){cancelAnimationFrame(pvT);pvT=requestAnimationFrame(()=>{const c=panel&&panel.querySelector('#brPv');if(!c)return;const g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);const B=S().brush,z=Math.min(1,56/Math.max(1,B.size));const p=[];for(let i=0;i<=60;i++){const t=i/60;p.push([40+t*460,65+Math.sin(t*Math.PI*2)*28])}try{window.SupTools.previewStroke(g,p,z)}catch(e){}})}

/* ---------- options bar ---------- */
const tipSel=()=>{const tip=S().brush.tip||'round';return `<select id="optTip" title="Brush tip: shape and texture" aria-label="Brush tip">${[['round','Round tip'],['chalk','Chalk'],['pencil','Pencil grain'],['water','Watercolor'],['custom','My image']].map(([v,l])=>`<option value="${v}" ${tip===v?'selected':''}>${l}</option>`).join('')}${tips.size?`<optgroup label="My brushes">${[...tips].map(([id,q])=>`<option value="t:${esc(id)}" ${tip==='t:'+id?'selected':''}>${esc(q.name)}</option>`).join('')}</optgroup>`:''}<optgroup label="More"><option value="define">Make tip from selection…</option><option value="abr">Import Photoshop brushes (.abr)…</option>${tip.startsWith('t:')?'<option value="del">Delete this tip</option>':''}</optgroup></select>`};
// first on the bar, like Photoshop: preset, tip, settings
function leadHTML(){const cur=S().brushPreset||'';
  return `<select id="optPreset" title="Brush presets" aria-label="Brush preset"><option value="">${cur?'':'Presets'}</option>${presets().map((p,i)=>`<option value="${i}" ${p.name===cur?'selected':''}>${esc(p.name)}</option>`).join('')}<option value="save">Save current as preset</option>${custom().length?'<option value="clear">Delete my presets</option>':''}</select>${tipSel()}<button class="iconBtn${panel?' on':''}" id="optBrush" title="Brush settings: jitter, scatter, angle, roundness, spacing, stabilizer" aria-label="Brush settings">${window.ico('sliders-horizontal')}</button>`}
const BMODES=[['source-over','Normal'],['multiply','Multiply'],['screen','Screen'],['overlay','Overlay'],['darken','Darken'],['lighten','Lighten'],['color-dodge','Glow (Dodge)'],['color-burn','Color Burn'],['hard-light','Hard Light'],['soft-light','Soft Light'],['difference','Difference'],['hue','Hue'],['saturation','Saturation'],['color','Color'],['luminosity','Luminosity'],['behind','Behind'],['clear','Clear']];
function optionsHTML(t){
  setTimeout(updateGuide,0);if(panel&&t!=='brush'){panel.remove();panel=null}
  if(t==='fill')return `<label title="Looks at everything you see for the edges, not only at this layer. For lines that are on a layer of their own"><input type="checkbox" id="optFillAll"${S().fillAll?' checked':''}> All Layers</label><label title="Close small openings in line art so the fill doesn’t leak (pixels)">Close gaps <input type="number" id="optGap" min="0" max="20" value="${+S().fillGap||0}" style="width:52px"></label><label title="The soft edge of a line gets the new color too, so no thin rim of the old color stays"><input type="checkbox" id="optClean"${S().fillClean!==false?' checked':''}> Clean Edges</label>`;
  if(t!=='brush'&&t!=='eraser')return '';
  const m=sym();
  let h=t==='brush'?`<select id="optBMode" title="Mode: how the paint meets what is already there" aria-label="Mode" style="width:92px">${BMODES.map(([v,l])=>`<option value="${v}"${(S().brush.mode||'source-over')===v?' selected':''}>${l}</option>`).join('')}</select>`:'';
  h+=`<label class="bxSym" title="Symmetry: paint mirrored copies around the canvas center">${window.ico('flip-horizontal-2')} <select id="optSym" aria-label="Symmetry" style="width:78px">
    ${[['off','Off'],['v','Mirror left/right'],['h','Mirror top/bottom'],['vh','Four-way'],['radial','Radial']].map(([v,l])=>`<option value="${v}" ${m.mode===v?'selected':''}>${l}</option>`).join('')}</select></label>`;
  if(m.mode==='radial')h+=`<label title="Number of copies">Spokes <input type="number" id="optSymN" min="2" max="32" value="${m.n|0||6}" style="width:52px"></label>`;
  return h;
}
function wire(el,t){
  const fa=el.querySelector('#optFillAll');if(fa)fa.onchange=()=>{S().fillAll=fa.checked};const ce=el.querySelector('#optClean');if(ce)ce.onchange=()=>{S().fillClean=ce.checked;try{localStorage.setItem('sup.fillClean',ce.checked?'1':'0')}catch(e){}};const gp=el.querySelector('#optGap');if(gp)gp.onchange=()=>{S().fillGap=Math.max(0,Math.min(20,+gp.value||0))};
  const tp=el.querySelector('#optTip');if(tp)tp.onchange=()=>{if(tp.value==='define'){defineTipFromImage();return}if(tp.value==='abr'){const i=document.createElement('input');i.type='file';i.accept='.abr';i.onchange=()=>{if(i.files[0])window.SupPSD.brushes(i.files[0])};i.click();rebuild();return}if(tp.value==='del'){dropTip(S().brush.tip.slice(2));return}if(tp.value.startsWith('t:')){useTip(tp.value);return}if(tp.value==='custom'&&!customTip()&&!localStorage.getItem('supCustomTip')){defineTipFromImage();return}S().brush.tip=tp.value;S().brushPreset='';rebuild()};
  const bs=el.querySelector('#optBrush');if(bs)bs.onclick=settings;if(panel)draw();

  const bm=el.querySelector('#optBMode');if(bm)bm.onchange=()=>{S().brush.mode=bm.value;bm.blur()};
  const s=el.querySelector('#optSym');
  if(s)s.onchange=()=>{sym().mode=s.value;rebuild();updateGuide()};
  const n=el.querySelector('#optSymN');
  if(n)n.onchange=()=>{sym().n=Math.max(2,Math.min(32,+n.value||6));updateGuide()};
  const p=el.querySelector('#optPreset');
  if(p)p.onchange=()=>{
    const v=p.value;
    if(v==='save'){
      const B=S().brush,a=custom();const name='My brush '+(a.length+1)+` (${Math.round(B.size)}px)`;
      a.push({name,size:B.size,hardness:B.hardness,opacity:B.opacity,flow:B.flow,spacing:B.spacing,tip:B.tip||'round',dyn:B.dyn||undefined,smooth:S().brushSmoothOn===false?0:(S().brushSmooth??35)});
      saveCustom(a);S().brushPreset=name;toast('Saved preset “'+name+'”');
    }else if(v==='clear'){saveCustom([]);S().brushPreset='';toast('Your presets were deleted')}
    else if(v!==''){const pr=presets()[+v];if(pr){applyPreset(pr);toast('Brush: '+pr.name)}}
    rebuild();
  };
}
function rebuild(){try{window.SupUI.buildOptions()}catch(e){}try{window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}}
function toast(m){try{C().toast(m)}catch(e){}}

const st=document.createElement('style');
st.textContent=`.symGuide{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3;overflow:visible}
.symGuide line{stroke:var(--acc2,#38cfff);stroke-width:1.5;stroke-dasharray:6 5;opacity:.85}
.symGuide circle{fill:none;stroke:var(--acc2,#38cfff);stroke-width:8;opacity:.9}`;
document.head.appendChild(st);
customTip();setTimeout(readTips,1500);
window.SupBrushX={BUILT:BUILTIN.length,dyn,settings,addTips,useTip,readTips,tips,optionsHTML,leadHTML,wire,points,updateGuide,presets,applyPreset,tipSprite,defineTipFromImage,grain};
})();
