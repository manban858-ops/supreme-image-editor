/* Supreme weight painting — a brush for how much each bone of a rig moves each spot of the body.
   A mode of the 3D Studio; needs window.Sup3DKit and supreme-shapes.js (mirroring). Exposes window.SupWeights. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),LSK='sup3dWeights';
let W=null; // the running session
const TOOLS=[['paint','Set','brush','Brings the weight under the brush to the value of the slider (B)'],['add','Add','plus','Raises it a little with every pass (A)'],['sub','Lower','minus','Lowers it a little with every pass (D)'],['smooth','Smooth','droplet','Evens it out with the neighbors (S, or hold Shift)']];
const prefs=()=>{const d={tool:'paint',val:1,str:.5,size:40,sym:true,all:false,through:false};try{const o=JSON.parse(localStorage.getItem(LSK)||'{}');if(TOOLS.some(t=>t[0]===o.tool))d.tool=o.tool;for(const k of ['val','str'])if(isFinite(o[k]))d[k]=clamp(+o[k],0,1);if(isFinite(o.size))d.size=clamp(+o.size,3,400);for(const k of ['sym','all','through'])if(typeof o[k]==='boolean')d[k]=o[k]}catch(e){}return d};
const save=()=>{try{const {tool,val,str,size,sym,all,through}=W.o;localStorage.setItem(LSK,JSON.stringify({tool,val,str,size,sym,all,through}))}catch(e){}};
const rigFor=()=>{const st=K().st;let r=st.wantRig;st.wantRig=null;if(r&&K().rigOf(r)&&r.parent)return r;for(const o of st.sel){if(K().rigOf(o))return o;const s=K().skinOf(o);if(s)return s;let q=o.parent;while(q){if(K().rigOf(q))return q;q=q.parent}}return K().userObjects().find(o=>K().rigOf(o))||null};

/* ---------------- entering ---------------- */
function enter(keep){
  const st=K().st,rig=keep&&keep.rig?K().byUuid(keep.rig):rigFor();if(!rig){K().toast('Weights belong to a rig: add a character, or give your model bones first');return}
  const R=K().rigOf(rig);if(!R.bones.length)return;st.sel=[rig];if(st.playing){st.playing=false;K().syncTime()}K().jigStep(1e-4);const ms=[];rig.traverse(o=>{const I=K().info(o),J=o.userData.jig;if(I&&I.skin&&I.skin.rig===rig.uuid&&o.visible&&J&&J.sk&&J.geo===o.geometry)ms.push(part(o,J,rig))});
  if(!ms.length){K().toast('No mesh is bound to this rig yet: select the rig, Shift-click a mesh and choose Bind');return}
  const want=(keep&&keep.bone)||st.wantBone;st.wantBone=null;let bone=R.bones.findIndex(b=>b.id===want);if(bone<0)bone=Math.max(0,R.bones.findIndex(b=>/^(UpperArm\.L|Head)$/.test(b.name)));
  const parent=R.bones.map(b=>b.parent?R.bones.findIndex(q=>q.id===b.parent):-1),mate=R.bones.map((b,i)=>{const n=K().mirrorName(b.name);if(n){const j=R.bones.findIndex(q=>q.name===n);return j}return i});
  W={rig,R,ms,bone,parent,mate,o:keep&&keep.o||prefs(),stroke:null,test:{ang:0,ax:'z'}};
  st.ext={id:'weights',rig,get bone(){return W&&W.R.bones[W.bone]&&W.R.bones[W.bone].id},exit,down,move,up,leave:()=>{if(W&&W.ring)W.ring.hidden=true},key,tools,panel,esc:()=>false,frame:null,select:()=>st.sel.includes(rig)&&st.sel.length===1,again:()=>{const k={rig:rig.uuid,bone:W.R.bones[W.bone].id,o:W.o};return ()=>enter(k)},hint:'Drag on the body to change how much “'+R.bones[bone].name+'” moves it · Shift smooths · Ctrl takes away · Alt-click picks the bone'};
  if((st.tab||'obj')!=='obj')K().setTab('obj');K().attachGizmo();choose(bone);K().refreshUI();K().syncTop();
}
function part(o,J,rig){
  // places: points of the mesh that sit on the same spot belong together (rep = one of them, nx = the next one)
  const n=J.n,id=window.SupUV.weld(J.rest),num=new Int32Array(n).fill(-1),of=new Int32Array(n),nx=new Int32Array(n).fill(-1),rep=[];for(let i=0;i<n;i++){let g=num[id[i]];if(g<0){g=num[id[i]]=rep.length;rep.push(i)}else{nx[i]=nx[rep[g]];nx[rep[g]]=i}of[i]=g}const N=rep.length;
  // the neighbors of every place, for smoothing
  const I=o.geometry.index?o.geometry.index.array:null,m=(I?I.length:n)-2,at=new Uint32Array(N+1),c=(f,k)=>of[I?I[f+k]:f+k];for(let f=0;f<m;f+=3)for(let k=0;k<3;k++)at[c(f,k)+1]+=2;for(let g=0;g<N;g++)at[g+1]+=at[g];const nb=new Int32Array(at[N]),p=at.slice(0,N);for(let f=0;f<m;f+=3)for(let k=0;k<3;k++){const g=c(f,k);nb[p[g]++]=c(f,(k+1)%3);nb[p[g]++]=c(f,(k+2)%3)}
  // positions in the space of the rig, where left and right are x and -x
  o.updateMatrixWorld(true);rig.updateMatrixWorld(true);const e=rig.matrixWorld.clone().invert().multiply(o.matrixWorld).elements,P=new Float32Array(N*3);for(let g=0;g<N;g++){const i=rep[g]*3,x=J.rest[i],y=J.rest[i+1],z=J.rest[i+2];P[g*3]=e[0]*x+e[4]*y+e[8]*z+e[12];P[g*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13];P[g*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]}
  return {o,J,N,rep:Int32Array.from(rep),nx,of,nb,at,P,dirty:false};
}
/* the partner of every place on the other side; back: the places that look at this one */
function pairs(m){
  if(m.mir)return m;const M=window.SupShapes.mirrorMap(m.P),n=m.N,L=new Uint32Array(n+1);m.mir=M.map;m.mid=M.mid;for(let g=0;g<n;g++)if(m.mir[g]>=0)L[m.mir[g]+1]++;for(let g=0;g<n;g++)L[g+1]+=L[g];const p=L.slice(0,n),B=new Int32Array(L[n]);for(let g=0;g<n;g++)if(m.mir[g]>=0)B[p[m.mir[g]]++]=g;m.bAt=L;m.back=B;return m;
}
const sk=(m)=>m.J.sk;
/* weight of a bone at a place; the four influences of a point always add up to one */
function get(m,g,b){const S=sk(m),o=m.rep[g]*4;let w=0;for(let k=0;k<4;k++)if(S.idx[o+k]===b)w+=S.wt[o+k];return w}
const spread=(m,g)=>{const S=sk(m),I=S.idx,V=S.wt,o=m.rep[g]*4;for(let i=m.nx[m.rep[g]];i>=0;i=m.nx[i])for(let k=0;k<4;k++){I[i*4+k]=I[o+k];V[i*4+k]=V[o+k]}m.dirty=true};
function put(m,g,b,w){
  const S=sk(m),I=S.idx,V=S.wt,o=m.rep[g]*4;w=clamp(w,0,1);let s=-1,lo=0;for(let k=0;k<4;k++){if(V[o+k]>0&&I[o+k]===b){if(s<0)s=k;else{V[o+s]+=V[o+k];V[o+k]=0}}if(V[o+k]<V[o+lo])lo=k}
  if(s<0){if(w<1e-4)return;s=lo;I[o+s]=b;V[o+s]=0}let rest=0;for(let k=0;k<4;k++)if(k!==s)rest+=V[o+k];
  if(rest>1e-6){const q=(1-w)/rest;for(let k=0;k<4;k++)if(k!==s)V[o+k]*=q;V[o+s]=w}
  else if(w>=.9999)V[o+s]=1;else{let p=W.parent[b];if(p<0)p=W.parent.indexOf(b);if(p<0||p===b)V[o+s]=1;else{const k=(s+1)%4;I[o+k]=p;V[o+k]=1-w;V[o+s]=w}}
  spread(m,g);
}
/* the influences of a place written anew from a list: the four strongest stay */
function set(m,g,L,even){const S=sk(m),o=m.rep[g]*4;L=[...L].filter(e=>e[1]>1e-5).sort((a,b)=>b[1]-a[1]).slice(0,4);if(even){const K2=L.filter(e=>{const t=W.mate[e[0]];return t<0||L.some(q=>q[0]===t)});if(K2.length)L=K2}const s=L.reduce((a,e)=>a+e[1],0);if(!s)return;for(let k=0;k<4;k++){S.idx[o+k]=L[k]?L[k][0]:0;S.wt[o+k]=L[k]?L[k][1]/s:0}spread(m,g)}
const list=(m,g)=>{const S=sk(m),o=m.rep[g]*4,M=new Map();for(let k=0;k<4;k++)if(S.wt[o+k]>0)M.set(S.idx[o+k],(M.get(S.idx[o+k])||0)+S.wt[o+k]);return M};
/* in the middle of the body a bone and its twin on the other side pull equally */
function putBoth(m,g,a,b,w){w=clamp(w,0,.5);const M=list(m,g);M.delete(a);M.delete(b);let r=0;for(const v of M.values())r+=v;if(!r&&w<.5)return w>1e-4&&set(m,g,[[a,.5],[b,.5]]);for(const [k,v] of M)M.set(k,v/r*(1-2*w));M.set(a,w);M.set(b,w);set(m,g,M,true)}
/* ---------------- colors on the body ---------------- */
const hue=(i)=>{const h=(i*.61803)%1*6,f=h-Math.floor(h),q=1-f;return [[1,f,.15],[q,1,.15],[.15,1,f],[.15,q,1],[f,.15,1],[1,.15,q]][Math.floor(h)%6]};
function tint(){
  const T=K().T;if(!W)return;const cols=W.o.all?W.R.bones.map((_,i)=>hue(i)):null;for(const m of W.ms){const o=m.o,n=m.J.n,S=sk(m),g=o.geometry;let c=g.attributes.color;if(!c||c.count!==n||!o.userData.wv){c=new T.BufferAttribute(new Float32Array(n*3),3);g.setAttribute('color',c)}const a=c.array;
    for(let i=0;i<n;i++){let r=0,q=0,b=0;if(cols){for(let k=0;k<4;k++){const w=S.wt[i*4+k];if(!w)continue;const h=cols[S.idx[i*4+k]]||[1,1,1];r+=h[0]*w;q+=h[1]*w;b+=h[2]*w}}else{let w=0;for(let k=0;k<4;k++)if(S.idx[i*4+k]===W.bone)w+=S.wt[i*4+k];r=clamp((w*2-.5)*1.4,0,1);q=Math.max(.05,w<.5?w*2:2-w*2);b=Math.max(0,1-w*2.2)}a[i*3]=r;a[i*3+1]=q;a[i*3+2]=b}
    c.needsUpdate=true;const mt=o.material;if(!o.userData.wv||!mt.vertexColors){mt.vertexColors=true;mt.color.set('#ffffff');mt.map=null;mt.needsUpdate=true;o.userData.wv=true}}
}
function choose(i){if(!W||i<0)return;untest();W.bone=i;const st=K().st;K().rigBuild(W.rig);K().rigShowBones();st.ext.hint='Drag on the body to change how much “'+W.R.bones[i].name+'” moves it · Shift smooths · Ctrl takes away · Alt-click picks the bone';tint();K().drawProps();K().syncTop();const b=K().st.win.querySelector('.wpB button.on'),q=b&&b.parentNode;if(b){const t=b.offsetTop-q.offsetTop;if(t<q.scrollTop||t+b.offsetHeight>q.scrollTop+q.clientHeight)q.scrollTop=Math.max(0,t-q.clientHeight/2)}}
/* ---------------- brush ---------------- */
function hitAt(e){const T=K().T,st=K().st,r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);K().looseBounds();const h=rc.intersectObjects(W.ms.map(m=>m.o),false)[0];return h||null}
function dab(h,e){
  const T=K().T,st=K().st,O=W.o,dist=st.cam.position.distanceTo(h.point),R=O.size*2*Math.tan(st.cam.fov*Math.PI/360)*dist/st.canvas.clientHeight,tool=e.shiftKey?'smooth':O.tool,inv=(e.ctrlKey||e.metaKey),val=inv?(tool==='paint'?0:O.val):O.val,hn=h.face.normal.clone().transformDirection(h.object.matrixWorld),pr=e.pointerType==='pen'&&e.pressure>0?clamp(e.pressure*1.3,.05,1):1,str=O.str*pr;
  for(const m of W.ms){const o=m.o,A=o.geometry.attributes.position.array,N=o.geometry.attributes.normal.array,lp=o.worldToLocal(h.point.clone()),sc=o.getWorldScale(new T.Vector3()),r=R/((Math.abs(sc.x)+Math.abs(sc.y)+Math.abs(sc.z))/3||1),r2=r*r,ln=hn.clone().transformDirection(o.matrixWorld.clone().invert()),hit=[];
    for(let g=0;g<m.N;g++){const i=m.rep[g]*3,dx=A[i]-lp.x,dy=A[i+1]-lp.y,dz=A[i+2]-lp.z,d=dx*dx+dy*dy+dz*dz;if(d>=r2)continue;if(!O.through&&N[i]*ln.x+N[i+1]*ln.y+N[i+2]*ln.z<-.15)continue;const t=1-Math.sqrt(d)/r;hit.push(g,t*t*(3-2*t))}
    if(!hit.length&&o===h.object){let bd=1e18,bg=-1;for(const v of [h.face.a,h.face.b,h.face.c]){const d=(A[v*3]-lp.x)**2+(A[v*3+1]-lp.y)**2+(A[v*3+2]-lp.z)**2;if(d<bd){bd=d;bg=m.of[v]}}hit.push(bg,1)} // a brush smaller than the faces still takes the nearest corner
    if(!hit.length)continue;const b=W.bone,out=[];for(let q=0;q<hit.length;q+=2){const g=hit[q],f=hit[q+1],w=get(m,g,b);let v=w;
      if(tool==='paint')v=w+(val-w)*Math.min(1,f*str*1.4);else if(tool==='smooth'){const p0=m.at[g],p1=m.at[g+1];if(p1>p0){let s=0;for(let p=p0;p<p1;p++)s+=get(m,m.nb[p],b);v=w+(s/(p1-p0)-w)*Math.min(1,f*str*1.6)}}else{const up=(tool==='add')!==inv;v=w+(up?1:-1)*f*str*.22}
      if(Math.abs(v-w)>1e-5)out.push(g,v)}
    const t=O.sym?W.mate[b]:-1;if(t>=0&&out.length)pairs(m);for(let q=0;q<out.length;q+=2){const g=out[q],v=out[q+1];if(t>=0&&t!==b&&m.mir[g]===g){putBoth(m,g,b,t,v);continue}put(m,g,b,v);if(t>=0)for(let p=m.bAt[g];p<m.bAt[g+1];p++)if(m.back[p]!==g)put(m,m.back[p],t,v)}
    if(m.dirty){sk(m).lastSig='';m.J.kick=true}}
}
const pose=()=>{tint();K().jigStep(1e-4);tint()};
function down(e){
  if(!W||e.button)return false;ring(e);const h=hitAt(e);if(!h)return false;if(e.altKey){const m=W.ms.find(q=>q.o===h.object),S=sk(m),by=new Map();for(const v of [h.face.a,h.face.b,h.face.c])for(let k=0;k<4;k++)by.set(S.idx[v*4+k],(by.get(S.idx[v*4+k])||0)+S.wt[v*4+k]);choose([...by].sort((a,b)=>b[1]-a[1])[0][0]);return true}
  W.stroke={last:h.point.clone(),x:e.clientX,y:e.clientY};dab(h,e);tint();return true}
