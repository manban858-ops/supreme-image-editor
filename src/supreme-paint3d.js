/* Supreme 3D paint — painting straight onto models in the 3D Studio.
   A stroke is drawn in the flat layout (UV) of the model: every spot of the picture asks where it is on the screen, whether it can be seen from
   here, and how far it is from the stroke. That runs on the graphics chip; at the end of a stroke the changed part is read back for undo and saving.
   Needs supreme-studio3d.js (window.Sup3DKit) and supreme-uv.js. Exposes window.SupPaint3D. */
(function(){
"use strict";
const K=()=>window.Sup3DKit,C=()=>window.SupCore,S=()=>window.Sup,U=()=>window.SupUV;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h==null?w:h;return c},clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d)=>{const n=parseFloat(v);return isFinite(n)?n:d};
let P=null; // the running session

/* ---------------- painted pictures ---------------- */
/* Kept as tiles that the steps of the history share; a material holds only a short name ("paint:12"). */
const PICS=new Map(),TILE=256;let picN=0;
const cutTile=(cv,x,y)=>{const t=mk(Math.min(TILE,cv.width-x*TILE),Math.min(TILE,cv.height-y*TILE));t.getContext('2d').drawImage(cv,-x*TILE,-y*TILE);return t};
function picNew(cv){const n=Math.ceil(cv.width/TILE),m=Math.ceil(cv.height/TILE),tiles=[];for(let y=0;y<m;y++)for(let x=0;x<n;x++)tiles.push(cutTile(cv,x,y));const key='paint:'+(++picN);PICS.set(key,{w:cv.width,h:cv.height,n,tiles,url:null});return key}
function picNext(key,cv,b){const p=PICS.get(key),tiles=p.tiles.slice(),m=Math.ceil(p.h/TILE);for(let y=Math.max(0,Math.floor(b.y/TILE));y<=Math.min(m-1,Math.floor((b.y+b.h-1)/TILE));y++)for(let x=Math.max(0,Math.floor(b.x/TILE));x<=Math.min(p.n-1,Math.floor((b.x+b.w-1)/TILE));x++)tiles[y*p.n+x]=cutTile(cv,x,y);const k='paint:'+(++picN);PICS.set(k,{w:p.w,h:p.h,n:p.n,tiles,url:null});return k}
function picCanvas(key){const p=PICS.get(key);if(!p)return null;const o=p.ref&&p.ref.deref&&p.ref.deref();if(o)return o;const c=mk(p.w,p.h),g=c.getContext('2d');p.tiles.forEach((t,i)=>g.drawImage(t,(i%p.n)*TILE,((i/p.n)|0)*TILE));if(window.WeakRef)p.ref=new WeakRef(c);return c}
function picURL(key){const p=PICS.get(key);if(!p)return null;if(!p.url)p.url=picCanvas(key).toDataURL('image/png');return p.url}
function picThumb(key){const p=PICS.get(key);if(!p)return '';if(!p.th){const c=mk(112),g=c.getContext('2d'),s=picCanvas(key);g.imageSmoothingQuality='high';g.drawImage(s,0,0,112,112);p.th=c.toDataURL('image/png')}return p.th}
// saving wants files; writing them ahead keeps the page responsive
async function flush(){const st=K().st;if(!st)return;for(const o of K().userObjects()){const M=K().info(o).mat;if(!M)continue;for(const s of K().SLOTS){const p=typeof M[s]==='string'&&PICS.get(M[s]);if(!p||p.url)continue;const b=await new Promise(r=>picCanvas(M[s]).toBlob(r,'image/png'));if(!b)continue;p.url=await new Promise((r,j)=>{const f=new FileReader();f.onload=()=>r(f.result);f.onerror=j;f.readAsDataURL(b)})}}}
// pictures no step of the history needs any more are let go
function prune(){const st=K().st,used=new Set(),look=(s)=>{for(const m of String(s).matchAll(/paint:\d+/g))used.add(m[0])};if(st){for(const h of st.hist){look(h.s);for(const c of h.paint||[])look(JSON.stringify(c))}for(const o of K().userObjects()){const M=K().info(o).mat;if(M)look(JSON.stringify(M))}}if(window.__s3dLast)look(window.__s3dLast.s);if(P)for(const s of P.sets)for(const c of Object.values(s.ch))if(c.key)used.add(c.key);for(const k of [...PICS.keys()])if(!used.has(k))PICS.delete(k)}

/* ---------------- what can be painted ---------------- */
const CH={ // name of the channel → slot of the material, and what its picture starts with
  color:{slot:'map',label:'Color',kind:'color'},rough:{slot:'roughMap',label:'Roughness',kind:'data'},metal:{slot:'metalMap',label:'Metal',kind:'data'},glow:{slot:'emisMap',label:'Glow',kind:'color'},bump:{slot:'bump',label:'Height',kind:'data'}};
const TOOLS=[['brush','Brush','brush','Paint (B)'],['erase','Erase','eraser','Bring back what was there before you painted (E)'],['soften','Soften','droplet','Blur the paint (O)'],['smear','Smear','hand','Push the paint along (M)'],['clone','Clone','stamp','Copy from another spot: Alt-click where to copy from (S)'],['decal','Picture','image','Put a layer or a picture file on the surface (D)'],['fill','Fill','paint-bucket','Fill the object, a connected part or a piece of the layout (G)'],['pick','Pick','pipette','Pick a color from the model (I, or Alt with the brush)']];
const LSK='sup3dPaint',DEF=()=>({tool:'brush',size:40,hard:.8,op:1,on:{color:true},color:'#d8432f',rough:.5,metal:1,glow:'#ffb040',bump:1,sym:{x:false,y:false,z:false},through:false,tex:2048,fill:'object',press:'size',recent:[],blend:0,decal:{rot:0,keep:true}});
function prefs(){const d=DEF();let o=null;try{o=JSON.parse(localStorage.getItem(LSK)||'null')}catch(e){}if(!o||typeof o!=='object')return d;const hex=(v,f)=>/^#[0-9a-f]{6}$/i.test(v)?v:f,u=(v,f)=>isFinite(v)?clamp(+v,0,1):f;
  if(TOOLS.some(t=>t[0]===o.tool)&&o.tool!=='clone'&&o.tool!=='decal')d.tool=o.tool;d.size=clamp(num(o.size,40),1,600);d.hard=u(o.hard,.8);d.op=Math.max(.01,u(o.op,1));d.color=hex(o.color,d.color);d.glow=hex(o.glow,d.glow);for(const k of ['rough','metal','bump'])d[k]=u(o[k],d[k]);if(o.on&&typeof o.on==='object'){d.on={};for(const k in CH)if(o.on[k]===true)d.on[k]=true;if(!Object.keys(d.on).length)d.on={color:true}}
  if(o.sym)for(const a of 'xyz')d.sym[a]=!!o.sym[a];d.through=!!o.through;d.tex=[512,1024,2048,4096].includes(+o.tex)?+o.tex:2048;if(['object','part','island'].includes(o.fill))d.fill=o.fill;if(['size','opacity','none'].includes(o.press))d.press=o.press;if(Array.isArray(o.recent))d.recent=o.recent.filter(c=>/^#[0-9a-f]{6}$/i.test(c)).slice(0,14);return d}
const save=()=>{try{const {tool,size,hard,op,on,color,rough,metal,glow,bump,sym,through,tex,fill,press,recent}=P.o;localStorage.setItem(LSK,JSON.stringify({tool,size,hard,op,on,color,rough,metal,glow,bump,sym,through,tex,fill,press,recent}))}catch(e){}};
const rgb=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255),hexOf=(r,g,b)=>'#'+[r,g,b].map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,'0')).join('');
const valueOf=(ch)=>{const o=P.o;if(ch==='color')return rgb(o.color);if(ch==='glow')return rgb(o.glow);const v=o[ch];return [v,v,v]};

/* ---------------- shaders ---------------- */
const VERT=`precision highp float;in vec3 aP;in vec3 aN;in vec2 aU;uniform mat4 uW,uV,uVP;out vec4 vC;out vec3 vN;out vec3 vP;out vec2 vU;
void main(){vec4 w=uW*vec4(aP,1.);vC=uVP*w;vP=(uV*w).xyz;vN=mat3(uV)*(mat3(uW)*aN);vU=aU;gl_Position=vec4(aU*2.-1.,0.,1.);}`;
const QUAD=`precision highp float;in vec3 position;out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
// how much of the stroke a spot gets: distance on the screen to the line the pointer took, whether it is visible, whether it faces us
const COVER=`uniform vec2 uR;uniform vec4 uA,uB;uniform float uHard,uFar,uPx,uFace;uniform bool uThru;uniform sampler2D tDepth;
float unp(vec4 v){return dot(v,(255./256.)/vec4(16777216.,65536.,256.,1.));}
float cover(vec2 s){vec2 ab=uB.xy-uA.xy;float L=dot(ab,ab),t=L>0.?clamp(dot(s-uA.xy,ab)/L,0.,1.):0.,r=mix(uA.z,uB.z,t),d=length(s-uA.xy-ab*t);float e=max(r*(1.-uHard),max(fwidth(d),1e-3)),x=clamp((r-d)/e,0.,1.);float a=(uHard<.98?x*x*(3.-2.*x):x)*mix(uA.w,uB.w,t);if(a<=0.)return 0.;
 if(uThru)return a;float z=-vP.z;vec3 n=normalize(vN),v=normalize(-vP);float f=dot(n,v);if(uFace>.5)f=abs(f);a*=smoothstep(.06,.24,f);if(a<=0.)return 0.;
 float tn=sqrt(max(0.,1.-f*f))/max(abs(f),.08),b=z*.0015+z*uPx*(1.+tn*1.6),q=0.;vec2 o=.75/uR,c=s/uR;for(int i=0;i<4;i++){float zs=unp(texture(tDepth,c+vec2(i%2==0?-o.x:o.x,i<2?-o.y:o.y)))*uFar;q+=zs<=0.||z<=zs+b?.25:0.;}return a*q;}
vec2 scr(){return (vC.xy/vC.w*.5+.5)*uR;}`;
const HEAD=`precision highp float;precision highp int;in vec4 vC;in vec3 vN;in vec3 vP;in vec2 vU;out vec4 o;`;
const FRAG={
  mask:HEAD+COVER+`uniform int uKind;uniform sampler2D tSrc;uniform vec2 uOff;uniform vec4 uDec;uniform vec2 uCS;
