/* Supreme PSD — open and save layered Photoshop files with ag-psd (MIT, github.com/Agamnentzar/ag-psd).
   Stays editable in both directions: layers and places, folders, visibility, opacity, fill, blend modes, layer masks
   (with density and feather), clipping masks, layer effects, adjustment layers and solid fills. Text opens as editable text
   that keeps Photoshop's own rendering until it is changed; it is saved as pixels. Smart objects come in as pixels.
   Exposes window.SupPSD = {open(file), save(), pick, brushes(file)}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup;
const LIB='https://cdn.jsdelivr.net/npm/ag-psd@34.2.3/dist/bundle.js';
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const loader=(on)=>{try{C().showLoader(on)}catch(e){}};
let libP=null;
function lib(){
  if(window.agPsd)return Promise.resolve(window.agPsd);
  if(!libP)libP=new Promise((res,rej)=>{const s=document.createElement('script');s.src=LIB;s.onload=()=>window.agPsd?res(window.agPsd):rej(new Error('no lib'));s.onerror=()=>{libP=null;rej(new Error('load failed'))};document.head.appendChild(s)});
  return libP;
}
// Photoshop ⇄ canvas blend names
const IN={'normal':'source-over','pass through':'source-over','multiply':'multiply','screen':'screen','overlay':'overlay','darken':'darken','lighten':'lighten','color dodge':'color-dodge','color burn':'color-burn','hard light':'hard-light','soft light':'soft-light','difference':'difference','exclusion':'exclusion','hue':'hue','saturation':'saturation','color':'color','luminosity':'luminosity','linear dodge':'lighter','dissolve':'dissolve','linear burn':'linear-burn','darker color':'darker-color','lighter color':'lighter-color','vivid light':'vivid-light','linear light':'linear-light','pin light':'pin-light','hard mix':'hard-mix','subtract':'subtract','divide':'divide'};
const OUT={};for(const [k,v] of Object.entries(IN))if(!(v in OUT)&&k!=='pass through')OUT[v]=k;OUT['lighter']='linear dodge';

/* ---------------- Photoshop ⇄ Supreme settings ---------------- */
const cl=(v,a,b)=>Math.max(a,Math.min(b,v)),nn=(v,d)=>Number.isFinite(+v)?+v:d,hx=(r,g,b)=>'#'+[r,g,b].map(v=>Math.round(cl(+v||0,0,255)).toString(16).padStart(2,'0')).join('');
function hexOf(c,d){
  if(!c)return d||'#000000';if('r' in c)return hx(c.r,c.g,c.b);if('fr' in c)return hx(c.fr*255,c.fg*255,c.fb*255);
  if('h' in c){const v=C().hsvToRgb(c.h>1.001?c.h:c.h*360,cl(c.s,0,1),cl(c.b,0,1));return hx(v.r,v.g,v.b)}
  if('c' in c){const k=1-c.k/255;return hx(255*(1-c.c/255)*k,255*(1-c.m/255)*k,255*(1-c.y/255)*k)}
  if('l' in c){const y=(c.l*100+16)/116,x=y+c.a*128/500,z=y-c.b*128/200,f=(t)=>t>0.206893?t*t*t:(t-16/116)/7.787,X=f(x)*0.9642,Y=f(y),Z=f(z)*0.8249,g=(v)=>{v=cl(v,0,1);return 255*(v<=0.0031308?12.92*v:1.055*Math.pow(v,1/2.4)-0.055)};return hx(g(3.1339*X-1.6169*Y-0.4906*Z),g(-0.9788*X+1.9161*Y+0.0335*Z),g(0.0719*X-0.229*Y+1.4052*Z))}
  if('k' in c)return hx(255-c.k,255-c.k,255-c.k);return d||'#000000';
}
const rgbOf=(h)=>{const c=C().hexToRgb(h||'#000000');return {r:c.r,g:c.g,b:c.b}},px=(v)=>({units:'Pixels',value:Math.round(nn(v,0)*100)/100}),pv=(u,d)=>u&&typeof u==='object'?nn(u.value,d):nn(u,d);
const first=(a)=>Array.isArray(a)?a.find(q=>q&&q.enabled!==false):a&&a.enabled!==false?a:null;
function fxIn(E,global){
  const D=window.SupStyle.DEF();if(!E||E.disabled)return D;const op=(q,d)=>Math.round(cl(nn(q.opacity,d/100),0,1)*100),ang=(q)=>Math.round(q.useGlobalLight&&global!=null?global:nn(q.angle,120)),k=nn(E.scale,1)||1,z=(u,d)=>Math.round(pv(u,d)*k*10)/10;let q;
  if(q=first(E.dropShadow))D.shadow={on:true,opacity:op(q,75),angle:ang(q),distance:z(q.distance,5),size:z(q.size,5),color:hexOf(q.color)};
  if(q=first(E.innerShadow))D.innerShadow={on:true,opacity:op(q,75),angle:ang(q),distance:z(q.distance,5),size:z(q.size,5),color:hexOf(q.color)};
  const gc=(g,d)=>g.color?hexOf(g.color):g.gradient&&g.gradient.colorStops&&g.gradient.colorStops[0]?hexOf(g.gradient.colorStops[0].color):d;
  if(q=first(E.outerGlow))D.outerGlow={on:true,opacity:op(q,75),size:z(q.size,5),spread:Math.round(pv(q.choke,0)),color:gc(q,'#ffffbe')};
  if(q=first(E.innerGlow))D.innerGlow={on:true,opacity:op(q,75),size:z(q.size,5),color:gc(q,'#ffffbe')};
  if(q=first(E.stroke))D.stroke={on:true,size:Math.max(1,z(q.size,3)),position:['inside','center','outside'].includes(q.position)?q.position:'outside',color:q.color?hexOf(q.color):q.gradient?gc(q,'#000000'):'#000000',opacity:op(q,100)};
  if(q=first(E.bevel))D.bevel={on:true,size:Math.max(1,z(q.size,5)),angle:ang(q),depth:Math.round(cl(nn(q.strength,100),1,1000)/(nn(q.strength,100)<=10?0.01:1)),light:hexOf(q.highlightColor,'#ffffff'),dark:hexOf(q.shadowColor,'#000000')};
  if(q=first(E.satin))D.satin={on:true,opacity:op(q,50),angle:Math.round(nn(q.angle,19)),distance:z(q.distance,11),color:hexOf(q.color)};
  if(q=first(E.solidFill))D.colorOverlay={on:true,color:hexOf(q.color,'#ff0000'),opacity:op(q,100),blend:BL(q.blendMode)};
  if((q=first(E.gradientOverlay))&&q.gradient&&q.gradient.colorStops&&q.gradient.colorStops.length){const s=q.gradient.colorStops.slice().sort((a,b)=>a.location-b.location);let a=hexOf(s[0].color),b=hexOf(s[s.length-1].color);if(q.reverse)[a,b]=[b,a];D.gradientOverlay={on:true,c1:a,c2:b,opacity:op(q,100),angle:Math.round(nn(q.angle,90)),type:q.type==='radial'?'radial':'linear'}}
  return D;
}
const BL=(m)=>{const v=IN[m]||'source-over';return v==='source-over'?'normal':v};
function fxOut(fx){
  const f=window.SupStyle.normFx(fx),E={},B=(o)=>({present:true,showInDialog:true,enabled:true,opacity:cl(nn(o.opacity,100),0,100)/100});if(!window.SupStyle.anyOn(f))return undefined;
  const sh=(o)=>Object.assign(B(o),{blendMode:'normal',color:rgbOf(o.color),angle:nn(o.angle,120),useGlobalLight:false,distance:px(o.distance),size:px(o.size),choke:{units:'Percent',value:0},antialiased:false,layerConceals:true});
  if(f.shadow.on)E.dropShadow=[sh(f.shadow)];if(f.innerShadow.on)E.innerShadow=[sh(f.innerShadow)];
  const gl=(o)=>Object.assign(B(o),{blendMode:'normal',color:rgbOf(o.color),size:px(o.size),choke:{units:'Percent',value:nn(o.spread,0)},technique:'softer',antialiased:false,noise:0,range:50,jitter:0});
  if(f.outerGlow.on)E.outerGlow=gl(f.outerGlow);if(f.innerGlow.on)E.innerGlow=Object.assign(gl(f.innerGlow),{source:'edge'});
  if(f.stroke.on)E.stroke=[Object.assign(B(f.stroke),{blendMode:'normal',size:px(f.stroke.size),position:f.stroke.position,fillType:'color',color:rgbOf(f.stroke.color)})];
  if(f.bevel.on)E.bevel={present:true,showInDialog:true,enabled:true,size:px(f.bevel.size),angle:nn(f.bevel.angle,120),altitude:30,useGlobalLight:false,strength:cl(nn(f.bevel.depth,100),1,1000),style:'inner bevel',technique:'smooth',direction:'up',soften:px(0),highlightBlendMode:'screen',highlightColor:rgbOf(f.bevel.light),highlightOpacity:0.75,shadowBlendMode:'multiply',shadowColor:rgbOf(f.bevel.dark),shadowOpacity:0.75};
  if(f.satin.on)E.satin=Object.assign(B(f.satin),{blendMode:'multiply',color:rgbOf(f.satin.color),angle:nn(f.satin.angle,120),distance:px(f.satin.distance),size:px(f.satin.distance),invert:true,antialiased:true});
  if(f.colorOverlay.on)E.solidFill=[Object.assign(B(f.colorOverlay),{blendMode:OUT[f.colorOverlay.blend==='normal'?'source-over':f.colorOverlay.blend]||'normal',color:rgbOf(f.colorOverlay.color)})];
  if(f.gradientOverlay.on){const g=f.gradientOverlay;E.gradientOverlay=[Object.assign(B(g),{blendMode:'normal',angle:nn(g.angle,90),type:g.type==='radial'?'radial':'linear',scale:1,reverse:false,dither:false,align:true,gradient:{type:'solid',name:'Custom',smoothness:1,colorStops:[{color:rgbOf(g.c1),location:0,midpoint:0.5},{color:rgbOf(g.c2),location:1,midpoint:0.5}],opacityStops:[{opacity:1,location:0,midpoint:0.5},{opacity:1,location:1,midpoint:0.5}]}})]}
  return E;
}
const RN=['reds','yellows','greens','cyans','blues','magentas'],SN=[...RN,'whites','neutrals','blacks'];
function adjIn(a){
  if(!a||!a.type)return null;let k=null,q={};const T=a.type,h=a.channels||[];
  if(T==='brightness/contrast'){k='brightness';q={b:a.brightness,c:a.contrast,legacy:a.useLegacy}}
  else if(T==='levels'){k='levels';const c=(z)=>z?[z.shadowInput,z.midtoneInput,z.highlightInput,z.shadowOutput,z.highlightOutput]:undefined;q={rgb:c(h[0]||a.rgb),r:c(h[1]||a.red),g:c(h[2]||a.green),b:c(h[3]||a.blue)}}
  else if(T==='curves'){k='curves';const c=(z,i)=>z&&z.length?z.map(s=>[s.input,s.output]):a.values&&a.values[i]&&a.values[i].length===256?Array.from({length:18},(_,n)=>[n*15,a.values[i][n*15]]):undefined;q={rgb:c(h[0]||a.rgb,0),r:c(h[1]||a.red,1),g:c(h[2]||a.green,2),b:c(h[3]||a.blue,3)}}
  else if(T==='exposure'){k='exposure';q={e:a.exposure,o:a.offset,g:a.gamma}}else if(T==='vibrance'){k='vibrance';q={v:a.vibrance,s:a.saturation}}
  else if(T==='hue/saturation'){k='huesat';const c=(z)=>z?[z.hue,z.saturation,z.lightness]:undefined;q={m:c(a.master),col:!!a.colorize};for(const n of RN)q[n]=c(a[n]);if(a.colorize){const z=a.colorization||a.master||{};q.c=[((nn(z.hue,0)%360)+360)%360,z.saturation,z.lightness];if(a.colorization&&a.master)q.m=c(a.master)}}
  else if(T==='color balance'){k='balance';const c=(z)=>z?[z.cyanRed,z.magentaGreen,z.yellowBlue]:undefined;q={sh:c(a.shadows),mid:c(a.midtones),hi:c(a.highlights),lum:a.preserveLuminosity}}
  else if(T==='black & white'){k='bw';for(const n of RN)q[n]=a[n];q.tint=!!a.useTint;q.color=hexOf(a.tintColor,'#e1d3b3')}
  else if(T==='photo filter'){k='photo';q={color:hexOf(a.color,'#ec8a00'),den:a.density<=1&&a.density>0?a.density*100:a.density,lum:a.preserveLuminosity}}
  else if(T==='channel mixer'){k='mixer';const c=(z)=>z?[z.red,z.green,z.blue,z.constant]:undefined;q={r:c(a.red),g:c(a.green),b:c(a.blue),gray:c(a.gray),mono:!!a.monochrome}}
  else if(T==='invert')k='invert';else if(T==='posterize'){k='posterize';q={n:a.levels}}else if(T==='threshold'){k='threshold';q={t:a.level}}
  else if(T==='gradient map'&&a.gradientType!=='noise'){k='gradmap';q={stops:(a.colorStops||[]).map(s=>({p:s.location,c:hexOf(s.color)})),rev:!!a.reverse}}
  else if(T==='selective color'){k='selcolor';for(const n of SN)if(a[n])q[n]=[a[n].c,a[n].m,a[n].y,a[n].k];q.abs=a.mode==='absolute'}
  else if(T==='color lookup'&&a.lut3DFileData&&a.lutFormat==='cube'){try{const t=window.SupAdjust.parseCube(new TextDecoder().decode(a.lut3DFileData));if(t){k='lookup';q=Object.assign({file:a.lut3DFileName||'LUT',amt:100},t)}}catch(e){}}
  return k?window.SupAdjust.clean({k,p:q}):null;
}
function adjOut(A){
  const p=A.p,lv=(z)=>({shadowInput:Math.round(z[0]),midtoneInput:z[1],highlightInput:Math.round(z[2]),shadowOutput:Math.round(z[3]),highlightOutput:Math.round(z[4])}),cv=(z)=>z.map(s=>({input:Math.round(s[0]),output:Math.round(s[1])})),hs=(z)=>({hue:Math.round(z[0]),saturation:Math.round(z[1]),lightness:Math.round(z[2])}),cb=(z)=>({cyanRed:Math.round(z[0]),magentaGreen:Math.round(z[1]),yellowBlue:Math.round(z[2])}),mx=(z)=>({red:Math.round(z[0]),green:Math.round(z[1]),blue:Math.round(z[2]),constant:Math.round(z[3])});
  switch(A.k){
    case 'brightness':return {type:'brightness/contrast',brightness:Math.round(p.b),contrast:Math.round(p.c),meanValue:127,useLegacy:!!p.legacy,labColorOnly:false,auto:false};
    case 'levels':return {type:'levels',presetKind:1,presetFileName:'',channels:['rgb','r','g','b'].map(c=>lv(p[c]))};
    case 'curves':return {type:'curves',presetKind:1,presetFileName:'',channels:['rgb','r','g','b'].map(c=>cv(p[c]))};
    case 'exposure':return {type:'exposure',presetKind:1,presetFileName:'',exposure:p.e,offset:p.o,gamma:p.g};case 'vibrance':return {type:'vibrance',vibrance:Math.round(p.v),saturation:Math.round(p.s)};
    case 'huesat':{const o={type:'hue/saturation',presetKind:1,presetFileName:'',colorize:!!p.col,colorization:hs(p.c),master:hs(p.m)},R=[[315,345,15,45],[15,45,75,105],[75,105,135,165],[135,165,195,225],[195,225,255,285],[255,285,315,345]];RN.forEach((n,i)=>{o[n]=Object.assign({a:R[i][0],b:R[i][1],c:R[i][2],d:R[i][3]},hs(p[n]))});return o}
    case 'balance':return {type:'color balance',shadows:cb(p.sh),midtones:cb(p.mid),highlights:cb(p.hi),preserveLuminosity:p.lum};
    case 'bw':{const o={type:'black & white',useTint:p.tint,tintColor:rgbOf(p.color),presetKind:1,presetFileName:''};for(const n of RN)o[n]=Math.round(p[n]);return o}
    case 'photo':return {type:'photo filter',color:rgbOf(p.color),density:Math.round(p.den)/100,preserveLuminosity:p.lum};
    case 'mixer':return {type:'channel mixer',presetKind:1,presetFileName:'',monochrome:p.mono,red:mx(p.r),green:mx(p.g),blue:mx(p.b),gray:mx(p.gray)};
    case 'invert':return {type:'invert'};case 'posterize':return {type:'posterize',levels:p.n};case 'threshold':return {type:'threshold',level:Math.round(p.t)};
    case 'gradmap':return {type:'gradient map',name:'Custom',gradientType:'solid',dither:false,reverse:p.rev,smoothness:0,colorStops:p.stops.map(s=>({color:rgbOf(s.c),location:s.p,midpoint:0.5})),opacityStops:[{opacity:1,location:0,midpoint:0.5},{opacity:1,location:1,midpoint:0.5}],roughness:1,colorModel:'rgb',randomSeed:0,restrictColors:false,addTransparency:false,min:[0,0,0,0],max:[1,1,1,1]};
    case 'selcolor':{const o={type:'selective color',mode:p.abs?'absolute':'relative'};for(const n of SN)o[n]={c:Math.round(p[n][0]),m:Math.round(p[n][1]),y:Math.round(p[n][2]),k:Math.round(p[n][3])};return o}
  }
  return null; // Color Lookup and Temperature have no equal in the file format
}
// Photoshop text → editable text. Its own picture stays until the words are changed.
const famOf=(n)=>{let f=String(n||'Arial').replace(/(MT|PS)$/,'').replace(/[-,].*$/,'').replace(/(PSMT|PS|MT)$/,'').replace(/([a-z])([A-Z])/g,'$1 $2').trim();return f||'Arial'};
function textIn(L){
  const t=L.text;if(!t||!t.text||t.orientation==='vertical')return null;const M=t.transform&&t.transform.length===6?t.transform:[1,0,0,1,0,0];if(Math.abs(M[1])>0.01||Math.abs(M[2])>0.01)return null;
  const ky=Math.abs(M[3])||1,kx=M[0]/ky,str=String(t.text).replace(/\r\n?|\u0003/g,'\n'),st=(s)=>{const f=String(s.font&&s.font.name||'');const o={};if(f)o.font="'"+famOf(f)+"', Arial, sans-serif";if(s.fontSize)o.size=Math.round(s.fontSize*ky*100)/100;if(s.fillColor)o.color=hexOf(s.fillColor);if(f||s.fauxBold!=null)o.bold=/bold|black|heavy/i.test(f)||!!s.fauxBold;if(f||s.fauxItalic!=null)o.italic=/italic|oblique/i.test(f)||!!s.fauxItalic;if(s.underline!=null)o.underline=!!s.underline;if(s.strikethrough!=null)o.strike=!!s.strikethrough;if(s.fontCaps!=null)o.caps=s.fontCaps===2;if(s.tracking)o.tracking=Math.round(s.tracking/1000*(s.fontSize||12)*ky*100)/100;if(s.baselineShift)o.baseline=s.baselineShift*ky;return o};
  const s0=Object.assign({},t.style,((t.styleRuns||[])[0]||{}).style),base=Object.assign({font:'Arial, sans-serif',size:12*ky,color:'#000000'},st(s0)),box=t.shapeType==='box'&&t.boxBounds,al={left:'left',right:'right',center:'center'}[(t.paragraphStyle||{}).justification]||(/justify/.test((t.paragraphStyle||{}).justification||'')?'justify':'left'),lead=s0.autoLeading===false&&s0.leading?s0.leading/(s0.fontSize||12):1.2;
  const o=Object.assign({v:2,str,align:box?al:al==='justify'?'left':al,leading:Math.round(lead*1000)/1000,scaleX:Math.round(kx*nn(s0.horizontalScale,1)*1000)/10,scaleY:Math.round(nn(s0.verticalScale,1)*1000)/10,x:M[4]-(L.left||0),y:M[5]-(L.top||0)},base);
  if(box){o.boxW=(t.boxBounds[2]-t.boxBounds[0])*ky;o.boxH=(t.boxBounds[3]-t.boxBounds[1])*ky;o.x+=t.boxBounds[0]*M[0];o.y+=t.boxBounds[1]*ky}
  if(t.warp&&t.warp.style&&t.warp.style!=='none')o.warp={style:t.warp.style,bend:+t.warp.value||0,h:+t.warp.perspective||0,v:+t.warp.perspectiveOther||0,dir:t.warp.rotate==='vertical'?'v':'h'};
  if(t.styleRuns&&t.styleRuns.length>1)o.runs=t.styleRuns.slice(0,2000).map(r=>Object.assign({n:r.length},st(r.style||{})));
  return C().cleanText(o);
}
/* ---------------- open ---------------- */
async function open(file){
  loader(true);
  try{
    const ag=await lib();
    if(file.size>1024*1024*1024){loader(false);toast('This PSD is over 1 GB — too big to open here');return}
    const buf=await file.arrayBuffer();
    // check the header before decoding anything: a damaged or hostile file can claim huge sizes
    const dv=new DataView(buf);
    if(buf.byteLength<26||dv.getUint32(0)!==0x38425053){loader(false);toast('That isn’t a Photoshop file');return}
    const hH=dv.getUint32(14),hW=dv.getUint32(18);
    if(!hW||!hH||hW>8192||hH>8192){loader(false);toast(hW>8192||hH>8192?'This PSD is larger than 8192 px — too big to open here':'Could not open this PSD file');return}
    // then read only the layer list and check every layer's size and the layer count
    const meta=ag.readPsd(buf,{skipThumbnail:true,skipLayerImageData:true,skipCompositeImageData:true});
    let nLayers=0,px=0,tooBig=false;
    (function walk(a,d){for(const L of a||[]){nLayers++;if(d>24){tooBig=true;return}const w=(L.right|0)-(L.left|0),h=(L.bottom|0)-(L.top|0);if(w>16384||h>16384)tooBig=true;px+=Math.max(0,w)*Math.max(0,h);if(L.children)walk(L.children,d+1)}})(meta.children,0);
    if(tooBig||nLayers>2000||px>1.5e9){loader(false);toast('This PSD has more or larger layers than the editor can hold');return}
    const psd=ag.readPsd(buf,{skipThumbnail:true});
    const W=psd.width,H=psd.height;
    if(!W||!H)throw new Error('empty');
    let skipped=0;
    const toPng=(cv)=>cv.toDataURL('image/png');
    const global=psd.imageResources&&psd.imageResources.globalAngle;
    const maskOf=(m)=>{
      if(!m||!m.canvas)return m&&m.defaultColor===0?(()=>{const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,W,H);return toPng(c)})():null;
      const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');
      const dc=m.defaultColor==null?255:m.defaultColor;g.fillStyle=`rgb(${dc},${dc},${dc})`;g.fillRect(0,0,W,H);
      g.drawImage(m.canvas,m.left||0,m.top||0);return toPng(c);
    };
    const common=(L)=>{const m=L.mask&&!L.mask.fromVectorData?L.mask:null,png=maskOf(m),ext={};if(png&&m.disabled)ext.maskOff=true;const tag={red:'red',orange:'orange',yellow:'yellow',green:'green',blue:'blue',violet:'violet',gray:'gray'}[L.layerColor];if(tag)ext.tag=tag;const bif=window.SupBlendIf&&window.SupBlendIf.fromPSD(L.blendingRanges);if(bif)ext.bif=bif;
      return {name:L.name||'Layer',opacity:L.opacity==null?1:L.opacity,visible:!L.hidden,clip:!!L.clipping,mask:png,maskDensity:m&&m.userMaskDensity!=null?Math.round(m.userMaskDensity*100):100,maskFeather:m&&m.userMaskFeather||0,ext}};
    const conv=(L)=>{
      const base=common(L);
      if(L.children)return Object.assign(base,{type:'group',collapsed:L.opened===false,blend:!L.blendMode||L.blendMode==='pass through'?undefined:BL(L.blendMode),children:L.children.map(conv).filter(Boolean)});
      const more={blend:IN[L.blendMode]||'source-over',fill:L.fillOpacity==null?1:L.fillOpacity,locked:!!(L.protected&&L.protected.composite&&L.protected.position)},blank=()=>{const c=document.createElement('canvas');c.width=c.height=1;return toPng(c)};
      if(L.adjustment){const adj=adjIn(L.adjustment);if(!adj){skipped++;return null}return Object.assign(base,more,{x:0,y:0,w:1,h:1,png:blank(),adj})}
      if(L.vectorFill&&L.vectorFill.type==='color'&&!L.vectorMask)return Object.assign(base,more,{x:0,y:0,w:1,h:1,png:blank(),fillSpec:{t:'solid',color:hexOf(L.vectorFill.color)}});
      if(!L.canvas||!L.canvas.width||!L.canvas.height){skipped++;return null}
      let textSpec;try{textSpec=textIn(L)||undefined}catch(e){console.warn(e)}
      return Object.assign(base,more,{x:L.left||0,y:L.top||0,w:L.canvas.width,h:L.canvas.height,png:toPng(L.canvas),fx:fxIn(L.effects,global),textSpec});
    };
    let layers=(psd.children||[]).map(conv).filter(Boolean);
    if(!layers.length&&psd.canvas)layers=[{name:'Background',x:0,y:0,png:toPng(psd.canvas),visible:true,opacity:1,blend:'source-over'}];
    if(!layers.length)throw new Error('no layers');
    const name=(file.name||'Photoshop file').replace(/\.psd$/i,'');
    try{window.SupWork&&window.SupWork.room()}catch(e){}
    C().applyProject({app:'supreme-editor',v:2,docW:W,docH:H,docName:name,layers});
    const n=countLayers(layers);
    setTimeout(()=>toast(`Opened ${name}.psd · ${n} layer${n===1?'':'s'}`+(skipped?` · ${skipped} empty or unknown layer${skipped===1?'':'s'} left out`:'')),900);
  }catch(e){console.warn(e);loader(false);toast(/load failed/.test(e.message)?'Could not load the PSD reader — check your connection':'Could not open this PSD file')}
}
function countLayers(arr){let n=0;for(const L of arr){if(L.children)n+=countLayers(L.children);else n++}return n}

