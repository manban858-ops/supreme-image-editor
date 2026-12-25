/* Supreme "Ask Claude" — describe an edit in plain words; Claude (on the viewer's own
   Claude account, via the page's `sample` capability) writes a script for the built-in
   scripting engine, which then runs as ONE undo step. You see what it did and the code.
   Claude can be shown a small copy of the image so it knows what's where.
   Exposes window.SupAI = {open, close}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,FX=()=>window.SupFX;
const ico=(n)=>window.ico?window.ico(n):'';
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const clampN=(v,a,b,d)=>{v=+v;if(!isFinite(v))v=d==null?a:d;return Math.max(a,Math.min(b,v))};

/* ---------- the API Claude's scripts can call (on top of the Photoshop-style `app`) ---------- */
const fx={
  brightnessContrast:(b,c)=>FX().brightnessContrast(clampN(b,-100,100,0),clampN(c,-100,100,0)),
  hueSaturation:(h,s,l)=>FX().hueSatLight(clampN(h,-180,180,0),clampN(s,-100,100,0),clampN(l,-100,100,0)),
  exposure:(ev)=>FX().exposure(clampN(ev,-4,4,0)),
  temperature:(t,tint)=>FX().temperature(clampN(t,-100,100,0),clampN(tint,-100,100,0)),
  vibrance:(v)=>FX().vibrance(clampN(v,-100,100,0)),
  shadowsHighlights:(s,h)=>FX().shadowsHighlights(clampN(s,0,100,0),clampN(h,0,100,0)),
  levels:(black,white,gamma)=>FX().levels(clampN(black,0,254,0),clampN(white,1,255,255),clampN(gamma,0.1,9.9,1)),
  curves:(pts)=>FX().curves((Array.isArray(pts)?pts:[]).slice(0,16).map(p=>[clampN(p[0],0,255,0),clampN(p[1],0,255,0)])),
  invert:()=>FX().invert(),grayscale:()=>FX().grayscale(),sepia:()=>FX().sepia(),autoContrast:()=>FX().autoContrast(),
  threshold:(t)=>FX().threshold(clampN(t,0,255,128)),posterize:(n)=>FX().posterize(clampN(n,2,32,4)),
  gaussianBlur:(r)=>FX().gaussianBlur(clampN(r,0,100,5)),sharpen:(a)=>FX().sharpen(clampN(a,0,300,50)),
  motionBlur:(angle,dist)=>FX().motionBlur(clampN(angle,-360,360,0),clampN(dist,1,200,9)),
  noise:(amt,mono)=>FX().noise(clampN(amt,0,100,20),!!mono),pixelate:(n)=>FX().pixelate(clampN(n,2,200,12)),
  vignette:(s)=>FX().vignette(clampN(s,0,100,60)),bloom:(s)=>FX().bloom(clampN(s,0,100,50)),
  denoise:(s)=>FX().denoise(clampN(s,0,100,65)),duotone:(a,b)=>FX().duotone(String(a||'#1a1a40'),String(b||'#ffd166')),
  removeBackground:(tol)=>FX().removeBackground(clampN(tol,1,128,32)),
  fill:(hex)=>{const L=C().getActive();if(!L||L.type==='group')throw new Error('fill: select a layer');const c=L.canvas,g=c.getContext('2d');
    g.save();if(C().hasSel()){const t=document.createElement('canvas');t.width=c.width;t.height=c.height;const tg=t.getContext('2d');tg.fillStyle=String(hex);tg.fillRect(0,0,c.width,c.height);tg.globalCompositeOperation='destination-in';tg.drawImage(C().selCanvas,-(L.x||0),-(L.y||0));g.drawImage(t,0,0)}else{g.fillStyle=String(hex);g.fillRect(0,0,c.width,c.height)}g.restore();C().render()},
};
const sel={
  all:()=>C().selAll(),none:()=>C().selClear(),invert:()=>C().selInvert(),
  rect:(x,y,w,h,mode)=>C().selFromRect(+x,+y,+w,+h,mode||'replace',false,0),
  ellipse:(x,y,w,h,mode)=>C().selFromRect(+x,+y,+w,+h,mode||'replace',true,0),
  polygon:(pts,mode)=>C().selFromPolygon((pts||[]).map(p=>({x:+p[0],y:+p[1]})),mode||'replace'),
  color:(x,y,tol,mode,contiguous)=>C().selWand(Math.round(+x),Math.round(+y),clampN(tol,0,255,32),mode||'replace',contiguous!==false),
  subject:()=>C().selSubject(),feather:(px)=>C().selFeather(clampN(px,0,200,0)),
};
const layers={
  add:(name,hex)=>{const c=document.createElement('canvas');c.width=S().docW;c.height=S().docH;if(hex){const g=c.getContext('2d');g.fillStyle=String(hex);g.fillRect(0,0,c.width,c.height)}const L=C().addLayer(String(name||'Layer'),c);return L.name},
  select:(name)=>{let f=null;C().eachLeaf(null,L=>{if(!f&&L.name===name)f=L});if(!f)throw new Error('No layer named '+name);S().activeId=f.id;return f.name},
  blend:(mode)=>{const L=C().getActive();if(L)L.blend=String(mode||'source-over');C().render()},
  clip:()=>{const L=C().getActive();if(L&&!L.clip)C().toggleClip()},
};
window.SupAIApi={fx,sel,layers};

