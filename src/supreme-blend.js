/* supreme-blend.js — reads Blender .blend files in the browser (no Blender needed).
   Supports the classic file layout (Blender 2.8 – 4.x, 32/64-bit, little/big endian) and the new
   large-header layout of Blender 5.x. Pass already-decompressed bytes (zstd / gzip are handled by
   the caller). Returns plain data: meshes (positions, faces, UVs, material slots) placed by their
   objects, plus materials. Modifiers, shape keys and node-based textures are not evaluated. */
(function(){
'use strict';
const td=new TextDecoder('latin1');
function parse(buf){
  if(!(buf instanceof Uint8Array))buf=new Uint8Array(buf);
  const dv=new DataView(buf.buffer,buf.byteOffset,buf.byteLength);
  const str=(o,n)=>td.decode(buf.subarray(o,o+n));
  if(str(0,7)!=='BLENDER')throw new Error('This is not a Blender file');
  let ptr,le,ver,off,large=false;
  if(buf[7]===0x5f||buf[7]===0x2d){ptr=buf[7]===0x2d?8:4;le=buf[8]===0x76;ver=+str(9,3);off=12}
  else{const hs=+str(7,2),fmt=+str(10,2);le=buf[12]===0x76;ver=+str(13,4);ptr=8;off=hs;large=fmt>=1;if(!(hs>=12&&hs<64))throw new Error('Unknown .blend header')}
  const i32=(o)=>dv.getInt32(o,le),u32=(o)=>dv.getUint32(o,le),i16=(o)=>dv.getInt16(o,le),f32=(o)=>dv.getFloat32(o,le),f64=(o)=>dv.getFloat64(o,le);
  const i64=(o)=>{const a=dv.getUint32(o,le),b=dv.getInt32(o+4,le);return le?b*4294967296+a:a*4294967296+dv.getUint32(o+4,le)};
  const pkey=(o)=>{if(ptr===4){const v=u32(o);return v?String(v):null}const a=u32(o),b=u32(o+4);return a||b?a+':'+b:null};
  // ---- file blocks ----
  const blocks=[],byPtr=new Map(),scopes=[];let dna=null,scope=-1;
  while(off+8<=buf.length){
    let code=str(off,4),len,old,sdna,nr,hdr;
    if(large){sdna=i32(off+4);old=pkey(off+8);len=i64(off+16);nr=i64(off+24);hdr=32}
    else if(ptr===8){len=i32(off+4);old=pkey(off+8);sdna=i32(off+16);nr=i32(off+20);hdr=24}
    else{len=i32(off+4);old=pkey(off+8);sdna=i32(off+12);nr=i32(off+16);hdr=20}
    code=code.replace(/\0+$/,'');
    if(code==='ENDB')break;
    if(len<0||off+hdr+len>buf.length)throw new Error('The .blend file looks damaged or cut short');
    const b={code,len,old,sdna,nr,at:off+hdr};blocks.push(b);if(code==='DNA1')dna=b;
    // Newer Blender writes pointer ids that are only unique inside one data-block (an ID and the DATA
    // blocks after it), so keep a lookup per ID as well as a global one.
    if(code!=='DATA'&&code!=='DNA1'&&code!=='REND'&&code!=='TEST'&&code!=='GLOB'&&code!=='USER'){scope=scopes.length;scopes.push(new Map())}
    b.scope=scope;if(old){if(scope>=0&&!scopes[scope].has(old))scopes[scope].set(old,b);if(!byPtr.has(old))byPtr.set(old,b)}
    off+=hdr+len;
  }
  if(!dna)throw new Error('No structure info (DNA) in this file');
  // ---- DNA: names, types, sizes, structs ----
  let p=dna.at;const al=()=>{p=dna.at+((p-dna.at+3)&~3)}; // aligned to the block start (Blender 5 headers are 17 bytes, so blocks aren't 4-aligned in the file)
  const tag=(t)=>{if(str(p,4)!==t)throw new Error('Unexpected DNA layout ('+t+')');p+=4};
  tag('SDNA');tag('NAME');let n=i32(p);p+=4;const names=[];
  for(let k=0;k<n;k++){let e=p;while(buf[e])e++;names.push(str(p,e-p));p=e+1}al();
  tag('TYPE');n=i32(p);p+=4;const types=[];for(let k=0;k<n;k++){let e=p;while(buf[e])e++;types.push(str(p,e-p));p=e+1}al();
  tag('TLEN');const tlen=[];for(let k=0;k<n;k++){tlen.push(dv.getUint16(p,le));p+=2}al();
  tag('STRC');n=i32(p);p+=4;const structs=[],sByName=new Map();
  for(let k=0;k<n;k++){const ti=dv.getUint16(p,le),nf=dv.getUint16(p+2,le);p+=4;const S={name:types[ti],size:tlen[ti],fields:new Map()};let fo=0;
    for(let j=0;j<nf;j++){const ft=dv.getUint16(p,le),fn=names[dv.getUint16(p+2,le)];p+=4;
      const isPtr=fn[0]==='*'||fn.startsWith('(*');let mul=1;const am=fn.match(/\[(\d+)\]/g);if(am)for(const a of am)mul*=+a.slice(1,-1);
      const clean=fn.replace(/^\(?\*+/,'').replace(/\).*$/,'').replace(/\[.*$/,'');
      const sz=(isPtr?ptr:tlen[ft])*mul;S.fields.set(clean,{type:types[ft],off:fo,size:sz,isPtr,mul,count:mul});fo+=sz}
    structs.push(S);sByName.set(S.name,S)}
  const st=(b)=>structs[b.sdna];
  // ---- readers ----
  const F=(S,name)=>S&&S.fields.get(name);
  const has=(S,...ns)=>{for(const x of ns)if(S&&S.fields.has(x))return x;return null};
  const rnum=(at,f,i=0)=>{if(!f)return 0;const o=at+f.off;const t=f.type;const sz=f.size/f.mul;
    if(f.isPtr)return pkey(o+i*ptr);
    if(t==='float')return f32(o+i*4);if(t==='double')return f64(o+i*8);if(t==='int'||t==='int32_t')return i32(o+i*4);if(t==='uint'||t==='uint32_t')return u32(o+i*4);
    if(t==='short'||t==='int16_t')return i16(o+i*2);if(t==='ushort'||t==='uint16_t')return dv.getUint16(o+i*2,le);if(t==='char'||t==='int8_t'||t==='uchar'||t==='uint8_t')return buf[o+i];
    if(t==='int64_t'||t==='uint64_t')return i64(o+i*8);return sz===4?i32(o+i*4):sz===2?i16(o+i*2):buf[o+i]};
  const rget=(at,S,name,i)=>rnum(at,F(S,name),i);
  const rstr=(at,f)=>{if(!f)return '';const o=at+f.off;let e=o;const end=o+f.size;while(e<end&&buf[e])e++;return new TextDecoder('utf-8').decode(buf.subarray(o,e))};
  const idName=(b)=>{const S=st(b),idf=F(S,'id');if(!idf)return '';const IS=sByName.get('ID');return rstr(b.at+idf.off,F(IS,'name')).slice(2)};
  let cur=-1;const blockAt=(k)=>k?(cur>=0&&scopes[cur].get(k))||byPtr.get(k):null;
  // pointer to a char string block (Blender 5 stores some names as pointers)
  const cstr=(k)=>{const b=blockAt(k);if(!b)return '';let e=b.at;const end=b.at+b.len;while(e<end&&buf[e])e++;return new TextDecoder('utf-8').decode(buf.subarray(b.at,e))};
  // raw arrays
  const floats=(k,count)=>{const b=blockAt(k);if(!b)return null;const nmax=Math.floor(b.len/4),c=Math.min(count,nmax),out=new Float32Array(c);for(let i=0;i<c;i++)out[i]=f32(b.at+i*4);return out};
  const ints=(k,count)=>{const b=blockAt(k);if(!b)return null;const nmax=Math.floor(b.len/4),c=Math.min(count,nmax),out=new Int32Array(c);for(let i=0;i<c;i++)out[i]=i32(b.at+i*4);return out};
  const ptrList=(k,count)=>{const b=blockAt(k);if(!b)return [];const out=[];for(let i=0;i<Math.min(count,Math.floor(b.len/ptr));i++)out.push(pkey(b.at+i*ptr));return out};
  // ---- attribute access: CustomData (Blender ≤ 4.x) and AttributeStorage (Blender 5.x) ----
  function cdLayers(at,S,field){const f=F(S,field);if(!f)return [];const CD=sByName.get('CustomData'),base=at+f.off;const lk=rnum(base,F(CD,'layers')),tot=rnum(base,F(CD,'totlayer'));
    const lb=blockAt(lk);if(!lb)return [];const L=sByName.get('CustomDataLayer'),out=[];
    for(let i=0;i<tot;i++){const o=lb.at+i*L.size;out.push({type:rnum(o,F(L,'type')),name:rstr(o,F(L,'name')),data:rnum(o,F(L,'data'))})}return out}
  function storeAttrs(at,S){const f=F(S,'attribute_storage');if(!f)return [];const AS=sByName.get('AttributeStorage');if(!AS)return [];const base=at+f.off;
    const arrF=F(AS,'dna_attributes')||[...AS.fields.values()].find(x=>x.isPtr);const cntF=F(AS,'dna_attributes_num')||[...AS.fields.entries()].find(([k])=>/num|count|tot/.test(k))?.[1];
    const ab=blockAt(rnum(base,arrF));if(!ab)return [];const A=sByName.get('Attribute');if(!A)return [];const tot=cntF?rnum(base,cntF):Math.floor(ab.len/A.size),out=[];
    for(let i=0;i<tot;i++){const o=ab.at+i*A.size;const nf=F(A,'name');const name=nf&&nf.isPtr?cstr(rnum(o,nf)):rstr(o,nf);
      let data=rnum(o,F(A,'data'));const stT=rnum(o,F(A,'storage_type'));
      // array storage: data points at an AttributeArray { data*, size, ... }
      // array storage points at an AttributeArray, a constant value at an AttributeSingle
      let single=false;const AA=sByName.get('AttributeArray'),AS1=sByName.get('AttributeSingle');
      if(data){const db=blockAt(data);const DS=db&&structs[db.sdna];if(DS&&DS===AA)data=rnum(db.at,F(AA,'data'));else if(DS&&DS===AS1){data=rnum(db.at,F(AS1,'data'));single=true}}
      out.push({name,type:rnum(o,F(A,'data_type')),domain:rnum(o,F(A,'domain')),data,single,stT})}
    return out}
  // the colour people actually set lives on the Principled BSDF node, not the viewport colour
  function listItems(at,S,field,max=4096){const f=F(S,field);if(!f)return [];const LB=sByName.get('ListBase');let k=rnum(at+f.off,F(LB,'first'));const out=[];
    while(k&&out.length<max){const b=blockAt(k);if(!b)break;out.push(b);const NS=structs[b.sdna];k=NS&&NS.fields.has('next')?rnum(b.at,F(NS,'next')):null}return out}
  function principled(b,S,M){
    const nb=blockAt(rget(b.at,S,'nodetree'));if(!nb)return;const NT=structs[nb.sdna];if(!NT||NT.name!=='bNodeTree')return;
    const N=sByName.get('bNode'),SK=sByName.get('bNodeSocket');
    for(const node of listItems(nb.at,NT,'nodes')){const idn=rstr(node.at,F(N,'idname'));if(idn!=='ShaderNodeBsdfPrincipled')continue;
      for(const sk of listItems(node.at,N,'inputs')){const id=rstr(sk.at,F(SK,'identifier'))||rstr(sk.at,F(SK,'name'));const vb=blockAt(rnum(sk.at,F(SK,'default_value')));if(!vb)continue;
        const VS=structs[vb.sdna];
        if(/^Base Color$/i.test(id)&&VS&&VS.fields.has('value')){M.color=[0,1,2].map(i=>rnum(vb.at,F(VS,'value'),i))}
        else if(/^Metallic$/i.test(id)&&VS&&VS.fields.has('value'))M.metal=rnum(vb.at,F(VS,'value'));
        else if(/^Roughness$/i.test(id)&&VS&&VS.fields.has('value'))M.rough=rnum(vb.at,F(VS,'value'));
        else if(/^Alpha$/i.test(id)&&VS&&VS.fields.has('value'))M.alpha=rnum(vb.at,F(VS,'value'));
        else if(/^Emission Color$|^Emission$/i.test(id)&&VS&&VS.fields.has('value')&&F(VS,'value').mul>=3)M.emis=[0,1,2].map(i=>rnum(vb.at,F(VS,'value'),i));
        else if(/^Emission Strength$/i.test(id)&&VS&&VS.fields.has('value'))M.emisI=rnum(vb.at,F(VS,'value'))}
      break}
  }
  // ---- materials ----
  const mats=new Map();
  for(const b of blocks){if(b.code!=='MA')continue;const S=st(b);if(!S||S.name!=='Material')continue;cur=b.scope;
    const c=[rget(b.at,S,'r'),rget(b.at,S,'g'),rget(b.at,S,'b')];
    const M={name:idName(b),color:c,metal:has(S,'metallic')?rget(b.at,S,'metallic'):0,rough:has(S,'roughness')?rget(b.at,S,'roughness'):0.5,alpha:has(S,'a')?rget(b.at,S,'a'):1};
    try{principled(b,S,M)}catch(e){}
    mats.set(b.old,M)}
  // ---- meshes ----
  const meshes=new Map();
  function readMesh(b){
    const S=st(b),at=b.at;
    const nv=rget(at,S,has(S,'verts_num','totvert')),nf=rget(at,S,has(S,'faces_num','totpoly')),nl=rget(at,S,has(S,'corners_num','totloop'));
    const vl=cdLayers(at,S,'vdata'),pl=cdLayers(at,S,'pdata'),ll=cdLayers(at,S,'ldata'),fl=cdLayers(at,S,'fdata_legacy').concat(cdLayers(at,S,'fdata'));
    const sa=storeAttrs(at,S);
    const find=(list,name)=>list.find(x=>x.name===name&&x.data);
    let pos=null;
    {const a=find(sa,'position')||find(vl,'position');if(a)pos=floats(a.data,nv*3)}
    if(!pos){const mk=rget(at,S,'mvert')||(vl.find(x=>x.type===0&&x.data)||{}).data;const mb=blockAt(mk);if(mb){const MV=sByName.get('MVert');pos=new Float32Array(nv*3);for(let i=0;i<nv;i++){const o=mb.at+i*MV.size;for(let k=0;k<3;k++)pos[i*3+k]=rnum(o,F(MV,'co'),k)}}}
    if(!pos||!nv)return null;
    // faces → offsets + corner vertex indices
    let offs=null,cv=null;
    const ofk=has(S,'face_offset_indices','poly_offset_indices');
    if(ofk){offs=ints(rget(at,S,ofk),nf+1)}
    {const a=find(sa,'.corner_vert')||find(ll,'.corner_vert');if(a)cv=ints(a.data,nl)}
    if(!offs||!cv){const pk=rget(at,S,'mpoly')||(pl.find(x=>x.type===25&&x.data)||{}).data,lk=rget(at,S,'mloop')||(ll.find(x=>x.type===26&&x.data)||{}).data;
      const pb=blockAt(pk),lb=blockAt(lk);
      if(pb&&lb){const MP=sByName.get('MPoly'),ML=sByName.get('MLoop');offs=new Int32Array(nf+1);const mi=new Int32Array(nf);
        const sh=new Uint8Array(nf);for(let i=0;i<nf;i++){const o=pb.at+i*MP.size;offs[i]=rnum(o,F(MP,'loopstart'));mi[i]=rnum(o,F(MP,'mat_nr'));sh[i]=(rnum(o,F(MP,'flag'))&1)?0:1}offs[nf]=nl;b._sharp=sh;
        cv=new Int32Array(nl);for(let i=0;i<nl;i++)cv[i]=rnum(lb.at+i*ML.size,F(ML,'v'));b._matIdx=mi}}
    if(!offs||!cv)return null;
    // material index per face
    let mi=b._matIdx||null;{const a=find(sa,'material_index')||find(pl,'material_index');if(a){if(a.single){const v=ints(a.data,1);mi=new Int32Array(nf).fill(v?v[0]:0)}else mi=ints(a.data,nf)}}
    // UVs: first 2D float corner attribute that isn't internal (Blender 3.5+), else legacy MLoopUV
    let uv=null;{const isUV=(x)=>x.data&&!x.name.startsWith('.')&&x.type===49;
      const a=sa.find(x=>x.data&&!x.name.startsWith('.')&&x.type===6&&x.domain===3)||ll.find(isUV);if(a)uv=floats(a.data,nl*2);
      if(!uv){const l=ll.find(x=>x.type===16&&x.data);const lb=l&&blockAt(l.data);if(lb){const MU=sByName.get('MLoopUV');uv=new Float32Array(nl*2);for(let i=0;i<nl;i++){uv[i*2]=rnum(lb.at+i*MU.size,F(MU,'uv'),0);uv[i*2+1]=rnum(lb.at+i*MU.size,F(MU,'uv'),1)}}}}
    // flat or smooth shading per face
    let sharp=b._sharp||null;{const a=find(sa,'sharp_face')||find(pl,'sharp_face');if(a){const bb=blockAt(a.data);if(bb)sharp=a.single?new Uint8Array(nf).fill(buf[bb.at]?1:0):buf.slice(bb.at,bb.at+Math.min(nf,bb.len))}}
    const tot=rget(at,S,'totcol');const slots=ptrList(rget(at,S,'mat'),tot).map(k=>k&&mats.get(k)||null);
    return {name:idName(b),positions:pos,offsets:offs,corners:cv,matIndex:mi,uv,slots,sharp};
  }
  for(const b of blocks){if(b.code!=='ME')continue;const S=st(b);if(!S||S.name!=='Mesh')continue;cur=b.scope;try{const m=readMesh(b);if(m)meshes.set(b.old,m)}catch(e){console.warn('blend mesh',e)}}
  // ---- objects (world matrix from loc / rot / scale and the parent chain) ----
  const objs=new Map();
  for(const b of blocks){if(b.code!=='OB')continue;const S=st(b);if(!S||S.name!=='Object')continue;cur=b.scope;const at=b.at;
    const g=(nm,k)=>rget(at,S,nm,k);
    const o={name:idName(b),type:g('type'),data:g('data'),parent:g('parent'),
      loc:[0,1,2].map(k=>g('loc',k)),rot:[0,1,2].map(k=>g('rot',k)),size:[0,1,2].map(k=>has(S,'scale')?g('scale',k):g('size',k)),quat:[0,1,2,3].map(k=>g('quat',k)),
      rotmode:g('rotmode'),axis:[0,1,2].map(k=>g('rotAxis',k)),angle:g('rotAngle'),
      parentinv:has(S,'parentinv')?Array.from({length:16},(_,k)=>g('parentinv',k)):null,
      hidden:(has(S,'visibility_flag')?(g('visibility_flag')&1):0)||(has(S,'restrictflag')?(g('restrictflag')&1):0),
      mats:ptrList(g('mat'),g('totcol')).map(k=>k&&mats.get(k)||null),matbits:null};
    objs.set(b.old,o)}
  // local matrix (column-major 4x4)
  const mul=(a,b)=>{const r=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];r[i*4+j]=s}return r};
  const quatMat=(w,x,y,z)=>{const n=Math.hypot(w,x,y,z)||1;w/=n;x/=n;y/=n;z/=n;return [1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y),0, 2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x),0, 2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y),0, 0,0,0,1]};
  const rotX=(a)=>{const c=Math.cos(a),s=Math.sin(a);return [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]},rotY=(a)=>{const c=Math.cos(a),s=Math.sin(a);return [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]},rotZ=(a)=>{const c=Math.cos(a),s=Math.sin(a);return [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]};
  function localMat(o){
    let R;const m=o.rotmode;
    if(m===0)R=quatMat(o.quat[0],o.quat[1],o.quat[2],o.quat[3]);
    else if(m===-1){const [x,y,z]=o.axis,l=Math.hypot(x,y,z)||1,h=o.angle/2,s=Math.sin(h)/l;R=quatMat(Math.cos(h),x*s,y*s,z*s)}
    else{const X=rotX(o.rot[0]),Y=rotY(o.rot[1]),Z=rotZ(o.rot[2]);
      // Blender order names list the first-applied axis first (XYZ = X, then Y, then Z)
      const ord={1:'XYZ',2:'XZY',3:'YXZ',4:'YZX',5:'ZXY',6:'ZYX'}[m]||'XYZ',M={X,Y,Z};R=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];for(const c of ord)R=mul(M[c],R)}
    const Sc=[o.size[0],0,0,0, 0,o.size[1],0,0, 0,0,o.size[2],0, 0,0,0,1];let L=mul(R,Sc);L[12]=o.loc[0];L[13]=o.loc[1];L[14]=o.loc[2];return L}
  function world(o,depth=0){if(o._w)return o._w;let L=localMat(o);const par=o.parent&&objs.get(o.parent);
    if(par&&depth<64){const pw=world(par,depth+1);L=o.parentinv?mul(pw,mul(o.parentinv,L)):mul(pw,L)}return o._w=L}
  const out=[];
  for(const o of objs.values()){if(o.type!==1)continue;const me=meshes.get(o.data);if(!me)continue;
    // object-level material slots override the mesh's when set
    const slots=me.slots.map((m,i)=>o.mats[i]||m);
    out.push({name:o.name,mesh:me.name,matrix:world(o),hidden:!!o.hidden,positions:me.positions,offsets:me.offsets,corners:me.corners,matIndex:me.matIndex,uv:me.uv,slots,sharp:me.sharp})}
  return {version:ver,objects:out,meshCount:meshes.size,objectCount:objs.size};
}
window.SupBlend={parse,isCompressed:(u8)=>u8[0]===0x28&&u8[1]===0xb5&&u8[2]===0x2f&&u8[3]===0xfd?'zstd':u8[0]===0x1f&&u8[1]===0x8b?'gzip':null};
})();
