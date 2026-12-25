/* Safari has no filters for canvas drawing (ctx.filter = 'blur(6px)'): soft shadows, glows and feathered selections would come out hard.
   This stands in for them where they are missing, so the rest of the editor doesn't have to know: blurs with three sliding boxes whose
   ends count in part (extended box filter, right for every radius), colour functions with the matrices of the standard.
   Browsers with filters of their own never get past the first line. */
(function(){
"use strict";
const P=window.CanvasRenderingContext2D&&CanvasRenderingContext2D.prototype;if(!P||'filter' in P)return;
const N={};for(const k of ['save','restore','reset','drawImage','fill','stroke','fillRect','strokeRect','fillText','strokeText'])N[k]=P[k];
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);return c};
const ST=new WeakMap(),OF=new WeakMap(),st=(g)=>{let q=ST.get(g);if(!q){ST.set(g,q={f:'none',fn:null,k:[]});OF.set(g.canvas,q)}return q};

/* ---------- reading the value ---------- */
const part=(a,d)=>{if(!a)return d;const v=parseFloat(a);return isFinite(v)?Math.max(0,/%\s*$/.test(a)?v/100:v):NaN};
const turn=(a)=>{const v=parseFloat(a||'0');return /rad\s*$/.test(a)&&!/grad\s*$/.test(a)?v:/turn\s*$/.test(a)?v*Math.PI*2:/grad\s*$/.test(a)?v*Math.PI/200:v*Math.PI/180};
const M={
  brightness:(a)=>{const b=part(a,1);return [b,0,0,0, 0,b,0,0, 0,0,b,0]},
  contrast:(a)=>{const c=part(a,1),o=127.5*(1-c);return [c,0,0,o, 0,c,0,o, 0,0,c,o]},
  invert:(a)=>{const v=Math.min(1,part(a,1)),k=1-2*v,o=255*v;return [k,0,0,o, 0,k,0,o, 0,0,k,o]},
  saturate:(a)=>{const s=part(a,1);return [.213+.787*s,.715-.715*s,.072-.072*s,0, .213-.213*s,.715+.285*s,.072-.072*s,0, .213-.213*s,.715-.715*s,.072+.928*s,0]},
  grayscale:(a)=>{const g=1-Math.min(1,part(a,1));return [.2126+.7874*g,.7152-.7152*g,.0722-.0722*g,0, .2126-.2126*g,.7152+.2848*g,.0722-.0722*g,0, .2126-.2126*g,.7152-.7152*g,.0722+.9278*g,0]},
  sepia:(a)=>{const g=1-Math.min(1,part(a,1));return [.393+.607*g,.769-.769*g,.189-.189*g,0, .349-.349*g,.686+.314*g,.168-.168*g,0, .272-.272*g,.534-.534*g,.131+.869*g,0]},
  'hue-rotate':(a)=>{const t=turn(a),c=Math.cos(t),s=Math.sin(t);return [.213+.787*c-.213*s,.715-.715*c-.715*s,.072-.072*c+.928*s,0, .213-.213*c+.143*s,.715+.285*c+.14*s,.072-.072*c-.283*s,0, .213-.213*c-.787*s,.715-.715*c+.715*s,.072+.928*c+.072*s,0]}};
function read(v){
  const out=[];let s=v.trim();if(!s||s==='none')return out;
  while(s){const m=/^([a-z-]+)\(((?:[^()]|\([^()]*\))*)\)\s*/.exec(s);if(!m)return null;s=s.slice(m[0].length);const k=m[1],a=m[2].trim();
    if(k==='blur'){const r=a?parseFloat(a):0;if(!(r>=0))return null;if(r>0)out.push({r})}
    else if(k==='opacity'){const o=Math.min(1,part(a,1));if(o!==o)return null;out.push({o})}
    else if(k==='drop-shadow'){const col=a.replace(/(^|\s)-?[\d.]+(px)?(?=\s|$)/g,' ').trim()||'#000',n=(a.replace(/\([^()]*\)/g,'').match(/(^|\s)-?[\d.]+(px)?(?=\s|$)/g)||[]).map(parseFloat);if(n.length<2)return null;out.push({sh:[n[0],n[1],n[2]||0],col})}
    else if(Object.prototype.hasOwnProperty.call(M,k)){const x=M[k](a);if(x.some(q=>q!==q))return null;out.push({m:x})}
    else return null}
  return out}
const far=(fn)=>{let s=0;for(const f of fn)s+=f.r?Math.ceil(f.r*3)+1:f.sh?Math.ceil(f.sh[2]*3+Math.max(Math.abs(f.sh[0]),Math.abs(f.sh[1])))+1:0;return s};

