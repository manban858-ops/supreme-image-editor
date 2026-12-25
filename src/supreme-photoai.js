/* Supreme photo AI: small neural networks that look at a picture, on this computer (supreme-net.js).
   - subject(): what stands out in a picture, with edges worked out in detail     - depth(): how far away everything is
   - enlarge(): 2 or 4 times the size with new detail
   and what is built on them: Select Subject, Remove Background, Depth Blur, Fog, Relight, Select by Depth, 3D Photo, AI Upscale, Sky Replacement.
   Exposes window.SupPhotoAI. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI,NET=()=>window.SupNet,$=(q)=>document.querySelector(q),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ico=(n)=>window.ico?window.ico(n):'',esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),toast=(m,t,a)=>C().toast(m,t,a);
const mk=(w,h)=>C().mkCanvas(w,h),ctx=(c)=>c.getContext('2d',{willReadFrequently:true});
function sized(src,w,h,q){const c=mk(w,h),g=ctx(c);g.imageSmoothingQuality=q||'high';let s=src,sw=src.width,sh=src.height;while(sw>w*2.2&&sh>h*2.2){const n=mk(Math.ceil(sw/2),Math.ceil(sh/2));n.getContext('2d').drawImage(s,0,0,sw,sh,0,0,n.width,n.height);s=n;sw=n.width;sh=n.height}g.drawImage(s,0,0,sw,sh,0,0,w,h);return c}
const pixels=(c)=>ctx(c).getImageData(0,0,c.width,c.height);

/* ================= a small bar while something takes a while ================= */
let job=null;
async function busy(title,fn){if(job){toast('One thing at a time: “'+job.title+'” is still running');return null}const el=document.createElement('div');el.id='paBusy';el.innerHTML=`<b>${esc(title)}</b><i><u></u></i><span>0%</span><button class="iconBtn">Stop</button>`;document.body.appendChild(el);const j=job={title,stop:false},bar=el.querySelector('u'),num=el.querySelector('span');let end;const stopped=new Promise((_,no)=>{end=()=>{j.stop=true;no(new Error('stopped'))}});stopped.catch(()=>{});el.querySelector('button').onclick=end;const say=(p,t)=>{p=clamp(p,0,1);bar.style.width=p*100+'%';num.textContent=Math.round(p*100)+'%';if(t)el.querySelector('b').textContent=t};const esc1=(e)=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();end()}};window.addEventListener('keydown',esc1,true);
  try{return await Promise.race([fn(say,()=>j.stop),stopped])}catch(e){if(e&&e.message==='stopped'){toast('Stopped')}else{console.warn(e);toast(e&&/too old|WebAssembly|worker/i.test(e.message||'')?'This browser can’t run this: '+e.message:navigator.onLine===false?'You are offline, and this part isn’t loaded yet':'That didn’t work: '+String(e&&e.message||e).slice(0,120),5000)}return null}finally{job=null;el.remove();window.removeEventListener('keydown',esc1,true)}}

/* ================= guided filter: a rough map follows the edges of the picture ================= */
// running box mean with radius r over floats
function box(a,w,h,r,t){const o=t||new Float32Array(a.length),m=new Float32Array(a.length);for(let y=0;y<h;y++){let s=0,row=y*w;for(let x=-r;x<=r;x++)s+=a[row+clamp(x,0,w-1)];for(let x=0;x<w;x++){m[row+x]=s;s+=a[row+Math.min(w-1,x+r+1)]-a[row+Math.max(0,x-r)]}}
  const col=new Float32Array(w),k=1/((2*r+1)*(2*r+1));for(let y=-r;y<=r;y++){const q=clamp(y,0,h-1)*w;for(let x=0;x<w;x++)col[x]+=m[q+x]}for(let y=0;y<h;y++){const i=y*w,a1=Math.min(h-1,y+r+1)*w,b1=Math.max(0,y-r)*w;for(let x=0;x<w;x++){o[i+x]=col[x]*k;col[x]+=m[a1+x]-m[b1+x]}}return o}
