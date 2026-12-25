/* Supreme UV — unfolds 3D models onto a flat picture: cutting into pieces, flattening, packing, checking.
   Works on plain arrays (no three.js), so it can be tested on its own. Exposes window.SupUV. The editor is in supreme-uvedit.js. */
(function(){
"use strict";
function LIB(){
/* points at the same place get the same number (the first one's index) */
function weld(pos,eps){
  const n=pos.length/3|0;let lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i++)for(let c=0;c<3;c++){const v=pos[i*3+c];if(v<lo[c])lo[c]=v;if(v>hi[c])hi[c]=v}
  const size=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2],1e-9),q=1/(eps||size*2e-6);let cap=16;while(cap<n*2)cap*=2;
  const tab=new Int32Array(cap).fill(-1),id=new Int32Array(n),K=new Int32Array(n*3);
  for(let i=0;i<n;i++){const a=K[i*3]=Math.round((pos[i*3]-lo[0])*q),b=K[i*3+1]=Math.round((pos[i*3+1]-lo[1])*q),c=K[i*3+2]=Math.round((pos[i*3+2]-lo[2])*q);
    let h=(Math.imul(a,73856093)^Math.imul(b,19349663)^Math.imul(c,83492791))>>>0&(cap-1);
    for(;;){const j=tab[h];if(j<0){tab[h]=i;id[i]=i;break}if(K[j*3]===a&&K[j*3+1]===b&&K[j*3+2]===c){id[i]=j;break}h=(h+1)&(cap-1)}}
  return id;
}
/* for each side of each triangle: the triangle on the other side (-1: none, or more than two meet there) */
function neighbours(idx,id){
  const T=idx.length/3|0,nb=new Int32Array(T*3).fill(-1),M=new Map(),N=id.length;
  for(let f=0;f<T;f++)for(let k=0;k<3;k++){const a=id[idx[f*3+k]],b=id[idx[f*3+(k+1)%3]],c=id[idx[f*3+(k+2)%3]];if(a===b||b===c||a===c)continue; // a triangle without area connects nothing
    const key=a<b?a*N+b:b*N+a,e=M.get(key);
    if(e===undefined)M.set(key,f*3+k);else if(e>=0){if(((e/3)|0)!==f){nb[f*3+k]=(e/3)|0;nb[e]=f}M.set(key,-1-e)}else{const o=-1-e,p=nb[o];nb[o]=-1;if(p>=0)for(let j=0;j<3;j++)if(nb[p*3+j]===((o/3)|0))nb[p*3+j]=-1;M.set(key,-1e15)}}
  return nb;
}
function faceData(pos,idx){
  const T=idx.length/3|0,N=new Float32Array(T*3),A=new Float32Array(T),C=new Float32Array(T*3);
  for(let f=0;f<T;f++){const a=idx[f*3]*3,b=idx[f*3+1]*3,c=idx[f*3+2]*3,ax=pos[a],ay=pos[a+1],az=pos[a+2],ux=pos[b]-ax,uy=pos[b+1]-ay,uz=pos[b+2]-az,vx=pos[c]-ax,vy=pos[c+1]-ay,vz=pos[c+2]-az,x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.sqrt(x*x+y*y+z*z);
    A[f]=l/2;if(l>0){N[f*3]=x/l;N[f*3+1]=y/l;N[f*3+2]=z/l}C[f*3]=ax+(ux+vx)/3;C[f*3+1]=ay+(uy+vy)/3;C[f*3+2]=az+(uz+vz)/3}
  return {N,A,C};
}
/* small binary heap of (cost, face, chart) */
function heap(){
  const c=[],f=[],k=[];return {get n(){return c.length},push(co,fa,ch){let i=c.length;c.push(co);f.push(fa);k.push(ch);while(i){const p=(i-1)>>1;if(c[p]<=co)break;c[i]=c[p];f[i]=f[p];k[i]=k[p];i=p}c[i]=co;f[i]=fa;k[i]=ch},
    pop(){const r=[c[0],f[0],k[0]],co=c.pop(),fa=f.pop(),ch=k.pop(),n=c.length;if(n){let i=0;for(;;){let j=i*2+1;if(j>=n)break;if(j+1<n&&c[j+1]<c[j])j++;if(c[j]>=co)break;c[i]=c[j];f[i]=f[j];k[i]=k[j];i=j}c[i]=co;f[i]=fa;k[i]=ch}return r}};
}
/* Cuts the surface into pieces that are flat enough to unfold: triangles join the piece whose direction they fit best. */
function segment(idx,nb,F,opt){
  const T=idx.length/3|0,lim=Math.cos((opt.angle||66)*Math.PI/180),sharp=Math.cos((opt.sharp||80)*Math.PI/180),{N,A,C}=F,cuts=opt.cuts;let chart=new Int32Array(T).fill(-1);
  const order=Array.from({length:T},(_,i)=>i).sort((a,b)=>A[b]-A[a]);let seeds=[],nrm=[],cen=[],size=0;for(let f=0;f<T;f++)size+=A[f];size=Math.sqrt(size)||1;
  const rounds=T>120000?1:T>40000?2:3;
  for(let r=0;r<rounds;r++){
    chart.fill(-1);const H=heap(),sum=seeds.map(()=>[0,0,0]);nrm=nrm.slice(0,seeds.length);
    const cost=(f,k)=>{const d=N[f*3]*nrm[k][0]+N[f*3+1]*nrm[k][1]+N[f*3+2]*nrm[k][2],s=cen[k],e=Math.hypot(C[f*3]-s[0],C[f*3+1]-s[1],C[f*3+2]-s[2])/size;return A[f]>0?(d<lim?9:1-d+e*.18):0};
    const add=(f,k)=>{chart[f]=k;const w=A[f];sum[k][0]+=N[f*3]*w;sum[k][1]+=N[f*3+1]*w;sum[k][2]+=N[f*3+2]*w;for(let j=0;j<3;j++){const g=nb[f*3+j];if(g<0||chart[g]>=0||(cuts&&cuts[f*3+j]))continue;if(A[f]>0&&A[g]>0&&N[f*3]*N[g*3]+N[f*3+1]*N[g*3+1]+N[f*3+2]*N[g*3+2]<sharp)continue;const c=cost(g,k);if(c<9)H.push(c,g,k)}};
    const grow=()=>{while(H.n){const [c,f,k]=H.pop();if(chart[f]<0){if(!r&&sum[k]){const s=sum[k],l=Math.hypot(...s)||1;nrm[k]=[s[0]/l,s[1]/l,s[2]/l];if(cost(f,k)>=9)continue}add(f,k)}}};
    seeds.forEach((f,k)=>{if(chart[f]<0)add(f,k)});grow();
    for(const f of order){if(chart[f]>=0)continue;const k=seeds.length;seeds.push(f);nrm.push(A[f]>0?[N[f*3],N[f*3+1],N[f*3+2]]:[0,1,0]);cen.push([C[f*3],C[f*3+1],C[f*3+2]]);sum.push([0,0,0]);add(f,k);grow()}
    if(r===rounds-1)break;
    // the next round starts each piece at its middle
    const K=seeds.length,cs=Array.from({length:K},()=>[0,0,0,0]);for(let f=0;f<T;f++){const s=cs[chart[f]],w=A[f]||1e-12;s[0]+=C[f*3]*w;s[1]+=C[f*3+1]*w;s[2]+=C[f*3+2]*w;s[3]+=w}
    const big=cs.map((s,k)=>k).filter(k=>cs[k][3]>size*size*.002).slice(0,4000),ns=[],nn=[],nc=[],map=new Map(big.map((k,i)=>[k,i])),best=new Float64Array(big.length).fill(1e9),bf=new Int32Array(big.length).fill(-1);
    for(const k of big){const s=sum[k],l=Math.hypot(...s)||1;nn.push([s[0]/l,s[1]/l,s[2]/l]);nc.push([cs[k][0]/cs[k][3],cs[k][1]/cs[k][3],cs[k][2]/cs[k][3]])}
    nrm=nn;cen=nc;for(let f=0;f<T;f++){const i=map.get(chart[f]);if(i===undefined||!A[f])continue;const c=cost(f,i);if(c<best[i]){best[i]=c;bf[i]=f}}
    const keep=big.map((k,i)=>i).filter(i=>bf[i]>=0);seeds=keep.map(i=>bf[i]);nrm=keep.map(i=>nn[i]);cen=keep.map(i=>nc[i]);
  }
  // join small neighbours while the joined piece is still flat enough
  const K=seeds.length,mem=Array.from({length:K},()=>[]);for(let f=0;f<T;f++)mem[chart[f]].push(f);
  const sumOf=(L)=>{const s=[0,0,0];for(const f of L){s[0]+=N[f*3]*A[f];s[1]+=N[f*3+1]*A[f];s[2]+=N[f*3+2]*A[f]}return s},S=mem.map(sumOf);
  for(let pass=0;pass<4;pass++){
    const B=new Map();for(let f=0;f<T;f++)for(let j=0;j<3;j++){const g=nb[f*3+j];if(g<=f||(cuts&&cuts[f*3+j]))continue;const a=chart[f],b=chart[g];if(a===b)continue;if(A[f]>0&&A[g]>0&&N[f*3]*N[g*3]+N[f*3+1]*N[g*3+1]+N[f*3+2]*N[g*3+2]<sharp)continue;const k=a<b?a*K+b:b*K+a;B.set(k,(B.get(k)||0)+1)}
    let did=0;for(const [k] of [...B].sort((x,y)=>y[1]-x[1])){const a=(k/K)|0,b=k%K;if(!mem[a].length||!mem[b].length)continue;const s=[S[a][0]+S[b][0],S[a][1]+S[b][1],S[a][2]+S[b][2]],l=Math.hypot(...s)||1;let ok=true;
      for(const L of [mem[a],mem[b]]){for(const f of L)if(A[f]>0&&(N[f*3]*s[0]+N[f*3+1]*s[1]+N[f*3+2]*s[2])/l<lim){ok=false;break}if(!ok)break}if(!ok)continue;
      const [x,y]=mem[a].length>=mem[b].length?[a,b]:[b,a];for(const f of mem[y]){chart[f]=x;mem[x].push(f)}mem[y]=[];S[x]=s;did++}
    if(!did)break}
  return mem.filter(m=>m.length);
}
/* pieces that hang together, cut only at the marked edges */
function components(T,nb,cuts){const seen=new Uint8Array(T),out=[];for(let s=0;s<T;s++){if(seen[s])continue;const L=[s];seen[s]=1;for(let i=0;i<L.length;i++)for(let j=0;j<3;j++){const e=L[i]*3+j,g=nb[e];if(g>=0&&!seen[g]&&!(cuts&&cuts[e])){seen[g]=1;L.push(g)}}out.push(L)}return out}

