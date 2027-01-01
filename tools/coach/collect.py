#!/usr/bin/env python3
"""抓巧克力自己的對局 → games.json（只留他自己的盤面數字，沒有對手、沒有對局編號、沒有帳號）。
用法：python3 tools/coach/collect.py 'm=名字#標籤' 'a=名字#標籤'
  m＝大號、a＝小號。帳號從每日工作的說明拿，不要寫進這個專案。
2027-01-01 起改看 tactics.tools（站主：「你換個地方查對局」；MetaTFT 擋查詢而且條款不准，不要再用）。
做法：用瀏覽器打開玩家頁，讀那一頁自己載入的積分場清單。一個帳號一天只開一次，中間停 5 秒。
有名次、等級、時間、結尾盤、分數；沒有逐回合（血、錢、輸贏），新的場就不寫 r。
打不開、被擋、資料對不上就停，結束碼 3，不動 games.json，不換方法、不重試。"""
import json, re, sys, time, pathlib, urllib.parse
H = pathlib.Path(__file__).parent; S = H.parents[1] / "site/data/s19"
gd = json.loads((S / "site-data.json").read_text())["gamedata"]; COST = {c["key"]: c["cost"] for c in gd["champions"]}
B = json.loads((H / "base.json").read_text()); CEN = B["cen"]
ORD = [f"{s}-{r}" for s in range(1, 9) for r in range(1, 8)]
def key(a):
    k = re.sub(r"^DA_(19_)?|19$", "", a or "").replace("19_Indie", "").replace("_TrueDamage19", "TrueDamage").replace("_TrueDamage", "TrueDamage")
    k = re.sub(r"19_.*$", "", k) if "19_" in k else k
    return "Seraphine" if k.startswith("Seraphine") else {"Kaisa": "KaiSa", "Akali": "AkaliKDA", "Nunu": "NunuWillump", "Renata": "RenataGlasc", "MonkeyKing": "Wukong", "Baron": "BaronNashor"}.get(k, k)
def num(x):
    try: return int(x)
    except (TypeError, ValueError): return None
def norm(f):
    n = sum(v * v for v in f.values()) ** .5 or 1; return {k: v / n for k, v in f.items()}
def comp(units):
    """結尾盤 → 陣容代號（跟 T 度表的分類約九成一樣）"""
    f = {}
    for k, s, its in units:
        f["u" + k] = max(f.get("u" + k, 0), 1 + .6 * min(3, sum("Component_" not in i for i in its)))
        if s >= 3: f["3" + k] = 1.5
        for i in its:
            if "Emblem" in i: f["e" + i] = 2.5
    f = norm(f); s = sorted(((sum(f.get(k, 0) * w for k, w in v.items()), c) for c, v in CEN.items()), reverse=True)
    return s[0][1] if s[0][0] >= .45 else None
def pair4(U, x):
    """場上加備戰區，剛好兩張一星的四、五費有幾種（再一張就二星）"""
    c = {}
    for k, z in U + [(key(u.get("name")), int(u.get("level") or 1)) for u in ((x.get("bench") or {}).get("bench_pieces") or {}).values()]:
        if z == 1 and COST.get(k, 0) > 3: c[k] = c.get(k, 0) + 1
    return sum(n == 2 for n in c.values())
def rounds(d):
    """逐回合 → {回合: [勝負, 等級, 金, 血, 二星以上, 一星低費, 場上幾隻, 看別人幾秒, 開局後幾秒, 重抽幾次, 四費以上的二星幾隻, 四、五費對子幾個, MetaTFT 照兩邊的盤算該贏幾 %（盤沒讀完整＝null）]}；只有自己的數字"""
    sd = d.get("stage_data"); sd = json.loads(sd) if isinstance(sd, str) else sd or []; me = d.get("summoner_name"); oc = {}; o = {}; t0 = None
    for x in sd:
        if x.get("outcomes"): oc = x["outcomes"]
    for x in sd:
        mi = x.get("match_info") or {}; rt = mi.get("round_type") or {}; s = rt.get("stage")
        if s not in ORD: continue
        m = x.get("me") or {}; mb = x.get("matchup_boards") or {}; t = (x.get("local_player_damage") or {}).get("time")
        if t and t0 is None: t0 = t
        U = [(key(u["unit"]), int(u.get("tier") or 1)) for u in mb.get("player_board") or []]; op = mb.get("opponent_board") or []
        r = ((oc.get(s) or {}).get(me) or {}).get("outcome") or ((mi.get("round_outcome") or {}).get(me) or {}).get("outcome")
        w = {"victory": 1, "defeat": 0}.get(r) if rt.get("type") == "PVP" and len(U) > 1 and len(op) > 1 else None; U = [u for u in U if u[0] in COST]; b = len(U) > 1
        wr = ((x.get("winrate_info") or {}).get("model_data") or {}).get("prediction"); lv = num((m.get("xp") or {}).get("level")) or 0; ol = num((((x.get("round_start_health") or {}).get("player_status") or {}).get((mi.get("opponent") or {}).get("name")) or {}).get("xp")) or 0
        full = w is not None and wr is not None and len(U) >= max(3, lv - 2) and sum(key(u["unit"]) in COST for u in op) >= max(3, ol - 2)
        o[s] = [w, num((m.get("xp") or {}).get("level")), num(m.get("gold")), num(m.get("health")), sum(z > 1 for _, z in U) if b else None, sum(z == 1 and COST[k] < 4 for k, z in U) if b else None, len(U) if b else None,
                round(sum(v for k, v in (x.get("scouting_duration") or {}).items() if k and k != me) / 1000, 1), round((t - t0) / 1000) if t else None, max(0, (x.get("rerolls") or 0) - 1), sum(z > 1 and COST[k] > 3 for k, z in U) if b else None, pair4(U, x) if b else None, round(wr * 100) if full else None]
    return o, t0
