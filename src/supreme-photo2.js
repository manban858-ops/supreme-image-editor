/* Supreme photo tools 2: Liquify, Gradient map, Selective color, Batch processing.
   Exposes window.SupPhoto2 = {liquify, gradientMap, selectiveColor, batch}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,FX=()=>window.SupFX,UI=()=>window.SupUI;
const ico=(n)=>window.ico?window.ico(n):'';
const toast=(m)=>{try{C().toast(m)}catch(e){}};
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function leaf(){const L=C().getActive();if(!L||L.type==='group'){toast('Select a layer first');return null}if(L.locked){toast('That layer is locked');return null}return L}
// keep / put back the active layer's pixels while a dialog previews changes
function backup(L){const c=document.createElement('canvas');c.width=L.canvas.width;c.height=L.canvas.height;c.getContext('2d').drawImage(L.canvas,0,0);return c}
function restore(L,bk){const g=L.canvas.getContext('2d');g.save();g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='copy';g.drawImage(bk,0,0);g.restore();try{C().invalidateFlat();C().render()}catch(e){}}
// run an FX call without recording history (for live preview)
function quiet(fn){const core=window.SupCore,o=core.pushHistory;core.pushHistory=function(){};try{fn()}finally{core.pushHistory=o}}
function debounce(fn,ms){let t=0;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms)}}

/* gradient map and selective colour share their maths and controls with the adjustment layers */
function gradientMap(){window.SupAdjust.dialog('gradmap')}
function selectiveColor(){window.SupAdjust.dialog('selcolor')}

/* ---------------- Liquify ----------------
   A displacement field (at preview resolution) says, for every output pixel, where to
   sample the original. Brushes edit the field; Apply warps the full-size layer once. */
