"""Quality gates between the map and the video. Every line, zone and distance passes here before it is written to plot.json,
so a bad guess is repaired or dropped instead of being drawn (video 397, Dec 23: a «main street» light ran through the plot and
its block, and a highway median was announced as a services area). check_plots.py runs verify() on many plots.
All coordinates are gen_plot's local metres."""
import math, re
from overrides import _pip, _sarea, _seg_d, line_dist

DEEP = 3.0  # a line may touch the edge of a plot by this much (hand-drawn lines, OSM offsets) before it counts as «inside»


def perimeter(P): return sum(math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) for i in range(len(P)))


def is_strip(P):
    """road medians and verges are closed curb shapes too: very long and thin, never a services block"""
    per = perimeter(P)
    if per <= 0: return True
    w = 2 * abs(_sarea(P)) / per  # ~ the width of a long shape
    return w < 14 and per / 2 > 8 * w


class Built:
    """the numbered plots around the plot: land a street can never cross"""
    def __init__(self, polys):
        self.p = [(min(q[0] for q in P), min(q[1] for q in P), max(q[0] for q in P), max(q[1] for q in P), P) for P in polys if len(P) > 2]

    def hit(self, x, y):
        for x0, y0, x1, y1, P in self.p:
            if x0 < x < x1 and y0 < y < y1 and _pip(x, y, P) and min(_seg_d(x, y, P[i - 1], P[i]) for i in range(len(P))) > DEEP: return True
        return False


def densify(L, step=4.0):
    out = []
    for i in range(len(L) - 1):
        a, b = L[i], L[i + 1]; k = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) // step))
        out += [(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k) for j in range(k)]
    return out + [tuple(L[-1])] if L else []


def length(L): return sum(math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]) for i in range(len(L) - 1))


def simplify(P, eps=0.4):
    if len(P) < 3: return list(P)
    i_, dm = 0, 0
    for i in range(1, len(P) - 1):
        d = _seg_d(P[i][0], P[i][1], P[0], P[-1])
        if d > dm: i_, dm = i, d
    return simplify(P[:i_ + 1], eps)[:-1] + simplify(P[i_:], eps) if dm > eps else [P[0], P[-1]]


def turns_back(L):
    """a street or a drive never doubles back on itself"""
    for i in range(1, len(L) - 1):
        a = (L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); b = (L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1])
        la, lb = math.hypot(*a), math.hypot(*b)
        if la > 1 and lb > 1 and (a[0] * b[0] + a[1] * b[1]) / (la * lb) < -0.8: return True
    return False


def clear_line(L, built, near=(0, 0), minlen=25.0):
    """the part of a street line that really runs in the open, next to `near`; [] when there is none"""
    if len(L) < 2 or turns_back(L): return []
    runs, cur = [], []
    for q in densify(L):
        if built.hit(*q):
            if len(cur) > 1: runs.append(cur)
            cur = []
        else: cur.append(q)
    if len(cur) > 1: runs.append(cur)
    runs = [r for r in runs if length(r) >= minlen]
    if not runs: return []
    return [[round(x, 1), round(y, 1)] for x, y in simplify(min(runs, key=lambda r: line_dist(near[0], near[1], r)))]


def side_street(a, b, n, roads, built, half=130.0):
    """the street along one open side a-b of the plot (n = outward normal): the real road line of the map when one runs
    there, else a line in the middle of the open space in front of that side"""
    mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; tx, ty = -n[1], n[0]
    best = None
    for L in roads:
        for i in range(len(L) - 1):
            p, q = L[i], L[i + 1]; dx, dy = q[0] - p[0], q[1] - p[1]; l = math.hypot(dx, dy)
            if l < 1 or abs(dx * tx + dy * ty) / l < 0.93: continue
            t = max(0, min(1, ((mx - p[0]) * dx + (my - p[1]) * dy) / (l * l))); x, y = p[0] + t * dx, p[1] + t * dy
            out = (x - mx) * n[0] + (y - my) * n[1]; along = abs((x - mx) * tx + (y - my) * ty)
            if 2 < out < 30 and along < 20 and (best is None or out < best[0]): best = (out, L)
    if best:
        W = [q for q in densify(best[1]) if math.hypot(q[0] - mx, q[1] - my) < half]
        got = clear_line(W, built, (mx, my), 60)
        if got: return got
    s = 2.0
    while s < 24 and not built.hit(mx + n[0] * s, my + n[1] * s): s += 1
    off = max(4.0, min(9.0, s / 2))
    return clear_line([(mx + n[0] * off - tx * half, my + n[1] * off - ty * half), (mx + n[0] * off, my + n[1] * off), (mx + n[0] * off + tx * half, my + n[1] * off + ty * half)], built, (mx, my), 25)


def fmt_d(d):
    """one way to write a distance everywhere (card, label, list, voice): nearest 10 m, halves go up"""
    return f'{int(math.floor(d / 10 + 0.5)) * 10} م' if d < 995 else f'{math.floor(d / 100 + 0.5) / 10:.1f} كم'


