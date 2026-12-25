/* Supreme surroundings — light and background for the 3D Studio: your own HDRI panoramas (.hdr, .exr or a picture),
   a sky with a time of day, and a few rooms made of real light values. Needs window.Sup3DKit. Exposes window.SupEnv3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),PI=Math.PI,MAXW=2048;
const lin=(v)=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4),mix=(a,b,t)=>a+(b-a)*t,sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};

/* ---------------- Radiance .hdr: reading (made smaller on the way) and writing ---------------- */
function readHDR(buf,maxW){
  const b=new Uint8Array(buf),n=b.length;let p=0;const line=()=>{let s='';while(p<n&&b[p]!==10&&s.length<1000)s+=String.fromCharCode(b[p++]);p++;return s};
  if(!/^#\?/.test(line()))throw new Error('This is not a Radiance .hdr file');let ex=1;for(let i=0;i<200;i++){const l=line();if(!l.trim())break;const m=/^EXPOSURE=\s*([\d.eE+-]+)/.exec(l);if(m&&+m[1]>0)ex*=+m[1];if(/^FORMAT=.*xyze/i.test(l))throw new Error('XYZ colors are not supported')}
  const m=/^([-+])Y\s+(\d+)\s+([-+])X\s+(\d+)/.exec(line());if(!m)throw new Error('The picture in this file is turned in an unusual way');const h=+m[2],w=+m[4];if(!(w>0&&h>0&&w<=65536&&h<=65536))throw new Error('The size in this file makes no sense');
  const f=Math.max(1,Math.ceil(w/(maxW||MAXW))),W=Math.max(1,Math.floor(w/f)),H=Math.max(1,Math.floor(h/f)),out=new Float32Array(W*H*3),row=new Uint8Array(w*4),pw=new Float64Array(256);for(let e=1;e<256;e++)pw[e]=Math.pow(2,e-136)/ex;
  for(let y=0;y<h;y++){if(p>=n)break;
    if(w>=8&&w<32768&&b[p]===2&&b[p+1]===2&&!(b[p+2]&128)&&((b[p+2]<<8)|b[p+3])===w){p+=4;for(let c=0;c<4;c++){let x=0;while(x<w){let k=b[p++];if(k===undefined)throw new Error('The file ends too early');if(k>128){k-=128;const v=b[p++];while(k--&&x<w)row[x++*4+c]=v}else{if(!k)throw new Error('The file is damaged');while(k--&&x<w)row[x++*4+c]=b[p++]}}}}
    else{let x=0,sh=0;while(x<w&&p+3<n){const r=b[p],g=b[p+1],l=b[p+2],e=b[p+3];p+=4;if(r===1&&g===1&&l===1&&x){let k=e<<sh;sh+=8;while(k--&&x<w){row.copyWithin(x*4,x*4-4,x*4);x++}}else{sh=0;row[x*4]=r;row[x*4+1]=g;row[x*4+2]=l;row[x*4+3]=e;x++}}}
    const Y=Math.floor(y/f);if(Y>=H)continue;const oy=(m[1]==='-'?Y:H-1-Y)*W*3,k=1/(f*f);for(let x=0;x<W*f;x++){const s=pw[row[x*4+3]]*k,o=oy+(m[3]==='+'?Math.floor(x/f):W-1-Math.floor(x/f))*3;out[o]+=row[x*4]*s;out[o+1]+=row[x*4+1]*s;out[o+2]+=row[x*4+2]*s}}
  return {w:W,h:H,rgb:out};
}
function writeHDR(E){
  const {w,h,rgb}=E,parts=[new TextEncoder().encode('#?RADIANCE\nSOFTWARE=Supreme Image Editor\nFORMAT=32-bit_rle_rgbe\n\n-Y '+h+' +X '+w+'\n')],px=new Uint8Array(w*4),rle=w>=8&&w<32768;
  for(let y=0;y<h;y++){for(let x=0;x<w;x++){const i=(y*w+x)*3,r=Math.max(0,rgb[i]||0),g=Math.max(0,rgb[i+1]||0),b=Math.max(0,rgb[i+2]||0),m=Math.max(r,g,b);if(!(m>1e-32)){px[x*4]=px[x*4+1]=px[x*4+2]=px[x*4+3]=0;continue}let e=Math.ceil(Math.log2(Math.min(m,1e30))+1e-9),s=Math.pow(2,8-e);if(m*s>=256){e++;s/=2}px[x*4]=Math.min(255,Math.round(r*s));px[x*4+1]=Math.min(255,Math.round(g*s));px[x*4+2]=Math.min(255,Math.round(b*s));px[x*4+3]=clamp(e+128,0,255)}
    if(!rle){parts.push(px.slice());continue}const o=[2,2,w>>8,w&255];for(let c=0;c<4;c++){let x=0;while(x<w){let r=1;while(x+r<w&&r<127&&px[(x+r)*4+c]===px[x*4+c])r++;if(r>3){o.push(128+r,px[x*4+c]);x+=r;continue}let k=0;const st=x;while(x<w&&k<128){if(x+3<w&&px[x*4+c]===px[(x+1)*4+c]&&px[x*4+c]===px[(x+2)*4+c]&&px[x*4+c]===px[(x+3)*4+c])break;x++;k++}if(k){o.push(k);for(let q=st;q<x;q++)o.push(px[q*4+c])}}}parts.push(Uint8Array.from(o))}
  let n=0;for(const q of parts)n+=q.length;const out=new Uint8Array(n);n=0;for(const q of parts){out.set(q,n);n+=q.length}return out;
}
/* half the size, by averaging */
function shrink(E,W){let {w,h,rgb}=E;while(w>W&&w>=2&&h>=2){const a=w>>1,b=h>>1,o=new Float32Array(a*b*3);for(let y=0;y<b;y++)for(let x=0;x<a;x++)for(let c=0;c<3;c++){const i=(y*2*w+x*2)*3+c,j=i+w*3;o[(y*a+x)*3+c]=(rgb[i]+rgb[i+3]+rgb[j]+rgb[j+3])/4}w=a;h=b;rgb=o}return {w,h,rgb}}
const b64=(u)=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},unb64=(s)=>{const t=atob(s),u=new Uint8Array(t.length);for(let i=0;i<t.length;i++)u[i]=t.charCodeAt(i);return u};