/* p: the rough map, I: the picture (floats 0…1, r g b), both w×h. Returns how to get the map from the colours: [ar, ag, ab, b], smooth enough to be enlarged. */
function guide(I,p,w,h,r,eps){const n=w*h,B=(a)=>box(a,w,h,r),[R,G,Bl]=I,mr=B(R),mg=B(G),mb=B(Bl),mp=B(p),mul=(a,b)=>{const o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=a[i]*b[i];return o},rr=B(mul(R,R)),rg=B(mul(R,G)),rb=B(mul(R,Bl)),gg=B(mul(G,G)),gb=B(mul(G,Bl)),bb=B(mul(Bl,Bl)),pr=B(mul(R,p)),pg=B(mul(G,p)),pb=B(mul(Bl,p)),ar=new Float32Array(n),ag=new Float32Array(n),ab=new Float32Array(n),b=new Float32Array(n);
  for(let i=0;i<n;i++){const a=rr[i]-mr[i]*mr[i]+eps,c=rg[i]-mr[i]*mg[i],d=rb[i]-mr[i]*mb[i],e=gg[i]-mg[i]*mg[i]+eps,f=gb[i]-mg[i]*mb[i],g=bb[i]-mb[i]*mb[i]+eps,x=pr[i]-mr[i]*mp[i],y=pg[i]-mg[i]*mp[i],z=pb[i]-mb[i]*mp[i],A=e*g-f*f,D=d*f-c*g,E=c*f-d*e,det=a*A+c*D+d*E||1e-12,F=a*g-d*d,H=c*d-a*f,K=a*e-c*c;ar[i]=(A*x+D*y+E*z)/det;ag[i]=(D*x+F*y+H*z)/det;ab[i]=(E*x+H*y+K*z)/det;b[i]=mp[i]-ar[i]*mr[i]-ag[i]*mg[i]-ab[i]*mb[i]}
  return [B(ar),B(ag),B(ab),B(b)]}
const planes=(d,n)=>{const r=new Float32Array(n),g=new Float32Array(n),b=new Float32Array(n);for(let i=0,j=0;i<n;i++,j+=4){r[i]=d[j]/255;g[i]=d[j+1]/255;b[i]=d[j+2]/255}return [r,g,b]};
// one value between four of a small map
function at(m,w,h,x,y){x=clamp(x,0,w-1);y=clamp(y,0,h-1);const i=Math.min(w-2,x|0),j=Math.min(h-2,y|0),u=x-i,v=y-j,k=j*w+i;return w<2||h<2?m[0]:(m[k]*(1-u)+m[k+1]*u)*(1-v)+(m[k+w]*(1-u)+m[k+w+1]*u)*v}
function scaleMap(m,w,h,W,H){const o=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)o[y*W+x]=at(m,w,h,(x+.5)*w/W-.5,(y+.5)*h/H-.5);return o}
// a map worked out on a smaller copy of the picture, brought to full size along the picture's own edges
async function follow(src,map,mw,mh,opt){opt=opt||{};const W=src.width,H=src.height,k=Math.min(1,(opt.size||1000)/Math.max(W,H)),w=Math.max(2,Math.round(W*k)),h=Math.max(2,Math.round(H*k)),small=pixels(sized(src,w,h)).data,p=scaleMap(map,mw,mh,w,h),q=guide(planes(small,w*h),p,w,h,Math.max(2,Math.round((opt.r||.012)*Math.max(w,h))),opt.eps||1e-4),out=new Float32Array(W*H),big=k<1?pixels(src).data:small,fx=w/W,fy=h/H;
  for(let y=0;y<H;y++){const Y=clamp((y+.5)*fy-.5,0,h-1),j=Math.min(h-2,Y|0),v=Y-j;for(let x=0;x<W;x++){const X=clamp((x+.5)*fx-.5,0,w-1),i=Math.min(w-2,X|0),u=X-i,z=j*w+i,a=(1-u)*(1-v),b=u*(1-v),c=(1-u)*v,d=u*v,e=y*W+x,f=e*4,L=(m)=>m[z]*a+m[z+1]*b+m[z+w]*c+m[z+w+1]*d;out[e]=L(q[0])*big[f]/255+L(q[1])*big[f+1]/255+L(q[2])*big[f+2]/255+L(q[3])}if((y&255)===255)await nap()}
  return out}
const nap=()=>new Promise(r=>setTimeout(r,0));

