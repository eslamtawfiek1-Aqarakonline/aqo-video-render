"""Add بيت الوطن zone 17 (phase 9, halves 17A and 17B, 288 plots) to the city pack. Run after new_areas.py.

The city DXF still shows the older, never built housing plan there, so the plots are read off the sale brochure (image inside
Islam's PDF «بيت الوطن ال 17», 1954 x 2953 px). Only plot numbers, plot areas, service blocks and gardens are kept: no
phones, logos or prices. px = pixel of that image.

Position: the brochure draws the four roads around the zone and the parking bays of دار مصر, and all of them are on the DXF.
Y0/KY come from those (see CONTROL: the script stops if one is more than 2.5 m off). The 17B half is pasted into the brochure
2.5 % taller than its written areas allow, so it has its own scale and hangs from 17A by the street and walkway between them.

Usage: python3 zone17.py <city pack dir>      (rewrites plots, districts, mujawaras, blocks, lines)
"""
import gzip, json, math, sys
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

ZID = 17; NAME = 'بيت الوطن المنطقة 17'
# local frame: origin = south corner of the zone (pack metres), UP = north-west (top of the brochure), RT = north-east (دار مصر)
O = np.array([4853.0, -2366.0]); UP = np.array([-669.0, 675.0]) / math.hypot(669, 675); RT = np.array([UP[1], -UP[0]])
CONTROL = [(113, 948.3), (862, 686.0), (1265.5, 544.9), (2112, 249.7), (2848, -4.5)]  # px y -> DXF: north road axis, 3 bays, south road axis
KY, Y0 = np.polyfit(*zip(*CONTROL), 1)
KXA, KXB, KYB = 0.3478, 0.3466, 0.3390
A_END, B_TOP, STREET = 1261, 1301, 17.0  # last plot line of 17A, first of 17B, street between them (m)
YB0 = KY * A_END + Y0 - STREET
wa = lambda x, y: (19.0 + (x - 543) * KXA, KY * y + Y0)               # x: 19.0 = the DXF property line of the west road
wb = lambda x, y: (19.0 + (x - 550) * KXB, YB0 - (y - B_TOP) * KYB)
glob = lambda q: tuple(O + q[0] * RT + q[1] * UP)

# blocks: (x lines, y lines, numbers row by row, rounded corners: n/s = top/bottom row, w/e = left/right end)
A_ROWS = [
    ([691, 753, 811, 869, 927, 987], [312, 383, 455], [[146, 145, 144, 143, 142], [125, 126, 127, 128, 129]], 'nw sw'),
    ([1016, 1077, 1134, 1191, 1249, 1306, 1371], [312, 383, 455], [[141, 140, 139, 138, 137, 136], [130, 131, 132, 133, 134, 135]], 'ne se'),
    ([690, 761, 833], [507, 567, 625, 681, 739, 799], [[124, 107], [123, 108], [122, 109], [121, 110], [120, 111]], 'nw ne'),
    ([690, 761, 833], [828, 889, 945, 1003, 1065], [[119, 112], [118, 113], [117, 114], [116, 115]], 'sw se'),
    ([885, 943, 1001, 1059, 1116], [507, 579, 649], [[106, 105, 104, 103], [91, 92, 93, 94]], 'nw sw'),
    ([1139, 1197, 1254, 1311, 1371], [507, 579, 649], [[102, 101, 100, 99], [95, 96, 97, 98]], 'ne se'),
    ([885, 945, 1003, 1060, 1118, 1176], [922, 994, 1065], [[86, 87, 88, 89, 90], [85, 84, 83, 82, 81]], 'nw sw ne se'),
    ([1227, 1299, 1371], [702, 767, 825, 882, 939], [[56, 55], [57, 54], [58, 53], [59, 52]], 'nw ne'),
    ([1227, 1299, 1371], [968, 1025, 1083, 1140, 1197, 1261], [[60, 51], [61, 50], [62, 49], [63, 48], [64, 47]], 'sw se'),
    ([690, 751, 808, 865, 923], [1117, 1189, 1261], [[73, 74, 75, 76], [72, 71, 70, 69]], 'nw sw'),
    ([946, 1003, 1060, 1118, 1176], [1117, 1189, 1261], [[77, 78, 79, 80], [68, 67, 66, 65]], 'ne se'),
    ([543, 629], [342, 400, 457, 515], [[15], [14], [13]], ''),
    ([543, 629], [543, 601, 658, 716, 773, 831, 888], [[12], [11], [10], [9], [8], [7]], ''),
    ([543, 629], [916, 974, 1031, 1088, 1145, 1203, 1261], [[6], [5], [4], [3], [2], [1]], 'sw se'),
    ([720, 777, 835, 892, 949, 1008], [160, 251], [[18, 19, 20, 21, 22]], 'ne se'),
    ([1067, 1125, 1182, 1240, 1298], [163, 251], [[23, 24, 25, 26]], 'nw sw')]
