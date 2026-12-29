#!/usr/bin/env python3
"""巧克力復盤：games.json（自己的場）＋ base.json（高手平均）＋ content.py（文字、RP）→ site/data/s19/coach.json。
數字全部這裡算；RP 對不到 rp.json、陣容或棋子名對不到就停。"""
import json, sys, pathlib, datetime as dt, statistics as sta, re
H = pathlib.Path(__file__).parent; S = H.parents[1] / "site/data/s19"; sys.path.insert(0, str(H))
from content import ASK, STRONG, WEAK, WATCH, RULES, MINE, EX
import augcat as AC
J = json.loads((H / "games.json").read_text()); G = J["games"]; B = json.loads((H / "base.json").read_text()); V = json.loads((H / "streams.json").read_text())
SD = json.loads((S / "site-data.json").read_text()); CP = {c["id"]: c for c in SD["comps"]}; CH = {c["key"] for c in SD["gamedata"]["champions"]}; RP = json.loads((S / "rp.json").read_text())["games"]
W, L, GO, HP, TWO, ONE, N, SC, T, RR = range(10); IX = {"W": W, "L": L, "G": GO, "H": HP, "T": TWO, "O": ONE}; err = []
avg = lambda v: sum(v) / len(v) if v else None
base = lambda c: (c or "").split("__")[0]
tw = lambda ts: dt.datetime.fromtimestamp(ts / 1000 + 28800, dt.UTC)
RA = [g for g in G if g.get("r")]; R = [g for g in RA if g["pt"] != "19.1"]   # 逐回合只拿 19.2 之後的比：高手基準是 19.2B，混舊版會看到假的退步或進步（12/30 檢查抓到的）
def ref(c, s, K):   # 高手玩同一套、同一回合的平均；場數不夠就用全部
    x = B["rounds"].get(base(c), {}).get(s, {}); return x[K] if K in x else B["all"].get(s, {}).get(K)
def vs(s, K, F=R):   # (巧克力, 同陣容高手)
    v = [(g["r"][s][IX[K]], ref(g["c"], s, K)) for g in F if s in g["r"] and g["r"][s][IX[K]] is not None and g["r"][s][W] is not None and ref(g["c"], s, K) is not None]
    return (avg([a for a, _ in v]), avg([b for _, b in v]), len(v)) if v else (None, None, 0)
def stat(c, patch):   # 高手這套平均：19.1 的場用 19.1 的
    if patch == "19.1" and c in B["old"]: return B["old"][c]
    x = (CP.get(c) or {}).get("stats") or {}; return [x["avg"], x["top4"]] if x.get("avg") else B["old"].get(c)
def yt(g, s=None):   # 直播錄影：那一回合開始前
    if not g.get("t0") or not g.get("r"): return None
    ks = list(g["r"]); sec = g["t0"] / 1000 - 65
    if s:
        if s not in ks: return None
        p = g["r"][ks[ks.index(s) - 1]][T]
        if p is None: return None
        sec = g["t0"] / 1000 + p + 25
    for i, st, n in V:
        a = dt.datetime.fromisoformat(st + "+00:00").timestamp()
        if a <= sec <= a + n: return f"https://www.youtube.com/watch?v={i}&t={int(sec - a)}s"
f1 = lambda x: f"{x:.1f}"; f2 = lambda x: f"{x:.2f}"; pc = lambda x: str(round(x * 100)); it = lambda x: str(round(x))
# 增幅（augs.json：直播錄影讀出來的，沒錄影的場就沒有）
AU = json.loads((H / "augs.json").read_text()); BA = B["aug"]; WI = {}; WN = {}
for a in json.loads((S / "wiki.json").read_text())["augments"]: WI.setdefault(a["id"], a); WN.setdefault(a["name"], a)
AT = {k: v for k, v in (("戰", "直接變強"), ("裝", "給裝備"), ("棋", "給棋子"), ("錢", "給錢、經驗、重抽"))}
def au(g): return AU.get(f"{g['o']}{g['ts'] // 60000}") or None
def kd(g): return AC.kinds([tuple(x) for x in au(g)]) if au(g) else [None] * 3
def ico(n, r, ef=None):   # [名稱, 稀有度, 圖格, 效果, 回合]
    a = WN.get(n) or WN.get(n.rstrip("+")) or WN.get(n + "II") or {}
    return [n, a.get("tier"), a.get("sp"), ef, r]
