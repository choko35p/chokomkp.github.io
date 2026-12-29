"""從畫面左上角的增幅列認增幅（S19）。輸入一張 1920×1080 的畫面，輸出每一格是哪個增幅。
做法：先找深色底框，一格一格跟遊戲圖示比形狀，稀有度用顏色分。一場看好幾張，兩張以上一樣才算數（偵查別人的畫面會被排除）。
2026-12-30 拿站主直播驗過，跟之前人工核對過的場對得上。"""
import collections, json, os, pathlib, re, urllib.parse, urllib.request
from collections import Counter
import cv2, numpy as np
H = pathlib.Path(__file__).parent; IC = pathlib.Path(os.environ.get("AUG_ICONS", "/tmp/aug_icons")); WIKI = H.parents[1] / "site/data/s19/wiki.json"
SIZE_RANGE, TPL_CROP, GRAY, SCORE_MIN, MARGIN_MIN, _ART = (36, 48), 0.12, True, 0.78, 0.04, {}

def icons():
    """遊戲圖示（Riot Data Dragon），第一次用才下載"""
    IC.mkdir(parents=True, exist_ok=True); g = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=60).read(); D = "https://ddragon.leagueoflegends.com"
    if (IC / "list.json").exists(): return json.loads((IC / "list.json").read_text())
    v = json.loads(g(D + "/api/versions.json"))[0]; d = json.loads(g(f"{D}/cdn/{v}/data/zh_TW/tft-augments.json"))["data"]
    for k, x in d.items():
        if not (IC / (k + ".png")).exists(): (IC / (k + ".png")).write_bytes(g(f"{D}/cdn/{v}/img/tft-augment/{urllib.parse.quote(x['image']['full'])}"))
    (IC / "list.json").write_text(json.dumps(sorted(d))); return sorted(d)

class Lib:
    def __init__(self):
        tier = {}
        for a in json.loads(WIKI.read_text())["augments"]: tier.setdefault(a["id"], a.get("tier"))
        G = []
        for k in icons():
            im = imread(IC / (k + ".png"))
            if im is None: continue
            im = cv2.resize(im, (64, 64), interpolation=cv2.INTER_AREA)
            for g in G:
                if np.abs(g["img"].astype(np.int16) - im.astype(np.int16)).mean() < 4: g["ids"].append(k); break
            else:
                a, b = lab_desc(im); c = color_class(a, b)
                if 5 < b < 20 and tier.get(k) in (1, 2, 3): c = {1: "silver", 2: "gold", 3: "prism"}[tier[k]]
                G.append(dict(ids=[k], img=im, cls=c, ab=(a, b), placeholder=False))
        for g in G: g["placeholder"] = len(g["ids"]) >= 5
        self.groups = G; self.canon = list(range(len(G))); self.stack = np.stack([g["img"] for g in G]); self._c = {}
    def sized(self, s):
        if s not in self._c:
            m = int(round(s * TPL_CROP)); self._c[s] = [cv2.cvtColor(cv2.resize(i, (s, s), interpolation=cv2.INTER_AREA)[m:s - m, m:s - m], cv2.COLOR_BGR2GRAY) for i in self.stack]
        return self._c[s]


def imread(p):
    try:
        buf = np.fromfile(str(p), dtype=np.uint8)
    except OSError:
        return None
    if not buf.size:
        return None
    im = cv2.imdecode(buf, cv2.IMREAD_UNCHANGED)
    if im is None:
        return None
    if im.ndim == 2:
        return cv2.cvtColor(im, cv2.COLOR_GRAY2BGR)
    if im.shape[2] == 4:
        a = im[..., 3:4].astype(np.float32) / 255
        return (im[..., :3].astype(np.float32) * a + np.array([28, 29, 29], np.float32) * (1 - a)).astype(np.uint8)
    return im

def lab_desc(img):
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    L = lab[..., 0]
    m = L >= np.percentile(L, 70)
    return (float(lab[..., 1][m].mean() - 128), float(lab[..., 2][m].mean() - 128))

def color_class(a, b):
    if b >= 15:
        return 'gold'
    if a >= 0:
        return 'prism'
    return 'silver'

