/* Supreme portrait: finds faces (two small networks, on this computer) and retouches them.
   - SupFace.find(canvas, say) → [{score, box:[x,y,w,h], pts: Float32Array(468×3), w (width of the face in pixels)}], largest first
   - Portrait window: skin, eyes, mouth, shape of the face.
   Exposes window.SupFace and window.SupPortrait. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,AI=()=>window.SupPhotoAI,LAB=()=>window.SupLab,GL=()=>window.SupGL,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mk=(w,h)=>C().mkCanvas(w,h),PI=Math.PI;

/* ================= finding faces ================= */
let ANCH=null;const anchors=()=>{if(ANCH)return ANCH;const a=[];for(const [n,k] of [[16,2],[8,6]])for(let y=0;y<n;y++)for(let x=0;x<n;x++)for(let i=0;i<k;i++)a.push([(x+.5)/n,(y+.5)/n]);return ANCH=a};
const planar=(c,sub,div)=>{const N=c.width,d=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,N,N).data,x=new Float32Array(3*N*N);for(let i=0,j=0;i<N*N;i++,j+=4)for(let k=0;k<3;k++)x[k*N*N+i]=(d[j+k]-sub)/div;return x};
// one square look at a part of the picture: [x, y, side]
async function look(src,sq,sm){const [X,Y,Z]=sq,c=mk(128,128),g=c.getContext('2d',{willReadFrequently:true}),k=128/Z;g.imageSmoothingQuality='high';g.fillStyle='#808080';g.fillRect(0,0,128,128);g.setTransform(k*src.width/sm.width,0,0,k*src.height/sm.height,-X*k,-Y*k);g.drawImage(sm,0,0);
  const [c1,c2,r1,r2]=await window.SupNet.run('face.det',planar(c,127.5,127.5)),A=anchors(),out=[];const cell=(o,ch,n,per,i,f)=>o[((i%per)*f+ch)*n*n+((i/per)|0)]; // outputs come as [channel][y][x]
  for(let i=0;i<896;i++){const big=i<512,j=big?i:i-512,n=big?16:8,per=big?2:6,s=cell(big?c1:c2,0,n,per,j,1);if(s<-.4)continue;const R=(q)=>cell(big?r1:r2,q,n,per,j,16)/128,a=A[i],cx=a[0]+R(0),cy=a[1]+R(1),w=R(2),h=R(3),kp=[];for(let q=0;q<6;q++)kp.push([(a[0]+R(4+q*2))*Z+X,(a[1]+R(5+q*2))*Z+Y]);
    let sc=1/(1+Math.exp(-s));/* cut off by the edge of this look? then another look shows it better */const m=.015;if((cx-w/2<m&&X>1)||(cy-h/2<m&&Y>1)||(cx+w/2>1-m&&X+Z<src.width-1)||(cy+h/2>1-m&&Y+Z<src.height-1))sc*=.6;out.push({s:sc,b:[(cx-w/2)*Z+X,(cy-h/2)*Z+Y,w*Z,h*Z],kp})}return out}
const over=(a,b)=>{const x=Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0])),y=Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1])),i=x*y;return i/Math.min(a[2]*a[3],b[2]*b[3])};
// the 468 points of a face inside a turned square
async function mesh(src,cx,cy,Z,a){const N=192,c=mk(N,N),g=c.getContext('2d',{willReadFrequently:true}),k=N/Z;let s=src,q=1;while(Z*q>N*2.4){q/=2}if(q<1){const x0=clamp(Math.floor(cx-Z*.75),0,src.width),y0=clamp(Math.floor(cy-Z*.75),0,src.height),w=Math.max(1,Math.min(src.width-x0,Math.ceil(Z*1.5))),h=Math.max(1,Math.min(src.height-y0,Math.ceil(Z*1.5))),t=mk(w,h);t.getContext('2d').drawImage(src,-x0,-y0);s=AI().sized(t,Math.max(1,Math.round(w*q)),Math.max(1,Math.round(h*q)));g.translate(N/2,N/2);g.rotate(-a);g.scale(k,k);g.translate(-cx+x0,-cy+y0);g.scale(w/s.width,h/s.height)}else{g.translate(N/2,N/2);g.rotate(-a);g.scale(k,k);g.translate(-cx,-cy)}
  g.imageSmoothingQuality='high';g.drawImage(s,0,0);const [o,f]=await window.SupNet.run('face.mesh',planar(c,0,255)),p=new Float32Array(1404),ca=Math.cos(a),sa=Math.sin(a);for(let i=0;i<468;i++){const x=(o[i*3]/N-.5)*Z,y=(o[i*3+1]/N-.5)*Z;p[i*3]=cx+x*ca-y*sa;p[i*3+1]=cy+x*sa+y*ca;p[i*3+2]=o[i*3+2]/N*Z}return {p,s:1/(1+Math.exp(-f[0]))}}
