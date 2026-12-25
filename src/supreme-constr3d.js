/* Supreme constraints — objects that watch, follow, copy, carry and limit each other in the 3D Studio, limbs that reach for something,
   and two new things to work with: paths and handles. An object keeps its rules in R.cons=[{id,type,on,inf,target,bone,…}];
   its own place (position, turn, size) is never changed, only the matrix it is drawn with. Needs window.Sup3DKit. Exposes window.SupConstr3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),R4=(v)=>Math.round(v*1e4)/1e4,RAD=Math.PI/180,X3=['x','y','z'];
const nid=()=>'k'+Math.random().toString(36).slice(2,8);
const TYPES={
  look:{l:'Look at',i:'eye',need:'obj',t:'Always turns toward another object, like eyes, a camera or a spotlight'},
  follow:{l:'Follow a path',i:'route',need:'path',t:'Moves along a path'},
  child:{l:'Carried by',i:'link',need:'obj',t:'Moves along with another object or a hand, as if held'},
  copyP:{l:'Copy position',i:'copy',need:'obj',t:'Goes where another object goes'},
  copyR:{l:'Copy rotation',i:'copy',need:'obj',t:'Turns as another object turns'},
  copyS:{l:'Copy scale',i:'copy',need:'obj',t:'Grows and shrinks with another object'},
  near:{l:'Keep distance',i:'magnet',need:'obj',t:'A leash: stays within, outside or exactly at a distance'},
  floor:{l:'Stay above',i:'minus',t:'Never sinks below a height, or below another object'},
  limitP:{l:'Limit position',i:'scan',t:'Stays between two values on each axis'},
  limitR:{l:'Limit rotation',i:'scan',t:'Turns only so far on each axis'},
  spin:{l:'Keep turning',i:'refresh-cw',t:'Turns on and on by itself: wheels, planets, fans'},
  shake:{l:'Shake',i:'activity',t:'A restless movement, like a camera held by hand'},
  ik:{l:'Limb reaches for…',i:'bone',need:'obj',rig:1,t:'A hand or foot goes to another object, and the arm or leg bends to follow (IK)'},
};
const num=(v,d,a,b)=>{v=+v;if(!Number.isFinite(v))v=d;return a==null?v:clamp(v,a,b)},str=(v,n)=>typeof v==='string'&&v?v.slice(0,n||60):undefined,vec=(v,d)=>Array.isArray(v)&&v.length===d.length&&v.every(Number.isFinite)?v.map(Number):d.slice();
/* rules from a saved file: only what is known, only the right kinds of values */
function clean(L){if(!Array.isArray(L))return undefined;const out=[];for(const c of L.slice(0,40)){if(!c||typeof c!=='object'||!Object.prototype.hasOwnProperty.call(TYPES,c.type))continue;const o={id:/^[\w-]{1,24}$/.test(c.id)?c.id:nid(),type:c.type,on:c.on===0?0:1,inf:num(c.inf,1,0,1)};if(str(c.name))o.name=str(c.name);if(str(c.target))o.target=str(c.target);if(str(c.bone))o.bone=str(c.bone);
    for(const [k,d,a,b] of [['t',0,-1e4,1e4],['roll',0,-1e4,1e4],['d',1,0,1e5],['h',0,-1e5,1e5],['speed',1,-1e4,1e4],['amt',.05,0,1e3],['rot',2,0,360]])if(c[k]!=null)o[k]=num(c[k],d,a,b);for(const k of ['turn','offs','keep','same','flip'])if(c[k]!=null)o[k]=+c[k]?1:0;
    if(/^-?[xyz]$/.test(c.axis))o.axis=c.axis;if(['max','min','is'].includes(c.how))o.how=c.how;if(Array.isArray(c.ax)&&c.ax.length===3)o.ax=c.ax.map(v=>v?1:0);if(Array.isArray(c.off))o.off=vec(c.off,[0,0,0]);if(Array.isArray(c.m))o.m=vec(c.m,new Array(16).fill(0));if(Array.isArray(c.oq))o.oq=vec(c.oq,[0,0,0,1]);if(Array.isArray(c.lim)&&c.lim.length===6)o.lim=c.lim.map(v=>v==null||!Number.isFinite(+v)?null:+v);if(str(c.ib))o.ib=str(c.ib);if(str(c.pole))o.pole=str(c.pole);if(c.len!=null)o.len=num(c.len,2,1,8)|0;out.push(o)}return out.length?out:undefined}
const cleanPath=(p)=>{if(!p||typeof p!=='object'||!Array.isArray(p.pts))return {pts:[[-1,0,0],[1,0,0]],closed:0,line:0};const pts=p.pts.slice(0,2000).filter(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)).map(v=>v.map(Number));return {pts:pts.length?pts:[[0,0,0]],closed:+p.closed?1:0,line:+p.line?1:0}};

