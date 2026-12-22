/* S19 攻略頁（2026-12-04，設計：Fable 5.2）
   站主 12/4：「也要在B站上面找熱門的影片整理成文章攻略，然後高手攻略要更新，最新賽季的要單獨一個區域」
   四個分頁：① S19 攻略文章（s19/articles.json，pro_reviews/tools/build_book.py --s19 產生；12/04 BOOK_PLAN_1204 從課本搬來，預設分頁）
   ② B 站熱門攻略（s19/bili.json，tools/build_bili.py 產生）③ 高手評價（../pros/data.json，跟教學庫共用）
   ④ S19 專屬觀念（../pros/lessons.json 裡 scope 是 set／patch、而且是 S19 的觀念）。純前端、不連外。
   網址：#articles（預設）、#a/<文章id>、#bili、#b/<文章id>、#reviews（舊的 #units #traits 也通）、#concepts */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v; else if (k === "style") el.style.cssText = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v); else el.setAttribute(k, v === true ? "" : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : String(c));
    return el;
  }
  const mmss = (t) => (t == null ? "" : `${Math.floor(t / 3600) ? Math.floor(t / 3600) + ":" + String(Math.floor(t / 60) % 60).padStart(2, "0") : Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`);
  const ytUrl = (id, t) => `https://www.youtube.com/watch?v=${id}${t ? "&t=" + t + "s" : ""}`;
  const biliUrl = (bv, t) => `https://www.bilibili.com/video/${encodeURIComponent(bv)}/${t ? "?t=" + t : ""}`;
  const md = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); return m ? `${+m[2]}/${+m[3]}` : d || ""; };
  const wan = (n) => (n >= 10000 ? (Math.round(n / 1000) / 10).toLocaleString("zh-TW") + " 萬" : (n || 0).toLocaleString("zh-TW"));
  const ext = { target: "_blank", rel: "noopener" };

  const st = { tab: "articles", art: null, sart: null, kind: "all", sort: "views", cost: "全部", label: "全部", tLabel: "全部", ch: "all" };
  let B = null, R = null, L = null, A = null;
  const fail = { R: false, L: false };
  const KIND = { comp: ["陣容", "🧩"], tier: ["T 表比較", "📊"], econ: ["營運", "💰"], system: ["裝備增幅", "🛡️"], beginner: ["新手", "🔰"] };
  const SET = () => (B?.patch || "19").split(".")[0];
  const LIVE = () => B?.live || "2026-12-02";

  /* ---------- 圖示（照主站 style.css 的 .ico／.board／.tbg，跟陣容頁長一樣） ---------- */
  const spr = (sp, i) => { const c = i % sp.cols, r = Math.floor(i / sp.cols);
    return `background-image:url(../${sp.src});background-size:${sp.cols * 100}% ${sp.rows * 100}%;background-position:${sp.cols > 1 ? (c / (sp.cols - 1)) * 100 : 0}% ${sp.rows > 1 ? (r / (sp.rows - 1)) * 100 : 0}%`; };
  const uName = (k) => B?.ref.u[k]?.[0] || k;
  const iName = (k) => B?.ref.i[k]?.[0] || k;
  const tName = (k) => B?.ref.t[k]?.[0] || k;
  function champ(k, size = "") {
    const u = B.ref.u[k], name = uName(k);
    const box = h("span", { class: `ico ${size} ${u ? "c" + u[1] : ""}`, role: "img", "aria-label": name, title: name });
    if (u && u[3] != null && B.sprites.u?.src) box.append(h("span", { class: "spr", "aria-hidden": "true", style: spr(B.sprites.u, u[3]) }));
    else box.append(h("span", { class: "fb" }, name.slice(0, 2)));
    if (u) box.append(h("span", { class: "cost", "aria-hidden": "true" }, u[1]));
    return box;
  }
  function item(k, size = "xs") {
    const it = B.ref.i[k], name = iName(k);
    const box = h("span", { class: `ico ${size} item`, role: "img", "aria-label": name, title: name });
    const ic = it?.[1];
    if (typeof ic === "number" && B.sprites.i?.src) box.append(h("span", { class: "spr", "aria-hidden": "true", style: spr(B.sprites.i, ic) }));
    else if (typeof ic === "string") { const img = h("img", { src: "../" + ic, alt: "", loading: "lazy", width: 48, height: 48 }); img.addEventListener("error", () => { img.remove(); box.append(h("span", { class: "fb" }, name.slice(0, 2))); }); box.append(img); }
    else box.append(h("span", { class: "fb" }, name.slice(0, 2)));
    return box;
  }
  // 羈絆：圖示＋人數，名稱只在滑過、鍵盤選到、或手機點一下才出現（站主 2026-11-20）
  // 站主 2026-12-08：5 費以上（含 7 費）棋子的專屬羈絆用橘色，排最前面
  const uniqHi = (k) => { const bp = B.ref.t[k]?.[1] || []; return bp.length === 1 && bp[0] === 1 && Object.values(B.ref.u || {}).some((u) => (u?.[1] || 0) >= 5 && (u?.[2] || []).includes(k)); };
  const trTier = (k, n) => { const bp = B.ref.t[k]?.[1] || [], hit = bp.filter((x) => x <= n).length;
    if (!hit) return "off"; if (uniqHi(k)) return "unique"; if (hit >= bp.length) return bp.length >= 4 ? "prism" : "gold"; if (bp.length >= 4 && hit === bp.length - 1) return "gold"; return hit === 1 ? "bronze" : "silver"; };
  function trait(k, n, px = 18) {
    const bp = B.ref.t[k]?.[1] || [], next = n == null ? null : bp.find((x) => x > n), idx = B.ref.t[k]?.[2] ?? B.sprites.t?.index?.[k];
    const tip = n == null ? tName(k) : `${tName(k)} ${n}${next ? "／" + next : ""}`, sp = B.sprites.t;
    const ico = idx != null && sp?.src ? h("span", { class: "tr-ico", "aria-hidden": "true", style: `width:${px}px;height:${px}px;background-image:url(../${sp.src});background-size:${sp.cols * px}px ${sp.rows * px}px;background-position:-${(idx % sp.cols) * px}px -${Math.floor(idx / sp.cols) * px}px` }) : null;
    return h("span", { class: "tbg t-" + (n == null ? "plain" : trTier(k, n)), "data-tip": tip, "aria-label": tip, tabindex: "0", role: "img" },
      h("span", { class: "tbg-hex", "aria-hidden": "true" }, ico || h("i", { class: "tbg-txt" }, tName(k).slice(0, 1))), n == null ? null : h("b", { "aria-hidden": "true" }, n));
  }
  function activeTraits(units) {
    const cnt = {};
    for (const u of units) for (const t of B.ref.u[u.key]?.[2] || []) cnt[t] = (cnt[t] || 0) + 1;
    const RK = { unique: 5, prism: 4, gold: 3, silver: 2, bronze: 1, off: 0 };
    const list = Object.entries(cnt).map(([k, n]) => ({ k, n })).filter((t) => (B.ref.t[t.k]?.[1] || []).some((x) => x <= t.n))
      .sort((a, b) => RK[trTier(b.k, b.n)] - RK[trTier(a.k, a.n)] || b.n - a.n);
    // 站主 2026-11-26：只有一個斷點、一隻就開的專屬金色羈絆排最前面
    const uniq = (t) => { const bp = B.ref.t[t.k]?.[1] || []; return bp.length === 1 && t.n >= bp[0]; };
    return [...list.filter((t) => uniq(t) && uniqHi(t.k)), ...list.filter((t) => uniq(t) && !uniqHi(t.k)), ...list.filter((t) => !uniq(t))];
  }
  const TIP = (() => { const t = h("div", { class: "ftip", role: "tooltip", hidden: "" }); let on = null, pin = false;
    const hide = () => { t.hidden = true; on = null; pin = false; };
    const show = (el) => { if (!t.isConnected) document.body.append(t); on = el; t.textContent = el.dataset.tip; t.hidden = false;
      const r = el.getBoundingClientRect(), w = t.offsetWidth, hh = t.offsetHeight;
      t.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + "px";
      t.style.top = Math.max(4, r.top - hh - 6 < 4 ? r.bottom + 6 : r.top - hh - 6) + "px"; };
    const tgt = (e) => e.target?.closest?.("[data-tip]");
    document.addEventListener("mouseover", (e) => { const el = tgt(e); if (el) show(el); else if (!pin && on) hide(); });
    document.addEventListener("focusin", (e) => { const el = tgt(e); if (el) show(el); });
    document.addEventListener("focusout", () => { if (!pin) hide(); });
    document.addEventListener("click", (e) => { const el = tgt(e); if (!el) { if (on) hide(); return; } if (pin && on === el) hide(); else { show(el); pin = true; } });
    addEventListener("scroll", () => on && hide(), { passive: true });
    return { hide }; })();

  /* ---------- 盤面（主站陣容頁同一套 .board／.hex） ---------- */
  function board(b, marks) {
    const mk = {}; for (const m of marks || []) if (Array.isArray(m.pos)) mk[m.pos.join(",")] = m.text;
    const grid = h("div", { class: "board", role: "grid", "aria-label": `${b.lv} 等站位圖，四排七格，上方是前排` });
    for (let r = 0; r < 4; r++) {
      const row = h("div", { class: "brow" + (r % 2 ? " odd" : ""), role: "row" });
      for (let c = 0; c < 7; c++) {
        const u = b.units.find((x) => x.pos[0] === r && x.pos[1] === c), m = mk[r + "," + c];
        const tip = u ? `${uName(u.key)} ${u.star} 星${u.items.length ? "｜" + u.items.map(iName).join("、") : ""}` : null;
        row.append(h("div", { class: "hex" + (u ? " has" : "") + (m ? " s19-mk" : ""), role: "gridcell", "aria-label": tip ? tip + (m ? "｜" + m : "") : null },
          u ? [h("span", { class: "stars s" + u.star, "aria-hidden": "true" }, "★".repeat(u.star)), champ(u.key), h("span", { class: "its" }, u.items.map((i) => item(i)))] : null,
          m ? h("span", { class: "s19-mark", "aria-hidden": "true" }, m) : null));
      }
      grid.append(row);
    }
    return grid;
  }
  function boardFig(b, a, marks) {
    const tr = activeTraits(b.units), pop = b.units.length;
    return h("figure", { class: "s19-bfig" },
      h("figcaption", { class: "s19-bcap" }, h("b", null, `${b.lv} 等盤面`), h("span", { class: "muted small" }, `${pop} 隻｜${b.from === "site" ? "本站這套的站位（巧克力調過）" : b.note || ""}`)),
      tr.length ? h("div", { class: "bd-tr s19-btr" }, h("span", { class: "small muted" }, "啟動羈絆"), h("span", { class: "tbgs" }, tr.map((t) => trait(t.k, t.n)))) : null,
      h("div", { class: "tablewrap s19-bwrap" }, board(b, marks)),
      h("p", { class: "xs muted" }, "上方是前排，下方是後排。滑過或點棋子看星級和裝備。"));
  }

  /* ---------- 圖表（格式跟高手教學庫 figs.py 一樣：timeline／flow／table） ---------- */
  function fig(f) {
    let inner;
    if (f.kind === "timeline") inner = h("div", { class: "fg-scroll" }, h("table", { class: "fg-tl s19-sticky" },
      h("thead", null, h("tr", null, h("th"), f.rounds.map((r) => h("th", null, r)))),
      h("tbody", null, f.rows.map((row) => { const m = {}; for (const x of row.marks || []) m[x.r] = x.t;
        return h("tr", null, h("th", { class: "fg-rl" }, row.label), f.rounds.map((r) => h("td", { class: m[r] ? "on" : null }, m[r] || ""))); }))));
    else if (f.kind === "flow") inner = h("div", { class: "fg-flow" }, f.steps.flatMap((s, i) => [i ? h("div", { class: "fg-arrow", "aria-hidden": "true" }, "↓") : null,
      s.do ? h("div", { class: "fg-do" }, h("span", { "aria-hidden": "true" }, "👉"), s.do)
        : h("div", { class: "fg-q" }, h("div", { class: "fg-qh" }, h("span", { class: "fg-n" }, i + 1), s.q),
          h("div", { class: "fg-brs" }, h("div", { class: "fg-br yes" }, h("b", null, "是"), s.yes || "繼續往下"), h("div", { class: "fg-br no" }, h("b", null, "否"), s.no || "繼續往下")))]));
    else inner = h("div", { class: "fg-scroll" }, h("table", { class: "fg-table s19-sticky" },
      h("thead", null, h("tr", null, (f.head || []).map((x) => h("th", null, x)))), h("tbody", null, (f.rows || []).map((r) => h("tr", null, r.map((c) => h("td", null, c)))))));
    return h("figure", { class: "fg" }, f.title ? h("figcaption", { class: "fg-t" }, f.title) : null, inner, f.note ? h("p", { class: "fg-note" }, f.note) : null);
  }

  /* ---------- B 站文章 ---------- */
  const srcLinks = (src) => (src || []).length ? h("span", { class: "s19-src" }, src.map((s) => h("a", { href: biliUrl(s.bv, s.t), ...ext, title: "在 B 站打開原片這個時間點" }, `看原片 ${mmss(s.t)} ↗`))) : null;
  const RULE = { no_open_fort: "連敗", hp60_at_42: "4-2 的血量", no_slam_when_losing: "合裝時機", carry_corner: "主 C 站位", subc_must_enable: "副 C 選誰", tank2_not_edge: "第二坦站位" };
  function block(b, a) {
    switch (b.type) {
      case "p": return h("div", { class: "s19-p" }, srcLinks(b.src), h("p", null, b.text));
      case "units": return h("div", { class: "s19-units" }, h("div", { class: "s19-urow" }, b.keys.map((k) => h("span", { class: "s19-u" }, champ(k, "sm"), h("span", { class: "xs" }, uName(k))))), b.note ? h("p", { class: "small" }, b.note) : null);
      case "itemrow": return h("div", { class: "tablewrap" }, h("table", { class: "s19-items" },
        h("thead", null, h("tr", null, h("th", null, "棋子"), h("th", null, "三件裝"), h("th", null, "可以換"), h("th", null, "說明"))),
        h("tbody", null, b.rows.map((r) => h("tr", null,
          h("th", { scope: "row" }, h("span", { class: "s19-u" }, champ(r.unit, "sm"), h("span", null, h("b", null, uName(r.unit)), h("br"), h("span", { class: "xs muted" }, r.role || "")))),
          h("td", null, h("span", { class: "s19-its" }, r.items.map((i) => item(i, "sm")))),
          h("td", null, r.alt.length ? h("span", { class: "s19-its" }, r.alt.map((i) => item(i, "sm"))) : h("span", { class: "muted" }, "—")),
          h("td", { class: "small" }, r.note || ""))))));
      case "fig": return fig(b.fig);
      case "list": return h("ul", { class: "s19-list" }, b.items.map((x) => { const [bad, good] = x.split(" → ");
        return h("li", null, good ? [h("span", { class: "s19-bad" }, "✗ " + bad), h("span", { class: "s19-good" }, "→ " + good)] : x); }));
      case "callout": return h("aside", { class: "s19-box owner" }, srcLinks(b.src),
        h("div", { class: "s19-box-h" }, "巧克力的打法不一樣" + (RULE[b.rule] ? `（${RULE[b.rule]}）` : "")),
        h("p", null, h("b", null, "影片的做法："), b.video), h("p", null, h("b", null, "巧克力："), b.owner.replace(/^巧克力[：:]\s*/, "")));
      case "board": { const bd = a.boards[b.ref]; if (!bd) return null;
        return h("a", { class: "s19-bref", href: "#b/" + a.id, onclick: (e) => { e.preventDefault(); document.getElementById("bd-" + b.ref)?.scrollIntoView({ behavior: "smooth", block: "center" }); } },
          h("span", { "aria-hidden": "true" }, "↑"), ` 標記畫在上面的 ${bd.lv} 等盤面：`, (b.marks || []).map((m) => h("span", { class: "s19-mark inl" }, m.text))); }
    }
    return null;
  }
  const artTags = (a) => [
    a.site?.tier ? h("span", { class: "tag tier" }, `本站 T 表 ${a.site.tier}`) : a.kind === "comp" ? h("span", { class: "tag few" }, "本站 T 表沒收") : null,
    a.label ? h("span", { class: "tag " + (a.era === "pbe" ? "s19-pbe" : "watch") }, a.label) : a.patch ? h("span", { class: "tag" }, a.patch) : null];
  function card(a) {
    return h("a", { class: "s19-card", href: "#b/" + a.id },
      h("div", { class: "s19-heads" }, a.heads.map((k) => champ(k, "sm")), h("span", { class: "s19-kind", title: KIND[a.kind][0] }, KIND[a.kind][1], " ", KIND[a.kind][0])),
      h("b", { class: "s19-ct" }, a.title),
      h("span", { class: "small" }, a.verdict.text),
      h("span", { class: "s19-tags" }, artTags(a), h("span", { class: "tag" }, `來源 ${a.sources.length} 支`), h("span", { class: "tag" }, `${wan(a.views)} 次播放`)),
      a.sample ? h("span", { class: "s19-sample-t" }, "範例，不會上線") : null);
  }
  function biliList() {
    const arts = B.articles.filter((a) => st.kind === "all" || a.kind === st.kind)
      .sort((x, y) => st.sort === "new" ? String(y.updated).localeCompare(String(x.updated)) || y.views - x.views : y.views - x.views);
    const kinds = Object.keys(KIND).filter((k) => B.articles.some((a) => a.kind === k));
    const chip = (on, label, fn) => h("button", { type: "button", class: "pr-chip", "aria-pressed": String(on), onclick: fn }, label);
    const un = B.unprocessed || [], demo = un.filter((x) => x.demo), rest = un.filter((x) => !x.demo);
    const vrow = (x) => h("li", null, h("a", { class: "s19-vrow", href: x.url, ...ext },
      h("span", { class: "s19-vt", lang: "zh-Hans" }, x.title), h("span", { class: "small muted" }, `${x.up}｜${wan(x.views)} 次播放${x.viewsAt ? `（${md(x.viewsAt)} 查的）` : ""}｜${md(x.published)}`),
      h("span", { class: "tag" + (x.why === "沒有字幕" ? " few" : "") }, x.why), h("span", { class: "s19-go", "aria-hidden": "true" }, "↗")));
    return h("div", null,
      h("p", { class: "pr-lead" }, "B 站播放量最高的 S19 攻略影片，看完以後用自己的話整理成文章：同一套陣容幾支影片併成一篇，圖都是本站自己做的。"),
      B.articles.length ? [
        h("div", { class: "pr-bar", role: "group", "aria-label": "篩選類型" }, chip(st.kind === "all", `全部 ${B.articles.length}`, () => { st.kind = "all"; render(); }),
          kinds.map((k) => chip(st.kind === k, `${KIND[k][1]} ${KIND[k][0]}`, () => { st.kind = k; render(); }))),
        h("div", { class: "pr-bar", role: "group", "aria-label": "排序" }, h("span", { class: "small muted" }, "排序"),
          chip(st.sort === "views", "播放量", () => { st.sort = "views"; render(); }), chip(st.sort === "new", "最新", () => { st.sort = "new"; render(); })),
        h("div", { class: "s19-grid" }, arts.map(card))]
        : h("div", { class: "s19-empty" }, h("span", { class: "s19-empty-i", "aria-hidden": "true" }, "📝"),
          h("div", null, h("b", null, "B 站熱門攻略整理中"), h("p", { class: "small muted" }, "正在把播放量最高的幾支 S19 攻略影片整理成文章，整理好就會放上來。先看看高手評價和 S19 專屬觀念 →"),
            h("div", { class: "s19-empty-a" }, h("a", { class: "btn ghost", href: "#reviews" }, "看高手評價"), h("a", { class: "btn ghost", href: "#concepts" }, "看 S19 專屬觀念")))),
      rest.length ? [h("h2", { class: "s19-h2" }, "還沒整理的熱門影片"), h("p", { class: "small muted" }, "沒有字幕、或還沒輪到的影片，先放連結。標題是 B 站原文。"), h("ul", { class: "s19-vlist" }, rest.map(vrow))] : null,
      demo.length ? [h("h3", { class: "s19-h3" }, "想看技能動畫"), h("p", { class: "small muted" }, "純技能演示、三星五費展示：價值在畫面，不寫成文章，直接看原片。"), h("ul", { class: "s19-vlist" }, demo.map(vrow))] : null);
  }
  function article(id) {
    const a = B.articles.find((x) => x.id === id);
    if (!a) return h("div", null, h("a", { class: "btn ghost", href: "#bili" }, "← 回列表"), h("p", { class: "pr-empty" }, "找不到這篇文章，可能已經下架或改名了。"));
    // 盤面放在結論下面（一眼看到），段落裡的「站位重點」標記直接畫在這張上，段落那邊只留一行指回來
    const allBoards = a.boards, marksOf = (i) => a.sections.flatMap((s) => s.blocks.filter((b) => b.type === "board" && b.ref === i).flatMap((b) => b.marks || []));
    return h("article", { class: "s19-art" },
      h("a", { class: "btn ghost s19-backbtn", href: "#bili" }, "← 回列表"),
      a.sample ? h("div", { class: "s19-sample" }, "這是範例文章，只用來看版型，不會上線。來源影片、UP 主、內容都是假的。") : null,
      h("div", { class: "s19-kicker small muted" }, `${KIND[a.kind][1]} ${KIND[a.kind][0]}`),
      h("h2", { class: "s19-title" }, a.title),
      h("p", { class: "s19-meta small muted" }, `整理自 ${a.sources.length} 支 B 站影片｜合計 ${wan(a.views)} 次播放｜${md(a.updated)} 更新`),
      h("section", { class: "s19-box verdict", "aria-label": "結論" },
        h("div", { class: "s19-box-h" }, "結論"),
        h("p", { class: "s19-vt1" }, a.verdict.text),
        h("div", { class: "s19-tags" }, artTags(a), a.ratings.length ? h("span", { class: "tag" }, `B 站 UP 主說：${[...new Set(a.ratings)].join("、")}`) : null),
        a.warn.map((w) => h("p", { class: "s19-warn" }, "⚠ " + w)),
        a.label === "測試服內容" ? h("p", { class: "s19-warn soft" }, "來源有測試服時的影片，12/2 開季後有平衡調整，數字可能不一樣。") : null,
        h("dl", { class: "s19-fit" }, a.verdict.fit ? [h("dt", null, "適合"), h("dd", null, a.verdict.fit)] : null, a.verdict.unfit ? [h("dt", null, "不適合"), h("dd", null, a.verdict.unfit)] : null),
        a.verdict.do.length ? h("ol", { class: "s19-do" }, a.verdict.do.map((x) => h("li", null, x))) : null),
      allBoards.length ? h("section", { class: "s19-sec" }, h("h3", null, "陣容盤面"),
        h("div", { class: "s19-boards" }, allBoards.map((b, i) => h("div", { id: "bd-" + i }, boardFig(b, a, marksOf(i))))),
        a.site && (a.site.link || a.site.editor) ? h("div", { class: "s19-acts" },
          a.site.link ? h("a", { class: "btn ghost", href: a.site.link }, `看本站「${a.site.name}」完整攻略`) : null,
          a.site.editor ? h("a", { class: "btn ghost", href: a.site.editor }, "在陣容編輯器打開") : null) : null) : null,
      a.sections.map((s) => h("section", { class: "s19-sec", id: "s-" + s.id }, h("h3", null, s.title), s.blocks.map((b) => block(b, a)))),
      h("section", { class: "s19-box check", "aria-label": "檢查清單" },
        h("div", { class: "s19-box-h" }, "打之前檢查一下"),
        h("ul", { class: "s19-chk" }, a.checklist.map((x) => h("li", null, h("span", { class: "s19-cb", "aria-hidden": "true" }, "☐"), x))),
        h("p", { class: "s19-vt1" }, a.closing)),
      h("section", { class: "s19-sec" }, h("h3", null, "來源"),
        h("p", { class: "small muted" }, "這篇是看完影片後用自己的話重新整理，圖都是本站自己做的。想看完整講解和實戰畫面請看原片。"),
        h("div", { class: "s19-srcs" }, a.sources.map((s) => h("a", { class: "s19-srccard", href: s.url, ...ext },
          h("b", { lang: "zh-Hans" }, s.title),
          h("span", { class: "small" }, `${s.up}｜${md(s.published)}｜${s.duration || ""}`),
          h("span", { class: "small muted" }, `${wan(s.views)} 次播放${s.viewsAt ? `（${md(s.viewsAt)} 查的）` : ""}${s.upRating ? `｜UP 主評 ${s.upRating}` : ""}${s.era === "pbe" ? "｜測試服的片" : ""}`),
          s.used.length ? h("span", { class: "xs muted" }, "用到的時間點：" + s.used.map(mmss).join("、")) : null,
          h("span", { class: "s19-go", "aria-hidden": "true" }, "在 B 站看 ↗"))))),
      h("a", { class: "btn ghost s19-backbtn", href: "#bili" }, "← 回列表"));
  }

  /* ---------- S19 攻略文章（課本 md 寫法，build_book.py --s19 建；圖用上面同一套盤面／頭像／裝備／羈絆元件） ---------- */
  const TIER_CLS = { S: "s", A: "a", B: "b", C: "c", D: "d" };
  const pct1 = (x) => (x == null ? "—" : (x * 100).toFixed(1) + "%");
  function itemTable(rows) {
    const hasAlt = rows.some((r) => r.alt?.length);
    return h("div", { class: "tablewrap" }, h("table", { class: "s19-items" },
      h("thead", null, h("tr", null, h("th", null, ""), h("th", null, "裝備"), hasAlt ? h("th", null, "可以換") : null, h("th", null, "說明"))),
      h("tbody", null, rows.map((r) => h("tr", null,
        h("th", { scope: "row" }, r.unit ? h("span", { class: "s19-u" }, champ(r.unit, "sm"), h("span", null, h("b", null, uName(r.unit)), r.role ? [h("br"), h("span", { class: "xs muted" }, r.role)] : null))
          : h("span", null, h("b", null, r.label), r.role ? [h("br"), h("span", { class: "xs muted" }, r.role)] : null)),
        h("td", null, h("span", { class: "s19-its" }, (r.items || []).map((i) => h("span", { class: "s19-it" }, item(i, "sm"), h("span", { class: "xs" }, iName(i)))))),
        hasAlt ? h("td", null, r.alt?.length ? h("span", { class: "s19-its" }, r.alt.map((i) => h("span", { class: "s19-it" }, item(i, "sm"), h("span", { class: "xs" }, iName(i))))) : h("span", { class: "muted" }, "—")) : null,
        h("td", { class: "small" }, r.note || ""))))));
  }
  function sfig(f) {
    const wrap = (inner, cls) => h("figure", { class: "fg s19-sfig " + (cls || "") }, f.title ? h("figcaption", { class: "fg-t" }, f.title) : null, inner, f.note ? h("p", { class: "fg-note" }, f.note) : null);
    if (f.type === "comp") {
      const b = { lv: f.lv, units: f.units, from: "site" };
      if (!f.title) f = { ...f, title: `${f.name}${f.tier ? `（本站 ${f.tier}）` : ""}` };  // 等級寫在下面盤面那行
      return wrap([h("div", { class: "s19-art-b" }, boardFig(b, null, f.marks)),
        f.link || f.editor ? h("div", { class: "s19-acts" }, f.link ? h("a", { class: "btn ghost", href: f.link }, `看本站「${f.name}」完整攻略`) : null, f.editor ? h("a", { class: "btn ghost", href: f.editor }, "在陣容編輯器打開") : null) : null], "s19-cfig");
    }
    if (f.type === "tier") return wrap([h("div", { class: "fg-scroll" }, h("table", { class: "fg-table s19-sticky s19-tier" },
      h("thead", null, h("tr", null, ["陣容", "本站評級", "均名", "前四率", "場數"].map((x) => h("th", null, x)))),
      h("tbody", null, f.rows.map((r) => h("tr", null,
        h("td", null, r.link ? h("a", { href: r.link }, r.name) : r.name),
        h("td", null, r.tier ? h("b", { class: "s19-tb s19-tb-" + (TIER_CLS[r.tier] ? r.tier : "x") }, r.tier) : h("span", { class: "muted" }, "T 表沒收")),
        r.few ? h("td", { colspan: "3", class: "muted" }, "還沒有足夠的對局") : [h("td", null, r.avg == null ? "—" : r.avg.toFixed(2)), h("td", null, pct1(r.top4)), h("td", null, r.games == null ? "—" : r.games.toLocaleString("zh-TW"))]))))),
      h("p", { class: "xs muted s19-tnote" }, `本站 T 表正式服數據${f.at ? `（${f.at}）` : ""}；均名越小越好。`)], "s19-tfig");
    if (f.type === "units") return wrap(h("div", { class: "s19-ugrid" + (f.show === "unlock" ? " wide" : "") }, f.keys.map((x) => h("div", { class: "s19-ucell" },
      champ(x.key, "sm"),
      h("div", { class: "s19-utxt" }, h("b", null, uName(x.key)), h("span", { class: "xs muted" }, ` ${B.ref.u[x.key]?.[1] ?? ""} 費`),
        f.show === "traits" ? h("span", { class: "tbgs s19-utr" }, (B.ref.u[x.key]?.[2] || []).map((t) => trait(t, null))) : null,
        x.unlock ? h("span", { class: "small s19-unl" }, x.unlock, x.temp ? h("span", { class: "tag few s19-temp" }, "暫定") : null) : null,
        x.text ? h("span", { class: "small" }, x.text) : null)))), "s19-ufig");
    if (f.type === "itemrow") return wrap(itemTable(f.rows), "s19-ifig");
    if (f.type === "traits") return wrap(h("div", { class: "s19-trg" }, f.groups.map((g) => h("div", { class: "s19-trgrp" },
      g.label ? h("div", { class: "s19-trl small" }, g.label) : null,
      h("ul", { class: "s19-trs" }, g.rows.map((r) => h("li", null, trait(r.key, r.n ?? null, 22), h("b", null, tName(r.key) + (r.n != null ? ` ${r.n}` : "")), r.note ? h("span", { class: "small muted" }, r.note) : null)))))), "s19-trfig");
    return null;
  }
  function hydrate(root) {
    root.querySelectorAll(".s19-fig[data-fig]").forEach((el) => {
      let f; try { f = JSON.parse(el.dataset.fig); } catch (e) { console.warn("圖表資料壞掉", e); el.remove(); return; }
      const fig = sfig(f); if (fig) el.replaceWith(fig); else el.remove();
    });
  }
  const sarts = () => A?.articles || [];
  function sToc(cur) {
    return h("nav", { class: "bk-toc", "aria-label": "S19 攻略文章目錄" },
      h("a", { class: "bk-toc-home", href: "#articles" }, "📖 S19 攻略文章"),
      h("div", { class: "bk-toc-part" }, sarts().map((a, i) => { const on = cur && a.id === cur.id;
        return h("div", null, h("a", { class: "bk-toc-a" + (on ? " on" : ""), href: "#a/" + a.id, "aria-current": on ? "page" : null }, `${i + 1}. ${a.title}`),
          on && a.heads?.length ? h("div", { class: "bk-toc-sub" }, a.heads.map((x) => h("a", { href: "#" + x.id, onclick: (e) => { e.preventDefault(); document.getElementById(x.id)?.scrollIntoView({ behavior: "smooth" }); } }, x.title))) : null); })));
  }
  function sCard(a) {
    return h("a", { class: "s19-card", href: "#a/" + a.id },
      a.icons?.length ? h("div", { class: "s19-heads" }, a.icons.map((k) => champ(k, "sm")), h("span", { class: "s19-kind" }, "📖 攻略文章")) : null,
      h("b", { class: "s19-ct" }, a.title),
      a.one ? h("span", { class: "small" }, a.one) : null,
      h("span", { class: "s19-tags" }, h("span", { class: "tag" }, `約 ${a.mins} 分鐘`), a.pbe ? h("span", { class: "tag s19-pbe" }, `${a.pbe} 句測試服時的說法`) : h("span", { class: "tag s19-era live" }, "正式服")));
  }
  function sList() {
    const list = sarts(), todo = A?.todo || [];
    return h("div", null,
      h("p", { class: "pr-lead" }, A?.intro || `S${SET()} 這季的攻略文章：現在什麼強、條件是什麼看本站正式服 T 表和遊戲資料；怎麼打整理自打過宗師以上的高手影片。圖裡的評級、均名、場數都是建置時從 T 表自動抓的，T 表更新就跟著變。`),
      list.length ? h("div", { class: "s19-grid" }, list.map(sCard))
        : h("div", { class: "s19-empty" }, h("span", { class: "s19-empty-i", "aria-hidden": "true" }, "📝"),
          h("div", null, h("b", null, "S19 攻略文章整理中"), h("p", { class: "small muted" }, "正式服開季後重寫的文章整理好就會放上來。先看看高手評價和 S19 專屬觀念 →"),
            h("div", { class: "s19-empty-a" }, h("a", { class: "btn ghost", href: "#reviews" }, "看高手評價"), h("a", { class: "btn ghost", href: "#concepts" }, "看 S19 專屬觀念")))),
      todo.length ? [h("h3", { class: "s19-h3" }, "撰寫中"), h("ul", { class: "s19-vlist" }, todo.map((x) => h("li", { class: "s19-vrow" }, h("span", { class: "s19-vt" }, x.title), x.one ? h("span", { class: "small muted" }, x.one) : null)))] : null,
      h("p", { class: "small s19-bookl" }, h("a", { href: "../pros/#book" }, "不分賽季都成立的觀念在高手教學庫的課本 →")));
  }
  function sArticle(id) {
    const all = sarts(), i = all.findIndex((x) => x.id === id), a = all[i];
    if (!a) return h("div", null, h("a", { class: "btn ghost", href: "#articles" }, "← 回列表"), h("p", { class: "pr-empty" }, "找不到這篇文章，可能已經下架或改名了。"));
    const body = h("div", { class: "bk-body" }); body.innerHTML = a.html; hydrate(body);
    body.querySelectorAll(".bk-cite a").forEach((el) => el.addEventListener("click", (e) => { e.preventDefault(); const t = document.getElementById(el.getAttribute("href").slice(1)); if (t) { t.scrollIntoView({ behavior: "smooth", block: "center" }); t.classList.add("hl"); setTimeout(() => t.classList.remove("hl"), 1600); } }));
    const nav = (x, dir) => x ? h("a", { class: "bk-nav " + dir, href: "#a/" + x.id }, h("small", null, dir === "prev" ? "← 上一篇" : "下一篇 →"), h("b", null, x.title)) : h("span");
    return h("div", { class: "bk-read" },
      h("details", { class: "bk-toc-m" }, h("summary", null, "目錄"), sToc(a)),
      h("aside", { class: "bk-side" }, sToc(a)),
      h("article", { class: "bk-art s19-sa" },
        h("div", { class: "bk-crumb muted" }, `S19 攻略文章　·　第 ${i + 1} 篇　·　約 ${a.mins} 分鐘`),
        h("h2", { class: "bk-h1" }, a.title),
        a.one ? h("p", { class: "bk-one" }, a.one) : null,
        a.stamp ? h("p", { class: "s19-stamp small" }, a.stamp) : null,
        body,
        a.cites.length ? h("section", { class: "bk-srcs" }, h("h3", null, "出處（點了直接看高手原片那一段）"),
          h("ol", null, a.cites.map((c, k) => h("li", { id: `${a.id}--src${k + 1}` },
            h("span", null, c.text),
            h("span", { class: "bk-srcl" }, c.src.map((s) => h("a", { href: ytUrl(s.v, s.t), ...ext }, `${s.pro}${s.old ? "（舊講法）" : s.opp ? "（相反）" : ""} ▶ ${mmss(s.t) || "原片"}`))))))) : null,
        h("div", { class: "bk-navs" }, nav(all[i - 1], "prev"), nav(all[i + 1], "next"))));
  }

  /* ---------- 高手評價（從 /pros/ 搬來，沿用 pros.js 的卡片；多了測試服／正式服標示） ---------- */
  const TAG = { "一致看好": "t-up", "多數看好": "t-up2", "看法分歧": "t-mix", "評價普通": "t-mid", "多數看衰": "t-down", "資料不足": "t-na" };
  const SHOW = { "資料不足": "一位高手看法" };
  const ORDER = ["一致看好", "多數看好", "看法分歧", "多數看衰", "評價普通", "資料不足"];
  const byLabel = (a, b) => ORDER.indexOf(a.label) - ORDER.indexOf(b.label) || (a.cost || 0) - (b.cost || 0);
  let VDATE = null;
  const opEra = (o) => { const d = VDATE[o.video]; return o.era || (d && d >= LIVE() ? "live" : "pbe"); };  // 影片日期早於開季（12/2）＝測試服
  function rpic(key, cost) {
    const sp = R.sprite, i = sp && sp.map ? sp.map[key] : undefined;
    return h("div", { class: "pr-pic", "data-cost": cost, style: i == null ? "" : spr(sp, i), role: "img", "aria-label": "" });
  }
  function tpic(key, name) {
    const sp = B.sprites.t, i = sp?.index?.[key];
    if (i == null || !sp.src) return h("div", { class: "pr-pic trait", "aria-hidden": "true" }, (name || "").slice(0, 2));
    return h("div", { class: "pr-pic trait s19-tpic", "aria-hidden": "true" }, h("span", { class: "tbg-hex" }, h("span", { class: "tr-ico", style: `width:30px;height:30px;background-image:url(../${sp.src});background-size:${sp.cols * 30}px ${sp.rows * 30}px;background-position:-${(i % sp.cols) * 30}px -${Math.floor(i / sp.cols) * 30}px` })));
  }
  function ops(list) {
    const live = list.filter((o) => opEra(o) === "live"), pbe = list.filter((o) => opEra(o) !== "live");
    const one = (o) => h("div", { class: "pr-op" },
      h("span", { class: "tag s19-era " + (opEra(o) === "live" ? "live" : "s19-pbe") }, opEra(o) === "live" ? "正式服" : "測試服"), " ",
      h("b", null, o.author), o.verdict ? h("span", { class: "pr-v v-" + o.verdict }, o.verdict) : null, o.summary,
      o.url ? h("a", { class: "src", href: o.url, ...ext }, o.time ? `看原片 ${o.time}` : "看來源") : null,
      o.items && o.items.length ? h("span", { class: "it" }, "提到的裝備：" + o.items.join("、")) : null);
    return h("div", { class: "pr-ops" }, live.map(one), live.length && pbe.length ? h("div", { class: "s19-opsep small muted" }, "測試服時的說法（以上面正式服的為準）") : null, pbe.map(one));
  }
  function rcard(u, kind) {
    const who = [...new Set(u.ops.map((o) => o.author))].length, allPbe = u.ops.every((o) => opEra(o) !== "live");
    const rel = (B.rel?.[kind === "trait" ? "t" : "u"]?.[u.key] || []).map((id) => B.articles.find((a) => a.id === id)).filter(Boolean);
    return h("details", { class: "pr-card", "data-key": u.key },
      h("summary", null,
        kind === "trait" ? tpic(u.key, u.zh || u.en) : rpic(u.key, u.cost),
        h("div", null,
          h("div", { class: "pr-name" }, u.zh || u.en, u.temp ? h("small", null, "暫譯") : null, kind !== "trait" ? h("small", null, `${u.cost} 費`) : null),
          h("span", { class: "pr-tag " + (TAG[u.label] || "t-na") }, SHOW[u.label] || u.label || "一位高手看法"),
          allPbe ? h("span", { class: "pr-tag t-na" }, "都是測試服時的說法") : null,
          h("span", { class: "pr-n" }, `${who} 位高手、${u.ops.length} 則看法`),
          u.summary ? h("p", { class: "pr-sum" }, u.summary) : null,
          h("span", { class: "pr-more" }, "點開看每個人怎麼說 ▾"))),
      ops(u.ops),
      rel.length ? h("div", { class: "s19-rel small" }, "相關 B 站文章：", rel.map((a) => h("a", { href: "#b/" + a.id }, a.title))) : null);
  }
  function reviewTab() {
    if (!R) return h("p", { class: "muted" }, fail.R ? "評價資料載入失敗，請重新整理。" : "載入中…");
    VDATE ||= Object.fromEntries((R.videos || []).map((v) => [v.id, v.date]));
    const chips = (list, cur, set, fmt) => list.map((c) => h("button", { type: "button", class: "pr-chip", "aria-pressed": String(cur === c), onclick: () => { set(c); render(); } }, fmt(c)));
    const units = R.units.filter((u) => (st.cost === "全部" || u.cost === st.cost) && (st.label === "全部" || u.label === st.label)).sort(byLabel);
    const traits = R.traits.filter((t) => st.tLabel === "全部" || t.label === st.tLabel).sort(byLabel);
    const LBL = ["全部", "一致看好", "多數看好", "看法分歧", "評價普通", "多數看衰", "資料不足"];
    const nLive = R.units.concat(R.traits).reduce((n, u) => n + u.ops.filter((o) => opEra(o) === "live").length, 0);
    return h("div", null,
      h("p", { class: "pr-lead" }, R.intro),
      h("div", { class: "pr-meta" }, h("span", null, `上次更新：${R.updated}`), R.stage ? h("span", null, R.stage) : null, h("span", null, nLive ? `正式服的說法 ${nLive} 則` : "目前都是測試服時的說法，正式服的影片陸續補上")),
      R.caveat ? h("div", { class: "pr-note" }, R.caveat) : null,
      R.headline?.length ? [h("h2", null, "這週重點"), h("ul", { class: "pr-key" }, R.headline.map((x) => h("li", null, x)))] : null,
      h("h2", { id: "units", style: "margin-top:24px" }, "棋子評價"),
      h("div", { class: "pr-bar" }, chips(["全部", 1, 2, 3, 4, 5, 7], st.cost, (c) => (st.cost = c), (c) => (c === "全部" ? "全部費用" : c + " 費"))),
      h("div", { class: "pr-bar" }, chips(LBL, st.label, (c) => (st.label = c), (c) => (c === "全部" ? "全部評價" : SHOW[c] || c))),
      units.length ? h("div", { class: "pr-grid" }, units.map((u) => rcard(u))) : h("p", { class: "pr-empty" }, "沒有符合的棋子。"),
      h("h2", { id: "traits", style: "margin-top:24px" }, "羈絆評價"),
      h("div", { class: "pr-bar" }, chips(LBL, st.tLabel, (c) => (st.tLabel = c), (c) => (c === "全部" ? "全部評價" : SHOW[c] || c))),
      traits.length ? h("div", { class: "pr-grid" }, traits.map((t) => rcard(t, "trait"))) : h("p", { class: "pr-empty" }, "沒有符合的羈絆。"),
      R.mechanics?.length ? [h("h2", { style: "margin-top:24px" }, "新機制"), h("div", { class: "pr-mech" }, R.mechanics.map((m) => h("div", { class: "pr-wc" }, h("h3", null, m.title), h("p", null, m.summary), m.by ? h("p", { class: "why" }, "提到的人：" + m.by) : null)))] : null);
  }

  /* ---------- S19 專屬觀念（課本裡只有這季成立的） ---------- */
  const CONS = { consensus: ["高手共識", "t-up"], multi: ["兩位以上提到", "t-up2"], single: ["一位提到", "t-mid"], split: ["看法分歧", "t-mix"], outdated: ["可能過時", "t-na"] };
  const isSet = (p) => { const s = p.scope || {}; return (s.level === "set" || s.level === "patch") && String(s.set || "").split("/").includes("S" + SET()) && p.status !== "dropped"; };
  const concepts = () => (L ? L.points.filter(isSet) : []);
  function conceptTab() {
    if (!L) return h("p", { class: "muted" }, fail.L ? "觀念資料載入失敗，請重新整理。" : "載入中…");
    const pts = concepts(), PRO = Object.fromEntries((L.pros || []).map((p) => [p.key, p.name]));
    const secName = {}; for (const c of L.chapters) for (const s of c.sections || []) secName[s.id] = s.name;
    const chs = L.chapters.filter((c) => pts.some((p) => p.chapter === c.id));
    const shown = st.ch === "all" ? chs : chs.filter((c) => c.id === st.ch);
    const tag = (p) => { const s = p.scope || {}, old = (p.sources || []).every((x) => (x.date || "") < LIVE());
      return [s.level === "patch" ? h("span", { class: "tag" }, s.patch && s.patch !== "PBE" ? s.patch : "版本限定") : null,
        old ? h("span", { class: "tag s19-pbe" }, "測試服時的講法") : null]; };
    const pcard = (p) => h("div", { class: "s19-pt" },
      h("p", { class: "s19-pt-t" }, p.text),
      p.why ? h("p", { class: "small" }, h("b", null, "為什麼："), p.why) : null,
      p.when ? h("p", { class: "small" }, h("b", null, "什麼時候："), p.when) : null,
      h("div", { class: "s19-pt-m" }, h("span", { class: "pr-tag " + (CONS[p.consensus]?.[1] || "t-mid") }, CONS[p.consensus]?.[0] || "一位提到"), tag(p),
        h("span", { class: "small muted" }, `${(p.pros || []).length || 1} 位高手講過`),
        h("span", { class: "s19-src" }, (p.sources || []).slice(0, 4).map((s) => h("a", { href: ytUrl(s.video, s.t), ...ext }, `${PRO[s.pro] || s.pro} ▶ ${mmss(s.t)}`)))));
    return h("div", null,
      h("p", { class: "pr-lead" }, `只有 S${SET()} 這季才成立的觀念（新羈絆、新機制、這季的陣容和裝備），從高手教學庫裡挑出來另外排。`),
      h("p", { class: "small" }, h("a", { href: "../pros/#book" }, "不分賽季都成立的觀念在高手教學庫的課本 →")),
      h("div", { class: "pr-meta" }, h("span", null, `${pts.length} 條觀念`), h("span", null, `上次更新：${L.updated}`)),
      (p => p ? h("div", { class: "pr-note" }, "大部分是測試服（PBE）時的影片講的；12/2 開季有平衡調整，標「測試服時的講法」的先當參考，正式服的影片陸續補上。") : null)(pts.some((p) => (p.sources || []).every((x) => (x.date || "") < LIVE()))),
      h("div", { class: "pr-bar", role: "group", "aria-label": "章節" },
        h("button", { type: "button", class: "pr-chip", "aria-pressed": String(st.ch === "all"), onclick: () => { st.ch = "all"; render(); } }, "全部章節"),
        chs.map((c) => h("button", { type: "button", class: "pr-chip", "aria-pressed": String(st.ch === c.id), onclick: () => { st.ch = c.id; render(); } }, `${c.name} ${pts.filter((p) => p.chapter === c.id).length}`))),
      pts.length ? shown.map((c) => {
        const mine = pts.filter((p) => p.chapter === c.id).sort((a, b) => (b.pri || 0) - (a.pri || 0));
        const secs = [...new Set(mine.map((p) => p.section))];
        return h("section", { class: "s19-ch", id: "ch-" + c.id }, h("h2", null, c.name, h("small", { class: "muted s19-chd" }, c.desc || "")),
          secs.map((sid) => h("div", { class: "s19-secg" }, secName[sid] ? h("h3", { class: "s19-h3" }, secName[sid]) : null,
            h("div", { class: "s19-pts" }, mine.filter((p) => p.section === sid).map(pcard)))));
      }) : h("p", { class: "pr-empty" }, `還沒有 S${SET()} 專屬的觀念。`));
  }

  /* ---------- 頁面 ---------- */
  function topCards() {
    const latest = B.articles.slice().sort((x, y) => String(y.updated).localeCompare(String(x.updated)) || y.views - x.views)[0];
    const pts = concepts(), pick = pts.slice().sort((a, b) => (b.pros || []).length - (a.pros || []).length || (b.pri || 0) - (a.pri || 0))[0];
    const tc = (href, ic, k, t, s) => h("a", { class: "s19-top", href }, h("span", { class: "s19-top-i", "aria-hidden": "true" }, ic), h("span", { class: "s19-top-k xs muted" }, k), h("b", null, t), s ? h("span", { class: "small muted s19-top-s" }, s) : null);
    return h("div", { class: "s19-tops", "aria-label": "這週先看" },
      sarts().length ? tc("#a/" + sarts()[0].id, "📖", "S19 攻略文章", sarts()[0].title, sarts()[0].one)
        : latest ? tc("#b/" + latest.id, "📺", "最新 B 站攻略", latest.title, latest.verdict.text) : tc("#articles", "📖", "S19 攻略文章", "文章整理中", "正式服開季後重寫的攻略文章，整理好就放上來"),
      R?.headline?.length ? tc("#reviews", "🆕", "高手評價這週重點", R.headline[0].split("：")[0], R.headline[0].split("：").slice(1).join("：")) : tc("#reviews", "🆕", "高手評價", "棋子和羈絆評價", null),
      pick ? tc("#concepts", "💡", `S${SET()} 專屬觀念`, pick.text, pick.why) : tc("#concepts", "💡", `S${SET()} 專屬觀念`, "只有這季成立的觀念", null));
  }
  function render() {
    const app = $("#s19-app");
    const tabs = [["articles", "📖", "S19 攻略文章"], ["bili", "📺", "B 站熱門攻略"], ["reviews", "🆕", "高手評價"], ["concepts", "💡", `S${SET()} 專屬觀念`]];
    const cur = st.tab === "articles" ? (st.sart ? sArticle(st.sart) : sList()) : st.tab === "bili" ? (st.art ? article(st.art) : biliList()) : st.tab === "reviews" ? reviewTab() : conceptTab();
    app.replaceChildren(...[
      h("div", { class: "pr-meta s19-status" }, h("span", null, `文章照 ${B.patch} 寫的`), B.articles?.length ? h("span", null, `B 站文章 ${md(B.updated)} 更新`) : null,
        A?.articles?.length ? h("span", null, `攻略文章 ${md(A.updated)} 更新`) : null, R ? h("span", null, `高手評價 ${md(R.updated)} 更新`) : null, L ? h("span", null, `觀念 ${md(L.updated)} 更新`) : null),
      st.art || st.sart ? null : topCards(),
      h("div", { class: "pr-tabs s19-tabs", role: "tablist" }, tabs.map(([id, ic, t]) => h("a", { role: "tab", class: "pr-tab", href: "#" + id, "aria-selected": String(st.tab === id) }, h("span", { "aria-hidden": "true" }, ic), t))),
      h("div", { role: "tabpanel" }, cur)].filter(Boolean));
    TIP.hide();
  }
  function route() {
    const hsh = decodeURIComponent(location.hash.slice(1));
    if (hsh.includes("--") && document.getElementById(hsh)) { document.getElementById(hsh).scrollIntoView(); return; }  // 文章裡的小節、出處
    st.art = null; st.sart = null;
    if (hsh === "reviews" || hsh === "review" || hsh === "units" || hsh === "traits") st.tab = "reviews";
    else if (hsh === "concepts") st.tab = "concepts";
    else if (hsh === "bili" || hsh.startsWith("b/")) { st.tab = "bili"; if (hsh.startsWith("b/")) st.art = hsh.slice(2); }
    else { st.tab = "articles"; if (hsh.startsWith("a/")) st.sart = hsh.slice(2); }
    render();
    if (hsh === "units" || hsh === "traits") document.getElementById(hsh)?.scrollIntoView(); else window.scrollTo(0, 0);
  }
  const get = (f) => fetch(f + "?v=" + Date.now().toString(36).slice(0, -4)).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
  const again = () => { if (B) render(); };
  get("../pros/data.json").then((d) => { R = d; again(); }).catch((e) => { console.warn(e); fail.R = true; again(); });
  get("../pros/lessons.json").then((d) => { L = d; again(); }).catch((e) => { console.warn(e); fail.L = true; again(); });
  Promise.all([
    get("bili.json").catch((e) => { console.warn(e); return { articles: [], unprocessed: [], ref: { u: {}, t: {}, i: {}, a: {} }, sprites: {}, rel: {}, patch: "19.1", updated: "" }; }),
    get("articles.json").catch((e) => { console.warn(e); return null; })])
    .then(([d, a]) => {
      B = d; A = a;
      // 攻略文章用到的名稱、圖示併進同一份（兩個檔格式一樣）
      if (A?.ref) for (const k of ["u", "t", "i"]) B.ref[k] = { ...(A.ref[k] || {}), ...(B.ref[k] || {}) };
      if (A?.sprites) for (const k of ["u", "i", "t"]) if (!B.sprites?.[k]?.src && A.sprites[k]?.src) (B.sprites ||= {})[k] = A.sprites[k];
      $("#s19-loading").remove(); $("#s19-app").hidden = false; addEventListener("hashchange", route); route(); });
})();
