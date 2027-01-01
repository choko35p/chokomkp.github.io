# 巧克力MKP的戰棋研究室

聯盟戰棋選陣速查與陣容研究：https://chokomkp.com/

網站檔案在 `site/`，部署在 Cloudflare Workers（`wrangler.jsonc`）。

這個專案只放公開的網站檔案；研究資料與工具不在這裡。

## 站主專用讀者統計（/stats）

- `worker/`：只處理 `https://chokomkp.com/stats`，其他網址照舊直接給 `site/` 的靜態檔案。
- 數字是打開頁面時直接向 Cloudflare 查的（Web Analytics＋網站流量），不存任何讀者資料。
- 兩道鎖：Cloudflare Access（只放行站主信箱）＋程式再驗一次 Access 通行證。`ACCESS_TEAM`、`ACCESS_AUD` 空白時一律不給看。
- 讀取金鑰放在 Cloudflare 後台的密鑰 `CF_API_TOKEN`（權限：Account Analytics 讀取、Zone Analytics 讀取），不要寫進這個專案。
- 改畫面：編輯 `worker/stats.html` 後執行 `node worker/build_page.mjs`；測試：`node worker/test.mjs`。
- 推網站檔案時，不要刪掉 `worker/`，也不要拿掉 `wrangler.jsonc` 裡的 `main`、`run_worker_first`、`vars`。

## 快取設定（site/_headers）

- `site/_headers` 讓圖示、字型留在讀者的瀏覽器裡，回訪時不用重新下載。推網站檔案時請保留這個檔案。
- 圖示記 1 天（換圖最慢隔天生效）；字型記 30 天；`data/`、`app.js`、`style.css`、`index.html` 不受影響，每次都會拿最新的。

## 讀者互動紀錄（/e/，2026-12-24 重做）

- 站主 12/24：「你重新設計一下蒐集數據的網站，想想那些是對修改網頁真的重要的數據」。只收看了會知道要改哪裡的；瀏覽器、國家、每小時造訪、S18／S19 分開算都拿掉。
- `worker/tracker.js` 是讀者瀏覽器裡那支程式，對 `/e/m/<做了什麼>/…` 送空請求，Worker 回 204，不存東西，次數從 Cloudflare 網站流量統計算。沒有 cookie、沒有讀者編號。改完 `tracker.js` 或 `stats.html` 都要跑 `node worker/build_page.mjs`、`node worker/test.mjs`。
- **重建網站時這三行不能弄丟**（弄丟統計就全空，`worker/test.mjs` 會擋前兩個）：`site/theme.js` 最後面載入 `/e/t.js` 那段、`site/app.js` 的 `track()` 把動作放進 `window.__ckq`、`site/learn/index.html` 的 `/e/t.js`。
- 首頁新增或改名區塊（`section.block` 的 id）、工具網址（#…）時，`worker/stats.html` 的 `BLOCK`、`VIEW` 名稱表要補。
- 首頁不再經過 Worker，免費次數（一天 10 萬）用完時網站照常開，只是少記。
- 站主開過 `/stats` 的裝置記 `choko-stats-off=1`，不送紀錄。
- 分得出來源的連結：網址加 `?f=yt`、`ytlive`、`shorts`、`threads`、`bio`、`discord`。
- `/e/v/<#後面>` 是 11/23～12/24 的舊格式，統計頁只拿它補「陣容打開次數」。

## S19 裝備改動區（2026-11-24）

- 站主 11/24：「s19甚麼時候偷改裝備我都不知道」→「放到正式網上面，弄一區固定的」。
- S19 首頁 T 表下面一區「S19 裝備改動」，導覽列多一個「裝備改動」（只有 S19 有）。
- 資料：`site/data/s19/item-changes.json`（手動整理，**建置不會產生**）；程式：`site/app.js` 的 `renderItems19()`，CSS 在 `style.css` 的「S19 裝備改動」。
- **重建網站時要保留**：換 `site/` 前先把 `site/data/s19/item-changes.json` 留下來；`app.js` 用建置版時要把 `renderItems19` 和導覽那一行補回去。
- 分組：官方每天公告沒寫的（S18 正式服 vs S19 PBE 遊戲資料比對）／PBE 第 N 天有公告的（Truexy 改動圖）／只改說明文字。之後 PBE 再改裝備，照日期加一組。

## 2026-11-25 S18→S19 改動區擴大、布蕾爾併進維爾戈、預覽站新手教學

