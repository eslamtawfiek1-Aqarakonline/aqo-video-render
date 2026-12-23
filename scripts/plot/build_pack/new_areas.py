"""Add the areas that had plots on the DXF but no name in the pack: الحي المتميز (6 mujawaras), بيت الوطن (central axis),
البنفسج and الأشجار. Run after relabel.py.

- الحي المتميز: numbers = layer TEXT, plot outlines = layer «مساحة الاسكان» (the official ones; the first build took the
  building footprint inside many plots: 291/300 m² instead of 630). Mujawara numbers come from the area's key-map PDF.
- بيت الوطن: numbers 1-300 = layer «رقيم», along the central axis beside the label «بيت الوطن».
- البنفسج / الأشجار: the DXF numbers every neighbourhood from 1 but never writes the neighbourhood's own number. Each series
  1..N is separated here and stored as a lettered group (group=1). When the official mujawara numbers are known, replace
  the letter by the number in GROUP_NAMES and rebuild: they then behave like every other mujawara.

Usage: python3 new_areas.py <city.dxf> <city.pkl from ex.py> <city pack dir>      (rewrites plots, districts, mujawaras)
"""
import collections, gzip, json, math, os, pickle, sys
import numpy as np
import shapely
from scipy.optimize import linear_sum_assignment
from shapely.affinity import translate
from shapely.geometry import LineString, MultiPoint, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from relabel import OX, OY, by_labels, poly, read_numbers

METMAYEZ, WATAN = 15, 16  # ids in districts.json.gz
WATAN_LAYERS = ['تقسيم', 'الارصفة', '0', 'مناطق_التطوير_والتنمية']
METMAYEZ_BOX = (-1000, -7300, 1800, -4700)
WATAN_BOXES = [(3900, -2060, 4260, -1600), (3300, -2780, 3950, -2280), (2450, -3480, 3320, -2850)]
# centre of each mujawara of الحي المتميز (pack metres), read off the key map PDF
METMAYEZ_MUJ = {'1': (348, -6685), '2': (1184, -6394), '3': (830, -5823), '4': (152, -5278), '5': (-81, -5680), '6': (-364, -6260)}
LETTERS = 'أبجدهوزحطيكلمنس'
GROUP_NAMES = {}  # {'البنفسج': {'أ': '1', ...}}: fill in when the official numbers are known
LOT_LAYERS = {'old': ['AH-PLT', 'AH-DIV', 'AH-DES', 'as-edit'],  # البنفسج / الأشجار: dividers stop short of the block outline
              'watan': WATAN_LAYERS}
STRAY = [(1, -2732.2, -2185.6)]  # a second «1» squeezed beside plot 89 of a series that already has its 1


def series(P, ids):
    """Split plots into runs 1..N: number k+1 goes to the run whose plots are nearest (min-cost matching per number)."""
    by = collections.defaultdict(list)
    for i in ids: by[P[i][0]].append(i)
    xy = {i: np.array(P[i][1:3]) for i in ids}; S = [[i] for i in by[1]]
    for n in range(2, max(by) + 1):
        L = by.get(n, [])
        if not L: continue
        cost = np.zeros((len(L), len(S)))
        for b, s in enumerate(S):
            Q = np.array([xy[j] for j in s])
            for a, i in enumerate(L):
                cost[a, b] = np.hypot(*(Q - xy[i]).T).min() + .25 * np.hypot(*(Q[-1] - xy[i])) + .05 * np.hypot(*(Q.mean(0) - xy[i]))
        r, c = linear_sum_assignment(cost)
        if len(r) < len(L): raise SystemExit(f'number {n} appears more often than number 1')
        for a, b in zip(r, c): S[b].append(L[a])
    return S


