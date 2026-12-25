/* Supreme filters — every filter of the Filter menu in one table, used in two ways:
     - on plain pixels: the filter changes the layer (or mask), through SupFX.guarded, like before;
     - live: the filter becomes an entry of the layer's stack (L.mods, see supreme-modules.js), listed under the layer in the Layers
       panel, where it can be opened again, hidden, reordered, blended, masked or deleted. The pixels underneath never change.
   Smart containers, text, shapes and other "made" layers always get live filters; plain layers do when "Keep Filters Editable" is on
   or when they already carry one. Colour adjustments join in the same way (stack types f.<filter> and a.<adjustment>).
   Exposes window.SupFilters = {FILTERS, open, adjust, isLive, add, edit, blend, again, rows, click, menu, addMask, dropMask}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI,FX=()=>window.SupFX,M=()=>window.SupMods;
const clamp=(v,a,b)=>v<a?a:v>b?b:v,ico=(n)=>{try{return window.ico(n)}catch(e){return ''}},esc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=(m)=>{try{C().toast(m)}catch(e){}},mk=(w,h)=>C().mkCanvas(Math.max(1,Math.round(w)),Math.max(1,Math.round(h))),ctxOf=(c)=>c.getContext('2d',{willReadFrequently:true});
const LS={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}}};

/* ---------- pixel helpers ---------- */
function put(c,o){const g=ctxOf(c);g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='copy';g.drawImage(o,0,0);g.restore()}
function each(c,fn){const g=ctxOf(c),im=g.getImageData(0,0,c.width,c.height);fn(im.data,c.width,c.height,im);g.putImageData(im,0,0)}
/* moves every pixel: fn(x,y,o) says where the colour at x,y comes from. edge: 'clamp' repeats the border, 'wrap' tiles, 'none' leaves nothing */
function warp(c,fn,edge){const w=c.width,h=c.height,g=ctxOf(c),im=g.getImageData(0,0,w,h),s=im.data,out=g.createImageData(w,h),d=out.data,o=[0,0];edge=edge||'clamp';
  const X=edge[0]==='w'?(v)=>{v%=w;return v<0?v+w:v}:(v)=>v<0?0:v>=w?w-1:v,Y=edge==='wrap'?(v)=>{v%=h;return v<0?v+h:v}:(v)=>v<0?0:v>=h?h-1:v;
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){fn(x+.5,y+.5,o);const sx=o[0]-.5,sy=o[1]-.5;if(edge==='none'&&(sx<-1||sy<-1||sx>w||sy>h))continue;
    const fx0=Math.floor(sx),fy0=Math.floor(sy),tx=sx-fx0,ty=sy-fy0,x0=X(fx0),x1=X(fx0+1),y0=Y(fy0)*w,y1=Y(fy0+1)*w,a=(y0+x0)*4,b=(y0+x1)*4,e=(y1+x0)*4,f=(y1+x1)*4;
    const wa=(1-tx)*(1-ty)*s[a+3],wb=tx*(1-ty)*s[b+3],we=(1-tx)*ty*s[e+3],wf=tx*ty*s[f+3],A=wa+wb+we+wf;if(A<=0)continue;
    d[i]=(s[a]*wa+s[b]*wb+s[e]*we+s[f]*wf)/A+.5;d[i+1]=(s[a+1]*wa+s[b+1]*wb+s[e+1]*we+s[f+1]*wf)/A+.5;d[i+2]=(s[a+2]*wa+s[b+2]*wb+s[e+2]*we+s[f+2]*wf)/A+.5;d[i+3]=A+.5}
  g.putImageData(out,0,0)}
// works in a circle (or an oval fitted to the picture): fn gets the distance from the centre 0-1 and returns a scale for it and a turn
function radial(c,p,fn){const w=c.width,h=c.height,cx=w/2,cy=h/2,oval=p.fit!=='circle',R=(p.r==null?100:p.r)/100,rx=(oval?cx:Math.min(cx,cy))*R,ry=(oval?cy:Math.min(cx,cy))*R,q=[1,0];
  warp(c,(x,y,o)=>{const dx=(x-cx)/rx,dy=(y-cy)/ry,d=Math.sqrt(dx*dx+dy*dy);if(d>=1||d<1e-6){o[0]=x;o[1]=y;return}q[0]=1;q[1]=0;fn(d,q);const s=Math.sin(q[1]),k=Math.cos(q[1]);o[0]=cx+(dx*k-dy*s)*q[0]*rx;o[1]=cy+(dx*s+dy*k)*q[0]*ry})}
/* median of a square: one histogram per channel slides along the row */
function median(s,w,h,r,step){const d=new Uint8ClampedArray(s),H=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];
  for(let y=0;y<h;y++){H[0].fill(0);H[1].fill(0);H[2].fill(0);let n=0;const y0=Math.max(0,y-r),y1=Math.min(h-1,y+r),med=[0,0,0],lt=[0,0,0];
    const col=(x,k)=>{for(let yy=y0;yy<=y1;yy++){const i=(yy*w+x)*4;if(s[i+3]<8)continue;n+=k;for(let c=0;c<3;c++){const v=s[i+c];H[c][v]+=k;if(v<med[c])lt[c]+=k}}};
    for(let x=0;x<=Math.min(r-1,w-1);x++)col(x,1);
    for(let x=0;x<w;x++){if(x+r<w)col(x+r,1);if(x-r-1>=0)col(x-r-1,-1);const i=(y*w+x)*4;if(s[i+3]<8||!n)continue;const half=n>>1;
      for(let c=0;c<3;c++){const g=H[c];let m=med[c],l=lt[c];while(l>half){m--;l-=g[m]}while(l+g[m]<=half&&m<255){l+=g[m];m++}med[c]=m;lt[c]=l;d[i+c]=m}}}
  return d}
/* darkest or lightest value within reach, rows then columns; the see-through part counts as nothing */
function morph(c,r,max){each(c,(d,w,h)=>{const run=(n,m,at)=>{const v=new Uint8Array(n),q=new Int32Array(n);for(let ch=0;ch<4;ch++)for(let j=0;j<m;j++){for(let i=0;i<n;i++)v[i]=d[at(i,j)+ch];let a=0,b=0;
      for(let i=0;i<n+r;i++){if(i<n){while(b>a&&(max?v[q[b-1]]<=v[i]:v[q[b-1]]>=v[i]))b--;q[b++]=i}const k=i-r;if(k<0)continue;while(q[a]<k-r)a++;d[at(k,j)+ch]=v[q[a]]}}};
    for(let i=0;i<d.length;i+=4)if(!d[i+3])d[i]=d[i+1]=d[i+2]=max?0:255;run(w,h,(i,j)=>(j*w+i)*4);run(h,w,(i,j)=>(i*w+j)*4)})}
const soft=(c,r)=>C().softCopy(c,Math.max(.3,r)),hex=(h)=>C().hexToRgb(h);
const rnd=()=>Math.random();
// smooth value noise with several octaves, 0-1. x0,y0: where the picture starts, so the pattern stays put when the area grows
function clouds(w,h,size,rough,x0,y0){const out=new Float32Array(w*h),sd=rnd()*4294967296>>>0;x0=x0||0;y0=y0||0;let amp=1,sum=0;for(let o=0,s=Math.max(4,size);o<7&&s>=1.5;o++,s/=2){const ax=Math.floor(x0/s),ay=Math.floor(y0/s),bx=x0/s-ax,by=y0/s-ay,gw=Math.ceil(w/s)+3,gh=Math.ceil(h/s)+3,g=new Float32Array(gw*gh);
    for(let j=0,i=0;j<gh;j++)for(let k=0;k<gw;k++,i++){let q=Math.imul(k+ax,374761393)+Math.imul(j+ay,668265263)+Math.imul(o+1,1274126177)+sd|0;q=Math.imul(q^q>>>13,1274126177);q=Math.imul(q^q>>>16,2246822519);g[i]=((q^q>>>14)>>>0)/4294967296}
    const X=new Int32Array(w),T=new Float32Array(w);for(let x=0;x<w;x++){const f=x/s+bx,i=Math.floor(f),t=f-i;X[x]=i;T[x]=t*t*(3-2*t)}
    for(let y=0,i=0;y<h;y++){const f=y/s+by,j=Math.floor(f),t0=f-j,t=t0*t0*(3-2*t0),a=j*gw,b=a+gw;for(let x=0;x<w;x++,i++){const q=X[x],k=T[x],u=g[a+q]+(g[a+q+1]-g[a+q])*k,v=g[b+q]+(g[b+q+1]-g[b+q])*k;out[i]+=(u+(v-u)*t)*amp}}
    sum+=amp;amp*=rough}
  for(let i=0;i<out.length;i++)out[i]/=sum;return out}
