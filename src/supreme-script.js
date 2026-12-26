/* Supreme scripting: Photoshop/ExtendScript-compatible script console.
   Classic script (global scope shared with the other supreme-*.js files).
   Exposes window.SupScript = {open, run, app, ...}.

   Supported Photoshop subset (ES5-friendly — `var`, no modules needed):
     app.activeDocument            the open document (also app.documents[0])
     doc.layers[i] / .length       top-level layers (array, indexable)
     doc.layers.getByName(name)    first layer with that name (searches folders too)
     doc.activeLayer               get/set the active layer proxy
     doc.selection.select(pts)     polygon; .selectAll() .fill(SolidColor[,opacity]) .deselect()
     doc.artLayers.add()           new blank layer ON TOP; set .kind = LayerKind.TEXT,
                                   then textItem.contents/size/position/color
     layer.name                    get/set (rename)
     layer.visible                 get/set (bool)
     layer.convertToSmart()          wrap pixels in a smart container (idempotent)
     layer.opacity                 get/set (0-100, Photoshop units)
     layer.translate(dx, dy)       offset pixels (non-destructive, like Move)
     layer.rotate(deg)             non-destructive rotation (like the Rotate tool)
     layer.duplicate()             copy placed directly above, returns new proxy
     textItem.contents/size/position([x,y])/color(SolidColor)/font
     new SolidColor()              set .rgb.red/.green/.blue (or .r/.g/.b)
     LayerKind                     {TEXT, NORMAL, SMARTOBJECT}
     stringIDToTypeID(s)           identity (so copied ExtendScript code parses)
     executeAction(id)             supports placedLayerEditContents: switches
                                   app.activeDocument into the smart container's
                                   contents; rotate there, then .save() + .close()
     alert(msg)                    toast + script-output line (non-blocking)

   History: script ops paint quietly (render only); the runner pushes ONE
   'Run script' history entry afterwards, so a whole script undoes in one step.
   Don't call undo()/restoreHist() mid-script — layer proxies resolve by id and
   may dangle after an undo. */
