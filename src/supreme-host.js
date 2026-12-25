/* supreme-host.js — makes the editor work inside the Claude artifact frame.
   - Downloads: the frame blocks <a download>. Every programmatic a.click() with a
     download name is routed through the host's `downloads` capability instead
     (with the old behaviour as a fallback outside the frame).
   - Confirm: window.confirm is blocked; supConfirm(msg) is an in-page async version.
   Load this BEFORE the other supreme-*.js scripts. */
(function(){
  'use strict';
  // ---- fetch(Request): the artifact frame forwards fetches to its host with postMessage, and a
  // Request object can't be copied that way ("DataCloneError … Request object could not be cloned").
  // three.js loaders always pass a Request, so hand over the same thing as a plain URL + options.
  // Its rules also refuse data: addresses, so what stands in the address itself is read right here.
  try{const of=window.fetch;if(of&&typeof Request!=='undefined'){
    const wrapped=function(input,init){
      const u=typeof input==='string'?input:input&&(input.url||input.href);
      if(typeof u==='string'&&/^data:/i.test(u)){let b=null;try{b=dataUrlToBlob(u)}catch(e){return Promise.reject(new TypeError('Failed to fetch'))}if(b)return Promise.resolve(new Response(b,{status:200,headers:{'content-type':b.type||'application/octet-stream','content-length':String(b.size)}}))}
      if(input instanceof Request&&(input.method==='GET'||input.method==='HEAD')){
        const h={};try{input.headers.forEach((v,k)=>{h[k]=v})}catch(e){}
        const opt={method:input.method,headers:h,credentials:input.credentials==='include'?'include':input.credentials==='omit'?'omit':'same-origin',cache:input.cache,redirect:input.redirect};
        if(input.signal)opt.signal=input.signal;
        return of.call(window,input.url,Object.assign(opt,init||{}));
      }
      return of.apply(window,arguments)};
    window.fetch=wrapped}}catch(e){}
  // ---- remember Blobs behind object URLs so we can hand the real data over ----
  const blobs=new Map();
  const origCreate=URL.createObjectURL.bind(URL);
  URL.createObjectURL=function(obj){const u=origCreate(obj);try{if(obj instanceof Blob)blobs.set(u,obj)}catch(e){}return u};
  const origRevoke=URL.revokeObjectURL.bind(URL);
  URL.revokeObjectURL=function(u){blobs.delete(u);return origRevoke(u)};

  let dl=null,dlReady=null;
  function getDownloads(){
    if(!dlReady){
      dlReady=(window.claude&&typeof window.claude.use==='function')
        ? window.claude.use('downloads').then(d=>{dl=d;return d}).catch(()=>null)
        : Promise.resolve(null);
    }
    return dlReady;
  }
  // window.claude may appear slightly after load; ask once it exists
  if(window.claude)getDownloads();
  else window.addEventListener('load',()=>{if(window.claude)getDownloads()});

  function dataUrlToBlob(u){
    const m=/^data:([^,]*?)(;base64)?,(.*)$/is.exec(u);if(!m)return null;
    if(m[2]){const bin=atob(m[3].includes('%')?decodeURIComponent(m[3]):m[3]);const a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:m[1]})}
    return new Blob([decodeURIComponent(m[3])],{type:m[1]});
  }
  function toast(msg){try{if(window.SupCore&&window.SupCore.toast)window.SupCore.toast(msg)}catch(e){}}

  async function supSave(filename,href){
    let data=blobs.get(href)||null;
    if(!data&&/^data:/.test(href))data=dataUrlToBlob(href);
    const d=dl||await getDownloads();
    if(!d||!data)return false; // not in the frame → let the normal download happen
    try{
      await d.save({filename,data});
      toast('Saved '+filename);
    }catch(e){
      const c=e&&e.code;
      if(c==='declined')toast('Save cancelled');
      else if(c==='rate_limited')toast('A save is already waiting — try again in a moment');
      else if(c==='rejected_extension'||c==='extension_not_enabled')toast('This file type can’t be saved here');
      else if(c==='host_unavailable')toast('Saving isn’t supported in this app — open the page in a browser');
      else toast('Save failed');
    }
    return true;
  }
  window.supSave=supSave;

  const origClick=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    const name=this.getAttribute('download');
    if(name==null||!this.href)return origClick.call(this);
    const a=this,href=this.href;
    // try the host first; fall back to the browser's own download
    if(dl===null&&!window.claude)return origClick.call(a);
    supSave(name||'download',href).then(handled=>{if(!handled)origClick.call(a)});
  };

  // ---- in-page confirm ---- (looks like the other windows: supreme-windows.css, .supQ)
  window.supConfirm=function(msg,okLabel){
    msg=String(msg);let cut=msg.length,deep=0; // the question itself, then what it means (names in quotes may have dots)
    for(let i=0;i<msg.length-1;i++){const c=msg[i];if(c==='“')deep++;else if(c==='”')deep--;else if(deep<1&&/[?.!]/.test(c)&&msg[i+1]===' '){cut=i+1;break}}
    const kind=/^(Delete|Remove)\b/.exec(msg),bad=!!kind||/will be lost/.test(msg),ico=(n)=>window.ico?window.ico(n):'';
    return new Promise(res=>{
      const bg=document.createElement('div'),box=document.createElement('div'),q=document.createElement('b'),more=document.createElement('p'),im=document.createElement('i'),row=document.createElement('footer'),was=document.activeElement;
      bg.className='supQbg';box.className='supQ'+(bad?' bad':'');box.setAttribute('role','alertdialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label',msg);
      im.innerHTML=ico(kind?'trash-2':bad||/\bcode\b/.test(msg)?'triangle-alert':'circle-help');q.textContent=msg.slice(0,cut);more.textContent=msg.slice(cut).trim();
      const mk=(t,primary)=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.className='btn'+(primary?' primary':'');return b},no=mk('Cancel'),yes=mk(okLabel||(kind?kind[1]:(/^(Close|Convert)\b/.exec(msg)||['','OK'])[1]),true);
      box.append(im,q);if(more.textContent)box.append(more);row.append(no,yes);box.append(row);bg.append(box);document.body.append(bg);
      const done=v=>{document.removeEventListener('keydown',key,true);bg.remove();try{if(was&&was.isConnected)was.focus({preventScroll:true})}catch(e){}res(v)};
      const key=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();done(false)}else if(e.key==='Enter'){e.preventDefault();done(document.activeElement!==no)}else if(e.key==='Tab'||e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();(document.activeElement===yes?no:yes).focus()}};
      document.addEventListener('keydown',key,true);
      no.onclick=()=>done(false);yes.onclick=()=>done(true);
      bg.addEventListener('pointerdown',e=>{if(e.target===bg)done(false)});
      yes.focus();
    });
  };
})();
