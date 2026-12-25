/* Supreme adjustment layers and fill layers — changes that sit on their own layer, so nothing underneath is touched.
     L.adj      = {k:'levels', p:{…}}       colour change for everything below (or just the clipping base)
     L.fillSpec = {t:'solid'|'grad'|'pat',…} a page of colour, gradient or pattern that can be re-edited
   run(pixels, adj) does the maths; the core calls it while drawing. The same maths and the same controls are used by
   the Image › Adjustments dialogs, which change a layer's own pixels.
   Properties opens beside the picture when an adjustment is made (double-click its icon in the Layers panel later).
   Exposes window.SupAdjust. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const ico=(n,c)=>{try{return window.ico(n,c)}catch(e){return ''}};
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,num=(v,a,b,d)=>v!=null&&v!==''&&Number.isFinite(+v)?clamp(+v,a,b):d;
const hexOk=(v,d)=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v):d;
const rgb=(h)=>C().hexToRgb(h);
const L8=()=>new Uint8ClampedArray(256);

/* ================= maths ================= */
// smooth curve through points (natural cubic, never overshooting outside 0-255), flat beyond the ends
function spline(P){
  const p=P.map(q=>[clamp(+q[0]||0,0,255),clamp(+q[1]||0,0,255)]).sort((a,b)=>a[0]-b[0]).filter((q,i,a)=>!i||q[0]-a[i-1][0]>0.5),n=p.length,out=new Float32Array(256);
  if(n<2){out.fill(n?p[0][1]:0);return out}
  const y2=new Float64Array(n),u=new Float64Array(n);
  for(let i=1;i<n-1;i++){const s=(p[i][0]-p[i-1][0])/(p[i+1][0]-p[i-1][0]),q=s*y2[i-1]+2;y2[i]=(s-1)/q;const d=(p[i+1][1]-p[i][1])/(p[i+1][0]-p[i][0])-(p[i][1]-p[i-1][1])/(p[i][0]-p[i-1][0]);u[i]=(6*d/(p[i+1][0]-p[i-1][0])-s*u[i-1])/q}
  for(let i=n-2;i>=0;i--)y2[i]=y2[i]*y2[i+1]+u[i];
  let k=0;for(let x=0;x<256;x++){if(x<=p[0][0]){out[x]=p[0][1];continue}if(x>=p[n-1][0]){out[x]=p[n-1][1];continue}while(k<n-2&&x>p[k+1][0])k++;
    const h=p[k+1][0]-p[k][0],a=(p[k+1][0]-x)/h,b=(x-p[k][0])/h;out[x]=clamp(a*p[k][1]+b*p[k+1][1]+((a*a*a-a)*y2[k]+(b*b*b-b)*y2[k+1])*h*h/6,0,255)}
  return out;
}
const lutRun=(r,g,b)=>(d)=>{for(let i=0;i<d.length;i+=4){d[i]=r[d[i]];d[i+1]=g[d[i+1]];d[i+2]=b[d[i+2]]}};
const one=(f)=>{const t=L8();for(let i=0;i<256;i++)t[i]=f(i);return lutRun(t,t,t)};
function rgb2hsl(r,g,b,o){r/=255;g/=255;b/=255;const M=Math.max(r,g,b),m=Math.min(r,g,b),l=(M+m)/2,c=M-m;let h=0,s=0;if(c>1e-6){s=c/(1-Math.abs(2*l-1)||1e-6);h=M===r?((g-b)/c+6)%6:M===g?(b-r)/c+2:(r-g)/c+4}o[0]=h*60;o[1]=s>1?1:s;o[2]=l}
function hsl2rgb(h,s,l,o){const c=(1-Math.abs(2*l-1))*s,x=(((h/60)%6)+6)%6,z=c*(1-Math.abs(x%2-1)),m=l-c/2,k=x|0;let r=0,g=0,b=0;if(k===0){r=c;g=z}else if(k===1){r=z;g=c}else if(k===2){g=c;b=z}else if(k===3){g=z;b=c}else if(k===4){r=z;b=c}else{r=c;b=z}o[0]=(r+m)*255;o[1]=(g+m)*255;o[2]=(b+m)*255}
const lumOf=(r,g,b)=>0.299*r+0.587*g+0.114*b;
// same brightness as before, new colour
function keepLum(d,i,l0){const l=lumOf(d[i],d[i+1],d[i+2]);if(l<0.5)return;let k=l0/l;const M=Math.max(d[i],d[i+1],d[i+2]);if(M*k>255){const q=(255-l0)/((M-l)||1);d[i]=l0+(d[i]-l)*q;d[i+1]=l0+(d[i+1]-l)*q;d[i+2]=l0+(d[i+2]-l)*q}else{d[i]*=k;d[i+1]*=k;d[i+2]*=k}}
function lookRun(tab,n){const N=n*n;return (d)=>{for(let i=0;i<d.length;i+=4){ // 3D table, blended between its eight nearest entries
  if(!d[i+3])continue;const r=d[i]/255*(n-1),g=d[i+1]/255*(n-1),b=d[i+2]/255*(n-1),r0=r|0,g0=g|0,b0=b|0,fr=r-r0,fg=g-g0,fb=b-b0,r1=r0<n-1?1:0,g1=g0<n-1?n:0,b1=b0<n-1?N:0,o=r0+g0*n+b0*N;
  for(let c=0;c<3;c++){const at=(k)=>tab[k*3+c];const a=at(o)*(1-fr)+at(o+r1)*fr,e=at(o+g1)*(1-fr)+at(o+g1+r1)*fr,f=at(o+b1)*(1-fr)+at(o+b1+r1)*fr,h=at(o+b1+g1)*(1-fr)+at(o+b1+g1+r1)*fr;d[i+c]=(a*(1-fg)+e*fg)*(1-fb)+(f*(1-fg)+h*fg)*fb}}}}
