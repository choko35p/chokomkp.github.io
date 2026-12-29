#!/usr/bin/env python3
"""高手的影片和直播存檔 → site/data/s19/provids.json。每天跑一次：python3 tools/prohub/feeds.py
來源都是公開頁面：YouTube 頻道的 RSS＋影片頁、Twitch 頻道的影片頁、B 站搜尋頁。讀不到的那個頻道，保留上次的，不會變空。
只收 S19 開季（2026-12-02）以後的；每人每個平台最多 25 支。被擋（403／412／429／驗證）就停那個平台，不繞過。"""
import json, re, subprocess, time, sys, datetime as dt, urllib.parse, html, pathlib, collections
H = pathlib.Path(__file__).resolve().parent; OUT = H.parents[1]/"site/data/s19/provids.json"
sys.path.insert(0, str(H)); from people import P
UA = "chokomkp-feeds/1.0 (+https://chokomkp.com)"        # 老實報名字，不裝成一般瀏覽器
SINCE = "2026-12-02"; TW = dt.timezone(dt.timedelta(hours=8)); NOW = dt.datetime.now(TW); MAX = 25
stop = set(); note = []
def get(u):
    r = subprocess.run(["curl", "-s", "-L", "-m", "25", "-A", UA, "-H", "Accept-Language: en-US", "-w", "\n%{http_code}", u], capture_output=True, text=True).stdout
    return r[:-4], r[-3:]
day = lambda s: dt.datetime.fromisoformat(s.replace("Z", "+00:00")).astimezone(TW).strftime("%Y-%m-%d %H:%M")
CMD = r"![A-Za-z]\w*"
clean = lambda t: re.sub(r"[\s|·/\-]+$", "", re.sub(rf"(?:[\s,|]*{CMD})+(?=\s*(?:$|[|🟣#]|-\s))", "", t)).strip() or t      # 標題尾巴的 !指令 拿掉，句子中間的留著
def hms(s): s = int(s); return f"{s//3600}:{s%3600//60:02d}:{s%60:02d}" if s >= 3600 else f"{s//60}:{s%60:02d}"
sec = lambda t: sum(int(x)*60**i for i, x in enumerate(reversed(t.split(":")))) if t else 0
def yt(ch):
    if "yt" in stop: return None
    x, c = get(f"https://www.youtube.com/feeds/videos.xml?channel_id={ch}")
    if c in ("403", "429"): stop.add("yt"); return None
    if c != "200": return None
    dur = {}; t, c = get(f"https://www.youtube.com/channel/{ch}/videos"); m = re.search(r"ytInitialData = (\{.*?\});</script>", t, re.S)
    def w(o):
        if isinstance(o, dict):
            if "lockupViewModel" in o:
                q = o["lockupViewModel"]; d = re.search(r'"text": "(\d+:[\d:]+)"', json.dumps(q)); dur[q.get("contentId")] = d and d[1]
            else: [w(v) for v in o.values()]
        elif isinstance(o, list): [w(v) for v in o]
    if m: w(json.loads(m[1]))
    O = []
    for e in re.findall(r"<entry>(.*?)</entry>", x, re.S):
        g = lambda p: html.unescape((re.search(p, e, re.S) or [0, ""])[1])
        i = g(r"<yt:videoId>(.*?)<"); d = day(g(r"<published>(.*?)<")); s = dur.get(i)
        if "/shorts/" in g(r'rel="alternate" href="(.*?)"'): continue
        if d >= SINCE: O.append(dict(s="yt", i=i, t=g(r"<title>(.*?)<"), d=d, l=s, v=int(g(r'views="(\d+)"') or 0), k="r" if not s or sec(s) > 5400 else "v", x=g(r"<media:description>(.*?)</media:description>")[:400]))
    return O
def tw(login):
    if "tw" in stop: return None
    for n in range(4):                       # 這頁有時候只回空殼，再要一次就有
        t, c = get(f"https://www.twitch.tv/{login}/videos")
        if c in ("403", "429"): stop.add("tw"); return None
        O = {}
        def w(o):
            if isinstance(o, dict):
                if o.get("@type") == "VideoObject" and "/videos/" in str(o.get("url")):
                    s = int(re.search(r"PT(\d+)S", o.get("duration") or "PT0S")[1]); i = o["url"].rsplit("/", 1)[1]; d = day(o["uploadDate"])
                    if d >= SINCE and s >= 600: O[i] = dict(s="tw", i=i, t=o["name"], d=d, l=hms(s), v=(o.get("interactionStatistic") or {}).get("userInteractionCount"), k="r")
                [w(v) for v in o.values()]
            elif isinstance(o, list): [w(v) for v in o]
        for m in re.findall(r'<script type="application/ld\+json">(.*?)</script>', t, re.S): w(json.loads(m))
        if O or "VideoObject" in t: return list(O.values())
        time.sleep(3)
    return None
