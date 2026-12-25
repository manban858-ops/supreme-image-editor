/* Supreme painting: brushes that go further than one colour.
   - Paint Mixer: wet paint. Colours mix the way real paint does (blue and yellow make green), and the brush picks up what lies on the page.
     Every colour is turned into the light it reflects in 8 bands of the spectrum; mixtures follow the Kubelka-Munk theory of paint.
     The spectra are reduced from spectral.js by Ronald van Wijnen (MIT License).
   - Mixing Palette: a panel to stir colours together and pick the result.
   - History Brush: paints back how the layer looked at an earlier step.   - Color Replacement: new colour, same light and shade.
   - Pattern Stamp: paints with a pattern.
   Exposes window.SupPaint and window.SupBrushTools (the settings of each of these brushes). */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI,T=()=>window.SupTools,$=(q)=>document.querySelector(q),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ico=(n)=>window.ico?window.ico(n):'',esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),toast=(m,t)=>C().toast(m,t);
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* ================= light and paint ================= */
// reflected light of white, cyan, magenta, yellow, red, green and blue paint, from violet to deep red
const B=[[1,1,1,.99995,.99973,.99985,1,1],[.97233,.97931,.98786,.99448,.99399,.97692,.5415,.03384],[.99014,.98617,.96007,.34806,.02198,.057,.50877,.9445],[.02214,.02989,.07299,.64287,.9785,.98596,.98655,.98538],[.02959,.02181,.01252,.00555,.00594,.02281,.45857,.96657],[.01011,.01418,.04089,.65333,.97772,.94234,.49143,.0562],[.97834,.97073,.92826,.35754,.02133,.01405,.01361,.015]].map(a=>Float64Array.from(a));
const M0=[-.4145,.26185,.21578,-.17426,-.35547,.24888,.34565,.87185],M1=[-.10459,.14173,-.12638,.17991,.69304,.18819,.06927,-.04096],M2=[.364,.1429,.50885,.09721,-.02433,-.06136,-.01553,-.01232];
const TO=new Float32Array(256);for(let i=0;i<256;i++){const s=i/255;TO[i]=s<=.04045?s/12.92:Math.pow((s+.055)/1.055,2.4)}
const EN=4096,FROM=new Uint8Array(EN+1);for(let i=0;i<=EN;i++){const l=(i/EN)*(i/EN);FROM[i]=Math.round(255*(l<=.0031308?l*12.92:1.055*Math.pow(l,1/2.4)-.055))}
const enc=(l)=>FROM[l<=0?0:l>=1?EN:(Math.sqrt(l)*EN+.5)|0];
const lumOf=(r,g,b)=>Math.max(1e-4,.2126*r+.7152*g+.0722*b);
// how strongly paint of this colour swallows light, in every band: K/S
function ks(r,g,b,out,o){let w,s,p,St,Pt;if(r<=g&&r<=b){w=r;St=B[1];if(g>=b){s=b-w;p=g-b;Pt=B[5]}else{s=g-w;p=b-g;Pt=B[6]}}else if(g<=r&&g<=b){w=g;St=B[2];if(r>=b){s=b-w;p=r-b;Pt=B[4]}else{s=r-w;p=b-r;Pt=B[6]}}else{w=b;St=B[3];if(r>=g){s=g-w;p=r-g;Pt=B[4]}else{s=r-w;p=g-r;Pt=B[5]}}
  const W=B[0];for(let k=0;k<8;k++){let R=w*W[k]+s*St[k]+p*Pt[k];if(R<1e-4)R=1e-4;else if(R>1)R=1;const q=1-R;out[o+k]=q*q/(2*R)}}
const A1=new Float64Array(8),A2=new Float64Array(8),O=new Float64Array(3);
function toRGB(K){let r=0,g=0,b=0;for(let k=0;k<8;k++){const q=K[k],R=1+q-Math.sqrt(q*q+2*q);r+=M0[k]*R;g+=M1[k]*R;b+=M2[k]*R}O[0]=r<0?0:r>1?1:r;O[1]=g<0?0:g>1?1:g;O[2]=b<0?0:b>1?1:b}
const hexLin=(h)=>{const c=C().hexToRgb(h);return [TO[c.r],TO[c.g],TO[c.b]]},linHex=(r,g,b)=>C().rgbToHex(enc(r),enc(g),enc(b));
// two colours of paint stirred together: t is the share of the second
function mix(h1,h2,t){const a=hexLin(h1),b=hexLin(h2),wa=(1-t)*lumOf(...a),wb=t*lumOf(...b);ks(a[0],a[1],a[2],A1,0);ks(b[0],b[1],b[2],A2,0);const s=wa+wb||1;for(let k=0;k<8;k++)A1[k]=(A1[k]*wa+A2[k]*wb)/s;toRGB(A1);return linHex(O[0],O[1],O[2])}