const LOOKS={
  'Teal & orange':(r,g,b)=>{const l=lumOf(r,g,b)/255,t=1-l;return [r*(0.9+0.22*l)+8*l,g*0.98+4*t,b*(0.82+0.1*l)+34*t]},
  'Faded film':(r,g,b)=>[22+r*0.86,24+g*0.85,34+b*0.8],
  'Bleach bypass':(r,g,b)=>{const l=lumOf(r,g,b),k=(v)=>{const m=v*0.45+l*0.55,t=m/255;return 255*(t<0.5?2*t*t:1-2*(1-t)*(1-t))*0.65+m*0.35};return [k(r),k(g),k(b)]},
  'Moonlight':(r,g,b)=>{const l=lumOf(r,g,b);return [(r*0.35+l*0.35)*0.75,(g*0.45+l*0.4)*0.86,(b*0.6+l*0.5)*1.05+10]},
  'Golden hour':(r,g,b)=>[r*1.08+14,g*1.0+4,b*0.78],
  'Kodachrome':(r,g,b)=>{const k=(v)=>{const t=v/255;return 255*(t*t*(3-2*t)*0.6+t*0.4)};const l=lumOf(r,g,b),s=(v)=>l+(v-l)*1.25;return [k(s(r))*1.03,k(s(g)),k(s(b))*0.94]},
  'Cross process':(r,g,b)=>{const c=(v)=>{const t=v/255;return 255*(t*t*(3-2*t))};return [c(r),g*0.94+10+c(g)*0.04,40+b*0.68]},
  'Night vision':(r,g,b)=>{const l=lumOf(r,g,b);return [l*0.2,l*1.05+10,l*0.28]},
};
function lookTable(name){const f=LOOKS[name]||LOOKS['Teal & orange'],n=17,t=new Float32Array(n*n*n*3);let k=0;for(let b=0;b<n;b++)for(let g=0;g<n;g++)for(let r=0;r<n;r++){const o=f(r*255/(n-1),g*255/(n-1),b*255/(n-1));t[k++]=clamp(o[0],0,255);t[k++]=clamp(o[1],0,255);t[k++]=clamp(o[2],0,255)}return [t,n]}
const RNG=['reds','yellows','greens','cyans','blues','magentas'];
const lvDef=()=>[0,1,255,0,255];
const lvFn=(a)=>(v)=>{const t=clamp((v-a[0])/Math.max(1,a[2]-a[0]),0,1);return a[3]+Math.pow(t,1/a[1])*(a[4]-a[3])};
const KINDS={
  brightness:{name:'Brightness/Contrast',icon:'sun',def:()=>({b:0,c:0,legacy:false}),make(p){const b=p.b/100,c=p.c/100;if(p.legacy)return one(v=>(v+b*127-127.5)*(c>=0?1+c*2:1+c)+127.5);
    return one(v=>{let t=v/255;t=b>=0?1-Math.pow(1-t,1+b*1.15):Math.pow(t,1-b*1.15);const u=2*t-1;t=c>=0?0.5+0.5*Math.sign(u)*(1-Math.pow(1-Math.abs(u),1+c*1.4)):0.5+(t-0.5)*(1+c*0.85);return t*255})}},
  levels:{name:'Levels',icon:'chart-column',def:()=>({rgb:lvDef(),r:lvDef(),g:lvDef(),b:lvDef()}),make(p){const m=lvFn(p.rgb),t=['r','g','b'].map(c=>{const f=lvFn(p[c]),o=L8();for(let i=0;i<256;i++)o[i]=m(f(i));return o});return lutRun(...t)}},
  curves:{name:'Curves',icon:'spline',def:()=>({rgb:[[0,0],[255,255]],r:[[0,0],[255,255]],g:[[0,0],[255,255]],b:[[0,0],[255,255]]}),make(p){const m=spline(p.rgb),t=['r','g','b'].map(c=>{const f=spline(p[c]),o=L8();for(let i=0;i<256;i++){const v=f[i],a=Math.floor(v),e=Math.min(255,a+1);o[i]=m[a]+(m[e]-m[a])*(v-a)}return o});return lutRun(...t)}},
  exposure:{name:'Exposure',icon:'aperture',def:()=>({e:0,o:0,g:1}),make(p){const k=Math.pow(2,p.e);return one(v=>255*Math.pow(Math.pow(Math.max(0,Math.pow(v/255,2.2)*k+p.o),1/p.g),1/2.2))}},
  vibrance:{name:'Vibrance',icon:'sparkles',def:()=>({v:0,s:0}),make(p){const v=p.v/100,s=1+p.s/100;return (d)=>{for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],M=Math.max(r,g,b),m=Math.min(r,g,b),sat=(M-m)/255,l=lumOf(r,g,b),skin=r>g&&g>b?0.55:1,k=(v>=0?1+v*(1-sat)*(1-sat*0.4)*1.4*skin:1+v*(0.35+0.65*(1-sat)))*s;d[i]=l+(r-l)*k;d[i+1]=l+(g-l)*k;d[i+2]=l+(b-l)*k}}}},
  huesat:{name:'Hue/Saturation',icon:'palette',def:()=>({m:[0,0,0],reds:[0,0,0],yellows:[0,0,0],greens:[0,0,0],cyans:[0,0,0],blues:[0,0,0],magentas:[0,0,0],col:false,c:[210,40,0]}),make(p){
    const o=[0,0,0],lt=(l,v)=>v>=0?l+(1-l)*v:l*(1+v),st=(s,v)=>v>=0?Math.min(1,s*(1+v*(v>0.8?3:1.6))):s*(1+v);
    if(p.col){const h=p.c[0],s=p.c[1]/100,v=p.c[2]/100;return (d)=>{for(let i=0;i<d.length;i+=4){hsl2rgb(h,s,lt(lumOf(d[i],d[i+1],d[i+2])/255,v),o);d[i]=o[0];d[i+1]=o[1];d[i+2]=o[2]}}}
    const any=RNG.some(k=>p[k].some(v=>v)),H=new Float32Array(361),Sa=new Float32Array(361),Li=new Float32Array(361);
    for(let a=0;a<=360;a++){let h=p.m[0],s=p.m[1],l=p.m[2];if(any)RNG.forEach((k,i)=>{let q=Math.abs(a-i*60);if(q>180)q=360-q;const w=q<=15?1:q>=45?0:(45-q)/30;if(w){h+=p[k][0]*w;s+=p[k][1]*w;l+=p[k][2]*w}});H[a]=h;Sa[a]=clamp(s,-100,100)/100;Li[a]=clamp(l,-100,100)/100}
    return (d)=>{let lr=-1,lg=-1,lb=-1;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];if(r!==lr||g!==lg||b!==lb){lr=r;lg=g;lb=b;rgb2hsl(r,g,b,o);const a=o[0]+0.5|0,gray=o[1]<0.004;hsl2rgb(o[0]+H[a],gray?0:st(o[1],Sa[a]),lt(o[2],gray?p.m[2]/100:Li[a]),o)}d[i]=o[0];d[i+1]=o[1];d[i+2]=o[2]}}}},
  balance:{name:'Color Balance',icon:'scale',def:()=>({sh:[0,0,0],mid:[0,0,0],hi:[0,0,0],lum:true}),make(p){
    const w=(i)=>{const c=(v)=>clamp(v,0,1)*1.1;return [c((85-i)/64+0.5),c((i-85)/64+0.5)*c((170-i)/64+0.5)/1.1,c((i-170)/64+0.5)]},t=[0,1,2].map(ch=>{const o=L8();for(let i=0;i<256;i++){const q=w(i);o[i]=i+(p.sh[ch]*q[0]+p.mid[ch]*q[1]+p.hi[ch]*q[2])*0.75}return o});
    if(!p.lum)return lutRun(...t);return (d)=>{for(let i=0;i<d.length;i+=4){const l=lumOf(d[i],d[i+1],d[i+2]);d[i]=t[0][d[i]];d[i+1]=t[1][d[i+1]];d[i+2]=t[2][d[i+2]];keepLum(d,i,l)}}}},
  bw:{name:'Black & White',icon:'contrast',def:()=>({reds:40,yellows:60,greens:40,cyans:60,blues:20,magentas:80,tint:false,color:'#e1d3b3'}),make(p){
    const q=RNG.map(k=>p[k]/100),t=rgb(p.color),o=[0,0,0];rgb2hsl(t.r,t.g,t.b,o);const th=o[0],ts=o[1];
    return (d)=>{for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],M=Math.max(r,g,b),m=Math.min(r,g,b),mid=r+g+b-M-m;const pr=M===r?0:M===g?2:4,se=m===b?1:m===r?3:5;const v=clamp(m+(mid-m)*q[se]+(M-mid)*q[pr],0,255);
      if(p.tint){hsl2rgb(th,ts,v/255,o);d[i]=o[0];d[i+1]=o[1];d[i+2]=o[2]}else d[i]=d[i+1]=d[i+2]=v}}}},
  photo:{name:'Photo Filter',icon:'camera',def:()=>({color:'#ec8a00',den:25,lum:true}),make(p){const c=rgb(p.color),k=p.den/100,f=[c.r,c.g,c.b].map(v=>1-k+k*v/255);return (d)=>{for(let i=0;i<d.length;i+=4){const l=lumOf(d[i],d[i+1],d[i+2]);d[i]*=f[0];d[i+1]*=f[1];d[i+2]*=f[2];if(p.lum)keepLum(d,i,l)}}}},
  mixer:{name:'Channel Mixer',icon:'sliders-vertical',def:()=>({r:[100,0,0,0],g:[0,100,0,0],b:[0,0,100,0],gray:[40,40,20,0],mono:false}),make(p){const R=(p.mono?[p.gray,p.gray,p.gray]:[p.r,p.g,p.b]).map(a=>[a[0]/100,a[1]/100,a[2]/100,a[3]*2.55]);return (d)=>{for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];for(let c=0;c<3;c++)d[i+c]=r*R[c][0]+g*R[c][1]+b*R[c][2]+R[c][3]}}}},
  lookup:{name:'Color Lookup',icon:'grid-3x3',def:()=>({look:'Teal & orange',amt:100,n:0,tab:'',file:''}),make(p){let t,n;if(p.tab&&p.n){n=p.n;const s=atob(p.tab);t=new Uint8Array(s.length);for(let i=0;i<s.length;i++)t[i]=s.charCodeAt(i)}else [t,n]=lookTable(p.look);const f=lookRun(t,n),a=p.amt/100;if(a>=1)return f;return (d)=>{const o=d.slice();f(d);for(let i=0;i<d.length;i+=4){d[i]=o[i]+(d[i]-o[i])*a;d[i+1]=o[i+1]+(d[i+1]-o[i+1])*a;d[i+2]=o[i+2]+(d[i+2]-o[i+2])*a}}}},
  temp:{name:'Temperature/Tint',icon:'thermometer',def:()=>({t:0,ti:0}),make(p){const t=p.t/100,k=p.ti/100,f=[1+t*0.28+k*0.1,1-k*0.2+Math.abs(t)*0.01,1-t*0.32+k*0.1];return (d)=>{for(let i=0;i<d.length;i+=4){const l=lumOf(d[i],d[i+1],d[i+2]);d[i]*=f[0];d[i+1]*=f[1];d[i+2]*=f[2];keepLum(d,i,l)}}}},
  invert:{name:'Invert',icon:'circle-half',def:()=>({}),make(){return (d)=>{for(let i=0;i<d.length;i+=4){d[i]=255-d[i];d[i+1]=255-d[i+1];d[i+2]=255-d[i+2]}}}},
  posterize:{name:'Posterize',icon:'layers-3',def:()=>({n:4}),make(p){const n=p.n-1;return one(v=>Math.round(Math.min(n,Math.floor(v/256*p.n))/n*255))}},
  threshold:{name:'Threshold',icon:'square-split-vertical',def:()=>({t:128}),make(p){return (d)=>{for(let i=0;i<d.length;i+=4){d[i]=d[i+1]=d[i+2]=lumOf(d[i],d[i+1],d[i+2])>=p.t?255:0}}}},
  gradmap:{name:'Gradient Map',icon:'blend',def:()=>({stops:[{p:0,c:'#1a1a40'},{p:1,c:'#ffd166'}],rev:false}),make(p){const t=gradTable(p.stops,p.rev);return (d)=>{for(let i=0;i<d.length;i+=4){const k=(lumOf(d[i],d[i+1],d[i+2])+0.5|0)*3;d[i]=t[k];d[i+1]=t[k+1];d[i+2]=t[k+2]}}}},
  selcolor:{name:'Selective Color',icon:'pipette',def:()=>{const o={abs:false};for(const k of SEL)o[k]=[0,0,0,0];return o},make(p){
    const use=SEL.map((k,i)=>[i,p[k].map(v=>v/100)]).filter(q=>q[1].some(v=>v)),res=(v,a,k)=>{let r=(-1-a)*k-a;if(!p.abs)r*=1-v;return clamp(r,-v,1-v)};
    return (d)=>{if(!use.length)return;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2],M=Math.max(r,g,b),m=Math.min(r,g,b),mid=r+g+b-M-m;let ar=0,ag=0,ab=0;
      for(const [k,c] of use){let s=0;if(k<6)s=k===0?(r===M?M-mid:0):k===2?(g===M?M-mid:0):k===4?(b===M?M-mid:0):k===1?(b===m?mid-m:0):k===3?(r===m?mid-m:0):(g===m?mid-m:0);else if(k===6)s=m>128?(m-128)*2:0;else if(k===8)s=M<128?(128-M)*2:0;else s=255-(Math.abs(M-127.5)+Math.abs(m-127.5));
        if(s<=0)continue;ar+=res(r/255,c[0],c[3])*s;ag+=res(g/255,c[1],c[3])*s;ab+=res(b/255,c[2],c[3])*s}
      d[i]=r+ar;d[i+1]=g+ag;d[i+2]=b+ab}}}},
};
const SEL=[...RNG,'whites','neutrals','blacks'];
const ORDER=['brightness','levels','curves','exposure','-','vibrance','huesat','balance','temp','bw','photo','mixer','lookup','-','invert','posterize','threshold','gradmap','selcolor'];
function gradTable(stops,rev){const s=stops.slice().sort((a,b)=>a.p-b.p).map(q=>[q.p,rgb(q.c)]),t=new Uint8ClampedArray(768);for(let i=0;i<256;i++){const x=rev?1-i/255:i/255;let k=0;while(k<s.length-2&&x>s[k+1][0])k++;const a=s[k],b=s[Math.min(k+1,s.length-1)],f=b[0]>a[0]?clamp((x-a[0])/(b[0]-a[0]),0,1):0;t[i*3]=a[1].r+(b[1].r-a[1].r)*f;t[i*3+1]=a[1].g+(b[1].g-a[1].g)*f;t[i*3+2]=a[1].b+(b[1].b-a[1].b)*f}return t}
const made=new Map(); // prepared tables, one per kind and setting
function run(d,adj){
  const K=adj&&Object.prototype.hasOwnProperty.call(KINDS,adj.k)?KINDS[adj.k]:null;if(!K)return;
  const key=adj.k+JSON.stringify(adj.p);let f=made.get(key);if(!f){f=K.make(clean(adj).p);made.set(key,f);if(made.size>40)made.delete(made.keys().next().value)}f(d);
}
/* settings from a file or script: everything is checked and limited */
function clean(a){
  if(!a||typeof a!=='object'||!Object.prototype.hasOwnProperty.call(KINDS,a.k))return null;const k=a.k,q=a.p&&typeof a.p==='object'?a.p:{},p=KINDS[k].def(),arr=(v,d,lo,hi)=>Array.isArray(v)?d.map((x,i)=>num(v[i],lo,hi,x)):d;
  if(k==='brightness'){p.b=num(q.b,-150,150,0);p.c=num(q.c,-100,100,0);p.legacy=!!q.legacy}
  else if(k==='levels')for(const c of ['rgb','r','g','b']){const v=arr(q[c],lvDef(),0,255);v[1]=num(Array.isArray(q[c])?q[c][1]:1,0.01,9.99,1);if(v[2]<=v[0])v[2]=Math.min(255,v[0]+1);p[c]=v}
  else if(k==='curves')for(const c of ['rgb','r','g','b']){if(Array.isArray(q[c])){const P=q[c].slice(0,32).filter(z=>Array.isArray(z)).map(z=>[num(z[0],0,255,0),num(z[1],0,255,0)]);if(P.length>=2)p[c]=P}}
  else if(k==='exposure'){p.e=num(q.e,-20,20,0);p.o=num(q.o,-0.5,0.5,0);p.g=num(q.g,0.01,9.99,1)}
  else if(k==='vibrance'){p.v=num(q.v,-100,100,0);p.s=num(q.s,-100,100,0)}
  else if(k==='huesat'){for(const c of ['m',...RNG]){p[c]=[num((q[c]||[])[0],-180,180,0),num((q[c]||[])[1],-100,100,0),num((q[c]||[])[2],-100,100,0)]}p.col=!!q.col;p.c=[num((q.c||[])[0],0,360,210),num((q.c||[])[1],0,100,40),num((q.c||[])[2],-100,100,0)]}
  else if(k==='balance'){for(const c of ['sh','mid','hi'])p[c]=arr(q[c],[0,0,0],-100,100);p.lum=q.lum!==false}
  else if(k==='bw'){for(const c of RNG)p[c]=num(q[c],-200,300,p[c]);p.tint=!!q.tint;p.color=hexOk(q.color,p.color)}
  else if(k==='photo'){p.color=hexOk(q.color,p.color);p.den=num(q.den,1,100,25);p.lum=q.lum!==false}
  else if(k==='mixer'){for(const c of ['r','g','b','gray'])p[c]=arr(q[c],p[c],-200,200);p.mono=!!q.mono}
  else if(k==='lookup'){p.look=Object.prototype.hasOwnProperty.call(LOOKS,q.look)?q.look:'Teal & orange';p.amt=num(q.amt,0,100,100);const n=num(q.n,0,65,0)|0;if(n>1&&typeof q.tab==='string'&&/^[A-Za-z0-9+/=]+$/.test(q.tab)&&Math.abs(q.tab.length-Math.ceil(n*n*n*3/3)*4)<=4){p.n=n;p.tab=q.tab;p.file=String(q.file||'LUT').slice(0,80)}}
  else if(k==='temp'){p.t=num(q.t,-100,100,0);p.ti=num(q.ti,-100,100,0)}
  else if(k==='posterize')p.n=Math.round(num(q.n,2,255,4));else if(k==='threshold')p.t=num(q.t,1,255,128);
  else if(k==='gradmap'){p.stops=cleanStops(q.stops)||p.stops;p.rev=!!q.rev}
  else if(k==='selcolor'){for(const c of SEL)p[c]=arr(q[c],[0,0,0,0],-100,100);p.abs=!!q.abs}
  return {k,p};
}
function cleanStops(s){if(!Array.isArray(s))return null;const o=s.slice(0,32).filter(z=>z&&typeof z==='object').map(z=>({p:num(z.p,0,1,0),c:hexOk(z.c,'#000000'),a:num(z.a,0,1,1)}));return o.length>=2?o:null}

