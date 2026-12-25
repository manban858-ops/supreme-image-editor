/* Supreme "Remove everything AI": one button that takes everything AI out of the editor, and brings it back.
   While it is off no network of neurons is loaded and nothing is ever sent to Claude; the menus, buttons, panels and help pages about it are gone.
   Everything AI is marked where it is made: menu entries with ai:true, buttons and lines of text with data-ai, help articles with ai:1.
   What loads AI asks SupNoAI.on first, so a script or a recorded action can't start it either.
   Exposes window.SupNoAI = {on, list(items), hide(item), stop(), set(off), open()}. */
(function(){
"use strict";
const KEY='sup.noai',ico=(n)=>{try{return window.ico(n)}catch(e){return ''}},UI=()=>window.SupUI,C=()=>window.SupCore;
let off=false;try{off=localStorage.getItem(KEY)==='1'}catch(e){}
const paint=()=>document.documentElement.classList.toggle('noAI',off);paint();
const css=document.createElement('style');css.textContent=`html.noAI [data-ai]{display:none!important}html:not(.noAI) [data-noai]{display:none!important}
#aiChip{display:inline-flex;align-items:center;gap:5px}#aiChip svg{width:13px;height:13px}html.noAI #aiChip{color:var(--txt,#eee)}
.naiBig p.naiOwn{font-size:12.5px;color:var(--dim,#a0a0aa)}.naiBig{display:grid;gap:12px}.naiBig p{margin:0;font-size:14px;line-height:1.55}.naiG{display:grid;grid-template-columns:1fr 1fr;gap:12px}.naiG>div{border:1px solid var(--line,#34343c);background:var(--well,#111114);padding:12px 14px}.naiG h4{margin:0 0 8px;font-size:13px;display:flex;align-items:center;gap:7px}.naiG h4 svg{width:16px;height:16px}.naiG ul{margin:0;padding:0;list-style:none;display:grid;gap:5px;color:var(--dim,#a5a5b0);font-size:12.5px}.naiGo h4{color:#ff8a8a}.naiOk h4{color:#7bd88f}
.naiAct{display:flex;align-items:center;gap:12px;padding:12px 14px;border:1px solid var(--line,#34343c);background:var(--well,#111114);margin-bottom:12px}.naiAct>svg{width:26px;height:26px;flex:none;color:var(--dim)}.naiAct div{flex:1;min-width:0}.naiAct b{display:block}.naiAct small{color:var(--dim);display:block;margin-top:2px;line-height:1.4}
@media(max-width:620px){.naiG{grid-template-columns:1fr}}`;document.head.appendChild(css);
const sep=(it)=>!!it&&(it.sep||it.label==='—');
/* The version in one file has only some of the networks in it. What needs another one (needs: 'depth' …) is not offered there. */
let packs=null;const lacks=(p)=>{if(!p)return false;if(!packs){if(document.readyState==='loading')return false;const s=[...document.querySelectorAll('script[data-pack]')].map(x=>x.dataset.pack);packs=s.length?new Set(s):'all'}return packs!=='all'&&!packs.has('bin/ai-'+p)};
const bare=(it)=>!!it&&(off&&!!it.ai||lacks(it.needs)||!!it.ai&&Array.isArray(it.sub)&&it.sub.every(bare));
/* the entries that may be seen: without AI, and without lines that would then stand alone */
function list(items){if(!items||!items.some(bare))return items;const a=items.filter(i=>i&&!bare(i));return a.filter((it,i)=>!sep(it)||a.slice(0,i).some(q=>!sep(q))&&a[i+1]&&!sep(a[i+1]))}
const hide=bare;
function stop(){if(off)throw new Error('AI is removed from this editor. Edit › Bring AI Back turns it on again')}
function fresh(){paint();chip();for(const f of [()=>UI().buildMenus(),()=>UI().buildOptions(),()=>UI().refreshInspector(),()=>window.SupProUI.refreshTaskbar(true),()=>window.SupHelp.refresh&&window.SupHelp.refresh()])try{f()}catch(e){}}
function set(v){v=!!v;if(v===off)return;off=v;try{if(v)localStorage.setItem(KEY,'1');else localStorage.removeItem(KEY)}catch(e){}
  if(v)for(const f of [()=>window.SupAI.close(),()=>window.SupDescribe3D.shut(),()=>window.SupCopy3D.shut(),()=>window.SupNet.drop()])try{f()}catch(e){}
  fresh()}
/* in another tab of the browser */
window.addEventListener('storage',(e)=>{if(e.key!==KEY)return;off=e.newValue==='1';fresh()});
const GONE=()=>['Ask Claude and Prompt to edit','Select Subject and Remove Background',...(lacks('depth')?[]:['Sky, depth, fog, relight and 3D Photo']),...(lacks('face')?[]:['Portrait and AI Upscale']),'“Describe it” in the 3D Studio','Copying a move from a video','Writing plugins with Claude','The help pages about all of this'],STAY=['All brushes, layers and selections','All filters, styles and adjustments','Develop, retouching and merging photos','Text, shapes, comics and mockups','Animation and video','The whole 3D Studio','All your pictures and projects'];
function open(){const li=(a)=>'<ul>'+a.map(t=>`<li>${t}</li>`).join('')+'</ul>';const box=UI().openModal(off?`<h2 data-ic="bot-off" data-size="S">AI is removed</h2><div class="naiBig"><p><b>All AI features are gone from this editor.</b> No AI is loaded, and nothing is sent to Claude.</p><p class="naiOwn">The editor itself is vibe-coded, which means an AI wrote its code. That stays so.</p><p>You can bring it back whenever you like. Your pictures stay as they are.</p></div><div class="btnRow"><button class="btn" id="naiGo">${ico('bot')} Bring AI back</button><span style="flex:1"></span><button class="btn primary" id="mCancel">Keep it out</button></div>`
  :`<h2 data-ic="bot-off" data-size="M">Remove everything AI</h2><div class="naiBig"><p><b>One click takes everything AI out of this editor.</b> Its buttons and menus disappear, no AI is loaded, and nothing is sent to Claude. You can bring it back at any time.</p><p class="naiOwn">This takes out the AI features. The editor itself is vibe-coded, which means an AI wrote its code, and that stays so.</p><div class="naiG"><div class="naiGo"><h4>${ico('x')} This goes away</h4>${li(GONE())}</div><div class="naiOk"><h4>${ico('check')} This stays</h4>${li(STAY)}</div></div></div><div class="btnRow"><button class="btn" id="mCancel">Cancel</button><span style="flex:1"></span><button class="btn primary" id="naiGo">${ico('bot-off')} Remove everything AI</button></div>`);
  box.querySelector('#mCancel').onclick=()=>UI().closeModal();const b=box.querySelector('#naiGo');b.onclick=()=>{const v=!off;UI().closeModal();set(v);C().toast(v?'Everything AI is removed. Edit › Bring AI Back… undoes this':'AI is back',5000)};setTimeout(()=>{(off?box.querySelector('#mCancel'):b).focus()},40)}
// the small sign at the bottom right: always says whether there is AI in the editor
function chip(){const m=document.getElementById('memEl');if(!m)return;let b=document.getElementById('aiChip');if(!b){b=document.createElement('button');b.id='aiChip';b.className='iconBtn';b.type='button';b.onclick=open;m.style.marginLeft='0';const w=document.createElement('span');w.style.marginLeft='auto';w.appendChild(b);m.parentNode.insertBefore(w,m)}b.innerHTML=ico(off?'bot-off':'bot')+`<span>${off?'No AI':'AI: on'}</span>`;b.title=off?'Everything AI is removed. Click to bring it back':'Remove everything AI from this editor';b.setAttribute('aria-label',b.title)}
// the same row on the start screen and in the preferences
const row=()=>`<div class="naiAct">${ico(off?'bot-off':'bot')}<div><b>${off?'AI is removed':'Remove everything AI'}</b><small>${off?'Nothing AI is in this editor. No AI is loaded and nothing is sent to Claude.':'Takes every AI feature out of the editor with one click. No AI is loaded then. You can bring it back at any time.'}</small></div><button type="button" class="btn" data-naiopen>${off?'Bring AI back…':'Remove AI…'}</button></div>`;
document.addEventListener('click',(e)=>{const b=e.target.closest&&e.target.closest('[data-naiopen]');if(!b)return;e.preventDefault();/* in the preferences: what was changed there is kept */const k=b.closest('#modalBoxEl')&&document.querySelector('#modalBoxEl #mOk');if(k)k.click();open()});
function boot(){if(!UI()||!UI().MENUS||!document.getElementById('memEl')){setTimeout(boot,60);return}chip();const E=UI().MENUS.find(m=>m.label==='Edit');if(E&&!E.items.some(i=>i&&i._nai)){const at=E.items.findIndex(i=>i&&i.label==='Preferences…');E.items.splice(at<0?E.items.length:at,0,{_nai:true,get label(){return off?'Bring AI Back…':'Remove Everything AI…'},fn:open})}try{UI().buildMenus()}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,60));else setTimeout(boot,60);
window.SupNoAI={get on(){return off},list,hide,stop,set,open,row};
})();