def outline(P, S):
    """One outline per run: its plots grown together over the inner streets, never over another run's plots."""
    own = [unary_union([poly(P[i][6]) if poly(P[i][6]).distance(Point(P[i][1:3])) < 5 else Point(P[i][1:3]).buffer(8) for i in s] + [Point(P[i][1:3]).buffer(3) for i in s]) for s in S]
    out = []
    for k, g in enumerate(own):
        for r in (15, 25, 40, 70, 110):
            q = g.buffer(r).buffer(3 - r)
            if q.geom_type == 'Polygon': break
        q = Polygon(q.exterior if q.geom_type == 'Polygon' else q.convex_hull.exterior)
        q = q.difference(unary_union([o.buffer(1) for j, o in enumerate(own) if j != k and o.distance(q) < 1]))
        if q.geom_type != 'Polygon': q = max(q.geoms, key=lambda v: v.area)
        out.append(Polygon(q.exterior).simplify(1.0))
    return out


def relot(P, ids, centre, lines):
    """Redraw the outlines that are wrong (several numbers in one outline, scraps, number outside) and leave the good ones.
    The dividers are drawn a few metres short of the block outline, so every free line end is first extended to the next line."""
    C = [Point(centre[i]) for i in ids]; ct = STRtree(C); old = [poly(P[i][6]) for i in ids]
    good = [len(P[i]) < 8 and 150 <= g.area <= 1300 and g.buffer(.5).contains(c) and len(ct.query(g, predicate='contains')) == 1 for i, g, c in zip(ids, old, C)]
    parts = shapely.get_parts(shapely.unary_union(np.array(lines))); lt = STRtree(parts); cnt = collections.Counter(); end = {}
    for g in parts:
        c = g.coords
        for a, b in ((c[0], c[1]), (c[-1], c[-2])):
            k = (round(a[0], 2), round(a[1], 2)); cnt[k] += 1; end[k] = (a, b)
    new = []
    for k, v in cnt.items():
        a, b = end[k]; d = math.dist(a, b)
        if v > 1 or d < .5: continue
        u = ((a[0] - b[0]) / d, (a[1] - b[1]) / d); ray = LineString([(a[0] + t * u[0], a[1] + t * u[1]) for t in (.02, 14)])
        hit = min((ray.intersection(parts[j]).distance(Point(a)) for j in lt.query(ray, predicate='intersects')), default=None)
        if hit is not None: new.append(LineString([a, (a[0] + (hit + .05) * u[0], a[1] + (hit + .05) * u[1])]))
    F = shapely.get_parts(shapely.polygonize(shapely.get_parts(shapely.unary_union(np.array(list(parts) + new))))); F = F[shapely.area(F) > 15]
    T = STRtree(F); face = [min(T.query(c, predicate='within'), key=lambda j: F[j].area, default=-1) for c in C]; n = collections.Counter(face)
    glue = lambda a, b: shapely.unary_union([a.buffer(.05), b.buffer(.05)]).buffer(-.05)
    stat = collections.Counter(kept=sum(good))
    for a, i in enumerate(ids):
        if good[a]: continue
        j = face[a]; g = None if j < 0 else F[j]; how = 'redrawn'
        if g is not None and n[j] > 1:
            mates = [b for b in range(len(ids)) if face[b] == j]; cells = by_labels(g, [C[b] for b in mates]) if g.area / len(mates) < 1000 else None
            g = cells[mates.index(a)] if cells else None; how = 'cut by numbers'
        for _ in range(3):  # number written over a double outline: its sliver + the empty lot beside it
            if g is None or g.area >= 250 or (how == 'redrawn' and g.area >= 150): break
            near = [(F[q].intersection(g.buffer(.1)).area, q) for q in T.query(g.buffer(.1), predicate='intersects')
                    if q not in n and F[q].area < 1000 and not g.buffer(.1).contains(F[q].representative_point())]
            if not near: break
            u = glue(g, F[max(near)[1]])
            if u.geom_type != 'Polygon': break
            g = u; how = 'redrawn + scrap'
        if g is None or g.geom_type != 'Polygon' or not 90 <= g.area <= 1500:  # nothing better: a normal lot around the number, marked approximate
            if 150 <= old[a].area <= 1500 and old[a].distance(C[a]) < 15: stat['left'] += 1; continue
            b = min((b for b in range(len(ids)) if good[b]), key=lambda b: C[b].distance(C[a])); q = old[b]
            g = translate(q, C[a].x - q.centroid.x, C[a].y - q.centroid.y); how = 'borrowed shape'
        g = g.simplify(0.2); P[i][3], P[i][6] = round(g.area, 1), flat(g); del P[i][7:]; stat[how] += 1
        if how == 'borrowed shape': P[i].append(1)
    return dict(stat)