/* ---------------- rooms and skies ---------------- */
const paint=(w,h,fn)=>{const rgb=new Float32Array(w*h*3),o=[0,0,0];for(let y=0;y<h;y++)for(let x=0;x<w;x++){fn((x+.5)/w,(y+.5)/h,o);const i=(y*w+x)*3;rgb[i]=o[0];rgb[i+1]=o[1];rgb[i+2]=o[2]}return {w,h,rgb}};
/* a soft-edged lamp as wide and high as given (in degrees), at an angle around and above */
const lampAt=(u,v,az,el,aw,ah,soft)=>{let a=(u-.5)*360-az;a=((a+540)%360)-180;const e=(.5-v)*180-el,c=Math.cos(clamp((.5-v)*PI,-1.5,1.5));return (1-sm(aw/2-soft,aw/2+soft,Math.abs(a*c)))*(1-sm(ah/2-soft,ah/2+soft,Math.abs(e)))};
const ROOMS={
  soft:{label:'Softboxes',fn:(u,v,o)=>{const e=(.5-v)*2,g=.1+.1*sm(-1,1,e),k=lampAt(u,v,40,38,58,40,3)*11,f=lampAt(u,v,150,18,34,60,3)*3.2,r=lampAt(u,v,-75,22,12,80,2)*9,r2=lampAt(u,v,-125,22,12,80,2)*6,t=sm(.86,.95,e)*2.2;const q=.45;o[0]=(g+k*1+f*.86+r*.96+r2+t)*q;o[1]=(g+k*.965+f*.95+r*.99+r2*.95+t)*q;o[2]=(g*1.06+k*.9+f*1.08+r*1.06+r2*.86+t)*q}},
  white:{label:'White room',fn:(u,v,o)=>{const e=(.5-v)*2,b=mix(.62,1.05,sm(-.6,.5,e))+sm(.55,.8,e)*2.4;o[0]=b*.6;o[1]=b*.598;o[2]=b*.594}},
  window:{label:'Room with a window',fn:(u,v,o)=>{const e=(.5-v)*180,a=(u-.5)*360;let r=.2,g=.17,b=.14;if(e<-28){r=.13;g=.085;b=.055}else if(e>42){r=.3;g=.28;b=.25}const n=lampAt(u,v,55,14,58,46,.8);if(n>0){let q=((a-55)%360),bar=1;for(const x of [-9.7,9.7])bar*=sm(.5,1.2,Math.abs(q*Math.cos(e*PI/180)-x));bar*=sm(.5,1.2,Math.abs(e-14));const s=sm(-10,38,e),L=n*bar;r=mix(r,.05,n)+L*mix(9,11,s);g=mix(g,.05,n)+L*mix(9.4,13,s);b=mix(b,.05,n)+L*mix(8.6,17,s)}const l=lampAt(u,v,-110,4,10,12,2)*9;const w=lampAt(u,v,-110,6,60,60,26)*.35;o[0]=r+l+w;o[1]=g+l*.72+w*.68;o[2]=b+l*.4+w*.36}},
  cloudy:{label:'Cloudy sky',fn:(u,v,o)=>{const e=(.5-v)*2;if(e<0){const t=sm(-.12,0,e);o[0]=mix(.2,.62,t);o[1]=mix(.19,.65,t);o[2]=mix(.17,.7,t);return}const s=Math.sin(e*PI/2),a=(u-.5)*2*PI,x=Math.cos(a)*(1-e*.55),z=Math.sin(a)*(1-e*.55),c=.5+.5*fbm(x*3+7,z*3+3,e*3),L=(1+2*s)/3*mix(.95,1.75,c);o[0]=L*.97;o[1]=L;o[2]=L*1.06}},
};
const hash=(x,y,z)=>{let n=Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296};
const noise=(x,y,z)=>{const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),f=(t)=>t*t*(3-2*t),a=f(x-X),b=f(y-Y),c=f(z-Z);let s=0;for(let i=0;i<8;i++){const p=i&1,q=i>>1&1,r=i>>2;s+=hash(X+p,Y+q,Z+r)*(p?a:1-a)*(q?b:1-b)*(r?c:1-c)}return s};
const fbm=(x,y,z)=>{let s=0,a=.5;for(let i=0;i<5;i++){s+=a*noise(x,y,z);x*=2.03;y*=2.03;z*=2.03;a*=.5}return s*2-1};

