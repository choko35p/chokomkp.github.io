/* 機制與攻略頁（2026-12-15）
   站主 12/15：「TFTips 攻略指南這裡邊有很多資訊，還有戰鬥機制甚麼的，那種東西都整理好放到我的網站上然後標註出處，
   可以把資訊整理成更易懂的形式，圖文並茂」「PBE 的更新資訊也要另外找個地方標出來，然後每天檢查，不要花太多 token」
   三個分頁：#tips 攻略觀念（預設）、#mech 遊戲機制（#m/<id> 單節）、#pbe 測試服改動。資料在 guide/data.json。
   跟巧克力打法不同的地方，照站主 12/15 選的「照寫並加巧克力的做法」。 */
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
  const SVG = "http://www.w3.org/2000/svg";
  function s(tag, attrs, ...kids) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v != null) el.setAttribute(k, v);
    for (const c of kids.flat()) if (c != null) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const ext = { target: "_blank", rel: "noopener" };
  let D = null;
  const st = { tag: "all" };

  /* ---------- 圖示（跟 S19 攻略頁同一套：主站 style.css 的 .ico） ---------- */
  const spr = (sp, i) => { const c = i % sp.cols, r = Math.floor(i / sp.cols);
    return `background-image:url(../${sp.src});background-size:${sp.cols * 100}% ${sp.rows * 100}%;background-position:${sp.cols > 1 ? (c / (sp.cols - 1)) * 100 : 0}% ${sp.rows > 1 ? (r / (sp.rows - 1)) * 100 : 0}%`; };
  function item(k, size = "sm") {
    const it = D.ref.i[k], name = it?.[0] || k;
    const box = h("span", { class: `ico ${size} item`, role: "img", "aria-label": name, title: name, tabindex: "0", "data-tip": name });
    const ic = it?.[1];
    if (typeof ic === "number") box.append(h("span", { class: "spr", "aria-hidden": "true", style: spr(D.sprites.i, ic) }));
    else if (typeof ic === "string") { const img = h("img", { src: "../" + ic, alt: "", loading: "lazy", width: 48, height: 48 }); img.addEventListener("error", () => { img.remove(); box.append(h("span", { class: "fb" }, name.slice(0, 2))); }); box.append(img); }
    else box.append(h("span", { class: "fb" }, name.slice(0, 2)));
    return box;
  }
  function champ(k, size = "sm") {
    const u = D.ref.u[k], name = u?.[0] || k;
    const box = h("span", { class: `ico ${size} ${u ? "c" + u[1] : ""}`, role: "img", "aria-label": name, title: name });
    if (u && u[2] != null) box.append(h("span", { class: "spr", "aria-hidden": "true", style: spr(D.sprites.u, u[2]) }));
    else box.append(h("span", { class: "fb" }, name.slice(0, 2)));
    return box;
  }
  function trait(k, px = 30) {
    const t = D.ref.t[k], sp = D.sprites.t, idx = t?.[1];
    const ico = idx != null ? h("span", { class: "tr-ico", "aria-hidden": "true", style: `width:${px}px;height:${px}px;background-image:url(../${sp.src});background-size:${sp.cols * px}px ${sp.rows * px}px;background-position:-${(idx % sp.cols) * px}px -${Math.floor(idx / sp.cols) * px}px` }) : h("i", { class: "tbg-txt" }, (t?.[0] || k).slice(0, 1));
    return h("span", { class: "tbg t-gold gd-tr", role: "img", "aria-label": t?.[0] || k, title: t?.[0] || k }, h("span", { class: "tbg-hex", "aria-hidden": "true" }, ico));
  }
  const itemRow = (keys, size) => h("div", { class: "gd-items" }, keys.map((k) => item(k, size)));

  /* ---------- 小圖 ---------- */
  function hexBoard(cells, note) {
    // 我方 4 排 × 7 格，第 0 排是最前排（畫在上面），第 3 排最後排（畫在下面）
    const R = 17, W = Math.sqrt(3) * R, rows = 4, cols = 7;
    const kind = { C: ["gd-hc", "C"], T: ["gd-ht", "T"], t: ["gd-ht2", "t"], S: ["gd-hs", "S"], u: ["gd-hu", ""] };
    const at = {}; for (const [r, c, k] of cells) at[r + "," + c] = k;
    const svg = s("svg", { viewBox: `0 0 ${W * cols + W / 2 + 4} ${R * 1.5 * rows + R * 0.5 + 4}`, class: "gd-board", role: "img", "aria-label": note || "站位示意" });
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const cx = 2 + W / 2 + c * W + (r % 2 ? W / 2 : 0), cy = 2 + R + r * R * 1.5;
      const pts = [...Array(6)].map((_, i) => { const a = Math.PI / 180 * (60 * i - 30); return `${(cx + (R - 1.5) * Math.cos(a)).toFixed(1)},${(cy + (R - 1.5) * Math.sin(a)).toFixed(1)}`; }).join(" ");
      const k = at[r + "," + c];
      svg.append(s("polygon", { points: pts, class: k ? kind[k][0] : "gd-he" }));
      if (k && kind[k][1]) svg.append(s("text", { x: cx, y: cy + 5, "text-anchor": "middle", class: "gd-hl" }, kind[k][1]));
    }
    return h("figure", { class: "gd-fig" }, h("div", { class: "gd-front xs muted" }, "↑ 前排（對手在這邊）"), svg, note ? h("figcaption", { class: "xs muted" }, note) : null);
  }
  function lineChart({ xs, ys, xl, yl, fmt, marks = [], ymax, yticks }) {
    const W = 340, H = 190, L = 42, B = 38, T = 18, Rr = 28;
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = ymax ?? Math.max(...ys);
    const X = (v) => L + (v - x0) / (x1 - x0) * (W - L - Rr), Y = (v) => H - B - v / y1 * (H - B - T);
    const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, class: "gd-chart", role: "img", "aria-label": yl });
    for (const v of yticks || [0, 1, 2, 3, 4].map((i) => y1 * i / 4)) { svg.append(s("line", { x1: L, x2: W - Rr, y1: Y(v), y2: Y(v), class: "gd-grid" }), s("text", { x: L - 5, y: Y(v) + 4, "text-anchor": "end", class: "gd-ax" }, fmt(v))); }
    svg.append(s("polyline", { points: xs.map((x, i) => `${X(x).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join(" "), class: "gd-line" }));
    for (const [mx, label] of marks) { const i = xs.indexOf(mx); if (i < 0) continue;
      svg.append(s("circle", { cx: X(mx), cy: Y(ys[i]), r: 3.5, class: "gd-dot" }), s("text", { x: X(mx), y: Y(ys[i]) - 8, "text-anchor": "middle", class: "gd-lab" }, label)); }
    svg.append(s("text", { x: (L + W - Rr) / 2, y: H - 3, "text-anchor": "middle", class: "gd-ax" }, xl));
    for (const v of [x0, (x0 + x1) / 2, x1]) svg.append(s("text", { x: X(v), y: H - B + 13, "text-anchor": "middle", class: "gd-ax" }, Math.round(v)));
    return h("figure", { class: "gd-fig" }, h("div", { class: "xs muted" }, yl), svg);
  }
  function bars(label, data, { cap, suf = "", pct = false, note } = {}) {
    const max = cap || Math.max(...data.map((d) => d[1]));
    return h("figure", { class: "gd-fig" }, label ? h("div", { class: "small gd-flabel" }, label) : null,
      h("div", { class: "gd-bars" }, data.map(([k, v]) => h("div", { class: "gd-bar" }, h("span", { class: "gd-bk" }, k),
        h("span", { class: "gd-bt" }, h("i", { style: `width:${Math.max(2, Math.min(100, v / max * 100))}%` + (v > max ? ";background:var(--gd-warn)" : "") })),
        h("b", { class: "gd-bv" }, (suf === "×" ? "×" : "") + v + (suf !== "×" ? suf : "") + (v > max ? "（截斷）" : ""))))),
      note ? h("figcaption", { class: "xs muted" }, note) : null);
  }
  const table = (head, rows, cls = "") => h("div", { class: "gd-tw" + (head.length > 6 ? " wide" : "") }, h("table", { class: "gd-t " + cls }, h("thead", null, h("tr", null, head.map((x) => h("th", null, x)))), h("tbody", null, rows.map((r) => h("tr", null, r.map((c, i) => h(i ? "td" : "th", null, c)))))));
  function heat(head, rows) {
    return h("div", { class: "gd-tw" }, h("table", { class: "gd-t gd-heat" }, h("thead", null, h("tr", null, head.map((x) => h("th", null, x)))),
      h("tbody", null, rows.map((r) => h("tr", null, h("th", null, r[0] + " 等"), r.slice(1).map((v, i) => h("td", { style: v ? `background:color-mix(in srgb, var(--gd-c${i + 1}) ${Math.round(12 + v * 0.75)}%, transparent)` : "" }, v ? v + "%" : "—")))))));
  }
  const formula = (parts) => h("div", { class: "gd-formula", role: "math" }, parts.map((p) => ["＝", "＋", "×", "→", "×0.5"].includes(p) ? h("span", { class: "gd-op" }, p) : h("span", { class: "gd-term" }, p)));
  function viz(v) {
    if (!v) return null;
    if (v.type === "board") return hexBoard(v.cells, v.note);
    if (v.type === "table") return table(v.head, v.rows);
    if (v.type === "rounds") return h("div", { class: "gd-rounds", role: "img", "aria-label": "回合" }, v.rounds.map((r) => h("div", { class: "gd-rd" + (v.marks[r] ? " on" : "") }, h("b", null, r), v.marks[r] ? h("small", null, v.marks[r]) : null)));
    if (v.type === "streak") return streakFig();
    if (v.type === "hpbar") return h("figure", { class: "gd-fig" }, h("div", { class: "small gd-flabel" }, "玩家血量（100 開始）"),
      h("div", { class: "gd-hp" }, h("div", { class: "gd-hpfill" }), v.marks.map(([hp]) => h("div", { class: "gd-hpm", style: `left:${hp}%` }, h("b", null, hp)))),
      h("ul", { class: "gd-hpleg small" }, v.marks.map(([hp, t]) => h("li", null, h("b", null, hp + " 血："), t))));
    if (v.type === "compare") return h("div", { class: "gd-cmp" }, [v.left, v.right].map((side, i) => h("div", { class: "gd-cmpc" + (i ? " good" : " bad") }, h("div", { class: "small" }, h("b", null, side.label)),
      side.sets.map((set) => h("div", { class: "gd-unit" }, h("span", { class: "gd-uicon", "aria-hidden": "true" }, "♟"), itemRow(set, "xs"))))));
    if (v.type === "stars") return h("div", { class: "gd-cmp" }, h("div", { class: "gd-cmpc good" }, h("div", { class: "small" }, h("b", null, "帶裝的主力")), h("div", { class: "gd-st" }, "★★★"), h("div", { class: "xs muted" }, "錢都花在這裡")),
      h("div", { class: "gd-cmpc bad" }, h("div", { class: "small" }, h("b", null, "沒帶裝的")), h("div", { class: "gd-st" }, "★★", h("span", { class: "gd-st-off" }, "★")), h("div", { class: "xs muted" }, "2 星就停，有時 1 星就夠")));
    return null;
  }
  // TFTips 機制頁：連勝連敗 2～4 場 +1、5 場 +2、6 場以上 +3
  const STREAK = [[1, 0], [2, 1], [3, 1], [4, 1], [5, 2], [6, 3], [7, 3]];
  const streakFig = () => bars("連勝／連敗幾場 → 回合開始多拿幾金", STREAK.map(([n, g]) => [n === 7 ? "7 場以上" : n + " 場", g]), { cap: 3, suf: " 金" });
  const interestFig = () => bars("回合結束時身上的錢 → 下回合利息", [["0～9", 0], ["10～19", 1], ["20～29", 2], ["30～39", 3], ["40～49", 4], ["50 以上", 5]], { cap: 5, suf: " 金", note: "每存 10 金多 1 金，存到 50 封頂。" });

  /* ---------- 機制頁的區塊 ---------- */
  function block(b) {
    switch (b.t) {
      case "h": return h("h3", { class: "gd-h3" }, b.v);
      case "p": return h("p", null, b.v);
      case "ex": return h("p", { class: "gd-ex" }, h("b", null, "舉例　"), b.v.replace(/^例：/, ""));
      case "note": return h("p", { class: "gd-note small" }, b.v);
      case "tip": return h("p", { class: "gd-tip small" }, b.v);
      case "list": return h("ul", { class: "gd-list" }, b.v.map((x) => h("li", null, x)));
      case "steps": return h("figure", { class: "gd-fig" }, b.label ? h("div", { class: "small gd-flabel" }, b.label) : null, h("ol", { class: "gd-steps" }, b.v.map((x) => h("li", null, x))));
      case "table": return table(b.head, b.rows);
      case "heat": return heat(b.head, b.rows);
      case "formula": return formula(b.parts);
      case "bars": return bars(b.label, b.data, { cap: b.cap, suf: b.suf, note: b.note });
      case "interest": return interestFig();
      case "streaktable": return streakFig();
      case "items2": return h("figure", { class: "gd-fig" }, b.label ? h("div", { class: "small gd-flabel" }, b.label) : null, itemRow(b.items, "sm"), b.note ? h("figcaption", { class: "xs muted" }, b.note) : null);
      case "armor": { const xs = [...Array(31)].map((_, i) => i * 10); return lineChart({ xs, ys: xs.map((a) => 100 * 100 / (a + 100)), xl: "護甲（或魔抗）", yl: "實際吃到的傷害（%）", fmt: (v) => Math.round(v) + "%", marks: [[100, "50%"], [200, "33%"], [300, "25%"]], ymax: 100, yticks: [0, 25, 50, 75, 100] }); }
      case "overtime": { const xs = [...Array(16)].map((_, i) => i); return lineChart({ xs, ys: xs.map((t) => Math.pow(1.1, t + 1)), xl: "進加時賽後第幾秒", yl: "傷害、攻速的倍率（一進加時就 ×1.1）", fmt: (v) => "×" + v, marks: [[5, "×1.8"], [10, "×2.9"], [14, "×4.2"]], ymax: 5, yticks: [0, 1, 2, 3, 4, 5] }); }
      case "shield": return h("figure", { class: "gd-fig" }, h("div", { class: "small gd-flabel" }, "生命 200、護盾 30，吃到 100 點傷害"),
        h("div", { class: "gd-hb" }, h("span", { class: "gd-hb-hp", style: "width:65%" }, "生命剩 130"), h("span", { class: "gd-hb-lost", style: "width:35%" }, "−70")),
        h("div", { class: "gd-hb sh" }, h("span", { class: "gd-hb-sh", style: "width:100%" }, "護盾 30 → 先被打掉")),
        h("figcaption", { class: "xs muted" }, "100 點先扣掉護盾 30，剩下 70 才扣生命。"));
      case "stars2": return h("div", { class: "gd-starrow" }, [["★", "1 星", "基準"], ["★★", "2 星", "攻擊 ×1.5・生命 ×1.8"], ["★★★", "3 星", "攻擊再 ×1.5・生命再 ×1.8"]].map(([st2, n, t], i) =>
        [i ? h("span", { class: "gd-op" }, "→") : null, h("div", { class: "gd-starc" }, h("div", { class: "gd-st" }, st2), h("b", null, n), h("div", { class: "xs muted" }, t))]));
      default: return null;
    }
  }

  /* ---------- 攻略觀念 ---------- */
  function tipCard(t) {
    const tag = D.tags.find((x) => x.id === t.tag);
    return h("details", { class: "gd-card", id: "t-" + t.id, open: st.openAll || null },
      h("summary", null, h("span", { class: "gd-cico", "aria-hidden": "true" }, tag?.ico || "•"),
        h("span", { class: "gd-ctit" }, h("b", null, t.title), h("span", { class: "xs muted" }, `${tag?.label || ""}・${t.lv}`)),
        t.choko ? h("span", { class: "gd-badge" }, "巧克力有補充") : null),
      h("div", { class: "gd-cin" },
        h("p", { class: "gd-one" }, t.one),
        viz(t.viz),
        t.items ? h("figure", { class: "gd-fig" }, t.itemsLabel ? h("div", { class: "small gd-flabel" }, t.itemsLabel) : null, itemRow(t.items, "sm")) : null,
        h("div", { class: "gd-cols" },
          h("div", null, h("h4", null, "為什麼"), h("ul", { class: "gd-list" }, t.why.map((x) => h("li", null, x)))),
          t.how ? h("div", null, h("h4", null, "怎麼做"), h("ul", { class: "gd-list" }, t.how.map((x) => h("li", null, x)))) : null),
        t.choko ? h("div", { class: "gd-choko" }, h("b", null, "🍫 巧克力的做法"), h("p", null, t.choko)) : null,
        h("p", { class: "xs muted gd-src" }, "出處：", h("a", { href: D.sources[0].url, ...ext }, "TFTips 攻略指南"), "（本站用自己的話重新整理）")));
  }
  function viewTips() {
    const chip = (id, label) => h("button", { type: "button", class: "pr-chip", "aria-pressed": String(st.tag === id), onclick: () => { st.tag = id; render(); } }, label);
    const list = D.tips.filter((t) => st.tag === "all" || t.tag === st.tag);
    return h("div", null,
      h("p", { class: "pr-lead" }, "TFTips「攻略指南」的 22 條觀念，用自己的話重新整理，能畫成圖的都配了圖（站位、回合、裝備、金幣）。跟巧克力打法不一樣的地方，下面會另外寫「巧克力的做法」。點標題展開。"),
      h("div", { class: "pr-bar", role: "group", "aria-label": "篩選" }, chip("all", `全部 ${D.tips.length}`), D.tags.map((g) => chip(g.id, `${g.ico} ${g.label} ${D.tips.filter((t) => t.tag === g.id).length}`)),
        h("button", { type: "button", class: "pr-chip", onclick: () => { st.openAll = !st.openAll; render(); } }, st.openAll ? "全部收起" : "全部展開")),
      h("div", { class: "gd-cards" }, list.map(tipCard)));
  }

  /* ---------- 遊戲機制 ---------- */
  function viewMech() {
    return h("div", null,
      h("p", { class: "pr-lead" }, "遊戲沒寫清楚的規則：輸了扣多少血、商店怎麼抽、傷害怎麼算、普攻打誰、加時賽、暴擊、升星裝備跑去哪、解鎖。數字照 TFTips 機制頁，說明和圖是本站重新整理的。"),
      h("div", { class: "gd-mgrid" }, D.mech.map((m) => h("a", { class: "gd-mcard", href: "#m/" + m.id }, h("span", { class: "gd-mico", "aria-hidden": "true" }, m.ico), h("b", null, m.title), h("span", { class: "xs muted" }, firstLine(m))))));
  }
  const firstLine = (m) => m.blocks.filter((b) => b.t === "h").map((b) => b.v).slice(0, 3).join("・") || "";
  function viewMechOne(id) {
    const m = D.mech.find((x) => x.id === id);
    if (!m) return h("div", null, h("a", { class: "btn ghost", href: "#mech" }, "← 回遊戲機制"), h("p", { class: "pr-empty" }, "找不到這一節。"));
    const i = D.mech.indexOf(m), prev = D.mech[i - 1], next = D.mech[i + 1];
    return h("article", { class: "gd-art" },
      h("a", { class: "btn ghost", href: "#mech" }, "← 回遊戲機制"),
      h("h2", { class: "gd-h2" }, h("span", { "aria-hidden": "true" }, m.ico + " "), m.title),
      m.blocks.map(block),
      h("p", { class: "xs muted gd-src" }, "出處：", h("a", { href: m.src, ...ext }, "TFTips 機制與規則詳解"), "（數字照原頁，說明和圖由本站重新整理；遊戲改版時以遊戲內為準）"),
      h("nav", { class: "gd-pn" }, prev ? h("a", { class: "btn ghost", href: "#m/" + prev.id }, "← " + prev.title) : h("span"), next ? h("a", { class: "btn ghost", href: "#m/" + next.id }, next.title + " →") : h("span")));
  }

  /* ---------- 測試服 ---------- */
  const DIRS = { up: ["▲", "加強"], down: ["▼", "削弱"], adj: ["◆", "調整"], new: ["＋", "新增"], removed: ["✕", "拿掉"] };
  // 站主 2026-12-09：不要有範圍，每個數值加減多少都寫出來
  function diffTag(from, to, dir, what, isUnit, labels) {
    const nums = (x) => (String(x || "").match(/-?\d+(?:\.\d+)?/g) || []).map(Number);
    const a = nums(from), b = nums(to);
    if (!a.length || a.length !== b.length || /→/.test(from)) return null;
    const isPct = /%/.test(from + to), star = a.length > 1 && (/星/.test(what || "") || (isUnit && a.length <= 3 && !/3 星/.test(what || "")));
    const segs = a.map((x, i) => { const d = Math.round((b[i] - x) * 100) / 100; if (!d) return null;
      const rel = !isPct && x ? Math.round(Math.abs(d / x) * 100) : null;
      return (labels?.[i] ? labels[i] + " " : star ? `${i + 1}★ ` : a.length > 1 ? `第 ${i + 1} 個 ` : "") + (d > 0 ? "+" : "−") + Math.abs(d) + (isPct ? "%" : "") + (rel != null ? `（${d > 0 ? "+" : "−"}${rel}%）` : ""); }).filter(Boolean);
    if (!segs.length) return null;
    return h("span", { class: "pc-pct p-" + dir }, segs.map((x, i, l) => h("span", { class: "pc-seg" }, x + (i < l.length - 1 ? "・" : ""))));
  }
  function pIcon(it) {
    if (it.unit) return champ(it.unit, "sm");
    if (it.item) return item(it.item, "sm");
    if (it.trait) return trait(it.trait, 30);
    const sp = D.ref.a?.[it.name.replace(/（增幅）$/, "")];
    if (sp != null) return h("span", { class: "ico sm item pico", role: "img", "aria-label": it.name }, h("span", { class: "spr", "aria-hidden": "true", style: spr(D.sprites.i, sp) }));
    return h("span", { class: "ico sm item pico" }, h("span", { class: "fb" }, it.name.replace(/[（(].*/, "").slice(0, 2)));
  }
  function pcard(it) {
    const rows = [it, ...(it.more || [])];
    return h("div", { class: "pcard " + (it.dir === "new" || it.dir === "removed" ? "adj gd-" + it.dir : it.dir) },
      pIcon(it),
      h("div", { class: "pc-txt" },
        h("div", { class: "pc-head" }, h("b", null, it.name), h("span", { class: "dirtag " + (DIRS[it.dir] ? (it.dir === "new" || it.dir === "removed" ? "adj" : it.dir) : "adj") }, (DIRS[it.dir] || DIRS.adj).join(" "))),
        rows.map((r) => h("div", { class: "pc-row" + (r !== it && r.dir ? " r-" + r.dir : "") }, r.what ? h("span", { class: "small" }, r.what) : null,
          r.from || r.to ? h("span", { class: "pc-ft" }, r.from ? h("s", null, r.from) : null, r.from ? " → " : null, h("b", null, r.to), diffTag(r.from, r.to, (r !== it && r.dir) || it.dir, r.what, !!it.unit, r.labels)) : null)),
        it.note ? h("div", { class: "xs muted" }, it.note) : null));
  }
  function viewPbe() {
    const P = D.pbe, all = P.groups.flatMap((g) => g.items), n = (d) => all.filter((x) => x.dir === d).length;
    return h("div", { class: "pchart" },
      h("p", { class: "pr-lead" }, P.intro),
      h("p", { class: "small" }, h("b", null, `${P.patch} 測試服`), `　最後檢查：${D.pbeCheckedAt}（台灣時間）`),
      h("div", { class: "pc-count", "aria-label": "改動統計" }, ["up", "down", "adj", "new", "removed"].filter((d) => n(d)).map((d) => h("span", { class: "dirtag " + (d === "new" || d === "removed" ? "adj" : d) }, `${DIRS[d].join(" ")} ${n(d)}`))),
      P.notChanged ? h("p", { class: "gd-note small" }, P.notChanged) : null,
      P.groups.map((g) => h("div", { class: "pgroup" }, h("h3", null, g.label, h("span", { class: "xs muted" }, ` ${g.items.length} 項`)), h("div", { class: "pgrid2" }, g.items.map(pcard)))),
      h("p", { class: "xs muted" }, "來源：", h("a", { href: P.src, ...ext }, P.srcName), "。數值照原頁；增幅、遭遇的說明是本站重新整理的。已經上正式服的改動看首頁「版本主軸 → 改動一覽」。"));
  }

  /* ---------- 版面 ---------- */
  const TABS = [["tips", "📘 攻略觀念"], ["mech", "⚙️ 遊戲機制"], ["pbe", "🧪 測試服改動"]];
  function route() {
    const hs = location.hash.slice(1);
    if (hs.startsWith("m/")) return { tab: "mech", one: hs.slice(2) };
    if (hs.startsWith("t-")) return { tab: "tips", anchor: hs };
    return { tab: TABS.some(([k]) => k === hs) ? hs : "tips" };
  }
  function render() {
    const r = route(), app = $("#gd-app");
    app.replaceChildren(
      h("div", { class: "pr-tabs", role: "tablist" }, TABS.map(([k, label]) => h("a", { class: "pr-tab", role: "tab", href: "#" + k, "aria-selected": String(r.tab === k) }, label))),
      r.tab === "mech" ? (r.one ? viewMechOne(r.one) : viewMech()) : r.tab === "pbe" ? viewPbe() : viewTips(),
      h("p", { class: "xs muted gd-foot" }, `資料整理：${D.updated}。`));
    if (r.anchor) { const el = document.getElementById(r.anchor); if (el) { el.open = true; el.scrollIntoView({ block: "start" }); } }
    else if (r.one) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", render);
  fetch("data.json?v=" + Date.now().toString(36).slice(0, -4)).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    D = d; $("#gd-loading").remove(); $("#gd-app").hidden = false; render();
    // 每天檢查只更新 pbe-check.json（站主 12/15：每天檢查、不要花太多 token），沒變就不重建 data.json
    fetch("pbe-check.json?v=" + Date.now().toString(36)).then((r) => r.ok ? r.json() : null).then((c) => { if (c?.checkedAt && c.checkedAt > (D.pbeCheckedAt || "")) { D.pbeCheckedAt = c.checkedAt; if (route().tab === "pbe") render(); } }).catch(() => {});
  }).catch((e) => { $("#gd-loading").textContent = "資料載入失敗，請重新整理（" + e.message + "）"; });
})();