// picture blurred as if seen through an open lens: a disc instead of a soft blob, bright spots stay bright
function lens(c,r,boost,thr){const w=c.width,h=c.height;r=Math.max(1,Math.round(r));
  if(w*h>4e6&&r>6){const k=Math.sqrt(4e6/(w*h)),s=mk(w*k,h*k);ctxOf(s).drawImage(c,0,0,s.width,s.height);lens(s,r*k,boost,thr);const t=mk(w,h);t.getContext('2d').drawImage(s,0,0,w,h);return put(c,t)}
  each(c,(d)=>{const N=w+1,P=[0,1,2,3,4].map(()=>new Float32Array(N*h));
    for(let y=0;y<h;y++){let a=0,b=0,e=0,f=0,q=0;for(let x=0;x<w;x++){const i=(y*w+x)*4,al=d[i+3]/255,l=d[i]*.299+d[i+1]*.587+d[i+2]*.114,k=al*(1+(l>thr?boost*(l-thr)/(256-thr):0)),z=y*N+x+1;a+=d[i]*k;b+=d[i+1]*k;e+=d[i+2]*k;f+=al;q+=k;P[0][z]=a;P[1][z]=b;P[2][z]=e;P[3][z]=f;P[4][z]=q}}
    const span=[];for(let j=-r;j<=r;j++)span.push(Math.floor(Math.sqrt(r*r-j*j+.5)));const [R,G,B,A,K]=P;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){let a=0,b=0,e=0,f=0,q=0,n=0;for(let j=-r;j<=r;j++){const yy=y+j<0?0:y+j>=h?h-1:y+j,s=span[j+r],x0=x-s<0?0:x-s,x1=x+s+1>w?w:x+s+1,u=yy*N+x0,v=yy*N+x1;a+=R[v]-R[u];b+=G[v]-G[u];e+=B[v]-B[u];f+=A[v]-A[u];q+=K[v]-K[u];n+=x1-x0}
      const i=(y*w+x)*4;if(q<=0){d[i+3]=0;continue}d[i]=a/q;d[i+1]=b/q;d[i+2]=e/q;d[i+3]=f/n*255+.5}})}
const lum=(d,i)=>d[i]*.299+d[i+1]*.587+d[i+2]*.114;

/* ---------- the table ----------
   f: settings {k,label,min,max,step,val,hard | opts | check | color}; run(canvas, settings) changes the canvas it gets.
   spread: how far it reaches past the drawing; near: how much of the surroundings it looks at; whole/fill: laid out over the whole layer;
   px: settings measured in pixels (they follow when the picture is resized, and shrink with the quick preview); quick:false = never previewed small */
