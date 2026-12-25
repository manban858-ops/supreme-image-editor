/* Supreme — comics & manga.
   Panel layouts (presets for manga, comics, webtoons, storyboards and grids; drag to cut
   panels with real gutters), speech balloons, speed lines, focus lines and screentone.
   Panels are made as a "Panels" folder: a gutter layer that keeps the space between panels
   clean, and a vector border layer you can still edit. Draw on the layers below it. */
(function(){
'use strict';
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(n)=>window.ico?window.ico(n):'';
const refresh=()=>{try{C().invalidateFlat&&C().invalidateFlat();C().render();window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}};

/* ---------- geometry ---------- */
// keep the part of a convex polygon where n·p <= c (side=-1) or >= c (side=+1)
function clipHalf(poly,nx,ny,c,side){
  const out=[],f=(p)=>side*(nx*p[0]+ny*p[1]-c);
  for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=f(a),fb=f(b);
    if(fa>=0)out.push(a);
    if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])}}
  return out.length>=3?out:null;
}
const area=(p)=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return Math.abs(s)/2};
function inside(p,x,y){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
// does the segment touch the polygon's inside?
function touches(poly,x1,y1,x2,y2){
  for(let k=0;k<=20;k++){const t=k/20;if(inside(poly,x1+(x2-x1)*t,y1+(y2-y1)*t))return true}
  return false;
}
// cut every panel the segment passes through, leaving a gutter g along the cut
function cut(polys,x1,y1,x2,y2,g){
  const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy);if(L<4)return polys;
  const nx=-dy/L,ny=dx/L,c=nx*x1+ny*y1,out=[];let n=0;
  for(const P of polys){
    if(!touches(P,x1,y1,x2,y2)){out.push(P);continue}
    const A=clipHalf(P,nx,ny,c-g/2,-1),B=clipHalf(P,nx,ny,c+g/2,1);
    if(A&&B&&area(A)>64&&area(B)>64){out.push(A,B);n++}else out.push(P);
  }
  return n?out:polys;
}

/* ---------- presets: cuts in 0..1 of the area inside the margins ---------- */
const H_=(y,x0,x1)=>[x0==null?-0.02:x0,y,x1==null?1.02:x1,y];
const V_=(x,y0,y1)=>[x,y0==null?-0.02:y0,x,y1==null?1.02:y1];
const PRESETS={
  Manga:[
    {name:'Splash',cuts:[]},
    {name:'3 tiers',cuts:[H_(1/3),H_(2/3)]},
    {name:'Classic 6',cuts:[H_(1/3),H_(2/3),V_(0.55,0,0.32),V_(0.42,0.34,0.65),V_(0.6,0.68,1)]},
    {name:'Action',cuts:[H_(0.3),V_(0.62,0,0.29),[-0.02,0.66,1.02,0.56],[0.48,0.6,0.36,1.02]]},
    {name:'Diagonals',cuts:[[-0.02,0.38,1.02,0.26],[-0.02,0.74,1.02,0.62],[0.58,-0.02,0.5,0.3]]},
    {name:'Big + 2',cuts:[H_(0.62),V_(0.5,0.63,1)]},
    {name:'Tall pair',cuts:[V_(0.5),H_(0.72,0.51,1.02)]},
    {name:'Climax',cuts:[H_(0.18),V_(0.33,0,0.17),V_(0.66,0,0.17),[-0.02,0.86,1.02,0.78]]},
    {name:'4-koma',cuts:[H_(0.25),H_(0.5),H_(0.75)]},
  ],
  Comic:[
    {name:'Grid 9',cuts:[H_(1/3),H_(2/3),V_(1/3),V_(2/3)]},
    {name:'Grid 6',cuts:[H_(1/3),H_(2/3),V_(0.5)]},
    {name:'Widescreen 4',cuts:[H_(0.25),H_(0.5),H_(0.75)]},
    {name:'Splash + strip',cuts:[H_(0.72),V_(1/3,0.73,1),V_(2/3,0.73,1)]},
    {name:'Feature',cuts:[H_(0.25),H_(0.75),V_(0.5,0,0.24),V_(1/3,0.76,1),V_(2/3,0.76,1)]},
    {name:'Strip of 3',cuts:[V_(1/3),V_(2/3)]},
    {name:'Strip of 4',cuts:[V_(0.25),V_(0.5),V_(0.75)]},
  ],
  Webtoon:[
    {name:'Flow 4',cuts:[H_(0.25),H_(0.5),H_(0.75)],gutter:6},
    {name:'Flow 6',cuts:[H_(1/6),H_(2/6),H_(3/6),H_(4/6),H_(5/6)],gutter:5},
    {name:'Wide & tall',cuts:[H_(0.2),H_(0.6),V_(0.5,0.61,1)],gutter:5},
    {name:'Single panel',cuts:[]},
  ],
  Storyboard:[
    {name:'2 × 3 boards',rects:boards(2,3)},
    {name:'3 × 3 boards',rects:boards(3,3)},
    {name:'1 × 3 boards',rects:boards(1,3)},
    {name:'2 × 2 boards',rects:boards(2,2)},
  ],
  Grid:[
    {name:'2 × 2',cuts:[H_(0.5),V_(0.5)]},
    {name:'3 × 3',cuts:[H_(1/3),H_(2/3),V_(1/3),V_(2/3)]},
    {name:'1 big + 2',cuts:[V_(0.6),H_(0.5,0.61,1.02)]},
    {name:'1 big + 3',cuts:[H_(0.62),V_(1/3,0.63,1),V_(2/3,0.63,1)]},
    {name:'Mosaic',cuts:[V_(0.4),H_(0.55,-0.02,0.39),H_(1/3,0.41,1.02),H_(2/3,0.41,1.02)]},
  ],
};
// storyboard frames (16:9) with room for notes under each
function boards(cols,rows){const out=[];for(let r=0;r<rows;r++)for(let c=0;c<cols;c++)out.push({c,r,cols,rows});return out}
function boardRects(spec,x0,y0,w,h,g){
  const cw=(w-g*(spec[0].cols-1))/spec[0].cols,rh=(h-g*(spec[0].rows-1))/spec[0].rows;
  const out=[],notes=[];
  for(const b of spec){const bx=x0+b.c*(cw+g),by=y0+b.r*(rh+g);let fw=cw,fh=fw*9/16;if(fh>rh*0.72){fh=rh*0.72;fw=fh*16/9}
    const fx=bx+(cw-fw)/2;out.push([[fx,by],[fx+fw,by],[fx+fw,by+fh],[fx,by+fh]]);
    const ny=by+fh+g*0.6,nh=rh-fh-g*0.6;if(nh>8)notes.push([[fx,ny],[fx+fw,ny],[fx+fw,ny+nh],[fx,ny+nh]])}
  return {panels:out,notes};
}
function build(cat,i,W,H,o){
  const P=PRESETS[cat][i],m=o.margin,g=(P.gutter&&!o.gTouched)?Math.round(W*P.gutter/100):o.gutter;
  const x0=m,y0=m,w=W-2*m,h=H-2*m;
  if(P.rects){const r=boardRects(P.rects,x0,y0,w,h,g);return {polys:r.panels,notes:r.notes,gutter:g}}
  let polys=[[[x0,y0],[x0+w,y0],[x0+w,y0+h],[x0,y0+h]]];
  for(const s of P.cuts)polys=cut(polys,x0+s[0]*w,y0+s[1]*h,x0+s[2]*w,y0+s[3]*h,g);
  return {polys,notes:[],gutter:g};
}
// reading order: top to bottom, then right-to-left (manga) or left-to-right
function order(polys,rtl){
  const c=polys.map((p,i)=>{let x=0,y=0;for(const q of p){x+=q[0];y+=q[1]}return {i,x:x/p.length,y:y/p.length,top:Math.min(...p.map(q=>q[1]))}});
  const rowH=Math.max(1,Math.min(...polys.map(p=>Math.max(...p.map(q=>q[1]))-Math.min(...p.map(q=>q[1]))))*0.5);
  c.sort((a,b)=>Math.abs(a.top-b.top)>rowH?a.top-b.top:(rtl?b.x-a.x:a.x-b.x));return c.map(o=>o.i);
}

