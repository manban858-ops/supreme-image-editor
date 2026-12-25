/* Supreme text shapes: Warp Text like Photoshop's (arc, bulge, flag, fish…), and text that follows a circle, a line you draw or a shape.
   The text itself stays text: L.textSpec keeps
     warp:{style, bend, h, v, dir}   bend / horizontal / vertical distortion in percent, dir 'h' or 'v'
     path:{kind:'circle', r, start, inside}  or  {kind:'line', pts:[[x,y]…], closed, start, flip}   lengths in the text's own units
   and every change draws it again from the letters, so it never gets softer.
   map(o,l)    → {f(x,y)} takes a point of the straight text to its place in the bent one (null = straight); caret and clicks use it too
   render(…)   → the finished picture. Exposes window.SupTextWarp. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI,T=()=>window.SupText;
const $=(s)=>document.querySelector(s),ico=(n)=>{try{return window.ico(n)}catch(e){return ''}},toast=(m)=>{try{C().toast(m)}catch(e){}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),PI=Math.PI,r1=(v)=>Math.round(v*10)/10,sq=(u)=>Math.min(1.4,u*u),par=(u)=>1-sq(u); // (ink that reaches past the box goes on gently)

/* ================= the shapes =================
   (u,v): place in the text's box, -1…1 with v pointing down. b: bend, -1…1. w,h: half the box. Result: distance from the middle of the box. */
const SHAPES=[
 ['arc','Arc',(u,v,b,w,h)=>{let R=w/(b*PI/2);if(Math.abs(R)<1.5*h)R=Math.sign(R)*1.5*h;const a=u*w/R,r=R-v*h;return [r*Math.sin(a),R-r*Math.cos(a)]}],
 ['arcLower','Arc Lower',(u,v,b,w,h)=>[u*w,v*h+b*1.4*h*(v+1)/2*par(u)]],
 ['arcUpper','Arc Upper',(u,v,b,w,h)=>[u*w,v*h-b*1.4*h*(1-v)/2*par(u)]],
 ['arch','Arch',(u,v,b,w,h)=>[u*w,v*h-b*1.7*h*(par(u)-0.6)]],
 ['bulge','Bulge',(u,v,b,w,h)=>[u*w,v*h*(1+b*(b>0?1.25:0.82)*par(u))]],
 ['shellLower','Shell Lower',(u,v,b,w,h)=>{const t=(v+1)/2;return [u*w*(1+(b>0?0.45:0.4)*b*(t-0.3)),v*h+b*1.3*h*t*par(u)]}],
 ['shellUpper','Shell Upper',(u,v,b,w,h)=>{const t=(1-v)/2;return [u*w*(1+(b>0?0.45:0.4)*b*(t-0.3)),v*h-b*1.3*h*t*par(u)]}],
 ['flag','Flag',(u,v,b,w,h)=>[u*w,v*h-b*0.8*h*Math.sin(PI*u)]],
 ['wave','Wave',(u,v,b,w,h)=>[u*w,v*h-b*0.85*h*Math.sin(PI*u)*(1-0.8*v*v)]],
 ['fish','Fish',(u,v,b,w,h)=>[u*w,v*h*(1+0.62*Math.abs(b)*Math.sin(PI*0.95*((b<0?-u:u)+1)))]],
 ['rise','Rise',(u,v,b,w,h)=>[u*w,v*h-b*1.4*h*Math.sin(PI/2*u)]],
 ['fisheye','Fisheye',(u,v,b,w,h)=>{const q=1-Math.min(1,Math.hypot(u,v)),k=1+b*(b>0?1.15:0.8)*q*q;return [u*w*k,v*h*k]}],
 ['inflate','Inflate',(u,v,b,w,h)=>[u*(w+b*0.55*h*par(v)),v*h*(1+b*(b>0?1:0.75)*par(u))]],
 ['squeeze','Squeeze',(u,v,b,w,h)=>[u*(w-b*Math.min(0.6*w,0.9*h)*par(v)),v*h*(1+b*0.7*par(u))]],
 ['twist','Twist',(u,v,b,w,h)=>{const x=u*w,y=v*h,q=1-Math.min(1,Math.hypot(x,y)/Math.max(w,h)),a=b*PI*0.75*q*q,c=Math.cos(a),s=Math.sin(a);return [c*x-s*y,s*x+c*y]}],
];
const BY=Object.create(null);for(const q of SHAPES)BY[q[0]]=q;
const warped=(p)=>!!(p&&BY[p.style]&&(+p.bend||+p.h||+p.v)),isBent=(o)=>!!(o&&(o.path||warped(o.warp)));
function shapeFn(p,w,h){
  const f=BY[p.style][2],b=clamp((+p.bend||0)/100,-1,1),B=Math.abs(b)<1e-3?0:b,H=clamp((+p.h||0)/100,-1,1)*0.8,V=clamp((+p.v||0)/100,-1,1)*0.8,side=p.dir==='v';
  return (u,v)=>{
    if(H){v*=1+H*clamp(u,-1.2,1.2);u+=H/2*(sq(u)-1)}if(V){u*=1+V*clamp(v,-1.2,1.2);v+=V/2*(sq(v)-1)} // seen at an angle: one side larger, and stretched
    if(!B)return [u*w,v*h];if(!side)return f(u,v,B,w,h);const q=f(v,u,B,h,w);return [q[1],q[0]]};
}
/* ================= lines to follow ================= */
function lineOf(p){ // a drawn line with its running length
  const P=p.pts.map(q=>[+q[0],+q[1]]);if(p.closed&&P.length>2&&Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])>0.01)P.push(P[0].slice());if(p.flip)P.reverse();
  const D=[0];for(let i=1;i<P.length;i++)D.push(D[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const L=D[D.length-1]||1;
  const at=(s)=>{if(p.closed)s=((s%L)+L)%L;let a=0,b=P.length-1;if(s<=0){a=0;b=1}else if(s>=L){a=P.length-2;b=P.length-1}else{while(b-a>1){const m=(a+b)>>1;if(D[m]<=s)a=m;else b=m}}const d=D[b]-D[a]||1e-9,t=(s-D[a])/d;return [P[a][0]+(P[b][0]-P[a][0])*t,P[a][1]+(P[b][1]-P[a][1])*t]};
  return {at,L};
}
// at(x,y,w): the place of a letter whose middle is at x, y below the baseline, w wide → [x, y, turn]
function pathOf(o){
  const p=o.path;
  if(p.kind==='circle'){const R=(p.inside?-1:1)*Math.max(1,+p.r||100),t0=(+p.start||0)*PI/180;
    return {at:(x,y)=>{const q=R-y,t=x/(Math.abs(q)<Math.abs(R)*0.15?R*0.15:q)+t0;return [q*Math.sin(t),R-q*Math.cos(t),t]}}}
  const l=lineOf(p),s0=(+p.start||0)/100*l.L+(o.align==='center'?l.L/2:o.align==='right'?l.L:0);
  return {at:(x,y,w)=>{const s=x+s0,d=Math.max(0.5,(w||o.size*0.3)/2),a=l.at(s-d),b=l.at(s+d),m=l.at(s),t=Math.atan2(b[1]-a[1],b[0]-a[0]);return [m[0]-Math.sin(t)*y,m[1]+Math.cos(t)*y,t]},len:l.L};
}
function map(o,l){
  if(o.path&&(o.path.kind==='circle'||(o.path.pts&&o.path.pts.length>1))){const q=pathOf(o);return {kind:'path',at:q.at,f:(x,y)=>q.at(x,y)}}
  if(!warped(o.warp)||!o.str.trim())return null;
  const w=Math.max(0.5,(l.x1-l.x0)/2),h=Math.max(0.5,(l.bottom-l.top)/2),cx=(l.x0+l.x1)/2,cy=(l.top+l.bottom)/2,f=shapeFn(o.warp,w,h);
  return {kind:'warp',f:(x,y)=>{const q=f((x-cx)/w,(y-cy)/h);return [q[0]+cx,q[1]+cy]}};
}
// the outline of a box of the straight text, bent: points along its four sides
function strip(B,x0,y0,x1,y1){const P=[],n=Math.max(2,Math.min(80,Math.ceil(Math.abs(x1-x0)/Math.max(2,Math.abs(y1-y0)*0.2)))),m=B.kind==='warp'?6:1;
  for(let i=0;i<=n;i++)P.push(B.f(x0+(x1-x0)*i/n,y0));for(let i=1;i<=m;i++)P.push(B.f(x1,y0+(y1-y0)*i/m));for(let i=n-1;i>=0;i--)P.push(B.f(x0+(x1-x0)*i/n,y1));for(let i=m-1;i>0;i--)P.push(B.f(x0,y0+(y1-y0)*i/m));return P}
function inside(P,x,y,m){let c=false,d=1e9;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])c=!c;const vx=b[0]-a[0],vy=b[1]-a[1],t=clamp(((x-a[0])*vx+(y-a[1])*vy)/(vx*vx+vy*vy||1),0,1);d=Math.min(d,Math.hypot(a[0]+vx*t-x,a[1]+vy*t-y))}return c||d<=(m||0)}