const rng=(k,label,min,max,val,step,hard)=>({k,label,min,max,val,step:step||1,hard}),pick=(k,label,val,opts)=>({k,label,val,opts}),chk=(k,label,val)=>({k,label,val,check:true}),col=(k,label,val)=>({k,label,val,color:true});
const X=(name,...keys)=>(c,p)=>FX().raw[name](...keys.map(k=>typeof k==='string'?p[k]:k[0]));
const FILTERS={
  gaussianBlur:{g:'Blur',name:'Gaussian blur',icon:'droplet',f:[rng('r','Radius',.1,100,6,.1,250)],spread:p=>p.r*3+2,px:['r'],run:X('gaussianBlur','r')},
  boxBlur:{g:'Blur',name:'Box blur',icon:'square',f:[rng('r','Radius',1,60,3)],spread:p=>p.r+2,px:['r'],run:X('boxBlur','r')},
  motionBlur:{g:'Blur',name:'Motion blur',icon:'activity',f:[rng('a','Angle',-90,90,0),rng('d','Distance',2,250,20,1,999)],spread:p=>p.d/2+2,px:['d'],run:X('motionBlur','a','d')},
  radialBlur:{g:'Blur',name:'Radial blur',icon:'loader',f:[pick('m','Method','zoom',[['zoom','Zoom'],['spin','Spin']]),rng('a','Amount',1,100,25)],spread:p=>20+p.a,run:X('radialBlur','a','m')},
  surfaceBlur:{g:'Blur',name:'Surface blur',icon:'layers-3',f:[rng('r','Radius',1,20,5),rng('t','Threshold',2,100,20)],near:p=>p.r+1,px:['r'],run:X('surfaceBlur','r','t')},
  lensBlur:{g:'Blur',name:'Lens blur',icon:'aperture',f:[rng('r','Radius',1,60,12),rng('b','Bright spots',0,100,35),rng('t','From brightness',0,254,200)],spread:p=>p.r+2,px:['r'],run:(c,p)=>lens(c,p.r,p.b/6,p.t)},
  tiltShift:{g:'Blur',name:'Tilt-shift',icon:'scan-line',f:[rng('r','Blur',1,60,14),rng('y','Focus at %',0,100,55),rng('s','Sharp band %',0,60,12),rng('f','Fade %',2,80,25),rng('a','Angle',-90,90,0)],whole:true,px:['r'],run(c,p){
    const w=c.width,h=c.height,a=p.a*Math.PI/180,nx=-Math.sin(a),ny=Math.cos(a),cy=h*p.y/100,L=(Math.abs(w*nx)+Math.abs(h*ny))/2+1,s0=h*p.s/200,s1=s0+h*p.f/100,src=C().cloneCanvas(c);
    for(const [k,from,to] of [[.35,s0,s0+(s1-s0)*.45],[1,s0+(s1-s0)*.3,s1]]){const b=soft(src,p.r*k),g=b.getContext('2d'),gr=g.createLinearGradient(w/2-nx*2*L,cy-ny*2*L,w/2+nx*2*L,cy+ny*2*L),at=(d)=>clamp(.5+d/(4*L),0,1);
      gr.addColorStop(at(-to),'#000');gr.addColorStop(at(-from),'rgba(0,0,0,0)');gr.addColorStop(at(from),'rgba(0,0,0,0)');gr.addColorStop(at(to),'#000');g.globalCompositeOperation='destination-in';g.fillStyle=gr;g.fillRect(0,0,w,h);
      const t=ctxOf(c);t.globalCompositeOperation='source-atop';t.drawImage(b,0,0);t.globalCompositeOperation='source-over'}}},
  average:{g:'Blur',name:'Average',icon:'square',f:[],run(c){each(c,(d)=>{let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=4){const a=d[i+3];r+=d[i]*a;g+=d[i+1]*a;b+=d[i+2]*a;n+=a}if(n)for(let i=0;i<d.length;i+=4){d[i]=r/n;d[i+1]=g/n;d[i+2]=b/n}})}},
  twirl:{g:'Distort',name:'Twirl',icon:'loader',f:[rng('a','Angle',-999,999,120),rng('r','Size %',5,150,100),pick('fit','Shape','oval',[['oval','Fit to picture'],['circle','Circle']])],run:(c,p)=>radial(c,p,(d,q)=>{const t=1-d;q[1]=-p.a*Math.PI/180*t*t})},
  pinch:{g:'Distort',name:'Pinch and bulge',icon:'minimize-2',f:[rng('a','Amount %',-100,100,50),rng('r','Size %',5,150,100),pick('fit','Shape','oval',[['oval','Fit to picture'],['circle','Circle']])],run:(c,p)=>{const k=p.a/100;radial(c,p,(d,q)=>{q[0]=Math.pow(Math.sin(Math.PI/2*d),-k)})}},
  spherize:{g:'Distort',name:'Spherize',icon:'circle',f:[rng('a','Amount %',-100,100,80),pick('m','Direction','both',[['both','Both'],['h','Horizontal only'],['v','Vertical only']])],run(c,p){const w=c.width/2,h=c.height/2,k=p.a/100,f=(d)=>{const a=Math.abs(d);if(a>=1||!a)return d;const t=k>=0?Math.asin(a)/(Math.PI/2):Math.sin(a*Math.PI/2);return Math.sign(d)*(a+(t-a)*Math.abs(k))};
    if(p.m==='both')return radial(c,{},(d,q)=>{q[0]=f(d)/d});warp(c,(x,y,o)=>{o[0]=p.m==='h'?w+f((x-w)/w)*w:x;o[1]=p.m==='v'?h+f((y-h)/h)*h:y})}},
  ripple:{g:'Distort',name:'Ripple',icon:'waves',f:[rng('a','Amount',0,200,30),rng('l','Size',4,300,60),rng('t','Turn',0,360,0)],px:['l','a'],spread:p=>p.a*.4+1,run:(c,p,at)=>{const a=p.a*.35,k=Math.PI*2/p.l,t=p.t*Math.PI/180;warp(c,(x,y,o)=>{o[0]=x+Math.sin((y+at.y)*k+t)*a;o[1]=y+Math.sin((x+at.x)*k*1.13+t)*a})}},
  zigzag:{g:'Distort',name:'Pond ripples',icon:'circle-dashed',f:[rng('a','Amount',-100,100,30),rng('n','Rings',1,20,6),pick('fit','Shape','oval',[['oval','Fit to picture'],['circle','Circle']])],run:(c,p)=>radial(c,p,(d,q)=>{q[0]=1+Math.sin(d*Math.PI*2*p.n)*(1-d)*p.a/100*.28})},
  polar:{g:'Distort',name:'Polar coordinates',icon:'orbit',f:[pick('m','Turn','in',[['in','Straight to round'],['out','Round to straight']])],run(c,p){const w=c.width,h=c.height,cx=w/2,cy=h/2;
    if(p.m==='in')warp(c,(x,y,o)=>{const dx=(x-cx)/cx,dy=(y-cy)/cy,a=Math.atan2(dx,-dy);o[0]=(a/(Math.PI*2)+.5)*w;o[1]=Math.sqrt(dx*dx+dy*dy)*h},'wrapx');
    else warp(c,(x,y,o)=>{const a=(x/w-.5)*Math.PI*2,r=y/h;o[0]=cx+Math.sin(a)*r*cx;o[1]=cy-Math.cos(a)*r*cy})}},
  lensFix:{g:'Distort',name:'Lens correction',icon:'camera',f:[rng('k','Straighten bulge',-100,100,0),rng('z','Zoom %',50,200,100),rng('v','Edge light',-100,100,0)],run(c,p){const w=c.width/2,h=c.height/2,R=Math.hypot(w,h),k=p.k/100*.45,z=100/p.z;if(k||z!==1)warp(c,(x,y,o)=>{const dx=(x-w)/R*z,dy=(y-h)/R*z,m=1+k*(dx*dx+dy*dy);o[0]=w+dx*m*R;o[1]=h+dy*m*R},'none');
    if(p.v){const v=p.v/100;each(c,(d,W,H)=>{for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i+=4){const f=1+((x-w)*(x-w)+(y-h)*(y-h))/(R*R)*v;d[i]*=f;d[i+1]*=f;d[i+2]*=f}})}}},
  displaceNoise:{g:'Distort',name:'Rough edges',icon:'spline',f:[rng('a','Amount',1,60,4),rng('l','Size',4,200,24)],px:['a','l'],spread:p=>p.a+1,quick:false,run(c,p,at){const w=c.width,h=c.height,u=clouds(w,h,p.l,.5,at.x,at.y),v=clouds(w,h,p.l,.5,at.x,at.y);warp(c,(x,y,o)=>{const i=(y|0)*w+(x|0);o[0]=x+(u[i]-.5)*4*p.a;o[1]=y+(v[i]-.5)*4*p.a})}},
  offset:{g:'Distort',name:'Offset',icon:'move',f:[rng('x','Right',-2000,2000,0,1,16000),rng('y','Down',-2000,2000,0,1,16000),pick('e','Gaps','wrap',[['wrap','Wrap around'],['clamp','Repeat the edge'],['none','See-through']])],whole:true,px:['x','y'],run:(c,p)=>warp(c,(x,y,o)=>{o[0]=x-p.x;o[1]=y-p.y},p.e)},
  noise:{g:'Noise',name:'Add noise',icon:'sparkles',f:[rng('a','Amount',0,100,20),pick('d','Spread','even',[['even','Even'],['gauss','Gaussian']]),chk('m','One color',false)],quick:false,run(c,p){const a=p.a/100*64,n=p.d==='gauss'?()=>(rnd()+rnd()+rnd()+rnd()-2)*1.4*a:()=>(rnd()-.5)*2*a;each(c,(d)=>{for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const v=n();d[i]+=v;d[i+1]+=p.m?v:n();d[i+2]+=p.m?v:n()}})}},
  denoise:{g:'Noise',name:'Remove noise',icon:'wand-sparkles',f:[rng('s','Strength',0,100,65)],near:()=>2,quick:false,run:X('denoise','s')},
  median:{g:'Noise',name:'Median',icon:'sliders-horizontal',f:[rng('r','Radius',1,30,3)],near:p=>p.r+1,px:['r'],run:(c,p)=>each(c,(d,w,h)=>d.set(median(d,w,h,Math.max(1,Math.round(p.r)))))},
  dust:{g:'Noise',name:'Dust and scratches',icon:'eraser',f:[rng('r','Radius',1,30,3),rng('t','Threshold',0,255,20)],near:p=>p.r+1,px:['r'],run:(c,p)=>each(c,(d,w,h)=>{const m=median(d,w,h,Math.max(1,Math.round(p.r)));for(let i=0;i<d.length;i+=4)if(Math.max(Math.abs(d[i]-m[i]),Math.abs(d[i+1]-m[i+1]),Math.abs(d[i+2]-m[i+2]))>p.t){d[i]=m[i];d[i+1]=m[i+1];d[i+2]=m[i+2]}})},
  pixelate:{g:'Pixelate',name:'Pixelate',icon:'grid-3x3',f:[rng('s','Cell size',2,80,14,1,400)],px:['s'],quick:false,run:X('pixelate','s',[false])},
  crystallize:{g:'Pixelate',name:'Crystallize',icon:'gem',f:[rng('s','Cell size',3,150,20)],near:()=>0,px:['s'],quick:false,run(c,p){const s=Math.max(3,p.s);each(c,(d,w,h)=>{const gw=Math.ceil(w/s)+2,gh=Math.ceil(h/s)+2,n=gw*gh,px=new Float32Array(n),py=new Float32Array(n),A=new Float64Array(n*5),id=new Int32Array(w*h);
    for(let j=0;j<gh;j++)for(let i=0;i<gw;i++){px[j*gw+i]=(i-1+rnd())*s;py[j*gw+i]=(j-1+rnd())*s}
    for(let y=0,q=0;y<h;y++)for(let x=0;x<w;x++,q++){const gx=Math.floor(x/s)+1,gy=Math.floor(y/s)+1;let b=0,m=1e18;for(let j=Math.max(0,gy-1);j<=Math.min(gh-1,gy+1);j++)for(let i=Math.max(0,gx-1);i<=Math.min(gw-1,gx+1);i++){const k=j*gw+i,dx=px[k]-x,dy=py[k]-y,t=dx*dx+dy*dy;if(t<m){m=t;b=k}}
      id[q]=b;const i=q*4,a=d[i+3],o=b*5;A[o]+=d[i]*a;A[o+1]+=d[i+1]*a;A[o+2]+=d[i+2]*a;A[o+3]+=a;A[o+4]++}
    for(let q=0;q<id.length;q++){const o=id[q]*5,i=q*4,a=A[o+3];if(!a)continue;d[i]=A[o]/a;d[i+1]=A[o+1]/a;d[i+2]=A[o+2]/a;d[i+3]=a/A[o+4]}})}},
  halftone:{g:'Pixelate',name:'Color halftone',icon:'grid-2x2',f:[rng('s','Dot size',3,60,8),pick('m','Ink','cmy',[['cmy','Three colors'],['bw','Black']]),rng('a','Angle',0,90,15)],px:['s'],quick:false,run(c,p){const s=Math.max(3,p.s),w=c.width,h=c.height,B=soft(c,s*.35),b=ctxOf(B).getImageData(0,0,w,h).data;
    each(c,(d)=>{const ch=p.m==='bw'?[[0,p.a]]:[[0,p.a],[1,p.a+60],[2,p.a+30]];for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=255;
      for(const [k,ang] of ch){const a=ang*Math.PI/180,ca=Math.cos(a),sa=Math.sin(a);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){if(!d[i+3])continue;const u=(x*ca+y*sa)/s,v=(-x*sa+y*ca)/s;let t=0;
          for(const [ou,ov] of [[0,0],[1,0],[0,1],[1,1]]){const gu=Math.floor(u-.5)+ou+.5,gv=Math.floor(v-.5)+ov+.5,X0=Math.round((gu*ca-gv*sa)*s),Y0=Math.round((gu*sa+gv*ca)*s),j=(clamp(Y0,0,h-1)*w+clamp(X0,0,w-1))*4,l=p.m==='bw'?lum(b,j):b[j+k],R=Math.sqrt(Math.max(0,1-l/255))*.72*s,q=R-Math.hypot(u-gu,v-gv)*s+.5;if(q>t)t=q}
          if(t<=0)continue;t=t>1?1:t;if(p.m==='bw'){const z=255*(1-t);d[i]=d[i+1]=d[i+2]=z}else d[i+k]=Math.min(d[i+k],255*(1-t))}}})}},
  clouds:{g:'Render',name:'Clouds',icon:'cloud',f:[col('a','Color 1','#ffffff'),col('b','Color 2','#4a7bd0'),rng('s','Size',8,800,220),rng('r','Detail',20,80,55),pick('m','Mix','replace',[['replace','Replace the picture'],['difference','Difference'],['screen','Lighten the picture']])],whole:true,fill:true,px:['s'],quick:false,run(c,p){const w=c.width,h=c.height,n=clouds(w,h,p.s,p.r/100),a=hex(p.a),b=hex(p.b);
    each(c,(d)=>{for(let q=0,i=0;q<n.length;q++,i+=4){const t=clamp((n[q]-.5)*1.7+.5,0,1),r=b.r+(a.r-b.r)*t,g=b.g+(a.g-b.g)*t,z=b.b+(a.b-b.b)*t;if(p.m==='replace'){d[i]=r;d[i+1]=g;d[i+2]=z;d[i+3]=255}else if(p.m==='difference'){d[i]=Math.abs(d[i]-r);d[i+1]=Math.abs(d[i+1]-g);d[i+2]=Math.abs(d[i+2]-z)}else{d[i]=255-(255-d[i])*(255-r)/255;d[i+1]=255-(255-d[i+1])*(255-g)/255;d[i+2]=255-(255-d[i+2])*(255-z)/255}}})}},
  flare:{g:'Render',name:'Lens flare',icon:'sun',f:[rng('x','Across %',-20,120,70),rng('y','Down %',-20,120,28),rng('b','Brightness %',10,300,100),rng('s','Size %',10,300,100),col('c','Color','#ffd9a0')],whole:true,run(c,p){const w=c.width,h=c.height,g=ctxOf(c),x=w*p.x/100,y=h*p.y/100,U=Math.min(w,h)*p.s/100,k=hex(p.c),rgba=(r,gg,b,a)=>`rgba(${r|0},${gg|0},${b|0},${a})`,B=p.b/100;
    const t=mk(w,h),q=t.getContext('2d');q.globalCompositeOperation='lighter';const blob=(cx,cy,r,st)=>{const gr=q.createRadialGradient(cx,cy,0,cx,cy,r);for(const [o,s] of st)gr.addColorStop(o,s);q.fillStyle=gr;q.fillRect(cx-r,cy-r,r*2,r*2)};
    for(let i=0;i<Math.ceil(B);i++){q.globalAlpha=Math.min(1,B-i);blob(x,y,U*.6,[[0,rgba(k.r,k.g,k.b,.75)],[.12,rgba(k.r,k.g*.85,k.b*.6,.38)],[.45,rgba(k.r*.8,k.g*.4,k.b*.3,.1)],[1,'rgba(0,0,0,0)']]);blob(x,y,U*.07,[[0,'#fff'],[.5,'rgba(255,255,255,.9)'],[1,'rgba(255,255,255,0)']]);
      q.save();q.translate(x,y);for(let j=0;j<6;j++){q.rotate(Math.PI/6+.13);q.scale(1,.012);blob(0,0,U*(.5+(j%3)*.16),[[0,'rgba(255,255,255,.75)'],[.3,rgba(k.r,k.g,k.b,.25)],[1,'rgba(0,0,0,0)']]);q.scale(1,1/.012)}q.restore();
      const dx=w/2-x,dy=h/2-y;for(const [f,r,cr,cg,cb,a] of [[.55,.035,120,200,255,.35],[.8,.06,255,170,90,.18],[1.25,.09,120,255,170,.13],[1.55,.05,255,120,200,.22],[1.9,.15,110,150,255,.12],[2.25,.07,255,220,120,.2]])blob(x+dx*f,y+dy*f,U*r,[[0,rgba(cr,cg,cb,a*.35)],[.8,rgba(cr,cg,cb,a)],[1,rgba(cr,cg,cb,0)]])}
    g.save();g.globalCompositeOperation='source-atop';g.globalCompositeOperation='screen';const keep=C().cloneCanvas(c);g.drawImage(t,0,0);g.globalCompositeOperation='destination-in';g.drawImage(keep,0,0);g.restore()}},
  vignette:{g:'Render',name:'Vignette',icon:'circle',f:[rng('s','Strength',0,100,60)],run:X('vignette','s',[false])},
  unsharp:{g:'Sharpen',name:'Unsharp mask',icon:'triangle',f:[rng('a','Amount %',1,500,100),rng('r','Radius',.4,50,1.5,.1),rng('t','Threshold',0,100,0)],near:p=>p.r*3+2,px:['r'],quick:false,run:X('unsharp','a','r','t')},
  sharpen:{g:'Sharpen',name:'Sharpen',icon:'triangle',f:[rng('a','Amount',0,200,60)],near:()=>5,quick:false,run:X('sharpen','a')},
  highPass:{g:'Sharpen',name:'High pass',icon:'activity',f:[rng('r','Radius',.4,100,4,.1)],near:p=>p.r*3+2,px:['r'],run:X('highPass','r')},
  emboss:{g:'Stylize',name:'Emboss',icon:'stamp',f:[rng('a','Angle',-180,180,135),rng('h','Height',1,20,3),rng('k','Amount %',1,500,100)],near:p=>p.h+1,px:['h'],run(c,p){const a=p.a*Math.PI/180,ox=Math.cos(a)*p.h/2,oy=-Math.sin(a)*p.h/2,k=p.k/100;each(c,(d,w,h)=>{const s=new Uint8ClampedArray(d),at=(x,y)=>{x=Math.round(x);y=Math.round(y);return ((y<0?0:y>=h?h-1:y)*w+(x<0?0:x>=w?w-1:x))*4};
    for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){if(!s[i+3])continue;let u=at(x+ox,y+oy),v=at(x-ox,y-oy);if(!s[u+3])u=i;if(!s[v+3])v=i;const q=128+(lum(s,v)-lum(s,u))*k;d[i]=q;d[i+1]=q;d[i+2]=q}})}},
  edgeDetect:{g:'Stylize',name:'Find edges',icon:'square-dashed',f:[],near:()=>2,run(c){sobel(c,(v)=>255-v)}},
  glowEdges:{g:'Stylize',name:'Glowing edges',icon:'sparkles',f:[rng('w','Edge width',.3,10,1.5,.1),rng('b','Brightness %',10,400,150)],near:p=>p.w*3+2,px:['w'],run:(c,p)=>{put(c,soft(c,p.w));sobel(c,(v)=>v*p.b/100)}},
  solarize:{g:'Stylize',name:'Solarize',icon:'sun',f:[],run:X('solarize')},
  oilLike:{g:'Stylize',name:'Oil paint',icon:'brush',f:[rng('r','Brush size',1,12,4),rng('s','Shine %',0,100,20)],near:p=>p.r+1,px:['r'],run:(c,p)=>kuwahara(c,Math.max(1,Math.round(p.r)),p.s/100)},
  diffuse:{g:'Stylize',name:'Diffuse',icon:'cloud',f:[rng('r','Reach',1,60,6)],spread:p=>p.r,px:['r'],quick:false,run:(c,p)=>warp(c,(x,y,o)=>{const a=rnd()*Math.PI*2,r=Math.sqrt(rnd())*p.r;o[0]=Math.floor(x+Math.cos(a)*r)+.5;o[1]=Math.floor(y+Math.sin(a)*r)+.5})},
  wind:{g:'Stylize',name:'Wind',icon:'wind',f:[rng('l','Length',2,200,40),rng('n','Amount %',1,100,40),pick('d','From','left',[['left','The left'],['right','The right']])],spread:p=>p.l,px:['l'],quick:false,run(c,p){each(c,(d,w,h)=>{const s=new Uint8ClampedArray(d),dir=p.d==='left'?1:-1;for(let y=0;y<h;y++){let run=0,j=0,st=-1;for(let q=0;q<w;q++){const x=dir>0?q:w-1-q,i=(y*w+x)*4;if(run>0){const t=run/j,k=t*t*.85,o=st,a1=s[o+3]*k,a0=d[i+3]*(1-k),A=a0+a1;if(A>0){for(let n=0;n<3;n++)d[i+n]=(d[i+n]*a0+s[o+n]*a1)/A;d[i+3]=Math.max(d[i+3],A)}run--}
      else if(s[i+3]>20&&rnd()<p.n/100*.06){const nx=i+4*dir;if(q<w-1&&Math.abs(lum(s,i)-lum(s,nx))+Math.abs(s[i+3]-s[nx+3])>14){st=i;j=run=Math.max(2,p.l*(.3+rnd()*.7)|0)}}}}})}},
  chromatic:{g:'Stylize',name:'Chromatic aberration',icon:'layers',f:[rng('a','Shift',0,40,4)],spread:p=>p.a+1,px:['a'],run:X('chromatic','a',[false])},
  bloom:{g:'Effects',name:'Highlight bloom',icon:'sun',f:[rng('s','Strength',0,100,50)],near:()=>45,run:X('bloom','s',[false])},
  glass:{g:'Effects',name:'Glass refraction',icon:'droplets',f:[rng('a','Amount',0,40,18)],spread:p=>p.a*1.75+4,px:['a'],run(c,p,at){const y0=Math.round(at.y),off=[];for(let y=0;y<c.height;y++){const z=(y+y0)&~1;off.push(Math.round(Math.sin(z*.11)*p.a+Math.sin(z*.031)*p.a*.6))}warp(c,(x,y,o)=>{o[0]=x-off[y|0];o[1]=y});FX().raw.chromatic(Math.max(1,Math.round(p.a/8)),false)}},
  duotone:{g:'Effects',name:'Duotone',icon:'contrast',f:[col('a','Shadows','#1a1a40'),col('b','Highlights','#ffd166')],run:X('duotone','a','b')},
  plasma:{g:'Effects',name:'Plasma shader',icon:'flame',f:[rng('s','Scale',1,20,5)],quick:false,run:X('plasma','s',[false])},
  scanlines:{g:'Effects',name:'Scanlines',icon:'align-justify',f:[rng('g','Gap',1,12,3),rng('s','Strength',0,100,30)],px:['g'],quick:false,run:X('scanlines','g','s')},
  weave:{g:'Effects',name:'Canvas texture',icon:'grid-3x3',f:[rng('s','Strength',0,100,40)],quick:false,run:X('weave','s')},
  grain:{g:'Effects',name:'Film grain',icon:'film',f:[rng('a','Amount',0,100,20),rng('s','Size',1,6,1,.5)],quick:false,run(c,p){const w=c.width,h=c.height,s=p.s,gw=Math.ceil(w/s)+2,gh=Math.ceil(h/s)+2,n=new Float32Array(gw*gh);for(let i=0;i<n.length;i++)n[i]=(rnd()+rnd()+rnd()-1.5)*p.a*1.1;each(c,(d)=>{for(let y=0,i=0;y<h;y++){const gy=(y/s|0)*gw;for(let x=0;x<w;x++,i+=4){if(!d[i+3])continue;const l=lum(d,i)/255,v=n[gy+(x/s|0)]*(1.15-Math.abs(l-.45));d[i]+=v;d[i+1]+=v;d[i+2]+=v}}})}},
  extrude3d:{g:'Effects',name:'3D extrude',icon:'cuboid',f:[rng('d','Depth',1,24,12),rng('a','Angle°',0,360,45)],spread:p=>p.d+2,px:['d'],quick:false,run:X('extrude3d','d','a')},
  minimum:{g:'Other',name:'Minimum (spread dark)',icon:'minimize-2',f:[rng('r','Radius',1,100,2)],near:p=>p.r,px:['r'],run:(c,p)=>morph(c,Math.max(1,Math.round(p.r)),false)},
  maximum:{g:'Other',name:'Maximum (spread light)',icon:'maximize-2',f:[rng('r','Radius',1,100,2)],spread:p=>p.r,px:['r'],run:(c,p)=>morph(c,Math.max(1,Math.round(p.r)),true)},
  shadows:{g:'Adjust',name:'Shadows/Highlights',icon:'sun',f:[rng('s','Shadows',-100,100,35),rng('h','Highlights',-100,100,0),rng('r','Radius',1,120,30)],near:p=>p.r*2,px:['r'],run(c,p){const b=ctxOf(soft(c,p.r)).getImageData(0,0,c.width,c.height).data,s=p.s/100,k=p.h/100;each(c,(d)=>{for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const l=(b[i+3]>8?lum(b,i):lum(d,i))/255,u=(1-l)*(1-l),t=l*l,f=1+s*u*1.6*(s>0?1.25-l:1)-k*t*.45,q=s*u*14;d[i]=d[i]*f+q;d[i+1]=d[i+1]*f+q;d[i+2]=d[i+2]*f+q}})}},
  autoTone:{g:'Adjust',name:'Auto tone',icon:'contrast',f:[],run:X('autoTone')},
  autoContrast:{g:'Adjust',name:'Auto contrast',icon:'contrast',f:[],run:X('autoContrast')},
  autoColor:{g:'Adjust',name:'Auto color',icon:'palette',f:[],run:X('autoColor')},
  sepia:{g:'Adjust',name:'Sepia',icon:'image',f:[],run:X('sepia')},
};
function sobel(c,out){each(c,(d,w,h)=>{const s=new Uint8ClampedArray(d);for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){if(!s[i+3])continue;const l=x?-4:0,r=x<w-1?4:0,u=y?-w*4:0,b=y<h-1?w*4:0,n=(q)=>s[i+q+3]>127?i+q:i,A=n(u+l),B=n(u),D=n(u+r),E=n(l),G=n(r),H=n(b+l),I=n(b),J=n(b+r); // a see-through neighbour is no edge
  for(let k=0;k<3;k++){const gx=s[D+k]+2*s[G+k]+s[J+k]-s[A+k]-2*s[E+k]-s[H+k],gy=s[H+k]+2*s[I+k]+s[J+k]-s[A+k]-2*s[B+k]-s[D+k];d[i+k]=out(Math.sqrt(gx*gx+gy*gy))}}})}
