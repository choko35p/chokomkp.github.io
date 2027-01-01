#!/usr/bin/env python3
"""戰棋快報：content.py → site/data/s19/news.json。名字（英雄、裝備、羈絆）全部對台服名稱，對不到就停。"""
import json, re, sys, pathlib, base64, subprocess, tempfile
from content import A, ISSUE
R = pathlib.Path(__file__).resolve().parents[2]; S = R/"site/data/s19"
sd = json.loads((S/"site-data.json").read_text()); g = sd["gamedata"]
CH = {c["zh"]: c for c in g["champions"]}; ALIAS = {"睿娜妲": "睿娜妲．格萊斯克", "努努": "努努和威朗普"}
IT = {i["zh"]: i["key"] for i in g["items"] + g["extraItems"] + g["emblems"]}
TR = {t["zh"]: t for t in g["traits"]}; CK = {c["key"]: c for c in g["champions"]}
COMPS = {c["id"]: c for c in sd["comps"]}
err = []
def ch(n, w=""):
    n = ALIAS.get(n, n)
    if n not in CH: err.append(f"{w} 英雄對不到：{n}"); return n
    return CH[n]["key"]
def it(n, w=""):
    if n not in IT: err.append(f"{w} 裝備對不到：{n}"); return n
    return IT[n]
def tok(s, w):
    def f(m):
        n = ALIAS.get(m[1], m[1])
        if n in CH: return f"[[u:{CH[n]['key']}|{m[1]}]]"
        if n in IT: return f"[[i:{IT[n]}|{m[1]}]]"
        err.append(f"{w} 對不到：{n}"); return m[1]
    return re.sub(r"\[\[(.+?)\]\]", f, s)
def traits(us):
    n = {}
    for k in {u["key"] for u in us}:
        for t in CK[k]["traits"]: n[t] = n.get(t, 0) + 1
    out = []
    for t in g["traits"]:
        c = n.get(t["key"], 0); bp = t.get("breakpoints") or []
        hit = [b for b in bp if b <= c]
        if hit: out.append((t["zh"], c, "" if c in bp or c >= max(bp) else "多出"))
    return out
def board(b, w):
    if "comp" in b:
        if COMPS[b["comp"]]["boards"].get(f"lv{b['lv']}", {}).get("status") != "ok": err.append(f"{w} 沒有 {b['comp']} {b['lv']} 等盤")
        return {**b, "gear": {ch(u, w): [it(x, w) for x in xs] for u, xs in b.get("gear", {}).items()}}
    us = [dict(key=ch(u["k"], w), star=u["star"], items=[it(x, w) for x in u["items"]], pos=u["pos"]) for u in b["units"]]
    if len({tuple(u["pos"]) for u in us}) != len(us) or len(us) + sum(u["key"] == "BaronNashor" for u in us) != b["lv"]: err.append(f"{w} 盤面重疊或人口不對")
    pls = [dict(plant=k, star=1, pos=[r, c]) for k, r, c in b.get("plants", [])]   # 海灘樂器 ins1／ins2、煉獄偶像 idol：不算人口，要跟棋子錯開
    if {tuple(p["pos"]) for p in pls} & {tuple(u["pos"]) for u in us}: err.append(f"{w} 樂器或偶像疊到棋子")
    print(f"  {w} {b['lv']} 等：", "、".join(f"{n}{c}{x}" for n, c, x in traits(us)))
    return dict(lv=b["lv"], units=us + pls)