/* ---------------- paths ---------------- */
const curves=new WeakMap();
function curveOf(o){const R=K().info(o),P=R.path;if(!P||P.pts.length<2)return null;const sig=JSON.stringify(P),e=curves.get(o);if(e&&e.sig===sig)return e.c;const T=K().T,v=P.pts.map(p=>new T.Vector3(...p));let c;if(P.line||v.length<3){c=new T.CurvePath();for(let i=1;i<v.length;i++)c.add(new T.LineCurve3(v[i-1],v[i]));if(P.closed&&v.length>2)c.add(new T.LineCurve3(v[v.length-1],v[0]))}else c=new T.CatmullRomCurve3(v,!!P.closed,'centripetal');c.arcLengthDivisions=Math.max(200,v.length*24);curves.set(o,{sig,c});return c}
/* what paths and handles look like while working; renders and files leave it out */
function dress(o){
  const R=K().info(o),T=K().T;if(R.kind==='path'){const sig=JSON.stringify(R.path);if(o.userData.dress===sig&&o.userData.dressed&&o.userData.dressed.parent===o)return;undress(o);const g=new T.Group();g.userData.helper=true;const c=curveOf(o);if(c){const n=clamp(R.path.pts.length*14,32,600),mk=(r,m)=>{const t=new T.Mesh(new T.TubeGeometry(c,n,r,5,!!R.path.closed),m);t.userData.helper=true;t.userData.pick=o;t.castShadow=t.receiveShadow=false;return t};g.add(mk(.012,new T.MeshBasicMaterial({color:'#ffb020',toneMapped:false})));const f=mk(.07,new T.MeshBasicMaterial());f.visible=false;g.add(f);
      const a=c.getPointAt(0),d=c.getTangentAt(0),k=new T.Mesh(new T.ConeGeometry(.05,.14,10),new T.MeshBasicMaterial({color:'#ffb020',toneMapped:false}));k.userData.helper=true;k.userData.pick=o;k.position.copy(a);k.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());g.add(k)}o.add(g);o.userData.dressed=g;o.userData.dress=sig}
  else if(R.kind==='empty'){if(o.userData.dressed&&o.userData.dressed.parent===o)return;const g=new T.Group();g.userData.helper=true;const add=(m)=>{m.userData.helper=true;m.userData.pick=o;m.castShadow=m.receiveShadow=false;g.add(m)};for(const [a,c] of [['x','#ff5c5c'],['y','#6fdc55'],['z','#5c9dff']]){const m=new T.Mesh(new T.CylinderGeometry(.008,.008,.36,5),new T.MeshBasicMaterial({color:c,toneMapped:false}));if(a==='x')m.rotation.z=Math.PI/2;if(a==='z')m.rotation.x=Math.PI/2;add(m)}add(new T.Mesh(new T.SphereGeometry(.05,12,8),new T.MeshBasicMaterial({color:'#ffb020',toneMapped:false,wireframe:true})));const f=new T.Mesh(new T.SphereGeometry(.12,8,6),new T.MeshBasicMaterial());add(f);f.visible=false;o.add(g);o.userData.dressed=g}
}
function undress(o){const g=o.userData.dressed;if(!g)return;if(g.parent)g.parent.remove(g);g.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material)x.material.dispose()});delete o.userData.dressed;delete o.userData.dress}
function make(kind,name,extra){const T=K().T,st=K().st,o=new T.Group();o.userData.s3d=Object.assign({kind,keys:[]},extra||{});K().addNew(o,name);dress(o);return o}
const PRE={curve:()=>({pts:[[-1.6,.02,.6],[-.6,.02,-.6],[.6,.02,.6],[1.6,.02,-.6]],closed:0,line:0}),circle:()=>({pts:Array.from({length:8},(_,i)=>[R4(Math.cos(i/4*Math.PI)*1.5),.02,R4(Math.sin(i/4*Math.PI)*1.5)]),closed:1,line:0})};
const addPath=(k)=>make('path','Path',{path:PRE[k||'curve']()}),addEmpty=(p)=>{const o=make('empty','Handle');if(p){o.position.copy(p);o.updateMatrixWorld(true)}return o};

/* ---------------- working the rules out ---------------- */
const joint=(o,id)=>{const RT=K().rigRT(o);return RT&&RT.map.get(id)};
const targetOf=(c)=>{const o=c.target&&K().byUuid(c.target);if(!o)return null;if(c.bone&&K().rigOf(o)){const j=joint(o,c.bone);if(j)return j}return o};
const ready=(c)=>{if(c.on===0)return false;const t=TYPES[c.type];if(t.need){const o=c.target&&K().byUuid(c.target);if(!o||t.need==='path'&&(K().info(o).kind!=='path'||!curveOf(o)))return false}return true};
/* a turn that brings one axis of a thing into a direction and keeps another one upright */
function aim(axis,dir,up,roll){
  const T=K().T,ax=(a)=>new T.Vector3(a.includes('x')?1:0,a.includes('y')?1:0,a.includes('z')?1:0).multiplyScalar(a[0]==='-'?-1:1),f=dir.clone().normalize(),a1=ax(axis),a2=axis.endsWith('y')?new T.Vector3(0,0,axis[0]==='-'?1:-1):new T.Vector3(0,1,0),a3=a1.clone().cross(a2);let b2=up.clone().addScaledVector(f,-f.dot(up));if(b2.lengthSq()<1e-6){b2=new T.Vector3(0,0,f.y>0?-1:1).addScaledVector(f,-f.dot(new T.Vector3(0,0,f.y>0?-1:1)))}b2.normalize();
  const b3=f.clone().cross(b2),A=new T.Matrix4().makeBasis(a1,a2,a3),B=new T.Matrix4().makeBasis(f,b2,b3),q=new T.Quaternion().setFromRotationMatrix(B.multiply(A.transpose()));if(roll)q.premultiply(new T.Quaternion().setFromAxisAngle(f,roll*RAD));return q}
