/* Supreme Layer Styles: Photoshop-style effects (drop shadow, glows, stroke, inner shadow/glow, bevel, satin,
   colour and gradient overlay).
   fx is normalised (old projects with plain numbers still load): normFx() fills defaults.
   styled(picture, fx, fill, draft) → {c, dx, dy}: the finished picture, drawn at the layer's position + dx, dy.
   The picture already has the layer's mask in it, so every effect follows the masked edge. Only the area around
   the content is worked on. The core keeps the result until the layer changes. `draft` is the quick version used
   while a brush stroke is in progress. */
(function(){
"use strict";
const C=()=>window.SupCore;
function mk(w,h){try{return C().mkCanvas(w,h)}catch(e){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}}
function DEF(){return {
  shadow:{on:false,opacity:75,angle:120,distance:12,size:12,color:'#000000'},
  outerGlow:{on:false,opacity:60,size:24,spread:0,color:'#ffffaa'},
  innerGlow:{on:false,opacity:60,size:18,color:'#ffffff'},
  innerShadow:{on:false,opacity:60,angle:120,distance:8,size:12,color:'#000000'},
  stroke:{on:false,size:6,position:'outside',color:'#ffffff',opacity:100},
  bevel:{on:false,size:6,angle:120,depth:100,light:'#ffffff',dark:'#000000'},
  satin:{on:false,opacity:50,angle:120,distance:14,color:'#000000'},
  colorOverlay:{on:false,color:'#ff0000',opacity:100,blend:'normal'},
  gradientOverlay:{on:false,c1:'#ff0000',c2:'#0000ff',opacity:100,angle:90,type:'linear'},
  material:{on:false,kind:'gold',size:14,depth:100,angle:120,shine:75,scale:100,color:'#ff3d6e',opacity:100},
  extrude:{on:false,depth:20,angle:135,color:'#7a1f3d',opacity:100},
}}
const KEYS=['shadow','outerGlow','innerGlow','innerShadow','stroke','bevel','satin','colorOverlay','gradientOverlay','material','extrude'];
function normFx(fx){
  const d=DEF();
  if(!fx)return d;
  try{
    if(typeof fx.shadow==='number'){if(fx.shadow>0)d.shadow={...d.shadow,on:true,size:fx.shadow,distance:fx.shadow}}
    else if(fx.shadow)Object.assign(d.shadow,fx.shadow);
    if(typeof fx.glow==='number'){if(fx.glow>0)d.outerGlow={...d.outerGlow,on:true,size:fx.glow}}
    else if(fx.glow)Object.assign(d.outerGlow,fx.glow);
    if(typeof fx.stroke==='number'){if(fx.stroke>0)d.stroke={...d.stroke,on:true,size:fx.stroke}}
    else if(fx.stroke)Object.assign(d.stroke,fx.stroke);
    for(const k of ['outerGlow','innerGlow','innerShadow','bevel','satin','colorOverlay','gradientOverlay','material','extrude'])if(fx[k]&&typeof fx[k]==='object')Object.assign(d[k],fx[k]);
  }catch(e){}
  return d;
}
function enabledList(f){try{const n=normFx(f);return KEYS.filter(k=>n[k]&&n[k].on)}catch(e){return []}}
function anyOn(f){if(!f)return false;try{for(const k in f){const v=f[k];if(typeof v==='number'?v>0:v&&v.on)return true}return false}catch(e){return false}}
const num=(v,a,b,d)=>Number.isFinite(+v)?Math.max(a,Math.min(b,+v)):d;

// the shape filled with one colour
function silhouette(src,color){const c=mk(src.width,src.height),g=c.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,c.width,c.height);return c}
function blurDraw(g,src,x,y,r){g.save();if(r>0.3)g.filter=`blur(${r}px)`;g.drawImage(src,x,y);g.restore()}
/* Signed distance to the shape's edge in pixels (+ outside, − inside), good to a small fraction of a pixel: the nearest
   edge pixel is found exactly, then its partial coverage says where in that pixel the edge runs. Distances beyond
   `lim` are only rough. */
function edgeAt(gx,gy,a){ // from a pixel's centre to an edge facing (gx,gy) that covers `a` of the pixel
  gx=Math.abs(gx);gy=Math.abs(gy);if(gx<1e-6||gy<1e-6)return 0.5-a;const l=Math.sqrt(gx*gx+gy*gy);gx/=l;gy/=l;if(gx<gy){const t=gx;gx=gy;gy=t}
  const k=0.5*gy/gx;if(a<k)return 0.5*(gx+gy)-Math.sqrt(2*gx*gy*a);if(a<1-k)return (0.5-a)*gx;return -0.5*(gx+gy)+Math.sqrt(2*gx*gy*(1-a));
}
function nearest(src,W,H){ // index of the nearest pixel with src=1, for every pixel (−1 when there is none)
  const N=W*H,row=new Int32Array(N),out=new Int32Array(N);
  for(let x=0;x<W;x++){let l=-1;for(let y=0,i=x;y<H;y++,i+=W){if(src[i])l=y;row[i]=l}l=-1;for(let y=H-1,i=(H-1)*W+x;y>=0;y--,i-=W){if(src[i])l=y;if(l>=0&&(row[i]<0||l-y<y-row[i]))row[i]=l}}
  const v=new Int32Array(W),z=new Float64Array(W+1),g=new Float64Array(W);
  for(let y=0;y<H;y++){const o=y*W;let k=-1;
    for(let q=0;q<W;q++){const r=row[o+q];if(r<0)continue;g[q]=(r-y)*(r-y)+q*q;let s=-1e20;while(k>=0){const p=v[k];s=(g[q]-g[p])/(2*(q-p));if(s<=z[k])k--;else break}if(k<0)s=-1e20;k++;v[k]=q;z[k]=s}
    if(k<0){for(let q=0;q<W;q++)out[o+q]=-1;continue}
    let j=0;for(let q=0;q<W;q++){while(j<k&&z[j+1]<q)j++;out[o+q]=row[o+v[j]]*W+v[j]}}
  return out;
}
function distField(c,lim){
  const W=c.width,H=c.height,N=W*H,d=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,W,H).data,A=new Float32Array(N),a1=new Uint8Array(N),a0=new Uint8Array(N),R=new Float32Array(N);lim=(lim||1e9)+2;
  for(let i=0,j=3;i<N;i++,j+=4){const a=d[j]/255;A[i]=a;if(a>0)a1[i]=1;if(a<1)a0[i]=1}
  const no=nearest(a1,W,H),ni=nearest(a0,W,H);
  const far=(i,x,y,q,inv)=>{ // refine among the nearest edge pixel and its neighbours
    const qx=q%W,qy=(q-qx)/W,d0=Math.hypot(qx-x,qy-y);if(d0>lim)return d0;let b=1e9;const S=inv?a0:a1;
    for(let v=-1;v<=1;v++){const yy=qy+v;if(yy<0||yy>=H)continue;for(let u=-1;u<=1;u++){const xx=qx+u;if(xx<0||xx>=W)continue;const k=yy*W+xx;if(!S[k])continue;const dx=x-xx,dy=y-yy,e=Math.sqrt(dx*dx+dy*dy)+edgeAt(dx,dy,inv?1-A[k]:A[k]);if(e<b)b=e}}
    return b<0?0:b};
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
    const a=A[i];
    if(a>0&&a<1){const at=(u,v)=>{const xx=x+u,yy=y+v;return xx<0||yy<0||xx>=W||yy>=H?0:A[yy*W+xx]};
      const gx=at(1,-1)-at(-1,-1)+1.4142*(at(1,0)-at(-1,0))+at(1,1)-at(-1,1),gy=at(-1,1)-at(-1,-1)+1.4142*(at(0,1)-at(0,-1))+at(1,1)-at(1,-1);R[i]=edgeAt(gx,gy,a)}
    else if(a<=0){const q=no[i];R[i]=q<0?1e6:far(i,x,y,q,false)}
    else{const q=ni[i];R[i]=q<0?-1e6:-far(i,x,y,q,true)}
  }
  return R;
}
// a colour with the alpha that f(distance) gives
function bandCanvas(D,W,H,color,f){
  const c=mk(W,H),g=c.getContext('2d'),im=g.createImageData(W,H),p=im.data,h=C().hexToRgb(color||'#000000');
  for(let i=0,j=0;i<D.length;i++,j+=4){const a=f(D[i]);if(a<=0)continue;p[j]=h.r;p[j+1]=h.g;p[j+2]=h.b;p[j+3]=a>=1?255:a*255}
  g.putImageData(im,0,0);return c;
}
// quick stroke for live painting: grows the shape in halving steps, so there are never gaps
function growQuick(src,r,color){
  let t=silhouette(src,color);
  for(let left=r;left>0.4;){const s=Math.max(Math.min(left,1),left/2);left-=s;const n=mk(t.width,t.height),g=n.getContext('2d');g.drawImage(t,0,0);for(let k=0;k<8;k++){const a=k*Math.PI/4;g.drawImage(t,Math.cos(a)*s,Math.sin(a)*s)}t=n}
  return t;
}
function styled(pic,rawFx,fill,draft){
  const fx=normFx(rawFx),F=fill==null?1:Math.max(0,Math.min(1,+fill)),on=(k)=>fx[k]&&fx[k].on;
  if(F>=1&&!KEYS.some(on))return null;
  const B=C().alphaBounds(pic,0);if(!B)return {c:mk(1,1),dx:0,dy:0};
  // room around the content for whatever reaches outside it
  let m=1;const px=(v)=>num(v,0,1000,0);
  if(on('shadow'))m=Math.max(m,px(fx.shadow.distance)+px(fx.shadow.size)*3+2);
  if(on('outerGlow'))m=Math.max(m,px(fx.outerGlow.size)*3+2);
  if(on('stroke')&&fx.stroke.position!=='inside')m=Math.max(m,px(fx.stroke.size)+2);
  if(on('extrude'))m=Math.max(m,Math.min(600,px(fx.extrude.depth))+(on('stroke')&&fx.stroke.position!=='inside'?px(fx.stroke.size):0)+2);
  m=Math.min(900,Math.ceil(m));
  const W=B.w+m*2,H=B.h+m*2;
  const A=mk(W,H);A.getContext('2d').drawImage(pic,B.x,B.y,B.w,B.h,m,m,B.w,B.h); // the shape itself
  const off=(dist,ang)=>{const a=(num(ang,-3600,3600,120)-90)*Math.PI/180;return [Math.cos(a)*px(dist),Math.sin(a)*px(dist)]};
  const op=(v)=>num(v,0,100,100)/100;
  let D=null;const dist=()=>D||(D=distField(A,Math.max(on('stroke')?px(fx.stroke.size):0,on('bevel')?px(fx.bevel.size):0,on('material')?px(fx.material.size):0)+1));
  const c=mk(W,H),g=c.getContext('2d');
  const under=(eff,o,blend)=>{let e=eff;if(F<1){e=mk(W,H);const q=e.getContext('2d');q.drawImage(eff,0,0);q.globalCompositeOperation='destination-out';q.drawImage(A,0,0)} // never shows through a see-through layer
    g.save();g.globalAlpha=o;g.globalCompositeOperation=blend||'source-over';g.drawImage(e,0,0);g.restore()};
  // ---- outside, below the content
  if(on('shadow')){const [ox,oy]=off(fx.shadow.distance,fx.shadow.angle),t=mk(W,H);blurDraw(t.getContext('2d'),silhouette(A,fx.shadow.color),ox,oy,px(fx.shadow.size));under(t,op(fx.shadow.opacity))}
  if(on('outerGlow')){const s=px(fx.outerGlow.size),sp=op(fx.outerGlow.spread||0),t=mk(W,H),k=sp>0?growQuick(A,s*sp,fx.outerGlow.color):silhouette(A,fx.outerGlow.color);blurDraw(t.getContext('2d'),k,0,0,s*(1-sp));under(t,op(fx.outerGlow.opacity))}
  const S=fx.stroke,sr=px(S.size);
  if(on('extrude')&&window.SupMaterial){const Z=fx.extrude,n=Math.min(600,px(Z.depth)),[ux,uy]=off(1,Z.angle),out=on('stroke')&&S.position!=='inside'&&sr>0;if(n>=1)under(window.SupMaterial.extrude(out?growQuick(A,S.position==='center'?sr/2:sr,Z.color):silhouette(A,Z.color),n,ux,uy),op(Z.opacity))}
  if(on('stroke')&&S.position!=='inside'&&S.position!=='center'&&sr>0)under(draft?growQuick(A,sr,S.color):bandCanvas(dist(),W,H,S.color,d=>sr+0.5-d),op(S.opacity));
  // ---- the content and everything drawn on it, kept inside its shape
  const I=mk(W,H),ig=I.getContext('2d');ig.globalAlpha=F;ig.drawImage(A,0,0);ig.globalAlpha=1;
  const inner=(eff,o,blend)=>{
    const bl=blend&&blend!=='normal'?blend:'source-over';
    if(F<1){const t=mk(W,H),q=t.getContext('2d');q.drawImage(eff,0,0);q.globalCompositeOperation='destination-in';q.drawImage(A,0,0);ig.save();ig.globalAlpha=o;ig.globalCompositeOperation=bl;ig.drawImage(t,0,0);ig.restore();return}
    if(bl==='source-over'){ig.save();ig.globalAlpha=o;ig.globalCompositeOperation='source-atop';ig.drawImage(eff,0,0);ig.restore();return}
    const t=mk(W,H),q=t.getContext('2d');q.drawImage(I,0,0);q.globalAlpha=o;q.globalCompositeOperation=bl;q.drawImage(eff,0,0);ig.save();ig.globalCompositeOperation='source-atop';ig.drawImage(t,0,0);ig.restore();
  };
  // everything except the shape, shifted and softened: what inner shadows and glows are made of
  const outsideOf=(color,ox,oy,r)=>{const p=Math.ceil(r*3+Math.max(Math.abs(ox),Math.abs(oy)))+2,t=mk(W+p*2,H+p*2),q=t.getContext('2d');q.fillStyle=color;q.fillRect(0,0,t.width,t.height);q.globalCompositeOperation='destination-out';q.drawImage(A,p+ox,p+oy);
    const o=mk(W,H);blurDraw(o.getContext('2d'),t,-p,-p,r);return o};
  if(on('material')&&window.SupMaterial&&!draft){ // takes the place of the picture itself, so that glass can be seen through
    const Z=fx.material,M=window.SupMaterial.paint(A,dist(),W,H,Z,{x:m,y:m,w:B.w,h:B.h}),o=op(Z.opacity);if(M){const t=mk(W,H),q=t.getContext('2d');q.globalAlpha=1-o;q.drawImage(I,0,0);q.globalCompositeOperation='lighter';q.globalAlpha=o;q.drawImage(M,0,0);ig.save();ig.globalCompositeOperation='copy';ig.drawImage(t,0,0);ig.restore()}}
  if(on('gradientOverlay')){const G=fx.gradientOverlay,t=mk(W,H),q=t.getContext('2d'),cx=W/2,cy=H/2,a=(num(G.angle,-3600,3600,90)-90)*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);let gr;
    if(G.type==='radial')gr=q.createRadialGradient(cx,cy,0,cx,cy,Math.max(1,Math.hypot(B.w,B.h)/2));
    else{const R=Math.abs(ca)*B.w/2+Math.abs(sa)*B.h/2;gr=q.createLinearGradient(cx-ca*R,cy-sa*R,cx+ca*R,cy+sa*R)}
    gr.addColorStop(0,G.c1);gr.addColorStop(1,G.c2);q.fillStyle=gr;q.fillRect(0,0,W,H);inner(t,op(G.opacity),G.blend)}
  if(on('colorOverlay')){const t=mk(W,H),q=t.getContext('2d');q.fillStyle=fx.colorOverlay.color;q.fillRect(0,0,W,H);inner(t,op(fx.colorOverlay.opacity),fx.colorOverlay.blend)}
  if(on('satin')){ // two shifted soft copies; the sheen is where they agree
    const Z=fx.satin,[ox,oy]=off(px(Z.distance)/2,Z.angle),r=Math.max(1,px(Z.distance)/3),w=silhouette(A,'#fff'),t=mk(W,H),q=t.getContext('2d');q.fillStyle='#000';q.fillRect(0,0,W,H);blurDraw(q,w,ox,oy,r);q.globalCompositeOperation='difference';blurDraw(q,w,-ox,-oy,r);
    const im=q.getImageData(0,0,W,H),d=im.data,h=C().hexToRgb(Z.color);for(let i=0;i<d.length;i+=4){const v=d[i];d[i]=h.r;d[i+1]=h.g;d[i+2]=h.b;d[i+3]=255-v}const e=mk(W,H);e.getContext('2d').putImageData(im,0,0);inner(e,op(Z.opacity))}
  if(on('innerGlow'))inner(outsideOf(fx.innerGlow.color,0,0,Math.max(0.5,px(fx.innerGlow.size)/2)),op(fx.innerGlow.opacity));
  if(on('innerShadow')){const Z=fx.innerShadow,[ox,oy]=off(Z.distance,Z.angle);inner(outsideOf(Z.color,ox,oy,Math.max(0.5,px(Z.size)/2)),op(Z.opacity))}
  if(on('bevel')){ // a slope of `size` pixels along the edge, lit from the side opposite the shadow direction
    const Z=fx.bevel,s=Math.max(1,px(Z.size)),dep=num(Z.depth,0,1000,100)/100,[ux,uy]=off(1,Z.angle),dd=dist(),hgt=new Float32Array(W*H);for(let i=0;i<hgt.length;i++){const v=-dd[i];hgt[i]=v<=0?0:v>=s?s:v}
    const lit=mk(W,H),shd=mk(W,H),lg=lit.getContext('2d'),sg=shd.getContext('2d'),li=lg.createImageData(W,H),si=sg.createImageData(W,H),lh=C().hexToRgb(Z.light),dh=C().hexToRgb(Z.dark);
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(dd[i]>0.7)continue;const gx=(hgt[i+1]-hgt[i-1])/2,gy=(hgt[i+W]-hgt[i-W])/2,v=(gx*ux+gy*uy)*0.8*dep,j=i*4;
      if(v>0){li.data[j]=lh.r;li.data[j+1]=lh.g;li.data[j+2]=lh.b;li.data[j+3]=Math.min(255,v*255)}else if(v<0){si.data[j]=dh.r;si.data[j+1]=dh.g;si.data[j+2]=dh.b;si.data[j+3]=Math.min(255,-v*255)}}
    lg.putImageData(li,0,0);sg.putImageData(si,0,0);const soft=Math.min(6,s*0.12),sm=(e)=>{const t=mk(W,H);blurDraw(t.getContext('2d'),e,0,0,soft);return t};inner(sm(lit),1,'normal');inner(sm(shd),1,'normal')}
  if(on('stroke')&&S.position==='inside'&&sr>0)inner(draft?outsideOf(S.color,0,0,Math.max(0.5,sr/2)):bandCanvas(dist(),W,H,S.color,d=>sr+0.5+d),op(S.opacity));
  g.drawImage(I,0,0);
  if(on('stroke')&&S.position==='center'&&sr>0){const e=draft?growQuick(A,sr/2,S.color):bandCanvas(dist(),W,H,S.color,d=>sr/2+0.5-Math.abs(d));if(draft){const t=mk(W,H),q=t.getContext('2d');q.drawImage(e,0,0);q.globalCompositeOperation='destination-over';g.save();g.globalAlpha=op(S.opacity);g.globalCompositeOperation='destination-over';g.drawImage(t,0,0);g.restore()}else{g.save();g.globalAlpha=op(S.opacity);g.drawImage(e,0,0);g.restore()}}
  return {c,dx:B.x-m,dy:B.y-m};
}
// the layer as it shows (mask and effects included), drawn at dx, dy
function drawStyledInto(ctx,L,dx,dy){const p=C().layerPic(Object.assign({},L));ctx.drawImage(p.c,dx+p.dx,dy+p.dy)}
window.SupStyle={normFx,anyOn,enabledList,styled,drawStyledInto,distField,bandCanvas,DEF,KEYS};
})();
