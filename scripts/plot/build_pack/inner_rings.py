"""Fix plot polygons that came out as a small inner shape (building footprint / setback line) instead of the real plot.

On social-housing blocks (Narjis, Nakheel, Zaytoun...) layer «قطع الاراضي» holds closed footprint rectangles and open U-shaped
setback lines drawn INSIDE every plot (80-105 m² inside a 209 m² plot). The old finder took the smallest face around the label.
Here: leave that layer out, take the face of the remaining plot lines (gap-tolerant if needed) and, when one face holds several
plots (divider lines missing in the DXF), cut it by Voronoi cells of the plot labels (footprint centre when the label sits in one).
A polygon is only replaced by a bigger one, and a split is accepted only when face/k matches a typical plot size of that district.
Usage: python3 inner_rings.py /tmp/w/city.pkl city/plots.json.gz out_plots.json.gz   (run it twice: the 2nd run uses the typical sizes the 1st one produced)
"""
import sys, pickle, re, json, gzip, collections
from shapely.geometry import Point, LineString, Polygon, MultiPoint, box
from shapely.ops import polygonize, unary_union, voronoi_diagram
from shapely.strtree import STRtree
PKL, SRC, DST = sys.argv[1:4]
OX, OY = 565000, 855000
d = pickle.load(open(PKL, 'rb'))  # our own extract of the city DXF, not user data
S = d['segs']; T = d['texts']
LAND = 'قطع الاراضي'
SKIP = {'DIMENSION', 'marking', 'حدود_الحيز_المقترح', 'Defpoints'}
GREENZ = re.compile(r'خضراء|GREEN', re.I)
land = [LineString(p + [p[0]] if cl else p) for cl, p in S[LAND] if len(p) > 1]
rings = [Polygon(p) for cl, p in S[LAND] if cl and len(p) == 4]
geoms = []
for l, v in S.items():
    if l in SKIP or l == LAND or GREENZ.search(l): continue
    for cl, p in v:
        if len(p) > 1: geoms.append(LineString(p + [p[0]] if cl else p))
tree = STRtree(geoms); ltree = STRtree(land); rtree = STRtree(rings)
BL = re.compile(r'Height|Levels|STALBL|المساحات|Point_ID|كهرباء|green|Elev|level|مناسيب', re.I)
lab = [t for t in T if re.fullmatch(r'\d{1,4}', t[1].strip()) and not BL.search(t[0]) and (t[4] == 0 or t[4] <= 12)]
labpts = [Point(t[2], t[3]) for t in lab]
labtree = STRtree(labpts)
near = [i for i, p in enumerate(labpts) if len(ltree.query(p.buffer(12))) and any(g.distance(p) < 12 for g in (land[j] for j in ltree.query(p.buffer(12))))]

def face(x, y, r=70, tol=0.0):
    pt = Point(x, y); idx = tree.query(box(x - r, y - r, x + r, y + r))
    ls = [geoms[i] for i in idx]
    if not ls: return None
    if tol:
        u = unary_union([g.buffer(tol, cap_style=2) for g in ls])
        cands = [c.buffer(tol, join_style=2) for c in (Polygon(ri) for g in getattr(u, 'geoms', [u]) for ri in g.interiors) if c.contains(pt)]
    else:
        cands = [P for P in polygonize(unary_union(ls)) if P.contains(pt)]
    best = None
    for P in cands:
        if 60 < P.area < 6000 and (best is None or P.area < best.area): best = P
    return best

def work(i):
    t = lab[i]; F = face(t[2], t[3], tol=0.3) or face(t[2], t[3]) or face(t[2], t[3], tol=1.0)  # 0.3 m gap tolerance first: plain faces leak through tiny gaps
    return i, F

