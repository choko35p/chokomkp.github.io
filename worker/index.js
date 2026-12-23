// 巧克力MKP的戰棋研究室｜站主專用讀者統計（chokomkp.com/stats）
//
// - 只有 /stats 開頭的網址會進到這支程式，其他網址照舊直接給 site/ 裡的靜態檔案。
// - 兩道鎖：Cloudflare Access 先擋（只放行站主的 Gmail），這裡再驗一次 Access 簽發的通行證。
//   Access 還沒設定好（ACCESS_TEAM / ACCESS_AUD 空白）時，一律不給看，不會先公開。
// - 數字是打開頁面當下向 Cloudflare 查的，不經過 Claude，也不存任何讀者資料。
import PAGE from "./page.js";
import TRACKER_JS from "./tracker.gen.js";

const TW_OFFSET = 8 * 3600 * 1000;
const RANGES = { today: 0, "7d": 168, "30d": 720 };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (p === "/e/t.js") return new Response(TRACKER_JS, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" } });
    if (p.startsWith("/e/")) {
      // 讀者互動紀錄。不存任何東西，次數從 Cloudflare 的網站流量統計算（網址就是做了什麼）。/e/v/ 是 12/24 以前的舊格式。
      const ok = /^\/e\/v\/[A-Za-z0-9-]{1,80}$/.test(p) || (p.length <= 420 && /^\/e\/m\/[a-z0-9]{1,10}(\/[A-Za-z0-9_%-]{1,360}){1,3}$/.test(p));
      return new Response(null, { status: ok ? 204 : 404, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
    }
    if (p !== "/stats" && !p.startsWith("/stats/")) return env.ASSETS.fetch(request);

    const auth = await verifyAccess(request, env);
    if (!auth.ok) return denied(auth.why, p.startsWith("/stats/api"));

    if (p === "/stats/api") {
      try {
        const body = await buildStats(env, url.searchParams.get("range"), url.searchParams.get("tw") !== "0");
        return json(body, 200);
      } catch (e) {
        return json({ error: String(e && e.message || e) }, 502);
      }
    }
    if (p === "/stats" || p === "/stats/") return new Response(PAGE, { headers: secureHeaders("text/html; charset=utf-8") });
    return new Response("找不到這個頁面", { status: 404, headers: secureHeaders("text/plain; charset=utf-8") });
  },
};

/* ---------------- 權限 ---------------- */

const b64urlBytes = (s) => {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};
const b64urlJson = (s) => JSON.parse(new TextDecoder().decode(b64urlBytes(s)));

function getCookie(request, name) {
  const c = request.headers.get("cookie") || "";
  for (const part of c.split(/;\s*/)) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i) === name) return part.slice(i + 1);
  }
  return null;
}

let CERTS = null; // { at, keys }
async function accessKeys(team, fetchImpl) {
  if (CERTS && Date.now() - CERTS.at < 3600e3) return CERTS.keys;
  const r = await fetchImpl(`https://${team}.cloudflareaccess.com/cdn-cgi/access/certs`);
  if (!r.ok) throw new Error("certs " + r.status);
  const keys = (await r.json()).keys || [];
  CERTS = { at: Date.now(), keys };
  return keys;
}

export async function verifyAccess(request, env, fetchImpl = fetch) {
  const team = (env.ACCESS_TEAM || "").trim();
  const aud = (env.ACCESS_AUD || "").trim();
  if (!team || !aud) return { ok: false, why: "setup" };
  const token = request.headers.get("cf-access-jwt-assertion") || getCookie(request, "CF_Authorization");
  if (!token) return { ok: false, why: "login" };
  try {
    const [h, pl, sig] = token.split(".");
    const header = b64urlJson(h);
    const payload = b64urlJson(pl);
    if (header.alg !== "RS256") return { ok: false, why: "login" };
    const jwk = (await accessKeys(team, fetchImpl)).find((k) => k.kid === header.kid);
    if (!jwk) return { ok: false, why: "login" };
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    const good = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlBytes(sig), new TextEncoder().encode(`${h}.${pl}`));
    const auds = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    const now = Date.now() / 1000;
    if (!good || !auds.includes(aud) || !(payload.exp > now) || payload.iss !== `https://${team}.cloudflareaccess.com`) {
      return { ok: false, why: "login" };
    }
    return { ok: true, email: payload.email || "" };
  } catch {
    return { ok: false, why: "login" };
  }
}

