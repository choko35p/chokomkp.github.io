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
            if re.search("這幾天|掉分", txt[:m.start()].split("。")[-1]):      # 寫這幾天的，對 nw 那份
                k = next((c[1] for c in D["nw"].get(i, {}).get("c", []) if comp(c[0]) and CN[c[0]][0] == nm), 0)
                if int(m[1]) != k: err.append(f"{i}「{nm}」這幾天寫 {m[1]} 場，資料 {k} 場")
                continue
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
# MetaTFT 戰績連結（站主 2026-12-31 12:00「高手專區那邊要附上他的metatft」）：只有實況主自己公開在 MetaTFT 影片庫的帳號，meta.json。其他名單一律不放
from urllib.parse import quote
MT = {i: f"https://www.metatft.com/player/{re.sub(r'[0-9]+$', '', s).lower()}/{quote('-'.join(r.rsplit('#', 1)), safe='')}" for i, (r, s) in json.loads((H/"meta.json").read_text()).items()}
out = []
for p in P:
    i = p["id"]; st = D["p"].get(i); x = dict(id=i, n=p["name"], sv=p["sv"], tw=p.get("tw"), yt=p.get("yt"), live=p.get("live"), sub=p.get("sub"), mt=MT.get(i))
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
import early as EA   # 一到三階段（站主 12/31 01:21～01:25：羈絆、利息、對子、增幅）：文字和數字都從 early.json 來
EAR = EA.sheets({t["key"]: t["zh"] for t in gd["traits"]}); WID = {a["id"]: a for a in W["augments"]}
for i in list(EAR["g"]):
    for g in EAR["g"][i]:
        if g["c"]: comp(g["c"])
        g["a"] = [[WID[a]["name"], st, WID[a].get("tier"), WID[a].get("sp"), gv, [WID[n_]["name"] for n_ in (r_[0] if r_ else []) if n_ in WID and WID[n_].get("name")]] for a, st, gv, *r_ in g.get("a") or [] if a in WID and WID[a].get("name")]
        for k in ("y", "b", "g1"): g.pop(k, None)
A = arts(D, tok, ch, comp, KIT, NMC, RPV)
# 比較頁裡的陣容代號也要有名字
# 每位的策略（strat.json，計算程式在私人備份 dx/）
SG = json.loads((H/"strat.json").read_text()); QZ = json.loads((H/"quiz.json").read_text()); CK = QZ["choko"]; AI = {}
CKC = json.loads((S/"coach.json").read_text()); CKV = {x["id"]: next(o["v"] for o in x["own"] if o.get("v")) for x in CKC["strong"]}   # 巧克力：同一支程式算的打法，影片用復盤那幾段
for i, g in [*SG.items(), ("choko", CK)]:
    for q in (g.get("play") or {}).values(): [comp(c) for c in q]
    [comp(e["c"]) for _, e in g["ex"]]
    for n in [n for r in g.get("au") or [] if r for n in r[2]] + [n for _, e in g["ex"] for z in e["s"] for n in (z[2], z[3]) if n]:
        if n in WAU: AI[n] = [WAU[n].get("tier"), WAU[n].get("sp")]
        else: err.append(f"{i} 增幅名字對不到：{n}")
# 排版（站主 2026-12-31 15:58「有沒有注意到排版…易讀性」）：幾-幾上幾等從句子裡拿出來，畫面排成一格一格；剩下的一句一行
_LV = re.compile(r"(\d-\d)(?: 才| 就)? ?(?:上 ?(\d)| ?就 (4) 等)(?: 等)?")
def cut(x):
    L = [[a, int(b or c)] for a, b, c in _LV.findall(x)]
    if "同時存滿五十" in x: x = x.replace("同時存滿五十", f"{next((r for r, l in L if l == 5), '')} 存滿五十")
    y = _LV.sub("\0", x); y = re.sub(r"\0(?:、\0)*", "\0", y); y = re.sub(r"(?<=[，。])\0[，、]", "", y); y = re.sub(r"^\0[，、。]", "", y); y = re.sub(r"(?<=[，。])\0(?=。|$)", "", y); y = re.sub(r"，。|。+", "。", y)
    if "\0" in y: err.append(f"升等拆不乾淨：{x}")
    return y, L
