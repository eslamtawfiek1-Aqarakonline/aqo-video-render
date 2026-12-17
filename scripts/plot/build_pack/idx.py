import sys;sys.path.insert(0,'/tmp/w')
import pickle,re,math,json
from multiprocessing import Pool
from shapely.geometry import Point,Polygon
from shapely.ops import polygonize,unary_union
from dec import dec
import poly
T=poly.T;S=poly.S
BL=re.compile(r'Height|Levels|STALBL|المساحات|Point_ID|كهرباء|green|Elev|level|مناسيب',re.I)
lab=[t for t in T if re.fullmatch(r'\d{1,4}',t[1].strip()) and not BL.search(t[0]) and (t[4]==0 or t[4]<=12)]
# districts
L='حدود_الحيز_المقترح'
from shapely.geometry import LineString
lines=[LineString(p+([p[0]] if cl else [])) for cl,p in S[L] if len(p)>1]
dpolys=[P for P in polygonize(unary_union(lines)) if P.area>2e5]
dnames=[(dec(t[1]).replace('ألأ','الأ'),Point(t[2],t[3])) for t in T if t[0]==L and not t[1].startswith('DIM')]
def edges(P):
  c=list(P.exterior.coords)[:-1];return [(c[i],c[(i+1)%len(c)]) for i in range(len(c))]
def work(t):
  x,y=t[2],t[3];P,u=poly.plot_poly(x,y)
  # fall back to the gap-tolerant finder only when the plain one fails or the plot is cut by a green-zone outline
  if P is None or any(poly.GREENZ.search(l) for l in (u or {})):
    P2=poly.plot_poly_v2(x,y)
    if P2 is not None: P=P2
  if P is None: return None
  P=P.simplify(0.2)
  if P.geom_type!='Polygon':
    ps=[g for g in getattr(P,'geoms',[]) if g.geom_type=='Polygon']
    if not ps: return None
    P=max(ps,key=lambda g:g.area)
  a=P.area;n=int(t[1])
  if abs(n-a)<=max(3,0.03*a): return None
  return {'n':n,'l':t[0],'x':x,'y':y,'a':round(a,1),'p':[[round(px,2),round(py,2)] for px,py in list(P.exterior.coords)[:-1]]}
if __name__=='__main__':
  with Pool(4) as pool: res=pool.map(work,lab,chunksize=200)
  out=[r for r in res if r]
  for r in out:
    pt=Point(r['x'],r['y']);r['d']=None
    for i,P in enumerate(dpolys):
      if P.contains(pt):
        nm=[n for n,q in dnames if P.contains(q)];r['d']=i;break
  dist=[{'i':i,'name':([n for n,q in dnames if P.contains(q)] or [None])[0],'p':[[round(a,1),round(b,1)] for a,b in P.exterior.simplify(2).coords]} for i,P in enumerate(dpolys)]
  json.dump({'plots':out,'districts':dist},open('/tmp/w/plots.json','w'),ensure_ascii=False)
  print(len(lab),len(out))
