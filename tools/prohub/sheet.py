"""每位高手「他的打法」（站主 2026-12-30 22:41：「他的輸贏關係、存的利息、勝敗關係、什麼時候升等、二階段的升等、留牌、增幅選什麼，你全部都沒寫，這樣是要看什麼？他跟別人的分別在哪裡？」）
數字在 sheet.json（計算程式在私人備份 hold/）。文字全部由這裡照數字產生，差得不夠多就不寫。
m＝他，e＝大師以上打同一種陣容（84 和追三星照他的比例混）的平均，c＝巧克力"""
import json, pathlib
H = pathlib.Path(__file__).resolve().parent; J = json.loads((H/"sheet.json").read_text()); AK = dict(裝="給裝備", 錢="給錢、經驗", 戰="直接變強", 棋="給棋子", 徽="給徽章")
RD = ["2-1", "2-2", "2-3", "2-5", "2-6", "3-1", "3-2", "3-3", "3-5", "3-6", "4-1"]
pc = lambda v: f"{round(v*100)}%"; f1 = lambda v: f"{v:.1f}"
SD = J["sd"]      # 一場跟一場差多少（大師以上同類陣容實際算的）。不要自己填小一點的數字：12/30 填小了，隨便抽 10 場都會被寫出兩條「差別」
MIN = dict(i2=.8, i3=1.2, b2=.5, b3=.5, w2=.08, w3=.08, bk=.6)      # 差得比這個少就當一樣
CUT = lambda P: 2.0 if P["n"] >= 40 else 2.3      # 差幾倍誤差才寫；場數少的更嚴，寧可少寫
def z(P, k, v=None):
    m, e = P["m"].get(k), P["e"].get(k)
    if m is None or e is None or abs(m-e) < MIN.get(k, .12): return 0
    s = SD.get(k) or max(.3, (e*(1-e))**.5); return (m-e)/(s*(1/P["n"]+1/900)**.5)
def bmean(X, a): v = [X.get("b"+r) for r in a]; v = [x for x in v if x is not None]; return sum(v)/len(v) if v else None
def prep(P):
    for X in (P["m"], P["e"]): X["b2"], X["b3"] = bmean(X, RD[1:5]), bmean(X, RD[5:10])
    return P
def diffs(P, au):
    """他跟大師以上最不一樣的地方：(差幾倍誤差, 一句話)。一句話要把血錢等級輸贏串在一起"""
    m, e, o, cut = P["m"], P["e"], [], CUT(P); add = lambda k, t: o.append((abs(z(P, k)), k, t)); big = lambda k: m.get(k) is not None and abs(z(P, k)) > cut
    # 只寫看得到的事，不要替他解釋（12/30 寫過「二階段很省」，其實是連敗拿錢）
    if big("w2"): add("w2", f"二階段{'贏得多' if z(P,'w2')>0 else '輸得多'}：贏 {pc(m['w2'])}，大師以上 {pc(e['w2'])}。" + (f"連勝開 {pc(m['oW'])}" if z(P, "w2") > 0 else f"連敗開 {pc(m['oL'])}"))
    if big("w3"): add("w3", f"三階段{'贏得多' if z(P,'w3')>0 else '輸得多'}：贏 {pc(m['w3'])}，大師以上 {pc(e['w3'])}")
    if big("bk") and P["src"] == "rec": add("bk", f"連勝連敗接得比較{'長' if z(P,'bk')<0 else '短'}：二、三階段輸贏換邊 {f1(m['bk'])} 次，大師以上 {f1(e['bk'])} 次")
    for k, t in (("i2", "二階段"), ("i3", "三階段")):
        if big(k): add(k, f"{t}利息吃得{'多' if z(P,k)>0 else '少'}：{f1(m[k])} 塊，大師以上 {f1(e[k])} 塊")
    for ks, t in ((("u22", "u25"), "二階段"), (("u32", "u35"), "三階段")):
        u = max(ks, key=lambda k: abs(z(P, k)))
        if big(u): add(u, f"{t}升等{'快' if z(P,u)>0 else '慢'}：{dict(u22='2-2 就 4 等', u25='2-5 就 5 等', u32='3-2 有 6 等', u35='3-5 有 7 等')[u]}的場 {pc(m[u])}，大師以上 {pc(e[u])}")
    for k, t in (("b2", "二階段"), ("b3", "三階段")):
        if big(k): add(k, f"{t}板凳留得{'多' if z(P,k)>0 else '少'}：平均 {f1(m[k])} 隻，大師以上 {f1(e[k])} 隻")
    if au and au[0] >= 8:      # 一次比十五格，門檻要更高
        for s, r in enumerate(("2-1", "3-2", "4-2")):
            for q, v in au[1][s][0].items():
                b = J["aug"]["b"][1][s].get(q, 0)
                if q in AK and b > .05 and abs(v-b) > .1:
                    d = (v-b)/((b*(1-b)/au[0])**.5)
                    if abs(d) > 2.8 and au[0]*b >= 1.5: o.append((abs(d)*.8, "a%d%s" % (s, q), f"{r} 增幅{'常選' if d>0 else '很少選'}{AK[q]}的：{pc(v)}，其他高手 {pc(b)}"))
    o.sort(reverse=True); out, seen = [], set()
    for d, k, t in o:
        g = k[0] if k[0] in "ab" else k
        if g in seen: continue
        seen.add(g); out.append([k, t])
    return out[:6]
