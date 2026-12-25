/* Supreme pro tools: Photoshop-style tool families that plug into the tool engine
   through window.SupToolExt and draw on the canvas overlay through window.SupOverlayHooks.

     Marquees ......... Elliptical marquee (built in), Single row, Single column
     Lassos ........... Polygonal lasso (click points, click the start or double-click to close)
     Smart selects .... Object selection (drag a box / click an object; hover shows what it would pick)
                        Quick selection (paint over an area and it grows to the edges)
     Frame ............ draws a placeholder frame; drop or place an image and it fills (or fits) the frame
     Eyedropper family  Color sampler (up to 10 live points), Ruler (measure + straighten), Note, Count, Reference image (supreme-refs.js)
     Gradient ......... live, editable on-canvas gradient: start/end handles, a midpoint slider (diamond),
                        5 types, multi-stop editor with smoothness, opacity, reverse, dither
     Hand ............. flick panning with momentum, Fit / Fill / 100% buttons
     Grid + guides .... grid with spacing/subdivisions/style, guide layouts, lock/clear, snap-to-grid

   Exposes window.SupPro = {exportDoc, importDoc, grad, …}. Classic script, shared globals. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const $=(s)=>document.querySelector(s);
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ov=()=>document.getElementById('overlayCanvasEl');
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* ---------------- icons ---------------- */
const I=window.SupIcons||{};
Object.assign(I,{
  'ellipse-dashed':'<ellipse cx="12" cy="12" rx="9" ry="7" stroke-dasharray="3 2.4"/>',
  'row-marquee':'<path d="M3 12h3M9 12h3M15 12h3M20 12h1"/><path d="M3 9v6M21 9v6"/>',
  'col-marquee':'<path d="M12 3v3M12 9v3M12 15v3M12 20v1"/><path d="M9 3h6M9 21h6"/>',
  'poly-lasso':'<path d="M4 17 6.5 5l6.5 4 6-4-2 11-7.5 2.5z" stroke-dasharray="3 2"/><circle cx="4" cy="17" r="1.8"/>',
  'obj-select':'<path d="M3 7V3h4M17 3h4v4M3 17v4h4"/><path d="M8 8h5v4H8z" stroke-dasharray="2 2"/><path d="m13 13 8 3-3.2 1.4L16.4 21z"/>',
  'quick-select':'<circle cx="9.5" cy="9.5" r="6" stroke-dasharray="3 2.2"/><path d="m14 14 6.5 6.5"/><circle cx="9.5" cy="9.5" r="1.5"/>',
  'frame':'<rect x="3" y="3" width="18" height="18" rx="1"/><path d="m3 3 18 18M21 3 3 21"/>',
  'sampler':'<path d="m2 22 1-1h3l9-9"/><path d="M3 21v-3l9-9"/><path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3l.4.4Z"/><circle cx="18.5" cy="18.5" r="2.5"/><path d="M18.5 14.5v1.5M18.5 21v1.5M14.5 18.5H16M21 18.5h1.5"/>',
  'ruler':'<path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/>',
  'count':'<path d="M3 8.5 5 7v10M3 17h4"/><path d="M9.5 8.6a2 2 0 0 1 3.9.4c0 2-3.9 4.2-3.9 8h4"/><path d="M16 7h4l-2.2 3.6a3 3 0 1 1-2.3 5.2"/>',
  'more-h':'<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  'menu':'<path d="M4 6h16M4 12h16M4 18h16"/>',
  'deselect':'<path d="M5 3a2 2 0 0 0-2 2M19 3a2 2 0 0 1 2 2M21 19a2 2 0 0 1-2 2M5 21a2 2 0 0 1-2-2M9 3h1M9 21h1M14 3h1M14 21h1M3 9v1M21 9v1M3 14v1M21 14v1"/><path d="m9 9 6 6M15 9l-6 6"/>',
  'external-link':'<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  'file':'<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/>',
  'clipboard':'<rect x="8" y="2" width="8" height="4" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  'portrait':'<rect x="6" y="2" width="12" height="20" rx="1.5"/><circle cx="12" cy="9" r="2.5"/><path d="M8 17c1-2.5 7-2.5 8 0"/>',
  'landscape':'<rect x="2" y="5" width="20" height="14" rx="1.5"/><circle cx="12" cy="10.5" r="2.5"/><path d="M8 17c1-2.5 7-2.5 8 0"/>',
  'grad-linear':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 3v18M11 3v18" opacity=".5"/><path d="M15 3v18" opacity=".25"/>',
  'grad-radial':'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5" opacity=".45"/>',
  'grad-angle':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 12V3M12 12l6.5 6.5" /><path d="M12 7a5 5 0 0 1 3.5 8.5" opacity=".5"/>',
  'grad-reflected':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 3v18"/><path d="M8 3v18M16 3v18" opacity=".45"/>',
  'grad-diamond':'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m12 7 5 5-5 5-5-5z"/><path d="m12 10 2 2-2 2-2-2z" opacity=".5"/>',
  'crosshair':'<circle cx="12" cy="12" r="9"/><path d="M22 12h-4M6 12H2M12 6V2M12 22v-4"/>',
  'chart':'<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-6"/>',
  'settings':'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
  'ban':'<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  'unlink-2':'<path d="M15 7h2a5 5 0 0 1 0 10h-2"/><path d="M9 17H7A5 5 0 0 1 7 7h2"/>',
  'refresh':'<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
});

/* ---------------- shared helpers ---------------- */
function scr(){const o=ov();if(!o)return 1;const r=o.getBoundingClientRect();return r.width/Math.max(1,S().docW)} // screen px per doc px
function render(){try{C().render()}catch(e){}}
function afterSel(){
  try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
  render();try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}
}
function modeOf(e){if(e&&e.shiftKey&&e.altKey)return 'int';if(e&&e.shiftKey)return 'add';if(e&&e.altKey)return 'sub';return S().selMode||'new'}
function maskCanvas(){return C().mkCanvas(S().docW,S().docH)}
function selEmpty(){try{return !C().hasSel()}catch(e){return true}}
/* apply a white/alpha mask canvas (doc size) to the selection with a selection mode */
function commitMask(m,mode){
  C().selEnsure();const sc=C().selCanvas,g=sc.getContext('2d');
  const fr=+S().feather||0;let src=m;
  if(fr>0)src=C().softCopy(m,fr);
  g.save();g.setTransform(1,0,0,1,0,0);
  if(mode==='new'||!mode){g.globalCompositeOperation='copy';g.drawImage(src,0,0)}
  else if(mode==='add'){g.globalCompositeOperation='source-over';g.drawImage(src,0,0)}
  else if(mode==='sub'){g.globalCompositeOperation='destination-out';g.drawImage(src,0,0)}
  else{g.globalCompositeOperation='destination-in';g.drawImage(src,0,0)}
  g.restore();
  S().selPath={kind:'mask'};
  if(selEmpty()){try{C().selClear(true)}catch(e){}}
  C().pushHistory('Selection');afterSel();
}
function hit(p,q,px){return Math.hypot(p.x-q.x,p.y-q.y)*scr()<=(px||8)}

/* luminance-ish Lab conversion for segmentation */
const SRGB=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;SRGB[i]=c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)}
function fLab(t){return t>0.008856?Math.cbrt(t):7.787*t+16/116}
function toLab(d,n){
  const lab=new Float32Array(n*3);
  for(let i=0,j=0;i<n;i++,j+=4){const r=SRGB[d[j]],g=SRGB[d[j+1]],b=SRGB[d[j+2]];
    const X=fLab((r*0.4124+g*0.3576+b*0.1805)/0.95047),Y=fLab(r*0.2126+g*0.7152+b*0.0722),Z=fLab((r*0.0193+g*0.1192+b*0.9505)/1.08883);
    lab[i*3]=116*Y-16;lab[i*3+1]=500*(X-Y);lab[i*3+2]=200*(Y-Z)}
  return lab;
}
/* the picture the smart selectors look at: everything visible, or just the active layer */
function sourceCanvas(){
  if(S().selSampleAll===false){const A=C().getActive();if(A&&A.canvas){const c=maskCanvas();c.getContext('2d').drawImage(A.canvas,A.x||0,A.y||0);return c}}
  return C().getFlatCached?C().getFlatCached():C().getFlatCanvas();
}
let ana=null;
function analysis(maxDim){
  const key=S().hIndex+'|'+S().docW+'x'+S().docH+'|'+(S().selSampleAll===false?'L'+S().activeId:'A')+'|'+maxDim;
  if(ana&&ana.key===key)return ana;
  const src=sourceCanvas(),sc=Math.min(1,maxDim/Math.max(S().docW,S().docH));
  const w=Math.max(1,Math.round(S().docW*sc)),h=Math.max(1,Math.round(S().docH*sc));
  const c=C().mkCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,w,h);
  const d=g.getImageData(0,0,w,h).data,n=w*h,alpha=new Uint8Array(n);for(let i=0;i<n;i++)alpha[i]=d[i*4+3];
  ana={key,w,h,sc,lab:toLab(d,n),alpha};return ana;
}
function kmeans(pts,k,iters){ // pts: array of [L,a,b]
  if(!pts.length)return [];k=Math.min(k,pts.length);
  const cen=[];for(let i=0;i<k;i++)cen.push(pts[Math.floor((i+0.5)*pts.length/k)].slice());
  const as=new Int32Array(pts.length);
  for(let it=0;it<iters;it++){
    for(let i=0;i<pts.length;i++){let b=0,bd=1e18;for(let c=0;c<k;c++){const dx=pts[i][0]-cen[c][0],dy=pts[i][1]-cen[c][1],dz=pts[i][2]-cen[c][2],dd=dx*dx+dy*dy+dz*dz;if(dd<bd){bd=dd;b=c}}as[i]=b}
    const sum=cen.map(()=>[0,0,0,0]);for(let i=0;i<pts.length;i++){const s=sum[as[i]];s[0]+=pts[i][0];s[1]+=pts[i][1];s[2]+=pts[i][2];s[3]++}
    for(let c=0;c<k;c++)if(sum[c][3])cen[c]=[sum[c][0]/sum[c][3],sum[c][1]/sum[c][3],sum[c][2]/sum[c][3]];
  }
  return cen;
}
function minD(cen,L,a,b){let bd=1e18;for(const c of cen){const dx=L-c[0],dy=a-c[1],dz=b-c[2],dd=dx*dx+dy*dy+dz*dz;if(dd<bd)bd=dd}return Math.sqrt(bd)}