(function(){
"use strict";
const C=()=>window.SupCore, S=()=>window.Sup;
const T=(s)=>{try{return window.SupI18n?window.SupI18n.T(s):s}catch(e){return s}};
function refreshAll(){
  try{C().render()}catch(e){}
  try{if(typeof refreshLayersUI==='function')refreshLayersUI()}catch(e){}
  try{if(window.SupUI&&window.SupUI.refreshInspector)window.SupUI.refreshInspector()}catch(e){}
}
function rawOf(id){try{return C().getLayer(id)}catch(e){return null}}
function clampN(v,a,b){v=+v;if(!isFinite(v))v=a;return Math.max(a,Math.min(b,v))}

/* ---------------- Layer proxy (id-based, survives re-renders) ---------------- */
function Layer(id){this._id=id}
Object.defineProperties(Layer.prototype,{
  name:{get(){const L=rawOf(this._id);return L?L.name:''},
        set(v){const L=rawOf(this._id);if(!L)return;L.name=String(v);try{if(typeof refreshLayersUI==='function')refreshLayersUI()}catch(e){}}},
  visible:{get(){const L=rawOf(this._id);return L?L.visible!==false:true},
        set(v){const L=rawOf(this._id);if(!L)return;L.visible=!!v;try{C().render()}catch(e){}}},
  opacity:{get(){const L=rawOf(this._id);return L?Math.round((L.opacity==null?1:L.opacity)*100):100},
        set(v){const L=rawOf(this._id);if(!L)return;L.opacity=clampN(v,0,100)/100;try{C().render()}catch(e){}}},
});
Layer.prototype._raw=function(){return rawOf(this._id)};
Layer.prototype.translate=function(dx,dy){
  const L=rawOf(this._id);if(!L)throw new Error('translate: layer not found');
  L.x=(L.x||0)+Math.round(+dx||0);L.y=(L.y||0)+Math.round(+dy||0);
  try{C().render()}catch(e){}
};
Layer.prototype.rotate=function(deg){
  const L=rawOf(this._id);if(!L)throw new Error('rotate: layer not found');
  L.rot=((L.rot||0)+(+deg||0))%360;if(L._style)delete L._style;
  try{C().render()}catch(e){}
};
function copyFx(fx){try{return JSON.parse(JSON.stringify(fx||{shadow:0,glow:0,stroke:0}))}catch(e){return {shadow:0,glow:0,stroke:0}}}
Layer.prototype.duplicate=function(){
  const L=rawOf(this._id);if(!L)throw new Error('duplicate: layer not found');
  const st=S();st.activeId=L.id; // addLayer inserts right after the active item
  const N=C().addLayer(L.name+' copy',C().cloneCanvas(L.canvas),L.mask?C().cloneCanvas(L.mask):null);
  N.x=L.x||0;N.y=L.y||0;N.opacity=(L.opacity==null?1:L.opacity);N.fill=(L.fill==null?1:L.fill);
  N.rot=L.rot||0;N.blend=L.blend||'source-over';N.visible=L.visible!==false;
  N.fx=copyFx(L.fx);N.locked=false;
  N.maskDensity=(L.maskDensity==null?100:L.maskDensity);N.maskFeather=L.maskFeather||0;
  if(L.smart&&L.smart.src){try{N.smart=Object.assign({},L.smart)}catch(e){N.smart=null}}
  else N.smart=null;
  if(L.pristine&&L.pristine.canvas){try{N.pristine={canvas:C().cloneCanvas(L.pristine.canvas),x:L.pristine.x||0,y:L.pristine.y||0,w:L.pristine.w||L.pristine.canvas.width,h:L.pristine.h||L.pristine.canvas.height}}catch(e){N.pristine=null}}
  try{C().render()}catch(e){}
  return wrapLayer(N.id);
};
Layer.prototype.convertToSmart=function(){
  const L=rawOf(this._id);if(!L)throw new Error('convertToSmart: layer not found');
  if(L.type==='group')throw new Error('convertToSmart: groups cannot be smart containers');
  if(!L.smart)C().makeSmart(L);
  return this;
};
function wrapLayer(id){
  const L=rawOf(id);
  if(L&&L.type==='group')return new GroupLayer(id);
  if(L&&L._isArt)return new ArtLayer(id);
  return new Layer(id);
}
function GroupLayer(id){Layer.call(this,id)}
GroupLayer.prototype=Object.create(Layer.prototype);GroupLayer.prototype.constructor=GroupLayer;

/* ---------------- text (artLayers) ---------------- */
function normRGB(c){
  if(!c)return {r:0,g:0,b:0};
  const o=c.rgb||c;
  if(typeof o==='string'){try{const h=C().hexToRgb(o);return {r:h.r,g:h.g,b:h.b}}catch(e){return {r:0,g:0,b:0}}}
  const r=o.red!=null?o.red:(o.r!=null?o.r:0),g=o.green!=null?o.green:(o.g!=null?o.g:0),b=o.blue!=null?o.blue:(o.b!=null?o.b:0);
  return {r:clampN(r,0,255),g:clampN(g,0,255),b:clampN(b,0,255)};
}
function TextItem(art){
  this._art=art;this._contents='';this._size=48;this._pos=[100,100];
  this._color={red:0,green:0,blue:0};this._font='Inter, Arial';
}
Object.defineProperties(TextItem.prototype,{
  contents:{get(){return this._contents},set(v){this._contents=String(v==null?'':v);materializeText(this)}},
  size:{get(){return this._size},set(v){this._size=Math.max(4,+v||48);if(this._contents)materializeText(this)}},
  position:{get(){return this._pos.slice()},set(p){if(p&&p.length>=2)this._pos=[+p[0]||0,+p[1]||0];if(this._contents)materializeText(this)}},
  color:{get(){return this._color},set(c){this._color=c;if(this._contents)materializeText(this)}},
  font:{get(){return this._font},set(f){this._font=String(f||this._font);if(this._contents)materializeText(this)}},
});
function materializeText(ti){
  const L=rawOf(ti._art._id);if(!L)return;
  const x=L.canvas.getContext('2d');
  x.save();x.globalCompositeOperation='source-over';x.clearRect(0,0,L.canvas.width,L.canvas.height);x.restore();
  const rgb=normRGB(ti._color),size=Math.max(4,Math.round(ti._size));
  x.save();
  x.font=size+'px '+ti._font;x.fillStyle=`rgb(${rgb.r|0},${rgb.g|0},${rgb.b|0})`;
  x.textBaseline='alphabetic';x.textAlign='left';
  const lines=String(ti._contents).split('\n'),lh=size*1.2;
  lines.forEach((ln,i)=>x.fillText(ln,ti._pos[0],ti._pos[1]+i*lh));
  x.restore();
  L.name=String(ti._contents).split('\n')[0].slice(0,24)||'Text';
  S().activeId=L.id;
  try{C().render()}catch(e){}
  try{if(typeof refreshLayersUI==='function')refreshLayersUI()}catch(e){}
}
function ArtLayer(id){Layer.call(this,id);const L=rawOf(id);if(L)L._isArt=true;this.kind='NORMAL';this.textItem=new TextItem(this)}
ArtLayer.prototype=Object.create(Layer.prototype);ArtLayer.prototype.constructor=ArtLayer;

/* ---------------- documents ---------------- */
function topLayers(){
  // top-level items (leaves + groups), proxied
  const out=[];const arr=S().layers||[];
  for(const it of arr)out.push(wrapLayer(it.id));
  return out;
}
function findRawByName(name){
  let hit=null;
  try{C().eachLeaf(null,(L)=>{if(!hit&&L.name===name)hit=L})}catch(e){}
  if(!hit){try{for(const g of (S().layers||[])){if(!hit&&g.type==='group'&&g.name===name)hit=g}}catch(e){}}
  return hit;
}
function MainDoc(){}
Object.defineProperties(MainDoc.prototype,{
  name:{get(){return S().docName||'Untitled'}},
  width:{get(){return S().docW}},height:{get(){return S().docH}},
  activeLayer:{get(){const L=C().getActive();return L?wrapLayer(L.id):null},
    set(v){if(v&&v._id&&rawOf(v._id)){S().activeId=v._id;try{C().render()}catch(e){}}}},
});
MainDoc.prototype._isMain=true;
Object.defineProperty(MainDoc.prototype,'layers',{get(){
  const a=topLayers();
  a.getByName=function(n){const L=findRawByName(n);if(!L)throw new Error('Layer not found: '+n);return wrapLayer(L.id)};
  return a;
}});
MainDoc.prototype.artLayers={add(){
  const n='Layer '+((()=>{try{return C().leafCount()}catch(e){return S().layers.length}})()+1);
  // like a fresh layer in the Layers panel: goes on TOP of the stack, so
  // text/art a script adds is never buried under earlier duplicates
  try{const st=S(),top=st.layers[st.layers.length-1];if(top&&top.type!=='group')st.activeId=top.id}catch(e){}
  const L=C().addLayer(n); // blank transparent full-doc layer
  L._isArt=true;try{C().render()}catch(e){}
  return new ArtLayer(L.id);
}};
/* doc.selection: select([[x,y],...]) / selectAll() / fill(SolidColor) / deselect().
   Script-local polygon (doesn't disturb the editor's marching ants). */
function colCss(c){const r=c&&c.rgb||{};const v=(a,b)=>clampN(a!=null?a:b,0,255)|0;return 'rgb('+v(r.red,r.r)+','+v(r.green,r.g)+','+v(r.blue,r.b)+')'}
const scrSel={pts:null};
MainDoc.prototype.selection={
  select(pts){if(!Array.isArray(pts)||pts.length<3)throw new Error('selection.select needs [[x,y],[x,y],[x,y],...]');
    scrSel.pts=pts.slice(0,4096).map(p=>[+p[0]||0,+p[1]||0])},
  selectAll(){scrSel.pts=[[0,0],[S().docW,0],[S().docW,S().docH],[0,S().docH]]},
  deselect(){scrSel.pts=null},
  fill(color,opacity){
    const L=C().getActive();if(!L||!L.canvas)throw new Error('selection.fill: no active pixel layer');
    const pts=scrSel.pts||[[0,0],[S().docW,0],[S().docW,S().docH],[0,S().docH]];
    const g=L.canvas.getContext('2d'),ox=L.x||0,oy=L.y||0;
    g.save();g.globalAlpha=opacity==null?1:clampN(opacity,0,100)/100;g.fillStyle=colCss(color);
    g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0]-ox,p[1]-oy):g.moveTo(p[0]-ox,p[1]-oy));g.closePath();g.fill();g.restore();
    try{C().render()}catch(e){}
  }
};
MainDoc.prototype.save=function(){try{C().pushHistory('Script save')}catch(e){}};
MainDoc.prototype.close=function(){/* main doc stays open */};

