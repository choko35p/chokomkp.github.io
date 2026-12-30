#!/usr/bin/env python3
"""高手專區：people.py、cols.py、arts.py、stats.json → site/data/s19/pros.json。
名字對不到、陣容不存在、文字裡的「數字 vs 資料」對不上就停。影片在 provids.json（feeds.py 每天抓）。"""
import json, re, sys, pathlib, base64, subprocess, tempfile
H = pathlib.Path(__file__).resolve().parent; S = H.parents[1]/"site/data/s19"; sys.path.insert(0, str(H))
from people import P; from cols import C
D = json.loads((H/"stats.json").read_text()); SD = json.loads((S/"site-data.json").read_text()); W = json.loads((S/"wiki.json").read_text()); ST = {a["id"]: a for a in json.loads((S/"study.json").read_text())["items"]}
gd = SD["gamedata"]; CH = {c["zh"]: c["key"] for c in gd["champions"]}; CH.update({c["zh"].split("．")[0]: c["key"] for c in gd["champions"]}); CH["努努"] = "NunuWillump"
IT = {i["zh"]: i["key"] for i in gd["items"] + gd["extraItems"] + gd["emblems"]}; AU = {a["name"] for a in W["augments"]}; CO = {c["id"]: c for c in SD["comps"]}; err = []; KIT = json.loads((H/"kit.json").read_text())
def ch(n, w=""):
    if n not in CH: err.append(f"{w} 英雄對不到：{n}")
    return CH.get(n, n)
def tok(s, w=""):
    def f(m):
        n = m[1]
        if n[0] == "!":
            if n[1:] not in AU: err.append(f"{w} 增幅對不到：{n[1:]}")
            return f"[[a:{n[1:]}|{n[1:]}]]"
        return f"[[i:{IT[n]}|{n}]]" if n in IT else f"[[u:{ch(n, w)}|{n}]]"
    return re.sub(r"\[\[(.+?)\]\]", f, s)
CN = {}          # 陣容代號 → 名字、頭像（母陣容不在清單時，用最短名字的那個分支）
def comp(q):
    if q not in CN:
        c = CO.get(q); kid = [v for k, v in CO.items() if k.startswith(q + "__") and v.get("tier") and v.get("status") != "hidden"]
        if kid and (not c or c.get("status") == "hidden"): c = min(kid, key=lambda v: "SABCD".find(v["tier"][0]))      # 母陣容藏起來的（例：叛徒葛雷夫 → KDA姬亞娜），用 T 度表上看得到的那套
        if not c: err.append(f"沒有陣容 {q}"); return q
        CN[q] = [c["name"], c.get("carrier") or (c.get("roles", {}).get("mainC") or [None])[0], c["id"] if c.get("status") != "hidden" else None, c.get("tier")]
    return q
# 文字裡「某陣容 N 場平均 x」跟資料對一次
NAME = {}
def check(i, txt):
    st = D["p"].get(i)
    if not st: return
    by = {}
    for q, n, a, b in st["comps"]: comp(q); by[CN[q][0]] = (n, a, b)
    for nm, (n, a, b) in by.items():
        for m in re.finditer(re.escape(nm) + r"(?:打最多，)?\s*(\d+) 場(?:平均)?\s*([\d.]+)?", txt):
            if int(m[1]) != n: err.append(f"{i}「{nm}」寫 {m[1]} 場，資料 {n} 場")
            if m[2] and abs(float(m[2]) - a) > .006: err.append(f"{i}「{nm}」寫平均 {m[2]}，資料 {a}")
    for pat, v in ((r"(\d+) 分打到 (\d+) 分", None),):
        for m in re.finditer(pat, txt):
            lp = st.get("lp") or {}
            if (int(m[1]), int(m[2])) != (lp.get("a"), lp.get("b")): err.append(f"{i} 寫 {m[0]}，資料 {lp.get('a')}→{lp.get('b')}")
    for m in re.finditer(r"第 8 名(?:只有|也只有)? ?(\d+)%", txt):
        if abs(int(m[1]) - st["b8"]*100) > .6: err.append(f"{i} 第 8 名寫 {m[1]}%，資料 {st['b8']}")
    for m in re.finditer(r"(\d+)% (?:的場|是)[^，。]{0,4}(?:打 )?S、A 級", txt):
        if abs(int(m[1]) - st["sa"]*100) > .6: err.append(f"{i} S、A 級寫 {m[1]}%，資料 {st['sa']}")
    for m in re.finditer(r"場平均 ([\d.]+)，(?:七成|\d+ 分打)", txt):
        if abs(float(m[1]) - st["avg"]) > .006: err.append(f"{i} 平均寫 {m[1]}，資料 {st['avg']}")
out = []
for p in P:
    i = p["id"]; st = D["p"].get(i); x = dict(id=i, n=p["name"], sv=p["sv"], tw=p.get("tw"), yt=p.get("yt"), live=p.get("live"), sub=p.get("sub"))
    if st: x["st"] = {k: v for k, v in st.items() if k not in ("pk", "sa", "nc")} | dict(sa=st["sa"]); [comp(q[0]) for q in st["comps"]]; x["st"]["like"] = [q[0] for q in st.get("like", []) if q[0] in {z["id"] for z in P}][:4]
    if p.get("cup"): u = D["cup"][str(p["cup"])]; x["cup"] = dict(n=u["n"], avg=u["avg"], t4=u["t4"], win=u["win"])
    if i in ST: a = ST[i]; x.update(own=1, tone=a["tone"], heads=a["heads"], t=a["title"], d=re.sub(r"\[\[\w:.+?\|(.+?)\]\]", r"\1", a["dek"]))
    elif i in C:
        a = C[i]; check(i, " ".join([a["d"], *a["g"], a["y"], a["n"], *[z for h, bs in a["s"] for z in bs if isinstance(z, str)]]))
        x.update(tone=a["tone"], heads=[ch(h, i) for h in a["heads"]], t=a["t"], d=tok(a["d"], i), g=[tok(z, i) for z in a["g"]], y=tok(a["y"], i), no=tok(a["n"], i), s=[dict(h=h, b=[["p", tok(z, i)] if isinstance(z, str) else z for z in bs]) for h, bs in a["s"]])
        if not a["g"]: err.append(f"{i} 沒寫結論")
    else: err.append(f"{i} 沒有專欄文字")
    out.append({k: v for k, v in x.items() if v not in (None, [], "")})