/* oil paint: each pixel takes the mean of the calmest of the four squares round it (Kuwahara), with sums prepared once */
function kuwahara(c,r,shine){each(c,(d,w,h)=>{const W=w+1,n=W*(h+1),[R,G,B,L,Q]=[0,0,0,0,0].map(()=>new Uint32Array(n)),s=new Uint8ClampedArray(d); // differences stay right even where the sums wrap round
  for(let y=0;y<h;y++){let a=0,b=0,e=0,l=0,q=0;for(let x=0;x<w;x++){const i=(y*w+x)*4,v=lum(s,i)+.5|0,z=(y+1)*W+x+1,u=z-W;a+=s[i];b+=s[i+1];e+=s[i+2];l+=v;q+=v*v;R[z]=R[u]+a;G[z]=G[u]+b;B[z]=B[u]+e;L[z]=L[u]+l;Q[z]=Q[u]+q}}
  const sum=(T,x0,y0,x1,y1)=>(T[y1*W+x1]-T[y0*W+x1]-T[y1*W+x0]+T[y0*W+x0])>>>0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(!s[i+3])continue;let best=1e18,br=0,bg=0,bb=0,m=0;for(let k=0;k<4;k++){const x0=Math.max(0,k&1?x:x-r),x1=Math.min(w,(k&1?x+r:x)+1),y0=Math.max(0,k&2?y:y-r),y1=Math.min(h,(k&2?y+r:y)+1),N=(x1-x0)*(y1-y0),l=sum(L,x0,y0,x1,y1)/N,v=sum(Q,x0,y0,x1,y1)/N-l*l;if(v<best){best=v;br=sum(R,x0,y0,x1,y1)/N;bg=sum(G,x0,y0,x1,y1)/N;bb=sum(B,x0,y0,x1,y1)/N;m=l}}
    d[i]=br;d[i+1]=bg;d[i+2]=bb}
  if(shine>0){const t=new Uint8ClampedArray(d);for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){const i=(y*w+x)*4;if(!t[i+3])continue;const v=(lum(t,i-4-w*4)-lum(t,i+4+w*4))*shine*1.2;d[i]=t[i]+v;d[i+1]=t[i+1]+v;d[i+2]=t[i+2]+v}}})}
