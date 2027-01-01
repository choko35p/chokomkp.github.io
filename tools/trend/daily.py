#!/usr/bin/env python3
"""版本趨勢每天更新（2027-01-01 起看 tactics.tools；站主：「換個地方查對局，其他排程也一樣」）。
用法：python3 tools/trend/daily.py [--cut 2027-01-07]      結束碼 0＝寫好 trend.json；3＝打不開、被擋或天數不夠，trend.json 沒動
一天只開兩頁：大師以上的陣容頁、趨勢頁，讀網頁自己載入的數字。不查玩家、不重試、不換方法。
- 陣容：那一頁有每套每一天的名次和出場率。用最近 3 個整天比前 4 個整天（UTC 日期，今天還沒過完不算）。
- 棋子、羈絆、裝備：那邊只有整個版本的累計，每天存一份在 hist.json，兩天相減；存滿 8 天才會有。
- 陣容對照：拿它每一組的棋子、裝備跟 coach/base.json 的平均盤比，像九成以上才算，同一套的變體（轉職）會併在本體。
- --cut：剛改版的 7 天內加，值是上線那天（UTC 日期）；改成改版前 4 天比改版後。
hist.json 只有統計數字，沒有玩家。"""
import collections, datetime as dt, json, math, pathlib, re, sys
H = pathlib.Path(__file__).parent; R = H.parents[1]; S = R / "site/data/s19"; sys.path.insert(0, str(H.parent / "coach"))
from collect import CEN, key, norm
RECENT, BEFORE = 3, 4
RAW = {"Mosher": "Slayer", "DemonVision": "Rock", "Virtuosos": "Classical", "Oceansong": "BeachPop", "OceanSong": "BeachPop", "GlitterBomb": "Hyperpop", "IllBeats": "ILLBEATS", "Illbeats": "ILLBEATS", "Heavenscale": "GuFeng", "RnB": "RAndB"}
class Stop(Exception): pass
def fetch(trend=True):
    from playwright.sync_api import sync_playwright, Error
    got = {}
    with sync_playwright() as pw:
        b = pw.chromium.launch(); p = b.new_page(viewport={"width": 1400, "height": 1000})
        try:
            want = re.compile(r"^https://api\.tft\.tools/team-compositions/0/(\d+)$")
            with p.expect_response(want, timeout=60000) as w:
                r = p.goto("https://tactics.tools/team-compositions/top", wait_until="commit", timeout=60000)
                if r.status != 200: raise Stop(f"陣容頁打不開 {r.status}")   # 放在 with 裡面，被擋就馬上停，不會空等
            if w.value.status != 200: raise Stop(f"陣容頁的數字被擋 {w.value.status}")
            got["c"] = w.value.json(); got["patch"] = int(want.match(w.value.url)[1])
            if not trend: return got
            p.wait_for_timeout(4000)
            r = p.goto("https://tactics.tools/trends/top", wait_until="load", timeout=60000)
            if r.status != 200: raise Stop(f"趨勢頁打不開 {r.status}")
            got["t"] = json.loads(p.locator("#__NEXT_DATA__").text_content())["props"]["pageProps"]
        except Error as e: raise Stop("打不開 " + str(e).split("\n")[0][:80])
        finally: b.close()
    return got
def vec(f):
    n = f["count"]; v = {}; it = collections.Counter()
    for u, z, c, _ in f["units"]:
        k = key(u); v["u" + k] = max(v.get("u" + k, 0), c / n)
        if z >= 3: v["3" + k] = 1.5 * c / n
    for x in f["unitItems"]:
        i = re.sub("^DA_", "", x["itemId"])
        if "Emblem" in i: v["e" + i] = v.get("e" + i, 0) + 2.5 * x["count"] / n
        elif "Component" not in i: it[key(x["unitId"])] += x["count"] / n
    for k, c in it.items():
        if "u" + k in v: v["u" + k] += .6 * min(3, c)
    return norm(v)
def days_n(gs, total):
    """每天總共幾筆：每組的筆數＝每天出場率 × 當天筆數，解回來"""
    import numpy as np
    D = sorted({x[0] for g in gs for x in g["dateStats"]}); ix = {d: i for i, d in enumerate(D)}
    A = np.zeros((len(gs) + 1, len(D))); b = np.array([g["count"] for g in gs] + [total], float); A[-1] = 1
    for i, g in enumerate(gs):
        for d, r, _ in g["dateStats"]: A[i, ix[d]] = r
    w = 1 / np.sqrt(np.maximum(b, 1)); lam = .02 * total / len(D) ; A_ = A * w[:, None]; b_ = b * w
    # 出場率每天差不多，直接解會亂跳，所以往「每天一樣多」拉一點
    m = total / len(D); k = 1 / m * 3
    x = np.linalg.lstsq(np.vstack([A_, np.eye(len(D)) * k]), np.concatenate([b_, np.full(len(D), m * k)]), rcond=None)[0]
    return {d: float(max(x[i], m * .2)) for i, d in enumerate(D)}
