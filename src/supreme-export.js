/* Supreme export — every layer to its own file or to one sprite sheet, and PDF.
   File › Export Layers to Files…, File › Export PDF…  Exposes window.SupExport. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI;
const ico=(n)=>window.ico?window.ico(n):'';
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),num=(v,d)=>{const n=parseFloat(v);return isFinite(n)?n:d};
const rest=()=>new Promise(r=>setTimeout(r,0));
const LSK='sup.export.v1';let prefs={};try{const o=JSON.parse(localStorage.getItem(LSK)||'{}');if(o&&typeof o==='object')for(const k of ['what','folders','as','fmt','names','own','res','paper','pics'])if(typeof o[k]==='string')prefs[k]=o[k].slice(0,80);for(const k of ['q','scale','margin','pq'])if(isFinite(o[k]))prefs[k]=+o[k];for(const k of ['trim','list','rtl'])if(typeof o[k]==='boolean')prefs[k]=o[k]}catch(e){}
const keep=(o)=>{Object.assign(prefs,o);try{localStorage.setItem(LSK,JSON.stringify(prefs))}catch(e){}};
const size=(n)=>n>=1048576?(n/1048576).toFixed(n<10485760?1:0)+' MB':Math.max(1,Math.round(n/1024))+' KB';
const docName=()=>String(S().docName||'Untitled').replace(/\.(png|jpe?g|webp|gif|psd|supreme|bmp|avif)$/i,'')||'Untitled';
const blobOf=(c,mime,q)=>new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej(new Error('The browser could not write this picture')),mime,q));
function give(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}

/* ---------------- which pictures there are ---------------- */
/* Each piece: {name, path:[folder names], draw:[layers], L}; the order is the one of the Layers panel (top first).
   A layer goes together with the layers clipped to it, and inside copies of its folders, so that their masks and opacity count. */
