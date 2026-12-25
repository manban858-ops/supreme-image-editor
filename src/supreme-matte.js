/* Supreme Select and Mask — clean cutouts, hair and fur included (Select › Select and Mask…, Ctrl+Alt+R).
   A window of its own over the editor. The selection (or a layer's mask) comes in, tools improve it, and the result goes out as a
   selection, a layer mask or a new layer. Between "surely in" and "surely out" lies a band that matteCore() works out pixel by pixel:
   the band follows the edge (Radius) and grows wherever the Refine Edge brush paints. Then come the settings for the whole edge.
   Exposes window.SupMatte = {open, isOpen, core, _t}. */
(function(){
"use strict";
/* Alpha matting for the band round a selection's edge: how much of each pixel belongs to the subject, and the subject's own colour there.
   After "Shared Sampling for Real-Time Alpha Matting" (Gastal & Oliveira 2010): every uncertain pixel looks along a few directions for
   sure subject and sure background, tries the pairs, shares the best ones with its neighbours and is smoothed by similar colours.
   Runs in a worker, so it must not use anything from outside. J: {w,h,px,a0,br,radius,smart}; br 1 = uncertain, 2 = leave as selected. */
function matteCore(J){const PRI=0.7;
  const w=J.w,h=J.h,n=w*h,px=J.px,a0=J.a0,br=J.br,R=J.radius,smart=J.smart,out=new Uint8Array(a0),fg=new Uint8Array(n*3),X=new Int16Array(n),Y=new Int16Array(n),far=30000;
  // nearest edge pixel of the selection (two sweeps passing the offset along)
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){const s=a0[i]>127;let e=false;if(x>0&&(a0[i-1]>127)!==s)e=true;else if(x<w-1&&(a0[i+1]>127)!==s)e=true;else if(y>0&&(a0[i-w]>127)!==s)e=true;else if(y<h-1&&(a0[i+w]>127)!==s)e=true;X[i]=e?0:far;Y[i]=e?0:far}
  const near=(X,Y)=>{const t=(i,j,dx,dy)=>{if(X[j]===far)return;const a=X[j]+dx,b=Y[j]+dy;if(X[i]===far||a*a+b*b<X[i]*X[i]+Y[i]*Y[i]){X[i]=a;Y[i]=b}};
    for(let y=0;y<h;y++){for(let x=0;x<w;x++){const i=y*w+x;if(y>0){t(i,i-w,0,-1);if(x>0)t(i,i-w-1,-1,-1);if(x<w-1)t(i,i-w+1,1,-1)}if(x>0)t(i,i-1,-1,0)}for(let x=w-2;x>=0;x--)t(y*w+x,y*w+x+1,1,0)}
    for(let y=h-1;y>=0;y--){for(let x=w-1;x>=0;x--){const i=y*w+x;if(y<h-1){t(i,i+w,0,1);if(x>0)t(i,i+w-1,-1,1);if(x<w-1)t(i,i+w+1,1,1)}if(x<w-1)t(i,i+1,1,0)}for(let x=1;x<w;x++)t(y*w+x,y*w+x-1,-1,0)}};
  near(X,Y);
  // smart radius: a clean, strong edge needs only a narrow band, hair needs the whole
  let own=null;
  if(smart&&R>2){const hard=new Float32Array(n),off=new Uint8Array(n);own=new Float32Array(n);const g=(i,j)=>{const p=i*4,q=j*4;return Math.abs(px[p]-px[q])+Math.abs(px[p+1]-px[q+1])+Math.abs(px[p+2]-px[q+2])},r=Math.min(24,Math.ceil(R));
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(X[i]||Y[i])continue;let s=0,m=0,c=0,o=0;for(let d=0;d<4;d++){const dx=[1,0,1,1][d],dy=[0,1,1,-1][d];let S=0,M=0,k=0,p=-1,O=0;for(let t=-r;t<=r;t++){const a=x+dx*t,b=y+dy*t;if(a<0||b<0||a>=w||b>=h){p=-1;continue}const q=b*w+a;if(p>=0){const v=g(p,q);S+=v;if(v>M){M=v;O=Math.abs(t)}k++}p=q}if(k&&M>m){m=M;s=S;c=k;o=O}}
      off[i]=o;
      hard[i]=c?(m+1)/(s/3+8)*Math.min(1,m/60):0}
    for(let i=0;i<n;i++){if(X[i]===far){own[i]=0;continue}const x=i%w+X[i],y=(i/w|0)+Y[i],q=hard[y*w+x];const z=off[y*w+x]+2.5;own[i]=Math.min(R,q>0.9?Math.max(R*0.15,z):q>0.55?Math.max(R*0.4,z):R)} // at least as far as that edge lies from where the selection ends
    // soft places win over hard ones next to them
    const t=new Float32Array(own);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(!own[i])continue;let v=own[i];for(let k=1;k<=3;k++){const s=k*4;if(x>=s)v=Math.max(v,t[i-s]);if(x<w-s)v=Math.max(v,t[i+s]);if(y>=s)v=Math.max(v,t[i-s*w]);if(y<h-s)v=Math.max(v,t[i+s*w])}own[i]=v}}
  // 0 background · 1 subject · 2 uncertain · 3 partly selected on purpose · 4 nothing there
  const T=new Uint8Array(n),U=[];
  for(let i=0;i<n;i++){const v=a0[i];if(px[i*4+3]<8){T[i]=4;continue}if(br&&br[i]===1){T[i]=2;U.push(i);continue}if(!(br&&br[i]===2)&&R>0&&X[i]!==far&&X[i]*X[i]+Y[i]*Y[i]<=(own?own[i]*own[i]:R*R)){T[i]=2;U.push(i);continue}T[i]=v>247?1:v<8?0:3}
  const m=U.length;for(let i=0;i<n;i++){fg[i*3]=px[i*4];fg[i*3+1]=px[i*4+1];fg[i*3+2]=px[i*4+2]}
  if(!m)return {alpha:out,fg,band:T};
  // averages of sure pixels only, so a sample isn't one noisy dot
  const av=new Uint8Array(n*3);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x,k=T[i];if(k>1)continue;let r=0,g=0,b=0,c=0;for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){const a=x+u,d=y+v;if(a<0||d<0||a>=w||d>=h)continue;const j=d*w+a;if(T[j]!==k)continue;r+=px[j*4];g+=px[j*4+1];b+=px[j*4+2];c++}av[i*3]=r/c;av[i*3+1]=g/c;av[i*3+2]=b/c}
  // nearest sure subject / background, for pixels whose rays find none
  const FX=new Int16Array(n).fill(far),FY=new Int16Array(n).fill(far),BX=new Int16Array(n).fill(far),BY=new Int16Array(n).fill(far);for(let i=0;i<n;i++){if(T[i]===1)FX[i]=FY[i]=0;else if(T[i]===0)BX[i]=BY[i]=0}near(FX,FY);near(BX,BY);
  const F=new Float32Array(m*3),B=new Float32Array(m*3),A=new Float32Array(m),K=new Float32Array(m),at=new Int32Array(n).fill(-1);for(let k=0;k<m;k++)at[U[k]]=k;
  const nd=8,step=[1,1,1,1,2,2,2,3,3,4,4,5,5,6,6,7,8,9,10,11,12,13,14,15,16,18,20,22,24],fi=new Int32Array(nd+1),bi=new Int32Array(nd+1),fe=new Float64Array(nd+1),be=new Float64Array(nd+1),fd=new Float64Array(nd+1),bd=new Float64Array(nd+1),cs=new Float64Array(9*nd),sn=new Float64Array(9*nd);
  for(let t=0;t<9;t++)for(let d=0;d<nd;d++){const a=(t/9+d)*Math.PI*2/nd;cs[t*nd+d]=Math.cos(a);sn[t*nd+d]=Math.sin(a)}
  const deep=Math.max(4,R*1.5);
  for(let k=0;k<m;k++){
    const i=U[k],x=i%w,y=i/w|0,p=i*4,cr=px[p],cg=px[p+1],cb=px[p+2],turn=((x%3)*3+y%3)*nd;let nf=0,nb=0,mf=1e18,mb=1e18;
    for(let d=0;d<nd;d++){const dx=cs[turn+d],dy=sn[turn+d];let t=0,e=0,lr=cr,lg=cg,lb=cb,gf=false,gb=false;
      for(let s=0;s<step.length;s++){t+=step[s];const u=Math.round(x+dx*t),v=Math.round(y+dy*t);if(u<0||v<0||u>=w||v>=h)break;const j=v*w+u,q=j*4,z=T[j];if(z===4)break;const r=px[q]-lr,g=px[q+1]-lg,b=px[q+2]-lb;e+=r*r+g*g+b*b;lr=px[q];lg=px[q+1];lb=px[q+2];
        if(z===1&&!gf){gf=true;fi[nf]=j;fe[nf]=e;fd[nf]=t;if(e<mf)mf=e;nf++}else if(z===0&&!gb){gb=true;bi[nb]=j;be[nb]=e;bd[nb]=t;if(e<mb)mb=e;nb++}if(gf&&gb)break}}
    if(FX[i]!==far){const j=(y+FY[i])*w+x+FX[i];if(T[j]===1){fi[nf]=j;fd[nf]=Math.hypot(FX[i],FY[i]);fe[nf]=mf===1e18?0:mf;if(mf===1e18)mf=0;nf++}}
    if(BX[i]!==far){const j=(y+BY[i])*w+x+BX[i];if(T[j]===0){bi[nb]=j;bd[nb]=Math.hypot(BX[i],BY[i]);be[nb]=mb===1e18?0:mb;if(mb===1e18)mb=0;nb++}}
    if(!nf||!nb){A[k]=nf?1:nb?0:a0[i]/255;K[k]=0;F[k*3]=B[k*3]=cr;F[k*3+1]=B[k*3+1]=cg;F[k*3+2]=B[k*3+2]=cb;if(nf){const j=fi[0]*3;F[k*3]=av[j];F[k*3+1]=av[j+1];F[k*3+2]=av[j+2]}if(nb){const j=bi[0]*3;B[k*3]=av[j];B[k*3+1]=av[j+1];B[k*3+2]=av[j+2]}continue}
    // the side reached over calmer ground is more likely ours; so is what the selection already said, more so away from its edge
    const dd=X[i]===far?deep:Math.min(deep,Math.sqrt(X[i]*X[i]+Y[i]*Y[i])),own0=0.5+(a0[i]>127?0.5:-0.5)*dd/deep*PRI,pf=(mb+1)/(mf+mb+2);
    for(let u=0;u<nf;u++)fd[u]+=8;for(let v=0;v<nb;v++)bd[v]=Math.pow(8+bd[v],1.5);
    let best=1e18;for(let u=0;u<nf;u++){const f=fi[u]*3,f0=av[f],f1=av[f+1],f2=av[f+2];for(let v=0;v<nb;v++){const b=bi[v]*3,b0=av[b],b1=av[b+1],b2=av[b+2],r=f0-b0,g=f1-b1,z=f2-b2,L=r*r+g*g+z*z+1e-3;let a=((cr-b0)*r+(cg-b1)*g+(cb-b2)*z)/L;a=a<0?0:a>1?1:a;
      const er=cr-(b0+a*r),eg=cg-(b1+a*g),eb=cb-(b2+a*z),E=er*er+eg*eg+eb*eb+3,P=pf+(1-2*pf)*a,Q=own0+(1-2*own0)*a,c=E*Math.sqrt(E)*(0.25+P*P)*(0.3+Q*Q)*fd[u]*bd[v]*(L<400?1+(400-L)/80:1);
      if(c<best){best=c;const q=k*3;F[q]=f0;F[q+1]=f1;F[q+2]=f2;B[q]=b0;B[q+1]=b1;B[q+2]=b2;A[k]=a;K[k]=E}}}
  }
  // sharing: the neighbours' pairs are tried on this pixel's colour, the best three are averaged
  const F2=new Float32Array(m*3),B2=new Float32Array(m*3),A2=new Float32Array(m),C=new Float32Array(m),nb=[];for(let v=-6;v<=6;v++)for(let u=-6;u<=6;u++)if((Math.abs(u)<=2&&Math.abs(v)<=2)||(u%3===0&&v%3===0&&u*u+v*v<=40))nb.push([u,v]);
  for(let k=0;k<m;k++){
    const i=U[k],x=i%w,y=i/w|0,p=i*4,cr=px[p],cg=px[p+1],cb=px[p+2];let e1=1e18,e2=1e18,e3=1e18,k1=-1,k2=-1,k3=-1;
    for(let z=0;z<nb.length;z++){const u=x+nb[z][0],v=y+nb[z][1];if(u<0||v<0||u>=w||v>=h)continue;const j=at[v*w+u];if(j<0)continue;const q=j*3,r=F[q]-B[q],g=F[q+1]-B[q+1],b=F[q+2]-B[q+2],L=r*r+g*g+b*b+1e-3;let a=((cr-B[q])*r+(cg-B[q+1])*g+(cb-B[q+2])*b)/L;a=a<0?0:a>1?1:a;const er=cr-(B[q]+a*r),eg=cg-(B[q+1]+a*g),eb=cb-(B[q+2]+a*b),E=(er*er+eg*eg+eb*eb+2)*(1+(nb[z][0]*nb[z][0]+nb[z][1]*nb[z][1])*0.03)*(L<400?1+(400-L)/80:1);
      if(E<e1){e3=e2;k3=k2;e2=e1;k2=k1;e1=E;k1=j}else if(E<e2){e3=e2;k3=k2;e2=E;k2=j}else if(E<e3){e3=E;k3=j}}
    const L3=[k1,k2,k3].filter(j=>j>=0),q=k*3;let f0=0,f1=0,f2=0,b0=0,b1=0,b2=0;for(const j of L3){f0+=F[j*3];f1+=F[j*3+1];f2+=F[j*3+2];b0+=B[j*3];b1+=B[j*3+1];b2+=B[j*3+2]}const c=L3.length||1;f0/=c;f1/=c;f2/=c;b0/=c;b1/=c;b2/=c;
    const r=f0-b0,g=f1-b1,b=f2-b2,L=r*r+g*g+b*b;let a=L>1?((cr-b0)*r+(cg-b1)*g+(cb-b2)*b)/L:A[k];a=a<0?0:a>1?1:a;const er=cr-(b0+a*r),eg=cg-(b1+a*g),eb=cb-(b2+a*b);F2[q]=f0;F2[q+1]=f1;F2[q+2]=f2;B2[q]=b0;B2[q+1]=b1;B2[q+2]=b2;A2[k]=a;C[k]=Math.exp(-(er*er+eg*eg+eb*eb)/300)*Math.min(1,Math.sqrt(L)/40)+0.002;
  }
  // smoothing: like-coloured neighbours agree on how much is subject; sure pixels count too
  const A3=new Float32Array(m);for(let k=0;k<m;k++){const i=U[k],x=i%w,y=i/w|0,p=i*4;let s=0,t=0;for(let v=-2;v<=2;v++)for(let u=-2;u<=2;u++){const X1=x+u,Y1=y+v;if(X1<0||Y1<0||X1>=w||Y1>=h)continue;const j=Y1*w+X1,z=T[j];if(z>2)continue;const q=j*4,r=px[p]-px[q],g=px[p+1]-px[q+1],b=px[p+2]-px[q+2],e=at[j],c=(z===2?C[e]:0.6)*Math.exp(-(u*u+v*v)/3-(r*r+g*g+b*b)/500);s+=c*(z===2?A2[e]:z);t+=c}
    A3[k]=t>0?s/t:A2[k]}
  for(let k=0;k<m;k++){
    const i=U[k],p=i*4,q=k*3,c=Math.min(1,C[k]*1.2);let a=A2[k]*c*0.6+A3[k]*(1-c*0.6);a=(a-0.03)/0.94;a=a<0?0:a>1?1:a;out[i]=a*255+0.5;
    // the subject's colour here: what is left after the background's share is taken away, held near the sampled colour when little is left
    if(a>0.004){for(let z=0;z<3;z++){const v=(px[p+z]-(1-a)*B2[q+z])/a,t=Math.min(1,a*1.5);let f=F2[q+z]+(Math.max(0,Math.min(255,v))-F2[q+z])*t;fg[i*3+z]=f}}else{fg[i*3]=F2[q];fg[i*3+1]=F2[q+1];fg[i*3+2]=F2[q+2]}
  }
  return {alpha:out,fg,band:T};
}