function move(e){
  if(!W)return false;ring(e);const s=W.stroke;if(!s)return false;const L=e.getCoalescedEvents?e.getCoalescedEvents():[e];let did=false;for(const q of L.length?L:[e]){if(Math.hypot(q.clientX-s.x,q.clientY-s.y)<W.o.size*.2)continue;s.x=q.clientX;s.y=q.clientY;const h=hitAt(q);if(!h)continue;s.last.copy(h.point);dab(h,e);did=true}if(did)tint();return true}
function up(){if(!W||!W.stroke)return false;W.stroke=null;keep('Paint weights');return true}
function keep(label){let n=0;for(const m of W.ms){if(!m.dirty)continue;m.dirty=false;n++;const S=sk(m),q=K().info(m.o).skin;q.idx=Array.from(S.idx);q.wt=Array.from(S.wt,v=>Math.round(v*1e4)/1e4);S.sig=JSON.stringify(W.R.bones)+'|'+m.J.n+'|file';S.lastSig=''}if(n){K().commit(label);K().jigStep(1e-4);tint()}}
function ring(e){const st=K().st;let el=W.ring;if(!el){el=W.ring=document.createElement('div');el.className='s3-ring';el.innerHTML='<i></i>';st.view.appendChild(el)}const b=st.view.getBoundingClientRect(),over=e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom&&e.target===st.canvas||!!W.stroke;el.hidden=!over;if(!over)return;const r=W.o.size,c=el.firstChild;el.style.transform=`translate(${e.clientX-b.left}px,${e.clientY-b.top}px)`;c.style.width=c.style.height=r*2+'px';c.style.margin=`${-r}px 0 0 ${-r}px`}

