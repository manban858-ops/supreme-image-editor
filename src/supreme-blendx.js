/* Supreme's own blend modes: those that Photoshop has and browsers don't. The picture that lies on top gets the mixed color first and is then
   laid on normally: color = (1 − cover of the picture below) · its own + cover · mixed. Dissolve lets every spot be there or not, by chance,
   and always the same way in the same place. Exposes window.SupBlendX = {has, mix(x, t, mode, opacity, ox, oy), LIST}. */
(function(){
"use strict";
/* b: the color below, s: the one on top, 0…1, for each color by itself */
const burn=(b,s)=>b>=1?1:s<=0?0:1-Math.min(1,(1-b)/s),dodge=(b,s)=>b<=0?0:s>=1?1:Math.min(1,b/(1-s));
const F={'linear-burn':(b,s)=>b+s-1,'vivid-light':(b,s)=>s<=.5?burn(b,2*s):dodge(b,2*s-1),'linear-light':(b,s)=>b+2*s-1,'pin-light':(b,s)=>s<=.5?Math.min(b,2*s):Math.max(b,2*s-1),'hard-mix':(b,s)=>b+s>=1?1:0,'subtract':(b,s)=>b-s,'divide':(b,s)=>s<=0?1:b/s};
const ALL=new Set([...Object.keys(F),'dissolve','darker-color','lighter-color']),tabs={};
function table(m){let t=tabs[m];if(!t){t=tabs[m]=new Uint8Array(65536);const f=F[m];for(let b=0;b<256;b++)for(let s=0;s<256;s++)t[b<<8|s]=Math.max(0,Math.min(255,Math.round(f(b/255,s/255)*255)))}return t}
// a number between 0 and 1 for every place, the same each time
const chance=(x,y)=>{let h=Math.imul(x^0x5bd1e995,0x9e3779b1)^Math.imul(y^0x1b873593,0x85ebca6b);h=Math.imul(h^h>>>15,0x2c1b3c6d);h=Math.imul(h^h>>>12,0x297a2d39);return ((h^h>>>15)>>>0)/4294967296};
/* x: the drawing so far; t: what goes on top, as large as x (it is changed); ox, oy: where the page's corner is on x */
function mix(x,t,m,op,ox,oy){const W=t.width,H=t.height;op=op==null?1:op;if(!(op>0)||!W||!H)return;const g=t.getContext('2d',{willReadFrequently:true});g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';const im=g.getImageData(0,0,W,H),d=im.data;
  // only where there is anything
  let y0=-1,y1=-1,x0=W,x1=-1;for(let y=0;y<H;y++){const r=y*W*4;let a=-1,b=-1;for(let i=0;i<W;i++)if(d[r+i*4+3]){a=i;break}if(a<0)continue;for(let i=W-1;i>=a;i--)if(d[r+i*4+3]){b=i;break}if(y0<0)y0=y;y1=y;if(a<x0)x0=a;if(b>x1)x1=b}
  if(y0<0){g.restore();return}const w=x1-x0+1,h=y1-y0+1;
  if(m==='dissolve'){const X=Math.round(ox||0),Y=Math.round(oy||0),k=op/255;for(let y=y0;y<=y1;y++)for(let i=x0;i<=x1;i++){const q=(y*W+i)*4+3;if(d[q])d[q]=d[q]*k>chance(i-X,y-Y)?255:0}op=1}
  else{const B=x.getImageData(x0,y0,w,h).data;if(F[m]){const T=table(m);for(let y=y0;y<=y1;y++){let p=(y*W+x0)*4,q=(y-y0)*w*4;for(let i=0;i<w;i++,p+=4,q+=4){const a=B[q+3];if(!a||!d[p+3])continue;const r=T[B[q]<<8|d[p]],n=T[B[q+1]<<8|d[p+1]],b=T[B[q+2]<<8|d[p+2]];if(a===255){d[p]=r;d[p+1]=n;d[p+2]=b}else{const k=a/255;d[p]+=(r-d[p])*k;d[p+1]+=(n-d[p+1])*k;d[p+2]+=(b-d[p+2])*k}}}}
    else{const dark=m==='darker-color';for(let y=y0;y<=y1;y++){let p=(y*W+x0)*4,q=(y-y0)*w*4;for(let i=0;i<w;i++,p+=4,q+=4){const a=B[q+3];if(!a||!d[p+3])continue;const lb=B[q]*77+B[q+1]*151+B[q+2]*28,ls=d[p]*77+d[p+1]*151+d[p+2]*28;if(dark?ls<=lb:ls>=lb)continue;if(a===255){d[p]=B[q];d[p+1]=B[q+1];d[p+2]=B[q+2]}else{const k=a/255;d[p]+=(B[q]-d[p])*k;d[p+1]+=(B[q+1]-d[p+1])*k;d[p+2]+=(B[q+2]-d[p+2])*k}}}}}
  g.putImageData(im,0,0,x0,y0,w,h);g.restore();x.save();x.setTransform(1,0,0,1,0,0);x.globalAlpha=op;x.globalCompositeOperation='source-over';x.drawImage(t,0,0);x.restore()}
window.SupBlendX={has:(m)=>ALL.has(m),mix,LIST:[...ALL],F};
})();
