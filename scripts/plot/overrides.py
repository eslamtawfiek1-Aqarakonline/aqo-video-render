"""Lettered preview map + the person's per-plot overrides (Islam, Dec 17).

* preview: a top-down map around the plot, fixed size and scale, with the empty / services / green blocks lettered
  (أ ب ج …) and the nearby streets numbered (1 2 3 …), inside a magenta frame. Sent to Telegram before any render.
* overrides from text: «ب خدمات، 2 شارع رئيسي» (also with the bot's tags «{ب@x,y}» that pin a letter to the
  map point it had on the preview, in EPSG:22992 metres, so an old reply still means the same block later).
* overrides from an annotated image: the person draws on the preview (or a screenshot of it) — a shaded area
  = services zone, a line = main street / route, by its colour and the caption («الأصفر خدمات، الأحمر شارع رئيسي»).
  The magenta frame tells where the map is inside the photo; only saturated strokes are read (the preview
  itself uses no strong colours inside the frame).
All coordinates are gen_plot's local metres (origin = plot label, x east, y north).
"""
import math, re

LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ي', 'ك', 'ل', 'م', 'ن']
PV_HALF = 350.0   # metres from the plot centre to the image edge (fixed: the drawing on a reply maps back exactly)
PV_N = 1280       # pixels (Telegram keeps 1280 px photos as they are)
PV_FRAME = 14     # magenta frame width, px
MAGENTA = (255, 0, 255)


def _norm(t):
    t = re.sub(r'[\u064B-\u0652\u0640]', '', t or '')
    t = t.translate(str.maketrans('ةىأإآ', 'هيااا'))
    return t.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))


def _letter_key(l): return _norm(l).replace('ه', 'ه')[:1]


def _seg_d(px, py, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]; L = dx * dx + dy * dy
    t = 0 if L == 0 else max(0, min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / L))
    return math.hypot(px - a[0] - t * dx, py - a[1] - t * dy)


def line_dist(px, py, L):
    return min(_seg_d(px, py, L[i], L[i + 1]) for i in range(len(L) - 1)) if len(L) > 1 else math.hypot(px - L[0][0], py - L[0][1])


def _pip(x, y, P):
    c = False; n = len(P)
    for i in range(n):
        x1, y1 = P[i]; x2, y2 = P[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1 + 1e-12) + x1: c = not c
    return c


def _sarea(P): return 0.5 * sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P)))


def rdp(P, eps):
    if len(P) < 3: return list(P)
    a, b = P[0], P[-1]; i_, dm = 0, 0
    for i in range(1, len(P) - 1):
        d = _seg_d(P[i][0], P[i][1], a, b)
        if d > dm: i_, dm = i, d
    return rdp(P[:i_ + 1], eps)[:-1] + rdp(P[i_:], eps) if dm > eps else [a, b]


def label_point(P):
    """a point well inside a polygon (centroid when it is inside, else the inside grid point farthest from the edges)"""
    gx = sum(q[0] for q in P) / len(P); gy = sum(q[1] for q in P) / len(P)
    xs = [q[0] for q in P]; ys = [q[1] for q in P]
    best = None
    if _pip(gx, gy, P): best = (min(_seg_d(gx, gy, P[i], P[(i + 1) % len(P)]) for i in range(len(P))), gx, gy)
    for i in range(1, 12):
        for j in range(1, 12):
            x = min(xs) + (max(xs) - min(xs)) * i / 12; y = min(ys) + (max(ys) - min(ys)) * j / 12
            if not _pip(x, y, P): continue
            d = min(_seg_d(x, y, P[k], P[(k + 1) % len(P)]) for k in range(len(P)))
            if best is None or d > best[0] * 1.6: best = (d, x, y)
    return (best[1], best[2]) if best else (gx, gy)


