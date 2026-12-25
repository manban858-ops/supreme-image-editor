/* Supreme healing — the Healing Brush and the Patch tool.
   Both copy texture from a good place and let the colours and light of the damaged place flow in from its border. The copied pixels get
   a correction that equals "picture minus copy" along the border and is as smooth as possible inside (a membrane, solved coarse to fine).
   The brush itself is the clone stamp's stroke (supreme-tools.js); finish() turns the painted copy into a healed one on release.
   Exposes window.SupHeal = {heal, finish, own, patchDown, patchMove, patchUp, patchCancel, overlay}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,clamp=(v,a,b)=>v<a?a:v>b?b:v;
/* J: {w,h,src,dst (RGBA), m (0-255: how strongly each pixel is healed), diffusion 1-7, strict}. Returns RGBA: healed colours, alpha = m × source alpha.
   strict: places of the border where the two pictures show different things (an edge that doesn't quite meet) are left out, or their colour would smear inwards. */
function heal(J){const {w,h,src,dst,m}=J,W=w+2,H=h+2,N=W*H,dif=clamp(J.diffusion|0||5,1,7),out=new Uint8ClampedArray(w*h*4);
  // 1 = to be worked out, 2 = known difference on the ring round the area (padded by one cell so neighbours never need a bounds check)
  let st=new Uint8Array(N),u=new Float32Array(N*3);
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++)if(m[i]&&src[i*4+3]>7)st[(y+1)*W+x+1]=1;
  const ring=[];for(let pass=0;pass<2;pass++){const add=[];for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const k=(y+1)*W+x+1;if(st[k]||m[i]||src[i*4+3]<8||dst[i*4+3]<8)continue;const v=pass?2:1;if(st[k-1]===v||st[k+1]===v||st[k-W]===v||st[k+W]===v)add.push(k)}for(const k of add){st[k]=2;ring.push(k)}}
  let mean=[0,0,0];
  if(ring.length){const raw=new Float32Array(N*3);for(const k of ring){const x=k%W-1,y=(k/W|0)-1,j=(y*w+x)*4;for(let c=0;c<3;c++)raw[k*3+c]=dst[j+c]-src[j+c]}
    if(J.strict&&ring.length>12){const mid=(a)=>{a.sort((p,q)=>p-q);return a[a.length>>1]},md=[0,1,2].map(c=>mid(ring.map(k=>raw[k*3+c]))),dev=(k)=>Math.max(Math.abs(raw[k*3]-md[0]),Math.abs(raw[k*3+1]-md[1]),Math.abs(raw[k*3+2]-md[2])),lim=Math.max(16,2.5*mid(ring.map(dev))),bad=new Set(ring.filter(k=>dev(k)>lim)),most=ring.length*.12; // only short stretches: along a long one the border is right and the copy is not
      while(bad.size){const run=[bad.values().next().value];bad.delete(run[0]);for(let q=0;q<run.length;q++)for(const d of [1,-1,W,-W,W+1,W-1,-W+1,-W-1])if(bad.delete(run[q]+d))run.push(run[q]+d);if(run.length<=most)for(const k of run)st[k]=0}
      const ok=ring.filter(k=>st[k]===2);ring.length=0;for(const k of ok)ring.push(k)}
    // grain on the border would leave streaks: average each value with its neighbours on the ring
    for(const k of ring){let n=0,a=0,b=0,d=0;const x=k%W,y=k/W|0;for(let yy=Math.max(1,y-2);yy<=Math.min(h,y+2);yy++)for(let xx=Math.max(1,x-2);xx<=Math.min(w,x+2);xx++){const q=yy*W+xx;if(st[q]===2){n++;a+=raw[q*3];b+=raw[q*3+1];d+=raw[q*3+2]}}u[k*3]=a/n;u[k*3+1]=b/n;u[k*3+2]=d/n;mean[0]+=raw[k*3];mean[1]+=raw[k*3+1];mean[2]+=raw[k*3+2]}
    mean=mean.map(v=>v/ring.length);solve(st,u,W,H,[0,.05,.012,.003,.0008,.00005,.00001,0][dif],mean)}
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const k=(y+1)*W+x+1;if(st[k]!==1)continue;const j=i*4;for(let c=0;c<3;c++)out[j+c]=src[j+c]+u[k*3+c];out[j+3]=Math.round(m[i]*src[j+3]/255)}
  return out}
