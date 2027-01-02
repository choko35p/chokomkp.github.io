#!/usr/bin/env python3
"""每篇文章自己的網址（站主 2026-12-24「讓 Google 找得到你」）
原本 60 幾篇文章都藏在 #後面，搜尋引擎只看得到幾個目錄頁。這支把每篇寫成 site/a/<id>/index.html：
同一支程式＋這篇自己的標題、說明、全文文字；打開就是原本那篇文章的畫面。另外寫 site/all/（全站目錄）和 site/sitemap.xml。
文章有改就再跑一次：python3 tools/share/articles.py（tools/news、tools/zine、tools/guide 的 build.py 最後會自動跑）。
site/a/、site/all/、site/sitemap.xml 要跟文章資料一起提交。"""
import json, re, html, pathlib, shutil, datetime, subprocess
R = pathlib.Path(__file__).resolve().parents[2]; S = R/"site"; U = "https://chokomkp.com/"; NM = "巧克力MKP的戰棋研究室"
E = lambda s: html.escape(str(s), quote=True)
load = lambda f: json.loads((S/f).read_text())
slug = lambda k: re.sub(r"[^A-Za-z0-9]+", "-", k)
D = load("data/s19/site-data.json"); G = D["gamedata"]; COMP = {c["id"]: c for c in D["comps"]}
NAME = {}
for kind in ("champions", "traits", "components", "items", "emblems", "extraItems"):
    for x in G.get(kind) or []: NAME.setdefault(x["key"], x["zh"])


def nm(k, ref):
    k = str(k); k2 = k.split(":")[-1]
    for t in ("u", "i", "t"):
        if k2 in (ref.get(t) or {}): return ref[t][k2][0]
    return NAME.get(k2, k2)


def txt(s, ref):
    """[[u:Xayah|剎雅]] → 剎雅"""
    s = re.sub(r"\[\[[^\]|]*\|([^\]]*)\]\]", r"\1", str(s))
    return re.sub(r"\[\[(?:\w:)?([^\]]*)\]\]", lambda m: nm(m[1], ref), s)


def cname(i): return COMP[i]["name"] if i in COMP else ""