/* ---- Object selection: colour-model segmentation inside a box (GrabCut-style, light) ---- */
function segment(rect){
  const D=S().docW,H=S().docH;
  let x0=clamp(Math.min(rect.x0,rect.x1),0,D),y0=clamp(Math.min(rect.y0,rect.y1),0,H),x1=clamp(Math.max(rect.x0,rect.x1),0,D),y1=clamp(Math.max(rect.y0,rect.y1),0,H);
  if(x1-x0<4||y1-y0<4)return null;
  const mx=Math.round((x1-x0)*0.12)+4,my=Math.round((y1-y0)*0.12)+4;
  const cx0=Math.max(0,Math.floor(x0-mx)),cy0=Math.max(0,Math.floor(y0-my)),cx1=Math.min(D,Math.ceil(x1+mx)),cy1=Math.min(H,Math.ceil(y1+my));
  const cw=cx1-cx0,ch=cy1-cy0,sc=Math.min(1,340/Math.max(cw,ch));
  const w=Math.max(4,Math.round(cw*sc)),h=Math.max(4,Math.round(ch*sc)),n=w*h;
  const c=C().mkCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(sourceCanvas(),cx0,cy0,cw,ch,0,0,w,h);
  const d=g.getImageData(0,0,w,h).data,lab=toLab(d,n);
  const ix0=Math.round((x0-cx0)*sc),iy0=Math.round((y0-cy0)*sc),ix1=Math.round((x1-cx0)*sc),iy1=Math.round((y1-cy0)*sc);
  const inR=(x,y)=>x>=ix0&&x<ix1&&y>=iy0&&y<iy1;
  const touchesEdge={l:cx0===0&&ix0<=1,t:cy0===0&&iy0<=1,r:cx1===D&&ix1>=w-1,b:cy1===H&&iy1>=h-1};
  // transparency is the strongest cue when the art sits on a transparent layer
  let tr=0,tot=0;for(let y=iy0;y<iy1;y++)for(let x=ix0;x<ix1;x++){tot++;if(d[(y*w+x)*4+3]<24)tr++}
  const useAlpha=tr>tot*0.04;
  const bgS=[],fgS=[],step=Math.max(1,Math.floor(Math.sqrt(n/4000)));
  const bx=Math.max(2,Math.round((ix1-ix0)*0.14)),by=Math.max(2,Math.round((iy1-iy0)*0.14));
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){const i=y*w+x,P=[lab[i*3],lab[i*3+1],lab[i*3+2]];
    if(useAlpha&&d[i*4+3]<24)continue;
    if(!inR(x,y)||x<ix0+2||x>=ix1-2||y<iy0+2||y>=iy1-2){
      // a box drawn right up to the picture edge has no outside there: don't learn "background" from that side
      const edgeSide=(touchesEdge.l&&x<ix0+2)||(touchesEdge.r&&x>=ix1-2)||(touchesEdge.t&&y<iy0+2)||(touchesEdge.b&&y>=iy1-2);
      if(!edgeSide||!inR(x,y))bgS.push(P)}
    else if(x>=ix0+bx&&x<ix1-bx&&y>=iy0+by&&y<iy1-by)fgS.push(P)}
  let fgC=kmeans(fgS,6,7),bgC=kmeans(bgS.length?bgS:[[100,0,0]],6,7);
  const p=new Float32Array(n);
  const score=()=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;
    if(!inR(x,y)){p[i]=0;continue}
    if(useAlpha){const a=d[i*4+3];if(a<24){p[i]=0;continue}}
    const L=lab[i*3],A=lab[i*3+1],B=lab[i*3+2],dF=minD(fgC,L,A,B),dB=minD(bgC,L,A,B);
    let v=dB/(dF+dB+1e-6);
    if(useAlpha)v=Math.max(v,0.7);
    // a soft prior: the middle of the box is more likely the object
    const ux=(x-(ix0+ix1)/2)/Math.max(1,(ix1-ix0)/2),uy=(y-(iy0+iy1)/2)/Math.max(1,(iy1-iy0)/2);v=v*0.85+0.15*(1-Math.min(1,Math.hypot(ux,uy)));
    p[i]=v}};
  const smooth=(iters)=>{const q=new Float32Array(n);for(let it=0;it<iters;it++){
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!inR(x,y)){q[i]=0;continue}let s=p[i],ws=1;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=w||Y>=h)continue;const j=Y*w+X;
        const e0=lab[i*3]-lab[j*3],e1=lab[i*3+1]-lab[j*3+1],e2=lab[i*3+2]-lab[j*3+2],wt=Math.exp(-(e0*e0+e1*e1+e2*e2)/(2*14*14));s+=p[j]*wt;ws+=wt}
      q[i]=s/ws}p.set(q)}};
  score();smooth(3);
  // refine the colour models from the first guess, then score again
  const fg2=[],bg2=[];for(let i=0;i<n;i+=step){const P=[lab[i*3],lab[i*3+1],lab[i*3+2]];if(p[i]>0.62)fg2.push(P);else if(p[i]<0.38&&!(useAlpha&&d[i*4+3]<24))bg2.push(P)}
  if(fg2.length>30)fgC=kmeans(fg2,6,6);if(bg2.length>30)bgC=kmeans(bgS.concat(bg2.length>4000?bg2.filter((_,i)=>i%2===0):bg2),7,6);
  score();smooth(4);
  let m=new Uint8Array(n);for(let i=0;i<n;i++)m[i]=p[i]>0.5?1:0;
  // morphological close (fills hairline gaps), then keep the main object(s)
  const morph=(src,dil)=>{const o=new Uint8Array(n);for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=dil?0:1;for(let dy=-1;dy<=1&&(dil?!v:v);dy++)for(let dx=-1;dx<=1;dx++){const X=x+dx,Y=y+dy;const s=(X<0||Y<0||X>=w||Y>=h)?0:src[Y*w+X];if(dil&&s){v=1;break}if(!dil&&!s){v=0;break}}o[y*w+x]=v}return o};
  m=morph(morph(m,true),false);
  const lbl=new Int32Array(n),sizes=[0];let cur=0;const st=[];
  for(let i=0;i<n;i++){if(!m[i]||lbl[i])continue;cur++;let sz=0;st.push(i);lbl[i]=cur;while(st.length){const k=st.pop();sz++;const x=k%w,y=(k/w)|0;
    if(x>0&&m[k-1]&&!lbl[k-1]){lbl[k-1]=cur;st.push(k-1)}if(x<w-1&&m[k+1]&&!lbl[k+1]){lbl[k+1]=cur;st.push(k+1)}
    if(y>0&&m[k-w]&&!lbl[k-w]){lbl[k-w]=cur;st.push(k-w)}if(y<h-1&&m[k+w]&&!lbl[k+w]){lbl[k+w]=cur;st.push(k+w)}}sizes.push(sz)}
  if(cur===0)return null;
  let big=1;for(let l=2;l<=cur;l++)if(sizes[l]>sizes[big])big=l;
  for(let i=0;i<n;i++)m[i]=lbl[i]&&(lbl[i]===big||sizes[lbl[i]]>=sizes[big]*0.22)?1:0;
  // fill small enclosed holes (keeps real holes like the inside of a ring)
  const out=new Uint8Array(n),q2=[];for(let x=0;x<w;x++){q2.push(x,(h-1)*w+x)}for(let y=0;y<h;y++){q2.push(y*w,y*w+w-1)}
  for(const s of q2)if(!m[s]&&!out[s])out[s]=1;
  let qi=0;const qa=q2.filter(s=>out[s]);while(qi<qa.length){const k=qa[qi++],x=k%w,y=(k/w)|0;const nb=[x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1];for(const j of nb)if(j>=0&&!m[j]&&!out[j]){out[j]=1;qa.push(j)}}
  let area=0;for(let i=0;i<n;i++)area+=m[i];
  // holes: flood each enclosed region and only fill small ones
  const seen=new Uint8Array(n);for(let i=0;i<n;i++){if(m[i]||out[i]||seen[i])continue;const reg=[i];seen[i]=1;let r=0;while(r<reg.length){const k=reg[r++],x=k%w,y=(k/w)|0;const nb=[x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1];for(const j of nb)if(j>=0&&!m[j]&&!out[j]&&!seen[j]){seen[j]=1;reg.push(j)}}
    if(reg.length<area*0.06)for(const k of reg)m[k]=1}
  // upscale into a full-document mask with clean anti-aliased edges
  const sm=C().mkCanvas(w,h),sx=sm.getContext('2d'),id=sx.createImageData(w,h);for(let i=0;i<n;i++){id.data[i*4]=id.data[i*4+1]=id.data[i*4+2]=255;id.data[i*4+3]=m[i]?255:0}sx.putImageData(id,0,0);
  const M=maskCanvas(),mx2=M.getContext('2d',{willReadFrequently:true});mx2.imageSmoothingEnabled=true;mx2.imageSmoothingQuality='high';
  mx2.filter='blur('+Math.max(0.6,0.6/sc)+'px)';mx2.drawImage(sm,0,0,w,h,cx0,cy0,cw,ch);mx2.filter='none';
  const bx0=Math.max(0,cx0-2),by0=Math.max(0,cy0-2),bw=Math.min(D,cx1+2)-bx0,bh=Math.min(H,cy1+2)-by0;
  if(bw>0&&bh>0){const im=mx2.getImageData(bx0,by0,bw,bh),a=im.data;for(let i=3;i<a.length;i+=4){const v=a[i];a[i]=v<70?0:v>185?255:Math.round((v-70)*255/115)}mx2.putImageData(im,bx0,by0)}
  return M;
}
/* region the cursor is over (object finder hover / click-to-select) */
function regionAt(pt){
  const A=analysis(420),w=A.w,h=A.h,x=Math.floor(pt.x*A.sc),y=Math.floor(pt.y*A.sc);if(x<0||y<0||x>=w||y>=h)return null;
  const lab=A.lab,s0=y*w+x;if(A.alpha[s0]<20)return null;
  const reg=new Uint8Array(w*h),st=[s0];reg[s0]=1;let mL=lab[s0*3],mA=lab[s0*3+1],mB=lab[s0*3+2],cnt=1;let x0=x,x1=x,y0=y,y1=y;
  const T=16,G=11;
  while(st.length&&cnt<w*h*0.85){const k=st.pop(),kx=k%w,ky=(k/w)|0;
    for(const j of [kx>0?k-1:-1,kx<w-1?k+1:-1,ky>0?k-w:-1,ky<h-1?k+w:-1]){if(j<0||reg[j])continue;if(A.alpha[j]<20)continue;
      const dL=lab[j*3]-mL,dA=lab[j*3+1]-mA,dB=lab[j*3+2]-mB,de=Math.sqrt(dL*dL+dA*dA+dB*dB);
      const gL=lab[j*3]-lab[k*3],gA=lab[j*3+1]-lab[k*3+1],gB=lab[j*3+2]-lab[k*3+2],ge=Math.sqrt(gL*gL+gA*gA+gB*gB);
      if(de<T*1.6&&ge<G){reg[j]=1;st.push(j);cnt++;mL+=(lab[j*3]-mL)/cnt;mA+=(lab[j*3+1]-mA)/cnt;mB+=(lab[j*3+2]-mB)/cnt;
        const jx=j%w,jy=(j/w)|0;if(jx<x0)x0=jx;if(jx>x1)x1=jx;if(jy<y0)y0=jy;if(jy>y1)y1=jy}}}
  return {reg,w,h,sc:A.sc,cnt,box:{x0:x0/A.sc,y0:y0/A.sc,x1:(x1+1)/A.sc,y1:(y1+1)/A.sc},frac:cnt/(w*h)};
}
function regionCanvas(R,rgba){const c=C().mkCanvas(R.w,R.h),g=c.getContext('2d'),id=g.createImageData(R.w,R.h);for(let i=0;i<R.reg.length;i++)if(R.reg[i]){id.data[i*4]=rgba[0];id.data[i*4+1]=rgba[1];id.data[i*4+2]=rgba[2];id.data[i*4+3]=rgba[3]}g.putImageData(id,0,0);return c}

/* ================= tools ================= */
const EXT={};
let hoverReg=null,hoverT=0;
EXT.objsel={
  down(p,e){this.d={x0:p.x,y0:p.y,x1:p.x,y1:p.y,mode:modeOf(e),lasso:S().objMode==='lasso',pts:[p]}},
  move(p){const d=this.d;if(!d)return;d.x1=p.x;d.y1=p.y;if(d.lasso)d.pts.push(p);render()},
  up(p,e){const d=this.d;this.d=null;if(!d)return;
    let rect=null;
    if(d.lasso&&d.pts.length>3){let a=1e9,b=1e9,c=-1e9,f=-1e9;for(const q of d.pts){a=Math.min(a,q.x);b=Math.min(b,q.y);c=Math.max(c,q.x);f=Math.max(f,q.y)}rect={x0:a,y0:b,x1:c,y1:f}}
    else if(Math.abs(d.x1-d.x0)*scr()>5&&Math.abs(d.y1-d.y0)*scr()>5)rect={x0:d.x0,y0:d.y0,x1:d.x1,y1:d.y1};
    else{ // click: select the object under the cursor
      const R=regionAt(p);
      if(!R||R.frac>0.9||R.frac<0.0004){toast(R&&R.frac>0.9?'That looks like the background — drag a box around the object':'Nothing to pick there — drag a box around the object');render();return}
      const b=R.box,pad=Math.max(6,(b.x1-b.x0)*0.08,(b.y1-b.y0)*0.08);rect={x0:b.x0-pad,y0:b.y0-pad,x1:b.x1+pad,y1:b.y1+pad};
    }
    const busy=document.body;busy.style.cursor='progress';
    setTimeout(()=>{try{const M=segment(rect);busy.style.cursor='';
      if(!M){toast('Couldn’t find an object there');render();return}
      if(d.lasso){const g=M.getContext('2d');g.globalCompositeOperation='destination-in';g.beginPath();d.pts.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fillStyle='#fff';g.fill()}
      commitMask(M,d.mode);hoverReg=null}catch(err){busy.style.cursor='';console.warn(err);toast('Object selection failed: '+(err.message||err))}},10);
  },
  hover(p){if(S().objFinder===false)return;const now=performance.now();clearTimeout(this.ht);this.ht=setTimeout(()=>{try{const R=regionAt(p);hoverReg=R&&R.frac<0.9&&R.frac>0.0004?{R,cv:regionCanvas(R,[60,140,255,95])}:null;render()}catch(e){}},90)},
  overlay(x){const d=this.d;
    if(hoverReg&&!d){x.imageSmoothingEnabled=true;x.drawImage(hoverReg.cv,0,0,S().docW,S().docH)}
    if(d){x.lineWidth=1/scr();x.setLineDash([5/scr(),4/scr()]);x.strokeStyle='#fff';
      if(d.lasso){x.beginPath();d.pts.forEach((q,i)=>i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y));x.stroke();x.strokeStyle='#000';x.lineDashOffset=5/scr();x.stroke()}
      else{x.strokeRect(Math.min(d.x0,d.x1),Math.min(d.y0,d.y1),Math.abs(d.x1-d.x0),Math.abs(d.y1-d.y0));x.strokeStyle='#000';x.lineDashOffset=5/scr();x.strokeRect(Math.min(d.x0,d.x1),Math.min(d.y0,d.y1),Math.abs(d.x1-d.x0),Math.abs(d.y1-d.y0))}}}
};
/* quick selection: paint and the selection grows to similar colours, stopping at edges */
EXT.quicksel={
  down(p,e){const mode=modeOf(e);this.d={mode:(mode==='new'&&!selEmpty())?'add':mode,acc:null,last:null};this.grow(p)},
  move(p){if(this.d)this.grow(p)},
  grow(p){const d=this.d;if(d.last&&Math.hypot(p.x-d.last.x,p.y-d.last.y)<(S().qsSize||30)*0.25)return;d.last=p;
    const A=analysis(700),w=A.w,h=A.h;if(!d.acc)d.acc=new Uint8Array(w*h);
    const r=Math.max(1,(S().qsSize||30)*A.sc/2),cx=p.x*A.sc,cy=p.y*A.sc,lab=A.lab;
    // colour stats under the brush
    let mL=0,mA=0,mB=0,cn=0;for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){if(x<0||y<0||x>=w||y>=h||(x-cx)*(x-cx)+(y-cy)*(y-cy)>r*r)continue;const i=y*w+x;if(A.alpha[i]<20)continue;mL+=lab[i*3];mA+=lab[i*3+1];mB+=lab[i*3+2];cn++}
    if(!cn)return;mL/=cn;mA/=cn;mB/=cn;
    let vL=0;for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){if(x<0||y<0||x>=w||y>=h||(x-cx)*(x-cx)+(y-cy)*(y-cy)>r*r)continue;const i=y*w+x;const a=lab[i*3]-mL,b=lab[i*3+1]-mA,c=lab[i*3+2]-mB;vL+=a*a+b*b+c*c}
    const T=Math.min(34,12+Math.sqrt(vL/cn)*1.6),R=r*9,st=[];
    for(let y=Math.floor(cy-r);y<=cy+r;y++)for(let x=Math.floor(cx-r);x<=cx+r;x++){if(x<0||y<0||x>=w||y>=h||(x-cx)*(x-cx)+(y-cy)*(y-cy)>r*r)continue;const i=y*w+x;if(!d.acc[i]){d.acc[i]=2;st.push(i)}}
    while(st.length){const k=st.pop(),kx=k%w,ky=(k/w)|0;
      for(const j of [kx>0?k-1:-1,kx<w-1?k+1:-1,ky>0?k-w:-1,ky<h-1?k+w:-1]){if(j<0||d.acc[j])continue;const jx=j%w,jy=(j/w)|0;if((jx-cx)*(jx-cx)+(jy-cy)*(jy-cy)>R*R)continue;if(A.alpha[j]<20)continue;
        const a=lab[j*3]-mL,b=lab[j*3+1]-mA,c=lab[j*3+2]-mB,g0=lab[j*3]-lab[k*3],g1=lab[j*3+1]-lab[k*3+1],g2=lab[j*3+2]-lab[k*3+2];
        if(Math.sqrt(a*a+b*b+c*c)<T&&Math.sqrt(g0*g0+g1*g1+g2*g2)<T*0.7){d.acc[j]=1;st.push(j)}}}
    d.cv=null;render()},
  up(){const d=this.d;this.d=null;if(!d||!d.acc)return;const A=analysis(700);
    const sm=regionCanvas({reg:d.acc,w:A.w,h:A.h},[255,255,255,255]),M=maskCanvas(),g=M.getContext('2d',{willReadFrequently:true});g.imageSmoothingEnabled=true;g.filter='blur('+Math.max(0.6,0.5/A.sc)+'px)';g.drawImage(sm,0,0,S().docW,S().docH);g.filter='none';
    const im=g.getImageData(0,0,M.width,M.height),a=im.data;for(let i=3;i<a.length;i+=4){const v=a[i];a[i]=v<80?0:v>175?255:Math.round((v-80)*255/95)}g.putImageData(im,0,0);
    commitMask(M,d.mode)},
  overlay(x){const d=this.d;if(d&&d.acc){const A=analysis(700);if(!d.cv)d.cv=regionCanvas({reg:d.acc,w:A.w,h:A.h},[60,140,255,110]);x.drawImage(d.cv,0,0,S().docW,S().docH)}
    if(this.cur){x.lineWidth=1.2/scr();x.strokeStyle='rgba(255,255,255,.9)';x.beginPath();x.arc(this.cur.x,this.cur.y,(S().qsSize||30)/2,0,7);x.stroke();x.strokeStyle='rgba(0,0,0,.6)';x.setLineDash([3/scr(),3/scr()]);x.stroke()}},
  hover(p){this.cur=p;render()}
};
/* single row / column marquee */
EXT.rowsel={down(p,e){const M=maskCanvas(),g=M.getContext('2d');g.fillStyle='#fff';g.fillRect(0,clamp(Math.floor(p.y),0,S().docH-1),S().docW,1);commitMask(M,modeOf(e))},move(){},up(){}};
EXT.colsel={down(p,e){const M=maskCanvas(),g=M.getContext('2d');g.fillStyle='#fff';g.fillRect(clamp(Math.floor(p.x),0,S().docW-1),0,1,S().docH);commitMask(M,modeOf(e))},move(){},up(){}};
/* polygonal lasso */
const poly={pts:null,mode:'new',cur:null};
function polyClose(){if(!poly.pts||poly.pts.length<3){poly.pts=null;render();return}const M=maskCanvas(),g=M.getContext('2d');g.fillStyle='#fff';g.beginPath();poly.pts.forEach((q,i)=>i?g.lineTo(q.x,q.y):g.moveTo(q.x,q.y));g.closePath();g.fill();const m=poly.mode;poly.pts=null;commitMask(M,m)}
EXT.polylasso={
  down(p,e){if(!poly.pts){poly.pts=[p];poly.mode=modeOf(e);render();return}
    if(poly.pts.length>2&&hit(p,poly.pts[0],9)){polyClose();return}
    let q=p;if(e.shiftKey){const l=poly.pts[poly.pts.length-1],a=Math.round(Math.atan2(p.y-l.y,p.x-l.x)/(Math.PI/4))*(Math.PI/4),L=Math.hypot(p.x-l.x,p.y-l.y);q={x:l.x+Math.cos(a)*L,y:l.y+Math.sin(a)*L}}
    poly.pts.push(q);render()},
  move(p){poly.cur=p;render()},up(){},
  hover(p){poly.cur=p;if(poly.pts)render()},
  overlay(x){if(!poly.pts)return;const k=scr();x.lineWidth=1/k;x.setLineDash([5/k,4/k]);x.beginPath();poly.pts.forEach((q,i)=>i?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y));if(poly.cur)x.lineTo(poly.cur.x,poly.cur.y);
    x.strokeStyle='#fff';x.stroke();x.strokeStyle='#000';x.lineDashOffset=5/k;x.stroke();x.setLineDash([]);
    const s=poly.pts[0];x.fillStyle=poly.cur&&poly.pts.length>2&&hit(poly.cur,s,9)?'#3d7bff':'#fff';x.strokeStyle='#000';x.beginPath();x.arc(s.x,s.y,4/k,0,7);x.fill();x.stroke()}
};