/* ================= the window ================= */
const $=(q)=>document.querySelector(q),S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI;
const ico=(n)=>{try{return window.ico(n)||''}catch(e){return ''}},clamp=(v,a,b)=>v<a?a:v>b?b:v,toast=(m)=>{try{C().toast(m)}catch(e){}};
const DEF={radius:0,smart:false,smooth:0,feather:0,contrast:0,shift:0,clean:false,amount:100};
const VIEWS=[['onion','Onion skin'],['overlay','Red overlay'],['black','On black'],['white','On white'],['bw','Black and white'],['layers','On the other layers']];
const TOOLS=[['quick','quick-select','Quick selection','W','Paint over the subject — the selection grows to its edges'],['refine','sparkles','Refine edge brush','R','Paint over hair, fur or anything soft'],['brush','brush','Brush','B','Paint what belongs to the subject'],['lasso','lasso','Lasso','L','Circle an area to add'],['hand','hand','Hand','H','Drag to move the view'],['zoom','zoom-in','Zoom','Z','Click to zoom in, Alt+click to zoom out']];
let M=null,box=null;
const keep=(()=>{try{return JSON.parse(localStorage.getItem('supMatte')||'{}')||{}}catch(e){return {}}})();
const save=()=>{try{localStorage.setItem('supMatte',JSON.stringify({view:M.view,vop:M.vop,out:M.out,size:M.size}))}catch(e){}};
const isOpen=()=>!!M;

