#!/usr/bin/env python3
"""Writes how-to-make-plugins.html, the page on the website that explains plugins.

    pip install playwright && playwright install chromium
    python3 tools/how-to-page.py

The text and the examples are in src/supreme-plugdocs.js, where the editor takes them from as well. Run this after you have changed them."""
import asyncio, base64, functools, hashlib, html, http.server, os, re, sys, threading
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(os.environ.get('SUPREME_ROOT') or Path(__file__).resolve().parent.parent)
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'how-to-make-plugins.html'
REPO = 'https://github.com/manban858-ops/supreme-image-editor'

CSS = """
:root{--bg:#0f1014;--side:#14151a;--panel:#1b1c22;--well:#0b0c10;--line:#2a2c35;--line2:#3a3d49;--txt:#e9eaf0;--dim:#a3a7b5;--acc:#3d7bff;--acc2:#8cb0ff;color-scheme:dark}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:24px}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
body{margin:0;background:var(--bg);color:var(--txt);font:16px/1.65 Inter,system-ui,"Segoe UI",Roboto,Arial,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--acc2);text-underline-offset:3px}svg{width:18px;height:18px;flex:none}:focus-visible{outline:2px solid var(--acc);outline-offset:2px}
.top{display:flex;align-items:center;gap:14px;height:60px;padding:0 24px;background:var(--side);border-bottom:1px solid var(--line)}.logo{display:flex;align-items:center;gap:11px;color:var(--txt);text-decoration:none;font-weight:800;letter-spacing:.14em;font-size:14px}.logo i{width:20px;height:20px;background:linear-gradient(135deg,#3d7bff 0 50%,#ff8a3d 50%)}.top span{flex:1}
.btn{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 15px;border:1px solid var(--line2);background:var(--panel);color:var(--txt);font:600 14px/1 inherit;font-family:inherit;text-decoration:none;cursor:pointer;white-space:nowrap}.btn:hover{border-color:#5a5e6e}.btn.primary{background:var(--acc);border-color:var(--acc);color:#fff}.btn.primary:hover{background:#5a8fff}.btn svg{width:15px;height:15px}
.wrap{display:grid;grid-template-columns:270px minmax(0,1fr);max-width:1240px;margin:0 auto}
nav{position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;padding:28px 14px 28px 24px;font-size:14.5px}nav a{display:flex;align-items:center;gap:11px;padding:7px 10px;color:var(--dim);text-decoration:none;border-left:2px solid transparent;line-height:1.35}nav a svg{width:16px;height:16px}nav a:hover{color:var(--txt)}nav a.on{color:var(--txt);border-left-color:var(--acc);background:#3d7bff22}
main{padding:34px 40px 80px;min-width:0;max-width:880px}h1{font-size:40px;line-height:1.12;letter-spacing:-.025em;margin:0 0 14px;font-weight:750}.sub{font-size:19px;line-height:1.55;color:var(--dim);margin:0 0 22px;max-width:62ch}.go{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 12px}
section{padding-top:52px}h2{font-size:27px;letter-spacing:-.015em;line-height:1.2;margin:0 0 14px;font-weight:700}h3{font-size:18px;margin:32px 0 10px;font-weight:650}p{margin:0 0 14px}.pdLead{font-size:17.5px}ul,ol{margin:0 0 16px;padding-left:22px}li{margin:6px 0}
code{font:.87em/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;background:var(--well);border:1px solid var(--line);padding:1px 6px;overflow-wrap:anywhere}pre{margin:0;padding:16px 18px;background:#0b0c10;overflow:auto;font:14px/1.6 ui-monospace,SFMono-Regular,Menlo,Consolas,"Liberation Mono",monospace;tab-size:2;color:#d6d9e3}pre i{font-style:normal}pre .c{color:#7e8aa4}pre .s{color:#b7d98c}pre .k{color:#ff8fb3}pre .a{color:#7cc4ff}pre .f{color:#ffd479}pre .n{color:#ffb27a}pre .p{color:#c9b8ff}pre .g{color:#c4cad8}pre.pdS{border:1px solid var(--line);margin:0 0 16px}
.pdC{margin:18px 0 24px;border:1px solid var(--line2)}.pdC figcaption{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:10px 12px 10px 16px;background:var(--panel);border-bottom:1px solid var(--line2)}.pdC figcaption>b{font-weight:650}.pdC figcaption>span{flex:1;min-width:140px;color:var(--dim);font-size:14.5px}.pdC pre{max-height:560px}.pdC .btn{min-height:32px;padding:0 12px;font-size:13.5px}
.pdSteps{list-style:none;counter-reset:s;padding:0}.pdSteps li{counter-increment:s;position:relative;padding:2px 0 8px 46px}.pdSteps li::before{content:counter(s);position:absolute;left:0;top:2px;width:28px;height:28px;display:grid;place-items:center;background:var(--acc);color:#fff;font-weight:650;font-size:14px}.pdNo{list-style:none;padding:0}.pdNo li{position:relative;padding-left:28px}.pdNo li::before{content:"\\2713";position:absolute;left:4px;color:#4fc987;font-weight:700}
.pdT{width:100%;border-collapse:collapse;margin:8px 0 20px;font-size:15px}.pdT th,.pdT td{text-align:left;vertical-align:top;padding:10px 12px;border-top:1px solid var(--line);line-height:1.55}.pdT tr:last-child>*{border-bottom:1px solid var(--line)}.pdT tbody th{font-weight:600;width:36%}.pdT tbody th:has(code){width:47%}.pdT thead th{color:var(--dim);font-weight:500;font-size:14px;border-top:0}.pdT th svg{width:16px;height:16px;vertical-align:-3px;margin-right:10px;color:var(--dim)}.pdDim{color:var(--dim)}
footer{border-top:1px solid var(--line);margin-top:64px;padding-top:22px;color:var(--dim);font-size:14.5px}
@media(max-width:860px){.wrap{grid-template-columns:minmax(0,1fr)}nav{position:static;max-height:none;padding:16px 16px 0}nav div{display:flex;overflow:auto;gap:4px;padding-bottom:10px;border-bottom:1px solid var(--line)}nav a{flex:none;border-left:0;white-space:nowrap}main{padding:22px 18px 60px}h1{font-size:31px}.top{padding:0 16px}.pdT,.pdT tbody,.pdT tr,.pdT th,.pdT td{display:block;width:auto!important;border:0!important}.pdT thead,.pdT td:empty{display:none}.pdT tr{border-top:1px solid var(--line)!important;padding:9px 0}.pdT th,.pdT td{padding:2px 0}section{padding-top:40px}pre{font-size:13px}}
@media(max-width:520px){.top .btn.gh{display:none}}
"""
JS = """document.addEventListener('click',function(e){var b=e.target.closest('[data-copy]');if(!b)return;var t=b.closest('figure').querySelector('pre').textContent,l=b.querySelector('span'),ok=function(){l.textContent='Copied';setTimeout(function(){l.textContent='Copy'},1600)};navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(t).then(ok,function(){}):0});
var links=[].slice.call(document.querySelectorAll('nav a')),seen={};if('IntersectionObserver' in window){var o=new IntersectionObserver(function(l){l.forEach(function(x){seen[x.target.id]=x.isIntersecting});var on=links.filter(function(a){return seen[a.getAttribute('href').slice(1)]})[0];if(on)links.forEach(function(a){a.classList.toggle('on',a===on)})},{rootMargin:'-60px 0px -55% 0px'});document.querySelectorAll('section').forEach(function(s){o.observe(s)})}"""