# common spellings typed on a phone: shown and spoken correctly
_W = r'(?<![\u0621-\u064A])(ال|بال|لل|ب|و|وال)?%s(?![\u0621-\u064A])'
_SPELL = [(re.compile(_W % a), b) for a, b in {
    'منطقه': 'منطقة', 'جنينه': 'جنينة', 'حديقه': 'حديقة', 'ملتصقه': 'ملتصقة', 'ناصيه': 'ناصية', 'واجهه': 'واجهة', 'مساحه': 'مساحة', 'قطعه': 'قطعة',
    'مدرسه': 'مدرسة', 'جامعه': 'جامعة', 'خدمه': 'خدمة', 'مميزه': 'مميزة', 'كبيره': 'كبيرة', 'قريبه': 'قريبة', 'رئيسيه': 'رئيسية', 'مدينه': 'مدينة',
    'اكبر': 'أكبر', 'اقرب': 'أقرب', 'افضل': 'أفضل', 'احسن': 'أحسن', 'ارض': 'أرض', 'امام': 'أمام', 'علي': 'على', 'الي': 'إلى'}.items()]


def spell(t):
    for rx, b in _SPELL: t = rx.sub(lambda m, b=b: (m.group(1) or '') + b, t)
    return t


def clean_name(t):
    """place names decoded from the map keep a few keyboard slips: a Latin V inside an Arabic word is ر"""
    return re.sub(r'(?<=[\u0621-\u064A])V|V(?=[\u0621-\u064A])', 'ر', t)


def verify(d, built=None):
    """problems in a finished plot.json (empty list = fit to render), in Arabic: the person reads them with the video"""
    out = []; m = d['meta']; plot = [tuple(q) for q in d['plot']]; own = Built([plot]); b = built or own
    for name, L in [(f'خط الشارع الرئيسي {i + 1}', L) for i, L in enumerate(d['road_lines'])] + ([('مسار العربية', d['route'])] if d['route'] else []):
        if len(L) < 2: out.append(f'{name}: فاضي'); continue
        if turns_back(L): out.append(f'{name}: راجع على نفسه')
        D = densify(L); k = sum(1 for q in D if b.hit(*q))
        if any(own.hit(*q) for q in D): out.append(f'{name}: معدي جوه القطعة')
        elif k > 0.02 * len(D): out.append(f'{name}: معدي فوق قطع مرقمة ({k}/{len(D)})')
    if len(d['road_lines']) != len(m['main_roads']): out.append('عدد خطوط الشوارع غير عدد بطاقاتها')
    lm = d['landmarks']
    if len(lm) > 7: out.append(f'{len(lm)} محطات خدمات (الأقصى 7)')
    for p in lm:
        if p['km'] != fmt_d(p['m']): out.append(f'{p["name"]}: مكتوب {p["km"]} والمسافة {p["m"]} م')
        if p.get('strip'): out.append(f'{p["name"]}: جزيرة طريق مش أرض')
    z = d.get('zone')
    if z and len(z['poly']) > 2 and any(_pip(x, y, z['poly']) for x, y in [(m['near_center'][0], m['near_center'][1])]): out.append('منطقة الخدمات مغطية القطعة')
    a = abs(sum(plot[i - 1][0] * plot[i][1] - plot[i][0] * plot[i - 1][1] for i in range(len(plot)))) / 2
    if m['area_map'] and abs(a - m['area_map']) > .15 * a: out.append(f"القطعة مرسومة {round(a)} م² والمكتوب على الخريطة {m['area_map']} م²")
    if not (m['area'] > 0 and m['front'] > 0): out.append('المساحة أو الواجهة مش معروفة')
    return out


def near_spot(x, y, P, centre, depth=25.0):
    """A point just inside the side of land P that faces (x, y). Small land keeps its centre."""
    n = len(P); near = min(_seg_d(x, y, P[i], P[(i + 1) % n]) for i in range(n))
    if math.hypot(centre[0] - x, centre[1] - y) - near < 60: return centre
    best = None
    for i in range(n):
        a, b = P[i], P[(i + 1) % n]; dx, dy = b[0] - a[0], b[1] - a[1]; ll = dx * dx + dy * dy
        t = 0 if ll == 0 else max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / ll))
        q = (a[0] + t * dx, a[1] + t * dy); d = math.hypot(q[0] - x, q[1] - y)
        if best is None or d < best[0]: best = (d, q)
    q = best[1]; top = None
    for r in (depth, depth * 1.6, depth * 0.5):  # the deepest point around it that is still inside
        for k in range(24):
            c = (q[0] + r * math.cos(k * math.pi / 12), q[1] + r * math.sin(k * math.pi / 12))
            if not _pip(c[0], c[1], P): continue
            e = min(_seg_d(c[0], c[1], P[i], P[(i + 1) % n]) for i in range(n))
            if top is None or min(e, depth) > top[0] + 0.5: top = (min(e, depth), c)
        if top and top[0] >= depth * 0.6: break
    return (round(top[1][0], 1), round(top[1][1], 1)) if top else centre
