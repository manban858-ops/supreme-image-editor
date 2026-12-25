/* Supreme net: runs small neural networks on this computer, in the background. Nothing is sent anywhere.
   The engine is C compiled to WebAssembly (net.c, packed in bin/net.js); a network is a list of steps with their weights (made by make_net.py).
   Exposes window.SupNet = {load, run, pool, busy}. */
(function(){
"use strict";
/* the part that runs in a worker */
const CORE=function(){
  let X=null,M=null,H=null,base=0,wt=null,ready=null;
  const f32=()=>new Float32Array(M.buffer);
  async function init(wasm,relaxed,net){let m=null;for(const b of [relaxed,wasm]){try{if(b&&WebAssembly.validate(b)){m=await WebAssembly.instantiate(b,{});break}}catch(e){}}if(!m)throw new Error('This browser is too old for this');X=m.instance.exports;M=X.memory;
    const n=new DataView(net.buffer,net.byteOffset).getUint32(0,true);H=JSON.parse(new TextDecoder().decode(net.subarray(4,4+n)));const W=net.subarray(4+n);let heap=(X.heap()+63)&~63;
    // weights first, then the work area
    const L=[];let at=heap;for(const q of H.ops)for(const k of ['W','B','P'])if(q[k]){L.push([q,k,at]);at+=((q[k][2]+15)&~15)*4}base=at;const need=at+(H.mem+H.scratch+64)*4,have=M.buffer.byteLength;if(need>have)M.grow(Math.ceil((need-have)/65536));
    const U=new Uint8Array(M.buffer);for(const [q,k,p] of L){const [t,o,c,n4,pk,per]=q[k];if(t==='h'){U.set(W.subarray(o,o+c*2),p);X.half(p,p,c)}
      else{ // a byte per weight and a scale per output channel
        const sc=new Float32Array(W.slice(o,o+n4*4).buffer),b=new Int8Array(W.buffer,W.byteOffset+o+n4*4,c),F=new Float32Array(M.buffer,p,c);if(pk)for(let g=0,i=0;g<n4;g+=4){const a0=sc[g],a1=sc[g+1],a2=sc[g+2],a3=sc[g+3];for(let j=0;j<per;j++,i+=4){F[i]=b[i]*a0;F[i+1]=b[i+1]*a1;F[i+2]=b[i+2]*a2;F[i+3]=b[i+3]*a3}}else for(let i=0;i<c;i++)F[i]=b[i]*sc[(i/per)|0]}
      q[k]=p}return {input:H.input,outputs:H.outputs}}
  function run(x,say){const F=f32(),I=H.input,P=(i)=>base+i*4,S=base+H.mem*4,[at,c,h,w]=I; // x comes channel by channel: [c][h][w]
    for(let i=0;i<c;i++)for(let y=0;y<h;y++)F.set(x.subarray((i*h+y)*w,(i*h+y+1)*w),(P(at)>>2)+(y*c+i)*w);
    let k=0,t=Date.now();for(const q of H.ops){const i=P(q.I[0]),o=P(q.O);switch(q.t){
      case 'c3':X.conv3(i,o,q.ic,q.oc,q.h,q.w,q.d,q.W,q.B,q.a,q.P||0,S);break;
      case 'c1':X.conv1(i,o,q.ic,q.oc,q.h,q.w,q.W,q.B,q.a,q.P||0);break;
      case 'cg':X.convg(i,o,q.ic,q.oc,q.h,q.w,q.k,q.s,q.p[0],q.p[1],q.oh,q.ow,q.W,q.B,q.a,S);break;
      case 'cd':X.convd(i,o,q.ic,q.h,q.w,q.k,q.s,q.p[0],q.p[1],q.oh,q.ow,q.W,q.B,q.a,S);break;
      case 'mp':X.pool2(i,o,q.ic,q.h,q.w);break;
      case 'rs':X.resize(i,o,q.ic,q.h,q.w,q.oh,q.ow,q.m,S);break;
      case 'nn':{const G=f32(),a=i>>2,b=o>>2;for(let y=0;y<q.oh;y++){const Y=Math.floor(y*q.h/q.oh);for(let j=0;j<q.ic;j++)for(let x=0;x<q.ow;x++)G[b+(y*q.ic+j)*q.ow+x]=G[a+(Y*q.ic+j)*q.w+Math.floor(x*q.w/q.ow)]}break}
      case 'ps':{const G=f32(),a=i>>2,b=o>>2,r=q.r,W=q.w,oc=q.ic/(r*r);for(let y=0;y<q.h;y++)for(let j=0;j<oc;j++)for(let u=0;u<r;u++)for(let v=0;v<r;v++){const s=a+(y*q.ic+j*r*r+u*r+v)*W,d=b+((y*r+u)*oc+j)*W*r+v;for(let x=0;x<W;x++)G[d+x*r]=G[s+x]}break}
      case 'ct':{let c=0,all=q.c.reduce((s,v)=>s+v,0);q.I.forEach((p,j)=>{X.cat(P(p),o,q.c[j],q.h,q.w,c,all);c+=q.c[j]});break}
      case 'ac':{const G=f32(),a=i>>2,b=o>>2;for(let j=0;j<q.n;j++){const v=G[a+j];G[b+j]=v<0?0:q.a===2&&v>6?6:v}break}
      case 'pr':{const G=f32(),a=i>>2,b=o>>2,s=q.P>>2;for(let y=0,k=0;y<q.h;y++)for(let j=0;j<q.c;j++){const p=G[s+j];for(let x=0;x<q.w;x++,k++){const v=G[a+k];G[b+k]=v<0?v*p:v}}break}
      case 'zp':f32().fill(0,o>>2,(o>>2)+q.n);X.cat(i,o,q.ic,q.h,q.w,0,q.all);break;
      case 'ad':X.add(i,P(q.I[1]),o,q.n,q.a);break}
      k++;if(say&&Date.now()-t>90){t=Date.now();say(k/H.ops.length)}}
    const G=f32();return H.outputs.map(([at,c,h,w,sg])=>{const r=new Float32Array(c*h*w),b=P(at)>>2;for(let y=0;y<h;y++)for(let i=0;i<c;i++)r.set(G.subarray(b+(y*c+i)*w,b+(y*c+i+1)*w),(i*h+y)*w);if(sg)for(let i=0;i<r.length;i++)r[i]=1/(1+Math.exp(-r[i]));return r})}
  return {init,run,get head(){return H}}};
if(typeof module!=='undefined'){module.exports={CORE};return}

const files=new Map();let eng=null;
const bin=(id,say)=>window.SupModels3D.bin(id,say);
const engine=()=>eng||(eng=bin('net').then(o=>({a:o['net.wasm'].b,r:o['netr.wasm'].b})).catch(e=>{eng=null;throw e}));
// 'u2netp' is a pack of its own, 'face.mesh' is one of several networks in a pack
const file=(id,say)=>{if(window.SupNoAI)try{window.SupNoAI.stop()}catch(e){return Promise.reject(e)}let p=files.get(id);if(!p){const [pack,part]=id.split('.');p=bin('ai-'+pack,say).then(o=>o[(part||'net')+'.bin'].b);p.catch(()=>files.delete(id));files.set(id,p)}return p};
const url=()=>URL.createObjectURL(new Blob(['"use strict";const N=('+CORE.toString()+')();onmessage=async(e)=>{const m=e.data;try{if(m.t==="init"){const r=await N.init(m.wasm,m.relaxed,m.net);postMessage({t:"ready",r})}else{const r=N.run(m.x,(p)=>postMessage({t:"at",k:m.k,p}));postMessage({t:"out",k:m.k,r},r.map(q=>q.buffer))}}catch(x){postMessage({t:"err",k:m.k,e:String(x&&x.message||x)})}}'],{type:'text/javascript'}));
class Runner{ // one network in one worker
  constructor(id){this.id=id;this.k=0;this.wait=new Map()}
  async start(say){const [E,net]=await Promise.all([engine(),file(this.id,say)]);await new Promise((ok,no)=>{const w=this.w=new Worker(url());w.onerror=(e)=>{no(new Error('The network could not start'));this.fail('stopped')};w.onmessage=(e)=>{const m=e.data;if(m.t==='ready'){this.io=m.r;ok()}else if(m.t==='err'&&m.k==null)no(new Error(m.e));else{const q=this.wait.get(m.k);if(!q)return;if(m.t==='at')q.say&&q.say(m.p);else{this.wait.delete(m.k);m.t==='out'?q.ok(m.r):q.no(new Error(m.e))}}};w.postMessage({t:'init',wasm:E.a,relaxed:E.r,net})});return this}
  fail(m){for(const q of this.wait.values())q.no(new Error(m));this.wait.clear()}
  run(x,say){return new Promise((ok,no)=>{const k=++this.k;this.wait.set(k,{ok,no,say});this.w.postMessage({t:'run',k,x},[x.buffer])})}
  end(){if(this.w)this.w.terminate();this.w=null;this.fail('stopped')}
}
// a runner stays for a while after its last use, then its memory is given back
const kept=new Map();
async function load(id,say){let q=kept.get(id);if(!q){const r=new Runner(id);q={r,p:r.start(say)};q.p.catch(()=>kept.delete(id));kept.set(id,q)}clearTimeout(q.t);await q.p;q.t=setTimeout(()=>{if(q.r.wait.size)return load(id);kept.delete(id);q.r.end()},90000);return q.r}
async function run(id,x,say){const r=await load(id,say&&((p)=>say(p*.3,'load')));return r.run(x,say&&((p)=>say(.3+p*.7,'run')))}
// several workers for work that comes in pieces
async function pool(id,n,say){const L=[];for(let i=0;i<n;i++)L.push(new Runner(id));await Promise.all(L.map((r,i)=>r.start(i?null:say)));return {L,end(){L.forEach(r=>r.end())}}}
const can=()=>typeof WebAssembly!=='undefined'&&typeof Worker!=='undefined';
// everything given back at once
function drop(){for(const q of kept.values()){clearTimeout(q.t);q.r.end()}kept.clear();files.clear()}
window.SupNet={load,run,pool,can,drop,cores:()=>Math.max(1,Math.min(8,(navigator.hardwareConcurrency||2)-1))};
})();