const at=(f,i)=>[f.pts[i*3],f.pts[i*3+1]],mid=(f,...I)=>{let x=0,y=0;for(const i of I){x+=f.pts[i*3];y+=f.pts[i*3+1]}return [x/I.length,y/I.length]},dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
async function find(src,say,max){say=say||(()=>{});const W=src.width,H=src.height,pic=mk(W,H),g=pic.getContext('2d');g.fillStyle='#808080';g.fillRect(0,0,W,H);g.drawImage(src,0,0);const k=Math.min(1,900/Math.max(W,H)),sm=k<1?AI().sized(pic,Math.round(W*k),Math.round(H*k)):pic,M=Math.max(W,H),m=Math.min(W,H),L=[[(W-M)/2,(H-M)/2,M]];
  const grid=(Z)=>{const nx=Math.max(1,Math.ceil((W-Z)/(Z*.55))+1),ny=Math.max(1,Math.ceil((H-Z)/(Z*.55))+1);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)L.push([nx>1?(W-Z)*x/(nx-1):(W-Z)/2,ny>1?(H-Z)*y/(ny-1):(H-Z)/2,Z])};if(M/m>1.12)grid(m);if(m>=260)grid(m*.6);if(m>=520)grid(m*.34);
  await window.SupNet.load('face.det',(p)=>say(p*.2));let all=[];for(let i=0;i<L.length;i++){all=all.concat(await look(pic,L[i],sm));say(.2+.5*(i+1)/L.length)}all.sort((a,b)=>b.s-a.s);const K=[];for(const d of all){if(d.s<.5||d.b[2]<14)continue;if(!K.some(q=>over(q.b,d.b)>.4))K.push(d);if(K.length>=(max||12))break}
  const F=[];for(let i=0;i<K.length;i++){const d=K[i],e1=d.kp[0],e2=d.kp[1];let a=Math.atan2(e2[1]-e1[1],e2[0]-e1[0]),r=await mesh(pic,d.b[0]+d.b[2]/2,d.b[1]+d.b[3]/2,Math.max(d.b[2],d.b[3])*1.5,a);
    // a second look, exactly around the points of the first
    for(let n=0;n<2;n++){const f={pts:r.p},A=at(f,33),B=at(f,263);a=Math.atan2(B[1]-A[1],B[0]-A[0]);const ca=Math.cos(-a),sa=Math.sin(-a);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let j=0;j<468;j++){const x=r.p[j*3]*ca-r.p[j*3+1]*sa,y=r.p[j*3]*sa+r.p[j*3+1]*ca;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}const X=(x0+x1)/2,Y=(y0+y1)/2;r=await mesh(pic,X*ca+Y*sa,-X*sa+Y*ca,Math.max(x1-x0,y1-y0)*1.5,a)}
    say(.7+.3*(i+1)/K.length);if(r.s<.8)continue;const f={score:r.s,pts:r.p};f.w=dist(at(f,234),at(f,454));f.h=dist(at(f,10),at(f,152));f.a=a;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(let j=0;j<468;j++){x0=Math.min(x0,r.p[j*3]);x1=Math.max(x1,r.p[j*3]);y0=Math.min(y0,r.p[j*3+1]);y1=Math.max(y1,r.p[j*3+1])}f.box=[x0,y0,x1-x0,y1-y0];if(!F.some(q=>over(q.box,f.box)>.5))F.push(f)}
  say(1);return F.sort((a,b)=>b.box[2]*b.box[3]-a.box[2]*a.box[3])}

