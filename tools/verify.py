from pathlib import Path
from urllib.parse import urlsplit,unquote
from lxml import html
import json,re
ROOT=Path(__file__).resolve().parents[1];PUB=ROOT/'public';errors=[]
data=json.loads((PUB/'data.js').read_text(encoding='utf-8').split('=',1)[1].strip().removesuffix(';'))
routes=json.loads((ROOT/'route-map.json').read_text(encoding='utf-8'))
for p in PUB.rglob('*.html'):
    tree=html.fromstring(p.read_text(encoding='utf-8'))
    for el in tree.xpath('//*[@src or @href]'):
        for attr in ('src','href'):
            value=el.get(attr,'');parts=urlsplit(value)
            if not value or parts.scheme or parts.netloc or not parts.path:continue
            target=p.parent/unquote(parts.path)
            if not target.exists():errors.append({'file':str(p.relative_to(ROOT)),'missing':value})
for route in routes:
    if not (PUB/route['entry']).exists():errors.append({'entry':route['entry']})
ids=[p['id'] for p in data['products']]
if len(ids)!=len(set(ids)):errors.append({'products':'duplicate IDs'})
for p in [*PUB.rglob('*.html'),*PUB.glob('*.js'),*ROOT.glob('*.md')]:
    text=p.read_text(encoding='utf-8')
    if re.search(r'[A-Za-z]:\\(?:Users|Documents)\\|(?:author|автор)\s*:',text,re.I):errors.append({'file':str(p.relative_to(ROOT)),'error':'personal attribution or workspace path'})
result={'html_files':len(list(PUB.rglob('*.html'))),'route_entries':len(routes),'products':len(ids),'source':data['sourceCounts'],'errors':errors}
(ROOT/'qa').mkdir(exist_ok=True);(ROOT/'qa/verification.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False));raise SystemExit(bool(errors))
