#!/usr/bin/env python3
"""抓巧克力自己的對局 → games.json（只留他自己的盤面數字，沒有對手、沒有對局編號、沒有帳號）。
用法：python3 tools/coach/collect.py 'm=名字#標籤' 'a=名字#標籤'
  m＝大號、a＝小號。帳號從每日工作的說明拿，不要寫進這個專案。
已經有的場不會重抓。間隔 1.3 秒；遇到 429、403 就停，下次再接著抓。"""
import json, re, sys, time, pathlib, urllib.request, urllib.parse, urllib.error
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
def get(u):
    return json.loads(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=90).read())
def main(ids, raw=None):
    f = H / "games.json"; J = json.loads(f.read_text()) if f.exists() else {"games": []}; old = {(g["o"], g["ts"]): g for g in J["games"]}; new = rnd = 0; stop = False
    for a in ids:
        o, rid = a.split("=", 1); n, t = rid.rsplit("#", 1)
        try: P = json.loads(pathlib.Path(raw, {"m": "main", "a": "alt"}[o] + ".json").read_text()) if raw else get(f"https://api.metatft.com/public/profile/lookup_by_riotid/tw2/{urllib.parse.quote(n)}/{urllib.parse.quote(t)}?source=full_profile&tft_set=TFTSet19")
        except urllib.error.HTTPError as e: print("對局清單抓不到", o, e.code); continue
        if o == "m": J["rank"] = P["ranked"]["rating_text"]; J["peak"] = P["ranked"]["peak_rating"]
        ms = [m for m in P["matches"] if m["queue_id"] == 1100 and (m.get("summary") or {}).get("units")]
        for m in ms:
            i = (o, m["match_timestamp"] // 60000 * 60000)   # 認場只用結束的那一分鐘，不存對局編號（連算過的編號也不存）
            if i not in old:
                U = [(key(u["character_id"]), u["tier"], [re.sub("^DA_", "", z) for z in u["itemNames"]]) for u in m["summary"]["units"]]
                old[i] = {"o": o, "ts": i[1], "p": m["placement"], "lv": m["summary"].get("level"), "pt": m["patch"], "c": comp(U)}; new += 1
        for g in P["app_matches"]:   # 逐回合：用結束時間對到同一場
            ct = g["created_timestamp"]; c = sorted((abs(m["match_timestamp"] - ct - 1e5), (o, m["match_timestamp"] // 60000 * 60000)) for m in ms if -12e4 <= m["match_timestamp"] - ct <= 13e5)
            if not c or len(c) > 1 and c[1][0] - c[0][0] < 4e5: continue
            q = old[c[0][1]]
            if "r" in q or stop: continue
            try:
                if raw: d = json.loads(pathlib.Path(raw, "raw", {"m": "main_", "a": "alt_"}[o] + g["uuid"] + ".json").read_text())
                else: d = get(g["match_data_url"]); time.sleep(1.3)
                r, t0 = rounds(d); q["r"] = r if len(r) > 7 else {}; q["t0"] = t0 and t0 // 1000 * 1000; rnd += 1
            except urllib.error.HTTPError as e:
                print("逐回合停下來", e.code); stop = e.code in (403, 429)
            except (OSError, ValueError) as e: print("這場讀不到", type(e).__name__)
        time.sleep(0 if raw else 1.3)
    J["games"] = sorted(old.values(), key=lambda g: g["ts"]); J["at"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    f.write_text(json.dumps(J, ensure_ascii=False, separators=(",", ":"))); print(f"新的 {new} 場、逐回合 {rnd} 場，全部 {len(old)} 場，{J.get('rank')}")
if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if "=" in x and not x.startswith("--")]; r = next((x[6:] for x in sys.argv if x.startswith("--raw=")), None); main(a, r)
