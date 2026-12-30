"""「該學誰」一篇（#study-who）：節奏、增幅、陣容、名次、跟巧克力的差別全部放一起。
站主 2026-12-30：「把節奏、陣容、平均名次綜合起來去看，我才知道要挑誰的節奏、誰的陣容…不要全部分開一篇篇」。
原本的上分效率、打法、節奏、雲弈盃四篇併進來，舊連結都會帶到這篇。數字在 kit.json、stats.json，不手寫。"""
import sys
COMPS = ["s19pbe_renegade_graves__qiyana", "s19_edm_jax_reroll", "s19_too_fast_kayle", "s19pbe_aurora_locke", "s19_full_rock_music_idol__fx_omx5wfkwc", "s19pbe_choreo_ahri_nidalee__ahri__fx_omx5t6opu", "s19_league_of_draaaaven", "s19pbe_encore_yuumi", "custom19_mxprstiv", "s19_full_ionic_spark", "s19_classic_jhin", "s19_monkey_kong"]
def verdict(r):
    """要不要學：0 整套、1 挑幾套、2 先看看。只看同一套陣容打得比大師以上好多少，還有誤差多大"""
    good = [c for c in r.get("co", []) if c[1] >= 8 and c[3] - c[2] >= .4]
    return (0 if r["gn"] >= 90 and r["r"] + r["re"] < 0 else 1 if good and r["gn"] >= 25 else 2), good
def say(r, nm, own=0):
    v, g = verdict(r); s = "、".join(nm(c[0]) for c in g[:3]); bad = [c for c in r.get("co", []) if c[1] >= 8 and c[2] - c[3] >= .5]; big = [c for c in r.get("co", []) if c[1] >= 30 and c[3] - c[2] >= .15]
    if v == 0: return [0, f"同一套陣容平均比大師以上好 {abs(r['r']):.1f} 名，前一半、後一半的場都比較好，不像運氣。" + (f"只有{nm(bad[0][0])}不要學。" if bad else "")]
    if v == 1: return [1, f"{s}打得比別人好。" + ("其他陣容比別人差，不要整套照抄。" if r["r"] - r["re"] > 0 else "其他陣容沒有比較好，不用整套照抄。" if r["r"] > .1 else "其他陣容跟大家差不多。")]
    if big: return [1, f"{nm(big[0][0])}打了 {big[0][1]} 場，比別人好 {big[0][3] - big[0][2]:.1f} 名。只練這套的話看他，其他陣容先看別人。"]
    if r["gn"] < 40 and own: return [2, "這段場數太少，名次先不看。他怎麼想，看他那篇長文。"]
    if r["gn"] >= 40 and r["r"] <= -.3: return [1, f"每一套都只打幾場，看不出哪套最會。全部加起來比大師以上好 {abs(r['r']):.1f} 名，可以看他開局怎麼選陣容。"]
    return [2, "這段場數太少，先看影片就好。" if r["gn"] < 40 else "這段沒有哪一套特別突出，先看別人。"]
def arts(D, tok, ch, comp, KIT, NM, RPV):
    P = KIT["p"]; me = P["choko"]; C = []
    for q in COMPS:
        comp(q); L = []
        for i, r in P.items():
            for c in r.get("co", []):
                if i != "choko" and c[0] == q and c[1] >= 8 and c[3] - c[2] >= .2: L.append([c[1] * (c[2] - c[3]) / (c[1] + 12), i, c[1], c[2], RPV.get((i, q))])
        b = next(c[3] for r in P.values() for c in r.get("co", []) if c[0] == q); m = me["ca"].get(q)
        C.append(dict(c=q, b=b, me=m if m and m[0] >= 3 else None, p=[x[1:] for x in sorted(L, key=lambda x: x[0])[:6]]))
    from who import WHO
    a = dict(WHO); a["who"] = f"{sum(r.get('gn', 0) >= 20 for i, r in P.items() if i != 'choko')} 位高手，12/18～12/30"; a["heads"] = [ch(x) for x in a["heads"]]; a["comps"] = [c for c in C if c["p"]]
    for x in a["pairs"]:
        for i, q in x["comps"]: comp(q)
    cup = sorted(D["cup"].values(), key=lambda r: r["avg"]); own = {D["cup"][str(q["cup"])]["name"]: q["id"] for q in sys.modules["people"].P if q.get("cup")}
    a["secs"] = [dict(h="國服高手", b=[["p", "國服查不到對戰紀錄，只能看比賽。這是雲弈盃 S6 12/26 到 12/28 的搶分賽，每人 9 場，拿來認識人就好。"], ["cup", [[r["name"], r["n"], r["avg"], r["t4"], r["win"], r.get("url"), own.get(r["name"])] for r in cup]]])] + a["secs"]
    return [a]