const noise=(x,s)=>{const h=(n)=>{let v=Math.imul(n^s,374761393);v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/2147483648-1},i=Math.floor(x),t=x-i,u=t*t*(3-2*t);return h(i)*(1-u)+h(i+1)*u},wob=(x,s)=>noise(x,s)*.7+noise(x*2.3+17,s+5)*.3;
const front=(o)=>o.isCamera||o.isLight?'-z':'z';
const DO={
  look(c,s,o,m){const d=m.p.clone().sub(s.p);if(o.target&&(o.isDirectionalLight||o.isSpotLight)){o.target.position.copy(o.target.parent?o.target.parent.worldToLocal(m.p.clone()):m.p);o.target.updateMatrixWorld(true);o.userData.aimed=true}if(d.lengthSq()<1e-10)return;s.q.copy(aim(c.axis||front(o),d,new (K().T.Vector3)(0,1,0),c.roll))},
  follow(c,s,o,m){const P=K().byUuid(c.target),cv=curveOf(P),closed=+K().info(P).path.closed;let t=(+c.t||0)/100;t=closed?t-Math.floor(t):clamp(t,0,1);const p=cv.getPointAt(t).applyMatrix4(P.matrixWorld);if(+c.offs&&c.off)p.add(new (K().T.Vector3)().fromArray(c.off));s.p.copy(p);if(+c.turn){const d=cv.getTangentAt(clamp(t,1e-4,1-1e-4)).transformDirection(P.matrixWorld);if(+c.flip)d.negate();s.q.copy(aim(c.axis||front(o),d,new (K().T.Vector3)(0,1,0),c.roll))}},
  child(c,s,o,m,t){const T=K().T,M=new T.Matrix4().fromArray(c.m||new T.Matrix4().elements).premultiply(t.matrixWorld);M.decompose(s.p,s.q,s.s)},
  copyP(c,s,o,m){const a=c.ax||[1,1,1];X3.forEach((x,i)=>{if(a[i])s.p[x]=m.p[x]+(+c.offs&&c.off?c.off[i]:0)})},
  copyR(c,s,o,m){const T=K().T,q=m.q.clone();if(+c.offs&&c.oq)q.multiply(new T.Quaternion().fromArray(c.oq));const a=c.ax||[1,1,1];if(a.every(Boolean)){s.q.copy(q);return}const A=new T.Euler().setFromQuaternion(q,'YXZ'),B=new T.Euler().setFromQuaternion(s.q,'YXZ');s.q.setFromEuler(new T.Euler(a[0]?A.x:B.x,a[1]?A.y:B.y,a[2]?A.z:B.z,'YXZ'))},
  copyS(c,s,o,m){const a=c.ax||[1,1,1];X3.forEach((x,i)=>{if(a[i])s.s[x]=m.s[x]*(+c.offs&&c.off?c.off[i]:1)})},
  near(c,s,o,m){const d=s.p.clone().sub(m.p),l=d.length(),r=+c.d||0;if(l<1e-9){if(c.how!=='max')s.p.y+=r;return}if(c.how==='min'?l<r:c.how==='is'?true:l>r)s.p.copy(m.p).addScaledVector(d,r/l)},
  floor(c,s,o,m){const y=(+c.h||0)+(m?m.p.y:0);if(s.p.y<y)s.p.y=y},
  limitP(c,s){const L=c.lim||[];X3.forEach((x,i)=>{if(L[i*2]!=null)s.p[x]=Math.max(s.p[x],L[i*2]);if(L[i*2+1]!=null)s.p[x]=Math.min(s.p[x],L[i*2+1])})},
  limitR(c,s){const T=K().T,e=new T.Euler().setFromQuaternion(s.q,'YXZ'),L=c.lim||[];X3.forEach((x,i)=>{let v=e[x]/RAD;if(L[i*2]!=null)v=Math.max(v,L[i*2]);if(L[i*2+1]!=null)v=Math.min(v,L[i*2+1]);e[x]=v*RAD});s.q.setFromEuler(e)},
  spin(c,s){const T=K().T,t=K().st.frame/(+K().st.set.fps||24),a=c.axis||'y';s.q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(a.includes('x')?1:0,a.includes('y')?1:0,a.includes('z')?1:0),(+c.speed||0)*t*2*Math.PI))},
  shake(c,s){const T=K().T,t=K().st.frame/(+K().st.set.fps||24)*(+c.speed||1)*2,a=+c.amt||0,r=(+c.rot||0)*RAD;let h=7;for(const q of c.id)h=(h*31+q.charCodeAt(0))|0;s.p.add(new T.Vector3(wob(t,h),wob(t,h+11),wob(t,h+23)).multiplyScalar(a).applyQuaternion(s.q));s.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(wob(t,h+37)*r,wob(t,h+41)*r,wob(t,h+53)*r*.6)))},
};
const parts=(m)=>{const T=K().T,o={p:new T.Vector3(),q:new T.Quaternion(),s:new T.Vector3()};m.decompose(o.p,o.q,o.s);return o};
function one(o){
  const T=K().T,R=K().info(o);let s=null;for(const c of R.cons){if(c.type==='ik'||!ready(c)||!(c.inf>0))continue;const t=targetOf(c),m=t&&parts(t.matrixWorld);if(!s)s=parts(o.matrixWorld);const w=c.inf<1?{p:s.p.clone(),q:s.q.clone(),s:s.s.clone()}:null;DO[c.type](c,s,o,m,t);if(w){s.p.lerpVectors(w.p,s.p.clone(),c.inf);s.q.copy(w.q.slerp(s.q,c.inf));s.s.lerpVectors(w.s,s.s.clone(),c.inf)}}
  if(!s)return;const M=new T.Matrix4().compose(s.p,s.q,s.s);if(o.parent)M.premultiply(o.parent.matrixWorld.clone().invert());if(M.elements.every(Number.isFinite)){o.matrix.copy(M);o.updateMatrixWorld(true)}
}
/* two bones and an end that reaches a spot; the knee or elbow keeps to its side, or looks at a pole */
function limb(rig,c){
  const T=K().T,R=K().rigOf(rig),RT=K().rigRT(rig),bone=(id)=>R.bones.find(b=>b.id===id),b=bone(c.ib),t=targetOf(c);if(!b||!t)return;const ch=[];let p=b;for(let i=0;i<Math.max(2,c.len||2);i++){p=p.parent&&bone(p.parent);if(!p)break;ch.push(p)}if(!ch.length)return;
  const J=(id)=>RT.map.get(id),end=J(b.id),wp=(j)=>new T.Vector3().setFromMatrixPosition(j.matrixWorld),wq=(j)=>j.getWorldQuaternion(new T.Quaternion()),was=[...ch.map(x=>J(x.id)),end].map(j=>[j,j.quaternion.clone()]),eq=wq(end),goal=wp(t);
  const turn=(j,from,to)=>{if(from.lengthSq()<1e-12||to.lengthSq()<1e-12)return;const q=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()),w=wq(j),pw=wq(j.parent);j.quaternion.copy(pw.invert().multiply(q).multiply(w));j.updateMatrixWorld(true)};
  if(ch.length===1||ch.length>2){for(let it=0;it<(ch.length>1?16:1);it++){for(const x of ch){const j=J(x.id),a=wp(j);turn(j,wp(end).sub(a),goal.clone().sub(a))}if(wp(end).distanceTo(goal)<1e-4)break}}
  else{const lo=J(ch[0].id),up=J(ch[1].id),a=wp(up),k=wp(lo),e=wp(end),la=k.distanceTo(a),lb=e.distanceTo(k),dv=goal.clone().sub(a);if(la>1e-6&&lb>1e-6&&dv.lengthSq()>1e-12){const d=clamp(dv.length(),Math.abs(la-lb)+1e-4,la+lb-1e-4),dir=dv.normalize();let pole=null;const po=c.pole&&K().byUuid(c.pole);if(po)pole=wp(po).sub(a);else{const n=k.clone().sub(a),line=e.clone().sub(a).normalize();pole=n.addScaledVector(line,-n.dot(line));if(pole.length()<la*.04){const leg=/thigh|leg|shin|knee|foot|calf/i.test(ch[1].name+ch[0].name+b.name);pole=new T.Vector3(0,0,leg?1:-1).transformDirection(rig.matrixWorld)}}
      if(+c.flip)pole.negate();pole.addScaledVector(dir,-pole.dot(dir));if(pole.lengthSq()<1e-10)pole.set(dir.y,dir.z,dir.x).addScaledVector(dir,-(dir.y*dir.x+dir.z*dir.y+dir.x*dir.z));pole.normalize();const co=clamp((la*la+d*d-lb*lb)/(2*la*d),-1,1),kn=a.clone().addScaledVector(dir,la*co).addScaledVector(pole,la*Math.sqrt(1-co*co));
      turn(up,k.sub(a),kn.sub(a));const k2=wp(lo);turn(lo,wp(end).sub(k2),a.clone().addScaledVector(dir,d).sub(k2))}}
  if(+c.turn){const q=wq(t);if(c.oq)q.multiply(new T.Quaternion().fromArray(c.oq));end.quaternion.copy(wq(end.parent).invert().multiply(q))}else if(+c.keep)end.quaternion.copy(wq(end.parent).invert().multiply(eq));
  if(c.inf<1)for(const [j,q] of was)j.quaternion.copy(q.slerp(j.quaternion,c.inf));rig.updateMatrixWorld(true);
}
const held=new Set(),free=(o)=>{held.delete(o);o.matrixAutoUpdate=true;o.updateMatrix();if(o.userData.aimed&&o.target){o.target.position.set(0,0,0);delete o.userData.aimed}};
let busy=false;
function solve(){
  const k=K(),st=k&&k.st;if(!st||busy)return;const L=[];for(const o of k.userObjects()){const R=k.info(o);if(R.kind==='path'||R.kind==='empty')dress(o);if(R.cons&&R.cons.some(ready))L.push(o)}
  for(const o of [...held])if(!L.includes(o)||!o.parent){const was=held.has(o);if(was)free(o)}if(!L.length)return;busy=true;try{
    for(const o of L){held.add(o);o.matrixAutoUpdate=false;o.matrix.compose(o.position,o.quaternion,o.scale)}for(const o of L)if(k.rigOf(o)&&k.info(o).cons.some(c=>c.type==='ik'&&ready(c)))k.rigApplyPose(o);st.root.updateMatrixWorld(true);
    /* first those the others look at */
    const done=new Set(),open=new Set(),go=(o)=>{if(!o||done.has(o)||open.has(o))return;open.add(o);for(let p=o.parent;p&&p!==st.root;p=p.parent)if(L.includes(p))go(p);for(const c of k.info(o).cons||[])if(ready(c))for(const id of [c.target,c.pole])for(let t=id&&k.byUuid(id);t&&t!==st.root;t=t.parent)if(L.includes(t))go(t);
      open.delete(o);done.add(o);one(o);if(k.rigOf(o))for(const c of k.info(o).cons)if(c.type==='ik'&&ready(c)&&c.inf>0)limb(o,c)};for(const o of L)go(o);
  }finally{busy=false}
}
/* every frame as a pose, for files that know neither curves nor rules */
function bake(){
  const k=K(),st=k.st,T=k.T,L=k.userObjects().filter(o=>{const R=k.info(o);return R.cv||R.moves&&R.moves.length||R.cons&&R.cons.some(ready)});if(!L.length)return null;const out=new Map(L.map(o=>[o.uuid,[]])),was=st.frame,n=Math.max(1,+st.set.frames||1);
  for(let f=0;f<n;f++){st.frame=f;k.applyFrame(f);for(const o of L){const q=k.snapKey(o,f),R=k.info(o);if(held.has(o)){const s=parts(o.matrix);q.p=s.p.toArray().map(R4);q.q=s.q.toArray().map(v=>Math.round(v*1e6)/1e6);q.s=s.s.toArray().map(R4)}if(R.kind==='rig'){const RT=k.rigRT(o);for(const b of R.bones){const j=RT.map.get(b.id);if(j)q.pose[b.id]=j.quaternion.toArray().map(v=>Math.round(v*1e6)/1e6)}}out.get(o.uuid).push(q)}}
  st.frame=was;k.applyFrame(was);/* what stands still needs no key per frame */for(const [,q] of out)if(q.length>1&&q.every(a=>JSON.stringify(Object.assign({},a,{f:0}))===JSON.stringify(Object.assign({},q[0],{f:0}))))q.length=1;return out;
}
/* the drawn place becomes the real one */
function settle(o){if(!held.has(o))return;o.matrix.decompose(o.position,o.quaternion,o.scale)}