/* ---------------- frames ---------------- */
function frameLayers(){const out=[];try{C().eachLeaf(null,L=>{if(L.frame&&L.visible!==false)out.push(L)})}catch(e){}return out}
function frameAt(p){const F=frameLayers();for(let i=F.length-1;i>=0;i--){const L=F[i],f=L.frame,x=f.x+(L.x||0),y=f.y+(L.y||0);
  if(f.kind==='ellipse'){const u=(p.x-(x+f.w/2))/(f.w/2),v=(p.y-(y+f.h/2))/(f.h/2);if(u*u+v*v<=1)return L}else if(p.x>=x&&p.x<=x+f.w&&p.y>=y&&p.y<=y+f.h)return L}return null}
function drawFrame(L,src,fit){
  const f=L.frame;f.fit=fit||f.fit||'fill';
  const c=C().mkCanvas(S().docW,S().docH),g=c.getContext('2d');
  const fx=f.x+(L.x||0),fy=f.y+(L.y||0);
  g.save();g.beginPath();if(f.kind==='ellipse')g.ellipse(fx+f.w/2,fy+f.h/2,f.w/2,f.h/2,0,0,Math.PI*2);else g.rect(fx,fy,f.w,f.h);g.clip();
  const iw=src.width,ih=src.height,k=f.fit==='fit'?Math.min(f.w/iw,f.h/ih):Math.max(f.w/iw,f.h/ih);
  g.imageSmoothingQuality='high';g.drawImage(src,fx+(f.w-iw*k)/2,fy+(f.h-ih*k)/2,iw*k,ih*k);g.restore();
  L.canvas=c;L.x=0;L.y=0;f.x=fx;f.y=fy;f.empty=false;L._frameSrc=src;
  try{C().rebakePristine()}catch(e){}
}
function placeInFrame(L,file){
  if(!file||!/^image\//.test(file.type||'')){toast('Pick an image file');return}
  const url=URL.createObjectURL(file),img=new Image();
  img.onload=()=>{try{const c=C().mkCanvas(img.naturalWidth,img.naturalHeight);c.getContext('2d').drawImage(img,0,0);drawFrame(L,c);S().activeId=L.id;C().pushHistory('Place in frame');render();try{UI().refreshInspector&&UI().refreshInspector()}catch(e){}toast('Image placed in '+L.name)}catch(e){toast('Couldn’t place that image')}URL.revokeObjectURL(url)};
  img.onerror=()=>{URL.revokeObjectURL(url);toast('That image could not be read')};img.src=url;
}
function fillFrame(L,c){drawFrame(L,c);S().activeId=L.id;C().pushHistory('Place in frame');render();try{UI().refreshInspector&&UI().refreshInspector()}catch(e){}toast('Image placed in '+L.name)}
function pickFrameImage(L){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{if(i.files&&i.files[0])placeInFrame(L,i.files[0])};i.click()}
function refitFrame(L,fit){if(!L||!L.frame||L.frame.empty)return;let src=L._frameSrc;
  if(!src){const f=L.frame;src=C().mkCanvas(Math.max(1,Math.round(f.w)),Math.max(1,Math.round(f.h)));src.getContext('2d').drawImage(L.canvas,-(f.x+(L.x||0)),-(f.y+(L.y||0)))}
  drawFrame(L,src,fit);C().pushHistory(fit==='fit'?'Fit frame':'Fill frame');render()}
function clearFrame(L){if(!L||!L.frame)return;L.canvas=C().mkCanvas(S().docW,S().docH);L.frame.x+=L.x||0;L.frame.y+=L.y||0;L.x=0;L.y=0;L.frame.empty=true;L._frameSrc=null;C().pushHistory('Clear frame');render()}
EXT.frame={
  down(p,e){const F=frameAt(p);if(F&&e.detail>=2){pickFrameImage(F);return}this.d={x0:p.x,y0:p.y,x1:p.x,y1:p.y,sq:e.shiftKey}},
  move(p,e){const d=this.d;if(!d)return;window.SupTools.carry(d,p,'x0','y0');d.x1=p.x;d.y1=p.y;if(e&&e.shiftKey){const s=Math.max(Math.abs(d.x1-d.x0),Math.abs(d.y1-d.y0));d.x1=d.x0+Math.sign(d.x1-d.x0||1)*s;d.y1=d.y0+Math.sign(d.y1-d.y0||1)*s}render()},
  up(p){const d=this.d;this.d=null;if(!d)return;const x=Math.min(d.x0,d.x1),y=Math.min(d.y0,d.y1),w=Math.abs(d.x1-d.x0),h=Math.abs(d.y1-d.y0);
    if(w*scr()<6||h*scr()<6){const F=frameAt(p);if(F){S().activeId=F.id;try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}render()}else render();return}
    let n=1;frameLayers().forEach(()=>n++);
    try{const A=C().getActive();if(A&&C().isGroup&&C().isGroup(A)){}else{const top=S().layers[S().layers.length-1];if(top)S().activeId=top.id}}catch(e){}
    const L=C().addLayer('Frame '+n);L.frame={kind:S().frameKind==='ellipse'?'ellipse':'rect',x:Math.round(x),y:Math.round(y),w:Math.round(w),h:Math.round(h),fit:'fill',empty:true};
    C().pushHistory('New frame');render();try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}
    supHint('Frame ready — drop an image on it, or double-click it to place one')},
  overlay(x){const d=this.d;if(d){x.lineWidth=1.5/scr();x.strokeStyle='#3d7bff';const X=Math.min(d.x0,d.x1),Y=Math.min(d.y0,d.y1),W=Math.abs(d.x1-d.x0),H=Math.abs(d.y1-d.y0);x.beginPath();if(S().frameKind==='ellipse')x.ellipse(X+W/2,Y+H/2,W/2,H/2,0,0,7);else x.rect(X,Y,W,H);x.stroke()}}
};
function framesOverlay(x){const k=scr(),act=S().activeId;for(const L of frameLayers()){const f=L.frame,X=f.x+(L.x||0),Y=f.y+(L.y||0);
  const on=L.id===act;if(!f.empty&&!on&&S().tool!=='frame')continue;
  x.lineWidth=(on?2:1)/k;x.strokeStyle=on?'#3d7bff':'rgba(120,120,130,.9)';x.beginPath();
  if(f.kind==='ellipse')x.ellipse(X+f.w/2,Y+f.h/2,f.w/2,f.h/2,0,0,7);else x.rect(X,Y,f.w,f.h);x.stroke();
  if(f.empty){x.save();x.clip();x.fillStyle='rgba(150,150,160,.10)';x.fillRect(X,Y,f.w,f.h);x.beginPath();x.moveTo(X,Y);x.lineTo(X+f.w,Y+f.h);x.moveTo(X+f.w,Y);x.lineTo(X,Y+f.h);x.lineWidth=1/k;x.strokeStyle='rgba(120,120,130,.7)';x.stroke();x.restore()}}}
// drop an image file straight into a frame
function wireFrameDrop(){const vp=$('#viewPortEl');if(!vp||vp._frameDrop)return;vp._frameDrop=1;
  vp.addEventListener('drop',(e)=>{try{const f=e.dataTransfer&&e.dataTransfer.files&&e.dataTransfer.files[0];if(!f||!/^image\//.test(f.type))return;
    const r=ov().getBoundingClientRect(),p={x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH},F=frameAt(p);
    if(F){e.preventDefault();e.stopImmediatePropagation();placeInFrame(F,f)}}catch(err){}},true)}

/* ---------------- eyedropper family ---------------- */
function sampleAt(p){try{const flat=C().getFlatCached?C().getFlatCached():C().getFlatCanvas(),n=Math.max(1,(S().eyeSize|0)||1),h=(n-1)>>1;
  const ix=clamp(Math.round(p.x),0,flat.width-1),iy=clamp(Math.round(p.y),0,flat.height-1),x0=Math.max(0,ix-h),y0=Math.max(0,iy-h),x1=Math.min(flat.width,ix+h+1),y1=Math.min(flat.height,iy+h+1);
  const d=flat.getContext('2d').getImageData(x0,y0,x1-x0,y1-y0).data;let r=0,g=0,b=0,a=0,c=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2];a+=d[i+3];c++}
  return {r:Math.round(r/c),g:Math.round(g/c),b:Math.round(b/c),a:Math.round(a/c)}}catch(e){return {r:0,g:0,b:0,a:0}}}
