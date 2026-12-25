/* Supreme tools: painting, selection, vector, retouch */
(function(){
"use strict";
const $=(s)=>document.querySelector(s);
const C=()=>window.SupCore, S=()=>window.Sup, FX=()=>window.SupFX;
function ov(){return document.querySelector('#overlayCanvasEl')}
function toImg(e){const r=ov().getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH}}
// Dabs are pre-rendered once per (size, hardness, colour) and blitted at
// sub-pixel positions — far cheaper than building a radial gradient per dab.
const dabCache=new Map();
function dabSprite(size,hard,color){
  const key=(Math.round(size*4)/4)+'|'+Math.round(hard)+'|'+color;
  let c=dabCache.get(key);if(c)return c;
  const rad=size/2,pad=2,dim=Math.ceil(size)+pad*2;
  c=document.createElement('canvas');c.width=c.height=dim;
  const g=c.getContext('2d'),m=dim/2,h=Math.max(0,Math.min(1,hard/100));
  if(size<=2.5){ // tiny brushes: a soft round dot reads smoother than a gradient
    g.fillStyle=hexA(color,1);g.beginPath();g.arc(m,m,Math.max(0.5,rad),0,Math.PI*2);g.fill();
  }else{
    const gr=g.createRadialGradient(m,m,0,m,m,rad);
    // hard brushes keep a 1px feathered rim so edges are anti-aliased, never stair-stepped
    const inner=Math.min(0.999,Math.max(0,h>=0.99?1-1.2/rad:h));
    gr.addColorStop(0,hexA(color,1));gr.addColorStop(inner,hexA(color,1));
    if(h<0.99)gr.addColorStop(inner+(1-inner)*0.5,hexA(color,0.35));
    gr.addColorStop(1,hexA(color,0));
    g.fillStyle=gr;g.beginPath();g.arc(m,m,rad+0.5,0,Math.PI*2);g.fill();
  }
  c._m=m;
  if(dabCache.size>64)dabCache.delete(dabCache.keys().next().value);
  dabCache.set(key,c);return c;
}
function stamp(ctx,x,y,size,hard,color,alpha,tip,ang,flat){
  size=Math.max(1,size);
  if(ang||flat<1){ctx.save();ctx.translate(x,y);if(ang)ctx.rotate(ang);if(flat<1)ctx.scale(1,Math.max(0.03,flat));stamp(ctx,0,0,size,hard,color,alpha,tip);ctx.restore();return}
  if(tip&&tip!=='round'&&window.SupBrushX&&window.SupBrushX.tipSprite){
    const t=window.SupBrushX.tipSprite(tip,size,color);
    if(t){const a=ctx.globalAlpha;ctx.globalAlpha=a*Math.max(0,Math.min(1,alpha*(t.alpha||1)));
      if(t.rotate){const r=Math.random()*Math.PI*2;ctx.save();ctx.translate(x,y);ctx.rotate(r);ctx.drawImage(t.c,-t.m,-t.m);ctx.restore()}
      else ctx.drawImage(t.c,x-t.m,y-t.m);
      ctx.globalAlpha=a;return}
  }
  const sp=dabSprite(size,hard,color);
  const a=ctx.globalAlpha;ctx.globalAlpha=a*Math.max(0,Math.min(1,alpha));
  ctx.drawImage(sp,x-sp._m,y-sp._m);
  ctx.globalAlpha=a;
}
function hexA(hex,a){const m=/^#?([0-9a-f]{6})$/i.exec(hex)||['','ffffff'];const n=parseInt(m[1],16);return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${Math.max(0,Math.min(1,a))})`}
function lum(hex){const c=C().hexToRgb(hex);return (.299*c.r+.587*c.g+.114*c.b)}
// shared vector-shape path builder (doc coords, used for preview + commit)
function shapePath(x,X,Y,W,H,shape,x0,y0,x1,y1){
  x.beginPath();
  if(shape==='lib'&&window.SupShapeLib)return window.SupShapeLib.draw(x,X,Y,W,H);
  if(shape==='ellipse')x.ellipse(X+W/2,Y+H/2,Math.max(0.1,W/2),Math.max(0.1,H/2),0,0,Math.PI*2);
  else if(shape==='line'){x.moveTo(x0,y0);x.lineTo(x1,y1)}
  else if(shape==='polygon'||shape==='star'){
    const cx=X+W/2,cy=Y+H/2,rx=Math.max(1,W/2),ry=Math.max(1,H/2);
    const star=shape==='star',pts=star?10:6;
    for(let i=0;i<pts;i++){const ang=-Math.PI/2+i*2*Math.PI/pts;const rr=(star&&i%2===1)?0.45:1;
      const px=cx+Math.cos(ang)*rx*rr,py=cy+Math.sin(ang)*ry*rr;i?x.lineTo(px,py):x.moveTo(px,py)}
    x.closePath();
  }
  else x.rect(X,Y,W,H);
}
function lassoDisplayPts(raw){
  try{
    if(!raw||raw.length<2)return raw||[];
    if(!S().lassoSmoothOn)return raw.slice();
    const amt=S().lassoSmooth||45;
    return C().smoothPolyline(raw,amt);
  }catch(e){return raw}
}
// High-visibility path stroke: thick black underlay + white dashed overlay,
// so the in-progress line reads on white, black, and busy photo backgrounds.
function strokePathHighVis(x,build,dash){
  const u=1/(S().zoom||1);// one pixel of the screen, at any zoom
  x.save();x.lineJoin='round';x.lineCap='round';
  x.strokeStyle='rgba(0,0,0,0.9)';x.lineWidth=3*u;x.setLineDash([]);
  x.beginPath();build(x);x.stroke();
  x.strokeStyle='#fff';x.lineWidth=1.4*u;x.setLineDash((dash||[6,4]).map(v=>v*u));x.lineDashOffset=0;
  x.beginPath();build(x);x.stroke();
  x.restore();
}
function drawLassoPoint(d,p){
  // Store the EXACT pointer trail (decimating only sub-pixel jitter) so the
  // committed polygon matches what the hand drew. Smoothing is a pure
  // display/commit transform of raw via lassoDisplayPts — never accumulated
  // back into raw (the old code fed smoothed points back into raw, so error
  // compounded and the loop drifted inside the drawn line).
  try{
    d.raw=d.raw||[];
    const last=d.raw[d.raw.length-1];
    if(!last||Math.hypot(p.x-last.x,p.y-last.y)>1.2)d.raw.push({x:p.x,y:p.y});
    d.pts=lassoDisplayPts(d.raw);
  }catch(e){d.pts=d.pts||[];d.pts.push(p)}
}
function lassoUndoPoint(){
  const d=drawing;
  if(!d||d.kind!=='lasso')return false;
  // raw now holds exact points (one per move), so step back exactly one.
  if(d.raw&&d.raw.length>1){d.raw.pop();d.pts=lassoDisplayPts(d.raw);C().render();return true}
  if(d.pts&&d.pts.length>1){d.pts.pop();C().render();return true}
  return false;
}
// background eraser brush: erases pixels similar to the sampled color.
// Performance: single get/put per dab, squared-distance test (no sqrt),
// circular falloff folded into the pixel loop — no scratch canvas, no
// gradient, no extra blits (the old code allocated a canvas + ran a
// gradient composite per dab). Sampling is continuous: each dab
// re-samples its center pixel, keeping the last good sample over
// transparent pixels, so one stroke tracks drifting backdrop colors
// instead of going stale after the first segment.
let _bgSample=null; // [r,g,b], reset on stroke start (dot call)
function bgErase(x0,y0,x1,y1,opts){
  const T=activeTarget();if(!T||T.isMask)return;const L=T.layer,ctx=L.canvas.getContext('2d',{willReadFrequently:true});
  const ox=L.x||0,oy=L.y||0;x0-=ox;y0-=oy;x1-=ox;y1-=oy;
  const W=L.canvas.width,H=L.canvas.height;
  const size=opts.size||60,tol=Math.max(4,opts.tol||60);
  if(x0===x1&&y0===y1)_bgSample=null; // new stroke (re-sampling the same spot is a no-op, so this is safe)
  const tol2=tol*tol,inner=tol*0.35,inner2=inner*inner,span=Math.max(1,tol2-inner2);
  const dx=x1-x0,dy=y1-y0,dist=Math.hypot(dx,dy),step=Math.max(1,size*0.25),n=Math.max(1,Math.ceil(dist/step));
  const r=size/2,r2=r*r;
  for(let i=0;i<=n;i++){
    const x=x0+dx*(i/n),y=y0+dy*(i/n);
    const x0c=Math.max(0,Math.round(x-r)),y0c=Math.max(0,Math.round(y-r));
    const ww=Math.min(W-x0c,Math.round(r*2)),hh=Math.min(H-y0c,Math.round(r*2));
    if(ww<=2||hh<=2)continue;
    try{
      const dab=ctx.getImageData(x0c,y0c,ww,hh);const dd=dab.data;
      // continuous sample: dab-center pixel from data we already hold
      const ccx=Math.round(Math.min(ww-1,Math.max(0,x-x0c))),ccy=Math.round(Math.min(hh-1,Math.max(0,y-y0c)));
      const ci=(ccy*ww+ccx)*4;
      if(dd[ci+3]>=8)_bgSample=[dd[ci],dd[ci+1],dd[ci+2]];
      if(!_bgSample){
        // stroke started on transparency: grab the first opaque pixel in the box
        for(let q=3;q<dd.length;q+=16){if(dd[q]>=8){_bgSample=[dd[q-3],dd[q-2],dd[q-1]];break}}
        if(!_bgSample)continue;
      }
      const sr=_bgSample[0],sg=_bgSample[1],sb=_bgSample[2];
      const bcx=x-x0c,bcy=y-y0c; // brush center in box space
      for(let pyy=0;pyy<hh;pyy++)for(let pxx=0;pxx<ww;pxx++){
        const p=(pyy*ww+pxx)*4;
        const a=dd[p+3];if(a<8)continue;
        // true circular brush: ignore pixels outside the radius (the old
        // code erased the whole square box — corners included)
        const ex=pxx-bcx,ey=pyy-bcy,er2=(ex*ex+ey*ey)/r2;
        if(er2>=1)continue;
        const dr=dd[p]-sr,dg=dd[p+1]-sg,db=dd[p+2]-sb;
        const cd=dr*dr+dg*dg+db*db;
        if(cd>=tol2)continue;
        const cf=cd<=inner2?0:Math.min(1,(cd-inner2)/span);
        let edge=1;
        if(er2>0.5625)edge=1-(er2-0.5625)/0.4375; // full to 0.75r, feather to 0 at r
        dd[p+3]=Math.round(a*cf*edge);
      }
      ctx.putImageData(dab,x0c,y0c);
    }catch(e){}
  }
}
/* Fill that closes small gaps in line art: the lines are thickened by `gap` px so the
   flood can't leak through openings, then the fill is grown back under the lines' edge. */
/* The paint bucket. "All Layers" looks at the finished picture for the edges (lines that are on a layer of their own) and paints on the active layer. */
function fillAt(p,again){
  const t=activeTarget();if(!t)return;const {ctx,canvas,isMask}=t,ox=t.ox||0,oy=t.oy||0,L=C().getActive();
  const col=isMask?(lum(S().fore)>128?{r:255,g:255,b:255}:{r:0,g:0,b:0}):C().hexToRgb(S().fore);
  const all=!!S().fillAll&&!isMask,blank=!all&&!isMask&&!again&&!C().hasSel()&&!C().alphaBounds(canvas,0);
  if(all)fillAll(ctx,col,p,ox,oy);else if((+S().fillGap||0)>0)gapFill(ctx,canvas.width,canvas.height,Math.round(p.x-ox),Math.round(p.y-oy),col,S().fillTol,+S().fillGap,ox,oy);
  else floodFill(ctx,canvas.width,canvas.height,p.x-ox,p.y-oy,col,S().fillTol,ox,oy);
  try{C().rebakePristine()}catch(e){}C().pushHistory('Paint fill');C().render();
  // an empty layer was filled from edge to edge although there are lines on other layers: that is seldom what was meant
  if(blank&&linesElsewhere(L))C().toast('“'+String(L.name).slice(0,30)+'” was empty, so the bucket found no lines on it',7000,['Fill inside the lines',()=>{const h=S().history[S().hIndex];if(h&&h.label==='Paint fill')C().undo();S().fillAll=true;fillAt(p,true);try{window.SupUI.buildOptions()}catch(e){}}]);
}
function linesElsewhere(L){try{const N=64,c=C().mkCanvas(N,N),g=c.getContext('2d',{willReadFrequently:true}),was=L.visible;let d;try{L.visible=false;g.drawImage(C().getFlatCanvas(),0,0,N,N)}finally{L.visible=was}d=g.getImageData(0,0,N,N).data;let lo=[255,255,255,255],hi=[0,0,0,0];for(let i=0;i<d.length;i++){const k=i&3;if(d[i]<lo[k])lo[k]=d[i];if(d[i]>hi[k])hi[k]=d[i]}return hi.some((v,k)=>v-lo[k]>40)}catch(e){return false}}
function fillAll(ctx,fill,p,ox,oy){
  const W=S().docW,H=S().docH,sx=Math.floor(p.x),sy=Math.floor(p.y);if(sx<0||sy<0||sx>=W||sy>=H)return;const f=C().getFlatCanvas().getContext('2d').getImageData(0,0,W,H).data,tol=S().fillTol,N=W*H,s0=(sy*W+sx)*4,r0=f[s0],g0=f[s0+1],b0=f[s0+2],a0=f[s0+3];
  // how different every pixel is from the one that was clicked
  const dif=new Uint8Array(N);for(let i=0,j=0;i<N;i++,j+=4)dif[i]=Math.max(Math.abs(f[j]-r0),Math.abs(f[j+1]-g0),Math.abs(f[j+2]-b0),Math.abs(f[j+3]-a0)>>1);
  const gap=Math.max(0,Math.min(20,Math.round(+S().fillGap||0)));let wall=new Uint8Array(N);for(let i=0;i<N;i++)wall[i]=dif[i]>tol?1:0;
  const grow=(src,r)=>{const t=new Uint8Array(N),o=new Uint8Array(N);for(let y=0;y<H;y++){const row=y*W;let run=-1e9;for(let x=0;x<W;x++){if(src[row+x])run=x;if(x-run<=r)t[row+x]=1}run=1e9;for(let x=W-1;x>=0;x--){if(src[row+x])run=x;if(run-x<=r)t[row+x]=1}}
    for(let x=0;x<W;x++){let run=-1e9;for(let y=0;y<H;y++){if(t[y*W+x])run=y;if(y-run<=r)o[y*W+x]=1}run=1e9;for(let y=H-1;y>=0;y--){if(t[y*W+x])run=y;if(run-y<=r)o[y*W+x]=1}}return o};
  const thick=gap?grow(wall,gap):null,bar=thick&&!thick[sy*W+sx]?thick:wall,flood=(b,seed)=>{const reg=new Uint8Array(N),st=new Int32Array(N);let n=0;for(const q of seed)if(!reg[q]){reg[q]=1;st[n++]=q}while(n){const q=st[--n],x=q%W;if(x>0&&!reg[q-1]&&!b[q-1]){reg[q-1]=1;st[n++]=q-1}if(x<W-1&&!reg[q+1]&&!b[q+1]){reg[q+1]=1;st[n++]=q+1}if(q>=W&&!reg[q-W]&&!b[q-W]){reg[q-W]=1;st[n++]=q-W}if(q<N-W&&!reg[q+W]&&!b[q+W]){reg[q+W]=1;st[n++]=q+W}}return reg};
  let reg=flood(bar,[sy*W+sx]);if(bar===thick){const g=grow(reg,gap);for(let i=0;i<N;i++)reg[i]=g[i]&&!wall[i]?1:0}
  // then on into the soft edge of the lines, as long as it gets darker (or lighter) towards their middle: no light rim stays
  const own=ctx.getImageData(-ox,-oy,W,H).data;let ring=[];for(let i=0;i<N;i++)if(reg[i])ring.push(i);const near=(q)=>{const x=q%W,o=[];if(x>0)o.push(q-1);if(x<W-1)o.push(q+1);if(q>=W)o.push(q-W);if(q<N-W)o.push(q+W);return o};
  for(let k=0;k<8&&ring.length;k++){const next=[];for(const q of ring)for(const z of near(q)){if(reg[z]||!wall[z]||dif[z]+3<dif[q])continue;const j=z*4;if(own[j+3]>200&&Math.max(Math.abs(own[j]-f[j]),Math.abs(own[j+1]-f[j+1]),Math.abs(own[j+2]-f[j+2]))<24)continue;reg[z]=1;next.push(z)}ring=next}
  const c=C().mkCanvas(W,H),g=c.getContext('2d'),im=g.createImageData(W,H),d=im.data;for(let i=0,j=0;i<N;i++,j+=4)if(reg[i]){d[j]=fill.r;d[j+1]=fill.g;d[j+2]=fill.b;d[j+3]=255}g.putImageData(im,0,0);
  if(C().hasSel()){g.globalCompositeOperation='destination-in';g.drawImage(C().selCanvas,0,0)}ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.drawImage(c,-ox,-oy);ctx.restore()}
/* Where a filled area meets a line, the pixels between are a mix of both. They keep their share of the line and get the new
   colour instead of the old one, so no rim of the old colour stays and the line keeps its shape.
   d: picture being filled, o: the picture before, done: 1 where the flood has painted, A: the colour that was clicked, w: strength at a pixel (selection) */
function cleanEdges(d,o,W,H,done,A,fill,w){
  const N=W*H,[tr,tg,tb,ta]=A,clear=ta<128,F=[fill.r,fill.g,fill.b],val=clear?(q)=>o[q*4+3]:(q)=>{const i=q*4;return Math.max(Math.abs(o[i]-tr),Math.abs(o[i+1]-tg),Math.abs(o[i+2]-tb),(ta-o[i+3])/2)};
  const at=new Int32Array(N).fill(-1),list=[],flat=[],from=[];
  const go=(q,v,k,fl)=>{if(done[q]||at[q]>=0)return;const z=val(q);if(z<v-6||(clear&&!z))return;const f=z<=v+1?fl+1:0;if(f>3&&!(clear&&z<250))return;at[q]=list.length;list.push(q);flat.push(f);from.push(k)};
  for(let p=0;p<N;p++){if(!done[p])continue;const x=p%W,v=val(p);if(x>0&&!done[p-1])go(p-1,v,1,0);if(x<W-1&&!done[p+1])go(p+1,v,1,0);if(p>=W&&!done[p-W])go(p-W,v,1,0);if(p<N-W&&!done[p+W])go(p+W,v,1,0)}
  for(let n=0;n<list.length;n++){const q=list[n],k=from[n];if(k>=64)continue;const x=q%W,v=val(q),fl=flat[n];if(clear&&v>=250)continue;if(x>0)go(q-1,v,k+1,fl);if(x<W-1)go(q+1,v,k+1,fl);if(q>=W)go(q-W,v,k+1,fl);if(q<N-W)go(q+W,v,k+1,fl)}
  if(clear){const under=(q)=>{const i=q*4,a=o[i+3]/255,s=w?w(q):1;if(s<=0)return;const A2=a+(1-a)*s;for(let c=0;c<3;c++)d[i+c]=Math.round((o[i+c]*a+F[c]*(1-a)*s)/Math.max(A2,1e-6));d[i+3]=Math.round(A2*255)};
    for(const q of list)under(q);for(let q=0;q<N;q++)if(done[q]&&o[q*4+3]>0)under(q);return}
  // the middle of the line, seen from every pixel of its edge: follow the change of colour to where it ends
  const core=new Int32Array(list.length),cv=new Float32Array(list.length);
  for(let n=list.length-1;n>=0;n--){const q=list[n],x=q%W,v=val(q);let b=q,bv=v;const look=(z)=>{const m=at[z];if(m>n&&val(z)>v&&cv[m]>bv){b=core[m];bv=cv[m]}};if(x>0)look(q-1);if(x<W-1)look(q+1);if(q>=W)look(q-W);if(q<N-W)look(q+W);core[n]=b;cv[n]=bv}
  for(let n=0;n<list.length;n++){const i=list[n]*4,j=core[n]*4,s=w?w(list[n]):1;if(s<=0)continue;const a0=o[i+3];
    if(a0<ta-6&&Math.max(Math.abs(o[i]-tr),Math.abs(o[i+1]-tg),Math.abs(o[i+2]-tb))<40&&a0>0){for(let c=0;c<3;c++)d[i+c]=Math.round(o[i+c]+(F[c]-o[i+c])*s);continue} // the outer edge of a cut-out: same see-through, new colour
    if(o[j+3]<ta-6)continue;const B=[o[j]-tr,o[j+1]-tg,o[j+2]-tb],P=[o[i]-tr,o[i+1]-tg,o[i+2]-tb],L2=B[0]*B[0]+B[1]*B[1]+B[2]*B[2];if(L2<600)continue;
    const k=Math.max(0,Math.min(1,1.06*(P[0]*B[0]+P[1]*B[1]+P[2]*B[2])/L2)),off=Math.hypot(P[0]-B[0]*k,P[1]-B[1]*k,P[2]-B[2]*k);if(off>38||k>0.985)continue;
    for(let c=0;c<3;c++){const v=F[c]*(1-k)+o[j+c]*k;d[i+c]=Math.round(o[i+c]+(v-o[i+c])*s)}}
}
function gapFill(ctx,W,H,sx,sy,fill,tol,gap,ox=0,oy=0){
  if(sx<0||sy<0||sx>=W||sy>=H)return;
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return}
  const d=img.data,si=(sy*W+sx)*4,tr=d[si],tg=d[si+1],tb=d[si+2],ta=d[si+3];
  const N=W*H,bar=new Uint8Array(N);
  for(let i=0,j=0;i<N;i++,j+=4){if(!(Math.abs(d[j]-tr)<=tol&&Math.abs(d[j+1]-tg)<=tol&&Math.abs(d[j+2]-tb)<=tol&&Math.abs(d[j+3]-ta)<=tol*2))bar[i]=1}
  const r=Math.max(1,Math.min(20,Math.round(gap)));
  // dilate barrier with a square of radius r (separable max filter)
  const dil=(src)=>{const t=new Uint8Array(N),o=new Uint8Array(N);
    for(let y=0;y<H;y++){let run=-1e9;const row=y*W;for(let x=0;x<W;x++){if(src[row+x])run=x;if(x-run<=r)t[row+x]=1}run=1e9;for(let x=W-1;x>=0;x--){if(src[row+x])run=x;if(run-x<=r)t[row+x]=1}}
    for(let x=0;x<W;x++){let run=-1e9;for(let y=0;y<H;y++){if(t[y*W+x])run=y;if(y-run<=r)o[y*W+x]=1}run=1e9;for(let y=H-1;y>=0;y--){if(t[y*W+x])run=y;if(run-y<=r)o[y*W+x]=1}}
    return o};
  const thick=dil(bar);
  if(thick[sy*W+sx]){floodFill(ctx,W,H,sx,sy,fill,tol,ox,oy);return}
  const reg=new Uint8Array(N),st=[sy*W+sx];reg[st[0]]=1;
  while(st.length){const p=st.pop(),x=p%W,y=(p-x)/W;
    if(x>0&&!reg[p-1]&&!thick[p-1]){reg[p-1]=1;st.push(p-1)}if(x<W-1&&!reg[p+1]&&!thick[p+1]){reg[p+1]=1;st.push(p+1)}
    if(y>0&&!reg[p-W]&&!thick[p-W]){reg[p-W]=1;st.push(p-W)}if(y<H-1&&!reg[p+W]&&!thick[p+W]){reg[p+W]=1;st.push(p+W)}}
  // grow the region back by r (plus 1 to tuck under anti-aliased line edges), never into the real lines' cores
  const grown=dil(reg),tidy=S().fillClean!==false,o0=tidy?d.slice():null;
  if(tidy){for(let i=0;i<N;i++)grown[i]=grown[i]&&!bar[i]?1:0} // the soft edges come after, one by one
  let sel=null;try{if(C().hasSel()){const sc=C().selCanvas,t=document.createElement('canvas');t.width=W;t.height=H;t.getContext('2d').drawImage(sc,-ox,-oy);sel=t.getContext('2d').getImageData(0,0,W,H).data}}catch(e){}
  for(let i=0,j=0;i<N;i++,j+=4){
    if(!grown[i])continue;
    let a=255;if(bar[i]){const lineA=d[j+3];if(lineA>200&&!reg[i]){continue}}
    if(sel){a=Math.round(a*sel[j+3]/255);if(!a)continue}
    const k=a/255,ik=1-k;
    if(bar[i]){ // under a soft line edge: put the fill behind the line's colour
      const la=d[j+3]/255;const outA=la+(1-la)*k;
      d[j]=Math.round((d[j]*la+fill.r*k*(1-la))/Math.max(outA,1e-6));d[j+1]=Math.round((d[j+1]*la+fill.g*k*(1-la))/Math.max(outA,1e-6));d[j+2]=Math.round((d[j+2]*la+fill.b*k*(1-la))/Math.max(outA,1e-6));d[j+3]=Math.round(outA*255);
    }else{d[j]=Math.round(d[j]*ik+fill.r*k);d[j+1]=Math.round(d[j+1]*ik+fill.g*k);d[j+2]=Math.round(d[j+2]*ik+fill.b*k);d[j+3]=Math.max(d[j+3],a)}
  }
  if(tidy)try{const sel2=sel;cleanEdges(d,o0,W,H,grown,[tr,tg,tb,ta],fill,sel2?(q)=>sel2[q*4+3]/255:null)}catch(e){console.warn(e)}
  ctx.putImageData(img,0,0);
}
function floodFill(ctx,W,H,sx,sy,fill,tol,ox=0,oy=0){
  sx|=0;sy|=0;if(sx<0||sy<0||sx>=W||sy>=H)return;
  let img;try{img=ctx.getImageData(0,0,W,H)}catch(e){return}
  const d=img.data;const si=(sy*W+sx)*4;const tr=d[si],tg=d[si+1],tb=d[si+2],ta=d[si+3];
  const fr=fill.r,fg=fill.g,fb=fill.b,tidy=S().fillClean!==false;
  if(Math.abs(tr-fr)<=1&&Math.abs(tg-fg)<=1&&Math.abs(tb-fb)<=1&&ta===255)return;
  const match=(i)=>Math.abs(d[i]-tr)<=tol&&Math.abs(d[i+1]-tg)<=tol&&Math.abs(d[i+2]-tb)<=tol&&Math.abs(d[i+3]-ta)<=tol*2;
  const orig=d.slice(); // frozen pre-fill colors: the gap-seal gradient test
  // must read originals — painted fill color would fake a gradient and let
  // the seal chase itself through the boundary line.
  const seen=new Uint8Array(W*H);const filled=new Uint8Array(W*H);
  const startP=sx+sy*W;seen[startP]=1; // mark-on-push: every pixel enters the
  const st=[startP]; // stack at most once, so it can never exceed W*H entries
  const selOn=(()=>{try{return C().hasSel()}catch(e){return false}})();
  let selA=null,selW=0,selH=0;if(selOn){try{const sc=C().selCanvas;selW=sc.width;selH=sc.height;selA=sc.getContext('2d').getImageData(0,0,selW,selH).data}catch(e){}}
  const selAt=(x,y)=>{const dx=x+ox,dy=y+oy;if(dx<0||dy<0||dx>=selW||dy>=selH)return 0;return selA[(dy*selW+dx)*4+3]};
  const tryPush=(q)=>{if(!seen[q]){seen[q]=1;st.push(q)}};
  while(st.length){const p=st.pop();const x=p%W,y=(p/W)|0;const i=p*4;
    if(!match(i))continue;
    if(selA&&selAt(x,y)<128)continue;
    d[i]=fr;d[i+1]=fg;d[i+2]=fb;d[i+3]=tidy&&ta>=128?Math.max(orig[i+3],ta>=250&&orig[i+3]>=250?255:0):255;filled[p]=1;
    if(x>0)tryPush(p-1);if(x<W-1)tryPush(p+1);if(y>0)tryPush(p-W);if(y<H-1)tryPush(p+W);
  }
  if(tidy){try{cleanEdges(d,orig,W,H,filled,[tr,tg,tb,ta],fill,selA?(q)=>selAt(q%W,(q/W)|0)/255:null)}catch(e){console.warn(e)}ctx.putImageData(img,0,0);return}
  // ramp-soak pass: soft shading / wide anti-aliased ramps can run 10+ px
  // from the strict-fill boundary to the line core, but the old fringe pass
  // stopped after a fixed 5 rings — and the old gap-seal skipped everything
  // still near seed color — leaving a dead zone: an unfilled halo band between
  // the fill and the line art (the white fringe in coloring-page art, or a
  // shading seam mid-region on soft-shaded images like the OC). Soak the whole
  // ramp with a BRIDGE rule: BFS outward from the filled region through
  // traversable pixels (within edgeTol of the seed AND alpha-compatible with
  // it), then paint exactly the chains that reach a barrier pixel (line core,
  // outside, alpha-incompatible art). A flat-but-enclosed ramp fills because
  // it bridges fill→barrier; flat open areas and gap leaks paint nothing
  // because their walks never touch a barrier within RAMP_DEPTH (depth is a
  // backstop, the barrier requirement is the real bound — 64px covers the
  // widest soft ramps while staying far tighter than the strict flood, which
  // crosses matching gaps with no depth limit at all). Uniform cores have
  // no traversable slope... they ARE the barrier, so strong outlines are
  // never crossed. Semi-transparent art is a barrier when the seed is opaque
  // (sprite AA edges are never walked nor painted when the seed is opaque —
  // the sprite silhouette stays bit-identical); when the seed itself is
  // transparent (filling the background around art) the walk climbs the
  // seed→boundary ramp monotonically (each step's oD within SLACK below its
  // parent's) and stops at the first real descent — the line core is a VALLEY
  // along the walk (bright rim, then dark core, then bright interior), so the
  // descent into it halts the walk while flat/painterly wobble (within SLACK)
  // is crossed. The committed chain therefore ends at the rim peak hugging
  // the core: flush fill, core intact, open soft edges (no descent into a
  // core within reach) left untouched. Opaque seeds keep the barrier-reach
  // rule (no ascent requirement — interior shading is rarely monotonic).
  // Every test reads the frozen `orig` snapshot — painted fill color must
  // never fake a gradient and let the soak chase itself.
  try{
    const RAMP_DEPTH=64,SLACK=32;
    const edgeTol=Math.min(255,tol+96),alphaGate=Math.min(510,tol*2);
    const seedTransparent=ta<128;
    const oDiff=(i)=>Math.max(Math.abs(orig[i]-tr),Math.abs(orig[i+1]-tg),Math.abs(orig[i+2]-tb));
    // Transparent seeds walk on color alone (background transparency and the
    // line's own semi AA must both be traversable so the bridge can reach the
    // rim peak); opaque seeds additionally require alpha compatibility (keeps
    // the region's own soft silhouette out of the walk).
    const walkColor=(q)=>{const i=q*4;return oDiff(i)<=edgeTol&&(seedTransparent||Math.abs(orig[i+3]-ta)<=alphaGate)};
    // Ascent-gated step (transparent seeds only): may not descend more than
    // SLACK below the parent pixel's oD — stalls at line-core valleys, crosses
    // painterly wobble. Opaque seeds use the plain color gate.
    const okStep=(q,fromOD)=>{if(!walkColor(q))return false;return !seedTransparent||oDiff(q*4)>=fromOD-SLACK};
    const paintRamp=(q,i)=>{d[i]=fr;d[i+1]=fg;d[i+2]=fb;d[i+3]=255};
    const parent=new Int32Array(W*H).fill(-1);
    const seenB=new Uint8Array(W*H);
    let frontier=[];
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const p=y*W+x;if(filled[p]===0)continue;
      const pod=oDiff(p*4);
      if(x>0&&filled[p-1]===0&&!seenB[p-1]&&okStep(p-1,pod)){seenB[p-1]=1;parent[p-1]=p;frontier.push(p-1)}
      if(x<W-1&&filled[p+1]===0&&!seenB[p+1]&&okStep(p+1,pod)){seenB[p+1]=1;parent[p+1]=p;frontier.push(p+1)}
      if(y>0&&filled[p-W]===0&&!seenB[p-W]&&okStep(p-W,pod)){seenB[p-W]=1;parent[p-W]=p;frontier.push(p-W)}
      if(y<H-1&&filled[p+W]===0&&!seenB[p+W]&&okStep(p+W,pod)){seenB[p+W]=1;parent[p+W]=p;frontier.push(p+W)}
    }
    const ends=[];
    for(let k=1;k<=RAMP_DEPTH&&frontier.length;k++){
      const next=[];
      for(const q of frontier){
        const i=q*4,x=q%W,y=(q/W)|0;
        if(selA&&selAt(x,y)<128)continue;
        const qod=oDiff(i);
        // barrier-touching end of a bridge? (any 4-neighbor that is not
        // filled and fails the ascent-gated step — line core (descent into
        // the valley), outside, or incompatible art)
        let end=false;
        if(x>0&&filled[q-1]===0&&!okStep(q-1,qod))end=true;
        else if(x<W-1&&filled[q+1]===0&&!okStep(q+1,qod))end=true;
        else if(y>0&&filled[q-W]===0&&!okStep(q-W,qod))end=true;
        else if(y<H-1&&filled[q+W]===0&&!okStep(q+W,qod))end=true;
        if(end){ends.push(q);continue}
        if(x>0&&filled[q-1]===0&&!seenB[q-1]&&okStep(q-1,qod)){seenB[q-1]=1;parent[q-1]=q;next.push(q-1)}
        if(x<W-1&&filled[q+1]===0&&!seenB[q+1]&&okStep(q+1,qod)){seenB[q+1]=1;parent[q+1]=q;next.push(q+1)}
        if(y>0&&filled[q-W]===0&&!seenB[q-W]&&okStep(q-W,qod)){seenB[q-W]=1;parent[q-W]=q;next.push(q-W)}
        if(y<H-1&&filled[q+W]===0&&!seenB[q+W]&&okStep(q+W,qod)){seenB[q+W]=1;parent[q+W]=q;next.push(q+W)}
      }
      frontier=next;
    }
    for(const e of ends){
      let q=e,guard=0;
      while(q>=0&&filled[q]===0&&guard++<RAMP_DEPTH+2){
        paintRamp(q,q*4);filled[q]=2; // 2 = soak-painted
        q=parent[q];
      }
    }
  }catch(e){}
  // NOTE (user request, Nov 2026): no edge-blend pass here on purpose.
  // Fill is strict flood + the bridge-rule ramp-soak above only, so outer
  // glow / fringe around line art is left bit-identical for manual cleanup.
  // (An edge-blend was tried — it ate interiors on transparent seeds — and
  // was removed again at the user's request.)
  ctx.putImageData(img,0,0);
}

