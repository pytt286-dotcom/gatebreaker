# Builds app/js/foods-more.js. See README.md. Run: USDA=/path/to/unzipped python3 -I tools/foods/build.py
import sys,glob,re,json,math,os
HERE=os.path.dirname(os.path.abspath(__file__)); APP=HERE+'/../../app/js'; sys.path.insert(0,HERE)
from match import find
K=['k','p','c','f','fb','sg','na','po','sf','cl']
def raw(q):
    if q[0]=='@': # 1.17 a pack's label: @grams:kcal,protein,carbs,fat,fibre,sugar,sodium,cholesterol for the whole pack
        g,v=q[1:].split(':'); g=float(g); v=[float(x) for x in v.split(',')]; assert len(v)==8,q
        k,p,c,f,fb,sg,na,cl=(x*100/g for x in v); drink=k<100 and p+c+f<20
        return dict(k=k,p=p,c=c,f=f,fb=fb,sg=sg,na=na,po=max(60 if drink else 90,p*(30 if drink else 14)) if k>8 else 15,sf=f*.33,cl=cl),'l'
    if q[0]=='=':
        v=[float(x) for x in q[1:].split(',')]; assert len(v)==10,q; return dict(zip(K,v)),'e'
    f,_=find(q); n=f['n']; d={k:float(n.get(k) or 0) for k in K}
    # fill gaps from the survey/foundation twin where SR has none
    d['alc']=float(n.get('alc') or 0); d['_miss']=[k for k in K if n.get(k) is None]; d['_d']=f['d']
    return d,'u'
ING={}
for l in open(HERE+'/ingredients.txt'):
    c,q=l.rstrip('\n').split('|',1); ING[c]=raw(q)[0]
def up(v,m=1): return v*m
def fin(d,mode):
    if mode=='e': m=dict(k=1,p=1,c=1,f=1,fb=1,sg=1,na=1,po=1,sf=1,cl=1)
    elif mode=='l': m=dict(k=1.02,p=.97,c=1,f=1,fb=.95,sg=1,na=1.02,po=.9,sf=1.05,cl=1)
    elif mode=='u': m=dict(k=1.05,p=.95,c=1,f=1.03,fb=.92,sg=1.04,na=1.05,po=.92,sf=1.04,cl=1.05)
    else: m=dict(k=1.07,p=.95,c=1.02,f=1.06,fb=.9,sg=1.05,na=1.08,po=.9,sf=1.05,cl=1.05)
    o={k:d[k]*m[k] for k in K}
    o['k']=math.ceil(o['k']-1e-6) if mode!='e' else round(o['k'])
    if mode!='e' and o['k']>100: o['k']=5*math.ceil(o['k']/5) if mode=='r' else o['k']
    for k in ('p','c','f','fb','sg','sf'): o[k]=round(o[k],1)
    for k in ('na','po','cl'): o[k]=round(o[k])
    o['fb']=min(o['fb'],o['c']); o['sg']=min(o['sg'],o['c']); o['sf']=min(o['sf'],o['f'])
    o['k']=min(o['k'],900); o['f']=min(o['f'],100)
    return o
OV={'Custard apple (noina)':dict(sg=19),'Elderberry':dict(sg=7),'Jujube, green (phutsa)':dict(fb=1.5,sg=14),'Pomelo':dict(sg=7.5),'Rose apple (chomphu)':dict(fb=1.2,sg=4.5),'Sapodilla (lamut)':dict(sg=14),'Goji berries, dried':dict(po=1000),'Bamboo shoots, boiled':dict(sg=.5),'Bell pepper, yellow':dict(sg=5),'Long beans, cooked':dict(fb=3.5,sg=2.5),'Morning glory, boiled':dict(sg=.5),'Mushrooms, ear (black fungus)':dict(fb=3,sg=.5),'Tomatoes, sun-dried in oil':dict(sg=12),'Potato salad':dict(sg=2.5),'White rice, short grain (Japanese), cooked':dict(fb=.3,sg=.1),'Soba noodles, cooked':dict(fb=1.5,sg=.5),'Naan':dict(cl=5),'English muffin':dict(sg=3.5),'Pancake':dict(fb=.9,sg=6),'Waffle':dict(fb=1.2,sg=5),'French toast':dict(fb=1,sg=6),'Coconut milk (cooking)':dict(fb=1,sg=2.5),'Trail mix':dict(fb=5,sg=22),'Falafel':dict(fb=4.5,sg=1.5),'Watermelon seeds, roasted':dict(fb=3,sg=1),'Chia seeds':dict(sg=.3),'Ice cream, strawberry':dict(sg=23),'Banana bread / cake':dict(sg=30),'Balsamic vinegar':dict(sg=15),'Squid, fried rings':dict(sg=.2),'Pesto':dict(cl=8)}
rows=[]; cat=None; probs=[]
def units(u,nm):
    out=[]
    for x in filter(None,u.split(',')):
        a,b=x.split(':'); out.append([a,float(b) if '.' in b else int(b)])
    return out
