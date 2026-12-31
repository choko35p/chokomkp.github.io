"""搜尋檢查（先 cd site && python3 -m http.server 8123）
python3 tools/search/check.py 字…    看首頁、速查、全站各給什麼
python3 tools/search/check.py --all  正式名稱和 words.json 的 done 全部跑一遍，有退步就結束碼 1"""
from playwright.sync_api import sync_playwright
import glob, json, os, sys
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../..")
EX = (sorted(glob.glob("/opt/pw-browsers/chromium-*/chrome-linux*/chrome")) + ["/usr/bin/google-chrome"])[0]
MERGED = {"5離子", "心鋼慨影", "好運95", "四殺戮犽宿犽凝"}
OPEN = '[...document.querySelectorAll("button")].find(b=>/搜尋/.test(b.textContent)&&b.closest("nav,header,.nav"))?.click()'
MISS = 'document.querySelector(".fd-out > .muted")?.textContent.startsWith("找不到") || false'
SET = 'q=>{const i=document.querySelector("dialog.fd input");i.value=q;i.dispatchEvent(new Event("input"));return document.querySelector(".fd-out").innerText}'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=EX); g = b.new_page(viewport={"width": 1400, "height": 900}); errs = []; g.on("pageerror", lambda e: errs.append(str(e)))
    g.goto("http://127.0.0.1:8123/"); g.wait_for_timeout(4000)
    if sys.argv[1:] == ["--all"]:
        d = json.load(open(R + "/site/data/s19/site-data.json")); w = json.load(open(R + "/site/data/s19/wiki.json")); W = json.load(open(R + "/tools/search/words.json"))
        names = {x["zh"] for k in ("champions", "components", "items", "emblems", "traits") for x in d["gamedata"][k]} | {a["name"] for a in w["augments"]} | {c["name"] for c in d["comps"] if not c.get("hidden") and c.get("status") == "ready" and c.get("tier")}
        g.evaluate(OPEN); g.wait_for_timeout(1500)
        bad = [n for n in names - MERGED if n not in g.evaluate(SET, n)]
        back = [q for q in W["done"] if (g.evaluate(SET, q), g.evaluate(MISS))[1]]
        print("正式名稱", len(names), "個，搜不到自己：", bad, "\n以前處理過又找不到：", back, "\n程式錯誤：", errs); sys.exit(1 if bad or back or errs else 0)
    for q in sys.argv[1:]:
        r = []; g.evaluate('document.querySelector("dialog.fd")?.close?.()')
        g.fill("#hq-q", q); g.wait_for_timeout(250); r.append(g.inner_text(".hq-sug")); g.fill("#hq-q", "")
        g.evaluate('location.hash="#picker"'); g.wait_for_timeout(200); g.fill("#picker-q", q); g.wait_for_timeout(250); r.append(g.inner_text("#picker .qk-sug")); g.fill("#picker-q", "")
        g.evaluate(OPEN); g.wait_for_timeout(200); g.fill("dialog.fd input", q); g.wait_for_timeout(350); r.append(g.inner_text(".fd-out"))
        print("【" + q + "】"); [print("   ", n, "：", (x or "—").replace("\n", " ")[:220]) for n, x in zip(("首頁", "速查", "全站"), r)]
