/* Supreme light themes.
   The interface is written in dark colours. For a light theme every colour in the style rules is turned round once (light ↔ dark, the hue stays),
   so nothing lies under a filter any more: pictures, swatches, previews and the 3D view always show their true colours, and drawing is quicker.
   What is light on purpose (menus in Windows style, paper, check marks) and what lies on the picture (guides, handles, crop frame) stays as it is.
   Going back to a dark theme puts the rules back. Rules that arrive later (a window opened for the first time) are turned round on arrival.
   Exposes window.SupLight = {set(mode), flip(colour), on()}; mode = null for dark themes, {sepia:0-1} for light ones. */
(function(){
"use strict";
let mode=null,eye=null;const was=new WeakMap(),changed=new WeakSet(); // rule → its text in the dark themes
const HUE=[-.574,1.43,.144,.426,.43,.144,.426,1.43,-.856],one=(v)=>v<0?0:v>1?1:v,mul=(m,c)=>[0,3,6].map(i=>one(m[i]*c[0]+m[i+1]*c[1]+m[i+2]*c[2]));
const SEP=(s)=>{const a=1-s;return [.393+.607*a,.769-.769*a,.189-.189*a,.349-.349*a,.686+.314*a,.168-.168*a,.272-.272*a,.534-.534*a,.131+.869*a]};
function turn(c){let q=mul(HUE,[1-c[0]/255,1-c[1]/255,1-c[2]/255]);if(mode&&mode.sepia)q=mul(SEP(mode.sepia),q);return q.map(v=>Math.round(v*255))}
const NAMES={white:[255,255,255],black:[0,0,0],red:[255,0,0],lime:[0,255,0],cyan:[0,255,255],blue:[0,0,255],yellow:[255,255,0],magenta:[255,0,255],gray:[128,128,128],silver:[192,192,192],orange:[255,165,0]};
const TOK=/(%23|#)([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![0-9a-z_-])|rgba?\(([^()]*)\)|(^|[\s,(])(white|black|red|lime|cyan|blue|yellow|magenta|gray|silver|orange)(?=$|[\s,;)])/gi;
function read(m){ // a match of TOK as [r, g, b, a], or null
  if(m[2]){let h=m[2];if(h.length<5)h=h.replace(/./g,'$&$&');return [0,2,4].map(i=>parseInt(h.slice(i,i+2),16)).concat(h.length>7?parseInt(h.slice(6,8),16)/255:1)}
  if(m[3]!=null){const p=m[3].trim().split(/[\s,\/]+/),n=(s,k)=>/%$/.test(s)?parseFloat(s)/100*k:parseFloat(s),c=[n(p[0],255),n(p[1],255),n(p[2],255),p[3]==null?1:n(p[3],1)];return c.every(Number.isFinite)?c:null}
  return NAMES[m[5].toLowerCase()].concat(1)}
const list=(v)=>{const o=[];for(const m of v.matchAll(TOK)){const c=read(m);if(c)o.push(c)}return o};
const text=(m,c)=>{const [r,g,b]=c.map(Math.round);if(m[1]==='%23')return '%23'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');return (m[4]||'')+(c[3]<1?`rgba(${r},${g},${b},${Math.round(c[3]*1000)/1000})`:`rgb(${r},${g},${b})`)};
const swap=(v,f)=>v.replace(TOK,(...a)=>{const m=a.slice(0,6),c=read(m);return c?text(m,f(c)):a[0]});
const lum=(c)=>(.299*c[0]+.587*c[1]+.114*c[2])/255,vivid=(c)=>Math.max(c[0],c[1],c[2])-Math.min(c[0],c[1],c[2])>90,over=(c)=>turn(c).concat(c[3]);
/* lies on the picture, or is light in every theme */
const KEEP=/\.supQ\.bad \.btn|\.wnBad \.btnRow|\.wnAb>i|#stageEl|#viewPortEl|#checkerEl|#cropBox|Guide\b|\.split|\.noteDiv|\.wyRing|winMenus|\.winMenu|\.bp[A-Z]|\.npSw\b|\.ndSw\b|\.geBar|\.geO\b|\.poGrad|#hueEl|#svBoxEl|#svCurEl|\.adjO\b|\.mPv canvas|\.cAnc|#mgCv|#gPrev|\.twS button|canvas\.clear|slider-thumb|type="?(checkbox|radio)"?\][^,]*::after|\.s3-ring|\.s3-pre i|\.gm-|\.cw-theme|\.cw-acc|\.symTh i|\.wy-fig|\.rfZ|\.rfMark|\.adjGr|\.geStop|\.supTip/;
// light marks on dark ground, which must turn dark on light ground
const MARK=/\.geM\b|\.tkK\b|\.fk\b|\.s3-keys|\.mv-k/;
const COL=/color|background|border|outline|shadow|fill|stroke|^--|^filter$|caret|scrollbar|column-rule|text-decoration/;
function split(css){const o=[];let d=0,q='',s='';for(const ch of css){if(q){if(ch===q)q=''}else if(ch==='"'||ch==="'")q=ch;else if(ch==='(')d++;else if(ch===')')d--;if(ch===';'&&!d&&!q){o.push(s);s=''}else s+=ch}if(s.trim())o.push(s);return o.map(x=>{const i=x.indexOf(':');return [x.slice(0,i).trim(),x.slice(i+1).trim()]}).filter(x=>x[0])}
function value(k,v,R){
  if(/mask/.test(k)||k.startsWith('font'))return v;
  if(/shadow/.test(k)||k==='filter')return swap(v,c=>lum(c)<.4&&!vivid(c)?[c[0],c[1],c[2],c[3]*(/inset/.test(v)?1:.38)]:over(c)); // a shadow stays a shadow, only softer
  const C=list(v);if(!C.length)return v;
  if(k==='color'||k==='-webkit-text-fill-color'){if(lum(C[0])<.3||R.accent&&lum(C[0])>.6)return v}
  if(/gradient\(/.test(v)){const sat=C.filter(vivid).length;if(sat>2||C.some(c=>c[3]===1&&lum(c)>.98)&&C.some(c=>c[3]===1&&lum(c)<.02)||/conic/.test(v)&&C.every(c=>lum(c)>.45))return v}
  return swap(v,over)}
function rule(r){
  const st=r.style;if(!st||was.has(r))return;const css=st.cssText;was.set(r,css);TOK.lastIndex=0;if(!TOK.test(css)){TOK.lastIndex=0;return}TOK.lastIndex=0;
  const sel=r.selectorText||'';if(sel&&sel.split(',').every(s=>KEEP.test(s)))return;
  const D=split(css),bg=D.filter(d=>/^background(-color)?$/.test(d[0])).map(d=>d[1]).join(' '),b0=/gradient\(|url\(/.test(bg)?null:list(bg)[0],R={accent:/var\(--(acc|hi)/.test(bg)&&!/color-mix/.test(bg)||!!(b0&&vivid(b0)&&b0[3]>.6)};
  if(b0&&lum(b0)>.6&&b0[3]>.45&&!vivid(b0)&&!MARK.test(sel))return; // paper, chips, knobs
  const N=D.map(([k,v])=>COL.test(k)?value(k,v,R):v);if(!N.some((v,i)=>v!==D[i][1]))return;
  // a rule like border:1px solid var(--a);border-left:… can't be read out whole: only what changes is put in, piece by piece
  if(D.some(d=>!d[1])){const P=[];D.forEach(([k,v],i)=>{if(N[i]!==v){P.push([k,v]);put(st,k,N[i])}});was.set(r,P);return}
  changed.add(r);st.cssText=D.map(([k],i)=>k+':'+N[i]).join(';')}
const put=(st,k,v)=>{const m=/^(.*?)\s*!important$/.exec(v);st.setProperty(k,m?m[1]:v,m?'important':'')};
function walk(rs,f){for(const r of rs){if(r.style)f(r);let k=null;try{k=r.cssRules}catch(e){}if(k&&k.length)walk(k,f)}}
function sheets(f){for(const s of document.styleSheets){let r=null;try{r=s.cssRules}catch(e){continue}if(r)walk(r,f)}} // sheets of other sites (fonts) can't be read, and hold no colours
const back=(r)=>{if(was.has(r)){const t=was.get(r);if(Array.isArray(t))for(const [k,v] of t)put(r.style,k,v);else if(r.style.cssText!==t&&changed.has(r))r.style.cssText=t;was.delete(r);changed.delete(r)}};
function scan(){if(!mode)return;try{sheets(rule)}catch(e){console.warn(e)}}
const isCss=(n)=>n&&(n.nodeName==='STYLE'||n.nodeName==='LINK');
function set(m){
  if(JSON.stringify(m||null)===JSON.stringify(mode)){scan();return}
  sheets(back);mode=m||null;scan();
  if(mode&&!eye){eye=new MutationObserver((L)=>{for(const q of L){if(isCss(q.target)||q.target.parentNode&&isCss(q.target.parentNode)||[...q.addedNodes].some(isCss)){for(const n of q.addedNodes)if(n.nodeName==='LINK')n.addEventListener('load',scan,{once:true});scan();return}}});eye.observe(document.head,{childList:true,subtree:true,characterData:true})}
  else if(!mode&&eye){eye.disconnect();eye=null}
}
window.SupLight={set,flip:(c)=>swap(String(c),over),on:()=>!!mode,scan};
})();