/* ---------------- save ---------------- */
function maskOut(L){ // Supreme masks: white shows, black hides — same as Photoshop
  if(!L.mask)return undefined;const m={canvas:C().flatMask(L.mask),left:0,top:0,defaultColor:/^#f|255/i.test(String(C().maskEdge(L.mask)))?255:0};
  if(L.maskOff)m.disabled=true;if(L.maskDensity!=null&&L.maskDensity<100)m.userMaskDensity=L.maskDensity/100;if(L.maskFeather>0)m.userMaskFeather=L.maskFeather;return m;
}
// what the layer looks like before its mask, effects, opacity and blending
function plain(L){
  if(!L.rot&&!(L.mods&&L.mods.some(q=>q&&q.on!==false))&&Number.isInteger(L.x||0)&&Number.isInteger(L.y||0))return {canvas:L.canvas,left:L.x||0,top:L.y||0};
  const c=document.createElement('canvas');c.width=S().docW;c.height=S().docH;C().drawUnit(c.getContext('2d'),[Object.assign({},L,{opacity:1,fill:1,blend:'source-over',mask:null,visible:true,clip:false,fx:null})]);const b=C().alphaBounds(c,0);if(!b)return {canvas:c,left:0,top:0};
  const t=document.createElement('canvas');t.width=b.w;t.height=b.h;t.getContext('2d').drawImage(c,-b.x,-b.y);return {canvas:t,left:b.x,top:b.y};
}
let baked=0;
function exportItem(L){
  const base={name:L.name||'Layer',hidden:L.visible===false,opacity:L.opacity==null?1:L.opacity,clipping:!!L.clip,mask:maskOut(L)};if(L.tag)base.layerColor=L.tag;if(L.bif&&window.SupBlendIf){const q=window.SupBlendIf.toPSD(L);if(q)base.blendingRanges=q}
  if(L.type==='group'){const g=!L.blend||L.blend==='pass-through';return Object.assign(base,{opened:!L.collapsed,blendMode:g?'pass through':OUT[L.blend==='normal'?'source-over':L.blend]||'normal',children:(L.children||[]).map(exportItem)})}
  base.blendMode=OUT[L.blend||'source-over']||'normal';if(L.locked)base.protected={transparency:true,composite:true,position:true};
  if(L.adj){const a=adjOut(L.adj);if(a)return Object.assign(base,{adjustment:a});baked++;return Object.assign(base,{hidden:true,name:base.name+' (not in Photoshop)'})}
  if(L.fillSpec&&L.fillSpec.t==='solid')return Object.assign(base,{vectorFill:{type:'color',color:rgbOf(L.fillSpec.color)},canvas:L.canvas,left:0,top:0});
  return Object.assign(base,plain(L),{fillOpacity:L.fill==null?1:L.fill,effects:fxOut(L.fx)});
}
async function save(){
  loader(true);
  try{
    const ag=await lib();
    try{window.SupText&&window.SupText.finish()}catch(e){}const st=S();baked=0;if(window.SupPlug)await window.SupPlug.sure(()=>C().getFlatCanvas());
    const psd={width:st.docW,height:st.docH,canvas:C().getFlatCanvas(),children:st.layers.map(exportItem)};
    const buf=ag.writePsd(psd,{generateThumbnail:true});
    const blob=new Blob([buf],{type:'image/vnd.adobe.photoshop'});
    const slug=((st.docName||'supreme').replace(/[^\w\- ]+/g,'').trim()||'supreme');
    const url=URL.createObjectURL(blob);
    loader(false);
    const a=document.createElement('a');a.href=url;a.download=slug+'.psd';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),60000);if(baked)toast('Saved. '+baked+' adjustment'+(baked>1?'s have':' has')+' no Photoshop equal and '+(baked>1?'are':'is')+' hidden in the file');
  }catch(e){console.warn(e);loader(false);toast(/load failed/.test(e.message)?'Could not load the PSD writer — check your connection':'Could not save as PSD')}
}

