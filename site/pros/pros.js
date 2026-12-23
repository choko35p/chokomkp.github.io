/* 高手教學庫（站主 2026-11-17：「就是一個教學庫一個課本的概念」；2026-12-22 全部重編：一篇一個大字，跟戰棋快報同一套版面）
   資料：book.json（文章，tools/zine/build.py 產生）、videos.json（高手影片）。排版零件在 zine.js。
   網址：#book、#p/<部>、#a/<文章id>、#videos；舊的 #review #units #traits 轉去 S19 攻略頁。 */
(function () {
  "use strict";
  const Z = window.ZINE, { h, title, art, get } = Z;
  const $ = (s, r = document) => r.querySelector(s);
  // 預覽站（512 檔上限）放不下 s19/：連去正式站那頁
  const LIVE = /(^|\.)chokomkp\.com$/.test(location.hostname) || /^(localhost|127\.)/.test(location.hostname), S19 = LIVE ? "../s19/" : "https://chokomkp.com/s19/", EXT = LIVE ? {} : { target: "_blank", rel: "noopener" };
  const NUM = ["一", "二", "三", "四", "五", "六"];
  let B = null, V = null, vq = "all", vmore = 30;
  const all = () => B.parts.flatMap((p, pi) => p.articles.map((a) => ({ ...a, part: p, pi })));

  /* 課本站位圖：預覽站站主可以自己排（站主 2026-11-29「讓我能在預覽那邊排」）。
     存在預覽站資料庫 boards/book__<文章id>__<第幾張>；上線時寫進 tools/zine/pos.json 再 build。正式站沒有 window.claude，什麼都不做。 */
  const BOARD = (() => {
    const ROLE = { tank: ["主坦", "#c4513a"], front: ["前排", "#4f939c"], carry: ["主 C", "#b8871c"], back: ["後排", "#6b8060"], support: ["輔助", "#8f83a8"] };
    const O = { on: false, db: null, docs: {} };
    const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
    function svg(f) {
      const R = 26, dx = R * Math.sqrt(3), dy = R * 1.5, W = Math.trunc(dx * 7.5 + 20), H = Math.trunc(dy * 3 + 2 * R + 46), cell = {};
      for (const u of f.units || []) { const c = u.cell.toUpperCase(); cell[(c.charCodeAt(0) - 65) + "," + (parseInt(c.slice(1), 10) - 1)] = u; }
      const g = [`<text x="${(W / 2).toFixed(0)}" y="14" text-anchor="middle" class="fg-ax">▲ 對手這邊</text>`];
      for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
        const cx = 10 + dx / 2 + c * dx + (r % 2 ? dx / 2 : 0), cy = 30 + R + r * dy;
        const pts = [0, 1, 2, 3, 4, 5].map((k) => `${(cx + R * Math.cos((60 * k - 30) * Math.PI / 180)).toFixed(1)},${(cy + R * Math.sin((60 * k - 30) * Math.PI / 180)).toFixed(1)}`).join(" ");
        const u = cell[r + "," + c];
        if (u) {
          const col = (ROLE[u.role] || ["", "var(--muted)"])[1];
          g.push(`<polygon points="${pts}" fill="${col}" stroke="none"/>`, `<text x="${cx.toFixed(1)}" y="${(cy + 1).toFixed(1)}" text-anchor="middle" class="fg-hn${(u.name || "").length > 3 ? " s" : ""}">${esc((u.name || "").slice(0, 4))}</text>`);
          if (u.star) g.push(`<text x="${cx.toFixed(1)}" y="${(cy + 14).toFixed(1)}" text-anchor="middle" class="fg-hs">${"★".repeat(+u.star)}</text>`);
        } else g.push(`<polygon points="${pts}" class="fg-hex"/>`);
      }
      const leg = Object.entries(ROLE).filter(([k]) => (f.units || []).some((u) => u.role === k)).map(([, v]) => `<span><i style="background:${v[1]}"></i>${v[0]}</span>`).join("");
      const lst = (f.units || []).filter((u) => u.note).map((u) => `<li><b>${esc(u.name)}</b>（${esc(u.note)}）</li>`).join("");
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(f.title || "站位圖")}">${g.join("")}</svg><div class="fg-leg">${leg}</div>${lst ? "<ul class=fg-bl>" + lst + "</ul>" : ""}`;
    }
    function paint(el, f) { el.innerHTML = svg(f); }
    function decorate(root) {
      if (!O.on) return;
      root.querySelectorAll(".fg-board[data-bk]").forEach((el) => {
        let f; try { f = JSON.parse(el.dataset.board); } catch { return; }
        const key = el.dataset.bk, saved = O.docs[key];
        if (saved?.units) { f = { ...f, units: saved.units }; paint(el, f); }
        const fig = el.closest("figure") || el;
        if (fig.querySelector(".bk-own")) return;
        const bar = h("div", { class: "bk-own" },
          h("button", { class: "btn small", type: "button", onclick: () => edit(el, key, f) }, "✎ 排站位"),
          saved ? h("span", { class: "muted small" }, "（巧克力排過，上線時會用這張）") : null);
        fig.appendChild(bar);
      });
    }
    function edit(el, key, f0) {
      const st = { units: JSON.parse(JSON.stringify(f0.units || [])), sel: null, msg: "" };
      const cells = (r, c) => String.fromCharCode(65 + r) + (c + 1);
      const at = (cid) => st.units.find((u) => u.cell.toUpperCase() === cid);
      const back = h("div", { class: "bk-ed-back" });
      const box = h("div", { class: "bk-ed", role: "dialog", "aria-label": "排站位" });
      back.appendChild(box); document.body.appendChild(back);
      const close = () => back.remove();
      back.addEventListener("click", (e) => { if (e.target === back) close(); });
      function draw() {
        box.innerHTML = "";
        const grid = h("div", { class: "bk-ed-grid" });
        for (let r = 0; r < 4; r++) {
          const row = h("div", { class: "bk-ed-row" + (r % 2 ? " odd" : "") });
          for (let c = 0; c < 7; c++) {
            const cid = cells(r, c), u = at(cid);
            const b = h("button", { type: "button", class: "bk-ed-cell" + (u ? " has r-" + (u.role || "x") : "") + (st.sel === cid ? " sel" : ""), draggable: u ? "true" : "false", title: u ? "拖去別格換位置；右鍵拿掉" : "點一下放棋" },
              u ? h("span", null, (u.name || "").slice(0, 4)) : "", u?.star ? h("i", null, "★".repeat(+u.star)) : null);
            b.addEventListener("click", () => {
              if (u) { st.sel = cid; }
              else if (st.sel && at(st.sel)) { at(st.sel).cell = cid; st.sel = cid; }   // 選了棋子再點空格＝搬過去
              else { st.units.push({ cell: cid, name: "新棋子", role: "back", star: 2 }); st.sel = cid; }
              draw();
            });
            b.addEventListener("contextmenu", (e) => { e.preventDefault(); if (u) { st.units = st.units.filter((x) => x !== u); if (st.sel === cid) st.sel = null; draw(); } });
            b.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/plain", cid); });
            b.addEventListener("dragover", (e) => e.preventDefault());
            b.addEventListener("drop", (e) => {
              e.preventDefault(); const from = e.dataTransfer.getData("text/plain"), mv = at(from); if (!mv || from === cid) return;
              const other = at(cid); if (other) other.cell = from; mv.cell = cid; st.sel = cid; draw();
            });
            row.appendChild(b);
          }
          grid.appendChild(row);
        }
        const u = st.sel && at(st.sel);
        const form = u ? h("div", { class: "bk-ed-form" },
          h("label", null, "名稱 ", h("input", { value: u.name || "", maxlength: "12", oninput: (e) => { u.name = e.target.value; } })),
          h("label", null, "角色 ", (() => { const s = h("select", { onchange: (e) => { u.role = e.target.value; draw(); } }); for (const [k, v] of Object.entries(ROLE)) { const o = h("option", { value: k }, v[0]); if (u.role === k) o.selected = true; s.appendChild(o); } return s; })()),
          h("label", null, "星級 ", (() => { const s = h("select", { onchange: (e) => { u.star = +e.target.value || undefined; draw(); } }); for (const v of [0, 1, 2, 3]) { const o = h("option", { value: String(v) }, v ? "★".repeat(v) : "不標"); if ((+u.star || 0) === v) o.selected = true; s.appendChild(o); } return s; })()),
          h("label", { class: "wide" }, "說明 ", h("input", { value: u.note || "", maxlength: "40", placeholder: "圖下面那行說明（可空）", oninput: (e) => { u.note = e.target.value || undefined; } })),
          h("button", { type: "button", class: "btn small ghost", onclick: () => { st.units = st.units.filter((x) => x !== u); st.sel = null; draw(); } }, "拿掉這隻"))
          : h("p", { class: "muted small" }, "點棋子改名稱、角色、星級；點空格放新棋子；拖棋子換位置；右鍵拿掉。最上面一排是最前排。");
        const prev = h("div", { class: "fg-board" }); paint(prev, { ...f0, units: st.units });
        box.append(h("div", { class: "bk-ed-h" }, h("b", null, "排站位：" + (f0.title || "")), h("button", { type: "button", class: "btn small ghost", onclick: close }, "關閉")),
          grid, form, h("div", { class: "bk-ed-prev" }, h("div", { class: "muted small" }, "文章裡會長這樣："), prev),
          h("div", { class: "bk-ed-act" },
            h("button", { type: "button", class: "btn", onclick: save }, "儲存"),
            O.docs[key] ? h("button", { type: "button", class: "btn ghost", onclick: reset }, "恢復原本的圖") : null,
            st.msg ? h("span", { class: "small" }, st.msg) : null));
      }
      async function save() {
        const [aid, n] = key.split(":"), doc = { compId: "book:" + key, article: aid, fig: +n, title: f0.title || "", units: st.units.map((u) => ({ ...u, name: (u.name || "").trim() || "？" })), at: new Date().toISOString() };
        try { await O.db.doc("boards/book__" + aid + "__" + n).set(doc); O.docs[key] = doc; paint(el, { ...f0, units: doc.units }); st.msg = "已儲存，下次更新時會套到正式站。"; decorateAgain(el); }
        catch (e) { console.error(e); st.msg = "儲存失敗，再按一次試試。"; }
        draw();
      }
      async function reset() {
        const [aid, n] = key.split(":");
        try { await O.db.doc("boards/book__" + aid + "__" + n).delete(); delete O.docs[key]; paint(el, f0); close(); decorateAgain(el); } catch (e) { console.error(e); st.msg = "沒有成功，再按一次試試。"; draw(); }
      }
      draw();
    }
    function decorateAgain(el) { const fig = el.closest("figure") || el; fig.querySelector(".bk-own")?.remove(); decorate(fig.parentNode || document); }
    async function start(after) {
      try {
        if (!window.claude?.use) return;
        const user = await window.claude.use("user"); if (!user?.isOwner?.()) return;
        const db = await window.claude.use("db"); if (!db) return;
        O.db = db; O.on = true;
        const got = await db.collection("boards").get();
        for (const d of got.docs || []) { const x = d.data(); if (x?.compId?.startsWith("book:")) O.docs[x.compId.slice(5)] = x; }
        after();
      } catch (e) { console.error("站主工具載入失敗", e); }
    }
    return { decorate, start, svg };
  })();
  Z.K.pos = (key, cap, f) => { const el = h("div", { class: "fg-board", "data-bk": key, "data-board": JSON.stringify(f) }); el.innerHTML = BOARD.svg(f);
    return h("figure", { class: "zn-pos" }, el, cap ? h("figcaption", null, cap) : null); };

  const row = (a) => h("a", { class: "zn-row", href: "#a/" + a.id }, art(a, "sq"), h("span", null, h("b", null, title(a.title)), h("small", null, a.one)), h("em", null, a.mins, h("small", null, "分")));
  function front() {
    return [
      h("header", { class: "nw-mast" }, h("h1", null, "高手教學庫"), h("p", null, h("span", null, `${all().length} 篇，從銅牌排到菁英`), h("span", null, `${B.updated.replaceAll("-", ".")} 更新`))),
      h("nav", { class: "zn-bands", "aria-label": "從你的段位開始看" }, B.parts.map((p, i) => h("a", { class: `tn-${p.tone}${["karashi", "toki", "nezu"].includes(p.tone) ? " lt" : ""}`, href: "#p/" + p.id }, h("i", null, i + 1), h("b", null, p.name), h("span", null, p.title), h("small", null, `${p.articles.length} 篇`)))),
      h("p", { class: "zn-lede" }, "從你現在的段位開始讀就好。每篇先給三條結論，最後有一張下一場照著做的清單。"),
      B.parts.map((p, i) => h("section", { class: "zn-part", id: "p-" + p.id }, h("header", null, h("span", null, `第${NUM[i]}部`), h("h2", null, p.name), h("b", null, p.title), h("p", null, p.intro)), h("div", null, p.articles.map(row)))),
      h("section", { class: "zn-out" }, h("a", { href: S19, ...EXT }, h("b", null, "S19 攻略"), h("span", null, "這季的解鎖、賭牌、一套一篇")), LIVE ? h("a", { href: "../focus/" }, h("b", null, "單項練習"), h("span", null, "看完直接動手擺盤")) : null, h("a", { href: "#videos" }, h("b", null, "整理過的影片"), h("span", null, "收了哪些高手、哪幾支")))].flat();
  }
  function page(id) {
    const xs = all(), i = xs.findIndex((a) => a.id === id), a = xs[i]; if (!a) return front();
    const nav = (x, t) => x ? h("a", { href: "#a/" + x.id }, art(x, "sq"), h("span", null, h("small", null, t), h("b", null, title(x.title)))) : null;
    return Z.article(a, { back: h("a", { href: "#p/" + a.part.id }, `← ${a.part.name}`), kind: `第${NUM[a.pi]}部　${a.part.name}　${a.part.articles.findIndex((x) => x.id === id) + 1}／${a.part.articles.length}`,
      foot: h("nav", { class: "zn-pn", "aria-label": "上一篇、下一篇" }, nav(xs[i - 1], "上一篇"), nav(xs[i + 1], "下一篇")) });
  }
  function videos() {
    if (!V) { get("videos.json").then((d) => { V = d; if (location.hash === "#videos") render(); }).catch(() => { V = { videos: [] }; render(); }); return [h("p", { class: "muted", style: "padding:3rem 0" }, "載入中…")]; }
    const vs = V.videos.filter((v) => vq === "all" || v.pro === vq).sort((a, b) => String(b.date).localeCompare(String(a.date))), pn = Object.fromEntries(B.pros.map((p) => [p.key, p.name]));
    const chip = (k, t) => h("button", { type: "button", "aria-pressed": String(vq === k), onclick: () => { vq = k; vmore = 30; render(); } }, t);
    return [h("p", { class: "nw-back" }, h("a", { href: "#book" }, "← 高手教學庫")), h("header", { class: "nw-mast zn-mast2" }, h("h1", null, "整理過的影片"), h("p", null, h("span", null, `${V.videos.length} 支`), h("span", null, "只收打到過宗師以上的高手"))),
      h("ul", { class: "zn-pros" }, B.pros.map((p) => h("li", null, h("a", { href: p.channel, target: "_blank", rel: "noopener" }, p.name), h("span", null, p.peak), h("b", null, V.videos.filter((v) => v.pro === p.key).length, h("small", null, "支"))))),
      h("div", { class: "zn-chips", role: "group", "aria-label": "選一位高手" }, chip("all", "全部"), B.pros.map((p) => chip(p.key, p.name))),
      h("ul", { class: "zn-vids" }, vs.slice(0, vmore).map((v) => h("li", null, h("time", null, String(v.date || "").slice(5).replace("-", "/")), h("a", { href: Z.vurl(v.id), target: "_blank", rel: "noopener" }, v.title), h("span", null, pn[v.pro] || v.pro)))),
      vs.length > vmore ? h("button", { type: "button", class: "btn", onclick: () => { vmore += 60; render(); } }, `再看 ${Math.min(60, vs.length - vmore)} 支`) : null].filter(Boolean);
  }
  function render() {
    const hs = decodeURIComponent(location.hash.slice(1)), app = $("#pr-app"), xs = hs === "videos" ? videos() : hs.startsWith("a/") ? page(hs.slice(2).split("--")[0]) : front();
    app.replaceChildren(...xs); BOARD.decorate(app);
    const a = hs.startsWith("a/") && all().find((x) => x.id === hs.slice(2)); document.title = a ? a.title + "｜聯盟戰棋高手教學庫｜巧克力MKP的戰棋研究室" : "聯盟戰棋教學：從銅牌到菁英的高手教學庫｜巧克力MKP的戰棋研究室";
    return hs;
  }
  function route() {
    let hs = decodeURIComponent(location.hash.slice(1));
    if (["review", "units", "traits"].includes(hs)) { location.replace(S19 + "#reviews"); return; }
    if (!hs.startsWith("a/") && hs.includes("--")) { history.replaceState(null, "", "#a/" + hs.split("--")[0]); hs = "a/"; }   // 舊的小節連結
    hs = render(); const t = hs.startsWith("p/") && document.getElementById("p-" + hs.slice(2)); if (t) t.scrollIntoView(); else window.scrollTo(0, 0);
  }
  get("book.json").then((d) => { B = d; Z.useRef(d.ref); Z.font(d.font); $("#pr-loading").remove(); $("#pr-app").hidden = false; addEventListener("hashchange", route); route(); BOARD.start(render); })
    .catch((e) => { console.error(e); $("#pr-loading").textContent = "資料載入失敗，重新整理再試一次。"; });
})();
