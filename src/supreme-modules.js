/* Supreme modules — three ways to extend the editor.
   1. Modifier stack (non-destructive): each layer can carry L.mods = [{id,type,on,p}], applied
      at draw time in order. The pixels underneath never change, so you can reorder, tweak,
      hide or remove any modifier later, or "Apply" to bake them in. Built-ins: drop shadow,
      long shadow, 3D extrude, outline, glow, blur, motion blur, mirror, repeat, colour adjust,
      tint, pixelate, wave, posterize, grain, fade, round off.
   2. Plugin modules: small JavaScript add-ons (yours, the bundled examples, or ones Claude
      writes for you) that add menu commands, filters and modifiers through a simple API.
   3. Workspaces: saved panel layouts + tool + timeline state (Essentials, Painting, Photo,
      Animation, Vector, 3D, or your own).
   Exposes window.SupMods, window.SupModules, window.SupWorkspaces. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const ico=(n)=>{try{return window.ico(n)}catch(e){return ''}};
const esc=(s)=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const mk=(w,h)=>{try{return C().mkCanvas(Math.max(1,Math.round(w)),Math.max(1,Math.round(h)))}catch(e){const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c}};
const rad=(d)=>d*Math.PI/180;

/* ================= modifier stack ================= */
const HAS_FILTER=(()=>{try{const c=document.createElement('canvas').getContext('2d');c.filter='blur(2px)';return c.filter==='blur(2px)'}catch(e){return false}})();
// alpha silhouette tinted with a colour
function silhouette(src,color){const c=mk(src.width,src.height),g=c.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='source-in';g.fillStyle=color;g.fillRect(0,0,c.width,c.height);return c}
function blurCanvas(src,r){
  r=Math.max(0,+r||0);if(r<0.5)return src;
  const pad=Math.ceil(r*2.2),c=mk(src.width+pad*2,src.height+pad*2),g=c.getContext('2d');
  if(HAS_FILTER){g.filter=`blur(${r}px)`;g.drawImage(src,pad,pad);g.filter='none';c._pad=pad;return c}
  g.drawImage(src,pad,pad);boxBlur(c,Math.max(1,Math.round(r/1.6)));c._pad=pad;return c;
}
function boxBlur(c,r){ // three box passes ≈ gaussian (fallback when canvas filters are missing)
  const g=c.getContext('2d',{willReadFrequently:true}),w=c.width,h=c.height,id=g.getImageData(0,0,w,h),a=id.data,b=new Uint8ClampedArray(a.length);
  const pass=(src,dst,horiz)=>{const n=horiz?w:h,m=horiz?h:w;for(let j=0;j<m;j++){let s=[0,0,0,0];const idx=(i)=>horiz?((j*w+i)*4):((i*w+j)*4);for(let i=-r;i<=r;i++){const k=idx(Math.max(0,Math.min(n-1,i)));for(let q=0;q<4;q++)s[q]+=src[k+q]}
    for(let i=0;i<n;i++){const o=idx(i);for(let q=0;q<4;q++)dst[o+q]=s[q]/(2*r+1);const add=idx(Math.min(n-1,i+r+1)),rem=idx(Math.max(0,i-r));for(let q=0;q<4;q++)s[q]+=src[add+q]-src[rem+q]}}};
  for(let k=0;k<3;k++){pass(a,b,true);pass(b,a,false)}g.putImageData(id,0,0);
}
function pixels(src,fn){const c=mk(src.width,src.height),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0);const id=g.getImageData(0,0,c.width,c.height);fn(id.data,c.width,c.height);g.putImageData(id,0,0);return c}
const res=(c,dx,dy)=>({c,dx:dx||0,dy:dy||0});
const MODS={
  shadow:{name:'Drop shadow',icon:'sun',p:{color:['color','#000000'],opacity:['Opacity',0,100,1,55],angle:['Angle',-180,180,1,120],distance:['Distance',0,200,1,14],blur:['Softness',0,80,1,12]},
    apply(src,p){const a=rad(p.angle),dx=-Math.cos(a)*p.distance,dy=Math.sin(a)*p.distance;const sh=blurCanvas(silhouette(src,p.color),p.blur),pad=sh._pad||0;
      const x0=Math.min(0,dx-pad),y0=Math.min(0,dy-pad),x1=Math.max(src.width,dx-pad+sh.width),y1=Math.max(src.height,dy-pad+sh.height),c=mk(x1-x0,y1-y0),g=c.getContext('2d');
      g.globalAlpha=p.opacity/100;g.drawImage(sh,dx-pad-x0,dy-pad-y0);g.globalAlpha=1;g.drawImage(src,-x0,-y0);return res(c,x0,y0)}},
  longshadow:{name:'Long shadow',icon:'move-3d',p:{color:['color','#000000'],opacity:['Opacity',0,100,1,35],angle:['Angle',-180,180,1,45],length:['Length',0,600,1,120]},
    apply(src,p){const a=rad(p.angle),ux=Math.cos(a),uy=Math.sin(a),L=p.length,x0=Math.min(0,ux*L),y0=Math.min(0,uy*L),c=mk(src.width+Math.abs(ux*L),src.height+Math.abs(uy*L)),g=c.getContext('2d'),sil=silhouette(src,p.color);
      const sh=mk(c.width,c.height),sg=sh.getContext('2d');const steps=Math.min(400,Math.ceil(L));for(let i=steps;i>=1;i--)sg.drawImage(sil,-x0+ux*L*i/steps,-y0+uy*L*i/steps);
      g.globalAlpha=p.opacity/100;g.drawImage(sh,0,0);g.globalAlpha=1;g.drawImage(src,-x0,-y0);return res(c,x0,y0)}},
  extrude:{name:'3D extrude',icon:'cuboid',p:{depth:['Depth',0,200,1,24],angle:['Angle',-180,180,1,45],shade:['Side darkness',0,100,1,45],color:['color','#000000']},
    apply(src,p){const a=rad(p.angle),ux=Math.cos(a),uy=Math.sin(a),D=p.depth,x0=Math.min(0,ux*D),y0=Math.min(0,uy*D),c=mk(src.width+Math.abs(ux*D),src.height+Math.abs(uy*D)),g=c.getContext('2d');
      const side=mk(src.width,src.height),sg=side.getContext('2d');sg.drawImage(src,0,0);sg.globalCompositeOperation='source-atop';sg.globalAlpha=p.shade/100;sg.fillStyle=p.color;sg.fillRect(0,0,side.width,side.height);
      const steps=Math.min(300,Math.ceil(D));for(let i=steps;i>=1;i--)g.drawImage(side,-x0+ux*D*i/steps,-y0+uy*D*i/steps);g.drawImage(src,-x0,-y0);return res(c,x0,y0)}},
  outline:{name:'Outline',icon:'circle-dashed',p:{color:['color','#ffffff'],width:['Width',1,60,1,6],opacity:['Opacity',0,100,1,100]},
    apply(src,p){const w=Math.round(p.width),c=mk(src.width+w*2,src.height+w*2),g=c.getContext('2d'),sil=silhouette(src,p.color),o=mk(c.width,c.height),og=o.getContext('2d');
      const n=Math.max(12,Math.round(w*4));for(let i=0;i<n;i++){const a=i/n*Math.PI*2;og.drawImage(sil,w+Math.cos(a)*w,w+Math.sin(a)*w)}og.drawImage(sil,w,w);
      g.globalAlpha=p.opacity/100;g.drawImage(o,0,0);g.globalAlpha=1;g.drawImage(src,w,w);return res(c,-w,-w)}},
  glow:{name:'Glow',icon:'sparkles',p:{color:['color','#ffd23f'],size:['Size',1,120,1,20],opacity:['Strength',0,100,1,80]},
    apply(src,p){const sh=blurCanvas(silhouette(src,p.color),p.size),pad=sh._pad||0,c=mk(sh.width,sh.height),g=c.getContext('2d');g.globalAlpha=p.opacity/100;g.drawImage(sh,0,0);g.drawImage(sh,0,0);g.globalAlpha=1;g.drawImage(src,pad,pad);return res(c,-pad,-pad)}},
  blur:{name:'Blur',icon:'droplet',p:{radius:['Radius',0,80,0.5,6]},apply(src,p){const b=blurCanvas(src,p.radius),pad=b._pad||0;return res(b,-pad,-pad)}},
  motion:{name:'Motion blur',icon:'activity',p:{angle:['Angle',-180,180,1,0],distance:['Distance',0,200,1,30]},
    apply(src,p){const a=rad(p.angle),ux=Math.cos(a)*p.distance/2,uy=Math.sin(a)*p.distance/2,px=Math.ceil(Math.abs(ux)),py=Math.ceil(Math.abs(uy)),c=mk(src.width+px*2,src.height+py*2),g=c.getContext('2d'),n=Math.max(2,Math.min(60,Math.round(p.distance)));
      g.globalAlpha=1/n*1.6;for(let i=0;i<n;i++){const t=i/(n-1)*2-1;g.drawImage(src,px+ux*t,py+uy*t)}g.globalAlpha=1;return res(c,-px,-py)}},
  mirror:{name:'Mirror',icon:'flip-horizontal-2',p:{axis:['select','right',['right','left','down','up','four']],gap:['Gap',-200,200,1,0]},
    apply(src,p){const w=src.width,h=src.height,G=p.gap,ax=p.axis;
      if(ax==='four'){const c=mk(w*2+G,h*2+G),g=c.getContext('2d');g.drawImage(src,0,0);g.save();g.translate(w*2+G,0);g.scale(-1,1);g.drawImage(src,0,0);g.restore();g.save();g.translate(0,h*2+G);g.scale(1,-1);g.drawImage(src,0,0);g.restore();g.save();g.translate(w*2+G,h*2+G);g.scale(-1,-1);g.drawImage(src,0,0);g.restore();return res(c,0,0)}
      const hor=ax==='right'||ax==='left',c=mk(hor?w*2+G:w,hor?h:h*2+G),g=c.getContext('2d'),flip=(x,y,sx,sy)=>{g.save();g.translate(x,y);g.scale(sx,sy);g.drawImage(src,0,0);g.restore()};
      if(ax==='right'){g.drawImage(src,0,0);flip(w*2+G,0,-1,1);return res(c,0,0)}if(ax==='left'){g.drawImage(src,w+G,0);flip(w,0,-1,1);return res(c,-(w+G),0)}
      if(ax==='down'){g.drawImage(src,0,0);flip(0,h*2+G,1,-1);return res(c,0,0)}g.drawImage(src,0,h+G);flip(0,h,1,-1);return res(c,0,-(h+G))}},
  repeat:{name:'Repeat',icon:'copy',p:{count:['Copies',2,40,1,4],dx:['Step X',-400,400,1,60],dy:['Step Y',-400,400,1,0],turn:['Turn°',-180,180,1,0],scale:['Scale %',50,150,1,100],fade:['Fade %',0,100,1,0]},
    apply(src,p){const n=Math.round(p.count),w=src.width,h=src.height,pts=[];for(let i=0;i<n;i++){const s=Math.pow(p.scale/100,i);pts.push({x:p.dx*i,y:p.dy*i,s,r:rad(p.turn*i)})}
      const R=Math.hypot(w,h)/2;let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;for(const q of pts){const r=R*q.s;x0=Math.min(x0,q.x+w/2-r);y0=Math.min(y0,q.y+h/2-r);x1=Math.max(x1,q.x+w/2+r);y1=Math.max(y1,q.y+h/2+r)}
      const c=mk(x1-x0,y1-y0),g=c.getContext('2d');for(let i=n-1;i>=0;i--){const q=pts[i];g.save();g.globalAlpha=Math.max(0,1-p.fade/100*i/Math.max(1,n-1));g.translate(q.x+w/2-x0,q.y+h/2-y0);g.rotate(q.r);g.scale(q.s,q.s);g.drawImage(src,-w/2,-h/2);g.restore()}
      return res(c,x0,y0)}},
  adjust:{name:'Colour adjust',icon:'sliders-horizontal',p:{hue:['Hue',-180,180,1,0],sat:['Saturation',0,300,1,100],bri:['Brightness',0,300,1,100],con:['Contrast',0,300,1,100]},
    apply(src,p){if(HAS_FILTER){const c=mk(src.width,src.height),g=c.getContext('2d');g.filter=`hue-rotate(${p.hue}deg) saturate(${p.sat}%) brightness(${p.bri}%) contrast(${p.con}%)`;g.drawImage(src,0,0);return res(c)}
      return res(pixels(src,(d)=>{const b=p.bri/100,k=p.con/100,sa=p.sat/100;for(let i=0;i<d.length;i+=4){let r=d[i]*b,gg=d[i+1]*b,bb=d[i+2]*b;const l=0.299*r+0.587*gg+0.114*bb;r=l+(r-l)*sa;gg=l+(gg-l)*sa;bb=l+(bb-l)*sa;d[i]=(r-128)*k+128;d[i+1]=(gg-128)*k+128;d[i+2]=(bb-128)*k+128}}))}},
  tint:{name:'Tint',icon:'palette',p:{color:['color','#ff3b8d'],amount:['Amount',0,100,1,50]},apply(src,p){const c=mk(src.width,src.height),g=c.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='source-atop';g.globalAlpha=p.amount/100;g.fillStyle=p.color;g.fillRect(0,0,c.width,c.height);return res(c)}},
  pixelate:{name:'Pixelate',icon:'grid-3x3',p:{size:['Block size',2,80,1,10]},apply(src,p){const s=Math.max(2,Math.round(p.size)),t=mk(Math.ceil(src.width/s),Math.ceil(src.height/s));t.getContext('2d').drawImage(src,0,0,t.width,t.height);const c=mk(src.width,src.height),g=c.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(t,0,0,t.width*s,t.height*s);return res(c)}},
  wave:{name:'Wave',icon:'activity',p:{amp:['Height',0,100,1,12],len:['Wavelength',4,600,1,80],axis:['select','horizontal',['horizontal','vertical']],phase:['Phase',0,360,1,0]},
    apply(src,p){const A=Math.round(p.amp),hor=p.axis==='horizontal',c=mk(src.width+(hor?0:A*2),src.height+(hor?A*2:0)),g=c.getContext('2d'),ph=rad(p.phase);
      if(hor){for(let x=0;x<src.width;x+=2)g.drawImage(src,x,0,2,src.height,x,A+Math.sin(x/p.len*Math.PI*2+ph)*A,2,src.height);return res(c,0,-A)}
      for(let y=0;y<src.height;y+=2)g.drawImage(src,0,y,src.width,2,A+Math.sin(y/p.len*Math.PI*2+ph)*A,y,src.width,2);return res(c,-A,0)}},
  posterize:{name:'Posterize',icon:'layers-3',p:{levels:['Levels',2,16,1,4]},apply(src,p){const n=Math.max(2,Math.round(p.levels)),st=255/(n-1);return res(pixels(src,(d)=>{for(let i=0;i<d.length;i+=4){d[i]=Math.round(d[i]/st)*st;d[i+1]=Math.round(d[i+1]/st)*st;d[i+2]=Math.round(d[i+2]/st)*st}}))}},
  grain:{name:'Grain',icon:'sparkles',p:{amount:['Amount',0,100,1,25],mono:['check',true]},apply(src,p){const a=p.amount*1.2;let seed=7;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647-0.5};return res(pixels(src,(d)=>{for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const n=rnd()*a;if(p.mono){d[i]+=n;d[i+1]+=n;d[i+2]+=n}else{d[i]+=n;d[i+1]+=rnd()*a;d[i+2]+=rnd()*a}}}))}},
  fade:{name:'Fade out',icon:'blend',p:{dir:['select','down',['down','up','right','left','edges']],start:['Start %',0,100,1,40]},
    apply(src,p){const c=mk(src.width,src.height),g=c.getContext('2d');g.drawImage(src,0,0);g.globalCompositeOperation='destination-in';const w=c.width,h=c.height,s=p.start/100;let gr;
      if(p.dir==='edges'){gr=g.createRadialGradient(w/2,h/2,Math.min(w,h)/2*s,w/2,h/2,Math.max(w,h)/2)}else{const v={down:[0,0,0,h],up:[0,h,0,0],right:[0,0,w,0],left:[w,0,0,0]}[p.dir];gr=g.createLinearGradient(...v)}
      gr.addColorStop(0,'#000');gr.addColorStop(Math.min(0.999,s),'#000');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);return res(c)}},
  roundoff:{name:'Soften edges',icon:'circle',p:{radius:['Radius',1,40,1,4]},apply(src,p){// blur the alpha, then sharpen it back: rounds corners and smooths jaggies
    const b=blurCanvas(src,p.radius),pad=b._pad||0;const c=pixels(b,(d)=>{for(let i=3;i<d.length;i+=4)d[i]=Math.max(0,Math.min(255,(d[i]-128)*3+128))});
    const o=mk(c.width,c.height),g=o.getContext('2d');g.drawImage(c,0,0);g.globalCompositeOperation='source-in';g.drawImage(blurCanvas(src,0.1),0,0);return res(c,-pad,-pad)}},
};
// values from files are clamped to the same range the sliders allow
function cleanP(type,p){const sp=(MODS[type]||{}).p||{},out=defaults(type);if(!p||typeof p!=='object')return out;for(const k of Object.keys(sp)){if(!(k in p))continue;const s=sp[k],v=p[k];if(s[0]==='color')out[k]=/^#[0-9a-f]{3,8}$/i.test(String(v))?String(v):out[k];else if(s[0]==='check')out[k]=!!v;else if(s[0]==='select')out[k]=String(v);else if(typeof s[1]==='number'){const n=+v;out[k]=Number.isFinite(n)?Math.max(s[1],Math.min(s[2],n)):out[k]}else out[k]=v}return out}
function defaults(type){const d={},sp=(MODS[type]||{}).p||{};for(const k in sp){const s=sp[k];d[k]=s[0]==='color'?s[1]:s[0]==='select'?s[1]:s[0]==='check'?s[1]:s[4]}return d}
let ver=0;
const active=(L)=>!!(L&&Array.isArray(L.mods)&&L.mods.some(m=>m&&m.on!==false&&Object.prototype.hasOwnProperty.call(MODS,m.type)));
/* The stack is worked out step by step, and every step's picture is remembered under everything it depends on, so changing the
   last entry does not run the ones before it again. Steps in the middle are dropped when the pictures get big. */
const results=new Map(),BIG=24e6;let quality={id:'',q:1}; // below 1 while a slider moves: the heavy filters of that layer work on a smaller copy
const BLENDS=new Set(['multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity','lighter']);
const sigOf=(m)=>m.type+JSON.stringify([m.p||0,m.op==null?100:m.op,m.bl||'',m.e||0,m.s||0]);
function mix(a,b,op,bl){ // b over a: a plain cross-fade, or b blended onto a
  const x0=Math.min(a.dx,b.dx),y0=Math.min(a.dy,b.dy),x1=Math.max(a.dx+a.c.width,b.dx+b.c.width),y1=Math.max(a.dy+a.c.height,b.dy+b.c.height),c=mk(x1-x0,y1-y0),g=c.getContext('2d');
  if(bl){g.drawImage(a.c,a.dx-x0,a.dy-y0);g.globalCompositeOperation=bl;g.globalAlpha=op}else{g.globalAlpha=1-op;g.drawImage(a.c,a.dx-x0,a.dy-y0);g.globalCompositeOperation='lighter';g.globalAlpha=op}
  g.drawImage(b.c,b.dx-x0,b.dy-y0);return res(c,x0,y0)}
function step(m,cur,L){try{
    const D=MODS[m.type],p=D._mod?Object.assign(defaults(m.type),m.p||{}):cleanP(m.type,m.p),r=D.apply(cur.c,p,{m,L,q:quality.id===L.id?quality.q:1});if(!r||!r.c)return cur;
    const o=res(r.c,cur.dx+(r.dx||0),cur.dy+(r.dy||0)),op=m.op==null?1:Math.max(0,Math.min(1,+m.op/100)),bl=BLENDS.has(m.bl)?m.bl:'';return op<1||bl?mix(cur,o,op,bl):o;
  }catch(e){console.warn('modifier',m.type,e);return cur}}
/* the filter mask: white shows the filtered picture, black the untouched one */
function masked(L,cur){const f=L._fd||[0,0],a=res(L.canvas,0,0),x0=Math.min(0,cur.dx),y0=Math.min(0,cur.dy),x1=Math.max(L.canvas.width,cur.dx+cur.c.width),y1=Math.max(L.canvas.height,cur.dy+cur.c.height),M=C().fmAlpha(L);
  const c=mk(x1-x0,y1-y0),g=c.getContext('2d'),t=mk(c.width,c.height),h=t.getContext('2d');g.drawImage(cur.c,cur.dx-x0,cur.dy-y0);g.globalCompositeOperation='destination-in';C().onPic(g,M,L,x0,y0,f[0],f[1]);
  h.drawImage(a.c,-x0,-y0);h.globalCompositeOperation='destination-out';C().onPic(h,M,L,x0,y0,f[0],f[1]);g.globalCompositeOperation='lighter';g.drawImage(t,0,0);return res(c,x0,y0)}
/* While a brush stroke is being drawn on a layer whose filters take long, the filtered picture stays and the stroke is shown on top of it;
   the filters run again when the stroke is done. */
function draft(h,st){const D=h.dr&&h.dr.st===st?h.dr:(h.dr={st,b:h.last,c:C().cloneCanvas(h.last.c)}),b=D.b,B=st.all;if(!B)return b;
  const g=D.c.getContext('2d'),x=B[0]-b.dx-2,y=B[1]-b.dy-2,w=B[2]-B[0]+4,z=B[3]-B[1]+4;g.save();g.beginPath();g.rect(x,y,w,z);g.clip();g.clearRect(x,y,w,z);g.drawImage(b.c,0,0);
  let s=st.buf;if(st.src||st.sel){s=mk(st.buf.width,st.buf.height);const q=s.getContext('2d');q.drawImage(st.buf,0,0);if(st.src){q.globalCompositeOperation='source-in';q.drawImage(st.src.c,st.src.dx,st.src.dy)}if(st.sel){q.globalCompositeOperation='destination-in';q.drawImage(st.sel,-st.ox,-st.oy)}}
  g.globalCompositeOperation=st.opts.eraser?'destination-out':'source-over';g.globalAlpha=Math.max(0,Math.min(1,st.opts.opacity/100));g.drawImage(s,-b.dx,-b.dy);g.restore();return res(D.c,b.dx,b.dy)}
function apply(L){
  if(!active(L))return null;
  const src=L.canvas;let h=results.get(L.id);if(h)results.delete(L.id);else h={steps:[],last:null,cost:0};results.set(L.id,h);if(results.size>60)results.delete(results.keys().next().value);
  const T=window.SupTools,d=T&&T._drawing&&T._drawing(),st=d&&d.st;if(st&&!st.t.isMask&&st.t.layer===L&&h.last&&h.cost>24&&st.cv===src)return draft(h,st);h.dr=null;
  const low=quality.id===L.id&&quality.q<1,on=L.mods.slice(0,24).filter(m=>m&&m.on!==false&&Object.prototype.hasOwnProperty.call(MODS,m.type)),keys=[];let k=ver+'|'+C().verOf(src);for(const m of on){k+='|'+sigOf(m)+(low&&MODS[m.type].heavy?'~':'');keys.push(k)}
  let i=on.length-1;while(i>=0&&!(h.steps[i]&&h.steps[i].k===keys[i]))i--;
  let cur=i>=0?h.steps[i].r:res(src,0,0);const from=i+1;h.steps.length=Math.min(h.steps.length,on.length);
  for(let j=from;j<on.length;j++){const t=performance.now();cur=step(on[j],cur,L);h.steps[j]={k:keys[j],r:cur,ms:performance.now()-t}}
  if(from<on.length){h.cost=0;for(const s of h.steps)if(s)h.cost+=s.ms;if(on.length*src.width*src.height>BIG)for(let j=0;j<on.length-1;j++)if(j!==from-1)h.steps[j]=undefined}
  if(L.fmask&&!L.fmOff){const f=L._fd||[0,0],mk2=k+'#'+C().verOf(L.fmask)+','+((L.x||0)-f[0])+','+((L.y||0)-f[1])+','+(+L.rot||0);if(!h.m||h.m.k!==mk2)h.m={k:mk2,r:masked(L,cur)};cur=h.m.r}else h.m=null;
  h.last=cur;return cur;
}
function bump(){ver++}
function addMod(type,L){
  L=L||C().getActive();if(!L||L.type==='group'){toast('Pick a picture layer first');return}
  if(!MODS[type])return;if(MODS[type].live){const p=MODS[type].adj?window.SupAdjust.clean({k:MODS[type].adj,p:null}).p:defaults(type);window.SupFilters.add(L,type,p);openIds.add(L.mods[L.mods.length-1].id);refreshPanel();return}
  L.mods=(L.mods||[]).concat([{id:'m'+Math.random().toString(36).slice(2,7),type,on:true,p:defaults(type)}]);
  openIds.add(L.mods[L.mods.length-1].id);changed(L,'Add '+MODS[type].name);refreshPanel();
}
function changed(L,label){try{C().invalidateFlat();C().render()}catch(e){}if(label)C().pushHistory(label);try{window.refreshLayersUI()}catch(e){}}
function bake(L){
  L=L||C().getActive();if(!active(L))return toast('No modifiers to apply');
  const r=apply(L);if(L.rot){const M=window.SupLayerXf.placeOf(L),q=C().mapPt(M,r.dx+r.c.width/2,r.dy+r.c.height/2);L.x=q[0]-r.c.width/2;L.y=q[1]-r.c.height/2}else{L.x=(+L.x||0)+r.dx;L.y=(+L.y||0)+r.dy}
  L.canvas=C().cloneCanvas(r.c);L.smart=null;L.sym=null;L.frame=null;L.mods=[];L.fmask=undefined;L.fmOff=undefined;if(S().paintingTarget==='fmask')S().paintingTarget='layer';C().toPixels(L,true);L.pristine=null;changed(L,'Apply modifiers');refreshPanel();toast('Modifiers applied to the pixels');
}
let modClip=null;
/* ---------- inspector panel ---------- */
const openIds=new Set();
function refreshPanel(){try{UI().refreshInspector()}catch(e){}}
function addList(){const o=(k)=>`<option value="${k}">${esc(MODS[k].name)}</option>`,K=Object.keys(MODS),g=(l,a)=>a.length?`<optgroup label="${l}">${a.map(o).join('')}</optgroup>`:'';return g('Modifiers',K.filter(k=>!MODS[k].live))+g('Filters',K.filter(k=>/^f\./.test(k)))+g('Adjustments',K.filter(k=>/^a\./.test(k)))}
function panelHTML(L){
  if(!L||L.type==='group')return '';
  const mods=L.mods||[];
  let h=`<div class="inspSec modHead">Modifier stack <span>${mods.length?mods.length+' · bottom runs last':''}</span></div>`;
  h+=`<div class="modAdd"><select id="modAddSel" aria-label="Add a modifier"><option value="">${'+ Add modifier…'}</option>${addList()}</select></div>`;
  mods.forEach((m,i)=>{const D=MODS[m.type];if(!D){h+=`<div class="modCard missing">Unknown modifier “${esc(m.type)}” (from a module that isn’t on) <button class="iconBtn" data-mdel="${i}">${ico('trash-2')}</button></div>`;return}
    const open=openIds.has(m.id),p=Object.assign(defaults(m.type),m.p||{});
    h+=`<div class="modCard${m.on===false?' off':''}" data-mi="${i}"><div class="modTop"><input type="checkbox" data-mon="${i}" ${m.on!==false?'checked':''} title="On / off"><button class="modName" data-mopen="${i}">${ico(D.icon||'sparkles')}<span>${esc(D.name)}</span>${ico(open?'chevron-down':'chevron-right')}</button>
      <button class="modI" data-mup="${i}" title="Move up" ${i?'':'disabled'}>${ico('arrow-up')}</button><button class="modI" data-mdn="${i}" title="Move down" ${i<mods.length-1?'':'disabled'}>${ico('arrow-down')}</button><button class="modI" data-mdup="${i}" title="Duplicate">${ico('copy')}</button><button class="modI" data-mdel="${i}" title="Remove">${ico('trash-2')}</button></div>`;
    if(open){h+='<div class="modBody">';for(const k in D.p){const s=D.p[k],v=p[k];
      if(s[0]==='color')h+=`<label class="modRow"><span>${esc(s[2]||'Colour')}</span><input type="color" data-mp="${i}" data-k="${k}" value="${v}"></label>`;
      else if(s[0]==='select')h+=`<label class="modRow"><span>${esc(s[3]||(k==='axis'||k==='dir'?'Direction':k))}</span><select data-mp="${i}" data-k="${k}">${s[2].map((o,z)=>`<option value="${esc(o)}" ${o===v?'selected':''}>${esc(s[4]?s[4][z]:o)}</option>`).join('')}</select></label>`;
      else if(s[0]==='check')h+=`<label class="modRow"><span>${esc(s[2]||'Mono')}</span><input type="checkbox" data-mp="${i}" data-k="${k}" ${v?'checked':''}></label>`;
      else h+=`<label class="modRow"><span>${esc(s[0])}</span><input type="range" min="${s[1]}" max="${s[2]}" step="${s[3]}" value="${v}" data-mp="${i}" data-k="${k}"><output>${v}</output></label>`}
      if(D.adj&&D.adj!=='invert')h+=`<button class="iconBtn" data-medit="${i}">${ico('sliders-horizontal')}<span>Settings…</span></button>`;
      h+=`<label class="modRow"><span>Opacity</span><input type="range" min="0" max="100" value="${m.op==null?100:+m.op||0}" data-mop="${i}"><output>${m.op==null?100:+m.op||0}</output></label></div>`}
    h+='</div>'});
  if(mods.length)h+=`<div class="modFoot"><button class="iconBtn" id="modBake" title="Bake the stack into the layer’s pixels">${ico('check')}<span>Apply</span></button><button class="iconBtn" id="modCopy" title="Copy this stack">${ico('copy')}<span>Copy</span></button>${modClip?`<button class="iconBtn" id="modPaste" title="Paste a copied stack onto this layer">${ico('clipboard-paste')}<span>Paste</span></button>`:''}<button class="iconBtn" id="modClear">${ico('x')}<span>Clear</span></button></div>`;
  else if(modClip)h+=`<div class="modFoot"><button class="iconBtn" id="modPaste">${ico('clipboard-paste')}<span>Paste stack</span></button></div>`;
  return h;
}
let full=0;const costOf=(L)=>(results.get(L.id)||{}).cost||0;
function wirePanel(host,L){
  if(!L||!host)return;const q=(s)=>host.querySelector(s);
  const sel=q('#modAddSel');if(sel)sel.onchange=()=>{if(sel.value)addMod(sel.value,L)};
  host.querySelectorAll('[data-mon]').forEach(b=>b.onchange=()=>{L.mods[+b.dataset.mon].on=b.checked;changed(L,'Toggle modifier');refreshPanel()});
  host.querySelectorAll('[data-mopen]').forEach(b=>b.onclick=()=>{const id=L.mods[+b.dataset.mopen].id;openIds.has(id)?openIds.delete(id):openIds.add(id);refreshPanel()});
  const mv=(i,j)=>{const a=L.mods;[a[i],a[j]]=[a[j],a[i]];changed(L,'Reorder modifiers');refreshPanel()};
  host.querySelectorAll('[data-mup]').forEach(b=>b.onclick=()=>mv(+b.dataset.mup,+b.dataset.mup-1));
  host.querySelectorAll('[data-mdn]').forEach(b=>b.onclick=()=>mv(+b.dataset.mdn,+b.dataset.mdn+1));
  host.querySelectorAll('[data-mdup]').forEach(b=>b.onclick=()=>{const i=+b.dataset.mdup,m=JSON.parse(JSON.stringify(L.mods[i]));m.id='m'+Math.random().toString(36).slice(2,7);L.mods.splice(i+1,0,m);changed(L,'Duplicate modifier');refreshPanel()});
  host.querySelectorAll('[data-mdel]').forEach(b=>b.onclick=()=>{L.mods.splice(+b.dataset.mdel,1);changed(L,'Remove modifier');refreshPanel()});
  host.querySelectorAll('[data-mp]').forEach(inp=>{const i=+inp.dataset.mp,k=inp.dataset.k;
    const val=()=>inp.type==='checkbox'?inp.checked:inp.type==='range'?+inp.value:inp.value;
    const live=()=>{L.mods[i].p=Object.assign(defaults(L.mods[i].type),L.mods[i].p||{},{[k]:val()});const o=inp.parentNode.querySelector('output');if(o)o.textContent=inp.value;if(costOf(L)>90&&inp.type==='range'){quality={id:L.id,q:.3};clearTimeout(full);full=setTimeout(()=>C().render(),260)}try{C().render()}catch(e){}quality={id:'',q:1}};
    if(inp.type==='range'){inp.oninput=live;inp.onchange=()=>{live();C().pushHistory('Modifier')}}else{inp.oninput=live;inp.onchange=()=>{live();C().pushHistory('Modifier')}}});
  host.querySelectorAll('[data-medit]').forEach(b=>b.onclick=()=>window.SupFilters.edit(L,L.mods[+b.dataset.medit]));
  host.querySelectorAll('[data-mop]').forEach(r=>{const set=()=>{const m=L.mods[+r.dataset.mop],v=+r.value;if(v>=100)delete m.op;else m.op=v;r.nextElementSibling.textContent=v;C().render()};r.oninput=set;r.onchange=()=>{set();C().pushHistory('Filter opacity');try{window.refreshLayersUI()}catch(e){}}});
  const b=q('#modBake');if(b)b.onclick=()=>bake(L);
  const cp=q('#modCopy');if(cp)cp.onclick=()=>{modClip=JSON.parse(JSON.stringify(L.mods));toast('Modifier stack copied');refreshPanel()};
  const ps=q('#modPaste');if(ps)ps.onclick=()=>{L.mods=(L.mods||[]).concat(JSON.parse(JSON.stringify(modClip)).map(m=>Object.assign(m,{id:'m'+Math.random().toString(36).slice(2,7)})));changed(L,'Paste modifiers');refreshPanel()};
  const cl=q('#modClear');if(cl)cl.onclick=()=>{L.mods=[];changed(L,'Clear modifiers');refreshPanel()};
}

/* ================= plugin modules ================= */
const MKEY='supModules';
const reg={menu:[],filters:[],mods:[]}; // what each module added, so turning it off removes it
let mods=[];
const EXAMPLES=[
  {id:'ex-halftone',name:'Halftone',version:'1.0',desc:'Comic-book dots: a filter (Edit › Modules › Module filters) and a Halftone modifier.',code:`// Halftone: a filter and a modifier
function halftone(src, size, color){
  const w=src.width,h=src.height,out=api.canvas(w,h),g=out.getContext('2d');
  const d=src.getContext('2d').getImageData(0,0,w,h).data;g.fillStyle=color||'#111';
  for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){const i=((y|0)*w+(x|0))*4;if(!d[i+3])continue;
    const l=(0.3*d[i]+0.59*d[i+1]+0.11*d[i+2])/255,r=(1-l)*size*0.62;if(r<0.4)continue;g.beginPath();g.arc(x+size/2,y+size/2,r,0,7);g.fill()}
  return out;
}
api.addFilter('Halftone', (canvas)=>halftone(canvas, 9));
api.addModifier('halftone', {name:'Halftone', params:{size:['Dot size',3,40,1,9], color:['color','#111111']},
  apply:(src,p)=>halftone(src,p.size,p.color)});`},
  {id:'ex-glitch',name:'Retro glitch',version:'1.0',desc:'RGB-split glitch: a filter (Edit › Modules › Module filters) and a Glitch modifier.',code:`function glitch(src, shift){
  const w=src.width,h=src.height,out=api.canvas(w,h),g=out.getContext('2d');
  const ch=(col,dx)=>{const c=api.canvas(w,h),x=c.getContext('2d');x.drawImage(src,0,0);x.globalCompositeOperation='multiply';x.fillStyle=col;x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-in';x.drawImage(src,0,0);g.globalCompositeOperation='lighter';g.drawImage(c,dx,0)};
  ch('#ff0000',-shift);ch('#00ff00',0);ch('#0000ff',shift);
  g.globalCompositeOperation='source-over';
  for(let i=0;i<8;i++){const y=Math.random()*h|0,hh=2+Math.random()*12|0;g.drawImage(out,0,y,w,hh,(Math.random()-0.5)*shift*4,y,w,hh)}
  return out;
}
api.addFilter('Retro glitch', (c)=>glitch(c, 6));
api.addModifier('glitch', {name:'Glitch', params:{shift:['Shift',1,40,1,6]}, apply:(src,p)=>glitch(src,p.shift)});`},
  {id:'ex-grid',name:'Grid maker',version:'1.0',desc:'Edit › Modules › Make grid layer: a new layer with a clean grid.',code:`api.addMenuItem('Make grid layer', ()=>{
  const W=api.state.docW,H=api.state.docH,s=Math.max(8,Math.round(Math.min(W,H)/16));
  const c=api.canvas(W,H),g=c.getContext('2d');g.strokeStyle='rgba(0,0,0,0.25)';g.lineWidth=1;
  for(let x=0.5;x<W;x+=s){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}
  for(let y=0.5;y<H;y+=s){g.beginPath();g.moveTo(0,y);g.lineTo(W,y);g.stroke()}
  api.addLayer('Grid', c); api.history('Make grid'); api.toast('Grid layer added');
});`},
  {id:'ex-palette',name:'Random palette',version:'1.0',desc:'Edit › Modules › Random palette: five harmonious swatches on a new layer.',code:`api.addMenuItem('Random palette', ()=>{
  const W=api.state.docW,H=api.state.docH,c=api.canvas(W,H),g=c.getContext('2d'),h0=Math.random()*360,n=5,w=W/n;
  for(let i=0;i<n;i++){g.fillStyle='hsl('+((h0+i*28)%360)+','+(55+i*6)+'%,'+(30+i*11)+'%)';g.fillRect(i*w,H*0.75,w,H*0.25)}
  api.addLayer('Palette', c); api.history('Random palette');
});`},
  {id:'ex-vignette',name:'Vignette',version:'1.0',desc:'Darkened corners: a filter and a Vignette modifier (strength, size, colour).',code:`function vignette(src, amt, size, col){
  const w=src.width,h=src.height,out=api.canvas(w,h),g=out.getContext('2d');g.drawImage(src,0,0);
  const r=Math.hypot(w,h)/2,gr=g.createRadialGradient(w/2,h/2,r*size/100,w/2,h/2,r);
  gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,col);
  g.globalCompositeOperation='source-atop';g.globalAlpha=amt/100;g.fillStyle=gr;g.fillRect(0,0,w,h);
  return out;
}
api.addFilter('Vignette', (c)=>vignette(c, 70, 45, '#000000'));
api.addModifier('vignette', {name:'Vignette', params:{amt:['Strength',0,100,1,70], size:['Clear centre',0,95,1,45], col:['color','#000000']},
  apply:(src,p)=>vignette(src,p.amt,p.size,p.col)});`},
  {id:'ex-grain',name:'Film grain',version:'1.0',desc:'Analog film noise: a filter and a Grain modifier (amount, mono).',code:`function grain(src, amt, mono){
  const w=src.width,h=src.height,out=api.canvas(w,h),g=out.getContext('2d');g.drawImage(src,0,0);
  const im=g.getImageData(0,0,w,h),d=im.data,a=amt*2.55;
  for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const n=(Math.random()-0.5)*a;
    d[i]+=n;d[i+1]+=mono?n:(Math.random()-0.5)*a;d[i+2]+=mono?n:(Math.random()-0.5)*a}
  g.putImageData(im,0,0);return out;
}
api.addFilter('Film grain', (c)=>grain(c, 18, true));
api.addModifier('grain', {name:'Film grain', params:{amt:['Amount',0,100,1,18], mono:['check',true]}, apply:(src,p)=>grain(src,p.amt,p.mono)});`},
  {id:'ex-pixel',name:'Pixel art',version:'1.0',desc:'Chunky pixels: a Pixelate modifier and a filter, with optional colour steps.',code:`function pixelate(src, size, steps){
  const w=src.width,h=src.height,sw=Math.max(1,Math.round(w/size)),sh=Math.max(1,Math.round(h/size));
  const t=api.canvas(sw,sh),tg=t.getContext('2d');tg.drawImage(src,0,0,sw,sh);
  if(steps<32){const im=tg.getImageData(0,0,sw,sh),d=im.data,q=255/(steps-1);
    for(let i=0;i<d.length;i+=4){d[i]=Math.round(d[i]/q)*q;d[i+1]=Math.round(d[i+1]/q)*q;d[i+2]=Math.round(d[i+2]/q)*q;d[i+3]=d[i+3]<128?0:255}
    tg.putImageData(im,0,0)}
  const out=api.canvas(w,h),g=out.getContext('2d');g.imageSmoothingEnabled=false;g.drawImage(t,0,0,w,h);return out;
}
api.addFilter('Pixelate (8px)', (c)=>pixelate(c, 8, 32));
api.addModifier('pixelate', {name:'Pixelate', params:{size:['Pixel size',2,64,1,8], steps:['Colour steps',2,32,1,32]}, apply:(src,p)=>pixelate(src,p.size,p.steps)});`},
  {id:'ex-duotone',name:'Duotone',version:'1.0',desc:'Two-colour poster look: a Duotone modifier (shadow + highlight colours) and a filter.',code:`function hex(c){const n=parseInt(String(c).slice(1),16);return [n>>16&255,n>>8&255,n&255]}
function duotone(src, a, b){
  const w=src.width,h=src.height,out=api.canvas(w,h),g=out.getContext('2d');g.drawImage(src,0,0);
  const im=g.getImageData(0,0,w,h),d=im.data,A=hex(a),B=hex(b);
  for(let i=0;i<d.length;i+=4){const l=(0.3*d[i]+0.59*d[i+1]+0.11*d[i+2])/255;
    d[i]=A[0]+(B[0]-A[0])*l;d[i+1]=A[1]+(B[1]-A[1])*l;d[i+2]=A[2]+(B[2]-A[2])*l}
  g.putImageData(im,0,0);return out;
}
api.addFilter('Duotone', (c)=>duotone(c, '#1b1464', '#ff7a59'));
api.addModifier('duotone', {name:'Duotone', params:{a:['color','#1b1464'], b:['color','#ff7a59']}, apply:(src,p)=>duotone(src,p.a,p.b)});`},
  {id:'ex-kaleido',name:'Kaleidoscope',version:'1.0',desc:'Mirrored symmetry: Kaleidoscope (4-way) and Mirror left→right filters.',code:`function mirror4(src){
  const w=src.width,h=src.height,hw=Math.ceil(w/2),hh=Math.ceil(h/2),out=api.canvas(w,h),g=out.getContext('2d');
  const q=api.canvas(hw,hh);q.getContext('2d').drawImage(src,0,0,hw,hh,0,0,hw,hh);
  g.drawImage(q,0,0);
  g.save();g.translate(w,0);g.scale(-1,1);g.drawImage(q,0,0);g.restore();
  g.save();g.translate(0,h);g.scale(1,-1);g.drawImage(q,0,0);g.restore();
  g.save();g.translate(w,h);g.scale(-1,-1);g.drawImage(q,0,0);g.restore();
  return out;
}
api.addFilter('Kaleidoscope', mirror4);
api.addFilter('Mirror left to right', (src)=>{const w=src.width,h=src.height,hw=Math.ceil(w/2),out=api.canvas(w,h),g=out.getContext('2d');
  g.drawImage(src,0,0,hw,h,0,0,hw,h);g.save();g.translate(w,0);g.scale(-1,1);g.drawImage(src,0,0,hw,h,0,0,hw,h);g.restore();return out});`},
  {id:'ex-guides',name:'Composition guides',version:'1.0',desc:'Edit › Modules › Rule of thirds / Golden ratio / Centre cross: a guide layer you can hide.',code:`function guide(name, lines){
  const W=api.state.docW,H=api.state.docH,c=api.canvas(W,H),g=c.getContext('2d');
  g.lineWidth=Math.max(1,Math.round(Math.min(W,H)/500));g.strokeStyle='rgba(0,170,255,0.85)';g.setLineDash([10,6]);
  for(const l of lines){g.beginPath();if(l[0]==='x'){g.moveTo(W*l[1],0);g.lineTo(W*l[1],H)}else{g.moveTo(0,H*l[1]);g.lineTo(W,H*l[1])}g.stroke()}
  api.addLayer(name, c); api.history(name); api.toast(name+' guide added — hide or delete it when you are done');
}
api.addMenuItem('Rule of thirds guide', ()=>guide('Thirds', [['x',1/3],['x',2/3],['y',1/3],['y',2/3]]));
api.addMenuItem('Golden ratio guide', ()=>{const p=0.382;guide('Golden ratio', [['x',p],['x',1-p],['y',p],['y',1-p]])});
api.addMenuItem('Centre cross guide', ()=>guide('Centre', [['x',0.5],['y',0.5]]));`},
  {id:'ex-watermark',name:'Watermark',version:'1.0',desc:'Edit › Modules › Add watermark: a tiled, faint “© name” layer for sharing previews.',code:`api.addMenuItem('Add watermark', ()=>{
  const W=api.state.docW,H=api.state.docH,c=api.canvas(W,H),g=c.getContext('2d');
  let who='© '+new Date().getFullYear();try{const n=localStorage.getItem('sup.wm.name');if(n)who=n}catch(e){}
  const fs=Math.max(14,Math.round(Math.min(W,H)/18));g.font='600 '+fs+'px Inter, sans-serif';g.fillStyle='rgba(255,255,255,0.28)';
  g.strokeStyle='rgba(0,0,0,0.18)';g.lineWidth=Math.max(1,fs/18);g.textAlign='center';g.textBaseline='middle';
  g.translate(W/2,H/2);g.rotate(-Math.PI/6);const step=fs*7,R=Math.hypot(W,H);
  for(let y=-R;y<R;y+=fs*4)for(let x=-R+((y/(fs*4))&1)*step/2;x<R;x+=step){g.strokeText(who,x,y);g.fillText(who,x,y)}
  api.addLayer('Watermark', c); api.history('Add watermark'); api.toast('Watermark layer added');
});`},
  {id:'ex-frame',name:'Photo frames',version:'1.0',desc:'Edit › Modules › Polaroid frame / Film border / Rounded corners: instant print looks.',code:`function frameLayer(name, draw){const W=api.state.docW,H=api.state.docH,c=api.canvas(W,H),g=c.getContext('2d');draw(g,W,H);api.addLayer(name,c);api.history(name)}
api.addMenuItem('Polaroid frame', ()=>frameLayer('Polaroid frame',(g,W,H)=>{const m=Math.round(Math.min(W,H)*0.05);
  g.fillStyle='#f6f4ee';g.fillRect(0,0,W,H);g.clearRect(m,m,W-2*m,H-m*4)}));
api.addMenuItem('Film border', ()=>frameLayer('Film border',(g,W,H)=>{const b=Math.round(H*0.09);g.fillStyle='#0d0d0d';
  g.fillRect(0,0,W,b);g.fillRect(0,H-b,W,b);g.fillStyle='#f2e9d0';const hw=b*0.34,hh=b*0.42,st=hw*2.2;
  for(let x=hw*0.6;x<W;x+=st){g.fillRect(x,(b-hh)/2,hw,hh);g.fillRect(x,H-b+(b-hh)/2,hw,hh)}}));
api.addMenuItem('Rounded corners', ()=>frameLayer('Rounded corners',(g,W,H)=>{const r=Math.round(Math.min(W,H)*0.06);
  g.fillStyle='#ffffff';g.fillRect(0,0,W,H);g.globalCompositeOperation='destination-out';g.beginPath();g.roundRect(0,0,W,H,r);g.fill()}));`},
];
/* Trust: code that came from outside (an imported .js file, or pasted into the editor) never runs until
   you confirm it once. Code you typed yourself, Claude wrote at your request, or the bundled examples are trusted.
   A module is trusted while its code is exactly the code you approved. */
function isTrusted(m){if(!m)return false;if(m.trustedCode===m.code)return true;const ex=EXAMPLES.find(x=>x.id===m.id);return !!(m.builtin&&ex&&ex.code===m.code)}
async function confirmTrust(m){
  if(isTrusted(m))return true;
  const ok=window.supConfirm?await window.supConfirm('“'+String(m.name).slice(0,60)+'” has code from outside this editor (imported or pasted). Modules run with full access to your document and settings, so only turn it on if you trust where it came from and have looked at the code.','Trust and run'):false;
  if(ok){m.trustedCode=m.code;saveMods()}
  return !!ok;
}
function loadMods(){try{const m=JSON.parse(localStorage.getItem(MKEY)||'null');if(Array.isArray(m)){
    // lists saved before trust existed: the modules you had already turned on keep working
    const legacy=!m.some(x=>x&&'tc' in x);for(const x of m){if(!x)continue;x.trustedCode=legacy?(x.on?x.code:null):(typeof x.tc==='string'?x.tc:null);delete x.tc}return m.filter(x=>x&&typeof x==='object')}}catch(e){}return EXAMPLES.map(x=>Object.assign({},x,{on:false,builtin:true}))}
function saveMods(){try{localStorage.setItem(MKEY,JSON.stringify(mods.map(m=>({id:m.id,name:m.name,version:m.version,desc:m.desc,code:m.code,on:!!m.on,builtin:!!m.builtin,tc:m.trustedCode||null}))))}catch(e){toast('Couldn’t save modules (storage full?)')}}
function makeApi(mod){
  const own={menu:[],filters:[],mods:[]};mod._own=own;
  return Object.freeze({
    version:'1.0',app:C(),state:S(),
    toast:(m)=>toast(String(m)),
    canvas:(w,h)=>mk(w,h),
    activeLayer:()=>C().getActive(),
    addLayer:(name,canvas)=>{const L=C().addLayer(String(name||mod.name),canvas);try{window.refreshLayersUI&&window.refreshLayersUI()}catch(e){}return L},
    history:(label)=>C().pushHistory(String(label||mod.name)),
    render:()=>{try{C().invalidateFlat();C().render()}catch(e){}},
    addMenuItem:(label,fn,opts)=>{const it={label:String(label),fn:()=>{try{fn()}catch(e){console.warn(e);toast(mod.name+': '+e.message)}},key:opts&&opts.key,_mod:mod.id};own.menu.push(it);reg.menu.push(it);rebuildMenu()},
    addFilter:(name,fn)=>{const f={name:String(name),fn,_mod:mod.id};own.filters.push(f);reg.filters.push(f);rebuildMenu()},
    addModifier:(type,def)=>{type=String(type).replace(/[^\w-]/g,'');if(!type||MODS[type]&&!MODS[type]._mod)return;const p={};for(const k in (def.params||{}))p[k]=def.params[k];
      MODS[type]={name:String(def.name||type),icon:def.icon||'puzzle',p,_mod:mod.id,apply:(src,pp)=>{const r=def.apply(src,pp);return r&&r.c?r:res(r||src)}};own.mods.push(type);bump()},
  });
}
function runMod(m){
  stopMod(m);
  try{new Function('api',String(m.code)+'\n;')(makeApi(m));m.err=null;return true}
  catch(e){console.warn('module',m.name,e);m.err=e.message||String(e);stopMod(m);return false}
}
function stopMod(m){
  const own=m._own;if(!own)return;
  reg.menu=reg.menu.filter(x=>x._mod!==m.id);reg.filters=reg.filters.filter(x=>x._mod!==m.id);
  for(const t of own.mods)if(MODS[t]&&MODS[t]._mod===m.id)delete MODS[t];
  m._own=null;bump();rebuildMenu();
}
function rebuildMenu(){
  try{const M=UI().MENUS;let mm=M.find(x=>x.label==='Modules');if(!mm)return;
    mm.items.length=0;
    mm.items.push({label:'Module manager…',fn:manager},{label:'Write a module with Claude…',ai:true,fn:()=>manager('claude')},{label:'—'});
    mm.items.push({label:'Modifier stack (Inspector › Modifiers)',fn:()=>{openModsTab()}});
    if(reg.filters.length)mm.items.push({label:'Module filters',sub:reg.filters.map(f=>({label:f.name,fn:()=>runFilter(f)}))});
    if(reg.menu.length){mm.items.push({label:'—'});mm.items.push(...reg.menu)}
    mm.items.push({label:'—'},{label:'Workspace',sub:wsMenu()});
    UI().buildMenus&&UI().buildMenus();
  }catch(e){console.warn(e)}
}
function runFilter(f){
  const L=C().getActive();if(!L||L.type==='group'||!L.canvas)return toast('Pick a picture layer');
  try{const out=f.fn(L.canvas);if(out&&out.getContext){const g=L.canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,L.canvas.width,L.canvas.height);g.drawImage(out,0,0,L.canvas.width,L.canvas.height);g.restore()}
    C().pushHistory(f.name);C().invalidateFlat();C().render()}catch(e){console.warn(e);toast(f.name+' failed: '+e.message)}
}
function openModsTab(){try{const b=document.querySelector('#inspectorEl [data-itab=modifiers]');if(b)b.click();else{const r=document.querySelector('[data-tab=inspector],[data-stab=inspector]');r&&r.click();setTimeout(()=>{const b2=document.querySelector('#inspectorEl [data-itab=modifiers]');b2&&b2.click()},60)}}catch(e){}}
const API_DOC=`api.addMenuItem(label, fn)          → adds a command to the Modules menu
api.addFilter(name, canvas => canvas)  → Edit › Modules › Module filters; gets the layer's canvas, return a new one
api.addModifier(type, {name, params:{key:[label,min,max,step,default] | ['color',default] | ['select',default,[options]] | ['check',default]}, apply:(srcCanvas, p) => canvas | {c:canvas, dx, dy}})
api.canvas(w,h) · api.activeLayer() · api.addLayer(name, canvas) · api.history(label) · api.render() · api.toast(text) · api.state (docW, docH, fore, back…)`;
function manager(mode){
  const box=UI().openModal(`<h2 style="display:flex;align-items:center;gap:8px">${ico('puzzle')} Modules</h2>
    <p>Small add-ons that give Supreme new commands, filters and modifiers. Turn on the examples<span data-ai>, write your own, or ask Claude to write one</span><span data-noai> or write your own</span>. Modules run with full access to the editor, so only turn on code you trust.</p>
    <div class="mmList" id="mmList"></div>
    <div class="btnRow" style="justify-content:space-between"><span style="display:flex;gap:6px"><button class="btn" id="mmNew">${ico('plus')}<span>New module</span></button><button class="btn" id="mmImp">${ico('upload')}<span>Import .js</span></button><button class="btn" id="mmAI" data-ai>${ico('sparkles')}<span>Write with Claude</span></button></span><button class="btn primary" id="mOk">Done</button></div>
    <input type="file" id="mmFile" accept=".js,text/javascript" hidden>`);
  try{box.classList.add('wide')}catch(e){}
  const list=box.querySelector('#mmList');
  const draw=()=>{list.innerHTML=mods.map((m,i)=>`<div class="mmCard${m.on?' on':''}"><div class="mmTop"><label class="mmTog"><input type="checkbox" class="wnSw" data-mmon="${i}" ${m.on?'checked':''}> <b>${esc(m.name)}</b></label><span class="mmVer">${esc(m.version||'')}</span>
      <span class="mmAct"><button class="iconBtn" data-mmed="${i}" title="Edit code">${ico('code')}</button><button class="iconBtn" data-mmexp="${i}" title="Download">${ico('download')}</button><button class="iconBtn" data-mmdel="${i}" title="Delete">${ico('trash-2')}</button></span></div>
      <div class="mmDesc">${esc(m.desc||'')}</div>${m.err?`<div class="mmErr">Error: ${esc(m.err)}</div>`:''}</div>`).join('')||`<div class="wnEmpty">${ico('puzzle')}<b>No modules yet</b><span>Write one yourself, or let Claude write it for you.</span></div>`;
    list.querySelectorAll('[data-mmon]').forEach(b=>b.onchange=async()=>{const m=mods[+b.dataset.mmon];if(b.checked&&!(await confirmTrust(m))){b.checked=false;return}m.on=b.checked;if(m.on){if(runMod(m))toast(m.name+' is on');else{m.on=false;toast(m.name+' has an error')}}else{stopMod(m);toast(m.name+' is off')}saveMods();draw()});
    list.querySelectorAll('[data-mmed]').forEach(b=>b.onclick=()=>editor(mods[+b.dataset.mmed]));
    list.querySelectorAll('[data-mmexp]').forEach(b=>b.onclick=()=>{const m=mods[+b.dataset.mmexp];const blob=new Blob([`/* ${m.name} ${m.version||''} — ${m.desc||''} */\n`+m.code],{type:'text/javascript'});const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=m.name.replace(/[^\w\- ]+/g,'')+'.js';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)});
    list.querySelectorAll('[data-mmdel]').forEach(b=>b.onclick=async()=>{const m=mods[+b.dataset.mmdel];const ok=window.supConfirm?await window.supConfirm('Delete the module “'+m.name+'”?'):true;if(!ok)return;stopMod(m);mods.splice(mods.indexOf(m),1);saveMods();draw()});
  };
  draw();
  box.querySelector('#mOk').onclick=()=>window.supCloseModal();
  box.querySelector('#mmNew').onclick=()=>{const m={id:'u'+Date.now().toString(36),name:'My module',version:'1.0',desc:'',code:`// Your module. See the API below.\napi.addMenuItem('Say hello', ()=>api.toast('Hello from my module!'));\n`,on:false};m.trustedCode=m.code;mods.push(m);saveMods();editor(m)};
  box.querySelector('#mmImp').onclick=()=>box.querySelector('#mmFile').click();
  box.querySelector('#mmFile').onchange=async(e)=>{const f=e.target.files[0];if(!f)return;const code=await f.text();const m={id:'u'+Date.now().toString(36),name:f.name.replace(/\.js$/,''),version:'1.0',desc:'Imported from '+f.name,code,on:false,trustedCode:null};mods.push(m);saveMods();draw();toast('Imported — review its code, then switch it on')};
  box.querySelector('#mmAI').onclick=()=>aiWriter();
  if(mode==='claude')aiWriter();
}
function editor(m){
  const box=UI().openModal(`<h2>${ico('code')} Edit module</h2>
    <div class="frow"><input id="meN" value="${esc(m.name)}" placeholder="Name" style="flex:1"><input id="meV" value="${esc(m.version||'1.0')}" style="width:70px" aria-label="Version"></div>
    <input id="meD" value="${esc(m.desc||'')}" placeholder="What it does" style="width:100%;margin:6px 0">
    <textarea id="meC" spellcheck="false" style="width:100%;height:300px;font:12px ui-monospace,Menlo,monospace;tab-size:2">${esc(m.code)}</textarea>
    <details style="margin:6px 0"><summary style="cursor:pointer;color:var(--dim)">API reference</summary><pre style="white-space:pre-wrap;font-size:11px;color:var(--dim)">${esc(API_DOC)}</pre></details>
    <div class="btnRow"><button class="btn" id="meX">Back</button><button class="btn" id="meT">Save &amp; test</button><button class="btn primary" id="meS">Save</button></div>`);
  try{box.classList.add('wide')}catch(e){}
  const wasTrusted=isTrusted(m);let pasted=false;box.querySelector('#meC').addEventListener('paste',()=>{pasted=true});
  const save=()=>{m.name=box.querySelector('#meN').value.trim()||'Module';m.version=box.querySelector('#meV').value.trim();m.desc=box.querySelector('#meD').value.trim();m.code=box.querySelector('#meC').value;if(wasTrusted&&!pasted)m.trustedCode=m.code;saveMods()};
  box.querySelector('#meC').addEventListener('keydown',(e)=>{e.stopPropagation();if(e.key==='Tab'){e.preventDefault();const t=e.target,s=t.selectionStart;t.value=t.value.slice(0,s)+'  '+t.value.slice(t.selectionEnd);t.selectionStart=t.selectionEnd=s+2}});
  box.querySelector('#meX').onclick=()=>manager();
  box.querySelector('#meS').onclick=async()=>{save();if(m.on){if(await confirmTrust(m))runMod(m);else{m.on=false;stopMod(m);saveMods()}}manager()};
  box.querySelector('#meT').onclick=async()=>{save();if(!(await confirmTrust(m)))return;m.on=true;if(runMod(m))toast('Running — check the Modules menu');else{m.on=false;toast('Error: '+m.err)}saveMods()};
}
async function aiWriter(){
  if(window.SupNoAI&&window.SupNoAI.on)return manager();
  const box=UI().openModal(`<h2>${ico('sparkles')} Write a module with Claude</h2>
    <p style="color:var(--dim)">Describe what you want: a filter, a modifier, a command that makes something. Claude writes the code; you review it before turning it on.</p>
    <textarea id="aiQ" style="width:100%;height:90px" placeholder="e.g. A modifier that adds a neon outline that pulses between two colours"></textarea>
    <div id="aiOut" style="margin-top:8px"></div>
    <div class="btnRow"><button class="btn" id="aiBack">Back</button><button class="btn primary" id="aiGo">${ico('sparkles')}<span>Write it</span></button></div>`);
  box.querySelector('#aiQ').addEventListener('keydown',e=>e.stopPropagation());
  box.querySelector('#aiBack').onclick=()=>manager();
  box.querySelector('#aiGo').onclick=async()=>{
    const want=box.querySelector('#aiQ').value.trim();if(!want)return;const out=box.querySelector('#aiOut');out.textContent='Writing…';
    let sample=null;try{sample=window.claude&&window.claude.use?await window.claude.use('sample'):null}catch(e){}
    if(!sample){out.textContent='Asking Claude needs this page to be open in Claude (it isn’t available here).';return}
    const prompt=`Write a JavaScript module for "Supreme Image Editor". The code runs as the body of function(api){...}. Use only this API:\n${API_DOC}\nCanvases are HTML canvas elements; use 2D canvas APIs only. No network requests, no DOM access besides canvases. Keep it under 120 lines.\nRequest: ${want}\nReply with ONLY a JSON object: {"name":"short name","desc":"one sentence","code":"the JavaScript"}.`;
    try{
      let data=await sample.json(prompt,{cache:false});if(typeof data==='string'){try{data=JSON.parse(data)}catch(e){}}
      if(!data||!data.code)throw new Error('no code came back');
      const m={id:'c'+Date.now().toString(36),name:String(data.name||'Claude module').slice(0,60),version:'1.0',desc:String(data.desc||want).slice(0,200),code:String(data.code),on:false};m.trustedCode=m.code;mods.push(m);saveMods();
      toast('Module written — review it, then Save & test');editor(m);
    }catch(e){console.warn(e);const s=e&&e.code&&window.SupAI?window.SupAI.say(e.code):'';out.textContent=s||'Couldn’t write that one. Try describing it differently.'}
  };
}