/* smart-container contents doc (executeAction target) */
function rotateBaked(cv,deg){
  const rad=(+deg||0)*Math.PI/180,w=cv.width,h=cv.height;
  const cos=Math.abs(Math.cos(rad)),sin=Math.abs(Math.sin(rad));
  const n=document.createElement('canvas');
  n.width=Math.max(1,Math.round(w*cos+h*sin));n.height=Math.max(1,Math.round(w*sin+h*cos));
  const g=n.getContext('2d');g.translate(n.width/2,n.height/2);g.rotate(rad);g.drawImage(cv,-w/2,-h/2);
  return n;
}
function SmartLayer(hostId){this._hostId=hostId}
Object.defineProperties(SmartLayer.prototype,{
  name:{get(){const L=rawOf(this._hostId);return L?L.name+' (contents)':''},set(){}},
  visible:{get(){return true},set(){}},
  opacity:{get(){return 100},set(){}},
});
SmartLayer.prototype._raw=function(){const L=rawOf(this._hostId);return L&&L.smart?L.smart.src:null};
SmartLayer.prototype.rotate=function(deg){
  const L=rawOf(this._hostId);if(!L||!L.smart)throw new Error('Smart contents unavailable');
  C().setSmart(L,rotateBaked(L.smart.src,deg),null);
};
SmartLayer.prototype.translate=function(){/* contents-space move is a no-op in v1 */};
SmartLayer.prototype.duplicate=function(){throw new Error('Cannot duplicate inside smart contents')};
function SmartDoc(hostId){this._hostId=hostId;this._dirty=false;
  const self=this;
  this.layers=[new SmartLayer(hostId)];
  this.layers.getByName=function(n){const L=rawOf(hostId);if(L&&L.name===n)return self.layers[0];throw new Error('Layer not found: '+n)};
}
Object.defineProperties(SmartDoc.prototype,{
  name:{get(){const L=rawOf(this._hostId);return L?L.name+' contents':''}},
  activeLayer:{get(){return this.layers[0]},set(){}},
});
SmartDoc.prototype.save=function(){
  const L=rawOf(this._hostId);if(!L||!L.smart)throw new Error('Smart contents unavailable');
  try{C().render()}catch(e){} // the contents were already put back in place
  this._dirty=false;
};
SmartDoc.prototype.close=function(){popDoc()};