/* ---------- the math runs beside the page, or in it when that isn't allowed ---------- */
let wk=null,wkOK=true,jobN=0;const jobs=new Map();
function runCore(J){
  const local=()=>new Promise(r=>setTimeout(()=>r(matteCore(J)),20));if(!wkOK)return local();
  try{if(!wk){wk=new Worker(URL.createObjectURL(new Blob([matteCore.toString()+';onmessage=(e)=>{const r=matteCore(e.data);postMessage({id:e.data.id,r},[r.alpha.buffer,r.fg.buffer,r.band.buffer])}'],{type:'text/javascript'})));
      wk.onmessage=(e)=>{const j=jobs.get(e.data.id);jobs.delete(e.data.id);if(j)j.ok(e.data.r)};wk.onerror=(e)=>{try{e.preventDefault()}catch(_){}wkOK=false;wk=null;for(const j of jobs.values())j.bad();jobs.clear()}}
  }catch(e){wkOK=false;return local()}
  return new Promise((ok)=>{const id=++jobN;jobs.set(id,{ok,bad:()=>local().then(ok)});wk.postMessage(Object.assign({id},J))});
}

/* ---------- opening ---------- */
function open(o){
  if(M)return;o=o||{};if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit();
  const W=S().docW,H=S().docH,A=C().getActive(),leaf=A&&!C().isGroup(A)&&!A.adj?A:null,fromMask=!!(o.mask||(leaf&&S().paintingTarget==='mask'))&&A&&A.mask;
  // the picture to look at: the active layer by itself, or everything when that has nothing to show
  const img=C().mkCanvas(W,H),g=img.getContext('2d',{willReadFrequently:true});let own=false;
  if(leaf&&!o.all){C().drawUnit(g,[Object.assign({},leaf,{opacity:1,visible:true,blend:'source-over',clip:false,mask:null,fx:null,fill:1})]);const b=C().alphaBounds(img,8);own=!!b&&b.w*b.h>64}
  if(!own){g.clearRect(0,0,W,H);C().drawList(g,S().layers)}
  const px=g.getImageData(0,0,W,H).data,a0=new Uint8Array(W*H);let from=null;
  if(fromMask){from=C().mkCanvas(W,H);const q=from.getContext('2d');q.fillStyle='#000';q.fillRect(0,0,W,H);q.drawImage(A.mask,0,0);const d=q.getImageData(0,0,W,H).data;for(let i=0;i<a0.length;i++)a0[i]=d[i*4]}
  else if(C().hasSel()){const d=C().selCanvas.getContext('2d').getImageData(0,0,W,H).data;for(let i=0;i<a0.length;i++)a0[i]=d[i*4+3]}
  M={W,H,img,px,own,L:leaf&&own?leaf:null,fromMask,a0,br:new Uint8Array(W*H),al:new Uint8Array(a0),fg:null,band:null,p:Object.assign({},DEF),view:keep.view||'onion',vop:keep.vop==null?50:keep.vop,out:fromMask?'mask':keep.out||'selection',size:keep.size||Math.max(12,Math.round(Math.max(W,H)/40)),tool:'quick',
    z:1,x:0,y:0,undo:[],redo:[],fin:C().mkCanvas(W,H),fc:null,under:null,run:0,busy:false};
  if(M.out==='mask'&&!A)M.out='selection';build();fit();refine();draw();if(!a0.some(v=>v>127))hint(window.SupNoAI&&window.SupNoAI.on?'Paint over the subject to select it':'Paint over the subject to select it, or press Select subject');
}
function close(){if(!M)return;save();M=null;removeEventListener('resize',resize);window.SupKeys.own=null;if(box){box.remove();box=null}C().render()}
const hint=(t)=>{const e=box&&box.querySelector('#smHint');if(e)e.textContent=t||(TOOLS.find(q=>q[0]===M.tool)||[])[4]||''};