/* ---------------- brushes (.abr) ---------------- */
async function brushes(file){
  loader(true);
  try{const ag=await lib();if(file.size>200*1048576)throw new Error('too big');const r=ag.readAbr(new Uint8Array(await file.arrayBuffer())),by=new Map((r.samples||[]).map(s=>[s.id,s])),out=[],used=new Set();
    const tip=(s,name)=>{if(!s||!s.bounds||!(s.bounds.w>0)||!(s.bounds.h>0)||s.bounds.w*s.bounds.h>4e7)return;const c=document.createElement('canvas');c.width=s.bounds.w;c.height=s.bounds.h;const g=c.getContext('2d'),im=g.createImageData(c.width,c.height),n=Math.min(s.alpha.length,c.width*c.height);for(let i=0;i<n;i++)im.data[i*4+3]=s.alpha[i];g.putImageData(im,0,0);out.push({name:String(name||'Brush').slice(0,40),canvas:c})};
    for(const b of r.brushes||[]){const s=b.shape&&b.shape.type==='sampled'?by.get(b.shape.sampledData):null;if(s){used.add(s.id);tip(s,b.name||b.shape.name);const o=out[out.length-1];if(o&&b.shape.spacingOn&&b.shape.spacing)o.spacing=Math.round(b.shape.spacing*(b.shape.spacing<=10?100:1))}}
    for(const s of r.samples||[])if(!used.has(s.id))tip(s,'Brush '+(out.length+1));loader(false);
    if(!out.length)return toast('No picture brushes in that file (only plain round ones)');const n=window.SupBrushX.addTips(out);toast(n+' brush'+(n===1?'':'es')+' added — pick them under Tip in the Brush options');
  }catch(e){console.warn(e);loader(false);toast(/load failed/.test(e.message)?'Could not load the brush reader — check your connection':'Couldn’t read those brushes')}
}

