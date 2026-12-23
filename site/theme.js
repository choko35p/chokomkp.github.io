/* 亮色／暗色切換（站主 2026-12-05：「設定可以調亮暗配色的按鈕」）
   原本網站跟著電腦／手機系統的深色模式自動換色，所以每個人看到的不一樣。
   這支程式讓讀者自己選：選了就記在這台瀏覽器，沒選過就照系統。
   做法：把樣式表裡「系統是深色模式才套用」的條件改成「一定套用」或「一定不套用」，
   這樣主頁、高手教學庫、高手對局…所有吃同一套樣式的頁面都跟著換，不用另外寫一份顏色。 */
(function () {
  var KEY = "choko-theme";
  var DARK_Q = /\(\s*prefers-color-scheme\s*:\s*dark\s*\)/gi;
  var LIGHT_Q = /\(\s*prefers-color-scheme\s*:\s*light\s*\)/gi;
  var ALWAYS = "(min-width: 0px)";
  var NEVER = "(prefers-color-scheme: never)"; // 不存在的值＝這段永遠不套用
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function saved() { try { var v = localStorage.getItem(KEY); return v === "light" || v === "dark" ? v : ""; } catch (e) { return ""; } }
  function save(v) { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch (e) {} }
  function effective() { var s = saved(); return s || (mq && mq.matches ? "dark" : "light"); }

  function patchRules(rules, mode) {
    for (var i = 0; i < rules.length; i++) {
      var r = rules[i];
      if (r.media && r.cssRules) {
        if (r.__chokoMedia === undefined) {
          var t = r.media.mediaText;
          r.__chokoMedia = /prefers-color-scheme/i.test(t) ? t : null;
        }
        var orig = r.__chokoMedia;
        if (orig) {
          var next = orig;
          if (mode === "dark") next = orig.replace(DARK_Q, ALWAYS).replace(LIGHT_Q, NEVER);
          else if (mode === "light") next = orig.replace(DARK_Q, NEVER).replace(LIGHT_Q, ALWAYS);
          if (r.media.mediaText !== next) { try { r.media.mediaText = next; } catch (e) {} }
        }
      }
      if (r.cssRules && r.cssRules.length) patchRules(r.cssRules, mode);
    }
  }

  function apply() {
    var mode = saved();
    var root = document.documentElement;
    if (mode) root.setAttribute("data-theme", mode); else root.removeAttribute("data-theme");
    var sheets = document.styleSheets;
    for (var i = 0; i < sheets.length; i++) {
      var rules;
      try { rules = sheets[i].cssRules; } catch (e) { continue; } // 外部字型樣式表讀不到，跳過
      if (rules) patchRules(rules, mode);
    }
    var eff = effective();
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", mode ? mode : "light dark");
    var btns = document.querySelectorAll(".theme-btn");
    for (var j = 0; j < btns.length; j++) paintBtn(btns[j], eff);
  }

  var SUN = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><path d="M20.2 14.6A8.6 8.6 0 0 1 9.4 3.8a.6.6 0 0 0-.8-.7A9.4 9.4 0 1 0 20.9 15.4a.6.6 0 0 0-.7-.8z"/></svg>';

  function paintBtn(b, eff) {
    // 圖示顯示「按下去會變成什麼」
    var toDark = eff === "light";
    b.innerHTML = '<span class="tg" aria-hidden="true">' + (toDark ? MOON : SUN) + '</span><span class="tl"><b>' + (toDark ? "暗色" : "亮色") + '</b><small>切換配色</small></span>';
    b.setAttribute("aria-label", toDark ? "換成暗色配色" : "換成亮色配色");
    b.title = toDark ? "換成暗色配色" : "換成亮色配色";
  }

  function makeBtn() {
    var b = document.createElement("button");
    b.type = "button"; b.className = "theme-btn";
    b.addEventListener("click", function () {
      var next = effective() === "dark" ? "light" : "dark";
      // 選的剛好跟系統一樣就回到「照系統」，之後系統換了也跟著換
      var sys = mq && mq.matches ? "dark" : "light";
      save(next === sys ? "" : next);
      apply();
    });
    paintBtn(b, effective());
    return b;
  }

  function mount() {
    if (document.querySelector(".theme-btn")) return;
    var ch = document.querySelector("header .channels");
    if (ch) { ch.insertBefore(makeBtn(), ch.firstChild); return; }
    var back = document.querySelector("header .pr-back, header .mt-back, header .btn.ghost");
    if (back && back.parentNode) back.parentNode.insertBefore(makeBtn(), back);
  }

  apply(); // 放在 <head> 樣式表後面，頁面畫出來之前就換好，不會先閃一下
  document.addEventListener("DOMContentLoaded", function () { apply(); mount(); });
  window.addEventListener("load", apply); // 之後才載入的樣式表也補上
  if (window.MutationObserver) new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) for (var j = 0; j < ms[i].addedNodes.length; j++) {
      var n = ms[i].addedNodes[j];
      if (n.nodeName === "STYLE") { apply(); return; }
      if (n.nodeName === "LINK") { n.addEventListener("load", apply); }
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  if (mq) { var on = function () { apply(); }; if (mq.addEventListener) mq.addEventListener("change", on); else if (mq.addListener) mq.addListener(on); }
  window.addEventListener("storage", function (e) { if (e.key === KEY) apply(); }); // 其他分頁換了也同步
  window.chokoTheme = { apply: apply, get: effective };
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

/* 讀者統計（chokomkp.com/stats，2026-12-24）：只有正式站載入。首頁由 Worker 放進去，其他頁面（陣容自己的網址、教學庫、攻略…）從這裡載 */
(function () {
  if (location.hostname !== "chokomkp.com" || document.querySelector('script[src="/e/t.js"]')) return;
  var s = document.createElement("script"); s.src = "/e/t.js"; s.defer = true; document.head.append(s);
})();
