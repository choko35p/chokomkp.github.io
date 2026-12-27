#!/usr/bin/env python3
"""絕活玩家：content.py＋lp.json（每天最後的牌位）→ site/data/s19/otp.json。名字對不到台服名稱就停。"""
import json, re, sys, pathlib
from content import *
R = pathlib.Path(__file__).resolve().parents[2]; S = R/"site/data/s19"
sd = json.loads((S/"site-data.json").read_text()); CH = {c["zh"]: c["key"] for c in sd["gamedata"]["champions"]}; CH["努努"] = CH["努努和威朗普"]
C = {c["id"]: c for c in sd["comps"]}; N = {a["id"] for a in json.loads((S/"news.json").read_text())["articles"]}; LP = json.loads((pathlib.Path(__file__).parent/"lp.json").read_text()); err = []
def u(n):
    if n not in CH: err.append(f"英雄對不到：{n}")
    return CH.get(n, n)
tok = lambda s: re.sub(r"\[\[(.+?)\]\]", lambda m: f"[[u:{u(m[1])}|{m[1]}]]", s)
rare = []
for x in RARE:
    if x["art"] not in N: err.append(f"沒有文章 {x['art']}")
    n, tot, avg, t4, win = x["line"]
    rare.append({**{k: x[k] for k in ("id", "sv", "rk", "rt", "art", "name", "tone", "span", "why")}, "aka": x.get("aka"), "also": x.get("also"), "units": [u(k) for k in x["units"]], "n": n, "tot": tot, "avg": avg, "t4": t4, "win": win, "oth": x["oth"], "lp": LP[x["lp"]]})
main = []
for cid, p, sv, rk, rt, n, tot, avg, oavg, why in MAIN:
    if cid not in C or C[cid].get("hidden") or not C[cid].get("tier"): err.append(f"T 度表沒有 {cid}")
    main.append(dict(comp=cid, id=p, sv=sv, rk=rk, rt=rt, n=n, tot=tot, avg=avg, oavg=oavg, why=tok(why)))
main.sort(key=lambda m: -m["n"]/m["tot"])
if err: print("\n".join(err)); sys.exit(1)
(S/"otp.json").write_text(json.dumps(dict(schema="otp/1", date=DATE, pool=POOL, games=GAMES, window=WINDOW, rare=rare, main=main, note=NOTE, src=SRC), ensure_ascii=False, separators=(",", ":")))
print("ok", len(rare), len(main), (S/"otp.json").stat().st_size)