void main(){if(vC.w<=0.)discard;vec2 s=scr();
 if(uKind==2){vec2 d=(s-uA.xy);d=vec2(d.x*uCS.x+d.y*uCS.y,-d.x*uCS.y+d.y*uCS.x)/uDec.xy+.5;if(any(lessThan(d,vec2(0.)))||any(greaterThan(d,vec2(1.))))discard;vec4 c=texture(tSrc,d);float a=c.a*cover(uA.xy);if(a<=0.)discard;o=vec4(c.a>0.?c.rgb/c.a:c.rgb,a);return;}
 float a=cover(s);if(a<=0.)discard;if(uKind==1){vec4 c=texture(tSrc,(s+uOff)/uR);if(c.a<.5)discard;o=vec4(c.rgb,a);}else o=vec4(1.,1.,1.,a);}`,
  full:HEAD+`void main(){o=vec4(1.);}`,
  soften:HEAD+COVER+`uniform sampler2D tCur;uniform float uK,uRad;void main(){if(vC.w<=0.)discard;float a=cover(scr());if(a<=0.)discard;vec2 u=gl_FragCoord.xy/vec2(textureSize(tCur,0)),p=uRad/vec2(textureSize(tCur,0));vec4 c=texture(tCur,u),q=c*2.;float w=2.;for(int i=0;i<12;i++){float g=float(i)*2.39996,r=sqrt((float(i)+.5)/12.);q+=texture(tCur,u+vec2(cos(g),sin(g))*r*p)*(1.2-r);w+=1.2-r;}o=mix(c,q/w,a*uK);}`,
  smear:HEAD+COVER+`uniform sampler2D tCur,tNear;uniform float uK;uniform vec2 uD;void main(){if(vC.w<=0.)discard;vec2 s=scr();float a=cover(s);if(a<=0.)discard;vec2 dx=dFdx(s),dy=dFdy(s);float D=dx.x*dy.y-dx.y*dy.x;ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(tCur,p,0);if(abs(D)<1e-7){o=c;return;}
 vec2 t=-vec2(uD.x*dy.y-uD.y*dy.x,dx.x*uD.y-dx.y*uD.x)/D;float L=length(t);if(L>64.)t*=64./L;vec2 n=vec2(textureSize(tCur,0)),q=gl_FragCoord.xy+t;vec4 m=texelFetch(tNear,p,0),k=texelFetch(tNear,ivec2(clamp(q,vec2(0.),n-1.)),0);if(k.a<.5||abs(k.b-m.b)>.001){o=c;return;}o=mix(c,texture(tCur,q/n),a*uK);}`,
  id:HEAD+`uniform float uId;void main(){ivec2 p=ivec2(gl_FragCoord.xy);o=vec4(128./255.,128./255.,uId,1.);}`,
  grow:`precision highp float;precision highp int;in vec2 vU;out vec4 o;uniform sampler2D tA;uniform int uStep;void main(){ivec2 p=ivec2(gl_FragCoord.xy),N=textureSize(tA,0);vec4 b=texelFetch(tA,p,0);if(b.a>.5&&b.r==128./255.&&b.g==128./255.){o=b;return;}float best=b.a>.5?length(round(b.rg*255.)-128.):1e9;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;ivec2 q=p+ivec2(x,y)*uStep;if(q.x<0||q.y<0||q.x>=N.x||q.y>=N.y)continue;vec4 c=texelFetch(tA,q,0);if(c.a<.5)continue;vec2 d=round(c.rg*255.)-128.+vec2(x,y)*float(uStep);float l=length(d);if(l<best&&l<24.){best=l;b=vec4((d+128.)/255.,c.b,1.);}}o=b;}`,
  mix:`precision highp float;precision highp int;in vec2 vU;out vec4 o;uniform sampler2D tBase,tMask,tNear,tBack;uniform vec3 uCol;uniform float uOp;uniform int uKind,uBlend;
