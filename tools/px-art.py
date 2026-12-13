# Rebuilds app/img/art/rank-*.webp and plan-*.webp (1.12) from the Pixabay originals listed in tools/px-crops.json.
# Run from the repo root:  python3 tools/px-art.py [only-names-containing]
# Needs: pip install pillow. Originals download to tools/.art-src/px/ (git-ignored).
# Crop: 3:4, centred on x = cx (0–1), starting at y = top (0–1), zoom 1 = as tall as the picture allows. Output 480×640 WebP q80.
import json, os, sys, subprocess
from PIL import Image
C = json.load(open('tools/px-crops.json'))
os.makedirs('tools/.art-src/px', exist_ok=True)
for name, v in C.items():
    if len(sys.argv) > 1 and sys.argv[1] not in name: continue
    base, ext = v['cdn'].rsplit('.', 1)
    src = f"tools/.art-src/px/{v['pixabay']}.{ext}"
    if not os.path.exists(src): subprocess.run(['curl', '-s', '-o', src, f'https://cdn.pixabay.com/photo/{base}_1280.{ext}'], check=True)
    im = Image.open(src).convert('RGB'); W, H = im.size
    h = min(H, W * 4 / 3) / v['zoom']; w = h * 3 / 4
    x0 = min(max(v['cx'] * W - w / 2, 0), W - w); y0 = min(max(v['top'] * H, 0), H - h)
    im.crop((round(x0), round(y0), round(x0 + w), round(y0 + h))).resize((480, 640), Image.LANCZOS).save(f'app/img/art/{name}.webp', 'WEBP', quality=80, method=6)
    print(name)
