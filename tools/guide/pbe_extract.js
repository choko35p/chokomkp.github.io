// 測試服改動每日檢查用：在內建瀏覽器打開 https://tftips.app/zh-tw/patches/<版本> 後，整段貼進 javascript_tool 執行。
// 回傳 { title, counts, entries:[{tab, sec, name, text}], hash }。text 裡舊→新寫成〈舊→新〉、刪掉的字〈刪:…〉、加的字〈加:…〉。
// hash 只看各分頁數量和 entries（不含頁面其他字），跟 tools/guide/pbe_state.json 的 hash 一樣＝沒變，不用動網站。
(async () => {
  const fmt = (n) => { let out = ""; for (const c of n.childNodes) {
    if (c.nodeType === 3) { out += c.textContent; continue; } if (c.nodeType !== 1) continue;
    const cl = typeof c.className === "string" ? c.className : "";
    if (c.tagName === "IMG" || c.tagName.toLowerCase() === "svg" || c.tagName === "SCRIPT") continue;
    if (c.tagName === "DEL") { out += "〈刪:" + c.textContent + "〉"; continue; }
    if (c.tagName === "INS") { out += "〈加:" + c.textContent + "〉"; continue; }
    if (cl.includes("tft-diff-change") && !/tft-diff-change-(old|new|mid)/.test(cl)) {
      out += "〈" + [...c.querySelectorAll(".tft-diff-change-old")].map((x) => x.textContent).join("/") + "→" + [...c.querySelectorAll(".tft-diff-change-new")].map((x) => x.textContent).join("/") + "〉"; continue; }
    const block = /^(P|DIV|H1|H2|H3|H4|LI|TR|TABLE|UL|OL)$/.test(c.tagName); out += (block ? "\n" : "") + fmt(c) + (block ? "\n" : ""); }
    return out; };
  const clean = (t) => t.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  const secOf = (p) => { let e = p; while (e && e !== document.body) { let s = e.previousElementSibling;
    while (s) { const t = s.textContent.trim(); if (/^(增強|削弱|調整|改動|新增|移除|表格改動)\s*\d*$/.test(t)) return t.replace(/\d+$/, ""); s = s.previousElementSibling; } e = e.parentElement; } return ""; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // TFTips 12/28 起分頁改名：羈絆→特性、裝備→道具、強化符文→增幅裝置；hash 仍用舊名，才能跟 pbe_state.json 比
  const tabs = [["英雄", "英雄"], ["羈絆", "特性"], ["裝備", "道具"], ["強化符文", "增幅裝置"], ["奇遇", "奇遇"], ["系統", "系統"]], entries = [], counts = {};
  for (const [t, lab] of tabs) {
    const b = [...document.querySelectorAll("main button")].find((e) => { const x = e.innerText.replace(/\s+/g, " "); return x.startsWith(lab) || x.startsWith(t); });
    if (!b) continue; counts[t] = +(b.innerText.match(/\d+/) || [0])[0]; b.click(); await sleep(1500);
    const seen = new Set();
    for (const h of document.querySelectorAll("main h3")) {
      let p = h; for (let i = 0; i < 6 && p.parentElement; i++) { p = p.parentElement; if (/\bpy-[34]\b/.test(p.className || "")) break; }
      if (seen.has(p)) continue; seen.add(p);
      entries.push({ tab: t, sec: secOf(p), name: h.textContent.trim(), text: clean(fmt(p)).replace(h.textContent.trim(), "").trim() });
    }
    if (t === "系統" && !entries.some((e) => e.tab === "系統")) entries.push({ tab: t, sec: "", name: "(系統)", text: clean(fmt(document.querySelector("main"))).split("\n").slice(4).join("\n") });
  }
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ counts, entries })));
  const hash = [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
  return { title: document.title, counts, n: entries.length, hash, entries };
})()