vec3 bl(vec3 b,vec3 c){if(uBlend==1)return b*c;if(uBlend==2)return 1.-(1.-b)*(1.-c);if(uBlend==3)return mix(2.*b*c,1.-2.*(1.-b)*(1.-c),step(.5,b));if(uBlend==4)return min(b+c,1.);if(uBlend==5)return max(b-c,0.);return c;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 n=texelFetch(tNear,p,0);if(n.a<.5){o=texelFetch(tBase,p,0);return;}ivec2 q=p+ivec2(round(n.rg*255.))-128;vec4 m=texelFetch(tMask,q,0);if(m.a<=0.)discard;vec4 b=texelFetch(tBase,q,0);float a=m.a*uOp;vec4 c=vec4(uCol,1.);if(uKind==1)c.rgb=m.rgb;else if(uKind==2)c=texelFetch(tBack,q,0);if(uKind!=2)c.rgb=bl(b.rgb,c.rgb);o=mix(b,c,a);}`,
  copy:`precision highp float;in vec2 vU;out vec4 o;uniform sampler2D tA;void main(){o=texelFetch(tA,ivec2(gl_FragCoord.xy),0);}`,
  put:`precision highp float;in vec2 vU;out vec4 o;uniform sampler2D tA;uniform vec4 uTo;void main(){o=texture(tA,(gl_FragCoord.xy-uTo.xy)/uTo.zw);}`,
  bake:HEAD+`uniform sampler2D tA;void main(){o=texture(tA,vN.xy);}`, // the old place of each spot arrives in the normal
};
const DEPTH_V=`precision highp float;in vec3 position;uniform mat4 modelViewMatrix,projectionMatrix;out float vZ;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vZ=-p.z;gl_Position=projectionMatrix*p;}`,DEPTH_F=`precision highp float;in float vZ;out vec4 o;uniform float uFar;vec4 pk(float v){vec4 r=vec4(fract(v*vec3(16777216.,65536.,256.)),v);r.yzw-=r.xyz*(1./256.);return r*(256./255.);}void main(){o=pk(clamp(vZ/uFar,0.,.9999));}`;
const ALB_V=`precision highp float;in vec3 position;in vec2 uv;uniform mat4 modelViewMatrix,projectionMatrix;out vec2 vT;void main(){vT=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,ALB_F=`precision highp float;in vec2 vT;out vec4 o;uniform sampler2D tA;uniform vec3 uC;uniform bool uH;void main(){vec4 c=uH?texture(tA,vT):vec4(1.);o=vec4(c.rgb*uC,1.);}`;

/* ---------------- graphics helpers ---------------- */
let G=null; // materials and the little scene used for all passes
function gpu(){
  const T=K().T;if(G&&G.r===K().st.renderer)return G;const raw=(v,f,un,opt)=>new T.RawShaderMaterial(Object.assign({glslVersion:T.GLSL3,vertexShader:v,fragmentShader:f,uniforms:un,depthTest:false,depthWrite:false,side:T.DoubleSide,blending:T.NoBlending},opt||{})),u=(o)=>{const r={};for(const k in o)r[k]={value:o[k]};return r},V4=()=>new T.Vector4(),V2=()=>new T.Vector2(),M4=()=>new T.Matrix4();
  const geo={uW:M4(),uV:M4(),uVP:M4()},cov={uR:V2(),uA:V4(),uB:V4(),uHard:1,uFar:1,uPx:.001,uFace:0,uThru:false,tDepth:null},over={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendEquationAlpha:T.MaxEquation,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,transparent:true};
  const m={mask:raw(VERT,FRAG.mask,u(Object.assign({uKind:0,tSrc:null,uOff:V2(),uDec:V4(),uCS:V2()},geo,cov)),over),full:raw(VERT,FRAG.full,u(geo),over),soften:raw(VERT,FRAG.soften,u(Object.assign({tCur:null,uK:1,uRad:3},geo,cov))),smear:raw(VERT,FRAG.smear,u(Object.assign({tCur:null,tNear:null,uK:1,uD:V2()},geo,cov))),id:raw(VERT,FRAG.id,u(Object.assign({uId:0},geo))),bake:raw(VERT,FRAG.bake,u(Object.assign({tA:null},geo))),
    grow:raw(QUAD,FRAG.grow,u({tA:null,uStep:1})),mix:raw(QUAD,FRAG.mix,u({tBase:null,tMask:null,tNear:null,tBack:null,uCol:new T.Vector3(),uOp:1,uKind:0,uBlend:0})),copy:raw(QUAD,FRAG.copy,u({tA:null})),put:raw(QUAD,FRAG.put,u({tA:null,uTo:V4()})),depth:raw(DEPTH_V,DEPTH_F,u({uFar:1}),{depthTest:true,depthWrite:true}),albedo:raw(ALB_V,ALB_F,u({tA:null,uC:new T.Vector3(1,1,1),uH:false}),{depthTest:true,depthWrite:true})};
  const scene=new T.Scene(),cam=new T.Camera(),quad=new T.Mesh(new T.PlaneGeometry(2,2),m.copy),tri=new T.Mesh(new T.BufferGeometry(),m.mask);quad.frustumCulled=tri.frustumCulled=false;scene.add(quad,tri);scene.matrixAutoUpdate=false;
  return G={r:K().st.renderer,m,scene,cam,quad,tri};
}
function target(n,h,o){const T=K().T;o=o||{};const t=new T.WebGLRenderTarget(n,h||n,{format:T.RGBAFormat,type:T.UnsignedByteType,depthBuffer:!!o.depth,stencilBuffer:false,generateMipmaps:false,minFilter:o.mip?T.LinearMipmapLinearFilter:o.near?T.NearestFilter:T.LinearFilter,magFilter:o.near?T.NearestFilter:T.LinearFilter});t.texture.internalFormat='RGBA8';t.texture.colorSpace=T.NoColorSpace;if(o.mip){t.texture.anisotropy=4;t.texture.wrapS=t.texture.wrapT=T.RepeatWrapping}return t}
function draw(what,mat,to,rect,geo,clear){ // what: 'quad' or 'tri'
  const g=gpu(),r=g.r,was=r.getRenderTarget(),ac=r.autoClear;g.quad.visible=what==='quad';g.tri.visible=what==='tri';g[what].material=g.m[mat];if(what==='tri')g.tri.geometry=geo;to.scissorTest=!!rect;if(rect)to.scissor.set(rect.x,rect.y,rect.w,rect.h);
  r.autoClear=false;r.setRenderTarget(to);if(clear){const T=K().T,c=r.getClearColor(new T.Color()),a=r.getClearAlpha();r.setClearColor(0,0);r.clear(true,true,false);r.setClearColor(c,a)}try{r.render(g.scene,g.cam)}finally{r.setRenderTarget(was);r.autoClear=ac;to.scissorTest=false}
}
function mips(tex){const r=K().st.renderer,gl=r.getContext(),p=r.properties.get(tex);if(!p.__webglTexture)return;r.state.bindTexture(gl.TEXTURE_2D,p.__webglTexture);gl.generateMipmap(gl.TEXTURE_2D);r.state.unbindTexture()}
const grow=(b,n,N)=>{const x=Math.max(0,Math.floor(b.x)-n),y=Math.max(0,Math.floor(b.y)-n);return {x,y,w:Math.min(N,Math.ceil(b.x+b.w)+n)-x,h:Math.min(N,Math.ceil(b.y+b.h)+n)-y}},join=(a,b)=>{if(!a)return Object.assign({},b);const x=Math.min(a.x,b.x),y=Math.min(a.y,b.y);return {x,y,w:Math.max(a.x+a.w,b.x+b.w)-x,h:Math.max(a.y+a.h,b.y+b.h)-y}};

/* ---------------- models: layout, geometry for painting ---------------- */
/* Corners of all triangles one after the other, with the layout moved into 0…1; triangles that cross its edge are there twice. */
function corners(geo){
  const A=geo.attributes,p=A.position.array,I=geo.index?geo.index.array:null,m=I?I.length:A.position.count,uv=A.uv.array,nr=A.normal?A.normal.array:null,src=[];
  for(let f=0;f+2<m;f+=3){const a=I?I[f]:f,b=I?I[f+1]:f+1,c=I?I[f+2]:f+2,us=[uv[a*2],uv[b*2],uv[c*2]],vs=[uv[a*2+1],uv[b*2+1],uv[c*2+1]],u0=Math.min(...us),v0=Math.min(...vs),ox=Math.floor(u0+1e-5),oy=Math.floor(v0+1e-5),nx=Math.min(3,Math.ceil(Math.max(...us)-ox-1e-5)),ny=Math.min(3,Math.ceil(Math.max(...vs)-oy-1e-5));for(let y=0;y<Math.max(1,ny);y++)for(let x=0;x<Math.max(1,nx);x++)src.push(f/3,ox+x,oy+y)}
  const T3=src.length/3,aP=new Float32Array(T3*9),aN=new Float32Array(T3*9),aU=new Float32Array(T3*6),tri=new Uint32Array(T3);
  for(let t=0;t<T3;t++){const f=src[t*3]*3;tri[t]=src[t*3];for(let k=0;k<3;k++){const v=I?I[f+k]:f+k,d=t*3+k;for(let c=0;c<3;c++){aP[d*3+c]=p[v*3+c];aN[d*3+c]=nr?nr[v*3+c]:0}aU[d*2]=uv[v*2]-src[t*3+1];aU[d*2+1]=uv[v*2+1]-src[t*3+2]}}
  return {aP,aN,aU,tri,n:T3};
}
function meshPart(o){
  const T=K().T,geo=o.geometry,c=corners(geo),g=new T.BufferGeometry();g.setAttribute('aP',new T.BufferAttribute(c.aP,3));g.setAttribute('aN',new T.BufferAttribute(c.aN,3));g.setAttribute('aU',new T.BufferAttribute(c.aU,2));const ix=new T.BufferAttribute(new Uint32Array(c.n*3),1);ix.setUsage(T.DynamicDrawUsage);g.setIndex(ix);
  // open surfaces (planes, cloth) may be painted from both sides
  const p=geo.attributes.position.array,I=geo.index?geo.index.array:Uint32Array.from({length:geo.attributes.position.count},(_,i)=>i),nb=U().neighbours(I,U().weld(p));let rim=0;for(let i=0;i<nb.length;i++)if(nb[i]<0)rim++;
  return {o,geo,ver:geo.attributes.position.version,c,g,n:c.n,open:rim>nb.length*.03,nb,I,box:[]};
}
const fresh=(m)=>m.o.geometry===m.geo&&m.geo.attributes.position.version===m.ver;
function freshen(m){const n=meshPart(m.o);m.g.dispose();Object.assign(m,n)}
const loadImg=(url)=>K().imgCanvas(url);
/* A set is one picture (per channel) and the meshes that share it. */
function makeSets(list){
  const by=new Map(),sets=[];for(const o of list){const M=K().info(o).mat,shared=M.map&&JSON.stringify(M);let s=shared&&by.get(shared);if(!s){s={meshes:[],ch:{},size:P.o.tex,mask:null,base:null,near:null,id:sets.length};sets.push(s);if(shared)by.set(shared,s)}s.meshes.push(meshPart(o))}return sets;
}
function layoutOf(s){ // for every spot of the picture: the nearest spot that belongs to the model, and which piece it is on
  if(s.near)return;const g=gpu();let a=target(s.size,0,{near:true}),b=target(s.size,0,{near:true});let first=true,k=1;
  for(const m of s.meshes){const I=m.g.index.array;const isl=U().islands(m.geo.attributes.uv.array,m.I,U().weld(m.geo.attributes.position.array)).isl;m.isl=isl;const groups=new Map();for(let t=0;t<m.n;t++){const i=(isl[m.c.tri[t]]+k)%250;let L=groups.get(i);if(!L)groups.set(i,L=[]);L.push(t)}k+=7;
    for(const [i,L] of groups){useTris(m,L);g.m.id.uniforms.uId.value=(i+1)/255;draw('tri','id',a,null,m.g,first);first=false}}
  for(const st of [16,8,4,2,1,1]){g.m.grow.uniforms.tA.value=a.texture;g.m.grow.uniforms.uStep.value=st;draw('quad','grow',b);[a,b]=[b,a]}
  s.near=a;b.dispose();
}
function useTris(m,L){const I=m.g.index.array;for(let i=0;i<L.length;i++){I[i*3]=L[i]*3;I[i*3+1]=L[i]*3+1;I[i*3+2]=L[i]*3+2}const x=m.g.index;x.clearUpdateRanges&&x.clearUpdateRanges();x.addUpdateRange&&x.addUpdateRange(0,L.length*3);x.needsUpdate=true;m.g.setDrawRange(0,L.length*3)}
function rectOf(m,L,N){let x0=9,y0=9,x1=-9,y1=-9;const u=m.c.aU;for(const t of L)for(let k=0;k<3;k++){const x=u[t*6+k*2],y=u[t*6+k*2+1];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}x0=clamp(x0,0,1);y0=clamp(y0,0,1);x1=clamp(x1,0,1);y1=clamp(y1,0,1);return {x:x0*N,y:y0*N,w:Math.max(0,(x1-x0)*N),h:Math.max(0,(y1-y0)*N)}}

/* ---------------- channels ---------------- */
/* The first stroke on a channel makes its picture: from the picture the material had, or filled with its plain value. */
async function startCanvas(s,ch){
  const M=K().info(s.meshes[0].o).mat,N=s.size,c=mk(N),g=c.getContext('2d',{willReadFrequently:true}),url=M[CH[ch].slot],fill=(v)=>{g.fillStyle=v;g.fillRect(0,0,N,N)},gray=(v)=>{const q=Math.round(clamp(v,0,1)*255);fill(`rgb(${q},${q},${q})`)};
  const im=url?(url.startsWith('paint:')?picCanvas(url):await loadImg(url)):null;
  if(ch==='color'){if(!im){fill(M.color);return c}g.imageSmoothingQuality='high';g.drawImage(im,0,0,N,N);if(M.color.toLowerCase()!=='#ffffff'){const d=g.getImageData(0,0,N,N),[r,q,b]=linTint(M.color);for(let i=0;i<d.data.length;i+=4){d.data[i]=r[d.data[i]];d.data[i+1]=q[d.data[i+1]];d.data[i+2]=b[d.data[i+2]]}g.putImageData(d,0,0)}return c}
  if(ch==='rough'||ch==='metal'){const k=+M[ch],at=ch==='rough'?1:2;if(!im){gray(k);return c}g.drawImage(im,0,0,N,N);const d=g.getImageData(0,0,N,N);for(let i=0;i<d.data.length;i+=4){const v=d.data[i+at]*k;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=255}g.putImageData(d,0,0);return c}
  if(ch==='glow'){const on=+M.emisI>0;if(!im||!on){fill(on?M.emis:'#000000');return c}g.drawImage(im,0,0,N,N);const d=g.getImageData(0,0,N,N),[r,q,b]=linTint(M.emis);for(let i=0;i<d.data.length;i+=4){d.data[i]=r[d.data[i]];d.data[i+1]=q[d.data[i+1]];d.data[i+2]=b[d.data[i+2]];d.data[i+3]=255}g.putImageData(d,0,0);return c}
  if(im&&M.bumpType!=='normal'){fill('#808080');g.drawImage(im,0,0,N,N)}else gray(.5);return c;
}
const toLin=(v)=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4),toS=(v)=>v<=.0031308?v*12.92:1.055*Math.pow(v,1/2.4)-.055;
const linTint=(hex)=>rgb(hex).map(k=>{const l=toLin(k);return Uint8Array.from({length:256},(_,i)=>Math.round(toS(toLin(i/255)*l)*255))}); // a color laid over a picture multiplies the light, not the numbers
async function ensure(s,ch){
  if(s.ch[ch])return s.ch[ch];const T=K().T,cv=await startCanvas(s,ch);if(!P)return null;const c={ch,cv,g:cv.getContext('2d',{willReadFrequently:true}),rt:target(s.size,0,{mip:true}),back:null,key:null,first:true};
  put(c.rt,cv,0,0);mips(c.rt.texture);c.back=target(s.size,0,{near:true});gpu().m.copy.uniforms.tA.value=c.rt.texture;draw('quad','copy',c.back);
  const t=c.rt.texture;if(CH[ch].kind==='color'){t.colorSpace=T.SRGBColorSpace;t.isVideoTexture=true;t.update=()=>{}} // the picture holds plain screen colors; this makes the material read them as such
  s.ch[ch]=c;c.key=picNew(cv);PICS.get(c.key).start=true;
  for(const m of s.meshes){const M=K().info(m.o).mat;if(ch==='color'){M.color='#ffffff';for(const k of K().info(m.o).keys||[])if(k.c&&k.c!=='#ffffff'){k.c='#ffffff';c.keys=true}}else if(ch==='rough')M.rough=1;else if(ch==='metal')M.metal=1;else if(ch==='glow'){M.emis='#ffffff';M.emisI=+M.emisI>0?M.emisI:1.5}else{M.bumpType='bump';M.bumpS=+M.bumpS||1}M[CH[ch].slot]=c.key}
  attach(s);return c;
}
function put(to,cv,x,y){const T=K().T,t=new T.CanvasTexture(cv);t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=t.magFilter=T.NearestFilter;t.premultiplyAlpha=false;const g=gpu();g.m.put.uniforms.tA.value=t;g.m.put.uniforms.uTo.value.set(x,y,cv.width,cv.height);draw('quad','put',to,{x,y,w:cv.width,h:cv.height});t.dispose()}
const TEXKEY=(M,kind)=>[M.rep,M.offX,M.offY,M.rot,kind].join(),MSLOT={map:'map',roughMap:'roughnessMap',metalMap:'metalnessMap',emisMap:'emissiveMap',bump:'bumpMap'};
/* puts the live pictures on the materials */
function attach(s){for(const m of s.meshes){const o=m.o,M=K().info(o).mat;for(const c of Object.values(s.ch)){const sl=CH[c.ch].slot,t=c.rt.texture,k=MSLOT[sl],old=o.material[k];if(M[sl]!==c.key)continue;if(old&&old!==t){old.dispose()}if(sl==='bump'&&o.material.normalMap){o.material.normalMap.dispose();o.material.normalMap=null}o.material[k]=t;t.userData.url=c.key;t.userData.key=TEXKEY(M,CH[c.ch].kind)}K().applyMat(o);glowFix(o,!!s.ch.glow)}}
/* three.js decodes painted screen colors only in the color picture; the glow picture gets the same treatment here */
function glowFix(o,on){const m=o.material;if(!!m.userData.gf===on)return;m.userData.gf=on;m.onBeforeCompile=on?(sh)=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#ifdef USE_EMISSIVEMAP\nvec4 emissiveColor=texture2D(emissiveMap,vEmissiveMapUv);emissiveColor.rgb=mix(pow(emissiveColor.rgb*.9478672986+vec3(.0521327014),vec3(2.4)),emissiveColor.rgb*.0773993808,vec3(lessThanEqual(emissiveColor.rgb,vec3(.04045))));totalEmissiveRadiance*=emissiveColor.rgb;\n#endif')}:()=>{};m.customProgramCacheKey=on?()=>'glow-paint':()=>'';m.needsUpdate=true}
function detach(s){for(const m of s.meshes){const o=m.o,mt=o.material;for(const c of Object.values(s.ch)){const k=MSLOT[CH[c.ch].slot];if(mt[k]===c.rt.texture)mt[k]=null}glowFix(o,false);if(o.userData._flat)o.userData._flat.map=null;K().applyMat(o)}}
function dropSet(s){detach(s);for(const c of Object.values(s.ch)){c.rt.dispose();c.back.dispose()}s.ch={};for(const k of ['mask','base','near'])if(s[k]){s[k].dispose();s[k]=null}for(const m of s.meshes)m.g.dispose()}

/* ---------------- a stroke ---------------- */
function viewOf(){ // the camera as it is now
  const T=K().T,st=K().st,c=st.cam;c.updateMatrixWorld();const r=st.renderer.getDrawingBufferSize(new T.Vector2()),k=Math.min(1,2048/Math.max(r.x,r.y)),w=Math.max(2,Math.round(r.x*k)),h=Math.max(2,Math.round(r.y*k));
  return {V:c.matrixWorldInverse.clone(),VP:c.projectionMatrix.clone().multiply(c.matrixWorldInverse),w,h,px:2*Math.tan(c.fov*Math.PI/360)/h,sig:c.matrixWorld.elements.join()+'|'+c.projectionMatrix.elements.join()+'|'+w+'x'+h};
}
const mirrors=()=>{const s=P.o.sym;let L=[[1,1,1]];'xyz'.split('').forEach((a,i)=>{if(s[a])L=L.concat(L.map(m=>m.map((v,j)=>j===i?-v:v)))});return L};
function occluders(mat,to,view,each){ // everything visible, seen from the camera
  const T=K().T,st=K().st,g=gpu(),sc=new T.Scene();for(const o of K().userObjects()){if(K().info(o).kind!=='mesh')continue;let v=true;for(let q=o;q&&q!==st.scene;q=q.parent)if(!q.visible){v=false;break}if(!v)continue;const m=new T.Mesh(o.geometry,mat);m.frustumCulled=false;m.matrixAutoUpdate=false;o.updateWorldMatrix(true,false);m.matrix.copy(o.matrixWorld);if(each)m.onBeforeRender=()=>each(o);sc.add(m)}
  const r=g.r,was=r.getRenderTarget(),ac=r.autoClear,cc=r.getClearColor(new T.Color()),ca=r.getClearAlpha();r.autoClear=false;r.setRenderTarget(to);r.setClearColor(0,0);r.clear(true,true,false);try{r.render(sc,st.cam)}finally{r.setRenderTarget(was);r.autoClear=ac;r.setClearColor(cc,ca)}
}
function look(){ // depth from here, and where every triangle is on the screen
  const T=K().T,st=K().st,v=viewOf(),mir=mirrors();let sig=v.sig+'|'+mir.length+JSON.stringify(P.o.sym);for(const s of P.sets)for(const m of s.meshes){if(!fresh(m))freshen(m);m.o.updateWorldMatrix(true,false);sig+='|'+m.ver+m.o.matrixWorld.elements.join()}
  if(P.view&&P.view.sig===sig)return P.view;P.view=v;v.sig=sig;v.mir=mir;const box=new T.Box3();for(const o of K().userObjects())if(K().info(o).kind==='mesh')K().visBox(o,box);v.far=Math.max(1,st.cam.position.distanceTo(box.getCenter(new T.Vector3()))+box.getSize(new T.Vector3()).length())*1.2;
  if(!P.depth||P.depth.width!==v.w||P.depth.height!==v.h){if(P.depth)P.depth.dispose();P.depth=target(v.w,v.h,{near:true,depth:true})}const g=gpu();g.m.depth.uniforms.uFar.value=v.far;occluders(g.m.depth,P.depth,v);
  const root=P.root;root.updateWorldMatrix(true,false);const RW=root.matrixWorld,RI=RW.clone().invert();v.M=mir.map(m=>RW.clone().multiply(new T.Matrix4().makeScale(m[0],m[1],m[2])).multiply(RI));
  for(const s of P.sets)for(const m of s.meshes){m.W=v.M.map(q=>q.clone().multiply(m.o.matrixWorld));m.box=m.W.map(W=>{const e=v.VP.clone().multiply(W).elements,p=m.c.aP,n=m.n,b=new Float32Array(n*4);
    for(let t=0;t<n;t++){let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,bad=0;for(let k=0;k<3;k++){const i=t*9+k*3,x=p[i],y=p[i+1],z=p[i+2],w=e[3]*x+e[7]*y+e[11]*z+e[15];if(w<=1e-6){bad++;continue}const X=((e[0]*x+e[4]*y+e[8]*z+e[12])/w*.5+.5)*v.w,Y=((e[1]*x+e[5]*y+e[9]*z+e[13])/w*.5+.5)*v.h;if(X<x0)x0=X;if(X>x1)x1=X;if(Y<y0)y0=Y;if(Y>y1)y1=Y}
      if(bad===3){x0=y0=1e9;x1=y1=-1e9}else if(bad){x0=y0=-1e9;x1=y1=1e9}b[t*4]=x0;b[t*4+1]=y0;b[t*4+2]=x1;b[t*4+3]=y1}return b})}
  return v;
}
const at=(e)=>{const st=K().st,r=st.canvas.getBoundingClientRect(),v=P.view||viewOf();return {x:(e.clientX-r.left)/r.width*v.w,y:(1-(e.clientY-r.top)/r.height)*v.h,k:v.w/r.width}};
function hitAt(e){const T=K().T,st=K().st,r=st.canvas.getBoundingClientRect(),rc=new T.Raycaster();rc.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),st.cam);const all=[];for(const s of P.sets)for(const m of s.meshes){let v=true;for(let q=m.o;q&&q!==st.scene;q=q.parent)if(!q.visible)v=false;if(v)all.push(m.o)}K().looseBounds();const h=rc.intersectObjects(all,false)[0];return h||null}
function setCover(mat,m,wi,A,B,v){const u=gpu().m[mat].uniforms;u.uW.value.copy(m.W[wi]);u.uV.value.copy(v.V);u.uVP.value.copy(v.VP);u.uR.value.set(v.w,v.h);u.uA.value.set(A.x,A.y,A.r,A.a);u.uB.value.set(B.x,B.y,B.r,B.a);u.uHard.value=P.o.hard;u.uFar.value=v.far;u.uPx.value=v.px;u.uFace.value=m.open?1:0;u.uThru.value=!!P.o.through;u.tDepth.value=P.depth.texture;return u}
/* triangles whose box on the screen the piece of stroke touches */
function touched(m,wi,A,B){const r=Math.max(A.r,B.r)+2,x0=Math.min(A.x,B.x)-r,x1=Math.max(A.x,B.x)+r,y0=Math.min(A.y,B.y)-r,y1=Math.max(A.y,B.y)+r,b=m.box[wi],L=[];for(let t=0,i=0;t<m.n;t++,i+=4)if(b[i]<=x1&&b[i+2]>=x0&&b[i+1]<=y1&&b[i+3]>=y0)L.push(t);return L}
function openSet(s,k){ // room for the stroke on this picture
  const g=gpu();if(!s.mask)s.mask=target(s.size,0,{near:k!=='soften'&&k!=='smear'?true:false});if(!s.base)s.base=target(s.size,0,{near:true});layoutOf(s);
}
async function strokeStart(e,kind){
  const v=look(),chans=kind==='brush'||kind==='erase'||kind==='fill'?Object.keys(P.o.on).filter(k=>P.o.on[k]):kind==='decal'||kind==='clone'?['color']:Object.keys(P.o.on).filter(k=>P.o.on[k]);
  const so={kind,chans,v,q:[],last:null,sets:new Map(),done:false,before:new Map()};P.stroke=so;return so;
}
/* one straight piece of the stroke on every picture it touches */
function segment(so,A,B){
  const g=gpu(),v=so.v,kind=so.kind;
  for(const s of P.sets)for(const m of s.meshes)for(let wi=0;wi<m.W.length;wi++){
    const L=touched(m,wi,A,B);if(!L.length)continue;const w=so.sets.get(s);if(!w||!w.ready)continue;
    const rect=grow(rectOf(m,L,s.size),2,s.size);if(rect.w<=0||rect.h<=0)continue;useTris(m,L);
    if(kind==='soften'||kind==='smear'){for(const c of w.ch){const wide=grow(rect,68,s.size);g.m.copy.uniforms.tA.value=c.rt.texture;draw('quad','copy',s.mask,wide);const u=setCover(kind,m,wi,A,B,v);u.tCur.value=s.mask.texture;u.uK.value=P.o.op*(kind==='smear'?.9:.75);if(kind==='soften')u.uRad.value=clamp(P.o.size*.12,1.5,12);else{u.tNear.value=s.near.texture;const mx=v.mir[wi];const d=flipOnScreen(wi,v,{x:B.x-A.x,y:B.y-A.y},B);u.uD.value.set(d.x,d.y)}draw('tri',kind,c.rt,rect,m.g)}w.live=join(w.live,rect);w.all=join(w.all,rect);continue}
    const u=setCover('mask',m,wi,A,B,v);u.uKind.value=kind==='clone'?1:kind==='decal'?2:0;if(kind==='clone'){u.tSrc.value=P.shot.texture;u.uOff.value.set(P.from.x,P.from.y)}else if(kind==='decal'){const D=so.dec;u.tSrc.value=D.tex;u.uDec.value.set(D.w,D.h,0,0);u.uCS.value.set(Math.cos(D.rot),Math.sin(D.rot))}
    draw('tri','mask',s.mask,rect,m.g);w.live=join(w.live,rect);w.all=join(w.all,rect);
  }
}
const flipOnScreen=(wi,v,d)=>d; // the mirrored side is drawn through a mirrored model, so its movement on the screen is the same
function mixLive(so){ // paint = what was there + color × stroke
  const g=gpu(),o=P.o;for(const [s,w] of so.sets){if(!w.live)continue;const r=grow(w.live,26,s.size);w.live=null;
    if(so.kind==='soften'||so.kind==='smear'){for(const c of w.ch){g.m.copy.uniforms.tA.value=c.rt.texture;draw('quad','copy',s.mask,r);const u=g.m.mix.uniforms;u.tBase.value=s.mask.texture;u.tMask.value=s.mask.texture;u.tNear.value=s.near.texture;u.tBack.value=null;u.uOp.value=0;u.uKind.value=0;draw('quad','mix',c.rt,r);mips(c.rt.texture)}continue}
    for(const c of w.ch){const u=g.m.mix.uniforms;u.tBase.value=c.base.texture;u.tMask.value=s.mask.texture;u.tNear.value=s.near.texture;u.tBack.value=c.back.texture;const col=valueOf(c.ch);u.uCol.value.set(col[0],col[1],col[2]);u.uOp.value=so.kind==='decal'?1:o.op;u.uKind.value=so.kind==='clone'||so.kind==='decal'?1:so.kind==='erase'?2:0;u.uBlend.value=c.ch==='color'&&so.kind!=='clone'?o.blend|0:0;draw('quad','mix',c.rt,r);mips(c.rt.texture)}}
}
/* gets the pictures a stroke is about to touch ready; the first time that can take a moment */
async function prepare(so,A,B){
  for(const s of P.sets){if(so.sets.has(s))continue;if(A&&!s.meshes.some(m=>m.W.some((_,wi)=>touched(m,wi,A,B).length)))continue;const w={ch:[],live:null,all:null,ready:false};so.sets.set(s,w);
    so.before.set(s,s.meshes.map(m=>Object.assign({},K().info(m.o).mat)));openSet(s,so.kind);const need=so.chans.filter(k=>!s.ch[k]);if(need.length){for(const k of need){const c=await ensure(s,k);if(!P||P.stroke!==so)return false;if(!c)return false}}
    const g=gpu();for(const k of so.chans){const c=s.ch[k];if(so.kind!=='soften'&&so.kind!=='smear'){if(!c.base)c.base=target(s.size,0,{near:true});g.m.copy.uniforms.tA.value=c.rt.texture;draw('quad','copy',c.base)}w.ch.push(c)}
    if(so.kind!=='soften'&&so.kind!=='smear'){const r=g.r,T=K().T,was=r.getRenderTarget(),cc=r.getClearColor(new T.Color()),ca=r.getClearAlpha();r.setRenderTarget(s.mask);r.setClearColor(0,0);r.clear(true,false,false);r.setRenderTarget(was);r.setClearColor(cc,ca)}
    w.ready=true}
  return true;
}
let work=Promise.resolve(); // strokes are drawn in order, one after the other
function feed(so,p){so.q.push(p);if(so.busy)return;so.busy=true;work=work.then(()=>run(so)).catch(e=>console.warn('paint',e)).then(()=>{so.busy=false;if(so.q.length&&P&&P.stroke===so)feed(so,so.q.pop())})}
async function run(so){while(P&&P.stroke===so&&so.q.length){const p=so.q.shift(),A=so.last||p;if(!await prepare(so,A,p))return;segment(so,A,p);so.last=p}if(P&&P.stroke===so)so.dirty=true}
async function strokeEnd(so,label){
  await work;if(!P||P.stroke!==so)return;mixLive(so);const changes=readBack(so);P.stroke=null;if(!changes.length)return;
  K().commit(label||{brush:'Paint',erase:'Erase paint',soften:'Soften paint',smear:'Smear paint',clone:'Clone paint',decal:'Picture on the model',fill:'Fill'}[so.kind]);const st=K().st,h=st.hist[st.hi];if(h&&!changes.slow)h.paint=changes;if(++P.n%12===0)prune();K().drawProps();
}
/* the changed part comes back from the graphics chip into tiles */
function readBack(so){
  const r=K().st.renderer,out=[];for(const [s,w] of so.sets){if(!w.all||!w.ready)continue;const b=grow(w.all,26,s.size),y=s.size-b.y-b.h;
    for(const c of w.ch){const buf=new Uint8Array(b.w*b.h*4);r.readRenderTargetPixels(c.rt,b.x,b.y,b.w,b.h,buf);const im=new ImageData(b.w,b.h),row=b.w*4;for(let j=0;j<b.h;j++)im.data.set(buf.subarray((b.h-1-j)*row,(b.h-j)*row),j*row);c.g.putImageData(im,b.x,y);c.key=picNext(c.key,c.cv,{x:b.x,y,w:b.w,h:b.h});for(const m of s.meshes){K().info(m.o).mat[CH[c.ch].slot]=c.key}c.rt.texture.userData.url=c.key;c.first=false}
    const before=so.before.get(s);if(w.ch.some(c=>c.keys)){for(const c of w.ch)c.keys=false;out.slow=true}out.push({ids:s.meshes.map(m=>m.o.uuid),before,after:s.meshes.map(m=>Object.assign({},K().info(m.o).mat))})}
  return out;
}

