/* Supreme text: type straight on the canvas, like Photoshop's Type tool.
     - Click = a line of text that grows as you type; drag = a box the text wraps in (its handles resize the box).
     - Click existing text to edit it. Double-click a word, three clicks a paragraph, four everything.
     - Any part of the text can have its own font, size, colour, weight, tracking and baseline.
     - Text is always drawn again from its description (L.textSpec), so it stays sharp and editable after moving, scaling,
       turning, slanting or mirroring the layer, resizing the image and saving.
     - Text can be bent and can follow a line (supreme-textwarp.js): the caret, clicks and the selection follow the bent letters.
   Exposes window.SupText. L.textSpec: {v:2, str, x, y, …base style, runs:[{n, …what differs}], align, leading, boxW, boxH, warp, path, …};
   x,y is the anchor inside L.canvas: the start (or middle / end) of the first baseline, or the box's top left corner. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI,X=()=>window.SupLayerXf;
const $=(s)=>document.querySelector(s),ico=(n)=>{try{return window.ico(n)}catch(e){return ''}},toast=(m)=>{try{C().toast(m)}catch(e){}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),clone=(o)=>o==null?o:JSON.parse(JSON.stringify(o)),r2=(v)=>Math.round(v*100)/100;
const CH=['font','size','color','bold','italic','underline','strike','caps','tracking','baseline']; // may differ from letter to letter
const DEFS={font:'Inter, Arial, Helvetica, sans-serif',size:72,color:'#000000',bold:false,italic:false,underline:false,strike:false,caps:false,tracking:0,baseline:0};
const PARA={align:'left',leading:1.2,scaleX:100,scaleY:100,skew:0,boxW:0,boxH:0,stroke:0,strokeColor:'#000000',bg:null,indent:0,spaceBefore:0,spaceAfter:0,hyphenate:false};
const LEN=['size','tracking','baseline'],LENP=['boxW','boxH','stroke','indent','spaceBefore','spaceAfter']; // lengths that grow with the text

/* ================= measuring ================= */
const mc=document.createElement('canvas').getContext('2d'),LS='letterSpacing' in mc;try{mc.textRendering='geometricPrecision'}catch(e){}
const fontOf=(s)=>(s.italic?'italic ':'')+(s.bold?'700 ':'')+s.size+'px '+s.font;
let cache=new Map(),ascs=new Map();
function meas(t,s){
  if(!t)return {w:0,l:0,r:0,a:0,d:0};const f=fontOf(s),k=f+'|'+(s.tracking||0)+'|'+t;let m=cache.get(k);if(m)return m;if(cache.size>8000)cache.clear();
  mc.font=f;if(LS)mc.letterSpacing=(s.tracking||0)+'px';const q=mc.measureText(t),n=LS?0:[...t].length*(s.tracking||0);
  m={w:q.width+n,l:q.actualBoundingBoxLeft||0,r:(q.actualBoundingBoxRight==null?q.width:q.actualBoundingBoxRight)+n,a:q.actualBoundingBoxAscent==null?s.size*0.8:q.actualBoundingBoxAscent,d:q.actualBoundingBoxDescent==null?s.size*0.2:q.actualBoundingBoxDescent};cache.set(k,m);return m}
// height of a font above and below the baseline
function tall(s){const k=(s.italic?'i':'')+(s.bold?'b':'')+s.font;let v=ascs.get(k);if(!v){mc.font=fontOf(Object.assign({},s,{size:100}));const q=mc.measureText('Hg');v=[clamp((q.fontBoundingBoxAscent||90)/100,0.6,1.3),clamp((q.fontBoundingBoxDescent||25)/100,0.1,0.6)];ascs.set(k,v)}return v}
function forget(){cache.clear();ascs.clear();fontGen++}
const isRTL=(t)=>/^[^A-Za-z\u00c0-\u024f\u0370-\u052f]*[\u0590-\u08ff\ufb1d-\ufefc]/.test(t);
const shownAs=(t,s)=>{if(!s.caps)return t;const u=t.toUpperCase();return u.length===t.length?u:[...t].map(c=>{const q=c.toUpperCase();return q.length===c.length?q:c}).join('')};

/* ================= style runs ================= */
const styleOf=(o)=>{const s={};for(const k of CH)s[k]=o[k]==null?DEFS[k]:o[k];return s},same=(a,b)=>a===b||CH.every(k=>a[k]===b[k]);
function tidy(r){const o=[];for(const q of r){if(q.n<=0)continue;const p=o[o.length-1];if(p&&same(p.s,q.s))p.n+=q.n;else o.push({n:q.n,s:q.s})}return o}
function runsOf(o){const b=styleOf(o),out=[];let left=o.str.length;for(const r of o.runs||[]){if(left<=0)break;const n=Math.min(left,Math.max(0,r.n|0));if(!n)continue;const s=Object.assign({},b);for(const k of CH)if(r[k]!=null)s[k]=r[k];out.push({n,s});left-=n}if(left>0)out.push({n:left,s:b});return tidy(out)}
// writes the runs back: the most used style is the text's own, the others are kept as exceptions
function store(o,runs){runs=tidy(runs);if(!runs.length){delete o.runs;return o}const sum=new Map();let best=runs[0].s,bn=0;for(const r of runs){const k=JSON.stringify(r.s),n=(sum.get(k)||0)+r.n;sum.set(k,n);if(n>bn){bn=n;best=r.s}}Object.assign(o,best);
  if(runs.length>1)o.runs=runs.map(r=>{const q={n:r.n};for(const k of CH)if(r.s[k]!==best[k])q[k]=r.s[k];return q});else delete o.runs;return o}
function styleAt(runs,i,base){let at=0;for(const r of runs){at+=r.n;if(i<at)return r.s}return runs.length?runs[runs.length-1].s:base}
function cut(runs,a,b){const l=[],m=[],r=[];let at=0;for(const q of runs){const s=at,e=at+q.n;at=e;const p=(x,y,to)=>{if(y>x)to.push({n:y-x,s:q.s})};p(s,Math.min(e,a),l);p(Math.max(s,a),Math.min(e,b),m);p(Math.max(s,b),e,r)}return [l,m,r]}

