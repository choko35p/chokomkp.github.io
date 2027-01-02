#!/usr/bin/env python3
"""變化版面：alts.py（文字）＋num.json（高手的場數、盤、存檔）→ site/data/s19/alts.json。預覽站放 wiki.json 的 alts19。
名字對不到、跟主圖拿掉放進的對不上、羈絆數對不上、出現 % 或小數就停。"""
import json, re, sys, pathlib, collections as C
H = pathlib.Path(__file__).resolve().parent; S = H.parents[1]/"site/data/s19"; sys.path.insert(0, str(H))
from alts import L
N = json.loads((H/"num.json").read_text()); SD = json.loads((S/"site-data.json").read_text()); NEWS = {a["id"]: a["title"] for a in json.loads((S/"news.json").read_text())["articles"]}
g = SD["gamedata"]; CK = {c["key"]: c for c in g["champions"]}; CH = {c["zh"]: c["key"] for c in g["champions"]}; IT = {i["zh"]: i["key"] for i in g["items"] + g["extraItems"] + g["emblems"]}; CO = {c["id"]: c for c in SD["comps"]}; BP = {t["key"]: t["breakpoints"] for t in json.loads((S/"wiki.json").read_text())["traits"]}; err = []; out = {}; order = []
def tok(s, w):
    if re.search(r"[%％]|\d\.\d", s): err.append(f"{w} 有 % 或小數：{s}")
    def f(m):
        n = m[1]
        if n in IT: return f"[[i:{IT[n]}|{n}]]"
        if n not in CH: err.append(f"{w} 對不到：{n}")
        return f"[[u:{CH.get(n, n)}|{n}]]"
    return re.sub(r"\[\[(.+?)\]\]", f, s)
def base(c, lv):   # 主圖：同等級，沒有就拿最接近的
    b = {int(k[2:]): v["units"] for k, v in (CO[c].get("boards") or {}).items() if v.get("units")}
    return [u for u in b[min(b, key=lambda q: (abs(q - lv), q))] if u.get("key")]
def place(us, bs, c):
    """留著的棋子照主圖的格子，新來的補空出來的格子（近戰補近戰、遠程補遠程）；沒格子就照站位規則找"""
    near = lambda k: (CK[k].get("range") or 1) <= 2
    at = {u["key"]: tuple(u["pos"]) for u in bs if u.get("pos")}; pos = {}
    for k in us:
        if k in at: pos[k] = at[k]
    free = [(k, p) for k, p in at.items() if k not in us]
    for k in us:
        if k in pos: continue
        j = next((x for x in free if (x[1][0] <= 1) == near(k) and x[1] not in pos.values()), None)
        if j: pos[k] = j[1]; free.remove(j); continue
        for p in ([(0, x) for x in (2, 3, 4, 5, 1)] + [(1, x) for x in (3, 4, 2, 5, 1)]) if near(k) else ([(3, x) for x in (6, 1, 4, 5, 2, 3)] + [(2, x) for x in range(7)]):
            if p not in pos.values(): pos[k] = p; break
    return pos
for a in L:
    i = a["id"]; T = lambda s: tok(s, i); c0 = a["c"][0]
    for c in a["c"]:
        if c not in CO: err.append(f"{i} 沒有陣容 {c}")
    d = dict(id=i, t=a["t"], k=a["k"], x=T(a["x"]), s=[[w, T(s)] for w, s in a["s"]], n=T(a["n"]) if a["n"] else None)
    if a["k"] == "pro":
        q = N[i]; lv = q["lv"]; bs = base(c0, lv); ks = [u[0] for u in q["u"]]; P = a.get("pos") or {}; pos = place(ks, bs, c0)
        for z, p in P.items(): pos[CH[z]] = tuple(p)
        if len(set(pos.values())) != len(ks): err.append(f"{i} 格子重複 {pos}")
        u = [dict(key=k, star=s, items=[t for t in its if "Emblem" not in t or t == a.get("need")], pos=list(pos[k])) for k, s, its in q["u"]]
        d.update(r=[q["w"], q["n"], q["t4"]], v=[[f"{w} {t} 第 {p}", l] for w, t, p, l in q["v"]], cap=f"棋子、星級、裝備是 {q['ex'][0]} {q['ex'][1]} 第 {q['ex'][2]} 那場結束時的樣子，用不到的轉職沒畫。站位照這套的排法" + ("" if any(z[:3] == q["ex"] for z in q["v"]) else "。這場的直播存檔已經沒有了"))
    else:
        lv = a["lv"]; bs = base(c0, lv); u = [dict(key=CH[z], star=s, items=[IT[x] for x in its], pos=list(p)) for z, s, p, its in a["u"]]; d.update(v=[list(x) for x in a["v"]], cap=a["cap"])
    d.update(lv=lv, u=u); ks = [x["key"] for x in u]; print(i, lv)
    # 每一套各比一次：拿掉誰、放進誰、哪些羈絆變多變少（獨有羈絆不算；只算這張盤需要的轉職）
    nd = a.get("need", "").replace("Emblem", "")
    def tr(us, e=""):
        n = C.Counter(t for k in us for t in CK[k]["traits"]); n.update([e] if e else []); return {t: max([b for b in BP[t] if b <= c], default=0) for t, c in n.items() if BP.get(t) and BP[t] != [1]}
    def own(c):   # 這套本身就帶的轉職
        m = re.search(r"__([a-z]+)_emblem$", c); return next((t for t in BP if m and t.lower() == m[1]), "")
    d["m"] = {}
    for c in a["c"]:
        bk = [x["key"] for x in base(c, lv)]; A_, B_ = tr(bk, own(c)), tr(ks, nd or own(c))
        d["m"][c] = [[k for k in bk if k not in ks], [k for k in ks if k not in bk], [[t, v, A_.get(t, 0)] for t, v in B_.items() if v > A_.get(t, 0)], [[t, B_.get(t, 0), v] for t, v in A_.items() if v > B_.get(t, 0)]]
        print("  ", c, "拿掉", [CK[k]["zh"] for k in d["m"][c][0]], "放進", [CK[k]["zh"] for k in d["m"][c][1]], "多", [(t, x, y) for t, x, y in d["m"][c][2]], "少", [(t, x, y) for t, x, y in d["m"][c][3]])
    if a.get("need"): d["e"] = a["need"]
    if a.get("note"): d["w"] = T(a["note"])
    if a.get("a"):
        if a["a"] not in NEWS: err.append(f"{i} 沒有文章 {a['a']}")
        d["a"] = [a["a"], NEWS.get(a["a"])]
    d["c"] = a["c"]; out[i] = {k: v for k, v in d.items() if v is not None}; order.append(i)
if err: print("\n".join(err)); sys.exit(1)
D = dict(at="2027-01-02", frm="2026-12-18", to="2027-01-02", l=[out[i] for i in order])
(S/"alts.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":"))); print("ok", len(order), "張", (S/"alts.json").stat().st_size)