/* ---------------- flattening one piece ---------------- */
/* own numbers for the points of the piece. Two triangles share a point only where they hang together, so the piece opens along its cuts. */
function local(faces,idx,id,pos,nb,cuts){
  const n=faces.length,at=new Map(faces.map((f,i)=>[f,i])),par=new Int32Array(n*3).map((_,i)=>i),find=(a)=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a};
  for(let i=0;i<n;i++){const f=faces[i];for(let k=0;k<3;k++){const g=nb[f*3+k];if(g<0||(cuts&&cuts[f*3+k]))continue;const j=at.get(g);if(j===undefined||j<i)continue;const a=id[idx[f*3+k]],b=id[idx[f*3+(k+1)%3]];for(let m=0;m<3;m++){const v=id[idx[g*3+m]];if(v===a)par[find(j*3+m)]=find(i*3+k);else if(v===b)par[find(j*3+m)]=find(i*3+(k+1)%3)}}}
  const no=new Map(),tri=new Int32Array(n*3),P=[],byPlace=new Map();
  for(let i=0;i<n;i++){const f=faces[i],flat=id[idx[f*3]]===id[idx[f*3+1]]||id[idx[f*3+1]]===id[idx[f*3+2]]||id[idx[f*3]]===id[idx[f*3+2]];if(flat)continue;for(let k=0;k<3;k++){const r=find(i*3+k);let q=no.get(r);if(q===undefined){q=no.size;no.set(r,q);const v=id[idx[f*3+k]];P.push(pos[v*3],pos[v*3+1],pos[v*3+2]);if(!byPlace.has(v))byPlace.set(v,q)}tri[i*3+k]=q}}
  let m=no.size;for(let i=0;i<n;i++){const f=faces[i],a=id[idx[f*3]],b=id[idx[f*3+1]],c=id[idx[f*3+2]];if(a!==b&&b!==c&&a!==c)continue;for(let k=0;k<3;k++){const v=id[idx[f*3+k]];let q=byPlace.get(v);if(q===undefined){q=m++;byPlace.set(v,q);P.push(pos[v*3],pos[v*3+1],pos[v*3+2])}tri[i*3+k]=q}}
  return {tri,P:new Float64Array(P),n:m};
}
/* triangles without area go to a piece that has their points */
function giveFlat(sets,idx,id){
  const T=idx.length/3|0,flat=[],where=new Map(),is=(f)=>{const a=id[idx[f*3]],b=id[idx[f*3+1]],c=id[idx[f*3+2]];return a===b||b===c||a===c};for(let f=0;f<T;f++)if(is(f))flat.push(f);if(!flat.length)return sets;
  const out=sets.map(L=>L.filter(f=>!is(f))).filter(L=>L.length);if(!out.length)return sets;out.forEach((L,c)=>{for(const f of L)for(let k=0;k<3;k++){const v=id[idx[f*3+k]];let s=where.get(v);if(!s)where.set(v,s=[]);if(s[s.length-1]!==c)s.push(c)}});
  for(const f of flat){let best=0,bn=-1;for(let k=0;k<3;k++)for(const c of where.get(id[idx[f*3+k]])||[]){let n=0;for(let m=0;m<3;m++)if((where.get(id[idx[f*3+m]])||[]).includes(c))n++;if(n>bn){bn=n;best=c}}out[best].push(f)}
  return out;
}
function project(L,nrm){
  const n=nrm,a=Math.abs(n[0])>.9?[0,1,0]:[1,0,0],d=a[0]*n[0]+a[1]*n[1]+a[2]*n[2];let x=[a[0]-n[0]*d,a[1]-n[1]*d,a[2]-n[2]*d];const l=Math.hypot(...x)||1;x=x.map(v=>v/l);const y=[n[1]*x[2]-n[2]*x[1],n[2]*x[0]-n[0]*x[2],n[0]*x[1]-n[1]*x[0]],u=new Float64Array(L.n*2);
  for(let i=0;i<L.n;i++){const p=L.P,q=i*3;u[i*2]=p[q]*x[0]+p[q+1]*x[1]+p[q+2]*x[2];u[i*2+1]=p[q]*y[0]+p[q+1]*y[1]+p[q+2]*y[2]}return u;
}
const sgn=(u,t,i)=>{const a=t[i*3]*2,b=t[i*3+1]*2,c=t[i*3+2]*2;return (u[b]-u[a])*(u[c+1]-u[a+1])-(u[b+1]-u[a+1])*(u[c]-u[a])};
function flips(u,t,area){let n=0;for(let i=0;i<t.length/3;i++)if(area[i]>0&&sgn(u,t,i)<=0)n++;return n}
/* flat copy of each triangle with its true side lengths, and the weights of its sides */
function restTris(L){
  const T=L.tri.length/3,R=new Float64Array(T*3),W=new Float64Array(T*3),A=new Float64Array(T),P=L.P;
  for(let f=0;f<T;f++){const a=L.tri[f*3]*3,b=L.tri[f*3+1]*3,c=L.tri[f*3+2]*3,ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2],l=Math.sqrt(ux*ux+uy*uy+uz*uz)||1e-12,x=(ux*vx+uy*vy+uz*vz)/l,y=Math.sqrt(Math.max(0,vx*vx+vy*vy+vz*vz-x*x));
    R[f*3]=l;R[f*3+1]=x;R[f*3+2]=y;A[f]=l*y/2;const D=Math.max(l*y,1e-12*l*l+1e-30),cl=(v)=>Math.max(1e-3,Math.min(50,v));W[f*3]=cl((x*(x-l)+y*y)/D/2);W[f*3+1]=cl(l*x/D/2);W[f*3+2]=cl(((l-x)*l)/D/2)}
  // W[k] belongs to the side from corner k to k+1 and is half the cotangent of the corner across from it
  return {R,W,A};
}
function cg(n,mul,b,x,iter,diag){ // conjugate gradients with the diagonal as a helper
  const r=new Float64Array(n),p=new Float64Array(n),q=new Float64Array(n);mul(x,q);let rz=0,bb=0;for(let i=0;i<n;i++){r[i]=b[i]-q[i];const z=r[i]/diag[i];p[i]=z;rz+=r[i]*z;bb+=b[i]*b[i]/diag[i]}
  const stop=bb*1e-12+1e-30;for(let k=0;k<iter&&rz>stop;k++){mul(p,q);let pq=0;for(let i=0;i<n;i++)pq+=p[i]*q[i];if(!(pq>0))break;const a=rz/pq;let z2=0;for(let i=0;i<n;i++){x[i]+=a*p[i];r[i]-=a*q[i];z2+=r[i]*r[i]/diag[i]}const be=z2/rz;rz=z2;for(let i=0;i<n;i++)p[i]=r[i]/diag[i]+be*p[i]}
  return x;
}
/* keeps lengths as true as possible: turns every triangle to fit, then lets the points settle; repeated */
function relax(L,u,rounds,iter){
  const t=L.tri,T=t.length/3,n=L.n,Q=L.rest||(L.rest=restTris(L)),{R,W,A}=Q,D=new Float64Array(n).fill(1e-9);
  // one row per side, both directions: a list per point
  const cnt=new Int32Array(n+1);for(let i=0;i<T*3;i++){const f=(i/3)|0,k=i%3;cnt[t[f*3+k]+1]++;cnt[t[f*3+(k+1)%3]+1]++}for(let i=0;i<n;i++)cnt[i+1]+=cnt[i];const at=cnt.slice(),col=new Int32Array(cnt[n]),val=new Float64Array(cnt[n]);
  for(let i=0;i<T*3;i++){const f=(i/3)|0,k=i%3,a=t[f*3+k],b=t[f*3+(k+1)%3],w=W[i];col[at[a]]=b;val[at[a]++]=w;col[at[b]]=a;val[at[b]++]=w;D[a]+=w;D[b]+=w}
  const mul=(x,o)=>{for(let i=0;i<n;i++){let s=D[i]*x[i];for(let e=cnt[i];e<cnt[i+1];e++)s-=val[e]*x[col[e]];o[i]=s}},X=new Float64Array(n),Y=new Float64Array(n),bx=new Float64Array(n),by=new Float64Array(n);for(let i=0;i<n;i++){X[i]=u[i*2];Y[i]=u[i*2+1]}
  const px=[0,0,0],py=[0,0,0];
  for(let r=0;r<rounds;r++){bx.fill(0);by.fill(0);
    for(let f=0;f<T;f++){px[1]=R[f*3];px[2]=R[f*3+1];py[2]=R[f*3+2];let c=0,s=0;for(let k=0;k<3;k++){const m=(k+1)%3,a=t[f*3+k],b=t[f*3+m],w=W[f*3+k],ex=px[k]-px[m],ey=py[k]-py[m],ux=X[a]-X[b],uy=Y[a]-Y[b];c+=w*(ux*ex+uy*ey);s+=w*(uy*ex-ux*ey)}
      const l=Math.sqrt(c*c+s*s)||1;c/=l;s/=l;for(let k=0;k<3;k++){const m=(k+1)%3,a=t[f*3+k],b=t[f*3+m],w=W[f*3+k],ex=px[k]-px[m],ey=py[k]-py[m],qx=w*(c*ex-s*ey),qy=w*(s*ex+c*ey);bx[a]+=qx;by[a]+=qy;bx[b]-=qx;by[b]-=qy}}
    cg(n,mul,bx,X,iter,D);cg(n,mul,by,Y,iter,D)}
  const o=new Float64Array(n*2);for(let i=0;i<n;i++){o[i*2]=X[i];o[i*2+1]=Y[i]}return o;
}
/* keeps angles true (least squares conformal map); for pieces cut by hand, which can bend by any amount */
function conformal(L,u0){
  const t=L.tri,T=t.length/3,n=L.n,{R,A}=L.rest||(L.rest=restTris(L));
  // two far-apart points on the rim stay put
  const cntE=new Map();for(let f=0;f<T;f++)for(let k=0;k<3;k++){const a=t[f*3+k],b=t[f*3+(k+1)%3],key=a<b?a*n+b:b*n+a;cntE.set(key,(cntE.get(key)||0)+1)}const rim=[];for(const [k,c] of cntE)if(c===1)rim.push((k/n)|0,k%n);if(!rim.length)return null;
  const P=L.P,far=(i)=>{let b=rim[0],d=-1;for(const j of rim){const e=(P[i*3]-P[j*3])**2+(P[i*3+1]-P[j*3+1])**2+(P[i*3+2]-P[j*3+2])**2;if(e>d){d=e;b=j}}return b},p0=far(rim[0]),p1=far(p0),dist=Math.hypot(P[p0*3]-P[p1*3],P[p0*3+1]-P[p1*3+1],P[p0*3+2]-P[p1*3+2])||1;
  const x=new Float64Array(n*2);for(let i=0;i<n*2;i++)x[i]=u0?u0[i]:0;const fix=new Uint8Array(n);fix[p0]=fix[p1]=1;x[p0*2]=0;x[p0*2+1]=0;x[p1*2]=dist;x[p1*2+1]=0;
  // rows: for every triangle two equations
  const cr=new Float64Array(T*3),ci=new Float64Array(T*3);for(let f=0;f<T;f++){const l=R[f*3],x2=R[f*3+1],y2=R[f*3+2],s=1/Math.sqrt(Math.max(2*A[f],1e-30));if(!(A[f]>0))continue;cr[f*3]=(x2-l)*s;ci[f*3]=y2*s;cr[f*3+1]=-x2*s;ci[f*3+1]=-y2*s;cr[f*3+2]=l*s;ci[f*3+2]=0}
  const res=new Float64Array(T*2),D=new Float64Array(n*2).fill(1e-9);for(let i=0;i<T*3;i++){const v=t[i],w=cr[i]*cr[i]+ci[i]*ci[i];D[v*2]+=w;D[v*2+1]+=w}
  const mulA=(z)=>{for(let f=0;f<T;f++){let a=0,b=0;for(let k=0;k<3;k++){const i=f*3+k,v=t[i]*2;a+=cr[i]*z[v]-ci[i]*z[v+1];b+=ci[i]*z[v]+cr[i]*z[v+1]}res[f*2]=a;res[f*2+1]=b}},mulAt=(o)=>{o.fill(0);for(let f=0;f<T;f++)for(let k=0;k<3;k++){const i=f*3+k,v=t[i]*2;o[v]+=cr[i]*res[f*2]+ci[i]*res[f*2+1];o[v+1]+=-ci[i]*res[f*2]+cr[i]*res[f*2+1]}};
  const zero=(o)=>{for(const p of [p0,p1]){o[p*2]=0;o[p*2+1]=0}},b=new Float64Array(n*2),x0=new Float64Array(n*2);for(const p of [p0,p1]){x0[p*2]=x[p*2];x0[p*2+1]=x[p*2+1]}mulA(x0);mulAt(b);for(let i=0;i<n*2;i++)b[i]=-b[i];zero(b);
  const mul=(z,o)=>{mulA(z);mulAt(o);zero(o);for(const p of [p0,p1]){o[p*2]=z[p*2];o[p*2+1]=z[p*2+1]}},y=x.slice();zero(y);cg(n*2,mul,b,y,Math.min(6000,Math.round(Math.sqrt(n)*30+200),Math.round(2e8/n)),D);for(const p of [p0,p1]){y[p*2]=x[p*2];y[p*2+1]=x[p*2+1]}
  let s=0;for(let f=0;f<T;f++)s+=sgn(y,t,f);if(s<0)for(let i=0;i<n;i++)y[i*2+1]=-y[i*2+1];return y;
}
/* triangles that land on others (a ramp winding round itself) go into a piece of their own */
function splitOverlap(L,u){
  const t=L.tri,T=t.length/3;if(T<3)return null;let x0=1e30,y0=1e30,x1=-1e30,y1=-1e30;for(let i=0;i<L.n;i++){x0=Math.min(x0,u[i*2]);x1=Math.max(x1,u[i*2]);y0=Math.min(y0,u[i*2+1]);y1=Math.max(y1,u[i*2+1])}
  const G=256,k=G/Math.max(x1-x0,y1-y0,1e-12),w=Math.ceil((x1-x0)*k)+2,h=Math.ceil((y1-y0)*k)+2,grid=new Int32Array(w*h).fill(-1),bad=[];
  // neighbours first: a triangle is only compared with ones it doesn't touch
  const E=new Map(),adj=Array.from({length:T},()=>[]);for(let f=0;f<T;f++)for(let j=0;j<3;j++){const a=t[f*3+j],b=t[f*3+(j+1)%3],key=a<b?a*L.n+b:b*L.n+a,e=E.get(key);if(e===undefined)E.set(key,f);else{adj[f].push(e);adj[e].push(f)}}
  const seen=new Uint8Array(T),put=(f,test)=>{const a=t[f*3]*2,b=t[f*3+1]*2,c=t[f*3+2]*2,ax=(u[a]-x0)*k+.713,ay=(u[a+1]-y0)*k+.391,bx=(u[b]-x0)*k+.713,by=(u[b+1]-y0)*k+.391,cx=(u[c]-x0)*k+.713,cy=(u[c+1]-y0)*k+.391,D=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(Math.abs(D)<1e-9)return 0;let n=0,hit=0;
      const X0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),X1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),Y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),Y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
      for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const px=x+.5,py=y+.5,p=((bx-px)*(cy-py)-(by-py)*(cx-px))/D,q=((cx-px)*(ay-py)-(cy-py)*(ax-px))/D;if(p<0||q<0||p+q>1)continue;const i=y*w+x;if(test){n++;if(grid[i]>=0)hit++}else if(grid[i]<0)grid[i]=f}
      return n?hit/n:0};
  for(let s=0;s<T;s++){if(seen[s])continue;const Q=[s];seen[s]=1;for(let i=0;i<Q.length;i++){const f=Q[i];if(put(f,true)>.4){bad.push(f);continue}put(f,false);for(const g of adj[f])if(!seen[g]){seen[g]=1;Q.push(g)}}}
  return bad.length&&bad.length<T?bad:null;
}