/* ---------------- adding and changing ---------------- */
const consOf=(o)=>K().info(o).cons||(K().info(o).cons=[]);
/* where things are now is remembered, so nothing jumps */
function grab(o,c){
  const T=K().T,t=targetOf(c);if(!t)return;const on=c.on;c.on=0;solve();o.updateWorldMatrix(true,false);t.updateWorldMatrix(true,false);const a=parts(o.matrixWorld),b=parts(t.matrixWorld);if(c.type==='child')c.m=t.matrixWorld.clone().invert().multiply(o.matrixWorld).toArray().map(v=>Math.round(v*1e6)/1e6);else if(c.type==='copyP')c.off=a.p.clone().sub(b.p).toArray().map(R4);else if(c.type==='copyR')c.oq=b.q.clone().invert().multiply(a.q).toArray().map(R4);else if(c.type==='copyS')c.off=X3.map(x=>R4(a.s[x]/(b.s[x]||1)));else if(c.type==='near')c.d=R4(a.p.distanceTo(b.p));
  else if(c.type==='ik'){const j=joint(o,c.ib);if(j){j.updateWorldMatrix(true,false);c.oq=parts(t.matrixWorld).q.invert().multiply(parts(j.matrixWorld).q).toArray().map(R4)}}c.on=on}