def curb_blocks(P, old, area, lines):
    """City blocks (as blocks.py) inside `area` from its own curb layer, so its inner streets are drawn as asphalt."""
    out = [b for b in old if not area.contains(poly(b[2]).representative_point())]; labels = STRtree([Point(p[1], p[2]) for p in P])
    new = []; u = shapely.unary_union(shapely.buffer(np.array(lines), 0.15, cap_style='flat'))
    for g in shapely.get_parts(u):
        for ring in g.interiors:
            F = Polygon(ring).buffer(0.15, join_style=2)
            if F.geom_type != 'Polygon' or not 300 < F.area < 400000 or not area.contains(F.representative_point()): continue
            if F.buffer(-6).is_empty: continue  # thin strips = road islands / medians
            new.append(F)
    new.sort(key=lambda g: -g.area); kept = []
    for F in new:  # double outlines (curb + plot line) give the same block twice: keep the outer one
        if not any(F.intersection(k).area > 0.8 * F.area and F.area > 0.6 * k.area for k in kept if F.intersects(k)): kept.append(F)
    return out + [[round(F.area), len(labels.query(F, predicate='contains')), flat(F.simplify(0.3))] for F in kept]


flat = lambda g: [int(round(v * 10)) for xy in list(g.exterior.coords)[:-1] for v in xy]
inbox = lambda x, y, b: b[0] < x < b[2] and b[1] < y < b[3]