let drawing=null, strokePts=[], panning=null;

// ---- selection move (Move tool drags selected pixels, Photoshop-style) ----
let moveSel=null; // {layerId, backup, src, selBackup, selPathBackup, dx, dy, moved}
function selAlphaAt(ix,iy){
  try{
    const sc=C().selCanvas;
    if(ix<0||iy<0||ix>=sc.width||iy>=sc.height)return 0;
    return sc.getContext('2d',{willReadFrequently:true}).getImageData(ix,iy,1,1).data[3];
  }catch(e){return 0}
}
let overSel=false;
function pointInSel(p){
  try{
    if(!C().hasSel())return false;
    if(p.x<0||p.y<0||p.x>=S().docW||p.y>=S().docH)return false;
    const sp=S().selPath;
    if(sp&&(sp.kind==='rect'||sp.kind==='ellipse')&&isFinite(sp.x)){
      const x0=Math.min(sp.x,sp.x+sp.w),x1=Math.max(sp.x,sp.x+sp.w);
      const y0=Math.min(sp.y,sp.y+sp.h),y1=Math.max(sp.y,sp.y+sp.h);
      if(p.x>=x0&&p.x<=x1&&p.y>=y0&&p.y<=y1){
        if(sp.kind==='ellipse'){
          const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=Math.abs(x1-x0)/2,ry=Math.abs(y1-y0)/2;
          if(rx<1||ry<1)return true;
          const nx=(p.x-cx)/rx,ny=(p.y-cy)/ry;
          if(nx*nx+ny*ny>1)return false;
        }
        // solid rect/ellipse interior: check the mask alpha (feather edge aware)
        return selAlphaAt(Math.round(p.x),Math.round(p.y))>8;
      }
      return false;
    }
    return selAlphaAt(Math.round(p.x),Math.round(p.y))>8;
  }catch(e){return false}
}
function shiftSelPath(dx,dy){
  try{
    const bp=S().selPath;
    if(!bp)return;
    if(bp.kind==='rect'||bp.kind==='ellipse'){S().selPath={...bp,x:bp.x+dx,y:bp.y+dy}}
    else if(bp.kind==='poly'&&bp.pts){S().selPath={kind:'poly',pts:bp.pts.map(q=>({x:q.x+dx,y:q.y+dy}))}}
    else{S().selPath={kind:'mask'}}
  }catch(e){}
}
// single-step selection nudge (arrow keys). Returns true when it handled the key.
function nudgeSelection(dx,dy){
  try{
    const L=C().getActive();
    if(!L||L.locked)return false;
    if(C().isGroup&&C().isGroup(L))return false;
    if(S().paintingTarget==='mask')return false;
    if(!C().hasSel())return false;
    try{if(C().expandLayerToDoc)C().expandLayerToDoc(L)}catch(e){}
    const src=C().mkCanvas(S().docW,S().docH);
    const sg=src.getContext('2d');
    sg.drawImage(L.canvas,L.x||0,L.y||0);
    sg.save();sg.globalCompositeOperation='destination-in';sg.drawImage(C().selCanvas,0,0);sg.restore();
    let pm=null;try{pm=window.SupXForm&&window.SupXForm.punchFor&&window.SupXForm.punchFor()}catch(e){}
    {const g=L.canvas.getContext('2d');g.save();g.globalCompositeOperation='destination-out';g.drawImage(pm||C().selCanvas,-(L.x||0),-(L.y||0));g.restore()}
    const b=C().selBounds();if(b)C().growTo(L,b.x+dx,b.y+dy,b.x+b.w+dx,b.y+b.h+dy);
    {const g=L.canvas.getContext('2d');g.save();g.drawImage(src,dx-(L.x||0),dy-(L.y||0));g.restore()}
    try{
      const sc=C().selCanvas,sctx=sc.getContext('2d');
      const tmp=C().cloneCanvas(sc);
      sctx.save();sctx.setTransform(1,0,0,1,0,0);sctx.clearRect(0,0,sc.width,sc.height);sctx.drawImage(tmp,dx,dy);sctx.restore();
      shiftSelPath(dx,dy);
    }catch(e){}
    try{C().rebakePristine(L)}catch(e){}
    try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
    return true;
  }catch(e){return false}
}