function liquify(){
  const L=leaf();if(!L)return;
  const src=backup(L),W=src.width,H=src.height;
  const box=UI().openModal(`<h2 data-sub="Drag on the picture" data-ic="waves">Liquify</h2>
    <div class="lq-wrap"><div class="lq-stage"><canvas id="lqCv"></canvas><canvas id="lqCur"></canvas></div>
    <div class="lq-side">
      <div class="lq-tools" role="radiogroup" aria-label="Liquify tool">${[['push','Push','pointer'],['bloat','Bloat','maximize-2'],['pucker','Pucker','scan'],['twirl','Twirl','rotate-cw'],['twirlL','Twirl left','rotate-ccw'],['smooth','Smooth','droplet'],['restore','Restore','undo-2']].map(([k,l,i],n)=>`<button data-t="${k}" class="${n?'':'on'}" role="radio">${ico(i)}<span>${l}</span></button>`).join('')}</div>
      <div class="frow"><label>Size</label><input type="range" id="lqSize" min="10" max="400" value="90" style="flex:1"><b id="lqSizeV">90</b></div>
      <div class="frow"><label>Strength</label><input type="range" id="lqStr" min="5" max="100" value="45" style="flex:1"><b id="lqStrV">45</b></div>
      <div class="frow"><button class="btn icBtn" id="lqUndo">${ico('undo-2')}<span>Undo</span></button><button class="btn" id="lqReset">Reset all</button></div>
      <p style="color:var(--dim);font-size:11.5px;margin:6px 0 0">Push drags pixels along. Bloat swells, Pucker shrinks. Hold the mouse still with Bloat, Pucker or Twirl to keep going. Ctrl+Z undoes a stroke.</p>
    </div></div>
    <div class="btnRow"><button class="btn" id="mCancel">Cancel</button><button class="btn primary" id="mOk">Apply</button></div>`);
  try{box.classList.add('wide')}catch(e){}
  const cv=box.querySelector('#lqCv'),cur=box.querySelector('#lqCur'),stage=box.querySelector('.lq-stage');
  const fitW=Math.min(760,Math.max(320,(window.innerWidth*0.94|0)-330)),fitH=Math.min(560,window.innerHeight*0.6|0);
  const k=Math.min(1,fitW/W,fitH/H),w=Math.max(8,Math.round(W*k)),h=Math.max(8,Math.round(H*k));
  cv.width=cur.width=w;cv.height=cur.height=h;stage.style.width=w+'px';stage.style.height=h+'px';
  const sc=document.createElement('canvas');sc.width=w;sc.height=h;sc.getContext('2d').drawImage(src,0,0,w,h);
  const sd=sc.getContext('2d').getImageData(0,0,w,h).data;
  const fx=new Float32Array(w*h),fy=new Float32Array(w*h);
  const out=cv.getContext('2d'),od=out.createImageData(w,h),o=od.data;
  const undo=[];let tool='push';
  const sample=(x,y,i)=>{ // bilinear sample of the preview source
    x=Math.max(0,Math.min(w-1.001,x));y=Math.max(0,Math.min(h-1.001,y));const x0=x|0,y0=y|0,ax=x-x0,ay=y-y0;
    const p00=(y0*w+x0)*4,p10=p00+4,p01=p00+w*4,p11=p01+4;
    for(let c=0;c<4;c++)o[i+c]=(sd[p00+c]*(1-ax)+sd[p10+c]*ax)*(1-ay)+(sd[p01+c]*(1-ax)+sd[p11+c]*ax)*ay;
  };
  const render=(x0=0,y0=0,x1=w,y1=h)=>{
    x0=Math.max(0,x0|0);y0=Math.max(0,y0|0);x1=Math.min(w,Math.ceil(x1));y1=Math.min(h,Math.ceil(y1));
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const j=y*w+x;sample(x+fx[j],y+fy[j],j*4)}
    out.putImageData(od,0,0,x0,y0,x1-x0,y1-y0);
  };
  render();
  const size=()=>+box.querySelector('#lqSize').value*k*Math.max(1,W/1600),str=()=>+box.querySelector('#lqStr').value/100;
  const dab=(cx,cy,mx,my)=>{
    const R=Math.max(3,size()/2),s=str(),R2=R*R;
    const x0=Math.max(0,Math.floor(cx-R)),x1=Math.min(w,Math.ceil(cx+R)),y0=Math.max(0,Math.floor(cy-R)),y1=Math.min(h,Math.ceil(cy+R));
    // read from a copy so a dab doesn't feed on itself
    const ox=fx.slice(),oy=fy.slice();
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const dx=x-cx,dy=y-cy,d2=dx*dx+dy*dy;if(d2>=R2)continue;
      const f=Math.pow(1-d2/R2,2)*s,j=y*w+x;
      if(tool==='push'){ // backward map: sample from where this pixel's content came from
        const sx=x-mx*f,sy=y-my*f,ix=Math.max(0,Math.min(w-1,Math.round(sx))),iy=Math.max(0,Math.min(h-1,Math.round(sy))),jj=iy*w+ix;
        fx[j]=ox[jj]+(sx-x);fy[j]=oy[jj]+(sy-y)}
      else if(tool==='bloat'){fx[j]-=dx*f*0.12;fy[j]-=dy*f*0.12}
      else if(tool==='pucker'){fx[j]+=dx*f*0.12;fy[j]+=dy*f*0.12}
      else if(tool==='twirl'||tool==='twirlL'){const a=(tool==='twirl'?1:-1)*f*0.12,c=Math.cos(a),sn=Math.sin(a);const rx=dx*c-dy*sn,ry=dx*sn+dy*c;fx[j]+=rx-dx;fy[j]+=ry-dy}
      else if(tool==='smooth'){let ax=0,ay=0,n=0;for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++){const X=x+xx*2,Y=y+yy*2;if(X<0||Y<0||X>=w||Y>=h)continue;ax+=ox[Y*w+X];ay+=oy[Y*w+X];n++}fx[j]+=(ax/n-fx[j])*f;fy[j]+=(ay/n-fy[j])*f}
      else if(tool==='restore'){fx[j]*=1-f;fy[j]*=1-f}
    }
    render(x0,y0,x1,y1);
  };
  const pos=(e)=>{const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*w,y:(e.clientY-r.top)/r.height*h}};
  let down=null,hold=0;
  const showCur=(p)=>{const g=cur.getContext('2d');g.clearRect(0,0,w,h);if(!p)return;g.strokeStyle='#fff';g.lineWidth=1.5;g.beginPath();g.arc(p.x,p.y,Math.max(3,size()/2),0,7);g.stroke();g.strokeStyle='#0008';g.lineWidth=1;g.beginPath();g.arc(p.x,p.y,Math.max(3,size()/2)+1.5,0,7);g.stroke()};
  cur.addEventListener('pointerdown',(e)=>{e.preventDefault();try{cur.setPointerCapture(e.pointerId)}catch(_){}undo.push([fx.slice(),fy.slice()]);if(undo.length>25)undo.shift();down=pos(e);
    if(tool!=='push'){dab(down.x,down.y,0,0);clearInterval(hold);hold=setInterval(()=>{if(down)dab(down.x,down.y,0,0)},40)}});
  cur.addEventListener('pointermove',(e)=>{const p=pos(e);showCur(p);if(!down)return;
    if(tool==='push'){const mx=p.x-down.x,my=p.y-down.y,dist=Math.hypot(mx,my);if(dist<1)return;const steps=Math.ceil(dist/Math.max(2,size()/8));for(let i=1;i<=steps;i++){const t=i/steps;dab(down.x+mx*t,down.y+my*t,mx/steps*1.6,my/steps*1.6)}}
    down=p});
  const up=()=>{down=null;clearInterval(hold)};
  cur.addEventListener('pointerup',up);cur.addEventListener('pointercancel',up);cur.addEventListener('pointerleave',()=>showCur(null));
  box.querySelectorAll('.lq-tools button').forEach(b=>b.onclick=()=>{tool=b.dataset.t;box.querySelectorAll('.lq-tools button').forEach(x=>x.classList.toggle('on',x===b))});
  box.querySelector('#lqSize').oninput=(e)=>box.querySelector('#lqSizeV').textContent=e.target.value;
  box.querySelector('#lqStr').oninput=(e)=>box.querySelector('#lqStrV').textContent=e.target.value;
  const doUndo=()=>{const u=undo.pop();if(!u)return;fx.set(u[0]);fy.set(u[1]);render()};
  box.querySelector('#lqUndo').onclick=doUndo;
  box.querySelector('#lqReset').onclick=()=>{undo.push([fx.slice(),fy.slice()]);fx.fill(0);fy.fill(0);render()};
  box.addEventListener('keydown',(e)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();e.stopPropagation();doUndo()}},{signal:box.life.signal});
  box.querySelector('#mCancel').onclick=()=>{clearInterval(hold);window.supCloseModal()};
  box.querySelector('#mOk').onclick=()=>{
    clearInterval(hold);
    // apply the field at full size (field upsampled bilinearly, displacement scaled by 1/k)
    try{C().showLoader(true)}catch(e){}
    setTimeout(()=>{
      const sdata=src.getContext('2d').getImageData(0,0,W,H).data,dst=new ImageData(W,H),dd=dst.data,ik=1/k;
      const fieldAt=(X,Y,arr)=>{const x=Math.max(0,Math.min(w-1.001,X*k)),y=Math.max(0,Math.min(h-1.001,Y*k)),x0=x|0,y0=y|0,ax=x-x0,ay=y-y0,j=y0*w+x0;
        return ((arr[j]*(1-ax)+arr[j+1]*ax)*(1-ay)+(arr[j+w]*(1-ax)+arr[j+w+1]*ax)*ay)};
      for(let Y=0;Y<H;Y++)for(let X=0;X<W;X++){
        const sx=Math.max(0,Math.min(W-1.001,X+fieldAt(X,Y,fx)*ik)),sy=Math.max(0,Math.min(H-1.001,Y+fieldAt(X,Y,fy)*ik));
        const x0=sx|0,y0=sy|0,ax=sx-x0,ay=sy-y0,p00=(y0*W+x0)*4,p10=p00+4,p01=p00+W*4,p11=p01+4,i=(Y*W+X)*4;
        for(let c=0;c<4;c++)dd[i+c]=(sdata[p00+c]*(1-ax)+sdata[p10+c]*ax)*(1-ay)+(sdata[p01+c]*(1-ax)+sdata[p11+c]*ax)*ay;
      }
      L.canvas.getContext('2d').putImageData(dst,0,0);
      try{C().rebakePristine()}catch(e){}
      C().pushHistory('Liquify');try{C().showLoader(false)}catch(e){}
      window.supCloseModal();C().render();
    },20);
  };
}