function add(o,type,opt){
  const k=K(),st=k.st,def={look:{},follow:{t:0,turn:1},child:{},copyP:{ax:[1,1,1],offs:1},copyR:{ax:[1,1,1],offs:1},copyS:{ax:[1,1,1],offs:1},near:{d:2,how:'max'},floor:{h:0},limitP:{lim:[null,null,0,null,null,null]},limitR:{lim:[-45,45,-45,45,-45,45]},spin:{axis:'y',speed:.5},shake:{amt:o.isCamera?.02:.05,rot:o.isCamera?.8:2,speed:1},ik:{len:2,keep:0}}[type];if(!def)return null;
  const c=Object.assign({id:nid(),type,on:1,inf:1},JSON.parse(JSON.stringify(def)),opt||{}),need=TYPES[type].need;if(need&&!c.target){/* the other thing that is selected, or the only one that fits */const other=st.sel.filter(x=>x!==o&&(need!=='path'||k.info(x).kind==='path')&&!inside(x,o)),all=k.userObjects().filter(x=>k.info(x).kind==='path');const t=other[0]||(need==='path'&&all.length===1?all[0]:null);if(t)c.target=t.uuid}
  consOf(o).push(c);if(c.target)grab(o,c);solve();k.commit(TYPES[type].l);k.refreshUI();return c}
const inside=(x,o)=>{for(let p=x;p;p=p.parent)if(p===o)return true;return false};
function addTo(o,btn){const k=K(),rig=k.rigOf(o);k.popMenu(btn,Object.entries(TYPES).filter(([t,v])=>!v.rig||rig).map(([t,v])=>[v.l,()=>t==='ik'?limbMenu(o,btn):add(o,t)]))}
/* hands and feet first */
function limbMenu(o,btn){const k=K(),R=k.rigOf(o),up=(b)=>{let n=0,p=b;while(p&&p.parent&&n<9){p=R.bones.find(x=>x.id===p.parent);if(p)n++}return n},L=R.bones.filter(b=>up(b)>=2),rank=(b)=>/hand|wrist/i.test(b.name)?0:/foot|ankle/i.test(b.name)?1:2;L.sort((a,b)=>rank(a)-rank(b));if(!L.length)return k.toast('This rig has no limb of two bones');k.popMenu(btn,L.slice(0,14).map(b=>[b.name,()=>reach(o,b)]))}
function reach(o,b,target){const k=K(),j=joint(o,b.id);j.updateWorldMatrix(true,false);let t=target||k.st.sel.find(x=>x!==o&&!inside(x,o));if(!t){const p=new (k.T.Vector3)().setFromMatrixPosition(j.matrixWorld);t=addEmpty(p);t.name=k.uniqueName(b.name+' handle')}const c=add(o,'ik',{ib:b.id,target:t.uuid,keep:/foot/i.test(b.name)?1:0,name:b.name});k.select([t]);k.toast('Move “'+t.name+'” and the limb follows');return c}
/* two keys from the start of the path to its end */
function ride(o,c){const k=K(),st=k.st,f=st.frame;c.t=0;k.setKey(o,0,true);c.t=100;k.setKey(o,Math.max(1,st.set.frames-1),true);const R=k.info(o);if(!R.cv)for(const q of R.keys)void q;st.frame=f;k.applyFrame(f);k.commit('Along the path');k.refreshUI();k.toast('Moves along the path from the first frame to the last. Press Space to play')}

