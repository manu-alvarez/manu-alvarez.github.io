#!/usr/bin/env python3
"""Build a single Pages artifact from the portfolio and existing public application sources.
The source repositories remain authoritative; only generated deployment files are duplicated.
Private/personal applications are deliberately not copied or reconfigured.
"""
import argparse, json, shutil, re, subprocess, hashlib
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
MSB_ROUTES={
'agent-forge':'agent-forge','agent-builder-pro':'ai-agent-builder-pro','app-generator':'app-generator',
'msbross':'msbross-chat','multi-agent-orch':'multi-agent-orchestrator','omnidev-os':'omnidev-os',
'prompt-generator':'promptforge-studio','teringo':'teringo','uiep':'uiep','intercompiler':'intercompiler-3d',
'cuadrante-horarios':'cuadrante-horarios','perfume-ean':'perfume-ean','combipro':'combipro',
'beca-laud':'beca-laud','beca-laud-band':'beca-laud-band','beca-laud-crm':'beca-laud-crm',
'traductor-pro':'traductor-pro','cuentos-magicos-clean':'cuentos-magicos','taskflow':'taskflow','edelweiss':'edelweiss','visual-play':'visual-play','iaputa-os':'iaputa-os','livekit-nikolina':'nikolina','moko-tools':'moko-tools','web-restaurante-atenea':'web-restaurante-atenea','iaprod-os':'iaprod-os',
}
ROOT_ROUTES={'logisearch':'logisearch','suite-soporte':'suite-soporte','linea-cero':'linea-cero','radar-l2':'radar-l2'}
TEXT={'.html','.css','.js','.mjs','.json','.webmanifest','.md','.svg'}
IGNORED={'source','tests','tools','server','server-calendar','node_modules','.git','.github','.env','.env.local'}
def ignore(_path,names):return [n for n in names if n in IGNORED or n.startswith('.env.') or n.endswith(('.pem','.key','.test.mjs','.test.js','.test.ts')) or n.startswith('test-')]
# Do not republish media or stored data. Keep existing Beca media at its established source.
EXISTING_MEDIA={'beca-laud-band':('audio/adele.mp3','images/hero-video.mp4')}
EXTRA_PUBLIC_ROUTES={'beca-laud','beca-laud-band','beca-laud-crm','livekit-nikolina'}
STRICT_PUBLIC_FILES={
    'moko-tools':('404.html','404/index.html','_next/static/D2S__mT1nALVvo4oGq5mz/_buildManifest.js','_next/static/D2S__mT1nALVvo4oGq5mz/_ssgManifest.js','_next/static/chunks/117-fd60882b0bbf8903.js','_next/static/chunks/48-c3d104e4c559d89b.js','_next/static/chunks/app/_not-found/page-221ef7203edcd7a2.js','_next/static/chunks/app/layout-a34c33dd5aab1fb8.js','_next/static/chunks/app/page-66131ad3d62e9bb4.js','_next/static/chunks/fd9d1056-b11b2651f33aae7f.js','_next/static/chunks/framework-aec844d2ccbe7592.js','_next/static/chunks/main-5f40ce4ff767292d.js','_next/static/chunks/main-app-0b7d1f0dd91b901a.js','_next/static/chunks/pages/_app-72b849fbd24ac258.js','_next/static/chunks/pages/_error-7ba65e1336b92748.js','_next/static/chunks/polyfills-42372ed130431b0a.js','_next/static/chunks/webpack-2f0da4ed94dc405e.js','_next/static/css/dec15e39af7d1fea.css','_next/static/media/247f518b374dfebf-s.woff2','_next/static/media/586e57b3d60ee73a-s.p.woff2','_next/static/media/5d8150c9c1980af3-s.woff2','_next/static/media/67d05234e2c78330-s.woff2','_next/static/media/ab9845246b4c52db-s.woff2','_next/static/media/cf0b9ca3797ca3ed-s.woff2','_next/static/media/df744196b66eb53f-s.woff2','data/tools.json','favicon.svg','index.html','index.txt','manifest.json','og-image.png','sw.js'),
    'web-restaurante-atenea':('index.html','favicon.svg','favicon.ico','apple-touch-icon.png'),
    'iaprod-os':('index.html','vite.svg'),
    'traductor-pro':('index.html','favicon.svg','favicon.ico','apple-touch-icon.png','assets/html2canvas-C5csDpiL.js','assets/index-BcLUkzEo.css','assets/index-DAGhId3g.js','assets/index.es-BoAlerAu.js','assets/pdf-DzuS52Yh.js','assets/pdf.worker.min-Brf-VDoC.js','assets/pdf.worker.min-CIqJB0yW.mjs','assets/purify-Bx5ITnn8.js','assets/src-BB3QVFxx.js','assets/index-BrY3HwHf.js','assets/src-CjrcU2CU.js','assets/purify-Dy-ryIL1.js','assets/index.es-ICRokopD.js','assets/html2canvas-ByoogVOc.js','assets/pdf-k2UDwKNI.js','assets/html2canvas-CIkoIfD7.js','assets/index-CyeVBqF7.js','assets/index.es-DjEfFkde.js','assets/pdf-BbxaYqGc.js','assets/purify-Ctu0VXC0.js','assets/src-dsXsxZSk.js'),
    'perfume-ean':('index.html',),
    'taskflow':('assets/index-Bjk86rUe.css','assets/index-DFr0GoqX.js','index.html','taskflow-icon.svg','tasks/index.html','categories/index.html','settings/index.html'),
    'cuentos-magicos-clean':('404.html','404/index.html','_next/static/YUXyPUFUogIwGzBYqxZ96/_buildManifest.js','_next/static/YUXyPUFUogIwGzBYqxZ96/_ssgManifest.js','_next/static/chunks/255-68ba63c71c514ed5.js','_next/static/chunks/4bd1b696-c023c6e3521b1417.js','_next/static/chunks/619-ba102abea3e3d0e4.js','_next/static/chunks/app/_not-found/page-18e591d0d8ea7f47.js','_next/static/chunks/app/create/page-554fb9f84570ee6e.js','_next/static/chunks/app/layout-acc9130893896759.js','_next/static/chunks/app/opengraph-image/route-0b9ec7dfb2a71aec.js','_next/static/chunks/app/page-9fd9a2ca0cb63e36.js','_next/static/chunks/app/stories/detail/page-7b5d94e657071bb1.js','_next/static/chunks/app/stories/page-f1a1065e10b6e673.js','_next/static/chunks/app/stories/print/page-75476f35f198b5d8.js','_next/static/chunks/framework-1570c2e8a0b531a3.js','_next/static/chunks/main-3d308409c5441d00.js','_next/static/chunks/main-app-c0e2a48290de0d09.js','_next/static/chunks/pages/_app-7d307437aca18ad4.js','_next/static/chunks/pages/_error-cb2a52f75f2162e2.js','_next/static/chunks/polyfills-42372ed130431b0a.js','_next/static/chunks/webpack-8f76fa1416cfa984.js','_next/static/css/9f500e77680fb927.css','_next/static/css/e0a5fb0c0e78ebd2.css','create/index.html','create/index.txt','icon-192.png','icon-512.png','index.html','index.txt','manifest-public.json','manifest.json','opengraph-image','stories/detail/index.html','stories/detail/index.txt','stories/index.html','stories/index.txt','stories/print/index.html','stories/print/index.txt','sw.js','workbox-86a8e45e.js','_next/static/chunks/app/_not-found/page-ac28ddbbc9faa419.js','_next/static/chunks/app/create/page-af9631ece2012b6e.js','_next/static/chunks/app/layout-5796cb65ea61dea9.js','_next/static/chunks/app/page-953a8b769261210a.js','_next/static/chunks/app/stories/detail/page-a2835d1c73e6bf4b.js','_next/static/chunks/app/stories/page-1283fb4e9b36e18b.js','_next/static/chunks/app/stories/print/page-54ae00cbf0550b0e.js','_next/static/chunks/main-app-a9a427cdafa56e5b.js','_next/static/css/532c20814de5b1b2.css','_next/static/js3AXH5eOTcIcmydquDGz/_buildManifest.js','_next/static/js3AXH5eOTcIcmydquDGz/_ssgManifest.js'),
    'edelweiss':('index.html','favicon.svg','assets/app.css','assets/app.js'),
    'visual-play':('index.html',),
    'iaputa-os':('index.html',),
}
# Exactly the reviewed original IAProd Orb builds. Select the complete
# JS/CSS pair referenced by HTML; never copy unrelated historical bundles.
IAPROD_REVIEWED_PAIRS={
    ('./assets/index-FhgJxcMZ.js','./assets/index-YIxxYANs.css'),
    ('./assets/index-BsOFzchQ.js','./assets/index-BsoirBS0.css'),
    ('./assets/index-o7K8HEIX.js','./assets/index-CbQImQ18.css'),
    ('./assets/index-BrgYbA5Q.js','./assets/index-D65PWNl_.css'),
    ('./assets/index-CurTTgBX.js','./assets/index-bCfDCKON.css'),
    ('./assets/index-RDKbkjgS.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-cj8m6x7t.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-C7SCi9Id.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-B_AM_cWn.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-D4dlVmWP.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-CMhWtA2j.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-DAb7AoZp.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-DiD2FoNh.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-CmFouDiO.js','./assets/index-Dq94aUUn.css'),
    ('./assets/index-KPYSpzpJ.js','./assets/index-uBwltEj2.css'),
}
def iaprod_runtime_files(data):
    scripts=re.findall(r'<script[^>]+src\s*=\s*["\']([^"\']+)["\']',data,re.I)
    styles=re.findall(r'<link[^>]+href\s*=\s*["\']([^"\']+\.css)["\']',data,re.I)
    if len(scripts)!=1 or len(styles)!=1 or (scripts[0],styles[0]) not in IAPROD_REVIEWED_PAIRS or 'api.php' in data or 'chat.mjs' in data:
        raise SystemExit('IAProd verified original orbital frontend required; refusing legacy bundle')
    files = STRICT_PUBLIC_FILES['iaprod-os']+(scripts[0][2:],styles[0][2:])
    if scripts[0] in {'./assets/index-B_AM_cWn.js','./assets/index-D4dlVmWP.js','./assets/index-CMhWtA2j.js','./assets/index-DAb7AoZp.js','./assets/index-DiD2FoNh.js','./assets/index-CmFouDiO.js','./assets/index-KPYSpzpJ.js'}:
        files += ('downloads/iaprod-personal-companion-20270102-2d795900.zip',)
    if scripts[0] in {'./assets/index-CmFouDiO.js','./assets/index-KPYSpzpJ.js'}:
        files += ('downloads/iaprod-personal-companion-20270102-1f4eed38.zip',)
    if scripts[0]=='./assets/index-KPYSpzpJ.js':
        if '<link rel="modulepreload" crossorigin href="./assets/chat-flow-BLOEujZ-.js">' not in data:
            raise SystemExit('IAProd reviewed chat flow preload absent')
        files += ('assets/chat-flow-BLOEujZ-.js',)
    return files
