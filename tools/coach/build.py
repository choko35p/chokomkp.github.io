#!/usr/bin/env python3
"""巧克力復盤：games.json（自己的場）＋ base.json（高手平均）＋ content.py（文字、RP）→ site/data/s19/coach.json。
數字全部這裡算；RP 對不到 rp.json、陣容或棋子名對不到就停。"""
import json, sys, pathlib, datetime as dt, statistics as sta, re
H = pathlib.Path(__file__).parent; S = H.parents[1] / "site/data/s19"; sys.path.insert(0, str(H))
from content import ASK, STRONG, WEAK, WATCH, ADV
from lack import LACK, GOOD, BAD, SINCE   # 會掉名次的地方（12/31 從高手頁搬過來）
import augcat as AC
J = json.loads((H / "games.json").read_text()); G = J["games"]; B = json.loads((H / "base.json").read_text()); V = json.loads((H / "streams.json").read_text())
SD = json.loads((S / "site-data.json").read_text()); CP = {c["id"]: c for c in SD["comps"]}; CH = {c["key"] for c in SD["gamedata"]["champions"]}; RP = json.loads((S / "rp.json").read_text())["games"]
W, L, GO, HP, TWO, ONE, N, SC, T, RR, FO, PA = range(12); IX = {"W": W, "L": L, "G": GO, "H": HP, "T": TWO, "O": ONE, "F": FO, "Q": PA}; FULL = json.loads((H / "full.json").read_text()); err = []
avg = lambda v: sum(v) / len(v) if v else None
base = lambda c: (c or "").split("__")[0]
tw = lambda ts: dt.datetime.fromtimestamp(ts / 1000 + 28800, dt.UTC)
RA = [g for g in G if g.get("r")]; R = [g for g in RA if g["pt"] != "19.1"]   # 逐回合只拿 19.2 之後的比：高手基準是 19.2B，混舊版會看到假的退步或進步（12/30 檢查抓到的）
R84 = [g for g in R if base(g["c"]) in B["f84"]]   # 走四費的陣容；四費二星（F）、四費對子（Q）只拿這些比，賭牌本來就不追四費
def ref(c, s, K):   # 高手玩同一套、同一回合的平均；場數不夠就用全部
    x = B["rounds"].get(base(c), {}).get(s, {}); return x[K] if K in x else B["all"].get(s, {}).get(K)
def vs(s, K, F=R):   # (巧克力, 同陣容高手)
    v = [(g["r"][s][IX[K]], ref(g["c"], s, K)) for g in F if s in g["r"] and g["r"][s][IX[K]] is not None and g["r"][s][W] is not None and ref(g["c"], s, K) is not None and (K not in "FQ" or (g["r"][s][N] or 0) >= (g["r"][s][L] or 0) - 2)]   # 只讀到半張盤的不算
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
AU = json.loads((H / "augs.json").read_text()); WI = {}; WN = {}
for a in json.loads((S / "wiki.json").read_text())["augments"]: WI.setdefault(a["id"], a); WN.setdefault(a["name"], a)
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
put("hp42", "4-2", "H", it); put("g32", "3-2", "G", it); put("two41", "4-1", "T", f1); put("f42", "4-2", "F", f1, R84)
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
put("f46", "4-6", "F", f1, R84); put("f52", "5-2", "F", f1, R84); put("q46", "4-6", "Q", f1, R84); put("w52", "5-2", "W", pc, R84); D["hd42"], D["hd53"] = [str(max(0, round(a - b))) for a, b, _ in (vs("4-2", "H"), vs("5-3", "H"))]; put("w21", "2-1", "W", pc); put("w22", "2-2", "W", pc)
LO = [g for g in R if "5-1" in g["r"] and g["r"]["5-1"][W] is not None and 0 < (g["r"]["5-1"][HP] or 0) <= 25]; lb = B["low"]
D.update(low_n=str(len(LO)), low_t=pc(avg([g["p"] <= 4 for g in LO])), lowb_n=str(lb["n"]), lowb_t=pc(lb["t4"]), low_f=f1(avg([g["r"]["5-1"][FO] for g in LO if g in R84 and g["r"]["5-1"][FO] is not None])), low_fb=f1(B["low84"]["four"]), low_l=f1(avg([g["r"]["5-1"][TWO] - g["r"]["5-1"][FO] for g in LO if g in R84 and g["r"]["5-1"][FO] is not None])), low_lb=f1(B["low84"]["low"]))
for k, c in (("cat", "s19pbe_encore_yuumi"), ("gu", "s19_monkey_kong")):
    x = comp(c); D.update({k + "_n": str(x["n"]), k + "_a": f2(x["a"]), k + "_b": f2(x["b"])})
