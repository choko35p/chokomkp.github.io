"""一到三階段怎麼打（站主 2026-12-31 01:21～01:25：「一二階段前面都是很重要的…選增幅啊節奏啊連勝連敗啊拉等級」「他們開了什麼羈絆，你要去看」「什麼時候吃了多少利息…會不會虧利息抓對子…不止分析我，你要分析其他人」）
數字在 early.json（計算程式在私人備份 early/）。m＝[他, 其他高手打同類陣容, 幾場]。文字照數字產生，差得不夠多就不寫；只寫看得到的事，不猜原因"""
import json, pathlib
H = pathlib.Path(__file__).resolve().parent; J = json.loads((H/"early.json").read_text()); SD = J["sd"]
pc = lambda v: f"{round(v*100)}%"; f1 = lambda v: f"{v:.1f}"; YN = {"升等": "買經驗升等", "重抽": "重抽", "買牌": "買牌"}
MIN = dict(g14=2, b14=1, l21=.15, n21=.4, u22=.15, u25=.15, u32=.12, u35=.15, n2=.35, n3=.45, i2=1.2, i3=1.8, x2=.07, x3=.08, w2=.09, w3=.09, b2=.6, b3=.6)
def z(P, k):
    q = P["m"].get(k)
    if not q or q[1] is None or not SD.get(k) or q[2] < 8 or abs(q[0]-q[1]) < MIN[k]: return 0
    return (q[0]-q[1])/(max(SD[k], .15)*(1/q[2]+1/300)**.5)
CUT = lambda P: 2.5 if P.get("wide", P["n"]) >= 40 else 2.8      # Fable 12/31：隨機抽 10 場當假高手，2.3 會有 37% 被誤寫，2.8 剩 8%
def diffs(P, TZ, he="別人", all_=True):
    """差在哪，照回合先後排。只寫「跟主流哪裡不一樣」那段（strat.json 的 df）沒講的：一階段、花不花利息、羈絆。
    站主 12/31 02:06「不要給我幾趴、不能給我小數點」→ 用講的，門檻照舊"""
    m, o = P["m"], []; c = CUT(P); y, yd = P["y"]
    def a(i, k, t):
        if abs(z(P, k)) > c: o.append((i, k, t(m[k][0] > m[k][1])))
    a(1, "b14", lambda u: "一階段板凳留得比別人多" if u else "一階段板凳留得比別人少")
    a(1, "l21", lambda u: "2-1 比別人常買經驗上 4 等" if u else "2-1 很少買經驗上 4 等")
    a(1, "n21", lambda u: "2-1 場上開的羈絆比別人多" if u else "2-1 場上開的羈絆比別人少")
    a(3, "n2", lambda u: "二階段場上開的羈絆比別人多" if u else "二階段場上開的羈絆比別人少")
    a(6, "x3", lambda u: "三階段捨得花利息" + (f"，多半是拿去{YN[max(yd, key=yd.get)]}" if yd else "") if u else "三階段很少花到掉利息，寧可先存著")
    a(6, "n3", lambda u: "三階段場上開的羈絆比別人多" if u else "三階段場上開的羈絆比別人少")
    for i, k, s in ((3.5, "t2", "二階段"), (6.5, "t3", "三階段")):
        n, L = P[k]; q = []
        for t, v, b in L:
            b_ = max(b, .04)
            if n >= 8 and v >= 5 and t in TZ and v/n-b > .3 and (v/n-b)/((b_*(1-b_)/n)**.5) > 3.6: q.append((v/n-b, TZ[t]))
        if q: o.append((i, k, f"{s}比別人愛開" + "、".join(x for _, x in sorted(q, reverse=True)[:2])))
    o.sort(key=lambda t: t[0]); return [t for _, _, t in o]