/* What a paint tool works on: the layer's pixels, or its mask when that is targeted (always, for adjustment layers).
   Hidden or locked layers are left alone. */
let grown=null; // the layer as it was before this stroke made it cover the page
function activeTarget(){
  if(S().quick)return {canvas:S().quick.cv,ctx:S().quick.cv.getContext('2d',{willReadFrequently:true}),isMask:true,quick:true,ox:0,oy:0,layer:C().getActive()||{id:0}};
  const L=C().getActive();if(!L||lockedOf(L)||!shown(L))return null;
  if(L.adj&&S().paintingTarget!=='mask'){if(!L.mask)return null;S().paintingTarget='mask'}
  // folders hold no pixels — only their (doc-space) mask is paintable
  if(C().isGroup(L)&&S().paintingTarget!=='mask')return null;
  if(S().paintingTarget==='mask'){if(!L.mask)C().ensureMask();return {canvas:L.mask,ctx:L.mask.getContext('2d',{willReadFrequently:true}),isMask:true,ox:0,oy:0,layer:L}}
  if(S().paintingTarget==='fmask'&&L.fmask)return {canvas:L.fmask,ctx:L.fmask.getContext('2d',{willReadFrequently:true}),isMask:true,fm:true,ox:0,oy:0,layer:L};
  // Painting is board-wide: a placed (smaller/offset) layer must grow to the
  // full doc before the first dab, otherwise the canvas edge clips the stroke.
  const was={canvas:L.canvas,x:L.x,y:L.y,rot:L.rot,pristine:L.pristine,s3dDepth:L.s3dDepth};if(L.frame)was.frame=Object.assign({},L.frame);
  try{if(C().expandLayerToDoc(L)&&!grown)grown={L,was}}catch(e){}
  return {canvas:L.canvas,ctx:L.canvas.getContext('2d',{willReadFrequently:true}),isMask:false,ox:L.x||0,oy:L.y||0,layer:L};
}
function chain(L){const out=[];const w=(arr,up)=>{for(const q of arr){if(q===L){out.push(q,...up);return true}if(C().isGroup(q)&&w(q.children||[],[q,...up]))return true}return false};w(S().layers,[]);return out.length?out:[L]}
function shown(L){return chain(L).every(q=>q.visible!==false)}
function lockedOf(L){return chain(L).find(q=>q.locked)||null}
// says why a tool can't work here, once per press
function leafOrToast(action){
  if(S().quick)return C().getActive()||{id:0,name:'Quick Mask'};
  const L=C().getActive(),what=action||'Painting',T=(m)=>{C().toast(m);return null},nm=(q)=>'“'+String(q.name||'Layer').slice(0,40)+'”';if(!L)return T('Pick a layer first');
  const lk=lockedOf(L);if(lk)return T(nm(lk)+' is locked — click its lock to edit it');
  if(!shown(L)){const h=chain(L).find(q=>q.visible===false);return T(nm(h)+' is hidden — show it first')}
  if(L.adj){if(!L.mask){try{window.SupAdjust.whiteMask(L)}catch(e){}}S().paintingTarget='mask'}
  if(C().isGroup(L)&&S().paintingTarget!=='mask')return T(what+' works on layers — select a layer inside the folder');
  return L;
}
function groupActive(){try{const L=C().getActive();return (L&&C().isGroup&&C().isGroup(L))?L:null}catch(e){return null}}
/* ---------- stroke engine for brush + eraser ----------
   Dabs go into a stroke buffer at `flow`; the layer shows base + buffer×opacity.
   So overlapping dabs never exceed the chosen opacity (no beads at joints), and
   points are smoothed into curves with even dab spacing carried across moves.
   A selection limits the stroke (soft edges fade it); the clone stamp paints a picture instead of a colour. */
