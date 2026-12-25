/* Supreme keep — an open 3D scene is put away while it is worked on, so a reload or a crash costs nothing. And the way to the camera and the
   microphone: on claude.ai the first yes to one of them loads the page again, so what is open is put away first and comes back by itself.
   The scene lies in this browser (IndexedDB): its text, and beside it the heavy parts (points, weights, pictures), each written only once.
   When the graphics of the computer crash (a driver that hangs, a laptop that wakes up), the browser empties every picture of the page, the
   drawn layers and the undo steps too. That is noticed here, nothing empty is saved over the last good save, and one click brings all back.
   And when the page is loaded again in the same browser tab, by hand or because claude.ai has a newer version, what was open opens again.
   Exposes window.SupKeep. */
(function(){
"use strict";
const C=()=>window.SupCore,K=()=>window.Sup3DKit,X=()=>window.Sup3D&&window.Sup3D._t?window.Sup3D._t():null,nap=(ms)=>new Promise(r=>setTimeout(r,ms)),BACK='sup.back';
/* ---------------- the store ---------------- */
let db=null;
const base=()=>db||(db=new Promise(r=>{try{const q=indexedDB.open('supreme-scene3d',1);q.onupgradeneeded=()=>{q.result.createObjectStore('scene',{keyPath:'id'});q.result.createObjectStore('part')};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null);q.onblocked=()=>r(null)}catch(e){r(null)}}));
const ask=(q)=>new Promise((r,j)=>{q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});
const names=new Map();
function nameOf(v){ // a name that says what is in it
  if(typeof v==='string'){let n=names.get(v);if(!n){let h=2166136261,k=5381;for(let i=0;i<v.length;i++){const c=v.charCodeAt(i);h=Math.imul(h^c,16777619);k=(Math.imul(k,33)+c)|0}n='s'+v.length+'_'+(h>>>0).toString(36)+(k>>>0).toString(36);if(names.size>400)names.clear();names.set(v,n)}return n}
  return v._h!=null?(Array.isArray(v)?'a':v.constructor.name)+v.length+'_'+v._h.toString(36):null}
/* ---------------- an open 3D scene ---------------- */
let timer=0,busy=null,kept=null,at=0;
async function write(){
  const x=X(),st=x&&x.st;if(!st||!st.hist.length)return false;const e=st.hist[st.hi];if(e===kept)return true;const d=await base();if(!d)return false;
  // painted pictures are written out; they only live in the memory of the page
  const pics={};if(/paint:\d+/.test(e.s)&&window.SupPaint3D){if(!whole())return false;try{await SupPaint3D.flush()}catch(z){}for(const m of e.s.matchAll(/"(paint:\d+)"/g))if(!pics[m[1]]){const u=SupPaint3D.picURL(m[1]);if(u)pics[m[1]]=u}if(!whole())return false}
  const H=K().HOOK,sets={};for(const k in H.sets||{})try{sets[k]=H.sets[k].out(st.set[k])}catch(z){}
  const there=new Set(await ask(d.transaction('part','readonly').objectStore('part').getAllKeys())); // (asked anew each time: another tab may have been here)
  const B=[],news=[];e.B.forEach((v,i)=>{let n=nameOf(v);if(!n)n='x'+i+'_'+Date.now().toString(36);B.push(n);if(!there.has(n))news.push([n,v])});const P={};for(const k in pics){const n=nameOf(pics[k]);P[k]=n;if(!there.has(n)&&!news.some(q=>q[0]===n))news.push([n,pics[k]])}
  const live=new Set([...B,...Object.values(P)]),gone=[...there].filter(n=>!live.has(n));let count=0;try{count=(JSON.parse(e.s,(k,v)=>v&&typeof v==='object'&&v.$big!=null?0:v).objects||[]).filter(o=>!o.parent&&o.kind!=='light'&&o.kind!=='camera').length}catch(z){}
  await new Promise((r,j)=>{const t=d.transaction(['scene','part'],'readwrite'),p=t.objectStore('part');for(const [n,v] of news)p.put(v,n);for(const n of gone)p.delete(n);t.objectStore('scene').put({id:'last',when:Date.now(),s:e.s,B,P,sets:JSON.stringify(sets),count,layer:st.layerId||null});t.oncomplete=r;t.onerror=t.onabort=()=>j(t.error)});
  kept=e;at=performance.now();return true}
const save=()=>busy||(busy=write().catch(e=>{console.warn('3D scene not kept',e);return false}).finally(()=>{busy=null}));
/* a while after the last change, when nobody is drawing or playing */
function soon(){if(timer)return;timer=setTimeout(async function go(){const x=X(),st=x&&x.st;timer=0;if(!st||st.hist.length<2)return;if(st.playing||st.giz&&st.giz.dragging||performance.now()-(st.touch||0)<1200||performance.now()-at<8000){timer=setTimeout(go,2500);return}const f=window.requestIdleCallback;if(f)f(()=>save(),{timeout:4000});else save()},5000)}
async function last(){try{const d=await base();if(!d)return null;const e=await ask(d.transaction('scene','readonly').objectStore('scene').get('last'));return e&&typeof e.s==='string'&&Array.isArray(e.B)?e:null}catch(e){return null}}
async function read(e){const d=await base(),p=d.transaction('part','readonly').objectStore('part'),get=(n)=>ask(p.get(n)),B=await Promise.all(e.B.map(get)),P={};await Promise.all(Object.keys(e.P||{}).map(async k=>{P[k]=await get(e.P[k])}));if(B.some(v=>v==null))throw new Error('parts are missing');
  const data=JSON.parse(e.s,(k,v)=>{if(typeof v==='string'&&P[v])return P[v];if(k==='__proto__'||k==='constructor'||k==='prototype')return undefined;return v&&typeof v==='object'&&Number.isInteger(v.$big)?B[v.$big]:v});try{const s=JSON.parse(e.sets||'{}');for(const k in s)if(data.set)data.set[k]=s[k]}catch(z){}return data}
/* the scene from last time into the studio that is open */
async function restore(){const e=await last(),x=X();if(!e||!x||!x.st)return false;let D;try{D=await read(e)}catch(z){console.warn(z);K().toast('That scene can’t be read any more');return false}
  await x.deserialize(D);if(!X()||!X().st)return false;const st=X().st;if(e.layer&&C().findItem(e.layer))st.layerId=e.layer;x.commit('Last scene');K().refreshUI();K().focusSel();return true}
/* a fresh studio offers the scene of last time, as long as nothing has been done in it */
async function offer(){
  const x=X(),st=x&&x.st;if(!st||st.layerId||window.__s3dLast||back)return;const e=await last();if(!e||!X()||X().st!==st||st.hist.length>1||Date.now()-e.when>30*864e5||!e.count)return;const d=new Date(e.when),day=d.toDateString()===new Date().toDateString()?d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString([],{day:'numeric',month:'short'});
  const b=document.createElement('div');b.id='s3Back';b.innerHTML=`<span></span><button class="pri">${K().ico('history')} Bring it back</button><button class="x" title="No thanks">${K().ico('x')}</button>`;b.querySelector('span').textContent=`Your last scene, ${day}, ${e.count} ${e.count===1?'thing':'things'}`;st.view.appendChild(b);const shut=()=>b.remove();b.querySelector('.x').onclick=shut;b.querySelector('.pri').onclick=async()=>{b.querySelector('.pri').disabled=true;const ok=await restore();shut();if(ok)K().toast('Here it is again')};
  const t=setInterval(()=>{const y=X();if(!b.isConnected||!y||y.st!==st||st.hist.length>1){shut();clearInterval(t)}},700)}
/* ---------------- camera and microphone ---------------- */
let perm=null;const perms=()=>perm||(perm=(async()=>{try{return window.claude&&window.claude.use?await Promise.race([window.claude.use('permissions'),nap(4000).then(()=>null)]):null}catch(e){return null}})());
async function stateOf(kind){const p=await perms();if(p&&p.state)try{return String(await p.state(kind))}catch(e){}return ''}
/* can this page use it at all? */
async function can(kind){const nd=navigator.mediaDevices;if(!nd||!nd.getUserMedia||!window.MediaRecorder)return false;const s=await stateOf(kind);if(s)return s!=='unavailable';try{const f=document.permissionsPolicy||document.featurePolicy;if(f&&f.allowsFeature&&!f.allowsFeature(kind))return false}catch(e){}return true}
/* the stream, or an error with a plain message in .say; o.back: what to open again if the page loads anew */
async function device(kind,want,o){
  const name=kind==='camera'?'camera':'microphone',nd=navigator.mediaDevices,no=(say)=>Object.assign(new Error(say),{say});if(!nd||!nd.getUserMedia)throw no('This browser has no way to a '+name);const s=await stateOf(kind);if(s==='unavailable')throw no('The '+name+' can’t be used here');
  const risky=!!(window.claude&&window.claude.use)&&s!=='granted';if(risky)await stash(o&&o.back);
  try{const st=await nd.getUserMedia(want);if(risky)unstash();return st}catch(e){const n=String(e&&e.name||'');if(risky&&/NotAllowed|Security/.test(n))await nap(3500);if(risky)unstash();throw no(/NotFound|DevicesNotFound|Overconstrained/.test(n)?'No '+name+' was found':/NotReadable|InUse|Track/.test(n)?'The '+name+' is in use by another program':'The '+name+' isn’t allowed here')}}
/* ---------------- what is open, in a few words ---------------- */
/* The pictures themselves lie in the autosave; this only names their newest moments, tab by tab. */
/* a new page on which nothing has been done (told by the undo steps, not by looking at the picture) */
const untouched=()=>{const h=C().S.history||[];return h.length<2&&(!h[0]||h[0].label==='New document')};
let seen=null;
function state(){
  const A=C().AutoSave,W=window.SupWork,S=C().S,T=W&&W.tabs?W.tabs():[{key:S.docKey,cur:true}],n={t:Date.now(),tabs:[],at:0,studio:!!(X()&&X().st),scene:at>0,tool:String(S.tool||'')};
  for(const t of T){const id=t.pic?null:A.made[t.key];if(id==null)continue;if(t.cur)n.at=n.tabs.length;n.tabs.push(id)}
  try{const c=C().viewCenter();if(c&&c.every(Number.isFinite))seen=[S.docKey,S.zoom,c[0],c[1]];if(seen&&seen[0]===S.docKey)n.view=seen.slice(1);n.time=!!(window.SupAnim&&SupAnim.isOpen())}catch(e){}return n}
const note=(n)=>{try{localStorage.setItem(BACK,JSON.stringify(n));return true}catch(e){return false}};
/* everything that is open is put away, with a note of where to go on */
async function stash(what){try{await C().AutoSave.snap(true,true)}catch(e){}if(X()&&X().st)await save();note(Object.assign(state(),{what:what||''}))}
function unstash(){try{localStorage.removeItem(BACK)}catch(e){}}
const TAB='sup.tab',NOW='sup.now',fresh=(n)=>!!n&&typeof n==='object'&&Math.abs(Date.now()-n.t)<(n.tab?432e5:6e5)&&(Array.isArray(n.tabs)&&n.tabs.length>0||Number.isFinite(n.id)||!!n.studio);
let back=null,came=false,gone=0;const then=Object.create(null),leaving=()=>gone>0&&performance.now()-gone<15000;
/* the page has loaded again: everything opens as it was */
async function comeBack(n){
  if(came||!fresh(n))return false;came=true;back=n;const wait=setTimeout(()=>C().showLoader(true),0);
  const ids=(Array.isArray(n.tabs)?n.tabs:[n.id]).filter(Number.isFinite).slice(0,24),U=window.SupUI,W=window.SupWork;let k=0,at=0;
  try{
    if(window.SupStart)SupStart.hide();const A=C().AutoSave;if(!A.db)await A.open();
    for(let i=0;i<ids.length;i++){const it=await A.get(ids[i]);if(!it||!it.data)continue;if(window.SupFilm)await SupFilm.fetchFor(it.data);U.closeModal();if(k&&W)W.newTab(false);await C().applyProject(it.data);U.refreshDocName&&U.refreshDocName();A.made[C().S.docKey]=ids[i];if(i===n.at)at=k;k++}
    if(k>1&&W&&W.current()!==at)W.switchTo(at);
    if(k){await nap(80);if(Array.isArray(n.view)&&n.view.length===3&&n.view.every(Number.isFinite)){C().setZoom(n.view[0]);C().centerOn(n.view[1],n.view[2])}if(n.tool&&/^[a-z]+$/i.test(n.tool)&&n.tool!==C().S.tool)try{U.setTool(n.tool,true)}catch(e){}if(n.time&&window.SupAnim&&!SupAnim.isOpen())SupAnim.toggle()}
    if(n.studio&&!n.crash){await window.Sup3D.open();for(let i=0;i<200&&!(X()&&X().st&&X().st.hist.length);i++)await nap(50);if(n.scene!==false)await restore()}
    const f=Object.prototype.hasOwnProperty.call(then,String(n.what))?then[n.what]:null;if(f)await f();
    C().toast(ids.length&&!k?'That save can’t be read any more':n.what?'Everything is back. Press the button once more.':n.crash&&n.studio&&n.scene?'Everything is back. Your 3D scene is waiting in 3D Studio':n.late?'Everything is back, as it was saved a few seconds before':'Everything is back')}catch(e){console.warn(e)}finally{clearTimeout(wait);C().showLoader(false);back=null}const got=k>0||!!n.studio;if(!got)came=false;return got}
/* ---------------- a small window that wants an answer ---------------- */
function card(o){ // {title,text:[…],list:[…],btn,busy,fn}
  const bg=document.createElement('div'),b=document.createElement('div'),add=(tag,t,p)=>{const e=document.createElement(tag);if(t!=null)e.textContent=t;(p||b).appendChild(e);return e};bg.className='kpBg';b.className='kpCard';b.setAttribute('role','alertdialog');b.setAttribute('aria-modal','true');b.setAttribute('aria-labelledby','kpT');
  add('h3',o.title).id='kpT';for(const t of o.text||[])if(t)add('p',t);if(o.list){const l=add('ol');for(const t of o.list)add('li',t,l)}if(o.end)add('p',o.end);const row=add('div');row.className='kpRow';const B=add('button',o.btn||'OK',row);B.type='button';
  const Q=window.SupKeys,was=Q&&Q.own,own={down:(e)=>{e.stopImmediatePropagation();if(e.key==='Tab')e.preventDefault();else if(e.key==='Escape'&&!o.fn)done()},up:(e)=>e.stopImmediatePropagation()},done=()=>{if(Q&&Q.own===own)Q.own=was||null;bg.remove()};
  B.onclick=async()=>{if(!o.fn)return done();B.disabled=true;if(o.busy)B.textContent=o.busy;try{await o.fn()}catch(e){console.warn(e)}done()};bg.appendChild(b);document.body.appendChild(bg);if(Q)Q.own=own;B.focus();return done}
/* this browser gives the page no 3D graphics */
let told=null;
function no3d(){if(told&&document.querySelector('.kpBg'))return;told=card({title:'3D can’t start here right now',text:['This browser isn’t giving the page any 3D graphics.'],list:['Load the page again. That is often enough.','If not, in Chrome or Edge open Settings, then System, turn on “Use graphics acceleration when available” and restart the browser.'],end:'Everything outside 3D Studio works as usual.'})}
/* ---------------- pictures that are suddenly empty ---------------- */
/* One canvas is only there to be looked at. It is made like the layers are, so it loses its picture when they do. (Some browsers blur what a page
   reads from a canvas, so only an entirely empty one counts, and only where it could be read to begin with.) */
const eye=document.createElement('canvas');eye.width=eye.height=300;const eg=eye.getContext('2d'),mark=()=>{eg.fillStyle='#f58ab0';eg.fillRect(0,0,300,300)},empty=()=>[20,150,280].every(q=>eg.getImageData(q,q,1,1).data.every(v=>v===0));mark();
let sees=true,dead=false;try{sees=!empty()}catch(e){sees=false}
function whole(){if(dead)return false;let l=false;try{l=!!(eg.isContextLost&&eg.isContextLost())||sees&&empty()}catch(e){}if(!l)return true;dead=true;setTimeout(()=>wiped().catch(e=>console.warn(e)),350);return false}
for(const n of ['contextlost','contextrestored'])eye.addEventListener(n,whole);document.addEventListener('visibilitychange',()=>{if(!document.hidden)whole()});
async function wiped(){
  const A=C()&&C().AutoSave;if(!A)return;clearTimeout(A.timer);A.timer=null;const n=state(),S=C().S,x=X(),scene=!!(x&&x.st&&x.st.hist.length>1),when=A.made[S.docKey],plain=untouched();n.crash=true;if(scene)try{await save()}catch(e){}
  const again=async()=>{gone=performance.now();const w=n.tabs.length?note(n):true;if(w){try{localStorage.setItem('sup.crash',String(Date.now()))}catch(e){}location.reload();await nap(8000)}
    /* still here: then right where it is */ gone=0;unstash();dead=false;mark();came=false;if(n.tabs.length)await comeBack(n);else C().newDocument(S.docW,S.docH,'#ffffff')};
  let ago=1e9;try{ago=Date.now()-(+localStorage.getItem('sup.crash')||0)}catch(e){}
  if(!scene&&plain&&n.tabs.length<2&&ago>6e4){n.tabs=[];return again()} // nothing was done yet: simply a fresh page
  const time=when?new Date(when).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',second:'2-digit'}):'';
  card({title:'The graphics of this computer crashed for a moment',text:['That emptied every picture on this page.',when?`Your work was saved at ${time} and comes back with one click.${A.dirty?' Only what you did after that is lost.':''}`:plain?'':'This picture wasn’t saved yet, so it can’t be brought back.',scene?'Your 3D scene is kept as well. Open 3D Studio again and press “Bring it back”.':''],btn:n.tabs.length?'Bring everything back':'Start again',busy:'One moment…',fn:again})}
/* ---------------- the page is loaded again ---------------- */
/* By hand, or by claude.ai because there is a newer version of the editor. While it is worked on, the page notes in its browser tab every two
   seconds what is open (NOW), and on its way out once more (TAB). claude.ai loads a newer version beside the old one and takes the old one away
   a moment later, so a page that finds a NOW that is still being written waits for the goodbye. A NOW that has grown old means that the page
   before this one died without a word (out of memory, for example). */
const get=(s,key)=>{try{return JSON.parse(s().getItem(key)||'null')}catch(e){return null}},ss=()=>sessionStorage,drop=(...keys)=>{for(const q of keys)try{sessionStorage.removeItem(q)}catch(e){}},put1=(key,v)=>{try{sessionStorage.setItem(key,JSON.stringify(v))}catch(e){}};
const bye=get(()=>localStorage,BACK),tabNote=get(ss,TAB),nowNote=get(ss,NOW);let given=null,up=false;drop(TAB);
const worth=()=>!(window.SupStart&&SupStart.isOpen())&&(!!(X()&&X().st)||!!(window.SupWork&&SupWork.docs()>1)||!untouched());
function parting(){const A=C().AutoSave,n=state();n.tab=true;n.late=!!(A.dirty||A.busy);if(dead)n.crash=true;return n}
function beat(){if(!up||gone||document.hidden)return;try{if(worth())put1(NOW,parting());else drop(NOW)}catch(e){}}
addEventListener('pagehide',()=>{if(gone)return drop(TAB,NOW);if(!up)return;let n=null;try{if(worth())n=parting()}catch(e){}if(n)put1(TAB,n);else drop(TAB);drop(NOW)});
addEventListener('pageshow',(e)=>{if(e.persisted)drop(TAB)});
function handOver(){const h=window.claude&&window.claude.hot;if(!h||typeof h.snapshot!=='function')return;
  try{h.snapshot(()=>{try{return up&&worth()?{sup:parting()}:{}}catch(e){return {}}});if(typeof h.ready==='function')h.ready((d)=>{given=d&&d.sup||null;if(up&&given)comeBack(given)})}catch(e){console.warn(e)}}
const coming=()=>[bye,tabNote,given,nowNote].some(fresh);
async function arrive(){
  unstash();let ok=false;for(const n of [bye,given,tabNote])if(!ok)ok=await comeBack(n);
  if(!ok&&fresh(nowNote)){C().showLoader(true);let q=nowNote,t=null;const from=Date.now(),there=()=>q&&Date.now()-q.t<7000;while(!(t=get(ss,TAB))&&(q=get(ss,NOW))&&there()&&Date.now()-from<8000)await nap(250);
    if(t)ok=await comeBack(t);else if(there()){ // the editor is open twice (beside the chat and in full, say): this one starts by itself, and takes over if the other one closes while nothing has been done here
      const poll=setInterval(()=>{if(!(window.SupStart&&SupStart.isOpen())&&!untouched()||Date.now()-from>36e5)return clearInterval(poll);const v=get(ss,TAB);if(fresh(v)){clearInterval(poll);drop(TAB);came=false;comeBack(v)}},500)}
    else if(q){const last=get(ss,'sup.died');put1('sup.died',Date.now());if(!(Date.now()-last<12e4))ok=await comeBack(Object.assign(q,{crash:true}))}C().showLoader(false)}
  drop(TAB);up=true;if(!ok&&coming()&&window.supWelcome)supWelcome()}
setInterval(beat,2000);
const css=document.createElement('style');css.textContent=`#s3Back{position:absolute;left:50%;top:52px;transform:translateX(-50%);z-index:12;display:flex;align-items:center;gap:8px;padding:6px 6px 6px 12px;background:rgba(27,28,33,.96);border:1px solid #3a3b43;border-radius:min(var(--rad,0px),9px);color:#e8e8ee;font:12px Inter,system-ui,sans-serif;white-space:nowrap;box-shadow:0 8px 24px rgba(0,0,0,.4)}#s3Back button{font:inherit;color:inherit;cursor:pointer;background:#2a2b32;border:1px solid #3a3b43;border-radius:min(var(--rad,0px),6px);padding:4px 9px;display:inline-flex;align-items:center;gap:5px}#s3Back .pri{background:var(--acc,#3b7bff);border-color:var(--acc,#3b7bff);color:#fff;font-weight:600}#s3Back .x{background:transparent;border:0;padding:4px}#s3Back svg{width:13px;height:13px}.kpBg{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:16px}.kpCard{background:var(--panel,#1f1f24);color:var(--txt,#e8e8ec);border:1px solid var(--line,#33333b);border-radius:min(var(--rad,0px),12px);padding:20px 22px 18px;max-width:430px;font:13px/1.55 Inter,system-ui,sans-serif;box-shadow:0 24px 70px rgba(0,0,0,.55)}.kpCard h3{margin:0 0 10px;font-size:16px;line-height:1.3;font-weight:650}.kpCard p{margin:0 0 9px}.kpCard ol{margin:0 0 10px;padding-left:20px}.kpCard li{margin:5px 0}.kpRow{display:flex;justify-content:flex-end;margin-top:14px}.kpRow button{font:600 13px Inter,system-ui,sans-serif;padding:8px 16px;border-radius:min(var(--rad,0px),7px);border:0;cursor:pointer;color:#fff;background:var(--acc,#3b7bff)}.kpRow button:disabled{opacity:.7;cursor:default}.kpRow button:focus-visible{outline:2px solid #8db4ff;outline-offset:2px}`;document.head.appendChild(css);
function boot(){const k=K();if(!k||!C()||!C().AutoSave){setTimeout(boot,80);return}(k.HOOK.commit=k.HOOK.commit||[]).push(()=>{const x=X();if(x&&x.st&&x.st.hist.length)soon();else setTimeout(()=>offer().catch(()=>{}),400)});(k.HOOK.close=k.HOOK.close||[]).push(()=>{clearTimeout(timer);timer=0;const x=X();if(x&&x.st&&x.st.hist.length>1)save()});addEventListener('pagehide',()=>{const x=X();if(x&&x.st&&x.st.hist.length>1)save()})}boot();
handOver();if(document.readyState==='complete')setTimeout(arrive,300);else addEventListener('load',()=>setTimeout(arrive,300));
window.SupKeep={save,last,restore,can,stateOf,device,then,offer,whole,leaving,coming,no3d,state,get back(){return back}};
})();