function denied(why, isApi) {
  const msg = why === "setup"
    ? "統計頁的登入保護還沒設定好，所以先不顯示任何數字。"
    : "這一頁只有站主能看。請從 Cloudflare 的登入畫面用站主的信箱登入。";
  if (isApi) return json({ error: msg }, 403);
  const html = `<!doctype html><html lang="zh-Hant-TW"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>讀者統計｜站主專用</title><body style="font:16px/1.7 system-ui,'Microsoft JhengHei',sans-serif;max-width:560px;margin:48px auto;padding:0 16px;color:#242321"><h1 style="font-size:1.25rem">讀者統計｜站主專用</h1><p>${msg}</p></body></html>`;
  return new Response(html, { status: 403, headers: secureHeaders("text/html; charset=utf-8") });
}

function secureHeaders(type) {
  return {
    "content-type": type,
    "cache-control": "no-store",
    "x-robots-tag": "noindex, nofollow",
    "referrer-policy": "no-referrer",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
  };
}
const json = (o, status) => new Response(JSON.stringify(o), { status, headers: secureHeaders("application/json; charset=utf-8") });

/* ---------------- 統計 ----------------
   只查「會影響網站怎麼改」的東西。兩個來源：
   - 造訪數、來源網站、速度：Cloudflare Web Analytics
   - 讀者做了什麼：worker/tracker.js 送到 /e/m/… 的空請求，從網站流量統計數次數（最多留 30 天） */

export function windows(range, now = Date.now()) {
  const r = range in RANGES ? range : "7d";
  const day0 = (t) => { const tw = new Date(t + TW_OFFSET); return Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), tw.getUTCDate()) - TW_OFFSET; };
  const start = r === "today" ? day0(now) : now - RANGES[r] * 3600e3;
  const span = now - start;
  const prevStart = r === "today" ? start - 24 * 3600e3 : start - span;
  return { range: r, start, end: now, prevStart, prevEnd: prevStart + span };
}

const iso = (ms) => new Date(Math.floor(ms / 1000) * 1000).toISOString().replace(".000Z", "Z");
const DEFAULT_SINCE = "2026-11-05T02:00:00Z";
const DEFAULT_EVENTS = "2026-12-24T00:00:00Z";
// Cloudflare 一次查 7 天以內比較準，所以長範圍切成每段 7 天分開查再加總；每次能查的項目數也有上限，所以分成幾個查詢。
const CHUNK = 7 * 86400e3;

export function chunks(a, b, size = CHUNK) {
  const out = [];
  for (let e = b; e > a; e -= size) out.unshift([Math.max(a, e - size), e]);
  return out;
}