if __name__ == '__main__':
    from multiprocessing import Pool
    with Pool(4) as p: res = p.map(work, near, chunksize=100)
    groups = collections.defaultdict(list)
    for i, F in res:
        if F is not None: groups[F.wkb_hex[:300] + str(round(F.area, 1))].append((i, F))
    P = json.load(gzip.open(SRC, 'rt', encoding='utf-8'))
    unq = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
    pq = lambda pts: [int(round(v * 10)) for x, y in pts for v in (x - OX, y - OY)]  # faces come in EPSG metres -> pack local
    pql = lambda pts: [int(round(v * 10)) for x, y in pts for v in (x, y)]  # already local (pack polygons)
    byk = {(p[0], p[1], p[2]): p for p in P}
    # typical plot sizes per district = areas many single-label faces share
    sing = collections.defaultdict(collections.Counter)
    for g in groups.values():
        if len(g) == 1:
            t = lab[g[0][0]]; p = byk.get((int(t[1]), round(t[2] - OX, 1), round(t[3] - OY, 1)))
            if p: sing[p[4]][round(g[0][1].area)] += 1
    refs = {dd: [a for a, c in cnt.items() if c >= 25] for dd, cnt in sing.items()}
    patched = 0; areas = collections.Counter(); rej = 0
    for g in groups.values():
        F = g[0][1]; k = len(g)
        ps = [byk.get((int(lab[i][1]), round(lab[i][2] - OX, 1), round(lab[i][3] - OY, 1))) for i, _ in g]
        if any(p is None for p in ps) or k > 8: continue
        if k == 1: cells = [F]
        else:
            if not any(abs(F.area / k - a) <= 0.25 * a for a in refs.get(ps[0][4], [])): rej += 1; continue
            pts = []
            for i, _ in g:
                pt = labpts[i]; r = [rings[j] for j in rtree.query(pt) if rings[j].contains(pt)]
                pts.append(r[0].centroid if r else pt)
            if len({(round(p.x, 1), round(p.y, 1)) for p in pts}) < k: rej += 1; continue
            vor = voronoi_diagram(MultiPoint(pts), envelope=F.buffer(5))
            cells = []
            for pt in pts:
                cell = next((v for v in vor.geoms if v.contains(pt)), None)
                c = None if cell is None else cell.intersection(F)
                if c is not None and not c.is_empty and c.geom_type != 'Polygon': c = max(c.geoms, key=lambda x: x.area)
                cells.append(c)
        for p, c in zip(ps, cells):
            if c is None or c.is_empty or not 60 < c.area < 6000: continue
            isref = lambda a: any(abs(a - r) <= 0.1 * r for r in refs.get(p[4], []))
            # never replace by a smaller polygon (that is the footprint again), unless the old one is no typical plot size and the new one is
            if c.area <= p[3] + 1 and not (isref(c.area) and not isref(p[3])): continue
            c = c.simplify(0.2)
            p[3] = round(c.area, 1); p[6] = pq(list(c.exterior.coords)[:-1]); patched += 1; areas[round(c.area)] += 1
    # second pass (whole pack): a polygon shared by several labels = divider lines missing in the DXF -> Voronoi by labels
    grp = collections.defaultdict(list)
    for p in P: grp[tuple(p[6])].append(p)
    sing2 = collections.defaultdict(collections.Counter)
    for g in grp.values():
        if len(g) == 1: sing2[g[0][4]][round(g[0][3])] += 1
    refs2 = {dd: [a for a, c in cnt.items() if c >= 25] for dd, cnt in sing2.items()}
    k2 = 0
    for key, g in grp.items():
        if not 2 <= len(g) <= 8 or len({(p[1], p[2]) for p in g}) < len(g): continue
        if not any(abs(g[0][3] / len(g) - a) <= 0.25 * a for a in refs2.get(g[0][4], [])): continue
        F = Polygon(unq(key))
        if not F.is_valid: F = F.buffer(0)
        if F.is_empty or F.geom_type != 'Polygon': continue
        vor = voronoi_diagram(MultiPoint([Point(p[1], p[2]) for p in g]), envelope=F.buffer(5))
        cells = []
        for p in g:
            cell = next((v for v in vor.geoms if v.contains(Point(p[1], p[2]))), None)
            c = None if cell is None else cell.intersection(F)
            if c is not None and not c.is_empty and c.geom_type != 'Polygon': c = max(c.geoms, key=lambda x: x.area)
            cells.append(c)
        if any(c is None or c.is_empty or c.area < 60 for c in cells): continue
        for p, c in zip(g, cells):
            c = c.simplify(0.2); p[3] = round(c.area, 1); p[6] = pql(list(c.exterior.coords)[:-1])
        k2 += len(g)
    print('split by labels (pack-wide)', k2)
    print('labels near footprint lines', len(near), 'faces', len(groups), 'patched', patched, 'rejected splits', rej)
    print(areas.most_common(12))
    with gzip.open(DST, 'wt', encoding='utf-8') as f: json.dump(P, f, ensure_ascii=False, separators=(',', ':'))