/* ---------- prompt ---------- */
function docSummary(){
  const st=S(),out=[];
  const walk=(arr,depth)=>{for(const L of [...arr].reverse()){
    out.push(`${'  '.repeat(depth)}- "${L.name}"${L.type==='group'?' (folder)':''}${L.id===st.activeId?' [ACTIVE]':''} visible=${L.visible!==false} opacity=${Math.round((L.opacity==null?1:L.opacity)*100)}%`+(L.type!=='group'?` blend=${L.blend||'source-over'} pos=(${Math.round(L.x||0)},${Math.round(L.y||0)}) size=${L.canvas.width}x${L.canvas.height}`:''));
    if(L.type==='group')walk(L.children||[],depth+1)}};
  walk(st.layers,0);
  let hasSel=false;try{hasSel=C().hasSel()}catch(e){}
  return `Document: ${st.docW}x${st.docH}px, named "${st.docName||'Untitled'}". Layers, top to bottom:\n${out.join('\n')}\nSelection active: ${hasSel}. Foreground color ${st.fore}.`;
}
const API=`You write short JavaScript (ES5 style: var, function) for an in-browser image editor. The script runs once; the whole run is one undo step.
Available:
- app.activeDocument (doc): doc.layers[i] (top-level, index 0 = bottom), doc.layers.getByName(name), doc.activeLayer (get/set a layer), doc.artLayers.add() (new empty layer, becomes active)
- layer.name, layer.visible, layer.opacity (0-100), layer.translate(dx,dy), layer.rotate(deg), layer.duplicate()
- text: var t=doc.artLayers.add(); t.kind=LayerKind.TEXT; t.textItem.contents="Hi"; t.textItem.size=64; t.textItem.position=[x,y]; var c=new SolidColor(); c.rgb.red=255; c.rgb.green=0; c.rgb.blue=0; t.textItem.color=c;
- layers.add(name, optionalHex) → new layer (filled if hex given), becomes active; layers.select(name); layers.blend('multiply'|'screen'|'overlay'|'soft-light'|'color'|'luminosity'|'source-over'...); layers.clip() clips the active layer to the one below
- Selections (doc pixel coords; mode 'replace'|'add'|'subtract'): sel.all(), sel.none(), sel.invert(), sel.rect(x,y,w,h,mode), sel.ellipse(x,y,w,h,mode), sel.polygon([[x,y],...],mode), sel.color(x,y,tolerance0to255,mode,contiguous) (magic wand at a point), sel.subject() (non-transparent pixels of the active layer), sel.feather(px)
- Adjustments/filters act on the ACTIVE layer, limited to the selection if one exists: fx.brightnessContrast(-100..100,-100..100), fx.hueSaturation(hue -180..180, sat -100..100, light -100..100), fx.exposure(-4..4), fx.temperature(warm -100..100, tint -100..100), fx.vibrance(-100..100), fx.shadowsHighlights(lift 0..100, recover 0..100), fx.levels(black 0..254, white 1..255, gamma 0.1..9.9), fx.curves([[0,0],[128,150],[255,255]]), fx.invert(), fx.grayscale(), fx.sepia(), fx.autoContrast(), fx.threshold(0..255), fx.posterize(2..32), fx.gaussianBlur(radius), fx.sharpen(0..300), fx.motionBlur(angle,distance), fx.noise(0..100,mono), fx.pixelate(size), fx.vignette(0..100), fx.bloom(0..100), fx.denoise(0..100), fx.duotone('#shadowHex','#highlightHex'), fx.removeBackground(tolerance 1..128), fx.fill('#hex') (fills active layer, or the selection)
- alert(msg) shows a note.
Rules: only use the functions above; no DOM, no fetch, no loops over pixels. Set doc.activeLayer (or layers.select) before adjusting a specific layer. Clear temporary selections with sel.none() at the end unless the user asked to keep them. Prefer non-destructive choices (e.g. layers.add + blend) when it fits. If the request can't be done with these tools, explain why and return an empty script.`;
function prompt(req,sawImage){
  return `${API}\n\n${docSummary()}\n${sawImage?'An image of the current canvas is attached (scaled down; use document pixel coordinates in the script).':'No image is attached; infer positions from the layer list.'}\n\nUser request: """${req}"""\n\nReply with only a JSON object: {"reply": "one or two plain sentences telling the user what you did", "script": "the JavaScript"}`;
}

