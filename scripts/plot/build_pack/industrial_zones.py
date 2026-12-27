#!/usr/bin/env python3
"""Industrial zones of Sadat City: which plot numbers belong to which zone -> city/industrial.json.gz

A plot number does not repeat inside one industrial zone, only between zones (Islam, Dec 27 2026), so a number means nothing without its
zone. The master drawing writes the zone names, and most of the plot numbers of zones 1 to 6 as MTEXT, which ex.py never read (it asked an MTEXT
for its TEXT height and skipped it), so the city pack has no numbers there.

  python3 scripts/plot/build_pack/industrial_zones.py <master.dxf> [city]

Read as plain DXF tags: no CAD library, about a minute for the 308 MB drawing.
Row: [number, x, y, area, other numbers inside the same outline, outline x10]. A number the drawing never closes with lines keeps its place, with
area 0 and no outline. In zones 1 to 4 the pieces of a plot are written «66 / 3», so there a few numbers do stand on several shapes; zones.py asks.
"""
import collections, gzip, json, math, re, sys
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

SRC, CITY = sys.argv[1], (sys.argv[2:] or ['city'])[0]
OX, OY = 565000, 855000
# The zones, read off the drawing. Its cross roads run south-east, so s = x + y runs along the strip of zones 1 to 5 and
# t = x - y across it. Limits are the roads that carry the name signs of the drawing.
S = lambda x, y: x + y
T = lambda x, y: x - y
GREEN = 22130  # t of the green corridor between zones 1-5 and the warehouses strip
def zone_of(x, y, n):
    s, t = S(x, y), T(x, y)
    if y < -5300 and x > 10500 and t > GREEN: return 'warehouses'
    if y < -5300 and x > 10500 and t <= GREEN:
        if s < 4225: return '1'
        if s < 5235: return '2'
        if s < 5835: return '3'
        if s < 7650 or (s < 8000 and t > 21560 and n < 132): return '4'  # its last block, 130 and 131, lies past the road
        return '5'
    if 15400 < x < 18600 and -5300 < y < -2600: return '6'
    if 7000 < n < 7300 and x > 10500 and 900 < y < 5300: return '7'
    if 11600 < x < 14800 and -100 < y < 3200 and 11000 < t < 12640 and s > 12340: return '8'
NAMES = {'1': 'المنطقة الصناعية الأولى', '2': 'المنطقة الصناعية الثانية', '3': 'المنطقة الصناعية الثالثة', '4': 'المنطقة الصناعية الرابعة', '5': 'المنطقة الصناعية الخامسة',
         '6': 'المنطقة الصناعية السادسة', '7': 'المنطقة الصناعية السابعة', '8': 'المنطقة الصناعية الثامنة', 'warehouses': 'منطقة المخازن'}
SKIP = re.compile(r'DIM|Defpoints|marking|حدود_الحيز|خضراء|GREEN|مناسيب|سنتر|AXIES|محاور|هاتش|HAT', re.I)
AREA = lambda x, y: 10500 < x < 18700 and -10200 < y < 5400

def tags(path):
    with open(path, 'rb') as f:
        for g in f:
            yield g.strip(), next(f).rstrip(b'\r\n')
uni = lambda b: re.sub(r'\\U\+([0-9A-Fa-f]{4})', lambda m: chr(int(m[1], 16)), b.decode('utf-8', 'replace'))
plain = lambda t: re.sub(r'\\[A-Za-z][^;\\]*;|[{}]', '', t).strip()

