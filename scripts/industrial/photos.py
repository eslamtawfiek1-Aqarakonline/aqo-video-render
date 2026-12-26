#!/usr/bin/env python3
"""Real photos of the property -> public/auto/ind_N.jpg, and what the director needs to know about each one.
   photos.py property.json --root FOLDER --out REPO   prints a JSON list
   What it does to a photo: turns it upright (EXIF), one colour space (sRGB), at most 2200 px, and a gentle levels correction so photos
   from different phones sit next to each other. It never paints, removes or adds anything. A photo that is too small or out of focus is
   left out and named, so the person can send another one."""
import argparse, io, json, os
import numpy as np
from PIL import Image, ImageCms, ImageOps
A = argparse.ArgumentParser(); A.add_argument('property'); A.add_argument('--root', default='.'); A.add_argument('--out', default='.'); A = A.parse_args()
KIND = {'exterior', 'interior', 'detail', 'land'}; out = []; os.makedirs(f'{A.out}/public/auto', exist_ok=True)
for i, p in enumerate(json.load(open(A.property)).get('photos', [])):
    r = {'src': f'auto/ind_{i}.jpg', 'kind': p.get('kind') if p.get('kind') in KIND else 'exterior', 'label': p.get('label', ''), 'ok': True, **({'focus': p['focus']} if p.get('focus') else {})}
    try:
        im = Image.open(os.path.join(A.root, p['file'])); icc = im.info.get('icc_profile'); im = ImageOps.exif_transpose(im)
        if icc:
            try: im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(icc)), ImageCms.createProfile('sRGB'), outputMode='RGB')
            except ImageCms.PyCMSError: pass
        im = im.convert('RGB'); im.thumbnail((2200, 2200), Image.LANCZOS)
        g = np.asarray(im.convert('L').resize((640, max(1, round(640 * im.height / im.width)))), np.int16); sharp = float((4 * g[1:-1, 1:-1] - g[:-2, 1:-1] - g[2:, 1:-1] - g[1:-1, :-2] - g[1:-1, 2:]).var())
        r.update(w=im.width, h=im.height, sharp=round(sharp))
        if min(im.size) < 700: r.update(ok=False, why='صغيرة: أقل من 700 نقطة')
        elif sharp < 12: r.update(ok=False, why='مش واضحة (مهزوزة)')
        lo, hi = np.percentile(g, (.5, 99.5)); lo, hi = min(lo, 18) * .7, 255 - (255 - max(hi, 225)) * .7; mid = float(np.clip(np.median(g) / 255, .2, .8)); gam = float(np.clip(np.log(.46) / np.log(mid), .82, 1.18)) ** .5
        lut = [round(255 * float(np.clip((v - lo) / (hi - lo), 0, 1)) ** gam) for v in range(256)]; im.point(lut * 3).save(f'{A.out}/public/{r["src"]}', quality=92)
    except (OSError, KeyError, ValueError) as e: r.update(ok=False, why='الملف مش بيتفتح', w=0, h=0, error=str(e)[:80])
    out.append(r)
print(json.dumps(out, ensure_ascii=False))
