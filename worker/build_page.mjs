// 把 stats.html、tracker.js 包成字串給 Worker 用（Worker 直接 import）。改完任何一個都要執行：node worker/build_page.mjs
import { readFileSync, writeFileSync } from "node:fs";
const dir = new URL(".", import.meta.url);
for (const [from, to] of [["stats.html", "page.js"], ["tracker.js", "tracker.gen.js"]]) {
  const src = readFileSync(new URL(from, dir), "utf8");
  writeFileSync(new URL(to, dir), `// 由 build_page.mjs 從 ${from} 產生，請改 ${from}\nexport default ` + JSON.stringify(src) + ";\n");
  console.log(to, src.length);
}