const GROUPS=['Blur','Distort','Noise','Pixelate','Render','Sharpen','Stylize','Other'];
const vals=(F)=>{const v={};for(const q of F.f)v[q.k]=q.val;return v};
/* settings from a file or script are forced into the range the dialog allows */
function clean(F,p){const v=vals(F);if(p&&typeof p==='object')for(const q of F.f){const x=p[q.k];if(x===undefined)continue;if(q.check)v[q.k]=!!x;else if(q.color)v[q.k]=/^#[0-9a-f]{6}$/i.test(String(x))?String(x):v[q.k];else if(q.opts)v[q.k]=q.opts.some(o=>o[0]===x)?x:v[q.k];else{const n=+x;v[q.k]=Number.isFinite(n)?clamp(n,q.min,q.hard||q.max):v[q.k]}}return v}

/* ---------- running one filter on a canvas ---------- */
function seeded(seed,fn){const R=Math.random;let s=(seed>>>0)||1;Math.random=()=>{s=(s+0x6D2B79F5)>>>0;let t=s;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};try{return fn()}finally{Math.random=R}}
/* quality below 1 (while a slider moves) works on a smaller copy of a big picture, with the pixel settings shrunk to match */
function exec(c,F,p,o){const area=c.width*c.height,q=o.q<1&&F.quick!==false&&area>2.5e5?Math.max(o.q,Math.sqrt(2.5e5/area)):1;
  const go=(cv,v)=>seeded(o.seed,()=>FX().withTarget({canvas:cv,ctx:ctxOf(cv),isMask:false,ox:0,oy:0,layer:o.L},()=>F.run(cv,v,{x:(o.x||0)*q,y:(o.y||0)*q})));
  if(q>=1){go(c,p);return c}
  const s=mk(c.width*q,c.height*q),g=ctxOf(s),v=Object.assign({},p);g.imageSmoothingQuality='high';g.drawImage(c,0,0,s.width,s.height);for(const k of F.px||[])v[k]=p[k]*q;go(s,v);
  const t=ctxOf(c);t.save();t.setTransform(1,0,0,1,0,0);t.globalCompositeOperation='copy';t.imageSmoothingQuality='high';t.drawImage(s,0,0,c.width,c.height);t.restore();return c}
const spreadOf=(F,p)=>Math.ceil(F.spread?F.spread(p):0);
/* live: works on the drawn part of src only, grown by the filter's reach except on the sides where the picture ends at the page (bits of m.e) */
function live(F,src,p,o){const b=F.whole?{x:0,y:0,w:src.width,h:src.height}:C().alphaBounds(src,0)||(F.fill?{x:0,y:0,w:src.width,h:src.height}:null);if(!b)return null;
  const s=Math.max(spreadOf(F,p),Math.ceil(F.near?F.near(p):0)),e=o.m.e|0,l=F.whole||e&1?0:s,t=F.whole||e&2?0:s,r=F.whole||e&4?0:s,d=F.whole||e&8?0:s,c=mk(b.w+l+r,b.h+t+d);ctxOf(c).drawImage(src,l-b.x,t-b.y);
  exec(c,F,p,{q:o.q,seed:o.m.s,L:o.L,x:b.x-l,y:b.y-t});return {c,dx:b.x-l,dy:b.y-t}}
function register(){const T=M().MODS;
  for(const id of Object.keys(FILTERS)){const F=FILTERS[id],p={};for(const q of F.f)p[q.k]=q.check?['check',q.val,q.label]:q.color?['color',q.val,q.label]:q.opts?['select',q.val,q.opts.map(o=>o[0]),q.label,q.opts.map(o=>o[1])]:[q.label,q.min,q.max,q.step,q.val];
    T['f.'+id]={name:F.name,icon:F.icon,p,px:F.px,heavy:true,live:true,apply:(src,v,o)=>live(F,src,clean(F,o.m.p),o)}}
  const A=window.SupAdjust;for(const k of A.ORDER){if(k==='-')continue;const K=A.KINDS[k];T['a.'+k]={name:K.name,icon:K.icon,p:{},adj:k,live:true,apply(src,v,o){const c=C().cloneCanvas(src);each(c,(d,w,h)=>A.run(d,{k,p:o.m.p},w,h));return {c,dx:0,dy:0}}}}}

/* ---------- choosing between pixels and live ---------- */
const keep=()=>LS.get('sup.liveFilters','0')==='1',made=(L)=>!!(L.smart||L.textSpec||L.vector||L.sym||L.fillSpec||L.s3d||L.frame),isMod=(m)=>!!(m&&/^[fad]\./.test(m.type));
function isLive(L){L=L||C().getActive();return !!L&&!C().isGroup(L)&&!L.adj&&S().paintingTarget==='layer'&&(keep()||made(L)||(L.mods||[]).some(isMod))}
function edges(L){const b=C().alphaBounds(L.canvas,0);if(!b||L.rot)return 0;const x=(L.x||0)+b.x,y=(L.y||0)+b.y;return (x<=0?1:0)|(y<=0?2:0)|(x+b.w>=S().docW?4:0)|(y+b.h>=S().docH?8:0)}
let last=null;
const said=(type,p,old)=>{last={type,p};try{if(window.SupActions)window.SupActions.note({k:type[0]==='a'?'adjust':'filter',id:type.slice(2),p})}catch(e){}}; // the last filter used, also told to a running recording
function newMod(L,type,p){return {id:'m'+Math.random().toString(36).slice(2,8),type,on:true,p:p||{},e:edges(L),s:1+Math.floor(Math.random()*1e9)}}
function show(L,label){M().changed(L,label);try{window.refreshLayersUI();UI().refreshInspector()}catch(e){}}
// a selection at the moment of adding becomes the filter mask, as in Photoshop
function selMask(L){if(!C().hasSel()||L.fmask)return false;const m=mk(S().docW,S().docH),g=m.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,m.width,m.height);const t=C().cloneCanvas(C().selCanvas),q=t.getContext('2d');q.globalCompositeOperation='source-in';q.fillStyle='#fff';q.fillRect(0,0,t.width,t.height);g.drawImage(t,0,0);L.fmask=m;L.fmOff=undefined;C().selClear(true);return true}
function add(L,type,p,ask){const m=newMod(L,type,p),D=M().MODS[type];if(!D)return null;if((L.mods||[]).length>=24){toast('A layer can carry 24 filters at most');return null}const sel=ask?null:selMask(L);L.mods=(L.mods||[]).concat([m]);if(ask)edit(L,m,true);else show(L,D.name);return m}
function open(id,o){const F=FILTERS[id];if(!F||!UI().needLeaf(F.name))return;const L=C().getActive();if(isLive(L)){const p=clean(F,o&&o.p);if(!F.f.length||(o&&o.now))said('f.'+id,p);return add(L,'f.'+id,p,F.f.length>0&&!(o&&o.now))}
  const v=clean(F,o&&o.p),seed=1+Math.floor(Math.random()*1e9),opt={spread:spreadOf(F,v),near:F.near?F.near(v):0,whole:F.whole,fill:F.fill};
  const run=(q)=>FX().guarded(()=>{const t=FX().targetCtx(),mk=S().paintingTarget!=='layer';exec(t.canvas,F,clean(F,v),{q,seed,L,x:t.ox-(mk?0:L.x||0),y:t.oy-(mk?0:L.y||0)});C().pushHistory(F.name)},Object.assign(opt,{spread:spreadOf(F,v),near:F.near?F.near(v):0}));
  if(!F.f.length||(o&&o.now)){said('f.'+id,v);return run(1)}
  const Q=slow();return UI().previewDialog({title:F.name,label:F.name,build:(h,up)=>UI().fieldRows(h,F.f,v,()=>Q.touch(up)),apply:(pv)=>{if(!pv){Q.end();said('f.'+id,Object.assign({},v))}const t=performance.now(),r=run(pv?Q.q:1);if(pv)Q.took(performance.now()-t);return r}})}
/* Preview quality: once a full preview has taken long, moving a slider shows a quick one and the full one follows when it rests */
function slow(){let ms=0,tm=0;const Q={q:1,took(t){if(Q.q>=1)ms=t},touch(up){clearTimeout(tm);if(ms>90){Q.q=.3;tm=setTimeout(()=>{Q.q=1;up()},260)}else Q.q=1;up()},end(){clearTimeout(tm);Q.q=1}};return Q}
/* the settings of one entry, for a new one or later on */
function edit(L,m,isNew){const D=M().MODS[m.type];if(!D)return;if(D.own){const lk=window.SupTools.lockedOf(L);if(lk)return toast('“'+lk.name+'” is locked — click its lock to edit it');S().activeId=L.id;return D.edit(L,m)} /* has a window of its own */const id=L.id,F=/^f\./.test(m.type)?FILTERS[m.type.slice(2)]:null,k=D.adj,was=JSON.stringify(m.p||{}),on0=m.on;if(!F&&!k)return openCard(L,m);if(F&&!F.f.length||k==='invert'){if(isNew){selMask(L);return show(L,D.name)}return toast('“'+D.name+'” has no settings')}
  const lk=window.SupTools.lockedOf(L);if(lk&&!isNew)return toast('“'+lk.name+'” is locked — click its lock to edit it');
  const adj=k?window.SupAdjust.clean({k,p:m.p}):null,v=F?clean(F,m.p):null,Q=slow(),fm0=L.fmask,find=()=>{const N=C().findItem(id),q=N&&(N.mods||[]).find(z=>z.id===m.id);return q?[N,q]:[]};let sel=isNew&&C().hasSel()?C().snapCanvas(C().selCanvas):null;if(isNew)selMask(L);
  UI().previewDialog({title:D.name,ok:'OK',wide:k==='curves'||k==='levels',raw:true,build:(h,up)=>{const go=()=>Q.touch(up);if(F)UI().fieldRows(h,F.f,v,go);else{window.SupAdjust.css();window.SupAdjust.controls(h,adj,go,()=>{},()=>window.SupAdjust.histOf(L.canvas))}},
    apply(vis){const [N,q]=find();if(!q)return;q.on=vis;q.p=JSON.parse(JSON.stringify(F?v:adj.p));M().setQuality(Q.q,id);try{const t=performance.now();C().render();Q.took(performance.now()-t)}finally{M().setQuality(1)}},
    done(ok){Q.end();const [N,q]=find();if(!q)return;if(ok){q.on=true;q.p=JSON.parse(JSON.stringify(F?v:adj.p));if(isNew)said(m.type,q.p);else last={type:m.type,p:q.p};if(isNew||JSON.stringify(q.p)!==was)C().pushHistory(isNew?D.name:'Edit '+D.name)}
      else if(isNew){N.mods=N.mods.filter(z=>z!==q);N.fmask=fm0;if(sel){C().setSelCanvas(C().cloneCanvas(sel));S().selPath={kind:'mask'}}}else{q.p=JSON.parse(was);q.on=on0}C().render();try{window.refreshLayersUI();UI().refreshInspector()}catch(e){}}})}
// the older modifiers have their settings in the Modifiers tab
function openCard(L,m){S().activeId=L.id;try{M().openIds.add(m.id);UI().showModifiers()}catch(e){}}
function adjust(k,p0){const L=C().getActive();if(!L||!UI().needLeaf(window.SupAdjust.KINDS[k].name))return false;if(k==='invert')said('a.invert',{});add(L,'a.'+k,window.SupAdjust.clean({k,p:p0||null}).p,k!=='invert');return true}
/* how strongly an entry shows, and how it mixes with the picture before it */
function blend(L,m){const D=M().MODS[m.type];if(!D)return;const v={op:m.op==null?100:m.op,bl:m.bl||''},w=JSON.stringify(v),id=L.id,find=()=>{const N=C().findItem(id);return N&&(N.mods||[]).find(z=>z.id===m.id)},set=(q,z)=>{if(!q)return;if(z.op>=100)delete q.op;else q.op=z.op;if(z.bl)q.bl=z.bl;else delete q.bl};
  const MODE=[['','Normal'],['multiply','Multiply'],['darken','Darken'],['color-burn','Color Burn'],['screen','Screen'],['lighten','Lighten'],['color-dodge','Color Dodge'],['lighter','Linear Dodge (Add)'],['overlay','Overlay'],['soft-light','Soft Light'],['hard-light','Hard Light'],['difference','Difference'],['exclusion','Exclusion'],['hue','Hue'],['saturation','Saturation'],['color','Color'],['luminosity','Luminosity']];
  UI().previewDialog({title:'Blending: '+D.name,ok:'OK',raw:true,start:false,build:(h,up)=>UI().fieldRows(h,[pick('bl','Mode',v.bl,MODE),rng('op','Opacity %',0,100,v.op)],v,up),apply:(vis)=>{set(find(),vis?v:JSON.parse(w));C().render()},done(ok){set(find(),ok?v:JSON.parse(w));if(ok&&JSON.stringify(v)!==w)C().pushHistory('Filter blending');C().render();try{window.refreshLayersUI();UI().refreshInspector()}catch(e){}}})}
/* a plugin's filter can be gone: removed, or switched off */
const was=()=>{if(last){const D=M().MODS[last.type];if(!D||last.type[0]==='d'&&!D.again)last=null}return last};
function again(){if(!was())return toast('No filter used yet');const L=C().getActive();if(last.type[0]==='d')return M().MODS[last.type].again(last.p);if(last.type[0]==='a'){const k=last.type.slice(2);if(isLive(L))return add(L,last.type,JSON.parse(JSON.stringify(last.p||{})));return FX().applyAdj({k,p:last.p||{}})}open(last.type.slice(2),{p:last.p,now:true})}
const lastName=()=>was()?M().MODS[last.type].name:'Last Filter';

/* ---------- filter mask ---------- */
function addMask(L,hide){const m=mk(S().docW,S().docH),g=m.getContext('2d');g.fillStyle=hide?'#000':'#fff';g.fillRect(0,0,m.width,m.height);if(C().hasSel()){L.fmask=undefined;selMask(L)}else L.fmask=m;L.fmOff=undefined;S().activeId=L.id;S().paintingTarget='fmask';show(L,'Add filter mask')}
function dropMask(L){L.fmask=undefined;L.fmOff=undefined;if(S().paintingTarget==='fmask')S().paintingTarget='layer';show(L,'Delete filter mask')}

/* ---------- rows under the layer in the Layers panel ---------- */
const has=(L)=>!!(L&&Array.isArray(L.mods)&&L.mods.length&&!C().isGroup(L));
function thumb(L){const m=L.fmask,w=S().docW,h=S().docH,k=26/Math.max(w,h),t=mk(Math.max(6,w*k),Math.max(6,h*k)),g=t.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,t.width,t.height);g.drawImage(m,0,0,t.width,t.height);return t}
function rows(L,depth){if(!has(L))return [];const out=[],ind=`<i class="lyInd" style="width:${depth*13+(L.clip?15:0)+14}px"></i>`,A=L.id===S().activeId,any=L.mods.some(m=>m&&m.on!==false);
  const top=document.createElement('div');top.className='lyF lyFh'+(any?'':' off');top.dataset.fl=L.id;const on=A&&S().paintingTarget==='fmask';
  top.innerHTML=`<button class="iconBtn lyFe${any?'':' off'}" data-f="all" title="${any?'Hide':'Show'} all filters" aria-label="${any?'Hide':'Show'} all filters">${ico(any?'eye':'eye-off')}</button>${ind}`+(L.fmask?`<span class="lyFm${on?' on':''}${L.fmOff?' dis':''}" data-f="mask" title="Filter mask — click to paint on it (black hides the filters) · Shift+click switches it ${L.fmOff?'on':'off'}"></span>`:'')+`<button class="lyFt" data-f="fold" title="${L.modsShut?'Show':'Fold'} the list">${ico(L.modsShut?'chevron-right':'chevron-down')}<span>Filters</span></button>`;
  if(L.fmask)try{top.querySelector('.lyFm').appendChild(thumb(L))}catch(e){}out.push(top);if(L.modsShut)return out;
  for(let i=L.mods.length-1;i>=0;i--){const m=L.mods[i],D=m&&M().MODS[m.type],d=document.createElement('div'),v=m&&m.on!==false;d.className='lyF'+(v?'':' off');d.dataset.fl=L.id;d.dataset.fi=i;const nm=D?D.name:'Unknown filter',note=m&&((m.bl?1:0)||(m.op!=null&&m.op<100))?`${m.op!=null&&m.op<100?Math.round(m.op)+'%':''}`:'';
    d.innerHTML=`<button class="iconBtn lyFe${v?'':' off'}" data-f="eye" title="${v?'Hide':'Show'}" aria-label="${v?'Hide':'Show'} ${esc(nm)}">${ico(v?'eye':'eye-off')}</button>${ind}<span class="lyFn" data-f="name" title="Double-click to change its settings · drag to reorder">${ico(D?D.icon||'sparkles':'alert-triangle')}<span>${esc(nm)}</span></span>${note?`<em>${note}</em>`:''}<button class="lyFb" data-f="blend" title="Blending options" aria-label="Blending options of ${esc(nm)}">${ico('sliders-horizontal')}</button>`;out.push(d)}
  return out}