function strokeBegin(d,p,opts){
  const t=activeTarget();if(!t)return false;
  const cv=t.canvas,W=cv.width,H=cv.height;
  const base=C().baseOf(cv),buf=C().mkCanvas(W,H);
  let color=opts.color;if(t.isMask){color=lum(opts.color)>128?'#ffffff':'#000000'}
  d.st={t,cv,base,buf,bx:buf.getContext('2d'),ctx:cv.getContext('2d'),opts,color,sel:C().hasSel()?C().snapCanvas(C().selCanvas):null,src:opts.src||null,
    ox:t.ox||0,oy:t.oy||0,pts:[],carry:0,last:null,dirty:null,
    step:Math.max(0.5,opts.size*Math.max(1,Math.min(1000,opts.spacing??12))/100)};
  // on a plane of the Perspective tool the dabs lie flat on it, and end at its edge
  try{const Q=window.SupPersp&&window.SupPersp.under(p);if(Q){const st=d.st,b=st.bx;st.pl=Q;if(Q.clip){b.beginPath();Q.clip.forEach((c,i)=>b[i?'lineTo':'moveTo'](c[0]-st.ox,c[1]-st.oy));b.closePath();b.clip()}}}catch(e){console.warn(e)}
  try{C().beginStrokeCache&&C().beginStrokeCache()}catch(e){}
  strokeAdd(d,p);strokeFlush(d);
  return true;
}
function stDirty(st,x,y,r){
  r=(r||st.opts.size/2)+3;
  const a=[Math.floor(x-r),Math.floor(y-r),Math.ceil(x+r),Math.ceil(y+r)];
  {const B=st.all||(st.all=a.slice());B[0]=Math.min(B[0],a[0]);B[1]=Math.min(B[1],a[1]);B[2]=Math.max(B[2],a[2]);B[3]=Math.max(B[3],a[3])}
  if(!st.dirty)st.dirty=a;else{const D=st.dirty;D[0]=Math.min(D[0],a[0]);D[1]=Math.min(D[1],a[1]);D[2]=Math.max(D[2],a[2]);D[3]=Math.max(D[3],a[3])}
}
function stDab(st,x,y,dir){
  // pressure (pen) scales size a little and flow fully
  const pr=st.pressure==null?1:st.pressure,O=st.opts,D=O.dyn,pic=O.tip&&O.tip!=='round'&&(O.tip==='custom'||O.tip.startsWith('t:'));
  const size=O.size*(st.penSize?(0.35+0.65*pr):1),a=(O.flow/100)*(st.penSize?pr:1),rnd=Math.random;
  const put=(cx,cy,sz,al,col,ang,flat)=>{const pts=window.SupBrushX?window.SupBrushX.points(cx+st.ox,cy+st.oy):[[cx+st.ox,cy+st.oy]];for(const [px,py] of pts){if(st.pl){const j=st.pl.jac(px,py),b=st.bx;if(!j)continue;const m=Math.max(Math.hypot(j[0],j[1]),Math.hypot(j[2],j[3]));if(!(m<20))continue;b.save();b.transform(j[0],j[1],j[2],j[3],px-st.ox,py-st.oy);stamp(b,0,0,sz,O.hard,col,al,O.tip,ang,flat);b.restore();stDirty(st,px-st.ox,py-st.oy,sz*(pic?0.72:0.5)*m);continue}
    stamp(st.bx,px-st.ox,py-st.oy,sz,O.hard,col,al,O.tip,ang,flat);stDirty(st,px-st.ox,py-st.oy,sz*(pic?0.72:0.5))}};
  if(!D){put(x,y,size,a,st.color,0,1);return}
  const n=Math.max(1,Math.min(16,D.count|0||1)),flat=(D.round==null?100:D.round)/100;
  for(let i=0;i<n;i++){
    const sz=Math.max(1,size*(1-rnd()*(D.size||0)/100)),off=(D.scatter||0)/100*size,t=(dir||0)+Math.PI/2,u=(rnd()*2-1)*off,v=D.both?(rnd()*2-1)*off:0;
    const ang=(D.ang||0)*Math.PI/180+(D.follow?dir||0:0)+(rnd()*2-1)*Math.PI*(D.angle||0)/100;
    put(x+Math.cos(t)*u+Math.cos(dir||0)*v,y+Math.sin(t)*u+Math.sin(dir||0)*v,sz,a*(1-rnd()*(D.op||0)/100),D.hue&&!st.t.isMask?hueJit(st.color,D.hue):st.color,pic||flat<1?ang:0,flat)}
}
// one of 24 neighbouring hues, so the prepared dabs can be used again
const hueC=new Map();function hueJit(hex,amt){const k=Math.round((Math.random()*2-1)*12),key=hex+amt+'|'+k;let c=hueC.get(key);if(!c){const q=C().hexToRgb(hex),v=C().rgbToHsv(q.r,q.g,q.b),r=C().hsvToRgb((v.h+k/12*180*amt/100+360)%360,Math.max(v.s,v.v<0.02?0:0.0001),Math.max(0,Math.min(1,v.v*(1+k/12*0.15*amt/100))));c=C().rgbToHex(r.r,r.g,r.b);if(hueC.size>600)hueC.clear();hueC.set(key,c)}return c}
// walk a polyline placing dabs every st.step px, carrying leftover distance
function stWalk(st,pts){
  for(let i=1;i<pts.length;i++){
    const a=pts[i-1],b=pts[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
    if(len<1e-6)continue;
    const step=st.pl?Math.max(0.5,st.step*st.pl.k(a.x+st.ox,a.y+st.oy)):st.step; // farther away the dabs are smaller and closer together
    let pos=Math.max(0,step-st.carry);
    const dir=Math.atan2(dy,dx);while(pos<=len){stDab(st,a.x+dx*pos/len,a.y+dy*pos/len,dir);pos+=step}
    st.carry=len-(pos-step);
  }
}
// quadratic curve from m0 through control c to m1, flattened finely
function stCurve(st,m0,c,m1){
  const est=Math.hypot(c.x-m0.x,c.y-m0.y)+Math.hypot(m1.x-c.x,m1.y-c.y);
  const n=Math.max(2,Math.min(200,Math.ceil(est/Math.max(0.75,st.step/3))));
  const out=[m0];
  for(let i=1;i<=n;i++){const t=i/n,u=1-t;out.push({x:u*u*m0.x+2*u*t*c.x+t*t*m1.x,y:u*u*m0.y+2*u*t*c.y+t*t*m1.y})}
  stWalk(st,out);
}
function strokeAdd(d,p){
  const st=d.st;if(!st)return;
  const q={x:p.x-st.ox,y:p.y-st.oy};
  if(p.pressure!=null&&p.pointerType==='pen'){st.pressure=p.pressure;st.penSize=true}
  const P=st.pts;
  if(!P.length){P.push(q);stDab(st,q.x,q.y);st.carry=0;return}
  const prev=P[P.length-1];
  if(Math.hypot(q.x-prev.x,q.y-prev.y)<0.4)return;
  P.push(q);
  if(P.length===2){ // straight from the first point to the first midpoint
    const m={x:(P[0].x+P[1].x)/2,y:(P[0].y+P[1].y)/2};stWalk(st,[P[0],m]);return}
  const n=P.length,a=P[n-3],b=P[n-2],c=P[n-1];
  stCurve(st,{x:(a.x+b.x)/2,y:(a.y+b.y)/2},b,{x:(b.x+c.x)/2,y:(b.y+c.y)/2});
  if(P.length>4)P.splice(0,P.length-3);
}
function strokeFinish(d){ // run the tail from the last midpoint to the last point
  const st=d.st;if(!st)return;const P=st.pts;
  if(P.length>=2){const b=P[P.length-2],c=P[P.length-1];stWalk(st,[{x:(b.x+c.x)/2,y:(b.y+c.y)/2},c])}
  strokeFlush(d);
}
function strokeFlush(d){
  const st=d.st;if(!st||!st.dirty)return;
  const W=st.cv.width,H=st.cv.height,D=st.dirty;st.dirty=null;
  const x0=Math.max(0,D[0]),y0=Math.max(0,D[1]),x1=Math.min(W,D[2]),y1=Math.min(H,D[3]);
  const w=x1-x0,h=y1-y0;if(w<=0||h<=0)return;
  const ctx=st.ctx,v0=st.cv._v|0,V0=C().verOf(st.cv);ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;ctx.clearRect(x0,y0,w,h);ctx.drawImage(st.base,x0,y0,w,h,x0,y0,w,h);
  const bl=st.opts.blend||'source-over',own=!st.t.isMask;ctx.globalCompositeOperation=st.opts.eraser||own&&bl==='clear'?'destination-out':own&&bl==='behind'?'destination-over':own&&bl!=='clear'&&bl!=='behind'?bl:'source-over';
  ctx.globalAlpha=Math.max(0,Math.min(1,st.opts.opacity/100));
  const gr=st.opts.tip&&window.SupBrushX&&window.SupBrushX.grain?window.SupBrushX.grain(st.opts.tip):null;
  if(gr||st.sel||st.src||st.opts.over){ // limit the stroke to the paper grain (anchored to the document) and to the selection
    if(!st.gt||st.gt.width<w||st.gt.height<h){const q=st.gt;st.gt=document.createElement('canvas');st.gt.width=Math.max(w,q?q.width:0);st.gt.height=Math.max(h,q?q.height:0)}
    const tg=st.gt.getContext('2d');tg.setTransform(1,0,0,1,0,0);tg.globalCompositeOperation='copy';tg.drawImage(st.buf,x0,y0,w,h,0,0,w,h);
    if(st.src&&!st.opts.replace){tg.globalCompositeOperation='source-in';tg.drawImage(st.src.c,st.src.dx-x0,st.src.dy-y0)}
    if(gr){if(!st.pat)st.pat=tg.createPattern(gr,'repeat');tg.globalCompositeOperation='destination-in';tg.translate(-x0-st.ox,-y0-st.oy);tg.fillStyle=st.pat;tg.fillRect(x0+st.ox,y0+st.oy,w,h);tg.setTransform(1,0,0,1,0,0)}
    if(st.sel){tg.globalCompositeOperation='destination-in';tg.drawImage(st.sel,-x0-st.ox,-y0-st.oy)}
    if(st.opts.over){tg.globalCompositeOperation='destination-in';tg.drawImage(st.opts.like?likeMask(st,x0,y0,w,h):st.base,st.opts.like?0:-x0,st.opts.like?0:-y0)} // only on what is there, and only on like colours
    if(st.opts.replace){ // the picture from before takes the place of this one, see-through parts too
      if(!st.gs||st.gs.width<w||st.gs.height<h){st.gs=document.createElement('canvas');st.gs.width=st.gt.width;st.gs.height=st.gt.height}
      const sg=st.gs.getContext('2d');sg.globalCompositeOperation='copy';sg.drawImage(st.gt,0,0,w,h,0,0,w,h);sg.globalCompositeOperation='source-in';sg.drawImage(st.src.c,st.src.dx-x0,st.src.dy-y0);
      ctx.globalCompositeOperation='destination-out';ctx.drawImage(st.gt,0,0,w,h,x0,y0,w,h);ctx.globalCompositeOperation='lighter';ctx.drawImage(st.gs,0,0,w,h,x0,y0,w,h);
    }else ctx.drawImage(st.gt,0,0,w,h,x0,y0,w,h);
  }else ctx.drawImage(st.buf,x0,y0,w,h,x0,y0,w,h);
  ctx.restore();C().touched(st.cv,V0,x0,y0,x1,y1);
  if(st.t.isMask&&!st.t.quick)try{(st.t.fm?C().fmPatch:C().maskPatch)(st.t.layer,x0,y0,w,h,v0)}catch(e){}
}
// where the layer had colours like the one the stroke began on (worked out in squares as the brush reaches them)
function likeMask(st,x0,y0,w,h){
  const L=st.opts.like,N=128,W=st.cv.width,H=st.cv.height;if(!st.lk){st.lk=C().mkCanvas(W,H);st.lg=st.lk.getContext('2d');st.ld=new Set();st.lb=st.base.getContext('2d',{willReadFrequently:true})}
  for(let ty=Math.floor(y0/N);ty*N<y0+h;ty++)for(let tx=Math.floor(x0/N);tx*N<x0+w;tx++){const k=ty*4096+tx;if(st.ld.has(k))continue;st.ld.add(k);const X=tx*N,Y=ty*N,a=Math.min(N,W-X),b=Math.min(N,H-Y);if(a<=0||b<=0)continue;const im=st.lb.getImageData(X,Y,a,b),d=im.data,t=8+L.tol*2.2;
    for(let i=0;i<d.length;i+=4){const v=Math.hypot((d[i]-L.r)*.9,(d[i+1]-L.g)*1.2,(d[i+2]-L.b)*.7),q=v<=t?1:v>=t*1.5?0:1-(v-t)/(t*.5);d[i+3]=d[i+3]*q}st.lg.putImageData(im,X,Y)}
  const c=st.lc&&st.lc.width>=w&&st.lc.height>=h?st.lc:(st.lc=C().mkCanvas(Math.max(w,st.lc?st.lc.width:0),Math.max(h,st.lc?st.lc.height:0))),g=c.getContext('2d');g.globalCompositeOperation='copy';g.drawImage(st.lk,-x0,-y0);return c;
}
/* Blur, smudge and the background eraser change the pixels directly. A copy from the start of the stroke lets Esc undo
   it, and with a selection everything outside is put back after every step (soft edges fade). */
let guard=null;
function guardBegin(){
  const T=activeTarget();guard=null;if(!T)return false;C().clean(T.canvas);
  guard={T,cv:T.canvas,v:C().verOf(T.canvas),base:C().baseOf(T.canvas),sel:C().hasSel()?C().snapCanvas(C().selCanvas):null};
  try{C().beginStrokeCache()}catch(e){}return true;
}
function guardStep(x0,y0,x1,y1,size){
  const G=guard;if(!G)return;const ox=G.T.ox,oy=G.T.oy,r=size/2+3,X=Math.max(0,Math.floor(Math.min(x0,x1)-r-ox)),Y=Math.max(0,Math.floor(Math.min(y0,y1)-r-oy)),W=Math.min(G.cv.width,Math.ceil(Math.max(x0,x1)+r-ox))-X,H=Math.min(G.cv.height,Math.ceil(Math.max(y0,y1)+r-oy))-Y,done=()=>{C().touched(G.cv,G.v,X,Y,X+Math.max(0,W),Y+Math.max(0,H));G.v=C().verOf(G.cv)};if(W<=0||H<=0||!G.sel)return done();
  const t=G.t&&G.t.width>=W&&G.t.height>=H?G.t:(G.t=C().mkCanvas(Math.max(W,G.t?G.t.width:0),Math.max(H,G.t?G.t.height:0))),q=t.getContext('2d');
  q.globalCompositeOperation='copy';q.drawImage(G.cv,X,Y,W,H,0,0,W,H);q.globalCompositeOperation='destination-in';q.drawImage(G.sel,-X-ox,-Y-oy);
  const g=G.cv.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.beginPath();g.rect(X,Y,W,H);g.clip();g.globalAlpha=1;g.clearRect(X,Y,W,H);g.drawImage(G.base,X,Y,W,H,X,Y,W,H);g.globalCompositeOperation='destination-out';g.drawImage(G.sel,-ox,-oy);g.globalCompositeOperation='lighter';g.drawImage(t,0,0,W,H,X,Y,W,H);g.restore();done();
}
// Esc, a second finger or a lost pointer: the stroke never happened
function dropStroke(d){
  if(!d)return false;const put=(cv,base)=>{const g=cv.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='copy';g.drawImage(base,0,0);g.restore();C().unchanged(cv,base)};
  if(d.st){put(d.st.cv,d.st.base);d.st=null}else if(d.kind==='paint'&&guard)put(guard.cv,guard.base);
  if(d.kind==='move'){const L=C().findItem(d.id);if(L){L.x=d.ox;L.y=d.oy;delete L._md;delete L._fd}}
  if(d.kind==='moveGroup')for(const o of d.leaves){o.L.x=o.ox;o.L.y=o.oy;delete o.L._md;delete o.L._fd}
  if(d.kind==='patch')window.SupHeal.patchCancel();
  if(d.kind==='rotate'&&d.ses)d.ses.cancel();
  if(grown){Object.assign(grown.L,grown.was);grown=null}
  guard=null;smudgePick=null;try{C().endStrokeCache()}catch(e){}return true;
}
// the same stroke again along another path (a shape that was made perfect)
function strokeRedraw(d,pts){
  const st=d.st;if(!st||pts.length<2)return;const A=st.all;
  if(A){st.bx.save();st.bx.setTransform(1,0,0,1,0,0);st.bx.clearRect(A[0]-2,A[1]-2,A[2]-A[0]+4,A[3]-A[1]+4);st.bx.restore();st.dirty=A.slice()}
  st.all=null;st.pts=[];st.carry=0;const P=pts.map(p=>({x:p[0]-st.ox,y:p[1]-st.oy}));stDab(st,P[0].x,P[0].y,Math.atan2(P[1].y-P[0].y,P[1].x-P[0].x));stWalk(st,P);strokeFlush(d);
}
/* What may bend a stroke on its way: Shift keeps it level, upright or diagonal; drawing guides pull it onto their lines. */
let lastEnd=null;
function steer(d,r,e){
  if(e.shiftKey&&!d.from&&d.start){
    if(!d.level){d.level=true;d.axis=null;if(d.last&&d.trail&&d.trail.length>2)d.start={x:d.last.x,y:d.last.y}} // pressed on the way: level from here on
    const dx=r.x-d.start.x,dy=r.y-d.start.y;if(d.axis==null&&Math.hypot(dx,dy)*(S().zoom||1)>5){const v=window.SupView?window.SupView.angle:0;d.axis=Math.round((Math.atan2(dy,dx)+v)/(Math.PI/4))*(Math.PI/4)-v}
    if(d.axis==null)return Object.assign(r,{x:d.start.x,y:d.start.y});const c=Math.cos(d.axis),s=Math.sin(d.axis),k=dx*c+dy*s;r.x=d.start.x+c*k;r.y=d.start.y+s*k;return r}
  if(!e.shiftKey){d.level=false;d.axis=null;if(d.from)d.from=null}
  const G=window.SupGuides;if(G&&G.pull)try{const q=G.pull(d,r,e);if(q){r.x=q.x;r.y=q.y}}catch(err){console.warn(err)}
  return r;
}
function strokeEnd(d){
  if(!d||!d.st)return;
  // smoothing trails a little behind the hand: when the pen is lifted on the move, the line still runs to where that was
  if(d.rawPt&&d.smoothPt&&!d.snap&&S().stabMode!=='string'){const r=d.rawPt;if(Math.hypot(r.x-d.smoothPt.x,r.y-d.smoothPt.y)>.4){strokeAdd(d,{x:r.x,y:r.y,pressure:r.pressure,pointerType:r.pointerType});d.last=d.smoothPt={x:r.x,y:r.y}}}
  strokeFinish(d);if(d.last)lastEnd={x:d.snap?d.snap.pts[d.snap.pts.length-1][0]:d.last.x,y:d.snap?d.snap.pts[d.snap.pts.length-1][1]:d.last.y,key:S().docKey};
  if(d.st.opts.heal)try{window.SupHeal.finish(d.st)}catch(e){console.warn(e)}
  d.st=null;
  try{C().endStrokeCache&&C().endStrokeCache()}catch(e){}
}
function strokeOpts(tool,eraseRb){
  if(tool==='brush'&&eraseRb)return {size:S().brush.size,hard:S().brush.hardness,opacity:100,flow:100,color:'#000',spacing:S().brush.spacing,eraser:true};
  if(tool==='brush')return {size:S().brush.size,hard:S().brush.hardness,opacity:S().brush.opacity,flow:S().brush.flow,color:S().fore,spacing:S().brush.spacing,tip:S().brush.tip||'round',blend:S().brush.mode||'source-over',dyn:window.SupBrushX&&window.SupBrushX.dyn?window.SupBrushX.dyn():null};
  return {size:S().eraser.size,hard:S().eraser.hardness,opacity:S().eraser.opacity,flow:100,color:'#000',spacing:12,eraser:true};
}
function healPreview(d,p){
  if(d._raf)return;d._raf=true;
  requestAnimationFrame(()=>{d._raf=false;try{C().render();const o=ov(),x=o.getContext('2d'),k=o.width/S().docW;
    if(!d.tint){d.tint=document.createElement('canvas');d.tint.width=d.mask.width;d.tint.height=d.mask.height}
    const tg=d.tint.getContext('2d');tg.globalCompositeOperation='copy';tg.drawImage(d.mask,0,0);tg.globalCompositeOperation='source-in';tg.fillStyle='rgba(255,60,90,0.45)';tg.fillRect(0,0,d.tint.width,d.tint.height);
    x.save();x.setTransform(k,0,0,k,0,0);x.drawImage(d.tint,0,0);x.restore()}catch(e){}});
}
async function healCommit(d){
  const core=C(),T=activeTarget();if(!T){core.render();return}
  if(core.hasSel()){d.mx.globalCompositeOperation='destination-in';d.mx.drawImage(core.selCanvas,0,0)} // only inside the selection, like every brush
  let r=null;try{r=window.SupHeal.spot(T,d.mask)}catch(e){console.warn(e);r=false}
  if(r===null){core.render();return}
  if(!r){ // nothing like it nearby: the area is rebuilt piece by piece
    core.showLoader(true);let ok=false;try{ok=await FX().smartRemove(1,{sel:d.mask})}catch(e){console.warn(e)}finally{core.showLoader(false)}
    if(!ok||core.findItem(T.layer.id)!==T.layer){core.render();return}
  }
  try{core.rebakePristine(T.layer)}catch(e){}core.pushHistory('Spot healing');core.render();
}
function strokeSize(tool){const s=S();if(String(tool).startsWith('plug.')&&window.SupPlug)return window.SupPlug.brush(tool).size;return ({brush:()=>s.brush.size,eraser:()=>s.eraser.size,clone:()=>s.clone.size,healbrush:()=>window.SupHeal.own().size,blur:()=>s.blur.size,sharpen:()=>(s.sharpen||s.blur).size,smudge:()=>s.smudge.size,bgerase:()=>(s.bgerase||{}).size||70,heal:()=>(s.heal||{size:40}).size,dodge:()=>(s.dodgeBurn||{}).size||80,burn:()=>(s.dodgeBurn||{}).size||80,sponge:()=>(s.sponge||{}).size||80}[tool]||(()=>{const f=window.SupBrushTools&&window.SupBrushTools[tool];return f?f().size:60}))()}
const ROUND=['brush','eraser','bgerase','clone','healbrush','heal','blur','sharpen','smudge','dodge','burn','sponge','mixer','recolor','histbrush','patstamp'];
/* Local touch-up brushes: blur, sharpen, dodge (lighten), burn (darken), sponge (colour up or down).
   Colours are averaged by how opaque they are, so nothing dark creeps in from see-through areas. */
function boxBlurP(src,W,H,r){ // running sums: the cost doesn't grow with the radius; src is premultiplied floats
  const t=new Float32Array(src.length),n=2*r+1,pass=(a,b,A,B,sa,sb)=>{for(let j=0;j<B;j++)for(let c=0;c<4;c++){const o=j*sb*4+c;let s=0;for(let k=-r;k<=r;k++)s+=a[o+Math.max(0,Math.min(A-1,k))*sa*4];for(let i=0;i<A;i++){b[o+i*sa*4]=s/n;s+=a[o+Math.min(A-1,i+r+1)*sa*4]-a[o+Math.max(0,i-r)*sa*4]}}};
  pass(src,t,W,H,1,W);pass(t,src,H,W,W,1);return src;
}
function retouch(x0,y0,x1,y1,kind,opts){
  const T=activeTarget();if(!T)return;const cv=T.canvas,ctx=cv.getContext('2d',{willReadFrequently:true}),ox=T.ox,oy=T.oy;x0-=ox;y0-=oy;x1-=ox;y1-=oy;
  const size=Math.max(4,opts.size|0),str=Math.max(0.01,Math.min(1,(opts.strength==null?50:opts.strength)/100)),tone=kind!=='blur'&&kind!=='sharpen';
  const dist=Math.hypot(x1-x0,y1-y0),step=Math.max(2,size*(tone?0.12:0.25)),n=Math.max(1,Math.ceil(dist/step)),r=size/2,rad=kind==='sharpen'?Math.max(1,Math.round(1+size*0.01)):Math.max(1,Math.round(size*0.05+size*str*0.12));
  const range=opts.range||'mid',k0=tone?str*0.16:str;
  for(let q=dist?1:0;q<=n;q++){
    const x=x0+(x1-x0)*(q/n),y=y0+(y1-y0)*(q/n),X=Math.max(0,Math.floor(x-r)),Y=Math.max(0,Math.floor(y-r)),W=Math.min(cv.width,Math.ceil(x+r))-X,H=Math.min(cv.height,Math.ceil(y+r))-Y;if(W<=1||H<=1)continue;
    let im;try{im=ctx.getImageData(X,Y,W,H)}catch(e){return}const d=im.data;let P=null;
    if(!tone){P=new Float32Array(d.length);for(let i=0;i<d.length;i+=4){const a=d[i+3]/255;P[i]=d[i]*a;P[i+1]=d[i+1]*a;P[i+2]=d[i+2]*a;P[i+3]=d[i+3]}boxBlurP(P,W,H,rad);boxBlurP(P,W,H,rad)}
    for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){
      const e=Math.hypot(xx+X+0.5-x,yy+Y+0.5-y)/r;if(e>=1)continue;let w=e<0.5?1:1-(e-0.5)/0.5;w=w*w*(3-2*w)*k0;const o=(yy*W+xx)*4;
      if(P){const a=d[o+3],ba=P[o+3];if(!a&&ba<0.5)continue;
        if(kind==='blur'){const na=a+(ba-a)*w;if(na<=0.01)continue;for(let c=0;c<3;c++){const v=d[o+c]*a/255;d[o+c]=(v+(P[o+c]-v)*w)*255/na}d[o+3]=na}
        else if(a){for(let c=0;c<3;c++){const b=ba>1?P[o+c]*255/ba:d[o+c];d[o+c]=d[o+c]+(d[o+c]-b)*w*1.2}}}
      else if(d[o+3]){
        const R=d[o],G=d[o+1],B=d[o+2],l=(0.299*R+0.587*G+0.114*B)/255;
        if(kind==='sponge'){const m=opts.mode==='desaturate'?1-w*1.6:1+w*2.2,g=l*255;d[o]=g+(R-g)*m;d[o+1]=g+(G-g)*m;d[o+2]=g+(B-g)*m}
        else{const z=range==='shadows'?Math.pow(1-l,1.6):range==='highlights'?Math.pow(l,1.6):1-Math.pow(Math.abs(l*2-1),2)*0.75,m=w*z;if(kind==='dodge'){d[o]=R+(255-R)*m*(R+40)/295;d[o+1]=G+(255-G)*m*(G+40)/295;d[o+2]=B+(255-B)*m*(B+40)/295}else{d[o]=R-R*m*0.9;d[o+1]=G-G*m*0.9;d[o+2]=B-B*m*0.9}}}
    }
    ctx.putImageData(im,X,Y);
  }
}
// Finger-paint smudge: round soft dab, paint pickup + deposit, reusable
// canvases (the old version allocated a canvas per stamp and stamped the
// square getImageData unmasked — rectangular + laggy + stampy).
let smudgePick=null; // init flag (null = pick fresh paint on next stamp); paint lives in _smPick
let _smPick=null,_smPickCtx=null,_smPickSize=0,_smStamp=null,_smStampCtx=null,_smTmp=null,_smTmpCtx=null,_smMask=null,_smMaskSize=0;
function _smMaskFor(size){
  if(_smMask&&_smMaskSize===size)return _smMask;
  const m=document.createElement('canvas');m.width=m.height=Math.max(1,size);
  const c=m.getContext('2d');
  const g=c.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(0.55,'rgba(0,0,0,1)');
  g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.fillRect(0,0,size,size);
  _smMask=m;_smMaskSize=size;return m;
}
function _smEnsure(size){
  if(_smPick&&_smPickSize===size)return;
  _smPick=document.createElement('canvas');_smPick.width=_smPick.height=size;
  _smPickCtx=_smPick.getContext('2d');
  _smStamp=document.createElement('canvas');_smStamp.width=_smStamp.height=size;
  _smStampCtx=_smStamp.getContext('2d');
  _smTmp=document.createElement('canvas');_smTmp.width=_smTmp.height=size;
  _smTmpCtx=_smTmp.getContext('2d');
  _smPickSize=size;smudgePick=null;
}
function smudge(x0,y0,x1,y1,opts){
  const T=activeTarget();if(!T)return;const cv=T.canvas,ctx=cv.getContext('2d');
  const ox=T.ox,oy=T.oy;x0-=ox;y0-=oy;x1-=ox;y1-=oy;
  const size=Math.max(4,opts.size|0),str=Math.max(0.01,Math.min(1,(opts.strength==null?60:opts.strength)/100));
  _smEnsure(size);
  const r=size/2,mask=_smMaskFor(size);
  // pickup helper: lerp fresh canvas paint into the finger (pure GPU:
  // source-over with alpha k IS pick*(1-k)+under*k — no readbacks).
  // Center-weighted through the soft mask: the finger's core reloads fast,
  // the rim keeps its load, so the trail holds full brush width instead of
  // collapsing to a narrow core (uniform pickup dilutes the rim to
  // background gray within a few stamps).
  const k=0.15+0.45*str;
  const pickup=(x,y)=>{
    const sx=Math.max(0,Math.round(x-r)),sy=Math.max(0,Math.round(y-r));
    const w=Math.min(size,cv.width-sx),h=Math.min(size,cv.height-sy);
    if(w<=0||h<=0)return;
    const dx=sx-Math.round(x-r),dy=sy-Math.round(y-r);
    if(!smudgePick){
      _smPickCtx.save();_smPickCtx.globalAlpha=1;
      _smPickCtx.clearRect(0,0,size,size);
      _smPickCtx.drawImage(cv,sx,sy,w,h,dx,dy,w,h);
      _smPickCtx.restore();return;
    }
    _smTmpCtx.save();_smTmpCtx.clearRect(0,0,size,size);_smTmpCtx.globalAlpha=1;
    _smTmpCtx.drawImage(cv,sx,sy,w,h,dx,dy,w,h);
    _smTmpCtx.globalCompositeOperation='destination-in';_smTmpCtx.drawImage(mask,0,0);
    _smTmpCtx.restore();
    _smPickCtx.save();_smPickCtx.globalAlpha=k;
    _smPickCtx.drawImage(_smTmp,0,0);
    _smPickCtx.restore();
  };
  if(!smudgePick){pickup(x0,y0);smudgePick=true}
  const dx=x1-x0,dy=y1-y0,dist=Math.hypot(dx,dy),step=Math.max(1,size*0.12),n=Math.max(1,Math.ceil(dist/step));
  for(let i=0;i<=n;i++){
    const x=x0+dx*(i/n),y=y0+dy*(i/n);
    try{
      // deposit the finger's paint through the round soft mask
      const sc=_smStampCtx;
      sc.save();sc.clearRect(0,0,size,size);sc.globalAlpha=1;
      sc.drawImage(_smPick,0,0);
      sc.globalCompositeOperation='destination-in';sc.drawImage(mask,0,0);
      sc.restore();
      ctx.save();ctx.globalAlpha=str;
      ctx.drawImage(_smStamp,Math.round(x-r),Math.round(y-r));
      ctx.restore();
      pickup(x,y);
    }catch(e){}
  }
}
/* Clone stamp: the brush paints a copy of the picture taken from the source point. The copy is made when the stroke
   starts, so a stroke never samples its own paint, and it works right up to the edges. */