function pieces(o){
  const core=C(),out=[],left={hidden:0,adj:0},sel=o.what==='selected'?new Set(window.SupMulti.selectedItems()):null,vis=o.what==='visible',on=(L)=>Object.assign({},L,{visible:true});
  const add=(L,path,draw)=>out.push({name:L.name||'Layer',path,draw,L});
  const walk=(arr,path,wrap,taken)=>{
    for(let i=0;i<arr.length;){
      let j=i+1;while(j<arr.length&&arr[j].clip)j++;const B=arr[i],cl=arr.slice(i+1,j);i=j;const hit=!sel||taken||sel.has(B),G=core.isGroup(B);
      if(B.adj){if(hit&&(!vis||B.visible!==false))left.adj++;for(const c of cl)one(c,path,wrap,taken);continue}
      if(vis&&B.visible===false){left.hidden++;continue}
      if(G&&(!hit||o.folders!=='one')){walk(B.children||[],path.concat(B.name||'Folder'),(d)=>wrap([Object.assign(on(B),{children:d}),...cl]),hit);if(!hit)for(const c of cl)one(c,path,wrap,false);continue}
      if(hit)add(B,path,wrap([on(B),...cl]));else for(const c of cl)one(c,path,wrap,false);
    }
  };
  // a clipped layer that was picked without the layer it is clipped to
  const one=(c,path,wrap,taken)=>{if(sel&&!taken&&!sel.has(c))return;if(c.adj){left.adj++;return}if(vis&&c.visible===false){left.hidden++;return}add(c,path,wrap([Object.assign(on(c),{clip:false})]))};
  walk(S().layers,[],d=>d,false);out.reverse();return {list:out,left};
}
function page(u){const c=C().mkCanvas(S().docW,S().docH);C().drawList(c.getContext('2d',{willReadFrequently:true}),u.draw);return c}
function cut(c,b){if(!b||(b.x===0&&b.y===0&&b.w===c.width&&b.h===c.height))return c;const n=C().mkCanvas(b.w,b.h);n.getContext('2d').drawImage(c,-b.x,-b.y);return n}
const scaled=(c,k)=>k===1?c:C().hqScale(c,c.width,c.height,Math.max(1,Math.round(c.width*k)),Math.max(1,Math.round(c.height*k)));
/* File names that work on Windows, macOS and Linux. */
function safe(s){s=String(s).normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,'').replace(/[\\/:*?"<>|]+/g,'_').replace(/\s+/g,' ').trim().replace(/^\.+|[. ]+$/g,'');s=[...s].slice(0,80).join('').trim();if(/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(s))s+='_';return s||'Layer'}
const NAMES={name:'{name}',nn:'{nn} {name}',doc:'{doc} - {name}'};
function named(list,o){ // sets u.file, unique in each folder whatever the case of the letters
  const used=new Map(),pat=(o.names==='own'?o.own:NAMES[o.names])||'{name}',pad=Math.max(2,String(list.length).length);
  list.forEach((u,i)=>{
    const dir=o.as==='files'&&o.folders!=='one'?u.path.map(safe).join('/'):'',T={name:u.name,n:i+1,nn:String(i+1).padStart(pad,'0'),doc:docName(),folder:u.path[u.path.length-1]||'',w:u.w||0,h:u.h||0};
    const base=safe(pat.replace(/\{(name|nn|n|doc|folder|w|h)\}/g,(m,k)=>T[k]));let f=base,n=2;for(;;){const k=(dir+'/'+f).toLowerCase();if(!used.has(k)){used.set(k,1);break}f=base+' '+n++}
    u.dir=dir;u.file=f;
  });
}

/* ---------------- sprite sheet ---------------- */
/* Skyline packing: every piece goes to the lowest free place. Tries several widths and keeps the smallest sheet. */
function pack(items,gap){
  if(!items.length)return null;const ord=items.map((it,i)=>i).sort((a,b)=>items[b].h-items[a].h||items[b].w-items[a].w),area=items.reduce((s,t)=>s+(t.w+gap)*(t.h+gap),0),big=Math.max(...items.map(t=>t.w))+2*gap;let best=null;
  for(let k=0;k<14;k++){
    const W=Math.max(big,Math.ceil(Math.sqrt(area)*(.8+k*.12))),sky=[{x:gap,y:gap,w:W-gap}],at=new Array(items.length);let H=0,R=0;
    for(const i of ord){const w=items[i].w+gap,h=items[i].h+gap;let bx=-1,by=1e9,bi=0;
      for(let a=0;a<sky.length;a++){const x=sky[a].x;if(x+w>W)break;let y=0;for(let b=a,l=w;l>0&&b<sky.length;b++){y=Math.max(y,sky[b].y);l-=sky[b].w}if(y<by){by=y;bx=x;bi=a}}
      at[i]={x:bx,y:by};H=Math.max(H,by+h);R=Math.max(R,bx+w);
      let l=w,b=bi;while(l>0&&b<sky.length){if(sky[b].w<=l){l-=sky[b].w;sky.splice(b,1)}else{sky[b].x+=l;sky[b].w-=l;l=0}}sky.splice(bi,0,{x:bx,y:by+h,w});
      for(let a=0;a<sky.length-1;a++)if(sky[a].y===sky[a+1].y){sky[a].w+=sky[a+1].w;sky.splice(a+1,1);a--}}
    const score=R*H*(1+.15*Math.max(R/H,H/R)/4);if(!best||score<best.score)best={score,W:R,H,at};
  }
  return best;
}

/* ---------------- the window for layers ---------------- */
function layers(what){
  if(window.SupText&&window.SupText.active&&window.SupText.active())window.SupText.finish();if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit();
  const picked=window.SupMulti.selectedItems().length,o=Object.assign({what:'visible',folders:'each',as:'files',fmt:'image/png',q:90,scale:100,trim:true,names:'name',own:'{doc} {nn} {name}',list:false},prefs);if(o.fmt==='image/webp'&&!C().canWebP())o.fmt='image/png';if(what)o.what=what;else if(o.what==='selected')o.what='visible';if(o.what==='selected'&&!picked)o.what='visible';
  const opt=(id,list,v)=>`<select id="${id}">${list.map(q=>`<option value="${q[0]}"${String(v)===q[0]?' selected':''}${q[2]?' disabled':''}>${esc(q[1])}</option>`).join('')}</select>`;
  const box=UI().openModal(`<h2>Export Layers to Files</h2><div class="xpG"><div class="proForm xpF">
    <div class="pfRow"><label for="xlWhat">Layers</label>${opt('xlWhat',[['visible','All visible layers'],['all','All layers, hidden ones too'],['selected','Selected layers ('+picked+')',!picked]],o.what)}</div>
    <div class="pfRow"><label for="xlFold">Folders</label>${opt('xlFold',[['each','Every layer on its own'],['one','Each folder as one picture']],o.folders)}</div>
    <div class="pfRow"><label for="xlAs">Save as</label>${opt('xlAs',[['files','Separate files'],['sheet','One sprite sheet with a list'],['pdf','PDF, a page for each']],o.as)}</div>
    <div class="pfRow xpFmt"><label for="xlFmt">Format</label>${opt('xlFmt',[['image/png','PNG'],['image/webp','WebP'],['image/jpeg','JPEG (no transparency)']].filter(x=>x[1]!=='WebP'||C().canWebP()),o.fmt)}</div>
    <div class="pfRow xpQ"><label for="xlQ">Quality</label><input type="range" id="xlQ" min="10" max="100" value="${o.q}"><output id="xlQv">${o.q}</output></div>
    <div class="pfRow xpNoPdf"><label for="xlS">Size</label><input type="number" id="xlS" min="1" max="800" value="${o.scale}"> %</div>
    <div class="pfRow xpFiles"><label for="xlN">File names</label>${opt('xlN',[['name','Layer name'],['nn','01 Layer name'],['doc','Document - Layer name'],['own','My own…']],o.names)}</div>
    <div class="pfRow xpOwn"><label for="xlOwn">Pattern</label><input type="text" id="xlOwn" value="${esc(o.own)}" maxlength="80" title="{name} {n} {nn} {doc} {folder} {w} {h}"></div>
    <div class="pfNote xpOwn">{name} {n} {nn} {doc} {folder} {w} {h}</div>
    <div class="pfRow xpNoPdf"><label class="pfOpt"><input type="checkbox" id="xlTrim"${o.trim?' checked':''}> Cut off empty edges</label></div>
    <div class="pfRow xpFiles"><label class="pfOpt" title="A small text file (JSON) with the place, size, opacity and blend mode of every layer, for games and apps"><input type="checkbox" id="xlList"${o.list?' checked':''}> Add a list with the positions</label></div>
    </div><div class="xpR"><div class="xpTop"><label class="pfOpt"><input type="checkbox" id="xlAll" checked> <span id="xlCount"></span></label></div><div class="xpL" id="xlL" role="list"></div></div></div>
    <div class="pfNote" id="xlNote" role="status"></div>
    <div class="btnRow"><span class="xpBar"><i id="xlBar"></i></span><button class="btn" id="xlX">Cancel</button><button class="btn primary" id="xlGo">Export</button></div>`);
  box.classList.add('xpWide');const q=(s)=>box.querySelector(s),alive=()=>document.body.contains(q('#xlL')||null);let list=[],left={},run=0,busy=false,stop=false,ready=false;
  const show=()=>{const sheet=o.as==='sheet',pdf=o.as==='pdf';box.querySelectorAll('.xpFiles').forEach(e=>e.hidden=sheet||pdf);box.querySelectorAll('.xpNoPdf').forEach(e=>e.hidden=pdf);box.querySelectorAll('.xpFmt').forEach(e=>e.hidden=pdf);box.querySelectorAll('.xpQ').forEach(e=>e.hidden=pdf||o.fmt==='image/png');box.querySelectorAll('.xpOwn').forEach(e=>e.hidden=sheet||pdf||o.names!=='own')};
  const ext=()=>({'image/png':'png','image/webp':'webp','image/jpeg':'jpg'}[o.fmt]);
  const kept=()=>list.filter(u=>u.b&&!u.off);
  const count=()=>{const n=kept().length,all=list.filter(u=>u.b).length;q('#xlCount').textContent=ready?n+' of '+all+' picture'+(all===1?'':'s'):'Looking at the layers…';q('#xlAll').checked=n>0;q('#xlAll').indeterminate=n>0&&n<all;q('#xlGo').disabled=!ready||!n||busy;q('#xlGo').textContent=o.as==='pdf'?'Next…':'Export';
    const e=list.filter(u=>u.b===null).length,t=[];if(left.hidden&&o.what==='visible')t.push(left.hidden+' hidden');if(left.adj)t.push(left.adj+' adjustment layer'+(left.adj>1?'s':'')+' (they have no picture of their own)');if(e)t.push(e+' empty');q('#xlNote').textContent=ready&&t.length?'Left out: '+t.join(', ')+'.':''};
  const label=()=>{named(list.filter(u=>u.b),o);const k=clamp(num(o.scale,100),1,800)/100;for(const u of list){if(!u.el||!u.b)continue;const w=Math.max(1,Math.round((o.trim?u.b.w:S().docW)*k)),h=Math.max(1,Math.round((o.trim?u.b.h:S().docH)*k));u.el.querySelector('b').textContent=o.as==='files'?(u.dir?u.dir+' / ':'')+u.file+'.'+ext():u.file;u.el.querySelector('span').textContent=w+' × '+h+' px'}};
  async function look(){
    const my=++run;ready=false;const r=pieces(o);list=r.list;left=r.left;const L=q('#xlL');L.textContent='';count();show();
    for(let i=0;i<list.length;i++){
      if(my!==run||!alive())return;const u=list[i];let c;try{c=await whole(()=>page(u));if(my!==run||!alive())return;u.b=C().alphaBounds(c,0)}catch(e){console.warn(e);u.b=null}
      if(!u.b)continue;u.w=u.b.w;u.h=u.b.h;
      const el=document.createElement('label');el.className='xpI';el.setAttribute('role','listitem');el.innerHTML='<input type="checkbox" checked><canvas width="96" height="72"></canvas><div><b></b><span></span></div>';
      const t=el.querySelector('canvas'),g=t.getContext('2d'),k=Math.min(88/u.b.w,64/u.b.h,1);g.imageSmoothingQuality='high';g.drawImage(k<.5?C().hqScale(cut(c,u.b),u.b.w,u.b.h,Math.max(1,Math.round(u.b.w*k)),Math.max(1,Math.round(u.b.h*k))):cut(c,u.b),48-u.b.w*k/2,36-u.b.h*k/2,u.b.w*k,u.b.h*k);
      el.querySelector('input').onchange=(e)=>{u.off=!e.target.checked;count()};u.el=el;L.appendChild(el);if(i%4===3||i===0){label();await rest()}
    }
    if(my!==run||!alive())return;ready=true;label();count();if(!list.some(u=>u.b))L.innerHTML='<p class="xpE">There is nothing to export here.</p>';
  }
  const on=(id,k,f,again)=>{q(id).onchange=()=>{o[k]=f?f(q(id)):q(id).value;show();if(again)look();else{label();count()}}};
  on('#xlWhat','what',null,true);on('#xlFold','folders',null,true);on('#xlAs','as');on('#xlFmt','fmt');on('#xlN','names');on('#xlTrim','trim',e=>e.checked);on('#xlList','list',e=>e.checked);on('#xlS','scale',e=>e.value=clamp(Math.round(num(e.value,100)),1,800));q('#xlS').oninput=()=>{o.scale=clamp(num(q('#xlS').value,100),1,800);label()};
  q('#xlQ').oninput=()=>{o.q=+q('#xlQ').value;q('#xlQv').textContent=o.q};q('#xlOwn').oninput=()=>{o.own=q('#xlOwn').value;label()};
  q('#xlAll').onchange=(e)=>{for(const u of list)if(u.el){u.off=!e.target.checked;u.el.querySelector('input').checked=!u.off}count()};
  UI().onDismiss(()=>{stop=true;run++;box.classList.remove('xpWide');UI().closeModal()});q('#xlX').onclick=()=>UI().closeModal();
  q('#xlGo').onclick=async()=>{
    if(busy)return;keep({what:o.what,folders:o.folders,as:o.as,fmt:o.fmt,q:o.q,scale:o.scale,trim:o.trim,names:o.names,own:o.own,list:o.list});const go=kept();
    if(o.as==='pdf'){const from=go.map(u=>({name:u.name,draw:()=>page(u),w:S().docW,h:S().docH,dpi:dpiOf(S())}));UI().closeModal();pdfWindow(from);return}
    busy=true;stop=false;q('#xlGo').disabled=true;q('#xlX').textContent='Stop';box.querySelectorAll('.xpF select,.xpF input,.xpL input,#xlAll').forEach(e=>e.disabled=true);
    try{
      const res=await write(go,o,(i,n)=>{q('#xlBar').style.width=Math.round(i/n*100)+'%';q('#xlGo').textContent=i+' of '+n},()=>stop);
      if(res){give(res.blob,res.name);UI().closeModal();toast('Saved '+res.name+' · '+res.count+' picture'+(res.count===1?'':'s')+' · '+size(res.blob.size))}
    }catch(e){console.warn(e);if(alive()){busy=false;stop=false;q('#xlX').textContent='Cancel';box.querySelectorAll('.xpF select,.xpF input,.xpL input,#xlAll').forEach(x=>x.disabled=false);q('#xlBar').style.width='0';count();q('#xlNote').textContent=e&&e.message||'The export failed'}}
  };
  look();
}
/* filters of plugins can still be at work: a picture is only taken when they are done */
const whole=async(draw)=>window.SupPlug?window.SupPlug.sure(draw):draw();
/* Writes the chosen pieces; gives {blob,name,count} or null when it was stopped. */
async function write(list,o,tick,stopped){
  const k=clamp(num(o.scale,100),1,800)/100,mime=o.fmt||'image/png',qual=clamp(num(o.q,90),1,100)/100,ext={'image/png':'png','image/webp':'webp','image/jpeg':'jpg'}[mime]||'png',W=S().docW,H=S().docH,doc=safe(docName());
  const real=(b)=>{if(b.type!==mime)throw new Error('This browser cannot write '+ext.toUpperCase()+' pictures — choose another format');return b};
  list=list.slice();named(list,Object.assign({names:'name',as:'files'},o));const place=(u,b)=>({name:u.name,x:b.x,y:b.y,width:b.w,height:b.h,opacity:u.L.opacity==null?1:u.L.opacity,blend:C().isGroup(u.L)?'normal':(u.L.blend&&u.L.blend!=='source-over'?u.L.blend:'normal')});
  if(o.as==='sheet'){
    const its=[];for(let i=0;i<list.length;i++){if(tick)tick(i,list.length);await rest();if(stopped&&stopped())return null;const u=list[i],c=await whole(()=>page(u)),b=o.trim===false?{x:0,y:0,w:W,h:H}:u.b||C().alphaBounds(c,0);if(!b)continue;const s=scaled(cut(c,b),k);its.push({u,b,c:s,w:s.width,h:s.height})}
    if(!its.length)throw new Error('There is nothing to export here');const P=pack(its,2);if(P.W>16384||P.H>16384||P.W*P.H>2.6e8)throw new Error('The sheet would be too large ('+P.W+' × '+P.H+' px) — choose a smaller size');
    let s=C().mkCanvas(P.W,P.H);const g=s.getContext('2d'),F=Object.create(null);its.forEach((t,i)=>{const a=P.at[i];g.drawImage(t.c,a.x,a.y);
      F[t.u.file+'.png']={frame:{x:a.x,y:a.y,w:t.w,h:t.h},rotated:false,trimmed:t.b.w!==W||t.b.h!==H,spriteSourceSize:{x:Math.round(t.b.x*k),y:Math.round(t.b.y*k),w:t.w,h:t.h},sourceSize:{w:Math.round(W*k),h:Math.round(H*k)}}});
    if(mime==='image/jpeg')s=C().onMatte(s,'#ffffff');const img=real(await blobOf(s,mime,qual)),nm=doc+'-sheet',js=JSON.stringify({frames:F,meta:{app:'Supreme Image Editor',version:'1.0',image:nm+'.'+ext,format:'RGBA8888',size:{w:P.W,h:P.H},scale:String(k)}},null,1);
    return {blob:window.SupPhoto2.zip([{name:nm+'.'+ext,data:new Uint8Array(await img.arrayBuffer())},{name:nm+'.json',data:new TextEncoder().encode(js)}]),name:nm+'.zip',count:its.length,W:P.W,H:P.H,at:P.at,its:its.map(t=>[t.w,t.h])};
  }
  const files=[],info=[];for(let i=0;i<list.length;i++){
    if(tick)tick(i,list.length);await rest();if(stopped&&stopped())return null;const u=list[i],c=await whole(()=>page(u)),b=o.trim===false?{x:0,y:0,w:W,h:H}:u.b||C().alphaBounds(c,0);if(!b)continue;
    let p=scaled(cut(c,b),k);if(mime==='image/jpeg')p=C().onMatte(p,'#ffffff');const f=(u.dir?u.dir+'/':'')+u.file+'.'+ext;files.push({name:f,data:new Uint8Array(await real(await blobOf(p,mime,qual)).arrayBuffer())});info.push(Object.assign({file:f},place(u,b)));
  }
  if(!files.length)throw new Error('There is nothing to export here');const n=files.length;if(o.list)files.push({name:'layers.json',data:new TextEncoder().encode(JSON.stringify({document:docName(),width:W,height:H,scale:k,layers:info},null,1))});
  if(files.length===1)return {blob:new Blob([files[0].data],{type:mime}),name:files[0].name.split('/').pop(),count:1};return {blob:window.SupPhoto2.zip(files),name:doc+'-layers.zip',count:n};
}

/* ---------------- PDF ---------------- */
async function deflate(u){if(!window.CompressionStream)throw new Error('This browser cannot pack lossless pictures into a PDF — choose JPEG');const cs=new CompressionStream('deflate'),w=cs.writable.getWriter();w.write(u);w.close();return new Uint8Array(await new Response(cs.readable).arrayBuffer())}
/* PNG row filters (predictor 15): each row gets the one that leaves the smallest numbers. */
function filtered(src,w,h,n){
  const row=w*n,out=new Uint8Array((row+1)*h),a=new Uint8Array(row),b=new Uint8Array(row),c=new Uint8Array(row);
  for(let y=0,q=0;y<h;y++,q+=row+1){const p=y*row,up=y?p-row:-1;let sa=0,sb=0,sc=0,v;
    for(let i=0;i<row;i++){const x=src[p+i],l=i>=n?src[p+i-n]:0,u=up<0?0:src[up+i],d=up<0||i<n?0:src[up+i-n];
      a[i]=v=x-l&255;sa+=v<128?v:256-v;b[i]=v=x-u&255;sb+=v<128?v:256-v;const e=l+u-d,pl=e>l?e-l:l-e,pu=e>u?e-u:u-e,pd=e>d?e-d:d-e;c[i]=v=x-(pl<=pu&&pl<=pd?l:pu<=pd?u:d)&255;sc+=v<128?v:256-v}
    if(sa<=sb&&sa<=sc){out[q]=1;out.set(a,q+1)}else if(sb<=sc){out[q]=2;out.set(b,q+1)}else{out[q]=4;out.set(c,q+1)}}
  return out;
}
/* The exact pixels, stored as black-and-white, gray or color, whichever is enough. */
async function exact(c,alpha){
  const w=c.width,h=c.height,g=c.getContext('2d',{willReadFrequently:true}),d=g.getImageData(0,0,w,h).data,N=w*h;let gray=true,bw=true,clear=false;
  for(let i=0,p=0;i<N;i++,p+=4){const r=d[p];if(d[p+1]!==r||d[p+2]!==r){gray=bw=false;if(!alpha||clear)break}if(r!==0&&r!==255)bw=false;if(d[p+3]!==255){clear=true;if(!alpha)break;if(!gray)break}}
  if(alpha&&!clear)for(let p=3;p<d.length;p+=4)if(d[p]!==255){clear=true;break}
  let dict,data;
  if(bw){const st=(w+7)>>3,u=new Uint8Array(st*h);for(let y=0;y<h;y++)for(let x=0,p=y*w*4;x<w;x++,p+=4)if(d[p])u[y*st+(x>>3)]|=128>>(x&7);data=await deflate(u);dict='/ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /FlateDecode'}
  else{const n=gray?1:3,u=new Uint8Array(N*n);if(gray)for(let i=0;i<N;i++)u[i]=d[i*4];else for(let i=0,p=0,q=0;i<N;i++,p+=4,q+=3){u[q]=d[p];u[q+1]=d[p+1];u[q+2]=d[p+2]}data=await deflate(filtered(u,w,h,n));dict=`/ColorSpace /Device${gray?'Gray':'RGB'} /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors ${n} /BitsPerComponent 8 /Columns ${w} >>`}
  let mask=null;if(alpha&&clear){const u=new Uint8Array(N);for(let i=0;i<N;i++)u[i]=d[i*4+3];mask={data:await deflate(filtered(u,w,h,1)),dict:`/ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 1 /BitsPerComponent 8 /Columns ${w} >>`}}
  return {w,h,dict,data,mask};
}
const hexText=(s)=>{let h='FEFF';for(const ch of String(s).slice(0,400).split(''))h+=ch.charCodeAt(0).toString(16).padStart(4,'0');return '<'+h.toUpperCase()+'>'};
/* pages: [{w,h (points), x,y,iw,ih (the picture on it), make: async()=>canvas}] */
async function pdf(pages,o,tick,stopped){
  const parts=[],off=[],enc=new TextEncoder();let len=0;const put=(d)=>{const u=typeof d==='string'?enc.encode(d):d;parts.push(u);len+=u.length},n2=(v)=>String(+(+v).toFixed(3));
  const obj=(id,dict,data)=>{off[id]=len;put(id+' 0 obj\n');if(data){put(`<< ${dict} /Length ${data.length} >>\nstream\n`);put(data);put('\nendstream')}else put(dict);put('\nendobj\n')};
  put('%PDF-1.5\n');put(new Uint8Array([37,226,227,207,211,10]));let id=3;const kids=[]; // 1 = catalog, 2 = page tree, 3 = info
  for(let i=0;i<pages.length;i++){
    if(tick)tick(i,pages.length);await rest();if(stopped&&stopped())return null;const p=pages[i];let c=await p.make();const alpha=!!o.alpha;if(!alpha)c=C().onMatte(c,'#ffffff');
    let im;if(o.exact||alpha)im=await exact(c,alpha);else{const b=await blobOf(c,'image/jpeg',clamp(num(o.q,90),1,100)/100);im={w:c.width,h:c.height,data:new Uint8Array(await b.arrayBuffer()),dict:'/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode'}}
    const mi=im.mask?++id:0,ii=++id,ci=++id,pi=++id,head=`/Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} `;
    if(mi)obj(mi,head+im.mask.dict,im.mask.data);obj(ii,head+im.dict+(mi?` /SMask ${mi} 0 R`:''),im.data);
    obj(ci,'',enc.encode(`q ${n2(p.iw)} 0 0 ${n2(p.ih)} ${n2(p.x)} ${n2(p.h-p.y-p.ih)} cm /Im Do Q`));
    obj(pi,`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(p.w)} ${n2(p.h)}] /Resources << /XObject << /Im ${ii} 0 R >> >> /Contents ${ci} 0 R${mi?' /Group << /S /Transparency /CS /DeviceRGB >>':''} >>`);kids.push(pi);
  }
  const t=new Date(),z=(v)=>String(v).padStart(2,'0'),tz=-t.getTimezoneOffset(),date=`(D:${t.getFullYear()}${z(t.getMonth()+1)}${z(t.getDate())}${z(t.getHours())}${z(t.getMinutes())}${z(t.getSeconds())}${tz<0?'-':'+'}${z(Math.floor(Math.abs(tz)/60))}'${z(Math.abs(tz)%60)}')`;
  obj(1,`<< /Type /Catalog /Pages 2 0 R${o.rtl?' /ViewerPreferences << /Direction /R2L /DisplayDocTitle true >> /PageLayout /TwoPageRight':' /ViewerPreferences << /DisplayDocTitle true >>'} >>`);
  obj(2,`<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k=>k+' 0 R').join(' ')}] >>`);
  obj(3,`<< /Title ${hexText(o.title||'Untitled')}${o.author?' /Author '+hexText(o.author):''} /Creator ${hexText('Supreme Image Editor')} /Producer ${hexText('Supreme Image Editor')} /CreationDate ${date} >>`);
  const at=len;put(`xref\n0 ${id+1}\n0000000000 65535 f \n`);for(let i=1;i<=id;i++)put(String(off[i]).padStart(10,'0')+' 00000 n \n');put(`trailer\n<< /Size ${id+1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${at}\n%%EOF\n`);
  return new Blob(parts,{type:'application/pdf'});
}
const PAPER={same:null,a3:[841.89,1190.55,'A3'],a4:[595.28,841.89,'A4'],a5:[419.53,595.28,'A5'],b4:[728.5,1031.81,'B4 (JIS)'],b5:[515.91,728.5,'B5 (JIS)'],letter:[612,792,'Letter'],legal:[612,1008,'Legal'],tabloid:[792,1224,'Tabloid']};
const dpiOf=(st)=>clamp(num(st.docMeta&&st.docMeta.dpi,72),1,9600);
/* Where a picture of w × h pixels goes: page size and place in points. */
function layOn(w,h,dpi,o){
  const P=PAPER[o.paper];if(!P){let k=72/dpi;const m=Math.max(w,h)*k;if(m>14400)k*=14400/m;return {w:w*k,h:h*k,x:0,y:0,iw:w*k,ih:h*k}}
  const wide=w>h,W=wide?P[1]:P[0],H=wide?P[0]:P[1],m=clamp(num(o.margin,0),0,60)/25.4*72,k=Math.min(Math.max(10,W-2*m)/w,Math.max(10,H-2*m)/h);return {w:W,h:H,x:(W-w*k)/2,y:(H-h*k)/2,iw:w*k,ih:h*k};
}
function sources(kind){
  const st=S(),W=window.SupWork,flat=()=>C().getFlatCanvas();
  if(kind==='tabs')return W.names().map((n,i)=>({name:n.name,draw:()=>W.withDoc(i,flat),w:n.w,h:n.h,dpi:n.dpi}));
  if(kind==='folders'){const r=pieces({what:'visible',folders:'one'});return r.list.map(u=>({name:u.name,draw:()=>page(u),w:st.docW,h:st.docH,dpi:dpiOf(st)}))}
  if(kind==='frames'){const A=window.SupAnim;return st.anim.frames.map((f,i)=>({name:'Frame '+(i+1),draw:()=>{const c=C().mkCanvas(st.docW,st.docH);A.renderFrameTo(i,c);return c},w:st.docW,h:st.docH,dpi:dpiOf(st)}))}
  return [{name:docName(),draw:flat,w:st.docW,h:st.docH,dpi:dpiOf(st)}];
}
function pdfWindow(given){
  if(window.SupText&&window.SupText.active&&window.SupText.active())window.SupText.finish();if(window.SupXForm&&window.SupXForm.isActive())window.SupXForm.commit();
  const o=Object.assign({paper:'same',margin:10,pics:'jpg',pq:90,res:'0',rtl:false},prefs),st=S(),tabs=window.SupWork&&window.SupWork.docs()||1,frames=st.anim&&st.anim.frames?st.anim.frames.length:0,tops=st.layers.length;
  let kind=given?'given':tabs>1?'tabs':'one',list=[],run=0,busy=false,stop=false;if(!PAPER.hasOwnProperty(o.paper))o.paper='same';
  const box=UI().openModal(`<h2>Export PDF</h2><div class="xpG"><div class="proForm xpF">
    <div class="pfRow"><label for="xpK">Pages</label><select id="xpK">${given?'<option value="given" selected>The chosen layers ('+given.length+')</option>':''}<option value="one"${kind==='one'?' selected':''}>This picture</option><option value="tabs"${tabs<2?' disabled':''}${kind==='tabs'?' selected':''}>All open documents (${tabs})</option><option value="folders"${tops<2?' disabled':''}>Folders and layers, one page each</option><option value="frames"${frames<2?' disabled':''}>Animation frames${frames>1?' ('+frames+')':''}</option></select></div>
    <div class="pfRow"><label for="xpP">Paper</label><select id="xpP"><option value="same">Same size as the picture</option>${Object.keys(PAPER).filter(k=>PAPER[k]).map(k=>`<option value="${k}"${o.paper===k?' selected':''}>${PAPER[k][2]}</option>`).join('')}</select></div>
    <div class="pfRow xpM"><label for="xpMg">Margin</label><input type="number" id="xpMg" min="0" max="60" value="${o.margin}"> mm</div>
    <div class="pfRow"><label for="xpI">Pictures</label><select id="xpI"><option value="jpg">JPEG, small file</option><option value="exact"${o.pics==='exact'?' selected':''}>Lossless, every pixel exact</option><option value="alpha"${o.pics==='alpha'?' selected':''}>Lossless, see-through areas kept</option></select></div>
    <div class="pfRow xpQ"><label for="xpQ">Quality</label><input type="range" id="xpQ" min="10" max="100" value="${o.pq}"><output id="xpQv">${o.pq}</output></div>
    <div class="pfRow"><label for="xpR">Resolution</label><select id="xpR">${[['0','Full'],['300','At most 300 ppi (print)'],['150','At most 150 ppi (screen)'],['96','At most 96 ppi (e-mail)']].map(r=>`<option value="${r[0]}"${o.res===r[0]?' selected':''}>${r[1]}</option>`).join('')}</select></div>
    <div class="pfRow"><label for="xpT">Title</label><input type="text" id="xpT" maxlength="200" value="${esc(docName())}"></div>
    <div class="pfRow"><label for="xpA">Author</label><input type="text" id="xpA" maxlength="200" placeholder="Optional"></div>
    <div class="pfRow"><label class="pfOpt"><input type="checkbox" id="xpRtl"${o.rtl?' checked':''}> Reads from right to left (manga)</label></div>
    </div><div class="xpR"><div class="xpTop"><span id="xpC"></span><button class="btn icBtn" id="xpRev" title="Turn the order around">${ico('arrow-up-down')}<span>Reverse</span></button></div><div class="xpPages" id="xpL" role="list"></div></div></div>
    <div class="pfNote" id="xpNote" role="status"></div>
    <div class="btnRow"><span class="xpBar"><i id="xpBar"></i></span><button class="btn" id="xpX">Cancel</button><button class="btn primary" id="xpGo">Export</button></div>`);
  box.classList.add('xpWide');const q=(s)=>box.querySelector(s),alive=()=>document.body.contains(q('#xpL')||null),kept=()=>list.filter(p=>!p.off);
  const show=()=>{q('.xpM').hidden=o.paper==='same';box.querySelector('.xpQ').hidden=o.pics!=='jpg'};
  const count=()=>{const n=kept().length;q('#xpC').textContent=n+(list.length!==n?' of '+list.length:'')+' page'+(list.length===1?'':'s');q('#xpGo').disabled=!n||busy;q('#xpRev').hidden=list.length<2;let k=0;for(const p of list){if(!p.el)continue;p.el.classList.toggle('off',!!p.off);p.el.querySelector('b').textContent=p.off?'–':++k}
    const p=kept()[0];if(p){const a=layOn(p.w,p.h,p.dpi,o),mm=(v)=>Math.round(v/72*25.4);q('#xpNote').textContent=`Page size ${mm(a.w)} × ${mm(a.h)} mm`+(o.paper==='same'?` (${p.w} × ${p.h} px at ${p.dpi} ppi)`:'')}else q('#xpNote').textContent=''};
  const paint=(p)=>{const t=p.el&&p.el.querySelector('canvas');if(!t||!p.th)return;const g=t.getContext('2d'),a=layOn(p.w,p.h,p.dpi,o),k=Math.min(104/a.w,120/a.h);t.width=Math.round(a.w*k);t.height=Math.round(a.h*k);g.fillStyle='#fff';if(o.pics!=='alpha')g.fillRect(0,0,t.width,t.height);g.imageSmoothingQuality='high';g.drawImage(p.th,a.x*k,a.y*k,a.iw*k,a.ih*k)};
  const order=()=>{const L=q('#xpL');for(const p of list)L.appendChild(p.el);count()};
  async function look(){
    const my=++run;list=(given&&kind==='given'?given:sources(kind)).map(p=>Object.assign({},p));const L=q('#xpL');L.textContent='';
    for(const p of list){const el=document.createElement('div');el.className='xpP';el.setAttribute('role','listitem');el.tabIndex=0;el.innerHTML='<div class="xpC"><canvas width="80" height="110"></canvas></div><label><input type="checkbox" checked><b></b><span></span></label>';el.querySelector('span').textContent=p.name;el.title=p.name;p.el=el;L.appendChild(el);el.querySelector('input').onchange=(e)=>{p.off=!e.target.checked;count()};
      el.onkeydown=(e)=>{const d=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;if(!d||!(e.altKey||e.ctrlKey))return;e.preventDefault();e.stopPropagation();const i=list.indexOf(p),j=i+d;if(j<0||j>=list.length)return;list.splice(i,1);list.splice(j,0,p);order();el.focus()};
      el.onpointerdown=(e)=>{if(e.button||e.target.closest('label')||busy)return;e.preventDefault();el.focus();el.classList.add('drag');const mv=(v)=>{const h=document.elementFromPoint(v.clientX,v.clientY),t=h&&h.closest('.xpP');if(!t||t===el)return;const i=list.indexOf(p),j=list.findIndex(z=>z.el===t);if(j<0)return;const r=t.getBoundingClientRect();if(i<j?v.clientX<r.left+r.width*.4&&v.clientY<r.bottom:v.clientX>r.left+r.width*.6&&v.clientY>r.top)return;list.splice(i,1);list.splice(j,0,p);order()},up=()=>{el.classList.remove('drag');window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up)};window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up)};
    }
    count();for(const p of list.slice()){if(my!==run||!alive())return;try{const c=await whole(p.draw);if(my!==run||!alive())return;if(kind==='folders'&&!C().alphaBounds(c,0)){list.splice(list.indexOf(p),1);p.el.remove();continue}const k=Math.min(208/c.width,240/c.height,1);p.w=c.width;p.h=c.height;p.th=k<1?C().hqScale(c,c.width,c.height,Math.max(1,Math.round(c.width*k)),Math.max(1,Math.round(c.height*k))):c;paint(p)}catch(e){console.warn(e)}await rest()}
    if(my===run&&alive())count();
  }
  const on=(id,k,f)=>{q(id).onchange=()=>{o[k]=f?f(q(id)):q(id).value;show();list.forEach(paint);count()}};
  q('#xpK').onchange=()=>{kind=q('#xpK').value;look()};on('#xpP','paper');on('#xpMg','margin',e=>e.value=clamp(Math.round(num(e.value,0)),0,60));on('#xpI','pics');on('#xpR','res');on('#xpRtl','rtl',e=>e.checked);q('#xpQ').oninput=()=>{o.pq=+q('#xpQ').value;q('#xpQv').textContent=o.pq};q('#xpRev').onclick=()=>{list.reverse();order()};
  UI().onDismiss(()=>{stop=true;run++;box.classList.remove('xpWide');UI().closeModal()});q('#xpX').onclick=()=>UI().closeModal();
  q('#xpGo').onclick=async()=>{
    if(busy)return;busy=true;stop=false;run++;keep({paper:o.paper,margin:o.margin,pics:o.pics,pq:o.pq,res:o.res,rtl:o.rtl});const go=kept(),title=q('#xpT').value.trim()||docName(),author=q('#xpA').value.trim();q('#xpGo').disabled=true;q('#xpX').textContent='Stop';box.querySelectorAll('.xpF select,.xpF input,.xpPages input,#xpRev').forEach(e=>e.disabled=true);
    try{
      const blob=await toPDF(go,Object.assign({title,author},o),(i,n)=>{q('#xpBar').style.width=Math.round(i/n*100)+'%';q('#xpGo').textContent=i+1+' of '+n},()=>stop);
      if(blob){const nm=safe(title)+'.pdf';give(blob,nm);UI().closeModal();toast('Saved '+nm+' · '+go.length+' page'+(go.length===1?'':'s')+' · '+size(blob.size))}
    }catch(e){console.warn(e);if(alive()){busy=false;stop=false;q('#xpX').textContent='Cancel';q('#xpGo').textContent='Export';box.querySelectorAll('.xpF select,.xpF input,.xpPages input,#xpRev').forEach(x=>x.disabled=false);q('#xpBar').style.width='0';count();q('#xpNote').textContent=e&&e.message||'The export failed'}}
  };
  show();look();
}
function toPDF(list,o,tick,stopped){
  return pdf(list.map(p=>{const a=layOn(p.w,p.h,p.dpi,o);a.make=async()=>{const c=await whole(p.draw),cap=+o.res||0,ppi=c.width/(a.iw/72);return cap&&ppi>cap*1.02?scaled(c,cap/ppi):c};return a}),{title:o.title,author:o.author,rtl:o.rtl,exact:o.pics!=='jpg',alpha:o.pics==='alpha',q:o.pq},tick,stopped);
}