/* ---------- the layout editor ---------- */
function findPanels(){let f=null;(function w(a){for(const L of a||[]){if(L.panels)f=f||L;if(L.children)w(L.children)}})(S().layers);return f}
function openLayout(cat){
  const W=S().docW,H=S().docH,old=findPanels(),D=old&&old.panels;
  const o={cat:cat||(D&&D.cat)||(H>W*3?'Webtoon':W>H*1.25?'Storyboard':'Manga'),margin:D?D.margin:Math.round(Math.min(W,H)*0.06),gutter:D?D.gutter:Math.max(4,Math.round(W*0.018)),
    border:D?D.border:Math.max(2,Math.round(W*0.0028)),color:D?D.color:'#111111',gcol:D?D.gcol:'#ffffff',rtl:D?!!D.rtl:true,gTouched:!!D,pi:0,polys:D?D.polys.map(p=>p.map(q=>q.slice())):null,notes:D?(D.notes||[]):[],undo:[],sel:-1};
  if(!o.polys){const r=build(o.cat,0,W,H,o);o.polys=r.polys;o.notes=r.notes}
  const box=UI().openModal(`<h2 style="display:flex;align-items:center;gap:8px">${ico('layout-dashboard')} Panel layout</h2>
    <div class="mgWrap"><div class="mgLeft">
      <div class="seg mgCats" role="tablist">${Object.keys(PRESETS).map(k=>`<button role="tab" data-cat="${k}">${k}</button>`).join('')}</div>
      <div class="mgPresets" id="mgPre"></div>
      <div class="mgSet">
        <label>Margin<input type="range" id="mgM" min="0" max="${Math.round(Math.min(W,H)*0.2)}" value="${o.margin}"><span id="mgMv"></span></label>
        <label>Gutter<input type="range" id="mgG" min="0" max="${Math.round(W*0.08)}" value="${o.gutter}"><span id="mgGv"></span></label>
        <label>Border<input type="range" id="mgB" min="0" max="${Math.max(12,Math.round(W*0.012))}" value="${o.border}"><span id="mgBv"></span></label>
        <label>Colours<span class="mgCols"><input type="color" id="mgC" value="${o.color}" title="Border colour"><input type="color" id="mgGc" value="${o.gcol}" title="Gutter (page) colour"></span></label>
        <label class="mgChk"><input type="checkbox" id="mgR" ${o.rtl?'checked':''}> Read right to left (manga)</label>
      </div>
      <p class="mgHint">Drag across the page to cut a panel (hold Shift for straight cuts). Click a panel, then Delete to remove it.</p>
    </div>
    <div class="mgRight"><canvas id="mgCv" aria-label="Page preview"></canvas>
      <div class="mgTools"><button class="btn" id="mgU" title="Undo the last cut (Ctrl+Z)">${ico('undo-2')} Undo</button><button class="btn" id="mgDel" disabled>${ico('trash-2')} Delete panel</button><span class="mgCount" id="mgN"></span></div></div></div>
    <div class="btnRow"><button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="mgOk">${old?'Update panels':'Add panels'}</button></div>`);
  try{box.classList.add('wide')}catch(e){}
  const q=(s)=>box.querySelector(s),cv=q('#mgCv'),g=cv.getContext('2d');
  const maxH=Math.min(520,innerHeight*0.62),k=Math.min(maxH/H,440/W);cv.width=Math.round(W*k);cv.height=Math.round(H*k);
  const push=()=>{o.undo.push(JSON.stringify({p:o.polys,n:o.notes}));if(o.undo.length>60)o.undo.shift()};
  let drag=null,hover=-1;
  const draw=()=>{
    g.setTransform(1,0,0,1,0,0);g.fillStyle=o.gcol;g.fillRect(0,0,cv.width,cv.height);
    g.setTransform(k,0,0,k,0,0);
    const ord=order(o.polys,o.rtl);
    o.polys.forEach((p,i)=>{g.beginPath();p.forEach((q2,j)=>j?g.lineTo(q2[0],q2[1]):g.moveTo(q2[0],q2[1]));g.closePath();
      g.fillStyle=i===o.sel?'#dfe9ff':i===hover?'#f3f6fb':'#fbfbfb';g.fill();g.lineWidth=Math.max(o.border,1/k);g.strokeStyle=o.color;g.lineJoin='miter';g.stroke()});
    for(const p of o.notes){g.beginPath();p.forEach((q2,j)=>j?g.lineTo(q2[0],q2[1]):g.moveTo(q2[0],q2[1]));g.closePath();g.lineWidth=Math.max(1,o.border*0.5);g.strokeStyle='#9aa0aa';g.setLineDash([6/k,4/k]);g.stroke();g.setLineDash([])}
    g.font=`600 ${Math.round(13/k)}px Inter,system-ui,sans-serif`;g.fillStyle='#8a8f99';
    ord.forEach((pi,n)=>{const p=o.polys[pi];const x=Math.min(...p.map(v=>v[0])),y=Math.min(...p.map(v=>v[1]));g.fillText(String(n+1),x+8/k,y+18/k)});
    if(drag&&drag.moved){g.strokeStyle='#ff3d71';g.lineWidth=2/k;g.setLineDash([6/k,4/k]);g.beginPath();g.moveTo(drag.x0,drag.y0);g.lineTo(drag.x1,drag.y1);g.stroke();g.setLineDash([])}
    q('#mgN').textContent=o.polys.length+' panel'+(o.polys.length===1?'':'s');q('#mgDel').disabled=o.sel<0;q('#mgU').disabled=!o.undo.length;
    q('#mgMv').textContent=o.margin+'px';q('#mgGv').textContent=o.gutter+'px';q('#mgBv').textContent=o.border+'px';
  };
  const presetsUI=()=>{
    box.querySelectorAll('[data-cat]').forEach(b=>{b.classList.toggle('on',b.dataset.cat===o.cat);b.setAttribute('aria-selected',b.dataset.cat===o.cat)});
    const P=PRESETS[o.cat],tw=64,th=Math.max(40,Math.min(96,Math.round(tw*H/W)));
    q('#mgPre').innerHTML=P.map((p,i)=>`<button data-pi="${i}" title="${esc(p.name)}"><canvas width="${tw}" height="${th}"></canvas><span>${esc(p.name)}</span></button>`).join('');
    q('#mgPre').querySelectorAll('[data-pi]').forEach(b=>{const c2=b.querySelector('canvas'),x=c2.getContext('2d'),kk=tw/W,r=build(o.cat,+b.dataset.pi,W,H,Object.assign({},o,{gTouched:false}));
      x.fillStyle='#fff';x.fillRect(0,0,tw,th);x.setTransform(kk,0,0,th/H,0,0);x.lineWidth=1.4/kk;x.strokeStyle='#222';
      for(const p of r.polys.concat(r.notes)){x.beginPath();p.forEach((v,j)=>j?x.lineTo(v[0],v[1]):x.moveTo(v[0],v[1]));x.closePath();x.stroke()}
      b.onclick=()=>{push();o.pi=+b.dataset.pi;const r2=build(o.cat,o.pi,W,H,o);o.polys=r2.polys;o.notes=r2.notes;if(!o.gTouched){o.gutter=r2.gutter;q('#mgG').value=o.gutter}o.sel=-1;draw()}});
  };
  const rebuildFromPreset=()=>{const r=build(o.cat,o.pi,W,H,o);o.polys=r.polys;o.notes=r.notes;o.sel=-1};
  box.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{o.cat=b.dataset.cat;o.pi=0;push();rebuildFromPreset();presetsUI();draw()});
  q('#mgM').oninput=()=>{o.margin=+q('#mgM').value;rebuildFromPreset();draw()};
  q('#mgG').oninput=()=>{o.gutter=+q('#mgG').value;o.gTouched=true;rebuildFromPreset();draw()};
  q('#mgB').oninput=()=>{o.border=+q('#mgB').value;draw()};
  q('#mgC').oninput=()=>{o.color=q('#mgC').value;draw()};q('#mgGc').oninput=()=>{o.gcol=q('#mgGc').value;draw()};
  q('#mgR').onchange=()=>{o.rtl=q('#mgR').checked;draw()};
  const undo=()=>{const u=o.undo.pop();if(!u)return;const d=JSON.parse(u);o.polys=d.p;o.notes=d.n;o.sel=-1;draw()};
  q('#mgU').onclick=undo;
  const del=()=>{if(o.sel<0)return;push();o.polys.splice(o.sel,1);o.sel=-1;draw()};q('#mgDel').onclick=del;
  const pt=(e)=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]};
  const hit=(x,y)=>o.polys.findIndex(p=>inside(p,x,y));
  cv.addEventListener('pointerdown',e=>{const [x,y]=pt(e);cv.setPointerCapture(e.pointerId);drag={x0:x,y0:y,x1:x,y1:y,moved:false}});
  cv.addEventListener('pointermove',e=>{const [x,y]=pt(e);if(!drag){const h=hit(x,y);if(h!==hover){hover=h;draw()}return}
    let x1=x,y1=y;if(e.shiftKey){const a=Math.atan2(y-drag.y0,x-drag.x0),s=Math.round(a/(Math.PI/4))*(Math.PI/4),L=Math.hypot(x-drag.x0,y-drag.y0);x1=drag.x0+Math.cos(s)*L;y1=drag.y0+Math.sin(s)*L}
    drag.x1=x1;drag.y1=y1;if(Math.hypot(x1-drag.x0,y1-drag.y0)>Math.max(W,H)*0.02)drag.moved=true;draw()});
  cv.addEventListener('pointerup',()=>{if(!drag)return;const d=drag;drag=null;
    if(d.moved){
      // extend the drag a little past both ends so a cut that stops just short of an edge still goes all the way
      const dx=d.x1-d.x0,dy=d.y1-d.y0,L=Math.hypot(dx,dy),ex=dx/L*Math.max(W,H)*0.04,ey=dy/L*Math.max(W,H)*0.04;
      const n=cut(o.polys,d.x0-ex,d.y0-ey,d.x1+ex,d.y1+ey,o.gutter);if(n!==o.polys){push();o.polys=n;o.sel=-1}else supHint('Drag across a panel to cut it')}
    else o.sel=hit(d.x0,d.y0);
    draw()});
  box.addEventListener('keydown',e=>{if((e.key==='Delete'||e.key==='Backspace')&&o.sel>=0&&!e.target.closest('input')){e.preventDefault();del()}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.stopPropagation();undo()}},{signal:box.life.signal});
  box.tabIndex=-1;
  q('#mgOk').onclick=()=>{apply(o,old);window.supCloseModal()};
  presetsUI();draw();
}
function apply(o,old){
  const W=S().docW,H=S().docH,core=C();
  // gutters: the page colour everywhere except inside panels
  const gc=core.mkCanvas(W,H),gx=gc.getContext('2d');gx.fillStyle=o.gcol;gx.fillRect(0,0,W,H);gx.globalCompositeOperation='destination-out';
  for(const p of o.polys){gx.beginPath();p.forEach((v,j)=>j?gx.lineTo(v[0],v[1]):gx.moveTo(v[0],v[1]));gx.closePath();gx.fill()}
  const P=(p,w,col,dash)=>({pts:p.map(v=>({x:v[0],y:v[1],ix:v[0],iy:v[1],ox:v[0],oy:v[1]})),closed:true,stroke:col,width:w,fill:'#ffffff',fillOn:false,cap:'butt',join:'miter',alpha:1,dash:dash||''});
  const vec={paths:o.polys.map(p=>P(p,o.border,o.color)).concat(o.notes.map(p=>P(p,Math.max(1,o.border*0.5),'#9aa0aa','dash')))};
  const data={cat:o.cat,margin:o.margin,gutter:o.gutter,border:o.border,color:o.color,gcol:o.gcol,rtl:o.rtl,polys:o.polys,notes:o.notes};
  const mk=(name,canvas)=>({id:core.uid(),name,canvas,mask:null,x:0,y:0,visible:true,opacity:1,fill:1,rot:0,blend:'source-over',fx:{shadow:0,glow:0,stroke:0},locked:true});
  if(old){
    // update in place: same folder, same spot in the stack
    old.vector=vec;old.panels=data;window.SupVector&&window.SupVector.raster(old);
    const gl=(function f(a){for(const L of a||[]){if(L.panelGutters)return L;if(L.children){const r=f(L.children);if(r)return r}}})(S().layers);if(gl)gl.canvas=gc;
    core.pushHistory('Update panels');refresh();toast('Panels updated');return;
  }
  const gutters=mk('Gutters',gc);gutters.panelGutters=true;
  const borders=mk('Panel borders',core.mkCanvas(W,H));borders.vector=vec;borders.panels=data;borders.locked=false;
  window.SupVector&&window.SupVector.raster(borders);
  const G={id:core.uid(),name:'Panels',type:'group',children:[gutters,borders],collapsed:false,opacity:1,visible:true,locked:false,rot:0};
  S().layers.push(G);
  // a layer to draw on, under the panels
  const art={...mk('Art',core.mkCanvas(W,H)),locked:false};S().layers.splice(S().layers.length-1,0,art);S().activeId=art.id;
  core.pushHistory('Add panels');refresh();
  toast(o.polys.length+' panels added — draw on “Art” (under the Panels folder); Create › Comic › Select panel limits painting to one panel');
}

