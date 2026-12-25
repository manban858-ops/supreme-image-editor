/* Supreme FX: adjustments + filters */
(function(){
"use strict";
/* `hushed` is the editor as a filter sees it while it runs for a live filter: nothing is redrawn, no undo step, no message */
let hush=null,hushed=null;const C=()=>hushed||window.SupCore,S=()=>window.Sup;
function selAlpha(){
  const c=C(); const sc=c.selCanvas;
  try{return sc.getContext('2d',{willReadFrequently:true}).getImageData(0,0,sc.width,sc.height)}catch(e){return null}
}
// while a filter runs it works on `over`, a cut-out of the picture; the selection is applied afterwards for all of them
let over=null;
function hasSelFast(){if(over)return false;try{return C().hasSel()}catch(e){return false}}
function activeCanvas(){const L=C().getActive();return L?L.canvas:null}
function targetCtx(){
  if(over)return over;
  // paints to layer or mask depending on S().paintingTarget when mask present
  const L=C().getActive();if(!L)return null;
  if(S().paintingTarget==='mask'&&L.mask)return {canvas:L.mask,ctx:L.mask.getContext('2d',{willReadFrequently:true}),isMask:true,ox:0,oy:0,layer:L};
  if(S().paintingTarget==='fmask'&&L.fmask)return {canvas:L.fmask,ctx:L.fmask.getContext('2d',{willReadFrequently:true}),isMask:true,ox:0,oy:0,layer:L};
  // folders hold no pixels — Adjust/Filter act on layers (mask work allowed above)
  if(C().isGroup&&C().isGroup(L))return null;
  return {canvas:L.canvas,ctx:L.canvas.getContext('2d',{willReadFrequently:true}),isMask:false,ox:L.x||0,oy:L.y||0,layer:L};
}
// selection alpha resampled into layer-local coordinates (handles layer offsets)
function selAligned(W,H,ox,oy,from){
  try{
    const c=C().mkCanvas(W,H);const x=c.getContext('2d',{willReadFrequently:true});
    x.drawImage(from||C().selCanvas,-ox,-oy);
    return x.getImageData(0,0,W,H);
  }catch(e){return null}
}
function applyPixels(fn,label){
  const t=targetCtx();if(!t)return;const {canvas,ctx}=t;
  const W=canvas.width,H=canvas.height;
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return}
  const sel=hasSelFast()?selAligned(W,H,t.ox||0,t.oy||0):null;
  const d=img.data;
  if(t.isMask){
    // masks: apply fn to white overlay? just apply brightness-like to mask gray
    for(let i=0;i<d.length;i+=4){const v=(d[i]+d[i+1]+d[i+2])/3;const nv=fn._mask?fn._mask(v):v;d[i]=d[i+1]=d[i+2]=nv}
    ctx.putImageData(img,0,0);
  }else{
    if(sel&&!fn.ignoreSel){
      const sa=sel.data;
      const tmp=new Uint8ClampedArray(d);
      for(let p=0;p<d.length;p+=4){
        const a=sa[p+3]/255;if(a===0)continue;
        const r=d[p],g=d[p+1],b=d[p+2];
        const out=fn(r,g,b,p/4);
        tmp[p]=r+(out[0]-r)*a;tmp[p+1]=g+(out[1]-g)*a;tmp[p+2]=b+(out[2]-b)*a;
      }
      for(let i=0;i<d.length;i++)d[i]=tmp[i];
    }else{
      for(let p=0;p<d.length;p+=4){const out=fn(d[p],d[p+1],d[p+2],p/4);d[p]=out[0];d[p+1]=out[1];d[p+2]=out[2]}
    }
    ctx.putImageData(img,0,0);
  }
  if(label){try{C().rebakePristine()}catch(e){}C().pushHistory(label);}
  C().render();
}
// convolve helper with selection composite
function convolve(kernel,label,divisor,offset=0){
  const t=targetCtx();if(!t||t.isMask){ // simple blur on mask via ctx filter
    if(t){t.ctx.filter='blur(2px)';const c=C().cloneCanvas(t.canvas);t.ctx.filter='none';t.ctx.clearRect(0,0,t.canvas.width,t.canvas.height);t.ctx.drawImage(c,0,0);if(label)C().pushHistory(label);C().render()}
    return;
  }
  const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  let src;try{src=ctx.getImageData(0,0,W,H)}catch(e){return}
  const ks=Math.sqrt(kernel.length)|0,half=ks>>1;
  const out=ctx.createImageData(W,H);const sd=src.data,od=out.data;
  const div=divisor||kernel.reduce((a,b)=>a+b,0)||1;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    if(!sd[(y*W+x)*4+3])continue;let r=0,g=0,b=0;
    for(let ky=0;ky<ks;ky++)for(let kx=0;kx<ks;kx++){
      const px=Math.min(W-1,Math.max(0,x+kx-half)),py=Math.min(H-1,Math.max(0,y+ky-half));
      const w=kernel[ky*ks+kx];const i=(py*W+px)*4,o=sd[i+3]?i:(y*W+x)*4;r+=sd[o]*w;g+=sd[o+1]*w;b+=sd[o+2]*w;
    }
    const i=(y*W+x)*4;od[i]=r/div+offset;od[i+1]=g/div+offset;od[i+2]=b/div+offset;od[i+3]=sd[i]; // keep alpha
  }
  // selection composite
  if(hasSelFast()){
    const sel=selAligned(W,H,t.ox||0,t.oy||0);if(sel){const sa=sel.data;for(let p=0;p<od.length;p+=4){const al=sa[p+3]/255;od[p]=sd[p]+(od[p]-sd[p])*al;od[p+1]=sd[p+1]+(od[p+1]-sd[p+1])*al;od[p+2]=sd[p+2]+(od[p+2]-sd[p+2])*al}}
  }
  ctx.putImageData(out,0,0);
  if(label){try{C().rebakePristine()}catch(e){}C().pushHistory(label);}C().render();
}
/* ---- premultiplied float helpers: averaging this way never drags the hidden colour of see-through pixels in ---- */
function pixelPass(fn,label){
  const t=targetCtx();if(!t)return;const {canvas,ctx}=t,W=canvas.width,H=canvas.height,im=ctx.getImageData(0,0,W,H),d=im.data,P=new Float32Array(d.length);
  for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;P[i]=d[i]*a;P[i+1]=d[i+1]*a;P[i+2]=d[i+2]*a;P[i+3]=d[i+3]}
  fn(P,W,H);
  for(let i=0;i<d.length;i+=4){const a=P[i+3];if(a<=0.3){d[i+3]=0;continue}const k=255/a;d[i]=P[i]*k;d[i+1]=P[i+1]*k;d[i+2]=P[i+2]*k;d[i+3]=a+0.5|0}
  ctx.putImageData(im,0,0);if(label)C().pushHistory(label);
}
function boxP(P,W,H,r){ // running sums; edges repeat
  const T=new Float32Array(P.length),n=2*r+1,pass=(a,b,A,B,sa,sb)=>{for(let j=0;j<B;j++)for(let c=0;c<4;c++){const o=j*sb*4+c,m=(A-1)*sa*4;let s=0;for(let k=-r;k<=r;k++)s+=a[o+Math.max(0,Math.min(A-1,k))*sa*4];for(let i=0;i<A;i++){b[o+i*sa*4]=s/n;const u=(i+r+1)*sa*4,l=(i-r)*sa*4;s+=a[o+(u>m?m:u)]-a[o+(l<0?0:l)]}}};
  pass(P,T,W,H,1,W);pass(T,P,H,W,W,1);
}
function gaussP(P,W,H,s){if(s<0.35)return;if(s<2){ // small radii: exact kernel
    const r=Math.max(1,Math.ceil(s*2.6)),k=[];let t=0;for(let i=-r;i<=r;i++){const v=Math.exp(-i*i/(2*s*s));k.push(v);t+=v}const T=new Float32Array(P.length);
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let c=0;c<4;c++){let v=0;for(let i=-r;i<=r;i++){const xx=x+i<0?0:x+i>=W?W-1:x+i;v+=P[(y*W+xx)*4+c]*k[i+r]}T[(y*W+x)*4+c]=v/t}
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let c=0;c<4;c++){let v=0;for(let i=-r;i<=r;i++){const yy=y+i<0?0:y+i>=H?H-1:y+i;v+=T[(yy*W+x)*4+c]*k[i+r]}P[(y*W+x)*4+c]=v/t}return}
  const w=Math.sqrt(12*s*s/3+1);let l=Math.floor(w);if(l%2===0)l--;const m=Math.round((12*s*s-3*l*l-12*l-9)/(-4*l-4));for(let i=0;i<3;i++)boxP(P,W,H,((i<m?l:l+2)-1)/2)}
function blurOver(t,r){const {canvas,ctx}=t;if(r<0.3)return;const o=C().softCopy(canvas,r);ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalCompositeOperation='copy';ctx.drawImage(o,0,0);ctx.restore()}
/* Every filter goes through here. It gets a cut-out of just the area that matters (the selection, or what is drawn on
   the layer), and the result is put back through the selection — the same for pixels and for masks.
     spread   how far the effect reaches: blurs may grow past the drawing, and need its surroundings
     near     how much of the surroundings it looks at (sharpen, noise removal), without growing
     whole    effects laid out over the whole layer (vignette, scanlines…) */