/* ================= the parts of a face ================= */
const OVAL=[10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109],
 EYES=[[263,249,390,373,374,380,381,382,362,398,384,385,386,387,388,466],[33,7,163,144,145,153,154,155,133,173,157,158,159,160,161,246]],
 BROWS=[[276,283,282,295,285,336,296,334,293,300],[46,53,52,65,55,107,66,105,63,70]],
 LIPS=[61,146,91,181,84,17,314,405,321,375,291,409,270,269,267,0,37,39,40,185],MOUTH=[78,95,88,178,87,14,317,402,318,324,308,415,310,311,312,13,82,81,80,191],
 BAGS=[[463,341,256,252,253,254,339,255,359,340,346,347,348,349,350,357],[243,112,26,22,23,24,110,25,130,111,117,118,119,120,121,128]],NOSTR=[[290,250,458,459,309,392],[60,20,238,239,79,166]];
// what the shaders need to know about one face, for a picture k times the original size
function maps(f,k,src){const pad=f.w*.95,X=Math.max(0,Math.floor((f.box[0]-pad)*k)),Y=Math.max(0,Math.floor((f.box[1]-pad*1.05)*k)),X1=Math.min(src.width,Math.ceil((f.box[0]+f.box[2]+pad)*k)),Y1=Math.min(src.height,Math.ceil((f.box[1]+f.box[3]+pad)*k)),W=X1-X,H=Y1-Y;if(W<8||H<8)return null;const z=Math.min(1,560/Math.max(W,H)),w=Math.max(4,Math.round(W*z)),h=Math.max(4,Math.round(H*z)),n=w*h,q=k*z,fw=f.w*q,P=(i)=>[f.pts[i*3]*q-X*z,f.pts[i*3+1]*q-Y*z],T=mk(w,h),g=T.getContext('2d',{willReadFrequently:true});
  const curve=(L,grow)=>{let p=L.map(i=>Array.isArray(i)?i:P(i));if(grow){let cx=0,cy=0;for(const a of p){cx+=a[0];cy+=a[1]}cx/=p.length;cy/=p.length;p=p.map(a=>{const dx=a[0]-cx,dy=a[1]-cy,l=Math.hypot(dx,dy)||1;return [a[0]+dx/l*grow,a[1]+dy/l*grow]})}g.beginPath();const m=p.length;for(let i=0;i<m;i++){const a=p[i],b=p[(i+1)%m],x=(a[0]+b[0])/2,y=(a[1]+b[1])/2;i?g.quadraticCurveTo(a[0],a[1],x,y):g.moveTo(x,y)}g.quadraticCurveTo(p[0][0],p[0][1],(p[0][0]+p[1][0])/2,(p[0][1]+p[1][1])/2);g.fill()};
  const shape=(fn,r)=>{g.globalCompositeOperation='source-over';g.fillStyle='#000';g.fillRect(0,0,w,h);g.fillStyle='#fff';fn();const d=g.getImageData(0,0,w,h).data;let a=new Float32Array(n);for(let i=0;i<n;i++)a[i]=d[i*4]/255;r=Math.max(1,Math.round(r*fw));if(r>0){a=AI().box(a,w,h,r);a=AI().box(a,w,h,r)}return a};
  const px=AI().sized((()=>{const c=mk(W,H);c.getContext('2d').drawImage(src,-X,-Y);return c})(),w,h).getContext('2d').getImageData(0,0,w,h).data;
  const oval=shape(()=>curve(OVAL,fw*.02),.028),feat=shape(()=>{EYES.forEach(L=>curve(L,fw*.028));BROWS.forEach(L=>curve(L,fw*.012));curve(LIPS,fw*.018);NOSTR.forEach(L=>curve(L,fw*.012))},.012);
  // the skin's own colour: from the middle of the face
  const s=[],lumA=[];for(let i=0;i<n;i+=3)if(oval[i]>.9&&feat[i]<.02&&px[i*4+3]>200)s.push(i);const med=(fn)=>{const a=s.map(fn).sort((p,r)=>p-r);return a.length?a[a.length>>1]:0},sum=(i)=>px[i*4]+px[i*4+1]+px[i*4+2]+1,mr=med(i=>px[i*4]/sum(i)),mb=med(i=>px[i*4+2]/sum(i)),ml=med(i=>sum(i)/765),av=[0,1,2].map(c=>med(i=>px[i*4+c])/255),dev=Math.max(.012,med(i=>Math.abs(px[i*4]/sum(i)-mr))*2.6+med(i=>Math.abs(px[i*4+2]/sum(i)-mb))*2.6);
  let like=new Float32Array(n);for(let i=0;i<n;i++){const t=sum(i),e=Math.hypot(px[i*4]/t-mr,px[i*4+2]/t-mb)/(dev*1.5),l=t/765/Math.max(.05,ml);like[i]=Math.exp(-e*e*.8)*clamp((l-.22)/.25,0,1)}like=AI().box(like,w,h,Math.max(1,Math.round(fw*.008)));
  // the neck and the ears, where they have the colour of the face
  const dn=[P(152)[0]-P(10)[0],P(152)[1]-P(10)[1]],jw=P(152),nk=(i,d)=>{const p=P(i);return [p[0]+(jw[0]-p[0])*.16+dn[0]*d,p[1]+(jw[1]-p[1])*.16+dn[1]*d]},body=shape(()=>{curve([nk(172,-.02),nk(136,0),nk(150,0),nk(148,0),nk(377,0),nk(379,0),nk(365,0),nk(397,-.02),nk(397,.34),nk(377,.4),nk(148,.4),nk(172,.34)],0);for(const j of [234,454]){const p=P(j);g.save();g.translate(p[0]+(p[0]-P(4)[0])*.06,p[1]);g.rotate(f.a);g.scale(.075,.15);g.beginPath();g.arc(0,0,fw,0,2*PI);g.restore();g.fill()}},.025);
  const skin=new Float32Array(n);for(let i=0;i<n;i++)skin[i]=Math.max(oval[i]*(.35+.65*Math.min(1,like[i]*1.4)),body[i]*clamp((like[i]-.4)/.35,0,1))*(1-feat[i]);
  let lipL=.45;const eye=shape(()=>EYES.forEach(L=>curve(L,0)),.004),mouth=shape(()=>curve(MOUTH,0),.004);let lips=shape(()=>curve(LIPS,0),.008);for(let i=0;i<n;i++)lips[i]=Math.max(0,lips[i]-mouth[i]);{/* how bright the lips are now */const a=[];for(let i=0;i<n;i++)if(lips[i]>.7)a.push((.2126*px[i*4]+.7152*px[i*4+1]+.0722*px[i*4+2])/255);a.sort((p,r)=>p-r);lipL=a.length?Math.max(.08,a[a.length>>1]):.45}const bags=shape(()=>BAGS.forEach(L=>curve(L,0)),.03);for(let i=0;i<n;i++)bags[i]*=1-feat[i];const brow=shape(()=>BROWS.forEach(L=>curve(L,fw*.004)),.012);
  const eyeAt=EYES.map(L=>{const a=P(L[0]),b=P(L[8]),up=P(L[12]),lo=P(L[4]);return {c:[(a[0]+b[0]+up[0]+lo[0])/4,(a[1]+b[1]+up[1]+lo[1])/4],w:Math.hypot(a[0]-b[0],a[1]-b[1])}}),iris=shape(()=>eyeAt.forEach(e=>{g.beginPath();g.arc(e.c[0],e.c[1],e.w*.23,0,2*PI);g.fill()}),.006);for(let i=0;i<n;i++)iris[i]*=eye[i];
  const cheek=shape(()=>[[425,411,266],[205,187,36]].forEach((L,j)=>{const a=P(L[0]),b=P(L[1]),o=P(j?234:454),x=(a[0]+b[0])/2*.72+o[0]*.28,y=(a[1]+b[1])/2*.72+o[1]*.28;g.save();g.translate(x,y);g.rotate(f.a+(j?.5:-.5));g.scale(1,.62);g.beginPath();g.arc(0,0,fw*.12,0,2*PI);g.fill();g.restore()}),.07);for(let i=0;i<n;i++)cheek[i]*=oval[i]*(1-feat[i]);
  const pack=(...L)=>{const d=new Uint8Array(n*4);L.forEach((a,c)=>{for(let i=0;i<n;i++)d[i*4+c]=clamp(a[i],0,1)*255+.5});return {data:d,w,h,ch:4}};
  return {X,Y,W,H,k,f,m1:pack(skin,bags,mouth,lips),m2:pack(eye,iris,cheek,brow),av,ml,lipL,fw:f.w*k}}