/* ================= layout ================= */
const CJK='\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef',TOK=new RegExp('\\s+|['+CJK+']|[^\\s'+CJK+'-]+-*|-+','g');
function segs(R,a,b,str){const out=[];let at=0;for(const r of R){const i0=Math.max(a,at),i1=Math.min(b,at+r.n);at+=r.n;if(i1>i0)out.push({i0,i1,s:r.s,t:shownAs(str.slice(i0,i1),r.s)});if(at>=b)break}return out}
const wide=(R,a,b,str)=>segs(R,a,b,str).reduce((n,q)=>n+meas(q.t,q.s).w,0);
const nextCh=(str,i)=>i+((str.charCodeAt(i)&0xfc00)===0xd800&&i+1<str.length?2:1);
function wrap(o,R,p0,t,first){
  const W=o.boxW,all=o.str,out=[];if(!(W>0)||!t)return [[p0,p0+t.length]];let start=0,x=first?o.indent||0:0;
  for(const m of t.matchAll(TOK)){
    const i=m.index,j=i+m[0].length;if(/^\s/.test(m[0])){x+=wide(R,p0+i,p0+j,all);continue} // spaces hang over the edge
    let w=wide(R,p0+i,p0+j,all);if(x+w>W+0.01&&t.slice(start,i).trim()){out.push([p0+start,p0+i]);start=i;x=0}
    let b=i;while(x+w>W+0.01&&nextCh(t,b)<j){ // one word wider than the box: break it
      let k=nextCh(t,b);const hy=o.hyphenate?meas('-',styleAt(R,p0+b,o)).w:0;while(nextCh(t,k)<j&&x+wide(R,p0+b,p0+nextCh(t,k),all)+hy<=W)k=nextCh(t,k);
      out.push([p0+start,p0+k,!!o.hyphenate&&/[\p{L}]/u.test(t[k-1])]);start=b=k;x=0;w=wide(R,p0+b,p0+j,all)}
    x+=w;
  }
  out.push([p0+start,p0+t.length]);return out;
}
/* Every line with its baseline, and pieces of one style with their place on it. All in the text's own units. */
function layout(o,R){
  R=R||runsOf(o);const str=o.str,box=o.boxW>0,lines=[],base=styleOf(o);let at=0;
  str.split('\n').forEach((t,p)=>{const rows=wrap(o,R,at,t,true);rows.forEach((r,k)=>lines.push({i0:r[0],i1:r[1],hy:r[2],first:k===0,last:k===rows.length-1,p,rtl:isRTL(t)}));at+=t.length+1});
  let y=0;const L={lines,x0:1e9,x1:-1e9,top:0,bottom:0,R};
  lines.forEach((ln,k)=>{
    let q=segs(R,ln.i0,ln.i1,str);const ss=q.length?q.map(z=>z.s):[styleAt(R,Math.max(0,ln.i0-1),base)];
    ln.size=Math.max(...ss.map(s=>s.size));ln.lh=ln.size*(o.leading||1.2);ln.asc=Math.max(...ss.map(s=>s.size*tall(s)[0]));ln.desc=Math.max(...ss.map(s=>s.size*tall(s)[1]));
    y=k?y+ln.lh+(ln.first?(o.spaceBefore||0)+(o.spaceAfter||0):0):box?ln.asc:0;ln.y=y;
    const end=ln.i0+str.slice(ln.i0,ln.i1).replace(/\s+$/,'').length,hy=ln.hy?meas('-',ss[ss.length-1]):null,ind=ln.first?o.indent||0:0,just=box&&o.align==='justify'&&!ln.last;
    ln.end=end;ln.w=wide(R,ln.i0,end,str)+(hy?hy.w:0);let gap=0;
    if(just){const n=(str.slice(ln.i0,end).match(/ /g)||[]).length;if(n){gap=Math.max(0,(o.boxW-ind-ln.w)/n);ln.w=Math.max(ln.w,o.boxW-ind);q=q.flatMap(z=>{const a=[];let i=z.i0;for(const m of z.t.match(/ +|[^ ]+/g)||[]){a.push({i0:i,i1:i+m.length,s:z.s,t:m,gap:m[0]===' '?gap:0});i+=m.length}return a})}}
    ln.x=box?ind+(o.align==='center'?(o.boxW-ind-ln.w)/2:o.align==='right'?o.boxW-ind-ln.w:0):o.align==='center'?-ln.w/2:o.align==='right'?-ln.w:ind;
    for(const z of q){z.w=meas(z.t,z.s).w+(z.gap||0)*z.t.length}
    if(ln.rtl){let x=ln.x+ln.w;for(const z of q){x-=z.w;z.x=x}}else{let x=ln.x;for(const z of q){z.x=x;x+=z.w}if(hy)ln.hyAt={x,s:ss[ss.length-1]}}
    ln.q=q;L.x0=Math.min(L.x0,ln.x);L.x1=Math.max(L.x1,ln.x+ln.w);
  });
  const a=lines[0],z=lines[lines.length-1];L.top=box?0:a.y-a.asc;L.bottom=z.y+z.desc;if(box){L.x0=0;L.x1=o.boxW}return L;
}
// the area that ink can touch
function inkBox(l,o){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const add=(a,b,c,d)=>{if(a<x0)x0=a;if(b<y0)y0=b;if(c>x1)x1=c;if(d>y1)y1=d},sw=(o.stroke||0)/2;
  for(const ln of l.lines){for(const q of ln.q){if(!q.t.trim()&&!q.s.underline&&!q.s.strike)continue;const m=meas(q.t,q.s),y=ln.y-(q.s.baseline||0);add(q.x-m.l-sw,y-m.a-sw,q.x+Math.max(m.r,q.w)+sw,y+Math.max(m.d,q.s.underline?q.s.size*0.2:0)+sw)}if(ln.hyAt){const m=meas('-',ln.hyAt.s);add(ln.hyAt.x,ln.y-m.a-sw,ln.hyAt.x+m.w+sw,ln.y+sw)}}
  if(o.bg&&o.str){const p=o.size*0.15;add(l.x0-p,l.top-p,l.x1+p,l.bottom+p)}
  if(x1<x0){const ln=l.lines[0];return [ln.x,ln.y-ln.asc,ln.x+1,ln.y+ln.desc]}return [x0,y0,x1,y1];
}
function paint(g,l,o){
  g.textBaseline='alphabetic';g.textAlign='left';g.lineJoin='round';try{g.textRendering='geometricPrecision'}catch(e){}
  if(o.bg&&o.str){const p=o.size*0.15;g.fillStyle=o.bg;g.fillRect(l.x0-p,l.top-p,l.x1-l.x0+p*2,l.bottom-l.top+p*2)}
  const put=(t,s,x,y,stroke,rtl)=>{g.font=fontOf(s);try{g.direction=rtl?'rtl':'ltr'}catch(e){}const f=stroke?(a,b)=>g.strokeText(a,b,y):(a,b)=>g.fillText(a,b,y);if(LS){g.letterSpacing=(s.tracking||0)+'px';f(t,x)}else if(s.tracking){let i=0,q=x;for(const c of t){f(c,q);i+=c.length;q=x+meas(t.slice(0,i),s).w}}else f(t,x)};
  const each=(stroke)=>{for(const ln of l.lines){for(const q of ln.q)if(q.t.trim()){if(!stroke)g.fillStyle=q.s.color;put(q.t,q.s,q.x,ln.y-(q.s.baseline||0),stroke,ln.rtl)}if(ln.hyAt){if(!stroke)g.fillStyle=ln.hyAt.s.color;put('-',ln.hyAt.s,ln.hyAt.x,ln.y,stroke)}}};
  if(o.stroke>0){g.lineWidth=o.stroke;g.strokeStyle=o.strokeColor||'#000000';each(true)}each(false);
  for(const ln of l.lines)for(const q of ln.q){if(!q.s.underline&&!q.s.strike)continue;const y=ln.y-(q.s.baseline||0),w=q.i1>ln.end?Math.max(0,q.w-meas(q.t.slice(Math.max(0,ln.end-q.i0)),q.s).w):q.w,h=Math.max(0.5,q.s.size*0.06);g.fillStyle=q.s.color;if(q.s.underline)g.fillRect(q.x,y+q.s.size*0.11,w,h);if(q.s.strike)g.fillRect(q.x,y-q.s.size*0.3,w,h)}
}

/* The text taken apart into letters, for animations that move them one by one: g = [{t, x, y (start of its baseline), w, s (look), i (number),
   wi (number of its word)}] in the text's own units, M carries those into the layer's picture, start and put draw. null for bent text. */
let cutter=null;const kept=new WeakMap();
function glyphs(L){const spec=L.textSpec;if(!spec)return null;const key=JSON.stringify(spec),h=kept.get(L);if(h&&h.key===key&&h.fonts===fontGen)return h.r;
  const o=norm(spec),l=layout(o);if(bent(o,l)){kept.set(L,{key,fonts:fontGen,r:null});return null}
  if(cutter===null)try{cutter=new Intl.Segmenter(undefined,{granularity:'grapheme'})}catch(e){cutter=false}
  const parts=(s)=>cutter?[...cutter.segment(s)].map(q=>q.segment):[...s],g=[];let i=0,wi=-1,gap=true;
  for(const ln of l.lines){gap=true;for(const q of ln.q){const joined=ln.rtl||/[\u0600-\u08ff\u0900-\u0dff\ufb50-\ufeff]/.test(q.t),P=joined?q.t.match(/\s+|\S+/g)||[]:parts(q.t);let at=0;
      for(const p of P){if(!p.trim()){gap=true;at+=p.length;continue}if(gap){wi++;gap=false}const x=ln.rtl?q.x+q.w-meas(q.t.slice(0,at+p.length),q.s).w:q.x+meas(q.t.slice(0,at),q.s).w;g.push({t:p,x,y:ln.y-(q.s.baseline||0),w:Math.max(.5,meas(p,q.s).w-(q.s.tracking||0)),s:q.s,i:i++,wi,rtl:ln.rtl});at+=p.length}}
    if(ln.hyAt)g.push({t:'-',x:ln.hyAt.x,y:ln.y,w:meas('-',ln.hyAt.s).w,s:ln.hyAt.s,i:i++,wi:Math.max(0,wi)})}
  const m=linM(o),r={g,M:[m[0],0,m[2],m[3],o.x,o.y],stroked:o.stroke>0,sw:o.stroke||0,box:o.bg&&o.str?[0,0,L.canvas.width,L.canvas.height]:null,
    start(c){c.textBaseline='alphabetic';c.textAlign='left';c.lineJoin='round';try{c.textRendering='geometricPrecision'}catch(e){}if(o.bg&&o.str){const p=o.size*0.15;c.fillStyle=o.bg;c.fillRect(l.x0-p,l.top-p,l.x1-l.x0+p*2,l.bottom-l.top+p*2)}},
    put(c,q,ch,stroke,color){c.font=fontOf(q.s);try{c.direction=q.rtl?'rtl':'ltr'}catch(e){}if(LS)c.letterSpacing='0px';const x=ch===q.t?0:(q.w-meas(ch,q.s).w)/2;if(stroke){c.lineWidth=o.stroke;c.strokeStyle=o.strokeColor||'#000000';c.strokeText(ch,x,0);return}
      c.fillStyle=color||q.s.color;c.fillText(ch,x,0);const h=Math.max(0.5,q.s.size*0.06);if(q.s.underline)c.fillRect(0,q.s.size*0.11,q.w,h);if(q.s.strike)c.fillRect(0,-q.s.size*0.3,q.w,h)}};
  kept.set(L,{key,fonts:fontGen,r});return r}
let fontGen=0;

