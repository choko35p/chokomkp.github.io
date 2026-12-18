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

## 每天檢查正式服（跟測試服檢查同一個排程，站主 2026-12-18「你每天都要查一下然後自動更新正式網站」）

正式服的改動放在 `site/data/s19/site-data.json` 的 `versionSummary.patchChart`（首頁「改動一覽」按鈕），棋子技能數字在 `site/data/s19/wiki.json`（小百科）。狀態記在 `live_state.json`。

1. 內建瀏覽器打開 `live_state.json` 的 `url`（Riot 官方英文版改版說明；繁中版常常晚一兩天才補中途更新），把 `live_extract.js` 貼進 javascript_tool，只回傳 `{hash, dates}`。
2. 看 TFTips `https://tftips.app/zh-tw/patches`：標「最新」的版本是不是還是 `live_state.json` 的 `patch`。
3. hash 一樣、版本也一樣 → 只改 `live_state.json` 的 `checkedAt`（跟測試服的「沒變」一起 commit）。
4. hash 不一樣（同一版的中途更新，例：19.2B）→ 照 2026-12-18 commit「19.2B（12/18 官方平衡調整）」的做法：
   - 拿 `text` 裡最新日期那一段，逐項寫成 patchChart：`patch` 下一個字母（19.2B→19.2C）、`live`「官方 M/D 公告的平衡調整」、`postedAt`、`summary`（站主口吻兩三句）、`source`（name 寫「Riot 官方 19.x 改版說明（MID-PATCH UPDATES 的 <日期>）」）、`btnSub`、`groups`（champion／trait／augment／item／fix；每項 name、unit、dir、what、from、to、more、note）。原本的 patchChart 放進 `history` 最前面（patch 寫成「19.2B（12/18 平衡調整）」、live 寫台灣日期）。
   - 名字一律用 `site/data/s19/wiki.json` 的 zh（棋子 units、羈絆 traits、增幅 augments）；裝備用 site-data 的名稱。數字照官方，舊→新。同一張卡好幾個數字：第一個放 what／from／to，其他放 more；方向跟整張卡不同的行標 dir／rowDir。
   - 小百科：wiki.json 裡那隻棋子技能說明的舊數字換成新的（字串剛好出現一次才換）。
   - 只是錯誤修正、沒有數字改動：一樣寫一版，groups 只有 fix。
5. 換了新版本（TFTips「最新」變成 19.3 之類）→ `url` 換成新版本的官方說明，照 2026-12-16 commit「19.2 改版：版本改動表換成 19.2」的做法整份換 patchChart（舊的整份收進 history），小百科有改的技能數字跟著換；測試服頁照上一節第 5 步寫「已經上正式服」。改動很多時（超過 30 項）照樣做完，不要只做一半。
6. 有改：本機開 `?s=19`，點「改動一覽」，桌機 1400 和手機 390 寬各截圖自己看過、console 沒錯誤、沒有橫向捲動；python 比對 git HEAD 只改了 patchChart 和 wiki 那幾個技能字串。更新 `live_state.json`（hash、dates、shown、patch、url、changedAt）。commit 寫清楚改了哪幾項，推上去，抓 `https://chokomkp.com/data/s19/site-data.json?v=亂數` 看到新的 patch 名稱才算上線。
7. T 度表、陣容數據不重抓（那是另外的工作），回報裡提醒站主哪幾套可能受影響。