def aul(g): return [[WI[i.split("@")[0]]["name"], WI[i.split("@")[0]].get("tier"), WI[i.split("@")[0]].get("sp"), None, ("2-1", "3-2", "4-2")[k]] for i, k, _ in au(g)] if au(g) else None
GA = [g for g in G if au(g)]
D = {}
def put(k, s, K, f, F=R): a, b, _ = vs(s, K, F); D[k] = f(a); D[k + "b"] = f(b)
MID = ("3-2", "3-3", "3-5", "3-6", "4-1"); mid = [vs(s, "W") for s in MID]; D["mid_w"] = pc(avg([m[0] for m in mid])); D["mid_b"] = pc(avg([m[1] for m in mid]))
put("hp42", "4-2", "H", it); put("g32", "3-2", "G", it); put("two41", "4-1", "T", f1); put("two42", "4-2", "T", f1)
def sc(g):
    v = [x[SC] for s, x in g["r"].items() if s[0] in "234" and s[2] != "7"]; return avg(v) if v else None
Z = [(sc(g), g["p"]) for g in R if sc(g) is not None]; D["sc"] = f1(avg([a for a, _ in Z])); D["scb"] = f1(B["sc"]["v"]); D["sc_hi"] = pc(avg([p <= 4 for a, p in Z if a >= 6])); D["sc_lo"] = pc(avg([p <= 4 for a, p in Z if a < 6]))
bys = {s: avg([g["r"][s][SC] for g in R if s in g["r"]]) for s in ("2-5", "2-6", "3-2", "3-6", "4-1", "4-2", "4-3", "4-5", "4-6", "5-1", "5-2", "5-3")}; D["sc_top"] = "、".join(sorted(sorted(bys, key=lambda s: -bys[s])[:3]))
E_ = [(g, stat(g["c"], g["pt"])) for g in G if (g["c"] or "").endswith("_emblem") and stat(g["c"], g["pt"])]
D.update(em_n=str(len(E_)), em_a=f2(avg([g["p"] for g, _ in E_])), em_b=f2(avg([x[0] for _, x in E_])), em_t=pc(avg([g["p"] <= 4 for g, _ in E_])), em_bt=pc(avg([x[1] for _, x in E_])))
def comp(c):
    F = [g for g in G if g["c"] == c]; x = [stat(c, g["pt"]) for g in F if stat(c, g["pt"])]
    return dict(c=c, n=len(F), a=round(avg([g["p"] for g in F]), 2), b=round(avg([y[0] for y in x]), 2) if x else None, t=round(avg([g["p"] <= 4 for g in F]), 2), last=[g["p"] for g in F][-6:]) if F else None
nm = lambda c: CP[c]["name"] if c in CP else err.append(f"沒有這套：{c}") or c
top = sorted((comp(c) for c in {g["c"] for g, _ in E_}), key=lambda x: x["a"] - x["b"]); D["em_top"] = "、".join(f"{nm(x['c'])} {x['n']} 場平均 {x['a']:.2f}" for x in sorted([x for x in top if x["n"] >= 8], key=lambda x: x["a"])[:3])
put("t42", "4-2", "T", f1); put("t53", "5-3", "T", f1); put("o51", "5-1", "O", f1); put("w52", "5-2", "W", pc); D["hd42"], D["hd53"] = [str(max(0, round(a - b))) for a, b, _ in (vs("4-2", "H"), vs("5-3", "H"))]; put("w21", "2-1", "W", pc); put("w22", "2-2", "W", pc)
LO = [g for g in R if "5-1" in g["r"] and g["r"]["5-1"][W] is not None and 0 < (g["r"]["5-1"][HP] or 0) <= 25]; lb = B["low"]
D.update(low_n=str(len(LO)), low_t=pc(avg([g["p"] <= 4 for g in LO])), lowb_n=str(lb["n"]), lowb_t=pc(lb["t4"]), low_two=f1(lb["two"] - avg([g["r"]["5-1"][TWO] for g in LO if g["r"]["5-1"][TWO] is not None])), low_one=f1(avg([g["r"]["5-1"][ONE] for g in LO if g["r"]["5-1"][ONE] is not None]) - lb["one"]), lw2=f1(lb["w2"]), ll2=f1(lb["l2"]))
for k, c in (("cat", "s19pbe_encore_yuumi"), ("gu", "s19_monkey_kong")):
    x = comp(c); D.update({k + "_n": str(x["n"]), k + "_a": f2(x["a"]), k + "_b": f2(x["b"])})
