#!/usr/bin/env python3
"""一場的逐回合紀錄 → 「整場拆開看」：升等、抽牌、存錢、主C、留牌、裝備、輸贏、偵查。
站主 2026-12-30：「你這個不止要看增幅還要看節奏留牌等等一堆能分析的東西你都沒用」→ 每一場高手 RP 和自己的例子都要有這一段。
用法：python3 tools/coach/full.py 代號=紀錄.gz …　（代號＝content.py 裡的 id 加第幾場，例 two0；自己的例子用 own-two）
紀錄是 MetaTFT 個人頁 app_matches 的 match_data_url 抓下來的，只在本機用，不放進專案。結果寫 full.json，不含帳號、對手、對局編號。
沒有逐回合紀錄的場（用畫面讀的）不會有這一段，頁面會寫明看不到留牌。"""
import collections, gzip, json, pathlib, sys
H = pathlib.Path(__file__).parent; sys.path.insert(0, str(H))
from collect import COST, ORD, key, num
OX = {s: i for i, s in enumerate(ORD)}; comp = lambda i: "Component_" in i
junk = lambda i: not i or any(w in i for w in ("Consumable", "Reforger", "UniqueItem", "Remover", "Duplicator", "Anvil", "Empty"))
def game(fn):
    d = json.load(gzip.open(fn)); sd = d["stage_data"]; sd = json.loads(sd) if isinstance(sd, str) else sd or []; me = d.get("summoner_name"); oc = {}; R = {}
    for x in sd: oc = x.get("outcomes") or oc
    for x in sd:
        mi = x.get("match_info") or {}; rt = mi.get("round_type") or {}; s = rt.get("stage"); m = x.get("me") or {}
        if s not in OX: continue
        U = [(key(u["unit"]), int(u.get("tier") or 1), [i for i in u.get("items") or [] if not junk(i)]) for u in (x.get("matchup_boards") or {}).get("player_board") or []]
        if len(U) < 2: U = [(key(u.get("name")), int(u.get("level") or 1), [u[k] for k in ("item_1", "item_2", "item_3") if not junk(u.get(k))]) for u in ((x.get("board") or {}).get("board_pieces") or {}).values()]
        B = [(key(u.get("name")), int(u.get("level") or 1), []) for u in ((x.get("bench") or {}).get("bench_pieces") or {}).values()]
        ib = [i["name"] for b in x.get("item_bench") or [] if isinstance(b, dict) and b.get("summoner") == me for i in b.get("bench_items") or [] for _ in range(int(i.get("count") or 1)) if not junk(i["name"])]
        r = ((oc.get(s) or {}).get(me) or {}).get("outcome") or ((mi.get("round_outcome") or {}).get(me) or {}).get("outcome")
        R[s] = dict(s=s, win={"victory": 1, "defeat": 0}.get(r) if rt.get("type") == "PVP" else None, lv=num((m.get("xp") or {}).get("level")), gold=num(m.get("gold")), hp=num(m.get("health")), U=[u for u in U if u[0] in COST], B=[u for u in B if u[0] in COST], ib=ib,
                    rr=max(0, (x.get("rerolls") or 0) - 1), sc=sum(v for k, v in (x.get("scouting_duration") or {}).items() if k and k != me) / 1000)
    return [R[s] for s in sorted(R, key=OX.get)]
full = lambda u: sum(not comp(i) for i in u[2])
def pair4(r): return [k for k, n in collections.Counter(k for k, s, _ in r["U"] + r["B"] if s == 1).items() if n == 2 and COST[k] > 3]
def card(R):
    D = {r["s"]: r for r in R}; o = {}; lv = []; p = None
    for r in R:
        if r["lv"] and r["lv"] >= 4 and r["lv"] != p: lv.append([r["s"], r["lv"]]); p = r["lv"]
    o["lv"] = lv; o["roll"] = [[r["s"], r["rr"], r["gold"]] for r in R if r["rr"] >= 3 and r["s"] >= "2"]
    o["gold"] = [[s, D[s]["gold"]] for s in ("2-7", "3-3", "3-7", "4-7", "5-3") if s in D and D[s]["gold"] is not None]
    pack = lambda L: [[k, s, n] for (k, s), n in sorted(collections.Counter((k, s) for k, s, _ in L).items(), key=lambda z: (-COST[z[0][0]], -z[0][1], -z[1]))]
    o["hold"] = [[s, pack(D[s]["U"]), pack(D[s]["B"])] for s in ("1-4", "2-3", "3-2", "3-7", "4-6") if s in D and (D[s]["U"] or D[s]["B"])]
    last = [r for r in R if r["U"]][-1]; seen = []
    for u in sorted(last["U"], key=lambda u: (-full(u), -COST[u[0]], -u[1])):
        if u[0] not in seen: seen.append(u[0])
    first = lambda f: next((r["s"] for r in R if f(r)), None)
    o["core"] = [[k, first(lambda r: any(u[0] == k for u in r["U"] + r["B"])), first(lambda r: any(u[0] == k and full(u) >= 2 for u in r["U"])), first(lambda r: any(u[0] == k and u[1] >= 2 for u in r["U"] + r["B"]))] for k in seen[:3]]
    it = []
    for s in ("2-3", "3-2", "4-1", "4-3", "5-1"):   # 正在搬裝的回合會少算，跟之前比變少的就不列
        if s not in D: continue
        n = sum(full(u) for u in D[s]["U"])
        if not it or n >= it[-1][1]: it.append([s, n, sum(map(comp, D[s]["ib"])), [u[0] for u in sorted(D[s]["U"], key=lambda u: -full(u)) if full(u) >= 1][:3]])
    o["item"] = it; o["wl"] = []
    for n in "23456":
        v = [r["win"] for r in R if r["s"][0] == n and r["win"] is not None]; h = [r["hp"] for r in R if r["s"][0] == n and r["hp"] is not None]
        if v: o["wl"].append([n, sum(v), len(v) - sum(v), h[-1] if h else None])
    o["sc"] = [[n, round(sum(x) / len(x))] for n in "2345" for x in [[r["sc"] for r in R if r["s"][0] == n and r["win"] is not None]] if x]
    o["four"] = [[s, sum(u[1] > 1 and COST[u[0]] >= 4 for u in D[s]["U"]), pair4(D[s])] for s in ("4-3", "4-6", "5-2") if s in D and D[s]["U"]]
    return o
if __name__ == "__main__":
    f = H / "full.json"; J = json.loads(f.read_text()) if f.exists() else {}
    from content import WEAK
    OF = {x["id"] + str(i): f"{r['v']}@{r['at']}" for x in WEAK for i, r in enumerate(x["rp"])} | {"own-" + x["id"]: x["own"]["g"] for x in WEAK}   # 記住是哪一場，build.py 會對
    for a in sys.argv[1:]: k, fn = a.split("=", 1); J[k] = {"of": OF[k], **card(game(fn))}
    f.write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":"))); print(len(J), "場", list(J))
