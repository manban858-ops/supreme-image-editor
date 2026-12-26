/* Help topics for the newer tools: feel and painting, photos, creative and pro tools, and "Remove everything AI".
   Articles with ai:1 and lines with data-ai are left out when everything AI is removed (supreme-noai.js). */
(function(){
"use strict";
function boot(){const H=window.SupHelp;if(!H||!H.more){setTimeout(boot,60);return}const {k,menu,tab,tool}=H.kit;
H.more({cat:'paint',articles:[
{id:'feel',title:'Quicker hands: even shapes, Quick Box, brush size',keys:'perfect shape circle straight hold quick box colour size hardness favourite tools drag color drop feel shortcut',
 body:`<ul><li><b>Even shapes</b>: draw a wobbly circle, box, triangle, star or line and <b>hold still at the end</b>. It becomes an even one. Keep holding and drag to change its size and turn it.</li>
<li><b>Brush size and hardness</b>: hold ${k('Alt')} and drag with the right mouse button. Left and right is the size, up and down the hardness.</li>
<li><b>Quick Box</b> (${k('`')}, the key left of 1): color, size, opacity, your favorite tools and your last colors, right at the pointer.</li>
<li><b>Drop a color</b>: drag it from any color box onto the picture. It fills the spot, the shape or the text it lands on.</li></ul>`,
 try:[['Open the Quick Box',menu(['View','Quick Box'])]],see:['brush','mixer']},
{id:'mixer',title:'Paint that mixes like real paint',keys:'paint mixer wet oil blend colors blue yellow green mixing palette stir smear pigment',
 body:`<p>The <b>Paint Mixer</b> is in the brush family: point at the Brush and pick it. Its colors mix the way real paint does, so <b>blue and yellow make green</b> and not gray. The brush also picks up the paint that is already on the page.</p>
<ul><li>The <b>Mixing Palette</b> panel is a little tray to stir colors together. Click the spot you like and paint with it.</li>
<li>In the options bar you decide how wet the paint is and how much the brush takes along.</li></ul>`,
 try:[['Paint Mixer',tool('mixer')],['Mixing Palette',tab('mixPaneEl')]],see:['brush','more-brushes']},
{id:'more-brushes',title:'History brush, Color replacement, Pattern stamp',keys:'history brush paint back undo part color replacement recolor pattern stamp',
 body:`<ul><li><b>History brush</b>: paints back how the layer looked earlier, only where you brush. Choose the step in the <b>History</b> panel.</li>
<li><b>Color replacement</b>: gives things a new color and keeps their light and shade.</li>
<li><b>Pattern stamp</b>: paints with a pattern. <b>Edit › Define Pattern</b> makes one from your picture.</li></ul><p>All of them are in the families of the Brush and the Clone stamp: point at the tool to see them.</p>`,
 try:[['History brush',tool('histbrush')],['Color replacement',tool('recolor')],['Pattern stamp',tool('patstamp')]],see:['mixer','seamless','history']},
{id:'draw-guides',title:'Perspective and other drawing guides',keys:'perspective guide vanishing point isometric grid rays circles ruler draw lines construction',
 body:`<p><b>View › Drawing Guide</b> lays lines over the page that are never part of your picture: perspective with one, two or three vanishing points, an isometric or square grid, rays and circles.</p>
<ul><li>Drag the round handles to move the vanishing points. They may lie far outside the page.</li>
<li><b>Strokes Follow the Lines</b> pulls every brush stroke onto the guide, so even a shaky hand draws straight into the depth.</li></ul>`,
 try:[['Perspective, 2 Points',menu(['View','Drawing Guide','Perspective, 2 Points'])]],see:['feel','turn-view']},
{id:'seamless',title:'Seamless patterns',keys:'seamless pattern tile repeat wallpaper fabric wrap edge texture define pattern',
 body:`<p>Switch on <b>View › Seamless Pattern Mode</b>. The page repeats on all sides, and what leaves the page on one side comes in on the other. You see at once whether the edges fit.</p>
<p>When it is done, <b>Edit › Define Pattern</b> makes it a pattern for fills, the Pattern stamp and pattern layers. For a photo that should repeat, use <b>Filter › Game Textures…</b></p>`,
 try:[['Seamless Pattern Mode',menu(['View','Seamless Pattern Mode'])]],see:['textures','fill']},
{id:'turn-view',title:'Turn the page, Navigator and Fresh Eyes',keys:'rotate view turn page mirror flip canvas navigator map zoom gray values squint color blind check',
 body:`<ul><li><b>Turn the page</b> like paper on a desk: hold ${k('Shift+Space')} and drag, or use the <b>Rotate View</b> tool. ${k('Shift+0')} puts it straight, ${k('Alt+M')} mirrors it. Only the view turns, never the picture.</li>
<li>The <b>Navigator</b> panel shows the whole page while you are zoomed in. Click or drag in it to get somewhere.</li>
<li><b>View › Fresh Eyes</b> helps you judge a picture: only grays, only three tones, squinting, or how people see it who can’t tell some colors apart.</li></ul>`,
 try:[['Navigator',tab('naviPaneEl')],['Mirror the View',menu(['View','Turn the View','Mirror the View'])]],see:['draw-guides']}]});
H.more({cat:'start',articles:[
{id:'timelapse',title:'Timelapse and going back in pictures',keys:'timelapse video speedpaint record process history slider steps snapshot moment go back',
 body:`<ul><li>The <b>History</b> panel shows a small picture of every step. Drag the slider to move through them, or keep a moment you may want again.</li>
<li><b>File › Timelapse Video…</b> turns the whole drawing into a video. The editor makes a small picture after every change, so you don’t have to record anything.</li></ul>`,
 try:[['History',tab('histPaneEl')],['Timelapse Video…',menu(['File','Timelapse Video…'])]],see:['history']}]});
H.more({cat:'adjust',articles:[
{id:'develop',title:'Develop: finish a photo in one window',keys:'develop camera raw lightroom exposure highlights shadows white balance curve color mixer wheels grading clarity dehaze texture grain lens looks presets photo',
 body:`<p><b>Filter › Develop…</b> has everything a photo usually needs in one place.</p>
<ul><li><b>Light</b>: exposure, contrast, highlights, shadows, whites, blacks and curves. <b>Auto</b> makes a good start.</li><li><b>Color</b>: temperature, vibrance, and a mixer for eight colors.</li><li><b>Wheels</b>: tint the shadows, midtones and highlights like in a film.</li><li><b>Detail</b> and <b>Effects</b>: sharpening, noise, clarity, haze, lens, vignette and grain.</li><li><b>Looks</b>: 26 finished styles, shown on your own photo. You can save your own.</li></ul>
<p>It stays editable: double-click <b>Develop</b> below the layer and go on where you stopped. At the bottom you choose whether it stays editable, changes the pixels or goes on a new layer.</p>`,
 try:[['Develop…',menu(['Filter','Develop…'])]],see:['adjust','live-filters','merge-photos']},
{id:'art-gallery',title:'Artistic Gallery: a photo as a painting',keys:'artistic gallery pencil watercolor oil painting comic stained glass low poly sketch neon glitch style filter cartoon bricks pop art',
 body:`<p><b>Filter › Artistic Gallery…</b> turns a picture into a pencil drawing, a watercolor, an oil painting, a comic, stained glass, low poly, toy bricks, neon and more: 29 styles, each with its own settings. The small pictures show your own photo.</p><p>It stays editable below the layer, like <b>Develop</b>.</p>`,
 try:[['Artistic Gallery…',menu(['Filter','Artistic Gallery…'])]],see:['develop','pixel-art','filters']},
{id:'merge-photos',title:'Merge photos: panorama, HDR, focus, no people',keys:'merge photos panorama stitch hdr exposure bracketing focus stack remove people tourists noise reduction average median',
 body:`<p>Under <b>File › Merge Photos</b>. Take the pictures from this computer or use your layers. They are lined up by themselves, so you don’t need a tripod.</p>
<ul><li><b>Panorama</b>: several overlapping pictures become one wide one.</li><li><b>HDR</b>: a dark, a normal and a bright picture give one with detail everywhere.</li><li><b>Focus Stack</b>: everything is sharp, from front to back.</li><li><b>Remove People</b>: several pictures from the same spot, and whoever walks through is gone.</li><li><b>Less Noise</b>: many pictures of the same thing make one clean one.</li></ul>`,
 try:[['Panorama…',menu(['File','Merge Photos','Panorama…'])]],see:['develop']},
{id:'smart-scale',title:'Another size without squeezing, and matching colors',keys:'content aware scale seam carving resize protect stretch match color transfer palette two photos',
 body:`<ul><li><b>Edit › Content-Aware Scale…</b> makes a picture wider or narrower by taking out or adding quiet places. Paint green over what must stay and red over what may go.<span data-ai> <b>Protect people and main things</b> finds them by itself.</span></li>
<li><b>Match Color…</b> (Image › Adjustments) gives a picture the colors and light of another one, so that both look as if they belong together.</li></ul>`,
 try:[['Content-Aware Scale…',menu(['Edit','Content-Aware Scale…'])],['Match Color…',menu(['Adjust','Match Color…'])]],see:['develop','heal']},
{id:'pixel-art',title:'Pixel Art',keys:'pixel art 8 bit retro game boy nes c64 palette dither sprite mosaic',
 body:`<p><b>Filter › Pixel Art…</b> turns a picture into pixel art. Choose how many pixels it gets and which colors: the original ones of the Game Boy, NES, C64 and others, or the best ones from your picture. You can add patterns between two colors and dark outlines, and save it small for a game or large for posting.</p>`,
 try:[['Pixel Art…',menu(['Filter','Pixel Art…'])]],see:['art-gallery','textures']},
{id:'textures',title:'Game Textures: seamless, with normal maps',keys:'texture seamless tile normal map height roughness occlusion unity unreal blender material game',
 body:`<p><b>Filter › Game Textures…</b> makes any picture repeat without a visible edge. From the same picture it makes the maps that Unity, Unreal, Godot and Blender use: normal, height, roughness and shadow. A lit ball shows how it will look.</p>`,
 try:[['Game Textures…',menu(['Filter','Game Textures…'])]],see:['seamless','pixel-art']},
{id:'photo-lab',ai:1,needs:'depth',title:'Photo Lab: new sky, new light, blurry background',keys:'photo lab sky replacement relight fog depth blur bokeh 3d photo portrait skin eyes teeth upscale enlarge ai depth',
 body:`<p>These tools look at the photo first and find out what is near, what is far, where the sky is and where faces are. This happens <b>on your own computer</b>; the picture is not sent anywhere. The first time, the AI for it is loaded, which can take a moment.</p>
<ul><li><b>Depth Blur…</b>: sharp in front, soft behind, like with an expensive lens. Click what should be sharp.</li><li><b>Relight…</b>: put lamps into the photo and drag them around.</li><li><b>Fog…</b>: mist, haze or smoke that gets thicker with the distance.</li><li><b>Sky Replacement…</b>: 12 skies or one of your own. The light of the land changes with it.</li><li><b>3D Photo…</b>: a short video in which the camera moves through the photo.</li><li><b>Portrait…</b>: skin, eyes, mouth and shape of the face, for one or for several people.</li><li><b>Image › AI Upscale…</b>: makes a small picture larger and really sharper.</li></ul>`,
 try:[['Sky Replacement…',menu(['Filter','Photo Lab','Sky Replacement…'])],['Relight…',menu(['Filter','Photo Lab','Relight…'])]],see:['ai-select','develop','no-ai']}]});
const more=window.SupNoAI&&window.SupNoAI.hide({needs:'depth'})?'':'<li><b>Select › Select the Sky</b> also gets thin branches and masts.</li><li><b>Select › Select by Depth…</b> selects everything at the distance you click.</li>';
H.more({cat:'select',articles:[
{id:'ai-select',ai:1,title:'Select a subject, the sky or by distance',keys:'select subject ai automatic person cut out remove background transparent sky depth distance',
 body:`<ul><li><b>Select › Select Subject</b> finds the main person or thing by itself.</li><li><b>Image › Remove Background</b> does the same and hides the rest with a mask. Nothing is lost: paint on the mask to bring parts back.</li>${more}</ul><p>All of this runs on your own computer. For hair and fur go on with <b>Select and Mask…</b></p>`,
 try:[['Select Subject',menu(['Select','Select Subject'])],['Remove Background',menu(['Image','Remove Background'])]],see:['select-mask','photo-lab','no-ai']},
{id:'channels',title:'Channels, and selecting only light or dark parts',keys:'channels red green blue rgb luminosity mask lights darks shadows highlights midtones save selection',
 body:`<p>The <b>Channels</b> panel shows red, green and blue on their own. Click one to look at it, or load it as a selection. Saved selections are kept there, too.</p><p><b>Select › Light and Dark</b> selects only the lights, the shadows or the midtones, with soft edges. An adjustment layer made after that changes only those parts.</p>`,
 try:[['Channels',tab('chanPaneEl')],['Lights',menu(['Select','Light and Dark','Lights'])]],see:['blend-if','select-refine']}]});
H.more({cat:'layers',articles:[
{id:'styles',title:'Styles: gold, chrome, glass, neon in one click',keys:'styles panel layer style preset gold chrome glass jelly neon lava wood sticker 3d block extrude material effect text effect',
 body:`<p>The <b>Styles</b> panel has 49 finished looks for text, shapes and cut-out layers. Click one to put it on the active layer. All of them stay editable: double-click <b>fx</b> on the layer.</p>
<ul><li><b>Material</b> in <b>Layer Style…</b> covers a layer with one of 22 surfaces, such as gold, marble, ice or fur, and lights it.</li><li><b>Block (3D)</b> gives it a solid side.</li><li>The plus in the panel keeps the style of the active layer for next time.</li></ul>`,
 try:[['Styles',tab('stylesPaneEl')]],see:['blend','cast-shadow','warp-text']},
{id:'blend-if',title:'Blend If: show a layer only on light or dark parts',keys:'blend if blending ranges luminosity underlying this layer split slider texture clouds photoshop',
 body:`<p><b>Layer › Blend If…</b> hides a layer where it, or the picture below it, is too dark or too light. Handy to lay a texture only over the bright parts, or to drop the black background of fire, sparks and smoke.</p>
<ul><li>Drag the dark handles from the left and the light ones from the right. The blue part of the diagram stays visible.</li><li><b>Soft edge</b> makes the change gradual. ${k('Alt')}-drag moves just one half of a handle.</li><li>It works on folders and adjustment layers, too, and is kept in PSD files.</li></ul>`,
 try:[['Blend If…',menu(['Layer','Blend If…'])]],see:['blend','channels']},
{id:'cast-shadow',title:'Shadow and Reflection on the floor',keys:'cast shadow drop shadow floor ground reflection mirror water ripples contact shadow product photo light direction',
 body:`<p>Cut something out, put it on its own layer and open <b>Layer › Shadow and Reflection…</b></p>
<ul><li>Drag in the picture to throw the shadow. It gets softer and paler with the distance.</li><li>The dashed line is the floor. Drag it to where the thing stands.</li><li><b>Reflection</b> mirrors it below, with blur and ripples for water.</li></ul><p>You get ordinary layers under yours. Open the window again to change them.</p>`,
 try:[['Shadow and Reflection…',menu(['Layer','Shadow and Reflection…'])]],see:['styles']},
{id:'comps',title:'Layer Comps: several versions in one file',keys:'layer comps versions variants visibility position save state alternatives client presentation snapshot',
 body:`<p>Hide, move and style your layers until a version is right, then press <b>New comp</b> in the <b>Layer Comps</b> panel. Do the same for the next version. A click brings any of them back.</p>
<ul><li>A comp remembers which layers are visible, where they are and how they look. What you paint on a layer later shows in every version.</li><li>The round arrow updates a comp with what you see now. Right-click for more.</li><li>The button at the bottom right saves every version as a picture.</li></ul>`,
 try:[['Layer Comps',tab('compsPaneEl')]],see:['layers-basics','history']}]});
H.more({cat:'type',articles:[
{id:'shape-library',title:'Shape Library: more than 1,300 shapes',keys:'shape library custom shape arrow star speech bubble banner ribbon frame ornament icon symbol heart badge snowflake christmas search',
 body:`<p>The <b>Shapes</b> panel has arrows, stars, speech bubbles, banners, frames, ornaments and more than a thousand symbols. Type a word to find one.</p>
<ul><li>Click a shape to add it, or drag it onto the page. It takes the foreground color.</li><li>${k('Alt')}-click to draw it yourself with the Shape tool. ${k('Shift')} keeps its proportions.</li><li>${k('Shift')}-click adds it to the shape layer you are on, so that you can combine them with <b>Unite</b> or <b>Minus front</b>.</li><li>The plus saves your own shape.</li></ul><p>Every shape stays sharp at any size, and all its points can be edited.</p>`,
 try:[['Shapes',tab('shapesPaneEl')]],see:['shapes','vector-booleans','picture-to-shapes']},
{id:'picture-to-shapes',title:'Picture to Shapes',keys:'image trace vectorize vector logo svg outline convert trace picture shapes',
 body:`<p><b>Create › Vector › Picture to Shapes…</b> redraws a picture with clean outlines. It is made for logos, drawings and simple pictures. You choose the number of colors, how much detail stays and how round the corners are.</p><p>The result is one shape layer, a layer for every color, or an SVG file.</p>`,
 try:[['Picture to Shapes…',menu(['Vector','Picture to Shapes…'])]],see:['shape-library','pen']}]});
H.more({cat:'work',articles:[
{id:'ps-keys',title:'Photoshop keys',keys:'photoshop keyboard shortcuts keys keyset switch opacity digits numbers merge visible stamp blend mode alt shift',
 body:`<p>If your fingers know Photoshop, switch its keys on: in <b>Edit › Keyboard shortcuts…</b> choose <b>Like Photoshop</b>. The menus then show the new keys. Shortcuts that you set yourself always win.</p>
<ul><li>${k('1')} to ${k('9')} and ${k('0')}: opacity of the brush, or of the layer with other tools. Two digits quickly give exactly that number. With ${k('Shift')}: flow or fill.</li>
<li>${k('Ctrl+E')} Merge Down, ${k('Ctrl+Shift+E')} Merge Visible, ${k('Ctrl+Alt+Shift+E')} a merged copy on top.</li>
<li>${k('Ctrl+M')} Curves, ${k('Ctrl+Shift+U')} Grayscale, ${k('Ctrl+Shift+L')} Auto Tone, ${k('Ctrl+Shift+B')} Auto Color.</li>
<li>${k('Alt+Shift')} with a letter: a blend mode, for example M for Multiply. ${k('Shift++')} and ${k('Shift+-')} go through all of them.</li>
<li>${k('Q')} Quick Mask, ${k('R')} turn the view, ${k('Y')} History brush, ${k('Ctrl+,')} hide the layer, ${k('Ctrl+/')} lock it.</li></ul>
<p>With both sets, ${k('Alt+[')} and ${k('Alt+]')} go to the layer below or above.</p><p>${k('Ctrl+T')}, ${k('Ctrl+N')} and ${k('Ctrl+W')} belong to the browser. For Free Transform press ${k('F')}.</p>`,
 try:[['Use the Photoshop keys',()=>window.SupKeyset.set('ps')],['Keyboard shortcuts…',menu(['Edit','Keyboard shortcuts…'])]],see:['shortcuts','w-win-keys','shortcuts-custom']}]});
H.more({cat:'persp',articles:[
{id:'persp',title:'Perspective: which tool does what',keys:'perspective tools overview tilt angle wall floor building straighten distort vanishing point 3d depth',
 body:`<ul><li><b>A page, sign or screen was photographed at an angle</b> and should be flat: ${'<a data-go="persp-crop">Perspective Crop</a>'}.</li>
<li><b>Something should go on a wall or a floor</b>: paint, windows to copy, a poster: ${'<a data-go="persp-planes">Perspective Planes</a>'}.</li>
<li><b>Buildings lean or the horizon is tilted</b>: ${'<a data-go="fix-persp">Fix Perspective</a>'}.</li>
<li><b>A building or a box should be seen from another side</b>: ${'<a data-go="persp-warp">Perspective Warp</a>'}.</li>
<li><b>You draw houses, streets or rooms</b>: ${'<a data-go="persp-shapes">Perspective Shapes</a>'}, and ${'<a data-go="draw-guides">drawing guides</a>'} for drawing by hand.</li>
<li><b>A single layer should be pulled into shape at its corners</b>: press ${k('F')} and right-click for Distort.</li></ul>`,
 try:[['Perspective Crop',tool('pcrop')],['Perspective Planes',tool('plane')],['Perspective Shapes',tool('pshape')]],see:['persp-crop','persp-planes','persp-warp','persp-shapes','fix-persp']},
{id:'persp-crop',title:'Perspective Crop: make a slanted page flat',keys:'perspective crop document scan receipt whiteboard painting sign screen rectify straighten page photo corners',
 body:`<ol><li>Choose <b>Perspective Crop</b> in the toolbar and click the four corners, in any order. <b>Find the corners</b> looks for them by itself.</li>
<li>Pull the corners until they fit. A magnifier shows the exact spot, and the points on the sides move a whole side.</li>
<li>Press ${k('Enter')}. The page is flat and has its true proportions, and all layers went along.</li></ol>
<p>Need a certain size? Type the width and height in the bar at the top first. ${k('Esc')} starts over, ${k('Ctrl+Z')} brings the old picture back.</p>`,
 try:[['Perspective Crop',tool('pcrop')]],see:['persp','fix-persp','transform']},
{id:'persp-planes',title:'Perspective Planes: paint, copy and place on walls',keys:'vanishing point plane wall floor clone stamp poster picture on wall paint in perspective building window texture',
 body:`<ol><li>Choose <b>Perspective Planes</b> and click the four corners of something that is a rectangle in reality: a wall, a window, a floor tile.</li>
<li>Pull the round points until the grid fits. Pull a <b>plus</b> to get the next wall round the corner.</li>
<li>Now work on the walls: the <b>brush</b> and the <b>eraser</b> lie flat on them, the <b>clone stamp</b> copies windows at the right size, even from one wall to the other.</li>
<li><b>Picture…</b> puts a poster, a sign or a texture on the wall. Drag it, also round the corner. It keeps its full quality.</li></ol>
<p><b>Paint in perspective</b> switches the effect on the brushes off for a moment, <b>Stay inside</b> keeps strokes on the wall where they began.</p>`,
 try:[['Perspective Planes',tool('plane')]],see:['persp','heal','draw-guides']},
{id:'persp-warp',title:'Perspective Warp: turn a building or a box',keys:'perspective warp turn rotate building box side wall change angle view distort quad pins straighten',
 body:`<p><b>Edit › Perspective Warp…</b> shows a building, a box or a car from a different side. Each side turns the way it would in reality.</p>
<ol><li><b>1 Mark</b>: drag a box over one side and pull its corners onto the real ones. Pull a <b>plus</b> to add the next side. They stay joined.</li>
<li><b>2 Pull</b>: move the corners or the edges. ${k('Shift')} keeps them straight across or straight up.</li>
<li>Or use the buttons: <b>Upright</b>, <b>Level</b>, <b>Both</b>, and <b>To the front</b>, which shows the chosen side as seen from straight ahead.</li></ol>
<p><b>Keep the border of the picture</b> leaves the edges of the page where they are, so no gaps appear. It stays editable: double-click <b>Perspective warp</b> below the layer.</p>`,
 try:[['Perspective Warp…',menu(['Edit','Perspective Warp…'])]],see:['persp','fix-persp','persp-planes']},
{id:'persp-shapes',title:'Perspective Shapes: houses, stairs and rooms',keys:'perspective shapes box cube house building city street wall stairs roof room background comic manga isometric vanishing point windows bricks 3d draw',
 body:`<p>Draws boxes, walls, stairs, roofs and whole rooms whose edges run to the vanishing points. Made for comics, backgrounds and game art.</p>
<ol><li>Choose <b>Perspective Shapes</b> and a shape in the bar at the top. <b>View</b> sets one, two or three vanishing points, or isometric. The eye button shows the lines, so you can move the vanishing points.</li>
<li>Drag the base on the ground and let go. Move up to set the height and click.</li>
<li>Start on a side or on top of a shape to build on it: a door, a balcony, a roof.</li></ol>
<ul><li><b>Sides</b> puts windows, bricks, planks or squares on them. <b>Color</b>, light, shading and outline are in the bar and in the Inspector.</li>
<li>Click a shape to pull its sides, its height or its place. ${k('Delete')} removes it.</li>
<li>${k('Shift')} makes equal lengths, ${k('Alt')} draws from the middle, ${k('Ctrl')} ignores the shapes below the pointer.</li></ul>
<p>Shapes stay on one layer, and what is farther away goes behind by itself. It is a shape layer, so it stays sharp and the Pen tool can change it. After that it is an ordinary drawing and has no handles any more.</p>`,
 try:[['Perspective Shapes',tool('pshape')]],see:['persp','draw-guides','persp-planes']},
{id:'fix-persp',title:'Fix Perspective: straighten leaning buildings',keys:'fix perspective upright leaning tilted building converging verticals horizon level straighten lens keystone architecture guided',
 body:`<p>Looking up at a building makes it lean back in the photo. <b>Filter › Fix Perspective…</b> stands it upright again.</p>
<ul><li><b>Auto</b> does what most photos need. <b>Level</b> only turns the picture, <b>Upright</b> only straightens what leans, <b>Full</b> does everything as far as it goes.</li>
<li><b>Draw lines</b>: drag along two to four edges that should be upright or level. This is the exact way.</li>
<li>The sliders do the rest by hand. <b>Fill the page</b> makes the picture just large enough that no empty corner shows.</li></ul>
<p>It stays editable: double-click <b>Fix perspective</b> below the layer to change it later.</p>`,
 try:[['Fix Perspective…',menu(['Filter','Fix Perspective…'])]],see:['persp','develop','persp-crop']}]});
H.more({cat:'files',articles:[
{id:'mockup',title:'Mockups: your design on a shirt, mug or phone',keys:'mockup t-shirt mug phone laptop poster billboard box book bag cup vinyl business card pillow badge product preview present',
 body:`<p>Make your design, then open <b>File › Mockup…</b> and pick what it should be on: a T-shirt, bag, mug, can, phone, tablet, laptop, poster, billboard, box, book, paper cup, vinyl sleeve, business cards, pillow or badge.</p>
<ul><li>Drag in the picture to turn it.</li><li>Change the colors, the light, and the size and place of the design.</li><li><b>Create</b> opens the finished picture in a new tab. Your design stays as it is.</li></ul>`,
 try:[['Mockup…',menu(['File','Mockup…'])]],see:['save-export']}]});
H.more({cat:'work',articles:[
{id:'no-ai',get title(){return window.SupNoAI&&window.SupNoAI.on?'Bring AI back':'Remove everything AI'},keys:'no ai remove ai disable turn off artificial intelligence without ai privacy bring back',
 body:`<div class="naiBig"><p>You don’t want AI in your editor? One button takes all of it out: click <b>AI: on</b> at the bottom right, or <b>Remove everything AI</b> on the start screen, in the Edit menu or in the Preferences.</p>
<ul><li>Every AI button, menu, window and help page disappears.</li><li>No AI is loaded any more, and nothing is sent to Claude.</li><li>Everything else stays, and so do your pictures. The sign at the bottom right then says <b>No AI</b>.</li></ul><p>Click the sign to bring it back at any time.</p></div>`,
 try:[['Open it',()=>window.SupNoAI.open()]],see:['prefs','customize']}]});
/* the newest things on top of "What's new" */
const W=H.articles.find(a=>a.id==='whats-new');if(W&&!W._two){W._two=true;const g=(t,l)=>`<h3>${t}</h3><ul>${l.join('')}</ul>`,go=(id,t)=>`<a data-go="${id}">${t||'Learn more'}</a>`;
W.body=g('Quieter',[`<li><b>No more pop-ups about what you just did.</b> Things like “Copied” are written small at the bottom right and fade. A note only comes when something didn’t work or the editor needs something from you, and it goes with your next click.</li>`,`<li>In <b>3D Studio</b> you now see why something didn’t work. These notes used to hide behind the window.</li>`,`<li>New pages are called Untitled-1, Untitled-2 and so on.</li>`])
+g('Plugins',[`<li><b>25 ready-made plugins</b>: QR codes, charts, calendars, photo frames, lightning, a jigsaw puzzle, a confetti brush and more. ${go('plugins')}</li>`,`<li><b>Make your own</b>: the Plugin Maker shows what your code does while you type, and a guide explains it step by step. ${go('make-plugins')}</li>`,`<li><b>Closed off and safe</b>: a plugin can’t reach the internet, your files or other plugins.</li>`])
+g('Perspective',[`<li><b>Perspective Shapes</b>: houses, brick walls, stairs, roofs and whole rooms in two or three drags. ${go('persp-shapes')}</li>`,`<li><b>Perspective Planes</b>: paint, copy and place pictures right on walls and floors. ${go('persp-planes')}</li>`,`<li><b>Perspective Crop</b>: a slanted page or sign becomes flat. ${go('persp-crop')}</li>`,`<li><b>Perspective Warp</b>: turn a building or a box and see it from another side. ${go('persp-warp')}</li>`,`<li><b>Fix Perspective</b>: leaning buildings stand upright, by themselves or along lines you draw. ${go('fix-persp')}</li>`])
+g('Photos',[`<li><b>Develop</b>: light, color, curves, color wheels and 26 looks in one window. ${go('develop')}</li>`,window.SupNoAI&&window.SupNoAI.hide({needs:'depth'})?'':`<li data-ai><b>Photo Lab</b>: a new sky, new light, fog, a blurry background, portraits and 3D photos. ${go('photo-lab')}</li>`,`<li data-ai><b>Select Subject</b> and <b>Remove Background</b> find things by themselves, on your own computer. ${go('ai-select')}</li>`,`<li><b>Merge Photos</b>: panorama, HDR, focus stacking, removing people. ${go('merge-photos')}</li>`,`<li><b>Content-Aware Scale</b> and <b>Match Color</b>. ${go('smart-scale')}</li>`])
+g('Creative',[`<li><b>Mockups</b>: your design on a shirt, a mug, a phone and 13 more. ${go('mockup')}</li>`,`<li><b>Artistic Gallery</b>: 29 styles from pencil to stained glass. ${go('art-gallery')}</li>`,`<li><b>Styles</b>: gold, glass, neon and 46 more looks in one click. ${go('styles')}</li>`,`<li><b>Shape Library</b> with more than 1,300 shapes. ${go('shape-library')}</li>`,`<li><b>Picture to Shapes</b>, <b>Pixel Art</b> and <b>Game Textures</b>. ${go('picture-to-shapes','Shapes')} · ${go('pixel-art','Pixel art')} · ${go('textures','Textures')}</li>`])
+g('For everybody who knows Photoshop',[`<li><b>Photoshop keys</b>: one switch, and your fingers find everything. ${go('ps-keys')}</li>`,`<li><b>All 27 blend modes</b>, now with Dissolve, Linear Burn, Vivid Light, Linear Light, Pin Light, Hard Mix, Subtract, Divide, Darker and Lighter Color. ${go('blend')}</li>`,`<li><b>Merge Visible</b>, <b>Stamp Visible</b>, <b>Auto Tone</b> and <b>Auto Color</b>.</li>`])
+g('Painting',[`<li><b>Quicker hands</b>: strokes end exactly where you lift the pen, and holding ${k('Space')} moves the box or shape you are drawing.</li>`,`<li><b>Paint that mixes like real paint</b>. ${go('mixer')}</li>`,`<li><b>Even shapes</b> when you hold still, the <b>Quick Box</b>, and brush size by dragging. ${go('feel')}</li>`,`<li><b>Perspective guides</b> that strokes can follow, and <b>seamless patterns</b>. ${go('draw-guides','Guides')} · ${go('seamless','Patterns')}</li>`,`<li><b>Turn the page</b>, the <b>Navigator</b> and <b>Fresh Eyes</b>. ${go('turn-view')}</li>`,`<li><b>Timelapse</b> videos of your drawing. ${go('timelapse')}</li>`])
+g('Layers',[`<li><b>Shadow and Reflection</b> on the floor. ${go('cast-shadow')}</li>`,`<li><b>Blend If</b>, <b>Layer Comps</b> and <b>Channels</b>. ${go('blend-if','Blend If')} · ${go('comps','Comps')} · ${go('channels','Channels')}</li>`])
+`<div data-ai><h3>Your choice</h3><ul><li><b>Remove everything AI</b> with one button, if you don’t want it. ${go('no-ai')}</li></ul></div>`
+'<h3>Before that</h3>'+W.body}}
boot();
})();