/* ---------- working it out ---------- */
let tm=0;
function matte(wait){clearTimeout(tm);tm=setTimeout(go,wait==null?160:wait)}
async function go(){
  if(!M)return;const W=M.W,H=M.H,a0=M.a0,br=M.br,R=M.p.radius,me=++M.run,B=M;let x0=W,y0=H,x1=-1,y1=-1;const hit=(x,y)=>{if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y};
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){if(br[i]===1)hit(x,y);else if(R>0&&((x>0&&(a0[i]>127)!==(a0[i-1]>127))||(y>0&&(a0[i]>127)!==(a0[i-W]>127))))hit(x,y)}
  if(x1<0){M.al=new Uint8Array(a0);M.fg=null;M.band=null;refine();return}
  const pad=Math.ceil(R)+110;x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);x1=Math.min(W-1,x1+pad);y1=Math.min(H-1,y1+pad);const w=x1-x0+1,h=y1-y0+1,px=new Uint8ClampedArray(w*h*4),a=new Uint8Array(w*h),b=new Uint8Array(w*h);
  for(let y=0;y<h;y++){const s=(y+y0)*W+x0;px.set(M.px.subarray(s*4,(s+w)*4),y*w*4);a.set(a0.subarray(s,s+w),y*w);b.set(br.subarray(s,s+w),y*w)}
  busy(true);let r=null;try{r=await runCore({w,h,px,a0:a,br:b,radius:R,smart:M.p.smart})}catch(e){console.warn(e)}
  if(M!==B||me!==M.run)return;busy(false);if(!r)return;
  M.al=new Uint8Array(M.a0);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(r.band[i]===2)M.al[(y+y0)*W+x+x0]=r.alpha[i]}
  M.fg={x:x0,y:y0,w,h,c:r.fg,t:r.band};M.fc=null;M.edge=null;refine();
}
function busy(on){M.busy=on;const e=box&&box.querySelector('#smBusy');if(e)e.style.visibility=on?'visible':'hidden'}
// three box blurs are as good as a gaussian; works on one channel
function blur(a,W,H,r){
  r=Math.max(0,r);if(r<0.3)return a;const q=Math.max(1,Math.round(r*0.95));let s=Float32Array.from(a),t=new Float32Array(s.length);const n=2*q+1;
  for(let p=0;p<3;p++){for(let y=0;y<H;y++){const o=y*W;let v=s[o]*(q+1);for(let k=0;k<q;k++)v+=s[o+Math.min(W-1,k)];for(let x=0;x<W;x++){v+=s[o+Math.min(W-1,x+q)]-(x>0?s[o+Math.max(0,x-q-1)]:s[o]);t[o+x]=v/n}}
    for(let x=0;x<W;x++){let v=t[x]*(q+1);for(let k=0;k<q;k++)v+=t[Math.min(H-1,k)*W+x];for(let y=0;y<H;y++){v+=t[Math.min(H-1,y+q)*W+x]-(y>0?t[Math.max(0,y-q-1)*W+x]:t[x]);s[y*W+x]=v/n}}}
  return s;
}
// Global refinements: smooth, feather, contrast, shift
function refined(){
  const p=M.p,W=M.W,H=M.H;let a=M.al;if(!p.smooth&&!p.feather&&!p.contrast&&!p.shift)return a;
  if(p.smooth){const b=blur(a,W,H,0.5+p.smooth*0.07),k=1+p.smooth*0.05,o=new Float32Array(b.length);for(let i=0;i<b.length;i++)o[i]=clamp((b[i]-127.5)*k+127.5,0,255);a=o}
  if(p.feather)a=blur(a,W,H,p.feather/2);
  if(p.contrast){const k=1/(1-p.contrast/100*0.985),o=new Float32Array(a.length);for(let i=0;i<a.length;i++)o[i]=clamp((a[i]-127.5)*k+127.5,0,255);a=o}
  if(p.shift){const e=p.shift/100,b=blur(a,W,H,0.6+Math.abs(e)*3+p.feather*Math.abs(e)*0.2),k=Math.abs(e)*0.85,o=new Float32Array(a.length);for(let i=0;i<a.length;i++){const v=(e>0?Math.max(a[i],b[i]):Math.min(a[i],b[i]))/255;o[i]=clamp(e>0?v/(1-k):(v-k)/(1-k),0,1)*255}a=o}
  return a;
}
let rq=0;
function refine(){if(!M||rq)return;rq=requestAnimationFrame(()=>{rq=0;if(!M)return;const a=refined(),g=M.fin.getContext('2d'),im=g.createImageData(M.W,M.H),d=im.data;for(let i=0,j=0;i<a.length;i++,j+=4){d[j]=d[j+1]=d[j+2]=255;d[j+3]=a[i]}g.putImageData(im,0,0);M.cut=null;draw()})}
// the picture with the background's tint taken out of soft pixels
function cleaned(){
  if(!M.p.clean||!M.fg)return M.img;if(M.fc)return M.fc;const c=C().cloneCanvas(M.img),g=c.getContext('2d',{willReadFrequently:true}),f=M.fg,im=g.getImageData(f.x,f.y,f.w,f.h),d=im.data,k=M.p.amount/100;
  for(let i=0;i<f.t.length;i++)if(f.t[i]===2){const j=i*4,q=i*3;d[j]+=(f.c[q]-d[j])*k;d[j+1]+=(f.c[q+1]-d[j+1])*k;d[j+2]+=(f.c[q+2]-d[j+2])*k}g.putImageData(im,f.x,f.y);return M.fc=c;
}

/* ---------- drawing the view ---------- */
let dq=0;const cv=()=>box&&box.querySelector('#smCv');let tmp=null;
function draw(){if(!M||dq)return;dq=requestAnimationFrame(()=>{dq=0;if(M)paint()})}
function layerView(){ // what lies under the subject once it is cut out
  if(M.under)return M.under;const c=C().mkCanvas(M.W,M.H),g=c.getContext('2d'),L=M.L,list=[];const w=(a)=>{for(const q of a){if(q===L)return true;if(C().isGroup(q)&&L&&C().findItem(L.id,q.children)){w(q.children);return true}list.push(q)}return false};w(S().layers);if(L)C().drawList(g,list);return M.under=c;
}
function paint(){
  const c=cv();if(!c)return;const g=c.getContext('2d'),w=c.width,h=c.height,k=devicePixelRatio||1,z=M.z*k,T=(q)=>{q.setTransform(z,0,0,z,M.x*k,M.y*k);q.imageSmoothingEnabled=z<4;q.imageSmoothingQuality='medium'},I=(q)=>q.setTransform(1,0,0,1,0,0);
  I(g);g.globalAlpha=1;g.clearRect(0,0,w,h);const X=M.x*k,Y=M.y*k,DW=M.W*z,DH=M.H*z;g.save();g.beginPath();g.rect(X,Y,DW,DH);g.clip();
  if(!tmp||tmp.width!==w||tmp.height!==h)tmp=C().mkCanvas(w,h);const t=tmp.getContext('2d'),v=M.orig?'layerOnly':M.view;
  const cut=()=>{I(t);t.globalCompositeOperation='source-over';t.clearRect(0,0,w,h);T(t);t.drawImage(cleaned(),0,0);t.globalCompositeOperation='destination-in';t.drawImage(M.fin,0,0);t.globalCompositeOperation='source-over';I(g);g.drawImage(tmp,0,0)};
  const chk=()=>{I(g);const s=8*k;g.fillStyle='#fff';g.fillRect(X,Y,DW,DH);g.fillStyle='#d5d5d8';for(let y=Math.max(0,Math.floor(Y/s));y*s<Math.min(h,Y+DH);y++)for(let x=Math.max(0,Math.floor(X/s));x*s<Math.min(w,X+DW);x++)if((x+y)&1)g.fillRect(x*s,y*s,s,s)};
  if(v==='layerOnly'){chk();T(g);g.drawImage(M.img,0,0)}
  else if(v==='onion'){chk();T(g);g.globalAlpha=1-M.vop/100;g.drawImage(M.img,0,0);g.globalAlpha=1;cut()}
  else if(v==='overlay'){chk();T(g);g.drawImage(M.img,0,0);I(t);t.globalCompositeOperation='copy';t.fillStyle='#ff2222';t.fillRect(0,0,w,h);T(t);t.globalCompositeOperation='destination-out';t.drawImage(M.fin,0,0);t.globalCompositeOperation='source-over';I(g);g.globalAlpha=0.2+M.vop/100*0.75;g.drawImage(tmp,0,0);g.globalAlpha=1}
  else if(v==='bw'){I(g);g.fillStyle='#000';g.fillRect(X,Y,DW,DH);T(g);g.drawImage(M.fin,0,0)}
  else if(v==='layers'){chk();T(g);g.drawImage(layerView(),0,0);cut()}
  else{const o=v==='black'?'#000':'#fff';I(g);chk();T(g);g.globalAlpha=1;g.drawImage(M.img,0,0);I(g);g.globalAlpha=0.35+M.vop/100*0.65;g.fillStyle=o;g.fillRect(X,Y,DW,DH);g.globalAlpha=1;cut()}
  if(M.showEdge&&M.fg){if(!M.edge){const f=M.fg,e=C().mkCanvas(f.w,f.h),q=e.getContext('2d'),im=q.createImageData(f.w,f.h);for(let i=0;i<f.t.length;i++)if(f.t[i]===2){im.data[i*4]=60;im.data[i*4+1]=130;im.data[i*4+2]=255;im.data[i*4+3]=120}q.putImageData(im,0,0);M.edge=e}T(g);g.drawImage(M.edge,M.fg.x,M.fg.y)}
  const D=M.d;if(D&&D.pts&&D.kind!=='lasso'){T(g);g.lineCap=g.lineJoin='round';g.strokeStyle=D.sub?'rgba(255,80,80,.45)':D.kind==='refine'?'rgba(70,150,255,.5)':'rgba(90,220,130,.45)';g.lineWidth=M.size;g.beginPath();D.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(D.pts.length===1)g.lineTo(D.pts[0][0]+0.01,D.pts[0][1]);g.stroke()}
  if(D&&D.grow){T(g);g.globalAlpha=.55;g.drawImage(D.grow,0,0,M.W,M.H);g.globalAlpha=1}
  if(D&&D.kind==='lasso'){T(g);g.lineWidth=1.5/M.z;g.strokeStyle='#fff';g.beginPath();D.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.stroke();g.setLineDash([4/M.z,4/M.z]);g.strokeStyle='#000';g.stroke();g.setLineDash([])}
  g.restore();
  if(M.cur&&['quick','refine','brush'].includes(M.tool)&&!M.pan){I(g);const r=M.size/2*z,x=M.cur[0]*k,y=M.cur[1]*k;g.lineWidth=k;g.strokeStyle='#000a';g.beginPath();g.arc(x,y,r+k,0,7);g.stroke();g.strokeStyle='#fff';g.beginPath();g.arc(x,y,r,0,7);g.stroke();g.beginPath();g.moveTo(x-3*k,y);g.lineTo(x+3*k,y);if(!M.alt&&M.mode!=='sub'){g.moveTo(x,y-3*k);g.lineTo(x,y+3*k)}g.stroke()}
  const e=box.querySelector('#smZ');if(e)e.textContent=Math.round(M.z*100)+'%';
}
function resize(){const c=cv();if(!c||!M)return;const r=c.parentElement.getBoundingClientRect(),k=devicePixelRatio||1,w=Math.max(1,Math.round(r.width*k)),h=Math.max(1,Math.round(r.height*k));if(c.width!==w||c.height!==h){c.width=w;c.height=h}draw()}
function fit(){resize();const r=cv().parentElement.getBoundingClientRect();M.z=clamp(Math.min((r.width-60)/M.W,(r.height-60)/M.H),0.02,8);M.x=(r.width-M.W*M.z)/2;M.y=(r.height-M.H*M.z)/2;draw()}
function zoomAt(f,x,y){const z=clamp(M.z*f,0.02,32),q=z/M.z;M.x=x-(x-M.x)*q;M.y=y-(y-M.y)*q;M.z=z;draw()}