# ---------- streets: curb runs of the city blocks (+ wide OSM roads), deduplicated, nearest first ----------
def find_streets(cblocks, oroads, cx, cy, rad=330, maxn=10):
    runs = []
    for _, _, P in cblocks:
        if len(P) < 3 or min(abs(q[0] - cx) for q in P) > rad + 200 or min(abs(q[1] - cy) for q in P) > rad + 200: continue
        sg = 1 if _sarea(P) > 0 else -1
        n = len(P); run = []; d0 = None
        def flush():
            if len(run) >= 2:
                ln = sum(math.hypot(run[i + 1][0] - run[i][0], run[i + 1][1] - run[i][1]) for i in range(len(run) - 1))
                if ln >= 45: runs.append({'line': [tuple(q) for q in run], 'len': ln, 'src': 'curb'})
        for i in range(n):
            a, b = P[i], P[(i + 1) % n]; dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy)
            if l < 0.5: continue
            ux, uy = dx / l, dy / l; nx, ny = uy * sg, -ux * sg  # outward normal
            oa = (round(a[0] + nx * 8, 1), round(a[1] + ny * 8, 1)); ob = (round(b[0] + nx * 8, 1), round(b[1] + ny * 8, 1))
            if d0 is None or ux * d0[0] + uy * d0[1] < math.cos(math.radians(32)):
                flush(); run = [oa, ob]; d0 = (ux, uy)
            else: run.append(ob)
        flush()
    for w, Pr in oroads:
        if w < 12 or len(Pr) < 2: continue
        Q = [q for q in Pr if abs(q[0] - cx) < rad + 150 and abs(q[1] - cy) < rad + 150]
        if len(Q) >= 2: runs.append({'line': [tuple(q) for q in Q], 'len': sum(math.hypot(Q[i + 1][0] - Q[i][0], Q[i + 1][1] - Q[i][1]) for i in range(len(Q) - 1)), 'src': 'osm', 'w': w})
    for r in runs: r['d'] = line_dist(cx, cy, r['line'])
    runs = [r for r in runs if r['d'] <= rad]
    # the two curbs of one street are one street: drop a run that runs along a longer (or OSM) one within 14 m
    runs.sort(key=lambda r: (r['src'] != 'osm', -r['len']))
    keep = []
    for r in runs:
        L = r['line']; pts = []
        for i in range(len(L) - 1):
            for t in (0.25, 0.5, 0.75): pts.append((L[i][0] + (L[i + 1][0] - L[i][0]) * t, L[i][1] + (L[i + 1][1] - L[i][1]) * t))
        dup = False
        for k in keep:
            ds = [line_dist(x, y, k['line']) for x, y in pts]
            lim = 32 if k['src'] == 'osm' else 15  # a dual avenue (two OSM carriageways + their curbs) is one street
            if sum(1 for d in ds if d < lim) >= 0.7 * len(ds): dup = True; break
            # the same straight street continuing past a cross street (next block of the row): join it
            ka, kb = k['line'][0], k['line'][-1]; kl = math.hypot(kb[0] - ka[0], kb[1] - ka[1]) or 1; ku = ((kb[0] - ka[0]) / kl, (kb[1] - ka[1]) / kl)
            ra, rb = L[0], L[-1]; rl = math.hypot(rb[0] - ra[0], rb[1] - ra[1]) or 1; ru = ((rb[0] - ra[0]) / rl, (rb[1] - ra[1]) / rl)
            if k['src'] == r['src'] == 'curb' and abs(ku[0] * ru[0] + ku[1] * ru[1]) > 0.97:
                off = max(abs((q[0] - ka[0]) * -ku[1] + (q[1] - ka[1]) * ku[0]) for q in (ra, rb))
                along = sorted([((q[0] - ka[0]) * ku[0] + (q[1] - ka[1]) * ku[1]) for q in (ra, rb)])
                gap = max(along[0] - kl, -along[1], 0)
                if off < 10 and gap < 45:
                    allp = sorted(k['line'] + [tuple(q) for q in L], key=lambda q: (q[0] - ka[0]) * ku[0] + (q[1] - ka[1]) * ku[1])
                    k['line'] = [allp[0], allp[-1]] if off < 4 else allp
                    k['len'] = math.hypot(allp[-1][0] - allp[0][0], allp[-1][1] - allp[0][1]); dup = True; break
        if not dup: keep.append(r)
    for r in keep: r['d'] = line_dist(cx, cy, r['line'])
    keep.sort(key=lambda r: (round(r['d'] / 5), -r['len']))
    out = keep[:maxn]
    for i, r in enumerate(out):
        r['num'] = i + 1
        # where to write the number: the point of the street closest to the plot, pushed a bit along it
        best = None
        for j in range(len(r['line']) - 1):
            a, b = r['line'][j], r['line'][j + 1]; dx, dy = b[0] - a[0], b[1] - a[1]; LL = dx * dx + dy * dy or 1
            t = max(0, min(1, ((cx - a[0]) * dx + (cy - a[1]) * dy) / LL)); q = (a[0] + t * dx, a[1] + t * dy)
            d = math.hypot(q[0] - cx, q[1] - cy)
            if best is None or d < best[0]: best = (d, q)
        r['at'] = best[1]
    return out


