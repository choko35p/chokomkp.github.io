import { verifyAccess, buildStats, windows, chunks, tally } from "./index.js";
import { readFileSync } from "node:fs";
import worker from "./index.js";
import { generateKeyPairSync, createSign } from "node:crypto";
let ok=0, bad=0; const t=(name,c)=>{ if(c){ok++;} else {bad++; console.log("FAIL",name);} };

// JWT
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" };
const b64u = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
const mk = (payload, key = privateKey, kid="k1") => { const h=b64u({alg:"RS256",kid}), p=b64u(payload); const s=createSign("RSA-SHA256").update(`${h}.${p}`).sign(key).toString("base64url"); return `${h}.${p}.${s}`; };
const env = { ACCESS_TEAM: "choko", ACCESS_AUD: "AUD1", ACCOUNT_ID:"A", ZONE_ID:"Z", SITE_TAG:"S", CF_API_TOKEN:"x", ASSETS:{ fetch: async()=> new Response("asset") } };
const certFetch = async (u) => { t("certs url", u === "https://choko.cloudflareaccess.com/cdn-cgi/access/certs"); return new Response(JSON.stringify({ keys: [jwk] })); };
const now = Date.now()/1000;
const good = { aud: ["AUD1"], exp: now + 600, iss: "https://choko.cloudflareaccess.com", email: "me@x" };
const req = (tok, cookie) => new Request("https://chokomkp.com/stats", { headers: { ...(tok ? { "cf-access-jwt-assertion": tok } : {}), ...(cookie ? { cookie } : {}) } });
t("good", (await verifyAccess(req(mk(good)), env, certFetch)).ok === true);
t("cookie", (await verifyAccess(req(null, "a=1; CF_Authorization=" + mk(good)), env, certFetch)).ok === true);
t("no token", (await verifyAccess(req(null), env, certFetch)).why === "login");
t("wrong aud", (await verifyAccess(req(mk({ ...good, aud: ["X"] })), env, certFetch)).ok === false);
t("expired", (await verifyAccess(req(mk({ ...good, exp: now - 5 })), env, certFetch)).ok === false);
t("wrong iss", (await verifyAccess(req(mk({ ...good, iss: "https://evil.cloudflareaccess.com" })), env, certFetch)).ok === false);
const other = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
t("forged sig", (await verifyAccess(req(mk(good, other)), env, certFetch)).ok === false);
t("tampered", (await verifyAccess(req(mk(good).replace(/\.[^.]+\./, "." + b64u({ ...good, email: "evil" }) + ".")), env, certFetch)).ok === false);
t("alg none", (await verifyAccess(req(b64u({alg:"none",kid:"k1"})+"."+b64u(good)+"."), env, certFetch)).ok === false);
t("setup missing", (await verifyAccess(req(mk(good)), { ...env, ACCESS_AUD: "" }, certFetch)).why === "setup");
t("spoofed email header only", (await verifyAccess(new Request("https://chokomkp.com/stats",{headers:{"cf-access-authenticated-user-email":"me@x"}}), env, certFetch)).ok === false);

// routing (no access configured → 403, never data)
const r1 = await worker.fetch(new Request("https://chokomkp.com/stats"), { ...env, ACCESS_TEAM: "" });
t("403 when not set up", r1.status === 403 && /還沒設定好/.test(await r1.text()));
const r2 = await worker.fetch(new Request("https://chokomkp.com/stats/api?range=today"), { ...env, ACCESS_TEAM: "" });
t("api 403", r2.status === 403);
const r3 = await worker.fetch(new Request("https://chokomkp.com/"), env);
t("other paths go to assets", (await r3.text()) === "asset");
const r4 = await worker.fetch(new Request("https://chokomkp.com/statsx"), env);
t("statsx is asset", (await r4.text()) === "asset");

// windows / chunks
const N = Date.parse("2026-11-05T13:30:00Z");
const w = windows("today", N); t("today start TW midnight", new Date(w.start).toISOString() === "2026-11-04T16:00:00.000Z");
t("prev yesterday", new Date(w.prevStart).toISOString() === "2026-11-03T16:00:00.000Z" && w.prevEnd === N - 86400e3);
t("chunks 30d", chunks(0, 30*86400e3).length === 5 && chunks(0,30*86400e3)[0][0] === 0);

