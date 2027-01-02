// 讀者互動紀錄（改完要跑 node worker/build_page.mjs，會包成 tracker.gen.js）
//
// 只收「看了會知道網站要改哪裡」的事。每件事對 /e/m/… 送一個空請求，網址就是內容；
// Worker 回 204、不存東西，次數從 Cloudflare 的網站流量統計算。
// 不用 cookie、沒有讀者編號，分不出誰是誰。同一次造訪同一件事只送一次，一次造訪最多 30 件（三分之一的造訪另外抽樣看滑到哪，最多 25 件）。
// 站主：打開過 /stats 的裝置會記 choko-stats-off=1，從此不送。
(() => {
  "use strict";
  if (window.__ckOn) return; window.__ckOn = 1;
  try {
    const LS = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
    const SS = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch {} } };
    const Q = window.__ckq = window.__ckq || [];
    if (LS.get("choko-stats-off") === "1" || navigator.webdriver && !window.__ckTest) { Q.length = 0; Q.push = () => 0; return; }

    /* ---------- 送出 ---------- */
    const MAX = 30, MAXS = 25;   // 抽樣看區塊的（home、see、click、comp、sec）另外算，才不會把後面真的動作擠掉
    let st; try { st = JSON.parse(SS.get("ck") || ""); } catch {}
    const fresh = !st || !Array.isArray(st.seen);
    if (fresh) st = { seen: [], n: 0, samp: Math.random() < 1 / 3 ? 1 : 0 };
    const seen = new Set(st.seen);
    const save = () => { st.seen = [...seen]; SS.set("ck", JSON.stringify(st)); };
    const enc = (s) => encodeURIComponent(String(s).slice(0, 60)).replace(/[!'()*.~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
    const send = (...parts) => {
      const p = parts.map(enc).join("/");
      const s = parts[0] === "x" && /^(home|see|click|comp|sec)$/.test(parts[1]);
      if (seen.has(p) || p.length > 400 || (s ? (st.m || 0) >= MAXS : st.n >= MAX)) return false;
      seen.add(p); if (s) st.m = (st.m || 0) + 1; else st.n++; save();
      fetch("/e/m/" + p, { keepalive: true, cache: "no-store", credentials: "omit" }).catch(() => {});
      return true;
    };
    // 「1」＝這次造訪第一次做這件事，加起來就是「有做過的造訪數」
    const step = (kind, key) => { if (seen.has(kind + "/" + key) || seen.has(kind + "1/" + key)) return; const f = !st[kind]; st[kind] = 1; send(kind + (f ? "1" : ""), key); };
    const slug = (id) => "c-" + String(id).replace(/[^A-Za-z0-9]+/g, "-");

    /* ---------- 從哪來、第一頁、是不是回訪 ---------- */
    const src = () => {
      const f = new URLSearchParams(location.search).get("f");
      if (f && /^[a-z0-9-]{1,16}$/.test(f)) return f;
      let h = ""; try { h = document.referrer ? new URL(document.referrer).hostname : ""; } catch {}
      const ua = navigator.userAgent;
      if (/threads\.(net|com)$/.test(h) || /Barcelona/i.test(ua)) return "threads";
      if (/(^|\.)youtube\.com$|^youtu\.be$/.test(h) || /com\.google\.android\.youtube/.test(document.referrer)) return "yt";
      if (/instagram\.com$/.test(h) || /Instagram/.test(ua)) return "ig";
      if (/facebook\.com$/.test(h) || /FBAN|FBAV/.test(ua)) return "fb";
      if (/line\.(me|android)$/.test(h) || /\bLine\//.test(ua)) return "line";
      if (/discord/.test(h)) return "discord";
      if (/(^|\.)google\.|bing\.com$|yahoo\.com$|duckduckgo/.test(h)) return "search";
      if (h && h !== location.hostname) return "other";
      return "direct";
    };
    // 現在在哪：c-陣容、n-文章、t-工具或區塊、p-獨立頁面、home
    const where = () => {
      const seg = location.pathname.split("/").filter(Boolean), h = location.hash.slice(1).split("?")[0].replace(/--main$/, "");
      if (seg[0] === "c" && seg[1] && !h) return "c-" + seg[1];
      if (seg[0] && seg[0] !== "c" && seg[0] !== "index.html") return "p-" + seg[0];
      if (/^c-/.test(h)) return h;
      if (/^news-./.test(h)) return "n-" + h.slice(5);
      if (/^(news|tips|trend|otp|editor|smeech|salvage|collab|mundo|country|illbeats|itemlab|power|quiz|when4|roll|arts|rads)$/.test(h)) return "t-" + h;
      if (/^(emblem|study|guides|pros)(-|$)/.test(h)) return "t-" + h;
      if (/^coach(-|$)/.test(h)) return "t-coach";
      if (/^review(-|$)/.test(h)) return "t-review";
      if (/^learn-/.test(h)) return "t-" + h.split("-").slice(0, 2).join("-");
      return "home";
    };
    if (fresh) {
      const w = where(), land = /^c-/.test(w) ? "comp" : w;
      st.land = src() + "/" + land;
      send("x", "land", src(), land);
      const today = Math.floor((Date.now() + 288e5) / 864e5), last = +LS.get("choko-last") || 0, d = today - last;
      send("x", "who", !last ? "new" : d <= 0 ? "same" : d <= 2 ? "d2" : d <= 7 ? "d7" : "d8");
      LS.set("choko-last", today);
      if (st.samp) send("x", "samp", "all");
    }
    // 「有認真看」：點了站內的東西，或待滿 30 秒。沒有的就是進來就走
    const good = () => { if (st.land && !st.good) { st.good = 1; const [a, b] = st.land.split("/"); send("x", "good", a, b); } };

    /* ---------- 點擊：從哪一塊點進去的 ---------- */
    let from = null, fromAt = 0;
    const blockOf = (el) => {
      if (el.closest("dialog.fd")) return "search";
      if (el.closest("nav, .nav, header.top")) return "nav";
      const b = el.closest("#hq, section.block, #detail, #newsv, #learnv, #smeechv, #salvagev, #collabv, #editorv, #emblemv, #itemlabv, #powerv, #when4v, #mundov, #countryv, #illbeatsv, #quizv, #rollv, #artsv");
      return b && b.id ? b.id : "other";
    };
    addEventListener("click", (e) => {
      const el = e.target.closest && e.target.closest("a, button, summary, [role=button], [role=tab], .tc-click"); if (!el || !e.isTrusted && !window.__ckTest) return;
      if (el.closest(".theme-btn")) return;
      from = blockOf(el); fromAt = Date.now();
      good();
      if (st.samp && !document.getElementById("home")?.hidden && el.closest("#home")) send("x", "click", from);
    }, true);

    /* ---------- 現在看的這一頁：打開、待滿 20 秒 ---------- */
    let cur = null, sec = 0;
    const enter = () => {
      const w = where(); if (w === cur) return;
      const first = cur === null; cur = w; sec = 0;
      if (w === "home") return;
      if (/^c-/.test(w)) send("x", "from", !first && Date.now() - fromAt < 3000 && from ? from : first ? "landing" : "back");
      step(/^c-/.test(w) ? "open" : "view", w);
    };
    setInterval(() => {
      if (document.visibilityState !== "visible") return;
      st.t = (st.t || 0) + 1; if (st.t === 30) { good(); save(); }
      if (++sec === 20 && cur && cur !== "home") step(/^c-/.test(cur) ? "stay" : "read", cur);
    }, 1000);
    addEventListener("hashchange", () => setTimeout(enter, 0));
    addEventListener("popstate", () => setTimeout(enter, 0));
    enter();

    /* ---------- 網站自己回報的動作（app.js 的 track） ---------- */
    const useOf = (key, how) => { const c = /^c-/.test(key) ? key : slug(key); step("use", c); send("x", "how", how); };
    const on = (kind, key) => {
      key = String(key);
      if (kind === "planner") {
        const t = key.startsWith("tier:"), id = key.replace(/^tier:/, "").split(":")[0];
        if (id === "editor" || id === "smeech" || id === "board") send("x", "how", "copy-tool"); else useOf(id, t ? "copy-tier" : "copy-page");
      } else if (kind === "play-video" || kind === "vod" || kind === "case" || kind === "video") useOf(/^c-/.test(where()) ? where() : key, "video");
      else if (kind === "share") useOf(key, "share");
      else if (kind === "switch") send("x", "how", "switch");
      else if (kind === "dtab") send("x", "how", "tab-" + key);
      else if (kind === "news-video") send("x", "how", "news-video");
      else if (kind === "rp") send("x", "how", "rp");
      else if (kind === "out") send("x", "out", key);
      else if (kind === "filter" && key.includes(":")) { const i = key.lastIndexOf(":"); if ((st.pk = (st.pk || 0) + 1) <= 4) send("pick", key.slice(0, i).replace(/^home:/, ""), key.slice(i + 1)); }
    };
    const early = Q.splice(0); Q.push = (x) => { try { on(x[0], x[1]); } catch {} return 0; };
    early.forEach(Q.push);

    /* ---------- 搜尋的字：停 1.5 秒才算，找不到的另外記 ---------- */
    let ft = 0;
    // 注音、拼音還在選字時網站還沒開始搜，這時候記會把「找不到」記成找得到（2027-01-01「竹弓」），等選完字（compositionend）再算
    const typed = (e) => {
      const el = e.target; if (!el.matches || !el.matches("dialog.fd input, #hq-q, #picker-q")) return;
      clearTimeout(ft); if (e.isComposing) return;
      ft = setTimeout(() => {
        const t = el.value.trim().toLowerCase();
        if (t.length < 2 || t.length > 12 || /[@:/\\]|\d{5}|[\u3105-\u312F\u02CA\u02CB\u02C7\u02D9]/.test(t)) return;   // 太長、像帳號電話、注音還沒打完的不記
        const box = el.closest("dialog, #hq, #picker"); if (!box) return;
        const none = [...box.querySelectorAll(".fd-out > .muted, .hq-sug > .muted, .qk-sug > .muted")].some((x) => /^找不到/.test(x.textContent));
        if ((st.fd = (st.fd || 0) + 1) <= 4) send("find", none ? "none" : "ok", t);
      }, 1500);
    };
    addEventListener("input", typed, true); addEventListener("compositionend", typed, true);

    /* ---------- 看到哪些區塊（三次造訪抽一次就夠算比率） ---------- */
    if (st.samp && window.IntersectionObserver) {
      const tm = new Map(), done = new WeakSet();
      const io = new IntersectionObserver((es) => { for (const e of es) { const el = e.target;
        if (!e.isIntersecting) { clearTimeout(tm.get(el)); tm.delete(el); continue; }
        tm.set(el, setTimeout(() => { if (document.visibilityState !== "visible") return; io.unobserve(el); send("x", el.__ck[0], el.__ck[1]); }, 1200)); } }, { threshold: 0, rootMargin: "-15% 0px -35% 0px" });
      const add = (el, k, v) => { if (!el || !v || done.has(el)) return; done.add(el); el.__ck = [k, v]; io.observe(el); };
      const scan = () => {
        if (cur === "home") { send("x", "home", "all"); document.querySelectorAll("#home > section.block, #home > #hq").forEach((s) => s.id && add(s, "see", s.id)); document.querySelectorAll("#home section.block").forEach((s) => s.id && add(s, "see", s.id)); }
        if (/^c-/.test(cur || "")) {
          const d = document.getElementById("detail"); if (!d || d.hidden) return;
          send("x", "comp", "all");
          add(d.querySelector(".bmain"), "sec", "棋盤"); add(d.querySelector(".dgear"), "sec", "裝備一排"); add(d.querySelector(".dplay"), "sec", "怎麼玩這套"); add(d.querySelector(".dvids"), "sec", "影片");
          d.querySelectorAll(".tocb[data-sec]").forEach((b) => add(document.getElementById(b.dataset.sec), "sec", b.textContent.trim()));
        }
      };
      setInterval(() => { if (document.visibilityState === "visible") scan(); }, 2000);
    }

    /* ---------- 壞掉的地方 ---------- */
    let ne = 0;
    const err = (k, a, b) => { if (++ne <= 3) send("err", k, a, b); };
    addEventListener("error", (e) => {
      const el = e.target;
      if (el && el !== window && el.tagName) {
        const u = el.currentSrc || el.src || el.href || ""; if (!u.startsWith(location.origin)) return;
        err("file", new URL(u).pathname, "-");
      } else if (e.filename && e.filename.startsWith(location.origin)) err("js", (e.message || "").replace(/^Uncaught /, "").slice(0, 60), new URL(e.filename).pathname.split("/").pop() + ":" + e.lineno);
    }, true);
    addEventListener("unhandledrejection", (e) => { const r = e.reason; if (r && r.stack && r.stack.includes(location.origin)) err("js", String(r.message || r).slice(0, 60), where() + (r.stack.match(/\/app\.js[^\s:]*(:\d+)/) || ["", ""])[1]); });
  } catch (e) { /* 統計出錯不影響網站 */ }
})();
