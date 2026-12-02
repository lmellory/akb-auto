from pathlib import Path
from lxml import html
from urllib.parse import urlsplit, unquote
import json, re, shutil, hashlib

ROOT=Path(__file__).resolve().parents[1]
REF=ROOT/'reference'
PUB=ROOT/'public'
PUB.mkdir(exist_ok=True);(PUB/'assets').mkdir(exist_ok=True)
NAMES={'batteries':'Аккумуляторы','oils':'Моторные масла','antifreeze':'Антифриз','brakefluid':'Тормозная жидкость','windshieldwasher':'Стеклоомыватель','lubricant':'Смазки','mudflaps':'Брызговики','liquimoly':'Автохимия LIQUI MOLY'}

def clean(text): return re.sub(r'\s+',' ',text or '').strip()
def main():
    manifest=json.loads((REF/'manifest.json').read_text(encoding='utf-8'))
    data={'origin':'https://akb.md','date':'2026-11-30','categories':[], 'products':[],'pages':{},'cars':[], 'assets':{},'sourceCounts':{}}
    products={}; pages={v['path']:v for v in manifest['pages']};seen_models=set()
    for asset in manifest['assets']:
        file=Path(asset['file']).name
        shutil.copyfile(REF/asset['file'],PUB/'assets'/file)
        data['assets'][asset['url']]='assets/'+file
    for category,name in NAMES.items():
        path='/catalog/list/'+category
        data['categories'].append({'id':category,'name':name,'path':path})
    for path,page in pages.items():
        tree=html.fromstring((REF/page['file']).read_text(encoding='utf-8'))
        if path.startswith('/catalog/list/'):
            cat=path.rsplit('/',1)[-1]
            for row in tree.xpath('//table[@id="catalog-list"]//tr[td]'):
                def cell(cls):
                    nodes=row.xpath('.//td[contains(concat(" ",normalize-space(@class)," ")," '+cls+' ")]')
                    return clean(nodes[0].text_content()) if nodes else ''
                article=cell('col-marking');brand=cell('col-brand');name=cell('col-name');qty=cell('col-qty')
                if not article or not name: continue
                key=brand+'|'+article
                link=row.xpath('.//td[contains(@class,"col-marking")]//a/@href')
                if key not in products:
                    product={'id':hashlib.sha1(key.encode()).hexdigest()[:12], 'article':article,'brand':brand,'name':name,'quantity':qty,'available':bool(qty and qty!='-' and qty!='0'),'categories':[cat], 'sourcePath':link[0] if link else path,'price':None}
                    # Parse only actual numeric public prices; hidden prices remain null.
                    raw=cell('col-price')
                    if re.fullmatch(r'\d+(?:[.,]\d{1,2})?',raw): product['price']=raw
                    products[key]=product
                elif cat not in products[key]['categories']: products[key]['categories'].append(cat)
        if path.startswith('/article/') or path.startswith('/news/index/') or path=='/contacts':
            containers=tree.xpath('//*[@id="article-content"] | //*[contains(concat(" ",normalize-space(@class)," ")," article-content ")] | //*[@id="news-content"]')
            if not containers: containers=tree.xpath('//*[@id="left-panel-col2"]')
            paragraphs=[]
            if containers:
                for e in containers[0].xpath('.//p | .//h1 | .//h2 | .//h3 | .//li'):
                    text=clean(e.text_content())
                    if text and text not in paragraphs and text not in ['Главная','Поиск']:paragraphs.append(text)
            pageimgs=[]
            for src in (containers[0].xpath('.//img/@src') if containers else []):
                absolute=src if src.startswith('http') else 'https://akb.md/'+src.lstrip('/')
                if absolute in data['assets']:pageimgs.append(data['assets'][absolute])
            data['pages'][path]={'title':page['title'].replace('www.akb.md - ','').strip(),'paragraphs':paragraphs,'images':pageimgs,'sourcePath':path}
        if re.match(r'^/tecdoc/car/\d+/0/[^/]+$',path):
            brand=unquote(path.rsplit('/',1)[-1]);models=[]
            for a in tree.xpath('//a[starts-with(@href,"/tecdoc/model/")]'):
                modelpath=a.get('href');label=clean(a.text_content())
                if label and modelpath not in [v['path'] for v in models]:models.append({'name':label,'path':modelpath})
                seen_models.add(modelpath)
            data['cars'].append({'name':brand,'path':path,'models':models})
    data['products']=list(products.values())
    data['cars'].sort(key=lambda c:c['name'])
    data['sourceCounts']={'pages':len(manifest['pages']),'assets':len(manifest['assets']),'products':len(data['products']),'brands':len(data['cars']),'modelLinks':len(seen_models),'unvisited':len(manifest.get('remaining',[]))}
    (PUB/'data.js').write_text('window.AKB_DATA = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    (ROOT/'data-summary.json').write_text(json.dumps(data['sourceCounts'],indent=2),encoding='utf-8')
    print(json.dumps(data['sourceCounts']))

if __name__=='__main__':main()