def crop_classes(a, b):
    if b >= 12:
        return {'gold'}
    other = 'silver' if a < 0 else 'prism'
    if b < 6:
        return {other}
    return {'gold', other}

def _runs(mask_row, min_len):
    d = np.diff(np.concatenate(([0], mask_row.astype(np.int8), [0])))
    st = np.where(d == 1)[0]
    en = np.where(d == -1)[0]
    k = en - st >= min_len
    return list(zip(st[k].tolist(), en[k].tolist()))

def find_panel(img):
    for thr in (42, 55):
        r = _find_panel(img, thr)
        if r:
            return r
    return None

def _find_panel(img, thr):
    H, W = img.shape[:2]
    s = H / 1080.0
    X0, X1, Y0, Y1 = (int(0.2 * W), int(0.42 * W), int(0.16 * H), int(0.32 * H))
    reg = img[Y0:Y1, X0:X1]
    mx = reg.max(axis=2)
    dark = (mx < thr).astype(np.float32)
    bright = mx > 110
    R = (dark[:-1] + dark[1:]) / 2
    min_len = int(26 * s)
    e = max(2, int(round(2 * s)))
    k = max(5, int(round(9 * s)))
    py, px = (228 * s - Y0, 465 * s - X0)
    best = []
    for h in range(int(round(33 * s)), int(round(41 * s)) + 1):
        P = (R[:-(h - 2)] + R[h - 2:]) / 2
        Q = (P >= 0.6).astype(np.uint8)
        Q = cv2.morphologyEx(Q, cv2.MORPH_CLOSE, np.ones((1, k), np.uint8))
        for y in range(Q.shape[0]):
            for a, b in _runs(Q[y] > 0, min_len):
                pm = P[y, a:b].mean()
                if pm < 0.75:
                    continue
                left = dark[y:y + h, a:a + e].mean()
                right = dark[y:y + h, b - e:b].mean()
                inner = bright[y + 2:y + h - 2, a + e:b - e]
                fill = inner.mean() if inner.size else 0
                if min(left, right) < 0.45 or fill < 0.08:
                    continue
                w = b - a
                n = max(1, int(round(w / (36.5 * s))))
                dist = (abs(y - py) + abs(a - px)) / (100 * s)
                score = 2 * pm + (left + right) / 2 + min(fill, 0.3) + 0.004 * h + 0.002 * w - 0.1 * dist
                best.append((score, X0 + a, Y0 + y, w, h, n))
    if not best:
        return None
    best.sort(reverse=True)
    sc, x, y, w, h, n = best[0]
    full_b = img[y + 3:y + h - 3, x:x + w].max(axis=2) > 110
    cols = np.where(full_b.mean(axis=0) >= 0.1)[0]
    if len(cols) and cols[0] > 6 * s:
        cut = int(cols[0] - 3 * s)
        x, w = (x + cut, w - cut)
        n = max(1, int(round(w / (36.5 * s))))
    return (int(x), int(y), int(w), int(h), int(n), round(float(sc), 3))

def _match_window(win, lib, sizes):
    scores = np.full(len(lib.groups), -1.0)
    where = [None] * len(lib.groups)
    if GRAY and win.ndim == 3:
        win = cv2.cvtColor(win, cv2.COLOR_BGR2GRAY)
    for sz in sizes:
        m = int(round(sz * TPL_CROP))
        ts = sz - 2 * m
        if win.shape[0] < ts or win.shape[1] < ts:
            continue
        for gi, t in enumerate(lib.sized(sz)):
            r = cv2.matchTemplate(win, t, cv2.TM_CCOEFF_NORMED)
            _, mv, _, loc = cv2.minMaxLoc(r)
            if mv > scores[gi]:
                scores[gi] = mv
                where[gi] = (loc[0] - m, loc[1] - m, sz)
    return (scores, where)

