"""Ground of the new picture engine (gen_plot.py --visual): the streets, curbs, pavements, parcels and gardens of the city map
as distance fields, so the scene draws them sharp from the air and from the pavement. Nothing here is specific to one plot.

  public/auto/env_near.png   1040 m around the plot, 0.25 m per pixel   (street level)
  public/auto/env_far.png    the whole 5.2 km map
      R = distance to the curb       128 = on the curb, above = pavement / land, below = street   (near 1/8 m, far 1/2 m per step)
      G = distance to a parcel line  0 = on the line                                              (near 1/16 m, far 1/4 m per step)
      B = near: how much the buildings around hide the sky (contact shade). far: green land
  returned for plot.json: the curb as line pieces near the plot (a real 15 cm step at street level), the trees with those that
  stood on the asphalt moved to the pavement, and a report for the checks.
"""
import math
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

NEAR_STEP, FAR_STEP, LINE_NEAR, LINE_FAR = 1 / 8, 1 / 2, 1 / 16, 1 / 4
CURB_R = 170   # m around the plot that get a real curb step


def disk(r):
    k = int(math.ceil(r)); y, x = np.ogrid[-k:k + 1, -k:k + 1]
    return x * x + y * y <= r * r


# opening / closing with a disk through distances: the same result as morphology, at a cost that does not grow with the radius
def erode(m, r): return nd.distance_transform_edt(m) > r
def dilate(m, r): return nd.distance_transform_edt(~m) <= r
def opened(m, r): return dilate(erode(m, r), r)
def closed(m, r): return ~opened(~m, r)


class Sheet:
    def __init__(s, half, ox, oy, n):
        s.half, s.ox, s.oy, s.n, s.k = half, ox, oy, n, n / (2 * half)

    def f(s, P): return [((x - s.ox + s.half) * s.k, (s.half - (y - s.oy)) * s.k) for x, y in P]

    def vis(s, P): return any(abs(x - s.ox) < s.half + 60 and abs(y - s.oy) < s.half + 60 for x, y in P)

    def draw(s, lines=(), polys=(), width=0.0):
        im = Image.new('L', (s.n, s.n), 0); d = ImageDraw.Draw(im); w = max(1, int(round(width * s.k)))
        for P in lines:
            if len(P) > 1 and s.vis(P): d.line(s.f(P), fill=255, width=w, joint='curve' if w > 3 else None)
        for P in polys:
            if len(P) > 2 and s.vis(P): d.polygon(s.f(P), fill=255)
        return np.asarray(im) > 0

    def at(s, x, y): return int((x - s.ox + s.half) * s.k), int((s.half - (y - s.oy)) * s.k)


