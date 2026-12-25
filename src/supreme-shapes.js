/* Supreme face shapes — named changes of form with sliders (a smile, closed eyes, an open mouth): making, sculpting, mirroring, animating.
   The core (storing, mixing, keys, files) is in supreme-studio3d.js. Needs window.Sup3DKit and supreme-uv.js. Exposes window.SupShapes. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),esc=(s)=>K().esc(s),sid=()=>'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
const posOf=(o)=>K().getBase(o).attributes.position.array,countOf=(o)=>K().getBase(o).attributes.position.count,shapesOf=(o)=>{const R=K().info(o);return R&&R.kind==='mesh'&&Array.isArray(R.shapes)?R.shapes:[]};
const under=(o)=>{const L=[];o.traverse(x=>{const R=K().info(x);if(R&&R.kind==='mesh'&&!K().isHelper(x))L.push(x)});return L};

/* ---------------- finding points again ---------------- */
/* For each point the one on the other side of the middle (x → -x), or -1. Exact partners first, then the nearest within reach. */
function mirrorMap(P,mid){
  const n=P.length/3;let lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(let i=0;i<n;i++)for(let c=0;c<3;c++){const v=P[i*3+c];if(v<lo[c])lo[c]=v;if(v>hi[c])hi[c]=v}const size=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2],1e-9);
  const find=near(P,size),go=(m,reach)=>{const o=new Int32Array(n).fill(-1);let hit=0;for(let i=0;i<n;i++){const j=find(2*m-P[i*3],P[i*3+1],P[i*3+2],reach);o[i]=j;if(j>=0)hit++}return {o,hit}};
  if(mid==null){const a=go(0,size*2e-3),c=(lo[0]+hi[0])/2,b=Math.abs(c)>size*2e-3?go(c,size*2e-3):{hit:-1};mid=b.hit>a.hit?c:0}const r=go(mid,size*.02);return {map:r.o,mid,share:r.hit/Math.max(1,n)};
}
/* nearest point to a place, by a grid */
function near(P,size,k){
  const n=P.length/3,cell=Math.max(size/Math.max(8,Math.cbrt(n)*1.2),1e-9),M=new Map(),key=(x,y,z)=>x*73856093^y*19349663^z*83492791,q=(v)=>Math.floor(v/cell);for(let i=0;i<n;i++){const h=key(q(P[i*3]),q(P[i*3+1]),q(P[i*3+2]));let L=M.get(h);if(!L)M.set(h,L=[]);L.push(i)}
  return (x,y,z,reach,many)=>{const R=Math.min(40,Math.ceil(reach/cell)),X=q(x),Y=q(y),Z=q(z);let b=-1,bd=reach*reach;const L=[];for(let r=0;r<=R;r++){for(let a=-r;a<=r;a++)for(let c=-r;c<=r;c++)for(let d=-r;d<=r;d++){if(Math.max(Math.abs(a),Math.abs(c),Math.abs(d))!==r)continue;const G=M.get(key(X+a,Y+c,Z+d));if(!G)continue;for(const i of G){const e=(P[i*3]-x)**2+(P[i*3+1]-y)**2+(P[i*3+2]-z)**2;if(many){if(e<=reach*reach)L.push([e,i])}else if(e<bd||(e===bd&&b<0)){bd=e;b=i}}}if(!many&&b>=0&&bd<=(r*cell)**2)break;if(many&&L.length>=many&&r>0)break}
    if(many){L.sort((a,b)=>a[0]-b[0]);const o=[],seen=new Set();for(const [e,i] of L){const u=P[i*3]+'|'+P[i*3+1]+'|'+P[i*3+2];if(seen.has(u))continue;seen.add(u);o.push([e,i]);if(o.length>=many)break}return o}return b};
}
/* The points of a mesh were changed by a tool: every shape is carried over to the new ones, from the nearest old points. */
const dense=(s,n)=>{const a=new Float32Array(n*3);for(let k=0;k<s.i.length;k++)for(let c=0;c<3;c++)a[s.i[k]*3+c]=s.d[k*3+c];return a};
const sparse=(a,lim)=>{const I=[],D=[];for(let i=0;i<a.length/3;i++){const x=a[i*3],y=a[i*3+1],z=a[i*3+2];if(Math.abs(x)+Math.abs(y)+Math.abs(z)>lim){I.push(i);D.push(x,y,z)}}return {i:Uint32Array.from(I),d:Float32Array.from(D)}};
const radius=(P)=>{let m=0;for(let i=0;i<P.length;i++)m=Math.max(m,Math.abs(P[i]));return m||1};
function remap(o,from){const R=K().info(o);if(!R.shapes)return;const at=new Map();from.forEach((v,i)=>{let L=at.get(v);if(!L)at.set(v,L=[]);L.push(i)});R.shapes=R.shapes.map(s=>{const I=[],D=[];for(let k=0;k<s.i.length;k++)for(const i of at.get(s.i[k])||[]){I.push(i);D.push(s.d[k*3],s.d[k*3+1],s.d[k*3+2])}return Object.assign({},s,{i:Uint32Array.from(I),d:Float32Array.from(D)})});o.userData.shRef=null}
function follow(){
  const st=K().st;for(const o of K().userObjects()){const S=shapesOf(o);if(!S.length){if(o.userData.shRef)o.userData.shRef=null;continue}if(st.sculpt&&st.sculpt.obj===o&&st.sculpt.shape)continue;const b=K().getBase(o),P=b.attributes.position.array,ref=o.userData.shRef;
    if(ref&&ref.g===b&&ref.P.length===P.length)continue;if(ref&&ref.P.length!==P.length){const n=P.length/3,size=radius(ref.P)*2,find=near(ref.P,size),R=K().info(o),W=new Array(n);for(let i=0;i<n;i++){const L=find(P[i*3],P[i*3+1],P[i*3+2],size*.2,3);W[i]=!L.length?null:L[0][0]<1e-14*size*size?[[L[0][1],1]]:(()=>{const w=L.map(q=>1/q[0]),s=w.reduce((a,b)=>a+b);return L.map((q,k)=>[q[1],w[k]/s])})()}
      R.shapes=S.map(s=>{const a=dense(s,ref.P.length/3),d=new Float32Array(n*3);for(let i=0;i<n;i++)if(W[i])for(const [j,w] of W[i])for(let c=0;c<3;c++)d[i*3+c]+=a[j*3+c]*w;return Object.assign({},s,sparse(d,size*1e-6))})}
    o.userData.shRef={g:b,P:P.slice()}}
}