/* ================= drawing =================
   Bent letters: the straight text is drawn large, then every small tile of it is put in its place, sampling the large picture. */
function tiles(src,X,Y,nx,ny,D,dw,dh,bias){ // src: [{d,w,h}] pictures, each half as large as the one before
  const W0=src[0].w,H0=src[0].h,E=0.004;
  // tiles without any ink are left out
  const ink=new Uint8Array(nx*ny);{const s=new Uint32Array(src[0].d.buffer),cw=W0/nx,ch=H0/ny;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x0=Math.max(0,Math.floor(i*cw)-2),x1=Math.min(W0,Math.ceil((i+1)*cw)+2),y0=Math.max(0,Math.floor(j*ch)-2),y1=Math.min(H0,Math.ceil((j+1)*ch)+2);out:for(let y=y0;y<y1;y++)for(let x=x0,p=y*W0+x0;x<x1;x++,p++)if(s[p]>>>24){ink[j*nx+i]=1;break out}}}
  const tri=(q,x0,y0,u0,v0,x1,y1,u1,v1,x2,y2,u2,v2)=>{
    const det=(x1-x0)*(y2-y0)-(x2-x0)*(y1-y0);if(Math.abs(det)<1e-9)return;const s=q.d,sw=q.w,sh=q.h,w4=sw*4;
    const ux=((u1-u0)*(y2-y0)-(u2-u0)*(y1-y0))/det,uy=((u2-u0)*(x1-x0)-(u1-u0)*(x2-x0))/det,vx=((v1-v0)*(y2-y0)-(v2-v0)*(y1-y0))/det,vy=((v2-v0)*(x1-x0)-(v1-v0)*(x2-x0))/det;
    const ya=Math.max(0,Math.ceil(Math.min(y0,y1,y2)-0.5-E)),yb=Math.min(dh-1,Math.floor(Math.max(y0,y1,y2)-0.5+E));
    for(let y=ya;y<=yb;y++){const py=y+0.5;let a=1e9,b=-1e9;
      for(let e=0;e<3;e++){const ax=e===0?x0:e===1?x1:x2,ay=e===0?y0:e===1?y1:y2,bx=e===0?x1:e===1?x2:x0,by=e===0?y1:e===1?y2:y0;if((py<ay-E&&py<by-E)||(py>ay+E&&py>by+E))continue;const dy=by-ay;
        if(Math.abs(dy)<1e-9){if(ax<a)a=ax;if(bx<a)a=bx;if(ax>b)b=ax;if(bx>b)b=bx}else{const x=ax+(bx-ax)*clamp((py-ay)/dy,0,1);if(x<a)a=x;if(x>b)b=x}}
      const xa=Math.max(0,Math.ceil(a-0.5-E)),xb=Math.min(dw-1,Math.floor(b-0.5+E));let u=u0+(xa+0.5-x0)*ux+(py-y0)*uy-0.5,v=v0+(xa+0.5-x0)*vx+(py-y0)*vy-0.5,p=(y*dw+xa)*4;
      for(let x=xa;x<=xb;x++,p+=4,u+=ux,v+=vx){
        if(u<0||v<0||u>=sw-1||v>=sh-1)continue;const i=u|0,j=v|0,o=(j*sw+i)*4,o2=o+w4,a0=s[o+3],a1=s[o+7],a2=s[o2+3],a3=s[o2+7];if((a0|a1|a2|a3)===0)continue;
        const fu=u-i,fv=v-j,k0=(1-fu)*(1-fv)*a0,k1=fu*(1-fv)*a1,k2=(1-fu)*fv*a2,k3=fu*fv*a3,A=k0+k1+k2+k3;if(A<0.5)continue;const k=1/A;
        D[p]=(s[o]*k0+s[o+4]*k1+s[o2]*k2+s[o2+4]*k3)*k;D[p+1]=(s[o+1]*k0+s[o+5]*k1+s[o2+1]*k2+s[o2+5]*k3)*k;D[p+2]=(s[o+2]*k0+s[o+6]*k1+s[o2+2]*k2+s[o2+6]*k3)*k;D[p+3]=A}}};
  const n1=nx+1,cw=W0/nx,ch=H0/ny;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){if(!ink[j*nx+i])continue;const a=j*n1+i,b=a+1,c=a+n1,d=c+1;
    // squeezed tiles read from a smaller copy, or thin strokes would break up
    const q0=Math.max(1e-6,Math.min(Math.hypot(X[b]-X[a],Y[b]-Y[a])/cw,Math.hypot(X[c]-X[a],Y[c]-Y[a])/ch)),L=Math.min(src.length-1,Math.max(0,Math.floor(Math.log2(1/q0)+bias))),q=src[L],f=q.w/W0,g=q.h/H0,u0=i*cw*f,u1=(i+1)*cw*f,v0=j*ch*g,v1=(j+1)*ch*g;
    tri(q,X[a],Y[a],u0,v0,X[b],Y[b],u1,v0,X[c],Y[c],u0,v1);tri(q,X[d],Y[d],u1,v1,X[c],Y[c],u0,v1,X[b],Y[b],u1,v0)}
}
const LIM=12000;
/* o: description, l: layout, B: map, m: stretch and slant of the letters, fx,fy: the part of a pixel the anchor stands at.
   E: what the text engine lends ({paint, inkBox, meas, fontOf}). quick: while a slider or the mouse moves. */