export function buildQueries(env, w, tw) {
  const since = Date.parse(env.SITE_SINCE || DEFAULT_SINCE), evSince = Date.parse(env.EVENTS_SINCE || DEFAULT_EVENTS);
  const country = tw ? `, countryName: "TW"` : "";
  const rum = (a, b) => `filter: { siteTag: "${env.SITE_TAG}", bot: 0, requestPath_notlike: "/stats%", datetime_geq: "${iso(a)}", datetime_lt: "${iso(b)}"${country} }`;
  const acct = (nodes) => `{ viewer { accounts(filter: { accountTag: "${env.ACCOUNT_ID}" }) {\n  ${nodes.join("\n  ")}\n} } }`;
  const s0 = Math.max(w.start, since), p0 = Math.max(w.prevStart, since);
  const cur = s0 < w.end ? chunks(s0, w.end) : [];
  const prev = p0 <= w.prevStart + 60e3 && p0 < w.prevEnd ? chunks(p0, w.prevEnd) : [];
  const account = cur.map(([a, b]) => acct([
    `hours: rumPageloadEventsAdaptiveGroups(limit: 1000, ${rum(a, b)}, orderBy: [datetimeHour_ASC]) { count sum { visits } dimensions { datetimeHour } }`,
    `sources: rumPageloadEventsAdaptiveGroups(limit: 50, ${rum(a, b)}, orderBy: [sum_visits_DESC]) { count sum { visits } dimensions { refererHost } }`,
  ]));
  const extra = prev.map(([a, b], i) => `p${i}: rumPageloadEventsAdaptiveGroups(limit: 1, ${rum(a, b)}) { count sum { visits } }`);
  const perfStart = Math.max(s0, w.end - CHUNK);
  if (perfStart < w.end) extra.push(`perf: rumPerformanceEventsAdaptiveGroups(limit: 5, ${rum(perfStart, w.end)}) { count quantiles { pageLoadTimeP50 pageLoadTimeP90 firstContentfulPaintP50 } dimensions { deviceType } }`);

  const keep = w.end - 30 * 86400e3 + 60e3;   // 網站流量統計最多留 30 天
  const zc = tw ? `, clientCountryName: "TW"` : "";
  const zone = (nodes) => `{ viewer { zones(filter: { zoneTag: "${env.ZONE_ID}" }) {\n  ${nodes.join("\n  ")}\n} } }`;
  const node = (a, b) => (name, like, dims = "clientRequestPath", limit = 1000) =>
    `${name}: httpRequestsAdaptiveGroups(limit: ${limit}, filter: { datetime_geq: "${iso(a)}", datetime_lt: "${iso(b)}", edgeResponseStatus_lt: 400${zc}, clientRequestPath_like: "${like}" }, orderBy: [count_DESC]) { count avg { sampleInterval } dimensions { ${dims} } }`;
  const evQueries = (a, b, full) => {
    const n = node(a, b), out = [zone([n("x", "/e/m/x/%"), n("open", "/e/m/open%"), n("stay", "/e/m/stay%"), n("use", "/e/m/use%")])];
    if (full) {
      out.push(zone([n("old", "/e/v/%"), n("view", "/e/m/view%"), n("read", "/e/m/read%"), n("find", "/e/m/find/%")]));
      out.push(zone([n("pick", "/e/m/pick/%"), n("err", "/e/m/err/%"), n("dday", "/e/m/x/land/%", "datetimeHour"), n("uday", "/e/m/use1/%", "datetimeHour")]));
      out.push(zone([["dland", "x/land/%"], ["dopen", "open1/%"], ["dstay", "stay1/%"], ["duse", "use1/%"]].map(([k, l]) => n(k, "/e/m/" + l, "clientDeviceType", 5))));
    }
    return out;
  };
  const e0 = Math.max(s0, keep);
  const events = (e0 < w.end ? chunks(e0, w.end) : []).flatMap(([a, b]) => evQueries(a, b, true));
  // 跟上一期比：要整段都在新版開始收之後，而且還沒過 30 天，不然是假比較
  const canPrev = w.prevStart >= Math.max(evSince, keep);
  const evPrev = canPrev ? chunks(w.prevStart, w.prevEnd).flatMap(([a, b]) => evQueries(a, b, false)) : [];
  return { account, misc: extra.length ? acct(extra) : null, events, evPrev, canPrev, start: s0, prevStart: p0, evStart: Math.max(e0, evSince), perfStart, nPrev: prev.length };
}

async function gql(env, query, fetchImpl) {
  const r = await fetchImpl("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { authorization: `Bearer ${env.CF_API_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({ query }),
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || (j.errors && j.errors.length)) {
    const m = j && j.errors && j.errors[0] && j.errors[0].message;
    throw new Error("Cloudflare 查詢失敗：" + (m || r.status));
  }
  return j.data.viewer;
}

const dec = (s) => { try { return decodeURIComponent(s); } catch { return s; } };