/* the sky: light scattered once by air, haze and ozone on its way through the atmosphere */
const RG=6360e3,RT=6420e3,HR=8000,HM=1200,BR=[5.802e-6,13.558e-6,33.1e-6],BO=[.65e-6,1.881e-6,.085e-6],SUNI=4.1;
const dens=(h,o)=>{o[0]=Math.exp(-h/HR);o[1]=Math.exp(-h/HM);o[2]=Math.max(0,1-Math.abs(h-25000)/15000);return o};
const toEdge=(r,mu,R)=>{const d=R*R-r*r*(1-mu*mu);return d<0?-1:-r*mu+Math.sqrt(d)};
function through(h,mu,haze){ // light left from the sun at this height
  const r=RG+h;if(mu<0&&RG*RG-r*r*(1-mu*mu)>0){const t=-r*mu-Math.sqrt(RG*RG-r*r*(1-mu*mu));if(t>0)return [0,0,0]}
  const L=toEdge(r,mu,RT),n=24,o=[0,0,0],s=[0,0,0];for(let i=0;i<n;i++){const a=(i+.5)/n,t=L*a*a,dt=L*2*a/n,q=Math.sqrt(r*r+t*t+2*r*t*mu)-RG;dens(Math.max(0,q),o);s[0]+=o[0]*dt;s[1]+=o[1]*dt;s[2]+=o[2]*dt}
  return BR.map((b,c)=>Math.exp(-(b*s[0]+4.44e-6*haze*s[1]+BO[c]*s[2])));
}
const skyOf=(s)=>({el:clamp(+s.skyEl||0,-12,90),az:+s.skyAz||0,haze:clamp(+s.skyHaze||0,0,10)});
/* the eye opens up when the sun is low, and so does the picture */
const OPEN=[[-12,9],[-6,9],[-4,8.5],[0,4.6],[1,4],[5,2.4],[20,1.4],[45,1],[90,1]],opened=(el)=>{for(let i=1;i<OPEN.length;i++)if(el<=OPEN[i][0]){const a=OPEN[i-1],b=OPEN[i];return mix(a[1],b[1],(el-a[0])/(b[0]-a[0]))}return 1};
function sunOf(s){const q=skyOf(s),e=q.el*PI/180,a=q.az*PI/180,T=through(2,Math.sin(e),.4+q.haze);const m=Math.max(T[0],T[1],T[2],1e-6);return {dir:[Math.cos(a)*Math.cos(e),Math.sin(e),Math.sin(a)*Math.cos(e)],color:T.map(v=>v/m),strength:SUNI*.8*m*sm(-1.2,1.5,q.el)*opened(q.el)}}
function sky(s){
  const q=skyOf(s),hz=.4+q.haze,se=Math.sin(q.el*PI/180),ce=Math.cos(q.el*PI/180),W=256,H=128,N=96,M=48,lut=new Float32Array(N*M*3); // light at a height, by how high the sun stands there
  for(let i=0;i<M;i++)for(let j=0;j<N;j++){const h=(i/(M-1))**2*(RT-RG),mu=j/(N-1)*1.4-.4;const t=through(h,mu,hz);lut.set(t,(i*N+j)*3)}
  const look=(h,mu,o)=>{const x=clamp((mu+.4)/1.4,0,1)*(N-1),y=Math.sqrt(clamp(h/(RT-RG),0,1))*(M-1),i=Math.min(M-2,y|0),j=Math.min(N-2,x|0),a=x-j,b=y-i;for(let c=0;c<3;c++){const p=(i*N+j)*3+c;o[c]=(lut[p]*(1-a)+lut[p+3]*a)*(1-b)+(lut[p+N*3]*(1-a)+lut[p+N*3+3]*a)*b}return o};
  const half=new Float32Array((W/2)*H*3),d=[0,0,0],t=[0,0,0],r0=RG+80,sun0=look(0,se,[0,0,0]).slice(),gE=[0,0,0];
  for(let y=0;y<H/2+1;y++)for(let x=0;x<W/2;x++){const el=(.5-(y+.5)/H)*PI,mu=Math.max(.0015,Math.sin(el)),ph=(x+.5)/(W/2)*PI,cg=clamp(Math.sin(el)*se+Math.cos(el)*ce*Math.cos(ph),-1,1),L=toEdge(r0,mu,RT),n=20,s2=[0,0,0],R=[0,0,0],Mi=[0,0,0];
    for(let i=0;i<n;i++){const a=(i+.5)/n,tt=L*a*a,dt=L*2*a/n,rr=Math.sqrt(r0*r0+tt*tt+2*r0*tt*mu),h=Math.max(0,rr-RG);dens(h,d);s2[0]+=d[0]*dt/2;s2[1]+=d[1]*dt/2;s2[2]+=d[2]*dt/2;const up=(r0*se+tt*cg)/rr;look(h,up,t);for(let c=0;c<3;c++){const v=Math.exp(-(BR[c]*s2[0]+4.44e-6*hz*s2[1]+BO[c]*s2[2]))*t[c]*dt;R[c]+=v*d[0];Mi[c]+=v*d[1]}s2[0]+=d[0]*dt/2;s2[1]+=d[1]*dt/2;s2[2]+=d[2]*dt/2}
    const g=.78,pr=3/(16*PI)*(1+cg*cg),pm=3/(8*PI)*(1-g*g)*(1+cg*cg)/((2+g*g)*Math.pow(1+g*g-2*g*cg,1.5));for(let c=0;c<3;c++){const v=SUNI*1.7*(R[c]*BR[c]*(pr+.03)+Mi[c]*3.996e-6*hz*(pm+.02));half[(y*(W/2)+x)*3+c]=v;if(y<H/2)gE[c]+=v*Math.sin(el)*Math.cos(el)*(PI/H)*(2*PI/W)*2}}
  const gr=[.23,.21,.18].map((a,c)=>a/PI*(gE[c]+SUNI*sun0[c]*Math.max(0,se)));
  for(let y=H/2;y<H;y++)for(let x=0;x<W/2;x++){const e=(y+.5-H/2)/(H/2),k=sm(0,.07,e);for(let c=0;c<3;c++){const hzv=half[((H/2-1)*(W/2)+x)*3+c];half[(y*(W/2)+x)*3+c]=mix(hzv,gr[c],k)}}
  /* night is not black */
  const nite=sm(2,-10,q.el),op=opened(q.el);const rgb=new Float32Array(W*H*3),a0=q.az/360+.5;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let f=((x+.5)/W-a0)%1;if(f<0)f+=1;let g=(f<.5?f:1-f)*W-.5;const i=clamp(Math.floor(g),0,W/2-1),j=Math.min(W/2-1,i+1),t2=clamp(g-i,0,1);for(let c=0;c<3;c++){const v=mix(half[(y*(W/2)+i)*3+c],half[(y*(W/2)+j)*3+c],t2);rgb[(y*W+x)*3+c]=(v+nite*[.003,.0045,.009][c]*(y<H/2?1:.4))*op}}
  return {w:W,h:H,rgb};
}