/* ================= a wet brush on a canvas ================= */
const TS=128,G=22;
const NOISE=(()=>{const n=new Float32Array(64*64);let s=7;const R=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff};for(let i=0;i<n.length;i++)n[i]=R();const o=new Float32Array(64*64);for(let y=0;y<64;y++)for(let x=0;x<64;x++){let q=0;for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)q+=n[((y+j)&63)*64+((x+i)&63)];o[y*64+x]=clamp((q/9-.5)*3+.5,0,1)}return o})();
class Wet{
  constructor(cv,o){this.cv=cv;this.g=cv.getContext('2d',{willReadFrequently:true});this.W=cv.width;this.H=cv.height;this.t=new Map();this.res=[];this.sel=o&&o.sel||null;this.lock=!!(o&&o.lock);this.box=null}
  tile(x,y){const k=y*4096+x;let t=this.t.get(k);if(t)return t;const X=x*TS,Y=y*TS,w=Math.min(TS,this.W-X),h=Math.min(TS,this.H-Y),im=this.g.getImageData(X,Y,w,h),d=im.data,f=new Float32Array(w*h*4);for(let i=0;i<d.length;i+=4){f[i]=TO[d[i]];f[i+1]=TO[d[i+1]];f[i+2]=TO[d[i+2]];f[i+3]=d[i+3]/255}
    let s=null;if(this.sel){const c=C().mkCanvas(w,h),q=c.getContext('2d',{willReadFrequently:true});q.drawImage(this.sel.c,-X-this.sel.ox,-Y-this.sel.oy);const e=q.getImageData(0,0,w,h).data;s=new Float32Array(w*h);for(let i=0;i<s.length;i++)s[i]=e[i*4+3]/255}
    t={X,Y,w,h,im,f,s,d:null};this.t.set(k,t);return t}
  // the paint on the brush: a grid of little pools, each with a colour and an amount
  pool(i,o){let r=this.res[i];if(!r){r=this.res[i]={c:new Float32Array(G*G*4),K:new Float64Array(G*G*9),s:new Float32Array(G*G*4),left:1};const a=o.load>0?1:0;for(let j=0;j<G*G;j++){r.c[j*4]=o.own[0];r.c[j*4+1]=o.own[1];r.c[j*4+2]=o.own[2];r.c[j*4+3]=a}}return r}
  dab(x,y,o,i,step){const r=o.r,W=this.W,H=this.H,P=this.pool(i,o),c=P.c,s=P.s,K=P.K;
    if(x+r<0||y+r<0||x-r>=W||y-r>=H)return;
    // what lies under every pool
    for(let v=0;v<G;v++)for(let u=0;u<G;u++){const j=(v*G+u)*4,a=(u+.5)/G*2-1,b=(v+.5)/G*2-1;s[j+3]=0;if(a*a+b*b>1.12)continue;const px=Math.floor(x+a*r),py=Math.floor(y+b*r);if(px<0||py<0||px>=W||py>=H)continue;const t=this.tile(px>>7,py>>7),q=((py-t.Y)*t.w+px-t.X)*4;s[j]=t.f[q];s[j+1]=t.f[q+1];s[j+2]=t.f[q+2];s[j+3]=t.f[q+3]}
    for(let j=0;j<G*G;j++){const q=j*4,y1=lumOf(c[q],c[q+1],c[q+2])*c[q+3],z=j*9;ks(c[q],c[q+1],c[q+2],K,z);for(let k=0;k<8;k++)K[z+k]*=y1;K[z+8]=y1}
    const x0=Math.max(0,Math.floor(x-r)),x1=Math.min(W-1,Math.ceil(x+r)),y0=Math.max(0,Math.floor(y-r)),y1=Math.min(H-1,Math.ceil(y+r)),hd=clamp(o.hard,0,.98),fl=o.flow,br=o.bristle||0,sc=G/(2*r);
    for(let ty=y0>>7;ty<=y1>>7;ty++)for(let tx=x0>>7;tx<=x1>>7;tx++){const t=this.tile(tx,ty),f=t.f,ax=Math.max(x0,t.X),bx=Math.min(x1,t.X+t.w-1),ay=Math.max(y0,t.Y),by=Math.min(y1,t.Y+t.h-1);if(ax>bx||ay>by)continue;let hit=false;
      for(let py=ay;py<=by;py++){const dy=(py+.5-y)/r;for(let px=ax;px<=bx;px++){const dx=(px+.5-x)/r,d2=dx*dx+dy*dy;if(d2>=1)continue;const d=Math.sqrt(d2);let m=d<=hd?1:(1-d)/(1-hd);m=m*m*(3-2*m);const e=(1-d)*r;if(e<1)m*=e;
        if(br)m*=1-br*NOISE[(((dy*31+32)|0)&63)*64+(((dx*31+32)|0)&63)];
        let u=(dx+1)*r*sc-.5,v=(dy+1)*r*sc-.5;u=u<0?0:u>G-1.001?G-1.001:u;v=v<0?0:v>G-1.001?G-1.001:v;const iu=u|0,iv=v|0,fu=u-iu,fv=v-iv,j=iv*G+iu,w0=(1-fu)*(1-fv),w1=fu*(1-fv),w2=(1-fu)*fv,w3=fu*fv;
        const am=c[j*4+3]*w0+c[j*4+7]*w1+c[(j+G)*4+3]*w2+c[(j+G)*4+7]*w3;let dep=fl*m*am;const q=((py-t.Y)*t.w+px-t.X)*4;if(t.s)dep*=t.s[q>>2];const a0=f[q+3];if(this.lock)dep*=a0>0?1:0;if(dep<.003)continue;hit=true;
        const k0=j*9,k1=k0+9,k2=(j+G)*9,k3=k2+9,yb=(K[k0+8]*w0+K[k1+8]*w1+K[k2+8]*w2+K[k3+8]*w3)/(am||1);
        // nearly the same colour already: nothing to work out
        const wb=dep*yb;let wa=0;if(a0>.002){wa=a0*(1-dep)*lumOf(f[q],f[q+1],f[q+2]);ks(f[q],f[q+1],f[q+2],A1,0)}const sum=wa+wb;if(!(sum>0))continue;const gb=dep/(am||1);
        for(let k=0;k<8;k++)A2[k]=((wa?A1[k]*wa:0)+gb*(K[k0+k]*w0+K[k1+k]*w1+K[k2+k]*w2+K[k3+k]*w3))/sum;toRGB(A2);f[q]=O[0];f[q+1]=O[1];f[q+2]=O[2];if(!this.lock)f[q+3]=a0+(1-a0)*dep}}
      if(hit){const D=t.d;if(!D)t.d=[ax,ay,bx,by];else{D[0]=Math.min(D[0],ax);D[1]=Math.min(D[1],ay);D[2]=Math.max(D[2],bx);D[3]=Math.max(D[3],by)}const Z=this.box;if(!Z)this.box=[ax,ay,bx+1,by+1];else{Z[0]=Math.min(Z[0],ax);Z[1]=Math.min(Z[1],ay);Z[2]=Math.max(Z[2],bx+1);Z[3]=Math.max(Z[3],by+1)}}}
    // the brush picks up what it went over, and your own paint flows after it
    if(o.dry)P.left*=Math.exp(-step/(2*r)/(3+22*o.load));const pk=clamp(o.wet*.42*Math.min(1,step/(r*.2)),0,.9),own=o.load>0?clamp(o.load*o.load*.55*P.left*Math.min(1,step/(r*.2)),0,1):0,ro=o.own;
    if(pk>0||own>0)for(let j=0;j<G*G;j++){const q=j*4,as=s[q+3],am=c[q+3];let wa=am*(1-pk*as),wb=pk*as*(1-am*.35),wo=own;const na=clamp(am+(1-am)*Math.max(wb*.9,own)-(o.dry?.004*(1-P.left)*(1-as*pk):0),0,1);if(wa+wb+wo<1e-6)continue;const y1=wa*lumOf(c[q],c[q+1],c[q+2]),y2=wb*lumOf(s[q],s[q+1],s[q+2]),y3=wo*lumOf(ro[0],ro[1],ro[2]),sum=y1+y2+y3;
      if(y2<1e-9&&y3<1e-9)continue;ks(c[q],c[q+1],c[q+2],A1,0);if(y2>0){ks(s[q],s[q+1],s[q+2],A2,0);for(let k=0;k<8;k++)A1[k]=A1[k]*y1+A2[k]*y2}else for(let k=0;k<8;k++)A1[k]*=y1;if(y3>0){ks(ro[0],ro[1],ro[2],A2,0);for(let k=0;k<8;k++)A1[k]+=A2[k]*y3}for(let k=0;k<8;k++)A1[k]/=sum;toRGB(A1);c[q]=O[0];c[q+1]=O[1];c[q+2]=O[2];c[q+3]=na}}
  // writes what changed back to the canvas; returns the rectangle
  flush(){let any=null;for(const t of this.t.values()){const D=t.d;if(!D)continue;t.d=null;const d=t.im.data,f=t.f,ax=D[0]-t.X,ay=D[1]-t.Y,bx=D[2]-t.X,by=D[3]-t.Y;for(let y=ay;y<=by;y++)for(let x=ax,i=(y*t.w+ax)*4;x<=bx;x++,i+=4){d[i]=enc(f[i]);d[i+1]=enc(f[i+1]);d[i+2]=enc(f[i+2]);d[i+3]=f[i+3]*255+.5}
      this.g.save();this.g.setTransform(1,0,0,1,0,0);this.g.putImageData(t.im,t.X,t.Y,ax,ay,bx-ax+1,by-ay+1);this.g.restore();const q=[D[0],D[1],D[2]+1,D[3]+1];any=any?[Math.min(any[0],q[0]),Math.min(any[1],q[1]),Math.max(any[2],q[2]),Math.max(any[3],q[3])]:q}return any}
}
// one stroke: even dabs along a smooth path
class Stroke{
  constructor(wet,o,copies){this.w=wet;this.o=o;this.copies=copies||((x,y)=>[[x,y]]);this.p=null;this.q=null;this.rest=0}
  put(x,y,st){let i=0;for(const [a,b,k] of this.copies(x,y))this.w.dab(a,b,this.o,k!=null?k:i++,st)}
  seg(a,b){const st=Math.max(1,this.o.r*2*(this.o.r>60?.13:.1)),L=Math.hypot(b.x-a.x,b.y-a.y);if(L<1e-6)return;let pos=st-this.rest;while(pos<=L){this.put(a.x+(b.x-a.x)*pos/L,a.y+(b.y-a.y)*pos/L,st);pos+=st}this.rest=L-(pos-st)}
  to(x,y,pr){const n={x,y};if(pr!=null&&this.o.r0){this.o.r=Math.max(1,this.o.r0*(.35+.65*pr));this.o.flow=this.o.flow0*pr}
    if(!this.p){this.p=n;this.m=n;this.put(x,y,this.o.r*.2);return}if(Math.hypot(x-this.p.x,y-this.p.y)<.6)return;const m={x:(this.p.x+x)/2,y:(this.p.y+y)/2},a=this.m,c=this.p,k=Math.max(2,Math.min(40,Math.ceil((Math.hypot(c.x-a.x,c.y-a.y)+Math.hypot(m.x-c.x,m.y-c.y))/3)));let l=a;for(let i=1;i<=k;i++){const t=i/k,u=1-t,q={x:u*u*a.x+2*u*t*c.x+t*t*m.x,y:u*u*a.y+2*u*t*c.y+t*t*m.y};this.seg(l,q);l=q}this.m=m;this.p=n}
  end(){if(this.p&&this.m)this.seg(this.m,this.p)}
}

