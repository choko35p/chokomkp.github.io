/* 巧克力MKP的戰棋研究室｜前端
   - 資料全部來自 data/site-data.json（公開資料，不含任何私人研究規則）。
   - 必要條件與加分條件分開：缺必要條件的陣容不會出現在推薦裡。
   - 匿名閱讀統計需讀者同意，且站主本人與未登入的瀏覽不記錄。 */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "text") el.textContent = v;
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const k of kids.flat(9)) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(String(k)));
    return el;
  }
  // 2026-12-22 版面重整共用零件：步驟標題（六角編號＋標題）、分段按鈕（幾選一）
  // 站主 2026-12-22「該是金色的就金色，該是彩色就彩色，你的增幅怎麼都是銀色」：S19 精靈圖只有一種顏色（單色線條），
  // 用三層背景合成：稀有度顏色（相乘）＋去色＋原圖。所有放增幅圖的地方都走這裡，稀有度 1 銀、2 金、3 稜鏡。
  const AUG_TINT = { 1: "linear-gradient(#d3e2f4,#aebfd6)", 2: "linear-gradient(#d6a238,#c4861a)", 3: "linear-gradient(135deg,#ff9fe6 12%,#b894ff 42%,#7fe0ff 68%,#fff2a8 92%)", 4: "linear-gradient(100deg,#c3d3e8 33%,#cc952a 33%,#cc952a 66%,#b894ff 66%)" };
  const RAR_N = { "銀": 1, "金": 2, "稜鏡": 3, "銀色": 1, "金色": 2 };
  function augBg(i, sp, S, tier) {
    const pos = `-${(i % sp.cols) * S}px -${Math.floor(i / sp.cols) * S}px`, size = `${sp.cols * S}px ${sp.rows * S}px`;
    const c = /\/s19\//.test(sp.src) && AUG_TINT[tier];
    return c ? `background-image:${c},linear-gradient(#808080,#808080),url(${sp.src});background-size:100% 100%,100% 100%,${size};background-position:0 0,0 0,${pos};background-repeat:no-repeat;background-blend-mode:multiply,saturation,normal;filter:brightness(1.5)`
      : `background-image:url(${sp.src});background-size:${size};background-position:${pos}`;
  }
  const stepH = (n, t, ...more) => h("div", { class: "st-line" }, h("h3", { class: "st-h" }, h("span", { class: "st-n" }, n), t), ...more);
  const segCtl = (label, opts, cur, on) => h("span", { class: "seg", role: "group", "aria-label": label }, opts.map(([v, t, full]) =>
    h("button", { type: "button", "aria-pressed": String(v) === String(cur) ? "true" : "false", title: full || null, "aria-label": full || null, onclick: () => on(v) }, t)));
  const pct = (x) => (x == null ? "—" : (x * 100).toFixed(1) + "%");
  const num = (x, d = 2) => (x == null ? "—" : Number(x).toFixed(d));
  const fmtTime = (iso) => {
    if (!iso) return null;
    try { return new Date(iso).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }) + "（台灣時間）"; }
    catch { return iso; }
  };
  const slug = (id) => "c-" + String(id).replace(/[^A-Za-z0-9]+/g, "-");

  /* ---------- 賽季切換（站主 2026-11-16：「弄一個可以切換成s19的按鈕，點了之後t度表等所有的東西包括小百科都要變成s19」）
     同一份程式，?s=19 讀 data/s19/ 的資料；切換時整頁重載。沒帶參數＝現行賽季（SEASON_DEFAULT，S19 正式上線那天改）。 ---------- */
  // 站主 2026-12-02「現在正式服務上線了，默認跳到s19，然後s18可以藏起來」：預設 S19；S18 還能用 ?s=18 開，但頁首不再放切換鈕
  const SEASON_DEFAULT = 19;
  const SEASON = (() => {
    const q = new URLSearchParams(location.search).get("s");
    if (q === "19" || q === "18") return +q;
    if (/^#c-s19-/.test(location.hash)) return 19;  // S19 陣容連結沒帶參數
    return SEASON_DEFAULT;
  })();
  const S19 = SEASON === 19;
  const dataUrl = (p) => (S19 ? "data/s19/" : "data/") + p;
  // 站主 2026-12-23「滴答克的試煉不對外開放」：正式站導覽列不放，trials/ 頁面要帶 ?me=1 才開得了（預覽站的連結有帶）；trials/js、trials/data 不能刪，learn/ 在用
  // 站主 2026-11-25「為甚麼我預覽網站不能開新手教學」：預覽站有 512 個檔的上限，放不下 learn/（邊玩邊學）、trials/（滴答克的試煉）
  // → 不在正式站（chokomkp.com）時，這兩個連到正式站那一頁、開新分頁
  const ON_LIVE = /(^|\.)chokomkp\.com$/.test(location.hostname);
  // S19 攻略頁 s19/（站主 2026-12-04「最新賽季的要單獨一個區域」，Fable 設計）：2026-12-04 起正式站也打開（站主：課本「Fable 檢查過就直接上」）
  // pros/pros.js 有同一個開關（S19 評價搬家的卡片、舊網址轉過去），兩邊要一起改
  const S19GUIDE = !ON_LIVE || true;
  const sitePath = (p) => (ON_LIVE || !/^(learn|trials|focus|matches|s19|guide)\//.test(p) ? p : "https://chokomkp.com/" + p);  // s19/（S19 攻略頁）2026-12-04 也一樣：預覽站 512 檔放不下，連到正式站那頁  // focus/（S19 單項練習，2026-11-27）、matches/（高手對局，2026-11-29）也一樣只在正式站
  const extAttrs = (p) => (sitePath(p) !== p ? { target: "_blank", rel: "noopener" } : {});
  const seasonHref = (s) => { const u = new URL(location.href); if (s === SEASON_DEFAULT) u.searchParams.delete("s"); else u.searchParams.set("s", String(s)); u.hash = ""; return u.pathname + u.search; };

  let D, CH, IT, TR, XI = {}, EM = {}, ICONS = new Set();
  const S = { comp: new Set(), item: new Set(), champ: new Set(), cond: new Set() };
  const AD = new Set(["InfinityEdge", "Deathblade", "GiantSlayer", "LastWhisper", "Bloodthirster", "SteraksGage", "EdgeOfNight"]);
  const AP = new Set(["JeweledGauntlet", "RabadonsDeathcap", "ArchangelsStaff", "Morellonomicon"]);

  /* ---------- 名稱與圖示 ---------- */
  const champName = (k) => { const c = CH[k]; return c ? (c.zh || c.en) : k; };
  const itemName = (k) => {
    if (EM[k]) return EM[k].zh;
    if (k.endsWith("Emblem")) { const t = TR[k.slice(0, -6)]; return (t ? (t.zh || t.en) : k.slice(0, -6)) + "徽章"; }
    const i = IT[k] || XI[k]; return i ? (i.zh || i.en) : k;
  };
  const traitName = (k) => { const t = TR[k]; return t ? (t.zh || t.en) : k; };
  // 站主 2026-11-23「我場上KDA有4你KDA怎麼沒開」：K/DA 看 K/DA 英雄的總星數（遊戲說明「等級括號內為隊伍中 K/DA 英雄的總星數」），不是隻數
  const STARTR = new Set(S19 ? ["KDA"] : []);
  const starTraitN = (units, k) => (units || []).filter((u) => u && u.key && !u.plant).reduce((n, u) => n + (((CH[u.key]?.traits || []).includes(k)
    || (u.items || []).some((it) => (EM[it]?.trait || (it.endsWith("Emblem") ? it.slice(0, -6) : null)) === k)) ? (u.star || 1) : 0), 0);
  /* 羈絆小圖示精靈圖（小百科用；站主 2026-11-16：「羈絆要有小圖示」）。index 內嵌，不多一次請求；key 對不上就不畫圖、只留文字。
     S18＝32px 格、S19＝64px 格，都是 8 欄；來源 research/data/traits_sprite_s18.webp、research/data/s19/traits_sprite_s19.webp（tools/build_*.py 複製進 icons/） */
  const TRSP = {"18":{"src":"icons/traits_s18.webp","cols":8,"rows":5,"index":{"Riftbeast":0,"Blossom":1,"Elderwood":2,"Sprykin":3,"Inferno":4,"Coven":5,"Blackthorn":6,"Fae":7,"Solar":8,"Lunar":9,"Primal":10,"Rival":11,"FloraFatalis":12,"Spellweaver":13,"Juggernaut":14,"Vanguard":15,"Ravager":16,"Defender":17,"Brawler":18,"Adaptor":19,"Hunter":20,"Invoker":21,"Executioner":22,"Rapidfire":23,"Summoner":24,"OldGrowth":25,"Monolith":26,"Greenfather":27,"EmeraldAspect":28,"Avatar":29,"Caustic":30,"Thornmaiden":31,"Attuned":32,"BountySeeker":33,"ApexPredator":34}},"19":{"src":"icons/s19/traits.webp","cols":8,"rows":7,"index":{"IonicSpark":0,"KDA":1,"BeachPop":2,"Classical":3,"Heartsteel":4,"Rock":5,"Pentakill":6,"TrueDamage":7,"Hyperpop":8,"ILLBEATS":9,"GuFeng":10,"Jazz":11,"RAndB":12,"EDM":13,"Frontman":14,"Juggernaut":15,"Slayer":16,"Swiftstriker":17,"Choreographer":18,"Bodyguard":19,"Arcanist":20,"Encore":21,"Prodigy":22,"Renegade":23,"Collab":24,"Trickshot":25,"Hitmaker":26,"Manager":27,"8Bit":28,"OneMonsterBand":29,"Composer":30,"Synthwave":31,"Goth":32,"RecordMogul":33,"Emo":34,"Tango":35,"MelodicHeart":36,"HypeMan":37,"Indie":38,"BoyBand":39,"BeatMaster":40,"Freestyle":41,"Producer":42,"Disco":43,"Country":44,"Windblessed":45,"Mariachi":46,"RisingStar":47,"Superstar":48}}};
  const traitIco = (key, px = 20) => { const sp = TRSP[SEASON], i = sp?.index[key]; if (i == null) return null; const c = i % sp.cols, r = Math.floor(i / sp.cols);
    return h("span", { class: "tr-ico", "aria-hidden": "true", style: `width:${px}px;height:${px}px;background-image:url(${sp.src});background-size:${sp.cols * px}px ${sp.rows * px}px;background-position:-${c * px}px -${r * px}px` }); };
  // 羈絆一律用圖示（站主 2026-11-20）：六角底色照遊戲（未啟動灰、銅、銀、金、彩），右下角是人數；名稱和「人數／下一階」放 data-tip，
  // 滑鼠移上去、鍵盤選到、或手機點一下才出現（ftip 浮動提示，不會被卡片的 overflow 切掉）。沒有圖示的羈絆用名稱第一個字。
  // 站主 2026-12-08「這種五費以上的獨立羈絆是橘色的，排在最前面」：一隻就開、只有一個斷點、5 費以上（含 7 費）棋子的專屬羈絆用橘色，排在所有羈絆最前面
  const uniqHi = (k) => { const bp = TR[k]?.breakpoints || []; return bp.length === 1 && bp[0] === 1 && (D?.gamedata?.champions || []).some((c) => (c.cost || 0) >= 5 && (c.traits || []).includes(k)); };
  const trTier = (k, n) => { const bp = TR[k]?.breakpoints || [], hit = bp.filter((x) => x <= n).length;
    if (!hit) return "off"; if (uniqHi(k)) return "unique"; if (hit >= bp.length) return bp.length >= 4 ? "prism" : "gold"; if (bp.length >= 4 && hit === bp.length - 1) return "gold"; return hit === 1 ? "bronze" : "silver"; };
  const trTip = (k, n) => { const bp = TR[k]?.breakpoints || [], next = bp.find((x) => x > n);
    return n == null ? traitName(k) : `${traitName(k)} ${n}${next ? "／" + next : ""}`; };
  const traitBadge = (k, n, o = {}) => { const tip = o.tip || trTip(k, n), ico = traitIco(k, o.px || 18);
    return h(o.tag || "span", { class: "tbg t-" + (n == null ? "plain" : trTier(k, n)) + (o.cls ? " " + o.cls : ""), "data-tip": tip, "aria-label": tip, "data-trait": k, "data-tn": n == null ? "" : String(n),
      ...(o.tag === "button" ? { type: "button", onclick: o.onclick } : { tabindex: "0", role: "img" }) },
      h("span", { class: "tbg-hex", "aria-hidden": "true" }, ico || h("i", { class: "tbg-txt" }, traitName(k).slice(0, 1))), n == null ? null : h("b", { "aria-hidden": "true" }, n)); };
  // 站主 2026-11-26「這種金色幾乎出現在五費的專屬的羈絆要排在最前面」：只有一個斷點、一隻就開的專屬羈絆（金色 1）一律排最前面，其他照原本順序
  const uniqTr = (t) => { const bp = TR[t.k]?.breakpoints || []; return bp.length === 1 && t.n != null && t.n >= bp[0]; };
  const uniqFirst = (list) => [...list.filter((t) => uniqTr(t) && uniqHi(t.k)), ...list.filter((t) => uniqTr(t) && !uniqHi(t.k)), ...list.filter((t) => !uniqTr(t))];
  const traitBadges = (list, o = {}) => h("span", { class: "tbgs" + (o.cls ? " " + o.cls : "") }, uniqFirst(list).map((t) => traitBadge(t.k, t.n, { px: o.px })));
  const activeTraits = (counts) => Object.entries(counts).map(([k, n]) => ({ k, n })).filter((t) => (TR[t.k]?.breakpoints || []).some((x) => x <= t.n))
    .sort((a, b) => ({ unique: 5, prism: 4, gold: 3, silver: 2, bronze: 1, off: 0 }[trTier(b.k, b.n)] - { unique: 5, prism: 4, gold: 3, silver: 2, bronze: 1, off: 0 }[trTier(a.k, a.n)]) || b.n - a.n);
  // 羈絆浮動提示的完整效果（站主 2026-11-22）：小百科的 wiki.json 還沒載入時先顯示名稱和斷點，載入後自動換成完整效果
  const trTipBody = (k, n) => {
    const w = (WK.d?.traits || []).find((x) => x.key === k), bp = TR[k]?.breakpoints || w?.breakpoints || [];
    const next = n == null ? null : bp.find((x) => x > n), lv = (w?.levels || []).filter((l) => l.text);
    const same = lv.every((l) => l.n == null || bp.includes(l.n)), cur = n == null || !same ? null : Math.max(-1, ...lv.map((l) => (l.n != null && l.n <= n ? l.n : -1)));  // 階數不是照人數算的羈絆（例 K/DA 看總星數）不亮
    return h("div", { class: "ft-tr" },
      h("div", { class: "ft-h" }, h("b", null, traitName(k)), n != null ? h("span", { class: "ft-n" }, `${n} ${STARTR.has(k) ? "星" : "隻"}` + (next ? `（下一階 ${next}）` : bp.length && n >= bp[bp.length - 1] ? "（最高階）" : "")) : null),
      w?.desc ? h("p", { class: "ft-d" }, w.desc) : null,
      lv.length ? h("ul", { class: "ft-lv" }, lv.map((l) => h("li", { class: l.n != null && l.n === cur ? "on" : cur != null && l.n != null && l.n > n ? "off" : null },
        l.n != null ? h("b", null, String(l.n)) : null, h("span", null, l.text))))
        : bp.length ? h("p", { class: "ft-d" }, "斷點：" + bp.join("／") + (WK.d || WK.failed ? "" : "（效果載入中…）")) : null,
      w?.levelsNote ? h("p", { class: "ft-note" }, w.levelsNote) : null);
  };
  const FTIP = (() => { const t = h("div", { class: "ftip", role: "tooltip", hidden: "" }); let on = null, pin = false;
    const hide = () => { t.hidden = true; on = null; pin = false; };
    const show = (el) => { if (!t.isConnected) document.body.append(t); on = el;
      if (el.dataset.trait) { t.classList.add("rich"); t.replaceChildren(trTipBody(el.dataset.trait, el.dataset.tn === "" ? null : +el.dataset.tn));
        if (el.tagName === "BUTTON") t.append(h("p", { class: "ft-act" }, el.dataset.tip));   // 小百科那種點了會跳說明的按鈕，保留原本的提示
        if (!WK.d && !WK.tried) { WK.tried = true; loadWiki().then(() => { if (!WK.d) WK.failed = true; else if (on === el && !t.hidden) show(el); }); } }
      else { t.classList.remove("rich"); t.textContent = el.dataset.tip; }
      t.hidden = false;
      const r = el.getBoundingClientRect(), w = t.offsetWidth, hh = t.offsetHeight;
      t.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2)) + "px";
      const top = r.top - hh - 6 < 4 ? r.bottom + 6 : r.top - hh - 6;
      t.style.top = Math.max(4, Math.min(innerHeight - hh - 4, top)) + "px"; };
    const tgt = (e) => e.target?.closest?.("[data-tip]");
    document.addEventListener("mouseover", (e) => { const el = tgt(e); if (el) show(el); else if (!pin && on) hide(); });
    document.addEventListener("focusin", (e) => { const el = tgt(e); if (el) show(el); });
    document.addEventListener("focusout", () => { if (!pin) hide(); });
    document.addEventListener("click", (e) => { const el = tgt(e); if (!el) { if (on) hide(); return; }
      if (el.tagName === "BUTTON") { hide(); return; }   // 本身有動作的按鈕（例如小百科棋子的羈絆會跳到羈絆說明）：照原本的動作走
      if (pin && on === el) hide(); else { show(el); pin = true; } });
    addEventListener("scroll", () => on && hide(), { passive: true }); addEventListener("resize", () => on && hide());
    return { hide }; })();
  const unverifiedMark = (status) => (status && status !== "verified" ? h("span", { class: "tag unv", title: "名稱尚未與遊戲內核對" }, "名稱未核對") : null);

  // 輸出／坦的小圖（劍／盾），用在裝備分頁的角標
  const svgEl = (tag, attrs) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };
  function roleGlyph(tank) {
    const g = svgEl("svg", { viewBox: "0 0 16 16", width: "12", height: "12", class: "rglyph", "aria-hidden": "true" });
    g.append(tank ? svgEl("path", { d: "M8 1.2 2.6 3.2v4.1c0 3.4 2.3 6.1 5.4 7.5 3.1-1.4 5.4-4.1 5.4-7.5V3.2z", fill: "currentColor" })
      : svgEl("path", { d: "M13.8 1.2 7.6 7.4l1 1 6.2-6.2zM2.4 9.6l1.3-1.3 4 4-1.3 1.3-.9-.9-2 2-1.1-1.1 2-2z M6.6 8.4l1 1-2.2 2.2-1-1z", fill: "currentColor" }));
    return g;
  }
  /* 站主 2026-11-22：「所有有轉職的地方都要有圖」→ 全站文字裡的「（○○轉）」「・○○轉」前面自動補上徽章圖。
     ○○ 對到徽章：先看陣容名稱「（○○轉）」配 required 的徽章，再看羈絆名稱（全名或開頭）。輸入框、程式碼、按鈕提示不動。 */
  let EMB_ALIAS = null;
  const embAlias = () => {
    if (EMB_ALIAS) return EMB_ALIAS;
    const m = new Map(), has = (k) => !!(EM[k] || IT[k] || XI[k]);
    for (const c of D.comps || []) {
      const x = /（(.+?)轉）/.exec(c.name || ""), r = (c.required || []).find((q) => q.type === "emblem" && q.key);
      if (x && r && !m.has(x[1])) m.set(x[1], r.key);
    }
    for (const t of Object.values(TR || {})) { const k = t.key + "Emblem"; if (has(k)) { if (t.zh && !m.has(t.zh)) m.set(t.zh, k); if (t.en && !m.has(t.en)) m.set(t.en, k); } }
    return (EMB_ALIAS = m);
  };
  const embKey = (name) => {
    const m = embAlias();
    if (m.has(name)) return m.get(name);
    const hits = Object.values(TR || {}).filter((t) => (t.zh || "").startsWith(name) && (EM[t.key + "Emblem"] || IT[t.key + "Emblem"] || XI[t.key + "Emblem"]));
    return hits.length === 1 ? hits[0].key + "Emblem" : null;
  };
  const EMB_RE = /（([^（）]{1,14}?)轉）|[・·]\s*([^\s・·（）]{1,14}?)轉(?![^\s]*徽章)/g;
  function decorateEmblems(root) {
    if (!root || !D) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => {
      const el = n.parentElement;
      if (!el || !/轉/.test(n.nodeValue) || el.closest("script,style,textarea,input,code,.emb-w,[contenteditable=true],.ico,option")) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT; } });
    const nodes = []; let n; while ((n = w.nextNode())) nodes.push(n);
    for (const t of nodes) {
      const txt = t.nodeValue; EMB_RE.lastIndex = 0; let m, last = 0; const frag = document.createDocumentFragment(); let any = false;
      while ((m = EMB_RE.exec(txt))) {
        const key = embKey(m[1] || m[2]);
        if (!key) continue;
        any = true;
        const start = m.index + (m[1] ? 0 : m[0].search(/[^・·\s]/));
        frag.append(txt.slice(last, start), h("span", { class: "emb-w" }, icon("item", key, "xs"), txt.slice(start, m.index + m[0].length)));
        last = m.index + m[0].length;
      }
      if (!any) continue;
      frag.append(txt.slice(last));
      t.replaceWith(frag);
    }
  }
  let embTimer = 0;
  const embObserver = new MutationObserver(() => { clearTimeout(embTimer); embTimer = setTimeout(() => decorateEmblems(document.body), 60); });
  function icon(kind, key, size = "") {
    const isChamp = kind === "champion";
    const c = isChamp ? CH[key] : null;
    const name = isChamp ? champName(key) : itemName(key);
    const box = h("span", { class: `ico ${size} ${isChamp && c ? "c" + c.cost : "item"}`, role: "img", "aria-label": name });
    const fb = h("span", { class: "fb" }, name.replace(/(轉職|徽章)$/, "").slice(0, 2));
    const base = `icons/${isChamp ? "champions" : "items"}/${isChamp ? key : (IT[key]?.icon || key)}`;
    const path = ICONS.has(base + ".webp") ? base + ".webp" : base + ".png";
    const sp = S19 ? (isChamp ? D.sprite19 : D.itemSprite19) : null, si = sp?.map?.[key];
    if (si != null) {  // S19 頭像、S19 新裝備／徽章（站主 11/19：轉職沒認出來）：各一張精靈圖（預覽站一個版本最多 512 個檔）
      const c = si % sp.cols, r = Math.floor(si / sp.cols);
      box.append(h("span", { class: "spr", "aria-hidden": "true", style: `background-image:url(${sp.src});background-size:${sp.cols * 100}% ${sp.rows * 100}%;background-position:${sp.cols > 1 ? (c / (sp.cols - 1)) * 100 : 0}% ${sp.rows > 1 ? (r / (sp.rows - 1)) * 100 : 0}%` }));
    } else if (!S19 && ICONS.has(path) || S19 && !isChamp && ICONS.has(path)) {
      const img = h("img", { src: path, alt: "", loading: "lazy", decoding: "async", width: 48, height: 48 });
      img.addEventListener("error", () => { img.remove(); box.append(fb); });
      box.append(img);
    } else box.append(fb);
    if (isChamp && c) box.append(h("span", { class: "cost", "aria-hidden": "true" }, c.cost));
    return box;
  }

  /* ---------- 頁首與首頁區塊 ---------- */
  // 站主 2026-11-04：首頁文字都要能改 → 固定文字用 ui()（鍵 ui:名稱；站主改過的版本在 D.uiText）
  function ui(key, def) {
    const k = "ui:" + key;
    const cur = O.edits[k] === null ? def : (D.uiText?.[k] ?? def);
    if (D.uiText?.[k] != null) (D.editBase ||= {})[k] ??= def;
    return tx(k, cur);
  }
  const uiStr = (key, def) => { const k = "ui:" + key; const e = O.edits[k]; return e && typeof e.after === "string" ? e.after : e === null ? def : (D.uiText?.[k] ?? def); };
  // 站主 2026-11-04 的版面（T 表往上、改動一覽、本次更新收起來、導覽順序）用程式調整，不動已發布的 index.html
  /* 上面導覽列（站主 2026-12-06「上面那個表看不到了也移動不過去，設計成可以滑或是有下拉列表」）：
     超出寬度時兩邊出現箭頭，滑鼠滾輪可以左右捲，右邊「全部」打開下拉清單；目前所在的區塊自動捲進畫面。 */
  /* 導覽列分類（站主 2026-12-06「高手教學些都歸類在一起，不然上面太多東西。陣容編輯器、斯米奇計算器跟滴答克也歸類一下」）：
     連結還是留在同一個 ul 裡（區塊追蹤、目前位置照舊），只是收進下拉群組；之後才加進來的（小百科、高手RP）也會自動歸類。 */
  // 站主 2026-12-24「都改」：選單收成四類（陣容、工具、學習、查資料），神器、光裝排行只留一個入口；T 度表、小知識照舊直接看得到
  const NAV_GROUPS = [
    { id: "comp", label: "陣容", keys: ["nav.version", "nav.power", "nav.comps", "nav.picker", "nav.emblem", "nav.matches", "nav-rp"] },
    { id: "tool", label: "工具", keys: ["nav.editor", "nav.itemlab", "nav.smeech", "nav.smeemb", "nav.collab", "nav.mundo", "nav.illbeats", "nav.salvage", "nav.sim", "nav.trials"] },
    { id: "study", label: "學習", keys: ["nav.learn", "nav.s19", "nav.guide", "nav.pros"] },
    { id: "data", label: "查資料", keys: ["nav-wiki", "nav.arts", "nav.rads", "nav.items19", "nav.pbe"] }];
  function navGroups(ul) {
    let openSub = null;
    const close = () => { if (!openSub) return; openSub.hidden = true; openSub.previousSibling?.setAttribute("aria-expanded", "false"); openSub = null; };
    const place = (btn, sub) => {
      // 導覽列有 backdrop-filter，fixed 會以導覽列為基準：先量出基準點再換算
      sub.style.top = sub.style.left = "0px";
      const o = sub.getBoundingClientRect(), r = btn.getBoundingClientRect(), w = Math.max(sub.offsetWidth, 170);
      sub.style.top = r.bottom + 4 - o.top + "px";
      sub.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) - o.left + "px";
    };
    const keyOf = (li) => li.id === "nav-rp" ? "nav-rp" : li.querySelector("a")?.getAttribute("data-tx") || (li.id === "nav-wiki" ? "nav-wiki" : "");
    const regroup = () => {
      for (const li of [...ul.children]) {
        if (li.classList.contains("nav-grp")) continue;
        const g = NAV_GROUPS.find((x) => x.keys.includes(keyOf(li)));
        if (!g) continue;
        let grp = ul.querySelector(`:scope > .nav-grp[data-g="${g.id}"]`);
        if (!grp) {
          const sub = h("ul", { class: "nav-sub", role: "menu", hidden: true });
          const btn = h("button", { type: "button", class: "nav-gbtn", "aria-haspopup": "true", "aria-expanded": "false" }, g.label, h("span", { class: "nav-caret" }, "▾"));
          btn.onclick = (e) => {
            e.stopPropagation();
            if (openSub === sub) return close();
            close(); sub.hidden = false; btn.setAttribute("aria-expanded", "true"); openSub = sub; place(btn, sub);
          };
          sub.addEventListener("click", (e) => { if (e.target.closest("a")) close(); });
          grp = h("li", { class: "nav-grp", "data-g": g.id }, btn, sub);
          li.before(grp);
        }
        const sub = grp.querySelector(".nav-sub");
        // 群組裡照 NAV_GROUPS 的順序排
        const idx = g.keys.indexOf(keyOf(li));
        const after = [...sub.children].find((x) => g.keys.indexOf(keyOf(x)) > idx);
        after ? after.before(li) : sub.append(li);
      }
      // 空掉的群組拿掉（換賽季時 ul 會整個重建）
      ul.querySelectorAll(":scope > .nav-grp").forEach((grp) => { if (!grp.querySelector(".nav-sub li")) grp.remove(); });
    };
    regroup();
    new MutationObserver(regroup).observe(ul, { childList: true });
    document.addEventListener("click", (e) => { if (openSub && !openSub.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    ul.addEventListener("scroll", close, { passive: true });
    addEventListener("resize", close);
    addEventListener("scroll", close, { passive: true });
  }
  function navScroller() {
    const nav = document.querySelector(".nav"), ul = nav?.querySelector("ul");
    if (!ul || nav.querySelector(".nav-in")) return;
    const arrL = h("button", { type: "button", class: "nav-arr l", "aria-label": "導覽往左", tabindex: "-1", onclick: () => ul.scrollBy({ left: -ul.clientWidth * 0.7, behavior: "smooth" }) }, "‹");
    const arrR = h("button", { type: "button", class: "nav-arr r", "aria-label": "導覽往右", tabindex: "-1", onclick: () => ul.scrollBy({ left: ul.clientWidth * 0.7, behavior: "smooth" }) }, "›");
    const menu = h("div", { class: "nav-menu", role: "menu", hidden: true });
    const more = h("button", { type: "button", class: "nav-more", "aria-haspopup": "true", "aria-expanded": "false" }, "全部 ▾");
    const close = () => { menu.hidden = true; more.setAttribute("aria-expanded", "false"); };
    more.onclick = (e) => {
      e.stopPropagation();
      if (!menu.hidden) return close();
      const mi = (a) => h("a", { href: a.getAttribute("href"), role: "menuitem", class: a.getAttribute("aria-current") === "true" ? "on" : null,
        target: a.getAttribute("target"), rel: a.getAttribute("rel"), onclick: close }, a.textContent);
      // 分類過的照分類列（2026-12-06 導覽列分類）
      menu.replaceChildren(...[...ul.children].flatMap((li) => li.classList.contains("nav-grp")
        ? [h("span", { class: "nav-menu-h" }, li.querySelector(".nav-gbtn").firstChild.textContent), ...[...li.querySelectorAll(".nav-sub a")].map((a) => { const x = mi(a); x.classList.add("in"); return x; })]
        : [...li.querySelectorAll("a")].map(mi)));
      menu.hidden = false; more.setAttribute("aria-expanded", "true");
    };
    document.addEventListener("click", (e) => { if (!menu.hidden && !menu.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    const box = h("div", { class: "nav-in" }, h("div", { class: "nav-sw" }, arrL, h("div", { class: "nav-scroll" }), arrR), h("div", { class: "nav-mw" }, more, menu));
    if (S19) box.querySelector(".nav-mw").prepend(h("button", { type: "button", class: "nav-more nav-find", onclick: () => openFind() }, h("span", { "aria-hidden": "true" }, "⌕"), " 搜尋"));
    ul.replaceWith(box); box.querySelector(".nav-scroll").replaceWith(ul);
    navGroups(ul);
    const upd = () => {
      const over = ul.scrollWidth > ul.clientWidth + 2;
      box.classList.toggle("over", over);
      arrL.hidden = !over || ul.scrollLeft < 4;
      arrR.hidden = !over || ul.scrollLeft + ul.clientWidth > ul.scrollWidth - 4;
    };
    ul.addEventListener("scroll", upd, { passive: true });
    ul.addEventListener("wheel", (e) => {
      if (ul.scrollWidth <= ul.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const max = ul.scrollWidth - ul.clientWidth, to = Math.max(0, Math.min(max, ul.scrollLeft + e.deltaY));
      if (to === ul.scrollLeft) return;
      e.preventDefault(); ul.scrollLeft = to;
    }, { passive: false });
    new ResizeObserver(upd).observe(ul);
    new MutationObserver((ms) => {
      upd();
      if (ms.some((m) => m.type === "attributes")) {
        const a0 = ul.querySelector('a[aria-current="true"]'), a = a0?.closest(".nav-grp")?.querySelector(".nav-gbtn") || a0;
        if (a) { const l = a.offsetLeft - ul.offsetLeft, r = l + a.offsetWidth;
          if (l < ul.scrollLeft || r > ul.scrollLeft + ul.clientWidth) ul.scrollTo({ left: l - 40, behavior: "smooth" }); }
      }
    }).observe(ul, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-current"] });
    upd();
  }
  function adaptLayout() {
    const ul = document.querySelector(".nav ul");
    if (ul) ul.replaceChildren(...[["#tierlist", "nav.tier", "T 度表"], ...(S19 ? [["#news", "nav.news", "戰棋快報"], ["#tips", "nav.tips", "小知識"], ["#trend", "nav.trend", "版本趨勢"], ["#items19", "nav.items19", "S19 改動"]] : []), ["#updates-sec", "nav.updates", "本次更新"],
      ["#version", "nav.version", "版本主軸"], ...(S19 ? [["#power", "nav.power", "強勢期"]] : []), ["#picker", "nav.picker", "隨手速查"], ...(S19 ? [["#arts", "nav.arts", "神器排行"], ["#rads", "nav.rads", "光裝排行"]] : []), ["#learn", "nav.learn", "新手教學"], ["#comps", "nav.comps", "陣容攻略"], ["s19/", "nav.s19", "S19 攻略"], ["guide/", "nav.guide", "機制與攻略"], ["guide/#pbe", "nav.pbe", "測試服改動"], [S19 ? "#editor" : "sim/", "nav.editor", "陣容編輯器"], ["#smeech", "nav.smeech", "斯米奇計算器"], ...(S19 ? [["#smeech?m=emb", "nav.smeemb", "斯米奇控轉職"], ["#emblem", "nav.emblem", "拿到轉職玩什麼"]] : []), ["#salvage", "nav.salvage", "回收再利用"], ["#collab", "nav.collab", "合作計算器"], ["#itemlab", "nav.itemlab", "裝備加成計算器"], ["#mundo", "nav.mundo", "坦度計算器"], ["#illbeats", "nav.illbeats", "ILLBEATS 計算器"], ["sim/", "nav.sim", "戰鬥模擬"], ["trials/?me=1", "nav.trials", "滴答克的試煉"], ["pros/", "nav.pros", "高手教學庫"], ["matches/", "nav.matches", "高手對局"]].filter(([href]) => href.startsWith("trials/") && ON_LIVE ? false : href === "s19/" ? S19 && S19GUIDE : href === "matches/" ? S19 : href === "#collab" ? S19 && COLLABTOOL : href === "#smeech" || href === "#salvage" || href === "#mundo" || href === "#illbeats" ? S19 : !S19 || (S19FULL() ? href !== "sim/" && (href !== "#updates-sec" || D.updateNotes?.length) : href === "#tierlist" || href === "#news" || href === "#items19" || href === "#learn" || href === "#comps" || href === "#editor" || href === "#smeech" || href === "#salvage" || href.startsWith("trials/") || href === "pros/")).map((x, i) => [x, x[1] === "nav.tier" ? -9 : x[1] === "nav.trend" ? -8 : x[1] === "nav.news" ? -7 : x[1] === "nav.tips" ? 99 : NAV_GROUPS.findIndex((g) => g.keys.includes(x[1])), i]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([x]) => x).map(([href, k, t]) => h("li", null, h("a", { href: sitePath(href), "data-tx": k, ...extAttrs(href) }, t))));  // 戰鬥模擬器 2026-11-11
    const up = $("#updates-sec"), tl = $("#tierlist");
    if (up && !$("#updates-fold")) {
      up.classList.add("slim");
      const list = $("#updates");
      up.replaceChildren(h("details", { class: "fold", id: "updates-fold" }, h("summary", null, h("h2", { "data-tx": "h2.updates" }, "本次更新重點"), h("span", { class: "fold-hint", id: "updates-count" })), list));
    }
    // 站主 2026-11-04：改動一覽不要佔大篇幅 → T 表標題旁一顆醒目的按鈕，點了才打開
    const th2 = $("#tierlist > h2");
    if (th2 && !$("#tier-head")) { const hd = h("div", { class: "sec-head", id: "tier-head" }); th2.before(hd); hd.append(th2, h("span", { class: "th-btns" }, h("span", { id: "trend-slot" }), h("span", { id: "patch-btn-slot" }))); }
    up?.after(tl); tl.after($("#version"));
    // 站主 2026-12-11「版本攻略那邊要多一個神器的排名跟對應用的角色跟陣容，要能一目了然，因為選神器的時候很緊急」：隨手速查上面一區
    if (S19 && !$("#arts") && $("#picker")) $("#picker").before(h("section", { class: "block", id: "arts" }, h("h2", null, "神器排行"), h("div", { id: "arts-body" })));
    // 站主 2026-12-15「跟神器一樣要有光裝排行」：神器排行下面一區
    if (S19 && !$("#rads") && $("#arts")) $("#arts").after(h("section", { class: "block", id: "rads" }, h("h2", null, "光裝排行"), h("div", { id: "rads-body" })));
    for (const [sel, k] of [["#tierlist h2", "h2.tier"], ["#version > h2", "h2.version"], ["#picker > h2", "h2.picker"], ["#comps > h2", "h2.comps"]]) $(sel)?.setAttribute("data-tx", k);
    $("#tierlist > p.small")?.remove();
  }
  function applyDataTx() {
    for (const el of document.querySelectorAll("[data-tx]")) {
      el.dataset.def ??= el.textContent;
      el.replaceChildren(ui(el.dataset.tx, el.dataset.def));
    }
  }
  function relTime(iso) {
    if (!iso) return "—";
    const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 3600) return `${Math.max(1, Math.round(s / 60))} 分鐘前`;
    if (s < 86400) return `${Math.round(s / 3600)} 小時前`;
    return `${Math.round(s / 86400)} 天前`;
  }
  // 站主 2026-11-04：最上面的時間太佔版面 → 只留「上次更新：多久前」，細節和網站新功能都收起來
  function renderTop() {
    const p = D.patch, t = D.times;
    $("#patch").textContent = p.label || `${p.patch} 版本｜S${p.set}「${p.setName}」`;
    seasonUi();
    const meta = $("#meta"); meta.textContent = "";
    const when = t.publishedAt;
    meta.append(
      h("details", { class: "mini" }, h("summary", null, ui("meta.updated", "上次更新"), "：", h("b", { title: fmtTime(when) || "" }, relTime(when))),
        h("div", { class: "in small" },
          h("p", null, h("b", null, "網站內容發布："), fmtTime(when) || "—"),
          h("p", null, h("b", null, "高手資料："), t.dataUpdatedAt ? fmtTime(t.dataUpdatedAt) : (t.dataStatus || "尚無研究資料"),
            D.inference ? `（${D.inference.basePatch} 的對局；${D.inference.patch} 的資料還在累積）` : ""),
          h("p", null, h("b", null, "下一個版本："), `${p.nextPatch}：${p.nextPatchDate}`))),
      D.siteChanges?.length ? h("details", { class: "mini" }, h("summary", null, ui("meta.news", "網站新功能與改動")),
        h("div", { class: "in small" }, h("ul", { class: "list" }, D.siteChanges.map((x) => h("li", null, h("span", { class: "xs muted" }, x.date.slice(5).replace("-", "/") + "　"), tx(`version:sitechange.${x.id}`, x.text)))))) : "");
    // 2026-12-22：更新時間、網站新功能收進頁首同一行（原本自己佔一整排），點開是浮層
    const brandEl = $(".top .brand"), metaRow = meta.parentElement;
    if (brandEl && metaRow && metaRow !== brandEl.parentElement) { brandEl.after(meta); if (!metaRow.children.length) metaRow.remove(); }
    if (!meta.dataset.pop) { meta.dataset.pop = "1";
      document.addEventListener("click", (e) => meta.querySelectorAll("details[open]").forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") meta.querySelectorAll("details[open]").forEach((d) => { d.open = false; }); }); }
    $("#yt").href = D.brand.youtube; $("#th").href = D.brand.threads;
    $("#yt2").href = D.brand.youtube; $("#th2").href = D.brand.threads;
    // 頁尾的帳號文字跟著連結走（站主 2026-11-05：Threads 帳號是 @chokomkp）
    const handle = (u) => (String(u || "").match(/@[^/?#]+/) || [""])[0];
    if ($("#th2")) $("#th2").textContent = "Threads " + handle(D.brand.threads);
    if ($("#yt2")) $("#yt2").textContent = "YouTube " + handle(D.brand.youtube);
    // 站主 2026-11-04：右上角的頻道連結要明顯一點 → 品牌色按鈕（YouTube 紅、Threads 黑），符號用一般的播放鍵和 @
    for (const [id, glyph, label, sub] of [["#yt", "▶", "YouTube", "看影片"], ["#th", "@", "Threads", "追蹤"]]) {
      const a = $(id);
      if (!a || a.dataset.deco) continue;
      a.dataset.deco = "1"; a.classList.add("chbtn"); a.target = "_blank"; a.rel = "noopener";
      a.textContent = "";
      a.append(h("span", { class: "chg", "aria-hidden": "true" }, glyph), h("span", { class: "chl" }, h("b", null, label), h("small", null, sub)));
    }
  }

  // 2026-12-02 S19 正式服：資料來源標籤看 site-data 的 dataSourceTag（正式服資料寫「正式服」，沒有就照舊寫 PBE）
  // 兩段式切換鈕：放在頁首版本文字旁邊；S19 時導覽列下面多一條「PBE 前預測」說明
  function seasonUi() {
    if (seasonUi.done) return; seasonUi.done = true;  // 切換鈕不一定會放（S18 藏起來），改用旗標避免重複加說明條
    const mk = (s, label, sub) => h("a", { class: "ssw-b" + (SEASON === s ? " on" : ""), href: seasonHref(s), "aria-current": SEASON === s ? "true" : "false",
      onclick: () => track("season", s) }, h("b", null, label), h("small", null, sub));
    // 站主 2026-12-02：S18 藏起來 → 只有從舊連結（?s=18）進到 S18 時才放切換鈕，讓人回得去 S19
    if (SEASON === 18) $(".top .brand")?.after(h("div", { id: "ssw", class: "ssw", role: "group", "aria-label": "切換賽季" }, mk(18, "S18", "停更"), mk(19, "S19", "現行")));
    // 觀眾 2026-11-16：點左上的圖或站名就回首頁
    const br = $(".top .brand");
    if (br && !br.dataset.home) {
      br.dataset.home = "1"; br.classList.add("brand-home"); br.setAttribute("role", "link"); br.setAttribute("tabindex", "0"); br.title = "回首頁";
      const goHome = (e) => { if (e.target.closest("a,button,.ssw")) return; e.preventDefault(); if (location.hash) { history.pushState(null, "", location.pathname + location.search); route(); } window.scrollTo({ top: 0, behavior: "smooth" }); track("brand", "home"); };
      br.addEventListener("click", goHome);
      br.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") goHome(e); });
    }
    if (S19) {
      document.documentElement.classList.add("s19");
      const n = D.seasonNote || {};
      $(".nav")?.after(h("div", { class: "s19-banner", role: "note" }, h("div", { class: "wrap" },
        h("b", null, n.title || "S19 PBE 前預測"), " ", h("span", null, n.text || "陣容與評級為攻略網預測，名稱暫譯，數值 PBE 後補。"))));
      const f = document.querySelector(".foot p");
      if (f && n.foot) f.replaceChildren(h("b", null, "巧克力MKP的戰棋研究室"), "｜", n.foot);
    } else if (D.seasonNote?.title) {  // 站主 2026-11-21：S18 已停止研究，資料停在 18.6，要標給大家看
      const n = D.seasonNote;
      $(".nav")?.after(h("div", { class: "s19-banner s18-stop", role: "note" }, h("div", { class: "wrap" }, h("b", null, n.title), " ", h("span", null, n.text || ""))));
    }
  }

  function renderUpdates() {
    const ul = $("#updates"); ul.textContent = "";
    for (const u of D.updateNotes) ul.append(h("li", null, h("b", null, u.id ? tx(`update:${u.id}.title`, u.title) : u.title),
      h("span", { class: "muted" }, u.id ? tx(`update:${u.id}.impact`, u.impact) : u.impact)));
    const c = $("#updates-count"); if (c) c.textContent = `最新：${D.updateNotes[0]?.title || ""}（共 ${D.updateNotes.length} 項）`;
  }

  /* ---------- 改動一覽（站主 2026-11-04：增強、削弱、調整一眼看懂，特別是增幅跟神火） ---------- */
  const DIRS = { up: ["↑", "加強"], down: ["↓", "削弱"], adj: ["↔", "調整"], fix: ["✓", "修正"] };
  // 站主 2026-11-26「削多少削幾%小削弱還是大削弱你要標出來」：舊值→新值每個數字各算變動 %，取變最多的那個決定大小（小 <10%、中 10～25%、大 ≥25%）。
  // 方向照那一行的 dir（數字變大不一定是加強，例：魔力、解鎖門檻）；調整（adj）只寫 %。數字個數對不上、回合（4-1）、純文字的不標。
  const PCT_NOTE = "每個數字各自標加減多少（% 的數字直接寫加減幾 %，其他的括號是變動比例）；小＝變動不到 10%、中＝10～25%、大＝25% 以上（看變最多的那個）";
  // 站主 2026-12-09「不要有範圍，就好好算哪個數值+-了多少」：15/30/35% → 15/35/40% 寫成「5 人 +5%・7 人 +5%」，沒變的不寫
  function pctTag(from, to, dir, what) {
    const f = String(from ?? ""), t = String(to ?? "");
    if (/\d-\d/.test(f + " " + t)) return null;
    const num = (x) => (x.match(/\d+(?:,\d{3})*(?:\.\d+)?/g) || []).map((v) => +v.replace(/,/g, ""));
    const a = num(f), b = num(t);
    if (!a.length || a.length !== b.length) return null;
    const isPct = /%/.test(f) && /%/.test(t);
    // 每個數字的名字：從說明括號裡的「3／5／7 人」「1／2 星」拿
    let labels = null;
    const par = [...String(what || "").matchAll(/（([^）]*)）/g)].map((m) => m[1]).flatMap((x) => x.split(/[，,]/)).find((x) => x.includes("／"));
    if (par && a.length > 1) {
      const parts = par.split("／").map((x) => x.trim()), suf = (parts.at(-1).match(/[^\d.\s]+$/) || [""])[0];
      if (parts.length === a.length) labels = parts.every((x) => /^\d/.test(x)) ? parts.map((x) => x.replace(/[^\d.]+$/, "").trim() + (suf ? " " + suf : "")) : parts;
    }
    const fmt = (x) => String(Math.round(x * 100) / 100);
    const segs = [], rels = [];
    a.forEach((v, i) => {
      const d = b[i] - v; if (Math.abs(d) < 1e-9) return;
      const rel = v ? d / v * 100 : null; if (rel != null) rels.push(Math.abs(rel));
      const abs = (d > 0 ? "+" : "−") + fmt(Math.abs(d)) + (isPct ? "%" : "");
      const tail = !isPct && rel != null ? `（${rel > 0 ? "+" : "−"}${Math.round(Math.abs(rel))}%）` : "";
      segs.push((a.length > 1 ? (labels ? labels[i] : `第 ${i + 1} 個`) + " " : "") + abs + tail);
    });
    if (!segs.length) return null;
    const big = rels.length ? Math.round(Math.max(...rels)) : 0;
    const word = dir === "up" ? (big < 10 ? "小" : big < 25 ? "中" : "大") + "加強" : dir === "down" ? (big < 10 ? "小" : big < 25 ? "中" : "大") + "削弱" : "調整";
    // 每一段自己不斷行，太長時在段與段之間換行
    return h("span", { class: "pc-pct" + (dir ? " p-" + dir : "") }, [...segs, word].map((x, i, l) => h("span", { class: "pc-seg" }, x + (i < l.length - 1 ? "・" : ""))));
  }
  function pIcon(it) {
    if (it.unit && CH[it.unit]) return icon("champion", it.unit, "sm");
    if (it.trait) { const ti = traitIco(it.trait, 36); if (ti) return h("span", { class: "ico sm item pico trait", role: "img", "aria-label": it.name }, ti); }   // 羈絆卡片用羈絆圖示（2026-12-09）
    const box = h("span", { class: "ico sm item pico" + (/set18_mechanicicon/.test(it.icon || "") ? " wisp" : /^traits\//.test(it.icon || "") ? " trait" : ""), role: "img", "aria-label": it.name });
    const fb = h("span", { class: "fb" }, it.name.slice(0, 2));
    if (it.icon) { const img = h("img", { src: "icons/" + it.icon, alt: "", loading: "lazy", width: 36, height: 36 }); img.addEventListener("error", () => { img.remove(); box.append(fb); }); box.append(img); }
    else box.append(fb);
    return box;
  }
  function patchChart(pc) {
    const body = h("div", { class: "pchart" });
    const all = pc.groups.filter((g) => g.id !== "fix").flatMap((g) => g.items);
    const n = (d) => all.filter((x) => x.dir === d).length;
    body.append(h("p", { class: "pc-sum" }, ui("patch.summary", pc.summary)),
      h("div", { class: "pc-count", "aria-label": "改動統計" }, ["up", "down", "adj"].filter((d) => n(d)).map((d) => h("span", { class: "dirtag " + d }, `${DIRS[d][0]} ${DIRS[d][1]} ${n(d)}`))),
      pc.history?.length ? h("p", { class: "xs muted pc-legend" }, PCT_NOTE) : null);
    const card = (it) => h("div", { class: "pcard " + it.dir },
      pIcon(it),
      h("div", { class: "pc-txt" },
        h("div", { class: "pc-head" }, h("b", null, it.name), h("span", { class: "dirtag " + it.dir }, DIRS[it.dir][0] + " " + DIRS[it.dir][1])),
        ...(it.more?.length  // 站主 2026-11-24：同一張卡有好幾項數字時，每一項都要有舊值劃線、新值上色；11/25「275到250是增強你怎麼弄紅色的」→ 跟整張卡方向不同的那一行自己標 dir（主行用 rowDir），顏色照那一行
          ? [it, ...it.more].map((r) => h("div", { class: "pc-row" + ((r === it ? it.rowDir : r.dir) ? " r-" + (r === it ? it.rowDir : r.dir) : "") }, r.what ? h("span", { class: "small" }, r.what) : null,
              r.from || r.to ? h("span", { class: "pc-ft" }, h("s", null, r.from), " → ", h("b", null, r.to), pctTag(r.from, r.to, (r === it ? it.rowDir : r.dir) || it.dir, r.what)) : null))
          : [h("div", { class: "small" }, it.what),
             it.from || it.to ? h("div", { class: "pc-ft" }, h("s", null, it.from), " → ", h("b", null, it.to), pctTag(it.from, it.to, it.rowDir || it.dir, it.what)) : null]),
        it.note ? h("div", { class: "xs muted" }, it.note) : null));
    for (const g of pc.groups) {
      const grid = h("div", { class: "pgrid2" }, g.items.map(card));
      if (g.id === "fix") body.append(h("details", { class: "pgroup" }, h("summary", null, `${g.label}（${g.items.length} 項）`), h("div", { class: "in" }, grid)));
      else body.append(h("div", { class: "pgroup" }, h("h3", null, g.label, g.remember ? h("span", { class: "tag remember" }, "容易忘") : null,
        h("span", { class: "xs muted" }, ` ${g.items.length} 項`)), grid));
    }
    if (pc.source?.url) body.append(h("p", { class: "xs muted" }, "來源：", h("a", { href: pc.source.url, target: "_blank", rel: "noopener" }, pc.source.name || "原文")));
    for (const old of pc.history || []) body.append(h("details", { class: "pgroup" }, h("summary", null, `${old.patch}（${old.live}）`), h("div", { class: "in" }, patchChart({ ...old, history: [] }))));  // S19 PBE：之前幾天的改動
    return body;
  }
  function openPatch() {
    const pc = D.versionSummary?.patchChart;
    if (!pc) return;
    track("patch", pc.patch);
    $("#patch-modal")?.remove();
    const close = () => { bg.remove(); document.removeEventListener("keydown", esc); $("#patch-btn")?.focus(); };
    const esc = (e) => { if (e.key === "Escape") close(); };
    const x = h("button", { class: "btn ghost", type: "button", onclick: close }, "關閉");
    const bg = h("div", { id: "patch-modal", class: "modal-bg", onclick: (e) => { if (e.target === bg) close(); } },
      h("div", { class: "modal", role: "dialog", "aria-modal": "true", "aria-label": `${pc.patch} 改動一覽` },
        h("div", { class: "modal-head" }, h("h2", null, ui("h2.patch", `${pc.patch} 改動一覽`)), x),
        h("div", { class: "modal-body" }, patchChart(pc))));
    document.body.append(bg);
    document.addEventListener("keydown", esc);
    x.focus();
  }
  function renderPatch() {
    const pc = D.versionSummary?.patchChart, slot = $("#patch-btn-slot");
    if (!slot) return;
    slot.textContent = "";
    if (!pc) return;
    const all = pc.groups.filter((g) => g.id !== "fix").flatMap((g) => g.items);
    const n = (d) => all.filter((x) => x.dir === d).length;
    let ics = pc.groups.filter((g) => g.remember).flatMap((g) => g.items).filter((x) => x.icon).slice(0, 3);
    if (!ics.length) ics = all.filter((x) => x.unit || x.icon).slice(0, 3);  // S19 增幅還沒有圖示：改放棋子
    slot.append(h("button", { id: "patch-btn", class: "patch-btn", type: "button", onclick: openPatch, "aria-haspopup": "dialog" },
      h("span", { class: "pb-icons", "aria-hidden": "true" }, ics.map(pIcon)),
      h("span", { class: "pb-txt" }, h("span", { class: "pb-main" }, `${pc.patch} 改動一覽`),
        h("span", { class: "pb-sub" }, h("span", { class: "dirtag up" }, `↑ ${n("up")}`), h("span", { class: "dirtag down" }, `↓ ${n("down")}`), pc.btnSub || "增幅、神火都在這"))));
  }

  /* ---------- S18 → S19 改了什麼（站主 2026-11-24：「s19甚麼時候偷改裝備我都不知道」→「放到正式網上面，弄一區固定的」；
     11/25：「只要s18到s19有改的東西都要寫出來不管是不是偷改」，裝備＋增幅＋系統都要）
     資料在 data/s19/item-changes.json（跟 site-data.json 分開，重建 S19 資料不會蓋掉）；預覽站放在 data/s19/wiki.json 的 changes19。T 表下面一區，導覽列「S19 改動」。
     有公告的那一列標日期（ann），沒標的就是沒公告、從遊戲資料比出來的。 */
  let I19 = null;
  function renderItems19() {
    if (!S19 || $("#items19")) return;
    const sec = h("section", { class: "block", id: "items19" }, h("h2", null, "S18 → S19 改了什麼"), h("p", { class: "small muted" }, "載入中…"));
    if ($("#gh .gh-body")) { $("#gh .gh-body").append(sec); sec.classList.toggle("gh-off", ghCur !== "items19"); } else ($("#tierlist") || $("#comps"))?.after(sec);
    // 預覽站檔案數到上限，放不下 item-changes.json → 改讀 wiki.json 的 changes19（跟 planner 代碼表一樣的做法）
    fetch(dataUrl("item-changes.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((d) => d || loadWiki().then((w) => w?.changes19 || null)).then((d) => {
      if (!d?.tabs?.length) { sec.remove(); $('.nav a[href="#items19"]')?.closest("li")?.remove(); $('.gh-ix [data-k="items19"]')?.remove(); if (ghCur === "items19") ghPick("version"); return; }
      I19 = { d, tab: d.tabs[0].id };
      drawItems19(sec);
      if (!WK.d) loadWiki().then(() => { if (I19) drawItems19(sec); });   // 小百科載好後補上稀有度顏色
    });
  }
  function drawItems19(sec) {
    const { d } = I19, sp = d.augSprite;
    // 有改的增幅資料裡沒寫稀有度 → 用名字查小百科；名字對不到就看同一張圖的增幅，全是同一種稀有度才用，好幾種都有的（例：特性參天 I／II／III）三色都放
    const tierOf = (x) => { const as = WK.d?.augments || [], hit = RAR_N[x.tier] || as.find((a) => a.name === x.name)?.tier; if (hit) return hit;
      const ts = [...new Set(as.filter((a) => a.sp === x.sp).map((a) => a.tier))]; return ts.length > 1 ? 4 : ts[0]; };
    const augIco = (x, S = 36) => x.sp == null || !sp ? h("span", { class: "ico sm pico i19-sym", "aria-hidden": "true" }, "增")
      : h("span", { class: "ico sm pico i19-aug", "aria-hidden": "true", style: `width:${S}px;height:${S}px;` + augBg(x.sp, sp, S, tierOf(x)) });
    const ico = (it) => it.key ? icon("item", it.key, "sm") : it.sp != null ? augIco(it) : h("span", { class: "ico sm pico i19-sym", "aria-hidden": "true" }, it.sym || "・");
    const card = (it) => h("div", { class: "pcard " + it.dir },
      ico(it),
      h("div", { class: "pc-txt" },
        h("div", { class: "pc-head" }, h("b", null, it.name), h("span", { class: "dirtag " + it.dir }, DIRS[it.dir][0] + " " + DIRS[it.dir][1])),
        ...it.rows.map((r) => h("div", { class: "pc-row" }, h("span", { class: "small" }, r.what),
          h("span", { class: "pc-ft" }, r.from ? [h("s", null, r.from), " → "] : null, h("b", null, r.to), r.from ? pctTag(r.from, r.to, r.dir || it.dir, r.what) : null),
          r.ann ? h("span", { class: "tag i19-ann" }, r.ann) : null)),
        it.note ? h("div", { class: "xs muted" }, it.note) : null));
    const chip = (c) => h("span", { class: "i19-chip" }, c.key ? icon("item", c.key, "xs") : c.sp != null ? augIco(c, 22) : null,
      c.tier ? h("span", { class: "xs muted" }, c.tier) : null, c.name);
    const tabs = h("div", { class: "tabs i19-tabs", role: "group", "aria-label": "改動分類" }, d.tabs.map((t) =>
      h("button", { type: "button", "aria-pressed": I19.tab === t.id ? "true" : "false", onclick: () => { I19.tab = t.id; drawItems19(sec); } }, t.label)));
    const t = d.tabs.find((x) => x.id === I19.tab) || d.tabs[0];
    const body = [h("p", { class: "pc-sum" }, d.intro), h("p", { class: "xs muted pc-legend" }, PCT_NOTE)];
    if (d.highlights?.length) body.push(h("div", { class: "i19-hl" }, h("b", null, "重點"), h("ul", { class: "list" }, d.highlights.map((x) => h("li", null, x)))));
    body.push(tabs);
    for (const g of t.groups) {
      const n = (g.items || g.chips || []).length;
      const inner = g.items ? h("div", { class: "pgrid2" }, g.items.map(card)) : h("div", { class: "i19-chips" }, g.chips.map(chip));
      if (g.collapsed) body.push(h("details", { class: "pgroup" }, h("summary", null, /（\d+ [件個]）$/.test(g.label) ? g.label : `${g.label}（${n}）`), h("div", { class: "in" }, g.sub ? h("p", { class: "xs muted i19-sub" }, g.sub) : null, inner)));
      else body.push(h("div", { class: "pgroup" }, h("h3", null, g.label, h("span", { class: "xs muted" }, ` ${n} 項`)), g.sub ? h("p", { class: "xs muted i19-sub" }, g.sub) : null, inner));
    }
    if (d.basis) body.push(h("p", { class: "xs muted" }, d.basis, d.updated ? `（整理：${d.updated.slice(5).replace("-", "/")}）` : ""));
    sec.replaceChildren(h("h2", null, d.title || "S18 → S19 改了什麼"), h("div", { class: "pchart" }, body));
  }

  /* 版本主軸：練線路線（先練→再練）。同一步裡左強右弱，點陣容看完整攻略。 */
  function pathComp(id, i) {
    const c = D.comps.find((x) => x.id === id);
    if (!c) return null;
    const keys = coreShown(c, 3);
    return h("a", { class: "pcomp", href: "#" + slug(id), onclick: () => track("path", id) },
      h("span", { class: "picons" }, keys.map((k, j) => icon("champion", k, j ? "xs" : "sm"))),
      h("span", { class: "pmeta" },
        h("span", { class: "nm" }, c.name, " ", c.tier ? h("span", { class: "tag tier" }, c.tier + " 級") : c.lane === "highroll" ? h("span", { class: "tag" }, "上限") : null,
          i === 0 ? h("span", { class: "tag up" }, "優先") : null),
        h("span", { class: "xs muted" }, rangeLine(c))));
  }
  function renderPath(p) {
    const wrap = h("div", { class: "path" },
      h("div", { class: "path-head" }, h("h3", null, tx("path:title", p.title)), h("p", { class: "small muted" }, plText("path:intro", p.intro)),
        p.stale ? h("p", { class: "notice small" }, `這是 ${p.patch} 的練線建議；新版本的高手資料足夠後會重新研究。`) : null));
    for (const st of p.steps) {
      wrap.append(h("div", { class: "pstep" },
        h("div", { class: "pnum", "aria-hidden": "true" }, String(st.step)),
        h("div", { class: "pbody" },
          h("div", { class: "phead" }, h("span", { class: "plabel" }, st.label), h("b", null, tx(`path:step${st.step}.line`, st.line))),
          S19 && st.why.length === st.comps.length ? h("div", { class: "prows" }, st.comps.map((id, i) => h("div", { class: "prow" }, pathComp(id, i), h("p", { class: "small" }, plText(`path:step${st.step}.why.${st.why[i].id}`, st.why[i].text)))))
            : h("div", { class: "pcomps" }, st.comps.map((id, i) => pathComp(id, i))),
          st.endpoint?.length ? h("p", { class: "pend small" }, "順風升九等接：", st.endpoint.map((id, i) => [i ? "、" : "", h("a", { href: "#" + slug(id) }, nameOf(id))])) : null,
          S19 && st.why.length === st.comps.length ? null : h("ul", { class: "list small pwhy" }, st.why.map((w) => h("li", null, plText(`path:step${st.step}.why.${w.id}`, w.text)))))));
    }
    if (p.skip?.length) wrap.append(h("div", { class: "pskip small" }, h("b", null, "先不用練"), h("ul", { class: "list" }, p.skip.map((s) => h("li", null, plText(`path:skip.${s.id}`, s.text))))));
    return wrap;
  }

  /* ---------- 戰棋快報（站主 2026-12-22「幫我的網站加一個戰棋快報…這幾天比較熱門的攻略影片…整理好弄成圖文並茂的攻略…要去學學日本的平面設計」）
     #news＝封面，#news-<id>＝一篇。內容 data/s19/news.json 由 tools/news/build.py 產生（文字用自己的話重寫，圖都用本站元件，不放影片截圖）。
     評級、均名不寫死，畫的時候照目前的 T 度表拿。標題字型（思源宋體，只收用到的字）包在 news.json 裡，載不到就用系統宋體。 */
  const NW = { d: null, p: null, src: "all" };
  const loadNews = () => (NW.p ||= fetch(dataUrl("news.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => d || loadWiki().then((w) => w?.news19 || null)).then((d) => {   // 預覽站檔案數到上限，跟 item-changes 一樣放在 wiki.json 裡
    if (d?.font && window.FontFace) { try { const f = new FontFace("ChokoMincho", `url(data:font/woff2;base64,${d.font})`, { weight: "900" }); f.load().then((x) => document.fonts.add(x)).catch(() => {}); } catch {} }
    return (NW.d = d);
  }));
  const nwHref = (a) => "#news-" + a.id;
  const nwWan = (n) => (n >= 10000 ? (Math.round(n / 1000) / 10) + " 萬" : n.toLocaleString("zh-TW"));
  const nwDay = (d) => { const [, m, x] = d.split("-"); return `${+m}/${+x}`; };
  // 標題照「，」「：」分段，換行只斷在段落中間，不會把詞切開
  const nwTitle = (t) => (t.match(/[^，：]+[，：]?/g) || [t]).map((x) => h("span", { class: "nw-seg" }, x));
  const nwUrl = (a, t) => a.src === "yt" ? `https://www.youtube.com/watch?v=${a.vid}${t ? "&t=" + t + "s" : ""}` : `https://www.bilibili.com/video/${a.vid}/${t ? "?t=" + t : ""}`;
  const nwSrc = (a) => h("span", { class: "nw-src " + a.src }, a.src === "yt" ? "YouTube" : "B 站");
  const nwComp = (a) => (a.comp ? D.comps.find((c) => c.id === a.comp) : null);
  const nwText = (s) => String(s).split(/(\[\[.+?\]\])/).map((x) => { const m = /^\[\[([ui]):(.+?)\|(.+?)\]\]$/.exec(x);
    return m ? h("span", { class: "nw-ref" }, icon(m[1] === "u" ? "champion" : "item", m[2], "xs"), m[3]) : x; });
  const nwHex = (k, cls = "") => { const i = icon("champion", k, "nw-hexi"); i.querySelector(".cost")?.remove(); return h("span", { class: "nw-hex " + cls }, i); };
  // 主視覺：一塊平塗的顏色＋大頭像＋淡淡的羈絆圖
  const nwArt = (a, cls = "") => h("span", { class: `nw-art tn-${a.tone} ${cls}`, "aria-hidden": "true" },
    a.trait ? h("span", { class: "nw-mark" }, traitIco(a.trait, 64)) : null,
    h("span", { class: "nw-heads" }, a.heads.slice(0, 3).map((k, i) => nwHex(k, "p" + (i + 1)))),
    a.itemsHead ? h("span", { class: "nw-its" }, a.itemsHead.map((k) => icon("item", k, "sm"))) : null);
  const nwMeta = (a) => !a.vid ? h("span", { class: "nw-meta" }, h("span", null, "本站整理"), h("span", null, nwDay(a.pub))) : h("span", { class: "nw-meta" }, nwSrc(a), h("span", null, a.up), h("span", null, `${nwWan(a.views)}次`), h("span", null, nwDay(a.pub)), a.hot ? h("b", { class: "nw-hot" }, a.hot) : null);
  function nwBoard(spec, cap) {
    let units = spec.units, c = null;
    if (spec.comp) { c = D.comps.find((x) => x.id === spec.comp); units = c?.boards?.["lv" + spec.lv]?.units; }
    if (!units) return null;
    // 海灘樂器、煉獄偶像也要畫：很多盤是繞著樂器排的，少畫就看起來像亂站（站主 2026-12-24）
    const pls = units.filter((u) => u.plant && Array.isArray(u.pos)).map((u) => ({ ...u, star: u.star || 1, items: [] }));
    units = units.filter((u) => u.key && !u.plant && Array.isArray(u.pos)).map((u) => ({ ...u, star: u.star || 2, items: spec.gear?.[u.key] || u.items || [] }));
    const all = [...units, ...pls], need = plantPlan(units), has = (f) => pls.some(f), lack = need.filter((x) => !pls.some((p) => p.plant === x.plant));
    const tips = [has(isIns) ? "藍綠色那格是海灘流行樂的樂器：貼著它的隊友會回血，海灘英雄還會加攻速、回魔。" : null, has(isIdol) ? "煉獄偶像是搖滾樂送的。" : null,
      lack.length ? `還會多${lack.map((x) => (x.plant === "idol" ? "一隻煉獄偶像（搖滾樂送的）" : "一個海灘樂器")).join("、")}，這張沒標位置。` : null, need.length || pls.length ? "不算人口。" : null].filter(Boolean).join("");
    const grid = h("div", { class: "board", role: "img", "aria-label": `${spec.lv} 等站位：` + units.map((u) => champName(u.key)).join("、") });
    for (let r = 0; r < 4; r++) grid.append(h("div", { class: "brow" + (r % 2 ? " odd" : "") }, [...Array(7)].map((_, k) => { const u = all.find((x) => x.pos[0] === r && x.pos[1] === k), pl = u && isPlant(u);
      return h("div", { class: "hex" + (u ? " has" : "") + (pl ? " is-plant" : "") + (u?.neu ? " em-new" : ""), title: u ? (pl ? PLANT[u.plant] : champName(u.key) + (u.items.length ? "：" + u.items.map(itemName).join("、") : "")) : null }, u ? [hexInner(pl ? u : { key: u.key, star: u.star, items: u.items })] : null); })));
    const code = c && boardCode19(c, spec.lv)?.code || unitsCode19(units).code || null, msg = h("span", { class: "xs muted", role: "status" });
    return h("figure", { class: "nw-board" },
      h("div", { class: "nw-bh" }, h("b", null, `${spec.lv} 等`), traitBadges(traitsOf(units).filter((t) => t.on))),
      h("div", { class: "nw-bw" }, grid),
      h("figcaption", null, h("span", null, cap, "（上面是前排）", tips ? h("small", { class: "nw-pl" }, tips) : null),
        h("span", { class: "nw-ba" }, code ? h("button", { type: "button", class: "btn sm", onclick: async (e) => { track(spec.track || "news-code", spec.comp || "video"); msg.textContent = await copyText(code, e.currentTarget) ? "已複製，到遊戲的戰術規劃貼上" : "瀏覽器不讓複製"; } }, "複製陣容代碼") : null,
          c ? h("a", { href: "#" + slug(c.id) }, "看完整攻略") : null, msg)));
  }
  const nwT = (a, t) => (t == null ? null : h("a", { class: "nw-t", href: nwUrl(a, t), target: "_blank", rel: "noopener", title: "從這裡開始看影片" }, `▶ ${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`));
  const nwTierB = (t) => (t ? h("b", { class: "nw-tier t-" + t }, t) : h("b", { class: "nw-tier" }, "—"));
  function nwBlock(a, b) {
    const [k, x, y, z] = b, U = (key, s = "sm") => icon("champion", key, s);
    if (k === "p") return h("p", { class: "nw-p" }, nwText(x), " ", nwT(a, y));
    if (k === "note") return h("p", { class: "nw-note" }, nwText(x), " ", nwT(a, y));
    if (k === "cap") return h("p", { class: "nw-cap" }, x);
    if (k === "board") return nwBoard(x, y);
    if (k === "line") return h("ol", { class: "nw-line", style: `--n:${x.length}` }, x.map(([t, us, s]) => h("li", null, h("b", { class: "nw-lt" }, t), h("span", { class: "nw-lu" }, us.map((u) => U(u))), h("span", null, s))));
    if (k === "items") return h("ul", { class: "nw-items" }, x.map(([u, its, s]) => h("li", null, h("span", { class: "nw-iu" }, U(u), h("b", null, champName(u))),
      h("span", { class: "nw-ii" }, its.map((i) => h("span", { class: "nw-i" }, icon("item", i, "sm"), h("small", null, itemName(i))))), h("span", { class: "nw-in" }, s))));
    if (k === "unlock") return h("ul", { class: "nw-unlock" }, x.map(([u, s]) => h("li", null, U(u), h("span", null, h("b", null, champName(u)), h("span", null, s)))));
    if (k === "vs2") return h("div", { class: "nw-vs" }, [0, 1].map((i) => h("div", { class: i ? "b" : "a" }, h("b", null, x[i]), h("p", null, y[i]))));
    if (k === "bars") { const max = Math.max(...y.map((r) => r[1])); return h("figure", { class: "nw-bars" }, h("b", { class: "nw-bt" }, x), y.map(([l, v]) => h("div", null, h("span", null, l), h("i", null, h("i", { style: `width:${v / max * 100}%` })), h("b", null, v + (/機率|%/.test(x) ? "%" : "")))), z ? h("figcaption", null, z) : null); }
    if (k === "steps") return h("ol", { class: "nw-steps" }, x.map(([u, t, s]) => h("li", null, U(u), h("b", null, t), h("p", null, s))));
    if (k === "swap") return h("div", { class: "nw-swap" }, h("b", null, x), h("ol", null, y.map(([u, s]) => h("li", null, U(u), h("span", null, h("b", null, champName(u)), s)))));
    if (k === "matrix") return h("div", { class: "nw-mx" }, x.map(([i, rows]) => h("section", null, h("h4", null, icon("item", i, "sm"), itemName(i)),
      rows.map(([u, to, s]) => h("div", { class: "nw-mr" }, h("span", { class: "nw-mu" }, U(u), h("small", null, champName(u))), h("span", { class: "nw-arr", "aria-label": "接到" }, "→"),
        h("span", { class: "nw-mt" }, to.map((v) => h("span", { class: "nw-mu" }, U(v), h("small", null, champName(v))))), h("p", null, s))))));
    if (k === "tips") return h("div", { class: "nw-tips" }, x.map(([u, t, s]) => h("section", null, u.startsWith("trait:") ? h("span", { class: "nw-sym" }, traitIco(u.slice(6), 30)) : u.startsWith("item:") ? h("span", { class: "nw-sym" }, u.slice(5, 6)) : U(u), h("div", null, h("h4", null, t), h("p", null, s)))));
    if (k === "links") return h("div", { class: "nw-links" }, x.map(([u, t, s]) => h("a", { href: u }, h("b", null, t), h("span", null, s))));
    if (k === "tiers") return h("div", { class: "nw-tiers" }, x.map(([n, d, us]) => h("div", null, h("b", null, n, d ? h("small", null, d) : null), h("span", null, us.map(([u, t]) => h("span", { class: "nw-mu" }, U(u), h("small", null, t)))))));
    if (k === "cmp") return h("table", { class: "nw-cmp" }, h("thead", null, h("tr", null, h("th", null, "陣容"), h("th", null, "陸服手機版"), h("th", null, "本站（電腦版）"))), h("tbody", null, x.map(([id, t]) => { const c = D.comps.find((v) => v.id === id); return c ? h("tr", null, h("th", null, h("a", { href: "#" + slug(id) }, U(compIcon(c)), c.name)), h("td", null, t), h("td", null, nwTierB(c.tier))) : null; })));
    return null;
  }
  const nwGist = (a) => h("ol", { class: "nw-gist" }, a.gist.map((x) => h("li", null, x)));
  function nwFacts(a) {
    const c = nwComp(a), s = c?.stats;
    return c ? h("a", { class: "nw-facts", href: "#" + slug(c.id) }, h("span", null, nwTierB(c.tier), h("small", null, "本站評級")),
      s?.avg != null ? h("span", null, h("b", null, s.avg.toFixed(2)), h("small", null, "平均名次")) : null, s?.top4 != null ? h("span", null, h("b", null, pct(s.top4)), h("small", null, "前四率")) : null,
      h("span", { class: "nw-fgo" }, `看「${c.name}」的陣容頁`)) : null;
  }
  const newsView = () => { let v = $("#newsv"); if (!v) { v = h("article", { id: "newsv", class: "nwp", hidden: true }); $("#home").after(v); } return v; };
  function nwFront(d) {
    const as = d.articles, order = d.issue.lead.map((id) => as.find((a) => a.id === id)).filter(Boolean);
    const lead = order[0] || as[0], sub = order.slice(1, 4), rest = as.filter((a) => a !== lead && !sub.includes(a));
    const list = h("div", { class: "nw-list" });
    const draw = () => { const xs = (NW.src === "all" ? rest : as.filter((a) => a.src === NW.src)).slice().sort((a, b) => b.pub.localeCompare(a.pub)); // 新的在前面；播放量的順序看下面的播放排行
      list.replaceChildren(...xs.map((a) => h("a", { class: "nw-card", href: nwHref(a) }, nwArt(a), h("span", { class: "nw-kind" }, a.kind), h("h3", null, nwTitle(a.title)), nwMeta(a)))); };
    const bar = h("div", { class: "nw-bar" }); const seg = () => bar.replaceChildren(h("h2", null, NW.src === "all" ? "其他攻略" : NW.src === "yt" ? "YouTube 的攻略" : "B 站的攻略"), segCtl("影片來源", [["all", "全部"], ["yt", "YouTube"], ["bili", "B 站"]], NW.src, (v) => { NW.src = v; seg(); draw(); }));
    seg(); draw();
    return [
      h("header", { class: "nw-mast" }, h("h1", null, "戰棋快報"), h("p", null, h("b", null, `第 ${d.issue.no} 期`), h("span", null, d.issue.date.replaceAll("-", ".")), h("span", null, `${d.issue.patch} 版本`), h("span", null, `${d.issue.range} 熱門影片 ${as.length} 支`))),
      h("a", { class: "nw-lead", href: nwHref(lead) }, nwArt(lead, "big"), h("h2", { class: "nw-tate", "aria-label": lead.title }, lead.tate.map((x) => h("span", { "aria-hidden": "true" }, x))),
        h("div", { class: "nw-lt2" }, h("p", { class: "nw-ltl" }, nwTitle(lead.title)), h("p", null, lead.dek), nwMeta(lead))),
      h("div", { class: "nw-sub" }, sub.map((a) => h("a", { href: nwHref(a) }, nwArt(a), h("h3", null, nwTitle(a.title)), h("p", null, a.dek), nwMeta(a)))),
      h("section", { class: "nw-rest" }, bar, list),
      h("section", { class: "nw-rank" }, h("h2", null, "播放排行"), h("ol", null, as.slice(0, 5).map((a) => h("li", null, h("a", { href: nwHref(a) }, nwHex(a.heads[0]), h("span", null, h("b", null, a.title), h("small", null, a.src === "yt" ? "YouTube" : "B 站", "　", a.up)), h("strong", null, nwWan(a.views))))))),
      h("p", { class: "nw-foot" }, `文章是看完影片後用自己的話整理，圖都是本站做的；評級、均名是本站 T 度表的數據，會跟著更新。播放次數是 ${d.issue.viewsAt} 查的。`)];
  }
  function nwArticle(d, a) {
    const i = d.articles.indexOf(a), more = [1, 2, 3].map((n) => d.articles[(i + n) % d.articles.length]);
    return [
      h("p", { class: "nw-back" }, h("a", { href: "#news" }, "← 戰棋快報")),
      h("header", { class: "nw-head" }, nwArt(a, "big"), h("div", null, h("span", { class: "nw-kind" }, a.kind), h("h1", null, nwTitle(a.title)), h("p", { class: "nw-dek" }, a.dek), nwMeta(a),
        !a.vid ? null : h("a", { class: "btn nw-watch", href: nwUrl(a), target: "_blank", rel: "noopener", onclick: () => track("news-video", a.id) }, `▶ 看原影片（${a.dur}）`))),
      h("div", { class: "nw-top" }, h("section", null, h("h2", null, "先講結論"), nwGist(a)), nwFacts(a)),
      ...a.secs.map((s) => h("section", { class: "nw-sec" }, h("h2", null, nwTitle(s.h)), h("div", { class: "nw-body" }, s.b.map((b) => nwBlock(a, b))))),
      (() => { const us = [], is = [...(a.itemsHead || [])]; for (const x of a.secs) for (const b of x.b) if (b[0] === "items") for (const [u, its] of b[1]) { us.push(u); is.push(...its); }
        const t = tipsFor([...a.heads, ...us], is, 3); return t ? h("section", { class: "nw-sec" }, h("h2", null, "順便記一下"), t, h("p", { class: "small" }, h("a", { href: "#tips" }, "看全部小知識 →"))) : null; })(),
      h("p", { class: "nw-end" }, nwTitle(a.end)),
      !a.vid ? null : h("p", { class: "nw-orig" }, "原影片：", h("a", { href: nwUrl(a), target: "_blank", rel: "noopener" }, a.vt), `（${a.up}，${a.pub.replaceAll("-", "/")}）`),
      h("section", { class: "nw-rest" }, h("div", { class: "nw-bar" }, h("h2", null, "接著看")), h("div", { class: "nw-list" }, more.map((x) => h("a", { class: "nw-card", href: nwHref(x) }, nwArt(x), h("span", { class: "nw-kind" }, x.kind), h("h3", null, nwTitle(x.title)), nwMeta(x)))))];
  }
  function renderNews(hsh) {
    const v = newsView();
    if (/^tips/.test(hsh)) { renderTips(v); return; }
    if (hsh === "trend") { renderTrend(v); return; }
    navCur("#news");
    if (!NW.d) { v.replaceChildren(h("p", { class: "muted", style: "padding:3rem 0" }, "快報載入中…")); loadNews().then((d) => { if (!d) v.replaceChildren(h("p", { class: "muted", style: "padding:3rem 0" }, "快報讀不到，重新整理再試一次。")); else if (!v.hidden) renderNews(location.hash.slice(1)); }); return; }
    const a = NW.d.articles.find((x) => "news-" + x.id === hsh);
    if (a) track("news", a.id);
    v.replaceChildren(...(a ? nwArticle(NW.d, a) : nwFront(NW.d)).filter(Boolean));
  }
  /* 小知識自己一頁（#tips，站主 2026-12-24「這種知識要另外拿出來算小知識，你放在這邊沒有人看得到」）：信息差、解鎖機率、經濟、機率…都在這裡；小百科的「小知識」分頁改成連過來 */
  const UNLOCK19 = { skip: [["手上有 1 隻", 1], ["略過 1 次", .7], ["略過 2 次", .5], ["略過 3 次", .3], ["略過 4 次以上", .2]],
    left: [["剩 7 張", 1, 1, 1], ["剩 6 張", .85, 1, 1], ["剩 5 張", .7, 1, 1], ["剩 4 張", .55, .8, 1], ["剩 3 張", .4, .6, .6], ["剩 2 張", .3, .4, .6], ["剩 1 張", .3, .3, .6]],
    src: [{ name: "TFTips：解鎖（12/24 對過）", url: "https://tftips.app/zh-tw/specs/unlock" }, { name: "Riot：19.1 改動（解鎖規則）", url: "https://teamfighttactics.leagueoflegends.com/en-au/news/game-updates/teamfight-tactics-patch-19-1/" }] };
  function unlockTip() {
    const p = (x) => Math.round(x * 100) + "%", li = (xs) => ul(xs);
    return h("div", { class: "ut19" },
      li(["解鎖後，下一次商店一定會出現一隻，在最右邊那格。", "手上一隻都沒有，看到又沒買，之後會越來越難刷到。買一隻放板凳就恢復正常。"]),
      h("figure", { class: "ut-b" }, h("figcaption", null, "沒買的話，出現機率剩平常的多少"), UNLOCK19.skip.map(([l, v]) => h("div", { class: v === 1 ? "full" : null }, h("span", null, l), h("i", { "aria-hidden": "true" }, h("i", { style: `width:${v * 100}%` })), h("b", null, p(v))))),
      h("p", { class: "small muted" }, "略過＝出現在商店，沒買就刷掉。回合開始自動刷新也算；同時出現兩格算 2 次。數字是 TFTips 整理的，官方只公布最低會降到 20%。"),
      h("p", null, h("b", null, "4 費、5 費想追三星："), "解的人越少，卡池剩越少張就越難刷到。4 個人以上都解了，就跟一般棋子一樣。"),
      h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t" }, h("thead", null, h("tr", null, ["卡池", "只有你解", "2 個人解", "3 個人解"].map((x) => h("th", null, x)))),
        h("tbody", null, UNLOCK19.left.map(([l, ...v]) => h("tr", null, h("td", null, l), v.map((x) => h("td", { class: x < .5 ? "ut-lo" : null }, p(x)))))))),
      h("p", { class: "small muted" }, "例：4 費每隻有 10 張，只有你解的話，拿到第 8 張（剩 2 張）時，機率只剩三成。所以二星很正常，三星很難。"), srcLine(UNLOCK19.src));
  }
  function renderTips(v) {
    navCur("#tips");
    if (!WK.d) { v.replaceChildren(h("p", { class: "muted", style: "padding:3rem 0" }, "小知識載入中…")); loadWiki().then((d) => { if (!v.hidden && /^#tips/.test(location.hash)) d ? renderTips(v) : v.replaceChildren(h("p", { class: "muted", style: "padding:3rem 0" }, "小知識讀不到，重新整理再試一次。")); }); return; }
    v.replaceChildren(h("header", { class: "tp-head" }, h("h1", null, "小知識"), h("p", { class: "nw-dek" }, "遊戲沒寫清楚的細節，知道就能少虧一點。")), wkTips());
  }
  // 首頁：每天換三條
  function tipsTeaser() {
    if (!S19 || $("#tips-sec")) return;
    const xs = tips19().filter((t) => t.k !== "fix"), d = Math.floor((Date.now() + 288e5) / 864e5), pick = [0, 1, 2].map((i) => xs[(d * 3 + i) % xs.length]);
    const sec = h("section", { class: "block", id: "tips-sec" }, h("div", { class: "tph" }, h("h2", null, "今天的小知識"), h("a", { href: "#tips" }, `全部小知識 →`)), h("ul", { class: "tips19 three" }, pick.map(tipCard)));
    ($("#news-sec") || $("#tierlist"))?.after(sec);
  }
  // 首頁：T 度表下面一排，四篇
  function newsTeaser() {
    if (!S19 || $("#news-sec")) return;
    const sec = h("section", { class: "block nwp nw-home", id: "news-sec", hidden: true }); $("#tierlist")?.after(sec);
    loadNews().then((d) => { if (!d?.articles?.length) { sec.remove(); $('.nav a[href="#news"]')?.closest("li")?.remove(); return; }
      const pick = d.issue.lead.map((id) => d.articles.find((a) => a.id === id)).filter(Boolean);
      sec.append(h("h2", null, "戰棋快報", h("small", null, `第 ${d.issue.no} 期　這幾天熱門的攻略影片`), h("a", { href: "#news" }, `全部 ${d.articles.length} 篇 →`)),
        h("div", { class: "nw-list" }, pick.map((a) => h("a", { class: "nw-card", href: nwHref(a) }, nwArt(a), h("h3", null, nwTitle(a.title)), nwMeta(a))))); sec.hidden = false;
      const hs = location.hash.slice(1), t = hs && !$("#home").hidden && performance.now() < 8000 ? (isGh(hs) ? $("#gh") : document.getElementById(hs)) : null;
      if (t) requestAnimationFrame(() => t.scrollIntoView({ block: "start" }));   // 直接開 #comps 這類連結：快報載好後下面的區塊會往下推，重捲一次
    });
  }

  /* ---------- 版本攻略（站主 2026-12-22「版本攻略那邊要整理一下很亂很難看」）：
     原本六大區在首頁從頭攤到尾，改成一個區塊：左邊索引、右邊一次只放一區。舊的 #version #comps #picker #arts #rads #items19 連結照樣能用。 */
  const GH = [["version", "版本主軸", "這版先練哪幾套"], ["comps", "陣容攻略", "每一套怎麼打"], ["picker", "隨手速查", "來的牌和裝備能玩什麼"], ["arts", "神器排行", "選神器時直接看"], ["rads", "光裝排行", "拿到光裝給誰"], ["items19", "S19 改動", "跟上一季差在哪"]];
  let ghCur = "version";
  const isGh = (id) => GH.some(([k]) => k === id);
  function ghPick(id, scroll) {
    const box = $("#gh"); if (!box || !isGh(id)) return;
    ghCur = id;
    for (const [k] of GH) document.getElementById(k)?.classList.toggle("gh-off", k !== id);
    box.querySelectorAll(".gh-ix button").forEach((b) => { const on = b.dataset.k === id; b.setAttribute("aria-current", on ? "true" : "false"); });
    if (scroll) requestAnimationFrame(() => box.scrollIntoView({ block: "start" }));
  }
  /* ---------- 版本趨勢（#trend，站主 2026-12-24「像這種趨勢你也要做進去，而且你還要用這個推斷是什麼陣容變強還是變弱」）
     資料 D.trend19：自己的高手對局切 19.2B 前後，每一項扣掉整體平均的變化；陣容的判斷要自己的名次和帶裝棋子一起往同一邊才算。 ---------- */
  const trOf = (id) => { const T = S19 && D.trend19?.comps; if (!T) return null; for (const k of ["up", "down"]) { const x = T[k]?.find((y) => y.id === id); if (x) return { k, ...x }; } return null; };
  const trWord = (x) => (x.sure ? "" : "可能") + (x.k === "up" ? "變強" : "變弱");
  function trArrow(c) { const x = trOf(c.id); return x ? h("span", { class: "tr-a " + x.k, title: `${D.trend19.to} 之後${trWord(x)}`, "aria-label": trWord(x) }, x.k === "up" ? "↑" : "↓") : null; }
  function trLine(c) { const x = trOf(c.id); return x ? h("p", { class: "small tr-l" }, h("b", { class: "tr-a " + x.k }, `${x.k === "up" ? "↑" : "↓"} ${D.trend19.to} ${trWord(x)}`), "　", x.why, " ", h("a", { href: "#trend" }, "看趨勢 →")) : null; }
  // T 度表標題旁的入口（站主 2026-12-24「趨勢數據在哪裡我沒看到」）
  function trendBtn() {
    const sl = $("#trend-slot"), T = S19 && D.trend19; if (!sl) return; sl.textContent = ""; if (!T) return;
    const ic = (k, a) => { const xs = T.comps[k].map((x) => compById(x.id)).filter(Boolean); return xs.length ? h("span", { class: "tb-g" }, h("b", { class: "tr-a " + k }, a), xs.slice(0, 4).map((c) => icon("champion", compIcon(c), "xs"))) : null; };
    sl.append(h("a", { class: "patch-btn trend-btn", href: "#trend", onclick: () => track("trend", "home") }, h("span", null, h("b", null, "版本趨勢"), h("span", { class: "pb-sub" }, `${T.from} → ${T.to}，誰變強誰變弱`), h("span", { class: "tb-r" }, ic("up", "↑"), ic("down", "↓")))));
  }
  function renderTrend(v) {
    navCur("#trend"); const T = D.trend19;
    if (!T) { v.replaceChildren(h("p", { class: "muted", style: "padding:3rem 0" }, "這一版還沒有趨勢資料。")); return; }
    const chg = (d) => h("b", { class: "tr-d " + (d < 0 ? "up" : "down") }, "名次 ", d > 0 ? "+" : "−", Math.abs(d).toFixed(2)), use = (a, b) => h("small", null, `使用率 ${a}% → ${b}%`);
    const comp = (x, k) => { const c = compById(x.id); return c ? h("a", { class: "tr-c " + k, href: "#" + slug(c.id) }, icon("champion", compIcon(c), "sm"), h("span", null, h("b", null, c.name, c.tier ? h("i", { class: "tl t-" + c.tier }, c.tier) : null, x.sure === false ? h("em", null, "可能") : null),
      h("span", { class: "tr-n" }, k === "more" || k === "less" ? h("b", { class: "tr-d" }, `使用率 ${x.v[1]}% → ${x.v[2]}%`) : [chg(x.v[0]), use(x.v[1], x.v[2])]), x.why ? h("p", null, tx(`trend:${x.id}`, x.why)) : null)) : null; };
    const row = (ic, nm, x) => h("li", null, ic, h("span", null, h("b", null, nm), use(x[2], x[3])), chg(x[1]));
    const col = (t, note, k, mk) => h("section", { class: "tr-col" }, h("h2", null, t), h("p", { class: "small muted" }, note), h("div", { class: "tr-2" }, [["up", "↑ 變強"], ["down", "↓ 變弱"]].map(([d, l]) => h("div", null, h("h3", { class: "tr-a " + d }, l), T[k][d].length ? h("ul", null, T[k][d].map(mk)) : h("p", { class: "small muted" }, "沒有明顯的")))));
    const sec = (t, k, kk) => T.comps[k]?.length ? h("section", null, h("h2", null, t), h("div", { class: "tr-cs" }, T.comps[k].map((x) => comp(x, kk || k)))) : null;
    v.replaceChildren(h("header", { class: "tp-head" }, h("h1", null, "版本趨勢"), h("p", { class: "nw-dek" }, `${T.from} 到 ${T.to}，哪些陣容變強、哪些變弱。`)), h("div", { class: "tr" },
      sec("變強的陣容", "up"), sec("變弱的陣容", "down"),
      h("div", { class: "tr-m" }, sec("玩的人變多", "more"), sec("玩的人變少", "less")),
      h("div", { class: "tr-cols" }, col("棋子", "只算身上有兩件裝以上的", "units", (x) => row(icon("champion", x[0], "sm"), champName(x[0]), x)), col("羈絆", "開到那一階的場", "traits", (x) => row(traitBadge(x[0][0], x[0][1]), `${x[0][1]} ${traitName(x[0][0])}`, x)), col("裝備", "場上有這件的場", "items", (x) => row(icon("item", x[0], "sm"), itemName(x[0]), x))),
      h("section", { class: "small tr-how" }, h("h2", null, "怎麼判斷的"), ul([`用本站高手對局 ${(T.n[0] + T.n[1]).toLocaleString()} 場（${T.at}），以 ${T.cut} ${T.to} 上線切成前後兩段。`, "名次 −0.20＝平均往前 0.2 名，負的是變好。已經扣掉整體的高低，不是單純拿前後相減。", "陣容要自己的名次變了、帶裝的棋子也往同一邊走，才寫變強或變弱；只有一邊有、或場數少的寫「可能」。", "變弱不等於不能玩，評級還是看 T 度表。"]))));
  }
  /* ---------- 站主 2026-12-24：速查搬到 T 度表上面（一條，選了才展開三套）、巧克力說、全站搜尋 ---------- */
  const qkTop3 = () => D.comps.filter((c) => !c.hidden && c.status === "ready" && c.tier).map(evaluate).filter((e) => e.hits.length && !e.unmet)
    .sort((a, b) => b.hits.length - a.hits.length || TORD(a.c) - TORD(b.c) || b.score - a.score).slice(0, 3);   // 對上的條件多的先，一樣多就評級高的先
  const qkAll = () => qkSets().flatMap(([st, kind]) => [...S[st]].map((k) => [st, k, kind]));
  function homeQuick() {
    if (!S19 || !S19FULL() || $("#hq") || !$("#tierlist")) return;
    const inp = h("input", { id: "hq-q", type: "search", autocomplete: "off", placeholder: "打你來的牌或裝備：剎雅、無盡之刃…", "aria-label": "這把能玩什麼：打棋子或裝備名稱" });
    const sug = h("div", { class: "hq-sug" }), res = h("div", { class: "hq-res", "aria-live": "polite" });
    const opts = (v) => { const t = v.trim().toLowerCase(); if (!t) return [];
      const m = (zh, en) => (zh || "").toLowerCase().includes(t) || (en || "").toLowerCase().includes(t);
      return [...D.gamedata.champions.filter((c) => m(champName(c.key), c.en)).map((c) => ["champ", c.key, "champion"]), ...D.gamedata.components.filter((c) => m(c.zh, c.en)).map((c) => ["comp", c.key, "item"]),
        ...D.gamedata.items.filter((i) => (i.kind || "completed") === "completed" && m(itemName(i.key), i.en)).map((i) => ["item", i.key, "item"]), ...qkArts().filter((i) => m(itemName(i.key), i.en)).map((i) => ["item", i.key, "item"]),
        ...(D.gamedata.emblems || []).filter((e) => m(e.zh, e.en)).map((e) => ["cond", e.key, "item"])].filter(([st, k]) => !S[st].has(k)).slice(0, 8); };
    const add = ([st, k]) => { S[st].add(k); track("filter", "home:" + st + ":" + k); inp.value = ""; renderPicker(); inp.focus({ preventScroll: true }); };
    const drawSug = () => { const xs = opts(inp.value); sug.replaceChildren(...xs.map((x) => h("button", { type: "button", class: "chip", onclick: () => add(x) }, icon(x[2], x[1], "sm"), qkName(x[0], x[1]))), ...(!xs.length && inp.value.trim() ? [h("span", { class: "small muted" }, "找不到，換個字試試（要用台服名稱）。")] : [])); };
    inp.addEventListener("input", (e) => { if (!e.isComposing) drawSug(); }); inp.addEventListener("compositionend", drawSug);
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) { const x = opts(inp.value)[0]; if (x) add(x); } });
    const box = h("section", { class: "hq", id: "hq", "aria-label": "這把能玩什麼" }, h("div", { class: "hq-in" }, h("label", { for: "hq-q" }, "這把能玩什麼？"), inp, chokoSay()), sug, res);
    $("#tierlist").before(box); box._draw = () => { drawSug(); const pk = qkAll();
      if (!pk.length) return res.replaceChildren();
      const top = qkTop3();
      res.replaceChildren(h("div", { class: "hq-pk" }, pk.map(([st, k, kind]) => h("button", { type: "button", class: "chip hq-on", "aria-label": "拿掉" + qkName(st, k), onclick: () => { S[st].delete(k); renderPicker(); } }, icon(kind, k, "xs"), qkName(st, k), " ×")),
          h("button", { type: "button", class: "btn ghost xs", onclick: () => { for (const x of Object.values(S)) x.clear(); renderPicker(); } }, "清除"), h("a", { class: "small", href: "#picker" }, "看全部對得上的 →")),
        top.length ? h("div", { class: "hq-3" }, top.map((e) => h("a", { class: "hq-c", href: "#" + slug(e.c.id) }, e.c.tier ? h("b", { class: "tl t-" + e.c.tier, "aria-label": e.c.tier + " 級" }, e.c.tier) : null, icon("champion", compIcon(e.c), "sm"),
          h("span", null, h("b", null, e.c.name), h("small", null, qkTag(e.c), "・", e.hits.slice(0, 2).map((x) => x.kind === "champion" ? `${champName(x.k)}：${x.text}` : `${qkName(S.comp.has(x.k) ? "comp" : "item", x.k)}：${x.text}`).join("、")))))) : h("p", { class: "small muted" }, "沒有同時對得上的，拿掉一個條件再看看。")); };
  }
  // 巧克力說：他直播、影片講過的（PLAYN 的 ck），每天換一句；站主可以用「修改文字」自己寫今天要說的
  function chokoSay() {
    const ids = Object.keys(PLAYN).filter((k) => { const c = PLAYN[k].ck && D.comps.find((x) => x.id === k); return c && !c.hidden && c.status === "ready" && "SA".includes(c.tier || "-"); });
    if (!ids.length) return null;
    const id = ids[Math.floor((Date.now() + 288e5) / 864e5) % ids.length], c = D.comps.find((x) => x.id === id);
    const mine = uiStr("home:say", ""), sen = PLAYN[id].ck.split("。").filter(Boolean); let t = ""; for (const x of sen) { if (t && (t + x).replace(/\[\[|\]\]/g, "").length > 42) break; t += x + "。"; }
    return h("div", { class: "hq-say" }, h("img", { src: "assets/brand/choko-c-lab-c5.svg", alt: "", width: "32", height: "32" }), h("p", null, h("b", null, "巧克力說"), mine ? plText("ui:home:say", mine) : [h("a", { href: "#" + slug(c.id) }, c.name), "：", ...[].concat(plText("ui:home:say", t))]));
  }
  // 全站搜尋
  let FIND = null;
  function findRows(v) {
    const t = v.trim().toLowerCase(); if (!t) return [];
    const m = (...a) => a.some((x) => (x || "").toLowerCase().includes(t)), G = [];
    const add = (name, xs, n = 6) => { if (xs.length) G.push([name, xs.slice(0, n), xs.length]); };
    const wk = (f) => () => { f(); WK.scrollTo = true; if (location.hash !== "#wiki-sec") location.hash = "#wiki-sec"; drawWiki(); setTimeout(() => { const el = document.querySelector("#wiki-sec .on[data-key], #wiki-sec [aria-expanded=true]") || $("#wiki-sec"); el.scrollIntoView({ block: "center" }); }, 180); };
    const ok = D.comps.filter((c) => !c.hidden && c.status === "ready" && c.tier).sort((a, b) => TORD(a) - TORD(b)), nm = ok.filter((c) => m(c.name));
    const ch = D.gamedata.champions.filter((c) => m(champName(c.key), c.en)), one = ch.length && ch.length <= 3 ? ch.map((c) => c.key) : [];
    const has = one.length ? ok.filter((c) => !nm.includes(c) && c.tier && champsOnly(c.boards?.["lv" + mainLevel(c)]?.units).some((u) => one.includes(u.key))) : [];
    add("陣容", [...nm.map((c) => ({ ic: icon("champion", compIcon(c), "sm"), t: c.name, s: c.tier ? c.tier + " 級" : "", href: "#" + slug(c.id) })), ...has.map((c) => ({ ic: icon("champion", compIcon(c), "sm"), t: c.name, s: `${c.tier} 級・盤上有${one.map(champName).filter((x) => champsOnly(c.boards["lv" + mainLevel(c)].units).some((u) => champName(u.key) === x)).join("、")}`, href: "#" + slug(c.id) }))], 8);
    add("棋子", ch.map((c) => ({ ic: icon("champion", c.key, "sm"), t: champName(c.key), s: `${c.cost} 費`, go: wk(() => { WK.tab = "units"; WK.uopen = c.key; WK.uq = ""; }) })));
    const wn = WK.d || {};
    add("羈絆", D.gamedata.traits.filter((x) => m(traitName(x.key), x.en)).map((x) => ({ t: traitName(x.key), s: "看效果", go: wk(() => { WK.tab = "traits"; WK.topen = x.key; }) })));
    if (S19) add("拿到轉職玩什麼", (D.gamedata.emblems || []).filter((e) => (() => { const w = t.replace(/(轉職?|徽章)$/, "") || t; return traitName(e.trait).toLowerCase().includes(w) || embName(e.trait).toLowerCase().includes(w) || t === "轉職" || t === "徽章"; })()).map((e) => ({ ic: icon("item", e.key, "sm"), t: `拿到${embName(e.trait)}玩什麼`, s: "哪幾套戴得上、要換誰", href: "#emblem-" + e.trait })), 4);
    add("裝備、神器", [...new Map((wn.groups || []).flatMap((g) => g.items).filter((x) => m(itemName(x.key))).map((x) => [x.key, x])).values()].map((x) => ({ ic: icon("item", x.key, "sm"), t: itemName(x.key), s: "怎麼合、給誰", go: wk(() => { WK.tab = "items"; WK.sel = []; WK.q = itemName(x.key); WK.open = x.key; }) })));
    add("增幅", (wn.augments || []).filter((x) => m(x.name)).map((x) => ({ t: x.name, s: "看效果", go: wk(() => { WK.tab = "augs"; WK.tier = "all"; WK.aq = x.name; }) })));
    add("小知識", tips19().filter((x) => m(x.t, x.b)).map((x) => ({ t: x.t, s: x.b, href: "#tips" })), 5);
    add("快報文章", (NW.d?.articles || []).filter((a) => m(a.title, a.dek)).map((a) => ({ t: a.title, s: a.dek, href: nwHref(a) })), 5);
    add("頁面和工具", [...document.querySelectorAll(".nav-scroll a, .nav-in ul a")].filter((a, i, l) => l.findIndex((b) => b.getAttribute("href") === a.getAttribute("href")) === i && m(a.textContent)).map((a) => ({ t: a.textContent, s: "", href: a.getAttribute("href"), ext: a.target === "_blank" })));
    return G;
  }
  function openFind() {
    track("find", "open"); loadWiki().then(() => draw?.()).catch(() => {}); loadNews().then(() => draw?.()).catch(() => {});
    if (!FIND) {
      const inp = h("input", { type: "search", autocomplete: "off", placeholder: "找陣容、棋子、裝備、增幅、小知識…", "aria-label": "搜尋整個網站" }), out = h("div", { class: "fd-out", "aria-live": "polite" });
      const dl = h("dialog", { class: "fd", "aria-label": "搜尋" }, h("div", { class: "fd-in" }, inp, h("button", { type: "button", class: "btn ghost", onclick: () => dl.close() }, "關閉")), out);
      dl.addEventListener("click", (e) => { if (e.target === dl) dl.close(); });
      FIND = { dl, inp, draw: () => { const G = findRows(inp.value);
        out.replaceChildren(...(G.length ? G.map(([n, xs, all]) => h("section", null, h("h3", null, n, all > xs.length ? h("small", null, `　前 ${xs.length} 個，共 ${all} 個`) : null), xs.map((x) => h(x.go ? "button" : "a", { class: "fd-r", ...(x.go ? { type: "button" } : { href: x.href, ...(x.ext ? { target: "_blank", rel: "noopener" } : {}) }), onclick: () => { dl.close(); track("find", n); x.go?.(); } }, x.ic || h("span", { class: "fd-n", "aria-hidden": "true" }), h("span", null, h("b", null, x.t), x.s ? h("small", null, x.s) : null)))))
          : [h("p", { class: "muted" }, inp.value.trim() ? "找不到，換個字試試（要用台服名稱）。" : "例：剎雅、離子、無盡之刃、解鎖、合作")])); } };
      inp.addEventListener("input", (e) => { if (!e.isComposing) FIND.draw(); }); inp.addEventListener("compositionend", () => FIND.draw());
      inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.isComposing) out.querySelector(".fd-r")?.click(); });
      document.body.append(dl);
    }
    const draw = FIND.draw; FIND.inp.value = ""; FIND.draw(); FIND.dl.showModal(); FIND.inp.focus();
  }
  document.addEventListener("keydown", (e) => { if (S19 && e.key === "/" && !e.ctrlKey && !e.metaKey && !e.target.closest?.("input, textarea, select, [contenteditable], dialog")) { e.preventDefault(); openFind(); } });
  function guideHub() {
    if (!S19 || $("#gh") || !$("#version")) return;
    const ix = h("div", { class: "gh-ix", role: "group", "aria-label": "版本攻略的項目" }, GH.map(([k, t, s]) => h("button", { type: "button", "data-k": k, onclick: () => { history.replaceState(null, "", location.pathname + location.search + "#" + k); ghPick(k, $("#gh").getBoundingClientRect().top < 0); track("gh", k); } }, h("b", null, t), h("small", null, s))));
    const body = h("div", { class: "gh-body" });
    const out = h("div", { class: "gh-out" }, h("span", null, "更多"), S19GUIDE ? h("a", { href: sitePath("s19/"), ...extAttrs("s19/") }, "S19 攻略文章") : null, h("a", { href: sitePath("guide/"), ...extAttrs("guide/") }, "機制與攻略"), h("a", { href: sitePath("guide/#pbe"), ...extAttrs("guide/#pbe") }, "測試服改動"));
    const box = h("section", { class: "block gh", id: "gh" }, h("h2", null, "版本攻略"), h("div", { class: "gh-lay" }, h("div", { class: "gh-side" }, ix, out), body));
    $("#tierlist").after(box);
    for (const [k] of GH) { const s = document.getElementById(k); if (s) body.append(s); }
    ghPick(ghCur);
  }

  function renderVersion() {
    const v = D.versionSummary, box = $("#version-body"); box.textContent = "";
    if (v.status !== "ready") {
      box.append(h("div", { class: "notice" }, h("b", null, "還不下版本結論"), h("p", { class: "small", style: "margin:4px 0 0" }, v.pendingText)));
    } else if (v.path?.steps?.length) {
      box.append(renderPath(v.path));
    } else {
      box.append(h("div", { class: "card stack" }, h("p", null, tx("version:conclusion", v.conclusion)), v.priority ? h("ol", { class: "list" }, v.priority.map((x, i) => h("li", null, tx(`version:priority.${i}`, x)))) : null));
    }
  }

  /* 從2-1選路線（站主 2026-11-05：「舊網址的這個部分你也要做出來，定陣容，這是新手會看最多的地方」）
     文字裡 **粗體**；每張卡的代表陣容由建置時依最新資料挑。區塊和導覽連結由這裡插入，不用改 index.html。 */
  function rich(key, text) {
    const t = tx(key, text);
    const parse = (s) => String(s).split(/\*\*(.+?)\*\*/).map((x, i) => (i % 2 ? h("strong", null, x) : x));
    if (t == null || typeof t === "string") return t == null ? t : parse(t);
    t.replaceChildren(...parse(t.textContent).map((x) => (typeof x === "string" ? document.createTextNode(x) : x)));
    return t;
  }
  function routeComp(id) {
    const c = D.comps.find((x) => x.id === id);
    if (!c) return null;
    const keys = [...new Set((c.core || [c.carrier]).filter(Boolean))].slice(0, 2);
    return h("a", { class: "rcomp", href: "#" + slug(id), onclick: () => track("route", id) },
      h("span", { class: "picons" }, keys.map((k, j) => icon("champion", k, j ? "xs" : "sm"))),
      h("span", { class: "nm" }, c.name),
      c.tier ? h("span", { class: "tag tier" }, c.tier + " 級") : c.status !== "ready" ? h("span", { class: "tag" }, "研究中") : null,
      c.lane === "conditional" ? h("span", { class: "tag" }, "條件") : null);
  }
  // 站主 2026-11-05 20:17：「定陣路線做的很難懂…易讀性更高」→ 路線圖（一到五費 × 遊戲階段）＋選一條看逐步說明
  let ROUTE_SEL = 4;  // 預設八等四費：普通局最常走的一條
  const KIND_TXT = { keep: "先留著", decide: "定下來", do: "照計畫做" };
  const mark = (kind) => h("span", { class: "mk mk-" + kind, "aria-hidden": "true" });
  function routeMap(r) {
    const cols = r.cols || [];
    const grid = h("div", { class: "rmap", role: "tablist", "aria-label": "選一條路線看怎麼打", style: `--ncol:${cols.length}` },
      h("div", { class: "rm-head", "aria-hidden": "true" }, h("span", { class: "rm-corner" }, "階段"), cols.map((c) => h("span", { class: "rm-col" }, c))));
    for (const x of r.routes) {
      const at = cols.map((c) => { const ks = x.steps.filter((st) => (st.cols || []).includes(c)).map((st) => st.kind); return ks.includes("decide") ? "decide" : ks.includes("keep") ? "keep" : ks.includes("do") ? "do" : null; });
      const on = at.map((k, i) => (k ? i : -1)).filter((i) => i >= 0), lo = Math.min(...on), hi = Math.max(...on);
      const said = x.steps.filter((st) => (st.cols || []).length).map((st) => `${st.at} ${KIND_TXT[st.kind]}`).join("、");
      grid.append(h("button", { type: "button", role: "tab", class: "rm-row", "aria-selected": x.cost === ROUTE_SEL ? "true" : "false", "aria-controls": "route-panel",
        "aria-label": `${x.tag}：${x.goal}。${said}`, style: `--cc:var(--c${x.cost})`,
        onclick: () => { ROUTE_SEL = x.cost; track("route_tab", x.cost); renderLearnView(); document.getElementById("route-panel")?.focus({ preventScroll: true }); } },
        h("span", { class: "rm-lab" }, h("b", null, x.tag.replace("核心", "")), h("span", null, tx(`route:c${x.cost}.goal`, x.goal))),
        at.map((k, i) => h("span", { class: "rm-cell" + (i >= lo && i <= hi ? " on" : "") + (i === lo ? " first" : "") + (i === hi ? " last" : "") }, k ? mark(k) : null))));
    }
    const lg = r.legend || {};
    return [grid, h("p", { class: "rm-legend xs" }, ["keep", "decide", "do"].map((k) => h("span", null, mark(k), lg[k] || KIND_TXT[k])), h("span", { class: "rm-hint" }, "點一列看這條怎麼打"))];
  }
  function routePanel(r) {
    const x = r.routes.find((y) => y.cost === ROUTE_SEL) || r.routes[0];
    return h("div", { class: "rpanel", id: "route-panel", role: "tabpanel", tabindex: "-1", style: `--cc:var(--c${x.cost})`, "aria-label": `${x.tag}怎麼打` },
      h("div", { class: "rp-head" },
        h("div", null, h("span", { class: "rp-tag" }, x.tag), h("h3", null, tx(`route:c${x.cost}.goal`, x.goal)), h("p", { class: "rp-sub small" }, tx(`route:c${x.cost}.title`, x.title))),
        x.comps?.length ? h("div", { class: "rcomps" }, h("span", { class: "rc-h" }, "代表陣容"), x.comps.map(routeComp)) : null),
      h("ol", { class: "rsteps" }, x.steps.map((st, j) => h("li", { class: "rstep k-" + st.kind },
        h("span", { class: "rs-at" }, mark(st.kind), h("span", null, st.at)),
        h("div", { class: "rs-body" },
          h("p", { class: "rs-title" }, h("b", null, tx(`route:c${x.cost}.s${j}.title`, st.title)), h("span", { class: "rs-kind" }, KIND_TXT[st.kind])),
          h("p", { class: "rs-rule" }, rich(`route:c${x.cost}.s${j}.rule`, st.rule)),
          st.detail ? h("p", { class: "rs-detail" }, rich(`route:c${x.cost}.s${j}.detail`, st.detail)) : null)))));
  }
  function renderRoute() {
    document.querySelector('.nav a[href="#updates-sec"]')?.parentElement?.remove();  // 站主 2026-11-05：「本次更新不要顯示在最上面的索引」
    $("#nav-route")?.remove();
    renderLearnHub();
    renderLearnView();
  }
  /* 站主 2026-11-16：定陣路線歸進新手教學（#learn-route；舊網址 #route-sec 轉過來）。畫在 #learnv 裡 */
  const routeOk = () => !!D.routeGuide?.routes?.length;
  const S19FULL = () => S19 && D.versionSummary?.status === "ready";  // S19 有高手資料了：首頁各區照 S18 開
  const learnBack = () => h("a", { class: "back btn ghost", href: "#learn" }, "← 回新手教學");
  function drawRouteView(v) {
    const r = D.routeGuide;
    if (!routeOk()) {
      v.replaceChildren(learnBack(), h("h2", null, "定陣路線"), h("p", { class: "rlead" }, "S19 上線後補。S19 的定陣路線等正式上線、高手資料夠了再做。"));
      return;
    }
    if (!r.routes.some((x) => x.cost === ROUTE_SEL)) ROUTE_SEL = r.routes[0].cost;
    v.replaceChildren(...[
      learnBack(),
      h("h2", null, tx("route:title", r.title)),
      r.stale ? h("p", { class: "notice small" }, `這是 ${r.patch} 的定陣建議；新版本的高手資料足夠後會重新研究。`) : null,
      r.note ? h("p", { class: "small muted" }, r.note) : null,
      h("p", { class: "rlead" }, rich("route:lead", r.lead)),
      h("div", { class: "ropen" }, h("h3", null, tx("route:openingTitle", r.openingTitle || "2-1 先看裝備")),
        h("div", { class: "ro-grid" }, (r.opening || []).map((o, i) => h("div", { class: "ro-item ro-" + i },
          h("p", { class: "ro-if" }, tx(`route:open${i}.title`, o.title)), h("p", null, rich(`route:open${i}.text`, o.text)))))),
      h("h3", { class: "rmap-title" }, "一到五費，什麼時候定下來"),
      ...routeMap(r),
      routePanel(r),
      r.count ? h("aside", { class: "rcount small" }, h("b", null, tx("route:countTitle", r.countTitle || "怎麼數張數")), " ", rich("route:count", r.count)) : null,
    ].filter(Boolean));
  }

  /* ---------- 新手教學（站主 2026-11-16：邊玩邊學、決策實驗室、定陣路線、新手認卡歸在一起）----------
     實驗室題庫直接內嵌在這個常數（預覽站檔案數已滿，不另開資料檔）。有 confirm 欄位的題目是站主還沒確認觀點的：
     站主模式看得到並標「待確認」，一般讀者先不顯示；拿掉 confirm 就會出現。 */
  const LAB = {"version":"lab-s19-19.2b","labels":{"ok":"推薦","dep":"看情況","bad":"不建議","pick":"巧克力會這樣選","flip":"什麼時候改口"},"cats":{"eco":"經濟","roll":"D 牌","level":"上人口","scout":"看場","item":"裝備"},"scenarios":[{"id":"open-streak","cat":"eco","title":"開局要拚連勝還是擺連敗？","sub":"2-1 就要決定，不要打到一半才想。","stats":{"stage":"2-1","level":4,"gold":10,"hp":100},"facts":["剛打完第一階段的野怪，手上就下面這些牌。","商店有一張可以湊對子的牌。","同場八個人，還看不出誰強誰弱。"],"question":"第二階段這幾場，你打算怎麼打？","varName":"你開局拿到的牌","vars":[{"label":"慨影、賽特二星＋一件正義手套"},{"label":"全部一星、散件很散"}],"plans":[{"id":"win","label":"有對子就買，場上放滿，拚連勝"},{"id":"lose","label":"不升等、不買貴的，能贏就贏，輸了就存錢"},{"id":"none","label":"不特別想，有什麼放什麼"}],"grid":{"win":[{"g":"ok","why":"開局牌強就是該贏。連勝有錢拿、又不扣血，是最賺的開法。","flip":"連勝斷了、場上又沒升級，就不要再硬花錢追。"},{"g":"bad","why":"牌爛還硬買，錢花了還是輸，連勝沒拿到，利息也沒了。","flip":"商店連續來對子，一下子變強，才改拚贏。"}],"lose":[{"g":"bad","why":"明明是連勝的牌卻不花錢，連勝容易斷，白白扣血。","flip":"幾乎沒有。除非你玩的陣容本來就是靠連敗拿東西。"},{"g":"ok","why":"牌爛就不要硬花錢。不用故意把場擺空，只是不升等、不買貴的，輸了有連敗金，存下來的錢之後一次用。","flip":"輸到第四場，才乾脆連敗到底。血掉太快就提早收手，不要只剩 70 血就進第三階段。"}],"none":[{"g":"dep","why":"牌強的時候亂放大概也會贏，但少買一張對子可能就斷連勝。","flip":"想穩穩連勝，就認真把人口放滿、位置排好。"},{"g":"bad","why":"最容易變成贏一場輸一場。連勝連敗的錢都沒有，血照扣。","flip":"沒有。牌爛的時候一定要先選一邊。"}]},"pick":["win","lose"],"follow":{"q":"你已經連敗四場，下一場的對手剛好是全場最弱的，放滿可能會贏。你怎麼做？","opts":[{"label":"繼續放少，維持連敗","good":true,"fb":"都輸四場了，再輸下去連敗金只會更多。這時候贏一場，前面的血就白扣了。除非血已經危險，不然先不要斷。"},{"label":"放滿拚這一場","good":false,"fb":"贏了連敗就斷了，下一場又輸，就變成最窮的輸輸贏贏。要贏就要有把握接下來能一直贏。"}]},"takeaway":"2-1 先看牌：強就拚連勝，爛就省錢。不用為了連敗故意擺爛場，連輸四場了才輸到底。","cast":[[{"t":"場上","u":[["Kayn",2],["Sett",2],["Katarina",1],["Lillia",1]]},{"t":"裝備","i":["HandOfJustice"]},{"t":"商店對子","u":[["Katarina",1]]}],[{"t":"場上","u":[["Yunara",1],["Taric",1],["Neeko",1],["Sett",1]]},{"t":"散件","i":["TearOfTheGoddess","ChainVest"]},{"t":"商店對子","u":[["Taric",1]]}]]},{"id":"interest-edge","cat":"eco","title":"買了會掉利息，買不買？","sub":"身上 21 金，商店有你想要的牌。","stats":{"stage":"2-3","level":4,"gold":21,"hp":92},"facts":["那張牌 2 金。買了剩 19，這回合利息少 1 金。","板凳上有一張完全用不到的一費牌：法洛士。","這回合打的是玩家，不是野怪。"],"question":"這張 2 金的牌，你怎麼處理？","varName":"那張牌是什麼","vars":[{"label":"第三隻納瑟斯，買了直接合二星"},{"label":"第一隻路西恩，之後可能用得到"}],"plans":[{"id":"buy","label":"直接買，掉到 19 沒差"},{"id":"skip","label":"不買，守住 20"},{"id":"swap","label":"先賣板凳的法洛士，再買"}],"grid":{"buy":[{"g":"dep","why":"二星就是戰力，1 金利息換一隻二星划算。但你明明可以不掉利息的。","flip":"板凳沒有東西可以賣的時候，這就是對的。"},{"g":"bad","why":"為了一張還沒用的牌掉利息，而且它還佔板凳。","flip":"那張是你這場一定會用、同場又有人在搶的牌，才值得。"}],"skip":[{"g":"bad","why":"二星放在面前不買，為了 1 金利息少一隻二星，省小錢輸大的。","flip":"幾乎沒有。就算這回合不想贏，二星也是先買起來放板凳。"},{"g":"ok","why":"第一張而已，不急。利息先拿，之後有對子再說。","flip":"這張確定在你要玩的陣容裡、同場又有人在搶，就先賣法洛士再買。"}],"swap":[{"g":"ok","why":"賣法洛士拿回 1 金，買完剛好 20。納瑟斯二星有了，利息也沒掉。","flip":"板凳那張其實之後用得到，就不要賣。"},{"g":"dep","why":"利息保住了，但你是拿一張沒用的換另一張還沒用的，板凳還是塞著。","flip":"新的這張確定在你的陣容裡，才換。"}]},"pick":["swap","skip"],"follow":{"q":"你現在 48 金，商店出了一張能湊二星的牌，3 金。買了剩 45。","opts":[{"label":"買。差 2 金而已，下回合就補回來","good":true,"fb":"二星優先。48 買完 45，利息從 4 變 4，根本沒掉。要看的是「有沒有跨過整十」，不是有沒有 50。"},{"label":"不買，等存到 50 再說","good":false,"fb":"45 跟 48 的利息一樣是 4 金。你沒有少拿任何東西，卻少了一隻二星。"}]},"takeaway":"看的是整十那條線。沒跨線就放心買，會跨線先看板凳有沒有東西可以賣。","cast":[[{"t":"場上","u":[["Lillia",2],["Kennen",1],["Jax",1],["Ziggs",1]]},{"t":"板凳","u":[["Nasus",1],["Nasus",1],["Varus",1]]},{"t":"商店","u":[["Nasus",1]]}],[{"t":"場上","u":[["Lillia",2],["Kennen",1],["Jax",1],["Ziggs",1]]},{"t":"板凳","u":[["Varus",1]]},{"t":"商店","u":[["Lucian",1]]}]]},{"id":"carousel","cat":"item","title":"選秀要拿什麼？","sub":"轉盤上的東西很多，你只能拿一個。","stats":{"stage":"2-4","level":5,"gold":24,"hp":78},"facts":["你在玩達瑞文凱莎，手上有巨型魔棒，差一個反曲弓就能合出凱莎的鬼索。","轉盤上有一隻你有對子的古拉格斯，但牠帶的散件你用不到。","也有一隻帶反曲弓的雷尼克頓，那隻牌你用不到。"],"question":"輪到你的時候，你走向哪一個？","varName":"你選的順位","vars":[{"label":"血最少，第一個選"},{"label":"連勝中，最後才選"}],"plans":[{"id":"comp","label":"拿帶反曲弓的那隻（要的是裝備）"},{"id":"unit","label":"拿有對子的那隻（要的是二星）"},{"id":"any","label":"拿費用最高的那隻"}],"grid":{"comp":[{"g":"ok","why":"先選就是讓你拿最缺的散件。裝備整場都跟著你，牌之後商店還會來。","flip":"你缺的散件轉盤上有好幾個，那可以考慮先拿別的。"},{"g":"dep","why":"最後選，反曲弓八成被拿走了。要先想好第二、第三順位要什麼。","flip":"走過去發現還在，當然直接拿。"}],"unit":[{"g":"bad","why":"一費二費的對子商店自己會來。拿第一順位去換一張便宜牌，太虧。","flip":"那隻是四費以上、又是你的主C，才值得。"},{"g":"dep","why":"要的散件沒了，拿對子湊二星也不差，至少馬上變強。","flip":"剩下的散件裡有任何一個你合得出有用的裝，還是先拿散件。"}],"any":[{"g":"bad","why":"費用高不代表你用得到。賣掉換的那幾金，比不上一個對的散件。","flip":"沒有。先選的時候不要這樣拿。"},{"g":"dep","why":"剩下的都用不到的時候，拿貴的賣錢是最後的辦法。","flip":"只要還有用得到的散件，就不要為了幾金放掉。"}]},"pick":["comp","comp"],"confirm":"最後順位、要的散件被拿走時，站主自己會優先拿「次要散件」還是「對子」？目前寫的是先看散件。","follow":{"q":"選秀開始前的那幾秒，你應該先做什麼？","opts":[{"label":"先看自己缺哪個散件，排好第一、第二順位","good":true,"fb":"轉盤一放人就開始搶了。進場前就要知道自己要走去哪，被拿走就換第二個。"},{"label":"等放人了再看哪個離我最近","good":false,"fb":"離你近的通常不是你要的。站在原地想的那兩秒，東西就被拿走了。"}]},"takeaway":"選秀看的是散件，不是牌。進場前先排好順位。","cast":[[{"t":"主C","u":[["Draven",1],["KaiSa",1]]},{"t":"手上散件","i":["NeedlesslyLargeRod"]},{"t":"板凳","u":[["Gragas",1],["Gragas",1]]},{"t":"轉盤","u":[["Gragas",1],["Renekton",1],["KSante",1]]}],[{"t":"主C","u":[["Draven",1],["KaiSa",1]]},{"t":"手上散件","i":["NeedlesslyLargeRod"]},{"t":"板凳","u":[["Gragas",1],["Gragas",1]]},{"t":"轉盤","u":[["Gragas",1],["Renekton",1],["KSante",1]]}]],"stv":[{"stage":"2-4","level":4,"hp":82},{"stage":"2-4","level":4,"hp":100}]},{"id":"slam","cat":"item","title":"散件要先合還是留著？","sub":"手上兩個散件，合得出一件能用的，但不是最想要的那件。","stats":{"stage":"2-2","level":4,"gold":14,"hp":96},"facts":["你有暴風之劍跟反曲弓，合得出巨人殺手，場上的尤娜拉用得上。","你最想要的是無盡之刃，還差一個沒看到的格鬥手套。","場上的牌普通，沒有特別強也沒有特別弱。"],"question":"這兩個散件，你怎麼處理？","varName":"你這幾回合的打算","vars":[{"label":"在拚連勝"},{"label":"已經連敗四場，這幾場確定要輸"}],"plans":[{"id":"slam","label":"現在就合巨人殺手，給尤娜拉"},{"id":"hold","label":"留著，等格鬥手套合無盡"},{"id":"tank","label":"不給輸出，想辦法做一件防裝給前排"}],"grid":{"slam":[{"g":"ok","why":"要連勝就要現在強。一件成裝在第二階段差很多，放在板凳上的散件是零戰力。","flip":"合出來的裝後期完全沒人能用，才考慮忍一下。"},{"g":"bad","why":"你這幾場本來就要輸，合了變強反而可能不小心贏一場，連敗就斷了。","flip":"決定要收手、開始贏的那一回合再合。"}],"hold":[{"g":"bad","why":"拚連勝還把戰力放板凳，等於少一件裝在打。等到的時候連勝可能早就斷了。","flip":"下一回合就是野怪或選秀、馬上能補到那個散件。"},{"g":"ok","why":"反正要輸，散件先留著，等確定玩什麼再合。","flip":"血掉到該收手了，就不要再等。"}],"tank":[{"g":"bad","why":"前排有裝也能幫你贏，但暴風之劍＋反曲弓做不出防裝。等防裝散件來，這幾場連勝就斷了。","flip":"手上是鎖子甲＋巨人腰帶就不一樣，直接合日炎斗篷給前排。"},{"g":"bad","why":"一樣是現在就想變強，連敗的時候不需要。何況這兩個散件也做不出防裝。","flip":"決定收手、開始贏的那一回合，手上有防裝散件再合。"}]},"pick":["slam","hold"],"follow":{"q":"已經打到第三階段了，你板凳上還有三個散件沒合。","opts":[{"label":"現在能合什麼就合什麼，先上場","good":true,"fb":"第三階段開始每一場扣血都很痛。板凳上放著三個散件，等於一件半的裝沒在用。"},{"label":"繼續等，要合就合最好的","good":false,"fb":"最好的裝合出來的時候如果你只剩 20 血，那也沒用了。能用的裝比完美的裝重要。"}]},"takeaway":"要贏的時候散件馬上合；要輸的時候才可以留。","cast":[[{"t":"場上","u":[["Yunara",2],["Ziggs",1],["Elise",1],["Sett",1]]},{"t":"手上散件","i":["BFSword","RecurveBow"]},{"t":"合得出","i":["GiantSlayer"]},{"t":"最想要","i":["InfinityEdge"]}],[{"t":"場上","u":[["Yunara",2],["Ziggs",1],["Elise",1],["Sett",1]]},{"t":"手上散件","i":["BFSword","RecurveBow"]},{"t":"合得出","i":["GiantSlayer"]},{"t":"最想要","i":["InfinityEdge"]}]],"stv":[{"stage":"2-2","hp":100},{"stage":"2-6","hp":76}]},{"id":"streak-break","cat":"eco","title":"連敗要擺到什麼時候？","sub":"你已經連敗四場，錢存得不錯。","stats":{"stage":"2-6","level":5,"gold":38,"hp":64},"facts":["你場上故意放得很弱，板凳其實有牌可以上。","連敗的錢每回合都在拿。","同場有人已經連勝四場，打你一次扣很多。"],"question":"這一回合，你要繼續輸還是開始贏？","varName":"現在打到哪了","vars":[{"label":"2-6，下一場是野怪"},{"label":"3-3，後面連三場都是玩家"}],"plans":[{"id":"keep","label":"繼續擺，保連敗"},{"id":"stop","label":"把牌放上去、該買的買，開始贏"},{"id":"half","label":"放一半，輸少一點就好"}],"grid":{"keep":[{"g":"ok","why":"第二階段最後一場，輸了再拿一次連敗錢，接著打野怪不扣血。這一場擺完最划算。","flip":"這場輸了血會掉到 70 以下，就不要再送了。"},{"g":"bad","why":"第三階段對面都有二星了，輸一場扣十幾滴。再擺三場，錢有了，血沒了。","flip":"你玩的是專門吃連敗的陣容，而且血還很多。"}],"stop":[{"g":"dep","why":"可以，但差這一場而已，多拿一次連敗錢再開始贏會更舒服。","flip":"血已經偏低、或這場對手很強會扣很多，就現在收。"},{"g":"ok","why":"第三階段是連敗該收手的時候。把存的錢花掉、上人口、開始贏，血才撐得到後面。","flip":"你花了錢還是打不贏任何人，那問題不是連敗，是要 D 牌補強。"}],"half":[{"g":"dep","why":"輸少一點、連敗照拿，這是高手的打法。但控制不好會不小心贏。","flip":"沒把握就不要玩這個，乾脆放少一點穩穩輸。"},{"g":"bad","why":"第三階段放一半就是照樣輸、照樣扣很多血，還沒有變強。","flip":"沒有。這時候要嘛全力贏，要嘛你有很明確的理由再撐一回合。"}]},"pick":["keep","stop"],"confirm":"連敗收手的時間點，巧克力平常教的是「3-1 就收」還是「看血量（例如 70 以下）」？目前寫的是第三階段開始收、輸了會低於 70 就提早收。","follow":{"q":"你決定收手開始贏了。存的 50 金怎麼用？","opts":[{"label":"先上人口、把人放滿，還打不贏再 D","good":true,"fb":"多一隻牌多一個羈絆，通常比 D 幾下穩。錢留在 50 附近利息繼續拿。"},{"label":"全部拿去 D，一次變強","good":false,"fb":"一次 D 光，之後每回合利息少 5 金，後面上人口會很慢。連敗存的錢是拿來用整場的。"}]},"takeaway":"連敗是拿血換錢。連輸四場了才輸到底，進第三階段就收。","cast":[[{"t":"場上","u":[["Lillia",1],["Yunara",1],["Neeko",1]]},{"t":"板凳","u":[["Kayn",2],["Sett",1],["Kennen",1]]}],[{"t":"場上","u":[["Lillia",1],["Yunara",1],["Neeko",1]]},{"t":"板凳","u":[["Kayn",2],["Sett",1],["Kennen",1]]}]],"stv":[{"stage":"2-6","level":4,"hp":78},{"stage":"3-3","level":5,"hp":60}]},{"id":"lv6-timing","cat":"level","title":"大家都上 6 了，我要跟嗎？","sub":"3-2，你 5 等，身上 46 金。","stats":{"stage":"3-2","level":5,"gold":46,"hp":80},"facts":["同場大部分的人這回合都升 6 了。","你場上 5 隻放滿，板凳有一隻可以上的牌。","5 升 6 要 20 經驗，花下去會掉一兩格利息。"],"question":"這回合的錢，你怎麼花？","varName":"你這場在玩什麼","vars":[{"label":"賭慨影三星（一費）"},{"label":"爵士阿璃，要找四費主C"}],"plans":[{"id":"up","label":"跟著上 6，多放一隻"},{"id":"slow","label":"留在 5 等，超過 50 的錢才拿去 D"},{"id":"allin","label":"留在 5 等，現在把錢 D 光"}],"grid":{"up":[{"g":"bad","why":"一費在 5 等有 45%，升 6 剩 30%。你要的慨影三星會越來越難追。","flip":"三星已經追到了，那就可以開始往上升。"},{"g":"ok","why":"正常陣容 3-2 上 6 是標準節奏。多一隻牌、多一個羈絆，才不會在第三階段一直輸。","flip":"你在連敗而且錢很少，可以晚一回合。"}],"slow":[{"g":"ok","why":"賭牌就是這樣打：守著 50 金，每回合把多出來的拿去 D。利息照拿，牌慢慢追。","flip":"血掉太快、或同場有人跟你搶同一隻，就要 D 兇一點。"},{"g":"bad","why":"你要的是四費的阿璃，5 等抽到四費只有 2%。留在 5 等 D 只是在買你不需要的低費牌。","flip":"沒有。玩四費陣容不要在 5 等 D。"}],"allin":[{"g":"dep","why":"差兩三張就三星、或血快沒了，可以一次 D 下去。不然把錢 D 光，後面就沒利息了。","flip":"還差很多張的時候，慢慢 D 才對。"},{"g":"bad","why":"在抽不到主C 的等級把錢花光，之後連人口都上不去。這是最傷的一種。","flip":"沒有。"}]},"pick":["slow","up"],"confirm":"站上寫賭一費留 5 等、賭二費 6 等、賭三費 7 等，這題照這個寫。賭牌「守 50 慢 D」還是「3-1／3-2 直接 D 一波」，站主的教法是哪一種？","follow":{"q":"你玩正常陣容，上了 6 等、放了第六隻，身上剩 22 金。接下來？","opts":[{"label":"不 D，開始存錢，準備下一次上人口","good":true,"fb":"6 等只是過渡。錢存回 50，到第四階段上 7、上 8 才是 D 主C 的時候。"},{"label":"順便 D 幾下看看有沒有好牌","good":false,"fb":"「順便 D」最花錢。6 等抽到四費只有 5%，你 D 掉的是之後上 8 的錢。"}]},"takeaway":"要不要跟著升，看你在找幾費的牌。賭低費留低等，玩高費就跟上。","cast":[[{"t":"場上","u":[["Kayn",2],["Sett",2],["Katarina",2],["KSante",1],["Ezreal",1]]},{"t":"板凳","u":[["Kayn",1],["Kayn",1],["Karthus",1]]}],[{"t":"場上","u":[["Galio",1],["Lucian",2],["Illaoi",2],["KSante",1],["Swain",1]]},{"t":"板凳","u":[["Bard",1]]},{"t":"要找","u":[["Ahri",1],["Mel",1]]}]]},{"id":"bleed-out","cat":"roll","title":"一直輸，現在 D 還是再撐一下？","sub":"場上都一星，每場扣十滴以上。","stats":{"stage":"3-5","level":6,"gold":52,"hp":46},"facts":["你已經連輸好幾場，不是故意的，是真的打不贏。","有兩組對子：加里歐、路西恩（場上、板凳各一張）。","你原本的計畫是存到 4-1 升 7 再 D（6 升 7 要 36 經驗）。"],"question":"這 52 金，現在怎麼用？","varName":"現在是哪一回合","vars":[{"label":"3-5，後面還有一場玩家才到野怪"},{"label":"3-7，這一場打的就是野怪"}],"plans":[{"id":"roll","label":"現在 D 一波，D 到剩 30 左右"},{"id":"wait","label":"一毛不花，照原計畫撐到 4-1"},{"id":"lvl","label":"先升 7 放人口，不 D"}],"grid":{"roll":[{"g":"ok","why":"後面還要被打兩場，照現在這樣會再掉二三十滴。先把對子 D 成二星止血，剩 30 還有利息。","flip":"板凳沒有對子的話，D 的效率很差，改成上人口。"},{"g":"bad","why":"這回合打野怪不扣血。同樣的錢留到下回合升 7 再 D，好抽很多。","flip":"你連野怪都打不過會漏掉裝備，才需要先補一下。"}],"wait":[{"g":"bad","why":"46 血再輸兩場就剩二十幾。存到 4-1 是有錢了，但你只剩一次失誤的空間。","flip":"下一場的對手很弱、你有機會贏，才可以賭。"},{"g":"ok","why":"野怪回合不用戰力。錢留著拿利息，下一回合 4-1 升 7 再一次 D，最划算。","flip":"沒有，這回合就是該忍。"}],"lvl":[{"g":"dep","why":"多一隻牌有幫助，但你的問題是全場一星。光加人口，還是打不贏二星的場。","flip":"板凳剛好有一隻二星可以直接上，那升等就很值。"},{"g":"dep","why":"野怪前先升也可以，差別不大，只是少拿一回合利息。","flip":"經驗差一點點就升、不會掉利息線，就先升。"}]},"pick":["roll","wait"],"follow":{"q":"你 D 到剩 30 金，中了兩隻二星，場上好多了。商店裡還有一張對子的牌。","opts":[{"label":"買下那張，然後停手","good":true,"fb":"對子的牌幾金而已，買。但 D 就到這裡，目標是止血不是成型。剩下的錢存回去，4-1 還要升等。"},{"label":"手感正好，繼續 D 到三組都二星","good":false,"fb":"沒有「手感」這種事。你設的停損是 30，到了就停。再 D 下去 4-1 升不了等，會輸得更久。"}]},"takeaway":"扣血的回合前才花錢。打野怪的回合不要 D。","cast":[[{"t":"場上","u":[["Galio",1],["KSante",1],["Lucian",1],["Illaoi",1],["Swain",1],["Bard",1]]},{"t":"板凳","u":[["Galio",1],["Lucian",1]]}],[{"t":"場上","u":[["Galio",1],["KSante",1],["Lucian",1],["Illaoi",1],["Swain",1],["Bard",1]]},{"t":"板凳","u":[["Galio",1],["Lucian",1]]}]],"stv":[{"stage":"3-5"},{"stage":"3-7"}]},{"id":"contested","cat":"scout","title":"有人跟我玩一樣的","sub":"按一圈看場，發現有兩家跟你一樣在追艾希。","stats":{"stage":"3-1","level":5,"gold":34,"hp":84},"facts":["你在玩艾希露璐，要追艾希三星，已經做了死神之刃、無盡之刃。","古典燼沒人在玩，燼吃的裝跟艾希一樣。","現在才第三階段，還來得及換。"],"question":"這套你還要繼續玩嗎？","varName":"誰比較快","vars":[{"label":"你艾希二星了，他們還是一星"},{"label":"他們二星了，你只有一對"}],"plans":[{"id":"stay","label":"不管，照原本的玩"},{"id":"move","label":"換去古典燼，裝備照用"},{"id":"rush","label":"提早 D，搶在他們前面把牌拿完"}],"grid":{"stay":[{"g":"ok","why":"你領先，該換的是他們。二費每隻 25 張，追三星要 9 張，只夠兩家追到，最慢的那家會落空。","flip":"另外兩家也追上二星、還都不換，牌會越來越難抽，就要重新算。"},{"g":"bad","why":"三家追同一隻、你又最慢。25 張不夠三家分，落空的就是你。硬玩通常是三家一起掉到後面。","flip":"他們其中一家很快會被淘汰或自己換掉，才有機會。"}],"move":[{"g":"dep","why":"你領先還先讓，有點可惜。古典燼也能玩，但燼是四費，要等 8 等才好找。","flip":"看到對手也 D 出二星、開始追上你，就換。"},{"g":"ok","why":"死神之刃、無盡之刃直接給燼用，牌又沒人搶。越早換損失越小，這就是看場的目的。","flip":"血已經很低、撐不到 8 等找燼，就要另外找一套更快成型的。"}],"rush":[{"g":"dep","why":"趁領先多拿幾張，讓他們更難追，有用。但提早 D 會傷經濟。","flip":"他們自己換掉不搶了，就照節奏慢慢 D。"},{"g":"bad","why":"你落後還去跟領先的人搶，D 出來的機率比他們低，錢花了牌還是他們的。","flip":"沒有。落後就不要搶。"}]},"pick":["stay","move"],"follow":{"q":"你平常什麼時候看別人的場？","opts":[{"label":"每個階段開始、還有準備 D 牌之前，都按一圈","good":true,"fb":"D 之前看一圈最重要：你要找的牌被拿走幾張、有沒有人跟你同一套，D 之前就要知道。"},{"label":"輸了才去看是輸給誰","good":false,"fb":"那時候錢已經花了。看場是花錢之前做的事，不是輸了之後。"}]},"takeaway":"同一套誰快誰玩。你慢就換，越早換越便宜。","cast":[[{"t":"你","u":[["Ashe",2],["Lulu",1],["Annie",1]]},{"t":"另外兩家","u":[["Ashe",1],["Ashe",1]]},{"t":"你的裝","i":["Deathblade","InfinityEdge"]},{"t":"沒人玩","u":[["Jhin",1],["Thresh",1]]}],[{"t":"你","u":[["Ashe",1],["Ashe",1],["Lulu",1],["Annie",1]]},{"t":"另外兩家","u":[["Ashe",2],["Ashe",2]]},{"t":"你的裝","i":["Deathblade","InfinityEdge"]},{"t":"沒人玩","u":[["Jhin",1],["Thresh",1]]}]]},{"id":"rolldown-stop","cat":"roll","title":"D 到剩 30，要不要停？","sub":"4-2 升 8，一口氣 D 了二十幾金。","stats":{"stage":"4-2","level":8,"gold":30,"hp":58},"facts":["你玩古典燼，升 8 之後開始 D，現在剩 30 金。","同場有三家已經成型。","下一場打玩家。"],"question":"剩下的 30 金，繼續 D 還是停？","varName":"D 到現在的結果","vars":[{"label":"燼二星、瑟雷西二星都到手了"},{"label":"燼跟瑟雷西都還是一星"}],"plans":[{"id":"stop","label":"停手，開始存回 50"},{"id":"zero","label":"繼續 D，D 到沒錢為止"},{"id":"ten","label":"再 D 10 金，沒中就停"}],"grid":{"stop":[{"g":"ok","why":"主C、主坦二星就是能打了。剩下的慢慢補，錢存回去準備升 9 或之後再補一波。","flip":"血已經很低、下一場輸了會出事，可以再補一點前排。"},{"g":"bad","why":"4-2 只剩 58 血，主C、主坦還一星，停下來就是連輸。這時候每回合都要擺得出最強的場。","flip":"血還有 80 以上，才有本錢停下來存兩回合再 D。"}],"zero":[{"g":"bad","why":"該有的都有了還 D，是在把名次往下丟。沒錢就沒利息，也升不了 9。","flip":"你只剩十幾滴血、這場輸了就出局，才 all in。"},{"g":"dep","why":"場上沒起來又停手，等於白 D。但 D 到 0 還沒中，這場就結束了。先看血夠不夠你分兩次 D。","flip":"血低於 60 又沒有對子，再一次 D 完前先想好哪幾隻可以先頂著打。"}],"ten":[{"g":"dep","why":"差一隻就更完整的話可以，但已經能打了，這 10 金比較像手癢。","flip":"商店剛好卡著一組對子，補得到就值得。"},{"g":"ok","why":"給自己最後一個額度，中了最好，沒中就把手上最強的牌放滿先打。比 D 到 0 安全。","flip":"D 完這 10 金還是什麼都沒有、血又低，就只能繼續。"}]},"pick":["stop","ten"],"confirm":"沒中的時候站主會選「再 D 10 金就停」還是「血 58 直接 D 到底」？這題兩種教法都有人講。","follow":{"q":"升 8 準備 D 之前，你應該先想好什麼？","opts":[{"label":"我要找哪兩三隻、D 到剩多少停","good":true,"fb":"有目標才知道什麼時候算「中了」。有停損才不會回神發現錢是 0。"},{"label":"先 D 再說，看來什麼玩什麼","good":false,"fb":"來什麼玩什麼聽起來很靈活，實際上是每張都想買、每張都只有一星。"}]},"takeaway":"D 牌的目標是「能打」，不是「完美」。主C 主坦二星就先停。","cast":[[{"t":"場上","u":[["Jhin",2],["Thresh",2],["Galio",2],["Lucian",2],["Nasus",2],["RenataGlasc",2],["KSante",1],["Mel",1]]}],[{"t":"場上","u":[["Jhin",1],["Thresh",1],["Galio",2],["Lucian",2],["Nasus",2],["RenataGlasc",2],["KSante",1],["Mel",1]]}]]},{"id":"roll7-or-8","cat":"level","title":"7 等先 D 還是存到 8？","sub":"4-1，你 7 等，50 金。","stats":{"stage":"4-1","level":7,"gold":50,"hp":62},"facts":["你玩爵士阿璃，還沒抽到阿璃。四費的機率 7 等 10%，8 等 30%。","7 升 8 要 60 經驗，你已經有 20，還要花 40 金。","同場有人這回合已經升 8 在 D 了。"],"question":"這 50 金，現在的計畫是？","varName":"你場上現在的強度","vars":[{"label":"大部分二星，最近輸贏各半、輸也扣不多"},{"label":"一堆一星，每場都輸十滴以上"}],"plans":[{"id":"save8","label":"不動，存到 4-2／4-5 升 8 再 D"},{"id":"roll7","label":"7 等現在 D 一波，D 到 20～30"},{"id":"lv8now","label":"現在硬升 8，剩多少 D 多少"}],"grid":{"save8":[{"g":"ok","why":"場上撐得住就不要急。8 等抽到四費的機率是 7 等的三倍，同樣的錢中阿璃的機會高很多。","flip":"4-2 血掉到 60 以下就不要再存，當回合升 8 把場擺到最強。"},{"g":"bad","why":"每場掉十幾滴，存兩回合就是少三十滴。等你升 8，只剩三十滴上下在 D。","flip":"接下來剛好是野怪回合，可以多撐一場。"}],"roll7":[{"g":"bad","why":"你不缺戰力，卻在機率比較差的等級把錢花掉。之後升 8 會比別人慢一大截。","flip":"你的主C 其實是三費，那 7 等有 43%，就是該 D 的等級。"},{"g":"ok","why":"先在 7 等把二星補起來止血。主C 不一定要現在中，前排二星就能少扣很多。","flip":"板凳完全沒有對子，D 的效率太差，那不如直接升 8。"}],"lv8now":[{"g":"dep","why":"升了 8 只剩 10 金可以 D，多一隻人口而已。場上本來就穩的話，不差這一回合。","flip":"板凳有一隻很強的牌等著上場，那先升很值。"},{"g":"dep","why":"多一個人口有幫助，但只剩 10 金 D 不出什麼。沒中的話會卡在 8 等沒錢。","flip":"錢夠你升 8 之後還有 30 金以上可以 D，就選這個。"}]},"pick":["save8","roll7"],"follow":{"q":"你決定存到 8 等。結果下一場輸了，被扣 14 滴。","opts":[{"label":"看一下是輸給誰、接下來還會不會遇到，再決定要不要提早 D","good":true,"fb":"輸給全場最強的那家一次不算什麼。但如果是誰都打不贏，就不要再等了。"},{"label":"計畫就是計畫，照樣存到 8","good":false,"fb":"計畫是在「場上撐得住」的前提下定的。前提變了還不改，就是在硬撐。"}]},"takeaway":"撐得住就存到 8 再 D；撐不住就 7 等先止血。看的是你每場扣多少。","cast":[[{"t":"場上","u":[["Galio",2],["KSante",2],["Swain",2],["Lucian",2],["Illaoi",2],["Viego",1],["Mel",1]]},{"t":"要找","u":[["Ahri",1]]}],[{"t":"場上","u":[["Galio",1],["KSante",1],["Swain",1],["Lucian",1],["Illaoi",2],["Viego",1],["Mel",1]]},{"t":"板凳","u":[["Galio",1],["Swain",1]]},{"t":"要找","u":[["Ahri",1]]}]]},{"id":"scout-position","cat":"scout","title":"站位要針對誰？","sub":"開打前還有十秒，你看了一圈。","stats":{"stage":"5-1","level":8,"gold":20,"hp":40},"facts":["全場最強的那家玩兔牛，主C 歐羅拉放在後排角落。","他的洛克打起來在你的左邊，技能會傳送到 4 格內最遠的敵人身邊。","你的主C 燼現在站左下角，剛好在洛克那一側。"],"question":"這十秒你要怎麼調？","varName":"場上還剩幾個人","vars":[{"label":"剩 3 個人，下一場八成就是打他"},{"label":"還有 6 個人，不知道會打誰"}],"plans":[{"id":"target","label":"完全針對他：燼換到另一個角落，離洛克遠一點"},{"id":"safe","label":"排一個打誰都不太吃虧的位置"},{"id":"still","label":"不動，反正一直都站這一邊"}],"grid":{"target":[{"g":"ok","why":"只剩三個人，對手是誰幾乎確定。針對最強的那個排，贏他就是前二。","flip":"他最後一秒也換邊，你就要跟著再調。"},{"g":"dep","why":"六個人裡只有一個是他。為了他把位置排得很極端，打到別人反而吃虧。","flip":"你剛好很久沒打到他，這場遇到的機會高，就可以針對。"}],"safe":[{"g":"dep","why":"不會錯，但剩三個人了還排通用位，等於放棄一個明顯能拿的優勢。","flip":"另一家也很強、兩家的威脅方向相反，才排通用的。"},{"g":"ok","why":"不知道打誰的時候，主C 一樣站後排角落、前排主坦擋在同一側，先求不被秒。","flip":"看得出下一場打誰（很久沒遇到的那家），就針對他。"}],"still":[{"g":"bad","why":"燼就站在洛克傳送得到的那一側，等於送給他。十秒夠你換到另一個角落。","flip":"沒有。"},{"g":"bad","why":"主C 站角落沒錯，但永遠站同一邊，別人看一眼就知道怎麼針對你。至少左右要換。","flip":"你的陣容前排夠厚、主C 不怕被切，才可以少動。"}]},"pick":["target","safe"],"follow":{"q":"你在倒數五秒把燼換到右邊角落，結果他最後一秒也把洛克換到右邊。","opts":[{"label":"下次等到最後兩三秒再換","good":true,"fb":"站位是互相看的。太早換就是告訴對方你要去哪。最後幾秒再動，他來不及跟。"},{"label":"算了，換位置沒用","good":false,"fb":"不是沒用，是換太早。後期一場就是十幾二十滴，站位是最不花錢的變強方式。"}]},"takeaway":"主C 都站後排角落。人少就針對最強的那家選左右，人多就先擺穩，不要每場都站同一邊。","cast":[[{"t":"他的主C","u":[["Aurora",2]]},{"t":"他會跳的","u":[["Locke",2]]},{"t":"你的主C","u":[["Jhin",2]]}],[{"t":"他的主C","u":[["Aurora",2]]},{"t":"他會跳的","u":[["Locke",2]]},{"t":"你的主C","u":[["Jhin",2]]}]],"stv":[{"stage":"6-1","hp":28},{"stage":"5-1","hp":40}]},{"id":"fast9","cat":"level","title":"要不要上 9？","sub":"5-1，你 8 等，60 金。","stats":{"stage":"5-1","level":8,"gold":60,"hp":55},"facts":["8 升 9 要 68 經驗，你已經有 24，還要花 44 金，升完剩 16 金。","9 等多一個人口，五費的機率從 3% 變 15%。","場上還剩 5 個人。"],"question":"這 60 金，你打算？","varName":"你 8 等的場","vars":[{"label":"燼、瑟雷西都二星，裝也齊了"},{"label":"瑟雷西還是一星，前排一碰就倒"}],"plans":[{"id":"nine","label":"升 9，放第九隻、找五費"},{"id":"fix8","label":"留在 8 等 D，把缺的補到二星"},{"id":"bank","label":"都不做，繼續存"}],"grid":{"nine":[{"g":"ok","why":"場已經完整了，再 D 也只是小補。升 9 去找弗拉迪米爾這種五費，才是從前四變前二的方法（他要先解鎖：8 等、最前面兩排只放 1 隻）。","flip":"血不到 30，就不要把錢全壓在升等上。"},{"g":"bad","why":"前排是破的，多一隻一星五費補不起來。升完又沒錢 D，會一路輸到出局。","flip":"升 9 之後還能剩 30 金以上 D，才可以考慮。"}],"fix8":[{"g":"dep","why":"已經完整的場再 D，能進步的不多。8 等的四費陣容不追三星，錢拿去升 9 比較有用。","flip":"血很低、這回合輸了會出事，才留 8 等補前排。"},{"g":"ok","why":"先把瑟雷西補到二星。前排站得住，燼才有時間打。這比升 9 急。","flip":"D 了 30 金都沒中，剩下的就留著，不要見底。"}],"bank":[{"g":"bad","why":"第五階段了，錢留著不會變成名次。60 金放在那裡，等於少一隻人口在打。","flip":"再一回合就剛好夠升 9 又能 D，可以多等一回合。"},{"g":"bad","why":"場是破的、錢是滿的，這是最常見的第五名打法。","flip":"沒有。"}]},"pick":["nine","fix8"],"confirm":"「8 等場完整就上 9」的門檻，站主會不會加血量條件（例如 40 血以下不上）？目前寫 30。","follow":{"q":"你升了 9，商店出了一隻五費，但跟你的陣容沒有羈絆。","opts":[{"label":"看它單卡強不強、有沒有位置放，強就買來上","good":true,"fb":"五費很多是不靠羈絆、自己就很強的牌。第九個位置放一隻強的五費，常常比湊一個小羈絆好。"},{"label":"沒羈絆就不要","good":false,"fb":"後期不要被羈絆綁住。該看的是這隻上場之後，整場有沒有變強。"}]},"takeaway":"場完整了才上 9。場還是破的，先在 8 等補好。","cast":[[{"t":"場上","u":[["Jhin",2],["Thresh",2],["Galio",2],["Lucian",2],["Nasus",2],["RenataGlasc",2],["KSante",2],["Mel",2]]},{"t":"9 等想放","u":[["Vladimir",1]]}],[{"t":"場上","u":[["Jhin",2],["Thresh",1],["Galio",2],["Lucian",2],["Nasus",2],["RenataGlasc",2],["KSante",1],["Mel",1]]},{"t":"9 等想放","u":[["Vladimir",1]]}]]}]};
  const LK = "choko.learn.v1";
  const lpGet = () => {
    try { const o = JSON.parse(store.get(LK) || "null"); if (o && o.v === 1) { o.play ||= { done: [], last: null }; o.lab ||= { done: [], picks: {} }; o.lab.done ||= []; o.lab.picks ||= {}; return o; } } catch {}
    return { v: 1, play: { done: [], last: null }, lab: { done: [], picks: {} } };
  };
  const lpSet = (o) => store.set(LK, JSON.stringify(o));
  // 待確認的題目只有站主看得到；站主在題目裡按「我確認好了」（存成 ui:lab:<id>:ok＝1）才對訪客公開
  const labPend = (s) => !!s.confirm && uiStr(`lab:${s.id}:ok`, "0") !== "1";
  const labList = () => LAB.scenarios.filter((s) => !labPend(s) || O.on);
  const labDone = () => { const ids = new Set(lpGet().lab.done); return labList().filter((s) => ids.has(s.id)).length; };
  function clearProgress(label = "清除進度") {
    const b = h("button", { type: "button", class: "lc-clear xs", onclick: () => {
      if (b.dataset.ask) { store.set(LK, JSON.stringify({ v: 1, play: { done: [], last: null }, lab: { done: [], picks: {} } })); LB = null; renderLearnHub(); renderLearnView(); return; }
      b.dataset.ask = "1"; b.textContent = "再按一次確定清除"; setTimeout(() => { if (b.isConnected) { delete b.dataset.ask; b.textContent = label; } }, 4000);
    } }, label);
    return b;
  }
  function ensureLearnV() {
    let v = $("#learnv");
    if (!v) { v = h("article", { id: "learnv", class: "detail block", hidden: true }); ($("#quizv") || $("#detail")).after(v); }
    return v;
  }
  const learnViewOf = (hsh) => (hsh === "learn-route" ? "route" : hsh.startsWith("learn-lab") ? "lab" : null);
  function renderLearnView() {
    const v = ensureLearnV(), hsh = location.hash.slice(1), k = learnViewOf(hsh);
    if (!k || v.hidden) return;
    if (k === "route") drawRouteView(v); else drawLab(v, hsh);
  }
  const FOCUS_N = 59;  // focus/course-order.js 公開的題數（站主 11/27 拿掉留牌挑戰 9）
  function renderLearnHub() {
    if (!LAB) return;
    let sec = $("#learn");
    if (!sec) { sec = h("section", { class: "block", id: "learn" }); const pk = $("#gh") || $("#picker") || $("#tierlist"); if (pk) pk.after(sec); else $("#home")?.append(sec); }
    const L = labList(), P = lpGet(), nDone = labDone(), best = Math.max(0, ...QZ_MODES.map(([m]) => +(store.get(`choko.quiz.s${SEASON}.${m}`) || 0)));
    const champs = Object.values(CH || {});
    const byName = (zh) => champs.find((c) => c.zh === zh)?.key;
    const face = (key) => (key ? icon("champion", key, "sm") : null);
    const qzFaces = [1, 2, 3].map((c) => champs.find((x) => x.cost === c)?.key).filter(Boolean);
    const card = (cls, href, pic, title, desc, prog, off) => {
      const body = [h("span", { class: "lc-pic", "aria-hidden": "true" }, pic), h("span", { class: "lc-txt" }, h("b", { class: "lc-t" }, title), h("span", { class: "lc-d small" }, desc), prog ? h("span", { class: "lc-p xs" }, prog) : null)];
      return off ? h("div", { class: "lcard off " + cls, "aria-disabled": "true" }, body) : h("a", { class: "lcard " + cls, href: sitePath(href), ...extAttrs(href), onclick: () => track("learn", cls) }, body);
    };
    sec.replaceChildren(
      h("h2", null, ui("learn.title", "新手教學")),
      h("p", { class: "rlead" }, ui("learn.lead", "剛開始玩先看這邊。照順序玩一輪，大概半小時。")),
      h("div", { class: "lcards" },
        card("play", "learn/", [face(byName(S19 ? "莉莉亞" : "鄂爾")), face(byName(S19 ? "尤娜拉" : "剎雅"))], ui("learn.play.t", "邊玩邊學"), ui("learn.play.d", "12 關，直接動手玩。買牌、站位、利息、D 牌一次學會。"), P.play.done.length ? `${P.play.done.length} / 12 關` : null),
        card("lab", "#learn-lab", h("span", { class: "lc-coin" }, "？"), ui("learn.lab.t", "決策實驗室"), ui("learn.lab.d", `${L.length} 個常見狀況，這時候該存錢還是該 D？`), nDone ? `${nDone} / ${L.length} 題` : null),
        // 站主 2026-11-27：GPT 做的 S19 練習（最強盤面與利息、留牌）放進新手教學。棋子換位只能用拖的
        card("focus", "focus/", S19 ? [face(byName("柔依")), face(byName("塔里克"))] : h("span", { class: "lc-coin" }, "19"), ui("learn.focus.t", "S19 單項練習"), ui("learn.focus.d", `擺最強盤面、吃利息、留牌，兩科 ${FOCUS_N} 題。自己買賣、換人、合裝。`), null),
        card("route", "#learn-route", h("span", { class: "lc-bands" }, [1, 2, 3, 4, 5].map((c) => h("i", { style: `--cc:var(--c${c});width:${30 + c * 12}%` }))), ui("learn.route.t", "定陣路線"),
          routeOk() ? ui("learn.route.d", "從 2-1 開始，什麼裝備走哪一條、幾等定下來。") : "S19 上線後補", null, !routeOk()),
        card("quiz", "#learn-quiz", qzFaces.map((k) => face(k)), ui("learn.quiz.t", "新手認卡"), ui("learn.quiz.d", "這季的棋子幾費、什麼羈絆，用小測驗記起來。"), best ? `最佳 ${best} / 10` : null)),
      h("div", { class: "lc-foot" }, (nDone || P.play.done.length) ? clearProgress() : null));
    applyDataTx();
  }

  /* ---------- 決策實驗室 ---------- */
  let LB = null, LB_KEYS = false;
  const LAB_G = { ok: "ok", dep: "dep", bad: "bad" };
  function labParse(hsh) {
    const rest = hsh.slice("learn-lab".length);
    if (!rest) return {};
    if (rest[0] !== "-") return { bad: true };
    const s = rest.slice(1), L = labList();
    let q = L.find((x) => x.id === s);
    if (q) return { q };
    const m = s.match(/^(.+)-([A-Za-z0-9]+)-([01])$/);
    if (m) { q = L.find((x) => x.id === m[1]); if (q && q.plans.some((p) => p.id === m[2])) return { q, plan: m[2], v: +m[3] }; }
    return { bad: true };
  }
  function labInit(q, pa, src) {
    const pk = lpGet().lab.picks[q.id];
    if (pa.plan) LB = { src, id: q.id, plan: pa.plan, v: pa.v, seen: new Set(), follow: null };
    else if (pk && q.plans.some((p) => p.id === pk.plan)) LB = { src, id: q.id, plan: pk.plan, v: pk.v ? 1 : 0, follow: pk.follow ?? null, seen: new Set(pk.follow != null ? [0, 1] : []) };
    else LB = { src, id: q.id, plan: null, v: 0, follow: null, seen: new Set() };
  }
  function labSave(q) {
    const P = lpGet();
    P.lab.picks[q.id] = { plan: LB.plan, v: LB.v, follow: LB.follow };
    if (LB.follow != null && !P.lab.done.includes(q.id)) { P.lab.done.push(q.id); track("lab_done", q.id); }
    lpSet(P);
  }
  function drawLab(v, hsh) {
    const pa = labParse(hsh);
    if (pa.bad) { history.replaceState(null, "", location.pathname + location.search + "#learn-lab"); }
    if (!pa.q) { LB = null; drawLabList(v); return; }
    if (!LB || LB.src !== hsh) { labInit(pa.q, pa, hsh); track("lab", pa.q.id); if (pa.plan) track("lab_plan", pa.q.id + "_" + pa.plan); }
    drawLabQ(v, pa.q);
  }
  let LAB_CAT = "all";
  /* 站主 2026-11-18：「為甚麼題目內容不能改，讓我改」
     題目每一段文字都走 ui()（鍵 ui:lab:<題目id>:<欄位>），預覽站「改文字」模式點虛線框就能改，跟首頁文字同一條同步、建置流程（正式站讀 uiText）。
     評語等級（推薦／看情況／不建議）、「站主會這樣選」、追問哪個是對的、「待確認」也存在 edits，修改模式下直接點按鈕切換。 */
  const lt = (q, f, def) => ui(`lab:${q.id}:${f}`, def);
  const lsv = (q, f, def) => uiStr(`lab:${q.id}:${f}`, def);
  const labUi = (k, def) => ui("lab." + k, def);
  const labLabel = (k) => labUi("label." + k, LAB.labels[k]);
  const labCat = (k) => labUi("cat." + k, LAB.cats[k]);
  const labG = (q, p, v) => { const d = q.grid[p][v].g, g = lsv(q, `g:${p}:${v}`, d); return LAB_G[g] ? g : d; };
  const labPick = (q, v) => { const d = q.pick[v], p = lsv(q, `pick:${v}`, d); return q.plans.some((x) => x.id === p) ? p : d; };
  const labGood = (q) => { const d = q.follow.opts.findIndex((o) => o.good), i = +lsv(q, "good", String(d)); return q.follow.opts[i] ? i : d; };
  const labEditing = () => O.on && O.mode;
  async function labSet(q, f, val, def) {
    const key = `ui:lab:${q.id}:${f}`;
    const doc = { key, after: String(val), before: String(def), note: "決策實驗室設定", at: new Date().toISOString(), where: location.hash || "#home" };
    try { await O.db.doc("edits/" + docId(key)).set(doc); O.edits[key] = doc; ownerNotice("已儲存。下次更新時會套到正式站。"); return true; }
    catch (err) { ownerNotice("儲存失敗：" + (err?.message || "請再試一次")); return false; }
  }
  function drawLabList(v) {
    const L = labList(), P = lpGet(), done = new Set(P.lab.done), nDone = labDone();
    const cats = [["all", labUi("cat.all", "全部")], ...Object.keys(LAB.cats).map((k) => [k, labCat(k)])];
    const shown = L.filter((s) => LAB_CAT === "all" || s.cat === LAB_CAT);
    v.replaceChildren(...[
      learnBack(),
      h("div", { class: "lab-headrow" }, h("h2", null, ui("learn.lab.t", "決策實驗室")), h("span", { class: "tag" }, `${nDone} / ${L.length} 題`)),
      h("p", { class: "rlead" }, ui("learn.lab.lead", "同一個狀況，換一個條件，答案就不一樣。每題兩三分鐘。")),
      O.on ? h("p", { class: "notice small lab-ownhint" }, O.mode ? "修改模式開著：點進題目，有虛線框的字都能改；評語、站主會這樣選、追問答案用按鈕換。" : "要改題目：先打開站主工具的「改文字」，再點進題目。") : null,
      L.length && nDone >= L.length ? h("div", { class: "ok lab-all" }, h("b", null, `${L.length} 題都看過了。`), " ", h("a", { href: routeOk() ? "#learn-route" : "#learn-quiz" }, routeOk() ? "看定陣路線 →" : "去新手認卡 →")) : null,
      h("div", { class: "tabs lab-cats", role: "group", "aria-label": "分類" }, cats.map(([k, t]) => h("button", { type: "button", "aria-pressed": LAB_CAT === k ? "true" : "false", "aria-selected": LAB_CAT === k ? "true" : "false", onclick: () => { LAB_CAT = k; drawLabList(v); } }, t))),
      h("div", { class: "lab-grid" }, shown.map((s) => h("a", { class: "lab-card" + (done.has(s.id) ? " done" : ""), href: "#learn-lab-" + s.id },
        h("span", { class: "lab-cat tag" }, labCat(s.cat)), labPend(s) ? h("span", { class: "tag lab-pend" }, "待確認") : null,
        h("b", { class: "lab-ct" }, lt(s, "title", s.title)), h("span", { class: "small muted" }, lt(s, "sub", s.sub)), done.has(s.id) ? h("span", { class: "lab-ck xs", "aria-label": "做過了" }, "✓ 做過了") : null))),
      h("div", { class: "lc-foot" }, nDone ? clearProgress() : null)].filter(Boolean));
  }
  function labShare(q, btn, v) {
    const url = location.origin + location.pathname + location.search + "#learn-lab-" + q.id + (LB.plan ? `-${LB.plan}-${LB.v}` : "");
    const fallback = () => { const i = h("input", { class: "lab-url", readonly: true, value: url, "aria-label": "這題的網址" }); btn.after(i); i.focus(); i.select(); };
    try { navigator.clipboard.writeText(url).then(() => { btn.textContent = "已複製"; setTimeout(() => { btn.textContent = "分享這題"; }, 2000); }, fallback); } catch { fallback(); }
  }
  // S19 的實際牌面（站主 2026-12-23「決策實驗室要改」）：跟著情境切換；S18 沒有這些棋子，不畫
  const labCast = (q, k) => (S19 && q.cast ? h("div", { class: "lab-cast lab-fade" }, q.cast[k].map((r) => h("div", { class: "lab-cr" }, h("span", { class: "lab-crt xs" }, r.t),
    h("div", { class: "lab-cru" }, (r.u || []).map(([c, st]) => h("span", { class: "lab-cu" }, h("span", { class: "stars s" + st, "aria-label": st + " 星" }, "★".repeat(st)), icon("champion", c, "sm"), h("span", { class: "xs" }, champName(c)))),
      (r.i || []).map((x) => h("span", { class: "lab-cu it" }, icon("item", x, "sm"), h("span", { class: "xs" }, itemName(x)))))))) : null);
  function drawLabQ(v, q) {
    const L = labList(), idx = L.findIndex((x) => x.id === q.id), cur = LB.plan, ed = labEditing();
    if (cur) LB.seen.add(LB.v);
    const redraw = (focus) => { labSave(q); drawLabQ(v, q); if (focus) v.querySelector(focus)?.focus({ preventScroll: true }); };
    const set = async (f, val, def) => { if (await labSet(q, f, val, def)) { drawLabQ(v, q); renderLearnHub(); } };
    const stv = q.stv?.[LB.v] || {}, st = { ...q.stats, ...stv }, bothSeen = LB.seen.has(0) && LB.seen.has(1), sk = (f) => "st." + f + (f in stv ? ":" + LB.v : ""), hp = +lsv(q, sk("hp"), String(st.hp));
    const stat = (cls, k, f, val) => h("div", { class: "lab-st " + cls }, h("span", { class: "lab-sti", "aria-hidden": "true" }), h("span", { class: "lab-stk xs" }, k), h("b", null, lt(q, sk(f), String(val))));
    const ev = cur ? q.grid[cur][LB.v] : null, evG = cur ? labG(q, cur, LB.v) : null;
    const gradeBar = cur && ed ? h("div", { class: "lab-own", role: "group", "aria-label": "改評語" }, h("span", { class: "xs" }, "改評語："),
      ["ok", "dep", "bad"].map((g) => h("button", { type: "button", class: "xs lab-ownb", "aria-pressed": evG === g ? "true" : "false", onclick: () => set(`g:${cur}:${LB.v}`, g, ev.g) }, LAB.labels[g])),
      labPick(q, LB.v) === cur ? h("span", { class: "xs lab-ownok" }, "✓ 這個情境站主選這個")
        : h("button", { type: "button", class: "xs lab-ownb", onclick: () => set(`pick:${LB.v}`, cur, q.pick[LB.v]) }, "設成「站主會這樣選」")) : null;
    const evCard = ev ? h("div", { class: "lab-ev lab-fade g-" + evG, role: "status" },
      h("div", { class: "lab-evh" }, h("b", { class: "lab-lv" }, labLabel(evG)), labPick(q, LB.v) === cur ? h("span", { class: "lab-pick" }, labLabel("pick")) : null),
      h("p", { class: "lab-why" }, lt(q, `why:${cur}:${LB.v}`, ev.why)), h("p", { class: "lab-flip small" }, h("b", null, labLabel("flip"), "："), lt(q, `flip:${cur}:${LB.v}`, ev.flip)), gradeBar) : null;
    const allPlans = cur ? h("details", { class: "lab-all3", open: ed || null }, h("summary", null, labUi("ui.all3", "三個計畫一起看")),
      h("div", { class: "lab-cols" }, q.plans.map((p) => { const e = q.grid[p.id][LB.v], g = labG(q, p.id, LB.v); return h("div", { class: "lab-col g-" + g }, h("b", null, lt(q, `plan:${p.id}`, p.label)), h("span", { class: "lab-lv xs" }, labLabel(g)), h("p", { class: "small" }, lt(q, `why:${p.id}:${LB.v}`, e.why))); }))) : null;
    let follow = null;
    if (cur && !bothSeen && !ed) follow = h("p", { class: "lab-need small muted" }, labUi("ui.need", "先切到另一個情境看一下，再往下。"));
    else if (cur) {
      const f = q.follow, good = labGood(q), shownFb = LB.follow != null || ed;
      follow = h("div", { class: "lab-follow" }, h("h3", null, labUi("ui.follow", "追問")), h("p", null, lt(q, "fq", f.q)),
        h("div", { class: "lab-opts" }, f.opts.map((o, i) => h("button", { type: "button", class: "lab-opt" + (LB.follow === i ? " on" : ""), disabled: LB.follow != null && !ed, onclick: (e) => { if (e.target.closest(".editable")) return; LB.follow = i; redraw(); } }, lt(q, `opt${i}`, o.label)))),
        shownFb ? h("div", { class: "lab-fbs" }, f.opts.map((o, i) => h("div", { class: "lab-fb" + (i === good ? " good" : "") }, i === good ? h("span", { class: "lab-pick" }, labUi("ui.wouldDo", "巧克力會這樣做")) : null, h("p", { class: "small" }, lt(q, `fb${i}`, o.fb)),
          ed && i !== good ? h("button", { type: "button", class: "xs lab-ownb", onclick: () => set("good", i, f.opts.findIndex((x) => x.good)) }, "改成這個才對") : null))) : null);
    }
    const next = L[idx + 1];
    const take = LB.follow != null || (cur && ed) ? h("div", { class: "lab-take" }, h("p", { class: "lab-tk" }, lt(q, "take", q.takeaway)),
      h("div", { class: "lab-act" }, next ? h("a", { class: "btn", href: "#learn-lab-" + next.id }, "下一題 →") : h("a", { class: "btn", href: "#learn-lab" }, "回題目清單"),
        h("button", { type: "button", class: "btn ghost", onclick: () => { LB.plan = null; LB.follow = null; LB.v = 0; LB.seen = new Set(); redraw(); window.scrollTo(0, 0); } }, "再玩一次"))) : null;
    const share = h("button", { type: "button", class: "btn ghost lab-share", onclick: () => labShare(q, share, v) }, "分享這題");
    const pend = labPend(q);
    const confirmBox = q.confirm && O.on ? h("div", { class: "notice small lab-confirm" },
      pend ? [h("b", null, "待站主確認："), " ", q.confirm, h("br"), h("span", { class: "xs" }, "訪客現在看不到這題。照你的打法把下面的字改好，再按："), " ",
        h("button", { type: "button", class: "xs lab-ownb", onclick: () => set("ok", "1", "0") }, "我確認好了，公開這題")]
        : [h("b", null, "已確認："), " 這題訪客看得到。 ", h("button", { type: "button", class: "xs lab-ownb", onclick: () => set("ok", "0", "1") }, "改回待確認（先藏起來）")]) : null;
    v.replaceChildren(...[
      h("div", { class: "lab-bar" }, h("a", { class: "back btn ghost", href: "#learn-lab" }, "← 回決策實驗室"), h("span", { class: "small muted" }, `第 ${idx + 1} / ${L.length} 題`), share),
      h("p", null, h("span", { class: "tag" }, labCat(q.cat)), pend ? h("span", { class: "tag lab-pend" }, "待確認") : null),
      h("h2", { class: "lab-title" }, lt(q, "title", q.title)), h("p", { class: "rlead" }, lt(q, "sub", q.sub)),
      confirmBox,
      O.on && !O.mode ? h("p", { class: "xs muted lab-ownhint" }, "要改這題：打開站主工具的「改文字」。") : null,
      h("div", { class: "lab-stats" }, stat("stage", "回合", "stage", st.stage), stat("lvl", "等級", "level", st.level), stat("gold", "金幣", "gold", st.gold), stat("hp" + (hp <= 40 ? " low" : ""), "血量", "hp", st.hp)),
      h("ul", { class: "list lab-facts" }, q.facts.map((x, i) => h("li", null, lt(q, `fact${i}`, x)))),
      h("div", { class: "lab-var" }, h("span", { class: "lab-vn small" }, lt(q, "varName", q.varName)), h("div", { class: "lab-vb", role: "group", "aria-label": lsv(q, "varName", q.varName) }, q.vars.map((x, i) => h("button", { type: "button", class: "lab-vbtn", "data-v": i, "aria-pressed": LB.v === i ? "true" : "false", onclick: (e) => { if (e.target.closest(".editable")) return; LB.v = i; redraw(`.lab-vbtn[data-v="${i}"]`); } }, lt(q, `var${i}`, x.label))))),
      labCast(q, LB.v),
      h("h3", { class: "lab-q" }, lt(q, "question", q.question)),
      h("div", { class: "lab-plans" }, q.plans.map((p, i) => h("button", { type: "button", class: "lab-plan", "data-p": p.id, "aria-pressed": cur === p.id ? "true" : "false", onclick: (e) => { if (e.target.closest(".editable")) return; if (LB.plan !== p.id && LB.follow != null) LB.follow = null; LB.plan = p.id; track("lab_plan", q.id + "_" + p.id); redraw(`.lab-plan[data-p="${p.id}"]`); } }, h("kbd", null, "ABC"[i]), h("span", null, lt(q, `plan:${p.id}`, p.label))))),
      evCard, cur ? h("p", { class: "lab-hint small muted" }, labUi("ui.hint", "換一下上面的情境看看 ↑")) : null, ed && !cur ? h("p", { class: "lab-hint small muted" }, "先選一個計畫，下面的評語、追問、重點才會出來給你改。") : null, allPlans, follow, take].filter(Boolean));
    if (!LB_KEYS) {
      LB_KEYS = true;
      addEventListener("keydown", (e) => {
        const vv = $("#learnv"), hs = location.hash.slice(1);
        if (!vv || vv.hidden || !LB || !hs.startsWith("learn-lab-") || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea")) return;
        const qq = labList().find((x) => x.id === LB.id); if (!qq) return;
        if (/^[1-3]$/.test(e.key) && qq.plans[+e.key - 1]) { LB.plan = qq.plans[+e.key - 1].id; labSave(qq); drawLabQ(vv, qq); e.preventDefault(); }
        else if (e.key === "ArrowLeft" || e.key === "ArrowRight") { LB.v = e.key === "ArrowLeft" ? 0 : 1; labSave(qq); drawLabQ(vv, qq); e.preventDefault(); }
        else if (e.key === "Enter" && LB.follow != null) { const nx = labList()[labList().findIndex((x) => x.id === LB.id) + 1]; location.hash = nx ? "learn-lab-" + nx.id : "learn-lab"; e.preventDefault(); }
      });
    }
  }

  /* ---------- T 度表 ---------- */
  /* 站主 2026-11-04：均名、前四、吃雞新手看不懂 → 改成「下限」「上限」；11/06：「分五個等級好了，三個有點難判斷」→ 很高／高／中／低／很低 */
  const LVC = { 很高: "vhi", 高: "hi", 中: "mid", 低: "lo", 很低: "vlo" };
  const lvTag = (v) => h("b", { class: "lv lv-" + (LVC[v] || "na") }, v || "—");
  const rangeLine = (c) => {
    const r = c.range || {};
    if (!r.ceil) return h("span", null, c.status === "custom" ? "待補資料" : "研究中");
    return h("span", { class: "rg" }, h("span", { class: "nw" }, "下限 ", lvTag(r.floor)), "｜", h("span", { class: "nw" }, "上限 ", lvTag(r.ceil)), c.freq != null ? ["｜", h("span", { class: "nw" }, `頻率 ${pct(c.freq)}`)] : null);
  };
  const tierLabel = (c) => c.tier ? `${c.tier} 級${D.inference && c.patchImpact?.tierFrom ? "（推測）" : ""}` : "";
  const reqText = (r) => (r || []).map((x) => x.text.replace(/（轉職）$/, "")).join("、");
  // 站主 2026-11-19：「需要轉職的陣容不要用寫字的要用圖」→ 轉職條件畫成徽章圖（S18 指定誰拿的，前面加那隻的頭像）；滑過去／長按看得到原本的文字
  const reqHasEmblem = (r) => (r || []).some((x) => x.type === "emblem" && x.key);
  function reqIcons(r) {
    return (r || []).flatMap((x) => {
      const txt = x.text.replace(/^入場條件：/, "").replace(/（轉職）$/, "");
      if (x.type !== "emblem" || !x.key) return [h("span", { class: "rq-t" }, txt)];
      const holder = Object.keys(CH).filter((k) => txt.startsWith(champName(k))).sort((a, b) => champName(b).length - champName(a).length)[0];
      return [h("span", { class: "rq-i", title: txt, "aria-label": txt }, holder ? icon("champion", holder, "xs") : null, icon("item", x.key, "xs"))];
    });
  }
  const impArrow = (c) => {
    const p = c.patchImpact;
    if (!p || !D.inference) return null;
    const sym = { up: "↑", down: "↓", mixed: "↕" }[p.dir];
    return h("span", { class: "imp " + p.dir, title: `${D.inference.patch}：${p.notes.join("、")}`, "aria-label": `${D.inference.patch} ${p.dir === "up" ? "變強" : p.dir === "down" ? "變弱" : "有加有減"}：${p.notes.join("、")}` }, sym);
  };
  // 轉職分支（站主 2026-11-06：「要有站位圖、上面要裝備、要有上等放甚麼」）：各人口之間加了哪些、拿掉哪些
  function levelUpBox(c) {
    const ups = c.levelUps || [];
    if (!ups.length) return null;
    const nm = (ks) => ks.map(champName).join("、");
    return h("div", { class: "small stack" }, ul(ups.map((u) => [h("b", null, `${u.from} → ${u.to} 人口：`),
      u.add.length ? `放 ${nm(u.add)}` : "棋子不變（升星、補裝）", u.remove.length ? `；拿掉 ${nm(u.remove)}` : ""])),
      h("p", { class: "xs muted" }, "照這些高手對局各人口最常出現的棋子整理；上面的棋盤可以切人口看站位。"));
  }
  // 站主 2026-11-07：「我不是說了這邊不要只有文字要有圖」→ 分支每一行前面放圖：徽章／神器＋拿的英雄頭像（跟加分卡片一樣），來牌分支放那隻英雄
  function variantIcon(v, c) {
    const r = (v.required || [])[0];
    if (!r?.key) return null;
    if (r.type === "champion") return CH[r.key] ? h("span", { class: "bc-ico vl-ico" }, icon("champion", r.key)) : null;
    const hero = (c?.bonus || []).find((b) => b.branch === v.id)?.hero
      || Object.keys(CH).filter((k) => (r.text || "").startsWith(champName(k))).sort((a, b) => champName(b).length - champName(a).length)[0];
    return h("span", { class: "bc-ico vl-ico" }, icon("item", r.key), hero && CH[hero] ? h("span", { class: "bc-hero" }, icon("champion", hero, "sm")) : null);
  }
  function variantLine(v, c) {
    const ico = variantIcon(v, c);
    if (v.kind === "trait") return h("button", { class: "vline" + (ico ? " has-ico" : ""), type: "button", onclick: () => go(v.id) }, ico,
      h("span", { class: "vl-txt" }, h("span", { class: "vk" }, reqText(v.required)), h("span", { class: "vs" }, `看站位和裝備｜${v.games} 場高手對局`)));
    const ready = v.status === "ready";
    return h("button", { class: "vline" + (v.better ? " better" : "") + (ico ? " has-ico" : ""), type: "button", onclick: () => go(v.id) }, ico,
      h("span", { class: "vl-txt" }, h("span", { class: "vk" }, reqText(v.required).replace("持有", "帶")),
        h("span", { class: "vs" }, ready ? rangeLine(v) : "研究中"),
        v.better ? h("span", { class: "tag up" }, "比主陣容強") : null));
  }
  // 分支短名：「卡瑪持有處刑者徽章（轉職）」→「卡瑪處刑者轉」；來牌分支用名稱後半（「雷葛爾疊層」）
  const branchShort = (v) => {
    const r = (v.required || [])[0];
    if (r?.type === "trait") return String(v.name).split(/\s*[·・]\s*/).pop();  // 轉職分支：「武鬥家轉」
    const m = r?.type === "emblem" && /(.+?)持有(.+?)徽章/.exec(r.text);
    return m ? `${m[1]}${m[2]}轉` : String(v.name).split(/\s*[·・]\s*/).pop();
  };
  const branchIcon = (v) => { const r = (v.required || [])[0]; return r?.type === "emblem" || r?.type === "trait" ? icon("item", r.key, "xs") : r?.key && CH[r.key] ? icon("champion", r.key, "xs") : null; };

  // 站主 2026-11-09：「讓我可以改T度表上面的陣容名跟角色圖」→ tiers/ 文件多 name、icon；名字跟著換到全站（分支、公式名稱前面那段也一起換），角色圖用在 T 表和陣容頁
  const compIcon = (c) => O.tiers[c.id]?.icon || c.iconKey || c.carrier;
  function applyOwnerNames() {
    const ren = {};
    for (const [cid, t] of Object.entries(O.tiers || {})) if (t?.name) ren[cid] = t.name;
    for (const c of D.comps) if (c._n0 == null) c._n0 = c.nameOrig || c.name;  // nameOrig＝建置前的原名（建置已經套過站主改的名字）
    const byId = Object.fromEntries(D.comps.map((c) => [c.id, c]));
    for (const c of D.comps) {
      let n = ren[c.id] || c._n0;
      if (!ren[c.id]) {
        const parts = String(c.id).split("__");
        for (let k = parts.length - 1; k >= 1; k--) {
          const pid = parts.slice(0, k).join("__"), p = byId[pid];
          if (p && ren[pid] && c._n0.startsWith(p._n0 + " · ")) { n = ren[pid] + c._n0.slice(p._n0.length); break; }
        }
      }
      c.name = n;
    }
  }
  // 站主 T 表調整（預覽站）：評級、分區、順序、隱藏；站主手動加的陣容
  const withOwner = (c) => {
    const t = O.tiers[c.id];
    if (!t) return c;
    // 2026-12-04：站主的順序是在「那一格」（分區＋評級）排的。站主沒評級、照研究走的套，重算後換了格，就不能帶舊格的順序號碼
    // （會跟這一格站主排的交錯；s19_post_order_fix 在資料標 orderStale＝這次換了格）。順序只在：站主自己評級、或存順序時記的那一格（orderIn）就是現在這格、
    // 或舊文件沒記格子而這套沒換格時才用；其他照研究名次排在站主排過的後面（跟正式站同一套）。
    const tier = ["S", "A", "B", "C"].includes(t.tier) ? t.tier : c.tier, lane = t.lane || c.lane;
    const ordOk = typeof t.order === "number" && (t.tier || (t.orderIn ? t.orderIn === `${lane}:${tier || "?"}` : !c.orderStale));
    return { ...c, tier, hidden: t.tier === "hide" ? true : t.tier ? false : c.hidden,
      lane, ownerOrder: ordOk ? t.order : c.ownerOrder, tierSource: t.tier ? "owner" : c.tierSource };
  };
  const customToComp = (x) => ({ id: x.id, name: x.name, carrier: x.carrier, core: [x.carrier, ...(x.units || []).filter((u) => u !== x.carrier)].slice(0, 3), units: x.units || [],
    status: "custom", custom: true, lane: x.lane || "normal", tier: x.tier || null, hidden: !!(x.hidden || ("tier" in x && x.tier === null)), ownerOrder: x.order ?? 999, ownerNote: x.note || "", required: [], rank: 999, cats: [],
    boards: docBoards(O.boards[x.id]), ownerMain: O.boards[x.id]?.main || null, ...(x.credit?.name ? { credit: x.credit } : {}), ...(x.code ? { pasteCode: x.code } : {}) });  // 站主 2026-11-27：手動加的陣容也有自己的棋盤（存在 boards/<陣容 id>）
  // 站主 2026-11-27「預覽站看不到這些數據」：補過數據的手動陣容在資料裡是 status ready＋custom，預覽站照常畫戰績和裝備；
  // 站主在 customComps 改的名稱、評級、分區、順序蓋在上面（按更新才會進正式資料）
  const withCustomDoc = (c) => {
    // 站主 2026-12-03「rina亞盧妮我沒辦法改T度表上的位置」：按過「更新到正式站」的手動陣容在資料裡是 status custom（還沒補數據），
    // 原本這裡跳過它 → 在 T 表工具改的順序、評級存進 customComps 卻畫不出來。只要資料庫有這份就蓋上去
    const y = O.on && c?.custom ? O.custom.find((z) => z.id === c.id) : null;
    // 站主 2026-11-27「我按隱藏為甚麼沒有用」：手動加的陣容選隱藏＝文件 hidden true（舊的只存 tier null）→ T 表真的不列
    const hid = y && (y.hidden || ("tier" in y && y.tier === null));
    return y ? { ...c, name: y.name || c.name, tier: y.tier || c.tier, hidden: hid ? true : c.hidden, lane: y.lane || c.lane, ownerOrder: y.order ?? c.ownerOrder, ownerNote: y.note || "", ...(y.credit?.name ? { credit: y.credit } : {}), ...(y.code ? { pasteCode: y.code } : {}) } : c;
  };
  function tierPool() {
    let xs = D.comps.filter((c) => c.status === "ready" || c.status === "custom");  // 站主 2026-11-27：手動加的陣容按「更新到正式站」就上線
    if (O.on) {
      xs = xs.filter((c) => !c.custom || O.custom.some((y) => y.id === c.id)).map(withCustomDoc);
      xs = xs.concat(O.custom.filter((y) => !xs.some((x) => x.id === y.id)).map(customToComp));
    }
    xs = xs.map((c) => (c.custom && c.tier == null && !c.hidden ? { ...c, hidden: true } : c));   // 手動加的陣容沒有評級＝站主選了隱藏
    return xs.map((c) => withOwner(c.lane ? c : { ...c, lane: c.conditional ? "conditional" : "normal" }));
  }
  const LANES = [
    { id: "normal", label: "普通局", sub: "怎麼樣都能玩" },
    { id: "highroll", label: "九等五費", sub: "血量健康、順風才走" },
    { id: "conditional", label: "條件陣容", sub: "有轉職或來牌入口才玩" },
  ];
  // 2026-12-04（Fable 複查）：手動加的陣容場數不到上 T 表門檻（20 場）→ 不顯示均名、前四，只寫「還沒有足夠的對局」
  const fewCustom = (c) => !!(c?.custom || String(c?.id || "").startsWith("custom")) && (c.statsMeta?.games || c.pbe?.n || 0) < 20;
  const cellSort = (a, b) => (a.ownerOrder ?? 999) - (b.ownerOrder ?? 999) || (a.rank ?? 99) - (b.rank ?? 99);
  // T 表卡片：名稱一行、下限／上限做成有顏色的標籤、頻率淡色；條件只留一行淡色說明
  const lvPill = (label, v) => h("b", { class: "lvp lv-" + (LVC[v] || "na") }, `${label} ${v || "—"}`);
  const fmtChg = (v) => (v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(2));
  // 站主 2026-11-08：「你這種按鈕的下面都按不到，你要步那個框框就不要框到下面按不到的部分，要不就下面那邊也做成按的到」
  // → 整張卡片都按得到：主按鈕撐滿卡片高度；分支那行的空白處（不是分支按鈕）也連到這套。站主調 T 表時不動（卡片上有控制項）
  const cardClick = (id) => (O.tmode ? null : (ev) => { if (!ev.target.closest("button, a, select, input, label, textarea")) go(id); });
  // 站主 2026-11-25「這版本有英雄專屬增幅…要有專屬增幅的圖示」：英雄增幅陣容卡片放增幅圖示（增幅圖在 S19 裝備精靈圖下面，wiki.json augments 的 sp）
  function heroAugIco(c, S = 20) {
    const a = c.heroAug, sp = D.itemSprite19;
    if (!a || a.sp == null || !sp) return null;
    const col = a.sp % sp.cols, row = Math.floor(a.sp / sp.cols);
    return h("span", { class: "ha-ico", role: "img", "aria-label": `英雄增幅：${a.name}`, "data-tip": `英雄增幅：${a.name}`, title: `英雄增幅：${a.name}`,
      style: `width:${S}px;height:${S}px;background-image:url(${sp.src});background-size:${sp.cols * S}px ${sp.rows * S}px;background-position:-${col * S}px -${row * S}px` });
  }
  function tcard(c, pool) {
    const showReq = c.lane === "conditional" && c.required?.length;
    // 站主 2026-11-04：分支標「名次變動」（和主陣容比），不標評級、不標加強削弱（跟主陣容一樣，多餘）
    const vs = O.tmode ? [] : pool.filter((v) => v.baseOf?.some((b) => b.id === c.id) && !v.hidden && v.tier);
    const req = showReq ? c.required.map((r) => r.text.replace(/^入場條件：/, "").replace(/（轉職）$/, "")).join("、") : "";
    const r = c.range || {};
    const el = h("div", { class: "tc" + (c.status === "custom" ? " custom" : "") + (c.hidden ? " hid" : "") + (O.tmode ? "" : " tc-click"), "data-id": c.id, onclick: cardClick(c.id) },
      h("button", { class: "tc-main", type: "button", onclick: () => go(c.id) },
        icon("champion", compIcon(c), "sm"),
        h("span", { class: "tc-txt" },
          h("span", { class: "tc-nm" }, h("span", { class: "nm" }, c.name), t5Tag(c), heroAugIco(c), impArrow(c), trArrow(c),
            c.patchImpact?.tierFrom && D.inference && c.tierSource !== "owner" ? h("span", { class: "was", title: `推測前是 ${c.patchImpact.tierFrom} 級` }, "原" + c.patchImpact.tierFrom) : null,
            c.status === "custom" ? h("span", { class: "tag todo" }, "待補資料") : null),  // 站主 2026-11-27：補過數據的手動陣容（status ready）不再寫待補資料
          r.ceil ? h("span", { class: "tc-sub" }, c.watch ? h("b", { class: "tag watch" }, "研究中") : null, lvPill("下限", r.floor), lvPill("上限", r.ceil), c.watch ? h("span", { class: "tag few" }, `樣本少：${c.watch.n} 場`) : c.freq != null ? h("span", { class: "tc-freq" }, `頻率 ${pct(c.freq)}`) : null)
            : c.pbe ? h("span", { class: "tc-sub" }, h("b", { class: "tag pbe" }, D.dataSourceTag || "PBE"), h("span", { class: "tc-freq" }, fewCustom(c) ? "還沒有足夠的對局" : `高手 ${c.pbe.n} 場・均名 ${c.pbe.avg.toFixed(1)}`))
            : c.pred && !S19 ? h("span", { class: "tc-sub" }, h("b", { class: "tag pred" }, "預測"), c.pred.srcTier ? h("span", { class: "tc-freq" }, `${c.pred.src} ${c.pred.srcTier}`) : null)
            : c.stats?.avg != null && c.statsMeta?.games && !fewCustom(c) ? h("span", { class: "tc-sub" }, h("span", { class: "tc-freq" }, `${c.statsMeta.source === "metatft" ? "MetaTFT" : "高手"} ${c.statsMeta.games} 場・均名 ${c.stats.avg.toFixed(1)}`))
            : h("span", { class: "tc-sub" }, c.custom ? "巧克力自己加的" : "研究中"),
          c.credit?.name ? h("span", { class: "tc-cr", title: `這套是 ${c.credit.name} 教的` }, "🙏 ", c.credit.name, " 教的") : null,  // 站主 2026-12-01：教這套的人
          showReq ? (reqHasEmblem(c.required) ? h("span", { class: "tc-req rq", title: req }, "需要", reqIcons(c.required.filter((x) => x.type === "emblem"))) : h("span", { class: "tc-req", title: req }, "需要：", req)) : null)),
      vs.length ? h("div", { class: "tc-br" }, h("span", { class: "tc-brh" }, "分支"), vs.sort(cellSort).map((v) => {
        const g = (c.variants || []).find((x) => x.id === v.id)?.avgGain;
        const chg = g == null ? null : -g;
        return h("button", { class: "brc", type: "button", title: `${v.name}（${reqText(v.required)}）：平均名次比主陣容${chg == null ? "—" : chg < 0 ? "前面 " + Math.abs(chg).toFixed(2) + " 名" : "後面 " + chg.toFixed(2) + " 名"}`, onclick: () => go(v.id) },
          branchIcon(v), h("span", { class: "brn" }, branchShort(v)),
          h("span", { class: "brchg " + (chg == null ? "" : chg < 0 ? "good" : chg > 0 ? "bad" : "") }, "名次 ", fmtChg(chg)));
      })) : null,
      O.tmode ? ownerTierCtl(c, pool) : null);
    const cp = tierCopyBtn(c, el); if (cp) el.append(cp);
    const eb = edTierBtn(c, el); if (eb) el.append(eb);   // 用陣容編輯器開（2026-12-04）
    return el;
  }
  // 「研究中」卡片：還沒有下限／上限，改列均名、前四率和場數（站主 2026-11-06）
  function wcard(c) {
    const w = c.watch;
    const el = h("div", { class: "tc wc" + (O.tmode ? "" : " tc-click"), "data-id": c.id, onclick: cardClick(c.id) },
      h("button", { class: "tc-main", type: "button", onclick: () => go(c.id) },
        icon("champion", compIcon(c), "sm"),
        h("span", { class: "tc-txt" },
          h("span", { class: "tc-nm" }, h("span", { class: "nm" }, c.name), heroAugIco(c)),
          // T 度表只用下限／上限（站主 11/4）；均名、前四率在詳細頁
          h("span", { class: "tc-sub" }, c.range?.floor ? [lvPill("下限", c.range.floor), lvPill("上限", c.range.ceil)] : null,
            h("span", { class: "tag few" }, `樣本少：${w.n} 場・${w.players} 位`), c.pbe ? h("span", { class: "tc-freq" }, `均名 ${c.pbe.avg.toFixed(1)}`) : null),
          c.lane === "conditional" && c.required?.length ? (reqHasEmblem(c.required) ? h("span", { class: "tc-req rq", title: reqText(c.required) }, "需要", reqIcons(c.required.filter((x) => x.type === "emblem"))) : h("span", { class: "tc-req", title: reqText(c.required) }, "需要：", reqText(c.required))) : null)));
    const cp = tierCopyBtn(c, el); if (cp) el.append(cp);
    const eb = edTierBtn(c, el); if (eb) el.append(eb);   // 用陣容編輯器開（2026-12-04）
    return el;
  }
  // 站主 2026-11-24：S19 T 表「前期過渡」分頁＝7 等前的過渡版面排行＋單卡強度（高手 PBE 對局裡每一回合實際上場的棋子；data 在 site-data.json 的 early）
  const EARLY_ON = () => S19 && D.early?.stages?.length && !O.tmode;
  // 站主 2026-12-08「讓我可以向T度表那樣移動這張表，陣容裡面的也是」：前期過渡「單卡強度」和陣容「3～6 等棋子 T 度表」，
  // 站主模式下按住棋子拖到別的級數、或同一級別的位置（手機長按 0.35 秒再拖），放開就存；同一級裡的左右順序也照拖的位置（存 order）。
  // root 裡每一列是 .ep-t[data-tier]，棋子是 .ep-uc[data-k]；onDrop({S:[k…],A:[…],B:[…],C:[…]}, 拖的棋子) 由各表自己存。
  // 手機：touchmove 要一開始就掛在 document（按下去才掛的擋不住捲動；拖的棋子會搬到 body，掛在表上收不到），整頁只掛一次
  let UTD_ON = false;
  document.addEventListener("touchmove", (ev) => { if (UTD_ON) ev.preventDefault(); }, { passive: false });
  function unitTierDrag(root, onDrop) {
    let st = null, noClick = 0, busy = false;
    const rows = () => [...root.querySelectorAll(".ep-t[data-tier] > .ep-us")];
    const layout = () => Object.fromEntries(rows().map((r) => [r.parentElement.dataset.tier, [...r.querySelectorAll(":scope > .ep-uc[data-k]")].map((c) => c.dataset.k)]));
    const slotAt = (x, y) => {
      let row = null, best = Infinity;
      for (const r of rows()) { const b = r.parentElement.getBoundingClientRect(); const d = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0; if (d < best) { best = d; row = r; } }
      if (!row || best > 80) return null;
      let ref = null;
      for (const c of row.querySelectorAll(":scope > .ep-uc[data-k]")) { const b = c.getBoundingClientRect();
        if (y < b.top || (y <= b.bottom && x < b.left + b.width / 2)) { ref = c; break; } }
      return { row, ref };
    };
    const begin = (x, y) => {
      st.moved = true; UTD_ON = true; FTIP?.hide?.();
      const el = st.el, r = el.getBoundingClientRect();
      st.ph = h("span", { class: "ep-uc ep-ph", style: `width:${r.width}px;height:${r.height}px` });
      el.after(st.ph);
      el.classList.add("ep-drag"); el.style.width = r.width + "px"; el.style.left = x - st.dx + "px"; el.style.top = y - st.dy + "px";
      document.body.append(el); document.body.classList.add("tdragging");
    };
    const move = (ev) => {
      if (!st || ev.pointerId !== st.pid) return;
      if (!st.moved) {
        if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) < 6) return;
        if (!st.armed) { clearTimeout(st.timer); stop(); return; }   // 手機：還沒長按就滑＝捲動頁面
        begin(ev.clientX, ev.clientY);
      }
      ev.preventDefault();
      st.el.style.left = ev.clientX - st.dx + "px"; st.el.style.top = ev.clientY - st.dy + "px";
      const s = slotAt(ev.clientX, ev.clientY);
      if (s) { s.row.querySelector(":scope > .ep-none")?.remove(); s.ref ? s.ref.before(st.ph) : s.row.append(st.ph); }
      if (ev.clientY < 70) scrollBy(0, -14); else if (ev.clientY > innerHeight - 70) scrollBy(0, 14);
    };
    const noCtx = (ev) => { if (st) ev.preventDefault(); };
    const stop = () => { st = null; UTD_ON = false; document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", end); document.removeEventListener("pointercancel", end); };
    const end = (ev) => {
      const s0 = st; if (!s0 || ev.pointerId !== s0.pid) return;
      clearTimeout(s0.timer); stop();
      if (!s0.moved) return;
      noClick = Date.now();
      document.body.classList.remove("tdragging");
      s0.el.classList.remove("ep-drag"); s0.el.style.cssText = "";
      if (!s0.ph.isConnected) { s0.el.remove(); onDrop(null); return; }
      const ok = ev.type !== "pointercancel";
      s0.ph.replaceWith(s0.el);
      const now = layout();
      if (!ok || JSON.stringify(now) === s0.before) { onDrop(null); return; }   // 放回原位＝不存
      busy = true;
      Promise.resolve(onDrop(now, s0.el.dataset.k)).finally(() => { busy = false; });
    };
    root.addEventListener("pointerdown", (ev) => {
      const el = ev.target.closest?.(".ep-uc[data-k]");
      if (!el || !root.contains(el) || !el.closest(".ep-t[data-tier]") || !O.on || !O.db || st || busy || (ev.pointerType === "mouse" && ev.button !== 0)) return;
      const r = el.getBoundingClientRect();
      st = { el, pid: ev.pointerId, x0: ev.clientX, y0: ev.clientY, dx: ev.clientX - r.left, dy: ev.clientY - r.top, moved: false, armed: ev.pointerType !== "touch", before: JSON.stringify(layout()) };
      if (!st.armed) { const s0 = st; s0.timer = setTimeout(() => { if (st === s0) { s0.armed = true; navigator.vibrate?.(15); begin(s0.x0, s0.y0); } }, 350); }
      document.addEventListener("pointermove", move, { passive: false }); document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
    });
    root.addEventListener("contextmenu", noCtx);
    root.addEventListener("dragstart", (ev) => { if (ev.target.closest?.(".ep-uc")) ev.preventDefault(); });   // 圖片的原生拖曳會中斷指標事件
    root.addEventListener("click", (ev) => { if (noClick && Date.now() - noClick < 400) { ev.preventDefault(); ev.stopPropagation(); noClick = 0; } }, true);
  }
  // 拖完的版面 → 要存的 units（跟資料不同的級數、加的棋子）和 order（每一級的順序）
  const unitTierFromLayout = (lay, data, prev) => {
    const units = Object.fromEntries(Object.entries(prev || {}).filter(([, t]) => t === "hide"));
    for (const [t, ks] of Object.entries(lay)) for (const k of ks) { const d = data.find((u) => u.k === k); if (!d || d.t !== t) units[k] = t; }
    return units;
  };
  const byOwnerOrder = (us, ord) => { if (!ord?.length) return us; const ix = (k) => { const i = ord.indexOf(k); return i < 0 ? 1e6 : i; };
    return us.map((u, i) => [u, i]).sort((a, b) => ix(a[0].k) - ix(b[0].k) || a[1] - b[1]).map(([u]) => u); };
  let EP_ST = null, EP_SEL = null;
  function earlyPanel() {
    const E = D.early;
    const panel = h("div", { class: "tb-panel ep", role: "tabpanel", "data-lane": "early", id: "tbp-early" });
    const pc = (v) => Math.round(v * 100) + "%";
    const sgn = (v) => (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(1);
    const unitIco = (k, s) => h("span", { class: "cu" }, h("span", { class: "stars" }, s > 1 ? "★".repeat(s) : ""), icon("champion", k, "sm"));
    const draw = () => {
      const st = E.stages.find((s) => s.id === EP_ST) || E.stages[0]; EP_ST = st.id;
      panel.textContent = "";
      panel.append(h("p", { class: "ep-note small" }, ui("early.note", "高手實際打的對局，照每一回合實際上場的棋子算，7 等前的回合才算；盤上有三星的（賭狗成型）不算。勝率＝那一回合打贏的比例，名次＝那場最後的平均名次。故意連敗存錢的開法勝率會偏低，要一起看名次。場數少的看趨勢就好。"),
        " ", h("span", { class: "muted" }, `${E.games} 場、${E.players} 位高手（${E.label}）`)));
      panel.append(h("div", { class: "ep-seg", role: "group", "aria-label": "選階段" }, E.stages.map((s) => h("button", { type: "button", "aria-pressed": s.id === st.id ? "true" : "false",
        onclick: () => { EP_ST = s.id; EP_SEL = null; track("early", s.id); draw(); } }, s.label, h("span", { class: "xs" }, s.sub)))));
      const bl = h("ol", { class: "ep-bl" }, st.boards.length ? st.boards.map((b, i) => h("li", { class: "ep-b" },
        h("span", { class: "ep-rk" }, i + 1),
        h("span", { class: "ep-u" }, [...b.u].sort((x, y) => (y[1] || 1) - (x[1] || 1)).map(([k, s]) => unitIco(k, s)),   // 站主 2026-11-25「你二星的要放前面」
          b.with?.length ? h("span", { class: "ep-w", "data-tip": "常一起上場：" + b.with.map(([k, f]) => `${champName(k)} ${pc(f)}`).join("、") }, h("span", { class: "ep-plus", "aria-hidden": "true" }, "＋"), b.with.map(([k]) => icon("champion", k, "xs"))) : null),
        h("span", { class: "ep-s" }, h("b", { class: b.wr >= st.avgWr ? "good" : "bad" }, pc(b.wr)), h("span", null, `名次 ${b.avg.toFixed(2)}`), h("span", null, `${b.n} 場`))))
        : h("li", { class: "empty" }, "這個階段還沒有場數夠的版面。"));
      // 站主 2026-12-01「要讓我能改前期過渡的t度表」：T 表「前期過渡」分頁的單卡強度，站主可以改級數、拿掉、加棋子（每個階段各自一份）。
      // 存預覽站資料庫 edits 的 early19:<階段 id>（units＝{棋子: "S"|"A"|"B"|"C"|"hide"}）；上線時寫進 site-data 的 early.stages[].ownerT，正式站照這個排。
      // 沒改過的照資料算的（跟陣容頁「3～6 等棋子 T 度表」的 trans19:<陣容id>／trans.ownerT 同一種做法）。
      const eKey = "early19:" + st.id, own = O.on && O.db;
      const ownT = () => { const e = O.edits?.[eKey]; return e && e.units ? e.units : e || O.on ? null : st.ownerT || null; };   // 站主模式以資料庫為準（Fable 5.2 檢查）
      const ownO = () => { const e = O.edits?.[eKey]; return e ? e.order || null : O.on ? null : st.ownerO || null; };
      const ov = ownT() || {};
      const base = (st.units || []).map((u) => (ov[u.k] ? { ...u, t: ov[u.k], own: true } : u)).filter((u) => u.t !== "hide");
      const units = [...base.filter((u) => !u.own), ...base.filter((u) => u.own),
        ...Object.entries(ov).filter(([k, t]) => t !== "hide" && CH[k] && !base.some((u) => u.k === k)).map(([k, t]) => ({ k, t, own: true, add: true }))];
      const saveOwn = async (next, msg, order = ownO()) => {
        const empty = !Object.keys(next).length && !order;
        const doc = empty ? null : { key: eKey, units: next, ...(order ? { order } : {}), before: "", after: Object.entries(next).map(([k, t]) => k + ":" + t).join(","), note: `S19 T 表「前期過渡」分頁單卡強度（${st.label}；上線時寫進 early.stages[].ownerT／ownerO）`, at: new Date().toISOString(), where: "#tierlist" };
        try { if (doc) await O.db.doc("edits/" + docId(eKey)).set(doc); else await O.db.doc("edits/" + docId(eKey)).delete(); O.edits[eKey] = doc;
          ownerNotice(msg + (doc ? "下次更新正式站會一起上線。" : "")); EP_SEL = null; draw(); }
        catch (err) { ownerNotice("儲存失敗：" + (err?.message || "請再試一次")); draw(); }
      };
      const setUnit = (k, t) => { const next = { ...(ownT() || {}) }; const data = (st.units || []).find((u) => u.k === k);
        if (data && data.t === t) delete next[k]; else if (!data && t === "hide") delete next[k]; else next[k] = t;
        saveOwn(next, t === "hide" ? `${champName(k)} 已拿掉，` : `${champName(k)} 改成 ${t} 級，`); };
      const tiers = ["S", "A", "B", "C"].map((t) => {
        const us = byOwnerOrder(units.filter((u) => u.t === t), ownO()?.[t]);
        if (!us.length && !own) return null;
        return h("div", { class: "ep-t", "data-tier": t }, h("span", { class: "ep-tl t-" + t }, t),
          h("div", { class: "ep-us" }, us.length ? null : h("span", { class: "ep-none xs muted" }, "拖棋子到這一級"), us.map((u) => h("span", { class: "ep-uc" + (own && u.own ? " own" : "") + (own && EP_SEL === u.k ? " sel" : ""), tabindex: "0", "data-k": u.k,
            onclick: own ? () => { EP_SEL = EP_SEL === u.k ? null : u.k; draw(); } : null,
            "data-tip": u.add ? `${champName(u.k)}（${CH[u.k]?.cost ?? "?"} 費）：巧克力加的` : `${champName(u.k)}（${CH[u.k]?.cost ?? "?"} 費）：回合勝率 ${pc(u.wr)}，比同等級${u.d >= 0 ? "高" : "低"} ${Math.abs(u.d).toFixed(1)}%；名次 ${u.avg.toFixed(2)}；${u.n} 場 ${u.r} 回合${u.s2 >= 0.05 ? `，${pc(u.s2)} 的回合是兩星` : ""}${st.id === "2" && CH[u.k]?.cost >= 3 ? "。2 階段的三費要抽到才有，抽到就上" : ""}` },
            icon("champion", u.k, "sm"), u.add ? h("span", { class: "ep-d" }, "—") : h("span", { class: "ep-d " + (u.d > 0 ? "good" : u.d < 0 ? "bad" : "") }, sgn(u.d))))));
      }).filter(Boolean);
      if (own) tiers.push(h("div", { class: "trx-own" },
        EP_SEL ? [h("span", { class: "xs" }, `站主：把 ${champName(EP_SEL)} 放到`), ["S", "A", "B", "C"].map((t) => h("button", { type: "button", class: "btn sm ghost", onclick: () => setUnit(EP_SEL, t) }, t)),
          h("button", { type: "button", class: "btn sm ghost", onclick: () => setUnit(EP_SEL, "hide") }, "拿掉"), h("button", { type: "button", class: "linkbtn", onclick: () => { EP_SEL = null; draw(); } }, "取消")]
          : h("span", { class: "xs" }, `站主：按住棋子拖到別的級數或位置（手機長按再拖）；點棋子可以拿掉（只改${st.label}這一頁）`),
        h("button", { type: "button", class: "btn sm ghost", onclick: () => openPicker(`前期過渡 ${st.label}：加棋子到單卡強度`, champGroups(new Set(units.map((u) => u.k))), (k) => { EP_SEL = null; saveOwn({ ...(ownT() || {}), [k]: "B" }, `${champName(k)} 加到 B 級（點它可以再改），`); }) }, "＋加棋子"),
        Object.keys(ov).length || ownO() ? h("button", { type: "button", class: "linkbtn", onclick: () => saveOwn({}, "已恢復成資料算的。", null) }, "恢復資料算的") : null));
      panel.append(h("div", { class: "ep-cols" },
        h("section", { class: "ep-sec" }, h("h3", null, ui("early.boards", "過渡版面排行")),
          h("p", { class: "ep-hint" }, `盤上有這 ${st.core} 隻（不看星數）的回合都算，至少 ${st.min} 場才排；右邊淡色的是常一起上場的牌。照勝率排，這個階段平均 ${pc(st.avgWr)}。`), bl),
        h("section", { class: "ep-sec" }, h("h3", null, ui("early.units", "單卡強度")),
          h("p", { class: "ep-hint" }, "這張卡在場上的回合，跟同一回合、同等級的人比，勝率高或低多少（等級高本來就比較會贏，所以只跟同等級比）。會被同隊的牌影響，當參考；滑過或點一下看場數。"),
          tiers.length ? tiers : h("p", { class: "empty" }, "樣本還不夠。"))));
      EP_SAVE = (lay, k) => {
        if (!lay) { draw(); return; }
        const t = Object.keys(lay).find((x) => lay[x].includes(k));
        return saveOwn(unitTierFromLayout(lay, st.units || [], ownT()), `${champName(k)} 放到 ${t} 級，順序已存，`, lay);
      };
    };
    let EP_SAVE = () => {};
    unitTierDrag(panel, (lay, k) => EP_SAVE(lay, k));
    draw();
    return panel;
  }
  /* 站主 2026-11-27「每個陣容都要新增3、4、5、6等級的常見過渡，跟常見棋子排名t度表，t度表排序要綜合出場率跟名次」
     選擇：3～6 等各一張棋子 T 度表；場數少照樣放、標場數。資料：高手 PBE 對局（MetaTFT App 錄的每一回合），Fable 5.2 設計算法（tools/s19_trans.py）。 */
  const TR_LV = {};  // 每套目前看的等級
  function transBox(c) {
    const T = c.trans;
    if (!T?.levels?.some((l) => l.n)) return null;
    const box = h("div", { class: "trx" });
    const pc = (v) => Math.round(v * 100) + "%";
    const unitIco = (k, s) => h("span", { class: "cu" }, h("span", { class: "stars" }, s > 1 ? "★".repeat(s) : ""), icon("champion", k, "sm"));
    const few = (n) => n < (T.fewAt || 15);
    // 站主 2026-11-27「你左邊的陣容要標羈絆出來」→ 每組版面下面一排羈絆圖示（只列有開的，跟棋盤一樣用 traitBadges）
    const boardTraits = (u) => { const a = traitsOf(u.map(([k, s]) => ({ key: k, star: s, items: [] }))).filter((t) => t.on).map(({ k, n }) => ({ k, n }));
      return a.length ? traitBadges(activeTraits(Object.fromEntries(a.map((t) => [t.k, t.n]))), { cls: "trx-tr", px: 15 }) : null; };
    // 站主 2026-11-27「要讓我能調整T度表」：站主在預覽站改的存資料庫 edits 的 trans19:<陣容id>（units＝{棋子: "S"|"A"|"B"|"C"|"hide"}）；
    // 上線時寫進 site-data 的 comps[].trans.ownerT，正式站照這個排。沒改過的照資料算的。
    const ownT = () => { const e = O.edits?.["trans19:" + c.id]; return e && e.units ? e.units : e || O.on ? null : T.ownerT || null; };
    const ownO = () => { const e = O.edits?.["trans19:" + c.id]; return e ? e.order || null : O.on ? null : T.ownerO || null; };
    const unitsOf = () => {
      const ov = ownT() || {};
      const base = (T.units || []).map((u) => (ov[u.k] ? { ...u, t: ov[u.k], own: true } : u)).filter((u) => u.t !== "hide");
      const add = Object.entries(ov).filter(([k, t]) => t !== "hide" && !base.some((u) => u.k === k)).map(([k, t]) => ({ k, t, own: true, add: true }));
      return [...base.filter((u) => !u.own), ...base.filter((u) => u.own), ...add];
    };
    const saveOwn = async (next, msg, order = ownO()) => {
      const key = "trans19:" + c.id, empty = !Object.keys(next).length && !order;
      const doc = empty ? null : { key, units: next, ...(order ? { order } : {}), before: "", after: Object.entries(next).map(([k, t]) => k + ":" + t).join(","), note: "S19 陣容 3～6 等棋子 T 度表（上線時寫進 comps[].trans.ownerT／ownerO）", at: new Date().toISOString(), where: location.hash || "#home" };
      try { if (doc) await O.db.doc("edits/" + docId(key)).set(doc); else await O.db.doc("edits/" + docId(key)).delete(); O.edits[key] = doc;
        ownerNotice(msg + (doc ? "下次更新正式站會一起上線。" : "")); TR_SEL = null; draw(); }
      catch (err) { ownerNotice("儲存失敗：" + (err?.message || "請再試一次")); draw(); }
    };
    const setUnit = (k, t) => { const next = { ...(ownT() || {}) }; const data = (T.units || []).find((u) => u.k === k);
      if (data && data.t === t) delete next[k]; else if (!data && t === "hide") delete next[k]; else next[k] = t;
      saveOwn(next, t === "hide" ? `${champName(k)} 已拿掉，` : `${champName(k)} 改成 ${t} 級，`); };
    let TR_SEL = null;
    const tierRows = () => {
      const units = unitsOf(), own = O.on && O.db;
      const rows = ["S", "A", "B", "C"].map((t) => {
        const us = byOwnerOrder(units.filter((u) => u.t === t), ownO()?.[t]);
        if (!us.length && !own) return null;
        return h("div", { class: "ep-t", "data-tier": t }, h("span", { class: "ep-tl t-" + t }, t),
          h("div", { class: "ep-us" }, us.length ? null : h("span", { class: "ep-none xs muted" }, "拖棋子到這一級"), us.map((u) => h("span", { class: "ep-uc" + (own && u.own ? " own" : "") + (own && TR_SEL === u.k ? " sel" : ""), tabindex: "0", "data-k": u.k,
            onclick: own ? () => { TR_SEL = TR_SEL === u.k ? null : u.k; draw(); } : null,
            "data-tip": u.add ? `${champName(u.k)}（${CH[u.k]?.cost ?? "?"} 費）：巧克力加的` : `${champName(u.k)}（${CH[u.k]?.cost ?? "?"} 費）：3～6 等平均 ${pc(u.share)} 的時間在場上；有放的場平均名次 ${u.avg.toFixed(2)}（這套平均 ${(T.avg ?? 0).toFixed(2)}）；${u.n} 場${u.s2 >= 0.05 ? `，${pc(u.s2)} 有升到兩星以上` : ""}` },
            icon("champion", u.k, "sm"), h("span", { class: "ep-d" }, u.share != null ? pc(u.share) : "—")))));
      }).filter(Boolean);
      const out = rows.length ? rows : [h("p", { class: "empty" }, "樣本還不夠。")];
      if (own) {
        const ov = ownT();
        out.push(h("div", { class: "trx-own" },
          TR_SEL ? [h("span", { class: "xs" }, `站主：把 ${champName(TR_SEL)} 放到`), ["S", "A", "B", "C"].map((t) => h("button", { type: "button", class: "btn sm ghost", onclick: () => setUnit(TR_SEL, t) }, t)),
            h("button", { type: "button", class: "btn sm ghost", onclick: () => setUnit(TR_SEL, "hide") }, "拿掉"), h("button", { type: "button", class: "linkbtn", onclick: () => { TR_SEL = null; draw(); } }, "取消")]
            : h("span", { class: "xs" }, "站主：按住棋子拖到別的級數或位置（手機長按再拖）；點棋子可以拿掉"),
          h("button", { type: "button", class: "btn sm ghost", onclick: () => openPicker(`${c.name}：加棋子到 3～6 等 T 度表`, champGroups(new Set(units.map((u) => u.k))), (k) => { TR_SEL = null; const next = { ...(ownT() || {}), [k]: "B" }; saveOwn(next, `${champName(k)} 加到 B 級（點它可以再改），`); }) }, "＋加棋子"),
          (ov && Object.keys(ov).length) || ownO() ? h("button", { type: "button", class: "linkbtn", onclick: () => saveOwn({}, "已恢復成資料算的。", null) }, "恢復資料算的") : null));
      }
      return out;
    };
    const draw = () => {
      const lvs = T.levels.filter((l) => l.n);
      const L = lvs.find((l) => l.lv === TR_LV[c.id]) || lvs.find((l) => l.lv === 4) || lvs[0]; TR_LV[c.id] = L.lv;
      box.textContent = "";
      box.append(h("p", { class: "ep-note small" }, ui("trans.note", T.note || "高手實際對局裡，打這套的人在 3～6 等場上擺的牌（每場拿那個等級升等前最後一盤）。T 度表是 3～6 等一起算，出場率加名次一起排，場數都標在旁邊，場數少的巧克力建議看看就好、不要照抄。追三星的賭狗場巧克力都拿掉了，這裡只算正常升等的打法；賭狗陣容只看追同一組三星的場，6 等盤是追完三星的樣子。"),
        " ", h("span", { class: "muted" }, `${T.games} 場、${T.players} 位高手${T.label ? `（${T.label}）` : ""}`), few(T.games) ? [" ", h("b", { class: "tag few" }, `樣本少：${T.games} 場`)] : null));
      // 站主 2026-11-27「阿璃這個怎麼沒資料，你能不能用類似的陣容或是出裝去找規律」→ Fable 5.2 借場規則（自己不到 30 場才借）
      if (T.borrowed) box.append(h("p", { class: "ep-note small trx-borrow" }, h("b", { class: "tag watch" }, "借相近對局"), " ",
        `這套自己 ${T.own} 場，巧克力先拿最後成型差不多的對局補了 ${T.borrowed} 場${T.borrowFrom?.length ? `（主要來自 ${T.borrowFrom.join("、")}）` : ""}，當參考看就好。`));
      box.append(h("div", { class: "ep-cols" },
        h("section", { class: "ep-sec" }, h("h4", null, "各等級常見版面"),
          h("div", { class: "ep-seg", role: "group", "aria-label": "選等級" }, lvs.map((l) => h("button", { type: "button", "aria-pressed": l.lv === L.lv ? "true" : "false",
            onclick: () => { TR_LV[c.id] = l.lv; track("trans", c.id + ":" + l.lv); draw(); } }, `${l.lv} 等`, h("span", { class: "xs" }, `${l.n} 場${l.low ? "・少" : ""}`)))),
          h("p", { class: "ep-hint" }, T.boardHint || "一場只算一次；百分比＝這套的場有幾成在這個等級放過這組牌，淡色的是彈性位。下面是這組牌開的羈絆。"),
          h("ol", { class: "ep-bl" }, L.boards?.length ? L.boards.map((b, i) => h("li", { class: "ep-b" },
            h("span", { class: "ep-rk" }, i + 1),
            h("span", { class: "trx-bu" },
              // hit＝這群盤裡每隻實際在場的比例；不到六成的是彈性位，畫淡一點（Fable 5.2 建議）
              h("span", { class: "ep-u" }, b.u.map((x, j) => [x, b.hit?.[j] ?? 1]).sort((x, y) => (y[1] >= 0.6) - (x[1] >= 0.6) || (y[0][1] || 1) - (x[0][1] || 1)).map(([[k, s], f]) => {
                  const el = unitIco(k, s); if (f < 0.6) el.classList.add("flex"); el.setAttribute("data-tip", `${champName(k)}：這組盤 ${pc(f)} 的場有放`); return el; }),
                b.alt?.length ? h("span", { class: "ep-w", "data-tip": "也常換成：" + b.alt.map(([k, n]) => `${champName(k)}（${n} 場）`).join("、") }, h("span", { class: "ep-plus", "aria-hidden": "true" }, "／"), b.alt.map(([k]) => icon("champion", k, "xs"))) : null),
              boardTraits(b.u)),
            h("span", { class: "ep-s" }, h("b", null, pc(b.share)), h("span", null, `名次 ${b.avg.toFixed(2)}`), h("span", null, `${b.n} 場`))))
            : h("li", { class: "empty" }, "這個等級還沒有重複出現的版面。"))),
        h("section", { class: "ep-sec" }, h("h4", null, "3～6 等棋子 T 度表"),
          h("p", { class: "ep-hint" }, T.unitHint || `3～6 等一起算${T.allN ? `（${T.allN} 場）` : ""}：常放、放了名次又好的排前面。頭像下面是 3～6 等平均出場率，滑過或點一下看名次和場數。`),
          tierRows())));
    };
    unitTierDrag(box, (lay, k) => {
      if (!lay) { draw(); return; }
      const t = Object.keys(lay).find((x) => lay[x].includes(k));
      return saveOwn(unitTierFromLayout(lay, T.units || [], ownT()), `${champName(k)} 放到 ${t} 級，順序已存，`, lay);
    });
    draw();
    return box;
  }
  let TB_LANE = "normal";  // T 度表目前的分頁（站主 2026-11-06：三個分區各自一頁）
  function renderTiers() {
    const root = $("#tiers"); root.textContent = "";
    root.classList.toggle("tdrag", !!O.tmode);
    $("#tierlist > p.small")?.remove();
    const pool = tierPool();
    const ids = new Set(pool.filter((c) => !c.hidden || O.tmode).map((c) => c.id));
    // 分支收進主陣容卡片（站主 2026-11-04：分支不要佔一大格）；主陣容不在表上時，分支自己一張卡
    const isChip = (c) => !O.tmode && c.baseOf?.some((b) => ids.has(b.id) && pool.find((x) => x.id === b.id && !x.hidden));
    const shown = pool.filter((c) => (O.tmode || !c.hidden) && !isChip(c));
    // 站主 2026-12-13：盤跟實戰對不上的陣容列一張清單給站主自己決定（只在預覽站站主模式；資料在 edits 的 todo19，由 tools/s19_record_check.py 產生）
    const todo = O.on && S19 ? O.edits?.todo19 : null;
    if (todo?.after?.length) root.append(h("details", { class: "card owner-todo" },
      h("summary", {}, h("b", {}, `站主待決定：盤跟實戰對不上（${todo.after.length} 套）`), h("span", { class: "small muted" }, `　${todo.checked || ""} 檢查；只有你看得到`)),
      h("p", { class: "small" }, "每套寫哪一等、哪隻、實戰幾 %。點陣容名進去，往下到「研究盤」可以按「換成這張」；你的盤不會自己被換。"),
      h("ul", { class: "small" }, ...todo.after.map((t) => h("li", {},
        h("a", { href: "#" + slug(t.id) }, h("b", {}, t.name)), ` （${t.tier || "研究中"}｜${t.games} 場｜${t.owner ? "你的盤" : "程式算的盤"}）`,
        h("ul", {}, ...(t.lines || []).map((x) => h("li", {}, x))))))));
    if (D.inference) root.append(h("div", { class: "tb-infer small" }, h("b", { class: "tag infer" }, "推測"), " ",
      ui("tier.infer", `${D.inference.patch} 剛上線，先用 ${D.inference.basePatch} 的高手資料加上 ${D.inference.patch} 改動推測：↑ 變強、↓ 變弱，「原B」是推測前的評級。改版 ${D.inference.hours} 小時後、對局夠多就改用 ${D.inference.patch} 的資料。`)));
    // 站主 2026-11-19：「評級怎麼來的不用寫出來在正式站，不就跟s18一樣嗎」→ S19 也不寫評級說明
    else root.append(h("p", { class: "tb-legend small" }, h("b", null, ui("tier.legendHead", "下限與上限：")), ui("tier.legend", "逆風選下限高的，順風選上限高的。"),
      h("span", { class: "lv-scale", "aria-label": "分五級，由好到差" }, ["很高", "高", "中", "低", "很低"].map(lvTag))));
    // 站主 2026-11-06：數據很好但樣本很少的陣容，在 T 度表最下面另開一列「研究中」（站主調 T 表時不顯示）
    const watch = O.tmode ? [] : D.comps.filter((c) => c.watch && !ids.has(c.id) && !c.hidden).map((c) => (c.lane ? c : { ...c, lane: c.conditional ? "conditional" : "normal" }));
    const lanes = LANES.filter((l) => O.tmode || shown.some((c) => c.lane === l.id) || watch.some((c) => c.lane === l.id));
    const rows = ["S", "A", "B", "C"].filter((t) => O.tmode || shown.some((c) => c.tier === t));
    if (O.tmode || shown.some((c) => !c.tier)) rows.push("?");
    if (!shown.length) {
      root.append(h("p", { class: "empty" }, "目前沒有通過樣本門檻的陣容，因此不顯示評級。資料接入並通過檢查後會自動出現。"));
      if (O.tmode) root.append(ownerTierBar());
      return;
    }
    // 站主 2026-11-06：「9等五費跟條件陣容不要放在跟普通的放在一起，每個自己弄個分頁，我電腦一個頁面要能看完全部的陣容」
    // → 三個分區各一個分頁；分頁裡每個評級一列，卡片由左往右照順序排（站主前一句：「不要弄成兩行，看不出從左往右還是從上往下」）。
    // 站主調 T 表時三個分區全部攤開，方便搬來搬去。
    if (!lanes.some((l) => l.id === TB_LANE) && !(TB_LANE === "early" && EARLY_ON())) TB_LANE = lanes[0].id;
    const tabs = h("div", { class: "tb-tabs", role: "tablist", "aria-label": "陣容分區" });
    const panels = [];
    for (const l of lanes) {
      const n = shown.filter((c) => c.lane === l.id).length;
      const grid = h("div", { class: "tbx", role: "table", "data-lane": l.id, "aria-label": `${uiStr(`lane.${l.id}`, l.label)} T 度表：每一列是一個評級，由左往右排` });
      for (const t of rows) {
        const cs = shown.filter((c) => c.lane === l.id && (t === "?" ? !c.tier : c.tier === t)).sort(cellSort);
        if (!cs.length && !O.tmode) continue;
        grid.append(h("div", { class: "tb-tier t-" + (t === "?" ? "Q" : t), role: "rowheader" }, t === "?" ? "未分級" : t),
          h("div", { class: "tb-cell", role: "cell", "data-lane": l.id, "data-tier": t }, cs.length ? cs.map((c) => tcard(c, pool)) : h("span", { class: "tb-none", "aria-label": "沒有" }, "—")));
      }
      const ws0 = watch.filter((c) => c.lane === l.id).sort((a, b) => a.watch.rank - b.watch.rank);
      // 站主 2026-11-25：英雄增幅「很爛數據很少也要標出來」→ 不受研究中每區 4 套的限制
      const ws = [...ws0.slice(0, 4), ...ws0.slice(4).filter((c) => c.heroAug)];  // 站主規格：電腦一個畫面看完一個分區 → 研究中每區只列最有希望的 4 套
      if (ws.length) grid.append(h("div", { class: "tb-tier t-R", role: "rowheader", id: "tier-watch-" + l.id }, "研究中"),
        h("div", { class: "tb-cell watch", role: "cell", "data-lane": l.id, "data-tier": "R" }, ws.map(wcard)));
      const panel = h("div", { class: "tb-panel", role: "tabpanel", "data-lane": l.id, id: "tbp-" + l.id },
        O.tmode ? h("h3", { class: "tb-ptitle" }, uiStr(`lane.${l.id}`, l.label)) : null,
        S19 && !O.tmode && l.id === "conditional" ? h("div", { class: "em-strip" }, h("p", null, h("b", null, "手上有徽章？"), "點它，看你原本那套戴不戴得上。"), embPick(null, true)) : null, grid,
        ws.length ? h("details", { class: "tb-watch-note small" }, h("summary", null, h("b", { class: "tag watch" }, "研究中"), " 是什麼？"),
          ui("tier.watch", `數據很好、但樣本還少，還沒正式評級，先列最有希望的幾套給你參考。下限、上限已經往全站平均拉過，場數越少越容易看走眼；點進去看棋盤、裝備和均名。樣本夠了會自動進 T 度表。`)) : null);
      panel.hidden = !O.tmode && l.id !== TB_LANE;
      panels.push(panel);
      tabs.append(h("button", { type: "button", role: "tab", class: "tb-tab", "data-lane": l.id, "aria-controls": "tbp-" + l.id, "aria-selected": l.id === TB_LANE ? "true" : "false",
        onclick: () => {
          TB_LANE = l.id; track("lane", l.id);
          tabs.querySelectorAll(".tb-tab").forEach((b) => b.setAttribute("aria-selected", b.dataset.lane === l.id ? "true" : "false"));
          if (!O.tmode) panels.forEach((p) => { p.hidden = p.dataset.lane !== l.id; });
        } },
        h("span", { class: "tb-tl" }, h("b", null, ui(`lane.${l.id}`, l.label)), h("span", { class: "xs" }, ` ${n + ws.length}`)), h("span", { class: "tb-sub" }, ui(`lane.${l.id}.sub`, l.sub))));
    }
    if (EARLY_ON()) {
      const ep = earlyPanel(); ep.hidden = TB_LANE !== "early"; panels.push(ep);
      tabs.append(h("button", { type: "button", role: "tab", class: "tb-tab", "data-lane": "early", "aria-controls": "tbp-early", "aria-selected": TB_LANE === "early" ? "true" : "false",
        onclick: () => {
          TB_LANE = "early"; track("lane", "early");
          tabs.querySelectorAll(".tb-tab").forEach((b) => b.setAttribute("aria-selected", b.dataset.lane === "early" ? "true" : "false"));
          panels.forEach((p) => { p.hidden = p.dataset.lane !== "early"; });
        } },
        h("span", { class: "tb-tl" }, h("b", null, ui("lane.early", "前期過渡"))), h("span", { class: "tb-sub" }, ui("lane.early.sub", "7 等前用什麼撐血"))));
    }
    if (O.tmode) tabs.hidden = true;
    // 站主 2026-12-18「手動加入這個選項移到更方便點的地方，放在這裡很麻煩」：調 T 表時三個分區全部攤開，按鈕原本在最下面要捲很久 → 改放 T 表最上面
    if (O.tmode) root.append(h("div", { class: "tb-ownbar-top" }, ownerTierBar()));
    root.append(tabs, ...panels);
    if (O.tmode) tierDrag(root, pool);
  }
  // 站主 2026-11-25「你直接讓我可以移動這個框框調整位置，然後你要幫我自動對齊」：站主調 T 表時卡片直接拖。
  // 同一列拖＝換順序；拖到別的評級列／分區＝換評級／分區；放開自動排進格子（整列重新存順序）。手機長按 0.35 秒再拖。
  const TD = { st: null, root: null, pool: null, on: false };
  function tierDrag(root, pool) {
    TD.root = root; TD.pool = pool;
    if (TD.on) return; TD.on = true;
    const cells = () => [...TD.root.querySelectorAll(".tb-cell[data-tier]")].filter((x) => x.dataset.tier !== "R");
    const slotAt = (x, y) => {
      const cell = cells().find((c) => { const r = c.getBoundingClientRect(); return x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 8 && y <= r.bottom + 8; });
      if (!cell) return null;
      const cards = [...cell.querySelectorAll(":scope > .tc:not(.tc-ph)")];
      let i = cards.length;
      for (let k = 0; k < cards.length; k++) {
        const r = cards[k].getBoundingClientRect();
        if (y < r.top || (y <= r.bottom && x < r.left + r.width / 2)) { i = k; break; }
      }
      return { cell, ref: cards[i] || null };
    };
    const start = (st, x, y) => {
      st.moved = true;
      const el = st.el, r = el.getBoundingClientRect();
      st.ph = h("div", { class: "tc tc-ph", style: `height:${r.height}px` });
      el.after(st.ph);
      el.classList.add("tc-drag"); el.style.width = r.width + "px"; el.style.left = x - st.dx + "px"; el.style.top = y - st.dy + "px";
      document.body.append(el); document.body.classList.add("tdragging");
    };
    document.addEventListener("pointerdown", (ev) => {
      const el = ev.target.closest?.(".tdrag .tb-cell > .tc");
      if (!O.tmode || TD.busy || !el || el.classList.contains("tc-ph") || (ev.pointerType === "mouse" && ev.button !== 0)) return;
      const btn = ev.target.closest("button"); if (btn && !btn.classList.contains("tc-main")) return;   // 卡片主體（tc-main）可以拖，其他按鈕照常按
      if (ev.target.closest("a, select, input, label, textarea, .tc-own")) return;
      const r = el.getBoundingClientRect();
      TD.st = { el, id: el.dataset.id, cell0: el.parentElement, order0: [...el.parentElement.querySelectorAll(":scope > .tc")].map((x) => x.dataset.id), x0: ev.clientX, y0: ev.clientY, dx: ev.clientX - r.left, dy: ev.clientY - r.top, pid: ev.pointerId, moved: false, touch: ev.pointerType === "touch", armed: ev.pointerType !== "touch" };
      if (TD.st.touch) { const s0 = TD.st; s0.timer = setTimeout(() => { if (TD.st === s0) { s0.armed = true; navigator.vibrate?.(15); start(s0, s0.x0, s0.y0); } }, 350); }
    });
    document.addEventListener("click", (ev) => { if (TD.noClick && Date.now() - TD.noClick < 400) { ev.preventDefault(); ev.stopPropagation(); TD.noClick = 0; } }, true);
    document.addEventListener("dragstart", (ev) => { if (TD.st) ev.preventDefault(); });   // 圖片的原生拖曳會中斷（Fable 5.2 檢查）
    document.addEventListener("contextmenu", (ev) => { if (TD.st) ev.preventDefault(); });
    document.addEventListener("touchmove", (ev) => { if (TD.st?.moved) ev.preventDefault(); }, { passive: false });
    document.addEventListener("pointermove", (ev) => {
      const st = TD.st; if (!st || ev.pointerId !== st.pid) return;
      if (!st.moved) {
        if (Math.hypot(ev.clientX - st.x0, ev.clientY - st.y0) < 6) return;
        if (!st.armed) { clearTimeout(st.timer); TD.st = null; return; }   // 手機：還沒長按就滑＝捲動頁面
        start(st, ev.clientX, ev.clientY);
      }
      ev.preventDefault();
      st.el.style.left = ev.clientX - st.dx + "px"; st.el.style.top = ev.clientY - st.dy + "px";
      const s = slotAt(ev.clientX, ev.clientY);
      if (s) { s.cell.querySelector(":scope > .tb-none")?.remove(); s.ref ? s.ref.before(st.ph) : s.cell.append(st.ph); }
      if (ev.clientY < 70) scrollBy(0, -14); else if (ev.clientY > innerHeight - 70) scrollBy(0, 14);
    }, { passive: false });
    const end = async (ev) => {
      const st = TD.st; if (!st || ev.pointerId !== st.pid) return;
      TD.st = null; clearTimeout(st.timer);
      if (!st.moved) return;
      TD.noClick = Date.now();   // 放開時那一下 click 不要當成點進陣容
      document.body.classList.remove("tdragging");
      st.el.classList.remove("tc-drag"); st.el.style.cssText = "";
      const cell = st.ph.parentElement; st.ph.replaceWith(st.el);
      if (ev.type === "pointercancel" || !cell) { renderTiers(); return; }
      const lane = cell.dataset.lane, tier = cell.dataset.tier, pool = TD.pool;
      const me = pool.find((x) => x.id === st.id); if (!me) { renderTiers(); return; }
      const order = [...cell.querySelectorAll(":scope > .tc")].map((x) => x.dataset.id);
      // 放回原位＝不存；有評級的卡丟進「未分級」列＝彈回不存（Fable 5.2 檢查）
      if (cell === st.cell0 && order.join() === st.order0.join()) { renderTiers(); return; }
      if (tier === "?" && st.cell0.dataset.tier !== "?") { renderTiers(); ownerNotice("「未分級」不能拖進去；要拿掉評級請用卡片下面的選單或「恢復成 Claude 算的」。"); return; }
      // 隱藏的卡：同一列只換順序，拖到別的評級列才算換評級（會變回公開）
      const tierChg = tier !== "?" && cell !== st.cell0 && tier !== st.cell0.dataset.tier || (!me.hidden && tier !== "?" && tier !== me.tier), laneChg = lane && lane !== me.lane;
      TD.busy = true;
      try {
        await Promise.all(order.map((id, k) => {
          const x = pool.find((y) => y.id === id); if (!x) return null;
          const patch = { order: k };
          if (id === st.id) { if (tierChg) patch.tier = tier; if (laneChg) patch.lane = lane; }
          if (!x.custom && (x.ownerOrder ?? 999) === k && Object.keys(patch).length === 1) return null;
          return x.custom ? saveCustom({ ...O.custom.find((y) => y.id === id), ...patch }) : saveTier(id, { ...patch, orderIn: `${lane || me.lane}:${tier}` });
        }));
        renderTiers();
        ownerNotice(tierChg || laneChg ? `已把「${me.name}」移到${laneChg ? uiStr(`lane.${lane}`, (LANES.find((l) => l.id === lane) || {}).label || lane) + " " : ""}${tierChg ? tier + " 級" : ""}，順序已對齊。` : "已調整順序。");
      } catch (e) { renderTiers(); ownerNotice("儲存失敗：" + (e?.message || "請再試一次")); }
      finally { TD.busy = false; }
    };
    document.addEventListener("pointerup", end); document.addEventListener("pointercancel", end);
  }

  /* ---------- 隨手速查 ----------
     站主 2026-12-24「隨手速查為甚麼查阿姆姆沒有出現有阿姆姆的陣容，你再重新設計搜索機制，特定角色對運營陣容像84這種影響比較大，賭狗對裝備的要求比較大」
     舊版只認主C＋三隻代表棋子，坦克、副C、補位的都查不到，而且最多列 3 套。新版：
     1. 每套把所有等級的盤、可以替換、角色分工都算進來，這隻在這套做什麼就給多少分（主C＞主坦＞副C＞…＞補位），有這隻的陣容一定列得出來。
     2. 84／九等五費：來牌算得重、裝備算得輕；賭狗：裝備算得重，來牌只看要追三的那幾隻。 */
  let tab = "champ", q = "", qkKind = "all", qkMore = false;
  const QK = { roll: { label: "賭狗", u: 0.5, uKey: 1, i: 1.6, missU: 1, missI: 3 }, four: { label: "84", u: 1.5, uKey: 1.5, i: 0.7, missU: 4, missI: 0.6 }, nine: { label: "九等五費", u: 1.5, uKey: 1.5, i: 0.7, missU: 4, missI: 0.6 } };
  const QROLE = [["mainC", "主C", 10], ["tank", "主坦", 8], ["subC", "副C", 6], ["tank2", "副坦", 5], ["subC2", "第二副C", 4], ["tank3", "第三坦", 4], ["subC3", "第三副C", 3], ["subC4", "第四副C", 3]];
  const qkKindOf = (c) => (c.rerollLevel || (c.cats || []).includes("追三") ? "roll" : c.lane === "highroll" || mainLevel(c) >= 9 ? "nine" : "four");
  const qkTag = (c) => { const k = qkKindOf(c); if (TWO89[c.id]) return "8 等穩血再 95"; return k === "roll" ? (c.rerollCost ? `賭${"一二三四五"[c.rerollCost - 1]}費` : "賭狗") : QK[k].label; };
  const qkMemo = new Map();
  function qkProfile(c) {
    const old = qkMemo.get(c.id); if (old && old.b === c.boards) return old;
    const kind = qkKindOf(c), M = mainLevel(c), u = new Map(), it = new Map();
    const put = (k, w, why, key) => { if (!k || !CH[k]) return; const o = u.get(k); if (!o || o.w < w) u.set(k, { w, why, key: key || o?.key || false }); else if (key) o.key = true; };
    const onB = new Set(Object.values(c.boards || {}).flatMap((b) => champsOnly(b?.units).map((x) => x.key)));
    for (const [r, label, w] of QROLE) for (const k of [].concat(c.roles?.[r] || [])) put(k, onB.has(k) ? w : Math.min(w, 2), onB.has(k) ? label : label + "（盤上沒放，有些場會上）", r === "mainC" && onB.has(k));
    if (c.carrier) put(c.carrier, 10, "主C", true);
    for (const k of c.core || []) put(k, 5, "核心棋子");
    for (const [lv, b] of Object.entries(c.boards || {})) {
      const n = +lv.slice(2); if (!n || !b?.units) continue;
      for (const x of champsOnly(b.units)) {
        if (n === M) { const s3 = kind === "roll" && x.star >= 3; put(x.key, s3 ? 7 : 3, `${n} 等盤上場`, s3); if (s3) u.get(x.key).s3 = true; }
        else put(x.key, n > M ? 2.5 : 1.5, n > M ? `${n} 等補上` : `${n} 等先放`);
      }
    }
    // 有分工、但主圖上沒有的（例：7 等主圖沒有、8 等才補的副坦），寫出幾等上
    if (M) for (const [k, x] of u) { if (!onB.has(k) || champsOnly(c.boards["lv" + M].units).some((y) => y.key === k) || /等/.test(x.why)) continue;
      const l = Object.keys(c.boards).filter((b) => champsOnly(c.boards[b]?.units).some((y) => y.key === k)).map((b) => +b.slice(2)).sort((a, b) => a - b)[0]; if (l) x.why += `（${l} 等${l > M ? "補上" : "先放"}）`; }
    for (const [lv, l] of Object.entries(c.flex || {})) for (const x of l || []) for (const k of x.in || []) put(k, 1.5, `${lv.slice(2)} 等可以替換`);
    // 裝備：這套誰在帶、多常帶（三件組合的場數比例；沒有組合的用單件帶裝率；都沒有就用最重要／次重要裝備）
    const RW = (r) => (r === "主C" ? 1 : r === "主坦" ? 0.8 : r === "副C" ? 0.65 : 0.35);
    const iput = (k, f, who, role) => { const o = it.get(k); if (!o || o.f < f) it.set(k, { f, who, role }); };
    const src = c.itemModel?.length ? c : (c.itemsFrom && compById(c.itemsFrom)) || c;
    for (const m of src.itemModel || []) {
      const rw = RW(m.role), bs = (m.builds || []).filter((b) => b.items?.length), sum = bs.reduce((s, b) => s + (b.share || b.n || 0), 0);
      if (sum) { const f = {}; for (const b of bs) for (const k of new Set(b.items)) f[k] = (f[k] || 0) + (b.share || b.n || 0) / sum; for (const k in f) iput(k, Math.min(1, f[k] * 1.25) * rw, m.key, m.role); }
      else { const l = m.itemsOnly || [], mx = Math.max(...l.map((x) => x.rate || 0), 0); for (const x of l) if (mx) iput(x.key, (x.rate / mx) * 0.5 * rw, m.key, m.role); }
    }
    const g = src.items || {};
    [["top", 0.85], ["second", 0.45], ["extra", 0.2]].forEach(([r, f]) => (g[r] || []).forEach((x) => iput(x.key, f, c.carrier, "主C")));
    for (const x of champsOnly(c.boards?.["lv" + M]?.units)) for (const k of x.items || []) if (!/Emblem$/.test(k)) iput(k, 0.6 * (x.key === c.carrier ? 1 : 0.6), x.key, u.get(x.key)?.why || "帶裝");
    const p = { b: c.boards, kind, M, u, it }; qkMemo.set(c.id, p); return p;
  }
  function evaluate(c) {
    const P = qkProfile(c), W = QK[P.kind], hits = [], miss = [], reqState = [];
    let score = 0, unmet = 0;
    for (const r of c.required || []) {
      const ok = r.type === "emblem" ? S.cond.has(r.key) : (r.type === "champion" || r.type === "entry") ? S.champ.has(r.key) : r.type === "item" ? S.item.has(r.key) : false;
      reqState.push({ text: r.text, ok }); if (!ok) unmet++;
    }
    for (const k of S.champ) {
      const x = P.u.get(k); if (!x) { miss.push(["champion", k]); score -= W.missU; continue; }
      const cost = CH[k]?.cost || 1, mul = P.kind === "roll" ? (x.key || x.s3 ? W.uKey : W.u) : W.u * (cost >= 4 && x.w >= 3 ? 1.2 : 1);
      score += x.w * mul; hits.push({ kind: "champion", k, text: x.why + (x.s3 ? "・追三星" : ""), w: x.w * mul });
    }
    const ac = c.itemsFrom ? compById(c.itemsFrom) || c : c;
    for (const k of S.item) {
      const x = P.it.get(k);
      // 站主 2026-12-11「隨手速查怎麼沒有連接上神器跟陣容」：神器看這套實際拿的成績（評價 S／A 或名次變動 ≤ -0.3）
      const a = /^Artifact_/.test(k) ? (ac.arts19 || []).find((r) => r[0] === k) : null;
      if (a && (a[3] === "S" || a[3] === "A" || a[4] <= -0.3)) { const w = (a[3] === "S" ? 9 : 7) * Math.max(1, W.i); score += w; hits.push({ kind: "item", k, who: a[1], text: `評價 ${a[3]}、名次 ${fmtChg(a[4])}`, w }); continue; }
      if (!x || x.f < 0.06) { miss.push(["item", k]); score -= W.missI; continue; }
      const w = x.f * 8 * W.i; score += w; hits.push({ kind: "item", k, who: x.who, text: x.role + (x.f >= 0.4 ? "常帶" : x.f >= 0.15 ? "會帶" : "偶爾帶"), w });
    }
    if (S.comp.size) {   // 散件：先看能不能直接合出這套要的裝，不行再看用得到一半的
      const want = [...P.it].filter(([k, x]) => x.f >= 0.2 && (IT[k]?.recipe || []).length === 2 && !S.item.has(k)).sort((a, b) => b[1].f - a[1].f);
      const used = new Set(), full = want.filter(([k]) => { const [a, b] = IT[k].recipe; return a !== b && S.comp.has(a) && S.comp.has(b); });
      for (const [k, x] of full) { if (IT[k].recipe.some((r) => used.has(r))) continue; IT[k].recipe.forEach((r) => used.add(r)); const w = x.f * 8 * W.i; score += w; hits.push({ kind: "item", k, who: x.who, text: "散件夠，直接合", w }); }
      for (const cc of S.comp) { if (used.has(cc)) continue; const x = want.find(([k]) => IT[k].recipe.includes(cc)); if (x) { const w = x[1].f * 3 * W.i; score += w; hits.push({ kind: "item", k: cc, to: x[0], who: x[1].who, text: "可以合", w }); } else { miss.push(["item", cc]); score -= W.missI / 2; } }
    }
    for (const k of S.cond) {
      const t = (D.gamedata.emblems || []).find((e) => e.key === k)?.trait || k.replace(/Emblem$/, "");
      const b = (c.bonus || []).find((x) => x.type === "emblem" && x.key === k);
      if ((c.required || []).some((r) => r.key === k)) { score += 14; hits.push({ kind: "item", k, text: "有這個徽章才玩", w: 14 }); }
      else if (embRow(t, c.id) && embRow(t, c.id).k !== "bad") { const x = embRow(t, c.id), w = ({ wear: 9, swap: 8, real: 8, own: 8, late: 4, calc: 5 }[x.k] || 0) + (x.n >= 15 ? Math.max(-1, Math.min(3, -3 * (x.chg || 0))) : 0); score += w; hits.push({ kind: "item", k, text: embTxt(x), w }); }
      else if (embRow(t, c.id)) { miss.push(["item", k]); score -= 3; }
      else if (b) { score += 8; hits.push({ kind: "item", k, text: b.n ? `拿到更強（${b.n} 場、名次 ${fmtChg(b.chg)}）` : "拿到會更強", w: 8 }); }
      else { const n = P.M ? champsOnly(c.boards["lv" + P.M].units).filter((x) => (CH[x.key]?.traits || []).includes(t)).length : 0;
        if (n && n >= (TR[t]?.breakpoints || [99])[0]) { score += 3; hits.push({ kind: "item", k, text: `這套本來就開${traitName(t)}`, w: 3 }); } else { miss.push(["item", k]); score -= 1; } }
    }
    hits.sort((a, b) => b.w - a.w);
    return { c, P, score: score + ({ S: 4, A: 3, B: 1.5, C: 0 }[c.tier] ?? -1), hits, miss, reqState, unmet };
  }
  const qkSets = () => [["champ", "champion"], ["item", "item"], ["comp", "item"], ["cond", "item"]];
  const qkName = (set, k) => set === "champ" ? champName(k) : set === "comp" ? (D.gamedata.components.find((c) => c.key === k)?.zh || k) : itemName(k);
  const qkArts = () => [...D.gamedata.items.filter((i) => i.kind === "artifact"), ...(D.gamedata.extraItems || []).filter((i) => i.kind === "artifact")];
  function chip(set, key, kind, label, extra) {
    const on = S[set].has(key);
    return h("button", { class: "chip", type: "button", "aria-pressed": on ? "true" : "false",
      onclick: () => { on ? S[set].delete(key) : S[set].add(key); if (!on) track("filter", set + ":" + key); renderPicker(); } },
      icon(kind, key, "sm"), label, extra);
  }
  // 一個搜尋框查全部：棋子、裝備、神器、散件、徽章，打羈絆或陣容名也找得到陣容
  function qkSearch() {
    const out = h("div", { class: "qk-sug" });
    const fill = (v) => {
      q = v; out.textContent = ""; const s = v.trim().toLowerCase(); if (!s) return;
      const m = (zh, en) => (zh || "").toLowerCase().includes(s) || (en || "").toLowerCase().includes(s);
      const pick = (set, k, kind, sub) => h("button", { type: "button", class: "chip", "aria-pressed": S[set].has(k) ? "true" : "false",
        onclick: () => { if (!S[set].has(k)) track("filter", set + ":" + k); S[set].has(k) ? S[set].delete(k) : S[set].add(k); q = ""; renderPicker(); $("#picker-q")?.focus({ preventScroll: true }); } }, icon(kind, k, "sm"), qkName(set, k), sub ? h("small", { class: "muted" }, sub) : null);
      const L = [...D.gamedata.champions.filter((c) => m(champName(c.key), c.en)).map((c) => pick("champ", c.key, "champion", `${c.cost} 費`)),
        ...D.gamedata.components.filter((c) => m(c.zh, c.en)).map((c) => pick("comp", c.key, "item", "散件")),
        ...D.gamedata.items.filter((i) => (i.kind || "completed") === "completed" && m(itemName(i.key), i.en)).map((i) => pick("item", i.key, "item")),
        ...qkArts().filter((i) => m(itemName(i.key), i.en)).map((i) => pick("item", i.key, "item", "神器")),
        ...(D.gamedata.emblems || []).filter((e) => m(e.zh, e.en)).map((e) => pick("cond", e.key, "item"))].slice(0, 18);
      const cs = D.comps.filter((c) => c.status === "ready" && !c.hidden && m(c.name)).sort((a, b) => TORD(a) - TORD(b)).slice(0, 8);
      if (L.length) out.append(h("div", { class: "chips" }, L));
      if (cs.length) out.append(h("p", { class: "qk-sc small" }, h("span", { class: "muted" }, "陣容："), cs.map((c) => h("a", { href: "#" + slug(c.id) }, c.name))));
      if (!L.length && !cs.length) out.append(h("p", { class: "small muted" }, "找不到，換個字試試（要用台服名稱）。"));
    };
    const inp = h("input", { id: "picker-q", class: "search", type: "search", autocomplete: "off", placeholder: "打名字找：阿姆姆、石像鬼、心鋼…", "aria-label": "搜尋棋子、裝備、徽章或陣容", value: q,
      oninput: (e) => { if (!e.isComposing) fill(e.target.value); }, oncompositionend: (e) => fill(e.target.value) });
    fill(q); return [inp, out];
  }
  function renderPicker() {
    const tabs = [["champ", "來牌"], ["item", "成裝、神器"], ["comp", "散件"], ["cond", "徽章"]];
    const tb = $("#picker-tabs"); tb.textContent = "";
    for (const [k, l] of tabs) tb.append(h("button", { type: "button", role: "tab", "aria-selected": tab === k ? "true" : "false",
      onclick: () => { tab = k; renderPicker(); } }, l, S[k].size ? `（${S[k].size}）` : ""));
    let sb = $("#picker-sb"); if (!sb) { sb = h("div", { id: "picker-sb" }); tb.closest(".picker").prepend(sb); }
    sb.replaceChildren(...qkSearch());
    const body = $("#picker-body"); body.textContent = "";
    if (tab === "comp") body.append(h("div", { class: "chips" }, D.gamedata.components.map((c) => chip("comp", c.key, "item", c.zh))));
    if (tab === "item") {
      body.append(h("div", { class: "chips" }, D.gamedata.items.filter((i) => (i.kind || "completed") === "completed").map((i) => chip("item", i.key, "item", itemName(i.key), unverifiedMark(i.nameStatus)))),
        h("div", { class: "costhead" }, "神器"), h("div", { class: "chips" }, qkArts().map((i) => chip("item", i.key, "item", itemName(i.key)))));
    }
    if (tab === "champ") for (const cost of [...new Set(D.gamedata.champions.map((c) => c.cost))].filter(Boolean).sort((a, b) => a - b))
      body.append(h("div", { class: "costhead" }, `${cost} 費`), h("div", { class: "chips" }, D.gamedata.champions.filter((c) => c.cost === cost).map((c) => chip("champ", c.key, "champion", champName(c.key)))));
    if (tab === "cond") {
      const em = (D.gamedata.emblems || []).length ? D.gamedata.emblems.map((e) => e.key) : D.gamedata.traits.filter((t) => t.kind !== "unique").map((t) => t.key + "Emblem");
      body.append(h("p", { class: "small muted" }, "選你已經拿到的徽章（轉職）。"), h("div", { class: "chips" }, em.map((k) => chip("cond", k, "item", itemName(k)))));
    }
    renderResult(); $("#hq")?._draw();
  }
  function renderResult() {
    const box = $("#picker-result"); box.textContent = "";
    box.classList.toggle("has", Object.values(S).some((s) => s.size));
    const picked = qkSets().flatMap(([s, kind]) => [...S[s]].map((k) => [s, k, kind]));
    const head = h("div", { class: "selected-line" }, h("b", null, "目前條件："));
    if (!picked.length) head.append(h("span", { class: "muted small" }, "還沒選。打名字，或點棋子、裝備、散件、徽章。"));
    for (const [set, k, kind] of picked) head.append(h("button", { class: "chip", type: "button", "aria-pressed": "true", "aria-label": "拿掉" + qkName(set, k), onclick: () => { S[set].delete(k); renderPicker(); } }, icon(kind, k, "xs"), qkName(set, k)));
    if (picked.length) head.append(h("button", { class: "btn ghost", type: "button", onclick: () => { for (const s of Object.values(S)) s.clear(); q = ""; qkMore = false; track("filter", "clear"); renderPicker(); } }, "全部清除"));
    box.append(head);
    if (!picked.length) { box.append(h("p", { class: "small muted" }, "84 和九等五費看你來了什麼牌，賭狗看你有什麼裝備，排序會照這個算。")); return; }

    const okc = (c) => !c.hidden && c.status === "ready" && c.tier;
    const evals = D.comps.filter(okc).map(evaluate).filter((e) => e.hits.length);
    // 只選了來牌時，有這隻的一定列；同時選了別的，照分數排
    const by = (a, b) => b.score - a.score || TORD(a.c) - TORD(b.c) || (a.c.rank ?? 99) - (b.c.rank ?? 99);
    const rec = evals.filter((e) => e.unmet === 0).sort(by), blocked = evals.filter((e) => e.unmet > 0).sort(by);
    const cnt = (k) => rec.filter((e) => k === "all" || (k === "roll") === (e.P.kind === "roll")).length;
    for (const k of S.cond) { const t = EM[k]?.trait || k.replace(/Emblem$/, ""); box.append(h("a", { class: "em-go", href: "#emblem-" + t }, icon("item", k, "sm"), h("b", null, `${embName(t)}怎麼戴、要換誰，看整理好的 →`))); }
    if (rec.length) box.append(h("div", { class: "qk-bar" }, h("b", null, `${cnt("all")} 套對得上`),
      segCtl("陣容種類", [["all", "全部"], ["run", `運營 ${cnt("run")}`, "84 和九等五費"], ["roll", `賭狗 ${cnt("roll")}`]], qkKind, (v) => { qkKind = v; qkMore = false; renderResult(); })));

    const ad = [...S.item].filter((k) => AD.has(k)), ap = [...S.item].filter((k) => AP.has(k));
    if (ad.length && ap.length) box.append(h("p", { class: "small warn" }, `物理裝（${ad.map(itemName).join("、")}）和法系裝（${ap.map(itemName).join("、")}）通常不會在同一隻身上，一邊給主C、另一邊給副C。`));
    const show = rec.filter((e) => qkKind === "all" || (qkKind === "roll") === (e.P.kind === "roll"));
    show.slice(0, qkMore ? 999 : 6).forEach((e) => box.append(recCard(e)));
    if (!show.length) box.append(h("p", { class: "empty" }, rec.length ? "這一類沒有對得上的，切到「全部」看看。" : blocked.length ? "普通局沒有對得上的，下面是要有條件才玩的。" : "T 度表上沒有用到這些的陣容，拿掉一個條件再看看。"));
    if (!qkMore && show.length > 6) box.append(h("button", { type: "button", class: "btn ghost qk-more", onclick: () => { qkMore = true; renderResult(); } }, `再看 ${show.length - 6} 套`));
    if (blocked.length) box.append(h("details", { class: "qk-blk", open: !rec.length || null }, h("summary", null, `要有條件才玩的（${blocked.length} 套）`), blocked.map((e) => recCard(e))));
  }
  function recCard(e) {
    const { c, P } = e, sw = c.switchTo || [], roll = P.kind === "roll", on = new Set([...S.champ]);
    const units = P.M ? champsOnly(c.boards["lv" + P.M].units) : [];
    const hit = (x) => h("span", { class: "qk-hit" }, icon(x.kind, x.k, "xs"), x.to ? ["→", icon("item", x.to, "xs")] : null, x.who ? ["→", icon("champion", x.who, "xs")] : null, h("span", null, x.kind === "champion" ? champName(x.k) + "：" : "", x.text));
    // 還缺什麼：賭狗先列主C 的裝備，運營先列還沒來的主C／主坦
    const bis = ((c.itemModel || []).find((m) => m.key === c.carrier)?.builds?.[0]?.items || (c.items?.top || []).map((x) => x.key)).filter((k) => !S.item.has(k)).slice(0, 3);
    const need = [...new Set([c.carrier, ...[].concat(c.roles?.tank || []), ...[].concat(c.roles?.subC || [])])].filter((k) => k && CH[k] && !S.champ.has(k)).slice(0, 3);
    const line = (label, kind, ks) => ks.length ? h("span", { class: "qk-need" }, h("small", null, label), ks.map((k) => icon(kind, k, "xs"))) : null;
    const needs = [line(roll ? "要追的" : "要等的牌", "champion", need), line("主C 裝備", "item", bis)];
    return h("div", { class: "qk" },
      h("a", { class: "qk-h", href: "#" + slug(c.id) }, icon("champion", compIcon(c), "sm"), h("b", null, c.name), c.tier ? h("b", { class: "tl t-" + c.tier, "aria-label": c.tier + " 級" }, c.tier) : null, h("span", { class: "qk-tag" }, qkTag(c))),
      e.reqState.length ? h("p", { class: "small" + (e.unmet ? " warn" : "") }, (e.unmet ? "要先有：" : "條件有了：") + e.reqState.map((r) => r.text.replace(/^入場條件：/, "")).join("；")) : null,
      h("div", { class: "qk-hits" }, e.hits.map(hit)),
      e.miss.length ? h("p", { class: "qk-miss xs muted" }, "這套用不到：", e.miss.map(([kind, k]) => kind === "champion" ? champName(k) : qkName("comp", k) !== k ? qkName("comp", k) : itemName(k)).join("、")) : null,
      units.length ? h("div", { class: "qk-b", "aria-label": `${P.M} 等盤` }, h("small", null, `${P.M} 等`), units.map((x) => h("span", { class: on.has(x.key) ? "on" : null }, icon("champion", x.key, "xs")))) : null,
      h("div", { class: "qk-needs" }, roll ? needs.reverse() : needs),
      sw.length ? h("details", { class: "small" }, h("summary", null, "不順時轉哪套"), sw.map((s) => h("p", null, h("a", { href: "#" + slug(s.id), onclick: () => track("switch", c.id + ">" + s.id) }, nameOf(s.id)), "：", s.when))) : null);
  }
  const nameOf = (id) => {
    const c = D.comps.find((x) => x.id === id);
    if (!c) { const y = O.on && O.custom.find((x) => x.id === id); return y?.name || id; }  // 手動加的陣容（還沒建置）也有名字
    const miss = (c.required || []).filter((r) => !(r.type === "emblem" ? S.cond.has(r.key) : (r.type === "champion" || r.type === "entry") ? S.champ.has(r.key) : S.item.has(r.key)));
    return c.name + (miss.length ? `（需要：${miss.map((r) => r.text).join("、")}）` : "");
  };

  /* ---------- 陣容清單與詳細頁 ---------- */
  // 陣容速查分類（站主 2026-11-04：常用、法系、物理、追三、95、條件等等）
  const CATS = ["全部", "常用", "追三", "95", "條件", "法系", "物理", "攻速"];
  let compCat = "全部";
  const LANE_ORDER = { normal: 0, conditional: 1, highroll: 2 };
  const TORD = (c) => { if (!S19) return "SAB".indexOf(c.tier || "B"); const i = "SABCD".indexOf(c.tier || "?"); return i < 0 ? 9 : i; };
  function renderCompList() {
    const box = $("#comp-list"); box.textContent = "";
    const order = D.comps.filter((c) => c.status === "ready").sort((a, b) => LANE_ORDER[a.lane || "normal"] - LANE_ORDER[b.lane || "normal"] || (a.conditional ? 1 : 0) - (b.conditional ? 1 : 0) || TORD(a) - TORD(b) || (a.rank ?? 99) - (b.rank ?? 99));
    const count = (k) => order.filter((c) => k === "全部" || (c.cats || []).includes(k)).length;
    const bar = h("div", { class: "tabs catbar", role: "tablist", "aria-label": "陣容分類" }, CATS.filter((k) => count(k)).map((k) =>
      h("button", { type: "button", role: "tab", "aria-selected": compCat === k ? "true" : "false", onclick: () => { compCat = k; track("cat", k); renderCompList(); } }, `${k === "95" ? "九等五費" : k}（${count(k)}）`)));
    box.parentElement.querySelector(".catbar")?.remove();
    box.before(bar);
    // 和 T 表同一種卡片（同樣的東西長得一樣），左上角多一個評級
    // 2026-12-22：照級別分列（跟 T 度表、小百科同一種索引欄），S18 照舊一整片
    const rows = {}; box.classList.toggle("by-tier", S19);
    const put = (c, card) => { if (!S19) return box.append(card);
      const t = c.tier || "未分級"; if (!rows[t]) { rows[t] = h("div", { class: "comp-list" }); }
      rows[t].append(card); };
    for (const c of order.filter((c) => compCat === "全部" || (c.cats || []).includes(compCat))) {
      const card = tcard(c, []);
      card.classList.add("tc-list");
      if (c.tier) card.querySelector(".tc-nm")?.prepend(h("b", { class: "tl t-" + c.tier, "aria-label": c.tier + " 級" }, c.tier));  // 2026-12-03：prepend(null) 會印出「null」字（沒評級的雷尼克頓艾希、古典梅爾）
      card.append(h("div", { class: "tc-cats" }, (c.cats || []).map((k) => h("span", { class: "cat" }, k === "95" ? "九等五費" : k))));
      put(c, card);
    }
    if (S19) for (const t of ["S", "A", "B", "C", "D", "未分級"]) if (rows[t]) box.append(h("div", { class: "cl-row" }, h("b", { class: "cl-t t-" + (t.length === 1 ? t : "na") }, t), rows[t]));
  }

  // 站主 2026-11-04：賭一費 5 等就要有盤面、賭二費 6 等、賭三費 7 等
  const rerollTitle = (c, M = c.ownerMain || c.rerollLevel) => `${M} 等盤面（賭${"一二三"[(c.rerollCost || 1) - 1]}費：${M} 等就要有這個盤面）`;
  // 站主 2026-11-06：「這是五等，所以應該是678」→ 主圖 5／6 等時，中間每一等的棋盤也算進來（升等要補一等一等列）
  const levelsOf = (c) => [...new Set([c.ownerMain, c.rerollLevel, ...[6, 7].filter((lv) => c.rerollLevel && lv > c.rerollLevel && c.boards?.["lv" + lv]?.status === "ok"),
    c.variantKind && c.boards?.lv7?.status === "ok" && c.rerollLevel !== 7 ? 7 : null, 8, 9])].filter(Boolean).sort((a, b) => a - b);
  /* ---------- 攻略頁棋盤：只放一張主圖，升等要補的、可以替換的放旁邊（站主 2026-11-04，參考 TFT Academy 的 Flex Units） ---------- */
  // 主圖人口：一費 5、二費 6、三費 7、四費 8（站主指定）；五費主C 放 9；沒有那張棋盤就退回 8／9
  const COST_LV = { 1: 5, 2: 6, 3: 7, 4: 8, 5: 9 };
  const boardOk = (c, lv) => c.boards?.["lv" + lv]?.status === "ok";
  // 站主 2026-11-13：主圖人口跟著站主放的棋子走（例：賭二費 6 等的主圖拿掉一隻＝5 人口），建置時放在 ownerMain
  // 站主 2026-12-05「上面明明畫了三隻 但佔位那邊卻沒有」：標題／卡片的代表棋子只放主圖棋盤上有的，不夠再用主圖上帶裝的補
  function coreShown(c, n, lead = []) {
    const mlv = c?.boards ? mainLevel(c) : null;
    const b = mlv ? c.boards["lv" + mlv] : null;
    const on = b ? new Set(keysOf(b)) : null;
    const extra = b ? champsOnly(b.units).filter((u) => (u.items || []).length).map((u) => u.key) : [];
    return [...new Set([...lead, c.carrier, ...(c.core || []), ...extra].filter(Boolean))].filter((k) => !on || lead.includes(k) || on.has(k)).slice(0, n);
  }
  function mainLevel(c) {
    if (c.ownerMain && boardOk(c, c.ownerMain)) return c.ownerMain;
    if (c.rerollLevel && boardOk(c, c.rerollLevel)) return c.rerollLevel;
    const want = COST_LV[CH[c.carrier]?.cost];
    if (want && boardOk(c, want)) return want;
    return [8, 9, 10, 7, 6, 5].find((lv) => boardOk(c, lv)) || null;  // 站主 2026-11-27「你就直接讓我能放十隻就好」：10 人口的盤也算
  }
  const keysOf = (b) => champsOnly(b?.units).map((u) => u.key);
  const msDiff = (a, b) => { const left = [...b]; return a.filter((k) => { const i = left.indexOf(k); if (i < 0) return true; left.splice(i, 1); return false; }); };
  // 同上，但回傳棋子本身（要帶裝備）：a 是棋子陣列，b 是代碼陣列
  const msDiffU = (a, b) => { const left = [...b]; return a.filter((u) => { const i = left.indexOf(u.key); if (i < 0) return true; left.splice(i, 1); return false; }); };
  // 站主 2026-11-09：「正確的意思是放這些都可以」→ 棋盤放的比人口多＝候選：
  // 和低一等的棋盤一樣的棋子＝固定，多出來的＝候選，挑（人口−固定）隻放，放哪隻都可以。低一等也是候選盤就用它的固定棋子比。
  const popU = (us) => champsOnly(us).reduce((n, u) => n + (CH[u.key]?.slots || 1), 0);
  function candOf(boards, L, depth = 0) {
    const b = boards?.["lv" + L];
    if (!b || b.status !== "ok" || depth > 4) return null;
    const cs = champsOnly(b.units);
    if (popU(cs) <= L) return null;
    const lv = Object.keys(boards).map((k) => +k.slice(2)).filter((x) => x < L && boards["lv" + x]?.status === "ok" && champsOnly(boards["lv" + x].units).length).sort((a, b) => b - a)[0];
    if (!lv) return null;
    const base = (candOf(boards, lv, depth + 1)?.fixed || champsOnly(boards["lv" + lv].units)).map((u) => u.key);
    const fixed = [], cands = [];
    for (const u of cs) { const i = base.indexOf(u.key); if (i >= 0) { base.splice(i, 1); fixed.push(u); } else cands.push(u); }
    const pick = L - popU(fixed);
    if (!fixed.length || pick < 1 || pick >= popU(cands)) return null;
    return { fixed, cands, pick, from: lv };
  }
  // 升等路線：主圖往上每一張棋盤和前一張比（只補＝升等要補；有拿掉＝換一組）；比主圖低的棋盤＝那個等級先怎麼放
  // 候選盤（cands）：固定棋子照常比，多出來的另外列「挑幾隻」；下一張棋盤和候選盤的固定棋子比（after＝前一等已經放了其中幾隻）
  function levelSteps(c, M, boards = c.boards) {
    const lvs = Object.keys(boards || {}).map((k) => +k.slice(2)).filter((lv) => boards["lv" + lv]?.status === "ok").sort((a, b) => a - b);
    const out = [];
    let prev = M;
    for (const lv of lvs.filter((x) => x > M)) {
      const pc = candOf(boards, prev), cc = candOf(boards, lv);
      const a = pc ? pc.fixed.map((u) => u.key) : keysOf(boards["lv" + prev]);
      const now = cc ? cc.fixed : champsOnly(boards["lv" + lv]?.units);
      const add = msDiffU(now, a), rem = msDiff(a, now.map((u) => u.key));
      if (cc) out.push({ level: lv, add, rem, cands: cc.cands, pick: cc.pick });
      else if (add.length || rem.length) out.push({ level: lv, add, rem, after: pc ? { level: prev, pick: pc.pick } : null });
      prev = lv;
    }
    // 站主 2026-11-26「95不需要8等的這些東西」、2026-12-24「為什麼84的盤你要管7等放什麼」：
    // 主圖 8 等以上（4 費 8 等、九等五費）不列「還沒到主圖等級時先放」；只有賭一、二、三費（主圖 5～7 等）才列
    for (const lv of lvs.filter((x) => x < M && M < 8).reverse()) {
      const a = keysOf(boards["lv" + M]), b = keysOf(boards["lv" + lv]);
      const early = msDiffU(champsOnly(boards["lv" + lv]?.units), a), later = msDiff(a, b);
      if (early.length) out.push({ level: lv, early, later, below: true });
    }
    return out;
  }
  // 六角頭像（費用色框）；corner＝換掉的那隻（左上小圖）、badge＝第幾等補（左上數字）
  // 站主 2026-11-04：「牌上面也要推薦裝備」→ 頭像下面放推薦裝備；站主編輯時可以點選（onPick）
  function fhex(key, { corner = null, badge = null, name = true, items = null, onPick = null, sel = false, star = null, onCtx = null } = {}) {
    const cost = CH[key]?.cost || 1;
    const its = (items || []).slice(0, 3);
    const attrs = { class: "fhex c" + cost + (onPick ? " pick" : "") + (sel ? " sel" : ""), title: champName(key) + (corner ? `（換掉${champName(corner)}）` : badge ? `（${badge} 等補上）` : "") + (its.length ? "｜推薦裝備：" + its.map(itemName).join("、") : "") };
    const kids = [h("span", { class: "fhex-in" }, icon("champion", key)), lockBadge(key),
      corner ? h("span", { class: "fhex-corner" }, icon("champion", corner, "xs")) : null,
      badge ? h("span", { class: "fhex-lv" }, String(badge)) : null,
      its.length ? h("span", { class: "fhex-items" }, its.map((i) => icon("item", i, "xs"))) : null,
      name ? h("span", { class: "fhex-name" }, champName(key)) : null];
    // 站主 2026-11-22「右上角那邊的升等也要加入…顯示解鎖條件的功能」：旁邊一區的棋子也能滑過／點開小卡（技能、數值、解鎖條件、推薦裝備）
    if (onPick) {
      // 站主 2026-11-24「我右鍵這邊的棋子的時候要像編輯器那樣」：站主編輯時右鍵（手機長按）點棋子＝拿掉牠，點下面的裝備小圖＝只拿掉那一件
      let ctxAt = 0;
      const b = h("button", { ...attrs, type: "button", "aria-pressed": sel ? "true" : "false", onclick: (ev) => { if (Date.now() - ctxAt < 700) return; onPick(ev); } }, kids);
      if (onCtx) b.addEventListener("contextmenu", (ev) => {
        ev.preventDefault(); ctxAt = Date.now();
        const ic = ev.target.closest?.(".fhex-items > *"), i = ic ? [...ic.parentNode.children].indexOf(ic) : -1;
        onCtx(i);
      });
      return b;
    }
    return h("span", { ...attrs, title: null, "aria-label": attrs.title, "data-ckey": key, "data-cstar": String(star || 1), "data-citems": its.join(","), tabindex: "0", role: "button" }, kids);
  }
  const miniRow = (keys) => h("span", { class: "fx-minis" }, keys.map((k) => h("span", { class: "fx-mini" }, icon("champion", k, "xs"), champName(k))));
  /* 「可以替換」即時重算（站主 2026-12-11「我盤面儲存成9人口你就要實時更新這邊啊」）：站主在編輯器改了主圖（棋子或人口），
     用預覽站 data/s19/cases.json 的 pool（tools/s19_flex_pool.py：高手正式服積分場的名次、等級、棋子、誰帶 2 件以上成裝、分到哪套）照當下主圖重算。
     算法跟 tools/s19_custom_fill.py 第 6 段一樣：主C 帶 2 件以上、和主圖重疊 ≥ max(4, 55%)、不是更像別套主圖的場；
     主圖某隻沒放時最常放的別隻（≥ 4 場），場數多的先、每隻只換一次、每隻替補只用一次，最多 6 組。沒有 pool（例如正式站）就照資料的 flex。 */
  const FX_ALPHA = (() => { const m = new Map(); let i = 0; for (const c of [...Array(92).keys()].map((x) => x + 35).concat([...Array(95).keys()].map((x) => x + 161))) { if (c === 92 || c === 34) continue; m.set(String.fromCharCode(c), i++); } return m; })();
  const FXP = { src: null, g: null, ms: null };
  function fxPool() {
    const p = S19 ? CASES?.pool : null;
    if (!p || p.v !== 1 || !Array.isArray(p.g)) return null;
    if (FXP.src !== p) {
      const ks = (s) => new Set([...s].map((ch) => p.k[FX_ALPHA.get(ch)]));
      FXP.src = p; FXP.ms = null;
      FXP.g = p.g.map(([pl, lv, us, car, a]) => ({ p: pl, lv, ks: ks(us), car: ks(car), a: a >= 0 ? p.a[a] : null }));
    }
    return FXP.g;
  }
  const fxMainSet = (x) => { const bs = x.boards || {};
    const L = x.ownerMain || Math.max(0, ...Object.keys(bs).filter((k) => bs[k]?.units?.length).map((k) => +k.slice(2)));
    return new Set(champsOnly(bs["lv" + L]?.units).map((u) => u.key).filter(Boolean)); };
  const fxSig = (x) => (x.out || []).join("+") + ">" + (x.in || []).join("+");
  function autoFlex(c, units) {
    const G = fxPool(), car = c?.carrier;
    if (!G || !car) return null;
    const mk = [...new Set(champsOnly(units).map((u) => u.key).filter(Boolean))];
    if (!mk.includes(car)) return null;
    const ms = new Set(mk);
    FXP.ms ||= new Map((D.comps || []).map((x) => [x.id, fxMainSet(x)]));
    const other = (id) => (id && id !== c.id ? FXP.ms.get(id) : null);
    const ov = (ks, s) => { let n = 0; if (s) for (const k of s) if (ks.has(k)) n++; return n; };
    const M = G.filter((g) => {
      if (!g.car.has(car)) return false;
      const o = ov(g.ks, ms);
      if (o < Math.max(4, Math.ceil(0.55 * Math.min(ms.size, g.ks.size)))) return false;
      return !(g.a && Math.max(ov(g.ks, other(g.a)), ov(g.ks, other(g.a.split("__")[0]))) >= o);
    });
    const n = M.length;
    if (!n) return [];
    const r2 = (x) => Math.round(x * 100) / 100;
    const base = r2(M.reduce((s, g) => s + g.p, 0) / n);
    const all = [];
    for (const out of mk) {
      if (out === car) continue;
      const miss = M.filter((g) => !g.ks.has(out)), cnt = new Map();
      for (const g of miss) for (const k of g.ks) if (!ms.has(k)) cnt.set(k, (cnt.get(k) || 0) + 1);
      for (const [k, cc] of [...cnt].sort((a, b) => b[1] - a[1]).slice(0, 4)) {
        if (cc < 4) break;
        const gs = miss.filter((g) => g.ks.has(k));
        all.push({ out: [out], in: [k], games: cc, share: Math.round((cc / n) * 1000) / 1000, chg: r2(gs.reduce((s, g) => s + g.p, 0) / cc - base), items: { [k]: [] } });
      }
    }
    all.sort((a, b) => b.games - a.games);
    const si = new Set(), so = new Set(), res = [];
    for (const f of all) if (!si.has(f.in[0]) && !so.has(f.out[0])) { si.add(f.in[0]); so.add(f.out[0]); res.push(f); }
    return res.slice(0, 6);
  }
  /* 旁邊一區：升等要補、可以替換。ed＝站主編輯（站主 2026-11-04：「你這邊也要讓我可以修改，包括加甚麼牌，牌上面也要推薦裝備」） */
  function sidePanel(c, M, boards = c.boards, ed = null) {
    const steps = levelSteps(c, M, boards);
    const flexSrc = ed ? ed.flex : c.flex;
    const fx = Object.entries(flexSrc || {}).map(([k, xs]) => [+k.slice(2), xs]).filter(([lv]) => lv >= M || M < 8).sort((a, b) => a[0] - b[0]);
    if (ed) for (const lv of ed.flexLevels) if (!fx.some(([l]) => l === lv)) fx.push([lv, []]);
    fx.sort((a, b) => a[0] - b[0]);
    const upLvs = ed ? ed.stepLevels : [];
    const gv = S19 ? giveArea(c, M, boards) : null;
    if (!steps.length && !fx.some(([, xs]) => xs.length) && !ed && !gv) return null;
    const box = h("aside", { class: "fxpanel" + (ed ? " editing" : ""), "aria-label": "升等要補與可以替換" });
    // 站主 2026-11-22「如果會有兩個主坦的可能那就在旁邊標明，誰三星誰帶坦裝或是四費誰二星誰帶坦裝」（tools/s19_itemsets.py 從實戰算）
    if (gv) box.append(gv);
    const isSel = (k) => ed?.sel && ed.sel.kind === k.kind && ed.sel.lv === k.lv && ed.sel.key === k.key && ed.sel.i === k.i;
    const pickOf = (k) => (ed ? () => ed.select(isSel(k) ? null : k) : null);
    const ctxOf = (k) => (ed?.ctx ? (i) => ed.ctx(k, i) : null);
    const selBox = (k) => (ed && isSel(k) ? ed.selPanel(k) : null);
    const stepUnits = (s, lv) => s.add.map((u) => fhex(u.key, { badge: lv, items: u.items, star: u.star, onPick: pickOf({ kind: "step", lv, key: u.key }), onCtx: ctxOf({ kind: "step", lv, key: u.key }), sel: isSel({ kind: "step", lv, key: u.key }) }));
    const stepSel = (lv, us) => us.map((u) => selBox({ kind: "step", lv, key: u.key })).find(Boolean) || null;
    // 站主 2026-11-10 截圖「你旁邊的不能改」：「拿掉」的那幾隻、還沒到主圖等級時先放的，站主編輯時也都可以點
    // 站主 2026-11-26「我右鍵這邊也要讓他能取消阿」：右鍵（手機長按）「拿掉」裡的棋子＝取消拿掉（直接放回來，跟按「放回來」一樣）
    const remBtn = (k, lv) => {
      let ctxAt = 0;
      const b = h("button", { type: "button", class: "fx-mini pick" + (isSel({ kind: "rem", lv, key: k }) ? " sel" : ""),
        "aria-pressed": isSel({ kind: "rem", lv, key: k }) ? "true" : "false", title: `${champName(k)}（${lv} 等拿掉；點一下或右鍵可以放回來）`,
        onclick: (ev) => { if (Date.now() - ctxAt < 700) return; pickOf({ kind: "rem", lv, key: k })(ev); } }, icon("champion", k, "xs"), champName(k));
      if (ed?.ctx) b.addEventListener("contextmenu", (ev) => { ev.preventDefault(); ctxAt = Date.now(); ed.ctx({ kind: "rem", lv, key: k }, -1); });
      return b;
    };
    const remRow = (keys, lv) => (ed ? h("span", { class: "fx-minis" }, keys.map((k) => remBtn(k, lv))) : miniRow(keys));
    const remSel = (lv, keys) => keys.map((k) => selBox({ kind: "rem", lv, key: k })).find(Boolean) || null;
    const stepBtns = (lv) => (ed ? [h("button", { class: "chip add fx-add", type: "button", onclick: () => ed.addStep(lv) }, "＋ 加棋子"),
      ed.swapStep ? h("button", { class: "chip add fx-add fx-swap", type: "button", onclick: () => ed.swapStep(lv) }, "⇄ 換棋子") : null] : null);
    if (steps.length || upLvs.length) {
      box.append(h("p", { class: "fx-h" }, "升等要補"));
      for (const s of steps.filter((s) => s.below)) {
        const lv = s.level;
        box.append(h("div", { class: "fx-group" },
          h("div", { class: "fx-gh" }, h("span", { class: "fx-lvtag" }, `${lv} 等`), `還沒到 ${M} 等時先放`),
          h("div", { class: "fx-units" }, s.early.map((u) => fhex(u.key, { badge: lv, items: u.items, star: u.star, onPick: pickOf({ kind: "step", lv, key: u.key }), onCtx: ctxOf({ kind: "step", lv, key: u.key }), sel: isSel({ kind: "step", lv, key: u.key }) })), stepBtns(lv)),
          s.later.length ? h("p", { class: "fx-cap" }, `${M} 等時改放 `, s.later.map(champName).join("、")) : null, stepSel(lv, s.early)));
      }
      const ups = steps.filter((s) => !s.below);
      const lvs = [...new Set([...ups.map((s) => s.level), ...upLvs])].sort((a, b) => a - b);
      for (const lv of lvs) {
        const s = ups.find((x) => x.level === lv) || { level: lv, add: [], rem: [] };
        // 站主 2026-11-06：「七等要換棋子你這裡不能選」→ 每一等除了加棋子，也可以把前面的棋子換掉（或只拿掉）
        const addBtn = stepBtns(lv);
        const candBox = s.cands ? h("div", { class: "fx-group fx-cand" },
          h("div", { class: "fx-gh" }, h("span", { class: "fx-lvtag" }, `${lv} 等`), `挑 ${s.pick} 隻放（放哪${s.pick > 1 ? "幾" : ""}隻都可以）`),
          h("div", { class: "fx-units" }, s.cands.map((u) => fhex(u.key, { badge: lv, items: u.items, star: u.star, onPick: pickOf({ kind: "step", lv, key: u.key }), onCtx: ctxOf({ kind: "step", lv, key: u.key }), sel: isSel({ kind: "step", lv, key: u.key }) }))),
          stepSel(lv, s.cands)) : null;
        const afterCap = s.after ? h("p", { class: "fx-cap" }, `${s.after.level} 等已經放了其中 ${s.after.pick} 隻，${lv} 等把其他的補上`) : null;
        if (s.cands && !s.add.length && !s.rem.length) {
          box.append(candBox);
          if (ed) box.append(h("div", { class: "fx-units" }, addBtn));
        } else if (!s.rem.length) {
          box.append(h("div", { class: "fx-step" + (ed ? " fx-group" : "") }, h("span", { class: "fx-lvtag" }, `${lv} 等`),
            h("div", { class: "fx-units" }, stepUnits(s, lv), s.add.length || !ed ? null : h("span", { class: "xs muted" }, "（和前一張一樣）"), addBtn), afterCap, stepSel(lv, s.add)));
          if (candBox) box.append(candBox);
        } else {
          box.append(h("div", { class: "fx-group" },
            h("div", { class: "fx-gh" }, h("span", { class: "fx-lvtag" }, `${lv} 等`), "換一組：拿掉", remRow(s.rem, lv)),
            h("div", { class: "fx-units" }, stepUnits(s, lv), addBtn), afterCap, remSel(lv, s.rem) || stepSel(lv, s.add)));
          if (candBox) box.append(candBox);
        }
      }
    }
    if (fx.length) {
      box.append(h("p", { class: "fx-h" }, "可以替換"));
      for (const [lv, xs] of fx) {
        if (lv !== M) box.append(h("p", { class: "fx-sub" }, `${lv} 人口時`));
        xs.forEach((x, i) => {
          const meta = h("p", { class: "fx-meta" }, x.share != null ? [`高手 ${Math.round(x.share * 100)}% 這樣換`, h("span", { class: "brchg " + (x.chg < -0.05 ? "good" : x.chg > 0.05 ? "bad" : "") }, `名次 ${fmtChg(x.chg)}`)] : "站主推薦",
            ed ? h("button", { class: "linkbtn fx-del", type: "button", onclick: () => ed.delFlex(lv, i) }, "刪除這組") : null);
          const unitOf = (k) => fhex(k, { corner: x.out.length === 1 && x.in.length === 1 ? x.out[0] : null, name: !(x.out.length === 1 && x.in.length === 1), items: x.items?.[k],
            onPick: pickOf({ kind: "flex", lv, i, key: k }), onCtx: ctxOf({ kind: "flex", lv, i, key: k }), sel: isSel({ kind: "flex", lv, i, key: k }) });
          const sel = x.in.map((k) => selBox({ kind: "flex", lv, i, key: k })).find(Boolean) || null;
          // 候選盤（站主 2026-11-09「放這些都可以」）：拿掉的全是候選＝候選之外也可以放這幾隻
          const cdx = candOf(boards, lv);
          if (cdx && x.out.every((k) => cdx.cands.some((u) => u.key === k)) && x.in.length <= cdx.pick) {
            box.append(h("div", { class: "fx-group fx-cand" },
              h("div", { class: "fx-gh" }, `候選之外也可以放（佔候選的 ${x.in.length} 個位置）`),
              h("div", { class: "fx-units" }, x.in.map(unitOf)), meta, sel));
            return;
          }
          if (x.out.length === 1 && x.in.length === 1) {
            box.append(h("div", { class: "fx-one-wrap" }, h("div", { class: "fx-one" }, unitOf(x.in[0]),
              h("div", { class: "fx-txt" }, h("span", null, h("b", null, champName(x.in[0])), h("span", { class: "fx-cap" }, ` 換掉${champName(x.out[0])}`)), meta)), sel));
          } else {
            box.append(h("div", { class: "fx-group" },
              h("div", { class: "fx-gh" }, "一組換：拿掉", miniRow(x.out)),
              h("div", { class: "fx-units" }, x.in.map(unitOf)), meta, sel));
          }
        });
        if (ed) box.append(ed.flexForm?.lv === lv ? ed.flexFormBox(lv) : h("button", { class: "chip add fx-add", type: "button", onclick: () => ed.openFlexForm(lv) }, `＋ 加一組替換${lv !== M ? `（${lv} 人口）` : ""}`));
      }
      box.append(h("p", { class: "xs muted fx-note" }, "「可以替換」是高手同等級的終局棋盤裡，和這張圖比最常見的換法；名次是換了之後平均名次的變化（負的＝比較好）。頭像下面是推薦裝備。"));
    }
    if (ed) box.append(h("p", { class: "xs muted fx-note" }, "站主編輯：點旁邊的頭像可以改裝備或拿掉；右鍵（手機長按）點頭像＝直接拿掉，點頭像下面的裝備小圖＝只拿掉那一件；點或右鍵「拿掉」那排的棋子可以放回來；「＋ 加棋子」加在那個等級（更高等級也會一起加；還沒到主圖等級的只改那一等）；「⇄ 換棋子」把那一等場上的棋子換掉或拿掉（更高等級也會一起換）。改完按棋盤下面的「儲存棋盤」。"));
    return box;
  }
  // 站主編輯器的標題照編輯器的主圖（站主存過的 main），不照頁面資料的主圖（2026-12-13：雷尼克頓艾希編輯器是 7 等，標題卻寫 6 等）
  const edTitle = (c) => { const M = edMainOf(c) || mainLevel(c) || 8; return c.rerollLevel ? rerollTitle(c, M) : `${M} 人口站位圖`; };
  // 站主 2026-12-13「雷尼克頓代的裝你看不出來是英雄專屬嗎」：S19 有 7 隻英雄增幅棋子（雷尼克頓、賽特、歐拉夫、莉莉亞、伊莉絲、凱能、安妮），
  // 平常都是坦，拿到英雄增幅才變成主C。MetaTFT 探索功能「核心棋子在場」的資料會把英雄增幅那幾場一起算進來
  // （雷尼克頓艾希：雷尼克頓 正義手套／無盡之刃／史特拉克手套 377 場，幾乎都是「救生員值勤中」）→ 不是英雄增幅的陣容：
  // 這幾隻只留全是坦裝的組合，輸出裝的組合拿掉、不當輸出位；資料算的盤上他們帶輸出裝的，換成這套裡他們最常帶的坦裝（沒有就拿掉）。
  // 英雄增幅自己的陣容（s19_hero_*、名字有「英雄增幅」）不動；離子安妮（PBE 時期、安妮帶法裝）其實就是安妮英雄增幅的場，也不動。
  const HERO19 = new Set(["Renekton", "Sett", "Olaf", "Lillia", "Elise", "Kennen", "Annie"]);
  const TANK19 = new Set(["Crownguard", "SpiritVisage", "GargoyleStoneplate", "SteadfastHeart", "WarmogsArmor", "SunfireCape", "ProtectorsVow", "AdaptiveHelm", "BrambleVest", "DragonsClaw", "Evenshroud", "IonicSpark"]);
  const isHeroComp19 = (c) => /^s19_hero_/.test(c.id) || /英雄增幅/.test(c.name || "") || c.id === "s19pbe_ionic_annie" || /^s19pbe_ionic_annie__/.test(c.id);
  const tankOnly19 = (items) => (items || []).every((k) => TANK19.has(k) || /Emblem$/.test(k));
  function heroGuard19() {
    const CAR = ["主C", "副C", "第二副C", "第三副C", "第四副C", "第五副C"], TK = ["主坦", "副坦", "第三坦", "第四坦", "第五坦"];
    const CR = ["mainC", "subC", "subC2", "subC3", "subC4", "subC5"], TR = ["tank", "tank2", "tank3", "tank4", "tank5"];
    for (const c of D.comps || []) {
      if (isHeroComp19(c)) continue;
      const im = c.itemModel || [];
      const bad = im.filter((m) => HERO19.has(m.key) && !/坦/.test(m.role || "") && (m.builds || []).some((b) => !tankOnly19(b.items)));
      const tankFix = {};  // 盤上要換掉輸出裝時用：這套裡他最常帶的全坦裝組合
      for (const m of im) if (HERO19.has(m.key)) {
        const tb = (m.builds || []).filter((b) => tankOnly19(b.items));
        if (tb.length) tankFix[m.key] = tb[0].items;
        else if (m.bis && tankOnly19(m.bis)) tankFix[m.key] = m.bis;
      }
      // 資料算的盤（站主自己存的盤不動）：英雄增幅棋子帶輸出裝 → 換坦裝
      let boardFixed = false;
      for (const b of Object.values(c.boards || {})) {
        if (!b?.units || b.source === "owner") continue;
        for (const u of b.units) if (HERO19.has(u.key) && (u.items || []).length && !tankOnly19(u.items)) { u.items = [...(tankFix[u.key] || [])]; boardFixed = true; }
      }
      if (!bad.length && !boardFixed) continue;
      const M = mainLevel(c), mb = M ? c.boards["lv" + M] : null;
      const holdsTank = (k) => !!mb && champsOnly(mb.units).some((u) => u.key === k && (u.items || []).length && tankOnly19(u.items));
      for (const m of bad) { m.builds = (m.builds || []).filter((b) => tankOnly19(b.items)); if (m.bis && !tankOnly19(m.bis)) delete m.bis; m.heroFixed = true; }
      if (!bad.length) continue;
      // 重新排輸出位／坦位：英雄增幅棋子剩坦裝的放坦位（主圖上他帶坦裝就排最前面），一件坦裝組合都沒有就不放
      const carries = im.filter((m) => !/坦/.test(m.role || "") && !bad.includes(m));
      let tanks = im.filter((m) => /坦/.test(m.role || ""));
      const heroT = bad.filter((m) => m.builds.length);
      tanks = [...heroT.filter((m) => holdsTank(m.key)), ...tanks.filter((m) => holdsTank(m.key)), ...tanks.filter((m) => !holdsTank(m.key)), ...heroT.filter((m) => !holdsTank(m.key))];
      tanks = tanks.filter((m, i) => tanks.indexOf(m) === i);
      carries.forEach((m, i) => { m.role = CAR[i] || m.role; });
      tanks.forEach((m, i) => { m.role = TK[i] || m.role; });
      c.itemModel = [...carries, ...tanks, ...im.filter((m) => !carries.includes(m) && !tanks.includes(m) && !bad.includes(m))];
      const R = { ...(c.roles || {}) };
      for (const k of [...CR, ...TR]) delete R[k];
      carries.forEach((m, i) => { if (CR[i]) R[CR[i]] = [m.key]; });
      tanks.forEach((m, i) => { if (TR[i]) R[TR[i]] = [m.key]; });
      c.roles = R;
    }
  }
  function boardTitle(c, M) {
    if (c.rerollLevel && M === (c.ownerMain || c.rerollLevel)) return rerollTitle(c, M);
    return `${M} 人口站位圖`;
  }
  /* 站主給的公式（站主 2026-11-06：三張盤面「研究這套，把他排在a，很強」）：同一套陣容的幾種盤面，主頁和公式頁的棋盤上方都可以切換 */
  // 站主 2026-11-08：「分支公式那些不一樣的重點是主坦副坦不一樣，你要把圖放上去不要只有字」→ 每個公式放關鍵棋子頭像（主坦／副坦／副C／特色）
  const fmKeys = (f) => (f.keys || []).length ? h("span", { class: "fm-keys" }, f.keys.map((k) => h("span", { class: "fm-key", title: `${k.role}：${champName(k.key)}` },
    icon("champion", k.key, "xs"), h("small", { class: "fm-role" }, k.role)))) : null;
  // 站主 2026-11-08：「讓我能手動添加公式一公式二，並且添加的時候可以複製其他的公式」→ 預覽站資料庫 boards/<陣容>__formulas
  // （{compId: "<陣容>__formulas", of, mainName, formulas: [{id, name}]}）；每個公式的盤面存 boards/<陣容>__fx_<id>，和站主公式頁同一種格式。
  const fxDoc = (cid) => (O.on ? O.boards[cid + "__formulas"] : null);
  const formulasOf = (b) => {
    const built = b?.formulas || [], doc = b && fxDoc(b.id);
    if (!doc) return built.filter((f) => !f.hide);
    const fixed = built.filter((f) => !f.owner).map((f, i) => (i === 0 && doc.mainName ? { ...f, name: doc.mainName } : f));
    const head = fixed.length ? fixed : [{ id: b.id, name: doc.mainName || "公式一", dataMain: true }];
    const all = [...head, ...(doc.formulas || []).map((f) => { const id = `${b.id}__fx_${f.id}`; return { ...(built.find((x) => x.id === id) || {}), id, name: f.name, owner: true }; })];
    // 站主 2026-11-09：「讓我可以調每個公式的順序」→ doc.order＝公式 id 的順序（沒列到的照原本順序排在後面）
    const ord = Array.isArray(doc.order) ? doc.order : [];
    const rank = (f) => { const i = ord.indexOf(f.id); return i < 0 ? 1e3 + all.indexOf(f) : i; };
    const vis = all.filter((f) => !f.hide);   // 站主 2026-12-24：場數太少的公式收起來（site-data 的 formulas[].hide）
    return ord.length ? [...vis].sort((a, b2) => rank(a) - rank(b2)) : vis;
  };
  const formulaOf = (c) => { const b = c.formulaOf ? compById(c.formulaOf) : c; return formulasOf(b).length > 1 ? b : null; };
  // 站主 2026-12-03「你點進來要顯示排序最高的那個，在T度表複製陣容代碼也是」：陣容本身（沒指定公式）＝公式清單第一個（站主排的順序）
  // 回傳 { f, v（那個公式的陣容）, lv（主圖等級，跟公式切換畫的同一張）}；第一個就是這套本身、或只有一個公式＝null（照舊）
  const topFormula = (c) => {
    const base = c && !c.formulaOf ? formulaOf(c) : null; if (!base) return null;
    const f = formulasOf(base).find((x) => !x.standalone), v = f && f.id !== c.id ? compById(f.id) : null;   // 2026-12-03：自成一套的版面不當預設公式
    return v ? { f, v, lv: f.lv && boardOk(v, f.lv) ? f.lv : mainLevel(v) } : null;
  };
  const MAIN_SFX = "--main";  // slug 不會有兩個連續的 -，不會撞到別的陣容網址
  let FX_MAIN = false;  // 網址是「#陣容--main」＝指定看這套本身（公式一），不換成排第一的公式
  function formulaArea(c) {
    const base = formulaOf(c);
    let cur = (!FX_MAIN && topFormula(c)?.f.id) || c.id;
    const info = h("div", { class: "fm-info" }), area = h("div", { class: "fm-board" });
    const draw = () => {
      const f = formulasOf(base).find((x) => x.id === cur) || formulasOf(base)[0];
      const v = compById(f.id);
      const lv = v ? (f.lv && boardOk(v, f.lv) ? f.lv : mainLevel(v)) : null;
      info.textContent = ""; area.textContent = "";
      if (f.note) info.append(h("p", { class: "small fm-note" }, f.note));
      // 站主 2026-12-03「每個版面的評級要有要分開」：沒到獨立門檻的公式，切到它時顯示它自己的場數、均名、前四（跟陣容標題那行同一種寫法）
      if (f.stats && f.games) info.append(h("p", { class: "small muted fm-st" }, `這個公式：${D.dataSourceTag ? "高手" : "MetaTFT 大師以上"} ${f.games} 場${f.stats.players ? `（${f.stats.players} 位）` : ""}・均名 ${f.stats.avg.toFixed(2)}・前四 ${pct(f.stats.top4)}${f.games < 20 ? "・場數少，還不另外評級" : ""}`));
      else if (f.games === 0) info.append(h("p", { class: "small muted fm-st" }, "這個公式：還沒有高手對局"));
      area.append((v && lv && boardArea(v, lv, true)) || h("p", { class: "small muted" }, "這個公式還沒有棋盤。"));
    };
    // 2026-12-03：場數夠、自成一套的版面（standalone）照樣列在這裡，標「已獨立」，點了跳到那套自己的頁面
    const chips = h("div", { class: "chips fm-chips", role: "group", "aria-label": "公式" }, formulasOf(base).map((f) => h("button", { type: "button", class: "chip fm-chip" + (f.standalone ? " fm-split" : ""), "aria-pressed": f.id === cur ? "true" : "false", "data-fid": f.id,
      title: f.standalone ? `${f.name}場數夠多，已經自己算一套（點了到那套的頁面）` : null,
      onclick: () => { if (f.standalone) { track("formula", f.id); location.hash = "#" + slug(f.id); return; } cur = f.id; track("formula", f.id); chips.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", x.dataset.fid === cur ? "true" : "false")); draw(); } },
      fmKeys(f), h("span", { class: "fm-name" }, f.name), f.standalone ? h("span", { class: "tag up fm-split-tag" }, compById(f.id)?.tier ? `已獨立・${compById(f.id).tier}` : "已獨立") : null)));
    draw();
    return h("div", { class: "fm" }, chips, info, area);
  }
  // 站主編輯時：這頁的編輯器只改這個公式；其他公式到各自的頁面調整
  const formulaLinks = (c) => { const base = formulaOf(c); return h("p", { class: "small fm-links" }, "這套有幾個公式，這裡改的是「", formulasOf(base).find((f) => f.id === c.id)?.name || c.name, "」。其他公式到各自的頁面改：",
    formulasOf(base).filter((f) => f.id !== c.id).map((f, i) => [i ? "、" : "", h("a", { href: "#" + slug(f.id) + (f.id === base.id ? MAIN_SFX : ""), class: "fm-link" }, fmKeys(f), f.name)])); };
  // 站主加的公式在預覽站馬上出現（還沒重新建置前，用存的盤面做一個公式頁）
  const docBoards = (d) => Object.fromEntries(Object.entries(d || {}).filter(([k, b]) => /^lv\d+$/.test(k) && b?.units?.length)
    .map(([k, b]) => [k, { status: "ok", source: "owner", units: b.units.map((u) => ({ ...u, items: u.items || [] })), ...(b.twoMarks ? { twoMarks: true } : {}) }]));
  function ownerFormulaComps() {
    for (const doc of Object.values(O.boards)) {
      // 站主 2026-12-01「我貼給你的陣容要可以加公式」：手動加的陣容（還沒建置進資料的）也可以當公式的本體
      const base = doc?.of && (D.comps.find((x) => x.id === doc.of && !x.formulaOf) || (O.custom.find((x) => x.id === doc.of) && customToComp(O.custom.find((x) => x.id === doc.of))));
      if (!base || !String(doc.compId).endsWith("__formulas")) continue;
      for (const f of doc.formulas || []) {
        const id = `${base.id}__fx_${f.id}`;
        let v = D.comps.find((x) => x.id === id);
        if (!v) {
          v = { ...JSON.parse(JSON.stringify(base)), id, status: "variant", variantKind: "formula", formulaOf: base.id, tier: null, tierAuto: null, tierSource: null, rank: 99,
            formulas: undefined, variants: [], baseOf: [], stats: null, statsMeta: { games: 0, players: null, version: base.statsMeta?.version, source: "owner", sourceLabel: "站主" },
            freq: null, range: null, cases: null, caseCount: 0, levelUps: [], flex: null, itemsFrom: base.itemsFrom || base.id, boards: docBoards(O.boards[id]),
            switchTo: [{ id: base.id, when: `湊不到「${f.name}」的棋子，就照${base.name}的其他公式放。` }],
            research: { notes: [`${f.name}：站主在預覽站加的公式（站位、棋子、裝備都是站主放的）。`] } };
          D.comps.push(v);
        }
        v.name = `${base.name} · ${f.name}`;
      }
    }
  }
  const CN_NUM = "一二三四五六七八九十";
  // 遊戲戰術規劃分享碼 → 棋子（D.codeTable19＝MetaTFT 遊戲資料的棋子代碼）。同一個代碼對到幾隻（遊戲資料重複）時，挑這套盤上有的那隻
  function decode19(text, base) {
    const t = D.codeTable19?.codes || {}, m = /02([0-9a-f]{30})/i.exec(String(text || "").replace(/\s+/g, ""));
    if (!m) return null;
    const onBase = new Set(Object.values(base?.boards || {}).flatMap((b) => (b?.units || []).map((u) => u.key)));
    const keys = [], odd = [];
    for (let i = 0; i < 10; i++) {
      const v = parseInt(m[1].slice(i * 3, i * 3 + 3), 16);
      if (!v) continue;
      const ks = (t[String(v)] || []).filter((k) => CH[k]);
      if (!ks.length) { odd.push(`第 ${i + 1} 格認不出來（代碼 ${v}）`); continue; }
      const k = ks.find((x) => onBase.has(x) && !keys.includes(x)) || ks.find((x) => !keys.includes(x)) || ks[0];
      if (ks.length > 1) odd.push(`${champName(k)}（同一個代碼也可能是${ks.filter((x) => x !== k).map(champName).join("、")}）`);
      keys.push(k);
    }
    return { keys, odd, pop: keys.reduce((n, k) => n + (CH[k]?.slots || 1), 0) };
  }
  // 站主編輯：這套的公式（加公式、從哪個公式複製、改名、刪掉自己加的）
  function formulaTools(c) {
    const base = c.formulaOf ? compById(c.formulaOf) : c;
    if (!base) return null;  // 站主 2026-12-01：手動加的陣容也能加公式
    const fs = formulasOf(base), doc = fxDoc(base.id) || { compId: base.id + "__formulas", of: base.id, formulas: [] };
    const me = fs.find((f) => f.id === c.id) || { id: c.id, name: "公式一", dataMain: true };
    const box = h("div", { class: "card small fx-tools" });
    const msg = h("p", { class: "xs muted", role: "status" });
    const save = async (nd, after) => {
      msg.textContent = "儲存中…";
      try { nd.at = new Date().toISOString(); await O.db.doc("boards/" + base.id + "__formulas").set(nd); O.boards[base.id + "__formulas"] = nd; ownerFormulaComps(); after?.(); rerender(); }
      catch (err) { msg.textContent = "儲存失敗：" + (err?.message || "請再試一次"); }
    };
    const copyDoc = (srcId, id) => {
      const src = compById(srcId), M = src ? mainLevel(src) : null, sv = O.boards[srcId];
      const units = (sv?.["lv" + M]?.units?.length ? sv["lv" + M].units : src?.boards?.["lv" + M]?.units) || [];
      return { compId: id, ...(M && units.length ? { ["lv" + M]: { units: unstackCopy(units.map((u) => (u.plant ? { plant: u.plant, star: u.star || 1, pos: u.pos } : { key: u.key, star: u.star || 2, items: (u.items || []).slice(0, 3), pos: u.pos, ...(u.mark ? { mark: true } : {}), ...(u.rider ? { rider: true } : {}) }))),
        twoMarks: !!(sv?.["lv" + M] || src?.boards?.["lv" + M] || {}).twoMarks } } : {}), at: new Date().toISOString() };
    };
    const form = () => {
      const name = h("input", { type: "text", class: "fx-name-in", value: `公式${CN_NUM[fs.length ? fs.length : 1] || fs.length + 1}`, "aria-label": "新公式的名稱", maxlength: "40" });
      const from = h("select", { class: "fx-from", "aria-label": "從哪個公式複製" }, [...(fs.length ? fs : [{ id: base.id, name: "公式一（目前的盤面）" }]).map((f) => h("option", { value: f.id }, `複製「${f.name}」`)),
        h("option", { value: "" }, "空白盤面（自己放）")]);
      from.value = c.id;
      // 站主 2026-11-22「加入公式要能辨識棋子」：貼遊戲「戰術規劃」的分享碼，自動認出棋子當這個公式的盤面（站位之後在公式頁排，裝備上線時照一套坦裝兩套輸出裝放）
      const code = h("input", { type: "text", class: "fx-code-in", placeholder: "或貼上遊戲戰術規劃的分享碼（02 開頭）", "aria-label": "遊戲戰術規劃的分享碼", autocomplete: "off", spellcheck: "false" });
      const seen = h("div", { class: "fx-code-see", "aria-live": "polite" });
      let got = null;
      code.addEventListener("input", () => {
        got = decode19(code.value, base); seen.textContent = "";
        if (!code.value.trim()) { from.disabled = false; return; }
        if (!got || !got.keys.length) { seen.append(h("p", { class: "xs warn" }, "認不出這個分享碼：要是遊戲裡戰術規劃「匯出」的那串（02 開頭）。")); from.disabled = false; return; }
        from.disabled = true;
        seen.append(h("p", { class: "xs muted" }, `認出 ${got.keys.length} 隻（${got.pop} 人口），會用這些棋子當新公式的盤面：`),
          h("div", { class: "fx-code-units" }, got.keys.map((k) => h("span", { class: "fx-code-u" }, icon("champion", k, "xs"), champName(k)))),
          got.odd.length ? h("p", { class: "xs warn" }, "要確認：", got.odd.join("；"), "。放錯的話到新公式頁換掉。") : null);
      });
      const add = async () => {
        const nm = name.value.trim(); if (!nm) { msg.textContent = "先取個名字。"; return; }
        const fid = "o" + Date.now().toString(36), id = `${base.id}__fx_${fid}`;
        msg.textContent = "新增中…";
        try {
          const L = got?.keys.length ? Math.max(5, Math.min(10, got.pop)) : null;
          const bd = L ? { compId: id, main: L, ["lv" + L]: { units: got.keys.map((k) => ({ key: k, star: (CH[k]?.cost || 1) >= 5 ? 1 : 2, items: [], pos: null })) }, at: new Date().toISOString() }
            : from.value ? copyDoc(from.value, id) : { compId: id, at: new Date().toISOString() };
          await O.db.doc("boards/" + id).set(bd); O.boards[id] = bd;
          await save({ ...doc, compId: base.id + "__formulas", of: base.id, ...(fs.length ? {} : { mainName: doc.mainName || "公式一" }), formulas: [...(doc.formulas || []), { id: fid, name: nm }] }, () => { location.hash = "#" + slug(id); });
        } catch (err) { msg.textContent = "新增失敗：" + (err?.message || "請再試一次"); }
      };
      return h("div", { class: "fx-form" }, h("div", { class: "row" }, name, from), h("div", { class: "row" }, code), seen,
        h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: add }, "加上去"),
          h("button", { class: "btn ghost", type: "button", onclick: () => { box.replaceWith(formulaTools(c)); } }, "取消")));
    };
    const rename = () => {
      const inp = h("input", { type: "text", class: "fx-name-in", value: me.name, "aria-label": "公式名稱", maxlength: "40" });
      const ok = () => { const nm = inp.value.trim(); if (!nm) return;
        save(me.owner ? { ...doc, formulas: (doc.formulas || []).map((f) => (`${base.id}__fx_${f.id}` === me.id ? { ...f, name: nm } : f)) } : { ...doc, compId: base.id + "__formulas", of: base.id, mainName: nm }); };
      return h("div", { class: "fx-form row" }, inp, h("button", { class: "btn primary", type: "button", onclick: ok }, "改名"), h("button", { class: "btn ghost", type: "button", onclick: () => { box.replaceWith(formulaTools(c)); } }, "取消"));
    };
    let armed = false;
    const del = async (ev) => {
      if (!armed) { armed = true; ev.currentTarget.textContent = "確定刪掉「" + me.name + "」？再按一次"; return; }
      const fid = me.id.slice(base.id.length + 5);
      await save({ ...doc, formulas: (doc.formulas || []).filter((f) => f.id !== fid) }, async () => {
        try { await O.db.doc("boards/" + me.id).delete(); } catch { /* 盤面留著也不會顯示 */ }
        delete O.boards[me.id]; const i = D.comps.findIndex((x) => x.id === me.id && x.statsMeta?.source === "owner"); if (i >= 0) D.comps.splice(i, 1);
        location.hash = "#" + slug(base.id);
      });
    };
    // 站主 2026-11-09：調公式的順序（▲▼ 排好再按「儲存順序」；只改頁面上公式按鈕的排列）
    const reorder = () => {
      const ids = fs.map((f) => f.id);
      const list = h("ol", { class: "fx-order" });
      const draw = () => {
        list.textContent = "";
        ids.forEach((id, i) => list.append(h("li", { class: "row" }, fmKeys(fs.find((f) => f.id === id)) || null, h("span", { class: "fx-oname" }, fs.find((f) => f.id === id)?.name || id),
          h("button", { class: "btn ghost xs", type: "button", "aria-label": "往前", disabled: i === 0 || null, onclick: () => { [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]]; draw(); } }, "▲"),
          h("button", { class: "btn ghost xs", type: "button", "aria-label": "往後", disabled: i === ids.length - 1 || null, onclick: () => { [ids[i + 1], ids[i]] = [ids[i], ids[i + 1]]; draw(); } }, "▼"))));
      };
      draw();
      const ok = () => save({ ...doc, compId: base.id + "__formulas", of: base.id, formulas: doc.formulas || [], order: ids }, () => { msg.textContent = "已儲存公式順序。"; });
      return h("div", { class: "fx-form" }, list, h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: ok }, "儲存順序"),
        h("button", { class: "btn ghost", type: "button", onclick: () => { box.replaceWith(formulaTools(c)); } }, "取消")));
    };
    // 站主 2026-12-07「這套獨立出來放在A，你要給我一個可以獨立的選項」：自己加的公式 → 變成一套手動陣容（customComps＋boards/<新id>），
    // 從原本那套的公式清單拿掉；名稱、評級、分區可以先選，數據之後補（跟手動加的陣容一樣）
    const split = () => {
      const nm = h("input", { type: "text", class: "fx-name-in", value: me.name, "aria-label": "獨立後的陣容名稱", maxlength: "40" });
      const tier = h("select", { "aria-label": "評級" }, ["S", "A", "B", "C"].map((t) => h("option", { value: t, selected: t === "A" ? true : null }, t + " 級")));
      const lane = h("select", { "aria-label": "分區" }, LANES.map((l) => h("option", { value: l.id, selected: l.id === (base.lane || "normal") ? true : null }, l.label)));
      let busy = false;
      const go2 = async () => {
        const name = nm.value.trim(); if (!name) { msg.textContent = "先取個名字。"; return; }
        if (busy) return; busy = true;
        msg.textContent = "獨立中…";
        try {
          const nid = (S19 ? "custom19_" : "custom_") + Date.now().toString(36), sv = O.boards[me.id], v = compById(me.id);
          const bd = sv ? { ...JSON.parse(JSON.stringify(sv)), compId: nid, at: new Date().toISOString() }
            : { compId: nid, main: mainLevel(v), ...Object.fromEntries(Object.entries(v?.boards || {}).filter(([, b]) => b?.units?.length).map(([k, b]) => [k, { units: b.units.map((u) => ({ ...u })) }])), at: new Date().toISOString() };
          const M = bd.main || mainLevel(v) || 8, us = champsOnly((bd["lv" + M] || Object.values(bd).find((x) => x?.units))?.units || []).map((u) => u.key);
          if (!us.length) { busy = false; msg.textContent = "這個公式還沒有棋子，先放棋子再獨立。"; return; }
          const carrier = us.includes(v?.carrier) ? v.carrier : us.includes(base.carrier) ? base.carrier : us[0];
          await O.db.doc("boards/" + nid).set(bd); O.boards[nid] = bd;
          await saveCustom({ id: nid, season: SEASON, name, lane: lane.value, tier: tier.value, carrier, units: [...new Set(us)], order: 999,
            note: `從「${base.name}」的公式「${me.name}」獨立出來`, splitFrom: { of: base.id, fx: me.id }, ...(base.credit?.name ? { credit: base.credit } : {}) });
          const fid = me.id.slice(base.id.length + 5);
          await save({ ...doc, formulas: (doc.formulas || []).filter((f) => f.id !== fid), ...(Array.isArray(doc.order) ? { order: doc.order.filter((x) => x !== me.id) } : {}) }, async () => {
            try { await O.db.doc("boards/" + me.id).delete(); } catch { /* 舊盤面留著也不會顯示 */ }
            delete O.boards[me.id]; const i = D.comps.findIndex((x) => x.id === me.id); if (i >= 0) D.comps.splice(i, 1);
            ownerNotice(`「${name}」已經獨立成一套（${tier.value} 級），按「更新到正式站」就會上線。`);
            location.hash = "#" + slug(nid);
          });
        } catch (err) { busy = false; msg.textContent = "獨立失敗：" + (err?.message || "請再試一次"); }
      };
      return h("div", { class: "fx-form" }, h("p", { class: "xs muted" }, `把「${me.name}」從「${base.name}」拿出來，變成 T 表上自己一張卡（棋盤、裝備照現在這張搬過去）。`),
        h("div", { class: "row" }, nm, tier, lane),
        h("div", { class: "row" }, h("button", { class: "btn primary", type: "button", onclick: go2 }, "獨立出去"),
          h("button", { class: "btn ghost", type: "button", onclick: () => { box.replaceWith(formulaTools(c)); } }, "取消")));
    };
    const canName = me.owner || me.id === base.id;
    box.append(h("div", { class: "row fx-btns" },
      h("b", null, fs.length > 1 ? `公式（${fs.length} 個）` : "公式"),
      h("button", { class: "btn", type: "button", onclick: (ev) => { ev.currentTarget.closest(".fx-tools").querySelector(".fx-slot").replaceChildren(form()); } }, "＋ 加公式"),
      fs.length > 1 && canName ? h("button", { class: "btn ghost", type: "button", onclick: (ev) => { ev.currentTarget.closest(".fx-tools").querySelector(".fx-slot").replaceChildren(rename()); } }, "改這個公式的名字") : null,
      fs.length > 1 ? h("button", { class: "btn ghost", type: "button", onclick: (ev) => { ev.currentTarget.closest(".fx-tools").querySelector(".fx-slot").replaceChildren(reorder()); } }, "調整順序") : null,
      me.owner ? h("button", { class: "btn", type: "button", onclick: (ev) => { ev.currentTarget.closest(".fx-tools").querySelector(".fx-slot").replaceChildren(split()); } }, "⇱ 獨立成一套陣容") : null,
      me.owner ? h("button", { class: "btn ghost danger", type: "button", onclick: del }, "刪掉這個公式") : null),
      h("div", { class: "fx-slot" }),
      h("p", { class: "xs muted" }, fs.length > 1 ? "加公式時可以複製任何一個公式的盤面，再到新公式的頁面改。" : "這套還沒有公式。加公式後，目前的盤面就是「公式一」，新的是「公式二」，頁面上方可以切換。"), msg);
    return box;
  }
  // 研究盤拖站位（站主模式）：按住棋子或樂器拖到別格放開＝兩格交換（空格就是搬過去），放開就存
  // 研究盤（參考，只在預覽站）：dataRef＝{ boards, reroll }。站主按「換成這張」＝把研究盤（含拖過的站位）存成 boards/<陣容>，主圖就變成這張
  function dataRefSection(c) {
    const ref = c.dataRef; if (!ref?.boards || !Object.keys(ref.boards).length) return null;
    const r = { ...c, boards: ref.boards, ownerMain: null, flex: null, rerollLevel: ref.reroll || null }, M = mainLevel(r);
    if (!M) return null;
    const body = h("div", { class: "stack" }, h("p", { class: "xs muted" }, "照高手正式服對局算的盤，只在預覽站給你參考；正式站照你排的盤。"));
    if (O.on) {
      const msg = h("p", { class: "xs muted", role: "status" });
      const btn = h("button", { type: "button", class: "btn" }, "換成這張（存成我排的盤）");
      let armed = false;
      btn.addEventListener("click", async () => {
        if (!armed) { armed = true; btn.textContent = "再按一次確認：你原本排的盤會被這張蓋掉"; return; }
        btn.disabled = true; msg.textContent = "儲存中…";
        // 主圖那等用畫面上那張（已含海灘自動站位、拖過的站位和樂器）；其他等級用資料站位，沒有站位的不寫 pos（編輯器會自動補）
        const P = pos19Of(r) || {}, shown = pa?.querySelector?.(".board")?._all;
        const one = (u, k) => { const p = (P[k] || {})[u.plant || u.key] || u.pos;
          return u.plant ? { plant: u.plant, star: u.star || 1, ...(p ? { pos: [...p] } : {}) } : { key: u.key, star: u.star, items: (u.items || []).slice(0, 3), ...(p ? { pos: [...p] } : {}) }; };
        const lv = Object.fromEntries(Object.entries(ref.boards).filter(([k, b]) => /^lv\d+$/.test(k) && b?.units?.length).map(([k, b]) => [k, { twoMarks: false,
          units: (k === "lv" + M && shown?.length ? shown.map((u) => (u.plant ? { plant: u.plant, star: u.star || 1, ...(u.pos ? { pos: [...u.pos] } : {}) } : { key: u.key, star: u.star, items: (u.items || []).slice(0, 3), ...(u.pos ? { pos: [...u.pos] } : {}) })) : b.units.map((u) => one(u, k))) }]));
        const old = O.boards[c.id];   // 站主原本存的「可以替換」(flex) 保留
        const doc = { compId: c.id, main: M, ...lv, ...(old?.flex ? { flex: old.flex } : {}), at: new Date().toISOString() };
        try { await O.db.doc("boards/" + c.id).set(doc); O.boards[c.id] = doc; BHIST[c.id] = null; ownerNotice("已換成研究盤，下次更新正式站會照這張。"); rerender(); }
        catch (err) { btn.disabled = false; armed = false; btn.textContent = "換成這張（存成我排的盤）"; msg.textContent = "儲存失敗：" + (err?.message || "請再試一次"); }
      });
      const pa = posDragArea(r, M, true), m0 = pa?.querySelector?.('p[role="status"]');
      if (m0) m0.textContent = "棋子照高手數據；可以先按住拖到別格調站位，按「換成這張」時會照調好的站位存成你的盤。沒按就只是參考，不會上正式站。";
      body.append(h("div", { class: "row" }, btn), msg, pa || boardArea(r, M));
    } else body.append(boardArea(r, M));
    return [`研究盤（參考，只在預覽站）：${boardTitle(r, M)}`, "研究盤", body];
  }
  function posDragArea(c, M, refMode) {
    const el = boardArea(c, M, !refMode);
    if (!el || !O.on) return el;
    const grid = el.querySelector(".board");
    if (!grid?._all) return el;
    const msg = h("p", { class: "xs muted", role: "status" }, "棋子照高手數據；按住棋子或樂器拖到別格放開就換位置，放開就存。正式站下次更新會照你拖的站位。");
    const reset = h("button", { type: "button", class: "btn ghost", hidden: !O.edits?.["pos19:" + c.id] }, "站位恢復成自動排的");
    const save = async (pos) => {
      const key = "pos19:" + c.id, doc = pos ? { key, pos, note: "S19 研究盤站位", at: new Date().toISOString(), where: location.hash || "#home" } : null;
      try { if (doc) await O.db.doc("edits/" + docId(key)).set(doc); else await O.db.doc("edits/" + docId(key)).delete(); O.edits[key] = doc;
        ownerNotice(doc ? (refMode ? "研究盤站位已調好（只是參考；按「換成這張」才會變成你的盤）。" : "站位已儲存，下次更新正式站會照這個站位。") : "站位已恢復成自動排的。"); rerender(); }
      catch (err) { msg.textContent = "儲存失敗：" + (err?.message || "請再試一次"); }
    };
    reset.addEventListener("click", () => save(null));
    let from = null, ghost = null;
    const cellAt = (x, y) => document.elementFromPoint(x, y)?.closest?.(".hex");
    grid.style.touchAction = "none";
    grid.addEventListener("pointerdown", (ev) => {
      const hx = ev.target.closest(".hex.has"); if (!hx || ev.button > 0) return;
      from = [+hx.dataset.r, +hx.dataset.c]; ev.preventDefault();
      ghost = hx.cloneNode(true); Object.assign(ghost.style, { position: "fixed", pointerEvents: "none", opacity: ".75", zIndex: 9999, width: hx.offsetWidth + "px", left: ev.clientX - hx.offsetWidth / 2 + "px", top: ev.clientY - hx.offsetHeight / 2 + "px" });
      document.body.append(ghost); hx.style.opacity = ".35";
      const move = (e) => { ghost.style.left = e.clientX - hx.offsetWidth / 2 + "px"; ghost.style.top = e.clientY - hx.offsetHeight / 2 + "px"; };
      const up = (e) => {
        document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); ghost?.remove(); ghost = null; hx.style.opacity = "";
        const to = cellAt(e.clientX, e.clientY); if (!to || !grid.contains(to)) return;
        const t = [+to.dataset.r, +to.dataset.c]; if (t[0] === from[0] && t[1] === from[1]) return;
        const all = grid._all.map((u) => ({ ...u, pos: u.pos ? [...u.pos] : u.pos }));
        const A = all.find((u) => u.pos && u.pos[0] === from[0] && u.pos[1] === from[1]), B = all.find((u) => u.pos && u.pos[0] === t[0] && u.pos[1] === t[1]);
        if (!A) return;
        if (B) B.pos = [...from]; A.pos = t;
        const P = { ...(pos19Of(c) || {}) }, lv = {};
        // 樂器只有站主親手拖過的才存（之前存過的、或這次拖的那個）；沒拖過的照規則自動擺，棋子換位置後會自己跟著找最好的格子
        const prevLv = (pos19Of(c) || {})["lv" + grid._lv] || {};
        for (const u of all) if (u.pos && (!isPlant(u) || u === A || prevLv[u.plant])) lv[isPlant(u) ? u.plant : u.key] = u.pos;
        P["lv" + grid._lv] = lv; save(P);
      };
      document.addEventListener("pointermove", move); document.addEventListener("pointerup", up);
    });
    return h("div", { class: "stack" }, msg, el, reset);
  }
  // 站主 2026-12-24「7~9等的版面我根本就看不到」：棋盤上面一排等級，點了就換成那一等的完整站位（主圖照舊是預設）
  const LVSEL = {};
  const boardLvs = (c, M) => [5, 6, 7, 8, 9, 10].filter((lv) => lv === M || (lv > M && boardOk(c, lv)));
  const lvBar = (lvs, cur, M, pick, empty = () => false) => h("div", { class: "lvbar", role: "group", "aria-label": "看哪一等的盤面" }, lvs.map((lv) =>
    h("button", { type: "button", "aria-pressed": lv === cur ? "true" : "false", onclick: () => pick(lv) }, `${lv} 等`, lv === M ? h("small", null, "主圖") : empty(lv) ? h("small", null, "還沒排") : null)));
  function boardArea(c, M, sw = false) {
    const lvs = sw ? boardLvs(c, M) : [];
    if (lvs.length > 1) {
      const el = boardArea(c, M); if (!el) return null;
      const main = el.querySelector(":scope > .bmain"), first = main.firstChild, slot = h("div", null, first), bar = h("div");
      const pick = (lv, user) => {
        LVSEL[c.id] = lv; bar.replaceChildren(lvBar(lvs, lv, M, (x) => pick(x, true)));
        slot.replaceChildren(lv === M ? first : board(c.boards["lv" + lv], lv, c) || first);
        if (user) { track("board-lv", String(lv)); bar.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true }); }
      };
      pick(lvs.includes(LVSEL[c.id]) ? LVSEL[c.id] : M);
      main.replaceChildren(bar, slot);
      return el;
    }
    const b = board(c.boards?.["lv" + M], M, c);
    if (!b) return null;
    const side = sidePanel(c, M);
    const list = b.querySelector(":scope > .unit-list");  // 棋子清單另外排：手機上放在「升等要補／可以替換」下面
    list?.remove();
    return h("div", { class: "bwrap" + (side ? " has-side" : "") }, h("div", { class: "bmain" }, b), side, list ? h("div", { class: "blist" }, list) : null);
  }
  /* ---------- 棋盤共用：神木植物、百戰老兵騎乘者、星級（站主 2026-11-04） ---------- */
  const ELDER = "Elderwood", SPRY = "Sprykin";
  const PLANT = { stonebark: "石皮樹", lifebloom: "生命花", protector: "深林保護者", ins1: "樂器（雨笙／邦哥鼓／沙鈴選一）", ins2: "樂器（鋼鐵鼓／排笛／烏克麗麗選一）", idol: "煉獄偶像（厄薩斯）" };
  // 站主 11/20「海灘有召喚物可以放，你去好好看有幾個」：S19 海灘流行樂的樂器（佔一格、不算人口）。PBE 戰績（11/17～18 還有記樂器的 1,411 場）：
  // 3 隻＝1 個、5 隻＝2 個、7 隻還是 2 個（7 隻多的是海風）。第一個一定是雨笙／邦哥鼓／沙鈴其中之一，第二個是鋼鐵鼓／排笛／烏克麗麗其中之一，高手三種選得差不多平均。
  const isIns = (u) => /^ins\d$/.test(u?.plant || "");
  const BEACH = "BeachPop", ROCK = "Rock";
  const isIdol = (u) => u?.plant === "idol";
  const isPlant = (u) => !!u?.plant;
  /* ---------- 遊戲內「戰術規劃」分享碼（站主 2026-11-16：「每個陣容都要能匯出分享碼像是0241f4234363eb41040042143d3ec401TFTSet18」）
     格式：02＋10 格×3 位 16 進位棋子代碼（空格 000）＋TFTSet18。代碼表在 data/wiki.json 的 planner（官方 team_planner_code）。 ---------- */
  const PL = { p: null, d: null };
  const loadPlanner = () => (PL.p ||= loadWiki().then((w) => { PL.done = true; return (PL.d = w?.planner || null); }));  // 代碼表在 wiki.json（預覽站檔案數上限）
  function plannerCode(units) {
    const codes = PL.d?.codes || {};
    const us = champsOnly(units).filter((u) => codes[u.key]);
    // 規劃器最多 10 格：超過時先留有帶裝的、再由高費補滿；代碼裡照費用由低到高排
    const keep = [...us].sort((a, b) => (b.items?.length ? 1 : 0) - (a.items?.length ? 1 : 0) || (CH[b.key]?.cost || 0) - (CH[a.key]?.cost || 0)).slice(0, 10);
    const list = keep.sort((a, b) => (CH[a.key]?.cost || 9) - (CH[b.key]?.cost || 9) || codes[a.key] - codes[b.key]).map((u) => codes[u.key]);
    if (!list.length) return null;
    const missing = champsOnly(units).filter((u) => !codes[u.key]).map((u) => champName(u.key));
    if (us.length > 10) missing.push(`另外 ${us.length - 10} 隻候選（規劃器只放得下 10 隻）`);
    return { code: "02" + [...list, ...Array(10 - list.length).fill(0)].map((n) => n.toString(16).padStart(3, "0")).join("") + PL.d.set, missing };
  }
  async function copyText(text, el) {
    try {
      if (!navigator.clipboard) throw 0;
      await Promise.race([navigator.clipboard.writeText(text), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 1500))]);
      return true;
    } catch {
      try {
        const ta = h("textarea", { readonly: true, style: "position:fixed;left:-9999px;top:0;opacity:0" }); ta.value = text; document.body.append(ta);
        ta.select(); ta.setSelectionRange(0, text.length); const ok = document.execCommand("copy"); ta.remove();
        if (el && !el.hidden) { const r = document.createRange(); r.selectNodeContents(el); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); }
        return ok;
      } catch { return false; }
    }
  }
  // 站主 2026-12-13「你的隊伍代碼有錯」：站主編輯器下面的分享碼原本照頁面資料的盤（雷尼克頓艾希＝舊的 6 等盤）算，
  // 跟編輯器裡存過／正在改的主圖（7 等）對不上 → ed 模式一律照編輯器當下的主圖算，編輯器每重畫一次就跟著重算（EDCODE）
  const EDCODE = {};
  const edMainOf = (c) => (O.on && c ? (BSTATE[c.id] ||= freshState(c, true)).main : null);
  function edShare19(cid) {
    const st = BSTATE[cid], c = compById(cid); if (!st || !c) return null;
    // 站主 2026-12-15：分享碼照 formedLv19（賭牌 7 等，其他主圖等級；瑟菈紛賈克斯正確的是 7 等 7 隻）
    const L = formedLv19(st.main, (lv) => champsOnly(st.data[lv] || []).length > 0), us = champsOnly(st.data[L] || []); if (!us.length) return null;
    const mine = O.edits?.["code19:" + cid]?.after, got = mine ? decode19(mine, c) : null;
    if (got && !got.odd.some((x) => x.includes("認不出來"))) { const A = new Set(got.keys), B = new Set(us.map((u) => u.key)); if (A.size === B.size && [...A].every((k) => B.has(k))) return { code: mine, lv: L, own: true }; }
    const r = unitsCode19(us); return r.code ? { code: r.code, lv: L, official: true } : null;
  }
  // 分享碼照哪一等的盤（站主 2026-12-15 選「賭牌照 7 等，其他照 8 等」，95 照 9 等）：主圖 7 等以下（賭一二三費）＝7 等，其他＝主圖那一等；
  // 那一等沒有盤就往下找到主圖為止，再往上找。陣容頁、站主編輯器、T 表都用這個
  function formedLv19(L, ok) {
    if (!L) return L;
    const want = L < 8 ? 7 : L;
    for (let lv = want; lv >= L; lv--) if (ok(lv)) return lv;
    for (let lv = want + 1; lv <= 10; lv++) if (ok(lv)) return lv;
    return L;
  }
  function plannerRow(units, label, more = [], opt = {}) {
    const row = h("div", { class: "tp-row" });
    const draw = () => {
      row.textContent = "";
      if (S19) {
        const cid = String(label || "").split(":")[0], lvm = /:lv(\d+)/.exec(label || ""), c19 = compById(cid);
        const lvW = lvm && c19 ? formedLv19(+lvm[1], (lv) => boardOk(c19, lv)) : lvm ? +lvm[1] : null;  // 陣容頁照 formedLv19（賭牌 7 等，其他主圖等級）
        const sc = opt.ed && BSTATE[cid] ? edShare19(cid) : shareCode19(cid, lvW);
        if (sc) {
          const codeEl = h("code", { class: "tp-code", title: "遊戲內「戰術規劃」的分享碼" }, sc.code), msg = h("span", { class: "xs tp-msg", role: "status" });
          const btn = h("button", { type: "button", class: "btn tp-copy", onclick: async () => { track("planner", label || "board"); const ok = await copyText(sc.code, codeEl);
            msg.textContent = ok ? "已複製！到遊戲的「戰術規劃」按匯入貼上。" : "瀏覽器不讓複製，請長按／選取上面的代碼複製。"; } }, "📋 複製分享碼");
          codeEl.addEventListener("click", () => btn.click()); codeEl.style.cursor = "pointer";
          row.append(h("div", { class: "tp-line" }, btn, codeEl), msg, ...(sc.pasted ? [h("p", { class: "xs muted" }, "這組是加陣容時貼的代碼。")] : sc.official ? [h("p", { class: "xs muted" }, lvm && sc.lv && sc.lv !== +lvm[1] ? `這組是照 ${sc.lv} 等的盤算的（上面這張是 ${lvm[1]} 等盤）。` : `這組是用遊戲官方的棋子代碼，照 ${sc.lv} 人口的棋盤算的。`)] : sc.auto ? [h("p", { class: "xs muted" }, "這組是用站主填過的代碼推算的。")] : []));  // append(null) 會印出「null」
        } else if (!O.on) row.append(h("p", { class: "xs muted" }, "S19 的分享碼還沒放。"));
        if (O.on && cid) {
          const mine = O.edits?.["code19:" + cid]?.after || "", stale = mine && !sc?.own;  // 站主貼過、但跟現在的棋盤對不上
          const inp = h("input", { type: "text", class: "tp-in", placeholder: "在遊戲「戰術規劃」排好按匯出，把代碼貼這裡", value: mine, spellcheck: "false", autocomplete: "off" });
          const note = h("span", { class: "xs tp-msg warn", role: "status" }, stale ? "你貼的這組跟現在的棋盤棋子不一樣，訪客看到的是照棋盤算的代碼（算不出來就不顯示）。棋盤改好後可以重新匯出貼上，或按「清掉」。" : "");
          const save = async (val) => {
            const key = "code19:" + cid, v = val.trim().replace(/\s+/g, "");
            if (v && !/^0[0-9a-f]{31}/i.test(v)) { note.textContent = "看起來不是戰術規劃的代碼（應該是 02 開頭、後面一串英數字）。"; return; }
            const doc = v ? { key, after: v, before: "", lv: lvm ? +lvm[1] : null, note: "S19 分享碼", at: new Date().toISOString(), where: location.hash || "#home" } : null;
            try { if (doc) await O.db.doc("edits/" + docId(key)).set(doc); else await O.db.doc("edits/" + docId(key)).delete(); O.edits[key] = doc; ownerNotice(doc ? "分享碼已儲存，下次更新正式站會一起上線。" : "分享碼已清掉。"); draw(); }
            catch (err) { note.textContent = "儲存失敗：" + (err?.message || "請再試一次"); }
          };
          inp.addEventListener("paste", () => setTimeout(() => { if (inp.value.trim()) save(inp.value); }, 0));   // 貼上就存，不用再按
          const own = h("div", { class: "tp-own" }, h("span", { class: "xs" }, "站主：這套的分享碼（貼上就存）"), inp,
            h("button", { type: "button", class: "btn sm", onclick: () => save(inp.value) }, "儲存"), mine ? h("button", { type: "button", class: "btn sm ghost", onclick: () => save("") }, "清掉") : null, note);
          // 站主 2026-12-01「不要再讓我在下面貼陣容代碼」：已經有代碼（自動算的、加陣容時貼的）就收起來，要換才打開
          row.append(sc && !sc.own && !stale ? h("details", { class: "tp-ownd" }, h("summary", { class: "xs muted" }, "代碼已經自動放好了；想換成自己在遊戲匯出的才點這裡"), own) : own);
        }
        return;
      }
      if (!PL.d) { row.append(h("p", { class: "xs muted" }, PL.done ? "分享碼讀不到，重新整理再試一次。" : "分享碼載入中…")); return; }
      const r = plannerCode(units);
      if (!r) return;
      const codeEl = h("code", { class: "tp-code", title: "遊戲內「戰術規劃」的分享碼" }, r.code);
      const msg = h("span", { class: "xs tp-msg", role: "status" });
      const btn = h("button", { type: "button", class: "btn tp-copy", onclick: async () => {
        track("planner", label || "board");
        const ok = await copyText(r.code, codeEl);
        msg.textContent = ok ? "已複製！到遊戲的「戰術規劃」按匯入貼上。" : "瀏覽器不讓複製，請長按／選取上面的代碼複製。";
      } }, "📋 複製分享碼");
      // 主圖之外，更高人口的棋盤也給分享碼（匯入規劃器多半要完整陣容）
      const extra = more.map(([lv, us]) => [lv, plannerCode(us)]).filter(([, x]) => x && x.code !== r.code);
      codeEl.addEventListener("click", () => btn.click()); codeEl.style.cursor = "pointer";
      row.append(h("div", { class: "tp-line" }, btn, codeEl), msg,
        extra.length ? h("div", { class: "tp-more" }, h("span", { class: "xs muted" }, "其他人口："), extra.map(([lv, x]) => {
          const ce = h("code", { class: "tp-code sm", hidden: true }, x.code);
          return h("button", { type: "button", class: "chip tp-lv", title: x.code, onclick: async () => {
            track("planner", `${label}:lv${lv}`);
            const ok = await copyText(x.code, ce);
            msg.textContent = ok ? `已複製 ${lv} 等的分享碼！到遊戲的「戰術規劃」按匯入貼上。` : `瀏覽器不讓複製，${lv} 等的代碼：${x.code}`;
          } }, `📋 ${lv} 等`, ce);
        })) : "",
        r.missing.length ? h("p", { class: "xs muted" }, `規劃器沒有的單位不放：${r.missing.join("、")}`) : "");
    };
    draw();
    if (!PL.d) loadPlanner().then(draw);
    if (opt.ed) { const cid = String(label || "").split(":")[0]; EDCODE[cid] = () => { if (row.isConnected) draw(); }; }
    return row;
  }
  /* ---------- T 表一鍵複製分享碼（站主 2026-11-17：「把陣容複製碼弄到T度表上面讓人可以很方便就使用」；設計 Fable 5.2）
     卡片右邊一條複製鈕（只放圖示），複製「成形盤」＝主圖和 8 等取大的那張，沒有就往下找最近的；分支小按鈕不加、研究中卡片照加；
     S19 沒有官方代碼、站主調 T 表時都不顯示。代碼表 T 表畫完後先預載，載好才露出按鈕（按了才抓檔，Safari 會擋剪貼簿）。 ---------- */
  function tierBoardLv(c) {
    const M = mainLevel(c); if (!M) return null;
    const want = Math.max(M, 8);
    for (let lv = want; lv >= 5; lv--) if (boardOk(c, lv)) return lv;
    for (let lv = want + 1; lv <= 10; lv++) if (boardOk(c, lv)) return lv;
    return null;
  }
  // S19 分享碼（站主 2026-11-19：「弄不出來就讓我有個地方能自己填方便填…我想到順手填一下」）：站主在遊戲裡排好、按匯出貼上的代碼，
  // 存在預覽站資料庫 edits（key code19:<陣容id>），上線時寫進 site-data 的 shareCodes；建置時也用這些代碼反推棋子代碼表（D.planner19）
  // 站主 2026-12-01「去檢查現在是不是已經官方有代碼了，有的話幫我都附上去」：PBE 客戶端的官方棋子代碼（codeTable19，rls-19.1.0.6045507）
  // 拿站主在遊戲裡匯出的 16 組代碼對過，150 隻全部對得上 → 沒填代碼的陣容（公式、手動加的陣容也算）直接用頁面上的棋盤算分享碼。
  // 順序：站主貼的 > 建置時寫進的 > 加陣容時貼的碼（棋子跟現在的盤一樣才用）> 官方代碼照棋盤算 > 舊的推算碼
  const CODE19 = () => { if (CODE19.m) return CODE19.m; const m = {}; for (const [v, ks] of Object.entries(D.codeTable19?.codes || {})) for (const k of ks) if (!(k in m)) m[k] = +v; return (CODE19.m = m); };
  function boardCode19(c, L) {
    if (!c || !L || !D.codeTable19 || !boardOk(c, L)) return null;
    const r = unitsCode19(c.boards["lv" + L].units);
    return r.code ? { code: r.code, lv: L, official: true } : null;
  }
  // 照一組棋子算官方分享碼（陣容頁、T 表、陣容編輯器共用）。算不出來回 { bad: [沒有代碼或代碼重複的棋子] }，不給錯的
  function unitsCode19(units) {
    if (!D.codeTable19) return { bad: [] };
    const codes = CODE19(), seen = new Set();
    // 2026-12-01 上線前檢查：代碼表裡有一個代碼對到好幾隻（1097＝葛雷夫／魔鬥凱薩／納瑟斯），照表算會把納瑟斯編成葛雷夫 → 盤上有這種棋子、或有棋子沒代碼，就不自動算（寧可不給，不給錯的）
    if (!CODE19.amb) CODE19.amb = new Set(Object.values(D.codeTable19.codes || {}).filter((ks) => ks.length > 1).flat());
    const bad = [...new Set(champsOnly(units).filter((u) => !codes[u.key] || CODE19.amb.has(u.key)).map((u) => u.key))];
    if (bad.length) return { bad };
    const us = champsOnly(units).filter((u) => codes[u.key] && !seen.has(u.key) && seen.add(u.key));
    if (!us.length) return { bad: [] };
    const keep = [...us].sort((a, b) => (b.items?.length ? 1 : 0) - (a.items?.length ? 1 : 0) || (CH[b.key]?.cost || 0) - (CH[a.key]?.cost || 0)).slice(0, 10);
    const list = keep.sort((a, b) => (CH[a.key]?.cost || 9) - (CH[b.key]?.cost || 9) || codes[a.key] - codes[b.key]).map((u) => codes[u.key]);
    return { code: "02" + [...list, ...Array(10 - list.length).fill(0)].map((n) => n.toString(16).padStart(3, "0")).join("") + (D.codeTable19.set || "TFTSet19"), cut: us.length - keep.length };
  }
  const sameUnits19 = (code, c, L) => { const got = decode19(code, c), b = c.boards?.["lv" + L]; if (!got || !b) return false;
    if (got.odd.some((x) => x.includes("認不出來"))) return false;  // 有代碼表認不出的格子＝不確定匯入後是誰，不用（Fable 2026-12-02 上線前檢查）
    const A = new Set(got.keys), B = new Set(champsOnly(b.units).map((u) => u.key)); return A.size === B.size && [...A].every((k) => B.has(k)); };
  // 站主 2026-12-02「有代碼是錯的…爵士阿璃就跟版面不一樣，你全部重新檢查」：站主貼過的代碼在棋盤改過之後會跟版面對不上
  // （爵士阿璃還是舊的奈德麗盤）→ 任何存起來的代碼都要跟棋盤的棋子完全一樣才用；指定等級時只比那一等（陣容頁要跟眼前的盤一樣），
  // T 表沒指定等級就看代碼存的等級、再看其他等級。對不上就改用棋盤直接算，算不出來就不給（不給錯的）
  const codeLv19 = (code, c, want, lv) => {
    if (!code || !c) return null;
    const lvs = lv ? (boardOk(c, lv) ? [lv] : []) : [formedLv19(mainLevel(c), (x) => boardOk(c, x)), want, 8, 9, 10, 7, 6, 5].filter((x, i, a) => x && a.indexOf(x) === i && boardOk(c, x));
    return lvs.find((L) => sameUnits19(code, c, L)) || null;
  };
  const shareCode19 = (cid, lv) => {
    const c = compById(cid), e = O.edits?.["code19:" + cid];
    if (e && e.after) { const L = codeLv19(e.after, c, e.lv, lv); if (L) return { code: e.after, lv: L, own: true }; }
    const sc = e === null ? null : D.shareCodes?.[cid];
    if (sc && !sc.auto) { const L = codeLv19(sc.code, c, sc.lv, lv); if (L) return { ...sc, lv: L }; }
    const L = c ? (lv && boardOk(c, lv) ? lv : formedLv19(mainLevel(c), (x) => boardOk(c, x)) || tierBoardLv(c)) : null;  // 2026-12-15 照賭牌 7／其他主圖等級
    if (c?.pasteCode && L && sameUnits19(c.pasteCode, c, L)) return { code: c.pasteCode, lv: L, pasted: true };
    const b = boardCode19(c, L); if (b) return b;
    if (sc && sc.auto) { const L2 = codeLv19(sc.code, c, sc.lv, lv); if (L2) return { ...sc, lv: L2 }; }
    return null;
  };
  // 站主 2026-12-03：有幾個公式的陣容，T 表複製的是排第一的那個公式的主圖盤（分享碼規則照舊）
  const tierCode = (c0) => { const tf = topFormula(c0), c = tf ? tf.v : c0, fl = tf && boardOk(c, tf.lv) ? formedLv19(tf.lv, (lv) => boardOk(c, lv)) : null;  // 2026-12-14 公式也照成形盤
    if (S19) { const sc = shareCode19(c.id, fl); if (sc) return { lv: sc.lv || fl || tierBoardLv(c), code: sc.code }; } const lv = PL.d ? fl || tierBoardLv(c) : null; const r = lv ? plannerCode(c.boards["lv" + lv].units) : null; return r ? { lv, code: r.code } : null; };
  function tpToast(msg, code) {
    let n = $("#tp-toast");
    if (!n) { n = h("div", { id: "tp-toast", class: "tp-toast", role: "status", "aria-live": "polite" }); document.body.append(n); }
    n.textContent = ""; n.append(h("span", null, msg));
    if (code) n.append(h("code", { class: "tp-code" }, code));
    n.classList.toggle("stay", !!code); n.hidden = false;
    clearTimeout(n._t); document.removeEventListener("pointerdown", n._off, true);
    if (!code) { n._t = setTimeout(() => { n.hidden = true; }, 3500); return; }
    // 被擋時代碼要留著讓人慢慢長按複製：點提示框外面才收起來
    n._off = (ev) => { if (!n.contains(ev.target)) { n.hidden = true; document.removeEventListener("pointerdown", n._off, true); } };
    setTimeout(() => document.addEventListener("pointerdown", n._off, true), 0);
    const r = document.createRange(); r.selectNodeContents(n.querySelector("code")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }
  const CP_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>';
  const OK_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  // 首頁就有 T 表：等瀏覽器閒下來才抓代碼表，不跟首頁搶頻寬
  const idlePlanner = () => (PL.ip ||= new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 2500 }) : setTimeout(res, 400))).then(loadPlanner));
  function tierCopyBtn(c, card) {
    if (O.tmode || (PL.d && !tierCode(c))) return null;  // S19 PBE 有官方代碼了（站主 2026-11-19：「分享碼你也要弄在T度表那邊」）  // 代碼表已載好卻算不出代碼（沒有棋盤的待補陣容等）就不放
    const btn = h("button", { type: "button", class: "tc-cp", hidden: true, "aria-label": `複製「${c.name}」的戰術規劃分享碼` });
    btn.innerHTML = CP_SVG;
    const show = () => {
      const r = tierCode(c);
      if (!r) { btn.remove(); return; }  // 按鈕這時已掛在卡片上（代碼表是非同步載入的）
      btn.title = `複製 ${r.lv} 等盤的分享碼，到遊戲「戰術規劃」按匯入貼上`;
      btn.hidden = false; card.classList.add("has-cp"); card._edFit?.();
    };
    btn.addEventListener("click", async (ev) => {
      ev.stopPropagation(); ev.preventDefault();
      const r = tierCode(c); if (!r) return;
      track("planner", `tier:${c.id}:lv${r.lv}`);
      const ok = await copyText(r.code, null);
      if (ok) {
        btn.innerHTML = OK_SVG; btn.classList.add("done"); clearTimeout(btn._t);
        btn._t = setTimeout(() => { btn.innerHTML = CP_SVG; btn.classList.remove("done"); }, 1500);
        tpToast(`複製好了（${c.name}・${r.lv} 等盤）！進遊戲開「戰術規劃」按匯入貼上。`);
      } else tpToast("瀏覽器擋住複製了，下面這串長按（電腦按 Ctrl+C）複製：", r.code);
    });
    btn.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") ev.stopPropagation(); });
    if (PL.d) show(); else idlePlanner().then(show);
    return btn;
  }
  const champsOnly = (units) => (units || []).filter((u) => !isPlant(u));
  const traitN = (units, t) => {
    let n = 0;
    for (const u of champsOnly(units)) {
      if ((CH[u.key]?.traits || []).includes(t)) n++;
      for (const it of u.items || []) if ((EM[it]?.trait || (it.endsWith("Emblem") ? it.slice(0, -6) : null)) === t) n++;
    }
    return n;
  };
  // 神木精靈：3 隻＝石皮樹＋生命花、5 隻＝再一棵石皮樹、7 隻＝加深林保護者、9／11 隻＝植物 2／3 星（遊戲內特性說明）
  function plantPlan(units) {
    if (S19) {
      const b = traitN(units, BEACH), out = b >= 3 ? (b >= 5 ? ["ins1", "ins2"] : ["ins1"]).map((k) => ({ plant: k, star: 1 })) : [];
      // 站主 2026-11-22「搖滾會多一隻厄薩斯出來…他還會根據搖滾的級數升星」：搖滾樂 3／4／5／7 → 煉獄偶像 1／2／3／4 星（遊戲資料的 tier）
      const r = traitN(units, ROCK);
      if (r >= 3) out.push({ plant: "idol", star: r >= 7 ? 4 : r >= 5 ? 3 : r >= 4 ? 2 : 1 });
      return out;
    }
    const n = traitN(units, ELDER);
    if (n < 3) return [];
    const star = n >= 11 ? 3 : n >= 9 ? 2 : 1, ks = ["stonebark", "lifebloom"];
    if (n >= 5) ks.push("stonebark");
    if (n >= 7) ks.push("protector");
    return ks.map((k) => ({ plant: k, star }));
  }
  // 植物數量跟著神木人數自動增減；已經放好的位置保留，新的放在前排空格
  // 棋盤六角格相鄰（第 2、4 排往右錯半格，跟畫面一樣）
  const hexNbrs = (r, c) => (r % 2 ? [[r - 1, c], [r - 1, c + 1], [r, c - 1], [r, c + 1], [r + 1, c], [r + 1, c + 1]]
    : [[r - 1, c - 1], [r - 1, c], [r, c - 1], [r, c + 1], [r + 1, c - 1], [r + 1, c]]).filter(([a, b]) => a >= 0 && a < 4 && b >= 0 && b < 7);
  // 海灘的 C 位判斷（站主 2026-12-07）：輸出裝＝不是坦裝、不是轉職、不是偷竊手套的成裝
  const isEmb = (i) => /Emblem$/.test(i);
  const dmgN = (u) => (u.items || []).filter((i) => !isEmb(i) && !TANKY.test(i) && i !== "ThiefsGloves").length;
  const tankUnit = (u) => (u.items || []).filter((i) => TANKY.test(i)).length >= 2;
  const isBeachU = (u) => (CH[u.key]?.traits || []).includes(BEACH) || (u.items || []).includes(BEACH + "Emblem");
  // 站主 12/07「塔莉雅五費欸」：沒帶裝的 4、5 費後排（射程 2 以上、沒拿坦裝）也算 C 位
  const carryU = (u) => !tankUnit(u) && (dmgN(u) > 0 || (u.items || []).includes(BEACH + "Emblem") || ((CH[u.key]?.cost || 0) >= 4 && (CH[u.key]?.range ?? 1) >= 2));
  const beachC = (u) => isBeachU(u) && carryU(u);
  // 站主 2026-12-07「C位站最後面不是基本常識嗎，這套有轉職的貓咪才是C位」：不是站主親手排的海灘盤，照站主自己排的海灘盤重排後排——
  // 海灘的主C（拿海灘轉職的優先，再來輸出裝多、遠程）站最後一排角落，其他帶輸出裝的擠到它旁邊（樂器放角落旁邊一格就能一起吃），沒帶裝的後排換到另一邊
  function beachLayout(units) {
    const cs = champsOnly(units).filter((u) => Array.isArray(u.pos));
    if (!S19 || traitN(units, BEACH) < 3) return units;
    // 站主 2026-12-07「葛雷夫是鬥士不會在最後一排」：只搬真正的後排（射程 3 以上）；射程 2 以下的鬥士、近戰（葛雷夫、派克、雷尼克頓、賈克斯）一格都不動，樂器去找他們
    const cands = cs.filter((u) => carryU(u) && (CH[u.key]?.range ?? 1) >= 3);
    if (!cands.some(beachC)) return units;   // 後排沒有海灘的C位就照原本
    const rk = (u) => ((u.items || []).includes(BEACH + "Emblem") ? 1000 : 0) + (beachC(u) ? 500 : 0) + dmgN(u) * 100 + ((CH[u.key]?.range ?? 1) >= 3 ? 50 : 0) + (CH[u.key]?.cost || 0);
    const main = [...cands].sort((a, b) => rk(b) - rk(a))[0];
    const at = (p) => cs.find((u) => u.pos[0] === p[0] && u.pos[1] === p[1]);
    const swap = (u, p) => { const o = at(p); if (o === u) return; if (o) o.pos = [...u.pos]; u.pos = [...p]; };
    // 角落挑主C比較近的那一邊（原本就在左半邊就放左下角）
    const R = main.pos[1] <= 2 ? 0 : 6, d = R ? -1 : 1;
    swap(main, [3, R]);
    // 樂器之後會放在角落旁邊 [3, R±1]：它的鄰格（同一排再過去一格、第 3 排兩格）留給其他帶輸出裝的海灘棋子，近戰的放第 2 排
    const slots = R ? [[2, 6], [2, 5], [3, 4]] : [[2, 1], [2, 2], [3, 2]];   // 第 2、4 排往右錯半格，左右兩邊的鄰格不對稱
    const others = cands.filter((u) => u !== main && u.pos[0] >= 2).sort((a, b) => rk(b) - rk(a));
    const free = (p) => !others.some((o) => o.pos[0] === p[0] && o.pos[1] === p[1]);
    for (const u of others) {
      const melee = false;
      if (slots.some((p) => p[0] === u.pos[0] && p[1] === u.pos[1])) continue;   // 已經在旁邊
      const order = melee ? slots : [slots[2], slots[1], slots[0]];
      const p = order.find((q) => { const o = at(q); return !o || (!carryU(o) && !tankUnit(o)); });
      if (p) swap(u, p);
    }
    return units;
  }
  // 資料裡的棋盤不是站主排的才重排（站主排的 source 是 owner，一格都不動）
  const layoutIfData = (b, units) => (b && b.source !== "owner" ? beachLayout(units) : units);
  // 站主 2026-12-07「站位讓我拖阿，就是棋子用數據」：研究盤（正式站顯示的主圖）棋子照數據，站位由站主在預覽站拖。
  // 存在 edits 的 pos19:<陣容id>＝{ lv8: { 棋子key或 ins1/ins2/idol: [排, 格] } }；更新正式站時寫進 site-data 該套的 pos19（跟 bias19 一樣）。
  const pos19Of = (c) => { const e = O.edits?.["pos19:" + c?.id]; if (e === null) return null; return e?.pos || c?.pos19 || null; };
  function posApply(c, level, b, units) {
    const P = c && b && b.source !== "owner" && c.boards?.["lv" + level] === b ? pos19Of(c)?.["lv" + level] : null;
    if (!P) return null;
    const out = units.map((u) => (isPlant(u) ? null : { ...u, pos: P[u.key] ? [...P[u.key]] : (Array.isArray(u.pos) ? [...u.pos] : u.pos) })).filter(Boolean);
    for (const k of ["ins1", "ins2", "idol"]) if (P[k]) out.push({ plant: k, key: "plant:" + k, pos: [...P[k]], manual: true, items: [] });
    return out;
  }
  // idolAt：資料裡煉獄偶像的格子（站主 2026-11-22「TFTACADEMY也有站位圖，你以這個為優先」→ 照 TFT Academy 的圖，board.idolPos）
  function withPlants(units, idolAt = null) {
    const champs = champsOnly(units), pool = (units || []).filter(isPlant), out = [];
    const champAt = new Set(champs.filter((u) => u.pos).map((u) => u.pos.join(",")));
    const taken = new Set([...champAt, ...pool.filter((u) => u.pos).map((u) => u.pos.join(","))]);   // 其他樂器存過的位置也先佔住
    const idolK = Array.isArray(idolAt) && !taken.has(idolAt.join(",")) && !pool.some(isIdol) ? idolAt.join(",") : null;
    if (idolK) taken.add(idolK);   // 先留給偶像，樂器不要搶
    const covered = new Set();   // 已經被前一個樂器蓋到的棋子（Fable 11/22：第二個樂器優先蓋沒被蓋到的人）
    for (const p of plantPlan(units)) {
      const i = pool.findIndex((x) => x.plant === p.plant);
      const x = i >= 0 ? pool.splice(i, 1)[0] : { plant: p.plant, pos: null };
      x.key = "plant:" + p.plant; x.star = p.star; x.items = [];
      // 站主 2026-12-05「我不是跟你講過樂器怎麼擺嗎，你怎麼沒擺」：樂器存過的舊位置不算數，每次照規則重擺；站主在編輯器親手拖過的（manual）才保留
      if (x.pos && isIns(x) && !x.manual) { taken.delete(x.pos.join(",")); x.pos = null; }
      if (x.pos && champAt.has(x.pos.join(","))) x.pos = null;   // 存過的位置被棋子佔了才重挑
      else if (x.pos) taken.delete(x.pos.join(","));
      if (!x.pos && isIdol(x) && idolK) { taken.delete(idolK); x.pos = idolK.split(",").map(Number); }
      // 站主 2026-11-22「海灘的樂器要放在能覆蓋到最多人的地方」：樂器強化相鄰的友軍 → 挑相鄰棋子最多的空格（同數先看海灘流行樂的棋子，再照原本的順序）
      if (!x.pos && isIns(x)) {
        const at = new Map(champs.filter((u) => u.pos).map((u) => [u.pos.join(","), u]));
        let best = null;
        for (const r of [0, 1, 2, 3]) for (const c of [3, 2, 4, 1, 5, 0, 6]) {
          if (taken.has(r + "," + c)) continue;
          const ns = hexNbrs(r, c).map(([a, b]) => at.get(a + "," + b)).filter(Boolean);
          // 站主 11/22「後排帶裝的人一定要吃滿」：後排（第 3、4 排）帶裝的先蓋，再來是其他帶裝的，最後才是沒帶裝的；已經被蓋到的不重複算
          // 站主 12/05「基本上海灘的c位跟前牌吃」：後排帶裝的（C 位）最優先，再來是前排（第 1 排）的棋子，其他帶裝的、其他的最後
          // 站主 12/07「海灘的C位才要吃到，C位就是有傷害有帶裝備的人…除了C位就是盡量讓前排吃」＋他自己排的海灘盤（葛雷夫、葛炮、叛徒、雷尼克頓艾希）：
          // 站主 12/07「能多吃就多吃」：每多蓋到一隻都加分（海灘的多加一點）。C位（帶輸出裝的、4／5 費後排）一定要吃：海灘的C位（有海灘羈絆或拿海灘轉職）多吃攻速和回魔最優先，不是海灘的C位其次；再來才是前排（第 1 排、或近戰坦）；沒帶裝的後排（柔依這種）最後
          const wt = (u) => (beachC(u) ? 1000 : carryU(u) ? 600 : u.pos[0] === 0 || (u.pos[0] === 1 && (CH[u.key]?.range ?? 9) <= 1) || tankUnit(u) ? 300 : 150) + (isBeachU(u) ? 50 : 0);
          const sc = ns.filter((u) => !covered.has(u)).reduce((a, u) => a + wt(u), 0) * 10 + ns.length;
          if (!best || sc > best[0]) best = [sc, [r, c], ns];
        }
        if (best) { x.pos = best[1]; best[2].forEach((u) => covered.add(u)); }
      }
      if (!x.pos) { outer: for (const r of [0, 1, 2, 3]) for (const c of [3, 2, 4, 1, 5, 0, 6]) if (!taken.has(r + "," + c)) { x.pos = [r, c]; break outer; } }   // 煉獄偶像是近戰坦（射程 1）：前排中間先放
      if (x.pos) taken.add(x.pos.join(","));
      out.push(x);
    }
    return champs.concat(out);
  }
  const isSpry = (k) => (CH[k]?.traits || []).includes(SPRY);
  const spryOn = (units) => traitN(units, SPRY) >= ((TR[SPRY]?.breakpoints || [3])[0]);
  const starTag = (n) => h("span", { class: "stars s" + n, "aria-label": n + " 星" }, "★".repeat(n));
  const riderBadge = () => h("span", { class: "rider-badge", title: "騎乘者（騎上毛茸茸大夥伴）" }, h("img", { src: "icons/traits/Sprykin.png", alt: "" }));
  // 站主 2026-11-06：「神木的那些小東西不要用字，遊戲裡面也有圖片」→ 用遊戲內頭像（tools/fetch_plant_icons.py）。
  // 石皮樹和生命花在遊戲資料裡是同一隻單位、同一張頭像，所以兩棵樹左下角留一個小字（石／花）分辨
  const PLANT_IMG = { stonebark: "tree", lifebloom: "tree", protector: "protector" };
  const PLANT_MARK = { stonebark: "石", lifebloom: "花" };
  const plantTile = (u) => isIdol(u) ? h("span", { class: "plant pic idol", "aria-label": `${PLANT.idol} ${u.star} 星` }, h("img", { src: "icons/s19/idol.webp", alt: "" }), h("span", { class: "pl-n" }, "煉獄偶像"))
    : isIns(u) ? h("span", { class: "plant ins", "data-tip": PLANT[u.plant], "aria-label": PLANT[u.plant] },
      h("span", { class: "tbg t-gold", "aria-hidden": "true" }, h("span", { class: "tbg-hex" }, traitIco(BEACH, 18))), h("span", { class: "pl-n" }, "樂器" + u.plant.slice(3)))
    : h("span", { class: "plant pic", title: PLANT[u.plant], "aria-label": PLANT[u.plant] },
    h("img", { src: `icons/plants/${PLANT_IMG[u.plant] || "tree"}.webp`, alt: "", onerror: (e) => { e.target.closest(".plant")?.classList.remove("pic"); e.target.src = "icons/traits/Elderwood.png"; } }),
    PLANT_MARK[u.plant] ? h("span", { class: "pl-m", "aria-hidden": "true" }, PLANT_MARK[u.plant]) : null,
    h("span", { class: "pl-n" }, PLANT[u.plant]));
  // 站主 11/20「你弄一個東西要選誰我來選」：S19 心鋼 3 隻選一位本命、5 隻再選第二位（遊戲裡是「偏好選擇器 #1／#2」，強化那隻的技能）。
  // 站主在預覽站選（資料庫 edits 的 bias19:<陣容id>），上線時寫進 site-data 每套的 bias19
  const HS = "Heartsteel";
  const bias19 = (c) => { const e = O.edits?.["bias19:" + c?.id]; if (e === null) return {}; if (e && (e.b1 || e.b2)) return { b1: e.b1 || null, b2: e.b2 || null, own: true }; return c?.bias19 || {}; };
  const biasBadge = (n) => h("span", { class: "bias-b", "data-tip": `心鋼本命${n === 1 ? "一" : "二"}（強化他的技能）`, "aria-label": "心鋼本命" + n }, n === 1 ? "①" : "②");
  function biasRow(c, cs) {
    if (!S19 || !c?.id) return null;
    const n = traitN(cs, HS); if (n < 3) return null;
    const slots = n >= 5 ? 2 : 1;
    const mems = [...new Set(cs.filter((u) => (CH[u.key]?.traits || []).includes(HS) || (u.items || []).some((i) => EM[i]?.trait === HS)).map((u) => u.key))];
    const box = h("div", { class: "bias-row" });
    if (!O.on && !bias19(c).b1 && !bias19(c).b2) return h("p", { class: "small" }, h("b", null, "心鋼本命："), "心鋼 3 隻選一位、5 隻再選第二位，被選到的技能會變強。");
    const paint = () => {
      box.textContent = "";
      const cur = bias19(c);
      box.append(h("span", { class: "small muted" }, "心鋼本命"));
      for (let i = 1; i <= slots; i++) {
        const k = cur["b" + i];
        box.append(h("span", { class: "bias-pick", tabindex: "0", "data-tip": k ? `本命${i === 1 ? "一" : "二"}：${champName(k)}（強化他的技能）` : `心鋼 ${i === 1 ? 3 : 5} 隻可以選一位本命（強化他的技能），站主還沒選` },
          h("b", null, i === 1 ? "①" : "②"), k ? icon("champion", k, "sm") : h("span", { class: "xs muted" }, "未定")));
      }
      if (!(O.on && O.db)) return;
      // 站主 2026-11-26「心剛本命給我一的標誌裝上去棋子不是這樣選在旁邊」：①②是標誌，拖到盤上的棋子（或點一下再點棋子）就裝上去
      for (let i = 1; i <= slots; i++) {
        const armed = O.biasArm?.cid === c.id && O.biasArm.i === i;
        const tok = h("button", { type: "button", class: "bias-tok", "aria-pressed": armed ? "true" : "false",
          title: `把本命${i === 1 ? "一" : "二"}的標誌拖到盤上的心鋼棋子（或點一下再點棋子）`,
          onclick: () => { O.biasArm = armed ? null : { cid: c.id, i }; paint(); if (!armed) ownerNotice(`點盤上的心鋼棋子，把${i === 1 ? "①" : "②"}裝上去。`); } }, i === 1 ? "①" : "②");
        tok.addEventListener("pointerdown", (ev) => {
          if (ev.pointerType === "touch" || ev.button > 0) return;
          const sx = ev.clientX, sy = ev.clientY; let ghost = null;
          const mv = (e) => { if (!ghost && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) { ghost = h("span", { class: "dk-ghost bias-b" }, i === 1 ? "①" : "②"); document.body.append(ghost); }
            if (ghost) { e.preventDefault(); ghost.style.left = e.clientX - 10 + "px"; ghost.style.top = e.clientY - 10 + "px"; } };
          const up = (e) => {
            window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up);
            if (!ghost) return; ghost.remove();
            const cell = document.elementFromPoint(e.clientX, e.clientY)?.closest(".board.edit .hex.has");
            const k = cell && biasAt?.(c, +cell.dataset.r, +cell.dataset.c);
            if (k === undefined) return;
            if (!k || !mems.includes(k)) { ownerNotice("本命只能裝在心鋼的棋子上。"); return; }
            O.biasArm = null; saveBias(c, i, k, slots);
          };
          window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
        });
        box.append(tok);
      }
      if (cur.b1 || cur.b2) box.append(h("button", { type: "button", class: "btn sm ghost", onclick: () => { O.biasArm = null; saveBias(c, 1, null, slots, true); } }, "清掉本命"));
      return;
      const save = async (i, k) => {
        const now = bias19(c), nb = { b1: now.b1 || null, b2: now.b2 || null }; nb["b" + i] = k;
        if (nb.b1 && nb.b1 === nb.b2) nb["b" + (i === 1 ? 2 : 1)] = null;   // 同一隻不能兩個都選
        const key = "bias19:" + c.id, empty = !nb.b1 && !nb.b2;
        const doc = empty ? null : { key, b1: nb.b1, b2: nb.b2, before: "", after: `${nb.b1 || ""},${nb.b2 || ""}`, note: "S19 心鋼本命", at: new Date().toISOString(), where: location.hash || "#home" };
        try { if (doc) await O.db.doc("edits/" + docId(key)).set(doc); else await O.db.doc("edits/" + docId(key)).delete(); O.edits[key] = doc; ownerNotice(doc ? "本命已儲存，下次更新正式站會一起上線。" : "本命已清掉。"); rerender(); }
        catch (err) { ownerNotice("儲存失敗：" + (err?.message || "請再試一次")); }
      };
      for (let i = 1; i <= slots; i++) box.append(h("div", { class: "bias-own" }, h("span", { class: "xs" }, `站主：本命${i === 1 ? "一" : "二"}選誰`),
        mems.map((k) => h("button", { type: "button", class: "bias-opt", "aria-pressed": cur["b" + i] === k ? "true" : "false", title: champName(k), onclick: () => save(i, cur["b" + i] === k ? null : k) }, icon("champion", k, "sm"))),
        cur["b" + i] ? h("button", { type: "button", class: "btn sm ghost", onclick: () => save(i, null) }, "清掉") : null));
    };
    paint(); return box;
  }
  // 本命存檔（①② 標誌裝到棋子上時呼叫）；all＝兩個都清掉
  let biasAt = null;   // 棋盤編輯器設定：(c, r, col) → 那格棋子的 key（沒有棋子回 null）
  async function saveBias(c, i, k, slots = 2, all = false) {
    const now = bias19(c), nb = all ? { b1: null, b2: null } : { b1: now.b1 || null, b2: now.b2 || null };
    if (!all) { nb["b" + i] = k; if (k && nb.b1 === nb.b2) nb["b" + (i === 1 ? 2 : 1)] = null; }
    if (slots < 2) nb.b2 = null;
    const key = "bias19:" + c.id, empty = !nb.b1 && !nb.b2;
    const doc = empty ? null : { key, b1: nb.b1, b2: nb.b2, before: "", after: `${nb.b1 || ""},${nb.b2 || ""}`, note: "S19 心鋼本命", at: new Date().toISOString(), where: location.hash || "#home" };
    try { if (doc) await O.db.doc("edits/" + docId(key)).set(doc); else await O.db.doc("edits/" + docId(key)).delete(); O.edits[key] = doc;
      ownerNotice(doc ? `${k ? champName(k) + "裝上" + (i === 1 ? "①" : "②") + "，" : ""}本命已儲存，下次更新正式站會一起上線。` : "本命已清掉。"); rerender(); }
    catch (err) { ownerNotice("儲存失敗：" + (err?.message || "請再試一次")); }
  }
  // 「裝備可以給誰」（站主 2026-11-26「你就幫我多個區域寫說誰的裝可以給誰，然後讓我選。不要這個甚麼坦裝給誰，我甚至還不能刪掉這個區域」）
  // 一組＝{from, to}：「○○的裝可以給△△」。站主改的存預覽站資料庫 edits 的 give19:<陣容id>（欄位 pairs；空陣列＝整區刪掉）；
  // 上線時寫成 research/data/s19/pbe/owner_give.json → tools/s19_itemsets.py 寫進 site-data 的 give19。沒改過的陣容先用實戰的兩個主坦（tankNote）當第一組。
  const give19 = (c) => { const e = O.edits?.["give19:" + c?.id]; if (e && Array.isArray(e.pairs)) return e.pairs;
    if (Array.isArray(c?.give19)) return c.give19; const tn = c?.tankNote; return tn?.main && tn?.alt ? [{ from: tn.main, to: tn.alt }] : []; };
  // 站主 2026-12-05「把我網站上所有的84還有95都弄個區域教怎麼解斯米奇」：解鎖條件＝玩家 9 級＋同時開 9 個以上非獨有羈絆（金色專屬羈絆不算）。
  // 資料是 tools/s19_post_smeech.py 算好寫進 site-data 的 smeech19：這套九等盤開幾個、最少改動、高手實戰解出來的盤。
  // 站主 2026-12-05「像這種就要算路西恩+一個極速，只能算一種結果…除非要特別哪一隻有跟版面上有連動」：
  // 新放的棋子看它在這張盤上幫開了哪些羈絆，一樣的就是可以互換，合成「任一隻○○」。
  function smGroup(list, boardOf) {
    const out = new Map();
    for (const r of list) {
      const A = new Set(r.traits.map(([k]) => k));
      const kept = boardOf(r).filter((k) => !r.ins.includes(k)).sort();
      // 「我說的連動是能因此多開羈絆」：只算拿掉這隻就會關掉的羈絆
      const brd = boardOf(r), stOf = (x) => (SMC.board.find((u) => u.key === x)?.star || 1), cntOf = (ks) => { const m = new Map(); (SMC.emb || []).forEach((e) => { const t = (D.gamedata.emblems || []).find((x) => x.key === e)?.trait; if (t) m.set(t, (m.get(t) || 0) + 1); }); ks.forEach((x) => smTraits(x).forEach((t) => m.set(t, (m.get(t) || 0) + (t === "KDA" ? stOf(x) : 1)))); return m; };
      const on = (m, t) => TR[t] && TR[t].kind !== "unique" && (TR[t].breakpoints || []).length && (m.get(t) || 0) >= TR[t].breakpoints[0];
      const sig = r.ins.map((k) => { const full = cntOf(brd), wo = cntOf(brd.filter((x) => x !== k)); return [smTraits(k).filter((t) => A.has(t) && on(full, t) && !on(wo, t)).sort().join("+"), k]; });
      const key = kept.join(",") + "|" + sig.map(([c]) => c).sort().join("/");
      let g = out.get(key);
      if (!g) { g = { r, kept, pos: new Map(), cnt: new Map() }; sig.forEach(([c]) => g.cnt.set(c, (g.cnt.get(c) || 0) + 1)); out.set(key, g); }
      sig.forEach(([c, k]) => { const a = g.pos.get(c) || []; if (!a.includes(k)) a.push(k); g.pos.set(c, a); });
    }
    return [...out.values()].map((g) => ({ ...g.r, kept: g.kept, slots: [...g.cnt].map(([c, need]) => ({ traits: c ? c.split("+") : [], need, opts: g.pos.get(c).sort((a, b) => (CH[b]?.cost || 0) - (CH[a]?.cost || 0)) }))
      .sort((a, b) => (a.opts.length > a.need) - (b.opts.length > b.need)) }));
  }
  // 站主 2026-12-12「合作角色要有標誌標出來」：計算器選了這把的合作，那組的棋子名字旁邊加合作圖示（陣容頁不加）
  let SM_CO = null;
  const coMk = (k) => SM_CO ? SM_CO(k) : null;
  function smSlots(kept, slots, extra) {
    return h("span", { class: "sm-chips" }, kept.map((k) => h("span", { class: "unit sm-u" }, icon("champion", k, "xs"), champName(k), coMk(k))),
      slots.map((sl) => sl.opts.length > sl.need
        ? h("span", { class: "sm-any" }, h("small", null, `任${sl.need > 1 ? sl.need : "一"}隻`), traitBadges(sl.traits.map((k) => ({ k, n: null })), { px: 14 }), h("span", { class: "sm-chips" }, sl.opts.map((k) => h("span", { class: "unit sm-u sm-opt" }, icon("champion", k, "xs"), champName(k), extra ? h("small", { class: "muted" }, extra(k)) : null))))
        : sl.opts.map((k) => h("span", { class: "unit sm-u sm-new" }, icon("champion", k, "xs"), champName(k), coMk(k), extra ? h("small", { class: "muted" }, extra(k)) : null))));
  }
  // 站主 2026-12-20「顯示出來的陣容表要能讓別人複製陣容代碼，也要明顯一點」：每個放法下面一顆複製代碼的大按鈕＋代碼本身
  function smCodeRow(units, note) {
    const r = unitsCode19(units);
    if (!r.code) return h("p", { class: "xs muted" }, r.bad?.length ? `這張盤有 ${r.bad.map(champName).join("、")}，遊戲代碼跟別隻重複，沒辦法產生陣容代碼。` : null);
    const codeEl = h("code", { class: "tp-code" }, r.code), msg = h("span", { class: "xs tp-msg", role: "status" });
    const btn = h("button", { type: "button", class: "btn primary tp-copy sm-copy", onclick: async () => {
      track("planner", "smeech"); const ok = await copyText(r.code, codeEl);
      msg.textContent = ok ? "已複製！到遊戲的「戰術規劃」按匯入貼上。" : "瀏覽器不讓複製，請長按／選取旁邊的代碼複製。";
      if (ok) { btn.textContent = "已複製 ✓"; setTimeout(() => { btn.textContent = "📋 複製陣容代碼"; }, 1800); } } }, "📋 複製陣容代碼");
    return h("div", { class: "sm-code" }, btn, codeEl, note ? h("span", { class: "xs muted" }, note) : null, msg);
  }
  function smeechBox(c) {
    SM_CO = null;
    const m = c?.smeech19; if (!S19 || !m) return null;
    const chips = (ks, hi = []) => h("span", { class: "sm-chips" }, ks.map((k) => h("span", { class: "unit sm-u" + (hi.includes(k) ? " sm-new" : "") }, icon("champion", k, "xs"), champName(k))));
    const tb = (list) => traitBadges(list.some(([, n]) => n == null) ? list.map(([k, n]) => ({ k, n })) : activeTraits(Object.fromEntries(list)), { px: 16 });   // 站主 12/07：羈絆順序跟棋盤一樣（專屬最前→稜鏡金銀銅→人數）
    const need = m.need || 9, lvTxt = m.board === "lv10" ? "十等盤（九等時的九隻）" : m.board === "lv8" ? "八等盤＋九等多一格" : "九等盤";
    const box = h("div", { class: "small stack sm-box" },
      h("p", null, h("button", { type: "button", class: "chip", onclick: () => DTAB.go?.("how", "控轉職") }, "已經解出來了？看怎麼控轉職 ↓")),
      h("p", null, h("b", null, "解鎖條件："), `玩家 9 級，而且場上同時開 ${need} 個以上的羈絆（金色那種一隻就開的專屬羈絆不算）。解出來以後商店才會開始出斯米奇，所以下面的盤都不含斯米奇。`),
      h("div", { class: "sm-row" }, h("span", null, `這套的${lvTxt}${m.hadSmeech ? "（先拿掉斯米奇）" : ""}開了 `, h("b", null, `${m.n} 個`), m.n >= need ? "，直接就能解。" : `，還差 ${need - m.n} 個。`), tb(m.traits)));
    if (m.plans?.length) {
      // 站主 2026-12-12「取消超過四隻不顯示的限制」：換超過一半也列出來，只提醒
      if (m.many || m.how === "skip") box.append(h("p", { class: "warn" }, `這套最少要換掉 ${m.minOut} 隻（超過一半），差不多等於換一套陣容，下面的放法看情況再解。`));
      box.append(h("p", { class: "sm-h" }, m.slots === 10 ? `九等九格湊不到 ${need} 個，升到 10 等多一格，放這張：` : m.plans.length > 1 ? `九等放這張就能解（前 ${m.plans.length} 名，跟計算機同一套排法）：` : "九等放這張就能解："));
      if (m.keys?.length) box.append(h("div", { class: "sm-key" }, h("b", null, "很好解的關鍵牌，看到先留在板凳："),
        h("span", { class: "sm-chips" }, m.keys.map(([k, n, t]) => h("span", { class: "unit sm-u sm-new" }, icon("champion", k, "xs"), champName(k), h("small", { class: "muted" }, `前 ${t} 種解法有 ${n} 種要它`))))));
      for (const p of m.plans) box.append(h("div", { class: "sm-plan" },
        smSlots(p.kept || p.board.filter((k) => !p.in.includes(k)), p.slots || p.in.map((k) => ({ traits: [], need: 1, opts: [k] }))),
        h("div", { class: "sm-row" }, h("span", { class: "muted xs" }, `開 ${p.n} 個`), tb(p.traits)),
        smCodeRow([...(p.kept || p.board.filter((k) => !p.in.includes(k))), ...(p.slots ? p.slots.flatMap((sl) => sl.opts.slice(0, sl.need)) : p.in)].map((k) => ({ key: k, items: (c.boards?.[m.board]?.units || []).find((u) => u.key === k)?.items || [] })),
          p.slots?.some((sl) => sl.opts.length > sl.need) ? "「任一隻」用第一隻，換成別隻記得在遊戲裡改" : ""),
        // 站主 2026-12-05「要有圖片不要只有字」：拿掉的棋子用頭像
        h("div", { class: "sm-row xs" }, p.out.length ? [h("span", null, "跟上面的盤比：拿掉"), h("span", { class: "sm-chips" }, p.out.map((k) => h("span", { class: "unit sm-u sm-out" }, icon("champion", k, "xs"), champName(k)))), h("span", null, "，放框起來的")] : h("span", null, "空的格子放框起來的"), h("span", { class: "muted" }, "（「任一隻」裡的棋子幫開的羈絆一樣，放哪隻都可以）"))));
      box.append(h("p", { class: "muted xs" }, "排法：要買的越少越好 → 拿掉的越不重要越好（主C、主坦可以下，但最後才拿，其次是帶裝的）→ 買的越高費越好（9 等高費比較好抓）→ 多開的羈絆越多越好。新放的都當一星算。解出來、買到斯米奇以後再換回原本的盤。"));

    } else if (m.how === "skip") {
      box.append(h("p", null, `這套最少也要換掉 ${m.minOut} 隻（超過一半），等於換一套陣容，不用為了斯米奇硬解。`));
    } else if (m.n < need) {
      box.append(h("p", null, `九等、十等都湊不到 ${need} 個，一般不建議為了斯米奇硬解（要靠轉職徽章多開羈絆）。`));
    }
    box.append(smCollabOpt(c));
    box.append(h("p", null, h("a", { class: "btn", href: `#smeech?comp=${encodeURIComponent(c.id)}` }, "用斯米奇計算器看更多放法（可以輸入板凳上有的）")));
    const pr = m.pro || {};
    if (pr.lv9) box.append(h("p", { class: "muted xs" }, `參考：近期對戰紀錄裡這套打到九等的 ${pr.lv9} 場，有 ${pr.unlocked} 場解出斯米奇。`));
    return box;
  }
  // 站主 2026-12-13「陣容那邊，放一個要求組出來的版面有合作的羈絆」「就是一個選項，可以選擇按下去之後顯示的盤要包括合作羈絆」：
  // 陣容頁解鎖斯米奇區多一個「這把有合作」：選這把抽到的合作組，用計算器同一套算法（一定要開到 3 合作）算這套九等盤，列前 3 種
  const smCoCache = new Map();
  function smCollabOpt(c) {
    const out = h("div", { class: "stack" });
    const lv = ["lv9", "lv10", "lv8"].find((l) => c.boards?.[l]?.units?.length);
    const onBoard = new Set((c.boards?.[lv]?.units || []).map((u) => u.key));
    const run = (gi) => {
      const ck = c.id + ":" + gi;
      if (!smCoCache.has(ck)) {
        const keep = { ...SMC, board: SMC.board, bench: SMC.bench, emb: SMC.emb };
        Object.assign(SMC, { emb: [], bench: [], collab: gi, mustCollab: true, need: 9, slots: 9, comp: "" });
        smcLoadComp(c.id);
        const res = smcSolve();
        const board = SMC.board.slice();
        const L = smGroup(res.list, (r) => [...board.filter((u) => !r.out.includes(u)).map((u) => u.key), ...r.ins]).slice(0, 3);
        smCoCache.set(ck, { L, board, capped: res.capped });
        Object.assign(SMC, keep, { mustCollab: false });
      }
      return smCoCache.get(ck);
    };
    const show = (gi) => {
      out.textContent = "";
      const g = COLLAB19[gi];
      out.append(h("p", null, h("b", null, `第 ${gi + 1} 組合作：`), g.map(champName).join("、")));
      const R = run(gi);
      if (!R.L.length) { out.append(h("p", null, "這組合作在九等九格湊不出合作 3 隻又同時開 9 個羈絆，這把照上面的盤解就好。")); return; }
      SM_CO = (k) => g.includes(k) ? h("span", { class: "smc-co", title: "這把的合作棋子" }, traitBadges([{ k: "Collab", n: null }], { px: 14 })) : null;
      R.L.forEach((r, i) => out.append(h("div", { class: "sm-plan" },
        h("div", { class: "sm-row" }, h("b", null, `#${i + 1}`), h("span", { class: "muted xs" }, ` 開 ${r.n} 個・要買 ${r.ins.length} 隻`), traitBadges(activeTraits(Object.fromEntries(r.traits)), { px: 16 })),
        smSlots(r.kept, r.slots),
        h("div", { class: "sm-row xs" }, r.out.length ? [h("span", null, "跟上面的盤比：拿掉"), h("span", { class: "sm-chips" }, r.out.map((u) => h("span", { class: "unit sm-u sm-out" }, icon("champion", u.key, "xs"), champName(u.key)))), h("span", null, "，放框起來的")] : h("span", null, "空的格子放框起來的")))));
      SM_CO = null;
      out.append(h("p", { class: "muted xs" }, "有合作圖示的是這組的合作棋子。排法跟上面一樣：要買的越少越好 → 拿掉的越不重要越好 → 買的越高費越好。"));
    };
    const list = h("div", { class: "smc-collab-list" });
    // 選好以後組別清單收起來，盤直接顯示在上面（40 組很長，不用往下捲）
    const pickSum = h("summary", null, "選這把的合作組");
    const pickBox = h("details", { open: true }, pickSum, list);
    // 這套盤上已經有的合作棋子越多的組排越前面
    COLLAB19.map((g, i) => [g, i, g.filter((k) => onBoard.has(k)).length]).sort((a, b) => b[2] - a[2] || a[1] - b[1]).forEach(([g, i]) =>
      list.append(h("button", { type: "button", class: "smc-cg", onclick: (e) => {
        list.querySelectorAll(".smc-cg.on").forEach((x) => { x.classList.remove("on"); x.setAttribute("aria-pressed", "false"); });
        e.currentTarget.classList.add("on"); e.currentTarget.setAttribute("aria-pressed", "true");
        out.textContent = ""; out.append(h("p", { class: "muted" }, "算算看…"));
        pickBox.open = false; pickSum.textContent = "換一組合作";
        setTimeout(() => { show(i); out.scrollIntoView({ block: "nearest" }); }, 30);
      }, "aria-pressed": "false" }, h("b", { class: "smc-cg-n" }, String(i + 1)),
        h("span", { class: "sm-chips" }, g.map((k) => h("span", { class: "unit sm-u" + (onBoard.has(k) ? " sm-new" : "") }, icon("champion", k, "xs"), champName(k)))))));
    return h("details", { class: "smc-collab sm-co-opt" },
      h("summary", null, h("b", null, "這把有合作？"), " ", traitBadges([{ k: "Collab", n: null }], { px: 16 }), " ", h("span", { class: "muted" }, "點開選這把的合作組，顯示有開合作的盤")),
      h("p", { class: "xs muted" }, "每局會從 40 組裡抽一組拿到合作羈絆，合作 3 隻開。選了以後，下面的盤一定會開到合作。框起來的是這套盤上本來就有的，越多的排越前面。"),
      out, pickBox);
  }
  // ── 斯米奇計算器（站主 2026-12-05「你要專門做一個小程式去算，讓別人可以輸入這個陣容跟現在有甚麼然後你給出很多結果，從最好到不好的，主坦跟主C不一定不能下…但最好不要」）
  // 網址 #smeech 或 #smeech?comp=<陣容id>。解鎖條件：玩家 9 級＋同時開 9 個以上非獨有羈絆（PBE 第 6 天 8→9）。
  // 站主 2026-12-06「合作是有40個組合的，你去查，然後讓別人也能選這把的合作是甚麼」：每局從 40 組裡抽一組拿到合作羈絆（索娜固定有）。名單照 Mobalytics「Set 19 Collab Combinations」（12/2）
  const COLLAB19 = [["Taric","Camille","Ezreal","Senna","Tibbers","DrMundo"],["Gnar","Camille","Nasus","Yuumi","Shyvana"],["Kennen","Sett","Karthus","Bard","Evelynn","TwistedFate"],["Lillia","Karthus","Camille","Braum","Aurora"],["Taric","Kayn","RenataGlasc","Bard","Shyvana"],["Gnar","Kennen","Gragas","Amumu","Aurora"],["Kayn","Varus","Karthus","Illaoi","Tibbers","Graves"],["Elise","Kayn","Karthus","Malzahar","Jhin"],["Sett","Yunara","Qiyana","Braum","Xayah"],["Kennen","Gnar","Ezreal","RenataGlasc","Evelynn","Locke"],["Kayn","Yunara","Nasus","Senna","Evelynn","NunuWillump"],["Gnar","Yunara","Gragas","Qiyana","Syndra","Vladimir"],["Varus","Zoe","Nasus","Bard","Draven"],["Elise","Gnar","Gragas","Qiyana","Ezreal","Jinx"],["Katarina","Lux","Renekton","KSante","Evelynn","Rell"],["Lillia","Illaoi","RenataGlasc","Briar","Mel"],["Katarina","Zoe","Gragas","Malzahar","Garen"],["Lillia","Sett","RenataGlasc","Draven","Jinx","Vi"],["Lillia","Ezreal","Renekton","Malzahar","Jinx","Zeri"],["Katarina","Yunara","Renekton","Draven","Ahri"],["Katarina","Taric","Karthus","Galio","Xayah"],["Sett","Zoe","RenataGlasc","Senna","Tibbers","Rell"],["Yunara","Zoe","Illaoi","KSante","Jhin"],["Varus","Lux","Renekton","Braum","Garen"],["Sett","Gragas","Karthus","Briar","Yuumi"],["Lillia","Lux","Qiyana","Bard","Yorick"],["Elise","Gragas","RenataGlasc","Draven","Graves"],["Gnar","Taric","Illaoi","Malzahar","Ahri"],["Katarina","Varus","Illaoi","Senna","Tibbers","TwistedFate"],["Elise","Zoe","Nasus","Braum","Yone"],["Taric","Varus","Qiyana","Briar","Vayne","MissFortune"],["Lillia","Yunara","Ezreal","Galio","Garen"],["Gnar","Gragas","Renekton","KSante","Mel"],["Kennen","Karthus","Renekton","Draven","Yone"],["Sett","Varus","Nasus","Malzahar","Aurora"],["Kennen","Zoe","Lux","Galio","Evelynn","DrMundo"],["Katarina","Lillia","Karthus","Syndra","Jinx","NunuWillump"],["Kayn","RenataGlasc","Renekton","Braum","Evelynn","DrMundo"],["Zoe","Camille","Illaoi","Bard","Xayah"],["Elise","Karthus","Qiyana","KSante","Ahri"]];
  const smTraits = (k) => { const t = CH[k]?.traits || []; return SMC.collab != null && COLLAB19[SMC.collab]?.includes(k) && !t.includes("Collab") ? [...t, "Collab"] : t; };
  const SMC = { emb: [], collab: null, need: 9, slots: 9, board: [], bench: [], comp: "", q: "", res: null, hash: null };
  function smcView() {
    let v = $("#smeechv");
    if (!v) { v = h("article", { id: "smeechv", class: "detail block smc", hidden: true }); $("#detail").after(v); }
    return v;
  }
  function smcComps() {
    return D.comps.filter((c) => c.boards && !(c.cats || []).includes("追三") && ["ready", "custom", "branch", "variant"].includes(c.status) && ["lv9", "lv10", "lv8"].some((l) => c.boards[l]?.units?.length));
  }
  function smcLoadComp(id) {
    const c = D.comps.find((x) => x.id === id); SMC.comp = id || "";
    if (!c) return;
    const lv = ["lv9", "lv10", "lv8"].find((l) => c.boards[l]?.units?.length);
    const tanks = [].concat(c.roles?.tank || []);
    let us = c.boards[lv].units.filter((u) => u.key && CH[u.key] && u.key !== "Smeech")
      .map((u) => ({ key: u.key, star: u.star || 1, items: (u.items || []).slice(), role: u.key === c.carrier ? "c" : tanks.includes(u.key) ? "t" : (u.items || []).length ? "i" : "" }));
    if (us.length > SMC.slots) us = us.sort((a, b) => (!!b.role - !!a.role)).slice(0, SMC.slots);
    SMC.board = us; SMC.res = null;
  }
  function smcTarget() {
    const c = D.comps.find((x) => x.id === SMC.comp); const have = new Set(SMC.board.map((u) => u.key));
    if (!c) return new Set();
    return new Set(Object.values(c.boards || {}).flatMap((b) => (b?.units || []).map((u) => u.key)).filter((k) => k && CH[k] && k !== "Smeech" && !have.has(k)));
  }
  function smcSolve() {
    const T = D.gamedata.traits.filter((t) => t.kind !== "unique" && (t.breakpoints || []).length);
    const TI = Object.fromEntries(T.map((t, i) => [t.key, i])), NT = T.length, bp1 = T.map((t) => t.breakpoints[0]);
    const tv = (k, star = 1) => smTraits(k).filter((t) => t in TI).map((t) => [TI[t], t === "KDA" ? star : 1]);
    const slots = SMC.slots, need = SMC.need;
    // 站主 2026-12-13「放一個選項，按下去之後顯示的盤要包括合作羈絆」：mustCollab＝解法一定要開到合作（3 隻）
    const must = SMC.mustCollab && SMC.collab != null && "Collab" in TI ? TI.Collab : -1;
    const base = new Int16Array(NT);
    const board = SMC.board.filter((u) => CH[u.key]);
    const emb = (u) => (u.items || []).filter((it) => it.endsWith("Emblem") && it.slice(0, -6) in TI && !smTraits(u.key).includes(it.slice(0, -6))).map((it) => TI[it.slice(0, -6)]);
    const uv = board.map((u) => [...tv(u.key, u.star), ...emb(u).map((i) => [i, 1])]);
    const pen = (u) => u.role === "c" ? 8 : u.role === "t" ? 6 : u.role === "i" ? 3 : 1;   // 拿掉的代價：主C＞主坦＞帶裝＞其他
    const have = new Set(board.map((u) => u.key));
    const benchKeys = SMC.bench.filter((k) => CH[k] && !have.has(k));
    const pool = [...new Set([...benchKeys, ...D.gamedata.champions.filter((x) => !x.lock && x.cost >= 1 && x.cost <= 5).map((x) => x.key)])].filter((k) => !have.has(k));
    const pv = pool.map((k) => tv(k));
    const owned = new Set(benchKeys);
    // 站主 2026-12-08「除了版面上有的，還要算上我的目標陣容有的牌，這樣我邊D牌邊才能知道有甚麼可以換」：
    // 目標陣容（選的那套）各等級棋盤上有、但現在場上沒有的棋子＝本來就要抓的牌，買它的代價算輕一點（4，一般買 10），結果上標「目標陣容」
    const tgt = smcTarget();
    const out = new Map(); let evals = 0; const CAP = 2500000;
    const cnt = new Int16Array(NT);
    // 站主 2026-12-06「還要加轉職」：手上的轉職徽章，每個＝那個羈絆 +1（放在場上沒有那個羈絆的棋子身上）
    const embT = (SMC.emb || []).map((e) => (D.gamedata.emblems || []).find((x) => x.key === e)?.trait).filter((t) => t in TI);
    const addEmb = () => { for (const t of embT) cnt[TI[t]] += 1; };
    const nAct = () => { let n = 0; for (let i = 0; i < NT; i++) if (cnt[i] >= bp1[i]) n++; return n; };
    const bound = (k) => {   // 再放 k 隻最多還能多開幾個
      const d = []; for (let i = 0; i < NT; i++) if (cnt[i] < bp1[i]) d.push(bp1[i] - cnt[i]);
      d.sort((a, b) => a - b); let s = 0, m = 0; for (const x of d) { if (s + x > 3 * k) break; s += x; m++; } return m;
    };
    const add = (v, s) => { for (const [i, w] of v) cnt[i] += s * w; };
    // 站主 2026-12-10「拿掉4個以上要換就不顯示的限制，不管怎樣都顯示」：拿掉幾隻、放幾隻都不設上限
    const N = board.length, maxRem = N;
    const rems = [];
    (function comb(st, cur) { rems.push(cur.slice()); if (cur.length === maxRem) return; for (let i = st; i < N; i++) { cur.push(i); comb(i + 1, cur); cur.pop(); } })(0, []);
    // 換越少的先算（拿掉＋放上去的總隻數），同樣多再照拿掉的代價；組合太多算到上限時，換得少的一定已經算過
    const chg = (R) => R.length * 2 + slots - N;
    rems.sort((a, b) => chg(a) - chg(b) || a.reduce((s, i) => s + pen(board[i]), 0) - b.reduce((s, i) => s + pen(board[i]), 0));
    const runAll = (order) => { for (const R of order) {
      if (evals > CAP) break;
      const k = slots - (N - R.length);
      if (k < 0) continue;
      cnt.fill(0); addEmb(); board.forEach((u, i) => { if (!R.includes(i)) add(uv[i], 1); });
      const rp = R.reduce((s, i) => s + pen(board[i]), 0);
      const pick = [];
      const dfs = (st, left) => {
        if (evals++ > CAP) return;
        if (!left) {
          const n = nAct(); if (n < need) return;
          if (must >= 0 && cnt[must] < bp1[must]) return;
          const ins = pick.map((j) => pool[j]);
          const buy = ins.filter((x) => !owned.has(x));
          const key = [...board.filter((u, i) => !R.includes(i)).map((u) => u.key), ...ins].sort().join(",");
          const score = buy.reduce((s, x) => s + (tgt.has(x) ? 4 : 10), 0) + rp * 4 + buy.reduce((s, x) => s + (5 - CH[x].cost), 0) * 0.8 - (n - need) * 0.5;
          const old = out.get(key); if (!old || old.score > score) out.set(key, { score, n, out: R.map((i) => board[i]), ins, buy });
          return;
        }
        if (nAct() + bound(left) < need) return;
        if (must >= 0 && bp1[must] - cnt[must] > left) return;   // 合作還差的隻數比剩下的格子多
        for (let j = st; j <= pool.length - left; j++) { pick.push(j); add(pv[j], 1); dfs(j + 1, left - 1); add(pv[j], -1); pick.pop(); if (evals > CAP) return; }
      };
      dfs(0, k);
    } };
    runAll(rems);
    // 換少的組合太多、算到上限還一個都沒有時：反過來從拿掉最多的開始再算一次，保證至少列得出放法
    let capped = evals > CAP;
    if (!out.size && capped) { evals = 0; runAll(rems.slice().reverse()); capped = true; }
    const list = [...out.values()].sort((a, b) => a.score - b.score).slice(0, 200);
    list.forEach((r) => { cnt.fill(0); addEmb(); board.forEach((u) => { if (!r.out.includes(u)) add(uv[board.indexOf(u)], 1); }); r.ins.forEach((k) => add(tv(k), 1)); r.traits = T.map((t, i) => [t.key, cnt[i]]).filter(([, n], i) => n >= bp1[i]); });
    return { list, capped };
  }
  /* ---------- 斯米奇控轉職（站主 2026-12-24「斯米奇是可以控轉職的你知道嗎？幫每一個有斯米奇的陣容計算怎麼控轉職」） ----------
     規則（TFTips 斯米奇徽章表；本站 19.2 高手紀錄對過：盤上只有一個徽章的 65 場，62 場那個羈絆在盤上有別的棋子）：
     - 徽章只會是「還沒啟動、手上也還沒有」的羈絆；第一個只從場上有棋子的羈絆挑，可以挑的剩 1 個以下時，場上沒有的也會混進來。
     - 所以要控第一個：那場把灰色羈絆留兩個，其中一個是想要的（留一個反而會變隨機）。沒有徽章的羈絆（古風、R&B、安可…）灰著也不會抽到。
     直接在瀏覽器照這套現在的盤算，盤改了答案就跟著變，不用另外存資料。 */
  const smeEm = () => (D.gamedata.emblems || []).filter((e) => TR[e.trait]?.breakpoints?.length);
  const smeUT = (u) => { const t = CH[u.key]?.traits || []; return [...t, ...(u.items || []).map((k) => EM[k]?.trait || (/Emblem$/.test(k) ? k.slice(0, -6) : null)).filter((x) => x && !t.includes(x))]; };
  const smeCnt = (units, extra = []) => { const m = {}; for (const u of units) for (const t of smeUT(u)) m[t] = (m[t] || 0) + (STARTR.has(t) ? u.star || 1 : 1); for (const t of extra) m[t] = (m[t] || 0) + 1; return m; };
  const smeOwned = (units, emb = []) => new Set([...units.flatMap((u) => u.items || []), ...emb].map((k) => EM[k]?.trait).filter(Boolean));
  const smeOn = (m, t) => (m[t] || 0) >= (TR[t]?.breakpoints || [99])[0];
  const smePool = (m, own) => smeEm().map((e) => e.trait).filter((t) => (m[t] || 0) > 0 && !smeOn(m, t) && !own.has(t));
  const smeActN = (m) => Object.keys(m).filter((t) => TR[t] && TR[t].kind !== "unique" && smeOn(m, t)).length;
  const smePop = (us) => us.reduce((n, u) => n + (CH[u.key]?.slots || 1), 0);
  const smeRole = (c, k) => k === c?.carrier ? "c" : [].concat(c?.roles?.tank || []).includes(k) ? "t" : "";
  // 這套解出斯米奇之後的盤：盤上本來就有的直接用；沒有的照「可以替換」換上，再不行就換掉最不傷的那隻
  function smeFinal(c) {
    const lvs = ["lv9", "lv10", "lv8", "lv7"], has = (l) => c.boards?.[l]?.units?.some((u) => u.key === "Smeech");
    let lv = lvs.find(has); const cp = (us) => champsOnly(us).filter((u) => CH[u.key]).map((u) => ({ key: u.key, star: u.star || 1, items: (u.items || []).slice() }));
    if (lv) { let us = cp(c.boards[lv].units); const cap = +lv.slice(2);
      if (smePop(us) > cap) { const w = (u) => (u.key === "Smeech" ? 9 : smeRole(c, u.key) ? 8 : u.items.length); us = us.slice().sort((a, b) => w(b) - w(a)); while (smePop(us) > cap) us.pop(); }
      return { units: us, lv: cap, own: true, out: [] }; }
    lv = lvs.slice(0, 3).find((l) => c.boards?.[l]?.units?.length); if (!lv) return null;
    let us = cp(c.boards[lv].units); const sm = { key: "Smeech", star: 1, items: [] };
    if (lv === "lv8" || smePop(us) < 9) return { units: [...us, sm], lv: Math.max(9, smePop(us) + 1), out: [] };
    const fx = (c.flex?.[lv] || []).find((x) => (x.in || []).includes("Smeech"));
    let out = (fx?.out || []).filter((k) => us.some((u) => u.key === k)).slice(0, 1);
    if (!out.length) { let best = null; for (const u of us) { if (smeRole(c, u.key) || (CH[u.key].slots || 1) > 1) continue;
      const s = u.items.length * 2 - smeActN(smeCnt([...us.filter((x) => x !== u), sm])) + CH[u.key].cost * 0.1; if (!best || s < best.s) best = { s, k: u.key }; } if (!best) return null; out = [best.k]; }
    return { units: [...us.filter((u) => !out.includes(u.key)), sm], lv: +lv.slice(2), out };
  }
  // 每個徽章放回原本的盤有沒有用：多開一個羈絆、或升一階
  function smeWant(c, units, emb) {
    const extra = emb.map((k) => EM[k]?.trait).filter(Boolean), m = smeCnt(units, extra), own = smeOwned(units, emb), jazz = (m.Jazz || 0) >= 2, ct = CH[c?.carrier]?.traits || [];
    const root = c ? String(c.id).split("__")[0] : null, sib = c ? D.comps.filter((x) => x.status === "ready" && !x.hidden && x.id !== c.id && String(x.id).split("__")[0] === root) : [];
    return smeEm().map((e) => {
      const t = e.trait, n = m[t] || 0, bp = TR[t].breakpoints, add = 1, to = bp.filter((x) => x > n && x <= n + add).pop();
      if (own.has(t)) return null;
      const b = (c?.bonus || []).find((x) => x.type === "emblem" && x.key === e.key && x.chg < 0), v = sib.find((x) => (x.required || []).some((r) => r.key === e.key));
      if (!to && !b && !v) return null;
      let s = !to ? 0 : n < bp[0] ? 3 + (jazz ? 1 : 0) : 2.5; if (to && ct.includes(t)) s += 2; if (b) s += Math.min(3, 0.5 - b.chg * 4); if (v) s += 2;
      return { t, key: e.key, n, to: to || null, open: !!to && n < bp[0], b, v, s };
    }).filter(Boolean).sort((a, b) => b.s - a.s);
  }
  // 那一場怎麼擺：最多下 2 隻、上 2 隻（deep＝3 隻），主C、主坦、斯米奇不動
  function smePlan(c, units, emb, wants, deep) {
    const Ts = [...new Set([...smeEm().map((e) => e.trait), ...D.gamedata.traits.filter((t) => t.kind !== "unique" && t.breakpoints?.length).map((t) => t.key)])], TI = Object.fromEntries(Ts.map((t, i) => [t, i])), NT = Ts.length, NE = smeEm().length;
    const bp = Ts.map((t) => TR[t].breakpoints[0]), own = smeOwned(units, emb), ownA = Ts.map((t) => own.has(t));
    const vec = (u) => smeUT(u).filter((t) => t in TI).map((t) => [TI[t], STARTR.has(t) ? u.star || 1 : 1]);
    const cnt = new Int16Array(NT), add = (v, s) => { for (const [i, w] of v) cnt[i] += s * w; };
    units.forEach((u) => add(vec(u), 1)); emb.forEach((k) => { const t = EM[k]?.trait; if (t in TI) cnt[TI[t]]++; });
    const act = () => { let n = 0; for (let i = 0; i < NT; i++) if (cnt[i] >= bp[i]) n++; return n; }, act0 = act();
    const have = new Set(units.map((u) => u.key)), tgt = new Set(Object.values(c?.boards || {}).flatMap((b) => (b?.units || []).map((u) => u.key)));
    const outs = units.filter((u) => u.key !== "Smeech" && !smeRole(c, u.key) && (CH[u.key].slots || 1) === 1).map((u) => ({ k: u.key, v: vec(u), p: (u.items || []).length ? 3 : 1 }));
    const ins = D.gamedata.champions.filter((x) => (!x.lock || tgt.has(x.key)) && x.key !== "Smeech" && x.cost >= 1 && x.cost <= 5 && (x.slots || 1) === 1 && !have.has(x.key)).map((x) => ({ k: x.key, v: vec({ key: x.key, star: 1 }), p: tgt.has(x.key) ? 0.8 : 1.5 + [0, 0.4, 0.25, 0.1, 0, 0.15][x.cost] }));
    const W = new Float32Array(NT), isT = new Uint8Array(NT); wants.forEach((w) => { W[TI[w.t]] = w.s; isT[TI[w.t]] = 1; });
    const best = {}, R = [], A = [], pool = new Int16Array(NE), MX = deep ? 3 : 2;
    const test = (cost) => {
      let n = 0; for (let i = 0; i < NE; i++) if (cnt[i] > 0 && cnt[i] < bp[i] && !ownA[i]) { if (n === 3) return; pool[n++] = i; }
      if (n < 2) return; let base = null;
      for (let a = 0; a < n; a++) { const i = pool[a]; if (!isT[i]) continue; let g = 0; for (let b = 0; b < n; b++) if (b !== a && W[pool[b]] > 0) g++;
        base ??= cost + (act0 - act()) * 0.4; const s = base - (g / (n - 1)) * 1.2, key = i * 4 + n, o = best[key]; if (!o || s < o.s) best[key] = { s, c: base, out: R.map((x) => x.k), in: A.map((x) => x.k), pool: Array.from(pool.slice(0, n), (x) => Ts[x]) }; }
    };
    const inn = (st, left, cost) => { test(cost + left * 1.8); if (!left) return; for (let j = st; j < ins.length; j++) { A.push(ins[j]); add(ins[j].v, 1); inn(j + 1, left - 1, cost + ins[j].p); add(ins[j].v, -1); A.pop(); } };
    const rem = (st, cost) => { inn(0, R.length, cost); if (R.length === MX) return; for (let j = st; j < outs.length; j++) { R.push(outs[j]); add(outs[j].v, -1); rem(j + 1, cost + outs[j].p); add(outs[j].v, 1); R.pop(); } };
    rem(0, 0);
    return (t) => { const a = best[TI[t] * 4 + 2], b = best[TI[t] * 4 + 3]; return { half: a || null, third: b && (!a || b.out.length < a.out.length) ? b : null }; };
  }
  const smeMemo = new Map();
  function smeSolve(c, F, emb = [], deep = false, only = null) {
    const ck = JSON.stringify([c?.id, F.units, emb, deep, only]); if (smeMemo.has(ck)) return smeMemo.get(ck);
    const m = smeCnt(F.units, emb.map((k) => EM[k]?.trait).filter(Boolean)), own = smeOwned(F.units, emb), pool = smePool(m, own);
    const all = smeWant(c, F.units, emb), wants = only ? [...all.filter((w) => w.t === only), ...(all.some((w) => w.t === only) ? [] : [{ t: only, key: smeEm().find((e) => e.trait === only)?.key, n: m[only] || 0, to: null, s: 0.1 }])] : all;
    const get = smePlan(c, F.units, emb, only ? [...wants, ...all.filter((w) => w.t !== only)] : wants, deep);
    const val = Object.fromEntries(all.map((w) => [w.t, w.s])), mean = (ts) => ts.reduce((x, t) => x + (val[t] || 0), 0) / ts.length;
    // 排序：抽到的平均有多好用 − 換牌的代價；不用換、兩個又都用得到的會排最前面
    const net = (w) => Math.max(...[w.half, w.third].filter(Boolean).map((x) => mean(x.pool) - x.c * 0.4), -99);
    const rows = wants.map((w) => ({ ...w, ...get(w.t) })).filter((w) => w.half || w.third || only).map((w) => ({ ...w, net: net(w) })).sort((x, y) => y.net - x.net || y.s - x.s);
    const r = { pool, m, own, all, rows }; smeMemo.set(ck, r); return r;
  }
  const smeOdds = (n) => n === 2 ? "一半一半" : n === 3 ? "各約 1/3" : `各約 1/${n}`;
  const smeEmb = (t, good) => h("span", { class: "sme-e" + (good ? " good" : "") }, icon("item", smeEm().find((e) => e.trait === t)?.key, "xs"), traitName(t));
  const smeUse = (w) => [w.to ? (w.open ? `多開一個羈絆：${traitName(w.t)} ${w.n}→${w.to}` : `升一階：${traitName(w.t)} ${w.n}→${w.to}`) : "", w.b ? `高手拿到這個徽章 ${w.b.n} 場，名次 ${fmtChg(w.b.chg)}` : "", w.v ? ["可以轉", h("a", { href: "#" + slug(w.v.id) }, w.v.name)] : ""].filter((x) => x && x.length).flatMap((x, i) => [i ? "；" : "", x]);
  function smeRows(c, F, R, emb = [], max = 3) {
    const good = new Set(R.all.map((w) => w.t)), us = (ks, cls) => h("span", { class: "sm-chips" }, ks.map((k) => h("span", { class: "unit sm-u" + cls }, icon("champion", k, "xs"), champName(k))));
    const plan = (p, note) => {
      const board = [...F.units.filter((u) => !p.out.includes(u.key)), ...p.in.map((k) => ({ key: k, star: 1, items: [] }))];
      const chg = p.out.length || p.in.length, em = p.pool.filter((t) => good.has(t)).slice(0, 2);
      const who = (t) => F.units.filter((u) => !smeUT(u).includes(t) && (u.items || []).length < 3 && u.key !== c?.carrier).sort((a, b) => (a.items || []).length - (b.items || []).length || (CH[b.key]?.cost || 0) - (CH[a.key]?.cost || 0)).slice(0, 2);
      return h("div", { class: "sme-p" }, note ? h("p", null, h("b", null, note)) : null, h("ol", { class: "sme-step" },
        h("li", null, h("div", null, chg ? [h("p", null, "開打前換這幾隻："), h("div", { class: "sme-sw" }, p.out.length ? [h("span", { class: "smc-down" }, "下場"), us(p.out, " sm-out")] : null, p.in.length ? [h("span", { class: "sme-up" }, "上場"), us(p.in, " sm-new")] : null)] : h("p", null, h("b", null, "不用換，照原本的盤打。")),
          p.out.length > p.in.length ? h("p", { class: "xs muted" }, `這場少放 ${p.out.length - p.in.length} 隻，空格不要補別的。`) : null)),
        h("li", null, h("div", null, h("p", null, "讓斯米奇在場上打，節奏放滿就會掉徽章，一場沒掉就下一場照樣擺。會掉的只有這幾個："), h("p", { class: "sme-r" }, p.pool.map((t) => smeEmb(t, good.has(t))), h("b", null, smeOdds(p.pool.length))))),
        h("li", null, h("div", null, h("p", null, chg ? "拿到之後換回原本的盤，徽章這樣給：" : "拿到之後徽章這樣給："), em.map((t) => { const w = who(t); return w.length ? h("p", { class: "sme-r" }, smeEmb(t, true), "→", w.map((u, i) => [i ? "或" : null, icon("champion", u.key, "xs"), champName(u.key)])) : null; })))),
        chg ? h("details", { class: "small" }, h("summary", null, "開打那場的盤和陣容代碼"), traitBadges(activeTraits(smeCnt(board, emb.map((k) => EM[k]?.trait).filter(Boolean))), { px: 16 }), smCodeRow(board)) : null);
    };
    // 同一種擺法抽到兩個都有用的，合成一條
    const G = []; for (const w of R.rows) { const k = w.half ? [w.half.out, w.half.in].map((x) => x.slice().sort().join()).join("|") : null, g = k != null && G.find((x) => x.k === k); if (g) g.ws.push(w); else G.push({ k, w, ws: [w] }); }
    return G.slice(0, max).map(({ w, ws }) => h("div", { class: "sme-t" },
      ws.map((w) => h("div", { class: "sme-th" }, icon("item", w.key, "sm"), h("div", null, h("b", null, `想要${itemName(w.key)}`), h("p", { class: "small" }, w.to || w.b || w.v ? smeUse(w) : "放回這套盤沒有多開也沒有升階，只是抽得到。")))),
      w.half ? plan(w.half) : null, w.third && ws.length === 1 ? plan(w.third, "少換一隻的做法") : null, !w.half && !w.third ? h("p", { class: "small muted" }, "換 3 隻以內控不到。") : null));
  }
  function smeNow(R) {
    const good = new Set(R.all.map((w) => w.t)), n = R.pool.length;
    return h("div", { class: "sme-now" }, h("b", null, "照這張盤直接打，第一個徽章："),
      n >= 2 ? h("p", { class: "sme-r" }, R.pool.map((t) => smeEmb(t, good.has(t))), h("b", null, smeOdds(n)), h("span", { class: "xs muted" }, R.pool.some((t) => good.has(t)) ? "框起來的是這套用得到的" : "都是這套用不到的，要控"))
        : h("p", { class: "small" }, n ? ["灰色羈絆只剩", smeEmb(R.pool[0], good.has(R.pool[0])), "一個，場上沒有的羈絆也會混進來，抓不準。"] : "沒有灰色羈絆可以抽，場上沒有的羈絆會隨機給一個，抓不準。"));
  }
  const smeRule = () => h("ul", { class: "list small" },
    h("li", null, "第一個徽章只從「場上有棋子、還沒開」的灰色羈絆裡挑，已經開的、手上已經有徽章的不會給。"),
    h("li", null, h("b", null, "灰色羈絆留兩個最準。"), "只留一個，場上沒有的羈絆也會混進來，反而變隨機。"),
    h("li", null, "開打前換好，徽章到手再換回原本的盤。第二個開始，場上沒有棋子的羈絆也會給，控不準。"));
  const smeSrc = () => h("p", { class: "xs muted" }, "規則來源：TFTips 的斯米奇徽章表。機率是假設每個灰色羈絆一樣，官方沒有公布。");
  const smeHas = (c) => !!c?.boards && (Object.values(c.boards).some((b) => b?.units?.some((u) => u.key === "Smeech")) || !!c.smeech19);
  function smeBox(c) {
    if (!S19 || !smeHas(c)) return null;
    const F = smeFinal(c); if (!F) return null;
    const out = h("div", { class: "small stack sm-box sme" });
    // 打開陣容頁先不算，捲到附近才算（每套約 0.1 秒）
    const run = () => { const R = smeSolve(c, F);
      out.append(...[smeRule(),
        F.own ? null : h("p", { class: "xs muted" }, F.out.length ? `這套的盤沒放斯米奇，下面算的是解出來之後拿掉${F.out.map(champName).join("、")}、換上斯米奇的盤。` : "這套的盤沒放斯米奇，下面算的是多一格放斯米奇的盤。"),
        smeNow(R), ...smeRows(c, F, R), R.rows.length ? null : h("p", null, "這套換 2 隻以內控不到有用的徽章，照原本的盤打就好。"),
        h("p", null, h("a", { class: "btn", href: `#smeech?comp=${encodeURIComponent(c.id)}&m=emb` }, "自己改盤、選別的徽章")), smeSrc()].filter(Boolean)); };
    if (typeof IntersectionObserver === "function") { const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect(); run(); } }, { rootMargin: "900px" }); out.style.minHeight = "2rem"; io.observe(out); } else run();
    return out;
  }
  // 計算器的「控轉職」分頁：沒選陣容＝全部有斯米奇的陣容一張表；選了＝可以改盤、選手上的徽章、指定想要哪個
  const SME = { comp: "", F: null, emb: [], want: null, q: "" };
  const smeLoad = (id) => { const c = compById(id); SME.comp = c ? id : ""; SME.F = c ? smeFinal(c) : null; SME.emb = []; SME.want = null; SME.q = ""; };
  const smeComps = () => D.comps.filter((c) => !c.hidden && ["ready", "custom", "branch", "variant"].includes(c.status) && smeHas(c));
  function smeView(body, redraw) {
    const c = SME.comp ? compById(SME.comp) : null, draw = () => { const y = window.scrollY; redraw(); window.scrollTo(0, y); };
    body.append(smeRule(), stepH(1, "陣容"), smcPicker(draw, SME, smeLoad, smeComps, () => { SME.comp = ""; SME.F = null; }, "看全部"));
    if (!c || !SME.F) {
      const box = h("div", { class: "sme-all" }); body.append(h("h3", null, "每一套怎麼控"), box, smeSrc());
      const L = smeComps().filter((x) => x.status !== "custom").sort((a, b) => (smeFinal(b)?.own ? 1 : 0) - (smeFinal(a)?.own ? 1 : 0) || TORD(a) - TORD(b) || (a.rank ?? 99) - (b.rank ?? 99));
      let i = 0, own = null; const step = () => { if (!box.isConnected && i) return; const t0 = performance.now();
        while (i < L.length && performance.now() - t0 < 60) { const x = L[i++], F = smeFinal(x); if (!F) continue; const R = smeSolve(x, F), w = R.rows[0], p = w && (w.half || w.third), good = new Set(R.all.map((y) => y.t));
          if (own !== !!F.own) { own = !!F.own; box.append(h("h4", null, own ? "盤上就有斯米奇" : "盤上沒放，但解得出來")); }
          box.append(h("button", { type: "button", class: "sme-a", onclick: () => { smeLoad(x.id); redraw(); window.scrollTo(0, 0); } },
            h("span", { class: "sme-an" }, icon("champion", compIcon(x), "sm"), h("b", null, x.name), x.tier ? h("b", { class: "tl t-" + x.tier }, x.tier) : null),
            h("span", { class: "sme-ac" }, h("small", null, "不控"), R.pool.length ? [R.pool.map((t) => smeEmb(t, good.has(t))), R.pool.length === 1 ? "＋隨機" : null] : "隨機"),
            h("span", { class: "sme-ac" }, h("small", null, "控成"), p ? [p.pool.map((t) => smeEmb(t, good.has(t))), h("span", { class: "sme-ax" }, p.out.length ? ["下", p.out.map((k) => icon("champion", k, "xs"))] : null, p.in.length ? ["上", p.in.map((k) => icon("champion", k, "xs"))] : null, !p.out.length && !p.in.length ? "不用換" : null)] : "照原本的盤打"))); }
        if (i < L.length) setTimeout(step, 0); }; setTimeout(step, 0);
      return;
    }
    const F = SME.F, cap = F.lv, ch = () => { SME.want = SME.want; draw(); };
    const cpk = champPicker(SME, (k) => { F.units.push({ key: k, star: 1, items: [] }); ch(); }, (k) => F.units.some((u) => u.key === k));
    body.append(...[stepH(2, `場上的棋子（${smePop(F.units)}／${cap}）`, h("button", { type: "button", class: "chip", onclick: () => { SME.F = smeFinal(c); draw(); } }, "還原")),
      F.own ? null : h("p", { class: "xs muted" }, F.out.length ? `這套的盤沒放斯米奇，先拿掉${F.out.map(champName).join("、")}換上。` : "這套的盤沒放斯米奇，先多放一隻。"),
      h("div", { class: "sm-chips" }, F.units.map((u) => h("span", { class: "unit sm-u smc-u", role: "button", tabindex: "0", title: u.key === "Smeech" ? "斯米奇要在場上" : "點一下下場", onclick: () => { if (u.key === "Smeech") return; F.units = F.units.filter((x) => x !== u); ch(); }, onkeydown: (e) => { if (e.key === "Enter" && u.key !== "Smeech") { F.units = F.units.filter((x) => x !== u); ch(); } } }, icon("champion", u.key, "xs"), champName(u.key)))),
      smePop(F.units) > cap ? h("p", { class: "warn small" }, `超過 ${cap} 人口了，點一隻下場。`) : null, cpk,
      stepH(3, "手上已經有的徽章"), h("div", { class: "sme-pk" }, smeEm().map((e) => h("button", { type: "button", class: "sme-b", "aria-pressed": SME.emb.includes(e.key) ? "true" : "false", onclick: () => { SME.emb = SME.emb.includes(e.key) ? SME.emb.filter((x) => x !== e.key) : [...SME.emb, e.key]; ch(); } }, icon("item", e.key, "xs"), traitName(e.trait)))),
      stepH(4, "想要哪個徽章"), h("div", { class: "sme-pk" }, h("button", { type: "button", class: "sme-b", "aria-pressed": SME.want ? "false" : "true", onclick: () => { SME.want = null; ch(); } }, "幫我挑"), smeEm().filter((e) => !SME.emb.includes(e.key)).map((e) => h("button", { type: "button", class: "sme-b", "aria-pressed": SME.want === e.trait ? "true" : "false", onclick: () => { SME.want = e.trait; ch(); } }, icon("item", e.key, "xs"), traitName(e.trait))))].filter(Boolean));
    const res = h("div", { class: "stack sm-box sme" }, h("p", { class: "muted" }, "算算看…")); body.append(h("h3", null, "怎麼控"), res, smeSrc());
    setTimeout(() => { if (!res.isConnected) return; const want = SME.want && !SME.emb.some((k) => EM[k]?.trait === SME.want) ? SME.want : null;
      let R = smeSolve(c, F, SME.emb, false, want); if (want && !R.rows[0]?.half) R = smeSolve(c, F, SME.emb, true, want);
      res.replaceChildren(smeNow(R), ...smeRows(c, F, R, SME.emb, 6), ...(R.rows.length ? [] : [h("p", null, "換 2 隻以內控不到有用的徽章，照原本的盤打就好。")])); }, 20);
  }
  // 計算機的選陣容：像 T 度表一樣照評級一列一列排、可以搜尋陣容名或棋子名
  function smcPicker(redraw, S = SMC, load = smcLoadComp, getList = smcComps, clear = () => { S.comp = ""; S.board = []; S.res = null; }, clearTxt = "不選，自己排") {
    const all = getList().filter((c) => !c.hidden);
    const cur = all.find((c) => c.id === S.comp) || D.comps.find((c) => c.id === S.comp);
    const card = (c) => h("button", { type: "button", class: "smc-cc" + (c.id === S.comp ? " on" : ""), "aria-pressed": c.id === S.comp ? "true" : "false",
      onclick: () => { load(c.id); S.pickOpen = false; redraw(); } },
      icon("champion", compIcon(c), "sm"),
      h("span", { class: "smc-cn" }, h("span", { class: "nm" }, c.name),
        h("span", { class: "smc-ci" }, coreShown(c, 3, [compIcon(c)].filter(Boolean)).slice(1).map((k) => icon("champion", k, "xs")))));
    if (cur && !S.pickOpen) return h("div", { class: "smc-cur" }, card(cur),
      h("button", { type: "button", class: "chip", onclick: () => { S.pickOpen = true; redraw(); } }, "換陣容"),
      h("button", { type: "button", class: "chip", onclick: () => { clear(); S.pickOpen = true; redraw(); } }, clearTxt));
    const hit = (c, q) => !q || c.name.toLowerCase().includes(q) || Object.values(c.boards || {}).some((b) => (b?.units || []).some((u) => u.key && (champName(u.key).toLowerCase().includes(q) || u.key.toLowerCase().includes(q))));
    const lanes = [{ id: "all", label: "全部" }, ...LANES.map((l) => ({ id: l.id, label: l.label }))];
    const lane = S.lane || "all";
    const box = h("div", { class: "smc-picker" },
      h("div", { class: "smc-line" },
        // 站主 2026-12-05「不能打字阿」：注音輸入時每打一個字就整塊重畫，輸入框被換掉、組字中斷 → 改成只重畫下面的列表，組字中（isComposing）不動
        h("input", { type: "search", placeholder: "搜尋陣容名或棋子名（例：阿璃、海灘）", value: S.cq || "", "aria-label": "搜尋陣容",
          oninput: (e) => { if (e.isComposing) return; S.cq = e.target.value; fillRows(); },
          oncompositionend: (e) => { S.cq = e.target.value; fillRows(); } }),
        h("span", { class: "smc-lanes" }, lanes.map((l) => h("button", { type: "button", class: "chip" + (l.id === lane ? " on" : ""), "aria-pressed": l.id === lane ? "true" : "false", onclick: () => { S.lane = l.id; redraw(); } }, l.label)))));
    const rowsBox = h("div", { class: "smc-rows" });
    box.append(rowsBox);
    const fillRows = () => {
    rowsBox.textContent = "";
    const q = (S.cq || "").trim().toLowerCase();
    const list = all.filter((c) => (lane === "all" || c.lane === lane) && hit(c, q));
    const rows = [["S", "S"], ["A", "A"], ["B", "B"], ["C", "C"], [null, "研究中"]];
    let any = false;
    for (const [t, label] of rows) {
      const cs = list.filter((c) => (t ? c.tier === t : !["S", "A", "B", "C"].includes(c.tier))).sort(cellSort);
      if (!cs.length) continue; any = true;
      // 站主 2026-12-05「不要全部攤開」：每一級先收起來，只露評級、套數和頭像；點開才看卡片。有打搜尋字就自動打開
      S.openT = S.openT || {};
      const open = !!q || !!S.openT[label];
      const d = h("details", { class: "smc-row", open: open || null, ontoggle: (e) => { S.openT[label] = e.target.open; } },
        h("summary", { class: "smc-sum" }, h("span", { class: "tb-tier smc-t t-" + (t || "R") }, label), h("span", { class: "smc-cnt" }, `${cs.length} 套`),
          h("span", { class: "smc-peek" }, cs.slice(0, 10).map((c) => icon("champion", compIcon(c), "xs")))),
        h("div", { class: "smc-cards" }, cs.map(card)));
      rowsBox.append(d);
    }
    if (!any) rowsBox.append(h("p", { class: "muted xs" }, "找不到符合的陣容。"));
    };
    fillRows();
    if (cur) box.append(h("p", null, h("button", { type: "button", class: "chip", onclick: () => { S.pickOpen = false; redraw(); } }, "收起來")));
    return box;
  }
  function renderSmeech(hsh) {
    const v = smcView();
    if (hsh !== SMC.hash) { const q = new URLSearchParams(hsh.split("?")[1] || ""); if (q.get("comp")) smcLoadComp(q.get("comp")); SMC.mode = q.get("m") === "emb" ? "emb" : ""; if (SMC.mode) smeLoad(q.get("comp")); SMC.hash = hsh; }
    navCur("#smeech");
    v.textContent = "";
    SM_CO = (k) => SMC.collab != null && COLLAB19[SMC.collab]?.includes(k) ? h("span", { class: "smc-co", title: "這把的合作棋子" }, traitBadges([{ k: "Collab", n: null }], { px: 14 })) : null;
    const chip = (k, extra) => h("span", { class: "unit sm-u" + (extra?.cls || "") }, icon("champion", k, "xs"), champName(k), coMk(k), extra?.tail || null);
    const roleTxt = { c: "主C", t: "主坦", i: "帶裝" };
    const draw = () => {
      body.classList.toggle("sme-m", SMC.mode === "emb"); lead.hidden = SMC.mode === "emb";
      modeRow.replaceChildren(segCtl("要算什麼", [["", "怎麼解鎖"], ["emb", "控轉職"]], SMC.mode || "", (m) => { SMC.mode = m; if (m && !SME.comp && SMC.comp) smeLoad(SMC.comp); draw(); }));
      if (SMC.mode === "emb") { body.textContent = ""; smeView(body, draw); return; }
      const oldPick = body.querySelector(".smc-pick"), y = window.scrollY;
      if (oldPick) SMC.pickTop = oldPick.scrollTop;
      body.textContent = "";
      requestAnimationFrame(() => { const pk = body.querySelector(".smc-pick"); if (pk && SMC.pickTop) pk.scrollTop = SMC.pickTop; if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
      // 站主 2026-12-05「讓計算器可以查陣容，然後選陣容的版面不要這樣就一條，要像T度表那樣的版面」
      const sel = smcPicker(() => draw());
      const slotSel = h("select", { "aria-label": "人口", onchange: (e) => { SMC.slots = +e.target.value; SMC.res = null; draw(); } },
        [9, 10].map((n) => { const o = h("option", { value: n }, `${n} 人口（${n} 等）`); if (n === SMC.slots) o.selected = true; return o; }));
      // 站主 2026-12-06「點擊上面角色的場上跟板凳上就是讓他下場，右鍵他就是到板凳上。也要可以用拖的」
      // 場上：左鍵＝下場、右鍵＝放到板凳、拖到板凳那排＝放板凳；板凳：左鍵＝拿掉、右鍵＝上場、拖到場上那排＝上場。☆／★ 只切帶裝
      const unitBtn = (k, opts) => h("span", { class: "unit sm-u smc-u" + (opts.cls || ""), role: "button", tabindex: "0", draggable: "true", title: opts.tip, "aria-label": champName(k) + "：" + opts.tip,
        onclick: (e) => { if (e.target.closest(".smc-x")) return; opts.left(); },
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); opts.left(); } },
        oncontextmenu: (e) => { e.preventDefault(); opts.right(); },
        ondragstart: (e) => { e.dataTransfer.setData("text/plain", "smc:" + k); e.dataTransfer.effectAllowed = "move"; } },
        icon("champion", k, "xs"), champName(k), coMk(k), opts.tail || null);
      const boardRow = h("div", { class: "sm-chips" }, SMC.board.length ? SMC.board.map((u, i) => unitBtn(u.key, { cls: u.role ? " smc-role" : "", tip: "左鍵下場、右鍵放板凳",
        left: () => { SMC.board.splice(i, 1); SMC.res = null; draw(); }, right: () => smcAdd(u.key, "bench"),
        // 站主 2026-12-06「場上要能選一星還兩星」：點星星切 1→2→3 星（K/DA 照星數算）
        tail: [h("button", { type: "button", class: "smc-x smc-star", title: "切換星級（1→2→3）", "aria-label": `${champName(u.key)} ${u.star || 1} 星，點一下切換`,
            onclick: (e) => { e.stopPropagation(); u.star = (u.star || 1) % 3 + 1; SMC.res = null; draw(); } }, "★".repeat(u.star || 1)),
          u.role ? h("small", { class: "muted" }, roleTxt[u.role]) : null,
          h("button", { type: "button", class: "smc-x", title: "這隻帶裝（拿掉的代價變高）", "aria-pressed": u.role ? "true" : "false", onclick: (e) => { e.stopPropagation(); u.role = u.role ? "" : "i"; SMC.res = null; draw(); } }, u.role ? "★" : "☆")] }))
        : h("span", { class: "muted xs" }, "還沒有棋子（下面的棋子左鍵或拖過來）"));
      const benchRow = h("div", { class: "sm-chips" }, SMC.bench.length ? SMC.bench.map((k, i) => unitBtn(k, { tip: "左鍵拿掉、右鍵上場",
        left: () => { SMC.bench.splice(i, 1); SMC.res = null; draw(); }, right: () => smcAdd(k, "board") }))
        : h("span", { class: "muted xs" }, "沒有（全部當作要買；下面的棋子右鍵或拖過來）"));
      const search = h("input", { type: "search", placeholder: "搜尋棋子名稱", value: SMC.q, "aria-label": "搜尋棋子", oninput: (e) => { if (e.isComposing) return; SMC.q = e.target.value; fillPick(); }, oncompositionend: (e) => { SMC.q = e.target.value; fillPick(); } });
      const pickList = h("div", { class: "smc-pick", onscroll: (e) => { SMC.pickTop = e.target.scrollTop; } });
      const fillPick = () => {
        pickList.textContent = "";
        const q = SMC.q.trim().toLowerCase();
        D.gamedata.champions.filter((x) => x.key !== "Smeech" && (!q || champName(x.key).toLowerCase().includes(q) || (x.en || "").toLowerCase().includes(q))).sort((a, b) => a.cost - b.cost)
          // 站主 2026-12-06「左鍵上場右鍵板凳…不然就是可以用拖的放到上面去」：只放頭像＋名字，左鍵上場、右鍵板凳、也可以拖到場上／板凳那排
          .forEach((x) => pickList.append(h("button", { type: "button", class: "smc-pk" + (SMC.board.some((u) => u.key === x.key) ? " on" : SMC.bench.includes(x.key) ? " bn" : ""), draggable: "true",
            title: `${champName(x.key)}：左鍵上場、右鍵放板凳（也可以拖）`, "aria-label": `${champName(x.key)}（左鍵上場、右鍵板凳）`,
            onclick: () => smcAdd(x.key, SMC.pickMode === "bench" ? "bench" : "board"),
            oncontextmenu: (e) => { e.preventDefault(); smcAdd(x.key, "bench"); },
            ondragstart: (e) => { e.dataTransfer.setData("text/plain", "smc:" + x.key); e.dataTransfer.effectAllowed = "copy"; } },
            icon("champion", x.key, "sm"), h("span", { class: "smc-pk-n" }, champName(x.key)), coMk(x.key))));
      };
      const smcAdd = (k, where) => {
        if (where === "board") { SMC.bench = SMC.bench.filter((x) => x !== k); if (!SMC.board.some((u) => u.key === k)) SMC.board.push({ key: k, star: 1, items: [], role: "" }); }
        else { SMC.board = SMC.board.filter((u) => u.key !== k); if (!SMC.bench.includes(k)) SMC.bench.push(k); }
        SMC.res = null; draw();
      };
      const dropTo = (el, where) => {
        el.addEventListener("dragover", (e) => { if ([...e.dataTransfer.types].includes("text/plain")) { e.preventDefault(); el.classList.add("smc-drop"); } });
        el.addEventListener("dragleave", () => el.classList.remove("smc-drop"));
        el.addEventListener("drop", (e) => { const v = e.dataTransfer.getData("text/plain"); el.classList.remove("smc-drop"); if (v.startsWith("smc:")) { e.preventDefault(); smcAdd(v.slice(4), where); } });
        return el;
      };
      dropTo(boardRow, "board"); dropTo(benchRow, "bench");
      // 手機沒有右鍵：上面切「點了放到：場上／板凳」
      const pickModeRow = h("p", { class: "xs smc-pm" }, "電腦：左鍵上場、右鍵放板凳，也可以拖到上面那兩排。手機點了放到：",
        ["board", "bench"].map((m) => h("button", { type: "button", class: "chip" + ((SMC.pickMode || "board") === m ? " on" : ""), "aria-pressed": (SMC.pickMode || "board") === m ? "true" : "false",
          onclick: () => { SMC.pickMode = m; draw(); } }, m === "board" ? "場上" : "板凳")));
      fillPick();
      // 站主 2026-12-06「加入功能，可以匯入代碼」：貼遊戲戰術規劃的分享碼（02 開頭），認出棋子後放上場
      const codeSee = h("div", { class: "smc-code-see", "aria-live": "polite" });
      let codeGot = null;
      const readCode = (v) => {
        codeGot = decode19(v, null); codeSee.textContent = "";
        if (!String(v || "").trim()) return;
        if (!codeGot || !codeGot.keys.length) { codeSee.append(h("p", { class: "xs warn" }, "認不出這個分享碼：要是遊戲裡戰術規劃「匯出」的那串（02 開頭）。")); return; }
        codeSee.append(h("div", { class: "sm-row" }, h("span", { class: "xs muted" }, `認出 ${codeGot.keys.length} 隻：`), h("span", { class: "sm-chips" }, codeGot.keys.map((k) => chip(k)))),
          codeGot.odd.length ? h("p", { class: "xs muted" }, "注意：" + codeGot.odd.join("；")) : null,
          h("p", null,
            h("button", { type: "button", class: "chip", onclick: () => { SMC.comp = ""; SMC.board = codeGot.keys.filter((k, i, a) => a.indexOf(k) === i).map((k) => ({ key: k, star: 1, items: [], role: "" })); if (SMC.board.length >= 10) SMC.slots = 10; SMC.res = null; SMC.code = ""; draw(); } }, "換成這些棋子（場上）"),
            " ",
            h("button", { type: "button", class: "chip", onclick: () => { for (const k of codeGot.keys) if (!SMC.bench.includes(k) && !SMC.board.some((u) => u.key === k)) SMC.bench.push(k); SMC.res = null; SMC.code = ""; draw(); } }, "加到板凳")));
      };
      const codeIn = h("input", { type: "text", class: "smc-code-in", placeholder: "把代碼貼在這裡（02 開頭的一串）", "aria-label": "遊戲戰術規劃的分享碼", autocomplete: "off", spellcheck: "false", value: SMC.code || "",
        oninput: (e) => { SMC.code = e.target.value; readCode(e.target.value); } });
      // 站主 2026-12-12「匯入代碼那邊改得明顯一點有人找不到」：放到最上面、框起來、寫怎麼拿代碼
      const codeRow = h("div", { class: "smc-codebox" }, h("div", { class: "smc-codebox-h" }, "匯入遊戲代碼（最快）"),
        h("p", { class: "xs" }, "遊戲裡打開「戰術規劃」，排好你現在的棋子後按「匯出」複製代碼，貼到下面就會自動認出棋子。"), codeIn, codeSee);
      // 轉職：手上有的徽章（可以重複），點下面的徽章加進來，點上面的拿掉
      const EMS = D.gamedata.emblems || [];
      const embRow = h("details", { class: "smc-collab", open: SMC.embOpen || null, ontoggle: (e) => { SMC.embOpen = e.target.open; } },
        h("summary", null, h("b", null, "轉職"), " ",
          SMC.emb.length ? h("span", { class: "sm-chips" }, SMC.emb.map((k, i) => h("button", { type: "button", class: "unit sm-u smc-u", title: "點一下拿掉", "aria-label": "拿掉" + (EMS.find((x) => x.key === k)?.zh || k),
            onclick: (e) => { e.preventDefault(); e.stopPropagation(); SMC.emb.splice(i, 1); SMC.res = null; draw(); } }, icon("item", k, "xs"), (EMS.find((x) => x.key === k)?.zh || k).replace(/徽章$/, ""))))
            : h("span", { class: "muted" }, "沒有（手上有轉職就點開加）")),
        h("p", { class: "xs muted" }, "點徽章加到手上（同一種可以加好幾個），每個算那個羈絆 +1，會放在場上沒有那個羈絆的棋子身上。點上面的徽章拿掉。"),
        h("div", { class: "smc-emb-list" }, EMS.map((e) => h("button", { type: "button", class: "smc-pk", title: e.zh, "aria-label": "加 " + e.zh,
          onclick: () => { SMC.emb.push(e.key); SMC.res = null; draw(); } }, icon("item", e.key, "sm"), h("span", { class: "smc-pk-n" }, e.zh.replace(/徽章$/, ""))))));
      // 這把的合作：40 組選一組，選了以後那幾隻會多一個「合作」羈絆（3 隻、5 隻開）
      const cIco = (g) => h("span", { class: "sm-chips" }, g.map((k) => h("span", { class: "unit sm-u" + (SMC.board.some((u) => u.key === k) || SMC.bench.includes(k) ? " sm-new" : "") }, icon("champion", k, "xs"), champName(k))));
      // 站主 2026-12-06「讓我能用查的」：打棋子名字（可以打好幾隻，用空白或、分開）只留有這些棋子的組；打數字＝第幾組
      const cList = h("div", { class: "smc-collab-list" });
      const fillCollab = () => {
        cList.textContent = "";
        const qs = String(SMC.cq2 || "").trim().split(/[\s、,，]+/).filter(Boolean);
        const hitG = (g, i) => qs.every((q) => (/^\d+$/.test(q) ? i + 1 === +q : g.some((k) => champName(k).includes(q) || k.toLowerCase().includes(q.toLowerCase()))));
        const gs = COLLAB19.map((g, i) => [g, i]).filter(([g, i]) => hitG(g, i));
        if (!gs.length) { cList.append(h("p", { class: "xs muted" }, "找不到有這些棋子的組。")); return; }
        gs.forEach(([g, i]) => cList.append(h("button", { type: "button", class: "smc-cg" + (SMC.collab === i ? " on" : ""), "aria-pressed": SMC.collab === i ? "true" : "false",
          onclick: () => { SMC.collab = i; SMC.collabOpen = false; SMC.res = null; draw(); } }, h("b", { class: "smc-cg-n" }, String(i + 1)), cIco(g))));
      };
      const cSearch = h("input", { type: "search", class: "smc-code-in", placeholder: "查合作：打棋子名字（例：卡桑帝 燼），或打第幾組", value: SMC.cq2 || "", "aria-label": "查合作組合",
        oninput: (e) => { if (e.isComposing) return; SMC.cq2 = e.target.value; fillCollab(); }, oncompositionend: (e) => { SMC.cq2 = e.target.value; fillCollab(); } });
      fillCollab();
      const collabRow = h("details", { class: "smc-collab", open: SMC.collabOpen || null, ontoggle: (e) => { SMC.collabOpen = e.target.open; } },
        h("summary", null, h("b", null, "這把的合作"), " ", traitBadges([{ k: "Collab", n: null }], { px: 16 }), " ",
          SMC.collab != null ? h("span", null, `第 ${SMC.collab + 1} 組：`, COLLAB19[SMC.collab].map(champName).join("、")) : h("span", { class: "muted" }, "還沒選（不算合作羈絆）")),
        h("p", { class: "xs muted" }, "每局會從這 40 組裡抽一組拿到合作羈絆（索娜固定有），合作 3 隻、5 隻開。看商店或棋子身上有沒有合作圖示，點對應的那組；框起來的是你場上或板凳上已經有的。"),
        SMC.collab != null ? h("p", null, h("button", { type: "button", class: "chip", onclick: () => { SMC.collab = null; SMC.res = null; draw(); } }, "取消，不算合作")) : null,
        cSearch, cList);
      if (SMC.code) readCode(SMC.code);
      // 站主 2026-12-13「應該在開始計算那邊顯示一個可選的選項，選下去之後顯示的結果都是有合作羈絆的盤」：勾了就只列有開到合作（3 隻）的解法
      const coNeed = SMC.onlyCollab && SMC.collab == null;
      const coOpt = h("label", { class: "smc-co-opt", style: "display:flex;flex-wrap:wrap;align-items:center;gap:8px;cursor:pointer;min-height:44px" },
        h("input", { type: "checkbox", style: "width:20px;height:20px;margin:0", checked: SMC.onlyCollab || null,
          onchange: (e) => { SMC.onlyCollab = e.target.checked; SMC.res = null; if (SMC.onlyCollab && SMC.collab == null) SMC.collabOpen = true; draw(); } }),
        h("span", null, "只顯示有合作羈絆的盤"), traitBadges([{ k: "Collab", n: null }], { px: 16 }),
        coNeed ? h("span", { class: "warn xs", style: "flex-basis:100%" }, "先在上面「這把的合作」點這把抽到的是哪一組，才知道誰有合作。")
          : SMC.onlyCollab ? h("span", { class: "xs muted", style: "flex-basis:100%" }, `第 ${SMC.collab + 1} 組：${COLLAB19[SMC.collab].map(champName).join("、")}，算出來的盤一定開到合作 3 隻。`) : null);
      const go = h("button", { type: "button", class: "btn primary", onclick: () => {
        if (SMC.onlyCollab && SMC.collab == null) { SMC.collabOpen = true; draw(); $("#smeechv .smc-collab")?.scrollIntoView({ block: "center" }); return; }
        go.disabled = true; go.textContent = "算算看…";
        setTimeout(() => { SMC.mustCollab = !!SMC.onlyCollab; try { SMC.res = smcSolve(); SMC.res.must = SMC.mustCollab; } finally { SMC.mustCollab = false; } draw(); }, 30); } }, "開始算");
      body.append(
        h("div", { class: "smc-in card" },
          codeRow,
          stepH(1, "陣容", slotSel), sel,
          h("p", { class: "xs muted" }, "選了陣容會帶入網站上那套九等盤（不含斯米奇），主C、主坦、帶裝的會標出來。☆／★ 可以自己改哪隻有帶裝。"),
          collabRow, embRow,
          // 站主 2026-12-06「場上跟板凳上各加一個清空」
          h("div", null, stepH(2, `場上的棋子（${SMC.board.length}／${SMC.slots}）`,
            SMC.board.length ? h("button", { type: "button", class: "chip", onclick: () => { SMC.board = []; SMC.comp = ""; SMC.res = null; draw(); } }, "清空場上") : null), boardRow),
          h("div", null, stepH(3, "板凳上有的（不用買）",
            SMC.bench.length ? h("button", { type: "button", class: "chip", onclick: () => { SMC.bench = []; SMC.res = null; draw(); } }, "清空板凳") : null), benchRow),
          // 站主 2026-12-05「按了加棋子之後那個介面就會縮起來」：記住打開狀態和清單捲到哪
          h("details", { open: (SMC.addOpen ?? !SMC.board.length) || null, ontoggle: (e) => { SMC.addOpen = e.target.open; } }, h("summary", null, "加棋子"), pickModeRow, search, pickList),
          coOpt, h("p", null, go)));
      if (SMC.res) {
        // 站主 2026-12-06「這種重複都是路西恩的你把他整理一下，不要一排刷下去都是路西恩或妮可」：
        // 拿掉的一樣、指定的棋子（不是「任一隻」的）也一樣的解法合成一條，下面列「最後補哪種（擇一）」
        const L0 = smGroup(SMC.res.list, (r) => [...SMC.board.filter((u) => !r.out.includes(u)).map((u) => u.key), ...r.ins]);
        const SG = new Map();
        for (const r of L0) {
          const fixed = r.slots.filter((sl) => sl.opts.length <= sl.need).flatMap((sl) => sl.opts).sort();
          const flex = r.slots.filter((sl) => sl.opts.length > sl.need);
          const key = r.out.map((u) => u.key).sort().join(",") + "|" + fixed.join(",");
          let g = SG.get(key);
          if (!g) SG.set(key, g = { ...r, fixed, alts: [] });
          if (flex.length) { const sig = flex.map((sl) => sl.traits.join("+")).sort().join("/"); if (!g.alts.some((a) => a.sig === sig)) g.alts.push({ sig, slots: flex }); }
          g.n = Math.max(g.n, r.n);
        }
        // 站主 2026-12-07「這種換上去的角色都一樣的就不要顯示這麼多，只是下的角色不一樣，你要歸類就好」：
        // 要放的（指定＋擇一補的）完全一樣、只有拿掉的不同的，合成一條：一起拿掉的寫一次，不同的列「再拿掉（擇一）」
        const SG2 = new Map();
        for (const r of SG.values()) {
          const key = r.fixed.join(",") + "|" + r.alts.map((a) => a.sig).sort().join("/");
          let g = SG2.get(key);
          if (!g) SG2.set(key, g = { ...r, outs: [] });
          g.outs.push(r.out);
          g.n = Math.max(g.n, r.n);
        }
        for (const g of SG2.values()) {
          g.common = g.outs[0].filter((u) => g.outs.every((o) => o.includes(u)));
          g.vari = g.outs.map((o) => o.filter((u) => !g.common.includes(u))).filter((o) => o.length);
          g.anyOut = [...new Set(g.outs.flat())];
        }
        const L = [...SG2.values()].slice(0, 30);
        body.append(h("h3", null, L.length ? `${L.length} 種解法（最好的排前面；新放的棋子幫開的羈絆一樣就算同一種，指定的棋子一樣的合成一條）` : SMC.res.must ? `這組合作在 ${SMC.slots} 人口內湊不出合作 3 隻又同時開 ${SMC.need} 個（把「只顯示有合作羈絆的盤」取消就能看一般的解法）` : `在 ${SMC.slots} 人口內怎麼換都湊不到 ${SMC.need} 個`));
        if (L.length && SMC.res.must) body.append(h("p", { class: "xs" }, "下面每一種都有開到合作（3 隻）。"));
        if (L.length >= 2) {   // 站主 2026-12-05：重複出現的＝很好解的牌，要特別寫出來、優先留
          const fq = new Map(); L.forEach((r) => r.slots.forEach((sl) => { if (sl.opts.length === 1) fq.set(sl.opts[0], (fq.get(sl.opts[0]) || 0) + 1); }));
          const ks = [...fq].filter(([, n]) => n * 2 >= L.length).sort((a, b) => b[1] - a[1]);
          if (ks.length) body.append(h("div", { class: "sm-key" }, h("b", null, "很好解的關鍵牌，看到先留在板凳："),
            h("span", { class: "sm-chips" }, ks.map(([k, n]) => chip(k, { cls: " sm-new", tail: h("small", { class: "muted" }, `${L.length} 種解法有 ${n} 種要它`) })))));
        }
        if (L.length) body.append(h("p", { class: "xs muted" }, "排法：要買的棋子越少越好（目標陣容裡的牌本來就要抓，算比較好買）→ 拿掉的越不重要越好（主C、主坦最後才拿，其次帶裝的）→ 買的越高費越好（9 等高費比較好抓）→ 多開的羈絆越多越好。框起來的是新放的，橘色字是要買的。"));
        const TG = smcTarget();
        const smcLab = (k) => SMC.bench.includes(k) ? "（板凳）" : TG.has(k) ? `（目標陣容・${CH[k].cost} 費）` : `（${CH[k].cost} 費）`;
        if (L.length && TG.size) body.append(h("div", { class: "sm-key" }, h("b", null, "目標陣容裡還沒上場的牌（D 到就是要的，算法會優先用它們解）："),
          h("span", { class: "sm-chips" }, [...TG].sort((a, b) => CH[b].cost - CH[a].cost).map((k) => chip(k, { cls: " sm-new" })))));
        L.forEach((r, i) => {
          const keep = SMC.board.filter((u) => !r.anyOut.includes(u)).map((u) => u.key);
          const outChip = (u) => h("span", { class: "unit sm-u sm-out" }, icon("champion", u.key, "xs"), champName(u.key), coMk(u.key), u.role ? h("small", null, roleTxt[u.role]) : null);
          body.append(h("div", { class: "sm-plan smc-r" },
            h("div", { class: "sm-row" }, h("b", null, `#${i + 1}`), h("span", null, ` 開 ${r.n} 個羈絆・要買 ${r.buy.length} 隻${r.buy.some((x) => TG.has(x)) ? `（其中 ${r.buy.filter((x) => TG.has(x)).length} 隻是目標陣容的牌）` : ""}`)),
            r.anyOut.length ? h("div", { class: "sm-row smc-outrow" }, h("span", { class: "smc-down" }, "下場"),
              r.common.length ? h("span", { class: "sm-chips" }, r.common.map(outChip)) : null,
              r.vari.length ? [h("span", { class: "xs" }, r.common.length ? "，再從這幾組挑一組下：" : "從這幾組挑一組下："), r.vari.map((o, j) => [j ? h("span", { class: "xs muted" }, "或") : null, h("span", { class: "sm-chips smc-vgrp" }, o.map(outChip))])] : null)
              : h("div", { class: "sm-row" }, h("span", { class: "xs muted" }, "不用拿掉，空格放就好")),
            smSlots(keep, r.fixed.map((k) => ({ traits: [], need: 1, opts: [k] })), smcLab),
            r.alts.length ? h("div", { class: "smc-alts" }, h("span", { class: "xs" }, r.alts.length > 1 ? `再補（${r.alts.length} 種擇一）：` : "再補："),
              r.alts.map((a, j) => [j ? h("span", { class: "xs muted" }, "或") : null, smSlots([], a.slots, smcLab)])) : null,
            traitBadges(activeTraits(Object.fromEntries(r.traits)), { px: 16 }),
            smCodeRow([...SMC.board.filter((u) => !(r.outs[0] || []).includes(u)), ...r.fixed.map((k) => ({ key: k, items: [] })), ...(r.alts[0]?.slots || []).flatMap((sl) => sl.opts.slice(0, sl.need)).map((k) => ({ key: k, items: [] }))],
              [r.vari.length > 1 ? "下場用第一組" : "", r.alts.length > 1 || (r.alts[0]?.slots || []).some((sl) => sl.opts.length > sl.need) ? "補的用第一種／第一隻" : ""].filter(Boolean).join("、") + (r.vari.length > 1 || r.alts.length ? "，選別的記得在遊戲裡改" : ""))));
        });
        if (SMC.res.capped) body.append(h("p", { class: "xs muted" }, "組合太多，只算了前面一部分；換少一點棋子或先選陣容會比較準。"));
      }
    };
    const body = h("div", { class: "stack" });
    const modeRow = h("p"), lead = h("p", { class: "tool-lead" }, `9 等的時候場上開滿 ${SMC.need} 個羈絆，斯米奇才會進商店。選你的陣容，或把場上和備戰席的棋子點進來，這裡會告訴你要放誰才湊得到，越好的放法排越前面。一隻就開的專屬羈絆不算。`);
    v.append(
      h("p", { class: "ed-back" }, h("a", { href: SMC.comp ? "#" + slug(SMC.comp) : "#tierlist" }, SMC.comp ? "← 回陣容頁" : "← 回 T 度表")),
      h("h2", null, "斯米奇計算器"),
      modeRow, lead,
      body);
    draw();
  }
  // ── 合作計算器（站主 2026-12-07「再做一個合作陣容計算器，以當前的T度表上的陣容作為基礎，合作的4費當主C，去看看能不能換掉比較少的角色然後拚上合作，
  //    像是有一個阿璃的合作裡面有伊莉絲跟卡桑帝，那就可以把爵士阿璃的加里歐換掉變成伊莉絲」）
  // 網址 #collab 或 #collab?g=<第幾組>。選這把的合作組 → 組裡的 4 費當主C 的 T 表陣容 → 主圖（多半 8 等）換最少隻湊到合作 3（或 5）。
  // 主C 不拿；放上去的＝這組合作還沒在盤上的棋子，外加最多一隻任意棋子補羈絆。排法照 COLLAB_W（Fable 5.2 看過）。
  const COLLABTOOL = !ON_LIVE;   // 預覽站先，站主看過才開到正式站
  const CLB = { g: null, target: 3, cq: "", hash: null, open: {} };
  // 合作計算器核心。權重照 Fable 5.2 審查（2026-12-07）：
  // 主C、陣容名裡的棋子、帶裝的主坦／副C 不拿；核心羈絆（主C 的、陣容名的、盤上最高階的）掉一階 ×8，掉兩階或歸零不列；
  // 一般羈絆掉階 ×3、一隻就開的 ×1.5；坦（roles 的坦或重裝／保鑣／主唱）淨少一隻 ×6、8 等坦少於 3 隻不列；同類互換 −3；
  // 多開羈絆加分最多 2；新放的 5 費 +1。合作 3 最多換 2 隻，合作 5 最多換 3 隻且分數 45 以下。
  function collabSolve(ctx, group, comp, target) {
    const { CH, TR } = ctx;
    const G = new Set(group);
    const lvKey = comp.boards?.lv8?.units?.length ? "lv8" : null;   // 站主 12/07「84只要8等的版面」：一律只看 8 等盤
    if (!lvKey) return null;
    const board = comp.boards[lvKey].units.filter((u) => u.key && CH[u.key] && u.key !== "Smeech").map((u) => ({ key: u.key, star: u.star || 1, items: u.items || [] }));
    const carrier = comp.carrier;
    if (!board.some((u) => u.key === carrier)) return null;
    const roles = comp.roles || {};
    const inR = (r, k) => [].concat(roles[r] || []).includes(k);
    const nItems = (u) => u.items.filter((it) => !/Emblem$/.test(it)).length;
    const TANKT = ["Juggernaut", "Bodyguard", "Frontman"];
    const isTank = (k) => inR("tank", k) || inR("tank2", k) || inR("tank3", k) || (CH[k]?.traits || []).some((t) => TANKT.includes(t));
    const nm = comp.name || "";
    const named = (k) => k !== carrier && (CH[k]?.zh || "").length >= 2 && nm.includes(CH[k].zh);
    const locked = (u) => u.key === carrier || named(u.key) || ((inR("tank", u.key) || inR("subC", u.key)) && nItems(u) > 0);
    const pen = (u) => nItems(u) ? 3 : (inR("tank2", u.key) || inR("subC2", u.key)) ? 2 : 1;
    const embOf = (u) => u.items.filter((it) => /Emblem$/.test(it)).map((it) => it.slice(0, -6)).filter((t) => TR[t] && !(CH[u.key]?.traits || []).includes(t));
    const count = (units) => {
      const m = new Map(); let col = 0;
      for (const u of units) {
        for (const t of (CH[u.key]?.traits || [])) m.set(t, (m.get(t) || 0) + (t === "KDA" ? u.star : 1));
        for (const t of embOf(u)) m.set(t, (m.get(t) || 0) + 1);
        if (G.has(u.key)) col++;
      }
      return { m, col };
    };
    const bps = (t) => TR[t]?.breakpoints || [];
    const tierIdx = (t, n) => bps(t).filter((b) => n >= b).length;
    const base = count(board);
    const core = new Set(CH[carrier]?.traits || []);
    for (const t of Object.keys(TR)) { const z = TR[t].zh || ""; if (z.length >= 2 && nm.includes(z.slice(0, 2))) core.add(t); }
    let top = 0; for (const [t, n] of base.m) if (bps(t).length > 1) top = Math.max(top, tierIdx(t, n));
    for (const [t, n] of base.m) if (bps(t).length > 1 && top >= 2 && tierIdx(t, n) === top) core.add(t);
    const tanks0 = board.filter((u) => isTank(u.key)).length;
    const have = new Set(board.map((u) => u.key));
    const colAdd = group.filter((k) => CH[k] && !have.has(k) && !CH[k].lock && (CH[k].cost || 0) <= 5);
    const fillers = Object.values(CH).filter((c) => !c.lock && c.cost >= 1 && c.cost <= 5 && !have.has(c.key) && !G.has(c.key) && c.key !== "Smeech").map((c) => c.key);
    const maxSw = target >= 5 ? 3 : 2;
    const idx = board.map((u, i) => i).filter((i) => !locked(board[i]));
    const subsets = (arr, k) => { const out = []; (function r(s, cur) { if (cur.length === k) { out.push(cur.slice()); return; } for (let i = s; i < arr.length; i++) { cur.push(arr[i]); r(i + 1, cur); cur.pop(); } })(0, []); return out; };
    const res = [];
    const evalPlan = (R, adds) => {
      const units = board.filter((u, i) => !R.includes(i)).concat(adds.map((k) => ({ key: k, star: 1, items: [] })));
      const c = count(units); if (c.col < target) return;
      let loss = 0, gain = 0; const lost = [], gained = [];
      for (const [t, n] of base.m) {
        if (!TR[t] || t === "Collab" || !bps(t).length) continue;
        const a = tierIdx(t, n), b = tierIdx(t, c.m.get(t) || 0);
        if (b >= a) continue;
        if (core.has(t) && (a - b >= 2 || b === 0) && bps(t).length > 1) return;   // 核心羈絆掉兩階或歸零：不列
        loss += (a - b) * (core.has(t) ? 8 : bps(t)[0] === 1 ? 1.5 : 3); lost.push([t, n, c.m.get(t) || 0]);
      }
      for (const [t, n] of c.m) {
        if (!TR[t] || t === "Collab" || !bps(t).length) continue;
        const a = tierIdx(t, base.m.get(t) || 0), b = tierIdx(t, n);
        if (b > a) { gain += b - a; gained.push([t, base.m.get(t) || 0, n]); }
      }
      const tanks1 = units.filter((u) => isTank(u.key)).length;
      if (tanks0 >= 3 && tanks1 < 3) return;   // 坦少於 3 隻不列
      const out = R.map((i) => board[i]);
      const tOut = out.filter((u) => isTank(u.key)).length, tIn = adds.filter(isTank).length;
      const same = R.length && tOut === tIn ? 3 : 0;   // 坦換坦、後排換後排
      const score = R.length * 10 + out.reduce((s, u) => s + pen(u), 0) * 2 + loss + Math.max(0, tanks0 - tanks1) * 6 - Math.min(2, gain) - same + adds.filter((k) => CH[k].cost === 5).length;
      if (target >= 5 && score > 45) return;
      res.push({ score, out, ins: adds, col: c.col, lost, gained, counts: c.m });
    };
    if (base.col >= target) evalPlan([], []);
    else for (let s = 1; s <= maxSw; s++) {
      for (const R of subsets(idx, s)) {
        for (let f = 0; f <= Math.min(1, s); f++) {
          const nc = s - f; if (nc > colAdd.length) continue;
          if (base.col - R.filter((i) => G.has(board[i].key)).length + nc < target) continue;
          for (const C of subsets(colAdd, nc)) { if (f === 0) evalPlan(R, C); else for (const fk of fillers) evalPlan(R, [...C, fk]); }
        }
      }
    }
    res.sort((a, b) => a.score - b.score);
    const seen = new Set(), list = [];
    for (const r of res) { const key = r.out.map((u) => u.key).sort().join(",") + "|" + r.ins.slice().sort().join(","); if (seen.has(key)) continue; seen.add(key); list.push(r); if (list.length >= 40) break; }
    return { lv: lvKey, board, base, list };
  }
  function clbView() {
    let v = $("#collabv");
    if (!v) { v = h("article", { id: "collabv", class: "detail block smc clb", hidden: true }); $("#detail").after(v); }
    return v;
  }
  // 站主 2026-12-09「合作不要有轉職的陣容」：轉職陣容（id 帶 _emblem，或盤上有人帶徽章）不列
  const clbIsEmblem = (c) => /_emblem$/.test(c.id) || Object.values(c.boards || {}).some((b) => (b?.units || []).some((u) => (u.items || []).some((k) => /Emblem$/.test(k))));
  const clbComps = () => D.comps.filter((c) => c.status === "ready" && ["S", "A", "B", "C"].includes(c.tier) && !c.hidden && c.boards && !clbIsEmblem(c));
  function renderCollab(hsh) {
    const v = clbView();
    if (hsh !== CLB.hash) { const q = new URLSearchParams(hsh.split("?")[1] || ""); const g = +q.get("g"); if (g >= 1 && g <= COLLAB19.length) CLB.g = g - 1; if (q.get("t") === "5") CLB.target = 5; CLB.hash = hsh; }
    navCur("#collab");
    v.textContent = "";
    const chip = (k, cls = "", tail = null) => h("span", { class: "unit sm-u" + cls }, icon("champion", k, "xs"), champName(k), tail);
    const tierOrd = { S: 0, A: 1, B: 2, C: 3 };
    const body = h("div", { class: "stack" });
    const draw = () => {
      body.textContent = "";
      // 1. 這把的合作（跟斯米奇計算器同一份 40 組名單，可以打棋子名或第幾組查）
      const cList = h("div", { class: "smc-collab-list" });
      const fill = () => {
        cList.textContent = "";
        const qs = String(CLB.cq || "").trim().split(/[\s、,，]+/).filter(Boolean);
        const hitG = (g, i) => qs.every((q) => (/^\d+$/.test(q) ? i + 1 === +q : g.some((k) => champName(k).includes(q) || k.toLowerCase().includes(q.toLowerCase()))));
        const gs = COLLAB19.map((g, i) => [g, i]).filter(([g, i]) => hitG(g, i));
        if (!gs.length) { cList.append(h("p", { class: "xs muted" }, "找不到有這些棋子的組。")); return; }
        gs.forEach(([g, i]) => cList.append(h("button", { type: "button", class: "smc-cg" + (CLB.g === i ? " on" : ""), "aria-pressed": CLB.g === i ? "true" : "false",
          onclick: () => { CLB.g = i; CLB.pickOpen = false; history.replaceState(null, "", location.pathname + location.search + `#collab?g=${i + 1}`); CLB.hash = location.hash.slice(1); draw(); } },
          h("b", { class: "smc-cg-n" }, String(i + 1)),
          h("span", { class: "sm-chips" }, g.map((k) => chip(k))))));
      };
      const cSearch = h("input", { type: "search", class: "smc-code-in", placeholder: "查合作：打商店看到有合作的棋子（例：伊莉絲 卡桑帝），或打第幾組", value: CLB.cq || "", "aria-label": "查合作組合",
        oninput: (e) => { if (e.isComposing) return; CLB.cq = e.target.value; fill(); }, oncompositionend: (e) => { CLB.cq = e.target.value; fill(); } });
      fill();
      const open = CLB.g == null || CLB.pickOpen;
      body.append(h("div", { class: "smc-in card co-set" },
        stepH(1, "要湊幾隻合作", segCtl("要湊幾隻合作", [[3, "合作 3"], [5, "合作 5"]], CLB.target, (n) => { CLB.target = n; draw(); })),
        stepH(2, "這把的合作", traitBadges([{ k: "Collab", n: null }], { px: 16 }),
          CLB.g != null ? h("b", null, `第 ${CLB.g + 1} 組`) : h("span", { class: "muted small" }, "還沒選"),
          CLB.g != null && !open ? h("button", { type: "button", class: "chip", onclick: () => { CLB.pickOpen = true; draw(); } }, "換一組") : null),
        CLB.g != null && !open ? h("div", { class: "sm-chips" }, COLLAB19[CLB.g].map((k) => chip(k))) : null,
        open ? [h("p", { class: "small muted" }, "每局會從這 40 組裡抽一組（索娜固定有）。看商店或棋子身上的合作圖示，打一兩隻的名字就能找到是哪一組。"), cSearch, cList] : null));
      if (CLB.g == null) return;
      const grp = COLLAB19[CLB.g];
      // 站主 2026-12-08「不一定只能合作的角色當主C，陣容裡面能換一點8等拚出合作就好」：T 表每套陣容的 8 等盤都算，換得少的排前面
      const comps = clbComps();
      const rows = [];
      for (const c of comps) {
        const r = collabSolve({ CH, TR }, grp, c, CLB.target);
        if (!r) continue;
        const half = Math.floor(r.board.length / 2);
        const plans = clbMerge(r.list.filter((p) => p.out.length <= half)).slice(0, 2);
        rows.push({ c, r, plans, best: plans.length ? plans[0].score : 1e9 });
      }
      rows.sort((a, b) => a.best - b.best || tierOrd[a.c.tier] - tierOrd[b.c.tier] || cellSort(a.c, b.c));
      const card = ({ c, r, plans }) => {
        const el = h("div", { class: "co-card" },
          h("div", { class: "co-h" }, h("span", { class: "tl t-" + c.tier }, c.tier), h("a", { href: "#" + slug(c.id), class: "clb-nm" }, c.name),
            h("span", { class: "xs muted" }, `8 等盤${c.lane === "conditional" ? "・要轉職" : ""}`),
            grp.includes(c.carrier) ? h("span", { class: "xs clb-gain" }, "主C 也是合作") : null),
          h("div", { class: "co-row" }, h("span", { class: "co-l" }, "原本", h("small", null, `合作 ${r.base.col} 隻`)),
            h("span", { class: "sm-chips" }, r.board.map((u) => chip(u.key, grp.includes(u.key) ? " sm-new" : "")))));
        plans.forEach((p, i) => {
          const tail = (k) => h("small", { class: "muted" }, `${CH[k].cost} 費${grp.includes(k) ? "" : "・補羈絆"}`);
          const ins = p.alts.length > 1
            ? h("span", { class: "sm-any" }, h("small", null, "擇一"), p.alts.map((a, j) => [j ? h("span", { class: "xs muted" }, "或") : null, h("span", { class: "sm-chips" }, a.map((k) => chip(k, " sm-new", tail(k))))]))
            : h("span", { class: "sm-chips" }, p.ins.map((k) => chip(k, " sm-new", tail(k))));
          const cnt = Object.fromEntries([...p.counts].filter(([t]) => TR[t]));
          cnt.Collab = p.col;
          const diff = (arr, cls, word) => arr.length ? h("span", { class: "clb-d " + cls }, h("b", null, word), arr.map(([t, a, b]) => h("span", { class: "clb-dt" }, traitBadges([{ k: t, n: null }], { px: 14 }), `${traitName(t)} ${a}→${b}`))) : null;
          el.append(h("div", { class: "co-p" },
            h("div", { class: "co-row" }, h("span", { class: "co-l" }, i ? "另一種" : "最好", clbTag(p)),
              h("div", { class: "co-swap" }, p.out.length ? [h("span", { class: "smc-down" }, "下場"), h("span", { class: "sm-chips" }, p.out.map((u) => chip(u.key, " sm-out"))),
                h("span", { class: "co-arr", "aria-hidden": "true" }, "→"), h("span", { class: "smc-up" }, "上場"), ins] : h("span", { class: "small" }, "不用換，盤上就夠了"))),
            h("div", { class: "co-row" }, h("span", { class: "co-l" }, "羈絆"),
              h("div", { class: "co-tr" }, p.lost.length || p.gained.length ? h("div", { class: "small co-df" }, diff(p.lost, "clb-lost", "掉"), diff(p.gained, "clb-gain", "多開"))
                : p.out.length ? h("span", { class: "small muted" }, "其他羈絆都沒掉") : null, traitBadges(activeTraits(cnt), { px: 16 })))));
        });
        return el;
      };
      const tagOf = (x) => x.best <= 18 ? "good" : x.best <= 28 ? "mid" : "bad";
      const good = rows.filter((x) => x.plans.length && tagOf(x) === "good"), mid = rows.filter((x) => x.plans.length && tagOf(x) === "mid"),
        bad = rows.filter((x) => x.plans.length && tagOf(x) === "bad"), none = rows.filter((x) => !x.plans.length);
      const anyOut = rows.length > 0;
      const sec = (title, list, cls, openIt) => { if (!list.length) return; const d = h("details", { class: "clb-sec", open: openIt || null }, h("summary", null, h("b", null, title), h("span", { class: "xs muted" }, ` ${list.length} 套`)), h("p", { class: "xs muted co-key" }, h("i", { class: "co-k new" }), "合作／要上場的　", h("i", { class: "co-k out" }), "要下場的"), h("div", { class: "co-grid" }, list.map(card))); body.append(d); };
      if (!good.length && !mid.length) body.append(h("p", null, `這組合作在 T 度表的陣容裡，8 等換 ${CLB.target >= 5 ? 3 : 2} 隻以內都很難湊到合作 ${CLB.target}，照原本的盤打就好。`));
      sec("值得開：換一點就有合作", good, "good", true);
      sec("看情況：要掉一點羈絆", mid, "mid", !good.length);
      sec("不建議：要掉的太多", bad, "bad", false);
      if (none.length) body.append(h("details", { class: "clb-sec" }, h("summary", null, h("b", null, "湊不到的陣容"), h("span", { class: "xs muted" }, ` ${none.length} 套`)),
        h("p", { class: "xs muted" }, `換 ${CLB.target >= 5 ? 3 : 2} 隻以內湊不到合作 ${CLB.target}，不然就要拆主C、主坦或掉招牌羈絆：`),
        h("p", { class: "small" }, none.map((x) => x.c.name).join("、"))));
      if (anyOut) body.append(h("div", { class: "small clb-tips" },
        h("p", null, "合作 3 換一隻就有的話直接開，白賺雙攻跟寶珠。要拆主坦或掉招牌羈絆就別硬湊，原本的盤比較強。"),
        h("p", null, "寶珠越早開越賺，前期有合作棋子先掛著，8 等成型再看要不要留。寶珠會開出合作棋子，主C 剛好也是合作的話等於幫主C 追兩星。"),
        h("p", { class: "xs muted" }, "排法：主C、陣容名裡的棋子、帶裝的主坦和副C 不拿；換越少越好 → 主C 的羈絆、陣容名的羈絆、盤上最高階的羈絆掉一階扣很重，掉兩階或整個關掉就不列 → 坦不能變少（8 等至少 3 隻坦）→ 坦換坦、後排換後排優先。合作 3 最多換 2 隻、合作 5 最多換 3 隻。盤是陣容頁的 8 等盤，新放的都當一星算。")));
    };
    v.append(
      h("p", { class: "ed-back" }, h("a", { href: "#tierlist" }, "← 回 T 度表")),
      h("h2", null, "合作計算器"),
      h("p", { class: "tool-lead" }, "點這把抽到的合作，這裡會告訴你哪幾套陣容最容易湊到 3 隻（或 5 隻）：要下誰、上誰、會少哪些羈絆。用 T 度表的 8 等盤算，主C 不動，換得越少排越前面。"),
      body);
    draw();
  }
  // Fable 5.2 建議的分數標籤：18 以下值得開、18～28 看情況、28 以上不建議
  const clbTag = (p) => { const [t, c] = !p.out.length || p.score <= 18 ? ["值得開", "good"] : p.score <= 28 ? ["看情況", "mid"] : ["不建議", "bad"]; return h("span", { class: "clb-tag clb-" + c }, t); };
  // 同樣「下這些、掉／開一樣的羈絆」的放法，上場的棋子不同就合成一條（擇一）
  function clbMerge(list) {
    const m = new Map();
    for (const p of list) {
      const key = p.out.map((u) => u.key).sort().join(",") + "|" + p.lost.map((x) => x.join(":")).sort().join(",") + "|" + p.gained.map((x) => x.join(":")).sort().join(",");
      let g = m.get(key);
      if (!g) m.set(key, g = { ...p, alts: [] });
      if (!g.alts.some((a) => a.join() === p.ins.slice().sort().join())) g.alts.push(p.ins.slice().sort());
    }
    return [...m.values()];
  }
  // ── 坦度計算器（2026-12-18 站主「把這個改成坦度計算器，不只是所有的4費坦克跟蒙多比，要把所有的坦克都加進來然後可以互相比較，額外生命跟雙抗可以用拖的條」：
  //    1～5 費 29 隻坦克全部收進來，左右兩邊都能選任一隻；選到蒙多才出現疊層；額外生命、雙抗改拉條；下面多一張全部坦克排行）
  //    原本：蒙多坦度計算器（站主 2026-12-09「弄一個蒙多坦度計算器，去算在同樣的裝備情況下蒙多幾星疊多少層可以把坦裝換給他，
  //    比如95的時候銳兒二星跟雷歐娜二星帶坦裝，甚麼時候換給蒙多，或是7離子後面龍女的裝甚麼時候可以換給蒙多」）
  // 做法：同一套坦裝、同樣的敵方火力，兩隻坦各模擬一場「一直被打」的戰鬥（每 0.05 秒一格），比誰撐得久。
  // 數值：棋子／技能照遊戲資料（19.2，12/16 改版：蒙多加強、3 星 4 費坦砍、龍之爪／堅定之心／適性神盔加強），坦裝照 S19 正式服（皇冠守衛照官方 19.1 說明）。
  // 蒙多：音樂界巨頭＝簽約的棋子每擊殺一次，蒙多永久 +25 生命（一層＝25 生命）；最大生命 ≥ 3000 進「活力充沛」再 +25%（3 星 +300%）。
  const MD_FRONT = { 2: [0.15, 0.25], 4: [0.22, 0.4], 6: [0.35, 0.6] };   // 主唱：主唱棋子首次施放前／後的 % 最大生命（隊友 +100 生命）
  const MD_BG = { 2: 37, 4: 70, 6: 120 };   // 保鑣：保鑣棋子的雙抗（隊友 +15）
  const MD_IONIC = { 3: 100, 5: 225, 7: 400 };   // 離子火花：成員生命
  const MD_CHOREO = { 2: 150, 3: 225, 4: 375, 5: 550 };   // 編舞者：前 2 排開場護盾（編舞者本人 ×2）
  const MD_JUGG = { 2: [0.18, 0.25], 4: [0.28, 0.35], 6: [0.35, 0.48] };   // 重裝戰士：續戰力隨已損失生命從低到高
  const MD_BEACH = { 3: 5, 5: 8, 7: 8 };   // 海灘流行樂：被樂器強化的海灘英雄每 3 秒回的魔力（每 3 秒回 2% 生命誰都有）
  // 每隻坦可以調的羈絆（站主 2026-12-09「上面可以比較的那幾隻的羈絆也要可以調，然後把四費的坦克都加進去」）
  const MD_TR = { DrMundo: [], Rell: [], Leona: ["bg", "kda"], Shyvana: ["ionic", "front"], Garen: ["choreo"], Alistar: ["country"], Wukong: ["gufeng"], Zac: ["jugg", "beach"], Thresh: ["front"], Yorick: ["jugg"],
    Elise: ["ionic", "front"], Kennen: ["bg"], Taric: ["beach", "jugg"], Kobuko: ["front"], Olaf: ["jugg"], Lillia: ["kda", "bg"], Sett: ["front"], Illaoi: ["front"], Gragas: ["kda", "jugg"], Annie: ["ionic", "jugg"],
    Nasus: ["bg"], Renekton: ["beach", "front"], Galio: ["front"], KSante: ["bg"], Braum: ["jugg"], Swain: ["front"], Tibbers: ["ionic", "bg"], Ekko: ["jugg"], Amumu: [] };
  const MDU = {
    DrMundo: { hp: [1300, 2340, 4212], ar: 65, mr: 65, as: 0.6, mana: [20, 80], heal: [450, 550, 3000], healPct: [0.12, 0.12, 1], healDur: [5, 5, 3.5], healUp: 0.4 },   // 19.2：雙抗 60→65、回復 425/475→450/550、10%→12% 最大生命、先回 30%→40%
    Rell: { hp: [1400, 2520, 4536], ar: 65, mr: 65, as: 0.7, mana: [40, 100], shield: [650, 800, 2000], sdur: 4, mount: { thr: 0.5, time: 1.5, manaCut: 45 } },   // 節奏大師：掉到 50% 騎乘、1.5 秒回滿，之後魔力上限 -45、技能不再給盾
    Leona: { hp: [1300, 2340, 4212], ar: 60, mr: 60, as: 0.65, mana: [60, 115], shield: [625, 775, 1500], sdur: 4 },   // 19.2：3 星 2000→1500
    Shyvana: { hp: [1300, 2340, 4212], ar: 60, mr: 60, as: 0.65, mana: [40, 100], shield: [350, 400, 1000], shieldPct: 0.1, sdur: 4, dragon: [250, 450, 2000], dthr: [0.7, 0.7, 0.95], dragonAs: [1.5, 1.5, 2.5], dragonMana: 90 },
    Garen: { hp: [1300, 2340, 4212], ar: 70, mr: 70, as: 0.65, mana: [30, 100], heal: [375, 435, 1500], healAp: true, healPct: [0.12, 0.12, 0.12], healDur: [0.9, 0.9, 0.9], healUp: 0.3, synth: { thr: 0.35, pct: 0.4, dur: 4 } },   // 合成波（19.1D：40%、4 秒）
    Alistar: { hp: [1400, 2520, 4536], ar: 60, mr: 60, as: 0.65, mana: [70, 155], heal: [285, 320, 2000], healAp: true, healMissing: true, healDur: [0, 0, 0], healUp: 1 },   // 治療依已損失生命最多 +100%
    Wukong: { hp: [1350, 2430, 4374], ar: 65, mr: 65, as: 0.65, mana: [40, 100], heal: [400, 500, 2000], healAp: true, healPct: [0.08, 0.08, 0.08], healDur: [1, 1, 1], healUp: 0.3, stealRes: 15 },   // 19.1D 回血 400/500；分身偷雙抗：推定每次偷 3 隻 × 5
    Zac: { hp: [1300, 2340, 4212], ar: 60, mr: 60, as: 0.6, mana: [60, 110], heal: [475, 525, 1500], healAp: true, healPct: [0.12, 0.12, 0.12], healDur: [2, 2, 1], healUp: 0.4, castDr: [0.15, 0.15, 0.5] },   // 蓄力時續戰力、回血
    Thresh: { hp: [1200, 2160, 3888], ar: 60, mr: 60, as: 0.6, mana: [40, 100], heal: [340, 475, 1500], healAp: true, healDur: [0, 0, 0], healUp: 1, drainHp: [50, 75, 1000], drainN: 3, castDr: [0.15, 0.15, 0.15], castDur: 3 },   // 汲取 3 秒：推定 3 隻敵人
    Yorick: { hp: [1300, 2340, 4212], ar: 60, mr: 60, as: 0.6, mana: [50, 100], heal: [475, 565, 1500], healAp: true, healPct: [0.08, 0.08, 0.08], healDur: [3, 3, 3], healUp: 0.4 },   // 獨奏期間回完（推定 3 秒）
    // 1～3 費坦（2026-12-18 加進來；數字照小百科 wiki.json 的技能說明）
    Elise: { hp: [700, 1260, 2268], ar: 40, mr: 40, as: 0.6, mana: [60, 120], castHp: [280, 330, 400], castHpOnce: true, heal: [230, 300, 350], healAp: true, healSkipFirst: true, healDur: [0, 0, 0], healUp: 1 },   // 第一次變蜘蛛 +生命，之後每次回血
    Kennen: { hp: [700, 1260, 2268], ar: 45, mr: 45, as: 0.65, mana: [0, 0], flatDr: [6, 9, 14] },   // 被動：每次承受傷害 -（7＋6/9/14 魔攻）
    Taric: { hp: [700, 1260, 2268], ar: 40, mr: 40, as: 0.65, mana: [30, 90], shield: [275, 350, 500], sdur: 4 },
    Kobuko: { hp: [700, 1260, 2268], ar: 40, mr: 40, as: 0.6, mana: [40, 90], heal: [280, 360, 480], healAp: true, healPct: [0.08, 0.08, 0.08], healDur: [8, 8, 8], healUp: 0 },   // 8 秒每秒 35/45/60＋1%
    Olaf: { hp: [650, 1170, 2106], ar: 40, mr: 40, as: 0.6, mana: [0, 0], atkHeal: [12, 16, 25], revive: 0.22 },   // 普攻回血；死了回滿、攻速 +100%、每秒掉 22% 最大生命
    Lillia: { hp: [700, 1260, 2268], ar: 40, mr: 40, as: 0.6, mana: [40, 100], heal: [330, 400, 600], healAp: true, healDur: [0, 0, 0], healUp: 1 },
    Sett: { hp: [700, 1260, 2268], ar: 30, mr: 30, as: 0.6, mana: [30, 90], hpAmp: 0.3, heal: [200, 210, 220], healAp: true, healPct: [0.04, 0.04, 0.04], healDur: [0, 0, 0], healUp: 1 },   // 額外生命 +30%
    Illaoi: { hp: [950, 1710, 3078], ar: 45, mr: 45, as: 0.65, mana: [30, 90], heal: [300, 350, 550], healAp: true, healDur: [0, 0, 0], healUp: 1 },
    Gragas: { hp: [950, 1710, 3078], ar: 45, mr: 45, as: 0.55, mana: [30, 80], heal: [275, 300, 325], healAp: true, healPct: [0.1, 0.1, 0.1], healDur: [5, 5, 5], healUp: 0 },   // 5 秒每秒 2%＋55/60/65
    Annie: { hp: [900, 1620, 2916], ar: 45, mr: 45, as: 0.6, mana: [20, 80], shield: [325, 375, 525], sdur: 4 },
    Nasus: { hp: [950, 1710, 3078], ar: 45, mr: 45, as: 0.6, mana: [25, 75], heal: [500, 650, 1125], healAp: true, healDur: [5, 5, 5], healUp: 0 },   // 5 秒每秒 100/130/225
    Renekton: { hp: [950, 1710, 3078], ar: 40, mr: 40, as: 0.65, mana: [60, 110], castHp: [180, 230, 325] },   // 每次施放 +最大生命到戰鬥結束
    Galio: { hp: [1100, 1980, 3564], ar: 50, mr: 50, as: 0.65, mana: [50, 120], shield: [300, 350, 550], shieldPct: 0.1, sdur: 4 },
    KSante: { hp: [1100, 1980, 3564], ar: 50, mr: 50, as: 0.65, mana: [70, 140], shield: [600, 700, 850], sdur: 4 },
    Braum: { hp: [1100, 1980, 3564], ar: 50, mr: 50, as: 0.6, mana: [75, 135], shield: [275, 325, 375], shieldPct: 0.1, sdur: 4 },
    Swain: { hp: [1100, 1980, 3564], ar: 50, mr: 50, as: 0.6, mana: [70, 120], castHp: [220, 275, 400], castHpOnce: true, heal: [275, 350, 475], healAp: true, healSkipFirst: true, healDur: [0, 0, 0], healUp: 1 },
    Tibbers: { hp: [1100, 1980, 3564], ar: 50, mr: 50, as: 0.65, mana: [40, 100], shield: [550, 650, 800], sdur: 4, dragon: [300, 500, 800], dthr: [0.3, 0.3, 0.3], dragonAs: [1, 1, 1], dragonMana: 100 },   // 暴怒：攻速 200% 6 秒衰減，推定平均 +100%
    Ekko: { hp: [1100, 1980, 3564], ar: 50, mr: 50, as: 0.65, mana: [30, 120], rewind: 0.35, heal: [125, 150, 200], healAp: true, healDur: [0, 0, 0], healUp: 1 },   // 被動：承受傷害的 35% 在 4 秒內倒轉；施放時一次回完
    Amumu: { hp: [1200, 2160, 3888], ar: 60, mr: 60, as: 0.65, mana: [60, 120], heal: [450, 575, 725], healAp: true, healDur: [0, 0, 0], healUp: 1 },
  };
  // 坦裝：hp 固定生命、pct 最大生命 %、ar／mr 雙抗、ap 法強 %、reg 每秒魔力、sm 開場魔力
  const MDI = {
    WarmogsArmor: { hp: 550, pct: 0.18 },
    GargoyleStoneplate: { hp: 100, ar: 25, mr: 25, garg: 1 },
    DragonsClaw: { mr: 60, pct: 0.09, claw: 1 },   // 19.2：6%→9%
    BrambleVest: { ar: 50, pct: 0.06, bramble: 1 },
    SunfireCape: { hp: 150, ar: 20, pct: 0.08 },
    SpiritVisage: { hp: 300, reg: 2, visage: 1 },
    SteadfastHeart: { hp: 300, ar: 20, steadfast: 1 },   // 19.2：250→300
    Evenshroud: { hp: 250, mr: 20, even: 1 },
    Crownguard: { hp: 150, ar: 20, ap: 0.1, crown: 1 },
    ProtectorsVow: { ar: 25, mr: 25, reg: 1, sm: 20, vow: 1 },
    AdaptiveHelm: { mr: 55, ar: 35, reg: 3, adapt: 1 },   // 19.2：坦克雙抗加成 30→35
    IonicSpark: { hp: 350, mr: 35, ap: 0.15 },
    TitansResolve: { ar: 20, titan: 1 },
    EdgeOfNight: { ar: 20, edge: 1 },
    Bloodthirster: { mr: 20, blood: 1 },
    SteraksGage: { hp: 300, sterak: 1 },
    Morellonomicon: { hp: 150, ap: 0.2, reg: 1 },
    Artifact_MogulsMail: { hp: 300, mogul: 1 },   // 權貴之甲（神器；黃金巨龍增幅給的）：被打每層 +1 雙抗 +3 生命，最多 35 層；有黃金巨龍再 +600 生命、15% 續戰力（站主 2026-12-16）
  };
  const MD_ITEM_NOTE = { GargoyleStoneplate: "每個鎖定它的敵人 +10 雙抗", DragonsClaw: "每 2 秒回 2.5% 最大生命", BrambleVest: "普攻傷害 -5%（算在物理那份）", SpiritVisage: "10% 續戰力＋每秒回 2% 已損失生命",
    SteadfastHeart: "血量 50% 以上 15% 續戰力、以下 5%", Evenshroud: "前 15 秒 +15 雙抗", Crownguard: "開場 20% 最大生命護盾 8 秒；受到的治療、護盾 +20%", ProtectorsVow: "開場 20 魔力；掉到 40% 給 20% 生命護盾＋15 魔力",
    AdaptiveHelm: "坦克 +35 雙抗；所有魔力 +15%", TitansResolve: "被打或普攻疊層，每層 +2% 法強（護盾、回血變大），疊滿 25 層 +15% 最大生命", EdgeOfNight: "掉到 40%：1 秒不能被選取＋回 15% 已損失生命", Bloodthirster: "掉到 50%：25% 最大生命護盾",
    SteraksGage: "掉到 60%：40% 最大生命護盾，4 秒內衰減", Morellonomicon: "只算生命和魔力（燒傷是打人的）",
    Artifact_MogulsMail: "被打時每層 +1 物防、+1 魔防、+3 生命，最多 35 層（滿層開始給錢）；有黃金巨龍：再 +600 生命、15% 續戰力，但多佔 1 格人口" };
  // 一場模擬。o：{ key, star, items[], stacks, flatHp, extraPct, extraAr, extraMr, resPct, tr: { bg, kda, ionic, front, choreo, country } }
  //   env：{ dps, phys, hits, target, wound, tmax, team: { bg, front, choreo } }（team＝同一盤的羈絆，給蒙多／非成員的隊友加成）
  function mdSim(o, env) {
    const U = MDU[o.key], s = o.star - 1, it = o.items.map((k) => MDI[k]).filter(Boolean), T = o.tr || {}, mine = MD_TR[o.key] || [];
    const tm = env.team || {};
    const has = (f) => it.some((x) => x[f]);
    const sum = (f) => it.reduce((n, x) => n + (x[f] || 0), 0);
    const isBG = mine.includes("bg"), isFront = mine.includes("front"), isChoreo = mine.includes("choreo");
    const bgDef = tm.bg ? (isBG ? MD_BG[tm.bg] : 15) : 0;
    const fr = isFront ? MD_FRONT[tm.front] || null : null;
    const flat = U.hp[s] + sum("hp") + (o.key === "DrMundo" ? (o.stacks || 0) * 25 : 0) + (o.flatHp || 0)
      + (mine.includes("ionic") ? MD_IONIC[T.ionic] || 0 : 0) + (!isFront && tm.front ? 100 : 0) + (has("mogul") && env.goldDragon ? 600 : 0);
    const gf = mine.includes("gufeng") ? T.gufeng || 0 : 0, lvl = env.level || 9;   // 古風：每級 2 雙抗（2 古風）、每級 2% 生命（3 古風）
    let pct = sum("pct") + (o.extraPct || 0) + (fr ? fr[0] : 0) + (gf >= 3 ? 0.02 * lvl : 0), titanOn = false;
    const rawMax = () => flat * (1 + pct + (titanOn ? 0.15 : 0));
    const pumpMul = o.key === "DrMundo" ? (s >= 2 ? 4 : 1.25) : 1;
    let mogulHp = 0, mogulN = 0, castHpSum = 0, reviveOn = false;
    const maxOf = () => { let r = rawMax(); if (U.hpAmp) r = U.hp[s] + (r - U.hp[s]) * (1 + U.hpAmp); return (o.key === "DrMundo" && r >= 3000 ? r * pumpMul : r) + mogulHp + castHpSum; };
    let max = maxOf(), hp = max, dragon = false, mounted = false, frPost = false, as = U.as, manaMax = U.mana[1];
    const pumped0 = o.key === "DrMundo" && rawMax() >= 3000;
    const ap0 = 1 + sum("ap"); let ap = ap0;   // 泰坦每層 +2% 雙攻，坦的護盾、回血吃法強，疊起來才放的技能會變大（2026-12-24 補）
    const gfRes = gf >= 2 ? 2 * lvl : 0;
    let ar0 = U.ar + sum("ar") + (o.extraAr || 0) + bgDef + gfRes + (has("garg") ? 10 * env.target : 0);
    let mr0 = U.mr + sum("mr") + (o.extraMr || 0) + bgDef + gfRes + (has("garg") ? 10 * env.target : 0);
    const resMul = 1 + (o.resPct || 0);   // 額外雙抗 %：乘在全部雙抗上（本身＋裝備＋羈絆＋戰鬥中疊的；站主 2026-12-26「加一個額外%數，生命跟雙抗都要」）
    const jg = mine.includes("jugg") ? MD_JUGG[T.jugg] : null;
    const beach = env.team?.beach || 0, beachMine = mine.includes("beach");
    let castDrEnd = 0;
    const country = mine.includes("country") && T.country && max - U.hp[s] > 450;   // 鄉村音樂：額外生命超過 450 → 15% 續戰力
    const manaMul = has("adapt") ? 1.15 : 1, reg = sum("reg");
    const healMul = (has("crown") ? 1.2 : 1) * (env.wound ? 0.67 : 1), shMul = has("crown") ? 1.2 : 1;
    let mana = U.mana[0] + sum("sm"), lock = 0, beachT = 0, t = 0, atk = 0, hitT = 0, titan = 0, untarget = 0, casts = 0;
    let shields = [], hot = [], shieldAbs = 0, healed = 0, gotHS = 0, skillSh = 0, itemSh = 0, traitSh = 0;
    const addShield = (v, dur, decay, kind) => { const x = v * shMul; shields.push({ v: x, v0: x, start: t, end: t + dur, decay }); gotHS += x;
      if (kind === "skill") skillSh += x; else if (kind === "trait") traitSh += x; else itemSh += x; };
    if (has("crown")) addShield(0.2 * max, 8);
    const kdaMul = T.kda >= 10 ? 1.25 : 1;
    if (mine.includes("kda") && T.kda >= 5) addShield(0.12 * max * kdaMul, 8, false, "trait");
    if (tm.choreo) addShield((MD_CHOREO[tm.choreo] || 0) * (isChoreo ? 2 : 1), 30, false, "trait");
    const heal = (v) => { const b = hp; hp = Math.min(max, hp + v * healMul); healed += hp - b; gotHS += hp - b; };
    const once = {}; const procAt = (k, frac) => !once[k] && hp <= frac * max && (once[k] = true);
    const dt = 0.05, perHit = env.dps / env.hits;
    while (t < env.tmax) {
      t += dt;
      shields = shields.filter((x) => x.end > t && x.v > 0);
      for (const x of shields) if (x.decay) x.v = Math.min(x.v, x.v0 * Math.max(0, (x.end - t) / (x.end - x.start)));
      if (mine.includes("kda") && T.kda >= 5 && t >= 8 && !once.kda8) { once.kda8 = true; addShield(0.12 * max * kdaMul, 8, false, "trait"); }
      for (const x of hot) if (x.end > t) heal(x.perSec * dt);
      if (has("visage")) heal(0.02 * (max - hp) * dt);
      if (has("claw") && Math.floor(t / 2) !== Math.floor((t - dt) / 2)) heal(0.025 * max);
      atk += dt * as;
      while (atk >= 1) { atk -= 1; if (lock <= t) mana += 5 * manaMul; if (has("titan") && titan < 25) { titan++; ap = ap0 + titan * 0.02; } if (U.atkHeal && !reviveOn) heal(U.atkHeal[s] * ap + 0.01 * max); }
      if (reviveOn) { hp -= 0.22 * max * dt; if (hp <= 0) return { t, max, pumped: pumped0, casts, shieldAbs, healed, skillSh, itemSh, traitSh, ar: ar0 * resMul, mr: mr0 * resMul, dr: country ? 0.15 : 0, alive: false }; }
      if (hot.length > 40) hot = hot.filter((x) => x.end > t);
      if (lock <= t) mana += reg * manaMul * dt;
      // 海灘流行樂：樂器每 3 秒回 2% 生命（兩隻都放在樂器旁邊）；海灘英雄另外回魔、7 海灘第 10 秒再回 20% 生命和 40 魔力
      if (beach && Math.floor(t / 3) !== Math.floor((t - dt) / 3)) { heal(0.02 * max); if (beachMine && lock <= t) mana += MD_BEACH[beach] * manaMul; }
      if (beach >= 7 && beachMine && t >= 10 && !once.beach10) { once.beach10 = true; heal(0.2 * max); mana += 40; }
      if (beachMine && beach) as = Math.max(as, U.as * (beach >= 5 ? 1.4 : 1.25));
      hitT += dt * env.hits;
      while (hitT >= 1) {
        hitT -= 1;
        if (untarget > t) continue;
        const even = has("even") && t <= 15 ? 15 : 0;
        const ar = (ar0 + even) * resMul, mr = (mr0 + even) * resMul;
        let ph = perHit * env.phys, mg = perHit * (1 - env.phys);
        if (has("bramble")) ph *= 0.95;
        let dmg = ph * 100 / (100 + ar) + mg * 100 / (100 + mr);
        if (U.flatDr) dmg = Math.max(0, dmg - (7 + U.flatDr[s] * ap));
        let dr = (o.dur || 0);
        if (country) dr = 1 - (1 - dr) * 0.85;
        if (jg) dr = 1 - (1 - dr) * (1 - (jg[0] + (jg[1] - jg[0]) * (1 - hp / max)));
        if (castDrEnd > t) dr = 1 - (1 - dr) * (1 - U.castDr[s]);
        if (has("visage")) dr = 1 - (1 - dr) * 0.9;
        if (has("steadfast")) dr = 1 - (1 - dr) * (hp > 0.5 * max ? 0.85 : 0.95);
        if (has("mogul") && env.goldDragon) dr = 1 - (1 - dr) * 0.85;
        dmg *= 1 - dr;
        if (lock <= t) mana += (0.01 * perHit + 0.03 * dmg) * manaMul;
        if (has("titan") && titan < 25) { titan++; ap = ap0 + titan * 0.02; }
        for (const x of shields) { const a = Math.min(x.v, dmg); x.v -= a; dmg -= a; shieldAbs += a; if (dmg <= 0) break; }
        hp -= dmg;
        if (has("mogul") && mogulN < 35 && hp > 0) { mogulN++; ar0 += 1; mr0 += 1; mogulHp += 3; max += 3; hp += 3; }
        if (U.rewind && dmg > 0) hot.push({ perSec: U.rewind * dmg / 4, end: t + 4, rew: true });
        if (hp <= 0 && U.revive && !once.revive) { once.revive = true; reviveOn = true; hp = max; as *= 2; }
        if (hp <= 0) return { t, max, pumped: pumped0, casts, shieldAbs, healed, skillSh, itemSh, traitSh, ar: ar0 * resMul, mr: mr0 * resMul, dr: country ? 0.15 : 0, alive: false };
        if (U.dragon && !dragon && hp <= U.dthr[s] * max) { dragon = true; max += U.dragon[s]; hp += U.dragon[s]; as = U.as * (1 + U.dragonAs[s]); manaMax = U.dragonMana; }
        if (U.mount && !mounted && hp <= U.mount.thr * max) { mounted = true; manaMax = U.mana[1] - U.mount.manaCut; hot.push({ perSec: (max - hp) / U.mount.time / healMul, end: t + U.mount.time }); }
        if (U.synth && procAt("synth", U.synth.thr)) addShield(U.synth.pct * gotHS / shMul, U.synth.dur, false, "trait");
        if (has("blood") && procAt("blood", 0.5)) addShield(0.25 * max, 5);
        if (has("vow") && procAt("vow", 0.4)) { addShield(0.2 * max, 4); mana += 15; }
        if (has("sterak") && procAt("sterak", 0.6)) addShield(0.4 * max, 4, true);
        if (has("edge") && procAt("edge", 0.4)) { untarget = t + 1; heal(0.15 * (max - hp)); }
      }
      if (has("titan") && titan >= 25 && !titanOn) { titanOn = true; const m0 = max; max = maxOf(); hp += max - m0; }
      if (manaMax > 0 && mana >= manaMax && lock <= t) {
        mana = 0; casts++;
        if (fr && !frPost) { frPost = true; pct += fr[1] - fr[0]; const m0 = max; max = maxOf(); hp += max - m0; }
        if (U.shield && !mounted) { addShield(U.shield[s] * ap + (U.shieldPct || 0) * max, U.sdur, false, "skill"); lock = t + U.sdur; }
        if (U.castHp && (!U.castHpOnce || casts === 1)) { const v = U.castHp[s] * ap; castHpSum += v; max += v; hp += v; }
        if (U.rewind) { let r = 0; for (const x of hot) if (x.rew && x.end > t) { r += x.perSec * (x.end - t); x.end = t; } heal(r); }
        if (U.heal && !(U.healSkipFirst && casts === 1)) {
          let tot = (U.healPct?.[s] || 0) * max + U.heal[s] * (U.healAp ? ap : 1);
          if (U.healMissing) tot *= 1 + (max - hp) / max;
          const up = U.healUp ?? 0.3, d = U.healDur[s];
          heal(tot * (d ? up : 1));
          if (d) { hot.push({ perSec: tot * (1 - up) / d, end: t + d }); lock = t + d; }
        }
        if (U.castDr) { const d = U.castDur || U.healDur[s]; castDrEnd = t + d; lock = Math.max(lock, t + d); }
        if (U.drainHp) { const v = U.drainHp[s] * ap * U.drainN; max += v; hp += v; }   // 瑟雷西汲取最大生命（推定 3 隻敵人都吸到）
        if (U.stealRes) { ar0 += U.stealRes; mr0 += U.stealRes; }   // 悟空分身偷雙抗
      }
    }
    return { t: env.tmax, max, pumped: pumped0, casts, shieldAbs, healed, skillSh, itemSh, traitSh, ar: ar0 * resMul, mr: mr0 * resMul, dr: country ? 0.15 : 0, alive: true };
  }
  // 蒙多要疊幾層才撐得比對手久（找不到回傳 null）
  function mdNeed(mundo, other, env, lim = 400) {
    const target = mdSim(other, env).t;
    for (let k = 0; k <= lim; k++) if (mdSim({ ...mundo, stacks: k }, env).t >= target - 1e-9) return k;
    return null;
  }
  // 所有坦克（照費用排）：[代號, 費用]
  const MD_ALL = [["Elise", 1], ["Kennen", 1], ["Taric", 1], ["Kobuko", 1], ["Olaf", 1], ["Lillia", 1], ["Sett", 1],
    ["Illaoi", 2], ["Gragas", 2], ["Annie", 2], ["Nasus", 2], ["Renekton", 2],
    ["Galio", 3], ["KSante", 3], ["Braum", 3], ["Swain", 3], ["Tibbers", 3], ["Ekko", 3], ["Amumu", 3],
    ["Alistar", 4], ["Shyvana", 4], ["Wukong", 4], ["Zac", 4], ["Thresh", 4], ["Yorick", 4], ["Garen", 4], ["Leona", 4],
    ["DrMundo", 5], ["Rell", 5]];
  const MD_COST = Object.fromEntries(MD_ALL);
  const mdSide = (key, star = 2) => ({ key, star, hp: 0, hpp: 0, def: 0, defp: 0, stacks: 0 });
  const MDS = { a: mdSide("Rell"), b: mdSide("DrMundo"), tr: {}, items: ["WarmogsArmor", "GargoyleStoneplate", "DragonsClaw"],
    dps: 1200, phys: 55, target: 3, wound: true, tableMax: 80, preset: "rell", rankStar: 2 };
  // 常見情況：左邊＝原本帶坦裝的，右邊＝蒙多（羈絆照這盤常見的開法）
  const MD_PRESETS = [
    { id: "rell", label: "9 等：銳兒 2★ 帶坦裝", opp: "Rell", tr: {}, note: "銳兒有節奏大師：掉到 50% 會騎上坐騎、1.5 秒回滿血，所以比看起來耐打" },
    { id: "leona", label: "9 等：雷歐娜 2★ 帶坦裝", opp: "Leona", tr: { bg: 2 }, note: "預設開 2 保鑣：雷歐娜 +37 雙抗、蒙多吃全隊的 +15。沒開就把保鑣改成「沒開」" },
    { id: "ionic", label: "7 離子：希瓦娜 2★ 帶坦裝", opp: "Shyvana", tr: { ionic: 7, front: 2 }, note: "7 離子給離子成員 +400 生命（蒙多吃不到）；開 2 主唱，希瓦娜 +15% 生命、放完技能 +25%，蒙多只吃全隊 +100" },
    { id: "garen", label: "蓋倫 2★ 帶坦裝", opp: "Garen", tr: {}, note: "蓋倫有合成波：掉到 35% 拿這場治療＋護盾 40% 的護盾。有開編舞者就在下面調" },
    { id: "alistar", label: "亞歷斯塔 2★ 帶坦裝", opp: "Alistar", tr: { country: 1 }, note: "亞歷斯塔額外生命超過 450 會開鄉村音樂（15% 續戰力），帶坦裝通常都會開" },
    { id: "wukong", label: "悟空 2★ 帶坦裝", opp: "Wukong", tr: { gufeng: 2 }, note: "預設 2 古風、9 等：悟空 +18 雙抗。3 古風以上再 +18% 生命" },
    { id: "zac", label: "札克 2★ 帶坦裝", opp: "Zac", tr: { jugg: 2 }, note: "預設 2 重裝戰士。有開海灘、樂器放旁邊就在下面調（兩隻都算放在樂器旁）" },
    { id: "thresh", label: "瑟雷西 2★ 帶坦裝", opp: "Thresh", tr: {}, note: "瑟雷西每次放技能會吸敵人的最大生命變成自己的（推定吸到 3 隻）。有開主唱就在下面調" },
    { id: "yorick", label: "約瑞科 2★ 帶坦裝", opp: "Yorick", tr: { jugg: 2 }, note: "預設 2 重裝戰士：續戰力 18%～25%，越殘越高" },
  ];
  // 這盤開了哪些羈絆（站主 2026-12-18「保鑣主唱不要綁在角色裡面，有時候也會有其他人幫忙開這些羈絆，要弄在外面」）
  //   [代號, 羈絆圖示, 名稱, 選項, 成員拿到的, 不是成員的隊友拿到的（null＝吃不到）]
  const MD_TR_UI = [
    ["bg", "Bodyguard", "保鑣", [[0, "沒開"], [2, "2 保鑣"], [4, "4 保鑣"], [6, "6 保鑣"]], (n) => `+${MD_BG[n]} 雙抗`, () => "+15 雙抗"],
    ["front", "Frontman", "主唱", [[0, "沒開"], [2, "2 主唱"], [4, "4 主唱"], [6, "6 主唱"]], (n) => `+${Math.round(MD_FRONT[n][0] * 100)}% 生命、放完技能 +${Math.round(MD_FRONT[n][1] * 100)}%`, () => "+100 生命"],
    ["choreo", "Choreographer", "編舞者", [[0, "沒開"], [2, "2 編舞者"], [3, "3 編舞者"], [4, "4 編舞者"], [5, "5 編舞者"]], (n) => `開場護盾 ${MD_CHOREO[n] * 2}`, (n) => `開場護盾 ${MD_CHOREO[n]}（前 2 排）`],
    ["beach", "BeachPop", "海灘流行樂", [[0, "沒開"], [3, "3 海灘"], [5, "5 海灘"], [7, "7 海灘"]], (n) => `每 3 秒回 2% 生命；攻速 +${n >= 5 ? 40 : 25}%、每 3 秒 +${MD_BEACH[n]} 魔力${n >= 7 ? "、第 10 秒回 20% 生命和 40 魔力" : ""}`, () => "每 3 秒回 2% 生命（放樂器旁邊）"],
    ["ionic", "IonicSpark", "離子火花", [[0, "沒開"], [3, "3 離子"], [5, "5 離子"], [7, "7 離子"]], (n) => `+${MD_IONIC[n]} 生命`, null],
    ["jugg", "Juggernaut", "重裝戰士", [[0, "沒開"], [2, "2 重裝"], [4, "4 重裝"], [6, "6 重裝"]], (n) => `續戰力 ${Math.round(MD_JUGG[n][0] * 100)}%～${Math.round(MD_JUGG[n][1] * 100)}%（越殘越高）`, null],
    ["kda", "KDA", "K/DA", [[0, "5 星以下"], [5, "5～9 星"], [10, "10 星以上"]], (n) => `開場和第 8 秒各拿 ${n >= 10 ? 15 : 12}% 最大生命護盾`, null],
    ["gufeng", "GuFeng", "古風", [[0, "沒開"], [2, "2 古風"], [3, "3 古風以上"]], (n) => `照 9 等算 +18 雙抗${n >= 3 ? "、+18% 生命" : ""}`, null],
    ["country", "Country", "鄉村音樂", [[0, "沒開"], [1, "有開"]], () => "額外生命超過 450 → 15% 續戰力", null],
  ];
  function mdView() {
    let v = $("#mundov");
    if (!v) { v = h("article", { id: "mundov", class: "detail block smc mdc", hidden: true }); $("#detail").after(v); }
    return v;
  }
  function renderMundo() {
    const v = mdView();
    navCur("#mundo");
    v.textContent = "";
    const body = h("div"), out = h("div");
    const env = () => ({ dps: MDS.dps, phys: MDS.phys / 100, hits: 8, target: MDS.target, wound: MDS.wound, tmax: 60, goldDragon: MDS.gd !== false,
      team: { bg: MDS.tr.bg || 0, front: MDS.tr.front || 0, choreo: MDS.tr.choreo || 0, beach: MDS.tr.beach || 0 }, level: 9 });
    const unit = (x, over = {}) => ({ key: x.key, star: x.star, items: MDS.items, stacks: x.key === "DrMundo" ? x.stacks : 0, flatHp: x.hp, extraPct: x.hpp / 100, extraAr: x.def, extraMr: x.def, resPct: x.defp / 100, tr: MDS.tr, ...over });
    const sel = (opts, cur, on, label) => h("select", { "aria-label": label, onchange: (e) => { on(e.target.value); draw(); } },
      opts.map(([val, t]) => { const o = h("option", { value: val }, t); if (String(val) === String(cur)) o.selected = true; return o; }));
    // 選坦：按了打開頭像面板，照費用排（站主 2026-12-22「這邊選的要有圖片，不然易讀性很差」；原本是只有字的下拉選單）
    let shut = null;
    const champSel = (cur, on, label) => {
      const cost = MD_ALL.find(([k]) => k === cur)?.[1];
      const btn = h("button", { type: "button", class: "md-cb", "aria-haspopup": "dialog", "aria-expanded": "false", "aria-label": `${label}：${champName(cur)}，按了換一隻`,
        onclick: () => {
          const mine = btn.getAttribute("aria-expanded") === "true";
          shut?.();
          if (mine) return;
          const host = btn.closest(".mdc-sides"), pan = h("div", { class: "md-cp", role: "dialog", "aria-label": `換${label}` },
            h("div", { class: "md-cph" }, h("b", null, `換${label}`), h("button", { type: "button", class: "md-cx", "aria-label": "關閉", onclick: () => { shut?.(); btn.focus(); } }, "✕")),
            [5, 4, 3, 2, 1].map((c) => { const ks = MD_ALL.filter(([, x]) => x === c);
              return ks.length ? h("div", { class: "md-cr" }, h("span", { class: "md-cc", style: `--cc:var(--c${c})` }, `${c} 費`), h("div", { class: "md-cg" }, ks.map(([k]) =>
                h("button", { type: "button", class: "md-pb", "aria-pressed": k === cur ? "true" : "false", onclick: () => { shut?.(); on(k); draw(); } }, icon("champion", k, "sm"), h("span", null, champName(k)))))) : null; }));
          const away = (e) => { if (!pan.contains(e.target) && !btn.contains(e.target)) shut?.(); };
          const key = (e) => { if (e.key === "Escape") { e.stopPropagation(); shut?.(); btn.focus(); } };
          shut = () => { pan.remove(); btn.setAttribute("aria-expanded", "false"); document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key, true); shut = null; };
          pan.style.top = btn.getBoundingClientRect().bottom - host.getBoundingClientRect().top + 6 + "px";
          host.append(pan); btn.setAttribute("aria-expanded", "true");
          document.addEventListener("pointerdown", away); document.addEventListener("keydown", key, true);
          pan.querySelector('[aria-pressed="true"]')?.focus({ preventScroll: true });
          pan.scrollIntoView({ block: "nearest", behavior: "smooth" });
        } }, h("b", null, champName(cur)), h("small", null, `${cost} 費`), h("i", { "aria-hidden": "true" }, "換"));
      return btn;
    };
    // 拉條：拉的時候只重算下面的結果，不重畫拉條本身
    let raf = 0;
    const slider = (label, get, set, min, max, step, fmt) => {
      const val = h("b", { class: "mdc-sv" }, fmt(get()));
      return h("label", { class: "mdc-sl" }, h("span", { class: "small" }, label), val,
        h("input", { type: "range", min, max, step, value: get(), "aria-label": label,
          oninput: (e) => { set(+e.target.value); val.textContent = fmt(get()); cancelAnimationFrame(raf); raf = requestAnimationFrame(calc); } }));
    };
    // 2026-12-22 版面：左邊設定、右邊結果（電腦固定在旁邊，手機在最上面留一條），下面整排放對照表和排行
    const mini = h("div", { class: "md-mini", "aria-hidden": "true" }), tables = h("div", { class: "md-low" });
    const side = (id, title) => {
      const x = MDS[id], isM = x.key === "DrMundo", mt = (MD_TR[x.key] || []).map((k) => MD_TR_UI.find((r) => r[0] === k)[2]);
      return h("div", { class: "mdc-side" },
        h("div", { class: "md-who" }, icon("champion", x.key),
          h("div", { class: "md-pick" }, champSel(x.key, (k) => { MDS[id] = { ...x, key: k, stacks: 0 }; MDS.preset = ""; }, title + "的坦"),
            segCtl(title + "星級", [[1, "★"], [2, "★★"], [3, "★★★"]].map(([n, t]) => [n, t, n + " 星"]), x.star, (n) => { x.star = n; MDS.preset = ""; draw(); }))),
        isM ? slider("已經疊幾層（擊殺數）", () => x.stacks, (k) => { x.stacks = k; }, 0, 200, 1, (k) => `${k} 層（+${k * 25} 生命）`) : null,
        h("div", { class: "mdc-ex" },
          slider("額外生命", () => x.hp, (k) => { x.hp = k; }, 0, 3000, 25, (k) => `+${k}`),
          slider("額外生命 %", () => x.hpp, (k) => { x.hpp = k; }, 0, 100, 1, (k) => `+${k}%`),
          slider("額外雙抗", () => x.def, (k) => { x.def = k; }, 0, 300, 5, (k) => `+${k}`),
          slider("額外雙抗 %", () => x.defp, (k) => { x.defp = k; }, 0, 100, 1, (k) => `+${k}%`)),
        h("p", { class: "xs muted" }, mt.length ? `吃成員加成的羈絆：${mt.join("、")}` : "本身沒有會影響坦度的羈絆"));
    };
    const MD_PRE = { rell: "9 等", leona: "9 等", ionic: "7 離子" };
    const segTx = (k, n, t) => n === 0 ? (k === "kda" ? "5 星以下" : "沒開") : k === "kda" ? t : k === "country" ? "有開" : k === "gufeng" && n === 3 ? "3 以上" : String(n);
    const draw = () => {
      body.textContent = "";
      const preNote = MD_PRESETS.find((p) => p.id === MDS.preset)?.note;
      body.append(h("section", { class: "md-sec" }, stepH(1, "選兩隻坦來比"),
        h("div", { class: "mdc-sides" }, side("a", "左邊"), h("span", { class: "md-vs", "aria-hidden": "true" }, "比"), side("b", "右邊")),
        h("div", { class: "md-pre" }, h("p", { class: "small" }, h("b", null, "常見情況"), "　這隻 2★ 帶著坦裝，要不要換給蒙多"),
          h("div", { class: "md-pres" }, MD_PRESETS.map((p) => h("button", { type: "button", class: "md-pb", title: p.label, "aria-label": p.label, "aria-pressed": MDS.preset === p.id ? "true" : "false",
            onclick: () => { Object.assign(MDS, { preset: p.id, a: mdSide(p.opp), b: mdSide("DrMundo", 2), tr: { ...p.tr } }); draw(); } }, icon("champion", p.opp, "sm"), h("span", null, champName(p.opp)), MD_PRE[p.id] ? h("small", null, MD_PRE[p.id]) : null))),
          preNote ? h("p", { class: "xs muted" }, preNote) : null)));
      const itemBtn = (k) => { const on = MDS.items.includes(k);
        return h("button", { type: "button", class: "md-it", "aria-pressed": on ? "true" : "false", title: itemName(k) + "：" + (MD_ITEM_NOTE[k] || ""),
          onclick: () => { if (on) MDS.items = MDS.items.filter((x) => x !== k); else if (MDS.items.length < 3) MDS.items = [...MDS.items, k]; else MDS.items = [...MDS.items.slice(1), k]; draw(); } },
          icon("item", k, "sm"), h("span", null, itemName(k))); };
      body.append(h("section", { class: "md-sec" }, stepH(2, "坦裝", h("span", { class: "small muted" }, `兩隻帶一樣的，選了 ${MDS.items.length}／3 件`)),
        h("div", { class: "md-its" }, Object.keys(MDI).map(itemBtn)),
        MDS.items.includes("Artifact_MogulsMail") ? h("label", { class: "md-ck small" }, h("input", { type: "checkbox", checked: MDS.gd !== false, onchange: (e) => { MDS.gd = e.target.checked; draw(); } }),
          "有黃金巨龍增幅（權貴之甲再 +600 生命、15% 續戰力；兩隻都照這樣算）") : null,
        MDS.items.some((k) => MD_ITEM_NOTE[k]) ? h("ul", { class: "xs muted mdc-itn" }, MDS.items.filter((k) => MD_ITEM_NOTE[k]).map((k) => h("li", null, itemName(k), "：", MD_ITEM_NOTE[k]))) : null));
      // 羈絆放外面：成員吃成員那份，不是成員的隊友吃隊友那份
      const who = (k) => ["a", "b"].map((id) => MDS[id]).filter((x, i, arr) => arr.findIndex((y) => y.key === x.key) === i);
      body.append(h("section", { class: "md-sec" }, stepH(3, "這盤開了哪些羈絆", h("span", { class: "small muted" }, "兩隻算同一盤，誰幫忙開的都可以")),
        h("div", { class: "md-trs" }, MD_TR_UI.map(([k, tk, name, opts, mem, mate]) => { const n = MDS.tr[k] || 0;
          return h("div", { class: "md-tr" + (n ? " on" : "") }, traitIco(tk, 20), h("b", null, name),
            segCtl(name, opts.map(([v, t]) => [v, segTx(k, v, t), t]), n, (x) => { MDS.tr = { ...MDS.tr, [k]: +x }; MDS.preset = ""; draw(); }),
            n ? h("ul", { class: "xs" }, who(k).map((x) => { const isMem = (MD_TR[x.key] || []).includes(k);
              return h("li", null, `${champName(x.key)}${isMem ? "（成員）" : ""}：${isMem ? mem(n) : mate ? mate(n) : "吃不到"}`); })) : null); })),
        h("p", { class: "xs muted" }, "是成員的吃成員那份，不是的吃隊友那份；只給成員的羈絆，不是成員就吃不到。")));
      const isM = MDS.a.key === "DrMundo" || MDS.b.key === "DrMundo";
      body.append(h("section", { class: "md-sec" }, stepH(4, "對面火力"), h("div", { class: "mdc-sls" },
        slider("每秒傷害（承受前）", () => MDS.dps, (x) => { MDS.dps = x; }, 400, 3000, 50, (x) => `${x}`),
        slider("物理傷害佔多少", () => MDS.phys, (x) => { MDS.phys = x; }, 0, 100, 5, (x) => `物理 ${x}%・魔法 ${100 - x}%`),
        slider("被幾隻敵人鎖定（石像鬼用）", () => MDS.target, (x) => { MDS.target = x; }, 1, 5, 1, (x) => `${x} 隻`),
        isM ? slider("疊層對照表列到幾層", () => MDS.tableMax, (x) => { MDS.tableMax = x; }, 20, 200, 10, (x) => `${x} 層`) : null),
        h("label", { class: "md-ck small" }, h("input", { type: "checkbox", checked: MDS.wound || null, onchange: (e) => { MDS.wound = e.target.checked; calc(); } }), "對面有重創（回血 -33%）")));
      calc();
    };
    const sec = (r) => r.alive ? "60 秒以上" : r.t.toFixed(1) + " 秒";
    const nm = (x) => `${champName(x.key)} ${x.star}★`;
    const calc = () => {
      out.textContent = "";
      const E = env(), A = MDS.a, B = MDS.b;
      const ra = mdSim(unit(A), E), rb = mdSim(unit(B), E);
      const diff = rb.t - ra.t, win = Math.abs(diff) < 0.05 ? null : diff > 0 ? B : A, lose = win === A ? B : A;
      tables.textContent = "";
      const top = Math.max(ra.t, rb.t) || 1;
      const card = (x, r, on) => h("div", { class: "md-r" + (on ? " win" : "") }, icon("champion", x.key, "sm"),
        h("div", { class: "md-rn" }, h("b", null, champName(x.key)), h("span", { class: "md-st" }, "★".repeat(x.star)), h("b", { class: "md-sec-n" }, sec(r))),
        h("div", { class: "md-bar" }, h("i", { style: `width:${Math.max(2, r.t / top * 100).toFixed(1)}%` })),
        h("div", { class: "xs muted md-rh" }, `最大生命 ${Math.round(r.max).toLocaleString()}`, x.key === "DrMundo" ? (r.pumped ? "（活力充沛 ✓）" : "（還沒活力充沛）") : ""));
      const verdict = !win ? "兩隻差不多（差不到 0.1 秒），看陣容需要哪一隻" : `坦裝給${champName(win.key)}，多撐 ${Math.abs(diff).toFixed(1)} 秒`;
      out.append(h("h3", { class: "md-oh" }, "同一套坦裝，誰撐比較久"), h("p", { class: "md-v" + (win ? " good" : ""), role: "status" }, verdict),
        card(A, ra, win === A), card(B, rb, win === B));
      const mn = (x, r, on) => h("span", { class: on ? "win" : null }, icon("champion", x.key, "xs"), h("b", null, sec(r)));
      mini.replaceChildren(mn(A, ra, win === A), h("i", null, "比"), mn(B, rb, win === B), h("small", null, win ? `給${champName(win.key)}` : "差不多"));
      // 有蒙多：要疊幾層才換、疊層對照表（跟原本一樣）
      const mSide = B.key === "DrMundo" && A.key !== "DrMundo" ? B : A.key === "DrMundo" && B.key !== "DrMundo" ? A : null;
      if (mSide) {
        const oSide = mSide === A ? B : A, ro = mSide === A ? rb : ra, me = unit(mSide), opp = unit(oSide);
        const pctSum = MDS.items.reduce((n, x) => n + (MDI[x].pct || 0), 0) + mSide.hpp / 100;
        const gap = 3000 - (MDU.DrMundo.hp[mSide.star - 1] + MDS.items.reduce((n, x) => n + (MDI[x].hp || 0), 0) + mSide.stacks * 25 + mSide.hp + (E.team.front ? 100 : 0)) * (1 + pctSum);
        const need = [1, 2].map((st) => ({ st, n: mdNeed({ ...me, star: st }, opp, E) }));
        out.append(gap > 0 && mSide.star < 3 ? h("p", { class: "small md-gap" }, `蒙多最大生命再多 ${Math.ceil(gap)}（約 ${Math.ceil(gap / 25 / (1 + pctSum))} 層）就會進「活力充沛」，最大生命直接 +25%，這是蒙多變硬最大的一步。`) : "",
          h("h3", { class: "md-oh" }, `蒙多要疊幾層才比 ${nm(oSide)} 耐打`),
          h("table", { class: "wk-tip-t mdc-need" }, h("tbody", null,
            h("tr", null, h("th", null, "蒙多"), h("th", null, "要疊幾層"), h("th", null, "等於多少生命")),
            need.map(({ st, n }) => h("tr", { class: st === mSide.star ? "on" : null }, h("td", null, "★".repeat(st)),
              h("td", null, n == null ? "疊 400 層也比不過" : n === 0 ? "不用疊，直接換" : `${n} 層`), h("td", null, n ? `+${n * 25}` : "—"))))),
          h("p", { class: "xs muted" }, "「層」＝簽約的棋子擊殺一次給蒙多的永久 +25 生命。每 4 回合多一份唱片合約。"));
        const step = MDS.tableMax <= 40 ? 5 : 10, rows = [];
        for (let k = 0; k <= MDS.tableMax; k += step) rows.push(k);
        tables.append(h("section", { class: "md-sec md-stk" }, h("h3", { class: "md-oh" }, "蒙多疊層對照表"), h("p", { class: "small muted" }, `對手：${nm(oSide)}，撐 ${sec(ro)}`),
          h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t mdc-grid" }, h("tbody", null,
            h("tr", null, h("th", null, "層數"), h("th", null, "多的生命"), [1, 2].map((st) => h("th", null, "蒙多 " + "★".repeat(st)))),
            rows.map((k) => h("tr", { class: k === mSide.stacks ? "on" : null }, h("td", null, k), h("td", null, "+" + k * 25),
              [1, 2].map((st) => { const r = mdSim({ ...me, star: st, stacks: k }, E); return h("td", { class: r.t >= ro.t ? "mdc-w" : "mdc-l" }, sec(r), r.pumped ? "" : h("span", { class: "xs muted" }, " 未充沛")); })))))),
          h("p", { class: "xs muted" }, "綠色＝這個層數的蒙多比另一隻撐得久，可以換。")));
      }
      // 全部坦克排行：同一套坦裝、同一盤羈絆、同一個星級
      const rs = MDS.rankStar, ms = [A, B].find((x) => x.key === "DrMundo");
      const rank = MD_ALL.map(([k, c]) => { const r = mdSim({ key: k, star: rs, items: MDS.items, stacks: k === "DrMundo" && ms ? ms.stacks : 0, tr: MDS.tr }, E); return { k, c, r }; })
        .sort((x, y) => y.r.t - x.r.t || y.r.max - x.r.max);
      const rTop = rank[0].r.t || 1;
      tables.append(h("section", { class: "md-sec md-rk" }, h("div", { class: "st-line" }, h("h3", { class: "md-oh" }, "全部坦克排行"),
          segCtl("排行星級", [[1, "1 星"], [2, "2 星"], [3, "3 星"]], rs, (n) => { MDS.rankStar = n; calc(); })),
        h("p", { class: "small muted" }, `帶上面選的坦裝、吃上面選的羈絆，額外生命和雙抗不算。${ms ? `蒙多照上面疊的 ${ms.stacks} 層算。` : "蒙多照 0 層算。"}點一隻可以換到左邊比。`),
        h("ol", { class: "md-rank" }, rank.map(({ k, r }, i) => h("li", null, h("button", { type: "button", class: k === A.key || k === B.key ? "on" : null, title: "換到左邊比",
            onclick: () => { MDS.a = mdSide(k, rs); MDS.preset = ""; draw(); window.scrollTo({ top: v.offsetTop, behavior: "smooth" }); } },
            h("span", { class: "md-no" }, i + 1), icon("champion", k, "xs"), h("b", null, champName(k)),
            h("span", { class: "md-bar" }, h("i", { style: `width:${Math.max(2, r.t / rTop * 100).toFixed(1)}%` })),
            h("span", { class: "md-t" }, sec(r)), h("span", { class: "xs muted md-hp" }, Math.round(r.max).toLocaleString(), " 生命")))))));
      // 具體數字（收起來）
      const row = (label, a, b) => h("tr", null, h("td", null, label), h("td", null, a), h("td", null, b));
      const n0 = (x) => Math.round(x).toLocaleString();
      tables.append(h("details", { class: "small clb-tips mdc-detail" }, h("summary", null, "具體數字（補充）"),
        h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t" }, h("tbody", null,
          h("tr", null, h("th", null, ""), h("th", null, nm(A)), h("th", null, nm(B))),
          row("撐幾秒", sec(ra), sec(rb)),
          row("最大生命（含裝備、羈絆）", n0(ra.max), n0(rb.max)),
          row("護甲", n0(ra.ar), n0(rb.ar)), row("魔抗", n0(ra.mr), n0(rb.mr)),
          row("每 100 物理傷害實際吃到", (100 * 100 / (100 + ra.ar)).toFixed(1), (100 * 100 / (100 + rb.ar)).toFixed(1)),
          row("每 100 魔法傷害實際吃到", (100 * 100 / (100 + ra.mr)).toFixed(1), (100 * 100 / (100 + rb.mr)).toFixed(1)),
          row("鄉村音樂續戰力", ra.dr ? ra.dr * 100 + "%" : "—", rb.dr ? rb.dr * 100 + "%" : "—"),
          row("施放技能次數", ra.casts, rb.casts),
          row("技能護盾（總量）", n0(ra.skillSh), n0(rb.skillSh)),
          row("裝備護盾（總量）", n0(ra.itemSh), n0(rb.itemSh)),
          row("羈絆護盾（總量）", n0(ra.traitSh), n0(rb.traitSh)),
          row("護盾實際擋掉的傷害", n0(ra.shieldAbs), n0(rb.shieldAbs)),
          row("回血（實際回到的）", n0(ra.healed), n0(rb.healed)))))));
      tables.append(h("details", { class: "small clb-tips" }, h("summary", null, "怎麼算的（前提）"),
        h("ul", null,
          h("li", null, "兩隻帶一樣的坦裝、被同樣的火力一直打，看誰先倒。對面火力是承受前的傷害，每秒分 8 下打過來。"),
          h("li", null, "棋子、技能照 19.2 的遊戲資料（4、5 費照 12/16 改版砍過／加強過的數字，1～3 費照小百科）。坦裝照 S19 正式服（19.2 龍之爪 9%、堅定之心 300 生命、適性神盔坦克 +35 雙抗）。法強只算裝備給的，泰坦疊的也算。"),
          h("li", null, "坦克魔力：每下普攻 5 點＋被打（承受前 1%＋承受後 3%）；技能護盾的 4 秒、持續回血的那幾秒不回魔（推定，遊戲資料沒寫）。凱能、歐拉夫沒有魔力，不會放技能。"),
          h("li", null, "額外生命 % 跟裝備、羈絆的 % 最大生命加在一起算；額外雙抗 % 是把本身、裝備、羈絆和額外雙抗加起來再乘。"),
          h("li", null, "蒙多最大生命到 3000 就進活力充沛（最大生命 +25%）；% 最大生命的裝備加在一起算。蒙多技能打人的傷害、經紀人聚光燈沒算。"),
          h("li", null, "銳兒算了節奏大師（掉到 50% 騎乘、1.5 秒回滿、魔力上限 -45、之後技能不給盾）；希瓦娜算了龍形態；蓋倫算了合成波；亞歷斯塔的治療照已損失生命最多 +100%；悟空分身偷雙抗推定每次 +15；札克蓄力、瑟雷西汲取有 15% 續戰力，瑟雷西推定吸到 3 隻；約瑞科回血推定 3 秒內回完。"),
          h("li", null, "1～3 費：伊莉絲、斯溫第一次施放加最大生命、之後回血；雷尼克頓每次施放都加最大生命；凱能每下傷害 -（7＋魔攻那段）；歐拉夫普攻回血、死了回滿後每秒掉 22%；賽特額外生命 +30%；泰貝爾掉到 30% 暴怒加生命（攻速推定平均 +100%）；艾克 35% 傷害在 4 秒內倒轉、施放時一次回完。"),
          h("li", null, "沒算的：心鋼、伊羅旖白金、K/DA 3 星加成、古典樂迷倒、控場和輸出。重裝戰士照已損失生命算續戰力，古風照 9 等算，編舞者護盾算到被打破為止。"),
          h("li", null, "只比耐打程度。差 1 秒以內就看陣容需要哪一隻。"))));
    };
    v.append(
      h("p", { class: "ed-back" }, h("a", { href: "#tierlist" }, "← 回 T 度表")),
      h("h2", null, "坦度計算器"),
      h("p", { class: "tool-lead" }, "坦裝要給誰？選兩隻坦，算同一套坦裝誰撐比較久。選到蒙多會多算疊幾層才值得換。"),
      mini, h("div", { class: "md-lay" }, body, h("aside", { class: "md-out" }, out)), tables);
    draw();
  }
  /* 裝備加成引擎：一隻棋子＋最多三件裝，對固定目標打 T 秒，同時照角色承受火力。
     數字全部來自 lab-data.json（遊戲資料檔），技能打法在 specs.json。瀏覽器和 node 共用。 */
  const CKLab = (() => {
    const ROLE = (r) => /Tank/.test(r) ? "tank" : /Fighter|Assassin/.test(r) ? "fighter" : "back";
    const ATKMANA = (r) => /Tank/.test(r) ? 5 : /Caster/.test(r) ? 7 : /Specialist/.test(r) ? 0 : 10;
    const FIGHTER_AS = [0, 0.05, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3];
    // 各階段的預設場面：目標血量／雙抗、火力（每秒、還沒算雙抗）。校正來源：逐回合實戰（見 calib）
    const STAGE = {
      3: { hp: 1700, res: 50, tank: 360, fighter: 200, back: 0 },
      4: { hp: 2800, res: 70, tank: 560, fighter: 320, back: 0 },
      5: { hp: 3800, res: 85, tank: 800, fighter: 460, back: 0 },
      6: { hp: 4600, res: 95, tank: 1030, fighter: 590, back: 0 },
    };
    function sim(D, key, star, items, env) {
      const U = D.units[key], S = U.sp, s = star - 1, st = STAGE[env.stage || 4], T = env.T || 30, role = ROLE(U.role);
      const I = items.map((k) => D.items[k] ? { k, v: D.items[k] } : null).filter(Boolean);
      const cnt = (k) => { let n = 0; for (const x of I) if (x.k === k) n++; return n; };
      const V = (k, r) => D.items[k][r];
      // ── 基本能力 ──
      let ad = env.ad || 0, ap = env.ap || 0, asB = env.as || 0, cc = 0.25 + (env.cc || 0), cd = 1.4 + (env.cd || 0), amp = env.amp || 0, vamp = (S.vamp || 0) + (env.vamp || 0), reg = (/Caster/.test(U.role) ? 2 : 0) + (S.regen || 0) + (env.reg || 0), sm = 0;
      let hpF = env.hp || 0, hpP = env.hpPct || 0, ar = U.ar + (env.res || 0), mr = U.mr + (env.res || 0), prec = env.prec || 0;
      if (/Fighter/.test(U.role)) asB += FIGHTER_AS[env.stage || 4];
      const f = {};
      for (const { k, v } of I) {
        f[k] = (f[k] || 0) + 1;
        switch (k) {
          case "AdaptiveHelm": mr += v.MagicResistBase; reg += v.ManaRegenBase; if (role === "back") { ad += v.ADForOthers; ap += v.ADForOthers; } else { ar += v.ArmorForTanksAndFighters; mr += v.ArmorForTanksAndFighters; } break;
          case "ArchangelsStaff": ap += v.Base_AP; reg += v.Base_ManaPerSecond; break;
          case "Bloodthirster": ad += v.BaseAD; ap += v.BaseAP; mr += v.BaseMagicResist; vamp += v.BaseOmnivamp; break;
          case "BlueBuff": ad += v.Base_AD; ap += v.Base_AP; reg += v.ManaRegen; sm += v.StartingMana; break;
          case "BrambleVest": ar += v.ArmorBase; hpP += v.MaxHealthMultiplier - 1; break;
          case "Crownguard": hpF += v.Health; ap += v.AbilityPower; ar += v.Armor; break;
          case "Deathblade": ad += v.AttackDamage; break;
          case "DragonsClaw": mr += v.MagicResist; hpP += v.MaxHealthMultiplier - 1; break;
          case "EdgeOfNight": ad += v.AttackDamage; ap += v.AbilityPower; ar += v.Armor; asB += v.AttackSpeed - 1; break;
          case "Evenshroud": mr += v.MagicResist; hpF += v.HealthMax; break;
          case "GargoyleStoneplate": hpF += v.HealthMax; { const n = role === "tank" ? 4 : role === "fighter" ? 1.5 : 0; ar += v.Armor + n * v.ArmorPerTargetingEnemy; mr += v.MagicResist + n * v.MRPerTargetingEnemy; } break;
          case "GiantSlayer": ad += v.AttackDamage; ap += v.AbilityPower; asB += v.AttackSpeed - 1; amp += v.OutgoingDamageMultiplier + v.AmpRatioAgainstTanks * (env.tankShare ?? 0.6); break;
          case "GuinsoosRageblade": ap += v.BaseAP; asB += v.BaseAS - 1; break;
          case "HandOfJustice": cc += v.CritChanceBase; reg += v.ManaRegenBase; break;
          case "HextechGunblade": ad += v.BaseAD; ap += v.BaseAP; vamp += v.BaseOmnivamp; reg += v.BaseManaRegen; break;
          case "InfinityEdge": ad += v.AttackDamage; cc += v.CriticalStrikeChance; prec++; break;
          case "JeweledGauntlet": ap += v.Base_AP; cc += v.Base_CritChance; prec++; break;
          case "IonicSpark": hpF += v.Base_Health; ap += v.Base_AP; mr += v.Base_MR; break;
          case "KrakensFury": ad += v.Base_AD; mr += v.Base_MR; asB += v.Base_AS - 1; break;
          case "LastWhisper": ad += v.AttackDamage; asB += v.AttackSpeed - 1; cc += v.CritChance; break;
          case "Morellonomicon": hpF += v.BaseHealth; ap += v.BaseAP; reg += v.BaseManaRegen; break;
          case "NashorsTooth": hpF += v.HealthBase; ap += v.AbilityPowerBase; asB += v.AttackSpeedBase - 1; cc += v.CritChance; break;
          case "ProtectorsVow": ar += v.Armor; mr += v.MR; reg += v.ManaRegen; sm += v.StartingMana; break;
          case "Quicksilver": mr += v.Base_MagicResist; asB += v.Base_AttackSpeed - 1; cc += v.Base_CritChance; break;
          case "RabadonsDeathcap": ap += v.AbilityPower; break;
          case "RedBuff": asB += v.Base_AttackSpeed - 1; amp += v.Base_DamageAmp; break;
          case "SpearOfShojin": ad += v.AttackDamage; ap += v.AbilityPower; reg += v.ManaPerSecond; break;
          case "SpiritVisage": hpF += v.BaseHealth; reg += v.BaseManaRegen; break;
          case "SteadfastHeart": hpF += 300; ar += v.Base_Armor; cc += v.Base_CritChance; break;
          case "SteraksGage": hpF += v.BaseHealth; ad += v.BaseAD; break;
          case "StrikersFlail": hpF += v.Base_Health; asB += v.Base_AttackSpeed - 1; cc += v.Base_CritChance; amp += v.Base_DamageAmp; break;
          case "SunfireCape": hpF += v.MaxHealth; ar += v.Armor; hpP += v.MaxHealthMultiplier - 1; break;
          case "TitansResolve": ar += v.Base_Armor; asB += v.Base_AttackSpeed - 1; break;
          case "VoidStaff": ap += v.Base_AP; asB += v.Base_AttackSpeed - 1; reg += v.Base_ManaPerSecond; break;
          case "WarmogsArmor": hpF += v.Base_Health; hpP += v.HealthMaxMultiplier - 1; break;
          default: break;
        }
      }
      const adMul = f.Deathblade ? 1 + (V("Deathblade", "ADMultiplier") - 1) * f.Deathblade : 1, apMul = f.RabadonsDeathcap ? 1 + (V("RabadonsDeathcap", "APMultiplier") - 1) * f.RabadonsDeathcap : 1;
      const manaMul = f.AdaptiveHelm ? 1 + V("AdaptiveHelm", "ManaMultiplierFromAllSources") * f.AdaptiveHelm : 1;
      if (prec > 1) cd += 0.1 * (prec - 1);
      if (cc > 1) { cd += (cc - 1) * 0.5; cc = 1; }
      const critA = 1 + cc * (cd - 1), critS = prec ? critA : 1;
      // ── 目標 ──
      const sunder = 1 - 0.3 * (f.LastWhisper || (f.Evenshroud && U.rg <= 2) ? 1 : env.sunder ?? 0.5), shred = 1 - 0.3 * (f.VoidStaff || (f.IonicSpark && U.rg <= 2) ? 1 : env.shred ?? 0.5);
      const tAr = (env.tres ?? st.res) * sunder * (1 - (S.arIgn || 0)), tMr = (env.tres ?? st.res) * shred * (1 - (S.mrIgn || 0));
      const arA = (env.tres ?? st.res) * sunder;
      const mP = 100 / (100 + tAr), mPA = 100 / (100 + arA), mM = 100 / (100 + tMr), tHp = env.thp || st.hp;
      let S_cut = 1;
        // ── 血量 ──
      let casted = false, inCast = false, castHp = 0, extraHp = 0, titanOn = false;
      const maxOf = () => { let r = (U.hp[s] + hpF + extraHp) * (1 + hpP + (casted ? env.hpCast || 0 : 0) + (titanOn ? V("TitansResolve", "MaxHPFullStacks") - 1 : 0)); if (S.hpAmp) r = U.hp[s] + (r - U.hp[s]) * (1 + S.hpAmp); if (S.sp === "mundo" && r >= 3000) r *= s >= 2 ? 4 : 1.25; return r + castHp; };
      let max = maxOf(), hp = max; if (env.cut) S_cut = 1 - env.cut;
      const grow = () => { const a = max; max = maxOf(); hp += max - a; };
      // ── 狀態 ──
      const dt = 0.1, crown = f.Crownguard ? 1 + V("Crownguard", "HealingShieldingMultiplier") : 1, healMul = crown * (env.wound === false ? 1 : 0.67);
      let mana = U.mana[0] + sm, manaMax = U.mana[1] * S_cut, lock = 0, casts = 0, atkN = 0, atkT = 0, t = 0, titan = 0, krk = 0, aa = 0, secs = 0, flN = 0, stAs = 0, dAmp = 0, buffEnd = 0, bhEnd = 0, castDrEnd = 0, castDr = 0, untar = 0, flail = 0, fox = 6, flow = false, violin = 0, combos = 0, chak = env.hs && U.k === "Aphelios" ? 5 : 0, perma = false, ball = 0, nails = 0, human = true, beat = 0, smT = 0, mounted = false, dragon = false, raged = 0, revive = false, ampS = 0;
      let shields = [], hots = [], dP = 0, dM = 0, dT = 0, eaten = 0, healed = 0, shAbs = 0; const once = {}, tl = [];
      const back = role === "back", inc = (env.dps ?? st[role]) * (back ? 0 : 1) * (role === "fighter" ? U.inA || 1 : 1), hitsPS = role === "tank" ? 4 : 2;
      const isAd = /Attack/.test(U.role), fanN = () => env.fan ? t * env.fan[0] : 0, fanG = () => env.fan && env.fan[1] ? 0.25 * fanN() : 0, spot = () => env.spot ? env.spot * (1 + Math.floor(t / 5)) : 0;
        const curAd = () => (1 + (ad + (env.goth ? 0.08 * Math.min(6, 1 + t / 3) : 0) + spot() + (isAd ? fanG() : 0) + (S.sp === "jhin" ? 0.8 * curAs() : 0) + (f.TitansResolve ? titan * 0.02 * f.TitansResolve : 0) + (f.KrakensFury ? krk * V("KrakensFury", "ADCounter") / 100 : 0) + (f.HandOfJustice ? V("HandOfJustice", "ADBase") * (hp > 0.5 * max ? 2 : 1) * f.HandOfJustice : 0)) * adMul);
      const curAp = () => (1 + (ap + spot() + (isAd ? 0 : fanG()) + (f.TitansResolve ? titan * 0.02 * f.TitansResolve : 0) + (f.ArchangelsStaff ? aa * V("ArchangelsStaff", "APStack") / 100 : 0) + (f.HandOfJustice ? V("HandOfJustice", "APBase") * (hp > 0.5 * max ? 2 : 1) * f.HandOfJustice : 0)) * apMul);
      const curAs = () => { let b = asB + stAs + (env.fan ? 0.07 * fanN() : 0) + (env.swf ? env.swf * Math.min(5, Math.floor(t / 2)) : 0) + (env.sly ? env.sly[0] * (1 + Math.max(0, 1 - hp / max)) : 0) + (env.kAs ? env.kAs * (1 - (t % 8) / 8) * (t < 16 ? 1 : 0) : 0); if (f.GuinsoosRageblade) b += secs * V("GuinsoosRageblade", "ASCounter") / 100 * f.GuinsoosRageblade; if (f.Quicksilver) b += Math.min(18, secs) * 0.03 * f.Quicksilver; if (f.KrakensFury && krk >= 15) b += V("KrakensFury", "Bonus_AS") * f.KrakensFury;
        if (buffEnd > t) b += S.buff[1]; if (S.asStack) b += S.asStack * casts; if (revive) b += 1; if (dragon) b += s >= 2 ? 2.5 : 1.5; if (raged) b += 2 * Math.max(0, 1 - (t - raged) / 6); return b; };
      const vOf = (c, a, p) => { const o = U.calc[c] && U.calc[c][s]; if (!o) return 0; return (o.ad || 0) * a + (o.ap || 0) * p + (o.hp || 0) * max + (o.ar || 0) * ar + (o.mr || 0) * mr + (o.k || 0); };
      const heal = (v) => { const b = hp; hp = Math.min(max, hp + v * healMul); healed += hp - b; };
      const deal = (raw, type, crit) => { if (raw <= 0) return 0; const A = 1 + amp + dAmp + ampS + (env.ampUp ? env.ampUp * t : 0) + (f.StrikersFlail ? flail * 0.05 : 0); let x = raw * crit * A * (type === "P" ? mP : type === "A" ? mPA : type === "M" ? mM : 1); if (S.nail) x *= 1 + S.nail * nails; if (S.vuln && casts) x *= 1 + S.vuln; if (env.bnc && type !== "T") x *= 1 + env.bnc; if (inCast && env.cast) x *= 1 + env.cast; if (env.tru) dT += x * env.tru; if (env.hs && U.k === "Kayn" && hp <= 0.7 * max) dM += 0.35 * x;
        if (type === "M") dM += x; else if (type === "T") dT += x; else dP += x; const vp = vamp + (env.sly ? env.sly[1] * (1 + Math.max(0, 1 - hp / max)) : 0) + (f.HandOfJustice ? 0.12 * (hp > 0.5 * max ? 1 : 2) : 0) + (once.bt ? 0.15 : 0) + (perma ? S.permaVamp || 0 : 0); if (vp && !back) heal(x * vp); return x; };
      const terms = (L, mul) => { let x = 0; const a = curAd(), p = curAp(); for (const [c, n] of L) x += deal(vOf(c, a, p) * n * (mul || 1), c[0] === "P" ? "P" : "M", critS); return x; };
      const addSh = (v, dur, decay) => { shields.push({ v: v * crown, v0: v * crown, a: t, e: t + dur, decay }); };
      const calcN = (spec, p) => { const [c, n] = spec.split("*"); return vOf(c, curAd(), p) * (n ? +n : 1); };
      if (f.Crownguard) addSh(V("Crownguard", "MaxHealthShieldPercent") / 100 * max, 8);
        if (env.sh0) addSh(env.sh0, 15); if (env.kSh) addSh(env.kSh * max, 8);
      const proc = (k, fr) => !once[k] && hp <= fr * max && (once[k] = true);
      const burn = (f.RedBuff || f.Morellonomicon || (f.SunfireCape && role !== "back")) ? (1 - (env.burn ?? 0.15)) * (f.SunfireCape && !f.RedBuff && !f.Morellonomicon ? 2.5 : 1.8) : 0;
      const jhinAs = () => 0.84 * (s >= 2 ? 1.04 / 0.84 : 1);
      function cast() {
        casts++; inCast = true; if (!casted) { casted = true; if (env.hpCast) grow(); } const p = curAp(), a = curAd();
        if (S.sp === "ahri") { if (flow) terms([["M2", 1]]); terms([["M1", fox]]); flow = true; fox = Math.min(14, 6 + 2 * casts); }
        if (S.sp === "nidalee") { if (human) { deal(vOf("M1", a, p), "M", critS); deal(vOf("M3", a, p) * 3.6, "M", critS); heal(vOf("H1", a, p)); } else deal(vOf("M2", a, p) * (4 + 0.4 * 6), "M", critS); human = !human; }
        if (S.sp === "jinx") terms([["P1", 16 + curAs() / 0.35]]);
        if (S.sp === "yone") { const A = a >= p; terms([[A ? "P1" : "M1", 10], [A ? "P2" : "M2", 1]]); }
        if (S.sp === "rell") { if (!mounted) { addSh(vOf("S1", a, p), 4); lock = t + 4; deal(vOf("M1", a, p) * 3 * 4 * 0.6, "M", critS); } else { deal(vOf("M3", a, p) + vOf("M2", a, p), "M", critS); } }
        if (S.sp === "mundo") { const tot = (s >= 2 ? 1 : 0.12) * max + [450, 550, 3000][s]; heal(0.4 * tot / 1); hots.push({ v: 0.6 * tot / 5, e: t + 5 }); lock = t + 5; deal(5 * 2.5 * ([12, 16, 50][s] * p + 0.01 * max), "M", critS); }
        if (S.everyRepl && casts % S.everyRepl[0] === 0) terms(S.everyRepl[1]); else if (S.cast) { const x = terms(S.cast); if (S.healDmg) heal(x * S.healDmg); }
        if (S.every && casts % S.every[0] === 0) { terms(S.every[1]); if (S.ampPer2) ampS += S.ampPer2; }
        if (S.from2 && casts >= 2) terms(S.from2);
        if (env.ed && U.k === "Jax") terms([["M1", 0.7]]);
          if (env.ed && U.k === "Vi") { const x = terms([["P1", 1]]); heal(0.15 * x * 6); }
          if (env.hs && U.k === "Yone") terms([[a >= p ? "P2" : "M2", 2]], 1.12);
          if (env.hs && U.k === "Ezreal") terms([["P1", 0.25], ["P2", 0.3]]);
          if (env.hs && U.k === "Alune") deal(5 * [35, 52, 72][s] * p, "M", critS);
          if (S.nail) nails = Math.min(6, nails + 1.5);
        if (S.stackDmg) ball += S.stackDmg;
        if (S.flurry) flN += S.flurry.n;
        if (S.buff) buffEnd = t + S.buff[0];
        if (S.buffHit) bhEnd = t + S.buffHit[0];
        if (S.perma) perma = true;
        if (S.castHp || (S.castHpOnce && casts === 1)) { castHp += calcN(S.castHp || S.castHpOnce, p); grow(); }
        if (S.shield) { addSh(calcN(S.shield[0], p), S.shield[1]); if (role === "tank") lock = t + S.shield[1]; }
        if (S.heal && !(S.heal[3] && casts === 1)) { let v = calcN(S.heal[0], p); if (S.heal[2]) v *= 1 + Math.max(0, 1 - hp / max); if (S.heal[1]) { hots.push({ v: v / S.heal[1], e: t + S.heal[1] }); lock = Math.max(lock, t + Math.min(S.heal[1], 5)); } else heal(v); }
        if (S.rewind) { for (const x of hots) if (x.rw && x.e > t) { heal(x.v * (x.e - t)); x.e = 0; } }
        if (S.drain) { const v = calcN(S.drain[0], p); hots.push({ v: v / S.drain[1], e: t + S.drain[1] }); }
        if (S.castDr) { castDr = S.castDr[0] === "d" ? [0.15, 0.15, 0.5][s] : S.castDr[0]; castDrEnd = t + S.castDr[1]; }
        if (S.stealRes) { ar += S.stealRes; mr += S.stealRes; }
        lock = Math.max(lock, t + (back || role === "fighter" ? 0.7 : 0.5)); inCast = false;
      }
      function attack() {
        atkN++; const a = curAd(), p = curAp(); let base = U.ad[s] * a, repl = null;
        if (S.sp === "jhin") { violin = atkN % 4 === 0 ? 4 : atkN % 4; const n = combos >= 3 ? 4 : violin; if (atkN % 4 === 0) { deal(vOf("P2", a, p), "P", critA); combos++; } else deal(base, "A", critA); deal(vOf("P1", a, p) * n * (combos >= 3 ? 1.4 : 1), "P", critS); }
        else {
          if (S.sp === "yone") { const A = a >= p; deal(vOf(A ? "P3" : "M3", a, p), "A", critA); repl = 1; }
          if (flN > 0 && S.flurry) { flN--; let x = 0; for (const [c, n] of S.flurry.repl) x += deal(vOf(c, a, p) * n, c[0] === "P" ? "P" : "M", critA); if (S.flurry.pctTrue) deal(S.flurry.pctTrue[s] * tHp, "T", 1); repl = 1; }
          else if (perma) { terms(S.perma.repl); repl = 1; }
          if (!repl) deal(base, "A", critA); if (env.hs && U.k === "KSante") deal([0.5, 0.75, 1.2][s] * (ar + mr), "P", 1);
          if (S.onhit) terms(S.onhit);
          if (S.onhitPerCast) terms(S.onhitPerCast, casts);
          if (S.buffHit && bhEnd > t) terms(S.buffHit[1]);
          if (S.nth && atkN % S.nth.n === 0) { terms(S.nth.add); if (S.nth.asAp) stAs += S.nth.asAp * p; }
          if (S.sp === "aphelios") { if (atkN % 4 === 0 && chak < 15) chak++; deal(vOf("P3", a, p) * chak, "P", critS); }
          if (S.sp === "mundo" && max >= 3000) deal([50, 75, 1000][s] + 0.03 * max, "M", critS);
          if (S.sp === "smeech") beat += 2.5;
          if (dragon && atkN % 3 === 0) terms([["M1", 2]]);
          if (S.atkHeal && !revive) heal(vOf(S.atkHeal, a, p));
        }
        if (lock <= t && !(U.k === "TwistedFate" && flN > 0)) mana += (ATKMANA(U.role) + (f.SpearOfShojin ? 5 * f.SpearOfShojin : 0) + (f.NashorsTooth ? 2 * (1 + cc) * f.NashorsTooth : 0)) * manaMul;
        if (f.TitansResolve && titan < 25) titan++;
        if (f.KrakensFury && krk < 15) krk++;
        if (f.StrikersFlail) flail = Math.min(4, flail + cc * (prec ? 1.6 : 1));
      }
      let dead = 0, nextSec = 1, hitAcc = 0;
      while (t < T - 1e-9) {
        t += dt;
        if (t >= nextSec) { nextSec++; secs++; if (secs % 5 === 0) aa++; if (env.kSh && secs === 8) addSh(env.kSh * max, 8); if (env.rg3 && secs % 3 === 0) heal(env.rg3 * max); if (env.rg1) heal(env.rg1 * max); if (env.rb) heal(env.rb); if (env.hs && U.k === "Sett" && secs % 4 === 0) heal(0.04 * max * (2 - hp / max)); if (env.fan && secs % 4 === 0) heal(0.02 * max * 4 * env.fan[0]); if (f.StrikersFlail) flail = Math.max(0, flail - 0.35);
          if (S.aura) terms(S.aura, 1 + ball); if (S.auraAfter && casts) terms(S.auraAfter, 1 + 0.25 * (casts - 1)); if (S.after && casts >= S.after[0]) terms(S.after[1]);
          if (burn) deal(0.01 * tHp * burn / (1 + amp + dAmp + ampS), "T", 1);
          if (f.DragonsClaw && secs % 2 === 0) heal(V("DragonsClaw", "PercentHealthHeal") * max * f.DragonsClaw);
          tl.push(dP + dM + dT); }
        if (S.sp === "smeech") { smT += dt; if (smT >= 4) { smT -= 4; const a = curAd(), p = curAp(); addSh(vOf("S1", a, p), 3); deal(vOf("P1", a, p) * 2, "P", critS); deal((vOf("P3", a, p) + vOf("P2", a, p) * beat) * 4, "P", critS); beat = 0; } }
        // 攻擊
        const as = S.sp === "jhin" ? jhinAs() : Math.min(5, U.as * (1 + curAs() + (flN > 0 && S.flurry ? S.flurry.as[0] + S.flurry.as[1] * curAp() : 0)));
        if (lock - t < 0.01 || role === "tank") atkT += dt * as;
        while (atkT >= 1) { atkT -= 1; attack(); }
        if (lock <= t) mana += reg * manaMul * dt;
        if (manaMax > 0 && S.sp !== "jhin" && S.sp !== "smeech" && !S.nth?.asAp && mana >= manaMax && lock <= t) { mana -= manaMax; if (role === "tank") mana = 0; cast(); }
        if (back || !inc) continue;
        // 承受
        for (const x of hots) if (x.e > t) heal(x.v * dt); if (hots.length > 60) hots = hots.filter((x) => x.e > t);
        if (f.SpiritVisage) heal(V("SpiritVisage", "MissingHealthRegen") / 100 * (max - hp) * dt * f.SpiritVisage);
        if (revive) { hp -= 0.22 * max * dt; }
        hitAcc += dt * hitsPS;
        while (hitAcc >= 1 && hp > 0) {
          hitAcc -= 1; const raw = inc / hitsPS * (1 + Math.max(0, t - 30) * 0.05); eaten += untar > t ? 0 : raw * (env.mist && t <= 12 ? env.mist : 1); if (untar > t) continue;
          const ev = f.Evenshroud && t <= 15 ? 15 : 0, ph = env.phys ?? 0.5;
          const raw_ = raw * (env.mist && t <= 12 ? env.mist : 1); let x = raw_ * ph * (f.BrambleVest ? 0.97 : 1) * 100 / (100 + ar + ev) + raw_ * (1 - ph) * 100 / (100 + mr + ev);
          if (S.flatDr) x = Math.max(0.1 * x, x - vOf(S.flatDr, 1, curAp()));
          if (f.SpiritVisage) x *= V("SpiritVisage", "IncomingDmgMod"); if (f.SteadfastHeart) x *= hp > 0.5 * max ? 0.85 : 0.95;
          if (castDrEnd > t) x *= 1 - castDr; if (S.openDr && t < S.openDr[1]) x *= 1 - S.openDr[0]; if (env.dr) x *= 1 - env.dr; if (env.jug) x *= 1 - env.jug[0] - (env.jug[1] - env.jug[0]) * Math.max(0, 1 - hp / max);
          if (lock <= t && role === "tank") mana += (0.01 * raw + 0.03 * x) * manaMul;
          if (f.TitansResolve && titan < 25) titan++;
          for (const q of shields) { if (q.e <= t) continue; if (q.decay) q.v = Math.min(q.v, q.v0 * (q.e - t) / (q.e - q.a)); const y = Math.min(Math.max(0, q.v), x); q.v -= y; x -= y; shAbs += y; if (x <= 0) break; }
          hp -= x; if (S.rewind) hots.push({ v: S.rewind * x / 4, e: t + 4, rw: true });
          if (hp > 0) {
            if (S.dragonD || S.dragon) if (!dragon && hp <= (s >= 2 ? 0.95 : 0.7) * max) { dragon = true; castHp += [250, 450, 2000][s]; grow(); manaMax = 90 * S_cut; }
            if (S.rage && !raged && hp <= 0.3 * max) { raged = t; ad += 1; castHp += [300, 500, 800][s]; grow(); }
            if (S.sp === "rell" && !mounted && hp <= 0.5 * max) { mounted = true; manaMax = 55 * S_cut; hots.push({ v: (max - hp) / 1.5 / healMul, e: t + 1.5 }); }
            if (env.syn && !once.syn && hp <= 0.35 * max) { once.syn = true; addSh(0.4 * (healed + shAbs), 4); }
              if (f.Bloodthirster && proc("bt", V("Bloodthirster", "ThresholdMaxHealthRatio"))) addSh(V("Bloodthirster", "ShieldMaxHealthRatio") * max, 30);
            if (f.ProtectorsVow && proc("vow", 0.4)) { addSh(0.2 * max, 4); mana += 15 * manaMul; }
            if (f.SteraksGage && proc("ster", V("SteraksGage", "MaxHealthProcThreshold"))) addSh(V("SteraksGage", "ShieldMaxHealthRatio") * max * f.SteraksGage, 4, true);
            if (f.EdgeOfNight && proc("eon", 0.4)) { untar = t + 1; heal(0.15 * (max - hp)); }
          }
        }
        if (f.TitansResolve && titan >= 25 && !titanOn) { titanOn = true; grow(); }
        if (shields.length > 12) shields = shields.filter((x) => x.e > t && x.v > 0);
        if (hp <= 0) { if (S.revive && !revive) { revive = true; hp = max; } else { dead = t; break; } }
      }
      const tot = dP + dM + dT; while (tl.length < T) tl.push(tot);
      return { dmg: tot, p: dP, m: dM, tr: dT, tl, life: dead || T, dead: !!dead, eaten, casts, max, healed, shAbs, titan };
    }
    // 坦：能吃多少傷害；鬥士：打到死為止的傷害；後排：T 秒傷害
    const ALL = ["Deathblade", "GiantSlayer", "HextechGunblade", "SpearOfShojin", "InfinityEdge", "GuinsoosRageblade", "VoidStaff", "KrakensFury", "NashorsTooth", "LastWhisper", "ArchangelsStaff", "JeweledGauntlet", "BlueBuff", "RabadonsDeathcap", "Bloodthirster", "RedBuff", "HandOfJustice", "StrikersFlail", "Quicksilver", "EdgeOfNight", "SteraksGage", "TitansResolve", "Morellonomicon", "AdaptiveHelm", "Crownguard", "IonicSpark", "SpiritVisage", "GargoyleStoneplate", "SteadfastHeart", "WarmogsArmor", "SunfireCape", "ProtectorsVow", "BrambleVest", "DragonsClaw", "Evenshroud"];
    // 打架長短：把「剛好多放一次技能」的跳動抹平，取一段時間的平均
    const LEN = { short: [8, 13], mid: [13, 21], long: [22, 30] };
    function rate(D, key, star, items, env, len) {
      const r = ROLE(D.units[key].role), [a, b] = LEN[len || "mid"];
      if (r === "tank") { let e = 0, L = 0, dm = 0; const ds = [0.8, 1, 1.25].map((q) => q * ({ short: 1.6, mid: 1, long: 0.6 }[len] || 1)); for (const d of ds) { const x = sim(D, key, star, items, { ...env, T: 90, dps: (env.dps ?? STAGE[env.stage || 4].tank) * d }); e += x.eaten; L += x.life; dm += x.dmg; } return { v: e / ds.length, life: L / ds.length, dmg: dm / ds.length }; }
      if (r === "fighter") { let v = 0, L = 0, tl = null; const ds = [0.7, 1, 1.4]; for (const d of ds) { const x = sim(D, key, star, items, { ...env, T: 30, dps: (env.dps ?? STAGE[env.stage || 4].fighter) * d }); let q = 0; for (let i = a; i <= b; i++) q += x.tl[i - 1]; const m = q / (b - a + 1); v += Math.pow(Math.max(1, m), 0.65) * Math.pow(Math.max(1, x.eaten), 0.35); L += x.life; tl = tl ? tl.map((y, i) => y + x.tl[i]) : x.tl.slice(); } return { v: v / 3, life: L / 3, tl: tl.map((y) => y / 3) }; }
      const x = sim(D, key, star, items, { ...env, T: 30 }); let q = 0; for (let i = a; i <= b; i++) q += x.tl[i - 1]; return { v: q / (b - a + 1), life: 30, tl: x.tl, x };
    }
    const api = { sim, rate, ROLE, STAGE, ALL, LEN };
    return api;
  })();

  /* 羈絆 → 加成（站主 2026-12-24「你這個是不是沒加羈絆去算的啊，這樣不準吧」）
     st＝{羈絆代碼: 開到幾}；自己有的吃自己那份，隊友開的只吃全隊那份。數字照小百科（19.2B）。 */
  const CKTr = (() => {
    const at = (tb, n) => { let r = null; for (const k of Object.keys(tb).map(Number).sort((a, b) => a - b)) if (n >= k) r = tb[k]; return r; };
    const IB = { 2: [10, 0, 1], 3: [16, 6, 1], 4: [18, 8, 1.5] }, IBH = [0, 1.8, 3.6, 5.2, 6.8, 8.4, 10, 11.6, 13.2, 14.6, 16];
    // own＝身上有這個羈絆；U＝棋子；c＝{lv 等級, jz 盤上開了幾個羈絆, star}
    const T = {
      IonicSpark: (e, n, own, U, c) => { if (!own) return; e.hp += at({ 3: 100, 5: 225, 7: 400 }, n); e.fan = [1 / 16, n >= 5]; },
      KDA: (e, n, own) => { if (!own) return; const m = n >= 10 ? 1.25 : 1; e.cut += 0.08 * m; if (n >= 5) e.kSh += 0.12 * m; if (n >= 7) e.kAs += 0.45 * m; },
      BeachPop: (e, n, own) => { e.rg3 += 0.02; if (own) { e.as += n >= 5 ? 0.4 : 0.25; e.reg += (n >= 5 ? 8 : 5) / 3; } },
      Classical: (e, n, own) => { if (!own) return; e.amp += at({ 2: 0.08, 4: 0.2, 6: 0.38 }, n); e.ampUp += 0.005; },
      Heartsteel: (e, n, own, U, c) => { const m = n >= 7 && own ? 2.4 : 1, w = (k) => (c.on ? (c.on.includes(k) ? m : 0) : Math.min(1, n / 7) * m);
        e.hp += 75 * w("Sett"); e.ad += 0.07 * w("Kayn"); e.cc += 0.1 * w("Ezreal"); e.res += 8 * w("KSante"); e.ap += 0.07 * w("Alune"); e.vamp += 0.05 * w("Yone"); e.as += 0.06 * w("Aphelios"); if (own && n >= 3) e.hs = 1; if (own && n >= 3 && U.k === "KSante") e.res += 25; },
      Pentakill: (e, n, own) => { if (own) { const v = at({ 3: 0.15, 5: 0.35, 7: 0.4 }, n); e.ad += v; e.ap += v; } },
      TrueDamage: (e, n, own) => { if (own) e.tru += at({ 3: 0.18, 5: 0.3 }, n); },
      Hyperpop: (e, n, own) => { if (own) { e.hp += at({ 2: 100, 3: 150, 4: 200, 5: 350 }, n); e.as += at({ 2: 0.1, 3: 0.15, 4: 0.2, 5: 0.33 }, n); } },
      ILLBEATS: (e, n, own, U, c) => { if (c.ib) { const q = own ? 1 : 0.5; e.ad += c.ib.ad * q; e.ap += c.ib.ap * q; e.hpPct += c.ib.hp * q; return; } const x = at(IB, n), k = x[2] * (own ? 1 : 0.5) / 100; if (/Attack/.test(U.role)) e.ad += 28 * k; else e.ap += 26 * k; e.hpPct += IBH[x[1]] * k; },
      GuFeng: (e, n, own, U, c) => { if (own) { e.ad += 0.02 * c.lv; e.ap += 0.02 * c.lv; e.res += 2 * c.lv; if (n >= 3) e.hpPct += 0.02 * c.lv; } },
      Jazz: (e, n, own, U, c) => { const v = (n >= 3 ? 0.015 : 0.01) * (n >= 4 && own ? 1.5 : 1) * c.jz; e.hpPct += v; e.amp += v; },
      Frontman: (e, n, own) => { e.hp += 100; if (own) { const v = at({ 2: [0.15, 0.25], 4: [0.22, 0.4], 6: [0.35, 0.6] }, n); e.hpPct += v[0]; e.hpCast += v[1] - v[0]; } },
      Juggernaut: (e, n, own) => { if (own) e.jug = at({ 2: [0.18, 0.25], 4: [0.28, 0.35], 6: [0.35, 0.48] }, n); },
      Slayer: (e, n, own) => { if (own) e.sly = at({ 2: [0.2, 0.08], 4: [0.35, 0.1], 6: [0.55, 0.12] }, n); },
      Swiftstriker: (e, n, own) => { e.as += 0.1; if (own) e.swf += at({ 2: 0.05, 3: 0.08, 4: 0.15, 5: 0.22 }, n); },
      Choreographer: (e, n, own, U) => { const v = at({ 2: [150, 0.06], 3: [225, 0.09], 4: [375, 0.13], 5: [550, 0.18] }, n), m = own ? 2 : 1; if (U.rg <= 2) e.sh0 += v[0] * m; else e.amp += v[1] * m; },
      Bodyguard: (e, n, own) => { e.res += own ? at({ 2: 22, 4: 55, 6: 105 }, n) : 15; },
      Arcanist: (e, n, own) => { e.ap += at(own ? { 2: 0.25, 4: 0.5, 6: 0.8 } : { 2: 0.12, 4: 0.18, 6: 0.35 }, n); },
      Encore: (e, n, own) => { if (own) e.cast += n >= 4 ? 0.5 : 0.25; },
      Prodigy: (e, n, own) => { e.reg += own ? at({ 2: 2, 3: 3, 4: 5, 5: 6 }, n) : 1; },
      Renegade: (e, n, own) => { if (own) { e.prec = 1; const v = at({ 2: [0.15, 0.12], 3: [0.2, 0.16], 4: [0.25, 0.2], 5: [0.35, 0.22] }, n); e.cc += v[0]; e.cd += v[1]; if (n >= 5) e.dr = 1 - (1 - e.dr) * 0.9; } },
      Collab: (e, n, own) => { if (own) { const v = n >= 5 ? 0.22 : 0.12; e.ad += v; e.ap += v; } },
      Trickshot: (e, n, own) => { if (own) e.bnc += at({ 2: 0.22, 3: 0.3, 4: 0.39 }, n); },
      Hitmaker: (e, n, own) => { if (own) e.ad += n >= 4 ? 0.45 : 0.2; },
      Manager: (e, n, own) => { if (own) { e.spot += 0.06; if (n >= 3) e.reg += 8 / 5; } },
      Emo: (e, n, own, U, c) => { if (own) e.res += [25, 40, 55][c.star - 1]; },
      EDM: (e, n, own) => { if (own) e.ed = 1; },
      RAndB: (e, n, own, U) => { e.dr = 1 - (1 - e.dr) * 0.97; },
      MelodicHeart: (e, n, own) => { if (own) e.mist = 0.5; },
      Goth: (e, n, own) => { if (own) e.goth = 1; },
      Synthwave: (e, n, own) => { if (own) e.syn = 1; },
      Composer: (e, n, own) => { e.ap += own ? 0.18 : 0.09; },
      Country: (e, n, own) => { if (own) e.dr = 1 - (1 - e.dr) * 0.85; },
      Disco: (e) => { e.rg1 += 0.008; },
    };
    // 只有全隊份、隊友開了自己也吃得到的
    const TEAM = ["Arcanist", "Swiftstriker", "Choreographer", "Frontman", "Bodyguard", "Prodigy", "Jazz", "ILLBEATS", "Heartsteel", "Disco"];
    const zero = () => ({ ad: 0, ap: 0, as: 0, cc: 0, cd: 0, amp: 0, vamp: 0, hp: 0, hpPct: 0, res: 0, reg: 0, prec: 0, cut: 0, kSh: 0, kAs: 0, rg3: 0, rg1: 0, ampUp: 0, tru: 0, hpCast: 0, swf: 0, sh0: 0, cast: 0, bnc: 0, spot: 0, dr: 0, ed: 0, hs: 0, rb: 0, mist: 0, goth: 0, syn: 0, jug: null, sly: null, fan: null });
    // st 裡的 key 前面加 "~"＝只有隊友開、自己沒有
    function env(U, st, own, c) { const e = zero(); c = { lv: 8, jz: 6, star: 2, ...c }; for (const [t, n] of Object.entries(st || {})) if (n && T[t]) T[t](e, n, own.includes(t), U, c); return e; }
    return { env, T, TEAM, zero };
  })();

  /* ══════════ 裝備加成計算器（#itemlab）＋強勢期（#power）｜站主 2026-12-24
     「要能算出每個角色的裝備對於角色加成有多少，要有排行，坦克也要…數據上很晚才顯現的東西…不只要單件的，第二件第三件推薦跟加多少都要算」
     「量化每個陣容的強勢時間點跟上限怎麼做…哪個階段要贏…多一個斯米奇兩星多一分，類似這種，但你要量化得更具體」
     引擎＝上面的 CKLab；資料在 wiki.json 的 lab（遊戲數字＋實戰校正）和 power（逐回合對戰算的），更新 T 度表時一起重算。 ══════════ */
  const LB19 = { k: "Jinx", star: 2, stage: 5, len: "mid", have: [], cmp: [], sunder: 0.5, shred: 0.5, burn: 0.15, tr: null, em: [], jz: 6, cx: null, all: false, by: "g" };
  const lab19 = () => WK.d?.lab, pow19 = () => WK.d?.power;
  const LBROLE = { tank: "坦", fighter: "近戰", back: "後排" };
  const LBTAG = { LastWhisper: "破甲", Evenshroud: "破甲", VoidStaff: "削抗", IonicSpark: "削抗", RedBuff: "燒＋重創", Morellonomicon: "燒＋重創", SunfireCape: "燒＋重創", HextechGunblade: "補隊友血" };
  // 羈絆：沒選＝高手最常這樣開（lab.tr），也可以自己改、或照某一套的盤帶進來
  const lbOwn = (k, em = []) => [...new Set([...(CH[k]?.traits || []), ...em])];
  const lbTrDef = (L, k) => { const d = L.tr?.[k]; if (d && Object.keys(d).length) return { ...d }; return Object.fromEntries((CH[k]?.traits || []).filter((t) => CKTr.T[t] && TR[t]).map((t) => [t, TR[t].breakpoints[0]])); };
  const lbTrEnv = (L, k, star, st, em, jz, cx) => CKTr.env(L.units[k], st || lbTrDef(L, k), lbOwn(k, em), { star, jz: jz ?? 6, ...cx });
  // 盤面 → 開到的羈絆、這隻帶的轉職
  const lbTrOf = (units, k) => { const a = traitsOf(units).filter((t) => t.on), st = {}; for (const t of a) st[t.k] = TR[t.k].breakpoints.filter((x) => x <= t.n).pop();
    const u = units.find((x) => x.key === k), em = (u?.items || []).map((i) => EM[i]?.trait || (/Emblem$/.test(i) ? i.slice(0, -6) : null)).filter((t) => t && TR[t] && !(CH[k]?.traits || []).includes(t));
    // 心鋼看盤上真的有誰；ILLBEATS 用分貝計算器算出來最好的分法
    const cx = { on: units.map((x) => x.key) }; if (st.ILLBEATS) { const M = ibModel(champsOnly(units)), b = M.all[0]; if (b) { const v = (ch, d) => d ? IB_DB[ch][d - 1] * M.mul / 100 : 0; cx.ib = { ad: v("AD", b.a), ap: v("AP", b.p), hp: v("HP", b.h) }; } }
    return { st, em, jz: a.filter((t) => TR[t.k]?.kind !== "unique").length, cx }; };
  const lbEnv = (L) => ({ stage: LB19.stage, ...lbTrEnv(L, LB19.k, LB19.star, LB19.tr, LB19.em, LB19.jz, LB19.cx), sunder: LB19.sunder, shred: LB19.shred, burn: LB19.burn });
  // 有放這隻、而且給牠帶裝的陣容（照 T 度表順序）
  const lbComps = (k) => D.comps.filter((c) => c.status === "ready" && !c.hidden && ["S", "A", "B", "C"].includes(c.tier)).map((c) => ({ c, u: c.boards?.["lv" + (mainLevel(c) || 8)]?.units || [] })).filter((x) => x.u.some((u) => u.key === k && (u.items || []).length > 1)).sort((a, b) => "SABC".indexOf(a.c.tier) - "SABC".indexOf(b.c.tier)).slice(0, 6);
  const lbSum = (e) => [["物攻", e.ad], ["法強", e.ap], ["攻速", e.as], ["暴擊率", e.cc], ["暴擊傷害", e.cd], ["傷害", e.amp], ["真實傷害", e.tru], ["技能傷害", e.cast], ["彈射傷害", e.bnc], ["生命", e.hpPct], ["全能吸血", e.vamp]].filter((x) => x[1] >= 0.005).map(([t, x]) => `${t} +${Math.round(x * 100)}%`)
    .concat(e.hp ? [`生命 +${Math.round(e.hp)}`] : [], e.res ? [`雙抗 +${Math.round(e.res)}`] : [], e.reg ? [`每秒 +${+e.reg.toFixed(1)} 魔力`] : [], e.cut ? [`魔耗 −${Math.round(e.cut * 100)}%`] : [], e.sh0 ? [`開場護盾 ${e.sh0}`] : [], e.kSh ? [`護盾 ${Math.round(e.kSh * 100)}% 生命`] : [], e.kAs ? [`攻速 +${Math.round(e.kAs * 100)}%（8 秒內慢慢退）`] : [],
      e.swf ? [`每 2 秒攻速 +${Math.round(e.swf * 100)}%，疊 5 層`] : [], e.sly ? [`攻速 +${Math.round(e.sly[0] * 100)}%、吸血 +${Math.round(e.sly[1] * 100)}%，血越少越多`] : [], e.jug ? [`減傷 ${Math.round(e.jug[0] * 100)}～${Math.round(e.jug[1] * 100)}%`] : [], e.dr ? [`減傷 ${Math.round(e.dr * 100)}%`] : [], e.hpCast ? [`放過技能後生命再 +${Math.round(e.hpCast * 100)}%`] : [], e.spot ? [`每 5 秒雙攻 +${Math.round(e.spot * 100)}%`] : [], e.ed ? ["技能升級"] : [], e.hs ? ["本命技升級"] : [], e.mist ? ["前 12 秒不會被普攻打"] : [], e.goth ? ["物攻會慢慢疊"] : [], e.syn ? ["快死的時候有護盾"] : [], e.fan ? [`應援禮物（攻速${e.fan[1] ? "、雙攻" : ""}，照平均算）`] : [], e.prec ? ["技能可以暴擊"] : []);
  function lbTraits(L, S, redraw) {
    const def = lbTrDef(L, S.k), st = S.tr || def, own = lbOwn(S.k, S.em), e = lbTrEnv(L, S.k, S.star, S.tr, S.em, S.jz, S.cx), cs = lbComps(S.k);
    const set = (t, n) => { S.tr = { ...st, [t]: +n }; if (!+n) delete S.tr[t]; S.from = null; if (t === "Heartsteel" || t === "ILLBEATS") S.cx = null; redraw(); };
    const row = (t) => { const bp = TR[t].breakpoints.filter((b) => !(t === "KDA" && b > 10) && !(t === "IonicSpark" && b > 7)); return h("div", { class: "ilb-row" }, h("span", null, traitName(t), S.em.includes(t) ? h("button", { type: "button", class: "btn ghost xs ilb-ex", "aria-label": `拿掉${traitName(t)}轉職`, onclick: () => { S.em = S.em.filter((x) => x !== t); redraw(); } }, "轉職 ×") : null), TR[t].kind === "unique" ? h("small", { class: "muted" }, "固定有") : segCtl(traitName(t), [[0, "沒開"], ...bp.map((b) => [b, String(b)])], st[t] || 0, (n) => set(t, n))); };
    const use = own.filter((t) => CKTr.T[t] && TR[t]), no = own.filter((t) => !CKTr.T[t] && TR[t]), team = CKTr.TEAM.filter((t) => TR[t] && !own.includes(t)), sum = lbSum(e);
    const emb = (D.gamedata.emblems || []).map((x) => x.trait).filter((t) => CKTr.T[t] && TR[t] && !own.includes(t));
    return h("section", { class: "md-sec" }, stepH(2, "開了什麼羈絆", h("span", { class: "small muted" }, S.from ? `照「${S.from}」` : S.tr ? "自己選的" : "高手最常這樣開")),
      cs.length ? h("div", { class: "ilb-cs" }, h("span", { class: "small muted" }, "照陣容帶入"), h("button", { type: "button", class: "chip", "aria-pressed": !S.tr && !S.em.length ? "true" : "false", onclick: () => { S.tr = null; S.em = []; S.jz = 6; S.cx = null; S.from = null; redraw(); } }, "最常見"),
        cs.map(({ c, u }) => h("button", { type: "button", class: "chip", "aria-pressed": S.from === c.name ? "true" : "false", onclick: () => { const x = lbTrOf(u, S.k); S.tr = x.st; S.em = x.em; S.jz = x.jz; S.cx = x.cx; S.from = c.name; redraw(); } }, c.name))) : null,
      use.map(row), no.length ? h("p", { class: "xs muted" }, `${no.map(traitName).join("、")}：召喚、給獎勵，或已經算在技能裡，不另外加。`) : null,
      h("p", { class: "small ilb-sum" }, h("b", null, "羈絆一共給："), sum.length ? sum.join("、") : "沒有"),
      h("details", { class: "ilb-dt", open: S.tm || null, ontoggle: (ev) => { S.tm = ev.target.open; } }, h("summary", null, "隊友開的、轉職"), h("p", { class: "xs muted" }, "這些這隻自己沒有，但開了全隊都會加一點。"), team.filter((t) => TR[t].kind !== "unique").map(row),
        emb.length ? h("div", { class: "ilb-row" }, h("span", null, "帶轉職"), h("select", { "aria-label": "帶轉職", onchange: (ev) => { const t = ev.target.value; if (!t) return; S.em = [...S.em, t].slice(-2); S.tr = { ...st, [t]: st[t] || TR[t].breakpoints[0] }; S.from = null; redraw(); } }, h("option", { value: "" }, "選一個"), emb.map((t) => h("option", { value: t }, traitName(t))))) : null));
  }
  // 校正分「第幾件」：第一件直接量「只帶這件 vs 沒裝」，第三件量三件一起帶的時候，第二件取中間（站主 2026-12-24「都修好」）
  const lbCor = (L, k, i, n = 2) => { const r = CKLab.ROLE(L.units[k].role), lv = L.lvl?.[r]?.[Math.min(2, n)] || 0, c3 = L.cor?.[k]?.[i] ?? L.bias?.[r]?.[i] ?? L.bias?.[r]?._ ?? 0; if (n >= 2 || !L.bias1) return c3 + lv; const c1 = L.cor1?.[k]?.[i] ?? L.bias1[r]?.[i] ?? L.bias1[r]?._ ?? 0; return (n ? (c1 + c3) / 2 : c1) + lv; };
  // 這組裝的分數：算出來的 × 每件的實戰校正
  function lbVal(L, k, star, items, env, len) { const x = CKLab.rate(L, k, star, items, env, len); let c = 0; items.forEach((i, n) => { c += lbCor(L, k, i, n); }); return { ...x, v: x.v * Math.exp(c), c: Math.exp(c) }; }
  // 有人這樣帶（量得到實戰，或名次資料至少 100 場）；沒人帶的只有模擬，排行放最後、不進推薦
  const lbMaxN = (L, k) => Math.max(0, ...Object.entries(L.place?.[k] || {}).filter(([i]) => i !== "ThiefsGloves").map(([, v]) => v[1]));
  const lbUsed = (L, k, i) => { const m = lbMaxN(L, k), n = L.place?.[k]?.[i]?.[1] || 0; return m >= 400 ? n >= Math.max(100, m * 0.05) : n >= 100 || !!L.meas?.[k]?.[i]; };   // 不到最常帶那件的 5%＝幾乎沒人這樣帶，不進推薦
  function lbRank(L, k, star, have, env, len) {
    const b = lbVal(L, k, star, have, env, len);
    return { b, rows: CKLab.ALL.filter((i) => !have.includes(i)).map((i) => { const x = lbVal(L, k, star, [...have, i], env, len); return { i, g: x.v / b.v - 1, x }; }).sort((a, c) => c.g - a.g) };
  }
  function lbBest(L, k, star, have, env, len) {
    const need = 3 - have.length, one = lbRank(L, k, star, have, env, len), b0 = lbVal(L, k, star, [], env, len).v;
    if (!need) return { b0, sets: [] };
    const use = (r) => lbUsed(L, k, r.i), us = one.rows.filter(use), pool = (us.length >= 5 ? us : one.rows).slice(0, need === 1 ? 35 : 15).map((r) => r.i);
    if (need > 1) for (const p of us.slice(0, 4)) for (const q of lbRank(L, k, star, [...have, p.i], env, len).rows.filter(use).slice(0, 5)) if (!pool.includes(q.i)) pool.push(q.i);
    const sets = [], go = (from, cur) => { if (cur.length === need) { const it = [...have, ...cur], x = lbVal(L, k, star, it, env, len); sets.push({ it, g: x.v / b0 - 1, x }); return; } for (let n = from; n < pool.length; n++) go(n + 1, [...cur, pool[n]]); };
    go(0, []); sets.sort((a, c) => c.g - a.g);
    // 前面的組合照「每一步先做加最多的」重算一次總加成，跟上面三件的數字對得起來
    const top = sets.slice(0, 24).map((x) => ({ ...x, g: lbSetG(L, k, star, x.it, have, env, len) })).sort((a, c) => c.g - a.g); return { b0, sets: top };
  }
  const lbSetG = (L, k, star, set, have, env, len) => lbOrder(L, k, star, set, have, env, len).reduce((a, x) => a * (1 + x.g), 1) - 1;
  // 三件的順序：每一步都先做加最多的那件
  function lbOrder(L, k, star, set, have, env, len) {
    let cur = [], left = set.filter((i) => !have.includes(i)), out = [], v = lbVal(L, k, star, [], env, len).v;
    for (const i of have) { const y = lbVal(L, k, star, [...cur, i], env, len).v; out.push({ i, g: y / v - 1, own: true }); cur.push(i); v = y; }
    while (left.length) { const c = left.map((i) => ({ i, y: lbVal(L, k, star, [...cur, i], env, len).v })).sort((a, b) => b.y - a.y)[0]; out.push({ i: c.i, g: c.y / v - 1 }); cur.push(c.i); left = left.filter((i) => i !== c.i); v = c.y; }
    return out;
  }
  // 名次變化：負的＝往前
  const lbPl = (d) => h("i", { class: "ilb-pl " + (d <= -0.1 ? "up" : d >= 0.1 ? "dn" : "") }, d === 0 ? "0" : (d < 0 ? "前進 " : "後退 ") + Math.abs(d).toFixed(2));
  const pc = (g) => (g >= 0 ? "+" : "−") + Math.abs(Math.round(g * 100)) + "%";
  function toolView(id, cls) { let v = $("#" + id); if (!v) { v = h("article", { id, class: "detail block smc " + cls, hidden: true }); $("#detail").after(v); } return v; }
  function withWiki(v, title, need, draw) {
    if (need()) return draw();
    v.replaceChildren(h("h2", null, title), h("p", { class: "muted", style: "padding:3rem 0" }, "資料載入中…"));
    loadWiki().then(() => need() ? draw() : v.replaceChildren(h("h2", null, title), h("p", { class: "muted", style: "padding:3rem 0" }, "資料讀不到，重新整理再試一次。")));
  }
  function renderItemlab(hsh) {
    const v = toolView("itemlabv", "ilb"); navCur("#itemlab");
    const q = new URLSearchParams(hsh.split("?")[1] || ""); 
    withWiki(v, "裝備加成計算器", lab19, () => {
      const L = lab19();
      if (q.get("u") && L.units[q.get("u")] && LB19.hash !== hsh) { LB19.k = q.get("u"); LB19.tr = null; LB19.em = []; LB19.jz = 6; LB19.cx = null; LB19.from = null; { const c = q.get("c") && compById(q.get("c")), u = c?.boards?.["lv" + (mainLevel(c) || 8)]?.units; if (u?.some((x) => x.key === LB19.k)) { const x = lbTrOf(u, LB19.k); LB19.tr = x.st; LB19.em = x.em; LB19.jz = x.jz; LB19.cx = x.cx; LB19.from = c.name; } } LB19.star = +q.get("s") || (L.units[LB19.k].cost <= 3 ? 3 : 2); LB19.have = (q.get("i") || "").split(",").filter((i) => CKLab.ALL.includes(i)).slice(0, 2); LB19.cmp = []; }
      LB19.hash = hsh; drawItemlab(v, L);
    });
  }
  function lbPicker(L, on, close) {
    const inp = h("input", { type: "search", class: "search", placeholder: "打名字找", "aria-label": "找棋子" }), list = h("div");
    const draw = () => { const t = inp.value.trim().toLowerCase(); list.replaceChildren(...[1, 2, 3, 4, 5, 7].map((c) => { const ks = Object.keys(L.units).filter((k) => L.units[k].cost === c && (!t || champName(k).toLowerCase().includes(t) || k.toLowerCase().includes(t)));
      return ks.length ? h("div", { class: "md-cr" }, h("span", { class: "md-cc", style: `--cc:var(--c${c})` }, `${c} 費`), h("div", { class: "md-cg" }, ks.map((k) => h("button", { type: "button", class: "md-pb", "aria-pressed": k === LB19.k ? "true" : "false", onclick: () => on(k) }, icon("champion", k, "sm"), h("span", null, champName(k)))))) : ""; })); };
    inp.addEventListener("input", (e) => { if (!e.isComposing) draw(); }); inp.addEventListener("compositionend", draw); draw();
    return h("div", { class: "ilb-pick" }, h("div", { class: "md-cph" }, h("b", null, "換一隻"), h("button", { type: "button", class: "md-cx", "aria-label": "關閉", onclick: close }, "✕")), inp, list);
  }
  function drawItemlab(v, L) {
    const S = LB19, U = L.units[S.k], role = CKLab.ROLE(U.role), tank = role === "tank", env = lbEnv(L);
    const word = tank ? "多扛" : role === "fighter" ? "變強" : "多打", PL = L.place?.[S.k] || {};
    const redraw = (keep) => { const y = scrollY; const u = `#itemlab?u=${S.k}&s=${S.star}${S.have.length ? "&i=" + S.have.join(",") : ""}`; history.replaceState(null, "", u); S.hash = u.slice(1); drawItemlab(v, L); if (keep !== false) scrollTo(0, y); };
    const left = h("div", { class: "ilb-set" }), right = h("div", { class: "ilb-out" });
    // ── 設定 ──
    const pickBox = h("div");
    left.append(h("section", { class: "md-sec" }, stepH(1, "哪一隻"), h("div", { class: "md-who" }, icon("champion", S.k), h("div", { class: "md-pick" },
      h("button", { type: "button", class: "md-cb", "aria-label": `現在是${champName(S.k)}，按了換一隻`, onclick: () => { pickBox.firstChild ? pickBox.replaceChildren() : pickBox.replaceChildren(lbPicker(L, (k) => { S.k = k; S.star = L.units[k].cost <= 3 ? 3 : 2; S.have = []; S.cmp = []; S.tr = null; S.em = []; S.jz = 6; S.cx = null; S.from = null; redraw(); }, () => pickBox.replaceChildren())); } }, h("b", null, champName(S.k)), h("small", null, `${U.cost} 費・${LBROLE[role]}`), h("i", { "aria-hidden": "true" }, "換")),
      segCtl("星級", [[1, "★"], [2, "★★"], [3, "★★★"]].map(([n, t]) => [n, t, n + " 星"]), S.star, (n) => { S.star = n; redraw(); }))), pickBox));
    left.append(lbTraits(L, S, redraw));
    const itemGrid = h("div", { class: "ilb-its" }, CKLab.ALL.map((i) => { const on = S.have.includes(i); return h("button", { type: "button", class: "ilb-it", title: itemName(i), "aria-label": itemName(i), "aria-pressed": on ? "true" : "false", onclick: () => { S.have = on ? S.have.filter((x) => x !== i) : [...S.have, i].slice(-2); S.cmp = []; redraw(); } }, icon("item", i, "sm")); }));
    left.append(h("section", { class: "md-sec" }, stepH(3, "已經有的裝", h("span", { class: "small muted" }, S.have.length ? `排第 ${S.have.length + 1} 件` : "沒選＝排第一件，最多選 2 件")),
      S.have.length ? h("div", { class: "ilb-have" }, S.have.map((i) => h("button", { type: "button", class: "chip", "aria-label": "拿掉" + itemName(i), onclick: () => { S.have = S.have.filter((x) => x !== i); redraw(); } }, icon("item", i, "xs"), itemName(i), " ×"))) : null,
      h("details", { class: "ilb-dt", open: S.open || null, ontoggle: (e) => { S.open = e.target.open; } }, h("summary", null, "選裝備"), itemGrid)));
    left.append(h("section", { class: "md-sec" }, stepH(4, "打的情況"),
      h("div", { class: "ilb-row" }, h("span", null, "打多久"), segCtl("打多久", [["short", "很快"], ["mid", "一般"], ["long", "很久"]], S.len, (x) => { S.len = x; redraw(); })),
      h("p", { class: "xs muted" }, tank ? { short: "對面火力很高，前排很快被打掉。", mid: "一般的火力。", long: "對面火力低，或你還有別的前排一起扛。" }[S.len] : { short: "大概 8～13 秒就分出勝負。", mid: "大概 13～21 秒，多數回合是這樣。", long: "打到 22～30 秒，快進加時。" }[S.len]),
      h("div", { class: "ilb-row" }, h("span", null, "階段"), segCtl("階段", [[3, "3"], [4, "4"], [5, "5"], [6, "6"]], S.stage, (x) => { S.stage = +x; redraw(); })),
      h("details", { class: "ilb-dt", open: S.more || null, ontoggle: (e) => { S.more = e.target.open; } }, h("summary", null, "隊友已經有什麼"),
        [["sunder", "破甲"], ["shred", "削抗"], ["burn", "燒"]].map(([k, t]) => h("div", { class: "ilb-row" }, h("span", null, t), segCtl(t, [[0, "沒有"], [k === "burn" ? 0.15 : 0.5, "不一定"], [1, "有了"]], S[k], (x) => { S[k] = +x; redraw(); }))))));
    // ── 結果 ──
    const R = lbRank(L, S.k, S.star, S.have, env, S.len), nth = ["第一件", "第二件", "第三件"][S.have.length];
    const other = Object.fromEntries(["short", "long"].map((l) => [l, S.len === l ? R : lbRank(L, S.k, S.star, S.have, env, l)]));
    const pos = (l, i) => other[l].rows.findIndex((r) => r.i === i);
    const B = lbBest(L, S.k, S.star, S.have, env, S.len), top = B.sets[0], M = (S.have.length || !L.meas1 ? L.meas : L.meas1)?.[S.k] || {};
    if (top) {
      const od = lbOrder(L, S.k, S.star, top.it, S.have, env, S.len);
      right.append(h("section", { class: "ilb-best" }, h("h3", null, S.have.length ? "剩下這樣補" : "三件這樣做"), h("ol", { class: "ilb-3" }, od.map((x, n) => h("li", { class: x.own ? "own" : null }, h("small", null, x.own ? "已經有" : `第 ${n + 1} 件`), icon("item", x.i), h("b", null, itemName(x.i)), h("strong", null, pc(x.g))))),
        h("p", { class: "small" }, `三件都有，比沒裝的時候${word} `, h("b", null, pc(top.g).slice(1)), "。"),
        h("details", { class: "ilb-dt" }, h("summary", null, "其他差不多的組合"), h("ul", { class: "ilb-sets" }, B.sets.slice(1, 9).map((s) => h("li", null, h("span", { class: "ilb-si" }, s.it.map((i) => icon("item", i, "xs"))), h("span", null, s.it.filter((i) => !S.have.includes(i)).map(itemName).join("＋")), h("b", null, pc(s.g)))))),
        !S.have.length && L.pro?.[S.k]?.length ? h("div", { class: "ilb-pro" }, h("h4", null, "高手最常做的三件"), h("ul", { class: "ilb-sets" }, L.pro[S.k].map(([it, n, d]) => { const pg = lbSetG(L, S.k, S.star, it, [], env, S.len); return h("li", null, h("span", { class: "ilb-si" }, it.map((i) => icon("item", i, "xs"))), h("span", null, `${n.toLocaleString()} 場・名次 `, lbPl(d)), h("b", null, pc(pg))); })), h("p", { class: "xs muted" }, "加成最多的不一定名次最好：燒、破甲、控場、活得久對全隊的幫助，加成算不到。兩邊都靠前的最穩。")) : null));
    }
    const max = Math.max(0.01, ...R.rows.map((r) => r.g)), ord = S.by === "p" ? R.rows.filter((r) => PL[r.i]).sort((a, b) => PL[a.i][0] - PL[b.i][0]) : [...R.rows.filter((r) => lbUsed(L, S.k, r.i)), ...R.rows.filter((r) => !lbUsed(L, S.k, r.i))], nu = ord.filter((r) => lbUsed(L, S.k, r.i)).length, show = S.all ? ord : ord.slice(0, Math.max(3, Math.min(12, nu)));
    const tick = (i) => { S.cmp = S.cmp.includes(i) ? S.cmp.filter((x) => x !== i) : [...S.cmp, i].slice(-3); redraw(); };
    right.append(h("section", { class: "ilb-rk" }, h("h3", null, `${nth}排行`), h("div", { class: "ilb-row" }, h("span", { class: "small muted" }, `長條是${word}多少。點一件可以拿來比（最多 3 件）。${role === "fighter" ? "近戰的實戰資料最少，準度比後排和坦低，差不到 10% 的就當一樣好。" : ""}`), segCtl("排序", [["g", "照加成"], ["p", "照高手名次"]], S.by, (x) => { S.by = x; redraw(); })),
      h("ol", { class: "ilb-list" }, show.map((r, n) => { const m = M[r.i], late = pos("short", r.i) - pos("long", r.i), on = S.cmp.includes(r.i);
        return h("li", null, h("button", { type: "button", "aria-pressed": on ? "true" : "false", onclick: () => tick(r.i) }, h("span", { class: "ilb-no" }, n + 1), icon("item", r.i, "sm"),
          h("span", { class: "ilb-nm" }, h("b", null, itemName(r.i)), h("span", { class: "ilb-tg" }, late >= 4 ? h("i", { class: "late" }, "打越久越好") : late <= -4 ? h("i", { class: "fast" }, "要打得快") : null, LBTAG[r.i] ? h("i", null, LBTAG[r.i]) : null)),
          h("span", { class: "ilb-bar", "aria-hidden": "true" }, h("i", { style: `width:${Math.max(2, r.g / max * 100).toFixed(1)}%` })), h("strong", null, pc(r.g)),
          h("small", null, m ? `實戰 ${pc(m[0])}` : S.have.length ? "只有模擬" : "這隻場數少", PL[r.i] ? ["・名次 ", lbPl(PL[r.i][0])] : null))); })),
      ord.length > show.length || S.all ? h("button", { type: "button", class: "btn ghost xs", onclick: () => { S.all = !S.all; redraw(); } }, S.all ? "只看前面的" : `看全部 ${ord.length} 件（後面是很少人帶的）`) : null));
    const cs = (S.cmp.length ? S.cmp : ord.slice(0, 2).map((r) => r.i));
    right.append(lbChart(L, cs, env, tank));
    v.replaceChildren(h("p", { class: "ed-back" }, h("a", { href: "#tierlist" }, "← 回 T 度表")), h("h2", null, "裝備加成計算器"),
      h("p", { class: "tool-lead" }, "每件裝給這隻，到底加多少？選棋子和已經有的裝，看下一件做什麼。"),
      h("div", { class: "ilb-lay" }, left, right),
      h("details", { class: "small clb-tips" }, h("summary", null, "怎麼算的"), h("ul", null,
        h("li", null, `先照 ${L.patch} 的遊戲數字模擬：這隻的普攻、技能、魔力、暴擊，每 0.1 秒算一次。泰坦、大天使、鬼索這種會疊的都照時間疊。`),
        h("li", null, "羈絆照遊戲數字算進去：自己有的吃自己那份，隊友開的吃全隊那份。沒選就用高手最常開的組合。照陣容帶入的話，心鋼看盤上真的有誰、ILLBEATS 用分貝計算器的最佳分法；沒帶入就照平均。離子的應援禮物是隨機送的，只能照平均、金曲製造機當作大人物是這隻、經紀人當作站在聚光燈上。搖滾樂是召喚煉獄偶像、R&B 的靈魂連結不會讓這隻變強，沒有另外加。"),
        h("li", null, `再用 ${L.games.toLocaleString()} 場高手對局、${L.fights.toLocaleString()} 次對戰校正。第一件是直接比「只帶這一件」跟「沒裝」差多少；第三件看三件一起帶的時候；第二件取中間，再把每一件平均多幾倍校到跟實戰一樣。排行上的「實戰」就是量出來的數字，星級、階段已經扣掉。場數少的會往同類型棋子的平均靠。`),
        h("li", null, tank ? "坦看的是死掉之前總共扛了多少傷害：生命、回血、護盾，加上被雙抗和續戰力擋掉的。實戰只拿輸掉的回合來量，因為那時候坦一定死了。" : role === "fighter" ? "近戰會被打，活著也是在幫隊友扛，所以輸出算六成半、扛的傷害算三成半。" : "後排當作沒被打到，看的是這段時間打了多少。"),
        h("li", null, "「名次」是大師以上的對局裡，這隻帶著這件時平均名次前進或後退多少（MetaTFT 探索功能）。破甲、削抗、燒對隊友也有用，這裡只算自己這隻的，所以會比實際低估一點。海克斯科技槍刃幫隊友補血也沒算。"),
        h("li", null, "寫「只有模擬」「這隻場數少」的，是這隻沒有足夠的實戰可以單獨對，用同類型棋子的平均校正；幾乎沒人帶的（不到最常帶那件的 5%）排在最後面，也不會進三件推薦。同一件做兩個、神器、光裝、轉職沒算。差不到 5% 就當作一樣好，看你手上散件能合哪件。"), L.check ? h("li", null, L.check) : null)));
  }
  // 兩、三件的傷害隨時間（坦＝對面火力不同時能扛多少）
  const LBC = ["var(--ilc1)", "var(--ilc2)", "var(--ilc3)"];
  function lbChart(L, items, env, tank) {
    const S = LB19, W = 560, H = 230, x0 = 46, y0 = 12, xw = W - x0 - 14, yh = H - y0 - 34, sets = items.map((i) => [...S.have, i]);
    let xs, ys, xl, note;
    if (tank) { const ds = [1.8, 1.4, 1.1, 0.85, 0.65, 0.5], base = CKLab.STAGE[S.stage].tank; xs = ds.map((_, n) => n / (ds.length - 1)); ys = sets.map((it) => ds.map((d) => lbVal(L, S.k, S.star, it, { ...env, dps: base * d }, "mid").v)); const b = ds.map((d) => lbVal(L, S.k, S.star, S.have, { ...env, dps: base * d }, "mid").v); ys = ys.map((y) => y.map((q, n) => q / b[n] - 1)); xl = [[0, "被打很痛"], [1, "被打很輕"]]; note = "多扛多少"; }
    else { const r = sets.map((it) => { const z = lbVal(L, S.k, S.star, it, env, "mid"); const y = z.tl.map((q) => q * z.c); return y.map((_, n) => { const w = Math.min(3, n, y.length - 1 - n), sl = y.slice(n - w, n + w + 1); return sl.reduce((a, b) => a + b, 0) / sl.length; }); }); ys = r; xs = r[0].map((_, n) => (n + 1) / 30); xl = [[1 / 3, "10 秒"], [2 / 3, "20 秒"], [1, "30 秒"]]; note = "累積傷害"; }
    const mx = Math.max(...ys.flat(), 0.01) * 1.05, X = (x) => x0 + x * xw, Y = (y) => y0 + yh - Math.max(0, y) / mx * yh, sv = (t, a, ...k) => { const e = document.createElementNS("http://www.w3.org/2000/svg", t); for (const [p, q] of Object.entries(a)) e.setAttribute(p, q); e.append(...k); return e; };
    const g = sv("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `${items.map(itemName).join("、")}的${note}比較` });
    for (const f of [0, 0.5, 1]) { const yv = mx / 1.05 * f; g.append(sv("line", { x1: x0, x2: W - 14, y1: Y(yv), y2: Y(yv), class: "gl" }), sv("text", { x: x0 - 6, y: Y(yv) + 4, "text-anchor": "end" }, tank ? Math.round(yv * 100) + "%" : yv >= 1000 ? (yv / 1000).toFixed(1) + "k" : Math.round(yv) + "")); }
    for (const [x, t] of xl) g.append(sv("text", { x: X(x), y: H - 10, "text-anchor": x === 0 ? "start" : x === 1 ? "end" : "middle" }, t));
    ys.forEach((y, n) => g.append(sv("polyline", { points: y.map((q, j) => `${X(xs[j]).toFixed(1)},${Y(q).toFixed(1)}`).join(" "), fill: "none", stroke: LBC[n], "stroke-width": 2.5, "stroke-linejoin": "round" })));
    let say = "";
    if (items.length >= 2) {
      const [a, b] = ys, nA = itemName(items[0]), nB = itemName(items[1]), from = tank ? 0 : 7, e = a.length - 1;
      // 差多少：坦看差幾個百分點，輸出看差幾 %；差不到 3% 當作一樣
      const df = a.map((q, n) => tank ? q - b[n] : q / Math.max(1, b[n]) - 1), big = (n) => Math.abs(df[n]) >= 0.03, ws = df.map((_, n) => n).filter((n) => n >= from && big(n));
      const fi = ws[0], la = ws[ws.length - 1], who = (n) => df[n] > 0 ? nA : nB, d = (n) => Math.round(Math.abs(df[n]) * 100);
      if (!ws.length) say = `${nA}和${nB}差不到 3%，哪件好合做哪件。`;
      else if (Math.sign(df[fi]) === Math.sign(df[la])) say = big(e) ? `${who(e)}比較好，${tank ? "打越久" : "30 秒時"}多 ${d(e)}%${fi > from + (tank ? 1 : 5) ? "，不過前面差不多" : ""}。` : `前面${who(fi)}好一點，打久了就差不多。`;
      else { let sw = la; while (sw > from && Math.sign(df[sw]) === Math.sign(df[la])) sw--; say = tank ? `被打得很痛的時候${who(fi)}比較好，撐得久就換${who(la)}。` : `前 ${sw + 1} 秒${who(fi)}領先，之後${who(la)}追過去${big(e) ? `，30 秒時多 ${d(e)}%` : ""}。`; }
    }
    return h("section", { class: "ilb-cmp" }, h("h3", null, "拿來比"), h("div", { class: "ilb-lg" }, items.map((i, n) => h("span", null, h("i", { style: `background:${LBC[n]}` }), icon("item", i, "xs"), itemName(i)))), say ? h("p", { class: "ilb-say" }, say) : null, g, h("p", { class: "xs muted" }, tank ? "直的是比現在多扛多少，越右邊代表對面火力越低、打越久。" : "直的是這隻從開打到那一秒總共打了多少。"));
  }
  // 陣容頁：這套帶裝的那幾隻，第一件做什麼、三件做什麼
  function lbMini(c) {
    if (!S19) return null;
    const ks = [...new Set([c.roles?.mainC?.[0] || c.carrier, c.roles?.tank?.[0], c.roles?.subC?.[0]])].filter(Boolean).slice(0, 3), el = h("div", { class: "ilb-mini" }, h("p", { class: "small muted" }, "載入中…"));
    const go = () => { const L = lab19(); if (!L) { el.replaceChildren(h("p", { class: "small muted" }, "資料讀不到，重新整理再試一次。")); return; }
      const bs = c.boards?.["lv" + (mainLevel(c) || 8)]?.units || [];
      el.replaceChildren(...ks.filter((k) => L.units[k]).map((k) => { const star = Math.max(2, Math.min(3, bs.find((u) => u.key === k)?.star || (L.units[k].cost <= 3 ? 3 : 2))), tx_ = lbTrOf(bs, k), env = { stage: 5, ...lbTrEnv(L, k, star, bs.some((u) => u.key === k) ? tx_.st : null, tx_.em, tx_.jz, bs.some((u) => u.key === k) ? tx_.cx : null) }, R = lbRank(L, k, star, [], env, "mid"), best = lbBest(L, k, star, [], env, "mid").sets[0], tank = CKLab.ROLE(L.units[k].role) === "tank";
        return h("section", null, h("h4", null, icon("champion", k, "sm"), champName(k), h("span", { class: "pw-s" }, "★".repeat(star))), h("p", { class: "small muted" }, `第一件（${tank ? "多扛" : CKLab.ROLE(L.units[k].role) === "fighter" ? "變強" : "多打"}）`),
          h("ol", null, R.rows.filter((r) => lbUsed(L, k, r.i)).slice(0, 5).map((r) => h("li", null, icon("item", r.i, "xs"), h("span", null, itemName(r.i)), h("b", null, pc(r.g))))),
          L.pro?.[k]?.[0] ? h("p", { class: "small" }, "高手最常做：", L.pro[k][0][0].map((i) => icon("item", i, "xs")), h("b", null, " " + pc(lbSetG(L, k, star, L.pro[k][0][0], [], env, "mid")))) : null,
          best ? h("p", { class: "small" }, "加成最多：", best.it.map((i) => icon("item", i, "xs")), h("b", null, " " + pc(best.g))) : null,
          h("a", { class: "small", href: `#itemlab?u=${k}&s=${star}&c=${c.id}`, onclick: () => track("itemlab", k) }, "看完整排行 →")); })); };
    lab19() ? go() : loadWiki().then(go).catch(go);
    return el;
  }
  // ── 強勢期、盤面幾分 ──
  const PWS = { id: "", b: [], st: "5a", ref: "", sort: "tier", open: "" };
  const PWROLE = (k) => /Tank/.test(lab19()?.units[k]?.role || "Tank") ? "T" : "D";
  const pwSig = (x) => 1 / (1 + Math.exp(-x)), PWNO = /Emblem|ThiefsGloves|Tactician|UniqueItem/;
  // 盤面 → 分數（z）：棋子×星級＋身上幾件裝＋每件裝＋開到的羈絆，數字都是從逐回合輸贏估的
  function pwZ(P, b) {
    let z = 0; const seen = {}, tc = {};
    for (const [k, s0, it] of b) {
      const c = CH[k], s = Math.min(3, s0); if (!c) continue;
      z += P.u[k]?.[s - 1] || 0;
      const nw = !(k in seen); if (nw) for (const t of c.traits || []) tc[t] = (tc[t] || 0) + 1;
      if ((c.traits || []).includes("KDA")) tc.KDA = (tc.KDA || 0) + (nw ? s - 1 : Math.max(0, s - seen[k])); seen[k] = Math.max(s, seen[k] || 0);
      const r = PWROLE(k), full = it.filter((i) => !PWNO.test(i)), n = Math.min(3, full.length + (it.includes("ThiefsGloves") ? 3 : 0));
      for (const i of full) z += P.it[r][i] || 0; if (it.includes("ThiefsGloves")) z += P.it[r].TG || 0;
      if (n) z += P.n[k]?.[s - 1]?.[n - 1] || 0;
      for (const i of it) if (/Emblem$/.test(i)) { const t = (D.gamedata.emblems || []).find((e) => e.key === i)?.trait; if (t) tc[t] = (tc[t] || 0) + 1; }
    }
    for (const [t, n] of Object.entries(tc)) { const bp = (D.gamedata.traits.find((x) => x.key === t)?.breakpoints || []).filter((x) => x <= n).pop(); if (bp) z += P.tr[t]?.[bp] || 0; }
    return z;
  }
  const pwScore = (P, z, st) => 5 + (z - P.sm[st]) / P.pt;
  const pwOf = (c) => { const P = pow19(); return P && (P.c[c.id] || P.c[String(c.formulaOf || c.branchOf || "")] || null); };
  // 成形的盤比「大家實際的平均」強多少（實際一定有人缺星級、缺裝），比對手時兩邊都用成形的
  const pwForm = (P, st) => { const F = (P._f ||= {}); if (F[st] == null) { const d = Object.entries(P.c).map(([id, y]) => ({ ...y, b: pwBase(compById(id), y) })).filter((y) => y.b.length && y.sc[st] != null).map((y) => pwZ(P, y.b) - (P.sm[st] + (y.sc[st] - 5) * P.pt)).sort((a, b) => a - b); F[st] = d.length ? d[d.length >> 1] : 0; } return F[st]; };
  const pwN1 = (x) => { const t = Math.abs(x).toFixed(1); return (x < 0 && t !== "0.0" ? "−" : "") + t; };
  // 成形盤：棋子、裝備用陣容頁那張盤（站主改盤會跟著變），星級用實戰過半的人做得到的；沒場次可看的，打四、五費的陣容不當作有三星
  function pwBase(c, x, lv0) {
    if (!c) return []; const lv = lv0 || mainLevel(c), us = champsOnly(c.boards?.["lv" + lv]?.units || []), L = us.length > lv + 1 ? us.slice(0, lv) : us, rr = (CH[c.carrier]?.cost || 9) <= 3;
    return L.filter((u) => CH[u.key]).map((u) => { const cost = CH[u.key].cost, top = cost <= 3 ? 3 : 2; const q = x.pl?.[lv]?.[u.key], s = q?.length > 1 ? (q[2] >= 0.5 ? 3 : q[1] >= 0.5 ? 2 : 1) : x.st?.[u.key]; return [u.key, Math.min(s ?? Math.min(u.star || 1, cost <= 3 ? (rr ? 3 : 2) : cost === 4 ? 2 : 1), top), (u.items || []).slice()]; });
  }
  // 升人口的盤裝備不會變少：盤上少放的，照主圖補回同一隻身上，總件數不超過主圖
  function pwLvBase(c, x, lv) {
    const b = pwBase(c, x, lv), m = mainLevel(c); if (lv === m) return b; const mb = pwBase(c, x), cnt = (l) => l.reduce((n, u) => n + u[2].length, 0); let left = cnt(mb) - cnt(b);
    for (const u of b) { const o = mb.find((y) => y[0] === u[0]); if (left > 0 && o && o[2].length > u[2].length && o[2].length - u[2].length <= left) { left -= o[2].length - u[2].length; u[2] = o[2].slice(); } } return b;
  }
  const pwLvs = (c) => Object.keys(c?.boards || {}).map((k) => +k.slice(2)).filter((l) => { const n = champsOnly(c.boards["lv" + l]?.units || []).length; return l >= mainLevel(c) && n && n <= l + 1; }).sort((a, b) => a - b).filter((l, i, a) => { const ks = (q) => champsOnly(c.boards["lv" + q].units).map((u) => u.key).sort().join(); return !i || ks(l) !== ks(a[i - 1]); });
  // 下一步補什麼：只列實戰真的有人做到的。二星要一成以上、三星要一成五以上；
  // 一費追三星只在 6 等以前、二費 7 等、三費 8 等（站主 2026-12-24「8等追三星一費？」）；換棋子要高手在同人口真的那樣放
  const pwR = (x, lv, k, s) => { const q = x.pl?.[lv]?.[k]; return q?.length > 1 ? q[s - 1] : s === 2 ? x.r[k] : x.s3?.[k]; };
  // 超過級距、浪費掉的羈絆有幾個（站主：盤面不要超過羈絆）
  const pwOver = (b) => { const t = {}, ks = new Set(b.map((u) => u[0])); for (const k of ks) for (const q of CH[k]?.traits || []) t[q] = (t[q] || 0) + 1; for (const u of b) for (const i of u[2]) if (/Emblem$/.test(i)) { const q = (D.gamedata.emblems || []).find((e) => e.key === i)?.trait; if (q && !(CH[u[0]].traits || []).includes(q)) t[q] = (t[q] || 0) + 1; } return Object.entries(t).filter(([q, n]) => { const bp = D.gamedata.traits.find((y) => y.key === q)?.breakpoints || []; return q !== "KDA" && bp.length && n > bp[0] && !bp.includes(n); }).length; };
  const pwUps = (P, x, b, lv) => {
    const ov0 = pwOver(b);
    const z = pwZ(P, b), ids = new Set(b.map((u) => u[0])), out = [];
    for (const u of b) { const cost = CH[u[0]].cost, s = u[1] + 1, r = s === 2 || (s === 3 && cost <= 3 && lv <= cost + 5) ? pwR(x, lv, u[0], s) : 0; if (r >= (s === 2 ? 0.1 : 0.15)) out.push({ t: "star", k: u[0], s, r, z: pwZ(P, b.map((y) => y === u ? [y[0], s, y[2]] : y)) - z }); }
    for (const [i, w] of Object.entries(x.wi || {})) {
      const pi = lv >= 8 ? x.pl?.[lv]?.[i]?.[0] : x.pr[i]; if (ids.has(i) || !CH[i] || !(pi >= 0.08)) continue; const s = pwR(x, lv, i, 2) >= 0.5 ? 2 : 1; let best = null;
      for (const u of b) { if (u[2].length || !(x.pr[u[0]] >= 0.05)) continue; const w1 = w[u[0]] || 0; if (w1 > 0.5 || w1 > x.pr[u[0]] - 0.1 || pwOver(b.map((y) => y === u ? [i, s, []] : y)) > ov0) continue; const d = pwZ(P, b.map((y) => y === u ? [i, s, []] : y)) - z; if (!best || d > best.z) best = { t: "swap", k: i, s, o: u[0], r: pi, z: d }; }
      if (best) out.push(best);
    }
    return out.filter((u) => u.z / P.pt >= (u.t === "swap" ? 0.2 : 0.1)).sort((a, b) => b.z - a.z);
  };
  const pwPct = (x) => Math.round(x * 100) + "%";
  const pwCls = (p) => p >= 0.56 ? "s3" : p >= 0.53 ? "s2" : p <= 0.44 ? "w3" : p <= 0.47 ? "w2" : "m";
  // 一句話：什麼時候強、哪一段要贏（分 2、3、4、5 階段後四段看，跟自己的平均比）
  function pwSay(P, x) {
    const seg = [[["2"], "2 階段"], [["3"], "3 階段"], [["4a", "4b"], "4 階段"], [["5a", "5b", "6"], "5 階段後"]].map(([bs, t]) => { let s = 0, n = 0; for (const b of bs) if (x.wr[b]) { s += x.wr[b][0] * x.wr[b][1]; n += x.wr[b][1]; } return { t, p: n ? s / n : 0.5, n }; });
    if (x.n < 20 || seg.some((g) => g.n < 25)) return null;
    const sure = (g) => Math.abs(g.p - 0.5) * Math.sqrt(g.n) >= 0.6, up = seg.filter((g) => g.p >= 0.53 && sure(g)), dn = seg.filter((g) => g.p <= 0.47 && sure(g)), j = (l) => l.map((g) => g.t).join("、").replace(/ 階段、(?=\d 階段(、|$))/g, "、"), pp = (l) => l.map((g) => pwPct(g.p)).join("、");
    if (!up.length) { // 整段平均看不出來，再看細的那幾格
      const F = [["2", "2 階段"], ["3", "3 階段"], ["4a", "4-1～4-3"], ["4b", "4-5～4-6"], ["5a", "5-1～5-3"], ["5b", "5-5～5-6"], ["6", "6 階段後"]].filter(([b]) => x.wr[b] && x.wr[b][1] >= 25).map(([b, t]) => ({ t, p: x.wr[b][0], n: x.wr[b][1] })), hi = F.filter((g) => g.p >= 0.55 && sure(g)), lo = F.filter((g) => g.p <= 0.45 && sure(g)), a = F.reduce((m, g) => g.p > m.p ? g : m, F[0]);
      const lw = lo.length ? `${lo.map((g) => g.t).join("、")}最弱（${pp(lo)}），那時候少扣血就好。` : "其他時候跟大家差不多。";
      if (hi.length) return { must: `${a.t} 要贏`, why: `強的時間很短，${a.t} 打贏 ${pwPct(a.p)}。${lw}` };
      if (lo.length) return { must: "沒有特別強的時候", why: lw };
    }
    if (!up.length && !dn.length) return { must: "每一段都差不多", why: "沒有特別弱的時候，也沒有一段能輾過去，看你來牌順不順，上限有沒有補起來。" };
    const top = seg.reduce((a, b) => b.p > a.p ? b : a), mp = up.length ? up : top.p >= 0.51 ? [top] : [];
    if (!mp.length) return { must: "沒有特別強的時候", why: `${j(dn)}勝率只有${pp(dn)}，要靠來牌或增幅補。` };
    const fi = seg.indexOf(mp[0]), la = seg.indexOf(mp[mp.length - 1]), be = dn.filter((g) => seg.indexOf(g) < fi), af = dn.filter((g) => seg.indexOf(g) > la), mid = dn.filter((g) => !be.includes(g) && !af.includes(g));
    const w = [`${j(mp)}最強（${pp(mp)}）。`];
    if (be.length) w.push(`${j(be)}勝率只有${pp(be)}，這時候輸是正常的，少扣血、把錢和裝留好就好。`);
    if (mid.length) w.push(`${j(mid)}會掉下來（${pp(mid)}），等成形再把血追回來。`);
    if (af.length) w.push(`${j(af)}會掉到${pp(af)}，前面要先把血量和錢拉開，不然會被追過去。`);
    if (!be.length && !mid.length && !af.length) w.push("其他時候也不差，不用刻意輸。");
    const t6 = x.wr["6"], m5 = Math.min(x.wr["4b"]?.[0] ?? 1, x.wr["5a"]?.[0] ?? 1); if (af.length && t6 && t6[1] >= 40 && t6[0] >= 0.52 && t6[0] - m5 >= 0.08) w.push(`撐到 6 階段後又回到 ${pwPct(t6[0])}，上限在後面。`);
    return { must: mp.length === 4 ? "每一段都強" : mp.length === 3 ? `除了 ${j(seg.filter((g) => !mp.includes(g)))}，其他時候都能贏` : j(mp) + "要贏", why: w.join("") };
  }
  function pwStrip(P, x) {
    return h("ol", { class: "pw-strip" }, P.bk.map(([b, t]) => { const y = x.wr[b], ok = x.n >= 20 && y && y[1] >= 25; return h("li", { class: ok ? pwCls(y[0]) : "na" }, h("span", { class: "pw-v" }, h("i", { style: `height:${ok ? Math.max(4, Math.min(100, (y[0] - 0.3) / 0.4 * 100)).toFixed(0) : 4}%` })), h("b", null, ok ? pwPct(y[0]) : "—"), h("small", null, t)); }));
  }
  function pwHpLine(x) { return x.hp ? h("p", { class: "small" }, h("b", null, "血量："), `進 5-1 時 ${x.hp.hi[0]} 滴以上，前四有 ${pwPct(x.hp.hi[1])}；${x.hp.lo[0]} 滴以下只剩 ${pwPct(x.hp.lo[1])}。`) : null; }
  // 陣容頁那一區；body 會重畫
  function powerBox(c) {
    if (!S19) return null;
    const el = h("div", { class: "pw-box" }, h("p", { class: "small muted" }, "載入中…"));
    const go = () => { const P = pow19(), x = P && pwOf(c); if (!x) { el.replaceChildren(h("p", { class: "small muted" }, "這套的逐回合對戰還不夠，先不寫。")); return; } el.replaceChildren(...pwBody(P, x, c)); };
    pow19() ? go() : loadWiki().then(go).catch(go);
    return el;
  }
  // 上限怎麼做：關鍵棋子有沒有二／三星、慢慢換掉誰換上誰、換到最後的樣子（站主 2026-12-24「慢慢拿掉一些原本的c位然後換上更強的角色」）
  function pwCeil(P, x, c, load) {
    const e = x.cp; if (!e || !(e.key || e.sw || e.v)) return null;
    const one = (n) => n.toFixed(1), star = (n) => h("i", { class: "pw-s" }, "★".repeat(n)), nm = (k) => champName(k), hi = (e.key || []).filter((k) => k[5] < 0.7), lo = (e.key || []).filter((k) => k[5] >= 0.7), row = ([k, s, lv, a, o, r, d]) => h("li", null, icon("champion", k, "sm"), h("span", null, h("b", null, nm(k), " ", star(s)), h("small", null, `${pwPct(r)} 的人有做到・扣掉錢和等級的影響還差 ${one(d)} 名`)), h("span", { class: "pw-hv" }, h("small", null, `同樣 ${lv} 等的平均名次`), h("span", null, "有 ", h("b", { class: "up" }, one(a)), "　沒有 ", h("b", { class: "dn" }, one(o)))));
    const out = [h("h4", null, "上限怎麼做")], t10 = e.t10, a10 = P.all?.["10"], orig = pwBase(c, x).map((u) => u[0]);
    if (hi.length) out.push(h("p", { class: "pw-lead" }, "上限看", hi.slice(0, 2).map((k, n) => [n ? "、" : "", h("b", null, nm(k[0]) + "有沒有" + (k[1] === 3 ? "三星" : "二星"))]), "。", t10 && a10 ? `有上到 10 等的，${pwPct(t10[3])} 拿第一（全部陣容是 ${pwPct(a10[3])}）。` : ""));
    if (mainLevel(c) === 8 || c.t5) {   // 8 等 D 的（四費以下）跟上 9 才追的（五費以上）分開（站主 2026-12-24）
      const ks = [...lo, ...hi], a = ks.filter((k) => CH[k[0]].cost <= 4), b = ks.filter((k) => CH[k[0]].cost >= 5);
      if (a.length) out.push(h("h5", null, "8 等先 D 到的"), h("ul", { class: "pw-key2" }, a.map(row)));
      if (b.length) out.push(h("h5", null, c.t5?.t === "84" ? "上 9 有就更強的" : "上 9 要追二星的"), h("ul", { class: "pw-key2" }, b.map(row)));
    } else {
      if (hi.length) out.push(h("h5", null, "拉開差距的"), h("ul", { class: "pw-key2" }, hi.map(row)));
      if (lo.length) out.push(h("h5", null, "基本要有，缺了就很難打"), h("ul", { class: "pw-key2" }, lo.map(row)));
    }
    const or = (l) => l.length > 1 ? l.slice(0, -1).map(nm).join("、") + "或" + nm(l[l.length - 1]) : nm(l[0]);
    if (e.er) out.push(h("h5", null, `${mainLevel(c)} 等就可以改`), h("ul", { class: "pw-swp" }, e.er.map(([o, i, a, b, t, n]) => h("li", null, h("span", { class: "pw-ico out" }, icon("champion", o, "sm")), h("span", { class: "pw-arr", "aria-hidden": "true" }, "→"), h("span", { class: "pw-ico" }, icon("champion", i, "sm")),
      h("span", { class: "pw-tx" }, h("b", null, `${nm(o)}直接換成${nm(i)}，不用等升等`), h("small", null, `一樣開 ${n} ${traitName(t)}的盤，${pwPct(a)} 放${nm(i)}，${pwPct(b)} 放${nm(o)}`))))));
    if (e.hd) out.push(h("h5", null, "裝先掛給誰"), h("ul", { class: "pw-swp" }, e.hd.map(([a, z, r, two]) => h("li", null, h("span", { class: "pw-ico" }, icon("champion", a, "sm")), h("span", { class: "pw-arr", "aria-hidden": "true" }, "→"), h("span", { class: "pw-ico" }, icon("champion", z, "sm")),
      h("span", { class: "pw-tx" }, h("b", null, `${nm(a)}先拿${nm(z)}的裝，${nm(z)}${two ? "二星" : "一抽到"}再給他`), h("small", null, r == null ? "巧克力的做法" : `${pwPct(r)} 的${nm(z)}是這樣接裝的`))))));
    if (e.sw || e.ho || e.se) out.push(h("h5", null, "升上去之後換掉誰"), h("ul", { class: "pw-swp" },
      (e.sw || []).map(([o, sh, ins, s9]) => h("li", null, h("span", { class: "pw-ico out" }, o.map((k) => icon("champion", k, "sm"))), h("span", { class: "pw-arr", "aria-hidden": "true" }, "→"), h("span", { class: "pw-ico" }, ins.map((k) => icon("champion", k, "sm"))),
        h("span", { class: "pw-tx" }, h("b", null, `${o.map(nm).join("、")}換成${or(ins)}`), h("small", null, [sh != null ? `升上去之後 ${pwPct(sh)} 的人拿掉` : "", s9 && e.b9 ? `9 等平均 ${one(e.b9[1])} → ${one(s9)} 名` : ""].filter(Boolean).join("，") || "高手升上去常這樣換")))),
      (e.se || []).map(([t, o, ins, s9]) => h("li", null, h("span", { class: "pw-ico out" }, icon("champion", o, "sm")), h("span", { class: "pw-arr", "aria-hidden": "true" }, "→"), h("span", { class: "pw-ico" }, icon("item", (D.gamedata.emblems || []).find((y) => y.trait === t)?.key || "", "sm"), ins.map((k) => icon("champion", k, "sm"))),
        h("span", { class: "pw-tx" }, h("b", null, `拿到${traitName(t)}轉職才換：${nm(o)}換成${or(ins)}`), h("small", null, `羈絆不會掉${s9 && e.b9 ? `，9 等平均 ${one(e.b9[1])} → ${one(s9)} 名` : ""}`)))),
      (e.ho || []).map(([a, b, r]) => h("li", null, h("span", { class: "pw-ico out" }, icon("champion", a, "sm")), h("span", { class: "pw-arr", "aria-hidden": "true" }, "→"), h("span", { class: "pw-ico" }, icon("champion", b, "sm")), h("span", { class: "pw-tx" }, h("b", null, `${nm(a)}的裝交給${nm(b)}`), h("small", null, `${pwPct(r)} 的人這樣換 C`))))));
    if (e.v) out.push(h("h5", null, "換到最後的樣子"), h("p", { class: "xs muted" }, [e.b9 ? `原本這套湊齊：9 等平均 ${e.b9[1].toFixed(1)} 名、${pwPct(e.b9[3])} 拿第一。` : "", "框起來的是換進來的。點一下，下面就用那張盤算分數、算打得贏誰。"].join("")),
      h("div", { class: "pw-var" }, e.v.map((v) => { const t = v.nm && compById(v.nm); return h("button", { type: "button", class: "pw-vb", onclick: () => load(v) }, h("span", { class: "pw-vt" }, h("b", null, `留${v.bd.filter((u) => v.keep.includes(u[0])).slice(0, 4).map((u) => nm(u[0])).join("、")}`), h("small", null, [v.em && !/__[a-z]+_emblem$/.test(c.id) ? `要有${traitName(v.em)}轉職` : "", t ? `跟〈${t.name}〉合在一起` : "", v.s9 ? `9 等平均 ${v.s9[1].toFixed(1)} 名、${pwPct(v.s9[3])} 拿第一` : "", `${v.n.toLocaleString()} 場`].filter(Boolean).join("・")), h("small", null, `拿掉${orig.filter((k) => !v.keep.includes(k)).map(nm).join("、")}`)), h("span", { class: "pw-vi" }, v.bd.map((u) => h("span", { class: v.keep.includes(u[0]) ? "old" : "new" }, h("span", { class: "pw-s" }, "★".repeat(u[1])), icon("champion", u[0], "sm"), u[2].filter((i) => /Emblem$/.test(i)).map((i) => icon("item", i, "xs")))))); })),
      e.dip ? h("p", { class: "small" }, h("b", null, "不要只換一半。"), "原本的羈絆拆掉、新的又還沒湊到，那種盤名次最差，等東西齊了再一次換過去。") : null,
      e.far != null && e.far < 0.1 ? h("p", { class: "xs muted" }, `同一場從原本的盤一路換到這樣的只有 ${pwPct(e.far)}，多半是一開始牌就往那邊走。`) : null);
    return h("section", { class: "pw-ceil" }, out);
  }
  function pwBody(P, x, c) {
    const say = pwSay(P, x), lvs = pwLvs(c); let base = pwBase(c, x); const st = { b: base.map((u) => [...u]), k: x.k || "5a", lv: mainLevel(c) };
    const src = x.src && x.src !== c.id ? compById(x.src) : null, out = [];
    out.push(h("div", { class: "pw-say" }, say ? h("p", null, h("b", { class: "pw-must" }, say.must), say.why) : h("p", { class: "small muted" }, "高手玩這套的場數還少，先不下結論，看下面的盤面分數。"), pwStrip(P, x),
      h("p", { class: "xs muted" }, `每一段打贏幾成（50% 是平均），${x.own + "" !== "0" ? `高手 ${x.own} 場的逐回合對戰` : "對手盤"}${src ? `，場數不夠的部分用〈${src.name}〉補` : ""}。`), pwHpLine(x)));
    if (!base.length) return out;
    const box = h("div", { class: "pw-calc" }); const cel = pwCeil(P, x, c, (v) => { st.lv = 0; st.k = "5b"; base = v.bd.map(([k, s, it]) => [k, s, it.slice()]); st.b = base.map((u) => [...u]); draw(); box.scrollIntoView({ block: "center", behavior: "smooth" }); }); if (cel) out.push(cel);
    out.push(h("h4", null, "盤面幾分、怎麼加上去"), box);
    const draw = () => {
      const z = pwZ(P, st.b), z0 = pwZ(P, base), sc = pwScore(P, z, st.k), av = x.sc[st.k], ids = new Set(st.b.map((u) => u[0]));
      const ups = pwUps(P, x, st.b, st.lv || 9), adds = [], nl = x.pl?.[(st.lv || 9) + 1];
      for (const [k] of x.add) if (!ids.has(k) && !(nl && !(nl[k]?.[0] >= 0.05)) && (CH[k].cost >= 5 || pwOver([...st.b, [k, 1, []]]) <= pwOver(st.b))) { const c5 = CH[k].cost, r2 = pwR(x, (st.lv || 9) + 1, k, 2), one = pwZ(P, [...st.b, [k, 1, []]]) - z, two = pwZ(P, [...st.b, [k, 2, []]]) - z, ok2 = r2 >= 0.1 || c5 === 7; if ((ok2 ? two : one) / P.pt >= 0.1) adds.push({ k, one, two: ok2 ? two : null, r2, m: ok2 && r2 >= 0.5 ? two : one }); }
      adds.sort((a, b) => b.m - a.m);
      const apply = (u) => { st.b = u.t === "star" ? st.b.map((y) => y[0] === u.k ? [y[0], u.s, y[2]] : y) : u.t === "swap" ? st.b.map((y) => y[0] === u.o ? [u.k, u.s, []] : y) : [...st.b, [u.k, u.s, []]]; draw(); };
      const upBtn = (u, lab) => h("button", { type: "button", class: "pw-up", onclick: () => apply(u) }, icon("champion", u.k, "sm"), h("span", null, h("b", null, champName(u.k), " ", h("i", { class: "pw-s" }, "★".repeat(u.s))), h("small", null, lab)), h("strong", { class: u.z >= 0 ? "" : "neg" }, (u.z >= 0 ? "+" : "−") + Math.abs(u.z / P.pt).toFixed(1)));
      const form = pwForm(P, st.k), opp = Object.entries(P.c).filter(([id, y]) => id !== c.id && y.sc[st.k] != null && compById(id)?.tier && !compById(id).conditional && compById(id).lane !== "conditional").map(([id, y]) => ({ c: compById(id), p: pwSig(z - (P.sm[st.k] + (y.sc[st.k] - 5) * P.pt + form)) })).sort((a, b) => b.p - a.p);
      const chg = st.b.length !== base.length || st.b.some((u, n) => u[1] !== base[n]?.[1] || u[0] !== base[n]?.[0]);
      const nms = (l) => l.map((k) => champName(k)).join("、"), li = lvs.indexOf(st.lv), pb = li > 0 ? pwLvBase(c, x, lvs[li - 1]) : null, lt = x.lt?.[st.lv];
      const inn = pb ? base.map((u) => u[0]).filter((k) => !pb.some((u) => u[0] === k)) : [], gone = pb ? pb.map((u) => u[0]).filter((k) => !base.some((u) => u[0] === k)) : [];
      const nm = (o) => h("a", { class: "pw-op", href: "#" + slug(o.c.id) }, icon("champion", compIcon(o.c), "xs"), h("span", null, o.c.name), h("b", null, pwPct(o.p)));
      box.replaceChildren(...[
        h("div", { class: "pw-top" }, h("div", { class: "pw-num" }, h("strong", null, sc.toFixed(1)), h("span", null, "分", h("small", null, `碰到同階段一般的盤，贏 ${pwPct(pwSig(z - P.sm[st.k]))}`))),
          h("div", { class: "pw-seg" }, segCtl("跟哪個階段比", P.bk.slice(2).map(([b, t]) => [b, t.replace(" 階段後", " 後")]), st.k, (b) => { st.k = b; draw(); }),
            av != null && !lvs.indexOf(st.lv) ? h("p", { class: "xs muted" }, `大家玩這套，這個階段平均 ${av.toFixed(1)} 分。5 分＝全部人的平均。`) : null)),
        lvs.length > 1 ? h("div", { class: "pw-lv", role: "group", "aria-label": "看幾等的盤" }, lvs.map((l) => h("button", { type: "button", "aria-pressed": String(l === st.lv), onclick: () => { st.lv = l; base = pwLvBase(c, x, l); st.b = base.map((u) => [...u]); draw(); } }, h("span", null, l + " 等"), h("b", null, pwScore(P, pwZ(P, pwLvBase(c, x, l)), st.k).toFixed(1), h("small", null, " 分"))))) : null,
        !st.lv ? h("p", { class: "small pw-step" }, "現在算的是換到最後的盤，對手用 5-5～5-6 的強度，按上面的等級回到原本這套。") : pb || lt ? h("p", { class: "small pw-step" }, [pb ? `${st.lv} 等：${inn.length ? "補 " + nms(inn) : "棋子不變"}${gone.length ? "，拿掉 " + nms(gone) : ""}。` : "", lt ? (lt[0] >= 0.95 ? `大多在 ${lt[1]} 上 ${st.lv} 等。` : `${pwPct(lt[0])} 的場有上到 ${st.lv} 等，大多在 ${lt[1]}。`) : ""].join("")) : null,
        h("div", { class: "pw-bd" }, st.b.map((u, n) => { const added = n >= base.length, cost = CH[u[0]].cost, topS = cost <= 3 ? 3 : 2; return h("button", { type: "button", class: "pw-u" + (added ? " add" : "") + (u[1] !== base[n]?.[1] || u[0] !== base[n]?.[0] ? " chg" : ""), title: added ? "點一下拿掉" : "點一下換星級", "aria-label": `${champName(u[0])} ${u[1]} 星，${added ? "點一下拿掉" : "點一下換星級"}`,
            onclick: () => { st.b = added ? st.b.filter((y) => y !== u) : st.b.map((y) => y === u ? [y[0], y[1] >= topS ? 1 : y[1] + 1, y[2]] : y); draw(); } }, h("span", { class: "pw-s" }, "★".repeat(u[1])), icon("champion", u[0], "sm"), h("span", { class: "pw-it" }, u[2].slice(0, 3).map((i) => icon("item", i, "xs")))); }),
          chg ? h("button", { type: "button", class: "btn ghost xs", onclick: () => { st.b = base.map((u) => [...u]); draw(); } }, "還原") : null),
        h("p", { class: "xs muted" }, `星級是過半的人做得到的。點棋子可以換星級，分數會跟著變。`),
        h("div", { class: "pw-2" }, h("div", null, h("h5", null, st.lv ? `${st.lv} 等先補什麼` : "這張盤先補什麼"), ups.length ? h("div", { class: "pw-ups" }, ups.slice(0, 5).map((u) => upBtn(u, u.t === "swap" ? `換掉${champName(u.o)}，${pwPct(u.r)} 的盤有放` : `${pwPct(u.r)} 的人有做到`))) : h("p", { class: "small muted" }, lvs[li + 1] ? "這個等級差不多滿了，直接拉人口。" : "差不多滿了。")),
          h("div", null, h("h5", null, "再多一格放誰"), adds.length ? h("div", { class: "pw-ups" }, adds.slice(0, 5).map((a) => h("div", { class: "pw-add" }, upBtn({ t: "add", k: a.k, s: 1, z: a.one }, "放一星"), a.two != null ? upBtn({ t: "add", k: a.k, s: 2, z: a.two }, a.r2 >= 0.1 ? `${pwPct(a.r2)} 的人有二星` : "很少人做到") : null))) : h("p", { class: "small muted" }, "再加棋子加不了多少。"))),
        opp.length ? h("div", { class: "pw-vs" }, h("h5", null, "這樣打得贏誰"), h("p", { class: "xs muted" }, `對手也算成形的盤，% 是你贏的機率。改上面的星級、加棋子，這裡會跟著變。`),
          h("div", { class: "pw-2" }, h("div", null, h("small", null, "最好打"), opp.slice(0, 5).map(nm)), h("div", null, h("small", null, "最難打"), opp.slice(-5).reverse().map(nm)))) : null].filter(Boolean));
    };
    draw(); return out;
  }
  function renderPower(hsh) {
    const v = toolView("powerv", "pwp"); navCur("#power");
    withWiki(v, "強勢期", pow19, () => {
      const P = pow19(), rows = D.comps.filter((c) => c.tier && !c.hidden && P.c[c.id] && P.c[c.id].src === c.id && P.c[c.id].n >= 20).map((c) => ({ c, x: P.c[c.id], say: pwSay(P, P.c[c.id]) }));
      const av = (x, bs) => { let s = 0, n = 0; for (const b of bs) if (x.wr[b]) { s += x.wr[b][0] * x.wr[b][1]; n += x.wr[b][1]; } return n ? s / n : 0.5; };
      const sorts = { tier: (a, b) => TORD(a.c) - TORD(b.c), early: (a, b) => av(b.x, ["2", "3"]) - av(a.x, ["2", "3"]), mid: (a, b) => av(b.x, ["4a", "4b"]) - av(a.x, ["4a", "4b"]), late: (a, b) => av(b.x, ["5a", "5b", "6"]) - av(a.x, ["5a", "5b", "6"]) };
      const draw = () => {
        const list = rows.slice().sort(sorts[PWS.sort]);
        const val = Object.keys(P.u).filter((k) => CH[k] && CH[k].cost >= 4).map((k) => ({ k, a: pwZ(P, [[k, 1, []]]), b: pwZ(P, [[k, 2, []]]) })).sort((x, y) => y.b - x.b);
        v.replaceChildren(h("p", { class: "ed-back" }, h("a", { href: "#tierlist" }, "← 回 T 度表")), h("h2", null, "強勢期"),
          h("p", { class: "tool-lead" }, "每套在哪個階段打贏幾成。顏色越深的那段就是要贏的時候，淺的那段輸了不用慌。"),
          h("div", { class: "pw-bar" }, segCtl("排序", [["tier", "照評級"], ["early", "2、3 階段強"], ["mid", "4 階段強"], ["late", "5 階段後強"]], PWS.sort, (s) => { PWS.sort = s; draw(); }), h("p", { class: "xs muted pw-key" }, h("i", { class: "s3" }), "56% 以上", h("i", { class: "s2" }), "53% 以上", h("i", { class: "m" }), "差不多", h("i", { class: "w2" }), "47% 以下", h("i", { class: "w3" }), "44% 以下")),
          h("div", { class: "pw-tw", tabindex: "0", role: "region", "aria-label": "各陣容各階段勝率" }, h("table", { class: "pw-t" }, h("thead", null, h("tr", null, h("th", { scope: "col" }, "陣容"), P.bk.map(([, t]) => h("th", { scope: "col" }, t)), h("th", { scope: "col", class: "pw-ml" }, "要贏的時候"))),
            h("tbody", null, list.map(({ c, x, say }) => h("tr", null, h("th", { scope: "row" }, h("a", { href: "#" + slug(c.id), onclick: () => track("power", c.id) }, h("i", { class: "tl t-" + c.tier }, c.tier), icon("champion", compIcon(c), "xs"), h("span", null, c.name))),
              P.bk.map(([b]) => { const y = x.wr[b], ok = x.n >= 20 && y && y[1] >= 25; return h("td", { class: ok ? pwCls(y[0]) : "na", title: y ? `${y[1]} 次對戰` : "" }, ok ? pwPct(y[0]) : "—"); }), h("td", { class: "pw-ml" }, say?.must || "場數不夠")))))),
          t5List(),
          h("h3", null, "多放這隻，盤面加幾分"),
          h("p", { class: "small muted" }, "只算這隻自己（含專屬羈絆），不含一起開到的羈絆和身上的裝。1 分的差距大約是 73% 對 27%，2 分是 88% 對 12%。"),
          h("div", { class: "pw-vals" }, [7, 5, 4].map((cost) => h("section", null, h("h4", null, `${cost} 費`), h("ol", null, val.filter((x) => CH[x.k].cost === cost).map((x) => h("li", null, icon("champion", x.k, "sm"), h("b", null, champName(x.k), P.few.includes(x.k) ? h("small", { class: "few" }, "樣本少") : null), h("span", null, h("small", null, "★"), pwN1(x.a / P.pt)), h("span", { class: "two" }, h("small", null, "★★"), pwN1(x.b / P.pt)))))))),
          h("details", { class: "small clb-tips" }, h("summary", null, "怎麼算的"), h("ul", null,
            h("li", null, `資料：${P.label}，${P.games.toLocaleString()} 場高手對局裡 ${P.fights.toLocaleString()} 次對戰，每一次都有雙方完整的盤面、裝備和輸贏。`),
            h("li", null, "勝率已經扣掉「高手本來就比較會贏」的部分，所以 50% 就是平均。場數少的會往 50% 靠；不到 20 場高手對局的不寫。"),
            h("li", null, "分數是拿這些對戰去估：每隻棋子幾星、帶幾件裝、開幾個羈絆，各值多少。5 分是那個階段所有人的平均，兩張盤差幾分就能換成勝率。"),
            h("li", null, `準不準：拿沒看過的對局來猜輸贏，猜對 ${pwPct(P.acc)}。站位、增幅、剋制沒算，所以不會到九成。`),
            h("li", null, "同一種盤的強度跟版本走，更新 T 度表的時候會一起重算。"))));
      };
      draw();
    });
  }
  // ── ILLBEATS 計算器（站主 2026-12-09「在弄一個illbeats計算器，判斷這個版面麼調整傷害才能最大化」；
  //    問「生命要怎麼算」時站主答「坦越久不是也能讓傷害變高嗎，你要算是怎麼分配傷害可以最高」；掉金不算；直接上正式站）
  // 算法：一場戰鬥打出去的總傷害 ≈ 全隊輸出 × 撐的時間，撐的時間跟全隊生命成正比 → 分數 =（1＋輸出加成）×（1＋生命加成）。
  //   輸出加成：每隻的輸出佔比 ×（這隻吃到的物攻或法強 % ÷（1＋身上裝備原本的 %））；生命加成：每隻的最大生命佔比 × 吃到的生命 %。
  //   ILLBEATS 棋子（含帶徽章的）吃全額，其他隊友吃一半；4 人以上 ×1.5。每格最多 10 分貝，把所有分法都算一遍取最高。
  const IB_DB = { HP: [1.8, 3.6, 5.2, 6.8, 8.4, 10, 11.6, 13.2, 14.6, 16], AD: [3.5, 7, 10.2, 13.4, 16.2, 19, 21.5, 24, 26, 28], AP: [3.2, 6.4, 9.4, 12.4, 14.9, 17.4, 19.7, 22, 24, 26] };
  const IB_U = {"Elise":[700,"TAP"],"Kennen":[700,"TAP"],"Katarina":[650,"BAP"],"Gnar":[500,"CMIX"],"Taric":[700,"TAP"],"Neeko":[500,"CAP"],"Yunara":[500,"CAD"],"Ziggs":[500,"CAP"],"Kayn":[650,"BAD"],"Zoe":[500,"CAP"],"Kobuko":[700,"TAP"],"Olaf":[650,"TAD"],"Varus":[500,"CAD"],"Lillia":[700,"TAP"],"Sett":[700,"TAD"],"Ezreal":[550,"CAD"],"Illaoi":[950,"TAP"],"Karthus":[550,"CAP"],"Camille":[750,"BAD"],"Gragas":[950,"TAP"],"Qiyana":[750,"BAD"],"Annie":[900,"TAP"],"Tristana":[550,"CAD"],"Lux":[550,"CAP"],"Samira":[550,"CAD"],"Seraphine":[700,"CAP"],"RenataGlasc":[550,"CAP"],"Nasus":[950,"TAP"],"Ashe":[550,"CAD"],"Jax":[750,"BAP"],"Lucian":[550,"CAD"],"Renekton":[950,"TAD"],"Lulu":[550,"CAP"],"Evelynn":[850,"BAP"],"KaiSa":[650,"CAD"],"Galio":[1100,"TAP"],"KSante":[1100,"TAD"],"Senna":[650,"CAD"],"Bard":[650,"CAP"],"Briar":[850,"CAD"],"Braum":[1100,"TAP"],"Swain":[1100,"TAP"],"Syndra":[650,"CAP"],"Tibbers":[1100,"TAD"],"Viego":[850,"BAD"],"Ekko":[1100,"TAP"],"Draven":[650,"CAD"],"Amumu":[1200,"TAP"],"Malzahar":[800,"CAP"],"Alistar":[1400,"TAP"],"Alune":[800,"CAP"],"Kayle":[850,"CAP"],"Xayah":[850,"CAD"],"Jinx":[850,"CAD"],"Shyvana":[1300,"TAP"],"Wukong":[1350,"TAD"],"Yuumi":[850,"CAP"],"Zac":[1300,"TAP"],"Mel":[850,"CAP"],"Aurora":[850,"CAP"],"Vayne":[850,"CAD"],"Locke":[1050,"CAP"],"Jhin":[804,"CAD"],"Yone":[1150,"BAD"],"Yasuo":[1100,"BAD"],"Thresh":[1200,"TAP"],"Yorick":[1300,"TAP"],"Graves":[1100,"BAD"],"Garen":[1300,"TAD"],"Ahri":[850,"CAP"],"Leona":[1300,"TAP"],"Aphelios":[900,"CAD"],"NunuWillump":[1200,"CAP"],"Taliyah":[950,"CAP"],"Nidalee":[1200,"BAP"],"MissFortune":[900,"CAD"],"Zeri":[900,"CAD"],"Vladimir":[1150,"BAP"],"Teemo":[900,"CAP"],"LeeSin":[1300,"BAD"],"Pyke":[1200,"BAD"],"Janna":[900,"CAP"],"Vi":[1200,"BAD"],"DrMundo":[1300,"TAP"],"TwistedFate":[900,"CAP"],"Rell":[1400,"TAP"],"Gwen":[1200,"BAP"],"AkaliKDA":[1200,"CAD"],"AkaliTrueDamage":[1200,"BAP"],"Mordekaiser":[1250,"BAP"],"BaronNashor":[2500,"BAD"],"Smeech":[1300,"CAD"],"Sona":[1400,"CAP"],"Rakan":[1450,"CAP"]};   // 一星生命、定位（T 坦／B 鬥士／C 輸出 ＋ AD／AP／MIX）
  // 成裝：ad／ap 物攻法強 %、hp 固定生命、pct 最大生命 %（S19 正式服 19.1）
  const IB_IT = { Deathblade: { ad: 60 }, GiantSlayer: { ad: 15, ap: 15 }, HextechGunblade: { ad: 20, ap: 20 }, SpearOfShojin: { ad: 18, ap: 18 }, InfinityEdge: { ad: 35 },
    GuinsoosRageblade: { ap: 10 }, VoidStaff: { ap: 35 }, KrakensFury: { ad: 10 }, NashorsTooth: { ap: 15, hp: 150 }, LastWhisper: { ad: 15 }, ArchangelsStaff: { ap: 30 },
    Crownguard: { ap: 10, hp: 150 }, IonicSpark: { ap: 15, hp: 350 }, JeweledGauntlet: { ap: 35 }, BlueBuff: { ad: 15, ap: 15 }, SpiritVisage: { hp: 300 },
    GargoyleStoneplate: { hp: 100 }, SteadfastHeart: { hp: 250 }, WarmogsArmor: { hp: 550, pct: 18 }, StrikersFlail: { hp: 150 }, RabadonsDeathcap: { ap: 60 },
    Bloodthirster: { ad: 15, ap: 15 }, SunfireCape: { hp: 150, pct: 8 }, ThiefsGloves: { hp: 150 }, EdgeOfNight: { ad: 10, ap: 10 }, SteraksGage: { ad: 45, hp: 300 },
    TitansResolve: { pct: 15 }, Morellonomicon: { ap: 20, hp: 150 }, BrambleVest: { pct: 6 }, DragonsClaw: { pct: 6 }, Evenshroud: { hp: 250 },
    RedBuff: {}, HandOfJustice: {}, ProtectorsVow: {}, AdaptiveHelm: {}, Quicksilver: {} };
  const IB_DMG_ITEM = (k) => { const x = IB_IT[k]; return !!x && ((x.ad || 0) + (x.ap || 0) >= 20 || ["GuinsoosRageblade", "KrakensFury", "LastWhisper", "RedBuff", "StrikersFlail", "HandOfJustice"].includes(k)); };
  const ibIsIll = (u) => (CH[u.key]?.traits || []).includes("ILLBEATS") || (u.items || []).includes("ILLBEATSEmblem");
  // 預設輸出佔比：坦 0.15、鬥士 0.5、帶輸出裝的後排 1（沒裝的 0.4）；每件輸出裝 +75%；星級 1／1.8／3.2
  // 生命佔比照前後排加權（Fable 5.2 建議）：坦 1、鬥士 0.7、後排 0.15 —— 撐得久靠的是前排
  const ibAutoW = (u) => { const r = IB_U[u.key]?.[1] || "CAD"; const n = (u.items || []).filter(IB_DMG_ITEM).length;
    const base = r[0] === "T" ? 0.15 : r[0] === "B" ? 0.5 : n ? 1 : 0.4;   // 沒帶輸出裝的後排（例：沒裝的悠咪）算 0.4
    return base * (1 + 0.75 * n) * [1, 1.8, 3.2][(u.star || 1) - 1]; };
  function ibModel(board, k = 1) {
    const n = new Set(board.filter(ibIsIll).map((u) => u.key)).size;
    const dB = n >= 4 ? 18 : n === 3 ? 16 : n === 2 ? 10 : 0, mul = n >= 4 ? 1.5 : 1;
    const us = board.map((u) => {
      const it = (u.items || []).map((k) => IB_IT[k]).filter(Boolean), s = (k) => it.reduce((a, x) => a + (x[k] || 0), 0);
      const r = IB_U[u.key]?.[1] || "CAD", typ = r.slice(1);
      const hp = ((IB_U[u.key]?.[0] || 800) * [1, 1.8, 3.24][(u.star || 1) - 1] + s("hp")) * (1 + s("pct") / 100);
      const hw = hp * (r[0] === "T" ? 1 : r[0] === "B" ? 0.7 : 0.15);
      return { u, ill: ibIsIll(u), typ, w: u.w != null ? u.w : ibAutoW(u), ad: s("ad"), ap: s("ap"), pct: s("pct"), hp, hw };
    });
    const W = us.reduce((a, x) => a + x.w, 0) || 1, H = us.reduce((a, x) => a + x.hw, 0) || 1;
    const val = (ch, d) => d ? IB_DB[ch][d - 1] * mul / 100 : 0;
    const score = (h_, a, p) => {
      let gd = 0, gh = 0;
      for (const x of us) {
        const sh = x.ill ? 1 : 0.5;
        const ga = val("AD", a) * sh / (1 + x.ad / 100), gp = val("AP", p) * sh / (1 + x.ap / 100);
        gd += x.w / W * (x.typ === "AD" ? ga : x.typ === "AP" ? gp : (ga + gp) / 2);
        gh += x.hw / H * val("HP", h_) * sh / (1 + x.pct / 100);
      }
      return { h: h_, a, p, gd, gh, s: (1 + gd) * Math.pow(1 + gh, k) - 1 };
    };
    const all = [];
    for (let a = 0; a <= 10; a++) for (let p = 0; p <= 10; p++) { const h_ = dB - a - p; if (h_ >= 0 && h_ <= 10) all.push(score(h_, a, p)); }
    all.sort((x, y) => y.s - x.s);
    // 不分配時遊戲自動補：生命 → 物攻 → 法強，每格補到 10
    const auto = (() => { let r = dB; const h_ = Math.min(10, r); r -= h_; const a = Math.min(10, r); r -= a; return score(h_, a, Math.min(10, r)); })();
    const dmgOnly = all.slice().sort((x, y) => y.gd - x.gd || y.s - x.s)[0];
    return { n, dB, mul, us, all, auto, dmgOnly, W, H };
  }
  const IBS = { comp: "", lv: "", board: [], q: "", pickOpen: false, open: -1, k: 1 };
  function ibComps() {
    return D.comps.filter((c) => c.boards && !c.hidden && ["ready", "custom", "branch", "variant"].includes(c.status) &&
      Object.values(c.boards).some((b) => b?.units && new Set(b.units.filter((u) => u.key && ibIsIll(u)).map((u) => u.key)).size >= 2));
  }
  // S＝狀態（完整計算器用 IBS；陣容頁嵌進去的每套各自一份）；id 可以直接給陣容物件
  const ibIllN = (b) => new Set((b?.units || []).filter((u) => u.key && ibIsIll(u)).map((u) => u.key)).size;
  function ibLoadComp(id, lv, S = IBS) {
    const c = id && typeof id === "object" ? id : D.comps.find((x) => x.id === id); S.comp = c?.id || ""; S.cObj = c || null; S.open = -1; S.mix = null;
    if (!c) { S.board = []; return; }
    const lvs = ["lv8", "lv9", "lv10", "lv7", "lv6", "lv5"].filter((l) => c.boards[l]?.units?.length && (!S.emb || ibIllN(c.boards[l]) >= 2));
    S.lv = lv && lvs.includes(lv) ? lv : lvs[0] || "";
    S.board = (c.boards[S.lv]?.units || []).filter((u) => u.key && CH[u.key]).map((u) => ({ key: u.key, star: u.star || 1, items: (u.items || []).slice() }));
  }
  function ibMixer(M, best, pc, f2, stat, NEAR, S = IBS) {
    let m = S.mix;
    if (!m || m.dB !== M.dB) m = S.mix = { h: best.h, a: best.a, p: best.p, dB: M.dB };
    const res = h("div", { class: "ibc-mres" });
    const vals = {};
    const find = () => M.all.find((r) => r.h === m.h && r.a === m.a && r.p === m.p);
    const calc = () => {
      res.textContent = "";
      const used = m.h + m.a + m.p, left = M.dB - used;
      // 沒分完的照遊戲順序自動補（生命 → 物攻 → 法強）
      let r_ = left, H_ = m.h, A_ = m.a, P_ = m.p;
      const add = (x) => { const d = Math.min(10 - x, r_); r_ -= d; return x + d; };
      H_ = add(H_); A_ = add(A_); P_ = add(P_);
      const r = M.all.find((x) => x.h === H_ && x.a === A_ && x.p === P_);
      const rank = M.all.indexOf(r) + 1;
      if (left) res.append(h("p", { class: "small" }, `還有 ${left} 分貝沒分，遊戲開打前會自動補成 生命 ${H_}・物攻 ${A_}・法強 ${P_}。`));
      res.append(
        h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t" }, h("tbody", null,
          h("tr", null, h("th", null, "格子"), h("th", null, "分貝"), h("th", null, "ILLBEATS 棋子"), h("th", null, "其他隊友")),
          [["生命", H_, "HP", "最大生命"], ["物攻", A_, "AD", "物攻"], ["法強", P_, "AP", "法強"]].map(([t, n, K, u]) => h("tr", null, h("td", null, t), h("td", null, n), h("td", null, n ? `+${f2(stat(K, n))} ${u}` : "—"), h("td", null, n ? `+${f2(stat(K, n) / 2)} ${u}` : "—")))))),
        h("p", { class: "small" }, `全隊輸出 +${pc(r.gd)}、前排坦度 +${pc(r.gh)} → 總傷害 `, h("b", null, "+" + pc(r.s)), `，在 ${M.all.length} 種分法裡排第 ${rank}`,
          rank === 1 ? "（就是最佳）" : best.s - r.s < NEAR ? `（跟最佳差 ${pc((1 + best.s) / (1 + r.s) - 1)}，差不多）` : `（比最佳少 ${pc(1 - (1 + r.s) / (1 + best.s))}）`));
    };
    const sl = (key, label, cls) => {
      const out = h("b", { class: "mdc-sv" }, m[key] + " 分貝");
      const inp = h("input", { type: "range", min: 0, max: 10, step: 1, value: m[key], "aria-label": label, class: "ibc-r " + cls,
        oninput: (e) => { let v = +e.target.value; const other = m.h + m.a + m.p - m[key];
          m[key] = v; out.textContent = v + " 分貝";
          // 總分貝超過上限：從另外兩格比較多的那格扣回來（拉一格時另一格會自動讓出來）
          let over = m.h + m.a + m.p - M.dB;
          while (over > 0) { const o2 = ["h", "a", "p"].filter((k) => k !== key).sort((x, y) => m[y] - m[x])[0]; m[o2]--; over--; }
          for (const k of ["h", "a", "p"]) if (vals[k] && k !== key) { vals[k].value = m[k]; vals[k].previousSibling.textContent = m[k] + " 分貝"; }
          calc(); } });
      vals[key] = inp;
      return h("label", { class: "mdc-sl" }, h("span", { class: "small" }, label), out, inp);
    };
    const reset = (r) => { m.h = r.h; m.a = r.a; m.p = r.p; for (const k of ["h", "a", "p"]) { vals[k].value = m[k]; vals[k].previousSibling.textContent = m[k] + " 分貝"; } calc(); };
    calc();
    return h("div", { class: "ibc-mixer" },
      h("p", { class: "small" }, `一共 ${M.dB} 分貝，每格最多 10。拉拉看不同分法差多少（超過上限時，另外兩格多的那格會自動讓出來）：`),
      h("div", { class: "mdc-sls" }, sl("h", "生命", "ibc-hp"), sl("a", "物攻", "ibc-ad"), sl("p", "法強", "ibc-ap")),
      h("div", { class: "sm-row" }, h("button", { type: "button", class: "chip", onclick: () => reset(best) }, "改回傷害最大的分法"), h("button", { type: "button", class: "chip", onclick: () => reset(M.auto) }, "改成遊戲自動補的")),
      res);
  }
  function ibView() {
    let v = $("#illbeatsv");
    if (!v) { v = h("article", { id: "illbeatsv", class: "detail block smc ibc", hidden: true }); $("#detail").after(v); }
    return v;
  }
  // 畫計算器本體（emb＝嵌在陣容頁：不放選陣容，只列有 2 隻以上 ILLBEATS 的等級）
  function ibDraw(body, S, emb) {
    const pc = (x) => (x * 100).toFixed(1) + "%";
    let st = 0; const hd = (t) => stepH(++st, t);
    const draw = () => {
      body.textContent = ""; st = 0;
      if (!emb) body.append(hd("選陣容或自己排"), smcPicker(() => draw(), S, (id) => ibLoadComp(id, undefined, S), ibComps, () => { S.comp = ""; S.cObj = null; S.board = []; }, "不選，自己排"));
      const c = S.cObj || D.comps.find((x) => x.id === S.comp);
      if (c) { const lvs = ["lv5", "lv6", "lv7", "lv8", "lv9", "lv10"].filter((l) => c.boards[l]?.units?.length && (!emb || ibIllN(c.boards[l]) >= 2));
        if (lvs.length > 1) body.append(h("div", { class: "sm-row ibc-lv" }, h("span", { class: "small" }, "用哪一等的盤："), lvs.map((l) => h("button", { type: "button", class: "chip" + (l === S.lv ? " on" : ""), "aria-pressed": l === S.lv ? "true" : "false", onclick: () => { ibLoadComp(c, l, S); draw(); } }, l.slice(2) + " 等")))); }
      // 盤面：每隻可以改星級、裝備、ILLBEATS 徽章、輸出佔比
      const M = ibModel(S.board, S.k);
      const unitRow = (x, i) => {
        const u = x.u, open = S.open === i;
        return h("div", { class: "ibc-u" + (x.ill ? " ill" : "") },
          h("div", { class: "ibc-uh" },
            icon("champion", u.key, "sm"), h("b", null, champName(u.key)),
            h("button", { type: "button", class: "chip ibc-star", title: "切換星級", onclick: () => { u.star = (u.star || 1) % 3 + 1; draw(); } }, "★".repeat(u.star || 1)),
            h("span", { class: "ibc-its" }, (u.items || []).map((k) => h("button", { type: "button", class: "ibc-x", title: itemName(k) + "（點一下拿掉）", "aria-label": "拿掉" + itemName(k), onclick: () => { u.items = u.items.filter((y) => y !== k); draw(); } }, icon("item", k, "xs")))),
            x.ill ? h("span", { class: "ibc-tag" }, "ILLBEATS") : null,
            h("span", { class: "xs muted" }, `輸出 ${pc(x.w / M.W)}・坦度 ${pc(x.hw / M.H)}`),
            h("button", { type: "button", class: "chip", "aria-expanded": open ? "true" : "false", onclick: () => { S.open = open ? -1 : i; draw(); } }, open ? "收起" : "改"),
            h("button", { type: "button", class: "chip", title: "拿掉這隻", "aria-label": "拿掉" + champName(u.key), onclick: () => { S.board.splice(i, 1); S.open = -1; draw(); } }, "✕")),
          open ? h("div", { class: "ibc-ed" },
            h("label", { class: "sm-row small" }, `輸出佔比（自動估的是 ${ibAutoW({ key: u.key, star: u.star, items: u.items }).toFixed(2)}，數字越大＝這隻打越多）`,
              h("input", { type: "number", min: 0, max: 20, step: 0.05, value: (u.w != null ? u.w : ibAutoW(u)).toFixed(2), class: "mdc-num", "aria-label": "輸出佔比",
                onchange: (e) => { u.w = Math.max(0, +e.target.value || 0); draw(); } }),
              u.w != null ? h("button", { type: "button", class: "chip", onclick: () => { delete u.w; draw(); } }, "改回自動") : null),
            h("div", { class: "small" }, "加裝備（最多 3 件，ILLBEATS 徽章也在裡面）："),
            h("div", { class: "mdc-itl" }, ["ILLBEATSEmblem", ...Object.keys(IB_IT)].filter((k) => !(u.items || []).includes(k)).map((k) =>
              h("button", { type: "button", class: "mdc-it", disabled: (u.items || []).length >= 3 || null, onclick: () => { u.items = [...(u.items || []), k].slice(0, 3); draw(); } }, icon("item", k, "xs"), h("span", null, itemName(k)))))) : null);
      };
      const pick = champPicker(S, (k) => { S.board.push({ key: k, star: 2, items: [] }); draw(); });
      body.append(hd(`盤面（${S.board.length} 隻，ILLBEATS ${M.n} 隻）`),
        S.board.length ? h("div", { class: "ibc-board" }, M.us.map(unitRow)) : h("p", { class: "muted small" }, "還沒有棋子。上面選陣容，或按「加棋子」自己選。"),
        pick);
      body.append(hd("分貝怎麼分"));
      if (M.dB === 0) body.append(h("p", { class: "mdc-verdict bad" }, "盤上 ILLBEATS 不到 2 隻（伊羅旖、布郎姆、達瑞文、悠咪，或帶 ILLBEATS 徽章的），沒有分貝可以分。"));
      else {
        const best = M.all[0], A = M.auto, D0 = M.dmgOnly;
        const same = (x, y) => x.h === y.h && x.a === y.a && x.p === y.p;
        const mix = (r) => [["生命", r.h, "hp"], ["物攻", r.a, "ad"], ["法強", r.p, "ap"]].map(([t, n, k]) => h("span", { class: "ibc-mx ibc-" + k + (n ? "" : " zero") }, t, " ", h("b", null, n)));
        // 站主 2026-12-09「他不是分配8點ad+8%喔，他數值是有小數點的」：每格旁邊直接寫實際給多少（照每分貝的表，4 人 ×1.5，其他隊友一半）
        const f2 = (x) => String(Math.round(x * 1000) / 1000).replace(/\.?0+$/, "") + "%";
        const stat = (k, n) => n ? IB_DB[k][n - 1] * M.mul : 0;
        const bars = (r) => [["生命", r.h, "hp"], ["物攻", r.a, "ad"], ["法強", r.p, "ap"]].map(([t, n, k]) => h("div", { class: "ibc-bar" }, h("span", { class: "xs" }, t), h("span", { class: "ibc-trk" }, h("span", { class: "ibc-fill ibc-" + k, style: `width:${n * 10}%` })), h("b", null, n, " 分貝")));
        const statLine = (r) => [["生命", r.h, "HP", "最大生命"], ["物攻", r.a, "AD", "物攻"], ["法強", r.p, "AP", "法強"]];
        const kSel = h("select", { "aria-label": "生命換算", onchange: (e) => { S.k = +e.target.value; draw(); } }, [[1, "前排撐多久、後排就打多久（1 倍）"], [0.5, "對面爆發很高，前排撐不久（0.5 倍）"]].map(([v_, t]) => { const o = h("option", { value: v_ }, t); if (v_ === S.k) o.selected = true; return o; }));
        const NEAR = 0.003, near = M.all.filter((r) => best.s - r.s < NEAR);   // 總傷害差不到 0.3% 算差不多
        body.append(h("p", { class: "small" }, `${M.n} 隻 ILLBEATS：${M.dB} 分貝`, M.mul > 1 ? "，混音 +50%" : "", "。每格最多 10 分貝，掉金不算。"),
          h("label", { class: "sm-row small ibc-k" }, "生命怎麼換成傷害：", kSel),
          h("div", { class: "ibc-best" }, h("div", { class: "ibc-bt" }, "傷害最大的分法"), h("div", { class: "ibc-bars" }, bars(best)),
            h("p", { class: "small" }, `換算成整隊：全隊輸出 +${pc(best.gd)}、前排坦度 +${pc(best.gh)} → 一場打出去的總傷害 +${pc(best.s)}`),
            near.length > 1 ? h("p", { class: "xs muted" }, `有 ${near.length} 種分法總傷害差不到 0.3%，其實都差不多，照順手的分就好（下表標「差不多」的）。`) : null,
            !same(A, best) ? h("p", { class: "small" }, "不自己分的話遊戲會自動補成 ", mix(A), `（總傷害 +${pc(A.s)}），照上面分多 ${pc((1 + best.s) / (1 + A.s) - 1)}。`) : h("p", { class: "small" }, "跟遊戲自動補的一樣，不用特別調。")),
          !same(D0, best) ? h("p", { class: "xs muted" }, "只看輸出不管生命的話是 ", mix(D0), `（輸出 +${pc(D0.gd)}、坦度 +${pc(D0.gh)}，總傷害 +${pc(D0.s)}）。`) : null,
          h("table", { class: "wk-tip-t ibc-top" }, h("tbody", null, h("tr", null, h("th", null, "名次"), h("th", null, "分法"), h("th", null, "輸出"), h("th", null, "坦度"), h("th", null, "總傷害")),
            M.all.slice(0, 6).map((r, i) => h("tr", { class: i ? null : "on" }, h("td", null, i + 1), h("td", null, mix(r)), h("td", null, "+" + pc(r.gd)), h("td", null, "+" + pc(r.gh)), h("td", null, h("b", null, "+" + pc(r.s)), best.s - r.s < NEAR && i ? h("span", { class: "xs muted" }, " 差不多") : null))))),
          // 自己拉拉看（站主 2026-12-09「弄個表讓大家可以自己拉」「我說可以拉是illbeats」）：拉的時候只重算結果，拉桿不重畫
          hd("自己拉拉看"), ibMixer(M, best, pc, f2, stat, NEAR, S),
          // 具體數字（站主 2026-12-09「給出具體數字在下面收起來作為補充」）
          h("details", { class: "small clb-tips ibc-detail" }, h("summary", null, "具體數字（補充）：傷害最大的分法每隻拿到多少"),
            h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t" }, h("tbody", null,
              h("tr", null, h("th", null, "格子"), h("th", null, "分貝"), h("th", null, "ILLBEATS 棋子"), h("th", null, "其他隊友")),
              statLine(best).map(([t, n, K, u]) => h("tr", null, h("td", null, t), h("td", null, n), h("td", null, n ? `+${f2(stat(K, n))} ${u}` : "—"), h("td", null, n ? `+${f2(stat(K, n) / 2)} ${u}` : "—")))))),
            h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t" }, h("tbody", null,
              h("tr", null, h("th", null, "棋子"), h("th", null, "輸出佔比"), h("th", null, "坦度佔比"), h("th", null, "拿到的生命"), h("th", null, "拿到的物攻"), h("th", null, "拿到的法強"), h("th", null, "裝備原本的物攻／法強")),
              M.us.map((x) => { const sh = x.ill ? 1 : 0.5;
                return h("tr", null, h("td", null, champName(x.u.key), x.ill ? "（ILLBEATS）" : ""), h("td", null, pc(x.w / M.W)), h("td", null, pc(x.hw / M.H)),
                  h("td", null, best.h ? "+" + f2(stat("HP", best.h) * sh) : "—"), h("td", null, best.a ? "+" + f2(stat("AD", best.a) * sh) : "—"), h("td", null, best.p ? "+" + f2(stat("AP", best.p) * sh) : "—"),
                  h("td", null, `${x.ad}%／${x.ap}%`)); })))),
            h("p", { class: "xs muted" }, "物理的棋子只吃物攻、魔法的只吃法強；身上原本的 % 越多，同樣的 % 多出來的傷害比例越小。")));
      }
      body.append(h("details", { class: "small clb-tips" }, h("summary", null, "怎麼算的（前提）"), h("ul", null,
        h("li", null, "一場打出去的總傷害 ≈ 全隊每秒輸出 × 撐的時間，撐的時間看前排坦度，所以分數是（1＋輸出加成）×（1＋坦度加成）。生命分太少前排先倒、後排打不完；分太多又沒輸出。這裡找兩邊乘起來最大的分法。對面爆發很高時前排多的血撐不了多久，可以把上面的「生命怎麼換成傷害」改成 0.5 倍。"),
        h("li", null, "坦度加成照前後排算：坦的生命算 1、鬥士 0.7、後排 0.15（後排多血通常差不多也是一起倒）。"),
        h("li", null, "輸出加成：每隻的輸出佔比 × 這隻吃到的物攻或法強。身上已經有很多物攻／法強的（例：死神之刃、死亡之帽）多吃的比例會變小。物理的吃物攻、魔法的吃法強、混合的各算一半。"),
        h("li", null, "輸出佔比是估的：坦 0.15、鬥士 0.5、帶輸出裝的後排 1（沒帶的 0.4），每件輸出裝 +75%，二星 ×1.8、三星 ×3.2。覺得不準就按「改」自己調。"),
        h("li", null, "已經有的物攻／法強只算裝備，羈絆和增幅給的沒算，所以輸出那兩格可能稍微算高一點。"),
        h("li", null, "ILLBEATS 棋子（含帶徽章的）吃全額，其他隊友吃一半；4 隻以上混音 +50%（19.1D，12/8 改）。每分貝給多少看小百科 → 表格與機率 → ILLBEATS 混音器。"),
        h("li", null, "沒算的：攻速、暴擊、羈絆加成、對面是誰。掉金那格不算。"))));
    };
    draw();
    return body;
  }
  function renderIllbeats() {
    const v = ibView();
    navCur("#illbeats");
    v.textContent = "";
    const body = h("div");
    v.append(
      h("p", { class: "ed-back" }, h("a", { href: "#tierlist" }, "← 回 T 度表")),
      h("h2", null, "ILLBEATS 計算器"),
      h("p", { class: "tool-lead" }, "選陣容，或自己把棋子點進來，這裡會算混音器的分貝要怎麼分，整場打出去的傷害最高。坦撐得越久，後排就打得越久，所以生命也算進去。"),
      body);
    ibDraw(body, IBS, false);
  }
  // 陣容頁直接放 ILLBEATS 計算器（站主 2026-12-16「有ILLBEATS的陣容直接遷入ILLBEATS計算器」）：取代原本兌換表裡的混音器表；
  // 盤上有 2 隻以上 ILLBEATS（含徽章）的等級才列，預設用主圖那一等
  function illbeatsBox(c) {
    if (!S19 || !c?.boards) return null;
    const lvs = Object.keys(c.boards).filter((l) => ibIllN(c.boards[l]) >= 2);
    if (!lvs.length) return null;
    const S = { comp: "", lv: "", board: [], q: "", pickOpen: false, open: -1, k: 1, emb: true };
    const ml = mainLevel(c);
    ibLoadComp(c, ml && lvs.includes("lv" + ml) ? "lv" + ml : undefined, S);
    const body = h("div", { class: "ibc ibc-emb smc" });
    ibDraw(body, S, true);
    return h("div", { class: "small stack" },
      h("p", null, "這套的盤直接帶進來，可以改星級、裝備、加減棋子；改的只在這頁，不會動到盤。",
        h("a", { href: "#illbeats", onclick: () => { ibLoadComp(c, S.lv, IBS); } }, "開完整的 ILLBEATS 計算器 →")),
      body);
  }
  // 站主 2026-12-06「多此一舉不要有小工具個分類」：斯米奇計算器、回收再利用各自放在導覽列（「工具」群組裡）
  const navCur = (hr) => document.querySelectorAll(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === hr ? "true" : "false"));
  // ── 回收再利用計算機（站主 2026-12-06「把成裝可以拆成散件那個增幅…也要像斯米奇那樣可以選陣容然後有推薦裝備，選有哪些成裝，然後顯示可以合那些成裝，
  //    點了之後就少掉那兩個散件，然後顯示離推薦裝還差哪個散件，推薦的裝備要跟其他能合的裝備用不一樣的顏色並且排在前面，重要性越高排越前面」）
  // 增幅：回收再利用／回收再利用+，賣英雄時身上的完整道具拆回組件（棋手道具、徽章不拆）。
  // 推薦裝＝陣容主圖（九等→十等→八等…）上每隻帶的裝，跟陣容頁棋盤一樣（站主排的為準）。只算有合成表的一般成裝。
  // 重要性：主C ＞ 主坦 ＞ 副C ＞ 副坦 ＞ 第二副C ＞ 第三坦 ＞ 其他帶裝的；同一隻身上照高手持有次數多的先（itemModel 的三件套場數加總）。
  const SLV = { comp: "", rec: [], items: [], comps: [], built: [], q: "", hash: null };
  const slvRecipe = (k) => { const r = IT[k]?.recipe; return r && r.length === 2 ? r : null; };
  function slvView() {
    let v = $("#salvagev");
    if (!v) { v = h("article", { id: "salvagev", class: "detail block smc slv", hidden: true }); $("#detail").after(v); }
    return v;
  }
  function slvComps() {
    return D.comps.filter((c) => c.boards && !c.hidden && ["ready", "custom", "branch", "variant"].includes(c.status) && slvBoard(c).some((u) => (u.items || []).some(slvRecipe)));
  }
  function slvBoard(c) {
    const b = c?.boards || {}, lv = ["lv9", "lv10", "lv8", "lv7", "lv6", "lv5"].find((l) => b[l]?.units?.length);
    return lv ? b[lv].units.filter((u) => u.key && CH[u.key]) : [];
  }
  function slvLoadComp(id) {
    const c = D.comps.find((x) => x.id === id); SLV.comp = id || ""; SLV.rec = [];
    if (!c) return;
    const R = c.roles || {}, one = (x) => [].concat(x || [])[0];
    const order = [["主C", one(R.mainC) || c.carrier], ["主坦", one(R.tank)], ["副C", one(R.subC)], ["副坦", one(R.tank2)], ["第二副C", one(R.subC2)], ["第三坦", one(R.tank3)]];
    const us = slvBoard(c).filter((u) => (u.items || []).some(slvRecipe));
    const rank = (u) => { const i = order.findIndex(([, k]) => k === u.key); return i < 0 ? 99 : i; };
    us.sort((a, b) => rank(a) - rank(b));   // 同分照棋盤順序（sort 是穩定的）
    for (const u of us) {
      const hero = (c.itemModel || []).find((x) => x.key === u.key), fq = {};
      (hero?.builds || []).forEach((b) => (b.items || []).forEach((k) => { fq[k] = (fq[k] || 0) + (b.n || 0); }));
      (hero?.bis || []).forEach((k, i) => { fq[k] = (fq[k] || 0) + 3 - i; });
      const its = u.items.filter(slvRecipe).map((k, i) => [k, i]).sort((a, b) => (fq[b[0]] || 0) - (fq[a[0]] || 0) || a[1] - b[1]).map(([k]) => k);
      const role = order[rank(u)]?.[0] || "帶裝";
      for (const k of its) SLV.rec.push({ key: k, unit: u.key, role });
    }
  }
  // 推薦裝跟已合的對起來：照重要性，第一件同名的還沒對到的就算合好了
  function slvStatus() {
    const done = SLV.rec.map(() => false), used = SLV.built.map(() => false);
    SLV.rec.forEach((r, i) => { const j = SLV.built.findIndex((k, jj) => !used[jj] && k === r.key); if (j >= 0) { used[j] = true; done[i] = true; } });
    // 剩下的散件照重要性分給還沒合的推薦裝，看每件還差哪個
    const pool = {}; SLV.comps.forEach((k) => { pool[k] = (pool[k] || 0) + 1; });
    const need = SLV.rec.map((r, i) => {
      if (done[i]) return null;
      return slvRecipe(r.key).map((cp) => { if (pool[cp] > 0) { pool[cp]--; return [cp, true]; } return [cp, false]; });
    });
    return { done, need };
  }
  // ── 自動推薦前排三件＋後排三件（站主 2026-12-06「這個工具要能自動推薦一套前排裝一套後排裝備各三件，要選有沒有燒跟穿，
  //    如果需要燒跟穿看要怎麼組合，要盡量不要做出重複的燒跟穿，讓裝備利用率大提升」）
  // 燒＝燃燒＋重創；穿分破甲（物防）、削抗（魔防）。名單照 MetaTFT S19 繁中遊戲資料的道具說明（2026-12-06 查）。
  const SLV_BURN = new Set(["RedBuff", "Morellonomicon", "SunfireCape"]);
  const SLV_ARMOR = new Set(["LastWhisper", "Evenshroud"]);
  const SLV_MR = new Set(["VoidStaff", "IonicSpark"]);
  const SLV_AP = new Set(["JeweledGauntlet", "RabadonsDeathcap", "ArchangelsStaff", "BlueBuff", "Morellonomicon", "VoidStaff", "NashorsTooth", "HextechGunblade", "Crownguard", "AdaptiveHelm", "SpearOfShojin"]);
  const SLV_AD = new Set(["InfinityEdge", "LastWhisper", "Deathblade", "GiantSlayer", "Bloodthirster", "SteraksGage", "RedBuff", "EdgeOfNight"]);   // 鬼索、打手連枷、泰坦物魔都吃，不拿來判斷
  // 沒有這隻坦的資料時的一般坦裝順序
  const SLV_TANK = ["WarmogsArmor", "GargoyleStoneplate", "SunfireCape", "DragonsClaw", "BrambleVest", "SpiritVisage", "Evenshroud", "SteadfastHeart", "ProtectorsVow", "IonicSpark", "Crownguard", "AdaptiveHelm", "TitansResolve", "EdgeOfNight", "SteraksGage", "Bloodthirster"];
  // 鬥士（站主 2026-12-06「在選擇性地加一個鬥士，可能是AP或AD」）：沒指定棋子時用這兩份一般鬥士裝順序
  const SLV_BR = {
    ad: ["SteraksGage", "Bloodthirster", "TitansResolve", "EdgeOfNight", "HandOfJustice", "SteadfastHeart", "Quicksilver", "RedBuff", "LastWhisper", "SunfireCape", "Evenshroud", "WarmogsArmor", "DragonsClaw", "GargoyleStoneplate"],
    ap: ["HextechGunblade", "Crownguard", "IonicSpark", "Morellonomicon", "AdaptiveHelm", "ArchangelsStaff", "TitansResolve", "SpiritVisage", "ProtectorsVow", "SteadfastHeart", "JeweledGauntlet", "SunfireCape", "Evenshroud", "VoidStaff", "WarmogsArmor"] };
  const slvTags = (k) => [SLV_BURN.has(k) ? "燒" : null, SLV_ARMOR.has(k) ? "破甲" : null, SLV_MR.has(k) ? "削抗" : null].filter(Boolean);
  function slvSides(c, only) {
    // 後排＝主C，前排＝主坦（主圖上沒有就換副坦）；裝備偏好＝這隻在高手對局裡三件套的場數
    const R = c?.roles || {}, one = (x) => [].concat(x || [])[0], board = slvBoard(c).map((u) => u.key);
    const fqOf = (key) => { const hero = (c?.itemModel || []).find((x) => x.key === key), fq = {};
      (hero?.builds || []).forEach((b) => (b.items || []).forEach((k) => { fq[k] = (fq[k] || 0) + (b.n || 0); }));
      (hero?.bis || []).forEach((k, i) => { fq[k] = (fq[k] || 0) + 3 - i; });
      slvBoard(c).find((u) => u.key === key)?.items?.forEach((k) => { fq[k] = (fq[k] || 0) + 1; });   // 站主棋盤上掛的也算
      return fq; };
    if (only) return { back: { unit: only, fq: fqOf(only) } };   // 指定棋子（鬥士用）只要那隻的偏好
    const back = one(R.mainC) || c?.carrier;
    const front = [one(R.tank), one(R.tank2), one(R.tank3)].find((k) => k && board.includes(k)) || one(R.tank);
    return { back: back ? { unit: back, fq: fqOf(back) } : null, front: front ? { unit: front, fq: fqOf(front) } : null };
  }
  function slvAuto(c, pool, opt) {
    const S = slvSides(c); if (!S.back || !S.front) return null;
    const norm = (fq) => { const m = Math.max(1, ...Object.values(fq)); const o = {}; for (const k in fq) o[k] = 100 * fq[k] / m; return o; };
    const bf = norm(S.back.fq), ff = norm(S.front.fq);
    const fqAP = Object.entries(S.back.fq).reduce((a, [k, n]) => a + (SLV_AP.has(k) ? n : 0) - (SLV_AD.has(k) ? n : 0), 0);
    const isAP = fqAP > 0;
    // 候選：後排＝主C 打過的裝＋燒／穿；前排＝主坦打過的裝＋一般坦裝＋前排的燒／穿
    const backC = [...new Set([...Object.keys(bf), "RedBuff", "Morellonomicon", "LastWhisper", "VoidStaff"])].filter(slvRecipe)
      .filter((k) => !(isAP ? ["LastWhisper", "RedBuff"] : ["VoidStaff", "Morellonomicon"]).includes(k) || bf[k] > 0);
    const frontC = [...new Set([...Object.keys(ff), ...SLV_TANK])].filter(slvRecipe);
    const bScore = (k) => bf[k] || 2, fScore = (k) => ff[k] || Math.max(1, 20 - SLV_TANK.indexOf(k));
    const want = { 燒: opt.burn, 破甲: opt.pen === "armor", 削抗: opt.pen === "mr" };
    const combos = (list) => { const out = [[]]; const n = list.length;
      for (let i = 0; i < n; i++) { out.push([list[i]]); for (let j = i; j < n; j++) { out.push([list[i], list[j]]); for (let k = j; k < n; k++) out.push([list[i], list[j], list[k]]); } }
      return out; };
    const CK = (D.gamedata.components || []).map((x) => x.key), ci = Object.fromEntries(CK.map((k, i) => [k, i]));
    const P = CK.map((k) => pool[k] || 0);
    const TG = ["燒", "破甲", "削抗"];
    const prep = (cs, sc) => cs.map((items) => { const v = CK.map(() => 0); items.forEach((k) => slvRecipe(k).forEach((cp) => v[ci[cp]]++));
      return { items, v, sc: items.reduce((a, k, i) => a + sc(k) - (items.indexOf(k) < i ? 60 : 0), 0), t: TG.map((t) => items.filter((k) => slvTags(k).includes(t)).length) }; })
      .filter((x) => x.v.every((n, i) => n <= P[i]));
    const br = opt.br && SLV_BR[opt.br.type] ? opt.br : null;
    // 開了鬥士要算三邊：每邊只留分數最高的幾件（需要的燒／穿裝一定留），不然組合太多
    const want3 = (k) => slvTags(k).some((t) => want[t]);
    const trim = (list, sc) => br ? [...list].sort((x, y) => sc(y) - sc(x)).filter((k, i) => i < 9 || want3(k)) : list;
    const fC = prep(combos(trim(frontC, fScore)), fScore), bC = prep(combos(trim(backC, bScore)), bScore);
    let dC = [{ items: [], v: CK.map(() => 0), sc: 0, t: [0, 0, 0] }], brUnit = null;
    if (br) {
      const gl = SLV_BR[br.type], uf = br.unit ? norm(slvSides(c, br.unit).back?.fq || {}) : {};
      brUnit = br.unit || null;
      const dScore = (k) => (uf[k] || 0) + (gl.includes(k) ? Math.max(1, 30 - 2 * gl.indexOf(k)) : 1);
      const brList = [...new Set([...gl, ...Object.keys(uf)])].filter(slvRecipe)
        .filter((k) => !(br.type === "ad" ? SLV_AP : SLV_AD).has(k) || uf[k] > 0 || gl.includes(k));
      dC = prep(combos(trim(brList, dScore)), dScore);
    }
    const n = P.length, rest = new Array(n);
    let best = null;
    for (const f of fC) {
      for (const b of bC) {
        let ok = true; for (let i = 0; i < n; i++) { rest[i] = P[i] - f.v[i] - b.v[i]; if (rest[i] < 0) { ok = false; break; } }
        if (!ok) continue;
        for (const d of dC) {
          let ok2 = true; for (let i = 0; i < n; i++) if (d.v[i] > rest[i]) { ok2 = false; break; }
          if (!ok2) continue;
          let s = (f.items.length + b.items.length + d.items.length) * 1000 + f.sc + b.sc + d.sc;
          for (let i = 0; i < 3; i++) { const m = f.t[i] + b.t[i] + d.t[i]; s += want[TG[i]] ? (m ? 1500 - (m - 1) * 700 : 0) : -m * 700; }
          if (!best || s > best.s) best = { s, f, b, d };
        }
      }
    }
    if (best) { const left = {}; CK.forEach((k, i) => { const m = P[i] - best.f.v[i] - best.b.v[i] - best.d.v[i]; if (m) left[k] = m; }); best = { s: best.s, fr: best.f.items, bk: best.b.items, br: best.d.items, left }; }
    return best && { ...best, front: S.front.unit, back: S.back.unit, brUnit, brType: br?.type || null, isAP };
  }
  function renderSalvage(hsh) {
    const v = slvView();
    if (hsh !== SLV.hash) { const q = new URLSearchParams(hsh.split("?")[1] || ""); if (q.get("comp")) slvLoadComp(q.get("comp")); SLV.hash = hsh; }
    navCur("#salvage");
    v.textContent = "";
    const CMP = D.gamedata.components || [];
    const ALL = D.gamedata.items.filter((i) => slvRecipe(i.key));
    const itChip = (k, opt = {}) => h(opt.btn ? "button" : "span", { type: opt.btn ? "button" : null, class: "unit sm-u slv-it" + (opt.cls || ""), title: opt.tip || null, "aria-label": opt.tip ? itemName(k) + "：" + opt.tip : null, onclick: opt.onclick || null },
      icon("item", k, "xs"), itemName(k), opt.tail || null);
    const body = h("div", { class: "stack" });
    const draw = () => {
      const y = window.scrollY; body.textContent = "";
      requestAnimationFrame(() => { if (Math.abs(window.scrollY - y) > 2) window.scrollTo(0, y); });
      const st = slvStatus();
      // 1. 陣容
      const sel = smcPicker(() => draw(), SLV, (id) => { slvLoadComp(id); }, slvComps, () => { SLV.comp = ""; SLV.rec = []; }, "不選陣容");
      const recBox = SLV.rec.length ? h("div", { class: "slv-rec" }, SLV.rec.map((r, i) => h("span", { class: "unit sm-u slv-r" + (st.done[i] ? " ok" : "") },
          h("b", { class: "slv-n" }, String(i + 1)), icon("champion", r.unit, "xs"), icon("item", r.key, "xs"), itemName(r.key),
          h("small", { class: "muted" }, `${champName(r.unit)}・${r.role}`), st.done[i] ? h("small", { class: "slv-ok" }, "✓ 合好了") : null)))
        : h("p", { class: "muted xs" }, SLV.comp ? "這套的棋盤上沒有可以用散件合的推薦裝。" : "沒選陣容：下面照樣能拆、能合，只是不會標推薦裝。");
      // 2. 要拆的成裝
      const q = SLV.q.trim().toLowerCase();
      const allList = h("div", { class: "slv-all" });
      const fillAll = () => {
        allList.textContent = "";
        ALL.filter((i) => !q || itemName(i.key).toLowerCase().includes(q) || (i.en || "").toLowerCase().includes(q)).forEach((i) => allList.append(
          h("button", { type: "button", class: "smc-pk slv-pk", title: `${itemName(i.key)} ＝ ${slvRecipe(i.key).map(itemName).join("＋")}`, "aria-label": `拆 ${itemName(i.key)}`,
            onclick: () => { SLV.items.push(i.key); SLV.comps.push(...slvRecipe(i.key)); draw(); } },
            icon("item", i.key, "sm"), h("span", { class: "smc-pk-n" }, itemName(i.key)))));
      };
      fillAll();
      const search = h("input", { type: "search", placeholder: "搜尋裝備名稱", value: SLV.q, "aria-label": "搜尋裝備",
        oninput: (e) => { if (e.isComposing) return; SLV.q = e.target.value; fillAll(); }, oncompositionend: (e) => { SLV.q = e.target.value; fillAll(); } });
      const itemsRow = h("div", { class: "sm-chips" }, SLV.items.length ? SLV.items.map((k, i) => itChip(k, { btn: true, tip: "點一下拿掉（散件也拿回來）",
          tail: h("small", { class: "muted" }, "→ " + slvRecipe(k).map(itemName).join("＋")),
          onclick: () => { const r = slvRecipe(k), cs = SLV.comps.slice(); const ok = r.every((cp) => { const j = cs.indexOf(cp); if (j < 0) return false; cs.splice(j, 1); return true; });
            if (!ok) { alertBox.textContent = `${itemName(k)}拆出來的散件已經拿去合了，先把那件合好的拿掉再刪。`; return; } SLV.comps = cs; SLV.items.splice(i, 1); draw(); } }))
        : h("span", { class: "muted xs" }, "還沒有（點下面的成裝加進來，同一件可以點好幾次）"));
      const alertBox = h("p", { class: "xs warn", "aria-live": "polite" });
      // 手上本來就有的散件
      const compRow = h("div", { class: "slv-comps" }, CMP.map((cp) => h("button", { type: "button", class: "smc-pk slv-pk", "aria-label": `加一個${itemName(cp.key)}`, title: `手上多一個${itemName(cp.key)}`,
        onclick: () => { SLV.comps.push(cp.key); draw(); } }, icon("item", cp.key, "sm"), h("span", { class: "smc-pk-n" }, itemName(cp.key)))));
      // 3. 現在的散件
      const cnt = {}; SLV.comps.forEach((k) => { cnt[k] = (cnt[k] || 0) + 1; });
      const poolRow = h("div", { class: "sm-chips" }, SLV.comps.length ? CMP.filter((cp) => cnt[cp.key]).map((cp) => itChip(cp.key, { btn: true, tip: "點一下少一個",
          tail: h("b", { class: "slv-x" }, "×" + cnt[cp.key]), onclick: () => { SLV.comps.splice(SLV.comps.lastIndexOf(cp.key), 1); draw(); } }))
        : h("span", { class: "muted xs" }, "沒有散件"));
      // 4. 可以合的：推薦的（還沒合的）照重要性排前面、換顏色；其他的排後面
      const canMake = (k) => { const [a, b] = slvRecipe(k); return a === b ? (cnt[a] || 0) >= 2 : cnt[a] > 0 && cnt[b] > 0; };
      const build = (k) => { slvRecipe(k).forEach((cp) => SLV.comps.splice(SLV.comps.indexOf(cp), 1)); SLV.built.push(k); draw(); };
      let AR = null;   // 自動推薦那一套（有選陣容、有散件才有）
      // 自動推薦：手上全部的散件（含已經合的拆回來算）→ 前排三件＋後排三件
      const autoBox = (() => {
        const head = h("div", { class: "smc-line" }, h("b", null, "自動推薦：前排三件＋後排三件（＋鬥士三件）"), h("span", { class: "xs muted" }, "（燒、穿各一件就夠，不做重複的，散件盡量全用掉）"));
        const c = D.comps.find((x) => x.id === SLV.comp);
        if (!c) return h("div", { class: "card stack slv-auto" }, head, h("p", { class: "muted xs" }, "先在上面選陣容，才知道主C、主坦要什麼裝。"));
        const pool = {}; [...SLV.comps, ...SLV.built.flatMap(slvRecipe)].forEach((k) => { pool[k] = (pool[k] || 0) + 1; });
        const tot = Object.values(pool).reduce((a, n) => a + n, 0);
        const sides = slvSides(c);
        const fqAP = Object.entries(sides.back?.fq || {}).reduce((a, [k, n]) => a + (SLV_AP.has(k) ? n : 0) - (SLV_AD.has(k) ? n : 0), 0);
        const pen = SLV.pen ?? (fqAP > 0 ? "mr" : "armor"), burn = SLV.burn ?? true;
        const seg = (label, opts, cur, set) => h("div", { class: "slv-opt" }, h("b", null, label),
          opts.map(([v, t]) => h("button", { type: "button", class: "chip" + (v === cur ? " on" : ""), "aria-pressed": v === cur ? "true" : "false", onclick: () => { set(v); draw(); } }, t)));
        const opts = h("div", { class: "slv-opts" },
          seg("燒（燃燒＋重創）：", [[true, "需要"], [false, "陣容已經有／不用"]], burn, (v) => { SLV.burn = v; }),
          seg("穿：", [["armor", "需要破甲"], ["mr", "需要削抗"], ["none", "陣容已經有／不用"]], pen, (v) => { SLV.pen = v; }),
          seg("鬥士（選填）：", [[null, "不要"], ["ad", "AD 鬥士"], ["ap", "AP 鬥士"]], SLV.brType ?? null, (v) => { SLV.brType = v; }),
          SLV.brType ? h("div", { class: "slv-opt" }, h("b", null, "鬥士給誰："),
            h("button", { type: "button", class: "chip" + (!SLV.brUnit ? " on" : ""), onclick: () => { SLV.brUnit = null; draw(); } }, "不指定"),
            slvBoard(c).filter((u) => u.key !== sides.back?.unit && u.key !== sides.front?.unit).map((u) => h("button", { type: "button", class: "chip slv-bu" + (SLV.brUnit === u.key ? " on" : ""), title: champName(u.key), "aria-label": champName(u.key),
              onclick: () => { SLV.brUnit = u.key; draw(); } }, icon("champion", u.key, "xs"), champName(u.key)))) : null);
        if (!tot) return h("div", { class: "card stack slv-auto" }, head, opts, h("p", { class: "muted xs" }, "先加要拆的成裝或手上的散件。"));
        if (SLV.brUnit && !slvBoard(c).some((u) => u.key === SLV.brUnit)) SLV.brUnit = null;
        const r = slvAuto(c, pool, { burn, pen, br: SLV.brType ? { type: SLV.brType, unit: SLV.brUnit } : null });
        if (!r || !r.fr.length && !r.bk.length && !(r.br || []).length) return h("div", { class: "card stack slv-auto" }, head, opts, h("p", { class: "muted xs" }, "這些散件湊不出這兩隻能用的裝。"));
        const tagged = (k) => slvTags(k).filter((t) => t === "燒" ? burn : t === "破甲" ? pen === "armor" : t === "削抗" ? pen === "mr" : false);
        // 自動推薦的每一件都能直接點來合（站主 2026-12-06「這邊要能點然後直接合起來」）；已經合的照順序對掉
        const left0 = SLV.built.slice(), entry = [];
        const mark = (items, unit, role) => items.map((k) => { const j = left0.indexOf(k); const done = j >= 0; if (done) left0.splice(j, 1); const e = { key: k, unit, role, done }; entry.push(e); return e; });
        const eFr = mark(r.fr, r.front, "前排"), eBk = mark(r.bk, r.back, "後排"), eBr = mark(r.br || [], r.brUnit, r.brType === "ad" ? "AD 鬥士" : "AP 鬥士");
        AR = entry;
        const pick = (e) => {
          const k = e.key, tail = [h("small", { class: "muted" }, slvRecipe(k).map(itemName).join("＋")), ...tagged(k).map((t) => h("span", { class: "slv-tag slv-t-" + (t === "燒" ? "burn" : "pen") }, t))];
          if (e.done) return itChip(k, { cls: " slv-done", tail: [...tail, h("small", { class: "slv-ok" }, "✓ 已合")] });
          const ok = canMake(k);
          return itChip(k, { btn: true, cls: ok ? " slv-can" : " slv-cant", tip: ok ? "點一下直接合" : "散件被已經合的別件用掉了，先把那件拆回來",
            tail: [...tail, h("small", { class: ok ? "slv-ok" : "slv-misst" }, ok ? "點我合" : "散件不夠")], onclick: ok ? () => build(k) : null });
        };
        const side = (title, unit, items) => h("div", { class: "slv-side" },
          h("div", { class: "slv-side-h" }, unit ? icon("champion", unit, "sm") : null, h("b", null, title), h("small", { class: "muted" }, unit ? champName(unit) : "沒指定棋子，照一般鬥士裝排")),
          h("div", { class: "sm-chips" }, items.length ? items.map(pick)
            : h("span", { class: "muted xs" }, "散件不夠，這邊合不出來")),
          items.length < 3 ? h("small", { class: "muted" }, `只湊得出 ${items.length} 件`) : null);
        const all = [...r.fr, ...r.bk, ...(r.br || [])];
        const miss = [];
        if (burn && !all.some((k) => SLV_BURN.has(k))) miss.push("燒");
        if (pen === "armor" && !all.some((k) => SLV_ARMOR.has(k))) miss.push("破甲");
        if (pen === "mr" && !all.some((k) => SLV_MR.has(k))) miss.push("削抗");
        const left = Object.entries(r.left);
        const used = all.length * 2;
        return h("div", { class: "card stack slv-auto" }, head, opts,
          h("div", { class: "slv-sides" }, side("前排", r.front, eFr), side("後排", r.back, eBk), r.brType ? side(r.brType === "ad" ? "AD 鬥士" : "AP 鬥士", r.brUnit, eBr) : null),
          miss.length ? h("p", { class: "xs warn" }, `這些散件做不出${miss.join("、")}的裝，要的話再拿：` + miss.map((t) => t === "燒" ? "紅Buff（反曲弓×2）、黑魔禁書（巨型魔棒＋巨人腰帶）或日炎斗篷（鎖子甲＋巨人腰帶）" : t === "破甲" ? "最後耳語（反曲弓＋格鬥手套）或均等法衣（負極斗篷＋巨人腰帶）" : "虛空之杖（反曲弓＋女神之淚）或離子星火（巨型魔棒＋負極斗篷）").join("；")) : null,
          h("p", { class: "xs" }, `用掉 ${used}／${tot} 個散件`, left.length ? "，剩下：" : "，全部用完。", left.length ? h("span", { class: "sm-chips slv-left" }, left.map(([k, n]) => itChip(k, { tail: h("b", { class: "slv-x" }, "×" + n) }))) : null),
          h("div", null, h("button", { type: "button", class: "chip slv-go", onclick: () => {
            const rest = []; left.forEach(([k, n]) => { for (let i = 0; i < n; i++) rest.push(k); });
            SLV.built = all.slice(); SLV.comps = rest; draw(); } }, "整套一次合"),
            h("span", { class: "xs muted" }, " 會把「已經合的」換成這一套（原本合的拆回來重算）。")));
      })();
      // 4. 的「推薦」跟上面自動推薦同一套（站主 2026-12-06「你這樣下面跟上面推薦不一樣很怪」）；沒有自動推薦時才用陣容頁的推薦裝
      const recMake = [], seen = new Set();
      if (AR) AR.forEach((e) => { if (!e.done && !seen.has(e.key) && canMake(e.key)) { seen.add(e.key); recMake.push(e); } });
      else SLV.rec.forEach((r, i) => { if (!st.done[i] && !seen.has(r.key) && canMake(r.key)) { seen.add(r.key); recMake.push(r); } });
      const others = ALL.filter((i) => !seen.has(i.key) && canMake(i.key)).map((i) => i.key);
      const mk = (k, r) => h("button", { type: "button", class: "slv-mk" + (r ? " rec" : ""), title: `合${itemName(k)}（用掉${slvRecipe(k).map(itemName).join("＋")}）`,
          onclick: () => build(k) },
        r ? h("span", { class: "slv-tag" }, "推薦") : null, icon("item", k, "sm"),
        h("span", { class: "slv-mk-t" }, h("b", null, itemName(k)),
          h("small", null, r ? (r.unit ? `${champName(r.unit)}・${r.role}` : r.role) : slvRecipe(k).map(itemName).join("＋"))),
        r?.unit ? icon("champion", r.unit, "xs") : null);
      const makeBox = h("div", { class: "slv-make" }, recMake.length || others.length ? [...recMake.map((r) => mk(r.key, r)), ...others.map((k) => mk(k, null))]
        : h("p", { class: "muted xs" }, SLV.comps.length ? "現在的散件湊不出任何成裝。" : "先在上面加要拆的成裝。"));
      const builtRow = SLV.built.length ? h("div", null, h("div", { class: "smc-line" }, h("b", null, "已經合的"), h("span", { class: "xs muted" }, "（點一下拆回來）")),
        h("div", { class: "sm-chips" }, SLV.built.map((k, i) => itChip(k, { btn: true, tip: "拆回散件", cls: (AR ? AR.some((e) => e.key === k) : SLV.rec.some((r) => r.key === k)) ? " slv-okc" : "",
          onclick: () => { SLV.built.splice(i, 1); SLV.comps.push(...slvRecipe(k)); draw(); } })))) : null;
      // 5. 離推薦裝還差
      const lack = {};
      const needRows = SLV.rec.map((r, i) => {
        const nd = st.need[i]; if (!nd) return null;
        nd.forEach(([cp, ok]) => { if (!ok) lack[cp] = (lack[cp] || 0) + 1; });
        const miss = nd.filter(([, ok]) => !ok);
        return h("div", { class: "slv-need" + (miss.length ? "" : " full") }, h("b", { class: "slv-n" }, String(i + 1)), icon("champion", r.unit, "xs"), icon("item", r.key, "sm"),
          h("span", { class: "slv-need-t" }, h("b", null, itemName(r.key)), h("small", { class: "muted" }, `${champName(r.unit)}・${r.role}`)),
          h("span", { class: "sm-chips" }, nd.map(([cp, ok]) => h("span", { class: "unit sm-u " + (ok ? "slv-have" : "slv-miss") }, icon("item", cp, "xs"), itemName(cp), h("small", null, ok ? "有" : "差")))),
          h("small", { class: miss.length ? "slv-misst" : "slv-ok" }, miss.length ? `還差 ${miss.length} 個` : "可以合"));
      }).filter(Boolean);
      const lackTxt = Object.entries(lack);
      const needBox = !SLV.rec.length ? null : h("div", { class: "stack" },
        h("h3", null, "離陣容頁的推薦裝還差哪些散件"),
        needRows.length ? [lackTxt.length ? h("div", { class: "sm-key" }, h("b", null, "總共還差："), h("span", { class: "sm-chips" }, lackTxt.map(([cp, n]) => itChip(cp, { cls: " slv-miss", tail: h("b", { class: "slv-x" }, "×" + n) })))) : h("p", { class: "slv-ok" }, "剩下的推薦裝散件都夠，照上面的推薦合就好。"),
          ...needRows, h("p", { class: "xs muted" }, "照重要性把手上的散件先分給排前面的推薦裝，「差」的就是還要拿的散件。")]
          : h("p", { class: "slv-ok" }, "推薦裝全部合好了！"));
      body.append(
        h("div", { class: "smc-in card" },
          stepH(1, "陣容（陣容頁的推薦裝）"), sel, recBox,
          h("div", null, stepH(2, `要拆的成裝（${SLV.items.length} 件）`,
            SLV.items.length || SLV.comps.length || SLV.built.length ? h("button", { type: "button", class: "chip", onclick: () => { SLV.items = []; SLV.comps = []; SLV.built = []; draw(); } }, "全部清空") : null),
            itemsRow, alertBox),
          h("details", { open: (SLV.addOpen ?? true) || null, ontoggle: (e) => { SLV.addOpen = e.target.open; } }, h("summary", null, "加要拆的成裝"), search, allList),
          h("details", { open: SLV.cmpOpen || null, ontoggle: (e) => { SLV.cmpOpen = e.target.open; } }, h("summary", null, "手上本來就有的散件（選填）"),
            h("p", { class: "xs muted" }, "板凳或裝備欄本來就有的散件也加進來一起算。"), compRow)),
        autoBox,
        h("div", { class: "card stack" },
          h("div", null, stepH(3, "現在手上的散件"), poolRow),
          h("div", null, stepH(4, "可以合的成裝", h("span", { class: "xs muted" }, "點了就合，用掉那兩個散件")),
            h("p", { class: "xs slv-legend" }, h("span", { class: "slv-tag" }, "推薦"), AR ? " 是上面自動推薦的那一套（前排→後排→鬥士），其他能合的排在後面。" : " 是這套的推薦裝，越重要排越前面；其他能合的排在後面。"), makeBox),
          builtRow),
        needBox || "");
    };
    v.append(
      h("p", { class: "ed-back" }, h("a", { href: SLV.comp ? "#" + slug(SLV.comp) : "#tierlist" }, SLV.comp ? "← 回陣容頁" : "← 回 T 度表")),
      h("h2", null, "回收再利用計算機"),
      h("p", { class: "tool-lead" }, "拿到增幅「回收再利用」（或「回收再利用+」）的時候用。賣掉英雄，他身上的成裝會拆回兩個散件。選你的陣容和要拆的裝，這裡會告訴你拆完能合出什麼、離推薦裝還差哪些散件。徽章和棋手道具拆不了。"),
      body);
    draw();
  }
  function giveArea(c, M, boards) {
    const pairs = give19(c), own = O.on && O.db;
    if (!pairs.length && !own) return null;
    const lvs = Object.keys(boards || {}).map((k) => +k.slice(2)).filter((L) => L >= (M || 8)).sort((a, b) => a - b);
    const keys = [...new Set(lvs.flatMap((L) => champsOnly(boards["lv" + L]?.units || []).map((u) => u.key)))];
    const box = h("div", { class: "fx-give" });
    const save = async (next, msg) => {
      const key = "give19:" + c.id;
      const doc = { key, pairs: next, before: "", after: next.map((p) => p.from + ">" + p.to).join(","), note: "S19 裝備可以給誰", at: new Date().toISOString(), where: location.hash || "#home" };
      try { await O.db.doc("edits/" + docId(key)).set(doc); O.edits[key] = doc; O.giveDraft = null; ownerNotice(msg + "下次更新正式站會一起上線。"); rerender(); }
      catch (err) { ownerNotice("儲存失敗：" + (err?.message || "請再試一次")); }
    };
    if (pairs.length || own) box.append(h("p", { class: "fx-h" }, "裝備可以給誰"));
    for (const [i, p] of pairs.entries()) box.append(h("div", { class: "fx-give-row" },
      fhex(p.from, { name: true }), h("span", { class: "fx-give-arr", "aria-hidden": "true" }, "→"), fhex(p.to, { name: true }),
      h("span", { class: "small fx-give-t" }, `${champName(p.from)}的裝可以給${champName(p.to)}`),
      own ? h("button", { class: "linkbtn fx-del", type: "button", onclick: () => save(pairs.filter((_, k) => k !== i), `已刪除「${champName(p.from)}的裝可以給${champName(p.to)}」，`) }, "刪除") : null));
    if (!own) return box;
    // 站主：加一組＝先點誰的裝，再點給誰
    const dr = O.giveDraft?.cid === c.id ? O.giveDraft : null;
    if (dr) {
      const row = (label, pick, skip) => h("div", { class: "bias-own" }, h("span", { class: "xs" }, label),
        keys.filter((k) => k !== skip).map((k) => h("button", { type: "button", class: "bias-opt", title: champName(k), "aria-pressed": dr.from === k ? "true" : "false", onclick: () => pick(k) }, icon("champion", k, "sm"))));
      // 站主 2026-11-26「換裝備不只要能換到場上其他人的還要能換到不在版面上的其他的」：給誰＝盤上的＋其他所有棋子（照費用分，可以搜尋）
      const addTo = (k) => save([...pairs, { from: dr.from, to: k }], `已加「${champName(dr.from)}的裝可以給${champName(k)}」，`);
      const others = () => {
        const wrap = h("div", { class: "give-more" });
        const q = h("input", { type: "search", placeholder: "搜尋其他棋子", "aria-label": "搜尋其他棋子", value: dr.q || "" });
        const list = h("div", { class: "give-list" });
        const fill = () => {
          list.textContent = "";
          const term = (q.value || "").trim().toLowerCase(); dr.q = q.value;
          const xs = D.gamedata.champions.filter((x) => !keys.includes(x.key) && x.key !== dr.from && (!term || champName(x.key).toLowerCase().includes(term) || x.key.toLowerCase().includes(term)));
          for (const n of [1, 2, 3, 4, 5, 6, 7]) {
            const g = xs.filter((x) => (x.cost || 0) === n); if (!g.length) continue;
            list.append(h("span", { class: "xs muted give-cost" }, `${n} 費`), ...g.map((x) => h("button", { type: "button", class: "bias-opt", title: champName(x.key), onclick: () => addTo(x.key) }, icon("champion", x.key, "sm"))));
          }
          if (!list.childNodes.length) list.append(h("span", { class: "xs muted" }, "找不到。"));
        };
        q.addEventListener("input", fill); fill();
        wrap.append(h("span", { class: "xs" }, "不在盤上的："), q, list);
        return wrap;
      };
      box.append(...(dr.from
        ? [row(`${champName(dr.from)}的裝可以給誰（盤上的）`, addTo, dr.from), others()]
        : [row("誰的裝", (k) => { O.giveDraft = { cid: c.id, from: k }; rerender(); })]),
        h("button", { class: "btn sm ghost", type: "button", onclick: () => { O.giveDraft = null; rerender(); } }, "取消"));
    } else box.append(h("div", { class: "row" },
      h("button", { class: "chip add fx-add", type: "button", onclick: () => { O.giveDraft = { cid: c.id, from: null }; rerender(); } }, "＋ 加一組"),
      pairs.length ? h("button", { class: "linkbtn fx-del", type: "button", onclick: () => save([], "已刪掉「裝備可以給誰」這一區，") }, "刪掉這一區") : null));
    return box;
  }
  // 站主 2026-11-22「需要解鎖的牌要標一個鎖讓別人知道」：要解鎖的棋子左上角一個鎖（gamedata 的 lock，來自小百科的解鎖條件；滑過／點棋子看條件）
  const lockBadge = (k) => { if (!CH[k]?.lock) return null; const e = h("span", { class: "lock-b", title: "要先解鎖（點棋子看條件）", role: "img", "aria-label": "要先解鎖" }); e.innerHTML = LOCK_SVG; return e; };
  function hexInner(u, showMark = true) {
    if (isPlant(u)) return [isIns(u) ? null : starTag(u.star || 1), plantTile(u)];
    return [starTag(u.star), icon("champion", u.key), lockBadge(u.key), showMark && u.mark ? markBadge() : null, u.rider ? riderBadge() : null, u.biasN ? biasBadge(u.biasN) : null,
      h("span", { class: "its" }, (u.items || []).map((i) => icon("item", i, "xs")))];
  }
  const plantSummary = (units) => {
    const ps = (units || []).filter(isPlant);
    if (!ps.length) return null;
    const c = {}; for (const p of ps) c[p.plant] = (c[p.plant] || 0) + 1;
    return Object.entries(c).map(([k, n]) => PLANT[k] + (n > 1 ? ` ×${n}` : "")).join("、") + (ps[0].star > 1 ? `（${ps[0].star} 星）` : "");
  };

  // 站主 2026-11-06：「二星還三星你要確定欸」→ 一起算的盤面，另一種星級也常見（≥20%）就寫出來
  const starMixText = (u) => { const o = Object.entries(u.starMix || {}).filter(([k, r]) => +k !== u.star && r >= 0.2).map(([k, r]) => `${k} 星 ${Math.round(r * 100)}%`); return o.length ? `（${o.join("、")}）` : ""; };
  function board(b, level, c) {
    if (!b || b.status === "na") return h("p", { class: "muted small" }, b?.reason || "不適用");
    if (b.status !== "ok") return null;  // 沒有棋盤就整區不顯示（新手用不到「樣本不足」）
    let units = b.units, auto = false;
    // 站主 2026-11-05：「有些陣容的站位圖在正式版的不見了」→ 沒有站位資料的棋盤，照站主編輯器同樣的規則自動排示意站位
    // （同陣容其他等級有站位的照抄位置；其餘坦在前排、持裝輸出在後排角落）
    if (c && !champsOnly(units).every((u) => Array.isArray(u.pos))) {
      const ref = [8, 9, 10, 7, 6, 5].map((lv) => c.boards?.["lv" + lv]).find((x) => x?.units?.length && champsOnly(x.units).every((u) => Array.isArray(u.pos)));
      units = autoPlace(units.map((u) => ({ ...u, items: u.items || [], pos: Array.isArray(u.pos) ? [...u.pos] : null })), c, ref ? champsOnly(ref.units) : null);
      auto = true;
    }
    const cs = champsOnly(units);
    const pop = cs.reduce((n, u) => n + (CH[u.key]?.slots || 1), 0);
    const cand = c && pop > level ? candOf(c.boards, level) : null;  // 放的比人口多＝候選（站主 2026-11-09）
    const candKeys = cand ? cand.cands.map((u) => u.key) : [];
    const isCand = (u) => { const i = candKeys.indexOf(u?.key); if (i < 0 || isPlant(u)) return false; candKeys.splice(i, 1); return true; };
    const hasPos = cs.every((u) => Array.isArray(u.pos));
    const pov = hasPos ? posApply(c, level, b, units) : null;
    const all = hasPos ? withPlants(pov || layoutIfData(b, units.map((u) => ({ ...u, pos: Array.isArray(u.pos) ? [...u.pos] : u.pos }))), b.idolPos) : cs;
    if (S19 && hasPos && c && traitN(cs, HS) >= 3) { const bb = bias19(c), two = traitN(cs, HS) >= 5; for (const u of all) if (!isPlant(u)) u.biasN = u.key === bb.b1 ? 1 : two && u.key === bb.b2 ? 2 : 0; }
    const traits = {};
    const tcs = cand ? cand.fixed : cs;
    for (const u of tcs) for (const t of CH[u.key]?.traits || []) traits[t] = (traits[t] || 0) + 1;
    for (const u of tcs) for (const it of u.items || []) if (it.endsWith("Emblem")) { const t = it.slice(0, -6); traits[t] = (traits[t] || 0) + 1; }
    for (const k of STARTR) if (traits[k]) traits[k] = starTraitN(tcs, k);
    const active = activeTraits(traits);
    const marks = cs.filter((u) => u.mark).map((u) => champName(u.key));
    const riders = spryOn(cs) ? cs.filter((u) => u.rider && isSpry(u.key)).map((u) => champName(u.key)) : [];
    const plants = plantSummary(hasPos ? all : plantPlan(cs));  // 沒站位也列出神木植物
    const wrap = h("div", { class: "stack" },
      cand ? h("p", { class: "small" }, `${level} 人口：固定 ${cand.fixed.length} 隻＋虛線框的 ${cand.cands.length} 隻挑 ${cand.pick} 隻放（放哪${cand.pick > 1 ? "幾" : ""}隻都可以）`)
        : h("p", { class: "small" }, `人口 ${pop}／${level}${pop > level ? "（超出，請檢查）" : ""}`),
      h("div", { class: "bd-tr" }, h("span", { class: "small muted" }, cand ? "固定棋子的羈絆" : "啟動羈絆"), active.length ? traitBadges(active) : h("span", { class: "small" }, "—")),
      marks.length ? h("p", { class: "small" }, h("b", null, "首領標記："), marks.join("、")) : null,
      riders.length ? h("p", { class: "small" }, h("b", null, "騎乘者："), riders.join("、"), "（騎上毛茸茸大夥伴）") : null,
      plants ? h("p", { class: "small" }, h("b", null, S19 ? "海灘樂器、煉獄偶像（佔一格、不算人口）：" : "神木植物："), plants) : null,
      biasRow(c, cs),
      // 戰鬥模擬器（2026-11-11）：把這個站位帶進模擬器
      c?.id && !S19 && c.boards?.["lv" + level] === b ? h("p", { class: "small" }, h("a", { class: "sim-link", href: `sim/#a=comp:${encodeURIComponent(c.id)}:lv${level}` }, "⚔️ 用戰鬥模擬器打打看")) : null,
      // S19 陣容編輯器（2026-12-04）：把這張盤帶進編輯器自己改
      c?.id && S19 && c.boards?.["lv" + level] === b ? h("p", { class: "small ed-open" }, h("a", { class: "sim-link", href: edHref(c.id, level) }, edIco(), "用陣容編輯器開")) : null,
      plannerRow(cs, c?.id ? `${c.id}:lv${level}` : "board",
        c && c.boards?.["lv" + level] === b ? [5, 6, 7, 8, 9, 10].filter((lv) => lv > level && boardOk(c, lv)).map((lv) => [lv, c.boards["lv" + lv].units]) : []));
    if (hasPos) {
      const grid = h("div", { class: "board", role: "grid", "aria-label": `${level} 人口站位圖，四排七格` });
      grid._all = all; grid._lv = level;
      for (let r = 0; r < 4; r++) {
        const row = h("div", { class: "brow" + (r % 2 ? " odd" : ""), role: "row" });
        for (let col = 0; col < 7; col++) {
          const u = all.find((x) => x.pos && x.pos[0] === r && x.pos[1] === col);
          const tip = u && !isPlant(u) ? `${champName(u.key)} ${u.star} 星${starMixText(u)}${u.seen != null ? `｜出現 ${Math.round(u.seen * 100)}%` : ""}${(u.items || []).length ? "｜" + u.items.map(itemName).join("、") : ""}` : null;
          const cd = u && isCand(u);
          row.append(h("div", { class: "hex" + (u ? " has" : "") + (isPlant(u) ? " is-plant" : "") + (cd ? " cand" : ""), role: "gridcell", "data-r": String(r), "data-c": String(col), title: u && !isPlant(u) ? null : tip, "aria-label": tip && (cd ? tip + "｜候選" : tip),
            ...(u && (!isPlant(u) || isIdol(u)) ? { "data-ckey": isIdol(u) ? "__idol" : u.key, "data-cstar": String(u.star || 1), "data-citems": (u.items || []).join(","), tabindex: "0" } : {}) }, u ? hexInner(u) : null));
        }
        grid.append(row);
      }
      // 站主 2026-11-06：棋盤下面的棋子清單「蠻多餘的」→ 有站位圖就不列清單；一起算的棋盤只把「星級不一定、不一定會放」的寫成一行
      const unsure = b.basis === "consensus" ? cs.filter((u) => starMixText(u) || (u.seen != null && u.seen < 0.6)).map((u) => `${champName(u.key)}${starMixText(u)}${u.seen != null && u.seen < 0.6 ? `（出現 ${Math.round(u.seen * 100)}%）` : ""}`) : [];
      const stepNote = b.source === "steps" ? (b.basis === "metatft" ? `${level} 等補哪隻是照 MetaTFT 這套在 ${level} 等最常見的場上棋子排的。` : `${level} 等補哪隻是照費用排的（便宜的先補）。`) : "";
      wrap.append(...[h("div", { class: "tablewrap" }, grid), h("p", { class: "xs muted" }, "上方為前排（第一排），下方為後排。",
        b.source === "template" ? "這版高手棋盤樣本還不夠，先放原站的示意盤（主C、副C、主坦掛首選裝備）。" : auto ? "這張是依角色排的示意站位（坦在前排、主C在後排角落），實際依對手調整。" : "", stepNote),
        b.basis === "consensus" ? h("p", { class: "xs muted bd-basis" }, `這張是 MetaTFT 大師以上 ${b.games} 場（${level} 人口）一起算的：依出現率挑棋子、星級取最常見的。`, unsure.length ? `星級不一定或不一定會放：${unsure.join("、")}。` : "") : null].filter(Boolean));
    } else {
      wrap.append(h("p", { class: "xs muted" }, "這份棋盤還沒有站位資料，先列出角色、星級與裝備。"));
      wrap.append(h("div", { class: "unit-list" }, cs.map((u) => h("div", { class: "unit" }, icon("champion", u.key, "sm"),
        h("div", null, h("b", null, champName(u.key)), h("div", { class: "xs muted" }, `${u.star} 星${starMixText(u)}${u.seen != null ? `｜出現 ${Math.round(u.seen * 100)}%` : ""}${u.mark ? "｜首領標記" : ""}${u.rider && spryOn(cs) ? "｜騎乘者" : ""}`), h("div", null, (u.items || []).map((i) => icon("item", i, "xs"))))))));
    }
    return wrap;
  }

  /* 合裝順序：沿用原站邏輯——三欄（最重要／次重要／補充）由「目前條件下最佳的完整三件套」決定，每欄只亮一件，
     其餘是同欄替代（另外兩件固定不變），顯示為暗色但仍可點選；點選已合裝（最多兩件）後重算包含它的最佳三件套。 */
  const ISTATE = {};
  // 站主規格（2026-11-04）：建置時已排好（MetaTFT 評級 A 以上、均名好 0.2 名、場數至少最多場一半 → 前面；其他照頻率）
  const qualified = (b) => b.n >= 30;
  const cmpB = (a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || b.n - a.n || a.avg - b.avg;
  function hasAll(items, need) { const pool = [...items]; for (const k of need) { const i = pool.indexOf(k); if (i < 0) return false; pool.splice(i, 1); } return true; }
  function minus(items, rm) { const pool = [...items]; for (const k of rm) { const i = pool.indexOf(k); if (i >= 0) pool.splice(i, 1); } return pool; }
  function craftOrder(k, role) {
    if (role === "主坦") return /Gargoyle/.test(k) ? 0 : /Warmog/.test(k) ? 1 : /Steadfast|Bramble|DragonsClaw|AdaptiveHelm/.test(k) ? 2 : /SpiritVisage/.test(k) ? 4 : 3;
    if (/SpearOfShojin|BlueBuff|Guinsoo|Nashor/.test(k)) return 0;
    if (/SpiritVisage|Quicksilver|EdgeOfNight/.test(k)) return 2;
    return 1;
  }
  function itemModel(hero, sel) {
    const ranked = hero.builds.filter((b) => hasAll(b.items, sel)).sort(cmpB);
    const best = ranked[0];
    if (!best) return { ranked, best: null, cols: [] };
    const top3 = ranked.slice(0, 3), viable = ranked.slice(0, 20);
    const common = (k) => (top3.length >= 2 && top3.every((b) => b.items.includes(k)) ? 1 : 0);
    const breadth = (k) => viable.filter((b) => b.items.includes(k)).length;
    const anchors = best.items.map((k, i) => ({ k, i })).sort((a, b) => common(b.k) - common(a.k) || breadth(b.k) - breadth(a.k) || craftOrder(a.k, hero.role) - craftOrder(b.k, hero.role) || a.i - b.i).map((x) => x.k);
    const cols = anchors.map((anchor, idx) => {
      const fixed = anchors.filter((_, j) => j !== idx);
      const byKey = new Map();
      for (const b of hero.builds) {
        if (!hasAll(b.items, fixed) || !hasAll(b.items, sel)) continue;
        const k = minus(b.items, fixed)[0];
        if (!k) continue;
        const prev = byKey.get(k);
        if (!prev || cmpB(b, prev) < 0) byKey.set(k, { ...b, key: k });
      }
      const rows = [...byKey.values()].sort((a, b) => (b.key === anchor) - (a.key === anchor) || cmpB(a, b));
      return { anchor, fixed, rows };
    });
    const seen = new Set(), recs = [];
    for (const b of ranked) { const id = [...b.items].sort().join("|"); if (!seen.has(id)) { seen.add(id); recs.push(b); } if (recs.length >= 3) break; }
    return { ranked, best, cols, recs };
  }
  /* 站主 2026-11-04：裝備只看 MetaTFT 的評價、名次變動、頻率 */
  const chgText = (v) => (v == null ? "—" : (v > 0 ? "+" : "") + v.toFixed(2));
  const metrics = (b) => `評價 ${b.tier || "—"}｜名次變動 ${chgText(b.chg)}｜頻率 ${b.share != null ? pct(b.share) : "—"}${b.n < 30 ? "｜場數少，僅供參考" : ""}`;
  /* 單件排名（站主 2026-11-22：「裝備推薦那邊做個單件的排名，裡面包括神器跟聖光裝」）：MetaTFT 單件評價，這套陣容的範圍；
     資料在 S19 items.json 的 heroes[英雄].singles＝[key, 場數, 評價, 名次變動, 頻率, 種類 s／a／r]。只顯示評價、名次變動、頻率（站主 11/04）。 */
  const SGSTATE = {};
  function singlesBlock(c, hero) {
    const box = h("div", { class: "isingles" });
    if (!S19) return box;
    loadItems(c.id).then((d) => {
      const list = d?.heroes?.[hero.key]?.singles;
      if (!list?.length) return;
      const st = SGSTATE[c.id + hero.key] ||= { k: "all" };
      const KIND = { s: "一般", a: "神器", r: "聖光" };
      const draw = () => {
        box.textContent = "";
        const rows = list.filter((r) => st.k === "all" || r[5] === st.k);
        const mk = (r, i) => h("div", { class: "unit isg-row" }, h("span", { class: "isg-n", "aria-hidden": "true" }, String(i + 1)), icon("item", r[0], "sm"),
          h("span", null, h("b", null, itemName(r[0])), r[5] !== "s" ? h("span", { class: "tag " + (r[5] === "a" ? "isg-a" : "isg-r") }, KIND[r[5]]) : null,
            h("span", { class: "xs muted", style: "display:block" }, metrics({ tier: r[2], chg: r[3], share: r[4], n: r[1] }))));
        box.append(h("h4", { class: "irecs-h" }, `單件排名・${champName(hero.key)}（含神器、聖光）`),
          h("div", { class: "row pcats", role: "group", "aria-label": "裝備種類" }, ["all", "s", "a", "r"].filter((k) => k === "all" || list.some((r) => r[5] === k)).map((k) =>
            h("button", { class: "chip", type: "button", "aria-pressed": st.k === k ? "true" : "false", onclick: () => { st.k = k; draw(); } }, k === "all" ? "全部" : KIND[k]))),
          h("div", { class: "ilist isg-list" }, rows.slice(0, 10).map(mk)),
          rows.length > 10 ? h("details", null, h("summary", null, `再看 ${rows.length - 10} 件`), h("div", { class: "in ilist isg-list" }, rows.slice(10).map((r, i) => mk(r, i + 10)))) : "",
          h("p", { class: "xs muted" }, "照 MetaTFT 單件評價排（同評價再看名次變動，負的＝拿了比較好）；" + (hero.pooled ? `這套場數不夠，這裡是${champName(hero.key)}不限陣容的對局。` : "只算這套陣容核心棋子在場的對局。")));  // 2026-12-07 亞盧妮貓：場數不夠的棋子用角色整體數據
      };
      draw();
    });
    return box;
  }
  function itemArea(c) {
    const area = h("div", { class: "itemarea" });
    const heroes = c.itemModel || [];
    if (!heroes.length) { area.append(h("p", { class: "empty small" }, "這套陣容還沒有足夠的完整三件套紀錄（每種組合至少 5 場）。")); return area; }
    const st = ISTATE[c.id] ||= { hero: heroes[0].key, sel: [], msg: "" };
    const draw = () => {
      area.textContent = "";
      const hero = heroes.find((x) => x.key === st.hero) || heroes[0];
      // 站主 2026-11-09：「標籤不要用文字要用圖」→ 頭像＋角標（劍＝輸出、盾＝坦；角標數字＝第幾隻），輸出在左、坦在右；名字和角色放在滑過提示與讀屏
      const tabOf = (x) => {
        const tank = /坦/.test(x.role), rank = { 主C: 1, 副C: 2, 第二副C: 3, 第三副C: 4, 第四副C: 5, 主坦: 1, 副坦: 2, 第三坦: 3 }[x.role];
        const label = `${champName(x.key)}・${x.role}`;
        return h("button", { type: "button", role: "tab", class: "htab " + (tank ? "tank" : "carry") + (x.role === "可換主C" ? " alt" : ""), title: label, "aria-label": label,
          "aria-selected": x.key === hero.key ? "true" : "false", onclick: () => { st.hero = x.key; st.sel = []; st.msg = ""; draw(); } },
          icon("champion", x.key, "sm"), h("span", { class: "htab-mark", "aria-hidden": "true" }, roleGlyph(tank), rank ? h("b", null, String(rank)) : null));
      };
      const cTabs = heroes.filter((x) => !/坦/.test(x.role)), tTabs = heroes.filter((x) => /坦/.test(x.role));
      area.append(h("div", { class: "tabs hero-tabs", role: "tablist", "aria-label": "持裝英雄（劍＝輸出、盾＝坦）" }, cTabs.map(tabOf),
        cTabs.length && tTabs.length ? h("span", { class: "htab-sep", "aria-hidden": "true" }) : null, tTabs.map(tabOf)));
      // 站主 2026-11-04：裝備的解釋（評價怎麼看、每欄只亮一件）刪掉
      if (hero.simple) {  // S19 預測：只有攻略網的推薦裝，沒有場數
        // 2026-12-04：前三坦補齊時，很少拿整套裝的坦（generic）列這套的坦最常拿的（S18 同樣做法）
        area.append(h("p", { class: "small muted" }, hero.generic ? `${champName(hero.key)}（${hero.role}）在高手對局裡很少拿整套裝，先列這套的坦最常拿的：` : `${champName(hero.key)}（${hero.role}）的推薦裝（${hero.src === "pbe" ? (D.dataSourceTag ? D.dataSourceTag + "高手實際帶的" : "高手實際帶的") : `${hero.src || "攻略網"}，PBE 前預測`}）：`),
          h("div", { class: "irecs" }, h("div", { class: "irec first" }, h("div", { class: "irec-h" }, h("b", null, "推薦")),
            h("div", { class: "irec-i" }, hero.bis.map((k) => h("span", { class: "irec-it" }, icon("item", k, "sm"), h("span", { class: "xs" }, itemName(k))))))));
        area.append(singlesBlock(c, hero));
        return;
      }
      if (hero.itemsOnly) {
        area.append(h("p", { class: "notice small" }, hero.generic ? `${champName(hero.key)}（${hero.role}）在高手對局裡幾乎不拿裝，先列所有${/坦/.test(hero.role) ? "坦" : "輸出"}最常拿的裝備：`
          : `${champName(hero.key)}（${hero.role}）三件套紀錄不夠，先列最常拿的裝備：`),
          h("div", { class: "ilist" }, hero.itemsOnly.map((x) => h("div", { class: "unit" }, icon("item", x.key, "sm"), h("span", null, h("b", null, itemName(x.key)), h("span", { class: "xs muted", style: "display:block" }, `持有率 ${pct(x.rate)}`))))));
        area.append(singlesBlock(c, hero));
        return;
      }
      if (hero.pooled) area.append(h("p", { class: "notice small" }, /坦/.test(hero.role) ? `這套陣容裡${champName(hero.key)}拿三件裝的場數不夠，改用所有陣容裡${champName(hero.key)}當坦的三件套（坦裝和陣容關係較小，可以參考）。`
        : `這套陣容裡${champName(hero.key)}拿三件裝的場數不夠，改用所有陣容裡${champName(hero.key)}當輸出的三件套（可以參考）。`));
      const m = itemModel(hero, st.sel);
      const sel = h("div", { class: "selected-line" }, h("b", null, "已合裝："), st.sel.length ? st.sel.map((k) => h("button", { class: "chip", type: "button", "aria-pressed": "true", onclick: () => { st.sel = st.sel.filter((x) => x !== k); st.msg = ""; draw(); } }, icon("item", k, "xs"), itemName(k), " ×")) : h("span", { class: "small muted" }, "尚未選裝，顯示首選組合"),
        st.sel.length ? h("button", { class: "btn ghost", type: "button", onclick: () => { st.sel = []; st.msg = ""; draw(); } }, "清除選擇") : null);
      area.append(sel);
      if (st.msg) area.append(h("p", { class: "notice small", role: "status" }, st.msg));
      if (!m.best) { area.append(h("p", { class: "empty small" }, "目前條件沒有對得上的完整三件套紀錄，請取消一件已選裝。")); return; }
      const titles = ["最重要・優先合", "次重要・接著補", "補充・完成搭配"];
      const cols = h("div", { class: "icols" });
      area.append(cols);
      m.cols.forEach((col, i) => {
        const box = h("div", { class: "ilist" });
        const mk = (r) => {
          const isA = r.key === col.anchor, chosen = st.sel.includes(r.key);
          const b = h("button", { class: "irow " + (isA ? (chosen ? "on" : "lit") : "dim"), type: "button", "aria-pressed": chosen ? "true" : "false",
            onclick: () => { if (chosen) st.sel = st.sel.filter((x) => x !== r.key); else if (st.sel.length < 2) st.sel = [...st.sel, r.key]; else { st.msg = "最多選兩件；先點已選裝備取消。"; draw(); return; } st.msg = ""; draw(); } },
            icon("item", r.key, "sm"), h("span", { class: "irow-t" }, h("span", { class: "irow-nm" }, h("b", null, itemName(r.key)), isA && !chosen ? h("span", { class: "tag pick1" }, "首選") : chosen ? h("span", { class: "tag pick1" }, "已選") : null),
              h("span", { class: "irow-m" }, metrics(r))));
          return b;
        };
        col.rows.slice(0, 3).forEach((r) => box.append(mk(r)));
        const grp = h("div", { class: "igroup", "data-col": String(i) }, h("h4", null, titles[i]), h("p", { class: "xs muted ifixed" }, "搭配：", col.fixed.map(itemName).join("＋")), box);
        if (col.rows.length > 3) grp.append(h("details", null, h("summary", null, `再看 ${col.rows.length - 3} 件替代`), h("div", { class: "in ilist" }, col.rows.slice(3).map(mk))));
        if (col.rows.length === 1) grp.append(h("p", { class: "xs muted" }, "尚缺可比較的同欄替代；不等於沒有替代。"));
        cols.append(grp);
      });
      // 站主 2026-11-04：電腦上三欄並排（最重要／次重要／補充），推薦組合也並排
      area.append(h("h4", { class: "irecs-h" }, "完整搭配推薦"), h("div", { class: "irecs" }, m.recs.map((b, i) => h("div", { class: "irec" + (i ? "" : " first") },
        h("div", { class: "irec-h" }, h("b", null, `推薦 ${i + 1}`), b.promoted ? h("span", { class: "tag up" }, "評級高、場數夠，排前面") : null),
        h("div", { class: "irec-i" }, b.items.map((k) => h("span", { class: "irec-it" }, icon("item", k, "sm"), h("span", { class: "xs" }, itemName(k))))),
        h("div", { class: "xs muted" }, metrics(b))))));
      area.append(singlesBlock(c, hero));

      if (hero.detail) {
        const slot = h("div", null, h("p", { class: "small muted" }, "「選裝備看搭配」載入中…"));
        area.append(slot);
        loadItems(c.id).then((d) => {
          slot.textContent = "";
          const x = d?.heroes?.[hero.key];
          if (!x) { slot.append(h("p", { class: "small muted" }, "「選裝備看搭配」載入失敗，重新整理再試一次。")); return; }
          slot.append(finder(hero, x, d.label));
        });
      }
    };
    draw();
    return area;
  }

  // 預覽站：標出新手可能用不到的段落（D.reviewFlags，正式站沒有這份資料）
  function reviewWrap(key, ...kids) {
    const why = D.reviewFlags?.[key];
    if (!why) return kids;
    return [h("div", { class: "review" }, h("p", { class: "review-tag" }, h("b", null, "⚠ 新手可能用不到"), "（只有預覽看得到）", h("br"), why, h("br"), h("span", { class: "xs" }, "要刪或要留，跟我說一聲。")), ...kids)];
  }
  const ITEMS_P = {};
  let ITEMS19 = null;  // S19：所有陣容的「選裝備看搭配」放在一個檔（預覽站檔案數有上限）
  const loadItems = (cid) => (ITEMS_P[cid] ||= S19 ? (ITEMS19 ||= fetch(dataUrl("items.json")).then((r) => (r.ok ? r.json() : {})).catch(() => ({})))
    .then((all) => all?.[cid] || null) : fetch(dataUrl(`items/${cid}.json`)).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  /* 選裝備看搭配：選一件、兩件或三件，列出跟其他裝備的組合、頻率和成績（像 MetaTFT 探索功能的裝備篩選） */
  const FSTATE = {};
  function finder(hero, data, label) {
    if (!Array.isArray(data?.rows)) return h("p", { class: "small muted" }, "這隻的裝備搭配場數還不夠，先看上面的推薦裝。");
    const st = FSTATE[hero.key + hero.role] ||= { sel: [], tab: "standard" };
    const box = h("div", { class: "stack finder", style: "margin-top:16px" });
    const KINDS = [["standard", "普通道具"], ["artifact", "神器"], ["radiant", "聖光（輝煌）"], ["emblem", "紋章（轉職）"], ["other", "其他"]];
    const has = (row, sel) => { const pool = row.slice(0, 3); for (const k of sel) { const i = pool.indexOf(k); if (i < 0) return false; pool.splice(i, 1); } return true; };
    const draw = () => {
      box.textContent = "";
      box.append(h("h4", null, `選裝備看搭配（${champName(hero.key)}）`),
        h("p", { class: "xs muted" }, `選一件、兩件或三件，看${champName(hero.key)}帶著它們時，跟哪些裝備搭配最好。`));
      box.append(h("div", { class: "selected-line" }, h("b", null, "已選："),
        st.sel.length ? st.sel.map((k, i) => h("button", { class: "chip", type: "button", title: "取消這件", onclick: () => { st.sel.splice(i, 1); draw(); } }, icon("item", k, "xs"), itemName(k), " ×")) : h("span", { class: "small muted" }, "還沒選，先列最常見的組合"),
        st.sel.length ? h("button", { class: "btn ghost", type: "button", onclick: () => { st.sel = []; draw(); } }, "清除") : null));
      const avail = {};
      const restOf = (r) => { const rest = r.slice(0, 3); for (const k of st.sel) rest.splice(rest.indexOf(k), 1); return rest; };
      for (const r of data.rows || []) if (has(r, st.sel)) for (const k of new Set(restOf(r))) avail[k] = (avail[k] || 0) + r[3];
      const kindOf = (k) => data.kinds?.[k] || "other";
      const tabs = KINDS.filter(([k]) => Object.keys(avail).some((x) => kindOf(x) === k));
      if (!tabs.some(([k]) => k === st.tab) && tabs.length) st.tab = tabs[0][0];
      if (st.sel.length < 3) {
        box.append(h("div", { class: "tabs", role: "tablist", "aria-label": "裝備種類" }, tabs.map(([k, l]) =>
          h("button", { type: "button", role: "tab", "aria-selected": st.tab === k ? "true" : "false", onclick: () => { st.tab = k; draw(); } }, l))));
        box.append(h("div", { class: "fpick" }, Object.entries(avail).filter(([k]) => kindOf(k) === st.tab).sort((a, b) => b[1] - a[1]).map(([k, n]) =>
          h("button", { class: "pick", type: "button", onclick: () => { st.sel.push(k); draw(); } }, icon("item", k, "sm"), h("span", null, itemName(k)), h("span", { class: "xs muted" }, pct(n / data.total))))));
      }
      // 站主 2026-12-18「選了某個種類之後，下面的推薦就要包含這個種類」：組合裡（已選以外）至少要有一件目前分頁的種類
      const byTab = st.sel.length < 3 && tabs.length > 0;
      const tabName = (KINDS.find(([k]) => k === st.tab) || [])[1] || "";
      const rows = (data.rows || []).filter((r) => has(r, st.sel) && (!byTab || restOf(r).some((k) => kindOf(k) === st.tab))).slice(0, st.sel.length ? 30 : 10);
      box.append(h("p", { class: "small" }, (st.sel.length ? "含已選裝備" : "") + (byTab ? (st.sel.length ? "、又有" : "有") + tabName + "的組合：" : (st.sel.length ? "的組合：" : "最常見的組合："))));
      box.append(h("div", { class: "tablewrap" }, h("table", { class: "t finder-t" },
        h("tr", null, h("th", null, "組合"), h("th", null, "評價"), h("th", null, "名次變動"), h("th", null, "頻率")),
        rows.map((r) => { const rest = restOf(r);
          return h("tr", null, h("td", { class: "fcombo" }, [...st.sel, ...rest].map((k, i) => h("span", { class: i < st.sel.length ? "fsel" : null, title: itemName(k) }, icon("item", k, "xs")))),
            h("td", null, r[4] || h("span", { class: "muted", title: "不到 20 場，不給評價" }, "—")), h("td", null, chgText(r[5])), h("td", null, pct(r[3] / data.total)));
        }))));
      if (!rows.length) box.append(h("p", { class: "small muted" }, byTab ? `沒有含這些裝備又有${tabName}的組合（至少 5 場才列）。` : "沒有含這些裝備的組合（至少 5 場才列）。"));
    };
    draw();
    return box;
  }
  /* ---------- 這套怎麼玩（站主 2026-12-24「這個升等抽排根本廢話…整個網站的都是，要讓新手知道這個陣容怎麼玩」） ----------
     文字在 repo tools/play/content.py，跑 tools/play/build.py 寫進 PLAYN。取代原本照公式產生的「一句話選陣／各階段重點／升等抽牌／這套不適合」。
     [[名字]]＝圖示＋名字；站主在預覽站「修改文字」照樣能改，自己打 [[阿璃]] 也會變圖示。 */
  // ── 同一套只是上限不同的陣容併在一起（站主 2026-12-24「七離子的陣容是不是該跟這個五離子並在一起，只是一個是上限」）
  // 資料和站主存的盤都不動，只在畫面上併：from 收起來、舊網址轉到 into；要還原把這一筆拿掉就好。
  // at＝併的時間：站主之後自己在編輯器存過 into 的盤，就照站主存的
  const MERGE19 = [
    // 7 離子（8 等）→ 5 離子（9 等上限）。8 等用站主 5離子 的盤，布蕾爾換歐羅拉、先拿關的裝（站主：「8等的時候就放兔子不要布蕾爾，然後兔子拿關的裝備，等關二了再給他」）
    { into: "s19_full_ionic_spark", from: "custom19_mxiivena", at: "2026-12-24T09:30:00.000Z",
      bd: (a, b) => ({ lv8: mgUnits(b.lv8, (us) => { const hold = us.find((u) => u.key === "Gwen")?.items || []; return us.map((u) => (u.key === "Briar" ? { ...u, key: "Aurora", pos: [3, 0], items: hold.slice() } : u.key === "Gwen" ? { ...u, items: [] } : u)); }), lv9: b.lv9, lv10: b.lv10 }),
      set: { oneLiner: "8 等開 7 離子穩血、領錢，血夠再上 9 拆回 5 離子，找關、好運姐這些五費二星。", stages: { late: "9 等補雷歐娜、努努和威朗普、蒙多醫生，拿掉伊莉絲、歐羅拉，7 離子拆回 5 離子。五費還沒二星之前，不要急著拆。" } } },
    // 金絲貓 → 好運95（10 等上限）。好運95 原本 10 等是 4 離子，超過級距；改成金絲貓 9 等盤梅爾換剎雅、補好運姐，剛好 4 金曲製造機
    { into: "s19pbe_encore_yuumi", from: "custom19_mxvzfetb", at: "2026-12-24T09:30:00.000Z",
      bd: (a) => ({ lv10: mgUnits(a.lv9, (us) => us.map((u) => (u.key === "Mel" ? { ...u, key: "Xayah", items: [] } : u)).concat({ key: "MissFortune", star: 2, items: MF_ITEMS, pos: [3, 1] })) }),
      set: { stages: { late: "9 等補斯米奇。血和錢都還夠再上 10：梅爾換剎雅、補好運姐，開 4 金曲製造機，好運姐二星就是這套的上限。" } } },
    // 殺戮維爾戈 ← 四殺戮犽宿犽凝：8 等盤 7/8 一樣，追不到維爾戈三星就是四殺戮那種打法
    { into: "s19_viego_flex_with_friends", from: "s19pbe_slayer_yasuo_yone", at: "2026-12-24T09:30:00.000Z", stats: true, set: { rangeCeil: "中" } },
    { into: "s19_viego_flex_with_friends__slayer_emblem", from: "s19pbe_slayer_yasuo_yone__slayer_emblem", at: "2026-12-24T09:30:00.000Z" },
    // 7心鋼 ← 心鋼慨影：9 等盤就是 7心鋼，差在開局先追慨影三星
    { into: "custom19_mxprstiv", from: "s19_your_strongest_kayn", at: "2026-12-24T09:30:00.000Z", stats: true }];
  const MF_ITEMS = ["InfinityEdge", "SpearOfShojin", "GiantSlayer"];
  const mgUnits = (b, f) => (b?.units?.length ? { ...b, units: f(b.units) } : null);
  const mgBoards = (m, a, b) => Object.fromEntries(Object.entries(m.bd ? m.bd(a || {}, b || {}) : {}).filter(([, v]) => v?.units?.length));
  function mergeData19() {
    for (const m of MERGE19) { const a = D.comps.find((c) => c.id === m.into), b = D.comps.find((c) => c.id === m.from); if (!a || !b) continue;
      a.boards = { ...a.boards, ...mgBoards(m, a.boards, b.boards) };
      if (m.stats && a.stats && b.stats) { const x = a.statsMeta.games, y = b.statsMeta.games, w = (p, q) => (p == null || q == null ? p : +((p * x + q * y) / (x + y)).toFixed(4));
        a.stats = Object.fromEntries(Object.entries(a.stats).map(([k, v]) => [k, w(v, b.stats[k])])); a.statsMeta = { ...a.statsMeta, games: x + y, players: null }; a.freq = +((a.freq || 0) + (b.freq || 0)).toFixed(4);
        if (a.range && b.range) a.range = { ...a.range, floorRate: w(a.range.floorRate, b.range.floorRate), ceilRate: w(a.range.ceilRate, b.range.ceilRate) }; }
      const { rangeCeil, ...set } = m.set || {}; Object.assign(a, set); if (rangeCeil && a.range) a.range.ceil = rangeCeil;
      b.status = "merged"; b.hidden = true; delete b.watch; (D.aliases ||= {})[m.from] = m.into; }
    // 「轉哪套」指到被併掉的：改指併進去的那套，指到自己或重複的拿掉
    const to = Object.fromEntries(MERGE19.map((m) => [m.from, m.into]));
    for (const c of D.comps) if (Array.isArray(c.switchTo) && c.switchTo.some((x) => to[x.id])) { const seen = new Set([c.id]); c.switchTo = c.switchTo.filter((x) => !to[x.id]).filter((x) => !seen.has(x.id) && seen.add(x.id)); }
  }
  function mergeOwner19() {
    for (const m of MERGE19) { if (!D.comps.some((c) => c.id === m.into)) continue;
      O.custom = O.custom.filter((x) => x.id !== m.from); const a = O.boards[m.into], b = O.boards[m.from]; if (!m.bd || (a?.at || "") > m.at) continue;
      const A = D.comps.find((c) => c.id === m.into), B = D.comps.find((c) => c.id === m.from), o = mgBoards(m, a || A.boards, b || B?.boards);
      if (Object.keys(o).length) O.boards[m.into] = { ...(a || {}), ...o, compId: m.into, at: a?.at || "", main: a?.main || A.ownerMain || 8 }; }
  }
  const PLAYN = {"s19pbe_renegade_graves__qiyana":{"sum":"停在 6 等，把[[姬亞娜]]和[[古拉格斯]]追到三星，再往上升補 True Damage 和叛徒。","go":["2 階段來了 1、2 張[[姬亞娜]]就可以先留，不用等到 3 張","做得出[[夜色緣界]]或[[正義手套]]"],"no":["有人也在抽[[姬亞娜]]。二費卡池就那些，兩家搶很難三星"],"s2":"K/DA 和叛徒的牌都先留。湊到 3 隻不同的，[[伊芙琳]]就會進商店。這時候不用升等，錢存著。","s3":"3-2 升 6 等就停住。錢留 50，多的才拿去抽，主要找[[姬亞娜]]和[[古拉格斯]]。","s4":"[[姬亞娜]]大概 4-2 前後三星。三星了就慢慢升 7、升 8，[[伊芙琳]]的三星順路補。","s5":"7 等先補[[葛雷夫]]。8 等補[[犽宿]]和[[阿卡莉（True Damage）]]開五 True Damage。9 等再放一隻[[派克]]，叛徒就有四隻。","stop":"[[姬亞娜]]三星。[[伊芙琳]]差一兩張可以補，其他的不用追。","bad":"4 階段中還沒三星就先上 7 等，7 等照樣抽得到二費，不用死守 6 等。","t":{"n":24,"lv":{"5":"3-1","6":"3-2","7":"4-6","8":"5-5","9":"6-1"},"hp":[88,73,66,46]}},"s19_edm_jax_reroll":{"sum":"先把[[瑟菈紛]]解出來，停 6 等追[[賈克斯]]、[[納瑟斯]]三星，7 等補[[雷歐娜]]。","go":["2 階段來了好幾張[[賈克斯]]","有免費重抽的增幅，解[[瑟菈紛]]不用自己花錢"],"no":["沒有保鑣徽章、血又少。12/18 才砍過[[賈克斯]]，沒有以前那麼好混"],"s2":"2-4 選秀前重抽商店滿 4 次，[[瑟菈紛]]才會出現，過了就沒了。2-5 數一下，[[賈克斯]] 3 張、[[納瑟斯]] 2 張就往這套走。","s3":"3-2 升 6 等停住，先抽出兩隻二星的二費，再存回 50 金慢慢追。","s4":"[[賈克斯]]大概 4-2 三星，三星就升 7 放[[雷歐娜]]。[[納瑟斯]]通常要到 5-1，留 50 金慢慢補。","s5":"8 等補[[菲艾]]開電子舞曲。[[瑟菈紛]]每場打完會送棋子，一費差一張三星就等她送。","stop":"[[賈克斯]]、[[納瑟斯]]三星。一費不用特地花錢追。","bad":"[[納瑟斯]]在前期只給一件裝。古典樂棋子帶滿兩件會把[[煞蜜拉]]放進商店，二費會更難抽。","ck":"能連敗存錢的只有賭二費的陣容，這套就是。拿到保鑣徽章、戰力又選得對，一樣打得到前面。","t":{"n":19,"lv":{"5":"3-1","6":"3-2","7":"4-5","8":"5-3"},"hp":[84,66,55,34]}},"s19_league_of_draaaaven":{"sum":"3-5 上 7 等，留 50 金慢慢追[[達瑞文]]、[[布郎姆]]、[[凱莎]]三星。","go":["開局就送三費，或早早有[[達瑞文]]","做得出[[精進之矛]]和[[無盡之刃]]","拿到神器增幅，這套很吃神器"],"no":["3 階段血已經很少。賭三費要花很多錢，撐不到三星就出局"],"s2":"要贏。用[[吶兒]]、[[歐拉夫]]加[[布郎姆]]打工，裝備早點合。","s3":"看到[[伊羅旖]]就養著，她放夠技能會變硬還會給錢。3-5 前後升 7 等開始找三費。","s4":"留 50 金，多的才抽。[[逆命]]是五費，升 8 之後看到再買。","s5":"大概 5-2 前後三星。三星之後升 8 補[[汎]]、[[逆命]]。","stop":"[[達瑞文]]和[[布郎姆]]都要三星。前排站不住，後面再痛也沒用。","bad":"血快沒了就把錢花掉，先把[[布郎姆]]追上去。","ck":"三費很缺錢，順的節奏是 2-1、3-2 選裝備，4-2 拿一個大經濟。四階段用血換錢，常常還是抽不到，所以不太推薦。","t":{"n":27,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"5-5"},"hp":[90,70,69,40]}},"s19_classic_jhin":{"sum":"前面讓血疊古典樂，把[[瑟雷西]]解出來。4-2 上 8 找[[燼]]和[[瑟雷西]]，9 等靠[[弗拉迪米爾]]、[[斯米奇]]二星衝名次。","go":["2 階段有[[卡特蓮娜]]、[[納瑟斯]]或[[睿娜妲．格萊斯克]]","大劍多，做得出[[無盡之刃]]、[[最後耳語]]、[[死神之刃]]"],"no":["外面已經有人在開古典樂。牌就那幾張，撞到很難二星","散件都是水滴、大棒，[[燼]]用不到"],"s2":"最晚 2-5 要開兩古典樂。敵人被迷倒累計 275 秒才會出[[瑟雷西]]，越早開越好，打野怪也算。這段輸了沒關係，錢照樣吃利息。","s3":"[[瑟雷西]]大概 3 階段中會解開，他有主唱，主唱的牌先留一隻陪他。[[煞蜜拉]]來了可以先拿[[燼]]的裝打。","s4":"4-2 上 8，手上要有 40 金左右。升 8 後最前面兩排只放一隻坦，打一場就會解開[[弗拉迪米爾]]，之後再擺回來。","s5":"升 9 前留一隻金曲製造機（[[姍娜]]、[[剎雅]]都行），9 等多放她就有 9 個羈絆，[[斯米奇]]會進商店。","stop":"[[瑟雷西]]二星最重要，再來是[[燼]]。血還有 60 以上、有一隻二星又頂得住，就留 30 金往 9 走，高手多在 5-2 前後升。","bad":"血很低就別衝 9 等，把 8 等這張盤抽到二星，先保名次。","ck":"增幅拿一個經濟就好，其他選戰力和裝備。[[弗拉迪米爾]]一定要有回魔的裝，[[藍Buff]]、[[適性神盔]]都行，沒有的話常常打到結束都還沒放技能。[[燼]]不用做[[巨人殺手]]和[[打手連枷]]，古典樂本來就給很多增傷。","t":{"n":67,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[87,60,48,35]}},"s19_do_it_malzahar__reroll":{"sum":"2、3 階段靠裝備贏，3-5 上 7 等追[[馬爾札哈]]三星。","go":["2-1 就有[[馬爾札哈]]，手上又有法系裝","拿到不世之才或經紀人徽章"],"no":["前面就在輸。沒有錢和血，三費追不到三星"],"s2":"[[馬爾札哈]]帶裝上場，配[[妮可]]、[[艾克]]、[[塔里克]]打工，能贏就贏。","s3":"3-2 看盤面。有兩隻二星就繼續拚，沒有就改走八等四費。3-5，最晚 4-1 升 7 開始追。","s4":"留在 7 等抽[[馬爾札哈]]、[[艾克]]、[[布郎姆]]。盤上有 4 隻不世之才，[[亞盧妮]]會自己解開。","s5":"[[馬爾札哈]]三星就升 8，補[[阿姆姆]]。商店出現樂團的樂器就收，五種收齊加上他打滿 6 萬傷害會出[[巴龍納什]]。","stop":"[[馬爾札哈]]三星就升等，不要等全部三星。","bad":"[[阿姆姆]]一直不來，就用[[艾克]]當主坦。","ck":"沒有徽章的話比較不建議，5 階段會打不太贏。增幅順序是 2-1、3-2 拿裝備，4-2 拿大經濟。","t":{"n":17,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"5-6"},"hp":[95,71,68,43]}},"s19_full_rock_music_idol__fx_omx5wfkwc":{"sum":"四隻重裝戰士在前面擋，[[汎]]在後面打，[[葛雷夫]]衝進去打。4-2 上 8，前排有一隻二星就很穩。","go":["做得出[[鬼索的狂暴之刃]]","2 階段有[[吶兒]]、[[歐拉夫]]、[[塔里克]]這些前排和射手"],"no":["外面有人玩海灘流行樂或別的[[汎]]。[[札克]]很多人要"],"s2":"[[吶兒]]帶輸出裝，[[歐拉夫]]、[[塔里克]]頂前面。輸了也沒關係，搖滾樂、炫技射手、重裝戰士的牌先留。","s3":"數一下搖滾樂和炫技射手的星級，不重複的加起來 5 個，7 等[[汎]]就會出現。5 隻不同的重裝戰士或海灘流行樂會解[[札克]]。","s4":"4-2 上 8。[[汎]]、[[葛雷夫]]、[[札克]]先找到二星。","s5":"站穩再升 9，[[派克]]或[[逆命]]要追到一隻二星。[[派克]]要打完一場手上還有 85 金才會出現，錢緊就找[[逆命]]。","stop":"[[汎]]和[[札克]]二星，[[葛雷夫]]二星更好。","bad":"前排抽不到[[札克]]就用[[約瑞科]]頂，誰先二星坦裝給誰。","ck":"[[葛雷夫]]真的很強。這套沒人搶的時候下限很高，看到兩家在搶就換。","t":{"n":74,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-3"},"hp":[90,73,61,42]}},"s19_monkey_kong":{"sum":"這套本質也是 95（9 等找五費）的陣容，但 8 等要先 D 牌，靠[[剎雅]]、[[悟空]]二星穩血，再上 9 找五費二星。[[悟空]]、[[李星]]、[[珍娜]]都要[[剎雅]]在場上才解得開。","go":["4-2 血還有 70 左右","3-2 前就來了[[剎雅]]","做得出[[無盡之刃]]、[[精進之矛]]"],"no":["4-2 血已經很少，撐不到 9 等五費二星","場上很多人在壓等級賭牌。他們先成型，你 8 等沒抽到就追不上"],"s2":"[[安妮]]、[[凱能]]、[[歐拉夫]]隨便打工，盡量保血。","s3":"[[剎雅]]一來就放上場，一星也放。[[悟空]]要全隊打滿 25,000 傷害，[[珍娜]]要拿滿 25 利息，都要她在場上才算。","s4":"4-2 上 8，先 D 牌穩血，找二星[[剎雅]]和[[悟空]]。[[李星]]要對玩家造成 40 傷害，多贏幾場就會來。","s5":"上 9 找五費二星：[[李星]]、[[珍娜]]、[[好運姐]]、[[蒙多醫生]]。8 等一直抽不到二星[[剎雅]]也別拖，直接升 9。古風四隻到齊選卷軸，不確定會不會連輸就選天祈之卷，比較穩。","stop":"8 等：[[剎雅]]、[[悟空]]二星，血穩住就停。9 等：五費二星。","bad":"[[李星]]、[[珍娜]]還沒解開，先放[[好運姐]]、[[蒙多醫生]]這種五費頂著。","t":{"n":40,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[91,79,70,46]}},"custom19_mx886aoh":{"sum":"前面用什麼打工都可以，4-2 上 8 找[[阿璃]]和[[蓋倫]]二星。","go":["法系裝多：[[寶石手套]]、[[精進之矛]]、[[死亡之帽]]","想不到玩什麼的時候，這套不用挑開局"],"no":["已經有兩家在玩[[阿璃]]。這套最大的問題就是太多人玩"],"s2":"賭一個能贏的打工盤。[[賽特]]、[[卡桑帝]]、[[納瑟斯]]放前面，法系裝先給[[柔依]]或[[卡爾瑟斯]]。","s3":"心鋼之聲和不世之才的牌留 4 隻不同的，7 等就會解[[亞盧妮]]。","s4":"4-2 上 8，把[[阿璃]]、[[亞盧妮]]、[[蓋倫]]抽到二星。","s5":"9 等補[[奈德麗]]，四編舞者就開了。","stop":"[[阿璃]]、[[蓋倫]]二星就可以存錢。","bad":"[[阿璃]]被搶就改用[[亞盧妮]]配[[悠咪]]，裝備都接得過去。","ck":"一隻四費二星輸出加[[蓋倫]]二星就很能打。[[奈德麗]]來了、[[阿璃]]也二星，心鋼之聲可以拆掉。","t":{"n":45,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-5"},"hp":[87,65,54,38]}},"s19_viego_flex_with_friends":{"sum":"殺戮者前期最好贏，一路贏到 3-5 上 7 等，追[[維爾戈]]三星。","go":["2-1 有[[維爾戈]]，或[[卡特蓮娜]]、[[慨影]]來得多","做得出[[無盡之刃]]、[[夜色緣界]]"],"no":["前面一直輸。這套就是靠開局贏來的血和錢去追"],"s2":"[[維爾戈]]、[[卡特蓮娜]]、[[慨影]]、[[阿姆姆]]四隻就很強，裝備直接給[[維爾戈]]。","s3":"補[[布蕾爾]]。3-5 升 7 等開始找三費。","s4":"留 50 金慢慢抽。7 等殺戮者的星級加到 6 個（例：二星[[維爾戈]]、二星[[布蕾爾]]、二星[[卡特蓮娜]]），[[犽宿]]會進商店。","s5":"[[維爾戈]]大概 5-1 前後三星，再補[[阿姆姆]]、[[布蕾爾]]。5-6 前後才升 8。","stop":"[[維爾戈]]三星，再來追[[阿姆姆]]、[[布蕾爾]]。","bad":"三費一直抽不到，4 階段先把前排弄到二星保血，不要硬留 50 金。","ck":"殺戮者是很強的前期過渡，[[卡特蓮娜]]、[[慨影]]看到都會留。","t":{"n":32,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"5-6"},"hp":[91,80,68,43]}},"s19_full_ionic_spark":{"sum":"整場都在湊離子火花，本質是 95。8 等靠[[吉茵珂絲]]、[[希瓦娜]]穩血，上 9 找[[關]]、[[好運姐]]二星才打得贏。","go":["開局就有 3 隻離子火花，[[尤娜拉]]、[[安妮]]、[[伊莉絲]]最順","有[[鬼索的狂暴之刃]]","4-2 血還有 70 左右"],"no":["2 階段湊不到 3 隻。沒贏就沒有東西可以滾"],"s2":"三隻直接開，[[尤娜拉]]帶[[鬼索的狂暴之刃]]。這套要連勝，裝備早點合。","s3":"二星[[安妮]]給一件裝，[[泰貝爾]]會來。7 等把三件裝塞在同一隻離子火花身上，[[吉茵珂絲]]就解開了。","s4":"4-2 上 8，找[[吉茵珂絲]]、[[希瓦娜]]。[[關]]要粉絲應援滿 250 次，開越多隻越快。","s5":"5-2 前後升 9 補[[雷歐娜]]，找[[好運姐]]、[[關]]二星。","stop":"8 等：[[吉茵珂絲]]、[[希瓦娜]]二星就停，錢拿去升 9。9 等：[[關]]、[[好運姐]]二星。","bad":"[[歐羅拉]]抽不到就先放[[拉克絲]]湊隻數。","t":{"n":24,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[97,87,86,52]}},"s19pbe_choreo_ahri_nidalee__ahri__fx_omx5t6opu":{"sum":"[[阿璃]]和[[悠咪]]誰先二星就誰帶裝，4-2 上 8 抽。","go":["法系裝多，[[精進之矛]]一定要有","[[卡爾瑟斯]]、[[柔依]]打工有贏"],"no":["[[阿璃]]、[[悠咪]]都有人在搶"],"s2":"[[卡爾瑟斯]]、[[拉克絲]]、[[柔依]]挑一隻帶裝就好，前面放[[塔里克]]、[[歐拉夫]]。","s3":"[[加里歐]]、[[路西恩]]、[[伊羅旖]]先留，8 等都用得到。","s4":"4-2 上 8。[[悠咪]]二星、[[阿璃]]還一星，裝備就先放[[悠咪]]身上。","s5":"9 等先補[[奈德麗]]，多開一個編舞者。","stop":"[[阿璃]]或[[悠咪]]二星，加一隻二星前排。","bad":"主坦看[[蓋倫]]和[[雷歐娜]]誰星級高就給誰。大劍多可以做[[史特拉克手套]]給[[蓋倫]]。","t":{"n":10,"lv":{"5":"2-6","6":"3-1","7":"3-5","8":"4-2","9":"5-6"},"hp":[93,78,63,39]}},"s19pbe_aurora_locke":{"sum":"[[歐羅拉]]打一輪、[[洛克]]跳進去補刀。8 等就能打很久，但是很吃裝備。","go":["有神器、聖光裝，或適合這套的戰力增幅","錢多，存得到 85 金"],"no":["裝備普通、也沒有特別的增幅。三隻都要裝，沒裝打不動"],"s2":"[[尤娜拉]]、[[希格斯]]、[[賽特]]先打工，主要是保血和存錢。","s3":"7 等打完一場手上還有 85 金，[[派克]]才會出現。把一件鎖子甲給法師或射手，會解出[[亞歷斯塔]]。","s4":"[[派克]]解了再升 8，先升 8 錢就花掉了。[[歐羅拉]]、[[洛克]]、[[亞歷斯塔]]找二星。","s5":"8 等把這三隻都抽到二星。血很多再升 9 補[[銳兒]]。","stop":"[[歐羅拉]]、[[洛克]]、[[亞歷斯塔]]都二星。這套上限不高，不用急著衝 9。","bad":"裝不夠分的話，先顧[[歐羅拉]]和[[亞歷斯塔]]。","ck":"沒有光裝、神器這類東西，不推薦玩。站位很重要，對面主C 在左邊，[[洛克]]就站左邊第三格，在右邊就站右邊第三格，[[亞歷斯塔]]頂在他旁邊。","t":{"n":37,"lv":{"5":"2-6","6":"3-2","7":"3-5","8":"4-2","9":"5-5"},"hp":[88,69,50,36]}},"s19_too_fast_kayle":{"sum":"[[凱爾]]要先解鎖，殺五社和迅捷先鋒的牌從前期就要留。4-2 上 8 找她二星。","go":["前面有人能先帶[[鬼索的狂暴之刃]]、[[寶石手套]]過渡","有[[歐拉夫]]、[[吶兒]]、[[希格斯]]、[[巴德]]這些牌"],"no":["外面有人也在玩，或手上有更好的低費可以賭","7 等前湊不到 4 隻不同的殺五社或迅捷先鋒，[[凱爾]]不會出現"],"s2":"[[希格斯]]或[[尤娜拉]]先帶輸出裝，[[歐拉夫]]頂前面。","s3":"殺五社、迅捷先鋒看到就留，備戰席放著也算。湊到 4 隻不同的，7 等就會解[[凱爾]]。","s4":"4-2 上 8，[[凱爾]]多半 4-3 前後就二星。前排找[[札克]]、[[約瑞科]]。","s5":"錢夠就升 9 補[[婕莉]]，她二星會強很多。","stop":"[[凱爾]]二星加一隻二星主坦。","bad":"[[派克]]要 85 金才會來，沒錢就不等他。","ck":"[[凱爾]]比較難解，要提早留牌。不想被卡住就玩高迅捷的版本，留迅捷先鋒順便就解開了。","t":{"n":28,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-3"},"hp":[92,70,59,37]}},"s19_true_damage_special_casout_375__senna":{"sum":"2 階段翻 B 面輸著拿閃光，7 等翻回 A 面，追[[姍娜]]三星。","go":["有 True Damage 的增幅或徽章","很早就來[[姍娜]]，配[[凱能]]、[[姬亞娜]]"],"no":["沒有徽章也沒有增幅，又已經贏了幾場。這套要不就連敗、要不就連勝"],"s2":"[[姍娜]]、[[凱能]]、[[姬亞娜]]開三 True Damage，翻 B 面輸過去，錢存起來。","s3":"3-2 升 6 等。前面連敗很順的話，3-5 選秀完就升 7。","s4":"4-1 前後 7 等，[[姍娜]]和主坦先二星，翻回 A 面。留 50 金慢慢追。True Damage 的星級加到 6 個會解[[犽宿]]，第二套裝給他，再補[[剎雅]]。","s5":"[[姍娜]]三星就升 8 補[[犽凝]]。閃光滿 320 會解出[[阿卡莉（True Damage）]]，拿掉[[姬亞娜]]換她。","stop":"[[姍娜]]三星。主坦[[阿姆姆]]、[[布郎姆]]、[[艾克]]看誰先來，不用死等一隻。","bad":"差一兩張、或血快沒了，才把 50 金花下去。"},"s19pbe_encore_yuumi":{"sum":"8 等這張盤一次開 9 個羈絆，爵士樂會讓全隊一起變強。[[悠咪]]和[[吉茵珂絲]]誰先二星就給誰裝。","go":["[[尤娜拉]]、[[伊莉絲]]、[[安妮]]開局順","裝備多，法系物理都能用"],"no":["外面兩家以上在搶[[吉茵珂絲]]、[[希瓦娜]]"],"s2":"[[尤娜拉]]帶裝打工，配[[伊莉絲]]、[[安妮]]開三離子火花。","s3":"7 等把三件裝塞在同一隻離子火花身上，解[[吉茵珂絲]]。[[加里歐]]、[[路西恩]]、[[布郎姆]]先留。","s4":"4-2 上 8，照盤面一格一格補。換掉一隻可能一次少兩個羈絆，不要亂動。","s5":"8 等就有 9 個羈絆，升 9 等[[斯米奇]]自己會出現。升之前先數，掉到 8 個就不會來。","stop":"[[悠咪]]或[[吉茵珂絲]]二星，[[希瓦娜]]二星。","bad":"[[吉茵珂絲]]沒來可以拿[[剎雅]]頂，但離子火花會斷，要再放一隻[[布蕾爾]]或[[伊莉絲]]補回三隻，才數得到 9 個。","ck":"增幅選兩個裝備、一個經濟最好，這套吃裝備大於戰力。[[悠咪]]二星、盤面不好看的話，就留在 8 等把二星抽齊。","t":{"n":49,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[94,75,63,41]}},"s19_full_rock_music_idol":{"sum":"後排四隻炫技射手、前排四隻重裝戰士，靠[[汎]]越打越痛。","go":["有[[鬼索的狂暴之刃]]，2 階段來了[[吶兒]]、[[歐拉夫]]、[[塔里克]]"],"no":["外面已經有人在玩[[汎]]"],"s2":"[[吶兒]]帶裝打工最好，前面放[[歐拉夫]]、[[塔里克]]。輸了就算了，搖滾樂和炫技射手留著。","s3":"搖滾樂、炫技射手的星級加起來 5 個，7 等就有[[汎]]。一星先上場就能贏。","s4":"4-2 上 8，[[汎]]先二星，再找[[約瑞科]]或[[札克]]。","s5":"升 9 補[[派克]]，他跟[[逆命]]至少要追到一隻二星。[[逆命]]二星是拿第一的機會，多的法系裝給他。","stop":"[[汎]]二星加一隻二星前排。","bad":"[[派克]]要手上 85 金才會來。錢緊就用[[達瑞文]]、[[逆命]]繼續打，這套不靠他也行。","t":{"n":48,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[93,75,69,55]}},"s19_ashcrocodile_reroll":{"sum":"停 6 等追[[艾希]]、[[露璐]]、[[安妮]]三隻三星，[[露璐]]給攻速，[[艾希]]負責打。","go":["開局有[[希格斯]]和海灘流行樂的牌","第一個增幅拿得到裝備"],"no":["裝備來得慢。[[艾希]]要有一隻海灘流行樂帶滿兩件裝才會解"],"s2":"先找二星[[希格斯]]，給他一件裝，[[柯布柯]]就會來。兩隻一起放滿 10 次技能，[[露璐]]也會解開。","s3":"把[[艾希]]要的兩件裝先放[[塔里克]]身上解她，她來了就賣掉[[塔里克]]把裝拿回來，再買一隻補上。3-2 前後升 6 等停住。","s4":"留 50 金慢慢追。[[塔里克]]、[[星朵拉]]、[[希格斯]]二星就夠，錢不要花在他們身上。","s5":"三隻三星才往上升，7、8 等補[[札克]]、[[塔莉雅]]。","stop":"[[艾希]]、[[露璐]]、[[安妮]]三星。","bad":"[[安妮]]技能就有重創，不用另外做重創裝。裝先給[[艾希]]和[[露璐]]。"},"custom19_mxiivena":{"sum":"這套本質是 95（9 等找五費）的陣容，最後靠五費二星贏。但 8 等要先 D 牌穩血，再上 9 找五費。","go":["4-2 血還有 70 左右","[[尤娜拉]]、[[伊莉絲]]、[[安妮]]三隻開局","有[[鬼索的狂暴之刃]]、[[無盡之刃]]"],"no":["4-2 血已經很少，撐不到 9 等五費二星","2 階段湊不到 3 隻離子火花"],"s2":"[[尤娜拉]]帶[[鬼索的狂暴之刃]]，三隻離子火花加[[賽特]]頂前面。","s3":"3-5 前後 7 等，三件裝塞同一隻離子火花，解出[[吉茵珂絲]]。","s4":"4-2 上 8，先 D 牌穩血，找[[吉茵珂絲]]、[[希瓦娜]]二星。血穩住就停手，錢存去升 9。","s5":"上 9 找五費二星：[[關]]、[[好運姐]]、[[努努和威朗普]]、[[蒙多醫生]]。五隻離子火花留著就好。","stop":"8 等：[[吉茵珂絲]]、[[希瓦娜]]二星，血穩住就停。9 等：五費二星。","bad":"剛上 9 等血很少、五費都一星，8 等那幾隻二星先留在場上，不要急著換。"},"custom19_mxvzfetb":{"sum":"上 9 等靠[[好運姐]]二星收尾，8 等這段先用[[悠咪]]撐。","go":["[[尤娜拉]]、[[伊莉絲]]、[[安妮]]開局順、血很多","4-2 拿得到經濟增幅"],"no":["4-2 血已經很少。9 等要錢也要血，缺一個就停在 8 等打四費"],"s2":"離子火花三隻打工，能贏就贏。","s3":"一路吃利息，[[加里歐]]、[[路西恩]]、[[布郎姆]]留著。","s4":"4-2 上 8，[[悠咪]]和[[希瓦娜]]二星就停手，錢存去升 9。","s5":"9 等先多放一隻[[梅爾]]湊滿 9 個羈絆，[[斯米奇]]進商店後換他上。錢都拿去找[[好運姐]]二星。","stop":"[[好運姐]]二星、[[希瓦娜]]二星。","bad":"[[好運姐]]沒來之前，她的裝先給[[路西恩]]。"},"s19_tempo_bard":{"sum":"3-5 上 7 等，追[[巴德]]和[[加里歐]]三星，用爵士樂加全隊。","go":["2 階段有[[加里歐]]、[[希格斯]]，而且在贏","有[[巴德]]和一件回魔裝"],"no":["前面沒有節奏，賭三費會先沒血"],"s2":"[[希格斯]]帶裝、[[加里歐]]當坦，[[巴德]]先跟著上。","s3":"[[路西恩]]補進來開三爵士樂，[[斯溫]]跟[[加里歐]]湊兩主唱。血多就 3-5 升 7 等開始追。","s4":"留 50 金抽[[巴德]]、[[加里歐]]，[[梅爾]]看到就買。","s5":"[[巴德]]三星再升 8，補[[阿姆姆]]或五費。","stop":"[[巴德]]三星、[[加里歐]]三星。","bad":"[[巴德]]遲遲不來，裝備先放[[梅爾]]身上。","ck":"前面最好是別人在打，[[巴德]]在旁邊輔助。那件號角會把他的技能換成給錢，要靠他輸出就別放，不然他完全沒戰力。"},"s19_legndary_zeri_flex":{"sum":"一路保血存錢，5-1 上 9 等找[[婕莉]]、[[菲艾]]、[[蒙多醫生]]二星。","go":["2、3 階段連勝，4-2 血還有 70 左右","有經濟增幅，或會送五費的增幅"],"no":["4-2 沒有經濟增幅、血又掉很多。這時候留 8 等打四費"],"s2":"有什麼強放什麼，[[希格斯]]、[[尤娜拉]]、[[賽特]]都行。2 階段不買太貴的牌。","s3":"贏得順就照樣存錢。[[古拉格斯]]、[[雷歐娜]]看到先留，晚了會被賭牌的人拿光。","s4":"4-2 上 8 先放四費撐著，只抽到不會輸就停。4-5 到 5-1 之間升 9。","s5":"錢全部拿去抽五費。[[婕莉]]二星前，先用[[菲艾]]撐。","stop":"[[婕莉]]二星加一隻二星五費坦。","bad":"[[蒙多醫生]]還沒來或還是一星，就換一隻[[銳兒]]上來拿坦裝。","ck":"要算成型，得是[[婕莉]]、[[菲艾]]、五費坦都二星，三隻身上都有裝。還沒到那裡，打不贏已經成型的八等四費。","t":{"n":44,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-1"},"hp":[96,90,75,35]}},"custom19_mxd3xdqc":{"sum":"[[阿璃]]被搶的時候走這套。[[亞盧妮]]和[[悠咪]]一起打，裝備跟[[阿璃]]那套一樣。","go":["法系裝多，外面兩家以上在玩[[阿璃]]","有[[馬爾札哈]]、[[艾克]]、[[慨影]]這些牌"],"no":["[[阿璃]]沒人搶，那就直接玩[[阿璃]]"],"s2":"[[賽特]]、[[慨影]]、[[歐拉夫]]打工，血顧好就好。","s3":"心鋼之聲或不世之才留 4 隻不同的，7 等解[[亞盧妮]]。","s4":"8 等抽[[亞盧妮]]、[[悠咪]]、[[雷歐娜]]二星。","s5":"主C 和主坦都二星再升 9，補[[蒙多醫生]]或[[銳兒]]。","stop":"[[亞盧妮]]或[[悠咪]]二星，加[[雷歐娜]]二星。","bad":"兩隻都一星，先給[[悠咪]]帶裝。","ck":"這是給你一條退路用的，不會一開局就衝著它走。[[亞盧妮]]要有一件回魔裝，像[[藍Buff]]。"},"custom19_mx8yldm1":{"sum":"用[[汎]]撐到 9 等，再把[[斯米奇]]解出來當主力。","go":["[[鬼索的狂暴之刃]]、[[無盡之刃]]有了，2、3 階段又在贏","4-2 有經濟增幅"],"no":["4-2 血不多。9 等前都沒有真正的主力"],"s2":"[[吶兒]]、[[歐拉夫]]、[[布郎姆]]打工，搖滾樂和炫技射手留著。","s3":"搖滾樂、炫技射手的星級湊 5 個，7 等解[[汎]]。","s4":"4-2 上 8 抽[[汎]]二星。最前面兩排只放一隻打一場，解開[[弗拉迪米爾]]。","s5":"5-1 前後升 9，第 9 格先放[[巴德]]或[[路西恩]]湊滿 9 個羈絆，[[斯米奇]]進商店再換他上。這時候前排交給[[銳兒]]。","stop":"[[汎]]二星先停，升 9 之後把錢花在[[斯米奇]]和[[銳兒]]。","bad":"[[斯米奇]]還沒二星之前，輸出裝都留在[[汎]]身上。","t":{"n":25,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-1"},"hp":[95,81,72,33]}},"custom19_mxhwd1jp":{"sum":"上 9 等靠[[弗拉迪米爾]]二星打全場，[[巴德]]幫忙開爵士樂。","go":["前面玩古典樂或打工很順，血多錢也多","有[[藍Buff]]、[[寶石手套]]這類裝"],"no":["裝備都是物理的","血少。這套 9 等以前沒什麼戰力"],"s2":"[[卡特蓮娜]]、[[煞蜜拉]]打工，順便開兩古典樂。","s3":"讓古典樂一直開著，累計迷倒 275 秒會出[[瑟雷西]]。","s4":"8 等先靠[[瑟雷西]]撐。最前面兩排只放一隻打一場，[[弗拉迪米爾]]就會出現。","s5":"9 等抽[[弗拉迪米爾]]二星。連輸 3 場或連贏 4 場會解[[銳空]]，剛好碰到再拿。","stop":"[[弗拉迪米爾]]二星。","bad":"[[弗拉迪米爾]]一定要有回魔裝，不然常常打完了技能還沒放出來。"},"custom19_mxirp8yv":{"sum":"[[塔里克]]、[[安妮]]、[[古拉格斯]]、[[札克]]站前面，讓[[阿璃]]在後面慢慢打。","go":["前排的坦裝多，又有[[寶石手套]]、[[精進之矛]]","2 階段有[[塔里克]]、[[安妮]]、[[雷尼克頓]]"],"no":["外面兩家在搶[[阿璃]]","這套的紀錄還很少，求穩先玩心鋼的[[阿璃]]"],"s2":"[[塔里克]]、[[安妮]]、[[雷尼克頓]]放前面，[[柔依]]帶法系裝。","s3":"重裝戰士和海灘流行樂留 5 隻不同的，7 等解[[札克]]。","s4":"8 等找[[阿璃]]、[[札克]]二星，[[黑魔禁書]]、[[虛空之杖]]這種裝給[[梅爾]]。","s5":"9 等補[[奈德麗]]或[[銳空]]，讓後排有人接。","stop":"[[阿璃]]二星、[[札克]]二星。","bad":"[[札克]]不來就把坦裝給[[蓋倫]]。"},"custom19_mxprstiv":{"sum":"七隻心鋼之聲，本質是 95。8 等先把[[亞盧妮]]或[[犽凝]]抽到二星，解出[[亞菲利歐]]，再上 9 把他追到二星。","go":["開局就有心鋼之聲的增幅或徽章","4-2 血還有 70 左右"],"no":["什麼都沒有硬玩。12/22 這套沒徽章的平均名次 4.75，排在後段"],"s2":"[[賽特]]、[[慨影]]、[[伊澤瑞爾]]打工。要連贏或連輸，一勝一敗存不到錢。","s3":"心鋼之聲有 4 隻不同的，7 等會解[[亞盧妮]]。先不要花錢抽。","s4":"4-2 上 8 先 D 牌穩血，求一隻二星四費，前排[[雷歐娜]]也要二星。[[亞菲利歐]]一出來，[[犽凝]]身上的輸出裝就換給他。血穩住就停手。","s5":"上 9 追[[亞菲利歐]]二星，再來是[[蒙多醫生]]。[[亞菲利歐]]一星停在 9 等，大多進不了前四。","stop":"8 等：[[犽凝]]或[[亞盧妮]]二星、前排[[雷歐娜]]二星，血穩住就停。9 等：[[亞菲利歐]]二星。","bad":"[[亞菲利歐]]一星也先上場，不用留在板凳等二星。"},"s19pbe_rnb_mel":{"sum":"[[梅爾]]當主力，前排放滿坦克。9 等補[[索娜]]、[[努努和威朗普]]。","go":["有[[藍Buff]]、[[黑魔禁書]]、[[虛空之杖]]這些功能裝","[[銳兒]]早早來了"],"no":["沒有五費坦。[[梅爾]]一個人撐不完後期"],"s2":"[[納瑟斯]]、[[睿娜妲．格萊斯克]]、[[凱能]]打工，古典樂順便開著。","s3":"[[斯溫]]、[[加里歐]]、[[卡桑帝]]、[[雷歐娜]]看到就留，8 等前排都要。","s4":"4-2 上 8 抽[[梅爾]]二星，坦裝給[[銳兒]]。","s5":"5-1 前後升 9，[[加里歐]]換成[[努努和威朗普]]、[[索娜]]，第二套法系裝給[[索娜]]。","stop":"[[梅爾]]二星、[[銳兒]]二星。","bad":"[[銳兒]]還沒來，坦裝先給[[希瓦娜]]或[[札克]]。","t":{"n":9,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-1"},"hp":[91,76,73,29]}},"s19pbe_choreo_ahri_nidalee__ahri":{"sum":"[[阿璃]]配編舞者，8 等抽滿，9 等接[[斯米奇]]。","go":["有經紀人徽章，這套會強很多","法系裝多，[[精進之矛]]、[[寶石手套]]先有"],"no":["沒徽章。現在同樣是[[阿璃]]，狸貓和心鋼那兩套比較好"],"s2":"[[卡爾瑟斯]]或[[柔依]]帶裝，[[塔里克]]、[[歐拉夫]]頂前面。","s3":"[[加里歐]]、[[斯溫]]、[[維爾戈]]先留。","s4":"4-2 上 8 找[[阿璃]]、[[蓋倫]]二星，[[黑魔禁書]]、[[虛空之杖]]這種裝給[[梅爾]]。","s5":"升 9 時先拿掉[[維爾戈]]，放[[路西恩]]和[[妮可]]，湊滿 9 個羈絆，[[斯米奇]]進商店再換回來。","stop":"[[阿璃]]二星、[[蓋倫]]或[[雷歐娜]]二星。","bad":"[[阿璃]]一直不來，裝備先給[[梅爾]]。","t":{"n":53,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[88,70,61,38]}},"s19pbe_hitmaker_mf":{"sum":"9 等的[[好運姐]]和[[斯米奇]]一起帶裝。沒解出[[斯米奇]]就很難進前四。","go":["4-2 血多、有經濟增幅","[[無盡之刃]]、[[最後耳語]]、[[精進之矛]]都有了"],"no":["血不夠。高手玩這套 4 階段也大多在輸"],"s2":"有什麼放什麼，[[尤娜拉]]、[[希格斯]]、[[卡特蓮娜]]都行，一定要保血。","s3":"[[加里歐]]、[[路西恩]]留著開爵士樂。","s4":"4-2 上 8，[[燼]]先帶[[好運姐]]的裝打，4-5 到 5-1 升 9。","s5":"9 等先不放[[努努和威朗普]]，用[[悠咪]]和[[伊羅旖]]湊滿 9 個羈絆解[[斯米奇]]，再抽[[好運姐]]和前排二星。","stop":"[[好運姐]]、[[斯米奇]]二星。","bad":"[[蒙多醫生]]沒來，坦裝先給[[銳兒]]。","t":{"n":24,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"4-5"},"hp":[91,65,49,9]}},"s19_full_potencial_reroll_kda":{"sum":"停 5 等追一費，[[妮可]]、[[莉莉亞]]、[[古拉格斯]]三星，再慢慢往上升。","go":["2-1 [[妮可]]有 4 張左右，加[[莉莉亞]]一共 5 張"],"no":["外面有人也在賭[[妮可]]","2-1 只有一兩張"],"s2":"2-1 不升等。2-4 選秀前重抽滿 4 次解[[瑟菈紛]]，也順便找[[妮可]]。血會掉，這是正常的。","s3":"3-2 前後才升 5 等，留 50 金慢慢抽，[[妮可]]大概 3-5 三星。K/DA 有 3 隻就會來[[伊芙琳]]。","s4":"[[妮可]]三星就升 6、升 7，找[[古拉格斯]]三星，7 等補[[雷歐娜]]。","s5":"K/DA 的星級加到 12 個，會解出[[阿卡莉（K/DA）]]。9 等補[[阿璃]]。","stop":"[[妮可]]、[[莉莉亞]]三星就升等。","bad":"4-1 還沒三星就不要再停了，直接升等，不然會被後面的陣容追過去。","t":{"n":44,"lv":{"5":"3-2","6":"3-6","7":"4-6","8":"5-5"},"hp":[82,59,54,39]}},"s19pbe_zeri_vladimir":{"sum":"[[婕莉]]和[[弗拉迪米爾]]都能帶裝，5-1 上 9 等，誰先二星先給誰。","go":["2、3 階段連勝，4-2 血很多","有經濟增幅"],"no":["血少或沒錢。4 階段勝率不到一半，血不夠撐不過去"],"s2":"[[吶兒]]、[[歐拉夫]]、[[卡爾瑟斯]]、[[安妮]]先上，裝備合給二星的那隻。","s3":"[[巴德]]、[[加里歐]]、[[納瑟斯]]、[[卡桑帝]]留著，9 等都要。","s4":"4-2 上 8。最前面兩排只放一隻打一場，解[[弗拉迪米爾]]。抽到不會大輸就停，存錢。","s5":"5-1 升 9 找[[婕莉]]、[[弗拉迪米爾]]、[[銳兒]]。","stop":"[[婕莉]]或[[弗拉迪米爾]]二星，加[[銳兒]]二星。","bad":"[[弗拉迪米爾]]先二星，多的法系裝就做給他，[[婕莉]]的裝不用動。","t":{"n":28,"lv":{"5":"2-5","6":"3-1","7":"3-5","8":"4-2","9":"5-1"},"hp":[97,83,74,42]}},"s19_beach_graves":{"sum":"海灘流行樂開局很會贏，8 等[[葛雷夫]]和[[派克]]一起衝進對面後排。","go":["開局有[[塔里克]]、[[雷尼克頓]]、[[柔依]]","有海灘流行樂徽章的話強很多，直接看徽章那一頁"],"no":["外面有人在玩[[汎]]。[[葛雷夫]]、[[札克]]他們也要"],"s2":"三隻海灘流行樂直接上，樂器放在帶裝的那隻和前排踩得到的格子。","s3":"海灘流行樂或重裝戰士有 5 隻不同的，7 等解[[札克]]。","s4":"4-2 上 8 抽[[葛雷夫]]、[[札克]]二星。","s5":"每種費用各一隻站在樂器格上開戰，會解[[塔莉雅]]。上 9 把[[派克]]或[[塔莉雅]]追到一隻二星。","stop":"[[葛雷夫]]二星、[[札克]]二星。","bad":"[[葛雷夫]]是近戰鬥士，不要放最後一排。他沒來就把裝給[[派克]]。","ck":"沒有徽章的海灘差一點點，[[葛雷夫]]、[[札克]]太多人要了。","t":{"n":23,"lv":{"5":"2-5","6":"3-1","7":"3-5","8":"4-2","9":"5-1"},"hp":[95,76,63,38]}},"s19_your_strongest_ezreal":{"sum":"停 6 等追[[伊澤瑞爾]]、[[路西恩]]、[[納瑟斯]]三星，誰先三星誰帶裝。","go":["2 階段[[伊澤瑞爾]]、[[路西恩]]來了好幾張","有[[無盡之刃]]、[[死神之刃]]"],"no":["2 階段就連贏。這套前面弱，贏的局有更好的選擇"],"s2":"不升等、存錢。[[加里歐]]、[[賽特]]頂前面，輸了沒關係。","s3":"3-2 升 6 等停住，留 50 金慢慢抽。","s4":"[[伊澤瑞爾]]大概 4-3 前後三星，三星就準備升 7。","s5":"補[[燼]]、[[悠咪]]，前排靠[[納瑟斯]]三星撐。","stop":"[[伊澤瑞爾]]或[[路西恩]]一隻三星，加[[納瑟斯]]三星。","bad":"[[路西恩]]先三星，輸出裝就全部給他。","t":{"n":9,"lv":{"5":"3-1","6":"3-2","7":"5-1","8":"5-1"},"hp":[76,64,49,30]}},"s19_ziggs":{"sum":"從 2-1 就靠二星[[希格斯]]打，5 等追三星，邊打邊把超流行的棋子解出來。","go":["2-1 [[希格斯]]有 3 張，裝備也合得出來打節奏，就直接衝","做得出[[鬼索的狂暴之刃]]"],"no":["2-1 還沒二星，或外面有人也在拿[[希格斯]]"],"s2":"給[[希格斯]]一件裝，[[柯布柯]]就會來，坦裝都放他身上。2-3 記得抽 4 下解[[瑟菈紛]]，過了選秀就沒了。","s3":"[[希格斯]]大概 3-3 三星，[[柯布柯]] 3-6 前後。擊殺 5 次會來[[崔絲塔娜]]，放滿 10 次技能會來[[露璐]]。","s4":"三星就開始升等，留在 5 等越久越虧。","s5":"超流行熱度累積到 900 會解[[提摩]]，後期輸出靠他接。","stop":"[[希格斯]]、[[柯布柯]]三星就往上升。","bad":"4 階段開始贏不了，就把錢拿去升等找[[提摩]]，不要留在低等硬抽。","ck":"2-1 有二星[[希格斯]]就玩這套，沒有就不勉強。","t":{"n":51,"lv":{"5":"3-2","6":"3-5","7":"5-1","8":"5-3","9":"6-1"},"hp":[85,68,65,46]}},"s19pbe_slayer_yasuo_yone":{"sum":"殺戮者開到六隻，[[犽凝]]和[[犽宿]]一起衝，4-2 上 8 抽二星。","go":["前面用[[慨影]]、[[卡特蓮娜]]打工很順","近戰裝多：[[嗜血者]]、[[泰坦的決意]]"],"no":["想求穩。這套平均名次排在後段，有殺戮者徽章再考慮"],"s2":"[[慨影]]、[[卡特蓮娜]]、[[賽特]]直接打，殺戮者前期很強。","s3":"[[維爾戈]]、[[布蕾爾]]、[[卡蜜兒]]補進來。殺戮者的星級湊 6 個，7 等解[[犽宿]]。","s4":"8 等抽[[犽凝]]、[[犽宿]]、[[蓋倫]]二星。","s5":"主C 和主坦都二星再升 9，補[[蒙多醫生]]或[[銳兒]]。","stop":"[[犽凝]]或[[犽宿]]二星，加[[蓋倫]]二星。","bad":"兩隻都還一星，輸出裝先留在[[維爾戈]]身上。"},"s19_your_strongest_kayn":{"sum":"5 等追[[慨影]]三星，9 等開七心鋼之聲，換[[亞菲利歐]]接手。","go":["2-1 就有好幾張[[慨影]]，最好已經二星","有[[正義手套]]、[[無盡之刃]]"],"no":["[[慨影]]只有一兩張"],"s2":"[[慨影]]帶裝、[[賽特]]頂前面。殺戮者前期很會贏。","s3":"留在 5 等慢慢抽，[[慨影]]三星就開始升。","s4":"7 等心鋼之聲有 4 隻不同的會解[[亞盧妮]]，殺戮者星級 6 個會解[[犽宿]]。","s5":"8 等讓[[犽凝]]拿第二套裝，坦裝換給[[雷歐娜]]。9 等補[[亞菲利歐]]、[[伊澤瑞爾]]湊滿七隻心鋼之聲，物理裝做給[[亞菲利歐]]。","stop":"[[慨影]]三星。","bad":"一費三星後期會不夠痛，三星之後不要再抽低費，錢都拿去升等。"},"custom19_mwyqniuy":{"sum":"古典樂的法系版本，[[梅爾]]和[[弗拉迪米爾]]打，[[瑟雷西]]頂前面。","go":["前面已經開了古典樂，散件卻都是水滴和大棒","[[燼]]有人在搶"],"no":["有大劍，那直接玩[[燼]]那套就好"],"s2":"[[納瑟斯]]、[[睿娜妲．格萊斯克]]開兩古典樂，越早開越好。","s3":"累計迷倒 275 秒解[[瑟雷西]]，坦裝留給他。","s4":"8 等抽[[梅爾]]、[[瑟雷西]]二星。最前面兩排只放一隻打一場，解[[弗拉迪米爾]]。","s5":"9 等找[[弗拉迪米爾]]二星和[[銳兒]]。","stop":"[[瑟雷西]]二星、[[梅爾]]二星。","bad":"這套本站幾乎沒有紀錄，血少就別試，照[[燼]]那套走。"},"s19_hero_renekton":{"sum":"拿到英雄增幅，[[雷尼克頓]]變成主力，停 6 等追他三星。","go":["選到增幅「救生員值勤中」"],"no":["沒有這個增幅，他就只是坦克"],"s2":"[[雷尼克頓]]、[[塔里克]]、[[艾希]]、[[加里歐]]開局，裝備全部給[[雷尼克頓]]。這套要贏。","s3":"3-2 升 6 等停住，留 50 金抽[[雷尼克頓]]和[[艾希]]。","s4":"[[雷尼克頓]]大概 4-5 三星，三星就升 7 補[[卡桑帝]]，坦裝換給他。","s5":"升 8 補[[菲艾]]，物理裝給[[艾希]]。","stop":"[[雷尼克頓]]三星，[[艾希]]順手。","bad":"[[艾希]]要有一隻海灘流行樂帶滿兩件裝才會來，給[[雷尼克頓]]兩件就解開了。","t":{"n":25,"lv":{"5":"3-1","6":"3-2","7":"5-1","8":"5-5"},"hp":[92,76,68,58]}},"s19_hero_kennen":{"sum":"拿到英雄增幅，[[凱能]]當主力，5 等追三星。","go":["選到增幅「他是閃電使者」"],"no":["外面有人在賭[[賈克斯]]。[[納瑟斯]]、[[莉莉亞]]都會搶"],"s2":"2-4 選秀前重抽滿 4 次解[[瑟菈紛]]，順便找[[凱能]]。","s3":"留在 5 等追[[凱能]]三星，[[納瑟斯]]當坦。","s4":"三星就升 6、升 7，補[[卡桑帝]]、[[雷歐娜]]。","s5":"8 等補[[菲艾]]，第二套裝給[[賈克斯]]。","stop":"[[凱能]]三星。","bad":"[[納瑟斯]]有多就一起追，前排會好很多。"},"s19_hero_annie":{"sum":"拿到英雄增幅，[[安妮]]改當輸出，坦交給[[泰貝爾]]。","go":["選到增幅「泰貝爾！我看不到舞台」","有[[寶石手套]]、[[精進之矛]]"],"no":["外面有人在玩艾希露璐，[[安妮]]會被搶"],"s2":"[[安妮]]帶輸出裝，[[泰貝爾]]帶坦裝，[[伊莉絲]]補離子火花。","s3":"停 6 等，留 50 金抽[[安妮]]。","s4":"[[安妮]]三星就升 7，補[[歐羅拉]]開七離子火花。","s5":"粉絲應援滿 250 次會解[[關]]，第二套裝給她。","stop":"[[安妮]]三星。","bad":"[[泰貝爾]]跟著追，前排就靠他。"},"s19_hero_olaf":{"sum":"拿到英雄增幅，[[歐拉夫]]一路打到底，5 等追三星。","go":["選到增幅「斧勢漸強」","有[[鬼索的狂暴之刃]]"],"no":["外面有人在玩[[汎]]或殺五社，[[歐拉夫]]會被拿走"],"s2":"[[歐拉夫]]二星帶裝直接打，[[安妮]]、[[塔里克]]頂前面。","s3":"3-2 前後升 5 等追，法系裝給[[卡爾瑟斯]]。","s4":"[[歐拉夫]]大概 4-1 三星，4-3 前後就升到 7 等。","s5":"重裝戰士 5 隻不同的解[[札克]]，8 等補[[葛雷夫]]。","stop":"[[歐拉夫]]三星。","bad":"[[札克]]來之前，坦裝放[[安妮]]身上。","t":{"n":12,"lv":{"5":"3-2","6":"4-2","7":"4-3","8":"5-2"},"hp":[90,60,56,39]}},"s19_too_fast_kayle__pentakill_emblem":{"sum":"拿到殺五社徽章開七殺五社，[[魔鬥凱薩]]和[[凱爾]]一起打。","go":["有殺五社徽章，手上又有[[吶兒]]、[[歐拉夫]]、[[卡爾瑟斯]]"],"no":["只有徽章，殺五社的牌沒幾張。硬湊會很弱"],"s2":"[[吶兒]]、[[歐拉夫]]、[[卡爾瑟斯]]三隻殺五社直接上。","s3":"補[[維爾戈]]。4 隻不同的殺五社就會在 7 等解[[凱爾]]。","s4":"殺五社星級加到 9 個會解[[魔鬥凱薩]]。4-2 上 8 找[[凱爾]]、[[約瑞科]]二星。","s5":"徽章給[[洛克]]。站穩再升 9，把[[魔鬥凱薩]]追到二星。","stop":"[[凱爾]]二星、[[約瑞科]]二星。","bad":"[[魔鬥凱薩]]還沒來，近戰裝先給[[維爾戈]]。","t":{"n":11,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-5"},"hp":[91,73,58,48]}},"s19_true_damage_special_casout_375__truedamage_emblem":{"sum":"True Damage 一路存閃光，8 等讓[[犽宿]]和[[阿卡莉（True Damage）]]一起收尾。","go":["有 True Damage 徽章，開局又有[[凱能]]、[[姬亞娜]]、[[姍娜]]"],"no":["血已經少了還想繼續存。這套到 4-2 平均只剩 50 血"],"s2":"[[凱能]]、[[姬亞娜]]、[[姍娜]]開三 True Damage。要贏就 A 面，要輸就 B 面，不要一勝一敗。","s3":"殺戮者或 True Damage 的星級 6 個，7 等解[[犽宿]]。高手 3-2 前後就上 7 等。","s4":"4 階段打不贏就翻 B 面。閃光 320 會解[[阿卡莉（True Damage）]]，375 兌現。","s5":"兌現後翻回 A 面，前排交給[[雷歐娜]]。","stop":"[[犽宿]]二星。","bad":"先解了 K/DA 的阿卡莉，這隻就不會來，K/DA 的牌別留太多。","t":{"n":12,"lv":{"5":"2-5","6":"3-2","7":"3-3","8":"4-3","9":"5-1"},"hp":[93,73,50,27]}},"s19_edm_jax_reroll__bodyguard_emblem":{"base":"s19_edm_jax_reroll","who":"Seraphine","txt":"6 等就能開六保鑣，不用等 7 等的[[雷歐娜]]。徽章先掛[[瑟菈紛]]，她本來就要上場。","t":{"n":14,"lv":{"5":"2-5","6":"3-2","7":"5-1"},"hp":[92,71,56,26]}},"s19_do_it_malzahar__reroll__prodigy_emblem":{"base":"s19_do_it_malzahar__reroll","who":"Amumu","txt":"徽章給[[阿姆姆]]，五隻不世之才比較好湊。拿到這個徽章再賭，5 階段好打很多。","t":{"n":11,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"5-5"},"hp":[96,83,75,47]}},"s19pbe_juggernaut_mundo__juggernaut_emblem":{"base":"s19_full_rock_music_idol__fx_omx5wfkwc","who":"Graves","txt":"重裝戰士開到六隻，前排硬很多，[[汎]]有更多時間打。看到重裝戰士的牌都先留。"},"s19_true_damage_special_casout_375__senna__truedamage_emblem":{"base":"s19_true_damage_special_casout_375__senna","who":"Yone","txt":"五 True Damage 少用一隻就開，[[凱能]]、[[姬亞娜]]可以早點下場，位子讓給[[犽凝]]、[[阿卡莉（True Damage）]]。"},"s19_ashcrocodile_reroll__beach_emblem":{"base":"s19_ashcrocodile_reroll","who":"Lulu","txt":"7 等就能開五海灘流行樂，不用等[[塔莉雅]]。其他照樣停 6 等追三隻三星。"},"s19pbe_renegade_graves__qiyana__renegade_emblem":{"base":"s19pbe_renegade_graves__qiyana","who":"Ekko","txt":"叛徒早一等往上開，8 等就有五叛徒，不用等 9 等的[[派克]]。[[艾克]]本來就在盤上，直接給他。","t":{"n":10,"lv":{"5":"3-1","6":"3-2","7":"4-5","8":"5-5","9":"6-2"},"hp":[92,83,75,43]}},"s19_full_ionic_spark__ionicspark_emblem":{"base":"s19_full_ionic_spark","who":"Xayah","txt":"七隻離子火花少抽一隻就湊齊，越早開越賺。徽章給[[剎雅]]這種本來不是離子火花的四費。","t":{"n":35,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[95,86,77,52]}},"s19_viego_flex_with_friends__slayer_emblem":{"base":"s19_viego_flex_with_friends","who":"Garen","txt":"六殺戮者提早開，[[維爾戈]]和[[布蕾爾]]一起痛。徽章給前排，輸出的格子留給裝備。","t":{"n":15,"lv":{"5":"2-5","6":"3-2","7":"4-1"},"hp":[94,67,57,21]}},"s19_legndary_zeri_flex__swift_emblem":{"base":"s19_legndary_zeri_flex","who":"Vi","txt":"迅捷先鋒多一階，[[婕莉]]打更快。一樣要上 9 等，4-2 的條件照本體看。","t":{"n":9,"lv":{"5":"2-5","6":"3-1","7":"3-5","8":"4-2","9":"5-1"},"hp":[94,89,69,44]}},"s19_classic_jhin__classical_emblem":{"base":"s19_classic_jhin","who":"Mel","txt":"直接開六古典樂，迷倒累積得更快，敵人吃到的傷害也更多。[[睿娜妲．格萊斯克]]留著湊隻數。","t":{"n":31,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[92,68,50,33]}},"s19_beach_graves__beach_emblem":{"base":"s19_beach_graves","who":"Yuumi","txt":"七海灘流行樂開得出來，輸出裝改給[[葛雷夫]]和[[塔莉雅]]。巧克力說過，海灘有徽章還可以玩，沒有就差一點。","t":{"n":54,"lv":{"5":"2-5","6":"3-2","7":"3-5","8":"4-2","9":"5-2"},"hp":[93,67,57,40]}},"custom19_mxprstiv__heartsteel_emblem":{"base":"custom19_mxprstiv","who":"Leona","txt":"七心鋼之聲不用硬塞低費棋子，空出來的格子可以放[[蒙多醫生]]。"},"s19pbe_encore_yuumi__jazz_emblem":{"base":"s19pbe_encore_yuumi","who":"Braum","txt":"三爵士樂提早開，不用等 9 等的[[斯米奇]]。12/22 的數據沒有比本體好，不用為了徽章硬轉。"},"s19_tempo_bard__jazz_emblem":{"base":"s19_tempo_bard","who":"Swain","txt":"四爵士樂讓爵士樂棋子自己拿到的加成再多一半，[[巴德]]、[[加里歐]]更耐打。盤面一樣盡量多開羈絆。"}};
  let PLN = null;
  const plName = (z) => { if (!PLN) { PLN = new Map(); for (const c of D.gamedata.champions) PLN.set(c.zh, ["champion", c.key]); for (const i of [...D.gamedata.items, ...(D.gamedata.emblems || [])]) if (!PLN.has(i.zh)) PLN.set(i.zh, ["item", i.key]); } return PLN.get(z); };
  const plParse = (s) => String(s).split(/\[\[(.+?)\]\]/).map((x, i) => { if (!(i % 2)) return x; const n = plName(x); return n ? h("span", { class: "pl-n" }, icon(n[0], n[1], "xs"), x) : x; });
  function plText(key, s) { const t = tx(key, s); if (t == null || typeof t === "string") return t == null ? t : plParse(t); t.replaceChildren(...plParse(t.textContent).map((x) => (typeof x === "string" ? document.createTextNode(x) : x))); return t; }
  // 自己沒寫的分支、公式用主陣容那份
  function howOf(c) {
    if (!S19 || !c) return null;
    let id = PLAYN[c.id] ? c.id : [formulaOf(c)?.id, ...(c.baseOf || []).map((b) => b.id), ...String(c.id).split("__").map((_, i, s) => s.slice(0, s.length - i).join("__"))].find((x) => x && PLAYN[x]); if (!id) return null;
    const p = PLAYN[id], d = p.base ? p : null; if (d) id = p.base;
    return { p: PLAYN[id], id, d, did: d ? c.id : null, t: PLAYN[c.id]?.t || PLAYN[id]?.t, same: id === c.id || !!d };
  }
  function howBox(c) {
    const X = howOf(c); if (!X?.p) return null; const { p, id } = X, k = (f) => `play:${id}:${f}`, T = (f, s) => plText(k(f), s);
    const M = mainLevel(c), tl = (lv) => { const b = (c.trans?.levels || []).find((l) => l.lv === lv)?.boards?.[0]; return b && b.n >= 3 ? b.u.map((u) => u[0]) : null; };
    const bd = (lv) => boardOk(c, lv) ? champsOnly(c.boards["lv" + lv].units).map((u) => u.key) : null, top = (TWO89[c.id] || c.id === "s19pbe_encore_yuumi" ? [9] : [10, 9, 8, 7]).find((lv) => lv > (M || 99) && boardOk(c, lv));
    const us = { s2: [4, tl(4)], s3: M && M <= 6 ? [M, bd(M)] : [6, tl(6)], s4: M && M <= 6 ? [7, bd(7)] : [M, M && bd(M)], s5: [top, top && bd(top)] };
    const stage = (f, lab) => h("li", null, h("b", { class: "pl-s" }, lab), h("div", null, h("p", null, T(f, p[f])),
      us[f][1] ? h("div", { class: "pl-u" }, h("small", null, `${us[f][0]} 等${candOf(c.boards, us[f][0]) ? "從這些挑" : "這樣放"}`), us[f][1].map((x) => icon("champion", x, "xs"))) : null));
    const its = M ? champsOnly(c.boards["lv" + M].units).filter((u) => (u.items || []).length > 1) : [], rk = (u) => u.key === c.carrier ? 0 : [].concat(c.roles?.tank || []).includes(u.key) ? 1 : 2;
    const t = X.t, hp = t?.hp?.every((x) => x != null) ? t.hp : null;
    return h("div", { class: "pl stack" },
      X.d ? h("div", { class: "pl-d" }, h("p", null, h("b", null, "有徽章差在哪："), plText(`play:${X.did}:txt`, X.d.txt)), h("p", { class: "small" }, "徽章給", plParse(`[[${champName(X.d.who)}]]`), "。下面的打法跟", h("a", { href: "#" + slug(id) }, nameOf(id)), "一樣。"))
        : X.same ? null : h("p", { class: "small muted" }, "打法照", h("a", { href: "#" + slug(id) }, nameOf(id)), "，盤面看這一頁的。"),
      h("p", { class: "pl-sum" }, T("sum", p.sum)),
      h("div", { class: "pl-go" },
        h("div", { class: "yes" }, h("b", null, "看到這些就走"), h("ul", null, p.go.map((x, i) => h("li", null, T("go." + i, x))))),
        h("div", { class: "no" }, h("b", null, "這種局別走"), h("ul", null, p.no.map((x, i) => h("li", null, T("no." + i, x)))))),
      h("ol", { class: "pl-st" }, stage("s2", "2 階段"), stage("s3", "3 階段"), stage("s4", "4 階段"), stage("s5", "5 階段以後")),
      h("dl", { class: "pl-q" }, h("dt", null, "抽到什麼就停"), h("dd", null, T("stop", p.stop)), h("dt", null, "抽不到、不順的時候"), h("dd", null, T("bad", p.bad))),
      0 && its.length ? h("div", { class: "pl-it" }, h("b", null, "裝備先給誰"), its.sort((a, b) => rk(a) - rk(b)).slice(0, 3).map((u) => h("span", null, icon("champion", u.key, "sm"), u.items.map((x) => icon("item", x, "xs"))))) : null,
      p.ck ? h("div", { class: "pl-ck" }, h("b", null, "巧克力的做法"), h("p", null, T("ck", p.ck))) : null,
      t ? h("div", { class: "pl-t" }, h("p", { class: "small" }, h("b", null, "高手幾-幾升等"), `（打進前四的 ${t.n} 場，取中間值）`),
        h("div", { class: "pl-tb" }, Object.entries(t.lv).map(([lv, r]) => h("span", null, h("small", null, lv + " 等"), h("b", null, r)))),
        hp ? h("p", { class: "small" }, `血量參考：2 階段結束 ${hp[0]}、3 階段結束 ${hp[1]}、4-2 ${hp[2]}、5-1 ${hp[3]}。比這個低很多，就先把錢花掉保血。`) : null, h("p", { class: "xs muted" }, "資料是 12/2～12/6 的高手逐回合紀錄（19.2 之前，節奏參考用）。")) : null,
      h("details", { class: "small" }, h("summary", null, "看不懂的詞"), h("dl", { class: "pl-g" }, [["4-2", "第 4 階段第 2 回合，畫面最上面那個數字"], ["抽、D 牌", "花 2 金重抽商店"], ["留 50 金", "每 10 金多 1 金利息，最多 5 金，所以存到 50，多的才花"], ["二星、三星", "同一隻 3 張變二星，9 張變三星"], ["84、95", "84＝升到 8 等靠四費打；95＝升到 9 等靠五費打"], ["打工", "前期先拿來帶裝撐場面，之後會賣掉的棋子"], ["主C、主坦", "負責打傷害的那隻、站最前面挨打的那隻"], ["連敗", "故意不補強連輸，拿連敗的錢。血會掉，不是每套都適合"]].map(([a, b]) => [h("dt", null, a), h("dd", null, b)]))));
  }
  // 站主 2026-12-24「加棋子這邊要能用選的」：點開是照費用排的頭像，點一下就加；要打字篩選也可以
  function champPicker(st, onPick, skip = () => false) {
    const list = h("div", { class: "cp-list" });
    const fill = () => { list.textContent = ""; const q = (st.cpq || "").trim().toLowerCase();
      for (const cost of [...new Set(D.gamedata.champions.map((x) => x.cost))].filter(Boolean).sort((a, b) => a - b)) {
        const xs = D.gamedata.champions.filter((x) => x.cost === cost && !skip(x.key) && (!q || champName(x.key).toLowerCase().includes(q) || (x.en || "").toLowerCase().includes(q)));
        if (xs.length) list.append(h("div", { class: "cp-row" }, h("b", null, `${cost} 費`), h("div", null, xs.map((x) => h("button", { type: "button", class: "cp-c", onclick: () => { st.cpq = ""; onPick(x.key); } }, icon("champion", x.key, "sm"), h("span", null, champName(x.key))))))); }
      if (!list.childNodes.length) list.append(h("p", { class: "small muted" }, "找不到這個名字。")); };
    fill();
    return h("details", { class: "cp", open: st.cpOpen || null, ontoggle: (e) => { st.cpOpen = e.target.open; } }, h("summary", null, "加棋子"),
      h("input", { type: "search", class: "search", placeholder: "直接點下面的頭像，或打名字篩選", "aria-label": "篩選棋子", value: st.cpq || "", oninput: (e) => { if (e.isComposing) return; st.cpq = e.target.value; fill(); }, oncompositionend: (e) => { st.cpq = e.target.value; fill(); } }), list);
  }
  function section(title, content) {
    if (content == null || (Array.isArray(content) && !content.length)) return null;
    return reviewWrap("detail:" + title, h("h3", null, title), content);
  }
  const ul = (xs) => (xs?.length ? h("ul", { class: "list" }, xs.map((x) => h("li", null, x))) : null);

  /* 不順時轉哪套：放在攻略頁最上面，有圖（站主規格） */
  function switchBox(c) {
    const xs = (c.switchTo || []).filter((s) => D.comps.some((y) => y.id === s.id));
    const un = c.unsuitable?.length ? h("p", { class: "small" }, h("b", null, "這套不適合："), c.unsuitable.map((x, i) => [i ? "；" : "", tx(`comp:${c.id}:unsuitable.${i}`, x)])) : null;
    if (!xs.length) return un;
    return h("div", { class: "stack" }, un,
      h("div", { class: "swlist" }, xs.map((s) => {
        const t = D.comps.find((y) => y.id === s.id);
        const keys = coreShown(t, 3);
        // 站主 2026-11-22「轉職的圖呢?」：要拿徽章才轉得過去的（轉職版），前面放那個徽章的圖
        const ems = (Array.isArray(t.required) ? t.required : []).filter((x) => x.type === "emblem" && x.key);
        return h("a", { class: "swcard", href: "#" + slug(s.id), onclick: () => track("switch", c.id + ">" + s.id) },
          h("span", { class: "picons" }, ems.map((x) => h("span", { class: "sw-em", title: `要拿到${itemName(x.key)}`, "aria-label": `要拿到${itemName(x.key)}` }, icon("item", x.key, "sm"))),
            keys.map((k, j) => icon("champion", k, j || ems.length ? "xs" : "sm"))),
          h("span", { class: "pmeta" }, h("span", { class: "nm" }, t.name, " ", t.tier ? h("span", { class: "tag tier" }, t.tier + " 級") : null),
            s.when ? h("span", { class: "small" }, tx(`comp:${c.id}:switch.${s.id}`, s.when)) : null));
      })));
  }
  /* 近期有分的對戰紀錄：高手打進前四的單場，最多 20 場，有時間軸的優先；點過去 MetaTFT 看完整運營（data/cases.json；站主 11/6 開到正式站） */
  let CASES = null, CASES_P = null;
  const loadCases = () => (CASES_P ||= fetch(dataUrl("cases.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => (CASES = d)));
  /* 加分（站主 2026-11-04：「我說的明明就是這裡要有圖案」）：每一項一張卡，大圖示＋英雄頭像，數字分開排 */
  // 站主 2026-11-06：「你有用的你要在詳情頁那邊給我版面，沒用的就不要列出來」→ 加分裡的轉職每個都有版面（b.branch），
  // 點卡片就在加分下面打開那個轉職的棋盤（站位、裝備、可切人口），也可以點進完整頁面看升等放什麼
  /* 神器排行（站主 2026-12-11「每個陣容再多一區神器排行」「選神器的時候很緊急沒辦法慢慢點」）
     c.arts19＝[[神器, 棋子, 場數, 評價, 名次變動, 頻率]]；D.artifacts19＝{rows:[{key, rank, uses:[{c, h, t, chg, n}]}], thin}（MetaTFT 探索功能各陣容範圍的單件排名整理） */
  const chgCls = (v) => (v < -0.05 ? "good" : v > 0.05 ? "bad" : "");
  /* ---------- 拿到轉職玩什麼（站主 2026-12-24「大家是不是找不到殺戮轉玩什麼，你去想一下怎麼處理類似的問題」） ----------
     22 個徽章各一頁：手上那套戴不戴得上、換哪隻、給誰。資料是高手對局＋羈絆算的（程式在私人備份），換了盤或資料要重跑。
     k：wear 直接戴／swap 換一隻／real 高手多半多放哪隻／late 先留著等斯米奇／calc 只照羈絆算／bad 戴了比較差 */
  // 站主 2026-12-24「把每個陣容有轉職的時候的盤面都算出來」：主C、主坦、主要羈絆不動，副的最多換兩隻，換進來要開得到轉職。
  // D[陣容][徽章]＝[[等級, 拿掉, 換上, 給誰, 補整套裝的人, 開幾, 場數, 名次差, 判定]]，棋子是 K 的編號；判定 g 高手有這樣玩／c 照羈絆算的／h 要拆太多／b 高手戴了比較差／o 站主的換法
  const EMBB = /*EMBB*/{"K":["Seraphine","KSante","Ziggs","RenataGlasc","Nasus","Galio","Bard","Braum","Ekko","Gragas","Katarina","Qiyana","Leona","Lillia","Vi","NunuWillump","Viego","Yorick","Swain","Locke","Garen","DrMundo","Shyvana","Xayah","Annie","Yone","Taric","Renekton","Graves","Kennen","Jhin","LeeSin","Olaf","Wukong","Lucian","Elise","Janna","Jax","MissFortune","Senna","Mel","Karthus","Vladimir","Varus","Camille","Yuumi","Thresh","Ezreal","Illaoi","Aurora","Neeko","Zoe","Gwen","Tibbers","Jinx","Briar","Yunara","Lux","Ahri","Pyke","Zeri","Zac","Kayle","Syndra","Taliyah","Rell","Vayne","Gnar","KaiSa","TwistedFate","Evelynn","AkaliKDA","Sett","Draven","Amumu","Kayn","Teemo","Kobuko","Lulu","Ashe","Sona","Smeech","Malzahar","Alune","Nidalee","AkaliTrueDamage","Yasuo","Samira","Rakan","Aphelios"],"B":{"0":["Morellonomicon","SpearOfShojin","VoidStaff"],"4":["Crownguard","SpiritVisage","WarmogsArmor"],"14":["Bloodthirster","SteraksGage","TitansResolve"],"21":["GargoyleStoneplate","SpiritVisage","WarmogsArmor"],"31":["Bloodthirster","EdgeOfNight","SteraksGage"],"34":["InfinityEdge","LastWhisper","SpearOfShojin"],"30":["Deathblade","InfinityEdge","LastWhisper"],"49":["JeweledGauntlet","SpearOfShojin","StrikersFlail"],"23":["InfinityEdge","SpearOfShojin","StrikersFlail"],"28":["HandOfJustice","SteraksGage","StrikersFlail"],"39":["InfinityEdge","SpearOfShojin","SpearOfShojin"],"22":["Crownguard","GargoyleStoneplate","SpiritVisage"],"52":["HandOfJustice","JeweledGauntlet","NashorsTooth"],"54":["GuinsoosRageblade","InfinityEdge","LastWhisper"],"17":["GargoyleStoneplate","SpiritVisage","WarmogsArmor"],"19":["EdgeOfNight","HandOfJustice","JeweledGauntlet"],"60":["InfinityEdge","SpearOfShojin","StrikersFlail"],"40":["RedBuff","SpearOfShojin","VoidStaff"],"59":["EdgeOfNight","HandOfJustice","StrikersFlail"],"62":["GuinsoosRageblade","JeweledGauntlet","StrikersFlail"],"64":["JeweledGauntlet","RabadonsDeathcap","SpearOfShojin"],"25":["EdgeOfNight","HandOfJustice","InfinityEdge"],"50":["JeweledGauntlet","SpearOfShojin","StrikersFlail"],"70":["HandOfJustice","JeweledGauntlet","StrikersFlail"],"71":["EdgeOfNight","HandOfJustice","InfinityEdge"],"16":["EdgeOfNight","HandOfJustice","InfinityEdge"],"37":["Bloodthirster","SpearOfShojin","TitansResolve"],"6":["RedBuff","SpearOfShojin","VoidStaff"],"73":["InfinityEdge","SpearOfShojin","StrikersFlail"],"68":["Deathblade","GuinsoosRageblade","KrakensFury"],"58":["JeweledGauntlet","SpearOfShojin","StrikersFlail"],"63":["JeweledGauntlet","SpearOfShojin","StrikersFlail"],"2":["GuinsoosRageblade","JeweledGauntlet","StrikersFlail"],"76":["JeweledGauntlet","NashorsTooth","StrikersFlail"],"77":["GargoyleStoneplate","GargoyleStoneplate","SpiritVisage"],"78":["ArchangelsStaff","BlueBuff","SpearOfShojin"],"24":["Crownguard","GargoyleStoneplate","GargoyleStoneplate"],"79":["Deathblade","InfinityEdge","LastWhisper"],"65":["GargoyleStoneplate","SpiritVisage","WarmogsArmor"],"81":["Bloodthirster","SteraksGage","TitansResolve"],"45":["Morellonomicon","SpearOfShojin","VoidStaff"],"20":["GargoyleStoneplate","SteraksGage","SteraksGage"],"85":["EdgeOfNight","HandOfJustice","JeweledGauntlet"],"61":["GargoyleStoneplate","ProtectorsVow","WarmogsArmor"],"66":["GuinsoosRageblade","KrakensFury","LastWhisper"],"82":["JeweledGauntlet","RabadonsDeathcap","StrikersFlail"],"12":["Crownguard","GargoyleStoneplate","ProtectorsVow"],"84":["JeweledGauntlet","RabadonsDeathcap","SpearOfShojin"],"88":["Morellonomicon","SpearOfShojin","VoidStaff"]},"D":{"s19_edm_jax_reroll":{"Arcanist":[[6,[1],[2],0,[0],2,0,null,"c"]],"Choreographer":[[6,[1],[3],0,[0],2,0,null,"c"]],"Frontman":[[6,[1],[5],4,[4],2,1,1.8,"h"]],"Hyperpop":[[6,[1],[2],0,[0],2,0,null,"c"]],"Heartsteel":[[6,[1],[6],4,[4],1,0,null,"c"]],"ILLBEATS":[[6,[1],[7],0,[0],2,0,null,"h"]],"Jazz":[[6,[1],[6],4,[4],2,2,0.3,"c"]],"Juggernaut":[[6,[1],[8],4,[4],2,2,-1.7,"c"]],"KDA":[[6,[1],[9],0,[0],3,5,-1.2,"c"],[7,[],[],1,[],3,65,-0.53,"g"]],"Slayer":[[6,[1],[10],0,[0],2,0,null,"h"]],"Renegade":[[6,[1],[11],0,[0],2,0,null,"h"]],"Swiftstriker":[[6,[],[],1,[],2,174,-0.21,"g"],[7,[],[],12,[],2,174,-0.21,"g"]],"Prodigy":[[6,[1],[8],0,[0],2,0,null,"h"]],"TrueDamage":[[6,[1],[8],0,[0],3,1,-0.2,"c"]],"Classical":[[6,[],[],0,[0],2,75,-0.33,"g"],[7,[],[],12,[],2,75,-0.33,"g"]],"Manager":[[7,[],[],13,[],2,36,-0.29,"g"]]},"s19_legndary_zeri_flex":{"Pentakill":[[9,[9,15],[16,17],14,[14],3,0,null,"h"]],"Rock":[[9,[6,5],[18,19],14,[14],3,0,null,"h"]],"Bodyguard":[[9,[9],[1],14,[14],4,1,4.6,"c"]],"Choreographer":[[9,[9],[20],14,[14],2,0,null,"c"]],"Frontman":[[9,[9],[22],21,[21],4,3,0.18,"h"]],"Hyperpop":[[9,[9],[2],14,[14],2,0,null,"h"]],"Heartsteel":[[9,[],[],14,[14],1,4,-0.41,"c"]],"Hitmaker":[[9,[9],[23],14,[14],2,0,null,"h"]],"ILLBEATS":[[9,[9],[7],14,[14],2,1,-1.66,"c"]],"IonicSpark":[[9,[9,5],[24,22],14,[14],3,0,null,"h"]],"Jazz":[[9,[],[],14,[14],3,3,1.09,"c"]],"Juggernaut":[[9,[9],[19],21,[21],2,2,-1.66,"c"]],"KDA":[[9,[],[],14,[14],3,1,2.34,"c"]],"Manager":[[9,[],[],14,[14],3,6,0.55,"h"]],"Slayer":[[9,[9],[25],14,[14],2,1,-4.66,"c"]],"BeachPop":[[9,[9,5],[26,27],14,[14],3,0,null,"h"]],"Renegade":[[9,[9],[28],14,[14],2,0,null,"h"]],"Prodigy":[[9,[9],[8],14,[14],2,0,null,"c"]],"TrueDamage":[[9,[9,12],[29,8],14,[14],3,0,null,"h"]],"Classical":[[9,[9],[30],14,[14],2,0,null,"h"]]},"s19_monkey_kong":{"Pentakill":[[8,[12,1],[32,17],31,[31],3,1,0.47,"h"],[9,[12,1],[32,17],31,[31],3,0,null,"h"]],"Rock":[[8,[12,1],[18,19],31,[31],3,0,null,"h"],[9,[12,1],[18,19],31,[31],3,0,null,"h"]],"Bodyguard":[[8,[1],[8],31,[31],2,6,-0.51,"c"],[9,[1],[8],31,[31],2,4,-1.32,"c"]],"Choreographer":[[8,[1],[20],31,[31],2,2,-1.03,"c"],[9,[1],[20],31,[31],2,0,null,"h"]],"Frontman":[[8,[1],[5],33,[],2,6,-0.7,"c"],[9,[1],[22],33,[],2,3,-0.3,"h"]],"Hyperpop":[[8,[1],[2],31,[31],2,0,null,"h"],[9,[1],[2],31,[31],2,0,null,"h"]],"Heartsteel":[[8,[],[],31,[31],3,19,0.03,"g"],[9,[],[],31,[31],3,21,-0.07,"g"]],"Hitmaker":[[8,[1],[34],31,[31],4,39,-0.21,"g"],[9,[1],[34],31,[31],4,39,-0.21,"g"]],"ILLBEATS":[[8,[12,1],[7,8],31,[31],2,1,-0.53,"h"],[9,[12,1],[7,8],31,[31],2,0,null,"h"]],"IonicSpark":[[8,[12,1],[35,22],31,[31],3,1,2.47,"h"],[9,[12,1],[35,22],31,[31],3,0,null,"h"]],"Jazz":[[8,[1],[5],31,[31],2,1,-0.53,"h"],[9,[1],[5],31,[31],2,0,null,"h"]],"Juggernaut":[[8,[1],[8],31,[31],2,7,0.08,"c"],[9,[1],[8],31,[31],2,3,-0.25,"c"]],"KDA":[[8,[1],[13],31,[31],3,0,null,"h"],[9,[1],[13],31,[31],3,0,null,"h"]],"Manager":[[8,[],[],36,[],3,51,-0.09,"g"],[9,[],[],36,[],4,51,-0.09,"g"]],"Slayer":[[8,[1],[25],31,[31],2,6,-0.31,"c"],[9,[1],[25],31,[31],2,3,-0.86,"h"]],"BeachPop":[[8,[12,1],[27,28],31,[31],3,0,null,"h"],[9,[12,1],[27,28],31,[31],3,0,null,"h"]],"Renegade":[[8,[1],[28],31,[31],2,0,null,"h"],[9,[1],[28],31,[31],2,0,null,"h"]],"Swiftstriker":[[8,[1],[37],31,[31],2,1,-0.53,"c"],[9,[1],[37],31,[31],2,1,-0.53,"c"]],"Prodigy":[[8,[],[],38,[],3,46,0.03,"g"],[9,[],[],38,[],3,46,0.03,"g"]],"TrueDamage":[[8,[12,1],[8,39],31,[31],3,1,-2.53,"h"],[9,[12,1],[8,39],31,[31],3,0,null,"h"]],"Classical":[[8,[1],[4],31,[31],2,0,null,"c"],[9,[1],[4],31,[31],2,0,null,"c"]]},"s19_classic_jhin":{"Pentakill":[[8,[40,1],[41,17],42,[34],3,1,0.99,"h"],[9,[40,1],[41,16],42,[],3,1,2.12,"h"]],"Rock":[[8,[5,34],[43,18],42,[],3,0,null,"h"],[9,[40,5],[44,18],42,[],3,0,null,"h"]],"Arcanist":[[8,[5,34],[18,45],45,[],4,0,null,"h"]],"Bodyguard":[[8,[5,34],[12,45],46,[],4,4,-0.55,"h"],[9,[1],[25],46,[],2,1,-0.01,"c"]],"Choreographer":[[8,[4,1],[3,20],42,[],3,8,-0.28,"c"],[9,[1,4],[3,20],42,[],3,1,-2.01,"c"]],"Frontman":[[8,[1],[18],4,[],4,20,-0.66,"g"],[9,[1],[18],4,[],4,16,-0.15,"h"]],"Hyperpop":[[8,[1],[2],42,[],2,0,null,"h"],[9,[40],[2],42,[],2,0,null,"h"]],"Heartsteel":[[8,[5,34],[47,22],42,[],3,1,-0.01,"h"],[9,[40],[25],42,[],3,0,null,"c"]],"Hitmaker":[[8,[],[],30,[30],2,146,0.25,"b"],[9,[],[],30,[30],2,146,0.25,"b"]],"ILLBEATS":[[8,[5,34],[48,45],42,[],3,3,-1.06,"c"],[9,[34],[45],42,[],2,0,null,"h"]],"IonicSpark":[[8,[40,1],[24,49],42,[49],3,0,null,"h"],[9,[40,5],[24,22],42,[],3,0,null,"h"]],"Jazz":[[8,[],[],4,[],3,37,0.04,"g"],[9,[],[],4,[],4,22,0.14,"g"]],"Juggernaut":[[8,[5,34],[7,45],46,[],2,0,null,"h"],[9,[40],[24],46,[],2,1,0.99,"h"]],"KDA":[[8,[34,1],[50,12],42,[],3,1,-0.01,"h"],[9,[34,1],[50,12],42,[],3,0,null,"h"]],"Manager":[[8,[1],[12],42,[],2,5,0.56,"h"],[9,[1],[12],42,[],2,4,0.2,"c"]],"Slayer":[[8,[42,40],[10,23],23,[34,23],2,9,0.95,"o"],[9,[],[],42,[],2,25,0.64,"b"]],"BeachPop":[[8,[40,1],[51,28],42,[28],3,0,null,"h"],[9,[40,1],[51,28],42,[],3,0,null,"h"]],"Renegade":[[8,[1],[28],30,[30],2,4,-0.32,"h"],[9,[40],[28],30,[30],2,1,-2.09,"h"]],"Swiftstriker":[[8,[1],[37],42,[],2,2,-0.51,"h"],[9,[1],[37],42,[],2,1,-0.88,"h"]],"Prodigy":[[8,[5,34],[50,22],42,[],2,0,null,"h"],[9,[34],[50],42,[],2,0,null,"h"]],"TrueDamage":[[8,[40,1],[29,39],42,[39],3,0,null,"h"],[9,[40,1],[29,39],42,[],3,0,null,"h"]]},"s19_full_ionic_spark":{"Arcanist":[[8,[],[],49,[],2,57,-0.15,"g"],[9,[],[],52,[],2,57,-0.15,"g"]],"Bodyguard":[[8,[],[],52,[],2,62,-0.56,"g"],[9,[24,15],[35,1],52,[],4,0,null,"c"]],"Heartsteel":[[8,[],[],52,[],1,9,0.69,"h"],[9,[],[],52,[],1,3,1.45,"c"]],"Jazz":[[8,[38],[34],22,[22,52],2,5,-0.14,"h"],[9,[24,15],[5,49],52,[],2,0,null,"h"]],"Juggernaut":[[8,[],[],53,[],2,48,-0.4,"g"],[9,[],[],53,[],2,48,-0.4,"g"]],"Slayer":[[8,[24],[55],54,[54],2,19,-0.17,"g"],[9,[24],[55],54,[54],2,19,-0.17,"g"]],"Renegade":[[8,[],[],38,[],2,72,-0.39,"g"],[9,[24],[49],38,[],2,6,-0.38,"c"]],"Swiftstriker":[[8,[24],[56],52,[],2,20,-0.39,"g"],[9,[24],[56],52,[],2,20,-0.39,"g"]],"Prodigy":[[8,[53],[57],22,[22],2,6,-0.47,"c"],[9,[24],[57],22,[22],2,1,1.11,"c"]],"Pentakill":[[9,[12,21],[41,17],52,[],3,0,null,"h"]],"Rock":[[9,[12,21],[32,18],52,[],3,0,null,"h"]],"Choreographer":[[9,[24,15],[35,20],52,[],2,1,-0.89,"h"]],"Frontman":[[9,[24],[35],53,[],4,16,-0.82,"g"]],"Hyperpop":[[9,[12,21],[2,1],52,[],2,0,null,"h"]],"ILLBEATS":[[9,[12,21],[7,1],52,[],2,1,-2.89,"h"]],"KDA":[[9,[24,15],[35,58],52,[],3,0,null,"h"]],"Manager":[[9,[],[],52,[],3,13,-0.75,"c"]],"BeachPop":[[9,[12,21],[26,28],52,[],3,0,null,"h"]],"TrueDamage":[[9,[12,21],[29,8],52,[],3,0,null,"h"]],"Classical":[[9,[24,15],[35,30],52,[],2,0,null,"h"]]},"s19_too_fast_kayle":{"Rock":[[8,[],[],17,[],4,44,-0.37,"g"],[9,[],[],17,[17],4,44,-0.37,"g"]],"Arcanist":[[8,[59],[18],19,[],2,16,-0.43,"g"],[9,[59],[18],19,[],2,16,-0.43,"g"]],"Bodyguard":[[8,[19],[37],28,[],2,0,null,"h"],[9,[60],[37],28,[],2,0,null,"h"]],"Choreographer":[[8,[28,59],[18,58],61,[19],2,0,null,"h"],[9,[59,28],[18,58],61,[60],2,0,null,"h"]],"Frontman":[[8,[28,59],[18,40],61,[40],2,0,null,"h"],[9,[59,28],[18,40],61,[40],2,0,null,"h"]],"Hyperpop":[[8,[19],[2],28,[],2,0,null,"h"],[9,[60],[2],28,[],2,0,null,"h"]],"Heartsteel":[[8,[],[],61,[],1,5,-0.72,"c"],[9,[],[],61,[],1,4,-0.99,"c"]],"ILLBEATS":[[8,[28,26],[7,49],49,[49],2,0,null,"h"],[9,[26,28],[7,49],49,[49],2,0,null,"h"]],"IonicSpark":[[8,[28,26],[24,49],61,[59],3,0,null,"h"],[9,[26,28],[24,49],61,[59],3,0,null,"h"]],"Jazz":[[8,[19],[6],61,[],2,0,null,"h"],[9,[60],[6],19,[],2,20,-0.28,"g"]],"Juggernaut":[[8,[28,59],[24,18],19,[19],6,1,0.4,"h"],[9,[60],[8],28,[],6,2,2.4,"h"]],"Manager":[[8,[28,59],[18,12],61,[19],2,0,null,"h"],[9,[59,28],[18,12],61,[60],2,0,null,"h"]],"Slayer":[[8,[28,59],[44,40],40,[40],2,0,null,"h"],[9,[59,28],[44,40],40,[40],2,0,null,"h"]],"BeachPop":[[8,[28,59],[2,18],62,[62,19],3,0,null,"h"],[9,[59,28],[2,18],17,[17,60],3,0,null,"h"]],"Renegade":[[8,[],[],62,[62],3,32,-0.13,"g"],[9,[],[],62,[62],3,32,-0.13,"g"]],"Swiftstriker":[[8,[],[],59,[],3,307,-0.07,"g"],[9,[],[],59,[],4,307,-0.07,"g"]],"Prodigy":[[8,[28,26],[8,49],49,[49],2,1,0.4,"h"],[9,[26,28],[8,49],49,[49],2,1,0.4,"h"]],"TrueDamage":[[8,[28,26],[11,8],61,[59],3,1,2.4,"h"],[9,[26,28],[11,8],61,[59],3,0,null,"h"]],"Classical":[[8,[28,59],[18,30],61,[19],2,0,null,"h"],[9,[59,28],[18,30],61,[60],2,0,null,"h"]]},"s19_beach_graves":{"Rock":[[8,[45,48],[18,30],30,[30],3,6,-1.39,"c"],[9,[5],[18],28,[28],3,3,-1.76,"c"]],"Arcanist":[[8,[26],[51],45,[],2,32,-0.45,"g"],[9,[26],[51],45,[],2,32,-0.45,"g"]],"Bodyguard":[[8,[27,48],[1,63],61,[],2,3,-1.28,"h"],[9,[27,5],[1,63],61,[],2,1,-0.82,"c"]],"Choreographer":[[8,[26],[63],28,[28],2,30,-1.18,"g"],[9,[26],[63],28,[28],2,30,-1.18,"g"]],"Frontman":[[8,[45,48],[5,22],61,[64],4,1,1.77,"h"],[9,[27,5],[48,63],61,[],2,2,-1.02,"c"]],"Hyperpop":[[8,[45,48],[2,30],30,[30],2,0,null,"h"],[9,[64,45],[2,63],59,[59],2,0,null,"h"]],"Heartsteel":[[8,[],[],27,[],1,13,-0.76,"c"],[9,[5],[48],27,[],1,9,-0.33,"c"]],"Hitmaker":[[8,[45,48],[34,25],25,[25],2,5,-0.26,"h"],[9,[45],[34],28,[28],2,2,-0.81,"c"]],"ILLBEATS":[[8,[],[],64,[],3,46,-0.69,"g"],[9,[],[],64,[],2,46,-0.69,"g"]],"IonicSpark":[[8,[45,48],[49,22],61,[64],3,3,-0.95,"h"],[9,[5,45],[49,22],61,[],3,3,-1.43,"c"]],"Jazz":[[8,[45,48],[5,30],30,[30],2,1,-2.23,"h"],[9,[],[],59,[59],2,1,-2.23,"c"]],"Juggernaut":[[8,[27,48],[7,63],59,[59],4,10,-1.76,"c"],[9,[65],[7],59,[59],4,16,-1.19,"g"]],"KDA":[[8,[45,48],[50,58],59,[64,59],3,0,null,"h"],[9,[5,45],[50,12],59,[59],3,0,null,"h"]],"Manager":[[8,[27,48],[63,12],59,[59],2,1,-3.23,"h"],[9,[27,5],[63,12],59,[59],2,0,null,"h"]],"Slayer":[[8,[45,48],[22,25],59,[64,59],2,0,null,"h"],[9,[64,45],[63,25],59,[59],2,0,null,"c"]],"Renegade":[[8,[],[],45,[],3,107,-0.62,"g"],[9,[],[],45,[],3,107,-0.62,"g"]],"Swiftstriker":[[8,[45,48],[18,19],28,[28,64],2,5,-0.06,"h"],[9,[5,65],[48,6],28,[28],2,12,-0.87,"c"]],"Prodigy":[[8,[45,48],[50,25],25,[25],2,2,-0.31,"h"],[9,[26,5],[8,63],59,[59],2,0,null,"h"]],"Classical":[[8,[45,48],[30,22],59,[64,59],2,0,null,"h"],[9,[5,45],[48,30],59,[59],2,0,null,"c"]],"Pentakill":[[9,[5,65],[32,17],59,[59],3,1,-3.38,"h"]],"TrueDamage":[[9,[65,45],[11,39],59,[59],3,0,null,"h"]]},"s19_league_of_draaaaven":{"Pentakill":[[7,[66],[67],68,[],3,11,-0.45,"c"],[8,[69],[67],68,[],3,21,-0.14,"g"]],"Rock":[[7,[],[],48,[],4,70,-0.04,"g"],[8,[],[],69,[],4,70,-0.04,"g"]],"Heartsteel":[[7,[],[],66,[],1,10,-0.11,"c"],[8,[],[],66,[],1,12,-0.3,"c"]],"ILLBEATS":[[7,[],[],66,[],4,985,-0.2,"g"],[8,[],[],66,[],4,985,-0.2,"g"]],"IonicSpark":[[7,[32,18],[35,24],68,[],3,0,null,"h"],[8,[32,18],[24,22],68,[],3,0,null,"h"]],"Jazz":[[7,[32,18],[8,5],7,[],2,1,1.13,"h"],[8,[32,18],[5,17],7,[],2,3,-0.13,"h"]],"KDA":[[7,[32],[9],66,[],3,36,-0.28,"g"],[8,[32],[9],66,[],3,36,-0.28,"g"]],"Slayer":[[7,[32],[44],68,[],2,2,0.63,"h"],[8,[32],[44],68,[],2,1,0.13,"h"]],"BeachPop":[[7,[32,18],[26,27],68,[],3,0,null,"h"],[8,[32,18],[26,27],68,[],3,1,1.24,"h"]],"Prodigy":[[7,[32],[8],68,[],2,4,-0.08,"h"],[8,[32,18],[8,22],68,[],2,3,-0.47,"h"]],"Arcanist":[[8,[],[],69,[],2,39,0.16,"b"]],"Bodyguard":[[8,[48,18],[1,45],7,[],2,3,-0.43,"h"]],"Choreographer":[[8,[48,18],[20,45],68,[],2,1,-0.76,"h"]],"Juggernaut":[[8,[48,18],[17,45],66,[],4,3,0.9,"h"]],"Manager":[[8,[48,18],[12,45],7,[],2,0,null,"h"]],"Swiftstriker":[[8,[32],[19],69,[],2,2,-1.37,"h"]],"Classical":[[8,[48,18],[4,45],68,[],2,0,null,"h"]]},"s19_full_potencial_reroll_kda":{"Arcanist":[[6,[0],[24],50,[50,70],2,0,null,"h"],[7,[70],[24],0,[0],2,0,null,"c"]],"Bodyguard":[[6,[],[],9,[],2,1,-3.26,"c"],[7,[12],[8],9,[],2,3,-1.75,"c"]],"Choreographer":[[6,[0],[63],9,[70],2,0,null,"h"],[7,[70,0],[8,63],9,[71],2,1,-3.0,"h"]],"Frontman":[[6,[0],[72],9,[70],2,0,null,"h"],[7,[70],[72],9,[],2,0,null,"c"]],"Hyperpop":[[6,[0],[2],9,[70],2,0,null,"h"],[7,[70],[2],0,[0],2,0,null,"h"]],"Heartsteel":[[6,[],[],9,[],1,1,0.74,"c"],[7,[70],[8],9,[],1,2,0.37,"c"]],"ILLBEATS":[[6,[0],[73],9,[70],2,0,null,"h"],[7,[70],[7],0,[0],2,1,1.0,"c"]],"Jazz":[[6,[0],[6],9,[70],2,0,null,"h"],[7,[70],[34],9,[],2,0,null,"c"]],"Juggernaut":[[6,[],[],13,[],2,2,-1.76,"c"],[7,[],[],12,[],2,6,-0.09,"c"]],"KDA":[[6,[68],[8],0,[0],5,18,-0.2,"g"],[7,[],[],0,[0],7,51,-0.29,"g"]],"Slayer":[[6,[0],[55],9,[70],2,0,null,"h"],[7,[70,0],[8,16],9,[71],2,0,null,"h"]],"Renegade":[[6,[],[],50,[50],2,5,-1.26,"c"],[7,[],[],50,[50],2,9,-0.59,"c"]],"Swiftstriker":[[6,[0],[6],9,[70],2,0,null,"h"],[7,[70,0],[6,8],9,[71],2,1,-2.26,"h"]],"Prodigy":[[6,[],[],9,[],2,8,-1.13,"c"],[7,[70],[8],9,[],3,8,-1.1,"c"]],"Classical":[[6,[0],[4],9,[70],2,0,null,"h"],[7,[70],[4],0,[0],2,0,null,"c"]],"Pentakill":[[7,[70,0],[32,16],9,[71],3,0,null,"h"]],"Rock":[[7,[70,0],[43,18],9,[71],3,0,null,"h"]],"IonicSpark":[[7,[70,0],[57,55],9,[71],3,0,null,"h"]],"Manager":[[7,[70],[8],9,[],2,1,-2.0,"c"]],"BeachPop":[[7,[70,0],[26,63],9,[71],3,0,null,"h"]],"TrueDamage":[[7,[70,0],[8,39],9,[71],3,0,null,"h"]]},"s19_tempo_bard":{"Pentakill":[[7,[1,40],[41,16],5,[16],3,0,null,"h"],[8,[1,40],[41,17],5,[37],3,0,null,"h"]],"Rock":[[7,[1],[43],40,[],3,1,0.41,"h"],[8,[37,1],[47,19],40,[],3,0,null,"c"]],"Arcanist":[[7,[37,1],[2,74],6,[6],4,0,null,"h"],[8,[37,1],[2,19],6,[6],4,0,null,"c"]],"Bodyguard":[[7,[1],[47],5,[],2,2,-0.59,"c"],[8,[1],[47],5,[],2,0,null,"c"]],"Choreographer":[[7,[1],[63],40,[],2,0,null,"h"],[8,[37,1],[20,19],40,[],2,0,null,"h"]],"Frontman":[[7,[18],[2],1,[],2,1,-1.59,"c"],[8,[37,1],[19,22],74,[],4,0,null,"h"]],"Hyperpop":[[7,[18],[2],40,[],2,0,null,"h"],[8,[37,1],[2,19],40,[],2,0,null,"h"]],"Heartsteel":[[7,[18],[72],40,[],3,0,null,"h"],[8,[37,1],[43,19],40,[],1,0,null,"c"]],"ILLBEATS":[[7,[18,40],[48,73],5,[73],3,1,-2.3,"h"],[8,[37,1],[19,45],40,[],2,0,null,"c"]],"IonicSpark":[[7,[37,1],[56,55],40,[],3,0,null,"h"],[8,[37,1],[56,22],40,[],3,0,null,"h"]],"Juggernaut":[[7,[37,1],[2,24],5,[],2,0,null,"h"],[8,[37,1],[32,19],5,[],2,0,null,"c"]],"KDA":[[7,[1,40],[13,68],5,[68],3,0,null,"h"],[8,[1,40],[58,12],5,[58],3,0,null,"h"]],"Slayer":[[7,[37,1],[75,2],40,[],2,0,null,"h"],[8,[37,1],[19,25],40,[],2,0,null,"h"]],"BeachPop":[[7,[18,40],[27,63],5,[63],3,0,null,"h"],[8,[1,40],[51,28],5,[28],3,0,null,"h"]],"Renegade":[[7,[37,1],[2,11],40,[],2,0,null,"h"],[8,[37,1],[49,19],40,[],2,0,null,"h"]],"Swiftstriker":[[7,[],[],40,[],3,24,0.07,"g"],[8,[],[],40,[],3,24,0.07,"g"]],"Prodigy":[[7,[37,1],[2,8],40,[],2,0,null,"h"],[8,[37,1],[8,19],40,[],2,0,null,"h"]],"TrueDamage":[[7,[1,40],[29,39],5,[39],3,1,-0.59,"h"],[8,[1,40],[29,39],5,[39],3,0,null,"h"]],"Classical":[[7,[1],[4],40,[],2,0,null,"h"],[8,[37,1],[30,19],40,[],2,0,null,"c"]],"Manager":[[8,[1],[12],40,[],2,0,null,"c"]]},"s19_full_rock_music_idol":{"Rock":[[8,[],[],7,[],3,84,-0.21,"g"],[9,[],[],7,[],4,84,-0.21,"g"]],"Arcanist":[[8,[61],[24],69,[],2,1,-1.85,"c"],[9,[59],[18],69,[],2,1,-1.85,"c"]],"Heartsteel":[[8,[],[],69,[],1,5,-0.3,"c"],[9,[],[],69,[],1,4,0.65,"c"]],"ILLBEATS":[[8,[],[],17,[],3,95,-0.28,"g"],[9,[],[],17,[],3,95,-0.28,"g"]],"Juggernaut":[[8,[61],[18],67,[],4,18,-0.54,"g"],[9,[61],[28],59,[],4,16,-0.99,"g"]],"KDA":[[8,[67,32],[9,68],69,[],3,0,null,"h"],[9,[73,7],[9,68],69,[],3,0,null,"h"]],"BeachPop":[[8,[67,32],[26,68],69,[],3,1,1.15,"h"],[9,[7],[26],69,[],3,4,-0.6,"h"]],"Prodigy":[[8,[67,32],[8,68],69,[],2,1,1.15,"h"],[9,[61],[8],69,[],2,1,1.15,"c"]],"Frontman":[[9,[59],[18],17,[],2,5,-0.45,"c"]],"Slayer":[[9,[59],[44],69,[],2,1,1.16,"h"]],"Renegade":[[9,[],[],73,[],2,41,-0.13,"g"]],"Swiftstriker":[[9,[59],[19],69,[],2,1,-1.85,"c"]]},"s19_ziggs":{"Choreographer":[[7,[],[],2,[2],2,19,-1.08,"g"],[8,[],[],2,[2],3,19,-1.08,"g"]],"Heartsteel":[[7,[],[],0,[0],1,1,0.01,"c"],[8,[],[],76,[76],1,2,1.58,"c"]],"Juggernaut":[[7,[18],[24],77,[77],2,0,null,"h"],[8,[18],[24],77,[77],2,1,4.16,"h"]],"Swiftstriker":[[7,[],[],78,[],2,42,-0.91,"g"],[8,[],[],78,[],2,42,-0.91,"g"]],"Rock":[[8,[20],[19],76,[76],3,1,4.16,"h"]],"Arcanist":[[8,[20],[40],76,[76],4,4,-1.38,"h"]],"Bodyguard":[[8,[20],[1],77,[77],2,0,null,"h"]],"ILLBEATS":[[8,[20],[45],76,[76],2,1,-1.84,"h"]],"IonicSpark":[[8,[18,20],[24,22],76,[76],3,0,null,"h"]],"Jazz":[[8,[20],[6],76,[76],2,0,null,"h"]],"Manager":[[8,[20],[12],76,[76],2,0,null,"h"]],"Slayer":[[8,[20],[16],76,[76],2,1,-3.99,"h"]],"BeachPop":[[8,[18,20],[51,27],76,[76],3,0,null,"h"]],"Renegade":[[8,[20],[49],76,[76],2,0,null,"h"]],"Prodigy":[[8,[20],[8],76,[76],2,0,null,"h"]],"Classical":[[8,[20],[3],76,[76],2,0,null,"h"]]},"s19_your_strongest_ezreal":{"Hitmaker":[[6,[],[],47,[],2,3,-0.07,"c"],[7,[],[],47,[],2,3,-0.2,"c"]],"ILLBEATS":[[6,[5],[48],34,[],2,0,null,"h"],[7,[],[],34,[],2,1,-1.54,"c"]],"Jazz":[[6,[],[],4,[],3,0,null,"c"],[7,[],[],4,[],2,1,0.46,"c"]],"Juggernaut":[[6,[72,5],[75,7],4,[],2,0,null,"h"]],"Slayer":[[6,[72],[75],34,[],2,0,null,"h"],[7,[72],[75],34,[],2,0,null,"c"]],"Swiftstriker":[[6,[5],[6],34,[],2,0,null,"h"]],"Prodigy":[[6,[72,5],[75,8],34,[],2,0,null,"h"],[7,[45],[50],34,[],2,0,null,"h"]],"Classical":[[6,[],[],34,[],2,0,null,"c"]],"Frontman":[[7,[],[],4,[],2,0,null,"c"]],"Heartsteel":[[7,[72],[5],4,[],3,1,2.46,"c"]]},"s19_ashcrocodile_reroll":{"Arcanist":[[6,[63],[51],78,[78],4,2,-1.93,"h"],[7,[26],[18],78,[78],4,0,null,"c"]],"Choreographer":[[6,[],[],26,[],3,28,0.19,"b"],[7,[],[],26,[],3,28,0.19,"b"]],"Frontman":[[6,[26],[27],24,[],2,1,1.57,"h"],[7,[26],[72],24,[24],2,3,1.41,"c"]],"Hyperpop":[[6,[],[],24,[],3,0,null,"c"],[7,[],[],24,[24],3,1,-2.26,"c"]],"Heartsteel":[[6,[],[],78,[78],1,2,-0.93,"c"],[7,[],[],78,[78],1,6,-0.31,"c"]],"Swiftstriker":[[6,[],[],26,[],3,73,-0.05,"g"],[7,[],[],26,[],3,73,-0.05,"g"]],"Bodyguard":[[7,[26],[1],24,[24],2,1,0.74,"c"]],"Hitmaker":[[7,[26],[39],79,[79],2,0,null,"c"]],"ILLBEATS":[[7,[26],[7],78,[78],2,8,-1.43,"c"]],"IonicSpark":[[7,[26],[56],78,[78],3,2,0.57,"c"]],"Jazz":[[7,[26],[6],78,[78],2,3,-0.98,"c"]],"Juggernaut":[[7,[],[],63,[],4,34,-0.77,"g"]],"Slayer":[[7,[26],[16],78,[78],2,0,null,"c"]],"Renegade":[[7,[26],[11],78,[78],2,1,-1.26,"c"]],"Prodigy":[[7,[26],[8],78,[78],2,3,0.02,"c"]],"Classical":[[7,[26],[3],78,[78],2,1,-1.26,"c"]]},"s19_viego_flex_with_friends":{"Choreographer":[[8,[],[],55,[],3,5,-0.68,"c"]],"Heartsteel":[[8,[],[],55,[],3,7,-0.44,"c"]],"Classical":[[8,[75],[10],55,[],2,0,null,"c"]]},"s19pbe_rnb_mel":{"Pentakill":[[8,[18,5],[41,17],65,[65],3,0,null,"h"],[9,[18,15],[41,16],80,[],3,0,null,"h"]],"Rock":[[8,[5],[19],65,[65],3,0,null,"h"],[9,[20],[19],80,[],3,0,null,"h"]],"Bodyguard":[[8,[1,5],[72,58],65,[65],2,0,null,"h"],[9,[20],[4],65,[65],4,0,null,"h"]],"Choreographer":[[8,[],[],65,[65],2,3,-2.04,"c"],[9,[],[],15,[],2,0,null,"c"]],"Frontman":[[8,[5],[58],65,[65],2,2,-1.68,"c"],[9,[20],[5],65,[65],4,0,null,"c"]],"Hyperpop":[[8,[18,5],[2,17],65,[65],2,0,null,"h"],[9,[18,15],[2,58],80,[],2,0,null,"h"]],"Heartsteel":[[8,[5],[72],65,[65],3,0,null,"h"],[9,[20],[25],80,[],3,0,null,"h"]],"ILLBEATS":[[8,[5],[48],65,[65],2,0,null,"c"],[9,[20],[45],80,[],2,0,null,"h"]],"IonicSpark":[[8,[18,5],[24,49],65,[65],3,0,null,"h"],[9,[18,20],[24,22],80,[],3,0,null,"h"]],"Jazz":[[8,[],[],65,[65],2,2,-1.47,"c"],[9,[15],[5],80,[],2,0,null,"h"]],"Juggernaut":[[8,[18,5],[24,58],65,[65],2,0,null,"c"],[9,[20],[17],65,[65],2,0,null,"h"]],"KDA":[[8,[5],[58],65,[65],3,1,-1.97,"c"],[9,[1],[58],80,[],3,0,null,"c"]],"Manager":[[8,[],[],65,[65],3,3,-0.71,"c"],[9,[],[],80,[],3,1,-0.97,"c"]],"Slayer":[[8,[5],[16],65,[65],2,0,null,"h"],[9,[1],[16],80,[],2,0,null,"h"]],"BeachPop":[[8,[1,5],[27,63],65,[65],3,0,null,"h"],[9,[18,15],[51,63],80,[],3,0,null,"h"]],"Renegade":[[8,[5],[49],65,[65],2,0,null,"h"],[9,[20],[49],80,[],2,0,null,"h"]],"Swiftstriker":[[8,[20],[6],65,[65],2,0,null,"h"],[9,[1],[37],80,[],2,0,null,"h"]],"Prodigy":[[8,[18,5],[24,8],65,[65],2,0,null,"h"],[9,[20],[8],80,[],2,0,null,"h"]],"TrueDamage":[[8,[1,5],[29,8],65,[65],3,0,null,"h"],[9,[1,20],[29,8],80,[],3,0,null,"h"]],"Classical":[[8,[1],[4],65,[65],2,0,null,"h"],[9,[1],[4],80,[],2,0,null,"h"]],"Arcanist":[[9,[20],[24],80,[],4,0,null,"h"]]},"s19pbe_zeri_vladimir":{"Pentakill":[[9,[5,18],[41,17],81,[81],3,0,null,"h"]],"Rock":[[9,[1],[19],81,[81],3,0,null,"h"]],"Arcanist":[[9,[1],[40],6,[],4,0,null,"c"]],"Bodyguard":[[9,[1],[25],42,[],2,0,null,"c"]],"Choreographer":[[9,[4,1],[20,30],81,[81],2,0,null,"h"]],"Frontman":[[9,[18],[40],65,[],2,0,null,"c"]],"Hyperpop":[[9,[18],[2],81,[81],2,0,null,"h"]],"Heartsteel":[[9,[1],[37],81,[81],1,0,null,"c"]],"Hitmaker":[[9,[1],[23],81,[81],2,0,null,"h"]],"ILLBEATS":[[9,[4,1],[7,25],81,[81],2,0,null,"h"]],"IonicSpark":[[9,[1,18],[24,22],81,[81],3,0,null,"h"]],"Jazz":[[9,[],[],42,[],4,1,null,"c"]],"Juggernaut":[[9,[4,1],[25,17],42,[],2,0,null,"h"]],"KDA":[[9,[4,1],[13,12],81,[81],3,0,null,"h"]],"Manager":[[9,[1],[12],81,[81],2,0,null,"c"]],"Slayer":[[9,[],[],42,[],2,0,null,"c"]],"BeachPop":[[9,[1,18],[51,27],81,[81],3,0,null,"h"]],"Renegade":[[9,[1],[28],81,[81],2,0,null,"h"]],"Swiftstriker":[[9,[],[],81,[81],3,0,null,"c"]],"Prodigy":[[9,[4,1],[8,30],81,[81],2,0,null,"h"]],"Classical":[[9,[4],[37],81,[81],2,0,null,"c"]]},"s19pbe_encore_yuumi":{"Rock":[[8,[5,40],[18,19],22,[19],3,0,null,"h"],[9,[5,40],[18,19],22,[81],3,0,null,"h"]],"Arcanist":[[8,[5],[18],45,[45],4,2,-2.39,"h"],[9,[40],[25],45,[45,25],2,0,null,"h"]],"Bodyguard":[[8,[40],[1],22,[34],2,5,0.37,"h"],[9,[40],[1],22,[81],2,1,1.42,"h"]],"Choreographer":[[8,[40],[58],54,[58],2,3,-0.32,"h"],[9,[40],[58],54,[81],2,0,null,"h"]],"Frontman":[[8,[7],[48],24,[],4,23,-0.47,"g"],[9,[7],[48],24,[],4,23,-0.47,"g"]],"Hyperpop":[[8,[40],[2],54,[34],2,0,null,"h"],[9,[40],[2],54,[81],2,0,null,"h"]],"Heartsteel":[[8,[],[],7,[],1,13,0.03,"c"],[9,[],[],7,[],1,10,-0.58,"c"]],"ILLBEATS":[[8,[],[],5,[],3,92,-0.08,"g"],[9,[],[],5,[],3,92,-0.08,"g"]],"IonicSpark":[[8,[5],[35],45,[45],5,13,0.14,"h"],[9,[5],[35],45,[45],5,3,0.55,"h"]],"Juggernaut":[[8,[40],[17],22,[34],4,6,-0.12,"h"],[9,[40],[17],22,[81],4,4,-0.33,"h"]],"Manager":[[8,[40],[12],22,[34],2,0,null,"h"],[9,[40],[12],22,[81],2,0,null,"h"]],"Slayer":[[8,[40],[25],54,[25],2,5,0.25,"h"],[9,[],[],40,[],2,2,1.31,"c"]],"BeachPop":[[8,[5,40],[51,27],54,[34],3,0,null,"h"],[9,[5,40],[51,27],54,[81],3,0,null,"h"]],"Renegade":[[8,[40,24],[49,17],54,[49],2,0,null,"h"],[9,[40,24],[49,17],54,[81],2,0,null,"h"]],"Swiftstriker":[[8,[5],[6],40,[],2,0,null,"h"],[9,[5],[6],40,[],2,0,null,"h"]],"Prodigy":[[8,[40,24],[8,49],49,[49],2,0,null,"h"],[9,[40,24],[8,49],49,[49],2,0,null,"h"]],"Classical":[[8,[5,34],[48,30],40,[],2,0,null,"h"],[9,[34,54],[49,30],49,[49],2,0,null,"h"]],"Hitmaker":[[9,[40],[23],81,[81],4,2,-0.08,"h"]]},"s19pbe_renegade_graves__qiyana":{"Arcanist":[[6,[29,1],[39,18],70,[],2,1,-1.58,"h"],[7,[29,1],[39,18],70,[],2,1,-1.58,"h"]],"Bodyguard":[[6,[1],[50],8,[],2,11,-0.39,"c"],[7,[1],[50],8,[],2,15,-1.09,"g"]],"Choreographer":[[6,[1],[16],70,[],2,1,1.42,"h"],[7,[1],[16],70,[],2,0,null,"h"]],"Frontman":[[6,[29,1],[5,39],9,[],2,0,null,"h"],[7,[29,1],[5,39],9,[],2,0,null,"h"]],"Hyperpop":[[6,[1],[2],70,[],2,0,null,"h"],[7,[1],[2],70,[],2,0,null,"h"]],"Heartsteel":[[6,[1],[13],9,[],1,7,-0.72,"c"],[7,[1],[13],9,[],1,10,-0.42,"c"]],"Hitmaker":[[6,[29],[39],11,[],2,7,-3.29,"c"],[7,[29],[39],11,[],2,3,-2.1,"h"]],"ILLBEATS":[[6,[29,1],[7,39],70,[],2,1,-1.58,"h"],[7,[29,1],[7,39],70,[],2,1,-1.58,"h"]],"Jazz":[[6,[29,1],[5,39],70,[],2,0,null,"h"],[7,[29,1],[5,39],70,[],2,0,null,"h"]],"Juggernaut":[[6,[29,1],[7,39],70,[],4,3,-1.91,"h"],[7,[29,1],[7,39],70,[],4,3,-0.95,"h"]],"KDA":[[6,[],[],1,[],3,119,-0.37,"g"],[7,[],[],28,[],3,119,-0.37,"g"]],"Slayer":[[6,[1],[55],11,[],2,8,-1.08,"c"],[7,[1],[55],11,[],2,4,-1.11,"h"]],"Swiftstriker":[[6,[1],[37],70,[],2,1,0.42,"h"],[7,[1],[37],70,[],2,1,-2.14,"h"]],"Prodigy":[[6,[],[],1,[],2,64,-0.54,"g"],[7,[],[],1,[],2,64,-0.54,"g"]],"TrueDamage":[[6,[1],[39],9,[],5,25,-1.1,"g"],[7,[1],[39],9,[],5,30,-0.92,"g"]],"Classical":[[6,[1],[4],70,[],2,4,-0.58,"c"],[7,[1],[4],70,[],2,2,0.64,"h"]],"BeachPop":[[7,[29,1],[27,39],70,[],3,0,null,"h"]]},"s19pbe_choreo_ahri_nidalee__ahri":{"Pentakill":[[8,[18,5],[24,17],40,[],3,0,null,"c"],[9,[12,1],[63,17],81,[81],3,0,null,"h"]],"Rock":[[8,[5],[19],20,[20],3,0,null,"h"],[9,[12,1],[32,17],81,[81],3,0,null,"h"]],"Arcanist":[[8,[18,5],[9,17],58,[58],2,0,null,"h"],[9,[12,1],[24,17],58,[58],4,0,null,"h"]],"Bodyguard":[[8,[5],[13],20,[20],4,1,-2.86,"h"],[9,[12],[63],20,[20],2,0,null,"h"]],"Choreographer":[[8,[],[],12,[],4,24,-0.62,"g"],[9,[],[],12,[],4,24,-0.62,"g"]],"Frontman":[[8,[5],[63],12,[],2,0,null,"c"],[9,[12,1],[63,22],20,[20],4,0,null,"h"]],"Hyperpop":[[8,[18,5],[2,9],40,[],2,0,null,"h"],[9,[18],[2],81,[81],2,0,null,"h"]],"Heartsteel":[[8,[5],[72],20,[20],3,0,null,"h"],[9,[1],[13],81,[81],1,0,null,"h"]],"ILLBEATS":[[8,[5],[48],40,[],2,1,-0.05,"c"],[9,[12,1],[7,45],81,[81],3,0,null,"h"]],"IonicSpark":[[8,[18,5],[24,49],40,[],3,0,null,"h"],[9,[40,18],[49,22],81,[81,49],3,0,null,"h"]],"Jazz":[[8,[],[],20,[20],2,6,-1.79,"c"],[9,[],[],20,[20],3,2,-1.96,"c"]],"Juggernaut":[[8,[5],[9],20,[20],2,0,null,"c"],[9,[12,1],[7,45],20,[20],2,0,null,"h"]],"KDA":[[8,[],[],40,[],3,5,-0.77,"c"],[9,[],[],40,[],3,0,null,"c"]],"Manager":[[8,[],[],20,[20],2,3,0.29,"c"],[9,[],[],81,[81],2,0,null,"c"]],"Slayer":[[8,[],[],40,[],2,2,-0.05,"c"],[9,[12,1],[22,25],40,[],4,0,null,"h"]],"BeachPop":[[8,[5,16],[27,63],40,[],3,0,null,"h"],[9,[12,1],[27,63],81,[81],3,0,null,"h"]],"Renegade":[[8,[5],[49],40,[],2,0,null,"h"],[9,[12],[49],81,[81],2,0,null,"h"]],"Swiftstriker":[[8,[12],[6],40,[],2,4,-2.05,"c"],[9,[12],[6],81,[81],2,0,null,"h"]],"Prodigy":[[8,[18,5],[24,8],40,[],2,0,null,"c"],[9,[12,1],[8,17],81,[81],2,0,null,"h"]],"TrueDamage":[[8,[18,5],[8,39],40,[],3,0,null,"h"],[9,[12,1],[8,39],81,[81],3,0,null,"h"]],"Classical":[[8,[16],[3],40,[],2,0,null,"c"],[9,[12],[4],81,[81],2,0,null,"h"]],"Hitmaker":[[9,[12],[34],81,[81],2,0,null,"h"]]},"custom19_mx886aoh":{"Pentakill":[[8,[82],[17],83,[],3,0,null,"h"],[9,[82],[17],83,[],3,0,null,"h"]],"Arcanist":[[8,[82],[40],58,[58],2,3,0.18,"h"],[9,[82],[40],58,[58],2,3,-0.59,"h"]],"Bodyguard":[[8,[82],[13],20,[20],4,3,-0.27,"h"],[9,[82],[13],20,[20],4,1,-0.7,"h"]],"Choreographer":[[8,[],[],12,[],4,164,-0.38,"g"],[9,[],[],12,[],5,164,-0.38,"g"]],"Frontman":[[8,[25,16],[72,63],20,[20],2,5,-0.38,"c"],[9,[25,16],[72,63],20,[20],2,0,null,"h"]],"Hyperpop":[[8,[82],[2],83,[],2,0,null,"h"],[9,[82],[2],83,[],2,0,null,"h"]],"Heartsteel":[[8,[1],[13],12,[],3,4,0.04,"c"],[9,[1],[13],12,[],3,1,-1.37,"h"]],"ILLBEATS":[[8,[82],[45],83,[],2,1,-2.37,"h"],[9,[82],[45],83,[],2,1,-2.37,"h"]],"Jazz":[[8,[82],[5],83,[],2,2,-1.37,"h"],[9,[82],[5],83,[],2,1,-2.37,"h"]],"Juggernaut":[[8,[82],[8],20,[20],2,7,-1.71,"c"],[9,[82],[8],20,[20],2,5,-1.18,"c"]],"KDA":[[8,[],[],82,[],3,61,0.17,"b"],[9,[],[],82,[],3,61,0.17,"b"]],"Manager":[[8,[],[],20,[20],3,131,-0.18,"g"],[9,[],[],20,[20],3,131,-0.18,"g"]],"Slayer":[[8,[82],[55],58,[58],4,4,0.12,"h"],[9,[1],[75],58,[58],4,1,0.63,"h"]],"Renegade":[[8,[82],[49],83,[],2,0,null,"h"],[9,[82],[49],83,[],2,0,null,"h"]],"Swiftstriker":[[8,[82],[19],83,[],2,0,null,"h"],[9,[82],[19],83,[],2,0,null,"h"]],"Prodigy":[[8,[],[],20,[20],3,240,-0.03,"g"],[9,[],[],20,[20],3,240,-0.03,"g"]],"TrueDamage":[[8,[82,12],[29,8],83,[],3,0,null,"h"],[9,[82,12],[29,8],83,[],3,0,null,"h"]],"Classical":[[8,[16],[3],83,[],2,1,-0.37,"h"],[9,[16],[3],83,[],2,1,-0.37,"h"]],"BeachPop":[[9,[82,84],[63,28],83,[],3,0,null,"h"]]},"s19pbe_aurora_locke":{"Pentakill":[[8,[18,5],[32,41],59,[],3,0,null,"h"],[9,[40,65],[41,17],59,[],3,0,null,"h"]],"Rock":[[8,[],[],6,[],4,59,0.09,"g"],[9,[],[],6,[],4,51,0.07,"g"]],"Arcanist":[[8,[6],[2],19,[],4,12,-0.41,"c"],[9,[6,5],[24,22],19,[19],4,2,0.69,"h"]],"Bodyguard":[[8,[40],[1],59,[],2,4,-1.16,"h"],[9,[65],[1],59,[],2,4,-1.12,"h"]],"Choreographer":[[8,[40],[58],59,[],2,2,-1.51,"h"],[9,[6,5],[72,58],59,[],2,0,null,"h"]],"Frontman":[[8,[40],[72],59,[],4,26,-0.03,"g"],[9,[6,5],[35,22],59,[],4,0,null,"h"]],"Hyperpop":[[8,[40],[2],59,[],2,0,null,"h"],[9,[40],[2],59,[],2,0,null,"h"]],"Heartsteel":[[8,[],[],59,[],1,26,-0.55,"g"],[9,[],[],59,[],1,23,-0.69,"g"]],"Hitmaker":[[8,[6],[34],59,[],2,2,0.69,"h"],[9,[6],[34],59,[],2,0,null,"h"]],"ILLBEATS":[[8,[6,5],[48,45],59,[],3,0,null,"h"],[9,[6,5],[48,45],59,[],3,0,null,"h"]],"IonicSpark":[[8,[6,5],[28,22],59,[],3,2,-0.51,"h"],[9,[5],[22],59,[],3,2,-0.51,"h"]],"Jazz":[[8,[],[],59,[],3,59,0.35,"b"],[9,[],[],59,[],3,59,0.35,"b"]],"Juggernaut":[[8,[40],[24],59,[],2,1,-1.01,"h"],[9,[6,5],[24,22],59,[],2,0,null,"h"]],"Manager":[[8,[40],[12],59,[],2,1,-1.01,"h"],[9,[6,5],[37,12],59,[],2,0,null,"h"]],"Slayer":[[8,[40],[25],59,[],2,2,-0.51,"h"],[9,[6,5],[55,22],59,[],2,0,null,"h"]],"BeachPop":[[8,[6,5],[27,28],59,[],3,0,null,"h"],[9,[6,5],[27,28],59,[],3,0,null,"h"]],"Renegade":[[8,[],[],19,[],3,332,-0.02,"g"],[9,[],[],19,[19],3,332,-0.02,"g"]],"Swiftstriker":[[8,[],[],40,[],3,65,-0.04,"g"],[9,[],[],40,[],3,65,-0.04,"g"]],"Prodigy":[[8,[6,5],[57,22],59,[],2,1,-0.01,"h"],[9,[6,5],[57,22],59,[],2,0,null,"h"]],"Classical":[[8,[40],[30],59,[],2,3,1.12,"h"],[9,[6,5],[72,30],59,[],2,0,null,"h"]],"KDA":[[9,[40,65],[58,12],59,[],3,0,null,"h"]],"TrueDamage":[[9,[40,65],[11,8],59,[],3,0,null,"h"]]},"s19_do_it_malzahar__reroll":{"Arcanist":[[7,[12],[18],83,[],2,3,-1.99,"h"],[8,[12],[40],83,[],2,1,-2.42,"c"]],"Bodyguard":[[7,[],[],8,[],2,4,1.02,"c"],[8,[],[],74,[],2,3,2.17,"c"]],"Choreographer":[[7,[12],[63],83,[],2,0,null,"h"],[8,[12],[20],83,[],2,0,null,"h"]],"Frontman":[[7,[12],[48],8,[],2,5,-1.07,"c"],[8,[12],[48],74,[],2,6,-1.08,"c"]],"Hyperpop":[[7,[12],[2],83,[],2,0,null,"h"],[8,[12],[2],83,[],2,0,null,"h"]],"Heartsteel":[[7,[12],[1],8,[],3,2,-1.92,"h"],[8,[12],[1],74,[],3,2,-1.92,"h"]],"ILLBEATS":[[7,[],[],8,[],2,22,-0.61,"g"],[8,[],[],8,[],2,22,-0.61,"g"]],"IonicSpark":[[7,[12],[24],83,[],3,0,null,"h"],[8,[12],[22],83,[],3,0,null,"h"]],"Jazz":[[7,[12],[5],83,[],2,0,null,"h"],[8,[12],[5],83,[],2,0,null,"h"]],"KDA":[[7,[],[],83,[],3,2,1.08,"c"],[8,[],[],83,[],3,2,1.08,"c"]],"Manager":[[7,[],[],8,[],3,17,0.82,"b"],[8,[],[],8,[],3,17,0.82,"b"]],"Slayer":[[7,[12],[16],83,[],2,0,null,"h"],[8,[12],[25],83,[],2,0,null,"h"]],"Renegade":[[7,[12],[11],83,[],2,1,-0.66,"h"],[8,[12],[49],83,[],2,1,-1.42,"h"]],"Swiftstriker":[[7,[12],[6],83,[],2,0,null,"h"],[8,[12],[19],83,[],2,0,null,"h"]],"TrueDamage":[[7,[12],[39],83,[],3,2,0.08,"h"],[8,[12],[39],83,[],3,1,-0.42,"h"]],"Classical":[[7,[12],[4],83,[],2,0,null,"h"],[8,[12],[30],83,[],2,0,null,"h"]],"Juggernaut":[[8,[12],[17],74,[],4,1,-3.66,"h"]]},"s19_true_damage_special_casout_375__senna":{"Bodyguard":[[7,[],[],8,[],2,45,-0.36,"g"],[8,[],[],85,[85],2,45,-0.36,"g"]],"Heartsteel":[[7,[],[],86,[],1,2,1.04,"c"],[8,[25,23],[50,34],85,[85],1,0,null,"h"]],"Hitmaker":[[7,[23],[1],86,[],2,22,-0.27,"g"],[8,[23],[17],86,[],2,29,-0.63,"g"]],"Jazz":[[7,[23],[34],86,[],2,0,null,"c"],[8,[23],[34],85,[85],2,3,-0.01,"c"]],"Juggernaut":[[7,[],[],74,[],2,22,-0.65,"g"],[8,[],[],74,[],2,22,-0.65,"g"]],"Slayer":[[7,[],[],39,[39],2,43,-0.67,"g"],[8,[25],[1],39,[39],2,12,-0.76,"c"]],"Renegade":[[7,[],[],39,[39],2,18,-0.34,"g"],[8,[29],[11],39,[39],2,7,-0.08,"c"]],"Prodigy":[[7,[],[],86,[],2,54,-0.49,"g"],[8,[],[],85,[85],2,54,-0.49,"g"]],"Arcanist":[[8,[25],[40],85,[85],2,0,null,"h"]],"Choreographer":[[8,[25],[16],85,[85],2,5,-1.28,"c"]],"Frontman":[[8,[29,25],[11,22],74,[],2,2,1.18,"h"]],"Hyperpop":[[8,[25],[2],85,[85],2,0,null,"h"]],"ILLBEATS":[[8,[29,25],[11,7],86,[],2,1,1.76,"h"]],"Manager":[[8,[25],[12],85,[85],2,1,-0.39,"h"]],"Swiftstriker":[[8,[25],[37],85,[85],2,2,-0.74,"h"]],"Classical":[[8,[25],[30],85,[85],2,1,-1.54,"h"]]},"s19_full_rock_music_idol__fx_omx5wfkwc":{"Pentakill":[[8,[28,59],[16,19],19,[19],5,0,null,"h"],[9,[28,59],[16,19],19,[19],5,0,null,"h"]],"Rock":[[8,[],[],17,[],4,177,0.05,"g"],[9,[],[],69,[],4,177,0.05,"g"]],"Bodyguard":[[8,[28,59],[1,19],61,[61,19],2,1,1.0,"h"],[9,[28,59],[1,19],61,[61,19],2,0,null,"h"]],"Choreographer":[[8,[28,59],[63,19],19,[19],2,0,null,"h"],[9,[28,59],[63,19],19,[19],2,0,null,"h"]],"Frontman":[[8,[59],[18],61,[61],2,5,-0.45,"c"],[9,[59],[18],61,[61],2,4,-0.18,"h"]],"Hyperpop":[[8,[28,59],[2,19],19,[19],2,0,null,"h"],[9,[28,59],[2,19],19,[19],2,0,null,"h"]],"Heartsteel":[[8,[],[],17,[],1,15,-0.35,"g"],[9,[],[],17,[],1,19,-0.38,"g"]],"Hitmaker":[[8,[28,59],[19,23],66,[66,19],2,0,null,"h"],[9,[28,59],[19,23],66,[66,19],2,0,null,"h"]],"ILLBEATS":[[8,[67,17],[7,73],28,[],3,3,-0.04,"c"],[9,[67,17],[7,73],28,[],3,5,-0.03,"c"]],"IonicSpark":[[8,[26,28],[24,49],61,[59,61],3,0,null,"h"],[9,[26,28],[24,49],61,[59,61],3,0,null,"h"]],"Jazz":[[8,[28,59],[6,19],19,[19],2,0,null,"h"],[9,[28,59],[6,19],19,[19],2,0,null,"h"]],"KDA":[[8,[67,17],[9,68],28,[],3,0,null,"h"],[9,[67,17],[9,68],28,[],3,0,null,"h"]],"Manager":[[8,[28,59],[12,19],19,[19],2,0,null,"h"],[9,[28,59],[12,19],19,[19],2,0,null,"h"]],"Slayer":[[8,[59],[44],28,[],2,2,0.43,"h"],[9,[59],[44],28,[],2,1,-0.57,"h"]],"Renegade":[[8,[],[],17,[],3,426,-0.01,"g"],[9,[],[],69,[],3,426,-0.01,"g"]],"Swiftstriker":[[8,[59],[19],28,[],2,6,-0.4,"c"],[9,[59],[19],69,[],2,6,-0.55,"c"]],"Prodigy":[[8,[26],[8],28,[],2,2,0.43,"h"],[9,[26],[8],28,[],2,2,0.43,"h"]],"TrueDamage":[[8,[26,28],[11,8],61,[59,61],3,0,null,"h"],[9,[26,28],[11,8],61,[59,61],3,0,null,"h"]],"Classical":[[8,[28,59],[30,19],19,[19],2,0,null,"h"],[9,[28,59],[30,19],19,[19],2,0,null,"h"]],"Juggernaut":[[9,[69],[8],59,[],6,48,-0.69,"g"]]},"custom19_mxd3xdqc":{"Pentakill":[[8,[7,45],[16,17],12,[82,12],3,0,null,"h"],[9,[7,45],[16,17],12,[82,12],3,0,null,"h"]],"Rock":[[8,[7,45],[32,19],12,[12,19],3,0,null,"h"],[9,[7,45],[32,19],12,[12,19],3,0,null,"h"]],"Arcanist":[[8,[47,45],[40,25],83,[25],2,1,-0.5,"h"],[9,[7,45],[40,17],83,[40],2,0,null,"h"]],"Bodyguard":[[8,[47,45],[37,25],8,[25],4,0,null,"h"],[9,[47,1],[75,25],8,[],2,0,null,"c"]],"Choreographer":[[8,[7,45],[50,58],12,[12,58],2,0,null,"h"],[9,[7,45],[58,20],12,[12,58],3,0,null,"h"]],"Frontman":[[8,[47,45],[48,25],12,[12,25],2,0,null,"h"],[9,[47],[72],12,[12],2,0,null,"c"]],"Hyperpop":[[8,[47,45],[2,25],25,[25],2,0,null,"h"],[9,[7,45],[2,40],40,[40],2,0,null,"h"]],"Heartsteel":[[8,[47],[50],45,[],3,1,-3.45,"c"],[9,[47],[58],45,[],3,1,-3.45,"c"]],"Hitmaker":[[8,[47,45],[23,25],25,[25],2,0,null,"h"]],"ILLBEATS":[[8,[],[],12,[12],3,1,-0.5,"c"],[9,[],[],12,[12],3,0,null,"c"]],"IonicSpark":[[8,[8,7],[57,22],45,[],3,0,null,"h"],[9,[7,45],[24,49],12,[12,49],3,0,null,"h"]],"Jazz":[[8,[47,45],[5,25],25,[25],2,0,null,"h"],[9,[7,45],[5,58],58,[58],2,0,null,"h"]],"Juggernaut":[[8,[7,45],[50,58],12,[12,58],2,0,null,"h"],[9,[7,45],[58,20],12,[12,58],2,0,null,"h"]],"KDA":[[8,[47,45],[58,25],25,[25],3,0,null,"h"],[9,[],[],45,[],3,0,null,"c"]],"Manager":[[8,[],[],45,[],3,1,-1.5,"c"],[9,[],[],45,[],3,0,null,"c"]],"Slayer":[[8,[47,45],[40,25],40,[40],2,0,null,"h"],[9,[47],[25],45,[],2,0,null,"c"]],"BeachPop":[[8,[7,45],[26,28],12,[12,28],3,0,null,"h"],[9,[7,45],[26,28],12,[12,28],3,0,null,"h"]],"Renegade":[[8,[47,45],[49,25],25,[25],2,0,null,"h"],[9,[7,45],[9,49],12,[12,49],2,0,null,"h"]],"Swiftstriker":[[8,[47,45],[19,25],25,[25],2,0,null,"h"],[9,[7,45],[9,19],12,[12,19],2,0,null,"h"]],"Prodigy":[[8,[],[],45,[],4,23,-0.47,"g"],[9,[],[],45,[],5,23,-0.47,"g"]],"TrueDamage":[[8,[47,45],[39,25],25,[25],3,0,null,"h"],[9,[7,45],[39,58],58,[58],3,0,null,"h"]],"Classical":[[8,[7,45],[30,17],12,[12,30],2,0,null,"h"],[9,[47,45],[30,25],25,[25],2,0,null,"h"]]},"s19pbe_choreo_ahri_nidalee__ahri__fx_omx5t6opu":{"Pentakill":[[8,[1,20],[16,17],45,[45],3,0,null,"h"],[9,[1,20],[16,17],45,[45],3,0,null,"h"]],"Rock":[[8,[48,45],[18,19],12,[19],3,0,null,"h"],[9,[48,45],[18,19],12,[81],3,0,null,"h"]],"Arcanist":[[8,[1],[40],45,[45],2,12,0.26,"h"],[9,[1],[40],45,[45],2,5,-0.04,"h"]],"Bodyguard":[[8,[48,5],[13,6],20,[],4,1,-1.06,"h"],[9,[1],[16],20,[],2,1,-1.06,"c"]],"Choreographer":[[8,[],[],12,[],3,169,-0.51,"g"],[9,[],[],12,[],3,169,-0.51,"g"]],"Frontman":[[8,[1],[22],12,[],4,20,-1.25,"g"],[9,[48],[16],12,[],2,1,-0.06,"h"]],"Hyperpop":[[8,[1],[2],45,[45],2,0,null,"h"],[9,[1],[2],45,[45],2,0,null,"h"]],"Heartsteel":[[8,[1],[13],45,[45],1,1,-1.06,"h"],[9,[1],[13],45,[45],1,0,null,"h"]],"ILLBEATS":[[8,[],[],12,[],3,196,-0.26,"g"],[9,[],[],12,[],3,196,-0.26,"g"]],"IonicSpark":[[8,[48,45],[49,22],12,[49],3,1,2.05,"h"],[9,[48,45],[49,22],12,[81],3,0,null,"h"]],"Jazz":[[8,[],[],48,[],3,91,-0.17,"g"],[9,[],[],48,[],4,91,-0.17,"g"]],"Juggernaut":[[8,[48],[7],12,[],2,11,0.11,"h"],[9,[48],[7],12,[],2,3,0.38,"h"]],"KDA":[[8,[],[],1,[],3,83,-0.41,"g"],[9,[],[],1,[],3,83,-0.41,"g"]],"Manager":[[8,[],[],5,[],2,71,-0.76,"g"],[9,[],[],5,[],2,71,-0.76,"g"]],"Slayer":[[8,[1],[16],45,[45],2,5,0.96,"h"],[9,[],[],45,[45],2,4,0.94,"c"]],"BeachPop":[[8,[48,45],[27,28],12,[28],3,0,null,"h"],[9,[48,45],[27,28],12,[81],3,0,null,"h"]],"Renegade":[[8,[1],[49],45,[45],2,4,-0.51,"h"],[9,[1],[49],45,[45],2,1,2.05,"h"]],"Swiftstriker":[[8,[34],[6],45,[45],2,1,-1.06,"h"],[9,[34],[6],45,[45],2,0,null,"h"]],"Prodigy":[[8,[1],[8],12,[],2,3,-0.02,"h"],[9,[1],[8],12,[],2,1,1.94,"h"]],"Classical":[[8,[1],[4],45,[45],2,0,null,"h"],[9,[1],[4],45,[45],2,0,null,"h"]]},"custom19_mx8yldm1":{"Pentakill":[[9,[42,87],[67,41],66,[],3,0,null,"h"]],"Rock":[[9,[],[],65,[],4,0,null,"c"]],"Bodyguard":[[9,[42],[4],65,[],2,0,null,"h"]],"Choreographer":[[9,[25],[16],66,[],2,0,null,"h"]],"Frontman":[[9,[59,25],[44,22],65,[],4,0,null,"h"]],"Hyperpop":[[9,[42],[2],66,[],2,0,null,"h"]],"Heartsteel":[[9,[25],[44],65,[],1,0,null,"h"]],"Hitmaker":[[9,[5],[34],66,[],2,0,null,"h"]],"ILLBEATS":[[9,[42,87],[73,40],66,[],2,0,null,"h"]],"IonicSpark":[[9,[42,87],[24,49],66,[],3,0,null,"h"]],"Jazz":[[9,[],[],65,[],3,0,null,"c"]],"Juggernaut":[[9,[42],[24],65,[],2,0,null,"h"]],"Manager":[[9,[59,25],[44,12],65,[],2,0,null,"h"]],"Slayer":[[9,[59],[44],66,[],4,0,null,"h"]],"BeachPop":[[9,[42,87],[51,28],66,[],3,0,null,"h"]],"Renegade":[[9,[],[],66,[],3,0,null,"c"]],"Swiftstriker":[[9,[5],[6],66,[],2,0,null,"h"]],"Prodigy":[[9,[59,25],[44,82],66,[],2,0,null,"h"]],"Classical":[[9,[42],[40],66,[],2,0,null,"h"]]},"custom19_mxhwd1jp":{"Rock":[[10,[14,37],[19,65],46,[],3,0,null,"h"]],"Arcanist":[[10,[14,37],[12,40],6,[],4,0,null,"h"]],"Bodyguard":[[10,[14,37],[84,60],42,[],2,0,null,"c"]],"Choreographer":[[10,[],[],6,[],2,0,null,"c"]],"Frontman":[[10,[6,5],[84,60],1,[84],4,0,null,"h"]],"Hyperpop":[[10,[14,37],[2,65],6,[],2,0,null,"h"]],"Heartsteel":[[10,[6,5],[72,60],60,[60],3,0,null,"h"]],"ILLBEATS":[[10,[6,5],[48,60],60,[60],2,0,null,"h"]],"IonicSpark":[[10,[1,18],[24,22],6,[],3,0,null,"h"]],"Jazz":[[10,[],[],46,[],3,0,null,"c"]],"Juggernaut":[[10,[],[],42,[],2,0,null,"c"]],"KDA":[[10,[14,37],[58,12],6,[],3,0,null,"h"]],"Manager":[[10,[14,37],[12,60],46,[],2,0,null,"c"]],"Slayer":[[10,[14,37],[16,60],6,[],2,0,null,"c"]],"BeachPop":[[10,[6,5],[27,28],46,[88],3,0,null,"h"]],"Renegade":[[10,[14,37],[28,60],6,[],2,0,null,"h"]],"Swiftstriker":[[10,[],[],46,[],3,0,null,"c"]],"Prodigy":[[10,[1],[8],6,[],2,0,null,"h"]],"TrueDamage":[[10,[14,37],[29,8],6,[],3,0,null,"h"]],"Classical":[[10,[14,37],[4,60],6,[],4,0,null,"c"]]},"custom19_mxirp8yv":{"Pentakill":[[8,[63,26],[16,17],40,[],3,0,null,"h"]],"Rock":[[8,[40,24],[32,19],61,[61,19],3,0,null,"h"]],"Arcanist":[[8,[40,9],[8,82],58,[58,63],2,0,null,"h"]],"Bodyguard":[[8,[40,24],[12,17],61,[61,63],2,0,null,"h"]],"Choreographer":[[8,[],[],40,[],4,1,-2.2,"c"]],"Frontman":[[8,[40,9],[18,17],61,[61,63],2,0,null,"h"]],"Hyperpop":[[8,[40,9],[2,17],61,[61,63],2,0,null,"h"]],"Heartsteel":[[8,[],[],61,[61],1,1,-0.2,"c"]],"ILLBEATS":[[8,[40,24],[7,45],61,[61,45],3,0,null,"h"]],"IonicSpark":[[8,[40,9],[49,17],61,[61,49],3,0,null,"h"]],"Jazz":[[8,[40,24],[5,17],61,[61,63],2,0,null,"h"]],"Juggernaut":[[8,[9],[16],20,[],4,1,null,"c"]],"KDA":[[8,[],[],40,[],3,0,null,"c"]],"Manager":[[8,[40,24],[12,17],61,[61,63],2,0,null,"h"]],"Slayer":[[8,[40,24],[25,17],61,[61,25],2,0,null,"h"]],"BeachPop":[[8,[40,24],[28,17],58,[58,28],5,0,null,"h"]],"Renegade":[[8,[40,24],[49,17],61,[61,49],2,0,null,"h"]],"Swiftstriker":[[8,[40,24],[19,17],61,[61,19],2,0,null,"h"]],"Prodigy":[[8,[9],[8],40,[],2,0,null,"c"]],"TrueDamage":[[8,[40,24],[8,39],61,[61,63],3,0,null,"h"]],"Classical":[[8,[40,24],[30,17],61,[61,30],2,0,null,"h"]]},"custom19_mxprstiv":{"Bodyguard":[[8,[12],[50],25,[25],2,8,-0.69,"c"]],"Frontman":[[8,[],[],25,[25],2,154,-0.76,"g"]],"Manager":[[8,[],[],1,[],3,111,-0.12,"g"]],"Swiftstriker":[[8,[12],[37],89,[],2,4,1.05,"h"]],"Prodigy":[[8,[],[],1,[],2,91,-0.3,"g"]],"Classical":[[8,[12],[4],25,[25],2,0,null,"h"]]}}}/*ENDB*/;
  const EMB19 = {};
  for (const [id, E] of Object.entries(EMBB.D || {})) for (const [t, L] of Object.entries(E)) {
    const [lv, o, i, w, , to, n, chg, v] = L[0], K = (x) => EMBB.K[x]; if (v === "h") continue;
    (EMB19[t] ||= []).push({ id, k: v === "b" ? "bad" : v === "o" ? "own" : v === "c" ? "calc" : o.length ? "swap" : "wear", lv, to, out: o.map(K), in: i.map(K), who: [K(w)], n, chg });
  }
  // 站主自己想的換法：整張盤直接列出來
  const EMBOWN = { Slayer: [{ id: "s19_classic_jhin", lv: 8, out: ["Vladimir", "Mel"], in: ["Katarina", "Xayah"], who: "Xayah",
    units: [["Jhin", 3, 0], ["Xayah", 3, 6], ["Lucian", 3, 5], ["Thresh", 0, 2], ["KSante", 0, 3], ["Nasus", 0, 4], ["Galio", 0, 5], ["Katarina", 1, 1]], why: "什麼時候換：血鬼還是 1 星、梅爾沒有成套法裝，而且手上多的是物理裝。8 等多一隻 4 費輸出，古典 4 還在，多開金曲 2 跟殺戮 2。\n徽章給剎雅，因為燼三件裝要帶滿。燼只有兩件裝的時候才給燼。\n上 9 放斯米奇，卡特蓮娜換回血鬼。斯米奇本身就是殺戮者，殺戮 2 還在。\n不要換：血鬼 2 星，或法裝已經做好兩件，換掉法裝就沒人穿。\n這張盤還沒有高手對局，先當試驗。" }] };
  const embRow = (t, id) => (EMB19[t] || []).find((r) => r.id === id);
  const EMSHORT = { Slayer: "殺戮", Heartsteel: "心鋼", Choreographer: "編舞", BeachPop: "海灘", Arcanist: "奧術", Juggernaut: "重裝", Swiftstriker: "迅捷", Prodigy: "不世", Classical: "古典", IonicSpark: "離子", Rock: "搖滾", Jazz: "爵士", Hitmaker: "金曲" };
  const embName = (t) => (EMSHORT[t] || traitName(t)) + "轉";
  const embCh = (k) => h("span", { class: "em-u" }, icon("champion", k, "xs"), champName(k));
  const embHow = (r) => r.k === "bad" ? "不要戴，留給成裝" : r.k === "late" ? ["徽章先留著，9 等", embCh("Smeech"), "上場就開"] : r.out?.length ? ["拿掉", r.out.map(embCh), "換", r.in.map(embCh)] : r.ex?.length ? ["多放", r.ex.map(embCh)] : ["不用換牌，直接戴"];
  // 一句話版（隨手速查用）
  const embTxt = (r) => (r.k === "late" ? "先留著，9 等斯米奇上場就開" : (r.out?.length ? `${r.out.map(champName).join("、")}換${r.in.map(champName).join("、")}就開` : r.ex?.length ? `多放${r.ex.map(champName).join("、")}就開` : "直接戴就開") + (r.who?.length ? `，給${champName(r.who[0])}` : ""));
  function embLine(t, r) {
    const c = compById(r.id); if (!c || c.hidden) return null;
    const slot = h("div", { class: "em-slot", hidden: true });
    const see = h("button", { type: "button", class: "btn sm em-see", "aria-expanded": "false", onclick: (e) => { const on = slot.hidden; slot.hidden = !on; see.setAttribute("aria-expanded", String(on)); see.textContent = on ? "收起盤面" : "看盤面"; if (on) { track("emb-board", t + "@" + c.id); if (!slot.firstChild) slot.append(embBoard(c, t) || ""); } } }, "看盤面");
    return h("li", { class: "em-row" },
      h("a", { class: "em-c", href: "#" + slug(c.id) }, c.tier ? h("b", { class: "tl t-" + c.tier, "aria-label": c.tier + " 級" }, c.tier) : null, icon("champion", compIcon(c), "sm"), h("b", null, c.name)),
      h("div", { class: "em-how" }, r.lv && r.k !== "late" ? h("span", { class: "em-lv" }, r.lv + " 等") : null, r.k === "bad" && (EMBOWN[t] || []).some((o) => o.id === r.id) ? "原本的盤不要硬戴，要戴就照巧克力的換法" : embHow(r)),
      h("div", { class: "em-who" }, r.who?.length ? [h("small", null, "給"), r.who.flatMap((k, i) => i ? [h("small", null, "或"), embCh(k)] : [embCh(k)])] : null, r.to ? h("span", { class: "em-to" }, traitBadges([{ k: t, n: r.to }], { px: 16 })) : null),
      h("div", { class: "em-n" }, r.k === "late" ? null : r.k !== "calc" && r.n >= 15 && r.chg != null ? [Math.abs(r.chg) <= .1 ? h("small", null, "沒差多少") : h("span", { class: "brchg " + chgCls(r.chg) }, `名次 ${fmtChg(r.chg)}`), h("small", null, `${r.n} 場`)] : h("small", null, r.k !== "calc" && r.n >= 5 ? `${r.n} 場，還少` : "幾乎沒有對局")), see, slot);
  }
  // 戴上徽章之後的整張盤：從這套原本的盤拿掉、換上，新棋子接手被換掉那隻的位置
  function embUnits(c, t, row) {
    const [lv, o, i, w, fill] = row, K = (x) => EMBB.K[x], base = c.boards?.["lv" + lv]?.units; if (!base) return null;
    const out = o.map(K), gone = base.filter((u) => out.includes(u.key) && u.pos), near = (k) => (CH[k]?.range ?? 1) <= 2;
    const own = row[8] === "o" && (EMBOWN[t] || []).find((x) => x.id === c.id && x.lv === lv);
    let us = base.filter((u) => u.key ? !out.includes(u.key) : !!u.plant).map((u) => ({ ...u, items: [...(u.items || [])], pos: u.pos ? [...u.pos] : null }));
    for (const k of i.map(K)) { const g = gone.findIndex((u) => near(u.key) === near(k)); us.push({ key: k, star: CH[k]?.cost >= 4 ? 1 : 2, items: [], neu: true, pos: g < 0 ? null : [...gone.splice(g, 1)[0].pos] }); }
    for (const k of fill) { const u = us.find((x) => x.key === K(k)); if (u) u.items = [...EMBB.B[k]]; }
    const wu = us.find((u) => u.key === K(w)); if (wu) { wu.items = [...wu.items.slice(0, 2), t + "Emblem"]; wu.neuI = true; }
    if (own) for (const [k, a, b] of own.units) { const u = us.find((x) => x.key === k); if (u) u.pos = [a, b]; }
    const need = plantPlan(us), left = need.map((x) => x.plant);
    us = us.filter((u) => { if (!u.plant) return true; const j = left.indexOf(u.plant); if (j < 0) return false; u.star = need.find((x) => x.plant === u.plant).star; left.splice(j, 1); return true; });
    if (own) { const at = new Set(); us = us.filter((u) => { const p = String(u.pos); if (u.plant && own.units.some((x) => x[1] + "," + x[2] === p)) return false; at.add(p); return true; }); }
    autoPlace(us, c, null);
    for (const x of need) { const j = left.indexOf(x.plant); if (j >= 0) { left.splice(j, 1); us.push({ ...x, items: [], pos: null }); } }
    return autoPlace(us, c, null);
  }
  function embBoard(c, t, lv) {
    const rows = EMBB.D?.[c.id]?.[t]; if (!rows) return null;
    const row = rows.find((r) => r[0] === lv) || rows[0], [L, o, i, w, , , n, chg, v] = row, us = embUnits(c, t, row); if (!us) return null;
    const K = (x) => EMBB.K[x], on = (x) => new Map(traitsOf(x).filter((y) => y.on).map((y) => [y.k, (TR[y.k]?.breakpoints || []).filter((b) => b <= y.n).pop()]));
    const a = on(c.boards["lv" + L].units), b = on(us), up = [...b].filter(([k, x]) => k !== t && x > (a.get(k) || 0)).map(([k, x]) => ({ k, n: x })), down = [...a].filter(([k, x]) => k !== t && (b.get(k) || 0) < x).map(([k, x]) => ({ k, n: x }));
    const ev = v === "o" ? "這是巧克力自己的換法，還沒有高手對局，先當試驗。" : v === "b" ? `高手這樣戴 ${n} 場，名次反而多 ${chg.toFixed(2)}，裝備格留給成裝比較好。`
      : v === "g" ? `高手有這樣玩：${n} 場，${Math.abs(chg) <= .1 ? "名次跟沒戴差不多" : chg < 0 ? `名次好 ${(-chg).toFixed(2)}` : `名次差 ${chg.toFixed(2)}`}（跟同一套、同等級比）。`
      : (n >= 5 ? `照羈絆算的，高手類似的盤只有 ${n} 場，還看不出好壞。` : "照羈絆算的，高手幾乎還沒這樣玩過。") + (v === "h" ? "要拆的比較多，手上牌剛好才換。" : "");
    const fig = nwBoard({ units: us, lv: L, track: "emb-code" }, ev);
    const el = h("div", { class: "em-fig" },
      rows.length > 1 ? h("div", { class: "lvbar", role: "group", "aria-label": "看哪一等的盤面" }, rows.map((r) => h("button", { type: "button", "aria-pressed": r === row ? "true" : "false", onclick: () => { const x = embBoard(c, t, r[0]); el.replaceWith(x); x.querySelector('.lvbar [aria-pressed="true"]')?.focus({ preventScroll: true }); } }, `${r[0]} 等`))) : null,
      h("p", { class: "em-how" }, o.length ? ["拿掉", o.map((x) => embCh(K(x))), "換", i.map((x) => embCh(K(x)))] : "不用換牌，直接戴", "，徽章給", embCh(K(w))),
      up.length || down.length ? h("p", { class: "em-diff" }, up.length ? ["多開", traitBadges(up, { px: 16 })] : null, down.length ? ["少掉", traitBadges(down, { px: 16 })] : null) : null, fig);
    return el;
  }
  function embOwn(o) {
    const c = compById(o.id); if (!c) return null;
    const t = "Slayer", keys = o.units.map((u) => u[0]), n = {};
    keys.forEach((k) => (CH[k]?.traits || []).forEach((x) => { n[x] = (n[x] || 0) + 1; })); n[t] = (n[t] || 0) + 1;
    const on = Object.entries(n).map(([k, v]) => ({ k, n: (TR[k]?.breakpoints || []).filter((b) => b <= v).pop() })).filter((x) => x.n);
    return h("div", { class: "em-own" }, h("h3", null, `巧克力的換法：${c.name} ${o.lv} 等`),
      h("p", { class: "em-how" }, "拿掉", o.out.map(embCh), "換", o.in.map(embCh), "，徽章給", embCh(o.who)),
      h("div", { class: "em-bd" }, o.units.map(([k]) => h("span", { class: "em-bu" + (o.in.includes(k) ? " new" : "") }, icon("champion", k, ""), k === o.who ? h("span", { class: "em-on" }, icon("item", t + "Emblem", "xs")) : null, h("small", null, champName(k))))),
      h("div", null, traitBadges(on, { px: 18 })), o.why.split("\n").map((x) => h("p", null, x)),
      smCodeRow(o.units.map(([k, a, b]) => ({ key: k, pos: [a, b], star: 2, items: [] })), null));
  }
  function embPick(cur, slim) {
    return h("div", { class: "em-pick" + (slim ? " slim" : ""), role: "group", "aria-label": "選你拿到的徽章" }, (D.gamedata.emblems || []).map((e) => h("a", { class: "em-e", href: "#emblem-" + e.trait, "aria-current": e.trait === cur ? "true" : null, title: slim ? embName(e.trait) : null, "aria-label": slim ? embName(e.trait) : null }, icon("item", e.key, "sm"), slim ? null : traitName(e.trait))));
  }
  const embReq = (t) => D.comps.filter((c) => !c.hidden && c.status === "ready" && c.tier && (c.required || []).some((r) => r.key === t + "Emblem")).sort((a, b) => TORD(a) - TORD(b));
  function embView() { let v = $("#emblemv"); if (!v) { v = h("article", { id: "emblemv", class: "detail block em", hidden: true }); $("#detail").after(v); } return v; }
  function renderEmblem(hsh) {
    const v = embView(), t = (D.gamedata.emblems || []).find((e) => e.trait === hsh.slice(7))?.trait || null; navCur("#emblem");
    const back = h("p", null, h("a", { class: "btn ghost", href: "#tierlist" }, "← 回 T 度表"));
    const src = h("p", { class: "xs muted" }, "場數是 19.2 高手對局（12/16～12/21），名次是跟同一套、同等級、沒戴徽章的比，負的比較好。場上有斯米奇的不算，因為徽章可能是他掉的。");
    if (!t) {
      v.replaceChildren(back, h("h2", null, "拿到轉職玩什麼"), h("p", null, "點你手上的徽章，看哪幾套戴得上、要換誰、給誰戴。"), embPick(null),
        h("h3", null, "一眼看完"), h("ul", { class: "em-all" }, (D.gamedata.emblems || []).map((e) => { const own = embReq(e.trait), L = (EMB19[e.trait] || []).filter((r) => ["own", "wear", "swap"].includes(r.k) && compById(r.id) && !own.some((c) => c.id.startsWith(r.id + "__"))).slice(0, Math.max(0, 4 - own.length)).map((r) => compById(r.id));
          return h("li", null, h("a", { class: "em-an", href: "#emblem-" + e.trait }, icon("item", e.key, "sm"), h("b", null, embName(e.trait))), h("span", { class: "em-as" }, [...own, ...L].slice(0, 4).map((c) => h("a", { href: "#" + slug(c.id) }, icon("champion", compIcon(c), "xs"), c.name)), own.length + L.length ? null : h("span", { class: "muted small" }, "目前沒有特別適合的"))); })), src);
      return;
    }
    const bp = TR[t]?.breakpoints || [], us = D.gamedata.champions.filter((c) => (c.traits || []).includes(t)).sort((a, b) => a.cost - b.cost), lack = (bp.find((b) => b >= 2) || 2) - 1, L = (EMB19[t] || []).slice().sort((x, y) => ("SABCD".indexOf(compById(x.id)?.tier || "D") - "SABCD".indexOf(compById(y.id)?.tier || "D")) || (x.chg || 0) - (y.chg || 0)), of = (...k) => L.filter((r) => k.includes(r.k)).map((r) => embLine(t, r)).filter(Boolean);
    const lv = (WK.d?.traits || []).find((x) => x.key === t)?.levels || [], req = embReq(t);
    const sec = (title, note, xs) => xs.length ? [h("h3", null, title), note ? h("p", { class: "small muted" }, note) : "", h("ul", { class: "em-list" }, xs)] : [];
    v.replaceChildren(back, h("h2", null, `拿到${embName(t)}玩什麼`), embPick(t),
      h("div", { class: "em-rule" }, icon("item", t + "Emblem", "lg"), h("div", null, h("p", null, bp[0] === 1 ? h("b", null, "任何陣容戴上就開 1，給前排裝備沒滿的那隻就好。下面是能開到更高階的。") : h("b", null, `場上有 ${lack} 隻${traitName(t)}，徽章再給別人戴，就開 ${lack + 1}。`)),
        h("p", { class: "em-us" }, us.map((c) => embCh(c.key))), lv.length ? h("p", { class: "small muted" }, (() => { const x = lv.find((y) => y.n >= Math.max(2, bp[0])) || lv[0]; return `${x.n} 人：${x.text}`; })()) : null)),
      ...(req.length ? [h("h3", null, "整套圍著它打"), h("ul", { class: "em-list" }, req.map((c) => h("li", { class: "em-row" }, h("a", { class: "em-c", href: "#" + slug(c.id) }, h("b", { class: "tl t-" + c.tier }, c.tier), icon("champion", compIcon(c), "sm"), h("b", null, c.name)), h("div", { class: "em-how" }, `主圖 ${mainLevel(c)} 等`), h("div", { class: "em-who" }), h("div", { class: "em-n" }, c.stats?.avg ? h("small", null, `均名 ${c.stats.avg.toFixed(2)}`) : null)))) ] : []),
      ...sec("你原本那套也戴得上", "先看你手上的牌是哪一套，照著換就好，不用為了徽章整套重來。", of("wear", "swap", "real")),
      ...(EMBOWN[t] || []).map(embOwn).filter(Boolean),
      ...sec("先留著，後面才開", null, of("late")),
      ...sec("照羈絆算得出來的盤，高手對局還很少", "主C、主坦、主要羈絆都沒動，換的是副的。要拆太多的沒列。", of("calc")),
      ...sec("戴了反而比較差", "這幾套把裝備格留給成裝比較好。", of("bad")),
      L.length || req.length ? "" : h("p", null, "這個徽章目前沒有特別適合的陣容，照手上的牌玩就好。"), src);
    if (!WK.d) loadWiki().then(() => { if (location.hash.slice(1) === hsh) renderEmblem(hsh); }).catch(() => {});
  }
  // 陣容頁：拿到每個徽章的時候，整張盤長怎樣。點徽章就換一張
  function embBox(c) {
    const E = EMBB.D?.[c.id]; if (!E) return null;
    const ord = "ogchb", all = (D.gamedata.emblems || []).filter((e) => E[e.trait]).map((e) => ({ t: e.trait, key: e.key, v: E[e.trait][0][8], chg: E[e.trait][0][7] || 0 })).sort((a, b) => ord.indexOf(a.v) - ord.indexOf(b.v) || a.chg - b.chg);
    if (!all.length) return null;
    const slot = h("div", { class: "em-slot" }), btns = [];
    const pick = (t, user) => { btns.forEach(([k, b]) => b.setAttribute("aria-pressed", k === t ? "true" : "false")); slot.replaceChildren(h("h4", null, embName(t)), embBoard(c, t) || ""); if (user) track("emb-board", t + "@" + c.id); };
    const grp = (title, vs) => { const xs = all.filter((x) => vs.includes(x.v)); return xs.length ? h("div", { class: "em-grp" }, h("b", null, title), h("div", { class: "em-pick", role: "group", "aria-label": title }, xs.map((x) => { const b = h("button", { type: "button", class: "em-e", "aria-pressed": "false", onclick: () => pick(x.t, true) }, icon("item", x.key, "sm"), embName(x.t)); btns.push([x.t, b]); return b; }))) : null; };
    const none = (D.gamedata.emblems || []).filter((e) => !E[e.trait]);
    const el = h("div", { class: "stack em-box" }, h("p", { class: "small muted" }, "點你拿到的徽章，看整張盤變怎樣。主C、主坦、主要羈絆不動，只換副的。"),
      grp("巧克力的換法", "o"), grp("高手有這樣玩", "g"), grp("照羈絆算的，也可以試", "c"), grp("要拆很多或換了沒賺，不太建議", "h"), grp("戴了比較差", "b"),
      none.length ? h("p", { class: "small muted" }, `戴了也不會多開，或已經有自己的轉職陣容頁：${none.map((e) => embName(e.trait)).join("、")}`) : null, slot);
    pick(all[0].t);
    return el;
  }
  function artsBox(c) {
    const rows = c?.arts19; if (!rows?.length) return null;
    return h("div", { class: "stack" },
      h("p", { class: "xs muted" }, "這套的核心棋子在場時，每個神器給最適合的那隻拿的成績（MetaTFT 探索功能 19.1、近 3 天、翡翠以上）。越上面越值得拿；名次變動負的＝拿了比較好。"),
      h("ol", { class: "art-rank" }, rows.map(([k, hk, n, t, chg, , like]) => h("li", { class: "art-row" },
        h("span", { class: "bc-ico art-ico" }, icon("item", k, "sm"), CH[hk] ? h("span", { class: "bc-hero" }, icon("champion", hk, "sm")) : null),
        h("span", { class: "art-nm" }, h("b", null, itemName(k)), h("span", { class: "xs muted" }, `給${champName(hk)}・${n} 場${like ? "・類似陣容" : ""}`)),
        h("span", { class: "art-meta" }, h("span", { class: "bc-tier t-" + t }, t), h("span", { class: "brchg " + chgCls(chg) }, `名次 ${fmtChg(chg)}`))))),
      likeNote(c, "artsFromLike", "神器"));
  }
  function renderArts() {
    const sec = $("#arts"); if (!sec) return;
    const A = D.artifacts19; sec.hidden = !A?.rows?.length; if (sec.hidden) return;
    const body = $("#arts-body"); body.textContent = "";
    let q = "";
    const cname = (id) => D.comps.find((x) => x.id === id)?.name || id;
    const list = h("ol", { class: "art-list" });
    const row = (r, i) => h("li", { class: "art-card" },
      h("div", { class: "art-head" }, h("b", { class: "art-no" }, i + 1), icon("item", r.key, "sm"), h("b", { class: "art-nm1" }, itemName(r.key))),
      h("div", { class: "art-uses" }, r.uses.slice(0, 3).map((u) => h("a", { class: "art-use", href: "#" + slug(u.c), title: `${champName(u.h)}拿：${u.n} 場、評價 ${u.t}、名次 ${fmtChg(u.chg)}` },
        icon("champion", u.h, "xs"), h("span", { class: "art-cn" }, h("b", null, champName(u.h)), h("span", null, cname(u.c))),
        h("span", { class: "bc-tier t-" + u.t }, u.t), h("span", { class: "brchg " + chgCls(u.chg) }, fmtChg(u.chg))))));
    const draw = () => {
      list.textContent = "";
      A.rows.forEach((r, i) => { if (!q || itemName(r.key).includes(q) || r.uses.some((u) => champName(u.h).includes(q) || cname(u.c).includes(q))) list.append(row(r, i)); });
      if (!list.children.length) list.append(h("li", { class: "empty small" }, "找不到。"));
    };
    body.append(h("p", { class: "small muted" }, "選神器時直接看：越上面越強，右邊是拿這個神器成績最好的棋子和陣容（點了進陣容頁）。名次變動負的＝拿了比較好；評價 S／A 最值得拿。"),
      h("input", { class: "search", type: "search", placeholder: "打神器、棋子或陣容名字找", "aria-label": "搜尋神器", oninput: (e) => { q = e.target.value.trim(); draw(); } }), list,
      A.thin?.length ? h("p", { class: "xs muted" }, "場數還不夠，先不排：", A.thin.map(itemName).join("、"), "。") : null,
      h("p", { class: "xs muted" }, "資料：", A.label, "；每個神器在同一套陣容只算最好的那隻。"));
    draw();
  }
  /* 光裝排行（站主 2026-12-15「有光裝特別強的也要在陣容飆出來，然後跟神器一樣要有光裝排行，每個陣容都要有」）
     c.rads19＝[[光裝, 棋子, 場數, 評價, 名次變動, 頻率, 特別強, 不限陣容]]；c.radHot19＝特別強的那幾個；c.radsFrom＝借用主陣容的資料；
     D.radiants19＝{label, rows:[{key, rank, hot, uses:[{c, h, t, chg, n, hot}]}], thin}（MetaTFT 探索功能各陣容範圍重查） */
  /* 站主 2026-12-17「數據太少就用類似的陣容找光裝跟神器」：
     這套自己的神器／光裝（不算「不限陣容」的）不到 6 筆，或這套不到 20 場 → 找棋子最像的陣容（同主C 加分），
     這套自己有的照留，沒有的用那套補上（只補給這套盤上有的棋子；補完不到 4 筆才放全部）。補的那筆最後一欄記來源陣容 id。 */
  function borrowThinArtsRads() {
    const cs = (D.comps || []).filter((c) => c.status !== "hidden");
    const SET = new Map(), setOf = (c) => { let S = SET.get(c); if (!S) { S = new Set([...(c.units || []), ...(c.core || [])]);
      for (const bd of Object.values(c.boards || {})) for (const u of bd?.units || []) if (u?.key) S.add(u.key); SET.set(c, S); } return S; };
    // 夠像才借：同主C 且棋子重疊 ≥ 15%，或不同主C 但重疊 ≥ 35%
    const sim = (a, b) => { const A = setOf(a), B = setOf(b); let n = 0; for (const x of A) if (B.has(x)) n++;
      const j = n / ((A.size + B.size - n) || 1), same = !!a.carrier && a.carrier === b.carrier;
      return same ? (j >= 0.15 ? 1 + j : 0) : (j >= 0.35 ? j : 0); };
    const kinds = [{ f: "arts19", from: "artsFrom", w: 6, good: (r) => true }, { f: "rads19", from: "radsFrom", w: 8, good: (r) => !r[7] }];
    const plan = [];
    for (const c of cs) for (const K of kinds) {
      const mine = (c[K.f] || []).filter(K.good), games = c.statsMeta?.games || c.pbe?.n || 0;
      if (mine.length >= 6 && games >= 20) continue;
      let best = null, bs = 0;
      for (const d of cs) { if (d === c || d.id === c.itemsFrom) continue; const dr = (d[K.f] || []).filter(K.good); if (dr.length < 10 || (d.statsMeta?.games || 0) < 100) continue;
        const v = sim(c, d); if (v > bs) { bs = v; best = d; } }
      if (best) plan.push([c, K, mine, best]);
    }
    for (const [c, K, mine, d] of plan) {  // 先決定全部再寫入，借來的不會再被借
      const have = new Set(mine.map((r) => r[0])), U = setOf(c);
      const pool = (d[K.f] || []).filter(K.good).filter((r) => !have.has(r[0]));
      let add = pool.filter((r) => U.has(r[1])); if (mine.length + add.length < 4) add = pool;
      if (!add.length) continue;
      const tag = (r) => { const x = r.slice(); while (x.length < K.w) x.push(0); x[K.w] = d.id; return x; };
      c[K.f] = [...mine, ...add.map(tag)].sort((x, y) => (x[4] ?? 0) - (y[4] ?? 0)).slice(0, 15);
      c[K.from + "Like"] = d.id;
      if (K.f === "rads19") c.radHot19 = c.rads19.filter((r) => r[6] && !r[8]);
    }
  }
  const likeNote = (c, key, what) => c?.[key] ? h("p", { class: "xs muted" }, `這套${what}的場數不夠，標「類似陣容」的是用〈${nameOf(c[key])}〉（棋子最像的那套）的資料補的。`) : null;
  const radNm = (k) => itemName(k).replace(/^聖光/, "");
  function radsBox(c) {
    const rows = c?.rads19; if (!rows?.length) return h("p", { class: "small muted" }, "這套核心棋子在場的對局裡，拿到光裝的場數還不夠，先不排。");
    const R = D.radiants19;
    return h("div", { class: "stack" },
      h("p", { class: "xs muted" }, "這套的核心棋子在場時，每個光裝給最適合的那隻拿的成績。越上面越值得拿；名次變動負的＝拿了比較好；標「特別強」的看到就拿。",
        c.radsFrom && c.radsFrom !== c.id ? `跟〈${nameOf(c.radsFrom)}〉同一批資料。` : ""),
      h("ol", { class: "art-rank" }, rows.map(([k, hk, n, t, chg, , hot, pooled, like]) => h("li", { class: "art-row" + (hot ? " rad-hot" : "") },
        h("span", { class: "bc-ico art-ico" }, icon("item", k, "sm"), CH[hk] ? h("span", { class: "bc-hero" }, icon("champion", hk, "sm")) : null),
        h("span", { class: "art-nm" }, h("b", null, itemName(k)), h("span", { class: "xs muted" }, `給${champName(hk)}・${n} 場${like ? "・類似陣容" : pooled ? "・不限陣容" : ""}`)),
        h("span", { class: "art-meta" }, hot ? h("span", { class: "rad-tag" }, "特別強") : null, h("span", { class: "bc-tier t-" + t }, t), h("span", { class: "brchg " + chgCls(chg) }, `名次 ${fmtChg(chg)}`))))),
      likeNote(c, "radsFromLike", "光裝"),
      rows.some((r) => r[7] && !r[8]) ? h("p", { class: "xs muted" }, "標「不限陣容」的：這套範圍裡那隻棋子的場數太少，改用那隻棋子所有對局的數據。") : null,
      R?.label ? h("p", { class: "xs muted" }, "資料：", R.label, "。") : null);
  }
  // 陣容頁最上面：光裝特別強就直接標出來（不用往下找）
  function radHotBanner(c) {
    const rows = c?.radHot19; if (!rows?.length) return null;
    return h("div", { class: "rad-hot-banner" }, h("b", { class: "rad-hot-h" }, "光裝特別強"),
      h("div", { class: "rad-hot-list" }, rows.map(([k, hk, n, t, chg]) => h("span", { class: "rad-hot-it", title: `${champName(hk)}拿${itemName(k)}：${n} 場、評價 ${t}、名次 ${fmtChg(chg)}` },
        icon("item", k, "sm"), CH[hk] ? icon("champion", hk, "xs") : null,
        h("span", null, h("b", null, `${champName(hk)}拿${radNm(k)}`), " ", h("span", { class: "bc-tier t-" + t }, t), " ", h("span", { class: "brchg " + chgCls(chg) }, `名次 ${fmtChg(chg)}`))))),
      h("a", { class: "xs", href: "#", onclick: (e) => { e.preventDefault(); [...document.querySelectorAll(".tocb")].find((b) => b.textContent.includes("光裝"))?.click(); } }, "看這套完整光裝排行 →"));
  }
  function renderRads() {
    const sec = $("#rads"); if (!sec) return;
    const A = D.radiants19; sec.hidden = !A?.rows?.length; if (sec.hidden) return;
    const body = $("#rads-body"); body.textContent = "";
    let q = "";
    const cname = (id) => D.comps.find((x) => x.id === id)?.name || id;
    const list = h("ol", { class: "art-list" });
    const row = (r, i) => h("li", { class: "art-card" + (r.hot ? " rad-hot" : "") },
      h("div", { class: "art-head" }, h("b", { class: "art-no" }, i + 1), icon("item", r.key, "sm"), h("span", { class: "rad-nm" }, h("b", { class: "art-nm1" }, radNm(r.key)), r.hot ? h("span", { class: "rad-tag" }, "特別強") : null)),
      h("div", { class: "art-uses" }, r.uses.slice(0, 3).map((u) => h("a", { class: "art-use" + (u.hot ? " rad-hot" : ""), href: "#" + slug(u.c), title: `${champName(u.h)}拿：${u.n} 場、評價 ${u.t}、名次 ${fmtChg(u.chg)}` },
        icon("champion", u.h, "xs"), h("span", { class: "art-cn" }, h("b", null, champName(u.h)), h("span", null, cname(u.c))),
        h("span", { class: "bc-tier t-" + u.t }, u.t), h("span", { class: "brchg " + chgCls(u.chg) }, fmtChg(u.chg))))));
    const draw = () => {
      list.textContent = "";
      A.rows.forEach((r, i) => { if (!q || itemName(r.key).includes(q) || r.uses.some((u) => champName(u.h).includes(q) || cname(u.c).includes(q))) list.append(row(r, i)); });
      if (!list.children.length) list.append(h("li", { class: "empty small" }, "找不到。"));
    };
    body.append(h("p", { class: "small muted" }, "拿到光裝時直接看：越上面越強，右邊是拿這個光裝成績最好的棋子和陣容（點了進陣容頁）。標「特別強」的＝評價 S（或 A 且名次進步半名以上），看到就拿。"),
      h("input", { class: "search", type: "search", placeholder: "打光裝、棋子或陣容名字找", "aria-label": "搜尋光裝", oninput: (e) => { q = e.target.value.trim(); draw(); } }), list,
      A.thin?.length ? h("p", { class: "xs muted" }, "場數還不夠，先不排：", A.thin.map(itemName).join("、"), "。") : null,
      h("p", { class: "xs muted" }, "資料：", A.label, "；每個光裝在同一套陣容只算最好的那隻。"));
    draw();
  }
  function bonusBox(c) {
    if (!c.bonus?.length) return null;
    const pane = h("div", { class: "bonus-pane" });
    let open = null;
    const show = (b, card) => {
      pane.textContent = "";
      grid.querySelectorAll(".bcard").forEach((x) => x.setAttribute("aria-expanded", x === card && open !== b.branch ? "true" : "false"));
      if (open === b.branch) { open = null; return; }
      open = b.branch;
      const v = compById(b.branch);
      if (!v) return;
      const title = `${b.type === "trait" ? itemName(b.key) : b.text.split("：")[0].replace(/（[^）]*）/g, "")}的版面`;  // type "unit"（S19 古風李星）也走 text
      const more = h("a", { class: "bp-more", href: "#" + slug(v.id) }, "完整頁面（升等放什麼）→");
      // 站主 2026-11-10：「你這個版面也要讓我可以調阿」→ 站主模式打開加分的版面＝直接是棋盤編輯器（人口、站位、星級、裝備，存到這個轉職自己的棋盤）
      if (O.on) { pane.append(h("div", { class: "bp-head" }, h("b", null, title), more), boardEditor(v)); return; }
      // 站主 2026-11-10：「訪客不要是789，頁面就跟一般下面的一樣就行」→ 不放人口切換；跟一般詳細頁的棋盤一樣：主圖＋旁邊「升等要補／可以替換」
      const M = mainLevel(v) || levelsOf(v).filter((lv) => boardOk(v, lv)).at(-1);
      pane.append(h("div", { class: "bp-head" }, h("b", null, title), h("span", { class: "bp-sub" }, boardTitle(v, M)), more),
        boardArea(v, M) || h("p", { class: "small muted" }, "沒有這個人口的棋盤。"));
    };
    const grid = h("div", { class: "bonus-grid" }, c.bonus.map((b) => {
      // 站主 2026-11-04：括號裡的說明多餘；「多一個特性／多一個野性」重複又不直觀 → 直接寫「野性徽章」
      const title = b.type === "trait" ? itemName(b.key) : b.text.split("：")[0].replace(/（[^）]*）/g, "");
      const kind = b.type === "trait" ? null : b.type === "artifact" ? "神器" : b.type === "radiant" ? "聖光" : b.type === "emblem" ? "轉職" : b.type === "unit" ? "拿到棋子" : "裝備";  // 站主 2026-12-11：排名提升很多的神器、聖光裝也放加分
      const card = h(b.branch ? "button" : "div", { class: "bcard" + (b.branch ? " has-board" : ""), ...(b.branch ? { type: "button", "aria-expanded": "false", onclick: () => show(b, card) } : {}) },
        h("div", { class: "bc-ico" }, b.type === "unit" ? icon("champion", b.key, "sm") : icon("item", b.key), b.hero && CH[b.hero] ? h("span", { class: "bc-hero" }, icon("champion", b.hero, "sm")) : null),
        h("div", { class: "bc-txt" },
          kind ? h("span", { class: "bc-kind" }, kind) : null,
          h("b", { class: "bc-title" }, title),
          h("span", { class: "bc-meta" }, b.tier ? h("span", { class: "bc-tier t-" + b.tier }, b.tier) : null,
            h("span", { class: "brchg " + (b.chg < -0.05 ? "good" : b.chg > 0.05 ? "bad" : "") }, `名次 ${fmtChg(b.chg)}`),
            b.share != null ? h("span", null, `頻率 ${pct(b.share)}`) : null),
          b.branch ? h("span", { class: "bc-open" }, "看版面 ▾") : null));
      return card;
    }));
    return h("div", { class: "stack" }, grid, pane);
  }
  /* 推薦增幅（站主 2026-11-04：「你明明就能看影片，另一個工作已經有數據了抓進去」）：
     MetaTFT 影片庫的實況錄影逐場辨識增幅，不是別人的評價。名次變動用全站同一套寫法（負的＝比較好）。 */
  const RAR = { "銀": "r-s", "金": "r-g", "稜鏡": "r-p" };
  // S19（2026-12-04）：增幅圖示是精靈圖（icons/s19/items.webp，sp＝第幾格），S18 照舊用 icons/ 的單張圖
  function augSpIco(i, sp, S, rar) {
    return h("span", { class: "aug-sp", "aria-hidden": "true", style: `display:inline-block;flex:none;width:${S}px;height:${S}px;border-radius:5px;` + augBg(i, sp, S, RAR_N[rar]) });
  }
  function augBox(c) {
    const a = c.augPicks, M = D.augPicksMeta || {};
    const agImg = (x, S) => (x.icon ? h("img", { src: "icons/" + x.icon, alt: "", loading: "lazy", onerror: (e) => e.target.remove() }) : x.sp != null && M.sprite ? augSpIco(x.sp, M.sprite, S, x.rarity) : null);
    if (!a || !(a.rows?.length || a.thin)) return null;
    const src = h("p", { class: "xs muted" }, S19 ? `資料來源：${M.patch || ""} 高手實況錄影（MetaTFT 影片庫對到的正式服單場＋站主自己的直播），逐場抓畫面辨識當場選的增幅，共 ${M.games || "—"} 場（其中高手 ${M.proGames || "—"} 場）。${M.rankNote ? M.rankNote + "。" : ""}`
      : `資料來源：MetaTFT 影片庫 ${M.patch || ""} 期間的高手實況錄影，逐場抓畫面辨識當場選的增幅，共 ${M.games || "—"} 場（其中高手 ${M.proGames || "—"} 場${M.games186 ? `；18.6 有 ${M.games186} 場` : ""}）。`,
      "名次變動＝選了這個增幅的場次，平均名次比這套的平均好多少（高手場次和其他場次各佔一半；場數少的往平均拉回）。多數增幅只有 2～6 場，當參考就好。");
    const from = a.from ? h("p", { class: "small muted" }, `這個分支沒有單獨的資料，下面是主陣容〈${a.from}〉的。`) : null;
    if (!a.rows?.length) {
      const t = a.thin;
      return h("div", { class: "augbox stack" }, from,
        h("p", { class: "small" }, `影片庫裡這套只有 ${t.games} 場（高手 ${t.pro} 場），樣本太少，不列推薦表。`,
          t.best.length ? "目前看起來比較好的：" + t.best.map((b) => `${b.name}（名次 ${fmtChg(-b.score)}，${b.games} 場）`).join("、") + "。" : ""), src);
    }
    // 站主 2026-11-07：「增幅推薦那邊有點太難看懂，詳細的可以作為補充，先做類似這樣讓人一眼就能看懂的推薦」
    // → 上面一排增幅圖（框色＝稀有度、右上角＋幾名、下面場數），下面一行「陷阱」；分階段的詳細表收進折疊
    // 站主 2026-11-08：「增幅可以推薦多一點推12個，表現較差這幾個字改成：陷阱，內容可以多放一點放6個」
    const sgn = (v) => (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(2);
    const tile = (x, bad) => h("div", { class: "ag-tile " + (RAR[x.rarity] || "") + (bad ? " bad" : ""), title: `${x.name}（${x.rarity}，常在 ${x.stage || "—"} 選）：${x.games} 場、高手 ${x.pro} 場，平均第 ${x.avg != null ? x.avg.toFixed(2) : "—"} 名` },
      h("span", { class: "ag-ico" }, agImg(x, 46),
        bad ? null : h("b", { class: "ag-d" }, sgn(x.score))),
      h("span", { class: "ag-nm" }, x.name),
      h("span", { class: "ag-n" }, bad ? [h("b", null, sgn(x.score)), `・${x.games} 場・平均第 ${x.avg.toFixed(1)} 名`] : `${x.games} 場・高手 ${x.pro}`));
    const hd = a.head;
    const quick = h("div", { class: "agq" },
      hd ? h("p", { class: "ag-head small muted" }, `${hd.games} 場｜高手 ${hd.pro} 場｜平均第 ${hd.avg.toFixed(2)} 名｜前四率 ${Math.round(hd.top4 * 100)}%`) : null,
      h("div", { class: "ag-tiles" }, a.rows.slice(0, 12).map((x) => tile(x))),
      a.bad?.length ? h("div", { class: "ag-bad" }, h("b", { class: "ag-badh" }, "陷阱（≥3 場）"), h("div", { class: "ag-tiles" }, a.bad.slice(0, 6).map((x) => tile(x, true)))) : null,
      h("p", { class: "xs muted", style: "margin:0" }, "＋幾＝選了這個增幅的場次，平均名次比這套平均好幾名；框的顏色是稀有度（銀、金、稜鏡）。"));
    // 站主 2026-11-04：「你要做的是要在每個增幅裡面推薦拿甚麼」→ 2-1、3-2、4-2 每一次選增幅，依出現的稀有度各推薦拿什麼
    // 站主 2026-11-07：「銀色應該是在左邊，從左到右是從小到大不是從大到小」
    const TIERS = [["銀", "r-s"], ["金", "r-g"], ["稜鏡", "r-p"]];
    const chip = (x) => h("span", { class: "as-pick", title: `${x.name}：${x.games} 場（高手 ${x.pro} 場），平均第 ${x.avg.toFixed(1)} 名` },
      agImg(x, 26),
      h("span", { class: "as-nm" }, x.name), h("span", { class: "brchg good" }, `名次 ${fmtChg(-x.score)}`), h("span", { class: "xs muted" }, `${x.games} 場`));
    const grid = a.stages ? h("div", { class: "augstage" }, ["2-1", "3-2", "4-2"].map((st) => h("div", { class: "as-row" },
      h("div", { class: "as-st" }, h("b", null, st), h("span", { class: "xs" }, "選增幅")),
      h("div", { class: "as-cells" }, TIERS.map(([t, cls]) => h("div", { class: "as-cell " + cls + ((a.stages[st] || {})[t]?.length ? "" : " empty") },
        h("span", { class: "as-tier" }, `出${t}色時`),
        (a.stages[st] || {})[t]?.length ? h("div", { class: "as-picks" }, a.stages[st][t].map(chip)) : h("span", { class: "xs muted" }, "資料不夠，沒有推薦"))))))) : null;
    return h("div", { class: "augbox stack" }, from, quick,
      grid ? h("details", { class: "augfold" }, h("summary", null, "詳細：每次選增幅（2-1／3-2／4-2）出銀、金、稜鏡時各拿什麼"), grid,
        h("p", { class: "xs muted", style: "margin:.5rem 0 0" }, "每格是那個階段、那種稀有度裡，選了之後平均名次比這套平均好的增幅（最多 3 個，好的排前面）。")) : null,
      h("details", { class: "augfold" }, h("summary", null, `詳細：評分最高的 ${a.rows.length} 個（數字表）`), h("div", { class: "tablewrap" }, h("table", { class: "t aug-t" },
        h("tr", null, h("th", null, "增幅"), h("th", null, "名次變動"), h("th", null, "平均名次"), h("th", null, "場次（高手）"), h("th", null, "常見選點")),
        a.rows.map((r) => h("tr", null,
          h("td", null, h("span", { class: "aug " + (RAR[r.rarity] || ""), title: `${r.name}（${r.rarity}）` },
            agImg(r, 28), h("span", null, r.name))),
          h("td", null, h("span", { class: "brchg " + (r.score > 0.05 ? "good" : r.score < -0.05 ? "bad" : "") }, fmtChg(-r.score))),
          h("td", null, r.avg != null ? r.avg.toFixed(1) : "—"), h("td", null, `${r.games}（${r.pro}）`), h("td", null, r.stage || "—")))))), src);
  }
  // 站主 2026-11-04：「影片優先於時間軸」→ 實戰對局最上面先放高手影片，再放 MetaTFT 單場（有重播、有時間軸的在前）
  /* 實況影片（站主 2026-11-04：「把影片找出來然後在這邊附上能找到的每一場的連結」）：MetaTFT 影片庫逐場，data/vods.json */
  let VODS_P = null;
  const loadVods = () => (VODS_P ||= fetch(dataUrl("vods.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  const RAR_V = { "銀": "r-s", "金": "r-g", "稜鏡": "r-p" };
  function vodBox(c, d) {
    const xs = [...(d?.vods?.[c.vodKey || c.id] || [])].sort((a, b) => /巧克力/.test(b.s) - /巧克力/.test(a.s));  // 站主 2026-12-24「我的影片優先」
    if (!xs.length) return null;
    const row = (g) => h("a", { class: "vod", href: g.v, target: "_blank", rel: "noopener", onclick: () => track("vod", c.id) },
      h("span", { class: "plc p" + Math.min(g.p, 5) }, `第 ${g.p} 名`),
      h("span", { class: "vod-who" }, h("b", null, g.s), h("span", { class: "xs muted" }, `${g.t.slice(5, 10).replace("-", "/")}`)),
      h("span", { class: "vod-go" }, "▶ 看這場"),
      h("span", { class: "vod-augs" }, g.a.length ? g.a.map(([n, st, r, ic, sp]) => h("span", { class: "vod-aug " + (RAR_V[r] || ""), title: `${st} 選的增幅：${n}` },
        h("span", { class: "st" }, st), ic ? h("img", { src: "icons/" + ic, alt: "", loading: "lazy", onerror: (e) => e.target.remove() }) : sp != null && d.sprite ? augSpIco(sp, d.sprite, 20, r) : null, n)) : h("span", { class: "muted" }, "增幅沒有辨識到")));
    const first = xs.slice(0, 8), rest = xs.slice(8);
    return h("div", { class: "vodbox stack" },
      c.vodFrom ? h("p", { class: "small muted" }, `這個分支沒有單獨分出來，下面是主陣容〈${c.vodFrom}〉的對局。`) : null,
      h("p", { class: "small" }, S19 ? `高手的實況錄影（${d.patch || ""} 正式服，MetaTFT 影片庫對到的單場），共 ${xs.length} 場（只放打進前四的）；最近的排前面。點一場會跳到錄影裡那一場開始的地方。增幅前面的 2-1、3-2、4-2 是第幾階段選的（逐場抓畫面辨識）。`
        : `高手的實況錄影（MetaTFT 影片庫 ${d.patch || ""}），共 ${xs.length} 場（只放打進前四的）；最近的排前面。點一場會跳到 Twitch 那一場開始的地方。增幅前面的 2-1、3-2、4-2 是第幾階段選的（逐場抓畫面辨識）。`),
      h("div", { class: "vods" }, first.map(row)),
      rest.length ? h("details", { class: "vodmore" }, h("summary", null, `顯示其他 ${rest.length} 場`), h("div", { class: "vods" }, rest.map(row))) : null);
  }
  /* 冠軍選手的 YouTube 影片（站主 2026-11-04 22:01：「youtube影片也可以放」）：放在高手實況下面，最近的排前面 */
  function videoBox(c) {
    const vs = c.videos || [];
    if (!vs.length) return null;
    return h("div", { class: "vidbox" }, h("div", { class: "vids" }, vs.map((x) => h("a", { class: "vid" + (x.champion ? " champ" : ""), href: x.url, target: "_blank", rel: "noopener", onclick: () => track("video", c.id) },
      h("span", { class: "vid-play", "aria-hidden": "true" }, "▶"),
      h("span", { class: "vid-body" },
        h("span", { class: "vid-who" }, h("b", null, x.channel || x.player), x.achievement ? h("span", { class: "vid-badge" }, x.achievement) : null,
          h("span", { class: "xs muted" }, [x.uploaded ? x.uploaded.slice(5).replace("-", "/") : null, x.patch ? x.patch + " 版" : null].filter(Boolean).join("｜"))),
        h("span", { class: "vid-title" }, x.title || ""), x.note ? h("span", { class: "xs muted" }, x.note) : null)))),
      h("p", { class: "xs muted", style: "margin:6px 0 0" }, "版本比較舊的影片，數值可能已經改過，看思路就好。"));
  }
  // 站主 2026-11-04：先放別人的實況（每一場的連結），再放冠軍選手的 YouTube 影片
  function casesBox(c) {
    const box = h("div", { class: "stack" }, h("p", { class: "small muted" }, "載入中…"));
    Promise.all([c.vodCount ? loadVods() : null]).then(([vd]) => {
      box.textContent = "";
      const vb = vodBox(c, vd), yb = videoBox(c);
      if (vb) box.append(h("p", { class: "case-h" }, `高手實況 ${c.vodCount} 場（每一場的連結）`), vb);
      if (yb) box.append(h("p", { class: "case-h" }, `冠軍選手的 YouTube 影片 ${c.videos.length} 支`), yb);
      if (!vb && !yb) box.append(h("p", { class: "small muted" }, "這套目前還沒找到高手實況或冠軍選手的影片。"));
    });
    return box;
  }
  // 站主 2026-11-06：「另外加一區有顯示近期有分的對戰紀錄，並且有時間軸的優先」→ 高手打進前四的單場（MetaTFT），有時間軸的在前、其他新到舊
  function matchBox(c) {
    const box = h("div", { class: "stack" }, h("p", { class: "small muted" }, "載入中…"));
    loadCases().then((d) => {
      box.textContent = "";
      // 站主 2026-11-22「你下面的戰績要可以選是哪個公式的」：有公式的陣容，對戰紀錄上面可以選公式（公式分頁預設選自己）
      const fb = c.formulaOf ? compById(c.formulaOf) : c;
      const all = d?.cases?.[fb?.id || c.id] || d?.cases?.[c.id] || [];
      const fl = (fb?.formulas || []).filter((f) => all.some((x) => x.fx === f.id));
      if (fl.length > 1) {
        let cur = c.formulaOf && fl.some((f) => f.id === c.id) ? c.id : "all";
        const list = h("div", { class: "stack" });
        const chips = h("div", { class: "chips fm-chips", role: "group", "aria-label": "對戰紀錄的公式" }, [{ id: "all", name: "全部" }, ...fl].map((f) =>
          h("button", { type: "button", class: "chip", "aria-pressed": f.id === cur ? "true" : "false", "data-fid": f.id, onclick: () => { cur = f.id; chips.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", x.dataset.fid === cur ? "true" : "false")); draw(); } },
            f.id === "all" ? "全部" : f.name, h("span", { class: "xs muted" }, ` ${f.id === "all" ? all.length : all.filter((x) => x.fx === f.id).length}`))));
        const draw = () => { list.textContent = ""; list.append(caseList(all.filter((x) => cur === "all" || x.fx === cur), d, c)); };
        box.append(chips, list); draw(); return;
      }
      box.append(caseList(all, d, c));
    });
    return box;
  }
  function caseList(xs, d, c) {
    const box = h("div", { class: "stack" });
    {
      if (!xs.length) { box.append(h("p", { class: "small muted" }, "目前沒有可以公開的對戰紀錄。")); return box; }
      const nT = xs.filter((x) => x.timeline).length, nR = xs.filter((x) => x.replay).length;
      box.append(h("p", { class: "small" }, `${d.patch ? d.patch + " " : ""}高手用這套打進前四的對局 ${xs.length} 場（${nT || nR ? `有時間軸 ${nT} 場${nR ? `、有重播 ${nR} 場` : ""}排在前面，其他照時間新到舊` : "照時間新到舊"}；同一位高手最多 2 場）。點一場到 MetaTFT，可以看那場的完整紀錄。`));
      box.append(h("div", { class: "cases" }, xs.map((x) => h("a", { class: "case", href: x.url, target: "_blank", rel: "noopener", onclick: () => track("case", c.id) },
        h("div", { class: "case-head" },
          h("span", { class: "plc p" + Math.min(x.placement, 5) }, `第 ${x.placement} 名`),
          h("b", null, x.player), x.score ? h("span", { class: "tag score", title: "那場玩家的積分" }, "分數 " + x.score) : null,
          h("span", { class: "xs muted" }, `${x.region}｜${x.level} 級｜${fmtTime(x.time)?.replace("（台灣時間）", "") || ""}`),
          x.timeline ? h("span", { class: "tag up" }, "有時間軸") : null, x.replay ? (typeof x.replay === "string" ? h("span", { class: "tag up rp-tag", role: "link", tabindex: "0", title: "看這場的實況錄影", onclick: (e) => { e.preventDefault(); e.stopPropagation(); track("case_rp", c.id); window.open(x.replay, "_blank", "noopener"); } }, "▶ 看 RP") : h("span", { class: "tag up" }, "有重播")) : null, x.champ ? h("span", { class: "tag tier" }, x.champ) : null),
        // 站主 2026-11-19：「下面戰機要有羈絆」→ 每場列出那場實際開到的羈絆（S19 用對局資料記的；S18 用棋子＋徽章算）
        (() => { const ts = (x.traits ? x.traits.map(([k, n]) => ({ k, n })) : traitsOf(x.units).filter((t) => t.on)).filter((t) => t.n > 1).slice(0, 10);   // 只有 1 隻就開的小羈絆不列，太雜
          return ts.length ? traitBadges(ts.slice().sort((a, b) => b.n - a.n), { cls: "case-tr", px: 15 }) : null; })(),
        h("div", { class: "case-units" }, x.units.map((u) => h("span", { class: "cu" }, h("span", { class: "stars" }, "★".repeat(u.star)), icon("champion", u.key, "sm"), h("span", { class: "its" }, (u.items || []).map((i) => icon("item", i, "xs"))))))))));
    }
    return box;
  }
  /* 手機：攻略頁的返回鈕跟著畫面，不用滑回最上面 */
  function floatBack(on) {
    $("#float-back")?.remove();
    if (!on) return;
    // 讀者 11/20（手機）：「每次我點進去上面T度表陣容 按返回他都會跳到最下面」→ 是從首頁點進來的就用上一頁回去，回到原本看的位置
    document.body.append(h("a", { id: "float-back", class: "float-back", href: "#comps", "aria-label": "回陣容列表",
      onclick: (e) => { if (HOME_Y != null && history.length > 1) { e.preventDefault(); history.back(); } } }, "← 返回"));
  }

  // 站主 2026-11-06：詳細頁加上均名、前四率、勝率（T 表和卡片維持下限／上限）。數字跟下限、上限同一份主資料（台服優先、美服補），場數照實列出
  function dStats(c, watch) {
    if (!watch && fewCustom(c)) return h("div", { class: "dstats" }, h("p", { class: "dst-n small muted" }, `還沒有足夠的對局（目前 ${c.statsMeta?.games || 0} 場）。`));
    // 研究中（watch）的陣容用評級樣本（全部高手場次）的數字，場數照實寫、標「樣本少」
    const s = watch ? c.watch : c.stats, m = watch ? { games: c.watch.n, players: c.watch.players, version: c.statsMeta?.version } : (c.statsMeta || {});
    if (!s || s.avg == null) return null;
    const tile = (k, label, val, hint) => h("div", { class: "dst", "data-k": k, title: hint }, h("span", { class: "dst-l" }, label), h("b", { class: "dst-v" }, val));
    return h("div", { class: "dstats" },
      h("div", { class: "dst-row" },
        tile("avg", ui("detail.avg", "均名"), s.avg.toFixed(2), "平均名次（1～8 名），越小越好"),
        tile("top4", ui("detail.top4", "前四率"), pct(s.top4), "打進前四名的比例"),
        tile("win", ui("detail.win", "勝率"), pct(s.win), "拿第一名的比例")),
      h("p", { class: "dst-n small muted" }, m.source === "metatft"
        ? `${m.version ? m.version + " " : ""}${m.sourceLabel || "MetaTFT"} ${m.games} 場${c.variantKind ? "" : "（本站高手樣本還不夠，先用這個）"}`
        : m.source === "own-rating"  // 站主 2026-11-08：站主新加的陣容，高手名單自己的場次不夠時用本站抓的對局（含同場對手）
          ? `${m.version ? m.version + " " : ""}${m.sourceLabel} ${m.games} 場${m.players ? `（${m.players} 位）` : ""}（高手名單自己的場次還不夠，先用這個）`
          : `${m.version ? m.version + " " : ""}高手實戰 ${m.games} 場${m.players ? `（${m.players} 位）` : ""}`,
        watch ? "；樣本少，還在研究，參考就好" : m.games < (m.source === "metatft" || m.source === "own-rating" ? 30 : 10) ? "；場數少，參考就好" : "", "。均名越小越好。"));
  }
  // S19 預測陣容：評級理由、來源、還沒有的資料
  function predBox(c) {
    const p = c.pred;
    return h("div", { class: "small stack" },
      p.reason ? h("p", null, h("b", null, c.pbe ? "PBE 前的預測：" : `${c.tier} 級：`), p.reason) : null,
      h("p", { class: "muted" }, Object.values(c.boards || {}).some((b) => b && b.source === "pbe") ? "PBE 前的預測來自 " : (c.itemModel || []).some((m) => m.src === "pbe") ? "棋盤來自 " : "棋盤、裝備來自 ", p.url ? h("a", { href: p.url, target: "_blank", rel: "noopener" }, p.srcName || p.src) : (p.srcName || p.src),
        `（原名「${p.srcComp}」${p.srcTier ? `，評 ${p.srcTier}` : ""}）。${Object.values(c.boards || {}).some((b) => b && b.source === "pbe") ? "棋盤和推薦裝已改成 PBE 高手實戰的樣子。" : (c.itemModel || []).some((m) => m.src === "pbe") ? "推薦裝改用 PBE 高手實際帶的。" : ""}${c.pbe ? "" : "評級是本站審查後的結果。"}`),
      h("p", { class: "muted" }, D.seasonNote?.detail || "增幅、均名、實戰對局等 PBE 開了、有對局之後再補。"));
  }
  // S19 PBE（站主 2026-11-18「抓高手的戰績，PBE只有一般場，然後做成新陣容T度表」）：高手 PBE 實況錄影辨識出的每一場
  function pbeBox(c) {
    const p = c.pbe;
    const gs = [...(p.games || [])].sort((a, b) => a.p - b.p);
    return h("div", { class: "small stack" },
      p.reason ? h("p", null, h("b", null, c.tier ? `${c.tier} 級：` : c.status === "branch" ? "加分版本：" : "研究中："), p.reason) : null,
      p.dist ? h("p", null, h("b", null, "名次分布："), p.dist.map((n, i) => `${i + 1} 名 ${n} 場`).join("・")) : null,
      gs.length && p.dist ? h("p", null, h("b", null, "高手實況錄影")) : null,
      gs.length ? ul(gs.map((g) => [h("b", null, `第 ${g.p} 名`), `　${g.s}${g.rg ? `（${g.rg}）` : ""}`, g.lv ? `・${g.lv} 等` : "",
        g.v ? ["　", h("a", { href: g.v, target: "_blank", rel: "noopener" }, "看錄影")] : null])) : null,
      h("p", { class: "muted" }, D.pbeNote || "PBE 只有一般場，名次和陣容是從高手實況錄影的結算畫面辨識的；裝備圖示太小認不出，推薦裝先沿用預測版。"));
  }
  // 站主 2026-12-01「這套是這個人教我的，幫我大大標明是他教的然後跟他致謝」：陣容頁最上面一大塊寫是誰教的、跟他道謝（手動陣容的「教我的人」，T 表卡片也有一行）
  function creditBox(c) {
    const cr = c.credit; if (!cr?.name) return null;
    return h("div", { class: "credit", role: "note" }, h("span", { class: "credit-ic", "aria-hidden": "true" }, "🙏"),
      h("div", { class: "credit-tx" }, h("p", { class: "credit-h" }, "這套是 ", h("b", null, cr.name), " 教我的"),
        h("p", { class: "credit-t" }, cr.text || `謝謝 ${cr.name} 願意教我這套！`)));
  }
  const compById = (id) => withCustomDoc(D.comps.find((x) => x.id === id)) || (O.on ? (O.custom.find((x) => x.id === id) && customToComp(O.custom.find((x) => x.id === id))) : null);
  const TIP19 = {"src":{"name":"雲頂大數據「信息差」","url":"https://www.datatft.com/tip","at":"2026-12-24"},"list":[{"n":1,"k":"fix","c":"斯米奇","t":"R&B 現在算得進斯米奇的 9 個羈絆","b":"之前有 bug，開了 R&B 也不算。現在修好，湊羈絆可以把它數進去。","u":["Smeech"]},{"n":2,"k":"learn","c":"解鎖","t":"解亞歷斯塔，鎖子甲合成的成裝也算","b":"不用另外留一件散件。已經合了有鎖子甲的裝，直接給法師或射手戴，7 等一樣解得開。","u":["Alistar"]},{"n":3,"k":"diff","c":"增幅","t":"誓言守護：保衛者之誓戴幾件就算幾次","b":"電腦版每一件都會加魔力和血量。陸服手機版以前同一隻只算一次，現在也修成一樣。","i":["ProtectorsVow"],"g":["誓言守護"]},{"n":4,"k":"fix","c":"介面","t":"對手旁邊的雙劍圖示修好了","b":"那個圖示是提醒你接下來可能遇到誰。以前快打到鏡像的時候常常不見。"},{"n":5,"k":"fix","c":"棋子","t":"洛克貼著目標放技能，傷害恢復正常","b":"以前目標就在旁邊、不用衝過去時，傳送那一下的傷害會不見。","u":["Locke"]},{"n":6,"k":"fix","c":"棋子","t":"瑟雷西的被動現在迷得到最遠的敵人","b":"以前最遠那隻常常沒被迷倒，古典樂會疊比較慢。","u":["Thresh"]},{"n":7,"k":"fix","c":"增幅","t":"特性參天的加成不會再突然消失","b":"以前打到一半加成會自己不見，換裝備時特別容易發生。","g":["特性參天 I","特性參天 II"]},{"n":8,"k":"fix","c":"增幅","t":"中堅自強：棋子離開原本位置，加成也還在","b":"以前開戰後走開一陣子，血量和增傷常常就沒了。","g":["中堅自強"]},{"n":9,"k":"fix","c":"增幅","t":"套娃鐵砧：板凳滿了也不會少拿","b":"以前板凳滿的時候撿寶珠，後面那個組件鐵砧會直接不見。","g":["套娃鐵砧","套娃鐵砧+"]},{"n":10,"k":"fix","c":"棋子","t":"打到鏡像時，對面的索娜會正常放技能了","b":"以前鏡像裡的索娜是不放技能的。","u":["Sona"]},{"n":11,"k":"learn","c":"增幅","t":"額外禮物配「每回合送棋子」的增幅很賺","b":"例如值得等待。先把板凳買滿，送的棋子放不下會變成寶珠，每開一顆都有機會再多一顆。","g":["額外禮物","額外禮物+"]},{"n":12,"k":"learn","c":"增幅","t":"拿不偵察不換陣容，巴德的號角就拔不下來","b":"平常把巴德放回板凳就能拿下號角，但這個增幅不讓上場的棋子回板凳。要拿之前先想好。","u":["Bard"],"g":["不偵察不換陣容"]},{"n":13,"k":"fix","c":"裝備","t":"金幣蒐集者掉錢的數量修好了","b":"以前有時候一次會掉好幾塊，現在正常。","i":["Artifact_GoldCollector"]},{"n":14,"k":"learn","c":"增幅","t":"黃金巨龍：有兩件權貴之甲，會少兩個人口","b":"每一件都要多佔一格。拿到第二件，先算划不划算再戴。","g":["黃金巨龍"]},{"n":15,"k":"diff","c":"羈絆","t":"True Damage 的額外傷害，兩邊算法以前不一樣","b":"差別出在陸服手機版，電腦版照原本的算。看手機版的影片，傷害不要直接拿來比。","u":["Senna","Yasuo","AkaliTrueDamage"]},{"n":16,"k":"learn","c":"裝備","t":"蓋倫很適合史特拉克手套，戴兩件也可以","b":"史特拉克的護盾掉得很快，平常會浪費。蓋倫血低的時候，合成波會拿整場吃到的治療和護盾，再變出一次護盾。","u":["Garen"],"i":["SteraksGage"]},{"n":17,"k":"diff","c":"裝備","t":"蓋倫戴皇冠守衛，護盾加成只算一次","b":"電腦版被合成波再觸發時不會重複加。陸服手機版會加兩次，所以那邊特別愛這樣出。","u":["Garen"],"i":["Crownguard"]},{"n":18,"k":"diff","c":"棋子","t":"瑟菈紛一個階段會送 5 次棋子","b":"電腦版是每場玩家對戰打完就送。陸服手機版少算一次，只有 4 次。","u":["Seraphine"]},{"n":19,"k":"diff","c":"棋子","t":"瑟菈紛送的棋子，費用有上限","b":"電腦版每個階段能送多貴是固定的。陸服手機版沒有限制，平均送得比較好。","u":["Seraphine"]},{"n":20,"k":"diff","c":"棋子","t":"瑟菈紛第 4 隻三星的獎勵不一樣","b":"電腦版給組件鐵砧加 5 塊，陸服手機版給竊賊手套。","u":["Seraphine"]},{"n":21,"k":"fix","c":"裝備","t":"刺藤胸甲的血量加成改成用加的","b":"以前會跟其他百分比血量相乘，疊兩件特別肥。現在沒有了。","i":["BrambleVest","BrambleVestRadiant"]},{"n":22,"k":"fix","c":"裝備","t":"打手連枷戴很多件，增傷會正常疊","b":"以前戴三件，疊層也只照一件的上限算。","i":["StrikersFlail"]},{"n":23,"k":"learn","c":"棋子","t":"李星給啟動裝，三個技能就能打掉主坦","b":"第三段會標記目標，再打到有標記的人就是超大的真實傷害。讓他對著對面主坦站。","u":["LeeSin"]},{"n":24,"k":"learn","c":"羈絆","t":"玩合作，可以優先看額外禮物","b":"合作掉的灰色寶珠也會觸發它，等於多一條經濟。","g":["額外禮物","額外禮物+"]},{"n":25,"k":"learn","c":"介面","t":"右邊血量列表看得到對手幾等","b":"頭像右下角那個數字就是等級，18.5 版開始有的。偵查不用一家一家點。"},{"n":26,"k":"fix","c":"增幅","t":"單人磐核：同一排有同名的棋子也不算一個人站","b":"以前兩隻一樣的站同一排還是會生效，現在不行了。","i":["GargoyleStoneplate"],"g":["單人磐核"]},{"n":27,"k":"myth","c":"裝備","t":"三件棋手裝一起合，不保證三種都不同","b":"有可能合出一樣的。要棋手皇冠、棋手之盾、聯盟棋手披風三種都在同一隻身上，才有一直送錢的彩蛋。","i":["TacticiansCrown"]},{"n":28,"k":"diff","c":"裝備","t":"史提克彈簧刀在電腦版要配攻速和魔攻","b":"電腦版的傷害大多要靠額外魔攻。陸服手機版算法不同，光疊攻速就很痛，那邊的評價不能照抄。","i":["StatikkShiv"]},{"n":29,"k":"learn","c":"增幅","t":"遠征：升過星的棋子也能丟，野怪回合也會丟","b":"算的是賣掉的價錢。用不到的二星一費放在板凳最右邊，很快就疊滿。","g":["遠征"]},{"n":30,"k":"learn","c":"增幅","t":"交易之星和貿易核心可以一起拿","b":"兩個會疊，每回合總共 4 次免費刷新。","g":["交易之星","交易之星+","貿易核心"]},{"n":31,"k":"learn","c":"增幅","t":"美味甜點：散件、神器、徽章都算一件","b":"竊賊手套也只算一件。開打之後才塞裝備，血量一樣會跟著變。","g":["美味甜點"]},{"n":32,"k":"learn","c":"增幅","t":"阿福快打：同一隻戴好幾個徽章會疊","b":"攻速和回魔都會往上加。","g":["阿福快打"]},{"n":33,"k":"learn","c":"增幅","t":"玻璃大砲只算最後一排","b":"站第三排吃不到增傷，要放到最底下那排。","g":["玻璃大砲I","玻璃大砲II"]},{"n":34,"k":"diff","c":"增幅","t":"私房錢是下一回合準備時才給錢","b":"陸服手機版開打後就給，早半個回合。算利息的時候要注意。","g":["私房錢"]},{"n":35,"k":"diff","c":"增幅","t":"這次戰敗也在計算之中：錢是下一回合才進來","b":"所以吃不到當回合的利息。陸服手機版輸了馬上給，那邊比較強。","g":["這次戰敗也在計算之中"]},{"n":36,"k":"learn","c":"增幅","t":"單人磐核：同一隻戴兩件石像鬼也只加一次血","b":"第二件給別人，或換別的坦裝。","i":["GargoyleStoneplate"],"g":["單人磐核"]},{"n":37,"k":"diff","c":"增幅","t":"資本利得：3-2 那次利息不算","b":"電腦版只存到 3-2 之前。陸服手機版會一起算進去。","g":["資本利得I","資本利得II"]},{"n":38,"k":"learn","c":"增幅","t":"早期教育：一費棋子一開始就是 6%","b":"基本給 3% 物攻和魔攻，一費直接兩倍。電腦版和陸服手機版現在一樣。","g":["早期教育"]},{"n":39,"k":"learn","c":"裝備","t":"惡鯊火箭多了 2 格射程","b":"現在是 35% 物攻、25% 攻速、2 格射程，會打範圍裡隨機的敵人。","i":["Artifact_Fishbones"]},{"n":40,"k":"learn","c":"增幅","t":"投資：發利息前就要有 80 塊，才有 3 次刷新","b":"不是等準備階段才看。遊戲會先算刷新，再發利息，不要想靠利息補到 80。","g":["投資+","投資++"]},{"n":41,"k":"diff","c":"裝備","t":"枯萎寶石配虛空之杖或離子星火很有感","b":"電腦版先扣百分比魔防，再扣枯萎寶石的固定值，一起出能把魔防削很多。陸服手機版順序相反，那邊通常不會一起出。","i":["Artifact_BlightingJewel","VoidStaff","IonicSpark"]},{"n":42,"k":"learn","c":"裝備","t":"棋手皇冠的屬性看用了幾個鍋鏟","b":"用兩個鍋鏟合的，就有兩份屬性。","i":["TacticiansCrown"]},{"n":43,"k":"myth","c":"增幅","t":"四之力那隻死掉，全隊血量不會跟著掉","b":"加的血還在，不用為了這個一直保護他。","g":["四之力"]},{"n":44,"k":"diff","c":"增幅","t":"特性階梯：開超過 14 層還是有獎勵","b":"電腦版後面每一層都給傑作升級，增幅上也看得到現在幾層。陸服手機版 14 層就停了。","g":["特性階梯"]},{"n":45,"k":"learn","c":"增幅","t":"盜取配額外禮物，會一直多寶珠","b":"偷來的棋子是用寶珠給的，打開就有機會再多一顆。","g":["盜取","額外禮物","額外禮物+"]},{"n":46,"k":"diff","c":"增幅","t":"烹飪鍋：拿到的那一回合還沒加血","b":"電腦版在準備階段開始時加，下一回合才有。陸服手機版是開打時加，所以會多一層。","g":["烹飪鍋"]},{"n":47,"k":"myth","c":"裝備","t":"振奮盔甲一開場就有在回血","b":"一次回不到 20 的時候，畫面不會跳數字，看起來像沒回而已。","i":["SpiritVisage"]}]};  // TIP19-END 由 tools/plays/build_tips.py 產生；正式站有 data/s19/tips.json 時以它為準
  const PLAY19 = {"s19_classic_jhin":{"go":["手上有古典牌（卡特蓮娜、納瑟斯、睿娜妲），外面沒有人在搶","拿得到大劍、物理裝。前面沒節奏也能玩，先拿錢"],"no":["看到有人也在玩古典，就避開","3 階段中間還湊不到兩隻古典樂，換別套"],"beats":[["最晚 2-5","開 2 古典。野怪也能疊，不用急著打完"],["3 階段","解出瑟雷西，旁邊幫他湊個主唱，增幅拿戰力或裝備"],["4-2","D 瑟雷西和燼。瑟雷西比較重要，坦得住就有傷害"],["8 等","前兩排只放 1 隻，解出弗拉迪米爾再擺回來"],["血 60 以上","燼或瑟雷西有一隻二星、前排頂得住，就留 30 塊往 9 走"],["血很低","先把二星 D 滿，保名次"],["9 等","留一隻金曲製造機湊 9 個羈絆，解斯米奇"]],"a":["classical-jhin","古典燼：先兩古典，瑟雷西裝先齊"],"own":[["T5dxH4IfXh0",195,"古典燼完整教學！沒節奏就玩這套","3:15 什麼時候要玩","12/3","19.1b"],["T5dxH4IfXh0",33,"古典燼完整教學！沒節奏就玩這套","0:33 最晚 2-5 開 2 古典","12/3","19.1b"],["T5dxH4IfXh0",1046,"古典燼完整教學！沒節奏就玩這套","17:26 上 9 找上限","12/3","19.1b"],["m21UByv0kcY",0,"古典的野怪是可以疊的","","Short",""],["lZF4U2llZXs",0,"2-2、2-3 就要有古典","","Short",""]],"ext":[["华曦竞界","BV1yPyjzSEZf","",""],["易知秋QAQ","BV1TByZzBEvi","",""]]},"s19_monkey_kong":{"go":["3-2 前來了剎雅，有無盡之刃、精進之矛給她","悟空、雷歐娜這種前排跟得上"],"no":["外面很多人在賭低費，他們會比你早成型","覺得自己會連輸兩場，就別拿饕餮之卷"],"beats":[["抽到剎雅","一星也馬上放。她在場，悟空、李星、珍娜的解鎖才會開始算"],["8 等","找二星剎雅，找不到就升 9"],["9 等","先補五費把血穩住，再考慮開 4 古風"]],"a":["gufeng-xayah","古風剎雅：先穩血，四古風晚點開"],"n":["gufeng-four","古風不只一種玩法，看你抽到什麼再決定"],"own":[["e1JAWZ2w_VU",493,"S19 開服前陣容講解","8:13 汎、剎雅、葛雷夫","12/1","開服前"]],"ext":[["手刃猫咪","BV1YuUhz7ERH","古風不只一種玩法，看你抽到什麼再決定","12/18"],["易知秋QAQ","BV1ytyBzCEeW","",""],["华曦竞界","BV1veC5ztECH","",""]]},"s19_full_ionic_spark":{"go":["開局就有 3 隻離子火花","鬼索的狂暴之刃、無盡之刃做得出來"],"no":["沒有 3 隻起手，不要硬轉","4-2 血低於 60，先放最強的盤保名次"],"beats":[["2-6","看戰績。打得差，下一個增幅拿經濟"],["7 等","三件裝塞同一隻離子火花或金曲製造機，解吉茵珂絲"],["5-4","D 好運姐、關，都二星就停"]],"a":["ionic-jinx","離子吉茵珂絲：開局三離子才走"],"ext":[["易知秋QAQ","BV1nZyDzrEXh","",""]]},"custom19_mxiivena":{"go":["有離子火花起手，前面用伊莉絲、尤娜拉、安妮開 3 離子","7 離子的錢和消耗品領夠了，再拆回 5 離子"],"no":["剛上 9 等血很少、五費還是一星，先不要拆"],"beats":[["3-5","上 7 解吉茵珂絲，能開 7 離子就先領"],["5-1","上 9，手上還有 20 塊能 D 就算健康"],["五費二星後","拿掉伊莉絲、歐羅拉，換蒙多醫生、努努和威朗普"]],"n":["ionic-7-to-5","7 離子火花賺夠了，9 等要拆回 5 離子"],"ext":[["手刃猫咪","BV1immmzaEGR","7 離子火花賺夠了，9 等要拆回 5 離子","12/16"]]},"s19_full_rock_music_idol":{"go":["鬼索的狂暴之刃、海妖之怒能給汎","拿到經濟增幅，7 等存得到 85 塊解派克"],"no":["血不夠就不要為了派克硬存錢"],"beats":[["7 等","搖滾樂或炫技射手湊 5 個不重複星級，解汎"],["7 等戰後","手上有 85 塊就解派克，再升 8"],["8 等","四射手、四重裝"],["5-4","升 9 補派克，叫出煉獄偶像"]],"a":["rock-vayne","射手汎：四射手配四重裝"],"own":[["e1JAWZ2w_VU",493,"S19 開服前陣容講解","8:13 汎、剎雅、葛雷夫","12/1","開服前"]],"ext":[["易知秋QAQ","BV1h6y8zYEvG","",""]]},"s19_full_rock_music_idol__fx_omx5wfkwc":{"go":["鬼索的狂暴之刃、海妖之怒能給汎，葛雷夫、札克來得多","錢存得穩就走派克；血少錢少就走 4 炫技射手，先保前四"],"no":["前排沒有二星，先補前排，不要只追汎的第三件裝"],"beats":[["3-2～3-6","上 7 解汎，一星就能先贏幾場"],["4 階段","8 等 D，前排先找一隻二星"],["9 等","血夠才上，補逆命、菲艾"]],"n":["trickshot-vayne","4 炫技射手汎：不等派克，3 階段就搶節奏"],"own":[["e1JAWZ2w_VU",493,"S19 開服前陣容講解","8:13 汎、剎雅、葛雷夫","12/1","開服前"]],"ext":[["입만산_김루윈","s7NA-6l1JIo","4 炫技射手汎：不等派克，3 階段就搶節奏","12/21"]]},"s19_do_it_malzahar__reroll":{"go":["2-1 有馬爾札哈，又有寶石手套這種能用的裝"],"no":["2-1 沒有他、也沒裝，不要硬走"],"beats":[["2～3 階段","要有節奏，要贏。前兩個增幅拿戰力"],["3-5～4-1","最晚 4-1 上 7 開始追"],["4-2","增幅盡量拿到錢，5-1、5-2 才追得到三星"],["三星後","馬上升等補前排，不用等全部三星。亞盧妮有人搶，就留在 7 等"]],"a":["malzahar-baron","馬爾札哈三星：7 等停下來追"],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]],"ext":[["金铲铲700","BV1Kzk1zaEEc","",""]]},"s19_edm_jax_reroll":{"go":["2-5 有賈克斯 3 張、納瑟斯 2 張以上","嗜血者、精進之矛、泰坦的決意做得出來"],"no":["血少又沒有保鑣徽章，不要硬走。12/18 賈克斯才被砍過"],"beats":[["2-3","選秀前重抽 4 次，解瑟菈紛"],["2 階段","不升等、吃利息，把錢留著"],["3-2","升 6。盤面最好全部二星、裝備合得上"],["3-2 之後","停 6 等追三星"],["賈克斯三星","升 7 補雷歐娜"]],"a":["bodyguard-annie","瑟菈紛賈克斯：停 6 等追三星"],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]],"ext":[["林小北Lindo","BV1uFCcz5EsD","",""]]},"s19pbe_encore_yuumi":{"go":["法系裝多就給悠咪，物理裝多就給吉茵珂絲，挑一隻給滿","希瓦娜能當前排"],"no":["悠咪、希瓦娜一直被搶，就看兔牛","不要為了塞高費把羈絆拆掉"],"beats":[["7 等","三件裝塞同一隻，解吉茵珂絲"],["4-2","8 等照盤排，自己就有 9 個羈絆"],["9 等","直接找斯米奇"]],"a":["jazz-jinx-yuumi","金絲貓：悠咪、吉茵珂絲挑一隻帶裝"],"ext":[["易知秋QAQ","BV1v81szZEig","",""]]},"s19pbe_aurora_locke":{"go":["寶石手套、死亡之帽能給歐羅拉","想穩穩拿前四"],"no":["對面前排一大堆，洛克又跳不到主C 旁邊","想衝第一就換別套，這套上限不高"],"beats":[["7 等","戰後留 85 塊解派克，一件鎖子甲給法師或射手解亞歷斯塔"],["8 等","錢都拿來把場面 D 滿，不急著上 9"],["每一回合","看對面站哪邊，洛克跟著站左三或右三"]],"a":["jazz-aurora","兔牛：先存 85 金，再升 8 等"],"own":[["LwS-ByCPNDY",0,"洛克要站左三還是右三","","Short",""],["e1JAWZ2w_VU",113,"S19 開服前陣容講解","1:53 開始講 84 陣容，後面有這套","12/1","開服前"]],"ext":[["易知秋QAQ","BV11B1TzbE8j","",""]]},"s19_legndary_zeri_flex":{"go":["4-2 有經濟增幅，血也還夠","無盡之刃、精進之矛能給婕莉"],"no":["經濟或血量缺一樣，就停 8 打古典"],"beats":[["2 階段","鋪滿盤面保血，古拉格斯、雷歐娜先留"],["4-2","看增幅和血量，決定升 9 還是停 8"],["4-5 前後","升 9"],["蒙多還沒養起來","坦裝先給銳兒頂著"]],"a":["jazz-zeri-95","婕莉菲艾：4-2 再決定要不要升 9"],"own":[["e1JAWZ2w_VU",908,"S19 開服前陣容講解","15:08 九五","12/1","開服前"]],"ext":[["手刃猫咪","BV142kBzCEzJ","",""],["林小北Lindo","BV1hukvzGEDn","",""]]},"s19_ashcrocodile_reroll":{"go":["開局有希格斯，旁邊有一隻海灘流行樂","第一個增幅拿得到裝備"],"no":["三隻還沒三星就不要升 8"],"beats":[["2 階段","小 D 二星希格斯，給一件裝解柯布柯"],["湊到兩件裝","放在同一隻海灘流行樂，解艾希"],["6 等","停下來追艾希、露璐、安妮三星"],["8 等","補札克、塔莉雅"]],"a":["ashe-lulu","艾希露璐：三隻二費一起三星"],"ext":[["桃子别烦我","BV1ihk6zaEJs","",""]]},"s19pbe_renegade_graves__qiyana":{"go":["2 階段有姬亞娜 1、2 張，外面沒人在搶","夜色緣界、正義手套做得出來"],"no":["3-2 還是一星姬亞娜，外面又有人搶，就走 8 等四費"],"beats":[["前期","K/DA、叛徒的牌都留，湊 3 隻解伊芙琳"],["2 階段","不升等、吃利息，把錢留著"],["3-2","升 6。盤面最好全部二星、裝備合得上"],["6 等","追姬亞娜、古拉格斯三星。卡住就上 7 繼續追"],["8 等","補犽宿、阿卡莉，開 5 True Damage"]],"n":["kda-qiyana","KDA姬亞娜：6 等追三星，8 等換 5 叛徒"],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]],"ext":[["可惜我没有天分","BV1TUUpzSEvE","KDA姬亞娜：6 等追三星，8 等換 5 叛徒","12/20"]]},"s19_league_of_draaaaven":{"go":["2-1 有達瑞文，又有無盡之刃、精進之矛這種裝"],"no":["3 階段血就掉到 60 幾，很難救","2-1 沒有他、裝也不對，走 8 等四費"],"beats":[["2～3 階段","要有節奏，要贏。前兩個增幅拿戰力"],["7 等","追達瑞文、布郎姆三星。看到逆命先買一對"],["4-2","增幅盡量拿到錢，5-1、5-2 才追得到三星"],["裝備","最後耳語給凱莎，不用疊在達瑞文身上"]],"n":["draven-kaisa","達瑞文凱莎：最後耳語要給凱莎"],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]],"ext":[["입만산_김루윈","s_GHJTxt-mU","達瑞文凱莎：最後耳語要給凱莎","12/18"]]},"s19_true_damage_special_casout_375__senna":{"go":["有 True Damage 增幅或徽章","或是很早就來姍娜"],"no":["3 True Damage 都開不出來，不要硬走"],"beats":[["2 階段","影片作者走 B 面，輸了也有錢拿；巧克力不會故意輸，照樣擺最強的"],["3-2","上 6"],["4-1","上 7，姍娜和主坦先二星，翻回 A 面開始贏"],["7 等","留 50 塊慢慢追三星"]],"n":["truedamage-senna","True Damage姍娜：前面輸著賺，7 等再翻面"],"ext":[["정동글","hYCwfxQkkWk","True Damage姍娜：前面輸著賺，7 等再翻面","12/19"]]},"custom19_mxprstiv":{"go":["開局有心鋼增幅或心鋼徽章","鬼索的狂暴之刃、無盡之刃留給亞菲利歐"],"no":["什麼都沒有就別硬玩，成績不好"],"beats":[["8 等前","存錢顧血"],["8 等","先找二星亞盧妮或犽凝，亞菲利歐才會出來"],["亞菲利歐到手","輸出裝馬上換給他"]],"n":["heartsteel-aphelios","7 心鋼亞菲利歐，8 等定生死"],"ext":[["입만산_김루윈","iUmU-VJu_SM","7 心鋼亞菲利歐，8 等定生死","12/20"]]},"s19pbe_choreo_ahri_nidalee__ahri__fx_omx5t6opu":{"go":["寶石手套、精進之矛能給阿璃","悠咪先二星也行，裝備先放她身上"],"no":["前排沒有二星的蓋倫或雷歐娜，先補前排"],"beats":[["打工","卡爾瑟斯、卡特蓮娜、拉克絲、柔依挑一隻"],["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"],["9 等","先補奈德麗。羈絆很好湊才找斯米奇"]],"n":["jazz-yuumi-ahri","爵士狸貓：悠咪先二星，裝備就給悠咪"],"own":[["e1JAWZ2w_VU",113,"S19 開服前陣容講解","1:53 古典燼、爵士阿璃","12/1","開服前"]],"ext":[["입만산_김루윈","FWRwsBtEcnc","爵士狸貓：悠咪先二星，裝備就給悠咪","12/17"]]},"custom19_mx886aoh":{"go":["寶石手套、精進之矛能給阿璃","蓋倫、雷歐娜誰先二星，坦裝就給誰"],"no":["外面已經兩家以上在玩阿璃"],"beats":[["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"],["9 等","補奈德麗，開 4 編舞者"]],"a":["s19-first-week","先練熟三套，被撞了才有得轉"],"own":[["e1JAWZ2w_VU",113,"S19 開服前陣容講解","1:53 古典燼、爵士阿璃（同樣主C 阿璃）","12/1","開服前"]]},"s19pbe_choreo_ahri_nidalee__ahri":{"go":["寶石手套、精進之矛能給阿璃","蓋倫、雷歐娜誰先二星就上誰"],"no":["兩家以上在玩爵士阿璃，就轉心鋼阿璃"],"beats":[["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"],["9 等","留金曲製造機或安可湊羈絆，解斯米奇"]],"own":[["e1JAWZ2w_VU",113,"S19 開服前陣容講解","1:53 古典燼、爵士阿璃","12/1","開服前"]]},"s19_too_fast_kayle":{"go":["前面有人能帶鬼索的狂暴之刃、寶石手套過渡","沒有同行，手上也沒有更好的賭狗角度"],"no":["殺五社、迅捷先鋒都沒留，凱爾會很難解"],"beats":[["前期","殺五社、迅捷先鋒的牌都留。希格斯開超流行可以順便賺錢"],["7 等","4 隻不重複的殺五社或迅捷先鋒，解凱爾"],["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"]],"own":[["e1JAWZ2w_VU",335,"S19 開服前陣容講解","5:35 Rina亞盧妮、凱爾","12/1","開服前"]]},"custom19_mxd3xdqc":{"go":["亞盧妮、悠咪、馬爾札哈都來了","藍Buff 這種啟動裝能給亞盧妮"],"no":["三隻缺一隻就先別走"],"beats":[["7 等","4 隻不重複的心鋼之聲或不世之才，解亞盧妮"],["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"],["裝備","輸出給亞盧妮、悠咪，坦裝給雷歐娜"]]},"s19_beach_graves":{"go":["手上是鬥士裝，前面有節奏","正義手套、無盡之刃能給葛雷夫"],"no":["沒有海灘徽章時強度普通，有別套就先走別套"],"beats":[["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"],["悠咪一星","法系裝先給塔莉雅，悠咪二星再換"]],"own":[["e1JAWZ2w_VU",493,"S19 開服前陣容講解","8:13 汎、剎雅、葛雷夫","12/1","開服前"]]},"s19_viego_flex_with_friends":{"go":["2-1 有維爾戈，又有無盡之刃、夜色緣界這種裝","前面用殺戮者打工，本來就很強"],"no":["2-1 沒有他、裝也不對，走 8 等四費"],"beats":[["2～3 階段","要有節奏，要贏。前兩個增幅拿戰力"],["7 等","先追維爾戈、阿姆姆三星，其他順手就好"],["4-2","增幅盡量拿到錢，5-1、5-2 才追得到三星"]],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]]},"s19_tempo_bard":{"go":["前面有節奏，有鬼索的狂暴之刃","一開始就有巴德，而且做得出他的兩件裝"],"no":["巴德當主C 就不要戴號角，戴了技能只給 1 塊，沒有傷害"],"beats":[["2～3 階段","要有節奏，要贏。前兩個增幅拿戰力"],["7 等","巴德三星後再升人口"],["4-2","增幅盡量拿到錢，5-1、5-2 才追得到三星"]],"own":[["e1JAWZ2w_VU",113,"S19 開服前陣容講解","1:53 開始講陣容，後面有巴德","12/1","開服前"],["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]]},"s19_ziggs":{"go":["2-1 有希格斯 3 張，裝備合得上","可以打節奏就直接衝"],"no":["2-1 沒有 3 張就不要追"],"beats":[["2-3","D 4 下解瑟菈紛"],["5 等","追希格斯、柯布柯三星"],["三星後","升人口，不用等全部三星"]],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]]},"s19_full_potencial_reroll_kda":{"go":["2-1 妮可加莉莉亞有 4、5 張","寶石手套、精進之矛能給妮可"],"no":["3-1 妮可還沒二星，又沒錢慢慢抽"],"beats":[["2-3","D 4 下解瑟菈紛"],["5 等","追妮可、莉莉亞三星"],["三星後","升人口補前排"]],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]]},"s19_your_strongest_kayn":{"go":["2-1 有慨影 2 張以上","正義手套、無盡之刃能給他"],"no":["3-1 慨影還沒二星，又沒錢慢慢抽"],"beats":[["5 等","追慨影三星"],["三星後","升人口找亞菲利歐、雷歐娜"]]},"s19_your_strongest_ezreal":{"go":["2-5 伊澤瑞爾 3 張、路西恩 2 張以上","裝備一看就是伊澤瑞爾的：大劍、水滴、拳套"],"no":["掉的是弓、腰帶、魔防，不要硬玩"],"beats":[["2 階段","不升等、吃利息，把錢留著"],["3-2","升 6。盤面最好全部二星、裝備合得上"],["6 等","追伊澤瑞爾、路西恩。路西恩先三星，裝備就給他"]],"own":[["e1JAWZ2w_VU",672,"S19 開服前陣容講解","11:12 一費、二費、三費","12/1","開服前"]]},"s19pbe_rnb_mel":{"go":["法系裝很多，寶石手套、精進之矛能給梅爾","銳兒來了當前排"],"no":["前排沒有二星，先補前排","場數很少，先當備案"],"beats":[["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"],["9 等","補索娜、努努和威朗普"]]},"s19pbe_zeri_vladimir":{"go":["4-2 有大經濟增幅，血有 75 以上","婕莉吃物理裝，弗拉迪米爾吃法系裝"],"no":["經濟或血量缺一樣，就停 8 打古典"],"beats":[["4-2","看增幅和血量，決定升 9 還是停 8"],["升 9 後","先把主C、主坦找到二星"],["裝備","婕莉自己會穿甲，不用做最後耳語"]],"own":[["e1JAWZ2w_VU",908,"S19 開服前陣容講解","15:08 九五","12/1","開服前"]]},"s19pbe_hitmaker_mf":{"go":["4-2 有大經濟增幅，血有 75 以上","無盡之刃、最後耳語能給好運姐"],"no":["經濟或血量缺一樣，就停 8 打古典"],"beats":[["4-2","看增幅和血量，決定升 9 還是停 8"],["升 9 後","先把主C、主坦找到二星"],["9 等","湊 9 個羈絆解斯米奇"]],"own":[["e1JAWZ2w_VU",908,"S19 開服前陣容講解","15:08 九五","12/1","開服前"]]},"custom19_mx8yldm1":{"go":["4-2 有經濟增幅，血也還夠"],"no":["經濟或血量缺一樣，就停 8 改玩兔牛"],"beats":[["4-2","看增幅和血量，決定升 9 還是停 8"],["升 9 後","先把主C、主坦找到二星"],["9 等","湊 9 個羈絆解斯米奇，帶裝的是斯米奇、汎"]]},"s19pbe_slayer_yasuo_yone":{"go":["嗜血者、史特拉克手套這種鬥士裝很多","前面用殺戮者打工"],"no":["前排沒有二星，先補前排","場數很少，先當備案"],"beats":[["7 等","True Damage 或殺戮者湊 6 個不重複星級，解犽宿"],["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"]]},"custom19_mxvzfetb":{"go":["4-2 有大經濟增幅，血有 75 以上","無盡之刃、最後耳語能給好運姐，法系裝給悠咪"],"no":["經濟或血量缺一樣，就停 8 打四費"],"beats":[["4-2","看增幅和血量，決定升 9 還是停 8"],["升 9 後","先把主C、主坦找到二星"],["9 等","湊 9 個羈絆解斯米奇"]],"own":[["e1JAWZ2w_VU",908,"S19 開服前陣容講解","15:08 九五","12/1","開服前"]]},"custom19_mxhwd1jp":{"go":["4-2 有大經濟增幅，血有 75 以上","藍Buff、寶石手套這種法系裝能給弗拉迪米爾"],"no":["經濟或血量缺一樣，就停 8 打四費"],"beats":[["8 等","最前面兩排只放 1 隻，解弗拉迪米爾，解完再擺回來"],["4-2","看增幅和血量，決定升 9 還是停 8"],["升 9 後","先把主C、主坦找到二星"]],"own":[["e1JAWZ2w_VU",908,"S19 開服前陣容講解","15:08 九五","12/1","開服前"]]},"custom19_mxirp8yv":{"go":["寶石手套、精進之矛能給阿璃","札克來了，坦裝給他"],"no":["有人搶阿璃，就看其他四費","場數還很少，先當備案"],"beats":[["7 等","留 5 隻不重複的海灘流行樂或重裝戰士，解札克"],["4-2","上 8 開始 D。血低於 60 就先把場面 D 滿，不要存"]]}};  // PLAY19-END 由 tools/plays/build.py 產生，不要手改
  /* ---------- 陣容頁 2026-12-24 重排（站主：「全部都要改」「每個陣容甚麼時候玩那些東西用攻略講的去整理出來」「附上影片，我的影片優先」）
     第一個畫面＝評級、複製代碼、盤面、裝備；接著「怎麼玩這套」（什麼時候玩／別玩／節奏／轉哪套）和影片（巧克力的排最前面）；
     其他收進三個分頁：怎麼打／裝備增幅／數據實戰。內容 PLAY19 由 tools/plays/plays_s19.py 產生。 */
  const DTAB = {};
  const DGRP = { 有轉職的盤: "gear", 加分: "gear", 裝備: "gear", 裝備加成: "gear", 神器: "gear", 光裝: "gear", 增幅: "gear", 前排替換: "gear", 實戰對局: "data", 對戰紀錄: "data" };
  const DTABS = [["how", "怎麼打"], ["gear", "裝備增幅"], ["data", "數據實戰"]];
  const playBase = (c) => compById(c.formulaOf) || compById(c.branchOf) || compById(String(c.id).split("__")[0]);
  function playOf(c) {
    if (!S19) return null;
    if (PLAY19[c.id]) return PLAY19[c.id];
    const em = (c.required || []).find((x) => x.type === "emblem"), b = playBase(c), p = b && b.id !== c.id ? PLAY19[b.id] : null;
    if (em && b) return { go: [`拿到${itemName(em.key)}，而且有棋子戴得上`], no: [`沒有徽章就照${b.name}玩，不要硬湊`], beats: p?.beats || [], a: p?.a, n: p?.n, own: p?.own, ext: p?.ext, base: b };
    return p ? { ...p, base: b } : null;
  }
  // 小知識配對：陣容頁、快報文章下面自動帶相關的「信息差」（站主 2026-12-24「時不時放到攻略文章裡面」）
  const tips19 = () => (TIP19.live || TIP19).list;
  if (ON_LIVE && S19) fetch("data/s19/tips.json").then((r) => (r.ok ? r.json() : null)).then((d) => { if (d?.list?.length >= TIP19.list.length) TIP19.live = d; }).catch(() => {});
  const TKIND = { learn: ["必學", "k-l"], diff: ["跟陸服手機版不同", "k-d"], fix: ["修好了", "k-f"], myth: ["謠言", "k-m"] };
  const tipHit = (us, is) => tips19().filter((t) => (t.u || []).some((k) => us.includes(k)) || (t.i || []).some((k) => is.includes(k))).sort((a, b) => (a.k === "fix") - (b.k === "fix"));
  const tipAug = (t) => { const a = t.g?.length && WK.d?.augments?.find((x) => t.g.includes(x.name)); return a?.sp != null && D.augPicksMeta?.sprite ? augSpIco(a.sp, D.augPicksMeta.sprite, 36, ["", "銀", "金", "稜鏡"][a.tier]) : null; };
  const TKO = { learn: 0, diff: 1, myth: 2, fix: 3 };
  const tipCard = (t) => h("li", { class: "tip19" }, h("span", { class: "tip-ic" }, t.u?.length ? icon("champion", t.u[0], "sm") : t.i?.length ? icon("item", t.i[0], "sm") : tipAug(t) || h("span", { class: "tip-q", "aria-hidden": "true" }, "!")),
    h("div", null, h("span", { class: "tip-k " + TKIND[t.k][1] }, TKIND[t.k][0]), h("b", null, t.t), h("p", null, t.b)));
  const tipSrc = () => h("p", { class: "xs muted" }, "資料來源：", h("a", { href: TIP19.src.url, target: "_blank", rel: "noopener" }, TIP19.src.name), "，用自己的話整理、換成台服名稱。");
  function tipsFor(us, is, n = 4) { const xs = tipHit(us, is).slice(0, n); return xs.length ? h("ul", { class: "tips19" }, xs.map(tipCard)) : null; }
  function playBox(c) {
    const p = playOf(c), K = (f, i) => `comp:${p?.base && !PLAY19[c.id] ? p.base.id : c.id}:play.${f}.${i}`;
    const col = (cls, t, body) => h("section", { class: "dp-c " + cls }, h("h4", null, t), body);
    const li = (xs, f) => h("ul", null, xs.map((x, i) => h("li", null, tx(K(f, i), x))));
    const cols = p ? [col("go", "什麼時候玩", li(p.go, "go")), col("no", "什麼時候別玩", li(p.no, "no")),
      p.beats.length ? col("bt", "節奏", h("ol", null, p.beats.map(([w, t], i) => h("li", null, h("b", null, w), h("span", null, tx(K("beats", i), t)))))) : null]
      : [c.oneLiner ? col("go", "什麼時候玩", h("p", null, tx(`comp:${c.id}:oneLiner`, c.oneLiner))) : null,
        c.unsuitable?.length ? col("no", "要注意", h("p", null, c.unsuitable.map((x, i) => tx(`comp:${c.id}:unsuitable.${i}`, x)))) : null];
    const hw = howBox(c), sw = switchBox({ ...c, unsuitable: hw || p || c.oneLiner ? [] : c.unsuitable });
    const rd = p && (p.a || p.n) ? h("p", { class: "dp-rd small" }, h("b", null, "想看完整的："),
      p.a ? h("a", { href: sitePath("s19/") + "#" + p.a[0], ...extAttrs("s19/") }, p.a[1]) : null, p.n ? h("a", { href: "#news-" + p.n[0] }, p.n[1]) : null) : null;
    const sme = smeHas(c) ? h("p", null, h("button", { type: "button", class: "btn", onclick: () => DTAB.go?.("how", "控轉職") }, icon("champion", "Smeech", "xs"), "這套有斯米奇：看怎麼控轉職 ↓")) : null;
    if (hw) return h("div", { class: "dplay" }, hw, sme, rd, sw ? h("div", { class: "dp-sw" }, h("h4", null, "不順時轉哪套"), sw) : null);
    if (!cols.some(Boolean) && !sw) return null;
    return h("div", { class: "dplay" }, p?.base && !PLAY19[c.id] ? h("p", { class: "small muted" }, "節奏和影片跟〈", h("a", { href: "#" + slug(p.base.id) + MAIN_SFX }, p.base.name), "〉一樣，差在多的那個徽章或公式。") : null,
      h("div", { class: "dp-g" }, cols), rd, sw ? h("div", { class: "dp-sw" }, h("h4", null, "不順時轉哪套"), sw) : null);
  }
  // 影片：巧克力的教學 → 巧克力直播打這套的場次（rp.json）→ 其他人的
  function playVids(c) {
    const p = playOf(c), box = h("div", { class: "dvids" });
    const url = (v, t) => (/^BV/.test(v) ? `https://www.bilibili.com/video/${v}/${t ? "?t=" + t : ""}` : `https://www.youtube.com/watch?v=${v}${t ? `&t=${t}s` : ""}`);
    const A = (href, cls, kids) => h("a", { href, class: cls, target: "_blank", rel: "noopener", onclick: () => track("play-video", c.id) }, kids);
    const mine = h("div", { class: "dv-mine" }), live = h("div", { class: "dv-live" }); let any = false;
    const by = new Map(); for (const x of p?.own || []) by.set(x[0], [...(by.get(x[0]) || []), x]);
    for (const [v, xs] of by) { any = true; const [, t0, title, , d, pt] = xs[0];
      mine.append(h("div", { class: "dv" + (d === "Short" ? " sh" : "") }, A(url(v, xs[0][1]), "dv-t", [h("span", { class: "dv-p", "aria-hidden": "true" }, h("img", { src: `https://i.ytimg.com/vi/${v}/mqdefault.jpg`, alt: "", loading: "lazy", onerror: (e) => e.target.remove() }), h("i", null, "▶")),
        h("span", null, h("b", null, title), h("small", null, d === "Short" ? "Short" : `${d} 的影片・${pt}`))]),
        xs.some((x) => x[3]) ? h("p", { class: "dv-ch" }, xs.filter((x) => x[3]).map((x) => A(url(v, x[1]), "", x[3]))) : null)); }
    // 其他人的影片；快報之後新寫到這套的也會自動進來（巧克力自己的片進上面那排）
    const known = new Set([...(p?.own || []).map((x) => x[0]), ...(p?.ext || []).map((x) => x[1])]), xs2 = [...(p?.ext || [])], ext = h("details", { class: "fold dv-ext", hidden: !xs2.length });
    const drawExt = () => { ext.hidden = !xs2.length; ext.replaceChildren(h("summary", null, `其他人的影片 ${xs2.length} 支`), ul(xs2.map(([up, v, t, d]) => [A(url(v, 0), "", t || `${up} 的影片`), h("span", { class: "small muted" }, `　${up}${/^BV/.test(v) ? "・B 站" : "・YouTube"}${d ? "・" + d : ""}`)]))); };
    drawExt();
    if (S19) loadNews().then((d) => { for (const a of (d?.articles || []).filter((x) => x.vid && x.comp === c.id && !known.has(x.vid))) { known.add(a.vid); const day = a.pub.slice(5).replace("-", "/");
      if (/巧克力/.test(a.up)) { any = true; h4.hidden = false; mine.prepend(h("div", { class: "dv" }, A(url(a.vid, 0), "dv-t", [h("span", { class: "dv-p", "aria-hidden": "true" }, h("img", { src: `https://i.ytimg.com/vi/${a.vid}/mqdefault.jpg`, alt: "", loading: "lazy", onerror: (e) => e.target.remove() }), h("i", null, "▶")), h("span", null, h("b", null, a.title), h("small", null, `${day} 的影片`))]))); }
      else { xs2.push([a.up, a.vid, a.title, day]); drawExt(); } } });
    const h4 = h("h4", null, "巧克力的影片"); h4.hidden = !any;
    box.append(h4, mine, live, ext);
    if (S19) loadRp().then((d) => { const gs = (d?.games || []).filter((g) => g.own && g.c === c.id).sort((a, b) => (a.near - b.near) || (a.t < b.t ? 1 : -1)).slice(0, 4);
      if (!gs.length) return;
      h4.hidden = false; live.append(h("span", { class: "small muted" }, "直播打這套："), ...gs.map((g) => A(g.v, "dv-g", [h("b", null, `第 ${g.p} 名`), ` ${+g.t.slice(5, 7)}/${+g.t.slice(8, 10)}`, g.near ? h("small", null, "接近這套") : null]))); });
    return box;
  }
  // 裝備一排看完：主C、副C、主坦各三件（點了到「裝備增幅」分頁）
  function gearStrip(c, go) {
    const m = (c.itemsFrom ? compById(c.itemsFrom) || c : c).itemModel || [];
    const xs = ["主C", "副C", "主坦"].map((r) => m.find((x) => x.role === r)).filter((x) => x && (x.builds?.[0]?.items || x.bis)?.length);
    return xs.length ? h("div", { class: "dgear" }, xs.map((x) => h("button", { type: "button", onclick: () => go("gear", "裝備"), "aria-label": `${x.role}${champName(x.key)}的裝備` }, h("small", null, x.role), icon("champion", x.key, "sm"),
      h("span", null, (x.builds?.[0]?.items || x.bis).slice(0, 3).map((k) => icon("item", k, "sm")))))) : null;
  }
  // 站主 2026-12-24「你要給我8等的版面然後九等的版面」：本質 95、但 8 等要先 D 牌穩血的陣容，主圖（8 等）下面再放一張 9 等盤
  // 站主 2026-12-24「五費沒二差很多的陣容本質上是95，是8等d完還要上9的，你要想想怎麼區分然後講清楚」
  // comps[].t5（src/type5.py 算的）：t＝95／mid／84；s＝9 等、主C 二星時「沒有、一隻、兩隻以上五費二星」的 [場數, 前四率, 均名]；s8＝停在 8 等（倒得早的人，頁面不放）；d＝8 等要 D 到的四費；f＝上 9 要找的五費；k5＝主C 本身是五費（s 只有他一星、二星兩格）
  const T5L = { 95: "本質 95", mid: "84，9 等要一隻五費二星", 84: "84" };
  const t5Tag = (c) => c.t5?.t === "95" && c.lane !== "highroll" ? h("span", { class: "tag t95", title: "8 等 D 完還要上 9 找五費二星" }, "本質 95") : null;
  const t5Nm = (l, j = "、") => l.map(champName).join(j);
  function t5Do(c) {
    const t = c.t5, d = t5Nm(t.d), f = t.k5 ? champName(t.f[0]) : t5Nm(t.f, "或");
    return t.t === "95" ? [h("b", null, "8 等不是終點。"), `4-2 上 8 先 D 牌穩血，${d}二星就停手，錢留著上 9 找${f}二星。`]
      : t.t === "mid" ? [h("b", null, "8 等先成形，9 等還要補一隻五費二星。"), `先把${d} D 到二星，站穩再上 9 找${f}，一隻二星就夠。`]
      : [h("b", null, "8 等 D 完就成形。"), `${d}二星是重點。之後一樣會升 9，但五費二星是多賺的，沒有也打得下去。`];
  }
  function t5Bars(t) {
    const rows = [...(t.k5 ? [[`${champName(t.f[0])}一星`, t.s[0]], [`${champName(t.f[0])}二星`, t.s[1]]] : [["9 等，沒有五費二星", t.s[0]], ["9 等，一隻五費二星", t.s[1]], ["9 等，兩隻以上", t.s[2]]])].filter(([, x]) => x);
    return h("div", { class: "t5-bars" }, rows.map(([l, x], n) => h("div", { class: n === 0 ? "key" : "" }, h("span", null, l), h("i", { "aria-hidden": "true" }, h("i", { style: `width:${Math.round(x[1] * 100)}%` })), h("b", null, pwPct(x[1])))));
  }
  function t5Box(c) {
    const t = c.t5; if (!S19 || !t || c.lane === "highroll") return null;
    const p = pwPct(t.s[0][1]), who = t.k5 ? `${champName(t.f[0])}只有一星` : "一隻五費二星都沒有";
    const why = t.t === "95" ? `到了 9 等，${who}，只有 ${p} 進前四。${t.k5 ? `主C 就是五費的${champName(t.f[0])}，本來就要到 9 等才追得到二星。` : "8 等那幾隻四費只是撐血用的，撐不到最後。"}`
      : t.t === "mid" ? `到了 9 等，${who}，前四有 ${p}，一半左右。補到一隻就有 ${pwPct(t.s[1][1])}。` : `到了 9 等，${who}，還是有 ${p} 進前四，靠 8 等那幾隻四費二星就撐得住。`;
    return h("div", { class: "t5" }, h("p", { class: "t5-do" }, t5Do(c)), h("p", null, why), h("p", { class: "xs muted" }, "進前四的比例"), t5Bars(t),
      h("p", { class: "xs muted" }, `高手 12/16～12/21 的結尾盤，${t.k5 ? "他身上有兩件裝以上才算" : "主C 二星、有裝才算"}。${t.fam ? "這個轉職自己的場數少，跟沒轉職的一起算。" : ""}`, h("a", { href: "#power" }, "看每一套是 84 還是 95")));
  }
  // 強勢期頁：每一套是 84 還是 95
  function t5List() {
    const L = D.comps.filter((c) => c.t5 && c.tier && !c.hidden && !c.t5.fam && c.lane !== "highroll"); if (!L.length) return null;
    const G = [["95", "本質 95", "8 等 D 到二星四費穩血就停，錢留著上 9 找五費二星。五費沒二星，9 等也守不住。"], ["mid", "84，9 等要補一隻五費二星", "8 等成形能打，但到 9 等只靠四費不夠，補到一隻五費二星就穩。"], ["84", "真的 84", "8 等 D 完就成形。升 9 之後五費沒二星也打得下去，有就是多賺的。"]];
    return h("section", { class: "t5-list" }, h("h3", null, "這套是 84 還是 95"), h("p", { class: "small muted" }, "差別不在五費二星加多少，每一套有五費二星名次都會往前。要看的是 9 等沒抽到五費二星的時候，還有多少機會進前四。"),
      G.map(([k, t, d]) => { const xs = L.filter((c) => c.t5.t === k).sort((a, b) => a.t5.s[0][1] - b.t5.s[0][1]); return xs.length ? h("div", { class: "t5-g t" + k }, h("h4", null, t), h("p", { class: "small" }, d),
        h("table", null, h("thead", null, h("tr", null, h("th", { scope: "col" }, "陣容"), h("th", { scope: "col" }, "9 等沒五費二星"), h("th", { scope: "col" }, "有一隻"), k === "84" ? null : h("th", { scope: "col" }, "找誰"))), h("tbody", null, xs.map((c) => h("tr", null, h("th", { scope: "row" }, h("a", { href: "#" + slug(c.id) }, icon("champion", compIcon(c), "xs"), h("span", null, c.name))), h("td", null, h("b", null, pwPct(c.t5.s[0][1]))), h("td", null, c.t5.s[1] ? pwPct(c.t5.s[1][1]) : "—"), k === "84" ? null : h("td", { class: "w" }, t5Nm(c.t5.f))))))) : null; }),
      h("p", { class: "xs muted" }, "數字是進前四的比例（高手 12/16～12/21 的結尾盤，主C 二星、有裝）。7心鋼的主C 就是五費，所以看的是亞菲利歐一星、二星。賭狗和九等五費不在這裡面。"));
  }
  const TWO89 = { custom19_mxprstiv: "找五費二星：亞菲利歐、蒙多醫生", custom19_mxprstiv__heartsteel_emblem: "找五費二星：亞菲利歐、蒙多醫生", s19_full_ionic_spark: "找五費二星：關、好運姐", s19_full_ionic_spark__ionicspark_emblem: "找五費二星：關、好運姐",  custom19_mxiivena: "找五費二星：關、好運姐、努努和威朗普、蒙多醫生", s19_monkey_kong: "找五費二星：李星、珍娜、好運姐、蒙多醫生" };
  // 併起來那套的「怎麼玩」：7 離子和 5 離子兩段接在一起，句子都是原本兩套各自寫的
  { const a = PLAYN.s19_full_ionic_spark, b = PLAYN.custom19_mxiivena, p = PLAY19.s19_full_ionic_spark, q = PLAY19.custom19_mxiivena;
    if (a && b) Object.assign(a, { sum: "整場都在湊離子火花，本質是 95。8 等開 7 離子領錢，靠[[吉茵珂絲]]、[[希瓦娜]]穩血；血夠再上 9 拆回 5 離子，找[[關]]、[[好運姐]]二星才打得贏。", go: [...new Set([...a.go, b.go[0]])], no: [a.no[0], b.no[0]],
      s4: b.s4 + "[[關]]要粉絲應援滿 250 次，開越多隻越快。[[歐羅拉]]先拿[[關]]的裝，[[關]]二星再給她。", s5: "5-2 前後升 9，找五費二星：[[關]]、[[好運姐]]、[[努努和威朗普]]、[[蒙多醫生]]。7 離子的錢領夠了，再拿掉[[伊莉絲]]、[[歐羅拉]]，留五隻離子火花。", bad: a.bad + b.bad });
    if (p && q) Object.assign(p, { no: [...p.no, q.no[0]], beats: [p.beats[0], p.beats[1], q.beats[1], p.beats[2], q.beats[2]], n: q.n, ext: [...q.ext, ...p.ext] }); }
  { const y = PLAYN.s19pbe_encore_yuumi, y9 = PLAY19.s19pbe_encore_yuumi, g9 = PLAY19.custom19_mxvzfetb;   // 金絲貓＋好運95
    if (y) y.s5 += "血和錢都還夠再上 10：[[梅爾]]換[[剎雅]]，補[[好運姐]]，靠[[好運姐]]二星收尾。";
    if (y9 && g9) { y9.beats = [...y9.beats, ["10 等", "血夠錢夠才上。梅爾換剎雅、補好運姐，好運姐二星收尾"]]; y9.own = [...(y9.own || []), ...(g9.own || [])]; }
    const v = PLAYN.s19_viego_flex_with_friends; if (v) v.bad += "真的追不到三星，就上 8 抽[[犽凝]]、[[犽宿]]、[[蓋倫]]二星，輸出裝先留在[[維爾戈]]身上。";
    const k = PLAYN.custom19_mxprstiv; if (k) { k.go = [...k.go, "2-1 就有好幾張[[慨影]]，可以先停 5 等追三星，再升上來接[[亞菲利歐]]"]; k.s2 += "[[慨影]]來得多就讓他先帶裝，前期很會贏。"; } }
  function board9(c) {
    if (!TWO89[c.id] || mainLevel(c) >= 9) return null;
    const own = O.on && O.boards[c.id] ? docBoards(O.boards[c.id]) : null;
    const bs = own?.lv9?.units?.length ? { ...c.boards, ...own } : c.boards;
    const b = bs?.lv9?.status === "ok" ? board(bs.lv9, 9, { ...c, boards: bs }) : null; if (!b) return null;
    return h("section", { class: "b89" }, h("h3", null, "9 人口站位圖"), h("p", { class: "b89-n" }, h("b", null, "8 等先 D 牌穩血，再上 9 等。"), tx(`comp:${c.id}:b9`, TWO89[c.id])), h("div", { class: "bmain" }, b));
  }
  // 每套陣容自己的網址（chokomkp.com/c/<名字>/，標題、預覽圖由 repo 的 tools/share/build.py 產生）；只有正式站有
  const sharePath = (c) => (ON_LIVE && D.sharePages?.includes(c.id) ? "https://chokomkp.com/c/" + slug(c.id).slice(2) + "/" : null);
  function shareBtn(c) {
    const u = sharePath(c); if (!u) return null; const msg = h("span", { class: "xs", role: "status" });
    return h("span", { class: "dshare" }, h("button", { type: "button", class: "btn ghost", onclick: async (e) => { track("share", c.id);
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: `${c.name}｜巧克力MKP的戰棋研究室`, url: u }); } catch { /* 取消分享 */ } return; }
      msg.textContent = await copyText(u, e.currentTarget) ? "網址已複製" : u; } }, "分享這套"), msg);
  }
  function heroCopy(c) {
    if (O.on) return null; const msg = h("span", { class: "xs", role: "status" });
    const b = h("button", { type: "button", class: "btn dcopy", onclick: async (e) => { const r = tierCode(c); if (!r) return; track("planner", c.id + ":hero"); msg.textContent = await copyText(r.code, e.currentTarget) ? "已複製，到遊戲的戰術規劃貼上" : "複製不了，請用棋盤下面的代碼"; } }, "複製代碼");
    return tierCode(c) ? h("div", { class: "dcopyw" }, b, shareBtn(c), msg) : shareBtn(c);
  }
  function renderDetail(id) {
    const c = compById(id);
    const v = $("#detail"); v.textContent = "";
    if (!c) { v.append(h("p", null, "找不到這套陣容。"), h("a", { href: "#top" }, "回首頁")); return; }
    track("comp", c.id);
    floatBack(true);
    const r = c.range || {};
    const keys = coreShown(c, 3, [compIcon(c)].filter(Boolean));
    v.append(h("a", { class: "back btn ghost", href: "#comps" }, "← 回陣容列表"),
      h("header", { class: "dhero" },
        c.tier ? h("div", { class: "dtier t-" + c.tier, "aria-label": tierLabel(c) }, c.tier) : null,
        h("div", { class: "dhero-icons" }, keys.map((k, i) => icon("champion", k, i ? "sm" : ""))),
        h("div", { class: "dhero-txt" },
          h("h2", null, c.name, t5Tag(c)),
          c.pbe && !r.ceil && c.status !== "branch" ? h("div", { class: "tc-sub dhero-sub" }, h("b", { class: "tag pbe" }, D.dataSourceTag || "PBE"), c.lane === "conditional" ? h("span", { class: "tag cond" }, "") : null, c.lane === "highroll" ? h("span", { class: "tag" }, "九等五費") : null,
            h("span", { class: "small muted" }, fewCustom(c) ? "還沒有足夠的對局" : `高手 ${c.pbe.n} 場（${c.pbe.players} 位）・均名 ${c.pbe.avg.toFixed(2)}・前四 ${pct(c.pbe.top4)}${c.watch ? "・樣本少，還沒正式評級" : ""}`))
          : c.pred && !S19 && !r.ceil && !c.stats ? h("div", { class: "tc-sub dhero-sub" }, h("b", { class: "tag pred" }, "預測"), c.lane === "conditional" ? h("span", { class: "tag cond" }, "") : null, c.lane === "highroll" ? h("span", { class: "tag" }, "九等五費") : null,
            c.pred.srcTier ? h("span", { class: "small muted" }, `${c.pred.src} 評 ${c.pred.srcTier}`) : null)
          : c.status === "ready" ? h("div", { class: "tc-sub dhero-sub" }, r.ceil ? [lvPill("下限", r.floor), lvPill("上限", r.ceil)] : null, c.freq != null ? h("span", { class: "tc-freq" }, `頻率 ${pct(c.freq)}`) : null,
            c.conditional || c.lane === "conditional" ? h("span", { class: "tag cond" }, "") : null, c.lane === "highroll" ? h("span", { class: "tag" }, "九等五費") : null,
            D.inference && c.patchImpact?.tierFrom ? h("span", { class: "was" }, `推測（原 ${c.patchImpact.tierFrom}）`) : null)
            : c.variantKind === "trait" ? h("div", { class: "tc-sub dhero-sub" }, h("b", { class: "tag watch" }, "轉職分支"), h("span", { class: "small muted" }, `${c.statsMeta?.games || 0} 場高手對局整理，只放站位、裝備和升等，不評級`))
            : c.variantKind === "formula" ? h("div", { class: "tc-sub dhero-sub" }, h("b", { class: "tag watch" }, "公式"), h("span", { class: "small muted" }, "站主給的盤面，不另外評級；評級看"), h("a", { class: "small", href: "#" + slug(c.formulaOf) }, nameOf(c.formulaOf)))
            : c.watch ? h("div", { class: "tc-sub dhero-sub" }, h("b", { class: "tag watch" }, "研究中"), r.ceil ? [lvPill("下限", r.floor), lvPill("上限", r.ceil)] : null, h("span", { class: "small muted" }, "數據很好、樣本還少，還沒正式評級"))
            : c.status === "branch" && c.branchOf ? h("div", { class: "tc-sub dhero-sub" }, h("b", { class: "tag watch" }, "加分版面"), h("span", { class: "small muted" }, "不另外評級；評級看"), h("a", { class: "small", href: "#" + slug(c.branchOf) }, nameOf(c.branchOf)))
            : h("div", { class: "small muted" }, c.status === "custom" ? "數據待補" : "研究中，尚無合資格數據"),
          c.lane === "conditional" && reqHasEmblem(c.required) && c.status !== "branch" ? h("div", { class: "dreq" }, h("b", null, "需要"), reqIcons(c.required.filter((x) => x.type === "emblem")), h("span", { class: "small muted" }, reqText(c.required))) : null,
          c.heroAug ? h("div", { class: "dreq" }, h("b", null, "英雄增幅"), heroAugIco(c, 28), h("span", { class: "small muted" }, c.heroAug.name + (c.heroAug.desc ? "：" + c.heroAug.desc : ""))) : null,
          c.status === "ready" || c.status === "branch" || c.variantKind === "formula" ? dStats(c) : c.watch ? dStats(c, true) : null,
          c.custom && c.status === "ready" ? h("p", { class: "small muted", style: "margin:4px 0 0" }, c.tier ? "這套是巧克力自己加的，評級是巧克力給的。" : "這套是巧克力自己加的。") : null,
          // 2026-12-03：從某套的公式分出來、自己算一套的版面
          c.splitFrom && compById(c.splitFrom) ? h("p", { class: "small muted dsplit", style: "margin:4px 0 0" }, "從〈", h("a", { href: "#" + slug(c.splitFrom) + MAIN_SFX }, nameOf(c.splitFrom)), `〉的「${c.splitName || c.name}」公式分出來：這張盤場數夠多，自己評級。`) : null)));
    { const cp = heroCopy(c); if (cp) v.querySelector(".dhero-txt h2").after(cp); const tl = trLine(c); if (tl) v.querySelector(".dhero-txt").append(tl); }
    if (c.credit?.name) v.append(creditBox(c));
    if (c.status === "custom") {
      // 站主 2026-11-27「讓我在T度表上面可以加陣容」：加了就能排棋盤、放裝備，按「更新到正式站」直接上線；數據之後補
      const M = mainLevel(c);
      v.append(h("div", { class: "notice", style: "margin-top:16px" }, h("b", null, "巧克力自己加的陣容"),
        h("p", { class: "small", style: "margin:4px 0 0" }, "高手對局的數據還沒補上，先放棋盤和裝備；評級是巧克力自己給的。")));
      if (O.on && c.ownerNote) v.append(h("p", { class: "small" }, h("b", null, "站主說明（只有你看得到）："), c.ownerNote));
      const out = O.on ? section(`${M || edMainOf(c) ? edTitle(c) : "棋盤"}（站主編輯：站位、星級、裝備）`, h("div", { class: "stack" }, formulaOf(c) ? formulaLinks(c) : null, formulaTools(c), boardEditor(c), S19 ? plannerRow([], `${c.id}:lv${edMainOf(c) || M || 8}`, [], { ed: true }) : null))
        : formulaOf(c) ? section(`站位圖（${formulasOf(formulaOf(c)).length} 個公式，點上面切換）`, formulaArea(c))
        : M ? section(boardTitle(c, M), boardArea(c, M, true))
        : [h("div", { class: "row", style: "margin-top:12px" }, (c.units || []).map((k) => h("span", { class: "unit" }, icon("champion", k, "sm"), champName(k), k === c.carrier ? "（主C）" : "")))];
      if (out) v.append(...out);
      return;
    }
    // 轉職分支（站主 2026-11-06）照常顯示棋盤、裝備、升等；其他沒評級的陣容維持研究中說明
    // 站主 2026-11-06：研究中的陣容「直接給棋盤跟裝備」→ 有棋盤或推薦裝就照常顯示，連一個都沒有才放研究中說明
    const hasBody = levelsOf(c).some((lv) => boardOk(c, lv)) || [7, 6, 5].some((lv) => boardOk(c, lv)) || (c.itemModel || []).length;
    if (c.status !== "ready" && !c.variantKind && !hasBody) {
      v.append(h("div", { class: "notice", style: "margin-top:16px" }, h("b", null, "這套還在研究中"),
        h("p", { class: "small", style: "margin:4px 0 0" }, "高手玩的場數還不夠，先不提供棋盤、裝備與評級。")),
        c.required?.length ? h("p", { class: "small" }, "定義上的必要條件：", c.required.map((r) => r.text).join("、")) : null,
        h("p", { class: "small muted" }, `主要持裝輸出：${champName(c.carrier)}`));
      return;
    }
    // 改版推測：這套受哪些改動影響
    if (D.inference && c.patchImpact) v.append(h("div", { class: "pimpact small " + c.patchImpact.dir },
      h("b", null, `${D.inference.patch} 改動影響（推測）：`), impArrow(c), " ", c.patchImpact.notes.join("、"),
      c.patchImpact.tierFrom ? `；評級 ${c.patchImpact.tierFrom} → ${c.tier}` : ""));
    if (S19) { const hb = radHotBanner(c); if (hb) v.append(hb); }  // 站主 2026-12-15「有光裝特別強的也要在陣容飆出來」
    // 站主 2026-11-04：一句話選陣在「不順時轉哪套」上面；拿掉主C／副C／主坦那幾行（前排替換留著）
    const parts = [
      // 站主 2026-12-01「這種東西拿掉，明天就是正式服了」：陣容頁不再放「PBE 高手戰績」那一區（評級理由、名次分布、PBE 說明）；pbeBox 留著沒用到
      // 站主 2026-12-03「然後這邊可以刪掉了」：S19 正式上線，PBE 前用攻略網預測的那套（預測說明、標題下「預測」「lacasita 評 ○」）S19 一律不畫；資料裡的 pred 留著沒用到
      ...(c.pred && !c.pbe && !S19 ? [["S19 預測說明", "說明", predBox(c)]] : []),  // 站主 11/19：要跟 S18 一樣，有 PBE 戰績的就不放預測說明
      ["加分（拿到會更強）", "加分", bonusBox(c)],
      ["分支（拿到轉職或特定來牌時）", "分支", c.variants?.some((v) => v.status === "ready") ? h("div", { class: "small stack" },
        h("div", { class: "vlist" }, c.variants.filter((v) => v.status === "ready").map((v) => variantLine(v, c)))) : null],
      ["拿到轉職的時候，整張盤怎麼換", "有轉職的盤", S19 && !c.variantKind && c.status === "ready" ? embBox(c) : null],
      ["和主陣容比較", "和主陣容比較", c.baseOf?.length && !c.variantKind ? h("div", { class: "small stack" },
        h("p", null, "這個分支：", rangeLine(c)),
        ul(c.baseOf.map((b) => [h("a", { href: "#" + slug(b.id) }, b.name), "（主陣容）：", b.status === "ready" ? rangeLine(b) : "研究中"]))) : null],
      // 站主 2026-12-07 晚「還是以我排的為準好了…你排的當成參考讓我可以決定要不要換成你的」：主圖＝站主排的盤（跟以前一樣）；
      // 高手數據算的研究盤放 dataRef，只在預覽站多一區「研究盤（參考）」，站主工具開著時可以拖站位、按「換成這張」把它存成自己的盤
      ...(O.on ? [[`${edTitle(c)}（站主編輯：站位、星級、裝備）`, "棋盤", h("div", { class: "stack" }, formulaOf(c) ? formulaLinks(c) : null, c.variantKind && c.variantKind !== "formula" ? null : formulaTools(c), boardEditor(c), S19 ? plannerRow([], `${c.id}:lv${edMainOf(c) || mainLevel(c) || 8}`, [], { ed: true }) : null)]]
        : [formulaOf(c) ? [`站位圖（${formulasOf(formulaOf(c)).length} 個公式，點上面切換）`, "棋盤", formulaArea(c)]
          : mainLevel(c) ? [boardTitle(c, mainLevel(c)), "棋盤", boardArea(c, mainLevel(c), true)] : null]),
      ["這套是 84 還是 95", "84還是95", t5Box(c)],
      ["什麼時候強、上限怎麼做", "強勢期", powerBox(c)],
      ["小知識（跟這套有關的）", "小知識", S19 ? tipsFor(champsOnly(c.boards?.["lv" + (mainLevel(c) || 8)]?.units).map((u) => u.key), [...new Set((c.itemModel || []).slice(0, 4).flatMap((m) => m.builds?.[0]?.items || []))]) : null],
      D.preview ? dataRefSection(c) : null,
      ["前期過渡（3～6 等常放的牌）", "前期過渡", S19 ? transBox(c) : null],
      ["升等放什麼（各人口的棋子）", "升等", levelUpBox(c)],
      ["怎麼解鎖斯米奇（9 等開 9 個羈絆）", "解斯米奇", smeechBox(c)],
      ["斯米奇控轉職（第一個徽章怎麼控）", "控轉職", smeBox(c)],
      ["羈絆兌換表（每一檔會給什麼）", "兌換表", mechBox(c)],
      ["ILLBEATS 計算器（這套的分貝怎麼分）", "ILLBEATS", illbeatsBox(c)],
      ["前排替換", "前排替換", c.roles?.swap ? h("p", { class: "small" }, tx(`comp:${c.id}:roles.swap`, c.roles.swap)) : null],
      ["星級要求", "星級", ul((c.stars || []).map((s) => `${champName(s.key)}：${s.need}${s.note ? "（" + s.note + "）" : ""}`))],
      ["裝備（一般、神器、光明／特殊同區）", "裝備", itemArea(c.itemsFrom ? compById(c.itemsFrom) || c : c)],
      ["每件裝加多少（算給這套帶裝的）", "裝備加成", lbMini(c.itemsFrom ? compById(c.itemsFrom) || c : c)],
      ["神器排行（拿到哪個神器、給誰）", "神器", artsBox(c.itemsFrom ? compById(c.itemsFrom) || c : c)],
      ["光裝排行（拿到哪個光裝、給誰）", "光裝", S19 && D.radiants19 ? radsBox(c) : null],
      ["推薦增幅（高手實戰影片辨識）", "增幅", augBox(c)],
      ["各階段重點", "各階段", c.stages && !howOf(c) ? h("div", { class: "small stack" }, [["s2", "二階段"], ["s3", "三階段"], ["s4", "四階段"], ["late", "後期"]].map(([k, l]) => c.stages[k] ? h("p", null, h("b", null, l + "："), tx(`comp:${c.id}:stages.${k}`, c.stages[k])) : null)) : null],
      ["升等、抽牌、停手、追三與止損", "升等抽牌", c.tempo && !howOf(c) ? ul(Object.entries({ level: "升等", roll: "抽牌", stop: "停手", reroll3: "追三星", cutLoss: "止損轉陣" }).filter(([k]) => c.tempo[k]).map(([k, l]) => [`${l}：`, tx(`comp:${c.id}:tempo.${k}`, c.tempo[k])])) : null],
      ["同裝備、同來牌時的比較", "同裝比較", ul((c.compare || []).map((x) => [h("a", { href: "#" + slug(x.id) }, nameOf(x.id)), "：", x.when]))],
      ["普通局怎麼保名次", "保名次", ul(c.safeTop4)],
      ["大順風的吃雞上限與轉接成本", "吃雞上限", c.highroll ? h("p", { class: "small" }, c.highroll.ceiling, " ", c.highroll.cost) : null],
      ["常見失敗原因與避免方式", "失敗原因", ul((c.failures || []).map((f) => `${f.why} → ${f.avoid}`))],
      ["高手實戰對局（實況優先）", "實戰對局", c.vodCount || c.videos?.length ? casesBox(c) : null],
      ["近期有分的對戰紀錄（有時間軸的優先）", "對戰紀錄", c.caseCount ? matchBox(c) : null],
    ].filter((x) => x && x[2] != null && !(Array.isArray(x[2]) && !x[2].length));
    // 2026-12-24：盤面、怎麼玩、影片放最上面；其他分三個分頁，每個分頁自己的目錄（電腦在左邊，手機一排貼在分頁下面）
    const bi = parts.findIndex((x) => x[1] === "棋盤"), top = h("div", { class: "dtop" });
    const layout = h("div", { class: "dlayout" }), bar = h("div", { class: "dtabs", role: "tablist", "aria-label": "這套的詳細內容" });
    const grp = (x) => DGRP[x[1]] || "how", rest = parts.filter((_, i) => i !== bi).map((x, i) => [...x, i]);
    const narrow = () => !matchMedia("(min-width: 1100px)").matches, barH = () => bar.offsetHeight || 46;
    const built = {};
    const setH = () => { const sd = layout.querySelector(".dside"); document.documentElement.style.setProperty("--dtabh", barH() + "px"); document.documentElement.style.setProperty("--toch", (barH() + (narrow() && sd ? sd.offsetHeight : 0)) + "px"); };
    const go = (tab, short) => { show(tab, true); const x = rest.find((y) => y[1] === short); document.getElementById(x ? "sec-" + x[3] : "")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
    DTAB.go = go;
    function show(tab, user) {
      DTAB.cur = tab; bar.querySelectorAll("button").forEach((b) => { b.setAttribute("aria-selected", b.dataset.k === tab ? "true" : "false"); b.tabIndex = b.dataset.k === tab ? 0 : -1; });
      if (!built[tab]) {
        const xs = rest.filter((x) => grp(x) === tab), main = h("div", { class: "dmain" });
        const ic = c.itemsFrom ? compById(c.itemsFrom) || c : c;
        const it = ic.items?.top?.[0]?.key || (ic.itemModel || []).find((x) => x.role === "主C")?.builds?.[0]?.items?.[0] || (ic.itemModel || [])[0]?.bis?.[0];
        const toc = h("nav", { class: "toc", "aria-label": "這個分頁的段落" }, h("span", { class: "toc-h" }, "目錄"), xs.map(([, short, , n]) => { const key = short === "裝備";  // 站主 2026-11-07：裝備那顆要特別明顯
          return h("button", { type: "button", class: "tocb" + (key ? " tocb-key" : ""), "data-sec": "sec-" + n, onclick: () => { track("toc", short); document.getElementById("sec-" + n)?.scrollIntoView({ behavior: "smooth", block: "start" }); } }, key && it ? icon("item", it, "xs") : null, short); }));
        for (const [title, , content, n] of xs) {
          const out = section(title, content); if (!out) continue;
          const h3 = out.find((x) => x?.tagName === "H3") || out.find((x) => x?.querySelector?.("h3"))?.querySelector("h3");
          if (h3) h3.id = "sec-" + n;
          main.append(...out);
        }
        built[tab] = [h("aside", { class: "dside" }, toc), main, toc];
      }
      const [side, main, toc] = built[tab]; layout.replaceChildren(side, main); setH();
      if (user && bar.getBoundingClientRect().top <= (document.querySelector(".nav")?.offsetHeight || 56) + 2) layout.scrollIntoView({ block: "start" });
      spy([...main.querySelectorAll("h3[id]")], (id) => {
        let cur = null;
        toc.querySelectorAll(".tocb").forEach((b) => { const on = b.dataset.sec === id; b.setAttribute("aria-current", on ? "true" : "false"); if (on) cur = b; });
        if (cur && narrow() && toc.scrollWidth > toc.clientWidth + 2) toc.scrollTo({ left: Math.max(0, cur.offsetLeft - (toc.clientWidth - cur.offsetWidth) / 2), behavior: "smooth" });
      }, (document.querySelector(".nav")?.offsetHeight || 56) + barH() + (narrow() ? side.offsetHeight : 0) + 8);
    }
    if (bi >= 0) { const o = section(parts[bi][0], parts[bi][2]); if (o) top.append(...o); }
    const gs = gearStrip(c, go); if (gs) { const sp = !O.on && top.querySelector(".bwrap > .fxpanel"), bm = !O.on && top.querySelector(".bmain"); sp ? sp.prepend(gs) : bm ? bm.append(gs) : top.append(gs); }
    const b9 = board9(c); if (b9) top.append(b9);
    const pb = playBox(c); if (pb) top.append(h("h3", null, "怎麼玩這套"), pb);
    top.append(playVids(c)); v.append(top);
    const have = DTABS.filter(([k]) => rest.some((x) => grp(x) === k));
    if (!have.length) return;
    bar.append(...have.map(([k, t]) => h("button", { type: "button", role: "tab", "data-k": k, onclick: () => { track("dtab", k); show(k, true); }, onkeydown: (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const n = have[(have.findIndex((x) => x[0] === k) + d + have.length) % have.length][0]; show(n, true); bar.querySelector(`[data-k="${n}"]`).focus(); } }, t)));
    v.append(bar, layout);
    const same = DTAB.id === c.id && have.some(([k]) => k === DTAB.cur); DTAB.id = c.id;  // 站主改字重畫時留在原本的分頁
    show(same ? DTAB.cur : have[0][0], false);
  }
  // 捲動時標出目前看到的段落（首頁導覽列、攻略頁目錄共用）
  let SPY = null;  // 取消目前的追蹤
  function spy(targets, onChange, top = 72) {
    // 目前段落＝最後一個捲過「導覽列（＋窄螢幕目錄）下緣」的標題；在兩個標題中間的長段落也標得出來（站主 2026-11-06）
    SPY?.();
    if (!targets.length) return;
    let last = null, raf = 0;
    const f = () => {
      raf = 0;
      let cur = null;
      for (const t of targets) {
        if (!t.offsetParent && t.getClientRects().length === 0) continue;  // 隱藏中的段落（例如在攻略頁時的首頁區塊）
        if (t.getBoundingClientRect().top - top <= innerHeight * 0.25) cur = t; else if (cur) break;
      }
      if (cur && cur.id !== last) { last = cur.id; onChange(cur.id); }
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(f); };
    addEventListener("scroll", on, { passive: true });
    addEventListener("resize", on);
    SPY = () => { removeEventListener("scroll", on); removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
    f();
  }
  /* ---------- 小百科（站主 2026-11-05：「弄個小百科，裡面有所有的裝備跟增幅，放在索引最後面，
     裝備滑鼠移上去要能顯示是甚麼散件合的，也可以直接用散件搜索」） ---------- */
  const WK = { d: null, p: null, tab: S19 ? "units" : "items", sel: [], q: "", aq: "", tier: "all", open: null, uq: "", uopen: null, topen: null };
  const loadWiki = () => (WK.p ||= fetch(dataUrl("wiki.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => (WK.d = d)));
  const wkName = (k) => { const c = (D.gamedata.components || []).find((x) => x.key === k); return c ? (c.zh || c.en) : itemName(k); };
  // 站主 2026-12-25「幫世界巡迴算好幾-幾會給裝備，活火爐也要」：描述寫「N 場玩家戰鬥後」的增幅，照選的回合算出打完哪一回合給。
  // 回合表：每階段 x-4 是選秀、x-7 是打野怪（第 4 階段 4-7 寶龍），其他（x-1、x-2、x-3、x-5、x-6）是玩家戰鬥；選增幅的那一回合的戰鬥也算第 1 場
  const PVP_ROUNDS = [2, 3, 4, 5, 6, 7, 8].flatMap((st) => [1, 2, 3, 5, 6].map((r) => `${st}-${r}`));
  function augWhen(a) {
    const d = String(a.desc || "");
    const rep = /每(?:打)?\s*(\d+)\s*場玩家戰鬥/.exec(d), once = !rep && /(\d+)\s*(?:場|個)玩家戰鬥(?:回合)?後/.exec(d);
    const n = +(rep || once)?.[1];
    if (!n || !a.rounds?.length) return null;
    const rows = a.rounds.map((pick) => {
      const i0 = PVP_ROUNDS.indexOf(pick); if (i0 < 0) return null;
      const at = []; for (let k = n; i0 + k - 1 < PVP_ROUNDS.length && at.length < (rep ? 4 : 1); k += n) at.push(PVP_ROUNDS[i0 + k - 1]);
      if (!at.length) return null;
      return h("li", null, h("b", null, `${pick} 拿`), "：", rep ? [`打完 ${at[0]} 給第 1 個`, at.length > 1 ? `，之後 ${at.slice(1).join("、")}` : "", "…"] : `打完 ${at[0]} 給`,
        /立即/.test(d) ? "（拿的當下先給 1 個）" : "");
    }).filter(Boolean);
    if (!rows.length) return null;
    return h("div", { class: "aug-when xs" }, h("span", { class: "aug-when-h" }, "⏱ 什麼時候給："), h("ul", null, rows),
      h("span", { class: "muted" }, "x-4 選秀、x-7 打野怪不算玩家戰鬥；選增幅那回合的戰鬥算第 1 場，打完那場東西就會出現。"));
  }
  const AUG_TIERS = [["all", "全部"], ["1", "銀色"], ["2", "金色"], ["3", "稜鏡"], ["0", "特性與其他"]];
  const TIER_LB = { 1: "銀色", 2: "金色", 3: "稜鏡" };
  function recipeLine(it, size = "xs") {
    if (it.recipe?.length === 2) return h("span", { class: "wk-rec" }, icon("item", it.recipe[0], size), h("span", null, wkName(it.recipe[0])),
      h("span", { class: "plus", "aria-hidden": "true" }, "＋"), icon("item", it.recipe[1], size), h("span", null, wkName(it.recipe[1])));
    if (it.base) return h("span", { class: "wk-rec" }, icon("item", it.base, size), h("span", null, `${wkName(it.base)}升級成聖光版`));
    return h("span", { class: "wk-rec wk-norec" }, it.note || "不能合成");
  }
  function wkTip() { let t = $("#wk-tip"); if (!t) { t = h("div", { id: "wk-tip", role: "tooltip" }); t.hidden = true; document.body.append(t); } return t; }
  function showTip(el, it) {
    const t = wkTip(); t.textContent = "";
    t.append(h("b", null, wkName(it.key)), recipeLine(it, "sm"));
    t.hidden = false;
    const r = el.getBoundingClientRect(), w = t.offsetWidth, hh = t.offsetHeight;
    const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8));
    const y = r.top - hh - 8 < 8 ? r.bottom + 8 : r.top - hh - 8;
    t.style.left = x + "px"; t.style.top = y + "px";
  }
  const hideTip = () => { const t = $("#wk-tip"); if (t) t.hidden = true; };
  function wkItems() {
    const d = WK.d, box = h("div", { class: "wk-items" });
    const comps = d.components || [];
    const sel = WK.sel;
    const find = h("div", { class: "wk-find" },
      h("p", { class: "wk-find-h" }, h("b", null, "用散件找"), h("span", { class: "small muted" }, sel.length ? "再點一件看合出什麼；同一件點兩次也可以" : "點一件散件，看它能合出哪些裝備")),
      h("div", { class: "wk-comps", role: "group", "aria-label": "散件" }, comps.map((k) => h("button", { type: "button", class: "wk-comp" + (sel.includes(k) ? " on" : ""), "aria-pressed": sel.includes(k) ? "true" : "false",
        onclick: () => { WK.sel = sel.length >= 2 ? [k] : [...sel, k]; WK.open = null; track("wiki_comp", k); drawWiki(); } },
        icon("item", k, "sm"), h("span", null, wkName(k)), sel.filter((x) => x === k).length === 2 ? h("span", { class: "wk-x2" }, "×2") : null))),
      sel.length ? h("p", { class: "wk-picked" }, h("span", { class: "small" }, "已選："), sel.map((k, i) => [i ? h("span", { class: "plus" }, "＋") : null, h("b", null, wkName(k))]),
        h("button", { type: "button", class: "btn ghost", onclick: () => { WK.sel = []; WK.open = null; drawWiki(); } }, "清除")) : null);
    const q = h("input", { type: "search", class: "wk-q", placeholder: "搜尋裝備名稱", "aria-label": "搜尋裝備名稱", value: WK.q });
    q.addEventListener("input", () => { WK.q = q.value.trim(); WK.open = null; drawGroups(); });
    const groupsBox = h("div", { class: "wk-groups" });
    const has = (it, k) => (it.recipe || []).includes(k);
    const exact = (it) => it.recipe?.length === 2 && [...it.recipe].sort().join() === [...sel].sort().join();
    function tile(it) {
      const other = sel.length === 1 && it.recipe ? it.recipe[1 - it.recipe.indexOf(sel[0])] : null;
      return h("button", { type: "button", class: "wk-it" + (other ? " has-other" : "") + (WK.open === it.key ? " on" : ""), "aria-expanded": WK.open === it.key ? "true" : "false", "data-key": it.key,
        onmouseenter: (e) => showTip(e.currentTarget, it), onmouseleave: hideTip, onfocus: (e) => showTip(e.currentTarget, it), onblur: hideTip,
        onclick: () => { WK.open = WK.open === it.key ? null : it.key; hideTip(); drawGroups(); } },
        icon("item", it.key, "sm"), h("span", { class: "nm" }, wkName(it.key)),
        other ? h("span", { class: "wk-other" }, "＋", icon("item", other, "xs"), h("span", null, wkName(other))) : null);
    }
    function detail(it, g) {
      const use = (d.use || {})[it.key] || [];
      return h("div", { class: "wk-detail", role: "region", "aria-label": wkName(it.key) },
        h("div", { class: "wk-dh" }, icon("item", it.key, "md"), h("div", null, h("b", null, wkName(it.key)), h("p", { class: "small" }, recipeLine({ ...it, note: it.note || g.note }, "sm")))),
        use.length ? h("p", { class: "small" }, h("span", { class: "muted" }, "這些陣容的首選組合有它："), use.map((u, i) => [i ? "、" : "", h("a", { href: "#" + slug(u.c) }, `${champName(u.h)}（${nameOf(u.c)}）`)])) : null);
    }
    function drawGroups() {
      groupsBox.textContent = "";
      const term = WK.q;
      if (sel.length === 2) {
        const hit = d.groups.flatMap((g) => g.items.filter(exact).map((it) => ({ it, g })));
        groupsBox.append(h("div", { class: "wk-answer", role: "status" }, sel.map((k, i) => [i ? h("span", { class: "plus" }, "＋") : null, icon("item", k, "sm"), h("span", null, wkName(k))]),
          h("span", { class: "eq" }, "＝"), hit.length ? hit.map(({ it }) => [icon("item", it.key, "md"), h("b", null, wkName(it.key))]) : h("span", null, "合不出裝備")));
        for (const { it, g } of hit) groupsBox.append(detail(it, g));
        return;
      }
      let shown = 0;
      for (const g of d.groups) {
        let items = g.items;
        if (sel.length === 1) items = items.filter((it) => has(it, sel[0]));
        if (term) items = items.filter((it) => wkName(it.key).includes(term) || (it.recipe || []).some((k) => wkName(k).includes(term)));
        if (!items.length) continue;
        shown += items.length;
        const grid = h("div", { class: "wk-grid" }, items.map(tile));
        const open = items.find((it) => it.key === WK.open);
        groupsBox.append(h("div", { class: "wk-group" }, h("h3", null, g.label, h("span", { class: "wk-n" }, String(items.length))), g.note && !sel.length ? h("p", { class: "small muted wk-gnote" }, g.note) : null,
          grid, open ? detail(open, g) : null));
      }
      if (sel.length === 1) groupsBox.prepend(h("p", { class: "wk-answer small", role: "status" }, h("b", null, wkName(sel[0])), `可以合出 ${shown} 件；每件後面是另一個要的散件。`));
      if (!shown) groupsBox.append(h("p", { class: "empty small" }, "找不到符合的裝備，換個關鍵字或清除散件。"));
    }
    drawGroups();
    box.append(find, q, groupsBox);
    return box;
  }
  // 增幅圖示：一張精靈圖（icons/aug-sprite.webp），sp = 第幾格；框內 40px（44px 減 2px 邊框）
  function augIcon(a, sp) {
    const cls = "wk-ai t" + (a.tier || 0);
    if (!sp || a.sp == null) return h("span", { class: cls, "aria-hidden": "true" });
    return h("span", { class: cls + " sp", "aria-hidden": "true", style: augBg(a.sp, sp, 40, a.tier) });
  }
  function wkAugs() {
    const d = WK.d, box = h("div", { class: "wk-augs-box" });
    const q = h("input", { type: "search", class: "wk-q", placeholder: "搜尋增幅名稱或效果（例如：金錢、徽章、攻速）", "aria-label": "搜尋增幅", value: WK.aq });
    const listBox = h("div");
    const chips = h("div", { class: "tabs wk-tiers", role: "group", "aria-label": "增幅分級" }, AUG_TIERS.map(([k, l]) => h("button", { type: "button", "aria-pressed": WK.tier === k ? "true" : "false", class: "wk-tier t" + k,
      onclick: () => { WK.tier = k; drawWiki(); } }, l)));
    function drawList() {
      listBox.textContent = "";
      const term = WK.aq;
      const xs = d.augments.filter((a) => (WK.tier === "all" || String(a.tier || 0) === WK.tier) && (!term || a.name.includes(term) || a.desc.includes(term)));
      listBox.append(h("p", { class: "small muted wk-count" }, `共 ${xs.length} 個（只列 ${D.patch?.patch || "這個版本"} 會出現的增幅）`));
      listBox.append(h("ul", { class: "wk-augs" }, xs.map((a) => h("li", { class: "wk-aug" },
        augIcon(a, d.sprite),
        h("div", null,
          h("p", { class: "wk-an" }, h("b", null, a.name), h("span", { class: "tag wk-t t" + (a.tier || 0) }, TIER_LB[a.tier] || "特性／其他"), a.temp ? h("span", { class: "tag", title: "官方還沒翻成中文，先用本站翻的" }, "暫譯") : null),
          h("p", { class: "wk-ad small" }, a.desc),
          augWhen(a),
          a.for?.length ? h("p", { class: "xs wk-for" }, h("span", { class: "muted" }, "高手實況推薦："), a.for.map((u, i) => [i ? "、" : "", h("a", { href: "#" + slug(u.c) }, nameOf(u.c)), `（${u.s}）`])) : null)))));
      if (!xs.length) listBox.append(h("p", { class: "empty small" }, "找不到符合的增幅。"));
    }
    q.addEventListener("input", () => { WK.aq = q.value.trim(); drawList(); });
    drawList();
    box.append(h("div", { class: "wk-bar" }, chips, q), listBox);
    return box;
  }
  /* 棋子／羈絆（站主 2026-11-16：「小百科要再新增羈絆跟特性等等的說明還有所有的棋子的血量攻擊力等細節」） */
  const KIND_LB = { origin: "起源", class: "職業", unique: "獨特" };
  const trName = (k) => { const t = (WK.d?.traits || []).find((x) => x.key === k); return t ? t.zh : traitName(k); };
  const starVals = (xs) => (xs?.length ? xs.map((v) => (Math.round(v * 10) / 10).toString()).join(" / ") : null);
  // S19 解鎖條件（站主 2026-11-17：「s19小百科沒有寫解鎖條件」）：要解鎖的棋子格子上有鎖頭，點開寫條件；資料是 wiki.json 的 unit.unlock（build_s19 從試煉的 unlocks.json 併進來）
  const LOCK_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const lockIco = (cls) => { const e = h("span", { class: cls }); e.innerHTML = LOCK_SVG; return e; };
  const hasUnlocks = () => (WK.d?.units || []).some((u) => u.unlock);
  function wkUnlock(u) {
    if (u.unlock) return h("div", { class: "wk-unlock" },
      h("p", null, lockIco("wk-lk"), h("b", null, "解鎖條件："), u.unlock.text, u.unlock.temp ? h("span", { class: "tag unv" }, "暫譯") : null),
      h("p", { class: "xs muted" }, "要先達成這個條件才拿得到這隻。"),
      u.unlock.note ? h("p", { class: "xs muted" }, u.unlock.note) : null);
    return hasUnlocks() ? h("p", { class: "small muted wk-unlock-free" }, "不用解鎖，一開始就抽得到。") : null;
  }
  function wkUnitDetail(u) {
    const later = "—";
    const row = (l, v) => h("div", { class: "wk-st" }, h("span", { class: "wk-stl" }, l), h("b", null, v ?? later));
    return h("div", { class: "wk-detail wk-udetail", role: "region", "aria-label": u.zh },
      h("div", { class: "wk-dh" }, icon("champion", u.key, "md"), h("div", null,
        h("b", null, u.zh), u.nameStatus === "temp" ? h("span", { class: "tag unv" }, "暫譯") : null,
        h("p", { class: "small muted" }, `${u.cost} 費`, u.role ? `・${u.role}` : "", u.dmg ? `・${u.dmg}傷害` : ""),
        h("p", { class: "wk-utr tbgs" }, (u.traits || []).map((t) => traitBadge(t, null, { tag: "button", tip: trName(t) + "（點了看說明）", onclick: () => { FTIP.hide(); WK.tab = "traits"; WK.topen = t; drawWiki(); } }))))),
      wkUnlock(u),
      h("div", { class: "wk-stats" },
        row("生命（1/2/3 星）", starVals(u.hp)), row("物攻（1/2/3 星）", starVals(u.ad)), row("攻速", u.as != null ? String(u.as) : null),
        row("護甲", u.armor != null ? String(u.armor) : null), row("魔抗", u.mr != null ? String(u.mr) : null),
        row("射程", u.range != null ? `${u.range} 格` : null), row("法力（起始／上限）", u.mana?.length === 2 ? `${u.mana[0]} / ${u.mana[1]}` : null)),
      u.ability?.name || u.ability?.desc ? h("div", { class: "wk-abil" }, h("p", null, h("b", null, "技能："), u.ability.name || ""), h("p", { class: "small wk-pre" }, u.ability.desc || "")) : null);
  }
  /* 站主 2026-11-22「我滑鼠指上去站位或是點擊他的時候要顯示那個角色的技能跟數值還有解鎖條件」：棋盤上的棋子滑過／點一下 → 小卡（技能、數值、解鎖條件、這盤帶的裝備）。
     數值：S19 小百科只有 1 星，2、3 星照遊戲規則（生命、物攻每升一星 ×1.8）算。資料是 wiki.json（跟小百科同一份）。 */
  const UCARD = (() => {
    const t = h("div", { class: "ucard", role: "dialog", "aria-label": "棋子資料", hidden: "" }); let on = null, pin = false;
    const hide = () => { t.hidden = true; on = null; pin = false; };
    const stars = (v, mult) => (Array.isArray(v) ? v : v == null ? null : [v, v * mult, v * mult * mult]);
    const fmt = (xs, s) => (xs ? xs.map((v, i) => { const x = String(Math.round(v)); return i + 1 === s ? h("b", { class: "uc-cur" }, x) : x; }).flatMap((x, i) => (i ? [" / ", x] : [x])) : ["—"]);
    const body = (key, star, items) => {
      if (key === "__idol") return idolBody(star);
      const u = (WK.d?.units || []).find((x) => x.key === key);
      if (!u) return [h("b", null, champName(key)), h("p", { class: "small muted" }, "小百科還沒有這隻的資料。")];
      const row = (l, ...v) => h("div", { class: "uc-st" }, h("span", { class: "uc-stl" }, l), h("span", { class: "uc-stv" }, ...v));
      return [
        h("div", { class: "uc-h" }, icon("champion", key, "md"), h("div", null, h("b", null, u.zh || champName(key)), " ", starTag(star),
          h("div", { class: "xs muted" }, `${u.cost} 費`, u.role ? `・${u.role}` : ""), h("div", { class: "tbgs uc-tr" }, (u.traits || []).map((tk) => traitBadge(tk, null, { tip: trName(tk) }))))),
        u.unlock ? h("p", { class: "uc-lock small" }, lockIco("wk-lk"), h("b", null, "解鎖條件："), u.unlock.text, u.unlock.temp ? h("span", { class: "tag unv" }, "暫譯") : null) : null,
        h("div", { class: "uc-stats" },
          row("生命（1/2/3 星）", ...fmt(stars(u.hp, 1.8), star)), row("物攻（1/2/3 星）", ...fmt(stars(u.ad, 1.8), star)),
          row("攻速", u.as != null ? String(u.as) : "—"), row("射程", u.range != null ? `${u.range} 格` : "—"),
          row("護甲／魔抗", `${u.armor ?? "—"} / ${u.mr ?? "—"}`), row("法力", u.mana?.length === 2 ? `${u.mana[0]} / ${u.mana[1]}` : "—")),
        u.ability?.name || u.ability?.desc ? h("div", { class: "uc-ab" }, h("p", null, h("b", null, "技能："), u.ability.name || ""), h("p", { class: "small wk-pre" }, u.ability.desc || "")) : null,
        items.length ? h("p", { class: "small uc-it" }, h("b", null, "這盤帶："), items.map((k) => h("span", { class: "uc-iti" }, icon("item", k, "xs"), itemName(k)))) : null];
    };
    // 煉獄偶像（遊戲資料：MetaTFT lookups TFTSet19_pbe 的 TFT19_Demonvision_InfernalIdol＋搖滾樂羈絆 CT_DemonVision19，2026-11-22 抓）
    const IDOL = { ad: [40, 60, 90, 135], slam: [50, 75, 115, 175], slamHeal: [30, 50, 75, 100], blast: [null, null, 450, 600], blastHeal: [null, null, 200, 275] };
    const idolBody = (star) => {
      const i = Math.min(4, Math.max(1, star)) - 1, sv = (xs) => xs.map((v, k) => (v == null ? "—" : k === i ? h("b", { class: "uc-cur" }, String(v)) : String(v))).flatMap((x, k) => (k ? [" / ", x] : [x]));
      const row = (l, ...v) => h("div", { class: "uc-st" }, h("span", { class: "uc-stl" }, l), h("span", { class: "uc-stv" }, ...v));
      return [
        h("div", { class: "uc-h" }, h("span", { class: "ico md" }, h("img", { src: "icons/s19/idol.webp", alt: "", width: 48, height: 48 })), h("div", null, h("b", null, "煉獄偶像（厄薩斯）"), " ", starTag(i + 1),
          h("div", { class: "xs muted" }, "搖滾樂 3 召喚・近戰坦・佔一格、不算人口"), h("div", { class: "tbgs uc-tr" }, traitBadge(ROCK, null, { tip: trName(ROCK) })))),
        h("p", { class: "small uc-lock" }, h("b", null, "怎麼升星："), "搖滾樂 3／4／5／7 → 1／2／3／4 星。生命會跟著我方搖滾樂英雄的總星數變高。"),
        h("div", { class: "uc-stats" }, row("物攻（1/2/3/4 星）", ...sv(IDOL.ad)), row("攻速", "0.7"), row("護甲／魔抗", "60 / 60"), row("射程", "1 格"), row("法力", "10 / 70"), row("生命", "350 起，隨搖滾樂英雄星數增加")),
        h("div", { class: "uc-ab" }, h("p", null, h("b", null, "技能：地獄煞星")),
          h("p", { class: "small" }, "被動：每第 3 次普攻變成猛擊，對直線上的敵人造成 ", ...sv(IDOL.slam), " 物理傷害，並回復 ", ...sv(IDOL.slamHeal), " 生命。"),
          h("p", { class: "small" }, "搖滾樂 5 起（3 星以上）：施放技能時發射巨大光束，穿過最多敵人的方向，造成 ", ...sv(IDOL.blast), " 魔法傷害（每多打到一個敵人傷害少 40%），並回復 ", ...sv(IDOL.blastHeal), " 生命。"),
          h("p", { class: "small" }, "搖滾樂 4：回復搖滾樂英雄造成傷害 10% 的生命。搖滾樂 7：每 3 秒 2 道閃電打附近敵人，重複搖滾樂英雄造成傷害的 18%（魔法傷害）。"))];
    };
    const place = (el) => {
      // 上面放得下放上面、不然放下面；上下都放不下（卡片比較長）就放左右，不要蓋住棋子
      const r = el.getBoundingClientRect(), w = t.offsetWidth, hh = t.offsetHeight, clampX = (x) => Math.max(6, Math.min(innerWidth - w - 6, x)), clampY = (y) => Math.max(6, Math.min(innerHeight - hh - 6, y));
      let x, y;
      if (r.top - hh - 8 >= 6) { x = clampX(r.left + r.width / 2 - w / 2); y = r.top - hh - 8; }
      else if (r.bottom + 8 + hh <= innerHeight - 6) { x = clampX(r.left + r.width / 2 - w / 2); y = r.bottom + 8; }
      else if (r.right + 8 + w <= innerWidth - 6) { x = r.right + 8; y = clampY(r.top + r.height / 2 - hh / 2); }
      else if (r.left - 8 - w >= 6) { x = r.left - 8 - w; y = clampY(r.top + r.height / 2 - hh / 2); }
      else { x = clampX(r.left + r.width / 2 - w / 2); y = r.bottom + 8 > innerHeight / 2 ? 6 : clampY(r.bottom + 8); }   // 手機：放在另一半的畫面
      t.style.left = x + "px"; t.style.top = y + "px";
    };
    const show = (el) => {
      if (!t.isConnected) document.body.append(t);
      on = el; const key = el.dataset.ckey, star = +el.dataset.cstar || 1, items = (el.dataset.citems || "").split(",").filter(Boolean);
      const draw = () => { if (on !== el) return; t.replaceChildren(...body(key, star, items).filter(Boolean)); t.hidden = false; place(el); };
      if (WK.d) draw(); else { t.replaceChildren(h("p", { class: "small muted" }, "載入中…")); t.hidden = false; place(el); loadWiki().then(draw); }
    };
    const tgt = (e) => e.target?.closest?.(".board:not(.edit) [data-ckey], .fxpanel:not(.editing) [data-ckey]");
    const fine = matchMedia("(hover: hover)").matches;
    document.addEventListener("mouseover", (e) => { if (!fine || pin) return; const el = tgt(e); if (el) { if (on !== el) show(el); } else if (on && !t.contains(e.target)) hide(); });
    document.addEventListener("click", (e) => {
      const el = tgt(e);
      if (el) { if (pin && on === el) hide(); else { show(el); pin = true; } return; }
      if (on && !t.contains(e.target)) hide();
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && on) hide(); if ((e.key === "Enter" || e.key === " ") && tgt(e)) { e.preventDefault(); show(tgt(e)); pin = true; } });
    addEventListener("scroll", () => { if (on && !pin) hide(); else if (on) place(on); }, { passive: true }); addEventListener("resize", () => on && hide());
    return { hide };
  })();
  function wkUnits() {
    const d = WK.d, box = h("div", { class: "wk-units" });
    const q = h("input", { type: "search", class: "wk-q", placeholder: "搜尋棋子或羈絆名稱", "aria-label": "搜尋棋子", value: WK.uq });
    const list = h("div");
    const draw = () => {
      list.textContent = "";
      const term = WK.uq;
      const xs = (d.units || []).filter((u) => !term || u.zh.includes(term) || (u.en || "").toLowerCase().includes(term.toLowerCase()) || (u.traits || []).some((t) => trName(t).includes(term)));
      const costs = [...new Set(xs.map((u) => u.cost))].sort((a, b) => a - b);
      for (const cost of costs) {
        const us = xs.filter((u) => u.cost === cost);
        const open = us.find((u) => u.key === WK.uopen);
        list.append(h("div", { class: "wk-group", "data-cost": cost }, h("h3", null, `${cost} 費`, h("span", { class: "wk-n" }, String(us.length))),
          h("div", { class: "wk-grid wk-ugrid" }, us.map((u) => h("button", { type: "button", class: "wk-it" + (WK.uopen === u.key ? " on" : "") + (u.unlock ? " locked" : ""), "aria-expanded": WK.uopen === u.key ? "true" : "false",
            onclick: () => { WK.uopen = WK.uopen === u.key ? null : u.key; track("wiki_unit", u.key); draw(); } },
            icon("champion", u.key, "sm"), h("span", { class: "nm" }, u.zh, u.unlock ? h("span", { class: "sr-only" }, "（要解鎖）") : null), u.unlock ? lockIco("wk-lockb") : null))),
          open ? wkUnitDetail(open) : null));
      }
      if (!xs.length) list.append(h("p", { class: "empty small" }, "找不到符合的棋子。"));
      const el = WK.uopen && list.querySelector(".wk-udetail");
      if (el && WK.scrollTo) { WK.scrollTo = false; requestAnimationFrame(() => el.scrollIntoView({ block: "nearest" })); }
    };
    q.addEventListener("input", () => { WK.uq = q.value.trim(); draw(); });
    draw();
    box.append(h("div", { class: "wk-bar" }, q,
        hasUnlocks() ? h("p", { class: "small wk-unlock-legend" }, lockIco("wk-lk"), `有鎖頭的 ${d.units.filter((u) => u.unlock).length} 隻要先解鎖，點棋子看條件。`) : ""),
      d.units?.some((u) => u.hp?.length) ? "" : h("p", { class: "notice small" }, d.statsNote || "這一季的基礎數值還沒有資料。"), list,
      d.units?.some((u) => u.hp?.length) && d.starNote ? h("p", { class: "small muted" }, d.starNote) : "");
    return box;
  }
  function wkTraits() {
    const d = WK.d, box = h("div", { class: "wk-traits" });
    for (const kind of ["origin", "class", "unique"]) {
      const ts = (d.traits || []).filter((t) => (t.kind || "origin") === kind);
      if (!ts.length) continue;
      box.append(h("div", { class: "wk-group" }, h("h3", null, KIND_LB[kind], h("span", { class: "wk-n" }, String(ts.length))),
        h("div", { class: "wk-tlist" }, ts.map((t) => h("div", { class: "wk-tr" + (WK.topen === t.key ? " on" : ""), id: "wk-t-" + t.key.replace(/[^A-Za-z0-9-]/g, "") },
          h("div", { class: "wk-trh" }, h("span", { class: "tbg t-plain", "aria-hidden": "true" }, h("span", { class: "tbg-hex" }, traitIco(t.key, 18) || h("i", { class: "tbg-txt" }, t.zh.slice(0, 1)))), h("b", null, t.zh), t.nameStatus === "temp" ? h("span", { class: "tag unv" }, "暫譯") : null,
            t.en && t.en !== t.zh ? h("span", { class: "xs muted" }, t.en) : null,
            h("span", { class: "wk-bps" }, (t.breakpoints || []).map((n) => h("span", { class: "wk-bp" }, String(n))))),
          t.desc ? h("p", { class: "small wk-pre" }, t.desc) : null,
          t.levelsNote ? h("p", { class: "xs muted" }, t.levelsNote) : null,
          t.levels?.length ? h("ul", { class: "wk-lv small" }, t.levels.filter((l) => l.text).map((l) => h("li", null, l.n != null ? h("b", { class: "wk-bp" }, String(l.n)) : null, h("span", { class: "wk-pre" }, l.text)))) : null,
          h("div", { class: "wk-mem" }, (t.units || []).map((k) => h("button", { type: "button", class: "wk-memb", title: champName(k), "aria-label": champName(k),
            onclick: () => { WK.tab = "units"; WK.uopen = k; WK.uq = ""; WK.scrollTo = true; drawWiki(); } }, icon("champion", k, "xs")))))))));
    }
    if (WK.topen) requestAnimationFrame(() => { document.getElementById("wk-t-" + WK.topen.replace(/[^A-Za-z0-9-]/g, ""))?.scrollIntoView({ block: "nearest" }); WK.topen = null; });
    return box;
  }
  // 站主 2026-11-09：「小百科裡面幫我放甚麼時候更新新版本，要用台灣時間來算」
  // 官方時間表是美西日期；台服在美西更新日的隔天（台灣時間）上線。現在／下一版用台灣今天的日期判斷，不用等重建網站。
  function wkSchedule(sc) {
    const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
    const ps = sc.patches;
    const cur = [...ps].reverse().find((x) => x.tw <= today);
    const nexts = ps.filter((x) => x.tw > today);
    const nx = nexts[0];
    const days = nx ? Math.round((Date.parse(nx.tw) - Date.parse(today)) / 864e5) : null;
    const seenTxt = (x) => x?.seen ? `（台服 ${+x.seen.slice(5, 7)}/${+x.seen.slice(8, 10)} ${x.seen.slice(11, 16)} 就有人在打新版本）` : "";
    // 2026-12-22：收成一行（現在哪一版、下一版哪天），時間怎麼算的點開看
    return h("details", { class: "wk-sched" }, h("summary", null,
        cur ? h("span", null, "現在 ", h("b", null, cur.patch), `　${cur.twLabel}上線`) : null,
        nx ? h("span", null, "下一版 ", h("b", null, `${nx.patch}　${nx.twLabel}`), days === 0 ? "　今天" : `　還有 ${days} 天`, nx.note ? h("span", { class: "tag" }, nx.note) : null)
          : h("span", { class: "muted" }, "下一版官方還沒公布日期")),
      h("div", { class: "in small" },
        cur && seenTxt(cur) ? h("p", null, `${cur.patch}${seenTxt(cur)}`) : null,
        nexts.length > 1 ? h("ul", { class: "wk-later" }, nexts.slice(1).map((x) => h("li", null, `${x.patch}：${x.twLabel}`, x.note ? `　${x.note}` : ""))) : null,
        h("p", { class: "muted" }, `以上都是台灣時間。官方時間表用美國西岸日期（例：${(nx || cur).patch} 是美西 ${(nx || cur).ptLabel}），台服是隔天維護後上線；官方延期會在 48 小時內公告。`,
          sc.source ? h("a", { href: sc.source.split(" ").pop(), target: "_blank", rel: "noopener" }, "官方時間表") : null)));
  }
  /* 小知識（站主 2026-11-30：「tft裡面獎勵的價值多少，做到小百科裡面，比如完整鐵砧等於多少錢一個散件等於多少錢，還有類似的小知識也一並做到小百科裡面」）
     wiki.json 的 tips：values（約值多少金幣）、orbs（寶珠面額）、sections（經濟、經驗、商店機率…）、sources。 */
  function tipOn(k) {
    document.querySelectorAll(".wk-tip-chip").forEach((c, i) => { const a = i === k; if (c.classList.contains("on") !== a) { c.classList.toggle("on", a);
      if (a) { const nav = c.parentNode; nav.scrollTo({ left: c.offsetLeft - nav.clientWidth / 2 + c.clientWidth / 2, behavior: "smooth" }); } } });
  }
  function wkTips() {
    const t = WK.d.tips; const sureCls = { "高": "hi", "中": "mid", "低": "lo" };
    const tbl = (head, rows) => h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t" }, h("thead", null, h("tr", null, head.map((x) => h("th", null, x)))),
      h("tbody", null, rows.map((r) => h("tr", null, r.map((x) => h("td", null, x)))))));
    // 站主 2026-11-30「這些小知識都加個小標題然後捲的時候會動然後可以一鍵按一下跳過去」：上面一排小標題跟著捲（sticky），點了跳到那段，捲到哪段就亮哪個
    const parts = []; const val = [["獎勵值多少金幣", () => [h("p", { class: "small" }, t.valueIntro),
      h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t wk-tip-v" },
        h("thead", null, h("tr", null, h("th", null, "獎勵"), h("th", null, "約值"), h("th", null, "準不準"), h("th", null, "說明"))),
        h("tbody", null, t.values.map((v) => h("tr", null,
          h("td", null, h("b", null, v.name), v.alias ? h("span", { class: "xs muted" }, `（${v.alias}）`) : null),
          h("td", { class: "wk-tip-g" }, `${v.gold} 金`),
          h("td", null, h("span", { class: "wk-sure " + (sureCls[v.sure] || "") }, v.sure)),
          h("td", { class: "small" }, v.note || "")))))), srcLine(t.valuesSrc)]]];
    // 站主 2026-12-24「雲頂大數據 信息差…都要放到小知識裡面，確保每一條都有」
    if (S19) parts.push(["遊戲沒寫的細節", () => { const list = h("ul", { class: "tips19 all" }), K = [["all", "全部"], ["learn", "必學"], ["diff", "手機版不同"], ["fix", "修好了"], ["myth", "謠言"]], bar = h("div", { class: "st-line" });
      const draw = () => { const xs = tips19().filter((x) => (WK.tk || "all") === "all" || x.k === WK.tk).sort((a, b) => TKO[a.k] - TKO[b.k]); list.replaceChildren(...xs.map(tipCard)); bar.replaceChildren(segCtl("小知識種類", K, WK.tk || "all", (k) => { WK.tk = k; draw(); }), h("span", { class: "small muted" }, `${xs.length} 條`)); };
      draw(); return [h("p", { class: "small" }, "機制細節、剛修好的 bug、陸服手機版跟我們不一樣的地方。陸服攻略很多是手機版的，看到標「不同」的就別直接照抄。"), bar, list, tipSrc()]; }]);
    if (S19) parts.push(["解鎖棋子的機率", () => [unlockTip()]]);
    parts.push(...val);
    if (t.orbs?.length) parts.push(["寶珠面額", () => [tbl(["寶珠", "什麼時候", "值多少"], t.orbs.map((o) => [o.name, o.stage, `${o.gold} 金`])), srcLine(t.orbsSrc)]]);
    for (const sec of (t.sections || []).filter((x) => !(S19 && x.title === "解鎖棋子的機率"))) parts.push([sec.title, () => [sec.table ? tbl(sec.table.head, sec.table.rows) : h("dl", { class: "wk-tip-dl" }, sec.rows.map((r) => [h("dt", null, r.k), h("dd", null, r.v)])), srcLine(sec.src)]]);
    const chips = parts.map(([title], i) => h("button", { type: "button", class: "wk-tip-chip", "data-i": i, onclick: () => {
      tipOn(i); WK.tipHold = Date.now() + 900;   // 平滑捲動途中不要被捲動事件改亮別顆
      document.getElementById("wk-tip-" + i)?.scrollIntoView({ behavior: "smooth", block: "start" }); track("wiki_tip", title); } }, title));
    const nav = h("nav", { class: "wk-tip-nav", "aria-label": "小知識目錄" }, chips);
    const secs = parts.map(([title, body], i) => h("section", { class: "wk-tip-sec", id: "wk-tip-" + i }, h("h3", null, title), body()));
    const root = h("div", { class: "wk-tips" }, nav, secs,
      t.caveat ? h("p", { class: "small muted wk-tip-cv" }, t.caveat) : null,
      t.sources?.length ? h("p", { class: "xs muted wk-src" }, "資料來源：", t.sources.map((x, i) => [i ? "、" : "", h("a", { href: x.url, target: "_blank", rel: "noopener" }, x.name)])) : null);
    // 捲到哪段就亮哪個小標題：看哪一段的標題已經捲過目錄下緣（最後一個捲過的就是現在這段），捲到頁底亮最後一段；亮的那顆自動捲進目錄看得到的地方
    if (!WK.tipScroll) {
      WK.tipScroll = () => {
        const nav = document.querySelector(".wk-tip-nav"); if (!nav) return;
        if (Date.now() < (WK.tipHold || 0)) return;
        const line = nav.getBoundingClientRect().bottom + 24;
        const ss = [...document.querySelectorAll(".wk-tip-sec")];
        let k = 0; ss.forEach((x, i) => { if (x.getBoundingClientRect().top <= line) k = i; });
        if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && ss.length && ss[ss.length - 1].getBoundingClientRect().top < innerHeight) k = ss.length - 1;
        tipOn(k);
      };
      addEventListener("scroll", () => requestAnimationFrame(WK.tipScroll), { passive: true });
    }
    setTimeout(WK.tipScroll, 0);
    chips[0]?.classList.add("on");
    return root;
  }
  /* 表格與機率（站主 2026-12-05：「metatft 表格、littlebuddybot 真實傷害掉落表這兩個網站有很多資料…跟羈絆有關的比如超流行跟 true damage 都要放在陣容詳情裡面，他的都要收錄在小百科裡面」）
     資料：wiki.json 的 tables（tools_tables/build_tables.py；Little Buddy Bot 19.1b ＋ MetaTFT 獨有的野怪掉落、河蟹派對、稜鏡巡演）。
     格子內容是 token：t 文字、br 換行、c 棋子、i 裝備、tr 羈絆、a 增幅、g 其他獎勵（金幣、散件…）；n 數量、s 星級、lock 要解鎖。 */
  // 資料來源一行（站主 2026-12-06「那些圖表資料來源要註明是從哪來的」）：兩個網站都有的表兩個都列
  const srcLine = (list) => list?.length ? h("p", { class: "xs muted tq-src" }, "資料來源：", list.map((x, i) => [i ? "、" : "", h("a", { href: x.u || x.url, target: "_blank", rel: "noopener" }, x.n || x.name)])) : null;
  function tbTok(t) {
    if (t.br) return h("br");
    if (t.t != null) return h("span", { class: "tq-x" }, t.t);
    const tail = [t.s ? h("span", { class: "tq-star", "aria-label": `${t.s} 星` }, "★".repeat(t.s)) : null, t.n ? h("b", { class: "tq-n" }, `×${t.n}`) : null,
      t.lock ? h("span", { class: "tq-lock", title: "要先解鎖", "aria-label": "要先解鎖" }, "🔒") : null];
    if (t.c) return h("span", { class: "tq-u" }, icon("champion", t.c, "xs"), h("span", null, champName(t.c)), tail);
    if (t.i) return h("span", { class: "tq-u" }, icon("item", t.i, "xs"), h("span", null, t.z || itemName(t.i)), tail);
    if (t.tr) return h("span", { class: "tq-u" }, traitIco(t.tr, 18), h("span", null, traitName(t.tr)), tail);
    if (t.a) return h("span", { class: "tq-u tq-aug" }, h("span", null, t.z || t.a), tail);
    return h("span", { class: "tq-u tq-g" }, h("span", null, t.g), tail);
  }
  // 照原圖座標排的表（站主 2026-12-06「你這種完全亂掉了，看能不能弄成圖比較好看」）：一列一列畫，每格照原圖的位置和寬度，圖示不寫名字（滑過去看）
  const TQ_SHORT = { "初級英雄複製裝置": "初級複製器", "小小英雄複製裝置": "小複製器", "英雄複製裝置": "複製器", "裝備移除器": "移除器", "黃金裝備移除器": "金移除器",
    "完整道具鐵砧": "成裝鐵砧", "聖光幸運道具寶箱": "聖光寶箱", "幸運道具寶箱": "幸運寶箱", "傑作升級道具": "傑作升級", "隨機成裝": "成裝", "隨機徽章": "徽章", "聖光裝備": "聖光裝" };
  function tqCompact(t) {
    if (t.br) return null;
    if (t.t != null) return h("span", { class: "tq-x" }, t.t);
    const tail = [t.s ? h("span", { class: "tq-star" }, "★".repeat(t.s)) : null, t.n ? h("b", { class: "tq-n" }, `×${t.n}`) : null, t.lock ? h("span", { class: "tq-lock", title: "要先解鎖" }, "🔒") : null];
    if (t.c) return h("span", { class: "tq-ic", title: champName(t.c) }, icon("champion", t.c, "xs"), tail);
    if (t.i) return h("span", { class: "tq-ic", title: t.z || itemName(t.i) }, icon("item", t.i, "xs"), tail);
    if (t.tr) return h("span", { class: "tq-ic", title: traitName(t.tr) }, traitIco(t.tr, 20), tail);
    const m = /^(\d) 費棋子$/.exec(t.g || "");
    if (m) return h("span", { class: "tq-ic", title: t.g }, h("span", { class: "tq-cost c" + m[1] }, m[1] + "費"), tail);
    if (t.g === "金幣") return h("span", { class: "tq-ic", title: "金幣" }, h("span", { class: "tq-gold" }, "金"), tail);
    const full = t.z || t.g || t.a, short = TQ_SHORT[full] || full;
    return h("span", { class: "tq-ic", title: short !== full ? full : null }, h("span", { class: t.a ? "tq-chip tq-aug" : "tq-chip" }, short), tail);
  }
  function tqGraph(gr) {
    const box = h("div", { class: "tq-gr", style: `--W:${gr.W}` },
      gr.rows.map((r) => {
        if (r.c.length === 1 && r.c[0].w > gr.W * 0.6 && r.c[0].v.every((t) => t.t != null || t.br)) return h("div", { class: "tq-gh" }, r.c[0].v.map(tqCompact));
        let end = 0;
        return h("div", { class: "tq-gl" }, r.c.map((c) => {
          const gap = Math.max(0, c.x - end); end = c.x + c.w;
          const pct = c.v.length === 1 && c.v[0].t != null && /%$/.test(c.v[0].t) ? parseFloat(c.v[0].t.replace(/^\./, "0.")) : null;
          return h("div", { class: "tq-gc" + (c.h ? " h" : "") + (pct != null ? " pct" : ""), style: `margin-left:calc(var(--k) * ${gap}px);width:calc(var(--k) * ${c.w}px)` + (pct != null ? `;--p:${Math.min(1, pct / 30)}` : "") }, c.v.map(tqCompact));
        }));
      }));
    const fit = () => { const cw = box.parentElement?.clientWidth || 600; box.style.setProperty("--k", Math.max(1, Math.min(1.6, (cw - 4) / gr.W)).toFixed(3)); };
    box.style.setProperty("--k", "1");
    requestAnimationFrame(fit); if (window.ResizeObserver) new ResizeObserver(fit).observe(document.body);
    return h("div", { class: "tq-grw" }, box);
  }
  // 站主 2026-12-10「你這個是或者還是全部獎勵都有，你要分清楚欸」：格子 or:1＝隨機給其中一個（標籤＋「或」＋每個的機率 p），all:1＝全部一起給（用「＋」連）
  function tbCellBody(c) {
    const toks = c.v.map((t) => { const el = tbTok(t); return t.p ? h("span", { class: "tq-opt" }, el, h("span", { class: "tq-p" }, t.p)) : el; });
    if (c.or) return [h("span", { class: "tq-orb" }, "隨機給 1 個"), toks.map((el, i) => [i ? h("span", { class: "tq-or" }, "或") : null, el])];
    if (c.all && toks.length > 1) return toks.map((el, i) => [i ? h("span", { class: "tq-and" }, "＋") : null, el]);
    return toks;
  }
  function tbFig(blocks) {
    return h("div", { class: "tq-fig" }, blocks.map((b) => b.gr ? tqGraph(b.gr) : b.tx ? h("p", { class: "tq-note small" }, b.tx.map(tbTok))
      : h("div", { class: "wk-tip-tw" }, h("table", { class: "wk-tip-t tq-t" }, h("tbody", null, b.tb.map((r) => h("tr", { class: r.some((c) => c.or) ? "tq-orrow" : null }, r.map((c) =>
          h(c.h ? "th" : "td", c.cs ? { colspan: c.cs } : null, h("span", { class: "tq-cell" }, tbCellBody(c)))))))))));
  }
  function tbAugIcons(t) {
    const base = String(t.title || "").replace(/增幅.*$/, "").replace(/\s+/g, "");
    if (!base || !WK.d?.augments || !/增幅/.test(t.title || "")) return null;
    const as = WK.d.augments.filter((a) => String(a.name || "").replace(/\s+/g, "").startsWith(base)).slice(0, 3);
    return as.length ? h("span", { class: "tq-aug" }, as.map((a) => augIcon(a, WK.d.sprite))) : null;
  }
  const tbTable = (t, open) => h("details", { class: "tq-one", id: "tq-" + t.id, open: open || null,
      ontoggle: (e) => { if (e.target.open) track("wiki_table", t.id); } },
    // 站主 2026-12-06「小百科這邊要用圖不然很難找」：增幅的表格標題前面放那個增幅（I/II/III 都放）的圖示
    h("summary", null, tbAugIcons(t), h("b", null, t.title), t.traits ? h("span", { class: "tq-trs" }, t.traits.map((k) => traitIco(k, 16))) : null),
    t.figs.map(tbFig), srcLine(t.srcs || (t.src ? [{ n: "原始表格", u: t.src }] : [])));
  function wkTables() {
    const T = WK.d.tables; WK.tbg ||= T.groups[0].id;
    const g = T.groups.find((x) => x.id === WK.tbg) || T.groups[0];
    return h("div", { class: "tq-wrap" }, h("p", { class: "small" }, T.intro),
      h("div", { class: "tabs tq-gtabs", role: "tablist", "aria-label": "表格分類" }, T.groups.map((x) => h("button", { type: "button", role: "tab", "aria-selected": x.id === g.id ? "true" : "false",
        onclick: () => { WK.tbg = x.id; drawWiki(); } }, `${x.name} ${x.tables.length}`))),
      h("div", { class: "tq-list" }, g.tables.map((t) => tbTable(t, false))),
      h("p", { class: "xs muted wk-src" }, `版本 ${T.patch}。資料來源：`, T.sources.map((x, i) => [i ? "、" : "", h("a", { href: x.url, target: "_blank", rel: "noopener" }, x.name)])));
  }
  // 陣容詳情：盤上有開到的羈絆，有兌換／掉落表的就放進來（True Damage、超流行、合作、8-Bit、逆命）
  function mechBox(c) {
    if (!S19 || !c?.boards) return null;
    const cnt = {};
    for (const b of Object.values(c.boards)) {
      const m = {};
      for (const u of b?.units || []) {
        if (!u?.key) continue;
        new Set([...(CH[u.key]?.traits || []), ...(u.items || []).map((it) => it.endsWith("Emblem") ? it.slice(0, -6) : null).filter(Boolean)]).forEach((k) => { m[k] = (m[k] || 0) + 1; });
      }
      for (const [k, n] of Object.entries(m)) cnt[k] = Math.max(cnt[k] || 0, n);
    }
    const on = new Set(activeTraits(cnt).map((t) => t.k));
    const MECH = ["TrueDamage", "Hyperpop", "Collab", "8Bit", "Tango"];
    // 站主 2026-12-16「五離子的陣容裡面要有7離子的獎勵表格」：盤上開到 5 離子以上就放 7 離子的獎勵表
    const ion5 = (cnt.IonicSpark || 0) >= 5;
    if (!MECH.some((k) => on.has(k)) && !ion5) return null;
    const box = h("div", { class: "small stack tq-mech" }, h("p", { class: "muted" }, "載入中…"));
    loadWiki().then(() => {
      box.textContent = "";
      // ILLBEATS 混音器表不放這裡（陣容頁直接有 ILLBEATS 計算器）；離子火花的表只給 5 離子以上
      const list = (WK.d?.tables?.groups || []).flatMap((g) => g.tables).filter((t) => t.id !== "illbeats-mixer" &&
        (t.traits?.includes("IonicSpark") ? ion5 : t.traits?.some((k) => MECH.includes(k) && on.has(k))));
      if (!list.length) { box.closest(".block")?.remove(); return; }
      box.append(h("p", null, "這套會開到的羈絆，兌換或掉落會給什麼（點開看）："), ...list.map((t, i) => tbTable(t, i === 0)));
    });
    return box;
  }
  function drawWiki() {
    const sec = $("#wiki-sec"); if (!sec) return;
    const body = sec.querySelector(".wk-body"); body.textContent = "";
    if (!WK.d) { body.append(h("p", { class: "small muted" }, WK.p ? "載入中…" : "小百科資料讀不到。")); return; }
    const tabs = [WK.d.units?.length ? ["units", `棋子 ${WK.d.units.length}`] : null, WK.d.traits?.length ? ["traits", `羈絆 ${WK.d.traits.length}`] : null,
      ["items", `裝備 ${WK.d.groups.reduce((n, g) => n + g.items.length, 0)}`], WK.d.augments?.length ? ["augs", `增幅 ${WK.d.augments.length}`] : null, WK.d.tips ? ["tips", "小知識"] : null, WK.d.tables?.groups?.length ? ["tables", "表格與機率"] : null].filter(Boolean);
    if (!tabs.some(([k]) => k === WK.tab)) WK.tab = tabs[0][0];
    if (WK.d.schedule?.patches?.length) body.append(wkSchedule(WK.d.schedule));
    body.append(h("div", { class: "tabs wk-tabs", role: "tablist", "aria-label": "小百科分類" }, tabs.map(([k, l]) => h("button", { type: "button", role: "tab", "aria-selected": WK.tab === k ? "true" : "false",
      onclick: () => { if (S19 && k === "tips") { location.hash = "#tips"; return; } WK.tab = k; track("wiki_tab", k); drawWiki(); } }, l))),
      h("div", { role: "tabpanel" }, WK.tab === "items" ? wkItems() : WK.tab === "units" ? wkUnits() : WK.tab === "traits" ? wkTraits() : WK.tab === "tips" ? wkTips() : WK.tab === "tables" ? wkTables() : wkAugs()),
      WK.tab === "tips" || WK.tab === "tables" ? "" : h("p", { class: "xs muted wk-src" }, `資料來源：${WK.tab === "units" || WK.tab === "traits" ? (WK.d.codexSource || WK.d.source) : WK.d.source}。${S19 ? (WK.d.use && Object.keys(WK.d.use).length ? "「首選組合」是本站的陣容資料。" : "") : "「首選組合」「高手實況推薦」是本站的陣容資料。"}`));
  }
  function renderWiki() {
    let sec = $("#wiki-sec");
    if (!sec) {
      sec = h("section", { class: "block", id: "wiki-sec" }, h("h2", null, "小百科"),
        h("p", { class: "rlead" }, S19 ? "S19 所有的棋子（各星級血量、物攻、技能）、羈絆、裝備和增幅，數字照正式服。裝備滑上去（手機點一下）就能看是哪兩件散件合的，也可以直接選散件，找它能合出什麼。" : "這版所有的棋子（血量、物攻、技能）、羈絆說明、裝備和增幅。裝備滑上去（手機點一下）就能看是哪兩件散件合的，也可以直接選散件，找它能合出什麼。"),
        h("div", { class: "wk-body" }));
      $("#home")?.append(sec);
      const ul = document.querySelector(".nav ul");
      if (ul && !$("#nav-wiki")) ul.append(h("li", { id: "nav-wiki" }, h("a", { href: "#wiki-sec" }, "小百科")));
    }
    drawWiki();
    loadWiki().then(drawWiki);
    addEventListener("scroll", hideTip, { passive: true });
  }

  /* ---------- 高手 RP（站主 2026-11-06：「在小百科上面那區加一區高手rp，在YT上面有開的人也要加進去，特別是我自己的頻道的rp。
     找高手rp然後分析有分的以最近的排序分好陣容跟選的海克斯，跟實戰對局那樣附上鏈接」）
     data/rp.json（lab/pro_rp.py）：本版、大師以上、打進前四的實況錄影，最近的在前；上面的按鈕依陣容篩。 ---------- */
  const RP = { p: null, d: null, comp: "all", n: 3 };
  const loadRp = () => (RP.p ||= fetch(dataUrl("rp.json")).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => (RP.d = d)));
  // 海克斯圖示（小百科同一張精靈圖），20px
  const rpAugIcon = (i, sp, rar) => h("span", { class: "rp-ai", "aria-hidden": "true", style: augBg(i, sp, 20, RAR_N[rar]) });
  function rpCard(g) {
    const c = g.c ? D.comps.find((x) => x.id === g.c) : null;
    return h("div", { class: "case rp" },
      h("div", { class: "case-head" },
        h("span", { class: "plc p" + Math.min(g.p, 5) }, `第 ${g.p} 名`),
        h("b", null, g.s), g.own ? h("span", { class: "tag up" }, "站主") : null, h("span", { class: "tag rp-pf" }, g.pf === "youtube" ? "YouTube" : "Twitch"), g.rk ? h("span", { class: "tag score" }, g.rk) : null,
        h("span", { class: "xs muted" }, [g.rg, g.lv ? g.lv + " 級" : null, fmtTime(g.t)?.replace("（台灣時間）", "")].filter(Boolean).join("｜"))),
      h("div", { class: "rp-comp" }, c ? [g.near ? h("span", { class: "xs muted" }, "接近 ") : null, h("a", { href: "#" + slug(c.id), onclick: () => track("rp_comp", c.id) }, c.name, " →")]
        : h("span", { class: "muted" }, g.f ? `其他：${g.f}` : "其他陣容")),
      (S19 && !RP.d?.sprite) ? null : h("div", { class: "vod-augs rp-augs" }, g.a.length ? [...g.a.map(([n, st, r, ic, sp]) => h("span", { class: "vod-aug " + (RAR_V[r] || ""), title: `${st} 選的海克斯：${n}` },
        h("span", { class: "st" }, st), sp != null && RP.d?.sprite ? rpAugIcon(sp, RP.d.sprite, r) : ic ? h("img", { src: "icons/" + ic, alt: "", loading: "lazy", onerror: (e) => e.target.remove() }) : null, n)),
        g.ap ? h("span", { class: "xs muted" }, "（有一個沒辨識出來）") : null] : h("span", { class: "xs muted" }, S19 ? "增幅：待錄影辨識" : "海克斯：待錄影辨識")),
      h("div", { class: "case-units" }, g.u.map(([k, st, its]) => h("span", { class: "cu" }, h("span", { class: "stars" }, "★".repeat(st)), icon("champion", k, "sm"), h("span", { class: "its" }, its.map((i) => icon("item", i, "xs")))))),
      h("a", { class: "rp-go", href: g.v, target: "_blank", rel: "noopener", onclick: () => track("rp", g.c || "other") }, "▶ 看這場 RP"));
  }
  function drawRp() {
    const sec = $("#rp-sec"); if (!sec) return;
    const body = sec.querySelector(".rp-body"); body.textContent = "";
    const d = RP.d;
    if (!d) { body.append(h("p", { class: "small muted" }, RP.p ? "載入中…" : "高手 RP 資料讀不到。")); return; }
    if (!d.games.length) { body.append(h("p", { class: "small muted" }, "這版還沒有打進前四的高手 RP。")); return; }
    // 篩選按鈕照主陣容分（分支、轉職併到主陣容），卡片上寫實際是哪個分支
    const grp = (g) => (!g.c ? "other" : D.comps.some((x) => x.id === g.c.split("__")[0]) ? g.c.split("__")[0] : g.c);
    const short = (k) => D.comps.find((x) => x.id === k)?.name || k;
    const cnt = {};
    for (const g of d.games) { const k = grp(g); cnt[k] = (cnt[k] || 0) + 1; }
    const keys = Object.keys(cnt).filter((k) => k !== "other").sort((a, b) => cnt[b] - cnt[a] || short(a).localeCompare(short(b)));
    if (cnt.other) keys.push("other");
    // 站主 2026-11-06：「特別是我自己的頻道的rp」→ 站主自己的場次有一個按鈕
    const nOwn = d.games.filter((g) => g.own).length;
    if (RP.comp !== "all" && RP.comp !== "own" && !cnt[RP.comp]) RP.comp = "all";
    const xs = d.games.filter((g) => RP.comp === "all" || (RP.comp === "own" ? g.own : grp(g) === RP.comp));
    // 站主 2026-11-06：「上面的按鈕盡量用圖案，都是字易讀性太差」→ 陣容按鈕用主C、副C頭像＋場數，名字放在滑鼠提示和下面那行
    const label = (k) => (k === "all" ? "全部" : k === "own" ? "站主的 RP" : k === "other" ? "其他陣容" : short(k));
    const n = (k) => (k === "all" ? d.games.length : k === "own" ? nOwn : cnt[k]);
    const face = (k) => {
      if (k === "all") return [h("span", { class: "rp-all" }, "全部")];
      if (k === "own") return [h("img", { class: "rp-brand", src: "assets/brand/choko-c-lab-c5.svg", alt: "" })];
      if (k === "other") return [h("span", { class: "rp-q", "aria-hidden": "true" }, "？")];
      const c = D.comps.find((x) => x.id === k);
      const two = [c?.carrier || c?.roles?.mainC?.[0], (c?.roles?.subC || []).find((x) => x && x !== c?.carrier)].filter((x) => x && CH[x]);
      return two.length ? two.map((x) => icon("champion", x, "sm")) : [h("span", { class: "rp-all" }, short(k).slice(0, 2))];
    };
    const ks = ["all", ...(nOwn ? ["own"] : []), ...keys];
    body.append(
      h("div", { class: "rp-chips", role: "group", "aria-label": "依陣容篩選" }, ks.map((k) =>
        h("button", { type: "button", class: "rp-chip" + (k === "all" || k === "own" ? " wide" : ""), "aria-pressed": RP.comp === k ? "true" : "false", title: `${label(k)}（${n(k)} 場）`, "aria-label": `${label(k)}，${n(k)} 場`,
          onclick: () => { RP.comp = k; RP.n = k === "all" ? 3 : 10; track("rp_filter", k); drawRp(); } },
          h("span", { class: "rp-face" }, face(k)), h("span", { class: "rp-n" }, n(k))))),
      h("p", { class: "rp-cur" }, h("b", null, label(RP.comp)), `　${xs.length} 場`, RP.comp !== "all" && RP.comp !== "own" && RP.comp !== "other" ? h("a", { href: "#" + slug(RP.comp), class: "rp-cur-go" }, "看這套攻略 →") : null),
      h("div", { class: "cases rp-list" }, xs.slice(0, RP.n).map(rpCard)),
      xs.length > RP.n ? h("button", { type: "button", class: "btn rp-more", onclick: () => { RP.n += 20; drawRp(); } }, `再顯示 ${Math.min(20, xs.length - RP.n)} 場（還有 ${xs.length - RP.n} 場）`) : null,
      S19 ? h("p", { class: "xs muted" }, `資料來源：${d.source}，${d.patch} 打進前四，最近的排前面。${d.rankNote ? d.rankNote + "。" : ""}陣容用本站的分類，分類對不到的寫「其他陣容」${d.games.some((g) => g.near) ? "；標「接近」的是用分類規則推的，不一定準" : ""}。點「看這場 RP」會跳到錄影裡那一場開始的地方。${d.sprite ? "增幅是逐場抓錄影畫面辨識的，還沒辨識的寫「待錄影辨識」。" : ""}`) :
      h("p", { class: "xs muted" }, `資料來源：${d.source || "MetaTFT 影片庫"}＋站主的 YouTube 直播存檔，${d.patch || ""} 版、大師以上、打進前四，最近的排前面${d.asOf ? `（${fmtTime(d.asOf)?.replace("（台灣時間）", "") || ""} 更新）` : ""}。`,
        "陣容用本站的分類；分類對不到、但主C一樣而且棋子有 5 隻以上一樣的寫「接近」；都不像的寫主C。點「看這場 RP」會跳到錄影裡那一場開始的地方。海克斯對局資料裡沒有，要看錄影辨識，還沒辨識的寫「待錄影辨識」。",
        d.pendingYoutube?.length ? `YouTube 頻道（${d.pendingYoutube.join("、")}）還在接。` : ""));
  }
  function renderRp() {
    if (!D.rpMeta) return;
    let sec = $("#rp-sec");
    if (!sec) {
      sec = h("section", { class: "block", id: "rp-sec" }, h("h2", null, "高手 RP"),
        h("p", { class: "rlead" }, S19 && /PBE/.test(D.rpMeta?.patch || "") ? "高手 PBE 實況裡打進前四的對局，最近的排前面。可以照陣容篩，點進錄影看那一場怎麼打。" : S19 ? "高手實況裡打進前四的對局，最近的排前面。可以照陣容篩，看他們選了哪些增幅，再點進錄影看那一場怎麼打。" : "高手實況裡打進前四的對局，最近的排前面。可以照陣容篩，看他們選了哪些海克斯，再點進錄影看那一場怎麼打。"),
        h("div", { class: "rp-body" }));
      $("#home")?.append(sec);
      const ul = document.querySelector(".nav ul");
      if (ul && !$("#nav-rp")) ul.append(h("li", { id: "nav-rp" }, h("a", { href: "#rp-sec" }, "高手RP")));
    }
    drawRp();
    loadRp().then(drawRp);
  }

  function renderResearch() {
    // 站主 2026-11-04：「研究補充與資料限制」新手用不到，整區和導覽連結都拿掉
    $("#research")?.remove();
    document.querySelector('.nav a[href="#research"]')?.parentElement?.remove();
  }


  /* ---------- 路由 ---------- */
  function go(id) { location.hash = slug(id); }
  // 導覽列高度（T 表的分區標題、評級字母跟著畫面時，貼在導覽列下面）
  function navH() { const n = document.querySelector(".nav"); if (n) document.documentElement.style.setProperty("--navh", n.offsetHeight + "px"); }
  addEventListener("resize", navH);
  addEventListener("resize", () => { const d = document.querySelector("#detail:not([hidden])"), s = d?.querySelector(".dside"), t = d?.querySelector(".dtabs"); if (!t) return; document.documentElement.style.setProperty("--dtabh", t.offsetHeight + "px"); document.documentElement.style.setProperty("--toch", (t.offsetHeight + (s && !matchMedia("(min-width: 1100px)").matches ? s.offsetHeight : 0)) + "px"); });
  function homeSpy() {
    // 導覽列有的段落都追（含定陣路線、小百科這些後來加的）
    const secs = [...document.querySelectorAll(".nav a[href^='#']")].map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
    spy(secs, (id) => document.querySelectorAll(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#" + id ? "true" : "false")));
  }

  /* ---------- 新手認卡（站主 2026-11-16：「雲頂大數據 新手認卡 弄個像是這樣的功能，但是要有s19」；
     題型照站主選的：看頭像選費用、看頭像選羈絆、看羈絆選成員）。跟著 S18／S19 切換，資料用小百科的 units／traits ---------- */
  const QZ = { mode: "mix", n: 10, i: 0, score: 0, streak: 0, best: 0, q: null, answered: false, pick: new Set(), started: 0, mute: false };
  const QZ_MODES = [["mix", "混合"], ["cost", "看頭像猜費用"], ["trait", "看頭像猜羈絆"], ["member", "看羈絆找成員"]];
  const qzKey = () => `choko.quiz.s${SEASON}.${QZ.mode}`;
  const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOne = (xs) => xs[Math.floor(Math.random() * xs.length)];
  let QZ_AC = null;
  function qzSound(ok) {  // 自己合成的提示音（不用別人的音效檔）
    if (QZ.mute) return;
    try {
      QZ_AC ||= new (window.AudioContext || window.webkitAudioContext)();
      const t = QZ_AC.currentTime, notes = ok ? [660, 880] : [220, 165];
      notes.forEach((f, i) => {
        const o = QZ_AC.createOscillator(), g = QZ_AC.createGain();
        o.type = ok ? "triangle" : "square"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t + i * 0.09); g.gain.exponentialRampToValueAtTime(ok ? 0.18 : 0.08, t + i * 0.09 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.16);
        o.connect(g).connect(QZ_AC.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.18);
      });
    } catch {}
  }
  function qzPool() {
    const w = WK.d || {};
    const units = (w.units || []).filter((u) => CH[u.key] && (u.traits || []).length);
    const traits = (w.traits || []).filter((t) => (t.units || []).filter((k) => CH[k]).length >= 2);
    return { units, traits };
  }
  function qzMake() {
    const all = qzPool(), used = QZ.used ||= new Set();
    const fresh = (xs, k) => { const f = xs.filter((x) => !used.has(k(x))); return f.length ? f : xs; };
    const units = fresh(all.units, (u) => u.key), traits = fresh(all.traits, (t) => t.key);
    const type = QZ.mode === "mix" ? pickOne(["cost", "trait", "member"]) : QZ.mode;
    if (type === "cost") {
      const u = pickOne(units);
      used.add(u.key);
      return { type, unit: u, options: [...new Set(all.units.map((x) => x.cost))].sort((a, b) => a - b).map((c) => ({ id: String(c), label: `${c} 費` })), answer: new Set([String(u.cost)]) };
    }
    if (type === "trait") {
      const u = pickOne(units.filter((x) => (x.traits || []).length));
      const right = pickOne(u.traits); used.add(u.key);
      const others = shuffle((WK.d.traits || []).filter((t) => !u.traits.includes(t.key) && t.kind !== "unique")).slice(0, 3);
      const opts = shuffle([right, ...others.map((t) => t.key)]);
      return { type, unit: u, options: opts.map((k) => ({ id: k, label: trName(k) })), answer: new Set([right]) };
    }
    const t = pickOne(traits); used.add(t.key);
    const mem = t.units.filter((k) => CH[k]);
    const k = Math.min(mem.length, 2 + Math.floor(Math.random() * 3));
    const right = shuffle(mem).slice(0, k);
    const wrong = shuffle(all.units.map((u) => u.key).filter((x) => !mem.includes(x))).slice(0, 8 - k);
    return { type: "member", trait: t, options: shuffle([...right, ...wrong]).map((x) => ({ id: x, label: champName(x) })), answer: new Set(right) };
  }
  function qzAnswer(id) {
    if (QZ.answered) return;
    const q = QZ.q;
    if (q.type === "member") { QZ.pick.has(id) ? QZ.pick.delete(id) : QZ.pick.add(id); drawQuiz(); return; }
    QZ.pick = new Set([id]); qzCheck();
  }
  function qzCheck() {
    const q = QZ.q, ok = q.answer.size === QZ.pick.size && [...q.answer].every((x) => QZ.pick.has(x));
    QZ.answered = true; QZ.ok = ok;
    if (ok) { QZ.score++; QZ.streak++; } else QZ.streak = 0;
    qzSound(ok); track("quiz", q.type + (ok ? "_ok" : "_ng"));
    drawQuiz();
  }
  function qzNext() {
    QZ.i++;
    if (QZ.i >= QZ.n) {
      QZ.done = true; QZ.secs = Math.round((Date.now() - QZ.started) / 1000);
      const prev = +(store.get(qzKey()) || 0);
      QZ.newBest = QZ.score > prev; if (QZ.newBest) store.set(qzKey(), String(QZ.score));
      QZ.best = Math.max(prev, QZ.score);
    } else { QZ.q = qzMake(); QZ.answered = false; QZ.pick = new Set(); }
    drawQuiz();
  }
  function qzStart(mode) {
    if (mode) QZ.mode = mode;
    Object.assign(QZ, { used: new Set(), i: 0, score: 0, streak: 0, done: false, answered: false, pick: new Set(), started: Date.now(), best: +(store.get(qzKey()) || 0) });
    QZ.q = qzMake(); drawQuiz();
  }
  function drawQuiz() {
    const v = $("#quizv"); if (!v) return;
    const body = v.querySelector(".qz-body"); body.textContent = "";
    if (!WK.d) { body.append(h("p", { class: "small muted" }, QZ.loaded ? "資料讀不到，重新整理再試一次。" : "載入中…")); return; }
    const modes = h("div", { class: "tabs qz-modes", role: "tablist", "aria-label": "題型" }, QZ_MODES.map(([k, l]) => h("button", { type: "button", role: "tab", "aria-selected": QZ.mode === k ? "true" : "false", onclick: () => { track("quiz_mode", k); qzStart(k); } }, l)));
    const bar = h("div", { class: "qz-bar" },
      h("span", null, h("b", null, `第 ${Math.min(QZ.i + 1, QZ.n)} / ${QZ.n} 題`)), h("span", null, `答對 ${QZ.score}`), h("span", null, `連對 ${QZ.streak}`), h("span", { class: "muted" }, `最佳 ${QZ.best} / ${QZ.n}`),
      h("button", { type: "button", class: "btn ghost qz-mute", "aria-pressed": QZ.mute ? "true" : "false", onclick: () => { QZ.mute = !QZ.mute; drawQuiz(); } }, QZ.mute ? "🔇 音效關" : "🔊 音效開"));
    body.append(modes, bar);
    if (QZ.done) {
      body.append(h("div", { class: "qz-card qz-end" },
        h("p", { class: "qz-big" }, `${QZ.score} / ${QZ.n}`), h("p", null, `花了 ${QZ.secs} 秒`, QZ.newBest ? h("b", { class: "tag up" }, "新紀錄！") : null),
        h("button", { type: "button", class: "btn qz-go", onclick: () => qzStart() }, "再來一輪")));
      return;
    }
    const q = QZ.q;
    const head = q.type === "member"
      ? h("div", { class: "qz-prompt" }, h("p", { class: "qz-ask" }, "哪些棋子有這個羈絆？（可複選）"), h("p", { class: "qz-trait" }, h("b", null, trName(q.trait.key)), q.trait.nameStatus === "temp" ? h("span", { class: "tag unv" }, "暫譯") : null,
          h("span", { class: "wk-bps" }, (q.trait.breakpoints || []).map((n) => h("span", { class: "wk-bp" }, String(n))))), h("p", { class: "xs muted" }, `正確答案有 ${q.answer.size} 隻`))
      : h("div", { class: "qz-prompt" }, h("p", { class: "qz-ask" }, q.type === "cost" ? "這隻是幾費？" : "這隻有哪個羈絆？"),
          h("div", { class: "qz-face" + (q.type === "cost" && !QZ.answered ? " hide-cost" : "") }, icon("champion", q.unit.key, "xl")),
          QZ.answered ? h("p", { class: "qz-name" }, h("b", null, q.unit.zh), `｜${q.unit.cost} 費｜`, q.unit.traits.map(trName).join("、")) : h("p", { class: "qz-name muted" }, "（答完才會顯示名字）"));
    const opts = h("div", { class: "qz-opts" + (q.type === "member" ? " qz-grid" : "") }, q.options.map((o, i) => {
      const chosen = QZ.pick.has(o.id), right = q.answer.has(o.id);
      const cls = "qz-opt" + (chosen ? " on" : "") + (QZ.answered ? (right ? " right" : chosen ? " wrong" : " dim") : "");
      return h("button", { type: "button", class: cls, "aria-pressed": chosen ? "true" : "false", disabled: QZ.answered, onclick: () => qzAnswer(o.id) },
        q.type === "member" ? [icon("champion", o.id, "md"), h("span", { class: "qz-on" }, o.label)] : [h("kbd", null, q.type === "cost" ? o.id : String(i + 1)), h("span", null, o.label)]);
    }));
    const foot = h("div", { class: "qz-foot" },
      QZ.answered ? h("p", { class: "qz-res " + (QZ.ok ? "ok" : "ng"), role: "status" }, QZ.ok ? "答對了！" : "答錯了，綠色的是正確答案。") : null,
      q.type === "member" && !QZ.answered ? h("button", { type: "button", class: "btn qz-go", disabled: !QZ.pick.size, onclick: qzCheck }, "確定") : null,
      QZ.answered ? h("button", { type: "button", class: "btn qz-go", onclick: qzNext }, QZ.i + 1 >= QZ.n ? "看結果" : "下一題 →") : null);
    body.append(h("div", { class: "qz-card" }, head, opts, foot));
  }
  function renderQuiz() {
    let v = $("#quizv");
    if (!v) {
      v = h("article", { id: "quizv", class: "detail block" },
        h("a", { class: "back btn ghost", href: "#learn" }, "← 回新手教學"),
        h("h2", null, `新手認卡（S${SEASON}）`),
        h("p", { class: "rlead" }, S19 ? "S19 的棋子費用、羈絆一次記起來。鍵盤可以按 1～7 選答案、Enter 下一題。" : "這季的棋子費用、羈絆一次記起來。鍵盤可以按 1～7 選答案、Enter 下一題。"),
        h("div", { class: "qz-body" }));
      $("#detail").after(v);
      addEventListener("keydown", (e) => {
        if (v.hidden || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, textarea") || !QZ.q) return;
        if (e.key === "Enter") { if (QZ.done) qzStart(); else if (QZ.answered) qzNext(); else if (QZ.q.type === "member" && QZ.pick.size) qzCheck(); else return; e.preventDefault(); return; }
        if (QZ.answered || QZ.q.type === "member") return;
        const o = QZ.q.type === "cost" ? QZ.q.options.find((x) => x.id === e.key) : QZ.q.options[+e.key - 1];  // 費用題：按幾就是幾費
        if (o) { qzAnswer(o.id); e.preventDefault(); }
      });
    }
    v.hidden = false;
    track("quiz", "open");
    if (!QZ.q && WK.d) qzStart(); else drawQuiz();  // 小百科資料已經載好時（從首頁點進來）直接出題
    loadWiki().then(() => { QZ.loaded = true; if (!QZ.q && WK.d) qzStart(); else drawQuiz(); });
  }

  let HOME_Y = null;   // 從首頁點進陣容頁時，首頁捲到哪裡（回來時捲回去）
  let ROUTED = false;
  // 網址 → 陣容。站主 2026-12-03「你點進來要顯示排序最高的那個」：訪客在陣容頁的公式切換預設排第一的公式（formulaArea）；
  // 站主模式陣容頁是那個公式的編輯器，所以直接換到排第一的公式頁。「#陣容--main」＝指定這套本身（公式一），兩邊都不換。
  function compOfHash(hsh) {
    const main = hsh.endsWith(MAIN_SFX), k = main ? hsh.slice(0, -MAIN_SFX.length) : hsh;
    const c = D.comps.find((x) => slug(x.id) === k) || (O.on ? O.custom.map(customToComp).find((x) => slug(x.id) === k) : null);
    FX_MAIN = !!c && main;
    const tf = c && !main && O.on ? topFormula(c) : null;
    if (tf && slug(tf.v.id) !== k) { history.replaceState(null, "", location.pathname + location.search + "#" + slug(tf.v.id)); return tf.v; }
    return c;
  }
  function route() {
    // 站主 2026-11-10「就是一樣的」：被併掉的陣容舊網址（例：#c-xayah）轉到併入的那套
    const al = Object.entries(D.aliases || {}).find(([from]) => slug(from) === location.hash.slice(1));
    if (al) { history.replaceState(null, "", "#" + slug(al[1])); }
    let hsh = location.hash.slice(1);
    if (hsh === "tools") { history.replaceState(null, "", location.pathname + location.search + "#smeech"); hsh = "smeech"; }   // 舊網址（小工具分類已拿掉）
    if (hsh === "route-sec") { history.replaceState(null, "", location.pathname + location.search + "#learn-route"); hsh = "learn-route"; }  // 舊網址
    const c = compOfHash(hsh);
    const emv = !c && S19 && /^emblem(-|$)/.test(hsh);   // 拿到轉職玩什麼（2026-12-24）
    const nws = !c && S19 && /^(news|tips|trend)(-|$)/.test(hsh);   // 戰棋快報（2026-12-22）
    const fromDetail = !$("#detail").hidden || !!$("#quizv")?.isConnected && !$("#quizv").hidden || !!$("#learnv")?.isConnected && !$("#learnv").hidden || !!$("#editorv") && !$("#editorv").hidden || !!$("#newsv") && !$("#newsv").hidden || !!$("#emblemv") && !$("#emblemv").hidden;
    const quiz = hsh === "quiz" || hsh === "learn-quiz";
    const lv = !c && !quiz ? learnViewOf(hsh) : null;
    const ed = !c && S19 && /^editor(\?|$)/.test(hsh);   // S19 陣容編輯器（2026-12-04）
    const smc = !c && S19 && /^smeech(\?|$)/.test(hsh);   // 斯米奇計算器（2026-12-05）
    const slv = !c && S19 && /^salvage(\?|$)/.test(hsh);   // 回收再利用計算機（2026-12-06）
    const clb = !c && S19 && COLLABTOOL && /^collab(\?|$)/.test(hsh);   // 合作計算器（2026-12-07）
    const mdc = !c && S19 && /^mundo(\?|$)/.test(hsh);   // 坦度計算器（2026-12-09 蒙多坦度計算器，12-18 改成全部坦克）
    const ibc = !c && S19 && /^illbeats(\?|$)/.test(hsh);   // ILLBEATS 計算器（2026-12-09）
    const ilb = !c && S19 && /^itemlab(\?|$)/.test(hsh), pwr = !c && S19 && /^power(\?|$)/.test(hsh);   // 裝備加成計算器、強勢期（2026-12-24）
    if (ROUTED && !$("#home").hidden && (ilb || pwr || c || quiz || lv || ed || smc || slv || clb || mdc || ibc || nws || emv)) HOME_Y = scrollY;   // 直接開陣容頁網址進來的不算（沒有上一頁可回）
    ROUTED = true;
    const fromEd = !!$("#editorv") && !$("#editorv").hidden;
    $("#home").hidden = !!c || quiz || !!lv || ed || smc || slv || clb || mdc || ibc || nws || emv || ilb || pwr; $("#detail").hidden = !c;
    if (nws || $("#newsv")) newsView().hidden = !nws;
    if (emv || $("#emblemv")) embView().hidden = !emv;
    if (ed || $("#editorv")) edView().hidden = !ed;
    if (smc || $("#smeechv")) smcView().hidden = !smc;
    if (slv || $("#salvagev")) slvView().hidden = !slv;
    if (clb || $("#collabv")) clbView().hidden = !clb;
    if (mdc || $("#mundov")) mdView().hidden = !mdc;
    if (ibc || $("#illbeatsv")) ibView().hidden = !ibc;
    if (ilb || $("#itemlabv")) toolView("itemlabv", "ilb").hidden = !ilb;
    if (pwr || $("#powerv")) toolView("powerv", "pwp").hidden = !pwr;
    if ($("#quizv")) $("#quizv").hidden = !quiz;   // 先把上一頁收起來再畫新的，不然兩頁會疊在一起
    if ($("#learnv")) $("#learnv").hidden = !lv;
    if (emv) { floatBack(false); renderEmblem(hsh); window.scrollTo(0, 0); return; }
    if (ilb) { floatBack(false); renderItemlab(hsh); window.scrollTo(0, 0); return; }
    if (pwr) { floatBack(false); renderPower(hsh); window.scrollTo(0, 0); return; }
    if (nws) { floatBack(false); renderNews(hsh); window.scrollTo(0, 0); return; }
    if (smc) { floatBack(false); renderSmeech(hsh); window.scrollTo(0, 0); return; }
    if (slv) { floatBack(false); renderSalvage(hsh); window.scrollTo(0, 0); return; }
    if (clb) { floatBack(false); renderCollab(hsh); window.scrollTo(0, 0); return; }
    if (mdc) { floatBack(false); renderMundo(); window.scrollTo(0, 0); return; }
    if (ibc) { floatBack(false); renderIllbeats(); window.scrollTo(0, 0); return; }
    if (ed) { floatBack(false); const same = fromEd && ED.hash === hsh; renderEditor(hsh); if (!same) window.scrollTo(0, 0); return; }
    if ($("#quizv")) $("#quizv").hidden = !quiz;
    if (lv || $("#learnv")) ensureLearnV().hidden = !lv;
    if (!lv) LB = null;
    if (quiz) { floatBack(false); renderQuiz(); window.scrollTo(0, 0); return; }
    if (lv) { floatBack(false); renderLearnView(); window.scrollTo(0, 0); return; }
    if (!c) {
      floatBack(false); if ($("#gh") && isGh(hsh)) ghPick(hsh); homeSpy(); navH();
      // 站主 2026-11-07：在陣容詳細頁點最上面的「T 度表」會先跳出去、要再按一次才到 → 首頁顯示出來後直接捲到那一區
      // （詳細頁時首頁是隱藏的，瀏覽器原本的錨點跳轉找不到位置）
      const t = fromDetail && hsh ? document.getElementById(hsh) : null;
      if (fromDetail && HOME_Y != null && (!hsh || hsh === "comps" || hsh === "tierlist")) {   // 返回：回到點進去之前看的位置（T 表、陣容列表都一樣）
        const y = HOME_Y; requestAnimationFrame(() => { scrollTo(0, y); setTimeout(() => scrollTo(0, y), 60); });
      } else if ($("#gh") && isGh(hsh)) requestAnimationFrame(() => $("#gh").scrollIntoView({ block: "start" }));
      else if (t && $("#home").contains(t)) requestAnimationFrame(() => t.scrollIntoView({ block: "start" }));
    }
    if (S19) document.title = c ? `${c.name}怎麼玩（S19 聯盟戰棋${c.tier ? ` ${c.tier} 級` : ""}）｜巧克力MKP的戰棋研究室` : "聯盟戰棋 S19 陣容推薦、T 度表、攻略｜巧克力MKP的戰棋研究室";   // 搜尋引擎看的是程式跑完的標題，要跟 /c/ 那頁一樣（2026-12-24）
    if (c) { renderDetail(c.id); window.scrollTo(0, 0); }
  }

  /* ---------- 匿名閱讀統計（需同意） ---------- */
  const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  const A = { on: false, ref: null, doc: null, dirty: false, busy: false, startedVisible: Date.now() };
  function dayKey(d = new Date()) { const t = new Date(d.getTime() + 8 * 3600e3); return t.toISOString().slice(0, 10); }
  function halfKey(d = new Date()) { const t = new Date(d.getTime() + 8 * 3600e3); return t.toISOString().slice(0, 10) + (t.getUTCHours() < 12 ? "a" : "b"); }
  function bump(path, n = 1) {
    if (!A.on || !A.doc) return;
    const day = A.doc.days[dayKey()] ||= {}; const half = A.doc.halves[halfKey()] ||= {};
    for (const o of [day, half]) { let cur = o; const ks = path.split("."); for (let i = 0; i < ks.length - 1; i++) cur = cur[ks[i]] ||= {}; cur[ks.at(-1)] = (cur[ks.at(-1)] || 0) + n; }
    A.dirty = true;
  }
  // 正式站的讀者統計（chokomkp.com/stats）：worker/tracker.js 從這個佇列拿；預覽站沒有那支程式，不會送任何東西
  const CKQ = window.__ckq = window.__ckq || [];
  function track(kind, key) { if (CKQ.length < 200) window.__ckq.push([kind, key]); bump(kind + "." + String(key).replace(/[.\/]/g, "_")); }
  async function flush() {
    if (!A.on || !A.dirty || !A.ref || A.busy) return;
    const keep = Object.keys(A.doc.days).sort().slice(-14); A.doc.days = Object.fromEntries(keep.map((k) => [k, A.doc.days[k]]));
    const keepH = Object.keys(A.doc.halves).sort().slice(-28); A.doc.halves = Object.fromEntries(keepH.map((k) => [k, A.doc.halves[k]]));
    A.doc.last = dayKey(); A.dirty = false; A.busy = true;
    try { await A.ref.set(A.doc); }
    catch (e) { if (e && (e.code === "invalid_argument" || e.code === "revoked" || e.code === "not_granted")) A.on = false; else A.dirty = true; }
    finally { A.busy = false; }
  }
  async function startAnalytics() {
    try {
      if (!window.claude?.use) return;
      const user = await window.claude.use("user");
      if (user?.isOwner?.()) return;              // 站主本人的瀏覽不列入
      const db = await window.claude.use("db");
      if (!db || !user) return;                    // 未登入：不記錄
      if ((await user.can?.("data.write")) === false) return;  // 只有檢視權限的讀者無法寫入，不打擾
      const choice = store.get("choko-consent");
      if (choice === "no") return;
      if (choice !== "yes") { showConsent(); return; }
      const id = await user.id();
      A.ref = db.doc("ev/" + id);
      let snap = null; try { snap = await A.ref.get(); } catch {}
      const data = snap && snap.exists ? snap.data() : null;
      A.doc = data && data.v === 1 ? structuredClone(data) : { v: 1, first: dayKey(), last: dayKey(), days: {}, halves: {} };
      A.on = true;
      bump("visit"); if (A.doc.first !== dayKey()) bump("returning");
      const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { track("section", e.target.id); io.unobserve(e.target); } }), { threshold: .4 });
      document.querySelectorAll("section.block").forEach((s) => io.observe(s));
      document.querySelectorAll("details").forEach((d) => d.addEventListener("toggle", () => d.open && track("expand", d.closest("section")?.id || "detail")));
      setInterval(flush, 60000);  // 只在有新互動（dirty）時寫入
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") { const s = Math.round((Date.now() - A.startedVisible) / 1000); if (s > 0) bump("sec", Math.min(s, 3600)); flush(); }
        else A.startedVisible = Date.now();
      });
      flush();
    } catch { /* 統計失敗不影響閱讀 */ }
  }
  function showConsent() {
    const box = h("div", { class: "consent", role: "dialog", "aria-label": "匿名閱讀統計" },
      h("b", null, "可以幫我們做匿名閱讀統計嗎？"),
      h("p", { class: "small", style: "margin:4px 0 0" }, "只記錄你看了哪些區塊與陣容、用了哪些篩選、停留多久和是否點外部頻道，用來改善網站。不記錄名字或 email，你隨時可以清除瀏覽器資料撤回。"),
      h("div", { class: "row" },
        h("button", { class: "btn", type: "button", onclick: () => { store.set("choko-consent", "yes"); box.remove(); startAnalytics(); } }, "同意"),
        h("button", { class: "btn ghost", type: "button", onclick: () => { store.set("choko-consent", "no"); box.remove(); } }, "不要")));
    document.body.append(box);
  }

  /* ---------- 站主模式：只在預覽站、站主本人登入時開啟 ----------
     文字修改存在預覽站資料庫 edits/、用詞規則 terms/、棋盤 boards/；建置時套用到預覽與正式站，
     並整理成 docs/站主修改偏好.md，之後產生新文字時照著寫。讀者與正式站都看不到這些工具。 */
  const O = { on: false, db: null, edits: {}, terms: [], boards: {}, tiers: {}, custom: [], mode: false, tmode: false };
  function hash36(s) { let x = 2166136261; for (const ch of String(s)) { x ^= ch.codePointAt(0); x = Math.imul(x, 16777619); } return (x >>> 0).toString(36); }
  const docId = (k) => String(k).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 60) + "-" + hash36(k);
  // 建置時已套用的用詞規則（D.termsApplied）不再重套，避免「改成的字」裡又含原字時重複替換
  const termed = (t) => O.terms.filter((r) => r.from && !(D.termsApplied || []).includes(r.from)).reduce((s, r) => s.split(r.from).join(r.to || ""), String(t));
  const baseText = (key, text) => (D.editBase && D.editBase[key] != null ? D.editBase[key] : text);
  function tx(key, text) {
    if (text == null || text === "") return text;
    const e = O.edits[key];
    const shown = e && typeof e.after === "string" ? e.after : (O.on ? termed(e === null ? baseText(key, text) : text) : text);
    if (!(O.on && O.mode)) return shown;
    const open = (ev) => { ev.preventDefault(); ev.stopPropagation(); openEditor(key, shown, e?.before ?? baseText(key, text)); };
    return h("span", { class: "editable" + (e ? " edited" : ""), tabindex: "0", role: "button", title: "點一下修改這段文字",
      onclick: open, onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") open(ev); } }, shown);
  }
  function rerender() {
    applyOwnerNames(); applyDataTx(); renderTop();
    if (S19 && !S19FULL()) { renderTiers(); renderPatch(); renderCompList(); } else { if ($("#updates")) renderUpdates(); renderPatch(); renderVersion(); renderTiers(); renderRoute(); if (S19) renderCompList(); }  // S19 還沒有高手資料時沒有本次更新、版本主軸那幾區
    renderLearnHub(); renderLearnView();  // 站主 2026-11-18：新手教學、決策實驗室的字也要能改
    const c = compOfHash(location.hash.slice(1));
    if (c) { const y = scrollY; renderDetail(c.id); scrollTo(0, y); }
    ownerPanel();
  }
  async function startOwner() {
    try {
      if (!D.preview || !window.claude?.use) return;
      const user = await window.claude.use("user");
      if (!user?.isOwner?.()) return;
      // 站主 2026-11-19：「為什麼盤面我不能調，你s18那邊有的功能這裡也要有啊」→ S19 也開站主工具（陣容 id 有 s19_ 開頭，跟 S18 存在同一個資料庫不會打架；手動陣容記 season）
      const db = await window.claude.use("db");
      if (!db) return;
      O.db = db;
      // 站主 2026-11-18「為甚麼站主工具沒辦法載入?」：預覽站變大後資料庫讀取常超過 10 秒 → 等 30 秒，逾時或失敗自動再試一次
      const opt = (c) => db.collection(c).get().catch(() => ({ docs: [] }));  // T 表與手動陣容是新集合，讀不到就當作空的
      const readAll = () => Promise.race([Promise.all([db.collection("edits").get(), db.collection("terms").get(), db.collection("boards").get(), opt("tiers"), opt("customComps"), opt("releases")]),
        new Promise((_, rej) => setTimeout(() => rej(new Error("資料庫讀取逾時")), 30000))]);
      let got;
      try { got = await readAll(); } catch { ownerNotice("站主工具載入中，資料庫比較慢，再試一次…"); got = await readAll(); }
      const [es, ts, bs, tis, cus, rel] = got;
      O.releases = relSort((rel.docs || []).map((d) => d.data()));
      for (const d of es.docs || []) { const x = d.data(); if (x?.key) O.edits[x.key] = x; }
      O.terms = (ts.docs || []).map((d) => d.data()).filter((x) => x?.from);
      for (const d of bs.docs || []) { const x = d.data(); if (x?.compId) O.boards[x.compId] = x; }
      // 同一套有兩份 tiers 文件（例：四編舞多一份手寫的 -chat1123）→ 取 at 最新的（跟 s19_owner_sync.py 一樣），不然站主排的順序存了卻畫舊的那份
      for (const d of tis.docs || []) { const x = d.data(); if (x?.compId && !((O.tiers[x.compId]?.at || "") > (x.at || ""))) O.tiers[x.compId] = x; }
      O.custom = (cus.docs || []).map((d) => d.data()).filter((x) => x?.id && x.name && (x.season || 18) === SEASON);
      if (S19) mergeOwner19();
      O.on = true;
      ownerFormulaComps();
      rerender();
    } catch (e) {
      O.on = false;
      if (D.preview) ownerNotice("站主工具沒有載入（" + (e?.message || "資料庫無法連線") + "）。重新整理再試一次。");
    }
  }
  function ownerNotice(msg) {
    let n = $("#owner-note");
    if (!n) { n = h("div", { id: "owner-note", class: "owner-note", role: "status" }); document.body.append(n); }
    n.textContent = msg; clearTimeout(n._t); n._t = setTimeout(() => n.remove(), 4000);
  }
  /* 站主 2026-11-06：「你給我預覽頁一個按鈕，我按下去你就更新到主頁」
     站主 2026-11-09：「我按這個不要再把更新的東西傳到留言我會看不到」「我就是不想在這邊說我按了，要直接你可以自動收到」
     按下確定：先在資料庫 releases/ 記一筆要求，再自動通知 Claude（sendToClaude；這是唯一能叫醒對話的管道，站主不用看留言）。
     Claude 更新完把 status 改成 done、寫 summary（這次更新了什麼），結果直接顯示在按鈕下面。
     Claude 收不到（對話沒連上）時要求留在資料庫，Claude 下次在對話裡做任何事之前會先查這裡、照這筆更新。 */
  // 2026-11-18：別的工作把 summary 寫成一整段文字，.slice().map 出錯，站主工具整個載不出來。文字或清單都接受。
  const relSum = (r) => (Array.isArray(r?.summary) ? r.summary : r?.summary ? [r.summary] : []).filter(Boolean).map(String);
  /* 站主 2026-11-26：「想辦法改到我按下去就能開始更新到正式網站」
     以前按鈕只能留言通知「最後發布預覽站的那個對話」，那個對話常常叫不醒或沒有正式站的權限。
     現在按下確定：先在 releases/ 記一筆要求，再直接啟動「按鈕更新正式站」這個工作（Claude Code Remote 的 fire_trigger，用站主自己的登入，頁面裡沒有任何金鑰）。
     那個工作自己接權限、上線，把這筆改成 processing → done／failed 並寫 summary；這裡每 30 秒看一次，不用重新整理。
     啟動不了（沒按允許、連不上）才退回舊方式（留言通知 Claude）。 */
  const REL_TRIGGER = "trig_01YNQJhGFnCdH4qkKNiAm2h2", REL_SERVER = "Claude Code Remote";
  const REL_WHY = { no_mcp: "這個畫面沒辦法啟動更新工作", not_in_manifest: "你沒有允許這個頁面啟動更新工作", approval_required: "跳出來的詢問沒有按允許", consent_required: "跳出來的詢問沒有按允許",
    not_granted: "這個畫面沒有啟動更新工作的權限", server_not_connected: "Claude 的排程功能沒連上", needs_reauth: "Claude 的排程功能要重新登入", selection_required: "Claude 的排程功能有兩個同名的，要先選一個",
    blocked_by_policy: "帳號設定擋住了", tool_error: "更新工作回報錯誤", server_unavailable: "Claude 那邊暫時連不上", upstream_error: "Claude 那邊暫時連不上" };
  async function fireRelease(id) {
    let mcp = null;
    try { mcp = await window.claude.use("mcp"); } catch { mcp = null; }
    if (!mcp) return { ok: false, code: "no_mcp" };
    const call = () => mcp.callTool(REL_SERVER, "fire_trigger", { trigger_id: REL_TRIGGER, text: `站主剛在預覽站按了「更新到正式站」（要求 ${id}）。` });
    try { await call(); return { ok: true }; }
    catch (e) {
      // 只有「詢問還沒問到就被擋掉」這種（retryable，工作還沒啟動）才再試一次
      if (e?.retryable && e?.code === "upstream_error") {
        await new Promise((r) => setTimeout(r, Math.min(e.retryAfterMs || 2000, 8000)));
        try { await call(); return { ok: true }; } catch (e2) { return { ok: false, code: String(e2?.code || "upstream_error") }; }
      }
      return { ok: false, code: String(e?.code || "upstream_error") };
    }
  }
  const relLive = (x) => x && (x.status === "requested" || x.status === "processing");
  // 2026-11-26：對話裡直接推正式站寫的紀錄沒有 at（只有 requestedAt、doneAt），以前被濾掉，按鈕下面一直顯示比較舊的那次 → 用 at／requestedAt／doneAt 排
  const relAt = (x) => x?.at || x?.requestedAt || x?.doneAt || "";
  const relSort = (xs) => xs.filter((x) => x && relAt(x)).map((x) => (x.at ? x : { ...x, at: relAt(x) })).sort((a, b) => (b.at > a.at ? 1 : -1));
  const fmtShort = (iso) => { try { return new Date(iso).toLocaleString("zh-TW", { timeZone: "Asia/Taipei", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }); } catch { return iso; } };
  const relSig = (rs) => (rs || []).slice(0, 8).map((x) => x.id + ":" + x.status).join("|");
  let relTimer = null;
  function relPoll() {
    if (relTimer || !O.db) return;
    const t0 = Date.now();
    relTimer = setInterval(async () => {
      if (!(O.releases || []).some(relLive) || Date.now() - t0 > 45 * 60000) { clearInterval(relTimer); relTimer = null; return; }
      if (document.hidden) return;
      try {
        const rel = await O.db.collection("releases").get();
        const rs = relSort((rel.docs || []).map((d) => d.data()));
        if (rs.length && relSig(rs) !== relSig(O.releases)) { O.releases = rs; if (!O.relAsk && !O.relBusy) ownerPanel(); }
      } catch { /* 這次讀不到，下次再看 */ }
    }, 30000);
  }
  function releaseBox() {
    const rs = O.releases || [];
    const done = rs.filter((x) => x.status === "done").sort((a, b) => ((b.doneAt || b.at) > (a.doneAt || a.at) ? 1 : -1))[0];
    const after = (x) => !done || x.at > (done.doneAt || done.at);
    const pending = rs.filter((x) => relLive(x) && after(x));
    const failed = rs.find((x) => x.status === "failed" && after(x) && !pending.some((p) => p.at > x.at));
    const p0 = pending[0];
    // 更新工作已經啟動、25 分鐘內：按鈕先鎖著，免得連按開出好幾個工作
    const running = !!p0 && (p0.status === "processing" || p0.fired) && Date.now() - Date.parse(p0.claimedAt || p0.at) < 25 * 60000;
    if (pending.length) relPoll();
    const send = async (ev) => {
      const anchorEl = ev.currentTarget.closest(".rel-box") || ev.currentTarget;
      O.relAsk = false; O.relBusy = true; ownerPanel();
      const at = new Date().toISOString(), id = "r" + at.replace(/\D/g, "").slice(0, 14);
      const req = { id, at, status: "requested", where: location.hash || "#home" };
      try { await O.db.doc("releases/" + id).set(req); O.releases = [req, ...rs]; }
      catch (err) { O.relBusy = false; ownerPanel(); ownerNotice("送出失敗：" + (err?.message || "請再試一次")); return; }
      const fr = await fireRelease(id);
      const more = { fired: fr.ok };
      if (!fr.ok) more.fireErr = fr.code;
      let sent = false;
      if (!fr.ok) {
        try {
          const cm = await window.claude.use("comments");
          if (cm && (await cm.canSendToClaude().catch(() => "off")) === "available") {
            const anchor = await cm.anchorFor(document.body.contains(anchorEl) ? anchorEl : document.body);
            await cm.sendToClaude({ anchor, text: `【站主按鈕】更新正式站（要求 ${id}）：請把預覽站的修改同步並更新到正式站 chokomkp.com。結果寫在按鈕下面和對話裡，不要回在留言。` });
            sent = true;
          }
        } catch { sent = false; }
      }
      more.sent = sent;
      Object.assign(req, more);
      // 只補這幾個欄位（update），不整筆重寫：更新工作可能已經把 status 改成 processing 了
      try { await O.db.doc("releases/" + id).update(more); } catch { /* 記不到也沒關係，要求本身已經存了 */ }
      O.relBusy = false; ownerPanel();
      ownerNotice(fr.ok ? "已經開始更新正式站，通常 10～20 分鐘。好了這裡會顯示時間和更新了什麼。"
        : sent ? `更新工作沒啟動成功（${REL_WHY[fr.code] || fr.code}），已改用舊方式通知 Claude。`
        : `已記下更新要求，但更新工作沒啟動成功（${REL_WHY[fr.code] || fr.code}）。再按一次試試。`);
    };
    const waitText = !p0 ? "" : p0.status === "processing" ? `更新中（${fmtTime(p0.claimedAt || p0.at)} 開始），好了這裡會顯示。`
      : p0.fired ? `已經開始更新（${fmtTime(p0.at)} 按的），通常 10～20 分鐘上線，好了這裡會顯示。`
      : p0.sent ? `更新工作沒啟動成功（${REL_WHY[p0.fireErr] || p0.fireErr || "原因不明"}），已改用舊方式通知 Claude（${fmtTime(p0.at)}）。`
      : p0.fireErr ? `已記下更新要求（${fmtTime(p0.at)}），但更新工作沒啟動成功（${REL_WHY[p0.fireErr] || p0.fireErr}）。再按一次試試。`
      : `已記下更新要求（${fmtTime(p0.at)}）；Claude 當時收不到，再按一次就會直接開始更新。`;
    return h("div", { class: "rel-box" },
      O.relAsk ? [h("p", { class: "xs rel-q" }, "把預覽站的修改（文字、棋盤、T 表）更新到正式站？"),
        h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: send }, "確定更新"),
          h("button", { class: "btn ghost", type: "button", onclick: () => { O.relAsk = false; ownerPanel(); } }, "取消"))]
        : h("button", { class: "btn ghost", type: "button", disabled: O.relBusy || running || null, onclick: () => { O.relAsk = true; ownerPanel(); } }, O.relBusy ? "送出中…" : running ? "更新中…" : "⇪ 更新到正式站"),
      p0 ? h("p", { class: "xs rel-st rel-wait", role: "status" }, waitText) : null,
      failed ? h("div", { class: "xs rel-st rel-wait", role: "status" }, `${fmtTime(failed.failedAt || failed.at)} 那次沒上線。`,
        relSum(failed).length ? h("ul", { class: "rel-sum" }, relSum(failed).slice(0, 4).map((t) => h("li", null, t))) : null) : null,
      // 站主 11/20「你擋到我了」：上線內容預設收起來，只留一行時間；點了才展開
      done ? (relSum(done).length
        ? h("details", { class: "xs muted rel-st rel-det", role: "status", open: O.relOpen || null, ontoggle: (e) => { O.relOpen = e.target.open; } },
            // 站主 11/26「你那段文字還是會卡到，整個縮起來」：收起來時只剩一行短字（不換行），點了才展開內容
            h("summary", { title: `正式站最後更新：${fmtTime(done.doneAt || done.at)}（點開看內容）` }, `✓ 正式站 ${fmtShort(done.doneAt || done.at)} ▸`),
            h("ul", { class: "rel-sum" }, relSum(done).slice(0, 6).map((t) => h("li", null, t))))
        : h("div", { class: "xs muted rel-st rel-one", role: "status", title: `正式站最後更新：${fmtTime(done.doneAt || done.at)}` }, `✓ 正式站 ${fmtShort(done.doneAt || done.at)}`)) : null);
  }
  function ownerPanel() {
    $("#owner-fab")?.remove();
    if (!O.on) return;
    document.body.classList.add("owner");
    const nEdits = Object.values(O.edits).filter(Boolean).length;
    const fab = h("div", { id: "owner-fab", class: "owner-fab" },
      h("button", { class: "btn" + (O.mode ? "" : " ghost"), type: "button", "aria-pressed": O.mode ? "true" : "false",
        onclick: () => { O.mode = !O.mode; rerender(); ownerNotice(O.mode ? "修改模式：點有虛線框的文字就能改。" : "已關閉修改模式。"); } },
        O.mode ? "✎ 修改中（點這裡結束）" : "✎ 修改文字"),
      h("button", { class: "btn" + (O.tmode ? "" : " ghost"), type: "button", "aria-pressed": O.tmode ? "true" : "false",
        onclick: () => { O.tmode = !O.tmode; rerender(); if (O.tmode) $("#tierlist")?.scrollIntoView({ behavior: "smooth" }); ownerNotice(O.tmode ? "調整 T 表：卡片下面可以改評級、分區、順序，也可以手動加陣容。" : "已結束調整 T 表。"); } },
        O.tmode ? "▦ 調整 T 表中（點這裡結束）" : "▦ 調整 T 表"),
      releaseBox(),
      O.mode ? h("details", { class: "owner-terms" }, h("summary", null, `已改 ${nEdits} 段｜用詞規則 ${O.terms.length} 條`),
        h("div", { class: "in small stack" },
          h("p", { class: "xs muted" }, "用詞規則會套到全站同樣的說法，下次產生新文字時也照著寫。"),
          O.terms.length ? h("ul", { class: "list" }, O.terms.map((t) => h("li", null, `「${t.from}」→「${t.to}」`, t.note ? h("span", { class: "xs muted" }, `（${t.note}）`) : null, " ",
            h("button", { class: "linkbtn", type: "button", onclick: async () => { try { await O.db.doc("terms/" + docId(t.from)).delete(); O.terms = O.terms.filter((x) => x !== t); rerender(); } catch { ownerNotice("刪除失敗，請再試一次。"); } } }, "刪除")))) : h("p", { class: "xs" }, "還沒有用詞規則。")))
        : null);
    document.body.append(fab);
  }
  function guessDiff(a, b) {
    let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
    let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
    return { from: a.slice(i, a.length - j), to: b.slice(i, b.length - j) };
  }
  function openEditor(key, shown, before) {
    $("#editor")?.remove();
    const e = O.edits[key];
    const ta = h("textarea", { rows: "6", "aria-label": "修改後的文字" }); ta.value = shown;
    const why = h("input", { type: "text", placeholder: "例：這裡應該先講站位，不是裝備", "aria-label": "為什麼要改" });
    const tOn = h("input", { type: "checkbox", id: "term-on" });
    const tFrom = h("input", { type: "text", "aria-label": "原本的說法" }), tTo = h("input", { type: "text", "aria-label": "以後的說法" });
    const tBox = h("div", { class: "term-box", hidden: true }, "把「", tFrom, "」都改成「", tTo, "」");
    const msg = h("p", { class: "xs muted", role: "status" });
    tOn.addEventListener("change", () => { tBox.hidden = !tOn.checked; if (tOn.checked && !tFrom.value) { const d = guessDiff(shown, ta.value); tFrom.value = d.from; tTo.value = d.to; } });
    const close = () => sheet.remove();
    const save = async () => {
      const after = ta.value.trim();
      if (!after) { msg.textContent = "文字不能是空的；要拿掉這段請直接告訴我。"; return; }
      const doc = { key, after, before, note: why.value.trim(), at: new Date().toISOString(), where: location.hash || "#home" };
      msg.textContent = "儲存中…";
      try {
        await O.db.doc("edits/" + docId(key)).set(doc);
        O.edits[key] = doc;
        if (tOn.checked && tFrom.value) {
          const t = { from: tFrom.value, to: tTo.value, note: why.value.trim(), at: doc.at, sample: key };
          await O.db.doc("terms/" + docId(t.from)).set(t);
          O.terms = O.terms.filter((x) => x.from !== t.from).concat(t);
        }
        close(); rerender(); ownerNotice("已儲存。下次更新時會套到正式站。");
      } catch (err) { msg.textContent = "儲存失敗：" + (err?.message || "請再試一次") + "。內容還在，可以再按一次儲存。"; }
    };
    const restore = async () => {
      msg.textContent = "恢復中…";
      try { await O.db.doc("edits/" + docId(key)).delete(); O.edits[key] = null; close(); rerender(); ownerNotice("已恢復原文。"); }
      catch (err) { msg.textContent = "恢復失敗：" + (err?.message || "請再試一次"); }
    };
    const sheet = h("div", { id: "editor", class: "sheet-bg", onclick: (ev) => { if (ev.target === sheet) close(); } },
      h("div", { class: "sheet", role: "dialog", "aria-label": "修改文字" },
        h("b", null, "修改文字"),
        e ? h("p", { class: "xs muted" }, "原文：", before) : null,
        ta,
        h("label", { class: "small" }, "為什麼要改（選填，幫我學你的寫法）", why),
        h("label", { class: "small row-check" }, tOn, "以後全站同樣的說法都這樣改"), tBox,
        h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: save }, "儲存"),
          e ? h("button", { class: "btn ghost", type: "button", onclick: restore }, "恢復原文") : null,
          h("button", { class: "btn ghost", type: "button", onclick: close }, "取消")),
        msg));
    document.body.append(sheet);
    ta.focus();
  }

  /* ---------- 站主：調整 T 表、手動加陣容（預覽站）----------
     存在預覽站資料庫 tiers/（評級、分區、順序、隱藏）與 customComps/（手動加的陣容）；下次更新時套到正式站，
     手動加的陣容等 Claude 查完數據、補完攻略才上正式站。 */
  async function saveTier(cid, patch) {
    const cur = O.tiers[cid] || {};
    const doc = { ...cur, ...patch, compId: cid, at: new Date().toISOString() };
    await O.db.doc("tiers/" + docId(cid)).set(doc);
    O.tiers[cid] = doc;
  }
  function ownerTierCtl(c, pool) {
    const sel = (label, opts, val, on) => {
      const s = h("select", { "aria-label": label, onclick: (e) => e.stopPropagation() }, opts.map(([v, l]) => h("option", { value: v, selected: v === val ? true : null }, l)));
      s.addEventListener("change", () => on(s.value));
      return s;
    };
    const run = async (fn, msg) => { try { await fn(); renderTiers(); ownerNotice(msg); } catch (e) { ownerNotice("儲存失敗：" + (e?.message || "請再試一次")); } };
    // 名字、角色圖會出現在全站：存完整個重畫
    const runAll = async (fn, msg) => { try { await fn(); rerender(); ownerNotice(msg); } catch (e) { ownerNotice("儲存失敗：" + (e?.message || "請再試一次")); } };
    const nameForm = (c2) => {
      const orig = D.comps.find((x) => x.id === c2.id)?._n0 || c2.name;
      const inp = h("input", { type: "text", class: "tc-name-in", value: c2.name, maxlength: "40", "aria-label": "陣容名稱", onclick: (e) => e.stopPropagation() });
      const t = O.tiers[c2.id] || {};
      return h("div", { class: "tc-own tc-namef", onclick: (e) => e.stopPropagation() }, inp,
        h("button", { class: "btn xs", type: "button", onclick: () => { const nm = inp.value.trim(); if (!nm) return; runAll(() => saveTier(c2.id, { name: nm === orig ? null : nm }), "已改陣容名稱（全站一起改）。"); } }, "儲存"),
        t.name ? h("button", { class: "btn ghost xs", type: "button", onclick: () => runAll(() => saveTier(c2.id, { name: null }), "已恢復原本的名稱。") }, "恢復原名") : null,
        t.icon ? h("button", { class: "btn ghost xs", type: "button", onclick: () => runAll(() => saveTier(c2.id, { icon: null }), "已恢復原本的角色圖。") }, "恢復原圖") : null,
        h("button", { class: "btn ghost xs", type: "button", onclick: () => renderTiers() }, "取消"));
    };
    const move = (d) => run(async () => {
      const cell = pool.filter((x) => x.lane === c.lane && x.tier === c.tier && (!x.hidden || x.id === c.id)).sort(cellSort);
      const i = cell.findIndex((x) => x.id === c.id), j = i + d;
      if (j < 0 || j >= cell.length) return;
      [cell[i], cell[j]] = [cell[j], cell[i]];
      await Promise.all(cell.map((x, k) => (x.custom ? saveCustom({ ...O.custom.find((y) => y.id === x.id), order: k }) : saveTier(x.id, { order: k, orderIn: `${c.lane}:${c.tier || "?"}` }))));
    }, "已調整順序。");
    const setT = (v) => run(() => (c.custom ? saveCustom({ ...O.custom.find((y) => y.id === c.id), tier: v === "hide" ? null : v, hidden: v === "hide" }) : saveTier(c.id, { tier: v, order: 999 })), v === "hide" ? "已從 T 表隱藏（下面「已隱藏」可以拿回來）。" : `已改成 ${v} 級。`);
    const setL = (v) => run(() => (c.custom ? saveCustom({ ...O.custom.find((y) => y.id === c.id), lane: v }) : saveTier(c.id, { lane: v, order: 999 })), "已換分區。");
    return h("div", { class: "tc-own" },
      sel("評級", [["S", "S"], ["A", "A"], ["B", "B"], ["C", "C"], ["hide", "隱藏"]], c.hidden ? "hide" : c.tier, setT),
      sel("分區", LANES.map((l) => [l.id, l.label]), c.lane, setL),
      h("button", { class: "linkbtn", type: "button", "aria-label": "往前", onclick: () => move(-1) }, "◀"),
      h("button", { class: "linkbtn", type: "button", "aria-label": "往後", onclick: () => move(1) }, "▶"),
      // 站主 11/20 19:23「要有一個鍵可以反為你的默認」：只清掉站主改的評級／分區，名稱、角色圖、順序留著
      (() => {
        if (c.custom) return null;
        const t = O.tiers[c.id] || {}, base = D.comps.find((x) => x.id === c.id);
        if (!t.tier && !t.lane) return null;
        const auto = base?.tier ? `${base.tier} 級` : "研究中";
        return h("button", { class: "btn ghost xs tc-reset", type: "button", title: "評級和分區回到 Claude 算的",
          onclick: () => run(() => saveTier(c.id, { tier: null, lane: null, order: 999 }), `已恢復成 Claude 算的評級（${auto}）。`) }, `↺ 恢復成 Claude 算的（${auto}）`);
      })(),
      c.custom ? null : h("button", { class: "linkbtn", type: "button", onclick: (ev) => { ev.stopPropagation(); ev.currentTarget.closest(".tc-own").replaceWith(nameForm(c)); } }, "改名"),
      c.custom ? null : h("button", { class: "linkbtn", type: "button", onclick: (ev) => { ev.stopPropagation(); openPicker(`${c.name}：T 表的角色圖`, champGroups(new Set([compIcon(c)])), (key) => runAll(() => saveTier(c.id, { icon: key }), "已換角色圖。")); } }, "換圖"),
      c.custom ? h("button", { class: "linkbtn", type: "button", onclick: () => openCustom(O.custom.find((y) => y.id === c.id)) }, "編輯") : null);
  }
  function ownerTierBar() {
    const hidden = tierPool().filter((c) => c.hidden);
    return h("div", { class: "card small tb-ownbar" },
      h("p", { class: "xs muted", style: "margin:0 0 6px" }, "調整 T 表：每張卡下面可以改評級、換分區、用 ◀ ▶ 排順序。分支在這個模式會拆開成自己的卡片，方便調整。改完自動儲存，下次更新時套到正式站。"),
      h("button", { class: "btn", type: "button", onclick: () => openCustom(null) }, "＋ 手動加一套陣容"),
      O.custom.length ? h("p", { class: "xs", style: "margin:6px 0 0" }, `你加的陣容 ${O.custom.length} 套：點進去排棋盤、放裝備，按「更新到正式站」就會上線（數據之後補）。`) : null,
      hidden.length ? h("p", { class: "xs", style: "margin:6px 0 0" }, "已隱藏：", hidden.map((c, i) => [i ? "、" : "", h("button", { class: "linkbtn", type: "button", onclick: async () => { try { if (c.custom) { const y = O.custom.find((z) => z.id === c.id); await saveCustom({ ...y, tier: c.tier || "B", hidden: false }); } else await saveTier(c.id, { tier: c.tier || "B" }); renderTiers(); } catch {} } }, c.name + "（拿回來）")])) : null);
  }
  async function saveCustom(x) {
    const doc = { ...x, at: new Date().toISOString() };
    await O.db.doc("customComps/" + x.id).set(doc);
    O.custom = O.custom.filter((y) => y.id !== x.id).concat(doc);
  }
  const champGroups = (used = new Set()) => [1, 2, 3, 4, 5].map((cost) => ({ label: `${cost} 費`, items: D.gamedata.champions.filter((x) => x.cost === cost).map((x) => ({ key: x.key, name: champName(x.key) + (used.has(x.key) ? "（已選）" : ""), ico: icon("champion", x.key, "sm") })) })).filter((g) => g.items.length);
  // pre（站主 2026-12-21「讓我能直接點完陣容然後加入陣容到T度表」）：從陣容編輯器帶進來的棋盤 { units: 編輯器的棋子（含站位、星級、裝備）, code }
  function openCustom(cur, pre = null) {
    $("#editor")?.remove();
    const st = cur ? { ...cur, units: [...(cur.units || [])] } : { id: (S19 ? "custom19_" : "custom_") + Date.now().toString(36), season: SEASON, name: "", lane: "normal", tier: "B", carrier: null, units: [], note: "", order: 999 };
    if (!cur && pre?.units?.length) {
      // 主C 先猜：裝備最多的、同件數取費用高的（站主可以點棋子改）
      const us = champsOnly(pre.units);
      const best = [...us].sort((a, b) => (b.items?.length || 0) - (a.items?.length || 0) || (CH[b.key]?.cost || 0) - (CH[a.key]?.cost || 0))[0];
      st.units = [...new Set(us.map((u) => u.key))].slice(0, 10);
      st.carrier = best?.key || st.units[0] || null;
      if (pre.code) st.code = pre.code;
    }
    const name = h("input", { type: "text", "aria-label": "陣容名稱", placeholder: "例：重裝易大師" }); name.value = st.name;
    const note = h("textarea", { rows: "3", "aria-label": "給 Claude 的說明", placeholder: "例：3-2 前易大師 2 星就轉，主坦給蔚" }); note.value = st.note;
    // 站主 2026-12-01：這套是誰教的（陣容頁最上面會大大寫出來、跟他道謝）
    const crName = h("input", { type: "text", "aria-label": "教這套的人", placeholder: "例：璃娜Rina", maxlength: "30" }); crName.value = st.credit?.name || "";
    const crText = h("input", { type: "text", "aria-label": "想跟他說的話", placeholder: "選填，例：謝謝 Rina 教我這套！", maxlength: "120" }); crText.value = st.credit?.text || "";
    const msg = h("p", { class: "xs muted", role: "status" });
    const chips = h("div", { class: "row" });
    const drawUnits = () => {
      chips.textContent = "";
      for (const k of st.units) chips.append(h("button", { class: "chip" + (k === st.carrier ? " carrier" : ""), type: "button", "aria-pressed": k === st.carrier ? "true" : "false", title: "點一下設成主C；再點一下移除",
        onclick: () => { if (st.carrier === k) { st.units = st.units.filter((x) => x !== k); st.carrier = st.units[0] || null; } else st.carrier = k; drawUnits(); } }, icon("champion", k, "xs"), champName(k), k === st.carrier ? "（主C）" : ""));
      chips.append(h("button", { class: "chip add", type: "button", onclick: () => openPicker("加棋子", champGroups(new Set(st.units)), (k) => { if (!st.units.includes(k) && st.units.length < 10) st.units.push(k); st.carrier ||= k; drawUnits(); }) }, "＋ 棋子"));
    };
    drawUnits();
    // 站主 2026-11-27：加陣容也可以貼遊戲「戰術規劃」的分享碼，自動認出棋子（最多 10 隻）
    const code = h("input", { type: "text", class: "fx-code-in", placeholder: "貼上遊戲戰術規劃的分享碼（02 開頭），自動認出棋子", "aria-label": "遊戲戰術規劃的分享碼", autocomplete: "off", spellcheck: "false" });
    const seen = h("p", { class: "xs muted", "aria-live": "polite" });
    // 站主 2026-11-27 在 S18 的 T 度表貼 S19 的碼「不能加棋子」「不能讀代碼」：S18 那邊只有 S18 的棋子 → 直接講清楚，給一顆切到 S19 的按鈕
    const toS19 = () => h("a", { class: "btn ghost xs", href: seasonHref(19) + "#tierlist" }, "切到 S19 的 T 度表");
    code.addEventListener("input", () => {
      if (!code.value.trim()) { seen.textContent = ""; return; }
      if (!S19 || !D.codeTable19) { seen.textContent = ""; seen.append("這串是 S19 的分享碼，這裡是 S18 的 T 度表，認不出來。先", toS19(), "，再按「手動加一套陣容」貼一次。"); return; }
      const got = decode19(code.value, null);
      if (!got || !got.keys.length) { seen.textContent = "認不出這個分享碼：要是遊戲裡戰術規劃「匯出」的那串（02 開頭）。"; return; }
      st.units = [...new Set(got.keys)].slice(0, 10);
      st.code = (/02[0-9a-f]{30}(TFTSet\d+)?/i.exec(code.value.replace(/\s+/g, "")) || [""])[0];  // 站主 2026-12-01「已經是我貼給你的了不要再讓我在下面貼陣容代碼」：貼的碼留著，陣容頁的分享碼直接用
      if (!st.units.includes(st.carrier)) st.carrier = st.units[0];
      drawUnits();
      seen.textContent = `認出 ${st.units.length} 隻。主C 先當第一隻，點棋子可以改。` + (got.odd.length ? `要確認：${got.odd.join("；")}。` : "");
    });
    const selOf = (label, opts, val, on) => { const s = h("select", { "aria-label": label }, opts.map(([v, l]) => h("option", { value: v, selected: v === val ? true : null }, l))); s.addEventListener("change", () => on(s.value)); return s; };
    const close = () => sheet.remove();
    const save = async () => {
      st.name = name.value.trim(); st.note = note.value.trim();
      const cn = crName.value.trim(), ct = crText.value.trim();
      if (cn) st.credit = { name: cn, ...(ct ? { text: ct } : {}) }; else delete st.credit;
      if (!st.name) { msg.textContent = "請填陣容名稱。"; return; }
      if (!st.carrier) { msg.textContent = "請至少加一隻棋子（第一隻是主C，可以點棋子改）。"; return; }
      msg.textContent = "儲存中…";
      try {
        await saveCustom(st);
        // 第一次存：用選的棋子先做一張棋盤（主C 排第一隻；站位到那一頁排，之後以棋盤為準）
        if (!O.boards[st.id] && pre?.units?.length) {
          // 從陣容編輯器加的：棋盤照編輯器排的原樣存（站位、星級、裝備都留著），人口＝棋盤上的人口
          const L = Math.max(1, Math.min(10, popU(pre.units)));
          const bd = { compId: st.id, main: L, ["lv" + L]: { units: pre.units.map((u) => ({ key: u.key, star: u.star || 1, items: [...(u.items || [])], pos: Array.isArray(u.pos) ? [...u.pos] : null })) }, at: new Date().toISOString() };
          await O.db.doc("boards/" + st.id).set(bd); O.boards[st.id] = bd;
        } else if (!O.boards[st.id] && st.units.length) {
          const ks = [st.carrier, ...st.units.filter((k) => k !== st.carrier)];
          const L = Math.max(5, Math.min(10, ks.reduce((n, k) => n + (CH[k]?.slots || 1), 0)));
          const bd = { compId: st.id, main: L, ["lv" + L]: { units: ks.map((k) => ({ key: k, star: (CH[k]?.cost || 1) >= 5 ? 1 : 2, items: [], pos: null })) }, at: new Date().toISOString() };
          await O.db.doc("boards/" + st.id).set(bd); O.boards[st.id] = bd;
        }
        close(); renderTiers(); ownerNotice(pre?.units?.length ? "已加入 T 度表（棋盤照編輯器排的存好了）。按「更新到正式站」就會上線，數據之後補。" : "已加入。在這頁排棋盤、放裝備，按「更新到正式站」就會上線。");
        if (!cur) location.hash = "#" + slug(st.id);
      }
      catch (e) { msg.textContent = "儲存失敗：" + (e?.message || "請再試一次"); }
    };
    const del = async () => {
      try { await O.db.doc("customComps/" + st.id).delete(); O.custom = O.custom.filter((y) => y.id !== st.id);
        try { await O.db.doc("boards/" + st.id).delete(); delete O.boards[st.id]; } catch { /* 棋盤留著也不會顯示 */ }
        close(); renderTiers(); if (location.hash === "#" + slug(st.id)) location.hash = "#tierlist"; ownerNotice("已刪除。"); }
      catch (e) { msg.textContent = "刪除失敗：" + (e?.message || "請再試一次"); }
    };
    const sheet = h("div", { id: "editor", class: "sheet-bg", onclick: (ev) => { if (ev.target === sheet) close(); } },
      h("div", { class: "sheet", role: "dialog", "aria-label": cur ? "編輯手動加的陣容" : "手動加一套陣容" },
        h("b", null, cur ? "編輯手動加的陣容" : pre?.units?.length ? "把這個棋盤加進 T 度表" : "手動加一套陣容"),
        pre?.units?.length ? h("p", { class: "xs muted", style: "margin:4px 0" }, `棋盤照編輯器排的存（${popU(pre.units)} 人口，站位、星級、裝備都留著）。填名稱、選分區和評級就好。`) : null,
        S19 || cur ? null : h("p", { class: "notice small", style: "margin:6px 0" }, "現在是 S18（停更）的 T 度表，這裡選得到的只有 S18 的棋子。要加 S19 的陣容，先", toS19(), "。"),
        h("label", { class: "small" }, "名稱", name),
        h("div", { class: "row" }, h("label", { class: "small" }, "分區", selOf("分區", LANES.map((l) => [l.id, l.label]), st.lane, (v) => (st.lane = v))),
          h("label", { class: "small" }, "評級", selOf("評級", [["S", "S"], ["A", "A"], ["B", "B"], ["C", "C"]], st.tier, (v) => (st.tier = v)))),
        h("div", { class: "small" }, h("b", null, "棋子"), h("span", { class: "xs muted" }, "（第一隻是主C，點棋子可以改主C）"), chips),
        pre?.units?.length ? null : h("div", { class: "small" }, code, seen),
        h("label", { class: "small" }, "教這套的人（選填，陣容頁最上面會寫是他教的、跟他道謝）", crName),
        h("label", { class: "small" }, "想跟他說的話（選填）", crText),
        h("label", { class: "small" }, "給 Claude 的說明（選填）", note),
        h("div", { class: "row" }, h("button", { class: "btn", type: "button", onclick: save }, "儲存"),
          cur ? h("button", { class: "btn ghost", type: "button", onclick: del }, "刪除這套") : null,
          h("button", { class: "btn ghost", type: "button", onclick: close }, "取消")),
        msg));
    document.body.append(sheet);
    name.focus();
  }
  function openPicker(title, groups, onPick) {
    $("#picker-sheet")?.remove();
    const q = h("input", { type: "search", placeholder: "搜尋名稱", "aria-label": "搜尋" });
    const tabs = h("div", { class: "tabs", role: "tablist" }), body = h("div", { class: "pgrid" }), catbar = h("div");
    let g = 0, cat = "all";
    const show = () => {
      tabs.textContent = ""; body.textContent = ""; catbar.textContent = "";
      groups.forEach((x, i) => tabs.append(h("button", { type: "button", role: "tab", "aria-selected": i === g && !q.value ? "true" : "false", onclick: () => { g = i; cat = "all"; q.value = ""; show(); } }, x.label)));
      const term = q.value.trim();
      const mk = (x) => h("button", { class: "pick", type: "button", onclick: () => { sheet.remove(); onPick(x.key); } }, x.ico, h("span", null, x.name));
      const list = term ? groups.flatMap((x) => x.items).filter((x) => x.name.includes(term) || x.key.toLowerCase().includes(term.toLowerCase())) : groups[g].items;
      if (!term && groups[g].cats) {  // 成品／光明裝備：分類按鈕＋「全部」時分區
        catbar.append(catChips(list, cat, (id) => { cat = id; show(); }));
        const nodes = catView(list, cat, mk);
        body.append(...nodes);
        if (!nodes.length) body.append(h("p", { class: "small muted" }, "找不到。"));
        return;
      }
      for (const x of list) body.append(mk(x));
      if (!list.length) body.append(h("p", { class: "small muted" }, "找不到。"));
    };
    q.addEventListener("input", show);
    const sheet = h("div", { id: "picker-sheet", class: "sheet-bg", onclick: (ev) => { if (ev.target === sheet) sheet.remove(); } },
      h("div", { class: "sheet tall", role: "dialog", "aria-label": title }, h("div", { class: "row between" }, h("b", null, title), h("button", { class: "btn ghost", type: "button", onclick: () => sheet.remove() }, "關閉")), q, tabs, catbar, body));
    document.body.append(sheet); show();
  }

  /* ---------- 棋盤編輯器（站主）：四排七格；點棋子選取、點空格移動、拖曳可交換；星級、裝備、加減棋子 ---------- */
  const BSTATE = {};
  const TANKY = /Gargoyle|Warmog|Steadfast|Bramble|DragonsClaw|SpiritVisage|Sunfire|Crownguard|AdaptiveHelm|ProtectorsVow|Evenshroud|TitansResolve/;
  const clone = (x) => JSON.parse(JSON.stringify(x));
  // 裝備分類（站主 2026-11-11：「裝備要分類，至少要分出物理裝、魔攻裝、攻速裝、啟動裝等等」；隊伍編輯器的挑選視窗和旁邊常駐的挑選區都用這張表）
  // 注意：這張表是從戰鬥模擬器 site/sim/ui/item-cats.js 複製來的（app.js 是單一檔案、沒有模組系統）。改一邊要改另一邊（兩邊的內容要一樣）。
  const ITEM_CATS = [
    { id: "ad", zh: "物理" }, { id: "ap", zh: "魔攻" }, { id: "as", zh: "攻速" }, { id: "mana", zh: "啟動（回魔）" },
    { id: "tank", zh: "坦克" }, { id: "util", zh: "功能" }, { id: "tactician", zh: "棋手裝" },
  ];
  const ITEM_CAT_MAP = {
    // 物理
    Deathblade: ["ad"], InfinityEdge: ["ad"], Bloodthirster: ["ad"], SteraksGage: ["ad", "tank"], EdgeOfNight: ["ad", "as"],
    GiantSlayer: ["ad", "as", "ap"], HandOfJustice: ["ad", "ap", "mana"], StrikersFlail: ["ad", "ap"], KrakensFury: ["ad", "as"],
    // 魔攻
    RabadonsDeathcap: ["ap"], JeweledGauntlet: ["ap"], ArchangelsStaff: ["ap"], Morellonomicon: ["ap"], HextechGunblade: ["ap", "ad"],
    // 攻速
    RedBuff: ["as"], GuinsoosRageblade: ["as", "ap"], LastWhisper: ["as", "ad"], NashorsTooth: ["ap", "as"], VoidStaff: ["ap", "as"],  // 站主 2026-11-11：虛空之杖、納什之牙是魔攻裝
    TitansResolve: ["as", "tank"], Quicksilver: ["as", "util"],
    // 啟動（回魔）
    BlueBuff: ["mana", "ad", "ap"], SpearOfShojin: ["mana", "ad", "ap"], AdaptiveHelm: ["mana", "tank"], ProtectorsVow: ["mana", "tank"],
    // 坦克
    BrambleVest: ["tank"], DragonsClaw: ["tank"], GargoyleStoneplate: ["tank"], WarmogsArmor: ["tank"], SunfireCape: ["tank"],
    Evenshroud: ["tank"], IonicSpark: ["tank", "ap"], SpiritVisage: ["tank"], SteadfastHeart: ["tank"], Crownguard: ["tank", "ap"],
    // 功能
    ThiefsGloves: ["util"],
    // 棋手裝
    TacticiansCape: ["tactician"], TacticiansCrown: ["tactician"], TacticiansShield: ["tactician"],
  };
  const catsOf = (key) => ITEM_CAT_MAP[key] || ITEM_CAT_MAP[String(key).replace(/_?Radiant$/, "")] || ["util"];  // 第一個是主要分類（「全部」時分區用），其餘只影響篩選；光明裝照原本那件
  const primaryCat = (key) => catsOf(key)[0];
  const catChips = (items, cur, onPick) => h("div", { class: "row pcats", role: "group", "aria-label": "裝備分類" },
    [{ id: "all", zh: "全部" }, ...ITEM_CATS].filter((c) => c.id === "all" || items.some((x) => catsOf(x.key).includes(c.id)))
      .map((c) => h("button", { class: "chip", type: "button", "aria-pressed": cur === c.id ? "true" : "false", onclick: () => onPick(c.id) }, c.zh)));
  // 「全部」：照主要分類分區（物理／魔攻／攻速／啟動／坦克／功能／棋手裝）；選了某一類：只留屬於那一類的（一件可以屬於多類）
  function catView(items, cat, mk) {
    if (cat !== "all") return items.filter((x) => catsOf(x.key).includes(cat)).map(mk);
    const out = [];
    for (const c of ITEM_CATS) { const xs = items.filter((x) => primaryCat(x.key) === c.id); if (xs.length) out.push(h("h4", { class: "pgh" }, c.zh), ...xs.map(mk)); }
    return out;
  }
  // 挑裝備的分頁（挑選視窗和常駐挑選區共用）：成品和光明裝備（cats）有分類按鈕
  function itemGroups() {
    const g = D.gamedata, mk = (arr) => arr.map((x) => ({ key: x.key, name: itemName(x.key), ico: icon("item", x.key, "sm") }));
    return [
      { label: "一般成裝", cats: true, items: mk(g.items.filter((x) => (x.kind || "completed") === "completed")) },
      { label: "光明", cats: true, items: mk((g.extraItems || []).filter((x) => x.kind === "radiant")) },
      { label: "神器", items: mk([...g.items.filter((x) => x.kind === "artifact"), ...(g.extraItems || []).filter((x) => x.kind === "artifact")]) },
      { label: "徽章", items: mk(g.emblems || []) },
      { label: "其他", items: mk((g.extraItems || []).filter((x) => x.kind === "special")) },
    ].filter((x) => x.items.length);
  }
  // 站主 2026-12-05：存過的盤有兩隻棋子疊在同一格（正式站只看得到一隻）。原因是更高等級的盤不完整時（fullBoard）
  // 把下面一等的棋子帶上來、照舊用下面那等的位置，剛好撞到站主在這一等擺的棋子。
  // → 任何把棋子放進盤面的路徑：目標格有棋子就放最近的空格（六角格距離，同距離先找同一排）；存檔前再檢查一次，有疊的把後放的那隻挪開，不刪棋子。
  const hexDist = (a, b) => { const q = (p) => p[1] - (p[0] - (p[0] & 1)) / 2, dq = q(a) - q(b), dr = a[0] - b[0]; return Math.max(Math.abs(dq), Math.abs(dr), Math.abs(dq + dr)); };  // 奇數排往右縮半格（.brow.odd）
  function freeCellNear(units, pos, self = null) {
    const used = new Set((units || []).filter((x) => x !== self && Array.isArray(x.pos)).map((x) => x.pos.join(",")));
    if (Array.isArray(pos) && !used.has(pos.join(","))) return [...pos];
    let best = null, bd = Infinity;
    for (let r = 0; r < 4; r++) for (let col = 0; col < 7; col++) {
      if (used.has(r + "," + col)) continue;
      const d = Array.isArray(pos) ? hexDist(pos, [r, col]) * 10 + Math.abs(r - pos[0]) : 0;
      if (d < bd) { bd = d; best = [r, col]; }
    }
    return best;   // 28 格都滿才會是 null（實際放不到那麼多）
  }
  // 同一盤有兩隻在同一格：先放的（陣列前面的）留著，後放的挪到最近的空格；回傳被挪的 [{u, from, to}]
  function unstack(units) {
    const seen = new Set(), moved = [];
    for (const u of units || []) {
      if (!Array.isArray(u.pos)) continue;
      const k = u.pos.join(",");
      if (!seen.has(k)) { seen.add(k); continue; }
      const to = freeCellNear(units, u.pos, u);
      if (!to) continue;   // 盤面全滿：不刪棋子，留著讓站主自己挪
      moved.push({ u, from: [...u.pos], to }); u.pos = to; seen.add(to.join(","));
    }
    return moved;
  }
  const unstackCopy = (us) => { const xs = us.map((u) => ({ ...u, pos: Array.isArray(u.pos) ? [...u.pos] : u.pos })); unstack(xs); return xs; };   // 複製公式：來源盤有疊的，複製出來的先挪開（不改來源）
  const cellName = (p) => (p ? "ABCD"[p[0]] + (p[1] + 1) : "—");
  function autoPlace(units, c, ref) {
    const taken = new Set(units.filter((u) => u.pos).map((u) => u.pos.join(",")));
    const tank = new Set(c.roles?.tank || []), car = new Set([...(c.roles?.mainC || []), ...(c.roles?.subC || [])]);
    for (const u of units) {
      if (u.pos) continue;
      const r = ref?.find((x) => x.key === u.key && x.pos && !taken.has(x.pos.join(",")));
      if (r) { u.pos = [...r.pos]; taken.add(u.pos.join(",")); continue; }
    }
    // 站主 2026-11-21：「後排單位就要放在後排，前排單位就要放在前排；有石像鬼就讓它第一個擋的前排」
    // 照射程分：近戰（射程 ≤2）放第一排、遠程放最後一排；拿石像鬼磐核的放第一排正中間（最先被打），其他坦再往兩邊；
    // 主C、副C 放最後一排角落。站主存過的位置（有 pos）和同陣容其他等級站主排過的位置（ref）照舊不動。
    const rest = units.filter((u) => !u.pos && !isPlant(u));
    const rng = (u) => CH[u.key]?.range;
    const tanky = (u) => tank.has(u.key) || (u.items || []).some((i) => TANKY.test(i));
    const garg = (u) => (u.items || []).some((i) => /Gargoyle/.test(i));
    const isFront = (u) => garg(u) || (rng(u) != null ? rng(u) <= 2 : tanky(u));
    const front = rest.filter(isFront).sort((a, b) => (garg(b) - garg(a)) || (tanky(b) - tanky(a)));
    const back = rest.filter((u) => !isFront(u)).sort((a, b) => (car.has(b.key) - car.has(a.key)) || ((b.items || []).length - (a.items || []).length));
    const put = (u, rows, cols) => { outer: for (const rr of rows) for (const cc of cols) if (!taken.has(rr + "," + cc)) { u.pos = [rr, cc]; taken.add(rr + "," + cc); break outer; } };
    for (const u of front) put(u, [0, 1, 2, 3], [3, 2, 4, 1, 5, 0, 6]);
    for (const u of back) put(u, [3, 2, 1, 0], [0, 6, 1, 5, 2, 4, 3]);
    for (const u of units) if (!u.pos) put(u, [1, 2, 0, 3], [3, 2, 4, 1, 5, 0, 6]);
    return units;
  }
  function freshState(c, useSaved) {
    const sv = useSaved ? O.boards[c.id] : null;
    // 站主存過的：沒存的等級才用資料的棋盤；資料裡「站主的棋盤」是建置時套上去的（可能換過人口），站主存的那份已經有了，不重複拿
    const dataB = (lv) => { const b = c.boards?.["lv" + lv]; return b?.units && !(sv && b.source === "owner") ? b : null; };
    const has = (lv) => !!sv?.["lv" + lv]?.units?.length;   // 存的時候那一等是空的＝沒排過，用資料的盤（站主 2026-12-24「9等為甚麼沒有盤」）
    const pick = (lv) => (has(lv) ? clone(sv["lv" + lv].units).map((u) => (u.plant ? { ...u, key: "plant:" + u.plant, items: [] } : u)) : (dataB(lv) ? layoutIfData(dataB(lv), clone(dataB(lv).units).map((u) => ({ ...u, items: u.items || [], pos: Array.isArray(u.pos) ? u.pos : null }))) : []));
    const ip = (lv) => (has(lv) ? null : dataB(lv)?.idolPos);
    const d8 = withPlants(autoPlace(pick(8), c, null), ip(8));
    const data = { 8: d8, 9: withPlants(autoPlace(pick(9), c, d8), ip(9)) };
    if (c.rerollLevel) data[c.rerollLevel] = withPlants(autoPlace(pick(c.rerollLevel), c, d8), ip(c.rerollLevel));
    for (const lv of levelsOf(c)) if (!data[lv]) data[lv] = withPlants(autoPlace(pick(lv), c, d8), ip(lv));
    // 站主 2026-11-08：人口跟著棋子走 → 存過或資料裡有的其他人口（例：拿到剩 7 隻的 8-4 盤＝7 人口）也要載入
    for (const lv of [5, 6, 7, 8, 9, 10]) if (!data[lv] && (sv?.["lv" + lv]?.units?.length || dataB(lv)?.units?.length)) data[lv] = withPlants(autoPlace(pick(lv), c, d8), ip(lv));
    // 站主存的棋盤人口和等級對不上（例：存在 8 人口、其實只有 7 隻）→ 跟建置（owner_content.apply_boards）一樣，當作實際人口那一等（那一等沒存過才搬）
    let moved = null;
    // 主圖等級：站主存過的（sv.main）；舊的存檔沒有 main，用資料的主圖等級（不看建置換過的 ownerMain），打開編輯器時再整條一起移（boardEditor 的 relevel）
    const ml = sv ? (sv.main || mainLevel({ ...c, ownerMain: null, boards: c.boardsBase || c.boards })) : mainLevel(c);  // boardsBase＝套站主棋盤之前的資料
    if (sv) for (const L of [10, 9, 8, 7, 6, 5]) {
      const us = sv["lv" + L]?.units;
      if (!us?.length || [ml, c.rerollLevel].includes(L)) continue;
      const P = champsOnly(us).reduce((n, u) => n + (CH[u.key]?.slots || 1), 0);
      if (P !== L && P >= 5 && P <= 10 && P !== c.rerollLevel && !sv["lv" + P]?.units?.length) { data[P] = data[L]; data[L] = []; moved ||= `之前存在 ${L} 人口的棋盤場上是 ${P} 人口，改成 ${P} 人口的棋盤。按「儲存棋盤」就會存成這樣。`; }
    }
    // 之前存的盤有兩隻疊在同一格（2026-12-05 修好以前存的）：打開時把後放的那隻挪到最近的空格，按儲存才會存
    for (const lv of Object.keys(data)) {
      const mv = unstack(data[lv]).filter((x) => !isPlant(x.u));
      if (mv.length) moved = [moved, `${lv} 人口的棋盤有棋子疊在同一格，已把${mv.map((x) => `${champName(x.u.key)}從 ${cellName(x.from)} 挪到 ${cellName(x.to)}`).join("、")}。按「儲存棋盤」就會存成這樣。`].filter(Boolean).join(" ");
    }
    const two = (lv) => !!((sv?.["lv" + lv]) || c.boards?.["lv" + lv] || {}).twoMarks;
    const main = ml && (champsOnly(data[ml]).length || levelsOf(c).includes(ml)) ? ml : Object.keys(data).map(Number).sort((a, b) => a - b).find((lv) => champsOnly(data[lv]).length) || 8;
    data[main] ||= [];
    // 旁邊「可以替換」：站主存過就用站主的，沒有就用資料算的（站主一改就整份變成站主的）
    const flex = clone(sv?.flex || c.flex || {});
    for (const xs of Object.values(flex)) for (const x of xs || []) x.items ||= {};
    return { lv: main, main, sel: null, dirty: !!moved, two: Object.fromEntries(Object.keys(data).map((lv) => [lv, two(lv)])), msg: moved || (sv ? "目前是你存過的棋盤。" : "預先放好最常見的完整棋盤與推薦裝備，直接調整後按儲存。"), data,
      flex, flexOwned: !!sv?.flex, flexHide: [...(sv?.flexHide || [])], fxOn: false, fxTag: null, side: null, flexForm: null };
  }
  const RIFT = "Riftbeast";
  const MARK_ICON = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAQAAADZc7J/AAABLElEQVR42t2VsY1CMRBEXcKJGlzBVXDhlyjhEhpwejEtOLsyiFzDhcQrgpNI6OIh8S1GK2M2RbzM35rZXe8I0tvBkQPb6e2WA//PDb4A+OVjvOEPgF3UwwmAU3JQWDmnCH5YaV7eqbHBJ3RK/7Igvh+LANoqIHOn3zb3pUMFHQxUFXzDICQGzLlJBMJ1ZOTbQIbsNeWEcu+vDqWWJJhx7Duot14MP46gMSOTu9zTvEFlgnYjNJLeoDBD1T2FRQbPMCXR43Mgqk7DKo2KMJd113LB/LoAo/i3oiQxNsaOC7Ls887XuH/0vsO5IvbeYIMhstKhjZMRxkZqxVlkVaRJPsRYDMuqSscgL04Y51H9hb9KlJlBUF2QsamBkVOMguQMbFo7Ngnqhib1tf9NryAMi4k94yy8AAAAAElFTkSuQmCC";  // 遊戲檔案 trait_icon_18_riftbeast（32×32），內嵌避免多一個檔案
  // 首領標記：Riot 官方繁中（峽谷巨獸特性說明「使用首領標記賦予峽谷巨獸專屬增益」）；圖示用遊戲檔案裡的峽谷巨獸特性圖示
  const markBadge = () => h("span", { class: "mark-badge", title: "首領標記" }, h("img", { src: MARK_ICON, alt: "", width: 14, height: 14 }));
  const isRift = (k) => (CH[k]?.traits || []).includes(RIFT);
  const riftOn = (units) => units.filter((u) => isRift(u.key)).length >= ((TR[RIFT]?.breakpoints || [3])[0]);
  function traitsOf(units) {
    const t = {};
    units = champsOnly(units);
    for (const u of units) for (const k of CH[u.key]?.traits || []) t[k] = (t[k] || 0) + 1;
    for (const u of units) for (const it of u.items || []) { const tk = EM[it]?.trait || (it.endsWith("Emblem") ? it.slice(0, -6) : null); if (tk) t[tk] = (t[tk] || 0) + 1; }
    for (const k of STARTR) if (t[k]) t[k] = starTraitN(units, k);
    return Object.entries(t).map(([k, n]) => { const bp = TR[k]?.breakpoints || []; const hit = bp.filter((x) => x <= n); const next = bp.find((x) => x > n);
      return { k, n, on: hit.length > 0, label: `${traitName(k)} ${n}${next ? "/" + next : ""}` }; })
      .sort((a, b) => b.on - a.on || b.n - a.n);
  }
  // 站主 2026-11-09：「只要我點到其他地方自動幫我按這個完成」→ 選了棋子（或旁邊一欄的棋子）時，點到棋盤、選取面板、挑選視窗以外的地方＝按「完成」
  // 用 click（不是 pointerdown，不會吃掉那一下）：點在編輯器外面＝先收起再做那一下（索引、連結算位置時版面已經變好）；
  // 點在編輯器裡面的其他按鈕＝先讓按鈕做完自己的事再收起（重畫編輯器會換掉那顆按鈕）
  // 站主 2026-11-11：「ctrl+z 可以回復上一個動作 ctrl+shift+z 則是撤回回復」→ 編輯器的復原／重做。
  // 歷史＝每次重畫時的快照（棋盤、旁邊「可以替換」、首領標記／騎乘者都在棋子裡；只有選取、目前看哪個人口不算），每個陣容的編輯器各一份，
  // 存了棋盤之後保留（復原後會變成「有未儲存的變更」，要再存）；「取消變更」「恢復資料預設」會清掉。上限 100 步；復原後做新動作就清掉重做。
  // 快捷鍵只在編輯器開著時攔截（焦點在輸入框／下拉時不攔，讓瀏覽器自己處理），多個編輯器時以最後操作的那個為準。和戰鬥模擬器 sim/ui/history.js 同一套規則。
  const BHIST = {};
  let beKeysOn = false, beLast = null;
  function beKeysInit() {
    if (beKeysOn) return;
    beKeysOn = true;
    const mark = (ev) => { const be = ev.target.closest?.(".be"); if (be) beLast = be; };
    document.addEventListener("pointerdown", mark, true); document.addEventListener("focusin", mark, true);
    document.addEventListener("keydown", (ev) => {
      if (ev.defaultPrevented || ev.altKey || !(ev.ctrlKey || ev.metaKey)) return;
      const k = String(ev.key || "").toLowerCase();
      const act = k === "z" ? (ev.shiftKey ? "redo" : "undo") : k === "y" && !ev.shiftKey ? "redo" : null;
      if (!act) return;
      const t = ev.target, tag = (t?.tagName || "").toLowerCase();
      if (tag === "textarea" || tag === "select" || t?.isContentEditable || (tag === "input" && !["button", "checkbox", "radio", "range", "submit", "reset", "image", "file", "color"].includes((t.type || "text").toLowerCase()))) return;
      if (document.querySelector("[role=dialog]")) return;
      const bes = [...document.querySelectorAll(".be")].filter((x) => x._undo);
      const be = beLast && beLast.isConnected && bes.includes(beLast) ? beLast : bes[bes.length - 1];
      if (!be) return;
      ev.preventDefault();
      be[act === "undo" ? "_undo" : "_redo"]();
    });
  }
  let beDismissOn = false;
  function beDismissInit() {
    if (beDismissOn) return;
    beDismissOn = true;
    const skip = (t) => !(t instanceof Element) || !t.isConnected || !!t.closest(".board.edit, .selp, .dock, #picker-sheet, .fxpanel .fhex, .fxpanel .fx-mini, [role=dialog], .owner-note");
    const all = () => { for (const be of document.querySelectorAll(".be")) be._dismiss?.(); };
    document.addEventListener("click", (ev) => { if (!skip(ev.target) && !ev.target.closest(".be")) all(); }, true);
    document.addEventListener("click", (ev) => { if (!skip(ev.target) && ev.target.closest(".be")) all(); });
  }
  function boardEditor(c) {
    const root = h("div", { class: "be" });
    const st = BSTATE[c.id] ||= freshState(c, true);
    beDismissInit(); beKeysInit();
    // 編輯器盤上也畫①②（站主 2026-11-26 本命標誌裝在棋子上）
    const biasN = (u) => { if (!S19 || isPlant(u)) return 0; const us = st.data[st.lv] || []; if (traitN(us, HS) < 3) return 0; const bb = bias19(c);
      return u.key === bb.b1 ? 1 : traitN(us, HS) >= 5 && u.key === bb.b2 ? 2 : 0; };
    biasAt = (cc, r, col) => (cc.id !== c.id ? undefined : (st.data[st.lv] || []).find((x) => !isPlant(x) && x.pos && x.pos[0] === r && x.pos[1] === col)?.key ?? null);
    // 編輯器的等級：資料的等級＋現在有棋子的等級（人口跟著棋子走，可能換到 5～9 任何一等）
    // 站主 2026-11-13：「5人口的話就有要有升等要補，6、7、8等」→ 主圖以上每一等都列（升等要補、調整其他人口）
    const edLv = () => [...new Set([...levelsOf(c), st.main, ...[5, 6, 7, 8, 9].filter((L) => L > st.main), ...Object.keys(st.data).map(Number).filter((L) => champsOnly(st.data[L]).length)])].filter((L) => L >= 5 && L <= 10).sort((a, b) => a - b);  // 站主 2026-11-27：可以放到 10 隻（10 人口的盤有放棋子才列出來）
    const mqWide = matchMedia("(min-width: 1000px)"), wide = () => mqWide.matches;   // 桌機（棋盤旁邊有一欄）／手機（單欄）
    // ---- 復原／重做（見 beKeysInit 的說明）
    const bh = () => (BHIST[c.id] ||= { stack: [], idx: -1 });
    const snapOf = () => JSON.stringify({ data: st.data, two: st.two, flex: st.flex, flexOwned: !!st.flexOwned, flexHide: st.flexHide || [], main: st.main });
    const unitSig = (u) => [u.key || u.plant, u.star, (u.items || []).join("+"), u.pos?.join(","), u.mark ? 1 : 0, u.rider ? 1 : 0].join("|");
    function histPush() {
      const H = bh(), k = snapOf();
      if (H.idx >= 0 && H.stack[H.idx] === k) return;
      H.stack = H.stack.slice(0, H.idx + 1); H.stack.push(k);
      if (H.stack.length > 100) H.stack.shift();
      H.idx = H.stack.length - 1;
    }
    function histGo(d) {
      const H = bh(), to = H.idx + d;
      if (to < 0 || to >= H.stack.length) return;
      const cur = JSON.parse(snapOf()), nxt = JSON.parse(H.stack[to]);
      H.idx = to;
      // 看哪個人口變了就切到那個人口；選取變動的那隻（被移除的棋子回來就選牠）
      const lvs = [...new Set([...Object.keys(cur.data), ...Object.keys(nxt.data)])].map(Number);
      const diff = lvs.filter((lv) => JSON.stringify(cur.data[lv] || []) !== JSON.stringify(nxt.data[lv] || []));
      st.data = nxt.data; st.two = nxt.two; st.flex = nxt.flex; st.flexOwned = nxt.flexOwned; st.flexHide = nxt.flexHide || []; st.main = nxt.main; st.fxTag = null;
      if (nxt.main !== cur.main) st.lv = st.main;  // 主圖人口變了（整條一起移）：回到主圖
      // 人口會跟著棋子數搬（relevel）：復原／重做後，看變動的人口裡「現在有棋子」的那張；沒有就留在原本那張，再不行回主圖
      const filled = diff.filter((lv) => champsOnly(nxt.data[lv] || []).length);
      if (filled.length && !filled.includes(st.lv)) st.lv = filled[0];
      else if (!filled.length && !champsOnly(nxt.data[st.lv] || []).length && st.lv !== st.main) st.lv = st.main;
      if (!st.data[st.lv]) st.lv = st.main;
      const had = new Set((cur.data[st.lv] || []).map(unitSig));
      st.sel = (st.data[st.lv] || []).find((u) => !isPlant(u) && !had.has(unitSig(u))) || null;
      st.side = null; st.pend = null; st.flexForm = null;
      st.dirty = true; st.msg = d < 0 ? "已復原上一步。要保留請按「儲存棋盤」。" : "已重做。要保留請按「儲存棋盤」。";
      draw();
    }
    root._undo = () => histGo(-1); root._redo = () => histGo(1);
    beLast = root;
    // 「可以替換」即時重算（站主 2026-12-11，見 autoFlex）：主圖跟資料的棋盤不一樣（或資料沒有這一等的替換）就照當下主圖重算主圖那一等；
    // 站主自己加的（沒有高手比例的）排前面照舊保留，跟它換同一隻的算出來的不列；站主刪掉的算出來的那組記在 flexHide，之後不再出現
    function syncAutoFlex() {
      const M = st.main, key = "lv" + M, units = st.data[M] || [];
      const ksOf = (us) => champsOnly(us).map((u) => u.key).filter(Boolean).sort().join(",");
      const ks = ksOf(units);
      if (!st.fxOn && ks === ksOf(c.boards?.[key]?.units) && (c.flex?.[key] || []).length) return;
      const tag = key + "|" + ks + "|" + (st.flexHide || []).join(",");
      if (st.fxTag === tag) return;
      const auto = autoFlex(c, units);
      if (!auto) return;
      st.fxOn = true; st.fxTag = tag;
      const cur = st.flex[key] || [], hide = new Set(st.flexHide || []);
      const manual = cur.filter((x) => x.share == null);
      const old = new Map(cur.map((x) => [fxSig(x), x]));
      st.flex[key] = [...manual, ...auto.filter((x) => !hide.has(fxSig(x)) && !manual.some((m) => fxSig(m) === fxSig(x) || m.out.some((k) => x.out.includes(k))))
        .map((x) => ({ ...x, items: old.get(fxSig(x))?.items || x.items }))];
    }
    const draw = () => {
      queueMicrotask(() => EDCODE[c.id]?.());  // 下面的分享碼跟著編輯器的主圖重算（2026-12-13）
      syncAutoFlex();
      histPush();
      const dkSc = dkList ? dkList.scrollTop : 0;   // 常駐挑選區是同一個元素、重畫時搬回來，捲動位置要自己記
      root.textContent = "";
      st.data[st.lv] = withPlants(st.data[st.lv]);  // 神木人數變了，植物跟著增減
      const units = st.data[st.lv];
      const pop = champsOnly(units).reduce((n, u) => n + (CH[u.key]?.slots || 1), 0);
      // 站主 2026-11-04：只放一張主圖的站位圖，其他人口放旁邊一區（升等要補、可以替換），要改其他人口從旁邊那區點進來
      const lvLabel = (lv) => (c.rerollLevel && lv === st.main ? `${lv} 等（賭${"一二三"[(c.rerollCost || 1) - 1]}費）` : `${lv} 人口`);
      const M = st.main;
      const main = h("div", { class: "be-main" });
      const live = Object.fromEntries(edLv().filter((lv) => champsOnly(st.data[lv]).length).map((lv) => ["lv" + lv, { status: "ok", units: st.data[lv] }]));
      const ed = { flex: st.flex, flexLevels: edLv().filter((lv) => lv === M || (lv > M && (champsOnly(st.data[lv]).length || levelsOf(c).includes(lv)))), stepLevels: edLv().filter((lv) => lv > M),
        sel: st.side, select: (k) => { st.side = k; st.flexForm = null; draw(); }, selPanel: sideSelPanel, ctx: sideCtx, addStep: pickStep, swapStep: pickSwap,
        delFlex: (lv, i) => { ownFlex(); const x = st.flex["lv" + lv][i]; if (x?.share != null) (st.flexHide ||= []).push(fxSig(x)); st.flex["lv" + lv].splice(i, 1); st.side = null; changed("已刪除這組替換。"); },
        flexForm: st.flexForm, openFlexForm: (lv) => { st.flexForm = { lv, out: [], in: [] }; st.side = null; draw(); }, flexFormBox };
      const side = sidePanel(c, M, live, ed);
      const wrap = h("div", { class: "bwrap has-side be-wrap" }, main, side);
      root.append(wrap);
      if (wide()) wrap.append(dock);   // 桌機：在棋盤旁邊（右欄最上面）；手機：在下面放在棋盤和選取面板之後（見下面）
      const put = (...xs) => main.append(...xs.filter(Boolean));
      // 每一等的盤都從這排切（原本藏在旁邊那欄最下面，站主 2026-12-24 說看不到）
      const barLv = edLv().filter((lv) => lv >= M);   // 主圖之前的等級不放（站主 2026-12-24「不用放主圖之前的等級圖」）
      if (barLv.length > 1) put(lvBar(barLv, st.lv, M, (lv) => { st.lv = lv; st.sel = null; draw(); }, (lv) => !champsOnly(st.data[lv] || []).length), h("p", { class: "xs muted", style: "margin:0 0 6px" }, "點哪一等就改哪一等的站位；「升等要補」是用這幾張算的，會跟著變。"));
      put(st.lv === M ? h("p", { class: "be-lv" }, h("b", null, "主圖："), lvLabel(M))
        : h("div", { class: "be-lv other" }, h("b", null, `正在調整 ${lvLabel(st.lv)} 的棋盤`), h("button", { type: "button", class: "btn ghost", onclick: () => { st.lv = M; st.sel = null; draw(); } }, `← 回主圖（${lvLabel(M)}）`)));
      // 這一等還沒有盤：一鍵把下面一等搬過來當底（站主 2026-12-24「有些盤得9等都沒東西是怎樣」）
      const below = !champsOnly(units).length && st.lv > M ? edLv().filter((x) => x < st.lv && champsOnly(st.data[x] || []).length).pop() : null;
      if (below) put(h("div", { class: "notice-lite be-copy" }, h("p", { style: "margin:0 0 8px" }, `${st.lv} 等還沒有盤，訪客那邊也不會顯示這一等。`),
        h("button", { type: "button", class: "btn", onclick: () => { st.data[st.lv] = withPlants(clone(st.data[below])); st.sel = null; changed(`已把 ${below} 等的盤搬過來，再補上 ${st.lv} 等的棋子就好。`); } }, `把 ${below} 等的盤搬過來`)));
      const ec = pop > st.lv ? candOf(live, st.lv) : null;  // 放的比人口多＝候選（站主 2026-11-09「放這些都可以」）
      const ecs = ec ? [...ec.cands] : [];
      put(ec ? h("p", { class: "small" }, `人口 ${st.lv}：固定 ${ec.fixed.length} 隻（和 ${ec.from} 人口一樣）＋虛線框的 ${ec.cands.length} 隻是候選，挑 ${ec.pick} 隻放（放哪${ec.pick > 1 ? "幾" : ""}隻都可以）`)
        : h("p", { class: "small" }, `人口 ${pop}／${st.lv}`, pop > st.lv ? h("b", { class: "warn" }, "（超出人口）") : null),
        // 站主 2026-11-26「預覽頁點擊這排羈絆的時候不要再是顯示效果，要變成像旁邊那樣的篩選」：點了＝右邊棋子只列這個羈絆（再點一次取消）
        trFilterRow(traitsOf(units)));
      put(biasRow(c, champsOnly(units)));   // 站主 11/20：心鋼本命在編輯器裡選
      const rOn = riftOn(units);
      if (rOn) put(markBox(units));
      if (spryOn(units)) put(riderBox(units));
      const ps = plantSummary(units);
      if (ps) put(h("p", { class: "small notice-lite" }, h("b", null, S19 ? "海灘樂器、煉獄偶像：" : "神木植物："), ps, S19 ? "（湊到羈絆會自動放上，不算人口，可以拖曳換位置）" : "（神木精靈啟動時自動放上，可以拖曳換位置）"));
      const grid = h("div", { class: "board edit", role: "grid", "aria-label": `${st.lv} 人口站位編輯，四排七格；上方為前排` });
      const at = (r, col) => units.find((u) => u.pos && u.pos[0] === r && u.pos[1] === col);
      for (let r = 0; r < 4; r++) {
        const row = h("div", { class: "brow" + (r % 2 ? " odd" : ""), role: "row" });
        for (let col = 0; col < 7; col++) {
          const u = at(r, col);
          const cd = u && ecs.includes(u);
          const cell = h("div", { class: "hex" + (u ? " has" : "") + (isPlant(u) ? " is-plant" : "") + (cd ? " cand" : "") + (u && st.sel === u ? " sel" : "") + (!u && st.pend && st.pend[0] === r && st.pend[1] === col ? " pend" : ""), role: "gridcell", tabindex: "0", "data-r": r, "data-c": col,
            "aria-label": `${"ABCD"[r]}${col + 1}${u ? "：" + (isPlant(u) ? PLANT[u.plant] : champName(u.key)) + " " + u.star + " 星" + (rOn && u.mark ? "（首領標記）" : "") + (u.rider ? "（騎乘者）" : "") : "：空格"}` },
            u ? hexInner({ ...u, rider: u.rider && spryOn(units) && isSpry(u.key), biasN: biasN(u) }, rOn && isRift(u.key)) : h("span", { class: "hexlbl" }, `${"ABCD"[r]}${col + 1}`));
          cell.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); tapCell(r, col); } });
          if (u) dragable(cell, u); else cell.addEventListener("click", () => tapCell(r, col));
          // 站主 2026-11-08：「我在版面上右鍵點那隻角色就可以把他移出盤面」（手機長按也會觸發）；神木植物張數自動算，不能移出
          // 站主 2026-11-11：右鍵（手機長按）點棋子下面的裝備小圖＝只移出那一件；點棋子本身＝移出棋子。長按放開後不要接著當成點擊（st.noTap，tapCell 會擋）
          if (u && !isPlant(u)) cell.addEventListener("contextmenu", (ev) => {
            ev.preventDefault(); st.noTap = Date.now();
            const ic = ev.target.closest?.(".its > *"), i = ic ? [...ic.parentNode.children].indexOf(ic) : -1;
            if (i >= 0 && u.items?.[i]) { const it = u.items.splice(i, 1)[0]; changed(`已拿掉${champName(u.key)}的${itemName(it)}。`); } else removeUnit(u);
          });
          row.append(cell);
        }
        grid.append(row);
      }
      put(h("div", { class: "tablewrap" }, grid), h("p", { class: "xs muted" }, "上方為前排。點棋子選取；點別格＝自動按完成、照那格做（點空格＝放新棋子，點別隻＝選那隻）。按住棋子拖到別格＝移動或交換。按住裝備小圖拖到別隻棋子＝把裝備給牠（滿三件就交換）。右鍵（手機長按）點棋子＝移出棋盤，點棋子下面的裝備小圖＝只移出那一件。" + (wide() ? "右邊的「棋子／裝備」可以點或按住拖到棋盤上：點棋子＝放到選好的空格（沒有就放第一個空格）、拖到別隻棋子上＝取代牠（留下位置、星級、裝備）；點裝備＝給選取的棋子、拖到棋子上＝給那隻。" : "")));
      put(st.sel ? selPanel(st.sel) : h("div", { class: "card small" }, "還沒選棋子。點棋盤上的棋子可以改星級和裝備。"));
      if (!wide()) put(dock);
      put(h("div", { class: "row" },
        h("button", { class: "btn", type: "button", onclick: () => { if (wide()) { st.pend = null; DK.tab = "champ"; renderDock(); draw(); dock.scrollIntoView({ block: "nearest" }); } else pickChamp(null); } }, "＋ 加棋子"),
        h("button", { class: "btn ghost be-undo", type: "button", title: "復原（Ctrl+Z）", "aria-label": "復原上一步", disabled: !(bh().idx > 0), onclick: () => histGo(-1) }, "↶ 復原"),
        h("button", { class: "btn ghost be-redo", type: "button", title: "重做（Ctrl+Shift+Z）", "aria-label": "重做", disabled: !(bh().idx < bh().stack.length - 1), onclick: () => histGo(1) }, "↷ 重做"),
        h("button", { class: "btn", type: "button", onclick: saveBoard }, st.dirty ? "儲存棋盤" : "已是最新"),
        h("button", { class: "btn ghost", type: "button", onclick: () => { Object.assign(st, freshState(c, true)); BHIST[c.id] = null; st.msg = "已取消未儲存的變更。"; draw(); } }, "取消變更"),
        O.boards[c.id] ? h("button", { class: "btn ghost", type: "button", onclick: resetBoard }, "恢復資料預設") : null),
        h("p", { class: "xs muted", role: "status" }, st.msg));
      dockNote();
      if (dkList) dkList.scrollTop = dkSc;
    };
    const changed = (m) => { const r = relevel(); st.dirty = true; st.msg = [m, r].filter(Boolean).join(" ") || "有未儲存的變更。"; draw(); };
    // 站主 2026-11-08：「這是84陣容，所以應該只放8人口的版面…你要能隨著我修改而實時改動人口，旁邊的可以替換也要變」
    // 站主 2026-11-13：「6人口的編輯器變成五人口的時候你沒有跟著變阿，不只是9變8…」→ 這條規則每一等都適用，賭牌等級（主圖）也一樣：
    //   主圖 6 等拿掉一隻＝主圖變 5 等；其他人口的棋盤不動（站主選「只有主圖變 5 等」），旁邊升等要補多出 6 等讓站主填（edLv 主圖以上每一等都列）。
    function relevel(from = st.lv) {
      const to = popOf(st.data[from]);
      if (!from || to === from || to < 5 || to > 10 || champsOnly(st.data[to]).length) return null;
      if (from !== st.main && to <= st.main) return null;  // 其他人口那張（例：9 人口）拿到比主圖還少時不搬，等加回來
      st.data[to] = st.data[from]; st.data[from] = [];
      st.two[to] = !!st.two[from]; st.two[from] = false;
      if ((st.flex["lv" + from] || []).length && !(st.flex["lv" + to] || []).length) { st.flex["lv" + to] = st.flex["lv" + from]; st.flex["lv" + from] = []; }
      if (st.flexForm?.lv === from) st.flexForm.lv = to;
      if (st.side?.lv === from) st.side = null;
      if (st.main === from) st.main = to;
      if (st.lv === from) st.lv = to;
      return `場上是 ${to} 人口，這張圖改成 ${to} 人口的棋盤。`;
    }
    const removeUnit = (u) => { st.data[st.lv] = st.data[st.lv].filter((x) => x !== u); if (st.sel === u) st.sel = null; changed(`已從 ${st.lv} 人口的棋盤移出${champName(u.key)}。`); };
    const ownFlex = () => { st.flexOwned = true; };
    // 站主 2026-11-08：「你要給我可以拿掉原本的盤面的東西然後換上甚麼…你現在那個換掉超沒意義」
    // 主圖以上的等級還沒有完整棋盤時（空的，或只有後來加的幾隻），用下面一等的棋盤當底，再加上這一等多的；換棋子、加一組替換都從完整棋盤選
    const popOf = (us) => champsOnly(us).reduce((n, u) => n + (CH[u.key]?.slots || 1), 0);
    const baseBelow = (L) => { const lv = edLv().filter((x) => x < L && champsOnly(st.data[x]).length).sort((a, b) => b - a)[0]; return lv ? st.data[lv] : null; };
    function fullBoard(L) {
      const cur = st.data[L] || [];
      const base = L > st.main ? baseBelow(L) : null;
      if (!base || (champsOnly(cur).length && popOf(cur) >= popOf(base))) return cur;
      const have = new Set(champsOnly(cur).map((u) => u.key));
      return [...clone(champsOnly(base)).filter((u) => !have.has(u.key)), ...champsOnly(cur)];
    }
    function ensureBoard(L) {
      const full = fullBoard(L);
      if (full !== st.data[L]) st.data[L] = withPlants(autoPlace(full, c, baseBelow(L)));
      return st.data[L];
    }
    // 之前存過、只有幾隻的高等級棋盤，打開時先補成完整的（空的不動：代表這套不打到那一等）
    for (const L of edLv().filter((L) => L > st.main && champsOnly(st.data[L]).length)) ensureBoard(L);
    // 之前存的棋盤人口和等級對不上（例：存在 9 人口、其實只放 8 隻）→ 打開時就換到實際人口，按儲存才會存成新的
    if (!st.leveled) {
      st.leveled = true;
      const msgs = [...edLv()].sort((a, b) => b - a).map((L) => relevel(L)).filter(Boolean);
      if (!champsOnly(st.data[st.main]).length) { const L = edLv().find((x) => champsOnly(st.data[x]).length); if (L) st.main = st.lv = L; }
      if (msgs.length) { st.dirty = true; st.msg = msgs[0] + "按「儲存棋盤」就會存成這樣。"; }
      // 9 等那張放了 10 隻會被搬去 10 等，中間空掉的那一等就用下面一等＋上面多的（費用高的先），不要留空盤（站主 2026-12-24）
      for (const L of edLv().filter((x) => x > st.main && !champsOnly(st.data[x] || []).length)) {
        const lo = baseBelow(L), up = edLv().find((x) => x > L && champsOnly(st.data[x] || []).length); if (!lo || !up) continue;
        const have = new Set(champsOnly(lo).map((u) => u.key)), out = clone(lo);
        const more = champsOnly(st.data[up]).filter((u) => !have.has(u.key)).reverse().sort((x, y) => (CH[y.key]?.cost || 0) - (CH[x.key]?.cost || 0));
        for (const u of more) if (popOf(out) + (CH[u.key]?.slots || 1) <= L) out.push({ ...clone([u])[0], pos: out.some((x) => String(x.pos) === String(u.pos)) ? null : u.pos });
        if (popOf(out) === L) st.data[L] = withPlants(autoPlace(out, c, lo));
      }
    }
    // 推薦裝備預設：資料棋盤裡這隻帶的裝備，沒有就用裝備模型的第一套
    const recItems = (key) => {
      for (const b of Object.values(c.boards || {})) { const u = champsOnly(b?.units).find((x) => x.key === key && (x.items || []).length); if (u) return [...u.items].slice(0, 3); }
      const m = (c.itemModel || []).find((x) => x.key === key);
      return m?.builds?.[0]?.items ? [...m.builds[0].items].slice(0, 3) : [];
    };
    const champGroups = (used = new Set()) => {
      const groups = [1, 2, 3, 4, 5].map((cost) => ({ label: `${cost} 費`, items: D.gamedata.champions.filter((x) => x.cost === cost).map((x) => ({ key: x.key, name: champName(x.key) + (used.has(x.key) ? "（已在場上）" : ""), ico: icon("champion", x.key, "sm") })) })).filter((x) => x.items.length);
      const others = D.gamedata.champions.filter((x) => !(x.cost >= 1 && x.cost <= 5));
      if (others.length) groups.push({ label: "其他", items: others.map((x) => ({ key: x.key, name: champName(x.key), ico: icon("champion", x.key, "sm") })) });
      return groups;
    };
    // 升等要補：加在 lv，更高等級（主圖以上）也一起加
    // 主圖以上：這一等和更高等級一起改；主圖以下（還沒到主圖等級時先放）：只改那一等（站主 2026-11-10「你旁邊的不能改」）
    const spanLv = (lv) => (lv < st.main ? [lv] : edLv().filter((L) => L >= lv && L > st.main));
    function pickStep(lv) {
      const used = new Set(champsOnly(st.data[lv]).map((u) => u.key));
      picker(lv < st.main ? `${lv} 等先放的棋子` : `${lv} 等要補的棋子`, champGroups(used), (key) => {
        const its = recItems(key);
        for (const L of spanLv(lv)) {
          const arr = ensureBoard(L);
          if (!champsOnly(arr).some((u) => u.key === key)) { arr.push({ key, star: 2, items: [...its], pos: null }); autoPlace(arr, c, null); }
        }
        st.side = { kind: "step", lv, key }; st.flexForm = null;
        changed(lv < st.main ? `${lv} 等先放${champName(key)}（只改 ${lv} 等）。` : `${lv} 等補上${champName(key)}。`);
      });
    }
    // 升等換棋子：先選這一等場上要換掉的，再選換上的（或只拿掉）；這一等和更高等級（主圖以上）一起換，換上的站在原本那格
    function pickSwap(lv) {
      const here = champsOnly(fullBoard(lv));
      if (!here.length) return;
      picker(`${lv} 等要換掉哪隻`, [{ label: `${lv} 等場上`, items: here.map((u) => ({ key: u.key, name: champName(u.key), ico: icon("champion", u.key, "sm") })) }], (outKey) => {
        const used = new Set(here.map((u) => u.key));
        const groups = [...champGroups(used), { label: "不換上", items: [{ key: "__none__", name: `只拿掉${champName(outKey)}`, ico: icon("champion", outKey, "sm") }] }];
        picker(`${lv} 等：${champName(outKey)}換成`, groups, (inKey) => {
          const none = inKey === "__none__", its = none ? [] : recItems(inKey);
          for (const L of spanLv(lv)) {
            const arr = ensureBoard(L);
            const i = arr.findIndex((u) => u.key === outKey);
            const pos = i >= 0 ? arr[i].pos : null;
            if (i >= 0) arr.splice(i, 1);
            if (!none && !champsOnly(arr).some((u) => u.key === inKey)) { arr.push({ key: inKey, star: 2, items: [...its], pos }); if (!pos) autoPlace(arr, c, null); }
          }
          st.side = none ? null : { kind: "step", lv, key: inKey }; st.flexForm = null;
          const at = lv < st.main ? `${lv} 等` : `${lv} 等起`;
          changed(none ? `${at}拿掉${champName(outKey)}。` : `${at}${champName(outKey)}換成${champName(inKey)}。`);
        });
      });
    }
    // 「換一組：拿掉」裡的棋子：點了可以放回來（這一等以上，站回前一等的位置、帶前一等的星級裝備）
    function remBack(k) {
      const prevU = () => edLv().filter((L) => L < k.lv).reverse().map((L) => champsOnly(st.data[L]).find((x) => x.key === k.key)).find(Boolean);
      {
        const p = prevU() || { key: k.key, star: 2, items: recItems(k.key), pos: null };
        for (const L of spanLv(k.lv)) {
          const arr = ensureBoard(L);
          if (champsOnly(arr).some((x) => x.key === k.key)) continue;
          const taken = p.pos && arr.some((x) => x.pos && x.pos[0] === p.pos[0] && x.pos[1] === p.pos[1]);
          arr.push({ key: k.key, star: p.star || 2, items: [...(p.items || [])], pos: taken ? null : p.pos || null });
          if (taken || !p.pos) autoPlace(arr, c, null);
        }
        st.side = null; changed(`${k.lv} 等起把${champName(k.key)}放回來。`);
      }
    }
    function remSelPanel(k) {
      const back = () => remBack(k);
      return h("div", { class: "card selp fx-selp" },
        h("b", { class: "small" }, `${k.lv} 等拿掉了${champName(k.key)}`),
        h("p", { class: "xs muted", style: "margin:0" }, `要留著就按「放回來」（${k.lv} 等以上都放回去）；要換成別隻用「⇄ 換棋子」。`),
        h("div", { class: "row" },
          h("button", { class: "btn ghost", type: "button", onclick: back }, "放回來"),
          h("button", { class: "btn ghost", type: "button", onclick: () => { st.side = null; draw(); } }, "完成")));
    }
    // 旁邊一區右鍵（站主 2026-11-24「要像編輯器那樣」）：i>=0＝只拿掉那件裝備，否則拿掉棋子；範圍和「拿掉」按鈕一樣
    function sideCtx(k, i) {
      if (k.kind === "rem") { remBack(k); return; }
      if (k.kind === "step") {
        const below = k.lv < st.main, lvs = below ? [k.lv] : edLv().filter((L) => L >= k.lv);
        const u = champsOnly(st.data[k.lv]).find((x) => x.key === k.key);
        if (!u) return;
        if (i >= 0 && u.items?.[i]) {
          const it = u.items.splice(i, 1)[0];
          if (!below) edLv().filter((L) => L > k.lv).map((L) => champsOnly(st.data[L]).find((x) => x.key === k.key)).filter(Boolean).forEach((x) => (x.items = [...u.items]));
          changed(`已拿掉${champName(k.key)}的${itemName(it)}。`); return;
        }
        for (const L of lvs) { const arr = st.data[L] || []; const j = arr.findIndex((x) => x.key === k.key); if (j >= 0) arr.splice(j, 1); }
        st.side = null; changed(below ? `已從 ${k.lv} 等拿掉${champName(k.key)}。` : `已從 ${k.lv} 等以上拿掉${champName(k.key)}。`);
      } else if (k.kind === "flex") {
        ownFlex();
        const list = st.flex["lv" + k.lv], opt = list?.[k.i];
        if (!opt) return;
        const its = opt.items?.[k.key];
        if (i >= 0 && its?.[i]) { const it = its.splice(i, 1)[0]; changed(`已拿掉${champName(k.key)}的${itemName(it)}。`); return; }
        opt.in = opt.in.filter((x) => x !== k.key); if (opt.items) delete opt.items[k.key];
        if (!opt.in.length) list.splice(k.i, 1);
        st.side = null; changed(opt.in.length ? `這組替換拿掉${champName(k.key)}。` : `已刪除這組替換（換上的都拿掉了）。`);
      }
    }
    function sideSelPanel(k) {
      let u, remove = null, after = null;
      if (k.kind === "rem") return remSelPanel(k);
      const below = k.lv < st.main;  // 還沒到主圖等級時先放的：只改那一等
      if (k.kind === "step") {
        u = champsOnly(st.data[k.lv]).find((x) => x.key === k.key);
        if (!u) return null;
        const higher = () => (below ? [] : edLv().filter((L) => L > k.lv).map((L) => champsOnly(st.data[L]).find((x) => x.key === k.key)).filter(Boolean));
        after = () => higher().forEach((x) => (x.items = [...u.items]));  // 同一隻在更高等級的裝備跟著改
        remove = () => {
          for (const L of below ? [k.lv] : edLv().filter((L) => L >= k.lv)) { const arr = st.data[L] || []; const j = arr.findIndex((x) => x.key === k.key); if (j >= 0) arr.splice(j, 1); }
          st.side = null; changed(below ? `已從 ${k.lv} 等拿掉${champName(k.key)}。` : `已從 ${k.lv} 等以上拿掉${champName(k.key)}。`);
        };
      } else {
        const opt = st.flex["lv" + k.lv]?.[k.i];
        if (!opt) return null;
        const its = (opt.items ||= {})[k.key] ||= [];
        u = { key: k.key, items: its };
        after = ownFlex;
      }
      const its = u.items || (u.items = []);
      return h("div", { class: "card selp fx-selp" },
        h("b", { class: "small" }, `${champName(u.key)}的推薦裝備`),
        h("div", { class: "islots" }, [0, 1, 2].map((i) => its[i]
          ? h("button", { class: "chip", type: "button", title: "拿掉這件", onclick: () => { its.splice(i, 1); after?.(); changed(); } }, icon("item", its[i], "xs"), itemName(its[i]), " ×")
          : h("button", { class: "chip add", type: "button", onclick: () => pickItem(u, after) }, "＋ 裝備"))),
        h("div", { class: "row" },
          remove ? h("button", { class: "btn ghost", type: "button", onclick: remove }, below ? `從 ${k.lv} 等拿掉` : `從 ${k.lv} 等以上拿掉`) : null,
          h("button", { class: "btn ghost", type: "button", onclick: () => { st.side = null; draw(); } }, "完成")));
    }
    function flexFormBox(lv) {
      const f = st.flexForm;
      const onBoard = [...new Set(champsOnly(fullBoard(lv)).map((u) => u.key))];
      return h("div", { class: "card selp fx-form" },
        h("b", { class: "small" }, `新增一組替換（${lv} 人口）`),
        h("p", { class: "xs muted", style: "margin:0" }, `下面是 ${lv} 人口的完整棋盤：先點要拿掉的棋子（最多 3 隻），再選要換上的棋子。`),
        h("div", { class: "fx-gh" }, "拿掉："),
        h("div", { class: "row" }, onBoard.map((k) => h("button", { class: "chip", type: "button", "aria-pressed": f.out.includes(k) ? "true" : "false",
          onclick: () => { f.out = f.out.includes(k) ? f.out.filter((x) => x !== k) : [...f.out, k].slice(0, 3); draw(); } }, icon("champion", k, "xs"), champName(k)))),
        h("div", { class: "fx-gh" }, "換上："),
        h("div", { class: "row" }, f.in.map((k, j) => h("button", { class: "chip", type: "button", title: "拿掉", onclick: () => { f.in.splice(j, 1); draw(); } }, icon("champion", k, "xs"), champName(k), " ×")),
          f.in.length < 3 ? h("button", { class: "chip add", type: "button", onclick: () => picker("換上的棋子", champGroups(new Set(onBoard)), (key) => { f.in.push(key); draw(); }) }, "＋ 選棋子") : null),
        f.msg ? h("p", { class: "xs warn", style: "margin:0" }, f.msg) : null,
        h("div", { class: "row" },
          h("button", { class: "btn", type: "button", onclick: () => {
            if (!f.out.length || !f.in.length) { f.msg = "拿掉和換上都至少要選一隻。"; draw(); return; }
            ownFlex(); (st.flex["lv" + lv] ||= []).push({ out: [...f.out], in: [...f.in], items: Object.fromEntries(f.in.map((k) => [k, recItems(k)])) });
            st.flexForm = null; changed("已加入一組替換。"); } }, "加入"),
          h("button", { class: "btn ghost", type: "button", onclick: () => { st.flexForm = null; draw(); } }, "取消")));
    }
    function tapCell(r, col) {
      if (Date.now() - (st.noTap || 0) < 700) return;  // 長按移出後手指放開，不要接著開「放新棋子」
      const units = st.data[st.lv], u = units.find((x) => x.pos && x.pos[0] === r && x.pos[1] === col);
      if (O.biasArm?.cid === c.id) {   // 拿著心鋼本命標誌：點棋子＝裝上去
        const arm = O.biasArm, hs = champsOnly(units).filter((x) => (CH[x.key]?.traits || []).includes(HS) || (x.items || []).some((i) => EM[i]?.trait === HS));
        if (!u || isPlant(u)) { O.biasArm = null; draw(); return; }
        if (!hs.some((x) => x.key === u.key)) { ownerNotice("本命只能裝在心鋼的棋子上。"); return; }
        O.biasArm = null; saveBias(c, arm.i, u.key, traitN(units, HS) >= 5 ? 2 : 1); return;
      }
      if (u) { st.sel = st.sel === u ? null : u; st.side = null; st.pend = null; draw(); return; }
      // 站主 2026-11-10：「選定一個棋子之後，我按其他的格子妳不要讓棋子跳過去，要直接幫我按完成然後執行下一個動作，我按空白的格子就是要加棋子」
      // → 有選取時點空格＝先按完成、再在那格放新棋子；要換位置用拖的
      // 站主 2026-11-11：桌機有常駐的「棋子／裝備」挑選區 → 點空格＝選取那格、挑選區切到棋子分頁（點英雄就放到這格）；手機維持跳出挑選視窗
      if (wide()) {
        st.sel = null; st.side = null;
        st.pend = st.pend && st.pend[0] === r && st.pend[1] === col ? null : [r, col];
        if (st.pend && DK.tab !== "champ") { DK.tab = "champ"; renderDock(); }
        draw();
        if (st.pend) dock.scrollIntoView({ block: "nearest" });
        return;
      }
      if (st.sel || st.side) { st.sel = null; st.side = null; draw(); }
      pickChamp([r, col]);
    }
    function moveOrSwap(u, r, col) {
      const units = st.data[st.lv], other = units.find((x) => x !== u && x.pos && x.pos[0] === r && x.pos[1] === col);
      if (other) { other.pos = u.pos ? [...u.pos] : null; if (isPlant(other)) other.manual = true; }
      u.pos = [r, col]; st.sel = u;
      if (isPlant(u)) u.manual = true;   // 站主親手擺的樂器／植物位置要保留
      changed(other ? `已和${champName(other.key)}交換位置。` : `已移到 ${"ABCD"[r]}${col + 1}。`);
    }
    // 站主 2026-11-08：「裝備我可以直接從一隻角色拖動到另一隻角色」→ 按住棋子下面的裝備小圖拖到別隻棋子＝把那件給牠；
    // 對方已經三件就交換（放在對方哪件裝備上就換那件，沒對準就換最後一件）。按住棋子本身拖照舊是移動／交換位置。
    function moveItem(from, idx, to, toIdx) {
      const it = from.items[idx];
      if (!it || from === to) return draw();
      to.items ||= [];
      if (to.items.length < 3) { from.items.splice(idx, 1); to.items.push(it); changed(`${itemName(it)}：${champName(from.key)} → ${champName(to.key)}。`); return; }
      const j = toIdx >= 0 && toIdx < to.items.length ? toIdx : to.items.length - 1;
      const other = to.items[j]; to.items[j] = it; from.items[idx] = other;
      changed(`${champName(to.key)}已經三件，${itemName(it)}和${itemName(other)}交換。`);
    }
    const unitAt = (t) => t && st.data[st.lv].find((x) => x.pos && x.pos[0] === +t.dataset.r && x.pos[1] === +t.dataset.c);
    function dragable(cell, u) {
      let sx = 0, sy = 0, drag = false, ghost = null, pid = null, itIdx = -1;
      cell.addEventListener("dragstart", (ev) => ev.preventDefault());  // 圖片的瀏覽器原生拖曳會中斷指標事件
      cell.addEventListener("pointerdown", (ev) => { if (ev.button > 0) return; sx = ev.clientX; sy = ev.clientY; drag = false; pid = ev.pointerId; cell.setPointerCapture(pid);
        const ic = !isPlant(u) && ev.target.closest?.(".its > *"); itIdx = ic ? [...ic.parentNode.children].indexOf(ic) : -1; });
      cell.addEventListener("pointermove", (ev) => {
        if (pid !== ev.pointerId) return;
        if (!drag && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) {
          drag = true;
          if (itIdx >= 0) { ghost = h("span", { class: "item-ghost" }, icon("item", u.items[itIdx], "sm")); cell.classList.add("item-src"); }
          else { ghost = cell.cloneNode(true); ghost.className = "hex ghost"; }
          document.body.append(ghost);
        }
        if (drag) { ghost.style.left = ev.clientX - (itIdx >= 0 ? 16 : 24) + "px"; ghost.style.top = ev.clientY - (itIdx >= 0 ? 16 : 24) + "px";
          root.querySelectorAll(".hex.drop").forEach((x) => x.classList.remove("drop"));
          const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(".be .hex");
          if (t && t !== cell && (itIdx < 0 || (t.classList.contains("has") && !t.classList.contains("is-plant")))) t.classList.add("drop"); }
      });
      const end = (ev) => {
        if (pid !== ev.pointerId) return; pid = null;
        if (ghost) { ghost.remove(); ghost = null; }
        cell.classList.remove("item-src");
        if (!drag) { tapCell(u.pos[0], u.pos[1]); return; }
        const el = document.elementFromPoint(ev.clientX, ev.clientY);
        const t = el?.closest(".be .hex");
        if (itIdx >= 0) {
          const to = t && root.contains(t) && t !== cell ? unitAt(t) : null;
          if (to && !isPlant(to)) { const ti = el.closest(".its > *"); moveItem(u, itIdx, to, ti ? [...ti.parentNode.children].indexOf(ti) : -1); } else draw();
          return;
        }
        if (t && t !== cell && root.contains(t)) moveOrSwap(u, +t.dataset.r, +t.dataset.c); else draw();
      };
      cell.addEventListener("pointerup", end);
      cell.addEventListener("pointercancel", (ev) => { if (ghost) ghost.remove(); ghost = null; pid = null; drag = false; draw(); });
    }
    function markBox(units) {
      const rs = units.filter((u) => isRift(u.key));
      const max = st.two[st.lv] ? 2 : 1;
      const cb = h("input", { type: "checkbox" }); cb.checked = !!st.two[st.lv];
      cb.addEventListener("change", () => { st.two[st.lv] = cb.checked; if (!cb.checked) rs.filter((u) => u.mark).slice(1).forEach((u) => (u.mark = false)); changed(cb.checked ? "可以給兩隻首領標記。" : "首領標記改回只給一隻。"); });
      return h("div", { class: "card small markbox" },
        h("b", null, "首領標記給誰"),
        h("p", { class: "xs muted", style: "margin:2px 0 6px" }, "峽谷巨獸開啟時，首領標記給一隻峽谷巨獸棋子，觸發牠的專屬增益。點棋子選擇，再點一次取消。"),
        h("div", { class: "row" }, rs.map((u) => h("button", { class: "chip", type: "button", "aria-pressed": u.mark ? "true" : "false", onclick: () => toggleMark(u, rs, max) }, icon("champion", u.key, "xs"), champName(u.key)))),
        h("label", { class: "row-check small" }, cb, "有增幅可以多給第二隻"),
        rs.some((u) => u.mark) ? null : h("p", { class: "xs warn", style: "margin:4px 0 0" }, "還沒選首領標記給誰。"));
    }
    function riderBox(units) {
      const ss = champsOnly(units).filter((u) => isSpry(u.key));
      return h("div", { class: "card small markbox rider" },
        h("b", null, "騎乘者給誰（百戰老兵）"),
        h("p", { class: "xs muted", style: "margin:2px 0 6px" }, "百戰老兵開啟時，選一隻百戰老兵騎上毛茸茸大夥伴。點棋子選擇，再點一次取消。"),
        h("div", { class: "row" }, ss.map((u) => h("button", { class: "chip", type: "button", "aria-pressed": u.rider ? "true" : "false",
          onclick: () => { const on = !u.rider; ss.forEach((x) => (x.rider = false)); u.rider = on; changed(on ? `騎乘者給${champName(u.key)}。` : `已拿掉${champName(u.key)}的騎乘者。`); } }, icon("champion", u.key, "xs"), champName(u.key)))),
        ss.some((u) => u.rider) ? null : h("p", { class: "xs warn", style: "margin:4px 0 0" }, "還沒選騎乘者。"));
    }
    function toggleMark(u, rs, max) {
      if (u.mark) { u.mark = false; changed(`已拿掉${champName(u.key)}的首領標記。`); return; }
      const m = rs.filter((x) => x.mark);
      if (m.length >= max) {
        if (max === 1) m.forEach((x) => (x.mark = false));
        else { st.msg = "最多給兩隻；先點已選的取消一隻。"; draw(); return; }
      }
      u.mark = true; changed(`首領標記給${champName(u.key)}。`);
    }
    function selPanel(u) {
      if (isPlant(u)) return h("div", { class: "card selp" },
        h("div", { class: "comp-head" }, plantTile(u), h("div", null, h("b", null, PLANT[u.plant]), h("div", { class: "xs muted" }, `神木植物｜${u.star} 星｜位置 ${u.pos ? "ABCD"[u.pos[0]] + (u.pos[1] + 1) : "—"}`))),
        h("p", { class: "xs muted", style: "margin:0" }, "張數和星級跟著神木精靈人數自動變，這裡只能換位置：按住拖到別格。"),
        h("div", { class: "row" }, h("button", { class: "btn ghost", type: "button", onclick: () => { st.sel = null; draw(); } }, "完成")));
      const its = u.items || (u.items = []);
      const ci = calcItems(u), same = ci && ci.items.length === its.length && ci.items.every((k, i) => its[i] === k);
      return h("div", { class: "card selp" },
        h("div", { class: "comp-head" }, icon("champion", u.key), h("div", null, h("b", null, champName(u.key)), h("div", { class: "xs muted" }, `${CH[u.key]?.cost ?? "?"} 費｜位置 ${u.pos ? "ABCD"[u.pos[0]] + (u.pos[1] + 1) : "—"}`))),
        h("div", { class: "row", role: "group", "aria-label": "星級" }, [1, 2, 3].map((n) =>
          h("button", { class: "chip star", type: "button", "aria-pressed": u.star === n ? "true" : "false", onclick: () => { u.star = n; changed(); } }, "★".repeat(n)))),
        h("div", { class: "islots" }, [0, 1, 2].map((i) => its[i]
          ? h("button", { class: "chip", type: "button", title: "拿掉這件", onclick: () => { its.splice(i, 1); changed(); } }, icon("item", its[i], "xs"), itemName(its[i]), " ×")
          : h("button", { class: "chip add", type: "button", onclick: () => pickItem(u) }, "＋ 裝備"))),
        // 站主 2026-12-11「棋盤上的裝備你算的要有一個鍵可以一鍵返回你算的」（每一隻分開）：換回這隻算出來的三件，按錯可以按「↶ 復原」
        ci ? h("div", { class: "row" },
          h("button", { class: "btn ghost be-calc", type: "button", disabled: same, title: ci.items.map(itemName).join("＋"),
            onclick: () => { u.items = ci.items.slice(); changed(`${champName(u.key)}換回算的裝備（${ci.from}）：${ci.items.map(itemName).join("＋")}。`); } },
            same ? "已是算的裝備" : "↺ 換回算的裝備"),
          h("span", { class: "row", style: "gap:2px" }, ci.items.map((k) => icon("item", k, "xs"))),
          h("span", { class: "xs muted" }, ci.from)) : null,
        h("div", { class: "row" },
          h("button", { class: "btn ghost", type: "button", onclick: () => removeUnit(u) }, "移出棋盤"),
          h("button", { class: "btn ghost", type: "button", onclick: () => { st.sel = null; draw(); } }, "完成")));
    }
    // 「算的裝備」：①研究盤（預覽站 dataRef，同一等優先，再找最近的等級）②推薦裝（這套或公式母陣容 itemModel 的首選三件）③資料算的盤（不是站主排的那幾等）
    function calcItems(u) {
      if (!u?.key || isPlant(u)) return null;
      const lvs = [5, 6, 7, 8, 9, 10].sort((a, b) => Math.abs(a - st.lv) - Math.abs(b - st.lv) || b - a);
      const fromB = (bs) => { if (!bs) return null; for (const L of lvs) { const x = bs["lv" + L]?.units?.find((y) => y.key === u.key && y.items?.length); if (x) return x.items.slice(0, 3); } return null; };
      const r1 = fromB(c.dataRef?.boards); if (r1) return { items: r1, from: "研究盤" };
      const mother = c.formulaOf ? compById(c.formulaOf) : null;
      const m = (c.itemModel || mother?.itemModel || []).find((x) => x.key === u.key);
      const r2 = m?.bis || m?.builds?.[0]?.items; if (r2?.length) return { items: r2.slice(0, 3), from: "推薦裝" };
      const base = c.boardsBase || c.boards || {};
      const r3 = fromB(Object.fromEntries(Object.entries(base).filter(([, b]) => b?.source && b.source !== "owner"))); if (r3) return { items: r3, from: "資料算的盤" };
      return null;
    }
    const picker = openPicker;
    function pickChamp(target) {
      const used = new Set(champsOnly(st.data[st.lv]).map((u) => u.key));
      const groups = [1, 2, 3, 4, 5].map((cost) => ({ label: `${cost} 費`, items: D.gamedata.champions.filter((x) => x.cost === cost).map((x) => ({ key: x.key, name: champName(x.key) + (used.has(x.key) ? "（已在場上）" : ""), ico: icon("champion", x.key, "sm") })) }))
        .filter((x) => x.items.length);
      const others = D.gamedata.champions.filter((x) => !(x.cost >= 1 && x.cost <= 5));
      if (others.length) groups.push({ label: "其他", items: others.map((x) => ({ key: x.key, name: champName(x.key), ico: icon("champion", x.key, "sm") })) });
      picker(target ? `放到 ${"ABCD"[target[0]]}${target[1] + 1}` : "加棋子", groups, (key) => {
        const u = { key, star: 2, items: [], pos: target };
        st.data[st.lv].push(u); if (!target) autoPlace(st.data[st.lv], c, null);
        st.sel = u; changed(`已加入${champName(key)}。`);
      });
    }
    function pickItem(u, after = null) {
      picker(`${champName(u.key)}的裝備`, itemGroups(), (key) => { if ((u.items || []).length >= 3) return; (u.items ||= []).push(key); after?.(); changed(`已給${champName(u.key)}${itemName(key)}。`); });
    }
    // ---------- 常駐的「棋子／裝備」挑選區（站主 2026-11-11：「規劃器那邊幫我把你這區棋子跟裝備加進去很好用」；跟戰鬥模擬器右邊那欄一樣的用法） ----------
    // 桌機：在棋盤旁邊（右欄最上面）；手機：在棋盤和選取面板下面。點＝放／給；桌機可以按住卡片拖到棋盤上（手機的手指拖曳要捲動清單，所以手機只能點）。
    // 分類表和戰鬥模擬器 site/sim/ui/item-cats.js 同一張（見上面 ITEM_CATS 的註解）。
    const DK = (st.dk ||= { tab: "champ", q: "", cost: "all", trait: "", kind: 0, iq: "", cat: "all" });
    const dock = h("div", { class: "card dock dock-side", "aria-label": "棋子／裝備挑選區" });
    const dkNote = h("p", { class: "xs muted dk-note", role: "status", style: "margin:0" });
    let dkList = null;
    function dockNote() {
      const sel = st.sel && !isPlant(st.sel) ? st.sel : null;
      dkNote.textContent = DK.tab === "champ"
        ? (st.pend ? `點棋子＝放到 ${"ABCD"[st.pend[0]]}${st.pend[1] + 1}；或拖到棋盤上` : "點棋子＝放到第一個空格；按住拖到空格＝放那格，拖到別隻身上＝取代牠。新棋子預設 2 星。")
        : (sel ? `點裝備＝給${champName(sel.key)}（${(sel.items || []).length}/3）；或按住拖到別隻棋子上` : "先點棋盤上的棋子再點裝備；或按住裝備拖到棋子上（滿三件會換掉那件）。");
    }
    const firstEmpty = () => { const us = st.data[st.lv]; for (let r = 0; r < 4; r++) for (let c2 = 0; c2 < 7; c2++) if (!us.some((x) => x.pos && x.pos[0] === r && x.pos[1] === c2)) return [r, c2]; return null; };
    // 放英雄：空格＝新增（預設 2 星）；有棋子的格子＝取代牠，保留位置、星級和裝備（跟戰鬥模擬器一樣，只換英雄）；神木植物的格子不能取代
    function dockPutChamp(key, cell) {
      const us = st.data[st.lv];
      const occ = cell && us.find((x) => x.pos && x.pos[0] === cell[0] && x.pos[1] === cell[1]);
      if (occ) {
        if (isPlant(occ)) { ownerNotice("神木植物的格子不能取代，放到別格。"); draw(); return; }
        if (occ.key === key) { draw(); return; }
        const old = champName(occ.key);
        occ.key = key; delete occ.mark; delete occ.rider; delete occ.starMix; st.sel = occ; st.pend = null;
        changed(`${old}換成${champName(key)}（留下位置、${occ.star} 星和裝備）。`); return;
      }
      const pos = cell || firstEmpty();
      if (!pos) { ownerNotice("棋盤已經滿了，先移出一隻再放。"); draw(); return; }
      const u = { key, star: 2, items: [], pos: [...pos] };
      us.push(u); st.sel = u; st.pend = null; st.side = null;
      changed(`已放${champName(key)}（2 星）到 ${"ABCD"[pos[0]]}${pos[1] + 1}。`);
    }
    // 給裝備：不到三件＝加上去；滿三件＝換掉 idx 那件（沒對準就換最後一件），跟 moveItem 一致
    function dockGiveItem(key, u, idx = -1) {
      if (!u || isPlant(u)) { ownerNotice("裝備只能給棋子。"); draw(); return; }
      u.items ||= [];
      if (u.items.length < 3) { u.items.push(key); st.sel = u; changed(`已給${champName(u.key)}${itemName(key)}。`); return; }
      const j = idx >= 0 && idx < u.items.length ? idx : u.items.length - 1, old = u.items[j];
      u.items[j] = key; st.sel = u; changed(`${champName(u.key)}已經三件，${itemName(old)}換成${itemName(key)}。`);
    }
    function dockTap(kind, key) {
      if (kind === "champ") {
        const cell = st.pend && !st.data[st.lv].some((x) => x.pos && x.pos[0] === st.pend[0] && x.pos[1] === st.pend[1]) ? st.pend : null;
        dockPutChamp(key, cell); return;
      }
      const u = st.sel && !isPlant(st.sel) ? st.sel : null;
      if (!u) { ownerNotice("先點棋盤上的一隻棋子，再點裝備。"); return; }
      if ((u.items || []).length >= 3) { ownerNotice(`${champName(u.key)}已經三件了。先拿掉一件（右鍵點裝備小圖），或把裝備拖到棋子上換掉一件。`); return; }
      dockGiveItem(key, u);
    }
    function trFilterRow(list) {
      const dk = () => (st.dk ||= { tab: "champ", q: "", cost: "all", trait: "", kind: 0, iq: "", cat: "all" });
      const row = h("span", { class: "tbgs be-trf", role: "group", "aria-label": "點羈絆篩選右邊的棋子" });
      const mark = () => row.querySelectorAll("button[data-trait]").forEach((b) => b.setAttribute("aria-pressed", dk().tab === "champ" && dk().trait === b.dataset.trait ? "true" : "false"));
      for (const t of uniqFirst(list)) row.append(traitBadge(t.k, t.n, { tag: "button", cls: "be-trb", tip: `${trTip(t.k, t.n)}（點了篩選棋子）`, onclick: () => {
        const d = dk(); d.trait = d.tab === "champ" && d.trait === t.k ? "" : t.k; d.tab = "champ"; d.cost = "all"; d.q = "";
        renderDock(); mark();
        if (d.trait && window.innerWidth < 760) dock?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
      } }));
      mark(); st.trMark = mark;
      return row;
    }
    function renderDock() {
      dock.textContent = ""; dkList = null;
      const tab = (id, label) => h("button", { type: "button", role: "tab", "aria-selected": String(DK.tab === id), onclick: () => { DK.tab = id; renderDock(); dockNote(); } }, label);
      dock.append(h("div", { class: "tabs", role: "tablist" }, tab("champ", "棋子"), tab("item", "裝備")));
      const list = h("div", { class: "dk-list" });
      const search = h("input", { type: "search", placeholder: "搜尋名稱", "aria-label": DK.tab === "champ" ? "搜尋棋子" : "搜尋裝備", value: DK.tab === "champ" ? DK.q : DK.iq });
      const chipBtn = (label, on, fn) => h("button", { class: "chip", type: "button", "aria-pressed": on ? "true" : "false", onclick: fn }, label);
      const card = (kind, key, name, ico) => h("button", { class: "dk-card " + kind, type: "button", "data-kind": kind, "data-key": key, title: name }, ico, h("span", null, name));
      const hd = (t) => h("h4", { class: "pgh" }, t);
      if (DK.tab === "champ") {
        const costs = [["all", "全部"], ...[1, 2, 3, 4, 5].map((n) => [n, `${n} 費`]), ["other", "其他"]];
        const traitKeys = [...new Set(D.gamedata.champions.flatMap((x) => x.traits || []))].sort((a, b) => traitName(a).localeCompare(traitName(b), "zh-Hant"));
        const sel = h("div", { class: "tbgs dk-trf", role: "group", "aria-label": "羈絆篩選" },
          h("button", { type: "button", class: "chip", "aria-pressed": DK.trait ? "false" : "true", onclick: () => { DK.trait = ""; renderDock(); } }, "全部羈絆"),
          traitKeys.map((k) => traitBadge(k, null, { tag: "button", cls: "dk-trb", tip: traitName(k), onclick: () => { DK.trait = DK.trait === k ? "" : k; renderDock(); } })));
        const mark = () => { sel.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", (i === 0 ? !DK.trait : traitKeys[i - 1] === DK.trait) ? "true" : "false")); };
        mark();
        const fill = () => {
          list.textContent = "";
          const xs = D.gamedata.champions.filter((x) => (!DK.q || champName(x.key).toLowerCase().includes(DK.q) || x.key.toLowerCase().includes(DK.q) || (x.en || "").toLowerCase().includes(DK.q))
            && (!DK.trait || (x.traits || []).includes(DK.trait)));
          let any = false;
          for (const n of [1, 2, 3, 4, 5, "other"]) {
            if (DK.cost !== "all" && DK.cost !== n) continue;
            const g = xs.filter((x) => (n === "other" ? !(x.cost >= 1 && x.cost <= 5) : x.cost === n));
            if (!g.length) continue; any = true;
            list.append(hd(n === "other" ? "其他" : `${n} 費`), ...g.map((x) => card("champ", x.key, champName(x.key), icon("champion", x.key, "sm"))));
          }
          if (!any) list.append(h("p", { class: "small muted", style: "grid-column:1/-1" }, "找不到。"));
        };
        search.addEventListener("input", () => { DK.q = search.value.trim().toLowerCase(); fill(); const on = !!(DK.q || DK.trait || DK.cost !== "all"); dock.querySelector(".dk-clear")?.toggleAttribute("disabled", !on); });
        // 站主 2026-11-26「然後要加一個清除鍵清除所有篩選」：名稱、羈絆、費用一次清掉
        const anyF = !!(DK.q || DK.trait || DK.cost !== "all");
        const clr = h("button", { class: "chip dk-clear", type: "button", disabled: anyF ? null : "", onclick: () => { DK.q = ""; DK.trait = ""; DK.cost = "all"; renderDock(); } }, "✕ 清除篩選");
        dock.append(h("div", { class: "dk-filters" }, search, sel), h("div", { class: "row pcats", role: "group", "aria-label": "費用" }, costs.map(([v, l]) => chipBtn(l, DK.cost === v, () => { DK.cost = v; renderDock(); })), clr), dkNote, list);
        fill();
      } else {
        const groups = itemGroups(); if (DK.kind >= groups.length) DK.kind = 0;
        const grp = groups[DK.kind];
        const fill = () => {
          list.textContent = "";
          const mk = (x) => card("item", x.key, x.name, x.ico);
          const term = DK.iq;
          const match = (x) => !term || x.name.toLowerCase().includes(term) || x.key.toLowerCase().includes(term);
          const items = grp.items.filter(match);
          const nodes = grp.cats ? catView(items, DK.cat, mk) : items.map(mk);
          list.append(...nodes);
          if (!nodes.length) list.append(h("p", { class: "small muted", style: "grid-column:1/-1" }, "找不到。"));
        };
        search.addEventListener("input", () => { DK.iq = search.value.trim().toLowerCase(); fill(); dock.querySelector(".dk-clear")?.toggleAttribute("disabled", !(DK.iq || DK.kind || DK.cat !== "all")); });
        const iclr = h("button", { class: "chip dk-clear", type: "button", disabled: DK.iq || DK.kind || DK.cat !== "all" ? null : "", onclick: () => { DK.iq = ""; DK.kind = 0; DK.cat = "all"; renderDock(); } }, "✕ 清除篩選");
        dock.append(h("div", { class: "dk-filters" }, search, iclr),
          h("div", { class: "row pcats", role: "group", "aria-label": "裝備種類" }, groups.map((g, i) => chipBtn(g.label, DK.kind === i, () => { DK.kind = i; DK.cat = "all"; renderDock(); }))),
          grp.cats ? catChips(grp.items, DK.cat, (id) => { DK.cat = id; renderDock(); }) : null, dkNote, list);
        fill();
      }
      dkList = list;
      dockNote();
      st.trMark?.();   // 編輯器那排羈絆跟著亮
    }
    // 點（手機也可以）：放／給；按住拖（滑鼠）：放到那格或給那隻。拖曳結束後瀏覽器還會補一個 click，用 DK.sup 擋掉。
    dock.addEventListener("click", (ev) => { const k = ev.target.closest?.(".dk-card"); if (!k || DK.sup) return; dockTap(k.dataset.kind, k.dataset.key); });
    dock.addEventListener("dragstart", (ev) => ev.preventDefault());
    dock.addEventListener("pointerdown", (ev) => {
      if (ev.pointerType === "touch" || ev.button > 0) return;
      const k = ev.target.closest?.(".dk-card"); if (!k) return;
      const kind = k.dataset.kind, key = k.dataset.key, sx = ev.clientX, sy = ev.clientY;
      let drag = false, ghost = null;
      const hexAt = (x, y) => { const t = document.elementFromPoint(x, y)?.closest(".be .board.edit .hex"); return t && root.contains(t) ? t : null; };
      const clearDrop = () => root.querySelectorAll(".hex.drop").forEach((x) => x.classList.remove("drop"));
      const mv = (e) => {
        if (!drag && Math.hypot(e.clientX - sx, e.clientY - sy) > 8) { drag = true; ghost = h("span", { class: "dk-ghost" }, kind === "champ" ? icon("champion", key, "sm") : icon("item", key, "sm")); document.body.append(ghost); }
        if (!drag) return;
        e.preventDefault();
        ghost.style.left = e.clientX - 20 + "px"; ghost.style.top = e.clientY - 20 + "px";
        clearDrop();
        const t = hexAt(e.clientX, e.clientY);
        if (t && (kind === "champ" ? !t.classList.contains("is-plant") : t.classList.contains("has") && !t.classList.contains("is-plant"))) t.classList.add("drop");
      };
      const done = (e) => {
        window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", done); window.removeEventListener("pointercancel", done);
        if (ghost) { ghost.remove(); ghost = null; }
        clearDrop();
        if (!drag) return;
        DK.sup = true; setTimeout(() => { DK.sup = false; }, 0);
        if (e.type === "pointercancel") return;
        const el = document.elementFromPoint(e.clientX, e.clientY), t = hexAt(e.clientX, e.clientY);
        if (!t) return;   // 拖到棋盤外：什麼都不做
        const r = +t.dataset.r, c2 = +t.dataset.c;
        if (kind === "champ") { dockPutChamp(key, [r, c2]); return; }
        const to = unitAt(t), ic = el?.closest(".its > *");
        if (!to || isPlant(to)) { ownerNotice("裝備要拖到有棋子的格子。"); return; }
        dockGiveItem(key, to, ic ? [...ic.parentNode.children].indexOf(ic) : -1);
      };
      window.addEventListener("pointermove", mv, { passive: false }); window.addEventListener("pointerup", done); window.addEventListener("pointercancel", done);
    });
    renderDock();
    if (mqWide.addEventListener) mqWide.addEventListener("change", () => { if (root.isConnected) draw(); });  // 視窗寬度跨過 1000px：挑選區在旁邊／在下面換位置

    async function saveBoard() {
      if (!st.dirty) return;
      // 存檔前的保護（2026-12-05）：同一盤兩隻疊在同一格 → 後放的那隻挪到最近的空格再存，不刪棋子；挪了什麼寫在下面的訊息
      const fixed = Object.keys(st.data).flatMap((lv) => unstack(st.data[lv]).filter((x) => !isPlant(x.u)).map((x) => `${lv} 人口的${champName(x.u.key)}從 ${cellName(x.from)} 挪到 ${cellName(x.to)}`));
      const strip = (lv) => { const us = withPlants(st.data[lv]), on = riftOn(us), so = spryOn(us);
        return { units: us.map((u) => (isPlant(u) ? { plant: u.plant, star: u.star, pos: u.pos, ...(u.manual ? { manual: true } : {}) } : { key: u.key, star: u.star, items: (u.items || []).slice(0, 3), pos: u.pos,
          ...(on && u.mark && isRift(u.key) ? { mark: true } : {}), ...(so && u.rider && isSpry(u.key) ? { rider: true } : {}) })), twoMarks: on && !!st.two[lv] }; };
      // 高手數據算出來的那幾組連比例一起存（share／chg／games），下次打開才認得出是算的、會照當下主圖重算；站主自己加的沒有比例
      const flex = st.flexOwned ? Object.fromEntries(Object.entries(st.flex).map(([k, xs]) => [k, (xs || []).slice(0, 8).map((x) => ({ out: x.out.slice(0, 3), in: x.in.slice(0, 3),
        items: Object.fromEntries(x.in.slice(0, 3).map((k2) => [k2, ((x.items || {})[k2] || []).slice(0, 3)])), ...(x.share != null ? { share: x.share, chg: x.chg, games: x.games } : {}) }))])) : null;
      const hide = st.flexOwned && (st.flexHide || []).length ? [...new Set(st.flexHide)].slice(0, 40) : null;
      const doc = { compId: c.id, main: st.main, ...Object.fromEntries([...new Set([...edLv(), ...Object.keys(st.data).map(Number)])].map((lv) => ["lv" + lv, strip(lv)])), ...(flex ? { flex } : {}), ...(hide ? { flexHide: hide } : {}), at: new Date().toISOString() };
      st.msg = "儲存中…"; draw();
      try { await O.db.doc("boards/" + c.id).set(doc); O.boards[c.id] = doc; st.dirty = false; st.msg = "已儲存。下次更新時會套到正式站。" + (fixed.length ? `有棋子疊在同一格，存之前已把${fixed.join("、")}。` : ""); }
      catch (err) { st.msg = "儲存失敗：" + (err?.message || "請再試一次") + "。變更還在，可以再按一次儲存。"; }
      draw();
    }
    async function resetBoard() {
      st.msg = "恢復中…"; draw();
      try { await O.db.doc("boards/" + c.id).delete(); delete O.boards[c.id]; const base = { ...c, boards: c.boardsBase || c.boards }; Object.assign(st, freshState(base, false)); BHIST[c.id] = null; st.msg = "已恢復成資料預設的棋盤。"; }
      catch (err) { st.msg = "恢復失敗：" + (err?.message || "請再試一次"); }
      draw();
    }
    root._dismiss = () => { if (st.sel || st.side || st.pend) { st.sel = null; st.side = null; st.pend = null; draw(); } };
    draw();
    // 高手場（cases.json 的 pool）還沒載入：載完再照當下主圖算一次「可以替換」（算出來的不算一步，復原不會退回舊的）
    if (S19 && !fxPool()) loadCases().then(() => { if (!root.isConnected || !fxPool()) return; syncAutoFlex(); const H = bh(); if (H.idx >= 0) H.stack[H.idx] = snapOf(); draw(); });
    return root;
  }

  /* ---------- 啟動 ---------- */
  /* ---------- S19 陣容編輯器（站主 2026-12-04：「之前有的都要有…S18有的也都要有，陣容編輯器跟戰鬥模擬器甚麼的都要」→ 先做讀者用的陣容編輯器，
     能擺陣、看羈絆、複製分享碼；能打的戰鬥模擬器之後再做）。操作照 S18 sim/ 的擺陣畫面：右邊清單拖棋子上棋盤、點清單的棋子＝自動放一隻、
     棋盤上拖曳換位置（站主講過單擊移動是錯的，所以點棋子只會選取）、拖到棋盤外或拖回清單＝拿掉（右鍵也可以）、裝備從清單拖到棋子身上。
     網址：#editor?b=<棋盤>（棋子.星級.排格.裝備…，用 ~ 隔開）／#editor?code=<分享碼>／#editor?comp=<陣容id>&lv=<人口>；改了就換成 b=，複製連結就能分享。
     分享碼只用官方棋子代碼算（unitsCode19，和陣容頁同一套），算不出來就說明、不給。資料全部用 site-data.json，不多一個檔。 ---------- */
  const ED = { units: [], sel: null, hist: [], fut: [], hash: null, loaded: false, from: null, msg: "", tab: "champ", q: "", trait: "", cost: "all", iq: "", kind: 0, cat: "all", impOpen: false };
  const ED_KEY = "choko.editor19";
  const ED_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.6 20.2 7.3v9.4L12 21.4l-8.2-4.7V7.3z"/><path d="M12 8.4l3.2 1.8v3.6L12 15.6l-3.2-1.8v-3.6z"/></svg>';
  const edIco = () => { const s = h("span", { class: "ed-ico", "aria-hidden": "true" }); s.innerHTML = ED_SVG; return s; };
  const edHref = (id, lv) => `#editor?comp=${encodeURIComponent(id)}${lv ? "&lv=" + lv : ""}`;
  const edItemOk = (k) => !!(IT[k] || XI[k] || EM[k]);
  const edEmbTrait = (it) => EM[it]?.trait || (String(it).endsWith("Emblem") ? String(it).slice(0, -6) : null);
  const edStar0 = (k) => ((CH[k]?.cost || 1) >= 5 ? 1 : 2);   // 新放的棋子：五費以上 1 星、其他 2 星（跟加公式時一樣）
  const edPosName = (p) => `第 ${p[0] + 1} 排第 ${p[1] + 1} 格`;
  const edAt = (r, c) => ED.units.find((u) => u.pos[0] === r && u.pos[1] === c) || null;
  // 網址裡的棋盤：Ahri.2.36.JeweledGauntlet.SpearOfShojin~Garen.2.05…（排、格各一位數；棋子、裝備的 key 只有英數字和底線）
  const edEnc = (us) => us.map((u) => [u.key, u.star || 1, `${u.pos[0]}${u.pos[1]}`, ...(u.items || [])].join(".")).join("~");
  function edDec(s) {
    const out = [];
    for (const part of String(s || "").split("~")) {
      const [key, star, rc, ...items] = part.split(".");
      if (!CH[key] || !/^[0-3][0-6]$/.test(rc || "")) continue;
      const pos = [+rc[0], +rc[1]];
      if (out.some((x) => x.pos[0] === pos[0] && x.pos[1] === pos[1])) continue;
      out.push({ key, star: Math.min(3, Math.max(1, +star || 1)), pos, items: items.filter(edItemOk).slice(0, 3) });
    }
    return out;
  }
  // 羈絆：同一隻棋子放兩隻只算一次（遊戲規則）；徽章＋1，但棋子本來就有那個羈絆的不算（遊戲裡也給不上去）。K/DA 照總星數（starTraitN）
  function edTraitCounts(us) {
    const t = {}, seen = new Set(), emb = new Set();
    for (const u of us) { if (seen.has(u.key)) continue; seen.add(u.key); for (const k of CH[u.key]?.traits || []) t[k] = (t[k] || 0) + 1; }
    for (const u of us) for (const it of u.items || []) {
      const tk = edEmbTrait(it);
      if (!tk || (CH[u.key]?.traits || []).includes(tk) || emb.has(u.key + "|" + tk)) continue;
      emb.add(u.key + "|" + tk); t[tk] = (t[tk] || 0) + 1;
    }
    for (const k of STARTR) if (t[k]) t[k] = starTraitN(us, k);
    return t;
  }
  // 照遊戲的排法：專屬金色（一隻就開的）最前面，再來依階數（稜鏡、金、銀、銅）、人數；沒開的灰色排後面
  function edTraitList(us) {
    const t = edTraitCounts(us), on = uniqFirst(activeTraits(t));
    const off = Object.entries(t).map(([k, n]) => ({ k, n })).filter((x) => (TR[x.k]?.breakpoints || []).length && !on.some((y) => y.k === x.k))
      .sort((a, b) => b.n - a.n || traitName(a.k).localeCompare(traitName(b.k), "zh-Hant"));
    return { on, off };
  }
  // 給裝備的檢查：徽章不能給本來就有那個羈絆的棋子，也不能同一隻給兩個一樣的羈絆（skip＝要被換掉的那一格）
  function edItemBlock(u, it, skip = -1) {
    const tk = edEmbTrait(it);
    if (!tk) return null;
    if ((CH[u.key]?.traits || []).includes(tk)) return `${champName(u.key)}本來就有${traitName(tk)}，不能再給${itemName(it)}。`;
    if ((u.items || []).some((x, i) => i !== skip && edEmbTrait(x) === tk)) return `${champName(u.key)}已經有${traitName(tk)}的徽章了。`;
    return null;
  }
  const edSnap = () => JSON.stringify(ED.units);
  function edSave() {
    const hsh = "editor" + (ED.units.length ? "?b=" + edEnc(ED.units) : "");
    ED.hash = hsh;
    if (location.hash.slice(1) !== hsh) history.replaceState(null, "", location.pathname + location.search + "#" + hsh);
    store.set(ED_KEY, JSON.stringify({ b: edEnc(ED.units), at: Date.now() }));
  }
  // 每個改動：先存一步復原，改完存網址、重畫
  function edSet(fn, msg) {
    const before = edSnap();
    fn();
    if (edSnap() !== before) { ED.hist.push(before); if (ED.hist.length > 100) ED.hist.shift(); ED.fut = []; }
    ED.msg = msg || ""; edSave(); edDraw();
  }
  function edUndo(redo = false) {
    const from = redo ? ED.fut : ED.hist, to = redo ? ED.hist : ED.fut;
    if (!from.length) return;
    to.push(edSnap()); ED.units = JSON.parse(from.pop()); ED.sel = null;
    ED.msg = redo ? "已重做。" : "已復原上一步。"; edSave(); edDraw();
  }
  function edRemove(u, why) {
    edSet(() => { ED.units = ED.units.filter((x) => x !== u); if (ED.sel === u) ED.sel = null; }, `${why ? why + "：" : ""}拿掉${champName(u.key)}。`);
  }
  // 放棋子：空格＝新的一隻；有棋子的格子＝換成這隻（留下位置、星級和還能用的裝備，跟 S18 模擬器一樣）
  function edPut(key, at) {
    const occ = edAt(at[0], at[1]);
    if (occ) {
      if (occ.key === key) { edDraw(); return; }
      const old = champName(occ.key);
      edSet(() => { occ.key = key; occ.items = (occ.items || []).filter((it, i) => !edItemBlock({ ...occ, items: occ.items.slice(0, i) }, it)); ED.sel = occ; }, `${old}換成${champName(key)}。`);
      return;
    }
    const u = { key, star: edStar0(key), items: [], pos: [...at] };
    edSet(() => { ED.units.push(u); ED.sel = u; }, `放了${champName(key)}（${u.star} 星）在${edPosName(at)}。`);
  }
  // 點清單的棋子：自動找位置（近戰放前排、遠程放後排，跟陣容頁的示意站位同一套 autoPlace）
  function edAddAuto(key) {
    if (ED.units.length >= 28) { ED.msg = "棋盤滿了，先拿掉一隻。"; edDraw(); return; }
    const u = { key, star: edStar0(key), items: [], pos: null };
    autoPlace([...ED.units, u], { roles: {} }, null);
    if (!u.pos) { ED.msg = "棋盤滿了，先拿掉一隻。"; edDraw(); return; }
    edSet(() => { ED.units.push(u); ED.sel = u; }, `放了${champName(key)}（${u.star} 星）在${edPosName(u.pos)}。要換位置用拖的。`);
  }
  // 給裝備：不到三件＝加上去；滿三件＝換掉指到的那件（沒指到就換最後一件）
  function edGive(u, it, idx = -1) {
    u.items ||= [];
    const full = u.items.length >= 3, j = full ? (idx >= 0 && idx < 3 ? idx : 2) : -1;
    const why = edItemBlock(u, it, j);
    if (why) { ED.msg = why; edDraw(); return; }
    if (!full) { edSet(() => { u.items.push(it); ED.sel = u; }, `給${champName(u.key)}${itemName(it)}。`); return; }
    const old = u.items[j];
    edSet(() => { u.items[j] = it; ED.sel = u; }, `${champName(u.key)}已經三件，${itemName(old)}換成${itemName(it)}。`);
  }
  // 棋盤上把裝備從一隻拖到另一隻：對方滿三件就交換
  function edMoveItem(from, i, to, idx = -1) {
    const it = from.items[i];
    if (!it || from === to) { edDraw(); return; }
    to.items ||= [];
    if (to.items.length < 3) {
      const why = edItemBlock(to, it); if (why) { ED.msg = why; edDraw(); return; }
      edSet(() => { from.items.splice(i, 1); to.items.push(it); }, `${itemName(it)}：${champName(from.key)} → ${champName(to.key)}。`); return;
    }
    const j = idx >= 0 && idx < 3 ? idx : 2, other = to.items[j];
    const why = edItemBlock(to, it, j) || edItemBlock(from, other, i); if (why) { ED.msg = why; edDraw(); return; }
    edSet(() => { to.items[j] = it; from.items[i] = other; }, `${champName(to.key)}已經三件，${itemName(it)}和${itemName(other)}交換。`);
  }
  // 貼分享碼：用陣容頁同一個 decode19（官方棋子代碼）認棋子，站位照示意規則自動排、沒有裝備
  function edFromCode(text) {
    const s = String(text || "").replace(/\s+/g, ""), set = /TFTSet(\d+)/i.exec(s);
    if (set && set[1] !== "19") return { msg: `這是 S${set[1]} 的分享碼，這裡是 S19 的編輯器。` };
    const got = decode19(s, null);
    if (!got) return { msg: "認不出這個分享碼：要是遊戲「戰術規劃」按匯出的那串（02 開頭、TFTSet19 結尾）。" };
    if (!got.keys.length) return { msg: got.odd.length ? "這組代碼裡的棋子都認不出來（" + got.odd.join("；") + "）。" : "這組分享碼是空的。" };
    const us = got.keys.map((k) => ({ key: k, star: edStar0(k), items: [], pos: null }));
    autoPlace(us, { roles: {} }, null);
    return { units: us.filter((u) => u.pos), msg: `匯入 ${got.keys.length} 隻（站位是自動排的，星級先放${got.keys.some((k) => edStar0(k) === 1) ? "：五費 1 星、其他 2 星" : " 2 星"}）。` + (got.odd.length ? "要確認：" + got.odd.join("；") + "。" : "") };
  }
  // 網站陣容：站主排的棋盤＋裝備（公式、人口都可以選）。海灘樂器、煉獄偶像這些佔格子的不放
  function edFromComp(id, lv) {
    const c = compById(id);
    if (!c) return { msg: "找不到這套陣容（可能改名或拿掉了）。" };
    const L = lv && boardOk(c, lv) ? lv : mainLevel(c);
    if (!L) return { msg: `${c.name}還沒有棋盤。` };
    let us = champsOnly(c.boards["lv" + L].units).filter((u) => CH[u.key])
      .map((u) => ({ key: u.key, star: Math.min(3, Math.max(1, u.star || 2)), items: (u.items || []).filter(edItemOk).slice(0, 3), pos: Array.isArray(u.pos) ? [...u.pos] : null }));
    const taken = new Set();
    for (const u of us) if (u.pos) { const k = u.pos.join(","); if (taken.has(k)) u.pos = null; else taken.add(k); }
    if (!us.every((u) => u.pos)) {
      const ref = [8, 9, 10, 7, 6, 5].map((x) => c.boards?.["lv" + x]).find((x) => x?.units?.length && champsOnly(x.units).every((u) => Array.isArray(u.pos)));
      us = autoPlace(us, c, ref ? champsOnly(ref.units) : null);
    }
    const plants = (c.boards["lv" + L].units || []).some(isPlant);
    ED.from = { id: c.id, lv: L };
    return { units: us.filter((u) => u.pos), msg: `帶入「${c.name}」${L} 人口的棋盤。` + (plants ? "海灘樂器、煉獄偶像這些佔格子的不放進來。" : "") };
  }
  function edView() {
    let v = $("#editorv");
    if (!v) { v = h("article", { id: "editorv", class: "detail block ed19", hidden: true }); $("#detail").after(v); }
    return v;
  }
  function renderEditor(hsh) {
    const v = edView();
    if (hsh !== ED.hash) {   // 從外面進來的網址（自己 replaceState 寫的不重讀）
      const q = new URLSearchParams(hsh.split("?")[1] || "");
      let r = null;
      if (q.get("b") != null) { ED.units = edDec(q.get("b")); ED.from = null; ED.msg = ""; }
      else if (q.get("code")) { r = edFromCode(q.get("code")); ED.from = null; }
      else if (q.get("comp")) r = edFromComp(q.get("comp"), +q.get("lv") || null);
      else if (!ED.loaded) { try { ED.units = edDec(JSON.parse(store.get(ED_KEY) || "null")?.b || ""); } catch { ED.units = []; } ED.msg = ED.units.length ? "接著上次排的棋盤。" : ""; }
      if (r) { if (r.units) ED.units = r.units; ED.msg = r.msg; }
      ED.loaded = true; ED.hist = []; ED.fut = []; ED.sel = null;
      ED.hash = hsh;
      if (ED.units.length && q.get("b") == null && (q.get("code") || q.get("comp") || !hsh.includes("?"))) edSave();  // 網址換成棋盤本身，複製連結就是這個盤
    }
    edKeysInit();
    document.querySelectorAll(".nav a").forEach((a) => a.setAttribute("aria-current", a.getAttribute("href") === "#editor" ? "true" : "false"));
    v.textContent = "";
    v.append(
      h("p", { class: "ed-back" }, h("a", { href: "#tierlist" }, "← 回 T 度表")),
      h("h2", null, "陣容編輯器"),
      h("p", { class: "small ed-lead" }, "把棋子拖上棋盤，羈絆會自己算。排好按「複製分享碼」，到遊戲的「戰術規劃」按匯入貼上；也可以貼分享碼、或從網站的陣容帶進來改。"),
      h("div", { class: "ed-tools", id: "ed-tools" }),
      h("div", { class: "ed-grid" },
        h("div", { class: "ed-main" },
          h("div", { class: "ed-stick", id: "ed-stick" }),
          h("div", { class: "ed-selw", id: "ed-selw" })),
        edPicker()));
    edDraw();
  }
  function edDraw() {
    const tools = $("#ed-tools"), stick = $("#ed-stick"), selw = $("#ed-selw");
    if (!tools || !stick) return;
    if (ED.sel && !ED.units.includes(ED.sel)) ED.sel = null;
    tools.replaceChildren(...[edToolbar(), edShareRow(), edFromBar(), edImport()].filter(Boolean));
    const { on, off } = edTraitList(ED.units);
    const trBtn = (t) => traitBadge(t.k, t.n, { tag: "button", cls: "ed-trb", tip: `${trTip(t.k, t.n)}（點了篩選右邊的棋子）`, onclick: () => { ED.tab = "champ"; ED.trait = ED.trait === t.k ? "" : t.k; ED.cost = "all"; ED.q = ""; ED.drawPick?.(); edMarkTr(); } });
    // 站主 2026-12-18「陣容編輯器要顯示人口」「就是要標現在多少人口」：上面工具列的人口離棋盤太遠，棋盤正上方（羈絆列最前面，手機捲動時也跟著）再標一次
    const pop = popU(ED.units);
    const popTag = h("span", { class: "ed-pop ed-pop-b", title: "棋盤上的人口（巴龍這種佔兩格的算 2）" }, h("b", null, `人口 ${pop}`), ED.units.length !== pop ? h("span", { class: "xs muted" }, `（${ED.units.length} 隻）`) : null);
    const trs = h("div", { class: "ed-trs", role: "group", "aria-label": "目前人口和羈絆（點羈絆篩選棋子）" }, popTag,
      ...(on.length || off.length ? [...on.map(trBtn), ...off.map((t) => { const b = trBtn(t); b.classList.add("ed-off"); return b; })] : [h("span", { class: "xs muted" }, "羈絆：棋盤上還沒有棋子")]));
    stick.replaceChildren(trs, edBoard(), h("p", { class: "xs muted ed-msg", role: "status", "aria-live": "polite" }, ED.msg || "上面是前排（第一排），下面是後排。"));
    edMarkTr();
    selw.replaceChildren(edSelPanel());
  }
  const edMarkTr = () => document.querySelectorAll(".ed-trb").forEach((b) => b.setAttribute("aria-pressed", ED.tab === "champ" && ED.trait === b.dataset.trait ? "true" : "false"));
  function edToolbar() {
    const pop = popU(ED.units);
    return h("div", { class: "ed-bar" },
      h("span", { class: "ed-pop", title: "棋盤上的人口（巴龍這種佔兩格的算 2）" }, h("b", null, `人口 ${pop}`), ED.units.length !== pop ? h("span", { class: "xs muted" }, `（${ED.units.length} 隻）`) : null),
      h("button", { type: "button", class: "btn ghost sm", disabled: ED.hist.length ? null : "", title: "復原（Ctrl+Z）", onclick: () => edUndo() }, "↶ 復原"),
      h("button", { type: "button", class: "btn ghost sm", disabled: ED.fut.length ? null : "", title: "重做（Ctrl+Shift+Z）", onclick: () => edUndo(true) }, "↷ 重做"),
      h("button", { type: "button", class: "btn ghost sm", disabled: ED.units.length ? null : "", onclick: () => edSet(() => { ED.units = []; ED.sel = null; ED.from = null; }, "棋盤清空了（按復原可以拿回來）。") }, "清空"));
  }
  function edShareRow() {
    const row = h("div", { class: "tp-row ed-share" });
    if (!ED.units.length) { row.append(h("p", { class: "xs muted" }, "棋盤上有棋子，這裡就會出現遊戲「戰術規劃」的分享碼。")); return row; }
    const r = unitsCode19(ED.units), msg = h("span", { class: "xs tp-msg", role: "status" });
    const link = h("button", { type: "button", class: "btn ghost sm ed-link", onclick: async () => { const ok = await copyText(location.href, null);
      msg.textContent = ok ? "連結複製好了，貼給朋友打開就是這個棋盤。" : "瀏覽器不讓複製，請直接複製網址列。"; } }, "🔗 複製連結");
    if (r.code) {
      const codeEl = h("code", { class: "tp-code ed-code", title: "遊戲內「戰術規劃」的分享碼" }, r.code);
      const btn = h("button", { type: "button", class: "btn tp-copy ed-copy", onclick: async () => { track("planner", "editor"); const ok = await copyText(r.code, codeEl);
        msg.textContent = ok ? "已複製！到遊戲的「戰術規劃」按匯入貼上。" : "瀏覽器不讓複製，請長按／選取上面的代碼複製。"; } }, "📋 複製分享碼");
      codeEl.addEventListener("click", () => btn.click()); codeEl.style.cursor = "pointer";
      row.append(...[h("div", { class: "tp-line" }, btn, codeEl, link, edAddTierBtn(r.code)), msg,
        r.cut ? h("p", { class: "xs muted" }, `戰術規劃最多放 10 隻，代碼裡只放了 10 隻（有裝備的、費用高的先放），另外 ${r.cut} 隻沒放進去。`) : null,
        ED.units.some((u, i) => ED.units.findIndex((x) => x.key === u.key) !== i) ? h("p", { class: "xs muted" }, "同一隻棋子放兩隻，分享碼裡只算一隻。") : null].filter(Boolean));
    } else {
      row.append(h("div", { class: "tp-line" }, h("p", { class: "xs warn ed-nocode" }, r.bad?.length
        ? `${r.bad.map(champName).join("、")}的官方代碼還沒確認，這個棋盤先不給分享碼（不給錯的）。拿掉就能複製。`
        : "這個棋盤算不出分享碼。"), link, edAddTierBtn(null)), msg);
    }
    return row;
  }
  // 站主 2026-12-21「讓我能直接點完陣容然後加入陣容到T度表」：只有站主模式（預覽站）看得到；開「手動加一套陣容」的視窗，棋子、主C、分享碼、棋盤都帶好
  const edAddTierBtn = (code) => (O.on && O.db && S19 ? h("button", { type: "button", class: "btn sm ed-addtier", title: "用這個棋盤加一套陣容到 T 度表（只有站主看得到）",
    onclick: () => openCustom(null, { units: clone(ED.units), code }) }, "＋ 加入 T 度表") : null);
  // 匯入：貼分享碼、從網站陣容帶入（看 T 度表的評級挑；有公式、不同人口的可以切換）
  function edImport() {
    const box = h("details", { class: "card ed-imp" });
    box.open = ED.impOpen;
    box.addEventListener("toggle", () => { ED.impOpen = box.open; });
    const inp = h("input", { type: "text", class: "ed-code-in", placeholder: "貼上遊戲戰術規劃的分享碼（02 開頭）", "aria-label": "貼上分享碼", autocomplete: "off", spellcheck: "false" });
    const go = () => { const v = inp.value.trim(); if (!v) return; const r = edFromCode(v);
      if (r.units) { edSet(() => { ED.units = r.units; ED.sel = null; ED.from = null; }, r.msg); } else { ED.msg = r.msg; edDraw(); } };
    inp.addEventListener("paste", () => setTimeout(go, 0));
    inp.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); });
    box.append(h("summary", null, h("b", null, "匯入"), h("span", { class: "xs muted" }, "：貼分享碼，或從網站的陣容帶進來")),
      h("div", { class: "row ed-code-row" }, inp, h("button", { type: "button", class: "btn sm", onclick: go }, "匯入")),
      edCompPick());
    return box;
  }
  const edLoad = (id, lv) => { const r = edFromComp(id, lv); if (r.units) edSet(() => { ED.units = r.units; ED.sel = null; }, r.msg); else { ED.msg = r.msg; edDraw(); } };
  // 目前棋盤是從哪套陣容帶進來的：那套的公式、人口可以直接切換（不用打開匯入）
  function edFromBar() {
    const cur = ED.from ? compById(ED.from.id) : null, base = cur ? (cur.formulaOf ? compById(cur.formulaOf) || cur : cur) : null;
    if (!base) return null;
    const fs = formulasOf(base).filter((f) => compById(f.id) && mainLevel(compById(f.id)));
    const lvs = [5, 6, 7, 8, 9, 10].filter((L) => boardOk(cur, L));
    return h("div", { class: "ed-from" },
      h("span", { class: "ed-from-h" }, h("span", { class: "xs muted" }, "帶入的陣容："), icon("champion", compIcon(base), "xs"), h("a", { href: "#" + slug(cur.id) }, base.name), base.tier ? h("span", { class: "tag" }, base.tier + " 級") : null),
      fs.length > 1 || lvs.length > 1 ? h("div", { class: "ed-from-sw" },
        fs.length > 1 ? h("div", { class: "chips ed-fx", role: "group", "aria-label": "公式" }, fs.map((f) => h("button", { type: "button", class: "chip fm-chip", "aria-pressed": f.id === cur.id ? "true" : "false",
          onclick: () => { const vv = compById(f.id); edLoad(f.id, f.lv && boardOk(vv, f.lv) ? f.lv : null); } }, fmKeys(f), h("span", { class: "fm-name" }, f.name)))) : null,
        lvs.length > 1 ? h("div", { class: "chips ed-lvs", role: "group", "aria-label": "人口" }, lvs.map((L) => h("button", { type: "button", class: "chip", "aria-pressed": L === ED.from.lv ? "true" : "false", onclick: () => edLoad(cur.id, L) }, `${L} 人口`))) : null) : null);
  }
  function edCompPick() {
    const wrap = h("div", { class: "ed-comps" });
    const cur = ED.from ? compById(ED.from.id) : null, base = cur ? (cur.formulaOf ? compById(cur.formulaOf) || cur : cur) : null;
    const load = edLoad;
    const pool = tierPool().filter((c) => !c.hidden && !c.formulaOf && mainLevel(c));
    const order = ["S", "A", "B", "C", "D"];
    const groups = [...order.map((t) => [t + " 級", pool.filter((c) => c.tier === t && !c.watch)]), ["研究中", pool.filter((c) => c.watch || (!c.tier && c.status !== "custom"))], ["巧克力自己加的", pool.filter((c) => !c.tier && !c.watch && c.status === "custom")],
      ["其他", pool.filter((c) => c.tier && !order.includes(c.tier) && !c.watch)]].filter(([, xs]) => xs.length);
    wrap.append(h("p", { class: "xs muted ed-comps-h" }, "從網站陣容帶入（站主排的棋盤和裝備）："),
      ...groups.map(([label, xs]) => h("div", { class: "ed-cgrp" }, h("span", { class: "ed-cgl" }, label), h("div", { class: "ed-clist" }, xs.sort(cellSort).map((c) => {
        const tf = topFormula(c), vv = tf ? tf.v : c, L = tf && boardOk(vv, tf.lv) ? tf.lv : mainLevel(vv);
        return h("button", { type: "button", class: "chip ed-cchip", "aria-pressed": base && base.id === c.id ? "true" : "false", "data-cid": c.id, onclick: () => load(vv.id, L) }, icon("champion", compIcon(c), "xs"), h("span", null, c.name));
      })))));
    return wrap;
  }
  function edBoard() {
    const bd = h("div", { class: "ed-board", role: "grid", "aria-label": "棋盤：四排七格，上面是前排" });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      const u = edAt(r, c), k = u ? CH[u.key]?.cost || 1 : 0;
      const label = u ? `${champName(u.key)} ${u.star} 星${(u.items || []).length ? "｜" + u.items.map(itemName).join("、") : ""}` : `空格 ${edPosName([r, c])}`;
      bd.append(h("div", { class: "ed-cell" + (u ? " has k" + k : "") + (u && u === ED.sel ? " sel" : ""), role: "gridcell", "data-r": r, "data-c": c, style: `--r:${r};--c:${c};--o:${r % 2}`,
        "aria-label": label, title: u ? label : null, tabindex: u ? "0" : null },
        h("span", { class: "ed-hx", "aria-hidden": "true" }, h("span", { class: "ed-face" }, u ? icon("champion", u.key) : null)),
        u ? h("span", { class: "ed-st s" + u.star, "aria-hidden": "true" }, "★".repeat(u.star)) : null,
        u && u.items?.length ? h("span", { class: "ed-its" }, u.items.map((it, i) => { const e = icon("item", it, "xs"); e.dataset.i = i; e.title = itemName(it) + "（拖到別隻＝給牠、拖到棋盤外＝拿掉、右鍵＝拿掉）"; return e; })) : null));
    }
    bd.addEventListener("pointerdown", (ev) => {
      EDD.ptype = ev.pointerType;
      const cell = ev.target.closest(".ed-cell.has"); if (!cell) return;
      const u = edAt(+cell.dataset.r, +cell.dataset.c); if (!u) return;
      const ic = ev.target.closest(".ed-its > [data-i]");
      edPointer(ev, ic ? { kind: "uitem", u, i: +ic.dataset.i, el: cell } : { kind: "unit", u, el: cell });
    });
    bd.addEventListener("click", (ev) => { if (!ev.target.closest(".ed-cell.has") && ED.sel && Date.now() - (EDD.sup || 0) > 300) { ED.sel = null; edDraw(); } });
    bd.addEventListener("keydown", (ev) => {
      const cell = ev.target.closest?.(".ed-cell.has"); if (!cell) return;
      const u = edAt(+cell.dataset.r, +cell.dataset.c);
      if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); ED.sel = ED.sel === u ? null : u; edDraw(); $(`.ed-cell[data-r="${u.pos[0]}"][data-c="${u.pos[1]}"]`)?.focus(); }
    });
    bd.addEventListener("contextmenu", (ev) => {
      const cell = ev.target.closest(".ed-cell.has"); if (!cell) return;
      ev.preventDefault();
      if (EDD.ptype === "touch" || EDD.d?.on) return;   // 手機長按棋子瀏覽器會補一個 contextmenu：不當成拿掉（手機用拖的或「移出棋盤」）
      const u = edAt(+cell.dataset.r, +cell.dataset.c), ic = ev.target.closest(".ed-its > [data-i]");
      if (ic) { const it = u.items[+ic.dataset.i]; edSet(() => u.items.splice(+ic.dataset.i, 1), `拿掉${champName(u.key)}的${itemName(it)}。`); }
      else edRemove(u);
    });
    return h("div", { class: "ed-bwrap" }, bd);
  }
  function edSelPanel() {
    const u = ED.sel;
    if (!u) return h("p", { class: "xs muted ed-hint" }, "點棋盤上的棋子＝調星級、看裝備。換位置用拖的；拖到棋盤外（或拖回棋子清單）＝拿掉，電腦也可以按右鍵。裝備從清單拖到棋子身上，一隻最多 3 件。");
    const c = CH[u.key] || {};
    return h("div", { class: "card ed-selp" },
      h("div", { class: "ed-sel-h" }, icon("champion", u.key, "sm"),
        h("div", null, h("b", null, champName(u.key)), h("span", { class: "xs muted" }, `　${c.cost} 費・${edPosName(u.pos)}`),
          h("div", null, traitBadges((c.traits || []).filter((k) => TR[k]).map((k) => ({ k, n: null })), { px: 16 })))),
      h("div", { class: "ed-stars", role: "group", "aria-label": "星級" }, [1, 2, 3].map((s) => h("button", { type: "button", class: "chip ed-star s" + s, "aria-pressed": u.star === s ? "true" : "false", "aria-label": `${s} 星`,
        onclick: () => edSet(() => { u.star = s; }, `${champName(u.key)}改成 ${s} 星。`) }, "★".repeat(s)))),
      h("div", { class: "ed-sel-its" }, h("span", { class: "xs muted" }, `裝備 ${(u.items || []).length}/3`),
        (u.items || []).map((it, i) => h("button", { type: "button", class: "chip ed-it", title: `拿掉${itemName(it)}`, onclick: () => edSet(() => u.items.splice(i, 1), `拿掉${champName(u.key)}的${itemName(it)}。`) },
          icon("item", it, "xs"), h("span", null, itemName(it)), h("b", { "aria-hidden": "true" }, "✕"))),
        (u.items || []).length < 3 ? h("span", { class: "xs muted" }, "（點右邊的裝備＝給牠）") : null),
      h("div", { class: "row" }, h("button", { type: "button", class: "btn ghost sm ed-rm", onclick: () => edRemove(u) }, "移出棋盤"),
        h("button", { type: "button", class: "btn ghost sm", onclick: () => { ED.sel = null; edDraw(); } }, "完成")));
  }
  // 站主 12/17：右邊清單底部跑到畫面外，捲到底會卡住、只能改捲網頁 → 清單高度一律收在畫面內
  function edFitPick() {
    const el = document.querySelector(".ed-pick"); if (!el) return;
    if (innerWidth < 1000) { el.style.maxHeight = ""; return; }
    const navh = document.querySelector(".nav")?.offsetHeight || 48;
    const top = Math.max(el.getBoundingClientRect().top, navh + 8);
    el.style.maxHeight = Math.max(160, innerHeight - top - 8) + "px";
  }
  if (!window.__edFitPick) { window.__edFitPick = 1; let q = 0; const f = () => { if (!q) q = requestAnimationFrame(() => { q = 0; edFitPick(); }); }; addEventListener("scroll", f, { passive: true }); addEventListener("resize", f); }
  function edPicker() {
    const box = h("div", { class: "card dock ed-pick", "aria-label": "棋子／裝備清單" });
    requestAnimationFrame(edFitPick);
    const coll = new Intl.Collator("zh-Hant-TW-u-co-stroke");
    const card = (kind, key, name, ico) => h("button", { class: "dk-card ed-card " + kind, type: "button", "data-kind": kind, "data-key": key, title: name }, ico, h("span", null, name));
    const draw = () => {
      box.textContent = "";
      const tab = (id, label) => h("button", { type: "button", role: "tab", "aria-selected": String(ED.tab === id), onclick: () => { ED.tab = id; draw(); edMarkTr(); } }, label);
      box.append(h("div", { class: "tabs", role: "tablist" }, tab("champ", "棋子"), tab("item", "裝備・徽章")));
      const list = h("div", { class: "ed-list" });
      const note = h("p", { class: "xs muted", style: "margin:0" });
      const search = h("input", { type: "search", placeholder: "搜尋名稱", "aria-label": ED.tab === "champ" ? "搜尋棋子" : "搜尋裝備", value: ED.tab === "champ" ? ED.q : ED.iq });
      const chipBtn = (label, on, fn) => h("button", { class: "chip", type: "button", "aria-pressed": on ? "true" : "false", onclick: fn }, label);
      if (ED.tab === "champ") {
        const filtering = () => !!(ED.q || ED.trait || ED.cost !== "all");
        const clr = h("button", { class: "chip dk-clear ed-clear", type: "button", hidden: filtering() ? null : "", onclick: () => { ED.q = ""; ED.trait = ""; ED.cost = "all"; draw(); edMarkTr(); } }, "✕ 清除篩選");
        const costs = [...new Set(D.gamedata.champions.map((x) => x.cost))].sort((a, b) => a - b);
        const trKeys = [...new Set(D.gamedata.champions.flatMap((x) => x.traits || []))].filter((k) => TR[k] && (TR[k].breakpoints || []).length)
          .sort((a, b) => ((TR[a].breakpoints.length === 1) - (TR[b].breakpoints.length === 1)) || coll.compare(traitName(a), traitName(b)));
        const trRow = h("div", { class: "tbgs dk-trf ed-trf", role: "group", "aria-label": "用羈絆篩選" },
          trKeys.map((k) => { const b = traitBadge(k, null, { tag: "button", cls: "dk-trb", tip: traitName(k), onclick: () => { ED.trait = ED.trait === k ? "" : k; draw(); edMarkTr(); } }); b.setAttribute("aria-pressed", ED.trait === k ? "true" : "false"); return b; }));
        const fill = () => {
          list.textContent = "";
          const q = ED.q.toLowerCase();
          const xs = D.gamedata.champions.filter((x) => (!q || champName(x.key).toLowerCase().includes(q) || x.key.toLowerCase().includes(q) || (x.en || "").toLowerCase().includes(q)) && (!ED.trait || (x.traits || []).includes(ED.trait)));
          let any = false;
          for (const n of costs) {
            if (ED.cost !== "all" && ED.cost !== n) continue;
            const g = xs.filter((x) => x.cost === n).sort((a, b) => coll.compare(champName(a.key), champName(b.key)));
            if (!g.length) continue; any = true;
            list.append(h("h4", { class: "pgh" }, `${n} 費`), ...g.map((x) => card("champ", x.key, champName(x.key), icon("champion", x.key, "sm"))));
          }
          if (!any) list.append(h("p", { class: "small muted", style: "grid-column:1/-1" }, "找不到。"));
          clr.hidden = !filtering();
        };
        search.addEventListener("input", () => { ED.q = search.value.trim(); fill(); });
        note.textContent = "點棋子＝自動放上棋盤（近戰前排、遠程後排）；按住拖到格子上＝放那格（手機先按住一下再拖）。";
        box.append(...[h("div", { class: "dk-filters" }, search, clr),
          h("div", { class: "row pcats", role: "group", "aria-label": "費用" }, chipBtn("全部", ED.cost === "all", () => { ED.cost = "all"; draw(); }), costs.map((n) => chipBtn(`${n} 費`, ED.cost === n, () => { ED.cost = n; draw(); }))),
          trRow, ED.trait ? h("p", { class: "xs ed-trnow" }, "篩選：", traitBadge(ED.trait, null, { px: 16 }), traitName(ED.trait)) : null, note, list].filter(Boolean));
        fill();
      } else {
        const groups = itemGroups(); if (ED.kind >= groups.length) ED.kind = 0;
        const grp = groups[ED.kind];
        const filtering = () => !!(ED.iq || ED.cat !== "all");
        const clr = h("button", { class: "chip dk-clear ed-clear", type: "button", hidden: filtering() ? null : "", onclick: () => { ED.iq = ""; ED.cat = "all"; draw(); } }, "✕ 清除篩選");
        const fill = () => {
          list.textContent = "";
          const q = ED.iq.toLowerCase(), mk = (x) => card("item", x.key, x.name, x.ico);
          const items = grp.items.filter((x) => !q || x.name.toLowerCase().includes(q) || x.key.toLowerCase().includes(q));
          const nodes = grp.cats ? catView(items, ED.cat, mk) : items.map(mk);
          list.append(...nodes);
          if (!nodes.length) list.append(h("p", { class: "small muted", style: "grid-column:1/-1" }, "找不到。"));
          clr.hidden = !filtering();
        };
        search.addEventListener("input", () => { ED.iq = search.value.trim(); fill(); });
        note.textContent = grp.label === "徽章" ? "徽章會多一個羈絆（棋子本來就有那個羈絆的給不上去）。拖到棋子身上，或先點棋子再點徽章。" : "按住裝備拖到棋子身上（滿三件會換掉指到的那件）；或先點棋盤上的棋子，再點裝備。";
        box.append(...[h("div", { class: "dk-filters" }, search, clr),
          h("div", { class: "row pcats", role: "group", "aria-label": "裝備種類" }, groups.map((g, i) => chipBtn(g.label, ED.kind === i, () => { ED.kind = i; ED.cat = "all"; draw(); }))),
          grp.cats ? catChips(grp.items, ED.cat, (id) => { ED.cat = id; draw(); }) : null, note, list].filter(Boolean));
        fill();
      }
    };
    box.addEventListener("pointerdown", (ev) => { const k = ev.target.closest?.(".ed-card"); if (k) edPointer(ev, { kind: k.dataset.kind === "item" ? "item" : "champ", key: k.dataset.key, el: k }); });
    box.addEventListener("click", (ev) => {
      const k = ev.target.closest?.(".ed-card"); if (!k || (EDD.supEl === k && Date.now() - (EDD.sup || 0) < 600)) return;   // 拖完（手機長按）瀏覽器補的那個 click 不算
      if (k.dataset.kind === "champ") { edAddAuto(k.dataset.key); return; }
      if (!ED.sel) { ED.msg = "先點棋盤上的一隻棋子再點裝備，或直接把裝備拖到棋子身上。"; edDraw(); return; }
      edGive(ED.sel, k.dataset.key);
    });
    box.addEventListener("contextmenu", (ev) => { if (ev.target.closest?.(".ed-card")) ev.preventDefault(); });
    box.addEventListener("dragstart", (ev) => ev.preventDefault());
    ED.drawPick = draw; draw();
    return box;
  }
  /* 拖曳（滑鼠、觸控都用 pointer 事件）：棋盤上的棋子按住就能拖（touch-action:none）；清單的卡片滑鼠拖一下就開始，
     手機要先按住 0.25 秒（不然手指一滑就是在捲清單）。拖到格子＝放／換位置／給裝備；棋子或裝備拖到棋盤外＝拿掉。 */
  const EDD = { d: null, sup: 0, on: false };
  const edCellAt = (x, y) => { const c = document.elementFromPoint(x, y)?.closest?.(".ed-board .ed-cell"); return c && c.isConnected ? c : null; };
  function edPointer(ev, src) {
    if (ev.button > 0 || EDD.d) return;
    const pick = src.kind === "champ" || src.kind === "item", touch = ev.pointerType === "touch";
    const d = { ...src, id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, on: false, ghost: null, timer: 0 };
    EDD.d = d;
    if (!pick) ev.preventDefault();   // 棋盤上的棋子：不要選到文字
    const go = () => {
      d.on = true; document.body.classList.add("ed-dragging");
      const ico = d.kind === "unit" ? icon("champion", d.u.key) : d.kind === "champ" ? icon("champion", d.key) : icon("item", d.kind === "uitem" ? d.u.items[d.i] : d.key);
      d.ghost = h("span", { class: "ed-ghost" + (d.kind === "item" || d.kind === "uitem" ? " it" : "") }, ico); document.body.append(d.ghost);
      if (d.kind === "unit" || d.kind === "uitem") d.el.classList.add("src");
      move(d.lx ?? d.sx, d.ly ?? d.sy);
    };
    const move = (x, y) => {
      d.ghost.style.left = x + "px"; d.ghost.style.top = y + "px";
      document.querySelectorAll(".ed-cell.drop").forEach((c) => c.classList.remove("drop"));
      const cell = edCellAt(x, y), has = cell?.classList.contains("has");
      const ok = cell && (d.kind === "champ" || d.kind === "unit" ? cell !== d.el : has && cell !== d.el);
      if (ok) cell.classList.add("drop");
      d.ghost.classList.toggle("rm", (d.kind === "unit" || d.kind === "uitem") && !cell);
    };
    if (pick && touch) d.timer = setTimeout(() => { if (EDD.d === d && !d.on) { go(); navigator.vibrate?.(15); } }, 250);
    const mv = (e) => {
      if (e.pointerId !== d.id) return;
      d.lx = e.clientX; d.ly = e.clientY;
      if (!d.on) {
        if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8) return;
        if (pick && touch) { end(); return; }   // 還沒按滿就滑動＝在捲清單
        go();
      }
      e.preventDefault(); move(e.clientX, e.clientY);
    };
    const up = (e) => {
      if (e.pointerId !== d.id) return;
      const was = d.on; end();
      if (e.type === "pointercancel") { if (was) edDraw(); return; }
      if (was) { EDD.sup = Date.now(); EDD.supEl = d.el; edDrop(d, e.clientX, e.clientY); return; }
      // 點棋子＝選取（不會移動；再點一次還是選著，按「完成」或點空格取消）
      if (d.kind === "unit" || d.kind === "uitem") { EDD.sup = Date.now(); EDD.supEl = null; ED.sel = d.u; ED.msg = `選了${champName(d.u.key)}：下面可以調星級、拿掉裝備。`; edDraw(); }
    };
    const end = () => {
      clearTimeout(d.timer); removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      d.ghost?.remove(); d.el?.classList.remove("src"); document.querySelectorAll(".ed-cell.drop").forEach((c) => c.classList.remove("drop"));
      document.body.classList.remove("ed-dragging"); if (EDD.d === d) EDD.d = null;
    };
    addEventListener("pointermove", mv, { passive: false }); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  }
  function edDrop(d, x, y) {
    const cell = edCellAt(x, y), at = cell ? [+cell.dataset.r, +cell.dataset.c] : null, tu = at ? edAt(at[0], at[1]) : null;
    const el = document.elementFromPoint(x, y), ic = el?.closest?.(".ed-its > [data-i]"), idx = ic ? +ic.dataset.i : -1;
    if (d.kind === "unit") {
      if (!at) { edRemove(d.u, "拖到棋盤外"); return; }
      if (tu === d.u) { edDraw(); return; }
      edSet(() => { if (tu) tu.pos = [...d.u.pos]; d.u.pos = at; ED.sel = d.u; }, tu ? `${champName(d.u.key)}和${champName(tu.key)}換位置。` : `${champName(d.u.key)}移到${edPosName(at)}。`);
      return;
    }
    if (d.kind === "uitem") {
      const it = d.u.items[d.i];
      if (!at) { edSet(() => d.u.items.splice(d.i, 1), `拿掉${champName(d.u.key)}的${itemName(it)}。`); return; }
      if (!tu || tu === d.u) { edDraw(); return; }
      edMoveItem(d.u, d.i, tu, idx); return;
    }
    if (d.kind === "champ") { if (at) edPut(d.key, at); else edDraw(); return; }
    if (d.kind === "item") { if (tu) edGive(tu, d.key, idx); else { ED.msg = at ? "裝備要拖到有棋子的格子。" : ""; edDraw(); } }
  }
  let edKeysOn = false;
  function edKeysInit() {
    if (edKeysOn) return; edKeysOn = true;
    document.addEventListener("touchmove", (e) => { if (EDD.d?.on) e.preventDefault(); }, { passive: false });   // 拖曳中不要捲動頁面
    document.addEventListener("keydown", (ev) => {
      const v = $("#editorv"); if (!v || v.hidden || ev.defaultPrevented) return;
      const t = ev.target, tag = (t?.tagName || "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || t?.isContentEditable) return;
      const k = String(ev.key || "").toLowerCase();
      if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && (k === "z" || k === "y")) { ev.preventDefault(); edUndo(k === "y" || ev.shiftKey); return; }
      if ((k === "delete" || k === "backspace") && ED.sel) { ev.preventDefault(); edRemove(ED.sel); }
    });
  }
  // T 度表卡片的「用陣容編輯器開」：跟複製鈕同一種小按鈕，放在複製鈕左邊；開排第一的公式的主圖盤（跟 T 表複製的同一張）
  // 站主 2026-12-16：「每個陣容上面不用陣容編輯器的選項」→ T 度表卡片不再放這顆按鈕（陣容編輯器本身還在導覽列）
  function edTierBtn(c, card) {
    return null;
    if (!S19 || O.tmode) return null;
    const tf = topFormula(c), v = tf ? tf.v : c, lv = tf && boardOk(v, tf.lv) ? tf.lv : mainLevel(v);
    if (!lv) return null;
    const a = h("a", { class: "tc-ed", href: edHref(v.id, lv), "aria-label": `用陣容編輯器開「${c.name}」`, title: `用陣容編輯器開（${lv} 人口的盤）`, onclick: (ev) => ev.stopPropagation() });
    a.innerHTML = ED_SVG; card.classList.add("has-ed");
    card._edFit = () => edFit(card); requestAnimationFrame(card._edFit);
    return a;
  }
  // 不動 T 表原本的版面：放了這顆按鈕會讓陣容名換行（卡片變高）的卡片，就不放（複製鈕晚一點才出現、視窗改大小時再量一次）
  function edFit(card) {
    const a = card.querySelector(":scope > .tc-ed"), nm = card.querySelector(".tc-nm");
    if (!a || !nm || !card.isConnected) return;
    card.classList.remove("has-ed"); const h0 = nm.offsetHeight;
    card.classList.add("has-ed"); const fit = nm.offsetHeight <= h0;
    card.classList.toggle("has-ed", fit); a.hidden = !fit;
  }
  let edFitT = 0;
  const edFitAll = () => document.querySelectorAll(".tc > .tc-ed").forEach((a) => edFit(a.parentElement));
  addEventListener("resize", () => { clearTimeout(edFitT); edFitT = setTimeout(edFitAll, 150); });
  document.fonts?.ready?.then(() => setTimeout(edFitAll, 0));   // 字型載入後字寬會變，再量一次
  async function boot() {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 10000);
    try {
      const [d, m, rad] = await Promise.all([fetch(dataUrl("site-data.json"), { signal: ctl.signal }).then((r) => r.json()),
        fetch("icons/manifest.json", { signal: ctl.signal }).then((r) => (r.ok ? r.json() : { files: [] })).catch(() => ({ files: [] })),
        // 預覽站一個版本最多 512 個檔（已滿）：預覽站的光裝資料放在 wiki.json 的 radiants19pack
        S19 ? fetch(dataUrl("radiants.json"), { signal: ctl.signal }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
          .then((x) => x || (ON_LIVE ? null : fetch(dataUrl("wiki.json")).then((r) => (r.ok ? r.json() : null)).then((w) => w?.radiants19pack || null).catch(() => null))) : null]);
      D = d; ICONS = new Set(m.files || []);
      // 光裝排行（站主 2026-12-15）：放在 data/s19/radiants.json，跟 site-data 分開（重建 S19 資料不會蓋掉，預覽站、正式站同一份）
      if (rad?.ranking) { D.radiants19 = rad.ranking; for (const c of D.comps || []) { const x = rad.comps?.[c.id]; if (x) Object.assign(c, x); } }
      if (S19) borrowThinArtsRads();
      if (S19) mergeData19();
      // 19.1D 改動一覽（2026-12-09）：預覽站的 site-data 還是 12/2 版時先用這份；site-data 有 12/8 以後的就用 site-data 的
      if (!ON_LIVE && D.versionSummary?.patchChart && !(String(D.versionSummary.patchChart.postedAt || "") >= "2026-12-08")) D.versionSummary.patchChart = {"patch":"19.1D","live":"官方 12/8 公告的平衡調整","postedAt":"2026-12-08T22:00:00Z","summary":"12/8 平衡調整（趕在 12/11～13 Convergence 線下賽前）：斯米奇、逆命 4 張相同、汎、婕莉、蓋倫合成波被砍；李星、魔鬥凱薩、關、True Damage 阿卡莉、亞菲利歐這幾隻 5 費加強，犽凝、悟空、凱莎、伊羅旖也小加。羈絆：殺五社、離子火花 5 人加強，ILLBEATS 3 人多 1 分貝但 4 人混音從 +65% 降到 +50%，K/DA 3 星魔耗減少變少。","source":{"name":"Riot 官方 19.1 改版說明（MID-PATCH UPDATES 的 DECEMBER 8TH）","url":"https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-1/"},"btnSub":"19.1D（12/8）平衡調整＋之前每一版的改動","groups":[{"id":"champion","label":"棋子","items":[{"name":"伊羅旖","unit":"Illaoi","dir":"up","what":"每次施放給的聲望","from":"2","to":"3","more":[{"what":"晉升白金要的聲望","from":"185","to":"175"}]},{"name":"凱莎","unit":"KaiSa","dir":"up","what":"飛彈傷害（物攻，1／2／3 星）","from":"33/50/80","to":"35/53/85"},{"name":"蓋倫","unit":"Garen","dir":"down","what":"合成波護盾（本場受到治療＋護盾的 %）","from":"50%","to":"40%","more":[{"what":"合成波護盾持續時間","from":"6 秒","to":"4 秒"}]},{"name":"汎","unit":"Vayne","dir":"down","what":"傷害減免","from":"50%","to":"40%","note":"官方原文 Damage Reduction"},{"name":"悟空","unit":"Wukong","dir":"up","what":"回復生命（魔攻，1／2 星）","from":"375/450","to":"400/500"},{"name":"犽凝","unit":"Yone","dir":"up","what":"最後一斬傷害（1／2 星）","from":"200/300","to":"235/350","more":[{"what":"心鋼之聲本命：無視物防","from":"25%","to":"30%"}]},{"name":"阿卡莉（True Damage）","unit":"AkaliTrueDamage","dir":"up","what":"單體斬擊傷害（魔攻，1／2 星）","from":"520/780","to":"550/835","more":[{"what":"施放技能時的續戰力","from":"25%","to":"30%"}]},{"name":"亞菲利歐","unit":"Aphelios","dir":"up","what":"魔力（開場／上限）","from":"40/180","to":"50/180","more":[{"what":"每枚環型飛刃的普攻額外傷害（1／2 星）","from":"8/12","to":"9/14","dir":"up"}],"note":"開場魔力變多＝第一次施放更快"},{"name":"關","unit":"Gwen","dir":"up","what":"剪刀分攤傷害（魔攻，1／2 星）","from":"830/1300","to":"870/1375"},{"name":"李星","unit":"LeeSin","dir":"up","what":"生命","from":"1200","to":"1300","more":[{"what":"神龍猛擊（基礎）傷害（1／2 星）","from":"175/280","to":"200/320"},{"what":"星界重拳＝基礎傷害的幾 %","from":"250%","to":"225%","dir":"down"}],"note":"算過：星界重拳 437.5/700 → 450/720，還是變高"},{"name":"魔鬥凱薩","unit":"Mordekaiser","dir":"up","what":"生命","from":"1200","to":"1250","more":[{"what":"猛擊傷害（魔攻，1／2 星）","from":"300/480","to":"315/500"}]},{"name":"斯米奇","unit":"Smeech","dir":"down","what":"範圍傷害（物攻，1／2 星）","from":"315/475","to":"225/350","more":[{"what":"單體 4 下每下傷害（1／2 星）","from":"215/325","to":"200/300"}]},{"name":"逆命","unit":"TwistedFate","dir":"down","what":"抽到 4 張相同的獎勵","from":"2 隻 4 費","to":"1 隻 4 費＋1 隻 3 費","more":[{"what":"抽到 4 張相同給的金錢","from":"8","to":"6"}]},{"name":"婕莉","unit":"Zeri","dir":"down","what":"雷射無視物防","from":"40%","to":"35%"}]},{"id":"trait","label":"羈絆","items":[{"name":"ILLBEATS","trait":"ILLBEATS","dir":"adj","what":"分貝（2／3／4 人）","from":"10/15/18","to":"10/16/18","rowDir":"up","more":[{"what":"4 人混音加強","from":"65%","to":"50%","dir":"down"}],"note":"3 人多 1 分貝、4 人變弱。每分貝給多少看小百科 → 表格與機率 → ILLBEATS 混音器"},{"name":"離子火花","trait":"IonicSpark","dir":"up","what":"5 人個人化禮物的物攻／法強","from":"22%","to":"25%"},{"name":"K/DA","trait":"KDA","dir":"down","what":"3 星（POP/STARS）施放魔耗減少","from":"10%","to":"8%"},{"name":"殺五社","trait":"Pentakill","dir":"up","what":"物攻／法強（3／5／7 人）","from":"15/30/35%","to":"15/35/40%"}]},{"id":"augment","label":"增幅","items":[{"name":"救生員值勤中（雷尼克頓英雄增幅）","unit":"Renekton","dir":"down","what":"被動每秒加的物攻","from":"12%","to":"9%"},{"name":"心鋼之聲稜鏡巡演","dir":"up","what":"任務門檻：承受傷害","from":"150,000","to":"130,000","more":[{"what":"任務門檻：物理傷害","from":"175,000","to":"125,000"},{"what":"任務門檻：魔法傷害","from":"100,000","to":"75,000"}],"note":"雙人模式：承受傷害 300,000 → 185,000（變簡單）、魔法傷害 50,000 → 100,000（變難）"}]},{"id":"item","label":"裝備","items":[{"name":"金幣蒐集者（神器）","icon":"items/Artifact_GoldCollector.webp","dir":"down","what":"擊殺掉金機率","from":"33%","to":"25%"},{"name":"不世之才徽章","dir":"up","what":"每 1% 生命換的魔力","from":"10","to":"15"}]},{"id":"fix","label":"錯誤修正","items":[{"name":"錯誤修正","dir":"adj","what":"幽魂軍團索娜施放、海灘流行樂樂器讓碎甲重錘失效、歐拉夫殺五社屍鬼生成、巴德小精靈飛行中能被賣掉、雙人隊友能幫你解鎖亞菲利歐、聖光泰坦的決意給的生命、聖光史特拉克手套護盾衰減時間（4 → 6 秒）、魚骨頭鎖定目標、卡桑帝格子與嘲諷、瘋狂科學家同時給小跟大兩種加成，以上都修好了","from":"","to":""}]}],"history":[{"patch":"19.1C（12/7 錯誤修正）","live":"2026-12-07","summary":"這版只有修錯，沒有平衡調整。","groups":[{"id":"fix","label":"錯誤修正","items":[{"name":"錯誤修正","dir":"adj","what":"離子火花的獎勵會正確回溯計算；修正卡頓；修正戰鬥通行證購買的問題","from":"","to":""}]}],"source":{"name":"Riot 官方 19.1 改版說明（MID-PATCH UPDATES 的 DECEMBER 8TH）","url":"https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-1/"}},{"patch":"19.1B（12/2 平衡調整）","live":"2026-12-02","summary":"S19 正式上線那版跟 PBE 最後一天（11/30）的數字一樣，PBE 每天改的都在下面。開服隔天（12/2）官方先小調一次：犽凝、凱爾加強，瑟菈紛 3 星、阿璃、索娜小砍，合作給的獎勵變少；瑟雷西被動、洛克傷害這些 bug 也修了。","groups":[{"id":"champion","label":"棋子","items":[{"name":"瑟菈紛","unit":"Seraphine","dir":"down","what":"3 星技能傷害（魔攻）","from":"1240","to":"1160"},{"name":"阿璃","unit":"Ahri","dir":"down","what":"每道魅火傷害（1／2 星，魔攻）","from":"28/42","to":"27/40"},{"name":"凱爾","unit":"Kayle","dir":"up","what":"每把劍的額外傷害（1／2 星，魔攻）","from":"42/63","to":"45/68"},{"name":"犽凝","unit":"Yone","dir":"up","what":"打在主目標的比例","from":"50%","to":"60%","more":[{"what":"每一刀的傷害（1／2 星）","from":"40/60","to":"42/63"},{"what":"最後一斬的傷害（1／2 星）","from":"185/280","to":"200/300"}]},{"name":"索娜","unit":"Sona","dir":"down","what":"每 3 秒回的魔力（1／2 星）","from":"30","to":"22","more":[{"what":"技能要的魔力","from":"220","to":"240"}],"note":"官方原文寫 KDA Mana Regen Per 3；兩項都是讓索娜放技能變慢"}]},{"id":"trait","label":"羈絆","items":[{"name":"合作","dir":"down","what":"第 3～5 階段的合作獎勵變少；第 3、4 階段拿到 3 費棋子的機率變低","from":"","to":"","note":"官方沒寫數字"}]},{"id":"fix","label":"錯誤修正","items":[{"name":"英雄修正","dir":"adj","what":"瑟雷西被動會正確魅惑敵人；洛克、布蕾爾的技能不會再打無法被普攻指定的單位；洛克不用衝刺的時候傷害正確；汎強化普攻的特效不會殘留","from":"","to":""},{"name":"羈絆／增幅修正","dir":"adj","what":"先開搖滾樂再選「冥使威壓」增幅，煉獄偶像不用重放也會拿到加成；殺五社屍鬼被暈的時候不會卡卡的","from":"","to":""}]}],"source":{"name":"Riot 官方 19.1 改版說明（12/2 平衡調整在英文版最上面）","url":"https://teamfighttactics.leagueoflegends.com/en-us/news/game-updates/teamfight-tactics-patch-19-1/"}},{"patch":"19.1 PBE 第 7 天","live":"2026-11-30（美西）","summary":"感恩節回來、上線前最後一版：設計師說爵士樂反而讓後期只剩斯米奇／古典樂那幾條路，所以這次主砍爵士樂（每個羈絆給的生命、4 人增傷都降），斯米奇護盾、節奏傷害也砍；瑟雷西上次解得太容易，解鎖改回 275 秒、吸血砍。派克、洛克、加里歐、希格斯、弗拉迪米爾小砍，編舞者、炫技射手、K/DA 15 星也降；好運姐、奈德麗、銳空、索娜、亞菲利歐、凱爾、剎雅、約瑞科、雷歐娜、蓋倫、伊澤瑞爾、崔絲塔娜、尤娜拉一票小加強。設計師說到上線前不會再改，上線當天再看要不要緊急調整。","groups":[{"id":"champion","label":"棋子","items":[{"name":"尤娜拉","unit":"Yunara","dir":"up","what":"技能傷害（物攻縮放）","from":"13/20/30/50","to":"14/21/33/56"},{"name":"希格斯","unit":"Ziggs","dir":"down","what":"攻擊特效傷害（法強縮放）","from":"40/60/90/150","to":"37/56/84/143"},{"name":"伊澤瑞爾","unit":"Ezreal","dir":"up","what":"技能傷害（物攻縮放）","from":"190/285/440","to":"200/300/460"},{"name":"崔絲塔娜","unit":"Tristana","dir":"up","what":"技能傷害（物攻縮放）","from":"125/190/285","to":"135/205/310"},{"name":"巴德","unit":"Bard","dir":"adj","what":"技能傷害（法強縮放）","from":"265/400/650","to":"265/400/690","rowDir":"up","more":[{"what":"穿過敵人衰減後的最低傷害","from":"30%","to":"25%","dir":"down"}],"note":"原圖沒標方向：只有 3 星傷害加，小精靈穿過敵人後的保底傷害變低"},{"name":"加里歐","unit":"Galio","dir":"down","what":"護盾（法強縮放）","from":"325/400/550","to":"300/350/550"},{"name":"馬爾札哈","unit":"Malzahar","dir":"up","what":"主要技能傷害（法強縮放）","from":"260/390/625","to":"275/415/660"},{"name":"亞盧妮","unit":"Alune","dir":"up","what":"心鋼之聲強化：每枚投射物傷害（法強縮放）","from":"30/45","to":"35/52"},{"name":"蓋倫","unit":"Garen","dir":"up","what":"治療（法強縮放）","from":"350/400","to":"375/435"},{"name":"雷歐娜","unit":"Leona","dir":"up","what":"護盾（法強縮放）","from":"600/750","to":"625/775"},{"name":"洛克","unit":"Locke","dir":"down","what":"攻速","from":"0.9","to":"0.85"},{"name":"凱爾","unit":"Kayle","dir":"up","what":"攻擊特效傷害（法強縮放）","from":"40/60","to":"45/67"},{"name":"瑟雷西","unit":"Thresh","dir":"down","what":"汲取生命（法強縮放）","from":"80/100","to":"50/75","more":[{"what":"一開始的治療（法強縮放）","from":"300/400","to":"320/440","dir":"up"},{"what":"解鎖：讓敵人被古典樂著迷累計秒數","from":"250 秒","to":"275 秒","dir":"down"}],"note":"原圖整項標削弱；一開始的治療其實是加。設計師說上次解鎖改太簡單，瑟雷西本來就該比較難解"},{"name":"剎雅","unit":"Xayah","dir":"up","what":"每根羽毛傷害（物攻縮放）","from":"22/33","to":"23/35"},{"name":"約瑞科","unit":"Yorick","dir":"up","what":"治療（法強縮放）","from":"440/525","to":"475/565"},{"name":"亞菲利歐","unit":"Aphelios","dir":"up","what":"環型飛刃額外傷害（物攻縮放）","from":"7/10","to":"8/12"},{"name":"好運姐","unit":"MissFortune","dir":"up","what":"基礎物攻","from":"80","to":"85","more":[{"what":"基礎攻速","from":"0.8","to":"0.85"}]},{"name":"奈德麗","unit":"Nidalee","dir":"up","what":"豹形技能傷害（法強縮放）","from":"140/210","to":"150/225","more":[{"what":"人形治療（法強縮放）","from":"325/500","to":"350/525"}]},{"name":"派克","unit":"Pyke","dir":"down","what":"主要目標傷害（物攻縮放）","from":"320/515","to":"300/470","more":[{"what":"其他敵人（X 字形）傷害（物攻縮放）","from":"100/150","to":"90/135"}]},{"name":"銳空","unit":"Rakan","dir":"up","what":"技能傷害（法強縮放）","from":"115/190","to":"125/210","more":[{"what":"本尊銳空的擊飛時間","from":"0.5 秒","to":"0.75 秒"}]},{"name":"斯米奇","unit":"Smeech","dir":"down","what":"技能護盾（法強縮放）","from":"250/375","to":"200/300","more":[{"what":"每點節奏的額外傷害（物攻縮放）","from":"12/18","to":"10/15"},{"what":"給徽章（原文 Tailoring Threshold）的有效羈絆門檻","from":"3 個","to":"1 個","dir":"adj"}],"note":"原圖整項標削弱；給徽章那行原文沒說清楚，看不出是變好還是變差，先標調整"},{"name":"索娜","unit":"Sona","dir":"up","what":"技能傷害（法強縮放）","from":"1650/2600","to":"1750/2750","more":[{"what":"技能護盾（法強縮放）","from":"250/500","to":"300/650"}]},{"name":"弗拉迪米爾","unit":"Vladimir","dir":"down","what":"小技能傷害（法強縮放）","from":"120/180","to":"110/165"}]},{"id":"trait","label":"羈絆","items":[{"name":"編舞者","dir":"down","what":"傷害增幅（2／3／4／5 人）","from":"6/10/15/20%","to":"6/9/13/18%"},{"name":"ILLBEATS","dir":"up","what":"掉金機率（範圍，原圖沒寫是幾人）","from":"0～16%","to":"0～18%","more":[{"what":"戰鬥進場階段不能再調混音器，改成準備階段結束時自動分配分貝","from":"","to":"","dir":"adj"}]},{"name":"爵士樂","dir":"down","what":"每個啟動羈絆給的生命%（2／3／4 人）","from":"1.5/2.5/3%","to":"1/1.5/2%","more":[{"what":"4 人每個啟動羈絆給的傷害增幅","from":"2%","to":"1.75%"}],"note":"這次主砍爵士樂：設計師說它反而讓後期只剩斯米奇／古典樂那幾條路"},{"name":"K/DA","dir":"down","what":"15 星 FIRESTARTER：敵人受到的魔法傷害（最大生命%）","from":"10%","to":"8%"},{"name":"炫技射手","dir":"down","what":"彈射傷害（前一次的 %，2／3／4 人）","from":"22/33/33%","to":"22/30/30%"},{"name":"True Damage","dir":"up","what":"500 閃光兌換 A 選項：金錢＋聖光幸運道具寶箱","from":"45 金","to":"55 金","note":"原圖沒標方向；多 10 金"},{"name":"心鋼之聲（稜鏡任務）","dir":"up","what":"物理傷害需求","from":"200,000","to":"175,000","more":[{"what":"減免傷害需求","from":"160,000","to":"150,000"}],"note":"原圖沒標方向；門檻降低，比較好完成。減免傷害那行第 6 天就寫過一次一樣的數字"},{"name":"離子火花（稜鏡羈絆）","dir":"up","what":"稜鏡羈絆傷害","from":"500","to":"575","note":"原圖沒標方向"}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"豪賭一把（High Rolling）","dir":"down","what":"叛徒增幅：戰利品最多能掉的量調低","from":"","to":""},{"name":"相關人員管理（Stakeholder Management）","dir":"up","what":"掉金機率","from":"40%","to":"50%"},{"name":"相關人員管理+（Stakeholder Management+）","dir":"up","what":"掉金機率","from":"40%","to":"50%","more":[{"what":"需要的金錢","from":"20","to":"25","dir":"down"}]},{"name":"舞動炫步（Dancin' n' Prancin'）","unit":"Lillia","dir":"up","what":"莉莉亞英雄增幅：技能傷害（法強縮放）","from":"200/300/450","to":"215/325/500"},{"name":"救生員值勤中（Lifeguard on Duty）","unit":"Renekton","dir":"down","what":"雷尼克頓英雄增幅：技能傷害","from":"55/85/135","to":"50/75/130"},{"name":"Bulk Shipping I／II／III（大量出貨，暫譯）","dir":"up","what":"雙人模式：生命（I／II／III）","from":"100/200/500","to":"125/250/550","more":[{"what":"攻速（I／II／III）","from":"15/20/30%","to":"18/22/35%"}]},{"name":"Experienced Shopper（老練買家，暫譯）","dir":"up","what":"雙人模式：一開始給的金錢","from":"4","to":"6"},{"name":"Fast Cannon II（快速砲彈 II，暫譯）","dir":"up","what":"雙人模式：一開始給的金錢","from":"4","to":"7"},{"name":"Partners United II（同心協力 II，暫譯）","dir":"down","what":"雙人模式：每個羈絆給的雙抗","from":"2","to":"1.5"}]},{"id":"fix","label":"錯誤修正","items":[{"name":"英雄修正","dir":"adj","what":"提摩的病毒傷害正確算成持續傷害；葛雷夫少數情況衝刺後不會再卡住；部分 3 星 5 費（像菲艾、婕莉）技能更新，不會再打不出傷害或打出 0 傷害；在客場離開時賣棋子不會再弄壞塔莉雅的解鎖條件","from":"","to":""},{"name":"羈絆修正","dir":"adj","what":"超流行戰利品表給錯東西的 bug 修好；海灘流行樂在幽靈棋盤上不會再偶爾叫不出棋子","from":"","to":""},{"name":"增幅修正","dir":"adj","what":"凱能英雄增幅說明裡的追蹤數字會正確顯示造成的真實傷害；Bulk Shipping（大量出貨，暫譯）的生命和攻速會正確套用在雙人合作砲彈送來合成的棋子上","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2127534160592138660"}},{"patch":"19.1 PBE 第 6 天","live":"2026-11-25（美西）","summary":"感恩節前最後一次比較大的改版：設計師說婕莉跟古典樂還是壓過其他打法，7 費也要變得少見一點，所以婕莉、派克、True Damage 阿卡莉被砍，斯米奇解鎖要 9 個羈絆、索娜要 20 次鼓舞（傷害反而加）。一大票中低費小加強（莉莉亞、伊羅旖、巴德、星朵拉、亞菲利歐、珍娜…），布蕾爾、維爾戈、燼、安妮小砍；搖滾樂、離子火花加強，古風卷軸經驗砍，裝備精進之矛、好戰者鎧甲加強、皇冠守衛改成少治療多生命。設計師說下週還有一次修急事的更新，然後就準備上線。","groups":[{"id":"champion","label":"棋子","items":[{"name":"莉莉亞","unit":"Lillia","dir":"up","what":"治療（法強縮放）","from":"280/350/550/750","to":"305/375/575/775"},{"name":"安妮","unit":"Annie","dir":"down","what":"護盾（法強縮放）","from":"350/400/550/725","to":"325/375/525/700"},{"name":"伊羅旖","unit":"Illaoi","dir":"up","what":"治療（法強縮放）","from":"275/325/525/850","to":"300/350/550/900"},{"name":"古拉格斯","unit":"Gragas","dir":"down","what":"每名 3 星 K/DA 友軍的加成","from":"15%","to":"12%","more":[{"what":"每秒治療（法強縮放）","from":"56/61/68/77","to":"60/66/74/85","dir":"adj"}],"note":"治療要跟 K/DA 加成一起算（照 100 法強、基礎生命算，2% 最大生命那段也一起放大）：1、2 星古拉格斯身邊 3 星 K/DA 友軍 0～2 隻治療變多、3 隻以上變少；3 星 0～1 隻變多、2 隻以上變少；4 星生命沒公布，只算法強那段是 0～5 隻變多、6 隻以上變少。攻擊附帶的傷害只要有 1 隻 3 星 K/DA 就變少。原圖整項標削弱"},{"name":"路西恩","unit":"Lucian","dir":"up","what":"技能傷害（物攻縮放）","from":"85/130/200/340","to":"90/135/205/350"},{"name":"煞蜜拉","unit":"Samira","dir":"up","what":"技能傷害（物攻縮放）","from":"38/57/86/146","to":"31/47/70/119","rowDir":"down","more":[{"what":"修好她打出的傷害比預期低的 bug","from":"","to":"","dir":"up"}],"note":"原圖標加強：傷害偏低的 bug 修好了，數字同時往下調"},{"name":"瑟菈紛","unit":"Seraphine","dir":"down","what":"給的隨機英雄是高價值棋子的機率降低","from":"","to":""},{"name":"巴德","unit":"Bard","dir":"up","what":"技能傷害（法強縮放）","from":"245/365/590","to":"265/400/650"},{"name":"布蕾爾","unit":"Briar","dir":"down","what":"治療（法強縮放）","from":"100/150/200","to":"80/120/160","more":[{"what":"雙抗","from":"50","to":"45"}]},{"name":"達瑞文","unit":"Draven","dir":"up","what":"技能持續傷害（物攻縮放）","from":"115/175/275","to":"125/190/300"},{"name":"姍娜","unit":"Senna","dir":"up","what":"3 星技能傷害（物攻縮放）","from":"175/265/420","to":"175/265/450"},{"name":"星朵拉","unit":"Syndra","dir":"up","what":"主要目標傷害（法強縮放）","from":"330/495/790","to":"350/525/850"},{"name":"維爾戈","unit":"Viego","dir":"down","what":"技能基礎傷害（物攻縮放）","from":"28/42/67","to":"26/40/63"},{"name":"蓋倫","unit":"Garen","dir":"up","what":"治療（法強縮放）","from":"300/350","to":"350/400"},{"name":"燼","unit":"Jhin","dir":"down","what":"小提琴傷害（物攻縮放）","from":"27/41","to":"25/38"},{"name":"洛克","unit":"Locke","dir":"up","what":"攻擊特效傷害（法強縮放）","from":"45/68","to":"50/75"},{"name":"梅爾","unit":"Mel","dir":"up","what":"攻速","from":"0.75","to":"0.8","more":[{"what":"打在主要目標上的飛彈比例","from":"60%","to":"70%"}]},{"name":"犽凝","unit":"Yone","dir":"up","what":"攻擊特效傷害（法強或物攻縮放）","from":"55/82","to":"58/87","more":[{"what":"技能傷害（法強或物攻縮放）","from":"38/57","to":"40/60"}]},{"name":"阿卡莉（True Damage）","unit":"AkaliTrueDamage","dir":"down","what":"範圍傷害（法強縮放）","from":"620/930","to":"560/875"},{"name":"亞菲利歐","unit":"Aphelios","dir":"up","what":"技能傷害（物攻縮放）","from":"280/420","to":"315/475"},{"name":"巴龍納什","unit":"BaronNashor","dir":"up","what":"樂手每次攻擊的傷害（物攻縮放）","from":"33/50","to":"35/55","more":[{"what":"巴龍樂器（Baron Instruments）稍微變少見","from":"","to":"","dir":"down"}],"note":"原圖整項標加強；解鎖要收集巴龍樂團，樂器變少見＝比較難解（設計師說 7 費要變得少見一點）"},{"name":"珍娜","unit":"Janna","dir":"up","what":"龍捲風傷害（法強縮放）","from":"1800/2700","to":"1950/3000"},{"name":"奈德麗","unit":"Nidalee","dir":"up","what":"豹形技能傷害（法強縮放）","from":"125/185","to":"140/210"},{"name":"派克","unit":"Pyke","dir":"down","what":"攻速","from":"0.9","to":"0.85"},{"name":"斯米奇","unit":"Smeech","dir":"down","what":"解鎖：要啟動的羈絆數","from":"8","to":"9"},{"name":"索娜","unit":"Sona","dir":"up","what":"解鎖：合作英雄要累計受到的鼓舞次數","from":"15","to":"20","rowDir":"down","more":[{"what":"技能傷害（法強縮放）","from":"1500/2400","to":"1650/2600"},{"what":"技能護盾（法強縮放）","from":"250/450","to":"250/500"}],"note":"原圖整項標加強，但解鎖門檻變高（比較難解）"},{"name":"逆命","unit":"TwistedFate","dir":"up","what":"技能傷害（法強縮放）","from":"100/150","to":"110/165"},{"name":"弗拉迪米爾","unit":"Vladimir","dir":"adj","what":"推薦裝備","from":"黑魔禁書","to":"正義手套","note":"原圖沒標方向，只是換推薦裝"},{"name":"婕莉","unit":"Zeri","dir":"down","what":"雷射傷害（物攻縮放）","from":"135/200","to":"125/190"}]},{"id":"trait","label":"羈絆","items":[{"name":"海灘流行樂","dir":"up","what":"5 人攻速","from":"40%","to":"45%","rowDir":"up","more":[{"what":"7 人戰鬥 10 秒後回復的魔力","from":"40","to":"30","dir":"adj"}],"note":"原圖沒標方向。算過（基礎攻速、沒帶裝備，模擬 15～30 秒的戰鬥）：攻速 +5% 大約每 15～25 秒多打 1 下普攻，多回的 10 魔力剛好補回 7 人少給的 10 魔力；葛雷夫、星朵拉魔力上限只有 30，第 10 秒那次本來就會滿出來，40→30 幾乎沒差。8 隻海灘流行樂棋子施放次數都沒有變少、普攻多 1 下 → 5 人、7 人都算小加強"},{"name":"K/DA","dir":"down","what":"13 星暈眩時間","from":"1 秒","to":"0.8 秒"},{"name":"離子火花","dir":"up","what":"每封信（禮物）給的攻速（3 人起）","from":"7%","to":"8%"},{"name":"古風","dir":"down","what":"野獸卷軸（4 人）：10 級時每贏一場的經驗","from":"250","to":"200","more":[{"what":"野獸卷軸（4 人）：每贏一場的經驗","from":"6","to":"4"}]},{"name":"搖滾樂","dir":"up","what":"煉獄偶像魔力（只有 5／7 人）","from":"30/90","to":"30/80","more":[{"what":"重擊傷害（5／7 人，物攻縮放）","from":"90/135","to":"110/175"},{"what":"被動治療（5／7 人，法強縮放）","from":"75/100","to":"85/120"}]},{"name":"True Damage","dir":"adj","what":"雙人模式：5 人的治療改成 0、經驗改成 3","from":"","to":"","note":"原圖沒寫原本是多少"},{"name":"心鋼之聲（稜鏡任務）","dir":"up","what":"物理傷害需求","from":"220,000","to":"200,000","more":[{"what":"魔法傷害需求","from":"110,000","to":"100,000"},{"what":"減免傷害需求","from":"160,000","to":"150,000"}],"note":"原圖沒標方向；門檻全部降低，比較好完成"},{"name":"離子火花（稜鏡羈絆）","dir":"down","what":"稜鏡羈絆的波浪傷害降低","from":"","to":"","note":"原圖沒標方向也沒寫數字"},{"name":"殺五社（稜鏡任務）","dir":"up","what":"光之使者（Lightbringer）擊殺數需求","from":"65","to":"55","note":"原圖沒標方向；門檻降低，比較好完成"},{"name":"True Damage（稜鏡任務）","dir":"adj","what":"戰鬥結果判錯之後，會保留有效的重疊進度（最多 1 次）","from":"","to":""}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"新開放的增幅","dir":"adj","what":"大禮包（Big Grab Bag）、珠光蓮花I（Jeweled Lotus I）、珠光蓮花II（Jeweled Lotus II）開放；潘朵拉的道具 II（Pandora's Items II）在 2-1 開放，潘朵拉的道具II++（Pandora's Items II++）在 4-2 開放","from":"","to":""},{"name":"作弊密碼（Cheat Code）","dir":"up","what":"所有等級：第 2、3、4 階段的金錢數值調低（原文 Lowered gold value）","from":"","to":"","rowDir":"adj","more":[{"what":"按錯之後會保留有效的重疊進度","from":"","to":"","dir":"up"}],"note":"原圖標加強；原文沒說調低的是門檻還是給的錢"},{"name":"電光反擊II（Electrocharge II）","dir":"down","what":"造成的傷害（隨階段）","from":"65～120","to":"55～110","more":[{"what":"修好每個階段傷害算錯的 bug","from":"","to":"","dir":"adj"}]},{"name":"永遠熾亮燃燒（Forever Burning Brighter）","dir":"down","what":"每個屬性門檻要的禮物數","from":"30","to":"50"},{"name":"豪賭一把（High Rolling）","dir":"up","what":"擊殺掉戰利品的平均機率提高","from":"","to":""},{"name":"無限守護（Infinity Protection）","dir":"up","what":"給的金錢","from":"3","to":"5","more":[{"what":"護盾","from":"12%","to":"15%"}]},{"name":"稀有收藏（Rare Collection）","dir":"down","what":"場上每隻已解鎖棋子給的額外生命","from":"50","to":"40"},{"name":"猛禽走獸（Running Wild）","dir":"down","what":"額外生命","from":"100","to":"30"},{"name":"無盡旅程（The Immortal Journey）","dir":"up","what":"給的金錢","from":"6","to":"10"},{"name":"特性階梯（Trait Ladder）","dir":"down","what":"9、13 個羈絆的兌現獎勵調低","from":"","to":""},{"name":"出土寶藏（Unearthed Treasure）","dir":"up","what":"戰利品掉落機率提高","from":"","to":""},{"name":"攜手同行（We Stick Together）","dir":"up","what":"不會再給主唱、重裝戰士、保鑣","from":"","to":""}]},{"id":"item","label":"裝備","items":[{"name":"精進之矛","icon":"items/SpearOfShojin.webp","dir":"up","what":"物攻／法強","from":"15%","to":"18%","more":[{"what":"聖光版物攻／法強","from":"30%","to":"35%"}]},{"name":"皇冠守衛","icon":"items/Crownguard.webp","dir":"adj","what":"額外治療／護盾效果","from":"25%","to":"20%","more":[{"what":"固定生命","from":"100","to":"150","dir":"up"}],"note":"原圖整項標削弱。算過：固定生命多 50；治療／護盾效果少 5%，要一場受到的治療＋護盾超過 1,000 才會虧（1,000 的 5%＝50）。前排一場吃不到 1,000 治療護盾＝加強，靠大量治療護盾撐的前排＝削弱","rowDir":"down"},{"name":"好戰者鎧甲","icon":"items/WarmogsArmor.webp","dir":"up","what":"基礎生命","from":"500","to":"550","more":[{"what":"聖光版基礎生命","from":"1200","to":"1300"}]}]},{"id":"fix","label":"錯誤修正和遭遇","items":[{"name":"超級巨星（遭遇）","dir":"adj","what":"送棋子的計時","from":"2 場戰鬥","to":"2 場玩家戰鬥"},{"name":"英雄修正","dir":"adj","what":"葛雷夫、魔鬥凱薩、納瑟斯有自己的陣容規劃代碼；煞蜜拉不會再打出比預期低的傷害；洛克的釘子印記不會永遠留著（這次真的修好）；塔里克護盾會正常消失；卡桑帝衝刺後護盾會跟著他；凱莎炫技射手飛彈、達瑞文炫技射手／技能彈道、伊澤瑞爾安可特效、燼彈道、睿娜妲光束焦油位置修正；賈克斯畫面上不會多出他沒有的護盾","from":"","to":""},{"name":"羈絆修正","dir":"adj","what":"True Damage 稜鏡羈絆（A 面）場地特效不會一直循環；古風終曲不會再輸給 True Damage 稜鏡羈絆（A 面）","from":"","to":""},{"name":"增幅修正","dir":"adj","what":"黃金蛋（Golden Egg）贏 PVE 回合會正確給 +2 進度","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2125635969575702556"}},{"patch":"19.1 PBE 第 5 天","live":"2026-11-24（美西）","summary":"週二小改，讓週末那波大改先沉澱：伊澤瑞爾、睿娜妲、馬爾札哈、葛雷夫、瑟雷西都被砍一點（瑟雷西解鎖反而變好解）。超流行熱度門檻整排調低，打不到的 5500／6200 兩段拿掉，最後一段大獎變好拿；增幅只有管理進度變好兌現，電音高潮、永遠熾亮燃燒、我們心心相印、靈魂救贖小砍。設計師說美西週三還有一次中型改版，會一路放過感恩節。","groups":[{"id":"champion","label":"棋子","items":[{"name":"伊澤瑞爾","unit":"Ezreal","dir":"down","what":"技能傷害（物攻縮放，1～3 星）","from":"210/315/475","to":"190/285/440","note":"原圖只列 1～3 星"},{"name":"睿娜妲．格萊斯克","unit":"RenataGlasc","dir":"down","what":"強化魅惑時間","from":"9 秒","to":"6 秒"},{"name":"馬爾札哈","unit":"Malzahar","dir":"down","what":"魔力","from":"0/50","to":"0/55"},{"name":"葛雷夫","unit":"Graves","dir":"down","what":"每發子彈的攻擊特效效果","from":"80%","to":"60%"},{"name":"瑟雷西","unit":"Thresh","dir":"down","what":"治療（法強縮放）","from":"350/450","to":"300/400","more":[{"what":"解鎖：古典樂累計著迷秒數","from":"275 秒","to":"250 秒","dir":"up"}],"note":"原圖整項標削弱，但解鎖秒數變少其實是變好解"}]},{"id":"trait","label":"羈絆","items":[{"name":"超流行（熱度門檻）","dir":"up","what":"熱度門檻","from":"2500","to":"2400","more":[{"what":"熱度門檻","from":"2900","to":"2650"},{"what":"熱度門檻","from":"3350","to":"2900"},{"what":"熱度門檻","from":"4100","to":"3300"},{"what":"熱度門檻（最後一段）","from":"4800","to":"3750"}],"note":"原圖沒標方向；門檻全部降低，比較好拿"},{"name":"超流行（最後大獎）","dir":"up","what":"最後一段（現在 3750 熱度）的獎勵，換成之前 6200 熱度那個獎勵","from":"","to":""},{"name":"超流行（熱度獎勵）","dir":"adj","what":"拿掉 5500、6200 熱度兩段獎勵","from":"","to":"","note":"設計師說這兩段正常打法數學上拿不到；99% 的超流行場次不受影響，兌現太常見會很快改回來"}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"額外禮物（Bonus Gifts）","dir":"adj","what":"觸發機率","from":"25%","to":"35%","more":[{"what":"非 PVE 回合的晶球比較不容易掉額外晶球","from":"","to":""}],"note":"原圖沒標方向：機率變高，但非 PVE 晶球掉得比較少（19.2 會寫進說明）"},{"name":"電音高潮（The Drop）","dir":"down","what":"回復生命","from":"15%","to":"12%"},{"name":"電音高潮II（The Drop II）","dir":"down","what":"回復生命","from":"20%","to":"16%"},{"name":"永遠熾亮燃燒（Forever Burning Brighter）","dir":"down","what":"初始物攻／法強","from":"8%","to":"5%"},{"name":"管理進度（Management Track）","dir":"up","what":"兌現門檻（3-2 版）","from":"40 金","to":"35 金"},{"name":"管理進度+（Management Track+）","dir":"up","what":"兌現門檻（4-2 版）","from":"30 金","to":"20 金"},{"name":"我們心心相印（Our Hearts Aligned）","dir":"down","what":"每次護盾要消耗的魔力","from":"600","to":"650"},{"name":"靈魂救贖（Spirit of Redemption）","dir":"down","what":"治療（已損失生命）","from":"9%","to":"8%"}]},{"id":"fix","label":"錯誤修正、音樂和特效","items":[{"name":"超流行","dir":"adj","what":"600 熱度的獎勵原本誤給小小複製裝置，改成正確的初級英雄複製裝置","from":"","to":""},{"name":"1-2 準備時間","dir":"adj","what":"1-2 計畫階段抵達時間","from":"1.5 秒","to":"0.05 秒"},{"name":"4/4拍（4/4 Time）","dir":"adj","what":"給 4 費英雄的回合","from":"4-1","to":"3-7","note":"原本就該在 3-7 給，這次修正"},{"name":"增幅與羈絆修正","dir":"adj","what":"小分隊在場上已有卡桑帝或心鋼索娜時啟動，會正確拿到心鋼之聲 125% 加成；最強規則（Strongest Rules，暫譯）少數情況更準；部分迷人節奏（Beat Drop）事件兌現正常；部分 True Damage 兌現少給的獎勵補上；魂力覺醒（Soul Awakening）不會疊得比預期快；戰鬥中合成心鋼之聲徽章會正確算進心鋼之聲稜鏡任務；英雄複製裝置用在一對棋子、備戰席滿的時候會正確升星；河蟹派對的河蟹最大生命跟其他 PVE 回合一致","from":"","to":""},{"name":"英雄修正","dir":"adj","what":"科加斯重複的 11 級終曲後不會長那麼大（手機上比較晚超出畫面），玩家陣亡後也不會偶爾還留在場上；關開戰時不會偶爾直接衝到敵方後排；維爾戈、伊羅旖升星時不會偶爾掉層數；伊羅旖的 Blinged Out 狀態在幽靈軍隊上會正確顯示；逆命少數情況把五條喊成四條（只是介面）；達瑞文普攻斧頭會正常翻轉（視覺）","from":"","to":""},{"name":"特效修正","dir":"adj","what":"巴德小精靈的帽子從黑色改成金色（避免引起密集恐懼）；伊澤瑞爾特效多項修正；3 星蒙多醫生處決補上特效；True Damage 稜鏡羈絆（A 面）補上特效；洛克的印記在死亡時會正確消失；奇異二重唱（Strange Duet）特效不會消失；3 星好運姐動畫骨架修好","from":"","to":""},{"name":"音樂","dir":"adj","what":"第二幕音樂改在 4-2 選增幅時就開始（原本是前四畫面），可以聽比較久；搖滾樂第一幕旋律和和弦重做；基礎音樂不同步修好；墨西哥街頭樂（Mariachi）低音層跟其他曲風融合得更好；準備與戰鬥之間的轉場縮短、更順","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2125291417765572776"}},{"patch":"19.1 PBE 第 4 天","live":"2026-11-23（美西）","summary":"週一大改版來了：4 費一口氣加強一大票（汎、凱爾、洛克、犽凝、悠咪、歐羅拉、剎雅…），只有悟空被砍；5 費提摩、婕莉、True Damage 阿卡莉被砍，好運姐、塔莉雅、弗拉迪米爾加強，汎和魔鬥凱薩的解鎖也變好解。羈絆砍超流行、K/DA、叛徒、殺戮者、爵士樂，裝備和增幅第一次大調，數星星、強力投入先關掉。設計師說美西週三還有一次中型平衡，下週初再做最後一次就正式上線。","groups":[{"id":"champion","label":"棋子","items":[{"name":"卡特蓮娜","unit":"Katarina","dir":"up","what":"3、4 星單體技能傷害","from":"240/360/575/975","to":"240/360/610/1040","more":[{"what":"魅惑時間","from":"5","to":"8 秒"}]},{"name":"慨影","unit":"Kayn","dir":"down","what":"技能傷害","from":"115/175/270/460","to":"105/160/240/410"},{"name":"柯布柯","unit":"Kobuko","dir":"down","what":"額外生命","from":"85% 熱度","to":"75% 熱度"},{"name":"法洛士","unit":"Varus","dir":"up","what":"3、4 星技能傷害","from":"245/370/550/935","to":"245/370/590/1000"},{"name":"柔依","unit":"Zoe","dir":"up","what":"技能傷害（小加強，3 星加比較多）","from":"450/675/1100/1900","to":"470/705/1200/2000","note":"第 3 天原圖寫 4 星改成 1800，這次的舊數值寫 1900"},{"name":"伊羅旖","unit":"Illaoi","dir":"up","what":"3、4 星治療","from":"275/325/475/825","to":"275/325/525/850","more":[{"what":"名聲門檻","from":"200","to":"185"}]},{"name":"卡爾瑟斯","unit":"Karthus","dir":"up","what":"3、4 星技能傷害","from":"440/660/930/1580","to":"440/660/1000/1700"},{"name":"路西恩","unit":"Lucian","dir":"up","what":"技能傷害","from":"80/120/180/305","to":"85/130/200/340"},{"name":"納瑟斯","unit":"Nasus","dir":"down","what":"自身治療","from":"100/150/250/360","to":"100/130/225/335","more":[{"what":"隊友治療","from":"25/35/60/85","to":"20/30/50/75"}]},{"name":"姬亞娜","unit":"Qiyana","dir":"up","what":"技能傷害","from":"195/290/440/745","to":"210/315/475/810"},{"name":"煞蜜拉","unit":"Samira","dir":"up","what":"2 星技能傷害","from":"38/42/86/146","to":"38/57/86/146","note":"原圖舊數值 2 星寫 42，看起來像筆誤，只有 2 星有變","more":[{"what":"魅惑時間","from":"3","to":"7 秒"}]},{"name":"瑟菈紛","unit":"Seraphine","dir":"down","what":"閃耀新星（Rising Star）的額外音符（原文 extra notes）","from":"8","to":"6","note":"原圖沒標箭頭，但標題寫 Nerf"},{"name":"巴德","unit":"Bard","dir":"up","what":"技能傷害","from":"210/315/505","to":"245/365/590"},{"name":"加里歐","unit":"Galio","dir":"up","what":"3 星護盾","from":"325/400/500","to":"325/400/550"},{"name":"姍娜","unit":"Senna","dir":"up","what":"技能傷害","from":"160/240/385","to":"175/265/420"},{"name":"亞歷斯塔","unit":"Alistar","dir":"up","what":"鄉村音樂的生命門檻","from":"500","to":"450"},{"name":"歐羅拉","unit":"Aurora","dir":"up","what":"主要傷害","from":"300/450","to":"320/480","more":[{"what":"次要傷害","from":"90/135/1500","to":"95/145/1500"}]},{"name":"葛雷夫","unit":"Graves","dir":"up","what":"技能傷害","from":"40/60/325","to":"42/63/325"},{"name":"凱爾","unit":"Kayle","dir":"up","what":"劍的傷害","from":"37/55/400","to":"42/63/480"},{"name":"洛克","unit":"Locke","dir":"up","what":"魔力","from":"0/30","to":"0/25","note":"設計師標加強，但 1、2 星傷害往下，只有 3 星往上（魔力有降）","more":[{"what":"技能傷害","from":"135/205/2000","to":"125/185/2500","dir":"adj"}]},{"name":"梅爾","unit":"Mel","dir":"up","what":"技能傷害","from":"18/28/200","to":"19/29/200"},{"name":"汎","unit":"Vayne","dir":"up","what":"解鎖條件改成「場上搖滾樂或炫技射手總共 5 種不同星級＋7 級」（原本是搖滾樂上場 3 回合＋7 級）；技能傷害","from":"165/250/2000","to":"175/265/2400"},{"name":"悟空","unit":"Wukong","dir":"down","what":"治療","from":"400/500","to":"375/450","more":[{"what":"3 星技能傷害","from":"3000","to":"2500"}]},{"name":"剎雅","unit":"Xayah","dir":"up","what":"基礎攻速","from":"0.75","to":"0.8"},{"name":"犽凝","unit":"Yone","dir":"up","what":"每刀傷害","from":"35/55/400","to":"38/57/350","note":"3 星每刀傷害 400→350 是往下","more":[{"what":"最後一刀","from":"175/265","to":"185/280"}],"rowDir":"adj"},{"name":"悠咪","unit":"Yuumi","dir":"up","what":"飛盤傷害","from":"185/280/1400","to":"195/295/1500"},{"name":"阿卡莉（True Damage）","unit":"AkaliTrueDamage","dir":"down","what":"解鎖要的閃光","from":"350","to":"320","note":"解鎖門檻其實變低（比較好解），削弱的是傷害","more":[{"what":"單體打擊傷害","from":"550/825","to":"520/780"}],"rowDir":"up"},{"name":"蒙多醫生","unit":"DrMundo","dir":"up","what":"Pumped Up 額外生命","from":"20%","to":"25%"},{"name":"好運姐","unit":"MissFortune","dir":"up","what":"技能傷害","from":"140/210","to":"150/225"},{"name":"魔鬥凱薩","unit":"Mordekaiser","dir":"up","what":"解鎖條件：星級總數","from":"10","to":"9","note":"原圖沒標箭頭；設計師說汎、魔鬥凱薩的解鎖改成第 4 階段比較好達成"},{"name":"銳兒","unit":"Rell","dir":"up","what":"R&B 治療（梅爾傷害的 %）","from":"20%","to":"25%","more":[{"what":"被動治療時間","from":"2","to":"1.5 秒"},{"what":"騎乘時減少的魔力","from":"40","to":"45"}]},{"name":"塔莉雅","unit":"Taliyah","dir":"up","what":"波浪的最大生命 % 傷害","from":"2/3%","to":"3/4%"},{"name":"提摩","unit":"Teemo","dir":"down","what":"技能傷害","from":"530/800","to":"460/725","more":[{"what":"病毒傷害","from":"90/135","to":"85/130"}]},{"name":"弗拉迪米爾","unit":"Vladimir","dir":"up","what":"吊燈傷害","from":"380/600","to":"400/640"},{"name":"婕莉","unit":"Zeri","dir":"down","what":"雷射傷害（第 3 天的加強收回去還多砍）","from":"145/215","to":"135/200"},{"name":"巴龍納什","unit":"BaronNashor","dir":"up","what":"每次召喚的傷害（第 3 天的削弱收回）","from":"30/48","to":"33/50"},{"name":"斯米奇","unit":"Smeech","dir":"down","what":"技能基礎傷害","from":"240/360","to":"215/325"},{"name":"亞盧妮","unit":"Alune","dir":"up","what":"3 星範圍技能傷害","from":"2500","to":"2750","note":"原圖這段沒標箭頭，方向照數字判斷"},{"name":"蓋倫","unit":"Garen","dir":"down","what":"3 星技能傷害","from":"3000","to":"2800","note":"原圖這段沒標箭頭，方向照數字判斷","more":[{"what":"3 星削弱","from":"15%","to":"10%"},{"what":"削弱時間","from":"6 秒","to":"4 秒"}]},{"name":"吉茵珂絲","unit":"Jinx","dir":"up","what":"3 星技能傷害","from":"300","to":"350","note":"原圖這段沒標箭頭，方向照數字判斷"},{"name":"雷歐娜","unit":"Leona","dir":"down","what":"3 星技能傷害","from":"2000","to":"1500","note":"原圖這段沒標箭頭，方向照數字判斷"},{"name":"瑟雷西","unit":"Thresh","dir":"down","what":"3 星技能吸取生命","from":"1200","to":"1000","note":"原圖這段沒標箭頭，方向照數字判斷"},{"name":"犽宿","unit":"Yasuo","dir":"up","what":"3 星小斬擊傷害","from":"1500","to":"2000","note":"原圖這段沒標箭頭，方向照數字判斷"},{"name":"奈德麗","unit":"Nidalee","dir":"up","what":"3 星技能傷害","from":"1500","to":"2000","note":"原圖這段沒標箭頭，方向照數字判斷","more":[{"what":"每次彈跳成長","from":"40%","to":"75%"}]},{"name":"努努和威朗普","unit":"NunuWillump","dir":"up","what":"3 星技能傷害","from":"1000","to":"2000","note":"原圖這段沒標箭頭，方向照數字判斷"}]},{"id":"trait","label":"羈絆","items":[{"name":"合作","dir":"up","what":"每層物攻／法強（3／5 人）","from":"8/20%","to":"12/22%"},{"name":"超流行","dir":"down","what":"200 熱度獎勵","from":"1 個初級英雄複製裝置","to":"1 個小小複製裝置＋1 金"},{"name":"離子火花","dir":"down","what":"7 人固定生命","from":"450","to":"400"},{"name":"爵士樂","dir":"down","what":"4 人最大生命加成","from":"3.5%","to":"3%"},{"name":"K/DA","dir":"down","what":"15 星的最大生命 % 傷害","from":"12%","to":"10%"},{"name":"叛徒","dir":"down","what":"暴擊傷害（2／3／4／5 人）","from":"12/18/22/25%","to":"12/16/20/22%"},{"name":"搖滾樂","dir":"up","what":"偶像技能傷害（5／7 人）","from":"450/600","to":"450/650"},{"name":"殺戮者","dir":"down","what":"攻速（2／4／6 人）","from":"20/40/65%","to":"20/35/55%"},{"name":"迅捷先鋒","dir":"up","what":"每層攻速（2／3／4／5 人）","from":"5/7/13/20%","to":"5/8/15/22%"},{"name":"True Damage","dir":"up","what":"兌現 10（努努）改給昇華護符，不再是視界專注","from":"","to":"","note":"這部分 11/21（美西）晚上修 8 人房間時已經先上 PBE","more":[{"what":"B 面贏了掉的閃光","from":"50%","to":"20%","dir":"down"},{"what":"B 面每輸一場拿的閃光（＋每連敗加成）","from":"14＋每連敗 6","to":"20＋每連敗 4","dir":"adj"}]}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"新開放的增幅","dir":"adj","what":"無限守護（Infinity Protection）、爵士樂之環（Jazz Circlet）、黃金巨龍（Golden Dragon）開始會出現","from":"","to":""},{"name":"進階貸款（Advanced Loan）","dir":"up","what":"給的金錢","from":"22","to":"24"},{"name":"斧勢漸強（Axe Crescendo）","unit":"Olaf","dir":"up","what":"基礎暴擊","from":"0%","to":"25%","more":[{"what":"基礎攻速","from":"0.7","to":"0.75"},{"what":"技能傷害","from":"140/210/335/535","to":"155/235/375/640"}]},{"name":"盲盒（Blind Box I++）","dir":"down","what":"損失的金錢","from":"11","to":"14"},{"name":"作弊密碼（Cheat Code）","dir":"up","what":"所有等級：第 2、3、4 階段給的金錢提高","from":"","to":""},{"name":"數星星（Counting Stars）","dir":"adj","what":"先關掉，這次 PBE 拿不到","from":"","to":""},{"name":"舞動炫步（Dancin' n' Prancin'）","unit":"Lillia","dir":"down","what":"技能傷害","from":"200/300/480/815","to":"200/300/450/765"},{"name":"冥使威壓（Deathbringer）","dir":"down","what":"給的棋子","from":"法洛士、卡蜜兒、斯溫","to":"法洛士、卡蜜兒、歐拉夫"},{"name":"全心享受（Dig On This）","dir":"up","what":"爵士樂額外加成","from":"120%","to":"150%","note":"第 3 天原圖寫 150%→100%，這次舊數值寫 120%，中間可能另外調過"},{"name":"雙胞胎（Double Trouble）","dir":"up","what":"全能力值","from":"25%","to":"30%"},{"name":"靈活變通（Flexible）","dir":"down","what":"給的生命","from":"30","to":"18"},{"name":"死得有價值（Good for Something）","dir":"up","what":"觸發機率","from":"40%","to":"45%"},{"name":"強力投入（Hard Commit）","dir":"adj","what":"先關掉，這次 PBE 拿不到","from":"","to":""},{"name":"他是閃電使者（He's Electric）","unit":"Kennen","dir":"up","what":"基礎暴擊","from":"0%","to":"25%","more":[{"what":"增幅道具上也看得到成長","from":"","to":""},{"what":"閃電傷害","from":"85/130/190/325","to":"90/135/215/370"}]},{"name":"K/DA稜鏡巡演+（K/DA Prismatic Tour+）","dir":"down","what":"初級英雄複製裝置","from":"2","to":"1","more":[{"what":"小小複製裝置","from":"2","to":"1"}]},{"name":"救生員值勤中（Lifeguard on Duty）","unit":"Renekton","dir":"adj","what":"推薦裝更新","from":"","to":""},{"name":"殺五社稜鏡巡演+（Pentakill Prismatic Tour+）","dir":"down","what":"給的歐拉夫","from":"2 星","to":"1 星"},{"name":"關鍵句（Punch Line）","unit":"Sett","dir":"up","what":"主要技能傷害","from":"290/435/695/1180","to":"305/460/735/1250"},{"name":"猛禽走獸（Running Wild）","dir":"down","what":"給的生命","from":"250","to":"100"},{"name":"獻祭假人（Sacrificial Dummy）","dir":"up","what":"假人續戰力","from":"50%","to":"60%"},{"name":"小分隊（Small Squad）","dir":"up","what":"能力值加成","from":"100%","to":"125%"},{"name":"能力值堆起來（Stats on Stats I）","dir":"down","what":"給的消耗品數量","from":"3","to":"2"},{"name":"能力值堆起來II（Stats on Stats II）","dir":"down","what":"給的消耗品數量","from":"4","to":"3"},{"name":"電音高潮（The Drop）","dir":"down","what":"回復生命","from":"18%","to":"15%"},{"name":"電音高潮II（The Drop II）","dir":"down","what":"回復生命","from":"24%","to":"20%"},{"name":"無盡旅程（The Immortal Journey）","dir":"up","what":"給的金錢","from":"3","to":"6"},{"name":"泰貝爾！我看不到舞台（Tibbers! I Can't See the Stage）","unit":"Annie","dir":"up","what":"技能傷害","from":"155/235/375/640","to":"170/255/410/700","more":[{"what":"次要傷害","from":"50/75/125/215","to":"55/83/135/230"}]},{"name":"特性參天 I／II／III（Verticality）","dir":"down","what":"物攻／法強（I／II／III）","from":"1.5%／2.5%／4%","to":"1%／2%／3.5%","more":[{"what":"III 的雙抗","from":"3.5%","to":"3%"}]},{"name":"虛空之門（Zz'Rot Portal）","dir":"up","what":"虛空生物生命","from":"1300/1800/2300/2700/3200","to":"1400/1850/2400/2750/3250"},{"name":"羈絆增幅說明","dir":"adj","what":"單打獨鬥、小分隊、徹夜搖滾、冥使威壓、永遠熾亮燃燒、點亮星空、我們心心相印、天寒地凍、化苦痛為熱情，說明會直接寫出給哪些棋子","from":"","to":""}]},{"id":"item","label":"裝備","items":[{"name":"心鋼之聲徽章","dir":"up","what":"物攻／法強","from":"10%","to":"15%"},{"name":"金曲製造機徽章","dir":"up","what":"物攻","from":"10%","to":"25%"},{"name":"ILLBEATS徽章","dir":"up","what":"生命","from":"250","to":"300","more":[{"what":"攻速","from":"15%","to":"20%"}]},{"name":"K/DA徽章","dir":"down","what":"生命","from":"150","to":"100","more":[{"what":"物攻／法強","from":"15%","to":"10%"}]},{"name":"枯萎寶石","icon":"items/Artifact_BlightingJewel.webp","dir":"down","what":"法術強度","from":"30","to":"20"},{"name":"惡鯊火箭","icon":"items/Artifact_Fishbones.webp","dir":"up","what":"攻擊力","from":"25","to":"35"},{"name":"碎船戰斧","icon":"items/Artifact_Hullcrusher.webp","dir":"up","what":"獲得的生命","from":"400","to":"500","more":[{"what":"獲得的物攻和法強","from":"10%","to":"15%"}]},{"name":"巫妖之禍","icon":"items/Artifact_LichBane.webp","dir":"down","what":"各階段傷害","from":"250/250/350/500/600/700","to":"200/200/300/400/500/600"},{"name":"權貴之甲","icon":"items/Artifact_MogulsMail.webp","dir":"down","what":"每層獲得的生命","from":"5","to":"3"}]},{"id":"fix","label":"錯誤修正、快捷鍵和特效","items":[{"name":"快捷鍵","dir":"adj","what":"「切換選秀」改成「切換選秀／棋盤」（不是選秀回合會跳回自己棋盤）；「偵查主場」改名「鏡頭對準棋手」","from":"","to":"","note":"原圖同一段也寫了「偵查主場已移除」"},{"name":"葛雷夫","unit":"Graves","dir":"adj","what":"技能不會再打出雙倍傷害（美西週六就修了）；錐形特效方向修正","from":"","to":""},{"name":"增幅修正","dir":"adj","what":"管理進度在選秀或 PVE 回合前完成，不會延後蒙多＋好戰者鎧甲獎勵；刃馬合一剛好打 80 傷害一定拿得到獎勵；稀有收藏對瑟菈紛升級後的形態有效；全心享受不會給超過預期的生命；Click & Stick 時間改成接近海克斯；無限守護單位拿超過 1 個無盡之力時護盾算對；「獲得 28 金錢」不會再顯示成「獲得 32 金錢」；潘朵拉的寶盒不會拿掉非英雄身上的道具；雙胞胎自動上場、配索娜都能生效；打造夥伴少數情況不會給 2 星；Experienced Shopper（暫譯）提示錯字；瘋狂科學不會改到離子火花粉絲大小","from":"","to":""},{"name":"英雄修正","dir":"adj","what":"柔依、亞盧妮的溢出傷害不會在目標靠夜色緣界或中婭活下來時誤觸發；安妮英雄增幅騎泰貝爾時不會多打 1 點玩家傷害、也不會擋下柔依技能這類可攔截彈道；索娜從 K/DA 換掉後不會還吃到 K/DA；銳空分身不會打玩家傷害；姍娜不會整場戰鬥卡住","from":"","to":""},{"name":"羈絆修正","dir":"adj","what":"殺五社不會讓幽靈單位永遠留在托克的試煉；殺五社稜鏡任務配殺五社徽章正常；古風 11 級終曲不會輸給其他稜鏡羈絆；離子火花稜鏡任務簽名格不會停收、粉絲在勝利畫面會消失、舞台夠大放得下全部粉絲；超流行、True Damage 道具在敵方棋盤會轉向；盧登驟雨對有護盾的目標溢出傷害算對；幽靈軍隊的傷害不算進李星解鎖；用野獸卷軸擊殺玩家不會讓音樂消失；河蟹派對每隻蟹掉 1 金，不是全部從同一隻掉","from":"","to":""},{"name":"特效修正","dir":"adj","what":"妮可安可、馬爾札哈範圍、姬亞娜技能前衝刺、靈魂救贖治療、海灘流行樂樂器待機、姍娜印記、蒙多選秀拿手機、K/DA 阿卡莉和燼普攻、R&B 連線（梅爾和銳兒都活著才顯示）、派克重擊偵查後重播、True Damage 啟動、重裝戰士啟動、睿娜妲連線，特效都修好了","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2124948130936541578"}},{"patch":"19.1 PBE 第 3 天","live":"2026-11-20（美西）","summary":"週末版直接大刀：超流行的倍率、生命、攻速、熱度獎勵全砍，瑟菈紛的超級巨星獎勵也降級，K/DA、心鋼、離子火花跟著削，馬爾札哈、伊芙琳、維爾戈、派克被砍很重。凱能、法洛士、蒙多、銳兒、婕莉、奧術大師、搖滾樂這些比較少人玩的拿加強，好幾個羈絆之冠也換了給的棋子和裝備。設計師說週一（美西）早上會是 PBE 最大的一次改版。另外 11/21 熱修了葛雷夫讓組隊房間當機的問題，重新登入 PBE 就有。","groups":[{"id":"champion","label":"棋子","items":[{"name":"凱能","unit":"Kennen","dir":"up","what":"傷害減免","from":"5/8/12/15","to":"6/9/14/17"},{"name":"柯布柯","unit":"Kobuko","dir":"down","what":"治療量","from":"50/60/85/110","to":"35/45/60/85"},{"name":"妮可","unit":"Neeko","dir":"down","what":"技能傷害","from":"75/115/175/300","to":"70/105/155/275"},{"name":"法洛士","unit":"Varus","dir":"up","what":"技能傷害","from":"230/345/520/880","to":"245/370/550/935"},{"name":"柔依","unit":"Zoe","dir":"up","what":"技能傷害（3、4 星）","from":"450/675/1000/1700","to":"450/675/1100/1800"},{"name":"安妮","unit":"Annie","dir":"down","what":"護盾","from":"350/425/600/775","to":"350/400/550/725"},{"name":"卡蜜兒","unit":"Camille","dir":"down","what":"技能傷害","from":"200/300/465/800","to":"180/270/450/800"},{"name":"瑟菈紛","unit":"Seraphine","dir":"adj","what":"超級巨星的獎勵","from":"竊賊手套","to":"基本裝鐵砧＋5 金"},{"name":"巴德","unit":"Bard","dir":"up","what":"旅人號角加的魔力","from":"140","to":"130","more":[{"what":"沒打中返還 70% 魔力","from":"","to":""},{"what":"傷害遞減下限","from":"20%","to":"30%"}]},{"name":"布蕾爾","unit":"Briar","dir":"up","what":"技能衝刺傷害／斬擊傷害","from":"100/150/240／100/150/240","to":"95/145/230／80/120/190","note":"設計師標加強，但兩行傷害都往下（可能有沒寫出來的改動）"},{"name":"艾克","unit":"Ekko","dir":"down","what":"固定治療","from":"150/180/250","to":"125/150/200"},{"name":"伊芙琳","unit":"Evelynn","dir":"down","what":"主要傷害／範圍傷害","from":"280/420/700／120/180/300","to":"230/345/550／90/135/215"},{"name":"馬爾札哈","unit":"Malzahar","dir":"down","what":"主目標傷害／範圍傷害","from":"325/485/815／40/60/100","to":"260/390/625／36/54/86"},{"name":"維爾戈","unit":"Viego","dir":"down","what":"修正：劍的加成改吃物攻（原本錯吃法強）","from":"","to":"","more":[{"what":"物攻","from":"60","to":"55"},{"what":"技能傷害","from":"34/51/82","to":"28/42/67"}]},{"name":"亞歷斯塔","unit":"Alistar","dir":"up","what":"治療量","from":"265/300","to":"285/320"},{"name":"歐羅拉","unit":"Aurora","dir":"up","what":"主要傷害","from":"275/415","to":"300/450"},{"name":"希瓦娜","unit":"Shyvana","dir":"down","what":"變龍獲得的生命","from":"300/500","to":"250/450"},{"name":"犽宿","unit":"Yasuo","dir":"up","what":"斬擊傷害","from":"165/250","to":"180/270"},{"name":"蒙多醫生","unit":"DrMundo","dir":"up","what":"技能治療","from":"350/400","to":"425/475"},{"name":"銳兒","unit":"Rell","dir":"up","what":"生命","from":"1300","to":"1400","more":[{"what":"魔力","from":"30/100","to":"40/100"},{"what":"護盾","from":"600/725","to":"650/800"}]},{"name":"派克","unit":"Pyke","dir":"down","what":"第二段技能傷害","from":"130/215","to":"100/150"},{"name":"逆命","unit":"TwistedFate","dir":"adj","what":"四張同牌的獎勵改成「神祕箱」，不再一定是基本裝","from":"","to":""},{"name":"婕莉","unit":"Zeri","dir":"up","what":"每道雷射傷害","from":"135/205","to":"145/215"},{"name":"巴龍納什","unit":"BaronNashor","dir":"down","what":"每次召喚的傷害","from":"33/50","to":"30/48"},{"name":"銳空","unit":"Rakan","dir":"up","what":"羽毛傷害","from":"100/180","to":"115/190"}]},{"id":"trait","label":"羈絆","items":[{"name":"奧術大師","dir":"up","what":"法術強度（2／4／6 人）","from":"25/50/70%","to":"25/50/75%"},{"name":"心鋼之聲","dir":"down","what":"7 人加成","from":"+150%","to":"+120%"},{"name":"金曲製造機","dir":"up","what":"4 人 Big Shot 攻擊力","from":"35%","to":"40%"},{"name":"超流行","dir":"down","what":"倍率（2／3／4／5 人）","from":"1/1.5/3/3.5","to":"1/1.5/2.5/3 倍","more":[{"what":"攻速（2／3／4／5 人）","from":"10/15/25/40%","to":"10/15/20/33%"},{"what":"生命（2／3／4／5 人）","from":"100/175/250/400","to":"100/150/200/350"}]},{"name":"超流行（熱度獎勵）","dir":"down","what":"900 熱度","from":"基本裝鐵砧","to":"9 金","more":[{"what":"1300 熱度","from":"竊賊手套","to":"基本裝鐵砧＋3 金"},{"what":"2050 熱度","from":"成裝鐵砧","to":"2 個隨機基本裝"}]},{"name":"ILLBEATS","dir":"up","what":"分貝（2／3／4 人）","from":"10/14/18","to":"10/15/18","more":[{"what":"4 人加成（原文 St Bonus）","from":"50%","to":"65%"}]},{"name":"離子火花","dir":"down","what":"生命（3／5／7 人）","from":"100/250/550","to":"100/225/450","more":[{"what":"5 人物攻／法強","from":"25%","to":"22%"}]},{"name":"重裝戰士","dir":"up","what":"最低韌性（2／4／6 人）","from":"15/25/35%","to":"18/28/35%"},{"name":"K/DA","dir":"down","what":"7 星會遞減的攻速","from":"60%","to":"45%"},{"name":"搖滾樂","dir":"up","what":"煉獄偶像（Infernal Idol）技能傷害（5／7 人）","from":"400/600","to":"450/600","more":[{"what":"煉獄偶像治療（原圖沒寫是幾人的數值）","from":"150/250","to":"200/275"},{"what":"7 人傷害重複","from":"15%","to":"18%"}]}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"咬痕（Bite Marks，伊莉絲英雄增幅）","unit":"Elise","dir":"up","what":"技能動畫調整；普攻目標會跟技能目標一致；技能沒成功後更快恢復可被選取","from":"","to":""},{"name":"蘑菇大禮包（Bundle o' Shrooms）","dir":"adj","what":"多一個追蹤器，看得到拿了什麼","from":"","to":""},{"name":"作弊密碼（Cheat Code）","dir":"adj","what":"按錯但剛好是密碼第一步時，會算成重新開始輸入","from":"","to":""},{"name":"古典樂之冠（Classical Crown）","dir":"adj","what":"給的裝備","from":"振奮盔甲","to":"石像鬼磐核"},{"name":"數星星（Counting Stars）","dir":"adj","what":"一開始的金錢","from":"5","to":"6","more":[{"what":"每個三星給的金錢","from":"5","to":"4"}]},{"name":"全心享受（Dig On This）","dir":"down","what":"爵士樂額外加成","from":"+150%","to":"+100%"},{"name":"K/DA之冠","dir":"down","what":"給的棋子／裝備","from":"凱莎／鬼索的狂暴之刃","to":"妮可／巨型魔棒"},{"name":"ILLBEATS之冠","dir":"adj","what":"給的棋子／裝備","from":"布郎姆／石像鬼磐核","to":"達瑞文／精進之矛"},{"name":"離子火花之冠（Ionic Spark Crown）","dir":"down","what":"給的棋子／裝備","from":"安妮／離子星火","to":"伊莉絲／負極斗篷"},{"name":"爵士樂之冠","dir":"adj","what":"給的棋子／裝備","from":"路西恩／精進之矛","to":"加里歐／振奮盔甲"},{"name":"殺五社之冠","dir":"down","what":"給的棋子／裝備","from":"維爾戈／巨人殺手","to":"吶兒／反曲弓"},{"name":"殺戮者之冠（Slayer Crown）","dir":"down","what":"給的棋子","from":"布蕾爾","to":"卡蜜兒"},{"name":"迅捷先鋒之冠","dir":"adj","what":"給的裝備","from":"海克斯科技槍刃","to":"死亡之帽"},{"name":"增幅互斥","dir":"adj","what":"管理進度（Management Track）和相關人員管理同一場只會出一個","from":"","to":""}]},{"id":"fix","label":"錯誤修正、音樂和特效","items":[{"name":"葛雷夫","unit":"Graves","dir":"adj","what":"PBE 上葛雷夫的錯誤（組隊開的房間會當機）已經熱修，重新登入就會套用","from":"","to":"","note":"Truexy 11/21（美西）另外發文說明，不是改動圖裡的項目"},{"name":"解鎖條件","dir":"adj","what":"札克、亞盧妮、凱爾、亞菲利歐、亞歷斯塔的解鎖在雙人模式不再受隊友棋盤影響；銳空解鎖遇到致命的玩家傷害不再算進度；出土寶藏不再給還沒解鎖的艾希","from":"","to":""},{"name":"增幅修正","dir":"adj","what":"特性參天、稀有收藏戰鬥中合裝不會壞掉數值；棋子陣亡時好幾個增幅掉加成或失效的問題修正；獨自升等擊殺歐拉夫給 1 經驗；潘朵拉的道具、重鑄器不會把聖光裝變成聖光幸運寶箱；潘朵拉的寶盒不會給棋手道具；U.R.F. 不會出現在特性神木（+）、靈活變通；冥使威壓不會在煉獄偶像拿永久生命時把全隊補滿","from":"","to":""},{"name":"瑟菈紛","unit":"Seraphine","dir":"adj","what":"從潘朵拉的備戰區之類增幅拿到的瑟菈紛，形態會正確","from":"","to":""},{"name":"索娜","unit":"Sona","dir":"adj","what":"精進之矛不再給雙倍魔力","from":"","to":""},{"name":"銳空","unit":"Rakan","dir":"adj","what":"鬼魂盤會正確複製自己","from":"","to":""},{"name":"古風","dir":"adj","what":"11 級終曲在對手沒放棋子時不會出錯","from":"","to":""},{"name":"True Damage","dir":"adj","what":"B 面（5）治療不能在已經陣亡後把你救回來","from":"","to":""},{"name":"ILLBEATS 混音器","dir":"adj","what":"選秀時滑桿也能調（上次只修到預設和重設鍵）","from":"","to":""},{"name":"介面、說明","dir":"adj","what":"稜鏡羈絆任務更顯眼；解鎖英雄第一次有提示；四之力顯示英雄名；重聚演出說明寫出「金錢」；相關人員管理+ 圖示修正；殺五社召喚物不顯示推薦裝；暴擊動畫對上彈道；珍娜風暴視角、奇異二重唱非英文顯示、離子火花（5）客場泡泡位置修正","from":"","to":""},{"name":"音樂、特效","dir":"adj","what":"補上缺的音軌、音量調整、關掉羈絆後音樂不會永久停；犽宿死亡特效更快消失、努努迪斯可球戰鬥中不會不見、海灘流行樂格子被兩個樂器加強時不疊兩層特效","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2123837242229801164"}},{"patch":"19.1 PBE 第 2 天","live":"2026-11-19（美西）","summary":"第二天開始動數值：超流行、K/DA、不世之才先小砍，瑟菈紛、馬爾札哈、希瓦娜、奈德麗也被砍；一堆比較少人玩的棋子拿加強（艾希、伊澤、達瑞文、星朵拉、悠咪…），死神之刃、死亡之帽也加強。設計師說先不急著大砍，週一（美西）會有連增幅、裝備一起改的大改版。","groups":[{"id":"champion","label":"棋子","items":[{"name":"艾希","unit":"Ashe","dir":"up","what":"技能傷害","from":"33/50/75/130","to":"35/53/80/135"},{"name":"伊澤瑞爾","unit":"Ezreal","dir":"up","what":"技能傷害","from":"190/285/430/730","to":"210/315/475/810"},{"name":"煞蜜拉","unit":"Samira","dir":"up","what":"技能傷害","from":"35/53/80/135","to":"38/52/86/146","note":"原文 2 星寫 52（比原本還低），應該是筆誤","more":[{"what":"魔力","from":"0/60","to":"0/55"}]},{"name":"瑟菈紛","unit":"Seraphine","dir":"down","what":"技能傷害／高音傷害","from":"570/855/1280/2175／60/90/135/230","to":"550/825/1240/2110／45/68/100/170"},{"name":"阿姆姆","unit":"Amumu","dir":"down","what":"治療量","from":"475/625/750/900","to":"450/575/725/850"},{"name":"達瑞文","unit":"Draven","dir":"up","what":"主要傷害／漩渦傷害","from":"140/210/340/580／100/150/250/425","to":"155/235/370/630／115/175/275/470"},{"name":"馬爾札哈","unit":"Malzahar","dir":"down","what":"主目標傷害","from":"355/530/850","to":"325/485/815"},{"name":"姍娜","unit":"Senna","dir":"up","what":"技能傷害","from":"140/210/340/580","to":"160/240/385/655"},{"name":"星朵拉","unit":"Syndra","dir":"up","what":"主要傷害","from":"300/450/720/1225","to":"330/495/790/1345"},{"name":"泰貝爾","unit":"Tibbers","dir":"up","what":"護盾","from":"500/600/750/900","to":"550/650/800/1000"},{"name":"燼","unit":"Jhin","dir":"up","what":"小提琴傷害","from":"25/38","to":"27/41"},{"name":"洛克","unit":"Locke","dir":"up","what":"每根釘子增傷","from":"10%","to":"15%","more":[{"what":"傳送傷害","from":"150/225","to":"135/205","dir":"down"}]},{"name":"希瓦娜","unit":"Shyvana","dir":"down","what":"技能傷害","from":"150/225","to":"100/150"},{"name":"瑟雷西","unit":"Thresh","dir":"up","what":"解鎖：古典樂累計著迷秒數","from":"300 秒","to":"275 秒"},{"name":"剎雅","unit":"Xayah","dir":"up","what":"每根羽毛傷害","from":"20/30","to":"22/33"},{"name":"汎","unit":"Vayne","dir":"up","what":"技能傷害、最大生命％傷害下修，但％傷害改成真實傷害","from":"175/265／2/3%（物理）","to":"165/250／1.5/2.5%（真實）"},{"name":"犽宿","unit":"Yasuo","dir":"up","what":"解鎖：累計星級","from":"7 星級","to":"6 星級"},{"name":"悠咪","unit":"Yuumi","dir":"up","what":"攻速","from":"0.75","to":"0.8","more":[{"what":"技能傷害","from":"175/265","to":"185/280"}]},{"name":"阿卡莉（True Damage）","unit":"AkaliTrueDamage","dir":"up","what":"解鎖：True Damage 閃耀值","from":"375","to":"350"},{"name":"珍娜","unit":"Janna","dir":"down","what":"解鎖：累計利息","from":"20","to":"25"},{"name":"好運姐","unit":"MissFortune","dir":"up","what":"技能傷害","from":"130/200","to":"140/210"},{"name":"奈德麗","unit":"Nidalee","dir":"down","what":"技能傷害（豹形／人形）","from":"135/200／380/570","to":"125/185／360/540"},{"name":"努努和威朗普","unit":"NunuWillump","dir":"down","what":"迪斯可回血（每秒）","from":"1%","to":"0.8%"},{"name":"派克","unit":"Pyke","dir":"adj","what":"被動處決時目標死掉不會再轉向；主要傷害","from":"300/470","to":"320/515"},{"name":"銳兒","unit":"Rell","dir":"up","what":"騎乘範圍分攤傷害","from":"1.5","to":"1.8 倍","more":[{"what":"節奏大師普攻傷害（雙抗％）","from":"50/70%","to":"70/105%"}]},{"name":"塔莉雅","unit":"Taliyah","dir":"up","what":"小技能傷害","from":"185/280","to":"200/300"},{"name":"弗拉迪米爾","unit":"Vladimir","dir":"up","what":"小技能傷害","from":"100/150","to":"120/180"}]},{"id":"trait","label":"羈絆","items":[{"name":"海灘流行樂","dir":"up","what":"攻速（3／5 人）","from":"20/35%","to":"25/40%"},{"name":"保鑣","dir":"down","what":"6 人雙抗","from":"115","to":"105"},{"name":"古典樂","dir":"up","what":"基礎增傷（2／4／6 人）","from":"8/18/33%","to":"8/20/35%"},{"name":"心鋼之聲","dir":"up","what":"稜鏡任務門檻：物理傷害","from":"300,000","to":"250,000","more":[{"what":"魔法傷害","from":"200,000","to":"120,000"},{"what":"減免傷害","from":"300,000","to":"175,000"},{"what":"治療","from":"40,000","to":"35,000"}]},{"name":"超流行","dir":"down","what":"固定生命（2／3／4／5 人）","from":"100/200/300/500","to":"100/175/250/400"},{"name":"重裝戰士","dir":"up","what":"6 人韌性","from":"35-45%","to":"35-48%"},{"name":"K/DA","dir":"down","what":"13 星暈眩","from":"1.25","to":"1 秒","more":[{"what":"15 星灼燒","from":"16%","to":"12%"}]},{"name":"不世之才","dir":"down","what":"魔力回復（2／3／4／5 人）","from":"2/3/6/7","to":"2/3/5/6","more":[{"what":"5 人治療","from":"12%","to":"10%"}]},{"name":"True Damage","dir":"up","what":"A 面每贏一場的閃耀值（3／5 人）","from":"10/18","to":"15/20"}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"斧勢漸強（Axe Crescendo，歐拉夫英雄增幅）","unit":"Olaf","dir":"up","what":"基礎斧頭攻擊","from":"2","to":"3 次","more":[{"what":"傷害","from":"150/225/360/615","to":"140/210/335/535"}]},{"name":"咬痕（Bite Marks，伊莉絲英雄增幅）","unit":"Elise","dir":"up","what":"技能傷害","from":"230/345/550/935","to":"250/375/600/960"},{"name":"舞動炫步（Dancin' n' Prancin'，莉莉亞英雄增幅）","unit":"Lillia","dir":"up","what":"技能傷害","from":"220/330/550/935","to":"200/300/480/815","note":"設計師標加強，但這行數字是往下"},{"name":"關鍵句（Punch Line，賽特英雄增幅）","unit":"Sett","dir":"up","what":"技能傷害／擊飛傷害","from":"260/390/625／90/135/205","to":"290/435/695/1180／100/150/240/410","note":"原文舊數值少寫一格"},{"name":"泰貝爾！我看不到舞台（Tibbers! I Can't See the Stage，安妮英雄增幅）","unit":"Annie","dir":"adj","what":"安妮技能傷害改回來；開場站位效果（海灘流行樂格、經紀人格、增幅、輔助裝）和給戰鬥效果的增幅現在正常吃得到","from":"170/255/410/700","to":"155/235/375/640"},{"name":"蘑菇大禮包（Bundle O' Shrooms，金）","dir":"up","what":"改名蘑菇大禮包II（Bundle O' Shrooms II）；給的蘑菇","from":"9","to":"11"},{"name":"救生員值勤中（Lifeguard on Duty）","dir":"up","what":"日光浴攻擊力","from":"10%","to":"12%","more":[{"what":"拍打傷害","from":"50/75/115/190","to":"55/85/135/230"}]},{"name":"蘭頓之兆（Randuin's Omen）","dir":"up","what":"不會在 2-1 出現；給的雙抗","from":"30","to":"33"},{"name":"錫柯的號角（Zeke's Herald）","dir":"up","what":"不會在 2-1 出現；給的攻速","from":"30%","to":"33%"},{"name":"訓練假人（Training Dummies）","dir":"up","what":"木樁生命","from":"550","to":"650"},{"name":"虛空之門（Zz'Rot Portal）","dir":"up","what":"虛空生物生命","from":"1000/1500/2000/2500/3000","to":"1300/1800/2300/2700/3200","more":[{"what":"攻擊力","from":"80","to":"90"}]},{"name":"獲得21金錢+（Gain 21 Gold+）","dir":"down","what":"給的金錢","from":"32（21+11）","to":"28（21+7）"},{"name":"天寒地凍（Gathering Storm）","dir":"down","what":"每層生命","from":"10","to":"8"},{"name":"管理進度（Management Track，經紀人增幅）","dir":"down","what":"兌現門檻","from":"30 金","to":"40 金"},{"name":"管理進度+（Management Track+，新增）","dir":"adj","what":"新增：只在 4-2 出現，兌現門檻 30 金","from":"","to":""},{"name":"Manager Circlet（暫譯）","dir":"adj","what":"移除","from":"","to":""},{"name":"魂力覺醒（Soul Awakening）","dir":"down","what":"滿層真實傷害","from":"12%","to":"10%"},{"name":"電音高潮（The Drop）","dir":"down","what":"治療比例（原文列兩個，應該是不同階）","from":"20%／30%","to":"18%／24%"},{"name":"世界巡迴（World Tour）","dir":"down","what":"鐵砧延遲回合","from":"6","to":"7"},{"name":"力量聖杯（Chalice of Power）","dir":"adj","what":"不會在 2-1 出現","from":"","to":""},{"name":"作弊密碼（Cheat Code）","dir":"adj","what":"10 等時會跳過「買經驗」","from":"","to":""},{"name":"道具組合包（Item Grab Bag）","dir":"adj","what":"3-2、4-2 不會再出現","from":"","to":""}]},{"id":"item","label":"裝備","items":[{"name":"死神之刃","icon":"items/Deathblade.webp","dir":"up","what":"攻擊力","from":"55","to":"60"},{"name":"死亡之帽","icon":"items/RabadonsDeathcap.webp","dir":"up","what":"法術強度","from":"55","to":"60"}]},{"id":"fix","label":"錯誤修正、音樂和特效","items":[{"name":"英雄增幅改職業","dir":"adj","what":"換職業後，適應頭盔（含聖光）、亞歷斯塔解鎖、賽特心鋼英雄增幅都會照新職業算","from":"","to":""},{"name":"解鎖條件","dir":"adj","what":"煞蜜拉、吉茵珂絲、亞菲利歐、艾希：隊友陣亡後再合裝也能正常解鎖","from":"","to":""},{"name":"維爾戈","unit":"Viego","dir":"adj","what":"永久疊層在鬼魂盤也會正確複製","from":"","to":""},{"name":"逆命","unit":"TwistedFate","dir":"adj","what":"鎖商店不再給戰利品；買馬爾札哈樂器後手牌會正確更新","from":"","to":""},{"name":"李星","unit":"LeeSin","dir":"adj","what":"標記不會留到下一回合；戰鬥結束後不會一直想放技能","from":"","to":""},{"name":"巴德","unit":"Bard","dir":"adj","what":"修正會給太多經驗的漏洞","from":"","to":""},{"name":"古風","dir":"adj","what":"11 級終曲不再讓最後一隻棋子跑位；雙人模式「野獸卷軸」連輸兩場不再凍結經驗","from":"","to":""},{"name":"增幅修正","dir":"adj","what":"版稅（Royalties）選秀回合不給錢；一點點重抽魔法（Slightly Magic Roll）／Magic Roll Hugeify 不用重放棋子就生效；Diversification 不會跟隊友拿到同一個紋章","from":"","to":""},{"name":"音樂","dir":"adj","what":"音樂更大聲、更多變化：沒開曲風也會播完整、金色羈絆聽得到更多該羈絆的旋律、搖滾／超流行更有力","from":"","to":""},{"name":"其他","dir":"adj","what":"雙人模式大廳、滴答克的試煉、特效（9 項）等約 40 項修正（看原文）","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2123482553810113002"}},{"patch":"19.1 PBE 第 1 天","live":"2026-11-18（美西）","summary":"第一天只小修：超流行、瑟菈紛那條線先砍、幾個太強的增幅也下修；斯米奇第一個紋章變好拿、索娜加強。設計師說之後幾天會有比較大的改動，輸出大多會再砍。","groups":[{"id":"champion","label":"棋子","items":[{"name":"柯布柯","unit":"Kobuko","dir":"down","what":"被動生命","from":"100% 熱度","to":"85% 熱度"},{"name":"希格斯","unit":"Ziggs","dir":"down","what":"技能傷害（主目標／範圍）","from":"180/270/405／80/120/180","to":"155/235/355／70/105/160"},{"name":"拉克絲","unit":"Lux","dir":"down","what":"技能傷害（主要／分裂）","from":"330/500/800／170/255/425","to":"300/450/675／160/240/360"},{"name":"睿娜妲．格萊斯克","unit":"RenataGlasc","dir":"down","what":"星級勾人：對方星級要「比她低」才勾得到（原本同星也行）；長魅惑","from":"6 秒","to":"9 秒"},{"name":"瑟菈紛","unit":"Seraphine","dir":"down","what":"技能傷害／高音傷害","from":"600/900/1350／70/105/160","to":"570/855/1280／60/90/135"},{"name":"伊芙琳","unit":"Evelynn","dir":"adj","what":"開場目標跑太快時，瞬移落點會跟著修正","from":"","to":""},{"name":"凱莎","unit":"KaiSa","dir":"down","what":"技能傷害","from":"36/54/85","to":"33/50/80"},{"name":"馬爾札哈","unit":"Malzahar","dir":"down","what":"技能傷害","from":"380/570/960","to":"355/530/850"},{"name":"維爾戈","unit":"Viego","dir":"down","what":"技能傷害","from":"36/54/86","to":"34/51/82"},{"name":"燼","unit":"Jhin","dir":"adj","what":"推薦裝更新","from":"","to":""},{"name":"努努和威朗普","unit":"NunuWillump","dir":"adj","what":"推薦裝更新","from":"","to":""},{"name":"提摩","unit":"Teemo","dir":"down","what":"病毒傷害","from":"110/165","to":"90/135"},{"name":"斯米奇","unit":"Smeech","dir":"up","what":"拿第一個紋章需要的節拍","from":"40","to":"30"},{"name":"索娜","unit":"Sona","dir":"up","what":"解鎖改成要在玩家戰鬥中拿到靈感；主動傷害","from":"1400/2200","to":"1500/2400"}]},{"id":"trait","label":"羈絆","items":[{"name":"男團","dir":"adj","what":"說明補上：紋章也會一起複製","from":"","to":""}]},{"id":"augment","label":"增幅","remember":true,"items":[{"name":"管理進度（Management Track，經紀人增幅）","dir":"down","what":"同一場只會出給一個人","from":"","to":"","more":[{"what":"給金錢機率","from":"60%","to":"40%"},{"what":"兌現門檻","from":"20 金","to":"30 金"}]},{"name":"化苦痛為熱情（Pain into Passion）","dir":"down","what":"每一階需要的閃亮值","from":"20","to":"30"},{"name":"關鍵句（Punch Line，賽特英雄增幅）","unit":"Sett","dir":"up","what":"賽特揍飛人可以往左右偏 30 度，打到更多人","from":"","to":""},{"name":"泰貝爾！我看不到舞台（Tibbers! I Can't See the Stage，安妮英雄增幅）","unit":"Annie","dir":"adj","what":"安妮基礎物攻","from":"50","to":"30","more":[{"what":"主技能傷害","from":"155/235/375","to":"170/255/410"}]},{"name":"增幅互斥","dir":"adj","what":"同羈絆的王冠、光環互斥；單打獨鬥（Big Solo，心鋼）同場只出給一個人；小分隊和心鋼稜鏡巡演互斥","from":"","to":""}]},{"id":"fix","label":"錯誤修正、說明和特效","items":[{"name":"K/DA 阿卡莉","unit":"AkaliKDA","dir":"adj","what":"解鎖條件現在會算到陣亡的英雄","from":"","to":""},{"name":"離子火花","dir":"adj","what":"個人化禮物會正常防爆、泡泡會自然淡出；離子火花金錢不再觸發額外禮物","from":"","to":""},{"name":"選秀回合","dir":"adj","what":"重鑄器、移除器在選秀回合也能用；ILLBEATS 混音器選秀時可調","from":"","to":""},{"name":"逆命","unit":"TwistedFate","dir":"adj","what":"給戰利品不再先免費刷一次商店","from":"","to":""},{"name":"其他","dir":"adj","what":"約 30 項錯誤修正、4 項說明修正、9 項特效修正（看原文）","from":"","to":""}]}],"source":{"name":"Truexy（TFT 設計總監）的 X","url":"https://x.com/TheTruexy/status/2123119511285227920"}}]};
    } catch {
      clearTimeout(timer);
      $("#loading").textContent = "資料載入失敗，請重新整理頁面。";
      return;
    }
    clearTimeout(timer);
    CH = Object.fromEntries(D.gamedata.champions.map((c) => [c.key, c]));
    // 站主 2026-12-02 在遊戲戰術規劃匯入測過：1097＝葛雷夫、1098＝狗頭（納瑟斯）。代碼表原本把葛雷夫／魔鬥凱薩／納瑟斯都寫成 1097 →
    // 這兩隻照測的放；魔鬥凱薩的代碼還沒測，先沒有代碼（盤上有他就不給分享碼，不給錯的）。放在程式裡，重建 site-data 也不會被蓋掉
    if (D.codeTable19?.codes) {
      const t = D.codeTable19.codes, fix = { 1097: "Graves", 1098: "Nasus", 1099: "Mordekaiser" }, fixed = new Set(Object.values(fix));
      for (const v of Object.keys(t)) { t[v] = t[v].filter((k) => !fixed.has(k)); if (!t[v].length) delete t[v]; }
      for (const [v, k] of Object.entries(fix)) if (CH[k]) t[v] = [k];  // 2026-12-14 魔鬥凱薩補 1099（跟 tactics.tools S19 代碼表對過）
    }
    IT = Object.fromEntries(D.gamedata.items.map((i) => [i.key, i]));
    if (S19) heroGuard19();
    XI = Object.fromEntries([...(D.gamedata.components || []), ...(D.gamedata.extraItems || [])].map((i) => [i.key, i]));  // 散件也要有中文名（站主 11/21：隨手速查「為什麼適合」顯示 RecurveBow）
    EM = Object.fromEntries((D.gamedata.emblems || []).map((i) => [i.key, i]));
    TR = Object.fromEntries(D.gamedata.traits.map((t) => [t.key, t]));
    EMB_ALIAS = null; embObserver.observe(document.body, { childList: true, subtree: true });
    $("#loading").remove();
    adaptLayout();
    navScroller();
    if (S19 && S19FULL() && !D.updateNotes?.length) $("#updates-sec")?.remove();
    if (S19 && !S19FULL()) {  // S19 預測版：沒有高手資料，本次更新、版本主軸、隨手速查、定陣路線、高手 RP 都不放
      for (const id of ["#updates-sec", "#version", "#picker"]) $(id)?.remove();
      renderTop(); renderTiers(); renderItems19(); renderPatch(); renderLearnHub(); renderCompList(); renderResearch(); renderRp(); renderWiki(); applyDataTx();  // 站主 11/19：S19 也要有「改動一覽」、「高手的RP呢?」
    } else {
      homeQuick(); trendBtn(); guideHub(); newsTeaser(); tipsTeaser();
      renderTop(); if ($("#updates")) renderUpdates(); renderPatch(); renderVersion(); renderTiers(); renderItems19(); renderPicker(); if (S19) { renderArts(); renderRads(); } renderRoute(); if (S19) renderLearnHub(); renderCompList(); renderResearch(); renderRp(); renderWiki(); applyDataTx();
    }
    document.querySelectorAll("a.out").forEach((a) => a.addEventListener("click", () => track("out", a.dataset.ch)));
    addEventListener("hashchange", route); route();
    startAnalytics();
    startOwner();
  }
  window.__choko = { S, evaluate: (id) => evaluate(D.comps.find((c) => c.id === id)), renderPicker, decode19: (t) => decode19(t, null), editor: () => ({ units: ED.units.map((u) => ({ ...u })), from: ED.from }) };
  boot();
})();

/* 回到頂端（站主 2026-12-09「網頁幫我加一個回到頂端的按鈕」「放在右下角」）：捲下去才出現，所有吃 theme.js 的頁面都有。
   站主工具的按鈕（右下角）在的時候往上讓位。 */
(function () {
  function init() {
    if (document.getElementById("to-top")) return;
    var b = document.createElement("button");
    b.id = "to-top"; b.type = "button"; b.setAttribute("aria-label", "回到頂端"); b.title = "回到頂端";
    b.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 14l6-6 6 6"/></svg>';
    b.style.cssText = "position:fixed;right:max(16px,env(safe-area-inset-right));bottom:max(16px,env(safe-area-inset-bottom));z-index:46;width:44px;height:44px;border-radius:50%;border:0;display:none;align-items:center;justify-content:center;cursor:pointer;background:var(--accent,#8a5a2b);color:var(--on-accent,#fff);box-shadow:0 4px 14px rgba(0,0,0,.28);opacity:.92;padding:0";
    b.addEventListener("click", function () { try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); } });
    document.body.appendChild(b);
    var upd = function () {
      b.style.display = (window.scrollY || document.documentElement.scrollTop) > 400 ? "flex" : "none";
      var fab = document.querySelector(".owner-fab");
      var lift = fab && fab.offsetHeight ? fab.offsetHeight + 12 : 0;
      var cs = document.querySelector(".consent");
      if (cs && cs.offsetHeight && !cs.hidden) lift = Math.max(lift, cs.offsetHeight + 12);
      b.style.bottom = "calc(max(16px, env(safe-area-inset-bottom)) + " + lift + "px)";
    };
    window.addEventListener("scroll", upd, { passive: true });
    window.addEventListener("resize", upd);
    upd();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
