"""Which plot of the map a number means. Inside one industrial zone a number belongs to one plot; between zones it repeats, so the zone the person
writes («السادسة», «المنطقة الصناعية السادسة», «6») decides, and a number is never taken from another zone. Data: city/industrial.json.gz, made by
scripts/plot/build_pack/industrial_zones.py.  scripts/industrial/check_zones.py tries every zone and every number."""
from urllib.parse import unquote
import gzip, json, math, re

ORD = {'1': 'اولي|اول|واحد', '2': 'ثانيه|تانيه|ثاني|اتنين', '3': 'ثالثه|تالته|ثالث|تلاته', '4': 'رابعه|رابع|اربعه', '5': 'خامسه|خامس|خمسه', '6': 'سادسه|سادس|سته',
       '7': 'سابعه|سابع|سبعه', '8': 'ثامنه|تامنه|ثامن|تمانيه', '9': 'تاسعه|تاسع|تسعه', '10': 'عاشره|عاشر|عشره'}
def fold(s):
    s = re.sub('[\u064B-\u0652\u0640]', '', str(s or '')); s = re.sub('[أإآ]', 'ا', s).replace('ى', 'ي').replace('ة', 'ه')
    return re.sub(r'\s+', ' ', s.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789'))).strip().lower()
def zone_of(text):
    """the zone a text names: '6', 'warehouses', or None. A city district, a phase or a street in the same line is not a zone"""
    s = re.sub(r'(منطقه\s+(?:ال)?(?:صناعيه\s+)?)رقم', r'\1', fold(text)); s = re.sub(r'(مرحله|مجاوره|حي|بلوك|شارع|طريق|محور|قطعه|رقم|كم|كيلو)\s*(ال)?(رقم\s*)?[\w]+', ' ', s)
    if re.search(r'(^|\s)(ال)?مخازن', s) and not re.search('صناعي', s): return 'warehouses'
    hit = {k for k, w in ORD.items() if re.search(rf'(^|[\s(])(و?ال)?({w})(?!\s*عشر)($|[\s،,)\-.])', s)}
    hit |= {str(int(n)) for n in re.findall(r'(?<![\d./])(\d{1,2})(?![\d./])', s)}
    return hit.pop() if len(hit) == 1 else None
def load(city='city'):
    with gzip.open(f'{city}/industrial.json.gz', 'rt', encoding='utf-8') as f: return json.load(f)
m2 = lambda a: f'{round(a):,}'.replace(',', '٬')
def find(Z, text, number, written=None, near=None):
    """-> (row, notes) or raises LookupError with what the person has to send. written = the area in the request, near = map metres"""
    z = zone_of(text); notes = []
    if z and z not in Z: raise LookupError(f'المنطقة المكتوبة «{str(text).strip()}» مش مرسومة على خريطة المصنع: ابعت لوكيشن من جوه القطعة')
    have = {k: [r for r in v['plots'] if r[0] == number] for k, v in Z.items() if not z or k == z}; have = {k: v for k, v in have.items() if v}
    if not have:
        if not z: return None, notes  # no industrial zone named and no industrial plot with this number: the caller goes on with the city plots
        n = [r[0] for r in Z[z]['plots']]; raise LookupError(f'قطعة رقم {number} مش موجودة في {Z[z]["name"]}: أرقامها على الخريطة من {min(n)} لـ {max(n)}. راجع الرقم أو ابعت لوكيشن من جوه القطعة')
    if near is None and len(have) > 1:
        raise LookupError(f'رقم {number} موجود في أكتر من منطقة صناعية ({"، ".join(Z[k]["name"].replace("المنطقة الصناعية ", "") for k in have)}): اكتب «اسم المنطقة الصناعية» في الطلب')
    c = [r for v in have.values() for r in v]; k = next(iter(have))
    if near: c.sort(key=lambda r: math.hypot(r[1] - near[0], r[2] - near[1]))
    elif len(c) > 1:
        fit = [r for r in c if written and r[3] and abs(r[3] - written) <= .1 * written]
        if len(fit) != 1: raise LookupError(f'رقم {number} مرسوم في {Z[k]["name"]} على {len(c)} قطع ({"، ".join(m2(r[3]) + " م²" for r in c if r[3])}): اكتب مساحة الأرض المظبوطة أو ابعت لوكيشن من جوه القطعة')
        c = fit
    r = c[0]
    if not r[5]: raise LookupError(f'قطعة رقم {number} موجودة في {Z[k]["name"]}، بس حدودها مش مقفولة على الخريطة فمش هقدر أرسمها صح: ابعت كروكي بالأبعاد')
    if r[4]: notes.append(f'قطعة {number} مرسومة على الخريطة جوه حدود واحدة مع {"، ".join(map(str, r[4][:5]))}{" وغيرهم" if len(r[4]) > 5 else ""}، فالحدود اللي في الفيديو ليهم كلهم')
    return r, notes

def coords(s):
    # every way Google Maps writes a place: «30.37, 30.55», «search/30.37,+30.55», «!3d30.37!4d30.55» (the place itself; «@» is only the middle of the screen), 30°22'35.1"N 30°33'21.4"E
    s = unquote(unquote(str(s))); s = s.translate(str.maketrans('٠١٢٣٤٥٦٧٨٩٫', '0123456789.')); exact = re.findall(r'!3d(-?\d{1,2}\.\d{3,})!4d(-?\d{1,3}\.\d{3,})', s); pair = re.findall(r'(-?\d{1,2}\.\d{3,})[\s+]*[,،][\s+]*(-?\d{1,3}\.\d{3,})', s); at = re.findall(r'@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)', s)
    dms = re.findall(r"""(\d{1,2})°(\d{1,2})['′’](\d{1,2}(?:\.\d+)?)(?:["″”]|'')?\s*N[\s+,]*(\d{1,3})°(\d{1,2})['′’](\d{1,2}(?:\.\d+)?)(?:["″”]|'')?\s*E""", s)
    named = [p for p in pair if p not in at]; m = exact[-1:] or named[-1:] or [(int(d[0]) + int(d[1]) / 60 + float(d[2]) / 3600, int(d[3]) + int(d[4]) / 60 + float(d[5]) / 3600) for d in dms[:1]] or at[:1]
    return tuple(map(float, m[0])) if m else None