/* ================= the brushes and their settings ================= */
const DEF={mixer:{size:60,hardness:40,flow:55,load:55,wet:60,bristle:25,dry:false,clean:true},histbrush:{size:60,hardness:60,opacity:100},recolor:{size:60,hardness:60,opacity:100,tol:34,mode:'color'},patstamp:{size:60,hardness:80,opacity:100,pat:'dots',scale:32,fore:true}};
const own=(k)=>{const s=S();if(!s[k]||typeof s[k]!=='object')s[k]=Object.assign({},DEF[k],LS.get('sup.b.'+k,{}));return s[k]},save=(k)=>{const o=Object.assign({},own(k));delete o.src;LS.set('sup.b.'+k,o)};
const TOOLS={};for(const k of Object.keys(DEF))TOOLS[k]=()=>own(k);
let ses=null;
const optOf=(o,col)=>({r:o.size/2,r0:0,hard:o.hardness/100,flow:o.flow/100*.9,flow0:o.flow/100*.9,load:o.load/100,wet:o.wet/100,bristle:o.bristle/100,dry:!!o.dry,own:hexLin(col)});
let dirty=null; // the brush that was not cleaned
const EXT={
  down(p,e){if(!T().leafOrToast())return;const tg=T().activeTarget();if(!tg)return;if(tg.isMask){toast('The Paint Mixer works on pictures. For a mask take the Brush');return}
    const cv=tg.canvas;C().clean(cv);const o=own('mixer'),K=optOf(o,S().fore),sel=C().hasSel()?{c:C().snapCanvas(C().selCanvas),ox:tg.ox,oy:tg.oy}:null,wet=new Wet(cv,{sel});if(!o.clean&&dirty){wet.res=dirty.map(r=>({c:r.c.slice(),K:r.K,s:r.s,left:1}))}
    if(e.pointerType==='pen'){K.r0=K.r}ses={tg,cv,o,K,wet,base:C().baseOf(cv),v:C().verOf(cv),st:new Stroke(wet,K,(x,y)=>(window.SupBrushX?window.SupBrushX.points(x+tg.ox,y+tg.oy):[[x+tg.ox,y+tg.oy]]).map(q=>[q[0]-tg.ox,q[1]-tg.oy,q[2]])),s:{x:p.x,y:p.y},raw:{x:p.x,y:p.y},t:performance.now(),pr:e.pointerType==='pen'?e.pressure:null};
    try{C().beginStrokeCache()}catch(x){}ses.st.to(p.x-tg.ox,p.y-tg.oy,ses.pr);this.show(p)},
  move(p,e){const q=ses;if(!q)return;const l=e.getCoalescedEvents?e.getCoalescedEvents():[e],r=$('#overlayCanvasEl').getBoundingClientRect(),k=S().docW/r.width,on=S().brushSmoothOn!==false,a=Math.max(0,Math.min(100,S().brushSmooth==null?35:+S().brushSmooth))/100,tau=3+57*Math.pow(a,1.6);
    for(const c of l.length?l:[e]){const x=(c.clientX-r.left)*k,y=(c.clientY-r.top)*k,now=c.timeStamp||performance.now(),dt=clamp(now-q.t,1,50);q.t=now;const f=on?1-Math.exp(-dt/tau):1;q.raw={x,y};q.s={x:q.s.x+(x-q.s.x)*f,y:q.s.y+(y-q.s.y)*f};if(q.pr!=null)q.pr=c.pressure;q.st.to(q.s.x-q.tg.ox,q.s.y-q.tg.oy,q.pr)}
    this.show(p)},
  show(p){const q=ses;if(!q)return;q.p=p;if(q.raf)return;q.raf=true;requestAnimationFrame(()=>{q.raf=false;if(ses!==q)return;this.put(q);C().render();T().brushRing(q.p,q.o.size,'mixer')})},
  put(q){const b=q.wet.flush();if(b){C().touched(q.cv,q.v,b[0],b[1],b[2],b[3]);q.v=C().verOf(q.cv)}},
  up(){const q=ses;if(!q)return;ses=null;q.st.to(q.raw.x-q.tg.ox,q.raw.y-q.tg.oy,q.pr);q.st.end();this.put(q);dirty=q.wet.res;try{C().endStrokeCache()}catch(e){}try{C().rebakePristine()}catch(e){}if(window.SupFeel)window.SupFeel.used(S().fore);C().pushHistory('Paint Mixer');C().render()},
  cancel(){const q=ses;if(!q)return;ses=null;const g=q.cv.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='copy';g.drawImage(q.base,0,0);g.restore();C().unchanged(q.cv,q.base);try{C().endStrokeCache()}catch(e){}C().render()},
  hover(p){}};
