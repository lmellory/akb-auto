import lm_research as l
import re
s=(l.DEST/'fallback-candidates/index.html').read_text(encoding='utf8')
links=re.findall(r'href="([^"]+)"',s)
for p in l.products:
    if p['article'] not in l.done:
        print(p['article'],[x for x in links if x.startswith('p--LM-'+p['article']+'--') and 'thmb' not in x])
