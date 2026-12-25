#!/usr/bin/env python3
"""Writes src/plugins/catalog.js: the list behind Plugins > Browse Plugins, with a small picture of every ready-made plugin.

    pip install playwright pillow && playwright install chromium
    python3 tools/plugin-catalog.py            all of them
    python3 tools/plugin-catalog.py maze       only these, the others stay as they are

Run it after you have put a new file into src/plugins or changed the texts at the top of one.
The pictures are made by the editor itself, from a scene that is drawn by code. A plugin that needs something special gets a line in SHOW."""
import asyncio, base64, functools, http.server, io, json, os, re, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(os.environ.get('SUPREME_ROOT') or Path(__file__).resolve().parent.parent)
DIR = ROOT / 'src' / 'plugins'
W, H, SIZE, QUALITY = 960, 600, (440, 275), 80
# the order in the window. What isn't mentioned comes at the end, by name
ORDER = ('qr-code charts photo-frames lightning rainy-window confetti-brush jigsaw color-harmonies calendar pixel-sorter ribbon-pen spiral-line tile-patterns '
         'string-art fractals maze anaglyph watermark grid-splitter contact-sheet app-icons contrast-checker web-pen barcode game-pictures').split()

# in the page: p = the plugin, it = what it adds first, scene(w, h) = the picture, show(canvas, background) = in the middle, whole.  Gives back a canvas of W x H
HELPERS = r"""
window.PC={W:960,H:600,
 scene:(w,h)=>SupPlugUI.picture(w||960,h||600),
 mk:(w,h)=>SupCore.mkCanvas(w,h),
 cover(c){const t=PC.mk(PC.W,PC.H),k=Math.max(PC.W/c.width,PC.H/c.height);const g=t.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(c,(PC.W-c.width*k)/2,(PC.H-c.height*k)/2,c.width*k,c.height*k);return t},
 show(c,bg,part){part=part||.84;const t=PC.mk(PC.W,PC.H),g=t.getContext('2d'),k=Math.min(PC.W*part/c.width,PC.H*part/c.height);if(bg&&bg.width)g.drawImage(bg,0,0,PC.W,PC.H);else{g.fillStyle=bg||'#23262f';g.fillRect(0,0,PC.W,PC.H)}g.imageSmoothingQuality='high';g.shadowColor='#0008';g.shadowBlur=26;g.shadowOffsetY=10;g.drawImage(c,(PC.W-c.width*k)/2,(PC.H-c.height*k)/2,c.width*k,c.height*k);return t},
 soft(){const c=PC.scene(),t=PC.mk(PC.W,PC.H),g=t.getContext('2d');g.filter='blur(22px) brightness(.6)';g.drawImage(c,-40,-40,PC.W+80,PC.H+80);g.filter='none';return t},
 cat(){const t=PC.mk(960,600),g=t.getContext('2d');let q=g.createRadialGradient(480,300,60,480,300,420);q.addColorStop(0,'#ffffff');q.addColorStop(1,'#cfcfcf');g.fillStyle=q;g.fillRect(0,0,960,600);g.fillStyle='#0a0a0a';g.beginPath();g.ellipse(480,330,190,165,0,0,7);g.fill();for(const k of [-1,1]){g.beginPath();g.moveTo(480+k*185,300);g.lineTo(480+k*165,70);g.lineTo(480+k*30,190);g.fill();g.fillStyle='#e8e8e8';g.beginPath();g.ellipse(480+k*78,310,42,50,0,0,7);g.fill();g.fillStyle='#0a0a0a';g.beginPath();g.ellipse(480+k*78,310,13,44,0,0,7);g.fill()}g.fillStyle='#d0d0d0';g.beginPath();g.moveTo(458,392);g.lineTo(502,392);g.lineTo(480,416);g.fill();return t},
 async photo(p,it,w,h,o,x,y){const c=PC.mk(w,h),g=c.getContext('2d'),s=PC.scene(1100,700),k=h/560;g.drawImage(s,-x*k,-y*k,1100*k,700*k);g.drawImage(await PC.make(p,it,w,h,o),0,0);return c},
 lay(t,c,x,y,r,k){const g=t.getContext('2d');g.save();g.translate(x,y);g.rotate(r*Math.PI/180);g.shadowColor='#0009';g.shadowBlur=26;g.shadowOffsetY=10;g.drawImage(c,-c.width*k/2,-c.height*k/2,c.width*k,c.height*k);g.restore();return t},
 vals:(it,o)=>Object.assign(SupPlug.values(it.c,null),o||{}),
 filter:(p,it,o,src)=>SupPlug.filter(p,it,src||PC.scene(),PC.vals(it,o),{seed:7}),
 make:(p,it,w,h,o,seed)=>SupPlug.generate(p,it,w,h,PC.vals(it,o),{W:w,H:h,seed:seed||7}),
 async over(p,it,o,seed){const t=PC.scene(),c=await PC.make(p,it,PC.W,PC.H,o,seed);t.getContext('2d').drawImage(c,0,0);return t},
 async panel(p,it,o,fore,back){Sup.fore=fore||'#e0573a';Sup.back=back||'#1d2430';const h=it.height||140,c=await SupPlug.generate(p,it,256*3,h*3,PC.vals(it,o),{W:256,H:h,info:{page:{width:1920,height:1080}}}),t=PC.mk(c.width+60,c.height+60),g=t.getContext('2d');g.fillStyle='#1b1c20';g.fillRect(0,0,t.width,t.height);g.drawImage(c,30,30);return PC.show(t,PC.soft(),.9)}};
"""
ANY = {
    'filter': "PC.filter(p,it)",
    'generator': "(async()=>{const z=it.size&&it.size.width?it.size:null;return z?PC.show(await PC.make(p,it,z.width,z.height),'#e9e6df'):PC.over(p,it)})()",
    'panel': "PC.panel(p,it)",
}
SHOW = {
    'qr-code': "PC.show(await PC.make(p,it,900,900,{}),PC.soft(),.8)",
    'barcode': "PC.show(await PC.make(p,it,900,560,{}),'#c9563c',.66)",
    'charts': "PC.show(await PC.make(p,it,960,600,{}),'#ffffff',1)",
    'calendar': "PC.show(await PC.make(p,it,820,560,{}),PC.soft(),.9)",
    'maze': "PC.show(await PC.make(p,it,900,900,{}),'#f3efe4',.9)",
    'lightning': "PC.over(p,it,{},21)",
    'photo-frames': """(async()=>{const t=PC.mk(960,600),g=t.getContext('2d');g.fillStyle='#7d6a58';g.fillRect(0,0,960,600);PC.lay(t,await PC.photo(p,it,520,640,{kind:'instant'},150,20),290,300,-6,.8);PC.lay(t,await PC.photo(p,it,640,520,{kind:'film'},330,60),690,215,5,.62);PC.lay(t,await PC.photo(p,it,560,420,{kind:'mat',width:9},120,70),660,440,-3,.62);return t})()""",
    'string-art': "PC.filter(p,it,{},PC.cat())",
    'spiral-line': "PC.filter(p,it,{turns:34,contrast:30},PC.cat())",
    'tile-patterns': "PC.over(p,it,{})",
    'watermark': "PC.over(p,it,{})",
    'jigsaw': """(async()=>{const c=await PC.filter(p,it,{}),t=PC.mk(960,600),g=t.getContext('2d');g.fillStyle='#d8d3c8';g.fillRect(0,0,960,600);g.drawImage(c,0,0);return t})()""",
    'anaglyph': "PC.filter(p,it,{})",
    'app-icons': """(()=>{const t=PC.soft(),g=t.getContext('2d'),s=PC.scene(1100,600);const one=(x,y,n)=>{g.save();g.shadowColor='#000a';g.shadowBlur=24;g.shadowOffsetY=8;g.fillStyle='#000';g.beginPath();g.roundRect(x,y,n,n,n*.22);g.fill();g.restore();g.save();g.beginPath();g.roundRect(x,y,n,n,n*.22);g.clip();g.drawImage(s,130,20,520,520,x,y,n,n);g.restore()};one(110,130,340);one(500,130,190);one(500,350,120);one(735,130,120);one(655,390,80);one(735,285,60);one(770,410,40);return t})()""",
    'grid-splitter': """(()=>{const t=PC.mk(960,600),g=t.getContext('2d'),s=PC.scene(840,560);g.fillStyle='#eef0f4';g.fillRect(0,0,960,600);for(let y=0;y<3;y++)for(let x=0;x<3;x++){g.save();g.shadowColor='#0004';g.shadowBlur=12;g.shadowOffsetY=4;g.drawImage(s,x*280,y*186.6,280,186.6,45+x*297,12+y*195,278,184);g.restore()}return t})()""",
    'contact-sheet': """(async()=>{T.doc(960,600);const s=PC.scene(),names=['Evening','Warmer','Black and white','Cold','Close up','Night'],f=['none','saturate(1.5) sepia(.25)','grayscale(1) contrast(1.2)','hue-rotate(190deg)','none','brightness(.5) hue-rotate(-30deg)'];for(let i=0;i<6;i++){const c=PC.mk(960,600),g=c.getContext('2d');g.filter=f[i];if(i===4)g.drawImage(s,120,110,560,350,0,0,960,600);else g.drawImage(s,0,0);const L=SupCore.addLayer(names[i],c)}Sup.layers.splice(0,1);const v=PC.vals(it);await SupPlug.command(p,it,v);await new Promise(r=>setTimeout(r,900));return PC.show(SupCore.getFlatCanvas(),'#3a3d46',.94)})()""",
    'game-pictures': """(()=>{const t=PC.soft(),g=t.getContext('2d'),s=PC.scene(700,600);[['TGA','#e0573a',-7],['QOI','#2f9e6e',0],['PPM','#3d7bff',7]].forEach(([n,c,r],i)=>{g.save();g.translate(210+i*270,300);g.rotate(r*Math.PI/180);g.shadowColor='#000a';g.shadowBlur=30;g.shadowOffsetY=12;g.fillStyle='#f6f6f8';g.beginPath();g.moveTo(-112,-165);g.lineTo(62,-165);g.lineTo(112,-115);g.lineTo(112,165);g.lineTo(-112,165);g.fill();g.shadowColor='#0000';g.fillStyle='#cfd2da';g.beginPath();g.moveTo(62,-165);g.lineTo(62,-115);g.lineTo(112,-115);g.fill();g.drawImage(s,60+i*110,120,360,330,-88,-95,176,162);g.fillStyle=c;g.fillRect(-88,88,176,56);g.fillStyle='#fff';g.font='700 36px Inter,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(n,0,118);g.restore()});return t})()""",
    'color-harmonies': "PC.panel(p,it,{},'#e0573a','#2b6fd8')",
    'contrast-checker': "PC.panel(p,it,{},'#ffd24a','#26324d')",
}
# tools are drawn with the mouse: [settings, foreground color, background color, brush size, paths]
import math
wave = lambda y, a, n=60, x0=90, x1=870, f=2.2, ph=0: [(x0 + (x1 - x0) * i / n, y + a * math.sin(ph + i / n * math.pi * f)) for i in range(n + 1)]
def heart(step, turn):  # hatching that fills a heart
    inside, out, side = lambda x, y: (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0, [], 1
    c, s = math.cos(turn), math.sin(turn)
    for j in range(-int(330 / step), int(330 / step) + 1):
        row = []
        for i in range(-24, 25):
            u, v = i * 14, j * step + 5 * math.sin(i * 1.7 + j * 2.3)
            x, y = u * c - v * s, u * s + v * c
            if inside(x / 205, -(y - 10) / 205): row.append((480 + x, 300 + y))
        out += row[::side]
        side = -side if row else side
    return out
loops = [(120 + i * 5.2 + 74 * math.sin(i / 7.0), 300 - 118 * math.cos(i / 7.0) * (.75 + .25 * math.sin(i / 40))) for i in range(140)]
TOOL = {
    'confetti-brush': ({'big': 34, 'many': 55}, '#e0573a', '#23262f', 190, [wave(150, 60), wave(300, 70, ph=2.1), wave(460, 60, ph=1)]),
    'ribbon-pen': ({}, '#3d7bff', '#f5f1e8', 46, [loops]),
    'web-pen': ({'strong': 30, 'dense': 40, 'near': 62}, '#c22f4a', '#f7f3ec', 26, [heart(23, .5) + heart(27, -.6)]),
}


async def main():
    only = set(sys.argv[1:])
    files = {f.stem: f.read_text(encoding='utf-8') for f in sorted(DIR.glob('*.js')) if f.name != 'catalog.js'}
    had = {}
    if (DIR / 'catalog.js').exists():
        m = re.search(r'window\.SupPlugCatalog=(\[.*\]);', (DIR / 'catalog.js').read_text(encoding='utf-8'), re.S)
        had = {q['id']: q for q in json.loads(m[1])} if m else {}

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    out = []
    from PIL import Image
    async with async_playwright() as pw:
        b = await pw.chromium.launch(args=['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width': 1500, 'height': 900})
        await pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html')
        await pg.wait_for_function('()=>window.SupPlug&&window.SupPlugUI&&window.SupPlugDocs&&window.SupUI&&SupUI.MENUS.some(m=>m.label==="Plugins")')
        await pg.evaluate("()=>{try{SupStart.hide()}catch(e){}" + HELPERS + "window.T={doc(w,h){SupCore.newDocument(w,h,'#ffffff')}}}")
        await pg.wait_for_timeout(800)
        for id, code in files.items():
            if only and id not in only and id in had:
                out.append(had[id]); continue
            man = await pg.evaluate("async([id,code])=>{SupPlug.remove('g.'+id);const p=await SupPlug.install(code,{id:'g.'+id,from:'gallery'});return p.man}", [id, code])
            first = man['items'][0]
            pick = f"const p=SupPlug.find('g.{id}'),it=p.man.items[0];"
            if id in TOOL or first['kind'] == 'tool':
                o, fore, back, size, paths = TOOL.get(id) or ({}, '#3d7bff', '#ffffff', 40, [wave(300, 150)])
                await pg.evaluate("async([o,fore,back,size])=>{" + pick + "T.doc(960,600);const g=SupCore.getActive().canvas.getContext('2d');g.fillStyle=back;g.fillRect(0,0,960,600);SupCore.pushHistory('w');Sup.fore=fore;const t=SupPlug.toolId(p,it);p.last=p.last||{};p.last[it.key]=PC.vals(it,o);SupPlug.sizeOf(t).size=size;SupUI.setTool(t);SupCore.render();SupCore.zoomFitSoon();await new Promise(r=>setTimeout(r,700))}", [o, fore, back, size])
                box = await pg.evaluate("()=>{const r=document.querySelector('#stageEl').getBoundingClientRect();return {x:r.left,y:r.top,k:r.width/960}}")
                for path in paths:
                    pts = [(box['x'] + x * box['k'], box['y'] + y * box['k']) for x, y in path]
                    await pg.mouse.move(*pts[0]); await pg.mouse.down()
                    for q in pts[1:]: await pg.mouse.move(*q)
                    n = await pg.evaluate('()=>Sup.history.length'); await pg.wait_for_timeout(300); await pg.mouse.up()
                    await pg.wait_for_function('(n)=>Sup.history.length>n', arg=n, timeout=60000); await pg.wait_for_timeout(200)
                url = await pg.evaluate("()=>SupCore.getFlatCanvas().toDataURL('image/png')")
            else:
                how = SHOW.get(id) or ANY.get(first['kind'])
                if not how: raise SystemExit(f'{id}: please say in SHOW what its picture should look like')
                url = await pg.evaluate("async()=>{" + pick + "T.doc(960,600);const c=await " + how.removeprefix('await ') + ";return c.toDataURL('image/png')}")
            im = Image.open(io.BytesIO(base64.b64decode(url.split(',')[1]))).convert('RGB').resize(SIZE, Image.LANCZOS)
            buf = io.BytesIO(); im.save(buf, 'WEBP', quality=QUALITY, method=6)
            if os.environ.get('SEE'): im.save(f"{os.environ['SEE']}/{id}.png")
            out.append({'id': id, 'name': man['name'], 'about': man['about'], 'author': man['author'], 'version': man['version'], 'icon': man['icon'],
                        'kinds': list(dict.fromkeys(i['kind'] for i in man['items'])), 'items': [i['name'] for i in man['items']], 'itemKinds': [i['kind'] for i in man['items']],
                        'pic': 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()})
            print(f"{id:18}{len(buf.getvalue()) // 1024:4} KB", flush=True)
        await b.close()
    srv.shutdown()
    out.sort(key=lambda q: (ORDER.index(q['id']) if q['id'] in ORDER else 999, q['name']))
    text = '/* The list of ready-made plugins, with their pictures. Written by tools/plugin-catalog.py: please don’t change it by hand. */\nwindow.SupPlugCatalog=[\n' + ',\n'.join(json.dumps(q, ensure_ascii=False, separators=(',', ':')) for q in out) + '\n];\n'
    (DIR / 'catalog.js').write_text(text, encoding='utf-8')
    print(len(out), 'plugins,', len(text) // 1024, 'KB')


if __name__ == '__main__':
    asyncio.run(main())
