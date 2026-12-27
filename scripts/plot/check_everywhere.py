#!/usr/bin/env python3
"""A fix is for every plot, never for the plot that showed the error. This takes plots from every mujawara and district of the
city pack (not a hand-made list), gives each the request texts that once went wrong, and checks the result on the map.
Every fix made since the first video has its line here: add one with every new fix.
  python3 scripts/plot/check_everywhere.py [part/parts] [folder]     about 4 minutes for all, or 1/3, 2/3, 3/3 one after the other
  with a folder the plots are kept there, for: node scripts/check-duration.mjs folder and node scripts/check-engine.mjs folder"""
import gzip, json, math, os, random, re, shutil, subprocess, sys, tempfile, zlib
from concurrent.futures import ThreadPoolExecutor
rd = lambda k: json.load(gzip.open(f'city/{k}.json.gz', 'rt', encoding='utf-8'))
dq = lambda a: [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
def pip(x, y, P):
    c = False; j = len(P) - 1
    for i in range(len(P)):
        (ax, ay), (bx, by) = P[i], P[j]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: c = not c
        j = i
    return c
def dist(x, y, P):
    def seg(a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]; t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy or 1)))
        return math.hypot(a[0] + t * dx - x, a[1] + t * dy - y)
    return min(seg(P[i - 1], P[i]) for i in range(len(P)))

sys.path.insert(0, 'scripts/plot')
from guards import fmt_d

plots = rd('plots'); M = [dict(m, q=dq(m['p'])) for m in rd('mujawaras')]; rnd = random.Random(627)
SAY = 'الشارع الرئيسي المتجه الى المحور والى الجامعه مباشره'
HOUSES = {(round(b['p'][0] / 10) + i, round(b['p'][1] / 10) + j) for b in rd('obld') for i in (-1, 0, 1) for j in (-1, 0, 1)}
cases = []  # (args, own mujawara, other mujawara the plot looks at or None)
for m in M:
    if m.get('group') or 'المنطقة 17' in m['district']: continue
    inside = [p for p in plots if pip(p[1], p[2], m['q']) and 100 < p[3] < 1500]
    if not inside: continue
    sib = [k for k in M if k['district'] == m['district'] and k is not m]
    # the plot closest to another mujawara of the same district, and one anywhere
    edge = min(((min(dist(p[1], p[2], k['q']) for k in sib), p) for p in inside), key=lambda t: t[0])[1] if sib else None
    for p in [edge, rnd.choice(inside)]:
        if p is None: continue
        o = min(sib, key=lambda k: dist(p[1], p[2], k['q']))['muj'] if sib else '9'
        cases.append(([str(p[0]), '--district', m['district'], '--mujawara', m['muj'], '--edits', f"الفاصل بين {m['district']} {m['muj']} و{m['district']} {o}\n{SAY}\nمساحة 2\nشارع رئيسي عرض 20", '--landmarks', 'جامعة مدينة السادات|;مكان مالوش وجود|'], m['muj'], o))
    for p, say in [(rnd.choice(inside), ''), (rnd.choice(inside), 'غير ملتصقة بجنينة، على اكبر منطقة خدمات')]:
        cases.append(([str(p[0]), '--district', m['district'], '--mujawara', m['muj'], '--edits', say], m['muj'], None))
for name, i in (('الروضة', 1), ('الريحان', 4), ('الزهور', 5)):
    L = [p for p in plots if p[4] == i and 100 < p[3] < 1500]
    for p in rnd.sample(L, min(2, len(L))): cases.append(([str(p[0]), '--district', name, '--choice', '1', '--edits', f'{name} 2\n{SAY}', '--landmarks', 'الجامعة|;مكان مالوش وجود|'], '', None))
KEEP = sys.argv[2] if len(sys.argv) > 2 else None
if len(sys.argv) > 1: a, b = map(int, sys.argv[1].split('/')); cases = cases[a - 1::b]