/* ---------- tools ---------- */
const doc=(x,y)=>[(x-M.x)/M.z,(y-M.y)/M.z];
function touch(x0,y0,x1,y1){x0=clamp(Math.floor(x0),0,M.W);y0=clamp(Math.floor(y0),0,M.H);x1=clamp(Math.ceil(x1),0,M.W);y1=clamp(Math.ceil(y1),0,M.H);if(x1<=x0||y1<=y0)return null;return {x:x0,y:y0,w:x1-x0,h:y1-y0}}
const grab=(b)=>{const a=new Uint8Array(b.w*b.h),r=new Uint8Array(b.w*b.h);for(let y=0;y<b.h;y++){const s=(y+b.y)*M.W+b.x;a.set(M.a0.subarray(s,s+b.w),y*b.w);r.set(M.br.subarray(s,s+b.w),y*b.w)}return {b,a,r}};
const back=(q)=>{const o=grab(q.b);for(let y=0;y<q.b.h;y++){const s=(y+q.b.y)*M.W+q.b.x;M.a0.set(q.a.subarray(y*q.b.w,(y+1)*q.b.w),s);M.br.set(q.r.subarray(y*q.b.w,(y+1)*q.b.w),s)}return o};
function step(b){M.undo.push(grab(b));if(M.undo.length>60)M.undo.shift();M.redo=[];sync()}
function undo(f){const a=f?M.redo:M.undo,o=f?M.undo:M.redo,q=a.pop();if(!q)return;o.push(back(q));matte(0);sync()}
// c: a white-on-clear picture of the area; fn(i, amount) changes one pixel
function stampArea(c,b,fn){const d=c.getContext('2d').getImageData(0,0,b.w,b.h).data;for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){const v=d[(y*b.w+x)*4+3];if(v)fn((y+b.y)*M.W+x+b.x,v)}}
function strokePic(pts,size,soft){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}const r=size/2+2,b=touch(x0-r,y0-r,x1+r,y1+r);if(!b)return null;const c=C().mkCanvas(b.w,b.h),g=c.getContext('2d',{willReadFrequently:true});g.translate(-b.x,-b.y);g.lineCap=g.lineJoin='round';g.lineWidth=size;g.strokeStyle='#fff';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));if(pts.length===1)g.lineTo(pts[0][0]+0.01,pts[0][1]);g.stroke();return {c,b}}
// quick selection: grows over like colours from under the brush and stops at edges
let ana=null;
function look(){if(ana&&ana.of===M.px)return ana;const s=Math.min(1,760/Math.max(M.W,M.H)),w=Math.max(1,Math.round(M.W*s)),h=Math.max(1,Math.round(M.H*s)),c=C().mkCanvas(w,h),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(M.img,0,0,w,h);const d=g.getImageData(0,0,w,h).data,n=w*h,L=new Float32Array(n*3);
  for(let i=0;i<n;i++){const r=d[i*4],q=d[i*4+1],b=d[i*4+2];L[i*3]=(0.299*r+0.587*q+0.114*b)*0.9;L[i*3+1]=(r-q)*0.65;L[i*3+2]=((r+q)/2-b)*0.5}return ana={of:M.px,s,w,h,L,A:d}}
