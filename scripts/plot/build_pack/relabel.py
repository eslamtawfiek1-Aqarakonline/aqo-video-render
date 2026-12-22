"""Tie every plot number on the city DXF to the plot it is really written in, and add the numbers the first build lost.

Why (Dec 2026, «397 الزيتون 1 مش موجودة»): the first build tested the text INSERTION point (the start corner of the number)
against the plot outlines. When that corner falls on a divider line the number was dropped (397), and when it falls just
over the line the number was tied to the neighbour plot. Here the CENTRE of the written number is used. Three more causes:
a number close to its plot's area (204 on a 209 m² plot) was taken for an area text; open plot rows (Firdaws) have no
closed outline; missing dividers leave one outline around a whole row.

Steps for every number that is missing, sits outside its polygon, or shares a polygon with other numbers:
  exact face -> 0.3 m / 1 m gap-tolerant face -> open rows closed by joining neighbouring free line ends -> footprint layer
  -> outline holding several numbers cut in equal lots -> last resort: the neighbour plot's shape moved under the number.
The last kind is stored with an 8th value 1 (= outline is approximate); gen_plot uses it only when nothing better exists.

Usage: python3 relabel.py <city.dxf> <city.pkl from ex.py> <plots.json.gz> <out.json.gz>     (after inner_rings.py)
"""
import collections, gzip, json, math, os, pickle, re, sys
from multiprocessing import Pool
import numpy as np
import shapely
from shapely.affinity import translate
from shapely.geometry import LineString, MultiPoint, Point, Polygon
from shapely.ops import voronoi_diagram
from shapely.strtree import STRtree

OX, OY = 565000, 855000
FOOT = 'قطع الاراضي'  # building footprints / setback lines drawn inside the plots
SKIP_LINES = {'DIMENSION', 'marking', 'حدود_الحيز_المقترح', 'Defpoints'}
GREENZ = re.compile(r'خضراء|GREEN', re.I)
NOT_PLOT = re.compile(r'Height|Levels|STALBL|المساحات|Point_ID|كهرباء|green|Elev|level|مناسيب|areas|POLE|العمارات|rd-name|serv', re.I)
MINA, MAXA = 60, 6000


