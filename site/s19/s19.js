/* S19 攻略（站主 2026-12-04「最新賽季的要單獨一個區域」；2026-12-22 全部重編，跟戰棋快報同一套版面）
   資料：articles.json（tools/zine/build.py 產生）＋首頁的 data/s19/site-data.json（評級、盤面即時）。排版零件在 ../pros/zine.js。
   網址：#base #comps #reviews #ideas、#a/<文章id>；舊的 #articles #bili #concepts #b/<id> 也通，收掉的文章回到「一套一篇」並說明。 */
(function () {
  "use strict";
  const Z = window.ZINE, { h, title, art, get, icon, src, tier } = Z;
  const $ = (s) => document.querySelector(s);
  let A = null;
  const ALIAS = { articles: "base", bili: "comps", concepts: "ideas", units: "reviews", traits: "reviews", review: "reviews" };
  const MERGED = { "gufeng-xayah-stage3": "gufeng-xayah", "sona-unlock": "s19-seven-cost" };
  const href = (a) => "#a/" + a.id, comp = (a) => Z.K.comps[a.comp];
  const card = (a) => h("a", { class: "nw-card", href: href(a) }, art(a), h("h3", null, title(a.title)), h("p", { class: "zn-one" }, a.one));
  function front(note) {
    const lead = A.base.find((a) => a.id === A.lead.id) || A.base[0], rest = A.base.filter((a) => a !== lead);
    const cs = [...A.comps].sort((a, b) => "SABCD".indexOf(comp(a)?.tier || "D") - "SABCD".indexOf(comp(b)?.tier || "D"));
    const SAY = [["good", "放心用"], ["if", "看條件"], ["no", "別硬追"]];
    return [
      h("header", { class: "nw-mast" }, h("h1", null, "S19 攻略"), h("p", null, h("span", null, `照 ${A.patch} 重寫`), h("span", null, `${A.updated.replaceAll("-", ".")} 更新`))),
      h("nav", { class: "zn-ix", "aria-label": "這一頁有什麼" }, [["base", "基本功", `${A.base.length} 篇`], ["comps", "一套一篇", `${A.comps.length} 套`], ["reviews", "高手怎麼看", `${A.views.length} 個`], ["ideas", "這季的觀念", `${A.ideas.reduce((n, s) => n + s.b.length, 0)} 條`]].map(([id, t, n]) => h("a", { href: "#" + id }, h("b", null, t), h("small", null, n)))),
      note ? h("p", { class: "nw-note zn-gone", role: "status" }, note) : null,
      h("section", { id: "base" }, h("a", { class: "nw-lead", href: href(lead) }, art(lead, "big"), h("h2", { class: "nw-tate", "aria-label": lead.title }, A.lead.tate.map((x) => h("span", { "aria-hidden": "true" }, x))), h("div", { class: "nw-lt2" }, h("p", { class: "nw-ltl" }, title(lead.title)), h("p", null, lead.dek))),
        h("div", { class: "nw-list zn-five" }, rest.map(card))),
      h("section", { id: "comps", class: "nw-rest" }, h("div", { class: "nw-bar" }, h("h2", null, "一套一篇"), h("a", { href: "../#tierlist" }, "看全部陣容的 T 度表")),
        h("div", { class: "zn-duo" }, cs.map((a) => h("a", { href: href(a) }, art(a), h("span", null, h("span", { class: "zn-tl" }, comp(a) ? [tier(comp(a).tier), h("b", null, comp(a).name)] : null), h("h3", null, title(a.title)), h("p", null, a.one)))))),
      h("section", { id: "reviews", class: "nw-rest" }, h("div", { class: "nw-bar" }, h("h2", null, "高手怎麼看"), h("p", null, "上線前後講的，被改版推翻的已經拿掉")),
        h("div", { class: "zn-say" }, SAY.map(([k, t]) => h("section", { class: "s-" + k }, h("h3", null, t), h("ul", null, A.views.filter((v) => v.say === k).map((v) => h("li", null, icon(v.kind, v.key), h("div", null, h("b", null, v.name), h("p", null, v.text, " ", src(v.src)))))))))),
      h("section", { id: "ideas", class: "nw-rest" }, h("div", { class: "nw-bar" }, h("h2", null, "這季的觀念"), h("a", { href: "../pros/" }, "不分賽季的觀念在高手教學庫")),
        A.ideas.map((s) => h("section", { class: "nw-sec zn-idea" }, h("h3", null, s.h), h("ul", null, s.b.map(([t, y, x]) => h("li", null, h("b", null, t), h("p", null, y, " ", src(x)))))))),
      h("section", { class: "zn-out" }, h("a", { href: "../#news" }, h("b", null, "戰棋快報"), h("span", null, "這幾天熱門影片整理")), h("a", { href: "../focus/" }, h("b", null, "單項練習"), h("span", null, "看完直接動手擺盤")), h("a", { href: "../guide/" }, h("b", null, "機制與攻略"), h("span", null, "傷害、站位怎麼算")))];
  }
  function page(a) {
    const inBase = A.base.includes(a), xs = inBase ? A.base : A.comps, i = xs.indexOf(a);
    const nav = (x, t) => x ? h("a", { href: href(x) }, art(x, "sq"), h("span", null, h("small", null, t), h("b", null, title(x.title)))) : null;
    return Z.article(a, { back: h("a", { href: inBase ? "#base" : "#comps" }, "← S19 攻略"), kind: inBase ? `基本功　${i + 1}／${xs.length}` : comp(a)?.name || "一套一篇", foot: h("nav", { class: "zn-pn", "aria-label": "上一篇、下一篇" }, nav(xs[i - 1], "上一篇"), nav(xs[i + 1], "下一篇")) });
  }
  function route() {
    let hs = decodeURIComponent(location.hash.slice(1)), note = null, a = null;
    const m = /^[ab]\/([\w-]+?)(--.*)?$/.exec(hs) || (hs.includes("--") ? [0, hs.split("--")[0]] : null);
    if (m) { const id = MERGED[m[1]] || m[1]; a = [...A.base, ...A.comps].find((x) => x.id === id); if (!a) { hs = "comps"; note = "你找的那篇是舊版本寫的，內容已經過期，收掉了。現在能打的都在這裡。"; } }
    const app = $("#s19-app"); app.replaceChildren(...(a ? page(a) : front(note)).flat().filter(Boolean));
    document.title = a ? a.title + "｜聯盟戰棋 S19 攻略｜巧克力MKP的戰棋研究室" : "聯盟戰棋 S19 攻略：陣容教學、基本功｜巧克力MKP的戰棋研究室";
    const t = !a && document.getElementById(ALIAS[hs] || hs); if (t && !note) t.scrollIntoView(); else window.scrollTo(0, 0);
  }
  Promise.all([get("articles.json"), get("../data/s19/site-data.json")]).then(([d, sd]) => { A = d; Z.useRef(d.ref); Z.useSite(sd); Z.font(d.font); $("#s19-loading").remove(); $("#s19-app").hidden = false; addEventListener("hashchange", route); route(); })
    .catch((e) => { console.error(e); $("#s19-loading").textContent = "資料載入失敗，重新整理再試一次。"; });
})();
