import lm_research as l
import re,gzip,json,concurrent.futures

slugs=['diesel-high-tech-5w-40-p000304','diesel-leichtlauf-10w-40-p000286','speed-air-freshener-lemon-p001063','lock-care-de-icer-p000515','diesel-flow-fit-p000032','speed-tec-gasoline-p000046','speed-tec-diesel-p000028','pro-line-jetclean-benzin-system-reiniger-p000084','dpf-spray-probe-long-30-cm-p003762','dpf-probe-with-5-interchangeable-tips-p000582','plastic-restorer-exterior-p005605','polish-wax-p005488','wax-p005483','shine-polish-p005482','paint-restorer-p005484','super-diesel-leichtlauf-10w-40-p000305','diesel-flow-fit-k-p000033','octane-plus-p000043']
urls=['https://www.liqui-moly.com/en/'+s+'.html' for s in slugs]
(l.C/'lm-more-seeds.json').write_text(json.dumps(urls))

def cache(u):
    key='global-'+u.split('/')[-1].replace('.html','')
    try:
        s=l.get(u).text
        (l.CACHE/(key+'.html.gz')).write_bytes(gzip.compress(s.encode()))
        matches=sorted(set(re.findall('gallery-preview-([0-9]+)',s))&{p['article'] for p in l.products if p['article'] not in l.done})
        print(key,matches,flush=True)
    except Exception as e:print('ERROR',key,e,flush=True)

if __name__=='__main__':
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:
        for _ in ex.map(cache,urls):pass
