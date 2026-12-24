# Step 2 of 2: cuts the muscles of tools/bodymap-src.json into the parts that can be trained separately (1.17:
# upper / mid / lower chest, front / side / rear delts, …) and writes app/js/bodymap.js.
#   pip install svgpathtools shapely && python3 tools/bodymap-parts.py
import json, os, re
from svgpathtools import parse_path
from shapely.geometry import Polygon, LineString, box
from shapely.ops import unary_union
from shapely.affinity import affine_transform
import numpy as np
R=os.path.dirname(os.path.abspath(__file__)); B=json.load(open(R+'/bodymap-src.json'))
GAP=3
def poly(d):
    p=parse_path(d); n=max(24,int(p.length()/2.2)); P=Polygon([(z.real,z.imag) for z in(p.point(i/n) for i in range(n))]); return P if P.is_valid else P.buffer(0)
def out(g):
    g=g.simplify(.28); gs=getattr(g,'geoms',[g]); r=[]
    for q in gs:
        if q.area<30: continue
        c=[(round(x,1),round(y,1)) for x,y in list(q.exterior.coords)[:-1]]; f=lambda v:('%g'%v)
        s='M'+f(c[0][0])+' '+f(c[0][1])+'L'; prev=c[0]; s+=' '.join(f(x)+' '+f(y) for x,y in c[1:]); r.append(s+'Z')
    return r
def absm(d):
    """A leading relative m is absolute on its own, but not once paths are joined into one: write it as M."""
    m=re.match(r'm([-\d.]+ [-\d.]+)(.*)$',d,re.S); return d if not m else 'M'+m[1]+(('l'+m[2].lstrip()) if re.match(r'\s*[-\d.]',m[2]) else m[2])
def cut(P,line,ext=600):
    """Split by a polyline given left-to-right; returns (above, below)."""
    xs=[p[0] for p in line]; up=Polygon([(xs[0]-ext,line[0][1])]+line+[(xs[-1]+ext,line[-1][1]),(xs[-1]+ext,-9999),(xs[0]-ext,-9999)]); up=up.buffer(0)
    return P.intersection(up).buffer(-GAP/2,join_style=1),P.difference(up).buffer(-GAP/2,join_style=1)
def curve(a,b,bulge,n=9): # from a to b with a soft bow
    return [(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t+bulge*4*t*(1-t)) for t in np.linspace(0,1,n)]
def axis_split(P,mid,f=.5):
    """Split a limb muscle along its long axis: (outer, inner) seen from the body's midline."""
    c=np.array(P.exterior.coords); m=c.mean(0); u,s,v=np.linalg.svd(c-m); a=v[0]*(1 if v[0][1]>0 else -1); nrm=np.array([-a[1],a[0]]); 
    if (m[0]-mid)*nrm[0]<0: nrm=-nrm  # nrm points outwards
    w=(c-m)@nrm; k=w.min()+(w.max()-w.min())*f; o=m+nrm*k; L=2000; q=Polygon([tuple(o-a*L),tuple(o+a*L),tuple(o+a*L+nrm*L),tuple(o-a*L+nrm*L)])
    return P.intersection(q).buffer(-GAP/2),P.difference(q).buffer(-GAP/2)