function guarded(fn,o){
  o=o||{};const core=C(),L=core.getActive();if(!L||over)return fn();
  if(L.adj&&!L.mask){window.SupAdjust.whiteMask(L);S().paintingTarget='mask'}else if(L.adj)S().paintingTarget='mask';
  if(core.isGroup(L)&&!(S().paintingTarget==='mask'&&L.mask)){core.toast('That works on layers — select a layer inside the folder');return false}
  const lk=window.SupTools&&window.SupTools.lockedOf&&window.SupTools.lockedOf(L);if(lk){core.toast('“'+lk.name+'” is locked — click its lock to edit it');return false}
  const fm=S().paintingTarget==='fmask'&&!!L.fmask,isMask=fm||(S().paintingTarget==='mask'&&!!L.mask),sel=core.hasSel();
  if(!isMask&&L.rot&&(sel||o.spread))core.expandLayerToDoc(L);
  const sp=Math.ceil(o.spread||0),nr=Math.max(sp,Math.ceil(o.near||0)),W0=S().docW,H0=S().docH;let ox=isMask?0:L.x||0,oy=isMask?0:L.y||0,cv=fm?L.fmask:isMask?L.mask:L.canvas,b=isMask||o.whole?{x:0,y:0,w:cv.width,h:cv.height}:core.alphaBounds(cv,0);
  if(!b){if(!o.fill){core.toast('“'+L.name+'” is empty — nothing to change');return false}b={x:0,y:0,w:cv.width,h:cv.height}}
  // a drawing in the open grows softly; a picture that fills the page keeps solid edges
  if(!isMask&&sp&&!o.whole){const x0=b.x+ox,y0=b.y+oy,x1=x0+b.w,y1=y0+b.h,g=[x0<=0?x0:x0-sp,y0<=0?y0:y0-sp,x1>=W0?x1:x1+sp,y1>=H0?y1:y1+sp];
    if(core.growTo(L,g[0],g[1],g[2],g[3])){ox=L.x;oy=L.y;cv=L.canvas}b={x:g[0]-ox,y:g[1]-oy,w:g[2]-g[0],h:g[3]-g[1]}}
  let R=b;if(sel){const s=core.selBounds(),x=Math.max(b.x,s.x-ox),y=Math.max(b.y,s.y-oy);R={x,y,w:Math.min(b.x+b.w,s.x-ox+s.w)-x,h:Math.min(b.y+b.h,s.y-oy+s.h)-y};if(R.w<=0||R.h<=0){core.toast('Nothing of “'+L.name+'” is inside the selection');return false}}
  if(o.whole&&!sel)R=b;
  const I=o.whole?{x:0,y:0,w:cv.width,h:cv.height}:{x:Math.max(0,R.x-nr),y:Math.max(0,R.y-nr)};if(!o.whole){I.w=Math.min(cv.width,R.x+R.w+nr)-I.x;I.h=Math.min(cv.height,R.y+R.h+nr)-I.y}
  const t=core.mkCanvas(I.w,I.h),tx=t.getContext('2d',{willReadFrequently:true});tx.drawImage(cv,-I.x,-I.y);
  const outer=core.previewing;let lab=null,ok=true,r;over={canvas:t,ctx:tx,isMask:false,ox:ox+I.x,oy:oy+I.y,layer:L};core.hold(true);if(!outer)core.beginPreview();
  try{r=fn()}catch(e){console.warn(e);ok=false}finally{over=null;core.hold(false);if(!outer)lab=core.endPreview()}
  if(!ok||r===false){core.render();return false}
  const g=cv.getContext('2d',{willReadFrequently:true}),dx=R.x-I.x,dy=R.y-I.y;
  if(sel){ // mix by how strongly each pixel is selected
    const A=g.getImageData(R.x,R.y,R.w,R.h),a=A.data,B=tx.getImageData(dx,dy,R.w,R.h).data,sc=core.mkCanvas(R.w,R.h),q=sc.getContext('2d',{willReadFrequently:true});q.drawImage(core.selCanvas,-R.x-ox,-R.y-oy);const s=q.getImageData(0,0,R.w,R.h).data;
    for(let i=0;i<a.length;i+=4){const k=s[i+3]/255;if(k<=0)continue;if(k>=1){a[i]=B[i];a[i+1]=B[i+1];a[i+2]=B[i+2];a[i+3]=B[i+3];continue}const a0=a[i+3]*(1-k),a1=B[i+3]*k,n=a0+a1;if(n<=0){a[i+3]=0;continue}a[i]=(a[i]*a0+B[i]*a1)/n;a[i+1]=(a[i+1]*a0+B[i+1]*a1)/n;a[i+2]=(a[i+2]*a0+B[i+2]*a1)/n;a[i+3]=n+0.5|0}
    g.putImageData(A,R.x,R.y);
  }else{g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.clearRect(R.x,R.y,R.w,R.h);g.drawImage(t,dx,dy,R.w,R.h,R.x,R.y,R.w,R.h);g.restore()}
  if(!outer&&lab){if(!isMask)core.rebakePristine(L);core.pushHistory(lab)}else if(outer&&core.previewing)core.pushHistory(lab||'Edit');
  core.render();return true;
}
function gaussKernel(r){
  if(r<=0)return [1];const s=Math.max(1,Math.round(r));const size=s*2+1;const k=[];const sig=Math.max(.6,s/2);let sum=0;
  for(let y=-s;y<=s;y++)for(let x=-s;x<=s;x++){const v=Math.exp(-(x*x+y*y)/(2*sig*sig));k.push(v);sum+=v}
  return {k,sum};
}
// Fast grade kernel: same math as FX.gradePixel but with per-preview constants
// hoisted and gamma powers replaced by 256-entry LUTs, writing straight into
// a target array (no per-pixel array alloc, no per-pixel Math.pow setup).
function makeGradeFast(P){
  const k=0.5;
  const clampE=v=>Math.max(0.05,Math.min(20,v));
  const liftX=P.lift.m+P.lift.x*k, liftY=P.lift.m+P.lift.y*k, liftB=P.lift.m-(P.lift.x+P.lift.y)*k*0.5;
  const offX=P.offset.m+P.offset.x*k, offY=P.offset.m+P.offset.y*k, offB=P.offset.m-(P.offset.x+P.offset.y)*k*0.5;
  const gnX=P.gain.m+P.gain.x*k, gnY=P.gain.m+P.gain.y*k, gnB=P.gain.m-(P.gain.x+P.gain.y)*k*0.5;
  const ge=Math.pow(2,-P.gamma.m);
  const exR=clampE(ge*(1-P.gamma.x*k)), exG=clampE(ge*(1-P.gamma.y*k)), exB=clampE(ge*(1+(P.gamma.x+P.gamma.y)*k*0.5));
  const lutR=new Float32Array(256),lutG=new Float32Array(256),lutB=new Float32Array(256);
  for(let i=0;i<256;i++){const v=i/255;lutR[i]=Math.pow(v,exR)*255;lutG[i]=Math.pow(v,exG)*255;lutB[i]=Math.pow(v,exB)*255}
  const temp=P.temp*0.25, tint=P.tint*0.25;
  const sh=P.shadow*0.25, hi=P.high*0.25;
  const pv=P.pivot, ct=P.contrast;
  const sf=(P.sat==null?50:P.sat)/50;
  const hd=((P.hue==null?50:P.hue)-50)/50*Math.PI;
  const bst=(P.boost==null?0:P.boost)/100;
  const mx2=Math.max(0,Math.min(1,(P.lum==null?100:P.lum)/100));
  const needHue=hd!==0, needBst=bst!==0;
  return function(r,g,b,o,out){
    const or=r,og=g,ob=b;
    let R=r/255,Gg=g/255,B=b/255;
    let l0=0.299*R+0.587*Gg+0.114*B;
    const lw2=(1-l0)*(1-l0);
    R+=(liftX)*lw2+offX;Gg+=(liftY)*lw2+offY;B+=(liftB)*lw2+offB;
    l0=0.299*R+0.587*Gg+0.114*B;const gw=0.25+0.75*l0;
    R*=1+gnX*gw;Gg*=1+gnY*gw;B*=1+gnB*gw;
    // LUT fast path for the normal 0..1 range; out-of-range falls back to
    // Math.pow exactly like gradePixel (gain can push highlights above 1)
    let _q=Math.round(R*255);R=_q<0?0:_q>255?Math.pow(Math.max(0,R),exR):lutR[_q]/255;
    _q=Math.round(Gg*255);Gg=_q<0?0:_q>255?Math.pow(Math.max(0,Gg),exG):lutG[_q]/255;
    _q=Math.round(B*255);B=_q<0?0:_q>255?Math.pow(Math.max(0,B),exB):lutB[_q]/255;
    R+=temp;B-=temp;Gg+=tint;
    l0=0.299*R+0.587*Gg+0.114*B;
    const lwB=(1-l0)*(1-l0),hw=l0*l0;
    R+=sh*lwB;Gg+=sh*lwB;B+=sh*lwB;
    R+=hi*hw;Gg+=hi*hw;B+=hi*hw;
    R=pv+(R-pv)*ct;Gg=pv+(Gg-pv)*ct;B=pv+(B-pv)*ct;
    l0=0.299*R+0.587*Gg+0.114*B;
    R=l0+(R-l0)*sf;Gg=l0+(Gg-l0)*sf;B=l0+(B-l0)*sf;
    if(needHue){const c=C().hexToRgb(C().rgbToHex(Math.max(0,Math.min(255,Math.round(R*255))),Math.max(0,Math.min(255,Math.round(Gg*255))),Math.max(0,Math.min(255,Math.round(B*255)))));const hv=C().rgbToHsv(c.r,c.g,c.b);hv.h=(hv.h+hd*180/Math.PI+360)%360;const back=C().hsvToRgb(hv.h,hv.s,hv.v);R=back.r/255;Gg=back.g/255;B=back.b/255}
    if(needBst){l0=0.299*R+0.587*Gg+0.114*B;const mx=Math.max(R,Gg,B),mn=Math.min(R,Gg,B);const s0=Math.max(0,Math.min(1,(mx-mn)));const f=1+bst*(1-s0);R=l0+(R-l0)*f;Gg=l0+(Gg-l0)*f;B=l0+(B-l0)*f}
    R=or+(R*255-or)*mx2;Gg=og+(Gg*255-og)*mx2;B=ob+(B*255-ob)*mx2;
    out[o]=R>255?255:R<0?0:R;out[o+1]=Gg>255?255:Gg<0?0:Gg;out[o+2]=B>255?255:B<0?0:B;
  };
}
// ---- adjustments ----
const clamp01=(v)=>v<0?0:v>1?1:v;
const FX={
targetCtx,applyPixels,convolve,
brightnessContrast(b=0,c=0){
  b/=100;c/=100;const f=(1+Math.tan((c* (c<0?0.5:1) *Math.PI)/4));
  applyPixels((r,g,bl)=>{r=r*f+ (b*128) + (c*64);g=g*f+(b*128)+(c*64);bl=bl*f+(b*128)+(c*64);return [r,g,bl]},'Brightness/Contrast');
},
hueSatLight(h=0,s=0,l=0){
  // h -180..180, s/l -100..100
  applyPixels((r,g,b)=>{
    let mx=Math.max(r,g,b)/255,mn=Math.min(r,g,b)/255;let hh=0,ss=0,ll=(mx+mn)/2;
    if(mx!==mn){const d=mx-mn;ss=ll>0.5?d/(2-mx-mn):d/(mx+mn);
      if(mx===r/255)hh=((g-b)/255/d)%6;else if(mx===g/255)hh=(b-r)/255/d+2;else hh=(r-g)/255/d+4;hh*=60;if(hh<0)hh+=360}
    hh=(hh+h+360)%360;ss=Math.min(1,Math.max(0,ss*(1+s/100)));ll=Math.min(1,Math.max(0,ll+l/100));
    const c2=(1-Math.abs(2*ll-1))*ss,x=c2*(1-Math.abs(((hh/60)%2)-1)),m=ll-c2/2;let rr=0,gg=0,bb=0;
    if(hh<60){rr=c2;gg=x}else if(hh<120){rr=x;gg=c2}else if(hh<180){gg=c2;bb=x}else if(hh<240){gg=x;bb=c2}else if(hh<300){rr=x;bb=c2}else{rr=c2;bb=x}
    return [(rr+m)*255,(gg+m)*255,(bb+m)*255];
  },'Hue/Saturation');
},
exposure(ev=0){const f=Math.pow(2,ev);applyPixels((r,g,b)=>[r*f,g*f,b*f],'Exposure')},
temperature(t=0,tint=0){
  applyPixels((r,g,b)=>[r+t*1.2+tint*.3,g+tint*.2,b-t*1.2-tint*.3],'Temperature');
},
vibrance(v=0){v/=100;applyPixels((r,g,b)=>{const avg=(r+g+b)/3,mx=Math.max(r,g,b);const amt=(mx-avg)/255*v;return [r+(r-avg)*amt,g+(g-avg)*amt,b+(b-avg)*amt]},'Vibrance')},
shadowsHighlights(s=0,h=0){
  // s/h -100..100: lift/crush deep tones (weight ~(1-t)^2), tame/boost bright tones (weight ~t^2)
  s/=100;h/=100;
  applyPixels((r,g,b)=>{
    const f=(v)=>{const t=Math.min(1,Math.max(0,v/255));return v+s*90*(1-t)*(1-t)-h*70*t*t};
    return [f(r),f(g),f(b)];
  },'Shadows/Highlights');
},
levels(blk=0,wht=255,gamma=1){
  blk=Math.min(254,Math.max(0,blk));wht=Math.max(blk+1,Math.min(255,wht));
  const lut=[];for(let i=0;i<256;i++){let v=(i-blk)/(wht-blk);v=Math.min(1,Math.max(0,v));v=Math.pow(v,1/Math.max(.05,gamma));lut[i]=v*255}
  applyPixels((r,g,b)=>[lut[r|0],lut[g|0],lut[b|0]],'Levels');
},
curves(pts){
  // pts: [[x,y]...] 0..255 master
  const lut=new Array(256);const P=pts.slice().sort((a,b)=>a[0]-b[0]);
  for(let i=0;i<256;i++){
    let j=0;while(j<P.length-2&&i>P[j+1][0])j++;
    const p0=P[Math.max(0,j-1)],p1=P[j],p2=P[j+1]||P[j],p3=P[j+2]||p2;
    const t=(i-p1[0])/Math.max(1e-5,(p2[0]-p1[0]));const tt=Math.min(1,Math.max(0,t));
    // catmull-rom
    const v=0.5*((2*p1[1])+(-p0[1]+p2[1])*tt+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*tt*tt+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*tt*tt*tt);
    lut[i]=Math.min(255,Math.max(0,v));
  }
  applyPixels((r,g,b)=>[lut[r|0],lut[g|0],lut[b|0]],'Curves');
},
invert(){applyPixels((r,g,b)=>[255-r,255-g,255-b],'Invert')},
grayscale(){applyPixels((r,g,b)=>{const v=.299*r+.587*g+.114*b;return [v,v,v]},'Grayscale')},
sepia(){applyPixels((r,g,b)=>[Math.min(255,.393*r+.769*g+.189*b),Math.min(255,.349*r+.686*g+.168*b),Math.min(255,.272*r+.534*g+.131*b)],'Sepia')},
threshold(t=128){applyPixels((r,g,b)=>{const v=(.299*r+.587*g+.114*b)>t?255:0;return [v,v,v]},'Threshold')},
posterize(n=4){n=Math.max(2,Math.min(16,n|0));applyPixels((r,g,b)=>[Math.round(r/255*(n-1))/(n-1)*255,Math.round(g/255*(n-1))/(n-1)*255,Math.round(b/255*(n-1))/(n-1)*255],'Posterize')},
solarize(){applyPixels((r,g,b)=>[r>128?255-r:r,g>128?255-g:g,b>128?255-b:b],'Solarize')},
// how far darks and lights reach in each color; half a percent at both ends doesn't count, see-through places neither
autoReach(){const t=targetCtx();if(!t||t.isMask)return null;const d=t.ctx.getImageData(0,0,t.canvas.width,t.canvas.height).data,H=[0,1,2].map(()=>new Float64Array(256));let N=0;for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;if(!a)continue;H[0][d[i]]+=a;H[1][d[i+1]]+=a;H[2][d[i+2]]+=a;N+=a}if(!N)return null;const lo=[],hi=[],mid=[];for(let c=0;c<3;c++){let a=0,l=0,h=255;for(let i=0;i<256;i++){a+=H[c][i];if(a>N*.005){l=i;break}}a=0;for(let i=255;i>=0;i--){a+=H[c][i];if(a>N*.005){h=i;break}}lo[c]=l;hi[c]=Math.max(l+1,h)}
  // the middle tones, once darks and lights are in place
  const s=[0,0,0];let n=0;const st=4*Math.max(1,Math.floor(d.length/4/1.5e6)),k0=1/(hi[0]-lo[0]),k1=1/(hi[1]-lo[1]),k2=1/(hi[2]-lo[2]);for(let i=0;i<d.length;i+=st){if(d[i+3]<128)continue;const r=clamp01((d[i]-lo[0])*k0),g=clamp01((d[i+1]-lo[1])*k1),b=clamp01((d[i+2]-lo[2])*k2),m=(r+g+b)/3;if(m<.2||m>.8||Math.max(r,g,b)-Math.min(r,g,b)>.45)continue;s[0]+=r;s[1]+=g;s[2]+=b;n++}for(let c=0;c<3;c++)mid[c]=n?s[c]/n:.5;return {lo,hi,mid,n}},