for i, g in [*SG.items(), ("choko", CK)]:
    if any(k == "u22" for k, _ in g.get("df") or []) and (EAR["p"].get(i) or {}).get("d"): EAR["p"][i]["d"] = [t for t in EAR["p"][i]["d"] if not re.match(r"2-1 (比別人常|很少)買經驗", t)]      # 跟 df 那句是同一件事
    g["rows"] = [[r[0], r[1], *cut(r[2])] for r in g.get("rows") or []]
# 該看誰（now.py 的 want、camp）：主推的人說的特點要跟 strat.json 對得上，對不上就停；分派別、哪一套看誰都是照資料分的
WA = next(a for a in A if a["id"] == "who"); ALL = SG | {"choko": CK}
for w in WA["want"]:
    g = ALL.get(w["p"]) or {}; c = w.pop("chk"); dr = (g.get("dr") or {}).get("h") or ""; df = "".join(t[1] for t in g.get("df") or [])
    bad = [k for k, v in c.items() if (k == "df" and any(t not in df for t in v)) or (k == "vt" and v not in g.get("vt", "")) or (k == "dr" and v not in dr) or (k == "aus" and v not in (g.get("aus") or "")) or (k in ("ok", "ks", "kw", "k4", "rr") and g.get(k) != v)]
    if bad: err.append(f"該看誰：{w['p']} 的 {bad} 跟資料對不上，文字要重寫")
    w["ex"] = next((e for e in g.get("ex", []) if e[0] == w["ex"]), None)
    if not w["ex"]: err.append(f"該看誰：{w['p']} 沒有例子")
# 這幾天誰在衝、誰在掉（stats.json 的 nw、nwc）
HT = WA["hot"]; NW = D["nw"]; NC = {c[0]: c[1:] for c in D["nwc"]}
for c, *v in HT.pop("chk"):
    if NC[c][:len(v)] != v: err.append(f"這幾天：{c} 寫 {v}，資料 {NC[c]}")
def hot(up):
    L = sorted(((x["b"] - x["a"], i, x) for i, x in NW.items()), reverse=up); L = [z for z in L if (z[0] >= 200 if up else z[0] <= -100)]
    return [[i, x["a"], x["b"], x["n"], x["t4"], [[comp(c), n, t] for c, n, t in sorted(x["c"], key=lambda c: (-c[1] if up else c[2]/c[1], -c[1])) if n >= 3 and (t >= .75*n if up else t <= n/3)][:3]] for _, i, x in L]
HT["up"], HT["dn"] = hot(True), hot(False)
def kind(g, k):
    dr = (g.get("dr") or {}).get("h") or ""; au = g.get("aus") or ""
    if k == "k4": return "追" if g.get("rr") else g.get("k4")
    if k == "nx": return "q" if "都二星就存" in dr else "r" if "還會再抽" in dr else "9" if "停了就" in dr else None
    if k == "a1": return "錢" if au.startswith(("先拿錢", "前兩次拿錢")) else "裝" if au.startswith(("先拿裝備", "先拿徽章")) else None
    return g.get(k)
SEEN = [i for i, g in ALL.items() if g.get("h") and g["n"] >= 8]      # 看不到 8 場的不分派別、不推薦
for c in WA["camp"]: c["o"] = [[t, [i for i in SEEN if kind(ALL[i], c["k"]) == v]] for v, t in c["o"]]
WA["by"] = [[comp(c), [z for z in L if z[0] in ALL][:5]] for c, L in QZ["by"]]
# 小測驗：每一位符合哪一項、怎麼說。順序和哪一套看誰都在 quiz.json 算好了，這裡只對代號
QU = WA["quiz"]; OWN = QU.pop("own"); SAY = {(q["k"], o[0]): o[2] for q in QU["q"] for o in q["o"]}; QU["p"] = []
for q in QU["q"]:
    q["o"] = [o[:2] for o in q["o"]]
    if q["k"] == "c": q["o"] = [[c, None] for c, _ in QZ["by"]]