JS = """()=>[...document.querySelectorAll('.bili-video-card')].map(c=>{const a=c.querySelector('a[href*="/video/BV"]'),o=c.querySelector('.bili-video-card__info--owner');return {i:a&&(a.href.match(/BV\\w+/)||[])[0],t:c.querySelector('h3')?.title,d:(c.querySelector('.bili-video-card__info--date')?.innerText||'').replace(/^[ ·]+/,''),u:(o?.href||'').match(/\\d+/)?.[0],n:c.querySelector('.bili-video-card__info--author')?.innerText,v:c.querySelector('.bili-video-card__stats--item')?.innerText.trim(),l:c.querySelector('.bili-video-card__stats__duration')?.innerText}}).filter(x=>x.i)"""
def bdate(s):
    s = s.strip(); m = re.fullmatch(r"(\d+)(分钟|小时)前", s)
    if m: return (NOW - dt.timedelta(**{"minutes" if m[2] == "分钟" else "hours": int(m[1])})).strftime("%Y-%m-%d")
    if s == "昨天": return (NOW - dt.timedelta(days=1)).strftime("%Y-%m-%d")
    m = re.fullmatch(r"(\d+)天前", s)
    if m: return (NOW - dt.timedelta(days=int(m[1]))).strftime("%Y-%m-%d")
    m = re.fullmatch(r"(?:(\d{4})年)?(\d+)月(\d+)日", s)
    if not m: return None
    y = int(m[1] or NOW.year); d = f"{y}-{int(m[2]):02d}-{int(m[3]):02d}"
    return d if d <= NOW.strftime("%Y-%m-%d") else f"{y-1}{d[4:]}"
wan = lambda s: int(float(s[:-1])*1e4) if s and s.endswith("万") else int(re.sub(r"\D", "", s or "") or 0)
def bili(ps):
    from playwright.sync_api import sync_playwright
    R = {}
    with sync_playwright() as p:
        b = p.chromium.launch(); g = b.new_context(locale="zh-CN", viewport=dict(width=1500, height=1600)).new_page()
        for q in ps:
            O = {}
            for kw, ups, must in q["bl"]:
                if "bl" in stop: break
                try:
                    r = g.goto("https://search.bilibili.com/video?" + urllib.parse.urlencode(dict(keyword=kw, order="pubdate")), timeout=45000, wait_until="domcontentloaded")
                    if r.status in (403, 412, 429, 567): stop.add("bl"); break
                    try: g.wait_for_selector(".bili-video-card h3", timeout=9000)
                    except Exception: pass
                    g.wait_for_timeout(700)
                    for x in g.evaluate(JS):
                        d = bdate(x["d"] or "")
                        if not d or d < SINCE or (ups and x["u"] not in ups) or (must and not re.search(must, x["t"] or "", re.I)) or "弹幕版" in x["t"]: continue
                        m = re.search(r"2026年(\d+)月(\d+)日", x["t"]); d = f"2026-{int(m[1]):02d}-{int(m[2]):02d}" if m else d
                        O[x["i"]] = dict(s="bl", i=x["i"], t=x["t"], d=d, l=re.sub(r"^00:(?=\d\d:\d\d$)", "", re.sub(r"^0(?=\d:)", "", x["l"] or "")), v=wan(x["v"]), k="r" if sec(x["l"]) > 5400 else "v", by=x["n"])
                except Exception as e: note.append(f"B站 {kw}：{repr(e)[:80]}")
                g.wait_for_timeout(1500)
            R[q["id"]] = list(O.values())
        b.close()
    return R
if __name__ == "__main__":
    old = json.loads(OUT.read_text())["v"] if OUT.exists() else {}
    acad = yt("UCSSC6hUf_C51zFeH54Qx57Q") or []; bl = bili([p for p in P if p.get("bl")]); V = {}; miss = []
    for p in P:
        i = p["id"]; keep = collections.defaultdict(list); [keep[x["s"]].append(x) for x in old.get(i, [])]; new = {}
        for c in p.get("yt") or []:
            r = yt(c)
            if r is None: miss.append(f"{p['name']} YouTube")
            else: new["yt"] = new.get("yt", []) + r
        if p.get("acad"): new["yt"] = new.get("yt", []) + [dict(x, by="TFTAcademy") for x in acad if re.search(p["acad"], x["t"] + x["x"], re.I)]
        if p.get("tw"):
            r = tw(p["tw"])
            if r is None: miss.append(f"{p['name']} Twitch")
            else: new["tw"] = r
        if bl.get(i): new["bl"] = bl[i]
        out = []
        for s in ("yt", "tw", "bl"):
            m = {x["i"]: x for x in keep[s]}; m.update({x["i"]: x for x in new.get(s, [])})     # 舊的留著：Twitch 一頁只給最新幾支
            now = {x["i"] for x in new.get(s, [])}                                             # Twitch 存檔最短 14 天就被刪：這次頁面上沒有、又超過 14 天的拿掉
            xs = [x for x in m.values() if (s != "tw" or x["i"] in now or (NOW.date() - dt.date.fromisoformat(x["d"][:10])).days <= 14) and not (x.get("v") == 0 and not x.get("l"))]
            out += sorted(xs, key=lambda x: x["d"], reverse=True)[:MAX]
        for x in out: x.pop("x", None); x["t"] = re.sub(r"\s{2,}", " ", clean(x["t"]))
        V[i] = sorted(out, key=lambda x: x["d"], reverse=True); print(p["name"], collections.Counter(x["s"] for x in V[i]), V[i][0]["d"] if V[i] else "沒有", flush=True)
    OUT.write_text(json.dumps(dict(schema="provids/1", at=NOW.strftime("%Y-%m-%d %H:%M"), v=V), ensure_ascii=False, separators=(",", ":")))
    print("總共", sum(map(len, V.values())), "支，", OUT.stat().st_size, "bytes"); print("這次讀不到（留舊的）：", "、".join(miss) or "沒有"); print("被擋的平台：", stop or "沒有", note)