UQ = {t["key"] for t in json.loads((H.parents[1]/"site/data/s19/site-data.json").read_text())["gamedata"]["traits"] if min(t["breakpoints"] or [1]) == 1}
N10 = "零一兩三四五六七八九十"
cnt = lambda v: "幾乎每一次" if v >= .95 else f"十次大約{N10[max(1, round(v*10))]}次"
def tell(P, TZ):
    """前三階段在做什麼（站主：「什麼時候吃了多少利息」「會不會虧利息抓對子」「開了什麼羈絆」）。只放整數和講的"""
    m, r = P["m"], {x[0]: x for x in P["r"]}; g = lambda k: m[k][0] if k in m else None; o = []; few = P["n"] < 8
    top = lambda k, a=.25: [TZ[t] for t, v, b in [q for q in P[k][1] if q[0] not in UQ][:4] if t in TZ and v/max(1, P[k][0]) >= a and v >= 2] if P[k][0] >= 3 else []
    a, b = top("t2"), top("t3")
    if a or b: o.append(["前期開什麼羈絆", "".join([f"二階段最常開{'、'.join(a)}。" if a else "二階段沒有固定開哪個，看手上有什麼。", f"三階段最常開{'、'.join(b)}。" if b else "三階段沒有固定開哪個。"]), P["t2"][0]])
    if few: return o
    q = [f"1-4 板凳大約留{N10[round(g('b14'))]}隻" if g("b14") is not None else "", f"剩{'不到一塊' if g('g14') < .5 else '一塊' if g('g14') < 1.5 else N10[min(10, round(g('g14')))] + '塊'}進 2-1" if g("g14") is not None else ""]
    l = g("l21"); q = "，".join(t for t in q if t)
    if q: o.append(["一階段", q + "。" + ("" if l is None else "2-1 幾乎不買經驗，2-3 自己到 4 等。" if l < .08 else "2-1 多半花 4 塊先上 4 等。" if l > .55 else "2-1 有時候花 4 塊先上 4 等，大多不買，2-3 自己到 4 等。" if l < .4 else "2-1 買不買經驗，兩種差不多。"), P["n"]])
    if g("i2") is not None and g("i3") is not None and g("x3") is not None:
        y, yd = P["y"]; w = sorted(yd.items(), key=lambda t: -t[1]); k = g("x3") * 5
        e = "三階段幾乎不會花到掉利息" if k < .4 else f"三階段五個回合，大約有{'一' if k < 1.5 else '兩' if k < 2.5 else '三' if k < 3.5 else '四'}個回合會花到掉利息"
        o.append(["吃多少利息", f"二階段打完大約吃到 {round(g('i2'))} 塊，三階段再吃 {round(g('i3'))} 塊。{e}" + (f"，多半是拿去{YN[w[0][0]]}" if y >= 8 and w[0][1]/y >= .5 and k >= .4 else "") + "。", P["n"]])
    h = P.get("shop")
    if h and h["對子"][0] >= 20:
        t = f"商店看到第二張，{cnt(h['對子'][1])}會買。"
        if h["對子虧"][0] >= 8: d = h["對子虧"][1] - h["對子"][1]; t += "會少吃利息也照買。" if d > -.12 else f"會少吃利息的時候就比較忍得住，{cnt(h['對子虧'][1])}才買。"
        if h["二星虧"][0] >= 4 and h["二星虧"][1] >= .85: t += "買了就能升二星的，少吃利息也會買。"
        o.append(["虧利息抓不抓對子", t, P["n"]])
    return o