D["cat_78"] = str(sum(g["p"] > 6 for g in G if g["c"] == "s19pbe_encore_yuumi")); put("gu_g", "4-2", "G", it, [g for g in RA if g["c"] == "s19_monkey_kong"])
GR = [g for g in GA if g.get("r")]
for k, F in (("tc", [g for g in GR if kd(g)[2] == "戰"]), ("tn", [g for g in GR if kd(g)[2] != "戰"])):
    a, r, n = vs("5-1", "W", F); D.update({k + "_n": str(n), k + "_w": pc(a), k + "_b": pc(r)})
for k, F in (("xc", [g for g in GR if kd(g)[2] == "戰"]), ("xn", [g for g in GR if kd(g)[2] != "戰"])):   # 4-2 拿到戰力 vs 沒拿到：血怎麼掉
    hp = lambda s: [g["r"][s][HP] for g in F if s in g["r"] and g["r"][s][HP] is not None]
    D.update({k + "_n": str(len(F)), k + "_h1": it(avg(hp("4-1"))), k + "_h5": it(avg(hp("5-1"))), k + "_lo": str(sum(0 < h <= 25 for h in hp("5-1")))})
F = [g for g in GR if g in R and kd(g)[0] == "錢"]; m_ = [vs(s, "W", F) for s in MID]; D.update(mide_n=str(len(F)), mide_w=pc(avg([x[0] for x in m_])), mide_b=pc(avg([x[1] for x in m_])))
for k, e in (("戰", "c"), ("裝", "i"), ("棋", "u"), ("錢", "e")):
    x = BA["r42"][k]; q = [g for g in GA if kd(g)[2] == k]
    D.update({f"p{e}_a": f2(x["a"]), f"p{e}_t": pc(x["t"]), f"p{e}_e": pc(x["e"]), f"p{e}_l": pc(x["l"]), f"p{e}_u": pc(x["u"]), f"p{e}_s": pc(BA["share"][2][k]), f"m{e}_n": str(len(q)), f"m{e}_s": pc(len(q) / len(GA)), f"m{e}_a": f1(avg([g["p"] for g in q])) if q else "－", f"m{e}_t": pc(avg([g["p"] <= 4 for g in q])) if q else "0"})
D.update(aug_n=f"{BA['n']:,}", aug_m=str(len(GA)), ee_a=f2(BA["ee"]["a"]), ee_t=pc(BA["ee"]["t"]), e1_t=pc(BA["e1"]["t"]), ec_t=pc(BA["ec"]["t"]), up9=pc(avg([g["lv"] >= 9 for g in G if g["lv"]])), up9b=pc(BA["all"]["u"]))
def fill(s):
    try: return s.format(**D)
    except KeyError as e: err.append(f"沒有這個數字 {e}：{s[:20]}"); return s
def day(d, k):   # '12/21 14:39' → 那一場
    m = [g for g in G if tw(g["ts"]).strftime("%m/%d %H:%M") == d]
    if not m: err.append(f"找不到自己的場 {d}"); return None
    return m[0]
def own(d, s, note=None, good=1):
    g = day(d, s)
    if not g: return None
    v = yt(g, s) or yt(g)
    if not v: err.append(f"{d} 沒有錄影")
    nm(g["c"]); return dict(d=d[:5].lstrip("0"), c=g["c"], p=g["p"], st=s, v=v, **({"s": note, "good": good, "a": aul(g)} if note else {}))