/* ---------- running ---------- */
function runScript(code,label){
  const core=window.SupCore,orig=core.pushHistory;
  const out=document.createElement('div');
  let res;
  try{
    core.pushHistory=function(){}; // collapse every step into one undo entry
    res=window.SupScript.run('var fx=window.SupAIApi.fx,sel=window.SupAIApi.sel,layers=window.SupAIApi.layers;\n'+code,out);
  }catch(e){res={ok:false,error:e}}
  finally{core.pushHistory=orig}
  if(res&&res.ok){orig.call(core,'Ask Claude: '+label.slice(0,40));try{core.render();refreshLayersUI()}catch(e){}}
  else{try{core.render()}catch(e){}}
  return {ok:!!(res&&res.ok),log:out.textContent,error:res&&res.error?String(res.error.message||res.error):''};
}

/* ---------- panel ---------- */
let el=null,sample=null,ctl=null,turns=[],busy=false;
const MSG={not_granted:'Claude isn’t allowed for this page. You can allow it the next time you open the page.',sampling_disabled:'Claude isn’t available for this account.',rate_limited:'Claude is busy or you’ve reached a usage limit — try again in a little while.',session_expired:'Please sign in to Claude again.',refused:'Claude declined that request. Try describing it differently.',invalid_json:'Claude’s answer couldn’t be read. Try again.',prompt_too_large:'The document is too large to describe — try a simpler request.',upstream_error:'Couldn’t reach Claude — try again.',empty_completion:'Claude didn’t answer — try rephrasing.'};
function build(){
  const st=document.createElement('style');
  st.textContent=`
#aiWin{position:fixed;right:24px;bottom:110px;width:400px;height:min(560px,calc(100vh - 160px));min-width:300px;min-height:260px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);z-index:460;display:flex;flex-direction:column;background:var(--menu,#1d1d22);color:var(--txt,#e6e6ec);border:1px solid var(--line2,#33333c);box-shadow:0 30px 90px #000c,0 0 0 1px #000;resize:both;overflow:hidden;font:12.5px/1.45 var(--ui-font,Inter,system-ui,sans-serif);border-radius:var(--rad,0)}
#aiWin[hidden]{display:none}
#aiWin [hidden]{display:none!important}
#aiWin .ai-head{display:flex;align-items:center;gap:8px;padding:10px 10px 10px 14px;border-bottom:1px solid var(--line,#26262d);cursor:move;-webkit-user-select:none;user-select:none;touch-action:none}
#aiWin .ai-head .ic{width:16px;height:16px;color:var(--hi,#ff8a2b)}
#aiWin .ai-head h3{margin:0;font-size:13px;flex:1}
#aiWin .ai-x{background:transparent;border:0;color:var(--dim);width:30px;height:28px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
#aiWin .ai-x:hover{color:#fff;background:var(--hover,#ffffff10)}
#aiWin .ai-log{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px;min-height:0}
#aiWin .ai-empty{color:var(--dim);font-size:12px;line-height:1.5}
#aiWin .ai-empty button{display:block;width:100%;text-align:left;margin-top:6px;background:var(--well);border:1px solid var(--line);color:var(--txt);padding:8px 10px;cursor:pointer;font:inherit}
#aiWin .ai-empty button:hover{border-color:var(--acc)}
#aiWin .ai-me{align-self:flex-end;max-width:88%;background:var(--sel);padding:7px 10px;white-space:pre-wrap;word-break:break-word}
#aiWin .ai-bot{max-width:96%;background:var(--panel2);border:1px solid var(--line);padding:8px 10px}
#aiWin .ai-bot .t{white-space:pre-wrap;word-break:break-word}
#aiWin .ai-bot .err{color:#ff8a8a}
#aiWin .ai-bot details{margin-top:6px;color:var(--dim)}
#aiWin .ai-bot pre{white-space:pre-wrap;word-break:break-word;font:11px/1.45 ui-monospace,Menlo,monospace;background:var(--well);border:1px solid var(--line);padding:8px;margin:6px 0 0;max-height:220px;overflow:auto;color:var(--txt)}
#aiWin .ai-acts{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}
#aiWin .ai-acts button,#aiWin .ai-send button{background:var(--btn);border:1px solid var(--line2);color:var(--txt);height:28px;padding:0 10px;cursor:pointer;font:inherit;display:inline-flex;align-items:center;gap:6px}
#aiWin .ai-acts button:hover,#aiWin .ai-send button:hover{background:var(--btn-h)}
#aiWin .ai-acts .ic,#aiWin .ai-send .ic{width:14px;height:14px}
#aiWin .ai-send{border-top:1px solid var(--line);padding:10px 12px;display:flex;flex-direction:column;gap:8px}
#aiWin textarea{width:100%;box-sizing:border-box;min-height:64px;max-height:180px;resize:vertical;background:var(--well);border:1px solid var(--line2);color:var(--txt);font:inherit;padding:8px}
#aiWin textarea:focus-visible,#aiWin button:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
#aiWin .ai-row{display:flex;align-items:center;gap:8px}
#aiWin .ai-row label{display:flex;align-items:center;gap:6px;color:var(--dim);flex:1;min-width:0}
#aiWin .ai-row .go{background:var(--acc)!important;border-color:var(--acc)!important;color:#fff!important;font-weight:700}
#aiWin .ai-think{color:var(--dim);display:flex;align-items:center;gap:8px}
#aiWin .ai-think .ic{width:14px;height:14px;animation:aiSpin 1s linear infinite}
@keyframes aiSpin{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){#aiWin .ai-think .ic{animation:none}}
@media (max-width:640px){#aiWin{left:8px!important;right:8px!important;width:auto!important;bottom:8px;height:70vh!important}}`;
  document.head.appendChild(st);
  el=document.createElement('div');el.id='aiWin';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Ask Claude');
  el.innerHTML=`<div class="ai-head">${ico('sparkles')}<h3>Ask Claude</h3><button class="ai-x" id="aiNew" title="New conversation" aria-label="New conversation">${ico('rotate-ccw')}</button><button class="ai-x" id="aiClose" title="Close" aria-label="Close">${ico('x')}</button></div>
    <div class="ai-log" id="aiLog" aria-live="polite"></div>
    <div class="ai-send"><textarea id="aiIn" placeholder="Describe an edit — e.g. “make the sky warmer”, “add a soft vignette”, “put the title in white at the bottom”" aria-label="Describe your edit"></textarea>
      <div class="ai-row"><label><input type="checkbox" id="aiImg" checked style="accent-color:var(--acc)"> Let Claude see the image</label>
      <button id="aiStop" hidden>${ico('x')}Stop</button><button class="go" id="aiGo">${ico('send')}Send</button></div></div>`;
  document.body.appendChild(el);
  el.querySelector('#aiClose').onclick=close;
  el.querySelector('#aiNew').onclick=()=>{if(ctl)ctl.abort();turns=[];renderEmpty()};
  el.querySelector('#aiGo').onclick=send;
  el.querySelector('#aiStop').onclick=()=>{if(ctl)ctl.abort()};
  const ta=el.querySelector('#aiIn');
  ta.addEventListener('keydown',(e)=>{e.stopPropagation();if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}if(e.key==='Escape')close()});
  ta.addEventListener('keyup',e=>e.stopPropagation());
  el.addEventListener('paste',e=>e.stopPropagation());
  // drag by header
  const head=el.querySelector('.ai-head');
  head.addEventListener('pointerdown',(e)=>{if(e.target.closest('button'))return;e.preventDefault();const r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;try{head.setPointerCapture(e.pointerId)}catch(_){}
    const mv=(ev)=>{el.style.left=Math.max(0,Math.min(innerWidth-80,r.left+ev.clientX-sx))+'px';el.style.top=Math.max(0,Math.min(innerHeight-40,r.top+ev.clientY-sy))+'px';el.style.right='auto';el.style.bottom='auto'};
    const up=()=>{head.removeEventListener('pointermove',mv);head.removeEventListener('pointerup',up)};head.addEventListener('pointermove',mv);head.addEventListener('pointerup',up)});
  renderEmpty();
}
const EXAMPLES=['Make the colors warmer and a little brighter','Add a soft dark vignette','Turn it into a black-and-white photo with strong contrast','Add the title “SUMMER” in big white letters near the bottom'];
function renderEmpty(){
  const log=el.querySelector('#aiLog');
  log.innerHTML=`<div class="ai-empty">Tell Claude what to change. It writes the steps for this editor and runs them — one undo step, so <b>Ctrl+Z</b> takes it all back.${EXAMPLES.map(x=>`<button data-ex="${x.replace(/"/g,'&quot;')}">${x}</button>`).join('')}</div>`;
  log.querySelectorAll('[data-ex]').forEach(b=>b.onclick=()=>{el.querySelector('#aiIn').value=b.dataset.ex;send()});
}
function addMe(t){const log=el.querySelector('#aiLog');log.querySelector('.ai-empty')?.remove();const d=document.createElement('div');d.className='ai-me';d.textContent=t;log.appendChild(d);log.scrollTop=log.scrollHeight}
function addBot(){const log=el.querySelector('#aiLog');const d=document.createElement('div');d.className='ai-bot';d.innerHTML=`<div class="ai-think">${ico('loader-circle')}<span>Thinking…</span></div>`;log.appendChild(d);log.scrollTop=log.scrollHeight;return d}
async function ensure(){
  if(window.SupNoAI&&window.SupNoAI.on)return null; // everything AI is removed: Claude is never asked
  if(sample)return sample;
  try{sample=window.claude&&window.claude.use?await window.claude.use('sample'):null}catch(e){sample=null}
  return sample;
}
async function imageBlob(){
  try{
    let lim=null;try{lim=await sample.limits()}catch(e){}if(!lim||!lim.images)return null;
    const f=C().getFlatCanvas(),k=Math.min(1,1024/Math.max(f.width,f.height));
    const c=document.createElement('canvas');c.width=Math.round(f.width*k);c.height=Math.round(f.height*k);
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(f,0,0,c.width,c.height);
    return await new Promise(r=>c.toBlob(r,'image/jpeg',0.85));
  }catch(e){return null}
}
async function send(){
  if(busy)return;
  const ta=el.querySelector('#aiIn'),req=ta.value.trim();if(!req)return;
  const sm=await ensure();
  if(!sm){const d=addBot();d.innerHTML='<div class="t err">Ask Claude works when this page is open in Claude. It isn’t available in this view.</div>';return}
  ta.value='';addMe(req);const bot=addBot();busy=true;
  el.querySelector('#aiGo').hidden=true;el.querySelector('#aiStop').hidden=false;
  ctl=new AbortController();
  let img=null;if(el.querySelector('#aiImg').checked)img=await imageBlob();
  const text=prompt(req,!!img);
  const input=turns.length?[...turns,{role:'user',content:text}]:text;
  try{
    const ans=await sm.json(input,Object.assign({signal:ctl.signal,cache:false},img?{images:[img]}:{}));
    const reply=String(ans&&ans.reply||'Done.'),code=String(ans&&ans.script||'').trim();
    turns.push({role:'user',content:text},{role:'assistant',content:JSON.stringify({reply,script:code})});
    if(turns.length>8)turns=turns.slice(-8);
    bot.innerHTML='';const t=document.createElement('div');t.className='t';t.textContent=reply;bot.appendChild(t);
    if(code){
      const r=runScript(code,req);
      const det=document.createElement('details');det.innerHTML=`<summary>${r.ok?'What ran':'The script (it failed)'}</summary>`;const pre=document.createElement('pre');pre.textContent=code;det.appendChild(pre);bot.appendChild(det);
      const acts=document.createElement('div');acts.className='ai-acts';
      if(r.ok){
        acts.innerHTML=`<button data-a="undo">${ico('undo-2')}Undo</button><button data-a="again">${ico('repeat')}Try another way</button>`;
      }else{
        const e=document.createElement('div');e.className='t err';e.textContent='It didn’t work: '+r.error;bot.appendChild(e);
        acts.innerHTML=`<button data-a="fix">${ico('sparkles')}Ask Claude to fix it</button>`;
      }
      acts.addEventListener('click',(ev)=>{const b=ev.target.closest('button');if(!b)return;const a=b.dataset.a;
        if(a==='undo'){try{C().undo();refreshLayersUI()}catch(e){}b.disabled=true;toast('Undone')}
        else if(a==='again'){try{C().undo()}catch(e){}el.querySelector('#aiIn').value='Undo that and try a different approach to: '+req;send()}
        else if(a==='fix'){el.querySelector('#aiIn').value='That script failed with: '+r.error+'. Fix it.';send()}});
      bot.appendChild(acts);
    }
  }catch(e){
    if(e&&e.code==='cancelled'){bot.innerHTML='<div class="t" style="color:var(--dim)">Stopped.</div>'}
    else{bot.innerHTML='';const t=document.createElement('div');t.className='t err';t.textContent=MSG[e&&e.code]||'Something went wrong — try again.';bot.appendChild(t);
      if(e&&(e.code==='not_granted'||e.code==='sampling_disabled')){el.querySelector('#aiGo').disabled=true}}
  }finally{
    busy=false;ctl=null;el.querySelector('#aiGo').hidden=false;el.querySelector('#aiStop').hidden=true;
    const log=el.querySelector('#aiLog');log.scrollTop=log.scrollHeight;ta.focus();
  }
}
function open(){if(window.SupNoAI&&window.SupNoAI.on)return;if(!el)build();el.hidden=false;setTimeout(()=>el.querySelector('#aiIn').focus(),0)}
function close(){if(el)el.hidden=true}