def streets(sh, cblocks, plots, parcel, road, greens, oroads):
    """The street surface = the free space of the map that the road centrelines run through. The map draws curbs, medians and parcels
    as lines; a region closed by those lines with a road running along it is asphalt. Where the lines leave the space open (desert
    edge, new land) the drawn width of the road is used, and where no centreline exists the gap between the curb blocks."""
    k, n = sh.k, sh.n
    land = sh.draw(polys=plots)
    bar = sh.draw(lines=parcel + road, width=0.25) | land | sh.draw(polys=greens)
    lab, cnt = nd.label(~bar)
    size = np.bincount(lab.ravel(), minlength=cnt + 1) / k / k
    hit = np.zeros(cnt + 1); xs, ys = [], []
    for w, P in oroads:
        if w < 5 or not sh.vis(P): continue
        for a, b in zip(P, P[1:]):
            ln = math.dist(a, b)
            if ln < 0.5: continue
            t = np.arange(0, ln, 2.0) / ln; nx, ny = -(b[1] - a[1]) / ln, (b[0] - a[0]) / ln
            for o in (-3, -1.5, 0, 1.5, 3):
                xs.append(a[0] + (b[0] - a[0]) * t + nx * o); ys.append(a[1] + (b[1] - a[1]) * t + ny * o)
    if xs:
        X = ((np.concatenate(xs) - sh.ox + sh.half) * k).astype(int); Y = ((sh.half - (np.concatenate(ys) - sh.oy)) * k).astype(int)
        ok = (X >= 0) & (Y >= 0) & (X < n) & (Y < n); np.add.at(hit, lab[Y[ok], X[ok]], 1)
    # half the width of every region at its widest. The strip between a curb and the parcels is 3-4 m wide: a pavement, never a lane.
    # A street is a long band 4.4 m or wider that a centreline touches, or a very long one where OpenStreetMap has nothing yet
    half = np.zeros(cnt + 1); half[1:] = nd.maximum(nd.distance_transform_edt(~bar), lab, np.arange(1, cnt + 1)) / k
    lane = half >= (2.2 if k > 1.5 else 1.8)
    band = size / np.maximum(half, 0.1) ** 2
    keep = lane & (size > 40) & ((hit / np.maximum(size, 1) > 0.09) | ((half < 9) & (((hit > 0) & (band > 25)) | (band > 70)))); keep[0] = False
    r = keep[lab]
    # the lines themselves (curb drawn twice, a break in the asphalt) are closed; slivers thinner than a lane are not a street
    # a band narrower than a lane that runs along the numbered plots is their pavement, even where it opens into a wider corner. (Half a
    # street, cut off by a drawn centre line, can be as narrow, but lies further out.) It goes before the closing joins the two
    if k > 2:
        thin = r & ~opened(r, 1.95 * k); tl, c = nd.label(thin); by = nd.distance_transform_edt(~land) < 3.9 * k
        share = np.bincount(tl.ravel(), weights=by.ravel(), minlength=c + 1) / np.maximum(np.bincount(tl.ravel(), minlength=c + 1), 1)
        off = share > 0.6; off[0] = False; r &= ~off[tl]
    r = closed(r, 0.7 * k) & ~land
    r = opened(r, min(2.1 * k, 30)) if k > 2 else r
    # open space: too big a region for its centreline -> the road's own width. No centreline at all -> the gap between curb blocks
    drawn = np.zeros((n, n), bool)
    for w in sorted({w for w, _ in oroads}): drawn |= sh.draw(lines=[P for w_, P in oroads if w_ == w], width=max(w, 6))
    loose = (~keep & (size > 4000))[lab]
    r |= opened(drawn & loose & ~land, 1.2 * k)
    blk = sh.draw(polys=[P for _, _, P in cblocks])
    far_from = nd.distance_transform_edt(~(r | drawn)) > 45 * k if (r | drawn).any() else np.ones((n, n), bool)
    ring = sh.draw(lines=[P + [P[0]] for _, _, P in cblocks], width=22)
    r |= opened(ring & ~blk & ~land & far_from, 1.5 * k)
    # where a centreline passes from one piece of asphalt to the next, the gap of a few metres (drawn stop lines, islands of a junction) is street
    if k > 2: r |= closed(r, 4.0 * k) & sh.draw(lines=[P for w, P in oroads if w >= 6], width=6) & ~land & ~(nd.distance_transform_edt(~land) < 3.0 * k)
    # medians: two curb lines a few metres apart in the middle of a street hold a strip that is not asphalt
    if k > 1.5: r &= ~opened(closed(sh.draw(lines=road), 2.1 * k), 0.45 * k)
    # traffic islands: crumbs under 14 m² are drawing noise, not islands
    il, c = nd.label(~r); a = np.bincount(il.ravel(), minlength=c + 1) / k / k
    small = a < 14; small[0] = False
    r |= small[il]
    rl, c = nd.label(r); a = np.bincount(rl.ravel(), minlength=c + 1) / k / k
    small = a < 120; small[0] = False
    return r & ~small[rl] & ~land


def field(mask, k):
    """signed distance in metres to the edge of the mask: + outside, - inside"""
    return (nd.distance_transform_edt(~mask) - nd.distance_transform_edt(mask)) / k


def line_distance(sh, lines, reach):
    """metres to the nearest map line, measured to the line itself and not to its pixels, so a thin line stays straight"""
    im = Image.new('I', (sh.n, sh.n), 0); d = ImageDraw.Draw(im); seg = [(0, 0, 1, 0)]
    for P in lines:
        if not sh.vis(P): continue
        Q = sh.f(P)
        for a, b in zip(Q, Q[1:]):
            if min(a[0], b[0]) > sh.n or min(a[1], b[1]) > sh.n or max(a[0], b[0]) < 0 or max(a[1], b[1]) < 0 or a == b: continue
            d.line([a, b], fill=len(seg)); seg.append((*a, *b))
    ids = np.asarray(im); dist, (iy, ix) = nd.distance_transform_edt(ids == 0, return_indices=True); out = np.minimum(dist / sh.k, reach).astype(np.float32)
    y, x = np.nonzero(dist < 2.5 * sh.k if sh.k > 2 else dist < 3); s = np.array(seg, np.float32)[ids[iy[y, x], ix[y, x]]]
    px, py, ux, uy = x + 0.5 - s[:, 0], y + 0.5 - s[:, 1], s[:, 2] - s[:, 0], s[:, 3] - s[:, 1]
    t = np.clip((px * ux + py * uy) / np.maximum(ux * ux + uy * uy, 1e-6), 0, 1)
    out[y, x] = np.hypot(px - ux * t, py - uy * t) / sh.k
    return out