/* ---------------- what the studio asks for ---------------- */
const cache=new Map(),keepN=(m,n)=>{while(m.size>n)m.delete(m.keys().next().value)};
const LDR=(id)=>!ROOMS[id]&&id!=='sky'&&id!=='hdri';
const okH=(h)=>h&&typeof h==='object'&&typeof h.url==='string'&&/^data:(image\/|application\/octet)/.test(h.url)?h:null;
const idOf=(s)=>{if(s.env==='sky'){const q=skyOf(s);return 'sky|'+[q.el,q.az,q.haze].join()}if(s.env==='hdri'){const h=okH(s.hdri);return 'hdri|'+(h?h.url.length+'|'+h.url.slice(-120)+h.url.slice(3000,3060):'')}return s.env};
const key=(s)=>idOf(s)+'|'+(+s.envRot||0);
let waiting=null;
/* the panorama as light values, rows from the top; null while it is still being read */
function pixels(s){
  const id=idOf(s);let E=cache.get(id);if(E){cache.delete(id);cache.set(id,E);return E}if(s.env==='sky')E=sky(s);else if(ROOMS[s.env])E=paint(1024,512,ROOMS[s.env].fn);else if(s.env==='hdri'){const h=okH(s.hdri);if(!h)return null;if(/^data:image\/vnd\.radiance/.test(h.url)){try{E=readHDR(unb64(h.url.slice(h.url.indexOf(',')+1)).buffer)}catch(e){console.warn(e);return null}}
    else{if(waiting!==id){waiting=id;const im=new Image();im.onload=()=>{cache.set(id,fromImage(im));keepN(cache,6);waiting=null;const st=K()&&K().st;if(st)K().applySettings()};im.onerror=()=>{waiting=null};im.src=h.url}return null}}
  else return null;cache.set(id,E);keepN(cache,6);return E;
}
/* an ordinary picture knows no light brighter than white, so what is white is made to shine */
function fromImage(im){const w0=im.naturalWidth||im.width,h0=im.naturalHeight||im.height,k=Math.min(1,MAXW/w0),c=document.createElement('canvas');c.width=Math.max(1,Math.round(w0*k));c.height=Math.max(1,Math.round(h0*k));const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0,c.width,c.height);const d=g.getImageData(0,0,c.width,c.height).data,rgb=new Float32Array(c.width*c.height*3),L=new Float32Array(256);for(let i=0;i<256;i++)L[i]=lin(i/255);for(let i=0,j=0;i<d.length;i+=4,j+=3){const r=L[d[i]],q=L[d[i+1]],b=L[d[i+2]],m=Math.min(r,q,b),f=1+sm(.82,1,m*.5+Math.max(r,q,b)*.5)*5;rgb[j]=r*f;rgb[j+1]=q*f;rgb[j+2]=b*f}return {w:c.width,h:c.height,rgb}}
const halves=new WeakMap();
function half(E,W){ // half floats, rows from the bottom, ready to be turned and handed to the graphics card
  let m=halves.get(E);if(!m)halves.set(E,m={});if(m[W])return m[W];const F=shrink(E,W),T=K().T,to=T.DataUtils.toHalfFloat,{w,h,rgb}=F,a=new Uint16Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=((h-1-y)*w+x)*3,o=(y*w+x)*4;a[o]=to(Math.min(65000,rgb[i]));a[o+1]=to(Math.min(65000,rgb[i+1]));a[o+2]=to(Math.min(65000,rgb[i+2]));a[o+3]=15360}return m[W]={w,h,a}}