/* ---------------- undo without leaving the mode ---------------- */
function applyChange(list,which){
  for(const c of list)if(!P.sets.some(s=>s.meshes.length===c.ids.length&&s.meshes.every((m,i)=>m.o.uuid===c.ids[i])))return false;
  for(const c of list){const s=P.sets.find(q=>q.meshes[0].o.uuid===c.ids[0]),mats=c[which];s.meshes.forEach((m,i)=>{K().info(m.o).mat=Object.assign({},mats[i])});
    for(const k of Object.keys(s.ch)){const ch=s.ch[k],key=mats[0][CH[k].slot];if(typeof key==='string'&&PICS.has(key)&&PICS.get(key).w===s.size){const a=PICS.get(ch.key),b=PICS.get(key);b.tiles.forEach((t,i)=>{if(a&&a.tiles[i]===t)return;const x=(i%b.n)*TILE,y=((i/b.n)|0)*TILE;ch.g.clearRect(x,y,t.width,t.height);ch.g.drawImage(t,x,y);put(ch.rt,t,x,s.size-y-t.height)});ch.key=key;mips(ch.rt.texture)}
      else{for(const m of s.meshes){const sl=MSLOT[CH[k].slot];if(m.o.material[sl]===ch.rt.texture)m.o.material[sl]=null}ch.rt.dispose();ch.back.dispose();if(ch.base)ch.base.dispose();delete s.ch[k]}}
    attach(s)}
  return true;
}
async function quickUndo(d){
  await work;if(!P)return false;const st=K().st,h=d<0?st.hist[st.hi]:st.hist[st.hi+1];if(d<0&&st.hi<=0)return false;if(!h||!h.paint)return false;if(P.stroke)return true;if(!applyChange(h.paint,d<0?'before':'after'))return false;st.hi+=d;st.dirty=true;K().drawProps();return true;
}