/* ---------------- the panel ---------------- */
const nameOf=(o)=>o?o.name||'Object':'';
function pickList(o,c,key,none){const k=K(),need=TYPES[c.type].need==='path'&&key==='target',L=k.userObjects().filter(x=>x!==o&&!inside(x,o)&&!x.isAmbientLight&&(!need||k.info(x).kind==='path')&&!(k.info(x).skin&&k.info(x).skin.rig===o.uuid));return `<select data-k="${key}"><option value="">${none||'Choose…'}</option>${L.map(x=>`<option value="${x.uuid}" ${c[key]===x.uuid?'selected':''}>${k.esc(nameOf(x))}</option>`).join('')}</select>`}
function html(o,where){
  if(where==='pose')return '';const k=K(),R=k.info(o),esc=k.esc,fld=k.fld,ico=k.ico;let h='';
  if(R.kind==='path')h+=`<div class="s3-sec">Path</div>${fld('Closed',`<input type="checkbox" id="ptC" ${+R.path.closed?'checked':''}>`)}${fld('Straight lines',`<input type="checkbox" id="ptL" ${+R.path.line?'checked':''}>`)}<div class="s3-btns"><button id="ptE" title="Move, add and remove points in the view">${ico('spline')} Edit points</button><button id="ptO" title="A circle to go around on">Make a circle</button>${curveFrom2D()?'<button id="ptV" title="Takes the shape you drew with the Pen tool">From the 2D path</button>':''}</div><div class="s3-note">${R.path.pts.length} points. Give another object the rule “Follow a path” to move it along.</div>`;
  if(R.kind==='empty')h+=`<div class="s3-note">A handle shows only while you work. Let other things look at it, follow it or be carried by it.</div>`;
  const L=R.cons||[];h+=`<div class="s3-sec">Constraints</div>${L.length?'':`<div class="s3-note">Rules that move an object by themselves: look at something, follow a path, be carried by a hand.</div>`}`;
  for(const c of L){const t=TYPES[c.type],tg=c.target&&k.byUuid(c.target),rig=tg&&k.rigOf(tg),ok=ready(c)||c.on===0;h+=`<div class="ck${c.on===0?' off':''}" data-id="${c.id}"><div class="ck-h"><input type="checkbox" data-k="on" ${c.on===0?'':'checked'} title="On or off"><b>${ico(t.i)} ${esc(t.l)}${c.name?' · '+esc(c.name):''}</b><button class="s3i" data-a="menu" title="More">${ico('ellipsis')}</button></div>`;
    if(t.need)h+=fld(t.need==='path'?'Path':c.type==='ik'?'Reach for':c.type==='child'?'Carried by':'Target',`${pickList(o,c,'target')}<button class="s3i ck-p" data-a="pick" title="Click it in the view">${ico('crosshair')}</button>`);if(c.type==='floor')h+=fld('Above',pickList(o,c,'target','The ground'));
    if(rig&&t.need&&c.type!=='ik')h+=fld('Bone',`<select data-k="bone"><option value="">The whole rig</option>${rig.bones.map(b=>`<option value="${esc(b.id)}" ${c.bone===b.id?'selected':''}>${esc(b.name)}</option>`).join('')}</select>`);if(!ok&&t.need)h+=`<div class="s3-note">Choose ${t.need==='path'?'a path':'an object'} for this rule.</div>`;
    const ck=(key,l,ti)=>`<label class="s3ck" title="${ti||''}"><input type="checkbox" data-k="${key}" ${+c[key]?'checked':''}> ${l}</label>`,axes=`${X3.map((a,i)=>`<label class="s3ck"><input type="checkbox" data-ax="${i}" ${(c.ax||[1,1,1])[i]?'checked':''}> ${a.toUpperCase()}</label>`).join('')}`,ax=(d)=>`<select data-k="axis">${['x','-x','y','-y','z','-z'].map(a=>`<option value="${a}" ${(c.axis||d)===a?'selected':''}>${a.toUpperCase()}</option>`).join('')}</select>`,n=(key,st2,w)=>`<input type="number" data-k="${key}" step="${st2}" value="${R4(+c[key]||0)}" style="width:${w||70}px">`;
    if(c.type==='look')h+=o.isLight?'':fld('Front side',ax(front(o)))+fld('Roll°',n('roll',5));if(c.type==='follow')h+=fld('Place',`<input type="range" data-k="t" min="0" max="100" step="0.1" value="${clamp(+c.t||0,0,100)}"><output>${Math.round(+c.t||0)}%</output>`)+fld('Turn along',ck('turn','on','Points the way it moves')+(+c.turn?ax(front(o)):''))+`<div class="s3-btns"><button data-a="ride" title="Two keys: at the start on the first frame, at the end on the last">Move along it</button></div>`;
    if(/^copy/.test(c.type))h+=fld('Axes',axes)+fld('Keep offset',ck('offs','on','Keeps the difference there was when the rule was made'));if(c.type==='near')h+=fld('Distance',`<select data-k="how" style="width:92px">${[['max','at most'],['min','at least'],['is','exactly']].map(([v,l])=>`<option value="${v}" ${(c.how||'max')===v?'selected':''}>${l}</option>`).join('')}</select>${n('d',.1,60)}`);if(c.type==='floor')h+=fld('Height',n('h',.1));
    if(/^limit/.test(c.type)){const u=c.type==='limitR'?'°':'';h+=X3.map((a,i)=>fld(a.toUpperCase()+u+' from, to',`<input type="number" data-lim="${i*2}" value="${c.lim&&c.lim[i*2]!=null?c.lim[i*2]:''}" placeholder="–" step="0.1" style="width:58px"> – <input type="number" data-lim="${i*2+1}" value="${c.lim&&c.lim[i*2+1]!=null?c.lim[i*2+1]:''}" placeholder="–" step="0.1" style="width:58px">`)).join('')}
    if(c.type==='spin')h+=fld('Around',ax('y'))+fld('Turns a second',n('speed',.1));if(c.type==='shake')h+=fld('Move',n('amt',.01))+fld('Turn°',n('rot',.5))+fld('Speed',n('speed',.1));
    if(c.type==='ik')h+=fld('Bend toward',pickList(o,c,'pole','Its own side'))+fld('Bend the other way',ck('flip','on'))+fld('Hand or foot',ck('turn','turns like the target')+(+c.turn?'':ck('keep','keeps its angle','Stays level while the limb bends')));
    h+=fld('Influence',`<input type="range" data-k="inf" min="0" max="1" step="0.01" value="${c.inf}" title="How strongly the rule pulls. Key (K) remembers it, so it can fade in and out"><output>${Math.round(c.inf*100)}%</output>`)+'</div>'}
  return h+`<div class="s3-btns"><button id="ckA">${ico('plus')} Add a rule…</button></div>`;
}
function wire(el,o){
  const k=K(),R=k.info(o),$=(s)=>el.querySelector(s),a=$('#ckA');if(a)a.onclick=(e)=>{e.stopPropagation();addTo(o,a)};const redo=(l)=>{dress(o);solve();k.commit(l||'Path');k.drawProps()};
  if($('#ptC'))$('#ptC').onchange=(e)=>{R.path.closed=e.target.checked?1:0;redo()};if($('#ptL'))$('#ptL').onchange=(e)=>{R.path.line=e.target.checked?1:0;redo()};if($('#ptE'))$('#ptE').onclick=()=>{k.extEnter('path');k.syncTop()};if($('#ptO'))$('#ptO').onclick=()=>{R.path=PRE.circle();redo()};if($('#ptV'))$('#ptV').onclick=()=>{const p=curveFrom2D();if(p){R.path=p;redo()}};
  el.querySelectorAll('.ck').forEach(box=>{const c=(R.cons||[]).find(x=>x.id===box.dataset.id);if(!c)return;const done=(l,re)=>{solve();k.commit(l||TYPES[c.type].l);if(re)k.drawProps()};
    box.querySelectorAll('[data-k]').forEach(i=>{const key=i.dataset.k,live=()=>{const v=i.type==='checkbox'?(i.checked?1:0):i.type==='number'||i.type==='range'?+i.value:i.value;if((i.type==='number')&&(i.value===''||!Number.isFinite(v)))return false;c[key]=v===''?undefined:v;if(c[key]===undefined)delete c[key];const out=i.parentNode.querySelector('output');if(out&&i.type==='range')out.textContent=Math.round(key==='inf'?v*100:v)+'%';return true};
      if(i.type==='range'){i.oninput=()=>{live();solve()};i.onchange=()=>{live();if(k.st.autoKey)k.setKey(o,k.st.frame,true);done()}}else i.onchange=()=>{if(!live())return k.drawProps();if(key==='target'||key==='bone'||key==='offs'||(key==='turn'&&c.type==='ik'))grab(o,c);if(key==='target')delete c.bone;done(null,true)}});
    box.querySelectorAll('[data-ax]').forEach(i=>i.onchange=()=>{const v=c.ax||[1,1,1];v[+i.dataset.ax]=i.checked?1:0;c.ax=v;done()});box.querySelectorAll('[data-lim]').forEach(i=>i.onchange=()=>{const v=c.lim||[null,null,null,null,null,null];v[+i.dataset.lim]=i.value===''||!Number.isFinite(+i.value)?null:+i.value;c.lim=v;done()});
    box.querySelectorAll('[data-a]').forEach(b=>b.onclick=(e)=>{e.preventDefault();e.stopPropagation();if(b.dataset.a==='pick'){k.hint('Click the object in the view');k.st.pickFor=(t)=>{if(t&&t!==o&&!inside(t,o)&&(TYPES[c.type].need!=='path'||k.info(t).kind==='path')){c.target=t.uuid;delete c.bone;grab(o,c);solve();k.commit(TYPES[c.type].l)}else if(t)k.toast(TYPES[c.type].need==='path'?'That is not a path':'Choose another object');k.select([o])}}
      else if(b.dataset.a==='ride')ride(o,c);else{const i=R.cons.indexOf(c);k.popMenu(b,[...(['child','copyP','copyR','copyS','near'].includes(c.type)?[['Take the places as they are now',()=>{grab(o,c);done(null,true)}]]:[]),['Earlier',()=>{R.cons.splice(i,1);R.cons.splice(i-1,0,c);done('Order',true)},i===0],['Later',()=>{R.cons.splice(i,1);R.cons.splice(i+1,0,c);done('Order',true)},i===R.cons.length-1],...(c.type==='ik'?[]:[['Remove, but stay here',()=>{solve();settle(o);R.cons.splice(i,1);if(!R.cons.length)delete R.cons;done('Remove rule',true)}]]),['Remove',()=>{R.cons.splice(i,1);if(!R.cons.length)delete R.cons;done('Remove rule',true)}]])}})});
}
/* a shape drawn with the Pen tool, standing upright at the middle */
function curveFrom2D(){let L=null;try{L=window.SupCore.getActive()}catch(e){}const P=L&&L.vector&&L.vector.paths&&L.vector.paths[0];if(!P||!P.pts||P.pts.length<2)return null;const pts=[],p=P.pts,n=p.length,seg=(a,b)=>{for(let k=0;k<4;k++){const t=k/4,u=1-t;pts.push([u*u*u*a.x+3*u*u*t*a.ox+3*u*t*t*b.ix+t*t*t*b.x,u*u*u*a.y+3*u*u*t*a.oy+3*u*t*t*b.iy+t*t*t*b.y])}};for(let i=1;i<n;i++)seg(p[i-1],p[i]);if(P.closed&&n>2)seg(p[n-1],p[0]);else pts.push([p[n-1].x,p[n-1].y]);if(!pts.every(q=>q.every(Number.isFinite)))return null;
  const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),y1=Math.max(...ys),y0=Math.min(...ys),s=3/Math.max(1,x1-x0,y1-y0);return {pts:pts.map(q=>[R4((q[0]-(x0+x1)/2)*s),R4((y1-q[1])*s),0]),closed:P.closed?1:0,line:0}}