/* ---------- blurring ---------- */
// three passes along the lines; the result lies turned by 90 degrees, so doing it twice blurs both ways
function lines(s,d,w,h,l,a,n,hold){const e=3*(l+1),L=w+2*e;let A=new Float32Array(L+1),B=new Float32Array(L+1);
  for(let y=0;y<h;y++)for(let c=0;c<4;c++){let i=y*w*4+c;const p=hold?s[i]:0,q=hold?s[i+(w-1)*4]:0;
    for(let x=0;x<e;x++)A[x]=p;for(let x=e;x<e+w;x++,i+=4)A[x]=s[i];for(let x=e+w;x<L;x++)A[x]=q;
    for(let t=0,m=0;t<3;t++,m+=l+1){const from=m+l+1,to=L-m-l-1;let u=0;for(let x=from-l;x<=from+l;x++)u+=A[x];for(let x=from;x<to;x++){const v=A[x+l+1];B[x]=(u+a*(A[x-l-1]+v))*n;u+=v-A[x-l]}const z=A;A=B;B=z}
    for(let x=e,o=y*4+c;x<e+w;x++,o+=h*4)d[o]=A[x]}}
function soften(c,r,hold){const w=c.width,h=c.height,g=c.getContext('2d',{willReadFrequently:true}),im=g.getImageData(0,0,w,h),d=im.data,v=r*r/3,l=Math.floor((Math.sqrt(12*v+1)-1)/2),a=(2*l+1)*(l*(l+1)-3*v)/(6*(v-(l+1)*(l+1))),n=1/(2*l+1+2*a);
  const s=new Float32Array(w*h*4),t=new Float32Array(w*h*4);for(let i=0;i<d.length;i+=4){const q=d[i+3];if(!q)continue;const k=q/255;s[i]=d[i]*k;s[i+1]=d[i+1]*k;s[i+2]=d[i+2]*k;s[i+3]=q}
  lines(s,t,w,h,l,a,n,hold);lines(t,s,h,w,l,a,n,hold);
  for(let i=0;i<d.length;i+=4){const q=s[i+3];if(q<.25){d[i]=d[i+1]=d[i+2]=d[i+3]=0;continue}const k=255/q;d[i]=s[i]*k+.5;d[i+1]=s[i+1]*k+.5;d[i+2]=s[i+2]*k+.5;d[i+3]=q+.5}
  N.save.call(g);g.setTransform(1,0,0,1,0,0);g.putImageData(im,0,0);N.restore.call(g)}
// wide blurs work on a smaller picture: nothing finer than the blur survives anyway
function blur(c,r,hold){
  const k=r<6?1:Math.min(32,2**Math.floor(Math.log2(r/3)));if(k===1)return soften(c,r,hold);
  const w=c.width,h=c.height,W=Math.ceil(w/k),H=Math.ceil(h/k);let a=mk(W*k,H*k),g=a.getContext('2d');N.drawImage.call(g,c,0,0);
  if(hold&&a.width>w)N.drawImage.call(g,c,w-1,0,1,h,w,0,a.width-w,h);if(hold&&a.height>h)N.drawImage.call(g,a,0,h-1,a.width,1,0,h,a.width,a.height-h);
  for(let q=k;q>1;q/=2){const b=mk(a.width/2,a.height/2),x=b.getContext('2d');x.imageSmoothingEnabled=true;N.drawImage.call(x,a,0,0,b.width,b.height);a=b}
  soften(a,Math.sqrt(Math.max(.01,(r/k)**2-.25)),hold);
  // enlarged from the middle of the outermost pixels: a border of one repeated (or empty) pixel keeps the edges right
  const p=mk(W+2,H+2),x=p.getContext('2d');if(hold){x.imageSmoothingEnabled=false;N.drawImage.call(x,a,0,0,W+2,H+2)}x.globalCompositeOperation='copy';if(hold){N.drawImage.call(x,a,1,1);x.globalCompositeOperation='destination-over';N.drawImage.call(x,a,0,0,W,1,1,0,W,1);N.drawImage.call(x,a,0,H-1,W,1,1,H+1,W,1);N.drawImage.call(x,p,1,0,1,H+2,0,0,1,H+2);N.drawImage.call(x,p,W,0,1,H+2,W+1,0,1,H+2)}else N.drawImage.call(x,a,1,1);
  const o=c.getContext('2d');N.save.call(o);o.setTransform(1,0,0,1,0,0);o.globalAlpha=1;o.globalCompositeOperation='copy';o.imageSmoothingEnabled=true;o.imageSmoothingQuality='low';N.drawImage.call(o,p,-k,-k,(W+2)*k,(H+2)*k);N.restore.call(o)}
function tone(c,f){const g=c.getContext('2d',{willReadFrequently:true}),im=g.getImageData(0,0,c.width,c.height),d=im.data,m=f.m;
  if(m)for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const r=d[i],q=d[i+1],b=d[i+2];d[i]=m[0]*r+m[1]*q+m[2]*b+m[3];d[i+1]=m[4]*r+m[5]*q+m[6]*b+m[7];d[i+2]=m[8]*r+m[9]*q+m[10]*b+m[11]}
  else for(let i=3;i<d.length;i+=4)d[i]*=f.o;
  g.putImageData(im,0,0)}