- 站主 11/25：「反正只要s18到s19有改的東西都要寫出來不管是不是偷改」，範圍選「裝備＋增幅＋系統」。
  - `site/data/s19/item-changes.json` 改成分頁格式（tabs：系統／裝備／增幅），每列有公告的標日期（ann），沒標＝沒公告。導覽列改叫「S19 改動」。
  - 裝備、增幅：S18 正式服（MetaTFT TFTSet18_latest）vs S19 PBE（TFTSet19_pbe）逐項比 curveTable；系統：攻略網（tftflow、senseos、elo-boost）整理的 PBE 資料。
  - **預覽站放不下新檔（512 檔上限）**：同一份資料放在預覽站 `data/s19/wiki.json` 的 `changes19`，`renderItems19` 找不到 item-changes.json 會改讀 wiki.json。
- 站主 11/25：「布雷爾跟賭維爾戈不是同一套嗎為甚麼你分成兩套了」→ `s19_the_blood_hunter_briar`（殺戮布蕾爾）併進 `s19_viego_flex_with_friends`（殺戮維爾戈）：場次分佈相加重算均名／前四／勝率（189 場），對戰紀錄合併取最新 20 場，舊網址用 `aliases` 轉過去，其他陣容指向布蕾爾的轉陣拿掉。**之後重算 S19 T 表要保持合併**（兩套的對局都是維爾戈三星＋布蕾爾三星）。
- 站主 11/25：「為甚麼我預覽網站不能開新手教學」→ 預覽站沒有 `learn/`、`trials/`（512 檔上限），點了 404。`app.js` 加 `sitePath()`：不在 chokomkp.com 時這兩個連到正式站、開新分頁；正式站照舊相對路徑。

## 每篇文章自己的網址、全站目錄（2026-12-24）

- 站主 12/24：讓 Google 找得到。原本文章都藏在 #後面，搜尋引擎只看得到幾個目錄頁。
- `tools/share/articles.py` 產生 `site/a/<代號>/`（每篇自己的標題、說明、全文，打開就是原本的文章畫面）、`site/all/`（全站目錄）、`site/sitemap.xml`。`tools/news/build.py`、`tools/zine/build.py`、`tools/share/build.py` 最後會自動跑。
- **文章有改時，`site/a/`、`site/all/`、`site/sitemap.xml`、`site/_redirects`（有收掉文章才會有）要一起提交**。整站換 `site/` 時不能刪掉 `a/`、`all/`、`c/`。
- 快報、S19 攻略、教學庫的文章代號不能重複。

## 25 套陣容照檢查清單改盤（2026-12-24 下午）

- 站主同意「陣容檢查」清單（按不改的：KDA姬亞娜、好運95），清單和理由在專案文件「照檢查清單改25套」。棋盤、裝備、「怎麼玩」、解鎖斯米奇區一起改；5離子、古風用他 06:27 自己存的盤。
- `formulas[].hide`：場數太少的公式收起來（目前只有迅捷凱爾的迅捷葛雷夫），app.js 的 formulasOf 會濾掉。

## 2026-12-24 傍晚：預覽站新功能一次上線（站主「好了把新做的所有東西都上正式站」）

- 新頁：拿到轉職玩什麼（#emblem）、強勢期（#power）、裝備加成計算器（#itemlab）。陣容頁新區：有轉職的盤、上限怎麼做、這套是 84 還是 95、每件裝加多少。
- 資料：`site-data.json` 的 `comps[].t5`；`wiki.json` 的 `lab`、`power`（重建 wiki.json 會蓋掉，要再放一次）。拿到轉職的盤在 app.js 的 `EMBB`（棋盤有改要重算，算的程式在私人備份，不放這裡）。
- 四套只差上限的陣容用 app.js 的 `MERGE19` 併掉；`tools/share/build.py` 會照著不出頁面，並在 `site/_redirects` 把舊網址轉過去。整站換 `site/` 時不能刪 `_redirects`。
- 以正式站為準、沒有從預覽站拿的：陣容名稱、評級、小百科技能數字（預覽站的安妮、賈克斯還是 19.2B 削弱前）、表格。

## 羈絆加多少、兩隻比輸出（2026-12-27）