A_FREE = {  # plots on the curves, traced
    17: [(601, 201), (634, 178), (667, 164), (700, 159), (720, 159), (720, 251), (693, 255), (665, 269)],
    16: [(583, 222), (645, 289), (633, 313), (629, 342), (543, 342), (545, 310), (557, 263)],
    27: [(1298, 163), (1369, 168), (1356, 251), (1298, 251)],
    28: [(1369, 168), (1415, 185), (1468, 226), (1408, 277), (1385, 260), (1356, 251)],
    29: [(1484, 250), (1500, 285), (1505, 330), (1505, 352), (1431, 352), (1430, 325), (1423, 300)]}
B_ROWS = [
    ([696, 761, 819, 876, 934, 995], [1301, 1374, 1448], [[18, 19, 20, 21, 22], [39, 38, 37, 36, 35]], 'nw sw'),
    ([1023, 1083, 1141, 1199, 1256, 1314, 1379], [1301, 1374, 1448], [[23, 24, 25, 26, 27, 28], [34, 33, 32, 31, 30, 29]], 'ne se'),
    ([696, 768, 840], [1502, 1563, 1625, 1687, 1750, 1811], [[40, 59], [41, 58], [42, 57], [43, 56], [44, 55]], 'nw ne'),
    ([696, 768, 840], [1841, 1903, 1965, 2027, 2089, 2154], [[45, 54], [46, 53], [47, 52], [48, 51], [49, 50]], 'sw se'),
    ([892, 949, 1007, 1065, 1122], [1502, 1575, 1649], [[60, 61, 62, 63], [75, 74, 73, 72]], 'nw sw'),
    ([1149, 1206, 1263, 1321, 1379], [1502, 1575, 1649], [[64, 65, 66, 67], [71, 70, 69, 68]], 'ne se'),
    ([892, 953, 1010, 1067, 1125, 1183], [1856, 1945], [[76, 77, 78, 79, 80]], 'sw se'),
    ([892, 953, 1010, 1067, 1125, 1183], [2007, 2080, 2154], [[85, 84, 83, 82, 81], [86, 87, 88, 89, 90]], 'nw sw ne se'),
    ([1235, 1307, 1379], [1703, 1766, 1825, 1884], [[97, 98], [96, 99], [95, 100]], 'nw ne'),
    ([1235, 1307, 1379], [1913, 1972, 2031, 2091, 2154], [[94, 101], [93, 102], [92, 103], [91, 104]], 'sw se'),
    ([696, 759, 817, 875, 932, 995], [2208, 2281, 2355], [[115, 114, 113, 112, 111], [116, 117, 118, 119, 120]], 'nw sw'),
    ([1023, 1085, 1143, 1200, 1258, 1315, 1379], [2208, 2281, 2355], [[110, 109, 108, 107, 106, 105], [121, 122, 123, 124, 125, 126]], 'ne se'),
    ([550, 635], [1301, 1363, 1422, 1481, 1540, 1599, 1658], [[17], [16], [15], [14], [13], [12]], 'nw ne'),
    ([550, 635], [1682, 1741, 1800, 1859, 1918, 1977], [[11], [10], [9], [8], [7]], ''),
    ([550, 635], [2001, 2060, 2119, 2178, 2237, 2296, 2355], [[6], [5], [4], [3], [2], [1]], 'sw se')]
# column beside دار مصر: 20 m deep plots whose east side follows the slanted road, so width = written area / 20
A_EAST = [(1431, [352, 414, 472, 530, 587, 645], [30, 31, 32, 33, 34]), (1431, [673, 731, 788, 845, 903, 960, 1017, 1075], [35, 36, 37, 38, 39, 40, 41]),
          (1431, [1103, 1161, 1218, 1275, 1333, 1389], [42, 43, 44, 45, 46])]
B_EAST = [(1439, [1417, 1476, 1535, 1594, 1653, 1712, 1770, 1830, 1889], [142, 141, 140, 139, 138, 137, 136, 135]),
          (1439, [1919, 1978, 2037, 2096, 2155, 2214, 2273, 2332], [134, 133, 132, 131, 130, 129, 128])]
