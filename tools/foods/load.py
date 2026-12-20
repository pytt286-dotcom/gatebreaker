import os,csv,glob,json,re
USDA=os.environ.get('USDA','usda')
NU={'1003':'p','1004':'f','1005':'c','1079':'fb','2000':'sg','1063':'sg','1093':'na','1092':'po','1258':'sf','1253':'cl','1018':'alc','1051':'w'}
NB={'208':'k','203':'p','204':'f','205':'c','291':'fb','269':'sg','307':'na','306':'po','606':'sf','601':'cl','221':'alc','255':'w'}
def load(tag):
    d=glob.glob(f'{USDA}/*{tag}*/')[0]
    foods={r['fdc_id']:{'d':r['description'],'cat':r.get('food_category_id',''),'t':r['data_type'],'n':{}} for r in csv.DictReader(open(d+'food.csv'))}
    if tag=='foundation': foods={k:v for k,v in foods.items() if v['t']=='foundation_food'}
    nb={}
    for r in csv.DictReader(open(d+'nutrient.csv')): nb[r['id']]=r
    for r in csv.DictReader(open(d+'food_nutrient.csv')):
        f=foods.get(r['fdc_id']); 
        if not f: continue
        i=r['nutrient_id']; a=float(r['amount'] or 0)
        if tag=='survey':
            if i in NB: f['n'][NB[i]]=a
            continue
        if i in NU: f['n'].setdefault(NU[i],a)
        elif i in('1008','208'): f['n']['k']=a
        elif i in('2047','2048'): f['n'].setdefault('k2',a)
    # survey uses nutrient numbers
    P={}
    try:
        for r in csv.DictReader(open(d+'food_portion.csv')): P.setdefault(r['fdc_id'],[]).append(((r['portion_description'] or (r['amount']+' '+(r.get('modifier') or ''))).strip(),float(r['gram_weight'] or 0)))
    except Exception as e: print(e)
    for k,f in foods.items(): f['src']=tag; f['pt']=P.get(k,[]); f['n'].setdefault('k',f['n'].get('k2'))
    return foods
out={}
for t in('survey','sr_leg','foundation'):
    x=load(t); print(t,len(x)); out.update(x)
json.dump(out,open(USDA+'/all.json','w'))
for q in('Cherries, raw','Cherries, sweet, raw'):
    for k,f in out.items():
        if f['d']==q: print(k,f)