/* ================= from description to layer ================= */
// stretch, mirror and slant of the letters: [a,b,c,d]
const linM=(o)=>{const sx=(o.scaleX||100)/100,sy=(o.scaleY||100)/100;return [sx,0,Math.tan((o.skew||0)*Math.PI/180)*sy,sy,0,0]};
const LIM=16000,AREA=9e7;
const TW=()=>window.SupTextWarp,LENT={paint,inkBox,meas,fontOf};
// the bend of a text: null when it is straight
const bent=(o,l)=>l.map!==undefined?l.map:(l.map=(o.warp||o.path)&&TW()?TW().map(o,l):null);
let quick=false,slow=0; // while something moves, bent text is drawn in a quicker version; settle() draws the fine one
const drafts=new Set();let draftT=0;
function render(o,fx,fy,l){
  const m=linM(o),B=bent(o,l);if(B){const t0=performance.now(),q=quick||(ed&&slow>30),r=TW().render(o,l,B,m,fx,fy,LENT,q);if(!q)slow=performance.now()-t0;r.draft=q&&B.kind==='warp';return r}
  const b=inkBox(l,o),P=[[b[0],b[1]],[b[2],b[1]],[b[0],b[3]],[b[2],b[3]]].map(p=>[m[0]*p[0]+m[2]*p[1],m[3]*p[1]]),xs=P.map(p=>p[0]),ys=P.map(p=>p[1]);
  let x0=Math.floor(Math.min(...xs)+fx)-2,y0=Math.floor(Math.min(...ys)+fy)-2,w=Math.ceil(Math.max(...xs)+fx)+2-x0,h=Math.ceil(Math.max(...ys)+fy)+2-y0;
  if(w>LIM||h>LIM||w*h>AREA){w=Math.min(w,LIM);h=Math.min(h,LIM,Math.floor(AREA/w))} // absurdly large: what fits is drawn
  const c=C().mkCanvas(Math.max(1,w),Math.max(1,h)),g=c.getContext('2d');g.setTransform(m[0],0,m[2],m[3],fx-x0,fy-y0);paint(g,l,o);return {c,x0,y0,ax:fx-x0,ay:fy-y0};
}
/* Draws the layer so that the anchor sits at this place of the document. */
function place(L,o,ax,ay,rot,R){
  rot=+rot||0;const l=layout(o,R),fx=rot?0:ax-Math.floor(ax),fy=rot?0:ay-Math.floor(ay),r=render(o,fx,fy,l),w=r.c.width,h=r.c.height,was={x:L.x||0,y:L.y||0,w:L.canvas?L.canvas.width:w,h:L.canvas?L.canvas.height:h};
  L.canvas=r.c;L.rot=rot;L.pristine=null;o.v=2;o.x=r.ax;o.y=r.ay;L.textSpec=o;if(r.draft){drafts.add(L);clearTimeout(draftT);draftT=setTimeout(()=>settle(true),280)}else drafts.delete(L);
  if(!rot){L.x=Math.floor(ax)+r.x0;L.y=Math.floor(ay)+r.y0}else{const a=rot*Math.PI/180,c=Math.cos(a),s=Math.sin(a),dx=r.ax-w/2,dy=r.ay-h/2;L.x=ax-w/2-(c*dx-s*dy);L.y=ay-h/2-(s*dx+c*dy);
    if(Math.abs(rot%90)<1e-6){const q=Math.abs(rot%180)>1e-6,rw=q?h:w,rh=q?w:h,sq=q&&((w+h)&1)?0.5:0;L.x=Math.round(L.x+w/2-rw/2)+rw/2-w/2-sq;L.y=Math.round(L.y+h/2-rh/2)+rh/2-h/2-sq}} // right angles: on whole pixels, so the letters stay crisp
  // every animation frame has its own place for the layer: they follow when the picture gets a different size
  try{const A=S().anim;if(A&&A.frames&&A.frames.length&&window.SupAnim&&window.SupAnim.rebase&&(L.x!==was.x||L.y!==was.y||w!==was.w||h!==was.h))window.SupAnim.rebase(L,{ox:was.x,oy:was.y,w:was.w,h:was.h,cx:was.x+was.w/2,cy:was.y+was.h/2,theta:0,nx:L.x,ny:L.y,nw:w,nh:h})}catch(e){}
  return l;
}
// the fine picture of every text that was only drawn quickly
function settle(show){if(!drafts.size)return;const a=[...drafts];drafts.clear();quick=false;const s=slow;slow=0;let n=0;for(const L of a){if(C().findItem(L.id)!==L||!L.textSpec)continue;n++;if(ed&&ed.L===L)ed.l=place(L,ed.o,ed.ax,ed.ay,ed.rot,ed.R);else redrawLayer(L)}slow=Math.max(s,slow);if(show&&n)C().render()}
const pt=(M,x,y)=>[M[0]*x+M[2]*y+M[4],M[1]*x+M[3]*y+M[5]];
// text saved by older versions: the anchor was always the left end of the first baseline
function norm(spec){
  const o=Object.assign({},PARA,DEFS,clone(spec));o.str=String(o.str==null?'':o.str);if(o.v===2)return o;o.v=2;o.scaleX=o.scaleX||100;o.scaleY=o.scaleY||100;
  if(o.baseline){o.y+=o.baseline;o.baseline=0}const sx=o.scaleX/100,sy=o.scaleY/100;
  if(o.boxW>0){const l=layout(o);o.y-=l.lines[0].asc*sy}else if(o.align==='center'||o.align==='right'){const l=layout(o),w=Math.max(...l.lines.map(q=>q.w));o.x+=(o.align==='center'?w/2:w)*sx}
  if(o.align==='justify'&&!(o.boxW>0))o.align='left';return o;
}
const spec=(o)=>C().cleanText?C().cleanText(o):o;
const anchor=(L,o)=>pt(X().placeOf(L),o.x,o.y);
function grow(o,k){if(k===1)return;for(const t of [o,...(o.runs||[])])for(const p of LEN)if(t[p])t[p]=r2(t[p]*k);for(const p of LENP)if(o[p])o[p]=r2(o[p]*k);if(o.path&&TW())o.path=TW().scaled(o.path,k)}
// the description after the map N (old layer pixels → document): bigger letters, stretch, slant, mirror and turn
function under(t,N){
  const o=norm(t),A=pt(N,o.x,o.y),d=X().split(X().mul([N[0],N[1],N[2],N[3],0,0],linM(o))),was=Math.abs(o.scaleY)/100,k=Math.abs(d.sy)/was||1,snap=(v)=>Math.abs(Math.abs(v)-100)<0.35?Math.sign(v)*100:Math.round(v*1000)/1000;
  const kk=Math.abs(k-1)<1e-4?1:k;grow(o,kk);const real=kk===1?1:o.size/((norm(t).size)||1)||kk;o.scaleX=snap((d.flip?-1:1)*d.sx/real*100);o.scaleY=snap((d.flipV?-1:1)*Math.abs(d.sy)/real*100);
  const sk=Math.atan2(d.m,d.sy)*180/Math.PI;o.skew=Math.abs(sk)<0.05?0:Math.round(sk*100)/100;let rot=((d.rot+540)%360)-180;if(Math.abs(rot)<1e-4)rot=0;return {o,ax:A[0],ay:A[1],rot};
}
function affine(L,o,N){const r=under(o.textSpec,N);place(L,r.o,r.ax,r.ay,r.rot)}
function mapLayer(L,M){if(!L.textSpec)return false;try{const r=under(L.textSpec,X().mul(M,X().placeOf(L)));place(L,r.o,r.ax,r.ay,r.rot);return true}catch(e){console.warn(e);return false}}
function recolor(L,col){if(!L||!L.textSpec)return false;const o=norm(L.textSpec);o.color=col;for(const r of o.runs||[])delete r.color;L.textSpec=o;redrawLayer(L);return true}
function redrawLayer(L){const o=norm(L.textSpec),a=anchor(L,o);place(L,o,a[0],a[1],L.rot)}

