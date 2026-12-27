#!/usr/bin/env python3
"""Fast regression check of the plot finder (no rendering): run before every pack/gen_plot change.
Each reference plot must resolve, keep its area, and the scene must be centred on the plot."""
import gzip, json, subprocess, sys, os, tempfile, math
from concurrent.futures import ThreadPoolExecutor
REF = [  # args, expected area m² (±3 %)
    (['98', '--district', 'الروضة'], 700), (['72', '--district', 'الروضة'], 809), (['1689', '--district', 'الروضة'], 567),
    (['1', '--district', 'الفردوس', '--mujawara', '1'], 276), (['576', '--district', 'النرجس', '--mujawara', '7'], 209),
    (['576', '--district', 'النرجس', '--mujawara', '6'], 276), (['741', '--district', 'النخيل', '--choice', '1'], 209),
    (['100', '--district', 'الزيتون', '--mujawara', '3'], 209),
    (['560', '--district', 'النرجس', '--mujawara', '7'], 209),  # two plots shared one outline: was drawn 418
    (['397', '--district', 'الزيتون', '--mujawara', '1'], 209), (['397', '--district', 'الزيتون 1'], 209),  # number written on a divider line, 4 m outside the traced mujawara
    (['701', '--district', 'الزيتون', '--mujawara', '1'], 209), (['458', '--district', 'الزيتون', '--mujawara', '2'], 209), (['767', '--district', 'الفردوس', '--mujawara', '1'], 276),
    # الحي المتميز: official outlines; sale number «حرف + رقم» = another number on the city map; بيت الوطن = 1-300 on the central axis
    (['300', '--district', 'الحي المتميز', '--mujawara', '4'], 630), (['1', '--district', 'بيت الوطن - الحي المتميز المجاورة 6'], 659),
    (['30', '--district', 'الحي المتميز حرف D', '--mujawara', '1'], 630), (['A 45', '--district', 'الحي المتميز', '--mujawara', '3'], 693),
    (['150', '--district', 'بيت الوطن'], 750),
    # بيت الوطن zone 17 (sale map laid on the city map): the area is the one written on the sale map
    (['17', '--district', 'بيت الوطن 17A'], 1052), (['127', '--district', 'المنطقة السكنية 17', '--mujawara', 'B'], 694), (['90', '--district', 'بيت الوطن المنطقة 17 ب'], 492),
    (['17A 46', '--district', 'بيت الوطن'], 588), (['145', '--district', 'بيت الوطن منطقة 17'], 500), (['1', '--district', 'بيت الوطن', '--choice', '2'], None),
    # البنفسج / الأشجار: a number found in one neighbourhood only resolves, a repeated one asks (PICK) and every choice works
    (['432', '--district', 'الأشجار'], 403), (['300', '--district', 'حي البنفسج'], 459),
    (['100', '--district', 'الاشجار', '--choice', '15'], None)]
PICK = [(['100', '--district', 'الأشجار'], 15), (['100', '--district', 'البنفسج', '--mujawara', '3'], 14), (['50', '--district', 'الحي المتميز'], 6),
        (['5', '--district', 'بيت الوطن منطقة 17'], 2), (['100', '--district', 'بيت الوطن'], 3)]