def rp(x):
    m = [g for g in RP if x["v"] in g["v"] and g["s"] == x["s"] and 0 < x["at"] - sum(int(a) * {"h": 3600, "m": 60, "s": 1}[b] for a, b in re.findall(r"(\d+)([hms])", g["v"].split("t=")[1])) < 2700]
    if not m: err.append(f"rp.json 沒有這場：{x['s']} {x['v']}"); return None
    g = max(m, key=lambda g: sum(int(a) * {"h": 3600, "m": 60, "s": 1}[b] for a, b in re.findall(r"(\d+)([hms])", g["v"].split("t=")[1])))
    if g["p"] != x["p"] or g["rk"] != x["rk"]: err.append(f"{x['s']} 名次或牌位不對：{g['p']} {g['rk']}")
    if g["a"] and [n.rstrip("+") for n, _ in x["au"]] != [q[0].rstrip("+") for q in g["a"]]: err.append(f"{x['s']} 增幅跟 rp.json 不一樣：{[q[0] for q in g['a']]}")
    nm(x["c"]); a = x["at"]; d = (dt.datetime.fromisoformat(g["t"]) + dt.timedelta(hours=8)).strftime("%m/%d")
    return dict(s=x["s"], rk=x["rk"], rg=g["rg"], p=x["p"], c=x["c"], v=f"https://www.twitch.tv/videos/{x['v']}?t={a // 3600}h{a % 3600 // 60}m{a % 60}s", d=d.lstrip("0"), t=x["t"], tl=x["tl"], k=x["k"], a=[ico(q[0], q[1], ef) for q, (_, ef) in zip(g["a"], x["au"])], w=fill(x["w"]), st=x["fr"], u=[[q[0], q[1], len(q[2])] for q in g["u"]], **({"zh": 1} if x.get("zh") else {}))
def item(x, bad):
    for u in x["heads"]:
        if u not in CH: err.append(f"沒有這隻：{u}")
    o = dict(id=x["id"], heads=x["heads"], t=x["t"], ev=fill(x["ev"]))
    if x.get("cmp"): c = x["cmp"]; o["cmp"] = [fill(c["l"]), float(D[c["a"]]), float(D[c["b"]]), c["u"]]
    if bad: o.update(do=fill(x["do"]), key=[fill(k) for k in x["key"]], aug=fill(x["aug"]) if x.get("aug") else None, chart=x.get("chart"), own={**(own(x["own"]["g"], x["own"]["st"], x["own"]["s"], x["own"].get("good", 0)) or {}), "aw": x["own"].get("aw")}, rp=[rp(r) for r in x["rp"]], more=x.get("more"))
    else: o.update(how=[fill(k) for k in x["how"]], own=[own(d, s) for d, s in x["own"]], ask=x["ask"])
    return o
# 主圖：每回合勝率比同陣容高手多幾 %（場數不到 60 的回合不畫）
ST = ["2-1", "2-2", "2-3", "2-5", "2-6", "3-1", "3-2", "3-3", "3-5", "3-6", "4-1", "4-2", "4-3", "4-5", "4-6", "5-1", "5-2", "5-3", "5-5", "5-6", "6-1"]
wl = [[s, round(a * 100), round(b * 100)] for s in ST for a, b, n in [vs(s, "W")] if n >= 40]
two = [[s, round(a, 1), round(b, 1)] for s in ("3-2", "3-6", "4-2", "4-6", "5-1", "5-3", "5-5", "6-1") for a, b, n in [vs(s, "T")] if n >= 40]
# 有沒有進步：最近 40 場有逐回合的，跟再之前的比
def prog(F):
    a = vs("5-3", "T", F); lo = [g for g in F if g in LO]
    return dict(n=len(F), two=round(a[0] - a[1], 1) if a[2] >= 8 else None, low=[sum(g["p"] <= 4 for g in lo), len(lo)], mid=round(avg([x[0] - x[1] for x in (vs(s, "W", F) for s in MID)]) * 100), hard=(lambda q: [round(avg([g["p"] for g in q]), 1), len(q)] if q else None)([g for g in F if g["c"] in ("s19pbe_encore_yuumi", "s19_monkey_kong")]))