B_FREE = {127: [(1439, 2332), (1530, 2332), (1531, 2395), (1412, 2395), (1427, 2380), (1436, 2362)]}  # its south edge is hidden in the brochure: depth from the written area
# written areas (m²); everything not listed is 500, the west column 600
AREA_A = {17: 1052, 16: 1014, 18: 642, 19: 638, 20: 634, 21: 630, 22: 611, 23: 602, 24: 614, 25: 610, 26: 605, 27: 685, 28: 878, 29: 760, 30: 597, 31: 546,
          32: 548, 33: 551, 34: 553, 35: 557, 36: 560, 37: 563, 38: 565, 39: 568, 40: 570, 41: 567, 42: 577, 43: 580, 44: 582, 45: 585, 46: 588, 1: 585,
          146: 546, 142: 525, 125: 558, 129: 525, 141: 525, 136: 543, 130: 525, 135: 555, 124: 517, 107: 517, 120: 525, 111: 525, 119: 525, 112: 525,
          116: 536, 115: 536, 106: 505, 91: 505, 99: 508, 98: 508, 86: 520, 85: 520, 90: 492, 81: 492, 73: 520, 72: 520, 80: 492, 65: 492,
          56: 561, 55: 561, 64: 542, 47: 542}
AREA_B = {17: 615, 1: 585, 18: 558, 22: 525, 39: 558, 35: 525, 23: 525, 28: 555, 34: 525, 29: 555, 40: 517, 59: 517, 41: 525, 58: 525, 42: 525, 57: 525,
          43: 525, 56: 525, 44: 525, 55: 525, 45: 525, 54: 525, 46: 525, 53: 525, 47: 525, 52: 525, 48: 525, 51: 525, 49: 542, 50: 542, 60: 492, 75: 492,
          67: 495, 68: 495,  # 68 has no written area: same shape as 67
          76: 626, 77: 600, 78: 600, 79: 600, 80: 592, 85: 520, 86: 520, 81: 492, 90: 492, 97: 530, 98: 530, 91: 530, 104: 530, 115: 545, 116: 545,
          111: 538, 120: 538, 110: 538, 121: 538, 105: 530, 126: 531, 142: 592, 141: 595, 140: 597, 139: 600, 138: 603, 137: 605, 136: 608, 135: 610,
          134: 614, 133: 617, 132: 620, 131: 622, 130: 625, 129: 628, 128: 630, 127: 694}
for d_ in (AREA_A, AREA_B): d_.update({n: 600 for n in range(2, 17) if n not in d_})
PARK = {'A': [('خدمات', (885, 697, 1051, 873)), ('حديقة', (1057, 702, 1183, 873))], 'B': [('حديقة', (892, 1703, 1098, 1833)), ('خدمات', (1101, 1703, 1183, 1833))]}
SOUTH = [(545, 2383), (1524, 2383), (1524, 2750), (1500, 2788), (1410, 2788), (1300, 2765), (1200, 2750), (900, 2750), (780, 2775), (740, 2790), (565, 2790), (545, 2770)]  # the big pink service land
R = 6.0  # corner radius that turns 20 x 25 into the written 492


def cells(rows, east, free, w):
    out = {}
    for xs, ys, nums, rnd in rows:
        (x0, y1), (x1, y0) = w(xs[0], ys[0]), w(xs[-1], ys[-1]); shape = box(x0, y0, x1, y1)
        for c in rnd.split():
            X, sx = (x0, 1) if c[1] == 'w' else (x1, -1); Y, sy = (y1, -1) if c[0] == 'n' else (y0, 1)
            shape = shape.difference(Polygon([(X, Y), (X + sx * R, Y), (X + sx * R, Y + sy * R), (X, Y + sy * R)]).difference(Point(X + sx * R, Y + sy * R).buffer(R)))
        for j, row in enumerate(nums):
            for i, n in enumerate(row):
                a, b = w(xs[i], ys[j]), w(xs[i + 1], ys[j + 1]); assert n not in out, n
                out[n] = box(a[0], b[1], b[0], a[1]).intersection(shape)
    for x, ys, nums in east:
        for n, t, b in zip(nums, ys, ys[1:]):
            (x0, y1), (_, y0) = w(x, t), w(x, b); wd = (AREA_A if w is wa else AREA_B)[n] / (y1 - y0); assert n not in out, n
            out[n] = box(x0, y0, x0 + wd, y1)
    for n, q in free.items(): assert n not in out, n; out[n] = Polygon([w(*v) for v in q])
    return out


