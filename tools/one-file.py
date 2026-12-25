# Writes the whole editor into one HTML file: scripts and styles inline, fonts and pictures as data, the model packs and unpackers as text beside them.
#   python3 tools/one-file.py [output file]
# The large neural networks (depth, faces, enlarging) stay out; the parts that need them hide themselves.
import re,base64,os,glob,sys,json
root=os.environ.get('SUPREME_ROOT') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out=sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'Supreme-Image-Editor.html')
h=open(root+'/index.html',encoding='utf-8').read()
def b64(p,mime):return f"data:{mime};base64,"+base64.b64encode(open(root+'/'+p,'rb').read()).decode()
def js(m):
    src=open(root+'/'+m.group(1),encoding='utf-8').read()
    src=re.sub(r"'(src/fonts/[\w-]+\.(ttf|woff2))'",lambda m:"'"+b64(m.group(1),'font/'+m.group(2))+"'",src)
    src=re.sub(r'</(script)',r'<\\/\1',src,flags=re.I)
    return '<script>\n'+src+'\n</script>'
# the pictures of the character maker are loaded on demand in the ordinary version; here they are simply there
h=h.replace('<script src="src/supreme-maker3d.js"></script>','<script src="src/supreme-maker-pics.js"></script>\n<script src="src/supreme-maker3d.js"></script>');assert 'maker-pics' in h
# the symbols of the shape library, too
h=h.replace('<script src="src/supreme-shapelib.js"></script>','<script src="src/bin/shapes.js"></script>\n<script src="src/supreme-shapelib.js"></script>');assert 'bin/shapes.js' in h
# the list of plugins, with its pictures. The plugins themselves lie beside it as text
h=h.replace('<script src="src/supreme-plugui.js"></script>','<script src="src/plugins/catalog.js"></script>\n<script src="src/supreme-plugui.js"></script>');assert 'plugins/catalog.js' in h
h=re.sub(r'<script src="(src/[^"]+)"></script>',js,h)
h=re.sub(r'<link rel="stylesheet" href="(src/[^"]+)">',lambda m:'<style>\n'+open(root+'/'+m.group(1),encoding='utf-8').read().replace('</style','<\\/style')+'\n</style>',h)
packs=[]
for f in sorted(glob.glob(root+'/src/models/*.js'))+[root+'/src/bin/'+x+'.js' for x in ('draco','basis','net','ai-u2netp')]: # the other networks (depth, faces, enlarging: 25 MB) stay out; what needs them hides itself (supreme-noai.js)
    s=open(f,encoding='utf-8').read();m=re.match(r'SupPacks\.add\("([^"]+)",(["\'`])',s);assert m,f
    if m.group(2)=='"':
        t=json.loads(s[m.end()-1:s.rindex(')')])
    else:t=s[m.end():s.rindex(m.group(2)+')')]
    assert '</script' not in t.lower() and '<!--' not in t,f;packs.append(f'<script type="text/plain" data-pack="{m.group(1)}">{t}</script>')
for f in sorted(glob.glob(root+'/src/plugins/*.js')):
    n=os.path.basename(f)[:-3]
    if n=='catalog':continue
    t=open(f,encoding='utf-8').read();assert '</script' not in t.lower() and '<!--' not in t,f;packs.append(f'<script type="text/plain" data-plugin="{n}">{t}</script>')
credit=open(root+'/src/models/LICENSE.txt').read().replace('--','- ')+'\n'+open(root+'/src/bin/LICENSES.txt').read().split('The Apache License, Version 2.0, follows.')[0].replace('--','- ')+'Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0'
i=h.index('<script>\n');h=h[:i]+f'<!--\n{credit}\n-->\n'+'\n'.join(packs)+'\n'+h[i:]
# inline scripts now: allow them (Google Sites may rewrite markup, which would break per-script hashes)
a="script-src 'self' https://cdn.jsdelivr.net 'unsafe-eval'";assert a in h;h=h.replace(a,"script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net 'unsafe-eval'")
assert 'src="src/' not in h and 'href="src/' not in h, re.findall(r'(?:src|href)="src/[^"]+"',h)
open(out,'w',encoding='utf-8').write(h)
print(out,round(len(h.encode())/1e6,1),'MB',len(packs),'packs')