def fixes(i, g):
    if i == "choko": return [x for x in ("mid", "emb")]
    L = g.get("learn") or []; o = [k for k, w in (("weak", "救回"), ("lead", "守住")) if any(w in x for x in L)]
    if any("三階段特別會贏" in t for _, t in g.get("df") or []): o.append("mid")
    if "打法就強" in g["ok"]: o.append("same")
    return o
for i in QZ["order"]:
    g = ALL[i]; nx = kind(g, "nx"); own = OWN.get(i, {}); r = {}
    r["fix"] = [[k, own.get(k) or (next((f"開局不順的 {m[1]} 場，有 {m[2]} 場進前四。" for m in re.finditer(r"也救得回來，弱開的 (\d+) 場有 (\d+) 場", g["vt"])), "") if k == "weak" else "") or SAY["fix", k]] for k in fixes(i, g)]
    for k in ("ks", "kw"):
        if own.get(k): r[k] = [own[k]]
        elif g.get(k): r[k] = [[g[k], SAY[k, g[k]]]]
    e = "追" if g.get("rr") else {"9": "9", "q": "9", "r": "r"}.get(nx)
    if e: r["end"] = [[e, "主C、主坦都二星就停手存錢，還缺才再抽。" if nx == "q" and e == "9" else "抽完就停手先存錢，不是每場都上 9。" if e == "9" and "先存錢" in ((g.get("dr") or {}).get("h") or "") else SAY["end", e]]]
    if own.get("zh"): r["zh"] = [["1", own["zh"]]]
    r["c"] = [[c, n] for c, L in QZ["by"] for z, n in L if z == i]
    ex = {k: e for k, e in g.get("ex") or []}
    x = dict(i=i, r=r, ex={k: [e["v"], e["d"], e["c"], e["p"]] for k, e in ex.items() if e.get("v")})
    if i == "choko": x["see"] = dict(mid=CKV["mid"], emb=CKV["emblem"])
    QU["p"].append(x)
for q in QU["q"][:4]:
    for v, _ in q["o"]:
        if not any(v == z[0] for x in QU["p"] for z in x["r"].get(q["k"], [])): err.append(f"小測驗：{q['t']} 選「{v}」沒有人可以推薦")
# 站主 2026-12-31：「不要給我幾趴幾趴，不能給我小數點」→ 舊專欄的文字一起換成講的
N10 = "零一二三四五六七八九十"
def plain(t):
    def avg(m):
        v = float(m[1]); a = int(v); f = v-a; return f"平均第{N10[a]}名左右" if f < .3 else f"平均在第{N10[a]}、{N10[a+1]}名之間" if f <= .7 else f"平均第{N10[a+1]}名左右"
    def d(m):
        v = float(m[2]); w = "一點" if v < .35 else "半名左右" if v < .7 else "快一名" if v < .95 else "一名左右" if v < 1.3 else "一名多"; return m[1]+w
    t = re.sub(r"平均(?:都在|是)? ?(\d\.\d+)", avg, t); t = re.sub(r"(好|差) ?(\d\.\d+) 名", d, t); t = re.sub(r"(\d+)% ?的場", lambda m: f"十場大約有{N10[max(1, round(int(m[1])/10))]}場", t)
    t = re.sub(r"第 8 名(只有|也只有)? ?(\d+)%", lambda m: f"第 8 名{m[1] or ''} {round(int(m[2])/100*20)} 場（每 20 場）" if False else "很少拿第 8 名" if int(m[2]) <= 8 else "比較常拿第 8 名", t)
    q = lambda n: f"十場大約{N10[max(1, min(9, round(int(n)/10)))]}場"
    t = re.sub(r"第 8 只有 \d+%", "很少拿第 8 名", t); t = re.sub(r"，大師以上是 \d+%", "", t); t = re.sub(r"前四率 (\d+)%", lambda m: q(m[1])+"進前四", t); t = re.sub(r"四階段只贏 (\d+)%", "四階段輸贏一半", t)
    t = re.sub(r"追三星的場有 (\d+)%", lambda m: q(m[1])+"在追三星", t); t = re.sub(r"只有 (\d+)% 是 S、A 級陣容", lambda m: q(m[1])+"玩 S、A 級陣容", t); t = re.sub(r"，這群高手平均 \d+%", "，比其他高手多", t)
    t = re.sub(r"(\d+) 場都是 (\d\.\d+)", lambda m: f"{m[1]} 場都"+avg({1: m[2]}), t); t = re.sub(r"(\d+) 場 (\d\.\d+)", lambda m: f"{m[1]} 場"+avg({1: m[2]}), t)
    t = re.sub(r"別人是 (\d\.\d+)", lambda m: "別人"+avg({1: m[1]}), t); t = re.sub(r"別人的 (\d\.\d+)", "別人", t); t = re.sub(r"最多，(\d)\.\d 分", r"最多，大約 \1 分", t)
    t = re.sub(r"([二三四五六七八])成的場(?:都|會)?", lambda m: f"十場有{m[1]}場", t); return t