def street_label_spots(streets, cx, cy):
    """number positions that do not sit on top of each other or on the plot"""
    spots = []
    for r in streets:
        L = r['line']; cand = []
        for j in range(len(L) - 1):
            a, b = L[j], L[j + 1]
            for t in (0.15, 0.35, 0.5, 0.65, 0.85): cand.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        cand.sort(key=lambda q: math.hypot(q[0] - cx, q[1] - cy))
        pick = None
        for q in cand:
            if math.hypot(q[0] - cx, q[1] - cy) < 22: continue
            if abs(q[0] - cx) > PV_HALF - 25 or abs(q[1] - cy) > PV_HALF - 25: continue
            if all(math.hypot(q[0] - s[0], q[1] - s[1]) > 28 for s in spots): pick = q; break
        spots.append(pick or r['at'])
    return spots


# ---------- lettered blocks ----------
def block_candidates(EMPTY, OPEN, greens, PLOT, cx, cy, gap_fn, maxn=len(LETTERS)):
    """EMPTY = gen_plot's (area, x, y, poly, named) empty blocks, OPEN = open lands (poly None, extras in e[5]),
    greens = polygons. Returns lettered dicts, nearest first."""
    c = []
    for e in EMPTY:
        if math.hypot(e[1] - cx, e[2] - cy) > 650: continue
        c.append({'kind': 'empty', 'e': e, 'P': e[3], 'a': e[0], 'gap': gap_fn(e), 'pt': label_point(e[3]), 'named': [s['name'] for s in e[4]] if e[4] else []})
    for e in OPEN:
        c.append({'kind': 'open', 'e': e, 'P': None, 'a': e[0], 'gap': gap_fn(e), 'pt': (e[1], e[2]), 'mask': e[5].get('mask')})
    for G in greens:
        if len(G) < 3: continue
        a_ = abs(_sarea(G))
        if a_ < 600: continue
        gx = sum(q[0] for q in G) / len(G); gy = sum(q[1] for q in G) / len(G)
        if math.hypot(gx - cx, gy - cy) > 500 or _pip(cx, cy, G): continue
        g = min(_seg_d(x, y, G[i], G[(i + 1) % len(G)]) for x, y in PLOT for i in range(len(G)))
        c.append({'kind': 'green', 'e': None, 'P': G, 'a': a_, 'gap': g, 'pt': label_point(G)})
    c = [x for x in c if abs(x['pt'][0] - cx) < PV_HALF - 15 and abs(x['pt'][1] - cy) < PV_HALF - 15]
    c.sort(key=lambda x: (round(x['gap'] / 10), -x['a']))
    # one letter per place: drop a green that sits inside an empty block already lettered (same land twice)
    out = []
    for x in c:
        if any(math.hypot(x['pt'][0] - y['pt'][0], x['pt'][1] - y['pt'][1]) < 18 for y in out): continue
        out.append(x)
        if len(out) == maxn: break
    for i, x in enumerate(out): x['letter'] = LETTERS[i]
    return out


# ---------- text overrides ----------
ZONE_W = r'(?:اكبر\s+)?(?:منطقه\s+)?(?:ال)?خدمات'
GREEN_W = r'(?:حديقه|جنينه|مسطح(?:\s+اخضر)?|منطقه\s+خضرا|اخضر)'
NOT_W = r'(?:مش|ليس|ليست|غير|مو)\s*(?:منطقه\s+)?(?:ال)?خدمات'
# a bare number is a street of the preview only where a new order starts; after any other word it belongs to that word
# («الزيتون 2», «عرض 20», «مجاورة 7»), whatever the district is
ORDER_START = re.compile(r'(?:^|[،,.;؛:()\-–/+]|شارع|رقم|خلي|خلو|اعمل|يبقي|يكون|و)\s*و?\s*$')
TAG = re.compile(r'\{\s*([^\s@{}]{1,3})\s*@\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\}')