def block(b, ref):
    k, *r = b; t = lambda s: E(txt(s, ref)); n = lambda x: E(nm(x, ref))
    P = lambda s: f"<p>{s}</p>" if s else ""
    L = lambda xs: "<ul>" + "".join(f"<li>{x}</li>" for x in xs if x) + "</ul>"
    if k in ("p", "note", "cap"): return P(t(r[0]))
    if k == "choko": return P("巧克力的做法：" + t(r[0]))
    if k == "comps": return P("、".join(E(cname(i)) for i in r[0] if cname(i))) + (P(t(r[1])) if len(r) > 1 and isinstance(r[1], str) else "")
    if k == "items": return L(f"{n(u)}：{'、'.join(n(i) for i in its)}" + (f"。{t(x)}" if x else "") for u, its, x in r[0])
    if k == "board":
        c = COMP.get(r[0].get("comp")) if isinstance(r[0], dict) else None; o = ""
        us = (r[0].get("units") if isinstance(r[0], dict) else None) or ((c or {}).get("boards", {}).get(f"lv{r[0].get('lv')}") or {}).get("units") or []
        us = [n(u["key"]) for u in us if isinstance(u, dict) and u.get("key")]
        if us: o = P(f"{E(c['name']) if c else ''} {r[0].get('lv') or ''} 等棋子：".replace("  ", " ") + "、".join(us))
        return o + (P(t(r[1])) if len(r) > 1 and isinstance(r[1], str) else "")
    if k == "ask": return "<dl>" + "".join(f"<dt>{t(q[0])}</dt><dd>{t(q[1])}{('；不是的話：' + t(q[2])) if len(q) > 2 and q[2] else ''}</dd>" for q in r[0]) + "</dl>"
    if k == "table":
        return "<table><tr>" + "".join(f"<th>{t(x)}</th>" for x in r[0]) + "</tr>" + "".join("<tr>" + "".join(f"<td>{t(x)}</td>" for x in w) + "</tr>" for w in r[1]) + "</table>" + "".join(P(t(x)) for x in r[2:] if isinstance(x, str) and x)
    if k == "hp": return P(t(r[0]["cap"])) + L(f"{q}：{'贏' if z == 'W' else '輸'}，剩 {v} 血（{E(r[0].get('al') or '同一套平均')} {a}）" for q, z, v, a in zip(r[0]["r"], r[0]["wl"], r[0]["me"], r[0]["avg"]))
    if k == "wl": return L(f"{t(a)}：" + "、".join(f"{q} {'贏' if z == 'W' else '輸'}{' ' + n(u) if u else ''}" for q, z, u in gs) for a, gs in r[0]) + (P(t(r[1])) if len(r) > 1 and r[1] else "")
    if k == "bds": return L(f"{t(q['r'])}（{t(q['s'])}，{'贏' if q['w'] == 'W' else '輸'}）：" + "、".join(n(u) + (f" {z} 星" if z else "") + (f"（{'、'.join(n(i) for i in its)}）" if its else "") for u, z, its in q["us"]) + f"。{t(q['t'])}" for q in r[0])
    if k == "rec": q = r[0]; return P(f"{t(q['cap'])}（{E(q['sv'])} {E(q['id'])}，{E(q['at'])} 查）") + L(f"{E(g['t'])} 第 {g['p']} 名，{g['lv']} 等：" + "、".join(n(u) for u, _, _ in g["u"]) for g in q["g"][:q.get("show", 6)])
    if k == "unlock": return L(f"{n(u)}：{t(x)}" for u, x in r[0])
    if k == "vs": return "".join(P(f"<b>{t(x[0])}{'（選這邊）' if len(r) > 2 and r[2] == i else ''}</b>") + L(t(y) for y in x[1]) for i, x in enumerate(r[:2]))
    if k == "vs2": return P(f"{t(r[0][0])}：{t(r[1][0])}") + P(f"{t(r[0][1])}：{t(r[1][1])}")
    if k == "tips": return L(f"{n(a) if ':' not in str(a) or a[:2] in ('u:', 'i:', 't:') else E(a.split(':')[1])}：{t(b_)}。{t(c_)}" for a, b_, c_ in r[0])
    if k == "big": return L(f"{t(a)}{t(b_)} {t(c_)}" for a, b_, c_ in r[0])
    if k == "steps" or k == "swap":
        return (P(t(r[0])) if isinstance(r[0], str) else "") + L("：".join(n(y) if i == 0 and y in NAME else t(y) for i, y in enumerate(x) if y).replace("？：", "？") for x in r[-1])
    if k == "line": return L(f"{t(a)}：" + ("、".join(n(u) for u in us) + "。" if us else "") + t(x) for a, us, x in r[0])
    if k == "rounds": return L("，".join(t(y) for y in x if isinstance(y, str)) for x in r[0])
    if k == "bad": return L(f"別這樣：{t(a)}。{t(b_)}" for a, b_ in r[0])
    if k == "bars":
        unit = r[2] if len(r) > 2 and isinstance(r[2], str) and len(r[2]) <= 3 else ""   # 教學庫、S19 第三個是單位；快報第三個是圖說
        return P(t(r[0])) + L(f"{t(a)}：{t(b_)}{E(unit)}" for a, b_ in r[1]) + "".join(P(t(x)) for x in r[2:] if isinstance(x, str) and x and x != unit)
    if k == "pos": return P(t(r[1])) + (L(f"{E(u.get('name', ''))}：{E(u.get('note', ''))}" for u in r[2].get("units", []) if u.get("note")) if len(r) > 2 and isinstance(r[2], dict) else "")
    if k == "matrix": return "".join(P(f"<b>{n(i)}</b>") + L(f"{n(a)} → {'、'.join(n(m) for m in to)}。{t(x)}" for a, to, x in rows) for i, rows in r[0])
    if k == "cow": return L(["牛站左二：敲到面前哪一個，對面底角的主C 都會飛", "牛站左三：敲到左邊那個才飛得到底角，敲到右邊那個差一格"])
    if k == "cmp": return L(f"{E(cname(i))}：{t(x)}" for i, x in r[0] if cname(i))
    if k == "tiers": return L(f"{t(a)}{('（' + t(d) + '）') if d else ''}：{'、'.join(t(x) for _, x in us)}" for a, d, us in r[0])
    if k == "links": return L(t(b_) + "：" + t(c_) for _, b_, c_ in r[0])
    return ""