autoTone(){const r=FX.autoReach();if(!r)return;const {lo,hi}=r;applyPixels((a,b,c)=>[(a-lo[0])/(hi[0]-lo[0])*255,(b-lo[1])/(hi[1]-lo[1])*255,(c-lo[2])/(hi[2]-lo[2])*255],'Auto tone')},
// light and dark spread out, the colors keep their relation to each other
autoContrast(){const r=FX.autoReach();if(!r)return;const l=Math.min(...r.lo),h=Math.max(l+1,...r.hi),k=255/(h-l);applyPixels((a,b,c)=>[(a-l)*k,(b-l)*k,(c-l)*k],'Auto contrast')},
// like Auto Tone, and gray becomes really gray
autoColor(){const r=FX.autoReach();if(!r)return;const {lo,hi,mid}=r,m=(mid[0]+mid[1]+mid[2])/3,g=mid.map(v=>r.n?Math.max(.55,Math.min(1.8,Math.log(Math.max(.02,m))/Math.log(Math.max(.02,Math.min(.98,v))))):1),L=[0,1,2].map(c=>Uint8ClampedArray.from({length:256},(_,i)=>Math.pow(clamp01((i-lo[c])/(hi[c]-lo[c])),g[c])*255));applyPixels((a,b,c)=>[L[0][a|0],L[1][b|0],L[2][c|0]],'Auto color')},
// ---- blurs/sharpen ----
gaussianBlur(r=5,label){const t=targetCtx();if(!t)return;blurOver(t,Math.max(0,+r||0));C().pushHistory(label||('Gaussian blur '+r+'px'))},
boxBlur(r=3,label){pixelPass((P,W,H)=>boxP(P,W,H,Math.max(1,Math.round(r))),label||'Box blur')},
sharpen(amt=50,label){FX.unsharp(amt,1.2,0,label||'Sharpen')},
// Unsharp mask: strengthens every edge that is wider than `radius`, ignoring differences below `thr`
unsharp(amt=80,radius=1.5,thr=0,label){pixelPass((P,W,H)=>{const B=P.slice();gaussP(B,W,H,radius);const k=amt/100;for(let i=0;i<P.length;i+=4){const a=P[i+3];if(a<=0)continue;for(let c=0;c<3;c++){const d=P[i+c]-B[i+c]*(B[i+3]>1?a/B[i+3]:1);if(Math.abs(d)>=thr)P[i+c]=Math.max(0,Math.min(a,P[i+c]+d*k))}}},label||'Unsharp mask')},
// High pass: keeps only the fine detail on mid grey (use it with Overlay to sharpen)
highPass(radius=4,label){pixelPass((P,W,H)=>{const B=P.slice();gaussP(B,W,H,radius);for(let i=0;i<P.length;i+=4){const a=P[i+3]/255;if(a<=0)continue;for(let c=0;c<3;c++)P[i+c]=Math.max(0,Math.min(255*a,P[i+c]-B[i+c]*(B[i+3]>1?P[i+3]/B[i+3]:1)+127.5*a))}},label||'High pass')},
// Zoom or spin blur around the middle of the area
radialBlur(amt=20,mode='zoom',label){pixelPass((P,W,H)=>{const S0=P.slice(),cx=(W-1)/2,cy=(H-1)/2,n=Math.max(8,Math.min(48,Math.round(amt*0.9))),k=amt/100*(mode==='spin'?0.5:0.35);for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=x-cx,dy=y-cy;let r=0,g=0,b=0,a=0;for(let s=0;s<n;s++){const t=(s/(n-1)-0.5)*k;let sx,sy;if(mode==='spin'){const co=Math.cos(t),si=Math.sin(t);sx=cx+dx*co-dy*si;sy=cy+dx*si+dy*co}else{sx=cx+dx*(1+t);sy=cy+dy*(1+t)}sx=sx<0?0:sx>W-1?W-1:sx+0.5|0;sy=sy<0?0:sy>H-1?H-1:sy+0.5|0;const q=(sy*W+sx)*4;r+=S0[q];g+=S0[q+1];b+=S0[q+2];a+=S0[q+3]}const i=(y*W+x)*4;P[i]=r/n;P[i+1]=g/n;P[i+2]=b/n;P[i+3]=a/n}},label||(mode==='spin'?'Spin blur':'Zoom blur'))},
// Surface blur: smooths flat areas and keeps edges
surfaceBlur(radius=5,thr=25,label){pixelPass((P,W,H)=>{const r=Math.max(1,Math.min(20,Math.round(radius))),S0=P.slice(),T=Math.max(1,thr)*2.5,st=r>8?2:1;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;if(S0[i+3]<=0)continue;for(let c=0;c<3;c++){const v=S0[i+c];let s=0,w=0;for(let j=-r;j<=r;j+=st){const yy=y+j;if(yy<0||yy>=H)continue;for(let k=-r;k<=r;k+=st){const xx=x+k;if(xx<0||xx>=W)continue;const z=S0[(yy*W+xx)*4+c],q=1-Math.abs(z-v)/T;if(q>0){s+=z*q;w+=q}}}P[i+c]=s/w}}},label||'Surface blur')},
emboss(){convolve([-2,-1,0,-1,1,1,0,1,2],'Emboss',1,128)},
edgeDetect(){convolve([-1,-1,-1,-1,8,-1,-1,-1,-1],'Edge detect',1)},
motionBlur(angle=0,dist=9,label){ // many shifted copies averaged: any length, smooth, and see-through edges stay clean
  const t=targetCtx();if(!t)return;const n=Math.max(2,Math.round(dist)),a=angle*Math.PI/180,ux=Math.cos(a),uy=-Math.sin(a);
  pixelPass((P,W,H)=>{const S0=P.slice(),off=[];for(let s=0;s<n;s++){const q=s-(n-1)/2;off.push([Math.round(ux*q),Math.round(uy*q)])}const N=W*4;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let r=0,g=0,b=0,A=0;for(let s=0;s<n;s++){let sx=x+off[s][0],sy=y+off[s][1];sx=sx<0?0:sx>=W?W-1:sx;sy=sy<0?0:sy>=H?H-1:sy;const q=sy*N+sx*4;r+=S0[q];g+=S0[q+1];b+=S0[q+2];A+=S0[q+3]}const i=y*N+x*4;P[i]=r/n;P[i+1]=g/n;P[i+2]=b/n;P[i+3]=A/n}},label||'Motion blur');
},
noise(amt=20,mono=false,label){
  const a=amt/100*64;applyPixels((r,g,b)=>{const n=()=>(Math.random()-0.5)*2*a;
    if(mono){const v=n();return [r+v,g+v,b+v]}return [r+n(),g+n(),b+n()]},label||'Add noise');
},
despeckle(){const s=3;convolve(new Array(s*s).fill(1),'Despeckle',s*s)},
pixelate(size=12,label){
  const t=targetCtx();if(!t||t.isMask)return;const {canvas,ctx}=t;size=Math.max(2,size|0);
  const w=canvas.width,h=canvas.height;const tw=Math.ceil(w/size),th=Math.ceil(h/size);
  const sm=C().mkCanvas(tw,th);sm.getContext('2d').drawImage(canvas,0,0,tw,th);
  ctx.save();ctx.imageSmoothingEnabled=false;
  // respect selection: draw pixelated full then composite? simpler: direct draw where selected
  if(hasSelFast()){
    const full=C().mkCanvas(w,h);const fx=full.getContext('2d');fx.imageSmoothingEnabled=false;fx.drawImage(sm,0,0,w,h);
    const orig=ctx.getImageData(0,0,w,h);const over=fx.getImageData(0,0,w,h);const sel=selAligned(w,h,t.ox||0,t.oy||0);
    const d=orig.data,o=over.data,sa=sel?sel.data:null;
    for(let p=0;p<d.length;p+=4){const al=sa?sa[p+3]/255:1;d[p]=d[p]+(o[p]-d[p])*al;d[p+1]=d[p+1]+(o[p+1]-d[p+1])*al;d[p+2]=d[p+2]+(o[p+2]-d[p+2])*al}
    ctx.putImageData(orig,0,0);
  }else{ctx.clearRect(0,0,w,h);ctx.drawImage(sm,0,0,w,h)}
  ctx.restore();try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||`Pixelate ${size}px`);C().render();
},
vignette(strength=60,label){
  const t=targetCtx();if(!t||t.isMask)return;const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  const img=ctx.getImageData(0,0,W,H);const d=img.data;const cx=W/2,cy=H/2,max=Math.sqrt(cx*cx+cy*cy);const s=strength/100;
  const sel=hasSelFast()?selAligned(W,H,t.ox||0,t.oy||0):null;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(y*W+x)*4;const dd=Math.sqrt((x-cx)*(x-cx)+(y-cy)*(y-cy))/max;const f=1-dd*dd*s;const al=sel?sel.data[p+3]/255:1;
    d[p]=d[p]* (1-(1-f)*al);d[p+1]=d[p+1]*(1-(1-f)*al);d[p+2]=d[p+2]*(1-(1-f)*al);}
  ctx.putImageData(img,0,0);try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||'Vignette');C().render();
},
chromatic(ab=4,label){
  const t=targetCtx();if(!t||t.isMask)return;const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  const src=ctx.getImageData(0,0,W,H);const sd=src.data;const out=ctx.createImageData(W,H);const od=out.data;ab|=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(y*W+x)*4;
    const xr=Math.min(W-1,Math.max(0,x+ab)),xb=Math.min(W-1,Math.max(0,x-ab));
    od[p]=sd[(y*W+xr)*4];od[p+1]=sd[p+1];od[p+2]=sd[(y*W+xb)*4+2];od[p+3]=sd[p+3];}
  if(hasSelFast()){const sel=selAligned(W,H,t.ox||0,t.oy||0);const sa=sel?sel.data:null;for(let p=0;p<od.length;p+=4){const al=sa?sa[p+3]/255:1;od[p]=sd[p]+(od[p]-sd[p])*al;od[p+1]=sd[p+1]+(od[p+1]-sd[p+1])*al;od[p+2]=sd[p+2]+(od[p+2]-sd[p+2])*al}}
  ctx.putImageData(out,0,0);try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||'Chromatic aberration');C().render();
},
oilLike(r=3,label){
  const {k,sum}=gaussKernel(r);convolve(k,false,sum);
  applyPixels((rr,g,b)=>{const v=(rr+g+b)/3;const q=Math.round(v/32)*32;const f=.35;return [rr+(q-rr)*f,g+(q-g)*f,b+(q-b)*f]},false);
  try{C().rebakePristine()}catch(e){}C().pushHistory(label||'Oil paint');C().render();
},
// edge-seeded automatic background removal (keeps full layer data, only clears alpha)
removeBackground(tol=32,label){
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return}
  const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return}
  const d=img.data;
  const buckets=new Map();
  const pushE=(x,y)=>{const i=(y*W+x)*4;if(d[i+3]<128)return;const k=((d[i]/24)|0)+','+((d[i+1]/24)|0)+','+((d[i+2]/24)|0);buckets.set(k,(buckets.get(k)||0)+1)};
  for(let x=0;x<W;x+=2){pushE(x,0);pushE(x,H-1)}
  for(let y=0;y<H;y+=2){pushE(0,y);pushE(W-1,y)}
  let best=null,bn=0;for(const [k,n] of buckets){if(n>bn){bn=n;best=k}}
  if(!best){C().toast('Nothing to remove');return}
  const [qr,qg,qb]=best.split(',').map(Number);
  const rr=qr*24+12,gg=qg*24+12,bb=qb*24+12;
  tol=Math.max(0,Math.min(220,tol));
  const sel=hasSelFast()?selAligned(W,H,t.ox||0,t.oy||0):null;
  const near=(i)=>{const dr=d[i]-rr,dg=d[i+1]-gg,db=d[i+2]-bb;return (dr*dr+dg*dg+db*db)<=tol*tol*2.25};
  const seen=new Uint8Array(W*H);const st=[];
  for(let x=0;x<W;x++){st.push(x);st.push((H-1)*W+x)}
  for(let y=0;y<H;y++){st.push(y*W);st.push(y*W+W-1)}
  while(st.length){
    const p=st.pop();if(p<0||p>=W*H||seen[p])continue;seen[p]=1;
    const i=p*4;if(d[i+3]<128)continue;
    if(sel&&sel.data[i+3]<128)continue;
    if(!near(i))continue;
    d[i+3]=0;
    const x=p%W,y=(p/W)|0;
    if(x>0)st.push(p-1);if(x<W-1)st.push(p+1);if(y>0)st.push(p-W);if(y<H-1)st.push(p+W);
  }
  ctx.putImageData(img,0,0);
  try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||'Remove background');C().render();
},
// object removal for solid-color backdrops: fills the selected region
// with the median of the surrounding background ring (selection alpha
// respected, so feathered edges blend). Lasso a character — even a
// prominent one — then apply and the backdrop color takes its place.
removeObject(grow=2,label){
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return false}
  if(!hasSelFast()){C().toast('Select the character first (Lasso, Rect or Wand), then apply');return false}
  const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  const sel=selAligned(W,H,t.ox||0,t.oy||0);if(!sel){C().toast('No selection');return false}
  const sa=sel.data;
  let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){if(sa[(y*W+x)*4+3]>10){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0){C().toast('Selection is empty');return false}
  // grown mask (Uint8 alpha): blur + threshold rounds outward by ~grow px
  // to swallow the anti-aliased fringe around the subject
  const gpx=Math.max(0,Math.min(12,grow|0));
  let ma;
  if(gpx>0){
    try{
      const a=C().mkCanvas(W,H),ax=a.getContext('2d',{willReadFrequently:true});
      ax.putImageData(sel,0,0);
      const b=C().mkCanvas(W,H),bx=b.getContext('2d',{willReadFrequently:true});
      bx.filter=`blur(${gpx}px)`;bx.drawImage(a,0,0);bx.filter='none';
      const bd=bx.getImageData(0,0,W,H).data;
      ma=new Uint8Array(W*H);
      for(let p=0;p<W*H;p++)ma[p]=bd[p*4+3]>=100?bd[p*4+3]:0;
    }catch(e){ma=null}
  }
  if(!ma){ma=new Uint8Array(W*H);for(let p=0;p<W*H;p++)ma[p]=sa[p*4+3]}
  // sample ring: band around the bbox holding unselected backdrop pixels
  const R=28,bx0=Math.max(0,x0-R),by0=Math.max(0,y0-R),bx1=Math.min(W-1,x1+R),by1=Math.min(H-1,y1+R);
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return false}
  const d=img.data;
  const band=(bx1-bx0+1)*(by1-by0+1);
  const stride=Math.max(1,Math.floor(Math.sqrt(band/20000)));
  const rs=[],gs=[],bs=[];
  for(let y=by0;y<=by1;y+=stride)for(let x=bx0;x<=bx1;x+=stride){
    if(ma[y*W+x]>=128)continue;
    const i=(y*W+x)*4;if(d[i+3]<128)continue;
    rs.push(d[i]);gs.push(d[i+1]);bs.push(d[i+2]);
  }
  if(rs.length<50){
    // selection covers nearly everything: fall back to all unselected pixels
    rs.length=gs.length=bs.length=0;
    const st2=Math.max(2,Math.floor(Math.sqrt(W*H/20000)));
    for(let y=0;y<H&&rs.length<20000;y+=st2)for(let x=0;x<W;x+=st2){
      if(ma[y*W+x]>=128)continue;
      const i=(y*W+x)*4;if(d[i+3]<128)continue;
      rs.push(d[i]);gs.push(d[i+1]);bs.push(d[i+2]);
    }
    if(rs.length<50){C().toast('Background sample too small — shrink the selection');return false}
  }
  const med=(a)=>{a.sort((p,q)=>p-q);return a[a.length>>1]};
  const mr=med(rs),mg=med(gs),mb=med(bs);
  // fill: blend toward the sampled backdrop color by mask alpha
  const fx0=Math.max(0,x0-gpx-1),fy0=Math.max(0,y0-gpx-1),fx1=Math.min(W-1,x1+gpx+1),fy1=Math.min(H-1,y1+gpx+1);
  for(let y=fy0;y<=fy1;y++)for(let x=fx0;x<=fx1;x++){
    const al=ma[y*W+x];if(!al)continue;
    const i=(y*W+x)*4,a=al/255;
    d[i]=d[i]+(mr-d[i])*a;d[i+1]=d[i+1]+(mg-d[i+1])*a;d[i+2]=d[i+2]+(mb-d[i+2])*a;
  }
  ctx.putImageData(img,0,0);
  try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||'Remove object');C().render();
  return true;
},
// smart (content-aware) removal for non-uniform surroundings: Telea-style
// inpainting that rebuilds the selected region by propagating boundary
// color + texture inward along isophotes. Use where Remove object can't:
// subjects overlapping other subjects, textured or gradient backdrops.
// Async + chunked (big removals take seconds but the UI stays alive);
// history is the CALLER's job (push on true, restore backup on false).
// Smart remove: rebuilds an area from its surroundings, coarse to fine
smartRemove(grow=3,hooks){
  hooks=hooks||{};
  return (async()=>{
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return false}
  if(!hooks.sel&&!hasSelFast()){C().toast('Select the area to rebuild first (Lasso, Rect or Wand), then apply');return false}
  // works in portions of about 30 ms, so the page stays alive; hooks.sel = the area as a picture of its own instead of the selection
  let since=performance.now();const late=()=>performance.now()-since>30,breathe=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=()=>{c.port1.close();since=performance.now();r()};c.port2.postMessage(0)});
  const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  const sel=selAligned(W,H,t.ox||0,t.oy||0,hooks.sel);if(!sel){C().toast('No selection');return false}
  const sa=sel.data;
  let x0=W,y0=H,x1=-1,y1=-1;
  for(let y=0;y<H;y+=4)for(let x=0;x<W;x+=4){if(sa[(y*W+x)*4+3]>10){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1<0){C().toast('Selection is empty');return false}
  const gpx=Math.max(0,Math.min(12,grow|0));
  let ma;
  try{
    if(gpx>0){
      const a=C().mkCanvas(W,H),ax=a.getContext('2d',{willReadFrequently:true});
      ax.putImageData(sel,0,0);
      const b=C().mkCanvas(W,H),bx=b.getContext('2d',{willReadFrequently:true});
      bx.filter=`blur(${gpx}px)`;bx.drawImage(a,0,0);bx.filter='none';
      const bd=bx.getImageData(0,0,W,H).data;
      ma=new Uint8Array(W*H);
      // Binarize at 32 (not 100): the blur ramp's partial-alpha fringe
      // would otherwise count as "known" source material, leaking girl-
      // edge fragments (black outlines, white shirt) into the source pool
      // as speckle. The fringe is repainted instead; solid outside stays.
      for(let p=0;p<W*H;p++)ma[p]=bd[p*4+3]>=32?255:0;
    }else{ma=new Uint8Array(W*H);for(let p=0;p<W*H;p++)ma[p]=sa[p*4+3]}
  }catch(e){return false}
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return false}
  const d=img.data;
  const cancelled=()=>{try{return hooks.isCancelled&&hooks.isCancelled()}catch(e){return false}};
  const prog=(f)=>{try{hooks.onProgress&&hooks.onProgress(Math.max(0,Math.min(1,f)))}catch(e){}};
  // ---- pyramid ----
  // Single-scale exemplar search strands deep-interior pixels: a 9-11px
  // patch there holds no original pixels, so nothing matches and Telea
  // blur survives as flat wedges. At 1/4 scale the same patch spans ~4x
  // the structure, matches succeed, and finer levels only refine texture.
  // Downsampling averages KNOWN pixels only (foreground colors must not
  // bleed into the source pool); the coarse mask is conservative (any
  // masked sub-pixel masks the coarse pixel, so sources stay clean).
  const known0Top=new Uint8Array(W*H);
  for(let p=0;p<W*H;p++)known0Top[p]=ma[p]<128?1:0;
  const levels=[{W,H,d,ma,known0:known0Top}];
  while(levels.length<4){
    const pf=levels[levels.length-1];
    if(pf.W<=256&&pf.H<=256)break;
    const cW=Math.ceil(pf.W/2),cH=Math.ceil(pf.H/2);
    const cMa=new Uint8Array(cW*cH),cKnown=new Uint8Array(cW*cH),cImg=new Uint8ClampedArray(cW*cH*4);
    for(let cy=0;cy<cH;cy++)for(let cx=0;cx<cW;cx++){
      let m=0,kr=0,kg=0,kb=0,kn=0,ka=0,ar=0,ag=0,ab=0,aa=0;
      for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++){
        const fx=Math.min(pf.W-1,cx*2+dx),fy=Math.min(pf.H-1,cy*2+dy);
        const fp2=fy*pf.W+fx,j=fp2*4;
        if(pf.ma[fp2]>=128)m=1;
        if(pf.known0[fp2]){kr+=pf.d[j];kg+=pf.d[j+1];kb+=pf.d[j+2];ka+=pf.d[j+3];kn++}
        ar+=pf.d[j];ag+=pf.d[j+1];ab+=pf.d[j+2];aa+=pf.d[j+3];
      }
      const cp=cy*cW+cx,j2=cp*4;
      cMa[cp]=m?255:0;cKnown[cp]=m?0:1;
      if(kn){cImg[j2]=kr/kn;cImg[j2+1]=kg/kn;cImg[j2+2]=kb/kn;cImg[j2+3]=ka/kn}
      else{cImg[j2]=ar/4;cImg[j2+1]=ag/4;cImg[j2+2]=ab/4;cImg[j2+3]=aa/4}
      // alpha already averaged per-branch above
    }
    levels.push({W:cW,H:cH,d:cImg,ma:cMa,known0:cKnown});
  }
  const P=5,PSZ=2*P+1,NS=PSZ*PSZ;
  // Nearby sources are preferred: a spatial penalty (squared offset over
  // squared image extent, weight WD) breaks ties toward local fills, so
  // clean neighboring background invades smears instead of far-zone color
  // drifting in. Far matches still win when structure clearly favors them.
  // WD=2000: a 300px reach costs ~100, a tie-breaker among similar
  // candidates; zones fill from nearby unless far structure is better.
  const WD=2000;
  // Match-quality gates (non-spatial part only): reject least-bad speckle
  // matches in deep holes (signature-white dots, stray red chunks) and keep
  // the smooth prior instead. Calibrated: flat/good-texture matches score
  // ~30-700, cross-zone/speckle thousands. Far-but-perfect matches still
  // pass (spatial penalty is added AFTER the gate).
  const TQ_A=1500,TQ_S=1200,TQ_B=1500;
  let wdScale=1; // raised for the island cleanup (see stage B2)
  let structOnly=false; // true in B2: match structure only, no mean term
  // center-out sample order: early exits fire sooner, thin lines count
  const ORD=[];
  {const tmp=[];for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++)tmp.push([dx,dy,dx*dx+dy*dy]);
  tmp.sort((a,b)=>a[2]-b[2]);for(const e of tmp)ORD.push(e);}
  let prev=null;
  let flatBg0=false;
  const nLv=levels.length;
  for(let li=nLv-1;li>=0;li--){
    const L=levels[li],LW=L.W,LH=L.H,Ld=L.d,Lma=L.ma,Lknown=L.known0;
    const lvBase=(nLv-1-li)/nLv; // progress range for this level
    let Lunknown=0;for(let p=0;p<LW*LH;p++)if(Lma[p]>=128)Lunknown++;
    if(!Lunknown){prev={offX:new Int32Array(0),offY:new Int32Array(0),hasOff:new Uint8Array(0),W:LW,H:LH};continue}
    const INF=1e9;
    const D=new Float32Array(LW*LH);
    for(let p=0;p<LW*LH;p++)D[p]=Lma[p]>=128?INF:0;
    for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){const p=y*LW+x;if(!D[p])continue;let m=D[p];
      if(x>0)m=Math.min(m,D[p-1]+3);
      if(y>0){m=Math.min(m,D[p-LW]+3);if(x>0)m=Math.min(m,D[p-LW-1]+4);if(x<LW-1)m=Math.min(m,D[p-LW+1]+4)}
      D[p]=m}
    for(let y=LH-1;y>=0;y--)for(let x=LW-1;x>=0;x--){const p=y*LW+x;if(!D[p])continue;let m=D[p];
      if(x<LW-1)m=Math.min(m,D[p+1]+3);
      if(y<LH-1){m=Math.min(m,D[p+LW]+3);if(x<LW-1)m=Math.min(m,D[p+LW+1]+4);if(x>0)m=Math.min(m,D[p+LW-1]+4)}
      D[p]=m}
    if(li===0)L.Dfull=D; // kept for the interior-gated settle in stage C
    // Chromatic distance: chamfer distance to the nearest chromatic KNOWN
    // pixel. Bounds red continuation semantically: chromatic context is
    // skipped far from any known chromatic pixel (deep gray hole), allowed
    // near it (thin occlusion hug, holes straddling two zones). The tint
    // anchor still decides WHO wins there — this only bounds HOW FAR red
    // can march (about 32 doc px). Uniform rule for every zone layout.
    const CD=new Float32Array(LW*LH);
    for(let p=0;p<LW*LH;p++){
      if(!Lknown[p]){CD[p]=1e9;continue}
      const j=p*4;
      const cr=Ld[j],cg=Ld[j+1],cb=Ld[j+2];
      CD[p]=(Math.max(Math.abs(cr-cg),Math.abs(cr-cb),Math.abs(cg-cb))>18)?0:1e9;
    }
    for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){const p=y*LW+x;if(!CD[p])continue;let m=CD[p];
      if(x>0)m=Math.min(m,CD[p-1]+3);
      if(y>0){m=Math.min(m,CD[p-LW]+3);if(x>0)m=Math.min(m,CD[p-LW-1]+4);if(x<LW-1)m=Math.min(m,CD[p-LW+1]+4)}
      CD[p]=m}
    for(let y=LH-1;y>=0;y--)for(let x=LW-1;x>=0;x--){const p=y*LW+x;if(!CD[p])continue;let m=CD[p];
      if(x<LW-1)m=Math.min(m,CD[p+1]+3);
      if(y<LH-1){m=Math.min(m,CD[p+LW]+3);if(x<LW-1)m=Math.min(m,CD[p+LW+1]+4);if(x>0)m=Math.min(m,CD[p+LW-1]+4)}
      CD[p]=m}
    const Tcd=96*LW/levels[0].W;
    const intI=new Uint32Array((LW+1)*(LH+1));
    for(let y=0;y<LH;y++){let row=0;for(let x=0;x<LW;x++){row+=Lknown[y*LW+x];intI[(y+1)*(LW+1)+x+1]=intI[y*(LW+1)+x+1]+row}}
    const rectSum=(rx0,ry0,rx1,ry1)=>intI[(ry1+1)*(LW+1)+rx1+1]-intI[ry0*(LW+1)+rx1+1]-intI[(ry1+1)*(LW+1)+rx0]+intI[ry0*(LW+1)+rx0];
    const patchOK=(x,y)=>{if(x<P||y<P||x>=LW-P||y>=LH-P)return false;return rectSum(x-P,y-P,x+P,y+P)===NS};
    // Hard local windows at full res: far sources are unreachable, so
    // wrong-zone islands cannot be born no matter what the target tint
    // is. Layout already arrived via the pyramid; 96px covers all local
    // texture flow. Coarse/mid keep global reach (they build layout).
    // Prev-level offsets get a wider berth (mid-level choices were
    // cleaned at mid scale). Mid gets a 32px window: layout is already
    // coarse-correct, and anything farther is an island vector.
    const win2=LW>=800?96*96:(LW>=400?32*32:Infinity);
    const winPrev2=LW>=800?256*256:(LW>=400?128*128:Infinity);
    const inWin=(tx,ty,sx,sy,w2)=>{const dx=tx-sx,dy=ty-sy;return dx*dx+dy*dy<=w2};
    const allTgt=[];for(let p=0;p<LW*LH;p++)if(Lma[p]>=128)allTgt.push(p);
    const offX=new Int32Array(LW*LH),offY=new Int32Array(LW*LH),hasOff=new Uint8Array(LW*LH);
    const lumAt=(x,y)=>{const j=(y*LW+x)*4;return 0.299*Ld[j]+0.587*Ld[j+1]+0.114*Ld[j+2]};
    const done2=new Uint8Array(Lknown);
    const conf=new Float32Array(LW*LH);
    for(let cp0=0;cp0<LW*LH;cp0++)conf[cp0]=Lknown[cp0]?1:0;
    if(li===nLv-1){
      // ===== coarsest level only: Telea FMM smooth init =====
      const R=5;
      const offs=[];
      for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const d2=dx*dx+dy*dy;if(d2<=R*R&&d2>0)offs.push([dx,dy,d2])}
      const buckets=new Map();
      for(let p=0;p<LW*LH;p++){const v=D[p];if(v<=0||v>=INF)continue;const b=Math.round(v);let a=buckets.get(b);if(!a){a=[];buckets.set(b,a)}a.push(p)}
      if(!buckets.size){C().toast('Selection covers everything — shrink it');return false}
      const keys=[...buckets.keys()].sort((a,b)=>a-b);
      const done=new Uint8Array(LW*LH);
      for(let p=0;p<LW*LH;p++)done[p]=Lma[p]<128?1:0;
      let processed=0;
      for(const k of keys){
        const arr=buckets.get(k);
        for(let ai=0;ai<arr.length;ai++){
          const p=arr[ai],x=p%LW,y=(p/LW)|0;
          const xm=x>0?x-1:0,xp=x<LW-1?x+1:LW-1,ym=y>0?y-1:0,yp=y<LH-1?y+1:LH-1;
          const gx=(D[y*LW+xp]-D[y*LW+xm])/6,gy=(D[yp*LW+x]-D[ym*LW+x])/6;
          const gl=Math.hypot(gx,gy);
          const Dp=D[p];
          let vr=0,vg=0,vb=0,va=0,vw=0;
          for(let oi=0;oi<offs.length;oi++){
            const ox=x+offs[oi][0],oy=y+offs[oi][1];
            if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
            const q=oy*LW+ox;if(!done[q])continue;
            let al;
            const d2=offs[oi][2];
            if(gl>1e-3){
              al=-((offs[oi][0]*gx+offs[oi][1]*gy)/(Math.sqrt(d2)*gl));
              if(al<=0)continue;
            }else al=1;
            const w=al/((1+d2)*(1+0.5*Math.abs(Dp-D[q])));
            const j=q*4;
            vr+=Ld[j]*w;vg+=Ld[j+1]*w;vb+=Ld[j+2]*w;va+=Ld[j+3]*w;vw+=w;
          }
          const i=p*4;
          if(vw>1e-6){Ld[i]=vr/vw;Ld[i+1]=vg/vw;Ld[i+2]=vb/vw;Ld[i+3]=va/vw}
          else{
            for(let r2=1;r2<=R+3;r2++){
              let found=false;
              for(let dy=-r2;dy<=r2&&!found;dy++)for(let dx=-r2;dx<=r2&&!found;dx++){
                if(Math.max(Math.abs(dx),Math.abs(dy))!==r2)continue;
                const ox=x+dx,oy=y+dy;if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
                const q=oy*LW+ox;if(done[q]){const j=q*4;Ld[i]=Ld[j];Ld[i+1]=Ld[j+1];Ld[i+2]=Ld[j+2];Ld[i+3]=Ld[j+3];found=true}
              }
              if(found)break;
            }
          }
          done[p]=1;
          if(++processed%20000===0||(processed&31)===0&&late()){
            if(cancelled())return false;
            prog(lvBase+0.05*(processed/Lunknown)/nLv);
            await breathe();
          }
        }
      }
    } // end coarsest-only Telea init
    // ---- frozen zone prior for guide-tinted matching ----
    // Snapshot AFTER Telea (coarse) / upsampling (finer): Telea smooth at
    // coarse, structured guess at finer levels. patchSSD compares each
    // candidate SOURCE mean against THIS frozen prior, so zone discipline
    // holds even with zero original pixels in range; structure matching
    // still uses live done pixels.
    const guideF=new Uint8ClampedArray(Ld);
    // ---- dominant surrounding tint (achromatic mode of the collar) ----
    // Computed up front so Stage A / sweeps can gate against it too (not
    // just B2): when a strong flat-achromatic bg surrounds the hole, red
    // context is invasion, not continuation. Needs >=25% plurality, else
    // none (textured/chromatic holes keep legacy guide-gated behavior).
    let domR=-1,domG=0,domB=0;
    let flatBgLv=false;
    {
      const bins=new Map();let tot=0;
      for(let y=0;y<LH;y+=2)for(let x=0;x<LW;x+=2){
        const p=y*LW+x;
        if(!Lknown[p]||D[p]>72)continue;tot++;if(Ld[p*4+3]<128)continue;
        const j=p*4;
        const key=((Ld[j]>>4)<<8)|((Ld[j+1]>>4)<<4)|(Ld[j+2]>>4);
        let e=bins.get(key);
        if(!e){e={n:0,r:0,g:0,b:0,ss:0,qq:0};bins.set(key,e)}
        e.n++;e.r+=Ld[j];e.g+=Ld[j+1];e.b+=Ld[j+2];
        const ls=Ld[j]+Ld[j+1]+Ld[j+2];e.ss+=ls;e.qq+=ls*ls;
      }
      let best=null;
      bins.forEach(e=>{if(!best||e.n>best.n)best=e});
      let bestA=null,ringTot=0;
      bins.forEach(e=>{
        ringTot+=e.n;
        const mr=e.r/e.n,mg=e.g/e.n,mb=e.b/e.n;
        if(Math.max(Math.abs(mr-mg),Math.abs(mr-mb),Math.abs(mg-mb))>18)return;
        if(!bestA||e.n>bestA.n)bestA=e;
      });
      if(bestA&&bestA.n>=tot*0.25){
        domR=bestA.r/bestA.n;domG=bestA.g/bestA.n;domB=bestA.b/bestA.n;
        best=null;
        // flat-bg test: within-bin luminance variance of the dominant bin.
        // Flat gray lands ~9; gradients ~20; fur/hatch hundreds. Gates the
        // aggressive block-melting smooth in stage C (textured fills keep
        // the light settle so fur stays fur).
        const mS=bestA.ss/bestA.n;
        flatBgLv=(bestA.qq/bestA.n-mS*mS)/9<60;
      }
      if(best&&best.n>=10&&domR<0){
        domR=best.r/best.n;domG=best.g/best.n;domB=best.b/best.n;
      }
    }
    if(li===0)flatBg0=flatBgLv;
    // ---- fill-front exemplar (every level) ----
    // Priority-ordered Criminisi advance using done context (original +
    // already filled, seeded by the upsampled coarser result). Matching is
    // guide-tinted (see guideF): the tint term compares the SOURCE mean
    // against the FROZEN zone prior, not the evolving target, so a red
    // front cannot flood a gray zone even with zero original pixels in
    // range. Structure still matches on real done pixels.
    {
      let processed=0;
      const patchSSD=(tx,ty,sx,sy,best)=>{
        // Tint anchor: the TARGET mean comes from the frozen zone prior
        // (complete everywhere), NOT from evolving pixels — a red front
        // over a gray-prior zone scores red sources terribly, so floods
        // die no matter how self-consistent the live canvas looks.
        let gT=0,gn=0;
        for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
          const qx=tx+dx,qy=ty+dy;
          if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
          const a=(qy*LW+qx)*4;
          gT+=guideF[a]+guideF[a+1]+guideF[a+2];gn++;
        }
        if(!gn)return Infinity;
        const mT=gT/gn/3;
        // Occlusion gate: ignore done-context samples that contradict the
        // local prior (red arm pixels inside a gray-prior patch), plus any
        // chromatic sample far from known chromatic pixels (bounds how far
        // red can march — thin hug and straddling holes still work nearby).
        const gTlum=mT;
        const cdT=CD[ty*LW+tx];
        // Done samples must be SPREAD (≥2 quadrants with ≥2 each), not
        // just numerous: clustered pixels give a wild mean that sprays
        // black/white speckle along high-contrast boundaries.
        let sS=0,sAA=0,gAA=0,n=0,q0=0,q1=0,q2=0,q3=0;
        for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
          const qx=tx+dx,qy=ty+dy;
          if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
          if(!done2[qy*LW+qx])continue;
          const tA=(qy*LW+qx)*4;
          const sL=(Ld[tA]+Ld[tA+1]+Ld[tA+2])/3;
          if(Math.abs(sL-gTlum)>60)continue;{const gAp2=guideF[(qy*LW+qx)*4+3];const sAp2=Ld[((sy+dy)*LW+sx+dx)*4+3];if(Math.abs(sAp2-gAp2)>90)continue;gAA+=gAp2;sAA+=sAp2;}
          if(cdT>Tcd&&Math.max(Math.abs(Ld[tA]-Ld[tA+1]),Math.abs(Ld[tA]-Ld[tA+2]),Math.abs(Ld[tA+1]-Ld[tA+2]))>18)continue;
          const b=((sy+dy)*LW+sx+dx)*4;
          sS+=Ld[b]+Ld[b+1]+Ld[b+2];n++;
          const qq=(dx<0?0:1)+(dy<0?0:2);
          if(qq===0)q0++;else if(qq===1)q1++;else if(qq===2)q2++;else q3++;
        }
        const spread=(q0>=2?1:0)+(q1>=2?1:0)+(q2>=2?1:0)+(q3>=2?1:0);
        if(n<10||spread<2)return Infinity;
        // The front marches inward from done context (original + already
        // filled this level, seeded by the upsampled coarser result), so
        // deep targets are constrained by the advancing front rather than
        // starved: demand enough done context, nothing more.
        if(n<10)return Infinity;
        // Strong guide-tint weight (1.0): cross-zone flooding dies even
        // where structure happens to agree; same-zone candidates differ
        // from the prior only by local shading noise.
        const mS=sS/n/3,dm=mT-mS;const dA=gAA/n-sAA/n;
        const ddx=tx-sx,ddy=ty-sy,mD2=(ddx*ddx+ddy*ddy)/(LW*LW+LH*LH);
        // Sound early-exit bound (final >= s_partial/36 + WD*mD2); when the
        // spatial term alone exceeds best there is no bound — compute fully.
        const cap=(best-WD*mD2)*36,noBound=!(cap>0);
        let s=0,vS=0;
        for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
          const qx=tx+dx,qy=ty+dy;
          if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
          if(!done2[qy*LW+qx])continue;
          const tA2=(qy*LW+qx)*4;
          const sL2=(Ld[tA2]+Ld[tA2+1]+Ld[tA2+2])/3;
          if(Math.abs(sL2-gTlum)>60)continue;{const gAp3=guideF[(qy*LW+qx)*4+3];if(Math.abs(Ld[((sy+dy)*LW+sx+dx)*4+3]-gAp3)>90)continue;}
          if(cdT>Tcd&&Math.max(Math.abs(Ld[tA2]-Ld[tA2+1]),Math.abs(Ld[tA2]-Ld[tA2+2]),Math.abs(Ld[tA2+1]-Ld[tA2+2]))>18)continue;
          const a=(qy*LW+qx)*4,b=((sy+dy)*LW+sx+dx)*4;
          const dr=(Ld[a]-mT)-(Ld[b]-mS),dg=(Ld[a+1]-mT)-(Ld[b+1]-mS),db=(Ld[a+2]-mT)-(Ld[b+2]-mS);
          s+=dr*dr+dg*dg+db*db;
          const er=Ld[b]-mS,eg=Ld[b+1]-mS,eb=Ld[b+2]-mS;
          vS+=er*er+eg*eg+eb*eb;
          if(!noBound&&s>=cap)return s;
        }
        const qA=s/n+dm*dm+dA*dA+0.15*vS/n;
        if(qA>TQ_A)return Infinity;
        return qA+WD*mD2;
      };
      const pairMeans=(tx,ty,sx,sy)=>{
        // MEDIAN shift, capped: a mean over few high-contrast done pixels
        // swings wildly and sprays speckle; medians stay with the majority
        // tint and the cap bounds zone jumps (guide-tint already penalizes
        // those in matching).
        const gAx=(ty*LW+tx)*4;
        const gLum=(guideF[gAx]+guideF[gAx+1]+guideF[gAx+2])/3;
        const cdP=CD[ty*LW+tx];
        const ta=[],tb=[],tc=[],sa=[],sb=[],sc=[];
        for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
          const qx=tx+dx,qy=ty+dy;
          if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
          if(!done2[qy*LW+qx])continue;
          const tA3=(qy*LW+qx)*4;
          const sL3=(Ld[tA3]+Ld[tA3+1]+Ld[tA3+2])/3;
          if(Math.abs(sL3-gLum)>60)continue;{const gAp4=guideF[(qy*LW+qx)*4+3];if(Math.abs(Ld[((sy+dy)*LW+sx+dx)*4+3]-gAp4)>90)continue;}
          if(cdP>Tcd&&Math.max(Math.abs(Ld[tA3]-Ld[tA3+1]),Math.abs(Ld[tA3]-Ld[tA3+2]),Math.abs(Ld[tA3+1]-Ld[tA3+2]))>18)continue;
          const a=(qy*LW+qx)*4,b=((sy+dy)*LW+sx+dx)*4;
          ta.push(Ld[a]);tb.push(Ld[a+1]);tc.push(Ld[a+2]);
          sa.push(Ld[b]);sb.push(Ld[b+1]);sc.push(Ld[b+2]);
        }
        if(ta.length<10)return null;
        const med=v=>{v.sort((x,y)=>x-y);const m=v.length>>1;return v.length%2?v[m]:(v[m-1]+v[m])/2};
        const capC=v=>Math.max(-60,Math.min(60,v));
        return [capC(med(ta)-med(sa)),capC(med(tb)-med(sb)),capC(med(tc)-med(sc))];
      };
      const layers=new Map();
      for(let p=0;p<LW*LH;p++){if(!Lknown[p]&&D[p]<INF){const b=Math.round(D[p]);let a=layers.get(b);if(!a){a=[];layers.set(b,a)}a.push(p)}}
      if(layers.size){
        const lkeys=[...layers.keys()].sort((a,b)=>a-b);
        // done2/conf hoisted to level scope (see above); Stage A marks in.
        let filled=0;
        for(const lk of lkeys){
          const arr=layers.get(lk);
          const scored=new Array(arr.length);
          for(let i=0;i<arr.length;i++){
            const p=arr[i],x=p%LW,y=(p/LW)|0;
            let cs=0,cn=0;
            for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){
              const ox=x+dx,oy=y+dy;
              if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
              const q=oy*LW+ox;
              if(done2[q]){cs+=conf[q];cn++}
            }
            const patchConf=cn?cs/NS:0;
            const xma=x>0?x-1:0,xpa=x<LW-1?x+1:LW-1,yma=y>0?y-1:0,ypa=y<LH-1?y+1:LH-1;
            let nx=(Lma[y*LW+xpa]-Lma[y*LW+xma])/255,ny=(Lma[ypa*LW+x]-Lma[yma*LW+x])/255;
            const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
            const ix=(lumAt(xpa,y)-lumAt(xma,y))/2,iy=(lumAt(x,ypa)-lumAt(x,yma))/2;
            const dterm=Math.abs(ix*ny-iy*nx)/255;
            scored[i]=[patchConf*(dterm+0.05),p];
          }
          scored.sort((a,b)=>b[0]-a[0]);
          for(let si=0;si<scored.length;si++){
            const p=scored[si][1],x=p%LW,y=(p/LW)|0;
            if(done2[p])continue;
            let bx=-1,by=-1,bd=Infinity;
            const nbs=[[x-1,y],[x+1,y],[x,y-1],[x,y+1]];
            for(let ni=0;ni<4;ni++){
              const nx2=nbs[ni][0],ny2=nbs[ni][1];
              if(nx2<0||ny2<0||nx2>=LW||ny2>=LH)continue;
              const np=ny2*LW+nx2;
              if(Lknown[np]||!done2[np])continue;
              const cx=offX[np]+(x-nx2),cy=offY[np]+(y-ny2);
              if(!patchOK(cx,cy)||!inWin(x,y,cx,cy,win2))continue;
              const s=patchSSD(x,y,cx,cy,bd);
              if(s<bd){bd=s;bx=cx;by=cy}
            }
            // Local seeds where windowed (fill-front proposes from the
            // neighborhood; the front itself carries global layout).
            const saR=LW>=800?64:(LW>=400?24:0);
            let rad=Math.max(LW,LH);
            if(bx<0){
              for(let tt=0;tt<(saR>0?16:24);tt++){
                let cx,cy;
                if(saR>0){
                  cx=Math.round(x+(Math.random()*2-1)*saR);cy=Math.round(y+(Math.random()*2-1)*saR);
                  if(cx<0||cy<0||cx>=LW||cy>=LH)continue;
                }else{cx=(Math.random()*LW)|0;cy=(Math.random()*LH)|0}
                if(!patchOK(cx,cy)||!inWin(x,y,cx,cy,win2))continue;
                const s=patchSSD(x,y,cx,cy,bd);
                if(s<bd){bd=s;bx=cx;by=cy}
              }
            }
            while(rad>=1&&bx>=0){
              const cx=Math.round(bx+(Math.random()*2-1)*rad),cy=Math.round(by+(Math.random()*2-1)*rad);
              if(patchOK(cx,cy)&&inWin(x,y,cx,cy,win2)){
                const s=patchSSD(x,y,cx,cy,bd);
                if(s<bd){bd=s;bx=cx;by=cy}
              }
              rad>>=1;
            }
            if(bx<0)continue;
            offX[p]=bx;offY[p]=by;hasOff[p]=1;
            const pm=pairMeans(x,y,bx,by);
            const shR=pm?pm[0]:0,shG=pm?pm[1]:0,shB=pm?pm[2]:0;
            let cs=0,cn=0;
            for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){
              const ox=x+dx,oy=y+dy;
              if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
              const q=oy*LW+ox;
              if(done2[q]){cs+=conf[q];cn++}
            }
            const meanC=cn?cs/NS:0;
            for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){
              const ox=x+dx,oy=y+dy;
              if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
              const q=oy*LW+ox;
              if(done2[q])continue;
              const a=q*4,b=((by+dy)*LW+bx+dx)*4;
              Ld[a]=Ld[b]+shR;Ld[a+1]=Ld[b+1]+shG;Ld[a+2]=Ld[b+2]+shB;Ld[a+3]=Ld[b+3];
              done2[q]=1;conf[q]=meanC;filled++;
            }
            if(++processed%10000===0||(processed&7)===0&&late()){
              if(cancelled())return false;
              prog(lvBase+(0.05+0.15*filled/Lunknown)/nLv);
              await breathe();
            }
          }
        }
      }
    }
    // ---- coherence sweeps need no guide: copies are absolute ----
    // ---- offset init from the coarser level (offsets scale with res) ----
    if(prev&&prev.W){
      const sX=LW/prev.W,sY=LH/prev.H;
      for(let i=0;i<allTgt.length;i++){
        const p=allTgt[i];if(hasOff[p])continue;
        const x=p%LW,y=(p/LW)|0;
        const cx=Math.min(prev.W-1,Math.floor(x/sX)),cy=Math.min(prev.H-1,Math.floor(y/sY));
        const cp=cy*prev.W+cx;
        if(!prev.hasOff[cp])continue;
        const bx=Math.round(prev.offX[cp]*sX),by=Math.round(prev.offY[cp]*sY);
        if(patchOK(bx,by)&&inWin(x,y,bx,by,winPrev2)){offX[p]=bx;offY[p]=by;hasOff[p]=1}
      }
    }
    // ---- coherence sweeps: full-patch, stride-1, center-out ----
    // Matches against the CURRENT canvas (coarse guess gives deep pixels
    // real structure to match with); sources stay strictly original.
    // Copies are ABSOLUTE (no guide re-tinting): with the spatial penalty
    // keeping matches local, clean neighboring zones invade smears instead
    // of the guide's polluted tint being preserved forever.
    const ssdFull=(tx,ty,sx,sy,best)=>{
      const ddx=tx-sx,ddy=ty-sy,mD2=(ddx*ddx+ddy*ddy)/(LW*LW+LH*LH);
      const spa=WD*wdScale*mD2;
      // Occlusion gate (same idea as Stage A): skip target samples that
      // contradict the frozen guide, plus chromatic samples far from any
      // known chromatic pixel.
      const gFx=(ty*LW+tx)*4;
      const gFlum=(guideF[gFx]+guideF[gFx+1]+guideF[gFx+2])/3;
      const cdS=CD[ty*LW+tx];
      const chromFar=(a)=>{
        if(cdS<=Tcd)return false;
        return Math.max(Math.abs(Ld[a]-Ld[a+1]),Math.abs(Ld[a]-Ld[a+2]),Math.abs(Ld[a+1]-Ld[a+2]))>18;
      };
      let sR=0,sG=0,sB=0,tR=0,tG=0,tB=0,sAA2=0,gAA2=0,cnt=0;
      for(let k=0;k<ORD.length;k++){
        const ax=tx+ORD[k][0],ay=ty+ORD[k][1];
        if(ax<0||ay<0||ax>=LW||ay>=LH)continue;
        const a=(ay*LW+ax)*4,b=((sy+ORD[k][1])*LW+sx+ORD[k][0])*4;
        if(Math.abs((Ld[a]+Ld[a+1]+Ld[a+2])/3-gFlum)>60)continue;{const gAq=guideF[a+3];if(Math.abs(Ld[b+3]-gAq)>90)continue;gAA2+=gAq;sAA2+=Ld[b+3];}
        if(chromFar(a))continue;
        tR+=Ld[a];tG+=Ld[a+1];tB+=Ld[a+2];sR+=Ld[b];sG+=Ld[b+1];sB+=Ld[b+2];cnt++;
      }
      if(!cnt)return Infinity;
      const mTR=tR/cnt,mTG=tG/cnt,mTB=tB/cnt,mSR=sR/cnt,mSG=sG/cnt,mSB=sB/cnt;
      const dm=((mTR-mSR)+(mTG-mSG)+(mTB-mSB))/3;const dA2=gAA2/cnt-sAA2/cnt;
      const cap=(best-spa)*cnt,noBound=!(cap>0);
      let s=0,vS=0;
      for(let k=0;k<ORD.length;k++){
        const dx=ORD[k][0],dy=ORD[k][1];
        const ax=tx+dx,ay=ty+dy;
        if(ax<0||ay<0||ax>=LW||ay>=LH)continue;
        const a=(ay*LW+ax)*4,b=((sy+dy)*LW+sx+dx)*4;
        if(Math.abs((Ld[a]+Ld[a+1]+Ld[a+2])/3-gFlum)>60)continue;{const gAq=guideF[a+3];if(Math.abs(Ld[b+3]-gAq)>90)continue;gAA2+=gAq;sAA2+=Ld[b+3];}
        if(chromFar(a))continue;
        const dr=(Ld[a]-mTR)-(Ld[b]-mSR),dg=(Ld[a+1]-mTG)-(Ld[b+1]-mSG),db=(Ld[a+2]-mTB)-(Ld[b+2]-mSB);
        s+=dr*dr+dg*dg+db*db;
        const er=Ld[b]-mSR,eg=Ld[b+1]-mSG,eb=Ld[b+2]-mSB;
        vS+=er*er+eg*eg+eb*eb;
        if(!noBound&&s>=cap)return s;
      }
      const qS=s/cnt+0.25*dm*dm+0.25*dA2*dA2+0.15*vS/cnt;
      if(qS>TQ_S)return Infinity;
      return qS+spa;
    };
    for(let i=0;i<allTgt.length;i++){
      const p=allTgt[i];if(hasOff[p])continue;
      const x=p%LW,y=(p/LW)|0;
      let bx=-1,by=-1,bd=Infinity;
      // Local-only seeding wherever windowed (global seeds plant far
      // offsets that the gated walk/propagation then cannot drain — the
      // copy step would plant them verbatim). Coarse keeps global seeds.
      const seedR=LW>=800?64:(LW>=400?24:0);
      const nSeed=(LW>=800||LW>=400)?16:8;
      for(let tt=0;tt<nSeed;tt++){
        let cx,cy;
        if(seedR>0){
          cx=Math.round(x+(Math.random()*2-1)*seedR);cy=Math.round(y+(Math.random()*2-1)*seedR);
          if(cx<0||cy<0||cx>=LW||cy>=LH)continue;
        }else{cx=(Math.random()*LW)|0;cy=(Math.random()*LH)|0}
        if(!patchOK(cx,cy)||!inWin(x,y,cx,cy,win2))continue;
        const s=ssdFull(x,y,cx,cy,bd);
        if(s<bd){bd=s;bx=cx;by=cy}
      }
      if(bx>=0){offX[p]=bx;offY[p]=by;hasOff[p]=1}
      if((i&7)===0&&late()){if(cancelled())return false;await breathe()}
    }
    const SWEEPS=li===0?2:(li===nLv-1?6:3);
    // No global random jump at full res (first entry): layout arrives via
    // the pyramid; the global jump only injects far islands this late.
    const sweepRad=LW>=800?[32,8]:[Math.max(LW,LH)>>2,32,8];
    let processed=0;
    for(let sw=0;sw<SWEEPS;sw++){
      const fwd=sw%2===0;
      for(let ii=0;ii<allTgt.length;ii++){
        const i=fwd?ii:allTgt.length-1-ii;
        const p=allTgt[i],x=p%LW,y=(p/LW)|0;
        if(!hasOff[p])continue;
        let bx=offX[p],by=offY[p];
        let bd=inWin(x,y,bx,by,win2)?ssdFull(x,y,bx,by,Infinity):Infinity;
        const nbs=fwd?[[x-1,y,1,0],[x,y-1,0,1]]:[[x+1,y,-1,0],[x,y+1,0,-1]];
        for(let ni=0;ni<2;ni++){
          const nx=nbs[ni][0],ny=nbs[ni][1];
          if(nx<0||ny<0||nx>=LW||ny>=LH)continue;
          const np=ny*LW+nx;
          if(!hasOff[np])continue;
          const cx=offX[np]+nbs[ni][2],cy=offY[np]+nbs[ni][3];
          if(!patchOK(cx,cy)||!inWin(x,y,cx,cy,win2))continue;
          const s=ssdFull(x,y,cx,cy,bd);
          if(s<bd){bd=s;bx=cx;by=cy}
        }
        let rad=sweepRad[sw]||8;
        while(rad>=1){
          const cx=Math.round(bx+(Math.random()*2-1)*rad),cy=Math.round(by+(Math.random()*2-1)*rad);
          if(patchOK(cx,cy)&&inWin(x,y,cx,cy,win2)){
            const s=ssdFull(x,y,cx,cy,bd);
            if(s<bd){bd=s;bx=cx;by=cy}
          }
          rad>>=1;
        }
        if(!(bd<Infinity)){hasOff[p]=0}
        else{
        offX[p]=bx;offY[p]=by;
        // Absolute copy: the spatial penalty keeps matches local, so the
        // true neighboring zone invades (no guide re-tint preserving smears).
        const j=(by*LW+bx)*4,k=p*4;
        Ld[k]=Ld[j];Ld[k+1]=Ld[j+1];Ld[k+2]=Ld[j+2];Ld[k+3]=Ld[j+3];
        }
        if(++processed%30000===0||(processed&7)===0&&late()){
          if(cancelled())return false;
          prog(lvBase+(0.2+0.7*(sw+ii/allTgt.length)/SWEEPS)/nLv);
          await breathe();
        }
      }
    }
    prev={offX,offY,hasOff,W:LW,H:LH};
    // ---- push the repaired level up: bilinear into the finer hole ----
    if(li>0){
      const F=levels[li-1],FW=F.W,FH=F.H,Fd=F.d,Fma=F.ma;
      for(let fy=0;fy<FH;fy++){
        const gy=(fy+0.5)*LH/FH-0.5;
        const y0m=Math.max(0,Math.min(LH-1,Math.floor(gy))),y1m=Math.min(LH-1,y0m+1);
        const ty=Math.min(1,Math.max(0,gy-y0m));
        for(let fx=0;fx<FW;fx++){
          if(Fma[fy*FW+fx]<128)continue;
          const gx=(fx+0.5)*LW/FW-0.5;
          const x0m=Math.max(0,Math.min(LW-1,Math.floor(gx))),x1m=Math.min(LW-1,x0m+1);
          const tx=Math.min(1,Math.max(0,gx-x0m));
          const a=(y0m*LW+x0m)*4,b=(y0m*LW+x1m)*4,c=(y1m*LW+x0m)*4,e=(y1m*LW+x1m)*4;
          const k=(fy*FW+fx)*4;
          for(let ch=0;ch<4;ch++){
            const top=Ld[a+ch]+(Ld[b+ch]-Ld[a+ch])*tx;
            const bot=Ld[c+ch]+(Ld[e+ch]-Ld[c+ch])*tx;
            Fd[k+ch]=top+(bot-top)*ty;
          }
        }
        if(late())await breathe();
      }
    }
{
      // ---- stage B2: island refill (every level) ----
      // Tint islands (often TEXTURED: copied spikes/shading) self-match, so
      // re-matching can never evict them — the island is its own best
      // match. Instead: flag by blur-vs-known contradiction, reset the
      // CORE to the local known tint (breaks the self-match), and refill
      // it fill-front from the rim exactly like Stage A. Rim-anchored
      // front copies are rim-consistent by construction, so false
      // positives heal back to their surroundings instead of reddening.
      try{
        // Flag context: coarse/mid use a wide box so deep islands still
        // see the known strips (the refill is rim-anchored, so wide flags
        // are safe — false positives heal back to their surroundings).
        // Full-res stays precise (mid already fixed the deep zones).
        const Rk=LW>=800?24:128;
        const iW2=LW+1,N2=(LW+1)*(LH+1);
        const kR=new Float32Array(N2),kG=new Float32Array(N2),kB=new Float32Array(N2),kN=new Uint32Array(N2);
        for(let y=0;y<LH;y++){
          let rr=0,gg=0,bb=0,kk=0;
          for(let x=0;x<LW;x++){
            const p=y*LW+x;
            if(Lknown[p]&&Ld[p*4+3]>=128){const j=p*4;rr+=Ld[j];gg+=Ld[j+1];bb+=Ld[j+2];kk++}
            const o=(y+1)*iW2+x+1;
            kR[o]=kR[o-iW2]+rr;kG[o]=kG[o-iW2]+gg;kB[o]=kB[o-iW2]+bb;kN[o]=kN[o-iW2]+kk;
          }
        }
          const kSum=(arr,x0,y0,x1,y1)=>arr[(y1+1)*iW2+x1+1]-arr[y0*iW2+x1+1]-arr[(y1+1)*iW2+x0]+arr[y0*iW2+x0];
          // Dominant surrounding tint = vector-median of KNOWN pixels within
          // ~24px of the hole (D is the chamfer distance, ~3/px). The local
          // box-mean test below goes blind when surroundings are mixed (a red
          // arm + gray bg average to a mid-tone nothing contradicts), letting
          // red/dark islands survive in gray holes. The dominant tint needs
          // no local known pixels, so deep-island cores flag too. False
          // positives are safe: the refill is rim-anchored and heals them
          // back to their surroundings (e.g. legit fur inside a gray-
          // dominant hole rebuilds from its red rim).
          // (dominant tint is computed up front at level scope; the flag
          // tests below use it directly)
          const isle=new Uint8Array(LW*LH);
        for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){
          const p=y*LW+x;
          if(Lma[p]<128)continue;
          const xa=Math.max(0,x-Rk),xb=Math.min(LW-1,x+Rk),ya=Math.max(0,y-Rk),yb=Math.min(LH-1,y+Rk);
          const kn=kSum(kN,xa,ya,xb,yb);
          // NOTE: the local test needs nearby known pixels, but the
          // dominant test must ALSO run when kn<40 — deep-island cores have
          // no known pixels anywhere near them (that is exactly why they
          // survive). Blur is computed unconditionally for both tests.
          let br=0,bg=0,bb2=0;
          for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
            const ox=x+dx<0?0:x+dx>=LW?LW-1:x+dx,oy=y+dy<0?0:y+dy>=LH?LH-1:y+dy;
            const j=(oy*LW+ox)*4;
            br+=Ld[j];bg+=Ld[j+1];bb2+=Ld[j+2];
          }
          br/=81;bg/=81;bb2/=81;
          if(kn>=40){
            const kmR=kSum(kR,xa,ya,xb,yb)/kn,kmG=kSum(kG,xa,ya,xb,yb)/kn,kmB=kSum(kB,xa,ya,xb,yb)/kn;
            const dr=Math.abs(br-kmR),dg=Math.abs(bg-kmG),db=Math.abs(bb2-kmB);
            if(Math.max(dr,dg,db)>60&&(dr+dg+db)/3>25)isle[p]=1;
          }
          if(domR>=0){
            const gdr=Math.abs(br-domR),gdg=Math.abs(bg-domG),gdb=Math.abs(bb2-domB);
            if(Math.max(gdr,gdg,gdb)>50&&(gdr+gdg+gdb)/3>25)isle[p]=1;
            // Chroma contradiction: pinkish smears ((200,170,165)-style)
            // pass the luminance test (diff ~30) but carry saturation the
            // flat bg never has. Blurred chroma vs dominant chroma catches
            // them; the lD guard keeps neutral-gray shading safe.
            const cB=Math.max(Math.abs(br-bg),Math.abs(br-bb2),Math.abs(bg-bb2));
            const cD=Math.max(Math.abs(domR-domG),Math.abs(domR-domB),Math.abs(domG-domB));
            const lD=(gdr+gdg+gdb)/3;
            if(Math.abs(cB-cD)>15&&lD>12)isle[p]=1;
          }
        }
        // Dilate 2px into the mask so ragged fringe joins the flagged set
        // and gets rebuilt instead of rimming the repair. Masked-only, so
        // real edges (arm, lines) outside are never touched.
        {
          const add=[];
          for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){
            const p=y*LW+x;
            if(Lma[p]<128||isle[p])continue;
            let hit=false;
            for(let dy=-2;dy<=2&&!hit;dy++)for(let dx=-2;dx<=2&&!hit;dx++){
              if(Math.abs(dx)+Math.abs(dy)>2)continue;
              const ox=x+dx,oy=y+dy;
              if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
              if(isle[oy*LW+ox])hit=true;
            }
            if(hit)add.push(p);
          }
          for(const p of add)isle[p]=1;
        }
        let flagged=[];
        for(let p=0;p<LW*LH;p++)if(isle[p])flagged.push(p);
        if(flagged.length){
          // Reset the WHOLE island and refill it from outside: even the
          // rim is island-tinted, so no flagged pixel may steer the match
          // (rim-anchored fronts just rebuild the island). The reset is a
          // rim-consistent diffusion (chamfer-ordered, painted from
          // already-set nearer neighbors) — no global mix is involved,
          // so false positives reset back toward their own surroundings.
          {
            const dd=new Int32Array(LW*LH);
            for(let p=0;p<LW*LH;p++)dd[p]=isle[p]?1e9:0;
            for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){const p=y*LW+x;if(!dd[p])continue;let m=dd[p];
              if(x>0)m=Math.min(m,dd[p-1]+1);
              if(y>0)m=Math.min(m,dd[p-LW]+1);
              dd[p]=m}
            for(let y=LH-1;y>=0;y--)for(let x=LW-1;x>=0;x--){const p=y*LW+x;if(!dd[p])continue;let m=dd[p];
              if(x<LW-1)m=Math.min(m,dd[p+1]+1);
              if(y<LH-1)m=Math.min(m,dd[p+LW]+1);
              dd[p]=m}
            const order=[...flagged].sort((a,b)=>dd[a]-dd[b]);
            for(const p of order){
              const x=p%LW,y=(p/LW)|0;
              let sr=0,sg=0,sb=0,saX=0,sn=0;
              const n4x=[x-1,x+1,x,x],n4y=[y,y,y-1,y+1];
              for(let ni=0;ni<4;ni++){
                const nx=n4x[ni],ny=n4y[ni];
                if(nx<0||ny<0||nx>=LW||ny>=LH)continue;
                const q=ny*LW+nx;
                if(isle[q]&&dd[q]>=dd[p])continue;
                const j=q*4;sr+=Ld[j];sg+=Ld[j+1];sb+=Ld[j+2];saX+=Ld[j+3];sn++;
              }
              // Bias toward the flag reference so long chains converge to
              // the desired tint instead of dragging fringe color deep
              // inside (dominant gray when one exists, else local known).
              if(sn>0){
                let rr=sr,gg=sg,bb=sb,nn=sn;
                if(domR>=0){rr+=2*domR;gg+=2*domG;bb+=2*domB;nn+=2}
                else{
                  const xa=Math.max(0,x-Rk),xb=Math.min(LW-1,x+Rk),ya=Math.max(0,y-Rk),yb=Math.min(LH-1,y+Rk);
                  const kn=kSum(kN,xa,ya,xb,yb);
                  if(kn>0){rr+=2*kSum(kR,xa,ya,xb,yb)/kn;gg+=2*kSum(kG,xa,ya,xb,yb)/kn;bb+=2*kSum(kB,xa,ya,xb,yb)/kn;nn+=2}
                }
                const k=p*4;Ld[k]=rr/nn;Ld[k+1]=gg/nn;Ld[k+2]=bb/nn;Ld[k+3]=saX/sn;
              }
            }
          }
          {
            // fill-front refill, Stage-A style, over the flagged set.
            // done3 = original-known + repair OUTSIDE the island, so the
            // front marches inward from correct surroundings. No
            // original-known gate (deep islands have none nearby) — the
            // outside context plus mean-shifted copies keep it honest.
            const done3=new Uint8Array(LW*LH);
            for(let p=0;p<LW*LH;p++)done3[p]=(Lknown[p]||(Lma[p]>=128&&!isle[p]))?1:0;
            const conf3=new Float32Array(LW*LH);
            for(let p=0;p<LW*LH;p++)conf3[p]=Lknown[p]?1:(done3[p]?0.9:0);
            const rSSD=(tx,ty,sx,sy,best)=>{
              // Occlusion gate: chromatic context far from known chromatic
              // pixels cannot steer the refill (same bound as Stage A).
              const cdT2=CD[ty*LW+tx];
              const chromFar2=(a)=>{
                if(cdT2<=Tcd)return false;
                return Math.max(Math.abs(Ld[a]-Ld[a+1]),Math.abs(Ld[a]-Ld[a+2]),Math.abs(Ld[a+1]-Ld[a+2]))>18;
              };
              let sT=0,sS=0,sAA3=0,gAA3=0,n=0,r0=0,r1=0,r2=0,r3=0;
              for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
                const qx=tx+dx,qy=ty+dy;
                if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
                if(!done3[qy*LW+qx])continue;
                const tAq=(qy*LW+qx)*4;
                if(chromFar2(tAq))continue;{const gAr=guideF[tAq+3];const sAr=Ld[((sy+dy)*LW+sx+dx)*4+3];if(Math.abs(sAr-gAr)>90)continue;gAA3+=gAr;sAA3+=sAr;}
                const a=(qy*LW+qx)*4,b=((sy+dy)*LW+sx+dx)*4;
                sT+=Ld[a]+Ld[a+1]+Ld[a+2];sS+=Ld[b]+Ld[b+1]+Ld[b+2];n++;
                const qq=(dx<0?0:1)+(dy<0?0:2);
                if(qq===0)r0++;else if(qq===1)r1++;else if(qq===2)r2++;else r3++;
              }
              const rsp=(r0>=2?1:0)+(r1>=2?1:0)+(r2>=2?1:0)+(r3>=2?1:0);
              if(n<10||rsp<2)return Infinity;
              const mT=sT/n/3,mS=sS/n/3,dm=mT-mS;const dA3=gAA3/n-sAA3/n;
              const ddx=tx-sx,ddy=ty-sy,mD2=(ddx*ddx+ddy*ddy)/(LW*LW+LH*LH);
              const cap=(best-WD*mD2)*36;
              const noB=!(cap>0);
              let s=0,vS=0;
              for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
                const qx=tx+dx,qy=ty+dy;
                if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
                if(!done3[qy*LW+qx])continue;
                const tAq2=(qy*LW+qx)*4;
                if(chromFar2(tAq2))continue;{const gAr2=guideF[tAq2+3];if(Math.abs(Ld[((sy+dy)*LW+sx+dx)*4+3]-gAr2)>90)continue;}
                const a=(qy*LW+qx)*4,b=((sy+dy)*LW+sx+dx)*4;
                const dr=(Ld[a]-mT)-(Ld[b]-mS),dg=(Ld[a+1]-mT)-(Ld[b+1]-mS),db=(Ld[a+2]-mT)-(Ld[b+2]-mS);
                s+=dr*dr+dg*dg+db*db;
                const er=Ld[b]-mS,eg=Ld[b+1]-mS,eb=Ld[b+2]-mS;
                vS+=er*er+eg*eg+eb*eb;
                if(!noB&&s>=cap)return s;
              }
              const qB=s/n+0.25*dm*dm+0.25*dA3*dA3+0.15*vS/n;
              if(qB>TQ_B)return Infinity;
              return qB+WD*mD2;
            };
            const rMean=(tx,ty,sx,sy)=>{
              const cdT3=CD[ty*LW+tx];
              const ta=[],tb=[],tc=[],sa=[],sb=[],sc=[];
              for(let dy=-P;dy<=P;dy+=2)for(let dx=-P;dx<=P;dx+=2){
                const qx=tx+dx,qy=ty+dy;
                if(qx<0||qy<0||qx>=LW||qy>=LH)continue;
                if(!done3[qy*LW+qx])continue;
                const tAq3=(qy*LW+qx)*4;
                if(cdT3>Tcd&&Math.max(Math.abs(Ld[tAq3]-Ld[tAq3+1]),Math.abs(Ld[tAq3]-Ld[tAq3+2]),Math.abs(Ld[tAq3+1]-Ld[tAq3+2]))>18)continue;
                const a=(qy*LW+qx)*4,b=((sy+dy)*LW+sx+dx)*4;
                ta.push(Ld[a]);tb.push(Ld[a+1]);tc.push(Ld[a+2]);
                sa.push(Ld[b]);sb.push(Ld[b+1]);sc.push(Ld[b+2]);
              }
              if(ta.length<10)return null;
              const med=v=>{v.sort((x,y)=>x-y);const m=v.length>>1;return v.length%2?v[m]:(v[m-1]+v[m])/2};
              const capC=v=>Math.max(-60,Math.min(60,v));
              return [capC(med(ta)-med(sa)),capC(med(tb)-med(sb)),capC(med(tc)-med(sc))];
            };
            const clayers=new Map();
            for(const p of flagged){
              const b=Math.round(D[p]);
              let a=clayers.get(b);if(!a){a=[];clayers.set(b,a)}a.push(p);
            }
            const ckeys=[...clayers.keys()].sort((a,b)=>a-b);
            let cfilled=0;
            for(const lk of ckeys){
              const arr=clayers.get(lk);
              const scored=new Array(arr.length);
              for(let i=0;i<arr.length;i++){
                const p=arr[i],x=p%LW,y=(p/LW)|0;
                let cs=0,cn=0;
                for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){
                  const ox=x+dx,oy=y+dy;
                  if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
                  const q=oy*LW+ox;
                  if(done3[q]){cs+=conf3[q];cn++}
                }
                const patchConf=cn?cs/NS:0;
                const xma=x>0?x-1:0,xpa=x<LW-1?x+1:LW-1,yma=y>0?y-1:0,ypa=y<LH-1?y+1:LH-1;
                let nx=(Lma[y*LW+xpa]-Lma[y*LW+xma])/255,ny=(Lma[ypa*LW+x]-Lma[yma*LW+x])/255;
                const nl=Math.hypot(nx,ny)||1;nx/=nl;ny/=nl;
                const ix=(lumAt(xpa,y)-lumAt(xma,y))/2,iy=(lumAt(x,ypa)-lumAt(x,yma))/2;
                scored[i]=[patchConf*(Math.abs(ix*ny-iy*nx)/255+0.05),p];
              }
              scored.sort((a,b)=>b[0]-a[0]);
              for(let si2=0;si2<scored.length;si2++){
                const p=scored[si2][1],x=p%LW,y=(p/LW)|0;
                if(done3[p])continue;
                let bx=-1,by=-1,bd=Infinity;
                for(let t2=0;t2<16;t2++){
                  const cx=(Math.random()*LW)|0,cy=(Math.random()*LH)|0;
                  if(!patchOK(cx,cy)||!inWin(x,y,cx,cy,winPrev2))continue;
                  const s=rSSD(x,y,cx,cy,bd);
                  if(s<bd){bd=s;bx=cx;by=cy}
                }
                let rad=Math.max(LW,LH);
                while(rad>=1&&bx>=0){
                  const cx=Math.round(bx+(Math.random()*2-1)*rad),cy=Math.round(by+(Math.random()*2-1)*rad);
                  if(!inWin(x,y,cx,cy,winPrev2)){rad>>=1;continue}
                  if(patchOK(cx,cy)){
                    const s=rSSD(x,y,cx,cy,bd);
                    if(s<bd){bd=s;bx=cx;by=cy}
                  }
                  rad>>=1;
                }
                if(bx<0)continue;
                offX[p]=bx;offY[p]=by;hasOff[p]=1;
                const pm=rMean(x,y,bx,by);
                const shR=pm?pm[0]:0,shG=pm?pm[1]:0,shB=pm?pm[2]:0;
                let cs=0,cn=0;
                for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){
                  const ox=x+dx,oy=y+dy;
                  if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
                  const q=oy*LW+ox;
                  if(done3[q]){cs+=conf3[q];cn++}
                }
                const meanC=cn?cs/NS:0;
                for(let dy=-P;dy<=P;dy++)for(let dx=-P;dx<=P;dx++){
                  const ox=x+dx,oy=y+dy;
                  if(ox<0||oy<0||ox>=LW||oy>=LH)continue;
                  const q=oy*LW+ox;
                  if(done3[q])continue;
                  const a=q*4,b=((by+dy)*LW+bx+dx)*4;
                  Ld[a]=Ld[b]+shR;Ld[a+1]=Ld[b+1]+shG;Ld[a+2]=Ld[b+2]+shB;Ld[a+3]=Ld[b+3];
                  done3[q]=1;conf3[q]=meanC;cfilled++;
                }
                if(late())await breathe();
              }
              prog(lvBase+(0.80+0.15*cfilled/Math.max(1,flagged.length))/nLv);
              await breathe();
            }
          }
        }
        // ---- despeckle: kill small outlier dashes the blur-tests dilute --
        // A 5px red dash in gray blurs to near-gray (escapes the B2 flags),
        // but as a center-vs-neighborhood outlier it stands out. Only where
        // the pixel contradicts the dominant bg (textured holes keep
        // everything, and soft shading never trips the outlier gate).
        if(domR>=0){
          const out=[];
          for(let y=0;y<LH;y++)for(let x=0;x<LW;x++){
            const p=y*LW+x;
            if(Lma[p]<128)continue;
            const j=p*4;
            const pr=Ld[j],pg=Ld[j+1],pb=Ld[j+2];
            if(Math.max(Math.abs(pr-domR),Math.abs(pg-domG),Math.abs(pb-domB))<=50)continue;
            if((Math.abs(pr-domR)+Math.abs(pg-domG)+Math.abs(pb-domB))/3<=25)continue;
            const vr=[],vg=[],vb=[];
            for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
              const ox=Math.max(0,Math.min(LW-1,x+dx)),oy=Math.max(0,Math.min(LH-1,y+dy));
              const q=(oy*LW+ox)*4;
              vr.push(Ld[q]);vg.push(Ld[q+1]);vb.push(Ld[q+2]);
            }
            vr.sort((a,b)=>a-b);vg.sort((a,b)=>a-b);vb.sort((a,b)=>a-b);
            const mr=vr[12],mg=vg[12],mb=vb[12];
            if(Math.abs(pr-mr)+Math.abs(pg-mg)+Math.abs(pb-mb)>90)out.push([p,mr,mg,mb]);
          }
          for(const e of out){const j=e[0]*4;Ld[j]=e[1];Ld[j+1]=e[2];Ld[j+2]=e[3]}
          if(out.length)await breathe();
        }
      }catch(e){}
    }
    prog(lvBase+0.95/nLv);
  }
  // ---- stage C: edge-preserving smooth of the repair (full-res only) --
  // Sweeps pick per-pixel sources, leaving fine grain over what should be
  // flat shading. A light bilateral pass (filled region only) settles the
  // grain while keeping real edges (hatching, contours) intact.
  try{
    const Lf=levels[0];
    const allF=[];
    for(let p=0;p<W*H;p++)if(Lf.ma[p]>=128)allF.push(p);
    const src=new Uint8ClampedArray(d);
    // Flat-bg holes get a block-melting settle (exemplar stamps leave tint
    // steps across a flat field); textured fills keep the light settle.
    // Deep interior (D>36, ~12px from any known pixel) settles hardest:
    // boundary zones keep crisper detail (hatch hug, line ends), interiors
    // melt blotches the flags could not see (sub-blur-kernel mottling).
    const cSig=flatBg0?25:12,sRad=flatBg0?2.0:1.2,nPass=flatBg0?4:2;
    const sR2=2*sRad*sRad,cR2=2*cSig*cSig;
    const sR2in=2*2.6*2.6,cR2in=2*40*40;
    const Df=Lf.Dfull;
    for(let pass=0;pass<nPass;pass++){
      for(let i=0;i<allF.length;i++){
        const p=allF[i],x=p%W,y=(p/W)|0;
        const ci=p*4;
        const cr=src[ci],cg=src[ci+1],cb=src[ci+2];
        const inner=flatBg0&&Df&&Df[p]>36;
        const s2=inner?sR2in:sR2,c2=inner?cR2in:cR2;
        let wr=0,wg=0,wb=0,ws=0;
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
          const ox=x+dx,oy=y+dy;
          if(ox<0||oy<0||ox>=W||oy>=H)continue;
          const q=(oy*W+ox)*4;
          const dr=src[q]-cr,dg=src[q+1]-cg,db=src[q+2]-cb;
          const w=Math.exp(-(dx*dx+dy*dy)/s2)*Math.exp(-(dr*dr+dg*dg+db*db)/c2);
          wr+=src[q]*w;wg+=src[q+1]*w;wb+=src[q+2]*w;ws+=w;
        }
        if(ws>1e-9){d[ci]=wr/ws;d[ci+1]=wg/ws;d[ci+2]=wb/ws}
      }
      src.set(d);
      prog(0.95+0.025*pass);
      await breathe();
    }
  }catch(e){}
  // ---- stage C3: stitch the mask boundary (2 rings, full-res) ----
  // Bilateral never touches ORIGINAL pixels, so a 1px tone step can rim
  // the repair. Pull the two repaired rings nearest the boundary toward
  // their 3x3 neighborhood (known included): steps melt, interiors stay.
  try{
    const Lf0=levels[0];
    let seamSrc=d.slice();
    const ringMark=new Uint8Array(W*H);
    const ring1=[],ring2=[];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const p=y*W+x;
      if(Lf0.ma[p]<128)continue;
      if((x>0&&Lf0.ma[p-1]<128)||(x<W-1&&Lf0.ma[p+1]<128)||(y>0&&Lf0.ma[p-W]<128)||(y<H-1&&Lf0.ma[p+W]<128)){ring1.push(p);ringMark[p]=1}
    }
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const p=y*W+x;
      if(Lf0.ma[p]<128||ringMark[p])continue;
      if((x>0&&ringMark[p-1])||(x<W-1&&ringMark[p+1])||(y>0&&ringMark[p-W])||(y<H-1&&ringMark[p+W]))ring2.push(p);
    }
    for(const ring of [ring1,ring2]){
      for(let i=0;i<ring.length;i++){
        const p=ring[i],x=p%W,y=(p/W)|0;
        let sr=0,sg=0,sb=0,saX=0,sn=0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const ox=x+dx,oy=y+dy;
          if(ox<0||oy<0||ox>=W||oy>=H)continue;
          const q=(oy*W+ox)*4;
          sr+=seamSrc[q];sg+=seamSrc[q+1];sb+=seamSrc[q+2];saX+=seamSrc[q+3];sn++;
        }
        const k=p*4;
        d[k]=sr/sn;d[k+1]=sg/sn;d[k+2]=sb/sn;d[k+3]=saX/sn;
      }
      seamSrc=d.slice();
      await breathe();
    }
  }catch(e){}
  // ---- stage C4: continue thin straight lines across flat fill ----
  // A 1px structure (floor line, panel border) entering the hole from one
  // side dies in a huge hole: exemplar cannot carry it hundreds of px.
  // Detect runs hitting the hole boundary and extend them straight through
  // FLAT fill only (stops at texture/edges). Conservative gates: the run
  // is >=30px, dark (lum<150), 1px thin (neighbors bright), and extension
  // halts at the first non-flat pixel, so busy art is never streaked.
  try{
    const Lf0=levels[0];
    const lum=(x,y)=>{const j=(y*W+x)*4;return (d[j]+d[j+1]+d[j+2])/3};
    const flat3=(x,y)=>{
      let mn=1e9,mx=-1e9;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const ox=Math.max(0,Math.min(W-1,x+dx)),oy=Math.max(0,Math.min(H-1,y+dy));
        const l=lum(ox,oy);if(l<mn)mn=l;if(l>mx)mx=l;
      }
      return mx-mn<28;
    };
    const extendRow=(y,x0,x1,dir)=>{
      // incoming run just outside [x0,x1] on the `dir` side (<0: from left)
      const rx=dir<0?x0-1:x1+1;
      const run=[];
      // collect the incoming run (going outward from the hole)
      let sx=rx;
      for(let i=0;i<40;i++){
        if(sx<0||sx>=W||Lf0.ma[(y*W+sx)]>=128)break;
        run.push(sx);sx+=dir;
      }
      if(run.length<30)return;
      let rl=0;for(const x of run)rl+=lum(x,y);
      rl/=run.length;
      if(rl>=150)return;
      if(y<=0||y>=H-1)return;
      // thinness at the hole edge: the 5 known px nearest the hole must
      // have bright neighbors above+below (a 1px line entering, not a mass)
      let nAbove=0,nBelow=0;
      for(let i=0;i<5;i++){nAbove+=lum(run[i],y-1);nBelow+=lum(run[i],y+1)}
      if(nAbove/5<170||nBelow/5<170)return;
      // median line color
      const cols=run.map(x=>{const j=(y*W+x)*4;return [d[j],d[j+1],d[j+2]]});
      cols.sort((a,b)=>(a[0]+a[1]+a[2])-(b[0]+b[1]+b[2]));
      const mc=cols[cols.length>>1];
      // walk into the hole while flat (first steps cross the boundary step)
      let x=dir<0?x0:x1;
      for(let i=0;i<x1-x0+4;i++){
        if(x<0||x>=W||Lf0.ma[y*W+x]<128)break;
        if(i>=3&&!flat3(x,y))break;
        const k=(y*W+x)*4;
        d[k]=mc[0];d[k+1]=mc[1];d[k+2]=mc[2];
        x+=dir<0?1:-1;
      }
    };
    for(let y=0;y<H;y++){
      let x=0;
      while(x<W){
        if(Lf0.ma[y*W+x]<128){x++;continue}
        const x0=x;
        while(x<W&&Lf0.ma[y*W+x]>=128)x++;
        const x1=x-1;
        if(x1-x0>=4){extendRow(y,x0,x1,-1);extendRow(y,x0,x1,1)}
        else x++;
      }
      if(late())await breathe();
    }
  }catch(e){}
  prog(1);
  try{ctx.putImageData(img,0,0)}catch(e){return false}
  try{C().rebakePristine()}catch(e){}
  try{C().render()}catch(e){}
  return true;
  })();
},


