/* ================= typing ================= */
let ed=null; // {L, isNew, before, o, R, ax, ay, rot, a, b (selection, b = caret), pend, undo, redo, l}
const nameOf=(s)=>{const t=s.replace(/\s+/g,' ').trim();return t.length>32?t.slice(0,31)+'…':t||'Text'};
const active=()=>!!ed,isText=(L)=>!!(L&&L.textSpec&&!C().isGroup(L));
let ta=null,blink=0,on=true;
function area(){
  if(ta)return ta;ta=document.createElement('textarea');ta.id='supType';ta.setAttribute('aria-label','Text on the canvas');ta.autocomplete='off';ta.spellcheck=false;ta.setAttribute('autocapitalize','sentences');
  ta.style.cssText='position:fixed;left:0;top:0;width:2px;height:20px;padding:0;margin:0;border:0;outline:0;resize:none;opacity:0;overflow:hidden;font-size:16px;z-index:-1;white-space:pre;caret-color:transparent;pointer-events:none';
  document.body.appendChild(ta);ta.addEventListener('input',onInput);ta.addEventListener('keydown',onKey);for(const t of ['keyup','select'])ta.addEventListener(t,readSel);ta.addEventListener('beforeinput',(e)=>{if(e.inputType==='historyUndo'||e.inputType==='historyRedo'){e.preventDefault();step(e.inputType==='historyRedo')}});return ta;
}
document.addEventListener('selectionchange',()=>{if(ed&&document.activeElement===ta)readSel()});
function readSel(){if(!ed||!ta||ed.busy)return;const s=ta.selectionStart,e=ta.selectionEnd,back=ta.selectionDirection==='backward',a=back?e:s,b=back?s:e;if(a===ed.a&&b===ed.b)return;ed.a=a;ed.b=b;ed.eol=false;ed.pend=null;ed.goal=null;caretMoved()}
function setSel(a,b,eol){if(!ed)return;const n=ed.o.str.length;a=clamp(a,0,n);b=clamp(b,0,n);const same=a===ed.a&&b===ed.b&&!!eol===!!ed.eol;ed.a=a;ed.b=b;ed.eol=!!eol;if(!same)ed.pend=null;if(ta){ed.busy=true;ta.setSelectionRange(Math.min(a,b),Math.max(a,b),b<a?'backward':'forward');ed.busy=false}caretMoved()}
function caretMoved(){on=true;clearInterval(blink);blink=setInterval(()=>{on=!on;if(ed&&!document.hidden)try{C().drawOverlay()}catch(e){}},530);try{C().drawOverlay()}catch(e){}showBar();nearCaret()}
// the hidden field sits at the caret, so the word list of an input method opens in the right place
function nearCaret(){try{const p=screenOf(caret()),h=$('#overlayCanvasEl').getBoundingClientRect();if(isFinite(p[0]))Object.assign(ta.style,{left:clamp(p[0],h.left,innerWidth-4)+'px',top:clamp(p[1],0,innerHeight-24)+'px'})}catch(e){}}
function focus(){try{area().focus({preventScroll:true})}catch(e){}}
function begin(L,isNew,keep){
  const o=norm(L.textSpec),a=anchor(L,o);ed={L,isNew,o,R:runsOf(o),ax:a[0],ay:a[1],rot:+L.rot||0,a:0,b:0,pend:null,undo:[],redo:[],
    before:isNew?null:{canvas:L.canvas,x:L.x,y:L.y,rot:L.rot,pristine:L.pristine,textSpec:clone(L.textSpec),name:L.name},was:JSON.stringify(spec(o)),prev:keep||null};
  ed.l=layout(ed.o,ed.R);const t=area();ed.busy=true;t.value=o.str;ed.busy=false;focus();if(S().activeId!==L.id){S().activeId=L.id;S().paintingTarget='layer';window.refreshLayersUI()}
  setSel(o.str.length,o.str.length);fontReady();try{UI().buildOptions()}catch(e){}
}
function redraw(){if(!ed)return;store(ed.o,ed.R);if(!ed.R.length&&ed.pend)Object.assign(ed.o,ed.pend);ed.l=place(ed.L,ed.o,ed.ax,ed.ay,ed.rot,ed.R);C().render();nearCaret()}
// fonts from the web arrive late: draw again when they do
let fq=0;function fontReady(){const my=++fq,list=ed?tidy(ed.R).map(r=>r.s):[];if(ed&&!list.length)list.push(styleOf(ed.o));Promise.all(list.slice(0,12).map(s=>UI().ensureFont(s.font,s.size,s.bold,s.italic).catch(()=>false))).then(()=>{forget();if(ed&&my===fq)redraw()})}
// a step of the text's own undo; quick typing counts as one step
function mark(kind){const now=performance.now(),e=ed;if(kind&&e.kind===kind&&now-e.kt<900&&e.undo.length){e.kt=now;return}e.kind=kind;e.kt=now;e.undo.push(state());if(e.undo.length>200)e.undo.shift();e.redo.length=0}
const state=()=>({o:clone(ed.o),R:ed.R.slice(),a:ed.a,b:ed.b});
function step(fwd){if(!ed)return;const from=fwd?ed.redo:ed.undo,to=fwd?ed.undo:ed.redo,q=from.pop();if(!q)return;to.push(state());ed.kind=null;const {x,y}=ed.o;ed.o=q.o;ed.o.x=x;ed.o.y=y;ed.R=q.R;ed.busy=true;ta.value=ed.o.str;ed.busy=false;redraw();setSel(q.a,q.b);showBar()}
function onInput(){
  if(!ed||ed.busy)return;let v=ta.value;const old=ed.o.str;if(v.length>20000){v=v.slice(0,20000);ta.value=v}if(v===old)return;
  // what changed: everything after the caret is as it was, so compare from the front up to there
  const end=ta.selectionEnd;let tail=v.length-end;if(tail>old.length||old.slice(old.length-tail)!==v.slice(end)){tail=0;while(tail<Math.min(old.length,v.length)&&old[old.length-1-tail]===v[v.length-1-tail])tail++}
  let p=0;const lim=Math.min(old.length-tail,v.length-tail);while(p<lim&&old[p]===v[p])p++;const add=v.length-tail-p,del=old.length-tail-p;
  mark(add&&!del?(/\s/.test(v.slice(p,p+add))?'space':'type'):del&&!add?'del':null);
  const st=ed.pend||styleAt(ed.R,del?p:Math.max(0,p-1),styleOf(ed.o)),[l,,r]=cut(ed.R,p,p+del);ed.R=tidy([...l,{n:add,s:st},...r]);ed.o.str=v;if(v)ed.pend=null;else ed.pend=st;ed.a=ed.b=end;ed.eol=false;ed.goal=null;redraw();caretMoved();
}
/* ---------- moving the caret ---------- */
function lineOf(i,eol){const Ls=ed.l.lines;for(let k=0;k<Ls.length;k++){const q=Ls[k];if(i<q.i1||(i===q.i1&&(q.last||eol)))return k}return Ls.length-1}
function xAt(k,i){const ln=ed.l.lines[k],z=ln.q[ln.q.length-1];for(const q of ln.q)if(i>=q.i0&&(i<q.i1||(i===q.i1&&q===z))){const w=meas(q.t.slice(0,i-q.i0),q.s).w+(q.gap||0)*(i-q.i0);return ln.rtl?q.x+q.w-w:q.x+w}return z?(ln.rtl?z.x:z.x+z.w):ln.x+(ln.rtl?ln.w:0)}
function caret(){const k=lineOf(ed.b,ed.eol),ln=ed.l.lines[k],s=ed.pend||styleAt(ed.R,Math.max(0,ed.b-1),styleOf(ed.o)),t=tall(s);return {k,x:xAt(k,ed.b),y0:ln.y-(s.baseline||0)-s.size*t[0],y1:ln.y-(s.baseline||0)+s.size*t[1]*0.8}}
function indexAt(x,y){
  const Ls=ed.l.lines;let k=Ls.length-1;for(let i=0;i<Ls.length;i++)if(y<Ls[i].y+Ls[i].desc+(Ls[i+1]?Math.max(0,Ls[i+1].y-Ls[i+1].asc-Ls[i].y-Ls[i].desc)/2:0)){k=i;break}
  const ln=Ls[k],str=ed.o.str,stop=ln.last?ln.i1:Math.max(ln.i0,ln.end);let best=ln.i0,bd=1e9;for(let i=ln.i0;;i=nextCh(str,i)){const d=Math.abs(xAt(k,i)-x);if(d<bd-1e-6){bd=d;best=i}if(i>=stop)break}
  return {i:best,eol:best===ln.i1&&!ln.last,k};
}
// the letter at a place of the picture (in the text's units); in bent text the caret position that lies closest
function at(q){const B=bent(ed.o,ed.l);if(!B)return indexAt(q.x,q.y);const str=ed.o.str;let r=null,bd=1/0;
  ed.l.lines.forEach((ln,k)=>{const stop=ln.last?ln.i1:Math.max(ln.i0,ln.end);for(let i=ln.i0;;i=nextCh(str,i)){const x=xAt(k,i),a=B.f(x,ln.y-ln.asc*0.9),b=B.f(x,ln.y+ln.desc*0.5),vx=b[0]-a[0],vy=b[1]-a[1],t=clamp(((q.x-a[0])*vx+(q.y-a[1])*vy)/(vx*vx+vy*vy||1),0,1),d=Math.hypot(a[0]+vx*t-q.x,a[1]+vy*t-q.y);if(d<bd-1e-6){bd=d;r={i,eol:i===ln.i1&&!ln.last,k}}if(i>=stop)break}});return r||{i:0,eol:false,k:0}}
