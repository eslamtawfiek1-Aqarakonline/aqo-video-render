#!/usr/bin/env python3
"""Every industrial zone and every plot number of the map, not a list made by hand: a number asked for in a zone gives land of that zone, one plot
only, or a clear question, never the same number of another zone.
   check_zones.py [n]    n = plots of every zone that also go through site.py (default 2)"""
import collections, json, math, os, random, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import zones as ZN
Z = ZN.load(); N = int(sys.argv[1]) if len(sys.argv) > 1 else 2; bad, done = [], 0
def ok(c, m):
    global done; done += 1
    if not c: bad.append(m)
WORDS = {'1': ['الأولى', 'الاولي', 'المنطقة الصناعية الأولى'], '2': ['التانية', 'الثانيه'], '3': ['الثالثة', 'التالته'], '4': ['الرابعة', 'المنطقه الصناعيه الرابعه'], '5': ['الخامسة', 'خامسه'],
         '6': ['السادسة', 'السادسه', 'المنطقة الصناعية السادسة، مدينة السادات', 'الصناعية 6', '٦', 'المنطقة السادسه الصناعيه', 'المنطقة رقم 6'], '7': ['السابعة', 'المنطقة 7'], '8': ['الثامنة', 'التامنه'], 'warehouses': ['منطقة المخازن', 'المخازن']}
for z, W in WORDS.items():
    for w in W: ok(ZN.zone_of(w) == z, f'«{w}» read as {ZN.zone_of(w)}, not {z}')
for w in ('المنطقة الصناعية', 'مدينة السادات', 'السادسة عشر', 'طريق السادات كم 6', 'المنطقة الصناعية الجديدة', '', 'المرحلة الثانية', 'الأولى والثانية'): ok(ZN.zone_of(w) is None, f'«{w}» read as {ZN.zone_of(w)}')
ok(set(Z) == set(WORDS), 'a zone is missing'); one = ask = 0
for z, v in Z.items():
    rows = collections.defaultdict(list)
    for r in v['plots']: rows[r[0]].append(r)
    for n, R in rows.items():
        try: r, _ = ZN.find(Z, WORDS[z][0], n); ok(r in R and len(R) == 1, f'{z}/{n}: land of another zone, or chosen among {len(R)} without asking'); one += 1
        except LookupError as e: ok(len(R) > 1 or not R[0][5], f'{z}/{n}: {e}'); ask += 1
        for r in R:  # the area settles a number the drawing writes on several shapes; a pin near it too
            if r[5] and all(abs(q[3] - r[3]) > .25 * r[3] for q in R if q is not r): ok(ZN.find(Z, WORDS[z][0], n, r[3])[0] is r, f'{z}/{n}: the area does not choose it')
            if r[5] and r[3]: ok(ZN.find(Z, WORDS[z][0], n, None, (r[1], r[2]))[0] is r, f'{z}/{n}: the pin does not choose it')
        if sum(n in {q[0] for q in w['plots']} for w in Z.values()) > 1:
            try: ZN.find(Z, 'المنطقة الصناعية', n); ok(False, f'{n}: taken from one of several zones without asking')
            except LookupError as e: ok('أكتر من منطقة' in str(e), str(e))
    try: ZN.find(Z, WORDS[z][0], 9999); ok(False, f'{z}: a number that is not there was found')
    except LookupError: ok(True, '')
# every form in which Google Maps gives a place reads as the same point; words without a place give nothing
AT = (30.376432, 30.555957)
for t in ('30.376432, 30.555957', '30.376432,30.555957', '٣٠٫٣٧٦٤٣٢، ٣٠٫٥٥٥٩٥٧', 'https://www.google.com/maps/search/30.376432,+30.555957?entry=tts', 'https://www.google.com/maps/search/30.376432,%2B30.555957', 'https://maps.google.com/?q=30.376432%2C30.555957',
          'https://www.google.com/maps/place/X/@30.39,30.51,17z/data=!3m1!4b1!4m4!3m3!8m2!3d30.376432!4d30.555957', 'https://www.google.com/maps/@30.376432,30.555957,17z', """30°22'35.2"N 30°33'21.4"E""", 'https://consent.google.com/m?continue=https://www.google.com/maps/search/30.376432%2C%2B30.555957'):
    c = ZN.coords(t); ok(c and abs(c[0] - AT[0]) < 2e-5 and abs(c[1] - AT[1]) < 2e-5, f'«{t}» read as {c}')
