#!/usr/bin/env python3
"""教學庫、S19 攻略的文章：book_*.py／s19_*.py → site/pros/book.json、site/s19/articles.json
用法：python3 tools/zine/build.py            全部檢查＋寫檔
     python3 tools/zine/build.py check 檔名  只檢查一個檔（寫稿時用）"""
import json, re, sys, pathlib, base64, subprocess, tempfile, importlib.util, datetime
H = pathlib.Path(__file__).resolve().parent; R = H.parents[1]; S = R/"site"
sd = json.loads((S/"data/s19/site-data.json").read_text()); g = sd["gamedata"]
CH = {c["zh"]: c for c in g["champions"]}; ALIAS = {"睿娜妲": "睿娜妲．格萊斯克", "努努": "努努和威朗普"}
IT = {i["zh"]: i["key"] for i in g["items"] + g["extraItems"] + g["emblems"]}
IT.update({c["zh"]: c["key"] for c in g["components"] if isinstance(c, dict)})
TR = {t["zh"]: t["key"] for t in g["traits"]}; COMPS = {c["id"]: c for c in sd["comps"]}
POS = json.loads((H/"pos.json").read_text())
OLD = json.loads((H/"pros.json").read_text())   # 高手名單（key、name、channel、peak）
TONES = "ai karashi matsuba toki fuji suou kaki konjo asagi edo sumi nezu shu".split()
BANNED = ["站主", "關鍵在於", "換句話說", "總的來說", "總而言之", "——", "—", "不僅", "值得注意", "TODO"]
err = []; warn = []; used = dict(u=set(), i=set(), t=set())
def ch(n, w):
    n = ALIAS.get(n, n)
    if n not in CH: err.append(f"{w} 英雄對不到：{n}"); return n
    used["u"].add(CH[n]["key"]); return CH[n]["key"]
def it(n, w):
    if n not in IT: err.append(f"{w} 裝備對不到：{n}"); return n
    used["i"].add(IT[n]); return IT[n]
def tr(n, w):
    if n not in TR: err.append(f"{w} 羈絆對不到：{n}"); return n
    used["t"].add(TR[n]); return TR[n]
def tok(s, w):
    if not isinstance(s, str): return s
    for b in BANNED:
        if b in s: err.append(f"{w} 不能用「{b}」：{s[:40]}")
    if re.search(r"[\u4e00-\u9fff][,;:?!](?!\d)", s): err.append(f"{w} 半形標點：{s[:40]}")
    def f(m):
        n = ALIAS.get(m[1], m[1])
        if n in CH: return f"[[u:{ch(n, w)}|{m[1]}]]"
        if n in IT: return f"[[i:{it(n, w)}|{m[1]}]]"
        if n in TR: return f"[[t:{tr(n, w)}|{m[1]}]]"
        err.append(f"{w} 對不到：{n}"); return m[1]
    return re.sub(r"\[\[(.+?)\]\]", f, s)
VID = {v["id"] for v in json.loads((S/"pros/videos.json").read_text())["videos"]} | {v["id"] for v in json.loads((S/"pros/data.json").read_text())["videos"]}
def src(x, w):
    if not x: return None
    out = []
    for s in ([x] if isinstance(x, str) else x):
        p = s.split("@")
        if len(p) != 3 or not p[2].isdigit(): err.append(f"{w} 出處格式不對：{s}"); continue
        bv = p[1].startswith("BV")
        if not bv and p[1] not in VID: err.append(f"{w} 影片不在名單：{s}")
        out.append([p[0], p[1], int(p[2])])
    return out