function turned(H,rot){const {w,h,a}=H,s=((Math.round(rot/360*w)%w)+w)%w,T=K().T;let d=a;if(s){d=new Uint16Array(a.length);for(let y=0;y<h;y++){const o=y*w*4;d.set(a.subarray(o+s*4,o+w*4),o);d.set(a.subarray(o,o+s*4),o+(w-s)*4)}}const t=new T.DataTexture(d,w,h,T.RGBAFormat,T.HalfFloatType);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.LinearSRGBColorSpace;t.magFilter=t.minFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;t.generateMipmaps=false;t.needsUpdate=true;return t}
/* The studio lamps give light but are not looked at: large white fields right behind the model blind. What is seen instead is a dark, quiet room. */
function calm(){const T=K().T,c=document.createElement('canvas');c.width=16;c.height=1024;const g=c.getContext('2d'),r=g.createLinearGradient(0,0,0,1024);for(const [a,v] of [[0,'#1a1c20'],[.3,'#23262c'],[.46,'#33373f'],[.5,'#3a3e46'],[.512,'#2b2e34'],[.56,'#1b1d21'],[1,'#121316']])r.addColorStop(a,v);g.fillStyle=r;g.fillRect(0,0,16,1024);const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;return t}
/* textures for the studio; canvas: draws the older, picture-like surroundings */
function make(s,canvas,quick){
  const T=K().T,rot=+s.envRot||0;if(LDR(s.env)){let c=canvas(s.env);if(rot){const d=document.createElement('canvas'),x=((Math.round(rot/360*c.width)%c.width)+c.width)%c.width;d.width=c.width;d.height=c.height;const g=d.getContext('2d');g.drawImage(c,-x,0);g.drawImage(c,c.width-x,0);c=d}const t=new T.CanvasTexture(c);t.mapping=T.EquirectangularReflectionMapping;t.colorSpace=T.SRGBColorSpace;return {light:t,back:s.env==='studio'?calm():t}}
  const E=pixels(s);if(!E)return null;const light=turned(half(E,quick?256:1024),rot);return {light,back:quick?light:E.w>1024?turned(half(E,MAXW),rot):light};
}
/* packed light values for the high-quality render */
function forRender(s,canvas){
  let E;if(LDR(s.env)){const c=canvas(s.env),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data,rgb=new Float32Array(c.width*c.height*3);for(let i=0,j=0;i<d.length;i+=4,j+=3)for(let k=0;k<3;k++)rgb[j+k]=lin(d[i+k]/255);E={w:c.width,h:c.height,rgb}}else E=pixels(s);if(!E)return null;
  const n=E.w*E.h,px=new Uint32Array(n);for(let i=0;i<n;i++)px[i]=rgb9e5(E.rgb[i*3],E.rgb[i*3+1],E.rgb[i*3+2]);return {w:E.w,h:E.h,px,rot:(+s.envRot||0)/360};
}
function rgb9e5(r,g,b){r=r>0?Math.min(r,65408):0;g=g>0?Math.min(g,65408):0;b=b>0?Math.min(b,65408):0;const m=Math.max(r,g,b);if(m<1e-8)return 0;let e=Math.max(-16,Math.floor(Math.log2(m)))+16,d=Math.pow(2,e-24);if(Math.floor(m/d+.5)>=512){d*=2;e++}return ((e<<27)|(Math.floor(b/d+.5)<<18)|(Math.floor(g/d+.5)<<9)|Math.floor(r/d+.5))>>>0}