function grow(D,p){
  const A=look(),w=A.w,h=A.h,L=A.L,cx=p[0]*A.s,cy=p[1]*A.s,r=Math.max(1,M.size*A.s/2);if(!D.acc)D.acc=new Uint8Array(w*h);const acc=D.acc,seed=[];let m0=0,m1=0,m2=0,c=0;
  for(let y=Math.max(0,Math.floor(cy-r));y<=Math.min(h-1,cy+r);y++)for(let x=Math.max(0,Math.floor(cx-r));x<=Math.min(w-1,cx+r);x++){if((x-cx)**2+(y-cy)**2>r*r)continue;const i=y*w+x;if(A.A[i*4+3]<20)continue;m0+=L[i*3];m1+=L[i*3+1];m2+=L[i*3+2];c++;seed.push(i)}
  if(!c)return;m0/=c;m1/=c;m2/=c;let v=0;for(const i of seed)v+=(L[i*3]-m0)**2+(L[i*3+1]-m1)**2+(L[i*3+2]-m2)**2;const t=Math.min(38,13+Math.sqrt(v/c)*1.7),R=(r*9)**2,st=[];for(const i of seed)if(!acc[i]){acc[i]=1;st.push(i)}
  while(st.length){const k=st.pop(),x=k%w,y=k/w|0;for(const j of [x>0?k-1:-1,x<w-1?k+1:-1,y>0?k-w:-1,y<h-1?k+w:-1]){if(j<0||acc[j]||A.A[j*4+3]<20)continue;const u=j%w,q=j/w|0;if((u-cx)**2+(q-cy)**2>R)continue;const a=L[j*3]-m0,b=L[j*3+1]-m1,e=L[j*3+2]-m2,f=L[j*3]-L[k*3],g=L[j*3+1]-L[k*3+1],i=L[j*3+2]-L[k*3+2];if(a*a+b*b+e*e<t*t&&f*f+g*g+i*i<t*t*0.5){acc[j]=1;st.push(j)}}}
  const o=D.grow||(D.grow=C().mkCanvas(w,h)),g=o.getContext('2d'),im=g.createImageData(w,h);for(let i=0;i<acc.length;i++)if(acc[i]){im.data[i*4]=D.sub?255:70;im.data[i*4+1]=D.sub?80:150;im.data[i*4+2]=D.sub?80:255;im.data[i*4+3]=255}g.putImageData(im,0,0);
}
function areaSet(c,sub,b){step(b);stampArea(c,b,(i,v)=>{if(sub)M.a0[i]=Math.min(M.a0[i],255-v);else M.a0[i]=Math.max(M.a0[i],v);if(v>127)M.br[i]=0})}
function finish(D){
  M.d=null;const sub=D.sub;
  if(D.kind==='refine'){const q=strokePic(D.pts,M.size);if(q){step(q.b);stampArea(q.c,q.b,(i,v)=>{if(v>90)M.br[i]=sub?2:1});matte(0)}}
  else if(D.kind==='brush'){const q=strokePic(D.pts,M.size);if(q){step(q.b);stampArea(q.c,q.b,(i,v)=>{M.a0[i]=sub?Math.min(M.a0[i],255-v):Math.max(M.a0[i],v);if(v>127)M.br[i]=2});matte(0)}}
  else if(D.kind==='lasso'&&D.pts.length>2){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const p of D.pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}const b=touch(x0-1,y0-1,x1+1,y1+1);if(b){const c=C().mkCanvas(b.w,b.h),g=c.getContext('2d',{willReadFrequently:true});g.translate(-b.x,-b.y);g.beginPath();D.pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fillStyle='#fff';g.fill();areaSet(c,sub,b);matte(0)}}
  else if(D.kind==='quick'&&D.acc){const A=look(),s=C().mkCanvas(A.w,A.h),q=s.getContext('2d'),im=q.createImageData(A.w,A.h);for(let i=0;i<D.acc.length;i++)if(D.acc[i])im.data[i*4]=im.data[i*4+1]=im.data[i*4+2]=im.data[i*4+3]=255;q.putImageData(im,0,0);
    const c=C().mkCanvas(M.W,M.H),g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(s,0,0,M.W,M.H);const r=Math.max(0.5,0.6/A.s),d=g.getImageData(0,0,M.W,M.H),a=new Uint8Array(M.W*M.H);for(let i=0;i<a.length;i++)a[i]=d.data[i*4+3];const f=blur(a,M.W,M.H,r);for(let i=0;i<a.length;i++)d.data[i*4+3]=clamp((f[i]-80)*1.7,0,255);g.putImageData(d,0,0);areaSet(c,sub,{x:0,y:0,w:M.W,h:M.H});matte(0)}
  draw();
}
function subject(){
  hint('Looking for the subject…');busy(true);setTimeout(()=>{try{const m=window.SupPro.segment({x0:M.W*0.02,y0:M.H*0.02,x1:M.W*0.98,y1:M.H*0.98});busy(false);if(!m){hint('No clear subject found — paint over it with Quick selection');return}step({x:0,y:0,w:M.W,h:M.H});const d=m.getContext('2d').getImageData(0,0,M.W,M.H).data;for(let i=0;i<M.a0.length;i++){M.a0[i]=d[i*4+3];M.br[i]=0}matte(0);hint('Now press Refine hair, or paint over the hair with the Refine edge brush')}catch(e){console.warn(e);busy(false);hint('That didn’t work here')}},30);
}
function hair(){M.p.radius=clamp(Math.round(Math.max(M.W,M.H)/55),8,60);M.p.smart=true;panel();matte(0);hint('For long strands, paint over them with the Refine edge brush (R)')}
function invert(){step({x:0,y:0,w:M.W,h:M.H});for(let i=0;i<M.a0.length;i++)M.a0[i]=255-M.a0[i];matte(0)}