/* ---------------- Batch processing ---------------- */
// tiny ZIP writer (stored, no compression) so a batch downloads as one file
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0}
function zip(files){ // files: [{name, data:Uint8Array}]
  const enc=new TextEncoder(),parts=[],central=[];let off=0;
  for(const f of files){
    const nm=enc.encode(f.name),crc=crc32(f.data),sz=f.data.length;
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(8,0,true);h.setUint32(14,crc,true);h.setUint32(18,sz,true);h.setUint32(22,sz,true);h.setUint16(26,nm.length,true);
    parts.push(new Uint8Array(h.buffer),nm,f.data);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint32(16,crc,true);c.setUint32(20,sz,true);c.setUint32(24,sz,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    central.push(new Uint8Array(c.buffer),nm);off+=30+nm.length+sz;
  }
  const clen=central.reduce((s,a)=>s+a.length,0);
  const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,clen,true);e.setUint32(16,off,true);
  return new Blob([...parts,...central,new Uint8Array(e.buffer)],{type:'application/zip'});
}
const RECIPES=[
  ['auto','Auto contrast',()=>FX().autoContrast()],
  ['warm','Warm up a little',()=>FX().temperature(18,0)],
  ['vivid','More vivid',()=>FX().vibrance(30)],
  ['sharpen','Sharpen',()=>FX().sharpen(60)],
  ['denoise','Reduce noise',()=>FX().denoise(50)],
  ['bw','Black & white',()=>FX().grayscale()],
  ['vignette','Soft vignette',()=>FX().vignette(40)],
];
function waitFor(test,ms=8000){return new Promise((res,rej)=>{const t0=performance.now();const tick=()=>{if(test())return res();if(performance.now()-t0>ms)return rej(new Error('timeout'));setTimeout(tick,40)};tick()})}
function batch(actId){
  let files=[];const acts=window.SupActions?window.SupActions.list.filter(a=>a.steps.length):[];
  const lastScript=(()=>{try{return localStorage.getItem('sup.script.last')||''}catch(e){return ''}})();
  const RI={auto:'wand-sparkles',warm:'thermometer',vivid:'palette',sharpen:'triangle',denoise:'grip',bw:'circle-half',vignette:'aperture'};
  const box=UI().openModal(`<h2>Batch process</h2><p>The same edits on many pictures, downloaded together. The document you have open is set aside meanwhile and put back afterwards.</p>
    <div class="wnH"><u>1</u>Pictures</div><button type="button" class="wnPick" id="bPick">${ico('image-plus')}<b>Choose pictures…</b><small id="bCount">None chosen</small></button>
    <div class="wnH"><u>2</u>What to do</div><div class="frow"><label>Action</label><select id="bAct" style="flex:1"><option value="">None</option>${acts.map(a=>`<option value="${esc(a.id)}"${a.id===actId?' selected':''}>${esc(a.name)}</option>`).join('')}</select></div>
    <div class="bt-grid">${RECIPES.map(r=>`<label class="wnTg"><input type="checkbox" data-r="${r[0]}">${ico(RI[r[0]]||'sparkles')}<span>${r[1]}</span></label>`).join('')}</div>
    <div class="frow"><label class="wnDim"><input type="checkbox" id="bRes"> Resize so the longest side is</label><span class="wnU" style="width:96px"><input type="number" id="bResN" value="1600" min="16" max="8192"><i>px</i></span></div>
    <details class="bt-scr"><summary>Also run a script</summary><textarea id="bScr" spellcheck="false" placeholder="// same API as File › Scripts — runs on each picture">${esc(lastScript)}</textarea><label class="wnDim"><input type="checkbox" id="bScrOn"> Run this script on each picture</label></details>
    <div class="wnH"><u>3</u>Save as</div><div class="wnCols" style="--n:3"><label class="wnF"><span>Format</span><select id="bFmt"><option value="image/jpeg">JPEG</option><option value="image/png">PNG</option>${C().canWebP()?'<option value="image/webp">WebP</option>':''}</select></label><label class="wnF"><span>Quality</span><span class="wnU"><input type="number" id="bQ" value="88" min="10" max="100"><i>%</i></span></label><label class="wnF"><span>Name ending</span><input type="text" id="bSuf" value="-edited"></label></div>
    <div class="btnRow"><button class="btn" id="mCancel">Close</button><button class="btn primary icBtn" id="bGo" disabled>${ico('play')}<span>Process</span></button></div>`);
  const pick=document.createElement('input');pick.type='file';pick.accept='image/*';pick.multiple=true;
  pick.onchange=()=>{files=[...pick.files].filter(f=>/^image\//.test(f.type));box.querySelector('#bCount').textContent=files.length?files.length+' picture'+(files.length===1?'':'s')+': '+files.slice(0,3).map(f=>f.name).join(', ')+(files.length>3?', …':''):'None chosen';box.querySelector('#bPick').classList.toggle('on',!!files.length);box.querySelector('#bGo').disabled=!files.length};
  box.querySelector('#bPick').onclick=()=>pick.click();
  let stop=false;
  box.querySelector('#mCancel').onclick=()=>{stop=true;window.supCloseModal()};
  box.querySelector('#bGo').onclick=async()=>{
    const recipes=[...box.querySelectorAll('[data-r]:checked')].map(c=>RECIPES.find(r=>r[0]===c.dataset.r));
    const resize=box.querySelector('#bRes').checked?Math.max(16,Math.min(8192,+box.querySelector('#bResN').value||1600)):0;
    const script=box.querySelector('#bScrOn').checked?box.querySelector('#bScr').value:'',action=box.querySelector('#bAct').value;
    const fmt=box.querySelector('#bFmt').value,q=(+box.querySelector('#bQ').value||88)/100,suf=box.querySelector('#bSuf').value.replace(/[^\w\- ]/g,'');
    const ext={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'}[fmt];
    // the dialog makes room (steps of an action may need it); a small window shows how far it is
    window.supCloseModal();stop=false;const pw=document.createElement('div');pw.id='bWait';pw.innerHTML=`<div role="status"><b id="bProgT"></b><div class="bw-bar"><i id="bProg"></i></div><button class="btn" id="bStop">Stop</button></div>`;document.body.appendChild(pw);document.body.classList.add('batching');pw.querySelector('#bStop').onclick=(e)=>{stop=true;e.target.disabled=true};
    const saved=C().collectProject(),out=[],failed=[],notes=new Map();
    const core=window.SupCore,ph=core.pushHistory;
    for(let i=0;i<files.length&&!stop;i++){
      const f=files[i];pw.querySelector('#bProgT').textContent=(i+1)+' of '+files.length+' · '+f.name;
      try{
        const url=await new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)});
        const im=await new Promise((res,rej)=>{const x=new Image();x.onload=()=>res(x);x.onerror=rej;x.src=url});
        core.applyProject({docW:im.naturalWidth,docH:im.naturalHeight,docName:f.name,layers:[{name:'Background',x:0,y:0,png:url,visible:true,opacity:1}]});
        await waitFor(()=>S().layers.length===1&&S().layers[0].name==='Background'&&S().docW===im.naturalWidth&&S().history.length>0);
        S().activeId=S().layers[0].id;
        core.pushHistory=function(){};
        try{
          if(action){const res=await window.SupActions.play(action,{quiet:true});for(const q of res.failed)notes.set(q[1],q[2])}
          for(const r of recipes)r[2]();
          if(resize){const mx=Math.max(S().docW,S().docH);if(mx!==resize){const k=resize/mx;core.resizeImage(S().docW*k,S().docH*k)}}
          if(script){const res=window.SupScript.run(script,document.createElement('div'));if(res&&!res.ok)throw new Error('script: '+(res.error&&res.error.message||res.error))}
        }finally{core.pushHistory=ph}
        const flat=core.getFlatCanvas();
        if(fmt==='image/jpeg'){const g=flat.getContext('2d');g.globalCompositeOperation='destination-over';g.fillStyle='#fff';g.fillRect(0,0,flat.width,flat.height)}
        const blob=await new Promise(r=>flat.toBlob(r,fmt,q));
        out.push({name:f.name.replace(/\.[^.]+$/,'')+suf+'.'+ext,data:new Uint8Array(await blob.arrayBuffer())});
      }catch(e){failed.push(f.name);console.warn(e)}
      pw.querySelector('#bProg').style.width=Math.round((i+1)/files.length*100)+'%';
    }
    core.applyProject(saved);
    await waitFor(()=>S().history.length>0).catch(()=>{});pw.remove();document.body.classList.remove('batching');
    if(out.length){
      const blob=out.length===1?new Blob([out[0].data],{type:fmt}):zip(out);
      const name=out.length===1?out[0].name:'batch'+suf+'.zip';
      const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);
    }
    toast(`Processed ${out.length} of ${files.length}`+(failed.length?` — couldn’t do: ${failed.slice(0,3).join(', ')}${failed.length>3?'…':''}`:''));
    if(notes.size)UI().openModal(`<h2 data-size="M">Some steps were skipped</h2><ul class="wnLi">${[...notes].slice(0,12).map(q=>`<li><b>${esc(q[0])}</b>: ${esc(q[1])}</li>`).join('')}</ul><div class="btnRow"><button class="btn primary" data-close-modal>OK</button></div>`);
  };
}