def _classify(img, lib, sizes, wx0, wy0, wx1, wy1):
    win = img[wy0:wy1, wx0:wx1]
    scores, where = _match_window(win, lib, sizes)
    order = [int(gi) for gi in np.argsort(-scores)]
    g0 = order[0]
    if where[g0] is None:
        return None
    lx, ly, sz = where[g0]
    m0 = int(round(sz * TPL_CROP))
    ca, cb = lab_desc(win[max(0, ly + m0):ly + sz - m0, max(0, lx + m0):lx + sz - m0])
    allow = crop_classes(ca, cb)
    cand = [gi for gi in order[:10] if scores[gi] >= scores[g0] - 0.08]
    pick = g0
    if lib.groups[g0]['cls'] not in allow:
        for gi in cand:
            if lib.groups[gi]['cls'] in allow:
                pick = gi
                break
    variants = [gi for gi in cand if gi == pick or (lib.groups[gi]['cls'] in allow and _same_art(lib, gi, pick))]
    if len(variants) > 1:
        pick = min(variants, key=lambda gi: (lib.groups[gi]['ab'][0] - ca) ** 2 + (lib.groups[gi]['ab'][1] - cb) ** 2)
    lx, ly, sz = where[pick]
    second = -1.0
    for gi in order:
        if lib.canon[gi] == lib.canon[pick] or _same_art(lib, gi, pick) or lib.groups[gi]['cls'] not in allow:
            continue
        second = float(scores[gi])
        break
    sc = float(scores[pick])
    g = lib.groups[pick]
    ok = sc >= SCORE_MIN and sc - second >= MARGIN_MIN and (g['cls'] in allow) and (not g['placeholder'])
    return {'gid': lib.canon[pick], 'score': round(sc, 3), 'second': round(second, 3), 'cls': color_class(ca, cb), 'allow': '/'.join(sorted(allow)), 'tcls': g['cls'], 'placeholder': g['placeholder'], 'ok': ok, 'box': (wx0 + lx, wy0 + ly, sz), 'via': g.get('from_unknown')}

def match_cells(img, panel, lib):
    x, y, w, h, n, _ = panel
    H = img.shape[0]
    s = H / 1080.0
    mx = img.max(axis=2)
    dark = mx < 55
    bright = mx > 110
    sizes = sorted({int(v * s + 0.5) for v in range(*SIZE_RANGE)})
    pitch = w / n if 34.5 * s <= w / n <= 39.5 * s else 37.5 * s
    pad = int(round(7 * s))
    wy0, wy1 = (max(0, y - pad), y + h + pad)
    out = []
    ex = float(x)
    prev_center = None
    for k in range(6):
        x0, x1 = (int(round(ex)), int(round(ex + pitch)))
        if x1 + pad >= img.shape[1]:
            break
        weak = False
        if k > 0:
            tb = dark[y:y + 2, x0 + 2:x1 - 2].mean()
            bb = dark[y + h - 2:y + h, x0 + 2:x1 - 2].mean()
            content = bright[y + 4:y + h - 4, x0 + 3:x1 - 3].mean()
            if max(tb, bb) < 0.6 or content < 0.08:
                break
            weak = x0 > x + w - pitch * 0.4 and min(tb, bb) < 0.85
        lx0 = int(round(x0 - 0.45 * pitch)) if k == 0 else x0 - pad
        c = _classify(img, lib, sizes, max(0, lx0), wy0, x1 + pad, wy1)
        if not c or (weak and (not c['ok'])):
            break
        bx, by, sz = c['box']
        c['rect'] = (bx, by, sz, sz) if c['ok'] else (x0, y, int(round(pitch)), h)
        out.append(c)
        if c['ok']:
            center = bx + sz / 2.0
            if prev_center is not None and 33 * s <= center - prev_center <= 41 * s:
                pitch = center - prev_center
            prev_center = center
            ex = center + pitch / 2.0
        else:
            prev_center = None
            ex = ex + pitch
    left = []
    lx = float(out[0]['box'][0]) if out and out[0]['ok'] else float(x)
    for _ in range(2):
        wx0, wx1 = (int(round(lx - pitch - pad)), int(round(lx + 3 * s)))
        if wx0 < 0:
            break
        if TPL_CROP:
            lc = lx + (out[0]['box'][2] / 2.0 if out and out[0]['ok'] else pitch / 2.0) if not left else left[0]['box'][0] + left[0]['box'][2] / 2.0
            wx0, wx1 = (int(round(lc - 1.5 * pitch - pad)), int(round(lc - 0.5 * pitch + pad)))
            if wx0 < 0:
                break
        c = _classify(img, lib, sizes, wx0, wy0, wx1, wy1)
        if TPL_CROP:
            if not c or not c['ok'] or c['box'][0] + c['box'][2] / 2.0 > lc - 0.6 * pitch:
                break
        elif not c or not c['ok'] or c['box'][0] + c['box'][2] > lx + 6 * s:
            break
        c['rect'] = (c['box'][0], c['box'][1], c['box'][2], c['box'][2])
        left.insert(0, c)
        lx = c['box'][0]
    return left + out

