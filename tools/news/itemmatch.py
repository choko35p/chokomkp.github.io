#!/usr/bin/env python3
"""影片截圖裡的裝備圖示比對（1920 寬的畫面）。用法：python3 tools/news/itemmatch.py 圖檔.jpg
找到每一條血條，印出底下三格最像哪件裝備和分數。0.66 以上才算數，0.6 上下要自己放大看，更低的寫「看不清楚」。
史提克彈簧刀沒有圖示檔，比不出來。"""
import json, pathlib, sys
import numpy as np
from PIL import Image
R = pathlib.Path(__file__).resolve().parents[2]/"site"; S = 25
def n(a): a = a.astype(float); a -= a.mean(axis=(0, 1)); return a/(np.linalg.norm(a) + 1e-6)
def icons():
    sd = json.loads((R/"data/s19/site-data.json").read_text()); g = sd["gamedata"]; zh = {i["key"]: i["zh"] for i in g["items"] + g["extraItems"] + g["emblems"]}
    T = {k: Image.open(R/f"icons/items/{k}.webp").convert("RGB") for k in zh if (R/f"icons/items/{k}.webp").exists()}
    m = sd["itemSprite19"]; sp = Image.open(R/m["src"].split("?")[0]).convert("RGB"); c = sp.size[0]//m["cols"]
    for k, i in m["map"].items():
        if k in zh: x, y = i % m["cols"]*c, i//m["cols"]*c; T[k] = sp.crop((x, y, x + c, y + c))
    return {zh[k]: n(np.array(v.resize((S, S), 3))[2:-2, 2:-2]) for k, v in T.items()}
def main(f):
    T = icons(); a = np.array(Image.open(f).convert("RGB")).astype(int); g = (a[:, :, 1] > 120) & (a[:, :, 0] < 110) & (a[:, :, 2] < 110); bars = []
    for y in range(150, 760):
        x = 350
        while x < 1560:
            if g[y, x]:
                e = x
                while e < 1560 and g[y, max(x, e - 3):e + 1].any(): e += 1
                if 40 < e - x < 95 and not any(abs(p - x) < 12 and abs(q - y) < 14 for p, q in bars): bars.append((x, y))
                x = e
            x += 1
    for x, y in bars:
        out = []
        for s in range(3):
            d = {}
            for dx in range(-22, 6):
                for dy in range(6, 22):
                    p = a[y + dy + 2:y + dy + S - 2, max(0, x + dx + s*26 + 2):x + dx + s*26 + S - 2]
                    if p.shape != (S - 4, S - 4, 3): continue
                    q = n(p)
                    for k, t in T.items(): d[k] = max(d.get(k, 0), float((q*t).sum()))
            k, v = max(d.items(), key=lambda r: r[1]) if d else ("", 0); out.append((k, v))
        if max(v for _, v in out) >= .66: print((x, y), " | ".join(f"{k} {v:.2f}" if v >= .6 else "看不清楚" if v > .5 else "空" for k, v in out))
if __name__ == "__main__": main(sys.argv[1]) if len(sys.argv) > 1 else print(__doc__)
