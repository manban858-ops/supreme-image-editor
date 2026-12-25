/* Supreme timelines: carrying an animation from the frame-by-frame timeline (supreme-anim.js) to the one with tracks (supreme-tracks.js), and back. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>C().S,TK=()=>window.SupTracks,AN=()=>window.SupAnim,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),r2=(v)=>Math.round(v*100)/100,isG=(L)=>L.type==='group';
/* Asks what to do with what is there: true = bring it along, false = start the other one on its own, null = stay. */
function ask(to,n){return new Promise(res=>{let done=false;const end=(v)=>{if(done)return;done=true;res(v)},box=window.SupUI.openModal(`<h2 data-size="M">${to==='tracks'?'Turn the '+n+' frames into tracks?':'Turn the tracks into '+n+' frames?'}</h2><p class="wnBig">${to==='tracks'?'Every layer gets a bar and keys that show the same animation. Your frames stay stored in the Frames timeline.':'Every moment becomes a frame you can draw on. The tracks stay stored in the Layers timeline. Frames there now are replaced.'}</p><div class="btnRow"><button class="btn" id="tsNo">${to==='tracks'?'Start without them':'Keep both apart'}</button><button class="btn primary" id="tsYes">${to==='tracks'?'Turn into tracks':'Turn into frames'}</button></div>`);
  window.SupUI.onDismiss(()=>{end(null);window.SupUI.closeModal&&window.SupUI.closeModal()});const go=(v)=>()=>{end(v);window.SupUI.onDismiss(null);window.SupUI.closeModal()};box.querySelector('#tsNo').onclick=go(false);box.querySelector('#tsYes').onclick=go(true)})}
// the frame rate in which the delays come out even
function rateFor(D){const q=Math.round(1/Math.min(...D));if(q>=4&&q<=60&&D.every(d=>Math.abs(d*q-Math.round(d*q))<.06*Math.max(1,d*q)))return q;let best=24,e=1e9;for(const f of [24,30,25,12,15,8,10,50,60]){const m=Math.max(...D.map(d=>Math.abs(d*f-Math.max(1,Math.round(d*f)))/Math.max(1,d*f)));if(m<e-.02){e=m;best=f}}return best}
function toTracks(){const A=S().anim,F=A.frames,fps=rateFor(F.map(f=>+f.delay||.1)),at=[0];let s=0;for(const f of F){s+=+f.delay||.1;at.push(Math.max(at[at.length-1]+1,Math.round(s*fps)))}
  const len=at[at.length-1],flow=F.every((f,i)=>at[i+1]-at[i]===1);A.tk=null;const t=TK().tk(true);t.fps=fps;t.len=len;t.loop=A.loop!=='once';t.t=clamp(at[Math.min(F.length-1,A.cur|0)],0,len-1);
  const thin=window.SupTracksUI.thin,put=(T,q,P,tol)=>{P=P.filter((p,i)=>!i||JSON.stringify(p[1])!==JSON.stringify(P[i-1][1])||flow);if(!P.length)return;if(flow)P=thin(P,tol);if(P.length===1){T.b[q]=P[0][1];return}T.k[q]=P.map(([f,v])=>({f,v,e:flow?'linear':'hold'}))};
  for(const L of TK().all()){const V=F.map(f=>!!f.vis[L.id]),a=V.indexOf(true),z=V.lastIndexOf(true);if(V.every(Boolean)&&F.every(f=>JSON.stringify(f.props[L.id])===JSON.stringify(F[0].props[L.id]))&&same(L,F[0].props[L.id]))continue;
    const T=TK().need(L);if(a<0){T.v=false;continue}T.v=true;T.in=at[a];T.out=z===F.length-1?null:at[z+1];const P=[],R=[],O=[];
    for(let i=a;i<=z;i++){const p=F[i].props[L.id]||{},f=at[i];if(!V[i]){if(V[i-1])O.push([f,0,'gap'])}else O.push([f,p.op==null?1:r2(p.op)]);if(!isG(L)&&!L.adj&&V[i]&&p.x!=null){R.push([f,r2(+p.rot||0)]);P.push([f,TK().fromXY(T,L.canvas.width,L.canvas.height,+p.x,+p.y,+p.rot||0,1,1).map(r2)])}}
    // turning is counted on instead of jumping from 180 to -180
    for(let i=1;i<R.length;i++){while(R[i][1]-R[i-1][1]>180)R[i][1]-=360;while(R[i][1]-R[i-1][1]<-180)R[i][1]+=360}
    put(T,'p',P,.4);put(T,'r',R,.2);if(O.some(o=>o[2])){const K=O.filter((p,i)=>!i||p[1]!==O[i-1][1]);T.k.o=K.map(([f,v])=>({f,v,e:'hold'}))}else put(T,'o',O.map(o=>[o[0],o[1]]),.01)}
  const cam=F.map((f,i)=>f.cam?[at[i],[f.cam.x,f.cam.y,f.cam.z,f.cam.r]]:null).filter(Boolean);if(A.camOn&&cam.length){const P=flow?thin(cam,.4):cam.filter((p,i)=>!i||JSON.stringify(p[1])!==JSON.stringify(cam[i-1][1]));t.cam=P.map(([f,v])=>({f,v,e:flow?'linear':'hold'}))}
  if(A.sound&&window.SupSound)window.SupSound.fromUrl(A.sound.name,A.sound.url);TK().markAll()}
const same=(L,p)=>!!p&&(isG(L)||p.x==null||Math.abs(p.x-(L.x||0))<.01&&Math.abs(p.y-(L.y||0))<.01&&Math.abs((p.rot||0)-(+L.rot||0))<.01)&&Math.abs((p.op==null?1:p.op)-(L.opacity==null?1:L.opacity))<.004&&L.visible!==false;
const MOST=1500;
function toFrames(){const A=S().anim,t=TK().tk(true),n=Math.min(MOST,t.len),out=[];TK().open();try{for(let f=0;f<n;f++){TK().apply(f);const s=AN().liveState();for(const L of TK().all())if(L._an&&s.props[L.id])s.props[L.id].an=JSON.parse(JSON.stringify(L._an));for(const L of TK().all())if(L.film&&s.props[L.id])s.props[L.id].ff=L._ff|0;const c=TK().camAt(f),q={name:'Frame '+(f+1),delay:r2(1000/t.fps)/1000,vis:s.vis,props:s.props};if(c)q.cam={x:c[0],y:c[1],z:c[2],r:c[3]};out.push(q)}}finally{TK().markAll();TK().close()}
  A.frames=out;A.cur=clamp(Math.round(t.t),0,n-1);A.camOn=!!(t.cam&&t.cam.length);if(t.len>n)C().toast('Only the first '+n+' moments became frames')}
window.SupTimeSwap={ask,toTracks,toFrames,rateFor};
})();
