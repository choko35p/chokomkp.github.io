"""巧克力每一場的前期（一到三階段）→ 文字。站主 2026-12-31：「一階段的分析還是太少…四階段之後不怎麼重要的東西你不用分析那麼多，前面多一點，這樣差距才出得來」
資料 early.json 由私人的 coachearly.py 產生（私人備份 early/）。每一條都只用那回合手上看得到的牌、裝、錢判斷，不看後來結果。
VAL＝那回合平均多贏幾個百分點：大師以上 11,498 個回合，兩邊場上的東西相減算的。增幅、站位、裝合得對不對、花掉的錢都沒算"""
import json, pathlib
H = pathlib.Path(__file__).resolve().parent; J = json.loads((H/"early.json").read_text()) if (H/"early.json").exists() else dict(g={}, rate={}, val={})
RN = ["2-1", "2-2", "2-3", "2-5", "2-6", "3-1", "3-2", "3-3", "3-5", "3-6"]; PH = {**{r: 0 for r in RN[:3]}, **{r: 1 for r in RN[3:5]}, **{r: 2 for r in RN[5:8]}, **{r: 3 for r in RN[8:]}}
V = lambda k, r: J["val"][["2-1", "2-5", "3-1", "3-5"][PH[r]]][1][k][0]
def runs(L):      # 連在一起的回合並成一段
    o = []
    for x in L:
        i = RN.index(x[0])
        if o and RN.index(o[-1][-1][0]) == i-1: o[-1].append(x)
        else: o.append([x])
    return o
span = lambda q: q[0][0] if len(q) == 1 else f"{q[0][0]}、{q[1][0]}" if len(q) == 2 else f"{q[0][0]} 到 {q[-1][0]}"
def wl(q):
    n, l = len(q), sum(x[3] == 0 for x in q)
    return ("那回合輸了" if l else "那回合有贏") if n == 1 else f"{n} 回合全輸" if l == n else f"{n} 回合都有贏" if not l else f"{n} 回合輸 {l} 回合"
def lines(g, CN, IN, TN):
    """→ [(分數, 種類, 一句話)]，分數＝這件事大約值多少（輸的回合才算），大的排前面"""
    I = g["i"]; o = []; w = dict(zip(RN + ["4-1"], g["w"])); nz = lambda L: "、".join(dict.fromkeys(L))
    T = [x for x in I if x[1] == "tr" and x[0] in PH]; by = {}
    for x in T: by.setdefault((x[2][0][0] if x[2][0] else "", x[2][2][0] if x[2][2] else ""), []).append(x)
    for (u, t), L in by.items():
        if u not in CN or t not in TN: continue
        for q in runs(L):
            ins, out, ts = q[0][2]; s = sum(V("多開一個羈絆", x[0]) for x in q if x[3] == 0)
            o.append((s, "羈絆", f"{span(q)} 板凳的{nz(CN[k] for k in ins if k in CN)}" + (f"換掉{nz(CN[k] for k in out if k in CN)}" if out else "放上去") + f"，就多開{nz(TN[k] for k in ts if k in TN)}，原本的都還在，{wl(q)}"))
    for q in runs([x for x in I if x[1] == "comp" and x[0] in PH]):      # v＝[幾個散件, 備戰席上是哪幾個, 備戰席幾個]。備戰席一個都沒有的不算（分在兩隻棋身上，合不起來）
        n = [x[2][0] for x in q]; c = max((x[2][1] for x in q), key=len); s = sum(V("多一件成裝", x[0]) * (1 if x[2][0] < 4 else 1.6) for x in q if x[3] == 0); one = all(x[2][2] < 2 for x in q)
        o.append((s, "裝備", f"{span(q)} {'一直' if len(q) > 1 else ''}有 {min(n)}{f'～{max(n)}' if max(n) > min(n) else ''} 個散件可以合" + (f"（{nz(IN.get(i, i) for i in c[:4])}{'，其他在棋子身上' if one else ''}）" if c else "") + f"，沒合，{wl(q)}"))
    for x in I:
        s, k, v, r = x
        if k == "int" and s in PH:
            n, xp, roll, b = v; used = [a for a, z, u in b if u or z == 2]; no = [a for a, z, u in b if not u and z != 2]; to = [t for t in (xp and f"買 {xp} 金經驗", roll and f"重抽 {roll//2} 次", b and f"買{nz(CN[a] for a, *_ in b if a in CN)}") if t]
            bad = not xp and not used and bool(b); o.append(((V("多一隻一費", s) if r == 0 else 3) if bad else 0, "利息" if bad else "利息好", f"{s} 為了{'、'.join(to)}少吃 {n} 塊利息" + ("，買的後來都沒升二星" if bad else f"，{nz(CN[a] for a in used if a in CN)}有升二星" if used else "") + ("，那回合贏了" if r else "，那回合輸了" if r == 0 else "")))
        if k == "slot" and s in PH: o.append((V("多一隻一費", s) if r == 0 else 2, "人口", f"{s} 場上少放 {v[0]} 隻，板凳還有牌" + ("，那回合輸了" if r == 0 else "")))
        if k == "rich": e, mx, n = v; o.append((6 * n, "存錢", f"{s} 到 {e} 輸了 {n} 回合，身上都還有 60 金以上，最多 {mx} 金。超過 50 的不會多吃利息"))
        if k == "sell":
            L, gd, bn, u = v; c = {a: L.count(a) for a in L}; pr = [CN[a] for a, m in c.items() if m >= 2 and a in CN]
            if gd >= 10 and (pr or u + bn <= 2): o.append((9 if w.get("2-1") == "L" else 3, "一階段", f"1-4 賣掉{'一對' + nz(pr) if pr else nz(CN[a] for a in L if a in CN)}湊 {gd} 金，剩 {u + bn} 隻進 2-1" + ("，2-1 輸了" if w.get("2-1") == "L" else "，2-1 有贏" if w.get("2-1") == "W" else "")))
    return sorted(o, key=lambda t: -t[0])