function hex(c){return '#'+[c.r,c.g,c.b].map(v=>v.toString(16).padStart(2,'0')).join('')}
EXT.sampler={
  down(p,e){const L=S().samplers||(S().samplers=[]);const i=L.findIndex(q=>hit(p,q,9));
    if(i>=0&&e.altKey){L.splice(i,1);refreshOpts();render();return}
    if(i>=0){this.drag=L[i];return}
    if(L.length>=10){supHint('Up to 10 colour samplers — Alt-click one to remove it');return}
    L.push({x:Math.round(p.x),y:Math.round(p.y)});this.drag=L[L.length-1];refreshOpts();render()},
  move(p){if(this.drag){this.drag.x=Math.round(clamp(p.x,0,S().docW-1));this.drag.y=Math.round(clamp(p.y,0,S().docH-1));refreshOptsSoon();render()}},
  up(){this.drag=null;refreshOpts()}
};
function samplersOverlay(x){const L=S().samplers;if(!L||!L.length||S().showExtras===false)return;const k=scr();x.font=(11/k)+'px Inter,sans-serif';
  L.forEach((q,i)=>{x.lineWidth=2.5/k;x.strokeStyle='rgba(0,0,0,.7)';x.beginPath();x.arc(q.x,q.y,5/k,0,7);x.moveTo(q.x-9/k,q.y);x.lineTo(q.x-3/k,q.y);x.moveTo(q.x+3/k,q.y);x.lineTo(q.x+9/k,q.y);x.moveTo(q.x,q.y-9/k);x.lineTo(q.x,q.y-3/k);x.moveTo(q.x,q.y+3/k);x.lineTo(q.x,q.y+9/k);x.stroke();
    x.lineWidth=1.2/k;x.strokeStyle='#fff';x.stroke();x.fillStyle='#000';x.fillText(String(i+1),q.x+7/k+.8/k,q.y+15/k+.8/k);x.fillStyle='#fff';x.fillText(String(i+1),q.x+7/k,q.y+15/k)})}
EXT.ruler={
  down(p,e){const R=S().ruler;
    if(R&&hit(p,{x:R.x0,y:R.y0},9)){this.drag='a';return}if(R&&hit(p,{x:R.x1,y:R.y1},9)){this.drag='b';return}
    S().ruler={x0:p.x,y0:p.y,x1:p.x,y1:p.y};this.drag='b';refreshOpts()},
  move(p,e){const R=S().ruler;if(!R||!this.drag)return;let q=p;const o=this.drag==='a'?{x:R.x1,y:R.y1}:{x:R.x0,y:R.y0};
    if(e&&e.shiftKey){const a=Math.round(Math.atan2(p.y-o.y,p.x-o.x)/(Math.PI/4))*(Math.PI/4),L=Math.hypot(p.x-o.x,p.y-o.y);q={x:o.x+Math.cos(a)*L,y:o.y+Math.sin(a)*L}}
    if(this.drag==='a'){R.x0=q.x;R.y0=q.y}else{R.x1=q.x;R.y1=q.y}refreshOptsSoon();render()},
  up(){this.drag=null;const R=S().ruler;if(R&&Math.hypot(R.x1-R.x0,R.y1-R.y0)<1)S().ruler=null;refreshOpts();render()}
};
function rulerInfo(){const R=S().ruler;if(!R)return null;const dx=R.x1-R.x0,dy=R.y1-R.y0;return {x:R.x0,y:R.y0,w:dx,h:dy,len:Math.hypot(dx,dy),ang:-Math.atan2(dy,dx)*180/Math.PI}}
function rulerOverlay(x){const R=S().ruler;if(!R||S().showExtras===false)return;const k=scr(),I2=rulerInfo();
  x.lineWidth=2.6/k;x.strokeStyle='rgba(0,0,0,.6)';x.beginPath();x.moveTo(R.x0,R.y0);x.lineTo(R.x1,R.y1);x.stroke();x.lineWidth=1.2/k;x.strokeStyle='#fff';x.stroke();
  for(const q of [[R.x0,R.y0],[R.x1,R.y1]]){x.beginPath();x.moveTo(q[0]-6/k,q[1]);x.lineTo(q[0]+6/k,q[1]);x.moveTo(q[0],q[1]-6/k);x.lineTo(q[0],q[1]+6/k);x.stroke()}
  const t=I2.len.toFixed(1)+' px · '+I2.ang.toFixed(1)+'°';x.font='600 '+(11/k)+'px Inter,sans-serif';const mx=(R.x0+R.x1)/2,my=(R.y0+R.y1)/2-8/k,tw=x.measureText(t).width;
  x.fillStyle='rgba(20,20,24,.85)';x.fillRect(mx-tw/2-5/k,my-12/k,tw+10/k,16/k);x.fillStyle='#fff';x.fillText(t,mx-tw/2,my)}
function straighten(){const I2=rulerInfo();if(!I2||I2.len<2){toast('Draw a line along something that should be level first');return}
  const L=C().getActive();if(!L||(C().isGroup&&C().isGroup(L))){toast('Pick a layer to straighten');return}
  let a=-I2.ang;while(a>45)a-=90;while(a<-45)a+=90; // turn the shortest way to level or plumb
  L.rot=((L.rot||0)-a)%360;S().ruler=null;C().pushHistory('Straighten layer');render();refreshOpts();toast('Straightened by '+(-a).toFixed(1)+'°')}
EXT.note={down(p){const n={id:'n'+Date.now().toString(36),x:Math.round(p.x),y:Math.round(p.y),text:'',color:S().noteColor||'#fff7c2',rot:0,author:LS.get('sup.noteAuthor',''),date:new Date().toISOString().slice(0,10)};
  (S().notes||(S().notes=[])).push(n);try{UI().refreshNotes()}catch(e){}try{UI().openNoteEditor(n.id)}catch(e){}},move(){},up(){}};
function countState(){let c=S().counts;if(!c||!Array.isArray(c.groups)||!c.groups.length)c=S().counts={groups:[{name:'Count Group 1',color:'#e8344e',visible:true,marks:[]}],cur:0,size:10,label:14};if(!c.groups[c.cur])c.cur=0;return c}
EXT.count={
  down(p,e){const c=countState(),G=c.groups[c.cur];
    for(const g of c.groups){const i=g.marks.findIndex(q=>hit(p,q,9));if(i>=0){if(e.altKey||g!==G){g.marks.splice(i,1);refreshOpts();render();return}this.drag=g.marks[i];return}}
    if(e.altKey)return;G.marks.push({x:Math.round(p.x),y:Math.round(p.y)});refreshOpts();render()},
  move(p){if(this.drag){this.drag.x=Math.round(p.x);this.drag.y=Math.round(p.y);render()}},
  up(){this.drag=null}
};
function countOverlay(x){const c=S().counts;if(!c||S().showExtras===false)return;const k=scr();
  for(const g of c.groups){if(g.visible===false)continue;x.font='700 '+((c.label||14)/k)+'px Inter,sans-serif';
    g.marks.forEach((q,i)=>{const r=(c.size||10)/2/k;x.fillStyle=g.color;x.strokeStyle='#fff';x.lineWidth=1.5/k;x.beginPath();x.arc(q.x,q.y,r,0,7);x.fill();x.stroke();
      const t=String(i+1);x.lineWidth=3/k;x.strokeStyle='rgba(0,0,0,.65)';x.strokeText(t,q.x+r+2/k,q.y-r);x.fillStyle=g.color;x.fillText(t,q.x+r+2/k,q.y-r)})}}

/* ---------------- hand tool: flick panning ---------------- */
EXT.hand={
  down(p,e){const vp=$('#viewPortEl'),q=window.SupView.raw(e);cancelAnimationFrame(this.raf);this.d={x:q[0],y:q[1],sl:vp.scrollLeft,st:vp.scrollTop,hist:[[q[0],q[1],performance.now()]]};document.body.classList.add('supGrabbing')},
  move(p,e){const d=this.d;if(!d||!e)return;const vp=$('#viewPortEl'),q=window.SupView.raw(e);vp.scrollLeft=d.sl-(q[0]-d.x);vp.scrollTop=d.st-(q[1]-d.y);d.hist.push([q[0],q[1],performance.now()]);if(d.hist.length>6)d.hist.shift()},
  up(p,e){const d=this.d;this.d=null;document.body.classList.remove('supGrabbing');if(!d||S().flick===false)return;
    const h=d.hist,a=h[0],b=h[h.length-1],dt=b[2]-a[2];if(h.length<2||dt<=0||performance.now()-b[2]>80)return;
    let vx=(b[0]-a[0])/dt,vy=(b[1]-a[1])/dt;if(Math.hypot(vx,vy)<0.25)return;const vp=$('#viewPortEl');let last=performance.now();
    const step=(t)=>{const ms=Math.min(40,t-last);last=t;vp.scrollLeft-=vx*ms;vp.scrollTop-=vy*ms;const f=Math.pow(0.992,ms);vx*=f;vy*=f;if(Math.hypot(vx,vy)>0.02)this.raf=requestAnimationFrame(step)};this.raf=requestAnimationFrame(step)}
};
function fillScreen(){const vp=$('#viewPortEl');if(!vp)return;const r=vp.getBoundingClientRect();C().setZoom(Math.max(r.width/S().docW,r.height/S().docH));try{C().render()}catch(e){}}

/* ================= gradient ================= */
const GPRESETS={
  Basics:[['Foreground to Background',null],['Foreground to Transparent','fgT'],['Black, White',[['#000000',0],['#ffffff',1]]]],
  Blues:[['Ocean',[['#03045e',0],['#0077b6',.5],['#90e0ef',1]]],['Sky',[['#1e3c72',0],['#2a5298',.55],['#a1c4fd',1]]],['Ice',[['#e0f7ff',0],['#4fc3f7',1]]]],
  Purples:[['Violet',[['#2e1065',0],['#7c3aed',.6],['#c4b5fd',1]]],['Royal',[['#141e30',0],['#6a3093',1]]],['Lavender',[['#7f7fd5',0],['#86a8e7',.5],['#91eae4',1]]]],
  Pinks:[['Bubblegum',[['#ff5f9e',0],['#ffc6e0',1]]],['Flamingo',[['#f953c6',0],['#b91d73',1]]],['Peach',[['#ffafbd',0],['#ffc3a0',1]]]],
  Reds:[['Fire',[['#3a0000',0],['#c1121f',.55],['#ff8c42',1]]],['Cherry',[['#eb3349',0],['#f45c43',1]]],['Wine',[['#2b0a12',0],['#8e1b3a',1]]]],
  Oranges:[['Sunset',[['#0b1d51',0],['#ff6e40',.55],['#ffd166',1]]],['Tangerine',[['#f12711',0],['#f5af19',1]]],['Golden hour',[['#ffb347',0],['#ffcc33',1]]]],
  Greens:[['Forest',[['#0b3d20',0],['#2d6a4f',.5],['#95d5b2',1]]],['Lime',[['#56ab2f',0],['#a8e063',1]]],['Mint',[['#00b09b',0],['#96c93d',1]]]],
  Grays:[['Steel',[['#232526',0],['#414345',.5],['#8e9eab',1]]],['Silver',[['#bdc3c7',0],['#2c3e50',1]]],['Fog',[['#e6e9f0',0],['#eef1f5',1]]]],
  Spectrum:[['Rainbow',[['#ff0000',0],['#ffa500',.17],['#ffff00',.33],['#00ff00',.5],['#00ffff',.67],['#0000ff',.83],['#ff00ff',1]]],['Neon',[['#00f5d4',0],['#9b5de5',.5],['#f15bb5',1]]],['Chrome',[['#fdfdfd',0],['#8d8d8d',.3],['#ffffff',.5],['#3e3e3e',.52],['#cfcfcf',1]]]],
};
function grad(){let g=S().grad2;if(!g||!Array.isArray(g.stops)||g.stops.length<2){const o=S().gradient||{};g=S().grad2={stops:[{p:0,c:S().fore||o.c1||'#000000',a:1},{p:1,c:S().back||o.c2||'#ffffff',a:1}],mids:[0.5],type:o.type||'linear',reverse:false,dither:true,opacity:100,smooth:100,blend:'source-over',trans:true,bias:0.5,name:'Custom'}}
  if(!Array.isArray(g.mids)||g.mids.length!==g.stops.length-1)g.mids=g.stops.slice(1).map(()=>0.5);if(!(g.bias>0&&g.bias<1))g.bias=0.5;return g}
function rgbOf(h){const n=parseInt(String(h||'#000').replace('#','').padEnd(6,'0').slice(0,6),16);return [n>>16&255,n>>8&255,n&255]}
function setPreset(stopsOrKey,name){const g=grad();let st;
  if(stopsOrKey==='fgT')st=[{p:0,c:S().fore||'#000000',a:1},{p:1,c:S().fore||'#000000',a:0}];
  else if(!stopsOrKey)st=[{p:0,c:S().fore||'#000000',a:1},{p:1,c:S().back||'#ffffff',a:1}];
  else st=stopsOrKey.map(s=>({p:s[1],c:s[0],a:s[2]==null?1:s[2]}));
  g.stops=st;g.mids=st.slice(1).map(()=>0.5);g.name=name||'Custom';syncOld();sess&&live()}
function syncOld(){const g=grad();try{S().gradient=Object.assign(S().gradient||{},{c1:g.stops[0].c,c2:g.stops[g.stops.length-1].c,type:g.type==='radial'?'radial':'linear'})}catch(e){}}
function lut(){const g=grad(),N=1024,L=new Uint8ClampedArray(N*4),st=g.stops.slice().sort((a,b)=>a.p-b.p),sm=clamp((g.smooth==null?100:g.smooth)/100,0,1);
  for(let i=0;i<N;i++){let t=i/(N-1);
    let k=0;while(k<st.length-2&&t>st[k+1].p)k++;const A=st[k],B=st[Math.min(k+1,st.length-1)];
    let u=B.p>A.p?clamp((t-A.p)/(B.p-A.p),0,1):(t<A.p?0:1);
    const m=clamp(g.mids[k]==null?0.5:g.mids[k],0.02,0.98);u=Math.pow(u,Math.log(0.5)/Math.log(m));
    u=u*(1-sm)+(u*u*(3-2*u))*sm; // smoothness eases each stop-to-stop blend
    const a=rgbOf(A.c),b=rgbOf(B.c),aa=(A.a==null?1:A.a),ba=(B.a==null?1:B.a);
    L[i*4]=a[0]+(b[0]-a[0])*u;L[i*4+1]=a[1]+(b[1]-a[1])*u;L[i*4+2]=a[2]+(b[2]-a[2])*u;L[i*4+3]=255*(g.trans===false?1:(aa+(ba-aa)*u))}
  return L}
