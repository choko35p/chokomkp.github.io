#!/usr/bin/env python3
"""高手思路：base.py、pros.py、tl.py → site/data/s19/study.json。名字對不到、錄影代號不存在就停。"""
import json, re, sys, pathlib, base64, subprocess, tempfile, statistics as sta
H = pathlib.Path(__file__).parent; R = H.parents[1]; S = R/"site/data/s19"
from base import P, R as RD
try: from pros import P2, KEEP
except ImportError: P2 = []
from tl import TL
from comeback import CB
from stable import ST
G = json.loads((H/"games.json").read_text())
import datetime as dt
for g in G.values(): g["d"] = (dt.datetime.fromisoformat(g["d"]) + dt.timedelta(hours=8)).isoformat()[:16]   # 台灣時間
W = json.loads((S/"wiki.json").read_text()); SD = json.loads((S/"site-data.json").read_text()); sd = SD["gamedata"]; CID = {c["id"] for c in SD["comps"]}
AL = {"睿娜妲": "睿娜妲．格萊斯克", "努努": "努努和威朗普"}; CH = {c["zh"]: c["key"] for c in sd["champions"]}; AU = {a["name"] for a in W["augments"]}; IT = {i["zh"]: i["key"] for i in sd["items"] + sd["extraItems"] + sd["emblems"]}
COST = {c["key"]: c["cost"] for c in sd["champions"]}; WHO = dict(w="WASIAN", k="k3soju", d="Dishsoap", s="setsuko", r="robinsongz")
err = []
def ch(n, w=""):
    n = AL.get(n, n)
    if n not in CH: err.append(f"{w} 英雄對不到：{n}")
    return CH.get(n, n)
def link(k, t, d=2):
    if k not in G: err.append(f"沒有這場：{k}"); return "#"
    m, s = map(int, t.split(":")); x = G[k]["a"] + max(0, m*60 + s - d)
    return f"https://www.twitch.tv/videos/{G[k]['vid']}?t={x//3600}h{x%3600//60}m{x%60}s"
def tok(s, w):
    def f(m):
        n = m[1]
        if n[0] == "!":
            if n[1:] not in AU: err.append(f"{w} 增幅對不到：{n[1:]}")
            return f"[[a:{n[1:]}|{n[1:]}]]"
        if n in IT: return f"[[i:{IT[n]}|{n}]]"
        return f"[[u:{ch(n, w)}|{n}]]"
    s = re.sub(r"\[\[(.+?)\]\]", f, s)
    return re.sub(r"\{(\w+)@([\d:]+)\}", lambda m: f"[[v:{link(m[1], m[2])}|{m[2]}]]", s)
W5 = lambda w: w.split("|")
def lose(tag): return [g for k, g in G.items() if k[0] == tag and W5(g["w"])[0].count("W") == 0]
def med(gs, r): 
    v = [(g["hp"].get(r) if g["hp"].get(r) is not None else 5) if r in g["hp"] else 0 for g in gs]
    return round(sta.median(v))
def calc(x):
    if not isinstance(x, str): return x
    _, tag, kind = x.split(":"); gs = lose(tag) if kind == "lose" else [g for k, g in G.items() if k[0] == tag]
    return [med(gs, r) for r in RD]