/* ---- the shape: how far every point is moved, on a small grid ---- */
function bend(f,M,v){const any=['fw','jaw','chin','brow','eye','eyed','nose','smile','mouthw','lipf'].some(k=>v[k]);if(!any)return null;const N=176,w=N,h=Math.max(8,Math.round(N*M.H/M.W)),D=new Float32Array(w*h*4),k=M.k,P=(i)=>[f.pts[i*3]*k-M.X,f.pts[i*3+1]*k-M.Y],top=P(10),chin=P(152),lf=P(234),rt=P(454),c=[(top[0]+chin[0]+lf[0]+rt[0])/4,(top[1]+chin[1]+lf[1]+rt[1])/4],ax=[rt[0]-lf[0],rt[1]-lf[1]],hw=Math.hypot(ax[0],ax[1])/2,ux=ax[0]/hw/2,uy=ax[1]/hw/2,vx=-uy,vy=ux,hh=Math.max(hw,Math.abs((chin[0]-top[0])*vx+(chin[1]-top[1])*vy)/2),
  L=(p)=>[((p[0]-c[0])*ux+(p[1]-c[1])*uy)/hw,((p[0]-c[0])*vx+(p[1]-c[1])*vy)/hw],sm=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},H0=hh/hw,eyes=EYES.map(q=>{const a=L(P(q[0])),b=L(P(q[8])),u=L(P(q[12])),l=L(P(q[4]));return {c:[(a[0]+b[0]+u[0]+l[0])/4,(a[1]+b[1]+u[1]+l[1])/4],w:Math.hypot(a[0]-b[0],a[1]-b[1])}}),tip=L(P(4)),nz=L([(P(129)[0]+P(358)[0])/2,(P(129)[1]+P(358)[1])/2]),nw=Math.hypot(P(129)[0]-P(358)[0],P(129)[1]-P(358)[1])/hw/2,mo=L([(P(13)[0]+P(14)[0])/2,(P(13)[1]+P(14)[1])/2]),m1=L(P(61)),m2=L(P(291)),mw=Math.abs(m2[0]-m1[0])/2,G=(dx,dy,r)=>Math.exp(-(dx*dx+dy*dy)/(2*r*r)),
  A={fw:v.fw/100*.23,jaw:v.jaw/100*.27,chin:v.chin/100*.3,brow:v.brow/100*.3,eye:v.eye/100*.36,eyed:v.eyed/100*.12,nose:v.nose/100*.5,smile:v.smile/100*.17,mouthw:v.mouthw/100*.4,lipf:v.lipf/100*.7};
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const q=L([(x+.5)/w*M.W,(y+.5)/h*M.H]),a=q[0],b=q[1];let du=0,dv=0;const au=Math.abs(a),out=1-sm(1,2.15,au),up=1-sm(H0*1.02,H0*1.5,Math.abs(b));
    // only the outline moves, eyes and nose stay as they are
    if(A.fw)du+=a*A.fw*sm(.42,.98,au)*out*up;if(A.jaw)du+=a*A.jaw*sm(.12,H0*.62,b)*sm(.16,.75,au)*out*(1-sm(H0,H0*1.45,b));if(A.chin)dv-=A.chin*sm(mo[1]+.08,H0*1.02,b)*(1-sm(H0*1.05,H0*1.6,b))*(1-sm(.35,1.05,au));if(A.brow)dv+=A.brow*sm(-H0*.36,-H0*.98,b)*(1-sm(-H0*1.05,-H0*1.7,b))*(1-sm(.5,1.25,au));
    for(const e of eyes){if(A.eye){const t=G(a-e.c[0],b-e.c[1],e.w*.62),s=1-1/(1+A.eye);du-=(a-e.c[0])*s*t;dv-=(b-e.c[1])*s*t}if(A.eyed)du-=Math.sign(e.c[0]-tip[0]*.5)*A.eyed*G(a-e.c[0],b-e.c[1],e.w*.75)}
    if(A.nose){const t=G((a-nz[0])*1.05,(b-nz[1])*.72,nw*1.25);du-=(a-nz[0])*A.nose*t}
    if(A.smile)for(const e of [m1,m2]){const t=G(a-e[0],b-e[1],mw*.62),d=Math.sign(e[0]-mo[0]);dv+=A.smile*t;du-=d*A.smile*.42*t}
    if(A.mouthw){const t=G((a-mo[0])*.8,b-mo[1],mw*1.05);du-=(a-mo[0])*A.mouthw*t}if(A.lipf){const t=G((a-mo[0])*.62,(b-mo[1])*1.15,mw*.62);dv-=(b-mo[1])*A.lipf*t}
    const i=(y*w+x)*4;D[i]=(du*ux+dv*vx)*hw;D[i+1]=(du*uy+dv*vy)*hw}
  return {data:D,w,h,ch:4}}