/* paint a gradient into an ImageData-sized buffer: coordinates in layer space, sub-sampled by `step` while dragging */
function gradCanvas(w,h,x0,y0,x1,y1,step){
  const g=grad(),Lt=lut(),cw=Math.max(1,Math.ceil(w/step)),chh=Math.max(1,Math.ceil(h/step));
  const c=C().mkCanvas(cw,chh),cx=c.getContext('2d'),id=cx.createImageData(cw,chh),D=id.data;
  const dx=x1-x0,dy=y1-y0,len2=Math.max(1e-6,dx*dx+dy*dy),len=Math.sqrt(len2),ux=dx/len,uy=dy/len,a0=Math.atan2(dy,dx),bias=g.bias,be=Math.log(0.5)/Math.log(clamp(bias,0.02,0.98)),type=g.type,rev=!!g.reverse,dith=g.dither!==false;
  let o=0;
  for(let j=0;j<chh;j++){const py=j*step+step/2-y0;for(let i=0;i<cw;i++){const px=i*step+step/2-x0;let t;
    if(type==='radial')t=Math.sqrt(px*px+py*py)/len;
    else if(type==='angle'){t=(Math.atan2(py,px)-a0)/(2*Math.PI);t-=Math.floor(t);}
    else if(type==='reflected')t=Math.abs((px*dx+py*dy)/len2);
    else if(type==='diamond')t=(Math.abs(px*ux+py*uy)+Math.abs(-px*uy+py*ux))/len;
    else t=(px*dx+py*dy)/len2;
    t=t<0?0:t>1?1:t;if(bias!==0.5)t=Math.pow(t,be);if(rev)t=1-t;
    const k=(t*1023)|0,q=k*4;let r=Lt[q],gg=Lt[q+1],b=Lt[q+2];
    if(dith){const n=(Math.random()-0.5)*1.6;r+=n;gg+=n;b+=n}
    D[o]=r;D[o+1]=gg;D[o+2]=b;D[o+3]=Lt[q+3];o+=4}}
  cx.putImageData(id,0,0);return c}
let sess=null; // live gradient session
// the pixels it paints on: the layer's, or its mask's when that is targeted
function gCanvas(){const L=sess&&C().findItem(sess.id);return !L?null:sess.mask?(L.mask?{canvas:L.mask,ox:0,oy:0}:null):{canvas:L.canvas,ox:L.x||0,oy:L.y||0}}
function gBack(){const T=gCanvas();if(!T)return;const x=T.canvas.getContext('2d');x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=1;x.globalCompositeOperation='copy';x.drawImage(sess.backup,0,0);x.restore()}
function live(fast){if(!sess)return;const T=gCanvas();if(!T){sess=null;return}
  const g=grad(),w=T.canvas.width,h=T.canvas.height,ox=T.ox,oy=T.oy;
  const step=fast?Math.max(1,Math.ceil(Math.max(w,h)/700)):1;
  const gc=gradCanvas(w,h,sess.x0-ox,sess.y0-oy,sess.x1-ox,sess.y1-oy,step);
  let src=gc;
  if(step>1){src=C().mkCanvas(w,h);const sx=src.getContext('2d');sx.imageSmoothingEnabled=true;sx.drawImage(gc,0,0,w,h)}
  if(sess.sel){const m=src===gc?C().mkCanvas(w,h):src,mx=m.getContext('2d');if(m!==src)mx.drawImage(src,0,0);mx.globalCompositeOperation='destination-in';mx.drawImage(sess.sel,-ox,-oy);mx.globalCompositeOperation='source-over';src=m}
  const x=T.canvas.getContext('2d');x.save();x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='copy';x.drawImage(sess.backup,0,0);
  x.globalCompositeOperation=g.blend||'source-over';x.globalAlpha=clamp((g.opacity==null?100:g.opacity)/100,0,1);x.drawImage(src,0,0);x.restore();
  try{C().invalidateFlat()}catch(e){}render()}
function startSess(T,p){
  const b=C().cloneCanvas(T.canvas);
  let sel=null;try{if(C().hasSel()){sel=C().mkCanvas(S().docW,S().docH);sel.getContext('2d').drawImage(C().selCanvas,0,0)}}catch(e){}
  sess={id:T.layer.id,mask:T.isMask,backup:b,sel,x0:p.x,y0:p.y,x1:p.x,y1:p.y,h:S().hIndex,dirty:false};
}
function endGrad(){sess=null;window.SupTools.forgetGrown();try{C().invalidateFlat()}catch(e){}render();try{window.refreshLayersUI()}catch(e){}try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}}
function commitGrad(silent){if(!sess)return;const s=sess;if(!s.dirty||!(Math.hypot(s.x1-s.x0,s.y1-s.y0)>0.5))return cancelGrad();
  const L=C().findItem(s.id);if(L&&!s.mask){try{C().rebakePristine(L)}catch(e){}}sess=null;C().pushHistory(s.mask?'Gradient on mask':'Gradient');endGrad()}
function cancelGrad(){if(!sess)return;if(sess.mask||!window.SupTools.undoGrown())gBack();endGrad()}
function midPt(){const s=sess,g=grad();return {x:s.x0+(s.x1-s.x0)*g.bias,y:s.y0+(s.y1-s.y0)*g.bias}}
function diamondPt(){const s=sess,k=scr(),m=midPt(),dx=s.x1-s.x0,dy=s.y1-s.y0,L=Math.hypot(dx,dy)||1;return {x:m.x+(dy/L)*(-11/k),y:m.y+(-dx/L)*(-11/k)}}
EXT.gradient={
  down(p,e){
    try{window.SupRig&&window.SupRig.bakeIfPuppet()}catch(err){}try{window.SupVector&&window.SupVector.bakeIfVector()}catch(err){}{let no;try{no=window.SupAnim&&window.SupAnim.beforePaint&&window.SupAnim.beforePaint()}catch(err){}if(no==='stop')return}
    if(sess&&(sess.h!==S().hIndex||!C().findItem(sess.id)))sess=null;
    if(sess){sess._at=null;if(hit(p,{x:sess.x0,y:sess.y0},10)){this.drag='a';return}if(hit(p,{x:sess.x1,y:sess.y1},10)){this.drag='b';return}if(hit(p,diamondPt(),9)||hit(p,midPt(),7)){this.drag='m';return}
      commitGrad()}
    this.drag=null;const TL=window.SupTools;TL.forgetGrown();if(!TL.leafOrToast('The gradient'))return;const T=TL.activeTarget();if(!T)return;
    startSess(T,p);this.drag='b';this.fresh=true},
  move(p,e){if(!sess||!this.drag)return;let q=p;
    if(this.drag==='m'){const dx=sess.x1-sess.x0,dy=sess.y1-sess.y0,L2=dx*dx+dy*dy||1;grad().bias=clamp(((p.x-sess.x0)*dx+(p.y-sess.y0)*dy)/L2,0.05,0.95);live(true);refreshTaskbarSoon();return}
    if(this.drag==='a')window.SupTools.carry(sess,p,'x1','y1');else window.SupTools.carry(sess,p,'x0','y0');
    const o=this.drag==='a'?{x:sess.x1,y:sess.y1}:{x:sess.x0,y:sess.y0};
    if(e&&e.shiftKey){const a=Math.round(Math.atan2(p.y-o.y,p.x-o.x)/(Math.PI/4))*(Math.PI/4),L=Math.hypot(p.x-o.x,p.y-o.y);q={x:o.x+Math.cos(a)*L,y:o.y+Math.sin(a)*L}}
    if(this.drag==='a'){sess.x0=q.x;sess.y0=q.y}else{sess.x1=q.x;sess.y1=q.y}
    sess.dirty=true;live(true)},
  up(){if(!sess){this.drag=null;return}const was=this.drag;this.drag=null;
    if(this.fresh&&Math.hypot(sess.x1-sess.x0,sess.y1-sess.y0)*scr()<3){this.fresh=false;cancelGrad();return}
    this.fresh=false;live(false);try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}},
  overlay(x){if(!sess)return;const k=scr(),s=sess;
    x.lineWidth=3/k;x.strokeStyle='rgba(0,0,0,.45)';x.beginPath();x.moveTo(s.x0,s.y0);x.lineTo(s.x1,s.y1);x.stroke();x.lineWidth=1.5/k;x.strokeStyle='#fff';x.stroke();
    x.fillStyle='#fff';x.strokeStyle='rgba(0,0,0,.6)';x.lineWidth=1/k;x.beginPath();x.arc(s.x0,s.y0,5/k,0,7);x.fill();x.stroke();
    x.lineWidth=2.4/k;x.strokeStyle='#2680eb';x.fillStyle='rgba(255,255,255,.2)';x.beginPath();x.arc(s.x1,s.y1,8/k,0,7);x.fill();x.stroke();
    const d=diamondPt(),r=4.5/k;x.save();x.translate(d.x,d.y);x.rotate(Math.PI/4);x.fillStyle='#fff';x.strokeStyle='rgba(0,0,0,.55)';x.lineWidth=1/k;x.fillRect(-r,-r,2*r,2*r);x.strokeRect(-r,-r,2*r,2*r);x.restore()}
};
let rtT=0;function refreshTaskbarSoon(){clearTimeout(rtT);rtT=setTimeout(()=>{try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}},80)}
// leave the session when the tool, layer or history moves on
setInterval(()=>{if(!sess)return;if(S().hIndex!==sess.h||!C().findItem(sess.id)){sess=null;render();return}if(S().tool!=='gradient')commitGrad()},250);

/* ---------------- gradient editor ---------------- */
function gradCss(g){g=g||grad();const st=g.stops.slice().sort((a,b)=>a.p-b.p);return 'linear-gradient(90deg,'+st.map(s=>{const c=rgbOf(s.c);return 'rgba('+c[0]+','+c[1]+','+c[2]+','+(s.a==null?1:s.a)+') '+(s.p*100).toFixed(1)+'%'}).join(',')+')'}
function presetCss(v){if(v==='fgT')return gradCss({stops:[{p:0,c:S().fore,a:1},{p:1,c:S().fore,a:0}]});if(!v)return gradCss({stops:[{p:0,c:S().fore,a:1},{p:1,c:S().back,a:1}]});return gradCss({stops:v.map(s=>({p:s[1],c:s[0],a:s[2]==null?1:s[2]}))})}
function customPresets(){return LS.get('sup.gradPresets',[])}
function gradientEditor(){
  const before=JSON.stringify(grad());
  const allP=()=>{const o=Object.assign({},GPRESETS);const cu=customPresets();if(cu.length)o.Custom=cu.map(c=>[c.name,c.stops]);return o};
  const box=UI().openModal(`<h2 style="display:flex;align-items:center;gap:8px">Gradient Editor</h2>
  <div class="geWrap"><div class="geLeft"><div class="geSearch"><input id="geQ" placeholder="Search presets"></div><div class="gePresets" id="gePre"></div></div>
  <div class="geRight"><div class="geRow"><label>Name</label><input id="geName" style="flex:1"><button class="btn" id="geNew" title="Save as a new preset">New</button></div>
   <div class="geRow"><label>Smoothness</label><input type="range" id="geSm" min="0" max="100"><output id="geSmO"></output></div>
   <div class="geBarWrap"><div class="geOpStops" id="geOp"></div><div class="geBar" id="geBar"><div class="geBarFill" id="geFill"></div></div><div class="geStops" id="geSt"></div><div class="geMids" id="geMid"></div></div>
   <div class="geHint">Click under the bar to add a colour stop, above it for an opacity stop. Drag a stop away to delete it. Diamonds set where two colours meet.</div>
   <fieldset class="geStop"><legend>Stops</legend>
    <div class="geRow"><label>Color</label><input type="color" id="geC"><label style="width:auto">Location</label><input type="number" id="geP" min="0" max="100" step="1" style="width:64px">%<label style="width:auto">Opacity</label><input type="number" id="geA" min="0" max="100" step="1" style="width:64px">%<button class="btn" id="geDel">Delete</button></div></fieldset>
  </div></div>
  <div class="btnRow"><button class="btn" id="geCancel">Cancel</button><button class="btn primary" id="geOk">OK</button></div>`);
  box.classList.add('wide');const q=(s)=>box.querySelector(s);let selI=0;
  const g=grad();
  const drawPre=()=>{const P=allP(),f=(q('#geQ').value||'').toLowerCase();let h='';for(const k of Object.keys(P)){const items=P[k].filter(it=>!f||it[0].toLowerCase().includes(f)||k.toLowerCase().includes(f));if(!items.length)continue;
    h+=`<details ${f||k==='Basics'?'open':''}><summary>${ico('folder')}<span>${esc(k)}</span></summary><div class="geSwatches">${items.map(it=>`<button class="geSw" data-k="${esc(k)}" data-n="${esc(it[0])}" title="${esc(it[0])}" style="background:${presetCss(it[1])}"></button>`).join('')}</div></details>`}
    q('#gePre').innerHTML=h;q('#gePre').querySelectorAll('.geSw').forEach(b=>b.onclick=()=>{const it=allP()[b.dataset.k].find(x=>x[0]===b.dataset.n);if(it){setPreset(it[1],it[0]);selI=0;draw()}})};
  const ico=(n)=>window.ico(n);
  const sorted=()=>g.stops.map((s,i)=>({s,i})).sort((a,b)=>a.s.p-b.s.p);
  const draw=()=>{q('#geFill').style.background=gradCss(g);q('#geName').value=g.name||'Custom';q('#geSm').value=g.smooth==null?100:g.smooth;q('#geSmO').textContent=(g.smooth==null?100:g.smooth)+'%';
    q('#geSt').innerHTML=g.stops.map((s,i)=>`<div class="geK${i===selI?' on':''}" data-i="${i}" style="left:${s.p*100}%"><i style="background:${s.c}"></i></div>`).join('');
    q('#geOp').innerHTML=g.stops.map((s,i)=>`<div class="geO${i===selI?' on':''}" data-i="${i}" style="left:${s.p*100}%"><i style="background:rgba(0,0,0,${1-(s.a==null?1:s.a)})"></i></div>`).join('');
    const so=sorted();g.mids=g.mids.slice(0,so.length-1);while(g.mids.length<so.length-1)g.mids.push(0.5);
    q('#geMid').innerHTML=so.slice(1).map((b,k)=>{const a=so[k].s.p,p=a+(b.s.p-a)*g.mids[k];return `<div class="geM" data-k="${k}" style="left:${p*100}%"></div>`}).join('');
    const s=g.stops[selI]||g.stops[0];q('#geC').value=s.c;q('#geP').value=Math.round(s.p*100);q('#geA').value=Math.round((s.a==null?1:s.a)*100);q('#geDel').disabled=g.stops.length<=2;
    wire();syncOld();if(sess)live()};
  const barX=(e)=>{const r=q('#geBar').getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,0,1)};
  const dragK=(el,isMid)=>{el.onpointerdown=(e)=>{e.preventDefault();e.stopPropagation();if(!isMid){selI=+el.dataset.i;}const k=+el.dataset.k;let away=false;
    const mv=(ev)=>{const t=barX(ev);if(isMid){const so=sorted(),a=so[k].s.p,b=so[k+1].s.p;g.mids[k]=clamp(b>a?(t-a)/(b-a):0.5,0.05,0.95)}else{const s=g.stops[selI];s.p=t;const r=q('#geBar').getBoundingClientRect();away=g.stops.length>2&&(ev.clientY>r.bottom+40||ev.clientY<r.top-40);el.style.opacity=away?.3:1}draw()};
    const upf=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',upf);if(away&&!isMid){g.stops.splice(selI,1);g.mids.pop();selI=0;draw()}};
    window.addEventListener('pointermove',mv);window.addEventListener('pointerup',upf);draw()}};
  const wire=()=>{q('#geSt').querySelectorAll('.geK').forEach(el=>dragK(el,false));q('#geOp').querySelectorAll('.geO').forEach(el=>dragK(el,false));q('#geMid').querySelectorAll('.geM').forEach(el=>dragK(el,true))};
  const addAt=(e,op)=>{if(e.target!==e.currentTarget)return;const t=barX(e);const L=lut(),k=Math.round(t*1023)*4;
    g.stops.push({p:t,c:'#'+[L[k],L[k+1],L[k+2]].map(v=>v.toString(16).padStart(2,'0')).join(''),a:L[k+3]/255});g.mids.push(0.5);selI=g.stops.length-1;draw()};
  q('#geSt').onpointerdown=(e)=>addAt(e,false);q('#geOp').onpointerdown=(e)=>addAt(e,true);
  q('#geC').oninput=()=>{g.stops[selI].c=q('#geC').value;g.name='Custom';draw()};
  q('#geP').oninput=()=>{g.stops[selI].p=clamp((+q('#geP').value||0)/100,0,1);draw()};
  q('#geA').oninput=()=>{g.stops[selI].a=clamp((+q('#geA').value||0)/100,0,1);draw()};
  q('#geSm').oninput=()=>{g.smooth=+q('#geSm').value;draw()};
  q('#geDel').onclick=()=>{if(g.stops.length>2){g.stops.splice(selI,1);g.mids.pop();selI=0;draw()}};
  q('#geQ').oninput=drawPre;
  q('#geName').oninput=()=>{g.name=q('#geName').value.slice(0,40)};
  q('#geNew').onclick=()=>{const cu=customPresets();const name=(q('#geName').value||'Custom').slice(0,40);cu.push({name,stops:g.stops.map(s=>[s.c,s.p,s.a==null?1:s.a])});LS.set('sup.gradPresets',cu.slice(-60));drawPre();toast('Saved “'+name+'” to Custom')};
  q('#geCancel').onclick=()=>{try{S().grad2=JSON.parse(before)}catch(e){}syncOld();if(sess)live();UI().closeModal();refreshOpts()};
  q('#geOk').onclick=()=>{UI().closeModal();refreshOpts();try{window.SupProUI&&window.SupProUI.refreshTaskbar()}catch(e){}};
  drawPre();draw();
}