/* ---------------- wiring ---------------- */
function boot(){
  // every way a file comes in (File › Open, drag-and-drop, paste) goes through loadFile
  try{
    const core=window.SupCore,orig=core.loadFile;
    if(orig&&!orig.__psd){const w=function(f){if(f&&(/\.ps[db]$/i.test(f.name||'')||f.type==='image/vnd.adobe.photoshop'))return open(f);if(f&&/\.abr$/i.test(f.name||''))return brushes(f);return orig.apply(this,arguments)};w.__psd=true;core.loadFile=w}
  }catch(e){}
  try{const fi=document.getElementById('fileInput');if(fi)fi.accept='image/*,video/*,.psd,.json,.abr,image/vnd.adobe.photoshop'}catch(e){}
  try{
    const M=window.SupUI&&window.SupUI.MENUS,file=M&&M.find(m=>m.label==='File');
    if(file&&!file.items.some(i=>i.label==='Open PSD…')){
      const at=file.items.findIndex(i=>i.label==='Open project…');
      file.items.splice(at+1,0,{label:'Open PSD…',fn:pickPsd},{label:'Save as PSD…',fn:save});
    }
  }catch(e){}
}
function pickPsd(){
  const i=document.createElement('input');i.type='file';i.accept='.psd,image/vnd.adobe.photoshop';
  i.onchange=()=>{if(i.files[0])open(i.files[0])};i.click();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupPSD={open,save,brushes,_t:{adjIn,adjOut,fxIn,fxOut,textIn,hexOf},pick:pickPsd};
})();