const F_FACE=`uniform float R,smooth_,pores,tone,shine,spots,bagk,eyek,irisk,teeth,lipk,blush,browk,bend_,film,lipl;uniform vec3 av,lipc,blushc;uniform float hd;
void main(){vec2 p=P;if(bend_>.5)p+=mv(p).xy;vec4 s0=src(p);vec3 c=s0.rgb;vec4 a=ma(p),b=mb(p);float al=s0.a;float m=a.r;
 if(film>.5){O=vec4(mix(c,film<1.5?vec3(1.,.2,.3):vec3(.2,.6,1.),(film<1.5?m:max(max(a.g,a.b),max(a.a,b.r)))*.6),al);return;}
 vec3 sm=soft(p).rgb,wd=wide(p).rgb,fine=c-sm;
 if(m>.004&&(smooth_>0.||spots>0.)){vec3 acc=c;float tot=1.;float sg=.05+.13*smooth_;float n=hd>.5?110.:56.;for(float i=1.;i<=n;i++){float r=sqrt(i/n)*R,t=i*2.39996323;vec2 q=p+r*vec2(cos(t),sin(t));vec3 z=softL(q,0.).rgb;vec3 d=z-sm;float w=exp(-dot(d,d)/(2.*sg*sg))*(.15+ma(q).r)*(1.-.5*i/n);acc+=z*w;tot+=w;}
  vec3 big=acc/tot;
  // spots: small places darker or redder than what lies around them
  if(spots>0.){float dk=lum(wd)-lum(sm),rd=(sm.r-sm.g)-(wd.r-wd.g);float k=max(smoothstep(.018,.075,dk),smoothstep(.02,.075,rd))*smoothstep(.35,.8,m)*spots;vec3 fix=wd+fine*.8;c=mix(c,fix,k);sm=mix(sm,wd,k);big=mix(big,wd,k*.85);}
  vec3 res=big+fine*mix(.25,1.15,pores)+(sm-big)*.12;c=mix(c,res,clamp(smooth_*1.15,0.,1.)*m);}
 if(tone>0.){float l=lum(c),la=max(lum(av),.05);vec3 t=av*(l/la);c=mix(c,mix(c,t,.62),tone*m*(1.-smoothstep(.75,1.,l)));}
 if(shine>0.){float l=lum(sm),lim=max(lum(wd)*.97,lum(av)*1.12);float k=smoothstep(.0,.16,l-lim)*shine*m;c=mix(c,c*(lim+.02)/max(l,.02)*mix(vec3(1),av/max(lum(av),.05),.35),k*.85);}
 if(bagk>0.){float l=lum(sm),t=lum(av)*.97;vec3 lift=c+max(0.,t-l)*vec3(1.02,1.,.96)*.8;lift=mix(lift,av*(lum(lift)/max(lum(av),.05)),.4);c=mix(c,lift,a.g*bagk);}
 if(blush>0.){vec3 t=blushc*(.35+.75*lum(c)/max(lum(blushc),.1));c=mix(c,mix(c*blushc*1.35,t,.5),b.b*blush*.42);}
 if(browk>0.){c=mix(c,c*c*.8+c*.12,b.a*browk*(1.-smoothstep(.25,.75,lum(c)))*.8);}
 float white=clamp(b.r-b.g,0.,1.);if(eyek>0.){float l=lum(c);vec3 w=mix(c,vec3(l),.5*eyek);w=1.-(1.-w)*(1.-w*.42*eyek);c=mix(c,w,white*smoothstep(.12,.4,l));}
 if(irisk>0.){vec3 d=c-sm;vec3 w=c+d*1.6*irisk;float l=lum(w);w=mix(vec3(l),w,1.+.75*irisk);w=w*(1.+.55*irisk*smoothstep(.05,.3,l));c=mix(c,w,b.g);}
 if(teeth>0.){float l=lum(c),mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),st=(mx-mn)/max(mx,.01);float red=(c.r-c.g)/max(c.r,.01);float k=a.b*smoothstep(.16,.42,l)*(1.-smoothstep(.2,.42,red))*(1.-smoothstep(.5,.75,st));vec3 w=mix(c,vec3(l)*vec3(1.01,1.,.985),.8*teeth);w=1.-(1.-w)*(1.-w*.32*teeth);c=mix(c,w,k);}
 if(lipk>0.){float l=lum(c);float r=clamp(l/lipl,0.,2.2);vec3 z=lipc*pow(r,1.15);/* the shine on them stays */z=mix(z,vec3(1),.42*smoothstep(1.25,1.9,r));c=mix(c,z,a.a*lipk*.86);}
 O=vec4(clamp(c,0.,1.),al);}`;

