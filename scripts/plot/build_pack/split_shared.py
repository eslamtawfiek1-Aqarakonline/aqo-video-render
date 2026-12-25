#!/usr/bin/env python3
"""An outline that holds two or more numbers belongs to several plots (their dividing line is missing on the map), so a plot was
drawn double its size beside its true written area (560 النرجس 7: 232 m² drawn as 418). Each such plot gets only its own part:
what is left after its neighbours' own outlines, else the part nearer to its number than to the others. A part is taken only when
its size fits the plot's area. Run after relabel.py, from the repo root:  python3 scripts/plot/build_pack/split_shared.py [--write]"""
import gzip, json, math, sys
from collections import Counter
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union, voronoi_diagram
from shapely.geometry import MultiPoint
from shapely.strtree import STRtree
F = 'city/plots.json.gz'
plots = json.load(gzip.open(F, 'rt', encoding='utf-8'))
poly = [Polygon([(p[6][i] / 10, p[6][i + 1] / 10) for i in range(0, len(p[6]), 2)]).buffer(0) for p in plots]
pts = [Point(p[1], p[2]) for p in plots]; tree = STRtree(pts)
holds = lambda i: [int(k) for k in tree.query(poly[i], predicate='contains')]
house = lambda i: 60 <= plots[i][3] <= 1500
wrong = [i for i in range(len(plots)) if house(i) and plots[i][4] != 17 and poly[i].area > 1.15 * plots[i][3] and len(holds(i)) > 1]


def biggest(g):
    parts = [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon']
    return max(parts, key=lambda q: q.area, default=None)


def usual(i):
    """the size most plots around it share"""
    c = Counter(round(plots[k][3]) for k in tree.query(pts[i].buffer(250)) if house(k)); return c.most_common(1)[0][0]


def fits(g, i): return g is not None and g.contains(pts[i]) and any(abs(g.area - a) <= .1 * a for a in (plots[i][3], usual(i)))


def slide(i, others):
    """a cut parallel to the outline's own sides, moved until the plot's side has exactly the plot's area"""
    R = list(poly[i].minimum_rotated_rectangle.exterior.coords); best = None
    for (ax, ay), (bx, by) in zip(R[:4], R[1:]):
        ll = math.hypot(bx - ax, by - ay); u = ((bx - ax) / ll, (by - ay) / ll); at = lambda p: p.x * u[0] + p.y * u[1]
        gap = min(at(pts[k]) for k in others) - at(pts[i])
        if gap > 4 and (best is None or gap > best[0]): best = (gap, u, at(Point(ax, ay)), at(Point(bx, by)))
    if best is None: return None
    _, u, lo, hi = best; w = 500
    def side(t):  # everything of the outline before the line at t
        c = poly[i].centroid; o = t - (c.x * u[0] + c.y * u[1]); x, y = c.x + u[0] * o, c.y + u[1] * o
        return biggest(poly[i].intersection(Polygon([(x - u[1] * w, y + u[0] * w), (x + u[1] * w, y - u[0] * w), (x + u[1] * w - u[0] * w, y - u[0] * w - u[1] * w), (x - u[1] * w - u[0] * w, y + u[0] * w - u[1] * w)])))
    for _ in range(40):
        mid = (lo + hi) / 2; g = side(mid)
        if g is not None and g.area > plots[i][3]: hi = mid
        else: lo = mid
    g = side(hi); return None if g is None or any(g.contains(pts[k]) for k in others) else g


done, left = Counter(), []
new = {}
for i in wrong:
    others = [k for k in holds(i) if k != i]
    own = [k for k in others if poly[k].area < .8 * poly[i].area and not poly[k].contains(pts[i])]
    a = biggest(poly[i].difference(unary_union([poly[k].buffer(.05) for k in own])).buffer(-.3).buffer(.3, join_style=2)) if own else None
    v = None
    if not fits(a, i):
        cells = voronoi_diagram(MultiPoint([pts[k] for k in [i, *others]]), envelope=poly[i].buffer(50))
        cell = next((c for c in cells.geoms if c.contains(pts[i])), None)
        v = biggest(poly[i].intersection(cell)) if cell is not None else None
    c = None if fits(a, i) or fits(v, i) else slide(i, others)
    g = a if fits(a, i) else v if fits(v, i) else c if fits(c, i) else None
    if g is None: left.append((plots[i][0], plots[i][4], round(plots[i][3]), round(poly[i].area))); continue
    done[(plots[i][4], 'neighbour' if g is a else 'middle' if g is v else 'area')] += 1; new[i] = g.simplify(.25)
for i, g in new.items():
    q = list(g.exterior.coords)[:-1]
    plots[i][6] = [round(v * 10) for xy in q for v in xy]; plots[i][3] = round(g.area, 1)
print('shared outlines:', len(wrong), 'split:', sum(done.values()), dict(done)); print('left as they are:', len(left), left[:30])
if '--write' in sys.argv:
    with open(F, 'wb') as fh, gzip.GzipFile(fileobj=fh, mode='wb', compresslevel=9, mtime=0) as z:
        z.write(json.dumps(plots, ensure_ascii=False, separators=(',', ':')).encode())