D["cat_78"] = str(sum(g["p"] > 6 for g in G if g["c"] == "s19pbe_encore_yuumi")); put("gu_g", "4-2", "G", it, [g for g in RA if g["c"] == "s19_monkey_kong"])
GR = [g for g in GA if g.get("r")]
F = [g for g in GR if g in R and kd(g)[0] == "錢"]; m_ = [vs(s, "W", F) for s in MID]; D.update(mide_n=str(len(F)), mide_w=pc(avg([x[0] for x in m_])), mide_b=pc(avg([x[1] for x in m_])))
def fl(k, of):   # 整場拆開看：換了 RP 沒重跑 full.py 就停
    x = FULL.get(k)
    if x and x["of"] != of: err.append(f"full.json 的 {k} 不是這一場，重跑 full.py")
    return {a: b for a, b in x.items() if a != "of"} if x else None
# 站主 12/31：「不要給我幾趴、不能給我小數點」→ 數字先換成講的。N＝給條件用的數字，WORD＝換好的字
NZ = "零一兩三四五六七八九十"; NC = "零一二三四五六七八九十"
def AV(v): a = int(v); f = v - a; return f"第{NC[a]}名左右" if f < .3 else f"第{NC[a]}、{NC[a + 1]}名之間" if f <= .7 else f"第{NC[a + 1]}名左右"
def HF(v): a = round(v * 2) / 2; return (f"{NZ[int(a)]}回合" + ("半" if a % 1 else "")) if a >= 1 else "不到一回合"
def words():
    N = {}
    for k, v in D.items():
        try: N[k] = float(v)
        except ValueError: pass
    q = sorted([x for x in top if x["n"] >= 8], key=lambda x: x["a"])[:3]; aw = {AV(x["a"]) for x in q}
    D.update(mid_wx=HF(N["mid_w"] / 20), mid_bx=HF(N["mid_b"] / 20), sc_x=it(N["sc"]), scb_x=it(N["scb"]), em_4=str(sum(g["p"] <= 4 for g, _ in E_)), em_ax=AV(N["em_a"]), em_bx=AV(N["em_b"]), low_4=str(sum(g["p"] <= 4 for g in LO)), lowb_x=NZ[max(1, round(N["lowb_t"] / 10))],
             em_topx="、".join(nm(x["c"]) for x in q) + "，平均" + (f"都在{aw.pop()}" if len(aw) == 1 else "、".join(AV(x["a"]) for x in q)), **{f"{k}_{z}x": AV(N[f"{k}_{z}"]) for k in ("cat", "gu") for z in "ab"})
    return N
def says(L):   # (條件, 文字)：條件不成立就不放，印出來給人看
    o = []
    for x in L:
        if isinstance(x, tuple):
            if not eval(x[0], {"abs": abs}, NN): print(f"⚠ 這句今天不成立，先不放：{x[1][:30]}…（{x[0]}）"); continue
            x = x[1]
        o.append(fill(x))
    return o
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
    return dict(s=x["s"], rk=x["rk"], rg=g["rg"], p=x["p"], c=x["c"], v=f"https://www.twitch.tv/videos/{x['v']}?t={a // 3600}h{a % 3600 // 60}m{a % 60}s", d=d.lstrip("0"), t=x["t"], tl=x["tl"], k=x["k"], all=fl(x["id"], f"{x['v']}@{x['at']}"), a=[ico(q[0], q[1], ef) for q, (_, ef) in zip(g["a"], x["au"])], w=fill(x["w"]), st=x["fr"], u=[[q[0], q[1], len(q[2])] for q in g["u"]], **({"zh": 1} if x.get("zh") else {}))
def item(x, bad):
    for u in x["heads"]:
        if u not in CH: err.append(f"沒有這隻：{u}")
    o = dict(id=x["id"], heads=x["heads"], t=x["t"], ev=fill(x["ev"]))
    if bad: o.update(do=fill(x["do"]), key=says(x["key"]), aug=fill(x["aug"]) if x.get("aug") else None, own={**(own(x["own"]["g"], x["own"]["st"], x["own"]["s"], x["own"].get("good", 0)) or {}), "aw": x["own"].get("aw"), "all": fl("own-" + x["id"], x["own"]["g"])}, rp=[rp(dict(r, id=x["id"] + str(i))) for i, r in enumerate(x["rp"])], more=x.get("more"))
    else: o.update(how=says(x["how"]), own=[own(d, s) for d, s in x["own"]], ask=x["ask"])
    return o