def build():
    """-> {'A': {n: polygon}, 'B': ...}, services/gardens [(kind, polygon)], in the local frame."""
    for px, y in CONTROL:
        if abs(KY * px + Y0 - y) > 2.5: raise SystemExit(f'control px {px}: {KY * px + Y0 - y:.1f} m off')
    H = {'A': cells(A_ROWS, A_EAST, A_FREE, wa), 'B': cells(B_ROWS, B_EAST, B_FREE, wb)}
    if sorted(H['A']) != list(range(1, 147)) or sorted(H['B']) != list(range(1, 143)): raise SystemExit('a number is missing')
    parks = [(k, box(*w(x0, y1), *w(x1, y0)).buffer(-R).buffer(R)) for h, w in (('A', wa), ('B', wb)) for k, (x0, y0, x1, y1) in PARK[h]]
    return H, parks + [('خدمات', Polygon([wa(*v) for v in SOUTH]))]


def main(C):
    rd = lambda k: json.load(gzip.open(f'{C}/{k}.json.gz', 'rt', encoding='utf-8'))
    def save(k, d):
        with gzip.open(f'{C}/{k}.json.gz', 'wt', encoding='utf-8') as f: json.dump(d, f, ensure_ascii=False, separators=(',', ':'))
    pg = lambda f: Polygon([(f[i] / 10, f[i + 1] / 10) for i in range(0, len(f), 2)]).buffer(0)
    G = lambda g: Polygon([glob(q) for q in g.exterior.coords])
    flat = lambda g: [int(round(v * 10)) for q in list(g.exterior.coords)[:-1] for v in q]
    H, parks = build(); P, D, M, B, L = (rd(k) for k in ('plots', 'districts', 'mujawaras', 'blocks', 'lines'))
    P = [p for p in P if p[4] != ZID]; D = [d for d in D if d['i'] != ZID]; M = [m for m in M if m['district'] != NAME]
    zone = G(Polygon([(17, 7), (361, 7), (361, 937), (17, 937)]))
    P = [p for p in P if not zone.contains(Point(p[1], p[2]))]  # numbers of the old housing plan
    B = [b for b in B if not zone.contains(pg(b[2]).representative_point())]
    for k in L:  # the old plan's lines, cut at the zone edge
        keep = []
        for a in L[k]:
            q = [(a[i] / 10, a[i + 1] / 10) for i in range(0, len(a), 2)]
            if len(q) < 2 or not LineString(q).intersects(zone): keep.append(a); continue
            r = LineString(q).difference(zone)
            keep += [[int(round(v * 10)) for t in s.coords for v in t] for s in getattr(r, 'geoms', [r]) if s.geom_type == 'LineString' and s.length > 1]
        L[k] = keep
    out = {}
    for h, areas in (('A', AREA_A), ('B', AREA_B)):
        for n, g in sorted(H[h].items()):
            c = G(g).representative_point() if n in (16, 17, 28, 29) and h == 'A' else G(g).centroid
            P.append([n, round(c.x, 1), round(c.y, 1), float(areas.get(n, 500)), ZID, 0, flat(G(g))])
        out[h] = unary_union([g.buffer(12, join_style=2) for g in H[h].values()]).buffer(-6, join_style=2)
        out[h] = Polygon(out[h].exterior)
    out['B'] = max(getattr(out['B'].difference(out['A']), 'geoms', [out['B'].difference(out['A'])]), key=lambda g: g.area)
    for h in 'AB': M.append({'district': NAME, 'muj': h, 'p': flat(G(out[h]))})
    D.append({'i': ZID, 'p': flat(G(Polygon(unary_union([out['A'].buffer(4), out['B'].buffer(4)]).exterior)))})
    land = unary_union([g.buffer(5.2, join_style=2) for h in 'AB' for g in H[h].values()]).buffer(-2.7, join_style=1)  # walkways between plots are part of the block
    for g in land.geoms:
        nl = sum(g.contains(q.representative_point()) for h in 'AB' for q in H[h].values()); g = Polygon(g.exterior)
        B.append([round(g.area), nl, flat(G(g))])
    for k, g in parks:
        B.append([round(g.area), 0, flat(G(g))])
        if k == 'حديقة': L['green'].append(flat(G(g)))
    for k, d in (('plots', P), ('districts', D), ('mujawaras', M), ('blocks', B), ('lines', L)): save(k, d)
    print('zone 17:', {h: len(H[h]) for h in H}, 'plots,', len(land.geoms), 'blocks,', len(parks), 'service/garden blocks')


if __name__ == '__main__': main(sys.argv[1])