/* ---------------- app ---------------- */
const mainDoc=new MainDoc();
let stack=[];
const app={};
Object.defineProperties(app,{
  activeDocument:{get(){return stack.length?stack[stack.length-1]:mainDoc}},
  documents:{get(){
    const a=[mainDoc];
    a.add=function(w,h){try{C().newDocument(w||1600,h||1000,'#ffffff');C().pushHistory('Script new document')}catch(e){}return mainDoc};
    return a;
  }},
});
function popDoc(){stack.pop();try{C().render()}catch(e){}}
function stringIDToTypeID(s){return String(s)}
function charIDToTypeID(s){return String(s)}
function executeAction(id){
  const sid=String(id);
  if(sid==='placedLayerEditContents'){
    const host=C().getActive();
    if(!host||!host.smart)throw new Error('Smart object not found — convert the active layer first (Layer > Convert to Smart container)');
    stack.push(new SmartDoc(host.id));
    return;
  }
  throw new Error('executeAction: unsupported ID "'+sid+'" (v1 supports placedLayerEditContents)');
}
function LayerKindProxy(){}
const LayerKind={TEXT:'TEXT',NORMAL:'NORMAL',SMARTOBJECT:'SMARTOBJECT'};
function SolidColor(){this.rgb={red:0,green:0,blue:0,r:0,g:0,b:0}}