/* ================= the window ================= */
const R=(k,l,min,max,d,o)=>Object.assign({t:'range',k,l,min,max,d},o||{}),B=(k,l,tip)=>R(k,l,-100,100,0,{tip});
const TABS={skin:[{t:'cards',k:'look',d:'natural',n:4,o:[['none','None','ban'],['natural','Natural','smile'],['studio','Studio','aperture'],['glam','Glamour','sparkles']]},R('smooth','Smooth skin',0,100,38),R('pores','Keep the texture',0,100,55,{tip:'Fine pores stay, so that skin still looks like skin'}),R('spots','Remove spots',0,100,40),R('tone','Even color',0,100,20),R('shine','Less shine',0,100,25),R('bags','Under the eyes',0,100,35,{tip:'Lightens dark rings'}),{t:'head',l:'Make-up'},R('blush','Blush',0,100,0),{t:'color',k:'blushc',l:'Color of the blush',d:'#e0607a',show:v=>v.blush>0},{t:'check',k:'film',l:'Show where the skin is',d:false}],
 eyes:[R('eyes','Whiter eyes',0,100,30),R('iris','Brighter iris',0,100,30),R('brow_','Darker eyebrows',0,100,0),{t:'head',l:'Shape'},B('eye','Size of the eyes'),B('eyed','Distance between them')],
 mouth:[R('teeth','Whiter teeth',0,100,35),R('lips','Lipstick',0,100,0),{t:'color',k:'lipc',l:'Color of the lips',d:'#c4364f',show:v=>v.lips>0},{t:'head',l:'Shape'},B('smile','Smile'),B('mouthw','Width of the mouth'),B('lipf','Fuller lips')],
 shape:[B('fw','Narrower face'),B('jaw','Narrower jaw'),B('chin','Longer chin'),B('brow','Higher forehead'),B('nose','Width of the nose')]};