function render(o,l,B,m,fx,fy,E,quick){return B.kind==='path'?renderPath(o,l,B,m,fx,fy,E):renderWarp(o,l,B,m,fx,fy,E,quick)}
function renderWarp(o,l,B,m,fx,fy,E,quick){
  const z=Math.max(0.01,Math.hypot(m[0],m[1])),zy=Math.max(0.01,Math.hypot(m[2],m[3])),b=E.inkBox(l,o),pad=2/Math.min(z,zy),bx=b[0]-pad,by=b[1]-pad,W=b[2]-b[0]+2*pad,H=b[3]-b[1]+2*pad;
  const nx=clamp(Math.ceil(W*z/10),6,220),ny=clamp(Math.ceil(H*zy/10),6,140),n=(nx+1)*(ny+1),X=new Float64Array(n),Y=new Float64Array(n);let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
  for(let j=0,k=0;j<=ny;j++)for(let i=0;i<=nx;i++,k++){const p=B.f(bx+W*i/nx,by+H*j/ny),x=m[0]*p[0]+m[2]*p[1]+fx,y=m[1]*p[0]+m[3]*p[1]+fy;X[k]=x;Y[k]=y;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  x0=Math.floor(x0)-2;y0=Math.floor(y0)-2;let w=Math.ceil(x1)+2-x0,h=Math.ceil(y1)+2-y0;if(w>LIM)w=LIM;if(h>LIM)h=LIM;if(w*h>6e7)h=Math.max(1,Math.floor(6e7/w));
  // how much the shape enlarges the letters at most: that is how large they have to be drawn
  const st=[];for(let j=0;j<ny;j+=Math.max(1,ny>>4))for(let i=0;i<nx;i+=Math.max(1,nx>>4)){const a=j*(nx+1)+i;st.push(Math.max(Math.hypot(X[a+1]-X[a],Y[a+1]-Y[a])/(W/nx),Math.hypot(X[a+nx+1]-X[a],Y[a+nx+1]-Y[a])/(H/ny)))}st.sort((a,b)=>a-b);
  const d=quick||w*h>9e6?1:2;let q=st[Math.floor(st.length*0.97)]*d;q=Math.max(0.05,Math.min(q,LIM/W,LIM/H,Math.sqrt((quick?6e6:2.6e7)/(W*H))));
  const sw=Math.max(2,Math.ceil(W*q)),sh=Math.max(2,Math.ceil(H*q)),A=C().mkCanvas(sw,sh),g=A.getContext('2d',{willReadFrequently:true});g.setTransform(sw/W,0,0,sh/H,-bx*sw/W,-by*sh/H);E.paint(g,l,o);
  const src=[{d:g.getImageData(0,0,sw,sh).data,w:sw,h:sh}];let last=A;for(let i=0;i<4&&last.width>40&&last.height>16;i++){const c=C().mkCanvas(Math.ceil(last.width/2),Math.ceil(last.height/2)),k=c.getContext('2d',{willReadFrequently:true});k.imageSmoothingQuality='medium';k.drawImage(last,0,0,c.width,c.height);src.push({d:k.getImageData(0,0,c.width,c.height).data,w:c.width,h:c.height});last=c}
  for(let k=0;k<n;k++){X[k]=(X[k]-x0)*d;Y[k]=(Y[k]-y0)*d}
  const out=C().mkCanvas(w*d,h*d),og=out.getContext('2d',{willReadFrequently:true}),im=og.createImageData(w*d,h*d);tiles(src,X,Y,nx,ny,im.data,w*d,h*d,d>1?-0.6:0.3);og.putImageData(im,0,0);let c=out;
  if(d>1){c=C().mkCanvas(w,h);const k=c.getContext('2d');k.imageSmoothingQuality='medium';k.drawImage(out,0,0,w,h)}
  return {c,x0,y0,ax:fx-x0,ay:fy-y0};
}
// letters that belong together: a letter with its accents; whole words where letters are joined (Arabic…)
const seg=window.Intl&&Intl.Segmenter?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
function clusters(t){if(/[\u0600-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/.test(t))return t.match(/\s+|\S+/g)||[];return seg?[...seg.segment(t)].map(q=>q.segment):[...t]}
function letters(l,o,E){const out=[];for(const ln of l.lines){
    for(const q of ln.q){let i=0;const s=Object.assign({},q.s),g=q.gap||0;for(const c of clusters(q.t)){const a=E.meas(q.t.slice(0,i),q.s).w+g*i,b=E.meas(q.t.slice(0,i+c.length),q.s).w+g*(i+c.length),w=b-a,x=ln.rtl?q.x+q.w-b:q.x+a;i+=c.length;if(c.trim())out.push({t:c,s,x:x+w/2,w,y:ln.y-(q.s.baseline||0),rtl:ln.rtl})}}
    if(ln.hyAt){const w=E.meas('-',ln.hyAt.s).w;out.push({t:'-',s:ln.hyAt.s,x:ln.hyAt.x+w/2,w,y:ln.y})}}return out}
function renderPath(o,l,B,m,fx,fy,E){
  const G=letters(l,o,E),sw=(o.stroke||0)/2;let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const add=(x,y)=>{const X=m[0]*x+m[2]*y+fx,Y=m[1]*x+m[3]*y+fy;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y};
  for(const q of G){const p=q.p=B.at(q.x,q.y,q.w),k=E.meas(q.t,Object.assign({},q.s,{tracking:0})),c=Math.cos(p[2]),s=Math.sin(p[2]);for(const [x,y] of [[-q.w/2-k.l-sw,-k.a-sw],[-q.w/2+Math.max(k.r,q.w)+sw,-k.a-sw],[-q.w/2-k.l-sw,k.d+sw],[-q.w/2+Math.max(k.r,q.w)+sw,k.d+sw]])add(p[0]+c*x-s*y,p[1]+s*x+c*y)}
  const bars=[];for(const ln of l.lines)for(const q of ln.q){if((!q.s.underline&&!q.s.strike)||!q.t.trim())continue;const h=Math.max(0.5,q.s.size*0.06),w=q.i1>ln.end?Math.max(0,q.w-E.meas(q.t.slice(Math.max(0,ln.end-q.i0)),q.s).w):q.w;for(const dy of [q.s.underline?0.14:null,q.s.strike?-0.27:null]){if(dy==null)continue;const y=ln.y-(q.s.baseline||0)+dy*q.s.size,P=[],k=Math.max(2,Math.ceil(w/Math.max(1,q.s.size*0.12)));for(let i=0;i<=k;i++){const p=B.at(q.x+w*i/k,y,q.s.size*0.2);P.push(p);add(p[0]-h,p[1]-h);add(p[0]+h,p[1]+h)}bars.push({P,h,c:q.s.color})}}
  let bg=null;if(o.bg&&o.str.trim()){const p=o.size*0.15;bg=strip(B,l.x0-p,l.top-p,l.x1+p,l.bottom+p);bg.forEach(q=>add(q[0],q[1]))}
  if(x1<x0){add(0,-o.size*0.8);add(1,0)}
  x0=Math.floor(x0)-2;y0=Math.floor(y0)-2;let w=Math.ceil(x1)+2-x0,h=Math.ceil(y1)+2-y0;w=clamp(w,1,LIM);h=clamp(h,1,LIM);if(w*h>9e7)h=Math.max(1,Math.floor(9e7/w));
  const c=C().mkCanvas(w,h),g=c.getContext('2d'),base=()=>g.setTransform(m[0],m[1],m[2],m[3],fx-x0,fy-y0);g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';try{g.textRendering='geometricPrecision'}catch(e){}
  if(bg){base();g.fillStyle=o.bg;g.beginPath();bg.forEach((q,i)=>i?g.lineTo(q[0],q[1]):g.moveTo(q[0],q[1]));g.closePath();g.fill()}
  const each=(stroke)=>{for(const q of G){base();g.transform(Math.cos(q.p[2]),Math.sin(q.p[2]),-Math.sin(q.p[2]),Math.cos(q.p[2]),q.p[0],q.p[1]);g.font=E.fontOf(q.s);try{g.direction=q.rtl?'rtl':'ltr'}catch(e){}if(stroke)g.strokeText(q.t,-q.w/2,0);else{g.fillStyle=q.s.color;g.fillText(q.t,-q.w/2,0)}}};
  if(o.stroke>0){g.lineWidth=o.stroke;g.strokeStyle=o.strokeColor||'#000000';each(true)}each(false);
  base();for(const q of bars){g.strokeStyle=q.c;g.lineWidth=q.h;g.lineCap='butt';g.beginPath();q.P.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke()}
  return {c,x0,y0,ax:fx-x0,ay:fy-y0};
}
// the line grows with the text
function scaled(p,k){if(!p)return p;const q=Object.assign({},p);if(q.r)q.r=Math.round(q.r*k*100)/100;if(q.pts)q.pts=q.pts.map(v=>[Math.round(v[0]*k*100)/100,Math.round(v[1]*k*100)/100]);return q}
// settings from a file: every value is checked
function clean(t){const n=(v,a,b,d)=>v!=null&&v!==''&&Number.isFinite(+v)?clamp(+v,a,b):d,o={};
  if(t.warp&&typeof t.warp==='object'&&BY[t.warp.style])o.warp={style:String(t.warp.style),bend:n(t.warp.bend,-100,100,0),h:n(t.warp.h,-100,100,0),v:n(t.warp.v,-100,100,0),dir:t.warp.dir==='v'?'v':'h'};
  const p=t.path;if(p&&typeof p==='object'){if(p.kind==='circle')o.path={kind:'circle',r:n(p.r,1,1e5,200),start:n(p.start,-360,360,0),inside:!!p.inside};
    else if(p.kind==='line'&&Array.isArray(p.pts)){const q=p.pts.slice(0,3000).filter(v=>Array.isArray(v)&&Number.isFinite(+v[0])&&Number.isFinite(+v[1])).map(v=>[clamp(+v[0],-1e6,1e6),clamp(+v[1],-1e6,1e6)]);if(q.length>1)o.path={kind:'line',pts:q,closed:!!p.closed,start:n(p.start,-100,100,0),flip:!!p.flip}}}
  return o}

/* ================= drawing the line to follow ================= */
let drawing=null; // {L, pts}
function startLine(){const L=target();drawing={L:L?L.id:null,pts:[]};if(S().tool!=='text')UI().setTool('text');toast('Drag on the picture to draw the line for the text');mark();cursor()}
function cursor(){const o=$('#overlayCanvasEl');if(o)o.style.cursor=drawing?'crosshair':''}
function stopLine(){if(!drawing)return false;drawing=null;cursor();try{C().drawOverlay()}catch(e){}drawPanel();return true}
const penTool={
  down(p){drawing.pts=[[p.x,p.y]];drawing.on=true},
  move(p){if(!drawing.on)return;const a=drawing.pts[drawing.pts.length-1],k=$('#overlayCanvasEl').getBoundingClientRect().width/S().docW;if(Math.hypot(p.x-a[0],p.y-a[1])*k>3)drawing.pts.push([p.x,p.y]);C().drawOverlay()},
  up(){const d=drawing;d.on=false;const k=$('#overlayCanvasEl').getBoundingClientRect().width/S().docW,len=d.pts.reduce((n,q,i)=>i?n+Math.hypot(q[0]-d.pts[i-1][0],q[1]-d.pts[i-1][1]):0,0);if(d.pts.length<3||len*k<24){d.pts=[];C().drawOverlay();return}
    drawing=null;cursor();follow(smooth(d.pts),false,d.L)},
};
// a hand-drawn line without the shaking, as evenly spaced points
function smooth(P){let q=P;for(let k=0;k<3;k++){const n=[q[0]];for(let i=1;i<q.length-1;i++)n.push([(q[i-1][0]+2*q[i][0]+q[i+1][0])/4,(q[i-1][1]+2*q[i][1]+q[i+1][1])/4]);n.push(q[q.length-1]);q=n}
  const l=lineOf({pts:q}),n=clamp(Math.ceil(l.L/Math.max(3,l.L/160)),12,400),R=[];for(let i=0;i<=n;i++)R.push(l.at(l.L*i/n));
  let z=R;for(let k=0;k<Math.max(3,Math.round(n/14));k++){const w=[z[0]];for(let i=1;i<z.length-1;i++)w.push([(z[i-1][0]+2*z[i][0]+z[i+1][0])/4,(z[i-1][1]+2*z[i][1]+z[i+1][1])/4]);w.push(z[z.length-1]);z=w}return z}
/* Puts the text on a line given in the document. Without a text layer a new one is started there. */
function follow(P,closed,id){
  const X=window.SupLayerXf,tx=T();let L=id&&C().findItem(id);if(!L||!L.textSpec)L=target();
  if(!L){const p0=P[0];tx.create(p0[0],p0[1],{align:'left',path:{kind:'line',pts:P.map(q=>[q[0]-p0[0],q[1]-p0[1]]),closed:!!closed,start:0}});return true}
  const live=tx.active()&&tx.state()&&S().activeId===L.id;mark();
  tx.moveTo(L,P[0][0],P[0][1],(o,toUnits)=>{o.path={kind:'line',pts:P.map(q=>toUnits(q[0]-P[0][0],q[1]-P[0][1])),closed:!!closed,start:0,flip:false};o.warp=undefined;delete o.warp;if(o.boxW>0){o.boxW=0;o.boxH=0}});
  C().render();if(!live)C().pushMerged('Text on a line',400);window.refreshLayersUI();drawPanel();return true;
}
// the outline of a vector shape as points; the nearest layer below the text that has one, or the selected one
function fromShape(){
  const A=target(),list=[];C().eachLeaf(null,L=>{if(L.vector&&L.vector.paths&&L.vector.paths.length&&L.visible!==false)list.push(L)});if(!list.length){toast('Draw a shape or a pen path first, then text can follow it');return}
  let sel=[];try{sel=window.SupMulti.selectedItems().filter(L=>L&&L.vector)}catch(e){}const L=sel[0]||list[list.length-1],P=L.vector.paths[L.vector.paths.length-1],p=P.pts,out=[];if(!p||p.length<2){toast('That shape has no line to follow');return}
  try{window.SupVector.settle(L)}catch(e){}
  const n=p.length,bez=(a,b)=>{const k=Math.max(4,Math.min(60,Math.ceil(Math.hypot(b.x-a.x,b.y-a.y)/6)));for(let i=0;i<k;i++){const t=i/k,u=1-t;out.push([u*u*u*a.x+3*u*u*t*a.ox+3*u*t*t*b.ix+t*t*t*b.x,u*u*u*a.y+3*u*u*t*a.oy+3*u*t*t*b.iy+t*t*t*b.y])}};
  for(let i=1;i<n;i++)bez(p[i-1],p[i]);if(P.closed)bez(p[n-1],p[0]);else out.push([p[n-1].x,p[n-1].y]);
  if(P.closed){ // start at the left, going over the top, so the words begin where you expect them
    let area=0;for(let i=0;i<out.length;i++){const a=out[i],b=out[(i+1)%out.length];area+=a[0]*b[1]-b[0]*a[1]}if(area<0)out.reverse();let k=0;out.forEach((q,i)=>{if(q[0]<out[k][0]-0.01)k=i});out.push(...out.splice(0,k))}
  follow(out.slice(0,3000),!!P.closed,A&&A.id);
}

/* ================= the panel ================= */
const target=()=>{const L=C().getActive();return L&&L.textSpec&&!C().isGroup(L)?L:null},nowOf=()=>{const L=target();return L?T().now(true):null};
let marked=0;const mark=()=>{try{T().keep()}catch(e){}};
function set(p,live){if(!target()){if(!live)toast('Select a text layer first');return}T().style(p,live)}
function change(p,live){const s=nowOf();if(!s)return;const w=Object.assign({style:'arc',bend:0,h:0,v:0,dir:'h'},s.warp,p),q={warp:w};if(s.path)q.path=null;set(q,live)}
function changePath(p,live){const s=nowOf();if(!s||!s.path)return;set({path:Object.assign({},s.path,p)},live)}
let panel=null;const LSK='supWarpPos';
window.addEventListener('supPanel',(e)=>{if(panel&&e.detail!=='twPanel')close()});
function icon(id,bend){ // a small picture of the shape, drawn with the shape itself
  const W=15,H=6.5,f=id==='none'?(u,v)=>[u*W,v*H]:shapeFn({style:id,bend:bend==null?55:bend},W,H),P=(a,b,c,d)=>{let s='';const n=a===c?8:18;for(let i=0;i<=n;i++){const q=f(a+(c-a)*i/n,b+(d-b)*i/n);s+=(i?'L':'M')+(q[0]+20).toFixed(1)+' '+(q[1]+15).toFixed(1)}return s};
  return `<svg viewBox="0 0 40 30" class="twI" aria-hidden="true"><path d="${P(-1,-1,1,-1)+P(-1,1,1,1)+P(-1,-1,-1,1)+P(1,-1,1,1)}"/><path class="b" d="${P(-1,0,1,0)+P(-0.5,-1,-0.5,1)+P(0,-1,0,1)+P(0.5,-1,0.5,1)}"/></svg>`;
}
/* Sound effects: a font, colours, a shape and the matching layer effects in one click. */
const BIG="'Bangers', Impact, 'Arial Black', sans-serif",FAT="'Luckiest Guy', Impact, 'Arial Black', sans-serif",RAW="'Rubik Mono One', Impact, 'Arial Black', sans-serif";
const LOOKS=[
 {n:'Boom',t:'BOOM!',font:FAT,c:'#ffd21e',s:'#c4161c',k:0.09,o:'#1a1a1a',warp:{style:'bulge',bend:45}},
 {n:'Pow',t:'POW!',font:BIG,c:'#ff2b2b',s:'#ffffff',k:0.08,o:'#111111',warp:{style:'inflate',bend:32,h:-22}},
 {n:'Wham',t:'WHAM!',font:BIG,c:'#ff8a00',s:'#3a0d00',k:0.09,o:'#ffffff',warp:{style:'arch',bend:36,h:28}},
 {n:'Crash',t:'CRASH',font:BIG,c:'#39c6ff',s:'#0b1d4a',k:0.09,o:'#ffffff',warp:{style:'shellUpper',bend:52}},
 {n:'Zap',t:'ZAP!',font:BIG,c:'#fff34d',s:'#5b17b8',k:0.1,o:'#ffffff',warp:{style:'flag',bend:46},skew:-10},
 {n:'Whoosh',t:'WHOOSH',font:BIG,c:'#ffffff',s:'#1b6fd1',k:0.08,o:'#0b2350',warp:{style:'fish',bend:58},skew:-14},
 {n:'Slam',t:'SLAM',font:RAW,c:'#161616',s:'#ffffff',k:0.09,o:'#161616',warp:{style:'arcLower',bend:52}},
 {n:'Krak',t:'KRAK!',font:BIG,c:'#ffffff',s:'#d11717',k:0.1,o:'#161616',warp:{style:'rise',bend:38,h:42}},
 {n:'Thud',t:'THUD',font:FAT,c:'#7d5a3a',s:'#241407',k:0.09,o:'#f3e2c4',warp:{style:'squeeze',bend:44}},
 {n:'Bzzt',t:'BZZZT',font:BIG,c:'#7dff5a',s:'#0d3b12',k:0.09,o:'#ffffff',warp:{style:'wave',bend:72}},
 {n:'Splash',t:'SPLASH',font:FAT,c:'#6fe0ff',s:'#0061a8',k:0.09,o:'#ffffff',warp:{style:'arc',bend:34}},
 {n:'ドドド',t:'ドドド',font:"'Dela Gothic One', 'Rubik Mono One', Impact, sans-serif",c:'#111111',s:'#ffffff',k:0.12,o:'#111111',warp:{style:'arcUpper',bend:44,h:34},skew:-8},
];
const fontReady=new Map();function needFont(f){if(!fontReady.has(f))fontReady.set(f,(async()=>{const n=f.split(',')[0].replace(/'/g,'');if(n==='Dela Gothic One')await UI().webFont(n);return UI().ensureFont(f,72,false,false)})().catch(()=>false));return fontReady.get(f)}
function preview(cv,q){const tx=T();if(!tx.picture)return;const o=tx.norm({v:2,str:q.t,font:q.font,size:40,color:q.c,stroke:40*q.k,strokeColor:q.s,align:'center',skew:q.skew||0,warp:Object.assign({h:0,v:0,dir:'h'},q.warp)}),c=tx.picture(o),k=Math.min((cv.width-10)/c.width,(cv.height-10)/c.height),g=cv.getContext('2d'),w=c.width*k,h=c.height*k,x=(cv.width-w)/2,y=(cv.height-h)/2;
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height);const t=C().mkCanvas(cv.width,cv.height),e=t.getContext('2d');e.imageSmoothingQuality='high';e.drawImage(c,x,y,w,h);e.globalCompositeOperation='source-in';e.fillStyle=q.o;e.fillRect(0,0,t.width,t.height);for(let a=0;a<12;a++)g.drawImage(t,Math.cos(a*PI/6)*2.4,Math.sin(a*PI/6)*2.4);g.imageSmoothingQuality='high';g.drawImage(c,x,y,w,h)}
function look(q){
  const tx=T();needFont(q.font).then(()=>{let L=target();const isNew=!L;if(isNew){const size=Math.round(Math.min(S().docW,S().docH*1.6)*0.16),c=C().viewCenter?C().viewCenter():null,x=c?clamp(c[0],0,S().docW):S().docW/2,y=c?clamp(c[1],0,S().docH):S().docH/2;L=tx.add(q.t,x,y,{align:'center',size,font:q.font,color:q.c});S().activeId=L.id}
    const size=L.textSpec.size,on=tx.active(),fx=window.SupStyle.normFx(L.fx),r=Math.max(1,Math.round(size*0.045*Math.abs(L.textSpec.scaleY||100)/100));
    fx.stroke=Object.assign({},fx.stroke,{on:true,size:r,position:'outside',color:q.o,opacity:100});L.fx=fx;
    if(on)tx.selectAll();tx.style({font:q.font,color:q.c,stroke:r2(size*q.k*2/2),strokeColor:q.s,skew:q.skew||0,warp:Object.assign({h:0,v:0,dir:'h'},q.warp),path:null,bold:false,italic:false});
    C().render();if(!on)C().pushMerged('Sound effect: '+q.n,900);window.refreshLayersUI();drawPanel()});
}
const r2=(v)=>Math.round(v*100)/100;
function open(){
  if(!panel){window.SupAdjust.css();window.dispatchEvent(new CustomEvent('supPanel',{detail:'twPanel'}));panel=document.createElement('div');panel.id='twPanel';panel.className='fpanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Warp Text');document.body.appendChild(panel);panel.addEventListener('pointerdown',e=>e.stopPropagation());panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')close()});
    let pos=null;try{pos=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}const vp=$('#viewPortEl').getBoundingClientRect();panel.style.left=(pos?clamp(+pos[0]||0,0,innerWidth-120):Math.max(8,vp.right-316))+'px';panel.style.top=(pos?clamp(+pos[1]||0,40,innerHeight-120):vp.top+12)+'px'}
  sig='';drawPanel();
}
function close(){if(panel){panel.remove();panel=null}stopLine();try{T().refocus()}catch(e){}}
let sig='',secs={shape:true,line:true,fx:true};
function row(k,label,v,a,b,unit,tip){return `<div class="adjR" title="${tip||''}"><label>${label}</label><input type="number" data-n="${k}" min="${a}" max="${b}" step="1" value="${r1(v)}" aria-label="${label}"><input type="range" data-r="${k}" min="${a}" max="${b}" step="${b-a>800?1:0.5}" value="${v}" aria-label="${label}"></div>`}
function drawPanel(){
  if(!panel)return;const s=nowOf(),w=s&&s.warp||{},p=s&&s.path||null,style=p?'none':BY[w.style]?w.style:'none';
  const key=JSON.stringify([!!s,style,w.dir||'h',p&&p.kind,!!drawing]);
  if(key!==sig){sig=key;
    const dis=s?'':' disabled',sec=(id,t,h)=>`<details data-sec="${id}" ${secs[id]?'open':''}><summary>${t}</summary><div class="adj">${h}</div></details>`,top=panel.querySelector('.adjBody'),y=top?top.scrollTop:0;
    panel.innerHTML=`<div class="adjHd">${ico('warp-text')}<span>Warp Text</span><button class="i" data-a="x" title="Close (Esc)" aria-label="Close">${ico('x')}</button></div><div class="adjBody"><div class="adj">${s?'':'<div class="adjN">Select a text layer, or pick a sound effect to start one.</div>'}
     ${sec('shape','Shape',`<div class="twG">${[['none','None'],...SHAPES].map(q=>`<button data-w="${q[0]}" class="${style===q[0]?'on':''}" title="${q[1]}"${dis}>${icon(q[0])}<span>${q[1]}</span></button>`).join('')}</div>
      ${style!=='none'?`<div class="twD"><button data-d="h" class="${w.dir==='v'?'':'on'}">Horizontal</button><button data-d="v" class="${w.dir==='v'?'on':''}">Vertical</button></div>${row('bend','Bend',+w.bend||0,-100,100)}${row('h','Horizontal distortion',+w.h||0,-100,100)}${row('v','Vertical distortion',+w.v||0,-100,100)}`:''}`)}
     ${sec('line','Follow a line',`<div class="twB tw3"><button class="btn${p&&p.kind==='circle'?' on':''}" data-l="circle" title="Put the text around a circle"${dis}>${ico('circle')} Circle</button><button class="btn${drawing?' on':''}" data-l="draw" title="Draw the line the text follows">${ico('spline')} Draw</button><button class="btn" data-l="shape" title="Follow a pen path or shape: the selected one, or the topmost">${ico('pen-tool')} Shape</button></div>
      ${p?`${p.kind==='circle'?row('r','Radius',p.r,10,Math.max(2000,Math.ceil(p.r*1.5)))+row('start','Position °',+p.start||0,-180,180):row('start','Position %',+p.start||0,-100,100)}<div class="twB">${p.kind==='circle'?`<label class="adjC"><input type="checkbox" data-c="inside" ${p.inside?'checked':''}> Along the inside</label>`:`<label class="adjC"><input type="checkbox" data-c="flip" ${p.flip?'checked':''}> Other side</label>`}<button class="btn" data-l="off">Straight again</button></div>`:''}`)}
     ${sec('fx','Sound effects',`<div class="twS">${LOOKS.map((q,i)=>`<button data-s="${i}" title="${q.n}"><canvas width="152" height="76"></canvas></button>`).join('')}</div>`)}</div></div>`;
    const q=(z)=>panel.querySelector(z);window.SupAdjust.dragHead(panel,q('.adjHd'),LSK);q('[data-a=x]').onclick=close;q('.adjBody').scrollTop=y;
    panel.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{secs[d.dataset.sec]=d.open;if(d.dataset.sec==='fx'&&d.open)looks()}));
    panel.querySelectorAll('button').forEach(b=>b.addEventListener('pointerdown',(e)=>{if(T().active())e.preventDefault()}));
    panel.querySelectorAll('[data-w]').forEach(b=>b.onclick=()=>{const id=b.dataset.w,s=nowOf();if(!s)return;if(id==='none')set({warp:null,path:null});else change({style:id,bend:s.warp&&+s.warp.bend||50});drawPanel()});
    panel.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{change({dir:b.dataset.d});drawPanel()});
    panel.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{const k=b.dataset.l,s=nowOf();if(k==='draw')return drawing?stopLine():(startLine(),drawPanel());stopLine();if(k==='shape')return fromShape();if(!s)return;if(k==='off')set({path:null});else if(k==='circle'){const l=T().size(s);set({align:'center',warp:null,boxW:0,boxH:0,path:{kind:'circle',r:Math.round(Math.max(s.size*1.2,l[0]/(2*PI)*1.35)),start:0,inside:false}})}drawPanel()});
    panel.querySelectorAll('[data-c]').forEach(b=>b.onchange=()=>{changePath({[b.dataset.c]:b.checked})});
    panel.querySelectorAll('[data-s]').forEach(b=>b.onclick=()=>look(LOOKS[+b.dataset.s]));
    const give=(k,v,live)=>{if(k==='r'||k==='start')changePath({[k]:v},live);else change({[k]:v},live)};
    panel.querySelectorAll('[data-r]').forEach(r=>{const n=q(`[data-n=${r.dataset.r}]`),k=r.dataset.r;let on=false;
      r.oninput=()=>{let v=+r.value;if(k!=='r'&&k!=='start'&&Math.abs(v)<2)v=0;if(!on){on=true;mark()}n.value=r1(v);give(k,v,true)};r.onchange=()=>{const v=+n.value;on=false;finishLive(()=>give(k,v,true));try{T().refocus()}catch(e){}};
      r.ondblclick=()=>{if(k==='r')return;r.value=0;n.value=0;give(k,0)};n.onchange=()=>{const v=clamp(+n.value||0,+n.min,k==='r'?1e5:+n.max);n.value=v;r.value=v;give(k,v)}});
    looks();
  }else{ // only the numbers
    const put=(k,v)=>{const n=panel.querySelector(`[data-n=${k}]`),r=panel.querySelector(`[data-r=${k}]`);if(n&&document.activeElement!==n)n.value=r1(v);if(r&&document.activeElement!==r)r.value=v};if(p){if(p.kind==='circle')put('r',p.r);put('start',+p.start||0)}else if(style!=='none')for(const k of ['bend','h','v'])put(k,+w[k]||0);
    for(const k of ['inside','flip']){const c=panel.querySelector(`[data-c=${k}]`);if(c&&p)c.checked=!!p[k]}
  }
}
// the end of a slider movement: the fine picture, and one undo step
function finishLive(f){f();try{T().settle()}catch(e){}if(!T().active())C().pushMerged('Warp text',900);C().render();window.refreshLayersUI()}
function looks(){if(!panel||!secs.fx)return;panel.querySelectorAll('[data-s]').forEach(b=>{const q=LOOKS[+b.dataset.s],c=b.querySelector('canvas');preview(c,q);needFont(q.font).then(()=>{try{T().forget();if(c.isConnected)preview(c,q)}catch(e){}})})}

const css=document.createElement('style');
css.textContent=`#twPanel{width:304px}#twPanel .adjBody{overflow-y:auto}#twPanel details{border-bottom:1px solid var(--line,#2c2d33);padding-bottom:8px}#twPanel details:last-child{border:0}#twPanel summary{cursor:pointer;font-weight:600;padding:3px 0 7px;-webkit-user-select:none;user-select:none}
.twG{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}.twG button{display:flex;flex-direction:column;align-items:center;gap:1px;padding:3px 1px 4px;background:var(--panel2,#141519);border:1px solid transparent;border-radius:min(var(--rad,0px),4px);color:var(--dim,#a5a5b0);font:10.5px/1.2 inherit;cursor:pointer;min-width:0}.twG button span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;font-size:10.5px}.twG button:hover{background:#ffffff14;color:var(--txt,#e6e6ea)}.twG button.on{border-color:var(--acc,#3d7bff);color:var(--txt,#e6e6ea);background:#3d7bff26}.twG button:disabled{opacity:.4;pointer-events:none}
.twI{width:44px;height:33px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round}.twI .b{stroke-width:.7;opacity:.6}
.twD{display:flex;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),4px);overflow:hidden}.twD button{flex:1;border:0;background:transparent;color:var(--dim,#a5a5b0);padding:5px;cursor:pointer;font:inherit}.twD button.on{background:#3d7bff33;color:var(--txt,#e6e6ea)}
.twB{display:flex;flex-wrap:wrap;gap:5px;align-items:center}.twB .btn{display:inline-flex;gap:5px;align-items:center;padding:5px 8px;font-size:12px}.twB .btn svg{width:14px;height:14px}.twB .btn.on{border-color:var(--acc,#3d7bff);background:#3d7bff26}.twB .btn:disabled{opacity:.4}.twB .adjC{flex:1}.tw3{display:grid;grid-template-columns:repeat(3,1fr)}.tw3 .btn{justify-content:center}
.twS{display:grid;grid-template-columns:repeat(3,1fr);gap:5px}.twS button{background:repeating-conic-gradient(#c9ccd3 0 25%,#e4e6ea 0 50%) 0 0/12px 12px;border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),4px);padding:0;cursor:pointer;height:46px;overflow:hidden}.twS button:hover{border-color:var(--acc,#3d7bff)}.twS canvas{width:100%;height:100%;object-fit:contain;display:block}`;
document.head.appendChild(css);
function overlay(x,k){if(!drawing||!drawing.pts.length)return;const o=$('#overlayCanvasEl'),px=1/k*Math.max(1,o.width/Math.max(1,o.clientWidth));x.lineJoin='round';x.lineCap='round';for(const [c,w] of [['#ffffffcc',4],['#3d7bff',2]]){x.strokeStyle=c;x.lineWidth=w*px;x.beginPath();drawing.pts.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke()}}
// the line under a text that follows one, while the panel is open or the text is being typed
function guide(x,k){const L=target();if(!L||!L.textSpec.path||(!panel&&!T().active()))return;const o=$('#overlayCanvasEl'),px=1/k*Math.max(1,o.width/Math.max(1,o.clientWidth)),P=T().linePoints(L);if(!P)return;x.strokeStyle='#3d7bff';x.lineWidth=1.2*px;x.setLineDash([5*px,4*px]);x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();x.setLineDash([])}
// the line itself, as points in the text's units
function points(o){const p=o.path;if(p.kind==='circle'){const R=(p.inside?-1:1)*(+p.r||100),q=[];for(let i=0;i<=90;i++){const t=i/90*2*PI;q.push([R*Math.sin(t),R-R*Math.cos(t)])}return q}return p.closed?[...p.pts,p.pts[0]]:p.pts}
addEventListener('keydown',(e)=>{if(e.key==='Escape'&&drawing){e.preventDefault();e.stopImmediatePropagation();stopLine()}},true);
(window.SupOverlayHooks=window.SupOverlayHooks||[]).push((x,k)=>{overlay(x,k);guide(x,k)});
window.SupTextWarp={SHAPES,LOOKS,map,render,strip,inside,isBent,scaled,clean,points,open,close,refresh:drawPanel,isOpen:()=>!!panel,startLine,stopLine,fromShape,follow,look,get drawing(){return drawing},pen:penTool,toggle(){panel?close():open()}};
})();
