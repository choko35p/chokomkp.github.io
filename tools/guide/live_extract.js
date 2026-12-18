// 正式服改動每日檢查用：在內建瀏覽器打開 live_state.json 的 url（Riot 官方英文版改版說明）後，整段貼進 javascript_tool 執行。
// 回傳 { title, dates:[...中途更新日期], hash, text }。hash 只看 MID-PATCH UPDATES 那一段（到 PATCH HIGHLIGHTS 前），跟 live_state.json 一樣＝沒有新的中途更新。
(async () => {
  await new Promise((r) => setTimeout(r, 2000));
  const all = document.body.innerText;
  const i = all.search(/MID-PATCH UPDATES/i);
  let text = "";
  if (i >= 0) { const rest = all.slice(i); const j = rest.search(/\n\s*PATCH HIGHLIGHTS/i); text = (j > 0 ? rest.slice(0, j) : rest.slice(0, 20000)).replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim(); }
  const dates = [...text.matchAll(/\n(JANUARY|FEBRUARY|MARCH|APRIL|MAY|JUNE|JULY|AUGUST|SEPTEMBER|OCTOBER|NOVEMBER|DECEMBER) \d+(ST|ND|RD|TH)?\b/gi)].map((m) => m[0].trim());
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  const hash = [...new Uint8Array(buf)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 16);
  return { title: document.title, dates, hash, text };
})()
