#!/usr/bin/env python3
"""巧克力復盤：games.json（自己的場）＋ base.json（高手平均）＋ content.py（文字、RP）→ site/data/s19/coach.json。
數字全部這裡算；RP 對不到 rp.json、陣容或棋子名對不到就停。"""
import json, sys, pathlib, datetime as dt, statistics as sta, re
H = pathlib.Path(__file__).parent; S = H.parents[1] / "site/data/s19"; sys.path.insert(0, str(H))
from content import ASK, STRONG, RPS
from how import HOW, LOSS
import climb as CB   # 為什麼上不去分（站主 1/1 02:38）
from lack import LACK, SEE, TW   # 跟選手差在哪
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
    if not g.get("t0"): return None
    ks = list(g.get("r") or {}); sec = g["t0"] / 1000 - 65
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
    D.update(mid_wx=HF(N["mid_w"] / 20), mid_bx=HF(N["mid_b"] / 20), sc_x=it(N["sc"]), scb_x=it(N["scb"]), em_4=str(sum(g["p"] <= 4 for g, _ in E_)), em_ax=AV(N["em_a"]), em_bx=AV(N["em_b"]), em_topx="、".join(nm(x["c"]) for x in q) + "，平均" + (f"都在{aw.pop()}" if len(aw) == 1 else "、".join(AV(x["a"]) for x in q)))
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
def item(x):
    for u in x["heads"]:
        if u not in CH: err.append(f"沒有這隻：{u}")
    return dict(id=x["id"], heads=x["heads"], t=x["t"], ev=fill(x["ev"]), how=says(x["how"]), own=[own(d, s) for d, s in x["own"]], ask=x["ask"])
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
srt = sorted(G, key=lambda g: g["ts"]); cnt = {}
for g in G: cnt[g["c"]] = cnt.get(g["c"], 0) + 1
NN = words()
def ctab(x):
    x = dict(x); g = x["b"] - x["a"]; x.update(t4=sum(q["p"] <= 4 for q in G if q["c"] == x["c"]), aw=AV(x["a"]), k=1 if g >= .25 else -1 if g <= -.25 else 0)
    for k in ("a", "b", "t"): x.pop(k)
    return x
comps = [x for x in (comp(c) for c, n in cnt.items() if c in CP and n >= 5) if x["b"]]
RK = {"GRANDMASTER I": "宗師", "MASTER I": "大師", "CHALLENGER I": "菁英"}; m = re.match(r"(.+?) (\d+) LP", J["rank"]); rk = f"{RK.get(m[1], m[1])} {m[2]} 分"
tier = lambda s: (sta.mean([g["p"] for g in s]), avg([g["p"] <= 4 for g in s]))
TP = json.loads((H / "tempo.json").read_text()); TBF = {"s19pbe_choreo_ahri_nidalee": ("爵士狸貓", "s19pbe_choreo_ahri_nidalee__ahri__fx_omx5t6opu"), "s19pbe_renegade_graves": ("KDA姬亞娜", "s19pbe_renegade_graves__qiyana"), "s19_full_rock_music_idol": ("葛汎、射手汎", "s19_full_rock_music_idol__fx_omx5wfkwc")}
GP = json.loads((H / "gap.json").read_text()); PN = {x["id"]: x["n"] for x in json.loads((S / "pros.json").read_text())["p"]}; PG = json.loads((S / "prostr-g.json").read_text())["v"]
KD = {"錢": "給錢", "裝": "給裝備", "棋": "給棋子", "徽": "給徽章", "戰": "直接變強"}
def ktb(k):   # 增幅和裝備分開看（站主 12/31 19:12）：[小標, 欄名, [[狀況, 選手幾次, 做幾次, 巧克力幾次, 做幾次]]]
    g = GP[k]; it = {"a": ("帶三件以上", "兩件以下"), "b": ("主力帶滿三件", "還沒帶滿")}[k]
    if k == "a" and not (g["it"][0][2] / g["it"][0][1] > g["it"][1][2] / g["it"][1][1] and g["it"][0][6] / g["it"][0][5] > g["it"][1][6] / g["it"][1][5]): err.append("lack.py：2-1 帶三件以上比較常買，今天的數字不成立了")
    return [["場上的裝備", [[t, r[1] + r[5], r[2] + r[6], r[3], r[4]] for t, r in zip(it, g["it"])]], ["2-1 拿的增幅", [[KD[r[0]], *r[1:]] for r in sorted(g["au"], key=lambda r: -r[1])]]]
