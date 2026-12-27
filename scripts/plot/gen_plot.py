#!/usr/bin/env python3
"""Build the map scene for ANY plot of Sadat City from its number.
Input : plot number (+ optional GPS pin "lat,lng" or Google Maps link, + optional district name)
Output: src/auto/plot.json (geometry + facts) and public/auto/{day,night}_{far,near}.jpg
Data  : city pack (CITY_DIR, default ./city) made once from السادات كلوود.dxf + Overture Maps.
All output coords are metres, origin = plot label, x = east, y = north.
"""
import gzip, json, math, os, re, sys, random, argparse
from PIL import Image, ImageDraw, ImageFilter

ap = argparse.ArgumentParser()
ap.add_argument('plot'); ap.add_argument('--pin', default=''); ap.add_argument('--district', default=''); ap.add_argument('--mujawara', default='')
ap.add_argument('--city', default=os.environ.get('CITY_DIR', 'city')); ap.add_argument('--out', default='.')
ap.add_argument('--tex', type=int, default=4096); ap.add_argument('--choice', type=int, default=0)
ap.add_argument('--photos', default='', help='"name|image path; ..." photos of requested places')
ap.add_argument('--show-plot', default='yes', help='no = never write the plot number in the video')
ap.add_argument('--show-area', default='yes', help='no = never write the area/district name in the video')
ap.add_argument('--size', default='', help='plot area typed in the form (m²). Picks between plots of the same number; the video shows the area of the map. Ignored when it says approx (تقريبا / ~ / حوالي)')
ap.add_argument('--intro', default='', help='clouds | globe | night (default: picked from the plot number)')
ap.add_argument('--detached', default='', help='yes = corner plot «غير ملتصق»: the extra land beside it is shown as a private garden')
ap.add_argument('--look', default='classic', help='classic | model | blueprint | flat: visual style of the video (scripts/look.mjs)')
ap.add_argument('--visual', default='', choices=['', 'v2', 'cinema'], help='picture engine: empty = the present one, v2 = new streets, buildings, light; cinema = v2 + computed camera (README, «Picture engine v2»)')
ap.add_argument('--edits', default='', help="the person's edits for this plot (bot «تعديل N: ...»), plain text read by rules")
ap.add_argument('--marks', default='', help='annotated images (the preview map with his drawing): "path;path"')
ap.add_argument('--preview', default='', help='write the lettered preview map to this path (+ preview.json beside it) and skip the video textures')
ap.add_argument('--safe', action='store_true', help='skip the optional extras (open-land zone, street route search): used by run-job to retry after a crash, so a render is never lost')
ap.add_argument('--dossier', default='', help='«ملف القطعة» JSON from run-job: his photos (sorted by caption or Gemini) + feature texts')
ap.add_argument('--landmarks', default='', help='extra places the person wants shown: "name|lat,lng or Google Maps link; name|..."')
A = ap.parse_args()
C = A.city
# «ملف القطعة»: everything the person sent about this plot (photos + texts), already sorted by run-job (scripts/dossier.mjs)
try: DOS = json.load(open(A.dossier, encoding='utf-8')) if A.dossier else {}
except Exception: DOS = {}
DOS_ITEMS = [it for it in DOS.get('items', []) if it.get('path') and os.path.exists(it['path'])]
DOSSIER_DONE = []  # what was done with each photo, for the «فهمت كده» list
def is_preview_photo(path):
    # a photo of the preview map (magenta frame) = his drawing: read by read_marks, not shown as a photo
    try:
        import numpy as np
        im = Image.open(path).convert('RGB'); im.thumbnail((400, 400)); a = np.asarray(im).astype(np.int16)
        mag = (a[..., 0] > 170) & (a[..., 2] > 170) & (a[..., 1] < 120); k = 0.28 * min(mag.shape)
        return int((mag.sum(1) > k).sum()) >= 2 and int((mag.sum(0) > k).sum()) >= 2
    except Exception: return False
def load(k):
    with gzip.open(f'{C}/{k}.json.gz', 'rt', encoding='utf-8') as f: return json.load(f)
def dq(a): return [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
def fail(msg):
    print(json.dumps({'error': msg}, ensure_ascii=False)); sys.exit(2)

# ---------- geometry helpers ----------
def pip(x, y, P):
    c = False; n = len(P)
    for i in range(n):
        x1, y1 = P[i]; x2, y2 = P[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1: c = not c
    return c
def area(P): return 0.5 * abs(sum(P[i][0] * P[i - 1][1] - P[i - 1][0] * P[i][1] for i in range(len(P))))
def seg_d(px, py, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L))
    return math.hypot(px - a[0] - t * dx, py - a[1] - t * dy)
def poly_gap(P, Q):  # shortest distance between two polygons' outlines (0 if they touch)
    a = min(seg_d(x, y, Q[i], Q[(i + 1) % len(Q)]) for x, y in P for i in range(len(Q)))
    b = min(seg_d(x, y, P[i], P[(i + 1) % len(P)]) for x, y in Q for i in range(len(P)))
    return min(a, b)
def closest_pair(P, Q):  # (point on P, point on Q) closest to each other
    best = None
    for x, y in P:
        for i in range(len(Q)):
            a, b = Q[i], Q[(i + 1) % len(Q)]; dx, dy = b[0] - a[0], b[1] - a[1]; LL = dx * dx + dy * dy
            t = 0 if LL == 0 else max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / LL)); qx, qy = a[0] + t * dx, a[1] + t * dy
            d = math.hypot(x - qx, y - qy)
            if best is None or d < best[0]: best = (d, (x, y), (qx, qy))
    return best
def ar_norm(t):
    t = re.sub(r'[\u064B-\u0652\u0640]', '', t or '')
    return t.translate(str.maketrans('ةىأإآ', 'هيااا'))
def line_d(px, py, L): return min(seg_d(px, py, L[i], L[i + 1]) for i in range(len(L) - 1))
def near(L, x, y, r): return any(abs(p[0] - x) < r and abs(p[1] - y) < r for p in L[::max(1, len(L) // 6)] + [L[-1]])

# ---------- pin ----------
def parse_pin(s):
    m = re.findall(r'(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})', s or '')
    if not m: return None
    lat, lng = map(float, m[-1] if '@' not in s else m[0])
    from pyproj import Transformer
    x, y = Transformer.from_crs(4326, 22992, always_xy=True).transform(lng, lat)
    return x, y

# ---------- resolve plot ----------
OX, OY = 565000, 855000
plots = load('plots')  # [n, x, y, area, district, isDim, poly]
n = int(re.sub(r'\D', '', re.sub(r'^\D*17\s*[ABabأاب]\s*[-/]?\s*(?=\d)', '', A.plot)) or 0)  # «17A 30» = plot 30 of zone 17A
N_SALE = LETTER = None
_area_txt = f'{A.district} {A.mujawara}'
if 'متميز' in _area_txt and os.path.exists(f'{C}/plot_alias.json'):
    # الحي المتميز is sold («بيت الوطن») with a letter + number («C 45»), the city map numbers the same plots differently
    # (city/plot_alias.json). The letter may be typed in the plot, district or mujawara field.
    _txt = f'{_area_txt} {A.plot}'.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))
    _m = re.search(r'(?<![A-Za-z])([A-Da-d])(?![A-Za-z])', _txt)
    if _m:
        LETTER = _m.group(1).upper()
        _mj = re.search(r'\d+', re.sub(r'[A-Da-d]\s*-?\s*\d+', ' ', f'{A.mujawara} {A.district}'.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))))
        with open(f'{C}/plot_alias.json', encoding='utf-8') as f: _al = json.load(f)['الحي المتميز']
        _t = _al.get(_mj.group() if _mj else '', {}).get(LETTER)
        if not _mj: fail(f'قطعة {LETTER} {n} في الحي المتميز: اكتب رقم المجاورة كمان (مثلاً «الحي المتميز المجاورة 1 حرف {LETTER}»)')
        if _t is None and _mj.group() in _al: fail(f'مجاورة {_mj.group()} في الحي المتميز مفيهاش حرف {LETTER} في خريطة الطرح. راجع الحرف')
        if isinstance(_t, dict):
            if str(n) not in _t: fail(f'قطعة {LETTER} {n} مش مكتوبة في خريطة طرح مجاورة {_mj.group()} في الحي المتميز. راجع الرقم أو الحرف')
            N_SALE, n = n, _t[str(n)]
cand = [p for p in plots if p[0] == n]
if not cand:
    allnums = sorted({p[0] for p in plots}); near_n = sorted(allnums, key=lambda v: abs(v - n))[:6]
    fail(f'رقم القطعة {n} مش موجود على خريطة المدينة — أقرب أرقام موجودة: ' + ' و'.join(map(str, sorted(near_n))) + ' (راجع الرقم)')
pin = parse_pin(A.pin)
# District polygons (layer حدود_الحيز_المقترح) -> names, matched by the name labels next to them.
# Polygons overlap a little, so membership is tested geometrically (a plot may sit in two).
DIST_NAMES = {'الاشجار': 0, 'الروضة': 1, 'البنفسج': 2, 'الريحان': 4, 'الزهور': 5, 'الفردوس': 6, 'الكوثر': 7,
              'النخيل': 8, 'النرجس': 9, 'النور': 10, 'الورود': 11, 'الياسمين': 12, 'الياقوت': 13,
              'الزيتون': 14,  # 14-16 = drawn around their plots (the map has no closed outline for them)
              'الحي المتميز': 15, 'بيت الوطن': 16}
ZONE17, Z17 = 'بيت الوطن المنطقة 17', 17  # phase 9 west of دار مصر, two halves 17A / 17B numbered separately (build_pack/zone17.py)
DIST_NAMES[ZONE17] = Z17
def norm_ar(t):
    t = re.sub('[\u064B-\u0652\u0640]', '', t or '')  # harakat, tatweel
    t = t.translate(str.maketrans('أإآىؤئ', 'اااياي')); t = re.sub(r'ه\b', 'ة', t)
    t = re.sub(r'\b(حي|منطقة|منطقه|مدينة السادات|السادات|المجاورة|مجاورة|مج)\b', ' ', t)
    return re.sub(r'\s+', ' ', t).strip()
def parse_district(t, muj):
    raw, t = t or '', norm_ar(t)
    if re.search(r'متميز', t): t = re.sub(r'ال?حي|ال?متميز|بيت الوطن|\b[A-Da-d]\b|[A-Da-d](?=\s*\d)', ' ', t); special = 'الحي المتميز'  # sold as «بيت الوطن — الحي المتميز»
    elif re.search(r'بيت ال?وطن', t): special = 'بيت الوطن'
    else: special = None
    m = re.search(r'\d+', t.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')))
    if m and not muj: muj = m.group()
    if special == 'بيت الوطن' or re.search(r'منطق[ةه]\s*(?:السكني[ةه])?\s*(?:رقم)?\s*\(?\s*(?:17|١٧)', raw):
        t17 = f'{raw} {A.mujawara} {A.plot}'.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))
        if re.search(r'(?<!\d)17(?!\d)', f'{raw} {A.mujawara}'.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))) or re.search(r'سابع[ةه]? عشر', raw) or re.search(r'(?<!\d)17\s*[ABab](?![A-Za-z])', t17):
            h = re.search(r'(?<![A-Za-z])([ABab])(?![A-Za-z])', t17) or re.search(r'(?:17|حرف|عشر)\s*[-(]?\s*([أاب])(?![\u0621-\u064A])', t17) or re.search(r'^\s*([أاب])\s*$', A.mujawara)
            return ZONE17, Z17, {'أ': 'A', 'ا': 'A', 'ب': 'B'}.get(h.group(1), h.group(1).upper()) if h else ''
    if special: return special, DIST_NAMES[special], muj if special == 'الحي المتميز' else ''
    name = re.sub(r'[\d٠-٩]+|[-—–_/,،]', ' ', t).strip().split(' ')[0] if t else ''
    for k, v in DIST_NAMES.items():
        if name and (name == k or 'ال' + name == k or name == k[2:]): return k, v, muj
    return name or None, None, muj
DNAME, di, MUJ = parse_district(A.district, re.sub(r'\D', '', A.mujawara.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))))
DPOLY = {}
def in_district(p, i):
    if i not in DPOLY:
        DPOLY[i] = next((dq(d['p']) for d in load('districts') if d['i'] == i), [])
    return p[4] == i or (DPOLY[i] and pip(p[1], p[2], DPOLY[i]))
# official mujawara outlines (city/mujawaras.json.gz, traced from the engineers' mujawara PDFs onto the city map)
_MUJ = [m for m in load('mujawaras') if m['district'] == DNAME] if DNAME and os.path.exists(f'{C}/mujawaras.json.gz') else []
MUJ_POLYS = [m for m in _MUJ if not m.get('group')]
# البنفسج / الأشجار: every neighbourhood is numbered from 1 but the map never writes the neighbourhood's own number, so its
# outline is stored under a letter (group=1). The person picks on the map; a typed mujawara number cannot be checked.
GROUPS = [dict(m, q=dq(m['p'])) for m in _MUJ if m.get('group')]
def group_of(p): return next((m['muj'] for m in GROUPS if pip(p[1], p[2], m['q'])), None)
for m in MUJ_POLYS: m['q'] = dq(m['p']); m['has'] = any(pip(p[1], p[2], m['q']) for p in cand)
def muj_of(p):
    for m in MUJ_POLYS:
        if pip(p[1], p[2], m['q']): return m['muj']
    # the traced outlines run a little inside the real border and cut edge plots off (397 الزيتون 1 was 4 m outside):
    # a plot just outside belongs to the nearest mujawara that has no plot of this number yet
    d, m = min(((min(seg_d(p[1], p[2], m['q'][i - 1], m['q'][i]) for i in range(len(m['q']))), m) for m in MUJ_POLYS if not m['has']), key=lambda t: t[0], default=(1e9, None))
    return m['muj'] if d <= 90 else None
pool = [p for p in cand if di is None or in_district(p, di) or muj_of(p) or (DNAME == 'بيت الوطن' and p[4] == Z17)]  # «بيت الوطن» alone may mean zone 17 too: ask
RELAX = ''  # never answer "plot not found" for a number that exists: widen the search and let the person confirm on the pick map
if di is not None and not pool:
    pool = list(cand); RELAX = f'رقم {n} مش لاقيه جوه حدود {DNAME} على الخريطة، لكن موجود في أماكن تانية'
if di is None and A.district.strip() and not pin:
    fail(f'اسم المنطقة «{A.district.strip()}» مش متعرف على الخريطة لسه — اكتب اسم الحي زي ما هو على الخريطة (مثلاً الروضة، الفردوس) أو ابعت لوكيشن تقريبي')
if pin:
    # the pin is only approximate (the area is usually empty on GPS), so rank by distance
    px, py = pin[0] - OX, pin[1] - OY
    pool.sort(key=lambda p: math.hypot(p[1] - px, p[2] - py) - (15 if p[5] else 0))
    near_pool = [p for p in pool if math.hypot(p[1] - px, p[2] - py) < 3000]
    if near_pool: pool = near_pool
    elif di is None: fail(f'مفيش قطعة رقمها {n} في حدود 3 كم من اللوكيشن — راجع الرقم أو اللوكيشن')
    else: pin = None  # a wrong pin must not beat the district name: fall back to the district alone