LAB = {}
def block(b, w):
    k, *r = b
    if k in ("p", "note"): r[0] = tok(r[0], w)
    elif k == "vs2": r[1] = [tok(t, w) for t in r[1]]
    elif k == "keep": r[1] = [ch(n, w) for n in r[1]]; r[2] = tok(r[2], w)
    elif k == "tips": r[0] = [[ch(n, w), h, tok(t, w)] for n, h, t in r[0]]
    elif k == "line": r[0] = [[t, [ch(n, w) for n in us], tok(x, w)] for t, us, x in r[0]]
    elif k == "curve": r[0] = dict(r[0], r=RD, lines=[[n, calc(v), c] for n, v, c in r[0]["lines"]])
    elif k == "hand": r[0] = [[G[g]["d"][5:10].replace("-", "/"), G[g]["p"], [ch(n, w) for n in a], None if z is None else [ch(n, w) for n in z], tok(t, w), link(g, v) if v else link(g, "0:02")] for g, a, z, t, v in r[0]]
    elif k == "board":   # 場代號、回合、血和錢、前排、後排（名字、星級、裝備數）、說明
        for q in r[0]:
            if len(q[3]) + len(q[4]) > 9: err.append(f"{w} {q[0]} 盤太多隻")
        r[0] = [[f"{WHO[g[0]]} {t}", s, G[g]["p"], *[[[ch(n, w), COST[ch(n, w)], z, i] for n, z, i in side] for side in (f, b)], tok(x, w), link(g, "0:02")] for g, t, s, f, b, x in r[0]]
    elif k == "augs":
        for q in r[0]:
            for n in q[2]:
                if n not in AU: err.append(f"{w} {q[0]} 增幅對不到：{n}")
        r[0] = [[G[g]["p"], WHO[g[0]], e, a, n, link(g, "0:02")] for g, e, a, n in r[0]]
    elif k == "roll": r[0] = [[t, a, z, tok(x, w), G[g]["p"], link(g, "%d:%02d" % divmod(0, 60))] for g, t, a, z, x in r[0]]
    elif k == "games":
        tag, lab = r; ks = [x for x in G if x[0] == tag]
        if set(ks) != set(lab): err.append(f"{w} 場次對不上：{set(ks) ^ set(lab)}")
        rows = []
        for x in ks:
            g = G[x]; c, a = lab[x]
            if a and a not in AU: err.append(f"{w} {x} 增幅對不到：{a}")
            rows.append(dict(d=g["d"], p=g["p"], c=ch(c, w), a=a, w=g["w"], g1=g["g"].get("2-1"), h=g["hp"].get("4-1"), up=g["up"].get("8"), v=link(x, "0:02")))
        r = [rows]
    elif k == "cmp":
        c = r[0]; rows = []
        for t in c["order"]:
            gs = [g for q, g in G.items() if q[0] == t]; f = lambda i: round(sum(W5(g["w"])[i].count("W") for g in gs)/sum(len(re.sub(r"[-?]", "", W5(g["w"])[i])) for g in gs), 3)
            nm, hid, cc = c["name"][t]; rows.append([nm, hid, ch(cc, w), len(gs), round(sum(g["p"] for g in gs)/len(gs), 2), KEEP[t], round(sum((g["lv"].get("2-5") or 0) >= 5 for g in gs)/len(gs), 3), f(0), f(1), f(2), round(sta.median([g["hp"]["4-1"] for g in gs if g["hp"].get("4-1") is not None])), round(sta.median([g["g"]["4-2"] for g in gs if g["g"].get("4-2") is not None]))])
        b = c["base"]; rows.append([b[0], "stage", None, *b[1:]]); r = [rows]
    elif k == "comps":
        for c in r[0]:
            if c not in CID: err.append(f"{w} 沒有陣容 {c}")
    elif k == "cast": r[0] = [[t, link(g, v, 6), v, wh, pts, ex] for t, g, v, wh, pts, ex in r[0]]
    elif k == "tl": r[0] = [[a, (link(r[1], t, 6), t), st, h, tok(x, w), tag, more] for a, t, st, h, x, tag, more in r[0]]; r = r[:1]
    return [k, *r]
out = []
for a in [ST, CB] + P[:2] + P2 + P[2:] + TL:
    w = a["id"]; x = dict(a, heads=[ch(n, w) for n in a["heads"]], gist=[tok(t, w) for t in a["gist"]], dek=tok(a["dek"], w), secs=[dict(h=s["h"], b=[block(b, w) for b in s["b"]]) for s in a["secs"]])
    if a.get("tag"):
        gs = [g for k, g in G.items() if k[0] == a["tag"]]; ls = lose(a["tag"]); n = lambda q, i: sum(W5(g["w"])[i].count("W") for g in q)
        x["n"] = len(gs); x["avg"] = round(sum(g["p"] for g in gs)/len(gs), 2); x["t4"] = sum(g["p"] <= 4 for g in gs); x["w"] = [n(gs, i) for i in range(3)]; x["wn"] = [sum(len(W5(g["w"])[i].replace("-", "").replace("?", "")) for g in gs) for i in range(3)]; x["ls"] = len(ls)
        print(f"{w}: {len(gs)} 場 平均 {x['avg']} 前四 {x['t4']}；各階段 {x['w']}/{x['wn']}；二階段全輸 {len(ls)} 場 {[n(ls, i) for i in range(3)]} 名次 {[g['p'] for g in ls]}")
    x.pop("tag", None); out.append(x)
if err: print("\n".join(err)); sys.exit(1)
chars = "".join(sorted(set("高手思路先講結論接著看全部０１２３４５６７８９0123456789／．、，：" + "".join(a["title"] + a["end"] + "".join(s["h"] for s in a["secs"]) for a in out))))   # 標題字型只收用到的字（跟快報同一套）
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d)/"f.woff2"
    subprocess.run([sys.executable, "-m", "fontTools.subset", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", "--font-number=3", f"--text={chars}", "--flavor=woff2", "--layout-features=palt,vert,vrt2,kern", f"--output-file={f}"], check=True)
    font = base64.b64encode(f.read_bytes()).decode()
(S/"study.json").write_text(json.dumps(dict(schema="study/1", font=font, chars=chars, date=max(a["date"] for a in out), items=out), ensure_ascii=False, separators=(",", ":")))
print("ok", len(out), "篇", (S/"study.json").stat().st_size, "bytes")
subprocess.run([sys.executable, str(pathlib.Path(__file__).resolve().parents[1]/"guides/build.py")], check=True)   # 攻略頁的目錄（site/data/s19/guides.json 要一起提交）
