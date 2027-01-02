#!/usr/bin/env python3
"""找「少見但轉得出來」的盤。每次有新的高手場次就跑一次，印出候選，看過再寫進 alts.py。
  python3 tools/alts/find.py                 用網站上的高手重播 rp.json（每場都有影片連結）
  python3 tools/alts/find.py 場次.json --days 7   用自己抓的場次：[{t,p,lv,s,c,u:[[key,star,[裝]]],v}]，欄位跟 rp.json 一樣
兩種都抓：
  A 整包換法：同一套裡平常很少放的兩隻，被三個以上不同的高手一起放。名次拿全部的場算，不是只看前四。
  B 單人特例：只有一兩個人這樣放，但拿前二（Shaco 的兔牛放弗拉迪米爾加煞蜜拉就是這種）。
怎樣算合理（缺一個就不列）：主C 還在、盤有一半以上跟這套平常一樣、9 等以下做得到（10 等只算在場數裡）、新放的棋子要有開到羈絆或帶裝、不靠兩個以上的轉職。
只多放一隻七費（銳空、索娜、巴龍）不算變化。"""
import json, sys, math, pathlib, itertools, collections as C, datetime as dt
S = pathlib.Path(__file__).resolve().parents[2]/"site/data/s19"; SD = json.loads((S/"site-data.json").read_text()); W = json.loads((S/"wiki.json").read_text())
CH = {c["key"]: c for c in SD["gamedata"]["champions"]}; Z = {k: c["zh"] for k, c in CH.items()}; BP = {t["key"]: t["breakpoints"] for t in W["traits"]}; CO = {c["id"]: c for c in SD["comps"]}
a = [x for x in sys.argv[1:] if not x.startswith("--")]; days = int(sys.argv[sys.argv.index("--days") + 1]) if "--days" in sys.argv else 0
if days: a = [x for x in a if x != str(days)]
G = json.loads(pathlib.Path(a[0]).read_text()) if a else json.loads((S/"rp.json").read_text())["games"]
have = {(x["c"][0], frozenset(x["m"][x["c"][0]][1])) for x in json.loads((S/"alts.json").read_text())["l"]} if (S/"alts.json").exists() else set()
last = max(g["t"] for g in G); old = (dt.datetime.fromisoformat(last[:19]) - dt.timedelta(days=days)).isoformat() if days else ""
U = lambda g: {u[0] for u in g["u"] if u[0] in CH}; L7 = {k for k, c in CH.items() if c["cost"] >= 7}
full = lambda its: [x for x in its if "Emblem" not in x and "Component" not in x]; emb = lambda g: [x for u in g["u"] for x in u[2] if "Emblem" in x]
def on(us): n = C.Counter(t for k in us for t in CH[k]["traits"]); return {t for t, c in n.items() if BP.get(t) and BP[t] != [1] and c >= BP[t][0]}
def root(c): return c.split("__tr_")[0]
by = C.defaultdict(list)
for g in G:
    if g.get("c") and g["lv"] >= 8 and root(g["c"]) in CO: by[root(g["c"])].append(g)
def std(c): return {u["key"] for i in CO if root(i) == c for b in (CO[i].get("boards") or {}).values() for u in b.get("units", []) if u.get("key")} | {k for xs in (CO[c].get("flex") or {}).values() for x in xs or [] for k in x.get("in", [])}
for c, L in sorted(by.items(), key=lambda z: -len(z[1])):
    n = len(L)
    if n < 15: continue
    fr = C.Counter(k for g in L for k in U(g)); rare = {k for k in fr if fr[k]/n < .15 and k not in L7}; main = set((CO[c].get("roles") or {}).get("mainC") or []); bs = {int(k[2:]): {u["key"] for u in b["units"] if u.get("key")} for k, b in CO[c]["boards"].items() if b.get("units")}; known = std(c)
    def ok(g, new):
        u = U(g); m = bs.get(g["lv"]) or (bs[min(bs, key=lambda q: abs(q - g["lv"]))] if bs else set()); top = {k for k, _ in fr.most_common(g["lv"])}; its = {k: full(i) for k, s, i in g["u"]}
        return g["lv"] <= 9 and (not main or main & u) and max(len(u & m), len(u & top)) >= math.ceil(g["lv"]/2) and len(emb(g)) <= 1 and any(set(CH[k]["traits"]) & on(u) or len(its.get(k, [])) >= 2 for k in new)
    P = C.defaultdict(list)
    for g in L:
        for x in itertools.combinations(sorted(U(g) & rare), 2): P[x].append(g)
    rows = []; seen = set(); used = set()
    for x, g in sorted(P.items(), key=lambda z: -len({q["s"] for q in z[1]})):
        w = {q["s"] for q in g}; fresh = [q for q in g if q["t"] >= old and ok(q, x)]
        if not fresh or set(x) <= known or any(set(x) & s and len(w) < 3 for s in seen): continue
        best = min(fresh, key=lambda q: q["p"]); kind = "A 整包" if len(w) >= 3 else "B 特例" if best["p"] <= 2 else None
        if not kind: continue
        if kind[0] == "B" and best["t"] in used: continue
        used.add(best["t"]); seen.add(frozenset(x)); rows.append((kind, x, g, w, best))
    if rows:
        print(f"\n## {CO[c]['name']}（{c}，{n} 場）")
        for kind, x, g, w, b in rows[:8]:
            tag = "已收錄" if any(c == q or c in q for q, i in have if set(x) <= i) else ""
            print(f"  {kind} ＋{'、'.join(Z[k] for k in x)}：{len(w)} 人 {len(g)} 場，{sum(q['p'] <= 4 for q in g)} 場前四 {tag}\n     {b['s']} {b['t'][:10]} 第 {b['p']} {b['lv']} 等：" + " ".join(Z.get(k, k) + str(s) + (f"({','.join(full(i))})" if full(i) else "") for k, s, i in b["u"]) + f"\n     {b.get('v') or '沒有存檔'}")