const LOOK={none:{smooth:0,spots:0,tone:0,shine:0,bags:0,blush:0,eyes:0,iris:0,brow_:0,teeth:0,lips:0},natural:{smooth:38,pores:55,spots:40,tone:20,shine:25,bags:35,blush:0,eyes:30,iris:30,brow_:0,teeth:35,lips:0},studio:{smooth:60,pores:45,spots:70,tone:40,shine:50,bags:60,blush:12,eyes:50,iris:50,brow_:20,teeth:55,lips:20,lipc:'#b4555f'},glam:{smooth:85,pores:30,spots:85,tone:55,shine:55,bags:80,blush:45,eyes:70,iris:75,brow_:40,teeth:75,lips:62,lipc:'#b32742'}};
const rgb=(h)=>{const c=C().hexToRgb(h);return [c.r/255,c.g/255,c.b/255]};
/* All chosen faces of a picture that is k times the size the faces were found at. */
function render(src,F,on,v,k,live,cache){const out=C().cloneCanvas(src),og=out.getContext('2d');F.forEach((f,i)=>{if(!on[i])return;const key=i+'@'+k+'x'+src.width;let M=cache.get(key);if(M===undefined){M=maps(f,k,src);cache.set(key,M)}if(!M)return;const c=mk(M.W,M.H);c.getContext('2d').drawImage(out,-M.X,-M.Y);const D=bend(f,M,v),q=(x)=>v[x]/100;
    const soft=GL().blur(c,Math.max(.7,M.fw*.0075)),wide=GL().blur(c,Math.max(2,M.fw*.045)),r=GL().run(F_FACE,{tex:{src:c,ma:M.m1,mb:M.m2,soft,wide,mv:D||{data:new Float32Array(4),w:1,h:1,ch:4}},w:M.W,h:M.H,lim:Math.max(M.W,M.H)<=GL().max?undefined:GL().max,pad:Math.ceil(M.fw*.3),u:{R:M.fw*.055,smooth_:q('smooth'),pores:q('pores'),tone:q('tone'),shine:q('shine'),spots:q('spots'),bagk:q('bags')*.85,eyek:q('eyes'),irisk:q('iris'),teeth:q('teeth'),lipk:q('lips'),blush:q('blush'),browk:q('brow_'),bend_:D?1:0,film:live&&v.film?1:0,lipl:M.lipL,av:M.av,lipc:rgb(v.lipc),blushc:rgb(v.blushc),hd:live?0:1}});og.clearRect(M.X,M.Y,M.W,M.H);og.drawImage(r,M.X,M.Y)});return out}