/* ---------- pointer and keys ---------- */
function wire(c){
  const pos=(e)=>{const r=c.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  c.onpointerdown=(e)=>{e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();const p=pos(e);try{c.setPointerCapture(e.pointerId)}catch(_){}
    if(e.button===1||M.space||M.tool==='hand'){M.pan={p,x:M.x,y:M.y};c.style.cursor='grabbing';return}if(e.button!==0)return;if(M.tool==='zoom'){zoomAt(e.altKey?1/1.6:1.6,p[0],p[1]);return}
    const D=M.d={kind:M.tool,sub:(M.mode==='sub')!==e.altKey,pts:[doc(p[0],p[1])]};if(D.kind==='quick')grow(D,D.pts[0]);draw()};
  c.onpointermove=(e)=>{const p=pos(e);M.cur=p;M.alt=e.altKey;if(M.pan){M.x=M.pan.x+p[0]-M.pan.p[0];M.y=M.pan.y+p[1]-M.pan.p[1];draw();return}
    const D=M.d;if(D){const all=e.getCoalescedEvents?e.getCoalescedEvents():[e];for(const q of all.length?all:[e]){const s=pos(q),d=doc(s[0],s[1]),l=D.pts[D.pts.length-1];if(Math.hypot(d[0]-l[0],d[1]-l[1])*M.z<1.5)continue;D.pts.push(d);if(D.kind==='quick'){const z=D.last||D.pts[0];if(Math.hypot(d[0]-z[0],d[1]-z[1])>M.size*0.25){D.last=d;grow(D,d)}}}}draw()};
  c.onpointerup=c.onpointercancel=()=>{if(M.pan){M.pan=null;cursor();return}const D=M.d;if(D)finish(D)};c.onpointerleave=()=>{if(!M.d){M.cur=null;draw()}};
  c.onwheel=(e)=>{e.preventDefault();const p=pos(e);if(e.ctrlKey||e.metaKey||!e.shiftKey&&Math.abs(e.deltaY)>=50)zoomAt(Math.exp(-clamp(e.deltaY,-120,120)*(e.ctrlKey&&Math.abs(e.deltaY)<50?0.01:0.0022)),p[0],p[1]);else{M.x-=e.deltaX;M.y-=e.deltaY;draw()}};c.oncontextmenu=(e)=>e.preventDefault();
}
function cursor(){const c=cv();if(c)c.style.cursor=M.space||M.tool==='hand'?'grab':M.tool==='zoom'?'zoom-in':M.tool==='lasso'?'crosshair':'none'}
function key(e){
  if(!M)return;const t=e.target,typing=t&&/INPUT|SELECT|TEXTAREA/.test(t.tagName)&&t.type!=='range'&&t.type!=='checkbox',k=e.key,l=k.toLowerCase(),mod=e.ctrlKey||e.metaKey;if(t!==document.body&&!(t instanceof Node&&box.contains(t)))return;
  e.stopImmediatePropagation();if(k==='Escape'){e.preventDefault();if(typing)t.blur();else close();return}if(k==='Enter'){if(typing){t.blur();return}e.preventDefault();done();return}if(typing)return;
  if(mod){if(l==='z'){e.preventDefault();undo(e.shiftKey)}else if(l==='y'){e.preventDefault();undo(true)}else if(k==='0'){e.preventDefault();fit()}else if(k==='='||k==='+'){e.preventDefault();const r=cv().getBoundingClientRect();zoomAt(1.25,r.width/2,r.height/2)}else if(k==='-'){e.preventDefault();const r=cv().getBoundingClientRect();zoomAt(0.8,r.width/2,r.height/2)}return}
  if(k===' '){e.preventDefault();if(!M.space){M.space=true;cursor()}return}if(k==='Alt'){e.preventDefault();M.alt=true;draw();return}
  if(k==='['||k===']'){M.size=clamp(Math.round(M.size*(k===']'?1.2:1/1.2)+(k===']'?1:-1)),1,600);sync();draw();return}
  const T=TOOLS.find(q=>q[3].toLowerCase()===l);if(T){setTool(T[0]);return}if(l==='f'){const i=VIEWS.findIndex(q=>q[0]===M.view);M.view=VIEWS[(i+1)%VIEWS.length][0];panel();draw()}else if(l==='j'){M.showEdge=!M.showEdge;panel();draw()}else if(l==='p'){M.orig=!M.orig;panel();draw()}else if(l==='x'){M.mode=M.mode==='sub'?'add':'sub';sync();draw()}
}
function keyUp(e){if(!M)return;if(e.key===' '){M.space=false;cursor()}if(e.key==='Alt'){M.alt=false;draw()}}
function setTool(t){M.tool=t;sync();cursor();hint();draw()}

/* ---------- panels ---------- */
function sync(){
  if(!box)return;box.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===M.tool));const s=box.querySelector('#smSize');if(s&&document.activeElement!==s)s.value=M.size;const sr=box.querySelector('#smSizeR');if(sr)sr.value=Math.round(Math.sqrt(M.size)*10);
  box.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===(M.mode||'add')));box.querySelector('#smU').disabled=!M.undo.length;box.querySelector('#smR').disabled=!M.redo.length;
}
function panel(){
  const p=M.p,num=(k,l,a,b,u,tip)=>`<div class="adjR" title="${tip||''}"><label>${l}${u?' '+u:''}</label><input type="number" data-p="${k}" min="${a}" max="${b}" value="${p[k]}"><input type="range" data-p="${k}" min="${a}" max="${b}" value="${p[k]}" aria-label="${l}"></div>`,A=C().getActive(),can=!!M.L;
  box.querySelector('#smPane').innerHTML=`<div class="adj"><h4>View</h4><div class="adjS"><label>Show</label><select id="smV">${VIEWS.map(v=>`<option value="${v[0]}" ${v[0]===M.view?'selected':''}>${v[1]}</option>`).join('')}</select></div>
   ${M.view==='bw'||M.view==='layers'?'':`<div class="adjR"><label>${M.view==='onion'?'Transparency':'Opacity'} %</label><input type="number" id="smO" min="0" max="100" value="${M.vop}"><input type="range" id="smOR" min="0" max="100" value="${M.vop}" aria-label="View strength"></div>`}
   <label class="adjC"><input type="checkbox" id="smE" ${M.showEdge?'checked':''}> Show the edge area (J)</label><label class="adjC"><input type="checkbox" id="smP" ${M.orig?'checked':''}> Show the original (P)</label>
   <h4>Edge detection</h4>${num('radius','Radius',0,150,'px','How wide the band is that gets worked out pixel by pixel')}<label class="adjC" title="Narrow at crisp edges, wide at soft ones"><input type="checkbox" data-c="smart" ${p.smart?'checked':''}> Smart radius</label><button class="btn" id="smHair">${ico('sparkles')}<span>Refine hair</span></button>
   <h4>Whole edge</h4>${num('smooth','Smooth',0,100)}${num('feather','Feather',0,250,'px')}${num('contrast','Contrast',0,100,'%')}${num('shift','Shift edge',-100,100,'%','Minus pulls the edge in, plus pushes it out')}
   <h4>Output</h4><label class="adjC" title="Takes the old background’s tint out of hair and soft edges. Needs a new layer"><input type="checkbox" data-c="clean" ${p.clean?'checked':''}> Clean up edge colors</label>${p.clean?num('amount','Amount',0,100,'%'):''}
   <div class="adjS"><label>Send to</label><select id="smOut">${[['selection','Selection',1],['mask','Layer mask',!!A&&!A.adj],['layer','New layer',can||!M.L],['layerMask','New layer with a mask',can||!M.L]].map(o=>`<option value="${o[0]}" ${o[0]===M.out?'selected':''} ${o[2]?'':'disabled'}>${o[1]}</option>`).join('')}</select></div></div>`;
  const q=(s)=>box.querySelector(s);q('#smV').onchange=(e)=>{M.view=e.target.value;panel();draw()};for(const id of ['#smO','#smOR']){const e=q(id);if(e)e.oninput=()=>{M.vop=clamp(+e.value||0,0,100);const o=q(id==='#smO'?'#smOR':'#smO');o.value=M.vop;draw()}}
  q('#smE').onchange=(e)=>{M.showEdge=e.target.checked;draw()};q('#smP').onchange=(e)=>{M.orig=e.target.checked;draw()};q('#smHair').onclick=hair;q('#smOut').onchange=(e)=>{M.out=e.target.value;if(M.p.clean&&!/^layer/.test(M.out)){M.p.clean=false;panel();refine()}};
  box.querySelectorAll('#smPane [data-p]').forEach(i=>i.oninput=()=>{const k=i.dataset.p,v=clamp(+i.value||0,+i.min,+i.max);p[k]=v;box.querySelectorAll(`#smPane [data-p="${k}"]`).forEach(z=>{if(z!==i)z.value=v});if(k==='radius')matte();else if(k==='amount'){M.fc=null;draw()}else refine()});
  box.querySelectorAll('#smPane [data-c]').forEach(i=>i.onchange=()=>{const k=i.dataset.c;p[k]=i.checked;if(k==='clean'){M.fc=null;if(p.clean&&!/^layer/.test(M.out))M.out='layerMask';if(p.clean&&!p.radius&&!M.fg){p.radius=4;matte(0)}panel();draw()}else matte(0)});
}
function build(){
  try{window.SupAdjust.css()}catch(e){}box=document.createElement('div');box.id='smWin';box.setAttribute('role','dialog');box.setAttribute('aria-label','Select and Mask');box.tabIndex=-1;
  box.innerHTML=`<div class="smTop"><b>${ico('square-dashed')} Select and Mask</b><span class="smG"><button class="i" data-mode="add" title="Add (Alt subtracts · X switches)" aria-label="Add">${ico('plus')}</button><button class="i" data-mode="sub" title="Subtract" aria-label="Subtract">${ico('minus')}</button></span><label>Size <input type="number" id="smSize" min="1" max="600"></label><input type="range" id="smSizeR" min="10" max="245" aria-label="Brush size">
     <button class="btn" id="smSub" data-ai>${ico('user-round')}<span>Select subject</span></button><button class="btn" id="smInv">${ico('contrast')}<span>Invert</span></button><button class="i" id="smU" title="Undo (Ctrl+Z)" aria-label="Undo">${ico('undo-2')}</button><button class="i" id="smR" title="Redo (Ctrl+Shift+Z)" aria-label="Redo">${ico('redo-2')}</button><span class="smGap"></span><button class="btn" id="smNo">Cancel</button><button class="btn primary" id="smOk">OK</button></div>
   <div class="smMid"><div class="smTools" role="toolbar" aria-label="Tools">${TOOLS.map(t=>`<button class="i" data-tool="${t[0]}" title="${t[2]} (${t[3]})" aria-label="${t[2]}">${ico(t[1])}</button>`).join('')}</div><div class="smView"><canvas id="smCv"></canvas></div><div id="smPane"></div></div>
   <div class="smBot"><span id="smHint"></span><span style="flex:1"></span><span id="smBusy">${ico('loader-circle')} Working out the edge…</span><button class="i" id="smFit" title="Fit (Ctrl+0)" aria-label="Fit">${ico('maximize-2')}</button><b id="smZ"></b></div>`;
  document.body.appendChild(box);const q=(s)=>box.querySelector(s);box.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));box.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{M.mode=b.dataset.mode;sync()});
  q('#smSize').oninput=(e)=>{M.size=clamp(+e.target.value||1,1,600);sync();draw()};q('#smSizeR').oninput=(e)=>{M.size=Math.max(1,Math.round((e.target.value/10)**2));sync();draw()};q('#smSub').onclick=subject;q('#smInv').onclick=invert;q('#smU').onclick=()=>undo();q('#smR').onclick=()=>undo(true);q('#smNo').onclick=close;q('#smOk').onclick=done;q('#smFit').onclick=fit;
  for(const ev of ['pointerdown','pointerup','wheel','dblclick','contextmenu','paste','copy','dragover','drop'])box.addEventListener(ev,(e)=>e.stopPropagation());
  addEventListener('resize',resize);window.SupKeys.own={down:key,up:keyUp};wire(cv());busy(false);panel();sync();cursor();hint();box.focus({preventScroll:true});
}

