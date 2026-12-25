/* "How to make a plugin": the text and all the examples.
   Used three times: by the page in the editor and by the Plugin Maker (supreme-plugui.js), and by how-to-make-plugins.html, which tools/how-to-page.py writes from it.
   A chapter is {id, icon, title, body}. In a body, <x-code id="…"></x-code> shows an example that can be tried, <x-snip>…</x-snip> a few lines to look at.
   Every example has to run: tests/plug3.py tries them all. Exposes window.SupPlugDocs. */
(function(){
"use strict";
const EXAMPLES=[
{id:'first',title:'Your first filter',kind:'filter',icon:'sliders-horizontal',about:'Makes a picture warmer. The shortest useful plugin',code:`plugin({
  name: 'Warmer',
  version: '1.0',
  author: 'Your name',
  about: 'Makes a picture warmer.'
});

filter({
  name: 'Warmer',
  controls: {
    amount: { label: 'Amount', min: 0, max: 100, start: 40 }
  },
  run(image, set) {
    const d = image.data;              // red, green, blue, alpha, red, green, …
    for (let i = 0; i < d.length; i += 4) {
      d[i]     += set.amount;          // more red
      d[i + 2] -= set.amount;          // less blue
    }
  }
});
`},
{id:'splash',title:'A filter that looks at colors',kind:'filter',icon:'palette',about:'Everything turns gray except one color',code:`plugin({
  name: 'Color Splash',
  version: '1.0',
  author: 'Your name',
  about: 'Everything turns gray, except one color.'
});

filter({
  name: 'Color Splash',
  controls: {
    keep:  { label: 'Color that stays', color: '#ff7a3c' },
    width: { label: 'How exact', min: 5, max: 120, start: 40, tip: 'Small: only this very color' },
    soft:  { label: 'Soft edge', min: 1, max: 60, start: 20 }
  },
  run(image, set) {
    const [wanted] = toHsl(rgb(set.keep));          // the place on the color wheel, 0 to 360

    image.each((r, g, b) => {
      const [hue, strength] = toHsl(r, g, b);
      const gray = r * 0.299 + g * 0.587 + b * 0.114;

      // how far is this color away on the wheel?
      let far = Math.abs(hue - wanted);
      if (far > 180) far = 360 - far;

      // 1: keep the color, 0: gray
      let keep = clamp((set.width + set.soft - far) / set.soft, 0, 1);
      if (strength < 12) keep = 0;

      return [mix(gray, r, keep), mix(gray, g, keep), mix(gray, b, keep)];
    });
  }
});
`},
{id:'controls',title:'Every kind of control',kind:'filter',icon:'list',about:'Sliders, colors, lists, checkboxes and text, all in one filter',code:`plugin({ name: 'All Controls', about: 'Shows every kind of control.' });

filter({
  name: 'All Controls',
  controls: {
    size:    { label: 'Size', min: 4, max: 200, start: 60, px: true, tip: 'px: true, because it is measured in pixels' },
    see:     { label: 'Strength', min: 0, max: 1, start: 0.7, step: 0.05 },
    tint:    { label: 'Color', color: '#ffcc00' },
    more:    { heading: 'Shape' },
    shape:   { label: 'Shape', options: [['round', 'Round'], ['square', 'Square']], start: 'round' },
    corner:  { label: 'Round corners', on: true, when: { shape: 'square' } },
    words:   { label: 'Text', text: 'Hello', lines: 2 },
    hint:    { note: '“Round corners” only shows up when Square is chosen. That is what “when” does.' }
  },
  run(image, set) {
    const c = image.canvas(), g = c.getContext('2d');
    g.globalAlpha = set.see;
    g.fillStyle = set.tint;
    for (let y = set.size; y < image.height; y += set.size * 2) {
      for (let x = set.size; x < image.width; x += set.size * 2) {
        g.beginPath();
        if (set.shape === 'round') g.arc(x, y, set.size / 2, 0, Math.PI * 2);
        else g.roundRect(x - set.size / 2, y - set.size / 2, set.size, set.size, set.corner ? set.size / 5 : 0);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    g.fillStyle = '#ffffff';
    g.font = \`bold \${set.size}px sans-serif\`;
    set.words.split('\\n').forEach((line, i) => g.fillText(line, set.size / 2, set.size * (1.2 + i * 1.1)));
    return c;                                      // a canvas is fine as an answer, too
  }
});
`},
{id:'shader',title:'A filter for the graphics card',kind:'filter',icon:'waves',about:'Under water, live while you drag',code:`plugin({
  name: 'Under Water',
  version: '1.0',
  author: 'Your name',
  about: 'The picture as if it lay under water. Runs on the graphics card.'
});

filter({
  name: 'Under Water',
  controls: {
    wave:  { label: 'Height of the waves', min: 0, max: 80, start: 14, px: true },
    wide:  { label: 'Width of the waves', min: 10, max: 400, start: 120, px: true },
    tint:  { label: 'Color of the water', color: '#1f8fb5' },
    deep:  { label: 'How deep', min: 0, max: 1, start: 0.35 },
    light: { label: 'Light on the ground', on: true }
  },
  shader: \`
    // this runs once for every pixel. p is the place of the pixel
    vec4 color(vec2 p) {
      vec2 q = p / set.wide;
      vec2 move = vec2(noise(q + seed), noise(q + 40.0)) - 0.5;
      vec4 c = picture(p + move * set.wave * 2.0);      // look a little to the side

      if (set.light) {
        float n = abs(noise(q * 1.7 + move * 2.0) - 0.5);
        c.rgb += smoothstep(0.06, 0.0, n) * 0.35;
      }
      c.rgb = mix(c.rgb, c.rgb * 0.4 + set.tint * 0.6, set.deep * (0.4 + p.y / size.y));
      return c;
    }\`
});
`},
{id:'generator',title:'A generator',kind:'generator',icon:'sun',about:'Draws rays on a layer that can be changed later',code:`plugin({
  name: 'Sunburst',
  version: '1.0',
  author: 'Your name',
  about: 'Rays for posters and comics.',
  icon: 'sun'
});

generator({
  name: 'Sunburst',
  controls: {
    rays:   { label: 'Rays', min: 4, max: 90, start: 24 },
    x:      { label: 'Middle, sideways', min: 0, max: 100, start: 50 },
    y:      { label: 'Middle, up and down', min: 0, max: 100, start: 60 },
    twist:  { label: 'Twist', min: -100, max: 100, start: 0 },
    one:    { label: 'Color 1', color: '#ffd24a' },
    two:    { label: 'Color 2', color: '#ff7f3f' },
    clear:  { label: 'Only the rays', on: false }
  },
  draw(g, set, info) {
    // g is the drawing context of a canvas, info.width and info.height are the size of the page
    const x = info.width * set.x / 100, y = info.height * set.y / 100;
    const far = Math.hypot(info.width, info.height), step = Math.PI / set.rays;

    if (!set.clear) {
      g.fillStyle = set.one;
      g.fillRect(0, 0, info.width, info.height);
    }
    g.fillStyle = set.two;
    for (let i = 0; i < set.rays; i++) {
      const a = i * step * 2, t = set.twist / 100;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + Math.cos(a + t) * far / 2, y + Math.sin(a + t) * far / 2, x + Math.cos(a) * far, y + Math.sin(a) * far);
      g.lineTo(x + Math.cos(a + step) * far, y + Math.sin(a + step) * far);
      g.quadraticCurveTo(x + Math.cos(a + step + t) * far / 2, y + Math.sin(a + step + t) * far / 2, x, y);
      g.fill();
    }
  }
});
`},
{id:'command',title:'A command',kind:'command',icon:'play',about:'Finds the main colors and puts them on a new layer',code:`plugin({
  name: 'Palette Strip',
  version: '1.0',
  author: 'Your name',
  about: 'Finds the main colors of the picture and puts them on a layer.'
});

command({
  name: 'Palette Strip',
  controls: {
    count: { label: 'How many colors', min: 2, max: 12, start: 6 }
  },
  async run(app, set) {
    // the whole page as a picture. A small copy is enough to look at the colors
    const picture = await app.picture();
    const small = picture.resize(80, 80);

    // similar colors are counted together
    const boxes = new Map();
    small.each((r, g, b) => {
      const key = [r, g, b].map((v) => Math.round(v / 40)).join();
      const box = boxes.get(key) || { n: 0, r: 0, g: 0, b: 0 };
      box.n++; box.r += r; box.g += g; box.b += b;
      boxes.set(key, box);
    });
    const best = [...boxes.values()].sort((a, b) => b.n - a.n).slice(0, set.count)
      .map((c) => hex(c.r / c.n, c.g / c.n, c.b / c.n));
    console.log('Colors:', best);

    // draw them side by side at the bottom of the page
    const { width, height } = app.page, high = Math.round(height / 6);
    const c = newCanvas(width, high), g = c.getContext('2d');
    best.forEach((color, i) => {
      g.fillStyle = color;
      g.fillRect(i * width / best.length, 0, width / best.length + 1, high);
    });
    await app.addLayer('Palette', c, { x: 0, y: height - high });
    app.say('The first color is ' + best[0]);
  }
});
`},
{id:'saveall',title:'A command that asks and saves files',kind:'command',icon:'download',about:'Saves every layer as a picture, all in one ZIP file',code:`plugin({
  name: 'Save Layers',
  version: '1.0',
  author: 'Your name',
  about: 'Saves every visible layer as its own picture.'
});

command({
  name: 'Save Layers',
  async run(app) {
    const layers = app.layers.filter((l) => l.visible && l.kind !== 'folder' && l.kind !== 'adjustment');

    // ask() shows a small window and waits. Cancel gives back null
    const set = await app.ask({
      title: 'Save Layers',
      text: 'Layers to save: ' + layers.length,
      ok: 'Save',
      controls: {
        kind:  { label: 'Save as', options: [['png', 'PNG'], ['webp', 'WebP'], ['jpg', 'JPEG']] },
        names: { label: 'Begin the names with', text: app.store.get('names', '') }
      }
    });
    if (!set) return;
    await app.store.set('names', set.names);       // remembered for the next time

    const files = [];
    for (const layer of layers) {
      await app.progress(files.length / layers.length, layer.name);
      const picture = await app.read(layer, { look: true });
      files.push({ name: set.names + layer.name + '.' + set.kind, data: await encode(picture, set.kind) });
    }
    await app.saveAll(files, app.page.name + ' layers');
    app.say('Pictures saved: ' + files.length);
  }
});
`},
{id:'panel',title:'A panel',kind:'panel',icon:'layout-dashboard',about:'A small window that stays open while you work',code:`plugin({
  name: 'Page Info',
  version: '1.0',
  author: 'Your name',
  about: 'Shows how large the page is, and how large it can be printed.',
  icon: 'ruler'
});

panel({
  name: 'Page Info',
  height: 120,
  controls: {
    dpi: { label: 'Print with', options: [['300', '300 dpi (sharp)'], ['150', '150 dpi (poster)'], ['72', '72 dpi (large banner)']] },
    cross: {
      label: 'Mark the middle', icon: 'crosshair',
      async run(app) {                               // a control with run() is a button
        const { width, height } = app.page;
        const c = newCanvas(width, height), g = c.getContext('2d');
        g.strokeStyle = app.colors.fore;
        g.lineWidth = Math.max(1, width / 500);
        g.beginPath();
        g.moveTo(width / 2, 0); g.lineTo(width / 2, height);
        g.moveTo(0, height / 2); g.lineTo(width, height / 2);
        g.stroke();
        await app.addLayer('Middle', c);
      }
    }
  },
  // drawn when the panel opens, when a control is changed and when the page or the colors change
  draw(g, set, info) {
    const { width, height } = info.page, inch = (n) => (n / +set.dpi).toFixed(1);
    const lines = [
      ['Size', \`\${width} × \${height}\`],
      ['Megapixels', (width * height / 1e6).toFixed(1)],
      ['Printed', \`\${inch(width)} × \${inch(height)} inches\`],
      ['In cm', \`\${(width / +set.dpi * 2.54).toFixed(1)} × \${(height / +set.dpi * 2.54).toFixed(1)}\`]
    ];
    g.font = '13px sans-serif';
    lines.forEach(([name, value], i) => {
      const y = 26 + i * 24;
      g.textAlign = 'left';  g.fillStyle = '#9a9ca6'; g.fillText(name, 12, y);
      g.textAlign = 'right'; g.fillStyle = '#ffffff'; g.fillText(value, info.width - 12, y);
    });
  }
});
`},
{id:'tool',title:'A tool',kind:'tool',icon:'pencil',about:'A pen that draws a row of dots',code:`plugin({
  name: 'Dotted Pen',
  version: '1.0',
  author: 'Your name',
  about: 'Draws dots instead of a line.'
});

tool({
  name: 'Dotted Pen',
  icon: 'grip',
  controls: {
    gap:  { label: 'Distance', min: 100, max: 500, start: 180 },
    ring: { label: 'Only rings', on: false }
  },
  start(g, stroke) {
    stroke.rest = 0;                               // your own notes go on “stroke”
  },
  // called again and again while the pen moves
  draw(g, from, to, stroke, set) {
    const step = stroke.size * set.gap / 100;
    const length = Math.hypot(to.x - from.x, to.y - from.y);

    stroke.rest += length;
    while (stroke.rest >= step) {
      stroke.rest -= step;
      const t = length ? 1 - stroke.rest / length : 1;
      g.beginPath();
      g.arc(mix(from.x, to.x, t), mix(from.y, to.y, t), stroke.size / 2 * to.pressure, 0, Math.PI * 2);
      if (set.ring) { g.lineWidth = stroke.size / 8; g.stroke(); } else g.fill();
    }
  }
});
`},
{id:'format',title:'A file format',kind:'format',icon:'file',about:'Saves the picture as letters in a text file',code:`plugin({
  name: 'Letters Picture',
  version: '1.0',
  author: 'Your name',
  about: 'Saves the picture as letters in a text file.'
});

format({
  name: 'Letters',
  ending: 'txt',
  controls: {
    wide: { label: 'Letters per line', min: 20, max: 300, start: 100 },
    flip: { label: 'For a dark background', on: false }
  },
  // write() gets the picture and gives back the content of the file: a text or a list of bytes.
  // read(bytes) would do the opposite: get the bytes, give back a Picture
  write(image, set) {
    const signs = set.flip ? ' .:-=+*#%@' : '@%#*+=-:. ';
    // letters are about twice as high as they are wide
    const small = image.resize(set.wide, Math.max(1, Math.round(set.wide * image.height / image.width / 2)));
    const lines = [];
    for (let y = 0; y < small.height; y++) {
      let line = '';
      for (let x = 0; x < small.width; x++) line += signs[Math.round(small.light(x, y) / 255 * (signs.length - 1))];
      lines.push(line);
    }
    return lines.join('\\n');
  }
});
`}
];
const KIND=[['filter','Filter','sliders-horizontal','Changes a picture','Warmer colors, a wet window, glitch art'],['generator','Generator','shapes','Draws something new on its own layer, which can be changed later','A QR code, a chart, a calendar'],['command','Command','play','Does a job from start to finish','Save all layers, cut a photo into a grid'],['panel','Panel','layout-dashboard','A small window that stays open while you work','A contrast checker, a color wheel'],['tool','Tool','pencil','Something to draw with','A dotted pen, a confetti brush'],['format','File format','file','Opens or saves another kind of file','TGA for games, letters in a text file']];
const rows=(l,head)=>'<table class="pdT">'+(head?'<thead><tr>'+head.map(h=>`<th scope="col">${h}</th>`).join('')+'</tr></thead>':'')+'<tbody>'+l.map(r=>'<tr>'+r.map((c,i)=>i?`<td>${c}</td>`:`<th scope="row">${c}</th>`).join('')+'</tr>').join('')+'</tbody></table>',c=(t)=>'<code>'+t.replace(/&/g,'&amp;').replace(/</g,'&lt;')+'</code>';
const CHAPTERS=[
{id:'start',icon:'puzzle',title:'What a plugin is',body:`<p class="pdLead">A plugin teaches the editor something new. It is one small text file written in JavaScript, and everything you need to make one is already here.</p>
<p>You don’t have to install anything. Open <b>Plugins › Make a Plugin…</b>, change an example, and watch the picture change with it.</p>
<h3>Six things a plugin can add</h3>
<table class="pdT"><tbody>${KIND.map(k=>`<tr><th scope="row"><x-ic n="${k[2]}"></x-ic>${k[1]}</th><td>${k[3]}</td><td class="pdDim">${k[4]}</td></tr>`).join('')}</tbody></table>
<p>One file can add as many of these as you like.</p>
<h3>Do I have to know how to program?</h3>
<p>A little JavaScript helps, but you can get far by changing numbers and names in the examples. If a word is new to you, look for it in the last chapter, <a href="#reference">Everything at a glance</a>.</p>`},
{id:'first',icon:'square-play',title:'Your first plugin in five steps',body:`<ol class="pdSteps">
<li><b>Open the Plugin Maker.</b> It is in the menu under <b>Plugins › Make a Plugin…</b> The code is on the left, the result on the right.</li>
<li><b>Take this example.</b> Press <b>Try it</b> below it.</li>
<li><b>Move the slider</b> on the right. The picture gets warmer. If a page with a picture is open, you see your own picture there.</li>
<li><b>Change something in the code.</b> Swap the ${c('+=')} and the ${c('-=')}, and the picture gets colder. The preview follows while you type.</li>
<li><b>Press Add to my plugins.</b> From now on it is in the menu under <b>Plugins</b>, today and tomorrow.</li></ol>
<x-code id="first"></x-code>
<h3>What the lines mean</h3>
${rows([[c('plugin({ … })'),'Says what the plugin is called, who made it and what it does. This is shown in the list of plugins.'],[c('filter({ … })'),'Adds a filter. It gets its own window with a preview, and its own entry in the menu.'],[c('controls'),'What people can set. Every line becomes a slider, a color or a list.'],[c('run(image, set)'),`Does the work. ${c('image')} is the picture, ${c('set')} holds the settings: ${c('set.amount')} is where the slider stands.`],[c('image.data'),'A very long list of numbers from 0 to 255. Four of them belong to one pixel: red, green, blue, and how solid it is.']])}
<p>You don’t have to stop at 0 or 255: larger and smaller numbers are cut off by themselves.</p>`},
{id:'controls',icon:'sliders-horizontal',title:'Sliders, colors and other controls',body:`<p class="pdLead">You say what can be set, the editor draws the window. All controls look and work like the rest of the program.</p>
${rows([['Slider',c("size: { label: 'Size', min: 1, max: 100, start: 20 }"),'a number'],['Color',c("tint: { label: 'Color', color: '#ff8800' }"),"text like '#ff8800'"],['List',c("look: { label: 'Look', options: ['Soft', 'Hard'] }"),'the chosen text'],['List with other names',c("look: { label: 'Look', options: [['a', 'Soft'], ['b', 'Hard']] }"),"'a' or 'b'"],['Checkbox',c("mirror: { label: 'Mirror it', on: false }"),'true or false'],['Text',c("title: { label: 'Title', text: 'Hello', lines: 3 }"),'the text'],['File',c("data: { label: 'File', file: '.csv' }"),'null, or { name, bytes }'],['Heading',c("more: { heading: 'More' }"),''],['Explanation',c("hint: { note: 'Good to know …' }"),''],['Button',c("go: { label: 'Go', icon: 'play', run(app, set) { … } }"),'only in panels']],['Control','What you write','What you get from it'])}
<h3>Good to know</h3>
<ul><li>${c('step: 0.1')} makes a slider finer, ${c('tip: \'…\'')} shows a hint.</li>
<li>${c("when: { look: 'b' }")} shows a control only when another one has this value.</li>
<li>${c('px: true')} belongs to every slider that is measured in pixels. The preview works on a smaller picture, and the editor then makes the value smaller as well.</li></ul>
<x-code id="controls"></x-code>`},
{id:'filters',icon:'image',title:'Filters',body:`<p class="pdLead">A filter gets a picture and gives one back. People can put it on a layer and change the settings again later.</p>
<h3>Three ways to work on the picture</h3>
<p><b>1. The list of numbers</b> is the fastest. Use it for everything that looks at one pixel at a time.</p>
<x-snip>for (let i = 0; i < image.data.length; i += 4) {
  image.data[i] = 255 - image.data[i];      // turns the red around
}</x-snip>
<p><b>2. Pixel by pixel with ${c('each')}</b> is easier to read:</p>
<x-snip>image.each((r, g, b, a, x, y) => [b, g, r]);        // swaps red and blue</x-snip>
<p><b>3. A canvas</b> is best for drawing, turning and mixing. You can do everything with it that a <a href="https://developer.mozilla.org/docs/Web/API/CanvasRenderingContext2D" target="_blank" rel="noopener noreferrer">canvas in the browser</a> can do.</p>
<x-snip>const c = image.canvas(), g = c.getContext('2d');
g.fillText('Hello', 20, 40);
return c;</x-snip>
<x-code id="splash"></x-code>
<h3>Rules for filters</h3>
<ul><li><b>The size stays the same.</b> The picture you give back has to be as large as the one you got.</li>
<li><b>Chance has to be repeatable.</b> Use ${c('const random = randomFrom(info.seed)')} and then ${c('random()')} instead of ${c('Math.random()')}. Otherwise the picture looks different every time it is drawn.</li>
<li><b>Tell how far you are</b> when it takes long: ${c('info.progress(0.5)')} moves the bar to the middle.</li>
<li>${c('info.preview')} is true while somebody moves a slider. You may work a little less exactly then.</li></ul>`},
{id:'shaders',icon:'zap',title:'Fast filters for the graphics card',body:`<p class="pdLead">A shader is a tiny program that the graphics card runs for all pixels at the same time. That makes it so fast that the picture follows the slider at once.</p>
<p>Write ${c('shader')} instead of ${c('run')}. The language is GLSL and looks a lot like JavaScript, but every variable says what it is: ${c('float')} is a number, ${c('vec2')} two numbers, ${c('vec4')} four. Numbers need a point: ${c('2.0')}, not ${c('2')}.</p>
<p>Your part is one function: <b>which color does the pixel at this place get?</b></p>
<x-snip>vec4 color(vec2 p) {
  return picture(p);              // the picture as it is
}</x-snip>
${rows([[c('picture(p)'),'The color of the picture at a place. Red, green, blue and alpha go from 0.0 to 1.0'],[c('blurred(p, 20.0)'),'The same, softened over about 20 pixels'],[c('size'),'Width and height: size.x and size.y'],[c('set.name'),'The settings. A slider is a float, a color a vec3, a checkbox a bool. A list is an int that counts from 0'],[c('seed'),'A number that stays the same for one filter'],[c('noise(q)  fbm(q)  hash(q)'),'Soft noise, clouds, and pure chance, all from 0.0 to 1.0'],[c('lum(c.rgb)'),'How light a color is']])}
<x-code id="shader"></x-code>
<p>A generator can be a shader, too. It just has no ${c('picture()')}. The ready-made plugin <b>Fractals</b> is made this way.</p>`},
{id:'generators',icon:'shapes',title:'Generators',body:`<p class="pdLead">A generator draws something new on a layer of its own. The layer remembers how it was made: a double-click in the Layers panel opens the window again.</p>
<x-code id="generator"></x-code>
<ul><li>You draw with ${c('g')}, the drawing context of a <a href="https://developer.mozilla.org/docs/Web/API/CanvasRenderingContext2D" target="_blank" rel="noopener noreferrer">canvas</a>. ${c('info.width')} and ${c('info.height')} say how much room there is.</li>
<li><b>Measure everything from the size of the page,</b> for example ${c('info.width / 20')}. Then it looks the same on a small and on a large page.</li>
<li>Without ${c('size')}, the drawing covers the whole page. With ${c('size: { width: 600, height: 600 }')} it is a thing you can move around, like a QR code. If somebody makes it larger later, it is drawn again and stays sharp.</li></ul>`},
{id:'commands',icon:'play',title:'Commands',body:`<p class="pdLead">A command does a whole job: it can look at the page, add and change layers, ask questions and save files. Everything it does is one step in the history, so one Undo takes it all back.</p>
<x-code id="command"></x-code>
<h3>What is “await”?</h3>
<p>The plugin asks the editor for something and has to wait until it is done. ${c('await')} means “wait for this”. Two rules: write ${c('async run(app, set)')}, and put ${c('await')} in front of everything that begins with ${c('app.')} and does something.</p>
<h3>Questions, progress, files</h3>
<x-code id="saveall"></x-code>
<p>If your command stops with a mistake, everything it has changed is taken back by itself.</p>`},
{id:'panels',icon:'layout-dashboard',title:'Panels',body:`<p class="pdLead">A panel is a small window that stays open beside your work. It can have controls, buttons, and a picture you draw yourself.</p>
<x-code id="panel"></x-code>
<ul><li>${c('draw(g, set, info)')} paints the picture. It is called again when a control, the page or the chosen colors change. The colors are in ${c('info.fore')} and ${c('info.back')}.</li>
<li>${c('click(at, app, set)')} is called when somebody clicks into the picture. ${c('at.x')} and ${c('at.y')} say where.</li>
<li>${c('change(app, set, name)')} is called when a control was changed, if you want to do more than draw.</li></ul>`},
{id:'tools',icon:'pencil',title:'Tools to draw with',body:`<p class="pdLead">Your tool gets a button in the toolbar. While somebody draws, the editor tells you where the pen goes, and you paint.</p>
<x-code id="tool"></x-code>
${rows([[c('from, to'),'One little piece of the line: where the pen was and where it is now. Both have x, y and pressure (1 with a mouse)'],[c('stroke.size'),'The size of the brush'],[c('stroke.color, stroke.back'),'The two chosen colors'],[c('stroke.points'),'All the places so far'],[c('stroke.random()'),'A number from 0 to 1 by chance'],[c('start(g, stroke, set)'),'Is called once when the pen touches the page'],[c('end(g, stroke, set)'),'Is called once when it is lifted']])}
<p>If you paint far away from the pen, say how far with ${c('reach: 200')}. Then the preview is large enough while the line is drawn.</p>`},
{id:'formats',icon:'file',title:'File formats',body:`<p class="pdLead">With a format, the editor learns to open or save another kind of file.</p>
<x-code id="format"></x-code>
<ul><li>${c('write(image, set)')} gives back a text or a list of bytes (${c('Uint8Array')}). It shows up in the menu as <b>Save as …</b></li>
<li>${c('read(bytes, name)')} gets the bytes of a file and gives back a ${c('new Picture(width, height)')} whose ${c('data')} you have filled. From then on, such files open like any other picture.</li></ul>
<p>The ready-made plugin <b>Game Picture Formats</b> does both for TGA, QOI and PPM. You can look at its code: open it in <b>Plugins › Browse Plugins…</b> and press <b>See the code</b>.</p>`},
{id:'mistakes',icon:'triangle-alert',title:'When it doesn’t work',body:`<p class="pdLead">The Plugin Maker shows the line with the mistake in red and says what is wrong. Click on the message to jump there.</p>
<p>${c('console.log(\'x is\', x)')} writes into <b>Messages</b>. That is the quickest way to find out what your code is really doing.</p>
${rows([['“x is not defined”, “Can’t find variable: x”','A name is misspelled, or it was never given a value with const or let.'],['“Unexpected token”','A bracket, a comma or a quotation mark is missing, often in the line above.'],['“await is only valid in async functions”','Write async in front of run.'],['“Cannot read properties of undefined”','Something you use doesn’t exist, for example set.amout instead of set.amount.'],['“gave back a picture of another size”','A filter has to keep the size of the picture.'],['“It didn’t answer”','A loop never ends. Look at every while.'],['The picture turns out empty','Is alpha 0? A new Picture is see-through until you give the pixels an alpha of 255.'],['It looks different every time','Use randomFrom(info.seed) instead of Math.random().'],['A pixel size is wrong in the preview','The slider needs px: true.']])}`},
{id:'share',icon:'share-2',title:'Share your plugin',body:`<ol class="pdSteps"><li>Fill in ${c('plugin({ … })')}: a name, a version, your name, and one sentence about what it does.</li>
<li>Press <b>Save as a file…</b> in the Plugin Maker. You get a file that ends in ${c('.js')}.</li>
<li>Send it to a friend. They choose <b>Plugins › Install from a File…</b>, or simply drop the file onto the page.</li></ol>
<p>If you change something later, raise the version and send the file again. It takes the place of the old one, and the settings are kept.</p>
<h3>Put it into the editor for everyone</h3>
<p>The editor is open source, and good plugins are welcome in the list of ready-made ones:</p>
<ol class="pdSteps"><li>Open <a href="https://github.com/manban858-ops/supreme-image-editor" target="_blank" rel="noopener noreferrer">the project on GitHub</a> and make your own copy with <b>Fork</b>.</li><li>Put your file into the folder ${c('src/plugins')}.</li><li>Send it with a <b>pull request</b>. Say in a sentence or two what it does, and add a picture.</li></ol>`},
{id:'safety',icon:'lock',title:'Are plugins safe?',body:`<p class="pdLead">Yes. A plugin runs in a closed room of its own. That is why you can try one from a stranger without worrying.</p>
<ul class="pdNo"><li>It can’t reach the internet, so your pictures stay with you.</li><li>It can’t see your files, passwords, other tabs or other plugins.</li><li>It can only do something while you are using it, and only what is listed on this page.</li><li>It can’t save programs or web pages, only pictures, texts and data.</li><li>If it hangs, you can stop it. The editor keeps running.</li></ul>
<p>For you as an author this means: ${c('fetch')}, ${c('document')}, ${c('window')}, ${c('localStorage')} and ${c('import')} don’t exist in a plugin. If you need a library, copy its code into your file. To remember something, use ${c('app.store')}.</p>`},
{id:'reference',icon:'book-open',title:'Everything at a glance',body:`<h3>What a file can contain</h3>
${rows([[c('plugin({ name, version, author, about, icon })'),'Once per file. The icons are those of <a href="https://lucide.dev/icons" target="_blank" rel="noopener noreferrer">Lucide</a>; the most common ones are included.'],[c('filter({ name, controls, run(image, set, info) })'),`Or with ${c('shader')} instead of run. ${c('preview: 500')} makes the preview smaller when it is slow.`],[c('generator({ name, controls, size, draw(g, set, info) })'),`Or with ${c('shader')}. ${c('size')} may also be a function: ${c('size(set, page)')}.`],[c('command({ name, about, controls, async run(app, set) })'),'With controls, a window comes up first.'],[c('panel({ name, height, controls, draw, click, change })'),`${c('height')} is the height of the picture in pixels.`],[c('tool({ name, icon, reach, controls, start, draw, end })'),`${c('reach')} says how far from the pen it may paint.`],[c('format({ name, ending, controls, read, write })'),`${c('ending')} without the point: ${c("ending: 'tga'")}. One of read and write is enough.`]])}
<h3>A picture</h3>
${rows([[c('new Picture(width, height)'),'A new, see-through picture'],[c('image.width  image.height  image.data'),'Its size and its numbers'],[c('image.get(x, y)'),'[red, green, blue, alpha]. Outside of the picture you get the nearest pixel'],[c('image.set(x, y, r, g, b, a)'),'Changes one pixel'],[c('image.light(x, y)'),'How light it is there, 0 to 255'],[c('image.each((r, g, b, a, x, y) => […])'),'Goes through all pixels'],[c("image.fill('#ff0000')"),'One color everywhere'],[c('image.copy()  image.blur(8)'),'A copy, a soft copy'],[c('image.resize(w, h)  image.crop(x, y, w, h)'),'Another size, a part of it'],[c('image.canvas()  Picture.from(canvas)'),'To a canvas and back']])}
<h3>info (in run and draw)</h3>
${rows([[c('info.width  info.height'),'The size of the picture or the page'],[c('info.preview  info.scale'),'Is this only the preview? How much smaller is it?'],[c('info.seed'),'For randomFrom()'],[c('info.fore  info.back'),'The chosen colors'],[c('info.progress(0.5, \'Half way\')'),'Shows how far it is']])}
<h3>app (in commands and panels)</h3>
${rows([[c('app.page'),'{ name, width, height }'],[c('app.colors'),'{ fore, back }'],[c('app.layers  app.layer'),'All layers from top to bottom, and the chosen one. Each has id, name, kind, visible, opacity (0 to 100), blend, x, y, width, height, locked, folder'],[c('await app.picture()'),'The whole page as a Picture. With { x, y, width, height } only a part'],[c('await app.read(layer)'),'One layer, as large as the page. { look: true } includes its effects and masks'],[c('await app.write(layer, picture, { x, y })'),'Gives a layer a new picture'],[c('await app.addLayer(name, picture, { x, y, opacity, blend })'),'A new layer from a Picture or a canvas'],[c('await app.addText(text, { x, y, size, color, font, bold, align, width })'),'A text layer that can be edited'],[c('await app.change(layer, { name, opacity, visible, blend, x, y, locked })'),'Changes a layer'],[c('app.remove  app.duplicate  app.moveLayer(layer, { above })  app.folder(name, layers)'),'Tidies up layers'],[c('await app.selection()'),'null or a Picture: alpha says what is selected. bounds tells where it is'],[c('await app.select(…)'),'A Picture, { x, y, width, height }, or null for nothing'],[c('await app.resizePage(w, h, { at: \'top left\', color })'),'Makes the page larger or smaller'],[c('await app.newPage(w, h, { name, color, picture })'),'Opens a new page in its own tab'],[c('await app.setColors({ fore, back })'),'Chooses the foreground and background color'],[c('await app.ask({ title, text, ok, controls })'),'Asks something. null when it was cancelled'],[c('app.say(text)  await app.show({ title, text, picture })'),'A short message, a window with text or a picture'],[c('await app.save(name, data)  await app.saveAll([{ name, data }], zipName)'),'Saves a text, bytes or a picture'],[c('await app.progress(0.5, \'Half way\')'),'Shows how far it is, and lets people stop it'],[c('app.store.get(name, otherwise)  await app.store.set(name, value)'),'Remembers something until the next time']])}
<h3>Little helpers</h3>
${rows([[c('clamp(v, 0, 255)  mix(a, b, 0.5)'),'Keeps a number in bounds, mixes two numbers'],[c("rgb('#ff8800')  hex(255, 136, 0)"),'[255, 136, 0] and back'],[c('hsl(30, 100, 50)  toHsl(r, g, b)'),'Hue 0 to 360, strength and lightness 0 to 100'],[c('randomFrom(seed)  noise(x, y, seed)'),'Repeatable chance, soft noise from 0 to 1'],[c('newCanvas(w, h)'),'A canvas to draw on'],[c("await encode(picture, 'png')"),'The bytes of a png, jpg or webp file'],[c('console.log(…)'),'Writes into Messages']])}`}
];
window.SupPlugDocs={CHAPTERS,EXAMPLES,KIND,example:(id)=>EXAMPLES.find(e=>e.id===id)||null};
})();