def parse_text(text, cands, streets, epsg0):
    """-> list of ('zone'|'green'|'notzone', cand) and ('main', street) in text order. epsg0 = (LX+OX, LY+OY)."""
    T = text or ''
    tags = {}
    for m in TAG.finditer(T):  # the bot's pins: {ب@565593.6,858697.8}
        tags.setdefault(_letter_key(m.group(1)), (float(m.group(2)) - epsg0[0], float(m.group(3)) - epsg0[1]))
    N = _norm(re.sub(r'\s*\n\s*', ' ، ', TAG.sub(' ', T)))  # one line = one sentence: a number never joins the next line's words
    by_letter = {_letter_key(c['letter']): c for c in cands}
    def cand_of(l):
        k = _letter_key(l)
        if k in tags:  # the block that had this letter when the person replied
            x, y = tags[k]
            near = min(cands, key=lambda c: math.hypot(c['pt'][0] - x, c['pt'][1] - y), default=None)
            if near and math.hypot(near['pt'][0] - x, near['pt'][1] - y) < 45: return near
            return None
        return by_letter.get(k)
    ev = []
    lets = '|'.join(sorted({re.escape(_norm(l)) for l in LETTERS} | {'ه'}, key=len, reverse=True))
    pre = r'(?:(?:المنطقه|المربع|الحته|الجزء|الحرف|حرف|البلوك)\s+)?'
    mid = r'\s*[:=\-–]?\s*(?:هي|هو|دي|ده|تبقي|يبقي|=)?\s*'
    for m in re.finditer(r'(?<![\u0600-\u06FF0-9])' + pre + r'(' + lets + r')(?![\u0600-\u06FF0-9])' + mid + r'(' + NOT_W + r'|' + ZONE_W + r'|' + GREEN_W + r')', N):
        c = cand_of(m.group(1))
        if not c: continue
        w = m.group(2)
        kind = 'notzone' if re.match(NOT_W, w) else 'green' if re.match(GREEN_W, w) else 'zone'
        ev.append((m.start(), kind, c))
    by_num = {r['num']: r for r in streets}
    for m in re.finditer(r'(?:شارع\s*(?:رقم\s*)?)?(?<![\d.,])(\d{1,2})(?![\d.,])\s*[:=\-–]?\s*(?:هو|ده|يبقي)?\s*(?:ال)?(?:شارع\s*)?(?:ال)?رئيسي', N):
        r = by_num.get(int(m.group(1)))
        if not re.match(r'شارع', m.group(0)) and not ORDER_START.search(N[:m.start(1)]): continue
        if r: ev.append((m.start(), 'main', r))
    ev.sort(key=lambda t: t[0])
    return [(k, c) for _, k, c in ev]


# ---------- annotated images ----------
COLORS = {'red': 'الأحمر', 'orange': 'البرتقالي', 'yellow': 'الأصفر', 'green': 'الأخضر', 'blue': 'الأزرق', 'purple': 'البنفسجي'}
COLOR_WORDS = {
    'red': r'احمر|حمرا|الاحمر', 'orange': r'برتقان?لي|اورنج|البرتقالي', 'yellow': r'اصفر|صفرا|الاصفر|دهبي',
    'green': r'(?:باللون|اللون|الخط|الشخبطه|المظلل|المتظلل|المتلون|الرسم)\s+(?:ال)?اخضر|خضرا|الاخضر(?!\s*(?:كبير|صغير))',
    'blue': r'ازرق|زرقا|الازرق|لبني|سماوي', 'purple': r'بنفسجي|موف|بمبي|وردي'}


def _hue_name(h):
    if h < 12 or h >= 330: return 'red'
    if h < 38: return 'orange'
    if h < 72: return 'yellow'
    if h < 165: return 'green'
    if h < 262: return 'blue'
    return 'purple'