/* ---------------- whole-body commands ---------------- */
function each(fn){for(const m of W.ms){fn(m);sk(m).lastSig='';m.J.kick=true}}
function smoothAll(){const b=W.bone;each(m=>{const v=new Float32Array(m.N);for(let r=0;r<2;r++){for(let g=0;g<m.N;g++){const p0=m.at[g],p1=m.at[g+1],w=get(m,g,b);let s=0;for(let p=p0;p<p1;p++)s+=get(m,m.nb[p],b);v[g]=p1>p0?w*.5+s/(p1-p0)*.5:w}for(let g=0;g<m.N;g++)if(Math.abs(v[g]-get(m,g,b))>1e-4)put(m,g,b,v[g])}});keep('Smooth weights')}
function otherSide(){ // the side of the chosen bone (or +x) is copied to the other; the middle is made even
  const sg=/\.R$|right/i.test(W.R.bones[W.bone].name)?-1:1,twin=(b)=>W.mate[b]>=0?W.mate[b]:b;let n=0;each(m=>{pairs(m);const todo=[];for(let g=0;g<m.N;g++){const j=m.mir[g],x=(m.P[g*3]-m.mid)*sg;if(j<0||(j!==g&&x>=0))continue;const A=list(m,j),B=new Map();if(j===g){for(const [b,v] of A)for(const t of [b,twin(b)])B.set(t,(B.get(t)||0)+v/2)}else{for(const [b,v] of A)B.set(twin(b),(B.get(twin(b))||0)+v);n++}todo.push([g,B])}for(const [g,B] of todo)set(m,g,B,m.mir[g]===g)});keep('Mirror weights');K().toast(n?'Copied to the '+(sg>0?'right':'left')+' side':'The two sides of this mesh do not match')}