def public_app_ignore(source, path, names):
    ignored=ignore(path,names)
    if source in EXTRA_PUBLIC_ROUTES:
        ignored += [n for n in names if Path(n).suffix.lower() in {'.mp3','.mp4','.wav','.webm','.ogg','.m4a','.aac','.flac','.db','.sqlite','.sqlite3','.md'} or n.endswith(('.db-shm','.db-wal','.sqlite-wal','.sqlite-shm'))]
    return ignored
def rewrite(s, source):
    # The personal gateway is intentionally not relocated. Its origin and session remain unchanged.
    s=s.replace('../personal-ai/client.mjs','/MSB/apps/personal-ai/client.mjs').replace('../personal-ai/','/MSB/apps/personal-ai/')
    for old,new in MSB_ROUTES.items():
        s=s.replace('/MSB/apps/'+old+'/', '/'+new+'/')
    for old,new in ROOT_ROUTES.items():
        s=re.sub(r'(?<!/MSB)/apps/'+re.escape(old)+r'/', '/'+new+'/',s)
    # Some deployed bundles contain basePath values without a trailing slash.
    if source=='livekit-nikolina':
        s=re.sub(r'/MSB/apps/'+re.escape(source)+r'(?=[\\"\'\x60]|$)', '/'+MSB_ROUTES[source],s)
    # Retain exact original references after the clean route rewrite (no media imported).
    for rel in EXISTING_MEDIA.get(source,()):
        original='/MSB/apps/'+source+'/'+rel
        s=s.replace('/'+MSB_ROUTES[source]+'/'+rel,original).replace('./'+rel,original)
        s=re.sub(r'(?<![\w/.-])'+re.escape(rel)+r'(?=[\\"\'\x60])', original,s)
    if source=='intercompiler':
        s=s.replace('../../index.html','https://msbross.me/')
    return s