def contour(sdf, sh, cx, cy, r):
    """the zero line of the field inside r metres, as short pieces [x0,y0,x1,y1] with the land on the left (marching squares)"""
    step = 1  # pixel: 0.34 m
    x0, y0 = sh.at(cx - r, cy + r); m = int(2 * r * sh.k / step)
    g = sdf[y0:y0 + m * step + 1:step, x0:x0 + m * step + 1:step]
    if g.shape[0] < 3 or g.shape[1] < 3: return []
    a, b, c, d = g[:-1, :-1], g[:-1, 1:], g[1:, 1:], g[1:, :-1]
    code = (a > 0) * 1 + (b > 0) * 2 + (c > 0) * 4 + (d > 0) * 8
    J, I = np.nonzero((code > 0) & (code < 15)); out = []
    t = lambda p, q: p / (p - q)
    for j, i in zip(J, I):
        A, B, C_, D, s = g[j, i], g[j, i + 1], g[j + 1, i + 1], g[j + 1, i], code[j, i]
        N_, E_, S_, W_ = (i + (t(A, B) if (A > 0) != (B > 0) else 0), j), (i + 1, j + (t(B, C_) if (B > 0) != (C_ > 0) else 0)), \
            (i + (t(D, C_) if (D > 0) != (C_ > 0) else 0), j + 1), (i, j + (t(A, D) if (A > 0) != (D > 0) else 0))
        seg = {1: (W_, N_), 2: (N_, E_), 3: (W_, E_), 4: (E_, S_), 6: (N_, S_), 7: (W_, S_), 8: (S_, W_), 9: (S_, N_), 11: (S_, E_), 12: (E_, W_), 13: (E_, N_), 14: (N_, W_)}
        for p, q in ([seg[int(s)]] if int(s) in seg else [seg[1], seg[4]] if s == 5 else [seg[2], seg[8]]):
            w = lambda v: ((x0 + v[0] * step) / sh.k - sh.half + sh.ox, sh.half - (y0 + v[1] * step) / sh.k + sh.oy)
            (px, py), (qx, qy) = w(p), w(q)
            if abs(px - qx) + abs(py - qy) > 0.02: out.append((px, py, qx, qy))
    return out


def joined(seg):
    """straight neighbours become one piece: a street edge is a few long lines, not thousands of small ones"""
    key = lambda x, y: (round(x * 50), round(y * 50)); nxt = {}
    for i, s in enumerate(seg): nxt.setdefault(key(s[0], s[1]), []).append(i)
    ends = {key(s[2], s[3]) for s in seg}; used = [False] * len(seg); lines = []
    for i in sorted(range(len(seg)), key=lambda i: key(seg[i][0], seg[i][1]) in ends):
        if used[i]: continue
        used[i] = True; L = [(seg[i][0], seg[i][1]), (seg[i][2], seg[i][3])]
        while True:
            j = next((j for j in nxt.get(key(*L[-1]), []) if not used[j]), None)
            if j is None: break
            used[j] = True; L.append((seg[j][2], seg[j][3]))
        lines.append(simple(L, 0.07))
    return [[[round(float(x), 2), round(float(y), 2)] for x, y in L] for L in lines if len(L) > 1]


def simple(P, tol):  # Douglas-Peucker without recursion
    keep = {0, len(P) - 1}; st = [(0, len(P) - 1)]
    while st:
        a, b = st.pop(); ax, ay = P[a]; dx, dy = P[b][0] - ax, P[b][1] - ay; ln = math.hypot(dx, dy); far, at = tol, 0
        for i in range(a + 1, b):
            d = abs(dx * (P[i][1] - ay) - dy * (P[i][0] - ax)) / ln if ln > 1e-6 else math.hypot(P[i][0] - ax, P[i][1] - ay)
            if d > far: far, at = d, i
        if at: keep.add(at); st += [(a, at), (at, b)]
    return [P[i] for i in sorted(keep)]