const parts=(e)=>{const r=e.target.closest&&e.target.closest('.lyF');if(!r)return null;const L=C().findItem(r.dataset.fl);if(!L)return null;return {r,L,i:r.dataset.fi==null?-1:+r.dataset.fi,m:r.dataset.fi==null?null:(L.mods||[])[+r.dataset.fi],f:(e.target.closest('[data-f]')||{dataset:{}}).dataset.f}};
function locked(L){const k=window.SupTools.lockedOf(L);if(k)toast('“'+k.name+'” is locked — click its lock to edit it');return !!k}
function sel(L,t){S().activeId=L.id;S().paintingTarget=t||'layer';C().render();window.refreshLayersUI();try{UI().refreshInspector()}catch(e){}}
function click(e){const q=parts(e);if(!q)return false;const {L,m,f}=q;
  if(f==='fold'){L.modsShut=L.modsShut?undefined:true;window.refreshLayersUI();return true}
  if(f==='mask'){if(e.shiftKey){L.fmOff=L.fmOff?undefined:true;show(L,L.fmOff?'Disable filter mask':'Enable filter mask');return true}if((e.ctrlKey||e.metaKey)){const c=C().cloneCanvas(C().fmAlpha(L));C().setSelCanvas(c);S().selPath={kind:'mask'};C().pushHistory('Load filter mask');C().render();return true}sel(L,'fmask');return true}
  if(locked(L))return true;
  if(f==='all'){const v=!L.mods.some(z=>z.on!==false);for(const z of L.mods)z.on=v;show(L,v?'Show filters':'Hide filters');return true}
  if(f==='eye'&&m){m.on=m.on===false;show(L,m.on?'Show filter':'Hide filter');return true}
  if(f==='blend'&&m){S().activeId=L.id;blend(L,m);return true}
  if(e.detail===2&&m){S().activeId=L.id;S().paintingTarget='layer';edit(L,m);return true}
  if(L.id!==S().activeId||S().paintingTarget!=='layer')sel(L);return true}
