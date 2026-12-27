#!/usr/bin/env python3
"""AQO INDUSTRIAL: the site of an industrial property from the city map. Reads a property file (scripts/industrial/fields.mjs), writes
the same scene file the picture engine reads (src/auto/plot.json + public/auto/env_*.png). gen_plot.py, the land line, is not touched.

  python3 scripts/industrial/site.py property.json [--out DIR] [--quick]

Where the property is, in this order:
  location.outline   its own corners, map metres (from a survey drawing)
  location.plot      plot number of the map, inside the industrial zone the file names in `place` (zones.py); + location.near = "lat,lng"
  location.pin       "lat,lng" or a Google Maps link: the parcel of the map that holds the point
location.route_from  where the way in starts ("lat,lng" or a link); without it: the nearest main road of the map
Everything drawn around it (streets, curbs, buildings, green) is the city map. Nothing is invented here: what the map does not say is missing.
"""
import argparse, gzip, heapq, json, math, os, random, re, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'plot'))
import env_maps as EM
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import zones as ZN

ap = argparse.ArgumentParser()
ap.add_argument('file'); ap.add_argument('--out', default='.'); ap.add_argument('--city', default='city'); ap.add_argument('--quick', action='store_true')
A = ap.parse_args()
S = json.load(open(A.file, encoding='utf-8')); loc = S.get('location') or {}
OX, OY, R, NEAR = 565000, 855000, 2600, 520
load = lambda k: json.load(gzip.open(f'{A.city}/{k}.json.gz', 'rt', encoding='utf-8'))
dq = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a) - 1, 2)]
def fail(m): print(json.dumps({'error': m}, ensure_ascii=False)); sys.exit(2)
def area(P): return abs(sum(P[i][0] * P[i - 1][1] - P[i - 1][0] * P[i][1] for i in range(len(P)))) / 2
def inside(x, y, P):
    c = False
    for i in range(len(P)):
        (ax, ay), (bx, by) = P[i], P[i - 1]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: c = not c
    return c
