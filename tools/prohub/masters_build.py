#!/usr/bin/env python3
"""每套陣容看誰：masters.py（文字）＋masters_num.json（場數、存檔、例子）→ site/data/s19/masters.json
數字對不上、名字對不到、出現 % 或小數就停。預覽站檔案數滿了，放 wiki.json 的 masters19。"""
import json, re, sys, pathlib
H = pathlib.Path(__file__).resolve().parent; S = H.parents[1]/"site/data/s19"; sys.path.insert(0, str(H))
from masters import L, SAME
from people import P
N = json.loads((H/"masters_num.json").read_text()); SD = json.loads((S/"site-data.json").read_text()); W = json.loads((S/"wiki.json").read_text()); NEWS = {a["id"]: a["title"] for a in json.loads((S/"news.json").read_text())["articles"]}
g = SD["gamedata"]; CH = {c["zh"]: c["key"] for c in g["champions"]}; IT = {i["zh"]: i["key"] for i in g["items"] + g["extraItems"] + g["emblems"]}; AU = {a["name"]: a for a in W["augments"]}
CO = {c["id"]: c for c in SD["comps"]}; PP = {p["id"]: p for p in P}; err = []; used = set()
def tok(s, w):
    if re.search(r"[%％]|\d\.\d(?!\d*b)", s) : err.append(f"{w} 有 % 或小數：{s}")
    def f(m):
        n = m[1]
        if n[0] == "!":
            if n[1:] not in AU: err.append(f"{w} 增幅對不到：{n}")
            return f"[[a:{n[1:]}|{n[1:]}]]"
        if n in IT: return f"[[i:{IT[n]}|{n}]]"
        if n not in CH: err.append(f"{w} 對不到：{n}")
        return f"[[u:{CH.get(n, n)}|{n}]]"
    return re.sub(r"\[\[(.+?)\]\]", f, s)
out = {}
for z in L:
    c = z["c"]; k = c + "|"
    if c not in CO and not any(i.startswith(c + "__") for i in CO): err.append(f"沒有陣容 {c}")
    T = lambda s: tok(s, c); m = []
    for i, s, d in z["m"]:
        q = N.get(k + i); used.add(k + i)
        if not q: err.append(f"{c} {i} 沒有數字"); continue
        if i != "choko" and i not in PP: err.append(f"people.py 沒有 {i}")
        if d and (q["n"] or 0) < 8 and "場數" not in " ".join(z["x"]) and i not in ("subzeroark", "etreinfame"): print("注意：不到 8 場卻寫了差別，結論要交代場數", c, i, q["n"])
        # 文字裡「N 場 M 場前四」要對得上
        nm = "巧克力" if i == "choko" else PP[i]["name"]
        for t in z["x"]:
            for a in re.finditer(re.escape(nm) + r"[^，。]{0,4}? (\d+) 場[^，。]{0,3}?(?:有 )?(?: )?(\d+) 場(?:進)?前四", t):
                if (int(a[1]), int(a[2])) != (q["n"], q["t4"]): err.append(f"{c} {nm} 寫 {a[0]}，資料 {q['n']}、{q['t4']}")
        v = sorted([x for x in q.get("v", []) if x[0] <= 4] or q.get("v", [])[:1], key=lambda x: (x[0], -int(x[1].replace("-", ""))))[:3]
        x = dict(p=i, s=T(s), d=[T(t) for t in d], r=[q.get("n"), q.get("t4"), q.get("w")], v=v, x=q.get("x"))
        e = q.get("ex")
        if e:
            for a in e["a"]:
                if a[1] not in AU: err.append(f"{c} {i} 增幅對不到：{a[1]}")
            x["e"] = dict(d=e["d"], p=e["p"], u=e["u"], a=[[r, n, AU[n].get("tier"), AU[n].get("sp")] for r, n in e["a"] if n in AU], s=e["s"], x=e.get("x"))
        m.append({a: b for a, b in x.items() if b})
    for a in z["a"]:
        if a not in NEWS: err.append(f"{c} 沒有文章 {a}")
    hd = CO.get(c) or next((CO[i] for i in CO if i.startswith(c + "__") and CO[i].get("tier")), {})
    out[c] = {a: b for a, b in dict(t=z["t"], x=[T(t) for t in z["x"]], m=m, w=[[T(a), T(b)] for a, b in z["w"]], h=[[a, T(b)] for a, b in z["h"]], n=z["n"], a=[[a, NEWS[a]] for a in z["a"] if a in NEWS]).items() if b}
for k in N:
    if k not in used: print("沒用到：", k)
base = lambda i: SAME.get(i) or i.split("__tr_")[0].split("__fx_base")[0]
def find(i):
    for q in (i, SAME.get(i), re.sub(r"__(tr_.*|[a-z0-9]+_emblem)$", "", i), i.split("__")[0]):
        if q in out: return q
miss = [CO[i]["name"] for i in CO if CO[i].get("tier") and not find(i)]
if miss: err.append("有評級卻沒有寫看誰：" + "、".join(miss))
if err: print("\n".join(err)); sys.exit(1)
D = dict(at="2027-01-02", frm="2026-12-18", to="2027-01-02", n=6789, same=SAME, c=out)
(S/"masters.json").write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":"))); print("ok", len(out), "套", (S/"masters.json").stat().st_size)