/* ---------------- styles + menus ---------------- */
const st=document.createElement('style');
st.textContent=`
.gm-bar{height:26px;border:1px solid var(--line2);margin-bottom:8px}
.sc-tabs{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px}
.sc-tabs button{display:inline-flex;align-items:center;gap:6px;background:var(--well);border:1px solid var(--line2);color:var(--txt);padding:5px 9px;cursor:pointer;font:inherit;font-size:12px}
.sc-tabs button i{width:11px;height:11px;box-shadow:0 0 0 1px #0006}
.sc-tabs button.on{border-color:var(--acc);background:var(--sel)}
.sc-tabs button.dirty::after{content:"";width:5px;height:5px;border-radius:50%;background:var(--hi)}
.lq-wrap{display:flex;gap:14px;align-items:flex-start;flex-wrap:wrap}
.lq-stage{position:relative;flex:none;background:repeating-conic-gradient(#3a3a42 0 25%,#2a2a30 0 50%) 0 0/12px 12px;box-shadow:0 0 0 1px var(--line2)}
.lq-stage canvas{position:absolute;inset:0;width:100%;height:100%}
#lqCur{cursor:none;touch-action:none}
.lq-side{flex:1;min-width:220px}
.lq-tools{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-bottom:8px}
.lq-tools button{display:flex;align-items:center;gap:6px;background:var(--well);border:1px solid var(--line2);color:var(--txt);padding:7px 8px;cursor:pointer;font:inherit;font-size:12px}
.lq-tools button.on{border-color:var(--acc);background:var(--sel)}
.lq-tools .ic{width:15px;height:15px}
.lq-side .frow label{min-width:60px}
.bt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:4px 12px;margin:6px 0 10px}
.bt-ck{display:flex;align-items:center;gap:7px;color:var(--txt);cursor:pointer}
.bt-ck input{accent-color:var(--acc)}
#bWait{position:fixed;inset:0;z-index:100000;display:grid;place-items:center;background:#0006}#bWait>div{width:min(420px,90vw);display:grid;gap:12px;padding:18px;background:var(--panel);border:1px solid var(--line2);border-radius:min(var(--rad,0px),8px);box-shadow:0 20px 60px #000a}#bWait b{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#bWait .btn{justify-self:end}.bw-bar{height:6px;background:var(--well);border-radius:min(var(--rad,0px),3px);overflow:hidden}.bw-bar i{display:block;height:100%;width:0;background:var(--acc)}body.batching #modalBackEl{opacity:0}
.bt-scr{margin:8px 0}.bt-scr summary{cursor:pointer;color:var(--dim)}
.bt-scr textarea{width:100%;box-sizing:border-box;height:110px;margin:6px 0;background:var(--well);border:1px solid var(--line2);color:var(--txt);font:11.5px/1.4 ui-monospace,Menlo,monospace;padding:8px}`;
document.head.appendChild(st);
function boot(){
  try{
    const M=UI().MENUS;
    const adj=M.find(m=>m.label==='Adjust');if(adj&&!adj.items.some(i=>i.label==='Gradient map…')){const at=adj.items.findIndex(i=>i.label==='Curves…');adj.items.splice(at+1,0,{label:'Gradient map…',fn:gradientMap},{label:'Selective color…',fn:selectiveColor})}
    const flt=M.find(m=>m.label==='Filter');if(flt&&!flt.items.some(i=>i.label==='Liquify…'))flt.items.unshift({label:'Liquify…',key:'Shift+Ctrl+X',fn:liquify},{label:'—'});
    const file=M.find(m=>m.label==='File');if(file&&!file.items.some(i=>i.label==='Batch process…')){const at=file.items.findIndex(i=>i.label==='Scripts…');file.items.splice(at+1,0,{label:'Batch process…',fn:()=>batch()})}
  }catch(e){}
  window.addEventListener('keydown',(e)=>{const t=e.target;if(t&&/INPUT|TEXTAREA|SELECT/.test(t.tagName))return;if((e.ctrlKey||e.metaKey)&&e.shiftKey&&(e.key==='X'||e.key==='x')){e.preventDefault();e.stopPropagation();liquify()}},true);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
window.SupPhoto2={liquify,gradientMap,selectiveColor,batch,zip};
})();