/* fills the unknown cells: a smaller copy first, then this one starting from it */
function solve(st,u,W,H,lam,mean){
  const idx=[];for(let k=0;k<st.length;k++)if(st[k]===1)idx.push(k);if(!idx.length)return;
  const w=W-2,h=H-2;let guess=false;
  if(Math.min(w,h)>5&&idx.length>24){const cw=(w+1)>>1,ch=(h+1)>>1,CW=cw+2,CH=ch+2,cs=new Uint8Array(CW*CH),cu=new Float32Array(CW*CH*3),cn=new Uint8Array(CW*CH);
    for(let y=1;y<=h;y++)for(let x=1;x<=w;x++){const k=y*W+x,s=st[k];if(!s)continue;const q=((y+1)>>1)*CW+((x+1)>>1);if(s===2){cs[q]=2;cn[q]++;cu[q*3]+=u[k*3];cu[q*3+1]+=u[k*3+1];cu[q*3+2]+=u[k*3+2]}else if(!cs[q])cs[q]=1}
    for(let q=0;q<cs.length;q++)if(cn[q])for(let c=0;c<3;c++)cu[q*3+c]/=cn[q];
    solve(cs,cu,CW,CH,lam*4,mean);guess=true;
    for(const k of idx){const x=k%W,y=k/W|0,qx=(x+1)>>1,qy=(y+1)>>1,dx=x&1?-1:1,dy=y&1?-1:1;let n=0,a=0,b=0,d=0;const t=(q,g)=>{if(cs[q]){n+=g;a+=cu[q*3]*g;b+=cu[q*3+1]*g;d+=cu[q*3+2]*g}};
      t(qy*CW+qx,9);t(qy*CW+qx+dx,3);t((qy+dy)*CW+qx,3);t((qy+dy)*CW+qx+dx,1);u[k*3]=a/n;u[k*3+1]=b/n;u[k*3+2]=d/n}}
  if(!guess)for(const k of idx){u[k*3]=mean[0];u[k*3+1]=mean[1];u[k*3+2]=mean[2]}
  const n=idx.length,it=guess?(n>4e5?6:n>6e4?10:16):120,om=guess?1.5:1.6,l0=lam*mean[0],l1=lam*mean[1],l2=lam*mean[2];
  for(let s=0;s<it;s++){const f=s&1;for(let p=0;p<n;p++){const k=idx[f?n-1-p:p];let c=lam,a=l0,b=l1,d=l2,q=k-1;if(st[q]){c++;a+=u[q*3];b+=u[q*3+1];d+=u[q*3+2]}q=k+1;if(st[q]){c++;a+=u[q*3];b+=u[q*3+1];d+=u[q*3+2]}q=k-W;if(st[q]){c++;a+=u[q*3];b+=u[q*3+1];d+=u[q*3+2]}q=k+W;if(st[q]){c++;a+=u[q*3];b+=u[q*3+1];d+=u[q*3+2]}
      if(c>0){const o=k*3;u[o]+=om*(a/c-u[o]);u[o+1]+=om*(b/c-u[o+1]);u[o+2]+=om*(d/c-u[o+2])}}}}