/* ---------- select one panel ---------- */
let picking=false;
function selectPanel(){
  const L=findPanels();if(!L)return toast('Add a panel layout first (Create › Comic › Panel layout…)');
  picking=true;document.body.classList.add('mgPicking');supHint('Click inside a panel to select it (Esc cancels)');
  const end=()=>{picking=false;document.body.classList.remove('mgPicking');removeEventListener('pointerdown',down,true);removeEventListener('keydown',key,true)};
  const key=(e)=>{if(e.key==='Escape'){e.stopPropagation();end()}};
  const down=(e)=>{const cv=document.getElementById('overlayCanvasEl'),r=cv.getBoundingClientRect();
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom){end();return}
    e.preventDefault();e.stopImmediatePropagation();end();
    const x=(e.clientX-r.left)/r.width*S().docW,y=(e.clientY-r.top)/r.height*S().docH,p=L.panels.polys.find(pp=>inside(pp,x,y));
    if(!p)return toast('That’s outside the panels');
    C().selFromPolygon(p.map(v=>({x:v[0],y:v[1]})));try{C().pushHistory&&0}catch(e2){}refresh();supHint('Panel selected — painting stays inside it')};
  addEventListener('pointerdown',down,true);addEventListener('keydown',key,true);
}

/* ---------- speech balloons ---------- */
function balloonLayer(){
  const A=C().getActive();if(A&&A.vector&&/balloon/i.test(A.name))return A;
  const L=C().addLayer('Balloons',C().mkCanvas(S().docW,S().docH));L.vector={paths:[]};return L;
}
const sm=(pts)=>pts.map(([x,y])=>({x,y,ix:x,iy:y,ox:x,oy:y}));
// smooth closed curve through points (Catmull-Rom → Bézier handles)
function smooth(pts,t){t=t==null?1/6:t;const n=pts.length;return pts.map((p,i)=>{const a=pts[(i-1+n)%n],b=pts[(i+1)%n];return {x:p[0],y:p[1],ix:p[0]-(b[0]-a[0])*t,iy:p[1]-(b[1]-a[1])*t,ox:p[0]+(b[0]-a[0])*t,oy:p[1]+(b[1]-a[1])*t}})}
function balloon(kind){
  const W=S().docW,H=S().docH,rx=Math.round(W*0.16),ry=Math.round(rx*0.62),cx=W/2,cy=H*0.4,lw=Math.max(2,Math.round(W*0.0025));
  const ell=(n,jit)=>Array.from({length:n},(_,i)=>{const a=i/n*Math.PI*2;return [cx+Math.cos(a)*rx*(1+(jit?jit(i):0)),cy+Math.sin(a)*ry*(1+(jit?jit(i):0))]});
  let P={closed:true,stroke:'#111111',width:lw,fill:'#ffffff',fillOn:true,cap:'round',join:'round',alpha:1};const extra=[];
  if(kind==='speech'){const pts=ell(24);
    // tail between two points on the lower left, pointing down and out
    const i0=7,i1=9,tip=[cx-rx*0.15,cy+ry*1.9];pts.splice(i0+1,i1-i0-1,tip);
    P.pts=smooth(pts);const t=P.pts.find(p=>p.x===tip[0]&&p.y===tip[1]);t.ix=t.ox=t.x;t.iy=t.oy=t.y}
  else if(kind==='shout'){const n=22;P.pts=sm(Array.from({length:n*2},(_,i)=>{const a=i/(n*2)*Math.PI*2,r=i%2?1:1.32+((i*7)%5)*0.06;return [cx+Math.cos(a)*rx*r,cy+Math.sin(a)*ry*r]}));P.join='miter'}
  else if(kind==='thought'){const n=14,pts=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,b=(i+0.5)/n*Math.PI*2;pts.push([cx+Math.cos(a)*rx,cy+Math.sin(a)*ry],[cx+Math.cos(b)*rx*1.16,cy+Math.sin(b)*ry*1.2])}
    // scallops: alternate points pushed out, smoothed into bumps
    P.pts=smooth(pts,0.28);
    for(const [k2,r2] of [[1.45,0.16],[1.85,0.09]]){const bx=cx-rx*0.55,by=cy+ry*k2;extra.push(Object.assign({},P,{pts:smooth(Array.from({length:10},(_,i)=>{const a=i/10*Math.PI*2;return [bx+Math.cos(a)*rx*r2,by+Math.sin(a)*rx*r2]})),sub:null}))}}
  else if(kind==='whisper'){P.pts=smooth(ell(24));P.dash='dash'}
  else if(kind==='box'){const w=rx*1.6,h=ry*0.9;P.pts=sm([[cx-w/2,cy-h/2],[cx+w/2,cy-h/2],[cx+w/2,cy+h/2],[cx-w/2,cy+h/2]]);P.join='miter'}
  const L=balloonLayer();L.vector.paths.push(P,...extra);window.SupVector&&window.SupVector.raster(L);C().pushHistory('Speech balloon');refresh();
  supHint('Balloon added — edit its shape with the Pen tool (P), add words with the Text tool (T)');
}

