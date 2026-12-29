#!/usr/bin/env python3
"""「攻略」頁（#guides）的目錄：把快報、高手思路、S19 攻略、高手教學庫、機制與攻略收成一份 → site/data/s19/guides.json
分類表在 topics.py。tools/news/build.py、tools/study/build.py、tools/zine/build.py、tools/guide/build.py 跑完會自動跑這支。"""
import json, re, pathlib, sys, subprocess, base64, tempfile
H = pathlib.Path(__file__).resolve().parent; sys.path.insert(0, str(H)); S = H.parents[1]/"site"
from topics import CATS, G, T, TOP, SKIP, NICK
load = lambda f: json.loads((S/f).read_text())
SD = load("data/s19/site-data.json"); GD = SD["gamedata"]; NAME = {}
for kind in ("champions", "traits", "components", "items", "emblems", "extraItems"):
    for x in GD.get(kind) or []: NAME.setdefault(x["key"], x["zh"])
CH = {c["key"] for c in GD["champions"]}; BYC = {c: g[0] for g in G for c in g[3]}
SUB = {c[0]: [s[0] for s in c[4]] for c in CATS}; SUB["comp"] = [g[0] for g in G]
txt = lambda s: re.sub(r"\[\[[^\]|]*\|([^\]]*)\]\]", r"\1", re.sub(r"\[\[([^\]|]*)\]\]", lambda m: NAME.get(m[1].split(":")[-1], m[1].split(":")[-1]), str(s or "")))
KIND = {"增幅": "aug/one", "裝備": "item/who", "排行": "play/list", "高手思路": "tempo/pro", "觀念": "mech/tip"}
warn, err, out = [], [], []


def names(o, acc):
    """內文出現的棋子、裝備、羈絆名稱：給搜尋用"""
    if isinstance(o, str):
        if o in NAME: acc.add(NAME[o])
        for a, b in re.findall(r"\[\[(?:([^\]|]*)\|)?([^\]]*)\]\]", o): acc.add(b if b not in NAME else NAME[b])
        acc.update(n for k, n in AUG if n in o)
    elif isinstance(o, dict): [names(v, acc) for v in o.values()]
    elif isinstance(o, list): [names(v, acc) for v in o]


AUG = [(a.get("key"), a["name"]) for a in load("data/s19/wiki.json").get("augments", []) if len(a["name"]) > 2]


def place(k, a):
    if a.get("cat"): v = [a["cat"], *(a.get("also") or [])]
    elif k in T: v = T[k].split()
    else:
        g = BYC.get(a.get("comp")); v = [f"comp/{g}" if g and a.get("kind") in ("陣容", "實戰", "絕活", None) else KIND.get(a.get("kind"), "comp/other")] + ([f"comp/{g}"] if g else [])
        v = list(dict.fromkeys(v)); warn.append(f"{k}「{a['title']}」沒寫分類，先放 {v}；不對就在文章加 cat=…（代號看 topics.py）")
    for x in v:
        c, _, s = x.partition("/")
        if s not in SUB.get(c, []): err.append(f"{k} 的分類 {x} 不存在")
    return v


def add(k, a, url, src, **kw):
    if k in SKIP: return
    v = place(k, a); acc = set(); names({x: y for x, y in a.items() if x not in ("title", "font")}, acc)
    t, d = txt(a["title"]), re.sub(r"\s+", " ", txt(kw.pop("dek", None) or a.get("one") or a.get("dek") or ""))
    x = dict(k=k, u=url, t=t, d=d, c=v[0], x=v[1:], src=src, h=[h for h in (a.get("heads") or []) if h in CH][:3], q=" ".join(sorted(n for n in acc if n not in t + d)))
    x.update({i: j for i, j in kw.items() if j not in (None, "", [], 0)}); out.append({i: j for i, j in x.items() if j not in (None, "", [])})