const MODES=[['source-over','Normal'],['replace','Replace'],['multiply','Multiply'],['screen','Screen'],['darken','Darken'],['lighten','Lighten'],['color','Color'],['luminosity','Luminosity']];
const own=()=>{const s=S(),d={size:60,hardness:70,aligned:true,sample:'current',mode:'source-over',diffusion:5};return s.healBrush?s.healBrush:(s.healBrush=d)},pat=()=>{const s=S();return s.patchTool||(s.patchTool={use:'source',diffusion:5,opacity:100})};
const mk=(w,h)=>C().mkCanvas(w,h),ctxOf=(c)=>c.getContext('2d',{willReadFrequently:true});
function px(c,dx,dy,w,h){const t=mk(w,h),g=ctxOf(t);g.drawImage(c,dx,dy);return g.getImageData(0,0,w,h).data}
function toCanvas(d,w,h){const t=mk(w,h);t.getContext('2d').putImageData(new ImageData(d,w,h),0,0);return t}
// how strongly each pixel is healed: the painted buffer or the selection
function alpha(d,n){const m=new Uint8Array(n);let any=false;for(let i=0;i<n;i++){m[i]=d[i*4+3];if(m[i])any=true}return any?m:null}
/* the healing brush's stroke is over: st is the stroke of supreme-tools.js (base = the layer before it, buf = where it was painted, src = the copied picture) */
function finish(st){const B=st.all,o=st.opts.heal;if(!B||!st.src)return;const W=st.cv.width,H=st.cv.height,x0=clamp(B[0]-4,0,W),y0=clamp(B[1]-4,0,H),w=clamp(B[2]+4,0,W)-x0,h=clamp(B[3]+4,0,H)-y0;if(w<1||h<1)return;
  const t=mk(w,h),g=ctxOf(t);g.drawImage(st.buf,-x0,-y0);if(st.sel){g.globalCompositeOperation='destination-in';g.drawImage(st.sel,-x0-st.ox,-y0-st.oy)}
  const m=alpha(g.getImageData(0,0,w,h).data,w*h);if(!m)return;
  const src=px(st.src.c,st.src.dx-x0,st.src.dy-y0,w,h);let pic;
  if(o.mode==='replace'){for(let i=0;i<w*h;i++)src[i*4+3]=Math.round(src[i*4+3]*m[i]/255);pic=toCanvas(src,w,h)}
  else{const dst=st.src.all?px(st.src.c,-x0-st.ox,-y0-st.oy,w,h):px(st.base,-x0,-y0,w,h);pic=toCanvas(heal({w,h,src,dst,m,diffusion:o.diffusion}),w,h)}
  const v0=st.cv._v|0,V0=C().verOf(st.cv);put(st.ctx,st.base,pic,x0,y0,w,h,o.mode,st.opts.opacity);C().touched(st.cv,V0,x0,y0,x0+w,y0+h);if(st.t.isMask)try{(st.t.fm?C().fmPatch:C().maskPatch)(st.t.layer,x0,y0,w,h,v0)}catch(e){}}
function put(ctx,base,pic,x,y,w,h,mode,op){ctx.save();ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';if(base){ctx.clearRect(x,y,w,h);ctx.drawImage(base,x,y,w,h,x,y,w,h)}
  ctx.globalCompositeOperation=mode&&mode!=='replace'?mode:'source-over';ctx.globalAlpha=clamp((op==null?100:op)/100,0,1);ctx.drawImage(pic,x,y);ctx.restore()}
/* ---------- Spot healing ----------
   Looks at the ring round the painted spot and finds the place nearby whose ring fits best, and whose middle holds nothing that its ring doesn't
   hint at. That place is copied, and the colours of the border flow in. Only the surroundings are looked at, so it takes no longer in a large picture.
   Returns false when there is no such place, or none that fits better than `most` (the caller rebuilds the area piece by piece then), null when nothing was painted. */