def _same_art(lib, a, b):
    k = (min(a, b), max(a, b))
    if k not in _ART:
        ga = cv2.cvtColor(lib.groups[a]['img'], cv2.COLOR_BGR2GRAY).astype(np.float32)
        gb = cv2.cvtColor(lib.groups[b]['img'], cv2.COLOR_BGR2GRAY).astype(np.float32)
        ea = cv2.Canny(lib.groups[a]['img'], 60, 150).astype(np.float32)
        eb = cv2.Canny(lib.groups[b]['img'], 60, 150).astype(np.float32)
        ra = cv2.matchTemplate(ea, eb, cv2.TM_CCOEFF_NORMED).max()
        rg = cv2.matchTemplate(ga, gb, cv2.TM_CCOEFF_NORMED).max()
        _ART[k] = bool(ra > 0.6 and rg > 0.85)
    return _ART[k]

def analyze_frame(img, lib):
    panel = find_panel(img)
    if panel is None:
        return {'panel': None, 'cells': []}
    return {'panel': panel, 'cells': match_cells(img, panel, lib)}

def frame_sig(fr):
    return [c['gid'] if c['ok'] else None for c in fr['cells']]

def compatible(a, b):
    hits = 0
    for x, y in zip(a, b):
        if x is not None and y is not None:
            if x != y:
                return False
            hits += 1
    return hits >= 1

def consensus(sigs):
    idx = [i for i, s in enumerate(sigs) if s and any((v is not None for v in s))]
    best = None
    for i in idx:
        clean = [i]
        for j in sorted(idx, key=lambda j: -sum((v is not None for v in sigs[j]))):
            if j != i and all((compatible(sigs[j], sigs[k]) for k in clean)):
                clean.append(j)
        key = (len(clean), sum((v is not None for j in clean for v in sigs[j])))
        if best is None or key > best[0]:
            best = (key, sorted(clean))
    if best is None or best[0][0] < 2:
        return (None, [])
    members = best[1]
    n = max((len(sigs[j]) for j in members))
    slots = []
    for k in range(n):
        vals = [sigs[j][k] for j in members if k < len(sigs[j]) and sigs[j][k] is not None]
        if not vals:
            slots.append((None, 0))
            continue
        v, c = Counter(vals).most_common(1)[0]
        slots.append((v, c))
    return (slots, members)

def read(frames, lib):
    """frames：同一場的幾張畫面。回傳 [增幅代號 或 None, …]（左到右），看不出來回傳 []"""
    F = [r for r in (analyze_frame(i, lib) for i in frames) if r["cells"]]
    for r in F: r["cells"] = [c for c in r["cells"] if c["ok"] or lib.groups[c["gid"]]["ids"][0] != "DA_19_PyramidScheme"]
    S = [frame_sig(r) for r in F]
    if not S: return []
    ref = max(range(len(S)), key=lambda j: (sum(v is not None for v in S[j]), len(S[j]))); D = []
    for s in S:   # 有時候第一格沒框到，照認得的往右對齊
        b = (0, 0)
        for d in range(-3, 4):
            q = [(v, S[ref][i + d]) for i, v in enumerate(s) if v is not None and 0 <= i + d < len(S[ref]) and S[ref][i + d] is not None]; h = sum(x == y for x, y in q)
            if h == len(q) and h > b[0]: b = (h, d)
        D.append(b[1])
    lo = min(D); slots, _ = consensus([[None] * (d - lo) + s for s, d in zip(S, D)])
    return [lib.groups[v]["ids"][0] if v is not None and n >= 2 else None for v, n in slots or []]