const copyOf=(m)=>Object.assign(JSON.parse(JSON.stringify(m)),{id:'m'+Math.random().toString(36).slice(2,8)});
function menu(e){const q=parts(e);if(!q)return false;const {L,i,m}=q,D=m&&M().MODS[m.type],P=window.SupProUI,mv=(d)=>{const a=L.mods;[a[i],a[i+d]]=[a[i+d],a[i]];show(L,'Reorder filters')};S().activeId=L.id;const lk=!!window.SupTools.lockedOf(L),it=[];
  const none=!D||m&&(m.type==='a.invert'||(/^f\./.test(m.type)&&!FILTERS[m.type.slice(2)].f.length));
  if(m)it.push({label:D?(none?D.name+' has no settings':'Edit '+D.name+'…'):'Unknown filter',icon:'sliders-horizontal',disabled:none||lk,fn:()=>edit(L,m)},{label:'Blending Options…',icon:'blend',disabled:!D||lk,fn:()=>blend(L,m)},{sep:1},{label:m.on===false?'Show Filter':'Hide Filter',icon:m.on===false?'eye':'eye-off',disabled:lk,fn:()=>{m.on=m.on===false;show(L,'Filter visibility')}},{label:'Duplicate',icon:'copy',disabled:lk,fn:()=>{L.mods.splice(i+1,0,copyOf(m));show(L,'Duplicate filter')}},{label:'Move Up',icon:'arrow-up',disabled:lk||i>=L.mods.length-1,fn:()=>mv(1)},{label:'Move Down',icon:'arrow-down',disabled:lk||i<=0,fn:()=>mv(-1)},{label:'Delete Filter',icon:'trash-2',disabled:lk,fn:()=>{L.mods.splice(i,1);if(!L.mods.length){L.fmask=undefined;L.fmOff=undefined}show(L,'Delete filter')}},{sep:1});
  if(L.fmask)it.push({label:L.fmOff?'Enable Filter Mask':'Disable Filter Mask',icon:'eye-off',fn:()=>{L.fmOff=L.fmOff?undefined:true;show(L,'Filter mask')}},{label:'Invert Filter Mask',icon:'contrast',fn:()=>{const f=C().flatMask(L.fmask);each(f,(d)=>{for(let z=0;z<d.length;z+=4){d[z]=255-d[z];d[z+1]=255-d[z+1];d[z+2]=255-d[z+2]}});L.fmask=f;show(L,'Invert filter mask')}},{label:'Delete Filter Mask',icon:'trash-2',fn:()=>dropMask(L)});
  else it.push({label:C().hasSel()?'Add Filter Mask from Selection':'Add Filter Mask',icon:'square-dashed',disabled:lk,fn:()=>addMask(L)});
  it.push({sep:1},{label:'Apply All to the Pixels',icon:'check',disabled:lk,fn:()=>{M().bake(L);window.refreshLayersUI()}},{label:'Delete All Filters',icon:'trash-2',disabled:lk,fn:()=>{L.mods=[];L.fmask=undefined;L.fmOff=undefined;if(S().paintingTarget==='fmask')S().paintingTarget='layer';show(L,'Delete filters')}});P.popup(it,e.clientX,e.clientY,{title:D?D.name:'Filters'});return true}
