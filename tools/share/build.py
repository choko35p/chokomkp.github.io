#!/usr/bin/env python3
"""每套陣容自己的網址（站主 2026-12-24「每套陣容有自己的網址、標題和預覽圖」）
site/c/<名字>/index.html：首頁同一支程式＋這套自己的標題、說明、預覽圖、文字內容；打開就是這套的陣容頁。
site/c/<名字>/og.jpg：1200×630，直接拍本站的棋盤。另外寫 site/sitemap.xml、site/robots.txt。
T 度表評級、棋盤、「怎麼玩」有改就再跑一次：python3 tools/share/build.py（要 playwright＋Chrome）；只改文字加 --no-img。
哪幾套有頁面＝site-data.json 的 sharePages（這支會重寫）。"""
import json, re, sys, html, pathlib, shutil, threading, functools, http.server
R = pathlib.Path(__file__).resolve().parents[2]; S = R/"site"; U = "https://chokomkp.com/"; NM = "巧克力MKP的戰棋研究室"
sp = S/"data/s19/site-data.json"; raw = sp.read_text(); D = json.loads(raw)
CH = {c["key"]: c["zh"] for c in D["gamedata"]["champions"]}
app = (S/"app.js").read_text(); i = app.index("const PLAYN = ")+14; PN, _ = json.JSONDecoder().raw_decode(app[i:])
plain = lambda s: re.sub(r"\[\[(.+?)\]\]", r"\1", s or "")
COST = {c["key"]: c.get("cost") for c in D["gamedata"]["champions"]}
E = lambda s: html.escape(str(s), quote=True)
slug = lambda k: re.sub(r"[^A-Za-z0-9]+", "-", k)
cs = [c for c in D["comps"] if c["status"] == "ready" and c.get("tier") and not c.get("hidden")]
ids = [c["id"] for c in cs]; assert len({slug(k) for k in ids}) == len(ids), "網址重複"
if D.get("sharePages") != ids:
    D["sharePages"] = ids; sp.write_text(json.dumps(D, ensure_ascii=False, separators=(",", ":")))
base = (S/"index.html").read_text(); C = S/"c"; keep = {slug(k) for k in ids}
if C.exists():
    for x in C.iterdir():
        if x.name not in keep: shutil.rmtree(x)
def main_lv(c):
    ls = [int(k[2:]) for k, b in c["boards"].items() if b and b.get("status") == "ok" and b.get("units")]
    return c.get("ownerMain") if c.get("ownerMain") in ls else c.get("rerollLevel") if c.get("rerollLevel") in ls else next((x for x in ({1: 5, 2: 6, 3: 7, 4: 8, 5: 9}.get(COST.get(c["carrier"])), 8, 9, 10, 7, 6, 5) if x in ls))
def play(c):
    for k in (c["id"], c["id"].split("__")[0]):
        x = PN.get(k) or {}
        if x.get("base"): return {**PN[x["base"]], "txt": x.get("txt")}
        if "sum" in x: return x
    return {}
def page(c):
    k = slug(c["id"]); url = f"{U}c/{k}/"; p = play(c); lv = main_lv(c)
    us = "、".join(CH.get(u["key"], u["key"]) for u in c["boards"][f"lv{lv}"]["units"] if u.get("key"))
    title = f"{c['name']}怎麼玩（S19 聯盟戰棋 {c['tier']} 級）｜{NM}"
    desc = ((plain(p.get("txt")) + " " if p.get("txt") else "") + plain(p.get("sum")) or c.get("oneLiner") or "")[:110] + (f"　{lv} 等從這些挑：{us}。" if sum(1 for x in c["boards"][f"lv{lv}"]["units"] if x.get("key")) > lv else f"　{lv} 等盤：{us}。")
    st = c.get("stats") or {}
    li = lambda t, xs: f"<h3>{t}</h3><ul>" + "".join(f"<li>{E(plain(x))}</li>" for x in xs) + "</ul>" if xs else ""
    body = f"<h2>{E(c['name'])}</h2><p>{E(c['tier'])} 級" + (f"・均名 {st['avg']}" if st.get("avg") else "") + f"</p><p>{E(desc)}</p>" + li("什麼時候玩", p.get("go")) + li("什麼時候別玩", p.get("no")) + \
        "".join(f"<h3>{t}</h3><p>{E(plain(p[f]))}</p>" for f, t in (("s2", "2 階段"), ("s3", "3 階段"), ("s4", "4 階段"), ("s5", "5 階段以後"), ("stop", "抽到什麼就停")) if p.get(f))
    h = base
    def r(a, b):
        nonlocal h
        assert h.count(a) == 1, a; h = h.replace(a, b)
    r("<title>巧克力MKP的戰棋研究室</title>", f"<title>{E(title)}</title>\n<base href=\"/\">")
    old = "聯盟戰棋選陣速查與陣容研究：這版玩什麼、這局能玩什麼、什麼時候該轉陣。"
    r(f'<meta name="description" content="{old}">', f'<meta name="description" content="{E(desc)}">')
    r(f'<meta property="og:title" content="{NM}">', f'<meta property="og:title" content="{E(title)}">')
    r(f'<meta property="og:description" content="{old}">', f'<meta property="og:description" content="{E(desc)}">')
    r(f'<meta property="og:image" content="{U}icon-512.png">', f'<meta property="og:image" content="{url}og.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">')
    r(f'<meta property="og:url" content="{U}">', f'<meta property="og:url" content="{url}">'); r(f'<link rel="canonical" href="{U}">', f'<link rel="canonical" href="{url}">')
    r('<meta name="twitter:card" content="summary">', '<meta name="twitter:card" content="summary_large_image">')
    r('<p id="loading" class="muted" style="padding:24px 0">資料載入中…</p>', f'<div id="loading" style="padding:24px 0">{body}</div>')
    r('<script src="app.js"></script>', f'<script>history.replaceState(null,"","/#c-{k}")</script>\n<script src="app.js"></script>')
    d = C/k; d.mkdir(parents=True, exist_ok=True); (d/"index.html").write_text(h)