window.addEventListener('keydown',(e)=>{if(e.key==='Escape'&&ses){e.preventDefault();e.stopImmediatePropagation();EXT.cancel()}},true);
/* The other brushes use the stroke engine of supreme-tools.js; here is what makes them special. */
let histKeep=null;
const OPTS={
  histbrush(){const tg=T().activeTarget();if(!tg)return null;const L=tg.layer,h=S().histSrc&&S().histSrc.layers?S().histSrc:S().history[0];if(!h)return null;let q=null;(function w(a){for(const x of a||[]){if(x.id===L.id){q=x;return}if(x.children)w(x.children)}})(h.layers);
    const saved=q&&(tg.fm?q.fmask:tg.isMask?q.mask:q.canvas);if(!saved||h.docW!==S().docW||h.docH!==S().docH){toast(saved?'The page had another size at that step. Pick a later step in the History panel':'“'+String(L.name).slice(0,30)+'” wasn’t there at that step yet. Pick a later one in the History panel',4200);return null}
    if(!histKeep||histKeep.s!==saved)histKeep={s:saved,c:C().cloneCanvas(C().fullOf(saved))};const o=own('histbrush');return {size:o.size,hard:o.hardness,opacity:o.opacity,flow:100,color:'#000000',spacing:10,replace:true,src:{c:histKeep.c,dx:tg.isMask?0:(q.x||0)-tg.ox,dy:tg.isMask?0:(q.y||0)-tg.oy}}},
  recolor(p){const tg=T().activeTarget();if(!tg)return null;if(tg.isMask){toast('Color Replacement works on pictures, not on masks');return null}const o=own('recolor'),x=clamp(Math.floor(p.x-tg.ox),0,tg.canvas.width-1),y=clamp(Math.floor(p.y-tg.oy),0,tg.canvas.height-1),d=tg.ctx.getImageData(x,y,1,1).data;return {size:o.size,hard:o.hardness,opacity:o.opacity,flow:100,color:S().fore,spacing:10,over:true,blend:o.mode,like:o.tol>=100?null:{r:d[0],g:d[1],b:d[2],tol:o.tol}}},
  patstamp(){const tg=T().activeTarget();if(!tg)return null;const o=own('patstamp'),t=tileOf(o);if(!t)return null;const c=C().mkCanvas(tg.canvas.width,tg.canvas.height),g=c.getContext('2d'),q=g.createPattern(t,'repeat');q.setTransform(new DOMMatrix().translate(-tg.ox,-tg.oy));g.fillStyle=q;g.fillRect(0,0,c.width,c.height);const W=window.SupPersp&&window.SupPersp.press&&window.SupPersp.pattern(window.SupPersp.press,t,tg);return {size:o.size,hard:o.hardness,opacity:o.opacity,flow:100,color:'#000000',spacing:10,src:W||{c,dx:0,dy:0}}}
};
function tileOf(o){const P=window.SupAdjust.PATS,d=P[o.pat]||P.dots,s=clamp(Math.round(o.scale),4,1000),c=C().mkCanvas(s,s),g=c.getContext('2d');g.fillStyle=g.strokeStyle=o.fore?S().fore:'#000000';d[1](g,s);return c}
/* ---- patterns made from a picture: they join the list used by Pattern Fill, Fill and the Pattern Stamp ---- */
const mine=new Map();
function addPattern(name,url,id){id=id||'u'+Date.now().toString(36);const im=new Image();mine.set(id,{name,url,im});im.onload=()=>{window.SupAdjust.PATS[id]=[name,(g,s)=>{g.imageSmoothingQuality='high';g.drawImage(im,0,0,s,s)}];if(S().tool==='patstamp')refresh()};im.src=url;return id}
function definePattern(){let b=C().selBounds();if(!b)b={x:0,y:0,w:S().docW,h:S().docH};const n=clamp(Math.max(b.w,b.h),8,320),c=C().mkCanvas(n,n),g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(C().getFlatCanvas(),b.x,b.y,b.w,b.h,0,0,n,n);let i=1;while([...mine.values()].some(m=>m.name==='My pattern '+i))i++;const url=c.toDataURL('image/webp',.92),id=addPattern('My pattern '+i,url),L=LS.get('sup.pats',[]).filter(q=>q&&q.id).slice(-11);L.push({id,name:'My pattern '+i,url});LS.set('sup.pats',L);const o=own('patstamp');o.pat=id;o.scale=clamp(Math.round(Math.max(b.w,b.h)),8,400);save('patstamp');toast('Added to the patterns as “My pattern '+i+'”');setTimeout(refresh,80)}
for(const q of LS.get('sup.pats',[]).slice(-12))if(q&&/^u[a-z0-9]{4,14}$/.test(q.id)&&/^data:image\/(webp|png|jpeg);base64,/.test(q.url||''))addPattern(String(q.name||'My pattern').slice(0,40),q.url,q.id);

