#!/usr/bin/env python3
"""Fast regression check of the plot finder (no rendering): run before every pack/gen_plot change.
Each reference plot must resolve, keep its area, and the scene must be centred on the plot."""
import gzip, json, subprocess, sys, os, tempfile, math
REF = [  # args, expected area m² (±3 %)
    (['98', '--district', 'الروضة'], 700), (['72', '--district', 'الروضة'], 809), (['1689', '--district', 'الروضة'], 567),
    (['1', '--district', 'الفردوس', '--mujawara', '1'], 276), (['576', '--district', 'النرجس', '--mujawara', '7'], 209),
    (['576', '--district', 'النرجس', '--mujawara', '6'], 276), (['741', '--district', 'النخيل', '--choice', '1'], 209),
    (['100', '--district', 'الزيتون', '--mujawara', '3'], 209),
    (['397', '--district', 'الزيتون', '--mujawara', '1'], 209), (['397', '--district', 'الزيتون 1'], 209),  # number written on a divider line, 4 m outside the traced mujawara
    (['701', '--district', 'الزيتون', '--mujawara', '1'], 209), (['458', '--district', 'الزيتون', '--mujawara', '2'], 209), (['767', '--district', 'الفردوس', '--mujawara', '1'], 276)]
bad = 0

# coverage: inside a mujawara the plots are numbered 1, 2, 3... so a hole in the series = a lost plot («مش موجودة»)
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
        near = [(g.distance(pts[k]), i) for i, (d, m, g) in enumerate(M) if P[k][0] not in inside[i]]
        if near and min(near)[0] <= 90: have[min(near)[1]].add(P[k][0])
    holes = {f'{d} {m}': [n for n in range(1, max(have[i])) if n not in have[i]] for i, (d, m, g) in enumerate(M) if have[i]}
    return {k: v for k, v in holes.items() if v}
holes = coverage(); print('mujawara number series:', 'complete' if not holes else holes); bad += bool(holes)
for args, area in REF:
    d = tempfile.mkdtemp(); os.makedirs(f'{d}/public/auto'); os.makedirs(f'{d}/src/auto')
    r = subprocess.run([sys.executable, 'scripts/plot/gen_plot.py', *args, '--tex', '64', '--out', d], capture_output=True, text=True)
    try: m = json.load(open(f'{d}/src/auto/plot.json'))['meta']
    except Exception: print('FAIL', args, r.stdout[-300:], r.stderr[-300:]); bad += 1; continue
    nc = m['near_center']; ok = abs(m['area'] - area) <= 0.005 * area and math.hypot(*nc) < 40 and 'warning' not in r.stderr
    print('ok  ' if ok else 'FAIL', ' '.join(args), m['area'], nc, m['osm_shift'], m['facade']); bad += not ok
sys.exit(1 if bad else 0)