function automatic(){for(const m of W.ms){const q=K().info(m.o).skin;delete q.idx;delete q.wt;m.J.sk=null}K().jigStep(1e-4);for(const m of W.ms){m.J=m.o.userData.jig;m.dirty=false}K().commit('Automatic weights');tint();K().toast('Weights worked out again from the bones')}
function fill(v){const b=W.bone;each(m=>{for(let g=0;g<m.N;g++)put(m,g,b,v)});keep(v?'Fill weights':'Clear weights')}
/* bends the bone for a look, without changing the pose */
function tryOut(){const T=K().T,rt=K().rigRT(W.rig),b=W.R.bones[W.bone],j=rt.map.get(b.id);if(!j)return;const q0=W.R.pose&&W.R.pose[b.id],q=new T.Quaternion();if(q0)q.fromArray(q0);const a=W.test.ang*Math.PI/180,v=new T.Vector3(W.test.ax==='x'?1:0,W.test.ax==='y'?1:0,W.test.ax==='z'?1:0);j.quaternion.copy(q).multiply(new T.Quaternion().setFromAxisAngle(v,a))}
function untest(){if(W&&W.test.ang){W.test.ang=0;K().rigApplyPose(W.rig)}}

/* ---------------- strip, panel, keys ---------------- */
function tools(et){
  const o=W.o,ico=K().ico,sl=(id,l,v,b,t)=>`<label class="s3ck" title="${t}">${l} <input type="range" id="${id}" min="${id==='wpZ'?3:0}" max="${b}" value="${v}" style="width:84px"><input type="number" id="${id}N" min="${id==='wpZ'?3:0}" max="${b}" value="${v}" aria-label="${l}"></label>`;
  et.innerHTML=TOOLS.map(([id,l,ic,t])=>`<button data-wt="${id}" class="${o.tool===id?'on':''}" title="${t}">${ico(ic)}${l}</button>`).join('')+(o.tool==='paint'?sl('wpV','Value',Math.round(o.val*100),100,'How strongly the bone moves the spot (number keys)'):'')+sl('wpZ','Size',Math.round(o.size),400,'Brush size ( [ and ] )')+sl('wpS','Strength',Math.round(o.str*100),100,'Shift+[ and Shift+]')+`<button data-wx="sym" class="${o.sym?'on':''}" title="What you do on one side happens on the other side too, for the matching bone">Mirror</button><button data-wx="done">Done</button>`;
  et.querySelectorAll('[data-wt]').forEach(b=>b.onclick=()=>{o.tool=b.dataset.wt;save();K().syncTop()});et.querySelector('[data-wx=sym]').onclick=()=>{o.sym=!o.sym;save();K().syncTop()};et.querySelector('[data-wx=done]').onclick=()=>{K().extExit();K().syncTop()};
  const two=(id,f)=>{const a=et.querySelector('#'+id),b=et.querySelector('#'+id+'N');if(!a)return;a.oninput=()=>{b.value=a.value;f(+a.value)};b.oninput=()=>{if(b.value===''||!isFinite(+b.value))return;const v=clamp(+b.value,+b.min,+b.max);a.value=v;f(v)};a.onchange=b.onchange=save};two('wpV',v=>o.val=v/100);two('wpZ',v=>o.size=v);two('wpS',v=>o.str=v/100);
}
function panel(el){
  if(!W){el.innerHTML='';return}const o=W.o,esc=K().esc,fld=K().fld,R=W.R,depth=(i)=>{let d=0,p=W.parent[i];while(p>=0&&d<20){d++;p=W.parent[p]}return d};
  el.innerHTML=`<div class="s3-sec">Bone</div><div class="s3-bones wpB">${R.bones.map((b,i)=>`<button data-wb="${i}" class="${i===W.bone?'on':''}" style="padding-left:${6+depth(i)*10}px">${o.all?`<i style="background:rgb(${hue(i).map(v=>Math.round(v*255)).join()})"></i>`:K().ico('bone')} ${esc(b.name)}</button>`).join('')}</div>
   <div class="s3-note">${o.all?'Every bone has its own color. Mixed colors share the spot.':'Red follows the bone fully, blue not at all.'}</div>
   <div class="s3-sec">Try it out</div>${fld('Bend',`<input type="range" id="wpT" min="-120" max="120" value="${W.test.ang}"><select id="wpA" style="width:52px">${['x','y','z'].map(a=>`<option${W.test.ax===a?' selected':''}>${a}</option>`).join('')}</select>`)}<div class="s3-note">Bends the chosen bone for a look. The pose stays as it was.</div>
   <div class="s3-sec">Show</div>${fld('Colors',`<select id="wpC"><option value="0">The chosen bone</option><option value="1"${o.all?' selected':''}>All bones</option></select>`)}${fld('Brush',`<label class="s3ck" title="Also changes the far side under the brush"><input type="checkbox" id="wpH"${o.through?' checked':''}> reaches through</label>`)}
   <div class="s3-sec">Whole body</div><div class="s3-btns"><button id="wpSm" title="Evens out the weights of the chosen bone everywhere">Smooth this bone</button><button id="wpMi" title="Copies this side of the body to the other side">Copy to the other side</button><button id="wpF1" title="The bone moves everything">Fill</button><button id="wpF0" title="The bone moves nothing">Clear</button><button id="wpAu" title="Works all weights out again from where the bones are">Automatic again</button></div>`;
  const $=(s)=>el.querySelector(s);el.querySelectorAll('[data-wb]').forEach(b=>b.onclick=()=>choose(+b.dataset.wb));$('#wpT').oninput=()=>{W.test.ang=+$('#wpT').value;tryOut()};$('#wpT').ondblclick=()=>{$('#wpT').value=0;W.test.ang=0;tryOut()};$('#wpA').onchange=()=>{W.test.ax=$('#wpA').value;tryOut()};
  $('#wpC').onchange=()=>{o.all=$('#wpC').value==='1';save();tint();K().drawProps()};$('#wpH').onchange=()=>{o.through=$('#wpH').checked;save()};$('#wpSm').onclick=smoothAll;$('#wpMi').onclick=otherSide;$('#wpF1').onclick=()=>fill(1);$('#wpF0').onclick=()=>fill(0);$('#wpAu').onclick=automatic;
}
function key(e,k,ctrl){
  if(!W||ctrl)return false;const o=W.o;if('[]{}'.includes(e.key)&&e.key.length===1){const u=e.key===']'||e.key==='}';if(e.shiftKey)o.str=clamp(o.str+(u?.05:-.05),.02,1);else o.size=clamp(o.size*(u?1.15:1/1.15),3,400);save();K().syncTop();if(W.ring){const c=W.ring.firstChild;c.style.width=c.style.height=o.size*2+'px';c.style.margin=`${-o.size}px 0 0 ${-o.size}px`}return true}
  if(/^[0-9]$/.test(k)&&!e.altKey){o.val=k==='0'?1:+k/10;save();K().syncTop();return true}const t={b:'paint',a:'add',d:'sub',s:'smooth'}[k];if(t&&!e.shiftKey){o.tool=t;save();K().syncTop();return true}
  if(k==='tab'){K().extExit();K().syncTop();return true}return ['g','r','w','e','k','h','x','delete','backspace'].includes(k);
}
function exit(){const w=W;if(!w)return;if(w.stroke){w.stroke=null;keep('Paint weights')}untest();save();W=null;if(w.ring)w.ring.remove();K().weightView(false);for(const m of w.ms){const o=m.o;if(o.userData.wv){if(o.geometry.attributes.color)o.geometry.deleteAttribute('color');o.material.vertexColors=false;o.material.needsUpdate=true;o.userData.wv=false;K().applyMat(o)}}K().st.ext=null;try{if(w.rig.parent)K().rigBuild(w.rig)}catch(e){}}

const css=document.createElement('style');css.textContent='#s3dWin .wpB i{width:10px;height:10px;border-radius:50%;flex:none}';document.head.appendChild(css);
function boot(){const k=K();if(!k||!window.SupShapes){setTimeout(boot,60);return}k.MODES3.weights={label:'Weights',title:'Paint how much each bone moves each spot',bar:false,enter:()=>enter()}}
boot();
window.SupWeights={enter,get w(){return W},get,put,pairs,list,choose,automatic,otherSide,smoothAll,fill,tint,tryOut};
})();