/* ---------------- runner ---------------- */
let lastLog=[],lastRows=[];
function escHtml(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
const TAGCOLOR={log:'#9ab8ff',warn:'#ffcf7a',error:'#ff8a8a',alert:'#ffd97a',ok:'#7ce6a3'};
function emit(out,tag,msg){
  lastLog.push(String(msg));
  lastRows.push({tag:tag||'log',msg:String(msg)});
  try{if(out){const IC={warn:'triangle-alert',error:'circle-x',alert:'info',ok:'circle-check'};out.innerHTML=lastRows.slice(-200).map(r=>'<div style="color:'+(TAGCOLOR[r.tag]||TAGCOLOR.log)+';display:flex;gap:6px;align-items:flex-start">'+(IC[r.tag]&&window.ico?window.ico(IC[r.tag]):'')+'<span>'+escHtml(r.msg)+'</span></div>').join('');out.scrollTop=out.scrollHeight}}catch(e){}
}
function run(code,out,alertFn){
  lastLog=[];lastRows=[];
  const logs=lastLog;
  const fakeConsole={log:(...a)=>emit(out,'log',a.map(String).join(' ')),
    warn:(...a)=>emit(out,'warn',a.map(String).join(' ')),
    error:(...a)=>emit(out,'error',a.map(String).join(' '))};
  const alert2=(m)=>{const s=String(m);try{C().toast(s,4000,null,true)}catch(e){}emit(out,'alert','alert: '+s);if(alertFn)try{alertFn(s)}catch(e){}};
  let fn;
  try{fn=new Function('app','alert','SolidColor','LayerKind','stringIDToTypeID','charIDToTypeID','executeAction','console','$','$writeln',code+'\n;return undefined;')}
  catch(e){emit(out,'error','parse error: '+e.message);refreshAll();return {ok:false,error:e}}
  stack=[];
  const t0=performance.now();
  try{
    fn(app,alert2,SolidColor,LayerKind,stringIDToTypeID,charIDToTypeID,executeAction,fakeConsole,undefined,(m)=>emit(out,'log',String(m)));
  }catch(e){
    emit(out,'error',String((e&&e.message)||e));
    try{C().pushHistory('Run script (partial)')}catch(_){}
    refreshAll();
    return {ok:false,error:e,log:logs};
  }
  if(stack.length){stack=[]} // forgot close(): back to main doc, contents already saved-or-not as scripted
  try{C().pushHistory('Run script')}catch(e){}
  refreshAll();
  emit(out,'ok','done in '+Math.round(performance.now()-t0)+' ms — one undo step (Edit > Undo).');
  return {ok:true,log:logs};
}

/* ---------------- UI ---------------- */
const EXAMPLES={
yours:`// Layer grid example — Photoshop-style script, runs as-is in Supreme.
var doc = app.activeDocument;

// 1. Duplicate the active layer into a grid and fade opacity
function createLayerGrid(baseLayer, cols, rows, spacingX, spacingY) {
  var count = 0;
  for (var r = 0; r < rows; r++) {
    for (var c = 0; c < cols; c++) {
      if (r === 0 && c === 0) continue; // Skip the original spot

      var copy = baseLayer.duplicate();
      copy.name = baseLayer.name + "_" + (count + 1);
      copy.translate(c * spacingX, r * spacingY);
      copy.opacity = Math.max(10, 100 - (count * 8));
      count++;
    }
  }
}

// 2. Loop through all top-level layers and modify them by name
function processLayersByName(targetDoc) {
  for (var i = 0; i < targetDoc.layers.length; i++) {
    var layer = targetDoc.layers[i];

    // Rotate layers with "rotate" in the name
    if (layer.name.toLowerCase().indexOf("rotate") !== -1) {
      layer.rotate(90);
    }

    // Hide layers with "temp" in the name
    if (layer.name.toLowerCase().indexOf("temp") !== -1) {
      layer.visible = false;
    }
  }
}

// 3. Create and style a new text layer
function addStyledText(targetDoc, textContent, xPos, yPos) {
  var textLayer = targetDoc.artLayers.add();
  textLayer.kind = LayerKind.TEXT;
  textLayer.name = "Generated Title";

  var textItem = textLayer.textItem;
  textItem.contents = textContent;
  textItem.size = 48;
  textItem.position = [xPos, yPos];

  var textColor = new SolidColor();
  textColor.rgb.red = 255;
  textColor.rgb.green = 80;
  textColor.rgb.blue = 80;
  textItem.color = textColor;

  return textLayer;
}

// 4. Open a Smart Object by name, edit inside it, and save changes
// 4. Open a Smart Object by name, edit inside it, and save changes.
// Self-contained: looks up smartLayerName, building it from a throwaway
// text layer first if it doesn't exist yet — so this runs clean on any
// document (first run creates it, later runs reuse it).
function editSmartObject(targetDoc, smartLayerName, angle) {
  var smartLayer = null;
  try { smartLayer = targetDoc.layers.getByName(smartLayerName); }
  catch (e) { smartLayer = null; }
  if (!smartLayer) {
    var t = targetDoc.artLayers.add();
    t.textItem.size = 72;
    t.textItem.position = [560, 560];
    t.textItem.contents = smartLayerName;
    smartLayer = targetDoc.layers.getByName(smartLayerName);
  }
  smartLayer.convertToSmart();
  targetDoc.activeLayer = smartLayer;

  // Open Smart Object contents
  executeAction(stringIDToTypeID("placedLayerEditContents"));

  // app.activeDocument is now the opened Smart Object
  try {
    app.activeDocument.activeLayer.rotate(angle);

    // Save and close to update the main document
    app.activeDocument.save();
    app.activeDocument.close();
  } catch (e) {
    try { app.activeDocument.close(); } catch (_c) {}
    throw e;
  }
  console.log("Rotated smart contents " + angle + "° on '" + smartLayerName + "'.");
}

// --- Example Execution ---
// Grid a small tile, not the opaque Background (copies of a full white
// background would stack up and bury everything added after them).
var tile = doc.artLayers.add();
tile.name = "Tile";
doc.selection.select([[40, 40], [160, 40], [160, 160], [40, 160]]);
var blue = new SolidColor();
blue.rgb.red = 90; blue.rgb.green = 140; blue.rgb.blue = 255;
doc.selection.fill(blue);
doc.selection.deselect();

createLayerGrid(tile, 4, 3, 150, 150);
processLayersByName(doc);
addStyledText(doc, "Hello Supreme!", 100, 100);
editSmartObject(doc, "MySmartObject", 45);`,
grid:`// Grid + fade: duplicate the active layer into a 4x3 grid.
var doc = app.activeDocument;
var base = doc.activeLayer;
if (base.name === "Background") {   // a full opaque background would bury everything
  base = doc.artLayers.add(); base.name = "Tile";
  doc.selection.select([[40, 40], [160, 40], [160, 160], [40, 160]]);
  var c = new SolidColor(); c.rgb.red = 255; c.rgb.green = 120; c.rgb.blue = 80;
  doc.selection.fill(c); doc.selection.deselect();
}
var n = 0;
for (var r = 0; r < 3; r++) {
  for (var c = 0; c < 4; c++) {
    if (r === 0 && c === 0) continue;
    var copy = base.duplicate();
    copy.name = base.name + " tile " + (++n);
    copy.translate(c * 150, r * 150);
    copy.opacity = Math.max(10, 100 - n * 8);
  }
}
alert("Made " + n + " tiles from " + base.name);`,
badge:`// Text badge: red title over a dark backdrop layer.
var doc = app.activeDocument;
var t = doc.artLayers.add();
t.kind = LayerKind.TEXT;
t.textItem.size = 96;
t.textItem.position = [80, 300];
var red = new SolidColor();
red.rgb.red = 255; red.rgb.green = 80; red.rgb.blue = 80;
t.textItem.color = red;
t.textItem.contents = "Supreme!";
console.log("text layer: " + t.name);`,
};
function open(){
  const U=window.SupUI,openModal=U.openModal,closeModal=U.closeModal;
  const box=openModal(`<h2>Scripts</h2>
  <p style="color:var(--x999999,#999999);font-size:12px;margin:0 0 8px">Photoshop-style scripts: <kbd>app.activeDocument</kbd>, layers, <kbd>duplicate()</kbd> / <kbd>translate()</kbd> / <kbd>rotate()</kbd>, text via <kbd>artLayers.add()</kbd>, smart contents via <kbd>executeAction</kbd>. One undo step per run.</p>
  <div class="frow"><label style="color:var(--x999999,#999999);font-size:12px">Example</label><select id="supScrEx" style="flex:1;background:var(--x141419,#141419);border:1px solid var(--line);color:var(--xffffff,#ffffff);border-radius:min(var(--rad,0px),6px);padding:6px"><option value="yours">Layer grid example</option><option value="grid">Grid + fade</option><option value="badge">Text badge</option></select><button class="btn" id="supScrLoad">Load</button></div>
  <div class="frow"><textarea id="supScrEd" spellcheck="false" style="width:100%;height:300px;background:var(--x101014,#101014);border:1px solid var(--line);color:var(--xd7ffb0,#d7ffb0);border-radius:min(var(--rad,0px),8px);padding:10px;font:12px/1.5 Consolas,Menlo,monospace;resize:vertical;white-space:pre" placeholder="// type or load an example, then Run"></textarea></div>
  <div class="frow"><pre id="supScrOut" style="width:100%;max-height:140px;overflow:auto;background:var(--x101014,#101014);border:1px solid var(--line);border-radius:min(var(--rad,0px),8px);padding:8px;font-size:12px;color:var(--x9ab8ff,#9ab8ff);margin:0;white-space:pre-wrap">output…</pre></div>
  <details style="color:var(--x999999,#999999);font-size:12px;margin:6px 0"><summary style="cursor:pointer">API cheat sheet</summary><pre style="white-space:pre-wrap;color:var(--xbbbbbb,#bbbbbb)">doc = app.activeDocument
doc.layers[i], doc.layers.length, doc.layers.getByName(n)
doc.activeLayer  (get / set)      doc.artLayers.add()  (adds on top)
doc.selection.select([[x,y],…]) / .selectAll() / .fill(color) / .deselect()
layer.name / .visible / .opacity (0-100)
layer.translate(dx,dy)  layer.rotate(deg)  layer.duplicate()
textItem.contents / .size / .position=[x,y] / .color / .font
new SolidColor() → c.rgb.red/.green/.blue
executeAction(stringIDToTypeID("placedLayerEditContents"))
  → app.activeDocument becomes the smart contents;
  .activeLayer.rotate(a); .save(); .close()
layer.convertToSmart()  wrap first (idempotent smart container)
alert(msg), console.log(msg).  Whole run = one undo step.</pre></details>
  <div class="btnRow"><button class="btn" id="mCancel">Close</button><button class="btn primary icBtn" id="supScrRun">${window.ico('play')}<span>Run</span></button></div>`);
  const ed=box.querySelector('#supScrEd'),out=box.querySelector('#supScrOut'),ex=box.querySelector('#supScrEx');
  try{
    const saved=localStorage.getItem('sup.script.last');
    ed.value=saved||EXAMPLES.yours;
    if(saved&&((saved.indexOf('alert("Smart Object not found: " + smartLayerName)')>=0&&saved.indexOf('editSmartObject(doc, "MySmartObject", 45)')>=0)
       ||(saved.indexOf('createLayerGrid(doc.activeLayer, 4, 3, 150, 150);')>=0&&saved.indexOf('doc.selection.fill')<0))){
      // old built-in demo always errored on a fresh doc — upgrade to the self-contained version
      ed.value=EXAMPLES.yours;
      try{localStorage.setItem('sup.script.last',ed.value)}catch(e){}
    }
  }catch(e){ed.value=EXAMPLES.yours}
  out.textContent='output…';
  box.querySelector('#supScrLoad').onclick=()=>{ed.value=EXAMPLES[ex.value]||'';try{localStorage.setItem('sup.script.last',ed.value)}catch(e){}};
  ex.onchange=()=>{ed.value=EXAMPLES[ex.value]||''};
  box.querySelector('#mCancel').onclick=()=>{try{localStorage.setItem('sup.script.last',ed.value)}catch(e){}closeModal()};
  // pasted or dropped code is someone else's until you confirm it once
  let outside=false;ed.addEventListener('paste',()=>{outside=true});ed.addEventListener('drop',()=>{outside=true});
  box.querySelector('#supScrRun').onclick=async()=>{
    if(outside){const ok=window.supConfirm?await window.supConfirm('This script has pasted code. Scripts can change or read your whole document, so only run code you trust and have looked at.','Run it'):false;if(!ok)return;outside=false}
    try{localStorage.setItem('sup.script.last',ed.value)}catch(e){}
    out.textContent='running…';
    setTimeout(()=>{try{run(ed.value,out)}catch(e){out.textContent=e.message}},30);
  };
}
window.SupScript={open,run,app,SolidColor,LayerKind,stringIDToTypeID,charIDToTypeID,executeAction,examples:EXAMPLES};
})();