def ln(x): return len(re.sub(r"\[\[\w:[^|]+\||\]\]", "", x)) if isinstance(x, str) else sum(ln(y) for y in x) if isinstance(x, (list, tuple)) else 0
def block(b, w):
    k, *r = b; r = list(r); T = lambda x: tok(x, w)
    if k in ("p", "note"): return [k, T(r[0]), src(r[1] if len(r) > 1 else None, w)]
    if k == "choko": return [k, T(r[0])]
    if k == "big":
        if not 2 <= len(r[0]) <= 4: err.append(f"{w} big 要 2～4 個")
        return [k, [[str(n), u, T(t)] for n, u, t in r[0]]]
    if k == "table":
        head, rows = r[0], r[1]
        if len(head) > 4: err.append(f"{w} table 超過 4 欄")
        if any(len(x) != len(head) for x in rows): err.append(f"{w} table 欄數不一：{head}")
        return [k, head, [[T(c) for c in x] for x in rows], r[2] if len(r) > 2 else None, r[3] if len(r) > 3 else None]
    if k == "ask":
        if not 2 <= len(r[0]) <= 5 or not r[0][-1][2]: err.append(f"{w} ask 要 2～5 題、最後一題要有「否」")
        return [k, [[T(q), T(y), T(n)] for q, y, n in r[0]]]
    if k == "rounds": return [k, [[a, T(t), T(s)] for a, t, s in r[0]]]
    if k == "steps": return [k, [[T(t), T(s)] for t, s in r[0]]]
    if k == "vs": return [k, *[[T(a), [T(x) for x in xs]] for a, xs in r[:2]], r[2] if len(r) > 2 else None]
    if k == "bad": return [k, [[T(a), T(c)] for a, c in r[0]]]
    if k == "bars": return [k, r[0], r[1], r[2], r[3] if len(r) > 3 else None]
    if k == "pos":
        if r[0] not in POS: err.append(f"{w} 沒有站位圖 {r[0]}")
        return [k, r[0], r[1] if len(r) > 1 else None, POS.get(r[0])]
    if k == "board":
        c = COMPS.get(r[0]["comp"])
        if not c or c["boards"].get(f"lv{r[0]['lv']}", {}).get("status") != "ok": err.append(f"{w} 沒有盤 {r[0]}")
        return [k, r[0], r[1]]
    if k == "comps":
        for i in r[0]:
            if i not in COMPS or not COMPS[i].get("tier"): err.append(f"{w} 沒有陣容 {i}")
        return [k, r[0], r[1] if len(r) > 1 else None]
    if k == "line": return [k, [[t, [ch(n, w) for n in us], T(s)] for t, us, s in r[0]]]
    if k == "items": return [k, [[ch(n, w), [it(i, w) for i in xs], T(s)] for n, xs, s in r[0]]]
    if k == "unlock": return [k, [[ch(n, w), T(s)] for n, s in r[0]]]
    if k == "tips": return [k, [[("u:" + ch(n, w)) if ALIAS.get(n, n) in CH else ("i:" + it(n, w)) if n in IT else "t:" + tr(n, w), T(t), T(s)] for n, t, s in r[0]]]
    err.append(f"{w} 不認得的區塊 {k}"); return b
def art(a, book):
    w = a["id"]; x = dict(a)
    need = ["id", "title", "tone", "one", "dek", "gist", "secs", "check", "end"] + (["kanji"] if book else ["heads"])
    for k in need:
        if not a.get(k): err.append(f"{w} 少欄位 {k}")
    if a["tone"] not in TONES: err.append(f"{w} tone 不對")
    if len(a["title"]) > 24: err.append(f"{w} 標題 {len(a['title'])} 字太長")
    if len(a["one"]) > 34: err.append(f"{w} one {len(a['one'])} 字太長")
    if len(a["gist"]) != 3: err.append(f"{w} gist 要 3 條")
    if not 3 <= len(a["check"]) <= 5: err.append(f"{w} check 要 3～5 條")
    if a.get("kanji") and len(a["kanji"]) != 1: err.append(f"{w} kanji 只能一個字")
    if a.get("heads"): x["heads"] = [ch(n, w) for n in a["heads"]]
    if a.get("trait"): x["trait"] = tr(a["trait"], w)
    if a.get("comp") and a["comp"] not in COMPS: err.append(f"{w} 沒有陣容 {a['comp']}")
    for k in ("title", "one", "dek", "end"): tok(a[k], w)
    if "[[" in a["title"] + a["one"] + a["dek"] + a["end"] + "".join(a["gist"]) + "".join(a["check"]): err.append(f"{w} 標題、引言、結論不要放 [[ ]]")
    for s in a["gist"] + a["check"]: tok(s, w)
    x["secs"] = []
    for s in a["secs"]:
        if len(s["h"]) > 16: err.append(f"{w} 小標太長：{s['h']}")
        for b in s["b"]:
            if b[0] == "p" and ln(b[1]) > 150: err.append(f"{w} 一段 {ln(b[1])} 字太長：{b[1][:24]}")
        x["secs"].append(dict(h=s["h"], b=[block(b, f"{w}／{s['h']}") for b in s["b"]]))
    n = ln([[c for c in b[1:3]] for s in a["secs"] for b in s["b"]]) + ln(a["gist"]) + ln(a["check"])
    x["mins"] = max(1, round(n / 350))
    print(f"  {w}：{n} 字")
    if n > 1700: err.append(f"{w} 共 {n} 字，太長（目標 700～1,300）")
    return x
def load(f):
    sp = importlib.util.spec_from_file_location(f, H/(f if f.endswith(".py") else f + ".py")); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m); return m