function spot(T,mask,most){
  const b=C().alphaBounds(mask,8);if(!b)return null;const cv=T.canvas,big=Math.max(b.w,b.h),band=clamp(Math.round(big*.16),3,16),reach=clamp(Math.round(big*2.4),70,520);
  const X0=Math.max(0,T.ox,b.x-band-reach),Y0=Math.max(0,T.oy,b.y-band-reach),WW=Math.min(S().docW,T.ox+cv.width,b.x+b.w+band+reach)-X0,HH=Math.min(S().docH,T.oy+cv.height,b.y+b.h+band+reach)-Y0;if(WW<8||HH<8)return false;
  // the surroundings at 1/k size: premultiplied colours, so empty places count as a colour of their own
  const view=(k)=>{const w=Math.ceil(WW/k),h=Math.ceil(HH/k),n=w*h,t=mk(w,h),g=ctxOf(t);g.imageSmoothingQuality='high';g.drawImage(cv,X0-T.ox,Y0-T.oy,w*k,h*k,0,0,w,h);const d=g.getImageData(0,0,w,h).data,P=new Float32Array(n*4);
    for(let i=0;i<n*4;i+=4){const a=d[i+3]/255;P[i]=d[i]*a;P[i+1]=d[i+1]*a;P[i+2]=d[i+2]*a;P[i+3]=d[i+3]}
    g.globalCompositeOperation='copy';g.drawImage(mask,X0,Y0,w*k,h*k,0,0,w,h);const q=g.getImageData(0,0,w,h).data;let M=new Uint8Array(n);for(let i=0;i<n;i++)M[i]=q[i*4+3]>2?1:0;
    const grow=(A,r)=>{const B=new Uint8Array(n),D=new Uint8Array(n);for(let y=0;y<h;y++){let last=-1e9;for(let x=0;x<w;x++){if(A[y*w+x])last=x;if(x-last<=r)B[y*w+x]=1}last=1e9;for(let x=w-1;x>=0;x--){if(A[y*w+x])last=x;if(last-x<=r)B[y*w+x]=1}}for(let x=0;x<w;x++){let last=-1e9;for(let y=0;y<h;y++){if(B[y*w+x])last=y;if(y-last<=r)D[y*w+x]=1}last=1e9;for(let y=h-1;y>=0;y--){if(B[y*w+x])last=y;if(last-y<=r)D[y*w+x]=1}}return D};
    M=grow(M,1);const R=grow(M,Math.max(2,Math.round(band/k)));return {w,h,P,M,R}};
  const pick=(V,nr,ni)=>{const r=[],i=[],n=V.w*V.h;for(let p=0;p<n;p++)if(V.M[p])i.push(p);else if(V.R[p])r.push(p);const thin=(a,m)=>{if(a.length<=m)return a;const o=[],s=a.length/m;for(let q=0;q<m;q++)o.push(a[(q*s+(q*7919%97)/97*s)|0]);return o};return {r:thin(r,nr),i:thin(i,ni)}};
  /* how badly the place (dx, dy) away fits: difference of the two rings (a plain shift of colour is cheap, it is corrected later) and what is odd about its middle */
  const cost=(V,Q,dx,dy)=>{const {w,h,P,M}=V,off=dy*w+dx,at=(p)=>{const x=p%w+dx,y=(p/w|0)+dy;return x<0||y<0||x>=w||y>=h||M[p+off]?-1:(p+off)*4};
    let a0=0,a1=0,a2=0,a3=0,ss=0,r0=0,r1=0,r2=0,r3=0,rs=0;const n=Q.r.length,m=Q.i.length;
    for(let q=0;q<m;q+=5)if(at(Q.i[q])<0)return Infinity;
    for(let q=0;q<n;q++){const p=Q.r[q],s=at(p);if(s<0)return Infinity;const t=p*4,u=P[s],v=P[s+1],c=P[s+2],e=P[s+3],d0=u-P[t],d1=v-P[t+1],d2=c-P[t+2],d3=e-P[t+3];a0+=d0;a1+=d1;a2+=d2;a3+=d3;ss+=d0*d0+d1*d1+d2*d2+d3*d3;r0+=u;r1+=v;r2+=c;r3+=e;rs+=u*u+v*v+c*c+e*e}
    a0/=n;a1/=n;a2/=n;a3/=n;r0/=n;r1/=n;r2/=n;r3/=n;const m2=a0*a0+a1*a1+a2*a2+a3*a3,dif=ss/n-m2,vr=rs/n-(r0*r0+r1*r1+r2*r2+r3*r3);
    let i0=0,i1=0,i2=0,i3=0,is=0;for(let q=0;q<m;q++){const s=at(Q.i[q]);if(s<0)return Infinity;const u=P[s],v=P[s+1],c=P[s+2],e=P[s+3];i0+=u;i1+=v;i2+=c;i3+=e;is+=u*u+v*v+c*c+e*e}
    i0/=m;i1/=m;i2/=m;i3/=m;const vi=is/m-(i0*i0+i1*i1+i2*i2+i3*i3),odd=(i0-r0)*(i0-r0)+(i1-r1)*(i1-r1)+(i2-r2)*(i2-r2)+(i3-r3)*(i3-r3);
    return dif+.2*m2+.4*Math.max(0,vi-1.15*vr)+.3*odd};
  const k=Math.max(1,Math.ceil(big/36)),V=view(k),Q=pick(V,130,60);if(Q.r.length<6||!Q.i.length)return false;const RR=Math.ceil(reach/k),far=(dx,dy,r)=>1+.2*Math.hypot(dx,dy)/r;let top=[];
  for(let dy=-RR;dy<=RR;dy++)for(let dx=-RR;dx<=RR;dx++){if(!dx&&!dy)continue;let c=cost(V,Q,dx,dy);if(c===Infinity)continue;c=(c+1)*far(dx,dy,RR);if(top.length<8||c<top[top.length-1].c){const near=top.findIndex(q=>Math.abs(q.dx-dx)<3&&Math.abs(q.dy-dy)<3);if(near>=0){if(top[near].c<=c)continue;top.splice(near,1)}top.push({dx,dy,c});top.sort((p,q)=>p.c-q.c);if(top.length>8)top.pop()}}
  if(!top.length)return false;
  let best=null,U=V,Z=Q;if(k>1){U=view(1);Z=pick(U,320,140)}
  for(const t of top.slice(0,k>1?5:1))for(let ey=k>1?-k:0;ey<=(k>1?k:0);ey++)for(let ex=k>1?-k:0;ex<=(k>1?k:0);ex++){const dx=t.dx*k+ex,dy=t.dy*k+ey;let c=cost(U,Z,dx,dy);if(c===Infinity)continue;c=(c+1)*far(dx,dy,reach);if(!best||c<best.c)best={dx,dy,c}}
  if(!best||most&&best.c>most)return false;
  const x0=Math.max(X0,b.x-4),y0=Math.max(Y0,b.y-4),w=Math.min(X0+WW,b.x+b.w+4)-x0,h=Math.min(Y0+HH,b.y+b.h+4)-y0;if(w<1||h<1)return null;
  const m=alpha(px(mask,-x0,-y0,w,h),w*h);if(!m)return null;const full=new Uint8Array(m.length).fill(0);for(let i=0;i<m.length;i++)full[i]=m[i]?255:0;
  const src=px(cv,T.ox-x0-best.dx,T.oy-y0-best.dy,w,h),dst=px(cv,T.ox-x0,T.oy-y0,w,h),out=heal({w,h,src,dst,m:full,diffusion:6,strict:true});
  for(let i=0;i<m.length;i++){const j=i*4,u=m[i]/255;if(!u){continue}const a=dst[j+3]*(1-u)+out[j+3]*u;if(a<.5){dst[j]=dst[j+1]=dst[j+2]=dst[j+3]=0;continue}for(let c=0;c<3;c++)dst[j+c]=(dst[j+c]*dst[j+3]*(1-u)+out[j+c]*out[j+3]*u)/a;dst[j+3]=a}
  const V0=C().verOf(cv),v0=cv._v|0;T.ctx.save();T.ctx.setTransform(1,0,0,1,0,0);T.ctx.putImageData(new ImageData(dst,w,h),x0-T.ox,y0-T.oy);T.ctx.restore();C().touched(cv,V0,x0-T.ox,y0-T.oy,x0-T.ox+w,y0-T.oy+h);if(T.isMask)try{(T.fm?C().fmPatch:C().maskPatch)(T.layer,x0,y0,w,h,v0)}catch(e){}
  return {dx:best.dx,dy:best.dy,cost:best.c,k}}