/* ---------------- editing a path in the view ---------------- */
let E=null;
function enter(keep){
  const k=K(),st=k.st,T=k.T,o=keep?k.byUuid(keep.id):st.sel.find(x=>k.info(x).kind==='path');if(!o)return k.toast('Select a path first');st.sel=[o];const g=new T.Group();g.userData.helper=true;st.scene.add(g);E={o,g,i:keep?keep.i:-1,add:keep?keep.add:false,H:[]};
  st.ext={id:'path',exit,down,key,tools,frame,esc:()=>{if(E.add){E.add=false;K().syncTop();return true}if(E.i>=0){E.i=-1;pts();gizmo();return true}return false},gizmo,giz,select:()=>st.sel.length===1&&st.sel[0]===o,again:()=>{const q={id:o.uuid,i:E?E.i:-1,add:E&&E.add};return ()=>enter(q)},hint:'Click a point to move it · Add: click where the next one goes · Delete removes it'};
  if((st.tab||'obj')!=='obj')k.setTab('obj');pts();gizmo();k.refreshUI();k.syncTop();
}
function pts(){const T=K().T,P=K().info(E.o).path;while(E.H.length>P.pts.length){const m=E.H.pop();E.g.remove(m);m.geometry.dispose()}while(E.H.length<P.pts.length){const m=new T.Mesh(new T.SphereGeometry(1,14,10),new T.MeshBasicMaterial({color:'#fff',toneMapped:false,depthTest:false}));m.renderOrder=20;m.userData.helper=true;E.g.add(m);E.H.push(m)}E.o.updateWorldMatrix(true,false);E.H.forEach((m,i)=>{m.position.fromArray(P.pts[i]).applyMatrix4(E.o.matrixWorld);m.material.color.set(i===E.i?'#ffb020':'#ffffff')})}
function frame(){if(!E)return;const c=K().st.cam;for(const m of E.H)m.scale.setScalar(Math.max(1e-4,c.position.distanceTo(m.position)*.0085))}
function gizmo(){const g=K().st.giz;g.detach();if(E&&E.i>=0&&E.H[E.i]){g.setMode('translate');g.attach(E.H[E.i])}}
function giz(w){const P=K().info(E.o).path,m=E.H[E.i];if(!m)return;if(w==='change'){const v=E.o.worldToLocal(m.position.clone());P.pts[E.i]=v.toArray().map(R4);dress(E.o);solve()}else if(w==='up')K().commit('Move point')}
function down(e){
  if(!E||e.button)return false;const k=K(),st=k.st,T=k.T,r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();if(st.giz.axis)return false;rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);let b=-1,bd=14;E.H.forEach((m,i)=>{const p=m.position.clone().project(st.cam);if(p.z>1)return;const d=Math.hypot((p.x+1)/2*r.width+r.left-e.clientX,(1-p.y)/2*r.height+r.top-e.clientY);if(d<bd){bd=d;b=i}});
  if(b>=0){E.i=b;pts();gizmo();k.syncTop();return true}if(!(E.add||e.ctrlKey||e.metaKey))return false;
  /* on a surface, on the ground, or as far away as the last point */
  k.looseBounds();const all=k.userObjects().filter(x=>k.info(x).kind==='mesh'&&x.visible),h=rc.intersectObjects(all,false)[0];let p=h?h.point.clone():null;if(!p){const q=new T.Vector3();if(rc.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),q)&&q.distanceTo(st.cam.position)<200)p=q}if(!p){const m=E.H[E.H.length-1],n=st.cam.getWorldDirection(new T.Vector3());p=new T.Vector3();if(!rc.ray.intersectPlane(new T.Plane().setFromNormalAndCoplanarPoint(n,m?m.position:new T.Vector3()),p))return true}
  const P=k.info(E.o).path,at=E.i>=0?E.i+1:P.pts.length;P.pts.splice(at,0,E.o.worldToLocal(p).toArray().map(R4));E.i=at;dress(E.o);solve();pts();gizmo();k.commit('Add point');k.syncTop();k.drawProps();return true}