def lack():   # 站主 12/31 15:55：「去分析高手們會怎麼做，然後我跟他們的差別，而不是用數據看結果」；數字都從 gap.json 帶
    a, b, m = GP["a"], GP["b"], GP["same"]; q = {}
    for k, x, y in (("a", "me", "me"), ("a", "pro", "pro"), ("b", "me", "me"), ("b", "pro", "pro")): v = GP[k][x]; q.update({f"{k}_{y}_n": v[0], f"{k}_{y}_y": v[1], f"{k}_{y}_h": v[2] if len(v) > 2 else 0})
    for k, t in (("s25", "2-5 上 5"), ("s32", "3-2 上 6"), ("s42", "4-2 上 8"), ("s51", "5-1 上 9")): q.update({k + "_n": m[t][0], k + "_y": m[t][1], k + "_e": m[t][2]})
    q["a_i_n"] = a["it"][0][3]; m_ = next(r for r in b["au"] if r[0] == "錢"); q.update(b_m_n=m_[1], b_m_y=m_[2])
    for k in "ab":      # 文字寫「選手一半、巧克力四次一次」，數字跑掉就停
        P_, M_ = GP[k]["pro"], GP[k]["me"]
        if not (.42 < P_[1] / P_[0] < .6 and .17 < M_[1] / M_[0] < .33): err.append(f"lack.py 的 {k}：選手一半、巧克力四次一次，今天的數字不成立了")
    i_ = a["it"][1]
    if not (i_[2] / i_[1] - i_[4] / i_[3] > .15 and i_[6] / i_[5] - i_[4] / i_[3] > .15): err.append("lack.py：裝備兩件以下差最多，今天的數字不成立了")
    for k in "ab":      # 兩份資料都還看得到差別才放；拉不開就停下來重看
        r = lambda x: GP[k][x][1] / GP[k][x][0]
        if not (r("me") + .1 < r("pro") and r("me") + .1 < r("top")): err.append(f"lack.py 的 {k} 這件已經看不出差別，要重寫")
    f = lambda t: t.format(**q); o = []
    for x in LACK["me"]:
        k = x["k"]; st = {"a": "2-1", "b": "3-1"}[k]; my = []
        MYT = dict(GP["my"][k])
        for g in srt[::-1]:
            t = MYT.get(g["o"] + str(g["ts"] // 60000))
            if t and len(my) < 4 and g["c"] in CP and yt(g, st): my.append([tw(g["ts"]).strftime("%-m/%-d"), g["p"], g["c"], t, yt(g, st)])
        se = []
        for i_, v, c, p_, sec, t in SEE[k]:
            y = [z for z in PG.get(v, []) if z[0] <= sec < z[0] + 2400]; y = max(y, key=lambda z: z[0]) if y else None
            if not y or y[1] != p_ or y[2] != c: err.append(f"lack.py 的影片對不上：{i_} {v} {c} {p_}")
            se.append([i_, PN[i_], c, p_, f"{TW}{v}?t={sec}s", t])
        o.append(dict(k=k, t=x["t"], when=x["when"], st=st, pro=[x["pro"][0], f(x["pro"][1])], me=[x["me"][0], f(x["me"][1])], do=x["do"], sum=[f(t) for t in x["sum"]], tb=ktb(k), who=[[PN[i_], y, n, i_] for i_, y, n in GP[k]["who"]], see=se, my=my))
    return dict(me=o, same=[[t, f(v)] for t, v in LACK["same"]], why=LACK["why"], note=LACK["note"])
# 每一場對那套陣容的節奏（站主 12/31 13:04：「你不能只看血量，你要去分析每個陣容的節奏跟那個時候該多少血該做到怎麼樣的提升」）：tempo.json 由私人的 tempo_day.py 產生
hpr = lambda c, s: next((f"{r[2]}～{r[3]}" for r in TP["tb"].get(c, {}).get("r", []) if r[0] == s), None) or err.append(f"節奏表沒有 {c} {s}") or ""
def pv(o):   # 文字裡的 {hp:陣容:回合}、{hold}
    if isinstance(o, str): return re.sub(r"\{hp:([^:}]+):([^}]+)\}", lambda m: hpr(m[1], m[2]), o).replace("{a_h}", str(GP["a"]["me"][2]))
    if isinstance(o, (list, tuple)): return [pv(x) for x in o]
    return {k: pv(v) for k, v in o.items()} if isinstance(o, dict) else o
def look(g, r):   # 都做了還是輸的：紀錄看得到、可以去錄影確認的事
    L = dict((t, x) for t, x in why(r, g)) if r else {}; return [L[k] for k in ("裝備不對", "同行") if k in L]
def game(g):
    n = g["o"] + str(g["ts"] // 60000); x = TP["g"].get(n); r = RJ.get(n)
    if not x: return None
    o = dict(d=tw(g["ts"]).strftime("%-m/%-d %H:%M"), p=g["p"], c=g["c"] if g["c"] in CP else None, v=yt(g), a=aul(g), k=x["k"], h=x["h"], df=[t for _, t in GP["g"].get(n, [])], nc=GP["n"].get(n, 0), no=x["no"], good=x["good"], look=look(g, r) if g["p"] > 4 else [], r=x["r"])
    if o["k"] == "ok" and "開始慢" in o["h"]: o["k"] = "back"
    if o["k"] == "luck": o["no"] = o["no"] + o["look"]; o["look"] = []      # 有人搶同一張，跟牌沒來放一起
    e = early(g); return dict(o, z=dict({k: v for k, v in rgame(g, r).items() if k in ("pick", "hold")} if r else {}, ea=e)) if r or e else o
def tempo():   # 節奏表：[id, 名字, 代表, 主要的牌, 每回合]
    o = []
    for c, t in TP["tb"].items():
        if not t["k"]: continue
        n, i = TBF.get(c) or (nm(c), c); o.append(dict(k=c, n=n, i=i, u=t["k"], r=t["r"], rr=t["rr"]))
    use = {}
    for g in G: use[base(g["c"])] = use.get(base(g["c"]), 0) + 1
    return sorted(o, key=lambda x: -use.get(x["k"], 0))
GM = [x for x in (game(g) for g in srt[::-1][:20]) if x][:15]
def climb():   # 數字在 climb.json；文字寫死的說法，數字不成立就停
    N_ = json.loads((H / "climb.json").read_text()); t10 = lambda v: str(int(v * 10 + .5)); rt = lambda v: v[0] / v[1]; B_, L_, G_ = N_["bench"], N_["lv"], N_["gold"]
    hb = lambda v: (lambda a: {.0: str(int(a)), .5: f"{int(a)}、{int(a) + 1}"}[a - int(a)])(int(v * 2 + .5) / 2)      # 4.4 隻 → 4、5 隻
    fit = {"me": .45, "pro": .57}      # 3-2 照手牌走最合的那套（1/1 用 coach/rv 的模型算：巧克力 141 場 64 場、選手 162 場 92 場）
    W_ = N_["swapw"]; v = dict(we1=W_["e1"][1], wy1=W_["e1"][0], wl1=W_["l1"][1], wz1=W_["l1"][0], rl0=N_["room"]["lo"][0], rh0=N_["room"]["hi"][0], qn=N_["qiyana"]["me"][1] - N_["qiyana"]["me"][0], rome=round(N_["roll"]["me"]), ropro=round(N_["roll"]["pro"]), hpme=round(N_["hp41"]["me"]), hppro=round(N_["hp41"]["pro"]))
    O_, R1, M2, E1, P9 = N_["own"], N_["swapr"], N_["miss2"], N_["one"]["me"], N_["passive"]; WT, PR = N_["wait"], N_["pair"]; O_ = dict(O_, ok=N_["rnd"]["ok"], late=N_["rnd"]["late"], buy=[PR["bstar"], PR["bcame"]], skip=[PR["star"], PR["came"]])
    v.update(ws=WT["same"], wl=WT["late"], us=PR["skip"], uc=PR["came"], uz=PR["star"], bc=PR["bcame"], bz=PR["bstar"], ln=O_["keep"]["n"] + O_["fall"]["n"], kn=O_["keep"]["n"], fn=O_["fall"]["n"], kw=round(O_["keep"]["w4"]), kh=O_["keep"]["hp"], fh=O_["fall"]["hp"], sa=R1["me"]["n"][0], sb=R1["me"]["n"][1], pa=R1["pro"]["n"][0], pb=R1["pro"]["n"][1], sw=R1["me"]["wait"],
             ms=M2["me"]["skip"][0], mb=N_["second"]["me"][1], qs=M2["pro"]["skip"][0], qb=N_["second"]["pro"][1], mr=M2["me"]["rich"], mp=M2["me"]["skip"][0] - M2["me"]["rich"], mc=M2["me"]["came"], mz=M2["me"]["star"], hw=E1["hi"][0], hn=E1["hi"][1], ew=E1["lo"][0], en=E1["lo"][1],
             xa=N_["xp9"][0], xb=N_["xp9"][1], ga=P9["me"][0], gb=P9["me"][1], oa=P9["oth"][0], ob=P9["oth"][1])
    for w in ("me", "pro"):
        v.update({f"f1{w}": t10(fit[w]), f"n21{w}": hb(B_["n21"][w]), f"n26{w}": hb(B_["n26"][w]), f"n35{w}": hb(B_["n35"][w]), f"g10{w}": t10(G_["g10_21"][w]), f"g50{w}": t10(G_["g50_31"][w]), f"lo{w}": t10(G_["lost31"][w]),
                  f"l5{w}": t10(L_["2-5_5"][w]), f"l6{w}": t10(L_["3-2_6"][w]), f"l8{w}": t10(L_["4-2_8"][w]), f"l9{w}": t10(L_["5-1_9"][w])})
    ck = lambda ok, t: ok or err.append("climb.py：" + t + "，今天的數字不成立了")
    ck(all(rt(N_["swap"]["me"]) > 1.6 * rt(N_["swap"][w]) for w in ("pro", "top")), "換裝比選手和大師以上慢"); ck(all(rt(N_["second"]["me"]) + .08 < rt(N_["second"][w]) for w in ("pro", "top")), "第二張買得比較少")
    ck(N_["line"]["me"][2] < N_["line"]["pro"][2] - .15 and N_["line"]["me"][-1] > N_["line"]["pro"][-1] + .1, "4-1 領先、最後落後"); ck(rt(O_["ok"]) > rt(O_["late"]) + .08, "裝還在低費那幾回合比較常輸"); ck(rt(O_["buy"]) > rt(O_["skip"]) + .4, "第二張沒買的影響"); LD = N_["lead"]; ck([round(10 * LD[w][a] / LD[w][c]) for w in ("me", "pro") for a, c in ((2, 1), (4, 3))] == [7, 4, 8, 5], "領先守住、落後爬回的場數"); ck(rt(P9["oth"]) > rt(P9["me"]) and N_["hold3"]["me"]["miss"] < 1 and N_["hold3"]["me"]["gold"] >= N_["hold3"]["pro"]["gold"] and rt(N_["xp9"]) > .7, "查過不用改的那幾項"); ck(rt(N_["qiyana"]["me"]) + .3 < min(rt(N_["qiyana"]["pro"]), rt(N_["qiyana"]["top"])), "姬亞娜比較少走")
    by = {g["o"] + str(g["ts"] // 60000): g for g in G}; f = lambda t: t.format(**v)
    def own(k, st):
        g = by.get(k) or err.append(f"climb.py 找不到這場：{k}")
        return dict(d=tw(g["ts"]).strftime("%-m/%-d"), p=g["p"], c=g["c"] if g["c"] in CP else None, v=yt(g, st)) if g else {}
    def fx(x):
        o = dict(k=x["k"], t=x["t"], lv=x["lv"], i=x["if_"], a=x["then"], ask=x["ask"], w=[f(x[k]) for k in ("what", "cause", "impact")], no=x["no"])
        o["own"] = dict(h=x["own"]["h"], u=x["own"].get("u", "場"), r=[[t, *O_[k]] for t, k in x["own"]["r"]])
        if x.get("cmp"):
            c = x["cmp"]; a, b = c["a"], c["b"]; m = own(a["g"], a["st"]); m["p"] == a["p"] or err.append("climb.py 對照的名次不對")
            o["cmp"] = dict(h=c["h"], n=c["n"], a=dict(m, n=a["n"], st=a["st"], r=a["rows"]), b=dict(n=b["n"], p=b["p"], c=b["c"], st=b["st"], v=f"{TW}{b['v']}?t={b['s']}s", r=b["rows"]))
        if x.get("shop"): s_ = x["shop"]; o["shop"] = dict(h=s_["h"], sh=s_["sh"], hit=s_["hit"], on=s_["on"], n=s_["n"])
        o["ex"] = [dict(own(g, vs), ok=k == "o", t=t, st=vs) for k, g, _, t, vs in x["ex"]]
        o["see"] = [dict(n=PN[i], id=i, v=f"{TW}{vd}?t={sec}s", c=c, p=p, t=t, st=st) for i, vd, sec, c, p, t, st in x["see"]]
        return o
    SP, PL = N_["split"], N_["place"]; mn, md = (sum(x[i] for x in SP["me"]) for i in (1, 2)); ck(md / mn > SP["peer"][2] / SP["peer"][1] and mn > SP["peer"][1], "兩個帳號加起來沒有比較慢"); ck([round(10 * PL[w][i] / PL[w][0]) for i in (1, 2) for w in ("me", "pro")] == [3, 3, 3, 2], "前二名一樣多、六七名多一場")
    AU = N_["aug42"]; ck([round(10 * rt(AU[k])) for k in ("war", "oth")] == [1, 3] and AU["vod"][1] > .8 * AU["vod"][0], "4-2 戰力增幅")
    RV, PE = AU["rival"], AU["pre"]; ck(all(rt(RV[w]["no"]["war"]) < rt(RV[w]["no"]["oth"]) for w in RV) and abs(PE["hp"][0] - PE["hp"][1]) <= 3 and abs(PE["gold"][0] - PE["gold"][1]) <= 5 and abs(PE["item"][0] - PE["item"][1]) < 1 and max(PE["hp"][2:]) < PE["hp"][0] and max(PE["gold"][2:]) < PE["gold"][0] and abs(rt(AU["pro"]["war"]) - rt(AU["pro"]["oth"])) < .05, "4-2 選之前的狀況"); D3 = N_["lp"]["d30"]; ck(D3["main"][0] >= D3["s17"][0] - 30 and D3["main"][1] > D3["s18"][1] > D3["s17"][1] and [x for x, _ in D3["gm"].values()] == [17, 12, 17], "三季照日子比")
    exv = [dict(own(k, "4-2"), pick=a, left=b, v=u) for k, a, b, u in CB.WHY["ex"]]
    return dict(why=dict(CB.WHY, ex=exv), aug42=AU, split=SP, place=PL, lp=N_["lp"], lead=N_["lead"], fix=[fx(x) for x in CB.FIX], quiz=CB.QUIZ, card=CB.CARD, same=[[f(t) if isinstance(t, str) else t for t in r] for r in CB.SAME], note=CB.NOTE, how=CB.HOWN)
LK = lack()
out = dict(climb=climb(), lack=LK, at=J["at"], rank=rk, n=len(G), t4=sum(g["p"] <= 4 for g in G), first=sum(g["p"] == 1 for g in G),
  last20=[dict(p=g["p"], c=g["c"] if g["c"] in CP else None, d=tw(g["ts"]).strftime("%-m/%-d"), v=yt(g)) for g in srt[-20:]], ask=ASK, gm=GM, how=dict(pv(HOW), loss=LOSS), tb=tempo(),
  rps=[dict(id=x["id"], t=x["t"], rp=[rp(dict(r, id=x["id"] + str(i))) for i, r in enumerate(x["rp"])]) for x in RPS],
  strong=[item(x) for x in STRONG], comps=[ctab(x) for x in sorted(comps, key=lambda x: x["a"] - x["b"])])
if err: print("停：\n" + "\n".join(dict.fromkeys(err))); sys.exit(1)
(S / "coach.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")))
KN = {"back": "中間慢，後來接回來", "luck": "牌沒來", "early": "前面掉太多血", "lost": "都做了還是輸", "ok": "沒看到要改的", "na": "沒有節奏表"}
print(f"{rk}，{len(G)} 場平均 {tier(G)[0]:.2f}，近 20 場 {avg([g['p'] for g in srt[-20:]]):.2f}")
print("⚠ 還沒有節奏判斷的場：", [tw(g["ts"]).strftime("%m/%d %H:%M") for g in srt[-15:] if g["o"] + str(g["ts"] // 60000) not in TP["g"]])
for x in GM: print(x["d"], nm(x["c"]) if x["c"] else "", x["p"], KN[x["k"]], x["h"], x["df"], x["nc"], x["no"], x["look"])