/* ================= fill layers ================= */
const PATS={ // tile drawers: (g, size, fg, bg)
  dots:['Dots',(g,s)=>{g.beginPath();g.arc(s/2,s/2,s*0.27,0,7);g.fill()}],
  halftone:['Halftone',(g,s)=>{for(const [x,y] of [[0,0],[s,0],[0,s],[s,s],[s/2,s/2]]){g.beginPath();g.arc(x,y,s*0.24,0,7);g.fill()}}],
  stripes:['Stripes',(g,s)=>g.fillRect(0,0,s,s/2)],
  diagonal:['Diagonal stripes',(g,s)=>{for(let i=-1;i<2;i++){g.beginPath();g.moveTo(i*s,s);g.lineTo(i*s+s,0);g.lineTo(i*s+s*1.5,0);g.lineTo(i*s+s*0.5,s);g.closePath();g.fill()}}],
  checks:['Checks',(g,s)=>{g.fillRect(0,0,s/2,s/2);g.fillRect(s/2,s/2,s/2,s/2)}],
  grid:['Grid',(g,s)=>{const w=Math.max(1,s*0.08);g.fillRect(0,0,s,w);g.fillRect(0,0,w,s)}],
  hatch:['Cross-hatch',(g,s)=>{g.lineWidth=Math.max(1,s*0.07);g.beginPath();for(const k of [-1,0,1]){g.moveTo(k*s-s*0.1,-s*0.1);g.lineTo(k*s+s*1.1,s*1.1);g.moveTo(k*s+s*1.1,-s*0.1);g.lineTo(k*s-s*0.1,s*1.1)}g.stroke()}],
  bricks:['Bricks',(g,s)=>{const w=Math.max(1,s*0.06);g.fillRect(0,0,s,w);g.fillRect(0,s/2,s,w);g.fillRect(0,0,w,s/2);g.fillRect(s/2,s/2,w,s/2)}],
  waves:['Waves',(g,s)=>{g.lineWidth=Math.max(1,s*0.1);g.beginPath();g.moveTo(-s*0.1,s/2);for(let i=-0.1;i<=1.1;i+=0.05)g.lineTo(i*s,s/2+Math.sin(i*Math.PI*2)*s*0.2);g.stroke()}],
  zigzag:['Zigzag',(g,s)=>{g.lineWidth=Math.max(1,s*0.14);g.lineJoin='miter';g.beginPath();g.moveTo(-s*0.5,s*0.25);g.lineTo(0,s*0.7);g.lineTo(s*0.5,s*0.25);g.lineTo(s,s*0.7);g.lineTo(s*1.5,s*0.25);g.stroke()}],
  stars:['Stars',(g,s)=>{g.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=(i%2?0.16:0.36)*s;g.lineTo(s/2+Math.cos(a)*r,s/2+Math.sin(a)*r)}g.fill()}],
  hearts:['Hearts',(g,s)=>{const k=s/24;g.save();g.translate(s*0.18,s*0.2);g.scale(k*0.64,k*0.64);g.fill(new Path2D('M12 21S3 14.5 3 8.5A5 5 0 0 1 12 5.6 5 5 0 0 1 21 8.5C21 14.5 12 21 12 21Z'));g.restore()}],
};
function cleanFill(f){
  if(!f||typeof f!=='object')return null;
  if(f.t==='grad')return {t:'grad',stops:cleanStops(f.stops)||[{p:0,c:'#7c5cff',a:1},{p:1,c:'#00d4ff',a:1}],type:['linear','radial','angle','reflected'].includes(f.type)?f.type:'linear',angle:num(f.angle,-360,360,90),scale:num(f.scale,10,400,100),rev:!!f.rev};
  if(f.t==='pat')return {t:'pat',pat:Object.prototype.hasOwnProperty.call(PATS,f.pat)?f.pat:'dots',size:num(f.size,4,1000,40),fg:hexOk(f.fg,'#111111'),bg:hexOk(f.bg,null),angle:num(f.angle,-180,180,0)};
  return {t:'solid',color:hexOk(f.color,'#000000')};
}
const rgba=(h,a)=>{const c=rgb(h);return `rgba(${c.r},${c.g},${c.b},${a==null?1:a})`};
function paintFill(g,F0,W,H){
  const F=cleanFill(F0);if(F.t==='solid'){g.fillStyle=F.color;g.fillRect(0,0,W,H);return}
  if(F.t==='pat'){const s=Math.max(4,Math.round(F.size)),t=C().mkCanvas(s,s),q=t.getContext('2d');if(F.bg){q.fillStyle=F.bg;q.fillRect(0,0,s,s)}q.fillStyle=q.strokeStyle=F.fg;PATS[F.pat][1](q,s);const p=g.createPattern(t,'repeat');if(F.angle)p.setTransform(new DOMMatrix().rotate(F.angle));g.fillStyle=p;g.fillRect(0,0,W,H);return}
  const a=F.angle*Math.PI/180,c=Math.cos(a),s=-Math.sin(a),k=F.scale/100,R=(Math.abs(c)*W+Math.abs(s)*H)/2*k,x=W/2,y=H/2;let st=F.stops.slice().sort((p,q)=>p.p-q.p);if(F.rev)st=st.map(q=>Object.assign({},q,{p:1-q.p})).reverse();let gr;
  if(F.type==='radial')gr=g.createRadialGradient(x,y,0,x,y,Math.max(1,Math.hypot(W,H)/2*k));else if(F.type==='angle'&&g.createConicGradient)gr=g.createConicGradient(-a,x,y);else gr=g.createLinearGradient(x-c*R,y-s*R,x+c*R,y+s*R);
  if(F.type==='reflected'){for(const q of st)gr.addColorStop(0.5-q.p/2,rgba(q.c,q.a));for(const q of st)gr.addColorStop(0.5+q.p/2,rgba(q.c,q.a))}else for(const q of st)gr.addColorStop(q.p,rgba(q.c,q.a));
  g.fillStyle=gr;g.fillRect(0,0,W,H);
}