/* ---------------- fill, pick, decal, clone ---------------- */
async function fillAt(h){
  const m=P.sets.flatMap(s=>s.meshes.map(q=>[s,q])).find(q=>q[1].o===h.object);if(!m)return;const [s,mp]=m,mode=P.o.fill;const so=await strokeStart(null,'fill');if(!await prepare(so,null,null))return;for(const k of [...so.sets.keys()])if(k!==s)so.sets.delete(k);const w=so.sets.get(s),f0=h.faceIndex;let list=null;
  if(mode!=='object'){const pick=new Uint8Array(mp.I.length/3);if(mode==='part'){const Q=[f0];pick[f0]=1;for(let i=0;i<Q.length;i++)for(let j=0;j<3;j++){const g=mp.nb[Q[i]*3+j];if(g>=0&&!pick[g]){pick[g]=1;Q.push(g)}}}else{layoutOf(s);const id=mp.isl[f0];for(let i=0;i<pick.length;i++)if(mp.isl[i]===id)pick[i]=1}list=[];for(let t=0;t<mp.n;t++)if(pick[mp.c.tri[t]])list.push(t)}
  const g=gpu(),go=(q,L)=>{useTris(q,L);const u=g.m.full.uniforms;u.uW.value.identity();u.uV.value.identity();u.uVP.value.identity();const r=grow(rectOf(q,L,s.size),2,s.size);draw('tri','full',s.mask,r,q.g);w.live=join(w.live,r);w.all=join(w.all,r)};
  if(mode==='object')for(const q of s.meshes)go(q,Array.from({length:q.n},(_,i)=>i));else go(mp,list);await strokeEnd(so,'Fill');
}
function pickColor(e){const h=hitAt(e);if(!h||!h.uv)return false;const s=P.sets.find(q=>q.meshes.some(m=>m.o===h.object)),c=s&&s.ch.color,M=K().info(h.object).mat;const done=(hex)=>{P.o.color=hex;remember(hex);K().drawProps();K().syncTop()};
  if(c){const x=clamp(Math.floor((h.uv.x-Math.floor(h.uv.x))*s.size),0,s.size-1),y=clamp(Math.floor((1-(h.uv.y-Math.floor(h.uv.y)))*s.size),0,s.size-1),d=c.g.getImageData(x,y,1,1).data;done(hexOf(d[0],d[1],d[2]))}
  else if(M.map){const im=M.map.startsWith('paint:')?Promise.resolve(picCanvas(M.map)):loadImg(M.map);im.then(cv=>{if(!P)return;const T=K().T,uv=h.uv.clone();if(h.object.material.map)h.object.material.map.transformUv(uv);else uv.y=1-uv.y;const g=mk(1).getContext('2d');g.drawImage(cv,-clamp(Math.floor(uv.x*cv.width),0,cv.width-1),-clamp(Math.floor(uv.y*cv.height),0,cv.height-1));const d=g.getImageData(0,0,1,1).data,[r,q,b]=linTint(M.color);done(hexOf(r[d[0]],q[d[1]],b[d[2]]))})}
  else done(M.color);return true}
function remember(hex){const r=P.o.recent.filter(c=>c.toLowerCase()!==hex.toLowerCase());r.unshift(hex.toLowerCase());P.o.recent=r.slice(0,14);save()}
function snapScreen(){ // the plain colors as seen from here, to copy from
  const v=look(),g=gpu();if(!P.shot||P.shot.width!==v.w||P.shot.height!==v.h){if(P.shot)P.shot.dispose();P.shot=target(v.w,v.h,{depth:true})}const u=g.m.albedo.uniforms;occluders(g.m.albedo,P.shot,v,(o)=>{const s=P.sets.find(q=>q.meshes.some(m=>m.o===o)),c=s&&s.ch.color,M=K().info(o).mat;u.uH.value=!!c;u.tA.value=c?c.rt.texture:null;const k=c?[1,1,1]:rgb(M.color);u.uC.value.set(k[0],k[1],k[2]);g.m.albedo.uniformsNeedUpdate=true});
}
async function loadDecal(cv,name){const T=K().T,b=C().alphaBounds?C().alphaBounds(cv,0):null;if(b&&(b.w<cv.width||b.h<cv.height)){const q=mk(b.w,b.h);q.getContext('2d').drawImage(cv,-b.x,-b.y);cv=q}const k=Math.min(1,2048/Math.max(cv.width,cv.height));if(k<1){const q=mk(Math.round(cv.width*k),Math.round(cv.height*k)),g=q.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(cv,0,0,q.width,q.height);cv=q}
  if(P.dec&&P.dec.tex)P.dec.tex.dispose();const t=new T.CanvasTexture(cv);t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=true;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;P.dec={tex:t,cv,name};P.o.tool='decal';if(P.o.size<60)P.o.size=60;ring();K().syncTop();K().drawProps()}
function decalSize(k){const D=P.dec,q=P.o.size*2*k/Math.max(D.cv.width,D.cv.height);return {w:D.cv.width*q,h:D.cv.height*q}}

