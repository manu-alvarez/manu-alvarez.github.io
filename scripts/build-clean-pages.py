#!/usr/bin/env python3
"""Build a single Pages artifact from the portfolio and existing public application sources.
The source repositories remain authoritative; only generated deployment files are duplicated.
Private/personal applications are deliberately not copied or reconfigured.
"""
import argparse, json, shutil, re, subprocess
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
MSB_ROUTES={
'agent-forge':'agent-forge','agent-builder-pro':'ai-agent-builder-pro','app-generator':'app-generator',
'msbross':'msbross-chat','multi-agent-orch':'multi-agent-orchestrator','omnidev-os':'omnidev-os',
'prompt-generator':'promptforge-studio','teringo':'teringo','uiep':'uiep','intercompiler':'intercompiler-3d',
'cuadrante-horarios':'cuadrante-horarios','perfume-ean':'perfume-ean','combipro':'combipro',
}
ROOT_ROUTES={'logisearch':'logisearch','suite-soporte':'suite-soporte','linea-cero':'linea-cero','radar-l2':'radar-l2'}
TEXT={'.html','.css','.js','.mjs','.json','.webmanifest','.md','.svg'}
IGNORED={'source','tests','tools','server','server-calendar','node_modules','.git','.github','.env','.env.local'}
def ignore(_path,names):return [n for n in names if n in IGNORED or n.startswith('.env.') or n.endswith(('.pem','.key'))]
def rewrite(s, source):
    # The personal gateway is intentionally not relocated. Its origin and session remain unchanged.
    s=s.replace('../personal-ai/client.mjs','/MSB/apps/personal-ai/client.mjs').replace('../personal-ai/','/MSB/apps/personal-ai/')
    for old,new in MSB_ROUTES.items():
        s=s.replace('/MSB/apps/'+old+'/', '/'+new+'/')
    for old,new in ROOT_ROUTES.items():
        s=re.sub(r'(?<!/MSB)/apps/'+re.escape(old)+r'/', '/'+new+'/',s)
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
            shutil.copytree(f,target,ignore=ignore)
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