/* ---------------- look and menus ---------------- */
const st=document.createElement('style');
st.textContent=`#modalBoxEl.xpWide{width:min(860px,94vw)!important;max-width:94vw!important}.xpG{display:flex;gap:18px;align-items:stretch}.xpF{flex:0 0 320px;min-width:0}.xpF .pfRow{flex-wrap:nowrap}.xpF .pfRow[hidden],.pfNote[hidden]{display:none}.xpF .pfRow>label:first-child{min-width:78px}.xpF select,.xpF input[type=text]{flex:1;min-width:0}#modalBoxEl .xpF select,#modalBoxEl .xpF input[type=text],#modalBoxEl .xpF input[type=number]{height:30px;box-sizing:border-box;padding:3px 8px;font-size:13px;border-radius:min(var(--rad,0px),4px)}.xpF input[type=range]{flex:1;min-width:0}.xpF output{min-width:28px;text-align:right}#modalBoxEl .xpF input[type=number]{width:78px;flex:none}
.xpR{flex:1;min-width:0;display:flex;flex-direction:column}.xpTop{display:flex;align-items:center;justify-content:space-between;min-height:30px;margin-bottom:6px;font-size:12.5px;color:var(--dim)}.xpL,.xpPages{border:1px solid var(--line2);background:var(--well);height:min(400px,48vh);overflow:auto}
.xpI,#modalBoxEl .xpI{display:flex;width:100%;box-sizing:border-box;margin:0;align-items:center;gap:10px;padding:6px 10px;border-bottom:1px solid var(--line);cursor:pointer}.xpI:hover{background:color-mix(in srgb,var(--txt) 5%,transparent)}.xpI canvas{width:48px;height:36px;flex:none;background:repeating-conic-gradient(#3a3a42 0 25%,#2a2a30 0 50%) 0 0/10px 10px}.xpI div{min-width:0}.xpI b{display:block;font-weight:500;font-size:12.5px;color:var(--txt);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xpI span{font-size:11.5px;color:var(--dim)}.xpE{color:var(--dim);padding:16px;margin:0}
.xpPages{display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;padding:10px}.xpP{width:120px;display:flex;flex-direction:column;align-items:center;gap:6px;padding:6px;border:1px solid transparent;cursor:grab;touch-action:none}.xpP:hover,.xpP:focus-visible{border-color:var(--line2);outline:none}.xpP.drag{cursor:grabbing;border-color:var(--acc)}.xpP .xpC{height:124px;display:grid;place-items:center}.xpP canvas{box-shadow:0 1px 6px #0008;background:repeating-conic-gradient(#3a3a42 0 25%,#2a2a30 0 50%) 0 0/10px 10px}.xpP.off canvas{opacity:.3}.xpP label{display:flex;align-items:center;gap:5px;max-width:100%;font-size:12px;cursor:pointer}.xpP b{color:var(--txt)}.xpP span{color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.xpBar{flex:1;height:4px;align-self:center;background:transparent;border-radius:min(var(--rad,0px),2px);overflow:hidden}.xpBar i{display:block;height:100%;width:0;background:var(--acc)}@media(max-width:760px){.xpG{flex-direction:column}.xpF{flex:none}}`;
document.head.appendChild(st);
function boot(){
  if(!UI()||!UI().MENUS||!window.SupMulti||!window.SupWork||!window.SupPhoto2||!window.SupPhoto2.zip){setTimeout(boot,80);return}
  const f=UI().MENUS.find(m=>m.label==='File');if(f&&!f.items.some(i=>i.label==='Export PDF…')){const at=f.items.findIndex(i=>i.label==='Export…');f.items.splice(at<0?f.items.length:at+1,0,{label:'Export Layers to Files…',fn:()=>layers()},{label:'Export PDF…',fn:()=>pdfWindow()})}try{UI().buildMenus()}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupExport={layers,pdf:pdfWindow,pieces,write,named,pack,toPDF,sources,layOn,safe};
})();
