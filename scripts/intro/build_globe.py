#!/usr/bin/env python3
"""Stylised globe textures for the 'globe' intro (run once; output is committed).
Input: Natural Earth 1:50m countries GeoJSON (public domain), path as argv[1].
Output: public/globe/earth.jpg (dark night-style Earth) and public/globe/egypt.png (Egypt in gold, transparent)."""
import json, sys, math, random
from PIL import Image, ImageDraw, ImageFilter
W, H = 4096, 2048
f = lambda lon, lat: ((lon + 180) / 360 * W, (90 - lat) / 180 * H)
g = json.load(open(sys.argv[1], encoding='utf-8'))
def rings(geom):
    if geom['type'] == 'Polygon': yield from geom['coordinates']
    else:
        for p in geom['coordinates']: yield from p
im = Image.new('RGB', (W, H), (6, 14, 32)); dr = ImageDraw.Draw(im)
for y in range(H):  # ocean: deeper toward the poles
    k = abs(y / H - 0.5) * 2; c = (int(8 - 4 * k), int(22 - 10 * k), int(48 - 18 * k)); dr.line([(0, y), (W, y)], fill=c)
for lon in range(-180, 181, 15): dr.line([f(lon, -85), f(lon, 85)], fill=(16, 34, 66), width=1)
for lat in range(-75, 76, 15): dr.line([f(-180, lat), f(180, lat)], fill=(16, 34, 66), width=1)
eg = Image.new('RGBA', (W, H), (0, 0, 0, 0)); de = ImageDraw.Draw(eg)
for ft in g['features']:
    iso = ft['properties'].get('ADM0_A3')
    for r in rings(ft['geometry']):
        pts = [f(x, y) for x, y in r]
        dr.polygon(pts, fill=(28, 44, 62), outline=(70, 96, 120))
        if iso == 'EGY': de.polygon(pts, fill=(255, 200, 61, 150), outline=(255, 226, 140, 255)); de.line(pts + [pts[0]], fill=(255, 230, 150, 255), width=5)
rr = random.Random(3)  # faint city lights on land
px = im.load()
for i in range(9000):
    x = rr.randrange(W); y = rr.randrange(H)
    if px[x, y] == (28, 44, 62): dr.ellipse([x - 1, y - 1, x + 1, y + 1], fill=(200, 160, 100))
im = im.filter(ImageFilter.GaussianBlur(0.7))
im.save('public/globe/earth.jpg', quality=82); eg.save('public/globe/egypt.png', optimize=True)