/* ---------------- your own ---------------- */
async function load(file){
  const name=String(file.name||'HDRI').slice(0,80),ext=(name.split('.').pop()||'').toLowerCase();if(file.size>400e6)throw new Error('This file is too large (over 400 MB)');let E=null,url='';
  if(ext==='hdr'||ext==='pic'||ext==='rgbe'){E=readHDR(await file.arrayBuffer())}
  else if(ext==='exr'){const k=K();if(!k.L$.EXR){try{k.L$.EXR=(await import(k.CDN+'/examples/jsm/loaders/EXRLoader.js/+esm')).EXRLoader}catch(e){throw new Error('Reading .exr files needs an internet connection the first time')}}const T=k.T,r=new k.L$.EXR().setDataType(T.FloatType).parse(await file.arrayBuffer()),n=r.width*r.height,ch=Math.max(1,Math.round(r.data.length/n)),rgb=new Float32Array(n*3);for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){const i=((r.height-1-y)*r.width+x)*ch,o=(y*r.width+x)*3;for(let c=0;c<3;c++){const v=r.data[i+(ch>=3?c:0)];rgb[o+c]=v>0&&v<1e30?v:0}}E=shrink({w:r.width,h:r.height,rgb},MAXW)}
  else{const src=await new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(new Error('The file could not be read'));r.readAsDataURL(file)}),im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('This file is not a picture the browser can open. Use .hdr, .exr, .jpg or .png'));i.src=src});const w=Math.min(4096,im.naturalWidth),c=document.createElement('canvas');c.width=w;c.height=Math.max(1,Math.round(im.naturalHeight*w/im.naturalWidth));c.getContext('2d').drawImage(im,0,0,c.width,c.height);url=c.toDataURL('image/jpeg',.93);E=fromImage(im)}
  if(!E||!E.w)throw new Error('There is no picture in this file');let top=0,sum=0;for(let i=0;i<E.rgb.length;i++){const v=E.rgb[i];if(!(v>=0&&v<1e30))E.rgb[i]=0;else{sum+=v;if(v>top)top=v}}if(!(sum>0))throw new Error('This panorama is completely black');
  if(!url)url='data:image/vnd.radiance;base64,'+b64(writeHDR(E));const h={name:name.replace(/\.[^.]+$/,''),url};cache.set(idOf({env:'hdri',hdri:h}),E);keepN(cache,6);return {hdri:h,wide:Math.abs(E.w/E.h-2)<.12,avg:sum/E.rgb.length,top};
}
const NAMES=[['sky','Sky (time of day)'],...Object.entries(ROOMS).map(([k,v])=>[k,v.label])];
window.SupEnv3D={NAMES,ROOMS,readHDR,writeHDR,shrink,pixels,make,forRender,key,idOf,load,sunOf,sky,rgb9e5,okH,LDR};
})();