/* ================= workspaces ================= */
const WKEY='supWorkspaces';
const LAYOUT_KEYS=['sideLeft','dockTop','sideW','tlH','layersDock','layersH','showStatus','showOptions','showTabLabels','showSearch','showChips','tabs','hiddenTabs','hiddenTools'];
const PRESETS={
  Essentials:{tool:'move',side:'layersPaneEl',timeline:false,rulers:false,layout:{}},
  Painting:{tool:'brush',side:'colorPaneEl',timeline:false,rulers:false,layout:{hiddenTools:['crop','wand','bgerase','bone','puppet','heal','outline']}},
  Photo:{tool:'move',side:'adjustPaneEl',timeline:false,rulers:true,layout:{hiddenTools:['bone','puppet','pen']}},
  Animation:{tool:'brush',side:'layersPaneEl',timeline:true,rulers:false,layout:{}},
  Vector:{tool:'pen',side:'layersPaneEl',timeline:false,rulers:true,vecMode:'shape',layout:{hiddenTools:['heal','clone','blur','smudge','bgerase','wand']}},
  '3D':{tool:'move',side:'layersPaneEl',timeline:false,rulers:false,open3d:true,layout:{}},
  Comics:{tool:'brush',side:'layersPaneEl',timeline:false,rulers:true,layout:{hiddenTools:['bgerase','bone','puppet','heal','clone','smudge','wand']}},
  Illustration:{tool:'brush',side:'colorPaneEl',timeline:false,rulers:false,layout:{sideW:300,hiddenTabs:['scopesPaneEl','gradePaneEl'],hiddenTools:['crop','wand','bgerase','bone','puppet','heal','clone','outline']}},
  Retouch:{tool:'heal',side:'adjustPaneEl',timeline:false,rulers:false,layout:{sideW:380,hiddenTools:['bone','puppet','pen','outline','gradient']}},
  'Color grading':{tool:'move',side:'gradePaneEl',timeline:false,rulers:false,layout:{sideW:400}},
  'Pixel art':{tool:'brush',side:'colorPaneEl',timeline:true,rulers:false,layout:{hiddenTools:['blur','smudge','heal','clone','bgerase','bone','puppet','outline','gradient']}},
  'Web & UI':{tool:'shape',side:'layersPaneEl',timeline:false,rulers:true,vecMode:'shape',layout:{hiddenTools:['heal','clone','blur','smudge','bgerase','bone','puppet']}},
  // layout-only presets: change just the panel arrangement, keep your tool/panels
  'Left-handed':{only:true,layout:{sideLeft:true}},
  'Right-handed':{only:true,layout:{sideLeft:false}},
  'Tool bar on top':{only:true,layout:{dockTop:true}},
  'Tool bar at bottom':{only:true,layout:{dockTop:false}},
  Focus:{only:true,layout:{showStatus:false,showTabLabels:false,showSearch:false,showChips:false,sideW:280}},
  'Small screen':{only:true,layout:{sideW:260,tlH:180,showTabLabels:false,showChips:false,showSearch:false}},
  'Big screen':{only:true,layout:{sideW:420,tlH:300,showTabLabels:true,showChips:true,showSearch:true,showStatus:true}},
};
/* layout values a preset doesn't mention fall back to these, so hopping
   between presets (e.g. Left-handed → Painting) never leaves stray settings */