/* ---------------- packing ---------------- */
function hullOf(p){const n=p.length/2,o=Array.from({length:n},(_,i)=>i).sort((a,b)=>p[a*2]-p[b*2]||p[a*2+1]-p[b*2+1]),cr=(a,b,c)=>(p[b*2]-p[a*2])*(p[c*2+1]-p[a*2+1])-(p[b*2+1]-p[a*2+1])*(p[c*2]-p[a*2]),H=[];for(const s of [o,o.slice().reverse()]){const m=H.length;for(const i of s){while(H.length>=m+2&&cr(H[H.length-2],H[H.length-1],i)<=0)H.pop();H.push(i)}H.pop()}return H.length?H:[0]}
/* the piece turned so that its box is smallest, longer side lying down */
function upright(u){
  const H=hullOf(u),m=H.length;if(m<3)return u;const step=Math.max(1,Math.floor(m/72));let best=null;for(let i=0;i<m;i+=step){const a=H[i],b=H[(i+1)%m],x=u[b*2]-u[a*2],y=u[b*2+1]-u[a*2+1],l=Math.hypot(x,y);if(!(l>0))continue;const c=x/l,s=y/l;let x0=1e30,x1=-1e30,y0=1e30,y1=-1e30;for(const j of H){const X=u[j*2]*c+u[j*2+1]*s,Y=-u[j*2]*s+u[j*2+1]*c;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y}const A=(x1-x0)*(y1-y0);if(!best||A<best.A-1e-12)best={A,c,s,w:x1-x0,h:y1-y0}}
  if(!best)return u;let {c,s}=best;if(best.h>best.w){const q=c;c=-s;s=q}const o=new Float64Array(u.length);for(let i=0;i<u.length;i+=2){o[i]=u[i]*c+u[i+1]*s;o[i+1]=-u[i]*s+u[i+1]*c}return o;
}
/* pieces: [{u, tri}] with sizes as on the model. Lays them side by side like tiles falling into place; returns {scale, at:[{x,y,turn}]}. */
function pack(pcs,opt){
  opt=opt||{};let area=0;for(const p of pcs){let x0=1e30,y0=1e30,x1=-1e30,y1=-1e30;for(let i=0;i<p.u.length;i+=2){x0=Math.min(x0,p.u[i]);x1=Math.max(x1,p.u[i]);y0=Math.min(y0,p.u[i+1]);y1=Math.max(y1,p.u[i+1])}let a=0;for(let f=0;f<p.tri.length/3;f++)a+=Math.abs(sgn(p.u,p.tri,f))/2;p.b=[x0,y0,x1,y1];p.a=a;area+=a}
  if(!(area>0))area=1e-9;const R=pcs.length>100?700:420,mg=(opt.margin==null?.004:opt.margin)*(pcs.length>100?.65:1),cell=Math.sqrt(area)/R*1.15,m=Math.max(1,Math.ceil(mg*R)),order=pcs.map((_,i)=>i).sort((a,b)=>Math.max(pcs[b].b[3]-pcs[b].b[1],pcs[b].b[2]-pcs[b].b[0])-Math.max(pcs[a].b[3]-pcs[a].b[1],pcs[a].b[2]-pcs[a].b[0]));
  const prof=(p,turn)=>{ // how low and how high the piece reaches in each column, with room around it
    const [x0,y0,x1,y1]=p.b,W=Math.max(1,Math.ceil((turn?y1-y0:x1-x0)/cell)),H=(turn?x1-x0:y1-y0)/cell,lo=new Float32Array(W+2*m).fill(1e9),hi=new Float32Array(W+2*m).fill(-1e9),X=(i)=>turn?(y1-p.u[i*2+1])/cell:(p.u[i*2]-x0)/cell,Y=(i)=>turn?(p.u[i*2]-x0)/cell:(p.u[i*2+1]-y0)/cell;
    for(let e=0;e<p.tri.length;e++){const a=p.tri[e],b=p.tri[e%3===2?e-2:e+1];let ax=X(a),ay=Y(a),bx=X(b),by=Y(b);if(ax>bx){let q=ax;ax=bx;bx=q;q=ay;ay=by;by=q}const s=bx-ax>1e-9?(by-ay)/(bx-ax):0;for(let c=Math.max(0,Math.floor(ax)),z=Math.min(W-1,Math.floor(bx));c<=z;c++){const l=ay+s*(Math.max(ax,c)-ax),r=bx-ax>1e-9?ay+s*(Math.min(bx,c+1)-ax):by,q0=Math.min(l,r),q1=Math.max(l,r);if(q0<lo[c+m])lo[c+m]=q0;if(q1>hi[c+m])hi[c+m]=q1}}
    const L2=new Float32Array(W+2*m),H2=new Float32Array(W+2*m);for(let c=0;c<W+2*m;c++){let a=1e9,b=-1e9;for(let k=Math.max(0,c-m);k<=Math.min(W+2*m-1,c+m);k++){if(lo[k]<a)a=lo[k];if(hi[k]>b)b=hi[k]}L2[c]=a-m;H2[c]=b+m}return {lo:L2,hi:H2,w:W+2*m,h:H}};
  const pr=order.map(i=>[prof(pcs[i],0),prof(pcs[i],1)]),wide=Math.max(...pr.map(q=>Math.min(q[0].w,q[1].w)));let best=null;
  for(const k of pcs.length>700?[1.06]:pcs.length>200?[1,1.1]:[.94,1,1.05,1.1,1.16,1.24]){
    const W=Math.max(wide,Math.round(R*k)),sky=new Float32Array(W),at=new Array(pcs.length);let top=0,right=0;
    for(let q=0;q<order.length;q++){let bx=0,by=0,bt=1e9,bq=0;
      for(let turn=0;turn<2;turn++){const P=pr[q][turn];if(P.w>W)continue;const st=P.w>120?3:P.w>40?2:1;for(let x=0;x+P.w<=W;x+=st){let y=-1e9;for(let c=0;c<P.w;c++){const v=sky[x+c]-P.lo[c];if(v>y){y=v;if(y+P.h>=bt)break}}const t=Math.max(y+P.h+m,0);if(t<bt-1e-6){bt=t;bx=x;by=y;bq=turn}}}
      const P=pr[q][bq];for(let c=0;c<P.w;c++){const v=by+P.hi[c];if(v>sky[bx+c])sky[bx+c]=v}at[order[q]]={x:(bx+m)*cell,y:by*cell,turn:bq};top=Math.max(top,by+P.h+m);right=Math.max(right,bx+P.w)}
    const side=Math.max(top,right);if(!best||side<best.side)best={side,at,W,top};
  }
  return {scale:1/(best.side*cell),at:best.at,fill:area/(best.side*cell)**2};
}
const placeIt=(p,a,k)=>{const [x0,y0,,y1]=p.b,o=new Float64Array(p.u.length);for(let i=0;i<p.u.length;i+=2){const x=a.turn?y1-p.u[i+1]:p.u[i]-x0,y=a.turn?p.u[i]-x0:p.u[i+1]-y0;o[i]=(x+a.x)*k;o[i+1]=(y+a.y)*k}return o};