/* ---------- handing over ---------- */
async function done(){
  if(!M||M.closing)return;M.closing=true;clearTimeout(tm);if(M.run&&M.busy){const t0=performance.now();while(M&&M.busy&&performance.now()-t0<15000)await new Promise(r=>setTimeout(r,40))}
  if(!M)return;const a=refined(),W=M.W,H=M.H,g=M.fin.getContext('2d'),im=g.createImageData(W,H),d=im.data;let any=false;for(let i=0,j=0;i<a.length;i++,j+=4){d[j]=d[j+1]=d[j+2]=255;d[j+3]=a[i];if(a[i]>1)any=true}g.putImageData(im,0,0);
  const out=M.out,A=C().getActive(),fin=M.fin,pic=cleaned(),L=M.L,clean=M.p.clean;if(!any){M.closing=false;hint('Nothing is selected yet');return}close();
  const maskOf=()=>{const m=C().mkCanvas(W,H),q=m.getContext('2d');q.fillStyle='#000';q.fillRect(0,0,W,H);q.drawImage(fin,0,0);return m};
  if(out==='selection'){UI().setSelection(fin,'replace');C().pushHistory('Select and Mask')}
  else if(out==='mask'){if(!A)return;A.mask=maskOf();A.maskOff=undefined;A.maskFeather=0;A.maskDensity=100;C().selClear(true);S().paintingTarget='mask';C().pushHistory('Select and Mask')}
  else{ // a copy without its background goes above the original, which is hidden
    const N=C().freshLeaf((L?L.name:'Cutout')+' copy',C().mkCanvas(W,H)),q=N.canvas.getContext('2d');q.drawImage(pic,0,0);if(out==='layer'){q.globalCompositeOperation='destination-in';q.drawImage(fin,0,0);q.globalCompositeOperation='source-over';const b=C().alphaBounds(N.canvas,0);if(b){const t=C().mkCanvas(b.w,b.h);t.getContext('2d').drawImage(N.canvas,-b.x,-b.y);N.canvas=t;N.x=b.x;N.y=b.y}}else N.mask=maskOf();
    if(L){N.opacity=L.opacity==null?1:L.opacity;N.fill=L.fill==null?1:L.fill;N.blend=L.blend||'source-over';N.fx=C().deepFx(L.fx);N.clip=!!L.clip;const p=C().parentOf(L.id);p.arr.splice(p.idx+1,0,N);L.visible=false}else S().layers.push(N);
    S().activeId=N.id;S().paintingTarget='layer';C().selClear(true);C().pushHistory('Select and Mask')}
  C().render();try{window.refreshLayersUI();UI().refreshInspector();UI().buildOptions()}catch(e){}
}
const css=document.createElement('style');css.textContent=`
#smWin{position:fixed;inset:0;z-index:480;display:flex;flex-direction:column;background:var(--bg,#16161a);color:var(--txt,#e6e6ea);font:12px/1.4 Inter,"Segoe UI",system-ui,sans-serif;outline:none}
.smTop,.smBot{display:flex;align-items:center;gap:10px;padding:7px 12px;background:var(--panel,#1c1c21);flex:none}.smTop{border-bottom:1px solid var(--line,#2c2d33)}.smBot{border-top:1px solid var(--line,#2c2d33);min-height:30px;padding:3px 12px;color:var(--dim,#9a9aa5)}.smTop b{display:flex;align-items:center;gap:7px;margin-right:12px;font-size:13px}.smTop b svg{width:17px;height:17px}.smTop label{display:flex;align-items:center;gap:6px;color:var(--dim,#9a9aa5)}.smTop input[type=number]{width:58px;height:26px;background:var(--panel2,#141519);border:1px solid var(--line2,#3a3b42);border-radius:min(var(--rad,0px),4px);color:inherit;padding:0 6px}.smTop input[type=range]{width:110px}
.smTop .btn{display:inline-flex;align-items:center;gap:6px;padding:4px 11px;font-size:12px}.smTop .btn svg,#smPane .btn svg{width:15px;height:15px}.smG{display:inline-flex;gap:2px}
#smWin button.i{width:30px;height:30px;display:grid;place-items:center;background:transparent;border:1px solid transparent;border-radius:min(var(--rad,0px),4px);color:inherit;cursor:pointer;padding:0}#smWin button.i svg{width:17px;height:17px}#smWin button.i:hover{background:#ffffff12}#smWin button.i.on{background:color-mix(in srgb,var(--acc,#3d7bff) 30%,transparent);border-color:var(--acc,#3d7bff)}#smWin button.i:disabled{opacity:.35}
.smMid{flex:1;display:flex;min-height:0}.smTools{display:flex;flex-direction:column;gap:3px;padding:8px 6px;background:var(--panel,#1c1c21);border-right:1px solid var(--line,#2c2d33)}.smView{flex:1;min-width:0;position:relative;overflow:hidden;background:var(--view,#0b0b0d);touch-action:none}.smView canvas{position:absolute;inset:0;width:100%;height:100%;touch-action:none}
#smPane{width:272px;flex:none;overflow:auto;padding:4px 14px 16px;background:var(--panel,#1c1c21);border-left:1px solid var(--line,#2c2d33)}#smPane h4{margin:12px 0 0;font-size:11px;letter-spacing:.04em;text-transform:uppercase;color:var(--dim,#9a9aa5);font-weight:600}#smPane .btn{display:inline-flex;align-items:center;justify-content:center;gap:6px}
#smBusy{display:inline-flex;align-items:center;gap:6px;color:var(--txt,#e6e6ea)}#smBusy svg{width:14px;height:14px;animation:smSpin 1s linear infinite}@keyframes smSpin{to{transform:rotate(360deg)}}
@media(max-width:820px){#smPane{width:210px}.smTop .btn span{display:none}.smTop input[type=range]{display:none}}
.smGap{flex:1}
@media(max-width:620px){.smTop{flex-wrap:wrap;gap:6px 8px;padding:6px 8px}.smTop>*{order:4}.smTop b{order:0;flex:1;margin:0}.smTop #smNo{order:1}.smTop #smOk{order:2}.smTop .smGap{order:3;flex:0 0 100%;height:0}
.smMid{flex-direction:column}.smTools{flex-direction:row;padding:4px 8px;overflow-x:auto;border-right:0;border-bottom:1px solid var(--line,#2c2d33)}#smPane{width:auto;max-height:36vh;border-left:0;border-top:1px solid var(--line,#2c2d33)}.smBot{flex-wrap:wrap}}`;document.head.appendChild(css);
// a button on the options bar of every selection tool
const SELT=['rectsel','ellipsesel','lasso','polylasso','wand','objsel','quicksel'];
const optBtn=(t)=>SELT.includes(t)&&!S().lassoEdit?`<button class="iconBtn" id="optMatte" title="Clean edges, hair and fur (Ctrl+Alt+R)">${ico('scan')}<span>Select and Mask…</span></button>`:'',optWire=(e)=>{const b=e.querySelector('#optMatte');if(b)b.onclick=()=>open()};
(window.SupOptExt=window.SupOptExt||[]).push({tools:SELT,html:optBtn,wire:optWire});
window.SupMatte={optBtn,optWire,open,close,isOpen,core:matteCore,_t:{get M(){return M},go,refined,done,setTool,finish,panel,matte}};
})();
