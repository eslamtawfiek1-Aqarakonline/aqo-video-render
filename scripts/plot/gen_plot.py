#!/usr/bin/env python3
"""Build the map scene for ANY plot of Sadat City from its number.
Input : plot number (+ optional GPS pin "lat,lng" or Google Maps link, + optional district name)
Output: src/auto/plot.json (geometry + facts) and public/auto/{day,night}_{far,near}.jpg
Data  : city pack (CITY_DIR, default ./city) made once from السادات كلوود.dxf + Overture Maps.
All output coords are metres, origin = plot label, x = east, y = north.
"""
import gzip, json, math, os, re, sys, random, argparse
from PIL import Image, ImageDraw, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('plot'); ap.add_argument('--pin', default=''); ap.add_argument('--district', default=''); ap.add_argument('--mujawara', default='')
ap.add_argument('--city', default=os.environ.get('CITY_DIR', 'city')); ap.add_argument('--out', default='.')
ap.add_argument('--tex', type=int, default=4096); ap.add_argument('--choice', type=int, default=0)
ap.add_argument('--landmarks', default='', help='extra places the person wants shown: "name|lat,lng or Google Maps link; name|..."')
A = ap.parse_args()
C = A.city
def load(k):
    with gzip.open(f'{C}/{k}.json.gz', 'rt', encoding='utf-8') as f: return json.load(f)