/* ================= what stands out ================= */
const MEAN=[.485,.456,.406],STD=[.229,.224,.225];
async function look(src,say){const N=320,d=pixels(sized(src,N,N)).data;let mx=1;for(let i=0;i<d.length;i+=4)mx=Math.max(mx,d[i],d[i+1],d[i+2]);const x=new Float32Array(3*N*N);for(let i=0,j=0;i<N*N;i++,j+=4)for(let c=0;c<3;c++)x[c*N*N+i]=(d[j+c]/mx-MEAN[c])/STD[c];const [o]=await NET().run('u2netp',x,say);return o}
const onGray=(src)=>{const c=mk(src.width,src.height),g=c.getContext('2d');g.fillStyle='#8c8c8c';g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0);return c};
let mw=null;const mwait=new Map();let mid=0;
function matte(J){if(mw===false||!window.SupMatte)return Promise.resolve(window.SupMatte?window.SupMatte.core(J):null);if(!mw)try{mw=new Worker(URL.createObjectURL(new Blob([window.SupMatte.core.toString()+';onmessage=(e)=>{const r=matteCore(e.data);postMessage({id:e.data.id,r},[r.alpha.buffer,r.fg.buffer])}'],{type:'text/javascript'})));mw.onmessage=(e)=>{const f=mwait.get(e.data.id);mwait.delete(e.data.id);f&&f(e.data.r)};mw.onerror=()=>{mw=false;for(const f of mwait.values())f(null);mwait.clear()}}catch(e){mw=false;return Promise.resolve(window.SupMatte.core(J))}return new Promise(r=>{J.id=++mid;mwait.set(J.id,r);mw.postMessage(J,[J.px.buffer,J.a0.buffer,J.br.buffer])})}
/* Returns {a: Uint8Array of W×H, how: 0…1 how sure the network is} for the picture src. */
async function subject(src,say,opt){opt=opt||{};const W=src.width,H=src.height,N=320,pic=onGray(src),P1=await look(pic,(p)=>say&&say(p*.45));let lo=1,hi=0;for(const v of P1){if(v<lo)lo=v;if(v>hi)hi=v}const k=hi-lo||1;for(let i=0;i<P1.length;i++)P1[i]=(P1[i]-lo)/k;
  // where it is: a second, closer look at that part
  let x0=N,y0=N,x1=-1,y1=-1,sum=0;for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(P1[y*N+x]>.4){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);sum++}if(x1<0||hi<.25)return {a:new Uint8Array(W*H),how:0};
  let map=P1,mW=N,mH=N;const bw=x1-x0+1,bh=y1-y0+1;if(bw*bh<N*N*.62){const m=.14,X0=clamp((x0-bw*m)/N*W,0,W-2),Y0=clamp((y0-bh*m)/N*H,0,H-2),X1=clamp((x1+1+bw*m)/N*W,X0+2,W),Y1=clamp((y1+1+bh*m)/N*H,Y0+2,H),part=mk(X1-X0,Y1-Y0);part.getContext('2d').drawImage(pic,-X0,-Y0);const P2=await look(part,(p)=>say&&say(.45+p*.35));let a=1,b=0;for(const v of P2){if(v<a)a=v;if(v>b)b=v}const q=b-a||1;
    mW=mH=640;map=new Float32Array(mW*mH);for(let y=0;y<mH;y++)for(let x=0;x<mW;x++){const u=(x+.5)/mW*W,v=(y+.5)/mH*H,p1=at(P1,N,N,(x+.5)/mW*N-.5,(y+.5)/mH*N-.5);if(u<X0||v<Y0||u>=X1||v>=Y1){map[y*mW+x]=p1*.5;continue}const p2=(at(P2,N,N,(u-X0)/(X1-X0)*N-.5,(v-Y0)/(Y1-Y0)*N-.5)-a)/q;map[y*mW+x]=clamp(p2*.8+p1*.2,0,1)}}
  say&&say(.82);
  // rough map → along the edges of the picture → the undecided band pixel by pixel (hair, fur)
  const K=Math.min(1,1100/Math.max(W,H)),w=Math.max(8,Math.round(W*K)),h=Math.max(8,Math.round(H*K)),sm=K<1?sized(pic,w,h):pic,px=pixels(sm).data,soft=await follow(sm,map,mW,mH,{size:1100,r:.008,eps:2e-4}),a0=new Uint8Array(w*h);for(let i=0;i<a0.length;i++)a0[i]=Math.round(255*clamp((soft[i]-.12)/.76,0,1));
  const hard=new Uint8Array(a0.length);for(let i=0;i<hard.length;i++)hard[i]=a0[i]>127?255:0;let A=a0;if(opt.fine!==false){const r=await matte({w,h,px:new Uint8ClampedArray(px),a0:hard,br:new Uint8Array(w*h),radius:Math.max(3,Math.round(Math.max(w,h)*.011)),smart:true});if(r&&r.alpha){A=new Uint8Array(w*h);for(let i=0;i<A.length;i++){const m=r.alpha[i];A[i]=a0[i]>250&&m>200?255:a0[i]<5&&m<60?0:Math.round(m*.72+a0[i]*.28)}}}
  say&&say(.93);const F=new Float32Array(w*h);for(let i=0;i<F.length;i++)F[i]=A[i]/255;const out=new Uint8Array(W*H);if(K<1){const big=await follow(src.width===pic.width?pic:src,F,w,h,{size:1100,r:.0025,eps:1e-5});for(let i=0;i<out.length;i++)out[i]=Math.round(255*clamp((big[i]-.04)/.92,0,1))}else out.set(A);
  // crumbs far from the subject go
  tidy(out,W,H);let c=0,n=0;for(let i=0;i<P1.length;i++)if(P1[i]>.5){c+=P1[i];n++}say&&say(1);return {a:out,how:n?c/n*hi:0}}