out = []
for a in A:
    w = a["id"]; x = dict(a)
    x["heads"] = [ch(n, w) for n in a["heads"]]
    if a.get("trait"): x["trait"] = TR[a["trait"]]["key"]
    if a.get("itemsHead"): x["itemsHead"] = [it(n, w) for n in a["itemsHead"]]
    if a["comp"] and a["comp"] not in COMPS: err.append(f"{w} 沒有陣容 {a['comp']}")
    secs = []
    for s in a["secs"]:
        bs = []
        for b in s["b"]:
            k, *r = b
            if k in ("p", "note"): r[0] = tok(r[0], w)
            elif k == "board": r[0] = board(r[0], w)
            elif k == "unlock": r[0] = [[ch(n, w), t] for n, t in r[0]]
            elif k == "line": r[0] = [[t, [ch(n, w) for n in us], x_] for t, us, x_ in r[0]]
            elif k == "items": r[0] = [[ch(n, w), [it(i, w) for i in its], t] for n, its, t in r[0]]
            elif k == "matrix": r[0] = [[it(i, w), [[ch(n, w), [ch(m, w) for m in to], t] for n, to, t in rows]] for i, rows in r[0]]
            elif k == "steps" or k == "swap": r[-1] = [[ch(n, w), *t] for n, *t in r[-1]]
            elif k == "tips": r[0] = [[n if ":" in n else ch(n, w), h, t] for n, h, t in r[0]]
            elif k == "tiers": r[0] = [[n, d, [[ch(u, w), t] for u, t in us]] for n, d, us in r[0]]
            elif k == "table": r[1] = [[tok(t, w) for t in q] for q in r[1]]
            elif k == "wl": r[0] = [[t, [[q, z, ch(u, w) if u else None] for q, z, u in gs]] for t, gs in r[0]]
            elif k == "hp":
                if len({len(r[0][q]) for q in ("r", "me", "avg", "wl")}) != 1: err.append(f"{w} 血量圖每一條長度不一樣")
            elif k == "rec":   # 本人戰績：資料放 rec_*.json（tools/news/rec.py 產生），棋子、裝備已經是本站代號
                for q in r[0]["g"]:
                    for u, z, its in q["u"]:
                        if u not in CK: err.append(f"{w} 戰績裡的英雄對不到：{u}")
                        for i in its:
                            if i not in IT.values(): err.append(f"{w} 戰績裡的裝備對不到：{i}")
            elif k == "bds": r[0] = [{**q, "us": [[ch(u, w), z, [it(i, w) for i in its]] for u, z, its in q["us"]], "t": tok(q["t"], w)} for q in r[0]]
            elif k == "cmp":
                for i, _ in r[0]:
                    if i not in COMPS: err.append(f"{w} 沒有陣容 {i}")
            bs.append([k, *r])
        secs.append(dict(h=s["h"], b=bs))
    # 站主 2027-01-02「版面呢??」：逐回合拆的實戰文章一定要有盤，不能只用文字列棋子
    ks = [b[0] for s in secs for b in s["b"]]
    if ("hp" in ks or a["kind"] in ("實戰", "陣容")) and not {"board", "bds"} & set(ks): err.append(f"{w} 是{a['kind']}文章卻沒有任何盤面（board 或 bds）")
    x["secs"] = secs; out.append(x)
for i in ISSUE["lead"]:
    if i not in {a["id"] for a in A}: err.append(f"封面沒有這篇：{i}")
_o = {a["id"] for a in json.loads((S.parents[1]/"s19/articles.json").read_text())["base"] + json.loads((S.parents[1]/"s19/articles.json").read_text())["comps"]} | {a["id"] for p_ in json.loads((S.parents[1]/"pros/book.json").read_text())["parts"] for a in p_["articles"]}
for a in A:
    if a["id"] in _o: err.append(f"{a['id']} 這個代號 S19 攻略或教學庫已經用了，換一個（每篇的網址是 /a/<代號>/，不能重複）")
if err: print("\n".join(err)); sys.exit(1)
out.sort(key=lambda a: -a["views"])
# 標題用的思源宋體（OFL），只收標題出現的字
chars = "".join(sorted(set("戰棋快報第號期0123456789／．年月日" + "".join(a["title"] + "".join(a["tate"]) + a["end"] + "".join(s["h"] for s in a["secs"]) for a in A))))
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d)/"f.woff2"
    subprocess.run([sys.executable, "-m", "fontTools.subset", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", "--font-number=3", f"--text={chars}", "--flavor=woff2", "--layout-features=palt,vert,vrt2,kern", f"--output-file={f}"], check=True)
    font = base64.b64encode(f.read_bytes()).decode()
(S/"news.json").write_text(json.dumps(dict(schema="news/1", **{"issue": ISSUE, "articles": out, "font": font}), ensure_ascii=False, separators=(",", ":")))
print("ok", len(out), "篇", (S/"news.json").stat().st_size, "bytes；字", len(chars))
import subprocess as _sp; _sp.run([sys.executable, str(pathlib.Path(__file__).resolve().parents[1]/"guides/build.py")], check=True); _sp.run([sys.executable, str(pathlib.Path(__file__).resolve().parents[1]/"share/articles.py")], check=True)   # 每篇自己的網址（site/a、site/all、site/sitemap.xml 要一起提交）