/* ================= making layers ================= */
function place(L,label){ // the new layer goes above the active one; a selection becomes its mask
  const c=C(),A=c.getActive();if(c.hasSel()){L.mask=c.mkCanvas(S().docW,S().docH);const g=L.mask.getContext('2d');g.drawImage(c.selCanvas,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,L.mask.width,L.mask.height);g.globalCompositeOperation='destination-over';g.fillStyle='#000';g.fillRect(0,0,L.mask.width,L.mask.height);c.selClear(true)}
  if(A&&c.isGroup(A)&&!A.collapsed)A.children.push(L);else{const p=A&&c.parentOf(A.id);if(p){let i=p.idx+1;if(!L.clip)while(i<p.arr.length&&p.arr[i].clip&&!p.arr[p.idx].clip)i++;p.arr.splice(i,0,L);if(p.arr[i+1]&&p.arr[i+1].clip)L.clip=true}else S().layers.push(L)}
  S().activeId=L.id;S().paintingTarget='mask';if(!L.mask&&!L.adj)S().paintingTarget='layer';c.pushHistory(label);try{window.refreshLayersUI()}catch(e){}c.render();
}
function count(name){let n=0;C().eachLeaf(null,q=>{if(q.name&&q.name.startsWith(name))n++});return n}
function add(kind,p,clip){
  const K=KINDS[kind];if(!K)return null;const L=C().freshLeaf(K.name+' '+(count(K.name)+1),C().mkCanvas(1,1));L.adj=clean({k:kind,p:p||K.def()});if(kind==='gradmap'&&!p)L.adj.p.stops=[{p:0,c:hexOk(S().fore,'#000000'),a:1},{p:1,c:hexOk(S().back,'#ffffff'),a:1}];
  if(clip)L.clip=true;place(L,'New '+K.name+' layer');open(L);return L;
}
const FNAME={solid:'Color Fill',grad:'Gradient Fill',pat:'Pattern Fill'};
function addFill(t,spec){
  const d={solid:{t:'solid',color:S().fore},grad:{t:'grad',stops:[{p:0,c:hexOk(S().fore,'#000000'),a:1},{p:1,c:hexOk(S().back,'#ffffff'),a:1}],type:'linear',angle:90},pat:{t:'pat',pat:'dots',size:40,fg:hexOk(S().fore,'#111111'),bg:hexOk(S().back,'#ffffff')}}[t];
  const L=C().freshLeaf(FNAME[t]+' '+(count(FNAME[t])+1),C().mkCanvas(S().docW,S().docH));L.fillSpec=cleanFill(spec||d);C().renderFill(L);place(L,'New '+FNAME[t].toLowerCase()+' layer');open(L);return L;
}
function whiteMask(L){if(L.mask)return L.mask;L.mask=C().mkCanvas(S().docW,S().docH);const g=L.mask.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,L.mask.width,L.mask.height);return L.mask}