def _trace(mask):
    """outer boundary of the biggest blob of a small bool grid (Moore neighbour tracing) -> [(r, c), ...]"""
    import numpy as np
    H, W = mask.shape
    pts = np.argwhere(mask)
    if not len(pts): return []
    r0, c0 = map(int, pts[np.lexsort((pts[:, 1], pts[:, 0]))][0])
    nb = [(-1, 0), (-1, 1), (0, 1), (1, 1), (1, 0), (1, -1), (0, -1), (-1, -1)]
    out = [(r0, c0)]; cur = (r0, c0); back = 6  # came from the west
    for _ in range(20000):
        found = False
        for k in range(8):
            d = (back + 1 + k) % 8; r, c = cur[0] + nb[d][0], cur[1] + nb[d][1]
            if 0 <= r < H and 0 <= c < W and mask[r, c]:
                back = (d + 4) % 8; cur = (r, c); found = True; break
        if not found or cur == (r0, c0): break
        out.append(cur)
    return out


def _longest_path(cells):
    """cells: set of (r, c) of a thin stroke -> ordered list along its longest path (two BFS passes)"""
    from collections import deque
    def bfs(s):
        prev = {s: None}; q = deque([s]); last = s
        while q:
            u = q.popleft(); last = u
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    v = (u[0] + dr, u[1] + dc)
                    if v in cells and v not in prev: prev[v] = u; q.append(v)
        return last, prev
    s = next(iter(cells)); a, _ = bfs(s); b, prev = bfs(a)
    path = []; u = b
    while u is not None: path.append(u); u = prev[u]
    return path