class Stop(Exception): pass
def ver(p):
    """版本代號 → 19.x。16240＝19.1、16250＝19.2；之後的代號怎麼跳不知道（跨年可能變 17xxx），沒見過的用現在的正式服版本"""
    k = {1624: "19.1", 1625: "19.2"}.get(p // 10)
    return k or re.match(r"\d+\.\d+", json.loads((H.parent / "guide/live_state.json").read_text())["patch"])[0]
def page(pw, name, tag):
    """開一次玩家頁，回傳 (第 19 季積分場清單, 這一季的段位 [時間, 段位, 分數, 場數])"""
    b = pw.chromium.launch(); p = b.new_page(viewport={"width": 1400, "height": 1000}); u = lambda k: re.compile(r"^https://ap\.tft\.tools/player/" + k + "$"); got = {}
    try:
        with p.expect_response(u(r"matches/.*/190/1100"), timeout=60000) as a, p.expect_response(u(r"stats2/.*/190/\d+"), timeout=60000) as s:
            r = p.goto(f"https://tactics.tools/player/tw/{urllib.parse.quote(name)}/{urllib.parse.quote(tag)}", wait_until="commit", timeout=60000)
            if not r or r.status != 200: raise Stop(f"玩家頁打不開 {r and r.status}")
        for k, w in (("matches", a), ("stats2", s)):
            if w.value.status != 200: raise Stop(f"對局清單被擋 {w.value.status}")
            got[k] = w.value.json()
        if not isinstance(got["matches"], list): raise Stop("對局清單的格式變了")
        rk = next((x.get("ranked") for x in got["stats2"]["playerInfo"]["setsRanks"] if x["set"] == 190), None)
        return got["matches"], rk
    finally: b.close()
def main(ids):
    from playwright.sync_api import sync_playwright, Error
    f = H / "games.json"; J = json.loads(f.read_text()); old = {(g["o"], g["ts"]): g for g in J["games"]}; new = []
    with sync_playwright() as pw:
        for n_, a in enumerate(ids):
            o, rid = a.split("=", 1); n, t = rid.rsplit("#", 1)
            if n_: time.sleep(5)
            try: ms, rk = page(pw, n, t)
            except Error as e: raise Stop("玩家頁打不開 " + str(e).split("\n")[0][:80])
            ms = [m for m in ms if m["queueId"] == 1100 and m["info"].get("units")]
            def find(m):   # 差一分鐘也算同一場（一場至少打二十分鐘，不會撞）
                k = m["dateTime"] // 60000 * 60000; return next((old[(o, k + d)] for d in (0, -60000, 60000) if (o, k + d) in old), None)
            hit = [(m, find(m)) for m in ms]   # 認場只用結束的那一分鐘，不存對局編號
            have = [(m, g) for m, g in hit if g]
            if any(g["o"] == o for g in old.values()) and len(have) < min(20, len(ms)): raise Stop(f"{o} 跟手上的場對不起來（{len(have)} 場）")
            if any(m["info"]["placement"] != g["p"] for m, g in have): raise Stop(f"{o} 有場的名次跟手上的不一樣")
            for m, g in hit:
                if g: continue
                U = [(key(u["id"]), u["tier"], [re.sub("^DA_", "", z) for z in u["items2"]]) for u in m["info"]["units"]]
                new.append({"o": o, "ts": m["dateTime"] // 60000 * 60000, "p": m["info"]["placement"], "lv": m["info"]["level"], "pt": ver(m["patch"]), "c": comp(U),
                            "t0": round((m["dateTime"] - m["duration"] * 1000 + 64e3) / 1000) * 1000})   # 開場時間；+64 秒是跟舊資料對齊（343 場量的），看錄影連結用
            if o == "m" and rk:
                J["rank"] = f"{rk[1]} {rk[2]} LP"
                S_ = lambda s: ({"MASTER I": 1, "GRANDMASTER I": 1, "CHALLENGER I": 1}.get(s.rsplit(" ", 2)[0], 0), int(s.split()[-2]))
                if S_(J["rank"]) > S_(J["peak"]): J["peak"] = J["rank"]
            print(f"{o}：那邊 {len(ms)} 場，最新一場 {time.strftime('%m/%d %H:%M', time.gmtime(max(m['dateTime'] for m in ms) / 1000 + 28800))}；段位更新到 {time.strftime('%m/%d %H:%M', time.gmtime(rk[0] + 28800)) if rk else '？'}")
    for g in new: old[(g["o"], g["ts"])] = g
    if new:   # 沒有新場次就不動檔
        J["games"] = sorted(old.values(), key=lambda g: g["ts"]); J["at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
        f.write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":")))
    print(f"新的 {len(new)} 場，全部 {len(old)} 場，{J.get('rank')}")
if __name__ == "__main__":
    try: main([x for x in sys.argv[1:] if "=" in x and not x.startswith("--")])
    except Stop as e: print("停下來：", e); sys.exit(3)