/* ================= settings in the bar and at the side ================= */
const refresh=()=>{try{window.SupPro.refreshOpts()}catch(e){}};
let side=false;
const num=(k,l,v,a,b,t)=>side?`<div class="pbS" title="${t||''}"><label>${l}</label><input type="range" data-pb="${k}" min="${a}" max="${b}" value="${Math.round(v*10)/10}" aria-label="${l}"><output>${Math.round(v*10)/10}</output></div>`:`<label class="poL" title="${t||''}">${l}</label><input type="number" data-pb="${k}" min="${a}" max="${b}" value="${Math.round(v*10)/10}" style="width:56px" title="${t||''}">`,chk=(k,l,v,t)=>`<label class="poChk" title="${t}"><input type="checkbox" data-pb="${k}"${v?' checked':''}> ${l}</label>`,col=()=>side?'':`<label class="poL">Color</label><input type="color" id="optFore" value="${S().fore}">`;
const HTML={
  mixer:()=>{const o=own('mixer');return col()+num('size','Size',o.size,2,300)+num('hardness','Hardness',o.hardness,0,100)+num('load','Paint',o.load,0,100,'How much of your color is on the brush. 0 only blends what is on the page')+num('wet','Wet',o.wet,0,100,'How much paint the brush picks up from the page')+num('flow','Strength',o.flow,1,100,'How strongly it paints')+num('bristle','Bristles',o.bristle,0,100,'Streaks of the hairs')+chk('dry','Runs Dry',o.dry,'The paint on the brush runs out along the stroke')+chk('clean','Clean After Each Stroke',o.clean,'Off: the brush keeps the colors it picked up')},
  histbrush:()=>{const o=own('histbrush'),h=S().histSrc||S().history[0];return num('size','Size',o.size,2,1000)+num('hardness','Hardness',o.hardness,0,100)+num('opacity','Opacity',o.opacity,1,100)+`<span class="poNote">Paints back: <b>${esc(h?h.label:'the start')}</b>. Click the little box beside a step in the History panel to choose another</span>`},
  recolor:()=>{const o=own('recolor');return col()+num('size','Size',o.size,2,1000)+num('hardness','Hardness',o.hardness,0,100)+num('opacity','Opacity',o.opacity,1,100)+num('tol','Tolerance',o.tol,1,100,'Only colors like the one where the stroke starts change. 100 changes everything')+`<label class="poL">Change</label><select data-pb="mode">${[['color','Color'],['hue','Hue only'],['saturation','Saturation'],['luminosity','Brightness']].map(q=>`<option value="${q[0]}"${o.mode===q[0]?' selected':''}>${q[1]}</option>`).join('')}</select>`},
  patstamp:()=>{const o=own('patstamp'),P=window.SupAdjust.PATS;return `<label class="poL">Pattern</label><select data-pb="pat">${Object.keys(P).map(k=>`<option value="${esc(k)}"${o.pat===k?' selected':''}>${esc(P[k][0])}</option>`).join('')}</select>`+num('scale','Tile',o.scale,4,400,'Size of one tile')+num('size','Size',o.size,2,1000)+num('hardness','Hardness',o.hardness,0,100)+num('opacity','Opacity',o.opacity,1,100)+col()+`<button class="poBtn" data-pbdef title="Make a pattern out of the selection, or of the whole picture">${ico('plus')}<span>From Selection</span></button>`}
};
function wire(host){const t=S().tool,o=DEF[t]&&own(t);if(!o)return;host.querySelectorAll('[data-pb]').forEach(i=>{const k=i.dataset.pb,put=()=>{o[k]=i.type==='checkbox'?i.checked:i.tagName==='SELECT'?i.value:clamp(+i.value||0,+i.min,+i.max);save(t);try{C().drawOverlay()}catch(e){}};if(i.type==='number')i.oninput=put;if(i.type==='range')i.oninput=()=>{put();i.nextElementSibling.textContent=o[k];const q=document.querySelector(`#toolOptionsEl [data-pb="${k}"]`);if(q)q.value=o[k]};i.onchange=()=>{put();if(i.type==='number')i.value=o[k]}});
  const c=host.querySelector('#optFore');if(c){c.oninput=()=>{S().fore=c.value;try{UI().syncColorUI()}catch(e){}};c.onchange=c.oninput}const d=host.querySelector('[data-pbdef]');if(d)d.onclick=definePattern}