for t in ('مدخل المنطقة', 'https://maps.app.goo.gl/abc', '200', ''): ok(ZN.coords(t) is None, f'«{t}» read as a place')
# zones whose numbers run without a hole on the drawing must stay whole
for z, a, b in (('6', 1, 302), ('7', 7001, 7224), ('8', 1, 1075)): L = sorted(r[0] for r in Z[z]['plots']); ok(L == list(range(a, b + 1)), f'zone {z}: numbers missing or twice')
random.seed(6); jobs = [(z, random.choice([r for r in v['plots'] if r[5] and not r[4] and sum(q[0] == r[0] for q in v['plots']) == 1 and r[3] > 300])) for z, v in Z.items() for _ in range(N)]
def site(j):
    z, r = j
    with tempfile.TemporaryDirectory() as d:
        json.dump({'type': 'factory', 'place': WORDS[z][0], 'location': {'plot': str(r[0])}}, open(f'{d}/p.json', 'w')); o = subprocess.run([sys.executable, 'scripts/industrial/site.py', f'{d}/p.json', '--out', d, '--quick'], capture_output=True, text=True)
        if o.returncode: return j, (o.stdout or o.stderr).strip()[-300:]
        x, y = json.load(open(f'{d}/src/auto/plot.json'))['meta']['epsg22992']; f = json.loads(o.stdout.strip().splitlines()[-1]); return j, '' if math.hypot(x - 565000 - r[1], y - 855000 - r[2]) < 250 and abs(f['area_map'] - r[3]) < .03 * r[3] + 5 else f'other land: {x - 565000:.0f},{y - 855000:.0f} {f["area_map"]}', bool(f.get('way'))
def start(j):  # a start of the way in, 60 m beside where a street may be: either the way is drawn from it, or the person is told why not
    z, r = j; a = random.Random(r[0]).random() * 2 * math.pi; at = [r[1] + 600 * math.cos(a), r[2] + 600 * math.sin(a)]
    with tempfile.TemporaryDirectory() as d:
        json.dump({'type': 'factory', 'place': WORDS[z][0], 'location': {'plot': str(r[0]), 'route_from': at}}, open(f'{d}/p.json', 'w')); o = subprocess.run([sys.executable, 'scripts/industrial/site.py', f'{d}/p.json', '--out', d, '--quick'], capture_output=True, text=True)
        if o.returncode: return j, (o.stdout or o.stderr).strip()[-300:]
        I = json.load(open(f'{d}/src/auto/plot.json'))['meta']['industrial']; w = I['way']; return j, '' if bool(w and w['named']) != bool(I['route_note']) else f'way {w}, note «{I["route_note"]}»'
ways = collections.Counter()
with ThreadPoolExecutor(4) as ex:
    S = ex.map(start, jobs)
    for o in ex.map(site, jobs): ok(not o[1], f'{o[0][0]}/{o[0][1][0]} site.py: {o[1]}'); ways[o[0][0], len(o) > 2 and o[2]] += 1
    for o in S: ok(not o[1], f'{o[0][0]}/{o[0][1][0]} start of the way: {o[1]}')
print(f'{len(Z)} zones, {one} numbers with one plot, {ask} that need a question (written on several shapes, or not closed on the map); {len(jobs)} went through site.py; way in: {dict(ways)}')
print(f'{done} checks, {len(bad)} wrong'); [print(' ', b) for b in bad[:25]]; sys.exit(bool(bad))