def facts(D):
    """true of every plot, whatever was asked"""
    m, L, bad = D['meta'], D['landmarks'], []; P = [tuple(q) for q in D['plot']]
    ox, oy = m['epsg22992'][0] - 565000, m['epsg22992'][1] - 855000
    if math.hypot(*m['near_center']) > 60: bad.append('the scene is not on the plot')
    a = abs(sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))) / 2
    if abs(a - m['area_map']) > max(3, .02 * a): bad.append(f"drawn {round(a)} m², written on the map {m['area_map']}")
    if math.hypot(*m['osm_shift']) > 60: bad.append(f"city map moved {m['osm_shift']}")
    if len(L) > 7: bad.append(f'{len(L)} stops')
    for l in L:
        if l['km'] != fmt_d(l['m']): bad.append(f"{l['name']}: {l['km']} is not {l['m']} m")
        if l['key'] != 'zone' and abs(math.hypot(l['x'], l['y']) - l['m']) > 90: bad.append(f"{l['name']}: marker {round(math.hypot(l['x'], l['y']))} m away, written {l['m']} m")
        if re.search(r'منطقه|حديقه|جنينه|مدرسه|جامعه', l['name']): bad.append(f"spelling: {l['name']}")
    if not any(l['key'] in ('zone', 'services') for l in L): bad.append('no services land')
    if not any(l['key'] == 'green' for l in L): bad.append('no green area')
    if len(D['route']) < 2: bad.append('no way to the main road')
    for r in m['main_roads']:
        if 'قدام القطعة' in (r.get('note') or '') and r['m'] > 22: bad.append(f"«قدام القطعة» for a street {r['m']} m away")
        out = [e['n'] for e in m['edges'] if e['open']]; cx, cy = m['near_center']; l = math.hypot(r['x'] - cx, r['y'] - cy) or 1
        if r.get('note') == 'قدام منطقة الخدمات' and 'خدمات' not in (m['edits'] or '') and out and l > 12 and max(((r['x'] - cx) * n[0] + (r['y'] - cy) * n[1]) / l for n in out) < .2: bad.append('«على شارع رئيسي», but the plot does not look at that street')
    # the new picture engine (env_maps.py): the land is never drawn on the asphalt, there is a real street beside it, and
    # every building stands where the city map has it
    e = D.get('env', {}).get('report')
    if not e: bad.append('no street data for the new engine')
    else:
        if e['plot_on_street'] > .01: bad.append(f"{round(100 * e['plot_on_street'])} % of the land drawn as street")
        if e['front_curb'] is None and e['to_street'] > 12 and any(k['open'] and k['road_d'] < 12 for k in m['edges']): bad.append('no street beside the land')  # a footpath counts as open: then the street is at another side
        if e['front_width'] and not 2.5 <= e['front_width'] <= 90: bad.append(f"street in front {e['front_width']} m wide")
        if not D['env']['curb']: bad.append('no curb near the plot')
    sx, sy = m['osm_shift']
    for b in [b for b in D['buildings'] if math.hypot(*b['p'][0]) < 400][:60]:
        if (round(b['p'][0][0] + ox - sx), round(b['p'][0][1] + oy - sy)) not in HOUSES: bad.append('a building moved from its place'); break
    return bad

def run(c):
    d = tempfile.mkdtemp(); os.makedirs(f'{d}/public/auto'); os.makedirs(f'{d}/src/auto'); args = c[0]
    r = subprocess.run([sys.executable, 'scripts/plot/gen_plot.py', *args, '--size', '19999', '--tex', '64', '--visual', 'v2', '--out', d], capture_output=True, text=True)
    if r.returncode == 3 and '--choice' not in args: return run((args + ['--choice', '1'], *c[1:]))
    try: D = json.load(open(f'{d}/src/auto/plot.json'))
    except Exception: return c, r, None, ['no result ' + (r.stdout.strip().split('\n')[-1][:160] or r.stderr[-300:])]
    m, L, bad = D['meta'], D['landmarks'], facts(D)
    if any(re.match(r'شارع \d+ = ', t) for t in m['edits_done']): bad.append('a district number was read as a street number')
    if m.get('qa'): bad.append(m['qa'])
    # the real map is the default: every case is asked for with an area that is not its own
    if abs(m['area'] - m['area_map']) > max(1, .021 * m['area_map']) or not any('19999' in t for t in m['mark_notes']): bad.append(f"typed area taken instead of the map: {m['area']}, map {m['area_map']}")
    if 'جنينة' in ' '.join(args) and not m['detached']: bad.append('«غير ملتصقة» was not taken')
    if 'جنينة' in ' '.join(args) and not m['garden'] and not any('الجنينة' in t for t in m['dossier_done']): bad.append('the garden is neither drawn nor explained')
    if KEEP: os.makedirs(KEEP, exist_ok=True); json.dump(D, open(f"{KEEP}/{'-'.join(args[:5:2])}-{zlib.crc32(repr(args).encode())}.json", 'w'), ensure_ascii=False)
    shutil.rmtree(d)
    if '--landmarks' not in args: return c, r, D, bad
    uni = [l for l in L if l['key'] == 'uni' and l['mine']]
    if not uni: bad.append('the university he asked for is not shown')
    elif abs(math.hypot(uni[0]['x'], uni[0]['y']) - uni[0]['m']) > 90 or math.hypot(uni[0]['x'], uni[0]['y']) > D['R'] + 50: bad.append(f"the university is off the map {uni[0]['m']} m, map {D['R']} m")
    if not any('مكان مالوش وجود' in t for t in m['dossier_done']): bad.append('an unknown place was dropped silently')
    for i, x in enumerate(m['main_roads']):
        if len(D['road_lines'][i]) < 2: bad.append(f'main road {i + 1} has no line')
        if 'بين' in (x.get('note') or '') and c[2] is not None:
            # really between the two: the other mujawara is across the street from the plot
            ox, oy = m['epsg22992'][0] - 565000, m['epsg22992'][1] - 855000; other = next(k for k in M if k['district'] == m['district'].split(' ')[0] and k['muj'] == c[2]) if any(k['district'] == m['district'].split(' ')[0] and k['muj'] == c[2] for k in M) else None
            if other and dist(x['x'] + ox, x['y'] + oy, other['q']) > 80 and not pip(x['x'] + ox, x['y'] + oy, other['q']): bad.append('«الفاصل» is not next to the other mujawara')
    return c, r, D, bad

if __name__ == '__main__':
    with ThreadPoolExecutor(os.cpu_count() or 2) as pool: res = list(pool.map(run, cases))
    n = sep = 0
    for c, r, D, bad in res:
        if D and any('بين' in (x.get('note') or '') for x in D['meta']['main_roads']): sep += 1
        if bad: n += 1; print('FAIL', ' '.join(c[0][:5]), bad)
    print(f'everywhere: {len(res)} plots of {len({tuple(c[0][2:5]) for c, *_ in res})} areas, {n} wrong; «الفاصل» drawn on {sep}')
    sys.exit(1 if n else 0)