/* ---------------- commands ---------------- */
const uniq=(o,n)=>{const S=new Set(shapesOf(o).map(s=>s.name));if(!S.has(n))return n;let i=2;while(S.has(n+' '+i))i++;return n+' '+i};
function ready(o){const R=K().info(o);if((R.mods3||[]).some(m=>m&&m.on!==false&&m.type==='bevel'))K().toast('Shapes work on the plain mesh; the bevel is added on top');K().markEdited(o);R.shapes=R.shapes||[];if(R.shapes.length>=400){K().toast('That is the most shapes one mesh can have');return false}return true}
function create(o,name){if(!ready(o))return null;const s={id:sid(),name:uniq(o,name||'Shape '+(shapesOf(o).length+1)),v:1,i:new Uint32Array(0),d:new Float32Array(0)};K().info(o).shapes.push(s);for(const q of shapesOf(o))if(q!==s)q.v=0;K().applyShapes(o);K().commit('New shape');return s}
function edit(o,id){for(const q of shapesOf(o))q.v=q.id===id?1:0;K().sculptShape(o,id);K().syncTop()}
function set(o,id,fn,label){const R=K().info(o),k=R.shapes.findIndex(s=>s.id===id);if(k<0)return;const r=fn(R.shapes[k],R.shapes,k);if(r===false)return;K().applyShapes(o);K().commit(label);K().drawProps()}
function mirrored(o,s){const P=posOf(o),n=P.length/3,M=mirrorMap(P);if(M.share<.5){K().toast('The two sides of this mesh do not match, so it cannot be mirrored');return null}const a=dense(s,n),d=new Float32Array(n*3);for(let i=0;i<n;i++){const j=M.map[i];if(j<0)continue;d[i*3]=-a[j*3];d[i*3+1]=a[j*3+1];d[i*3+2]=a[j*3+2]}return sparse(d,radius(P)*2e-6)}
const flip=(n)=>/left/i.test(n)?n.replace(/left/i,m=>m[0]==='L'?'Right':'right'):/right/i.test(n)?n.replace(/right/i,m=>m[0]==='R'?'Left':'left'):/[._ ]L$/.test(n)?n.replace(/L$/,'R'):/[._ ]R$/.test(n)?n.replace(/R$/,'L'):n+' mirrored';
function mirrorCopy(o,id){set(o,id,(s,L)=>{const m=mirrored(o,s);if(!m)return false;L.push(Object.assign({id:sid(),name:uniq(o,flip(s.name)),v:0},m))},'Mirror shape')}
function split(o,id){set(o,id,(s,L,k)=>{const P=posOf(o),M=mirrorMap(P),n=P.length/3,a=dense(s,n);let w=0;for(let i=0;i<n;i++)w=Math.max(w,Math.abs(P[i*3]-M.mid));w=Math.max(w*.08,1e-9);const mk=(sg)=>{const d=new Float32Array(n*3);for(let i=0;i<n;i++){const t=clamp(((P[i*3]-M.mid)*sg/w+1)/2,0,1),f=t*t*(3-2*t);for(let c=0;c<3;c++)d[i*3+c]=a[i*3+c]*f}return sparse(d,radius(P)*2e-6)};L.push(Object.assign({id:sid(),name:uniq(o,s.name+' Left'),v:0},mk(1)),Object.assign({id:sid(),name:uniq(o,s.name+' Right'),v:0},mk(-1)))},'Split shape')}
function mixDown(o){if(!ready(o))return;const S=shapesOf(o),n=countOf(o),d=new Float32Array(n*3);K().shapeInto({shapes:S},d.slice(),d);const s=Object.assign({id:sid(),name:uniq(o,'Mix'),v:0},sparse(d,radius(posOf(o))*2e-6));if(!s.i.length)return K().toast('Move some sliders first');K().info(o).shapes.push(s);K().commit('Shape from the mix');K().drawProps()}
function bake(o,id){set(o,id,(s,L,k)=>{const b=K().getBase(o),g=b.clone();g.userData=Object.assign({},b.userData);const P=g.attributes.position.array;for(let q=0;q<s.i.length;q++)for(let c=0;c<3;c++)P[s.i[q]*3+c]+=s.d[q*3+c];K().calcNormals(g);g.computeBoundingBox();g.computeBoundingSphere();L.splice(k,1);if(!L.length)delete K().info(o).shapes;K().jigReset(o);o.userData.shRef=null;K().setBase(o,g)},'Keep shape for good')}
function renameAsk(objs,name){const box=K().st.win.querySelector('.shR[data-n="'+CSS.escape(name)+'"] .shN');if(!box)return;const i=document.createElement('input');i.value=name;i.maxLength=60;box.replaceWith(i);i.focus();i.select();let once=false;const done=(ok)=>{if(once)return;once=true;const v=i.value.trim();if(ok&&v&&v!==name){for(const o of objs)for(const s of shapesOf(o))if(s.name===name)s.name=uniq(o,v);K().commit('Rename shape')}K().drawProps()};i.onblur=()=>done(true);i.onkeydown=(e)=>{e.stopPropagation();if(e.key==='Enter')i.blur();if(e.key==='Escape')done(false)}}
/* loudness of a sound, frame by frame, as keys of one shape: a mouth that talks */
async function talk(objs,name){
  const f=await new Promise(r=>{const i=document.createElement('input');i.type='file';i.accept='audio/*,video/*';i.onchange=()=>r(i.files[0]);i.oncancel=()=>r(null);i.click()});if(!f||!K().st)return;const st=K().st;K().toast('Listening to '+f.name+'…');
  try{const AC=window.AudioContext||window.webkitAudioContext,ac=new AC(),b=await ac.decodeAudioData(await f.arrayBuffer());ac.close&&ac.close();if(!K().st)return;const fps=+st.set.fps||24,n=Math.min(600,Math.max(2,Math.ceil(b.duration*fps))),ch=b.getChannelData(0),per=b.sampleRate/fps,lv=new Float32Array(n);
    for(let i=0;i<n;i++){let s=0,c=0;for(let k=Math.floor(i*per);k<Math.min(ch.length,(i+1)*per);k+=2){s+=ch[k]*ch[k];c++}lv[i]=c?Math.sqrt(s/c):0}const top=[...lv].sort((a,b)=>a-b)[Math.floor(n*.95)]||1e-6;let last=0;const val=Array.from(lv,(v)=>{const t=clamp((v/top-.08)/.75,0,1);last=t>last?t*.75+last*.25:t*.45+last*.55;return Math.round(last*100)/100});
    if(n>st.set.frames)st.set.frames=n;for(const o of objs){const s=shapesOf(o).find(q=>q.name===name);if(!s)continue;for(let i=0;i<n;i++){if(i&&i<n-1&&Math.abs(val[i]-val[i-1])<.02&&Math.abs(val[i]-val[i+1])<.02)continue;const R=K().info(o),k=(R.keys||[]).find(q=>q.f===i);if(k&&k.sh)k.sh[s.id]=val[i];else{const w=s.v;s.v=val[i];K().setKey(o,i,true);s.v=w}}}
    K().applyFrame(st.frame);K().commit('Move with a sound');K().refreshUI();K().toast('“'+name+'” now follows the sound — press Space to play');
  }catch(e){console.warn(e);K().toast('That sound could not be read')}
}
function blink(objs,name){const st=K().st,fps=+st.set.fps||24,N=st.set.frames;let f=Math.round(fps*.6);const at=[];while(f<N-6){at.push(f);f+=Math.round(fps*(1.6+Math.random()*2.6))}if(!at.length)at.push(Math.max(0,Math.floor(N/2)-2));for(const o of objs){const s=shapesOf(o).find(q=>q.name===name);if(!s)continue;const w=s.v,put=(i,v)=>{if(i<0||i>=N)return;s.v=v;const R=K().info(o),k=(R.keys||[]).find(q=>q.f===i);if(k&&k.sh)k.sh[s.id]=v;else K().setKey(o,i,true)};put(0,0);for(const i of at){put(i,0);put(i+2,1);put(i+3,1);put(i+6,0)}s.v=w}K().applyFrame(st.frame);K().commit('Blink');K().refreshUI();K().toast(at.length+' blink'+(at.length===1?'':'s')+' added')}