/* ================= grid + guides ================= */
function gridCfg(){const d={on:false,every:100,subs:4,color:'#7f8cff',style:'lines',opacity:35,snap:false};return Object.assign(d,LS.get('sup.grid',{}),S().gridCfg||{})}
function setGrid(o){const g=Object.assign(gridCfg(),o);S().gridCfg=g;LS.set('sup.grid',{every:g.every,subs:g.subs,color:g.color,style:g.style,opacity:g.opacity});render()}
function gridOverlay(x){const g=gridCfg();if(!g.on)return;S().grid=false;const k=scr(),W=S().docW,H=S().docH,ev=Math.max(2,+g.every||100),sub=Math.max(1,g.subs|0),st=ev/sub;
  const rgb=rgbOf(g.color),op=clamp((+g.opacity||35)/100,0.05,1),col=(a)=>`rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
  if(st*k<4&&ev*k<4)return;
  const lines=(step,alpha,width)=>{x.strokeStyle=col(alpha);x.lineWidth=width/k;
    if(g.style==='dots'){x.fillStyle=col(alpha);const r=width/k;for(let gx=0;gx<=W;gx+=ev)for(let gy=0;gy<=H;gy+=ev)x.fillRect(gx-r,gy-r,2*r,2*r);return}
    x.setLineDash(g.style==='dashed'?[4/k,4/k]:[]);x.beginPath();for(let gx=0;gx<=W+0.01;gx+=step){x.moveTo(gx,0);x.lineTo(gx,H)}for(let gy=0;gy<=H+0.01;gy+=step){x.moveTo(0,gy);x.lineTo(W,gy)}x.stroke()};
  if(sub>1&&st*k>=5&&g.style!=='dots')lines(st,op*0.45,1);lines(ev,op,g.style==='dots'?1.6:1);x.setLineDash([])}
function snapGrid(v){const g=gridCfg();if(!g.on||!g.snap)return v;const st=Math.max(1,(+g.every||100)/Math.max(1,g.subs|0));return Math.round(v/st)*st}
function guideMenuItems(){return [
  {label:'New Guide…',fn:newGuideDialog},
  {label:'New Guide Layout…',fn:guideLayoutDialog},
  {label:'New Guides from Selection',fn:guidesFromSel},
  {label:'—'},
  {label:(S().guidesLocked?'✓ ':'')+'Lock Guides',key:'Alt+Ctrl+;',fn:()=>{S().guidesLocked=!S().guidesLocked;toast(S().guidesLocked?'Guides locked':'Guides unlocked')}},
  {label:'Clear Guides',fn:()=>{const n=(S().guides||[]).length;S().guides=[];if(n)guideStep('Clear guides');render();toast(n?'Cleared '+n+' guide'+(n>1?'s':''):'No guides to clear')}},
  {label:'Clear Canvas Guides Outside the Picture',fn:()=>{const a=(S().guides||[]).length;S().guides=(S().guides||[]).filter(g=>g.p>=0&&g.p<=(g.o==='v'?S().docW:S().docH));if(a!==S().guides.length)guideStep('Clear guides');render();toast('Removed '+(a-S().guides.length))}},
]}
function guideStep(l){C().pushHistory(l||'Guides')}
function addGuide(o,p){S().guides=S().guides||[];if(S().guides.length>=64){toast('Guide limit reached (64)');return false}p=Math.round(p*100)/100;if(S().guides.some(g=>g.o===o&&Math.abs(g.p-p)<0.01))return false;S().guides.push({o,p});return true}
function newGuideDialog(){const box=UI().openModal(`<h2 data-size="M">New Guide</h2><div class="wn2"><div>
   <div class="wnH">Orientation</div><div class="wnG" role="radiogroup" aria-label="Orientation" style="display:flex"><label><input type="radio" name="ngO" value="h" checked>${window.ico('minus')}Horizontal</label><label><input type="radio" name="ngO" value="v"><span style="display:grid;rotate:90deg">${window.ico('minus')}</span>Vertical</label></div>
   <div class="wnH">Position</div><div class="frow"><input type="number" id="ngP" value="0" step="any" style="flex:1;min-width:0" aria-label="Position"><select id="ngU" aria-label="Unit"><option value="px">px</option><option value="%">%</option></select></div><div class="wnQ" data-x id="ngQ">${[[25,'25%'],[33.333,'33%'],[50,'50%'],[66.667,'67%'],[75,'75%']].map(o=>`<button type="button" data-p="${o[0]}">${o[1]}</button>`).join('')}</div>
  </div><div class="wnV"><canvas id="ngC" aria-label="Preview"></canvas></div></div>
  <div class="btnRow"><button class="btn" id="ngX">Cancel</button><button class="btn primary" id="ngOk">OK</button></div>`);
  const page=window.SupWin.paper(box.querySelector('#ngC'),222,170),at=()=>{const o=box.querySelector('input[name=ngO]:checked').value,v=+box.querySelector('#ngP').value||0,max=o==='v'?S().docW:S().docH;return [o,box.querySelector('#ngU').value==='%'?v/100*max:v]};
  const show=()=>{if(box.querySelector('#ngP'))page({w:S().docW,h:S().docH,lines:[at()],color:LS.get('sup.guideColor','#00d4ff')})};for(const t of ['input','change'])box.addEventListener(t,show,{signal:box.life.signal});show();
  box.querySelector('#ngQ').onclick=(e)=>{const b=e.target.closest('button');if(!b)return;const u=box.querySelector('#ngU'),p=box.querySelector('#ngP');u.value='%';u.dispatchEvent(new Event('change',{bubbles:true}));p.value=b.dataset.p;p.dispatchEvent(new Event('input',{bubbles:true}))};
  const q=s=>box.querySelector(s);q('#ngX').onclick=()=>UI().closeModal();
  q('#ngP').onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();q('#ngOk').click()}};q('#ngOk').onclick=()=>{const [o,p]=at(),k=addGuide(o,p);UI().closeModal();if(k)guideStep('New guide');render()}}
function guideLayoutDialog(){const P=LS.get('sup.guideLayout',{cols:true,nc:3,cw:'',cg:20,rows:false,nr:2,rh:'',rg:20,mar:false,mt:40,ml:40,mb:40,mr:40,center:false,clear:true});
  const fld=(id,l,v,x)=>`<label class="wnF"><span>${l}</span><input type="number" id="${id}" value="${v}" ${x||'min="0"'}></label>`,grp=(id,on,l,inner,n)=>`<div class="wnC sw"><label class="wnCh"><b>${l}</b><input type="checkbox" class="wnSw" id="${id}" ${on?'checked':''}></label><div class="wnCols" style="--n:${n}">${inner}</div></div>`;
  const box=UI().openModal(`<h2>New Guide Layout</h2><div class="wn2"><div>
  ${grp('glC',P.cols,'Columns',fld('glNc','Number',P.nc,'min="1" max="30"')+fld('glCw','Width',P.cw,'min="0" placeholder="auto"')+fld('glCg','Gutter',P.cg),3)}
  ${grp('glR',P.rows,'Rows',fld('glNr','Number',P.nr,'min="1" max="30"')+fld('glRh','Height',P.rh,'min="0" placeholder="auto"')+fld('glRg','Gutter',P.rg),3)}
  ${grp('glM',P.mar,'Margin',fld('glMt','Top',P.mt)+fld('glMl','Left',P.ml)+fld('glMb','Bottom',P.mb)+fld('glMr','Right',P.mr),4)}
  </div><div><div class="wnV"><canvas id="glP" aria-label="Preview"></canvas></div><p class="wnN"><b id="glInfo"></b></p><div class="wnL sm">${window.SupWin.sw('glCen',P.center,'','Center columns')}${window.SupWin.sw('glClr',P.clear,'','Clear existing guides')}</div></div></div>
  <div class="btnRow"><button class="btn" id="glX">Cancel</button><button class="btn primary" id="glOk">OK</button></div>`);
  const q=s=>box.querySelector(s),num=(id,d)=>{const v=q(id).value;return v===''?d:Math.max(0,+v||0)};
  const plan=()=>{const W=S().docW,H=S().docH,o={cols:q('#glC').checked,rows:q('#glR').checked,mar:q('#glM').checked};
    const m=o.mar?{t:num('#glMt',0),l:num('#glMl',0),b:num('#glMb',0),r:num('#glMr',0)}:{t:0,l:0,b:0,r:0};const out=[];
    if(o.mar){out.push(['h',m.t],['v',m.l],['h',H-m.b],['v',W-m.r])}
    const seq=(n,size,gut,start,span,center,ori)=>{n=clamp(Math.round(n)||1,1,30);let s=size===''?((span-gut*(n-1))/n):+size;if(!(s>0))return;let total=s*n+gut*(n-1),x=start+(center?(span-total)/2:0);for(let i=0;i<n;i++){out.push([ori,x]);out.push([ori,x+s]);x+=s+gut}};
    if(o.cols)seq(q('#glNc').value,q('#glCw').value,num('#glCg',0),m.l,W-m.l-m.r,q('#glCen').checked,'v');
    if(o.rows)seq(q('#glNr').value,q('#glRh').value,num('#glRg',0),m.t,H-m.t-m.b,false,'h');
    return out};
  const page=window.SupWin.paper(q('#glP'),222,180),info=()=>{const pl=plan();q('#glInfo').textContent=pl.length+' guides';page({w:S().docW,h:S().docH,lines:(q('#glClr').checked?[]:(S().guides||[]).map(g=>[g.o,g.p])).concat(pl),color:LS.get('sup.guideColor','#00d4ff')})};box.querySelectorAll('input').forEach(i=>i.oninput=info);info();
  q('#glX').onclick=()=>UI().closeModal();
  q('#glOk').onclick=()=>{const pl=plan();if(q('#glClr').checked)S().guides=[];let n=0;for(const [o,p] of pl)if(addGuide(o,p))n++;
    LS.set('sup.guideLayout',{cols:q('#glC').checked,nc:+q('#glNc').value,cw:q('#glCw').value,cg:+q('#glCg').value,rows:q('#glR').checked,nr:+q('#glNr').value,rh:q('#glRh').value,rg:+q('#glRg').value,mar:q('#glM').checked,mt:+q('#glMt').value,ml:+q('#glMl').value,mb:+q('#glMb').value,mr:+q('#glMr').value,center:q('#glCen').checked,clear:q('#glClr').checked});
    UI().closeModal();guideStep('Guide layout');render();toast('Added '+n+' guides')}}
function selBounds(){try{if(!C().hasSel())return null;const sc=C().selCanvas,W=sc.width,H=sc.height,d=sc.getContext('2d').getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y++){const r=y*W*4;for(let x=0;x<W;x++)if(d[r+x*4+3]>8){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}return x1<0?null:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}}catch(e){return null}}
function guidesFromSel(){const b=selBounds();if(!b){toast('Make a selection first');return}addGuide('v',b.x);addGuide('v',b.x+b.w);addGuide('h',b.y);addGuide('h',b.y+b.h);addGuide('v',b.x+b.w/2);addGuide('h',b.y+b.h/2);guideStep('Guides from selection');render();toast('Guides added around the selection')}
function gridDialog(){const g=gridCfg();const row=window.SupWin.row,box=UI().openModal(`<h2 data-size="M" data-kind="Live">Grid &amp; Guides</h2>
  <div class="wnH">Grid</div><div class="wnL">
   <label class="pfR"><div><b>Show grid</b></div><span><input type="checkbox" class="wnSw" id="gdOn" ${g.on?'checked':''}></span></label><label class="pfR"><div><b>Snap to grid</b><small>Things you move and draw stick to the lines</small></div><span><input type="checkbox" class="wnSw" id="gdSnap" ${g.snap?'checked':''}></span></label>
   ${row('Gridline every',`<span class="wnU"><input type="number" id="gdE" min="2" max="4000" value="${g.every}"><i>px</i></span>`)}${row('Subdivisions',`<input type="number" id="gdS" min="1" max="20" value="${g.subs}">`,'Finer lines in between')}
   ${row('Look',`<select id="gdSt" aria-label="Style"><option value="lines">Lines</option><option value="dashed">Dashed lines</option><option value="dots">Dots</option></select><input type="color" id="gdC" value="${g.color}" aria-label="Color">`)}${row('Opacity',`<input type="range" id="gdO" min="5" max="100" value="${g.opacity}">`)}</div>
  <div class="wnH">Guides</div><div class="wnL">${row('Color',`<input type="color" id="gdGc" value="${LS.get('sup.guideColor','#00d4ff')}">`)}<label class="pfR"><div><b>Lock guides</b><small>They can’t be moved by accident</small></div><span><input type="checkbox" class="wnSw" id="gdLock" ${S().guidesLocked?'checked':''}></span></label></div>
  <div class="wnB2"><button class="btn" id="gdNew">New guide…</button><button class="btn" id="gdLay">New guide layout…</button><button class="btn" id="gdClr">Clear guides</button></div>
  <div class="btnRow"><button class="btn primary" id="gdOk">Done</button></div>`);
  const q=s=>box.querySelector(s);q('#gdSt').value=g.style;
  const upd=()=>{setGrid({on:q('#gdOn').checked,snap:q('#gdSnap').checked,every:clamp(+q('#gdE').value||100,2,4000),subs:clamp(+q('#gdS').value||1,1,20),style:q('#gdSt').value,color:q('#gdC').value,opacity:+q('#gdO').value});LS.set('sup.guideColor',q('#gdGc').value);S().guidesLocked=q('#gdLock').checked};
  box.querySelectorAll('input,select').forEach(i=>{i.oninput=upd;i.onchange=upd});
  q('#gdNew').onclick=()=>{upd();newGuideDialog()};q('#gdLay').onclick=()=>{upd();guideLayoutDialog()};q('#gdClr').onclick=()=>{if(S().guides.length){S().guides=[];guideStep('Clear guides')}render();toast('Guides cleared')};
  q('#gdOk').onclick=()=>{upd();UI().closeModal()}}

/* ================= options bar for the new tools ================= */
function refreshOpts(){try{UI().buildOptions()}catch(e){}try{const h=document.querySelector('#inspectorEl .poInsp');if(h&&UI().refreshInspector)UI().refreshInspector()}catch(e){}}
let roT=0;function refreshOptsSoon(){clearTimeout(roT);roT=setTimeout(refreshOpts,60)}
const SIZES=[[1,'Point Sample'],[3,'3 by 3 Average'],[5,'5 by 5 Average'],[11,'11 by 11 Average'],[31,'31 by 31 Average'],[51,'51 by 51 Average'],[101,'101 by 101 Average']];
function sizeSel(){return `<label class="poL">Sample Size</label><select id="poEyeSize">${SIZES.map(s=>`<option value="${s[0]}" ${((S().eyeSize|0)||1)===s[0]?'selected':''}>${s[1]}</option>`).join('')}</select>`}
function modeBtns(){const m=S().selMode||'new';const b=(v,ic,t)=>`<button class="poSeg${m===v?' on':''}" data-selmode="${v}" title="${t}">${window.ico(ic)}</button>`;
  return `<span class="poGroup">${b('new','square','New selection')}${b('add','plus','Add to selection (Shift)')}${b('sub','minus','Subtract from selection (Alt)')}${b('int','combine','Intersect with selection (Shift+Alt)')}</span>`}
const OPTS={
  ellipsesel:null,
  rowsel:()=>modeBtns()+`<span class="poNote">Click to select a 1-pixel row across the picture</span>`,
  colsel:()=>modeBtns()+`<span class="poNote">Click to select a 1-pixel column</span>`,
  polylasso:()=>modeBtns()+`<label class="poL">Feather</label><input type="number" id="poFeather" min="0" max="100" value="${S().feather||0}" style="width:60px"><span class="poNote">Click points · click the first point or double-click to close · Backspace undoes a point · Esc cancels</span>`,
  objsel:()=>modeBtns()+`<label class="poL">Mode</label><select id="poObjMode"><option value="rect">Rectangle</option><option value="lasso" ${S().objMode==='lasso'?'selected':''}>Lasso</option></select><label class="poChk"><input type="checkbox" id="poFinder" ${S().objFinder!==false?'checked':''}> Object finder</label><label class="poChk"><input type="checkbox" id="poAll" ${S().selSampleAll!==false?'checked':''}> Sample all layers</label><button class="poBtn" id="poSubject" data-ai title="Select the main subject">${window.ico('user-round')}<span>Select Subject</span></button>`,
  quicksel:()=>modeBtns()+`<label class="poL">Size</label><input type="range" id="poQs" min="4" max="300" value="${S().qsSize||30}"><output>${S().qsSize||30}</output><label class="poChk"><input type="checkbox" id="poAll" ${S().selSampleAll!==false?'checked':''}> Sample all layers</label>`,
  frame:()=>{const A=C().getActive(),f=A&&A.frame;return `<span class="poGroup"><button class="poSeg${S().frameKind!=='ellipse'?' on':''}" data-fk="rect" title="Rectangular frame">${window.ico('square')}</button><button class="poSeg${S().frameKind==='ellipse'?' on':''}" data-fk="ellipse" title="Elliptical frame">${window.ico('circle')}</button></span>`+
    (f?`<span class="poNote">${esc(A.name)}: ${Math.round(f.w)}×${Math.round(f.h)}</span><button class="poBtn" id="poFPlace">${window.ico('image-plus')}<span>Place image…</span></button><select id="poFFit"><option value="fill">Fill frame</option><option value="fit" ${f.fit==='fit'?'selected':''}>Fit inside frame</option></select><button class="poBtn" id="poFClear">${window.ico('trash-2')}<span>Clear</span></button>`:`<span class="poNote">Drag to draw a frame (Shift = square). Drop an image on it, or double-click it to place one.</span>`)},
  eyedropper:()=>sizeSel()+`<label class="poL">Sample</label><select id="poEyeFrom"><option value="all">All Layers</option><option value="layer" ${S().eyeFrom==='layer'?'selected':''}>Current Layer</option><option value="below" ${S().eyeFrom==='below'?'selected':''}>All Layers Below</option></select><span class="poNote">Alt-click picks the background colour</span>`,
  sampler:()=>{const L=S().samplers||[];return sizeSel()+`<span class="poSamp">${L.map((q,i)=>{const c=sampleAt(q);return `<span class="poSw" title="#${i+1} at ${q.x}, ${q.y}"><b>#${i+1}</b><i style="background:${hex(c)}"></i>${hex(c)}</span>`}).join('')||'<span class="poNote">Click to add up to 10 colour samplers · drag to move · Alt-click to remove</span>'}</span><button class="poBtn" id="poSClear">Clear All</button>`},
  ruler:()=>{const R=rulerInfo();const f=(v)=>v==null?'—':v.toFixed(1);return `<span class="poMeas">X: ${f(R&&R.x)} Y: ${f(R&&R.y)} W: ${f(R&&R.w)} H: ${f(R&&R.h)} A: ${f(R&&R.ang)}° L1: ${f(R&&R.len)}</span><button class="poBtn" id="poStraight" ${R?'':'disabled'}>${window.ico('rotate-cw')}<span>Straighten Layer</span></button><button class="poBtn" id="poRClear" ${R?'':'disabled'}>Clear</button>`},
  note:()=>`<label class="poL">Author</label><input type="text" id="poAuthor" value="${esc(LS.get('sup.noteAuthor',''))}" style="width:120px" maxlength="40"><label class="poL">Color</label><input type="color" id="poNoteC" value="${S().noteColor||'#fff7c2'}"><button class="poBtn" id="poNClear">Clear All</button><label class="poChk"><input type="checkbox" id="poNShow" ${document.body.classList.contains('hideNotes')?'':'checked'}> Show notes</label>`,
  count:()=>{const c=countState(),G=c.groups[c.cur],tot=c.groups.reduce((a,g)=>a+g.marks.length,0);return `<span class="poMeas">Count: ${G.marks.length}${c.groups.length>1?' (all '+tot+')':''}</span><select id="poCG">${c.groups.map((g,i)=>`<option value="${i}" ${i===c.cur?'selected':''}>${esc(g.name)}</option>`).join('')}</select><button class="poBtn" id="poCGNew" title="New count group">${window.ico('plus')}</button><label class="poChk"><input type="checkbox" id="poCGVis" ${G.visible!==false?'checked':''}> Show</label><input type="color" id="poCGc" value="${G.color}"><label class="poL">Marker</label><input type="number" id="poCSz" min="2" max="60" value="${c.size||10}" style="width:52px"><label class="poL">Label</label><input type="number" id="poCLb" min="6" max="72" value="${c.label||14}" style="width:52px"><button class="poBtn" id="poCClear">Clear</button>`},
  hand:()=>`<label class="poChk"><input type="checkbox" id="poFlick" ${S().flick!==false?'checked':''}> Flick panning</label><button class="poBtn" id="po100">100%</button><button class="poBtn" id="poFit">Fit Screen</button><button class="poBtn" id="poFill">Fill Screen</button>`,
  gradient:()=>{const g=grad(),T=[['linear','grad-linear','Linear'],['radial','grad-radial','Radial'],['angle','grad-angle','Angle'],['reflected','grad-reflected','Reflected'],['diamond','grad-diamond','Diamond']];
    return `<button class="poGrad" id="poGrad" title="Click to edit the gradient" style="background:${gradCss(g)}"></button><button class="poBtn poDrop" id="poGradPre" title="Gradient presets">${window.ico('chevron-down')}</button>
    <span class="poGroup">${T.map(t=>`<button class="poSeg${g.type===t[0]?' on':''}" data-gt="${t[0]}" title="${t[2]} gradient">${window.ico(t[1])}</button>`).join('')}</span>
    <label class="poL">Mode</label><select id="poGBlend">${['source-over:Normal','multiply:Multiply','screen:Screen','overlay:Overlay','soft-light:Soft Light','color:Color','luminosity:Luminosity','difference:Difference'].map(o=>{const [v,l]=o.split(':');return `<option value="${v}" ${g.blend===v?'selected':''}>${l}</option>`}).join('')}</select>
    <label class="poL">Opacity</label><input type="number" id="poGOp" min="1" max="100" value="${g.opacity}" style="width:52px"><span class="poU">%</span>
    <label class="poChk"><input type="checkbox" id="poGRev" ${g.reverse?'checked':''}> Reverse</label><label class="poChk"><input type="checkbox" id="poGDi" ${g.dither!==false?'checked':''}> Dither</label><label class="poChk"><input type="checkbox" id="poGTr" ${g.trans!==false?'checked':''}> Transparency</label>`},
};
function wireOpts(host){const q=(s)=>host.querySelector(s),on=(s,ev,f)=>{const el=q(s);if(el)el[ev]=f};
  host.querySelectorAll('[data-selmode]').forEach(b=>b.onclick=()=>{S().selMode=b.dataset.selmode;refreshOpts()});
  on('#poFeather','oninput',e=>{S().feather=clamp(+e.target.value||0,0,100)});
  on('#poObjMode','onchange',e=>{S().objMode=e.target.value});
  on('#poFinder','onchange',e=>{S().objFinder=e.target.checked;hoverReg=null;render()});
  on('#poAll','onchange',e=>{S().selSampleAll=e.target.checked;ana=null;hoverReg=null});
  on('#poSubject','onclick',()=>{try{UI().selectSubjectFlow()}catch(e){}});
  on('#poQs','oninput',e=>{S().qsSize=+e.target.value;const o=e.target.nextElementSibling;if(o)o.textContent=e.target.value});
  host.querySelectorAll('[data-fk]').forEach(b=>b.onclick=()=>{S().frameKind=b.dataset.fk;refreshOpts()});
  on('#poFPlace','onclick',()=>{const A=C().getActive();if(A&&A.frame)pickFrameImage(A)});
  on('#poFFit','onchange',e=>{const A=C().getActive();if(A&&A.frame){if(A.frame.empty)A.frame.fit=e.target.value;else refitFrame(A,e.target.value)}});
  on('#poFClear','onclick',()=>{const A=C().getActive();if(A&&A.frame)clearFrame(A);refreshOpts()});
  on('#poEyeSize','onchange',e=>{S().eyeSize=+e.target.value;if(S().tool==='sampler')refreshOpts()});
  on('#poEyeFrom','onchange',e=>{S().eyeFrom=e.target.value});
  on('#poSClear','onclick',()=>{S().samplers=[];refreshOpts();render()});
  on('#poStraight','onclick',straighten);on('#poRClear','onclick',()=>{S().ruler=null;refreshOpts();render()});
  on('#poAuthor','oninput',e=>LS.set('sup.noteAuthor',e.target.value.slice(0,40)));
  on('#poNoteC','oninput',e=>{S().noteColor=e.target.value});
  on('#poNClear','onclick',async()=>{const n=(S().notes||[]).length;if(!n)return;const ok=window.supConfirm?await window.supConfirm('Delete all '+n+' notes?'):true;if(!ok)return;S().notes=[];try{UI().refreshNotes()}catch(e){}});
  on('#poNShow','onchange',e=>document.body.classList.toggle('hideNotes',!e.target.checked));
  on('#poCG','onchange',e=>{countState().cur=+e.target.value;refreshOpts();render()});
  on('#poCGNew','onclick',()=>{const c=countState();const cols=['#e8344e','#2b8cff','#2fbf71','#ff9f1c','#9b5de5','#00bbf9'];c.groups.push({name:'Count Group '+(c.groups.length+1),color:cols[c.groups.length%cols.length],visible:true,marks:[]});c.cur=c.groups.length-1;refreshOpts()});
  on('#poCGVis','onchange',e=>{countState().groups[countState().cur].visible=e.target.checked;render()});
  on('#poCGc','oninput',e=>{countState().groups[countState().cur].color=e.target.value;render()});
  on('#poCSz','oninput',e=>{countState().size=clamp(+e.target.value||10,2,60);render()});
  on('#poCLb','oninput',e=>{countState().label=clamp(+e.target.value||14,6,72);render()});
  on('#poCClear','onclick',()=>{const c=countState();c.groups[c.cur].marks=[];refreshOpts();render()});
  on('#poFlick','onchange',e=>{S().flick=e.target.checked});
  on('#po100','onclick',()=>C().setZoom(1));on('#poFit','onclick',()=>C().fitZoom());on('#poFill','onclick',fillScreen);
  on('#poGrad','onclick',gradientEditor);
  on('#poGradPre','onclick',(e)=>{try{window.SupProUI.gradientPopup(e.currentTarget)}catch(err){gradientEditor()}});
  host.querySelectorAll('[data-gt]').forEach(b=>b.onclick=()=>{grad().type=b.dataset.gt;syncOld();if(sess)live();refreshOpts();try{window.SupProUI.refreshTaskbar()}catch(e){}});
  on('#poGBlend','onchange',e=>{grad().blend=e.target.value;if(sess)live()});
  on('#poGOp','oninput',e=>{grad().opacity=clamp(+e.target.value||100,1,100);if(sess)live()});
  on('#poGRev','onchange',e=>{grad().reverse=e.target.checked;if(sess)live()});
  on('#poGDi','onchange',e=>{grad().dither=e.target.checked;if(sess)live()});
  on('#poGTr','onchange',e=>{grad().trans=e.target.checked;if(sess)live()});
}
/* the options bar and the Inspector's Controls tab both show our tools' settings */
const optsOf=(t)=>OPTS[t]||(window.SupToolOpts&&window.SupToolOpts[t]&&window.SupToolOpts[t].html)||null,wireAll=(h)=>{wireOpts(h);const x=window.SupToolOpts&&window.SupToolOpts[S().tool];if(x&&x.wire)x.wire(h)};
function optionsFor(){const t=S().tool,f=optsOf(t);const host=$('#toolOptionsEl');if(!f||!host)return false;
  const T=((UI()&&UI().TOOLS)||[]).find(x=>x.id===t);
  host.innerHTML=`<span class="poTool">${window.ico((T&&T.icon)||'circle')}<b>${esc(T?T.name:t)}</b></span>`+f()+(window.SupMatte?window.SupMatte.optBtn(t):'');
  wireAll(host);if(window.SupMatte)window.SupMatte.optWire(host);try{host.dispatchEvent(new Event('scroll'))}catch(e){}return true}
function inspectorHTML(t){const f=window.SupToolOpts&&window.SupToolOpts[t]&&window.SupToolOpts[t].side||optsOf(t);if(!f)return null;Promise.resolve().then(()=>{const h=document.querySelector('#inspectorEl .poInsp');if(h&&!h._w){h._w=1;wireAll(h)}});
  return `<div class="poInsp">${f()}</div>`}
function hookOptions(){}
/* ================= registration ================= */
const NEW_TOOLS=[
  {id:'ellipsesel',icon:'ellipse-dashed',name:'Elliptical marquee',key:'M'},
  {id:'rowsel',icon:'row-marquee',name:'Single row marquee',key:''},
  {id:'colsel',icon:'col-marquee',name:'Single column marquee',key:''},
  {id:'polylasso',icon:'poly-lasso',name:'Polygonal lasso',key:'L'},
  {id:'objsel',icon:'obj-select',name:'Object selection',key:'W'},
  {id:'quicksel',icon:'quick-select',name:'Quick selection',key:'W'},
  {id:'frame',icon:'frame',name:'Frame',key:'K'},
  {id:'sampler',icon:'sampler',name:'Color sampler',key:'I'},
  {id:'ruler',icon:'ruler',name:'Ruler',key:'I'},
  {id:'note',icon:'sticky-note',name:'Note',key:'I'},
  {id:'count',icon:'count',name:'Count',key:'I'},
  {id:'reference',icon:'picture-in-picture-2',name:'Reference image',key:'I'},
];
function register(){
  const U=UI();if(!U||!U.TOOLS)return false;
  for(const t of NEW_TOOLS)if(!U.TOOLS.some(x=>x.id===t.id))U.TOOLS.push(Object.assign({mi:''},t));
  const R=U.TOOLS.find(x=>x.id==='rectsel');if(R)R.name='Rectangular marquee';
  const H=U.TOOLS.find(x=>x.id==='hand');if(H)H.name='Hand';
  window.SupToolExt=Object.assign(window.SupToolExt||{},{rowsel:EXT.rowsel,colsel:EXT.colsel,polylasso:EXT.polylasso,objsel:EXT.objsel,quicksel:EXT.quicksel,frame:EXT.frame,sampler:EXT.sampler,ruler:EXT.ruler,note:EXT.note,count:EXT.count,hand:EXT.hand,gradient:EXT.gradient});
  const H2=window.SupOverlayHooks=window.SupOverlayHooks||[];
  H2.push(gridOverlay,framesOverlay,samplersOverlay,rulerOverlay,countOverlay,(x)=>{const X=EXT[S().tool];if(X&&X.overlay)X.overlay(x)},(x)=>{if(S().tool!=='gradient'&&sess)EXT.gradient.overlay(x)});
  hookOptions();wireFrameDrop();
  // keys for the polygonal lasso / gradient session (capture: before the editor's own Esc/Backspace handling)
  window.addEventListener('keydown',(e)=>{const t=e.target,tag=((t&&t.tagName)||'').toLowerCase();if(tag==='input'||tag==='textarea'||tag==='select'||(t&&t.isContentEditable))return;
    {const mb=document.getElementById('modalBackEl');if(mb&&mb.classList.contains('show'))return;if(window.Sup3D&&window.Sup3D.isOpen&&window.Sup3D.isOpen())return}
    if(poly.pts&&S().tool==='polylasso'){if(e.key==='Escape'){poly.pts=null;render();e.preventDefault();e.stopImmediatePropagation()}else if(e.key==='Enter'){polyClose();e.preventDefault();e.stopImmediatePropagation()}else if(e.key==='Backspace'||e.key==='Delete'){poly.pts.pop();if(!poly.pts.length)poly.pts=null;render();e.preventDefault();e.stopImmediatePropagation()}}
    else if(sess&&S().tool==='gradient'){if(e.key==='Escape'){cancelGrad();e.preventDefault();e.stopImmediatePropagation()}else if(e.key==='Enter'){commitGrad();e.preventDefault();e.stopImmediatePropagation()}}
  },true);
  const o=ov();if(o)o.addEventListener('dblclick',(e)=>{if(S().tool==='polylasso'&&poly.pts){if(poly.pts.length>3)poly.pts.pop();polyClose()}
    else if(S().tool==='move'||S().tool==='frame'){const r=o.getBoundingClientRect(),p={x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH},F=frameAt(p);if(F&&F.frame.empty)pickFrameImage(F)}});
  if(o)o.addEventListener('pointerleave',()=>{if(hoverReg){hoverReg=null;render()}if(EXT.quicksel.cur){EXT.quicksel.cur=null;render()}});
  // guide lock: block guide dragging while locked
  document.addEventListener('pointerdown',(e)=>{if(!S().guidesLocked)return;const el=e.target;if(el&&el.classList&&(el.classList.contains('rTop')||el.classList.contains('rLeft'))){e.stopImmediatePropagation();e.preventDefault();toast('Guides are locked (View › Guides › Lock Guides)')}},true);
  return true;
}
function exportDoc(){return {samplers:S().samplers||[],ruler:S().ruler||null,counts:S().counts||null,docMeta:S().docMeta||null,grad2:S().grad2||null,guidesLocked:!!S().guidesLocked,refs:window.SupRefs?window.SupRefs.out():undefined,refsOff:!!S().refsOff||undefined,comps:window.SupComps?window.SupComps.out():undefined,planes:S().planes||undefined}}
function importDoc(d){sess=null;poly.pts=null;hoverReg=null;ana=null;
  const ok=(v)=>v&&typeof v==='object';
  S().samplers=d&&Array.isArray(d.samplers)?d.samplers.slice(0,10).filter(ok).map(q=>({x:+q.x||0,y:+q.y||0})):[];
  S().ruler=d&&ok(d.ruler)?{x0:+d.ruler.x0||0,y0:+d.ruler.y0||0,x1:+d.ruler.x1||0,y1:+d.ruler.y1||0}:null;
  S().counts=d&&ok(d.counts)&&Array.isArray(d.counts.groups)?{cur:0,size:clamp(+d.counts.size||10,2,60),label:clamp(+d.counts.label||14,6,72),groups:d.counts.groups.slice(0,20).filter(ok).map(g=>({name:String(g.name||'Count Group').slice(0,40),color:/^#[0-9a-f]{6}$/i.test(g.color)?g.color:'#e8344e',visible:g.visible!==false,marks:Array.isArray(g.marks)?g.marks.slice(0,5000).filter(ok).map(q=>({x:+q.x||0,y:+q.y||0})):[]}))}:null;
  S().docMeta=d&&ok(d.docMeta)?{dpi:clamp(+d.docMeta.dpi||72,1,9600),mode:String(d.docMeta.mode||'RGB Color').slice(0,30),bits:[8,16,32].includes(+d.docMeta.bits)?+d.docMeta.bits:8,profile:String(d.docMeta.profile||'sRGB IEC61966-2.1').slice(0,80),par:clamp(+d.docMeta.par||1,0.1,4),parName:String(d.docMeta.parName||'Square Pixels').slice(0,60)}:null;
  if(d&&ok(d.grad2)&&Array.isArray(d.grad2.stops)&&d.grad2.stops.length>=2){const g=d.grad2;S().grad2={stops:g.stops.slice(0,32).filter(ok).map(s=>({p:clamp(+s.p||0,0,1),c:/^#[0-9a-f]{6}$/i.test(s.c)?s.c:'#000000',a:clamp(s.a==null?1:+s.a,0,1)})),mids:[],type:['linear','radial','angle','reflected','diamond'].includes(g.type)?g.type:'linear',reverse:!!g.reverse,dither:g.dither!==false,opacity:clamp(+g.opacity||100,1,100),smooth:clamp(g.smooth==null?100:+g.smooth,0,100),blend:typeof g.blend==='string'?g.blend:'source-over',trans:g.trans!==false,bias:clamp(+g.bias||0.5,0.05,0.95),name:String(g.name||'Custom').slice(0,40)}}
  S().guidesLocked=!!(d&&d.guidesLocked);
  try{if(window.SupRefs)window.SupRefs.take(d&&d.refs,d&&d.refsOff)}catch(e){console.warn(e)}
  try{if(window.SupComps)window.SupComps.take(d&&d.comps)}catch(e){console.warn(e)}
  S().planes=d&&d.planes&&window.SupPersp?window.SupPersp.clean(d.planes):null;
  try{window.SupProUI&&window.SupProUI.docChanged&&window.SupProUI.docChanged()}catch(e){}
}
window.SupPro={segment,exportDoc,importDoc,grad,gradCss,presetCss,GPRESETS,customPresets,setPreset,gradientEditor,commitGrad,cancelGrad,get gradSession(){return sess},live,
  frameAt,frameLayers,placeInFrame,fillFrame,pickFrameImage,refitFrame,clearFrame,sampleAt,hex,rulerInfo,straighten,countState,gridCfg,setGrid,gridDialog,newGuideDialog,guideLayoutDialog,guidesFromSel,guideMenuItems,addGuide,
  selBounds,snapGrid,segment,commitMask,fillScreen,EXT,NEW_TOOLS,refreshOpts,optionsFor,inspectorHTML};
function boot(){if(!register()){setTimeout(boot,60);return}try{UI().buildToolbar()}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
})();