/* ---------------- the whole thing ---------------- */
/* pos: x,y,z per point · idx: three per triangle · opt: {angle, relax, margin, cuts (per side of a triangle), seams:true = cut only there}
   → {uv, idx, from}: points on a cut are doubled; `from` says which old point each new one is. */
function unwrap(pos,idx,opt){
  opt=Object.assign({angle:66,relax:true,margin:.004},opt||{});const id=weld(pos),nb=neighbours(idx,id),F=faceData(pos,idx),T=idx.length/3|0;
  let sets=giveFlat(opt.seams?components(T,nb,opt.cuts):segment(idx,nb,F,opt),idx,id);const pcs=[],many=T>150000,some=T>60000;let turns=0;
  const nrmOf=(L)=>{const s=[0,0,0];for(const f of L){s[0]+=F.N[f*3]*F.A[f];s[1]+=F.N[f*3+1]*F.A[f];s[2]+=F.N[f*3+2]*F.A[f]}const l=Math.hypot(...s);return l>0?s.map(v=>v/l):[0,1,0]};
  while(sets.length&&turns++<8){const more=[];
    for(const S of sets){const L=local(S,idx,id,pos,nb,opt.cuts),n=nrmOf(S),flat0=project(L,n);let u=flat0;L.rest=restTris(L);const steep=S.some(f=>F.A[f]>0&&F.N[f*3]*n[0]+F.N[f*3+1]*n[1]+F.N[f*3+2]*n[2]<.05);
      if(steep&&!opt.seams){ // what faces away too far gets a piece of its own
        const fine=[],away=[];for(const f of S)(F.A[f]>0&&F.N[f*3]*n[0]+F.N[f*3+1]*n[1]+F.N[f*3+2]*n[2]<.2?away:fine).push(f);if(fine.length&&away.length){more.push(fine,...clumps(away,nb,opt.cuts));continue}}
      if(steep&&opt.seams){ // cut by hand and bent far round: angles first, then lengths; when there is no cut to open it at, it is cut by itself
        const c=S.length>1?conformal(L,null):null;if(!c||flips(c,L.tri,L.rest.A)>S.length*.02){const sub=segmentSome(S,idx,nb,F,opt);if(sub.length>1){more.push(...sub);continue}}else u=c}
      if(opt.relax&&S.length>1){let r=relax(L,u,many?5:some?8:10,many?25:some?35:45);if(flips(r,L.tri,L.rest.A)){let k=.5,ok=false;for(let q=0;q<5&&!ok;q++,k/=2){const z=r.map((v,i)=>v*k+u[i]*(1-k));if(!flips(z,L.tri,L.rest.A)){r=z;ok=true}}if(!ok)r=u}u=r}
      const bad=splitOverlap(L,u);if(bad){const B=new Set(bad),a=[],b=[];S.forEach((f,i)=>(B.has(i)?b:a).push(f));if(a.length&&b.length){more.push(a);more.push(...clumps(b,nb,opt.cuts));continue}}
      // same scale as on the model
      let a2=0,a3=0;for(let f=0;f<S.length;f++){a2+=Math.abs(sgn(u,L.tri,f))/2;a3+=L.rest.A[f]}const k=a2>0?Math.sqrt(a3/a2):1;if(Math.abs(k-1)>1e-6)u=u.map(v=>v*k);
      pcs.push({faces:S,L,u:upright(u),tri:L.tri})}
    sets=more}
  const P=pack(pcs,opt),from=[],uv=[],out=new Uint32Array(T*3),key=new Map(),N=pos.length/3;let base=0;
  pcs.forEach((p,c)=>{const q=placeIt(p,P.at[c],P.scale);p.faces.forEach((f,i)=>{for(let k=0;k<3;k++){const v=idx[f*3+k],l=p.tri[i*3+k],kk=v+(base+l)*N;let z=key.get(kk);if(z===undefined){z=from.length;key.set(kk,z);from.push(v);uv.push(q[l*2],q[l*2+1])}out[f*3+k]=z}});base+=p.L.n});
  return {uv:Float32Array.from(uv),idx:out,from:Uint32Array.from(from),pieces:pcs.length,fill:P.fill};
}
/* a list of triangles, split into the groups that hang together */
function clumps(list,nb,cuts){const inn=new Set(list),seen=new Set(),out=[];for(const f of list){if(seen.has(f))continue;const q=[f];seen.add(f);for(let i=0;i<q.length;i++)for(let j=0;j<3;j++){const g=nb[q[i]*3+j];if(g>=0&&inn.has(g)&&!seen.has(g)&&!(cuts&&cuts[q[i]*3+j])){seen.add(g);q.push(g)}}out.push(q)}return out}
function segmentSome(S,idx,nb,F,opt){ // the automatic cut for a few triangles only
  const map=new Map(S.map((f,i)=>[f,i])),i2=new Uint32Array(S.length*3),n2=new Int32Array(S.length*3).fill(-1),c2=opt.cuts?new Uint8Array(S.length*3):null,N=new Float32Array(S.length*3),A=new Float32Array(S.length),C=new Float32Array(S.length*3);
  S.forEach((f,i)=>{for(let k=0;k<3;k++){i2[i*3+k]=idx[f*3+k];const g=map.get(nb[f*3+k]);n2[i*3+k]=g===undefined?-1:g;if(c2)c2[i*3+k]=opt.cuts[f*3+k];N[i*3+k]=F.N[f*3+k];C[i*3+k]=F.C[f*3+k]}A[i]=F.A[f]});
  return segment(i2,n2,{N,A,C},Object.assign({},opt,{cuts:c2,sharp:100})).map(L=>L.map(i=>S[i]));
}
/* How usable the present layout is for painting. over: share of the used area taken by more than one triangle; out: reaches beyond 0…1. */
function check(uv,idx){
  const T=idx.length/3|0,G=512,g=new Uint8Array(G*G);let used=0,twice=0,flat=0,x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;if(!uv)return {none:true,over:1,used:0,out:false,flat:1};
  for(let f=0;f<T;f++){const a=idx[f*3]*2,b=idx[f*3+1]*2,c=idx[f*3+2]*2,ox=Math.floor(Math.min(uv[a],uv[b],uv[c])+1e-6),oy=Math.floor(Math.min(uv[a+1],uv[b+1],uv[c+1])+1e-6);for(const v of [a,b,c]){x0=Math.min(x0,uv[v]);x1=Math.max(x1,uv[v]);y0=Math.min(y0,uv[v+1]);y1=Math.max(y1,uv[v+1])}
    const ax=(uv[a]-ox)*G+.137,ay=(uv[a+1]-oy)*G+.291,bx=(uv[b]-ox)*G+.137,by=(uv[b+1]-oy)*G+.291,cx=(uv[c]-ox)*G+.137,cy=(uv[c+1]-oy)*G+.291,D=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);if(!(Math.abs(D)>1e-7)){flat++;continue}
    const X0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),X1=Math.min(G-1,Math.ceil(Math.max(ax,bx,cx))),Y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),Y1=Math.min(G-1,Math.ceil(Math.max(ay,by,cy)));
    for(let y=Y0;y<=Y1;y++)for(let x=X0;x<=X1;x++){const px=x+.5,py=y+.5,p=((bx-px)*(cy-py)-(by-py)*(cx-px))/D,q=((cx-px)*(ay-py)-(cy-py)*(ax-px))/D;if(p<0||q<0||p+q>1)continue;const i=y*G+x;if(!g[i]){g[i]=1;used++}else if(g[i]===1){g[i]=2;twice++}}}
  return {none:!used,over:used?twice/used:1,used:used/G/G,out:x0<-1e-3||y0<-1e-3||x1>1.001||y1>1.001,flat:T?flat/T:1,box:[x0,y0,x1,y1]};
}
/* islands: triangles that hang together in the layout. pts: number of the layout point each corner uses (same place on the model and on the picture) */
function islands(uv,idx,id){
  const T=idx.length/3|0,n=id.length,K=new Map(),pt=new Int32Array(n);let np=0;for(let i=0;i<n;i++){const k=id[i]+'|'+Math.round(uv[i*2]*65536)+'|'+Math.round(uv[i*2+1]*65536);let q=K.get(k);if(q===undefined){q=np++;K.set(k,q)}pt[i]=q}
  const par=new Int32Array(np).map((_,i)=>i),find=(a)=>{while(par[a]!==a){par[a]=par[par[a]];a=par[a]}return a};for(let f=0;f<T;f++){const a=find(pt[idx[f*3]]),b=find(pt[idx[f*3+1]]);par[b]=a;const c=find(pt[idx[f*3+2]]);par[c]=find(a)}
  const no=new Map(),isl=new Int32Array(T);for(let f=0;f<T;f++){const r=find(pt[idx[f*3]]);let k=no.get(r);if(k===undefined){k=no.size;no.set(r,k)}isl[f]=k}return {pt,np,isl,n:no.size};
}
/* packs the present islands again; same: all at the same scale as on the model */
function repack(pos,uv,idx,opt){
  opt=Object.assign({same:true,margin:.004},opt||{});const I=islands(uv,idx,weld(pos)),T=idx.length/3|0,L=Array.from({length:I.n},()=>[]);for(let f=0;f<T;f++)L[I.isl[f]].push(f);const F=faceData(pos,idx),out=new Float32Array(uv.length);
  const pcs=L.map(S=>{const map=new Map(),u=[],tri=new Int32Array(S.length*3),own=[];S.forEach((f,i)=>{for(let k=0;k<3;k++){const v=idx[f*3+k];let q=map.get(v);if(q===undefined){q=map.size;map.set(v,q);own.push(v);u.push(uv[v*2],uv[v*2+1])}tri[i*3+k]=q}});let a2=0,a3=0;for(let i=0;i<S.length;i++){a2+=Math.abs(sgn(u,tri,i))/2;a3+=F.A[S[i]]}const k=opt.same&&a2>1e-12?Math.sqrt(a3/a2):1;return {u:upright(Float64Array.from(u,v=>v*k)),tri,own}});
  const P=pack(pcs,opt);out.set(uv);pcs.forEach((p,c)=>{const q=placeIt(p,P.at[c],P.scale);p.own.forEach((v,i)=>{out[v*2]=q[i*2];out[v*2+1]=q[i*2+1]})});return {uv:out,fill:P.fill,n:I.n};
}
/* per triangle: how much larger (>1) or smaller it is on the picture than on the model, compared with the rest */
function stretch(pos,uv,idx){const T=idx.length/3|0,r=new Float32Array(T),F=faceData(pos,idx);let s2=0,s3=0;for(let f=0;f<T;f++){r[f]=Math.abs(sgn(uv,idx,f))/2;s2+=r[f];s3+=F.A[f]}const k=s2>0?s3/s2:1;for(let f=0;f<T;f++)r[f]=F.A[f]>0?r[f]*k/F.A[f]:1;return r}
return {weld,neighbours,faceData,segment,components,unwrap,check,islands,repack,pack,stretch,relax,local,project,conformal,flips,restTris};
}
const API=LIB();
/* the same work beside the page, so that large models don't freeze it; small ones are done at once */
let wk=null,no=0;const wait=new Map();
function aside(fn,args,size){
  if(size<6000||typeof Worker==='undefined')return new Promise(r=>r(API[fn](...args)));
  if(!wk){try{const u=URL.createObjectURL(new Blob(['const L=('+LIB.toString()+')();onmessage=(e)=>{const {id,fn,args}=e.data;try{postMessage({id,r:L[fn](...args)})}catch(x){postMessage({id,e:String(x&&x.message||x)})}}'],{type:'text/javascript'}));wk=new Worker(u);URL.revokeObjectURL(u);wk.onmessage=(e)=>{const w=wait.get(e.data.id);if(!w)return;wait.delete(e.data.id);e.data.e?w.no(new Error(e.data.e)):w.ok(e.data.r)};wk.onerror=(e)=>{const L=[...wait.values()];wait.clear();wk=null;for(const w of L)try{w.ok(API[w.fn](...w.args))}catch(x){w.no(x)}}}catch(e){wk=null;return new Promise(r=>r(API[fn](...args)))}}
  return new Promise((ok,nope)=>{const id=++no;wait.set(id,{ok,no:nope,fn,args});wk.postMessage({id,fn,args})});
}
window.SupUV=Object.assign({aside},API);
})();