/* ---------- Patch ----------
   Source: the selection marks the damage; drag it onto a good place and let go. Destination: the selection marks a good place; drag it onto the damage. */
let P=null;
function patchDown(p){const T=window.SupTools.activeTarget();if(!T)return false;const b=C().selBounds();if(!b)return false;const o=pat();
  const x0=Math.max(0,b.x-4),y0=Math.max(0,b.y-4),w=Math.min(S().docW,b.x+b.w+4)-x0,h=Math.min(S().docH,b.y+b.h+4)-y0;
  const sel=mk(w,h);sel.getContext('2d').drawImage(C().selCanvas,-x0,-y0);
  P={T,o:Object.assign({},o),p0:p,dx:0,dy:0,x0,y0,w,h,sel,path:C().maskContourPath(),pre:mk(w,h),raf:0};return true}
// the copied piece as it would land: Source shows the good place inside the selection, Destination carries the selected piece along
function pre(){const g=P.pre.getContext('2d'),c=P.T.canvas,s=P.o.use==='source'?1:0,ax=P.T.ox-P.x0-s*P.dx,ay=P.T.oy-P.y0-s*P.dy;g.globalCompositeOperation='copy';g.drawImage(c,ax,ay);g.globalCompositeOperation='destination-in';g.drawImage(P.sel,0,0);g.globalCompositeOperation='source-over'}
function patchMove(p,e){if(!P)return;let dx=Math.round(p.x-P.p0.x),dy=Math.round(p.y-P.p0.y);if(e&&e.shiftKey){if(Math.abs(dx)>Math.abs(dy))dy=0;else dx=0}if(dx===P.dx&&dy===P.dy)return;P.dx=dx;P.dy=dy;if(!P.raf)P.raf=requestAnimationFrame(()=>{if(!P)return;P.raf=0;pre();C().drawOverlay()})}
function overlay(x,k){if(!P||!(P.dx||P.dy))return;const u=1/k;x.save();x.setTransform(k,0,0,k,0,0);const d=P.o.use==='source'?0:1;x.globalAlpha=P.o.opacity/100;x.drawImage(P.pre,P.x0+d*P.dx,P.y0+d*P.dy);x.globalAlpha=1;
  if(P.path){x.translate(P.dx,P.dy);x.lineWidth=1.5*u;x.setLineDash([]);x.strokeStyle='#000c';x.stroke(P.path);x.setLineDash([5*u,4*u]);x.strokeStyle='#fff';x.stroke(P.path)}x.restore()}
