#!/usr/bin/env python3
"""某一套陣容裡，某幾隻棋子帶什麼裝（tactics.tools 大師以上，2027-01-01 起代替 MetaTFT 探索功能）。
用法：python3 tools/trend/items.py 要看的棋子,… 整張盤的棋子,…      例：items.py Vayne,Zac Vayne,Zac,Graves,Leona
只開一頁。找不到像的陣容（盤上棋子重疊不到八成）或那隻不到 100 筆就說沒有，不硬湊。結束碼 3＝打不開。"""
import re, sys
from daily import Stop, fetch, key
def main(who, board):
    gs = [g["full"] for g in fetch(trend=False)["c"]["groups"]]; B = set(board)
    def fit(g):
        r = {}
        for u, _, c, _ in g["units"]: r[key(u)] = max(r.get(key(u), 0), c / g["count"])
        return sum(min(1, r.get(k, 0) * 2) for k in B) / len(B)   # 有一半以上的場放這隻就算滿分
    g = max(gs, key=lambda g: (round(fit(g), 2), g["count"])); s = fit(g)
    print(f"最像的一組：{'、'.join(key(x[0]) for x in g['carryUnits'][:3])}，{g['count']} 筆，平均 {g['place']:.2f} 名，盤面重疊 {s:.0%}")
    if s < .8: print("不夠像，當作沒有資料"); return
    it = lambda i: re.sub("^DA_", "", i)
    for w in who:
        a = [x for x in g["unitItems"] if key(x["unitId"]) == w and x["count"] >= 100 and "Component" not in x["itemId"]]; b = [x for x in g["unitItemPairs"] if key(x["unitId"]) == w and x["count"] >= 100]
        if not a: print(w, "場數不夠"); continue
        print(w, "單件（筆數、平均名次）：", "  ".join(f"{it(x['itemId'])} {x['count']} {x['place']:.2f}" for x in sorted(a, key=lambda x: -x["count"])[:8]))
        print(w, "兩件一起：", "  ".join(f"{'+'.join(map(it, x['items']))} {x['count']} {x['place']:.2f}" for x in sorted(b, key=lambda x: -x["count"])[:6]))
if __name__ == "__main__":
    try: main(sys.argv[1].split(","), sys.argv[2].split(","))
    except Stop as e: print("停下來：", e); sys.exit(3)
