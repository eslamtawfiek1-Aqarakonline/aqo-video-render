"""City blocks from the map's curb lines (pack 'road' lines): every closed area between streets.
Used to draw streets on the ground texture where OpenStreetMap/Overture has nothing (new districts such as Narjis),
and to find large blocks with no plot numbers (service / open land).
Usage: python3 blocks.py city out_blocks.json.gz   -> [[area_m2, n_plot_labels, flat dm ints], ...] (local coords, like plots)"""
import sys, json, gzip, collections
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree
C, OUT = sys.argv[1:3]
L = json.load(gzip.open(f'{C}/lines.json.gz', 'rt'))
P = json.load(gzip.open(f'{C}/plots.json.gz', 'rt'))
dq = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
segs = [LineString(dq(a)) for a in L['road'] if len(a) >= 4]
# tiles of 1.5 km (overlapping 300 m) keep unary_union fast; a face is kept by the tile that holds its centroid
xs = [c for g in segs for c in g.bounds[0::2]]; ys = [c for g in segs for c in g.bounds[1::2]]
x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
tree = STRtree(segs); T = 1500; OV = 300
labels = STRtree([Point(p[1], p[2]) for p in P])
out = []
from shapely.geometry import box
y = y0
while y < y1:
    x = x0
    while x < x1:
        core = box(x, y, x + T, y + T); ext = core.buffer(OV, join_style=2)
        ls = [segs[i] for i in tree.query(ext)]
        if ls:
            u = unary_union([g.buffer(0.15, cap_style=2) for g in ls])  # close hair-line gaps
            for g in getattr(u, 'geoms', [u]):
                for ring in g.interiors:
                    F = Polygon(ring).buffer(0.15, join_style=2)
                    if not (300 < F.area < 400000) or not core.contains(F.centroid): continue
                    mrr = F.minimum_rotated_rectangle.exterior.coords
                    w = min(Point(mrr[0]).distance(Point(mrr[1])), Point(mrr[1]).distance(Point(mrr[2])))
                    if w < 12: continue  # thin strips = road islands / medians, not blocks
                    n = sum(1 for i in labels.query(F) if F.contains(labels.geometries[i]))
                    S = F.simplify(0.3)
                    if S.geom_type != 'Polygon': continue
                    out.append([round(F.area), n, [int(round(v * 10)) for c in list(S.exterior.coords)[:-1] for v in c]])
        x += T
    y += T
print(len(out), collections.Counter(min(b[1], 3) for b in out))
with gzip.open(OUT, 'wt', encoding='utf-8') as f: json.dump(out, f, separators=(',', ':'))