bloom(strength=50,label){
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return}const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  let src;try{src=ctx.getImageData(0,0,W,H)}catch(e){return}
  const bw=C().mkCanvas(W,H);const bxm=bw.getContext('2d');bxm.putImageData(src,0,0);
  try{const bd=bxm.getImageData(0,0,W,H),dd=bd.data;
  for(let i=0;i<dd.length;i+=4){const l=.299*dd[i]+.587*dd[i+1]+.114*dd[i+2];if(l<150)dd[i+3]=0}
  bxm.putImageData(bd,0,0)}catch(e){}
  const tmp=C().mkCanvas(W,H);const tx=tmp.getContext('2d');
  tx.filter='blur(14px)';tx.drawImage(bw,0,0);tx.filter='none';
  let glow;try{glow=tx.getImageData(0,0,W,H).data}catch(e){return}
  const sel=hasSelFast()?selAligned(W,H,t.ox||0,t.oy||0):null;
  const d=src.data,k=Math.max(0,Math.min(100,strength))/100;
  for(let p=0;p<d.length;p+=4){
    const a=sel?sel.data[p+3]/255:1;
    for(let ch=0;ch<3;ch++){const sc=255-(255-d[p+ch])*(255-glow[p+ch]*glow[p+3]/255)/255;d[p+ch]=d[p+ch]+(sc-d[p+ch])*k*a}
  }
  ctx.putImageData(src,0,0);
  try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||'Bloom');C().render();
},
denoise(strength=65,label){ // median of each pixel's 3×3 neighbourhood
  const t=targetCtx();if(!t)return;const {canvas,ctx}=t,W=canvas.width,H=canvas.height,src=ctx.getImageData(0,0,W,H),sd=src.data,o=new Uint8ClampedArray(sd),k=Math.max(0,Math.min(100,strength))/100,w=new Uint8Array(9);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(y*W+x)*4;if(!sd[p+3])continue;for(let c=0;c<3;c++){let q=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const xx=x+i<0?0:x+i>=W?W-1:x+i,yy=y+j<0?0:y+j>=H?H-1:y+j,z=(yy*W+xx)*4;w[q++]=sd[z+3]?sd[z+c]:sd[p+c]}for(let a=1;a<9;a++){const v=w[a];let b=a-1;while(b>=0&&w[b]>v){w[b+1]=w[b];b--}w[b+1]=v}o[p+c]=sd[p+c]+(w[4]-sd[p+c])*k}}
  sd.set(o);ctx.putImageData(src,0,0);C().pushHistory(label||'Remove noise');
},
weave(strength=40,label){
  const t=targetCtx();if(!t||t.isMask)return;const LW=t.canvas.width;
  applyPixels((r,g,b,p)=>{const x=p%LW,y=(p/LW)|0;
    const f=1-((Math.sin(x*1.7)*Math.sin(y*1.7)*0.5+0.5)*(strength/100)*0.28);
    return [r*f,g*f,b*f]},label||'Canvas texture');
},
glassRefract(amount=18,label){
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return}const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  const src=C().mkCanvas(W,H);src.getContext('2d').drawImage(canvas,0,0);
  ctx.save();ctx.clearRect(0,0,W,H);
  for(let y=0;y<H;y+=2){const off=Math.round(Math.sin(y*0.11)*amount+Math.sin(y*0.031)*amount*0.6);ctx.drawImage(src,0,y,W,2,off,y,W,2)}
  ctx.restore();
  FX.chromatic(Math.max(1,Math.round(amount/8)),false);
  try{C().rebakePristine()}catch(e){}C().pushHistory(label||'Glass refraction');C().render();
},
extrude3d(depth=12,angle=45,label){
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return}const {canvas,ctx}=t;
  const src=C().cloneCanvas(canvas);
  const dx=Math.cos(angle*Math.PI/180),dy=Math.sin(angle*Math.PI/180);
  ctx.save();
  for(let d=Math.min(24,Math.max(1,depth|0));d>=1;d--){try{ctx.filter='brightness('+(1-d*0.035)+')'}catch(e){}ctx.drawImage(src,dx*d,dy*d)}
  try{ctx.filter='none'}catch(e){}
  ctx.drawImage(src,0,0);ctx.restore();
  try{C().rebakePristine()}catch(e){}C().pushHistory(label||'3D extrude');C().render();
},
duotone(c1='#1a1a40',c2='#ffd166',label){
  const a=C().hexToRgb(c1),b=C().hexToRgb(c2);
  applyPixels((r,g,bl)=>{const l=(.299*r+.587*g+.114*bl)/255;return [a.r+(b.r-a.r)*l,a.g+(b.g-a.g)*l,a.b+(b.b-a.b)*l]},label||'Duotone');
},
plasma(scale=5,label){
  const t=targetCtx();if(!t||t.isMask){C().toast('Select a layer first');return}const {canvas,ctx}=t;const W=canvas.width,H=canvas.height;
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return}
  const sel=hasSelFast()?selAligned(W,H,t.ox||0,t.oy||0):null;
  const s=Math.max(1,scale),d=img.data;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=(y*W+x)*4;
    const v=(Math.sin(x/s*0.7)+Math.sin(y/s*0.9)+Math.sin((x+y)/s*0.5)+Math.sin(Math.sqrt(x*x+y*y)/s*0.9))/4;
    const k=(v+1)/2,a=sel?sel.data[p+3]/255:1;
    d[p]=d[p]+(k*255-d[p])*a;
    d[p+1]=d[p+1]+((1-Math.abs(k-.5)*2)*255-d[p+1])*a;
    d[p+2]=d[p+2]+((1-k)*255-d[p+2])*a;
  }
  ctx.putImageData(img,0,0);
  try{C().rebakePristine()}catch(e){}if(label!==false)C().pushHistory(label||'Plasma shader');C().render();
},
scanlines(gap=3,strength=30,label){
  const t=targetCtx();if(!t||t.isMask)return;const LW=t.canvas.width,f=1-Math.max(0,Math.min(100,strength))/100;
  applyPixels((r,g,b,p)=>{const y=(p/LW)|0;return (y%Math.max(1,gap|0)===0)?[r*f,g*f,b*f]:[r,g,b]},label||'Scanlines');
},
fireworks(count=5,label){
  const c=C().mkCanvas(S().docW,S().docH);const x=c.getContext('2d');
  const cols=['#ff5f57','#ffcf5f','#5fff6b','#4da3ff','#ff2d92','#ffffff'];
  for(let i=0;i<Math.max(1,Math.min(12,count|0));i++){
    const cx=Math.random()*S().docW,cy=Math.random()*S().docH*0.55,col=cols[i%cols.length];
    x.save();x.strokeStyle=col;x.globalAlpha=.45;x.beginPath();x.moveTo(cx,S().docH);x.lineTo(cx,cy);x.stroke();x.restore();
    const sparks=50+(Math.random()*40|0);
    for(let s2=0;s2<sparks;s2++){const a=Math.random()*Math.PI*2,r=20+Math.random()*95;
      x.save();x.globalCompositeOperation='lighter';x.fillStyle=col;x.globalAlpha=.9;
      x.shadowColor=col;x.shadowBlur=12;x.beginPath();x.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r*0.9,1.5+Math.random()*2,0,7);x.fill();x.restore()}
  }
  C().addLayer('Fireworks',c);C().pushHistory(label||'Fireworks');C().render();
},
// Gradient map: tone → colour. stops [[pos 0..1, '#hex'], …], mix 0..100
gradientMap(stops,mix=100,label='Gradient map'){
  const st=(Array.isArray(stops)&&stops.length?stops:[[0,'#000000'],[1,'#ffffff']]).map(p=>[Math.max(0,Math.min(1,+p[0]||0)),C().hexToRgb(String(p[1]||'#000'))]).sort((a,b)=>a[0]-b[0]);
  const lut=new Array(256);
  for(let v=0;v<256;v++){const t=v/255;let i=0;while(i<st.length-1&&st[i+1][0]<t)i++;
    const a=st[i],b=st[Math.min(st.length-1,i+1)];const f=b[0]>a[0]?Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0]))):0;
    lut[v]=[a[1].r+(b[1].r-a[1].r)*f,a[1].g+(b[1].g-a[1].g)*f,a[1].b+(b[1].b-a[1].b)*f]}
  const m=Math.max(0,Math.min(100,mix))/100;
  applyPixels((r,g,b)=>{const L=lut[Math.round(0.299*r+0.587*g+0.114*b)];return [r+(L[0]-r)*m,g+(L[1]-g)*m,b+(L[2]-b)*m]},label);
},
// Selective color (relative): adj = {reds:{c,m,y,k}, yellows, greens, cyans, blues, magentas, whites, neutrals, blacks}, values -100..100
selectiveColor(adj,label='Selective color'){
  const H={reds:0,yellows:60,greens:120,cyans:180,blues:240,magentas:300};
  const ranges=Object.keys(adj||{}).filter(k=>{const v=adj[k];return v&&(v.c||v.m||v.y||v.k)});
  if(!ranges.length)return;
  const ch=(v,amt,w)=>amt>=0?v-v*amt*w:v+(255-v)*(-amt)*w;
  applyPixels((r,g,b)=>{
    const mx=Math.max(r,g,b),mn=Math.min(r,g,b),c=mx-mn;let hue=0;
    if(c){if(mx===r)hue=((g-b)/c)%6;else if(mx===g)hue=(b-r)/c+2;else hue=(r-g)/c+4;hue*=60;if(hue<0)hue+=360}
    let R=r,G=g,B=b;
    for(const k of ranges){
      let w=0;
      if(k in H){const dh=Math.min(Math.abs(hue-H[k]),360-Math.abs(hue-H[k]));w=c/255*Math.max(0,1-dh/60)}
      else if(k==='whites')w=Math.max(0,(mn-128)/127);
      else if(k==='blacks')w=Math.max(0,(128-mx)/128);
      else if(k==='neutrals')w=Math.max(0,1-c/128)*Math.max(0,1-Math.abs((mx+mn)/2-128)/128);
      if(w<=0)continue;const a=adj[k],C2=(+a.c||0)/100,M=(+a.m||0)/100,Y=(+a.y||0)/100,K=(+a.k||0)/100;
      R=ch(R,C2,w);G=ch(G,M,w);B=ch(B,Y,w);
      if(K){R=ch(R,K,w);G=ch(G,K,w);B=ch(B,K,w)}
    }
    return [R,G,B];
  },label);
},
fadeCorrected(){},
// ---------- primary grade (Resolve-style color wheels) ----------
gradeDefaults(){return {temp:0,tint:0,contrast:1,pivot:0.435,
  lift:{x:0,y:0,m:0},gamma:{x:0,y:0,m:0},gain:{x:0,y:0,m:0},offset:{x:0,y:0,m:0},
  boost:0,shadow:0,high:0,sat:50,hue:50,lum:100}},