function shade(c,f){const s=mk(c.width,c.height),g=s.getContext('2d'),[x,y,r]=f.sh;N.drawImage.call(g,c,x,y);g.globalCompositeOperation='source-in';g.fillStyle=f.col;N.fillRect.call(g,0,0,s.width,s.height);if(r>0)blur(s,r);const o=c.getContext('2d');N.save.call(o);o.setTransform(1,0,0,1,0,0);o.globalAlpha=1;o.globalCompositeOperation='destination-over';N.drawImage.call(o,s,0,0);N.restore.call(o)}
function treat(c,fn,hold){for(const f of fn){if(f.r)blur(c,f.r,hold);else if(f.sh)shade(c,f);else tone(c,f)}}

/* ---------- drawing ---------- */
// a picture or a box: painted on a sheet of its own that also holds what bleeds in from outside the canvas
function sheet(g,fn,x,y,w,h,act){
  const m=g.getTransform(),X=[],Y=[];for(const [a,b] of [[x,y],[x+w,y],[x,y+h],[x+w,y+h]]){X.push(m.a*a+m.c*b+m.e);Y.push(m.b*a+m.d*b+m.f)}
  const s=far(fn),c=g.canvas,x0=Math.max(-s,Math.floor(Math.min(...X)))-s,y0=Math.max(-s,Math.floor(Math.min(...Y)))-s,x1=Math.min(c.width+s,Math.ceil(Math.max(...X)))+s,y1=Math.min(c.height+s,Math.ceil(Math.max(...Y)))+s;
  if(!(x1-x0>2*s&&y1-y0>2*s))return;const t=mk(x1-x0,y1-y0),q=t.getContext('2d');q.setTransform(m.a,m.b,m.c,m.d,m.e-x0,m.f-y0);q.imageSmoothingEnabled=g.imageSmoothingEnabled;q.imageSmoothingQuality=g.imageSmoothingQuality;q.fillStyle=g.fillStyle;act(q);q.setTransform(1,0,0,1,0,0);
  treat(t,fn);N.save.call(g);g.setTransform(1,0,0,1,0,0);N.drawImage.call(g,t,x0,y0);N.restore.call(g)}
// a path or a word: only the canvas itself knows it. It is painted there alone, taken out, treated and put on top of what was there
function alone(g,fn,act){
  const c=g.canvas,W=c.width,H=c.height,keep=mk(W,H),t=mk(W,H);N.drawImage.call(keep.getContext('2d'),c,0,0);
  const plain=(f)=>{N.save.call(g);g.setTransform(1,0,0,1,0,0);f();N.restore.call(g)};
  plain(()=>g.clearRect(0,0,W,H));N.save.call(g);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.shadowColor='rgba(0,0,0,0)';act();N.restore.call(g);
  N.drawImage.call(t.getContext('2d'),c,0,0);plain(()=>{g.globalAlpha=1;g.shadowColor='rgba(0,0,0,0)';g.globalCompositeOperation='source-over';g.clearRect(0,0,W,H);N.drawImage.call(g,keep,0,0)});
  treat(t,fn,true);plain(()=>N.drawImage.call(g,t,0,0))}

Object.defineProperty(P,'filter',{configurable:true,enumerable:true,get(){const q=ST.get(this);return q?q.f:'none'},set(v){v=String(v);const fn=read(v);if(!fn)return;const q=st(this);q.f=fn.length||/\(/.test(v)?v:'none';q.fn=fn.length?fn:null}});
P.save=function(){const q=st(this);q.k.push(q.f,q.fn);return N.save.call(this)};
P.restore=function(){const q=ST.get(this);if(q&&q.k.length){q.fn=q.k.pop();q.f=q.k.pop()}return N.restore.call(this)};
const fresh=(q)=>{if(q){q.f='none';q.fn=null;q.k.length=0}};
if(N.reset)P.reset=function(){fresh(ST.get(this));return N.reset.call(this)};
for(const k of ['width','height']){const D=Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype,k);if(D&&D.set)Object.defineProperty(HTMLCanvasElement.prototype,k,Object.assign({},D,{set(v){D.set.call(this,v);fresh(OF.get(this))}}))}
P.drawImage=function(im,...a){const q=ST.get(this);if(!q||!q.fn)return N.drawImage.call(this,im,...a);
  const n=a.length,x=n>=8?a[4]:a[0],y=n>=8?a[5]:a[1],w=n>=8?a[6]:n>=4?a[2]:im.naturalWidth||im.videoWidth||im.displayWidth||+im.width||0,h=n>=8?a[7]:n>=4?a[3]:im.naturalHeight||im.videoHeight||im.displayHeight||+im.height||0;
  if(im===this.canvas){const t=mk(im.width,im.height);N.drawImage.call(t.getContext('2d'),im,0,0);im=t}
  sheet(this,q.fn,x,y,w,h,(g)=>N.drawImage.call(g,im,...a))};
P.fillRect=function(x,y,w,h){const q=ST.get(this);if(!q||!q.fn)return N.fillRect.call(this,x,y,w,h);sheet(this,q.fn,x,y,w,h,(g)=>N.fillRect.call(g,x,y,w,h))};
for(const k of ['fill','stroke','strokeRect','fillText','strokeText'])P[k]=function(...a){const q=ST.get(this);if(!q||!q.fn)return N[k].apply(this,a);alone(this,q.fn,()=>N[k].apply(this,a))};
window.SupCanvasFilter={read,blur};
})();