def sheet(job):
    """one map: the streets are found on a sheet of half (or a third of) the detail, the thin parcel lines are measured at full detail"""
    half, ox, oy, n, coarse, step, line_step, out, G = job
    sh = Sheet(half, ox, oy, coarse); full = Sheet(half, ox, oy, n)
    r = streets(sh, G['cblocks'], G['blocks'], G['parcel'], G['road'], G['greens'], G['oroads'])
    # smoothing the field rounds the pixel stairs away; the edge moves by centimetres
    sdf = nd.gaussian_filter(field(r, sh.k).astype(np.float32), 0.62 * sh.k if sh.k > 1.5 else 0.6)
    up = lambda a: a if n == coarse else np.asarray(Image.fromarray(a).resize((n, n), Image.BICUBIC))
    ld = line_distance(full, G['parcel'] + [P + [P[0]] for P in G['blocks']], 255 * line_step)
    if sh.k > 1.5: third = np.clip(nd.gaussian_filter(sh.draw(polys=[b['p'] for b in G['buildings']]).astype(np.float32), 2.6 * sh.k) * 1.6, 0, 1)
    else: third = nd.gaussian_filter((sh.draw(polys=G['greens']) & ~r).astype(np.float32), 0.6)
    im = np.stack([np.clip(128 + up(sdf) / step, 0, 255), np.clip(ld / line_step, 0, 255), np.clip(up(third), 0, 1) * 255], -1)
    Image.fromarray(im.round().astype(np.uint8)).save(out, compress_level=2)
    return r, sdf


def replant(trees, sdf, sh, houses):
    """a tree on the asphalt steps back to the pavement; one inside a building goes"""
    gy, gx = np.gradient(sdf); out = []
    for t in trees:
        X, Y = sh.at(t[0], t[1])
        if not (2 <= X < sh.n - 2 and 2 <= Y < sh.n - 2): out.append(t); continue
        d = sdf[Y, X]
        if d < 0.9:
            g = math.hypot(gx[Y, X], gy[Y, X])
            if g < 1e-3 or d < -9: continue
            x, y = t[0] + gx[Y, X] / g * (1.0 - d), t[1] - gy[Y, X] / g * (1.0 - d); X, Y = sh.at(x, y)
            if not (0 <= X < sh.n and 0 <= Y < sh.n) or sdf[Y, X] < 0.4: continue
            t = [round(float(x), 1), round(float(y), 1), *t[2:]]
        if not houses[Y, X]: out.append(t)
    return out


def across(sdf, sh, plot, face):
    """metres from the middle of the facade to the curb in front of it, and how wide that street is (None: no street within 60 m)"""
    (ax, ay), (bx, by) = plot[0], plot[1]; mx, my = (ax + bx) / 2, (ay + by) / 2; a = None
    for i in range(0, 480):
        d = i / 4; X, Y = sh.at(mx + face[0] * d, my + face[1] * d)
        if not (0 <= X < sh.n and 0 <= Y < sh.n): break
        if a is None and sdf[Y, X] < 0: a = d
        elif a is not None and sdf[Y, X] > 0: return a, round(d - a, 1)
        if a is None and d > 60: break
    return a, None


def write(G, cx, cy, plot, face, R, out, near=520, quick=False):
    ncx, ncy = round(cx), round(cy)
    jobs = [(near, ncx, ncy, 4096, 3072, NEAR_STEP, LINE_NEAR, f'{out}/env_near.png', G), (R, 0, 0, 3072, 3072, FAR_STEP, LINE_FAR, f'{out}/env_far.png', G)]
    if quick: near, n = CURB_R + 15, 1088; jobs = [(near, ncx, ncy, n, n, NEAR_STEP, LINE_NEAR, f'{out}/env_near.png', G)]; r, sdf = sheet(jobs[0])  # the checks: same steps, only the land around the plot
    else:
        n = 3072
        with ProcessPoolExecutor(2) as ex: (r, sdf), _ = ex.map(sheet, jobs)
    sn = Sheet(near, ncx, ncy, n)
    X, Y = sn.at(cx, cy); w = int(60 * sn.k); around = sdf[Y - w:Y + w, X - w:X + w]
    pm = sn.draw(polys=[plot])
    curb_m, width = across(sdf, sn, plot, face)
    houses = sn.draw(polys=[b['p'] for b in G['buildings']]); hp = houses.sum()
    return {'curb': joined(contour(sdf, sn, cx, cy, CURB_R)),
            'report': {'street_near': round(float((around < 0).mean()), 3), 'plot_on_street': round(float(r[pm].mean()) if pm.any() else 1.0, 4),
                       'to_street': round(float(sdf[pm].min()) if pm.any() else -1, 2),
                       'front_curb': curb_m, 'front_width': width,
                       'buildings_on_street': round(float((houses & r).sum() / hp), 3) if hp else 0},
            'trees': replant(G['trees'], sdf, sn, dilate(houses, 1.2 * sn.k))}