// keeps the large pieces: everything smaller than 1.5 % of the largest one goes
function tidy(a,W,H){const k=Math.max(1,Math.ceil(Math.max(W,H)/400)),w=Math.ceil(W/k),h=Math.ceil(H/k),lab=new Int32Array(w*h),sz=[0],st=[];const on=(i)=>{const x=(i%w)*k,y=((i/w)|0)*k;return a[Math.min(H-1,y+(k>>1))*W+Math.min(W-1,x+(k>>1))]>100};let n=0;for(let s=0;s<w*h;s++){if(lab[s]||!on(s))continue;n++;lab[s]=n;st.push(s);let c=0;while(st.length){const i=st.pop(),x=i%w;c++;for(const j of [x>0?i-1:-1,x<w-1?i+1:-1,i-w,i+w])if(j>=0&&j<w*h&&!lab[j]&&on(j)){lab[j]=n;st.push(j)}}sz.push(c)}const big=Math.max(...sz);if(n<2)return;const bad=sz.map(s=>s<big*.015);if(!bad.some((b,i)=>i&&b))return;for(let y=0;y<H;y++)for(let x=0;x<W;x++){const l=lab[Math.min(h-1,(y/k)|0)*w+Math.min(w-1,(x/k)|0)];if(l&&bad[l])a[y*W+x]=0}}
const maskCv=(a,W,H)=>{const c=mk(W,H),im=new ImageData(W,H),d=im.data;for(let i=0,j=0;i<a.length;i++,j+=4){d[j]=d[j+1]=d[j+2]=255;d[j+3]=a[i]}c.getContext('2d').putImageData(im,0,0);return c};
// is this a cut-out or a drawing on nothing? then its own see-through parts say what the subject is
function hollow(c){const k=Math.min(1,200/Math.max(c.width,c.height)),s=sized(c,Math.max(1,c.width*k),Math.max(1,c.height*k)),d=pixels(s).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]<12)n++;return n/(d.length/4)>.02&&n<d.length/4*.995}

/* ---- Select Subject, Remove Background ---- */
function pageOf(){return C().cloneCanvas(C().getFlatCanvas())}
function layerPage(L){const c=mk(S().docW,S().docH);c.getContext('2d').drawImage(L.canvas,L.x||0,L.y||0);return c}
async function selectSubject(){const L=C().getActive();if(L&&!C().isGroup(L)&&!L.adj&&hollow(layerPage(L))){let n=0;C().eachLeaf(null,x=>{if(x.visible!==false&&!x.adj)n++});if(n<2||hollow(pageOf()))return C().selSubject(14)?done('Select subject'):false}
  const src=pageOf(),r=await busy('Finding the subject',(say)=>subject(src,say));if(!r)return false;if(r.how<.3){toast('Nothing stands out clearly here. Try the Object Selection tool and draw around it',5000);return false}
  C().setSelCanvas(maskCv(r.a,src.width,src.height));S().selPath={kind:'mask'};return done('Select subject')}
