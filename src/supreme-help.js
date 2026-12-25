/* Supreme Help Center — a real help section: topics in a sidebar, search across every
   article, step-by-step how-tos with "Try it" buttons that open the actual tool or
   command, related articles, and a searchable shortcut reference. F1 opens it.
   Exposes window.SupHelp = {open(articleId?), close}. */
(function(){
"use strict";
const C=()=>window.SupCore,S=()=>window.Sup,UI=()=>window.SupUI||{};
const ico=(n)=>window.ico?window.ico(n):'';
const esc=(s)=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const k=(s)=>`<span class="hp-k">${s.split('+').map(x=>`<kbd>${esc(x)}</kbd>`).join('+')}</span>`;
const tool=(id)=>()=>{try{UI().setTool(id)}catch(e){}};
const menu=(path)=>()=>{ // run a menu item by its labels, e.g. ['File','Export…']
  try{let items=UI().MENUS.find(m=>m.label===path[0]).items;let it=null;
    for(const p of path.slice(1)){it=items.find(i=>i.label===p);if(it&&it.sub)items=it.sub}
    if(it&&it.fn)it.fn()}catch(e){}};
const tab=(pane)=>()=>{const b=document.querySelector(`#sideTabsEl button[data-pane="${pane}"]`);if(b){document.body.classList.remove('sideHidden','panelsHidden');b.click()}};

const CATS=[
  ['start','Getting started','info'],['why','Why does it do that?','git-branch'],['layers','Layers','layers'],['select','Selecting','square-dashed'],
  ['paint','Painting & retouching','brush'],['color','Color','palette'],['adjust','Adjustments & effects','sun-medium'],
  ['type','Text, shapes & transform','type'],['persp','Perspective','persp-plane'],['anim','Animation','film'],['3d','3D Studio','box'],['claude','Automation and AI','sparkles'],
  ['work','Workspace & customizing','sliders-horizontal'],['files','Files & exporting','download'],
  ['keys','Keyboard shortcuts','grip-vertical'],['faq','Troubleshooting','circle-check'],
];
/* Each article: id, cat, title, keys (extra search words), body (HTML written here, no user data),
   try: [[label, fn]], see: [ids] */
const A=[
/* ---------------- getting started ---------------- */
{id:'welcome',cat:'start',title:'Welcome to Supreme',keys:'intro overview tour interface start',
 body:`<p>Supreme is a layered image editor and animation studio that runs in your browser. Nothing to install, and your work is never uploaded anywhere.</p>
<h3>The screen at a glance</h3>
<ul><li><b>Menu bar</b> (top): every command, grouped like Photoshop — File, Edit, Image, Layer, Select, Adjust, Filter, Effects, 3D, View, Help.</li>
<li><b>Tool options bar</b> (under the menus): settings for the tool you’re using — size, hardness, opacity and so on.</li>
<li><b>Canvas</b> (middle): your image. Scroll to move around; ${k('Alt')}+wheel zooms, up to 3200%. Zoomed in, every pixel is a sharp square, and from 600% on the <b>pixel grid</b> shows (switch both in the View menu).</li>
<li><b>Side panel</b> (right): Inspector, Scopes, Layers, Color, Adjust, Grade and History. Switch with the icons on its edge.</li>
<li><b>Tool bar</b> (bottom): every tool. Hover a tool to see its name and shortcut letter.</li>
<li><b>Status bar</b> (very bottom): document size, zoom, cursor position and the color under the cursor.</li></ul>
<h3>Three things worth learning first</h3>
<ol><li>Press ${k('Ctrl+K')} and type what you want — any command, tool, layer or setting.</li>
<li>Almost everything can be undone with ${k('Ctrl+Z')}. History (side panel) shows every step.</li>
<li>Drag any number’s <u>label</u> left or right to change it, or type math like <code>100+25*2</code> into a number box.</li></ol>`,
 try:[['Open the command palette',()=>window.SupPalette&&window.SupPalette.open()]],see:['new-open','layers-basics','palette']},
{id:'start-screen',cat:'start',title:'The start screen',keys:'start screen begin recent last projects designs templates empty page thumbnail poster card story birthday sale meme album',
 body:`<p>When Supreme opens you see what you worked on last, designs to begin with, and empty pages. You can come back to it any time with <b>File › Start screen</b>.</p>
<ul><li><b>Carry on with</b> lists your last projects. They come from the autosaves in this browser, so nothing had to be saved for them.</li>
<li><b>Begin with a design</b>: thumbnail, poster, birthday invitation, sale post, comic strip and more. They are made of ordinary layers: double-click any text to change it.</li>
<li><b>Empty pages</b> gives you a page in one click. <b>All sizes and settings…</b> opens the full window.</li></ul>`,
 try:[['Show the start screen',()=>window.SupStart&&window.SupStart.show()]],see:['new-open','history']},
{id:'new-open',cat:'start',title:'Create a document or open an image',keys:'new open import drag drop paste video template size',
 body:`<h3>Start a new document</h3>
<ol><li>Choose <b>File › New…</b> (${k('Ctrl+N')}).</li><li>Pick a preset (Social, Print, Photo, Screen, Mobile, Ads) or type a width and height.</li><li>Choose a background (white, black, transparent or a color) and press <b>Create</b>.</li></ol>
<h3>Open a picture</h3>
<p>Use <b>File › Open image / video…</b> (${k('Ctrl+O')}), drag files onto the window, or paste an image with ${k('Ctrl+V')}. Each picture lands on its own layer. <a data-go="w-paste-layer">I want it on the same layer</a>. A video can become a clip in the timeline, frames to draw over, or one picture: see <a data-go="anim-video">Video clips</a>.</p>
<p>Photoshop files (<code>.psd</code>) open as a new document with their layers — see <a data-go="psd">Photoshop files</a>.</p>`,
 try:[['New document…',menu(['File','New…'])],['Open an image…',menu(['File','Open image / video…'])]],see:['save-export','psd']},
{id:'history',cat:'start',title:'Undo, redo and history',keys:'undo redo history step back revert snapshot autosave',
 body:`<p>${k('Ctrl+Z')} undoes, ${k('Ctrl+Shift+Z')} or ${k('Ctrl+Y')} redoes. Open the <b>History</b> panel to see every step and click any of them to jump back. Layer settings, guides, selections, masks and effects are all steps you can undo.</p>
<p>Supreme also keeps <b>autosave snapshots</b> of your project in this browser. Find them under <b>File › Autosaves…</b> — handy if the tab closes unexpectedly. A snapshot opens in a tab of its own, so what you’re working on stays as it is.</p>
<p class="hp-note">How much history is kept depends on Edit › Preferences › History. Large documents use more memory per step.</p>`,
 try:[['Show History',tab('histPaneEl')],['Autosaves…',menu(['File','Autosaves…'])]],see:['save-export']},
{id:'palette',cat:'start',title:'Find anything with the command palette',keys:'search command palette ctrl k find menu',
 body:`<p>Press ${k('Ctrl+K')} (${k('⌘+K')} on a Mac), or click <b>Search</b> in the top bar. Start typing — the list narrows as you go and small typos are forgiven.</p>
<ul><li>${k('↑')} ${k('↓')} move, ${k('Enter')} runs, ${k('Esc')} closes.</li><li>It finds menu commands, tools, side-panel tabs, layers in your document and Customize settings.</li><li>Commands you use often rise to the top, and the empty palette lists your recent ones.</li></ul>`,
 try:[['Open it now',()=>window.SupPalette&&window.SupPalette.open()]],see:['customize','shortcuts']},

/* ---------------- layers ---------------- */
{id:'layers-basics',cat:'layers',title:'Working with layers',keys:'layer new duplicate delete merge reorder visibility rename lock',
 body:`<p>Layers stack on top of each other like sheets of glass. The <b>Layers</b> panel lists them top to bottom; the highlighted one is <b>active</b> — tools and adjustments act on it.</p>
<ul><li><b>Reorder:</b> drag a layer up or down, or onto a folder. ${k('Alt')}+drag makes a copy; dropping it on the bin deletes it. ${k('Ctrl+[')} and ${k('Ctrl+]')} move it one step.</li>
<li><b>Hide or show:</b> the eye. Drag down the eyes to hide several; ${k('Alt')}+click an eye to see only that layer.</li>
<li><b>Rename:</b> double-click the name, or ${k('F2')}. ${k('Tab')} goes on to the next layer.</li>
<li><b>Double-click the picture</b> to open what the layer is: text to type in, an adjustment’s settings, a container’s contents, or the layer’s effects.</li>
<li><b>Right-click</b> for everything else: mask, clipping, copy and paste of effects, colors, align, merge, rasterize.</li>
<li><b>Buttons at the bottom:</b> effects, mask, adjustment, folder, new layer, duplicate, merge and delete.</li>
<li>${k('Ctrl')}+click a layer’s picture to select its shape; ${k('Ctrl+M')} merges down.</li></ul>`,
 try:[['Show the Layers panel',tab('layersPaneEl')],['New layer',menu(['Layer','New','Layer'])]],see:['folders','masks','clipping','blend']},
{id:'folders',cat:'layers',title:'Folders (groups)',keys:'group folder organise organize',
 body:`<p>Folders keep layers organised. Select one or more layers and press ${k('Ctrl+G')} to put them in a new folder, or drag a layer onto a folder. Folders have their own visibility, opacity, blend mode and mask, and fold up with the arrow next to their name.</p><p>A folder’s blend mode starts as <b>Pass through</b>: its layers mix with everything below as if there were no folder. Any other mode mixes the folder as one picture.</p>`,
 try:[['Group the active layer',menu(['Layer','Group Layers'])]],see:['layers-basics']},
{id:'masks',cat:'layers',title:'Layer masks',keys:'mask hide reveal non-destructive paint white black density feather',
 body:`<p>A mask hides parts of a layer without erasing them. <b>White shows, black hides</b>, grays are partly see-through.</p>
<ol><li>Select the layer and click the mask button at the bottom of the Layers panel. With a selection, only the selected part stays visible.</li>
<li>Click the <b>mask’s picture</b> in the list to paint on the mask, or the layer’s picture to paint on the layer again.</li>
<li>Paint black to hide, white to bring back.</li></ol>
<p>${k('Shift')}+click a mask turns it off and on, ${k('Alt')}+click shows the mask itself, ${k('Ctrl')}+click selects it, and right-click has the rest. The little <b>link</b> between the pictures decides whether the mask moves with its layer.</p>
<p>Mask Properties lets you soften the edge (<b>Feather</b>) or weaken the mask (<b>Density</b>: at 60% the hidden parts still show 40%). <b>Apply Mask</b> makes it permanent.</p>`,
 try:[['Add a mask',menu(['Layer','Raster Mask','Add / Show Mask'])]],see:['clipping','layers-basics']},
{id:'clipping',cat:'layers',title:'Clipping masks',keys:'clip clipping alt ctrl g texture inside shape',
 body:`<p>A clipping mask shows a layer <b>only where the layer below it has pixels</b> — perfect for putting a photo or texture inside text or a shape.</p>
<ol><li>Put the texture layer directly above the shape layer.</li><li>Select the texture layer and press ${k('Alt+Ctrl+G')} (Layer › Clipping Mask).</li></ol>
<p>Clipped layers are indented in the Layers panel with an arrow. Press ${k('Alt+Ctrl+G')} again to release. Clipping masks are kept when you save as PSD.</p>`,
 try:[['Toggle clipping on the active layer',()=>{try{C().toggleClip()}catch(e){}}]],see:['masks','blend']},
{id:'blend',cat:'layers',title:'Blend modes and opacity',keys:'blend multiply screen overlay soft light opacity fill dissolve linear burn vivid light linear light pin light hard mix subtract divide darker color lighter color difference exclusion hue saturation luminosity',
 body:`<p>The Blend menu at the top of the Layers panel decides how a layer mixes with what’s under it:</p>
<ul><li><b>Multiply</b> darkens — good for shadows.</li><li><b>Screen</b> lightens — glows and light leaks.</li><li><b>Overlay / Soft light</b> add contrast and texture.</li><li><b>Color / Luminosity</b> recolor without changing detail, or the reverse.</li></ul>
<h3>The others, in short</h3>
<table class="hp-keys"><tr><td><b>Dissolve</b></td><td>a see-through layer turns into scattered dots</td></tr><tr><td><b>Color Burn, Linear Burn</b></td><td>darken harder than Multiply</td></tr><tr><td><b>Color Dodge, Linear Dodge</b></td><td>light up harder than Screen, good for fire and neon</td></tr><tr><td><b>Darken, Lighten</b></td><td>keep the darker or lighter value of red, green and blue</td></tr><tr><td><b>Darker Color, Lighter Color</b></td><td>keep whichever of the two colors is darker or lighter, without mixing</td></tr><tr><td><b>Hard, Vivid, Linear, Pin Light</b></td><td>stronger and stronger kinds of Overlay</td></tr><tr><td><b>Hard Mix</b></td><td>only eight pure colors, like a poster</td></tr><tr><td><b>Difference, Exclusion, Subtract</b></td><td>show what differs. Black means that both are the same</td></tr><tr><td><b>Divide</b></td><td>takes a color cast out: put a layer with the color of the paper on top</td></tr></table>
<p>These are the same 27 that Photoshop has, and PSD files keep them. ${k('Alt+[')} and ${k('Alt+]')} go to another layer, and with the ${'<a data-go="ps-keys">Photoshop keys</a>'} on, ${k('Shift++')} tries one mode after the other.</p>
<p><b>Opacity</b> fades the whole layer including its effects; <b>Fill</b> fades only the pixels and leaves layer effects (shadow, glow, stroke) at full strength.</p>`,
 try:[['Show the Layers panel',tab('layersPaneEl')]],see:['layers-basics','adjust-layers']},
{id:'smart',cat:'layers',title:'Smart containers',keys:'smart object container pristine rescale quality edit contents replace linked copies embed nested',
 body:`<p>A smart container holds any layers as one: a picture, text, shapes, or several layers and folders together. Select them and choose <b>Layer › Smart Object › Convert to Smart Container</b>, or right-click in the Layers panel.</p>
<ul><li>Scale, turn, flip or slant it as often as you like — it is always drawn from the original, so it doesn’t get blurry.</li>
<li><b>Double-click</b> its picture to open the contents in their own tab, with all layers. <b>Save and go back</b> (or ${k('Ctrl+S')}) puts them back exactly where the container is.</li>
<li>Copies (${k('Ctrl+J')}) share their contents: edit one and all change. <b>New Container via Copy</b> makes an independent one.</li>
<li><b>Replace Contents…</b> swaps in another picture in the same place, <b>Reset Transform</b> brings back the original size, <b>Rasterize</b> turns it into an ordinary layer.</li></ul>`,
 try:[['Convert the active layer',menu(['Layer','Smart Object','Convert to Smart Container'])]],see:['transform']},

/* ---------------- selecting ---------------- */
{id:'select-basics',cat:'select',title:'Making selections',keys:'select marquee rectangle ellipse lasso wand subject all deselect invert',
 body:`<p>A selection limits painting, filters and adjustments to part of the image. The marching outline shows what’s selected.</p>
<ul><li><b>Rect select</b> (${k('M')}): drag a box. Hold ${k('Shift')} to add, ${k('Alt')} to subtract.</li>
<li><b>Lasso</b> (${k('L')}): draw around something freehand. ${k('Backspace')} removes the last point while drawing.</li>
<li><b>Magic wand</b> (${k('W')}): click a color area. Tolerance sets how similar colors must be.</li>
<li data-ai><b>Select › Select Subject</b> finds the main thing in the picture by itself. On a layer with empty space around the drawing it takes everything that is drawn.</li></ul>
<p>After you select something, a box opens so that you can move or resize it at once. Don’t need it? Just go on: copy, delete, choose another tool. ${k('Esc')} closes it, and dragging inside then moves only the outline.</p>
<p>${k('Ctrl+A')} selects all, ${k('Ctrl+D')} deselects, ${k('Ctrl+Shift+I')} inverts.</p>`,
 try:[['Rect select',tool('rectsel')],['Lasso',tool('lasso')],['Magic wand',tool('wand')]],see:['select-refine','transform']},
{id:'select-refine',cat:'select',title:'Refining a selection',keys:'feather expand contract grow edit lasso points smooth color range save load reselect border modify channel',
 body:`<ul><li><b>Modify</b> (Select menu): Border, Smooth, Expand, Contract and Feather, each with a live preview.</li>
<li><b>Color Range…</b> selects everything close to a color you click; ${k('Shift')}+click adds more colors.</li>
<li><b>Save Selection…</b> keeps a selection with the document; <b>Load Selection…</b> brings it back, or adds it to, takes it away from, or crosses it with the current one.</li>
<li><b>Reselect</b> (${k('Ctrl+Shift+D')}) brings back the last selection you dropped.</li>
<li><b>Edit lasso points</b> lets you drag the lasso’s points after drawing: drag square points to move them, drag round ones to add a point, ${k('Alt')}-click to delete.</li>
<li><b>Transform selection</b> (${k('F')}) moves and scales the selected pixels.</li></ul>`,
 try:[['Feather…',menu(['Select','Feather…'])]],see:['select-basics']},

/* ---------------- painting ---------------- */
{id:'brush',cat:'paint',title:'Brush',keys:'brush paint size hardness opacity flow smoothing stabilizer pressure pen settings jitter scatter angle roundness spacing',
 body:`<p>Press ${k('B')} for the Brush. Set it in the tool options bar:</p>
<ul><li><b>Size</b> (${k('[')} / ${k(']')}) and <b>Hardness</b> (${k('Shift+[')} / ${k('Shift+]')}) — soft edge ↔ crisp edge.</li>
<li><b>Opacity</b> caps how dark one stroke can get — crossing over your own stroke doesn’t darken it, just like Photoshop. <b>Flow</b> is how quickly paint builds up.</li>
<li><b>Smooth</b> steadies shaky lines; higher is smoother but trails the cursor a little.</li>
<li>With a pen tablet, pressure changes the darkness and thickness.</li></ul>
<p>The button with the sliders opens <b>Brush settings</b>: jitter for size, opacity and color, scatter, angle, roundness, spacing and the stabilizer, with a preview of the stroke.</p><p>Right-drag with the brush to erase with the same size.</p>`,
 try:[['Pick the Brush',tool('brush')]],see:['brush-presets','symmetry','eraser']},
{id:'vector-shapes',cat:'paint',title:'Vector shapes and the transform box',keys:'vector shape rectangle rounded ellipse circle polygon star line transform scale rotate select marquee align distribute arrange gradient dash opacity',
 body:`<p>Pick the Pen (${k('P')}) and choose <b>Shape</b>: rectangle, rounded rectangle, ellipse, polygon, star or straight line. Drag to draw; ${k('Shift')} keeps it even, ${k('Alt')} draws from the centre.</p>
<p>In <b>Edit</b> mode, click a shape to select it (${k('Shift')} adds, or drag a box around several). A box with handles appears: drag a handle to resize (${k('Shift')} keeps proportions, ${k('Alt')} from the centre), drag just outside a corner to rotate (${k('Shift')} snaps to 15°), and drag the shape to move it (${k('Alt')}-drag leaves a copy). Arrow keys nudge it.</p>
<p>Style any selection from the options bar: stroke colour and width, dashed or dotted lines, colour or <b>gradient</b> fill, and opacity. <b>Create › Vector › Align</b> lines shapes up or spaces them evenly; <b>Create › Vector › Arrange</b> (${k('Ctrl+]')} / ${k('Ctrl+[')}) changes which is on top.</p>`,
 try:[['Pick the Shape tool',menu(['Vector','Shape tool'])]],see:['vector-booleans','pen']},
{id:'vector-booleans',cat:'paint',title:'Combine and cut shapes (booleans, knife, scissors)',keys:'boolean pathfinder unite union merge minus front subtract cut intersect exclude divide knife scissors slice split compound hole',
 body:`<p>Select two or more shapes (Edit mode, ${k('Shift')}-click), then use the buttons in the options bar or the <b>Vector</b> menu:</p>
<ul><li><b>Unite</b>: merge into one outline.</li><li><b>Minus front</b>: the shapes on top cut holes in the bottom one.</li><li><b>Intersect</b>: keep only where they overlap.</li><li><b>Exclude</b>: remove the overlap.</li><li><b>Divide</b>: break every overlap into its own piece.</li></ul>
<p><b>Knife</b>: drag across shapes to slice them apart. <b>Scissors</b>: click a path’s outline to cut it open at that point. Then pull the pieces apart in Edit mode.</p>
<p><b>Create › Vector › Path</b> also has join, open/close, reverse, simplify (fewer points), smooth and flatten.</p>`,see:['vector-shapes']},
{id:'vector-clipboard',cat:'paint',title:'Cut, copy and paste vector shapes',keys:'copy paste cut duplicate clipboard vector shapes tabs layers paste in place',
 body:`<p>With the Pen tool active, select shapes and press ${k('Ctrl+C')}, ${k('Ctrl+X')} or ${k('Ctrl+D')} (duplicate). ${k('Ctrl+V')} pastes them as editable vectors into the active vector layer, or a new one, even in another tab. ${k('Ctrl+Shift+V')} pastes in the exact same spot. ${k('Ctrl+A')} selects every shape on the layer.</p>`,see:['vector-shapes']},
{id:'pen',cat:'paint',title:'Pen tool and vector lines',keys:'pen vector bezier path curve line svg anchor handle p inking',
 body:`<p>Press ${k('P')} for the <b>Pen</b>. It draws on a vector layer, so lines stay perfectly smooth and can be reshaped later.</p>
<ul><li><b>Pen</b>: click for corners, drag to pull out a curve. Click the first point to close the shape; ${k('Enter')} finishes an open path.</li>
<li><b>Line</b>: draw freehand and it’s turned into clean, editable curves. <b>Smooth</b> sets how much it simplifies.</li>
<li><b>Edit</b>: drag points, handles or whole paths. ${k('Alt')}-click a point to switch curve/corner, ${k('Ctrl')}-click a path to add a point, ${k('Delete')} removes the selected point.</li></ul>
<p>Stroke colour, width and fill apply to the selected path. <b>SVG</b> downloads the layer as a vector file; <b>Rasterize</b> turns it into pixels (painting on it does that too).</p>`,
 try:[['Pick the Pen',tool('pen')]],see:['brush']},
{id:'brush-presets',cat:'paint',title:'Brush presets',keys:'preset pencil airbrush ink marker glaze save brush abr import photoshop brushes tip',
 body:`<p>With the Brush selected, open <b>Presets</b> at the start of the tool options bar: hard and soft round, airbrush, pencil, ink, marker, glaze, spatter, confetti, calligraphy and more.</p>
<p>To keep your own: set the brush up how you like it, then choose <b>Save current as preset</b>.</p>
<p>The list next to it is the <b>tip</b>. Make one from a selection, or choose <b>Import Photoshop brushes (.abr)…</b> to add the tips from a Photoshop brush file. Presets and tips are stored in this browser.</p>`,
 try:[['Pick the Brush',tool('brush')]],see:['brush']},
{id:'symmetry',cat:'paint',title:'Symmetry painting',keys:'symmetry mirror radial kaleidoscope mandala',
 body:`<p>With the Brush or Eraser, choose <b>Symmetry</b> in the tool options bar:</p>
<ul><li><b>Mirror left/right</b> or <b>top/bottom</b>, or <b>Four-way</b>.</li><li><b>Radial</b> repeats your stroke around the center — set the number of <b>Spokes</b> (2–32).</li></ul>
<p>Dashed guide lines show the mirror axes. The mirror point is the center of the canvas.</p>`,
 try:[['Pick the Brush',tool('brush')]],see:['brush']},
{id:'refs',cat:'paint',title:'Reference images',keys:'reference image picture side beside look at photo pose copy draw from trace tracing overlay floating pin moodboard inspiration pureref eyedropper black white tones grid flip mirror',
 body:`<p>A picture to look at while you draw: beside the canvas, floating anywhere, or laid over it to trace. It belongs to the document and is saved with it, but it never becomes part of the finished picture.</p>
<ol><li>Hold the pointer on the Eyedropper in the toolbar and choose <b data-tool="reference">Reference image</b>. (Or <b>View › Reference Images › Add Picture…</b>)</li><li>Choose a picture, drop one, or press ${k('Ctrl+V')}. Add as many as you like.</li></ol>
<h3>Where it stands</h3><ul><li><b>At the side:</b> drag it to the left or right edge. The canvas makes room. Drag the edge of the column to make it wider.</li><li><b>Floating:</b> drag it out of the column to any place. A corner makes it larger, a side only opens or closes its frame.</li><li><b>To trace:</b> right-click it, <b>Lay It over the Picture to Trace</b>. You draw right through it. The small lock in its corner takes hold of it again.</li><li><b>In 3D Studio:</b> press <b>References</b> at the top of the view.</li></ul>
<h3>Look closer</h3><ul><li>The wheel zooms into it, dragging moves the part you see, a double-click shows all of it again.</li><li><b>Pick a color from it</b> with the Eyedropper, or hold ${k('Alt')} and click with any tool.</li><li><b>Customize…</b> (the sliders button): mirror, turn, black and white, only a few tones to see light and shadow, a grid to get proportions right, brightness, a frame, how strong it shows.</li></ul>
<p><b>My whole picture</b> in the bar at the top shows a small view of everything you are drawing, always up to date. It helps when you are zoomed in.</p>`,
 try:[['Add a reference image',tool('reference')]],see:['brush','color','w-marks']},
{id:'eraser',cat:'paint',title:'Eraser and background eraser',keys:'erase eraser background bg remove transparent',
 body:`<p><b>Eraser</b> (${k('E')}) makes pixels transparent. <b>BG eraser</b> (${k('K')}) erases only colors similar to the one under the center of the brush — drag along an edge to separate a subject from its background. <span data-ai>For one click use <b>Image › Remove Background</b>: it finds the subject by itself and hides the rest with a mask.</span><span data-noai>For an even background use <b>Image › Remove Plain Background…</b></span></p>`,
 try:[['Eraser',tool('eraser')],['BG eraser',tool('bgerase')]],see:['heal','masks']},
{id:'heal',cat:'paint',title:'Healing, patch, clone and remove',keys:'heal healing brush patch tool spot blemish clone stamp remove object smart remove retouch skin wrinkle scratch',
 body:`<p><b>Spot healing</b> (${k('J')}): paint over a spot, scratch or small object. When you let go, the painted area is rebuilt from what’s around it — one undo step.</p>
<p><b>Healing brush</b> (${k('Shift+J')} steps through this family): ${k('Alt')}-click a clean spot, then paint over the damage. It copies the texture from the clean spot and takes its color and light from the edges of what you painted, so the repair blends in. <b>Sample › All layers</b> lets you put the repairs on an empty layer of their own. <b>Diffusion</b>: low for grain and fine detail, high for smooth areas such as skin or sky.</p>
<p><b>Patch</b>: draw around the damage, then drag the outline onto a clean area and let go. With <b>Destination</b> it works the other way round: outline a clean area and drag it onto the damage. An existing selection works too.</p>
<p><b>Clone stamp</b> (${k('S')}): ${k('Alt')}-click to pick a source, then paint to copy it.</p>
<p>For bigger areas, select them and use <b>Image › Smart remove…</b> (rebuilds from surroundings) or <b>Remove object…</b> (fills with the surrounding flat color).</p>`,
 try:[['Spot healing',tool('heal')],['Healing brush',tool('healbrush')],['Patch',tool('patch')],['Clone stamp',tool('clone')]],see:['select-basics']},
{id:'select-mask',cat:'select',title:'Select and Mask: cut out hair and fur',keys:'select and mask refine edge hair fur cutout cut out matting feather smooth contrast shift edge decontaminate color fringe background',
 body:`<p>Make a rough selection of your subject, then press <b>Select and Mask…</b> in the options bar of any selection tool, or ${k('Ctrl+Alt+R')}. With nothing selected it starts from the whole layer<span data-ai>; <b>Select subject</b> makes a first guess</span>.</p>
<ul><li><b>Refine hair</b> finds the soft parts by itself. Or take the <b>Refine edge brush</b> (${k('R')}) and paint over the border of hair, fur or anything soft: every pixel under it is worked out one by one.</li>
<li><b>Quick selection</b> (${k('W')}), <b>Brush</b> (${k('B')}) and <b>Lasso</b> (${k('L')}) correct the selection. ${k('Alt')} takes away instead of adding.</li>
<li><b>Radius</b> is how wide a border it looks at; <b>Smart radius</b> keeps it narrow where the edge is clean. Smooth, Feather, Contrast and Shift edge act on the whole outline.</li>
<li><b>Show</b> changes what you see behind the subject (${k('F')} steps through): onion skin, black, white, your other layers, or the mask itself.</li>
<li><b>Clean up edge colors</b> takes the old background’s color out of the hair.</li></ul>
<p>Under <b>Send to</b> choose what you get: a selection, a layer mask, a new layer, or a new layer with a mask. ${k('Enter')} is OK, ${k('Esc')} is Cancel.</p>`,
 see:['masks','heal']},
{id:'fill',cat:'paint',title:'Fill and gradient',keys:'bucket fill gradient linear radial tolerance all layers close gaps lines',
 body:`<p><b>Paint bucket</b> (${k('G')}) fills a similar-colored area — Tolerance sets how far it spreads, and it stays inside any selection.</p>
<ul><li><b>All Layers</b>: it looks at everything you see for the edges, not only at the layer you are on. For lines on a layer of their own, with the color on a layer below.</li><li><b>Close gaps</b>: small holes in the outline don’t let the color out.</li></ul>
<p><b>Gradient</b> (press ${k('G')} again) — drag across the canvas; choose Linear or Radial and the two colors in the options bar.</p>`,
 try:[['Paint bucket',tool('fill')],['Gradient',tool('gradient')]],see:['w-col-bucket','color']},

/* ---------------- color ---------------- */
{id:'color',cat:'color',title:'Choosing colors',keys:'color picker foreground background swap hex rgb eyedropper swatch',
 body:`<p>The two squares at the right of the tool bar are the <b>foreground</b> (what you paint with) and <b>background</b> colors. ${k('X')} swaps them, ${k('D')} resets to black and white.</p>
<p>The <b>Color</b> panel has a full picker, RGB sliders, a hex box and swatches. The <b>Eyedropper</b> (${k('I')}) picks a color from the image — ${k('Alt')}-click picks the background color.</p>`,
 try:[['Show the Color panel',tab('colorPaneEl')],['Eyedropper',tool('eyedropper')]],see:['paste-color','image-palette']},
{id:'paste-color',cat:'color',title:'Paste a color code',keys:'paste hex code rgb hsl color clipboard',
 body:`<p>Copy a color code from anywhere — <code>#9C3E35</code>, <code>9C3E35</code>, <code>#abc</code>, <code>rgb(12, 200, 30)</code> or <code>hsl(200 80% 50%)</code> — click the canvas and press ${k('Ctrl+V')}. It becomes your brush color. Hold ${k('Alt')} while pasting to set the background color instead.</p>
<p>Pasting into a text box still pastes text, as normal.</p>`,see:['color']},
{id:'image-palette',cat:'color',title:'Pull a palette from your image',keys:'palette extract swatches scheme colors from image',
 body:`<p>In the <b>Color</b> panel, press <b>Extract from image</b> under Image palette. Supreme finds the eight main colors of the picture, darkest to lightest. Click one to paint with it, ${k('Alt')}-click to make it the background color, or <b>Copy</b> all the codes.</p>`,
 try:[['Extract now',()=>{tab('colorPaneEl')();setTimeout(()=>{const b=document.getElementById('imgPalBtn');b&&b.click()},60)}]],see:['color']},

/* ---------------- adjustments ---------------- */
{id:'adjust',cat:'adjust',title:'Adjustments',keys:'brightness contrast hue saturation exposure levels curves temperature vibrance shadows highlights auto',
 body:`<p>The <b>Adjust</b> menu changes the tone and color of the active layer (or just the selection, if there is one): Brightness/Contrast, Hue/Saturation, Exposure, Temperature, Shadows/Highlights, Levels, Curves, Threshold, Posterize, Auto contrast, Grayscale, Invert and Sepia.</p>
<p>Most open a dialog with a live preview. The <b>Grade</b> panel adds color wheels (lift, gamma, gain, offset) for film-style grading.</p>`,
 try:[['Curves…',menu(['Adjust','Curves…'])],['Show Grade',tab('gradePaneEl')]],see:['adjust-layers','before-after','filters']},
{id:'adjust-layers',cat:'adjust',title:'Adjustment and fill layers',keys:'adjustment layer non-destructive fill layer solid gradient curves levels hue mask clip pattern lut',
 body:`<p>An adjustment layer changes everything below it without touching those pixels, and you can come back to it any time. Add one with the half-filled circle at the bottom of the Layers panel, or Layer › New Adjustment Layer.</p>
<ul><li>They’re all here: Brightness/Contrast, Levels, Curves, Exposure, Vibrance, Hue/Saturation, Color Balance, Temperature/Tint, Black &amp; White, Photo Filter, Channel Mixer, Color Lookup (.cube), Invert, Posterize, Threshold, Gradient Map and Selective Color.</li>
<li>The settings open in a small panel; <b>double-click</b> the layer’s picture to open them again.</li>
<li>With a selection, the adjustment only works there — it gets a mask you can paint on.</li>
<li>The button with the bent arrow makes it change only the layer right below.</li></ul>
<p><b>Fill layers</b> (solid color, gradient, pattern) work the same way.</p>`,
 try:[['New adjustment layer: Curves…',menu(['Layer','New Adjustment Layer','Curves…'])]],see:['adjust','blend']},
{id:'filters',cat:'adjust',title:'Filters and effects',keys:'blur sharpen noise pixelate vignette effects bloom glass duotone grain denoise lens tilt-shift twirl pinch bulge spherize ripple polar median dust scratches crystallize halftone clouds lens flare emboss edges oil paint wind minimum maximum offset last filter',
 body:`<p>The <b>Filter</b> menu is sorted by kind: <b>Blur</b> (also lens blur and tilt-shift), <b>Distort</b> (twirl, pinch, spherize, ripple, polar coordinates, lens correction…), <b>Noise</b>, <b>Pixelate</b> (also crystallize and color halftone), <b>Render</b> (clouds, lens flare, vignette), <b>Sharpen</b>, <b>Stylize</b> (emboss, find edges, glowing edges, oil paint, wind…), <b>Other</b> and <b>Effects</b>. <b>Filter › Effects › Browse all effects…</b> lists everything with search.</p>
<p>${k('Alt+Ctrl+F')} runs the last filter again with the same settings. With a selection, a filter only changes what is selected.</p>`,
 try:[['Browse all effects…',menu(['Effects','Browse all effects…'])]],see:['live-filters','adjust','before-after']},
{id:'live-filters',cat:'adjust',title:'Filters you can edit later (smart filters)',keys:'smart filter editable filters non-destructive live reopen settings filter mask blending opacity reorder convert for smart filters keep filters editable adjustment',
 body:`<p>An editable filter leaves your pixels alone. It is listed under its layer in the <b>Layers</b> panel, and you can change it whenever you like.</p>
<ul><li><b>Turn it on</b>: tick <b>Filter › Keep Filters Editable</b>. Smart containers, text, shapes and symbols always get editable filters, so the text stays text. The colour adjustments join in too.</li>
<li><b>Double-click</b> a filter’s name to change its settings. The eye hides it, dragging changes the order (the top one runs last), and dragging it onto another layer moves it there (${k('Alt')} copies). Drop it on the bin to delete it.</li>
<li>The small sliders at the right end set its <b>opacity and blend mode</b>.</li>
<li><b>Filter mask</b>: a selection becomes the mask when you add the filter, or right-click a filter and choose <b>Add Filter Mask</b>. Click the small mask and paint: black hides the filters there, white shows them. ${k('Shift')}-click switches it off.</li>
<li>Right-click › <b>Apply All to the Pixels</b> makes the result permanent.</li></ul>
<p>Slow filters show a quick preview while you drag a slider, then the exact one.</p>`,
 see:['filters','smart','modifiers','masks']},
{id:'before-after',cat:'adjust',title:'Compare before and after',keys:'before after compare split original',
 body:`<p>Choose <b>View › Before / after</b>. A divider appears over the canvas: the left side shows the image as it first was, the right side shows it now. Drag the round handle to compare; double-click it (or choose the command again) to close.</p>`,
 try:[['Turn it on',()=>{try{window.SupExtras.toggleSplit()}catch(e){}}]],see:['history']},

/* ---------------- text & transform ---------------- */
{id:'text',cat:'type',title:'Text',keys:'text type font words title letters box paragraph font google spacing',
 body:`<p>Pick <b>Text</b> (${k('T')}) and click the page to start typing right there, or drag to make a box the text wraps in. Double-click a text layer to type in it again; it stays editable after you scale or turn it.</p>
<ul><li>Select words to give them their own font, size, color or style.</li><li>${k('Esc')}, ${k('Ctrl+Enter')} or a click somewhere else finishes. The ✕ in the options bar throws the changes away.</li>
<li>The button with the sliders has line and letter spacing, stretch, slant, outline, background and paragraph settings.</li><li><b>Add fonts</b> there takes a Google Fonts name, a font file, or the fonts on your computer.</li></ul>`,
 try:[['Text tool',tool('text')]],see:['warp-text','shapes','transform']},
{id:'warp-text',cat:'type',title:'Warp Text and sound effects',keys:'warp text bend curve curved arc arch bulge flag wave fish circle round text on a path line follow shape comic sound effect boom pow lettering onomatopoeia',
 body:`<p>Click the bent T in the options bar of the Text tool, or choose <b>Layer › Warp Text…</b>. The text stays text: you can go on typing, change the font, scale it and come back to the shape later.</p>
<ul><li><b>Shape</b>: 15 shapes such as Arc, Bulge, Flag, Fish and Twist. <b>Bend</b> sets how strong, the two distortion sliders make one side larger, and <b>Vertical</b> bends it the other way. Double-click a slider to set it back to zero.</li>
<li><b>Follow a line</b>: put the text around a <b>Circle</b>, <b>Draw</b> the line with the mouse, or let it follow a <b>Shape</b> made with the pen or shape tools. <b>Position</b> slides it along the line; <b>Along the inside</b> and <b>Other side</b> turn it over.</li>
<li><b>Sound effects</b>: one click gives the selected text a comic look with a font, colors, outline and shape. Without a text layer it adds a new one; double-click that to change the word.</li></ul>
<p>The fonts Bangers, Luckiest Guy, Rubik Mono One, Permanent Marker and Comic Neue come with the editor.</p>`,
 try:[['Open Warp Text',()=>{try{window.SupTextWarp.open()}catch(e){}}]],see:['text','comics']},
{id:'shapes',cat:'type',title:'Shapes',keys:'shape rectangle ellipse line polygon star stroke',
 body:`<p>Pick <b>Shape</b> (${k('U')}), choose Rect, Ellipse, Line, Polygon or Star, set the fill color, then drag on the canvas. Tick <b>Outline</b> in the options bar for a line around new shapes. For a shape you already drew, select its layer and use <b>Outline</b> in the side panel. Layer › Combine Shapes unites, subtracts or intersects overlapping shapes.</p>`,
 try:[['Shape tool',tool('shape')]],see:['text']},
{id:'transform',cat:'type',title:'Move, scale, rotate and crop',keys:'move transform scale rotate crop resize canvas size perspective mesh warp flip',
 body:`<ul><li><b>Move</b> (${k('V')}): drag a layer. Arrow keys nudge it by 1 px, ${k('Shift')}+arrow by 10 px.</li>
<li><b>Free transform</b> (${k('F')}): handles to scale, plus a panel with Translate/Scale, Perspective and Mesh warping. ${k('Enter')} or another tool finishes, ${k('Esc')} cancels. The arrow keys move it by 1 px, with ${k('Shift')} by 10.</li>
<li><b>Rotate</b> (${k('Y')}): drag to rotate a layer without losing quality.</li>
<li><b>Crop</b> (${k('C')}): drag across the part to keep, or pull the handles on the edges. Drag inside the box to move it; pull it past the page to add space. Pick a shape like 1:1 or 16:9 in the options bar, <b>Straighten</b> a crooked photo, then press ${k('Enter')}. ${k('Esc')} starts over.</li>
<li><b>Image › Resize image…</b> changes the whole picture’s size; <b>Canvas size…</b> adds or removes space around it.</li></ul>`,
 try:[['Free transform',tool('transform')],['Resize image…',menu(['Image','Resize image…'])]],see:['smart']},
{id:'3d',cat:'type',title:'3D',keys:'3d extrude shape cube sphere blender glb obj',
 body:`<p>The <b>3D</b> menu places shapes (cube, sphere, torus and more), imports models — <code>.glb</code>, <code>.gltf</code>, <code>.fbx</code>, <code>.obj</code>, <code>.dae</code>, <code>.usdz</code>, <code>.stl</code>, <code>.ply</code>, <code>.3ds</code>, <code>.3mf</code>, <code>.vox</code> or a <code>.zip</code> of the model with its textures and opens the 3D Studio to light and position them. The result becomes a normal layer. 3D needs an internet connection the first time, to load its engine.</p>`,
 try:[['3D Studio…',menu(['3D','3D Studio…'])]],see:['filters']},

/* ---------------- animation ---------------- */
{id:'anim-basics',cat:'anim',title:'Animation: two ways to do it',keys:'animation timeline frame play loop delay fps gif layers frames mode',
 body:`<p>Open <b>Layer › Animation › Timeline</b>. At its left end you choose how you want to work:</p>
<ul><li><b>Layers</b>: every layer has a track of its own. Things move, fade and turn by themselves between the points you set. Best for titles, logos, videos and moving pictures. See <a data-go="anim-tracks">Layer timeline</a>.</li>
<li><b>Frames</b>: you draw or arrange every picture, like a flip book. Best for hand-drawn animation.</li></ul>
<h3>Working with frames</h3>
<p>Each frame remembers which layers are visible and where they are, how see-through and how rotated.</p>
<ol><li>Press <b>+ Frame</b> (${k('F6')}) to copy the current frame.</li>
<li>With <b>Record layer changes</b> on, move, hide or fade layers. Only the selected frame changes.</li>
<li>Press <b>Play</b> (${k('Space')} when the timeline is focused). Choose Loop, Ping-pong or Once, and preview at 0.25× to 4× speed.</li></ol>
<p>Click a frame’s delay to change how long it shows. Drag frames to reorder. ${k(',')} and ${k('.')} step frames from anywhere.</p>`,
 try:[['Open the timeline',()=>{try{window.SupAnim.open()}catch(e){}}]],see:['anim-tracks','anim-draw','anim-export']},
{id:'anim-tracks',cat:'anim',title:'Layer timeline: a track for every layer',keys:'layer timeline track key keyframe auto keys playhead easing curve bar in out split trim speed position size turn opacity',
 body:`<p>Choose <b>Layers</b> at the left end of the timeline. Each layer is a bar: it shows when the layer is there.</p>
<ol><li>Pull the ends of a bar to choose when the layer comes and goes. Drag the bar to move it in time.</li>
<li><b>Auto keys</b> is on: go to another time, then move, resize, turn or fade the layer on the page. It travels there by itself. A small diamond marks each point.</li>
<li>Open a layer with its arrow to see position, size, turn and opacity one by one, and drag their diamonds.</li>
<li>Right-click a diamond to choose how it gets there: steady, soft, bouncing and more.</li></ol>
<ul><li>${k('S')} splits the bar at the playhead. Right-click a bar for more: start or end at the playhead, reverse, copy, curved path.</li>
<li>The wind button blurs what moves in the exported video.</li><li>${k('Ctrl')}+wheel zooms the timeline.</li></ul>`,
 try:[['Open the timeline',()=>{try{window.SupAnim.open({mode:'tracks'})}catch(e){}}]],see:['anim-motions','anim-scenes','anim-camera','anim-export']},
{id:'anim-motions',cat:'anim',title:'One-click motions and animated text',keys:'motion preset fade pop rise slide drop spin type typewriter letters wave bounce pulse shake glitch rainbow animated text title kinetic',
 body:`<p>Select a layer and press <b>Motions</b> in the layer timeline. Every motion shows a small moving picture.</p>
<ul><li><b>In</b> is how the layer arrives, <b>Out</b> how it leaves, <b>While it’s there</b> what it does all the time: float, pulse, sway, shake.</li>
<li>Text has more of its own: typing, letters that drop, spin, wave or dance one after the other, word by word, rainbow.</li>
<li>Below the pictures you set how long it takes and from which side it comes.</li>
<li>Want to change it in detail? Right-click the bar and choose <b>Turn motions into keys</b>.</li></ul>`,see:['anim-tracks','text']},
{id:'anim-video',cat:'anim',title:'Video clips',keys:'video import mp4 webm mov clip footage cut trim split speed rotoscope draw over film',
 body:`<p>Drop a video on the window, or press <b>Add › Video…</b> in the layer timeline. Choose the part you want with the two blue ends, then what it shall be:</p>
<ul><li><b>A clip in the timeline</b>: cut it with ${k('S')}, pull its ends, change its speed with a right-click, and put text and pictures on top.</li>
<li><b>To draw over</b>: frame by frame, with the video underneath.</li><li><b>One picture</b>: just the moment you see.</li></ul>
<p>MP4 (H.264) and WebM work in most browsers. The video stays on your computer.</p>`,see:['anim-tracks','anim-sound']},
{id:'anim-scenes',cat:'anim',title:'Scenes and transitions',keys:'scene transition cut dissolve wipe slide zoom between scenes story chapters',
 body:`<p>A scene is a folder with everything that is on the page during one part of your film. In the layer timeline press <b>Add › Scene</b> to begin the next one.</p>
<ul><li>Click the small mark between two scenes for a <b>transition</b>. Set how long it takes and from which side, or press <b>Use for all scenes</b>.</li>
<li>Right-click a scene to copy it, move it earlier or later, or delete it.</li></ul>`,see:['anim-tracks','anim-motions']},
{id:'anim-draw',cat:'anim',title:'Frame-by-frame drawing and onion skin',keys:'draw frame cel hand drawn onion skin light table f7 frame by frame',
 body:`<p>For hand-drawn animation, press <b>Draw frame</b> (${k('F7')}). It adds a frame with its own empty drawing layer and picks the brush. Earlier drawings are hidden in the new frame.</p>
<p>Tick <b>Onion</b> in the timeline header to see neighbouring frames on the canvas: <b style="color:var(--xff6b6b,#ff6b6b)">earlier frames in red</b>, <b style="color:var(--x4ad08a,#4ad08a)">later frames in green</b>. Only what changes between frames is ghosted, so a background stays clean. Set how many frames before and after, and how strong, in the Tween tab.</p>`,
 try:[['Start drawing frames',()=>{try{window.SupAnim.open();setTimeout(()=>document.getElementById('tlDraw')?.click(),50)}catch(e){}}]],see:['anim-basics','brush']},
{id:'anim-tween',cat:'anim',title:'Tweening and easing',keys:'tween inbetween easing ease bounce elastic back sine motion',
 body:`<p>Make two frames with a layer in different places (or different opacity or rotation), select the first one, then in the <b>Tween</b> tab choose how many frames to add and an easing curve: Linear, Ease in-out, Ease in, Ease out, Sine, Back (overshoot), Bounce or Elastic. Press <b>Tween to next frame</b>. Layers that appear or disappear fade in or out.</p>`,
 see:['anim-basics']},
{id:'anim-sound',cat:'anim',title:'Adding sound',keys:'sound audio music voice track mp3 wav record microphone volume fade',
 body:`<p><b>In the layer timeline</b> press <b>Add › Sound…</b>, as often as you like: every sound gets a track of its own with its picture. Drag it in time, pull its ends to cut it, drag its top corners to fade it in or out, and set its volume at the left. ${k('S')} splits it at the playhead.</p>
<p><b>Add › Record my voice</b> records with your microphone while the timeline plays.</p>
<p><b>In the frame timeline</b> open the <b>Export</b> tab and press <b>Add sound…</b> for one piece of music that runs along.</p>
<p>Sounds are saved inside your project and come along in exported videos.</p>`,see:['anim-export','faq-camera']},
{id:'3d-studio',cat:'anim',title:'3D Studio basics',keys:'3d studio scene object cube cylinder sphere shape gizmo move rotate scale outliner camera orbit alt+3',
 body:`<p>Open <b>Create › 3D › 3D Studio…</b> (${k('Alt+3')}). A new scene starts with a sun, a sky light, a camera and a cube.</p>
<ul><li><b>Add</b> any shape: cube, sphere, cylinder, cone, torus, capsule, stairs, arch, star, spring and more. Each new object lands in a free spot on the ground. The <b>Library</b> below the picture has <a data-go="3d-models">ready-made models and whole scenes</a>.</li>
<li>Click to select, ${k('Shift')}-click to add more. Drag the coloured arrows to move; ${k('R')} rotate, ${k('S')} scale, ${k('G')} back to move. <b>Snap</b> steps to neat values.</li>
<li>Drag empty space to orbit, right-drag to pan, scroll to zoom, double-click an object to focus on it. Lost? Press <b>Home</b>, click <b>Fit</b> (top-right of the view) or double-click empty space to bring everything back into view.</li>
<li>${k('Shift+D')} duplicate, ${k('Ctrl+G')} group, ${k('X')} delete, ${k('H')} hide, ${k('Ctrl+Z')} undo.</li>
<li>The <b>Object</b> panel holds exact position, rotation and size, and the shape’s own settings (radius, segments, bevel…), which you can change any time.</li></ul>
<p><b>Place on canvas</b> renders the scene onto a new layer. That layer remembers its scene: select it and choose <b>Create › 3D › Edit 3D layer</b> (or double-click it with the Move tool) to change it later.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-model','3d-look','3d-anim']},
{id:'3d-models',cat:'3d',title:'Ready-made models, scenes and materials',keys:'library ready made models characters furniture food trees cars castle dungeon space room forest beach scene surroundings materials wood brick marble search',
 body:`<p>The <b>Library</b> below the 3D picture holds hundreds of things that are ready to use. Every tile shows the real thing.</p>
<ul><li><b>Ready-made scenes</b>: whole places such as a bedroom, a café, a street at night, a forest, a beach, a castle or the moon, with light and sky.</li>
<li><b>Ready-made models</b>: characters, nature, buildings, vehicles, furniture, kitchen, food, medieval, dungeon, spooky, space, props, and things to hold.</li>
<li>Click <b>+</b>, double-click a tile, or drag it into the picture. Things to hold go straight into the hand of the character you have selected.</li>
<li><b>Materials</b>: real wood, brick, stone, metal, cloth, water and more. Drag one onto a thing. In the Material tab you can make the pattern larger or smaller.</li>
<li><b>Search everything</b> also knows other words for a thing.</li></ul>
<p class="hp-note">Most models and moves were made by Kay Lousberg (KayKit) and are free to use, also for work you sell.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-maker','3d-describe','3d-library']},
{id:'3d-describe',cat:'3d',ai:1,title:'Describe it, and Claude builds it',keys:'describe claude ai build text to 3d prompt generate create ask model',
 body:`<p>In 3D Studio press <b>Describe</b> (or <b>Add › Describe it, Claude builds it…</b>) and type what you want: “a small wooden chair”, “a robot dog”, “a pirate at a campfire at night”.</p>
<ul><li>Claude builds it in front of you out of separate parts. Each part can be moved, recolored or deleted like anything else.</li>
<li>You can also ask for changes: “make the legs longer”, “another hat”, “put a mug on the table”. What you have selected is what is meant by “it”.</li>
<li><b>Improve it</b> lets Claude look again, <b>Another idea</b> starts over, <b>Undo</b> takes back the whole answer.</li>
<li>Tick <b>Show the view</b> to send a picture of the scene along with your words.</li>
<li>Tick <b>Think longer</b> for difficult things. It takes more time and uses more of your limits.</li></ul>
<p class="hp-note">This uses your own Claude account. It builds from simple shapes, the library and the character maker, so expect clean, toy-like models and not scans of real things.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-models','3d-maker','ask-claude']},
{id:'3d-maker',cat:'3d',title:'Character maker',keys:'character maker create person avatar body face hair clothes hat glasses beard skin look boy girl man woman',
 body:`<p>In the library open <b>Characters</b> and click <b>Make your own</b>, or select a character that was made here and press <b>Change the look…</b>.</p>
<ul><li><b>Start</b>: begin with one of more than twenty people, or press <b>Surprise me</b>.</li>
<li><b>Body</b>, <b>Face</b>, <b>Hair</b>, <b>Clothes</b> and <b>Extras</b>: sliders and pictures to click. Double-click a slider to put it back to the middle. Every piece takes any color, clothes take patterns as well.</li>
<li>Drag the figure to turn it around. The maker has its own Undo.</li></ul>
<p>The character comes ready to move: it has bones, can wear every move of the library, copy your own moves and talk.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-moves','3d-copy','3d-talk']},
{id:'3d-moves',cat:'3d',title:'Moves: walk, dance, wave, sit',keys:'moves animation walk run dance wave jump sit chain blend mixamo character motion clip keys',
 body:`<p>Select a character and open <b>Moves</b> below the picture. Point at a move to see your own character do it, click to use it.</p>
<ul><li>Each click adds a block to the chain. One move runs smoothly into the next.</li>
<li>Click a block to change its <b>speed</b>, <b>length</b> and <b>blend</b>, let it <b>turn</b>, <b>mirror</b> it, or decide whether it goes along or stays on the spot. Drag blocks to move them, pull their right end to make them longer.</li>
<li>Change the pose by hand at any time (Pose mode): your change lies on top of the moves and blends from one to the next.</li>
<li><b>Copy moves</b> gives the whole chain to another character. <b>Turn into keys</b> writes every frame into the timeline.</li></ul>
<p>Animations inside imported .glb and .fbx files show up here too.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-copy','3d-rig','3d-film']},
{id:'3d-copy',cat:'3d',ai:1,title:'Copy a move from a video',keys:'copy move motion capture mocap video webcam camera film myself dance pose tracking body track',
 body:`<p>Film yourself, or take a video of somebody, and the character does the same. In <b>Moves</b> press <b>Copy from a video…</b></p>
<ol><li><b>Choose a video…</b>, drop one on the window, or press <b>Film myself</b> and step back until you are in the picture from head to foot.</li>
<li>Pull the blue ends to choose the part, then press <b>Copy this move</b>. The first time a part of about 14 MB is loaded.</li>
<li>The character and the video now run side by side. <b>Lively / Calm</b> decides how much is smoothed, <b>Moves along</b> whether the character travels, <b>Loops</b> joins the end to the start.</li>
<li>Press <b>Done</b>. The move is kept under <b>My moves</b> for all your characters.</li></ol>
<h3>What works well</h3>
<ul><li>One person, all of the body in the picture, good light, clothes that aren’t too wide, and a camera that stands still, about as high as your belly.</li>
<li>Fast turns, crossed arms and anything hidden behind the body are guesses. One camera can’t see them. Change such moments by hand in Pose mode.</li></ul>
<p class="hp-note">The video never leaves your computer. The body is found right here in the browser with MediaPipe Pose.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-moves','faq-camera']},
{id:'3d-talk',cat:'3d',title:'Faces and talking characters',keys:'talk speak voice lip sync mouth face expression happy sad angry blink record',
 body:`<p>Select a character and look for <b>Face</b> in the Inspector.</p>
<ul><li>Give it a voice: <b>Record my voice</b> or <b>Voice file…</b>. The mouth follows the sound and the eyes blink.</li>
<li>Expressions such as happy, sad, angry or surprised hold from the frame you are at. Go to a later frame and click another one.</li>
<li>If a model has no mouth of its own, one is put on its face. Move and size it with the sliders.</li></ul>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-shapes','3d-film','faq-camera']},
{id:'3d-film',cat:'3d',title:'Film in 3D: cameras, cuts, sound',keys:'film camera cut shot sound motion blur movie video clip render timeline',
 body:`<p>The <b>Film</b> button beside the 3D timeline makes a film out of your scene.</p>
<ul><li><b>Camera from this view</b> puts a camera where you are looking from. Go to another time, look from another side and choose <b>Cut to a new camera here</b>. The cuts show as a strip above the timeline.</li>
<li><b>Sound…</b> and <b>Record my voice</b> add sound tracks. Drag them, split them, change how loud they are.</li>
<li><b>Motion blur when rendering</b> softens what moves fast.</li>
<li><b>Render to timeline</b> brings the film into the 2D timeline, as <b>one clip</b> to cut and put titles on, or as <b>single drawings</b> to paint over. The sound comes along.</li></ul>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-anim','anim-tracks','anim-export']},
{id:'3d-model',cat:'anim',title:'3D modeling: Edit mode, booleans, text, extrude',keys:'3d modeling edit mode vertex edge face select extrude inset bevel loop cut subdivide merge delete proportional editing soft selection boolean union subtract intersect text extrude layer revolve lathe import glb obj blender mirror array 1 2 3',
 body:`<p>Select a shape and press ${k('Tab')} (or <b>Edit</b> in the top bar). Choose what you click with the icons or ${k('1')} vertex, ${k('2')} edge, ${k('3')} face; ${k('Shift')}-click adds, ${k('A')} selects all. Drag the gizmo to move, ${k('R')} rotate, ${k('S')} scale.</p>
<ul><li>${k('E')} <b>Extrude</b> pulls new faces out (or new faces from open edges). ${k('I')} <b>Inset</b> makes a smaller face inside. ${k('Ctrl+B')} <b>Bevel</b> chamfers the selected faces’ edges. The <b>Amount</b> box sets how far.</li>
<li>${k('Ctrl+R')} <b>Loop cut</b>: hover an edge to preview a ring around the shape, click to cut, then slide it with the arrows.</li>
<li><b>Subdivide</b>, ${k('M')} <b>Merge</b>, ${k('X')} <b>Delete</b>; right-click for the full menu.</li>
<li>${k('O')} <b>Proportional editing</b>: nearby points follow smoothly. Scroll while dragging to change the reach.</li></ul>
<p><b>Booleans</b>: select the shape to keep, ${k('Shift')}-click the cutter, then Subtract, Union or Intersect. <b>Add › 3D text</b> works in any font; <b>Extrude 2D layer / text…</b> turns any layer into a solid with its picture on the front; <b>Revolve vector path</b> spins a Pen profile into a vase. <b>Import</b> opens .glb, .gltf and .obj.</p>`,see:['3d-sculpt','3d-mods','3d-studio']},
{id:'3d-sculpt',cat:'anim',title:'3D sculpting',keys:'3d sculpt sculpting brush draw clay smooth grab inflate crease flatten symmetry radius strength detail',
 body:`<p>Select a shape and press <b>Sculpt</b> in the top bar. Supreme adds detail automatically (smooth surfaces stay smooth, sharp edges stay sharp). Then drag on the surface; a ring shows the brush size.</p>
<ul><li>Brushes (${k('1')}–${k('7')}): <b>Draw</b>, <b>Clay</b>, <b>Smooth</b>, <b>Grab</b>, <b>Inflate</b>, <b>Crease</b>, <b>Flatten</b>.</li>
<li>${k('Ctrl')} inverts (dig in instead of build up), ${k('Shift')} smooths, ${k('[')} ${k(']')} change the size, ${k('Shift+[')} ${k('Shift+]')} the strength.</li>
<li><b>X / Y / Z</b> mirror your strokes. <b>More detail</b> splits every face for finer work; <b>Smooth all</b> relaxes the whole surface.</li></ul>
<p>A painted model, or one with a texture, keeps its picture while you sculpt.</p>`,see:['3d-model','3d-paint']},
{id:'3d-mods',cat:'anim',title:'3D modifiers (bevel, subdivision, mirror, array)',keys:'3d modifier modifiers bevel rounded edges subdivision surface smooth mirror symmetry array repeat non-destructive apply',
 body:`<p>In the <b>Object</b> tab, use <b>+ Add modifier</b>. Modifiers change what you see without touching the shape you edit, so you can keep editing points underneath, tweak the settings, switch them off, or reorder them (top runs first).</p>
<ul><li><b>Bevel</b>: rounds every sharp edge. Set <b>Width</b>, <b>Segments</b> (more = rounder) and <b>Sharp angle</b> (which edges count as sharp).</li>
<li><b>Subdivision surface</b>: smooths the whole shape (1–3 levels).</li>
<li><b>Mirror</b>: model one half and see both, on X, Y and/or Z.</li>
<li><b>Array</b>: a row of copies; offsets are in object widths.</li></ul>
<p><b>Apply all</b> makes them permanent.</p>`,see:['3d-model']},
{id:'3d-look',cat:'anim',title:'3D materials, textures and lights',keys:'3d material texture uv projection box planar cylindrical spherical offset rotation bump normal map roughness map metal gold chrome glass glow light sun spot shadow environment background fog floor transparent',
 body:`<ul><li><b>Material</b> tab: one-click looks (plastic, clay, metal, chrome, gold, glass, neon, car paint…) and 46 real materials such as wood, brick, marble, denim, moss or water in the library, or set colour, metal, roughness, glass, clear coat, glow and opacity.</li>
<li><b>Colour texture</b>: from any layer in your document or an image file. Under <b>Mapping</b>, choose a <b>Projection</b> (Box, Planar, Cylindrical, Spherical) so it doesn’t stretch, and set <b>Repeat</b>, <b>Offset</b> and <b>Rotation</b>.</li>
<li><b>Bump / normal map</b>: a greyscale layer or image adds surface detail (bump), or use a purple normal map; set its <b>Strength</b>. A <b>Roughness map</b> makes parts shiny and parts matte.</li>
<li><b>Light</b> menu: sun, spotlight, point light, sky light, ambient. Sun, spot and point lights cast soft shadows.</li>
<li><b>Scene</b> tab: environment lighting, background, exposure, fog, a shadow catcher or solid floor, and output size.</li></ul>`,see:['3d-studio','3d-camera']},
{id:'comics',cat:'start',title:'Comics & manga: panels, balloons, effects',keys:'comic manga panel paneling layout frame gutter border webtoon storyboard 4-koma koma speech balloon bubble shout thought narration focus lines speed lines concentration screentone tone halftone g-pen maru pen inking',html:`
<p><b>Start a page:</b> File › New, then the <b>Manga</b>, <b>Comic</b>, <b>Webtoon</b> or <b>Storyboard</b> tab. The panel layout opens right away. On any page, open it with <b>Create › Comic › Panel layout…</b>.</p>
<p><b>Panel layout:</b> pick a preset, then make it yours. Drag across the page to cut a panel (any angle; hold Shift for straight or 45° cuts). Click a panel and press Delete to remove it, and press Ctrl+Z to undo a cut. Margin, Gutter and Border set the spacing and line weight. With <b>Read right to left</b> on, panels are numbered in manga order. <b>Grid</b> layouts work for photo collages too.</p>
<p>This adds a <b>Panels</b> folder on top (clean gutters plus an editable border layer) and an <b>Art</b> layer under it to draw on. Open the layout again at any time to change it.</p>
<ul><li><b>Create › Comic › Select panel</b>, then click a panel: painting and effects stay inside it.</li>
<li><b>Speech balloons:</b> Speech, Shout, Thought, Whisper and Narration box. They're vector shapes, so you can reshape them with the Pen tool; add words with the Text tool.</li>
<li><b>Focus lines</b>, <b>Speed lines</b> and <b>Screentone</b> show a live preview while you adjust them, with Shuffle for a new random arrangement. They go inside your selection if you have one. Screentone can also shade from a layer, with darker areas getting bigger dots.</li>
<li><b>Inking pens</b> (G-pen, Maru pen, Kabura pen, Brush pen) are under Comic, and in the brush Preset list.</li></ul>`},
{id:'3d-paint',cat:'3d',title:'Painting on 3D models',keys:'paint texture 3d brush color roughness metal glow height bump material fill clone stamp decal picture smear soften mirror symmetry substance painter vertex skin character unwrap',
 body:`<p>Select a model and click <b>Paint</b> at the top of 3D Studio. Drag on the model to paint; drag beside it to turn the view.</p>
<ul><li><b>Paint with</b> in the panel: tick what a stroke changes. Color, <b>Roughness</b>, <b>Metal</b>, <b>Glow</b> and <b>Height</b> (raised or sunken) can all be painted at once. The ready materials, such as Gold or Rust, set several of them with one click.</li>
<li><b>Tools</b>: Brush ${k('B')}, Erase ${k('E')} (brings back what was there when you started), Soften ${k('O')}, Smear ${k('M')}, Clone ${k('S')} (${k('Alt')}-click where to copy from), Picture ${k('D')} (puts a layer or a file on the surface), Fill ${k('G')} and Pick ${k('I')}.</li>
<li>${k('[')} and ${k(']')} change the size, with ${k('Shift')} the hardness; ${k('1')}…${k('0')} the opacity. ${k('Alt')}-click picks a color. ${k('Shift')}-click draws a straight line from the last point.</li>
<li><b>Mirror</b> X, Y or Z paints the other side at the same time. <b>Paint through</b> also reaches what is hidden.</li>
<li><b>Colors</b> in the bar above the view shows the colors alone, without light and shadow.</li>
<li><b>Edit in 2D…</b> opens the picture as a document with all the 2D tools; <b>Save and go back</b> puts it on the model again.</li></ul>
<p>A model needs a layout, which says where each part of the surface lies on the flat picture. New shapes get one by themselves. If paint shows up in several places at once, click <b>Unfold again</b>. The paint is carried over.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-layout','3d-look','3d-sculpt']},
{id:'3d-layout',cat:'3d',title:'Layout editor (UV)',keys:'uv unwrap unfold layout seams cuts islands pieces pack arrange relax stretch checker texture coordinates mapping project box cylinder sphere',
 body:`<p>Open it with <b>Layout editor…</b> in the Material tab or in the Paint panel. The model is on the left, its surface laid out flat on the right.</p>
<ul><li>Click a piece, on the model or in the layout, and drag it. The white handles scale it, the round one turns it. Drag over an empty spot to choose several.</li>
<li><b>Unfold</b> cuts and flattens the surface by itself, along your own cuts, or from the view, as a box, a cylinder or a ball. For your own cuts tick <b>Mark cuts</b> and click edges on the model; ${k('Shift')}-click marks the whole way from the last one.</li>
<li><b>Arrange</b> lays all pieces side by side at the same scale. <b>Relax</b> evens out stretched parts.</li>
<li><b>Test pattern</b> puts squares on the model and <b>Stretch</b> colors the pieces: green is right, red is too large on the picture, blue too small.</li>
<li><b>Picture stays on the model</b>: the painted picture moves along with the pieces, so the model keeps its look.</li></ul>`,see:['3d-paint','3d-look']},
{id:'3d-curves',cat:'anim',title:'Animation curves (graph editor)',keys:'curves graph editor f-curve bezier handles ease easing slow in slow out bounce overshoot elastic loop repeat cycle keys dope sheet timing retime speed interpolation keyframe 3d',
 body:`<p>Every value that moves is a curve you can bend. Select an animated object in 3D Studio and open <b>Curves</b> next to Project and Console.</p>
<ul><li><b>Curves</b> shows how values change, <b>Keys</b> shows when. Click a name on the left to see only that part, for example Position.</li>
<li>Drag keys to move them in time and value; ${k('Shift')} keeps one direction, ${k('Alt')} lets go of whole frames. Drag over an empty spot to choose several. Double-click a curve to add a key without changing its shape.</li>
<li>Chosen keys have white handles. Drag them to bend the curve; with ${k('Alt')} each side bends alone.</li>
<li><b>Smooth</b> ${k('S')}, <b>Line</b> ${k('L')} and <b>Hold</b> ${k('H')} set the way to the next key. <b>Ease</b> has ready-made ones: slow start and stop, overshoot, bounce, springy.</li>
<li><b>Repeat</b> loops what is between the first and last key: again and again, back and forth, or adding up, as for a walk that goes on.</li>
<li><b>⋯</b>: copy and paste keys, change the speed, reverse, clean up keys that do nothing, shake a little.</li>
<li>Scroll to zoom the time, with ${k('Shift')} the values. Drag with the middle or right button to move the view. Click the numbers at the top to go to a frame. ${k('F')} and ${k('Home')} fit the view.</li></ul>
<p>Keys also remember opacity and glow, so objects can fade. The Key button and Auto-key go on working as before.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-rules','3d-anim','3d-rig']},
{id:'3d-cloth',cat:'3d',title:'Cloth: flags, curtains, tablecloths',keys:'cloth fabric flag curtain cape skirt dress towel blanket tablecloth sail wind gravity gust physics simulation simulate soft body pin hold fold drape silk denim leather rubber balloon cushion inflate collision',
 body:`<p><b>Add › Effects: fire, snow, cloth…</b> has a cloth that falls over things, a flag and a curtain. Any other mesh turns into fabric with <b>Make it cloth</b> under Cloth in the Object tab. It falls, folds, lies on other objects and moves in the wind. Press play to see it.</p>
<ul><li><b>Fabric</b>: from silk to leather. Stiffness, stretch, weight and grip are under <b>Fine tuning</b>.</li>
<li><b>Held by</b>: an edge, corners, or nothing. <b>Paint what is held…</b> lets you brush the places yourself. Red stays with the object, everything else is free. That is how a cape hangs from shoulders.</li>
<li><b>Settle first</b>: so long it hangs and calms down before the first frame. At 0 it starts exactly as you modeled it.</li>
<li><b>Play with it</b>: the cloth reacts at once. Pull at it with the mouse, or move things into it.</li>
<li><b>Keep this shape</b> turns the folds of this moment into the shape of the mesh, for a still picture or to go on modeling.</li>
<li><b>Detail</b> makes finer folds and takes longer. Closed shapes also have <b>Inflate</b>, for cushions and balloons.</li></ul>
<p>The movement is worked out frame by frame. The blue line above the time slider shows how far it is, and you can go on working meanwhile. After a change it starts again by itself.</p>
<p>Cloth lies on every mesh; under <b>Collisions</b> you take an object out of its way. <b>Wind and gravity</b> for the whole scene are in the Scene tab. Cloth and hair do not bump into each other.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-particles','3d-hair','3d-jiggle']},
{id:'3d-hair',cat:'3d',title:'Hair, fur and grass',keys:'hair fur grass beard mane eyebrow bristles strands comb groom brush cut trim hairstyle curls curly locks animal fluffy lawn meadow',
 body:`<p>Select a mesh. Under <b>Hair and fur</b> in the Object tab choose the kind (short or long fur, hair, curls, spikes, grass, bristles) and where it should be, then click <b>Let it grow</b>.</p>
<ul><li><b>Comb and cut…</b> opens the brushes: Comb, Longer, Shorter, Raise, Smooth, Add and Remove. <b>Mirror</b> does the other side of the body too. ${k('[')} and ${k(']')} change the size. With <b>Only where I brush it on</b> you start bald and plant it yourself.</li>
<li><b>Length, Hairs, Thickness</b> and the two <b>Colors</b> (at the skin, at the tips) are on top. Clumps, curls, frizz and shine are under <b>Fine tuning</b>.</li>
<li><b>colors of the mesh</b>: every hair takes the color of the skin below it. Paint the mesh to give an animal its pattern.</li>
<li><b>Swings when it moves</b>: the hair follows the body with a delay, blows in the wind and slides off shoulders. Loose or stiff, as you like.</li>
<li><b>Turn into a mesh</b> makes an ordinary mesh of it. A .glb export does that by itself, in a lighter version.</li></ul>
<p>Hair works on rigged characters too and stays on when they move.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-paint','3d-cloth','3d-render']},
{id:'3d-particles',cat:'3d',title:'Particles: fire, smoke, snow, sparks',keys:'particles particle system emitter fire flame smoke snow rain weather sparks confetti explosion blast fireworks campfire magic bubbles dust leaves petals fx effects vfx fountain',
 body:`<p><b>Add › Effects: fire, snow, cloth…</b> opens a window with ready effects: sparks, fire, smoke, snow, rain, confetti, magic, bubbles, dust, falling leaves, an explosion, a campfire and fireworks. Pick one and press play.</p>
<ul><li><b>Come from</b>: a point, a ball, a disc, a box, or <b>the skin of a mesh</b>. Turn the source to aim it.</li>
<li><b>How many</b> per second, or all <b>At once</b> for a bang. <b>Live for</b>, <b>Speed</b> and <b>Spread</b> do the rest.</li>
<li><b>Look</b>: sparks, puffs, flakes, stars, <b>My own picture</b> or <b>An object of the scene</b>, for example a hundred little fish.</li>
<li><b>Shines like fire</b> adds light instead of covering. Fire and sparks also light what is around them. For a halo, switch on <b>Glow</b> in the Scene tab.</li>
<li><b>Movement</b>: gravity, rising warm air, swirls, pull to the middle. <b>Bumping into things</b>: bounce off, or vanish at a hit.</li>
<li><b>From frame</b> and <b>To frame</b> (under Fine tuning) say when it starts and stops. <b>Already running</b> gives it a head start, so that snow is in the air from the first frame.</li></ul>
<p>Particles show in Place on canvas, in Render to timeline and in the high-quality render. A .glb file cannot hold them.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-cloth','3d-render','3d-physics']},
{id:'3d-rules',cat:'anim',title:'Constraints and paths',keys:'constraints constraint look at track to follow path child of parent attach hold carry copy location rotation scale limit distance floor ik inverse kinematics hand foot pole camera shake handheld spin rotate wheel empty handle null',
 body:`<p>A <b>rule</b> moves an object by itself. Select it and click <b>Add a rule…</b> under Constraints in the Object tab. If you select the other object first and then ${k('Shift')}-click this one, the rule already knows its target.</p>
<ul><li><b>Look at</b>: eyes, cameras and spotlights that follow something.</li>
<li><b>Follow a path</b>: add a path with <b>Add › Path</b> and edit its points in the view. <b>Move along it</b> sets the two keys for you.</li>
<li><b>Carried by</b>: moves along with another object or with a bone, like a cup in a hand. Animate its <b>Influence</b> from 0 to 1 to pick something up.</li>
<li><b>Limb reaches for…</b> (on a rig): the hand or foot goes to a handle or an object, and the arm or leg bends to follow (IK).</li>
<li><b>Copy position, rotation, scale</b>, <b>Keep distance</b>, <b>Stay above</b> and <b>Limit</b> keep things together or within bounds.</li>
<li><b>Keep turning</b> spins wheels and planets without keys. <b>Shake</b> makes a camera look held by hand.</li></ul>
<p><b>Influence</b> says how strongly a rule pulls. Key (K) remembers it, so rules can fade in and out. Rules work from top to bottom; ⋯ changes the order. <b>Add › Handle</b> gives you a point that shows only while you work. An export as .glb writes the finished movement.</p>`,see:['3d-curves','3d-rig','3d-anim']},
{id:'3d-render',cat:'3d',title:'High-quality render',keys:'render path tracing raytracing ray tracing cycles realistic global illumination reflections glass refraction soft shadows caustics samples noise denoise hdr photo',
 body:`<p>Click <b>Render</b> at the top of 3D Studio. This render follows the light through the scene: shadows get soft with distance, things light each other, glass bends what is behind it and mirrors show the real surroundings. It takes seconds to minutes instead of an instant, and uses every core of your processor.</p>
<ul><li><b>Quality</b>: Draft for a first look, Good for most pictures, Best for the final one. With <b>Custom</b> you set the samples (rays per pixel) and the light bounces yourself.</li>
<li><b>Clean up noise</b> removes the grain that is left and keeps edges and textures sharp. You can change it on the finished picture.</li>
<li><b>Stop here</b> ends early and keeps what is there.</li>
<li><b>Develop</b>: exposure, tone, glow and ground shadow also work afterwards, without rendering again.</li>
<li><b>Place on canvas</b> puts the picture on your canvas as a 3D layer. <b>Save</b> writes a .png, or an .hdr file with the real light values.</li>
<li><b>Animation</b> renders every frame this way into the timeline.</li></ul>
<p>The background follows your scene: <b>Objects over my canvas</b> leaves it clear, also behind glass. Lamps have a <b>Lamp size</b> in the Object tab: the larger, the softer the shadow. <b>Blur background</b> of the camera works like a real lens.</p>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['3d-light','3d-look','3d-fx']},
{id:'3d-light',cat:'3d',title:'HDRI, sky and studio light',keys:'hdri hdr exr environment lighting panorama sky sun time of day softbox studio light background rotate strength image based lighting ibl poly haven',
 body:`<p>In the <b>Scene</b> tab, <b>Lighting</b> decides what surrounds your scene. It lights everything and shows in reflections.</p>
<ul><li><b>Load HDRI…</b> takes a panorama of a real place: <b>.hdr</b> or <b>.exr</b>, or a wide .jpg or .png. You can also drop the file on the window. Free ones are on polyhaven.com. It is saved with your scene.</li>
<li><b>Sky (time of day)</b>: set the <b>Sun height</b> from night over sunrise to noon, its direction and the haze. The Sun lamp follows, so shadows and light colors match.</li>
<li><b>Softboxes</b>, <b>White room</b>, <b>Room with a window</b> and <b>Cloudy sky</b> are ready to use for product pictures and portraits.</li>
<li><b>Turn</b> moves the light around the scene, <b>Strength</b> makes it brighter or darker, <b>Blur it</b> softens the background only.</li></ul>`,see:['3d-render','3d-look']},
{id:'3d-shapes',cat:'3d',title:'Face shapes (shape keys)',keys:'face shapes shape keys blend shapes morph targets expression smile blink talk lip sync mouth eyes sculpt mix slider animate correctives',
 body:`<p>A <b>shape</b> is a change of form with a slider: a smile, closed eyes, an open mouth. Make each one once, then mix them and animate the sliders.</p>
<ul><li>Select a model, open <b>Face shapes</b> in the Object tab and click <b>New shape…</b>. Name it and sculpt; the model itself stays as it is. <b>Back</b> is a brush that takes the shape away again. Click <b>Done</b> when you like it.</li>
<li>Drag the sliders to mix. <b>From the mix</b> makes one new shape of what you see.</li>
<li>The ⋯ button of a shape: sculpt it further, make a <b>mirrored copy</b> (a smile on the right from the one on the left), <b>split it into left and right</b>, duplicate, rename, keep it for good or delete it.</li>
<li><b>Animate</b>: set the sliders and press ${k('K')} at each frame. <b>Blink now and then</b> adds blinks by itself, and <b>Move with a sound…</b> opens a mouth with the loudness of a recording.</li></ul>
<p>Characters from Blender, VRoid or Ready Player Me bring their shapes along in a .glb file, and <b>Export › .glb</b> writes them with their animation.</p>`,see:['3d-weights','3d-sculpt','3d-rig']},
{id:'3d-weights',cat:'3d',title:'Weight painting',keys:'weights weight paint skin skinning bones rig influence heat map smooth mirror normalize deform bend joint elbow knee',
 body:`<p>Weights say how much each bone moves each spot of the body. They are worked out by themselves when you bind a mesh. If something bends badly, or a bone pulls on a part it should not touch, paint them.</p>
<p>Select a rig and click <b>Paint weights…</b>, there or in Pose mode. Pick a bone from the list, or ${k('Alt')}-click the body. Red follows the bone fully, blue not at all.</p>
<ul><li><b>Set</b> ${k('B')} paints the value of the slider (${k('1')}…${k('0')}), <b>Add</b> ${k('A')} and <b>Lower</b> ${k('D')} change it bit by bit, <b>Smooth</b> ${k('S')} evens it out. ${k('Shift')} smooths with any tool, ${k('Ctrl')} takes away.</li>
<li>${k('[')} and ${k(']')} change the size, with ${k('Shift')} the strength. <b>Mirror</b> paints the other side for the matching bone (<i>Arm.L</i> and <i>Arm.R</i>).</li>
<li><b>Bend</b> under <b>Try it out</b> moves the chosen bone for a look, without changing the pose. You can go on painting while it is bent.</li>
<li><b>Copy to the other side</b> makes both halves of the body the same. <b>Automatic again</b> starts over.</li></ul>
<p>The weights of a spot always add up to 100%: what one bone gains, the others lose.</p>`,see:['3d-rig','3d-shapes','3d-jiggle']},
{id:'whats-new-3d',cat:'start',title:'What’s new in 3D Studio',keys:'new features changes update latest release notes 3d import',html:`
<ul><li><span data-ai><b>Copy a move</b> from a video or your webcam onto any character. <b>Describe it</b>, and Claude builds it from parts. </span>A <b>character maker</b>, <b>moves</b> to chain, faces that <b>talk</b>.</li>
<li><b>Ready-made</b> models, scenes and real materials in the library below the picture. <b>Film</b>: camera cuts, sound, motion blur.</li>
<li><b>Safer and calmer:</b> an open scene is kept while you work and can be brought back after a reload. The background of the studio light is dark now, also when you look straight ahead. Models squeezed with Draco, KTX2 textures and .gltf files that carry their data inside come in again.</li>
<li><b>Cloth, hair and particles:</b> fabric that falls, folds and blows in the wind, fur and hair with combing brushes, and fire, smoke, snow, sparks, explosions and more from <b>Add › Effects: fire, snow, cloth…</b>.</li>
<li><b>Animation curves:</b> bend how things move, with bounces, loops and a key sheet. <b>Constraints:</b> look at, follow a path, be carried by a hand, limbs that reach (IK), camera shake.</li>
<li><b>High-quality render:</b> soft shadows, real glass and mirrors, light that bounces, for single pictures and whole animations. <b>Your own HDRI</b>, a sky with a time of day, and studio rooms for light.</li>
<li><b>Face shapes:</b> sculpt expressions with a slider each, mix them, animate them, let eyes blink and mouths follow a sound. <b>Weight painting:</b> decide by brush what each bone moves.</li>
<li><b>Paint mode:</b> paint color, roughness, metal, glow and height straight onto a model, with mirror, clone, fill and pictures. The <b>Layout editor</b> shows how the surface lies on its picture.</li>
<li><b>Imported models:</b> every texture comes in the right way up, also on rigged characters; models with several materials keep each one, and colors painted on the points are kept. Undo is quick and light even with heavy models.</li>
<li><b>Characters:</b> Add › Plain figure with bones, Auto-rig for your own models, Pose mode with IK limb dragging, one-click Walk/Wave/Jump/Idle, a weight heat-map and Smooth weights, and copy/paste/flip poses. Rigged imports (Mixamo, Blender) keep their weights and animation, and .glb export keeps rigs and animation.</li>
<li><b>Physics:</b> jiggle (wobbly follow-through) and Drop with gravity (falling, bouncing, rolling, saved as keys).</li>
<li><b>Look:</b> ambient occlusion, glow and tone options. Placed objects now go over your canvas unless you choose a background.</li>
<li><b>Layout:</b> both side bars fold away (T and N) and resize. Sculpt mirroring is now off unless you turn it on, with rings showing where mirrored strokes land.</li>
<li><b>Model library:</b> save 3D models and 2D pieces once and reuse them in every project.</li></ul>
<p><b>Painting</b>: <b>Layer › Depth with 3D…</b> puts any 2D layer in among the 3D surfaces, so strokes pass behind pillars and through doorways as you paint.</p>
<p><b>Safety</b>: code from outside (pasted scripts) asks before it runs, and the page blocks inline scripts.</p>`,see:['3d-rig','3d-jiggle','3d-physics','3d-library','3d-depth','3d-fx']},
{id:'3d-rig',cat:'anim',title:'3D characters: rigging and posing',keys:'rig rigging armature skeleton bones skin bind weights pose mode character humanoid auto-rig keyframe animate walk mirror pose',html:`
<p>A <b>rig</b> is a skeleton of bones that moves a mesh. Pose the bones and the mesh bends with them; key the poses to animate.</p>
<ul><li><b>Add › Plain figure with bones</b> gives you a figure with a full skeleton, ready to pose.</li>
<li>To rig your own model, select it and click <b>Auto-rig</b> (Object tab › Modeling). A humanoid skeleton is fitted to its size and bound with automatic weights.</li>
<li>For your own skeleton, use <b>Add › Armature (bones)</b>, then <b>Add child bone</b> and set each bone's head and tail. To bind meshes, select the rig, Shift-click them, and click <b>Bind</b>.</li></ul>
<p><b>Animate in one click:</b> on a humanoid rig, the <b>Walk</b>, <b>Wave</b>, <b>Jump</b> and <b>Idle</b> buttons key a looping cycle onto the timeline (replacing that rig's keys). Press Space to play, then tweak any frame.</p>
<p><b>Posing:</b> select the rig and click <b>Pose</b> at the top. Click a bone, the part of the body it moves, or its name in the list, then rotate it with the gizmo (the root bone can also move). For hands and feet, <b>Drag limb (IK)</b> lets you pull the joint where you want it and the arm or leg bends to follow. <b>Mirror to other side</b> copies a <i>.L</i> bone's pose to its <i>.R</i> twin. <b>Key pose</b> (K) saves the pose at this frame, and the frames between keys blend smoothly. Esc leaves pose mode.</p>
<p><b>Rigged models</b> from Mixamo, Blender or anywhere else (.glb/.gltf/.fbx/.dae or a .zip, <b>Add › Import model…</b>) come in as rigs with their own skin weights, and their first animation becomes keys on the timeline. Mixamo bone names are recognised, so Walk, Wave, Jump and Idle work on them too.</p>
<p><b>Export › .glb</b> keeps rigs (skeleton and weights) and all keyframes as an animation, so characters stay animated in Blender, Unity, Godot or on the web.</p>
<p>Weights are automatic: each point follows its nearest bones, blended at the joints. To see them, tick <b>Show the selected bone's weights</b> in pose mode: red parts follow the bone fully, blue parts not at all. If a bend looks stiff or creased, click <b>Smooth weights</b> (once or twice), or change them with a brush: <a data-go="3d-weights">Paint weights…</a> Jiggle physics works on top of a rig, so a bouncy belly or ears follow the character and still wobble.</p>`,see:['3d-weights','3d-shapes','3d-jiggle','3d-anim']},
{id:'3d-jiggle',cat:'anim',title:'Jiggle physics',keys:'jiggle physics wobble bounce spring soft body jelly secondary motion follow through poke',html:`
<p>Give any mesh <b>Jiggle physics</b> (Object tab): every point becomes a little spring, so the object lags, overshoots and settles when it moves. That covers moving it with the gizmo, animation keys or a rig.</p>
<ul><li><b>Held at</b>: which part stays put. Bottom suits jelly or a belly, Top suits something hanging, Centre suits a blob, and Nowhere makes the whole thing float.</li>
<li><b>Bounce</b>: low is slow and floppy, high is quick and springy. <b>Wobble</b>: how long it keeps going. <b>Amount</b>: how far it can stretch.</li>
<li><b>Poke it</b> gives it a nudge so you can see the settings.</li></ul>
<p>Jiggle is simulated frame by frame in <b>Render to timeline</b>, so the follow-through is in your animation.</p>`,see:['3d-rig','3d-anim']},
{id:'3d-physics',cat:'anim',title:'Gravity physics',keys:'physics gravity drop fall bounce collide roll simulate rigid body dynamics',html:`
<p>Select one or more objects, lift them up, and click <b>Drop with gravity</b> (Object tab › Physics). They fall, bounce off the floor and each other, roll and settle. The motion is saved as keys from the current frame on, so it plays, renders and exports like any animation.</p>
<ul><li><b>Bounce</b>: 0 lands with a thud, higher bounces more.</li><li><b>Scatter</b> gives each object a random sideways push, which is fun for a pile of things.</li></ul>
<p>Objects collide as round shapes, so tall or flat objects bump into each other a bit early. Jiggle physics works on top, so a jelly that's dropped will wobble when it lands.</p>`,see:['3d-jiggle','3d-anim']},
{id:'3d-library',cat:'work',title:'Model library',keys:'library save model reuse asset 3d model 2d piece layer insert export import supmodel',html:`
<p>Save things once and reuse them in any project. The library lives in this browser.</p>
<ul><li><b>3D:</b> in 3D Studio, select objects and click the package button above the scene list. Insert them with <b>Add › From my library…</b>. Rigs, jiggle and materials come along.</li>
<li><b>2D:</b> <b>Layer › Save layer to library</b> saves a layer (trimmed to its pixels; vector and 3D layers stay editable). <b>File › Model library…</b> shows everything. Click a 2D piece to insert it as a layer, or a 3D model to open it in 3D Studio.</li>
<li><b>Export</b> a single item or the whole library as a <i>.supmodel.json</i> file, and <b>Import</b> it on another computer.</li></ul>`},
{id:'3d-fx',cat:'anim',title:'3D look: ambient occlusion, glow and tone',keys:'ambient occlusion ao glow bloom tone mapping filmic neutral agx soft look render quality',html:`
<p>In 3D Studio's <b>Scene</b> tab, under <b>Look</b>:</p>
<ul><li><b>Ambient occlusion</b> adds soft contact shadows where objects meet and in creases.</li>
<li><b>Glow</b> makes glowing (emissive) and very bright materials bleed light. <b>Glow from</b> sets how bright a part must be to glow.</li>
<li><b>Tone</b> sets how colours fit the screen: Filmic is punchy, Neutral keeps colours true, and Soft is gentle.</li></ul>
<p>The effects show in the view and in everything you render or place. When placing over your canvas, glow outside the objects becomes see-through light.</p>`},
{id:'3d-depth',cat:'anim',title:'Painting in depth with 3D objects',keys:'depth z space z-depth occlusion behind 3d paint behind in front of between pillars arch doorway sort order background layer floor tilted plane pick depth',html:`
<p>Every 3D render you place on the canvas is saved with a <b>depth map</b>: how far each pixel is from the camera. Any 2D layer can be given a depth too, so your paint sorts with the 3D surfaces. Strokes slip behind a pillar, show through a doorway, and stay on top of things farther away, live as you paint.</p>
<ol><li>Build your scene in <b>Create › 3D › 3D Studio…</b> and click <b>Place on canvas</b>.</li>
<li>Open <b>Layer › Depth with 3D…</b> and click <b>New paint layer here</b>, or select an existing layer (even the Background) and tick <b>Hide this layer behind closer 3D surfaces</b>.</li>
<li>Set the <b>Depth</b>, or click the eyedropper and then a 3D surface to take its depth. Surfaces in front of the layer are tinted pink.</li>
<li>Paint. While a depth layer is active, a <b>Depth</b> slider also sits next to the brush settings.</li></ol>
<p><b>Flat</b> puts the layer at one distance. <b>Floor (tilted)</b> runs from the top edge's depth to the bottom edge's, like the ground stretching away, so grass or a road can pass behind objects that stand on it. <b>Soft edge</b> blurs where paint meets a surface.</p>
<p>A depth layer sorts with the 3D render wherever it sits in the layer stack. Depth is measured in scene units from the camera. Placing the 3D render again updates its depth. Depth comes from the still render, not from frames made with <b>Render to timeline</b>.</p>`},
{id:'3d-camera',cat:'anim',title:'3D camera, compositing and render passes',keys:'3d camera focal length mm lens depth of field dof focus aperture blur viewport front side top isometric compositing 2d canvas background perspective match passes beauty shadow catcher z-depth layers',
 body:`<ul><li>View buttons (top right of the viewport): <b>Front</b>, <b>Side</b>, <b>Top</b>, <b>Iso</b>, and the camera icon to look through the scene camera.</li>
<li>Select the <b>Camera</b>: set the <b>Focal length</b> in mm, <b>Match my view</b>, and turn on <b>Depth of field</b> with a focus distance (or <b>Focus on…</b> and click an object) and an aperture from f/1.4 to f/22. Depth of field appears in renders.</li>
<li>Scene tab › <b>Show 2D canvas behind camera view</b>: your document sits behind the 3D scene, framed like a viewfinder, so you can line up perspective with a photo. <b>Refresh canvas</b> picks up edits.</li>
<li>Scene tab › <b>Place as layers</b>: tick <b>Beauty</b>, <b>Shadows</b> (a shadow-only layer set to Multiply) and <b>Z-depth</b> (white near, black far; handy as a mask). <b>Place on canvas</b> puts them in a “3D render” folder and updates that folder the next time.</li></ul>`,see:['3d-look','3d-anim']},
{id:'3d-anim',cat:'anim',title:'3D animation and export',keys:'3d animation keyframe key auto-key camera render timeline frames export glb obj png',
 body:`<p>Use the bar along the bottom. Pick a frame, pose objects, lights or the camera, and press <b>Key</b> (${k('K')}). Do it again on a later frame and the studio fills in the motion (smoothly, unless you turn <b>Smooth motion</b> off in the Scene tab). Turn on <b>Auto-key</b> to record every move automatically. ${k('Space')} plays.</p>
<p>To film through the scene camera, tick <b>Camera view</b>. Select the camera and press <b>Match my view</b> to frame a shot, then key it.</p>
<p><b>Render to timeline</b> renders every frame into Supreme’s animation timeline (one layer per frame in a “3D animation” folder), ready to export as GIF or video. <b>Export</b> saves the model as .glb or .obj, or the current view as a PNG.</p>`,see:['3d-studio','anim-export']},
{id:'anim-rig',cat:'anim',title:'Bone rigs and IK',keys:'bone rig skeleton ik inverse kinematics pose joint arm leg character bind puppet q',
 body:`<p>Rig a character once, then pose it instead of redrawing it. Press ${k('Q')} for the <b>Bone rig</b> tool.</p>
<ol><li><b>Add bones</b>: drag to draw a bone. Start a drag on the tip of a bone to chain a child bone (upper arm → forearm → hand). ${k('Shift')} snaps the angle.</li>
<li><b>Bind layer</b>: select a layer (say, the forearm drawing), then click the bone it should follow. Bound bones turn green. Click again to unbind.</li>
<li><b>Pose</b>: drag a bone’s tip and the chain above it bends to reach (inverse kinematics). ${k('Alt')}-drag, or drag the middle of a bone, turns just that one bone. Drag the first bone’s joint to move the whole rig.</li></ol>
<p>With the timeline open, every pose is stored in its frame. Tweens between two poses swing the limbs along arcs, not straight lines. <b>Reset pose</b> puts every bone back where you drew it. The rig is saved in your project, and undo brings bones and drawings back together.</p>
<p><b>Adjusting a part:</b> move or rotate a bound layer with the Move tool and it stays attached in its new spot. You can paint on rigged parts at any pose.</p>`,
 try:[['Open the example rig',()=>window.SupRig&&window.SupRig.example()],['Pick the Bone rig tool',tool('bone')]],see:['anim-puppet','anim-tween']},
{id:'anim-puppet',cat:'anim',title:'Puppet warp',keys:'puppet warp pin bend deform mesh rubber a',
 body:`<p>Bend any drawing like rubber with pushpins. Press ${k('A')} for <b>Puppet warp</b> and select a layer.</p>
<ul><li>Click to place pins: at joints, ends, anything that should stay put. Add a few.</li>
<li>Drag a pin and the picture bends smoothly around the others. ${k('Alt')}-click removes a pin.</li>
<li><b>Detail</b> sets how fine the mesh is; <b>Show mesh</b> draws it.</li>
<li><b>Bake</b> makes the bend permanent; <b>Remove pins</b> restores the original.</li></ul>
<p>Pin positions are recorded per frame, and tweens move them smoothly, so a tail can wag or a flag can wave. Painting on a puppet layer bakes it first.</p>`,
 try:[['Pick Puppet warp',tool('puppet')]],see:['anim-rig']},
{id:'anim-camera',cat:'anim',title:'Camera: pan, zoom and roll',keys:'camera pan zoom roll shot push in shake frame view',
 body:`<p>Open the timeline’s <b>Camera</b> tab and tick <b>Use camera</b>. An orange frame shows the shot on the canvas.</p>
<ul><li>Drag the frame’s edge to pan, its corner knob to zoom, the top knob to roll (${k('Shift')} snaps to 15°). Or type values in the tab.</li>
<li>Each frame keeps its own shot; tweens move the camera too. <b>Use in all frames</b> copies the shot.</li>
<li><b>Shake</b> adds handheld wobble; <b>Slow push-in</b> zooms in gently from first frame to last.</li></ul>
<p>The preview, thumbnails and every export look through the camera.</p>
<p><b>In the layer timeline</b> press <b>Add › Camera</b>. Drag the frame on the page, go to another time and drag it again: the camera travels there. The star button beside it has ready-made moves such as slow zoom, pan and shake.</p>`,see:['anim-tween','anim-export']},
{id:'anim-path',cat:'anim',title:'Motion paths',keys:'motion path follow curve route trajectory orient',
 body:`<p>In the <b>Tween</b> tab, tick <b>Show path on canvas</b> to see the selected layer’s route through the frames. Drag any dot to move the layer in that frame.</p>
<p>To make something follow a curve: select the layer, set <b>Over N frames</b>, press <b>Draw path to follow</b>, and drag on the canvas. The layer travels along it at an even speed, starting at the current frame. Tick <b>Turn along path</b> to make it face the way it’s going. ${k('Esc')} cancels drawing.</p>`,see:['anim-tween']},
{id:'anim-dope',cat:'anim',title:'Dope sheet',keys:'dope sheet exposure sheet grid layers frames x sheet',
 body:`<p>Press <b>Dope sheet</b> in the timeline bar to swap the frame strip for a grid: layers down the side, frames across the top.</p>
<ul><li>A shaded cell means the layer is visible in that frame; a dot marks a frame where the layer changes.</li>
<li>Click a cell to show or hide that layer in that frame. Click a frame number to jump to it, or a layer name to select it.</li></ul>`,see:['anim-basics']},
{id:'anim-lips',cat:'anim',title:'Lip sync',keys:'lip sync mouth talk speech voice phoneme dialogue',
 body:`<ol><li>Draw your mouth shapes on separate layers and put them in one folder, ordered from <b>closed</b> (bottom) to <b>wide open</b> (top).</li>
<li>Add the voice track in the timeline’s <b>Export</b> tab (<b>Add sound…</b>).</li>
<li>In the <b>Lip sync</b> tab pick the folder and frame rate, then press <b>Sync to sound</b>. Supreme adds enough frames for the whole clip and picks a mouth per frame from how loud the voice is.</li></ol>
<p>Raise <b>Gate</b> if background noise opens the mouth. Click any frame’s slot on the waveform to cycle its mouth shape by hand.</p>`,see:['anim-sound']},
{id:'symbols',cat:'anim',title:'Symbols (linked copies)',keys:'symbol instance reuse linked copy library f8 clone',
 body:`<p>Turn a drawing into a symbol with <b>Layer › Convert to symbol</b> (${k('F8')}), then place as many copies as you like from <b>Layer › Symbols…</b>.</p>
<p>Copies share one drawing: paint on any of them and they all update. Each copy keeps its own position, rotation, opacity and frames, which makes symbols ideal for crowds, repeated props and walk cycles. Duplicating an instance makes another linked copy. <b>Layer › Break symbol link</b> turns a copy back into an ordinary layer.</p>`,
 try:[['Open the Symbols library',menu(['Layer','Symbols…'])]],see:['layers-basics']},
{id:'anim-export',cat:'anim',title:'Exporting an animation',keys:'export gif video mp4 webm sprite sheet html5 web',
 body:`<p>In the layer timeline press <b>Export</b>, in the frame timeline open its <b>Export</b> tab. Choose a size, then:</p>
<ul><li><b>GIF</b> — loops everywhere and keeps transparency.</li><li><b>Video</b> — MP4 where your browser supports it (otherwise WebM), with sound.</li>
<li><b>Sprite sheet</b> — every frame in one PNG grid, for games.</li><li><b>HTML5</b> — a single web page that plays the animation (and sound) in any browser.</li></ul>
<p>Frames to layers bakes each frame into its own layer; Frames from layers does the reverse.</p>`,see:['anim-sound','save-export']},

/* ---------------- Ask Claude ---------------- */
{id:'ask-claude',cat:'claude',ai:1,title:'Ask Claude to make an edit',keys:'ai claude ask describe plain words automatic assistant',
 body:`<p>Click <b>Ask Claude</b> in the top bar and describe what you want — “make the colors warmer”, “add a soft vignette”, “put SUMMER in big white letters at the bottom”. Claude writes the steps for this editor and runs them.</p>
<ul><li>The whole edit is <b>one undo step</b> — ${k('Ctrl+Z')} takes it all back, or use the Undo button under the answer.</li>
<li>Open <b>What ran</b> to see exactly what it did. <b>Try another way</b> undoes it and asks again.</li>
<li>With <b>Let Claude see the image</b> ticked, a small copy of the canvas is sent so it knows what’s where.</li></ul>
<p class="hp-note">Ask Claude uses your own Claude account and asks your permission the first time. It works with the editor’s adjustments, filters, selections, layers and text — it can’t paint new content or generate pictures.</p>`,
 try:[['Open Ask Claude',()=>{try{window.SupAI.open()}catch(e){}}]],see:['scripts']},
{id:'actions',cat:'claude',title:'Actions: record steps and play them again',keys:'actions action record recorder macro repeat automate batch many pictures steps playback droplet',
 body:`<p>An action remembers what you do and does it again on any other picture. Open the <b>Actions</b> tab at the right side (the round play button) or choose <b>File › Actions…</b>.</p>
<ol><li>Click ${ico('plus')} for a new action. A red dot shows that it is recording.</li><li>Work as usual: filters, adjustments, layers, text, selections, cropping, sizes, and nearly every command of the Edit, Image, Layer, Select, Adjust and Filter menus are remembered.</li><li>Click <b>Stop</b>.</li></ol>
<p>Pick an action and click ${ico('play')} to play it. One <b>Undo</b> per step takes it back.</p>
<ul><li>Open an action with its arrow to see the steps. The check box skips a step, the sliders button changes its settings, and dragging changes the order.</li>
<li>Right-click a step to play only that one, to play from there, or to put in a <b>Fit Picture</b> step or a message.</li>
<li><b>Use on Many Pictures…</b> in the panel’s menu runs an action on a whole set of files and downloads them together.</li>
<li>Actions can be saved to a file and opened on another computer.</li></ul>
<p>Brush strokes are listed but not repeated, because they belong to one picture.</p>`,
 try:[['Show Actions',()=>window.SupActions&&window.SupActions.show()]],see:['scripts','live-filters']},
{id:'scripts',cat:'claude',title:'Scripts',keys:'script automation extendscript javascript batch',
 body:`<p><b>File › Scripts…</b> runs Photoshop-style JavaScript: rename, hide, move, rotate and duplicate layers, add text, and more. A whole script is one undo step. Open <i>API cheat sheet</i> in that window for the full list, or load one of the examples.</p>`,
 try:[['Scripts…',menu(['File','Scripts…'])]],see:['ask-claude']},

/* ---------------- workspace ---------------- */
{id:'customize',cat:'work',title:'Customize the look and layout',keys:'customize theme accent scale font corners layout left right top bottom hide tools tabs',
 body:`<p>Click <b>Customize</b> in the top bar (or View › Customize…). Changes apply as you make them and are saved in this browser.</p>
<ul><li><b>Look:</b> six themes, accent and selection colors, interface scale (70–160%), font and corner roundness.</li>
<li><b>Layout:</b> side panel on the left or right, tool bar on the top or bottom, sizes, and which bars are shown.</li>
<li><b>Panels / Tools:</b> reorder or hide side-panel tabs and tools.</li><li><b>Canvas:</b> background, dot grid, shadow and transparency checkerboard.</li>
<li><b>Import / export:</b> copy your setup to another browser, or reset everything.</li></ul>`,
 try:[['Open Customize',()=>{try{window.SupCustom.open()}catch(e){}}]],see:['resize','palette']},
{id:'resize',cat:'work',title:'Resize and rearrange panels',keys:'resize drag panel width timeline height dialog hide sidebar tab',
 body:`<ul><li>Drag the edge of the side panel to make it wider or narrower; drag the top edge of the timeline to make it taller. Double-click either edge to reset.</li>
<li>Dialogs, the transform panel and the Customize window<span data-ai> and Ask Claude</span> resize from their bottom-right corner and move by their title.</li>
<li>${k('Tab')} hides all panels; ${k('\\')} hides just the side panel.</li></ul>`,see:['customize']},
{id:'modifiers',cat:'work',title:'Modifier stack (non-destructive effects)',keys:'modifier stack non-destructive shadow drop long shadow extrude 3d outline glow blur motion mirror repeat array tint pixelate wave posterize grain fade soften apply bake',
 body:`<p>Open the <b>Inspector</b> panel and choose <b>Modifiers</b>. Use <b>+ Add modifier</b> to stack effects on the active layer: drop shadow, long shadow, 3D extrude, outline, glow, blur, motion blur, mirror, repeat, colour adjust, tint, pixelate, wave, posterize, grain, fade out and soften edges.</p>
<ul><li>Modifiers never change your pixels. Tick one off to hide it, drag its sliders any time, or reorder with the arrows. The top one runs first.</li>
<li>Keep painting the layer and every modifier follows along.</li>
<li><b>Copy</b> / <b>Paste</b> moves a whole stack to another layer; <b>Apply</b> bakes it into the pixels.</li></ul>`,
 try:[['Open the modifier stack',()=>{const b=document.querySelector('#sideTabsEl button[data-pane="inspectorPaneEl"]');b&&b.click();setTimeout(()=>{const t=document.querySelector('#inspectorEl [data-itab=modifiers]');t&&t.click()},60)}]],see:['plugins','filters']},
{id:'plugins',cat:'work',title:'Plugins',keys:'plugin plugins plug-in add-on addon extension module modules install add remove switch off safe js file qr code barcode chart calendar frame lightning jigsaw puzzle confetti maze fractal pixel sort string art watermark tga qoi',
 body:`<p><b>Plugins › Browse Plugins…</b> has 25 of them ready for you: QR codes, charts, calendars, photo frames, lightning, a jigsaw puzzle, a confetti brush and more. Press <b>Add</b>. From then on it is in the <b>Plugins</b> menu.</p>
<ul><li><b>Filters</b> can be changed later: they are listed under their layer.</li>
<li><b>Generators</b> draw on a layer of their own. Double-click its picture in the Layers panel to change it.</li>
<li><b>Tools</b> share one button in the toolbar. Hover over it to see all of them.</li>
<li><b>Panels</b> stay open beside your page. <b>File formats</b> work with File › Open, and you save them from the Plugins menu.</li></ul>
<h3>From somebody else</h3><p>Drop the <b>.js</b> file onto the page, or choose <b>Plugins › Install from a File…</b> A newer version takes the place of the old one.</p>
<h3>Are they safe?</h3><p>Yes. Every plugin runs in a closed room of its own: it can’t reach the internet, your files or other plugins, and it can only do something while you use it. If one hangs, you can stop it.</p>
<h3>Don’t need one any more?</h3><p>Open <b>Plugins › Browse Plugins…</b>, choose <b>My plugins</b>, click its picture, and switch it off or remove it. Your pictures stay as they are. Only filters that can still be changed need their plugin: without it they rest until it is back.</p>`,
 try:[['Browse Plugins…',()=>window.SupPlugUI.open()]],see:['make-plugins','live-filters','workspaces']},
{id:'make-plugins',cat:'work',title:'How to make a plugin',keys:'make write create own plugin program code javascript shader glsl api filter generator command panel tool format maker example tutorial developer share',
 body:`<p>A plugin is one small file with a few lines of JavaScript. The <b>Plugin Maker</b> shows what your code does while you type, on your own picture.</p>
<ol><li>Choose <b>Plugins › Make a Plugin…</b></li><li>Press <b>Examples</b> and take one that is close to your idea.</li><li>Change numbers and names, and watch the preview.</li><li>Press <b>Add to my plugins</b>. It is in the menu now.</li></ol>
<p>The guide <b>Plugins › How to Make a Plugin</b> explains everything step by step, with ten examples to try.</p>
<ul><li><b>Something is wrong?</b> The line with the mistake turns red, and the message below it says why.</li><li><b>Save as a file…</b> gives you a <b>.js</b> file for your friends.</li>
<li data-ai><b>Ask Claude to write it</b>: say what the plugin should do, and Claude writes the code. This works when the editor is open in the Claude app.</li></ul>`,
 try:[['Open the guide',()=>window.SupPlugUI.guide('start')],['Open the Plugin Maker',()=>window.SupPlugUI.maker()]],see:['plugins','actions']},
{id:'workspaces',cat:'work',title:'Workspaces',keys:'workspace layout panels painting photo animation vector 3d essentials save',
 body:`<p>The <b>Workspace</b> picker at the top right (also in <b>View › Workspace</b>) switches the whole layout for a kind of work: <b>Essentials</b>, <b>Painting</b> (brush + colour panel), <b>Photo</b> (adjustments + rulers), <b>Animation</b> (timeline open), <b>Vector</b> (Pen shapes + rulers) and <b>3D</b> (opens the 3D Studio).</p>
<p>Arrange things how you like, then choose <b>Save current…</b> to keep it as your own workspace.</p>`,see:['customize']},
{id:'tabs',cat:'work',title:'Document tabs',keys:'tabs documents multiple open switch new tab close',
 body:`<p>Work on several images at once. Press <b>+</b> on the tab strip or choose <b>File › New tab</b> (${k('Alt+Shift+N')}). Click a tab to switch; each keeps its own layers, undo history, animation, rig and selection. ${k('Ctrl+Alt+←/→')} steps through tabs. <b>×</b> or <b>File › Close tab</b> closes one.</p><p>Opening a project, a Photoshop file or an autosave, or making a new document, uses a new tab when there is work in the current one.</p>`,see:['new-open']},
{id:'shortcuts-custom',cat:'work',title:'Custom keyboard shortcuts',keys:'keyboard shortcut custom bind hotkey keys remap',
 body:`<p><b>Edit › Keyboard shortcuts…</b> (${k('Alt+Shift+K')}) lists every menu command and tool. Click a shortcut, press the keys you want, and it’s set. Your keys take priority over the built-in ones and show in the menus. The arrow button restores the default; <b>Reset all</b> clears them. Shortcuts are saved in this browser.</p>`,see:['palette']},
{id:'themes',cat:'work',title:'Light and dark themes',keys:'light theme dark mode paper bright white',
 body:`<p>Open <b>View › Customize…</b> → <b>Look</b> and pick a theme. <b>Light</b> and <b>Paper</b> are bright themes; Graphite, Midnight, Carbon, Mocha, Forest and Slate are dark. Your accent colour and canvas background still apply.</p>`,see:['customize']},
{id:'desktop',cat:'work',title:'Install as a desktop app',keys:'desktop app install mac windows linux window icon offline',
 body:`<p>Open this page in the <span data-ai>Claude </span>desktop app and choose <b>File › Install desktop app…</b>. Supreme then gets its own window and icon. In a regular browser tab the menu explains how.</p>`},
{id:'prefs',cat:'work',title:'Preferences',keys:'preferences settings language zoom speed autosave history memory',
 body:`<p><b>Edit › Preferences…</b> holds behavior settings: language, tooltips, zoom speed and which key zooms with the wheel, default brush and smoothing, history length and memory, autosave, export defaults and new-document size.</p>`,
 try:[['Preferences…',menu(['Edit','Preferences…'])]],see:['customize']},

/* ---------------- files ---------------- */
{id:'save-export',cat:'files',title:'Saving and exporting',keys:'save export png jpeg webp file size quality project download copy clipboard',
 body:`<h3>Save your project</h3><p><b>Save</b> (${k('Ctrl+S')}) downloads a <code>.supreme.json</code> project file that keeps everything: layers, masks, animation and sound. Open it again with <b>File › Open project…</b>.</p>
<h3>Export a picture</h3><ol><li>Press <b>Export</b> (${k('Ctrl+E')}).</li><li>Pick PNG, WebP or JPEG, the quality and the scale.</li>
<li>The preview shows the real exported file — switch to <b>100%</b> to check for compression artifacts — and the bars compare the file size of each format.</li><li>Press <b>Download</b>, or <b>Copy</b> to put it on the clipboard.</li></ol>
<p class="hp-note">Your browser asks you to confirm each download.</p>`,
 try:[['Export…',menu(['File','Export…'])]],see:['export-layers','pdf','psd','anim-export']},
{id:'export-layers',cat:'files',title:'Export layers to files',keys:'export layers separate files png sprite sheet sprites atlas game assets json zip each layer slices',
 body:`<p><b>File › Export Layers to Files…</b> saves every layer as a picture of its own. For only some layers, select them in the Layers panel, right-click and choose <b>Export to Files…</b>.</p>
<ul><li>Layers clipped to another layer are saved together with it. Folders become folders in the zip file, or choose <b>Each folder as one picture</b>.</li>
<li><b>Cut off empty edges</b> makes each file as small as what is on the layer. Without it every file has the size of the page, so they line up on top of each other.</li>
<li><b>One sprite sheet with a list</b> packs everything into one picture for games. The list (JSON) says where each piece is, in the form that Phaser, PixiJS and other game engines read.</li>
<li><b>Add a list with the positions</b> writes the place, size, opacity and blend mode of each layer to a small text file.</li></ul>`,
 try:[['Export Layers…',menu(['File','Export Layers to Files…'])]],see:['save-export','pdf']},
{id:'pdf',cat:'files',title:'Export a PDF',keys:'pdf print pages book comic manga paper a4 letter margin right to left multi page document',
 body:`<p><b>File › Export PDF…</b> makes a PDF from this picture, from all open documents, from the folders and layers (one page each) or from the frames of an animation.</p>
<ul><li>Drag the small pages to change their order, or untick the ones to leave out.</li>
<li><b>Paper</b>: the size of the picture at its resolution, or a paper size such as A4 or Letter with a margin. Pages turn sideways by themselves for wide pictures.</li>
<li><b>Pictures</b>: JPEG gives small files. Lossless keeps every pixel exact and stores black-and-white pages in very little space, which suits inked comics.</li>
<li><b>Reads from right to left</b> tells PDF readers to show double pages in manga order.</li></ul>`,
 try:[['Export PDF…',menu(['File','Export PDF…'])]],see:['save-export','export-layers']},
{id:'psd',cat:'files',title:'Photoshop files (PSD)',keys:'psd photoshop open save import export compatibility',
 body:`<p><b>File › Open PSD…</b> (or drag a <code>.psd</code> in) opens it as a new document. <b>File › Save as PSD…</b> saves a layered file Photoshop can open.</p>
<p><b>Kept both ways, still editable:</b> layers and positions, folders and their blend modes, visibility, opacity and fill, blend modes, layer masks with density and feather, clipping masks, color labels, layer effects, adjustment layers and solid color layers.</p>
<p><b>Text</b> from Photoshop looks the way Photoshop drew it and becomes editable when you double-click it. When you save, text goes into the file as its picture.</p>
<p><b>Good to know:</b> smart objects arrive as pixels, and Photoshop’s Color Lookup and a few newer adjustments are skipped (you’re told which). PSD support needs an internet connection the first time, to load its reader.</p>`,
 try:[['Open PSD…',menu(['File','Open PSD…'])],['Save as PSD…',menu(['File','Save as PSD…'])]],see:['save-export']},

/* ---------------- troubleshooting ---------------- */
{id:'faq-download',cat:'faq',title:'Nothing happens when I export or save',keys:'download not working save export nothing blocked confirm',
 body:`<p>Downloads from this page go through a confirmation from your browser or from the app this page is open in. Look for the prompt and accept it. If you decline by mistake, just press Download again. In the Android app, open the page in a browser to save files.</p>`,see:['save-export']},
{id:'faq-claude',cat:'faq',ai:1,title:'Ask Claude says it isn’t available',keys:'claude not available not allowed permission ask claude error',
 body:`<p>Ask Claude works when the editor is open inside Claude. The first time, you’re asked to allow it; if you declined, reload the page and allow it next time. If it says you’ve reached a limit, wait a little and try again.</p>`,see:['ask-claude']},
{id:'faq-slow',cat:'faq',title:'Painting feels slow',keys:'slow lag performance laggy speed memory large',
 body:`<ul><li>Very large documents (over about 4000 px) are slower — Image › Resize image… helps.</li>
<li>Painting is fastest when the layers above the one you paint on use the Normal blend mode and no clipping masks are in use.</li>
<li>Close the timeline while you paint if you have many frames.</li><li>Lower History length in Edit › Preferences if memory is tight.</li></ul>`,see:['prefs']},
{id:'faq-lost',cat:'faq',title:'I lost my work',keys:'lost recover crash closed autosave restore 3d scene reload graphics crashed empty blank',
 body:`<p>When the page is loaded again in the same browser tab, everything that was open opens again by itself.</p>
<p>If you closed it: open <b>File › Autosaves…</b>. Supreme keeps snapshots of your project in this browser while you work. Pick one and press Restore: it opens in a tab of its own, so nothing you have open is replaced. The last projects are also on the <b>start screen</b>.</p>
<p><b>A 3D scene</b> you were working on is kept as well. Open 3D Studio and press <b>Bring it back</b> at the top of the picture.</p>
<p><b>“The graphics of this computer crashed”</b>: this comes from the graphics driver, often when a scene is too heavy for it. The browser then empties every picture on the page. Press <b>Bring everything back</b>: your work is saved a few seconds after every change.</p>`,
 try:[['Autosaves…',menu(['File','Autosaves…'])]],see:['history','start-screen','faq-no3d']},
{id:'faq-no3d',cat:'faq',title:'3D Studio doesn’t open or the view goes black',keys:'3d not working black screen view graphics webgl acceleration driver crash lost',
 body:`<ul><li><b>“3D can’t start here right now”</b>: the browser gives the page no 3D graphics. Load the page again. If that doesn’t help, in Chrome or Edge open Settings, then System, turn on <b>Use graphics acceleration when available</b> and restart the browser.</li>
<li><b>“The 3D view lost its graphics”</b>: it usually comes back by itself after a moment. If not, press <b>Start the view again</b>. The scene itself is not affected.</li>
<li>If it happens often: update the driver of your graphics card, close other tabs with 3D or video, and use fewer or simpler things in the scene.</li></ul>`,
 try:[['Open 3D Studio',()=>window.Sup3D&&window.Sup3D.open()]],see:['faq-lost','faq-slow','3d-studio']},
{id:'faq-camera',cat:'faq',title:'The camera or microphone doesn’t work',keys:'camera microphone webcam record voice permission allow blocked not allowed',
 body:`<ul><li>The first time, you are asked whether this page may use it. After your yes the page loads again. That is normal: your work is put away first and comes back by itself. Then press the button once more.</li>
<li>Your browser may ask a second time. Choose <b>Allow</b>.</li>
<li>If the button is missing, this place doesn’t give pages a camera or microphone at all (the phone app, for example). Film or record with your phone and choose the file instead.</li>
<li>“In use by another program”: close other apps that use the camera, such as a video call.</li></ul>`,see:['3d-copy','anim-sound']},
];

/* ---------------- keyboard shortcut reference (searchable) ---------------- */
const KEYS=[
 ['General',[['Ctrl+K','Command palette'],['F1','Help'],['Ctrl+Z','Undo'],['Ctrl+Shift+Z / Ctrl+Y','Redo'],['Ctrl+N','New document'],['Ctrl+O','Open image'],['Ctrl+S','Save project'],['Ctrl+E','Export'],['Tab','Hide all panels'],['\\','Hide side panel'],['Esc','Cancel / close']]],
 ['Tools',[['V','Move'],['M','Rect select'],['L','Lasso'],['W','Magic wand'],['C','Crop'],['B','Brush (right-drag erases)'],['E','Eraser'],['G','Paint bucket / gradient'],['T','Text'],['U','Shape'],['O','Dodge / Burn / Sponge'],['P','Pen'],['K','Frame / BG eraser'],['I','Eyedropper'],['S','Clone stamp (Alt-click = source)'],['J','Spot healing'],['R','Blur'],['N','Smudge'],['H','Hand (or hold Space)'],['Z','Zoom'],['Y','Rotate layer'],['F','Free transform']]],
 ['Painting & color',[['[ / ]','Brush size'],['Shift+[ / Shift+]','Brush hardness'],['Alt+Backspace','Fill with the foreground color'],['Ctrl+Backspace','Fill with the background color'],['X','Swap colors'],['D','Black and white'],['Ctrl+V on canvas','Paste a color code as brush color']]],
 ['Layers & selections',[['Ctrl+G','Group into folder'],['Alt+Ctrl+G','Clipping mask'],['Ctrl+M','Merge down'],['Ctrl+J','Layer via copy'],['Ctrl+Shift+V','Paste onto this layer'],['Alt+Shift+Ctrl+V','Paste into the selection'],['Ctrl+Shift+N','New layer'],['F2','Rename layer'],['Ctrl+[ / Ctrl+]','Move layer down or up'],['Ctrl+Shift+[ / Ctrl+Shift+]','To the bottom or top'],['Ctrl+A','Select all'],['Ctrl+D','Deselect'],['Ctrl+Shift+D','Reselect'],['Ctrl+Shift+C','Copy merged'],['Ctrl+L','Levels'],['Ctrl+U','Hue/Saturation'],['Ctrl+B','Color Balance'],['Ctrl+Shift+I','Invert selection'],['Ctrl+I','Invert colors'],['Arrows','Nudge layer (Shift = 10 px)'],['Enter','Commit transform']]],
 ['Animation',[['F6','New frame'],['F7','New drawing frame'],[', / .','Previous / next frame'],['Space','Play / pause (timeline focused)'],['← / →','Step frames (timeline focused)'],['Home / End','First / last frame']]],
 ['Numbers',[['Drag a label','Scrub the value (Shift = fine)'],['↑ / ↓','One step up or down in a number box (Shift = ten)'],['Type 100+25*2','Math in any number box'],['Enter','OK in a dialog']]],
];
for(const a of A)if(/^3d/.test(a.id))a.cat='3d';
function keysHTML(q){
  q=(q||'').toLowerCase();
  const K=window.SupKeyset,ps=K&&K.on,all=(ps?[['Photoshop keys (switched on)',K.LIST.concat(Object.entries(K.PS).filter(([a,b])=>K.key(b)===a&&a.length>1).map(([a,b])=>[a,b.split(' › ').pop().replace(/…$/,'')]))]]:[]).concat(K?[['Choosing layers',K.LAYER]]:[]).concat(ps?KEYS.map(([g,l])=>[g,l.filter(([a])=>!a.split(' / ').some(x=>K.taken(x))&&!(g==='Tools'&&/^[RYQAN]$/.test(a)))]):KEYS);
  return all.map(([g,list])=>{const rows=list.filter(([a,b])=>!q||(a+' '+b).toLowerCase().includes(q));
    return rows.length?`<h3>${esc(g)}</h3><table class="hp-keys">${rows.map(([a,b])=>`<tr><td>${a.split(' / ').map(x=>/^(Drag|Type|Arrows)/.test(x)?esc(x):k(x)).join(' / ')}</td><td>${esc(b)}</td></tr>`).join('')}</table>`:''}).join('')||'<p>No shortcut matches.</p>';
}
A.push({id:'shortcuts',cat:'keys',title:'Keyboard shortcuts',keys:'keys keyboard shortcuts hotkeys',body:null,see:['palette','customize']});

/* ---------------- what's new ---------------- */
A.unshift({id:'whats-new',cat:'start',title:'What’s new',keys:'new features changelog updates',
 body:`<ul><li><b>Why does it do that?</b> A new part of the help, in branches: what surprises people, why it happens, and how to really do it. <b>Check my picture</b> finds what is in the way right now. Click the name of a command in any article, and it shows you where it is. <a data-go="why">See the questions</a></li>
<li><b>Reference images</b>: pictures to look at beside the canvas, floating, or laid over it to trace. <a data-go="refs">Learn more</a></li>
<li><b>Paste onto the same layer</b> or into a selected area, with <b>Edit › Paste Special</b>. An empty frame takes a pasted picture, too. <a data-go="w-paste-layer">Learn more</a></li>
<li><b>The Paint bucket sees all layers</b>: with <b>All Layers</b> on, it stops at lines that are on another layer. <a data-go="w-col-bucket">Learn more</a></li>
<li><b>Selecting is smoother</b>: right after you select something you can copy, cut, delete or take any tool. Drags reach the edge of the picture, another tool keeps what you moved, and menus always fit into the window.</li>
<li><b>Nothing gets lost</b>: load the page again and everything opens where it was, even after a crash of the computer’s graphics. <a data-go="faq-lost">Learn more</a></li>
<li data-ai><b>Copy a move</b>: film yourself or take a video, and a 3D character does the same. <a data-go="3d-copy">Learn more</a></li>
<li data-ai><b>Describe it</b>: type what you want and Claude builds it in the 3D scene, from parts you can change. <a data-go="3d-describe">Learn more</a></li>
<li><b>Character maker</b>, <b>moves</b> to pick and chain, and <b>characters that talk</b>. <a data-go="3d-maker">Maker</a> · <a data-go="3d-moves">Moves</a> · <a data-go="3d-talk">Talking</a></li>
<li><b>Hundreds of ready-made models, 22 whole scenes and 46 real materials.</b> <a data-go="3d-models">Learn more</a></li>
<li><b>A new timeline</b> with a track for every layer, one-click motions, animated text, video clips, scenes with transitions and many sounds. <a data-go="anim-tracks">Timeline</a> · <a data-go="anim-motions">Motions</a> · <a data-go="anim-video">Video</a> · <a data-go="anim-scenes">Scenes</a></li>
<li><b>Films in 3D</b> with camera cuts, sound and motion blur. <a data-go="3d-film">Learn more</a></li>
<li><b>A start screen</b> with your last projects and designs to begin with. <a data-go="start-screen">Learn more</a></li>
<li><b>Cloth, hair and particles</b> in 3D Studio: flags and tablecloths that fold and blow, fur and hair you comb, fire, snow, smoke and explosions. <a data-go="3d-cloth">Cloth</a> · <a data-go="3d-hair">Hair</a> · <a data-go="3d-particles">Particles</a></li>
<li><b>Sharp pixels</b> when you zoom in, a pixel grid from 600% on, zoom up to 3200%, and outlines and handles that keep one size. <a data-go="welcome">Learn more</a></li>
<li><b>Animation curves and constraints</b> in 3D Studio: bounces, loops, paths to follow, objects that look at or hold on to each other. <a data-go="3d-curves">Curves</a> · <a data-go="3d-rules">Constraints</a></li>
<li><b>High-quality render</b> in 3D Studio, with real reflections, glass and soft shadows, and <b>your own HDRI</b> or a sky with a time of day as light. <a data-go="3d-render">Render</a> · <a data-go="3d-light">Light</a></li>
<li><b>Face shapes and weight painting</b> for 3D characters: expressions with a slider each, and a brush for what each bone moves. <a data-go="3d-shapes">Shapes</a> · <a data-go="3d-weights">Weights</a></li>
<li><b>Paint on 3D models</b> with color, roughness, metal, glow and height, and a layout editor to unfold them. <a data-go="3d-paint">Painting</a> · <a data-go="3d-layout">Layout</a></li>
<li><b>Export layers and PDF</b> — every layer as its own file, a sprite sheet for games, or a PDF with several pages. <a data-go="export-layers">Layers</a> · <a data-go="pdf">PDF</a></li>
<li><b>Actions</b> — record your steps once and play them on any picture, or on a hundred files at a time. <a data-go="actions">Learn more</a></li>
<li><b>Warp Text</b> — bend text, put it on a circle or a line, and comic sound effects in one click. <a data-go="warp-text">Learn more</a></li>
<li><b>Select and Mask</b> — clean cutouts of hair and fur. <a data-go="select-mask">Learn more</a></li>
<li><b>Healing brush and Patch</b> — repairs that blend into the picture. <a data-go="heal">Learn more</a></li>
<li><b>Filters you can edit later</b> and more than twenty new ones, such as lens blur, twirl, clouds, lens flare and color halftone. <a data-go="live-filters">Learn more</a></li>
<li><b>Layers panel rebuilt</b> — drag to reorder, masks with their own picture, right-click for everything, color labels, search. <a data-go="layers-basics">Learn more</a></li>
<li><b>Adjustment and fill layers</b> you can go back to at any time. <a data-go="adjust-layers">Learn more</a></li>
<li><b>Type on the page</b> — several lines, text boxes, mixed fonts and colors. <a data-go="text">Learn more</a></li>
<li><b>Crop</b> with handles, shapes and straightening, and <b>Edit › Fill…</b> and <b>Stroke…</b>. <a data-go="transform">Learn more</a></li>
<li><b>Smart containers</b> hold any layers; their contents open in their own tab. <a data-go="smart">Learn more</a></li>
<li><b>Brush settings</b>, tips from Photoshop brush files, and PSD files that keep effects and adjustments. <a data-go="psd">Learn more</a></li>
<li><b>Photoshop-style tool families</b> — hover any tool for its related tools (Shift+shortcut cycles them): elliptical, single row/column marquees, polygonal lasso, smarter Object selection (hover shows what it will pick), Quick selection, Frame (K), Color sampler, Ruler (measure + straighten), Note and Count.</li>
<li><b>New gradient tool</b> — drag, then keep editing on the canvas: move either end, slide the diamond midpoint, pick Linear / Radial / Angle / Reflected / Diamond, and edit stops in the Gradient Editor. Enter applies, Esc cancels.</li>
<li><b>Contextual task bar</b> under the canvas (Deselect, invert, feather, mask, fill, crop…), <b>right-click popups</b> per tool (brush picker, selection menu, gradient presets, layers under the pointer) with a ⚙ to choose what they show.</li>
<li><b>Panels</b>: right-click a panel tab (or the ≡ button) to float it as its own window, close it, or clear it. New <b>Swatches</b>, <b>Properties</b> and <b>Files</b> panels.</li>
<li><b>New Document</b> window with Recent, Saved, Photo, Print, Art &amp; Illustration, Web, Mobile, Film &amp; Video presets, units, colour mode, profile and pixel aspect ratio; <b>Image › Mode</b>.</li>
<li><b>Grid, guides &amp; analysis</b> — View › Grid (Ctrl+'), Guides › New Guide Layout…, lock/clear guides, snap to grid; <b>Image › Analysis › Analyze Guides, Rulers & Data…</b> checks guides, rulers, samplers, counts and layer alignment and can fix problems. <b>Edit › Toolbar…</b> customizes the toolbar.</li>
<li><b>Layout presets</b> — Comics, Illustration, Retouch, Color grading, Pixel art, Web & UI workspaces, plus Left-handed, Tool bar on top, Focus, Small/Big screen layouts in the Workspace menu.</li>
<li data-ai><b>Ask Claude</b> — describe an edit in words. <a data-go="ask-claude">Learn more</a></li>
<li><b>Command palette</b> — ${k('Ctrl+K')} finds anything. <a data-go="palette">Learn more</a></li>
<li><b>Photoshop files</b> — open and save layered PSDs. <a data-go="psd">Learn more</a></li>
<li><b>Spot healing, symmetry and brush presets.</b> <a data-go="heal">Healing</a> · <a data-go="symmetry">Symmetry</a> · <a data-go="brush-presets">Presets</a></li>
<li><b>Animation</b> — drawing frames, on-canvas onion skin, more easing, playback speed, sound and HTML5 export. <a data-go="anim-draw">Learn more</a></li>
<li><b>Clipping masks</b>, <b>before / after view</b>, <b>pasting color codes</b>, <b>image palettes</b> and a smarter <b>Export</b> dialog.</li>
<li><b>Customize</b> the theme, layout and tools; panels resize. <a data-go="customize">Learn more</a></li></ul>`,see:['welcome']});

/* ---------------- window ---------------- */
for(const a of A)if(!a.body&&a.html)a.body=a.html; // (some articles carry their text under another name)
let el=null,cur='home',q='',hist=[];
const BR=Object.create(null),openBr=new Set(); // topics with branches: topic → [[id, name, icon, color]]
function build(){
  const st=document.createElement('style');
  st.textContent=`
#helpWin{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(920px,94vw);height:min(640px,88vh);min-width:320px;min-height:300px;max-width:98vw;max-height:96vh;z-index:470;display:grid;grid-template-columns:240px minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);background:var(--menu,#1d1d22);color:var(--txt,#e6e6ec);border:1px solid var(--line2,#33333c);box-shadow:0 40px 120px #000,0 0 0 1px #000;resize:both;overflow:hidden;font:13px/1.55 var(--ui-font,Inter,system-ui,sans-serif);border-radius:var(--rad,0)}
#helpWin[hidden]{display:none}
#helpWin .hp-top{grid-column:1/-1;display:flex;align-items:center;gap:10px;padding:10px 10px 10px 16px;border-bottom:1px solid var(--line,#26262d);cursor:move;-webkit-user-select:none;user-select:none;touch-action:none}
#helpWin .hp-top h2{margin:0;font-size:14px;font-weight:700;display:flex;align-items:center;gap:8px;white-space:nowrap}
#helpWin .hp-top h2 .ic{width:17px;height:17px;color:var(--hi,#ff8a2b)}
#helpWin .hp-search{flex:1;max-width:420px;margin-left:auto;display:flex;align-items:center;gap:8px;background:var(--well,#0d0d10);border:1px solid var(--line2,#33333c);padding:0 10px;cursor:text}
#helpWin .hp-search .ic{width:15px;height:15px;color:var(--dim)}
#helpWin .hp-search input{flex:1;height:32px;background:transparent;border:0;outline:0;color:inherit;font:inherit;min-width:0}
#helpWin .hp-search:focus-within{border-color:var(--acc)}
#helpWin .hp-x{background:transparent;border:0;color:var(--dim);width:32px;height:30px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
#helpWin .hp-x:hover{color:#fff;background:var(--hover,#ffffff10)}
#helpWin .hp-nav{overflow-y:auto;border-right:1px solid var(--line,#26262d);padding:8px 0;background:var(--panel,#19191d)}
#helpWin .hp-cat{width:100%;display:flex;align-items:center;gap:9px;background:transparent;border:0;color:var(--txt);padding:7px 14px;text-align:left;cursor:pointer;font:inherit;font-weight:600;font-size:12.5px}
#helpWin .hp-cat .ic{width:15px;height:15px;color:var(--dim)}
#helpWin .hp-cat:hover{background:var(--hover,#ffffff0a)}
#helpWin .hp-sub{display:none;padding:0 0 6px}
#helpWin .hp-sub.open{display:block}
#helpWin .hp-art{width:100%;display:block;background:transparent;border:0;border-left:2px solid transparent;color:var(--dim);padding:5px 12px 5px 38px;text-align:left;cursor:pointer;font:inherit;font-size:12.5px;line-height:1.35}
#helpWin .hp-art:hover{color:var(--txt);background:var(--hover,#ffffff08)}
#helpWin .hp-art.on{color:#fff;border-left-color:var(--hi);background:var(--sel)}
#helpWin .hp-bh{width:100%;display:flex;align-items:center;gap:8px;background:transparent;border:0;color:var(--txt);padding:6px 12px 6px 22px;text-align:left;cursor:pointer;font:inherit;font-size:12.5px;line-height:1.3}#helpWin .hp-bh span{flex:1;min-width:0}#helpWin .hp-bh .ic{width:14px;height:14px;flex:none;color:hsl(var(--h) 62% 58%)}#helpWin .hp-bh .ic:last-child{color:var(--dim);width:12px;height:12px;transform:rotate(-90deg);transition:transform .12s}#helpWin .hp-bh[aria-expanded=true] .ic:last-child{transform:none}#helpWin .hp-bh:hover{background:var(--hover,#ffffff0a)}
#helpWin .hp-bs{display:none;margin:0 0 5px 28px;position:relative}#helpWin .hp-bs.open{display:block}#helpWin .hp-bs .hp-art{padding:5px 10px 5px 17px;border-left:0;position:relative}#helpWin .hp-bs .hp-art::before,#helpWin .hp-bs .hp-art::after{content:"";position:absolute;left:0;border-left:1.5px solid hsl(var(--h) 45% 50%/.6)}#helpWin .hp-bs .hp-art::before{top:0;height:14px;width:9px;border-bottom:1.5px solid hsl(var(--h) 45% 50%/.6);border-bottom-left-radius:min(var(--rad,0px),6px)}#helpWin .hp-bs .hp-art::after{top:8px;bottom:0}#helpWin .hp-bs .hp-art:last-child::after{display:none}
#helpWin .hp-main{overflow-y:auto;padding:22px 30px 30px;min-width:0}
#helpWin .hp-crumb{color:var(--dim);font-size:11.5px;margin-bottom:6px;display:flex;align-items:center;gap:6px}
#helpWin .hp-crumb button{background:transparent;border:0;color:var(--dim);cursor:pointer;font:inherit;padding:0;display:inline-flex;align-items:center;gap:4px}
#helpWin .hp-crumb button:hover{color:#fff}
#helpWin .hp-crumb .ic{width:13px;height:13px}
#helpWin h1{font-size:22px;line-height:1.2;margin:0 0 14px;text-wrap:balance}
#helpWin .hp-body{max-width:64ch}
#helpWin .hp-body h3{font-size:13px;margin:18px 0 6px;color:#fff}
#helpWin .hp-body p,#helpWin .hp-body li{color:var(--txt)}
#helpWin .hp-body ul,#helpWin .hp-body ol{padding-left:20px;margin:6px 0 10px}
#helpWin .hp-body li{margin:4px 0}
#helpWin .hp-body code{background:var(--well);border:1px solid var(--line);padding:0 4px;font-size:12px}
#helpWin .hp-body a,#helpWin .hp-res a{color:var(--acc2,#38cfff);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
#helpWin kbd{display:inline-block;min-width:18px;text-align:center;font:600 11px/1 var(--ui-font,Inter,sans-serif);color:var(--txt);background:var(--well);border:1px solid var(--line2);border-bottom-width:2px;padding:3px 5px;margin:0 1px}
#helpWin .hp-k{white-space:nowrap}
#helpWin .hp-note{color:var(--dim);border-left:2px solid var(--line2);padding-left:10px;font-size:12.5px}
#helpWin .hp-try{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0 4px}
#helpWin .hp-try button{background:var(--acc);border:1px solid var(--acc);color:#fff;font:inherit;font-weight:600;height:32px;padding:0 14px;cursor:pointer;display:inline-flex;align-items:center;gap:7px}
#helpWin .hp-try button.sec{background:var(--btn);border-color:var(--line2);color:var(--txt);font-weight:500}
#helpWin .hp-try .ic{width:14px;height:14px}
#helpWin .hp-see{margin-top:22px;padding-top:14px;border-top:1px solid var(--line)}
#helpWin .hp-see b{display:block;font-size:10.5px;letter-spacing:.9px;text-transform:uppercase;color:var(--dim);margin-bottom:6px}
#helpWin .hp-see button{display:flex;align-items:center;gap:6px;background:transparent;border:0;color:var(--acc2,#38cfff);cursor:pointer;font:inherit;padding:3px 0}
#helpWin .hp-see .ic{width:13px;height:13px}
#helpWin .hp-pn{display:flex;justify-content:space-between;gap:10px;margin-top:18px}
#helpWin .hp-pn button{background:var(--well);border:1px solid var(--line);color:var(--txt);cursor:pointer;font:inherit;padding:8px 12px;text-align:left;flex:1;max-width:48%}
#helpWin .hp-pn button:hover{border-color:var(--acc)}
#helpWin .hp-pn small{display:block;color:var(--dim);font-size:11px}
#helpWin .hp-pn .nx{text-align:right;margin-left:auto}
#helpWin .hp-res{display:flex;flex-direction:column;gap:2px}
#helpWin .hp-res button{display:block;background:transparent;border:1px solid transparent;color:var(--txt);text-align:left;padding:9px 12px;cursor:pointer;font:inherit}
#helpWin .hp-res button:hover,#helpWin .hp-res button:focus-visible{background:var(--hover);border-color:var(--line2)}
#helpWin .hp-res small{display:block;color:var(--dim);font-size:11.5px;margin-top:2px}
#helpWin .hp-res mark{background:color-mix(in srgb,var(--hi) 35%,transparent);color:inherit}
#helpWin .hp-keys{border-collapse:collapse;width:100%;max-width:560px;margin-bottom:6px}
#helpWin .hp-keys td{padding:5px 8px;border-bottom:1px solid var(--line);vertical-align:top}
#helpWin .hp-keys td:first-child{white-space:nowrap;width:1%;padding-left:0}
#helpWin .hp-home{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px;margin-top:16px}
#helpWin .hp-home button{display:flex;align-items:center;gap:10px;background:var(--panel2);border:1px solid var(--line);color:var(--txt);padding:12px;cursor:pointer;font:inherit;text-align:left;font-weight:600}
#helpWin .hp-home button:hover{border-color:var(--acc)}
#helpWin .hp-home .ic{width:18px;height:18px;color:var(--hi);flex:none}
#helpWin button:focus-visible,#helpWin a:focus-visible{outline:2px solid var(--acc);outline-offset:1px}
@media (prefers-reduced-motion:reduce){#helpWin .hp-bh .ic{transition:none}}
@media (max-width:720px){#helpWin{grid-template-columns:1fr;grid-template-rows:auto auto minmax(0,1fr)}#helpWin .hp-nav{max-height:28vh;border-right:0;border-bottom:1px solid var(--line)}#helpWin .hp-main{padding:16px}#helpWin .hp-top h2 span{display:none}}`;
  document.head.appendChild(st);
  el=document.createElement('div');el.id='helpWin';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Help');
  el.innerHTML=`<div class="hp-top"><h2>${ico('info')}<span>Supreme Help</span></h2>
    <label class="hp-search">${ico('search')}<input type="search" placeholder="Search help — e.g. “mask”, “export gif”, “onion”" aria-label="Search help"></label>
    <button class="hp-x" id="hpHome" title="Help home" aria-label="Help home">${ico('layers')}</button>
    <button class="hp-x" id="hpClose" title="Close (Esc)" aria-label="Close help">${ico('x')}</button></div>
    <nav class="hp-nav" aria-label="Help topics"></nav><main class="hp-main" tabindex="-1"></main>`;
  document.body.appendChild(el);
  const inp=el.querySelector('input');
  inp.addEventListener('input',()=>{q=inp.value.trim();render()});
  inp.addEventListener('keydown',(e)=>{if(e.key==='Enter'){const b=el.querySelector('.hp-res button');if(b)b.click()}if(e.key==='Escape'&&inp.value){e.stopPropagation();inp.value='';q='';render()}});
  el.querySelector('#hpClose').onclick=close;
  el.querySelector('#hpHome').onclick=()=>go('home');
  el.addEventListener('keydown',(e)=>{e.stopPropagation();if(e.key==='Escape')close()});
  el.addEventListener('keyup',e=>e.stopPropagation());
  el.addEventListener('paste',e=>e.stopPropagation());
  el.addEventListener('click',(e)=>{const a=e.target.closest('[data-go]');if(a){e.preventDefault();go(a.dataset.go)}});
  const head=el.querySelector('.hp-top');
  head.addEventListener('pointerdown',(e)=>{if(e.target.closest('button,input,label'))return;e.preventDefault();const r=el.getBoundingClientRect(),sx=e.clientX,sy=e.clientY;try{head.setPointerCapture(e.pointerId)}catch(_){}
    const mv=(ev)=>{el.style.transform='none';el.style.left=Math.max(0,Math.min(innerWidth-120,r.left+ev.clientX-sx))+'px';el.style.top=Math.max(0,Math.min(innerHeight-40,r.top+ev.clientY-sy))+'px'};
    const up=()=>{head.removeEventListener('pointermove',mv);head.removeEventListener('pointerup',up)};head.addEventListener('pointermove',mv);head.addEventListener('pointerup',up)});
}
// articles and lines about AI are left out when everything AI is removed (supreme-noai.js)
const noAI=()=>!!(window.SupNoAI&&window.SupNoAI.on),AL=()=>window.SupNoAI?A.filter(a=>!window.SupNoAI.hide(a)):A,fit=(h)=>typeof h!=='string'?h:h.replace(noAI()?/<(li|span|p|div) data-ai>[\s\S]*?<\/\1>/g:/<(li|span|p|div) data-noai>[\s\S]*?<\/\1>/g,'');
function art(id){return AL().find(a=>a.id===id)}
function catOf(a){return CATS.find(c=>c[0]===a.cat)}
function nav(){
  const n=el.querySelector('.hp-nav'),openCat=(art(cur)||{}).cat;
  const leaf=(a)=>`<button class="hp-art${a.id===cur?' on':''}" data-go="${a.id}" aria-current="${a.id===cur?'page':'false'}">${esc(a.short||a.title)}</button>`,at=(art(cur)||{}).br;if(at)openBr.add(at);
  n.innerHTML=CATS.map(([id,label,ic])=>{const list=AL().filter(a=>a.cat===id),br=BR[id];if(id==='claude'&&noAI())label='Automation';
    return `<button class="hp-cat" data-cat="${id}" aria-expanded="${openCat===id}">${ico(ic)}${esc(label)}</button><div class="hp-sub${openCat===id?' open':''}">${br?list.filter(a=>!a.br).map(leaf).join('')+br.map(([b,l,i,h])=>{const o=openBr.has(b);return `<button class="hp-bh" data-br="${b}" aria-expanded="${o}" style="--h:${h}">${ico(i)}<span>${esc(l)}</span>${ico('chevron-down')}</button><div class="hp-bs${o?' open':''}" style="--h:${h}">${list.filter(a=>a.br===b).map(leaf).join('')}</div>`}).join(''):list.map(leaf).join('')}</div>`}).join('');
  n.querySelectorAll('.hp-bh').forEach(b=>b.onclick=()=>{const k=b.dataset.br,o=!openBr.has(k);openBr[o?'add':'delete'](k);b.setAttribute('aria-expanded',o);b.nextElementSibling.classList.toggle('open',o)});
  n.querySelectorAll('.hp-cat').forEach(b=>b.onclick=()=>{const sub=b.nextElementSibling,o=!sub.classList.contains('open');sub.classList.toggle('open',o);b.setAttribute('aria-expanded',o);if(o&&!sub.querySelector('.on')){const f=sub.querySelector('[data-go]');f&&go(f.dataset.go)}});
  const on=n.querySelector('.hp-art.on');if(on)on.scrollIntoView({block:'nearest'});
}
const plain=(s)=>String(s).toLowerCase().replace(/[’'`´]/g,'').replace(/<[^>]+>/g,' ').replace(/&[a-z]+;/g,' ');
const textOf=(a)=>{const k=noAI()?1:0;if(!a._t||a._tk!==k){a._t=[plain(a.title),plain(a.keys||''),plain(fit(a.body||''))];a._tk=k}return a._t};
const FILL=new Set('a an the i im ive my me it its is are was were be been to of on in into and or but do does did doing done dont doesnt didnt not no can cant cannot could couldnt will wont would wouldnt why how what when where which who this that these those with for from at as so if then than just very really please help you your we our they there here get gets got getting make makes thing things something anything all any some want need try trying tried hey also mate actually ever even still keep keeps up out go goes let lets isnt arent wasnt has have had should shouldnt because about like off again always never'.split(' '));
const root=(w)=>w.length>6&&/ings?$/.test(w)?w.replace(/ings?$/,''):w.length>5&&/ies$/.test(w)?w.slice(0,-3):w.length>5&&/ed$/.test(w)?w.slice(0,-2):w.length>4&&/[^s]s$/.test(w)?w.slice(0,-1):w; // pasting, layers, copies
let vocab=null;
function near(w){ // the word that was probably meant
  if(w.length<4)return '';if(!vocab){vocab=new Set();for(const a of AL())for(const t of textOf(a))for(const x of t.split(/[^a-z0-9]+/))if(x.length>3)vocab.add(x)}
  const max=w.length>7?2:1,far=(a,b)=>{const n=a.length,m=b.length;if(Math.abs(n-m)>max)return 9;let p2=null,p=[...Array(m+1).keys()];for(let i=1;i<=n;i++){const c=[i];for(let j=1;j<=m;j++){let v=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])v=Math.min(v,p2[j-2]+1);c[j]=v}p2=p;p=c}return p[m]};
  let best='',d=max+1;for(const v of vocab){if(v[0]!==w[0])continue;const e=far(w,v);if(e<d){d=e;best=v}}return best}
function find(text){
  const all=plain(text).split(/[^\p{L}\p{N}#.+]+/u).filter(Boolean),some=all.filter(w=>!FILL.has(w)),meant=[],W=(some.length?some:all).map(w=>{let r=root(w);if(!AL().some(a=>textOf(a).some(t=>t.includes(r)))){const n=near(w);if(n){meant.push(n);r=root(n)}}return r}),uniq=[...new Set(W)];
  const phrase=all.join(' '),core=some.join(' '),ask=/\b(why|cant|cannot|dont|doesnt|didnt|wont|isnt|nothing|stuck|gone|lost|weird|wrong|how do i|how can i)\b/.test(plain(text));
  const rare=new Map(uniq.map(w=>[w,Math.log(1+A.length/Math.max(1,AL().filter(a=>textOf(a).some(t=>t.includes(w))).length))/2])); // a word that few articles have says more
  const run=(need)=>AL().map(a=>{const [t,ks,b]=textOf(a);let s=(phrase.length>5&&(ks+t).includes(phrase)||some.length>1&&(ks+t).includes(core))?14:0,n=0;for(const w of uniq){const x=t.includes(w),y=ks.includes(w),z=b.includes(w);if(!x&&!y&&!z)continue;n++;s+=((x?10:0)+(y?6:0)+(z?1:0))*rare.get(w)+(new RegExp('(^|[^a-z])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(x?t:y?ks:b)?2:0)}return n<need?null:[s*n/uniq.length+(ask&&a.cat==='why'?6:0),a]}).filter(Boolean).sort((x,y)=>y[0]-x[0]);
  let need=uniq.length<3?uniq.length:Math.ceil(uniq.length*.6),res=run(need);while(res.length<4&&need>1)res=run(--need); // better a loose match than nothing
  return {res,words:uniq,meant}}
function search(){
  const {res,words,meant}=find(q),keyHits=keysHTML(q);
  const hl=(s)=>{let h=esc(s);for(const w of words){if(w.length<2)continue;h=h.replace(new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')(?![^<]*>)','ig'),'<mark>$1</mark>')}return h};
  const snip=(a)=>{if(!a.body)return a.keys&&a.cat==='why'?'Finds what is in the way right now':'Every keyboard shortcut';const t=fit(a.body).replace(/<svg[\s\S]*?<\/svg>|<figcaption>[\s\S]*?<\/figcaption>/g,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();const w=words.find(x=>t.toLowerCase().includes(x)),i=w?Math.max(0,t.toLowerCase().indexOf(w)-40):0;return (i?'…':'')+t.slice(i,i+140)+'…'};
  const where=(a)=>{const c=catOf(a),b=a.br&&(BR[a.cat]||[]).find(x=>x[0]===a.br);return c[1]+(b?' › '+b[1]:'')};
  return `<h1>Results for “${esc(q)}”</h1>${meant.length?`<p class="hp-note">Also looked for ${meant.map(m=>'<b>'+esc(m)+'</b>').join(', ')}</p>`:''}<div class="hp-res">${res.length?res.slice(0,30).map(([,a])=>`<button data-go="${a.id}"><b>${hl(a.title)}</b><small>${esc(where(a))} · ${hl(snip(a))}</small></button>`).join(''):'<p>No articles match. Try fewer or different words.</p>'}</div>
    ${!/No shortcut matches/.test(keyHits)?`<div class="hp-see"><b>Matching shortcuts</b><div class="hp-body">${keyHits}</div></div>`:''}`;
}
function home(){
  return `<h1>How can we help?</h1><div class="hp-body"><p>Search above, pick a topic on the left, or start with one of these.</p></div>
    <div class="hp-home">${[['welcome','Tour the editor','info'],['why','Why does it do that?','git-branch'],['why-check','Check my picture','stethoscope'],['whats-new','What’s new','sparkles'],['layers-basics','Layers','layers'],['brush','Painting','brush'],['anim-basics','Animation','film'],['save-export','Save & export','download'],['ask-claude','Ask Claude','sparkles'],['shortcuts','Shortcuts','grip-vertical']].filter(x=>art(x[0])).map(([id,l,ic])=>`<button data-go="${id}">${ico(ic)}${esc(l)}</button>`).join('')}</div>`;
}
function article(a){
  const c=catOf(a),list=AL().filter(x=>x.cat===a.cat),i=list.indexOf(a),flat=CATS.flatMap(cc=>BR[cc[0]]?[...AL().filter(x=>x.cat===cc[0]&&!x.br),...BR[cc[0]].flatMap(b=>AL().filter(x=>x.cat===cc[0]&&x.br===b[0]))]:AL().filter(x=>x.cat===cc[0])),fi=flat.indexOf(a);
  const prev=flat[fi-1],next=flat[fi+1],br=a.br&&(BR[a.cat]||[]).find(x=>x[0]===a.br);
  const body=a.id==='shortcuts'?`${window.SupKeyset?`<p>You know Photoshop? Its keys can be switched on in <b>Edit › Keyboard shortcuts…</b></p>`:''}<p>Shortcuts use ${k('Ctrl')} on Windows and Linux and ${k('⌘')} on a Mac. Type in the search box above to filter.</p>${keysHTML('')}`:fit(a.body);
  return `<div class="hp-crumb">${hist.length?`<button data-back="1">${ico('arrow-left-right')}Back</button><span>·</span>`:''}${BR[a.cat]&&a.id!==a.cat&&art(a.cat)?`<button data-go="${a.cat}">${esc(c[1])}</button>${br?`<span>›</span><button data-branch="${br[0]}">${esc(br[1])}</button>`:''}`:`<span>${esc(a.cat==='claude'&&noAI()?'Automation':c[1])}</span>`}</div>
    ${a.page?a.page():`<h1>${esc(a.title)}</h1><div class="hp-body">${body}</div>`}
    ${a.try&&a.try.length?`<div class="hp-try">${a.try.map((t,j)=>`<button data-try="${j}" class="${j?'sec':''}">${j?'':ico('play')}${esc(t[0])}</button>`).join('')}</div>`:''}
    ${a.see&&a.see.length?`<div class="hp-see"><b>Related</b>${a.see.map(id=>art(id)).filter(Boolean).map(r=>`<button data-go="${r.id}">${ico('arrow-right')}${esc(r.title)}</button>`).join('')}</div>`:''}
    <div class="hp-pn">${prev?`<button data-go="${prev.id}"><small>Previous</small>${esc(prev.title)}</button>`:'<span></span>'}${next?`<button class="nx" data-go="${next.id}"><small>Next</small>${esc(next.title)}</button>`:''}</div>`;
}
function render(){
  if(!el)return;
  const m=el.querySelector('.hp-main');
  if(q)m.innerHTML=search();
  else if(cur==='home')m.innerHTML=home();
  else{const a=art(cur)||art('welcome');m.innerHTML=article(a);
    m.querySelectorAll('[data-try]').forEach(b=>b.onclick=()=>{const t=a.try[+b.dataset.try];if(t){try{t[1]()}catch(e){}}});
    m.querySelectorAll('[data-branch]').forEach(b=>b.onclick=()=>{openBr.add(b.dataset.branch);SH.branch=b.dataset.branch;go(a.cat)});if(a.wire)try{a.wire(m)}catch(e){console.warn(e)}
    const bk=m.querySelector('[data-back]');if(bk)bk.onclick=()=>{const p=hist.pop();if(p){cur=p;render();nav()}}}
  if(SH.after)try{SH.after(m,q?null:art(cur))}catch(e){console.warn(e)}
  nav();
}
function go(id){
  if(id!=='home'&&!art(id))return;
  if(cur&&cur!==id)hist.push(cur);if(hist.length>30)hist.shift();
  const to=art(id);if(to&&to.br&&(art(cur)||{}).br!==to.br){openBr.clear();openBr.add(to.br)}
  cur=id;q='';const inp=el.querySelector('input');if(inp)inp.value='';render();
  const m=el.querySelector('.hp-main');m.scrollTop=0;
}
function open(id){
  if(!el)build();const to=art(id);if(to&&to.br){openBr.clear();openBr.add(to.br)}
  el.hidden=false;
  if(id){hist=[];cur=art(id)?id:'home'}
  render();
  setTimeout(()=>{try{el.querySelector('input').focus()}catch(e){}},0);
}
function close(){if(el)el.hidden=true}

window.addEventListener('keydown',(e)=>{if(e.key==='F1'){e.preventDefault();if(el&&!el.hidden)close();else open(cur||'home')}},true);
function boot(){
  try{
    const M=window.SupUI.MENUS,h=M.find(m=>m.label==='Help');
    if(h&&!h.items.some(i=>i.label==='Help Center')){
      const guide=h.items.find(i=>/Illustrated guide/.test(i.label)),about=h.items.find(i=>/About/.test(i.label));
      h.items.length=0;
      h.items.push({label:'Help Center',key:'F1',fn:()=>open('home')},{label:'Why does it do that?',fn:()=>open('why')},{label:'Check my picture…',fn:()=>open('why-check')},{label:'—'},{label:'Getting started',fn:()=>open('welcome')},{label:'What’s new',fn:()=>open('whats-new')},{label:'Keyboard shortcuts',fn:()=>open('shortcuts')},{label:'Search commands…',key:'Ctrl+K',fn:()=>window.SupPalette&&window.SupPalette.open()},{label:'—'},
        {label:'Animation guide',fn:()=>open('anim-basics')},{label:'Troubleshooting',fn:()=>open('faq-download')});
      if(guide)h.items.push({label:'Illustrated guide (visual)…',fn:guide.fn});
      if(about)h.items.push({label:'—'},about);
    }
  }catch(e){}
  try{window.SupPalette&&window.SupPalette.register({id:'x:check',name:'Check my picture',path:'Help › find out why something doesn’t work',icon:'stethoscope',run:()=>open('why-check')})}catch(e){}
  try{window.SupPalette&&window.SupPalette.register({id:'x:help',name:'Help Center',path:'Help',icon:'info',run:()=>open('home')})}catch(e){}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(boot,0));else setTimeout(boot,0);
/* Other files bring topics of their own: more({cat, branches, articles, css}). An article may have page() and wire(main) instead of a body. */
function more(o){if(o.branches)BR[o.cat]=o.branches;for(const a of o.articles||[]){a.cat=a.cat||o.cat;A.push(a)}vocab=null;if(o.css){const s=document.createElement('style');s.textContent=o.css;document.head.appendChild(s)}if(el&&!el.hidden)render()}
const SH=window.SupHelp={open,close,articles:A,more,go,render,refresh(){vocab=null;if(el&&!el.hidden){if(cur!=='home'&&!art(cur))cur='home';hist=hist.filter(h=>h==='home'||art(h));render()}},find,art,branch:'',get cur(){return cur},get shown(){return !!el&&!el.hidden},kit:{k,tool,menu,tab,ico,esc}};
})();