def save(path, d):
    with gzip.open(path, 'wt', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    DXF, PKL, C = sys.argv[1:4]
    rd = lambda k: json.load(gzip.open(f'{C}/{k}.json.gz', 'rt', encoding='utf-8'))
    P, D, M = rd('plots'), rd('districts'), rd('mujawaras')
    P = [p for p in P if not any(p[0] == n and abs(p[1] - x) < 1 and abs(p[2] - y) < 1 for n, x, y in STRAY)]
    with open(PKL, 'rb') as f: S = pickle.load(f)['segs']  # our own extract (ex.py), not user data
    num = read_numbers(DXF); at = {(p[0], p[1], p[2]): p for p in P}

    # الحي المتميز
    lots = [Polygon([(x - OX, y - OY) for x, y in q]).buffer(0) for _, q in S['مساحة الاسكان'] if len(q) > 3]
    lots = np.array([g for g in lots if g.geom_type == 'Polygon' and 200 < g.area < 6000 and inbox(g.centroid.x, g.centroid.y, METMAYEZ_BOX)])
    tree = STRtree(lots); stat = collections.Counter()
    for n, l, x, y, cx, cy in num:
        if l != 'TEXT' or not inbox(cx, cy, METMAYEZ_BOX): continue
        hit = [lots[j] for j in tree.query(Point(cx, cy), predicate='within')]; p = at.get((n, round(x, 1), round(y, 1)))
        if not hit:
            stat['no official outline' if p else 'not a plot number'] += 1
            if p: p[4] = METMAYEZ
            continue
        g = min(hit, key=lambda v: v.area).simplify(0.2); row = [n, round(x, 1), round(y, 1), round(g.area, 1), METMAYEZ, 0, flat(g)]
        if p: p[:] = row; stat['corrected'] += 1
        else: P.append(row); at[tuple(row[:3])] = row; stat['added'] += 1
    # بيت الوطن
    for n, l, x, y, cx, cy in num:
        if l == 'رقيم' and any(inbox(cx, cy, b) for b in WATAN_BOXES) and (n, round(x, 1), round(y, 1)) in at: at[n, round(x, 1), round(y, 1)][4] = WATAN; stat['بيت الوطن'] += 1
    print(dict(stat))
    centre = {(n, round(x, 1), round(y, 1)): (cx, cy) for n, l, x, y, cx, cy in num}
    DP = [poly(d['p']) for d in D if d['i'] in (0, 2)]
    for key, ids in (('old', [i for i, p in enumerate(P) if any(g.contains(Point(p[1], p[2])) for g in DP)]), ('watan', [i for i, p in enumerate(P) if p[4] == WATAN])):
        area = MultiPoint([(P[i][1], P[i][2]) for i in ids]).convex_hull.buffer(60)
        L = [LineString([(x - OX, y - OY) for x, y in (q + [q[0]] if cl else q)]) for l in LOT_LAYERS[key] for cl, q in S.get(l, []) if len(q) > 1]
        print(key, relot(P, ids, {i: centre[P[i][0], P[i][1], P[i][2]] for i in ids}, [l for l in L if area.intersects(l)]))

    old = rd('blocks'); area = unary_union(DP)
    L = [LineString([(x - OX, y - OY) for x, y in (q + [q[0]] if cl else q)]) for l in ('AH-PLT', 'AH-ISL') for cl, q in S[l] if len(q) > 1]  # curbs + green islands
    B = curb_blocks(P, old, area, [l for l in L if area.intersects(l)]); save(f'{C}/blocks.json.gz', B)
    inside = [b for b in B if area.contains(poly(b[2]).representative_point())]
    print('blocks', len(old), '->', len(B), 'inside البنفسج/الأشجار', len(inside), 'plots in them', sum(b[1] for b in inside))
    M = [m for m in M if m['district'] not in ('الحي المتميز', 'البنفسج', 'الاشجار')]; D = [d for d in D if d['i'] not in (METMAYEZ, WATAN)]
    dist = {d['i']: poly(d['p']) for d in D}; pts = STRtree([Point(p[1], p[2]) for p in P])
    for name, di in (('الحي المتميز', None), ('البنفسج', 2), ('الاشجار', 0)):
        ids = [i for i, p in enumerate(P) if p[4] == METMAYEZ] if di is None else sorted(pts.query(dist[di], predicate='contains').tolist())
        R = series(P, ids)
        mid = [np.mean([P[i][1:3] for i in s], 0) for s in R]
        if di is None: lab = [min(METMAYEZ_MUJ, key=lambda k: np.hypot(*(np.array(METMAYEZ_MUJ[k]) - c))) for c in mid]
        else:  # letters from north to south
            order = sorted(range(len(R)), key=lambda k: -mid[k][1]); lab = [None] * len(R)
            for l, k in zip(LETTERS, order): lab[k] = l
        assert len(set(lab)) == len(R), lab
        G = outline(P, R)
        for s, l, g in sorted(zip(R, lab, G), key=lambda t: t[1]):
            ns = {P[i][0] for i in s}; lost = [P[i][0] for i in s if not g.contains(Point(P[i][1:3]))]
            print(name, l, len(s), 'plots, holes', [n for n in range(1, max(ns)) if n not in ns], 'outside own outline', lost)
            real = GROUP_NAMES.get(name, {}).get(l) if di is not None else l
            M.append({'district': name, 'muj': real or l, 'p': flat(g), **({} if real else {'group': 1})})
        if di is None: D.append({'i': METMAYEZ, 'p': flat(unary_union(G).buffer(60).buffer(-50).convex_hull)})
    w = [p for p in P if p[4] == WATAN]
    D.append({'i': WATAN, 'p': flat(unary_union([poly(p[6]) for p in w]).buffer(20).convex_hull)})
    save(f'{C}/plots.json.gz', P); save(f'{C}/districts.json.gz', D); save(f'{C}/mujawaras.json.gz', M)
    print('total', len(P))