for fn in sorted(glob.glob(HERE+'/spec/*.txt')):
    rec='/r' in fn
    for l in open(fn):
        l=l.strip()
        if not l: continue
        if l[0]=='#': cat=l[1:]; continue
        x=l.split('|')
        if len(x)!=6: probs.append('FIELDS '+l[:60]); continue
        if rec:
            en,th,g,u,al,r=x
            if r[0]=='=': d,m=raw(r)
            else:
                d={k:0 for k in K}; tot=0
                for it in r.split(','):
                    i,w=it.split(':'); w=float(w); tot+=w
                    for k in K: d[k]+=ING[i][k]*w/100
                if abs(tot-float(g))/float(g)>.12: probs.append(f'SUM {en}: {tot} vs {g}')
                d={k:v/tot*100 for k,v in d.items()}; m='r'
            alc=0
        else:
            en,th,q,g,u,al=x; d,m=raw(q); alc=d.get('alc',0)
            if 0: probs.append(f"MISS {en}: {d['_miss']} ({d['_d']})")
        if not rec: d={**d,**OV.get(en,{})}
        o=fin(d,m); e=4*o['p']+4*(o['c']-o['fb'])+2*o['fb']+9*o['f']+7*alc
        if o['k']>25 and not re.search(r'beer|wine|soju|sake|spirit|whisk|Lao|cocktail|creatine|stevia|psyllium|vinegar|chewing',en,re.I) and abs(e-o['k'])/o['k']>.14: probs.append(f"KCAL {en}: {o['k']} vs {e:.0f} p{o['p']} c{o['c']} f{o['f']} fb{o['fb']}")
        if o['sg']>o['c'] or o['sf']>o['f']: probs.append('SUB '+en)
        rows.append(dict(en=en,th=th,cat=cat,o=o,g=float(g),u=units(u,en),al=al,m=m))
if __name__=='__main__':
    base=set(re.findall(r"\[(?:'|\")([^'\"]+)(?:'|\"), ?\d",open(APP+'/foods.js').read()))
    seen={}
    for r in rows:
        for k in(r['en'].lower(),r['th']):
            if k in seen: print('DUP',k)
            seen[k]=1
        if r['en'] in base: print('BASE DUP',r['en'])
    print('\n'.join(probs)); print(len(rows), {m:sum(r['m']==m for r in rows) for m in 'luer'})
    CATS=['store','thai','asia','west','meat','carb','fruit','veg','dairy','snack','drink','sauce']
    CM={'7-Eleven and packaged':'store','Thai dishes':'thai','Japanese, Korean, Chinese':'asia','Western, Indian, world':'west','Meat, fish, eggs':'meat','Rice, noodles, bread':'carb','Fruit':'fruit','Vegetables':'veg','Dairy, nuts, beans, oils':'dairy','Snacks and sweets':'snack','Drinks':'drink','Sauces and supplements':'sauce'}
    f=lambda v:(str(int(v)) if v==int(v) else str(v).lstrip('0') if 0<v<1 else str(v))
    q=lambda s:json.dumps(s,ensure_ascii=False)
    for r in rows:
        if r['m']=='r' and r['o']['na']<350: r['o']['na']=round(r['o']['na']*1.25)
    L=[]
    for c in CATS:
        L.append(f'  // {c}')
        for r in rows:
            if CM[r['cat']]!=c: continue
            o=r['o']; u=','.join(f"{a}:{f(b)}" for a,b in r['u'])
            L.append(f"  [{q(r['en'])},{q(r['th'])},{q(c)},{','.join(f(o[k]) for k in K)},{f(r['g'])},{q(u)},{q(r['al'])},{0 if r['m']=='u' else 1}],")
    B=[(l.strip()+'||').split('|')[:3] for l in open(HERE+'/base-units.txt') if l.strip()]
    assert len({a for a,_,_ in B})==len(B)
    for a,_,_ in B: assert a in base,a
    head='''// ============================================================================
// foods-more.js — GENERATED by tools/foods/build.py (1.16). Don't edit by hand:
// change tools/foods/spec/*.txt and run the script.
// Row: [English name, Thai name, category, kcal, protein, carbs, fat, fibre, sugar, sodium mg,
//       potassium mg, saturated fat, cholesterol mg (all per 100 g), usual serving g,
//       measures ("cup:140" = one cup weighs 140 g), other words people search for,
//       0 = single food from USDA FoodData Central (public domain), 1 = our estimate:
//       a dish worked out from its ingredients, or typical published/label values].
// Group 'store' (1.17): what is printed on 7-Eleven and supermarket packs, rounded; recipes change, a scan is exact.
// Same rule as foods.js: calories, sugar, sodium, saturated fat and cholesterol on the
// high side; protein, fibre and potassium on the low side (coach's rule).
// Loaded after the first screen, so it never slows the start (foods.js loadMoreFoods).
// ============================================================================
'''
    open(APP+'/foods-more.js','w').write(head+'export const MORE = [\n'+'\n'.join(L)+'\n];\n/** Measures and other search words for the foods in foods.js. */\nexport const BASE_UNITS = {\n'+'\n'.join(f"  {q(a)}: [{q(b)}, {q(c)}]," for a,b,c in B)+'\n};\n')