def ref():
    sp, isp = sd["sprite19"], sd["itemSprite19"]; f = lambda k: isp["map"][k] if k in isp["map"] else next((f"icons/items/{k}.{e}" for e in ("webp", "png") if (S/f"icons/items/{k}.{e}").exists()), None); rz = {v: k for k, v in IT.items()}; tz = {v: k for k, v in TR.items()}; ck = {c["key"]: c for c in g["champions"]}
    miss = [k for k in used["i"] if f(k) is None]
    if miss: warn.append(f"裝備沒有圖：{[rz[k] for k in miss]}")
    app = (S/"app.js").read_text(); m = re.search(r"const TRSP = (\{.*?\});\s*\n", app); ts = json.loads(m[1])["19"]
    return dict(u={k: [ck[k]["zh"], ck[k]["cost"], sp["map"][k]] for k in sorted(used["u"])}, i={k: [rz[k], f(k)] for k in sorted(used["i"])}, t={k: [tz[k], ts["index"].get(k)] for k in sorted(used["t"])},
        sp=dict(u=[sp["src"], sp["cols"], sp["rows"]], i=[isp["src"], isp["cols"], isp["rows"]], t=[ts["src"], ts["cols"], ts["rows"]]))
def font(texts):
    chars = "".join(sorted(set("0123456789／．、，。：第部篇從到高手教學庫攻略銅牌菁英單項練習目錄下一上影片這季觀念怎麼看基本功套版先講結論照著做場整理過放心用條件別硬追現機制與戰棋快報單項練習" + "".join(texts))))
    with tempfile.TemporaryDirectory() as d:
        f = pathlib.Path(d)/"f.woff2"
        subprocess.run([sys.executable, "-m", "fontTools.subset", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", "--font-number=3", f"--text={chars}", "--flavor=woff2", "--layout-features=palt,vert,vrt2,kern", f"--output-file={f}"], check=True)
        return base64.b64encode(f.read_bytes()).decode()
def heads_text(As): return [a["title"] + a["end"] + a.get("kanji", "") + "".join(s["h"] for s in a["secs"]) for a in As]
def fin():
    print("\n".join("注意 " + x for x in warn))
    if err: print("\n".join("錯 " + x for x in err)); sys.exit(1)
if sys.argv[1:2] == ["check"]:
    for f in sys.argv[2:]:
        for a in load(f).A: art(a, not f.startswith("s19"))
    fin(); print("ok"); sys.exit()
M = load("meta"); today = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
parts = []
for p in M.PARTS:
    As = [art(a, True) for a in load("book_" + p["id"]).A]
    ks = [a["kanji"] for a in As]
    if len(set(ks)) != len(ks): err.append(f"{p['id']} 大字重複 {ks}")
    parts.append({**p, "articles": As})
fin()
allb = [a for p in parts for a in p["articles"]]
(S/"pros/book.json").write_text(json.dumps(dict(schema="zine/1", updated=today, pros=OLD, parts=parts, ref=ref(), font=font(heads_text(allb) + [p["name"] + p["title"] for p in parts])), ensure_ascii=False, separators=(",", ":")))
used = dict(u=set(), i=set(), t=set())
G = load("s19_base"); C = load("s19_comps"); V = load("s19_views")
base = [art(a, False) for a in G.A]; comps = [art(a, False) for a in C.A]
def view(v, w): return dict(name=v["name"], kind=v["kind"], key=(tr if v["kind"] == "t" else ch)(v["name"], w), say=v["say"], text=tok(v["text"], w), src=src(v["src"], w))
views = [view(v, "高手怎麼看 " + v["name"]) for v in V.VIEWS]
ideas = [dict(h=s["h"], b=[[tok(t, "觀念"), tok(y, "觀念"), src(x, "觀念")] for t, y, x in s["b"]]) for s in V.IDEAS]
fin()
(S/"s19/articles.json").write_text(json.dumps(dict(schema="zine/1", updated=today, patch=V.PATCH, lead=G.LEAD, base=base, comps=comps, views=views, ideas=ideas, ref=ref(), font=font(heads_text(base + comps) + G.LEAD["tate"] + [s["h"] for s in ideas])), ensure_ascii=False, separators=(",", ":")))
for f in ("pros/book.json", "s19/articles.json"):
    m = re.findall(r"\[\[[\u4e00-\u9fff].{0,20}", (S/f).read_text())
    if m: sys.exit(f"{f} 有沒轉換的 [[ ]]（圖說、表頭不能放圖示）：{m}")
print("ok 教學庫", len(allb), "篇", (S/"pros/book.json").stat().st_size, "；S19", len(base), "+", len(comps), "篇", (S/"s19/articles.json").stat().st_size)
import subprocess as _sp; _sp.run([sys.executable, str(pathlib.Path(__file__).resolve().parents[1]/"guides/build.py")], check=True); _sp.run([sys.executable, str(pathlib.Path(__file__).resolve().parents[1]/"share/articles.py")], check=True)   # 每篇自己的網址（site/a、site/all、site/sitemap.xml 要一起提交）