def main(cut=None):
    sd = json.loads((S / "site-data.json").read_text()); wiki = json.loads((S / "wiki.json").read_text()); gd = sd["gamedata"]
    LIVE = {c["id"]: c for c in sd["comps"] if c.get("status") == "ready" and c.get("tier") and not c.get("hidden")}
    hf = H / "hist.json"; HI = json.loads(hf.read_text()) if hf.exists() else {"days": {}, "cum": {}}
    X = fetch(); gs = [g["full"] for g in X["c"]["groups"]]; now = dt.datetime.now(dt.timezone.utc); today = now.strftime("%Y-%m-%d")
    if len(gs) < 10 or X["c"]["count"] < 20000: raise Stop(f"數字太少（{len(gs)} 組、{X['c']['count']} 筆）")
    N = days_n(gs, X["c"]["count"]); per = collections.defaultdict(lambda: collections.defaultdict(lambda: [0, 0])); var = {}; un = []
    for g in gs:
        v = vec(g); s = sorted(((sum(v.get(k, 0) * w for k, w in c.items()), i) for i, c in CEN.items() if i in LIVE), reverse=True)[0]
        if s[0] < .9:
            if g["count"] >= 500: un.append((round(s[0], 2), s[1], g["count"]))
            continue
        q = g["placementDistribution"]; n = sum(q); mu = sum((i + 1) * x for i, x in enumerate(q)) / n; var.setdefault(s[1], sum((i + 1 - mu) ** 2 * x for i, x in enumerate(q)) / n)
        for d, r, p in g["dateStats"]: c = per[d][s[1]]; c[0] += r * N[d]; c[1] += r * N[d] * p
    for d in per:
        if d < today: HI["days"][d] = {"pv": X["patch"], "n": round(N[d]), "c": {i: [round(a), round(b / a, 3)] for i, (a, b) in per[d].items() if a >= 1}}
    T = X["t"]; C = T["currStats"]
    if T["currPatch"] == X["patch"]:
        HI["cum"][today] = {"pv": X["patch"], "n": C["totalEntries"], "u": {k: [v["count"], v["place"]] for k, v in C["units"].items()}, "t": {k: [v["count"], v["place"]] for k, v in C["traits"].items()}, "i": {v["itemId"]: [v["count"], v["place"]] for v in C["items"]}}
    for k in ("days", "cum"): HI[k] = dict(sorted(HI[k].items())[-24:])
    hf.write_text(json.dumps(HI, ensure_ascii=False, separators=(",", ":")))
    print("對不到本站陣容的組：", un or "沒有")
    D = list(HI["days"])
    if cut: a = [d for d in D if d < cut][-BEFORE:]; b = [d for d in D if d > cut]   # 上線當天新舊混在一起，不算
    else: a, b = D[-RECENT - BEFORE:-RECENT], D[-RECENT:]
    if len(a) < 3 or len(b) < (2 if cut else RECENT): raise Stop(f"天數不夠（前 {len(a)} 天、後 {len(b)} 天），數字先存著")
    if (dt.date.fromisoformat(today) - dt.date.fromisoformat(b[-1])).days > 2: raise Stop(f"那邊的資料停在 {b[-1]}")
    if not cut and len({HI["days"][d]["pv"] for d in a + b}) > 1: raise Stop("這幾天換過版本，要加 --cut 上線日期")
    n0, n1 = (sum(HI["days"][d]["n"] for d in z) for z in (a, b)); out = {k: [] for k in ("up", "down", "more", "less")}
    def part(i, z): y = [HI["days"][d]["c"][i] for d in z if i in HI["days"][d]["c"]]; n = sum(q[0] for q in y); return n, sum(q[0] * q[1] for q in y) / n if n else 0
    for i in {i for d in a + b for i in HI["days"][d]["c"]} & LIVE.keys():
        (m0, p0), (m1, p1) = part(i, a), part(i, b); n = m0 + m1
        if m0 < 30 or m1 < 30: continue
        d = p1 - p0; z = d / math.sqrt(var.get(i, 5.2) * (1 / m0 + 1 / m1)); u0, u1 = m0 / n0 * 100, m1 / n1 * 100; v = [round(d, 2), round(u0, 1), round(u1, 1), n]
        zu = (m1 / n1 - m0 / n0) / math.sqrt(n / (n0 + n1) * (1 / n0 + 1 / n1)); good = d < 0
        ok = [q for q in b if i in HI["days"][q]["c"]]; same = sum((HI["days"][q]["c"][i][1] - p0) * d > 0 for q in ok)
        if abs(z) >= 1.7 and abs(d) >= .08 and n >= 250:
            sure = abs(z) >= 2.4 and abs(d) >= .12 and same == len(ok) and n >= 400; w = "改版後" if cut else "最近"
            t = f"{w} {len(ok)} 天，每天的名次都比之前的平均{'好' if good else '差'}。" if same == len(ok) else f"{w} {len(ok)} 天裡有 {same} 天的名次比之前的平均{'好' if good else '差'}。"
            if zu >= 3 and u1 - u0 >= .4: t += "玩的人也變多。" if good else "玩的人變多，比較容易同行。"
            elif zu <= -3 and u0 - u1 >= .4: t += "玩的人變少，比較不會同行。" if good else "玩的人也變少。"
            if not sure: t += "差距很小，先當參考。" if abs(d) < .12 else "還不夠確定，先當參考。"
            out["up" if good else "down"].append((abs(z), dict(id=i, v=v, sure=sure, why=t)))
        if abs(zu) >= 3 and max(u0, u1) >= 1 and abs(u1 - u0) >= max(.3, .1 * u0): out["more" if u1 > u0 else "less"].append((abs(u1 - u0), dict(id=i, v=v)))
    comps = {k: [x for _, x in sorted(v, key=lambda z: (-z[1].get("sure", 1), -z[0]))][:8 if k in ("up", "down") else 6] for k, v in out.items()}
    # 棋子、羈絆、裝備：累計相減。名次只給到小數兩位，相減會放大誤差，差距要大過誤差兩倍才算
    Q = HI["cum"]; K = sorted(k for k in Q if Q[k]["pv"] == X["patch"]); pick = None; e = {k: {"up": [], "down": []} for k in ("units", "traits", "items")}
    nx = lambda s, g: (dt.date.fromisoformat(s) - dt.timedelta(days=g)).isoformat()
    if not cut and K and K[-1] == today and nx(today, RECENT) in K and nx(today, RECENT + BEFORE) in K: pick = [Q[nx(today, RECENT + BEFORE)], Q[nx(today, RECENT)], Q[today]]
    if pick:
        Z = {c["key"] for c in gd["champions"]}; known = {x["key"] for k in ("items", "emblems") for x in gd[k]}; BP = {t["key"]: t.get("breakpoints") or [] for t in wiki["traits"]}
        def ik(i):
            i = re.sub("^DA_", "", i); m = re.match(r"(.+?)19_Emblem$", i); i = RAW.get(m[1], m[1]) + "Emblem" if m else i; return i if i in known else None
        def tk(k):
            m = re.match(r"DA_(.+?)19__(\d+)$", k); t = m and RAW.get(m[1], m[1]); return [t, BP[t][int(m[2]) - 1]] if t in BP and len(BP[t]) > 1 and int(m[2]) <= len(BP[t]) else None
        for nm, f, name, cap in (("units", "u", lambda k: key(k) if key(k) in Z else None, 8), ("traits", "t", tk, 6), ("items", "i", ik, 6)):
            r = []
            for k in pick[2][f]:
                if not name(k) or k not in pick[0][f] or k not in pick[1][f]: continue
                (x0, q0), (x1, q1), (x2, q2) = (z[f][k] for z in pick); m0, m1 = x1 - x0, x2 - x1
                if m0 < 200 or m1 < 200: continue
                p0, p1 = (x1 * q1 - x0 * q0) / m0, (x2 * q2 - x1 * q1) / m1; d = p1 - p0
                er = math.sqrt(5.2 * (1 / m0 + 1 / m1) + (.0029 ** 2) * ((x0 ** 2 + x1 ** 2) / m0 ** 2 + (x1 ** 2 + x2 ** 2) / m1 ** 2)); N0, N1 = pick[1]["n"] - pick[0]["n"], pick[2]["n"] - pick[1]["n"]
                if abs(d) >= .05 and abs(d) >= 2 * er: r.append((d / er, [name(k), round(d, 2), round(m0 / N0 * 100, 1), round(m1 / N1 * 100, 1), m0 + m1]))
            e[nm] = {"up": [x for _, x in sorted(r, key=lambda z: z[0]) if x[1] < 0][:cap], "down": [x for _, x in sorted(r, key=lambda z: -z[0]) if x[1] > 0][:cap]}
    md = lambda s: f"{int(s[5:7])}/{int(s[8:])}"; pv = (sd["versionSummary"].get("patchChart") or {}).get("patch") or "19.2B"
    r = dict(src="tt", mode="patch" if cut else "days", at=f"{md(a[0])}～{md(b[-1])}", cut=md(cut or b[0]), n=[n0, n1], pv=pv, upd=(now + dt.timedelta(hours=8)).strftime("%Y-%m-%dT%H:%M:%S+08:00"))
    r.update({"from": "改版前", "to": pv} if cut else {"from": f"前 {BEFORE} 天", "to": f"最近 {RECENT} 天"}); r.update(comps=comps, **e)
    (S / "trend.json").write_text(json.dumps(r, ensure_ascii=False, separators=(",", ":"))); print(r["at"], r["cut"], r["n"], "累計存了", len(K), "天")
    for k, v in comps.items(): print(k, [(LIVE[x["id"]]["name"], LIVE[x["id"]]["tier"], x["v"], x.get("sure"), x.get("why")) for x in v])
    for k in e: print(k, e[k])
if __name__ == "__main__":
    try: main(sys.argv[sys.argv.index("--cut") + 1][:10] if "--cut" in sys.argv else None)
    except Stop as e: print("停下來：", e); sys.exit(3)