/* ---------------- pointer ---------------- */
const radius=(e,k)=>{let r=P.o.size*k,a=1;if(e.pointerType==='pen'&&e.pressure>0){if(P.o.press==='size')r*=clamp(e.pressure*1.25,.08,1);else if(P.o.press==='opacity')a=clamp(e.pressure*1.25,.02,1)}return {r:Math.max(.5,r),a}};
const point=(e)=>{const p=at(e),q=radius(e,p.k);return {x:p.x,y:p.y,r:q.r,a:q.a}};
function down(e){
  if(!P||e.button!==0||P.stroke)return !!(P&&P.stroke);if(!P.sets.length){K().toast('One moment, the model is being unfolded…');return true}const o=P.o,tool=e.altKey&&(o.tool==='brush'||o.tool==='fill'||o.tool==='erase')?'pick':o.tool;P.at={x:e.clientX,y:e.clientY};ring();
  if(o.tool==='clone'&&(e.altKey||!P.src)){if(!hitAt(e))return false;if(!e.altKey){K().toast('Alt-click the spot to copy from first');return true}look();P.src=at(e);P.from=null;P.fresh=true;ring();K().hint('Now paint where the copy should go');return true}
  if(tool==='pick'){if(!pickColor(e))return false;P.picking=true;return true}
  const h=hitAt(e),line=e.shiftKey&&P.lastPt&&tool!=='fill'&&tool!=='decal';if(!h&&!line)return false;if(tool==='fill'){fillAt(h).catch(x=>console.warn(x));return true}
  if(tool==='decal'){if(!P.dec){K().toast('Choose a layer or a picture first');return true}stamp(e);return true}
  const v=look();if(tool==='clone'){snapScreen();if(!P.from||P.fresh){const p=at(e);P.from={x:P.src.x-p.x,y:P.src.y-p.y};P.fresh=false}}
  const kind=tool;strokeStart(e,kind).then(so=>{const p=point(e);if(line&&P.lastPt.sig===v.sig)so.last=Object.assign({},P.lastPt);feed(so,p);P.tail=p});P.stroke=P.stroke||{wait:true};if(o.tool==='brush'&&o.on.color)remember(o.color);return true;
}
async function stamp(e){look();const so=await strokeStart(e,'decal'),p=at(e),d=decalSize(p.k),r=Math.hypot(d.w,d.h)/2+2;so.dec={tex:P.dec.tex,w:d.w,h:d.h,rot:P.o.decal.rot*Math.PI/180};const hd=P.o.hard;P.o.hard=1;const A={x:p.x,y:p.y,r,a:P.o.op};try{if(!await prepare(so,A,A))return;segment(so,A,A)}finally{P.o.hard=hd}await strokeEnd(so)}
function move(e){
  if(!P)return false;P.at={x:e.clientX,y:e.clientY};ring();if(P.picking){pickColor(e);return true}const so=P.stroke;if(!so||so.wait||so.kind==='fill'||so.kind==='decal')return !!so;
  const L=e.getCoalescedEvents?e.getCoalescedEvents():[e];for(const q of L.length?L:[e]){const p=point(q),t=P.tail;if(t&&Math.hypot(p.x-t.x,p.y-t.y)<Math.max(.7,Math.min(p.r*.08,3)))continue;feed(so,p);P.tail=p}return true;
}
function up(e){if(!P)return false;if(P.picking){P.picking=false;return true}const so=P.stroke;if(!so)return false;if(so.kind==='fill'||so.kind==='decal')return true;const fin=()=>{const s=P&&P.stroke;if(!s)return;if(s.wait){setTimeout(fin,10);return}if(P.tail)P.lastPt=Object.assign({sig:P.view&&P.view.sig},P.tail);strokeEnd(s)};fin();return true}
/* the ring that shows the brush */
function ring(){
  const st=K().st;if(!P||!st)return;let el=P.ring;if(!el){el=P.ring=document.createElement('div');el.className='s3-ring';el.innerHTML='<i></i><canvas></canvas><b></b>';st.view.appendChild(el)}const b=st.view.getBoundingClientRect(),o=P.o,p=P.at,over=p&&p.x>=b.left&&p.x<=b.right&&p.y>=b.top&&p.y<=b.bottom,has=o.tool!=='fill'&&o.tool!=='pick';el.hidden=!over||!has;if(!over)return;
  const r=o.size;el.style.transform=`translate(${p.x-b.left}px,${p.y-b.top}px)`;const c=el.firstChild;c.style.width=c.style.height=r*2+'px';c.style.margin=`${-r}px 0 0 ${-r}px`;const dc=el.querySelector('canvas'),sh=o.tool==='decal'&&P.dec;c.hidden=!!sh;dc.hidden=!sh;if(sh){const d=decalSize(1);if(dc._of!==P.dec){dc._of=P.dec;dc.width=P.dec.cv.width;dc.height=P.dec.cv.height;dc.getContext('2d').drawImage(P.dec.cv,0,0)}dc.style.width=d.w+'px';dc.style.height=d.h+'px';dc.style.margin=`${-d.h/2}px 0 0 ${-d.w/2}px`;dc.style.transform=`rotate(${-o.decal.rot}deg)`;dc.style.opacity=.55*o.op+.1}
  const x=el.querySelector('b');x.hidden=!(o.tool==='clone'&&P.src);if(!x.hidden){const v=P.view,k=v?b.width/v.w:1,s=P.from&&!P.fresh?{x:p.x-b.left+P.from.x*k,y:p.y-b.top-P.from.y*k}:{x:P.src.x*k,y:b.height-P.src.y*k};x.style.transform=`translate(${s.x-(p.x-b.left)}px,${s.y-(p.y-b.top)}px)`}
}

/* ---------------- entering and leaving ---------------- */
function meshesOf(list){const out=[];for(const o of list)o.traverse(x=>{const R=K().info(x);if(R&&R.kind==='mesh'&&!K().isHelper(x)&&x.visible&&!out.includes(x))out.push(x)});return out}
/* Makes the layout of a mesh fit for painting; returns what was done. */
async function fit(o,force){
  const R=K().info(o),M=R.mat,T=K().T;let did='';K().jigReset(o);
  const mods=(R.mods3||[]).filter(m=>m&&m.on!==false),bake=()=>{const g=K().toIndexed(o.geometry);R.mods3=[];M.proj='uv';K().setBase(o,g);K().markEdited(o)};
  if(M.proj&&M.proj!=='uv'){bake();did='layout'}
  if((+M.rep||1)!==1||+M.offX||+M.offY||+M.rot){const t=new T.Texture();t.repeat.set(+M.rep||1,+M.rep||1);t.offset.set(+M.offX||0,+M.offY||0);t.center.set(.5,.5);t.rotation=(+M.rot||0)*Math.PI/180;t.updateMatrix();const g=K().getBase(o).clone(),q=g.attributes.uv,v=new T.Vector2();if(q)for(let i=0;i<q.count;i++){v.fromBufferAttribute(q,i).applyMatrix3(t.matrix);q.setXY(i,v.x,v.y)}g.userData=Object.assign({},K().getBase(o).userData);K().setBase(o,g);K().markEdited(o);M.rep=1;M.offX=M.offY=M.rot=0;did='layout'}
  const g=o.geometry,I=g.index?g.index.array:Uint32Array.from({length:g.attributes.position.count},(_,i)=>i),c=U().check(g.attributes.uv&&g.attributes.uv.array,I),textured=K().SLOTS.some(s=>M[s]),shares=mods.some(m=>m.type==='mirror'||m.type==='array');
  const bad=c.none||c.flat>.4||c.used<.02;if(!force&&!bad&&(c.over<.03||shares||textured))return {did,over:textured&&!shares&&c.over>=.03,c};
  if(mods.some(m=>m.type==='bevel'))bake();await unwrap(o,{});return {did:'unwrap',c};
}
/* Unfolds a mesh anew. Pictures it already has are carried over to the new layout. */
async function unwrap(o,opt){
  const R=K().info(o),T=K().T;K().jigReset(o);const b=K().getBase(o),pos=b.attributes.position.array,I=b.index?b.index.array:Uint32Array.from({length:b.attributes.position.count},(_,i)=>i);let r=opt.result;
  if(!r){if(I.length>90000)K().toast('Unfolding a large model…');r=await U().aside('unwrap',[pos.slice(),I.slice(),opt],I.length/3);if(!K().st||K().getBase(o)!==b)throw new Error('The model changed meanwhile');K().jigReset(o)}const n=r.from.length,p=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)p[i*3+k]=pos[r.from[i]*3+k];
  const pics=opt.carry===false||!b.attributes.uv?[]:K().SLOTS.filter(s=>R.mat[s]);const was=pics.length?{uv:b.attributes.uv.array,I}:null;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('uv',new T.BufferAttribute(r.uv,2));g.setIndex(new T.BufferAttribute(r.idx,1));K().remapPoints(o,g,r.from);K().calcNormals(g);g.computeBoundingBox();g.computeBoundingSphere();K().setBase(o,g);K().markEdited(o);
  if(was)carry(o,was,{uv:r.uv,I:r.idx},pics);return r;
}
/* old picture → new layout, triangle by triangle */
function carry(o,a,b,slots){
  const T=K().T,M=K().info(o).mat,g=gpu(),n=a.I.length,aP=new Float32Array(n*3),aN=new Float32Array(n*3),aU=new Float32Array(n*2);for(let i=0;i<n;i++){const v=a.I[i],w=b.I[i];aN[i*3]=a.uv[v*2];aN[i*3+1]=a.uv[v*2+1];aU[i*2]=b.uv[w*2];aU[i*2+1]=b.uv[w*2+1]}
  const geo=new T.BufferGeometry();geo.setAttribute('aP',new T.BufferAttribute(aP,3));geo.setAttribute('aN',new T.BufferAttribute(aN,3));geo.setAttribute('aU',new T.BufferAttribute(aU,2));geo.setIndex(new T.BufferAttribute(Uint32Array.from({length:n},(_,i)=>i),1));const jobs=[];
  for(const s of slots){const url=M[s];jobs.push((async()=>{const cv=url.startsWith('paint:')?picCanvas(url):await loadImg(url),N=clamp(2**Math.ceil(Math.log2(Math.max(cv.width,cv.height,512))),512,4096),t=new T.CanvasTexture(cv);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;t.premultiplyAlpha=false;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
    const A=target(N,0,{near:true}),B=target(N,0,{near:true}),near={a:target(N,0,{near:true}),b:target(N,0,{near:true})},u=g.m.bake.uniforms;u.uW.value.identity();u.uV.value.identity();u.uVP.value.identity();u.tA.value=t;draw('tri','bake',A,null,geo,true);g.m.id.uniforms.uId.value=1;g.m.id.uniforms.uW.value.identity();draw('tri','id',near.a,null,geo,true);
    for(const st of [16,8,4,2,1,1]){g.m.grow.uniforms.tA.value=near.a.texture;g.m.grow.uniforms.uStep.value=st;draw('quad','grow',near.b);[near.a,near.b]=[near.b,near.a]}const m=g.m.mix.uniforms;m.tBase.value=A.texture;m.tMask.value=A.texture;m.tNear.value=near.a.texture;m.tBack.value=null;m.uOp.value=0;m.uKind.value=0;m.uBlend.value=0;draw('quad','mix',B);
    const buf=new Uint8Array(N*N*4);g.r.readRenderTargetPixels(B,0,0,N,N,buf);const out=mk(N),x=out.getContext('2d'),im=new ImageData(N,N);for(let j=0;j<N;j++)im.data.set(buf.subarray((N-1-j)*N*4,(N-j)*N*4),j*N*4);x.putImageData(im,0,0);for(const q of [A,B,near.a,near.b])q.dispose();t.dispose();const Mn=K().info(o).mat;if(Mn[s]===url){Mn[s]=picNew(out);K().applyMat(o)}})())}
  return o.userData.carry=Promise.all(jobs).finally(()=>{geo.dispose();delete o.userData.carry});
}
async function enter(list,quiet){
  const st=K().st;let sel=list||st.sel.filter(o=>['mesh','group','rig'].includes(K().info(o).kind));if(!sel.length){const all=st.root.children.filter(o=>K().info(o)&&!K().isHelper(o)&&['mesh','group','rig'].includes(K().info(o).kind));if(all.length===1)sel=all}
  const ms=meshesOf(sel);if(!ms.length){K().toast('Select a mesh to paint on');return}
  const o=prefs();P={o,sets:[],root:sel[0],view:null,depth:null,stroke:null,n:0,ids:sel.map(x=>x.uuid)};const me=P;
  st.lookThrough=false;const lk=K().q('#s3Look');if(lk)lk.checked=false;st.sel=sel;
  st.ext={id:'paint',down,move,up,leave:()=>{if(P){P.at=null;if(P.ring)P.ring.hidden=true}},key,tools,panel,frame,undo:quickUndo,exit,esc:()=>{if(P&&P.stroke)return true;return false},select:()=>P&&P.quiet?true:reselect(),again:()=>{const ids=P.ids;return ()=>{const L=ids.map(K().byUuid).filter(Boolean);if(L.length)enter(L,true)}},hint:'Drag on the model to paint · drag beside it to turn the view · right-drag to move · [ ] size · Alt picks a color'};
  if((st.tab||'obj')==='mat')K().setTab('obj');K().attachGizmo();const done=[],over=[];for(const m of ms){try{const r=await fit(m);if(P!==me)return;if(r.did==='unwrap')done.push(m);if(r.over)over.push(m)}catch(e){console.warn(e);K().toast('Could not prepare “'+m.name+'”')}}await Promise.all(ms.map(m=>m.userData.carry).filter(Boolean));if(P!==me)return;
  if(done.length||ms.some(m=>!K().info(m).mat))K().commit('Unfold for painting');P.sets=makeSets(ms);P.overlap=over.length>0;
  K().refreshUI();K().syncTop();if(!quiet){K().hint('Paint mode · B brush · E erase · [ ] size · Alt picks a color');if(over.length)K().toast('Parts of this model share one spot of the picture, so paint shows up on all of them. “Unfold again” in the panel gives each its own place.')}
}
function reselect(){ // another object was picked in the list
  const st=K().st,ids=st.sel.filter(o=>['mesh','group','rig'].includes(K().info(o).kind)).map(o=>o.uuid);if(!ids.length||(ids.length===P.ids.length&&ids.every(i=>P.ids.includes(i))))return true;const L=ids.map(K().byUuid);setTimeout(()=>{if(K().st&&K().st.ext&&K().st.ext.id==='paint'){K().extExit(true);enter(L,true)}},0);return true}
