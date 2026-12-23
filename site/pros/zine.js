/* 高手教學庫、S19 攻略共用的排版零件（站主 2026-12-22「全部重編，都要照我剛剛說的好好設計」）
   跟戰棋快報同一套設計（.nw-*），多出來的樣式在 style.css 最後一段（.zn-*）。文章格式說明在 tools/zine/README.md。 */
window.ZINE = (function () {
  "use strict";
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v; else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat(3)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  const K = { ref: { u: {}, i: {}, t: {}, sp: {} }, comps: {}, champ: {}, item: {}, pos: null };
  const mmss = (t) => (t >= 3600 ? Math.floor(t / 3600) + ":" + String(Math.floor(t / 60) % 60).padStart(2, "0") : Math.floor(t / 60)) + ":" + String(t % 60).padStart(2, "0");
  const vurl = (v, t) => v.startsWith("BV") ? `https://www.bilibili.com/video/${v}/${t ? "?t=" + t : ""}` : `https://www.youtube.com/watch?v=${v}${t ? "&t=" + t + "s" : ""}`;
  const bg = (sp, i, extra = "") => `background-image:url(../${sp[0]});background-size:${sp[1] * 100}% ${sp[2] * 100}%;background-position:${(i % sp[1]) / (sp[1] - 1) * 100}% ${Math.floor(i / sp[1]) / (sp[2] - 1) * 100}%;${extra}`;
  function icon(kind, key, size = "sm") {
    const r = K.ref[kind][key]; if (!r) return h("span", { class: "ico " + size });
    const idx = kind === "u" ? r[2] : r[1];
    if (kind === "t") return idx == null ? null : h("span", { class: "zn-tr " + size, role: "img", "aria-label": r[0], title: r[0] }, h("i", { style: bg(K.ref.sp.t, idx) }));
    return h("span", { class: `ico ${size} ${kind === "u" ? "c" + r[1] : "item"}`, role: "img", "aria-label": r[0], title: r[0] }, idx == null ? h("span", { class: "fb" }, r[0].slice(0, 2)) : typeof idx === "string" ? h("img", { src: "../" + idx, alt: "", loading: "lazy", width: 48, height: 48 }) : h("span", { class: "spr", style: bg(K.ref.sp[kind], idx) }));
  }
  const name = (kind, key) => (K.ref[kind][key] || [key])[0];
  const title = (t) => (t.match(/[^，：、]+[，：、]?/g) || [t]).map((x) => h("span", { class: "nw-seg" }, x));
  const text = (s) => String(s).split(/(\[\[.+?\]\])/).map((x) => { const m = /^\[\[([uit]):(.+?)\|(.+?)\]\]$/.exec(x);
    return m ? h("span", { class: "nw-ref" }, icon(m[1], m[2], "xs"), m[3]) : x; });
  const src = (s) => (s || []).map(([who, v, t]) => h("a", { class: "nw-t zn-src", href: vurl(v, t), target: "_blank", rel: "noopener", title: "看原影片這一段" }, `▶ ${who}${t ? " " + mmss(t) : ""}`));
  const hex = (k, cls) => h("span", { class: "nw-hex " + cls }, icon("u", k, "nw-hexi"));
  // 主視覺：教學庫一篇一個大字，S19 攻略用頭像
  const LIGHT = ["karashi", "toki", "nezu"];
  function art(a, cls = "") {
    if (a.kanji) return h("span", { class: `nw-art zn-kj tn-${a.tone} ${LIGHT.includes(a.tone) ? "lt" : ""} ${cls}`, "aria-hidden": "true" }, h("b", null, a.kanji));
    return h("span", { class: `nw-art tn-${a.tone} ${cls}`, "aria-hidden": "true" }, a.trait ? h("span", { class: "nw-mark zn-mark" }, icon("t", a.trait, "")) : null,
      h("span", { class: "nw-heads" }, a.heads.slice(0, 3).map((k, i) => hex(k, "p" + (i + 1)))));
  }
  const tier = (t) => h("b", { class: "nw-tier" + (t ? " t-" + t : "") }, t || "無");
  const chref = (id) => "../#c-" + id.replaceAll("_", "-");
  const pct = (x) => Math.round(x * 100) + "%";
  function boardFig(spec, cap) {
    const c = K.comps[spec.comp], bd = c?.boards?.["lv" + spec.lv]; if (!bd?.units) return null;
    const us = bd.units.filter((u) => u.key && !u.plant && Array.isArray(u.pos)); if (!us.length) return null;
    // 海灘樂器、煉獄偶像也要畫：很多盤是繞著樂器排的（站主 2026-12-24）
    const pls = bd.units.filter((u) => u.plant && Array.isArray(u.pos)), idol = (u) => u.plant === "idol";
    const tips = pls.length ? (pls.some((u) => !idol(u)) ? "藍綠色那格是海灘流行樂的樂器：貼著它的隊友會回血，海灘英雄還會加攻速、回魔。" : "") + (pls.some(idol) ? "煉獄偶像是搖滾樂送的。" : "") + "不算人口。" : "";
    const pTile = (u) => idol(u) ? h("span", { class: "plant pic idol", role: "img", "aria-label": "煉獄偶像" }, h("img", { src: "../icons/s19/idol.webp", alt: "" })) : h("span", { class: "plant ins", role: "img", "aria-label": "海灘樂器" }, icon("t", "BeachPop", "sm"), h("span", { class: "pl-n" }, "樂器" + u.plant.slice(3)));
    const grid = h("div", { class: "board", role: "img", "aria-label": `${spec.lv} 等站位：` + us.map((u) => K.champ[u.key]?.zh || u.key).join("、") });
    for (let r = 0; r < 4; r++) grid.append(h("div", { class: "brow" + (r % 2 ? " odd" : "") }, [...Array(7)].map((_, k) => { const u = us.find((x) => x.pos[0] === r && x.pos[1] === k), z = u && K.champ[u.key], pl = !u && pls.find((x) => x.pos[0] === r && x.pos[1] === k);
      if (pl) return h("div", { class: "hex has is-plant", title: idol(pl) ? "煉獄偶像（搖滾樂送的，不算人口）" : "海灘樂器（不算人口）" }, pTile(pl));
      return h("div", { class: "hex" + (u ? " has" : ""), title: u ? (z?.zh || u.key) + (u.items?.length ? "：" + u.items.map((i) => K.item[i] || i).join("、") : "") : null },
        u ? [h("span", { class: "stars s" + (u.star || 1), "aria-hidden": "true" }, "★".repeat(u.star || 1)), K.sprU(u.key, z?.cost), h("span", { class: "its" }, (u.items || []).map((i) => K.sprI(i)))] : null); })));
    return h("figure", { class: "nw-board zn-board" }, h("div", { class: "nw-bh" }, h("b", null, `${spec.lv} 等`)), h("div", { class: "nw-bw" }, grid),
      h("figcaption", null, h("span", null, cap, "（上面是前排）", tips ? h("small", { class: "nw-pl" }, tips) : null), h("span", { class: "nw-ba" }, h("a", { href: chref(spec.comp) }, "看完整攻略、複製代碼"))));
  }
  function block(b) {
    const [k, x, y, z, w] = b;
    if (k === "p") return h("p", { class: "nw-p" }, text(x), " ", src(y));
    if (k === "note") return h("p", { class: "nw-note" }, text(x), " ", src(y));
    if (k === "choko") return h("aside", { class: "zn-choko" }, h("b", null, h("img", { src: "../assets/brand/choko-c-lab-c5.svg", alt: "", width: 28, height: 28 }), "巧克力的做法"), h("p", null, text(x)));
    if (k === "big") return h("dl", { class: "zn-big", style: `--n:${x.length}` }, x.map(([n, u, t]) => h("div", null, h("dt", null, n, h("small", null, u)), h("dd", null, text(t)))));
    if (k === "table") return h("figure", { class: "zn-fig" }, h("div", { class: "zn-tw" }, h("table", { class: "zn-tb" }, h("thead", null, h("tr", null, x.map((c) => h("th", { scope: "col" }, c)))),
      h("tbody", null, y.map((r, i) => h("tr", { class: i === z ? "on" : null }, r.map((c, j) => h(j ? "td" : "th", { "data-l": x[j], scope: j ? null : "row" }, h("span", null, text(c))))))))), w ? h("figcaption", null, w) : null);
    if (k === "ask") return h("ol", { class: "zn-ask" }, x.map(([q, yes, no], i) => h("li", null, h("b", { class: "q" }, text(q)), h("span", { class: "y" }, h("i", null, "是"), h("span", null, text(yes))), no ? h("span", { class: "n" }, h("i", null, "否"), h("span", null, text(no))) : i < x.length - 1 ? h("span", { class: "go" }, "否 ↓ 看下一題") : null)));
    if (k === "rounds") return h("ol", { class: "nw-line zn-rounds", style: `--n:${x.length}` }, x.map(([r, t, s]) => h("li", null, h("b", { class: "nw-lt" }, r), h("strong", null, text(t)), h("span", null, text(s)))));
    if (k === "steps") return h("ol", { class: "zn-steps" }, x.map(([t, s]) => h("li", null, h("div", null, h("b", null, text(t)), h("p", null, text(s))))));
    if (k === "vs") return h("div", { class: "nw-vs zn-vs" }, [x, y].map(([t, ps], i) => h("div", { class: (z == null ? "" : z === i ? "a" : "b") }, h("b", null, text(t), z === i ? h("em", null, "選這邊") : null), h("ul", null, ps.map((p) => h("li", null, text(p)))))));
    if (k === "bad") return h("dl", { class: "zn-bad" }, x.map(([a, c]) => h("div", null, h("dt", null, text(a)), h("dd", null, text(c)))));
    if (k === "bars") { const max = Math.max(...y.map((r) => r[1])); return h("figure", { class: "nw-bars" }, h("b", { class: "nw-bt" }, x), y.map(([l, v]) => h("div", null, h("span", null, l), h("i", null, h("i", { style: `width:${v / max * 100}%` })), h("b", null, v + z))), w ? h("figcaption", null, w) : null); }
    if (k === "pos") return K.pos ? K.pos(x, y, z) : null;
    if (k === "board") return boardFig(x, y);
    if (k === "comps") return compList(x, y);
    if (k === "line") return h("ol", { class: "nw-line", style: `--n:${x.length}` }, x.map(([t, us, s]) => h("li", null, h("b", { class: "nw-lt" }, t), h("span", { class: "nw-lu" }, us.map((u) => icon("u", u))), h("span", null, text(s)))));
    if (k === "items") return h("ul", { class: "nw-items" }, x.map(([u, its, s]) => h("li", null, h("span", { class: "nw-iu" }, icon("u", u), h("b", null, name("u", u))), h("span", { class: "nw-ii" }, its.map((i) => h("span", { class: "nw-i" }, icon("i", i), h("small", null, name("i", i))))), h("span", { class: "nw-in" }, text(s)))));
    if (k === "unlock") return h("ul", { class: "nw-unlock" }, x.map(([u, s]) => h("li", null, icon("u", u), h("span", null, h("b", null, name("u", u)), h("span", null, text(s))))));
    if (k === "tips") return h("div", { class: "nw-tips" }, x.map(([u, t, s]) => h("section", null, icon(u[0], u.slice(2)), h("div", null, h("h4", null, text(t)), h("p", null, text(s))))));
    return null;
  }
  function compList(ids, cap) {
    const cs = ids.map((i) => K.comps[i]).filter((c) => c?.tier).sort((a, b) => "SABCD".indexOf(a.tier) - "SABCD".indexOf(b.tier));
    if (!cs.length) return null;
    return h("figure", { class: "zn-fig" }, h("ul", { class: "zn-comps" }, cs.map((c) => h("li", null, h("a", { href: chref(c.id) }, tier(c.tier), K.sprU(c.carrier, K.champ[c.carrier]?.cost), h("b", null, c.name), h("span", null, c.stats?.avg != null ? ["均名 ", h("strong", null, c.stats.avg.toFixed(2))] : null))))),
      h("figcaption", null, cap ? cap + "。" : "", "評級和均名跟著本站 T 度表更新"));
  }
  function facts(id) {
    const c = K.comps[id], s = c?.stats; if (!c) return null;
    return h("a", { class: "nw-facts", href: chref(id) }, h("span", null, tier(c.tier), h("small", null, "本站評級")), s?.avg != null ? h("span", null, h("b", null, s.avg.toFixed(2)), h("small", null, "平均名次")) : null, s?.top4 != null ? h("span", null, h("b", null, pct(s.top4)), h("small", null, "前四率")) : null, h("span", { class: "nw-fgo" }, `看「${c.name}」的陣容頁`));
  }
  function article(a, o) {   // o：back（返回連結）、kind、foot
    return [
      h("p", { class: "nw-back" }, o.back),
      h("header", { class: "nw-head" }, art(a, "big"), h("div", null, h("span", { class: "nw-kind" }, o.kind), h("h1", null, title(a.title)), h("p", { class: "nw-dek" }, a.dek), h("p", { class: "nw-meta" }, `讀完約 ${a.mins} 分鐘`))),
      h("div", { class: "nw-top" }, h("section", null, h("h2", null, "先講結論"), h("ol", { class: "nw-gist" }, a.gist.map((x) => h("li", null, x)))), a.comp ? facts(a.comp) : null),
      a.secs.map((s) => h("section", { class: "nw-sec" }, h("h2", null, title(s.h)), h("div", { class: "nw-body" }, s.b.map(block)))),
      h("section", { class: "zn-check" }, h("h2", null, "下一場照著做"), h("ol", null, a.check.map((x) => h("li", null, x)))),
      h("p", { class: "nw-end" }, title(a.end)),
      o.foot].flat().filter(Boolean);
  }
  function font(b64) { if (b64 && window.FontFace) try { new FontFace("ChokoMincho", `url(data:font/woff2;base64,${b64})`, { weight: "900" }).load().then((x) => document.fonts.add(x)).catch(() => {}); } catch {} }
  function useRef(r) { K.ref = r; }
  function useSite(sd) {   // 陣容、盤面、評級都直接用首頁那份資料，T 表更新就跟著變
    const sprOf = (sp, key, cls, label) => { const i = sp?.map?.[key]; return h("span", { class: "ico " + cls, role: "img", "aria-label": label }, i == null ? h("span", { class: "fb" }, label.slice(0, 2)) : h("span", { class: "spr", style: bg([sp.src, sp.cols, sp.rows], i) })); };
    K.comps = Object.fromEntries(sd.comps.map((c) => [c.id, c])); K.champ = Object.fromEntries(sd.gamedata.champions.map((c) => [c.key, c]));
    K.item = Object.fromEntries([...sd.gamedata.items, ...sd.gamedata.extraItems, ...sd.gamedata.emblems].map((i) => [i.key, i.zh]));
    K.sprU = (k, cost) => sprOf(sd.sprite19, k, "sm c" + (cost || 1), K.champ[k]?.zh || k); K.sprI = (k) => { if (sd.itemSprite19?.map?.[k] != null) return sprOf(sd.itemSprite19, k, "xs item", K.item[k] || k);
      const n = K.item[k] || k, im = h("img", { src: `../icons/items/${k}.webp`, alt: "", loading: "lazy", width: 48, height: 48 }), box = h("span", { class: "ico xs item", role: "img", "aria-label": n }, im); im.addEventListener("error", () => im.replaceWith(h("span", { class: "fb" }, n.slice(0, 2)))); return box; };
  }
  const get = (f) => fetch(f + "?v=" + Date.now().toString(36).slice(0, -4)).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
  return { h, K, icon, name, title, text, src, art, tier, article, block, facts, compList, font, useRef, useSite, get, vurl };
})();