/* ================= Mixing Palette ================= */
let pal=null;
function palDraw(){const h=document.getElementById('mixPaneEl');if(!h)return;if(!h.firstChild){h.innerHTML=`<div class="mxC"><canvas width="480" height="360"></canvas><i hidden></i></div><div class="mxR"><button class="iconBtn on" data-m="paint" title="Put your color on the palette">${ico('brush')}<span>Paint</span></button><button class="iconBtn" data-m="stir" title="Mix what is there">${ico('hand')}<span>Stir</span></button><button class="iconBtn" data-m="pick" title="Take a color (or right-click any time)">${ico('pipette')}<span>Pick</span></button><button class="iconBtn" data-c title="Empty the palette">${ico('trash-2')}</button></div><div class="mxQ"><b>Mix two colors</b><div class="mxT"></div><div class="mxL"><button data-e="a" title="First color: click to use your current color"></button><span></span><button data-e="b" title="Second color: click to use your current color"></button></div></div>`;
    const cv=h.querySelector('canvas'),g=cv.getContext('2d',{willReadFrequently:true});pal={h,cv,g,mode:'paint',a:LS.get('sup.mixA','#1040d0'),b:LS.get('sup.mixB','#ffd400')};const blank=()=>{g.fillStyle='#f7f5f0';g.fillRect(0,0,cv.width,cv.height)};blank();const u=LS.get('sup.palette',null);if(/^data:image\/(webp|png);base64,/.test(u||'')){const im=new Image();im.onload=()=>g.drawImage(im,0,0,cv.width,cv.height);im.src=u}
    let st=null;const at=(e)=>{const r=cv.getBoundingClientRect();return [(e.clientX-r.left)/r.width*cv.width,(e.clientY-r.top)/r.height*cv.height]},take=(e)=>{const [x,y]=at(e),d=g.getImageData(clamp(x|0,0,cv.width-1),clamp(y|0,0,cv.height-1),1,1).data;T().takeColor(C().rgbToHex(d[0],d[1],d[2]))};
    cv.oncontextmenu=(e)=>e.preventDefault();cv.onpointerdown=(e)=>{e.preventDefault();cv.setPointerCapture(e.pointerId);if(e.button===2||e.altKey||pal.mode==='pick'){st='pick';take(e);return}const o={r:26,hard:.35,flow:.5,flow0:.5,load:pal.mode==='paint'?.7:0,wet:.75,bristle:.2,dry:false,own:hexLin(S().fore)},w=new Wet(cv);st=new Stroke(w,o);st.to(...at(e));w.flush()};
    cv.onpointermove=(e)=>{if(!st)return;if(st==='pick'){take(e);return}for(const c of e.getCoalescedEvents?e.getCoalescedEvents():[e])st.to(...at(c));st.w.flush()};cv.onpointerup=cv.onpointercancel=()=>{if(st&&st!=='pick'){st.end();st.w.flush();LS.set('sup.palette',cv.toDataURL('image/webp',.8))}st=null};
    h.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{pal.mode=b.dataset.m;h.querySelectorAll('[data-m]').forEach(x=>x.classList.toggle('on',x===b));cv.style.cursor=pal.mode==='pick'?'crosshair':''});h.querySelector('[data-c]').onclick=()=>{blank();LS.set('sup.palette','')};
    h.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{pal[b.dataset.e]=S().fore;LS.set('sup.mix'+b.dataset.e.toUpperCase(),S().fore);strip()});h.querySelector('.mxT').onclick=(e)=>{const c=e.target.closest('[data-c]');if(c)T().takeColor(c.dataset.c)}}
  strip()}