/* dragging a filter: up or down in its own list, onto another layer (Alt copies), or on the bin */
function down(e){const q=parts(e);if(!q||!q.m||e.button||q.f==='eye'||q.f==='blend'||locked(q.L))return false;const {L,m}=q,x0=e.clientX,y0=e.clientY;let on=false,line=null,cur=null;
  const over=(ev)=>{const el=document.elementFromPoint(ev.clientX,ev.clientY);cur=null;document.querySelectorAll('.lyHot,.dropInto').forEach(z=>z.classList.remove('lyHot','dropInto'));line.style.display='none';if(!el||!el.closest)return;const bin=el.closest('#delLayerBtn');if(bin){bin.classList.add('lyHot');cur={bin:1};return}
    const r=el.closest('.lyF[data-fi]');if(r&&r.dataset.fl===L.id){const b=r.getBoundingClientRect(),up=ev.clientY<b.top+b.height/2;cur={at:+r.dataset.fi+(up?1:0)};Object.assign(line.style,{display:'',left:b.left+40+'px',width:b.width-44+'px',top:(up?b.top:b.bottom)-1+'px'});return}
    const l=el.closest('.layerItem[data-id]');const N=l&&C().findItem(l.dataset.id);if(N&&N!==L&&!C().isGroup(N)&&!N.adj){l.classList.add('dropInto');cur={to:N}}};
  const mv=(ev)=>{if(!on){if(Math.hypot(ev.clientX-x0,ev.clientY-y0)<5)return;on=true;line=document.createElement('div');line.className='lyLine';document.body.append(line);document.body.classList.add('lyDragging')}over(ev)};
  const end=(ev,ok)=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);removeEventListener('pointercancel',no);removeEventListener('keydown',key,true);document.body.classList.remove('lyDragging');document.querySelectorAll('.lyHot,.dropInto').forEach(z=>z.classList.remove('lyHot','dropInto'));if(line)line.remove();if(!on)return;const eat=(z)=>{z.stopPropagation();z.preventDefault()};addEventListener('click',eat,true);setTimeout(()=>removeEventListener('click',eat,true),30);if(!ok||!cur)return;
    const a=L.mods,i=a.indexOf(m);if(i<0)return;if(cur.bin){a.splice(i,1);if(!a.length)L.fmask=undefined;return show(L,'Delete filter')}
    if(cur.to){if(locked(cur.to))return;cur.to.mods=(cur.to.mods||[]).concat([copyOf(m)]);if(!ev.altKey)a.splice(i,1);S().activeId=cur.to.id;return show(cur.to,ev.altKey?'Copy filter':'Move filter')}
    const at=cur.at>i?cur.at-1:cur.at;if(at===i)return;a.splice(i,1);a.splice(at,0,m);show(L,'Reorder filters')};
  const up=(ev)=>end(ev,true),no=(ev)=>end(ev,false),key=(ev)=>{if(ev.key==='Escape'){ev.preventDefault();ev.stopImmediatePropagation();end(ev,false)}};addEventListener('pointermove',mv);addEventListener('pointerup',up);addEventListener('pointercancel',no);addEventListener('keydown',key,true);return true}

/* ---------- the Filter menu ---------- */
function items(){const by=(g)=>Object.keys(FILTERS).filter(k=>FILTERS[k].g===g).map(k=>({label:FILTERS[k].name+(FILTERS[k].f.length?'…':''),fn:()=>open(k)}));
  return [{get label(){return was()?'Last Filter: '+lastName():'Last Filter'},key:'Alt+Ctrl+F',en:()=>!!was(),fn:again},{label:'—'},{label:'Convert for Smart Filters',en:()=>{const L=C().getActive();return !!L&&!L.smart&&!L.adj},fn:()=>UI().layerCmds.smart()},{get label(){return (keep()?'✓ ':'')+'Keep Filters Editable'},fn:()=>{const v=!keep();LS.set('sup.liveFilters',v?'1':'0');toast(v?'New filters stay editable: they are listed under their layer':'New filters change the pixels of plain layers')}},{label:'—'},{label:'Liquify…',key:'Shift+Ctrl+X',fn:()=>window.SupPhoto2.liquify()},{label:'—'},...GROUPS.map(g=>({label:g,sub:by(g)}))]}
function effects(){return Object.keys(FILTERS).filter(k=>FILTERS[k].g==='Effects').map(k=>({label:FILTERS[k].name+'…',fn:()=>open(k)}))}
const css=document.createElement('style');css.textContent=`.lyF{display:flex;align-items:center;gap:6px;min-height:24px;padding:0 4px 0 2px;color:var(--dim);font-size:11.5px;-webkit-user-select:none;user-select:none;-webkit-user-select:none}
.lyF .iconBtn.lyFe{width:24px;height:22px;min-width:24px;padding:0;border:0;background:none;display:grid;place-items:center;color:inherit}.lyF .lyFe svg{width:14px;height:14px}.lyF.off .lyFn,.lyF.off .lyFt{opacity:.5}
.lyF:hover{background:color-mix(in srgb,var(--txt) 5%,transparent)}.lyFn{flex:1;min-width:0;display:flex;align-items:center;gap:6px;cursor:default;height:24px}.lyFn>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--txt)}.lyFn svg{width:13px;height:13px;flex:none}
.lyFt{flex:1;display:flex;align-items:center;gap:4px;background:none;border:0;color:inherit;font:inherit;text-align:left;padding:0;height:24px;min-width:0}.lyFt svg{width:12px;height:12px}.lyF em{font-style:normal;font-size:10.5px}
.lyFb{background:none;border:0;color:inherit;width:22px;height:22px;padding:0;display:grid;place-items:center;opacity:.55}.lyFb:hover{opacity:1;color:var(--txt)}.lyFb svg{width:13px;height:13px}
.lyFm{display:grid;place-items:center;border:1px solid var(--line2);padding:1px;cursor:pointer;position:relative}.lyFm.on{border-color:var(--acc);box-shadow:0 0 0 1px var(--acc)}.lyFm canvas{display:block}.lyFm.dis::after{content:'';position:absolute;inset:0;background:linear-gradient(to top right,transparent 46%,#e8344e 46%,#e8344e 54%,transparent 54%)}
.fRow{display:grid;grid-template-columns:minmax(84px,auto) 1fr 72px;gap:8px;align-items:center;margin:7px 0}.fRow>label:first-child{color:var(--dim)}.fRow input[type=number]{width:72px}.fRow select,.fRow .fWide{grid-column:2/4}.fRow input[type=color]{width:52px;height:26px;padding:2px}`;document.head.appendChild(css);
function boot(){if(!window.SupMods||!window.SupAdjust||!window.SupFX||!UI()||!UI().MENUS){setTimeout(boot,30);return}
  register();const T=UI().MENUS,F=T.find(m=>m.label==='Filter'),E=T.find(m=>m.label==='Effects');if(F)F.items=items();
  if(E){const old=E.items,browse=old.find(i=>/^Browse/.test(i.label)),fw=old.find(i=>/^Fireworks/.test(i.label));E.items=[...(browse?[browse,{label:'—'}]:[]),...effects(),...(fw?[{label:'—'},fw]:[])]}
  try{UI().buildMenus&&UI().buildMenus();C().render()}catch(e){}}
boot();
window.SupFilters={said,FILTERS,GROUPS,open,adjust,isLive,add,edit,blend,again,rows,click,menu,down,addMask,dropMask,clean,exec,keep,has,_warp:warp};
})();