// is a place inside the text's box, m around it included?
function within(e,q,m){const b=boxOf(e),B=bent(e.o,e.l);return B?TW().inside(TW().strip(B,b.x,b.y,b.x+b.w,b.y+b.h),q.x,q.y,m):q.x>=b.x-m&&q.x<=b.x+b.w+m&&q.y>=b.y-m&&q.y<=b.y+b.h+m}
function wordAt(i){const s=ed.o.str;let a=i,b=i;const w=(c)=>c!==undefined&&/[\p{L}\p{N}_'’]/u.test(c);if(w(s[i])||w(s[i-1])){if(!w(s[i]))a=b=i-1;while(a>0&&w(s[a-1]))a--;while(b<s.length&&w(s[b]))b++}else if(i<s.length)b=i+1;return [a,b]}
function paraAt(i){const s=ed.o.str;let a=s.lastIndexOf('\n',i-1)+1,b=s.indexOf('\n',i);if(b<0)b=s.length;return [a,b]}
function onKey(e){
  if(!ed)return;e.stopPropagation();if(e.isComposing||e.keyCode===229)return;const c=e.ctrlKey||e.metaKey,k=e.key,sh=e.shiftKey,go=(f)=>{e.preventDefault();f()},kl=k.length===1?k.toLowerCase():k;
  if(k==='Escape'||(k==='Enter'&&(c||e.code==='NumpadEnter')))return go(()=>finish());
  if(c&&!e.altKey){
    if(kl==='z')return go(()=>step(sh));if(kl==='y')return go(()=>step(true));
    if(kl==='b'||(kl==='i'&&!sh)||kl==='u'){const p={b:'bold',i:'italic',u:'underline'}[kl];return go(()=>style({[p]:!now()[p]}))}
    if(sh&&'lcrj'.includes(kl)&&k.length===1)return go(()=>style({align:{l:'left',c:'center',r:'right',j:'justify'}[kl]}));
    if(sh&&(k==='>'||k==='.'||k==='<'||k===',')){const d=k==='>'||k==='.'?1:-1;return go(()=>resizeSel(d*(e.altKey?10:2)))}
    if(kl==='s'||kl==='e'||kl==='o'||kl==='n')return go(()=>{finish();window.dispatchEvent(new KeyboardEvent('keydown',{key:k,code:e.code,ctrlKey:e.ctrlKey,metaKey:e.metaKey,shiftKey:sh,bubbles:true}))});
    if(k==='0'||k==='1'||k==='='||k==='+'||k==='-')return go(()=>k==='0'?C().fitZoom():k==='1'?C().setZoom(1):C().zoomBy(k==='-'?0.8:1.25));
  }
  if(e.altKey&&!c&&(k==='ArrowLeft'||k==='ArrowRight'))return go(()=>{const v=r2((now().tracking||0)+(k==='ArrowRight'?1:-1)*(sh?5:1)*Math.max(0.5,(now().size||72)*0.01));style({tracking:v})});
  if(e.altKey&&!c&&(k==='ArrowUp'||k==='ArrowDown'))return go(()=>style({leading:clamp(r2((ed.o.leading||1.2)+(k==='ArrowDown'?0.05:-0.05)*(sh?4:1)),0.2,6)}));
  if(k==='Tab')return go(()=>insert('    '));
  if(!c&&(k==='ArrowUp'||k==='ArrowDown'||k==='PageUp'||k==='PageDown')){return go(()=>{const n=ed.l.lines.length,at=lineOf(ed.b,ed.eol),g=ed.goal==null?xAt(at,ed.b):ed.goal,to=k==='ArrowUp'?at-1:k==='ArrowDown'?at+1:k==='PageUp'?0:n-1;let r;if(to<0)r={i:0};else if(to>=n)r={i:ed.o.str.length};else r=indexAt(g,ed.l.lines[to].y);setSel(sh?ed.a:r.i,r.i,r.eol);ed.goal=g})}
  if(!c&&(k==='Home'||k==='End')){return go(()=>{const ln=ed.l.lines[lineOf(ed.b,ed.eol)],i=k==='Home'?ln.i0:ln.last?ln.i1:ln.end;setSel(sh?ed.a:i,i,k==='End'&&i===ln.i1&&!ln.last)})}
  if((k==='ArrowLeft'||k==='ArrowRight')&&ed.l.lines[lineOf(ed.b,ed.eol)].rtl&&!c)return go(()=>{const d=k==='ArrowLeft'?1:-1,i=clamp(ed.b+d,0,ed.o.str.length);setSel(sh?ed.a:i,i)});
}
function insert(t){const a=Math.min(ed.a,ed.b),b=Math.max(ed.a,ed.b);ta.setRangeText(t,a,b,'end');onInput()}
/* ---------- finishing ---------- */
function drop(L){const p=C().parentOf(L.id);if(p)p.arr.splice(p.idx,1)}
function finish(discard,later){
  if(!ed)return false;const e=ed,L=C().findItem(e.L.id);ed=null;clearInterval(blink);try{ta.blur()}catch(err){}hidePanelIfEmpty();
  const ui=()=>{try{window.refreshLayersUI();UI().buildOptions();UI().refreshInspector()}catch(err){}};
  // during a press the panels are redrawn after it, or the click would land on a row that no longer exists
  const end=()=>{C().render();if(later)addEventListener('pointerup',()=>setTimeout(ui,0),{once:true});else ui()};if(L!==e.L){end();return true} // undo or another document took the layer away
  const back=()=>{Object.assign(L,e.before);if(e.before.pristine===undefined)L.pristine=null};
  if(discard||!e.o.str.trim()){
    if(e.isNew){drop(L);S().activeId=e.prev;C().getActive()}else if(discard)back();else if(C().leafCount()>1){drop(L);S().activeId=null;C().getActive();C().pushHistory('Delete text')}else back();
  }else{
    store(e.o,e.R);L.textSpec=e.o;const changed=e.isNew||JSON.stringify(spec(Object.assign(clone(e.o),{x:0,y:0})))!==JSON.stringify(Object.assign(JSON.parse(e.was),{x:0,y:0}))||e.moved;
    if(e.isNew||L.name===nameOf(JSON.parse(e.was).str))L.name=nameOf(e.o.str);remember(e.o);if(changed)C().pushHistory(e.isNew?'Type':'Edit text')}
  end();return true;
}
// the next new text starts with the same look
function remember(o){const t=S().text;for(const k of [...CH,'align','leading','stroke','strokeColor'])if(o[k]!==undefined)t[k]=o[k]}
function blank(extra){const t=S().text||{},o=Object.assign({},PARA,DEFS);for(const k of [...CH,'align','leading','stroke','strokeColor'])if(t[k]!=null)o[k]=t[k];if(o.align==='justify')o.align='left';return Object.assign(o,{v:2,str:'',x:0,y:0},extra)}
function create(x,y,extra){
  finish();const prev=S().activeId,o=blank(extra),A=C().getActive();if(A&&C().isGroup(A)&&A.locked)S().activeId=null;
  const L=C().addLayer('Text',C().mkCanvas(1,1));L.textSpec=o;place(L,o,x,y,0);begin(L,true,prev);return L;
}
// adds finished text without typing (pasted words, scripts)
function add(str,x,y,extra){const L=create(x,y,extra);ed.o.str=String(str).replace(/\r\n?/g,'\n').slice(0,20000);ed.R=[{n:ed.o.str.length,s:styleOf(ed.o)}];redraw();finish();return C().findItem(L.id)}
function paste(t){const vp=$('#viewPortEl').getBoundingClientRect(),st=$('#overlayCanvasEl').getBoundingClientRect(),k=S().docW/st.width,x=clamp((Math.max(vp.left,st.left)+40-st.left)*k,0,S().docW*0.8),y=clamp((Math.max(vp.top,st.top)+vp.height*0.3-st.top)*k,0,S().docH*0.8),long=t.length>60;add(t,x,y,long?{boxW:Math.max(200,S().docW-x-40*k),align:'left'}:{align:'left'});toast('Pasted as text')}
function edit(L,all){L=L||C().getActive();if(!isText(L)){toast('Select a text layer first');return}const lk=window.SupTools.lockedOf(L);if(lk){toast('“'+lk.name+'” is locked — click its lock to edit it');return}finish();if(S().tool!=='text')UI().setTool('text');S().activeId=L.id;begin(L,false);if(all!==false)setSel(0,ed.o.str.length)}

/* ================= style ================= */
const sorted=()=>[Math.min(ed.a,ed.b),Math.max(ed.a,ed.b)];
// the look at the caret, of the selection, of the active text layer, or of the next text
function now(any){
  if(ed){const [a,b]=sorted(),s=ed.pend||(b>a?styleAt(ed.R,a,styleOf(ed.o)):styleAt(ed.R,Math.max(0,a-1),styleOf(ed.o)));return Object.assign({},ed.o,s)}
  const L=C().getActive();if(isText(L)&&(any||S().tool==='text'))return norm(L.textSpec);return Object.assign({},PARA,DEFS,S().text);
}
function mixed(k){if(!ed&&!isText(C().getActive()))return false;const R=ed?(ed.a===ed.b?[]:cut(ed.R,...sorted())[1]):runsOf(norm(C().getActive().textSpec));return R.length>1&&R.some(r=>r.s[k]!==R[0].s[k])}
function patchRuns(R,p){return tidy(R.map(r=>({n:r.n,s:Object.assign({},r.s,typeof p==='function'?p(r.s):p)})))}
/* Changes the look: of the selected letters, of what is typed next, or of the whole layer when nothing is being typed. */
function style(p,live){quick=!!live;try{return restyle(p,live)}finally{quick=false}}
function restyle(p,live){
  const chars={},para={};if(typeof p!=='function')for(const k in p)(CH.includes(k)?chars:para)[k]=p[k];const hasC=typeof p==='function'||Object.keys(chars).length,cp=typeof p==='function'?p:chars;
  if(typeof p!=='function')remember(Object.assign({},p));
  if(ed){
    if(!live)mark(null);const [a,b]=sorted();
    if(hasC){if(b>a){const [l,m,r]=cut(ed.R,a,b);ed.R=tidy([...l,...patchRuns(m,cp),...r])}else{const s=styleAt(ed.R,Math.max(0,a-1),styleOf(ed.o));ed.pend=Object.assign({},ed.pend||s,typeof cp==='function'?cp(ed.pend||s):cp);if(!ed.o.str)Object.assign(ed.o,ed.pend)}}
    turnTo(ed.o,para,ed);redraw();if(cp.font)fontReady();caretMoved();return;
  }
  const T=targets();if(!T.length){showBar();return}
  for(const L of T){const o=norm(L.textSpec),a=anchor(L,o),h={ax:a[0],ay:a[1],rot:+L.rot||0,o};if(hasC)store(o,patchRuns(runsOf(o),cp));turnTo(o,para,h);place(L,o,h.ax,h.ay,h.rot)}
  if(cp.font){const s=styleOf(T[0].textSpec);UI().ensureFont(s.font,s.size,s.bold,s.italic).then(()=>{forget();for(const L of T)if(C().findItem(L.id)===L)redrawLayer(L);C().render()}).catch(()=>{})}
  C().render();if(!live){C().pushMerged('Text style',900);try{window.refreshLayersUI()}catch(e){}}showBar();
}
function targets(){let l=[];try{l=window.SupMulti.selectedItems()}catch(e){}const A=C().getActive();if(!l.includes(A))l=[A];return l.filter(L=>isText(L)&&!window.SupTools.lockedOf(L))}
// another alignment keeps the text where it is instead of jumping to the other side of the anchor
function turnTo(o,para,h){
  if(para.boxW===0&&o.boxW>0){ // a box becomes a plain line: it starts where the box's first line did
    const l=layout(o,h.R),al=para.align||(o.align==='justify'?'left':o.align),x=al==='center'?o.boxW/2:al==='right'?o.boxW:0,m=linM(o),dx=m[0]*x+m[2]*l.lines[0].y,dy=m[3]*l.lines[0].y,a=(h.rot||0)*Math.PI/180;h.ax+=Math.cos(a)*dx-Math.sin(a)*dy;h.ay+=Math.sin(a)*dx+Math.cos(a)*dy;para=Object.assign({},para,{align:al})}
  else if(para.align&&para.align!==o.align&&!(o.boxW>0)&&!o.path){const l=layout(o,h.R),w=Math.max(...l.lines.map(q=>q.w)),at=(a)=>a==='center'?0.5:a==='right'?1:0,al=para.align==='justify'?'left':para.align,dx=(at(al)-at(o.align))*w*(o.scaleX||100)/100,a=(h.rot||0)*Math.PI/180;h.ax+=Math.cos(a)*dx;h.ay+=Math.sin(a)*dx;para=Object.assign({},para,{align:al})}
  Object.assign(o,para);for(const k of ['warp','path'])if(o[k]==null)delete o[k];
}
// puts the anchor of a text at a place of the document; change(o, toUnits) may alter its description on the way
function moveTo(L,x,y,change){const on=ed&&ed.L===L,o=on?ed.o:norm(L.textSpec),a=(+L.rot||0)*Math.PI/180,inv=C().invM(X().mul([Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0],linM(o)));if(change)change(o,(dx,dy)=>pt(inv,dx,dy).map(r2));if(on){ed.ax=x;ed.ay=y;ed.moved=true;redraw();caretMoved()}else place(L,o,x,y,L.rot)}
function resizeSel(d){style((s)=>({size:clamp(r2(s.size+d),1,4000)}))}

/* ================= the tool ================= */
const ov=()=>document.getElementById('overlayCanvasEl');
const toText=(e,p)=>{const m=X().mul(X().placeOf(e.L),X().mul([1,0,0,1,e.o.x,e.o.y],linM(e.o))),i=C().invM(m),q=pt(i,p.x,p.y);return {x:q[0],y:q[1]}};
const fromText=(e,x,y)=>{const B=bent(e.o,e.l);if(B){const q=B.f(x,y);x=q[0];y=q[1]}return pt(X().mul(X().placeOf(e.L),X().mul([1,0,0,1,e.o.x,e.o.y],linM(e.o))),x,y)};
function screenOf(c){const r=ov().getBoundingClientRect(),k=r.width/S().docW,p=fromText(ed,c.x,c.y0);return [r.left+p[0]*k,r.top+p[1]*k]}
const scr=()=>{const o=ov(),r=o.getBoundingClientRect();return r.width/Math.max(1,S().docW)};
function boxOf(e){const o=e.o,l=e.l;return o.boxW>0?{x:0,y:0,w:o.boxW,h:Math.max(o.boxH||0,l.bottom)}:{x:l.x0,y:l.top,w:Math.max(4,l.x1-l.x0),h:l.bottom-l.top}}
function handles(e){const b=boxOf(e);return [['nw',0,0],['n',.5,0],['ne',1,0],['e',1,.5],['se',1,1],['s',.5,1],['sw',0,1],['w',0,.5]].map(([n,u,v])=>{const p=fromText(e,b.x+b.w*u,b.y+b.h*v);return {n,x:p[0],y:p[1]}})}
function hitText(p){ // the text layer under the cursor, topmost first; the active one wins
  const k=scr(),list=[];C().eachLeaf(null,L=>{if(isText(L)&&window.SupTools.shown(L)&&!window.SupTools.lockedOf(L))list.push(L)});list.reverse();const A=C().getActive();if(list.includes(A)){list.splice(list.indexOf(A),1);list.unshift(A)}
  for(const L of list){const o=norm(L.textSpec),e={L,o:Object.assign({},o)},l=e.l=layout(o);if(within(e,toText(e,p),6/k))return L}return null;
}
let dr=null,last={t:0,x:0,y:0,n:0};
const tool={
  down(p,e){
    e&&e.preventDefault&&e.preventDefault();const k=scr();if(TW()&&TW().drawing){TW().pen.down(p);dr={kind:'line'};return}
    if(ed){
      if(ed.o.boxW>0){const h=handles(ed).find(q=>Math.hypot(q.x-p.x,q.y-p.y)*k<8);if(h){mark(null);dr={kind:'box',h:h.n,o:clone(ed.o),ax:ed.ax,ay:ed.ay,b:boxOf(ed),from:toText(ed,p),inv:{L:Object.assign({},ed.L),o:clone(ed.o)}};return}}
      const q=toText(ed,p),m=Math.max(12/k,ed.o.size*0.25);
      if(e&&(e.ctrlKey||e.metaKey)){mark(null);dr={kind:'move',x:p.x,y:p.y,ax:ed.ax,ay:ed.ay};return}
      if(!within(ed,q,m)){finish();dr={kind:'none'};return}
      const t=performance.now(),near=Math.hypot(p.x-last.x,p.y-last.y)*k<6;last={t,x:p.x,y:p.y,n:t-last.t<420&&near?last.n+1:1};const r=at(q),n=Math.min(4,last.n);focus();
      if(n===1){setSel(e&&e.shiftKey?ed.a:r.i,r.i,r.eol);dr={kind:'sel',a:ed.a}}else{const [a,z]=n===2?wordAt(r.i):n===3?paraAt(r.i):[0,ed.o.str.length];setSel(a,z);dr={kind:n===2?'words':'none',a,z}}return}
    const L=hitText(p);if(L){begin(L,false);const r=at(toText(ed,p));setSel(r.i,r.i,r.eol);last={t:performance.now(),x:p.x,y:p.y,n:1};dr={kind:'sel',a:r.i};return}
    dr={kind:'new',x0:p.x,y0:p.y,x1:p.x,y1:p.y};
  },
  move(p,e){
    if(!dr)return;if(dr.kind==='line'){TW().pen.move(p);return}const k=scr();
    if(dr.kind==='new'){window.SupTools.carry(dr,p,'x0','y0');dr.x1=p.x;dr.y1=p.y;C().drawOverlay();return}if(!ed)return;
    if(dr.kind==='sel'){const r=at(toText(ed,p));setSel(dr.a,r.i,r.eol)}
    else if(dr.kind==='words'){const r=at(toText(ed,p)),[a,z]=wordAt(r.i);if(r.i<dr.a)setSel(dr.z,a);else setSel(dr.a,Math.max(z,dr.z))}
    else if(dr.kind==='move'){ed.ax=dr.ax+p.x-dr.x;ed.ay=dr.ay+p.y-dr.y;ed.moved=true;redraw()}
    else if(dr.kind==='box'){
      const q=toText(dr.inv,p),d={x:q.x-dr.from.x,y:q.y-dr.from.y},h=dr.h,b=dr.b,o=ed.o,mn=dr.o.size*0.6;let x=0,y=0,w=b.w,H=b.h;
      if(h.includes('e'))w=Math.max(mn,b.w+d.x);if(h.includes('w')){w=Math.max(mn,b.w-d.x);x=b.w-w}if(h.includes('s'))H=Math.max(mn,b.h+d.y);if(h.includes('n')){H=Math.max(mn,b.h-d.y);y=b.h-H}
      o.boxW=r2(w);if(h.includes('s')||h.includes('n'))o.boxH=r2(H);const m=linM(dr.o),a=ed.rot*Math.PI/180,vx=m[0]*x+m[2]*y,vy=m[3]*y;ed.ax=dr.ax+Math.cos(a)*vx-Math.sin(a)*vy;ed.ay=dr.ay+Math.sin(a)*vx+Math.cos(a)*vy;ed.moved=true;redraw()}
  },
  up(p,e){
    const d=dr;dr=null;if(!d)return;if(d.kind==='line'){TW().pen.up();return}if(d.kind==='new'){const k=scr(),w=Math.abs(d.x1-d.x0),h=Math.abs(d.y1-d.y0);
      if(w*k>12&&h*k>8)create(Math.min(d.x0,d.x1),Math.min(d.y0,d.y1),{boxW:r2(w),boxH:r2(h),align:S().text.align||'left'});else{const s=blank();create(d.x0,d.y0+s.size*0.3)}}
    if(ed)focus();
  },
  hover(p,e){const o=ov();let c='text';if(TW()&&TW().drawing)c='crosshair';else if(ed){const k=scr(),h=ed.o.boxW>0&&handles(ed).find(q=>Math.hypot(q.x-p.x,q.y-p.y)*k<8);if(h)c=ed.rot?'crosshair':{n:'ns-resize',s:'ns-resize',e:'ew-resize',w:'ew-resize',nw:'nwse-resize',se:'nwse-resize',ne:'nesw-resize',sw:'nesw-resize'}[h.n];else if(e&&(e.ctrlKey||e.metaKey))c='move'}if(o&&o.style.cursor!==c)o.style.cursor=c},
  cancel(){dr=null}
};
function overlay(x,k){
  if(S().tool!=='text'&&!ed)return;const px=1/k*Math.max(1,ov().width/Math.max(1,ov().clientWidth));
  if(dr&&dr.kind==='new'&&Math.hypot(dr.x1-dr.x0,dr.y1-dr.y0)*scr()>6){x.strokeStyle='#3d7bff';x.lineWidth=px;x.setLineDash([4*px,3*px]);x.strokeRect(Math.min(dr.x0,dr.x1),Math.min(dr.y0,dr.y1),Math.abs(dr.x1-dr.x0),Math.abs(dr.y1-dr.y0));x.setLineDash([])}
  if(!ed)return;const B=bent(ed.o,ed.l),bend=(a,b,c,d)=>TW().strip(B,a,b,c,d).map(p=>pt(X().mul(X().placeOf(ed.L),X().mul([1,0,0,1,ed.o.x,ed.o.y],linM(ed.o))),p[0],p[1])),quad=(a,b,c,d)=>{const P=B?bend(a,b,c,d):[fromText(ed,a,b),fromText(ed,c,b),fromText(ed,c,d),fromText(ed,a,d)];x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.closePath()},line=(a,b,c,d)=>{const n=B&&a!==c?40:1;x.beginPath();for(let i=0;i<=n;i++){const p=fromText(ed,a+(c-a)*i/n,b+(d-b)*i/n);if(i)x.lineTo(p[0],p[1]);else x.moveTo(p[0],p[1])}x.stroke()};
  const [a,b]=sorted();
  if(b>a){x.fillStyle='rgba(61,123,255,.38)';ed.l.lines.forEach((ln,i)=>{const s=Math.max(a,ln.i0),t=Math.min(b,ln.i1);if(s>t||(s===t&&!(ln.i0===ln.i1&&a<=ln.i0&&b>ln.i0)&&!(t===ln.i1&&b>ln.i1&&s===t)))return;let p=xAt(i,s),q=xAt(i,t);if(b>ln.i1&&ln.last)q+=(ln.rtl?-1:1)*ln.size*0.22;quad(Math.min(p,q),ln.y-ln.asc,Math.max(p,q),ln.y+ln.desc);x.fill()})}
  if(ed.o.boxW>0){const g=boxOf(ed);x.strokeStyle='#3d7bff';x.lineWidth=px;quad(g.x,g.y,g.x+g.w,g.y+g.h);x.stroke();for(const h of handles(ed)){x.fillStyle='#fff';const r=3.5*px;x.fillRect(h.x-r,h.y-r,2*r,2*r);x.strokeRect(h.x-r,h.y-r,2*r,2*r)}}
  else{x.strokeStyle='rgba(61,123,255,.85)';x.lineWidth=px;for(const ln of ed.l.lines)line(ln.x,ln.y+ln.size*0.05,ln.x+Math.max(ln.w,ln.size*0.05),ln.y+ln.size*0.05)}
  if(on&&a===b){const c=caret();x.lineWidth=3.2*px;x.strokeStyle='#fffc';line(c.x,c.y0,c.x,c.y1);x.lineWidth=1.5*px;x.strokeStyle='#000';line(c.x,c.y0,c.x,c.y1)}
}

/* ================= options bar and panel ================= */
const TG=[['bold','bold','Bold (Ctrl+B)'],['italic','italic','Italic (Ctrl+I)'],['underline','underline','Underline (Ctrl+U)'],['strike','strikethrough','Strikethrough'],['caps','case-upper','All caps']];
const AL=[['left','align-left','Align left'],['center','align-center','Center'],['right','align-right','Align right'],['justify','align-justify','Justify (text boxes)']];
function optHTML(){
  const s=now(),sel=mixed('font')?'<option value="" selected>Several fonts</option>':'';
  return `<select id="txoFont" title="Font" style="max-width:170px">${sel}${UI().textFontOptions(mixed('font')?'':s.font)}<optgroup label="More"><option value="+">Add fonts…</option></optgroup></select>`+
  `<span class="scr" id="txoSizeL">Size</span> <input type="number" id="txoSize" min="1" max="4000" step="1" value="${mixed('size')?'':r2(s.size)}" placeholder="—" style="width:66px"><input type="color" id="txoCol" value="${s.color}" title="Text color">`+
  `<span class="txG">${TG.slice(0,3).map(t=>`<button class="iconBtn txT${s[t[0]]?' on':''}" data-t="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${ico(t[1])}</button>`).join('')}</span><span class="txG">${AL.map(t=>`<button class="iconBtn txT${s.align===t[0]?' on':''}" data-al="${t[0]}" title="${t[2]}" aria-label="${t[2]}" ${t[0]==='justify'&&!(s.boxW>0)?'disabled':''}>${ico(t[1])}</button>`).join('')}</span>`+
  `<button class="iconBtn${TW()&&TW().isBent(s)?' on':''}" id="txoWarp" title="Warp Text: bend it, put it on a circle or a line, sound effects" aria-label="Warp Text">${ico('warp-text')}</button><button class="iconBtn" id="txoMore" title="Character and paragraph settings">${ico('sliders-horizontal')}</button>`+
  (ed?`<span class="txG"><button class="iconBtn" id="txoNo" title="Throw away the changes" aria-label="Cancel">${ico('x')}</button><button class="iconBtn txOk" id="txoYes" title="Done (Ctrl+Enter, Esc, or click elsewhere)" aria-label="Done">${ico('check')}</button></span>`:`<span style="color:var(--dim,#999);font-size:12px">Click to type · drag to make a text box</span>`);
}
function optWire(el){
  const q=(s)=>el.querySelector(s);if(!q('#txoFont'))return;const back=()=>{if(ed)focus()};
  q('#txoFont').onchange=(e)=>{const v=e.target.value;if(v==='+'){openPanel(true);try{UI().buildOptions()}catch(err){}return}if(v)style({font:v});back()};
  const sz=q('#txoSize');sz.onchange=()=>{const v=+sz.value;if(v>0)style({size:clamp(v,1,4000)});back()};sz.onkeydown=(e)=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();sz.blur();back()}};
  let t0=null;UI().bindScrub(q('#txoSizeL'),()=>{t0=now().size;if(ed)mark(null);return t0},(v)=>{style({size:Math.max(1,Math.round(v))},true);sz.value=Math.round(v)},{min:1,max:4000,per:0.5,push:null});q('#txoSizeL').addEventListener('pointerup',()=>{if(!ed&&t0!==now().size)C().pushMerged('Text style');t0=null;back()});
  const col=q('#txoCol');col.oninput=()=>{style({color:col.value},true)};col.onchange=()=>{style({color:col.value});S().fore=col.value;try{UI().syncColorUI()}catch(e){}back()};
  el.querySelectorAll('[data-t]').forEach(b=>{b.onpointerdown=(e)=>e.preventDefault();b.onclick=()=>{style({[b.dataset.t]:!now()[b.dataset.t]});back()}});el.querySelectorAll('[data-al]').forEach(b=>{b.onpointerdown=(e)=>e.preventDefault();b.onclick=()=>{style({align:b.dataset.al});back()}});
  q('#txoMore').onclick=()=>panel?closePanel():openPanel();q('#txoWarp').onpointerdown=(e)=>e.preventDefault();q('#txoWarp').onclick=()=>TW().toggle();if(q('#txoYes')){q('#txoYes').onclick=()=>finish();q('#txoNo').onclick=()=>finish(true)}
}
let barT=0,barSig='';function showBar(){if(barT)return;barT=requestAnimationFrame(()=>{barT=0;try{if(TW()&&TW().isOpen())TW().refresh()}catch(e){}if(S().tool!=='text')return;const s=now(),sig=JSON.stringify([!!ed,...CH.map(k=>[s[k],mixed(k)]),s.align,s.leading,s.boxW,s.bg,s.stroke,(C().getActive()||{}).id]);if(sig===barSig&&$('#txoFont'))return;barSig=sig;const a=document.activeElement,b=$('#toolOptionsEl');if(!(b&&b.contains(a)&&/INPUT|SELECT/.test(a.tagName)))try{UI().buildOptions()}catch(e){}if(panel&&!panel.contains(a))drawPanel()})}
let panel=null;const LSK='supTextPos';
window.addEventListener('supPanel',(e)=>{if(panel&&e.detail!=='txPanel')closePanel()});
function openPanel(fonts){const A=window.SupAdjust;A.css();if(!panel){window.dispatchEvent(new CustomEvent('supPanel',{detail:'txPanel'}));panel=document.createElement('div');panel.id='txPanel';panel.className='fpanel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Character and paragraph');document.body.appendChild(panel);panel.addEventListener('pointerdown',e=>e.stopPropagation());panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')closePanel()});
    let pos=null;try{pos=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}const vp=$('#viewPortEl').getBoundingClientRect();panel.style.left=(pos?clamp(pos[0],0,innerWidth-120):Math.max(8,vp.right-306))+'px';panel.style.top=(pos?clamp(pos[1],40,innerHeight-120):vp.top+12)+'px'}drawPanel(fonts)}