async def parts():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page()
        await pg.goto(f'http://127.0.0.1:{srv.server_address[1]}/index.html')
        await pg.wait_for_function('()=>window.SupPlugUI&&window.SupPlugDocs&&window.ico')
        r = await pg.evaluate("()=>({ch:SupPlugDocs.CHAPTERS.map(c=>({id:c.id,title:c.title,icon:ico(c.icon),body:SupPlugUI.body(c)})),ex:SupPlugDocs.EXAMPLES.length,ic:Object.fromEntries(['play','puzzle','hammer','external-link'].map(n=>[n,ico(n)]))})")
        await b.close()
    srv.shutdown()
    return r


def page(r):
    ic = r['ic']
    def body(t):  # on the website, "Try it" leads into the editor
        t = re.sub(r'<button type="button" class="btn primary" data-try="(\w+)">(.*?)</button>', lambda m: f'<a class="btn primary" href="./#try={m[1]}">{m[2]}</a>', t)
        return t
    nav = '\n'.join(f'<a href="#{c["id"]}">{c["icon"]}<span>{html.escape(c["title"])}</span></a>' for c in r['ch'])
    secs = '\n'.join(f'<section id="{c["id"]}">\n<h2>{html.escape(c["title"])}</h2>\n{body(c["body"])}\n</section>' for c in r['ch'])
    sha = base64.b64encode(hashlib.sha256(JS.encode()).digest()).decode()
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- Written by tools/how-to-page.py from src/supreme-plugdocs.js. Please change the text there. -->
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-{sha}'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>How to make a plugin – Supreme Image Editor</title>
<meta name="description" content="Teach the image editor something new with a few lines of JavaScript: filters, generators, commands, panels, tools and file formats. With {r['ex']} examples you can try right away.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
<style>{CSS}</style>
</head>
<body>
<header class="top"><a class="logo" href="./"><i></i>SUPREME</a><span></span><a class="btn gh" href="{REPO}">GitHub</a><a class="btn primary" href="./">Open the editor</a></header>
<div class="wrap">
<nav aria-label="Chapters"><div>
{nav}
</div></nav>
<main>
<h1>How to make a plugin</h1>
<p class="sub">Teach the editor something new with a few lines of JavaScript. Every example on this page can be tried right away, there is nothing to install.</p>
<p class="go"><a class="btn primary" href="./#try=first">{ic['play']}Try the first one</a><a class="btn" href="./#make-a-plugin">{ic['hammer']}Open the Plugin Maker</a><a class="btn" href="./#plugins">{ic['puzzle']}Ready-made plugins</a></p>
{secs}
<footer>Supreme Image Editor is free and open source, and it is vibe-coded with Claude. <a href="{REPO}">The code is on GitHub</a>.</footer>
</main>
</div>
<script>{JS}</script>
</body>
</html>
'''


if __name__ == '__main__':
    r = asyncio.run(parts())
    t = page(r)
    left = re.search(r'<x-|data-try=|undefined</|\bNaN\b', t)
    assert not left, left
    OUT.write_text(t, encoding='utf-8')
    print(OUT.name, len(t) // 1024, 'KB,', len(r['ch']), 'chapters,', r['ex'], 'examples')
