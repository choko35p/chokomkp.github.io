# 機制與攻略頁（site/guide/）

站主 2026-12-15：「TFTips 攻略指南這裡邊有很多資訊，還有戰鬥機制甚麼的，那種東西都整理好放到我的網站上然後標註出處，可以把資訊整理成更易懂的形式，圖文並茂」「PBE 的更新資訊也要另外找個地方標出來，然後每天檢查，不要花太多 token」

- 內容：`content_tips.py`（攻略觀念 22 條）、`content_mech.py`（遊戲機制 8 節）、`content_pbe.py`（測試服改動）。全部是用自己的話重寫，數字照 TFTips，每條標出處。跟巧克力打法不同的地方寫在 `choko`（站主選「照寫並加巧克力的做法」）。
- 建置：`python3 tools/guide/build.py site` → `site/guide/data.json`。棋子、裝備、羈絆名稱一律從本站 S19 名稱表拿；`content_pbe.py` 的名字跟名稱表不一樣會直接停（站主：名稱不能自己翻）。
- 頁面：`site/guide/index.html`（樣式寫在裡面）、`site/guide/guide.js`。預覽站 512 檔上限，預覽站的導覽連到正式站這頁（app.js 的 sitePath）。

## 每天檢查測試服（排程工作照這個做）

目標是省 token：沒變的日子只動一個小檔。

1. 內建瀏覽器打開 `pbe_state.json` 的 `url`（TFTips 測試服頁），等 2 秒。
   - 頁面 404、或首頁 `https://tftips.app/zh-tw/patches` 已經有更新的測試服版本（例如 19.3）→ 走「換版本」。
2. 把 `pbe_extract.js` 整段貼進 javascript_tool 執行，但**只回傳** `{hash, counts, n}`（在最後加 `.then(r => ({hash: r.hash, counts: r.counts, n: r.n}))`，或先存到 `window.__R` 再取），不要把 entries 整份印出來。
3. hash 跟 `pbe_state.json` 一樣 → 只改 `site/guide/pbe-check.json` 的 `checkedAt`（台灣時間 `YYYY-MM-DD HH:MM`）和 `pbe_state.json` 的 `checkedAt`，commit「測試服每日檢查：沒變」，推上去。結束。
4. hash 不一樣 → 這時才把 entries 拿出來（`window.__R.entries`），跟 `content_pbe.py` 逐項對：新增、數字變了、拿掉的都改進 `content_pbe.py`（寫法照原本：棋子／裝備／羈絆用本站名稱表的名字，數值 1／2／3 星用 `/` 分開，增幅說明用自己的話）。
   `python3 tools/guide/build.py site`，本機開 `site/guide/#pbe` 桌機和 390 寬各看一次，更新 `pbe_state.json`（hash、counts、checkedAt、changedAt）和 `pbe-check.json`（changed: true），commit 寫清楚改了哪幾項，推上去。
5. 換版本：測試服版本上正式服了（TFTips 首頁不再標「測試服」）→ 頁面最上面寫「19.x 已經上正式服，改動看首頁改動一覽」，不要刪資料；有新的測試服版本就換 `url`、`patch`，重做 `content_pbe.py`。
6. 推完等 Workers Builds 成功、chokomkp.com 抓到新檔才算完成。對話裡用一兩句台灣繁體中文告訴站主結果（沒變就說沒變）。