from arts import arts, say
# 每位的開局、升等、錢、增幅、跟巧克力的差別（kit.json）；看一場的連結從高手 RP 找最新的前四
RID = {k.lower(): p["id"] for p in P for k in (p.get("tw"), p["name"]) if k}; RPV = {}
for g in sorted(json.loads((S/"rp.json").read_text())["games"], key=lambda g: g["t"]):
    i = RID.get(g["s"].lower()); q = "__".join(x for n, x in enumerate((g["c"] or "").split("__")[:2]) if n == 0 or not re.search(r"_emblem$|^tr_|^fx_", x))
    if i and g.get("v"): RPV[i, q] = g["v"]
WAU = {}; [WAU.setdefault(a["name"], a) for a in W["augments"]]; NMC = lambda q: CN[comp(q)][0]
for x in out:
    r = KIT["p"].get(x["id"])
    if not r or not r.get("ga"): continue
    for c in r["co"]: comp(c[0]); c.append(RPV.get((x["id"], c[0])))
    if r.get("au"): r["au"]["top"] = [[n, m, WAU[n].get("tier"), WAU[n].get("sp")] for n, m in r["au"]["top"] if n in WAU]; r["au"].pop("t", None); r["au"].pop("z", None)
    x["lv"] = say(r, NMC, x["id"] in ST); x["k"] = r
import sit as SI
SJ = json.loads((H/"sit.json").read_text())   # 同樣的狀況怎麼打（逐回合）
for v in SJ["pair"].values():
    for z in v: [comp(z[k]["c"]) for k in "ab" if z[k]["c"] not in ("", "None", None, "nan")]
for v in SJ["games"].values(): [comp(z["c"]) for z in v if z["c"]]
for v in SJ["games"].values():
    for z in v: z["g"] = [None if i < 5 and (q or 0) > 60 else q for i, q in enumerate(z["g"])]   # 二階段超過 60 金是讀錯（4 讀成 94）
SJ.update(d=SI.DEC, read=SI.READ, why=SI.WHY); SJ["line"] = {k: {o: x for o, x in v.items() if x["n"] >= 8} for k, v in SJ["line"].items()}
import sheet as SH   # 他的打法：輸贏、利息、升等、留牌、增幅
SHEET = SH.sheets({c["key"] for c in gd["champions"]}, {k: [a.get("tier"), a.get("sp")] for k, a in WAU.items()})
for i, x in SHEET.items():      # 開局比例全站用同一份，不要條上一個數字、文字另一個
    r = KIT["p"].get(i); op = [n for n, _ in x.get("op", [])]
    if r and r.get("m", {}) and sum(op) >= 5:
        r["on"] = sum(op)
        for k, q in (("oW", 0), ("oL", 2)):
            if r["m"].get(k): r["m"][k][0] = round(op[q]/sum(op), 3)
A = arts(D, tok, ch, comp, KIT, NMC, RPV)
# 比較頁裡的陣容代號也要有名字
if err: print("\n".join(err)); sys.exit(1)
chars = "".join(sorted(set("高手專區我的最愛最近影片直播存檔比一比全部誰上分最快打法節奏國服雲弈盃先講結論看哪一位０１２３４５６７８９0123456789／．、，：%" + "".join(a["t"] for a in out) + "".join(a["title"] + a.get("end", "") + "".join(s["h"] for s in a["secs"]) for a in A) + "該學誰巧克力先學誰的什麼選兩位跟巧克力並排比全部放在一張表想打這套，看誰的他怎麼打，跟巧克力差在哪他的打法跟別人差在哪同樣的狀況，他怎麼選像的兩場放在一起看他的每一場怎麼走巧克力最先該改的" + "他在想什麼打什麼陣容跟大師以上比每個階段贏幾成要不要學他影片和直播存檔打法像的人" + "".join(a["n"] for a in out) + "".join(z["h"] for a in out for z in a.get("s", [])))))
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d)/"f.woff2"
    subprocess.run([sys.executable, "-m", "fontTools.subset", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", "--font-number=3", f"--text={chars}", "--flavor=woff2", "--layout-features=palt,vert,vrt2,kern", f"--output-file={f}"], check=True); font = base64.b64encode(f.read_bytes()).decode()
o = dict(schema="pros/1", frm=D["frm"], to=D["to"], base=D["base"], comps=CN, p=out, arts=A, choko=[z for z in D["choko"]], kit=dict(base=KIT["base"], choko={k: v for k, v in KIT["p"]["choko"].items() if k != "ca"}), sit=SJ, sheet=SHEET, font=font, chars=chars)
(S/"pros.json").write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":"), allow_nan=False)); print("高手專區 ok", len(out), "位", len(A), "篇比較", (S/"pros.json").stat().st_size, "bytes")