/* ================= controls ================= */
const RN={rgb:'RGB',r:'Red',g:'Green',b:'Blue',m:'Master',reds:'Reds',yellows:'Yellows',greens:'Greens',cyans:'Cyans',blues:'Blues',magentas:'Magentas',whites:'Whites',neutrals:'Neutrals',blacks:'Blacks',sh:'Shadows',mid:'Midtones',hi:'Highlights',gray:'Gray'};
const view={}; // which channel / range each kind is showing
/* Builds the controls for one adjustment or fill inside `host`. onInput: while dragging; onDone: one finished change. */
function controls(host,obj,onInput,onDone,hist){
  const isFill=!obj.k,p=isFill?obj:obj.p,k=isFill?obj.t:obj.k;host.innerHTML='';host.classList.add('adj');
  const el=(h)=>{const t=document.createElement('template');t.innerHTML=h.trim();const e=t.content.firstChild;host.appendChild(e);return e};
  const rebuild=()=>controls(host,obj,onInput,onDone,hist);
  const slider=(label,get,set,a,b,st,grad,def)=>{const e=el(`<div class="adjR"><label>${label}</label><input type="number" min="${a}" max="${b}" step="${st||1}" aria-label="${label}"><input type="range" min="${a}" max="${b}" step="${st||1}" aria-label="${label}"${grad?` style="--g:${grad}" class="g"`:''}></div>`),n=e.children[1],r=e.children[2];
    n.value=r.value=get();r.oninput=()=>{set(+r.value);n.value=r.value;onInput()};r.onchange=()=>onDone(label);n.onchange=()=>{const v=num(n.value,a,b,get());set(v);n.value=r.value=v;onInput();onDone(label)};
    const back=()=>{const v=def==null?0:def;set(v);n.value=r.value=v;onInput();onDone(label)};e.children[0].ondblclick=back;r.ondblclick=back;e.children[0].title='Double-click to reset';return e};
  const sel=(label,opts,get,set)=>{const e=el(`<div class="adjS"><label>${label}</label><select aria-label="${label}">${opts.map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select></div>`),s=e.children[1];s.value=get();s.onchange=()=>set(s.value);return s};
  const chk=(label,get,set)=>{const e=el(`<label class="adjC"><input type="checkbox"> ${label}</label>`),c=e.querySelector('input');c.checked=!!get();c.onchange=()=>{set(c.checked);onInput();onDone(label)};return c};
  const col=(label,get,set)=>{const e=el(`<div class="adjS"><label>${label}</label><input type="color" aria-label="${label}"></div>`),c=e.children[1];c.value=get()||'#ffffff';c.oninput=()=>{set(c.value);onInput()};c.onchange=()=>onDone(label);return c};
  const V=(d)=>view[k]||(view[k]=d);
  if(k==='brightness'){slider('Brightness',()=>p.b,v=>p.b=v,-150,150);slider('Contrast',()=>p.c,v=>p.c=v,-100,100);chk('Use Legacy (straight lines)',()=>p.legacy,v=>p.legacy=v)}
  else if(k==='levels'){const c=V('rgb');sel('Channel',['rgb','r','g','b'].map(x=>[x,RN[x]]),()=>c,v=>{view[k]=v;rebuild()});levelsUI(el('<div class="adjL"></div>'),p,c,hist,onInput,onDone);
    const b=el('<div class="adjB"><button class="btn">Auto</button></div>').firstChild;b.title='Stretch each colour to its full range';b.onclick=()=>{const h=hist&&hist();if(!h)return;for(const [q,i] of [['r',0],['g',1],['b',2]]){const H=h[i],t=H.reduce((a,z)=>a+z,0)*0.001;let lo=0,hi=255,a=0;while(lo<254&&(a+=H[lo])<t)lo++;a=0;while(hi>lo+1&&(a+=H[hi])<t)hi--;p[q]=[lo,1,hi,0,255]}onInput();onDone('Auto levels');rebuild()}}
  else if(k==='curves'){const c=V('rgb');sel('Channel',['rgb','r','g','b'].map(x=>[x,RN[x]]),()=>c,v=>{view[k]=v;rebuild()});curvesUI(el('<div class="adjL"></div>'),p,c,hist,onInput,onDone);
    const PS={'':'Preset…','Linear':[[0,0],[255,255]],'Medium contrast':[[0,0],[63,51],[191,204],[255,255]],'Strong contrast':[[0,0],[63,38],[128,128],[191,218],[255,255]],'Lighter':[[0,0],[128,160],[255,255]],'Darker':[[0,0],[128,96],[255,255]],'Faded':[[0,38],[70,84],[190,196],[255,234]],'Negative':[[0,255],[255,0]]};
    const s=sel('Preset',Object.keys(PS).map(q=>[q,q||'Choose…']),()=>'',v=>{if(!v)return;p.rgb=PS[v].map(z=>z.slice());view[k]='rgb';onInput();onDone(v);rebuild()})}
  else if(k==='exposure'){slider('Exposure',()=>p.e,v=>p.e=v,-5,5,0.05);slider('Offset',()=>p.o,v=>p.o=v,-0.5,0.5,0.005);slider('Gamma',()=>p.g,v=>p.g=v,0.1,5,0.01,null,1)}
  else if(k==='vibrance'){slider('Vibrance',()=>p.v,v=>p.v=v,-100,100);slider('Saturation',()=>p.s,v=>p.s=v,-100,100)}
  else if(k==='huesat'){const hue='linear-gradient(90deg,#0ff,#00f,#f0f,#f00,#ff0,#0f0,#0ff)';
    if(p.col){slider('Hue',()=>p.c[0],v=>p.c[0]=v,0,360,1,'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)',210);slider('Saturation',()=>p.c[1],v=>p.c[1]=v,0,100,1,null,40);slider('Lightness',()=>p.c[2],v=>p.c[2]=v,-100,100,1,'linear-gradient(90deg,#000,#888,#fff)')}
    else{const c=V('m');sel('Colors',['m',...RNG].map(x=>[x,RN[x]]),()=>c,v=>{view[k]=v;rebuild()});slider('Hue',()=>p[c][0],v=>p[c][0]=v,-180,180,1,hue);slider('Saturation',()=>p[c][1],v=>p[c][1]=v,-100,100,1,'linear-gradient(90deg,#888,#e33)');slider('Lightness',()=>p[c][2],v=>p[c][2]=v,-100,100,1,'linear-gradient(90deg,#000,#888,#fff)')}
    chk('Colorize',()=>p.col,v=>{p.col=v;setTimeout(rebuild,0)})}
  else if(k==='balance'){const c=V('mid');sel('Tone',['sh','mid','hi'].map(x=>[x,RN[x]]),()=>c,v=>{view[k]=v;rebuild()});slider('Cyan — Red',()=>p[c][0],v=>p[c][0]=v,-100,100,1,'linear-gradient(90deg,#0cc,#888,#e22)');slider('Magenta — Green',()=>p[c][1],v=>p[c][1]=v,-100,100,1,'linear-gradient(90deg,#d2d,#888,#2b2)');slider('Yellow — Blue',()=>p[c][2],v=>p[c][2]=v,-100,100,1,'linear-gradient(90deg,#dd0,#888,#33e)');chk('Preserve luminosity',()=>p.lum,v=>p.lum=v)}
  else if(k==='temp'){slider('Temperature',()=>p.t,v=>p.t=v,-100,100,1,'linear-gradient(90deg,#4a8cff,#999,#ffa030)');slider('Tint',()=>p.ti,v=>p.ti=v,-100,100,1,'linear-gradient(90deg,#3c3,#999,#d3d)')}
  else if(k==='bw'){const PR={'Default':[40,60,40,60,20,80],'High contrast red':[120,120,-10,-50,-50,120],'Blue filter':[0,0,0,110,110,110],'Green filter':[10,110,110,110,0,0],'Infrared':[-40,235,144,-68,-3,-107],'Lighter':[60,80,60,80,40,100],'Darker':[20,40,20,40,0,60]};
    sel('Preset',[['','Choose…'],...Object.keys(PR).map(q=>[q,q])],()=>'',v=>{if(!v)return;RNG.forEach((r,i)=>p[r]=PR[v][i]);onInput();onDone(v);rebuild()});const cc=['#e33','#dd2','#2b2','#1cc','#33e','#d2d'],D=KINDS.bw.def();RNG.forEach((r,i)=>slider(RN[r],()=>p[r],v=>p[r]=v,-200,300,1,`linear-gradient(90deg,#000,${cc[i]},#fff)`,D[r]));chk('Tint',()=>p.tint,v=>{p.tint=v;setTimeout(rebuild,0)});if(p.tint)col('Tint color',()=>p.color,v=>p.color=v)}
  else if(k==='photo'){const PF={'Warming (85)':'#ec8a00','Warming (LBA)':'#fa9600','Warming (81)':'#ebb113','Cooling (80)':'#006dff','Cooling (LBB)':'#005dff','Cooling (82)':'#00b5ff','Red':'#ea1a1a','Orange':'#f38417','Yellow':'#f9e31c','Green':'#19c919','Cyan':'#1dcbea','Blue':'#1d35ea','Violet':'#9b1dea','Sepia':'#ac7a33','Underwater':'#00c1b1'};
    sel('Filter',[['','Custom color'],...Object.entries(PF).map(([a,b])=>[b,a])],()=>Object.values(PF).includes(p.color)?p.color:'',v=>{if(!v)return;p.color=v;onInput();onDone('Filter');rebuild()});col('Color',()=>p.color,v=>p.color=v);slider('Density',()=>p.den,v=>p.den=v,1,100,1,null,25);chk('Preserve luminosity',()=>p.lum,v=>p.lum=v)}
  else if(k==='mixer'){const c=p.mono?'gray':(V('r')==='gray'?'r':V('r'));if(!p.mono)sel('Output channel',['r','g','b'].map(x=>[x,RN[x]]),()=>c,v=>{view[k]=v;rebuild()});const D=KINDS.mixer.def()[c];['Red','Green','Blue'].forEach((n,i)=>slider(n+' %',()=>p[c][i],v=>{p[c][i]=v;tot()},-200,200,1,`linear-gradient(90deg,#222,${['#e33','#2b2','#33e'][i]})`,D[i]));slider('Constant',()=>p[c][3],v=>p[c][3]=v,-200,200);const t=el('<div class="adjN"></div>'),tot=()=>{t.textContent='Total '+(p[c][0]+p[c][1]+p[c][2])+'% — keep it near 100% for the same brightness'};tot();chk('Monochrome',()=>p.mono,v=>{p.mono=v;setTimeout(rebuild,0)})}
  else if(k==='lookup'){sel('Look',[...Object.keys(LOOKS).map(q=>[q,q]),...(p.tab?[['*',p.file||'Loaded LUT']]:[])],()=>p.tab?'*':p.look,v=>{if(v!=='*'){p.look=v;p.tab='';p.n=0;p.file=''}onInput();onDone('Look');rebuild()});slider('Amount',()=>p.amt,v=>p.amt=v,0,100,1,null,100);
    const b=el('<div class="adjB"><button class="btn">Load .cube file…</button></div>').firstChild;b.onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='.cube';i.onchange=async()=>{const f=i.files[0];if(!f)return;try{const r=parseCube(await f.text());p.n=r.n;p.tab=r.tab;p.file=f.name.replace(/\.cube$/i,'').slice(0,80);onInput();onDone('Load LUT');rebuild()}catch(e){toast(e.message||'That file isn’t a 3D .cube LUT')}};i.click()}}
  else if(k==='posterize')slider('Levels',()=>p.n,v=>p.n=Math.round(v),2,64,1,null,4);
  else if(k==='threshold'){histUI(el('<div class="adjL"></div>'),hist);slider('Threshold level',()=>p.t,v=>p.t=v,1,255,1,'linear-gradient(90deg,#000,#fff)',128)}
  else if(k==='invert')el('<div class="adjN">Every color below becomes its opposite. Nothing to set.</div>');
  else if(k==='gradmap'){stopsUI(p,'stops');chk('Reverse',()=>p.rev,v=>p.rev=v)}
  else if(k==='selcolor'){const c=V('reds');sel('Colors',SEL.map(x=>[x,RN[x]]),()=>c,v=>{view[k]=v;rebuild()});['Cyan','Magenta','Yellow','Black'].forEach((n,i)=>slider(n,()=>p[c][i],v=>p[c][i]=v,-100,100,1,`linear-gradient(90deg,#ddd,${['#0cc','#d2d','#dd0','#111'][i]})`));chk('Absolute (stronger on pale colors)',()=>p.abs,v=>p.abs=v)}
  else if(k==='solid')col('Color',()=>p.color,v=>p.color=v);
  else if(k==='grad'){stopsUI(p,'stops',true);sel('Style',[['linear','Linear'],['radial','Radial'],['angle','Angle'],['reflected','Reflected']],()=>p.type,v=>{p.type=v;onInput();onDone('Style')});slider('Angle',()=>p.angle,v=>p.angle=v,-180,180,1,null,90);slider('Scale',()=>p.scale==null?100:p.scale,v=>p.scale=v,10,300,1,null,100);chk('Reverse',()=>p.rev,v=>p.rev=v)}
  else if(k==='pat'){sel('Pattern',Object.keys(PATS).map(q=>[q,PATS[q][0]]),()=>p.pat,v=>{p.pat=v;onInput();onDone('Pattern')});slider('Size',()=>p.size,v=>p.size=v,4,400,1,null,40);slider('Angle',()=>p.angle||0,v=>p.angle=v,-180,180);col('Color',()=>p.fg,v=>p.fg=v);chk('Background',()=>!!p.bg,v=>{p.bg=v?'#ffffff':null;setTimeout(rebuild,0)});if(p.bg)col('Background color',()=>p.bg,v=>p.bg=v)}
  // colour stops on a bar: drag to move, click the bar to add, drag away to remove
  function stopsUI(o,key,alpha){
    const w=el('<div class="adjG"><div class="adjGb"></div><div class="adjGs"></div><div class="adjGr"><input type="color" aria-label="Stop color"><label>at <input type="number" min="0" max="100" aria-label="Stop position"> %</label>'+(alpha?'<label>opacity <input type="number" min="0" max="100" aria-label="Stop opacity"> %</label>':'')+'<button class="btn" title="Remove this stop">Remove</button></div></div>'),bar=w.children[0],row=w.children[1],ed=w.children[2],inp=ed.querySelectorAll('input'),rm=ed.querySelector('button');let cur=0;
    const css=()=>'linear-gradient(90deg,'+o[key].slice().sort((a,b)=>a.p-b.p).map(q=>rgba(q.c,q.a)+' '+q.p*100+'%').join(',')+')';
    const draw=()=>{const st=o[key];cur=clamp(cur,0,st.length-1);bar.style.background=css()+',repeating-conic-gradient(#777 0 25%,#aaa 0 50%) 0 0/10px 10px';row.innerHTML='';st.forEach((q,i)=>{const b=document.createElement('button');b.className='adjGd'+(i===cur?' on':'');b.style.left=q.p*100+'%';b.style.background=q.c;b.setAttribute('aria-label','Color stop at '+Math.round(q.p*100)+'%');
        b.onpointerdown=(e)=>{e.preventDefault();cur=i;draw();const R=bar.getBoundingClientRect(),mv=(ev)=>{const off=Math.abs(ev.clientY-R.top)>60&&o[key].length>2;q.p=clamp((ev.clientX-R.left)/R.width,0,1);q._off=off;draw();onInput()},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);if(q._off&&o[key].length>2)o[key].splice(o[key].indexOf(q),1);delete q._off;draw();onInput();onDone('Gradient')};addEventListener('pointermove',mv);addEventListener('pointerup',up)};row.appendChild(b)});
      const q=st[cur];inp[0].value=q.c;inp[1].value=Math.round(q.p*100);if(alpha)inp[2].value=Math.round((q.a==null?1:q.a)*100);rm.disabled=st.length<=2};
    bar.onclick=(e)=>{const R=bar.getBoundingClientRect(),x=clamp((e.clientX-R.left)/R.width,0,1),t=gradTable(o[key],false),i=Math.round(x*255)*3;o[key].push({p:x,c:C().rgbToHex(t[i],t[i+1],t[i+2]),a:1});cur=o[key].length-1;draw();onInput();onDone('Add stop')};
    inp[0].oninput=()=>{o[key][cur].c=inp[0].value;draw();onInput()};inp[0].onchange=()=>onDone('Stop color');inp[1].onchange=()=>{o[key][cur].p=num(inp[1].value,0,100,0)/100;draw();onInput();onDone('Move stop')};if(alpha)inp[2].onchange=()=>{o[key][cur].a=num(inp[2].value,0,100,100)/100;draw();onInput();onDone('Stop opacity')};
    rm.onclick=()=>{if(o[key].length>2){o[key].splice(cur,1);draw();onInput();onDone('Remove stop')}};draw();
    try{ // the gradient tool's presets, by group
      const P=window.SupPro,G=Object.assign({},P&&P.GPRESETS),cu=P&&P.customPresets?P.customPresets():[];if(cu.length)G.Custom=cu.map(c=>[c.name,c.stops]);const L=[];
      for(const g in G)for(const q of G[g])if(q[1]===null||Array.isArray(q[1]))L.push([g,q[0],q[1]]);
      if(L.length){const s=document.createElement('div');s.className='adjS';s.innerHTML='<label>Preset</label>';const e=document.createElement('select');e.setAttribute('aria-label','Gradient preset');e.appendChild(new Option('Choose…',''));let og=null,on='';L.forEach((q,i)=>{if(q[0]!==on){on=q[0];og=document.createElement('optgroup');og.label=on;e.appendChild(og)}og.appendChild(new Option(q[1],i))});s.appendChild(e);w.appendChild(s);
        e.onchange=()=>{const q=L[+e.value];if(e.value===''||!q)return;const f=q[2]||[[S().fore,0],[S().back,100]],top=Math.max(1,...f.map(z=>+z[1]||0));o[key]=cleanStops(f.map(z=>({p:(+z[1]||0)/(top>1?100:1),c:z[0],a:z[2]==null?1:+z[2]})))||o[key];cur=0;draw();onInput();onDone('Preset')}}
    }catch(e){console.warn(e)}
  }
}
function drawHist(g,W,H,h,ch){g.clearRect(0,0,W,H);if(!h)return;const one=(a,c)=>{let M=1;for(let i=1;i<255;i++)if(a[i]>M)M=a[i];g.fillStyle=c;g.beginPath();g.moveTo(0,H);for(let i=0;i<256;i++)g.lineTo(i/255*W,H-Math.min(1,Math.pow(a[i]/M,0.6))*H);g.lineTo(W,H);g.fill()};
  if(ch==='rgb'||ch==null){g.globalCompositeOperation='lighter';one(h[0],'rgba(200,60,60,.55)');one(h[1],'rgba(60,170,60,.55)');one(h[2],'rgba(70,90,220,.6)');g.globalCompositeOperation='source-over'}else one(h[{r:0,g:1,b:2}[ch]],{r:'#c55',g:'#4a4',b:'#57d'}[ch])}