function done(l){C().pushHistory(l);C().render();try{UI().buildOptions()}catch(e){}return true}
async function removeBackground(){const L=C().getActive();if(!L||C().isGroup(L)||L.adj){toast('Select the layer with the picture first');return false}const lk=window.SupTools.lockedOf(L);if(lk){toast('“'+lk.name+'” is locked');return false}const id=L.id,src=layerPage(L);if(hollow(src)){toast('This layer has no background: it is already see-through around the picture');return false}
  const r=await busy('Removing the background',(say)=>subject(src,say));if(!r||C().findItem(id)!==L)return false;if(r.how<.3){toast('Nothing stands out clearly here, so the background was left alone',5000);return false}
  // as a mask, so nothing is lost
  const m=mk(S().docW,S().docH),g=m.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,m.width,m.height);g.drawImage(maskCv(r.a,src.width,src.height),0,0);if(L.mask){const o=C().cloneCanvas(L.mask),q=o.getContext('2d');q.globalCompositeOperation='multiply';q.drawImage(m,0,0);L.mask=o}else L.mask=m;S().paintingTarget='layer';C().pushHistory('Remove background');C().render();try{window.refreshLayersUI()}catch(e){}UI().refreshInspector();toast('Done. It is a layer mask: paint on it to bring parts back',4200);return true}

/* ================= how far away ================= */
let dcache=null;
// 0 far … 1 near, for a picture: {m, w, h}
async function depthMap(src,say){const key=C().verOf(src)+src.width+'x'+src.height;if(dcache&&dcache.key===key)return dcache;const N=256,d=pixels(sized(onGray(src),N,N)).data,x=new Float32Array(3*N*N);for(let i=0,j=0;i<N*N;i++,j+=4)for(let c=0;c<3;c++)x[c*N*N+i]=(d[j+c]/255-MEAN[c])/STD[c];const [o]=await NET().run('depth',x,say);const s=Float32Array.from(o).sort(),lo=s[Math.floor(s.length*.002)],hi=s[Math.floor(s.length*.998)],k=1/(hi-lo||1);for(let i=0;i<o.length;i++)o[i]=clamp((o[i]-lo)*k,0,1);return dcache={key,m:o,w:N,h:N}}
// the same along the picture's edges, W×H
async function depthOf(src,say,size){const d=await depthMap(src,say&&((p)=>say(p*.85)));const f=await follow(src,d.m,d.w,d.h,{size:size||800,r:.012,eps:4e-4});for(let i=0;i<f.length;i++)f[i]=clamp(f[i],0,1);say&&say(1);return f}

const css=document.createElement('style');css.textContent=`#paBusy{position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:4200;display:grid;grid-template-columns:auto 180px 38px auto;align-items:center;gap:12px;padding:9px 10px 9px 14px;background:var(--panel,#1b1c20);border:1px solid var(--line,#34343c);border-left:3px solid var(--acc,#3d7bff);box-shadow:0 14px 44px #000a;color:var(--txt,#eee);font:500 12.5px/1.2 var(--ui-font,Inter),sans-serif;max-width:94vw;box-sizing:border-box}#paBusy b{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#paBusy i{height:6px;background:var(--well,#111114);display:block}#paBusy u{display:block;height:100%;width:0;background:var(--acc,#3d7bff);transition:width .12s linear}#paBusy span{color:var(--dim);font-variant-numeric:tabular-nums;text-align:right}@media(max-width:620px){#paBusy{grid-template-columns:1fr 34px auto}#paBusy i{grid-column:1/-1;grid-row:2}}`;document.head.appendChild(css);
window.SupPhotoAI={busy,get running(){return !!job},subject,depthMap,depthOf,follow,guide,box,scaleMap,sized,maskCv,selectSubject,removeBackground,hollow,pageOf,layerPage,done};
})();