if MUJ_POLYS and MUJ:
    inm = [p for p in pool if muj_of(p) == MUJ]
    if inm: pool = inm
    elif not RELAX: RELAX = f'رقم {n} مش لاقيه جوه {DNAME} المجاورة {MUJ}، لكن موجود في مجاورات تانية'
# outlines borrowed from a neighbour plot (8th value = 1, build_pack/relabel.py) only when no measured one is left
_unit = lambda p: muj_of(p) or group_of(p)
_has = {_unit(p) for p in pool if len(p) < 8}
if _has: pool = [p for p in pool if len(p) < 8 or (_unit(p) and _unit(p) not in _has)]
# same-number labels that are not house plots (road-island scraps, whole green/service blocks) go last-resort only
normal = [p for p in pool if 60 <= p[3] <= 6000]
if normal: pool = normal
# area typed in the form: «209» picks between plots of one number, «209 تقريبا» = only a hint, ignored here; the area shown is the map's
SIZE = 0
_sz = re.search(r'\d+(?:[.,]\d+)?', (A.size or '').translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')))
if _sz and not re.search(r'تقريب|حوال|~|حوالى|approx', A.size or '', re.I):
    SIZE = float(_sz.group().replace(',', '.'))
    if not 20 <= SIZE <= 20000: SIZE = 0
if SIZE and len(pool) > 1:  # several same-number plots: those whose map area fits the typed one come first/alone
    fit = [p for p in pool if abs(p[3] - SIZE) <= 0.12 * SIZE]
    if fit: pool = fit
if not pin and (len(pool) > 1 or RELAX):
    if di is None and not RELAX: fail(f'فيه {len(pool)} قطعة رقمها {n} في المدينة — اكتب اسم المنطقة (الحي) والمجاورة')
    # same number in several mujawaras of one district: no mujawara outlines on the map, so let the person pick
    # (largest plots last: road-island fragments are rarely the asked plot)
    # city/mujawara.json = a known point inside a mujawara ({district: {mujawara: [x, y]}}), typed in from the
    # official mujawara maps; with it the nearest same-number plot wins when it is clearly nearer than the rest
    MA = json.load(open(f'{C}/mujawara.json', encoding='utf-8')) if os.path.exists(f'{C}/mujawara.json') else {}
    anc = MA.get(DNAME, {}).get(MUJ) if MUJ else None
    if anc:
        pool.sort(key=lambda p: math.hypot(p[1] - anc[0], p[2] - anc[1]))
        if math.hypot(pool[0][1] - anc[0], pool[0][2] - anc[1]) < 400 < math.hypot(pool[1][1] - anc[0], pool[1][2] - anc[1]): pool = pool[:1]
    else: pool.sort(key=lambda p: (-p[5], p[1]))
    if RELAX and di is not None:  # closest to the asked district first
        _ = in_district(pool[0], di); dp = DPOLY.get(di) or []
        if dp:
            dcx, dcy = sum(q[0] for q in dp) / len(dp), sum(q[1] for q in dp) / len(dp)
            pool.sort(key=lambda p: math.hypot(p[1] - dcx, p[2] - dcy))
    px, py = sum(p[1] for p in pool[:6]) / len(pool[:6]), sum(p[2] for p in pool[:6]) / len(pool[:6])
# several same-number plots near the rough pin -> let the person pick from a numbered map
if A.choice == 0 and (len(pool) > 1 or RELAX):
    d1 = math.hypot(pool[0][1] - px, pool[0][2] - py); d2 = math.hypot(pool[1][1] - px, pool[1][2] - py) if len(pool) > 1 else 1e9
    if RELAX or not pin or d2 < max(1.6 * d1, d1 + 400):
        top = pool[:4 if pin else 16 if GROUPS else 6]; os.makedirs(f'{A.out}/public/auto', exist_ok=True)
        xs = [p[1] for p in top] + ([px] if pin else []); ys = [p[2] for p in top] + ([py] if pin else [])
        mx, my = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2; half = max(max(xs) - min(xs), max(ys) - min(ys)) / 2 + 250
        S = 1080; im = Image.new('RGB', (S, S), (238, 232, 218)); dr = ImageDraw.Draw(im)
        f = lambda x, y: ((x - mx + half) / (2 * half) * S, (half - (y - my)) / (2 * half) * S)
        for k in ('parcel', 'road'):
            for a in load('lines')[k]:
                P = dq(a)
                if any(abs(x - mx) < half and abs(y - my) < half for x, y in P[::max(1, len(P) // 4)]):
                    dr.line([f(*q) for q in P], fill=(170, 160, 140) if k == 'parcel' else (110, 110, 120), width=1)
        if pin: X, Y = f(px, py); dr.ellipse([X - 14, Y - 14, X + 14, Y + 14], outline=(40, 110, 220), width=6)
        from PIL import ImageFont
        try: ft = ImageFont.truetype('DejaVuSans-Bold.ttf', 44)
        except Exception: ft = ImageFont.load_default()
        for i, p in enumerate(top):
            dr.polygon([f(*q) for q in dq(p[6])], fill=(230, 60, 50))
            X, Y = f(p[1], p[2]); dr.ellipse([X - 34, Y - 34, X + 34, Y + 34], fill=(20, 24, 40)); dr.text((X, Y), str(i + 1), fill='white', font=ft, anchor='mm')
        im.save(f'{A.out}/public/auto/pick.jpg', quality=85)
        print(json.dumps({'choose': [{'k': i + 1, 'area': round(p[3]), 'm_from_pin': round(math.hypot(p[1] - px, p[2] - py)) if pin else None, 'mujawara': muj_of(p) or group_of(p)} for i, p in enumerate(top)],
                          'image': 'public/auto/pick.jpg', 'error': (RELAX + ' — ' if RELAX else '') + (f'فيه {len(top)} قطع رقمها {n} قريبة من اللوكيشن' if pin else (f'رقم {n} موجود في 17A و17B — اكتب «17A» أو «17B» في خانة المنطقة، أو' if di == Z17 else f'رقم {n} موجود في {DNAME} في المجاورات ' + ' و'.join(sorted({str(muj_of(p)) for p in pool if muj_of(p)})) + ' — اكتب رقم المجاورة، أو' if MUJ_POLYS and all(muj_of(p) for p in pool) else (f'خريطة {DNAME} مافيهاش أرقام المجاورات، ورقم {n} متكرر في {len(pool)} مجاورات —' if GROUPS else f'فيه {len(pool)} قطع رقمها {n} في {DNAME} (مجاورات مختلفة) —'))) + (' اختار رقم القطعة الصح من الصورة' if len(pool) <= len(top) else f' دي أول {len(top)}، لو مش منهم اكتب رقم المجاورة')}, ensure_ascii=False))
        sys.exit(3)
P0 = pool[max(0, A.choice - 1)] if A.choice else pool[0]
if DNAME == 'بيت الوطن' and P0[4] == Z17:  # picked on the map
    DNAME, di = ZONE17, Z17; MUJ_POLYS = [dict(m, q=dq(m['p']), has=False) for m in load('mujawaras') if m['district'] == ZONE17]
n, LX, LY, AREA, DI, _, PQ = P0[:7]  # zone 17: AREA = the area written on the sale map
if N_SALE: n = N_SALE  # the video says the number the plot is sold with
AREA_MAP = AREA
# a tiny nick in the drawn outline must not change the plot's official size (397 الزيتون 1: drawn 207, sold as 209):
# within 2 % of the size most plots around it share, that size is the one shown
_near = {}
for p in plots:
    if len(p) < 8 and abs(p[1] - LX) < 250 and abs(p[2] - LY) < 250: _near[round(p[3])] = _near.get(round(p[3]), 0) + 1
_std = max(_near, key=_near.get, default=0)
if DI != Z17 and _near.get(_std, 0) >= 20 and abs(AREA - _std) <= 0.02 * _std: AREA = _std
# the real map is the default for every property (Islam, Dec 28 2026): a typed area that is not the map's is told to him, never shown.
# It still picks between plots of the same number (above), and stands where the map has no outline of the plot (below)
AREA_NOTE = f'المساحة المكتوبة {SIZE:g} م² والقطعة على الخريطة {round(AREA)} م²، فالفيديو طالع بمساحة الخريطة' if SIZE and abs(AREA - SIZE) > 0.05 * SIZE else ''
if di is not None: DI = di
if MUJ_POLYS and not MUJ: MUJ = muj_of(P0) or ''
loc = lambda x, y: (round(x - LX, 2), round(y - LY, 2))
PLOT = [loc(x, y) for x, y in dq(PQ)]
if len(PLOT) > 3 and PLOT[0] == PLOT[-1]: PLOT = PLOT[:-1]
cx = sum(p[0] for p in PLOT) / len(PLOT); cy = sum(p[1] for p in PLOT) / len(PLOT)
# guard: the plot polygon must sit on its own number. A polygon stored in EPSG metres instead of pack-local ones
# (Dec 17 pack bug) is moved back; anything still far away falls back to a 20 m box around the number, never a
# scene drawn kilometres away from the plot
if math.hypot(cx, cy) > 60 and all(abs(x) > 100000 for x, _ in PLOT[:2]):
    PLOT = [(round(x - OX, 2), round(y - OY, 2)) for x, y in PLOT]
    cx = sum(p[0] for p in PLOT) / len(PLOT); cy = sum(p[1] for p in PLOT) / len(PLOT)
if math.hypot(cx, cy) > 60:
    print(f'warning: plot polygon {round(math.hypot(cx, cy))} m from its number -> box around the number', file=sys.stderr)
    h_ = max(6.0, math.sqrt(max(AREA_MAP, 100)) / 2); PLOT = [(-h_, -h_), (h_, -h_), (h_, h_), (-h_, h_)]; cx = cy = 0.0
    if AREA_NOTE: AREA, AREA_NOTE = SIZE, ''
def resolve_place(t):
    t = t.strip()
    if 'goo.gl' in t or 'maps.app' in t:  # short link: follow the redirect (works on the render machine)
        try:
            import urllib.request
            t = urllib.request.urlopen(urllib.request.Request(t, method='HEAD'), timeout=15).geturl()
        except Exception as ex:
            t = getattr(ex, 'url', '') or t
    m = re.findall(r'(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})', t)
    if m:
        lat, lng = map(float, m[0] if '@' in t else m[-1])
    else:
        pc = re.search(r'([23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3})', t.replace('%2B', '+'))
        if not pc: return None
        lat, lng = plus_code(pc.group(1))
    from pyproj import Transformer
    X, Y = Transformer.from_crs(4326, 22992, always_xy=True).transform(lng, lat)
    return X - OX - LX, Y - OY - LY
def plus_code(code):
    AL = '23456789CFGHJMPQRVWX'; head, tail = code.split('+')
    if len(head) < 8:  # short code (e.g. CG5P+856): take the missing leading pairs from the plot's own position
        from pyproj import Transformer
        rlng, rlat = Transformer.from_crs(22992, 4326, always_xy=True).transform(LX + OX, LY + OY)
        pre = AL[int((rlat + 90) // 20)] + AL[int((rlng + 180) // 20)] + AL[int((rlat + 90) % 20)] + AL[int((rlng + 180) % 20)]
        head = pre[: 8 - len(head)] + head
    code = head + tail; lat, lng = -90.0, -180.0
    for i, res in enumerate((20, 1, 0.05, 0.0025, 0.000125)):
        if 2 * i + 1 >= len(code): break
        lat += AL.index(code[2 * i]) * res; lng += AL.index(code[2 * i + 1]) * res
    lat += 0.000125 / 2; lng += 0.000125 / 2
    if len(code) > 10:
        g = AL.index(code[10]); lat += (g // 4) * 0.000025 - 0.000125 / 2 + 0.0000125; lng += (g % 4) * 0.00003125 - 0.000125 / 2 + 0.0000156
    return lat, lng
ORIG = {}
MAX_FAR = 9000  # m: the farthest place the map can hold
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import guards as GD
EXTRA = []  # places named in the request: (name, kind, x, y, distance)
CAT_SHORT = {'mosque': 'مسجد', 'school': 'مدرسة', 'health': 'مستشفى', 'services': 'معلم'}
NO_PLACE = []  # asked for, but no link and not on our map: told to the person, never dropped silently
def words_of(t): return {re.sub(r'^(?:وال|بال|ال)', '', w) for w in re.split(r'[^\u0621-\u064Aa-z0-9]+', ar_norm(t).lower()) if len(w) > 1} - {'مدينه', 'مبني', 'ساداتي'}
def known_place(nm):
    """a place named without a link: our own checked list first, then the map's named services (all his words must match)"""
    w = words_of(nm)
    if not w: return None
    for src in (json.load(open(f'{C}/services_extra.json')), load('services')):
        hit = [(len(words_of(s_['name']) - w), math.hypot(s_['x'] - LX - cx, s_['y'] - LY - cy), s_) for s_ in src if w <= words_of(s_['name'])]
        if hit: s_ = min(hit, key=lambda t: t[:2])[2]; return s_['x'] - LX, s_['y'] - LY
    return None
asked = [q for q in re.split(r'[;\n]', A.landmarks) if '|' in q]
asked += [f"{q.split('|')[0].strip()}|" for q in re.split(r'[;\n]', A.photos) if '|' in q and q.split('|')[0].strip() not in {a_.split('|')[0].strip() for a_ in asked}]
for part in asked:
    nm, where = part.split('|', 1)
    xy = (resolve_place(where) if where.strip() else None) or known_place(nm)
    if not xy: NO_PLACE.append(nm.strip()); DOSSIER_DONE.append(f'مكان «{nm.strip()}»: ابعت لينكه على جوجل ماب عشان أشاور عليه'); print(json.dumps({'warn': f'مكان «{nm.strip()}» مفهوش لوكيشن واضح'}, ensure_ascii=False)); continue
    x, y = xy; d = math.hypot(x - cx, y - cy)
    if d > MAX_FAR: DOSSIER_DONE.append(f'مكان «{nm.strip()}» بعيد عن القطعة {GD.fmt_d(d)}، فمش ظاهر على خريطة الفيديو'); continue
    k = 'uni' if re.search(r'جامع[ةه]|كلي[ةه]', nm) else 'mosque' if 'مسجد' in nm else 'school' if 'مدرس' in nm else 'health' if re.search(r'مستشف|صح', nm) else 'services'
    nm = nm.strip()
    if len(nm) > 26: nm = ('جامعة مدينة السادات' if 'السادات' in nm else 'الجامعة') if k == 'uni' else CAT_SHORT[k]
    ORIG[nm] = part.split('|', 1)[0].strip(); EXTRA.append((nm, k, x, y, d))
# the map must reach the farthest requested place
R = max(2600, min(MAX_FAR + 700, max([e[4] for e in EXTRA] or [0]) + 700))

# ---------- neighbours + roads ----------
neigh = [[loc(x, y) for x, y in dq(p[6])] for p in plots if p is not P0 and abs(p[1] - LX) < 150 and abs(p[2] - LY) < 150]
lines = load('lines')
def cut(arr, r):
    out = []
    for a in arr:
        if not a: continue
        x0 = a[0] / 10 - LX; y0 = a[1] / 10 - LY
        if abs(x0) > r + 800 or abs(y0) > r + 800: continue
        P = [(round(a[i] / 10 - LX, 1), round(a[i + 1] / 10 - LY, 1)) for i in range(0, len(a), 2)]
        if any(abs(x) < r and abs(y) < r for x, y in P): out.append(P)
    return out
L = {k: cut(v, R) for k, v in lines.items()}
# city blocks (scripts/plot/build_pack/blocks.py): [area, plot labels inside, flat dm ints], kept near the plot only
cblocks = []
if os.path.exists(f'{C}/blocks.json.gz'):
    for a_, nl, fl in load('blocks'):
        if abs(fl[0] / 10 - LX) < R + 900 and abs(fl[1] / 10 - LY) < R + 900:
            cblocks.append((a_, nl, [loc(x, y) for x, y in dq(fl)]))
# Overture (OSM) roads/buildings/greens come from GPS imagery and sit 10-30 m off the engineering map.
# Find the local shift that puts road centrelines in the open space between the map's parcel/curb lines.
def overture_shift():
    if DI == Z17: return 4.0, -4.0  # measured on دار مصر's bays and the four roads; too few map lines inside the new zone for the search below
    try:
        import numpy as np
        from scipy.ndimage import distance_transform_edt
    except Exception:
        return 0.0, 0.0
    H = 700; im = Image.new('L', (2 * H, 2 * H), 0); dr = ImageDraw.Draw(im)
    for k in ('parcel', 'road'):
        for a in lines[k]:
            x0 = a[0] / 10 - LX; y0 = a[1] / 10 - LY
            if abs(x0) > H + 900 or abs(y0) > H + 900: continue
            P = dq(a)
            if any(abs(x - LX) < H + 50 and abs(y - LY) < H + 50 for x, y in P[::max(1, len(P) // 6)] + [P[-1]]):
                dr.line([(x - LX + H, H - (y - LY)) for x, y in P], fill=255, width=1)
    dt = distance_transform_edt(np.array(im) == 0)
    global DT; DT = dt
    pts = []
    for r in RAW_ROADS:
        P = dq(r['p'])
        for i in range(len(P) - 1):
            a, b = P[i], P[i + 1]; m = int(math.hypot(b[0] - a[0], b[1] - a[1]) // 3) + 1
            for k in range(m):
                x = a[0] + (b[0] - a[0]) * k / m - LX; y = a[1] + (b[1] - a[1]) * k / m - LY
                if abs(x) < H - 60 and abs(y) < H - 60: pts.append((x, y, r['w'] / 2))
    if len(pts) < 300: return 0.0, 0.0
    pts = np.array(pts)
    # house plots as a mask: a road centreline must never run through a plot (1689 Rawda got (-6,-40) and the arc road
    # crossed the plot itself), so points that land inside a plot cost a lot
    pm = Image.new('L', (2 * H, 2 * H), 0); dp = ImageDraw.Draw(pm)
    for p in plots:
        if abs(p[1] - LX) < H + 60 and abs(p[2] - LY) < H + 60:
            Q = [(x - LX + H, H - (y - LY)) for x, y in dq(p[6])]
            if len(Q) > 2: dp.polygon(Q, fill=255)
    pm = np.array(pm) > 0
    def score(dx, dy):
        r = (H - pts[:, 1] - dy).astype(int); c = (pts[:, 0] + dx + H).astype(int)
        return np.minimum(dt[r, c], pts[:, 2]).mean() - 6.0 * pm[r, c].mean()
    base = score(0, 0); grid = {}
    for dx in range(-40, 41, 2):
        for dy in range(-40, 41, 2): grid[(dx, dy)] = score(dx, dy)
    top = max(grid.values())
    # the best score, but among near-equal ones the SMALLEST shift (a street grid repeats: big shifts alias onto the next street)
    near = [k for k, v in grid.items() if v >= top - 0.03 * abs(top) - 0.02]
    bx, by = min(near, key=lambda k: math.hypot(*k))
    best = (score(bx, by), bx, by)
    for dx in range(bx - 1, bx + 2):
        for dy in range(by - 1, by + 2):
            v = score(dx, dy)
            if v > best[0] + 1e-9: best = (v, dx, dy)
    # only trust a clear improvement, never a shift at the edge of the search
    if best[0] <= base * 1.1 + 0.05 or max(abs(best[1]), abs(best[2])) >= 40: return 0.0, 0.0
    return float(best[1]), float(best[2])
RAW_ROADS = load('oroads'); DT = None
SDX, SDY = overture_shift()
oroads = [(r['w'], [(round(a - LX + SDX, 1), round(b - LY + SDY, 1)) for a, b in dq(r['p'])]) for r in RAW_ROADS]
oroads = [(w, P) for w, P in oroads if any(abs(x) < R + 200 and abs(y) < R + 200 for x, y in P)]
roads_near = [P for P in L['road'] if near(P, cx, cy, 200)] + [P for w, P in oroads if near(P, cx, cy, 400)]

# facade = open edge (no neighbour plot behind it) closest to a road
best = None; edges = []; cands_f = []
for i in range(len(PLOT)):
    a, b = PLOT[i], PLOT[(i + 1) % len(PLOT)]
    ln = math.hypot(b[0] - a[0], b[1] - a[1])
    if ln < 3: continue
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    nx, ny = (b[1] - a[1]) / ln, -(b[0] - a[0]) / ln
    if pip(mx + nx * 0.5, my + ny * 0.5, PLOT): nx, ny = -nx, -ny
    blocked = any(pip(mx + nx * 4, my + ny * 4, Q) for Q in neigh) or any(pip(mx + nx * 9, my + ny * 9, Q) and area(Q) < 30000 for Q in neigh)
    if DI == Z17: blocked = blocked or any(pip(mx + nx * 12.5, my + ny * 12.5, Q) for Q in neigh)  # 10-11 m footpaths between plots there are not streets (streets are 17 m+)
    rd = min([line_d(mx + nx * 10, my + ny * 10, Q) for Q in roads_near] or [999])
    score = (0 if not blocked else 1000) + rd - ln * 0.3
    edges.append({'i': i, 'len': round(ln, 1), 'n': [round(nx, 4), round(ny, 4)], 'open': not blocked, 'road_d': round(rd, 1)})
    cands_f.append((score, i, nx, ny, ln))

import overrides as OVM
BUILT = GD.Built([PLOT] + [[loc(x, y) for x, y in dq(p[6])] for p in plots if p is not P0 and abs(p[1] - LX) < 1000 and abs(p[2] - LY) < 1000 and 50 < p[3] < 5000 and len(p[6]) >= 6 and not (len(p) > 7 and p[7] == 1)])

# ---------- «غير ملتصق»: extra land beside a corner plot -> private garden ----------
# On the engineering map the extra piece is an unnumbered strip between the plot line and the service lane / curb:
# a ray going out of that side crosses the sidewalk line, the far side of the strip and the curb within ~14 m
# (a plain street side crosses only the curb, then the far curb 10+ m away). Shown only when the person writes
# «غير ملتصق/ملتصقة» (any field: district, plot, notes) or sends detached=yes.
# His feature notes («ملف القطعة») and edits count too: «غير ملتصقة بجنينة», «معاها جنينة خاصة»... A garden that is only near
# the plot («قريبة من حديقة», «قدام جنينة عامة») is not its own garden; «بلاش جنينة» / «شيل الحديقة» removes it. The last word wins.
GW = r'(?:جنينه|حديقه)'
def garden_words(texts):
    det, gar = False, None
    for t in texts:
        for c in re.split(r'[\n،,؛;.]+', ar_norm(str(t))):
            if re.search(r'(?:غير|مش)\s*(?:ملت?ص[قك]|ملاصق|لازق)', c): det = True
            if not re.search(GW, c): continue
            if re.search(r'(?:مفيش|مافيش|ما فيش|من غير|بدون|بلاش|شيل|الغي|احذف|امسح|مش عايز|لا يوجد|مافيهاش|مش)\s+(?:\S+\s+)?(?:ال|ب|بال|لل)?' + GW, c) and not re.search(r'مش\s+(?:ملت?ص[قك]|ملاصق|لازق)', c): gar = False
            elif re.search(r'(?:ملت?ص[قك]|ملاصق|لازق)\S*\s+(?:ب|ل|بال|لل)?' + GW, c): gar = True
            elif re.search(r'قريب|قدام|امام|جنب|بجوار|علي|تطل|مقابل|عام|بعد|خطوات', c): continue
            elif re.search(r'(?:^|\s)ب' + GW + r'|(?:معاها|ليها|لها|فيها|بها|مع)\s+' + GW + r'|' + GW + r'\s+(?:خاصه|جانبيه|اضافيه|للقطعه|تابعه)|(?:ارسم|ضيف|اضف|حط)\s+(?:ال)?' + GW + r'|مساحه\s.*' + GW, c): gar = True
    return det, gar
WORD_DET, WORD_GARDEN = garden_words([*DOS.get('texts', []), A.edits])
DETACHED = WORD_DET or bool(WORD_GARDEN) or bool(re.search(r'غير\s*ملت?ص[قك]|منفصل|detached', ' '.join([A.plot, A.district, A.mujawara, A.detached]))) or A.detached.strip().lower() in ('yes', 'y', '1', 'true', 'نعم', 'اه', 'أيوه')
SEGS = [(P[k], P[k + 1]) for key in ('parcel', 'road') for P in L[key] if near(P, cx, cy, 60) for k in range(len(P) - 1)]
def ray_hits(px, py, nx, ny, mx=16):
    out = []
    for a, b in SEGS:
        ex, ey = b[0] - a[0], b[1] - a[1]; den = nx * ey - ny * ex
        if abs(den) < 1e-9: continue
        s_ = ((a[0] - px) * ey - (a[1] - py) * ex) / den; t_ = ((a[0] - px) * ny - (a[1] - py) * nx) / den
        if 0 <= t_ <= 1 and 0.4 < s_ < mx: out.append(s_)
    out.sort(); dd = []
    for h in out:  # merge lines drawn twice
        if not dd or h - dd[-1] > 0.6: dd.append(h)
    return dd
def strip_of(e):
    i = e['i']; a, b = PLOT[i], PLOT[(i + 1) % len(PLOT)]; nx, ny = e['n']; hs = []
    for t in (0.2, 0.35, 0.5, 0.65, 0.8):
        hs.append(ray_hits(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, nx, ny))
    three = [h for h in hs if len(h) >= 3 and h[0] <= 4.5 and 2.5 <= h[1] - h[0] <= 8 and h[2] - h[1] <= 5]
    two = [h for h in hs if len(h) >= 2 and 3 <= h[1] <= 14]
    if len(three) >= 3: dep, strong = sorted(h[1] for h in three)[len(three) // 2], True
    elif len(two) >= 3: dep, strong = sorted(h[1] for h in two)[len(two) // 2], False
    else:
        one = [h[0] for h in hs if h and 2 <= h[0] <= 12]
        if len(one) < 3: return None
        dep, strong = sorted(one)[len(one) // 2], False
    # no road centreline may run through the strip: that would be the street itself
    mx_, my_ = (a[0] + b[0]) / 2 + nx * dep / 2, (a[1] + b[1]) / 2 + ny * dep / 2
    rd_ = min([line_d(mx_, my_, P) - w / 2 for w, P in oroads if near(P, cx, cy, 120)] or [99])
    # (OSM roads sit 10-30 m off the engineering map, so they only veto a weak pattern)
    if rd_ < 0.5 and not strong: return None
    return {'i': i, 'depth': round(dep, 1), 'strong': strong, 'len': e['len'], 'n': e['n']}
GARDEN = None
if sum(1 for e in edges if e['open']) >= 2:  # only corner plots have a free side
    strips = [st for st in (strip_of(e) for e in edges if e['open'] and e['len'] >= 5) if st]
    strips.sort(key=lambda st: (not st['strong'], -st['len']))
    # only when the person says so: a wide boulevard's double sidewalk lines look the same on the map
    if strips and DETACHED and WORD_GARDEN is not False: GARDEN = strips[0]
    if not GARDEN and WORD_GARDEN:
        # he says there is a garden but the map draws no strip: a narrow one on the free side that is not the main frontage
        front = min(cands_f, key=lambda c: c[0])[1]
        side = max((e for e in edges if e['open'] and e['i'] != front and e['len'] >= 5), key=lambda e: e['len'], default=None)
        if side: GARDEN = {'i': side['i'], 'depth': 3.0, 'strong': False, 'len': side['len'], 'n': side['n']}
# Islam (Dec 17): when he writes «غير ملتصقة» it IS detached, even if the map shows no extra strip: never stop or warn.
# Detached = no planned buildings next to it; the open space around it is the benefit, shown as a chip.
DETACHED_NOSTRIP = bool(DETACHED and not GARDEN)
garden_poly = []
if GARDEN:
    i = GARDEN['i']; a, b = PLOT[i], PLOT[(i + 1) % len(PLOT)]; nx, ny = GARDEN['n']; dep = GARDEN['depth']
    garden_poly = [list(a), list(b), [round(b[0] + nx * dep, 2), round(b[1] + ny * dep, 2)], [round(a[0] + nx * dep, 2), round(a[1] + ny * dep, 2)]]
# the facade is a street side, never the garden side (when the plot has another open side)
n_open = sum(1 for e in edges if e['open'])
best = min(cands_f, key=lambda c: c[0] + (800 if GARDEN and c[1] == GARDEN['i'] and n_open >= 2 else 0))
_, fi, fnx, fny, flen = best
# a street side drawn as 2+ nearly straight pieces (slight bend at a curb point) is one frontage
def _dir(k):
    a, b = PLOT[k % len(PLOT)], PLOT[(k + 1) % len(PLOT)]; l = math.hypot(b[0] - a[0], b[1] - a[1])
    return ((b[0] - a[0]) / l, (b[1] - a[1]) / l, l) if l else (0, 0, 0)
d0 = _dir(fi)
for step in (1, -1):
    k = fi + step
    while abs(k - fi) < len(PLOT) - 1:
        dx, dy, l = _dir(k)
        if dx * d0[0] + dy * d0[1] < math.cos(math.radians(12)): break
        flen += l; k += step
EDGE_PTS = {e['i']: (PLOT[e['i']], PLOT[(e['i'] + 1) % len(PLOT)]) for e in edges}  # before the reorder below
# reorder polygon so that edge (0 -> 1) is the facade
PLOT = PLOT[fi:] + PLOT[:fi]
bearing = (math.degrees(math.atan2(fnx, fny)) + 360) % 360
DIRS = ['شمالية', 'شمالية شرقية', 'شرقية', 'جنوبية شرقية', 'جنوبية', 'جنوبية غربية', 'غربية', 'شمالية غربية']
face_name = DIRS[int((bearing + 22.5) // 45) % 8]
depth = AREA / flen if flen else 0
corner = sum(1 for e in edges if e['open']) >= 2
# corner plot: name both street sides (the two longest open edges, different directions)
face_names = [face_name]
if corner:
    for e in sorted([e for e in edges if e['open'] and e['i'] != fi and e['len'] >= 5 and not (GARDEN and e['i'] == GARDEN['i'])], key=lambda e: (e['road_d'] - e['len'] * 0.3)):
        nm = DIRS[int(((math.degrees(math.atan2(e['n'][0], e['n'][1])) + 360) % 360 + 22.5) // 45) % 8]
        if nm not in face_names: face_names.append(nm); break
face_label = ' و'.join(face_names)
# the corner itself (for the half-circle mark): the plot vertex between the facade side and the other free side
corner_pt = None
if corner:
    other = next((e for e in edges if GARDEN and e['i'] == GARDEN['i'] and e['i'] != fi), None) or \
        next((e for e in sorted([e for e in edges if e['open'] and e['i'] != fi and e['len'] >= 5], key=lambda e: (e['road_d'] - e['len'] * 0.3))
              if abs(e['n'][0] * fnx + e['n'][1] * fny) < 0.7), None)
    if other:
        bx_, by_ = fnx + other['n'][0], fny + other['n'][1]; bl_ = math.hypot(bx_, by_) or 1; bx_, by_ = bx_ / bl_, by_ / bl_
        v = max(PLOT, key=lambda q: q[0] * bx_ + q[1] * by_)
        corner_pt = {'x': round(v[0], 2), 'y': round(v[1], 2), 'dir': [round(bx_, 4), round(by_, 4)]}

# ---------- district ----------
dpoly = []
if DI >= 0:
    for d in load('districts'):
        if d['i'] == DI: dpoly = [loc(x, y) for x, y in dq(d['p'])]

# ---------- services ----------
# Sources: DXF labels + Overture (city pack), plus city/services_extra.json = services typed in by hand from the
# official neighbourhood maps (many neighbourhoods have no service labels in the DXF), plus --landmarks from the request.
svc = [s_ for s_ in load('services') if not re.search(r'خط\s*صر', s_['name'])]  # «خط صرف صحي» (a sewage line) was read as a health unit
if os.path.exists(f'{C}/services_extra.json'): svc += json.load(open(f'{C}/services_extra.json', encoding='utf-8'))
# big blocks with NO plot numbers between the streets = service / open land of the neighbourhood (e.g. the «خدمات»
# triangle in front of 576 النرجس 7, which the DXF does not name). Added as «منطقة خدمات» unless a named service or a
# green area already sits in it.
EMPTY = []
for a_, nl, P in cblocks:
    if nl or a_ < 1500 or a_ > 120000 or GD.is_strip(P): continue  # a long thin shape = road median / verge
    bx, by = OVM.label_point(P)  # always inside the land, whatever its shape
    if math.hypot(bx - cx, by - cy) > 1500: continue
    if any(len(g) > 2 and pip(bx, by, g) for g in L['green']): continue
    named = [s_ for s_ in svc if pip(s_['x'] - LX, s_['y'] - LY, P)]
    EMPTY.append((a_, bx, by, P, named))
    if named: continue
    svc.append({'k': 'services', 'i': '🏛️', 'name': 'منطقة خدمات', 'x': bx + LX, 'y': by + LY, 'src': 'map-block', 'block_m2': a_})
AR_NAMES = {'Al Ryada University': 'جامعة الريادة', 'Sadat City University': 'جامعة مدينة السادات', 'University of Sadat City': 'جامعة مدينة السادات'}
CAT_AR = {'school': 'مدرسة', 'uni': 'جامعة', 'mosque': 'مسجد', 'nursery': 'حضانة', 'health': 'وحدة صحية', 'club': 'نادي رياضي', 'green': 'حديقة', 'market': 'منطقة تجارية', 'police': 'قسم شرطة', 'services': 'منطقة خدمات'}
PRIO = ['mosque', 'school', 'nursery', 'health', 'market', 'club', 'uni', 'police', 'services']  # greens come from the map polygons below
MAX_SVC = 5
fmt_d = GD.fmt_d
def as_pick(s, x, y, d, mine=False):
    nm = s['name']
    if not re.search(r'[؀-ۿ]', nm): nm = AR_NAMES.get(nm, CAT_AR.get(s['k'], nm))
    nm = GD.clean_name(nm)
    return {'key': s['k'], 'name': nm, 'icon': s['i'], 'km': fmt_d(round(d)), 'm': round(d), 'x': round(x, 1), 'y': round(y, 1), 'src': s['src'], 'mine': mine}
near_by_cat = {}
for s in svc:
    x, y = s['x'] - LX, s['y'] - LY; d = math.hypot(x - cx, y - cy)
    if d > 1500 or d < 25: continue
    if s['k'] not in near_by_cat or d < near_by_cat[s['k']][0]: near_by_cat[s['k']] = (d, s, x, y)
# nearest one of each kind, in the order people ask about (mosque, school, nursery, health, shops, ...)
pick = [as_pick(s, x, y, d) for k in PRIO if k in near_by_cat for d, s, x, y in [near_by_cat[k]]][:MAX_SVC]
pick.sort(key=lambda p: p['m'])
# places the person asked for (e.g. the university) always come last, whatever the distance
# the district's big services zone (mall, post office, youth centre...): the largest cluster of services within 1.5 km
taken = {(round(p['x']), round(p['y'])) for p in pick}
SV = []
for s_ in svc:
    x, y = s_['x'] - LX, s_['y'] - LY; d = math.hypot(x - cx, y - cy)
    if 60 < d < 1500 and s_['k'] != 'green': SV.append((x, y, d, s_))
best_z = None
for x0, y0, _, _ in SV:
    mem = [t for t in SV if math.hypot(t[0] - x0, t[1] - y0) < 260]
    names = {t[3]['name'] for t in mem}
    fresh = {t[3]['name'] for t in mem if (round(t[0]), round(t[1])) not in taken}
    sc = len(fresh) - math.hypot(x0 - cx, y0 - cy) / 500
    if len(names) >= 4 and len(fresh) >= 3 and (best_z is None or sc > best_z[0]): best_z = (sc, mem)
# a big service block close by (Islam: the «خدمات» block in front of 576 النرجس 7 serves the whole district) beats a far cluster
# Islam's rules (Dec 17): «أكبر منطقة خدمات» = the block with mosque, schools, institutes, malls, nursery, hospital;
# «قريب من منطقة خدمات» / an edit naming the empty area = the NEAREST empty block. His saved edits (--edits) are read here.
EDN = ar_norm(A.edits)
ED_ZONE = 'خدمات' in EDN and any(w in EDN for w in ('فارغ', 'فاضي', 'قدام', 'امام', 'كبير', 'مقابل', 'الجزء', 'منطقه', 'المساحه', 'قريب', 'جنب', 'بجوار'))
# «2 شارع رئيسي» / «شارع 2 رئيسي» name a numbered street of the preview map (read below), not the facade street
EDN_M = re.sub(r'(شارع[ \t]*(رقم\s*)?)?[0-9٠-٩]{1,2}\s*[:=\-–]?\s*(هو|ده|يبقي)?\s*(ال)?(شارع\s*)?(ال)?رئيسي', ' ', EDN)
# … and «الخط الأحمر شارع رئيسي» names a line drawn on his image (read below)
EDN_M = re.sub(r'[^،,.\n؛]*(احمر|اصفر|ازرق|اخضر|برتقا|اورنج|لبني|سماوي|بنفسجي|موف|بمبي|وردي|حمرا|صفرا|زرقا|خضرا|دهبي)[^،,.\n؛]*', ' ', EDN_M)
# «الشارع الرئيسي المتجه الى المحور» describes a road of the area, it does not say the plot stands on it
EDN_M = re.sub(r'شارع\s*(ال)?رئيسي\s*(ال)?(متجه|رايح|مودي|موصل|واصل|طالع|فاصل)[^،,.\n؛]*', ' ', EDN_M)
ED_MAIN = bool(re.search(r'شارع\s*(ال)?رئيسي', EDN_M)) and not re.search(r'(مش|ليس|غير)\s*(شارع\s*)?(ال)?رئيسي', EDN_M)
EDITS_DONE = []
if WORD_GARDEN is False: EDITS_DONE.append('من غير جنينة')
elif WORD_DET or WORD_GARDEN:
    DOSSIER_DONE.append('غير ملتصقة: الجنينة هتترسم جنب القطعة' if GARDEN else 'غير ملتصقة: هتتكتب وتتقال، بس مفيش جنب فاضي على الخريطة أرسم فيه الجنينة')
# open land with no curb block at all (e.g. the wide empty band in front of 576 النرجس 7 that serves the whole
# district): street space wider than any street (> 22 m from every block) grown back to its edges
def open_lands():
    try:
        import numpy as np
        from scipy import ndimage
    except Exception: return []
    RES = 3.0; HW = 700; N_ = int(2 * HW / RES); x0, y0 = cx - HW, cy - HW
    im = Image.new('L', (N_, N_), 0); d_ = ImageDraw.Draw(im)
    for a_, nl, P in cblocks:
        xs_ = [q[0] for q in P]; ys_ = [q[1] for q in P]
        if max(xs_) < x0 or min(xs_) > x0 + 2 * HW or max(ys_) < y0 or min(ys_) > y0 + 2 * HW: continue
        d_.polygon([((x - x0) / RES, (y0 + 2 * HW - y) / RES) for x, y in P], fill=1)
    d_.polygon([((x - x0) / RES, (y0 + 2 * HW - y) / RES) for x, y in PLOT], fill=1)
    # every numbered plot and green area of the map counts as built land (old districts have no curb blocks everywhere)
    for p_ in plots:
        if abs(p_[1] - LX - cx) < HW + 60 and abs(p_[2] - LY - cy) < HW + 60 and len(p_[6]) >= 6:
            d_.polygon([((x - x0) / RES, (y0 + 2 * HW - y) / RES) for x, y in [loc(*q) for q in dq(p_[6])]], fill=1)
    for G in L['green']:
        if len(G) > 2: d_.polygon([((x - x0) / RES, (y0 + 2 * HW - y) / RES) for x, y in G], fill=1)
    free = ~np.array(im, dtype=bool)
    if free.all(): return []
    dt = ndimage.distance_transform_edt(free) * RES
    lab, k = ndimage.label(dt > 22)
    out = []
    pr, pc = (y0 + 2 * HW - cy) / RES, (cx - x0) / RES
    for i in range(1, k + 1):
        core = lab == i
        reg = ndimage.binary_dilation(core, iterations=int(22 / RES) + 1) & free
        a_ = float(reg.sum()) * RES * RES
        if a_ < 4000: continue
        dist, (ir, ic) = ndimage.distance_transform_edt(~reg, return_indices=True)
        # gap = from the plot outline to the region
        g = float(min(dist[min(N_ - 1, max(0, int((y0 + 2 * HW - y) / RES))), min(N_ - 1, max(0, int((x - x0) / RES)))] for x, y in PLOT)) * RES
        if g > 300: continue
        r0, c0 = int(round(pr)), int(round(pc)); r0, c0 = min(N_ - 1, max(0, r0)), min(N_ - 1, max(0, c0))
        b_ = (x0 + (ic[r0, c0] + 0.5) * RES, y0 + 2 * HW - (ir[r0, c0] + 0.5) * RES)
        deep = core & (dt > 40) if (core & (dt > 40)).any() else core
        rr, cc = np.nonzero(deep); j = int(np.argmin((rr - pr) ** 2 + (cc - pc) ** 2))
        out.append((a_, float(x0 + (cc[j] + 0.5) * RES), float(y0 + 2 * HW - (rr[j] + 0.5) * RES), None, [], {'gap': g, 'pt': (float(b_[0]), float(b_[1])), 'mask': (x0, y0 + 2 * HW, RES, reg), 'land': (x0, y0 + 2 * HW, RES, ndimage.binary_dilation(core, iterations=int(13 / RES)) & free)}))
    return out
try: OPEN_ALL = [] if A.safe else open_lands()
except Exception as ex_:
    print('open-land search skipped:', repr(ex_), file=sys.stderr); OPEN_ALL = []
OPEN = OPEN_ALL if ED_ZONE else []  # open land counts only when the person said the plot is near a services zone
GAP = {}
def gap_of(e):
    if e[3] is None: return e[5]['gap']
    k = id(e)
    if k not in GAP: GAP[k] = poly_gap(PLOT, e[3])
    return GAP[k]
# ---------- the person's overrides: lettered blocks / numbered streets of the preview map, and his drawings ----------
GREEN_POLYS = [P for P in L['green'] if len(P) > 2] + [[(a - LX + SDX, c - LY + SDY) for a, c in dq(g)] for g in load('ogreen')]
CANDS = OVM.block_candidates(EMPTY, OPEN_ALL, GREEN_POLYS, PLOT, cx, cy, gap_of)
STREETS = OVM.find_streets(cblocks, oroads, cx, cy)
EPSG0 = (LX + OX, LY + OY)
OV = {'zone': None, 'green': None, 'main': None, 'route': None}
NOTZONE = []
MARK_NOTES = [AREA_NOTE] if AREA_NOTE else []
def named_in(P): return [s_ for s_ in svc if s_.get('src') != 'map-block' and pip(s_['x'] - LX, s_['y'] - LY, P)]
for kind, c in OVM.parse_text(A.edits, CANDS, STREETS, EPSG0):
    if kind == 'notzone':
        NOTZONE.append(c)
        if OV['zone'] is c: OV['zone'] = None
        EDITS_DONE.append(f'{c["letter"]} مش منطقة خدمات')
    elif kind in ('zone', 'green'):
        OV[kind] = c; other = 'green' if kind == 'zone' else 'zone'
        if OV[other] is c: OV[other] = None
    elif kind == 'main': OV['main'] = {'line': c['line'], 'num': c['num']}
DOS_MARKS = []
for it in DOS_ITEMS:
    if is_preview_photo(it['path']): it['role'] = 'drawing'; DOS_MARKS.append(it['path'])
for mp in [q.strip() for q in A.marks.split(';') if q.strip()] + DOS_MARKS:
    strokes, prob = OVM.read_marks(mp, cx, cy)
    if prob: MARK_NOTES.append(prob)
    for st in strokes:
        mean = OVM.mark_meaning(st, A.edits); cname = OVM.COLORS.get(st['color'], '')
        if mean in ('zone', 'green'):
            # snap to the lettered block(s) his shading covers (real outlines and distances), else his drawing itself
            inside = [c for c in CANDS if pip(c['pt'][0], c['pt'][1], st['pts'])]
            if inside: c = max(inside, key=lambda c: c['a'])
            else:
                lp = OVM.label_point(st['pts']); c = {'kind': 'drawn', 'e': None, 'P': st['pts'], 'a': st['m2'], 'pt': lp, 'letter': 'رسمك'}
            OV[mean] = c
            EDITS_DONE.append(f'المظلل {cname} = ' + ('منطقة الخدمات' if mean == 'zone' else 'مسطح أخضر'))
        elif mean == 'main':
            pts = st['pts']; best = None
            for r in STREETS:  # his line follows a numbered street -> that street's real line
                ok = sum(1 for x, y in pts if OVM.line_dist(x, y, r['line']) < 22)
                if ok >= 0.6 * len(pts) and (best is None or ok > best[0]): best = (ok, r)
            OV['main'] = {'line': best[1]['line'], 'num': best[1]['num']} if best else {'line': pts, 'drawn': True}
            EDITS_DONE.append(f'الخط {cname} = الشارع الرئيسي')
        elif mean == 'route':
            pts = st['pts']
            if math.hypot(pts[-1][0] - cx, pts[-1][1] - cy) < math.hypot(pts[0][0] - cx, pts[0][1] - cy): pts = pts[::-1]
            OV['route'] = pts; EDITS_DONE.append(f'الخط {cname} = مسار الطريق')
if NOTZONE:
    bad = {id(c['e']) for c in NOTZONE if c['e'] is not None}
    EMPTY = [e for e in EMPTY if id(e) not in bad]; OPEN = [e for e in OPEN if id(e) not in bad]
    svc = [s_ for s_ in svc if not (s_.get('src') == 'map-block' and any(c['e'] is not None and c['e'][3] is not None and pip(s_['x'] - LX, s_['y'] - LY, c['e'][3]) for c in NOTZONE))]
OVZ = None
if OV['zone']:
    c = OV['zone']
    OVZ = c['e'] if c['e'] is not None else (c['a'], c['pt'][0], c['pt'][1], [tuple(q) for q in c['P']], named_in(c['P']))
    if c['kind'] != 'drawn': EDITS_DONE.append(f'{c["letter"]} = منطقة الخدمات')
    ED_ZONE = True
ZC = [e for e in EMPTY if math.hypot(e[1] - cx, e[2] - cy) < 600] + OPEN
adj = [e for e in ZC if gap_of(e) <= 60 and e[0] >= 1500]
if OVZ is not None:
    big = OVZ
elif adj:  # right across the street: the biggest one is the district's services zone
    big = max(adj, key=lambda e: e[0])
elif ED_ZONE:  # the person said it is near a services zone: the nearest empty area
    big = min(ZC, key=lambda e: (round(gap_of(e) / 15), -e[0]), default=None)
else:
    big = max((e for e in EMPTY if math.hypot(e[1] - cx, e[2] - cy) < 300 and e[0] >= 4000), key=lambda e: e[0], default=None)
if big and ED_ZONE and OVZ is None: EDITS_DONE.append('المساحة الفاضية قدام القطعة = منطقة الخدمات')
FRONT_GAP = gap_of(big) if big else 1e9
# measured distance plot -> services land (Islam: never say «right in front» unless it is; show the real metres).
# Open land has no curb on its side, so add a street width (~15 m) to the gap measured to our own curb.
ZONE_D = (FRONT_GAP + (15 if big[3] is None else 0)) if big else 1e9
FRONT = big is not None and FRONT_GAP <= 60  # the services zone is right across the street from the plot
ZONE_ITEMS = ['مسجد', 'مدارس', 'معاهد', 'حضانة', 'مولات', 'مستشفى']
if big: best_z = None
elif not best_z: big = max((e for e in EMPTY if math.hypot(e[1] - cx, e[2] - cy) < 1200 and e[0] >= 6000), key=lambda e: e[0], default=None)
if not best_z and EMPTY:
    if big:
        pick = [p_ for p_ in pick if not (p_['src'] == 'map-block' and abs(p_['x'] - big[1]) < 1 and abs(p_['y'] - big[2]) < 1)]
        z = as_pick({'k': 'zone', 'i': '🏛️', 'name': 'منطقة الخدمات الرئيسية', 'src': 'map-block'}, big[1], big[2], max(10, ZONE_D if ZONE_D < 1e8 else math.hypot(big[1] - cx, big[2] - cy)))
        inside = []
        for s_ in (big[4] if len(big) > 4 else []):
            nm_ = s_['name'] if re.search(r'[\u0600-\u06FF]', s_['name']) else CAT_AR.get(s_['k'], '')
            if nm_ and nm_ not in inside and nm_ not in ('منطقة خدمات', 'خدمات'): inside.append(nm_)
        z['items'] = (inside + [t for t in ZONE_ITEMS if not any(t[:3] in q for q in inside)])[:6]; z['block_m2'] = big[0]
        if FRONT: z['front'] = True  # across the street: the card says «على بعد N م بس» with the measured distance
        pick.append(z); pick.sort(key=lambda p: p['m'])
if best_z:
    mem = best_z[1]; zx = sum(t[0] for t in mem) / len(mem); zy = sum(t[1] for t in mem) / len(mem); zd = math.hypot(zx - cx, zy - cy)
    items = []
    for t in sorted(mem, key=lambda t: PRIO.index(t[3]['k']) if t[3]['k'] in PRIO else 99):
        nm = t[3]['name'] if re.search(r'[\u0600-\u06FF]', t[3]['name']) else CAT_AR.get(t[3]['k'], '')
        if nm and nm not in items and nm not in ('منطقة خدمات', 'خدمات'): items.append(nm)
    z = as_pick({'k': 'zone', 'i': '🏛️', 'name': 'منطقة الخدمات الرئيسية', 'src': 'map'}, zx, zy, zd); z['items'] = items[:5]
    pick.append(z); pick.sort(key=lambda p: p['m'])
# outline of the services land (lit on the map in the video) and a marker point well inside it, never on top of the plot's pin
ZONE_POLY = []
zst = next((p_ for p_ in pick if p_['key'] == 'zone' and p_['src'] == 'map-block'), None)
if zst and big is not None:
    if big[3] is not None: ZONE_POLY = [tuple(q) for q in big[3]]
    elif big[5].get('land'):
        import numpy as np
        zx0, zy0, zr, land = big[5]['land']; rr, cc = np.ogrid[:land.shape[0], :land.shape[1]]
        land = land & ((zx0 + cc * zr - cx) ** 2 + (zy0 - rr * zr - cy) ** 2 < 280 ** 2)
        from scipy import ndimage
        lab_, k_ = ndimage.label(ndimage.binary_opening(land, iterations=2))
        if k_:
            j_ = 1 + int(np.argmax(ndimage.sum(land, lab_, range(1, k_ + 1))))
            ring_ = OVM._trace(lab_ == j_)
            if len(ring_) > 8: ZONE_POLY = OVM.rdp([(zx0 + (c + 0.5) * zr, zy0 - (r_ + 0.5) * zr) for r_, c in ring_], 4.0)
    if len(ZONE_POLY) > 2 and pip(cx, cy, ZONE_POLY): ZONE_POLY = []
def clearance(x, y, P): return min(seg_d(x, y, P[i - 1], P[i]) for i in range(len(P)))
ZGRID = []
if len(ZONE_POLY) > 2:
    xs_ = [q[0] for q in ZONE_POLY]; ys_ = [q[1] for q in ZONE_POLY]; st_ = max(8.0, (max(xs_) - min(xs_)) / 45, (max(ys_) - min(ys_)) / 45)
    for i in range(1, int((max(xs_) - min(xs_)) / st_) + 1):
        for j in range(1, int((max(ys_) - min(ys_)) / st_) + 1):
            x, y = min(xs_) + i * st_, min(ys_) + j * st_
            if pip(x, y, ZONE_POLY): ZGRID.append((x, y, clearance(x, y, ZONE_POLY)))
    if ZGRID:
        want = max(95, ZONE_D + 40)
        q = max(ZGRID, key=lambda g: min(g[2], 40) - 0.3 * abs(math.hypot(g[0] - cx, g[1] - cy) - want))
        zst['x'], zst['y'] = round(q[0], 1), round(q[1], 1)
# nearest green area (park / green strip) from the map polygons
gbest = None
for g in [P for P in L['green'] if len(P) > 2] + [[(a - LX + SDX, c - LY + SDY) for a, c in dq(g)] for g in load('ogreen')]:
    ga = area(g)
    if ga < 600 or pip(cx, cy, g): continue
    for i in range(len(g) - 1):
        a, b = g[i], g[i + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; LL = dx * dx + dy * dy
        t = 0 if LL == 0 else max(0, min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / LL))
        qx, qy = a[0] + t * dx, a[1] + t * dy; d = math.hypot(qx - cx, qy - cy)
        if d < 4000 and (gbest is None or d < gbest[0]): gbest = (d, qx, qy, ga)
if OV['green']:  # the person named / shaded the green area
    G_ = OV['green']['P']
    if G_ and len(G_) > 2:
        best_ = min(((OVM._seg_d(cx, cy, G_[i], G_[(i + 1) % len(G_)]), G_[i], G_[(i + 1) % len(G_)]) for i in range(len(G_))), key=lambda t: t[0])
        a, b = best_[1], best_[2]; dx, dy = b[0] - a[0], b[1] - a[1]; LL = dx * dx + dy * dy or 1
        t = max(0, min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / LL))
        gbest = (best_[0], a[0] + t * dx, a[1] + t * dy, OV['green']['a'])
        if OV['green']['kind'] != 'drawn': EDITS_DONE.append(f'{OV["green"]["letter"]} = مسطح أخضر')
if gbest:
    d, qx, qy, ga = gbest
    gp = as_pick({'k': 'green', 'i': '🌳', 'name': 'حديقة' if ga < 15000 else 'مسطح أخضر كبير', 'src': 'map'}, qx, qy, max(d, 10)); gp['area'] = round(ga)
    pick.append(gp); pick.sort(key=lambda p: p['m'])
# nearest main road: an OSM centreline whose real width on the engineering map (curb to curb) is 20 m or more
main_roads = []
# nearest main roads: an OSM road of class secondary or wider, or a dual carriageway (two long parallel OSM lines
# 8-30 m apart, the city's main avenues have a median). Width ~ carriageway separation + one carriageway.
def closest_on(Pr, px, py):
    best = None
    for i in range(len(Pr) - 1):
        a, b = Pr[i], Pr[i + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; LL = dx * dx + dy * dy
        if LL == 0: continue
        t = max(0, min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / LL)); qx, qy = a[0] + t * dx, a[1] + t * dy; d = math.hypot(px - qx, py - qy)
        if best is None or d < best[0]: L_ = math.sqrt(LL); best = (d, qx, qy, dx / L_, dy / L_)
    return best
def plen(Pr): return sum(math.hypot(Pr[i + 1][0] - Pr[i][0], Pr[i + 1][1] - Pr[i][1]) for i in range(len(Pr) - 1))
cands = [(w, Pr, closest_on(Pr, cx, cy)) for w, Pr in oroads if len(Pr) > 1]
cands = [(w, Pr, c) for w, Pr, c in cands if c and c[0] < 700]
for w, Pr, c in sorted(cands, key=lambda t: t[2][0]):
    width = None
    if w >= 16: width = w + 6
    elif plen(Pr) > 200:
        for w2, P2, _ in cands:
            if P2 is Pr or plen(P2) < 200: continue
            c2 = closest_on(P2, c[1], c[2])
            if c2 and 7 < c2[0] < 32 and abs(c[3] * c2[3] + c[4] * c2[4]) > 0.96: width = c2[0] + w; break
    if width and not any(abs(c[3] * r['dir'][0] + c[4] * r['dir'][1]) > 0.9 and math.hypot(c[1] - r['x'], c[2] - r['y']) < 60 for r in main_roads):
        edge = min(seg_d(c[1], c[2], PLOT[i], PLOT[(i + 1) % len(PLOT)]) for i in range(len(PLOT)))
        main_roads.append({'edge': round(edge), 'on': edge <= width / 2 + 10, 'm': round(c[0]), 'width': int(round(width / 5) * 5), 'x': round(c[1], 1), 'y': round(c[2], 1), 'dir': [round(c[3], 3), round(c[4], 3)], 'line': [list(q) for q in Pr]})
        if len(main_roads) == 2: break
# the street between the plot and the services zone is a main street (Islam, Dec 17); an edit can also say the
# facade street is a main street
def street_along(pt, nx, ny, half=110):
    return [[round(pt[0] - ny * half, 1), round(pt[1] + nx * half, 1)], [round(pt[0] + ny * half, 1), round(pt[1] - nx * half, 1)]]
def side_line(e):
    return GD.side_street(EDGE_PTS[e['i']][0], EDGE_PTS[e['i']][1], e['n'], [Pr for w, Pr in oroads if near(Pr, cx, cy, 200)] + [r['line'] for r in STREETS], BUILT)
def on_line(Lx, x, y):
    c = closest_on(Lx, cx, cy) if len(Lx) > 1 else None
    return (c[1], c[2]) if c else (x, y)
def looks_at(target):
    """an open side of the plot really faces it (a neighbour's row in between = near, but not on that street)"""
    for e in [e for e in edges if e['open']] or [e for e in edges if e['i'] == fi]:
        (ax, ay), (bx_, by_) = EDGE_PTS[e['i']]
        for t in (0.1, 0.5, 0.9):
            sx, sy = ax + (bx_ - ax) * t, ay + (by_ - ay) * t
            tx, ty = target(sx, sy); l = math.hypot(tx - sx, ty - sy)
            if l < 2 or ((tx - sx) * e['n'][0] + (ty - sy) * e['n'][1]) / l > 0.6: return True
    return False
def near_of(P):
    ring = GD.densify([*P, P[0]]); return lambda x, y: min(ring, key=lambda q: math.hypot(q[0] - x, q[1] - y))
# his own words («قدام / على منطقة خدمات») are trusted; otherwise the map must show it
FACES = FRONT and (bool(re.search(r'(?:قدام|امام|قصاد|مقابل|علي)\s+(?:\S+\s+){0,2}(?:ال)?خدمات', EDN)) or looks_at(near_of(big[3]) if big[3] is not None else (lambda x, y: big[5]['pt'])))
FRONT_ST = None
if FACES:
    if big[3] is not None: d_, a_, b_ = closest_pair(PLOT, big[3])
    else:
        b_ = big[5]['pt']; a_ = min(PLOT, key=lambda q: math.hypot(q[0] - b_[0], q[1] - b_[1])); d_ = math.hypot(a_[0] - b_[0], a_[1] - b_[1])
    mx_, my_ = (a_[0] + b_[0]) / 2, (a_[1] + b_[1]) / 2; nl_ = math.hypot(b_[0] - a_[0], b_[1] - a_[1]) or 1
    nx_, ny_ = ((b_[0] - a_[0]) / nl_, (b_[1] - a_[1]) / nl_) if d_ > 1 else (fnx, fny)
    # old districts have no curb blocks: the land's edge says little about the street, the plot's own open side does
    zx_, zy_ = big[1] - cx, big[2] - cy; zl_ = math.hypot(zx_, zy_) or 1
    e_ = max((e for e in edges if e['open'] and not (GARDEN and e['i'] == GARDEN['i'])), key=lambda e: (e['n'][0] * zx_ + e['n'][1] * zy_) / zl_, default=None)
    # follow the curb of the plot's own block near the plot (shifted to the street middle) instead of a straight stub
    own = [P for _, _, P in cblocks if pip(cx, cy, P)]
    Q = min(own, key=area) if own else (big[3] or [(a_[0] - ny_ * 100, a_[1] + nx_ * 100), (a_[0] + ny_ * 100, a_[1] - nx_ * 100)]); dens = []
    for i in range(len(Q)):
        a, b = Q[i], Q[(i + 1) % len(Q)]; k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) // 6))
        dens += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    anc = a_ if own else b_  # our curb (plot's block) or the zone's curb
    i0 = min(range(len(dens)), key=lambda i: math.hypot(dens[i][0] - anc[0], dens[i][1] - anc[1]))
    c_ = dens[i0]
    if big[3] is None: sw_ = 0  # open land: no curb on the far side, width unknown
    else: sw_ = math.hypot(b_[0] - c_[0], b_[1] - c_[1]) if own else d_  # curb to curb
    half_ = sw_ / 2 if sw_ else 8
    if own: mx_, my_ = c_[0] + nx_ * half_, c_[1] + ny_ * half_
    sh = (mx_ - c_[0], my_ - c_[1]); run = [dens[i0]]
    def faces(q):  # this curb point still looks across the street toward the zone (stops at the block corners)
        tx, ty = q[0] + nx_ * 12, q[1] + ny_ * 12
        return not any(pip(tx, ty, P) for _, _, P in cblocks if abs(P[0][0] - tx) < 600 and abs(P[0][1] - ty) < 600)
    for st in (1, -1):
        k = i0; acc = 0
        while acc < 130:
            k2 = (k + st) % len(dens); acc += math.hypot(dens[k2][0] - dens[k][0], dens[k2][1] - dens[k][1]); k = k2
            if k == i0 or not faces(dens[k]): break
            run.append(dens[k]) if st == 1 else run.insert(0, dens[k])
    if len(run) < 3: run = [(c_[0] + ny_ * 60, c_[1] - nx_ * 60), c_, (c_[0] - ny_ * 60, c_[1] + nx_ * 60)]
    line_ = GD.clear_line([[round(x + sh[0], 1), round(y + sh[1], 1)] for x, y in run], BUILT, (cx, cy)) if own else []
    if not line_ and e_: line_ = side_line(e_); nx_, ny_ = e_['n']; mx_, my_ = on_line(line_, mx_, my_)
    FRONT_ST = {'edge': 0, 'on': True, 'm': round(d_ / 2), 'width': int(min(40, max(10, round(sw_ / 5) * 5))) if sw_ else 0, 'x': round(mx_, 1), 'y': round(my_, 1),
                'dir': [round(-ny_, 3), round(nx_, 3)], 'note': 'قدام منطقة الخدمات', 'line': line_}
elif ED_MAIN:
    fm = ((PLOT[0][0] + PLOT[1][0]) / 2 + fnx * 10, (PLOT[0][1] + PLOT[1][1]) / 2 + fny * 10)
    FRONT_ST = {'edge': 0, 'on': True, 'm': 10, 'width': 0, 'x': round(fm[0], 1), 'y': round(fm[1], 1), 'dir': [round(-fny, 3), round(fnx, 3)], 'note': 'قدام الواجهة', 'line': side_line(next(e for e in edges if e['i'] == fi)) or street_along(fm, fnx, fny)}
if FRONT_ST:
    if ED_MAIN: EDITS_DONE.append('الشارع اللي قدام القطعة = شارع رئيسي')
    main_roads = [FRONT_ST] + [r for r in main_roads if not (abs(r['dir'][0] * FRONT_ST['dir'][0] + r['dir'][1] * FRONT_ST['dir'][1]) > 0.9 and math.hypot(r['x'] - FRONT_ST['x'], r['y'] - FRONT_ST['y']) < 60)]
    main_roads = main_roads[:2]
# «الفاصل بين الزيتون 1 والزيتون 2»: the street between two mujawaras. Taken only when the plot's own open side looks across
# it at the other one on the engineers' outlines; then the plot really stands on it
def separator():
    nums = {'واحد': '1', 'اتنين': '2', 'اثنين': '2', 'تلاته': '3', 'ثلاثه': '3', 'اربعه': '4', 'خمسه': '5', 'سته': '6'}
    t = EDN.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))
    for a, b in nums.items(): t = re.sub(rf'(?<![\u0621-\u064A]){a}(?![\u0621-\u064A])', b, t)
    m = re.search(r'(?:فاصل|يفصل|بيفصل)\s*(?:ما\s*)?بين\s+(?:ال)?([\u0621-\u064A]+)\s*([1-9])\s*و\s*(?:(?:ال)?[\u0621-\u064A]+\s*)?([1-9])', t)
    if not m or not DNAME or re.sub('^ال', '', ar_norm(DNAME)) != re.sub('^ال', '', m.group(1)) or MUJ not in m.groups()[1:]: return None
    other = next((k for k in m.groups()[1:] if k != MUJ), None); best = None
    for e in edges:
        if not e['open']: continue
        (ax, ay), (bx_, by_) = EDGE_PTS[e['i']]; mx, my = (ax + bx_) / 2, (ay + by_) / 2
        seen = next((q['muj'] for s_ in range(10, 71, 5) for q in MUJ_POLYS if q['muj'] != MUJ and pip(mx + e['n'][0] * s_ + LX, my + e['n'][1] * s_ + LY, q['q'])), None)
        if seen != other: continue
        line = side_line(e) or street_along((mx + e['n'][0] * 8, my + e['n'][1] * 8), *e['n'])
        if best is None or plen(line) > best[0]:
            best = (plen(line), {'edge': 0, 'on': True, 'm': 10, 'width': 0, 'x': round(mx + e['n'][0] * 8, 1), 'y': round(my + e['n'][1] * 8, 1), 'dir': [round(-e['n'][1], 3), round(e['n'][0], 3)],
                                 'note': f'بين {DNAME} {m.group(2)} و{DNAME} {m.group(3)}', 'line': line})
    return best and best[1]
SEP = separator() if not FRONT_ST else None
if SEP:
    main_roads = ([SEP] + [r for r in main_roads if math.hypot(r['x'] - SEP['x'], r['y'] - SEP['y']) > 25])[:2]
    EDITS_DONE.append('على الشارع الرئيسي ' + SEP['note'])
if OV['main']:  # the person's main street (numbered street of the preview or his drawn line)
    Lm = OV['main']['line']; best_ = None
    for i in range(len(Lm) - 1):
        a, b = Lm[i], Lm[i + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; LL = dx * dx + dy * dy
        if LL == 0: continue
        t = max(0, min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / LL)); q = (a[0] + t * dx, a[1] + t * dy)
        d = min(seg_d(q[0], q[1], PLOT[k], PLOT[(k + 1) % len(PLOT)]) for k in range(len(PLOT)))
        if best_ is None or d < best_[0]: l_ = math.sqrt(LL); best_ = (d, q, (dx / l_, dy / l_))
    if best_:
        d, q, u = best_
        OVR = {'edge': round(d), 'on': d <= 22, 'm': round(d), 'width': 0, 'x': round(q[0], 1), 'y': round(q[1], 1), 'dir': [round(u[0], 3), round(u[1], 3)],
               'note': 'قدام القطعة' if d <= 22 else '', 'line': [[round(x, 1), round(y, 1)] for x, y in Lm]}
        main_roads = [OVR] + [r for r in main_roads if not (abs(r['dir'][0] * u[0] + r['dir'][1] * u[1]) > 0.9 and math.hypot(r['x'] - q[0], r['y'] - q[1]) < 60)]
        main_roads = main_roads[:2]
        if 'num' in OV['main']: EDITS_DONE.append(f'شارع {OV["main"]["num"]} = الشارع الرئيسي')
# every main-street light must run on a street: cut away what crosses numbered plots, drop what is left without a street
ok_roads = []
for r_ in main_roads:
    r_['line'] = GD.clear_line(r_['line'], BUILT, (cx, cy))
    if not r_['line'] and OV['main'] and r_ is main_roads[0]:  # his drawn line landed on plots: take the plot side it runs along
        e_ = max((e for e in edges if e['open']), key=lambda e: abs(-e['n'][1] * r_['dir'][0] + e['n'][0] * r_['dir'][1]), default=None)
        r_['line'] = side_line(e_) if e_ else []
    if r_['line']: ok_roads.append(r_)
    else: print('street line dropped (no clear street under it):', r_.get('note') or r_['m'], file=sys.stderr)
main_roads = ok_roads
# «الشارع الرئيسي المتجه الى … الجامعه»: written on the main road that really points there
def road_words(r):
    if not re.search(r'(?:متجه|رايح|مودي|موصل|طريق)[^\n،]*جامع', EDN): return []
    u = next(((x_, y_) for _, k_, x_, y_, _ in EXTRA if k_ == 'uni'), None) or known_place('جامعة مدينة السادات')
    return ['في اتجاه الجامعة'] if u and abs((u[0] - cx) * r['dir'][0] + (u[1] - cy) * r['dir'][1]) > 0.85 * math.hypot(u[0] - cx, u[1] - cy) else []
for r_ in main_roads:
    w_ = road_words(r_)
    if w_: r_['words'] = w_; EDITS_DONE.append('الشارع الرئيسي ' + ' و'.join(w_))
# zone right in front: far map services (1 km+) would wrongly say the services are far -> keep only near ones,
# greens and the places the person asked for (added below)
if FRONT:
    pick = [p_ for p_ in pick if p_['key'] in ('zone', 'green') or p_['m'] <= 600]
# always show the nearest services block of the map (other than the main zone) and the nearest green, with distances
nb = None
for e in EMPTY:
    if big is not None and e is big: continue
    g_ = gap_of(e)
    if g_ < 800 and (nb is None or g_ < nb[0]): nb = (g_, e)
if nb and not any(p_['src'] == 'map-block' and p_['key'] != 'zone' and abs(p_['x'] - nb[1][1]) < 1 and abs(p_['y'] - nb[1][2]) < 1 for p_ in pick):
    pick = [p_ for p_ in pick if not (p_['src'] == 'map-block' and p_['key'] != 'zone')]
    q_ = as_pick({'k': 'services', 'i': '🏛️', 'name': 'منطقة خدمات', 'src': 'map-block'}, nb[1][1], nb[1][2], max(10, nb[0])); q_['nearest_block'] = True
    pick.append(q_)
elif nb:
    for p_ in pick:
        if p_['src'] == 'map-block' and p_['key'] != 'zone' and abs(p_['x'] - nb[1][1]) < 1 and abs(p_['y'] - nb[1][2]) < 1: p_.update({'m': round(max(10, nb[0])), 'km': fmt_d(round(max(10, nb[0])))})
# the distance is measured to the near side of the land, so its marker stands there too: the middle of a big block
# can be 600 m further than the number written on it
if nb and nb[1][3]:
    for p_ in pick:
        if p_['src'] == 'map-block' and p_['key'] != 'zone' and abs(p_['x'] - nb[1][1]) < 1 and abs(p_['y'] - nb[1][2]) < 1:
            p_['x'], p_['y'] = GD.near_spot(cx, cy, nb[1][3], (p_['x'], p_['y']))
pick.sort(key=lambda p: p['m'])
# route from the plot to the main road along the streets (shown as a moving light / car in the video)
ROUTE = []
def street_route(sx, sy, gx, gy, M=160):
    if A.safe: return []
    try:
        import numpy as np
        from scipy import ndimage
        from scipy.sparse import csr_matrix
        from scipy.sparse.csgraph import dijkstra
    except Exception: return []
    RES = 2.0; x0 = min(sx, gx) - M; y0 = min(sy, gy) - M; W_ = int((max(sx, gx) + M - x0) / RES); H_ = int((max(sy, gy) + M - y0) / RES)
    if W_ * H_ > 700_000: return []
    im = Image.new('L', (W_, H_), 0); d_ = ImageDraw.Draw(im)
    for a_, nl, P in cblocks:
        xs_ = [q[0] for q in P]; ys_ = [q[1] for q in P]
        if max(xs_) < x0 or min(xs_) > x0 + W_ * RES or max(ys_) < y0 or min(ys_) > y0 + H_ * RES: continue
        d_.polygon([((x - x0) / RES, (y0 + H_ * RES - y) / RES) for x, y in P], fill=1)
    for x0_, y0_, x1_, y1_, P in BUILT.p:
        if x1_ > x0 and x0_ < x0 + W_ * RES and y1_ > y0 and y0_ < y0 + H_ * RES: d_.polygon([((x - x0) / RES, (y0 + H_ * RES - y) / RES) for x, y in P], fill=1)
    blk = np.array(im, dtype=bool); free = ~blk
    if free.sum() < 50: return []
    dt = ndimage.distance_transform_edt(free) * RES
    cost = np.where(free, 1 + 6 / (1 + dt), np.inf)
    def cell(x, y):
        c, r = int((x - x0) / RES), int((y0 + H_ * RES - y) / RES)
        c, r = min(W_ - 1, max(0, c)), min(H_ - 1, max(0, r))
        if free[r, c]: return r, c
        rr, cc = np.nonzero(free); k = np.argmin((rr - r) ** 2 + (cc - c) ** 2); return int(rr[k]), int(cc[k])
    s_, g_ = cell(sx, sy), cell(gx, gy)
    idx = np.arange(H_ * W_).reshape(H_, W_); rows, cols, vals = [], [], []
    for dr, dc in ((0, 1), (1, 0), (1, 1), (1, -1)):
        a = idx[0:H_ - dr, max(0, -dc):W_ - max(0, dc)]
        b = idx[dr:H_, max(0, -dc) + dc:W_ - max(0, dc) + dc]
        ca, cb = cost.ravel()[a.ravel()], cost.ravel()[b.ravel()]; ok = np.isfinite(ca) & np.isfinite(cb)
        w = (ca + cb)[ok] / 2 * math.hypot(dr, dc) * RES
        rows += [a.ravel()[ok], b.ravel()[ok]]; cols += [b.ravel()[ok], a.ravel()[ok]]; vals += [w, w]
    G = csr_matrix((np.concatenate(vals), (np.concatenate(rows), np.concatenate(cols))), shape=(H_ * W_, H_ * W_))
    dist, pred = dijkstra(G, indices=int(idx[s_]), return_predecessors=True)
    t = int(idx[g_])
    if not np.isfinite(dist[t]): return []
    path = []
    while t >= 0 and t != int(idx[s_]): path.append(t); t = int(pred[t])
    path.append(int(idx[s_])); path.reverse()
    pts = [(x0 + (k % W_ + 0.5) * RES, y0 + H_ * RES - (k // W_ + 0.5) * RES) for k in path]
    def rdp(P, eps):
        if len(P) < 3: return P
        a, b = P[0], P[-1]; i_, dm = 0, 0
        for i in range(1, len(P) - 1):
            d = seg_d(P[i][0], P[i][1], a, b)
            if d > dm: i_, dm = i, d
        return rdp(P[:i_ + 1], eps)[:-1] + rdp(P[i_:], eps) if dm > eps else [a, b]
    return [[round(x, 1), round(y, 1)] for x, y in rdp(pts, 2.5)]
if main_roads:
    r0 = main_roads[0]; fm = ((PLOT[0][0] + PLOT[1][0]) / 2 + fnx * 5, (PLOT[0][1] + PLOT[1][1]) / 2 + fny * 5)
    if r0['on'] or r0.get('edge', 99) < 15:
        # the plot is ON the main road: the car drives along it past the facade
        Lr = r0['line']; pts = []
        for i in range(len(Lr) - 1):
            a, b = Lr[i], Lr[i + 1]; k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) // 5))
            pts += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
        pts.append(tuple(Lr[-1]))
        ROUTE = [[round(x, 1), round(y, 1)] for x, y in pts if math.hypot(x - cx, y - cy) < 160]
    else:
        # the car leaves from the open side that gets there first; round the block when the road runs behind the plot
        def way(sx, sy):
            Rt = street_route(sx, sy, r0['x'], r0['y']); return (plen(Rt), Rt) if Rt else None
        air = math.hypot(r0['x'] - fm[0], r0['y'] - fm[1]); best_r = way(*fm)
        if not best_r or best_r[0] > 3.5 * air + 60:
            for e in edges:
                if not e['open'] or e['i'] == fi: continue
                (ax_, ay_), (bx_, by_) = EDGE_PTS[e['i']]; w_ = way((ax_ + bx_) / 2 + e['n'][0] * 5, (ay_ + by_) / 2 + e['n'][1] * 5)
                if w_ and (not best_r or w_[0] < best_r[0]): best_r = w_
        if not best_r:  # the way round leaves the first window
            Rt = street_route(fm[0], fm[1], r0['x'], r0['y'], 400); best_r = (plen(Rt), Rt) if Rt else None
        ROUTE = best_r[1] if best_r and best_r[0] <= max(3.5 * air + 60, 700) else [[round(fm[0], 1), round(fm[1], 1)], [r0['x'], r0['y']]]
if OV['route'] and len(OV['route']) > 1: ROUTE = [[round(x, 1), round(y, 1)] for x, y in OV['route']]  # his drawn path
if ROUTE:  # same gate for the moving light / car
    ROUTE = GD.clear_line(ROUTE, BUILT, (cx, cy), 12)
# at most 7 stops (each needs a few seconds): keep the main zone, the nearest block, the nearest green, then the nearest others
if len(pick) > 7:
    must = [p_ for p_ in pick if p_['key'] in ('zone', 'green') or p_.get('nearest_block')]
    pick = sorted(must + [p_ for p_ in pick if p_ not in must][:max(0, 7 - len(must))], key=lambda p: p['m'])
def prep_photo(ph, fn, nm=''):
    """trim flat letterbox bars (phone screenshots), keep a small copy for the video -> (public name, aspect) or None"""
    try:
        im = Image.open(ph).convert('RGB'); W_, H_ = im.size; g_ = im.convert('L').resize((64, H_))
        rows = [max(g_.getpixel((x_, y_)) for x_ in range(64)) - min(g_.getpixel((x_, y_)) for x_ in range(64)) for y_ in range(H_)]
        runs, st_, gap = [], None, 0  # longest band of busy rows = the photo itself (bars may hold small icons)
        for y_ in range(H_ + 1):
            busy = y_ < H_ and rows[y_] > 40
            if busy: st_ = y_ if st_ is None else st_; gap = 0
            elif st_ is not None:
                gap += 1
                if gap > 6 or y_ == H_: runs.append((st_, y_ - gap)); st_ = None; gap = 0
        top, bot = max(runs, key=lambda r: r[1] - r[0]) if runs else (0, H_ - 1)
        if bot - top > H_ * 0.25: im = im.crop((0, top, W_, bot + 1))
        im.thumbnail((1000, 1000)); os.makedirs(f'{A.out}/public/auto', exist_ok=True)
        im.save(f'{A.out}/public/{fn}', quality=85); return fn, round(im.size[0] / im.size[1], 3)
    except Exception as ex: print(json.dumps({'warn': f'صورة {nm}: {ex}'}, ensure_ascii=False)); return None
# photos of requested places
PHOTOS = {}
for part in [q for q in re.split(r'[;\n]', A.photos) if '|' in q]:
    nm, path = part.split('|', 1); PHOTOS[nm.strip()] = path.strip()
for nm, k, x, y, d in EXTRA:
    pick = [p for p in pick if not (p['key'] == k and k == 'uni')]
    pick.append(as_pick({'k': k, 'i': {'uni': '🎓', 'mosque': '🕌', 'school': '🏫', 'health': '🏥'}.get(k, '📍'), 'name': nm, 'src': 'request'}, x, y, d, True))
    ph = PHOTOS.get(nm) or next((v for kk, v in PHOTOS.items() if kk and (kk in nm or nm in kk or kk in ORIG.get(nm, ''))), None)
    if ph and os.path.exists(ph):
        r_ = prep_photo(ph, f'auto/lm{len(pick)}.jpg', nm)
        if r_: pick[-1]['photo'], pick[-1]['photo_ar'] = r_

def cap_stops(k=7):
    """never more than 7 stops, the places he asked for included: the far ordinary ones go first"""
    global pick
    while len(pick) > k:
        rest = [p_ for p_ in pick if not (p_['mine'] or p_.get('photo') or p_['key'] in ('zone', 'green'))]
        rest = [p_ for p_ in rest if p_.get('nearest_block')] or rest or [p_ for p_ in pick if p_['key'] != 'zone']
        pick.remove(max(rest, key=lambda p_: p_['m']))
cap_stops()

# ---------- «ملف القطعة»: put each of his photos where it belongs ----------
# zone -> the services-zone stop; mosque/school/... -> that service's stop; «معلم: اسم | حرف» -> its own stop;
# main street -> a photo card while the camera is on the main road; anything else -> «مميزات القطعة» gallery near the end
STREET_PHOTOS, GALLERY = [], []
DKIND_AR = {'mosque': 'مسجد', 'school': 'مدرسة', 'health': 'مستشفى / وحدة صحية', 'nursery': 'حضانة', 'market': 'منطقة تجارية / مول', 'club': 'نادي',
           'uni': 'جامعة', 'green': 'مسطح أخضر', 'zone': 'منطقة الخدمات', 'street': 'الشارع الرئيسي', 'landmark': 'معلم', 'feature': 'ميزة', 'map': 'سكرين خريطة'}
def dos_label(it): return (it.get('label') or it.get('name') or DKIND_AR.get(it.get('kind') or it.get('role'), '')).strip()[:40]
added_stops = 0
for k_, it in enumerate(DOS_ITEMS):
    no = it.get('no', k_ + 1); role = it.get('role') or 'feature'; kind = it.get('kind') or ''; how = ' (فرز تلقائي)' if it.get('src') == 'gemini' else ''
    if role == 'drawing': DOSSIER_DONE.append(f'صورة {no}: رسمك على المعاينة، اتقرت على الخريطة'); continue
    if role == 'map': DOSSIER_DONE.append(f'صورة {no}: سكرين خريطة، المصنع مايقدرش يحدد مكانها. ارسم نفس الحاجة على صورة المعاينة'); continue
    fn = f'auto/dz{k_}.jpg'; target = None
    if role == 'zone': target = next((p_ for p_ in pick if p_['key'] == 'zone' and not p_.get('photo')), None) or next((p_ for p_ in pick if p_.get('nearest_block') and not p_.get('photo')), None)
    elif role == 'kind' and kind:
        target = next((p_ for p_ in sorted(pick, key=lambda q: q['m']) if p_['key'] == kind and not p_.get('photo')), None)
        if not target and kind in ('market', 'mosque', 'school', 'nursery', 'health'):  # often inside the services zone
            target = next((p_ for p_ in pick if p_['key'] == 'zone' and not p_.get('photo')), None)
    elif role == 'landmark':
        nm_ = (it.get('name') or '').strip(); place = (it.get('place') or '').strip()
        target = next((p_ for p_ in pick if nm_ and (nm_ in p_['name'] or p_['name'] in nm_) and not p_.get('photo')), None)
        lc = next((c for c in CANDS if place and OVM._letter_key(c['letter']) == OVM._letter_key(place)), None) if not target and place else None
        if lc and added_stops < 2:
            x_, y_ = lc['pt']; d_ = math.hypot(x_ - cx, y_ - cy)
            pick.append(as_pick({'k': kind or 'services', 'i': '📍', 'name': nm_ or 'معلم', 'src': 'request'}, x_, y_, d_, True)); target = pick[-1]; added_stops += 1
    if target:
        r_ = prep_photo(it['path'], fn, dos_label(it))
        if r_:
            target['photo'], target['photo_ar'] = r_; target['photo_card'] = True  # a flat card on screen (a hologram that close would fill the frame)
            if not target.get('photo_label'): target['photo_label'] = dos_label(it) if it.get('src') == 'caption' or it.get('label') else ''
            DOSSIER_DONE.append(f'صورة {no}{how}: على وقفة «{target["name"]}» ({target["km"]})'); continue
    r_ = prep_photo(it['path'], fn, dos_label(it))
    if not r_: DOSSIER_DONE.append(f'صورة {no}: ماتفتحتش'); continue
    card = {'photo': r_[0], 'ar': r_[1], 'label': dos_label(it)}
    if role == 'street' and len(STREET_PHOTOS) < 2: STREET_PHOTOS.append(card); DOSSIER_DONE.append(f'صورة {no}{how}: كارت صورة والكاميرا على الشارع الرئيسي')
    elif len(GALLERY) < 8:
        GALLERY.append(card); why = '' if role in ('feature', 'street') else f' (مالقيتش {DKIND_AR.get(kind or role, "مكانها")} قريب على الخريطة)'
        DOSSIER_DONE.append(f'صورة {no}{how}: في «مميزات القطعة» قرب الآخر — {card["label"] or "من غير عنوان"}{why}')
    else: DOSSIER_DONE.append(f'صورة {no}: زيادة عن 8 صور مميزات، ماظهرتش')
cap_stops()
FEATURES = []
# lines that explain his drawing to the factory («الخطوط الصفراء التي بالصورة تدل على...») are not features: never written or spoken
EXPLAINS = re.compile(r'(?:ال)?(?:خط|خطوط|سهم|اسهم|لون)\s+(?:ال)?(?:ا?صفر|صفراء|احمر|حمراء|ازرق|زرقاء|اخضر|خضراء|برتقالي)|(?:ال)?سهم\s+(?:بيشير|يشير)|(?:في|ب|علي)\s*ال(?:صوره|صورة)|بالصور[هة]|(?:الخط|الخطوط|السهم|اللون).*\s(?:تدل|يدل|معناه|معناها|يشير|تشير)\s')
EXPLAINED = []
for t_ in DOS.get('texts', []):
    for ln in re.split(r'[\n،,؛;]+|\s-\s', str(t_)):
        ln = re.sub(r'\s+', ' ', ln).strip(' .-•*')
        if EXPLAINS.search(ar_norm(ln)): EXPLAINED.append(ln); continue
        if 3 <= len(ln) <= 60 and GD.spell(ln) not in FEATURES: FEATURES.append(GD.spell(ln))
FEATURES = FEATURES[:6]
if FEATURES: DOSSIER_DONE.append('المميزات اللي هتتكتب وتتقال: ' + '، '.join(FEATURES))
if EXPLAINED: DOSSIER_DONE.append('شرح للرسم، مش هيتكتب ولا يتقال: ' + '، '.join(EXPLAINED)[:200])

# ---------- buildings / trees ----------
random.seed(n * 7919 + int(LX))
def H(s): return (hash(str(s)) & 0xffffffff) / 2 ** 32
bl = []
for b in load('obld'):
    P = [(round(a - LX + SDX, 1), round(c - LY + SDY, 1)) for a, c in dq(b['p'])]
    bx = sum(p[0] for p in P) / len(P); by = sum(p[1] for p in P) / len(P); d = math.hypot(bx, by)
    if d > 2400 or math.hypot(bx - cx, by - cy) < 30: continue
    if area(P) > 15000: continue  # a walled compound drawn as one building (plot 98: 300 x 400 m): it would stand as a giant slab
    bl.append({'p': [list(p) for p in P], 'h': b['h'], 'c': b['c'], 'rt': round(40 + 60 * d / 2400)})
# a few simple models of the services on that land (illustration, like the other new buildings): mosque, school, mall...
ZONE_SITES = []
if ZGRID:
    near_b = [(sum(q[0] for q in b['p']) / len(b['p']), sum(q[1] for q in b['p']) / len(b['p'])) for b in bl if abs(b['p'][0][0] - cx) < 450 and abs(b['p'][0][1] - cy) < 450]
    KM = [('مسجد', 'mosque'), ('مدارس', 'school'), ('مدرسة', 'school'), ('مول', 'mall'), ('تجار', 'mall'), ('مستشفى', 'hospital'), ('صح', 'hospital'), ('طبي', 'hospital'), ('حضانة', 'nursery')]
    kinds = []
    for t in zst.get('items', []):
        k_ = next((v for w, v in KM if w in t), None)
        if k_ and k_ not in kinds: kinds.append(k_)
    for k_ in kinds[:5]:
        ok = [g for g in ZGRID if g[2] >= 19 and math.hypot(g[0] - cx, g[1] - cy) > 55 and all(math.hypot(g[0] - s_['x'], g[1] - s_['y']) >= 42 for s_ in ZONE_SITES)
              and all(math.hypot(g[0] - b[0], g[1] - b[1]) > 26 for b in near_b) and math.hypot(g[0] - zst['x'], g[1] - zst['y']) > 14]
        if not ok: break
        g = min(ok, key=lambda g: math.hypot(g[0] - zst['x'], g[1] - zst['y'])); ZONE_SITES.append({'k': k_, 'x': round(g[0], 1), 'y': round(g[1], 1)})
greens = [P for P in L['green'] if len(P) > 2] + [[(round(a - LX + SDX, 1), round(c - LY + SDY, 1)) for a, c in dq(g)] for g in load('ogreen')]
greens = [P for P in greens if any(abs(x) < R and abs(y) < R for x, y in P) and area(P) > 200]
trees = []
for g in greens:
    gx = sum(p[0] for p in g) / len(g); gy = sum(p[1] for p in g) / len(g); d = math.hypot(gx, gy)
    k = min(int(area(g) * (1 / 90 if d < 1200 else 1 / 260)), 300)
    xs = [p[0] for p in g]; ys = [p[1] for p in g]; t = 0
    while k > 0 and t < k * 6:
        t += 1; x = random.uniform(min(xs), max(xs)); y = random.uniform(min(ys), max(ys))
        if pip(x, y, g) and not pip(x, y, PLOT): trees.append([round(x, 1), round(y, 1), 0, round(0.8 + random.random() * 0.7, 2)]); k -= 1
for w, P in oroads:
    if w < 9: continue
    for i in range(len(P) - 1):
        a, b = P[i], P[i + 1]; ln = math.hypot(b[0] - a[0], b[1] - a[1])
        if ln < 1 or math.hypot(a[0], a[1]) > 1300: continue
        s = 6
        while s < ln:
            x = a[0] + (b[0] - a[0]) * s / ln; y = a[1] + (b[1] - a[1]) * s / ln
            for sg in (1, -1):
                ox, oy = -(b[1] - a[1]) / ln * (w / 2 + 2.5) * sg, (b[0] - a[0]) / ln * (w / 2 + 2.5) * sg
                if math.hypot(x + ox - cx, y + oy - cy) > 28 and random.random() < 0.6: trees.append([round(x + ox, 1), round(y + oy, 1), 1 if w >= 16 else 0, round(0.6 + random.random() * 0.5, 2)])
            s += 19
trees = trees[:14000]

# ---------- textures ----------
os.makedirs(f'{A.out}/public/auto', exist_ok=True); os.makedirs(f'{A.out}/src/auto', exist_ok=True)
blocks = [[loc(x, y) for x, y in dq(p[6])] for p in plots if abs(p[1] - LX) < R + 100 and abs(p[2] - LY) < R + 100 and p[3] < 40000]
# ground colours per visual style. bg, speckle, ring = street around a block, lab / open = numbered / empty blocks, edge = curb,
# plot, parcel, green, road = map road lines, case / asphalt = OSM roads, bld = drawn footprints, shadow = under the buildings
PAL = {
    'classic': dict(bg=(190, 187, 180), speckle=True, ring=(96, 98, 104, 255), lab=(214, 209, 199, 255), open=(206, 200, 172, 255), edge=(244, 242, 236, 255),
                    plot=(212, 207, 197, 255), parcel=(140, 132, 118, 210), green=(124, 160, 96, 220), road=(236, 233, 226, 255), case=(226, 223, 216, 255),
                    asphalt=(78, 81, 88, 255), bld=(150, 130, 100, 160), shadow=(110, 108, 104, 110)),
    'night': dict(bg=(8, 12, 24), ring=(24, 30, 44, 255), lab=(46, 56, 78, 255), open=(40, 70, 66, 255), edge=(150, 200, 255, 220),
                  plot=None, parcel=(90, 140, 220, 190), green=(30, 90, 60, 200), road=(120, 190, 255, 200), case=(30, 40, 60, 255),
                  asphalt=(14, 20, 34, 255), bld=(255, 200, 120, 200), shadow=(0, 0, 0, 90)),
    # architect's scale model: cream card, streets cut a little darker
    'model': dict(bg=(226, 220, 209), ring=(196, 188, 174, 255), lab=(243, 239, 230, 255), open=(234, 228, 214, 255), edge=(255, 253, 248, 255),
                  plot=(246, 242, 234, 255), parcel=(216, 209, 196, 255), green=(176, 190, 152, 255), road=(214, 206, 192, 255), case=(250, 247, 240, 255),
                  asphalt=(190, 182, 168, 255), bld=(222, 215, 202, 255), shadow=(170, 160, 142, 90)),
    # drawing sheet: white ink on blue
    'blueprint': dict(bg=(16, 62, 122), ring=(16, 62, 122, 255), lab=(20, 71, 136, 255), open=(18, 66, 128, 255), edge=(214, 232, 255, 255),
                      plot=None, parcel=(128, 172, 226, 230), green=(24, 92, 138, 255), road=(150, 190, 236, 255), case=(196, 220, 250, 255),
                      asphalt=(12, 52, 106, 255), bld=(120, 165, 220, 200), shadow=(10, 46, 96, 120), casew=1.8, roadw=0.8, grid=(70, 118, 182, 150)),
    # poster map: flat bright colours
    'flat': dict(bg=(255, 224, 160), ring=(96, 104, 172, 255), lab=(255, 240, 206, 255), open=(255, 216, 138, 255), edge=(255, 255, 255, 255),
                 plot=(255, 236, 194, 255), parcel=(240, 205, 142, 255), green=(112, 208, 128, 255), road=(255, 255, 255, 255), case=(255, 255, 255, 255),
                 asphalt=(96, 104, 172, 255), bld=(244, 200, 132, 255), shadow=(198, 156, 120, 130)),
}
LOOK = A.look if A.look in PAL and A.look != 'night' else 'classic'
def draw(half, ox, oy, N, out, pal):
    C = PAL[pal]; SS = 2; M = N * SS; s = M / (2 * half)
    # day ground: light urban stone/concrete (not desert sand, not green)
    im = Image.new('RGB', (M, M), C['bg']); dr = ImageDraw.Draw(im, 'RGBA')
    f = lambda x, y: ((x - ox + half) * s, (half - (y - oy)) * s)
    vis = lambda P: any(abs(x - ox) < half + 50 and abs(y - oy) < half + 50 for x, y in P)
    if C.get('speckle'):
        rr = random.Random(5)
        for i in range(5000):
            x = rr.uniform(ox - half, ox + half); y = rr.uniform(oy - half, oy + half); r = rr.uniform(4, 40) * s
            v = rr.randint(-10, 8); X, Y = f(x, y); dr.ellipse([X - r, Y - r, X + r, Y + r], fill=(190 + v, 187 + v, 181 + v, 50))
    # streets straight from the city map (curb blocks), so new districts with nothing on OpenStreetMap still show
    # their real street grid: asphalt ring around every block, then the block itself; big blocks with no plot
    # numbers (service / open land) get their own colour
    for A_, nlab, P in cblocks:
        if not vis(P): continue
        Q = [f(*q) for q in P] + [f(*P[0])]
        dr.line(Q, fill=C['ring'], width=max(2, int(22 * s)), joint='curve')
    for A_, nlab, P in cblocks:
        if not vis(P): continue
        Q = [f(*q) for q in P]
        dr.polygon(Q, fill=C['lab'] if nlab else C['open'])
        dr.line(Q + [Q[0]], fill=C['edge'], width=max(1, int(0.9 * s)))
    if C['plot']:
        for P in blocks:  # every plot of the map as a paved block, a bit lighter than the ground
            if vis(P) and len(P) > 2: dr.polygon([f(*q) for q in P], fill=C['plot'])
    for P in L['parcel']:
        if vis(P): dr.line([f(*q) for q in P], fill=C['parcel'], width=max(1, int(0.6 * s)))
    for P in greens:
        if vis(P): dr.polygon([f(*q) for q in P], fill=C['green'])
    for P in L['road']:
        if vis(P): dr.line([f(*q) for q in P], fill=C['road'], width=max(2, int(C.get('roadw', 1.6) * s)))
    for w, P in sorted(oroads, key=lambda t: t[0]):
        if vis(P): dr.line([f(*q) for q in P], fill=C['case'], width=int((w + C.get('casew', 4)) * s), joint='curve')
    for w, P in oroads:
        if vis(P): dr.line([f(*q) for q in P], fill=C['asphalt'], width=int(w * s), joint='curve')
    for P in L['bld']:
        if vis(P) and len(P) > 2: dr.polygon([f(*q) for q in P], outline=C['bld'])
    for b in bl:
        if vis(b['p']): dr.polygon([f(x + 2.5, y - 2.5) for x, y in b['p']], fill=C['shadow'])
    if C.get('grid'):  # drawing sheet squares, 20 m near / 100 m far
        g = 20 if half < 1000 else 100
        for k in range(int(-half // g), int(half // g) + 1):
            q = k * g; w_ = max(1, int((0.22 if k % 5 else 0.5) * s))
            X, Y = f(ox + q, oy + q); dr.line([X, 0, X, M], fill=C['grid'], width=w_); dr.line([0, Y, M, Y], fill=C['grid'], width=w_)
    im = im.filter(ImageFilter.GaussianBlur(0.6)).resize((N, N), Image.LANCZOS); im.save(out, quality=88)
NEAR = 520; ENV = None
# what the factory chose, in the preview's letters / numbers (so the person can just correct it)
def letter_of(e):
    if e is None: return None
    for c in CANDS:
        if c['e'] is e: return c['letter']
    if OV['zone'] and OV['zone'].get('kind') == 'drawn' and e is OVZ: return 'رسمك'
    if e[3] is not None:
        for c in CANDS:
            if pip(c['pt'][0], c['pt'][1], e[3]): return c['letter']
    return None
def num_of(r):
    if not r: return None
    if OV['main'] and r is main_roads[0] and 'num' in OV['main']: return OV['main']['num']
    if OV['main'] and r is main_roads[0]: return 'رسمك'
    q = (r['x'], r['y'])
    b_ = min(STREETS, key=lambda s_: OVM.line_dist(q[0], q[1], s_['line']), default=None)
    return b_['num'] if b_ and OVM.line_dist(q[0], q[1], b_['line']) < 20 else None
GL = None
if gbest:
    for c in CANDS:
        if c['kind'] == 'green' and c['P'] and min(OVM._seg_d(gbest[1], gbest[2], c['P'][i], c['P'][(i + 1) % len(c['P'])]) for i in range(len(c['P']))) < 3: GL = c['letter']; break
    if OV['green']: GL = OV['green']['letter']
CHOICE = {'zone': letter_of(big) if big is not None else None, 'zone_m': round(ZONE_D) if big is not None and ZONE_D < 1e8 else None, 'zone_front': FACES,
          'main': [num_of(r) for r in main_roads], 'main_m': [r['m'] for r in main_roads], 'green': GL, 'green_m': round(gbest[0]) if gbest else None,
          'route': len(ROUTE) > 1, 'route_drawn': bool(OV['route'])}
if A.preview:
    os.makedirs(os.path.dirname(os.path.abspath(A.preview)), exist_ok=True)  # CI has no out/ folder yet (the first preview run crashed on it)
    parcels = [[loc(x, y) for x, y in dq(p[6])] for p in plots if abs(p[1] - LX - cx) < OVM.PV_HALF + 80 and abs(p[2] - LY - cy) < OVM.PV_HALF + 80 and len(p[6]) >= 6 and p is not P0]
    OVM.draw_preview(A.preview, cx, cy, PLOT, cblocks, parcels, GREEN_POLYS, oroads, CANDS, STREETS, n)
    ep = lambda q: [round(q[0] + EPSG0[0], 1), round(q[1] + EPSG0[1], 1)]
    KIND_AR = {'empty': 'أرض فاضية / خدمات', 'open': 'أرض فاضية مفتوحة', 'green': 'مسطح أخضر'}
    pv = {'plot': n, 'district': (f'{DNAME} {MUJ}' if DNAME and MUJ else DNAME), 'half_m': OVM.PV_HALF, 'px': OVM.PV_N, 'center_epsg': ep((cx, cy)),
          'letters': [{'l': c['letter'], 'kind': c['kind'], 'kind_ar': KIND_AR[c['kind']], 'm': round(c['gap']), 'm2': round(c['a']), 'at': ep(c['pt']),
                       'named': c.get('named', [])[:3]} for c in CANDS],
          'streets': [{'n': r['num'], 'm': round(r['d']), 'src': r['src'], 'at': ep(r['at'])} for r in STREETS], 'choice': CHOICE, 'mark_notes': MARK_NOTES, 'dossier_done': DOSSIER_DONE}
    json.dump(pv, open(os.path.splitext(A.preview)[0] + '.json', 'w'), ensure_ascii=False)
elif A.visual and LOOK == 'classic':  # the new engine draws the ground itself from the map's distances (env_maps.py)
    import env_maps
    ENV = env_maps.write({'cblocks': cblocks, 'blocks': blocks, 'parcel': L['parcel'], 'road': L['road'], 'greens': greens, 'oroads': oroads, 'buildings': bl, 'trees': trees}, cx, cy, PLOT, (fnx, fny), R, f'{A.out}/public/auto', NEAR, quick=A.tex < 1024)
else:
    # the drawn styles light the same sheet darker instead of a separate night map
    for pal, nm in (('classic', 'day'), ('night', 'night')) if LOOK == 'classic' else ((LOOK, 'day'),):
        draw(R, 0, 0, A.tex, f'{A.out}/public/auto/{nm}_far.jpg', pal)
        draw(NEAR, round(cx), round(cy), A.tex, f'{A.out}/public/auto/{nm}_near.jpg', pal)

meta = {'plot': n, 'area': round(AREA), 'area_map': round(AREA_MAP), 'front': round(flen, 1), 'depth': round(depth, 1), 'facade': face_label, 'facades': face_names, 'bearing': round(bearing),
        'corner': corner, 'corner_pt': corner_pt, 'garden': ({'depth': GARDEN['depth'], 'len': GARDEN['len'], 'area': round(GARDEN['depth'] * GARDEN['len']), 'said': DETACHED} if GARDEN else None), 'detached': DETACHED, 'detached_nostrip': DETACHED_NOSTRIP, 'district': (f'{DNAME} {MUJ}' if DNAME and MUJ else DNAME), 'near_center': [round(cx), round(cy)], 'near_half': NEAR,
        'epsg22992': [round(LX + OX, 1), round(LY + OY, 1)], 'edges': edges, 'resolved_by': ('choice' if A.choice else 'pin') if pin else 'district', 'osm_shift': [SDX, SDY], 'main_roads': [{k: v for k, v in r.items() if k != 'line'} for r in main_roads],
        'intro': A.intro or ['clouds', 'globe', 'night'][(n * 7 + int(LX)) % 3], 'mujawara': MUJ or None, 'look': LOOK,
        'edits': A.edits.strip()[:600] or None, 'edits_done': EDITS_DONE, 'services_front': FACES, 'choice': CHOICE, 'mark_notes': MARK_NOTES, 'dossier_done': DOSSIER_DONE,
        'show_plot': A.show_plot.strip().lower() not in ('no', 'لا', '0', 'false'), 'show_area': A.show_area.strip().lower() not in ('no', 'لا', '0', 'false')}
data = {'meta': meta, 'plot': [list(p) for p in PLOT], 'garden': garden_poly, 'face': [round(fnx, 4), round(fny, 4)], 'district_poly': [list(p) for p in dpoly],
        'landmarks': pick, 'road_lines': [r['line'] for r in main_roads], 'route': ROUTE, 'zone': ({'poly': [[round(x, 1), round(y, 1)] for x, y in ZONE_POLY], 'sites': ZONE_SITES} if len(ZONE_POLY) > 2 else None), 'street_photos': STREET_PHOTOS, 'gallery': GALLERY, 'features': FEATURES, 'buildings': bl, 'trees': trees, 'R': R}
if ENV: data['trees'] = ENV.pop('trees'); meta['visual'] = A.visual; data['env'] = ENV
QA = GD.verify(data, BUILT)  # last look before the render: check_plots.py fails on any of these, run-job tells the person
meta['qa'] = QA
if QA: print('QUALITY:', '; '.join(QA), file=sys.stderr)
json.dump(data, open(f'{A.out}/src/auto/plot.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print(json.dumps({k: meta[k] for k in ('plot', 'area', 'front', 'depth', 'facade', 'corner', 'garden', 'district', 'resolved_by')}, ensure_ascii=False))
print(json.dumps([(p['name'], p['km']) for p in pick], ensure_ascii=False))