function closePanel(){if(panel){panel.remove();panel=null}if(ed)focus()}
function hidePanelIfEmpty(){}
function drawPanel(fonts){
  if(!panel)return;const s=now(),n=(k,l,v,st,mi,ma,tip)=>`<div class="adjR" title="${tip||''}"><label>${l}</label><input type="number" data-k="${k}" value="${mixed(k)?'':r2(v)}" step="${st}" min="${mi}" max="${ma}"></div>`;
  panel.innerHTML=`<div class="adjHd">${ico('type')}<span>Character &amp; paragraph</span><button class="i" data-a="x" title="Close (Esc)" aria-label="Close">${ico('x')}</button></div><div class="adjBody"><div class="adj">
   <div class="txB">${TG.map(t=>`<button class="i${s[t[0]]?' on':''}" data-t="${t[0]}" title="${t[2]}" aria-label="${t[2]}">${ico(t[1])}</button>`).join('')}</div>
   <div class="txC">${n('leading','Line spacing ×',s.leading,0.05,0.2,6,'Distance between lines, in font sizes (Alt+Up/Down while typing)')}${n('tracking','Letter spacing',s.tracking,0.5,-500,2000,'Extra pixels between letters (Alt+Left/Right while typing)')}${n('baseline','Baseline shift',s.baseline,1,-4000,4000,'Raises (or lowers) the letters')}${n('scaleX','Width %',s.scaleX,1,-1000,1000)}${n('scaleY','Height %',s.scaleY,1,-1000,1000)}${n('skew','Slant °',s.skew||0,1,-80,80)}</div>
   <div class="adjV"><label>Outline <input type="number" data-k="stroke" value="${r2(s.stroke||0)}" min="0" max="2000" step="1"></label><input type="color" data-k="strokeColor" value="${s.strokeColor||'#000000'}" title="Outline color"><label class="adjC"><input type="checkbox" id="txpBg" ${s.bg?'checked':''}> Background</label><input type="color" data-k="bg" value="${s.bg||'#ffffff'}" title="Background color" ${s.bg?'':'disabled'}></div>
   <div class="adjN">Paragraph</div><div class="txC">${n('indent','First line indent',s.indent||0,1,0,8000)}${n('spaceBefore','Space before',s.spaceBefore||0,1,0,8000)}${n('spaceAfter','Space after',s.spaceAfter||0,1,0,8000)}${n('boxW','Box width',s.boxW||0,1,0,40000,'0 = no box: the line grows as you type')}</div>
   <label class="adjC"><input type="checkbox" id="txpHy" ${s.hyphenate?'checked':''}> Hyphenate words that are too long for the box</label>
   <details id="txpF" ${fonts?'open':''}><summary>Add fonts</summary><div class="adjV"><input type="text" id="txpG" placeholder="Google Fonts name, e.g. Pacifico" style="flex:1;min-width:0"><button class="btn" id="txpGa">Add</button></div><div class="adjV"><button class="btn" id="txpU">Font file…</button>${window.queryLocalFonts?'<button class="btn" id="txpL">Fonts on this computer…</button>':''}<input type="file" id="txpUf" accept=".ttf,.otf,.woff,.woff2" hidden></div></details></div></div>`;
  const q=(z)=>panel.querySelector(z);window.SupAdjust.dragHead(panel,q('.adjHd'),LSK);q('[data-a=x]').onclick=closePanel;
  panel.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{style({[b.dataset.t]:!now()[b.dataset.t]});drawPanel()});
  panel.querySelectorAll('input[type=number][data-k]').forEach(i=>i.onchange=()=>{const v=clamp(+i.value||0,+i.min,+i.max),k=i.dataset.k;i.value=v;if((k==='scaleX'||k==='scaleY')&&!v)return;style({[k]:v})});
  panel.querySelectorAll('input[type=color][data-k]').forEach(i=>{i.oninput=()=>style({[i.dataset.k]:i.value},true);i.onchange=()=>style({[i.dataset.k]:i.value})});
  q('#txpBg').onchange=(e)=>{style({bg:e.target.checked?q('[data-k=bg]').value:null});drawPanel()};q('#txpHy').onchange=(e)=>style({hyphenate:e.target.checked});
  const added=(ok,stack)=>{if(!ok)return;forget();if(stack)style({font:stack});try{UI().buildOptions()}catch(e){}};
  q('#txpGa').onclick=async()=>{const v=q('#txpG').value.trim().replace(/\s+/g,' ');added(await UI().loadGoogleFont(v),"'"+v+"', sans-serif")};q('#txpG').onkeydown=(e)=>{if(e.key==='Enter')q('#txpGa').click()};
  q('#txpU').onclick=()=>q('#txpUf').click();q('#txpUf').onchange=async(e)=>{const f=e.target.files[0];e.target.value='';if(f)added(await UI().uploadFontFile(f),UI().lastFont&&UI().lastFont())};
  if(q('#txpL'))q('#txpL').onclick=async()=>{try{const l=await window.queryLocalFonts(),fam=[...new Set(l.map(f=>f.family))];if(!fam.length)throw 0;const c=UI().addLocalFonts(fam);toast(c+' fonts from this computer are in the font list now');added(true)}catch(e){toast('The browser didn’t give access to the fonts on this computer')}};
}

