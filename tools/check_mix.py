#!/usr/bin/env python3
"""上線前檢查：同一套拆出來的兩套（爵士阿璃／爵士狸貓、射手汎／葛汎）有沒有標反。有就印出來、結束碼 1，不准上線。
站主 2026-12-30：「他這場明明就不是爵士阿璃是狸貓，為甚麼會弄錯」→ 重播程式最後用「還沒拆開」的舊分類蓋掉正確的，76 場標錯。
看重播、直播存檔、對戰紀錄（含轉職加分）。用法：python3 tools/check_mix.py [site/data/s19 資料夾]"""
import json, pathlib, sys
S = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parents[1]/"site/data/s19"
J = lambda f: json.loads((S/f).read_text())
A, V = "s19pbe_choreo_ahri_nidalee__ahri", "s19_full_rock_music_idol"; LI, GR = A + "__fx_omx5t6opu", V + "__fx_omx5wfkwc"
# (主C, 拆出來那套, 名字, 這幾隻都在就一定是它)
RULE = [("Ahri", LI, "爵士狸貓", {"Yuumi", "Illaoi", "Lucian"}), ("Vayne", GR, "葛汎", {"Graves", "Pyke", "Zac", "Taric"})]
# 主C 不是這兩套的陣容，三隻都在也可能是對的（例：心鋼阿璃編舞轉、六重裝汎）
OK = lambda c: c and ("_emblem" in c or c.startswith(("custom19_mx886aoh", "s19pbe_juggernaut_mundo")))
bad = []
def look(where, c, us, tag):
    """us = [(棋子, 幾件裝)]"""
    ks = {k for k, _ in us}
    for car, cid, nm, need in RULE:
        if need <= ks and any(k == car and n >= 2 for k, n in us) and c != cid and not (c or "").startswith(cid + "__tr_") and not OK(c): bad.append(f"{where}　{tag}　標成 {NM.get(c, c)}，盤是{nm}")
    if c == LI and len(ks & RULE[0][3]) < 2: bad.append(f"{where}　{tag}　標成爵士狸貓，悠咪、伊羅旖、路西恩不到兩隻")
    if c == GR and len(ks & RULE[1][3]) < 3: bad.append(f"{where}　{tag}　標成葛汎，葛雷夫、派克、札克、塔里克不到三隻")
NM = {c["id"]: c["name"] for c in J("site-data.json")["comps"]}; hid = {c["id"] for c in J("site-data.json")["comps"] if c.get("hidden")}
RP = J("rp.json")["games"]; by = {}
for g in RP:
    if g["c"] in hid and "__tr_" in g["c"]: bad.append(f"重播　{g['s']} {g['t'][:16]}　標到已經收掉的 {NM[g['c']]}")
    look("重播", g["c"], [(u[0], len(u[2])) for u in g["u"]], f"{g['s']} {g['t'][:16]}"); by[g["v"], g["p"]] = g["c"]
for c, xs in J("vods.json")["vods"].items():
    for x in xs:
        if (x["v"], x["p"]) in by and by[x["v"], x["p"]] != c: bad.append(f"直播存檔　{x['s']} {x['t']}　放在 {NM.get(c, c)}，重播標的是 {NM.get(by[x['v'], x['p']])}")
for c, xs in J("cases.json")["cases"].items():
    if c in hid: continue
    for x in xs: look("對戰紀錄", c, [(u["key"], len(u["items"])) for u in x["units"]], x["time"][:16])
# 高手專區的直播存檔（12/31 補讀 46 場時差點又標成拆開前的「叛徒葛雷夫」）：帶裝的棋子對得上的一起查，拆開前的舊名字不准出現
OLD = {"s19pbe_renegade_graves", "s19pbe_choreo_ahri_nidalee"}; PG = J("prostr-g.json")["v"]
for v, G in PG.items():
    for x in G:
        if x[2] in OLD: bad.append(f"直播存檔 {v}　第 {x[1]} 名　標成拆開前的 {NM.get(x[2], x[2])}")
print("\n".join(bad[:40])); print("標反的", len(bad), "場"); sys.exit(bool(bad))
