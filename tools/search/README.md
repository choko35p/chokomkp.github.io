# 搜尋找不到的字、讀者統計每日改進

站主 2027-01-01：「你每天都要去看看找不到的這些你要想辦法處理，要改進的東西你也都要改進然後跟我講改了甚麼」

## 讀數字（Cloudflare 連接器，不用登入 /stats）
zone 層級沒有權限，用 accounts 查 `httpRequestsAdaptiveGroups`，filter 帶 `clientRequestHTTPHost:"chokomkp.com"`、`clientRequestPath_like`，一次最多查一天，要看幾天就分幾次。`execute` 帶 truncate:false。
- 找不到的字 `/e/m/find/none/%`，找得到的 `/e/m/find/ok/%`
- 程式出錯、檔案讀不到 `/e/m/err/%`
- 首頁各塊滑到／點 `/e/m/x/see/%`、`/e/m/x/click/%`（分母 `/e/m/x/home/all`，三分之一抽樣）
- 陣容打開／看滿 20 秒／拿去用 `open%`、`stay%`、`use%`（帶 1 的是那次造訪第一次，兩種要加起來）；整頁 `view%`、`read%`
- 名稱對照：worker/stats.html 的 BLOCK、VIEW。count 是估計值，avg.sampleInterval 大於 1 代表有抽樣。

## 處理一個字
1. `python3 tools/search/check.py 字1 字2 …` 看首頁、速查、全站搜尋現在各給什麼（要先 `cd site && python3 -m http.server 8123`）。
2. 找不到，或找到的東西不對，就改 site/app.js：
   - 棋子、羈絆、裝備、神器的別名：`NICK19`（國服名、簡稱；先查證是在講哪一個，不要猜）
   - 頁面的別稱：`PAGEW`
   - 同音字：`HOMO`；後面多打的字：`fdTails`；黏在一起的詞：`fdWords`；l 和 I：`fdEl`
   - 站上真的沒有的內容：值得寫就記進 words.json 的 votes，三次以上再做
3. 改完跑 `python3 tools/search/check.py --all`：正式名稱都要找得到自己（被併掉的陣容名除外：5離子、心鋼慨影、好運95、四殺戮犽宿犽凝），done 裡的字都不能退回找不到。
4. words.json 記下來。看不懂的放 ask，問站主一次就好，不要每天重問。

## 2027-01-01 修過的坑
統計以前看畫面上有沒有「找不到」三個字，文章介紹裡剛好有這三個字也被算進去（雙胞胎、殺戮、反曲弓），已改成只看那一行提示。12/24～1/1 的「找不到」有一部分是假的。
- 晚上又修一個：用注音選字選到一半，站內搜尋還沒開始找，統計就先記成「找得到」（竹弓）。改成選完字才記。12/31 深夜～1/1 21 點的「找得到」有一部分不準，「找不到」會漏。
- app.js 一打開會比對「瀏覽器存著的那份」和網站上的版本，不一樣就重整一次。之後「檔案改版後一天以上還有舊程式的錯」應該變少；改版前就存著的舊分頁不會馬上消失。
- 1/1 09:18 有一次第 200 行 name.replace 讀不到名字，全站每頁跑過、按鈕按過都重現不出來，先加了防呆（沒名字就留空白，不會整頁壞掉）。再出現要查是誰給了空的棋子代號。