# 主圖：每回合勝率比同陣容高手多幾 %（場數不到 60 的回合不畫）
ST = ["2-1", "2-2", "2-3", "2-5", "2-6", "3-1", "3-2", "3-3", "3-5", "3-6", "4-1", "4-2", "4-3", "4-5", "4-6", "5-1", "5-2", "5-3", "5-5", "5-6", "6-1"]
wl = [[s, round(a * 100), round(b * 100)] for s in ST for a, b, n in [vs(s, "W")] if n >= 40]
two = [[s, round(a, 1), round(b, 1)] for s in ("4-1", "4-2", "4-3", "4-6", "5-1", "5-2", "5-3", "5-5") for a, b, n in [vs(s, "F", R84)] if n >= 40]
# 幫他復盤好的結果（站主 12/30：「是你要幫我復盤，不是我來復盤…你幫我都分析好，我來看結果」）：review.json 由私人的 review.py 產生，這裡只排文字
RJ = json.loads((H / "review.json").read_text()); RV = B["rv"]; ZN = {c["key"]: c["zh"] for c in SD["gamedata"]["champions"]}; FAM = {"s19pbe_choreo_ahri_nidalee": "爵士狸貓", "s19pbe_renegade_graves": "姬亞娜", "s19_do_it_malzahar": "馬爾札哈"}
fam = lambda c: FAM.get(c) or (CP[c]["name"] if c in CP else c); NUMZ = "零一二三四五六七八九十"
def why(r, g):
    """看得到的原因，照輕重排；第一句就是結論"""
    o = []; P = r.get("pick"); q = r.get("roll"); hd = {h[0]: h for h in r["hold"]}; hp = {h[0]: h for h in r["hp"]}; wl = dict(r["wl"]); c = nm(g["c"]) if g["c"] in CP else "這套"
    for w in r["why"]:
        if w == "pick":
            u = "、".join(ZN[k] + "★" * z for k, z, n in P["u"][:3] if k in ZN); T = [fam(t) for t, x in P["top"][:2]]
            o.append(["選陣容", f"{P['st']} 場上是{u}，高手拿這種牌最常走{'、'.join(T)}，很少人走{c}。這不一定是選錯，先拿到轉職或增幅才走的看不出來。"])
        elif w == "gear":
            z = r["gear"]; u = lambda L: "、".join(IZ.get(i, i) for i in L); o.append(["裝備不對", f"{ZN[z[0]]}帶的是{u(z[1])}，高手最常帶{u(z[2])}。" + (f"裡面兩件平常很少人帶。" if z[4] == 2 else "三件平常都很少人帶。")])
        elif w == "hoard": o.append(["抱錢", f"四階段輸 {wl.get('4', '').count('L')} 場，" + (f"血從 {hp['3-6'][1]} 掉到 {hp['4-6'][1]}，" if "3-6" in hp and "4-6" in hp else "") + f"這段只抽 {q[0]} 次，{q[3]} 身上還有 {q[4]} 金。"])
        elif w == "miss": o.append(["沒抽到", f"四階段抽了 {q[0]} 次，{q[3]} 四費以上的二星只有 {q[1]} 隻，高手玩同一套大約 {round(q[2])} 隻。"])
        elif w == "noroll": o.append(["抽太少", f"四階段只抽 {q[0]} 次，{q[3]} 四費以上的二星 {q[1]} 隻，高手玩同一套大約 {round(q[2])} 隻。"])
        elif w == "junk" and "4-1" in hd: o.append(["留牌", f"4-1 手上還有 {hd['4-1'][2]} 金的牌最後用不到：" + "、".join(ZN[k] for k, n, u in sorted(hd["4-1"][1], key=lambda y: -y[1]) if not u and k in ZN and n * COST_.get(k, 1) >= 3) + "。"])
        elif w == "item": o.append(["裝備不夠", f"{q[3]} 場上成裝只有 {q[5]} 件，高手玩同一套大約 {round(q[6])} 件。"])
        elif w == "early": o.append(["二階段", f"二階段 {r['s2'][1]} 場只贏 {r['s2'][0]} 場，剩 {r['s2'][2]} 血，高手平均 {r['s2'][3]}。"])
        elif w == "same": o.append(["同行", f"四階段以後對到的 {r['ct'][2]} 家裡，有 {r['ct'][1]} 家也在用{ZN.get(r['ct'][0], '')}。"])
        elif w == "late" and r.get("k5"): o.append(["五階段", f"前面沒有明顯的問題，五階段 {r['k5'][1]} 場只贏 {r['k5'][0]} 場。"])
    return o