def deep(o): return plain(o) if isinstance(o, str) else [deep(z) for z in o] if isinstance(o, list) else {k: deep(v) for k, v in o.items()} if isinstance(o, dict) else o
for x in out:
    for k in ("t", "d", "g", "s", "y", "no", "lv"):
        if k in x and not x.get("own"): x[k] = deep(x[k])
if err: print("\n".join(err)); sys.exit(1)
chars = "".join(sorted(set("高手專區我的最愛最近影片直播存檔比一比全部誰上分最快打法節奏國服雲弈盃先講結論看哪一位０１２３４５６７８９0123456789／．、，：%" + "".join(a["t"] for a in out) + "".join(a["title"] + a.get("end", "") + "".join(s["h"] for s in a["secs"]) for a in A) + "想學什麼，就看誰他們差在哪一套" + HT["h"] + "".join(w["q"] for w in WA["want"]) + QU["t"] + "".join(q["t"] for q in QU["q"]) + "推薦你看這幾位巧克力（站主）也可以看" + "大家都不多的基本功每位跟別人什麼時候升等抽牌停再增幅怎麼選"  + "該學誰巧克力先學誰的什麼選兩位跟巧克力並排比全部放在一張表想打這套，看誰的他怎麼打，跟巧克力差在哪他的打法跟別人差在哪同樣的狀況，他怎麼選像的兩場放在一起看他的每一場怎麼走巧克力最先該改的" + "前三階段在做什麼先做哪件事一到三階段怎麼打" + "現在高手怎麼打另外三種打法增幅怎麼選每一位的策略，一句話缺的地方這樣打能不能上分跟主流哪裡不一樣什麼狀況，他做什麼選增幅玩什麼陣容實際的場，從頭看到尾他的打法每一套打得怎樣" + "".join(m["t"] for a in A for m in a.get("me", [])) + "他在想什麼打什麼陣容跟大師以上比每個階段贏幾成要不要學他影片和直播存檔打法像的人" + "".join(a["n"] for a in out) + "".join(z["h"] for a in out for z in a.get("s", [])))))
with tempfile.TemporaryDirectory() as d:
    f = pathlib.Path(d)/"f.woff2"
    subprocess.run([sys.executable, "-m", "fontTools.subset", "/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc", "--font-number=3", f"--text={chars}", "--flavor=woff2", "--layout-features=palt,vert,vrt2,kern", f"--output-file={f}"], check=True); font = base64.b64encode(f.read_bytes()).decode()
for x in out: x.pop("k", None); x.pop("lv", None)
o = dict(schema="pros/2", frm=D["frm"], to=D["to"], choko=[z for z in D["choko"]], comps=CN, p=out, arts=A, sg=SG, me=dict(id="choko", n="巧克力（站主）", heads=["Shyvana"], sv="台服", rk=CKC["rank"], g=CK), augI=AI, ea=EAR, font=font, chars=chars)
(S/"pros.json").write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":"), allow_nan=False)); print("高手專區 ok", len(out), "位", len(A), "篇比較", (S/"pros.json").stat().st_size, "bytes")
