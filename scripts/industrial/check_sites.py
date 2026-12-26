#!/usr/bin/env python3
"""Industrial parcels from all over the map, not from a list made by hand: picked by a rule in both industrial areas, then given to site.py.
   check_sites.py OUT [n]     writes OUT/<i>/src/auto/plot.json and property.json; check.mjs reads them"""
import gzip, json, math, os, random, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import LineString
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree
OUT, N = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 12
rd = lambda k: json.load(gzip.open(f'city/{k}.json.gz', 'rt', encoding='utf-8')); q = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a) - 1, 2)]
X0, Y0, X1, Y1 = 5000, -6500, 9500, 300; L = rd('lines'); roads = [LineString(q(r['p'])) for r in rd('oroads') if len(r['p']) >= 4]; T = STRtree(roads); random.seed(626)
# the built industrial strip has parcels but no numbers; the new industrial zone has numbered plots and hardly any building
def spread(ok, n): ok.sort(); step = max(1, len(ok) // n); return [ok[min(len(ok) - 1, i * step + random.randrange(step))][2] for i in range(min(n, len(ok)))]
ls = [LineString(p) for k in ('parcel', 'road') for p in map(q, L[k]) if len(p) > 1 and X0 < p[0][0] < X1 and Y0 < p[0][1] < Y1 and len(set(p)) > 1]; ok = []
for g in polygonize(unary_union(ls)):
    m = g.minimum_rotated_rectangle
    if not 700 < g.area < 26000 or g.area / m.area < .80: continue
    c = list(m.exterior.coords); a, b = sorted((math.dist(c[0], c[1]), math.dist(c[1], c[2])))
    if a < 18 or b / a > 3.2 or not any(roads[i].distance(g) < 70 for i in T.query(g.buffer(70))): continue
    p = g.representative_point(); ok.append((g.centroid.x, g.centroid.y, {'pin': [round(p.x, 1), round(p.y, 1)]}))
picked = spread(ok, N - N // 3); new = [p for p in rd('plots') if 11500 < p[1] < 14500 and -500 < p[2] < 3300 and p[3] > 900 and len(p[6]) >= 6]
picked += spread([(p[1], p[2], {'plot': p[0], 'near': [p[1], p[2]]}) for p in new], N // 3)
def one(i):
    d = f'{OUT}/{i}'; os.makedirs(d, exist_ok=True); json.dump({'id': f's{i}', 'type': 'factory', 'location': picked[i]}, open(f'{d}/property.json', 'w'))
    r = subprocess.run([sys.executable, 'scripts/industrial/site.py', f'{d}/property.json', '--out', d, '--quick'], capture_output=True, text=True); return i, r.returncode, (r.stdout or r.stderr).strip().splitlines()[-1][:230] if (r.stdout or r.stderr).strip() else ''
bad = 0
with ThreadPoolExecutor(4) as ex:
    for i, c, o in ex.map(one, range(len(picked))): bad += c != 0; print('ok  ' if c == 0 else 'FAIL', i, o)
print(len(picked), 'sites,', bad, 'wrong'); sys.exit(bool(bad))