def note(g):   # 最近幾場：看數字自動寫一句
    r = g.get("r") or {}
    if not r: return None
    x = lambda s, k: (r.get(s) or [None] * 10)[k]
    if g["p"] > 4:
        if (x("5-1", ONE) or 0) >= 3: return ["b", f"5-1 場上還有 {x('5-1', ONE)} 隻一星的 1～3 費"]
        if (x("4-2", HP) or 0) >= 60: return ["b", f"4-2 還有 {x('4-2', HP)} 血，後面掉下來"]
        if 0 < (x("5-1", HP) or 0) <= 25: return ["b", f"5-1 只剩 {x('5-1', HP)} 血"]
        if x("4-1", HP) is not None and x("4-1", HP) < 45: return ["b", f"4-1 只剩 {x('4-1', HP)} 血"]
        return None
    if 0 < (x("5-1", HP) or 0) <= 25: return ["g", f"5-1 剩 {x('5-1', HP)} 血救回來"]
    if (x("4-2", HP) or 0) >= 75: return ["g", f"4-2 還有 {x('4-2', HP)} 血"]
    if x("5-1", TWO) and x("5-1", N) and x("5-1", N) - x("5-1", TWO) <= 1: return ["g", f"5-1 場上 {x('5-1', TWO)} 隻二星"]
    return None
srt = sorted(G, key=lambda g: g["ts"]); cnt = {}
for g in G: cnt[g["c"]] = cnt.get(g["c"], 0) + 1
comps = [x for x in (comp(c) for c, n in cnt.items() if c in CP and n >= 5) if x["b"]]
RK = {"GRANDMASTER I": "宗師", "MASTER I": "大師", "CHALLENGER I": "菁英"}; m = re.match(r"(.+?) (\d+) LP", J["rank"]); rk = f"{RK.get(m[1], m[1])} {m[2]} 分"
tier = lambda s: (sta.mean([g["p"] for g in s]), avg([g["p"] <= 4 for g in s]))
out = dict(at=J["at"], rank=rk, n=len(G), nr=len(R), na=len(RA), avg=round(tier(G)[0], 2), t4=round(tier(G)[1], 3), first=sum(g["p"] == 1 for g in G), p8=[round(avg([g["p"] == 8 for g in G]) * 100, 1), round(B["p8"] * 100, 1)], base=dict(v=B["v"], n=B["games"]),
  last20=[dict(p=g["p"], c=g["c"] if g["c"] in CP else None, d=tw(g["ts"]).strftime("%-m/%-d"), v=yt(g)) for g in srt[-20:]], l20=round(avg([g["p"] for g in srt[-20:]]), 2), wl=wl, two=two, ask=ASK,
  aug=dict(n=BA["n"], nm=len(GA), rows=[dict(t=AT[k], ex=EX[k], a=BA["r42"][k]["a"], e=round(BA["r42"][k]["e"] * 100), l=round(BA["r42"][k]["l"] * 100)) for k in "戰裝棋錢"], mine=fill(MINE), my=[dict(t=AT[k], n=len(q), a=round(avg([g["p"] for g in q]), 1) if q else None) for k in "戰裝棋錢" for q in [[g for g in GA if kd(g)[2] == k]]], rules=[[t, fill(x)] for t, x in RULES]),
  strong=[item(x, 0) for x in STRONG], weak=[item(x, 1) for x in WEAK], watch=[fill(x) for x in WATCH], prog=[prog([g for g in srt if g in R][-40:]), prog([g for g in srt if g in R][:-40])], comps=sorted(comps, key=lambda x: x["a"] - x["b"]),
  recent=[dict(p=g["p"], c=g["c"] if g["c"] in CP else None, d=tw(g["ts"]).strftime("%-m/%-d"), v=yt(g), n=note(g), a=aul(g), h=(g.get("r") or {}).get("5-1", [None] * 10)[HP]) for g in srt[::-1][:12]])
if err: print("停：\n" + "\n".join(dict.fromkeys(err))); sys.exit(1)
(S / "coach.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(f"{rk}，{len(G)} 場平均 {out['avg']}，近 20 場 {out['l20']}；3-2 到 4-1 比高手 {int(D['mid_w']) - int(D['mid_b']):+d}%；5-3 二星 {D['t53']}／{D['t53b']}；殘血前四 {D['low_t']}%／{D['lowb_t']}%；最近 40 場 {out['prog'][0]}")
if "-v" in sys.argv: print(json.dumps(D, ensure_ascii=False, indent=0)); print(wl); print(two); print(json.dumps(out["prog"], ensure_ascii=False)); print([(nm(x["c"]), x["n"], x["a"], x["b"]) for x in out["comps"]]); print(out["recent"])