/* ================= wiring ================= */
const css=document.createElement('style');
css.textContent=`.txG{display:inline-flex;gap:1px;align-items:center}.txT{min-width:28px;padding:5px 6px!important}.txT svg{margin:0!important}.txT.on{background:var(--sel,#2b3f73)!important;border-color:var(--acc,#3d7bff)!important}.txT:disabled{opacity:.35}.txOk{color:#6fd08c}
.txB{display:flex;gap:2px}.txC{display:grid;grid-template-columns:1fr 1fr;gap:6px 14px}#txPanel .txC .adjR{grid-template-columns:1fr 58px}#txPanel .txC input{width:58px}#txPanel input[type=color]{width:30px;height:23px;padding:1px;background:var(--panel2,#141519);border:1px solid var(--line2,#3a3b42)}#txPanel details summary{cursor:pointer;color:var(--dim,#a5a5b0)}#txPanel input[type=text]{height:24px;background:var(--panel2,#141519);color:inherit;border:1px solid var(--line2,#3a3b42);padding:0 6px}`;
document.head.appendChild(css);
function boot(){
  if(!UI()||!C()||!X()||!ov()){setTimeout(boot,60);return}
  window.SupToolExt=Object.assign(window.SupToolExt||{},{text:tool});(window.SupOverlayHooks=window.SupOverlayHooks||[]).push(overlay);
  // a click anywhere else (menus, layers, another tool) finishes the text first, then does what it does
  window.addEventListener('pointerdown',(e)=>{if(!ed)return;const t=e.target;if(!t||!t.closest)return;if(t===ov()||t.closest('#toolOptionsEl,#txPanel,#twPanel,#supType,.supTip'))return;finish(false,!t.closest('#viewPortEl'))},true);
  window.addEventListener('blur',()=>{if(ed)caretMoved()});window.addEventListener('focus',()=>{if(ed&&document.activeElement===document.body)focus()});
  // keys pressed while the field lost the focus (after the options bar) still go to the text
  window.addEventListener('keydown',(e)=>{if(!ed||document.activeElement===ta)return;const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName||''))return;if($('#modalBackEl').classList.contains('show')){finish();return}focus();onKey(e)},true);
  setInterval(()=>{if(ed&&(S().tool!=='text'||C().findItem(ed.L.id)!==ed.L))finish()},250);
  ov().addEventListener('mousedown',(e)=>{if(S().tool==='text')e.preventDefault()}); // the page must not take the focus away from the text
  ov().addEventListener('dblclick',(e)=>{if(S().tool!=='move'&&S().tool!=='transform')return;const r=ov().getBoundingClientRect(),p={x:(e.clientX-r.left)/r.width*S().docW,y:(e.clientY-r.top)/r.height*S().docH},L=hitText(p);if(L&&!(window.SupXForm&&window.SupXForm.isActive())){e.stopImmediatePropagation();edit(L)}},true);
  try{document.fonts.addEventListener('loadingdone',()=>{forget();if(ed)redraw()})}catch(e){}
}
window.SupText={recolor,settle,moveTo,keep(){if(ed)mark(null)},refocus(){if(ed)focus()},selectAll(){if(ed)setSel(0,ed.o.str.length)},picture(o){return render(o,0,0,layout(o)).c},
 size(o){const l=layout(Object.assign({},o,{boxW:0}),ed?ed.R:undefined);return [l.x1-l.x0,l.bottom-l.top]},linePoints(L){const o=norm(L.textSpec),M=X().mul(X().placeOf(L),X().mul([1,0,0,1,o.x,o.y],linM(o)));return TW().points(o).map(p=>pt(M,p[0],p[1]))},
 glyphs,affine,mapLayer,norm,layout,place,redrawLayer,begin,edit,create,add,paste,finish,active,style,now,optHTML,optWire,openPanel,closePanel,panelOpen:()=>!!panel,runsOf,tool,setSel,state:()=>ed&&{str:ed.o.str,a:ed.a,b:ed.b,o:ed.o,runs:ed.R,lines:ed.l.lines.map(q=>ed.o.str.slice(q.i0,q.i1))},forget};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
})();