function cloneSource(p,K){
  if(!K.src){C().toast('Alt-click a spot to copy from first');return null}
  if(!K._off||K.aligned===false||K._from!==K.src){K._off={x:p.x-K.src.x,y:p.y-K.src.y};K._from=K.src}
  const T=activeTarget();if(!T)return null;const all=K.sample==='all',o=K._off;
  try{const q=window.SupPersp&&window.SupPersp.clone(p,K,T,all);if(q)return q}catch(e){console.warn(e)}
  const c=all?C().getFlatCanvas():C().cloneCanvas(T.canvas);
  // layer pixel (x,y) shows source pixel (x+ox-off, y+oy-off)
  return all?{c,dx:o.x-T.ox,dy:o.y-T.oy,all}:{c,dx:o.x,dy:o.y};
}
// Auto-transform: a fresh marquee/lasso/wand selection drops straight into
// the selection-transform sheet (same as pressing F) so it can be moved and
// scaled immediately with no extra click. Additive (Shift) / subtractive
// (Alt) strokes skip this so multi-part selections can accumulate.
// Photoshop: a plain click (no drag) with a marquee/lasso in "new selection"
// mode drops the current selection. Shift/Alt clicks and add/subtract modes keep it.
function clickDeselect(d){
  try{
    const m=S().selMode;
    if(!d.additive&&!d.subtractive&&(!m||m==='new'||m==='replace')&&C().hasSel()){
      if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit();
      C().selClear(true);
    }
  }catch(e){}
  C().render();
}
function maybeAutoXform(){
  try{
    if(S().autoXform===false||S().qmask)return;
    if(window.SupXForm&&window.SupXForm.isActive())return;
    if(S().xformOpen||S().lassoEdit)return;
    if(/mask/.test(S().paintingTarget))return;
    if(!C().hasSel())return;
    const L=C().getActive();
    if(!L||L.locked)return;
    if(C().isGroup(L)||L.adj||!shown(L)||lockedOf(L))return;
    // nothing of this layer under the selection: leave it as a plain selection
    const b=C().selBounds();if(!b)return;const t=C().mkCanvas(b.w,b.h),g=t.getContext('2d');g.drawImage(C().layerPic(Object.assign({},L,{fx:null,mask:null})).c,(L.x||0)-b.x,(L.y||0)-b.y);if(!L.rot&&!C().alphaBounds(t,8))return;
    startTransform();
  }catch(e){}
}
function restoreInvokeTool(fb){
  // hand the tool back after a free-transform session — but never override
  // an explicit user switch away mid-session (only restore while still
  // parked on the transform tool)
  try{
    if(S().tool!=='transform')return null;
    let t=null;
    try{t=S().prevTool||null}catch(e){}
    try{S().prevTool=null}catch(e){}
    if(t==='transform')t=null;
    if(!t)t=fb||null;
    if(t){try{window.SupUI?.setTool?.(t)}catch(e){try{S().tool=t}catch(_){}}}
    return t||null;
  }catch(e){return null}
}
function startTransform(){
  if(window.SupXForm&&window.SupXForm.isActive())return;
  // remember where we came from so commit/cancel can hand the tool back
  // (manual F: the tool already flipped, the real one is in S().prevTool;
  // auto-open/direct call: the tool still shows the caller)
  try{
    let from=S().tool;
    if(from==='transform'){try{from=S().prevTool||null}catch(e){from=null}}
    if(from==='transform')from=null;
    S().prevTool=from;
  }catch(e){}
  // Photoshop Ctrl+T: a selection transforms the selected pixels, otherwise the whole layer (or layers, or folder)
  S().transform=null;
  try{window.SupUI?.setTool?.('transform',true)}catch(e){}S().tool='transform';
  try{window.SupXForm.open()}catch(e){console.warn(e);C().toast('Transform failed')}
  if(!window.SupXForm.isActive())restoreInvokeTool('move');
  C().render();
}
function commitTransform(){if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit();S().transform=null}
function cancelTransform(){if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.cancel();S().transform=null}

// smooth zoom: wheel retargets, a rAF loop eases zoom toward it, keeping the
// image point under the cursor pinned via scroll compensation
let zoomRaf=null,zoomAnchor=null;
let zoomSettle=0;
function smoothZoom(f,cx,cy){
  if(!isFinite(f)||f<=0)return;
  f=Math.max(0.7,Math.min(1.43,f));
  const cur=(S().zoomTarget==null?S().zoom:S().zoomTarget);
  S().zoomTarget=Math.max(0.02,Math.min(C().ZMAX,cur*f));
  // pin the image point under the cursor for the whole gesture (refreshed per
  // wheel event so it follows the mouse, but NOT per frame — per-frame
  // re-anchoring accumulates scrollbar/rounding wobble)
  let imgX=null,imgY=null;
  try{const q=window.SupView.docAt(cx,cy);if(isFinite(q[0])&&isFinite(q[1])){imgX=q[0];imgY=q[1]}}catch(e){}
  zoomAnchor={cx,cy,imgX,imgY};
  if(!zoomRaf)zoomRaf=requestAnimationFrame(zoomStep);
}
function zoomStep(){
  zoomRaf=null;
  const cur=S().zoom,t=(S().zoomTarget==null?cur:S().zoomTarget);
  const spd=Math.max(0.25,Math.min(3,+(S().zoomSpeed==null?1:S().zoomSpeed)||1));
  let nz=cur+(t-cur)*Math.min(0.6,0.16+0.14*spd);
  if(Math.abs(t-nz)<0.0005)nz=t;
  S().zoom=nz;
  if(nz===t||!C().layoutZoom){clearTimeout(zoomSettle);C().render(true)}
  else{C().layoutZoom();clearTimeout(zoomSettle);zoomSettle=setTimeout(()=>{try{C().render(true)}catch(e){}},110)}
  const vp=document.querySelector('#viewPortEl'),stage=document.querySelector('#stageEl');
  if(vp&&stage&&zoomAnchor&&zoomAnchor.imgX!=null){
    const q=window.SupView.screenAt(zoomAnchor.imgX,zoomAnchor.imgY);
    vp.scrollLeft+=q[0]-zoomAnchor.cx;vp.scrollTop+=q[1]-zoomAnchor.cy;
  }
  if(nz!==t)zoomRaf=requestAnimationFrame(zoomStep);
  else zoomAnchor=null;
}
// how long the smoothed stroke takes to close the gap (ms): Smooth 35 ≈ 12 ms, 100 ≈ 60 ms
function smoothTau(){const a=Math.max(0,Math.min(100,S().brushSmooth==null?35:+S().brushSmooth))/100;return 3+57*Math.pow(a,1.6)}
// while you slow down or stop, the stroke keeps easing onto the cursor instead of hanging behind it
function catchUp(dd){
  if(dd._cu)return;dd._cu=true;
  const step=()=>{dd._cu=false;if(drawing!==dd||!dd.smoothPt||!dd.rawPt)return;
    const now=performance.now(),dt=Math.max(1,Math.min(50,now-(dd.smoothT||now)));
    const dx=dd.rawPt.x-dd.smoothPt.x,dy=dd.rawPt.y-dd.smoothPt.y;if(Math.hypot(dx,dy)<0.35)return;
    if(now-(dd.smoothT||0)<12){dd._cu=true;requestAnimationFrame(step);return} // still moving: pointer events drive it
    const ft=1-Math.exp(-dt/smoothTau());dd.smoothT=now;dd.smoothPt={x:dd.smoothPt.x+dx*ft,y:dd.smoothPt.y+dy*ft};
    const q={x:dd.smoothPt.x,y:dd.smoothPt.y,pressure:dd.rawPt.pressure,pointerType:dd.rawPt.pointerType};
    try{strokeAdd(dd,q);strokeFlush(dd);dd.last=q;C().render()}catch(e){return}
    dd._cu=true;requestAnimationFrame(step)};
  requestAnimationFrame(step);
}
function bindCanvas(){
  const o=ov();
  o.addEventListener('contextmenu',e=>e.preventDefault());
  o.addEventListener('pointerdown',(e)=>{onDown(e);if(drawing&&e.isPrimary!==false)try{o.setPointerCapture(e.pointerId)}catch(x){}}); // every drag goes on past the edge of the page
  o.addEventListener('pointermove',onMove);
  window.addEventListener('pointercancel',(e)=>{if(touches.delete(e.pointerId)&&touches.size<2)pinch=null;if(panning)panning=null;if(drawing){const d=drawing;drawing=null;dropStroke(d);C().render()}});
  touchSetup();
  o.addEventListener('pointerleave',()=>{if(!drawing)try{C().render()}catch(e){}});
  window.addEventListener('pointerup',onUp);
  // pinch and wheel zoom work anywhere over the canvas area, not just on the picture
  const vp=document.querySelector('#viewPortEl')||o;
  let wheelLast=0,wheelMouse=0;
  vp.addEventListener('wheel',e=>{
    // wheel-zoom modifier is a pref (Preferences > Interface): browsers own
    // Ctrl+wheel for page zoom and don't always let the page prevent it, so
    // the default is Alt. Modes are exclusive — unhandled wheels keep scrolling.
    // Exception: trackpad pinches arrive as Ctrl+wheel too, but as a stream of
    // tiny pixel deltas (vs a mouse wheel's big notched jumps), so pinch-like
    // events always zoom the canvas in every mode — otherwise touchpads could
    // never pinch-zoom without re-enabling the browser-zoom conflict.
    const mode=S().zoomWheel||'auto';
    // 'auto': a mouse wheel zooms, a touchpad's two-finger scroll pans. A wheel "notch" is a big step
    // (or line/page units) that arrives on its own; touchpads stream many small, often diagonal, deltas.
    const now=performance.now(),gap=now-(wheelLast||0);wheelLast=now;
    const ay=Math.abs(e.deltaY);
    if(e.deltaMode!==0||(e.deltaX===0&&gap>45&&(ay>=90||(ay>0&&Number.isInteger(e.deltaY)&&(ay%100===0||ay%120===0)))))wheelMouse=now;
    else if(gap>200&&(ay<90||e.deltaX!==0))wheelMouse=0;
    const mouseWheel=wheelMouse&&now-wheelMouse<250&&e.deltaX===0;
    // touchpad pinches arrive as Ctrl+wheel (Chrome, Edge, Firefox on Mac and Windows), with any size of step;
    // the page stops the browser zooming itself, so Ctrl/⌘+wheel always zooms the canvas
    const pinchLike=(e.ctrlKey||e.metaKey)&&!e.shiftKey&&!e.altKey&&Math.abs(e.deltaY)>0;
    const want=mode==='auto'?((mouseWheel&&!e.shiftKey)||pinchLike||(e.altKey&&!e.ctrlKey&&!e.metaKey)):mode==='ctrl'?(e.ctrlKey||e.metaKey):mode==='shift'?((e.shiftKey&&!e.ctrlKey&&!e.metaKey)||pinchLike):((e.altKey&&!e.ctrlKey&&!e.metaKey)||pinchLike);
    if(want){e.preventDefault();const spd=Math.max(0.25,Math.min(3,+(S().zoomSpeed==null?1:S().zoomSpeed)||1));
      // a pinch moves in small steps and should feel direct; a mouse wheel notch is ~100px, so it's capped to one smooth step
      const dy=Math.max(-120,Math.min(120,e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)));const k=pinchLike&&Math.abs(e.deltaY)<50?0.01:0.0016;
      smoothZoom(Math.exp(-dy*k*spd),...window.SupView.raw(e))}
  },{passive:false});
  // Safari (Mac trackpad, iPad) pinches as gesture events instead
  let g0=1;
  vp.addEventListener('gesturestart',e=>{e.preventDefault();g0=e.scale||1},{passive:false});
  vp.addEventListener('gesturechange',e=>{e.preventDefault();const sc=e.scale||1,f=sc/g0;g0=sc;if(f>0&&isFinite(f)&&Math.abs(f-1)>1e-4)smoothZoom(f,...window.SupView.raw(e))},{passive:false});
  vp.addEventListener('gestureend',e=>{e.preventDefault()},{passive:false});
  // space pan — never hijack keys while the user is typing in a field/modal
  window.addEventListener('keydown',e=>{
    const t=e.target,tag=((t&&t.tagName)||'').toLowerCase();
    if(tag==='input'||tag==='textarea'||tag==='select'||(t&&t.isContentEditable))return;
    if(e.code==='Space'&&!drawing){panning={sx:e.clientX,sy:e.clientY,sl:document.querySelector('#viewPortEl').scrollLeft,st:document.querySelector('#viewPortEl').scrollTop};e.preventDefault()}
    if(e.key==='Enter'&&S().transform)commitTransform();
    if(e.key==='Escape'&&drawing){
      e.stopPropagation();const d=drawing;
      if(d.kind==='ext')return; // that tool handles its own Esc
      if(d.kind==='moveSel'&&moveSel){
        try{
          const L=C().getLayer(moveSel.layerId);
          if(L){const ctx=L.canvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,L.canvas.width,L.canvas.height);ctx.drawImage(moveSel.backup,0,0);ctx.restore()}
          if(moveSel.selBackup){const sc=C().selCanvas,sctx=sc.getContext('2d');sctx.save();sctx.setTransform(1,0,0,1,0,0);sctx.clearRect(0,0,sc.width,sc.height);sctx.drawImage(moveSel.selBackup,0,0);sctx.restore();S().selPath=moveSel.selPathBackup}
        }catch(err){}
        moveSel=null;
      }
      drawing=null;dropStroke(d);C().render()}
  });
  window.addEventListener('keyup',e=>{if(e.code==='Space')panning=null});
  window.addEventListener('keydown',e=>{if(e.code==='Space'&&drawing){space=drawing.kind!=='paint';e.preventDefault();e.stopImmediatePropagation()}},true); // (without this the view would scroll away under the stroke)
  window.addEventListener('keyup',e=>{if(e.code==='Space'&&space){space=false;e.preventDefault();e.stopImmediatePropagation()}},true);window.addEventListener('blur',()=>{space=false});
}
/* Touch screens: one finger uses the tool, two fingers pan and pinch-zoom (a stroke the first finger began is taken
   back). Once a pen has been used, fingers only move the view, so a resting hand never paints. */
