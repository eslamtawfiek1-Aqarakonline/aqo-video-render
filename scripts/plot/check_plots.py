#!/usr/bin/env python3
"""Fast regression check of the plot finder (no rendering): run before every pack/gen_plot change.
Each reference plot must resolve, keep its area, and the scene must be centred on the plot."""
import json, subprocess, sys, os, tempfile, math
REF = [  # args, expected area m² (±3 %)
    (['98', '--district', 'الروضة'], 700), (['72', '--district', 'الروضة'], 809), (['1689', '--district', 'الروضة'], 567),
    (['1', '--district', 'الفردوس', '--mujawara', '1'], 276), (['576', '--district', 'النرجس', '--mujawara', '7'], 209),
    (['576', '--district', 'النرجس', '--mujawara', '6'], 276), (['741', '--district', 'النخيل', '--choice', '1'], 209),
    (['100', '--district', 'الزيتون', '--mujawara', '3'], 209)]
bad = 0
for args, area in REF:
    d = tempfile.mkdtemp(); os.makedirs(f'{d}/public/auto'); os.makedirs(f'{d}/src/auto')
    r = subprocess.run([sys.executable, 'scripts/plot/gen_plot.py', *args, '--tex', '64', '--out', d], capture_output=True, text=True)
    try: m = json.load(open(f'{d}/src/auto/plot.json'))['meta']
    except Exception: print('FAIL', args, r.stdout[-300:], r.stderr[-300:]); bad += 1; continue
    nc = m['near_center']; ok = abs(m['area'] - area) <= 0.03 * area and math.hypot(*nc) < 40 and 'warning' not in r.stderr
    print('ok  ' if ok else 'FAIL', ' '.join(args), m['area'], nc, m['osm_shift'], m['facade']); bad += not ok
sys.exit(1 if bad else 0)