function boot(){
  const qa=document.getElementById('quickActionsEl');
  if(qa&&!document.getElementById('aiBtn')){
    const b=document.createElement('button');b.id='aiBtn';b.dataset.ai='';b.className='pill icBtn';b.title='Describe an edit in words — Claude does it';
    b.innerHTML=ico('sparkles')+'<span>Ask Claude</span>';b.onclick=()=>{if(el&&!el.hidden)close();else open()};
    qa.insertBefore(b,qa.firstChild);
  }
  try{const M=window.SupUI.MENUS,ed=M.find(m=>m.label==='Edit');if(ed&&!ed.items.some(i=>i.label==='Ask Claude…'))ed.items.unshift({label:'Ask Claude…',ai:true,fn:open},{label:'—'})}catch(e){}
  try{window.SupPalette&&window.SupPalette.register({id:'x:ai',name:'Ask Claude to edit',path:'Claude',icon:'sparkles',ai:true,run:open})}catch(e){}
  // hide the button entirely where Claude can't be reached
  (async()=>{const sm=await ensure();if(!sm){const b=document.getElementById('aiBtn');if(b)b.title='Ask Claude works when this page is open in Claude'}})();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupAI={open,close,runScript,say:(code)=>Object.prototype.hasOwnProperty.call(MSG,String(code))?MSG[code]:''};
})();