function histUI(host,hist){const c=document.createElement('canvas');c.width=512;c.height=140;c.className='adjH';host.appendChild(c);drawHist(c.getContext('2d'),512,140,hist&&hist(),'rgb');return c}
function levelsUI(host,p,ch,hist,onInput,onDone){
  host.innerHTML='<canvas class="adjH" width="512" height="160"></canvas><div class="adjT" data-w="in"><i style="--c:#000"></i><i style="--c:#888"></i><i style="--c:#fff"></i></div><div class="adjV"><input type="number" aria-label="Black point"><input type="number" step="0.01" aria-label="Midtones"><input type="number" aria-label="White point"></div><div class="adjO"></div><div class="adjT" data-w="out"><i style="--c:#000"></i><i style="--c:#fff"></i></div><div class="adjV"><input type="number" aria-label="Output black"><span>Output levels</span><input type="number" aria-label="Output white"></div>';
  drawHist(host.children[0].getContext('2d'),512,160,hist&&hist(),ch);const t1=host.children[1],n1=host.children[2].querySelectorAll('input'),t2=host.children[4],n2=host.children[5].querySelectorAll('input'),v=p[ch];
  const sync=()=>{const mid=v[0]+(v[2]-v[0])*Math.pow(0.5,v[1]);[v[0],mid,v[2]].forEach((x,i)=>t1.children[i].style.left=x/255*100+'%');[v[3],v[4]].forEach((x,i)=>t2.children[i].style.left=x/255*100+'%');n1[0].value=Math.round(v[0]);n1[1].value=(+v[1]).toFixed(2);n1[2].value=Math.round(v[2]);n2[0].value=Math.round(v[3]);n2[1].value=Math.round(v[4])};
  const drag=(bar,i,set)=>{bar.children[i].onpointerdown=(e)=>{e.preventDefault();const R=bar.getBoundingClientRect(),mv=(ev)=>{set(clamp((ev.clientX-R.left)/R.width,0,1)*255);sync();onInput()},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);onDone('Levels')};addEventListener('pointermove',mv);addEventListener('pointerup',up)}};
  drag(t1,0,x=>v[0]=Math.min(Math.round(x),v[2]-2));drag(t1,2,x=>v[2]=Math.max(Math.round(x),v[0]+2));drag(t1,1,x=>{const f=clamp((x-v[0])/(v[2]-v[0]),0.02,0.98);v[1]=clamp(Math.round(Math.log(f)/Math.log(0.5)*100)/100,0.1,9.99)});drag(t2,0,x=>v[3]=Math.round(x));drag(t2,1,x=>v[4]=Math.round(x));
  const set=(n,i,a,b)=>n.onchange=()=>{v[i]=num(n.value,a,b,v[i]);if(v[2]<=v[0]+1)v[2]=Math.min(255,v[0]+2);sync();onInput();onDone('Levels')};set(n1[0],0,0,253);set(n1[1],1,0.1,9.99);set(n1[2],2,2,255);set(n2[0],3,0,255);set(n2[1],4,0,255);sync();
}
function curvesUI(host,p,ch,hist,onInput,onDone){
  host.innerHTML='<canvas class="adjK" width="512" height="512" tabindex="0" aria-label="Curve"></canvas><div class="adjV"><label>Input <input type="number" min="0" max="255" aria-label="Input"></label><label>Output <input type="number" min="0" max="255" aria-label="Output"></label><button class="btn">Reset</button></div>';
  const cv=host.children[0],g=cv.getContext('2d'),io=host.querySelectorAll('input'),N=512,h=hist&&hist(),bg=document.createElement('canvas');bg.width=bg.height=N;drawHist(bg.getContext('2d'),N,N,h,ch);let cur=-1;
  const P=()=>p[ch],X=(v)=>v/255*N,Y=(v)=>N-v/255*N,line={rgb:'#e8e8ee',r:'#ff6b6b',g:'#5fd35f',b:'#7f9bff'};
  const draw=()=>{g.fillStyle='#17171b';g.fillRect(0,0,N,N);g.globalAlpha=0.5;g.drawImage(bg,0,0);g.globalAlpha=1;g.strokeStyle='#ffffff1c';g.lineWidth=2;for(let i=1;i<4;i++){g.beginPath();g.moveTo(i*N/4,0);g.lineTo(i*N/4,N);g.moveTo(0,i*N/4);g.lineTo(N,i*N/4);g.stroke()}g.strokeStyle='#ffffff30';g.beginPath();g.moveTo(0,N);g.lineTo(N,0);g.stroke();
    if(ch==='rgb')for(const c of ['r','g','b']){if(JSON.stringify(p[c])==='[[0,0],[255,255]]')continue;const s=spline(p[c]);g.strokeStyle=line[c]+'aa';g.beginPath();for(let i=0;i<256;i++)g.lineTo(X(i),Y(s[i]));g.stroke()}
    const s=spline(P());g.strokeStyle=line[ch];g.lineWidth=4;g.beginPath();for(let i=0;i<256;i++)g.lineTo(X(i),Y(s[i]));g.stroke();P().forEach((q,i)=>{g.beginPath();g.arc(X(q[0]),Y(q[1]),i===cur?11:9,0,7);g.fillStyle=i===cur?line[ch]:'#17171b';g.fill();g.lineWidth=3;g.strokeStyle=line[ch];g.stroke()});
    io[0].disabled=io[1].disabled=cur<0;io[0].value=cur<0?'':Math.round(P()[cur][0]);io[1].value=cur<0?'':Math.round(P()[cur][1])};
  const at=(e)=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*255,255-(e.clientY-r.top)/r.height*255]};
  cv.onpointerdown=(e)=>{if(e.button)return;e.preventDefault();cv.focus();try{cv.setPointerCapture(e.pointerId)}catch(_){}const q=at(e);let b=-1,d=14;P().forEach((z,i)=>{const k=Math.hypot(z[0]-q[0],z[1]-q[1]);if(k<d){d=k;b=i}});if(b<0){const s=spline(P()),x=clamp(Math.round(q[0]),0,255);const z=[x,Math.abs(s[x]-q[1])<14?s[x]:clamp(q[1],0,255)];P().push(z);P().sort((a,c)=>a[0]-c[0]);b=P().indexOf(z);cur=b;onInput()}cur=b;cv._d=true;draw()};
  cv.onpointermove=(e)=>{if(!cv._d||cur<0)return;const q=at(e),A=P(),z=A[cur];if((q[0]<-22||q[0]>277||q[1]<-22||q[1]>277)&&A.length>2){A.splice(cur,1);cur=-1;cv._d=false;draw();onInput();onDone('Curves');return}const lo=cur?A[cur-1][0]+2:0,hi=cur<A.length-1?A[cur+1][0]-2:255;z[0]=clamp(Math.round(q[0]),lo,hi);z[1]=clamp(Math.round(q[1]),0,255);draw();onInput()};
  cv.onpointerup=()=>{if(cv._d){cv._d=false;onDone('Curves')}};cv.oncontextmenu=(e)=>{e.preventDefault();const q=at(e);const i=P().findIndex(z=>Math.hypot(z[0]-q[0],z[1]-q[1])<14);if(i>=0&&P().length>2){P().splice(i,1);cur=-1;draw();onInput();onDone('Curves')}};
  cv.onkeydown=(e)=>{if(cur<0)return;const A=P();if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();if(A.length>2){A.splice(cur,1);cur=-1;draw();onInput();onDone('Curves')}}else if(e.key.startsWith('Arrow')){e.preventDefault();e.stopPropagation();const s=e.shiftKey?10:1;A[cur][0]=clamp(A[cur][0]+(e.key==='ArrowRight'?s:e.key==='ArrowLeft'?-s:0),cur?A[cur-1][0]+2:0,cur<A.length-1?A[cur+1][0]-2:255);A[cur][1]=clamp(A[cur][1]+(e.key==='ArrowUp'?s:e.key==='ArrowDown'?-s:0),0,255);draw();onInput();onDone('Curves')}};
  io[0].onchange=()=>{P()[cur][0]=num(io[0].value,0,255,0);P().sort((a,b)=>a[0]-b[0]);draw();onInput();onDone('Curves')};io[1].onchange=()=>{P()[cur][1]=num(io[1].value,0,255,0);draw();onInput();onDone('Curves')};
  host.querySelector('.btn').onclick=()=>{p[ch]=[[0,0],[255,255]];cur=-1;draw();onInput();onDone('Curves')};cv.title='Click to add a point · drag it off the graph (or right-click) to remove · arrow keys nudge';draw();
}
// a .cube file → 8-bit table
function parseCube(txt){
  let n=0,lo=[0,0,0],hi=[1,1,1];const v=[];for(const ln of txt.split(/\r?\n/)){const s=ln.trim();if(!s||s[0]==='#')continue;const w=s.split(/\s+/);if(w[0]==='LUT_3D_SIZE')n=+w[1]|0;else if(w[0]==='LUT_1D_SIZE')throw new Error('That is a 1D LUT — only 3D .cube files work here');else if(w[0]==='DOMAIN_MIN')lo=w.slice(1,4).map(Number);else if(w[0]==='DOMAIN_MAX')hi=w.slice(1,4).map(Number);else if(/^[-+.\d]/.test(w[0])&&w.length>=3)v.push(+w[0],+w[1],+w[2]);if(v.length>65*65*65*3)break}
  if(n<2||n>65||v.length<n*n*n*3)throw new Error('That file isn’t a complete 3D .cube LUT');
  let m=n;if(n>33)m=33;const t=new Uint8Array(m*m*m*3);let k=0;for(let b=0;b<m;b++)for(let g=0;g<m;g++)for(let r=0;r<m;r++){const q=(x)=>Math.round(x*(n-1)/(m-1)),o=(q(r)+q(g)*n+q(b)*n*n)*3;for(let c=0;c<3;c++)t[k++]=clamp(Math.round((v[o+c])*255),0,255)}
  let s='';for(let i=0;i<t.length;i+=8192)s+=String.fromCharCode.apply(null,t.subarray(i,i+8192));return {n:m,tab:btoa(s)};
}
function histOf(c){try{const k=Math.min(1,480/Math.max(c.width,c.height)),t=C().mkCanvas(c.width*k,c.height*k),g=t.getContext('2d',{willReadFrequently:true});g.drawImage(c,0,0,t.width,t.height);const d=g.getImageData(0,0,t.width,t.height).data,h=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)];for(let i=0;i<d.length;i+=4)if(d[i+3]>8){h[0][d[i]]++;h[1][d[i+1]]++;h[2][d[i+2]]++}return h}catch(e){return null}}
// what an adjustment layer receives: everything drawn before it
function below(L){const c=C(),k=Math.min(1,700/Math.max(S().docW,S().docH)),t=c.mkCanvas(S().docW*k,S().docH*k),g=t.getContext('2d');g.setTransform(k,0,0,k,0,0);const w=(arr)=>{for(const u of c.units(arr)){const i=u.indexOf(L);if(i>=0){if(i>0)c.drawUnit(g,u.slice(0,i).map((q,j)=>j?q:Object.assign({},q)));return true}const G=u.find(q=>c.isGroup(q)&&c.findItem(L.id,q.children));if(G){return w(G.children)||true}c.drawUnit(g,u);g.globalAlpha=1;g.globalCompositeOperation='source-over'}return false};w(S().layers);return t}