function strip(){const q=pal;if(!q)return;q.h.querySelector('[data-e=a]').style.background=q.a;q.h.querySelector('[data-e=b]').style.background=q.b;const n=9;q.h.querySelector('.mxT').innerHTML=Array.from({length:n},(_,i)=>{const c=mix(q.a,q.b,i/(n-1));return `<button data-c="${c}" title="${c}" style="background:${c}"></button>`}).join('')}

/* ================= start ================= */
const css=document.createElement('style');css.textContent=`.pbS{display:grid;grid-template-columns:78px 1fr 34px;align-items:center;gap:8px;min-height:24px;font-size:12px}.pbS label{color:var(--dim)}.pbS input{width:100%;min-width:0;margin:0;accent-color:var(--acc)}.pbS output{text-align:right;font-variant-numeric:tabular-nums}#mixPaneEl .mxR .iconBtn{height:28px;display:inline-flex;align-items:center}
#mixPaneEl .mxC{position:relative;line-height:0;border:1px solid var(--line,#34343c)}#mixPaneEl .mxC canvas{width:100%;height:auto;touch-action:none;display:block}#mixPaneEl .mxR{display:flex;gap:5px;margin:8px 0 14px}#mixPaneEl .mxR .iconBtn{flex:1;justify-content:center;padding:0 6px;min-width:0}#mixPaneEl .mxR .iconBtn[data-c]{flex:none;width:32px}#mixPaneEl .mxR .iconBtn span{margin-left:5px}#mixPaneEl .iconBtn.on{border-color:var(--acc,#3d7bff);box-shadow:inset 0 0 0 1px var(--acc,#3d7bff)}
#mixPaneEl .mxQ b{display:block;font:600 12px/1.3 var(--ui-font,Inter),sans-serif;color:var(--dim);margin-bottom:6px}#mixPaneEl .mxT{display:flex;height:38px}#mixPaneEl .mxT button{flex:1;border:0;padding:0;cursor:pointer}#mixPaneEl .mxT button:hover{outline:2px solid #fff;outline-offset:-2px}#mixPaneEl .mxL{display:flex;align-items:center;gap:8px;margin-top:6px}#mixPaneEl .mxL span{flex:1}#mixPaneEl .mxL button{width:44px;height:24px;border:1px solid var(--line,#34343c);cursor:pointer;padding:0}`;document.head.appendChild(css);
function boot(){if(!window.SupCore||!UI()||!UI().MENUS||!window.SupPro||!window.SupToolExt||!window.SupProUI||!window.SupProUI.addPane||!document.querySelector('#sideTabsEl [data-pane=naviPaneEl]')){setTimeout(boot,70);return}
  const L=UI().TOOLS,add=(after,t)=>{if(L.some(q=>q.id===t.id))return;const i=L.findIndex(q=>q.id===after);L.splice(i<0?L.length:i+1,0,Object.assign({mi:'',key:''},t))};add('brush',{id:'mixer',icon:'droplets',name:'Paint Mixer'});add('mixer',{id:'recolor',icon:'paintbrush',name:'Color replacement'});add('recolor',{id:'histbrush',icon:'history',name:'History brush'});add('clone',{id:'patstamp',icon:'swatch-book',name:'Pattern stamp'});
  window.SupToolExt.mixer=EXT;window.SupToolOpts=window.SupToolOpts||{};for(const k of Object.keys(HTML))window.SupToolOpts[k]={html:HTML[k],side:()=>{side=true;try{return HTML[k]()}finally{side=false}},wire};
  window.SupProUI.addPane('mixPaneEl','Mixing Palette','droplets',palDraw);const E=UI().MENUS.find(m=>m.label==='Edit');if(E&&!E.items.some(i=>i.label==='Define Pattern…')){const i=E.items.findIndex(x=>/^Define brush/i.test(x.label||''));E.items.splice(i<0?E.items.length:i+1,0,{label:'Define Pattern',fn:definePattern})}
  try{window.SupProUI.rebuildToolbar?window.SupProUI.rebuildToolbar():UI().buildMenus()}catch(e){}try{UI().buildMenus()}catch(e){}}
window.SupBrushTools=TOOLS;
window.SupPaint={mix,Wet,Stroke,opts:OPTS,own,save,definePattern,palDraw,_ses:()=>ses};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,60));else setTimeout(boot,60);
})();