function between(){const P=K().info(E.o).path,n=P.pts.length;if(n<2)return;const i=E.i>=0?E.i:n-2,j=(i+1)%n;if(j===0&&!+P.closed)return K().toast('Choose a point that has one after it');const c=curveOf(E.o);let v=null;if(!P.line&&n>2&&c.getPoint){const q=+P.closed?n:n-1;v=c.getPoint((i+.5)/q).toArray()}else v=P.pts[i].map((a,x)=>(a+P.pts[j][x])/2);P.pts.splice(i+1,0,v.map(R4));E.i=i+1;after('Add point')}
function drop(){const P=K().info(E.o).path;if(E.i<0)return K().toast('Click a point first');if(P.pts.length<=2)return K().toast('A path needs two points');P.pts.splice(E.i,1);E.i=Math.min(E.i,P.pts.length-1);after('Delete point')}
function after(l){dress(E.o);solve();pts();gizmo();K().commit(l);K().syncTop();K().drawProps()}
function tools(et){const ico=K().ico;et.innerHTML=`<button data-p="add" class="${E.add?'on':''}" title="Then click where the next point goes: on the ground or on an object (or hold Ctrl)">${ico('plus')}Add</button><button data-p="mid" title="A point halfway to the next">Between</button><button data-p="del" title="Delete the point (Delete)">${ico('minus')}Delete</button><button data-p="done">Done</button>`;et.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{const c=b.dataset.p;if(c==='add'){E.add=!E.add;K().syncTop()}else if(c==='mid')between();else if(c==='del')drop();else{K().extExit();K().syncTop()}})}
function key(e,k,ctrl){if(!E||ctrl)return false;if(k==='delete'||k==='backspace'||k==='x'){drop();return true}if(k==='a'){E.add=!E.add;K().syncTop();return true}if(k==='tab'){K().extExit();K().syncTop();return true}return ['g','r','s','w','e','h'].includes(k)}
function exit(){const w=E;E=null;if(!w)return;K().st.giz.detach();K().st.scene.remove(w.g);w.g.traverse(x=>{if(x.geometry)x.geometry.dispose()})}

const css=document.createElement('style');css.textContent=`#s3dWin .ck{border:1px solid var(--line2,#34353c);padding:4px 8px 6px;margin:0 0 8px;background:color-mix(in srgb,var(--panel2,#202127) 60%,transparent)}#s3dWin .ck.off>:not(.ck-h){opacity:.45}#s3dWin .ck-h{display:flex;align-items:center;gap:6px;margin:2px 0 4px}#s3dWin .ck-h b{flex:1;display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#s3dWin .ck select{min-width:0;flex:1}#s3dWin .ck .ck-p{flex:none;padding:3px}#s3dWin .ck output{min-width:34px;text-align:right;color:var(--dim,#9a9aa5)}`;document.head.appendChild(css);
function boot(){const k=K();if(!k){setTimeout(boot,60);return}(k.HOOK.panels=k.HOOK.panels||[]).push({html,wire});(k.HOOK.after=k.HOOK.after||[]).push(solve);(k.HOOK.tick=k.HOOK.tick||[]).push(solve);k.HOOK.cleanCons=clean;k.HOOK.cleanPath=cleanPath;k.HOOK.bake=bake;k.HOOK.adds=Object.assign(k.HOOK.adds||{},{path:()=>addPath('curve'),circle:()=>addPath('circle'),empty:()=>addEmpty()});k.MODES3.path={label:'Path',title:'Edit the points of a path',bar:false,enter:()=>enter()}}
boot();
window.SupConstr3D={TYPES,solve,add,grab,reach,ride,bake,clean,cleanPath,addPath,addEmpty,curveOf,aim,dress,settle,limb,get held(){return held},get e(){return E}};
})();