FAIL = [(['99', '--district', 'الحي المتميز C', '--mujawara', '1'], 'C 99')]
# the pictures of the video: street lights on streets, real services land, one distance everywhere, max 7 stops (guards.verify).
# Every reference plot is also built the way he asks for it («قريب من منطقة خدمات», a facade main street, an extra place)
EDITS = ['على اكبر منطقة خدمات', 'الشارع اللي قدام القطعة شارع رئيسي', 'غير ملتصقة بجنينة، قدام منطقة خدمات']
SCENES = [([*a, '--edits', EDITS[i % 3], '--landmarks', 'جامعة مدينة السادات|30.3700,30.5060'], None) for i, (a, _) in enumerate(REF)]
# his own words, one form line each (627, Dec 25: «الزيتون 2» + next line «الشارع الرئيسي…» was read as street number 2, a
# place without a link was dropped silently): (args, what must be true of the result)
P627 = ['627', '--district', 'الزيتون 1', '--size', '209']
WORDS = [([*P627, '--edits', 'الفاصل بين الزيتون واحد والزيتون 2\nالشارع الرئيسي المتجه الى المحور والى الجامعه مباشره', '--landmarks', 'جامعة مدينة السادات|'],
          lambda m, L: m['main_roads'][0]['note'] == 'بين الزيتون 1 والزيتون 2' and m['main_roads'][0]['on'] and m['main_roads'][1]['words'] == ['في اتجاه الجامعة'] and any(l['key'] == 'uni' and l['mine'] and 1800 < l['m'] < 2200 for l in L)),
         ([*P627, '--edits', 'ب خدمات، 2 شارع رئيسي'], lambda m, L: 'شارع 2 = الشارع الرئيسي' in m['edits_done']),
         ([*P627, '--edits', 'الشارع اللي قدام القطعة شارع رئيسي', '--landmarks', 'مكان مالوش وجود|'], lambda m, L: m['main_roads'][0]['on'] and any('ابعت لينكه' in t for t in m['dossier_done'])),
         # the new picture engine: the land beside the asphalt, not on it, and a street of a believable width in front; without the switch nothing is added
         ([*P627, '--visual', 'cinema'], lambda m, L: m['visual'] == 'cinema' and m['env']['plot_on_street'] <= .01 and 3 <= m['env']['front_width'] <= 60),
         *[([*P627, '--visual', 'cinema', '--look', k], lambda m, L, k=k: m['look'] == k and m['env'] is not None) for k in ('model', 'blueprint', 'flat')],  # every style has the true streets
         # the real map is the default: a typed area that is not the map's is a note, not the area of the video
         ([*P627[:-1], '400'], lambda m, L: m['area'] == 209 and any('400' in t for t in m['mark_notes'])),
         ([*P627], lambda m, L: not m['mark_notes']),
         ([*P627], lambda m, L: 'visual' not in m and m['env'] is None)]
if len(sys.argv) > 1:  # only the plots whose arguments contain this text, e.g. check_plots.py 397
    REF, PICK, FAIL, SCENES, WORDS = [[t for t in L if sys.argv[1] in ' '.join(t[0])] for L in (REF, PICK, FAIL, SCENES, WORDS)]
bad = 0

# coverage: inside a mujawara the plots are numbered 1, 2, 3... so a hole in the series = a lost plot («مش موجودة»)
NEW = ('الحي المتميز', 'البنفسج', 'الاشجار', 'بيت الوطن المنطقة 17')  # outlines built around their own plots: no edge plots outside
def coverage():
    from shapely.geometry import Point, Polygon
    from shapely.strtree import STRtree
    rd = lambda k: json.load(gzip.open(f'city/{k}.json.gz', 'rt', encoding='utf-8'))
    P = rd('plots'); M = [(m['district'], m['muj'], Polygon([(m['p'][i] / 10, m['p'][i + 1] / 10) for i in range(0, len(m['p']), 2)]).buffer(0)) for m in rd('mujawaras')]
    pts = [Point(p[1], p[2]) for p in P]; tree = STRtree(pts); used = set(); have = {}
    for i, (d, m, g) in enumerate(M):
        ids = tree.query(g, predicate='contains').tolist(); used |= set(ids); have[i] = {P[k][0] for k in ids}
    inside = {i: set(v) for i, v in have.items()}
    for k in range(len(P)):  # edge plots just outside: same rule as muj_of in gen_plot.py
        if k in used: continue
        near = [(g.distance(pts[k]), i) for i, (d, m, g) in enumerate(M) if P[k][0] not in inside[i] and d not in NEW]
        if near and min(near)[0] <= 90: have[min(near)[1]].add(P[k][0])
    holes = {f'{d} {m}': [n for n in range(1, max(have[i])) if n not in have[i]] for i, (d, m, g) in enumerate(M) if have[i]}
    holes['بيت الوطن'] = sorted(set(range(1, 301)) - {p[0] for p in P if p[4] == 16})
    # areas added from their own series (new_areas.py): a number must never repeat inside one outline, nor two outlines share a plot
    seen = set()
    for i, (d, m, g) in enumerate(M):
        if d not in NEW: continue
        ids = tree.query(g, predicate='contains').tolist(); ns = [P[k][0] for k in ids]
        if len(ns) != len(set(ns)) or seen & set(ids): holes[f'{d} {m} repeated'] = sorted({n for n in ns if ns.count(n) > 1}) or ['shared']
        seen |= set(ids)
    Z = {(m, P[k][0]): P[k] for d, m, g in M if d == 'بيت الوطن المنطقة 17' for k in tree.query(g, predicate='contains').tolist()}
    holes['zone 17'] = [f'{h}{n}' for h, last_ in (('A', 146), ('B', 142)) for n in range(1, last_ + 1) if (h, n) not in Z or Z[h, n][4] != 17]
    # every outline must hold its own number only, and match the written area
    for k, p in Z.items():
        g = Polygon([(p[6][i] / 10, p[6][i + 1] / 10) for i in range(0, len(p[6]), 2)])
        if tree.query(g, predicate='contains').tolist() != [next(i for i in tree.query(Point(p[1], p[2]).buffer(.01)))] or abs(g.area - p[3]) > .06 * p[3]: holes['zone 17'].append(f'{k} outline')
    return {k: v for k, v in holes.items() if v}