// 把「網址＋次數」整理成 { land: {"yt/home": 3}, open: {...}, open1: {...} }
export function tally(rows) {
  const out = {};
  for (const r of rows) {
    const parts = String(r.dimensions.clientRequestPath || "").replace(/^\/e\/m\//, "").split("/").map(dec);
    let k = parts.shift(); if (k === "x") k = parts.shift();
    if (!k || !parts.length) continue;
    const key = parts.join("\u0001"), o = (out[k] ||= {});
    o[key] = (o[key] || 0) + r.count;
  }
  return out;
}

export async function buildStats(env, range, tw, fetchImpl = fetch, now = Date.now()) {
  if (!env.CF_API_TOKEN) throw new Error("還沒設定讀取金鑰（CF_API_TOKEN）");
  const w = windows(range, now);
  const q = buildQueries(env, w, tw);
  const acc = (x) => gql(env, x, fetchImpl).then((v) => v.accounts[0] || {}), zon = (x) => gql(env, x, fetchImpl).then((v) => v.zones[0] || {});
  const [accs, misc, evs, pev] = await Promise.all([
    Promise.all(q.account.map(acc)), q.misc ? acc(q.misc) : {}, Promise.all(q.events.map(zon)), Promise.all(q.evPrev.map(zon)),
  ]);
  const hours = accs.flatMap((a) => a.hours || []);
  const pull = (list, names) => list.flatMap((z) => names.flatMap((n) => z[n] || []));
  const sumBy = (rows, f) => { const o = {}; for (const r of rows) { const k = f(r); o[k] = (o[k] || 0) + (r.sum ? r.sum.visits : r.count); } return o; };
  const day = (r) => new Date(Date.parse(r.dimensions.datetimeHour) + TW_OFFSET).toISOString().slice(0, 10);
  const names = ["x", "open", "stay", "use", "view", "read", "find", "pick", "err"];
  const dev = (n) => sumBy(pull(evs, [n]), (r) => r.dimensions.clientDeviceType);
  // 抽樣倍率：1＝每一筆都算到，10＝十筆抽一筆再乘回來。畫面用它決定樣本夠不夠下判斷
  const si = (n) => { let c = 0, k = 0; for (const x of pull(evs, [n])) { const i = Math.max(1, (x.avg && x.avg.sampleInterval) || 1); c += x.count; k += x.count / i; } return k ? Math.round((c / k) * 10) / 10 : 1; };
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  return {
    generatedAt: new Date(now).toISOString(), range: w.range, tw,
    window: { start: iso(q.start), end: iso(w.end), requestedStart: iso(w.start), since: env.SITE_SINCE || DEFAULT_SINCE, eventsSince: env.EVENTS_SINCE || DEFAULT_EVENTS },
    visits: sum(sumBy(hours, () => "v")),
    prevVisits: q.nPrev ? Array.from({ length: q.nPrev }, (_, i) => misc[`p${i}`] || []).flat().reduce((s, x) => s + x.sum.visits, 0) : null,
    days: sumBy(hours, day), landDays: sumBy(pull(evs, ["dday"]), day), useDays: sumBy(pull(evs, ["uday"]), day),
    refs: sumBy(accs.flatMap((a) => a.sources || []), (r) => r.dimensions.refererHost || ""),
    ev: tally(pull(evs, names)), prev: q.canPrev ? tally(pull(pev, ["x", "open", "stay", "use"])) : null,
    old: Object.fromEntries(Object.entries(sumBy(pull(evs, ["old"]), (r) => r.dimensions.clientRequestPath.replace(/^\/e\/v\//, ""))).filter(([k]) => /^c-/.test(k))),
    device: { land: dev("dland"), open: dev("dopen"), stay: dev("dstay"), use: dev("duse") },
    sample: Object.fromEntries([...names, "old"].map((n) => [n, si(n)])),
    perf: (misc.perf || []).map((x) => ({ device: x.dimensions.deviceType, n: x.count, load50: x.quantiles.pageLoadTimeP50, load90: x.quantiles.pageLoadTimeP90 })),
    queries: q.account.length + (q.misc ? 1 : 0) + q.events.length + q.evPrev.length,
  };
}