def vs(P, C):
    """跟巧克力差在哪：同一件事比，差得夠多才寫"""
    m, c, o = P["m"], C["m"], []; n = P["n"]
    def t(k, f, s): 
        if m.get(k) is None or c.get(k) is None: return
        d = (m[k]-c[k])/(s*(1/n+1/C["n"])**.5)
        if abs(d) > CUT(P) and abs(m[k]-c[k]) >= MIN.get(k, .12): o.append((abs(d), f(d > 0)))
    t("i2", lambda u: f"二階段利息吃 {f1(m['i2'])} 塊，巧克力 {f1(c['i2'])} 塊", SD["i2"]); t("i3", lambda u: f"三階段利息吃 {f1(m['i3'])} 塊，巧克力 {f1(c['i3'])} 塊", SD["i3"])
    t("u22", lambda u: f"2-2 就 4 等的場 {pc(m['u22'])}，巧克力 {pc(c['u22'])}", .5); t("u25", lambda u: f"2-5 就 5 等的場 {pc(m['u25'])}，巧克力 {pc(c['u25'])}", .5); t("u35", lambda u: f"3-5 有 7 等的場 {pc(m['u35'])}，巧克力 {pc(c['u35'])}", .47)
    t("b2", lambda u: f"二階段板凳 {f1(m['b2'])} 隻，巧克力 {f1(c['b2'])} 隻", SD["b2"]); t("b3", lambda u: f"三階段板凳 {f1(m['b3'])} 隻，巧克力 {f1(c['b3'])} 隻", SD["b3"])
    t("w2", lambda u: f"二階段贏 {pc(m['w2'])}，巧克力 {pc(c['w2'])}", SD["w2"]); t("w3", lambda u: f"三階段贏 {pc(m['w3'])}，巧克力 {pc(c['w3'])}", SD["w3"])
    return [x for _, x in sorted(o, reverse=True)[:4]]
def sheets(CH, AU):
    """→ 每個人的 sheet；CH＝小百科有的英雄代號，AU＝增幅名稱 → [稀有度, 圖格]"""
    P = {k: prep(v) for k, v in J["p"].items()}; C = P["choko"]; o = {}
    for i, p in P.items():
        au = J["aug"]["p"].get(i); m, e = p["m"], p["e"]
        R = lambda X: [[None if X.get(k+r) is None else round(X[k+r], 2 if k == "w" else 1) for r in RD] for k in "wglb"]
        K = {}
        for s in "23":
            n, L = p["keep"][s]
            if n >= 5: K[s] = [n, [[u, c, b] for u, c, b in L if u in CH and c >= max(2, n*.12)][:8], [[u, c, b] for u, c, b in sorted(L, key=lambda t: -(t[1]/n-t[2])) if u in CH and c >= 5 and c/n-b > max(.12, 2.5*(b*(1-b)/n)**.5)][:3]]
        x = dict(n=p["n"], nw=sum(k for k, _ in p["op"]), src=p["src"], s84=p["s84"], op=p["op"], r=[R(m), R(e)], v={k: [m.get(k) and round(m[k], 3), e.get(k) and round(e[k], 3)] for k in ("w2", "w3", "oW", "oL", "i2", "i3", "u22", "u25", "u32", "u35", "b2", "b3")}, f50=RD[int(m["f50"])] if m["f50"] is not None and m["f50"] < 11 else None, keep=K)
        if au: x["au"] = [au[0], [[sorted(((AK[q], round(v, 3), J["aug"]["b"][1][s].get(q, 0)) for q, v in au[1][s][0].items() if q in AK), key=lambda t: -t[1])[:3], [[a, k, *AU[a]] for a, k in au[1][s][1] if a in AU]] for s in (0, 1, 2)]]
        if p["n"] >= 8: x["d"] = [t for _, t in diffs(p, au)]; x["vs"] = [] if i == "choko" else vs(p, C)
        o[i] = x
    for i, au in J["aug"]["p"].items():      # 只有增幅讀得到的人
        if i not in o: o[i] = dict(n=0, au=[au[0], [[sorted(((AK[q], round(v, 3), J["aug"]["b"][1][s].get(q, 0)) for q, v in au[1][s][0].items() if q in AK), key=lambda t: -t[1])[:3], [[a, k, *AU[a]] for a, k in au[1][s][1] if a in AU]] for s in (0, 1, 2)]])
    return o
if __name__ == "__main__":
    s = sheets({c["key"] for c in json.loads((H.parents[1]/"site/data/s19/site-data.json").read_text())["gamedata"]["champions"]}, {})
    for i, x in s.items(): print(i, x["n"], *x.get("d", []), "｜跟巧克力：", *x.get("vs", []), sep="\n   ")
