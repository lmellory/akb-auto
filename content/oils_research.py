import requests, re, json, html, io
from pathlib import Path
from urllib.parse import urljoin, unquote
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT=Path(__file__).parent
OUT=ROOT/'photo-sources'/'oils'
OUT.mkdir(parents=True,exist_ok=True)
s=requests.Session();s.trust_env=False
base='https://mitan-daten.de'
categories=['motorenoele-en/pkw-motorenoele-en','motorenoele-en/2-takt-motorenoele-en','getriebeoele-en/automatik-getriebeoele-en','getriebeoele-en/getriebeoele-en','bremsfluessigkeiten-en','kuehlerschutzmittel-en','scheibenreiniger-en']
def fetch(path):
    url=urljoin(base,path)
    try:
        r=s.get(url,timeout=30);r.raise_for_status()
        return url,r.text
    except Exception as e:return url,str(e)
def run():
    pages=list(ThreadPoolExecutor(6).map(fetch,['/index.php/en/produkte-en/'+p for p in categories]))
    products={}
    for url,t in pages:
        (OUT/(url.split('/')[-1]+'.html')).write_text(t,encoding='utf-8')
        for href,title in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',t,re.S):
            if href.startswith('/index.php/en/produkte-en/') and href.count('/')>=6:
                products[urljoin(base,href)]=re.sub('<[^>]+>','',title).strip()
    print('product pages',len(products),flush=True)
    results=[]
    for url,t in ThreadPoolExecutor(8).map(fetch,products):
        slug=url.split('/')[-1]
        (OUT/(slug+'.html')).write_text(t,encoding='utf-8')
        imgs=re.findall(r'<img[^>]*src="([^"]*daten/images/[^"]+)"[^>]*>',t)
        title=re.search(r'<h1[^>]*>(.*?)</h1>',t,re.S)
        row={'url':url,'title':html.unescape(re.sub('<[^>]+>','',title.group(1))).strip() if title else slug,'images':[]}
        for src in dict.fromkeys(imgs):
            image_url=urljoin(base,src)
            try:
                r=s.get(image_url,timeout=25);r.raise_for_status()
                im=Image.open(io.BytesIO(r.content))
                fn=slug+Path(unquote(src)).suffix
                (OUT/fn).write_bytes(r.content)
                row['images'].append({'image_url':image_url,'file':'photo-sources/oils/'+fn,'width':im.width,'height':im.height})
            except Exception as e:row['images'].append({'error':str(e),'image_url':image_url})
        results.append(row)
        (ROOT/'oils-mitan-research.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(results,ensure_ascii=False,indent=2))
if __name__=='__main__':run()