def good(r, g):
    o = []; P = r.get("pick"); hp = {h[0]: h for h in r["hp"]}; q = r.get("roll")
    if P and P["rk"] <= 3 and not P.get("sk"): o.append(f"{P['st']} 就照手牌走")
    if "4-6" in hp and hp["4-6"][1] >= hp["4-6"][2] + 10: o.append(f"4-6 還有 {hp['4-6'][1]} 血，高手平均 {hp['4-6'][2]}")
    if q and q[2] is not None and q[1] >= q[2] + .9: o.append(f"{q[3]} 有 {q[1]} 隻四費以上的二星")
    return o
IZ = {x["key"]: x["zh"] for k in ("items", "extraItems", "components") for x in SD["gamedata"][k]}
COST_ = {c["key"]: c["cost"] for c in SD["gamedata"]["champions"]}
RG = [(g, RJ[g["o"] + str(g["ts"] // 60000)]) for g in G if g["o"] + str(g["ts"] // 60000) in RJ]
def rgame(g, r):
    y = why(r, g); gd = good(r, g); bad = g["p"] > 4
    t = (y[0][1] if y else "牌、錢、抽牌都看不出明顯的問題，血是" + max((("三階段", (r["hp"][0][1] - r["hp"][1][1]) if len(r["hp"]) > 1 else 0), ("四階段", (r["hp"][1][1] - r["hp"][-1][1]) if len(r["hp"]) > 2 else 0)), key=lambda x: x[1])[0] + "以後掉的。") if bad else ("、".join(gd) + "。" if gd else "名次是四階段以後打出來的，前面沒有特別領先。")
    return dict(d=tw(g["ts"]).strftime("%-m/%-d %H:%M"), p=g["p"], c=g["c"] if g["c"] in CP else None, tag=(y[0][0] if y else "看不出來") if bad else "做對的", t=t, more=[x for x in (y[1:] if bad else y)], v=yt(g, (r.get("pick") or {}).get("st")) or yt(g), a=aul(g),
        pick=dict(st=r["pick"]["st"], u=[[k, z, len(i)] for k, z, i in r["pick"]["u"]], b=r["pick"]["b"], top=[[fam(t), x] for t, x in r["pick"]["top"]], me=[nm(g["c"]) if g["c"] in CP else "這套", r["pick"]["me"], r["pick"]["rk"]]) if r.get("pick") else None, hold=r["hold"], roll=r.get("roll"), hp=r["hp"], wl=r["wl"])
import importlib.util as _iu
_sp = _iu.spec_from_file_location("coach_early", H/"early.py"); EY = _iu.module_from_spec(_sp); _sp.loader.exec_module(EY)   # 前期（站主 12/31：一二階段最重要）
_sq = _iu.spec_from_file_location("ph_early", H.parent/"prohub"/"early.py"); PE = _iu.module_from_spec(_sq); _sq.loader.exec_module(PE); UQZ = {t["key"] for t in SD["gamedata"]["traits"] if min(t["breakpoints"] or [1]) == 1}
CNZ = {k: v.split("．")[0] for k, v in ZN.items()}; TNZ = {t["key"]: t["zh"] for t in SD["gamedata"]["traits"]}
def early(g):
    """這一場的前期：表＋最值錢的幾句"""
    x = EY.J["g"].get(g["o"] + str(g["ts"] // 60000))
    if not x: return None
    L = EY.lines(x, CNZ, IZ, TNZ); bad = [[k, t] for v, k, t in L if v >= 5][:4]; ok = [["利息", t] for v, k, t in L if k == "利息好"][:2]
    return dict({k: x[k] for k in ("w", "g0", "g", "x", "lv", "t")}, bad=bad, ok=ok, s=PE.story(x, TNZ, UQZ), top=L[0][0] if L else 0)
# 跟高手比（只比打 84 的場）。六位高手和大師以上一般人分開比：對手強度不同，混在一起會把「贏大師以上」寫成「贏高手」（Fable 12/31 查到）。差不到 2.5 倍誤差＝當一樣
# 站主 2026-12-31 02:01～02:06：「你不要一直放結果，你要放結論…我缺的地方是哪裡，然後給我依據」「不要給我幾趴、不能給我小數點」→ 先下結論、再給依據、再寫下一場怎麼做，沒有 %、沒有小數、沒有並排表
def erate():
    A = EY.J["rate"]; X = A["diff"]; S6 = X["six"]; big = lambda k: abs(S6[k][2]) >= 2.5; bad = []
    def need(c, t):
        if not c: bad.append(t)
    # 文字是手寫的，數字一變、站不住就停，要重寫
    need(not any(big(k) for k in ("w2", "w3", "hp4-1", "g2-6", "s41")), "前三階段輸贏、血、錢差不多"); need(big("lost3") and .12 < S6["lost3"][0] < .2 and .28 < S6["lost3"][1] < .38, "六回合一次、三回合一次"); need(big("g3-3") and big("bench3-3"), "3-3 錢、板凳"); need(big("r41") and S6["r41"][0] < S6["r41"][1], "4-1 開始抽")
    sh = A["shop"]; need(all(abs(sh["me"][k][1] - sh["pro"][k][1]) < .1 for k in ("二星", "二星虧", "對子", "對子虧")) and sh["me"]["對子虧"][1] > .6, "買牌一樣"); r = lambda w, k: A[w]["r"][k]; need(all(abs(r("me", k) - r("six", k)) < .06 for k in ("2comp", "3comp", "2tr", "3tr")) and .3 < r("me", "2comp") < .42, "散件三次有一次沒合")
    v = {k: q[0] for k, q in EY.J["val"]["2-1"][1].items()}; O = ["一費變二星", "多一隻一費剛好開一個羈絆", "多一件成裝", "三費取代一費", "多一隻一費", "多開一個羈絆"]; need([v[k] for k in O] == sorted((v[k] for k in O), reverse=True), "二階段順序"); w = {k: q[0] for k, q in EY.J["val"]["3-5"][1].items()}; need(w["一費變二星"] <= v["一費變二星"] / 2, "越後面越不值錢")
    if bad: err.extend("前期文字要重寫：" + t for t in bad)
    n = A["nd"]
    return dict(g=["前三階段的節奏不用改。輸贏、4-1 剩的血、4-1 手上的錢，都跟六位高手差不多。", "3-2 照手牌走這件看不出要改，不照手牌走的次數跟高手一樣多。要改的是走哪幾套，看最上面第 2 件。", "跟高手最不一樣的是花不花利息：三階段他們捨得花，巧克力先存著。目前看不出哪種名次好，血少的時候可以學他們。"],
      it=[["三階段花不花利息", f"打 84 的場，高手三階段大約三個回合就有一個回合會花到掉利息，巧克力大約六個回合才一次。3-3 巧克力手上多留六塊左右，板凳也多壓兩三塊的牌。到 4-1，高手也比較常直接開始抽。", "局勢一樣的時候，三階段多一個回合花到掉利息，4-1 大約多留四滴血，高手和巧克力自己的場都是這樣。但是最後名次看不出差別，所以不是一定要改。", "血已經少的時候，3-2、3-3 不用守五十，先把場上做強。血還多就照現在這樣存。"],
          ["虧利息抓對子", "能升二星的，少吃利息也幾乎每次都買。湊對子的，十次大約買七次，少吃利息也差不多。", "六位高手一樣是這樣買，這件沒有差。", "照舊。只湊對子又會少吃利息的，先看那隻最後用不用得到。"],
          ["散件先不合", "手上有兩個散件可以合、卻沒合的回合，大約三個回合就有一個。", "高手也是這樣，有時候是在等好裝，所以不是輸他們的原因。但是二階段合一件裝，那回合明顯比較會贏。", "二階段在輸、又想接連勝的時候就先合，不要抱到三階段。"]],
      od=[["一費變二星", "二階段最值錢的一件。手上有對子、錢剛好夠，先做這個。"], ["升人口，多放那隻剛好開一個羈絆", "比單純多放一隻好。2-1、2-3 要不要升，先看板凳有沒有這種牌。"], ["合一件裝", "差不多一樣值錢，不用花錢。"], ["一費換成三費", "2-3 之後拿到能打的三費就換上去，一星也可以。"], ["人數一樣，換一隻多開一個羈絆", "有幫助，但是比上面幾件少。不要為了開羈絆把二星換下來。"]],
      n=f"順序是拿大師以上一萬多個回合，比那回合兩邊場上的東西算出來的。越後面差得越少，到三階段後段，一費變二星已經剩不到一半。增幅、站位、花掉的錢沒有算進去。跟高手比的是打 84 的場，巧克力 {n[0]} 場、六位高手 {n[1]} 場。")
def rsum():
    n = len(RG); al = [g["p"] for g, _ in RG]; bad = [1 for p in al if p > 4]; av = lambda v: f"{sum(v) / len(v):.1f}"
    rows = [["選陣容", "走了手牌很少這樣走的陣容", "pick"], ["留牌", "4-1 還抱著 26 金以上用不到的牌", "junk"], ["裝備不夠", "四階段尾的成裝少兩件半以上", "item"], ["裝備不對", "主C 有兩件以上高手很少帶的裝", "gear"], ["抽牌", "四階段抽太少，四費沒二星", "noroll"], ["五階段", "前面沒問題，五階段才輸", "late"]]
    out = []
    for t, x, k in rows:
        v = [g["p"] for g, r in RG if k in r["why"]]; w = [g["p"] for g, r in RG if k not in r["why"]]
        if len(v) >= 5: out.append([t, x, len(v), sum(v) / len(v) - sum(w) / len(w), sum(p > 4 for p in v)])
    pk = [g["p"] for g, r in RG if "pick" in r["why"]]; rest = [g["p"] for g, r in RG if "pick" not in r["why"]]
    m = lambda q, s, i: f"{avg([g['r'][s][i] for g, r in RG if ('pick' in r['why']) == q and r.get('pick') and s in g['r'] and g['r'][s][i] is not None]):.0f}"
    cc = {}
    for g, r in RG:
        if "pick" in r["why"]: k = fam(g["c"].split("__")[0]); cc[k] = cc.get(k, 0) + 1
    same = [[t, m(True, s, i), m(False, s, i)] for t, s, i in (("3-2 血", "3-2", HP), ("3-2 錢", "3-2", GO), ("4-1 血", "4-1", HP), ("4-6 血", "4-6", HP))]
    return dict(same=same, cc=sorted(cc.items(), key=lambda x: -x[1])[:3], n=n, bad=len(bad), rows=[x[:3] + x[4:] for x in sorted(out, key=lambda x: -x[3])], pk=[len(pk), sum(p <= 4 for p in pk)], **{k: RV[k] for k in ("t1m", "t1h", "t3m", "t3h", "hold", "hm", "hh", "hn")}, pn=RV["n"], more=[[fam(c), a, b_] for c, a, b_ in RV["more"]], less=[[fam(c), a, b_] for c, a, b_ in RV["less"]])
# 有沒有進步：最近 40 場有逐回合的，跟再之前的比
def prog(F):
    a = vs("5-2", "F", [g for g in F if g in R84]); lo = [g for g in F if g in LO]
    return dict(n=len(F), two=round(a[0] - a[1], 1) if a[2] >= 8 else None, low=[sum(g["p"] <= 4 for g in lo), len(lo)], mid=round(avg([x[0] - x[1] for x in (vs(s, "W", F) for s in MID)]) * 100), hard=(lambda q: [round(avg([g["p"] for g in q]), 1), len(q)] if q else None)([g for g in F if g["c"] in ("s19pbe_encore_yuumi", "s19_monkey_kong")]))
def note(g):   # 最近幾場：看數字自動寫一句
    r = g.get("r") or {}
    if not r: return None
    x = lambda s, k: (r.get(s) or [None] * 12)[k]
    if g["p"] > 4:
        if base(g["c"]) in B["f84"] and x("5-1", FO) is not None and x("5-1", FO) <= 1: return ["b", f"5-1 四費二星只有 {x('5-1', FO)} 隻" if x("5-1", FO) else "5-1 一隻四費二星都沒有"]
        if (x("4-2", HP) or 0) >= 60: return ["b", f"4-2 還有 {x('4-2', HP)} 血，後面掉下來"]
        if 0 < (x("5-1", HP) or 0) <= 25: return ["b", f"5-1 只剩 {x('5-1', HP)} 血"]
        if x("4-1", HP) is not None and x("4-1", HP) < 45: return ["b", f"4-1 只剩 {x('4-1', HP)} 血"]
        return None
    if 0 < (x("5-1", HP) or 0) <= 25: return ["g", f"5-1 剩 {x('5-1', HP)} 血救回來"]
    if (x("4-2", HP) or 0) >= 75: return ["g", f"4-2 還有 {x('4-2', HP)} 血"]
    if (x("5-1", FO) or 0) >= 3: return ["g", f"5-1 就有 {x('5-1', FO)} 隻四費二星"]
    return None
srt = sorted(G, key=lambda g: g["ts"]); cnt = {}
R40 = [g for g in srt if g in R][-40:]   # 要改的 1：最近 40 場四費二星追上之後，輸贏有沒有跟上
R4 = [g for g in R40 if g in R84]; R4O = [g for g in R84 if g not in R4]   # 隻數和勝率都只算走四費的場
put("r52f", "5-2", "F", f1, R4); put("r53f", "5-3", "F", f1, R4); put("r52", "5-2", "W", pc, R4); put("r53", "5-3", "W", pc, R4); put("o53", "5-3", "W", pc, R4O)
D["r53n"] = str(vs("5-3", "W", R4)[2]); print("要改的 1（最近 40 場裡走四費的）：", {k: D[k] for k in ("r52f", "r52fb", "r53f", "r53fb", "r52", "r52b", "r53", "r53b", "r53n", "o53", "o53b", "w52", "w52b")})
for g in G: cnt[g["c"]] = cnt.get(g["c"], 0) + 1
NN = words()
def advt():   # 結論是手寫的（content.py 的 ADV），base.json 重算之後站不住就停
    R_ = {r["t"]: r for r in B["adv"]["rows"]}; c = {r[0]: r for _, g in B["adv"]["cmp"]["g"] for r in g}; v = lambda k, i: float(re.sub(r"[^\d.]", "", fill(c[k][i]))); bad = []
    for t in ("4-6 有兩隻以上的四費二星", "4-6 手上兩個以上四、五費的對子", "4-1 手上三張以上的四費", "4-2 上 8", "3-1 上 6", "5-1 把錢花光"): bad += [t] if R_[t]["k"] != "y" or R_[t]["adj"] > -.25 else []
    if R_["4-1 還有兩個以上散件沒合"]["adj"] < .25: bad.append("散件")
    for t in ("低費一星換到剩一隻以內", "4-2 場上七件以上的成裝", "5-2 已經 9 等", "4-5 把錢花光", "4-6 每回合偵查 6 秒以上", "2-3 就合出兩件裝", "4-2 選直接變強的增幅"): bad += [t] if R_[t]["k"] != "x" else []
    for k, f in (("2-1 就 4 等", lambda a, b: a < b - 8), ("4-1 就開抽", lambda a, b: a < b - 5), ("4-1 剩多少錢", lambda a, b: 7 < a - b < 16), ("三階段商店看到 1～3 費會買", lambda a, b: a > b + 5), ("3-7 備戰區放幾隻", lambda a, b: .8 < a - b < 2.3), ("4-6 手上幾個四、五費的對子", lambda a, b: a < b - .15), ("3-5 到 7 等", lambda a, b: abs(a - b) < 8), ("5-2 剩多少錢", lambda a, b: abs(a - b) < 6), ("4-2 選直接變強的", lambda a, b: a < b - 8), ("4-6 看別人幾秒", lambda a, b: a > b)):
        if not f(v(k, 1), v(k, 2)): bad.append("比較：" + k)
    if bad: err.extend("ADV 的文字要重寫：" + t for t in bad)
    return ADV
wd = [[s, 1 if a - b >= 5 else -1 if a - b <= -5 else 0] for s, a, b in wl]      # 每回合比高手會贏、差不多、會輸：只放結論
def dash(L):   # 連在一起的回合寫成 3-2 到 4-1
    o = []; ix = [q[0] for q in wd]
    for r in L:
        if o and ix.index(r) - ix.index(o[-1][-1]) == 1: o[-1].append(r)
        else: o.append([r])
    return "、".join(q[0] if len(q) == 1 else "、".join(q) if len(q) == 2 else f"{q[0]} 到 {q[-1]}" for q in o)
hero = dict(u=dash([r for r, k in wd if k > 0]), d=dash([r for r, k in wd if k < 0]))
def ctab(x):
    x = dict(x); g = x["b"] - x["a"]; x.update(t4=sum(q["p"] <= 4 for q in G if q["c"] == x["c"]), aw=AV(x["a"]), k=1 if g >= .25 else -1 if g <= -.25 else 0)
    for k in ("a", "b", "t"): x.pop(k)
    return x
def stw(P):   # 最近 40 場有沒有好一點
    a, b = P; o = {}; f = lambda x: "跟高手一樣" if abs(x) < .15 else ("比高手少" if x < 0 else "比高手多")
    if a["two"] is not None: o["two"] = [int(b["two"] is not None and f(b["two"]) != f(a["two"]) and a["two"] > b["two"]), f"5-2 的四費二星，最近 {a['n']} 場{f(a['two'])}" + (f"，之前{f(b['two'])}一點" if b["two"] is not None and f(b["two"]) != f(a["two"]) else "")]
    if a["low"][1]: o["low"] = [int(a["low"][0] / a["low"][1] > b["low"][0] / max(1, b["low"][1]) + .05), f"最近 {a['n']} 場碰到 {a['low'][1]} 次，救回 {a['low'][0]} 次"]
    if a["hard"]: o["hard"] = [int(bool(b["hard"]) and a["hard"][0] < b["hard"][0] - .3), f"最近 {a['n']} 場玩了 {a['hard'][1]} 次，平均{AV(a['hard'][0])}"]
    return o
comps = [x for x in (comp(c) for c, n in cnt.items() if c in CP and n >= 5) if x["b"]]
RK = {"GRANDMASTER I": "宗師", "MASTER I": "大師", "CHALLENGER I": "菁英"}; m = re.match(r"(.+?) (\d+) LP", J["rank"]); rk = f"{RK.get(m[1], m[1])} {m[2]} 分"
tier = lambda s: (sta.mean([g["p"] for g in s]), avg([g["p"] <= 4 for g in s]))
PEA = next((dict(say=x["say"], tr=x["tr"]) for x in [json.loads((S/"pros.json").read_text()).get("ea", {}).get("p", {}).get("choko")] if x), None)      # 先跑 tools/prohub/build.py
PG = [prog([g for g in srt if g in R][-40:]), prog([g for g in srt if g in R][:-40])]
def lack():   # 「陣容收到五套」的場數每天重算
    import datetime as _d
    t0 = _d.datetime.fromisoformat(SINCE + "T00:00:00+08:00").timestamp()*1000; X = [g for g in J["games"] if g["ts"] >= t0]; f = lambda g: (g["c"] or "").split("__")[0]
    def one(L): return [[c, t, sum(f(g) == c.split("__")[0] for g in X), sum(f(g) == c.split("__")[0] and g["p"] <= 4 for g in X)] for c, t in L]
    s = lambda L, p: sum(f(g) in {c.split("__")[0] for c, _ in L} and p(g) for g in X); q = dict(SINCE=f"{int(SINCE[5:7])}/{int(SINCE[8:])}", n=len(X), gn=s(GOOD, lambda g: 1), g4=s(GOOD, lambda g: g["p"] <= 4), g7=s(GOOD, lambda g: g["p"] >= 7), bn=s(BAD, lambda g: 1), b4=s(BAD, lambda g: g["p"] <= 4), b7=s(BAD, lambda g: g["p"] >= 7))
    pick = {c.split("__")[0] for c, _ in GOOD + BAD}; mid = "s19_true_damage_special_casout_375"; R_ = [g for g in X if f(g) not in pick | {mid, "s19pbe_renegade_graves"}]; q.update(mn=sum(f(g) == mid for g in X), m4=sum(f(g) == mid and g["p"] <= 4 for g in X), rn=len(R_), r4=sum(g["p"] <= 4 for g in R_))
    if q["g4"]/q["gn"] < q["b4"]/q["bn"] + .1: print("⚠ 「陣容收到五套」兩邊拉不開了，lack.py 的 GOOD／BAD 要重挑", q)
    o = []
    for m in LACK["me"]:
        m = dict(m); m["x"], m["why"] = (m[k].format(**q) if "{" in m[k] else m[k] for k in ("x", "why"))
        if m.get("good"): m["good"], m["bad"] = one(m["good"]), one(m["bad"]); print("陣容", q, m["good"], m["bad"])
        o.append(m)
    return dict(LACK, me=o)
out = dict(lack=lack(), at=J["at"], rank=rk, n=len(G), nr=len(R), t4=sum(g["p"] <= 4 for g in G), first=sum(g["p"] == 1 for g in G), base=dict(v=B["v"], n=B["games"]),
  last20=[dict(p=g["p"], c=g["c"] if g["c"] in CP else None, d=tw(g["ts"]).strftime("%-m/%-d"), v=yt(g)) for g in srt[-20:]], wl=wd, hero=hero, ask=ASK, adv=advt(), na_=len(GA),
  rv=rsum(), er=erate(), ea=PEA, rvg=[dict(rgame(g, r), ea=early(g)) for g, r in sorted(RG, key=lambda x: -x[0]["ts"])[:15]],
  strong=[item(x, 0) for x in STRONG], weak=[item(x, 1) for x in WEAK], watch=says(WATCH), prog=stw(PG), comps=[ctab(x) for x in sorted(comps, key=lambda x: x["a"] - x["b"])],
  recent=[dict(p=g["p"], c=g["c"] if g["c"] in CP else None, d=tw(g["ts"]).strftime("%-m/%-d"), v=yt(g), n=note(g), a=aul(g), h=(g.get("r") or {}).get("5-1", [None] * 12)[HP]) for g in srt[::-1][:12]])
if err: print("停：\n" + "\n".join(dict.fromkeys(err))); sys.exit(1)
(S / "coach.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
print(f"{rk}，{len(G)} 場平均 {tier(G)[0]:.2f}，近 20 場 {avg([g['p'] for g in srt[-20:]]):.2f}；3-2 到 4-1 比高手 {int(D['mid_w']) - int(D['mid_b']):+d}%；5-2 四費二星 {D['f52']}／{D['f52b']}；殘血前四 {D['low_t']}%／{D['lowb_t']}%；最近 40 場 {PG[0]}")
if "-v" in sys.argv: print(json.dumps(D, ensure_ascii=False, indent=0)); print(wl); print(two); print(json.dumps(PG, ensure_ascii=False)); print([(nm(x["c"]), x["n"], x["a"], x["b"]) for x in comps]); print(out["recent"])