function exit(){const p=P;if(!p)return;save();if(p.stroke&&!p.stroke.wait&&p.stroke.sets){try{mixLive(p.stroke);const ch=readBack(p.stroke);p.stroke=null;if(ch.length){K().commit('Paint')}}catch(e){console.warn(e)}}P=null;for(const s of p.sets)try{dropSet(s)}catch(e){console.warn(e)}for(const k of ['depth','shot'])if(p[k])p[k].dispose();if(p.dec)p.dec.tex.dispose();if(p.ring)p.ring.remove()}
function frame(){if(!P)return;const so=P.stroke;if(so&&so.dirty){so.dirty=false;mixLive(so)}}
function key(e,k,ctrl){
  if(!P||ctrl)return false;const o=P.o,set=(t)=>{o.tool=t;save();ring();K().syncTop();return true};
  if(e.key==='['||e.key===']'||e.key==='{'||e.key==='}'){const up=e.key===']'||e.key==='}';if(e.shiftKey)o.hard=clamp(o.hard+(up?.1:-.1),0,1);else o.size=clamp(o.size*(up?1.15:1/1.15)+(up?.5:-.5),1,600);save();ring();K().syncTop();return true}
  if(/^[0-9]$/.test(k)&&!e.altKey){o.op=k==='0'?1:+k/10;save();K().syncTop();return true}
  const m={b:'brush',e:'erase',o:'soften',m:'smear',s:'clone',d:'decal',g:'fill',i:'pick'}[k];if(m&&!e.shiftKey&&!e.altKey)return set(m);if(k==='x'){const r=o.recent[1];if(r){o.color=r;remember(r);K().drawProps();K().syncTop()}return true}
  return k==='tab'?(K().extExit(),K().syncTop(),true):['r','w','k','h','x','delete','backspace'].includes(k);
}