def seg_d(x, y, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
    return math.hypot(a[0] + t * dx - x, a[1] + t * dy - y)
def to_map(s):
    if isinstance(s, (list, tuple)): return float(s[0]), float(s[1])  # already map metres
    s = str(s)
    if 'goo.gl' in s or 'maps.app' in s:
        import urllib.request
        try: s = urllib.request.urlopen(urllib.request.Request(s, method='HEAD'), timeout=15).geturl()
        except Exception as e: s = getattr(e, 'url', '') or s
    m = ZN.coords(s)
    if not m: return None
    from pyproj import Transformer
    x, y = Transformer.from_crs(4326, 22992, always_xy=True).transform(*map(float, reversed(m)))
    return x - OX, y - OY

# ---------- the outline ----------
plots, lines, ZONES = load('plots'), load('lines'), ZN.load(A.city); seen = {(p[0], round(p[1] / 25), round(p[2] / 25)) for p in plots}; NOTES = []
zoned = [r for v in ZONES.values() for r in v['plots'] if r[5]]  # rows of zones.py: [number, x, y, area, other numbers inside, outline]
pin = to_map(loc['pin']) if loc.get('pin') else None; near = to_map(loc['near']) if loc.get('near') else pin
def simplify(P, tol=0.25):
    P = P[:-1] if P[0] == P[-1] else P; out = list(P); go = True
    while go and len(out) > 3:
        go = False
        for i in range(len(out)):
            if seg_d(*out[i], out[i - 1], out[(i + 1) % len(out)]) < tol: out.pop(i); go = True; break
    return out
def parcel_at(x, y):
    """the smallest closed shape of map lines around the point: the land between its own boundary lines"""
    from shapely.geometry import LineString, Point
    from shapely.ops import polygonize, unary_union
    L = []
    for k in ('parcel', 'road'):
        for a in lines[k]:
            if abs(a[0] / 10 - x) > 900 or abs(a[1] / 10 - y) > 900: continue
            P = dq(a)
            if len(P) > 1 and any(q != P[0] for q in P): L.append(LineString(P))
    G = [g for g in polygonize(unary_union(L)) if g.contains(Point(x, y)) and 60 < g.area < 400000]
    return list(min(G, key=lambda g: g.area).exterior.coords) if G else None
number, row = None, None
if loc.get('outline'): SHAPE, how = [tuple(map(float, p)) for p in loc['outline']], 'outline'
elif loc.get('plot'):
    number = int((re.findall(r'\d+', ZN.fold(loc['plot'])) or [0])[0]); written = (re.findall(r'\d+(?:\.\d+)?', ZN.fold((S.get('facts') or {}).get('land_area', '')).replace(',', '').replace('٬', '')) or [0])[0]
    try: row, NOTES = ZN.find(ZONES, S.get('place'), number, float(written), near)
    except LookupError as e: fail(str(e))
    c = {(p[0], p[1], p[2]): p for p in plots if p[0] == number and len(p[6]) >= 6}; c = list(c.values())  # some plots stand twice in the city pack
    if near: c.sort(key=lambda p: math.hypot(p[1] - near[0], p[2] - near[1]))
    if row and near and c and not ZN.zone_of(S.get('place')) and math.hypot(c[0][1] - near[0], c[0][2] - near[1]) + 60 < math.hypot(row[1] - near[0], row[2] - near[1]): row = None
    if row: SHAPE = dq(row[5])
    else:
        if not c: fail(f'قطعة رقم {number} مش موجودة على خريطة المدينة')
        if not near and len(c) > 1:  # an industrial plot is a big one; still more than one = the person has to say which
            big = [p for p in c if p[3] >= 900]; c = big or c
            if len(c) > 1: fail(f'رقم {number} متكرر {len(c)} مرات على الخريطة: اكتب اسم المنطقة الصناعية أو ابعت لوكيشن من جوه القطعة')
        SHAPE = dq(c[0][6])
        if not near: NOTES.append(f'القطعة اتاخدت بالرقم بس، لأن المنطقة المكتوبة «{S.get("place") or "-"}» مش من المناطق الصناعية اللي على الخريطة: راجع المكان')
    how = 'plot'
elif pin:
    hit = [p for p in plots if abs(p[1] - pin[0]) < 300 and abs(p[2] - pin[1]) < 300 and len(p[6]) >= 6 and inside(*pin, dq(p[6]))]
    zhit = [r for r in zoned if not r[4] and abs(r[1] - pin[0]) < 300 and abs(r[2] - pin[1]) < 300 and inside(*pin, dq(r[5]))]
    SHAPE = dq(min(hit, key=lambda p: p[3])[6]) if hit else dq(min(zhit, key=lambda r: r[3])[5]) if zhit else parcel_at(*pin); how = 'pin'
    if hit or zhit: number = min(hit or zhit, key=lambda p: p[3])[0]
    if not SHAPE: fail('اللوكيشن مش جوه قطعة مرسومة على الخريطة: ابعت رقم القطعة أو كروكي بالأبعاد')
elif loc.get('pin'): fail('اللوكيشن مش مقروء: ابعت لينك خرائط جوجل من زرار المشاركة، أو الرقمين كده: 30.376432, 30.555957')
else: fail('محتاج رقم القطعة أو اللوكيشن عشان أحدد مكان العقار على الخريطة')
SHAPE = simplify(SHAPE); LX = sum(p[0] for p in SHAPE) / len(SHAPE); LY = sum(p[1] for p in SHAPE) / len(SHAPE)
rel = lambda P: [(round(x - LX, 2), round(y - LY, 2)) for x, y in P]
PLOT = rel(SHAPE)
if sum(PLOT[i - 1][0] * PLOT[i][1] - PLOT[i][0] * PLOT[i - 1][1] for i in range(len(PLOT))) < 0: PLOT.reverse()  # counter-clockwise: outward = right of the walk

# ---------- the map around it ----------
def cut(arr, r):
    out = []
    for a in arr:
        if not a or abs(a[0] / 10 - LX) > r + 800 or abs(a[1] / 10 - LY) > r + 800: continue
        P = [(round(x - LX, 1), round(y - LY, 1)) for x, y in dq(a)]
        if any(abs(x) < r and abs(y) < r for x, y in P): out.append(P)
    return out
L = {k: cut(v, R) for k, v in lines.items()}
cblocks = [(a, n, [(x - LX, y - LY) for x, y in dq(f)]) for a, n, f in load('blocks') if abs(f[0] / 10 - LX) < R + 900 and abs(f[1] / 10 - LY) < R + 900]
OWN = [(min(15, max(6, r[0] - 8)), r[1:]) for v in ZONES.values() for r in v['streets']]  # streets of the zones, where OpenStreetMap has none; never called a main road
ROADS = [(r['w'], [(x - LX, y - LY) for x, y in dq(r['p'])]) for r in load('oroads')]
ROADS += [(w, [(x - LX, y - LY) for x, y in dq(a)]) for w, a in OWN]; ROADS = [(w, P) for w, P in ROADS if len(P) > 1 and any(abs(x) < R + 200 and abs(y) < R + 200 for x, y in P)]
HOUSES = [(b, [(x - LX, y - LY) for x, y in dq(b['p'])]) for b in load('obld')]; HOUSES = [(b, P) for b, P in HOUSES if abs(P[0][0]) < 2600 and abs(P[0][1]) < 2600]
# Factory land is drawn as closed shapes without a number, and the lanes inside a factory are on OpenStreetMap like streets: a compact
# closed shape of the map that no through road crosses is somebody's land, never asphalt
def parcels(r=700):
    from shapely.geometry import LineString
    from shapely.ops import polygonize, unary_union
    from shapely.strtree import STRtree
    Q = [LineString(P) for k in ('parcel', 'road') for P in L[k] if len(P) > 1 and any(q != P[0] for q in P) and any(abs(x) < r and abs(y) < r for x, y in P)]
    G = [g for g in polygonize(unary_union(Q)) if g.area > 250]; ways = [LineString(P) for w, P in ROADS if w >= 9 and any(abs(x) < r and abs(y) < r for x, y in P)]; T = STRtree(ways) if ways else None
    out = []
    for g in G:
        if g.area > 90000 or 4 * math.pi * g.area / g.length ** 2 < .30 or len(g.interiors) > 6: continue
        if T is not None and sum(ways[i].intersection(g).length for i in T.query(g)) > .7 * math.sqrt(g.area): continue
        out.append(g)
    return out
LAND = parcels()
def shift():
    """aerial data sits 5-25 m off the engineering map: the small move that puts the buildings on the parcels"""
    from PIL import Image, ImageDraw
    H, k = 520, .5; n = int(2 * H * k)
    def mask(Ps):
        im = Image.new('L', (n, n)); d = ImageDraw.Draw(im)
        for P in Ps: d.polygon([((x + H) * k, (H - y) * k) for x, y in P], fill=1)
        return np.asarray(im).astype(np.int32)
    land, b = mask([list(g.exterior.coords) for g in LAND]), mask([P for _, P in HOUSES if abs(P[0][0]) < H - 40 and abs(P[0][1]) < H - 40])
    if b.sum() < 800 or land.mean() < .1: return 0, 0
    m = 14; c = b[m:-m, m:-m]; ys, xs = np.nonzero(c); ys += m; xs += m
    sc = lambda dx, dy: land[ys - dy, xs + dx].mean() - .0016 * math.hypot(dx, dy) / k
    best = max(((sc(dx, dy), dx, dy) for dx in range(-m, m + 1) for dy in range(-m, m + 1)))
    return (best[1] / k, best[2] / k) if best[0] > sc(0, 0) + .015 else (0, 0)
SDX, SDY = shift()
oroads = [(w, [(round(x + SDX, 1), round(y + SDY, 1)) for x, y in P]) for w, P in ROADS]
buildings = []
for b, P in HOUSES:
    P = [(round(x + SDX, 1), round(y + SDY, 1)) for x, y in P]
    if len(P) > 3 and P[0] == P[-1]: P = P[:-1]
    x, y = sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    if math.hypot(x, y) > 2400 or area(P) > 40000 or len(P) < 3: continue
    own = inside(x, y, PLOT) or any(inside(*q, PLOT) for q in P)
    if own: continue  # what stands on the property itself comes from the property file, never from an aerial guess
    buildings.append({'p': [list(p) for p in P], 'h': b['h'], 'c': b['c'], 'rt': 40})
greens = [P for P in L['green'] if len(P) > 2] + [[(round(x - LX + SDX, 1), round(y - LY + SDY, 1)) for x, y in dq(g)] for g in load('ogreen')]
greens = [P for P in greens if any(abs(x) < R and abs(y) < R for x, y in P) and area(P) > 200]
rnd = random.Random(int(LX * 7 + LY)); trees = []
for g in greens:  # only on land the map marks as green
    xs, ys = [p[0] for p in g], [p[1] for p in g]; d = math.hypot(sum(xs) / len(xs), sum(ys) / len(ys)); k = min(int(area(g) / (90 if d < 1200 else 260)), 300)
    for _ in range(k * 6):
        if k <= 0: break
        x, y = rnd.uniform(min(xs), max(xs)), rnd.uniform(min(ys), max(ys))
        if inside(x, y, g) and not inside(x, y, PLOT): trees.append([round(x, 1), round(y, 1), 0, round(.8 + rnd.random() * .7, 2)]); k -= 1
blocks = [rel(dq(p[6])) for p in plots if abs(p[1] - LX) < R + 100 and abs(p[2] - LY) < R + 100 and p[3] < 40000 and len(p[6]) >= 6]
blocks += [rel(dq(r[5])) for r in zoned if not r[4] and r[3] < 60000 and abs(r[1] - LX) < R + 100 and abs(r[2] - LY) < R + 100 and (r[0], round(r[1] / 25), round(r[2] / 25)) not in seen]
blocks += [PLOT] + [[(round(x, 2), round(y, 2)) for x, y in g.exterior.coords[:-1]] for g in LAND]
G = {'cblocks': cblocks, 'blocks': blocks, 'parcel': L['parcel'], 'road': L['road'], 'greens': greens, 'oroads': oroads, 'buildings': buildings, 'trees': trees[:14000]}

# ---------- sides: which of them look at a street ----------
sh = EM.Sheet(185, 0, 0, 1088); sdf = EM.field(EM.streets(sh, cblocks, blocks, L['parcel'], L['road'], greens, oroads), sh.k)
edges = []
for i, a in enumerate(PLOT):
    b = PLOT[(i + 1) % len(PLOT)]; ln = math.dist(a, b)
    if ln < 4: continue
    n = ((b[1] - a[1]) / ln, -(b[0] - a[0]) / ln); curb, wide = EM.across(sdf, sh, [a, b], n)
    edges.append({'a': list(a), 'b': list(b), 'n': [round(n[0], 4), round(n[1], 4)], 'len': round(ln, 1), 'curb': curb, 'street': wide, 'open': curb is not None and curb < 16})
opened = [e for e in edges if e['open']]
say = loc.get('front')  # the side the person calls the front, e.g. "بحري"
WAY = {'شمال': (0, 1), 'بحر': (0, 1), 'جنوب': (0, -1), 'قبل': (0, -1), 'شرق': (1, 0), 'غرب': (-1, 0)}
want = [v for k, v in WAY.items() if say and k in say]
def rank(e): return (sum(e['n'][0] * w[0] + e['n'][1] * w[1] for w in want) if want else 0) * 100 + (e['street'] or 0) * (.5 if opened else 0) + min(e['len'], 120) / 6
long = lambda L: [e for e in L if e['len'] >= .35 * math.sqrt(area(PLOT))]  # a cut corner is not a front
F = max(long(opened) or long(edges) or edges, key=rank); k = next(i for i, p in enumerate(PLOT) if list(p) == F['a']); PLOT = PLOT[k:] + PLOT[:k]; face = F['n']
SAY = bool(want and opened) and not any(face[0] * w[0] + face[1] * w[1] > .5 for w in want)
NAMES = ['شرقية', 'شمالية شرقية', 'شمالية', 'شمالية غربية', 'غربية', 'جنوبية غربية', 'جنوبية', 'جنوبية شرقية']
side = lambda n: NAMES[round(math.degrees(math.atan2(n[1], n[0])) / 45) % 8]
if SAY: NOTES.append(f'الواجهة المكتوبة «{say}» مفيش عليها شارع على الخريطة، فالواجهة في الفيديو {side(face)} زي الخريطة')
A0 = area(PLOT); depth = max((F['a'][0] - p[0]) * face[0] + (F['a'][1] - p[1]) * face[1] for p in PLOT)  # as far back as the land goes, square to its front
if len(PLOT) == 4 and .95 < A0 / max(1, F['len'] * depth) < 1.05: depth = (math.dist(PLOT[1], PLOT[2]) + math.dist(PLOT[3], PLOT[0])) / 2  # the length that is drawn along the side

# ---------- the way in: the real streets of the map between the property and the nearest main road, or the point the person names ----------
# location.route_from = "lat,lng" or a Google Maps link of the place the way should start at (a gate of the zone, the regional road)
START, START_NOTE = None, ''
if loc.get('route_from'):
    q = to_map(loc['route_from']); START = q and (q[0] - LX, q[1] - LY)
    if not START: START_NOTE = 'لوكيشن بداية المسار مش واضح، فالمسار اتحسب من أقرب طريق رئيسي'
    elif math.hypot(*START) > 2300: START, START_NOTE = None, 'بداية المسار أبعد من 2.3 كم، فالمسار اتحسب من أقرب طريق رئيسي'
MAIN_W, FM = 16, [(F['a'][0] + F['b'][0]) / 2, (F['a'][1] + F['b'][1]) / 2]
length = lambda P: sum(math.dist(a, b) for a, b in zip(P, P[1:]))
def on_lines():
    """along the street centrelines of OpenStreetMap"""
    N, E = {}, {}; key = lambda p: (round(p[0] / 2), round(p[1] / 2))
    for w, P in oroads:
        for a, b in zip(P, P[1:]):
            ka, kb = key(a), key(b); N.setdefault(ka, a); N.setdefault(kb, b); d = math.dist(a, b)
            E.setdefault(ka, []).append((d, kb, w)); E.setdefault(kb, []).append((d, ka, w))
    m, fn = FM, F['n']; best = None
    for w, P in oroads:
        for a, b in zip(P, P[1:]):
            d = seg_d(*m, a, b); L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 or 1; t = max(0, min(1, ((m[0] - a[0]) * (b[0] - a[0]) + (m[1] - a[1]) * (b[1] - a[1])) / L2))
            if (a[0] + (b[0] - a[0]) * t - m[0]) * fn[0] + (a[1] + (b[1] - a[1]) * t - m[1]) * fn[1] < d * .5: continue # out through the front only, never across a neighbour
            if best is None or d < best[0]: best = (d, a, b, w)
    if best is None or best[0] > 45: return None
    dx, dy = best[2][0] - best[1][0], best[2][1] - best[1][1]; t = max(0, min(1, ((m[0] - best[1][0]) * dx + (m[1] - best[1][1]) * dy) / (dx * dx + dy * dy or 1)))
    foot = (best[1][0] + dx * t, best[1][1] + dy * t); Q = []; D = {}; back = {}; goal = None
    if START:
        goal = min(N, key=lambda u: math.dist(N[u], START))
        if math.dist(N[goal], START) > 60: return None
    elif best[3] >= MAIN_W: return {'line': [m, foot], 'm': round(best[0]), 'w': best[3], 'on': True}
    for e in (best[1], best[2]): D[key(e)] = math.dist(foot, e); back[key(e)] = None; heapq.heappush(Q, (D[key(e)], key(e)))
    while Q:
        d, u = heapq.heappop(Q)
        if d > D[u]: continue
        if d > 4500: return None
        if u == goal or (goal is None and any(w >= MAIN_W for _, _, w in E[u])):
            P = [N[u]]; v = u
            while back[v] is not None: v = back[v]; P.append(N[v])
            P += [foot, m]; P.reverse(); return {'line': P, 'm': round(d + best[0]), 'w': MAIN_W, 'on': False}
        for l, v, _ in E[u]:
            if d + l < D.get(v, 1e9): D[v] = d + l; back[v] = u; heapq.heappush(Q, (d + l, v))
    return None
def on_asphalt():
    """where OpenStreetMap has no line yet (the new industrial zone): over the street surface the engineering map itself draws"""
    from scipy import ndimage as nd
    from scipy.sparse import csr_matrix
    from scipy.sparse.csgraph import dijkstra
    wide = [P for w, P in oroads if w >= MAIN_W]; near_w = min((seg_d(0, 0, a, b) for P in wide for a, b in zip(P, P[1:])), default=1e9)
    far = math.hypot(*START) if START else near_w
    if far > 2300: return None
    half = min(2500, max(700, far * 1.15 + 350)); sh = EM.Sheet(half, 0, 0, int(half)); r = EM.streets(sh, cblocks, blocks, L['parcel'], L['road'], greens, oroads)
    goal = np.zeros_like(r)
    if START:
        gx, gy = sh.at(*START); yy, xx = np.ogrid[:sh.n, :sh.n]; away = np.hypot(xx - gx, yy - gy) / sh.k; goal = away < 30
        if not (goal & r).any() and r.any():  # a mark put beside the road: the nearest street to it, up to 120 m
            near_ = np.where(r, away, np.inf).min(); goal = away <= near_ + 12 if near_ < 120 else goal
    else: goal = sh.draw(lines=wide, width=6)
    own = sh.draw(polys=[PLOT]); join = EM.closed(r, 9 * sh.k) & ~sh.draw(polys=blocks)  # a drawn median or stop line is crossed, a block of land never
    s2 = 2; cut2 = lambda a: a[:a.shape[0] // s2 * s2, :a.shape[1] // s2 * s2].reshape(a.shape[0] // s2, s2, a.shape[1] // s2, s2).any((1, 3))
    dt = nd.distance_transform_edt(r | join) / sh.k; dt = dt[::s2, ::s2][:sh.n // s2, :sh.n // s2]; R1, J1, G1 = cut2(r), cut2(join | r), cut2(goal) & cut2(join | r)
    cost = np.where(R1, 1 + 5 / (1 + dt), np.where(J1, 5.0, np.inf)); n = cost.shape[0]; px = s2 / sh.k
    c = F['curb'] if F['curb'] is not None else 0; S0 = [FM[0] + F['n'][0] * (c + 5), FM[1] + F['n'][1] * (c + 5)]; x, y = sh.at(*S0); rr, cc = np.nonzero(R1); 
    if not len(rr) or not G1.any(): return None
    i = np.argmin((rr - y / s2) ** 2 + (cc - x / s2) ** 2); a0 = (int(rr[i]), int(cc[i])); xy = lambda q: ((q[1] + .5) * px - half, half - (q[0] + .5) * px)
    if math.dist(xy(a0), S0) > 40: return None
    idx = np.arange(n * n).reshape(n, n); I, J, V = [], [], []
    for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = idx[:n - dr, max(0, -dc):n - max(0, dc)].ravel(); b = idx[dr:, max(0, -dc) + dc:n - max(0, dc) + dc].ravel(); v = (cost.ravel()[a] + cost.ravel()[b]) / 2 * math.hypot(dr, dc) * px; k_ = np.isfinite(v); I.append(a[k_]); J.append(b[k_]); V.append(v[k_])
    g = csr_matrix((np.concatenate(V), (np.concatenate(I), np.concatenate(J))), shape=(n * n, n * n)); dist, pred = dijkstra(g, directed=False, indices=int(idx[a0]), return_predecessors=True)
    hit = np.nonzero(G1.ravel())[0]; t = int(hit[np.argmin(dist[hit])])
    if not np.isfinite(dist[t]): return None
    P = []
    while t >= 0: P.append(xy(divmod(t, n))); t = int(pred[t])
    P.reverse(); a = np.array(P)
    for _ in range(3): a[1:-1] = (a[:-2] + 2 * a[1:-1] + a[2:]) / 4  # the steps of the grid go, the bends of the street stay
    P = [tuple(FM)] + [tuple(p) for p in a[1:]]
    def rdp(P, e):
        if len(P) < 3: return P
        d = [seg_d(*p, P[0], P[-1]) for p in P[1:-1]]; i = max(range(len(d)), key=d.__getitem__)
        return rdp(P[:i + 2], e)[:-1] + rdp(P[i + 1:], e) if d[i] > e else [P[0], P[-1]]
    sys.setrecursionlimit(5000); P = rdp(P, 1.8)
    return {'line': P, 'm': round(length(P)), 'w': MAIN_W, 'on': False}
def way():
    fw, fn = max(F['street'] or 0, 0), F['n']
    # a front street of 25 m and more between its curbs is a main road itself: the property stands on it
    if fw >= 25 and not START: return {'line': [FM, [FM[0] + fn[0] * min(fw / 2, 22), FM[1] + fn[1] * min(fw / 2, 22)]], 'm': 0, 'w': round(fw), 'on': True}
    a = on_lines()
    if a and (a['on'] or not START and a['m'] < 2.2 * min((math.dist(FM, q) for w, P in oroads if w >= MAIN_W for q in P), default=1e9) + 250): return a
    b = on_asphalt(); return min((q for q in (a, b) if q), key=lambda q: q['m'], default=None)
W = way()
if START and not W:  # say why, and try as if no start had been given
    START, START_NOTE = None, 'بداية المسار مش على شارع متوصل بالعقار على الخريطة: حط العلامة على أسفلت شارع من شوارع المنطقة، أقل من 2 كيلو من العقار'; W = way()
if W: W['line'] = [[round(x, 1), round(y, 1)] for x, y in W['line']]
big = [b for b in buildings if area(b['p']) > 600 and math.hypot(b['p'][0][0], b['p'][0][1]) < 500]

os.makedirs(f'{A.out}/public/auto', exist_ok=True); os.makedirs(f'{A.out}/src/auto', exist_ok=True)
ENV = EM.write(G, 0, 0, PLOT, face, R, f'{A.out}/public/auto', NEAR, quick=A.quick); trees = ENV.pop('trees')
# the sides that face a street: one per direction, and never a cut corner or a short step of the outline
OPEN = []
for e in sorted((e for e in edges if e['open'] and e['len'] >= max(8, .3 * min(F['len'], depth))), key=lambda e: -e['len']):
    if all(e['n'][0] * o['n'][0] + e['n'][1] * o['n'][1] < .5 for o in OPEN): OPEN.append({'side': side(e['n']), 'len': e['len'], 'street': e['street'], 'n': e['n']})
facts = {'area_map': round(A0), 'front': F['len'], 'depth': round(depth, 1), 'side': side(face), 'street': ENV['report']['front_width'], 'open_sides': OPEN,
         'rect': round(A0 / max(1, F['len'] * depth), 3), 'big_near': len(big), 'way': W and {**{k: W[k] for k in ('m', 'w', 'on')}, 'named': bool(START)}, 'route_note': START_NOTE, 'place_notes': NOTES, 'shared': bool(row and row[4]), 'zone': next((v['name'] for v in ZONES.values() if row and any(r is row for r in v['plots'])), ''), 'number': number, 'found_by': how, 'air_shift': [SDX, SDY]}
data = {'meta': {'plot': number or 0, 'area': round(A0), 'front': F['len'], 'depth': round(depth, 1), 'look': 'classic', 'visual': 'cinema', 'intro': 'clouds', 'near_center': [0, 0], 'near_half': NEAR, 'epsg22992': [round(LX + OX, 1), round(LY + OY, 1)], 'edges': edges, 'main_roads': [], 'industrial': facts},
        'plot': [list(p) for p in PLOT], 'face': face, 'district_poly': [], 'landmarks': [], 'road_lines': [], 'route': W['line'] if W else [], 'buildings': buildings, 'trees': trees, 'R': R, 'env': ENV}
json.dump(data, open(f'{A.out}/src/auto/plot.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({**facts, 'report': ENV['report'], 'buildings': len(buildings)}, ensure_ascii=False))
