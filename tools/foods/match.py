import os,json,re,sys
USDA=os.environ.get('USDA','usda')
A=json.load(open(USDA+'/all.json'))
by={}
for k,f in A.items(): by.setdefault(f['d'].lower(),[]).append((k,f))
def find(q):
    src=None
    m=re.search(r'\((survey|survey-or)\)$',q)
    if m: q=q[:m.start()].strip(); src='survey' if m[1]=='survey' else None
    c=by.get(q.lower())
    pr={'sr_leg':0,'foundation':1,'survey':2}
    if c:
        c=[x for x in c if not src or x[1]['src']==src] or c
        return sorted(c,key=lambda x:pr[x[1]['src']])[0][1],'='
    ws=[w for w in re.split(r'[^a-z0-9]+',q.lower()) if w]
    best=None
    for f in A.values():
        if src and f['src']!=src: continue
        d=f['d'].lower()
        if f['n'].get('k') is None: continue
        hit=sum(w in d for w in ws)/len(ws)
        sc=hit*100-len(d)*.12-(4 if f['src']=='survey' else 0)-(30 if 'babyfood' in d else 0)+(6 if d.startswith(ws[0]) else 0)
        if best is None or sc>best[0]: best=(sc,f,hit)
    return best[1],('~' if best[2]==1 else '??')