/* ---------------- the panel ---------------- */
let filter='';
function names(o){const m=new Map(),auto=window.SupFace3D&&window.SupFace3D.live(o);for(const x of under(o))for(const s of shapesOf(x)){if(auto&&window.SupFace3D.roleOf(s.name))continue;let e=m.get(s.name);if(!e)m.set(s.name,e=[]);e.push([x,s])}return m}
function html(o,where){
  const R=K().info(o);if(!['mesh','group','rig'].includes(R.kind))return '';const m=names(o);if(where==='pose'&&!m.size)return '';if(R.kind!=='mesh'&&!m.size)return '';
  const rows=[...m].map(([n,L])=>{const v=Math.round(L[0][1].v*100);return `<div class="shR" data-n="${esc(n)}"${filter&&!n.toLowerCase().includes(filter)?' hidden':''}><span class="shN" title="${esc(n)} — double-click to rename">${esc(n)}</span><input type="range" min="0" max="100" value="${v}" aria-label="${esc(n)}"><output>${v}</output><button class="s3i shM" title="More" aria-label="More">${K().ico('ellipsis')}</button></div>`}).join('');
  return `<div class="s3-sec">Face shapes</div>${m.size?'':`<div class="s3-note">A shape is a change of form with a slider: a smile, closed eyes, an open mouth. Sculpt it once, then mix and animate it.</div>`}${m.size>12?`<input class="shF" placeholder="Search shapes" value="${esc(filter)}" aria-label="Search shapes">`:''}<div class="shL">${rows}</div><div class="s3-btns">${R.kind==='mesh'?'<button id="shNew" title="Adds a slider and opens the sculpting brushes for it">New shape…</button>':''}${m.size?'<button id="shZero" title="Every slider back to zero">All to zero</button>':''}${R.kind==='mesh'&&m.size>1?'<button id="shMix" title="Makes one new shape out of the sliders as they are now">From the mix</button>':''}</div>`;
}
function wire(el,o){
  const m=names(o),$=(s)=>el.querySelector(s),st=K().st;const nw=$('#shNew');if(nw)nw.onclick=()=>{const s=create(o);if(s)edit(o,s.id)};const z=$('#shZero');if(z)z.onclick=()=>{for(const x of under(o)){for(const s of shapesOf(x))s.v=0;if(shapesOf(x).length)K().applyShapes(x)}auto([...m.values()].flat());K().commit('Shapes to zero');K().drawProps()};const mx=$('#shMix');if(mx)mx.onclick=()=>mixDown(o);
  const f=$('.shF');if(f)f.oninput=()=>{filter=f.value.trim().toLowerCase();el.querySelectorAll('.shR').forEach(r=>r.hidden=!!filter&&!r.dataset.n.toLowerCase().includes(filter))};
  const auto=(L)=>{if(st.autoKey)for(const x of new Set(L.map(q=>q[0])))K().setKey(x,st.frame,true)};
  el.querySelectorAll('.shR').forEach(r=>{const L=m.get(r.dataset.n);if(!L)return;const i=r.querySelector('input'),out=r.querySelector('output');i.oninput=()=>{const v=+i.value/100;out.textContent=i.value;for(const [x,s] of L){s.v=v;K().applyShapes(x)}};i.onchange=()=>{auto(L);K().commit('Shape '+r.dataset.n);if(st.autoKey)K().syncTime()};i.ondblclick=()=>{i.value=0;i.oninput();i.onchange()};
    r.querySelector('.shN').ondblclick=()=>renameAsk(L.map(q=>q[0]),r.dataset.n);r.querySelector('.shM').onclick=(e)=>{e.stopPropagation();const one=L.length===1,[x,s]=L[0],n=r.dataset.n,objs=L.map(q=>q[0]);
      K().popMenu(e.currentTarget,[...(one?[['Sculpt this shape',()=>{if(st.pose)K().exitPose();edit(x,s.id)}],['Mirrored copy',()=>mirrorCopy(x,s.id)],['Split into left and right',()=>split(x,s.id)],['Duplicate',()=>set(x,s.id,(q,A,k)=>{A.splice(k+1,0,Object.assign({},q,{id:sid(),name:uniq(x,q.name+' copy'),v:0}))},'Duplicate shape')],['-']]:[]),['Move with a sound…',()=>talk(objs,n)],['Blink now and then',()=>blink(objs,n)],['-'],['Rename',()=>renameAsk(objs,n)],...(one?[['Keep it for good',()=>bake(x,s.id)]]:[]),['Delete',()=>{for(const q of objs){const Q=K().info(q);Q.shapes=Q.shapes.filter(z=>z.name!==n);if(!Q.shapes.length)delete Q.shapes;K().applyShapes(q)}K().commit('Delete shape');K().drawProps()}]])}});
}
const css=document.createElement('style');css.textContent=`#s3dWin .shR{display:flex;align-items:center;gap:7px;padding:2px 0}#s3dWin .shR[hidden]{display:none}#s3dWin .shR .shN{width:92px;flex:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:default}#s3dWin .shR>input:not([type=range]){width:92px;flex:none}#s3dWin .shR input[type=range]{flex:1;min-width:0}#s3dWin .shR output{width:24px;text-align:right;font-size:11px;color:var(--dim)}#s3dWin .shM{background:none;border:0;padding:2px;cursor:pointer;color:var(--dim);display:flex}#s3dWin .shM:hover{color:var(--txt)}#s3dWin .shL{max-height:320px;overflow:auto;margin-bottom:6px}#s3dWin .shF{width:100%;margin-bottom:6px;box-sizing:border-box}`;document.head.appendChild(css);
function boot(){const k=K();if(!k){setTimeout(boot,60);return}(k.HOOK.panels=k.HOOK.panels||[]).push({html,wire});(k.HOOK.commit=k.HOOK.commit||[]).push(follow);(k.HOOK.remap=k.HOOK.remap||[]).push(remap)}
boot();
window.SupShapes={create,edit,mirrorCopy,split,mixDown,bake,blink,talk,mirrorMap,near,follow,shapesOf,flip,dense};
})();
