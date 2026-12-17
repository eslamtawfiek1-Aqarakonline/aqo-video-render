"""Build the factory's reference map of Sadat City as DXF (real EPSG:22992 coordinates, overlays the master DXF).

Layers: background linework (parcels, roads, greens, buildings), districts + names, official mujawaras + numbers,
every plot polygon + its number (+ area on its own layer), services, industrial zone names.
Usage: python3 reference_map.py <city_dir> <out.dxf> [master_city.pkl for industrial labels]
"""
import sys, json, gzip, os, re, pickle  # pickle: our own master-DXF text extract (build_pack/ex.py output), never user data
import ezdxf
from ezdxf.enums import TextEntityAlignment

C, OUT = sys.argv[1], sys.argv[2]
OX, OY = 565000, 855000
def load(k):
    with gzip.open(f'{C}/{k}.json.gz', 'rt', encoding='utf-8') as f: return json.load(f)
def dq(a): return [(a[i] / 10 + OX, a[i + 1] / 10 + OY) for i in range(0, len(a), 2)]

DIST_NAMES = {0: 'الاشجار', 1: 'الروضة', 2: 'البنفسج', 4: 'الريحان', 5: 'الزهور', 6: 'الفردوس', 7: 'الكوثر', 8: 'النخيل',
              9: 'النرجس', 10: 'النور', 11: 'الورود', 12: 'الياسمين', 13: 'الياقوت', 14: 'الزيتون'}

doc = ezdxf.new('R2010', setup=True)
doc.header['$INSUNITS'] = 6  # metres
doc.styles.new('AR', dxfattribs={'font': 'arial.ttf'})
L = [('00_تقسيم_خلفية', 8), ('01_طرق', 251), ('02_مناطق_خضراء', 3), ('03_مباني', 9),
     ('10_حدود_الأحياء', 1), ('11_أسماء_الأحياء', 1), ('20_حدود_المجاورات', 6), ('21_أرقام_المجاورات', 6),
     ('30_القطع', 5), ('31_أرقام_القطع', 5), ('32_مساحات_القطع', 8), ('40_الخدمات', 30), ('41_أسماء_الخدمات', 30),
     ('50_المناطق_الصناعية', 40)]
for name, col in L: doc.layers.add(name, color=col)
msp = doc.modelspace()
def text(s, x, y, h, layer, rot=0):
    t = msp.add_text(s, height=h, rotation=rot, dxfattribs={'layer': layer, 'style': 'AR'})
    t.set_placement((x, y), align=TextEntityAlignment.MIDDLE_CENTER)
def centroid(P):
    a = cx = cy = 0
    for i in range(len(P)):
        x0, y0 = P[i]; x1, y1 = P[(i + 1) % len(P)]; c = x0 * y1 - x1 * y0
        a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    if abs(a) < 1e-9: return sum(p[0] for p in P) / len(P), sum(p[1] for p in P) / len(P)
    return cx / (3 * a), cy / (3 * a)

# background linework
lines = load('lines')
for k, layer in (('parcel', '00_تقسيم_خلفية'), ('road', '01_طرق'), ('green', '02_مناطق_خضراء'), ('bld', '03_مباني')):
    for a in lines[k]:
        P = dq(a)
        if len(P) >= 2: msp.add_lwpolyline(P, dxfattribs={'layer': layer})

# districts
for d in load('districts'):
    P = dq(d['p']); msp.add_lwpolyline(P, close=True, dxfattribs={'layer': '10_حدود_الأحياء', 'const_width': 4})
    if d['i'] in DIST_NAMES:
        x, y = centroid(P); text('حي ' + DIST_NAMES[d['i']], x, y, 90, '11_أسماء_الأحياء')

# mujawaras
if os.path.exists(f'{C}/mujawaras.json.gz'):
    for m in load('mujawaras'):
        P = dq(m['p']); msp.add_lwpolyline(P, close=True, dxfattribs={'layer': '20_حدود_المجاورات', 'const_width': 2})
        x, y = centroid(P); text(f"{m['district']} - المجاورة {m['muj']}", x, y, 30, '21_أرقام_المجاورات')

# plots
n_pl = 0
for p in load('plots'):
    n, x, y, area, _, _, q = p
    if not (60 <= area <= 30000): continue
    msp.add_lwpolyline(dq(q), close=True, dxfattribs={'layer': '30_القطع'})
    P = dq(q); cx, cy = centroid(P[:-1] if P[0] == P[-1] else P)  # write the number in the middle of the plot
    text(str(n), cx, cy + 1.2, 2.5, '31_أرقام_القطع')
    text(f'{area:.0f} m2', cx, cy - 2.0, 1.4, '32_مساحات_القطع')
    n_pl += 1

# services (map labels + Overture names + hand-placed from mujawara maps)
svc = load('services')
if os.path.exists(f'{C}/services_extra.json'): svc += json.load(open(f'{C}/services_extra.json', encoding='utf-8'))
for s in svc:
    x, y = s['x'] + OX, s['y'] + OY
    msp.add_circle((x, y), 6, dxfattribs={'layer': '40_الخدمات'})
    text(s['name'], x, y + 10, 5, '41_أسماء_الخدمات')

# industrial zone names from the master DXF text
if len(sys.argv) > 3 and os.path.exists(sys.argv[3]):
    sys.path.insert(0, os.path.dirname(sys.argv[3]))
    import dec
    seen = set()
    for l, t, x, y, h in pickle.load(open(sys.argv[3], 'rb'))['texts']:
        s = dec.dec(t)
        if re.search(r'الصناعية|صناعي|المنطقة التكنولوجية|مدينة النسيج|مخازن|الحرفيين', s) and h >= 18 and (s, round(x, -1), round(y, -1)) not in seen:
            seen.add((s, round(x, -1), round(y, -1))); text(s, x, y, max(h, 30), '50_المناطق_الصناعية')

doc.saveas(OUT)
print('plots', n_pl, 'services', len(svc), 'entities', len(msp))