def read_numbers(path):
    """[number, layer, insert x, y, centre x, y] of every 1-4 digit text (raw DXF scan: seconds instead of minutes)."""
    with open(path, 'rb') as f: b = f.read().replace(b'\r\n', b'\n')
    i = b.find(b'\nENTITIES\n'); b = b[i:b.find(b'\nENDSEC\n', i)]
    out = []
    for m in re.finditer(rb'\n *0\n(TEXT|MTEXT)\n(.*?)(?=\n *0\n)', b, re.S):
        v = m.group(2).split(b'\n'); g = {}
        for k in range(0, len(v) - 1, 2): g.setdefault(int(v[k]), v[k + 1])
        s = g.get(1, b'').decode('utf8', 'replace').strip()
        if not re.fullmatch(r'[0-9]{1,4}', s): continue
        f = lambda c, d=0.0: float(g.get(c, d))
        x, y, h, a = f(10), f(20), f(40), math.radians(f(50))
        if h > 12: continue  # mujawara / block numbers
        if m.group(1) == b'TEXT':
            if (int(f(72)), int(f(73))) in ((1, 2), (4, 0)): cx, cy = f(11), f(21)
            else: u, w = 0.36 * len(s) * h * f(41, 1), h / 2; cx, cy = x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a)
        else:
            att = int(f(71, 1)); hw = 0.36 * len(s) * h
            u = {1: hw, 2: 0, 0: -hw}[att % 3]; w = {0: -h / 2, 1: 0, 2: h / 2}[(att - 1) // 3]
            cx, cy = x + u * math.cos(a) - w * math.sin(a), y + u * math.sin(a) + w * math.cos(a)
        layer = re.sub(r'\\U\+([0-9A-Fa-f]{4})', lambda q: chr(int(q.group(1), 16)), g.get(8, b'').decode('utf8', 'replace'))
        if not NOT_PLOT.search(layer): out.append((int(s), layer, x - OX, y - OY, cx - OX, cy - OY))
    return out


def poly(a):
    g = Polygon([(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]).buffer(0)
    return g if g.geom_type == 'Polygon' else max(g.geoms, key=lambda q: q.area)


def faces(lines): return shapely.get_parts(shapely.polygonize(shapely.get_parts(shapely.unary_union(lines))))


def gap_faces(lines, tol):
    out = []
    for q in shapely.get_parts(shapely.unary_union(shapely.buffer(lines, tol, cap_style='flat'))):
        out += [Polygon(r).buffer(tol, join_style=2) for r in q.interiors]
    return np.array(out)


def closers(lines):
    """Segments joining the free ends of neighbouring parallel dividers (plot rows drawn without a front line)."""
    cnt = collections.Counter(); ends = {}
    for q in shapely.get_parts(shapely.unary_union(lines)):
        c = q.coords
        for a, b in zip(c, c[1:]):
            for p, o in ((a, b), (b, a)):
                k = (round(p[0], 1), round(p[1], 1)); cnt[k] += 1
                ends[k] = (p, math.atan2(o[1] - p[1], o[0] - p[0]), math.dist(p, o))
    E = [ends[k] for k, v in cnt.items() if v == 1 and ends[k][2] > 4]
    if not E: return []
    pts = shapely.points([e[0] for e in E]); tree = STRtree(pts); new = set()
    for i, (p, a, _) in enumerate(E):
        side = {}
        for j in tree.query(pts[i].buffer(26)):
            q, b, _ = E[j]; d = math.dist(p, q)
            if j == i or d < 6 or math.cos(a - b) < 0.99: continue
            s = math.sin(math.atan2(q[1] - p[1], q[0] - p[0]) - a)
            up = s > 0
            if abs(s) >= 0.94 and (up not in side or d < side[up][0]): side[up] = (d, j)
        for _, j in side.values(): new.add((min(i, j), max(i, j)))
    return [LineString([E[i][0], E[j][0]]) for i, j in new]


def smallest(F, pts):
    """index of point -> smallest usable face around it"""
    F = np.array([f for f in F if MINA < f.area < MAXA]); best = {}
    if not len(F) or not len(pts): return best
    for i, j in zip(*STRtree(F).query(pts, predicate='within')):
        if i not in best or F[j].area < best[i].area: best[i] = F[j]
    return best


def solve(job):  # one map tile: (point ids, points, plot lines, footprint lines)
    ids, pts, lines, foot = job; pts = np.array(pts); got = {}
    steps = (('exact', lambda: faces(lines)), ('gap0.3', lambda: gap_faces(lines, 0.3)), ('gap1', lambda: gap_faces(lines, 1.0)),
             ('row', lambda: faces(np.concatenate([lines, np.array(closers(lines), dtype=object)]))),
             ('foot', lambda: faces(np.concatenate([lines, foot]))))
    for name, make in steps:
        left = [i for i in range(len(ids)) if i not in got]
        if not left or not len(lines): break
        for i, f in smallest(make(), pts[left]).items(): got[left[i]] = (f, name)
    return [(ids[i], f, name) for i, (f, name) in got.items()]


def equal_lots(F, pts):
    """cut a row outline into k equal lots (1 or 2 rows) when every lot then holds exactly one number"""
    k = len(pts); R = F.minimum_rotated_rectangle
    if F.area < 0.93 * R.area: return None
    c = list(R.exterior.coords)
    for a, b, d in ((c[0], c[1], c[3]), (c[1], c[2], c[0])):
        for rows in (1, 2):
            if k % rows: continue
            cols = k // rows; cell = {}
            at = lambda u, v: (a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v)
            for i in range(cols):
                for j in range(rows):
                    q = Polygon([at(i / cols, j / rows), at((i + 1) / cols, j / rows), at((i + 1) / cols, (j + 1) / rows), at(i / cols, (j + 1) / rows)])
                    inside = [n for n, p in enumerate(pts) if q.contains(p)]
                    if len(inside) == 1: cell[inside[0]] = q
            W, H = math.dist(a, b) / cols, math.dist(a, d) / rows
            if len(cell) == k and max(W, H) < 4 * min(W, H): return [cell[n].intersection(F) for n in range(k)]
    return None


def by_labels(F, pts):
    if len({(round(p.x, 1), round(p.y, 1)) for p in pts}) < len(pts): return None
    out = []
    vor = voronoi_diagram(MultiPoint(pts), envelope=F.buffer(5))
    for p in pts:
        c = next((v for v in vor.geoms if v.contains(p)), None)
        if c is None: return None
        c = c.intersection(F)
        if c.geom_type != 'Polygon': c = max(getattr(c, 'geoms', [c]), key=lambda g: g.area)
        out.append(c)
    return out


if __name__ == '__main__':
    DXF, PKL, SRC, DST = sys.argv[1:5]
    with gzip.open(SRC, 'rt', encoding='utf-8') as f: P = json.load(f)
    with open(PKL, 'rb') as f: S = pickle.load(f)['segs']  # our own extract (ex.py), not user data
    with gzip.open(os.path.join(os.path.dirname(SRC), 'districts.json.gz'), 'rt', encoding='utf-8') as f: DIST = [(d['i'], poly(d['p'])) for d in json.load(f) if d['i'] != 14]
    num = list({(n, round(x, 1), round(y, 1)): (n, l, x, y, cx, cy) for n, l, x, y, cx, cy in read_numbers(DXF)}.values())
    have = {(p[0], p[1], p[2]): p for p in P}; same = collections.Counter(tuple(p[6]) for p in P)
    recs = [have.get((n, round(x, 1), round(y, 1))) for n, l, x, y, _, _ in num]
    C = shapely.points([(t[4], t[5]) for t in num]); ctree = STRtree(C)
    todo = []
    for i, p in enumerate(recs):
        if p is None or same[tuple(p[6])] > 1: todo.append(i); continue
        g = poly(p[6])
        if not g.contains(C[i]) or (p[3] > 500 and len(ctree.query(g, predicate='contains')) > 1): todo.append(i)
    sizes = collections.Counter(round(p[3]) for p in P if same[tuple(p[6])] == 1)
    typical = {a for a, c in sizes.items() if c >= 60 and a >= 80}
    major = {a for a, c in sizes.items() if c >= 800 and a >= 80}; print('main plot sizes', major)
    is_typ = lambda a, t=0.03: any(abs(a - r) <= t * r for r in typical)
    # outlines already known (standard size, one owner): a number standing alone in one of them simply takes it
    fixed, stat = {}, collections.Counter()
    known = [g for g in (poly(p[6]) for p in P if same[tuple(p[6])] == 1 and is_typ(p[3])) if len(ctree.query(g, predicate='contains')) == 1]
    if known:
        for i, j in zip(*STRtree(known).query(C[todo], predicate='within')): fixed[todo[i]] = (known[j], 0)
    stat['known outline'] = len(fixed); todo = [i for i in todo if i not in fixed]
    keep = {i for i, p in enumerate(recs) if p and is_typ(p[3]) and same[tuple(p[6])] == 1 and poly(p[6]).contains(C[i])}
    lines, foot = [], []
    for l, v in S.items():
        if l in SKIP_LINES or GREENZ.search(l): continue
        for cl, q in v:
            if len(q) > 1: (foot if l == FOOT else lines).append(LineString([(x - OX, y - OY) for x, y in (q + [q[0]] if cl else q)]))
    lines, foot = np.array(lines), np.array(foot); lt, ft = STRtree(lines), STRtree(foot)
    tiles = collections.defaultdict(list)
    for i in todo: tiles[(int(C[i].x // 250), int(C[i].y // 250))].append(i)
    jobs = []
    for (a, b), ids in tiles.items():
        box = shapely.box(a * 250 - 80, b * 250 - 80, a * 250 + 330, b * 250 + 330)
        jobs.append((ids, [C[i] for i in ids], lines[lt.query(box, predicate='intersects')], foot[ft.query(box, predicate='intersects')]))
    jobs.sort(key=lambda j: -len(j[2]))
    with Pool(4) as pool: found = {i: (f, how) for r in pool.imap_unordered(solve, jobs, chunksize=1) for i, f, how in r}
    print('numbers', len(num), 'to fix', len(todo), 'missing', sum(recs[i] is None for i in todo), collections.Counter(h for _, h in found.values()))

    # one outline around several numbers -> cut it
    groups = collections.defaultdict(list)
    for i, (f, _) in found.items(): groups[(round(f.centroid.x), round(f.centroid.y), round(f.area))].append(i)
    for ids in groups.values():
        F, how = found[ids[0]]; ids = sorted(set(ids) | set(ctree.query(F, predicate='contains').tolist()))
        is_area = lambda i: abs(num[i][0] - F.area) <= max(3, 0.03 * F.area)
        if len(ids) > 1:  # an area text beside the plot number
            rest = [i for i in ids if not (is_area(i) and num[i][1] != 'DIMENSION')]
            if rest and len(rest) < len(ids): stat['area text'] += len(ids) - len(rest); ids = rest
        elif is_area(ids[0]) and num[ids[0]][1] != 'DIMENSION': stat['area text'] += 1; continue
        k = len(ids)
        if k == 1:
            if ids[0] not in keep: fixed[ids[0]] = (F, 0); stat[how] += 1
            continue
        cells = None
        if is_typ(F.area) and not any(abs(F.area / k - a) <= 0.05 * a for a in major):  # one standard plot with a stray number in it (block number, note): not a row to cut
            for i in ids:
                if recs[i] is None or not poly(recs[i][6]).contains(C[i]): fixed.setdefault(i, (F, int(k > 1 and recs[i] is None)))
            stat['stray number'] += k; continue
        if any(abs(F.area / k - a) <= 0.12 * a for a in typical):
            cells = equal_lots(F, [C[i] for i in ids]); kind = 'equal lots'
            if cells is None: cells = by_labels(F, [C[i] for i in ids]); kind = 'cut by numbers'
        if cells and all(c.geom_type == 'Polygon' and c.area > MINA for c in cells):
            for i, c in zip(ids, cells):
                if kind == 'equal lots' or i not in keep: fixed.setdefault(i, (c, 0))  # a clean outline is never re-cut
            stat[kind] += k
    # last resort: borrow the shape of the nearest good plot
    tset = set(todo)
    good = [(p[1], p[2], poly(p[6])) for i, p in enumerate(recs) if p and i not in tset and p[3] < 1500] + [(C[i].x, C[i].y, f) for i, (f, a) in fixed.items() if f.area < 1500]
    gt = STRtree([Point(x, y) for x, y, _ in good])
    for i in todo:
        if i in fixed or recs[i] is not None: continue
        if num[i][1] != 'DIMENSION' and any(abs(num[i][0] - good[j][2].area) <= 5 for j in gt.query(C[i].buffer(15))): continue
        j = gt.nearest(C[i]); g = good[j][2]
        if math.dist((C[i].x, C[i].y), (g.centroid.x, g.centroid.y)) > (45 if num[i][1] != 'DIMENSION' else 200): stat['no plot near'] += 1; continue
        fixed[i] = (translate(g, C[i].x - g.centroid.x, C[i].y - g.centroid.y), 1); stat['borrowed shape'] += 1
    moved = added = 0
    for i, (f, approx) in fixed.items():
        f = f.simplify(0.2); q = [int(round(v * 10)) for xy in list(f.exterior.coords)[:-1] for v in xy]; p = recs[i]
        if p is None:
            n, l, x, y = num[i][:4]
            d = next((k for k, g in DIST if g.contains(C[i])), -1)
            P.append([n, round(x, 1), round(y, 1), round(f.area, 1), d, 1 if l == 'DIMENSION' else 0, q] + ([1] if approx else [])); added += 1
        else: p[3], p[6] = round(f.area, 1), q; moved += 1
    print(dict(stat)); print('added', added, 'outline corrected', moved, 'total', len(P))
    with gzip.open(DST, 'wt', encoding='utf-8') as f: json.dump(P, f, ensure_ascii=False, separators=(',', ':'))
