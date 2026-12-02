import lm_research as l
import re,gzip,json
ps={p['article']:p for p in l.products}
def volume(t):
    m=re.search(r'(\d+(?:[.,]\d+)?)\s*(ml|мл|kg|кг|l|л|g|г)(?![a-zа-я])',t,re.I)
    if not m:return None
    n=float(m[1].replace(',','.'));u=m[2].lower()
    if u in ['l','л']:return ('volume',n*1000)
    if u in ['ml','мл']:return ('volume',n)
    if u in ['kg','кг']:return ('weight',n*1000)
    return ('weight',n)
conflicts=[]
for r in l.manifest:
    art=r['article'];u=r['source_url_or_note'].split('#')[0]
    key=('de-de-' if '/de/de/' in u else ('global-' if '/en/gb/' not in u else ''))+u.split('/')[-1].replace('.html','')
    s=gzip.decompress((l.CACHE/(key+'.html.gz')).read_bytes()).decode()
    row=re.search(r'data-variant-link[^>]*#'+art+r'".*?(?=Language line)',s,re.S)
    text=re.sub(r'\s+',' ',re.sub('<[^>]+>',' ',row[0])).strip() if row else ''
    a=volume(ps[art]['name']);b=volume(text.split('Container contents:')[-1])
    if a and b and a!=b:
        conflicts.append({'article':art,'catalog_name':ps[art]['name'],'official_variant':text,'catalog_pack':a,'official_pack':b,'source':r['source_url_or_note'],'reason':'Exact article but source catalog pack size/unit differs from manufacturer; do not use until catalog is reconciled.'})
        print(art,ps[art]['name'],'=>',text,flush=True)
(l.C/'photos-liquimoly-conflicts.json').write_text(json.dumps(conflicts,ensure_ascii=False,indent=2),encoding='utf8')
print('CONFLICTS',len(conflicts))
