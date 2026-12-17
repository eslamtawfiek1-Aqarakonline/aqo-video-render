import pickle,collections,random,re,time
from shapely.geometry import Point,LineString,box
from shapely.ops import polygonize,unary_union
from shapely.strtree import STRtree
d=pickle.load(open('/tmp/w/city.pkl','rb'));S=d['segs'];T=d['texts']
SKIP={'DIMENSION','marking','حدود_الحيز_المقترح','Defpoints'}
geoms=[];lays=[]
for l,v in S.items():
  if l in SKIP: continue
  for cl,p in v:
    if len(p)>1:
      pts=p+[p[0]] if cl else p
      geoms.append(LineString(pts));lays.append(l)
tree=STRtree(geoms)
def plot_poly(x,y,r=70,layers=None):
  pt=Point(x,y);idx=tree.query(box(x-r,y-r,x+r,y+r))
  ls=[geoms[i] for i in idx if layers is None or lays[i] in layers]
  if not ls: return None,None
  best=None
  for P in polygonize(unary_union(ls)):
    if P.contains(pt) and 60<P.area<30000 and (best is None or P.area<best.area): best=P
  used=collections.Counter(lays[i] for i in idx if best is not None and geoms[i].distance(best.exterior)<0.3 and geoms[i].length>1)
  return best,used

# v2 (Dec 2026): many plots were missing or cut. Two causes on the city map:
#  - tiny gaps where a plot line stops short of the curb (polygonize needs exact contact) -> close gaps up to ~2 m
#  - green-zone outlines drawn across plots -> ignore those layers when finding a plot
GREENZ = re.compile(r'خضراء|GREEN', re.I)
from shapely.geometry import Polygon
def plot_poly_v2(x, y, r=70, tol=1.0):
  pt = Point(x, y); idx = tree.query(box(x - r, y - r, x + r, y + r))
  ls = [geoms[i] for i in idx if not GREENZ.search(lays[i])]
  if not ls: return None
  u = unary_union([g.buffer(tol, cap_style=2) for g in ls]); best = None
  for g in getattr(u, 'geoms', [u]):
    for ring in g.interiors:
      P = Polygon(ring)
      if P.contains(pt):
        P = P.buffer(tol, join_style=2)
        if 60 < P.area < 30000 and (best is None or P.area < best.area): best = P
  return best