// artwork belongs under the Panels folder so the gutters stay clean
function underPanels(L){const top=S().layers,gi=top.findIndex(x=>x.type==='group'&&x.children&&x.children.some(c=>c.panels));if(gi<0)return;
  const where=(function f(a){for(let i=0;i<a.length;i++){if(a[i]===L)return [a,i];if(a[i].children){const r=f(a[i].children);if(r)return r}}})(top);if(!where)return;
  const [arr,i]=where;const inPanels=arr!==top&&top[gi].children===arr;if(arr===top&&i<gi)return;
  arr.splice(i,1);const g2=top.findIndex(x=>x.type==='group'&&x.children&&x.children.some(c=>c.panels));top.splice(g2,0,L);S().activeId=L.id}
/* ---------- speed lines, focus lines, screentone (live preview while the dialog is open) ---------- */
function rng(seed){let s=seed>>>0||1;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return ((s>>>0)%1e6)/1e6}}
function selBox(){const c=C();if(!c.hasSel())return null;const sc=c.selCanvas,d=sc.getContext('2d').getImageData(0,0,sc.width,sc.height).data;let x0=sc.width,y0=sc.height,x1=-1,y1=-1;
  for(let y=0;y<sc.height;y+=2)for(let x=0;x<sc.width;x+=2)if(d[(y*sc.width+x)*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}return x1<0?null:{x0,y0,x1,y1}}
function clipToSel(c){const core=C();if(!core.hasSel())return;const g=c.getContext('2d');g.save();g.globalCompositeOperation='destination-in';g.drawImage(core.selCanvas,0,0);g.restore()}
function taper(g,x1,y1,x2,y2,w0,w1){const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy)||1,nx=-dy/L,ny=dx/L;g.beginPath();g.moveTo(x1+nx*w0/2,y1+ny*w0/2);g.lineTo(x2+nx*w1/2,y2+ny*w1/2);g.lineTo(x2-nx*w1/2,y2-ny*w1/2);g.lineTo(x1-nx*w0/2,y1-ny*w0/2);g.closePath();g.fill()}
const GEN={
  focus:{title:'Focus lines',ctrl:[['count','Lines',40,400,160],['inner','Clear centre',5,90,42],['width','Thickness',1,40,10],['jitter','Ragged edge',0,60,22]],
    draw(c,v,seed){const W=c.width,H=c.height,g=c.getContext('2d'),R=rng(seed),b=selBox()||{x0:0,y0:0,x1:W,y1:H},cx=(b.x0+b.x1)/2,cy=(b.y0+b.y1)/2,rx=(b.x1-b.x0)/2*v.inner/100,ry=(b.y1-b.y0)/2*v.inner/100,far=Math.hypot(W,H);
      g.fillStyle=S().fore||'#000';for(let i=0;i<v.count;i++){const a=R()*Math.PI*2,j=1+R()*v.jitter/100*1.6,sx=cx+Math.cos(a)*rx*j,sy=cy+Math.sin(a)*ry*j;taper(g,sx,sy,cx+Math.cos(a)*far,cy+Math.sin(a)*far,0,v.width*(0.4+R()*1.2)*W/1000)}}},
  speed:{title:'Speed lines',ctrl:[['angle','Angle',0,180,0],['count','Lines',10,400,120],['width','Thickness',1,30,6],['len','Length',10,100,60]],
    draw(c,v,seed){const W=c.width,H=c.height,g=c.getContext('2d'),R=rng(seed),a=v.angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),D=Math.hypot(W,H),cx=W/2,cy=H/2;
      g.fillStyle=S().fore||'#000';for(let i=0;i<v.count;i++){const off=(R()-0.5)*D,along=(R()-0.5)*D*0.9,L=D*v.len/100*(0.3+R()*0.7),px=cx-dy*off+dx*along,py=cy+dx*off+dy*along,w=v.width*(0.4+R())*W/1000;
        taper(g,px,py,px+dx*L/2,py+dy*L/2,w,0);taper(g,px,py,px-dx*L/2,py-dy*L/2,w,0)}}},
  tone:{title:'Screentone',ctrl:[['tone','Tone %',5,95,30],['lpi','Dot spacing',3,40,10],['angle','Angle',0,90,45]],
    extra:'<label class="mgChk"><input type="checkbox" id="gFrom"> Shade from the active layer (darker = bigger dots)</label>',
    draw(c,v,seed,o){const W=c.width,H=c.height,g=c.getContext('2d'),s=Math.max(2,v.lpi*W/1600),a=v.angle*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a),D=Math.hypot(W,H);
      let lum=null;if(o.from){const A=C().getActive();if(A&&A.canvas){const t=C().mkCanvas(W,H),tg=t.getContext('2d');tg.drawImage(A.canvas,A.x||0,A.y||0);lum=tg.getImageData(0,0,W,H).data}}
      g.fillStyle=S().fore||'#000';const rMax=s*0.72;
      for(let i=-D/s;i<D/s;i++)for(let j=-D/s;j<D/s;j++){const x=W/2+(i*ca-j*sa)*s,y=H/2+(i*sa+j*ca)*s;if(x<-s||y<-s||x>W+s||y>H+s)continue;
        let t=v.tone/100;if(lum){const xi=Math.max(0,Math.min(W-1,x|0)),yi=Math.max(0,Math.min(H-1,y|0)),k=(yi*W+xi)*4;if(lum[k+3]<10)continue;t=1-(0.299*lum[k]+0.587*lum[k+1]+0.114*lum[k+2])/255}
        const r=Math.min(rMax,s*Math.sqrt(t/Math.PI));if(r<0.35)continue;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()}}},
};
function generator(kind){
  const G=GEN[kind],core=C(),W=S().docW,H=S().docH,v={};for(const c of G.ctrl)v[c[0]]=c[4];let seed=(Math.random()*1e9)|0,opt={from:false};
  const L=core.addLayer(G.title,core.mkCanvas(W,H));underPanels(L);
  // the dialog shows the picture itself (zoomed to your selection), so you can see what each slider does
  const sb=selBox(),pad=sb?Math.max(16,Math.round(Math.max(sb.x1-sb.x0,sb.y1-sb.y0)*0.08)):0;
  const view=sb?{x:Math.max(0,sb.x0-pad),y:Math.max(0,sb.y0-pad),w:Math.min(W,sb.x1+pad)-Math.max(0,sb.x0-pad),h:Math.min(H,sb.y1+pad)-Math.max(0,sb.y0-pad)}:{x:0,y:0,w:W,h:H};
  let pv=null,pq=false;
  const preview=()=>{if(pq||!pv)return;pq=true;requestAnimationFrame(()=>{pq=false;let flat;try{flat=core.getFlatCached()}catch(e){flat=core.getFlatCanvas()}
    const x=pv.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,pv.width,pv.height);x.imageSmoothingQuality='high';x.drawImage(flat,view.x,view.y,view.w,view.h,0,0,pv.width,pv.height)})};
  const paint=()=>{const g=L.canvas.getContext('2d');g.clearRect(0,0,W,H);G.draw(L.canvas,v,seed,opt);clipToSel(L.canvas);refresh();preview()};
  let done=false;
  const box=UI().openModal(`<h2>${esc(G.title)}</h2><div class="mgGen"><canvas id="gPrev" aria-label="Preview"></canvas><div class="mgSet">${G.ctrl.map(c=>`<label>${esc(c[1])}<input type="range" data-k="${c[0]}" min="${c[2]}" max="${c[3]}" value="${c[4]}"><span>${c[4]}</span></label>`).join('')}${G.extra||''}</div></div>
    <p class="mgHint">${core.hasSel()?'Drawn inside your selection.':'Tip: make a selection first to keep it inside one area or panel.'} Uses your foreground colour.</p>
    <div class="btnRow"><button class="btn" id="gNew" title="Same settings, different random lines">${ico('rotate-cw')} Shuffle</button><span style="flex:1"></span><button class="btn" id="gNo">Cancel</button><button class="btn primary" id="gOk">Add</button></div>`);
  try{box.classList.add('wide')}catch(e){}
  pv=box.querySelector('#gPrev');{const mw=Math.min(460,innerWidth*0.42),mh=Math.min(420,innerHeight*0.5),k=Math.min(mw/view.w,mh/view.h);pv.width=Math.max(60,Math.round(view.w*k));pv.height=Math.max(60,Math.round(view.h*k))}
  box.querySelectorAll('[data-k]').forEach(r=>r.oninput=()=>{v[r.dataset.k]=+r.value;r.nextElementSibling.textContent=r.value;paint()});
  const fr=box.querySelector('#gFrom');if(fr)fr.onchange=()=>{opt.from=fr.checked;paint()};
  box.querySelector('#gNew').onclick=()=>{seed=(Math.random()*1e9)|0;paint()};
  const cancel=()=>{if(done)return;done=true;const p=(function f(a){for(let i=0;i<a.length;i++){if(a[i]===L)return [a,i];if(a[i].children){const r=f(a[i].children);if(r)return r}}})(S().layers);if(p)p[0].splice(p[1],1);refresh()};
  box.querySelector('#gNo').onclick=()=>{cancel();window.supCloseModal()};
  box.querySelector('#gOk').onclick=()=>{done=true;core.pushHistory(G.title);window.supCloseModal();toast(G.title+' added on their own layer')};
  // closing the dialog any other way (Esc, ×) also cancels
  const mo=new MutationObserver(()=>{if(!document.body.contains(box)){mo.disconnect();cancel()}});mo.observe(document.body,{childList:true,subtree:true});
  paint();
}