def build(sex,view):
    b=B[sex][view]; S={k:[poly(d) for d in v] for k,v in b['parts'].items()}; x0,_,w,_=map(float,b['vb'].split()); 
    o=[P for k in('chest','abs','gluteal') for P in S.get(k,[])]; bb=unary_union(o).bounds; mid=(bb[0]+bb[2])/2
    M={}; add=lambda k,g:M.setdefault(k,[]).append(g); out_of=lambda P:abs(P.centroid.x-mid)
    for P in S.get('chest',[]):
        l,t,r,bt=P.bounds; h=bt-t; left=P.centroid.x<mid; ix,ox=(r,l) if left else (l,r)
        def ln(fi,fo,bow): a=(ox,t+h*fo); c=(ix,t+h*fi); return curve(*sorted([a,c]),bow*h)
        up,rest=cut(P,ln(.27,.47,.05)); m,lo=cut(rest,ln(.8,.6,.03)); add('uchest',up); add('mchest',m); add('lchest',lo)
    D=S.get('deltoids',[])
    if view=='front':
        if len(D)==4:
            for P in D: add('sdelt' if out_of(P)>np.median([out_of(q) for q in D]) else 'fdelt',P)
        else:
            for P in D: a,c=axis_split(P,mid,.6); add('sdelt',a); add('fdelt',c)
        for P in S['trapezius']: add('utrap',P)
    else:
        for P in D: a,c=axis_split(P,mid,.58); add('sdelt',a); add('rdelt',c)
        for P in S['trapezius']:
            l,t,r,bt=P.bounds; h=bt-t; left=P.centroid.x<mid; e=lambda f,sl:sorted([(l,t+h*(f+(-sl if left else 0))),(r,t+h*(f+(0 if left else -sl)))])
            a,rest=cut(P,e(.27,.02)); m,lo=cut(rest,e(.62,.04)); add('utrap',a); add('upback',m); add('midback',lo)
        U=S['upper-back']; big=sorted(U,key=lambda p:-p.area)[:2]
        for P in U: add('lats' if P in big else 'upback',P)
        for P in S['lower-back']: add('lowback',P)
        for P in S['gluteal']: add('gmax' if P.area>.5*max(q.area for q in S['gluteal']) else 'gmed',P)
        H=S['hamstring']; hb=unary_union(H).bounds; y=hb[1]+(hb[3]-hb[1])*.5
        for P in H:
            a,c=cut(P,[(P.bounds[0],y),(P.bounds[2],y)]); 
            for k,g in(('uham',a),('lham',c)):
                if g.area>60: add(k,g)
    for P in S.get('biceps',[]): a,c=axis_split(P,mid,.52); add('bilong',a); add('bishort',c)
    Tr=S.get('triceps',[])
    if view=='front':
        for P in Tr: add('trilong',P)
    else:
        for sd in(-1,1):
            q=[P for P in Tr if (P.centroid.x-mid)*sd>0]; inn=min(q,key=lambda p:abs(p.centroid.x-mid)-(p.centroid.y>np.mean([z.centroid.y for z in q]))*0)
            inn=max(q,key=lambda p:p.area) if sex=='female' else min(q,key=out_of)
            for P in q: add('trilong' if P is inn else 'trilat',P)
    F=S.get('forearm',[])
    if view=='back':
        for P in F: add('fext',P)
    else:
        for sd in(-1,1):
            q=[P for P in F if (P.centroid.x-mid)*sd>0]; big=max(q,key=lambda p:p.area)
            for P in q: add('fext' if P is big else 'fflex',P)
    A=S.get('abs',[]); ys=sorted({round(P.centroid.y/12) for P in A})
    for P in A: add('uabs' if sorted(q.centroid.y for q in A).index(P.centroid.y)<4 else 'labs',P)
    for P in S.get('obliques',[]): add('obl',P)
    for P in S.get('adductors',[]): add('adductors',P)
    Q=S.get('quadriceps',[])
    for P in Q: add('rectus' if P.area>.6*max(q.area for q in Q) else 'vasti',P)
    C=S['calves']
    if view=='back':
        cb=unary_union(C).bounds
        for P in C: add('gastroc' if P.centroid.y<cb[1]+(cb[3]-cb[1])*.6 else 'soleus',P)
    else:
        for P in C: add('gastroc' if out_of(P)<np.mean([out_of(q) for q in C]) else 'soleus',P)
    # untouched shapes keep their original smooth curves
    src={id(P):d for k in S for P,d in zip(S[k],b['parts'][k])}
    m={k:[d for P in v for d in([absm(src[id(P)])] if id(P) in src else out(P))] for k,v in M.items()}
    sk={k:[absm(d) for d in b['parts'][k]] for k in b['parts'] if k in('neck','knees','hands','ankles','feet','head','hair','tibialis')}
    return dict(vb=b['vb'],outline=b['outline'],sk=sk,m=m)
OUT={s:{v:build(s,v) for v in('front','back')} for s in('male','female')}
HEAD='''// ============================================================================
// bodymap.js — male and female body outlines (front + back) split into muscle parts.
// GENERATED by tools/bodymap-build.mjs + tools/bodymap-parts.py from react-native-body-highlighter 3.2.0
// (MIT licence, (c) 2022 ELABBASSI Hicham, https://github.com/HichamELBSI/react-native-body-highlighter).
// Do not edit by hand. m = parts by the ids in exercises.js (PARTS); sk = head, hands, knees… (never coloured).
//
// MIT License. Copyright (c) 2022 ELABBASSI Hicham. Permission is hereby granted, free of charge,
// to any person obtaining a copy of this software and associated documentation files (the
// "Software"), to deal in the Software without restriction, including without limitation the
// rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the
// Software, and to permit persons to whom the Software is furnished to do so, subject to the
// following conditions: The above copyright notice and this permission notice shall be included
// in all copies or substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS",
// WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
// OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN
// ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE
// OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
// ============================================================================
'''
f=R+'/../app/js/bodymap.js'; open(f,'w').write(HEAD+'export const BODY = '+json.dumps(OUT,separators=(',',':'))+';\n')
print(os.path.getsize(f)//1024,'KB'); [print(s,v,{k:len(x) for k,x in OUT[s][v]['m'].items()}) for s in OUT for v in OUT[s]]