class Assets(HTMLParser):
    def __init__(self):super().__init__();self.urls=[]
    def handle_starttag(self,t,attrs):
        a=dict(attrs)
        if t in {'script','img','source','audio','video','iframe'} and a.get('src'):self.urls.append(a['src'])
        if t=='link' and a.get('href') and set((a.get('rel') or '').split()) & {'stylesheet','icon','apple-touch-icon','manifest','modulepreload','preload'}:self.urls.append(a['href'])
def check_assets(dst, route, missing):
    for p in (dst/route).rglob('*.html'):
        parser=Assets();parser.feed(p.read_text(encoding='utf-8',errors='replace'))
        for u in parser.urls:
            x=urlsplit(u)
            if x.scheme or x.netloc or not x.path:continue
            path=unquote(x.path)
            # Other project Pages (including the personal gateway) are served independently.
            if path.startswith('/MSB/'):continue
            target=(dst/path.lstrip('/')) if path.startswith('/') else (p.parent/path)
            if target.is_dir():target=target/'index.html'
            if not target.is_file():missing.append((str(p.relative_to(dst)),u))
def main():
    a=argparse.ArgumentParser();a.add_argument('--portfolio',type=Path,required=True);a.add_argument('--msb',type=Path,required=True);a.add_argument('--output',type=Path,required=True);args=a.parse_args()
    src=args.portfolio.resolve();msb=args.msb.resolve();dst=args.output.resolve()
    if dst.exists():raise SystemExit('Output directory must not exist')
    shutil.copytree(src,dst,ignore=shutil.ignore_patterns('.git','.github','node_modules','__pycache__','*.pyc'))
    records=[]
    for base,routes,label in [(msb/'apps',MSB_ROUTES,'MSB'),(src/'apps',ROOT_ROUTES,'portfolio')]:
        for old,new in routes.items():
            f=base/old;target=dst/new
            if target.exists():raise SystemExit(f'Route collision: {new}')
            if not (f/'index.html').is_file():raise SystemExit(f'Missing source index: {old}')
            if old in STRICT_PUBLIC_FILES:
                # IAProd permits only the reviewed original orbital frontend artifact.
                # Private backend, historical copies and credentials remain excluded.
                files=STRICT_PUBLIC_FILES[old]
                if old=='iaprod-os':
                    files=iaprod_runtime_files((f/'index.html').read_text(encoding='utf-8'))
                for rel in files:
                    a=f/rel;b=target/rel
                    if not a.is_file():raise SystemExit(f'Missing allowlisted asset: {old}/{rel}')
                    if old=='iaprod-os' and rel=='downloads/iaprod-personal-companion-20270102-2d795900.zip' and hashlib.sha256(a.read_bytes()).hexdigest()!='2d7959005383478e4138a8bb9046790e37106b5a6b1fc91ca6a6400dbb3226b3':raise SystemExit('IAProd companion checksum mismatch')
                    if old=='iaprod-os' and rel=='downloads/iaprod-personal-companion-20270102-1f4eed38.zip' and hashlib.sha256(a.read_bytes()).hexdigest()!='1f4eed38791b2837274567635ef22d6f408f7d53beb7df24fdeed783e9db4226':raise SystemExit('IAProd companion checksum mismatch')
                    b.parent.mkdir(parents=True,exist_ok=True)
                    shutil.copy2(a,b)
            else:
                shutil.copytree(f,target,ignore=lambda path,names:public_app_ignore(old,path,names))
            if old=='combipro':
                # The browser imports this public validation helper; no server or configuration is exposed.
                rel=Path('server/explain/explain.mjs')
                (target/rel).parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(f/rel,target/rel)
            for p in target.rglob('*'):
                if not p.is_file() or p.suffix.lower() not in TEXT or 'vendor' in p.parts:continue
                try:s=p.read_text(encoding='utf-8')
                except UnicodeDecodeError:continue
                n=rewrite(s,old)
                if n!=s:p.write_text(n,encoding='utf-8')
            records.append({'route':f'/{new}/','source':f'{label}/apps/{old}/'})
    # Legacy entry pages redirect online; assets remain available for established links and offline installations.
    for old,new in ROOT_ROUTES.items():
        p=dst/'apps'/old/'index.html'
        data=p.read_text(encoding='utf-8')
        guard=f"<script>(()=>{{const legacy=['','apps','{old}'].join('/')+'/';const p=location.pathname;if(navigator.onLine!==false&&(p===legacy||p===legacy+'index.html'))location.replace('https://manuelalvarez.dev/{new}/'+location.search+location.hash);}})();</script>"
        data=re.sub(r'<head[^>]*>',lambda m:m.group()+guard,data,count=1,flags=re.I)
        p.write_text(data,encoding='utf-8')
    # Preserve the exact design and application status cards; only update their links.
    for p in (dst/'portfolio-assets').glob('portfolio-apps-verificadas-v6.js'):
        data=p.read_text(encoding='utf-8');p.write_text(rewrite(data,''),encoding='utf-8')
    # Fail closed if obvious private credentials appear in future source revisions.
    patterns=[r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----',
              r'\b(?:sk-(?:proj-|or-v1-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|gsk_[A-Za-z0-9]{30,}|AIza[A-Za-z0-9_-]{32,}|AKIA[A-Z0-9]{16})\b',
              r'(?i)\b(?:api[_-]?key|client[_-]?secret|access[_-]?token|password)\s*[:=]\s*["\'][A-Za-z0-9_-]{22,}["\']']
    for rec in records:
        for p in (dst/rec['route'].strip('/')).rglob('*'):
            if p.is_file() and p.suffix.lower() in TEXT|{'.txt','.ts'} and p.stat().st_size<20_000_000:
                data=p.read_text(encoding='utf-8',errors='ignore')
                if any(re.search(pattern,data) for pattern in patterns):raise SystemExit(f'Credential-like content: {p.relative_to(dst)}')
    # Do not expose private routes or change any underlying service.
    missing=[]
    for m in records:check_assets(dst,m['route'].strip('/'),missing)
    if missing:raise SystemExit('Missing required local assets: '+json.dumps(missing,ensure_ascii=False))
    revisions={label:subprocess.check_output(['git','-C',str(path),'rev-parse','HEAD'],text=True).strip() for label,path in [('portfolio',src),('msb',msb)]}
    (dst/'route-manifest.json').write_text(json.dumps({'routes':records,'source_revisions':revisions},indent=2)+'\n')
    print(f'{len(records)} clean routes built and checked for local assets')
if __name__=='__main__':main()