for c in cs: page(c)
fixed = ["", "guide/", "s19/", "pros/", "matches/", "focus/", "learn/"]
(S/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{U}{x}</loc></url>\n" for x in fixed + [f"c/{slug(k)}/" for k in ids]) + "</urlset>\n")
(S/"robots.txt").write_text(f"User-agent: *\nDisallow: /stats\nDisallow: /e/\n\nSitemap: {U}sitemap.xml\n")
print(len(cs), "套")
if "--no-img" in sys.argv: sys.exit()
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(H, directory=str(S))); threading.Thread(target=srv.serve_forever, daemon=True).start()
CSS = """#ogc{position:fixed;inset:0;z-index:99999;width:1200px;height:630px;background:#1b1a19;color:#f3efe9;display:grid;grid-template-columns:680px 1fr;gap:28px;align-items:center;padding:30px 36px 74px 36px;box-sizing:border-box;border-top:10px solid #dc6b4f}
#ogc .board{zoom:1.1;margin:0!important;max-width:none!important}#ogc h1{font-size:54px;line-height:1.2;margin:18px 0 14px;font-weight:900}#ogc h1 .ico{display:none}
#ogc .t{display:inline-grid;place-items:center;width:92px;height:92px;border-radius:10px;font:900 64px/1 var(--num);color:#fff}#ogc .q{font-size:25px;line-height:1.5;margin:0;color:#d8d0c6}
#ogc footer{position:absolute;left:36px;right:36px;bottom:20px;display:flex;align-items:center;gap:14px;font-size:25px;font-weight:700}#ogc footer img{width:44px;height:44px;border-radius:8px;background:#fbeee0}#ogc footer span{margin-left:auto;color:#e9a48f}"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"]); q = b.new_page(viewport={"width": 1200, "height": 630}, color_scheme="dark")
    q.goto(f"http://127.0.0.1:{srv.server_port}/"); q.wait_for_selector(".tcard, .tc-nm", timeout=30000); q.add_style_tag(content=CSS)
    for c in cs:
        k = slug(c["id"]); p = play(c)
        s = ""
        for x in re.split(r"(?<=[。])", (plain(p.get("txt")) or plain(p.get("sum")) or c.get("oneLiner") or "")):
            if s and len(s+x) > 62: break
            s += x
        q.evaluate("h=>{document.querySelector('#ogc')?.remove();location.hash=h}", "c-"+k); q.wait_for_function("n=>document.querySelector('#detail h2')&&!document.querySelector('#detail').hidden&&document.querySelector('#detail .board')&&document.querySelector('#detail h2').textContent.includes(n)", arg=c["name"].split("（")[0], timeout=15000)
        q.evaluate("""([n,t,s])=>{const g=document.createElement('div');g.id='ogc';const col={S:'#d4553d',A:'#e08a3c',B:'#c9a43a',C:'#8c8c86',D:'#77716a'}[t];
          const l=document.createElement('div');l.append(document.querySelector('#detail .board').cloneNode(true));const r=document.createElement('div');
          r.innerHTML='<b class="t" style="background:'+col+'"></b><h1></h1><p class="q"></p>';r.children[0].textContent=t;r.children[1].textContent=n;r.children[2].textContent=s;
          const f=document.createElement('footer');f.innerHTML='<img src="/assets/brand/choko-c-lab-c5.svg" alt="">巧克力MKP的戰棋研究室<span>chokomkp.com</span>';g.append(l,r,f);document.body.append(g)}""", [c["name"], c["tier"], s])
        q.evaluate("()=>document.fonts.ready"); q.wait_for_timeout(120); q.screenshot(path=str(C/k/"og.jpg"), type="jpeg", quality=82)
    b.close()
print("預覽圖", sum(1 for _ in C.glob("*/og.jpg")), "張", sum(x.stat().st_size for x in C.glob("*/og.jpg"))//1024, "KB")