gradeState(){if(!S().grade)S().grade=FX.gradeDefaults();return S().grade},
gradePixel(r,g,b){
  const G=FX.gradeState();
  let R=r/255,Gg=g/255,B=b/255;
  const or=R,og=Gg,ob=B;
  const lum=()=>0.299*R+0.587*Gg+0.114*B;
  const k=0.5;
  // lift (shadow-weighted) + offset (uniform)
  let l0=lum(),lw=(1-l0),lw2=lw*lw;
  R+=(G.lift.m+G.lift.x*k)*lw2+(G.offset.m+G.offset.x*k);
  Gg+=(G.lift.m+G.lift.y*k)*lw2+(G.offset.m+G.offset.y*k);
  B+=(G.lift.m-(G.lift.x+G.lift.y)*k*0.5)*lw2+(G.offset.m-(G.offset.x+G.offset.y)*k*0.5);
  // gain (highlight-weighted multiply)
  l0=lum();const gw=0.25+0.75*l0;
  R*=1+(G.gain.m+G.gain.x*k)*gw;
  Gg*=1+(G.gain.m+G.gain.y*k)*gw;
  B*=1+(G.gain.m-(G.gain.x+G.gain.y)*k*0.5)*gw;
  // gamma (midtone exponent)
  const ge=Math.pow(2,-G.gamma.m);
  const ex=Math.max(0.05,Math.min(20,ge));
  R=Math.pow(Math.max(0,R),Math.max(0.05,Math.min(20,ex*(1-G.gamma.x*k))));
  Gg=Math.pow(Math.max(0,Gg),Math.max(0.05,Math.min(20,ex*(1-G.gamma.y*k))));
  B=Math.pow(Math.max(0,B),Math.max(0.05,Math.min(20,ex*(1+(G.gamma.x+G.gamma.y)*k*0.5))));
  // temp / tint / contrast+pivot / shadows+highlights
  R+=G.temp*0.25;B-=G.temp*0.25;Gg+=G.tint*0.25;
  l0=lum();lw2=(1-l0)*(1-l0);const hw=l0*l0;
  R+=G.shadow*0.25*lw2;Gg+=G.shadow*0.25*lw2;B+=G.shadow*0.25*lw2;
  R+=G.high*0.25*hw;Gg+=G.high*0.25*hw;B+=G.high*0.25*hw;
  const pv=G.pivot,ct=G.contrast;
  R=pv+(R-pv)*ct;Gg=pv+(Gg-pv)*ct;B=pv+(B-pv)*ct;
  // saturation / hue / color boost (vibrance)
  l0=lum();
  const sf=(G.sat??50)/50;
  R=l0+(R-l0)*sf;Gg=l0+(Gg-l0)*sf;B=l0+(B-l0)*sf;
  const hd=((G.hue??50)-50)/50*Math.PI;
  if(hd!==0){const c=C().hexToRgb(C().rgbToHex(Math.max(0,Math.min(255,Math.round(R*255))),Math.max(0,Math.min(255,Math.round(Gg*255))),Math.max(0,Math.min(255,Math.round(B*255)))));const hv=C().rgbToHsv(c.r,c.g,c.b);hv.h=(hv.h+hd*180/Math.PI+360)%360;const back=C().hsvToRgb(hv.h,hv.s,hv.v);R=back.r/255;Gg=back.g/255;B=back.b/255}
  const bst=(G.boost??0)/100;
  if(bst!==0){l0=lum();const mx=Math.max(R,Gg,B),mn=Math.min(R,Gg,B);const s0=Math.max(0,Math.min(1,(mx-mn)));const f=1+bst*(1-s0);R=l0+(R-l0)*f;Gg=l0+(Gg-l0)*f;B=l0+(B-l0)*f}
  // lum mix as overall strength
  const mx2=Math.max(0,Math.min(1,(G.lum??100)/100));
  R=or+(R-or)*mx2;Gg=og+(Gg-og)*mx2;B=ob+(B-ob)*mx2;
  return [Math.max(0,Math.min(255,R*255)),Math.max(0,Math.min(255,Gg*255)),Math.max(0,Math.min(255,B*255))];
},
gradeEnsureBase(){
  const L=C().getActive();if(!L||(C().isGroup&&C().isGroup(L)))return null;
  if(!FX._gb||FX._gb.L!==L||FX._gb.w!==L.canvas.width||FX._gb.h!==L.canvas.height){
    let img=null;try{img=L.canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,L.canvas.width,L.canvas.height)}catch(e){return null}
    FX._gb={L,w:L.canvas.width,h:L.canvas.height,img};
  }
  return FX._gb;
},
gradeForgetBase(){FX._gb=null},
gradePreview(){
  FX.gradeLiveAbort();
  const b=FX.gradeEnsureBase();if(!b)return false;
  const L=C().getActive();if(!L||!L.canvas)return false;
  try{L.canvas.getContext('2d',{willReadFrequently:true}).putImageData(b.img,0,0)}catch(e){return false}
  applyPixels((r,g,bl)=>FX.gradePixel(r,g,bl),null);
  return true;
},
gradeLiveToken:0,
gradeLiveAbort(){FX.gradeLiveToken++},
gradePreviewLive(){
  // Cooperative live preview for wheel drags: same result as gradePreview
  // but computed from the cached base image in small row-strips with yields
  // between them, so pointermove events (and puck redraws) interleave instead
  // of queueing behind one 300ms+ synchronous full-res pass. A newer drag
  // position restarts the job from row 0 with fresh params; release commits
  // the exact final state synchronously via gradeCommit.
  // Selections / mask targets keep the exact synchronous path.
  try{if(hasSelFast())return FX.gradePreview()}catch(e){}
  const t=targetCtx();if(!t||t.isMask)return FX.gradePreview();
  const b=FX.gradeEnsureBase();if(!b)return false;
  const L=C().getActive();if(!L||!L.canvas||!t.canvas||t.canvas!==L.canvas)return FX.gradePreview();
  const W=b.w,H=b.h;
  const snap=()=>{const G=FX.gradeState();return {temp:G.temp,tint:G.tint,contrast:G.contrast,pivot:G.pivot,
    lift:{...G.lift},gamma:{...G.gamma},gain:{...G.gain},offset:{...G.offset},
    boost:G.boost,shadow:G.shadow,high:G.high,sat:G.sat,hue:G.hue,lum:G.lum}};
  const tok=++FX.gradeLiveToken;
  let job=FX._glJob;
  if(job&&job.L===L&&job.W===W&&job.H===H){job.tok=tok;job.params=snap();return true}
  if(job)job.dead=true;
  job=FX._glJob={L,W,H,tok,params:snap(),dead:false,running:true};
  let fn=makeGradeFast(job.params);
  let builtTok=tok;
  let ctx;try{ctx=L.canvas.getContext('2d',{willReadFrequently:true})}catch(e){FX._glJob=null;return false}
  let out;try{out=ctx.createImageData(W,H)}catch(e){FX._glJob=null;return false}
  const src=b.img.data,dst=out.data;
  let y=0;
  const step=()=>{
    if(job.dead||FX._glJob!==job||C().getActive()!==L){job.running=false;if(FX._glJob===job)FX._glJob=null;return}
    if(job.tok!==builtTok){builtTok=job.tok;fn=makeGradeFast(job.params);y=0}
    const yEnd=Math.min(H,y+64);
    for(let yy=y;yy<yEnd;yy++){
      let o=yy*W*4;
      for(let xx=0;xx<W;xx++,o+=4){fn(src[o],src[o+1],src[o+2],o,dst);dst[o+3]=src[o+3]}
    }
    y=yEnd;
    if(y<H){setTimeout(step,0);return}
    if(job.dead||FX._glJob!==job||job.tok!==FX.gradeLiveToken||C().getActive()!==L){job.running=false;if(FX._glJob===job)FX._glJob=null;return}
    try{ctx.putImageData(out,0,0)}catch(e){job.running=false;if(FX._glJob===job)FX._glJob=null;return}
    try{C().render()}catch(e){}
    job.running=false;if(FX._glJob===job)FX._glJob=null;
  };
  step();
  return true;
},
gradeCommit(){
  FX.gradeLiveAbort();
  try{FX.gradePreview()}catch(e){}
  const b=FX.gradeEnsureBase();if(!b)return;
  const L=C().getActive();if(!L)return;
  try{C().rebakePristine()}catch(e){}
  C().pushHistory('Grade');
  try{FX._gb={L,w:L.canvas.width,h:L.canvas.height,img:L.canvas.getContext('2d',{willReadFrequently:true}).getImageData(0,0,L.canvas.width,L.canvas.height)}}catch(e){}
  C().render();
},
gradeResetAll(){S().grade=FX.gradeDefaults();FX.gradePreview();FX.gradeCommit()},
gradeResetWheel(w){const G=FX.gradeState();G[w]={x:0,y:0,m:0};FX.gradePreview();FX.gradeCommit()},
};
// colour changes use the same maths as adjustment layers
FX.applyAdj=(adj,label)=>{const t=targetCtx();if(!t)return false;try{if(window.SupActions)window.SupActions.note({k:'adjust',id:adj.k,p:adj.p||{}})}catch(e){}const im=t.ctx.getImageData(0,0,t.canvas.width,t.canvas.height);window.SupAdjust.run(im.data,adj);t.ctx.putImageData(im,0,0);C().pushHistory(label||(window.SupAdjust.KINDS[adj.k]||{}).name||'Adjustment')};
FX.invert=()=>FX.applyAdj({k:'invert',p:{}},'Invert');FX.grayscale=()=>FX.applyAdj({k:'bw',p:{}},'Grayscale');
for(const k of ['applyAdj','brightnessContrast','hueSatLight','exposure','temperature','vibrance','shadowsHighlights','levels','curves','sepia','threshold','posterize','solarize','autoContrast','autoTone','autoColor','gradientMap','selectiveColor','duotone','noise','pixelate','vignette','weave','plasma','scanlines'])guard(k);
guard('gaussianBlur',a=>({spread:(+a[0]||0)*3+2}));guard('boxBlur',a=>({spread:(+a[0]||0)+2}));guard('motionBlur',a=>({spread:(+a[1]||0)/2+2}));guard('radialBlur',a=>({spread:20+(+a[0]||0)}));
guard('chromatic',a=>({spread:(+a[0]||0)+1}));guard('glassRefract',a=>({spread:(+a[0]||0)*1.7+3}));guard('extrude3d',a=>({spread:(+a[0]||0)+2}));
guard('sharpen',{near:5});guard('unsharp',a=>({near:(+a[1]||1)*3+2}));guard('highPass',a=>({near:(+a[0]||1)*3+2}));guard('surfaceBlur',a=>({near:(+a[0]||1)+1}));guard('denoise',{near:2});guard('despeckle',{near:2});guard('emboss',{near:2});guard('edgeDetect',{near:2});guard('oilLike',a=>({near:(+a[0]||3)+2}));guard('bloom',{near:45});
function guard(k,o){const fn=FX[k];if(typeof fn!=='function')return;(FX.raw=FX.raw||{})[k]=(...a)=>fn.apply(FX,a);FX[k]=function(...a){return guarded(()=>fn.apply(FX,a),typeof o==='function'?o(a):o)}}
// runs fn on a picture of its own: every filter inside works on t = {canvas, ctx, layer}, and nothing else changes
FX.withTarget=(t,fn)=>{const o=over,q=hushed;if(!hush)hush=Object.assign(Object.create(window.SupCore),{pushHistory(){},render(){},rebakePristine(){},toast(){}});over=t;hushed=hush;try{return fn()}finally{over=o;hushed=q}};
FX.guarded=guarded;FX.pixelPass=pixelPass;
window.SupFX=FX;
})();
