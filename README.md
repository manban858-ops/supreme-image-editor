# Supreme Image Editor

An image editor that runs entirely in the browser: layers, brushes, photo tools, vector shapes, text, comics, animation and a 3D studio. There is nothing to install and no account. Your pictures stay on your computer.

> **This project is vibe-coded.** An AI wrote the code: [Claude](https://claude.com), made by Anthropic. The ideas, the wishes, the trying out and the bug reports come from a human, [manban858-ops](https://github.com/manban858-ops). Fonts, 3D models, icons and libraries made by other people are listed in [THIRD-PARTY.md](THIRD-PARTY.md).

**[Open the editor](https://manban858-ops.github.io/supreme-image-editor/)**

![The editor with a street drawn with the Perspective Shapes tool](docs/editor.jpg)

![The 3D Studio with one of the ready-made scenes](docs/3d-studio.jpg)

## Plugins

**Plugins › Browse Plugins…** has 25 of them ready: QR codes, charts, calendars, photo frames, lightning, a jigsaw puzzle, a confetti brush and more.

![The window with the ready-made plugins](docs/plugins.jpg)

**Make your own:** a plugin is one small JavaScript file, and the editor has everything you need to write one. This is a complete plugin:

```js
plugin({ name: 'Warmer', version: '1.0', author: 'Your name', about: 'Makes a picture warmer.' });

filter({
  name: 'Warmer',
  controls: { amount: { label: 'Amount', min: 0, max: 100, start: 40 } },
  run(image, set) {
    for (let i = 0; i < image.data.length; i += 4) {
      image.data[i]     += set.amount;     // more red
      image.data[i + 2] -= set.amount;     // less blue
    }
  }
});
```

**[How to make a plugin](https://manban858-ops.github.io/supreme-image-editor/how-to-make-plugins.html)** explains it step by step, with ten examples you can try right away.

Plugins are closed off: each one runs in a worker of its own, without the internet, without your files and without access to the page. All it gets is the picture it works on.

## Start it

**On your computer:** the editor is a plain web page, but it needs a small web server. In this folder, run

```
python3 -m http.server 8000
```

and open <http://localhost:8000>. On Windows the command is `py -m http.server 8000`.

**On your own GitHub page:** fork the repository, open **Settings › Pages** in your copy, choose **Deploy from a branch**, then `main` and `/ (root)`. After a minute or two your copy is online at `https://YOUR-NAME.github.io/supreme-image-editor/`.

**As one single file:** `python3 tools/one-file.py` writes the whole editor into one HTML page, for places that only take one file.

There is no build step. What is in this folder is what runs.

## What is in it

- **Layers:** folders, masks, clipping masks, 27 blend modes, adjustment layers, layer styles, Blend If, smart containers, filters that stay editable
- **Painting:** brushes with textures and smoothing, a mixer brush with real paint mixing, symmetry, drawing guides, a timelapse of your drawing
- **Photos:** Develop window, curves, healing and cloning, content-aware scaling, panorama, HDR and focus stacking, cut-outs
- **Perspective:** crop, paint and clone on walls, turn buildings, straighten leaning ones, draw houses and rooms
- **Vector and text:** pen tool, more than 1,300 shapes, combining shapes, pictures turned into shapes, warped text
- **Comics:** panel layouts, speech balloons, focus lines, screentones
- **Animation:** frames, a timeline with a track for every layer, bone rigs, sound, video export
- **3D Studio:** modeling, sculpting, materials, painting on models, rigging and moves, cloth and hair, a path tracer, hundreds of ready-made models
- **Plugins:** filters, generators, commands, panels, tools and file formats, with a maker that shows what your code does while you type
- **Files:** PSD in and out, PNG, JPEG, WebP, PDF, SVG, GIF, MP4 and WebM. 3D models as GLB, glTF, VRM, FBX, Blender, OBJ, Collada, USDZ, 3MF, STL, PLY and more

Press `F1` in the editor for the help. If you know Photoshop, switch its keys on in **Edit › Keyboard shortcuts…**

## AI, and how to get rid of it

Select Subject, Photo Lab, Portrait and AI Upscale use small neural networks that run on your own computer. They are in `src/bin`, and nothing is sent anywhere. **Ask Claude** and the other parts that talk to Claude only work when the editor is opened as an artifact in the Claude app. **Remove everything AI** (Edit menu, or the button at the bottom right) takes all of it out.

## What it needs

- A current version of Chrome, Edge, Firefox or Safari. Many photo filters and the 3D Studio need WebGL.
- An internet connection for the 3D Studio, PSD files and video export: they load three.js, ag-psd and Mediabunny from cdn.jsdelivr.net when they are first used.

## How the code is laid out

Plain JavaScript, without a framework. `index.html` loads the files in `src` one after the other, and each of them puts one object on `window`.

| Where | What |
| --- | --- |
| `index.html` | the page and the order in which the files are loaded |
| `src/supreme-core.js` | document, layers, history, putting the picture together, project files |
| `src/supreme-tools.js`, `supreme-brushx.js`, `supreme-painting.js` | pointer handling and brushes |
| `src/supreme-ui.js`, `supreme-pro-ui.js`, `supreme-windows.js` | menus, toolbar, panels, windows |
| `src/supreme-fx.js`, `supreme-filters.js`, `supreme-lab.js` | filters. `supreme-lab.js` runs them on the graphics card |
| `src/supreme-persp.js`, `supreme-upright.js`, `supreme-planewarp.js`, `supreme-pshape.js` | the perspective tools |
| `src/supreme-anim.js`, `supreme-tracks.js`, `supreme-movie.js` | animation and video |
| `src/supreme-studio3d.js` and the files that end in `3d.js` | the 3D Studio |
| `src/supreme-plug.js`, `supreme-plugui.js`, `supreme-plugdocs.js` | plugins: the engine, the windows, the guide |
| `src/plugins` | the ready-made plugins, one file each |
| `src/bin` | neural networks and other large parts, loaded only when needed |
| `src/models` | ready-made 3D models |
| `native` | C sources of the parts that are compiled to WebAssembly |
| `tools` | small Python scripts: the one-file version, the list of plugins, the guide on the website |

## Join in

Bug reports, ideas and changes are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE): you may use, change, share and sell it, also as a part of your own project. Just keep the copyright notice.

## Credits

Fonts, icons, models, neural networks and libraries made by others keep their own licenses. They are listed in [THIRD-PARTY.md](THIRD-PARTY.md).
