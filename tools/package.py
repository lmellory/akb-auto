from pathlib import Path
import csv,json,zipfile
ROOT=Path(__file__).resolve().parents[1]
output=ROOT.parent/'AKB-site-photos-v4.zip'
excluded_dirs={'.git','__pycache__','node_modules','reference','photo-tests'}
excluded_files={'refine_customer_copy.py','vehicle-ui.txt'}
with (ROOT/'content/product-photos.csv').open(encoding='utf-8-sig',newline='') as f:
 approved_sources={(ROOT/'content'/row['source_file']).resolve() for row in csv.DictReader(f) if row['approved']=='yes'}
files=[]
for p in ROOT.rglob('*'):
 if not p.is_file():continue
 relative=p.relative_to(ROOT)
 if 'photo-sources' in relative.parts and p.resolve() not in approved_sources:continue
 if any(x in excluded_dirs for x in relative.parts) or p.name in excluded_files or p.suffix.lower()in {'.log','.zip','.pyc'}:continue
 if relative.parts[0]=='qa' and p.name not in {'verification-photos-v4.json','photos-v4.jpg'}:continue
 files.append(p)
with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED,compresslevel=6)as z:
 for p in sorted(files):z.write(p,'AKB-site/'+p.relative_to(ROOT).as_posix())
with zipfile.ZipFile(output)as z:
 damaged=z.testzip()
 if damaged:raise RuntimeError(damaged)
print(json.dumps({'archive':output.name,'files':len(files),'bytes':output.stat().st_size,'integrity':'ok'}))
