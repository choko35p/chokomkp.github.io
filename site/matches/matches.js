/* 高手對局（2026-11-29 站主：「每個高手的近期對戰，每個戰績點開要有八個人的陣容裝備羈絆…陣容跟裝備跟羈絆趨勢」）
   資料：data/s19/matches/meta.json（字典、玩家、每日趨勢）＋ d-YYYYMMDD.json（那天的對局，每場八人）
   每場：[對局id, 結束時間ms, 秒數, 八人]；每人：[玩家編號, 名次, 等級, 棋子[[棋子編號, 星級, [裝備編號]]], 羈絆[[羈絆編號, 樣式, 數量]]] */
(() => {
  "use strict";
  const ROOT = (document.currentScript && document.currentScript.dataset.root) ?? "../";   // 預覽用的獨立頁是 data-root=""（空字串也要照用）
  const DATA = ROOT + "data/s19/matches/";
  const SITE = (document.currentScript && document.currentScript.dataset.site) || ROOT || "./";   // 陣容攻略連結（預覽用的獨立頁指到正式站）
  const $app = document.getElementById("mt-app");
  const M = { meta: null, days: {}, st: { tab: "m", day: null, win: false, q: "", pq: "", tk: "c", tm: "rate", show: 30, open: new Set() } };

  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "style" && typeof v === "object") Object.assign(el.style, v);
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : String(k));
    return el;
  };
  const ON_LIVE = /(^|\.)chokomkp\.com$/.test(location.hostname);   // 預覽站不吃網址後面的 ?v=，只有正式站加
  const get = (f) => fetch(DATA + f + (ON_LIVE ? "?v=" + (M.meta ? M.meta.gen : Date.now()) : "")).then((r) => { if (!r.ok) throw new Error(f + " " + r.status); return r.json(); });
  const pad = (n) => String(n).padStart(2, "0");
  const twTime = (ms) => { const d = new Date(ms + 8 * 3600e3); return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const dayLabel = (d) => `${+d.slice(4, 6)}/${+d.slice(6, 8)}`;
  const pct = (x) => (x * 100).toFixed(1) + "%";

  // ── 圖示（精靈圖） ──
  function spriteStyle(sp, i) {
    const c = i % sp.cols, r = Math.floor(i / sp.cols);
    return { backgroundImage: `url(${ROOT}${sp.src})`, backgroundSize: `${sp.cols * 100}% ${sp.rows * 100}%`,
      backgroundPosition: `${sp.cols > 1 ? (c / (sp.cols - 1)) * 100 : 0}% ${sp.rows > 1 ? (r / (sp.rows - 1)) * 100 : 0}%` };
  }
  const U = (i) => M.meta.units[i], I = (i) => M.meta.items[i], T = (i) => M.meta.traits[i];
  function unitIcon(ui, star, items, small) {
    const [key, zh, cost, sp] = U(ui);
    return h("span", { class: "mt-u" + (small ? " sm" : ""), title: zh },
      star > 1 ? h("span", { class: "mt-star s" + star }, "★".repeat(star)) : h("span", { class: "mt-star" }, ""),
      h("span", { class: "mt-ui c" + (cost || 0), style: sp != null ? spriteStyle(M.meta.sprites.u, sp) : null }, sp == null ? zh.slice(0, 2) : ""),
      small ? null : h("span", { class: "mt-zh" }, zh),
      items && items.length ? h("span", { class: "mt-its" }, items.map(itemIcon)) : null);
  }
  function itemIcon(ii) {
    const [key, zh, sp, file] = I(ii);
    if (sp != null) return h("span", { class: "mt-it", title: zh, style: spriteStyle(M.meta.sprites.i, sp) });
    if (file) return h("img", { class: "mt-it", src: `${ROOT}icons/items/${key}.webp`, alt: zh, title: zh, loading: "lazy" });
    return h("span", { class: "mt-it txt", title: zh }, zh.slice(0, 1));
  }
  function traitChip(t) {
    const [key, zh, sp] = T(t[0]);
    return h("span", { class: "mt-tr st" + t[1], title: `${zh} ${t[2]}` },
      sp != null ? h("span", { class: "mt-ti", style: spriteStyle(M.meta.sprites.t, sp) }) : null, h("b", null, t[2]), h("span", { class: "mt-tn" }, zh));
  }
  const pname = (i) => M.meta.pnames[i];
  function compChip(ci) {
    if (ci == null || ci < 0) return null;
    const [id, name, sp] = M.meta.comps[ci];
    return h("a", { class: "mt-comp", href: `${SITE}?s=19#c-${id.replace(/_/g, "-")}`, title: "看這套的攻略" },
      sp != null ? h("span", { class: "mt-ci", style: spriteStyle(M.meta.sprites.u, sp) }) : null, name);
  }

  // ── 讀每天的對局 ──
  async function loadDay(d) { if (!M.days[d]) M.days[d] = await get(`d-${d}.json`); return M.days[d]; }
  async function loadAll() { await Promise.all(M.meta.days.map(([d]) => loadDay(d))); return M.meta.days.flatMap(([d]) => M.days[d]); }

  function unitMatch(p, q) { return p[3].some((u) => U(u[0])[1].includes(q) || U(u[0])[0].toLowerCase().includes(q.toLowerCase())); }
  // ── 對局卡 ──
  function matchCard(g, focus) {
    const [id, ts, len, ps] = g;
    const me = focus != null ? ps.find((p) => p[0] === focus) : ps[0];
    const open = M.st.open.has(id);
    const head = h("button", { class: "mt-mh", "aria-expanded": open ? "true" : "false", onclick: () => { open ? M.st.open.delete(id) : M.st.open.add(id); render(); } },
      h("span", { class: "mt-pl p" + me[1] }, me[1]),
      h("span", { class: "mt-mn" }, h("b", null, pname(me[0])), h("span", { class: "muted small" }, ` ${twTime(ts)}・${Math.floor(len / 60)} 分・${me[2]} 等`),
        me[5] >= 0 ? h("span", { class: "small mt-cn" }, M.meta.comps[me[5]][1]) : null),
      h("span", { class: "mt-row" }, me[3].map((u) => unitIcon(u[0], u[1], u[2], true))),
      h("span", { class: "mt-caret", "aria-hidden": "true" }, open ? "▲" : "▼"));
    return h("article", { class: "mt-card" + (open ? " open" : "") }, head, open ? h("div", { class: "mt-eight" }, ps.map((p) => playerRow(p, p[0] === focus))) : null);
  }
  function playerRow(p, me) {
    return h("div", { class: "mt-pr" + (me ? " me" : "") },
      h("div", { class: "mt-prh" },
        h("span", { class: "mt-pl p" + p[1] }, p[1]),
        h("a", { class: "mt-pn", href: "#p/" + encodeURIComponent(pname(p[0])) }, pname(p[0])),
        h("span", { class: "muted small" }, `${p[2]} 等`),
        compChip(p[5]),
        h("span", { class: "mt-trs" }, p[4].map(traitChip))),
      h("div", { class: "mt-units", onclick: (e) => {   // 手機看不到滑鼠提示：點棋子在下面列出它的裝備
        const el = e.target.closest(".mt-u"); if (!el) return; const cap = el.parentNode.nextSibling; cap.textContent = el.dataset.cap || ""; } },
        p[3].map((u) => { const el = unitIcon(u[0], u[1], u[2], false);
          el.dataset.cap = U(u[0])[1] + (u[2].length ? "：" + u[2].map((i) => I(i)[1]).join("、") : "：沒有裝備"); return el; })),
      h("div", { class: "mt-cap small muted" }));
  }

  // ── 分頁：對局 ──
  async function viewMatches() {
    const st = M.st; const day = st.day || M.meta.days[0][0];
    const gs = st.day === "all" ? await loadAll() : await loadDay(day);
    let list = gs;
    if (st.q) list = list.filter((g) => g[3].some((p) => (!st.win || p[1] === 1) && unitMatch(p, st.q)));
    else if (st.win) list = list.slice();   // 沒搜棋子時，每場本來就先顯示第一名
    const bar = h("div", { class: "mt-bar" },
      M.meta.days.map(([d, n]) => h("button", { class: "mt-chip", "aria-pressed": String(day === d && st.day !== "all"), onclick: () => { st.day = d; st.show = 30; render(); } }, `${dayLabel(d)}（${n}）`)),
      h("button", { class: "mt-chip", "aria-pressed": String(st.day === "all"), onclick: () => { st.day = "all"; st.show = 30; render(); } }, "全部"),
      h("label", { class: "mt-chk" }, h("input", { type: "checkbox", checked: st.win, onchange: (e) => { st.win = e.target.checked; render(); } }), " 只看第一名用的"),
      h("input", { class: "mt-search", type: "search", placeholder: "搜棋子（例：燼）", value: st.q, oninput: (e) => { st.q = e.target.value.trim(); st.show = 30; clearTimeout(M.t); M.t = setTimeout(render, 250); } }));
    const shown = list.slice(0, st.show);
    return [bar, h("p", { class: "muted small" }, `${list.length} 場${st.q ? "（有「" + st.q + "」" + (st.win ? "且拿第一" : "") + "）" : ""}，時間是台灣時間。點一場看八個人。`),
      shown.map((g) => {
        if (st.win && !st.q) return matchCard(g, null);
        if (st.q) { const p = g[3].find((p) => (!st.win || p[1] === 1) && unitMatch(p, st.q)); return matchCard(g, p ? p[0] : null); }
        return matchCard(g, null);
      }),
      list.length > st.show ? h("button", { class: "btn ghost mt-more", onclick: () => { st.show += 30; render(); } }, `再多 30 場（還有 ${list.length - st.show} 場）`) : null];
  }

  // ── 分頁：玩家 ──
  function viewPlayers() {
    const st = M.st; const q = st.pq.toLowerCase();
    // 站主 2026-11-29「排序不要從第一名往下，要從最近的有分的往下」→ 照最近一場排，最近有打的在最上面
    const rows = M.meta.players.filter((p) => !q || p[0].toLowerCase().includes(q)).sort((a, b) => b[5] - a[5]).slice(0, 100);
    return [h("div", { class: "mt-bar" }, h("input", { class: "mt-search", type: "search", placeholder: "搜玩家遊戲 ID", value: st.pq, oninput: (e) => { st.pq = e.target.value.trim(); clearTimeout(M.t); M.t = setTimeout(render, 250); } })),
      h("p", { class: "muted small" }, `這段期間出現在這些對局裡的 ${M.meta.players.length} 位玩家，最近有打的排在最上面；最多列 100 位，用搜尋找其他人。`),
      h("div", { class: "mt-tablewrap" }, h("table", { class: "mt-table" },
        h("thead", null, h("tr", null, h("th", null, "玩家"), h("th", null, "場數"), h("th", null, "平均名次"), h("th", null, "前四"), h("th", null, "第一"), h("th", null, "最近一場"))),
        h("tbody", null, rows.map((p) => h("tr", null,
          h("td", null, h("a", { href: "#p/" + encodeURIComponent(p[0]) }, p[0])), h("td", null, p[1]), h("td", null, p[2].toFixed(2)),
          h("td", null, pct(p[3] / p[1])), h("td", null, p[4]), h("td", { class: "muted" }, twTime(p[5])))))))];
  }
  async function viewPlayer(name) {
    const all = await loadAll(); const pi = M.meta.pnames.indexOf(name);
    const mine = all.filter((g) => g[3].some((p) => p[0] === pi));
    const pl = mine.map((g) => g[3].find((p) => p[0] === pi));
    const n = pl.length, avg = n ? pl.reduce((a, p) => a + p[1], 0) / n : 0;
    const cu = {}; for (const p of pl) for (const u of p[3]) cu[u[0]] = (cu[u[0]] || 0) + 1;
    const top = Object.entries(cu).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return [h("p", null, h("a", { href: "#p" }, "← 全部玩家")),
      h("h2", { class: "mt-h2" }, name),
      n ? h("div", { class: "mt-stats" },
        [["場數", n], ["平均名次", avg.toFixed(2)], ["前四", pct(pl.filter((p) => p[1] <= 4).length / n)], ["第一", pl.filter((p) => p[1] === 1).length]].map(([k, v]) => h("div", { class: "mt-stat" }, h("b", null, v), h("span", null, k))))
        : h("p", { class: "muted" }, "這段期間沒有找到這位玩家的對局。"),
      n ? h("div", { class: "mt-sub" }, h("h3", null, "最常用的棋子"), h("div", { class: "mt-row" }, top.map(([u, c]) => h("span", { class: "mt-cnt" }, unitIcon(+u, 1, [], true), h("small", null, c))))) : null,
      n ? h("h3", { class: "mt-sub" }, `近期對局（${n} 場，新的在上面）`) : null,
      mine.slice(0, M.st.show).map((g) => matchCard(g, pi)),
      mine.length > M.st.show ? h("button", { class: "btn ghost mt-more", onclick: () => { M.st.show += 30; render(); } }, "再多 30 場") : null];
  }

  // ── 分頁：趨勢 ──
  function viewTrend() {
    const st = M.st; const days = M.meta.days.map(([d]) => d).slice().reverse();   // 舊 → 新
    const tr = M.meta.trend; const kind = st.tk;
    const name = (k) => kind === "u" ? U(k)[1] : kind === "i" ? I(k)[1] : kind === "c" ? M.meta.comps[k][1] : T(k)[1];
    // 站主 2026-11-29「趨勢那邊要能連接到陣容」：陣容名字點了開那套的攻略
    const compLink = (k) => h("a", { href: `${SITE}?s=19#c-${M.meta.comps[k][0].replace(/_/g, "-")}`, title: "看這套的攻略" }, M.meta.comps[k][1]);
    const icon = (k) => kind === "u" ? unitIcon(+k, 1, [], true) : kind === "i" ? itemIcon(+k) : kind === "c" ? (M.meta.comps[k][2] != null ? h("span", { class: "mt-ci big", style: spriteStyle(M.meta.sprites.u, M.meta.comps[k][2]) }) : null) : traitChip([+k, 3, ""]);
    const tot = {};
    for (const d of days) for (const [k, v] of Object.entries(tr[d][kind])) { tot[k] = tot[k] || [0, 0]; tot[k][0] += v[0]; tot[k][1] += v[1]; }
    const minN = kind === "i" ? 40 : kind === "c" ? 20 : 30;
    let keys = Object.keys(tot).filter((k) => tot[k][0] >= minN);
    if (st.tm === "rate") keys.sort((a, b) => tot[b][0] - tot[a][0]); else keys.sort((a, b) => tot[a][1] / tot[a][0] - tot[b][1] / tot[b][0]);
    keys = keys.slice(0, 40);
    const cell = (d, k) => { const v = tr[d][kind][k]; if (!v) return h("td", { class: "muted" }, "—");
      return h("td", null, st.tm === "rate" ? pct(v[0] / tr[d].n) : (v[1] / v[0]).toFixed(2), h("small", { class: "muted" }, ` ${v[0]}`)); };
    const spark = (k) => { const ys = days.map((d) => { const v = tr[d][kind][k]; return v ? (st.tm === "rate" ? v[0] / tr[d].n : v[1] / v[0]) : null; });
      const ok = ys.filter((y) => y != null); if (ok.length < 2) return h("span", null, "");
      const lo = Math.min(...ok), hi = Math.max(...ok), W = 80, H = 22;
      const pts = ys.map((y, i) => y == null ? null : [(i / (ys.length - 1)) * W, st.tm === "rate" ? H - ((y - lo) / (hi - lo || 1)) * H : ((y - lo) / (hi - lo || 1)) * H]).filter(Boolean);
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", `-2 -2 ${W + 4} ${H + 4}`); svg.setAttribute("class", "mt-spark");
      const pl = document.createElementNS(svg.namespaceURI, "polyline"); pl.setAttribute("points", pts.map((p) => p.join(",")).join(" ")); svg.append(pl); return svg; };
    return [h("div", { class: "mt-bar" },
        [["c", "陣容"], ["u", "棋子"], ["t", "羈絆"], ["i", "裝備"]].map(([k, t]) => h("button", { class: "mt-chip", "aria-pressed": String(kind === k), onclick: () => { st.tk = k; render(); } }, t)),
        h("span", { class: "mt-sep" }),
        [["rate", "出場率"], ["avg", "平均名次"]].map(([k, t]) => h("button", { class: "mt-chip", "aria-pressed": String(st.tm === k), onclick: () => { st.tm = k; render(); } }, t))),
      h("p", { class: "muted small" }, st.tm === "rate"
        ? `每天有幾 % 的玩家用到（${kind === "t" ? "羈絆要有開" : kind === "i" ? "身上任一隻棋子帶著" : kind === "c" ? "陣容是照網站 T 度表的分法認的，大約八成的盤認得出來" : "場上有這隻"}），小字是人次。照總出場數排前 40；線往上＝越來越多人用。`
        : `用到的人平均拿第幾名（越小越好），小字是人次。只列總共出現 ${minN} 人次以上的；線往上＝名次越來越好。`),
      h("div", { class: "mt-tablewrap" }, h("table", { class: "mt-table mt-trend" },
        h("thead", null, h("tr", null, h("th", null, kind === "u" ? "棋子" : kind === "t" ? "羈絆" : kind === "c" ? "陣容" : "裝備"), days.map((d) => h("th", null, dayLabel(d))), h("th", null, "走勢"))),
        h("tbody", null, keys.map((k) => h("tr", null, h("td", null, h("div", { class: "mt-tn1" }, icon(k), kind === "c" ? compLink(k) : h("span", null, name(k)))), days.map((d) => cell(d, k)), h("td", null, spark(k)))))))];
  }

  // ── 外框 ──
  async function render() {
    const st = M.st; const hash = decodeURIComponent(location.hash.slice(1));
    st.tab = hash.startsWith("p") ? "p" : hash.startsWith("t") ? "t" : "m";
    const player = hash.startsWith("p/") ? hash.slice(2) : null;
    const tabs = h("nav", { class: "mt-tabs" }, [["m", "#m", "對局"], ["p", "#p", "玩家"], ["t", "#t", "趨勢"]].map(([k, href, t]) =>
      h("a", { href, class: "mt-tab", "aria-current": st.tab === k ? "page" : null }, t)));
    const last = M.meta.last ? twTime(M.meta.last) : "—";
    const info = h("p", { class: "mt-info small muted" }, `共 ${M.meta.matches.toLocaleString()} 場、${M.meta.players.length.toLocaleString()} 位玩家，${M.meta.first ? twTime(M.meta.first) : "—"} 到 ${last}（台灣時間）。網站不定期更新，不是即時的。`);
    let body;
    try { body = st.tab === "p" ? (player ? await viewPlayer(player) : viewPlayers()) : st.tab === "t" ? viewTrend() : await viewMatches(); }
    catch (e) { body = h("p", { class: "muted" }, "資料讀取失敗，重新整理再試一次。"); console.error(e); }
    $app.replaceChildren(tabs, info, h("div", { class: "mt-body" }, body));
  }
  window.addEventListener("hashchange", () => { M.st.show = 30; render(); window.scrollTo(0, 0); });
  get("meta.json").then((m) => {
    M.meta = m; m.pnames = m.players.map((p) => p[0]);
    // 對局檔裡的玩家編號是建檔時的順序，meta.players 照場數重排過，用 pidx 對回
    m.pnames = m.pidx || m.pnames;
    document.getElementById("mt-loading").remove(); $app.hidden = false; render();
  }).catch((e) => { document.getElementById("mt-loading").textContent = "資料讀取失敗，重新整理再試一次。"; console.error(e); });
})();