def body(a, ref, kind):
    o = f"<h2>{E(a['title'])}</h2>" + (f"<p>{E(txt(a['dek'], ref))}</p>" if a.get("dek") else "")
    if a.get("gist"): o += "<h3>先講結論</h3><ul>" + "".join(f"<li>{E(txt(x, ref))}</li>" for x in a["gist"]) + "</ul>"
    for s in a["secs"]: o += f"<h3>{E(txt(s['h'], ref))}</h3>" + "".join(block(b, ref) for b in s["b"])
    if a.get("check"): o += "<h3>下一場照著做</h3><ul>" + "".join(f"<li>{E(txt(x, ref))}</li>" for x in a["check"]) + "</ul>"
    if a.get("end"): o += f"<p>{E(txt(a['end'], ref))}</p>"
    if a.get("vid") or a.get("url"): o += f"<p>整理自：{E(a['up'])}《{E(a['vt'])}》</p>"
    c = COMP.get(a.get("comp"))
    if c and c["id"] in (D.get("sharePages") or []): o += f"<p><a href=\"/c/{slug(c['id'])}/\">{E(c['name'])}：棋盤、裝備、對戰紀錄</a></p>"
    return o + "<p><a href=\"/all/\">看全部攻略</a></p>"


def head(h, title, desc, url, a=None, date=None):
    """換標題、說明，補分享預覽、正式網址、文章資料"""
    h = re.sub(r"<title>.*?</title>", lambda m: f"<title>{E(title)}</title>", h, count=1, flags=re.S)
    h = re.sub(r'\n?<meta (?:name="description"|property="og:[^"]+"|name="twitter:card")[^>]*>', "", h); h = re.sub(r'\n?<link rel="canonical"[^>]*>', "", h)
    ld = {"@context": "https://schema.org", "@type": "Article", "headline": (a or {}).get("title", title)[:110], "description": desc, "inLanguage": "zh-Hant-TW", "mainEntityOfPage": url,
          "author": {"@type": "Person", "name": "巧克力MKP", "url": "https://www.youtube.com/@choko35-yt"}, "publisher": {"@type": "Organization", "name": NM, "logo": {"@type": "ImageObject", "url": U + "icon-512.png"}}, "image": U + "icon-512.png"}
    if date: ld["dateModified"] = date
    if (a or {}).get("pub"): ld["datePublished"] = a["pub"]
    tags = f"""
<meta name="description" content="{E(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:title" content="{E(title)}">
<meta property="og:description" content="{E(desc)}">
<meta property="og:type" content="{'article' if a else 'website'}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{U}icon-512.png">
<meta name="twitter:card" content="summary">""" + (f"\n<script type=\"application/ld+json\">{json.dumps(ld, ensure_ascii=False)}</script>".replace("</script>\"", "") if a else "")
    return h.replace("</title>", "</title>" + tags, 1)