/* ---------------- the strip above the picture and the panel at the side ---------------- */
const pct=(v)=>Math.round(v*100);
function tools(et){
  const o=P.o,ico=K().ico,esc=K().esc,sl=(id,l,a,b,v,s,t)=>`<label class="s3ck" title="${t||''}">${l} <input type="range" id="${id}" min="${a}" max="${b}" step="${s||1}" value="${v}" style="width:78px"><input type="number" id="${id}N" min="${a}" max="${b}" step="${s||1}" value="${v}" style="width:46px" aria-label="${l}"></label>`;
  et.innerHTML=TOOLS.map(([id,l,ic,t])=>`<button data-pt3="${id}" class="${o.tool===id?'on':''}" title="${t}" aria-label="${l}" aria-pressed="${o.tool===id}">${ico(ic)}</button>`).join('')+
    `${o.tool==='brush'||o.tool==='fill'?`<input type="color" id="p3C" value="${o.color}" title="Color" aria-label="Color">`:''}`+
    `${o.tool==='fill'?`<label class="s3ck">Fill <select id="p3F"><option value="object"${o.fill==='object'?' selected':''}>Whole object</option><option value="part"${o.fill==='part'?' selected':''}>Connected part</option><option value="island"${o.fill==='island'?' selected':''}>Piece of the layout</option></select></label>`:''}`+
    `${o.tool==='decal'?`<label class="s3ck">Picture <select id="p3L"><option value="">${P.dec?esc(P.dec.name):'Choose…'}</option>${layerOptions()}<option value="*file">From a file…</option></select></label>`+sl('p3Rt','Turn',-180,180,o.decal.rot,1,'Turn the picture'):''}`+
    `${o.tool!=='pick'&&o.tool!=='fill'?sl('p3S','Size',1,600,Math.round(o.size),1,'Brush size ( [ and ] )'):''}${o.tool!=='pick'?sl('p3O',o.tool==='soften'||o.tool==='smear'?'Strength':'Opacity',1,100,pct(o.op),1,'Number keys 1…0'):''}${['pick','fill','decal'].includes(o.tool)?'':sl('p3H','Hardness',0,100,pct(o.hard),1,'Shift+[ and Shift+]')}`+
    `<span class="s3ck" title="Paint the other side at the same time">Mirror</span><span class="s3-sym" role="group" aria-label="Mirror">${['x','y','z'].map(a=>`<button data-sym="${a}" class="${o.sym[a]?'on':''}" aria-pressed="${!!o.sym[a]}">${a.toUpperCase()}</button>`).join('')}</span><button data-p3="done">Done</button>`;
  et.querySelectorAll('[data-pt3]').forEach(b=>b.onclick=()=>{o.tool=b.dataset.pt3;save();ring();K().syncTop();K().drawProps()});et.querySelectorAll('[data-sym]').forEach(b=>b.onclick=()=>{o.sym[b.dataset.sym]=!o.sym[b.dataset.sym];save();K().syncTop()});et.querySelector('[data-p3=done]').onclick=()=>{K().extExit();K().syncTop()};
  const two=(id,f)=>{const a=et.querySelector('#'+id),b=et.querySelector('#'+id+'N');if(!a)return;a.oninput=()=>{b.value=a.value;f(+a.value);ring()};b.oninput=()=>{if(b.value===''||!isFinite(+b.value))return;const v=clamp(+b.value,+b.min,+b.max);a.value=v;f(v);ring()};a.onchange=b.onchange=save};
  two('p3S',v=>o.size=v);two('p3O',v=>o.op=v/100);two('p3H',v=>o.hard=v/100);two('p3Rt',v=>o.decal.rot=v);
  const c=et.querySelector('#p3C');if(c){c.oninput=()=>{o.color=c.value;const p=document.querySelector('#p3CP');if(p)p.value=c.value};c.onchange=()=>{remember(c.value);K().drawProps()}}const f=et.querySelector('#p3F');if(f)f.onchange=()=>{o.fill=f.value;save()};
  const l=et.querySelector('#p3L');if(l)l.onchange=()=>{const v=l.value;l.value='';if(v==='*file')pickFile();else if(v){const L=K().findLayer(v);if(L){const cv=C().mkCanvas(S().docW,S().docH);C().drawLayerInto(cv.getContext('2d'),Object.assign({},L,{visible:true,opacity:1}));loadDecal(cv,L.name)}}};
}
function layerOptions(){let h='';try{C().eachLeaf(null,L=>{if(L.canvas&&!L.adj)h+=`<option value="${K().esc(L.id)}">${K().esc(L.name)}</option>`})}catch(e){}return h}
function pickFile(){const i=document.createElement('input');i.type='file';i.accept='image/*';i.onchange=()=>{const f=i.files[0];if(!f)return;const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const k=Math.min(1,2048/Math.max(im.naturalWidth||1,im.naturalHeight||1)),c=mk(Math.max(1,Math.round((im.naturalWidth||512)*k)),Math.max(1,Math.round((im.naturalHeight||512)*k)));c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);if(P)loadDecal(c,f.name.replace(/\.\w+$/,''))};im.onerror=()=>{URL.revokeObjectURL(u);K().toast('That file could not be read as a picture')};im.src=u};i.click()}
const MATS=[['Gold','#e8b44a',.22,1],['Silver','#d5d8de',.25,1],['Copper','#d4835a',.3,1],['Rust','#8a4a2a',.95,.2],['Skin','#e0a98a',.55,0],['Leather','#6b4226',.7,0],['Rubber','#222428',.9,0],['Plastic','#e2483d',.35,0],['Wood','#9a6a3c',.75,0],['Stone','#8d8f92',.95,0],['Wet','#33414a',.08,0],['Cloth','#5a6ea8',1,0]];
function panel(el){
  if(!P){el.innerHTML='';return}const o=P.o,esc=K().esc,fld=K().fld,row=(k,html)=>`<div class="s3-f p3-ch"><label class="s3ck"><input type="checkbox" data-on="${k}" ${o.on[k]?'checked':''}><span>${CH[k].label}</span></label>${html}</div>`,rng=(k)=>`<input type="range" data-v="${k}" min="0" max="100" value="${pct(o[k])}" aria-label="${CH[k].label}"><output>${pct(o[k])}%</output>`;
  const n=P.sets.reduce((s,q)=>s+q.meshes.length,0);
  el.innerHTML=`<div class="s3-sec">Paint with</div><div class="s3-note">A stroke paints everything that is ticked, all at once.</div>
    ${row('color',`<input type="color" id="p3CP" value="${o.color}" aria-label="Color">`)}
    ${o.recent.length?`<div class="p3-rec">${o.recent.map(c=>`<button data-c="${c}" style="--c:${c}" title="${c}" aria-label="${c}"></button>`).join('')}</div>`:''}
    ${row('rough',rng('rough'))}${row('metal',rng('metal'))}${row('glow',`<input type="color" id="p3G" value="${o.glow}" aria-label="Glow color">`)}${row('bump',rng('bump'))}
    ${fld('Blend',`<select id="p3B">${['Normal','Multiply','Screen','Overlay','Add','Subtract'].map((l,i)=>`<option value="${i}"${(o.blend|0)===i?' selected':''}>${l}</option>`).join('')}</select>`)}
    <div class="s3-sec">Ready materials</div><div class="s3-pre">${MATS.map((m,i)=>`<button data-mt="${i}" style="--c:${m[1]}" title="Color, roughness and metal of ${m[0].toLowerCase()}"><i></i>${m[0]}</button>`).join('')}</div>
    <div class="s3-sec">Brush</div>${fld('Paint through',`<label class="s3ck" title="Also paints what is hidden behind"><input type="checkbox" id="p3T" ${o.through?'checked':''}> everything under the brush</label>`)}
    ${fld('Pen pressure',`<select id="p3P"><option value="size"${o.press==='size'?' selected':''}>Changes the size</option><option value="opacity"${o.press==='opacity'?' selected':''}>Changes the opacity</option><option value="none"${o.press==='none'?' selected':''}>Off</option></select>`)}
    <div class="s3-sec">Picture</div>${fld('Size',`<select id="p3X">${[512,1024,2048,4096].map(v=>`<option value="${v}"${P.sets[0]&&P.sets[0].size===v?' selected':''}>${v} × ${v}</option>`).join('')}</select>`)}
    <div class="s3-note">${n} mesh${n===1?'':'es'}${P.overlap?' · some parts share their spot':''}</div>
    <div class="s3-btns"><button id="p3U" title="Cut and unfold the surface again so that every part has a place of its own. Paint is carried over.">Unfold again</button><button id="p3E" title="See and change how the surface lies on the picture">Layout editor…</button><button id="p3D" title="Open the color picture as a document in the 2D editor">Edit in 2D…</button><button id="p3V" title="Save the color picture as a PNG file">Save picture…</button></div>`;
  const $=(s)=>el.querySelector(s);el.querySelectorAll('[data-on]').forEach(c=>c.onchange=()=>{const k=c.dataset.on;if(c.checked)o.on[k]=true;else delete o.on[k];if(!Object.keys(o.on).length){o.on[k]=true;c.checked=true;K().toast('At least one has to stay on')}save()});
  el.querySelectorAll('[data-v]').forEach(r=>{r.oninput=()=>{o[r.dataset.v]=+r.value/100;r.nextElementSibling.textContent=r.value+'%'};r.onchange=()=>{if(!o.on[r.dataset.v]){o.on[r.dataset.v]=true;K().drawProps()}save()}});
  $('#p3CP').oninput=()=>{o.color=$('#p3CP').value;const c=document.querySelector('#p3C');if(c)c.value=o.color};$('#p3CP').onchange=()=>{o.on.color=true;remember(o.color);K().drawProps()};$('#p3G').oninput=()=>{o.glow=$('#p3G').value};$('#p3G').onchange=()=>{o.on.glow=true;save();K().drawProps()};
  el.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>{o.color=b.dataset.c;save();K().drawProps();K().syncTop()});el.querySelectorAll('[data-mt]').forEach(b=>b.onclick=()=>{const m=MATS[+b.dataset.mt];o.color=m[1];o.rough=m[2];o.metal=m[3];Object.assign(o.on,{color:true,rough:true,metal:true});remember(m[1]);K().drawProps();K().syncTop()});
  $('#p3B').onchange=()=>{o.blend=+$('#p3B').value};$('#p3T').onchange=()=>{o.through=$('#p3T').checked;save()};$('#p3P').onchange=()=>{o.press=$('#p3P').value;save()};
  $('#p3X').onchange=()=>resize(+$('#p3X').value);$('#p3U').onclick=()=>again();$('#p3E').onclick=()=>window.SupUVEdit?window.SupUVEdit.open(P.sets[0].meshes[0].o):0;$('#p3D').onclick=()=>edit2D();$('#p3V').onclick=savePic;
}
/* another size: the pictures are made again from what is there */
async function resize(n){await work;if(!P||P.stroke)return;P.o.tex=n;save();for(const s of P.sets){if(s.size===n)continue;const keys=Object.keys(s.ch);for(const k of keys){const c=s.ch[k],cv=mk(n),g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c.cv,0,0,n,n);const key=picNew(cv);for(const m of s.meshes)K().info(m.o).mat[CH[k].slot]=key}rebuild(s,n)}K().commit('Picture size');K().drawProps()}
function rebuild(s,n){const ms=s.meshes.map(m=>m.o);dropSet(s);const i=P.sets.indexOf(s);P.sets[i]={meshes:ms.map(meshPart),ch:{},size:n||s.size,mask:null,base:null,near:null,id:i};P.view=null}
async function again(){await work;if(!P||P.stroke)return;const ms=P.sets.flatMap(s=>s.meshes.map(m=>m.o));K().toast('Unfolding…');await new Promise(r=>setTimeout(r,30));if(!P)return;const old=P.sets;P.sets=[];for(const s of old)dropSet(s);for(const o of ms)await unwrap(o,{});if(!P)return;await Promise.all(ms.map(m=>m.userData.carry).filter(Boolean));if(!P)return;P.sets=makeSets(ms);P.view=null;P.overlap=false;K().commit('Unfold again');K().refreshUI()}
async function savePic(){const s=P.sets[0],k=K().info(s.meshes[0].o).mat.map;if(!k)return K().toast('Nothing is painted yet');const cv=k.startsWith('paint:')?picCanvas(k):await loadImg(k);cv.toBlob(b=>b&&K().download(b,(s.meshes[0].o.name||'texture').replace(/[^\w\- ]+/g,'_')+'-color.png'),'image/png')}
/* the picture as a document of its own; saving there puts it back on the model */
async function edit2D(o){
  await work;const st=K().st;let mesh=o||(P&&P.sets[0]&&P.sets[0].meshes[0].o);if(!mesh)return;const wasPaint=!!P,ids=P?P.ids:null;if(P&&!P.sets.find(s=>s.meshes.some(m=>m.o===mesh)).ch.color){const s=P.sets.find(q=>q.meshes.some(m=>m.o===mesh)),before=s.meshes.map(m=>Object.assign({},K().info(m.o).mat));if(!await ensure(s,'color'))return;K().commit('Color picture')}
  if(!P){await fit(mesh);await mesh.userData.carry;const M=K().info(mesh).mat;if(!M.map){const c=mk(prefs().tex),g=c.getContext('2d');g.fillStyle=M.color;g.fillRect(0,0,c.width,c.height);M.map=picNew(c);M.color='#ffffff';K().applyMat(mesh)}K().commit('Color picture')}
  const key=K().info(mesh).mat.map,cv=key.startsWith('paint:')?picCanvas(key):await loadImg(key),uuid=mesh.uuid;if(!window.SupWork||!window.SupWork.openPicture)return;
  const same=K().userObjects().filter(x=>K().info(x).mat&&K().info(x).mat.map===key).map(x=>x.uuid);if(wasPaint)K().extExit(true);
  st.win.style.display='none';window.SupWork.openPicture({name:mesh.name+' — color picture',canvas:cv,guide:guide(mesh.geometry,cv.width,cv.height),bar:'This is the color picture of “'+mesh.name+'” from the 3D Studio',
    save:(flat)=>{if(!K().st)return false;const k=picNew(flat);let n=0;for(const id of same){const q=K().byUuid(id);if(!q)continue;K().info(q).mat.map=k;K().applyMat(q);n++}if(n)K().commit('Picture edited in 2D');return n>0},
    close:()=>{const s=K().st;if(!s)return;s.win.style.display='';K().resize();K().refreshUI();if(ids){const L=ids.map(K().byUuid).filter(Boolean);if(L.length)enter(L,true).then(()=>K().syncTop())}}});
}
function guide(geo,w,h){const c=mk(w,h),g=c.getContext('2d'),u=geo.attributes.uv.array,I=geo.index?geo.index.array:null,n=I?I.length:geo.attributes.uv.count;g.strokeStyle='rgba(0,160,255,.75)';g.lineWidth=Math.max(1,w/2048);g.beginPath();for(let f=0;f+2<n;f+=3){for(let k=0;k<3;k++){const a=I?I[f+k]:f+k,b=I?I[f+(k+1)%3]:f+(k+1)%3;g.moveTo(u[a*2]*w,(1-u[a*2+1])*h);g.lineTo(u[b*2]*w,(1-u[b*2+1])*h)}if(f%6000===0){g.stroke();g.beginPath()}}g.stroke();return c}

const css=document.createElement('style');css.textContent=`#s3dWin .s3-ring{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:3}#s3dWin .s3-ring i{position:absolute;box-sizing:border-box;border-radius:50%;border:1px solid #fff;box-shadow:0 0 0 1px #0008,inset 0 0 0 1px #0008}#s3dWin .s3-ring canvas{position:absolute}#s3dWin .s3-ring b{position:absolute;width:15px;height:15px;margin:-8px 0 0 -8px;background:linear-gradient(#fff,#fff) center/1px 100% no-repeat,linear-gradient(#fff,#fff) center/100% 1px no-repeat;filter:drop-shadow(0 0 1px #000)}#s3dWin .s3-etools input[type=number]{width:44px!important;-moz-appearance:textfield;appearance:textfield}#s3dWin .s3-etools input[type=number]::-webkit-inner-spin-button{display:none}#s3dWin .s3-ring [hidden],#s3dWin .s3-ring[hidden]{display:none}
#s3dWin .s3-etools input[type=color]{width:34px;height:26px;padding:2px;background:var(--btn,#26272d);border:1px solid var(--line2,#34353c)}#s3dWin .p3-ch .s3ck{width:96px;flex:none}#s3dWin .p3-ch .s3ck span{color:var(--txt);padding:0;font-weight:400}#s3dWin .p3-ch output{width:38px;text-align:right;font-size:11px;color:var(--dim)}#s3dWin .p3-ch input[type=color]{width:52px;height:24px;padding:1px;background:none;border:1px solid var(--line2)}
#s3dWin .p3-rec{display:flex;flex-wrap:wrap;gap:4px;margin:2px 0 8px}#s3dWin .p3-rec button{width:19px;height:19px;padding:0;border:1px solid #0006;box-shadow:0 0 0 1px var(--line2);background:var(--c);cursor:pointer}`;document.head.appendChild(css);
function boot(){const k=K();if(!k){setTimeout(boot,60);return}k.MODES3.paint={label:'Paint',title:'Paint colors and materials straight onto the model',enter};k.HOOK.tex=(url,M,kind)=>{const cv=picCanvas(url);if(!cv)return null;const T=k.T,t=new T.CanvasTexture(cv);t.colorSpace=kind==='color'?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;const rep=+M.rep||1;t.repeat.set(rep,rep);t.offset.set(+M.offX||0,+M.offY||0);t.center.set(.5,.5);t.rotation=(+M.rot||0)*Math.PI/180;return t};k.HOOK.url=(u)=>picURL(u);k.HOOK.thumb=(u)=>picThumb(u);k.HOOK.flush=flush}
boot();
window.SupPaint3D={get s(){return P},PICS,CH,enter,unwrap,carry,fit,picCanvas,picNew,picURL,flush,edit2D,guide,idle:async()=>{do{await work;await new Promise(r=>setTimeout(r,16))}while(P&&P.stroke)},hitAt,look,resize,again,loadDecal,quickUndo,meshPart,corners};
})();
