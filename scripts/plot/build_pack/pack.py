import sys;sys.path.insert(0,'/tmp/w')
import pickle,json,gzip,re,math
from dec import dec
import pyarrow.parquet as pq, shapely.wkb as wkb
from shapely.ops import transform as stf
from pyproj import Transformer
c=pickle.load(open('/tmp/w/city.pkl','rb'));S=c['segs']
OX,OY=565000,855000
def q(p): return [v for x,y in p for v in (round((x-OX)*10),round((y-OY)*10))]
SKIP=re.compile(r'hatch|^TEXT$|STAIR|DOOR|BATH|^tree$|DIM|model|نموذج|parking|Defpoints|DIMENSION|marking|حدود_الحيز',re.I)
ROAD={'asphalt','ROADS','الطرق_المقترحة','حد الاسفلت','C-ROAD-LINE','جزر_الطرق','رصيف','الارصفة','ارصفة','side walks','pro -land edge','Middle Median','AH-ISL'}
GREEN={'GREEN','green area','مناطق_خضراء_ومفتوحة_مقترحة','جرين','$0$green area','green m','AH-GREEN','ah-gr'}
BLD={'المبانى_السكنية','المبانى_غير_السكنية','BULDING'}
L={'parcel':[],'road':[],'green':[],'bld':[]}
for l,v in S.items():
  if SKIP.search(l): continue
  k='road' if l in ROAD else 'green' if l in GREEN else 'bld' if l in BLD else 'parcel'
  for cl,p in v:
    if len(p)<2: continue
    if k in('green','bld') and not cl: k2='parcel'
    else: k2=k
    if k2 in('green','bld'): 
      # area filter
      a=0.5*abs(sum(p[i][0]*p[i-1][1]-p[i-1][0]*p[i][1] for i in range(len(p))))
      if a<30: continue
    L[k2].append(q(p+([p[0]] if cl and k2=='parcel' else [])))
print({k:len(v) for k,v in L.items()})
# services from DXF text
K=[('school','🏫',r'مدرس|معهد'),('uni','🎓',r'جامع[ةه]'),('mosque','🕌',r'مسجد|جامع(?!ة)'),('nursery','🧸',r'حضان'),('health','🏥',r'مستشف|صح[يى]|طبي|اسعاف|إسعاف'),('club','⚽',r'نادي|نادى|شباب|ملعب|رياض[يى]'),('green','🌳',r'حديق|خضراء|خضراع|منتزه'),('market','🛒',r'سوق|تجار|مول$|^مول'),('police','🚓',r'شرطة'),('services','🏛️',r'خدمات|بريد|بنك')]
def cat(s):
  for k,i,r in K:
    if re.search(r,s): return k,i
  return None
svc=[]
for l,t,x,y,h in c['texts']:
  if t.startswith('DIM'): continue
  s=dec(t).strip()
  if len(s)>40 or len(s)<3: continue
  cc=cat(s)
  if cc: svc.append({'k':cc[0],'i':cc[1],'name':s,'x':round(x-OX,1),'y':round(y-OY,1),'src':'map'})
T=Transformer.from_crs(4326,22992,always_xy=True)
loc=lambda g: stf(lambda x,y,z=None:(lambda a,b:(a-OX,b-OY))(*T.transform(x,y)),g)
for r in pq.read_table('/tmp/ov/place.parquet').to_pylist():
  nm=(r['names'] or {}).get('primary') or ''
  cc=cat(nm) or (('school','🏫') if re.search(r'school|academy',nm,re.I) else ('uni','🎓') if re.search(r'universit|faculty|college',nm,re.I) else ('health','🏥') if re.search(r'hospital|clinic|medical',nm,re.I) else ('mosque','🕌') if re.search(r'mosque|masjid',nm,re.I) else ('nursery','🧸') if re.search(r'nursery|kindergarten|kg',nm,re.I) else ('club','⚽') if re.search(r'club|sport|gym',nm,re.I) else ('market','🛒') if re.search(r'mall|market|hyper|carrefour',nm,re.I) else None)
  if not cc: continue
  g=loc(wkb.loads(r['geometry'])).centroid
  svc.append({'k':cc[0],'i':cc[1],'name':nm.strip()[:40],'x':round(g.x,1),'y':round(g.y,1),'src':'osm'})
print('svc',len(svc))
bl=[]
import hashlib
H=lambda s:int(hashlib.md5(str(s).encode()).hexdigest()[:8],16)/2**32
for r in pq.read_table('/tmp/ov/building.parquet').to_pylist():
  g=loc(wkb.loads(r['geometry']))
  if g.geom_type=='MultiPolygon': g=max(g.geoms,key=lambda p:p.area)
  if g.geom_type!='Polygon' or g.area<40: continue
  g=g.simplify(0.5);h=H(r['id'])
  fl=r.get('num_floors') or (3+int(h*3) if g.area<1500 else 2+int(h*2))
  bl.append({'p':q([(x+OX,y+OY) for x,y in list(g.exterior.coords)[:-1]]),'h':round(fl*3.2+0.8,1),'c':round(H(r['id']+'c'),3)})
gr=[];
for r in pq.read_table('/tmp/ov/land_use.parquet').to_pylist():
  if r['class'] not in('park','garden','grass','orchard','playground','pitch','stadium'): continue
  g=loc(wkb.loads(r['geometry']))
  if g.geom_type=='MultiPolygon': g=max(g.geoms,key=lambda p:p.area)
  if g.geom_type!='Polygon': continue
  gr.append(q([(x+OX,y+OY) for x,y in g.exterior.coords]))
WD={'motorway':24,'trunk':22,'primary':20,'secondary':16,'tertiary':12,'residential':9,'service':6,'unclassified':8,'living_street':7}
rd=[]
for r in pq.read_table('/tmp/ov/segment.parquet').to_pylist():
  if r['class'] not in WD: continue
  g=loc(wkb.loads(r['geometry']))
  if g.geom_type!='LineString': continue
  rd.append({'w':WD[r['class']],'p':q([(x+OX,y+OY) for x,y in g.coords])})
pl=json.load(open('/tmp/w/plots.json'))
plots=[[p['n'],round(p['x']-OX,1),round(p['y']-OY,1),p['a'],p['d'] if p['d'] is not None else -1,1 if p['l']=='DIMENSION' else 0,q(p['p'])] for p in pl['plots']]
dist=[{'i':d['i'],'p':q(d['p'])} for d in pl['districts']]
out={'origin':[OX,OY],'scale':0.1,'lines':L,'services':svc,'obld':bl,'ogreen':gr,'oroads':rd,'plots':plots,'districts':dist}
import os;os.makedirs('/tmp/w/city',exist_ok=True)
for k in ['lines','services','obld','ogreen','oroads','plots','districts']:
  with gzip.open(f'/tmp/w/city/{k}.json.gz','wt',encoding='utf-8') as f: json.dump(out[k],f,ensure_ascii=False,separators=(',',':'))
print(len(bl),len(gr),len(rd),len(plots))