def make(kind, a, ref, date):
    """kind → (底稿, 相對路徑起點, 開哪個 #, 讀取中那行的樣子, 欄目名)"""
    f, base, hs, load_id, sec = {"news": ("index.html", "/", "#news-", "loading", "戰棋快報"), "s19": ("s19/index.html", "/s19/", "#a/", "s19-loading", "S19 攻略"),
                                 "pros": ("pros/index.html", "/pros/", "#a/", "pr-loading", "高手教學庫")}[kind]
    url = f"{U}a/{a['id']}/"; desc = re.sub(r"\s+", " ", txt(a.get("dek") or a.get("one") or "；".join(a.get("gist") or []), ref))
    if len(desc) < 70 and a.get("gist"): desc += "　" + "；".join(txt(x, ref) for x in a["gist"])
    d = S/"a"/a["id"]; txt_ = body(a, ref, kind); old = (d/"index.html").read_text() if (d/"index.html").exists() else ""
    m = re.search(r'"dateModified": "([\d-]+)"', old)
    if m and txt_ in old: date = m[1]
    h = head((S/f).read_text(), f"{a['title']}｜{'聯盟戰棋高手教學庫' if kind == 'pros' else '聯盟戰棋 S19 攻略'}｜{NM}", desc[:150], url, a, date)
    h = h.replace("<head>", f"<head>\n<base href=\"{base}\">", 1)
    p = re.compile(rf'<p id="{load_id}"[^>]*>.*?</p>', re.S); assert len(p.findall(h)) == 1, load_id
    h = p.sub(lambda m: f'<div id="{load_id}" style="padding:24px 0">{txt_}</div>', h)
    # 程式開始跑之前把網址換回原本那一頁，畫面、按鈕、上一頁都跟直接開文章一樣
    i = h.index("<script src=", h.index("</main>")); h = h[:i] + f'<script>history.replaceState(null,"","{base}{hs}{a["id"]}")</script>\n' + h[i:]
    d.mkdir(parents=True, exist_ok=True); (d/"index.html").write_text(h)
    return dict(id=a["id"], url=f"a/{a['id']}/", title=a["title"], one=txt(a.get("one") or a.get("dek") or "", ref), sec=sec, date=date)