// buildStats with fake GraphQL
const calls = [];
const row = (path, count) => ({ count, avg: { sampleInterval: path.includes("/e/v/") ? 10 : 1 }, dimensions: { clientRequestPath: path } });
const fake = async (u, init) => {
  const q = JSON.parse(init.body).query; calls.push(q);
  t("auth header", init.headers.authorization === "Bearer x");
  const z = {};
  if (q.includes("/e/m/open%")) { z.x = [row("/e/m/x/land/yt/home", 5), row("/e/m/x/sec/%E6%A3%8B%E7%9B%A4", 2)]; z.open = [row("/e/m/open1/c-a", 3), row("/e/m/open/c-a", 1)]; }
  if (q.includes("/e/v/%")) z.old = [row("/e/v/c-a", 9), row("/e/v/tierlist", 4)];
  if (q.includes("uday:")) z.uday = [{ count: 2, dimensions: { datetimeHour: "2026-12-30T17:00:00Z" } }];
  if (q.includes("dland:")) z.dland = [{ count: 5, dimensions: { clientDeviceType: "mobile" } }];
  if (q.includes("zones(")) return new Response(JSON.stringify({ data: { viewer: { zones: [z] } } }));
  if (q.includes("hours:")) return new Response(JSON.stringify({ data: { viewer: { accounts: [{ hours: [{ count: 10, sum: { visits: 4 }, dimensions: { datetimeHour: "2026-12-30T17:00:00Z" } }], sources: [{ count: 3, sum: { visits: 3 }, dimensions: { refererHost: "" } }] }] } } }));
  return new Response(JSON.stringify({ data: { viewer: { accounts: [{ p0: [{ count: 2, sum: { visits: 1 } }], perf: [] }] } } }));
};
const e3 = { ...env, EVENTS_SINCE: "2026-12-24T00:00:00Z" }, N2 = Date.parse("2026-12-31T00:00:00Z");
const d = await buildStats(e3, "7d", true, fake, N2);
t("visits", d.visits === 4 && d.prevVisits === 1);
t("events tallied", d.ev.land["yt\u0001home"] === 5 && d.ev.sec["棋盤"] === 2 && d.ev.open1["c-a"] === 3 && d.ev.open["c-a"] === 1);
t("old counts only comps", d.old["c-a"] === 9 && !("tierlist" in d.old));
t("sample rate", d.sample.open === 1 && d.sample.old === 10);
t("day is Taiwan day", d.days["2026-12-31"] === 4 && d.useDays["2026-12-31"] === 2);
t("no fake comparison before new events", d.prev === null);
t("country filter", calls.every((q) => q.includes('ountryName: "TW"')));
t("comparison once a full earlier week exists", (await buildStats(e3, "7d", true, fake, Date.parse("2027-01-08T00:00:00Z"))).prev.open1["c-a"] === 3);
calls.length = 0;
const d30 = await buildStats(e3, "30d", false, fake, Date.parse("2027-02-10T00:00:00Z"));
t("30d stays under free subrequest limit", d30.queries === calls.length && d30.queries < 45);
t("no TW filter", !calls.some((q) => q.includes('"TW"')));
t("bad path ignored", Object.keys(tally([row("/e/m/x", 1), row("/e/m/open/%E6%A", 1)])).join() === "open");
let err = null; try { await buildStats(e3, "7d", true, async () => new Response(JSON.stringify({ errors: [{ message: "bad" }] })), N2); } catch (e) { err = e.message; }
t("gql error surfaced", /bad/.test(err || ""));
let e2 = null; try { await buildStats({ ...env, CF_API_TOKEN: "" }, "7d", true, fake, N2); } catch (e) { e2 = e.message; } t("no token msg", /金鑰/.test(e2 || ""));
const hit = async (p) => (await worker.fetch(new Request("https://chokomkp.com" + p), env)).status;
t("event 204", await hit("/e/m/x/sec/%E6%A3%8B%E7%9B%A4") === 204 && await hit("/e/m/open1/c-s19-edm-jax-reroll") === 204);
t("junk 404", await hit("/e/m/") === 404 && await hit("/e/m/a/b/c/d/e") === 404);
t("old format still accepted", await hit("/e/v/c-s19-edm-jax-reroll") === 204);
// 接線還在不在：網站重新建置很容易把這兩處蓋掉，蓋掉統計就全空
const S = (p) => readFileSync(new URL("../site/" + p, import.meta.url), "utf8");
t("theme.js 有載入 /e/t.js", S("theme.js").includes("/e/t.js"));
t("app.js 有把動作放進 __ckq", S("app.js").includes("window.__ckq.push([kind, key])"));
// 12/30 20:43 有一次推送用舊的 style.css，把單場分析的排版整段蓋掉，正式站文章變成沒排版的清單
t("單場分析的排版還在（style.css＋app.js）", [".nw-hps", ".nw-wl li", ".nw-tb", ".nw-bds ul", ".kr-tb", ".kd > li"].every((x) => S("style.css").includes(x)) && ["nw-hp", "nw-wl", "nw-bds"].every((x) => S("app.js").includes(x)));
t("產生檔是最新的", JSON.parse(S("../worker/page.js").split("export default ")[1].replace(/;\s*$/, "")) === S("../worker/stats.html") && JSON.parse(S("../worker/tracker.gen.js").split("export default ")[1].replace(/;\s*$/, "")) === S("../worker/tracker.js"));
console.log("ok", ok, "fail", bad); process.exit(bad ? 1 : 0);
