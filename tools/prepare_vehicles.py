from pathlib import Path
from lxml import html
import json,shutil,re
from datetime import date
ROOT=Path(__file__).resolve().parents[1]
def clean(s):return ' '.join(s.split())
def main():
 p=ROOT/'public/data.js';d=json.loads(p.read_text('utf8').split('=',1)[1].strip().removesuffix(';'))
 manifest=json.loads((ROOT/'reference/manifest.json').read_text('utf8'))if (ROOT/'reference/manifest.json').exists()else {'pages':[]};lookup={m['path']:m for c in d['cars'] for m in c['models']}
 by_id={}
 for model in lookup.values():by_id.setdefault(model['path'].split('/')[3],[]).append(model)
 for page in manifest['pages']:
  if '/tecdoc/car/'not in page['path']:continue
  doc=html.fromstring((ROOT/'reference'/page['file']).read_text('utf8'))
  for row in doc.xpath('//table[@id="tecdoc-car-table"]//tr[td]'):
   links=row.xpath('.//a/@href');years=row.xpath('.//td[@class="col-years"]')
   if links and links[0]in lookup and years:lookup[links[0]]['years']=clean(years[0].text_content())
 out=ROOT/'public/assets/vehicles';out.mkdir(exist_ok=True);variants=0;models=0
 payloads={p.stem:p for p in out.glob('*.json')}
 payloads.update({p.stem:p for p in (ROOT/'reference/vehicles').glob('*.json')if p.stem!='report'})
 for source in payloads.values():
  if source.stem=='report':continue
  value=json.loads(source.read_text('utf8'))
  if 'variants'not in value:continue
  if source.resolve()!=(out/source.name).resolve():shutil.copyfile(source,out/source.name)
  models+=1;variants+=len(value['variants'])
  allowed=set()
  for variant in value['variants']:
   years=re.findall(r'\b(?:18|19|20)\d{2}\b',variant['years'])
   if years:allowed.update(range(max(1886,int(years[0])),min(date.today().year,int(years[1])if len(years)>1 else date.today().year)+1))
  if allowed:
   for model in by_id.get(value['id'],[]):model['availableYears']=sorted(allowed)

 merged={}
 for car in d['cars']:
  if car['name']not in merged:merged[car['name']]={**car,'models':[]}
  known={m['path']for m in merged[car['name']]['models']}
  merged[car['name']]['models'].extend(m for m in car['models']if m['path']not in known)
 d['cars']=list(merged.values())
 d['sourceCounts'].update({'modelsWithVariants':models,'variants':variants,'brands':len(d['cars'])})
 # Customer payload uses local asset names; retain import provenance only in reference.
 d.pop('origin',None);d['assets']={k.rsplit('/',1)[-1]:v for k,v in d['assets'].items()}
 for page in d['pages'].values():
  page['title']=page['title'].replace('www.akb.md - ','').replace('www.akb.md','AKB')
 p.write_text('window.AKB_DATA = '+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n','utf8')
 print(json.dumps({'vehicleModels':models,'variants':variants,'modelYears':sum(bool(v.get('years')) for v in lookup.values())}))
if __name__=='__main__':main()
