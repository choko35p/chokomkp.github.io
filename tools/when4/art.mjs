// 快報 roll-41-or-42 的數字（跟 site/app.js 的 when4Sim 同一段程式）：node tools/when4/art.mjs a|b|c|d
import fs from "node:fs"; import url from "node:url"; import path from "node:path";
const src = fs.readFileSync(path.join(path.dirname(url.fileURLToPath(import.meta.url)), "../../site/app.js"), "utf8"), i0 = src.indexOf("  function when4Sim("), f = new Function(src.slice(i0, src.indexOf("\n  }\n", i0) + 5) + ";return when4Sim")();
const D = { have: 1, tank: 0, g1: 50, ex: 7, riv: 1, rivE: 0, oth: 5, othE: 0 }, N = 100000, P = (x) => (x * 100).toFixed(1);
const q = (t, o, w = [1, 2]) => console.log(t, w.map((k) => { const r = f({ ...D, ...o }, k, N); return `${["", "4-1", "4-2", "4-2晚"][k]}: 主C${P(r.c)} 都${P(r.both)} 看到${P(r.see)}`; }).join(" | "));
const J = { a: () => { q("基本", {}, [1, 2, 3]); q("同行 4-1 先抽", { rivE: 1 }); }, b: () => { for (const r of [0, 2, 3]) q("同行" + r, { riv: r, oth: 6 - r }); q("同行 3 都 4-1", { riv: 3, rivE: 3, oth: 3 }); }, c: () => { for (const e of [0, 3, 5, 10]) q("多" + e + "金", { ex: e }, [2]); q("沒有其他 84", { oth: 0 }); }, d: () => { q("只有同行抽完", { oth: 0 }, [3]); q("只有 84 抽完", { riv: 0 }, [3]); for (const h of [0, 2]) q("手上" + h + "張", { have: h }); } };
J[process.argv[2] || "a"]();
