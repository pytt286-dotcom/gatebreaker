# Rebuilds app/img/art/*.webp (1.11) from public-domain (CC0) museum engravings.
# Run from the repo root:  python3 tools/art-render.py [only-this-name]
# Needs: pip install numpy opencv-python pillow. Downloads go to tools/.art-src/ (git-ignored).
# tools/art-pool.json = source images, tools/art-crops.json = which image + crop for each file.
# Crops stay head-to-chest on purpose (no nudity). Grey ink on white; the app tints it with CSS.
import json, os, sys, urllib.request
import numpy as np, cv2
from PIL import Image
pool=json.load(open('tools/art-pool.json'))
# name: (pool key, crop x0,y0,x1,y1 as fractions of the image)
C = json.load(open('tools/art-crops.json'))
os.makedirs('tools/.art-src',exist_ok=True)
def fetch(key):
    p=f'tools/.art-src/{key}.jpg'
    if os.path.exists(p) and os.path.getsize(p)>1000: return p
    o=pool[key]; u=o.get('big') or o['small']
    open(p,'wb').write(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'}),timeout=180).read()); return p
W,H=300,400
only = sys.argv[1] if len(sys.argv)>1 else ''
for name,(key,x0,y0,x1,y1) in C.items():
    if only and only not in name: continue
    im=cv2.imread(fetch(key))
    h,w=im.shape[:2]
    # keep 3:4: widen/narrow the crop around its centre
    cx,cy=(x0+x1)/2*w,(y0+y1)/2*h; ch=(y1-y0)*h; cw=ch*W/H
    X0,Y0=int(max(0,cx-cw/2)),int(max(0,cy-ch/2)); X1,Y1=int(min(w,cx+cw/2)),int(min(h,cy+ch/2))
    crop=im[Y0:Y1,X0:X1]
    g=cv2.cvtColor(crop,cv2.COLOR_BGR2GRAY)
    g=cv2.resize(g,(W,H),interpolation=cv2.INTER_AREA)
    # even out contrast between prints, then paper -> white, ink -> black
    g=cv2.createCLAHE(clipLimit=1.6,tileGridSize=(4,4)).apply(g)
    lo,hi=np.percentile(g,2),np.percentile(g,94)
    v=np.clip((g.astype(np.float32)-lo)/max(1,hi-lo),0,1)
    v=np.power(v,1.15)
    # gentle vignette: edges darken a little, like an old print in a frame
    yy,xx=np.mgrid[0:H,0:W]; r=np.sqrt(((xx-W/2)/(W/2))**2+((yy-H/2)/(H/2))**2)
    v=v*(1-0.22*np.clip(r-0.65,0,1)**1.5)
    out=(v*255).astype(np.uint8)
    out=cv2.GaussianBlur(out,(0,0),0.45)
    Image.fromarray(out,'L').save(f'app/img/art/{name}.webp','WEBP',quality=62,method=6)
# preview sheet on a dark card
names=[n for n in C if (not only or only in n)]
cols=6; S=0.5
sheet=Image.new('RGB',(int(W*S)*cols,int((H*S+14))*((len(names)+cols-1)//cols)),(14,18,28))
from PIL import ImageDraw; d=ImageDraw.Draw(sheet)
for i,n in enumerate(names):
    t=np.asarray(Image.open(f'app/img/art/{n}.webp').convert('L').resize((int(W*S),int(H*S))),np.float32)/255
    col=np.array([240,196,25]) if 'hero' in n or 'rank-B' in n else np.array([79,227,255]) if 'immortal' in n or 'rank-N' in n else np.array([207,216,230])
    rgb=(t[...,None]*col[None,None,:]).astype(np.uint8)
    x=(i%cols)*int(W*S); y=(i//cols)*int(H*S+14)
    sheet.paste(Image.fromarray(rgb),(x,y)); d.text((x+2,y+int(H*S)),n,fill=(255,120,120))
sheet.save('tools/.art-src/preview.jpg',quality=85)
print('sizes', sorted(os.path.getsize(f'app/img/art/{n}.webp')//1024 for n in names))