/* ---------- menus, new-page presets, styles ---------- */
function boot(){
  try{const M=UI().MENUS;if(!M.some(m=>m.label==='Comic')){const at=M.findIndex(m=>m.label==='View');
    M.splice(at<0?M.length:at,0,{label:'Comic',items:[
      {label:'Panel layout…',fn:()=>openLayout()},
      {label:'Select panel',fn:selectPanel},
      {label:'—'},
      {label:'Speech balloon',sub:[{label:'Speech',fn:()=>balloon('speech')},{label:'Shout',fn:()=>balloon('shout')},{label:'Thought',fn:()=>balloon('thought')},{label:'Whisper',fn:()=>balloon('whisper')},{label:'Narration box',fn:()=>balloon('box')}]},
      {label:'Focus lines…',fn:()=>generator('focus')},
      {label:'Speed lines…',fn:()=>generator('speed')},
      {label:'Screentone…',fn:()=>generator('tone')},
      {label:'—'},
      {label:'Inking pens',sub:['G-pen','Maru pen','Kabura pen','Brush pen'].map(n=>({label:n,fn:()=>usePen(n)}))},
    ]});UI().buildMenus&&UI().buildMenus()}}catch(e){console.warn(e)}
  const st=document.createElement('style');st.textContent=`
.mgWrap{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap}.mgLeft{flex:1 1 300px;min-width:280px}.mgRight{flex:0 0 auto;display:flex;flex-direction:column;gap:8px;align-items:center}
#mgCv{background:#fff;border-radius:min(var(--rad,0px),4px);box-shadow:0 6px 24px rgba(0,0,0,.35);cursor:crosshair;touch-action:none;max-width:100%}
.mgCats{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:10px}.mgCats button{padding:5px 11px;border-radius:min(var(--rad,0px),6px);border:1px solid var(--line);background:transparent;color:inherit;cursor:pointer;font-size:12px}.mgCats button.on{background:var(--accent,#3b82f6);border-color:transparent;color:#fff}
.mgPresets{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px;max-height:300px;overflow:auto;padding:2px;margin-bottom:12px}
.mgPresets button{display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 4px;border:1px solid var(--line);border-radius:min(var(--rad,0px),8px);background:transparent;color:var(--dim);cursor:pointer;font-size:11px}
.mgPresets button:hover{border-color:var(--accent,#3b82f6);color:var(--txt,#e8e8ec)}.mgPresets canvas{border-radius:min(var(--rad,0px),2px)}
.mgSet{display:flex;flex-direction:column;gap:8px}.mgSet label{display:grid;grid-template-columns:96px 1fr 52px;align-items:center;gap:8px;font-size:12px;color:var(--dim)}
.mgSet label span{text-align:right;font-variant-numeric:tabular-nums}.mgSet label.mgChk{display:flex;gap:8px}.mgCols{display:flex;gap:6px;grid-column:2/4}
.mgGen{display:flex;gap:18px;align-items:center;flex-wrap:wrap}.mgGen>.mgSet{flex:1 1 260px}
#gPrev{flex:none;border-radius:min(var(--rad,0px),6px);background:#fff;box-shadow:0 6px 24px rgba(0,0,0,.35);max-width:100%}
.mgHint{color:var(--dim);font-size:12px;line-height:1.5;margin:10px 0 0}.mgTools{display:flex;gap:6px;align-items:center}.mgCount{color:var(--dim);font-size:12px;margin-left:6px}
body.mgPicking #overlayCanvasEl,body.mgPicking #displayCanvasEl{cursor:crosshair!important}`;
  document.head.appendChild(st);
}
// pens tuned for inking: pressure-sensitive, crisp, steady
const PENS={'G-pen':{size:9,hardness:100,opacity:100,flow:100,spacing:4,smooth:45},'Maru pen':{size:3,hardness:100,opacity:100,flow:100,spacing:3,smooth:35},'Kabura pen':{size:5,hardness:100,opacity:100,flow:100,spacing:3,smooth:40},'Brush pen':{size:16,hardness:92,opacity:100,flow:100,spacing:4,smooth:55}};
function usePen(n){const p=PENS[n],B=S().brush;Object.assign(B,{size:p.size,hardness:p.hardness,opacity:p.opacity,flow:p.flow,spacing:p.spacing});S().brushSmooth=p.smooth;S().brushSmoothOn=true;
  try{UI().setTool('brush');UI().buildOptions&&UI().buildOptions()}catch(e){}toast(n+' ready — pen pressure changes the line weight')}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,90));else setTimeout(boot,90);

window.SupManga={openLayout,apply,selectPanel,balloon,generator,usePen,PRESETS,cut,build};
})();