async function open(){const L=LAB().photo('Portrait');if(!L)return;if(!GL().ok()){C().toast('This needs WebGL, which is switched off in this browser',5000);return}const src=C().cloneCanvas(L.canvas),x0=L.x||0,y0=L.y||0,F=await AI().busy('Looking for faces',(say)=>find(src,say));if(!F||!C().findItem(L.id))return;if(!F.length){C().toast('There is no face to be found in this picture. Portrait works on photos of people',5000);return}
  const v={};for(const t in TABS)for(const f of TABS[t])if(f.k)v[f.k]=f.d;const on=F.map(()=>true),cache=new Map();let hover=-1;
  LAB().open({title:'Portrait',icon:'scan-face',sub:F.length>1?F.length+' faces':'AI',src,v,tabs:[['skin','Skin','user-round'],['eyes','Eyes','eye'],['mouth','Mouth','smile'],['shape','Shape','scaling']],build(host,api,t){const spec=TABS[t].slice();if(F.length>1)spec.unshift({t:'note',l:'Click on a face in the picture to leave it out or take it in again.'});api.controls(host,spec);if(t==='skin')mark(api)},
    changed(k,api){if(k==='look'){for(const [a,b] of Object.entries(LOOK[api.v.look]))api.set(a,b);api.ctl.vis()}else if(k in LOOK.natural&&api.v.look!=='own'){api.v.look='own';mark(api)}},
    render:(v,c,live)=>render(c,F,on,v,c.width/src.width,live,cache),
    pick(ph,x,y,e,api){if(ph!=='down'||F.length<2)return false;const i=F.findIndex(f=>x>f.box[0]&&y>f.box[1]&&x<f.box[0]+f.box[2]&&y<f.box[1]+f.box[3]);if(i<0)return false;on[i]=!on[i];api.update()},
    hover(x,y,e,api,cv){if(F.length<2)return;const i=F.findIndex(f=>x>f.box[0]&&y>f.box[1]&&x<f.box[0]+f.box[2]&&y<f.box[1]+f.box[3]);cv.style.cursor=i<0?'':'pointer';if(i!==hover){hover=i;api.redraw()}},
    overlay(g,z){if(F.length<2)return;F.forEach((f,i)=>{if(on[i]&&i!==hover)return;const [x,y,w,h]=f.box.map(q=>q*z),l=Math.min(16,w*.25);g.lineWidth=2;g.strokeStyle=on[i]?'#fff':'#ff5a5a';g.beginPath();for(const [a,b,c,d] of [[x,y,1,1],[x+w,y,-1,1],[x,y+h,1,-1],[x+w,y+h,-1,-1]]){g.moveTo(a+c*l,b);g.lineTo(a,b);g.lineTo(a,b+d*l)}g.stroke()})},
    apply(r,api){LAB().put(L,x0,y0,r,'Portrait',api.where)}})}
const mark=(api)=>{const r=api.ctl&&api.ctl.el('look');if(r)r.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===api.v.look))};
(window.SupPhotoMenu=window.SupPhotoMenu||[]).unshift({label:'Portrait…',ai:true,needs:'face',fn:open});
window.SupFace={find,OVAL,EYES,LIPS};window.SupPortrait={open,render,TABS};
})();
