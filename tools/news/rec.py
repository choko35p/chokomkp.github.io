#!/usr/bin/env python3
"""影片作者本人的戰績 → rec_<代號>.json（快報的 rec 區塊用）。站主 2026-12-30：「他的戰績跟分析你要在這種影片下面列出來才有證據阿」
用法：python3 tools/news/rec.py 個人頁.json 逐回合資料夾或- 輸出代號 伺服器代碼(kr) 伺服器名(韓服) 查的時間 陣容代號或all或u:棋子 版本(19.2或all) [影片那場的對局編號或-] [台灣時間 起~迄，例 "12/23 21:45~12/27 00:02"]
個人頁＝MetaTFT 的 lookup_by_riotid（source=full_profile）。原始檔只在本機用，不放進專案；輸出只有名次、等級、分數、結尾盤、各階段幾勝幾敗，沒有對手。
陣容用 tools/coach/collect.py 的 comp() 分，跟 T 度表大約九成一樣。"""
import datetime, glob, gzip, json, pathlib, re, sys, urllib.parse
H = pathlib.Path(__file__).parent; sys.path.insert(0, str(H.parent/"coach"))
from collect import COST, comp, key
gd = json.loads((H.parents[1]/"site/data/s19/site-data.json").read_text())["gamedata"]; IT = {i["key"] for i in gd["items"] + gd["extraItems"] + gd["emblems"]}
FX = {"Oceansong": "BeachPop", "OceanSong": "BeachPop", "Mosher": "Slayer", "IllBeats": "ILLBEATS", "DemonVision": "Rock", "RnB": "RAndB", "KDA": "KDA"}
def ik(i):
    k = re.sub(r"^(DA_|TFT_Item_)", "", i)
    if "Component" in k: return None
    if "Emblem" in k: k = re.sub(r"_?(19)?_?Emblem.*$", "", k); k = FX.get(k, k) + "Emblem"
    for c in (k, k.replace("Artifact_", ""), k.replace("_Radiant", "Radiant"), k.replace("Radiant", "_Radiant"), re.sub(r"_?Radiant$", "", k)):
        if c in IT: return c
ORD = {f"{s}-{r}": s * 10 + r for s in range(1, 9) for r in range(1, 8)}
def stages(d):
    """各階段 [幾, 勝, 敗]；沒寫輸贏的回合看血有沒有掉"""
    sd = d["stage_data"]; sd = json.loads(sd) if isinstance(sd, str) else sd or []; me = d.get("summoner_name"); oc = {}; o = {}; prev = 100; R = {}
    for x in sd: oc = x.get("outcomes") or oc
    for x in sd:
        mi = x.get("match_info") or {}; rt = mi.get("round_type") or {}
        if rt.get("type") == "PVP" and rt.get("stage") in ORD: R[rt["stage"]] = x
    for s in sorted(R, key=ORD.get):
        x = R[s]; r = ((oc.get(s) or {}).get(me) or {}).get("outcome") or (((x.get("match_info") or {}).get("round_outcome") or {}).get(me) or {}).get("outcome"); w = {"victory": 1, "defeat": 0}.get(r)
        try: hp = int((x.get("me") or {}).get("health"))
        except (TypeError, ValueError): hp = None
        if w is None and hp is not None: w = int(hp >= prev)
        prev = hp if hp is not None else prev
        if w is not None: a = o.setdefault(s[0], [int(s[0]), 0, 0]); a[2 - w] += 1
    last = [x for x in sd if len((x.get("matchup_boards") or {}).get("player_board") or []) > 4]
    return [o[k] for k in sorted(o) if k in "2345"], [(key(u["unit"]), int(u["tier"]), u.get("items") or []) for u in last[-1]["matchup_boards"]["player_board"]] if last else []
LOW = {"DIAMOND": "鑽石", "EMERALD": "翡翠", "PLATINUM": "白金", "GOLD": "金牌", "SILVER": "銀牌"}
def main(prof, raw, out, sv, svn, at, want, ver, vid=None, span=None):
    d = json.loads(pathlib.Path(prof).read_text()); app = [(a["created_timestamp"], a["uuid"]) for a in d.get("app_matches") or []]; g = []
    for m in d["matches"]:
        s = m["summary"]; U = [(key(u["character_id"]), u["tier"], u["itemNames"]) for u in s["units"]]
        if m["queue_id"] != 1100 or m["tft_set"] != "TFTSet19" or (ver != "all" and m["patch"] != ver) or (want != "all" and (want[2:] not in {k for k, *_ in U} if want[:2] == "u:" else comp(U) != want)): continue
        t = datetime.datetime.fromtimestamp(m["match_timestamp"] / 1000, datetime.timezone(datetime.timedelta(hours=8)))
        if span and not span.split("~")[0] <= f"{t:%m/%d %H:%M}" <= span.split("~")[1]: continue
        w = None
        if raw != "-" and app:
            gap, u = min((abs(c - m["match_timestamp"]), u) for c, u in app); f = pathlib.Path(raw)/f"{u}.json.gz"
            if gap < 25 * 6e4 and f.exists():
                w, fin = stages(json.load(gzip.open(f)))
                if len({k for k, *_ in U}) < 5: U = fin   # 結尾盤壞掉的場，用最後一回合的盤
        U = sorted(((k, t, [i for i in map(ik, its) if i]) for k, t, its in U if k in COST), key=lambda u: (-len(u[2]), -u[1], -COST[u[0]]))
        rt = (s.get("player_rating") or "").split(); tier = {"CHALLENGER": "菁英", "GRANDMASTER": "宗師", "MASTER": "大師"}.get(rt[0] if rt else "") or (f"{LOW.get(rt[0], rt[0])} {rt[1]}" if rt else "")
        x = dict(t=f"{t.month}/{t.day} {t:%H:%M}", p=m["placement"], lv=s["level"], r=f"{tier} {rt[-2]} 分" if len(rt) > 1 else "", m=m["riot_match_id"], u=U)
        if w: x["w"] = w
        if m["riot_match_id"] == vid: x["v"] = 1
        g.append(x)
    g.sort(key=lambda x: -x.get("v", 0)); rid = d["summoner"]["riot_id"]; n, tag = rid.rsplit("#", 1)
    (H/f"rec_{out}.json").write_text(json.dumps(dict(id=rid, sv=svn, at=at, url=f"https://www.metatft.com/player/{sv}/{urllib.parse.quote(n, safe='')}-{urllib.parse.quote(tag, safe='')}", g=g), ensure_ascii=False, separators=(",", ":")))
    print(out, len(g), "場 平均", round(sum(x["p"] for x in g) / len(g), 2), "前四", sum(x["p"] <= 4 for x in g), "有逐回合", sum("w" in x for x in g))
if __name__ == "__main__": main(*sys.argv[1:])