const touches=new Map();let pinch=null,penSeen=false;
function touchSetup(){
  const vp=document.querySelector('#viewPortEl');if(!vp)return;vp.style.touchAction='none';ov().style.touchAction='none';
  vp.addEventListener('pointerdown',(e)=>{
    if(e.pointerType==='pen'){penSeen=true;return}if(e.pointerType!=='touch'||e.target.closest&&e.target.closest('.rfC'))return; // (a reference image on the canvas has its own touch handling)
    {const q=window.SupView.raw(e);touches.set(e.pointerId,{x:q[0],y:q[1]})}
    if(touches.size>=2){
      if(drawing){const d=drawing;drawing=null;if(d.kind==='ext'){try{const X=window.SupToolExt[d.tool];X&&X.cancel?X.cancel():X.up&&X.up(toImg(e),e)}catch(err){}}else dropStroke(d);C().render()}
      const P=[...touches.values()];panning=null;pinch={d:Math.hypot(P[0].x-P[1].x,P[0].y-P[1].y)||1,x:(P[0].x+P[1].x)/2,y:(P[0].y+P[1].y)/2,t:Math.atan2(P[1].y-P[0].y,P[1].x-P[0].x),a:window.SupView.angle,on:false};e.stopPropagation();e.preventDefault();return}
    if(penSeen||(e.target!==ov()&&!drawing)){panning={sx:touches.get(e.pointerId).x,sy:touches.get(e.pointerId).y,sl:vp.scrollLeft,st:vp.scrollTop,touch:true};if(penSeen){e.stopPropagation();e.preventDefault()}}
  },true);
  window.addEventListener('pointermove',(e)=>{
    if(!touches.has(e.pointerId))return;const V=window.SupView,Q=V.raw(e);touches.set(e.pointerId,{x:Q[0],y:Q[1]});
    if(pinch&&touches.size>=2){const P=[...touches.values()],d=Math.hypot(P[0].x-P[1].x,P[0].y-P[1].y)||1,x=(P[0].x+P[1].x)/2,y=(P[0].y+P[1].y)/2;
      vp.scrollLeft-=x-pinch.x;vp.scrollTop-=y-pinch.y;const f=d/pinch.d;
      const back=(p)=>{const q=V.screenAt(p[0],p[1]);vp.scrollLeft+=q[0]-x;vp.scrollTop+=q[1]-y},soon=()=>{clearTimeout(zoomSettle);zoomSettle=setTimeout(()=>{try{C().render(true)}catch(err){}},120)};
      if(Math.abs(f-1)>0.004){const p=V.docAt(x,y);S().zoom=Math.max(0.02,Math.min(C().ZMAX,S().zoom*f));S().zoomTarget=S().zoom;C().layoutZoom();back(p);soon()}
      // turning starts only after a clear twist, so zooming alone never tilts the page; near straight it clicks into place
      let t=Math.atan2(P[1].y-P[0].y,P[1].x-P[0].x)-pinch.t;t=Math.atan2(Math.sin(t),Math.cos(t));if(!pinch.on&&Math.abs(t)>0.21&&S().touchTurn!==false){pinch.on=true;pinch.t+=t;t=0}
      if(pinch.on){let na=pinch.a+t;const q=Math.round(na/(Math.PI/2))*(Math.PI/2);if(Math.abs(na-q)<0.07)na=q;const p=V.docAt(x,y);V.set(na,V.mirrored);back(p);soon()}
      Object.assign(pinch,{d,x,y});e.stopPropagation();return}
    if(panning&&panning.touch){vp.scrollLeft=panning.sl-(Q[0]-panning.sx);vp.scrollTop=panning.st-(Q[1]-panning.sy);e.stopPropagation()}
  },true);
  window.addEventListener('pointerup',(e)=>{if(!touches.delete(e.pointerId))return;if(pinch){if(touches.size<2)pinch=null;e.stopPropagation();panning=null}},true);
}
function onDown(e){
  if(S().xformOpen||S().lassoEdit)return;
  if(pinch||(e.pointerType==='touch'&&touches.size>1))return;
  const [rx,ry]=window.SupView.raw(e);
  if(e.button===1||panning){panning={sx:rx,sy:ry,sl:document.querySelector('#viewPortEl').scrollLeft,st:document.querySelector('#viewPortEl').scrollTop};try{ov().setPointerCapture?.(e.pointerId)}catch(err){}return}
  const p=toImg(e);const tool=S().tool;if(window.SupPersp)window.SupPersp.press={x:p.x,y:p.y};
  document.querySelector('#viewPortEl').focus?.();
  {const X=!(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.button===0&&(tool==='mixer'||tool==='gradient'&&!(window.SupPro&&window.SupPro.gradSession)))&&window.SupToolExt&&window.SupToolExt[tool];if(X){drawing={kind:'ext',tool};try{X.down(p,e)}catch(err){console.warn(err)}try{ov().setPointerCapture?.(e.pointerId)}catch(err){}return}}
  if(tool==='hand'){panning={sx:rx,sy:ry,sl:document.querySelector('#viewPortEl').scrollLeft,st:document.querySelector('#viewPortEl').scrollTop};return}
  if(tool==='zoom'){C().zoomBy(e.altKey?0.8:1.25);return}
  // eyedropper, and Alt with a painting tool: pick a colour; keep the button down and move to look around
  if(tool==='eyedropper'||e.altKey&&!e.ctrlKey&&!e.metaKey&&e.button===0&&/^(brush|mixer|fill|recolor|patstamp|gradient|shape)$/.test(tool)){drawing={kind:'pick',back:tool==='eyedropper'&&e.altKey,tool};pickColor(p,{altKey:drawing.back});if(window.SupFeel&&window.SupFeel.loupe)window.SupFeel.loupe(p,e,true);return}
  if((tool==='clone'||tool==='healbrush')&&e.altKey){const K=tool==='clone'?S().clone:window.SupHeal.own();K.src={x:p.x,y:p.y};K._off=null;C().toast('Copying from here');if(tool==='healbrush')window.SupUI.buildOptions();return}
  if(e.button===2&&tool!=='brush')return; // right button: the canvas menu
  if(ROUND.includes(tool)||tool==='fill'||tool==='gradient'){if(!/mask/.test(S().paintingTarget))try{window.SupRig&&window.SupRig.bakeIfPuppet()}catch(err){}{let no;try{no=window.SupAnim&&window.SupAnim.beforePaint&&window.SupAnim.beforePaint()}catch(err){}if(no==='stop')return}}
  if(tool==='move'){
    let L=C().getActive();
    // Auto-Select (or Ctrl held): pick up whatever is under the cursor, unless several layers are already selected
    if((S().autoSelect||e.ctrlKey||e.metaKey)&&!(C().hasSel()&&pointInSel(p))&&!(window.SupMulti&&window.SupMulti.selectedItems&&window.SupMulti.selectedItems().length>1)){
      let hit=findLeafAt(p.x,p.y);if(hit&&S().autoSelect==='group'){const up=chain(hit).filter(q=>C().isGroup(q));if(up.length)hit=up[up.length-1]}
      if(hit&&hit!==L){S().activeId=hit.id;S().paintingTarget='layer';L=hit;try{window.SupMulti&&window.SupMulti.clearSel&&window.SupMulti.clearSel()}catch(err){}try{window.refreshLayersUI()}catch(err){}}}
    if(!L)return;
    {const lk=lockedOf(L);if(lk){C().toast('“'+lk.name+'” is locked — click its lock to move it');return}}
    if(!shown(L)){C().toast('“'+L.name+'” is hidden — show it first');return}
    // folders move as one: drag offsets every descendant leaf
    if(C().isGroup(L)){const ls=[];try{C().eachItem([L],l=>{if(!C().isGroup(l)||l.mask)ls.push({L:l,ox:l.x||0,oy:l.y||0})})}catch(e){}if(!ls.some(o=>!C().isGroup(o.L))){C().toast('Folder is empty');return}drawing={kind:'moveGroup',id:L.id,leaves:ls,sx:p.x,sy:p.y};return}
    // active selection + press inside it = drag the SELECTED pixels
    // (regular move). Press outside = move the whole layer as before.
    if(S().paintingTarget!=='mask'&&!L.adj&&C().hasSel()&&pointInSel(p)){
      try{
        try{if(C().expandLayerToDoc)C().expandLayerToDoc(L)}catch(e){}
        const Lc=C().getActive()||L;
        const backup=C().cloneCanvas(Lc.canvas);
        const src=C().mkCanvas(S().docW,S().docH);
        const sg=src.getContext('2d');
        sg.drawImage(Lc.canvas,Lc.x||0,Lc.y||0);
        sg.save();sg.globalCompositeOperation='destination-in';sg.drawImage(C().selCanvas,0,0);sg.restore();
        // clear the selected area out of the layer (move, not copy)
        const ctx=Lc.canvas.getContext('2d');
        // hard selections cut their 1px rim fully so no ghost edge stays behind
        let pm=null;try{pm=window.SupXForm&&window.SupXForm.punchFor&&window.SupXForm.punchFor()}catch(e){}
        ctx.save();ctx.globalCompositeOperation='destination-out';ctx.drawImage(pm||C().selCanvas,-(Lc.x||0),-(Lc.y||0));ctx.restore();
        // base = layer WITHOUT the selection (what we composite the drag over);
        // backup = original pixels (for cancel / click-without-drag restore)
        const base=C().cloneCanvas(Lc.canvas);
        let selBackup=null,selPathBackup=null;
        try{selBackup=C().cloneCanvas(C().selCanvas)}catch(e){}
        try{selPathBackup=S().selPath?JSON.parse(JSON.stringify(S().selPath)):null}catch(e){}
        moveSel={layerId:Lc.id,backup,base,src,selBackup,selPathBackup,dx:0,dy:0,moved:false,box:C().selBounds(),lx:Lc.x||0,ly:Lc.y||0};
        drawing={kind:'moveSel',sx:p.x,sy:p.y};
        C().render();
        return;
      }catch(e){moveSel=null}
    }
    drawing={kind:'move',id:L.id,ox:L.x||0,oy:L.y||0,sx:p.x,sy:p.y};return;
  }
  if(tool==='rotate'){ // turns the layer (or folder) about the middle of its picture
    if(!leafOrToast('Rotate')&&!groupActive())return;const L=C().getActive();if(lockedOf(L)||!shown(L))return;
    const ses=window.SupLayerXf.session([L]);if(!ses){C().toast('“'+L.name+'” is empty');return}
    const cx=ses.bb.x+ses.bb.w/2,cy=ses.bb.y+ses.bb.h/2;drawing={kind:'rotate',ses,cx,cy,a0:Math.atan2(p.y-cy,p.x-cx),r0:ses.rot,moved:false};return;
  }
  if(tool==='transform'){startTransform();return}
  // New / Add / Subtract / Intersect: the buttons in the options bar, or Shift, Alt, Shift+Alt
  const mode=e.shiftKey&&e.altKey?'intersect':e.shiftKey?'add':e.altKey?'subtract':({add:'add',sub:'subtract',int:'intersect'}[S().selMode]||'replace'),keys=e.shiftKey||e.altKey;
  // inside of what is selected: the outline moves, like in Photoshop; a click without moving drops the selection
  if((tool==='rectsel'||tool==='ellipsesel'||tool==='lasso')&&mode==='replace'&&C().hasSel()&&pointInSel(p)){const sp=S().selPath;drawing={kind:'selmove',sx:p.x,sy:p.y,b:C().cloneCanvas(C().selCanvas),path:sp?JSON.parse(JSON.stringify(sp)):null,moved:false};return}
  if(tool==='rectsel'||tool==='ellipsesel'){drawing={kind:'sel',x0:p.x,y0:p.y,ellipse:tool==='ellipsesel',mode,keys,additive:mode!=='replace',subtractive:false};return}
  if(tool==='patch'&&!keys&&C().hasSel()&&pointInSel(p)){if(!leafOrToast('Patch'))return;try{window.SupRig&&window.SupRig.bakeIfPuppet()}catch(err){}{let no;try{no=window.SupAnim&&window.SupAnim.beforePaint&&window.SupAnim.beforePaint()}catch(err){}if(no==='stop')return}if(window.SupHeal.patchDown(p))drawing={kind:'patch'};try{ov().setPointerCapture?.(e.pointerId)}catch(err){}return}
  if(tool==='lasso'||tool==='patch'){drawing={kind:'lasso',patch:tool==='patch',pts:[p],raw:[{x:p.x,y:p.y}],mode,additive:mode!=='replace',subtractive:false};strokePts=[p];return}
  if(tool==='wand'){C().selWand(Math.floor(p.x),Math.floor(p.y),S().wandTol,mode,S().wandContiguous!==false);C().pushHistory('Magic wand');if(mode==='replace'){try{setTimeout(maybeAutoXform,0)}catch(err){}}return}
  if(tool==='crop'){drawing={kind:'crop',x0:p.x,y0:p.y,x1:p.x,y1:p.y};return}
  if(tool==='fill'){
    if(!leafOrToast('Fill'))return;fillAt(p);return;
  }
  if(tool==='gradient'){drawing={kind:'gradient',x0:p.x,y0:p.y,x1:p.x,y1:p.y};return}
  if(tool==='outline'){outlinePick(p);return}
  if(tool==='shape'){drawing={kind:'shape',x0:p.x,y0:p.y,x1:p.x,y1:p.y,sx:p.x,sy:p.y};return}
  if(tool==='heal'){
    if(!leafOrToast('Healing'))return;
    const m=document.createElement('canvas');m.width=S().docW;m.height=S().docH;
    drawing={kind:'heal',mask:m,mx:m.getContext('2d'),last:p};
    stamp(drawing.mx,p.x,p.y,(S().heal||{size:40}).size,100,'#ffffff',1);healPreview(drawing,p);
    try{ov().setPointerCapture?.(e.pointerId)}catch(err){}
    return;
  }
  // paint tools (right-drag with the brush = quick erase, same size)
  if(!leafOrToast())return;
  if(tool==='brush'&&e.button===2){drawing={kind:'paint',tool,last:p,eraseRb:true};p.pressure=e.pressure;p.pointerType=e.pointerType;strokeBegin(drawing,p,strokeOpts('brush',true));C().render();try{ov().setPointerCapture?.(e.pointerId)}catch(err){}return}
  drawing={kind:'paint',tool,last:p,start:{x:p.x,y:p.y},trail:[{x:p.x,y:p.y}]};
  if(tool==='brush'||tool==='eraser'){p.pressure=e.pressure;p.pointerType=e.pointerType;
    const from=e.shiftKey&&lastEnd&&lastEnd.key===S().docKey?lastEnd:null; // Shift-click: a straight line from where the last stroke ended
    if(!strokeBegin(drawing,from?{x:from.x,y:from.y,pressure:p.pressure,pointerType:p.pointerType}:p,strokeOpts(tool))){drawing=null;return}
    if(from){const st=drawing.st;drawing.from=from;stWalk(st,[{x:from.x-st.ox,y:from.y-st.oy},{x:p.x-st.ox,y:p.y-st.oy}]);st.pts=[{x:p.x-st.ox,y:p.y-st.oy}];strokeFlush(drawing)}
    C().render();if(window.SupFeel)window.SupFeel.watch(drawing,e)}
  else if(window.SupPaint&&window.SupPaint.opts[tool]){const o=window.SupPaint.opts[tool](p);if(!o){drawing=null;return}p.pressure=e.pressure;p.pointerType=e.pointerType;if(!strokeBegin(drawing,p,o)){drawing=null;return}C().render()}
  else if(tool==='healbrush'){const K=window.SupHeal.own(),src=cloneSource(p,K);if(!src){drawing=null;return}p.pressure=e.pressure;p.pointerType=e.pointerType;if(!strokeBegin(drawing,p,{size:K.size,hard:K.hardness,opacity:100,flow:100,color:'#000000',spacing:12,src,heal:{mode:K.mode,diffusion:K.diffusion}})){drawing=null;return}C().render()}
  else if(tool==='clone'){const src=cloneSource(p,S().clone);if(!src){drawing=null;return}p.pressure=e.pressure;p.pointerType=e.pointerType;if(!strokeBegin(drawing,p,{size:S().clone.size,hard:S().clone.hardness,opacity:S().clone.opacity,flow:100,color:'#000000',spacing:12,src})){drawing=null;return}C().render()}
  else{if(!guardBegin()){drawing=null;return}if(tool==='smudge')smudgePick=null;if(tool==='bgerase')_bgSample=null;touchUp(tool,p,p)}
  try{ov().setPointerCapture?.(e.pointerId)}catch(err){}
}
/* Space, held while something is being drawn out, carries the whole thing along instead of changing its size.
   d: the drag, x and y: the names of its starting point */