holes = coverage(); print('mujawara number series:', 'complete' if not holes else holes); bad += bool(holes)


# every marker stands where its written distance says (the main zone is outlined instead, its number is to the near side)
def misplaced(d):
    return [(l['name'], l['m'], round(math.hypot(l['x'], l['y']))) for l in d['landmarks'] if l['key'] != 'zone' and abs(math.hypot(l['x'], l['y']) - l['m']) > 90]


def run(args):
    d = tempfile.mkdtemp(); os.makedirs(f'{d}/public/auto'); os.makedirs(f'{d}/src/auto')
    r = subprocess.run([sys.executable, 'scripts/plot/gen_plot.py', *args, '--tex', '64', '--out', d], capture_output=True, text=True)
    try: m = json.load(open(f'{d}/src/auto/plot.json')); far = misplaced(m); L = m['landmarks']; env = m.get('env'); m = m['meta']; m['env'] = env and env['report']; m['far'] = far; m['stops'] = L
    except Exception: m = None
    return r, m


last = lambda r: json.loads(r.stdout.strip().split('\n')[-1])
with ThreadPoolExecutor(os.cpu_count() or 2) as pool: done = list(pool.map(lambda t: run(t[0]), REF + PICK + FAIL + SCENES + WORDS))
for (args, area), (r, m) in zip(REF, done):
    if m is None: print('FAIL', args, r.stdout[-300:], r.stderr[-300:]); bad += 1; continue
    nc = m['near_center']; ok = (area is None or abs(m['area'] - area) <= 0.005 * area) and not m.get('qa') and not m['far'] and math.hypot(*nc) < 40 and 'warning' not in r.stderr
    print('ok  ' if ok else 'FAIL', ' '.join(args), m['plot'], m['district'], m['area'], nc, m['osm_shift'], m['facade'], m.get('qa') or '', m['far'] or ''); bad += not ok
    if '17A 46' in args and 'جنوبية شرقية' in m['facade']: print('FAIL 17A 46: a footpath counted as a street'); bad += 1
for (args, k), (r, _) in zip(PICK, done[len(REF):]):
    ok = r.returncode == 3 and len(last(r)['choose']) == k
    print('ok  ' if ok else 'FAIL', 'pick', ' '.join(args), r.stdout[-400:] if not ok else last(r)['error'], r.stderr[-300:]); bad += not ok
for (args, word), (r, _) in zip(FAIL, done[len(REF) + len(PICK):]):
    ok = r.returncode == 2 and word in last(r)['error']
    print('ok  ' if ok else 'FAIL', 'refuse', ' '.join(args), r.stdout[-300:], r.stderr[-300:]); bad += not ok
for (args, _), (r, m) in zip(SCENES, done[len(REF) + len(PICK) + len(FAIL):]):
    ok = m is not None and not m.get('qa') and not m['far'] and 'Traceback' not in r.stderr
    print('ok  ' if ok else 'FAIL', 'scene', ' '.join(args[:-2]), (m or {}).get('qa') or '', (m or {}).get('far') or '', '' if m else r.stderr[-300:]); bad += not ok
for (args, good), (r, m) in zip(WORDS, done[len(REF) + len(PICK) + len(FAIL) + len(SCENES):]):
    ok = m is not None and not m.get('qa') and bool(good(m, m['stops']))
    print('ok  ' if ok else 'FAIL', 'words', ' '.join(args[5:]).replace('\n', ' / '), '' if ok else (m or {}).get('edits_done'), '' if ok else r.stderr[-300:]); bad += not ok
sys.exit(1 if bad else 0)