function patchUp(){const q=P;P=null;if(!q)return;if(q.raf)cancelAnimationFrame(q.raf);if(!q.dx&&!q.dy){C().drawOverlay();return}
  const src0=q.o.use==='source',T=q.T,c=T.canvas,W=S().docW,H=S().docH;
  // the area that gets the patch, clipped to the page: the selection itself, or the place it was dropped on
  const tx=q.x0+(src0?0:q.dx),ty=q.y0+(src0?0:q.dy),X=clamp(tx,0,W),Y=clamp(ty,0,H),w=clamp(tx+q.w,0,W)-X,h=clamp(ty+q.h,0,H)-Y;
  if(w<2||h<2){C().toast('That is off the page');C().drawOverlay();return}
  const m=alpha(px(q.sel,tx-X,ty-Y,w,h),w*h);if(!m){C().drawOverlay();return}
  const sx=src0?q.dx:-q.dx,sy=src0?q.dy:-q.dy,src=px(c,T.ox-X-sx,T.oy-Y-sy,w,h),dst=px(c,T.ox-X,T.oy-Y,w,h);
  const out=heal({w,h,src,dst,m,diffusion:q.o.diffusion});let any=false;for(let i=3;i<out.length;i+=4)if(out[i]){any=true;break}
  if(!any){C().toast('Nothing to copy there: this layer is empty at that place');C().drawOverlay();return}
  const V0=C().verOf(c);put(c.getContext('2d'),null,toCanvas(out,w,h),X-T.ox,Y-T.oy,w,h,'source-over',q.o.opacity);C().touched(c,V0,X-T.ox,Y-T.oy,X-T.ox+w,Y-T.oy+h);
  if(!src0){const s=mk(W,H);s.getContext('2d').drawImage(C().selCanvas,q.dx,q.dy);C().setSelCanvas(s);S().selPath={kind:'mask'}}
  try{C().rebakePristine(T.layer)}catch(e){}C().pushHistory('Patch');C().render()}