R_ = ["2-1", "2-2", "2-3", "2-5", "2-6", "3-1", "3-2", "3-3", "3-5", "3-6", "4-1"]
def story(g, TZ, UQ):
    """一場的前三階段寫成幾句話：輸贏怎麼來、幾時升等花多少、少吃利息換到什麼、羈絆怎麼換。只照讀到的寫"""
    w, x, G, G0, L, T = g["w"], g["x"], g["g"], g["g0"], g["lv"], g["t"]; o = []; a = w[:5]
    nm = lambda L_: [TZ[t] for t, n in L_ if t in TZ and t not in UQ]; e = nm(next((T[i] for i in (1, 2, 0) if T[i]), [])); m = nm(next((T[i] for i in (7, 8, 6) if len(T) > i and T[i]), []))
    if e: o.append(f"開局場上是{'、'.join(e[:3])}")
    if "-" not in a:
        n = a.count("W"); o.append({5: "二階段全贏", 0: "二階段全輸"}.get(n, f"二階段 {n} 勝 {5-n} 敗") + (f"，2-6 剩 {G[4]} 金" if G[4] is not None else ""))
    up = [(R_[i], L[i], (G0[i] - G[i]) if G0[i] is not None and G[i] is not None else 0, x[i]) for i in range(11) if L[i] and L[i] >= (4 if i == 0 else 5) and (i == 0 or (L[i-1] and L[i] > L[i-1]))]
    if up: o.append("、".join(f"{r} 上 {l}" for r, l, _, _ in up if l <= 7))
    big = [u for u in up if u[2] >= 15 and u[1] >= 6]; no = set()
    if big: r, l, c, k = max(big, key=lambda u: u[2]); no.add(r); o.append(f"{r} 上 {l} 那回合花 {c} 金" + (f"，少吃 {k} 塊利息" if k else ""))
    ex = [(R_[i], x[i], g["y"][i]) for i in range(10) if x[i] and g["y"][i] != "升" and R_[i] not in no]
    if ex: o.append("、".join(r for r, _, _ in ex[:3]) + f" 為了{'重抽' if all(y == '重' for *_, y in ex) else '買牌'}少吃 {sum(k for _, k, _ in ex[:3])} 塊利息")
    if e and m: q = [t for t in m if t not in e]; o.append(f"三階段{'換成' if not set(e[:2]) & set(m) else '再加'}{'、'.join(q[:3])}" if q else "三階段一樣是這幾個羈絆")
    return "。".join(o) + "。" if o else ""
def widen(i, P):
    """逐回合紀錄的六位：輸贏、剩幾金、等級、板凳在 sheet.json 已經有更多場，用場數多的那份；羈絆、少吃利息只有 early.json 有"""
    q = S2["p"].get(i)
    if not q or q["src"] != "rec" or P["src"] != "rec" or q["n"] <= P["n"] * 1.2: return P
    P = dict(P, m=dict(P["m"]), r=[list(x) for x in P["r"]], wide=q["n"], op=q["op"])
    for k in ("u22", "u25", "u32", "u35", "i2", "i3", "w2", "w3"):
        if q["m"].get(k) is not None and k in P["m"]: P["m"][k] = [q["m"][k], P["m"][k][1], q["n"]]
    for x in P["r"]:
        for j, c in ((1, "w"), (3, "g"), (5, "l"), (7, "b")):
            if q["m"].get(c + x[0]) is not None: x[j] = q["m"][c + x[0]]
        if x[2] is not None and x[3] is not None: x[2] = max(x[2], x[3])
    for t, a in (("b2", ("2-2", "2-3", "2-5", "2-6")), ("b3", ("3-1", "3-2", "3-3", "3-5", "3-6"))):
        v = [q["m"].get("b" + z_) for z_ in a]
        if all(z_ is not None for z_ in v) and t in P["m"]: P["m"][t] = [sum(v)/len(v), P["m"][t][1], q["n"]]
    return P
S2 = json.loads((H/"sheet.json").read_text())
def sheets(TZ):
    o = {}; J["p"] = {i: widen(i, P) for i, P in J["p"].items()}
    for i, P in J["p"].items():
        o[i] = dict(n=P["n"], src=P["src"], say=tell(P, TZ), tr=[[t for t, v, b in P[k][1] if t not in UQ and t in TZ and v/max(1, P[k][0]) >= .25 and v >= 2][:4] if P[k][0] >= 3 else [] for k in ("t2", "t3")], **({"d": d} if P["n"] >= 8 and (d := diffs(P, TZ)) else {}))
    for L in J["g"].values():
        for g in L: g["s"] = story(g, TZ, UQ)
    return dict(p=o, g=J["g"])
if __name__ == "__main__":
    SDT = {t["key"]: t["zh"] for t in json.loads((H.parents[1]/"site/data/s19/site-data.json").read_text())["gamedata"]["traits"]}
    for i, x in sheets(SDT)["p"].items(): print(i, x["n"], x.get("d")); [print("   ", *q) for q in x["say"]]