let space=false;
function carry(d,p,x,y){const q=d._at;if(space&&q){d[x]+=p.x-q.x;d[y]+=p.y-q.y}d._at={x:p.x,y:p.y}}
// the box being dragged out: x0,y0 → x1,y1
function dragBox(d,p,e,line){
  if(d.sx==null){d.sx=d.x0;d.sy=d.y0}
  carry(d,p,'sx','sy');
  let dx=p.x-d.sx,dy=p.y-d.sy;const own=d.keys; // keys held when the drag began chose add/subtract instead
  if(e.shiftKey&&!own){if(line){const a=Math.round(Math.atan2(dy,dx)/(Math.PI/12))*(Math.PI/12),l=Math.hypot(dx,dy);dx=Math.cos(a)*l;dy=Math.sin(a)*l}else{const r=d.kind==='shape'&&S().shape.shape==='lib'&&window.SupShapeLib?window.SupShapeLib.ratio(window.SupShapeLib.cur):1,m=Math.max(Math.abs(dx)/r,Math.abs(dy));dx=Math.sign(dx||1)*m*r;dy=Math.sign(dy||1)*m}}
  const mid=e.altKey&&!own;d.x0=mid?d.sx-dx:d.sx;d.y0=mid?d.sy-dy:d.sy;d.x1=d.sx+dx;d.y1=d.sy+dy;
}
function brushRing(p,sz,tool){
  const o=ov(),k=o.width/Math.max(1,S().docW),x=o.getContext('2d');x.save();x.setTransform(k,0,0,k,0,0);x.setLineDash([]);const lw=o.width/Math.max(1,o.clientWidth||o.width)/k;
  const pl=window.SupPersp&&window.SupPersp.under(p),j=pl&&pl.jac(p.x,p.y),ring=(r,c)=>{x.strokeStyle=c;x.lineWidth=lw;x.beginPath();if(j){x.save();x.transform(j[0],j[1],j[2],j[3],p.x,p.y);x.arc(0,0,Math.max(0.5,r),0,Math.PI*2);x.restore()}else x.arc(p.x,p.y,Math.max(0.5,r),0,Math.PI*2);x.stroke()};ring(sz/2,'#000c');ring(sz/2+lw,'#fffd');
  if(tool==='clone'||tool==='healbrush'){const K=tool==='clone'?S().clone:window.SupHeal.own();let q=null;if(K.src)q=K._off&&(K.aligned!==false||drawing)?{x:p.x-K._off.x,y:p.y-K._off.y}:K.src;if(j)q=window.SupPersp.srcAt(p,K)||q;
    if(q){const r=7*lw;for(const [c,w] of [['#000c',3*lw],['#fff',lw]]){x.strokeStyle=c;x.lineWidth=w;x.beginPath();x.moveTo(q.x-r,q.y);x.lineTo(q.x+r,q.y);x.moveTo(q.x,q.y-r);x.lineTo(q.x,q.y+r);x.stroke()}}}
  x.restore();
}
let altDown=false;for(const t of ['pointerdown','pointermove'])window.addEventListener(t,e=>{altDown=e.altKey},true); // Alt swaps dodge and burn
function touchUp(tool,a,b){
  const B=S().bgerase||{},D=S().dodgeBurn||{};
  if(tool==='blur')retouch(a.x,a.y,b.x,b.y,'blur',S().blur);
  else if(tool==='sharpen')retouch(a.x,a.y,b.x,b.y,'sharpen',S().sharpen||S().blur);
  else if(tool==='dodge'||tool==='burn')retouch(a.x,a.y,b.x,b.y,altDown?(tool==='dodge'?'burn':'dodge'):tool,{size:D.size||80,strength:D.exposure||30,range:D.range||'mid'});
  else if(tool==='sponge')retouch(a.x,a.y,b.x,b.y,'sponge',Object.assign({size:80,strength:40,mode:'desaturate'},S().sponge||{}));
  else if(tool==='smudge')smudge(a.x,a.y,b.x,b.y,S().smudge);
  else if(tool==='bgerase')bgErase(a.x,a.y,b.x,b.y,{size:B.size||70,tol:B.tol||70});
  guardStep(a.x,a.y,b.x,b.y,strokeSize(tool));
}
function onMove(e){
  if(S().xformOpen||S().lassoEdit)return;if(pinch)return;
  const p=toImg(e);
  // status
  const cx=$('#cursorEl');if(cx)cx.textContent=`${Math.round(p.x)}, ${Math.round(p.y)}`;
  // cheap rgb readout (throttled)
  if(!drawing&&(!onMove._t||Date.now()-onMove._t>300)){onMove._t=Date.now();
    try{const d=C().pixelAt(p.x,p.y);if(d)$('#rgbEl').textContent=`${d[0]},${d[1]},${d[2]}`}catch(err){}
  }
  {const X=window.SupToolExt&&window.SupToolExt[S().tool];if(X){if(drawing&&drawing.kind==='ext'){try{X.move(p,e)}catch(err){console.warn(err)}return}if(!drawing&&X.hover){try{X.hover(p,e)}catch(err){}}}}
  if(panning&&e.buttons){const vp=document.querySelector('#viewPortEl'),q=window.SupView.raw(e);vp.scrollLeft=panning.sl-(q[0]-panning.sx);vp.scrollTop=panning.st-(q[1]-panning.sy);return}
  // hover brush preview
  if(!drawing||!e.buttons){
    if(ROUND.includes(S().tool)&&!e.buttons){C().drawOverlay();brushRing(p,strokeSize(S().tool),S().tool)}
    const on=!e.buttons&&/^(rectsel|ellipsesel|lasso)$/.test(S().tool)&&!e.shiftKey&&!e.altKey&&/^(|new|replace)$/.test(S().selMode||'')&&!(window.SupXForm&&window.SupXForm.isActive())&&!S().lassoEdit&&C().hasSel()&&pointInSel(p);if(on!==overSel){overSel=on;ov().style.cursor=on?'move':''}
    return;
  }
  if(!drawing)return;
  const tool=S().tool;
  if(drawing.kind==='pick'){pickColor(p,{altKey:drawing.back});if(window.SupFeel&&window.SupFeel.loupe)window.SupFeel.loupe(p,e,true);return}
  if(drawing.kind==='move'){
    const L=C().findItem(drawing.id);if(!L)return;
    let ddx=p.x-drawing.sx,ddy=p.y-drawing.sy;if(e.shiftKey){if(Math.abs(ddx)>Math.abs(ddy))ddy=0;else ddx=0} // Shift: straight line
    let nx=Math.round(drawing.ox+ddx),ny=Math.round(drawing.oy+ddy),lines=[];
    if(window.SupSnap&&!(C().isGroup&&C().isGroup(L))){try{const r=window.SupSnap.snapMove(L,nx,ny,e);nx=r.x;ny=r.y;lines=r.lines}catch(err){}}
    if(!L.adj){L.x=nx;L.y=ny}if(L.mask&&L.maskLink!==false)L._md=[nx-drawing.ox,ny-drawing.oy];if(L.fmask)L._fd=[nx-drawing.ox,ny-drawing.oy];C().render();if(lines.length)window.SupSnap.drawSnapLines(lines);return;
  }
  if(drawing.kind==='moveSel'){
    const ms=moveSel;
    if(!ms){drawing=null;return}
    const L=C().getLayer(ms.layerId);if(!L){moveSel=null;drawing=null;C().render();return}
    const dx=Math.round(p.x-drawing.sx),dy=Math.round(p.y-drawing.sy);
    ms.dx=dx;ms.dy=dy;if(dx||dy)ms.moved=true;
    try{
      const ctx=L.canvas.getContext('2d');
      ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,L.canvas.width,L.canvas.height);
      ctx.drawImage(ms.base||ms.backup,0,0);ctx.drawImage(ms.src,dx-(L.x||0),dy-(L.y||0));ctx.restore();
      if(ms.selBackup){
        const sc=C().selCanvas,sctx=sc.getContext('2d');
        sctx.save();sctx.setTransform(1,0,0,1,0,0);sctx.clearRect(0,0,sc.width,sc.height);sctx.drawImage(ms.selBackup,dx,dy);sctx.restore();
        const bp=ms.selPathBackup;
        if(bp){
          if(bp.kind==='rect'||bp.kind==='ellipse')S().selPath={...bp,x:bp.x+dx,y:bp.y+dy};
          else if(bp.kind==='poly'&&bp.pts)S().selPath={kind:'poly',pts:bp.pts.map(q=>({x:q.x+dx,y:q.y+dy}))};
          else S().selPath={kind:'mask'};
        }
      }
      if(L._style)delete L._style;
    }catch(e){}
    C().render();return;
  }
  if(drawing.kind==='moveGroup'){
    let ddx=Math.round(p.x-drawing.sx),ddy=Math.round(p.y-drawing.sy);if(e.shiftKey){if(Math.abs(ddx)>Math.abs(ddy))ddy=0;else ddx=0}
    drawing.dx=ddx;drawing.dy=ddy;for(const o of (drawing.leaves||[])){if(!C().isGroup(o.L)&&!o.L.adj){o.L.x=o.ox+ddx;o.L.y=o.oy+ddy}if(o.L.mask&&o.L.maskLink!==false)o.L._md=[ddx,ddy];if(o.L.fmask)o.L._fd=[ddx,ddy]}
    C().render();return;
  }
  if(drawing.kind==='rotate'){
    const d=drawing;let deg=(Math.atan2(p.y-d.cy,p.x-d.cx)-d.a0)*180/Math.PI;let to=d.r0+deg;if(e.shiftKey)to=Math.round(to/15)*15;to=Math.round((((to+180)%360+360)%360-180)*10)/10;
    if(Math.abs(to-d.r0)>0.05)d.moved=true;d.to=to;d.ses.apply(window.SupLayerXf.about(to-d.r0,d.cx,d.cy));C().render();
    try{const inp=document.querySelector('#optRot');if(inp&&document.activeElement!==inp)inp.value=to}catch(err){}
    return;
  }
  if(drawing.kind==='selmove'){let dx=p.x-drawing.sx,dy=p.y-drawing.sy;if(!drawing.moved&&Math.hypot(dx,dy)*(S().zoom||1)<3)return;drawing.moved=true;if(e.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}C().moveSel(drawing.b,drawing.path,dx,dy);C().drawOverlay();return}
  if(drawing.kind==='sel'){dragBox(drawing,p,e);C().drawOverlay();const x=ov().getContext('2d');
    const X=Math.min(drawing.x0,drawing.x1??drawing.x0),Y=Math.min(drawing.y0,drawing.y1??drawing.y0),W=Math.abs((drawing.x1??drawing.x0)-drawing.x0),H=Math.abs((drawing.y1??drawing.y0)-drawing.y0);
    strokePathHighVis(x,(xx)=>{if(drawing.ellipse)xx.ellipse(X+W/2,Y+H/2,Math.max(0.5,W/2),Math.max(0.5,H/2),0,0,Math.PI*2);else xx.rect(X,Y,Math.max(1,W),Math.max(1,H))},[6,4]);return}
  if(drawing.kind==='lasso'){drawLassoPoint(drawing,p);C().render();const x=ov().getContext('2d');
    const pts=(drawing.pts&&drawing.pts.length>1)?drawing.pts:[p];
    const start=pts[0];
    // main trail: smoothed pts + live rubber band to the exact cursor
    strokePathHighVis(x,(xx)=>{pts.forEach((q,i)=>i?xx.lineTo(q.x,q.y):xx.moveTo(q.x,q.y));xx.lineTo(p.x,p.y)},[6,4]);
    // faint closure hint: live cursor back to the start point, so you can see the loop close
    if(start&&Math.hypot(p.x-start.x,p.y-start.y)*(S().zoom||1)>8){const u=1/(S().zoom||1);x.save();x.strokeStyle='rgba(0,0,0,0.55)';x.lineWidth=1.2*u;x.setLineDash([2*u,4*u]);x.beginPath();x.moveTo(p.x,p.y);x.lineTo(start.x,start.y);x.stroke();x.strokeStyle='rgba(255,255,255,0.8)';x.lineWidth=u;x.setLineDash([2*u,4*u]);x.lineDashOffset=2*u;x.beginPath();x.moveTo(p.x,p.y);x.lineTo(start.x,start.y);x.stroke();x.restore()}
    return}
  if(drawing.kind==='crop'){drawing.x1=p.x;drawing.y1=p.y;C().render();const x=ov().getContext('2d');x.save();x.fillStyle='rgba(0,0,0,.5)';const X=Math.min(drawing.x0,drawing.x1),Y=Math.min(drawing.y0,drawing.y1),W=Math.abs(drawing.x1-drawing.x0),H=Math.abs(drawing.y1-drawing.y0);
    x.fillRect(0,0,S().docW,Y);x.fillRect(0,Y,X,H);x.fillRect(X+W,Y,S().docW-(X+W),H);x.fillRect(0,Y+H,S().docW,S().docH-(Y+H));x.strokeStyle='#00d4ff';x.lineWidth=2/(S().zoom||1);x.strokeRect(X,Y,W,H);x.restore();return}
  if(drawing.kind==='gradient'||drawing.kind==='shape'){if(drawing.kind==='shape')dragBox(drawing,p,e,S().shape.shape==='line');else{carry(drawing,p,'x0','y0');drawing.x1=p.x;drawing.y1=p.y}C().drawOverlay();const x=ov().getContext('2d');x.save();
    if(drawing.kind==='gradient'){const g=S().gradient;let gr=x.createLinearGradient(drawing.x0,drawing.y0,drawing.x1,drawing.y1);if(g.type==='radial'){const r=Math.hypot(drawing.x1-drawing.x0,drawing.y1-drawing.y0);gr=x.createRadialGradient(drawing.x0,drawing.y0,0,drawing.x0,drawing.y0,Math.max(1,r))}gr.addColorStop(0,g.c1);gr.addColorStop(1,g.c2);x.fillStyle=gr;x.fillRect(0,0,S().docW,S().docH)}
    else{const sh=S().shape;x.fillStyle=sh.fill;x.strokeStyle=sh.stroke;x.lineWidth=sh.strokeW;x.lineJoin='miter';const X=Math.min(drawing.x0,drawing.x1),Y=Math.min(drawing.y0,drawing.y1),W=Math.abs(drawing.x1-drawing.x0),H=Math.abs(drawing.y1-drawing.y0);
      const fr=shapePath(x,X,Y,W,H,sh.shape,drawing.x0,drawing.y0,drawing.x1,drawing.y1)||'nonzero';
      if(sh.shape==='line'){x.strokeStyle=sh.fill;x.lineWidth=Math.max(1,sh.strokeW);x.stroke()}else{if(sh.filled)x.fill(fr);if(sh.outline&&sh.strokeW>0)x.stroke()}}
    x.restore();return}
  if(drawing.kind==='patch'){window.SupHeal.patchMove(p,e);return}
  if(drawing.kind==='heal'){
    let evs=[e];try{if(e.getCoalescedEvents){const ce=e.getCoalescedEvents();if(ce&&ce.length)evs=ce}}catch(err){}
    const sz=(S().heal||{size:40}).size;
    for(const ce of evs){const q=toImg(ce),l=drawing.last,d=Math.hypot(q.x-l.x,q.y-l.y),n=Math.max(1,Math.ceil(d/(sz*0.15)));
      for(let i=1;i<=n;i++)stamp(drawing.mx,l.x+(q.x-l.x)*i/n,l.y+(q.y-l.y)*i/n,sz,100,'#ffffff',1);drawing.last=q}
    healPreview(drawing,p);return;
  }
  if(drawing.kind==='paint'&&drawing.st){
    if(drawing.snap){window.SupFeel.adjust(drawing,p,e);return}
    let evs=[e];try{if(e.getCoalescedEvents){const ce=e.getCoalescedEvents();if(ce&&ce.length)evs=ce}}catch(err){}
    const smoothOn=S().brushSmoothOn&&tool==='brush'&&!drawing.eraseRb;
    const f=smoothOn?1-Math.min(0.9,Math.max(0,((S().brushSmooth==null?35:S().brushSmooth)/100)*0.9)):1;
    let q=p;
    for(const ce of evs){
      const r=toImg(ce);r.pressure=ce.pressure;r.pointerType=ce.pointerType;
      if(drawing.trail){drawing.trail.push({x:r.x,y:r.y,p:r.pointerType==='pen'?r.pressure:1});steer(drawing,r,e)}
      if(smoothOn&&S().stabMode==='string'){
        // pulled string: the brush only moves once the cursor is a string's length away
        if(!drawing.smoothPt)drawing.smoothPt={x:drawing.last.x,y:drawing.last.y};
        const L=Math.max(2,+S().stringLen||30)/(S().zoom||1),dx=r.x-drawing.smoothPt.x,dy=r.y-drawing.smoothPt.y,d=Math.hypot(dx,dy);
        if(d>L){drawing.smoothPt={x:drawing.smoothPt.x+dx*(d-L)/d,y:drawing.smoothPt.y+dy*(d-L)/d}}else{q=null;continue}
        q={x:drawing.smoothPt.x,y:drawing.smoothPt.y,pressure:r.pressure,pointerType:r.pointerType}}
      else if(smoothOn){if(!drawing.smoothPt){drawing.smoothPt={x:drawing.last.x,y:drawing.last.y};drawing.smoothT=ce.timeStamp||performance.now()}
        // time-based: the same feel whatever rate your mouse, trackpad or pen reports at
        const now=ce.timeStamp||performance.now(),dt=Math.max(1,Math.min(50,now-(drawing.smoothT||now)));drawing.smoothT=now;
        const ft=1-Math.exp(-dt/smoothTau());
        drawing.smoothPt={x:drawing.smoothPt.x+(r.x-drawing.smoothPt.x)*ft,y:drawing.smoothPt.y+(r.y-drawing.smoothPt.y)*ft};drawing.rawPt={x:r.x,y:r.y,pressure:r.pressure,pointerType:r.pointerType};
        q={x:drawing.smoothPt.x,y:drawing.smoothPt.y,pressure:r.pressure,pointerType:r.pointerType}}
      else q=r;
      if(q)strokeAdd(drawing,q);
    }
    strokeFlush(drawing);
    if(q)drawing.last=q;drawing.cursor=p;if(drawing.trail&&window.SupFeel)window.SupFeel.watch(drawing,e);
    if(smoothOn&&S().stabMode!=='string')catchUp(drawing);
    if(!drawing._raf){drawing._raf=true;const dd=drawing;requestAnimationFrame(()=>{dd._raf=false;try{C().render()}catch(err){}
      try{if(drawing===dd&&dd.cursor){const x=ov().getContext('2d'),k=ov().width/S().docW,sz=strokeSize(tool);brushRing(dd.cursor,sz,tool);x.save();x.setTransform(k,0,0,k,0,0);x.lineWidth=1/k;if(S().stabMode==='string'&&dd.smoothPt){x.strokeStyle='#38cfffcc';x.setLineDash([4/k,3/k]);x.beginPath();x.moveTo(dd.smoothPt.x,dd.smoothPt.y);x.lineTo(dd.cursor.x,dd.cursor.y);x.stroke();x.setLineDash([]);x.fillStyle='#38cfff';x.beginPath();x.arc(dd.smoothPt.x,dd.smoothPt.y,3/k,0,7);x.fill()}x.restore()}}catch(err){}})}
    return;
  }
  if(drawing.kind==='paint'){
    let evs=[e];try{if(e.getCoalescedEvents){const ce=e.getCoalescedEvents();if(ce&&ce.length)evs=ce}}catch(err){}
    for(const ce of evs){const q=toImg(ce);if(Math.hypot(q.x-drawing.last.x,q.y-drawing.last.y)<0.7)continue;touchUp(tool,drawing.last,q);drawing.last=q}
    if(!drawing._raf){drawing._raf=true;const dd=drawing;dd.cursor=p;requestAnimationFrame(()=>{dd._raf=false;try{C().render();if(drawing===dd)brushRing(dd.cursor,strokeSize(tool),tool)}catch(err){}})}else drawing.cursor=p;
  }
}
function onUp(e){
  if(panning){panning=null;return}
  if(!drawing)return;
  const d=drawing;drawing=null;
  if(d.kind==='pick'){if(window.SupFeel&&window.SupFeel.loupe)window.SupFeel.loupe(null);try{window.SupUI.buildOptions();window.SupUI.refreshInspector()}catch(err){}return}
  if(d.kind==='ext'){const X=window.SupToolExt&&window.SupToolExt[d.tool];try{X&&X.up(toImg(e),e)}catch(err){console.warn(err)}return}
  if(d.kind==='trans-move'||d.kind==='trans-scale'){C().render();return}
  if(d.kind==='moveSel'){
    const ms=moveSel;moveSel=null;
    if(!ms){C().render();return}
    const L=C().getLayer(ms.layerId);
    if(!L){C().render();return}
    if(!ms.moved){
      // click without drag: restore pixels + selection (plain no-op)
      try{
        const ctx=L.canvas.getContext('2d');
        ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,L.canvas.width,L.canvas.height);ctx.drawImage(ms.backup,0,0);ctx.restore();
        if(ms.selBackup){
          const sc=C().selCanvas,sctx=sc.getContext('2d');
          sctx.save();sctx.setTransform(1,0,0,1,0,0);sctx.clearRect(0,0,sc.width,sc.height);sctx.drawImage(ms.selBackup,0,0);sctx.restore();
          S().selPath=ms.selPathBackup;
        }
      }catch(e){}
      C().render();return;
    }
    // pixels dragged past the page edge stay on the layer
    try{const b=ms.box;if(b&&C().growTo(L,b.x+ms.dx,b.y+ms.dy,b.x+b.w+ms.dx,b.y+b.h+ms.dy)){const g=L.canvas.getContext('2d');g.save();g.clearRect(0,0,L.canvas.width,L.canvas.height);g.drawImage(ms.base,ms.lx-(L.x||0),ms.ly-(L.y||0));g.drawImage(ms.src,ms.dx-(L.x||0),ms.dy-(L.y||0));g.restore()}}catch(e){}
    try{C().rebakePristine(L)}catch(e){}
    try{if(window.SupFX&&window.SupFX.gradeForgetBase)window.SupFX.gradeForgetBase()}catch(e){}
    C().pushHistory('Move selection');C().render();return;
  }
  if(d.kind==='move'){ // a plain click moves nothing and leaves no undo step
    const L=C().findItem(d.id),m=L&&(L._md||[(L.x||0)-d.ox,(L.y||0)-d.oy]);if(L&&L._md){delete L._md;C().shiftMask(L,m[0],m[1])}if(L&&L._fd){delete L._fd;C().shiftFm(L,m[0],m[1])}if(m&&(m[0]||m[1]))C().pushHistory('Move layer');C().render();return}
  if(d.kind==='moveGroup'){for(const o of d.leaves)if(o.L._md){const m=o.L._md;delete o.L._md;C().shiftMask(o.L,m[0],m[1])}for(const o of d.leaves)if(o.L._fd){const m=o.L._fd;delete o.L._fd;C().shiftFm(o.L,m[0],m[1])}if(d.dx||d.dy)C().pushHistory('Move folder');C().render();return}
  if(d.kind==='rotate'){if(d.moved)d.ses.commit('Rotate layer');else d.ses.cancel();C().render();try{window.refreshLayersUI()}catch(e){}try{window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}return}
  if(d.kind==='selmove'){if(!d.moved){clickDeselect(d);return}if(!C().hasSel())S().selPath=null;C().pushHistory('Move outline');C().render();maybeAutoXform();return}
  if(d.kind==='sel'){
    const x1=d.x1??d.x0,y1=d.y1??d.y0;const w=x1-d.x0,h=y1-d.y0;
    if(Math.abs(w)>3&&Math.abs(h)>3){C().selFromRect(d.x0,d.y0,w,h,d.mode||'replace',d.ellipse,S().feather);C().pushHistory(d.ellipse?'Elliptical marquee':'Rectangular marquee');if(!d.additive&&!d.subtractive)maybeAutoXform()}
    else clickDeselect(d);
    return;
  }
  if(d.kind==='lasso'){
    try{const pu=toImg(e);const lr=d.raw&&d.raw[d.raw.length-1];
      if(pu&&lr&&(Math.hypot(pu.x-lr.x,pu.y-lr.y)>1.2))d.raw.push({x:pu.x,y:pu.y})}catch(err){}
    // Commit EXACTLY what the preview drew: lassoDisplayPts(raw) is the same
    // transform the preview strokes every move. Do NOT run a second Chaikin
    // pass here — the old extra closed-Chaikin shrank/rounded the loop so the
    // committed edge visibly sat inside the line you drew.
    let pts=(d.raw&&d.raw.length>2?lassoDisplayPts(d.raw):d.pts);
    // a click (or a tiny wiggle) is not a lasso: treat it as "deselect"
    const spanBig=(()=>{const r=d.raw||d.pts||[];if(r.length<3)return false;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const q of r){if(q.x<x0)x0=q.x;if(q.x>x1)x1=q.x;if(q.y<y0)y0=q.y;if(q.y>y1)y1=q.y}return (x1-x0)>3||(y1-y0)>3})();
    if(pts.length>2&&spanBig){C().selFromPolygon(pts,d.mode||'replace');C().pushHistory('Lasso');if(d.patch)window.SupUI.buildOptions();else if(!d.additive&&!d.subtractive)maybeAutoXform()}
    else clickDeselect(d);
    return;
  }
  if(d.kind==='crop'){
    const X=Math.round(Math.min(d.x0,d.x1)),Y=Math.round(Math.min(d.y0,d.y1)),W=Math.round(Math.abs(d.x1-d.x0)),H=Math.round(Math.abs(d.y1-d.y0));
    if(W>3&&H>3){C().cropTo(X,Y,W,H,'Crop');try{C().fitZoom()}catch(e){}}else C().render();
    return;
  }
  if(d.kind==='shape'){
    const W=Math.abs(d.x1-d.x0),H=Math.abs(d.y1-d.y0);if(W<3&&H<3){C().render();return}
    // a live shape layer: its points, colours and line stay editable (Pen tool › Edit, or Free Transform)
    const sh=S().shape;window.SupVector.addShape(sh.shape,d.x0,d.y0,d.x1,d.y1,{fill:sh.fill,fillOn:sh.shape!=='line'&&!!sh.filled,stroke:sh.shape==='line'?sh.fill:sh.stroke,width:sh.shape==='line'?Math.max(1,+sh.strokeW||1):sh.outline?+sh.strokeW||0:0});return;
  }
  if(d.kind==='heal'){healCommit(d);return}
  if(d.kind==='patch'){window.SupHeal.patchUp();return}
  if(d.kind==='paint'){if(d.st)strokeEnd(d);guard=null;try{C().endStrokeCache()}catch(e){}try{C().rebakePristine()}catch(e){}
    if(d.hold)clearTimeout(d.hold);C().pushHistory(d.snap&&d.tool==='brush'?'Perfect '+d.snap.name:d.eraseRb?'Erase':{brush:'Brush',eraser:'Erase',clone:'Clone stamp',healbrush:'Healing brush',blur:'Blur brush',sharpen:'Sharpen brush',smudge:'Smudge',bgerase:'Background eraser',dodge:'Dodge',burn:'Burn',sponge:'Sponge',recolor:'Color replacement',histbrush:'History brush',patstamp:'Pattern stamp'}[d.tool]||d.tool);C().render();smudgePick=null;return}
}
function pickColor(p,e){
  try{
    // sample size (Point, 3×3 … 101×101 average) and source (all layers / current layer / layers below)
    const from=S().eyeFrom||'all',n=Math.max(1,Math.min(101,(S().eyeSize|0)||1));
    let src;
    if(from==='layer'||from==='below'){
      const A=C().getActive();
      if(A&&A.canvas&&from==='layer'){src=C().mkCanvas(S().docW,S().docH);const g=src.getContext('2d');g.drawImage(A.canvas,A.x||0,A.y||0)}
      else if(A&&from==='below'){src=C().mkCanvas(S().docW,S().docH);const g=src.getContext('2d');const list=[];C().eachLeaf(null,(L)=>{list.push(L)});
        for(const L of list){if(L.id===A.id)break;if(L.visible===false||!L.canvas)continue;g.globalAlpha=L.opacity==null?1:L.opacity;g.drawImage(L.canvas,L.x||0,L.y||0)}}
    }
    const flat=src||(C().getFlatCached?C().getFlatCached():C().getFlatCanvas());
    const h=(n-1)>>1,ix=Math.max(0,Math.min(flat.width-1,Math.round(p.x))),iy=Math.max(0,Math.min(flat.height-1,Math.round(p.y)));
    const x0=Math.max(0,ix-h),y0=Math.max(0,iy-h),x1=Math.min(flat.width,ix+h+1),y1=Math.min(flat.height,iy+h+1);
    const d=flat.getContext('2d').getImageData(x0,y0,Math.max(1,x1-x0),Math.max(1,y1-y0)).data;
    let r=0,g=0,b=0,a=0;for(let i=0;i<d.length;i+=4){const w=d[i+3];r+=d[i]*w;g+=d[i+1]*w;b+=d[i+2]*w;a+=w}
    if(a<=0){C().toast('Nothing to pick there (transparent)');return}
    const hex=C().rgbToHex(Math.round(r/a),Math.round(g/a),Math.round(b/a));
    takeColor(hex,e.altKey);
  }catch(err){console.warn(err)}
}
// a picked color becomes the brush color, or the background color
function takeColor(hex,back){
  if(back){S().back=hex;const b=$('#backColorInput');if(b)b.value=hex}
  else{S().fore=hex;const f=$('#foreColorInput');if(f)f.value=hex;const hx=$('#hexInput');if(hx)hx.value=hex;window.SupUI?.syncColorUI?.()}
  supHint(`Picked ${hex}`);
}
// ---------- outline tool (non-destructive layer fx, follows the artwork) ----------
function outState(){S().outline=S().outline||{size:14,color:'#ffffff',position:'outside',opacity:100};return S().outline}
function outlineFx(L){
  let fx;try{fx=window.SupStyle?JSON.parse(JSON.stringify(window.SupStyle.normFx(L.fx))):JSON.parse(JSON.stringify(L.fx||{}))}catch(e){fx={}}
  return fx;
}
function outlineApply(L,push){
  if(!L||L.locked)return false;
  if(C().isGroup&&C().isGroup(L))return false;
  const st=outState();
  const want={on:true,size:Math.max(1,Math.round(st.size)),color:st.color,position:st.position,opacity:st.opacity};
  // no-op guard: re-applying the identical outline (e.g. re-selecting the
  // tool) must not push a duplicate history entry — that silently destroys
  // the redo stack (undo, click outline, redo says "Nothing to redo")
  try{
    const cur=window.SupStyle?window.SupStyle.normFx(L.fx).stroke:(L.fx||{}).stroke;
    if(cur&&cur.on===true&&cur.size===want.size&&cur.color===want.color&&cur.position===want.position&&cur.opacity===want.opacity)return true;
  }catch(e){}
  const fx=outlineFx(L);
  fx.stroke={on:true,size:want.size,color:want.color,position:want.position,opacity:want.opacity};
  L.fx=fx;if(L._style)delete L._style;
  C().render();if(push)C().pushHistory('Outline');
  return true;
}
function outlineClear(push){
  const L=C().getActive();if(!L||L.locked)return;
  if(C().isGroup&&C().isGroup(L)){C().toast('Outline works on layers — select a layer inside the folder');return}
  const fx=outlineFx(L);
  fx.stroke=fx.stroke||{size:14,color:'#ffffff',position:'outside',opacity:100};
  fx.stroke.on=false;
  L.fx=fx;if(L._style)delete L._style;
  C().render();if(push!==false)C().pushHistory('Clear outline');
}
// topmost visible leaf whose own pixels cover the doc point (for click-to-outline)
function findLeafAt(dx,dy){
  const kids=(arr)=>{
    for(let i=arr.length-1;i>=0;i--){
      const L=arr[i];
      if(!L||L.visible===false)continue;
      if(L.type==='group'||(C().isGroup&&C().isGroup(L))){const f=kids(L.children||[]);if(f)return f;continue}
      if(!L.canvas||L.adj)continue;
      let q={x:dx-(L.x||0),y:dy-(L.y||0)};if(L.rot){const w=L.canvas.width/2,h=L.canvas.height/2,a=-L.rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),u=q.x-w,v=q.y-h;q={x:u*c-v*s+w,y:u*s+v*c+h}}
      if(L.textSpec&&q.x>=0&&q.y>=0&&q.x<L.canvas.width&&q.y<L.canvas.height&&L.canvas.width*L.canvas.height<S().docW*S().docH*0.7)return L; // text: anywhere in its box
      const x=Math.floor(q.x),y=Math.floor(q.y);
      if(x<0||y<0||x>=L.canvas.width||y>=L.canvas.height)continue;
      try{
        const a=L.canvas.getContext('2d',{willReadFrequently:true}).getImageData(x,y,1,1).data[3];
        if(a>16&&(!L.mask||C().effectiveMask(L).getContext('2d',{willReadFrequently:true}).getImageData(Math.floor(dx),Math.floor(dy),1,1).data[3]>16))return L;
      }catch(e){}
    }
    return null;
  };
  try{return kids(S().layers)}catch(e){return null}
}
function outlinePick(p){
  const hit=findLeafAt(p.x,p.y);
  if(!hit){supHint('Click a drawing to outline it');return}
  if(hit.id!==S().activeId){
    S().activeId=hit.id;
    try{window.refreshLayersUI()}catch(e){}
    try{window.SupUI&&window.SupUI.refreshInspector&&window.SupUI.refreshInspector()}catch(e){}
  }
  outlineApply(hit,true);
}
// a sample stroke with the current brush, for the settings panel
function previewStroke(g,pts,z){
  const o=strokeOpts('brush');o.size=Math.max(1,o.size*z);const c=C().mkCanvas(g.canvas.width,g.canvas.height),st={bx:c.getContext('2d'),opts:o,color:lum(o.color)>225?'#333333':o.color,ox:0,oy:0,t:{isMask:false},carry:0,step:Math.max(0.5,o.size*Math.max(1,Math.min(1000,o.spacing??12))/100)};const m=S().sym,keep=m&&m.mode;if(m)m.mode='off';
  try{stDab(st,pts[0][0],pts[0][1],0);stWalk(st,pts.map(p=>({x:p[0],y:p[1]})))}finally{if(m)m.mode=keep}g.globalAlpha=o.opacity/100;g.drawImage(c,0,0);g.globalAlpha=1;
}
window.SupTools={carry,_press:(e)=>{onDown(e);if(drawing&&e.isPrimary!==false)try{ov().setPointerCapture(e.pointerId)}catch(x){}},ROUND,brushRing,toImg,strokeRedraw,forgetEnd:()=>{lastEnd=null},glide:(f)=>{const v=document.querySelector('#viewPortEl').getBoundingClientRect();smoothZoom(f,v.left+v.width/2,v.top+v.height/2)},dropFill(p){if(!leafOrToast('Fill'))return false;fillAt(p);return true},takeColor,previewStroke,_drawing:()=>drawing,bindCanvas,startTransform,commitTransform,cancelTransform,floodFill,stamp,lassoUndoPoint,isLassoDrawing:()=>!!(drawing&&drawing.kind==='lasso'),cancelDrawing(){if(!drawing)return false;const d=drawing;drawing=null;if(d.kind!=='ext')dropStroke(d);C().render();return true},findLeafAt,activeTarget,lockedOf,shown,leafOrToast,strokeSize,forgetGrown:()=>{grown=null},undoGrown:()=>{if(!grown)return false;Object.assign(grown.L,grown.was);grown=null;return true},maybeAutoXform,outlineApply,outlineClear,outlinePick,nudgeSelection,pointInSel,cancelMoveSel:()=>{try{if(moveSel){const L=C().getLayer(moveSel.layerId);if(L){const ctx=L.canvas.getContext('2d');ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,L.canvas.width,L.canvas.height);ctx.drawImage(moveSel.backup,0,0);ctx.restore()}if(moveSel.selBackup){const sc=C().selCanvas,sctx=sc.getContext('2d');sctx.save();sctx.setTransform(1,0,0,1,0,0);sctx.clearRect(0,0,sc.width,sc.height);sctx.drawImage(moveSel.selBackup,0,0);sctx.restore();S().selPath=moveSel.selPathBackup}}moveSel=null;if(drawing&&drawing.kind==='moveSel')drawing=null;C().render()}catch(e){}}};
})();
