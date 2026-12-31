#!/usr/bin/env python3
"""增幅圖先上好色（銀／金／稜鏡／三色都有）存成一張圖，網站直接貼，不在手機上現場混色。

原因（站主 2026-12-31「手機的圖片怎麼都加載不出來」）：以前 app.js 用 background-blend-mode＋filter 現場上色，
iPhone 的 Safari 會整格不畫，增幅圖全部變空框。

什麼時候跑：只要 site/icons/s19/items.webp 換過就要跑一次，然後跟新圖一起提交。
    python3 tools/aug_tint.py          # 產生 site/icons/s19/augs-<items.webp 的雜湊前 8 碼>.webp，刪掉舊的
    python3 tools/aug_tint.py --check  # 只檢查：現在資料用的那張在不在，不在就結束碼 1
版面：上到下四塊（1 銀、2 金、3 稜鏡、4 三色），每塊的格子排法跟 items.webp 一樣（20 欄 16 列）。
只放真的會用到的（稀有度＋哪一格），其他留透明；app.js 在下面墊 items.webp 原圖，缺格或載不到時會看到沒上色的圖，不會空框。
"""
import glob, hashlib, json, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "site")
D19 = os.path.join(ROOT, "icons", "s19")
CELL, COLS, ROWS = 64, 20, 16
# 跟原本 CSS 的漸層同色：(角度向量用 135deg、100deg；數字是位置)
STOPS = {1: (180, [("d3e2f4", 0), ("aebfd6", 1)]), 2: (180, [("d6a238", 0), ("c4861a", 1)]),
         3: (135, [("ff9fe6", .12), ("b894ff", .42), ("7fe0ff", .68), ("fff2a8", .92)]),
         4: (100, [("c3d3e8", 0), ("c3d3e8", .33), ("cc952a", .3301), ("cc952a", .66), ("b894ff", .6601), ("b894ff", 1)])}


def gradient(deg, stops):
    a = np.radians(deg); dx, dy = np.sin(a), -np.cos(a)
    y, x = np.mgrid[0:CELL, 0:CELL] + .5 - CELL / 2
    t = (x * dx + y * dy) / (CELL * (abs(dx) + abs(dy))) + .5
    cols = np.array([[int(c[i:i + 2], 16) for i in (0, 2, 4)] for c, _ in stops], float)
    return np.stack([np.interp(t, [p for _, p in stops], cols[:, k]) for k in range(3)], -1) / 255


def main():
    src = os.path.join(D19, "items.webp")
    tag = hashlib.sha256(open(src, "rb").read()).hexdigest()[:8]
    out = os.path.join(D19, f"augs-{tag}.webp")
    wiki = json.load(open(os.path.join(ROOT, "data/s19/wiki.json")))
    if "--check" in sys.argv:
        want = wiki["sprite"]["src"].split("v=")[-1]
        ok = want == tag and os.path.exists(out)
        print("增幅上色圖", "OK" if ok else f"要重跑 tools/aug_tint.py（資料用 {want}，圖是 {tag}）"); sys.exit(0 if ok else 1)
    im = np.asarray(Image.open(src).convert("RGBA")).astype(float) / 255
    assert im.shape[:2] == (ROWS * CELL, COLS * CELL), im.shape
    R = {"銀": 1, "金": 2, "稜鏡": 3, "銀色": 1, "金色": 2}
    pairs = {(a["tier"], a["sp"]) for a in wiki["augments"] if a.get("sp") is not None and a.get("tier") in (1, 2, 3)}
    # 沒收在小百科、但陣容頁、高手 RP、實況有用到的也要有；RP、實況是陣列：[名字, 選點, 稀有度, 圖, 第幾格]
    def walk(o):
        if isinstance(o, dict):
            if o.get("rarity") in R and isinstance(o.get("sp"), int): pairs.add((R[o["rarity"]], o["sp"]))
            for v in o.values(): walk(v)
        elif isinstance(o, list):
            if len(o) == 5 and isinstance(o[2], str) and o[2] in R and isinstance(o[4], int): pairs.add((R[o[2]], o[4]))
            for v in o: walk(v)
    for f in ("site-data", "rp", "vods"): walk(json.load(open(os.path.join(ROOT, f"data/s19/{f}.json"))))
    # 同一張圖有好幾種稀有度的（特性參天 I／II／III）另外做三色版
    pairs |= {(4, i) for i in {i for _, i in pairs} if len({t for t, j in pairs if j == i}) > 1}
    sheet = np.zeros((ROWS * CELL * 4, COLS * CELL, 4))
    for t, i in pairs:
        r, c = i // COLS * CELL, i % COLS * CELL
        cell = im[r:r + CELL, c:c + CELL]
        lum = cell[..., :3] @ [.3, .59, .11]
        y = (t - 1) * ROWS * CELL + r
        sheet[y:y + CELL, c:c + CELL, :3] = np.clip(lum[..., None] * gradient(*STOPS[t]) * 1.5, 0, 1)
        sheet[y:y + CELL, c:c + CELL, 3] = cell[..., 3]
    for f in glob.glob(os.path.join(D19, "augs-*.webp")): os.remove(f)
    Image.fromarray((sheet * 255).round().astype("uint8")).save(out, quality=75, method=6)
    print(os.path.basename(out), os.path.getsize(out) // 1024, "KB；", len(pairs), "格")


if __name__ == "__main__": main()