def run():
    news, s19, book = load("data/s19/news.json"), load("s19/articles.json"), load("pros/book.json")
    ids = [a["id"] for a in news["articles"]] + [a["id"] for a in s19["base"] + s19["comps"]] + [a["id"] for p in book["parts"] for a in p["articles"]]
    dup = {i for i in ids if ids.count(i) > 1}; assert not dup, f"文章代號重複：{dup}"; assert all(re.fullmatch(r"[\w-]+", i) for i in ids)
    A = S/"a"; gone = [x.name for x in A.iterdir() if x.name not in ids] if A.exists() else []
    if gone: print("收掉的文章，網址改轉到 /all/：", "、".join(gone))
    red = S/"_redirects"; keep = [l for l in (red.read_text().splitlines() if red.exists() else []) if l.strip() and l.split()[0].strip("/").removeprefix("a/") not in ids]
    keep += [f"/a/{g}/ /all/ 302" for g in gone]
    if keep: red.write_text("\n".join(dict.fromkeys(keep)) + "\n")
    elif red.exists(): red.unlink()
    if A.exists():
        for x in A.iterdir():
            if x.name not in ids: shutil.rmtree(x)
    out = [("戰棋快報", [make("news", a, {}, a.get("pub") or news["issue"]["date"]) for a in news["articles"]]),
           ("S19 基本功", [make("s19", a, s19["ref"], s19["updated"]) for a in s19["base"]]), ("S19 一套一篇", [make("s19", a, s19["ref"], s19["updated"]) for a in s19["comps"]])]
    out += [(f"高手教學庫：{p['name']}", [make("pros", a, book["ref"], book["updated"]) for a in p["articles"]]) for p in book["parts"]]
    # 全站目錄照攻略頁（#guides）的分類排，不照來源排（2026-12-29）
    pg = {x["id"]: x for _, xs in out for x in xs}; GU = load("data/s19/guides.json"); cat = []
    for c in GU["cats"]:
        xs = [x for x in GU["items"] if x["c"].split("/")[0] == c["k"]]; od = [g["k"] for g in GU["groups"]] if c["k"] == "comp" else [z[0] for z in c["sub"]]
        xs.sort(key=lambda x: od.index(x["c"].split("/")[1])); cat.append((c["t"], [pg.get(x["k"].split("/")[1]) if x["k"].split("/")[0] in ("news", "s19", "book") else dict(url=x["u"], title=x["t"], one=x.get("d", "")) for x in xs]))
    comps = [COMP[i] for i in D.get("sharePages") or [] if i in COMP]
    comps.sort(key=lambda c: ("SABCD".index(c["tier"]) if c.get("tier") in "SABCD" else 9, c.get("ownerOrder") or 999, c.get("rank") or 999))
    li = lambda u, t, s="": f'<li><a href="/{u}">{E(t)}</a>{f"<span>{E(s)}</span>" if s else ""}</li>'
    secs = "".join(f'<section class="al-sec"><h2>{E(t)}</h2><ul class="al-list">{"".join(li(x["url"], x["title"], x["one"]) for x in xs)}</ul></section>' for t, xs in cat)
    tier = "".join(f'<section class="al-sec"><h2>S19 陣容：{t} 級</h2><ul class="al-list al-c">{"".join(li("c/" + slug(c["id"]) + "/", c["name"]) for c in comps if c.get("tier") == t)}</ul></section>' for t in "SABCD" if any(c.get("tier") == t for c in comps))
    h = (S/"s19/index.html").read_text(); m0, m1 = h.index("<main>"), h.index("</main>")
    h = h[:m0] + f'<main>\n  <div class="wrap al-wrap">\n    <h1 class="al-h1">全站目錄</h1>\n    <p class="muted">聯盟戰棋 S19 的陣容、攻略文章、教學都在這一頁，直接點。</p>\n    {tier}{secs}\n    <section class="al-sec"><h2>工具和其他</h2><ul class="al-list al-c">{li("", "T 度表")}{li("guide/", "機制與攻略")}{li("focus/", "單項練習")}{li("learn/", "新手教學：邊玩邊學")}{QA()}</ul></section>\n  </div>\n' + h[m1:]
    h = re.sub(r"<script src=\"(?:\.\./pros/zine|s19)\.js\"></script>\n?", "", h).replace(' aria-current="page"', "")
    h = head(h, f"全站目錄：聯盟戰棋 S19 陣容、攻略、教學｜{NM}", "聯盟戰棋 S19 每套陣容怎麼玩、版本攻略文章、從銅牌到菁英的教學，全部列在這一頁。", U + "all/")
    h = h.replace("</head>", CSS + "</head>", 1); (S/"all").mkdir(exist_ok=True); (S/"all/index.html").write_text(h)
    day = str(D["times"].get("publishedAt") or "")[:10]
    urls = [("", day), ("all/", day)] + [(x, "") for x in ("guide/", "s19/", "pros/", "focus/", "learn/")] + ([("qa/", "")] if (S/"qa/index.html").exists() else []) + [(f"c/{slug(c['id'])}/", day) for c in comps] + [(x["url"], x["date"]) for _, xs in out for x in xs]
    (S/"sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{U}{u}</loc>{f'<lastmod>{d}</lastmod>' if re.fullmatch(r'[0-9-]{10}', d) else ''}</url>\n" for u, d in urls) + "</urlset>\n")
    print("文章獨立頁", len(ids), "篇；全站目錄、sitemap 共", len(urls), "個網址（site/a、site/all、site/sitemap.xml 要一起提交）")


def QA(): return '<li><a href="/qa/">巧克力答問</a></li>' if (S/"qa/index.html").exists() else ""


CSS = """<style>
.al-h1 { font-size: 1.9rem; margin: var(--s4) 0 var(--s2); }
.al-sec { margin: var(--s5, 32px) 0; }
.al-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 0 var(--s4); }
.al-c { grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); }
.al-list li { border-bottom: 1px solid var(--line); }
.al-list a { display: block; padding: 10px 0 2px; font-weight: 700; min-height: 24px; color: var(--ink, inherit); text-decoration: none; }
.al-list a:hover { color: var(--accent); text-decoration: underline; }
.al-c a { padding-bottom: 10px; }
.al-list span { display: block; padding-bottom: 10px; color: var(--muted); font-size: .88rem; line-height: 1.5; }
@media (max-width: 480px) { .al-c { grid-template-columns: 1fr 1fr; } }
</style>
"""
if __name__ == "__main__": run()