function patchCancel(){if(!P)return false;if(P.raf)cancelAnimationFrame(P.raf);P=null;C().drawOverlay();return true}
/* ---------- option bars ---------- */
const num=(id,l,v,a,b,t)=>`<label${t?` title="${t}"`:''}><span class="scr" id="${id}L">${l}</span> <input type="range" id="${id}R" min="${a}" max="${b}" value="${Math.min(b,v)}" style="width:90px"><input type="number" id="${id}" min="${a}" max="${b}" value="${v}" style="width:56px"></label>`;
const DIF='How far the surrounding colors flow into the healed area. Low for grain and fine detail, high for smooth areas like skin or sky';
function html(t){if(t==='healbrush'){const o=own();return num('hbS','Size',o.size,4,500)+num('hbH','Hardness',o.hardness,0,100)+
    `<label>Mode <select id="hbM">${MODES.map(q=>`<option value="${q[0]}"${q[0]===o.mode?' selected':''}>${q[1]}</option>`).join('')}</select></label><label title="On: the source follows the brush from stroke to stroke. Off: every stroke starts at the source again"><input type="checkbox" id="hbA"${o.aligned?' checked':''}> Aligned</label><label>Sample <select id="hbC"><option value="current">Current layer</option><option value="all"${o.sample==='all'?' selected':''}>All layers</option></select></label>`+num('hbD','Diffusion',o.diffusion,1,7,DIF)+
    (o.src?'':`<span style="color:var(--x999999,#999999)">Alt-click a clean spot first, then paint over the damage</span>`)}
  if(t==='patch'){const o=pat();return `<label>Patch <select id="ptU"><option value="source">Source</option><option value="dest"${o.use==='dest'?' selected':''}>Destination</option></select></label>`+num('ptO','Opacity',o.opacity,1,100)+num('ptD','Diffusion',o.diffusion,1,7,DIF)+
    `<span style="color:var(--x999999,#999999)">${C().hasSel()?(o.use==='source'?'Drag the selection onto a clean area':'Drag the selection onto the damage'):(o.use==='source'?'Draw around the damage, then drag it onto a clean area':'Draw around a clean area, then drag it onto the damage')}</span>`}
  return ''}
function wire(el,t){const q=(s)=>el.querySelector(s),pair=(id,o,k)=>{const n=q('#'+id),r=q('#'+id+'R');if(!n)return;const set=(v)=>{o[k]=clamp(Math.round(+v)||0,+n.min,+n.max);r.value=o[k];try{window.SupUI.refreshInspector()}catch(e){}try{C().drawOverlay()}catch(e){}};r.oninput=()=>{set(r.value);n.value=o[k]};n.oninput=()=>{if(n.value!=='')set(n.value)};n.onchange=()=>{set(n.value);n.value=o[k]};
    try{window.SupUI.bindScrub(q('#'+id+'L'),()=>o[k],(v)=>{set(v);n.value=o[k]},{min:+n.min,max:+n.max})}catch(e){}};
  if(t==='healbrush'){const o=own();pair('hbS',o,'size');pair('hbH',o,'hardness');pair('hbD',o,'diffusion');q('#hbM').onchange=(e)=>{o.mode=e.target.value};q('#hbA').onchange=(e)=>{o.aligned=e.target.checked};q('#hbC').onchange=(e)=>{o.sample=e.target.value}}
  if(t==='patch'){const o=pat();pair('ptO',o,'opacity');pair('ptD',o,'diffusion');q('#ptU').onchange=(e)=>{o.use=e.target.value;window.SupUI.buildOptions()}}}
(window.SupOptExt=window.SupOptExt||[]).push({tools:['healbrush','patch'],html,wire});
(window.SupOverlayHooks=window.SupOverlayHooks||[]).push(overlay);
window.SupHeal={spot,heal,finish,own,pat,patchDown,patchMove,patchUp,patchCancel,active:()=>!!P};
})();