/* ================= Properties panel ================= */
let panel=null,cur=null;
const LSK='supAdjPos';
function css(){if(document.getElementById('adjStyle'))return;const s=document.createElement('style');s.id='adjStyle';s.textContent=`
.fpanel{position:fixed;z-index:210;width:292px;max-height:calc(100vh - 130px);display:flex;flex-direction:column;background:var(--panel,#1e1f24);border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),6px);box-shadow:0 14px 40px #000a;color:var(--txt,#e6e6ea);font:12px/1.35 Inter,"Segoe UI",system-ui,sans-serif}
.fpanel .adjHd{display:flex;align-items:center;gap:7px;padding:8px 6px 8px 10px;cursor:move;border-bottom:1px solid var(--line,#2c2d33);font-weight:600;touch-action:none;-webkit-user-select:none;user-select:none}.fpanel .adjHd .ic{width:16px;height:16px}.fpanel .adjHd span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.fpanel button.i{width:26px;height:26px;display:grid;place-items:center;background:transparent;border:0;border-radius:min(var(--rad,0px),4px);color:inherit;cursor:pointer;padding:0}.fpanel button.i:hover{background:#ffffff14}.fpanel button.i.on{color:var(--acc,#3d7bff);background:#3d7bff26}.fpanel button.i .ic{width:15px;height:15px}.fpanel button.i:disabled{opacity:.35}
.fpanel .adjBody{padding:10px;overflow:auto}.fpanel .adjFt{display:flex;justify-content:flex-end;gap:2px;padding:5px 6px;border-top:1px solid var(--line,#2c2d33)}.fpanel .adjFt .sp{flex:1}
.adj{display:flex;flex-direction:column;gap:9px}.adj .btn{padding:4px 10px;font-size:12px}
.adjR{display:grid;grid-template-columns:1fr 62px;gap:3px 8px;align-items:center}.adjR label{color:var(--dim,#a5a5b0);cursor:default}.adjR input[type=range]{grid-column:1/3;width:100%;margin:0}
.adj input[type=number]{width:62px;height:23px;box-sizing:border-box;background:var(--panel2,#141519);color:inherit;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px);padding:0 4px;font:inherit;font-variant-numeric:tabular-nums}
.adj input[type=range].g{-webkit-appearance:none;appearance:none;height:16px;background:transparent}.adj input[type=range].g::-webkit-slider-runnable-track{height:6px;border-radius:min(var(--rad,0px),3px);background:var(--g)}.adj input[type=range].g::-moz-range-track{height:6px;border-radius:min(var(--rad,0px),3px);background:var(--g)}.adj input[type=range].g::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;margin-top:-3px;border-radius:50%;background:#fff;border:1px solid #0009;box-shadow:0 1px 3px #0008}
.adjS{display:grid;grid-template-columns:92px 1fr;gap:8px;align-items:center}.adjS label{color:var(--dim,#a5a5b0)}.adjS select{height:25px;min-width:0;background:var(--panel2,#141519);color:inherit;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px);font:inherit}.adjS input[type=color]{width:100%;height:26px;padding:1px;background:var(--panel2,#141519);border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px)}
.adjC{display:flex;align-items:center;gap:7px;cursor:pointer}.adjN{color:var(--dim,#a5a5b0);font-size:11.5px}.adjB{display:flex;gap:6px}
.adjH,.adjK{display:block;width:100%;background:#17171b;border:1px solid var(--line2,#3a3b42);box-sizing:border-box;border-radius:min(var(--rad,0px),3px)}.adjH{height:78px}.adjK{aspect-ratio:1;cursor:crosshair;touch-action:none;outline:none}.adjK:focus-visible{border-color:var(--acc,#3d7bff)}
.adjT{position:relative;height:13px;margin:0 1px}.adjT i{position:absolute;top:0;width:0;height:0;margin-left:-6px;border:6px solid transparent;border-top:0;border-bottom:10px solid var(--c);filter:drop-shadow(0 0 1px #fff);cursor:ew-resize;touch-action:none}.adjT i::after{content:"";position:absolute;left:-10px;top:-6px;width:20px;height:24px}
.adjV{display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;color:var(--dim,#a5a5b0)}.adjV input[type=number]{width:54px}.adjV label{display:flex;align-items:center;gap:4px}.adjO{height:9px;margin-top:9px;background:linear-gradient(90deg,#000,#fff);border-radius:min(var(--rad,0px),2px)}
.adjGb{height:22px;border-radius:min(var(--rad,0px),3px);border:1px solid var(--line2,#3a3b42);cursor:copy}.adjGs{position:relative;height:19px;margin:0 1px}.adjGd{position:absolute;top:3px;width:12px;height:14px;margin-left:-6px;border:2px solid #fff;border-radius:min(var(--rad,0px),3px);box-shadow:0 0 0 1px #0009;cursor:ew-resize;padding:0;touch-action:none}.adjGd.on{box-shadow:0 0 0 2px var(--acc,#3d7bff)}.adjGr{display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;margin-top:4px;color:var(--dim,#a5a5b0)}.adjGr input[type=color]{width:34px;height:23px;padding:1px;background:var(--panel2,#141519);border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),3px)}.adjGr input[type=number]{width:48px}`;document.head.appendChild(s)}
function open(L){
  L=L||C().getActive();if(!L||(!L.adj&&!L.fillSpec))return;css();
  if(!panel){window.dispatchEvent(new CustomEvent('supPanel',{detail:'adjPanel'}));panel=document.createElement('div');panel.id='adjPanel';panel.className='fpanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Properties');document.body.appendChild(panel);panel.addEventListener('pointerdown',e=>e.stopPropagation());panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close()}else if(e.key!=='z'&&e.key!=='Z'&&e.key!=='y')e.stopPropagation()});
    let pos=null;try{pos=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}const vp=document.getElementById('viewPortEl'),r=vp?vp.getBoundingClientRect():{right:innerWidth-340,top:90};panel.style.left=(pos?clamp(pos[0],0,innerWidth-120):Math.max(8,r.right-306))+'px';panel.style.top=(pos?clamp(pos[1],40,innerHeight-120):r.top+12)+'px'}
  cur=L.id;draw();
}
function close(){if(panel){panel.remove();panel=null}cur=null}
window.addEventListener('supPanel',(e)=>{if(panel&&e.detail!=='adjPanel')close()});
// a floating panel is moved by its title bar and remembers where it was
function dragHead(box,hd,key){hd.onpointerdown=(e)=>{if(e.target.closest('button'))return;const r=box.getBoundingClientRect(),dx=e.clientX-r.left,dy=e.clientY-r.top;const mv=(ev)=>{box.style.left=clamp(ev.clientX-dx,-200,innerWidth-60)+'px';box.style.top=clamp(ev.clientY-dy,0,innerHeight-40)+'px'},up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up);try{localStorage.setItem(key,JSON.stringify([parseInt(box.style.left),parseInt(box.style.top)]))}catch(_){}};addEventListener('pointermove',mv);addEventListener('pointerup',up)}}
let pend=0;
function live(L){ // while a control is dragged only the part of the picture on screen is recalculated
  if(L.fillSpec)C().renderFill(L);if(S().activeId===L.id&&!live.on){live.on=C().beginStrokeCache()}
  if(pend)return;pend=requestAnimationFrame(()=>{pend=0;C().render()});
}
function done(L,label){if(pend){cancelAnimationFrame(pend);pend=0}live.on=false;C().endStrokeCache();C().pushMerged((L.adj?KINDS[L.adj.k].name:FNAME[L.fillSpec.t])+(label&&L.adj?': '+label:''),900);C().render();try{window.refreshLayersUI()}catch(e){}}
function draw(){
  const L=cur&&C().findItem(cur);if(!panel||!L||(!L.adj&&!L.fillSpec)){close();return}
  const K=L.adj?KINDS[L.adj.k]:null,name=K?K.name:FNAME[L.fillSpec.t],p=C().parentOf(L.id),canClip=p&&p.idx>0;
  panel.innerHTML=`<div class="adjHd">${ico(K?K.icon:iconOf(L))}<span>${name}</span><button class="i" data-a="x" title="Close (Esc)" aria-label="Close">${ico('x')}</button></div><div class="adjBody"></div><div class="adjFt">
    <button class="i${L.clip?' on':''}" data-a="clip" ${canClip||L.clip?'':'disabled'} title="Affect only the layer below" aria-label="Clip to the layer below">${ico('corner-left-down')}</button><button class="i" data-a="peek" title="Hold to see before" aria-label="Hold to see before">${ico('history')}</button><button class="i" data-a="reset" title="Reset" aria-label="Reset">${ico('rotate-ccw')}</button><button class="i" data-a="eye" title="Show or hide" aria-label="Show or hide">${ico(L.visible===false?'eye-off':'eye')}</button><span class="sp"></span><button class="i" data-a="del" title="Delete this layer" aria-label="Delete this layer">${ico('trash-2')}</button></div>`;
  const body=panel.querySelector('.adjBody'),get=()=>C().findItem(cur);let h=null;const hist=()=>h||(h=histOf(below(get()||L)));
  // the controls edit the layer's own settings object, looked up again after an undo replaces the layer
  controls(body,L.adj||L.fillSpec,()=>{const q=get();if(!q)return;if(q!==L){if(L.adj)q.adj=L.adj;else q.fillSpec=L.fillSpec}live(q)},(lab)=>{const q=get();if(q)done(q,lab)},L.adj?hist:null);
  const B=(a)=>panel.querySelector(`[data-a="${a}"]`);B('x').onclick=close;B('clip').onclick=()=>{const q=get();q.clip=!q.clip;C().pushHistory(q.clip?'Clip adjustment':'Release adjustment');try{window.refreshLayersUI()}catch(e){}C().render();draw()};
  const pk=B('peek'),hold=(on)=>{const q=get();if(!q)return;if(on){q._was=q.visible;q.visible=false}else if(q._was!==undefined){q.visible=q._was;delete q._was}C().render()};pk.onpointerdown=(e)=>{e.preventDefault();try{pk.setPointerCapture(e.pointerId)}catch(_){}hold(true)};pk.onpointerup=pk.onpointercancel=()=>hold(false);
  B('reset').onclick=()=>{const q=get();if(q.adj)q.adj=clean({k:q.adj.k,p:null});else q.fillSpec=cleanFill({t:q.fillSpec.t});if(q.fillSpec)C().renderFill(q);C().pushHistory('Reset '+name);C().render();draw()};
  B('eye').onclick=()=>{const q=get();q.visible=q.visible===false;try{window.refreshLayersUI()}catch(e){}C().render();draw()};B('del').onclick=()=>{const id=cur;close();S().activeId=id;C().deleteLayer(id)};
  dragHead(panel,panel.querySelector('.adjHd'),LSK);
}
// called whenever the layers list is redrawn: an open panel follows the active layer, undo refreshes the values
let sig='';
function sync(){
  if(!panel)return;const A=C().getActive();if(!A||(!A.adj&&!A.fillSpec)){close();return}
  const s=A.id+JSON.stringify(A.adj||A.fillSpec)+A.clip+A.visible;if(A.id!==cur){cur=A.id;sig=s;draw();return}if(s!==sig){sig=s;if(!panel.contains(document.activeElement)&&!live.on)draw()}
}
const iconOf=(L)=>L.adj?(KINDS[L.adj.k]||{}).icon||'sliders-horizontal':{solid:'square',grad:'blend',pat:'grid-2x2'}[L.fillSpec.t];

/* ================= the same controls for a layer's own pixels ================= */
function dialog(kind,p0){
  const L=C().getActive();if(!L)return toast('No layer');if(L.adj&&S().paintingTarget==='mask'&&!L.mask)whiteMask(L);if(!UI().needLeaf||UI().needLeaf(KINDS[kind].name)===false)return;
  if(window.SupFilters&&window.SupFilters.isLive(L))return window.SupFilters.adjust(kind,p0);if(kind==='invert')return window.SupFX.applyAdj({k:'invert',p:{}},'Invert');
  css();const adj=clean({k:kind,p:p0||null}),lay=C().layerTarget?C().layerTarget():null;
  const P=UI().previewDialog({title:KINDS[kind].name,label:KINDS[kind].name,build:(host,update)=>controls(host,adj,update,()=>{},()=>histOf(L.canvas)),apply:()=>window.SupFX.applyAdj(adj,null)});return P;
}
window.SupAdjust={css,dragHead,KINDS,ORDER,LOOKS,PATS,run,clean,cleanFill,paintFill,add,addFill,open,close,sync,controls,dialog,whiteMask,iconOf,parseCube,spline,histOf,below,FNAME,isOpen:()=>!!panel};
})();