def read_marks(path, cx, cy):
    """-> (strokes, problem). stroke = {'color', 'kind': 'area'|'line', 'pts': [(x, y) local m], 'm2'}"""
    try:
        import numpy as np
        from PIL import Image
        from scipy import ndimage
    except Exception as ex: return [], f'مكتبة ناقصة ({ex})'
    try: im = Image.open(path).convert('RGB')
    except Exception as ex: return [], f'الصورة ماتفتحتش ({ex})'
    a = np.asarray(im).astype(np.int16); H, W = a.shape[:2]
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    mag = (R > 170) & (B > 170) & (G < 120) & (np.abs(R - B) < 90)
    rows = np.nonzero(mag.sum(1) > 0.28 * min(W, H))[0]; cols = np.nonzero(mag.sum(0) > 0.28 * min(W, H))[0]
    if len(rows) >= 2 and len(cols) >= 2 and rows[-1] - rows[0] > 0.25 * H and cols[-1] - cols[0] > 0.25 * W:
        y0, y1, x0, x1 = int(rows[0]), int(rows[-1]) + 1, int(cols[0]), int(cols[-1]) + 1
    elif 0.9 < W / H < 1.1: y0, y1, x0, x1 = 0, H, 0, W  # cropped to the map itself
    else: return [], 'مش لاقي إطار خريطة المعاينة (البنفسجي) في الصورة'
    bw, bh = x1 - x0, y1 - y0
    if not 0.8 < bw / bh < 1.25: return [], 'شكل خريطة المعاينة في الصورة مش مربع'
    inset = int(round(max(bw, bh) * (PV_FRAME + 6) / PV_N))
    sub = a[y0 + inset:y1 - inset, x0 + inset:x1 - inset]
    mx = sub.max(2); mn = sub.min(2); sat = (mx - mn) / np.maximum(mx, 1)
    ink = (sat > 0.45) & (mx > 90)
    # hue in degrees
    r_, g_, b_ = [sub[..., i].astype(float) for i in range(3)]; dlt = np.maximum(mx - mn, 1).astype(float)
    hue = np.where(mx == sub[..., 0], (g_ - b_) / dlt % 6, np.where(mx == sub[..., 1], (b_ - r_) / dlt + 2, (r_ - g_) / dlt + 4)) * 60
    hue = (hue + 360) % 360
    # magenta = our frame colour, never ink (a pink pen reads as purple: keep 285-320 out only near the frame)
    ink &= ~((hue > 290) & (hue < 320) & (sat > 0.8))
    px = max(bw, bh) / PV_N  # photo pixels per preview pixel
    ink = ndimage.binary_opening(ink, iterations=1)
    lab, k = ndimage.label(ndimage.binary_dilation(ink, iterations=max(2, int(4 * px))))
    m_per_px = 2 * PV_HALF / (bw - 0)
    def to_local(r, c): return (round(cx - PV_HALF + (c + x0 + inset - x0) * 2 * PV_HALF / bw, 1), round(cy + PV_HALF - (r + y0 + inset - y0) * 2 * PV_HALF / bh, 1))
    strokes = []
    sizes = ndimage.sum(ink, lab, range(1, k + 1))
    for i in range(1, k + 1):
        if sizes[i - 1] * m_per_px * m_per_px < 40: continue  # specks
        comp = (lab == i) & ink
        hs = hue[comp]; names = [_hue_name(h) for h in hs[:: max(1, len(hs) // 400)]]
        color = max(set(names), key=names.count)
        filled = ndimage.binary_fill_holes(ndimage.binary_closing(comp, iterations=max(2, int(5 * px))))
        rad = ndimage.distance_transform_edt(filled).max() * m_per_px
        step = max(1, int(round(4 * px)))
        small = filled[::step, ::step]
        if rad > 9 and small.sum() * (step * m_per_px) ** 2 > 900:  # a shaded / circled area
            ring = _trace(small)
            P = [to_local(r * step, c * step) for r, c in ring]
            P = rdp(P + [P[0]], 3.0)[:-1] if len(P) > 3 else P
            if len(P) >= 3: strokes.append({'color': color, 'kind': 'area', 'pts': P, 'm2': round(float(filled.sum()) * m_per_px ** 2)})
        else:  # a drawn line
            thin = comp[::step, ::step]
            cells = {(int(r), int(c)) for r, c in np.argwhere(thin)}
            if len(cells) < 4: continue
            path_ = _longest_path(cells)
            P = rdp([to_local(r * step, c * step) for r, c in path_], 2.5)
            ln = sum(math.hypot(P[j + 1][0] - P[j][0], P[j + 1][1] - P[j][1]) for j in range(len(P) - 1))
            if ln >= 25: strokes.append({'color': color, 'kind': 'line', 'pts': P, 'len': round(ln)})
    return strokes, None if strokes else 'مش لاقي رسم ملوّن على الخريطة'


def mark_meaning(stroke, text):
    """what a drawn stroke means: 'zone' | 'main' | 'route' | 'green', from its colour named in the caption/edits, else its shape"""
    N = _norm(text)
    clauses = re.split(r'[،,.\n؛;]|\s+و(?=\s*(?:ال)?(?:خط|لون|مظلل|اصفر|احمر|ازرق|اخضر|برتقالي|لبني))', N)
    def meaning(cl):
        if re.search(r'رئيسي', cl): return 'main'
        if re.search(r'مسار|طريق|سك[هة]|اتجاه|توصيل', cl): return 'route'
        if re.search(r'خدمات', cl): return 'zone'
        if re.search(r'حديق|جنين|مسطح', cl): return 'green'
        if re.search(r'شارع', cl): return 'main'
        return None
    for cl in clauses:
        if re.search(COLOR_WORDS[stroke['color']], cl):
            m = meaning(cl)
            if m: return m
    if stroke['kind'] == 'area':
        return 'green' if re.search(r'حديق|جنين|مسطح', N) and not re.search(r'خدمات', N) else 'zone'
    if re.search(r'مسار|طريق', N) and not re.search(r'رئيسي', N): return 'route'
    return 'main'


# ---------- the preview picture ----------
def draw_preview(out, cx, cy, PLOT, cblocks, parcels, greens, oroads, cands, streets, plot_no):
    from PIL import Image, ImageDraw, ImageFont
    N = PV_N; S = 2; M = N * S; s = M / (2 * PV_HALF)
    f = lambda x, y: ((x - cx + PV_HALF) * s, (PV_HALF - (y - cy)) * s)
    vis = lambda P: any(abs(x - cx) < PV_HALF + 60 and abs(y - cy) < PV_HALF + 60 for x, y in P)
    im = Image.new('RGB', (M, M), (150, 150, 152)); dr = ImageDraw.Draw(im)  # asphalt
    for c in cands:  # open land (no curb): tinted first, the roads are drawn over it
        if c['P'] is None and c.get('mask') is not None:
            import numpy as np
            mx0, my0, res, mk = c['mask']
            tint = Image.new('RGB', (M, M), (238, 229, 205)); mm = Image.new('L', (M, M), 0); md = ImageDraw.Draw(mm)
            rr, cc = np.nonzero(mk)
            for r, c_ in zip(rr, cc):
                x = mx0 + c_ * res; y = my0 - r * res
                if abs(x - cx) < PV_HALF + 5 and abs(y - cy) < PV_HALF + 5:
                    X, Y = f(x, y); md.rectangle([X, Y, X + res * s + 1, Y + res * s + 1], fill=255)
            im.paste(tint, (0, 0), mm)
    for w, P in sorted(oroads, key=lambda t: t[0]):
        if vis(P): dr.line([f(*q) for q in P], fill=(118, 118, 122), width=max(3, int((w + 2) * s)), joint='curve')
    for _, nl, P in cblocks:
        if vis(P) and len(P) > 2: dr.polygon([f(*q) for q in P], fill=(222, 221, 218) if nl else (236, 230, 212), outline=(250, 250, 250))
    for P in parcels:
        if vis(P) and len(P) > 2: dr.polygon([f(*q) for q in P], fill=(214, 213, 210), outline=(186, 185, 182))
    for G in greens:
        if vis(G) and len(G) > 2: dr.polygon([f(*q) for q in G], fill=(178, 196, 168))
    for c in cands:  # the lettered blocks, slightly tinted
        if c['P'] is not None and c['kind'] != 'green': dr.polygon([f(*q) for q in c['P']], fill=(238, 229, 205), outline=(120, 110, 90))
    # streets: thin dark centre line for the numbered ones
    for r in streets:
        dr.line([f(*q) for q in r['line']], fill=(70, 70, 76), width=max(2, int(1.2 * s)), joint='curve')
    # the plot
    dr.polygon([f(*q) for q in PLOT], fill=(20, 20, 20), outline=(255, 255, 255))
    dr.line([f(*q) for q in PLOT] + [f(*PLOT[0])], fill=(255, 255, 255), width=6 * S // 2)
    try:
        ft = ImageFont.truetype('DejaVuSans-Bold.ttf', 30 * S); fs_ = ImageFont.truetype('DejaVuSans-Bold.ttf', 24 * S); fb = ImageFont.truetype('DejaVuSans-Bold.ttf', 22 * S)
    except Exception: ft = fs_ = fb = ImageFont.load_default()
    X, Y = f(cx, cy)
    tag = f'{plot_no}'
    tw = dr.textlength(tag, font=fb)
    dr.rounded_rectangle([X - tw / 2 - 12 * S, Y - 70 * S, X + tw / 2 + 12 * S, Y - 34 * S], radius=10 * S, fill=(0, 0, 0), outline=(255, 255, 255), width=2 * S)
    dr.text((X, Y - 52 * S), tag, fill=(255, 255, 255), font=fb, anchor='mm')
    for r, q in zip(streets, street_label_spots(streets, cx, cy)):
        X, Y = f(*q); h = 20 * S
        dr.rounded_rectangle([X - h, Y - h, X + h, Y + h], radius=8 * S, fill=(25, 25, 30), outline=(255, 255, 255), width=2 * S)
        dr.text((X, Y), str(r['num']), fill=(255, 255, 255), font=fs_, anchor='mm')
    for c in cands:
        X, Y = f(*c['pt']); h = 26 * S
        dr.ellipse([X - h, Y - h, X + h, Y + h], fill=(255, 255, 255), outline=(0, 0, 0), width=3 * S)
        dr.text((X, Y + 2 * S), c['letter'], fill=(0, 0, 0), font=ft, anchor='mm')
    # north arrow + 100 m scale bar (grey, no strong colours inside the frame)
    ax, ay = M - 70 * S, 80 * S
    dr.polygon([(ax, ay - 36 * S), (ax - 14 * S, ay + 6 * S), (ax + 14 * S, ay + 6 * S)], fill=(30, 30, 30))
    dr.text((ax, ay + 26 * S), 'N', fill=(30, 30, 30), font=fs_, anchor='mm')
    bx, by = 50 * S, M - 60 * S
    dr.rectangle([bx, by, bx + 100 * s, by + 8 * S], fill=(30, 30, 30))
    dr.text((bx + 50 * s, by - 18 * S), '100 m', fill=(30, 30, 30), font=fb, anchor='mm')
    im = im.resize((N, N), Image.LANCZOS)
    d2 = ImageDraw.Draw(im)
    d2.rectangle([0, 0, N - 1, N - 1], outline=MAGENTA, width=PV_FRAME)
    im.save(out, quality=90)