const PRESET_BASE={sideLeft:false,dockTop:false,sideW:340,tlH:236,layersDock:true,layersH:50,showStatus:true,showOptions:true,showTabLabels:true,showSearch:true,showChips:true,hiddenTabs:[],hiddenTools:[]};
let wsCustom={};try{const o=JSON.parse(localStorage.getItem(WKEY)||'{}')||{};for(const k of Object.keys(o))if(k!=='__proto__'&&k!=='constructor'&&k!=='prototype')wsCustom[k]=o[k]}catch(e){}
let wsCurrent=null;try{wsCurrent=localStorage.getItem(WKEY+'.cur')}catch(e){}
function rulersOn(){try{return localStorage.getItem('supRulers')==='1'}catch(e){return false}}
function askName(title,val){return new Promise(res=>{const box=UI().openModal(`<h2 data-size="S">${esc(title)}</h2><label class="wnF"><span>Name</span><input type="text" id="wsN" maxlength="60" value="${esc(val)}"></label><div class="btnRow"><button class="btn" id="wsX">Cancel</button><button class="btn primary" id="wsOk">Save</button></div>`);const i=box.querySelector('#wsN');i.focus();i.select();i.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')box.querySelector('#wsOk').click()});box.querySelector('#wsX').onclick=()=>{window.supCloseModal();res(null)};box.querySelector('#wsOk').onclick=()=>{const v=i.value.trim();window.supCloseModal();res(v||null)}})}
function allWs(){return Object.assign({},PRESETS,wsCustom)}
function snapshot(){
  const cfg=window.SupCustom?window.SupCustom.get():{},layout={};for(const k of LAYOUT_KEYS)layout[k]=cfg[k];
  const b=document.querySelector('#sideTabsEl button.active');
  return {tool:S().tool,side:b&&b.dataset.pane||'layersPaneEl',timeline:!!(window.SupAnim&&window.SupAnim.isOpen()),rulers:rulersOn(),layout};
}
async function useWs(name){
  const W=allWs()[name];if(!W)return;
  try{if(window.SupCustom){const base=window.SupCustom.get(),def=W.only?{}:PRESET_BASE;for(const k of LAYOUT_KEYS){const v=W.layout&&k in W.layout?W.layout[k]:(name in PRESETS&&k in def?def[k]:undefined);if(v!==undefined&&JSON.stringify(base[k])!==JSON.stringify(v))window.SupCustom.set(k,v)}}}catch(e){console.warn(e)}
  try{if(W.tool)UI().setTool(W.tool)}catch(e){}
  try{if(W.vecMode&&S().vec){S().vec.mode=W.vecMode;UI().buildOptions()}}catch(e){}
  try{if(W.side){const tab=document.querySelector(`#sideTabsEl button[data-pane="${W.side}"]`);tab&&tab.click()}}catch(e){}
  try{const A=window.SupAnim;if(A&&'timeline' in W&&!!W.timeline!==A.isOpen())A.toggle()}catch(e){}
  try{if('rulers' in W&&!!W.rulers!==rulersOn()&&window.SupSnap&&window.SupSnap.setRulers)window.SupSnap.setRulers(!!W.rulers)}catch(e){}
  wsCurrent=name;try{localStorage.setItem(WKEY+'.cur',name)}catch(e){}
  syncWsSel();rebuildMenu();toast('Workspace: '+name);
  if(W.open3d&&window.Sup3D)window.Sup3D.open();
}
async function saveWs(){
  let name=await askName('Name this workspace',wsCurrent&&!PRESETS[wsCurrent]?wsCurrent:'My workspace');
  name=String(name||'').trim().slice(0,40);if(!name||name==='__proto__'||name==='constructor'||name==='prototype')return;wsCustom[name]=snapshot();try{localStorage.setItem(WKEY,JSON.stringify(wsCustom))}catch(e){}wsCurrent=name;syncWsSel();rebuildMenu();toast('Saved workspace “'+name+'”');
}
function delWs(name){delete wsCustom[name];try{localStorage.setItem(WKEY,JSON.stringify(wsCustom))}catch(e){}if(wsCurrent===name)wsCurrent=null;syncWsSel();rebuildMenu()}
function wsMenu(){const G=wsGroups(),it=(n)=>({label:(n===wsCurrent?'✓ ':'')+n,fn:()=>useWs(n)});const items=G.task.map(it);items.push({label:'Layouts',sub:G.lay.map(it)});if(G.own.length){items.push({label:'—'});items.push(...G.own.map(it))}items.push({label:'—'},{label:'Save current layout…',fn:saveWs});const own=Object.keys(wsCustom);if(own.length)items.push({label:'Delete workspace',sub:own.map(n=>({label:n,fn:()=>delWs(n)}))});return items}
function wsGroups(){const all=allWs(),g={task:[],lay:[],own:[]};for(const n of Object.keys(all)){if(n in wsCustom)g.own.push(n);else if(PRESETS[n]&&PRESETS[n].only)g.lay.push(n);else g.task.push(n)}return g}
function syncWsSel(){const s=document.getElementById('wsSel');if(!s)return;const G=wsGroups(),o=(n)=>`<option value="${esc(n)}" ${n===wsCurrent?'selected':''}>${esc(n)}</option>`;
  s.innerHTML=(wsCurrent?'':'<option value="" selected disabled>Workspace</option>')+`<optgroup label="Workspaces">${G.task.map(o).join('')}</optgroup><optgroup label="Layouts">${G.lay.map(o).join('')}</optgroup>`+(G.own.length?`<optgroup label="Yours">${G.own.map(o).join('')}</optgroup>`:'')+'<option value="__save">Save current…</option>'}
function wsWidget(){
  if(document.getElementById('wsSel'))return;
  const host=document.querySelector('#topBarEl .topRight,#topBarEl .rightCtl,#aiBtn')?.parentNode||document.getElementById('topBarEl');if(!host)return;
  const wrap=document.createElement('label');wrap.className='wsWrap';wrap.title='Workspace: a saved panel layout for a kind of work';wrap.innerHTML=`${ico('layout-dashboard')}<select id="wsSel" aria-label="Workspace"></select>`;
  const anchor=document.getElementById('aiBtn');if(anchor&&anchor.parentNode===host)host.insertBefore(wrap,anchor);else host.appendChild(wrap);
  syncWsSel();
  wrap.querySelector('select').onchange=(e)=>{const v=e.target.value;if(v==='__save'){syncWsSel();saveWs()}else if(v)useWs(v)};
}

/* ================= boot ================= */
const css=document.createElement('style');
css.textContent=`.modHead{display:flex;justify-content:space-between;align-items:baseline}.modHead span{font-weight:400;text-transform:none;letter-spacing:0;color:var(--dim)}
.modAdd select{width:100%;margin:4px 0 8px;background:var(--well,#0f0f13);border:1px solid var(--line,#333);color:var(--txt,#ddd);padding:6px}
.modCard{border:1px solid var(--line,#333);background:var(--panel2,#1d1d22);margin-bottom:6px}
.modCard.off{opacity:.55}.modCard.missing{padding:8px;color:#ff9b9b;display:flex;justify-content:space-between;align-items:center}
.modTop{display:flex;align-items:center;gap:4px;padding:4px 6px}
.modName{flex:1;display:flex;align-items:center;gap:6px;background:transparent;border:0;color:var(--txt,#ddd);cursor:pointer;padding:3px;text-align:left;font:inherit;font-weight:600;min-width:0}
.modName span{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.modI{background:transparent;border:0;color:var(--dim,#999);cursor:pointer;padding:2px;display:flex}.modI:hover{color:var(--txt,#fff)}.modI:disabled{opacity:.25;cursor:default}
.modBody{padding:4px 8px 8px;border-top:1px solid var(--line,#333)}
.modRow{display:flex;align-items:center;gap:6px;margin:4px 0}.modRow>span{width:78px;flex:none;color:var(--dim,#999);font-size:11px;text-transform:capitalize}.modRow input[type=range]{flex:1;min-width:0}.modRow output{width:32px;text-align:right;font-size:11px;color:var(--dim)}
.modRow select{flex:1;background:var(--well,#0f0f13);border:1px solid var(--line,#333);color:var(--txt,#ddd);padding:3px}
.modFoot{display:flex;gap:4px;flex-wrap:wrap;margin-top:6px}
.mmList{max-height:52vh;overflow:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.mmCard{border:1px solid var(--line2,#333);padding:8px 10px;background:var(--well,#151518)}.mmCard.on{border-color:var(--acc)}
.mmTop{display:flex;align-items:center;gap:8px}.mmTog{flex:1;display:flex;align-items:center;gap:6px;cursor:pointer}.mmVer{color:var(--dim);font-size:11px}.mmAct{display:flex;gap:2px}
.mmDesc{color:var(--dim);margin-top:4px;font-size:12px}.mmErr{color:#ff8080;margin-top:4px;font-size:12px}
.wsWrap{display:inline-flex;align-items:center;gap:4px;margin-right:6px;color:var(--dim,#999)}.wsWrap select{background:var(--btn,#2a2a31);border:1px solid var(--line2,#3a3a42);color:var(--txt,#ddd);padding:4px 6px;font:inherit;max-width:130px}`;
document.head.appendChild(css);

function boot(){
  // Modules menu
  try{const M=UI().MENUS;if(!M.some(m=>m.label==='Modules')){const at=M.findIndex(m=>m.label==='View');M.splice(at<0?M.length-1:at,0,{label:'Modules',items:[]})}}catch(e){}
  mods=loadMods();
  // make sure newly bundled examples appear for people who already have a list
  for(const ex of EXAMPLES)if(!mods.some(m=>m.id===ex.id))mods.push(Object.assign({},ex,{on:false,builtin:true}));
  for(const m of mods)if(m.on){if(isTrusted(m))runMod(m);else m.on=false}
  rebuildMenu();wsWidget();
  try{const core=C();for(const n of ['undo','redo']){const f=core[n];core[n]=function(){const r=f.apply(this,arguments);try{refreshPanel()}catch(e){}return r}}}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,40));else setTimeout(boot,40);

window.SupMods={get ver(){return ver},MODS,apply,active,addMod,bake,bump,panelHTML,wirePanel,defaults,changed,BLENDS,costOf,setQuality:(q,id)=>{quality=q<1?{id,q}:{id:'',q:1}},openIds,pxOf:(t)=>Object.prototype.hasOwnProperty.call(MODS,t)?MODS[t].px:null};
window.SupModules={list:()=>mods,run:runMod,isTrusted,stop:stopMod,manager,EXAMPLES,API_DOC,
  install:(m)=>{const x=Object.assign({id:'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,4),version:'1.0',desc:'',on:false},m);mods.push(x);saveMods();return x},
  enable:(id,on)=>{const m=mods.find(x=>x.id===id);if(!m)return false;m.on=on!==false;const ok=m.on?runMod(m):(stopMod(m),true);if(!ok)m.on=false;saveMods();return ok},
  filters:()=>reg.filters,menuItems:()=>reg.menu,runFilter};
window.SupWorkspaces={list:()=>Object.keys(allWs()),use:useWs,save:saveWs,snapshot,current:()=>wsCurrent};
})();
