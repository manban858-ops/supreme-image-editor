/* Supreme history: undo steps with pictures, a slider to move through them, moments to keep, and the timelapse:
   the editor makes a small picture of the page after every change and can turn them into a video of the drawing being made.
   Exposes window.SupHistory. */
(function(){
"use strict";
const S=()=>window.Sup,C=()=>window.SupCore,UI=()=>window.SupUI,$=(q)=>document.querySelector(q),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ico=(n)=>window.ico?window.ico(n):'',esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const drawing=()=>{try{return !!window.SupTools._drawing()}catch(e){return false}},studio=()=>{try{return !!(window.Sup3D&&window.Sup3D.isOpen&&window.Sup3D.isOpen())}catch(e){return false}};

/* ================= pictures of the steps ================= */
const TW=112;let timer=0;
function soon(ms){clearTimeout(timer);timer=setTimeout(take,ms||140)}
function take(){const s=S(),h=s.history&&s.history[s.hIndex];if(!h)return;if(drawing()||document.hidden){soon(260);return}
  const need=!h.th,film=recording()&&!studio();if(need||film){try{const t0=performance.now();const w=film?filmW():TW*Math.min(2,Math.ceil(devicePixelRatio||1)),c=C().smallPic(Math.min(w,s.docW));if(need){const k=TW/Math.max(c.width,c.height*1.35)*Math.min(2,Math.ceil(devicePixelRatio||1)),t=C().mkCanvas(Math.max(1,c.width*Math.min(1,k)),Math.max(1,c.height*Math.min(1,k))),g=t.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,0,0,t.width,t.height);h.th=t;thumbIn(h)}
      if(film)shot(c,h,performance.now()-t0)}catch(e){console.warn(e)}}}
function thumbIn(h){const i=S().history.indexOf(h),el=i>=0&&list&&list.querySelector(`[data-h="${i}"] .hyP`);if(el&&!el.firstChild)el.appendChild(h.th)}

/* ================= the History panel ================= */
let pane=null,list=null,bar=null,stale=true,play=null;
function build(){pane=$('#histPaneEl');if(!pane||pane._hy)return;pane._hy=true;list=$('#historyListEl');
  const top=document.createElement('div');top.className='hyTop';top.innerHTML=`<div class="hyBar"><button class="iconBtn" data-y="play" title="Watch your steps like a film">${ico('play')}</button><input type="range" id="hySlide" min="0" max="0" value="0" aria-label="Go through your steps"><b></b></div><div class="hySnaps"></div>`;pane.insertBefore(top,list);
  const row=$('#clearHistBtn').parentNode;row.classList.add('hyFoot');row.insertAdjacentHTML('afterbegin',`<button class="iconBtn" id="hySnap" title="Keep the picture as it is now, to come back to later">${ico('camera')}<span>Keep</span></button><button class="iconBtn" id="hyLapse" title="A video of your drawing being made">${ico('film')}<span>Timelapse…</span></button>`);
  bar=top.querySelector('#hySlide');bar.oninput=()=>{stop();go(+bar.value)};top.querySelector('[data-y=play]').onclick=()=>play?stop():start();$('#hySnap').onclick=()=>keep();$('#hyLapse').onclick=openLapse;
  bar.addEventListener('wheel',(e)=>{e.preventDefault();stop();go(clamp(S().hIndex+Math.sign(e.deltaY),0,S().history.length-1))},{passive:false})}
// restoring a step can take longer than a frame on big pictures: only the newest wish is carried out
let want=null,busy=false;
function go(i){want=i;if(busy)return;busy=true;const step=()=>{const i=want;want=null;if(i!=null&&i!==S().hIndex&&i>=0&&i<S().history.length)try{C().restoreHist(i)}catch(e){console.warn(e)}if(want!=null)requestAnimationFrame(step);else busy=false};requestAnimationFrame(step)}
function start(){const n=S().history.length;if(n<2)return;const back=S().hIndex,from=back>=n-1?0:back;play={back:n-1,i:from,key:S().docKey};const gap=clamp(5200/n,70,420);pane.querySelector('[data-y=play]').innerHTML=ico('pause');const tick=()=>{if(!play)return;if(S().docKey!==play.key||drawing())return stop();go(play.i);if(++play.i>=S().history.length)return stop();play.t=setTimeout(tick,gap)};tick()}
function stop(){if(!play)return;clearTimeout(play.t);play=null;const b=pane&&pane.querySelector('[data-y=play]');if(b)b.innerHTML=ico('play')}
function draw(){if(!list)build();if(!list)return;const s=S();if(!pane.offsetParent&&pane.isConnected){stale=true;list.textContent='';return}stale=false;const H=s.history,at=s.hIndex,keepTop=list.scrollTop,frag=document.createDocumentFragment();
  H.forEach((h,i)=>{const d=document.createElement('div');d.className='histItem'+(i===at?' cur':i>at?' later':'');d.dataset.h=i;d.setAttribute('role','button');d.tabIndex=0;const src=s.histSrc?s.histSrc===h:i===0;d.innerHTML=`<button class="hyBr${src?' on':''}" title="The History Brush paints from this step" aria-label="Paint from here">${ico('brush')}</button><span class="hyP"></span><span class="hyL">${i+1}. ${esc(h.label)}</span>`;if(h.th)d.children[1].appendChild(h.th);
    d.onclick=(e)=>{if(e.target.closest('.hyBr')){s.histSrc=h;draw();return}stop();C().restoreHist(i)};d.onkeydown=(e)=>{if(e.key==='Enter'){e.preventDefault();stop();C().restoreHist(i)}};frag.appendChild(d)});
  list.textContent='';list.appendChild(frag);bar.max=Math.max(0,H.length-1);bar.value=at;bar.style.setProperty('--p',(H.length>1?at/(H.length-1)*100:100)+'%');pane.querySelector('.hyBar b').textContent=(at+1)+' / '+H.length;
  snaps();const c=list.children[at];if(c){const a=c.offsetTop,v=list.clientHeight||0;list.scrollTop=v?clamp(keepTop,a-v+c.offsetHeight+30,Math.max(0,a-30)):0}}
function snaps(){const box=pane.querySelector('.hySnaps'),L=S().snaps||[];box.textContent='';if(!L.length)return;for(const q of L){const d=document.createElement('div');d.className='hySn';d.innerHTML=`<button class="g" title="Go back to this moment"><span class="hyP"></span><span class="hyL">${esc(q.name)}</span></button><button class="x" title="Remove" aria-label="Remove">${ico('x')}</button>`;if(q.th){const c=C().cloneCanvas(q.th);d.querySelector('.hyP').appendChild(c)}
    d.querySelector('.g').onclick=()=>back(q);d.querySelector('.g').ondblclick=()=>rename(q);d.querySelector('.x').onclick=()=>{S().snaps=S().snaps.filter(x=>x!==q);snaps()};box.appendChild(d)}}
function keep(name){const s=S(),h=s.history[s.hIndex];if(!h)return;s.snaps=s.snaps||[];if(s.snaps.length>=12){C().toast('12 moments are kept at most. Remove one first');return}let n=1;while(s.snaps.some(q=>q.name==='Moment '+n))n++;s.snaps.push({name:name||'Moment '+n,h,th:h.th||C().smallPic(Math.min(TW*2,s.docW))});if(pane&&pane.offsetParent)draw();C().toast('Kept. It stays in the History panel until you close this picture')}
function back(q){const s=S();stop();s.history=s.history.slice(0,s.hIndex+1);s.history.push(Object.assign({},q.h,{label:'Back to '+q.name,xf:null,th:q.th}));C().restoreHist(s.history.length-1)}
function rename(q){const h=UI().openModal(`<h2 data-ic="pencil" data-size="S">Name this moment</h2><label class="wnF">Name<input type="text" id="hyN" maxlength="40" value="${esc(q.name)}"></label><div class="btnRow"><button class="btn" data-close-modal>Cancel</button><button class="btn primary" id="hyOk">OK</button></div>`);h.querySelector('#hyOk').onclick=()=>{q.name=h.querySelector('#hyN').value.trim()||q.name;UI().closeModal();snaps()}}

/* ================= timelapse: recording ================= */
const films=new Map();let slow=0,W0=1024,worker=null,wid=0;const wait=new Map();
const recording=()=>LS.get('sup.lapse',true)!==false,filmW=()=>{const s=S(),k=Math.min(1,W0/Math.max(s.docW,s.docH));return Math.max(16,Math.round(s.docW*k))};
const filmOf=(key)=>{let f=films.get(key);if(!f){f={f:[],since:Date.now()};films.set(key,f);while(films.size>5)films.delete(films.keys().next().value)}return f};
function encode(c){ // WebP off to the side, so drawing never waits for it
  if(!C().canWebP()){const m=C().onMatte(c,'#ffffff');return new Promise(r=>m.toBlob(r,'image/jpeg',.88))}
  if(worker===null)try{const u=URL.createObjectURL(new Blob([`onmessage=async(e)=>{const {k,b}=e.data;try{const c=new OffscreenCanvas(b.width,b.height);c.getContext('2d').drawImage(b,0,0);b.close();const r=await c.convertToBlob({type:'image/webp',quality:.86});postMessage({k,r})}catch(x){postMessage({k})}}`],{type:'text/javascript'}));if(typeof OffscreenCanvas==='undefined'||!OffscreenCanvas.prototype.convertToBlob)throw 0;worker=new Worker(u);worker.onmessage=(e)=>{const q=wait.get(e.data.k);wait.delete(e.data.k);if(q)q(e.data.r||null)};worker.onerror=()=>{worker=false;for(const q of wait.values())q(null);wait.clear()}}catch(e){worker=false}
  const plain=()=>new Promise(r=>c.toBlob(r,'image/webp',.86));if(!worker)return plain();return createImageBitmap(c).then(b=>new Promise(r=>{const k=++wid;wait.set(k,r);worker.postMessage({k,b},[b])})).then(r=>r||plain())}
let lastStamp='';
async function shot(c,h,ms){const s=S(),f=filmOf(s.docKey);if(h.shot)return;
  // steps that were undone and replaced leave the film too
  const prev=s.history[s.hIndex-1];if(prev){let i=f.f.length-1;while(i>=0&&f.f[i].h!==prev)i--;if(i>=0)f.f.length=i+1}
  h.shot=true;const q={h,w:c.width,H:c.height,b:null};
  // the same picture again (only a selection changed): nothing to film
  const t=C().mkCanvas(24,24);t.getContext('2d',{willReadFrequently:true}).drawImage(c,0,0,24,24);const d=t.getContext('2d').getImageData(0,0,24,24).data;let sum=c.width*7+c.height;for(let i=0;i<d.length;i++)sum=(sum*31+d[i])|0;const l=f.f[f.f.length-1];q.sum=sum;if(l&&l.sum===sum&&l.w===q.w&&/select|marquee|lasso|wand|outline|desel|guide/i.test(h.label)){return}
  f.f.push(q);if(f.f.length>1600){f.f=f.f.filter((_,i)=>i>800||i%2===0)}
  slow=slow*.8+ms*.2;if(slow>24&&W0>512){W0=Math.round(W0*.75);slow=8} // a slow computer gets smaller pictures instead of hiccups
  try{q.b=await encode(c)}catch(e){}if(!q.b){const i=f.f.indexOf(q);if(i>=0)f.f.splice(i,1)}}

/* ================= timelapse: the window ================= */
const pics=new Map();
async function bmp(q){let b=pics.get(q);if(b)return b;b=await createImageBitmap(q.b);pics.set(q,b);while(pics.size>24){const k=pics.keys().next().value;const o=pics.get(k);pics.delete(k);o.close&&o.close()}return b}
/* A film of n pictures at 30 a second out of the pictures there are; the finished picture stays for a moment at the end (and may open the film). */
function source(o){const f=filmOf(S().docKey).f.filter(q=>q.b),fps=30,run=Math.max(2,Math.round(o.sec*fps)),hold=Math.round((o.hold||0)*fps),head=o.head?Math.round(1.2*fps):0,n=head+run+hold,F=f.length;
  const at=(i)=>{i-=head;if(i<0)return [F-1,F-1,0];if(i>=run)return [F-1,F-1,0];const p=run>1?i/(run-1)*(F-1):F-1,a=Math.floor(p),t=p-a;return [a,Math.min(F-1,a+1),F<run*.7?t*t*(3-2*t):0]};let A=null,B=null,mix=0;
  const lay=(g,b,w,h,bg)=>{const k=Math.min(w/b.width,h/b.height),W=b.width*k,H=b.height*k;g.drawImage(b,(w-W)/2,(h-H)/2,W,H)};
  return {n,fps,name:(S().docName||'Drawing').replace(/[^\p{L}\p{N} ._-]+/gu,'').trim().slice(0,60)+' timelapse',sounds:0,mix:async()=>null,delay:()=>1/fps,prep:async(i)=>{const [a,b,t]=at(clamp(i,0,n-1));A=await bmp(f[a]);mix=t;B=t>0?await bmp(f[b]):null},
    draw:(i,c,q)=>{const g=c.getContext('2d');g.globalAlpha=1;g.fillStyle=o.bg||'#ffffff';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';if(A)lay(g,A,c.width,c.height);if(B&&mix>0){g.globalAlpha=mix;lay(g,B,c.width,c.height);g.globalAlpha=1}}}}
let last={};
function openLapse(){const f=filmOf(S().docKey),n=f.f.filter(q=>q.b).length,o=Object.assign({sec:0,hold:2,head:false,bg:'#ffffff',kind:'video',scale:1080},last);const auto=clamp(Math.round(n/12),4,30);if(!o.sec)o.sec=auto;
  const h=UI().openModal(`<h2 data-ic="film" data-size="M" data-sub="${n} pictures">Timelapse</h2>${n<2?`<div class="wnEmpty">${ico('film')}<b>Nothing recorded yet</b><span>Draw something. After every change the editor keeps a small picture, and this window makes a video of them.</span></div>`:`<div class="hyV"><canvas></canvas><div class="hyVb"><button class="iconBtn" data-p title="Play">${ico('pause')}</button><input type="range" min="0" max="1000" value="0" aria-label="Position"><b></b></div></div>
   <div class="pfR"><span>Length</span><span><input type="range" id="hyS" min="3" max="60" value="${o.sec}"> <b id="hySt"></b></span></div>
   <div class="pfR"><span>Finished picture at the end</span><span><select id="hyHo">${[[0,'Don’t hold'],[1,'1 second'],[2,'2 seconds'],[4,'4 seconds']].map(x=>`<option value="${x[0]}"${x[0]===o.hold?' selected':''}>${x[1]}</option>`).join('')}</select></span></div>
   <label class="pfR"><span>Show the finished picture first</span><span><input type="checkbox" id="hyHd"${o.head?' checked':''}></span></label>
   <div class="pfR"><span>Save as</span><span><select id="hyK"><option value="video"${o.kind==='video'?' selected':''}>Video</option><option value="gif"${o.kind==='gif'?' selected':''}>GIF</option></select> <select id="hyZ">${[1080,720,480].map(z=>`<option value="${z}"${z===o.scale?' selected':''}>${z}p</option>`).join('')}</select> <input type="color" id="hyB" value="${o.bg}" title="Background"></span></div>
   <div class="mvB" hidden><i></i><span></span></div>`}
   <label class="pfR"><span>Record while I draw</span><span><input type="checkbox" id="hyR"${recording()?' checked':''}></span></label>
   <div class="btnRow">${n?`<button class="btn" id="hyNew" title="Forget the pictures so far">Start Over</button><span style="flex:1"></span>`:''}<button class="btn" id="hyC">Close</button>${n<2?'':`<button class="btn primary" id="hyGo">Save</button>`}</div>`),q=(s)=>h.querySelector(s);let job=null,raf=0,dead=false;
  const shut=()=>{dead=true;cancelAnimationFrame(raf);if(job)job.stop=true};UI().onDismiss(()=>{shut();UI().closeModal()});
  q('#hyR').onchange=(e)=>{LS.set('sup.lapse',e.target.checked);if(e.target.checked){const x=S().history[S().hIndex];if(x)x.shot=false;soon(50)}};q('#hyC').onclick=()=>{if(job){job.stop=true;return}shut();UI().closeModal()};
  if(q('#hyNew'))q('#hyNew').onclick=()=>{f.f=[];const x=S().history[S().hIndex];if(x)x.shot=false;shut();UI().closeModal();soon(30);C().toast('The timelapse starts from here')};if(n<2)return h;
  const c=q('canvas'),pos=q('.hyVb input'),tb=q('.hyVb b'),pb=q('[data-p]'),s=S(),k=Math.min(460/s.docW,250/s.docH);c.width=Math.max(2,Math.round(s.docW*k*Math.min(2,devicePixelRatio||1)));c.height=Math.max(2,Math.round(s.docH*k*Math.min(2,devicePixelRatio||1)));c.style.width=Math.round(s.docW*k)+'px';c.style.height=Math.round(s.docH*k)+'px';
  let src=source(o),i=0,run=true,t0=0,inside=false;const fmt=(x)=>Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0');
  const show=async()=>{if(inside)return;inside=true;try{await src.prep(i);if(!dead)src.draw(i,c)}catch(e){}inside=false;if(document.activeElement!==pos||run)pos.value=i/Math.max(1,src.n-1)*1000;tb.textContent=fmt(i/30)+' / '+fmt(src.n/30)};
  const loop=(t)=>{if(dead||!h.isConnected)return;if(run&&!job){if(!t0)t0=t-i*1000/30;const j=Math.floor((t-t0)*30/1000);if(j>=src.n+12){t0=t;i=0}else i=Math.min(src.n-1,j);show()}raf=requestAnimationFrame(loop)};raf=requestAnimationFrame(loop);
  const again=()=>{src=source(o);i=Math.min(i,src.n-1);t0=0;q('#hySt').textContent=o.sec+' s';show()};q('#hySt').textContent=o.sec+' s';
  pb.onclick=()=>{run=!run;t0=0;if(run&&i>=src.n-1)i=0;pb.innerHTML=ico(run?'pause':'play')};pos.oninput=()=>{run=false;pb.innerHTML=ico('play');i=Math.round(+pos.value/1000*(src.n-1));show()};
  q('#hyS').oninput=(e)=>{o.sec=+e.target.value;again()};q('#hyHo').onchange=(e)=>{o.hold=+e.target.value;again()};q('#hyHd').onchange=(e)=>{o.head=e.target.checked;again()};q('#hyB').oninput=(e)=>{o.bg=e.target.value;again()};q('#hyK').onchange=(e)=>{o.kind=e.target.value;q('#hyZ').disabled=o.kind==='gif'};q('#hyZ').disabled=o.kind==='gif';q('#hyZ').onchange=(e)=>{o.scale=+e.target.value};
  q('#hyGo').onclick=async()=>{if(job)return;last={sec:o.sec,hold:o.hold,head:o.head,bg:o.bg,kind:o.kind,scale:o.scale};const x=source(o),M=window.SupMovie,mn=Math.min(s.docW,s.docH),want=o.kind==='gif'?Math.min(1,480/Math.max(s.docW,s.docH)):Math.min(o.scale/mn,1920/Math.max(s.docW,s.docH)),w=Math.max(2,Math.round(s.docW*want/2)*2),H=Math.max(2,Math.round(s.docH*want/2)*2);
    job={stop:false,at:(p)=>{q('.mvB i').style.width=Math.round(p*100)+'%';q('.mvB span').textContent=Math.round(p*100)+'%'}};q('.mvB').hidden=false;job.at(0);q('#hyGo').disabled=true;q('#hyC').textContent='Stop';h.dataset.busy='1';
    try{const p={w,h:H,q:'high',a:0,b:x.n,times:1,bg:o.bg,clear:false,blur:false,sound:false,gfps:12},r=o.kind==='gif'?await M.gif(Object.assign(x,{tracks:true}),p,job):await M.video(x,p,job);if(r&&!job.stop){window.SupAnim.save(r.blob,x.name+'.'+r.ext);M.lastFile=r;C().toast('Saved');shut();UI().closeModal()}else C().toast('Stopped')}
    catch(e){console.warn(e);C().toast(e&&e.message==='no-video'?'This browser can’t write videos. GIF works':'That didn’t work. Try a smaller size or a GIF')}
    finally{job=null;delete h.dataset.busy;if(h.isConnected&&q('#hyGo')){q('#hyGo').disabled=false;q('#hyC').textContent='Close';q('.mvB').hidden=true}}};return h}

/* ================= styles, start ================= */
const css=document.createElement('style');css.textContent=`
#histPaneEl.active{display:flex!important;flex-direction:column;min-height:0}#histPaneEl #historyListEl{flex:1;min-height:0;overflow:auto;position:relative}.hyBar{display:flex;align-items:center;gap:8px;margin-bottom:8px}.hyBar input{flex:1;min-width:0;accent-color:var(--acc)}.hyBar b{font:600 11.5px/1 var(--ui-font,Inter),sans-serif;color:var(--dim);font-variant-numeric:tabular-nums;min-width:48px;text-align:right}
#historyListEl .histItem{display:flex;align-items:center;gap:9px;padding:4px 8px 4px 4px}#historyListEl .histItem.later{opacity:.45}.hyP{width:44px;height:33px;flex:none;display:grid;place-items:center;overflow:hidden;background:var(--well,#111114)}.hyP canvas{max-width:44px;max-height:33px;display:block}.hyL{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hyBr{flex:none;width:20px;height:20px;padding:0;border:1px solid var(--line,#34343c);background:none;color:transparent;cursor:pointer;display:grid;place-items:center}.hyBr .ic{width:12px;height:12px}.hyBr:hover{color:var(--dim)}.hyBr.on{color:var(--txt,#eee);background:var(--btn,#2a2b32)}
.hySnaps{display:grid;gap:3px}.hySnaps:not(:empty){margin-bottom:8px;padding-bottom:8px;border-bottom:1px solid var(--line,#34343c)}.hySn{display:flex}.hySn .g{flex:1;min-width:0;display:flex;align-items:center;gap:9px;padding:4px 8px 4px 4px;background:var(--btn,#2a2b32);border:0;color:var(--txt,#eee);font:inherit;font-size:12px;cursor:pointer;text-align:left}.hySn .g:hover{box-shadow:inset 0 0 0 1px var(--acc,#3d7bff)}.hySn .x{width:28px;border:0;background:var(--btn,#2a2b32);color:var(--dim);cursor:pointer;display:grid;place-items:center}.hySn .x .ic{width:13px;height:13px}
.hyFoot{display:flex;flex-wrap:nowrap;gap:5px;margin:7px 0 0!important}.hyFoot .iconBtn{flex:1 1 auto;min-width:0;justify-content:center;white-space:nowrap;padding-left:7px;padding-right:7px}.hyFoot .iconBtn span{margin-left:5px;overflow:hidden;text-overflow:ellipsis}.hyV{display:grid;justify-items:center;background:var(--well,#111114);border:1px solid var(--line,#34343c);margin-bottom:12px}.hyV canvas{display:block;margin:10px}.hyVb{display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:6px 8px;border-top:1px solid var(--line,#34343c)}.hyVb input{flex:1;min-width:0;accent-color:var(--acc)}.hyVb b{font:600 11.5px/1 var(--ui-font,Inter),sans-serif;color:var(--dim);font-variant-numeric:tabular-nums;min-width:74px;text-align:right}`;document.head.appendChild(css);
function boot(){if(!window.SupCore||!UI()||!UI().MENUS||!$('#clearHistBtn')||!window.SupMovie){setTimeout(boot,70);return}
  build();window.refreshHistUI=()=>{draw();soon()};draw();soon();const tabs=$('#sideTabsEl');if(tabs)new MutationObserver(()=>{if(stale&&pane.offsetParent)draw()}).observe(tabs,{subtree:true,attributes:true,attributeFilter:['class']});
  const f=UI().MENUS.find(m=>m.label==='File');if(f&&!f.items.some(i=>i.label==='Timelapse Video…')){const i=f.items.findIndex(x=>x.label==='Export PDF…');f.items.splice(i<0?f.items.length:i+1,0,{label:'Timelapse Video…',fn:openLapse})}try{UI().buildMenus()}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,60));else setTimeout(boot,60);
window.SupHistory={draw,go,start,stop,keep,back,openLapse,take,frames:()=>filmOf(S().docKey).f,source,get playing(){return !!play}};
})();