def dq(a): return [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
def fail(msg):
    print(json.dumps({'error': msg}, ensure_ascii=False)); sys.exit(2)

# ---------- geometry helpers ----------
def pip(x, y, P):
    c = False; n = len(P)
    for i in range(n):
        x1, y1 = P[i]; x2, y2 = P[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1: c = not c
    return c
def area(P): return 0.5 * abs(sum(P[i][0] * P[i - 1][1] - P[i - 1][0] * P[i][1] for i in range(len(P))))
def seg_d(px, py, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L))
    return math.hypot(px - a[0] - t * dx, py - a[1] - t * dy)
def line_d(px, py, L): return min(seg_d(px, py, L[i], L[i + 1]) for i in range(len(L) - 1))
def near(L, x, y, r): return any(abs(p[0] - x) < r and abs(p[1] - y) < r for p in L[::max(1, len(L) // 6)] + [L[-1]])

# ---------- pin ----------
def parse_pin(s):
    m = re.findall(r'(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})', s or '')
    if not m: return None
    lat, lng = map(float, m[-1] if '@' not in s else m[0])
    from pyproj import Transformer
    x, y = Transformer.from_crs(4326, 22992, always_xy=True).transform(lng, lat)
    return x, y

# ---------- resolve plot ----------
OX, OY = 565000, 855000
plots = load('plots')  # [n, x, y, area, district, isDim, poly]
n = int(re.sub(r'\D', '', A.plot) or 0)
cand = [p for p in plots if p[0] == n]
if not cand: fail(f'رقم القطعة {n} مش موجود على خريطة المدينة')
pin = parse_pin(A.pin)
DIST_NAMES = {'الروضة': 1, 'روضة': 1, 'الأشجار': 0, 'الاشجار': 0}
di = DIST_NAMES.get(A.district.strip().replace('حي ', ''))
pool = [p for p in cand if di is None or p[4] == di] or cand
if pin:
    # the pin is only approximate (the area is usually empty on GPS), so rank by distance
    px, py = pin[0] - OX, pin[1] - OY
    pool.sort(key=lambda p: math.hypot(p[1] - px, p[2] - py) - (15 if p[5] else 0))
    pool = [p for p in pool if math.hypot(p[1] - px, p[2] - py) < 3000]
    if not pool: fail(f'مفيش قطعة رقمها {n} في حدود 3 كم من اللوكيشن — راجع الرقم أو اللوكيشن')
elif len(pool) > 1:
    fail(f'فيه {len(pool)} قطعة رقمها {n} — ابعت لوكيشن تقريبي للمنطقة مع اسم المنطقة والمجاورة')
# several same-number plots near the rough pin -> let the person pick from a numbered map
if pin and A.choice == 0 and len(pool) > 1:
    d1 = math.hypot(pool[0][1] - px, pool[0][2] - py); d2 = math.hypot(pool[1][1] - px, pool[1][2] - py)
    if d2 < max(1.6 * d1, d1 + 400):
        top = pool[:4]; os.makedirs(f'{A.out}/public/auto', exist_ok=True)
        xs = [p[1] for p in top] + [px]; ys = [p[2] for p in top] + [py]
        mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; half = max(max(xs) - min(xs), max(ys) - min(ys)) / 2 + 250
        S = 1080; im = Image.new('RGB', (S, S), (238, 232, 218)); dr = ImageDraw.Draw(im)
        f = lambda x, y: ((x - mx + half) / (2 * half) * S, (half - (y - my)) / (2 * half) * S)
        for k in ('parcel', 'road'):
            for a in load('lines')[k]:
                P = dq(a)
                if any(abs(x - mx) < half and abs(y - my) < half for x, y in P[::max(1, len(P) // 4)]):
                    dr.line([f(*q) for q in P], fill=(170, 160, 140) if k == 'parcel' else (110, 110, 120), width=1)
        X, Y = f(px, py); dr.ellipse([X - 14, Y - 14, X + 14, Y + 14], outline=(40, 110, 220), width=6)
        from PIL import ImageFont
        try: ft = ImageFont.truetype('DejaVuSans-Bold.ttf', 44)
        except Exception: ft = ImageFont.load_default()
        for i, p in enumerate(top):
            dr.polygon([f(*q) for q in dq(p[6])], fill=(230, 60, 50))
            X, Y = f(p[1], p[2]); dr.ellipse([X - 34, Y - 34, X + 34, Y + 34], fill=(20, 24, 40)); dr.text((X, Y), str(i + 1), fill='white', font=ft, anchor='mm')
        im.save(f'{A.out}/public/auto/pick.jpg', quality=85)
        print(json.dumps({'choose': [{'k': i + 1, 'area': round(p[3]), 'm_from_pin': round(math.hypot(p[1] - px, p[2] - py))} for i, p in enumerate(top)],
                          'image': 'public/auto/pick.jpg', 'error': f'فيه {len(top)} قطع رقمها {n} قريبة من اللوكيشن — اختار رقم القطعة الصح من الصورة'}, ensure_ascii=False))
        sys.exit(3)
P0 = pool[max(0, A.choice - 1)] if A.choice else pool[0]
n, LX, LY, AREA, DI, _, PQ = P0
loc = lambda x, y: (round(x - LX, 2), round(y - LY, 2))
PLOT = [loc(x, y) for x, y in dq(PQ)]
if len(PLOT) > 3 and PLOT[0] == PLOT[-1]: PLOT = PLOT[:-1]
cx = sum(p[0] for p in PLOT) / len(PLOT); cy = sum(p[1] for p in PLOT) / len(PLOT)
def resolve_place(t):
    t = t.strip()
    if 'goo.gl' in t or 'maps.app' in t:  # short link: follow the redirect (works on the render machine)
        try:
            import urllib.request
            t = urllib.request.urlopen(urllib.request.Request(t, method='HEAD'), timeout=15).geturl()
        except Exception as ex:
            t = getattr(ex, 'url', '') or t
    m = re.findall(r'(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})', t)
    if m:
        lat, lng = map(float, m[0] if '@' in t else m[-1])
    else:
        pc = re.search(r'([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3})', t.replace('%2B', '+'))
        if not pc: return None
        lat, lng = plus_code(pc.group(1))
    from pyproj import Transformer
    X, Y = Transformer.from_crs(4326, 22992, always_xy=True).transform(lng, lat)
    return X - OX - LX, Y - OY - LY
def plus_code(code):
    AL = '23456789CFGHJMPQRVWX'; head, tail = code.split('+')
    if len(head) < 8:  # short code (e.g. CG5P+856): take the missing leading pairs from the plot's own position
        from pyproj import Transformer
        rlng, rlat = Transformer.from_crs(22992, 4326, always_xy=True).transform(LX + OX, LY + OY)
        pre = AL[int((rlat + 90) // 20)] + AL[int((rlng + 180) // 20)] + AL[int((rlat + 90) % 20)] + AL[int((rlng + 180) % 20)]
        head = pre[: 8 - len(head)] + head
    code = head + tail; lat, lng = -90.0, -180.0
    for i, res in enumerate((20, 1, 0.05, 0.0025, 0.000125)):
        if 2 * i + 1 >= len(code): break
        lat += AL.index(code[2 * i]) * res; lng += AL.index(code[2 * i + 1]) * res
    lat += 0.000125 / 2; lng += 0.000125 / 2
    if len(code) > 10:
        g = AL.index(code[10]); lat += (g // 4) * 0.000025 - 0.000125 / 2 + 0.0000125; lng += (g % 4) * 0.00003125 - 0.000125 / 2 + 0.0000156
    return lat, lng
EXTRA = []  # places named in the request: (name, kind, x, y, distance)
CAT_SHORT = {'mosque': 'مسجد', 'school': 'مدرسة', 'health': 'مستشفى', 'services': 'معلم'}
for part in [q for q in re.split(r'[;\n]', A.landmarks) if '|' in q]:
    nm, where = part.split('|', 1)
    xy = resolve_place(where)
    if not xy: print(json.dumps({'warn': f'مكان «{nm.strip()}» مفهوش لوكيشن واضح'}, ensure_ascii=False)); continue
    x, y = xy; d = math.hypot(x - cx, y - cy)
    if d > 9000: continue
    k = 'uni' if re.search(r'جامع[ةه]|كلي[ةه]', nm) else 'mosque' if 'مسجد' in nm else 'school' if 'مدرس' in nm else 'health' if re.search(r'مستشف|صح', nm) else 'services'
    nm = nm.strip()
    if len(nm) > 26: nm = ('جامعة مدينة السادات' if 'السادات' in nm else 'الجامعة') if k == 'uni' else CAT_SHORT[k]
    EXTRA.append((nm, k, x, y, d))
# the map must reach the farthest requested place
R = max(2600, min(6000, max([e[4] for e in EXTRA] or [0]) + 700))

# ---------- neighbours + roads ----------
neigh = [[loc(x, y) for x, y in dq(p[6])] for p in plots if p is not P0 and abs(p[1] - LX) < 150 and abs(p[2] - LY) < 150]
lines = load('lines')
def cut(arr, r):
    out = []
    for a in arr:
        if not a: continue
        x0 = a[0] / 10 - LX; y0 = a[1] / 10 - LY
        if abs(x0) > r + 800 or abs(y0) > r + 800: continue
        P = [(round(a[i] / 10 - LX, 1), round(a[i + 1] / 10 - LY, 1)) for i in range(0, len(a), 2)]
        if any(abs(x) < r and abs(y) < r for x, y in P): out.append(P)
    return out
L = {k: cut(v, R) for k, v in lines.items()}
# Overture (OSM) roads/buildings/greens come from GPS imagery and sit 10-30 m off the engineering map.
# Find the local shift that puts road centrelines in the open space between the map's parcel/curb lines.
def overture_shift():
    try:
        import numpy as np
        from scipy.ndimage import distance_transform_edt
    except Exception:
        return 0.0, 0.0
    H = 700; im = Image.new('L', (2 * H, 2 * H), 0); dr = ImageDraw.Draw(im)
    for k in ('parcel', 'road'):
        for a in lines[k]:
            x0 = a[0] / 10 - LX; y0 = a[1] / 10 - LY
            if abs(x0) > H + 900 or abs(y0) > H + 900: continue
            P = dq(a)
            if any(abs(x - LX) < H + 50 and abs(y - LY) < H + 50 for x, y in P[::max(1, len(P) // 6)] + [P[-1]]):
                dr.line([(x - LX + H, H - (y - LY)) for x, y in P], fill=255, width=1)
    dt = distance_transform_edt(np.array(im) == 0)
    pts = []
    for r in RAW_ROADS:
        P = dq(r['p'])
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]; m = int(math.hypot(b[0] - a[0], b[1] - a[1]) // 3) + 1
            for k in range(m):
                x = a[0] + (b[0] - a[0]) * k / m - LX; y = a[1] + (b[1] - a[1]) * k / m - LY
                if abs(x) < H - 60 and abs(y) < H - 60: pts.append((x, y, r['w'] / 2))
    if len(pts) < 300: return 0.0, 0.0
    pts = np.array(pts); best = (-1, 0, 0)
    base = np.minimum(dt[(H - pts[:, 1]).astype(int), (pts[:, 0] + H).astype(int)], pts[:, 2]).mean()
    for dx in range(-40, 41):
        cc = (pts[:, 0] + dx + H).astype(int)
        for dy in range(-40, 41):
            v = np.minimum(dt[(H - pts[:, 1] - dy).astype(int), cc], pts[:, 2]).mean()
            if v > best[0]: best = (v, dx, dy)
    # only trust a clear improvement
    return (float(best[1]), float(best[2])) if best[0] > base * 1.1 else (0.0, 0.0)
RAW_ROADS = load('oroads')
SDX, SDY = overture_shift()
oroads = [(r['w'], [(round(a - LX + SDX, 1), round(b - LY + SDY, 1)) for a, b in dq(r['p'])]) for r in RAW_ROADS]
oroads = [(w, P) for w, P in oroads if any(abs(x) < R + 200 and abs(y) < R + 200 for x, y in P)]
roads_near = [P for P in L['road'] if near(P, cx, cy, 200)] + [P for w, P in oroads if near(P, cx, cy, 400)]

# facade = open edge (no neighbour plot behind it) closest to a road
best = None; edges = []
for i in range(len(PLOT)):
    a, b = PLOT[i], PLOT[(i + 1) % len(PLOT)]
    ln = math.hypot(b[0] - a[0], b[1] - a[1])
    if ln < 3: continue
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    nx, ny = (b[1] - a[1]) / ln, -(b[0] - a[0]) / ln
    if pip(mx + nx * 0.5, my + ny * 0.5, PLOT): nx, ny = -nx, -ny
    blocked = any(pip(mx + nx * 4, my + ny * 4, Q) for Q in neigh) or any(pip(mx + nx * 9, my + ny * 9, Q) and area(Q) < 30000 for Q in neigh)
    rd = min([line_d(mx + nx * 10, my + ny * 10, Q) for Q in roads_near] or [999])
    score = (0 if not blocked else 1000) + rd - ln * 0.3
    edges.append({'i': i, 'len': round(ln, 1), 'n': [round(nx, 4), round(ny, 4)], 'open': not blocked, 'road_d': round(rd, 1)})
    if best is None or score < best[0]: best = (score, i, nx, ny, ln)
_, fi, fnx, fny, flen = best
# reorder polygon so that edge (0 -> 1) is the facade
PLOT = PLOT[fi:] + PLOT[:fi]
bearing = (math.degrees(math.atan2(fnx, fny)) + 360) % 360
DIRS = ['شمالية', 'شمالية شرقية', 'شرقية', 'جنوبية شرقية', 'جنوبية', 'جنوبية غربية', 'غربية', 'شمالية غربية']
face_name = DIRS[int((bearing + 22.5) // 45) % 8]
depth = AREA / flen if flen else 0
corner = sum(1 for e in edges if e['open']) >= 2
# corner plot: name both street sides (the two longest open edges, different directions)
face_names = [face_name]
if corner:
    for e in sorted([e for e in edges if e['open'] and e['i'] != fi and e['len'] >= 5], key=lambda e: (e['road_d'] - e['len'] * 0.3)):
        nm = DIRS[int(((math.degrees(math.atan2(e['n'][0], e['n'][1])) + 360) % 360 + 22.5) // 45) % 8]
        if nm not in face_names: face_names.append(nm); break
face_label = ' و'.join(face_names)

# ---------- district ----------
dpoly = []
if DI >= 0:
    for d in load('districts'):
        if d['i'] == DI: dpoly = [loc(x, y) for x, y in dq(d['p'])]

# ---------- services ----------
# Sources: DXF labels + Overture (city pack), plus city/services_extra.json = services typed in by hand from the
# official neighbourhood maps (many neighbourhoods have no service labels in the DXF), plus --landmarks from the request.
svc = load('services')
if os.path.exists(f'{C}/services_extra.json'): svc += json.load(open(f'{C}/services_extra.json', encoding='utf-8'))
AR_NAMES = {'Al Ryada University': 'جامعة الريادة', 'Sadat City University': 'جامعة مدينة السادات', 'University of Sadat City': 'جامعة مدينة السادات'}
CAT_AR = {'school': 'مدرسة', 'uni': 'جامعة', 'mosque': 'مسجد', 'nursery': 'حضانة', 'health': 'وحدة صحية', 'club': 'نادي رياضي', 'green': 'حديقة', 'market': 'منطقة تجارية', 'police': 'قسم شرطة', 'services': 'منطقة خدمات'}
PRIO = ['mosque', 'school', 'nursery', 'health', 'market', 'green', 'club', 'uni', 'police', 'services']
MAX_SVC = 5
def fmt_d(d): return f'{round(d / 10) * 10} م' if d < 1000 else f'{d / 1000:.1f} كم'
def as_pick(s, x, y, d, mine=False):
    nm = s['name']
    if not re.search(r'[؀-ۿ]', nm): nm = AR_NAMES.get(nm, CAT_AR.get(s['k'], nm))
    return {'key': s['k'], 'name': nm, 'icon': s['i'], 'km': fmt_d(d), 'm': round(d), 'x': round(x, 1), 'y': round(y, 1), 'src': s['src'], 'mine': mine}
near_by_cat = {}
for s in svc:
    x, y = s['x'] - LX, s['y'] - LY; d = math.hypot(x - cx, y - cy)
    if d > 1500 or d < 25: continue
    if s['k'] not in near_by_cat or d < near_by_cat[s['k']][0]: near_by_cat[s['k']] = (d, s, x, y)
# nearest one of each kind, in the order people ask about (mosque, school, nursery, health, shops, ...)
pick = [as_pick(s, x, y, d) for k in PRIO if k in near_by_cat for d, s, x, y in [near_by_cat[k]]][:MAX_SVC]
pick.sort(key=lambda p: p['m'])
# places the person asked for (e.g. the university) always come last, whatever the distance
for nm, k, x, y, d in EXTRA:
    pick = [p for p in pick if not (p['key'] == k and k == 'uni')]
    pick.append(as_pick({'k': k, 'i': {'uni': '🎓', 'mosque': '🕌', 'school': '🏫', 'health': '🏥'}.get(k, '📍'), 'name': nm, 'src': 'request'}, x, y, d, True))

# ---------- buildings / trees ----------
random.seed(n * 7919 + int(LX))
def H(s): return (hash(str(s)) & 0xffffffff) / 2 ** 32
bl = []
for b in load('obld'):
    P = [(round(a - LX + SDX, 1), round(c - LY + SDY, 1)) for a, c in dq(b['p'])]
    bx = sum(p[0] for p in P) / len(P); by = sum(p[1] for p in P) / len(P); d = math.hypot(bx, by)
    if d > 2400 or math.hypot(bx - cx, by - cy) < 30: continue
    bl.append({'p': [list(p) for p in P], 'h': b['h'], 'c': b['c'], 'rt': round(40 + 60 * d / 2400)})
greens = [P for P in L['green'] if len(P) > 2] + [[(round(a - LX + SDX, 1), round(c - LY + SDY, 1)) for a, c in dq(g)] for g in load('ogreen')]
greens = [P for P in greens if any(abs(x) < R and abs(y) < R for x, y in P) and area(P) > 200]
trees = []
for g in greens:
    gx = sum(p[0] for p in g) / len(g); gy = sum(p[1] for p in g) / len(g); d = math.hypot(gx, gy)
    k = min(int(area(g) * (1 / 90 if d < 1200 else 1 / 260)), 300)
    xs = [p[0] for p in g]; ys = [p[1] for p in g]; t = 0
    while k > 0 and t < k * 6:
        t += 1; x = random.uniform(min(xs), max(xs)); y = random.uniform(min(ys), max(ys))
        if pip(x, y, g) and not pip(x, y, PLOT): trees.append([round(x, 1), round(y, 1), 0, round(0.8 + random.random() * 0.7, 2)]); k -= 1
for w, P in oroads:
    if w < 9: continue
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; ln = math.hypot(b[0] - a[0], b[1] - a[1])
        if ln < 1 or math.hypot(a[0], a[1]) > 1300: continue
        s = 6
        while s < ln:
            x = a[0] + (b[0] - a[0]) * s / ln; y = a[1] + (b[1] - a[1]) * s / ln
            for sg in (1, -1):
                ox, oy = -(b[1] - a[1]) / ln * (w / 2 + 2.5) * sg, (b[0] - a[0]) / ln * (w / 2 + 2.5) * sg
                if math.hypot(x + ox - cx, y + oy - cy) > 28 and random.random() < 0.6: trees.append([round(x + ox, 1), round(y + oy, 1), 1 if w >= 16 else 0, round(0.6 + random.random() * 0.5, 2)])
            s += 19
trees = trees[:14000]

# ---------- textures ----------
os.makedirs(f'{A.out}/public/auto', exist_ok=True); os.makedirs(f'{A.out}/src/auto', exist_ok=True)
blocks = [[loc(x, y) for x, y in dq(p[6])] for p in plots if abs(p[1] - LX) < R + 100 and abs(p[2] - LY) < R + 100 and p[3] < 40000]
def draw(half, ox, oy, N, out, night):
    SS = 2; M = N * SS; s = M / (2 * half)
    # day ground: light urban stone/concrete (not desert sand, not green)
    im = Image.new('RGB', (M, M), (8, 12, 24) if night else (190, 187, 180)); dr = ImageDraw.Draw(im, 'RGBA')
    f = lambda x, y: ((x - ox + half) * s, (half - (y - oy)) * s)
    vis = lambda P: any(abs(x - ox) < half + 50 and abs(y - oy) < half + 50 for x, y in P)
    if not night:
        rr = random.Random(5)
        for i in range(5000):
            x = rr.uniform(ox - half, ox + half); y = rr.uniform(oy - half, oy + half); r = rr.uniform(4, 40) * s
            v = rr.randint(-10, 8); X, Y = f(x, y); dr.ellipse([X - r, Y - r, X + r, Y + r], fill=(190 + v, 187 + v, 181 + v, 50))
        for P in blocks:  # every plot of the map as a paved block, a bit lighter than the ground
            if vis(P) and len(P) > 2: dr.polygon([f(*q) for q in P], fill=(212, 207, 197, 255))
    for P in L['parcel']:
        if vis(P): dr.line([f(*q) for q in P], fill=(70, 120, 200, 150) if night else (160, 154, 142, 170), width=max(1, int(0.5 * s)))
    for P in greens:
        if vis(P): dr.polygon([f(*q) for q in P], fill=(30, 90, 60, 200) if night else (124, 160, 96, 220))
    for P in L['road']:
        if vis(P): dr.line([f(*q) for q in P], fill=(120, 190, 255, 200) if night else (236, 233, 226, 255), width=max(2, int(1.6 * s)))
    for w, P in sorted(oroads, key=lambda t: t[0]):
        if vis(P): dr.line([f(*q) for q in P], fill=(30, 40, 60, 255) if night else (226, 223, 216, 255), width=int((w + 4) * s), joint='curve')
    for w, P in oroads:
        if vis(P): dr.line([f(*q) for q in P], fill=(14, 20, 34, 255) if night else (78, 81, 88, 255), width=int(w * s), joint='curve')
    for P in L['bld']:
        if vis(P) and len(P) > 2: dr.polygon([f(*q) for q in P], outline=(255, 200, 120, 200) if night else (150, 130, 100, 160))
    for b in bl:
        if vis(b['p']): dr.polygon([f(x + 2.5, y - 2.5) for x, y in b['p']], fill=(0, 0, 0, 90) if night else (110, 108, 104, 110))
    im = im.filter(ImageFilter.GaussianBlur(0.6)).resize((N, N), Image.LANCZOS); im.save(out, quality=88)
NEAR = 520
for night, nm in ((0, 'day'), (1, 'night')):
    draw(R, 0, 0, A.tex, f'{A.out}/public/auto/{nm}_far.jpg', night)
    draw(NEAR, round(cx), round(cy), A.tex, f'{A.out}/public/auto/{nm}_near.jpg', night)

meta = {'plot': n, 'area': round(AREA), 'front': round(flen, 1), 'depth': round(depth, 1), 'facade': face_label, 'facades': face_names, 'bearing': round(bearing),
        'corner': corner, 'district': A.district.strip().replace('حي ', '') or None, 'near_center': [round(cx), round(cy)], 'near_half': NEAR,
        'epsg22992': [round(LX + OX, 1), round(LY + OY, 1)], 'edges': edges, 'resolved_by': ('choice' if A.choice else 'pin') if pin else 'district', 'osm_shift': [SDX, SDY], 'mujawara': A.mujawara or None}
data = {'meta': meta, 'plot': [list(p) for p in PLOT], 'face': [round(fnx, 4), round(fny, 4)], 'district_poly': [list(p) for p in dpoly],
        'landmarks': pick, 'buildings': bl, 'trees': trees, 'R': R}
json.dump(data, open(f'{A.out}/src/auto/plot.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({k: meta[k] for k in ('plot', 'area', 'front', 'depth', 'facade', 'corner', 'district', 'resolved_by')}, ensure_ascii=False))
print(json.dumps([(p['name'], p['km']) for p in pick], ensure_ascii=False))