- 站主 12/27：「我的裝備加成計算器，還想要羈絆能加多少輸出，還想要兩個角色開甚麼羈絆然後去比較輸出」＋貼阿璃／悠咪的討論：「模擬器想辦法要能解決我們討論的這個問題」。
- `#itemlab?m=tr`、`#itemlab?m=vs`，程式在 `site/app.js`：`lbOut`（打木樁）、`CKFront`＋`CKHIT`（打一整排：溢傷、削抗、清前排）、`drawTraitLab`、`drawVersus`、`lbRowFight`。設定全部寫在網址裡（`lbEnc`、`lbOpt`）。
- `wiki.json` 的 `lab` 多了 `abs`、`absT`、`absF`、`absn`、`absf`（每隻實戰校正）和 `pos`（對主坦／對弱邊實戰）。**重建 wiki.json 或重算 lab 時要一起放回去**；平衡調整改到技能「打幾下、打幾隻」要改 `CKHIT`。
- 2026-12-28（站主「illbeats你要讓我可以調，其他的你再檢查一下」「模擬的對手盡量是版本的陣容，不要打弱邊」）：羈絆細節都能調（`lbAdj`，存在 `S.cx`）；`CKFront` 的對手改成 T 度表 S、A 級主圖（`lbMeta`、`lbFoe`），血量雙抗先用實戰 `lab.foe`，沒有才用模擬。`lab.absF` 已照新對手重校，**重建 wiki.json 要把 `foe`、`absF` 一起放回去**。

## 爵士汎換成逆命斯米奇、站主自己的對戰紀錄（2026-12-30）

- 站主：「爵士汎換成這個版」（快報 tf-smeech-nine 那張盤）→ `custom19_mx8yldm1` 9 等盤、推薦裝、怎麼玩、解斯米奇、有轉職的盤（EMBB）、對戰紀錄一起換。戰績用 MetaTFT（逆命、斯米奇、汎、斯溫、加里歐都到齊），評級 B 是舊版算的，下次重抓再算。`wiki.json` 的 power 沒有這一套（舊盤算的，拿掉了），下次重算補。
- 離子吉茵珂絲歐羅拉：副C 是歐羅拉，關第二副C（站主：「副c是歐羅拉」）。重抓時不要又照帶裝場數排回關。
- **站主自己的對戰紀錄一律要收**：巧克力35p#meow1、#meow2（meow3～5 分數還不高，先不收）。cases.json 裡 `own: true`，排最前面、不受「同一位高手最多 2 場」限制；有直播存檔的附 `replay`（YouTube 連結＋秒數＝開場時間－開播時間，開場＝match_timestamp－game_duration），rp.json 也加。

## 增幅圖上色

- `site/icons/s19/items.webp` 只要換過，就跑一次 `python3 tools/aug_tint.py`，把新的 `augs-*.webp` 一起提交（`--check` 可以檢查有沒有漏）。
- 不要再用 `background-blend-mode`＋`filter` 在網頁上現場上色：iPhone 會整格不畫，增幅圖變空框（站主 2026-12-31）。

## 為什麼上不去分（2027-01-01）

> 15:03 起最前面改成「上分速度差在哪」，說明在 `tools/coach/README.md`。下面是改之前的紀錄。

- 站主 1/1 02:38：「如果我只有這些問題為什麼我上不去分…你都有查清楚嗎」→ #coach 最前面重做。
- 站主 1/1 03:16、03:17：「三階段多拿只有好處沒有壞處為什麼要改…要去分析數據後面為什麼會發生、影響是什麼、怎麼改，而不是只是讓我的行為跟數據一樣」→ 四件砍成兩件（換裝、第二張），每件寫發生什麼、為什麼會這樣、虧在哪、怎麼改；查不到虧在哪的（板凳多留、上 9、連輸還存錢、少賭牌）放進不用改的表。規則在 `tools/coach/README.md` 最上面。

## 神器・光裝排行（2027-01-01 起自己一頁）

- `#arts`、`#rads`（`app.js` 的 `renderArts`），`?c=<陣容網址名>` 直接開某一套。資料照舊：`artifacts19`、`arts19`（site-data）和 `data/s19/radiants.json`。
- 入口有四個，改版面時不能弄丟：選單第二格、首頁 `.hq-go`、陣容頁標題下面 `.djump`、陣容頁推薦裝下面 `.dart`。
- 陣容頁推薦裝下面那排、「神器光裝」分頁、排行頁選了陣容之後，三個地方的順序都從 `arRows()` 同一份資料來。