for a in load("data/s19/news.json")["articles"]:
    add("news/" + a["id"], a, "#news-" + a["id"], "影片" if a.get("vid") else "文字" if a.get("url") else "數據", by=a.get("up") if a.get("vid") or a.get("url") else "本站整理", pub=a["pub"], v=a.get("views"), tn=a["tone"], it=a.get("itemsHead"), dek=a["dek"], f=1 if a["kind"] == "陣容" else None)
st = load("data/s19/study.json")
for a in st["items"]: add("study/" + a["id"], a, "#study-" + a["id"], "數據" if a.get("kind") == "base" else "直播", by=a.get("name") if a.get("kind") == "pro" else "本站整理", pub=str(a.get("date") or "")[:10], tn=a["tone"], dek=a["dek"])
for a in load("data/s19/pros.json")["arts"]: add("study/" + a["id"], a, "#study-" + a["id"], "數據", by="本站整理", pub=a["date"], tn=a["tone"], dek=a["dek"])   # 高手專區的比較頁；每位高手的專欄在 #pros，不列進來
s = load("s19/articles.json")
for a in s["base"] + s["comps"]: add("s19/" + a["id"], a, "s19/#a/" + a["id"], "教學", by="S19 攻略", pub=s["updated"], tn=a.get("tone"), mins=a.get("mins"), f=1 if a in s["comps"] else None)
b = load("pros/book.json")
for p in b["parts"]:
    for a in p["articles"]: add("book/" + a["id"], a, "pros/#a/" + a["id"], "教學", by="高手教學庫", pub=b["updated"], tn=a.get("tone"), j=a.get("kanji"), lv=p["name"], mins=a.get("mins"))
g = load("guide/data.json")
for a in g["tips"]: add("guide/" + a["id"], a, "guide/#t-" + a["id"], "觀念", by="機制與攻略", pub=g["updated"])
for a in g["mech"]: add("mech/" + a["id"], dict(a, one="、".join(x.get("h") or "" for x in a["blocks"] if isinstance(x, dict) and x.get("h"))[:60]), "guide/#m/" + a["id"], "規則", by="機制與攻略", pub=g["updated"])
ks = {x["k"] for x in out}
for k, to in SKIP.items():
    if to not in ks: err.append(f"SKIP 的 {k} 指到不存在的 {to}")
for k in T:
    if k not in ks: warn.append(f"topics.py 裡的 {k} 已經沒有這篇，可以刪")
for c, xs in TOP.items():
    for k in xs:
        if k not in ks: err.append(f"TOP 的 {k} 沒有這篇")
if err: print("\n".join(err)); sys.exit(1)
ids = {c["id"] for c in SD["comps"]}
for q in G:
    for i in q[3]:
        if i not in ids: warn.append(f"分組「{q[1]}」的陣容 {i} 已經不在 T 度表資料裡")
    assert q[2] in CH, q
# 大標用的思源宋體，只收這頁會用到的字
chars = "".join(sorted(set("攻略篇找全部想從頭學照段位讀先看這幾搜尋結果沒有0123456789、，。：「」" + "".join(c[1] + "".join(z[1] for z in c[4]) for c in CATS) + "".join(q[1] for q in G) + "".join(x.get("j") or "" for x in out) + "新手教學機制高庫小知識最多人看找一位照時間你現在卡哪")))
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d)/"f.woff2"
    subprocess.run([sys.executable, "-m", "fontTools.subset", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", "--font-number=3", f"--text={chars}", "--flavor=woff2", "--layout-features=palt,kern", f"--output-file={f}"], check=True)
    font = base64.b64encode(f.read_bytes()).decode()
D = dict(schema="guides/1", cats=[dict(k=c[0], t=c[1], s=c[2], tn=c[3], sub=[list(z) for z in c[4]]) for c in CATS], groups=[dict(k=q[0], t=q[1], h=q[2], comps=q[3], w=NICK.get(q[0], "")) for q in G], top=TOP, items=out, font=font)
(S/"data/s19/guides.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")))
print("攻略頁 ok", len(out), "篇", (S/"data/s19/guides.json").stat().st_size, "bytes")
for w in warn: print("⚠", w)