nums, segs = [], []
def take(kind, d, pts, text):
    lay = uni(d.get(b'8', b''))
    if kind in (b'TEXT', b'MTEXT'):
        x, y = float(d[b'10']) - OX, float(d[b'20']) - OY; t = plain(uni(text))
        if AREA(x, y) and re.fullmatch(r'\d{1,4}', t): nums.append((int(t), x, y, float(d.get(b'40', 0)), kind == b'MTEXT', d.get(b'71')))
        return
    if SKIP.search(lay): return
    if kind == b'LINE': P = [(float(d[b'10']), float(d[b'20'])), (float(d[b'11']), float(d[b'21']))]
    elif kind == b'ARC':
        cx, cy, r, a, b = (float(d[k]) for k in (b'10', b'20', b'40', b'50', b'51')); b += 360 * (b < a); n = max(4, int((b - a) / 10))
        P = [(cx + r * math.cos(math.radians(a + (b - a) * i / n)), cy + r * math.sin(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
    else:
        P = pts + ([pts[0]] if pts and int(d.get(b'70', 0)) & 1 else [])
    P = [(x - OX, y - OY) for x, y in P]
    if len(P) < 2 or not any(AREA(*p) for p in P) or all(p == P[0] for p in P): return
    if kind == b'LINE' and 'ارقام' in lay and math.dist(*P) < 45: return  # the stroke of «66 / 3», no boundary
    segs.append(LineString(P))
sec, kind, d, pts, text = None, None, {}, [], b''
WANT = (b'LINE', b'LWPOLYLINE', b'ARC', b'TEXT', b'MTEXT')
for g, v in tags(SRC):
    if g == b'0':
        if sec == b'ENTITIES' and kind in WANT:
            try: take(kind, d, pts, text)
            except (KeyError, ValueError): pass
        kind, d, pts, text = v.strip(), {}, [], b''
    elif g == b'2' and kind == b'SECTION': sec = v.strip()
    elif kind in WANT:
        if g in (b'1', b'3'): text += v
        elif kind == b'LWPOLYLINE' and g == b'10': pts.append([float(v), 0.0])
        elif kind == b'LWPOLYLINE' and g == b'20' and pts: pts[-1][1] = float(v)
        else: d.setdefault(g, v)

def longer(g, e):
    """the same line drawn e metres further at its two ends: many boundary lines stop short of the curb"""
    P = list(g.coords)
    if P[0] == P[-1]: return g
    def past(a, b): d = math.dist(a, b) or 1; return (a[0] + (a[0] - b[0]) * e / d, a[1] + (a[1] - b[1]) * e / d)
    return LineString([past(P[0], P[1])] + P + [past(P[-1], P[-2])])
SETS = [(e, L, STRtree(L)) for e, L in ((e, [longer(g, e) if e and g.length > 6 else g for g in segs]) for e in (0, 1.5, 4, 9, 16))]
def outline(x, y, others):
    """the land the number stands on and the other numbers inside it; the shape with the fewest foreign numbers and the least stretching wins"""
    p = Point(x, y); best = None
    for r in (70, 160, 300):
        for e, L, tree in SETS:
            G = [L[i] for i in tree.query(box(x - r, y - r, x + r, y + r))]
            for g in polygonize(unary_union(G)) if G else []:
                if g.area < 60 or g.area > 250000 or not g.contains(p): continue
                q = sorted({n for n, cx, cy in others if abs(cx - x) < 900 and abs(cy - y) < 900 and g.contains(Point(cx, cy))}); k = (len(q), e, g.area)
                if best is None or k < best[0]: best = (k, g, q)
            if best and best[0][0] == 0: return best[1], best[2], best[0][1]
    return (best[1], best[2], best[0][1]) if best else (None, [], 0)

out = collections.defaultdict(list); lost = collections.defaultdict(list)
for n, x, y, h, m, at in nums:
    if not n: continue
    wide = h * .7 * len(str(n))  # the insertion point is a corner of the word: its middle stands on the plot
    c = {b'5': (x, y), b'2': (x, y - h / 2), b'1': (x + wide / 2, y - h / 2)}.get((at or b'').strip(), (x, y)) if m else (x + wide / 2, y + h / 2)
    z = zone_of(*c, n)
    if z: out[z].append((n, *c, x, y))

zones = {}
for z, rows in sorted(out.items()):
    P = []
    for r in rows:
        if any(q['n'] == r[0] and math.dist(q['c'], r[1:3]) < 6 for q in P): continue  # written twice on one spot
        P.append({'n': r[0], 'c': r[1:3]})
    keep = []
    for q in P:
        g, with_, e = outline(*q['c'], [(o['n'], *o['c']) for o in P if o['n'] != q['n']])
        if g is None: lost[z].append(q['n']); keep.append([q['n'], round(q['c'][0], 1), round(q['c'][1], 1), 0, [], []]); continue
        X = [round(v * 10) for p in list(g.simplify(.15).exterior.coords)[:-1] for v in p]
        keep.append([q['n'], round(q['c'][0], 1), round(q['c'][1], 1), round(g.area, 1), with_, X])
    closed = {r[0] for r in keep if r[5]}; keep = [r for r in keep if r[5] or r[0] not in closed]  # a number of a legend stands on no land
    keep.sort(key=lambda r: (r[0], -r[3]))
    zones[z] = {'name': NAMES[z], 'plots': keep}

# ---------- the streets: OpenStreetMap has none in these zones, the drawing has only curbs. A street is the gap between two pieces of land ----------
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.morphology import skeletonize  # pip install scikit-image: only this script needs it, never the factory
with gzip.open(f'{CITY}/oroads.json.gz', 'rt') as f: OSM = [LineString([(a / 10, b / 10) for a, b in zip(r['p'][::2], r['p'][1::2])]) for r in json.load(f) if len(r['p']) > 3]
OT = STRtree(OSM)
def streets(rows):
    """[[gap in metres, x10, y10, ...]]: the middle lines of the gaps of 7 to 64 m between plots and closed blocks, one metre a pixel"""
    O = [[(a / 10, b / 10) for a, b in zip(r[5][::2], r[5][1::2])] for r in rows if r[5]]
    x0, x1 = min(p[0] for P in O for p in P) - 80, max(p[0] for P in O for p in P) + 80; y0, y1 = min(p[1] for P in O for p in P) - 80, max(p[1] for P in O for p in P) + 80
    W, H = int(x1 - x0), int(y1 - y0); f = lambda q: (q[0] - x0, y1 - q[1]); im = Image.new('1', (W, H)); d = ImageDraw.Draw(im)
    for P in O: d.polygon([f(q) for q in P], fill=1)
    E, L, tree = SETS[0]
    for g in polygonize(unary_union([L[i] for i in tree.query(box(x0, y0, x1, y1)) if L[i].length > 6])):  # blocks the drawing closes but does not number: services, greens
        if 900 < g.area < 150000 and 4 * math.pi * g.area / g.length ** 2 > .5 and g.minimum_rotated_rectangle.area < g.area * 1.25: d.polygon([f(q) for q in g.exterior.coords], fill=1)
    own = Image.new('1', (W, H)); o = ImageDraw.Draw(own); [o.polygon([f(q) for q in P], fill=1) for P in O]; mine = nd.distance_transform_edt(~np.asarray(own)) < 34
    land = nd.binary_closing(np.pad(np.asarray(im), 4), iterations=2)[4:-4, 4:-4]; dt = nd.distance_transform_edt(~land)
    N = {(int(b), int(a)) for a, b in np.argwhere(skeletonize(~land) & (dt >= 3.5) & (dt <= 32) & mine)}
    nb = lambda p: [q for q in ((p[0] + i, p[1] + j) for i in (-1, 0, 1) for j in (-1, 0, 1) if i or j) if q in N]
    node = {p for p in N if len(nb(p)) != 2}; done, paths = set(), []
    for p in node:
        for q in nb(p):
            if (p, q) in done: continue
            path = [p, q]; done.add((p, q))
            while path[-1] not in node:
                n = [r for r in nb(path[-1]) if r != path[-2] and r not in path[-4:]]
                if not n: break
                path.append(n[0])
            done.add((path[-1], path[-2])); paths.append(path)
    ends = collections.Counter(e for P in paths for e in {P[0], P[-1]}); out, seen = [], set()
    for P in paths:
        k = frozenset((P[0], P[-1], P[len(P) // 2]))
        if k in seen or (len(P) < 45 and 1 in (len(nb(P[0])), len(nb(P[-1])))): continue  # a short dead end is the corner of a block, not a street
        seen.add(k); m = Point(x0 + P[len(P) // 2][1] + .5, y1 - P[len(P) // 2][0] - .5)
        if any(OSM[i].distance(m) < 14 for i in OT.query(m.buffer(14))): continue
        g = LineString([(x0 + a + .5, y1 - b - .5) for a, b in P]).simplify(2); out.append([round(float(np.percentile([2 * dt[b, a] for a, b in P], 40)), 1)] + [round(v * 10) for q in g.coords for v in q])
    return out
for v in zones.values(): v['streets'] = streets(v['plots'])
with gzip.GzipFile(f'{CITY}/industrial.json.gz', 'wb', mtime=0) as f: f.write(json.dumps(zones, ensure_ascii=False, separators=(',', ':')).encode())
for z, v in zones.items():
    c = collections.Counter(r[0] for r in v['plots'])
    print(z, len(v['plots']), 'plots,', len(v['streets']), 'streets,', sum(1 for r in v['plots'] if r[4]), 'share an outline,', 'repeated:', sorted(k for k, n in c.items() if n > 1), 'no outline:', sorted(lost[z]))
