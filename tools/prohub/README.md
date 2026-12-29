# 高手專區（#pros、#pros-vids、#study-<高手>、#study-eff／style／tempo／cup）

站主 2026-12-30：「就只要你算出來是高手的都要有專欄都要有影片區」「還要有個加入最愛功能」「還要去算誰上分的效率高」。

| 檔案 | 做什麼 |
|---|---|
| `people.py` | 名單。加人就加一行：id、名字、伺服器、Twitch 帳號（tw）、YouTube 頻道 ID（yt）、直播間（live）、雲弈盃號碼（cup）、B 站搜尋條件（bl＝[關鍵字, 上傳者 id, 標題要有的字]） |
| `feeds.py` | 每天跑，抓影片和直播存檔 → `site/data/s19/provids.json`。讀不到的留舊的；被擋就停那個平台，不繞過 |
| `cols.py` | 每位的專欄。英雄、裝備用 `[[歐羅拉]]`，增幅用 `[[!增幅名]]` |
| `arts.py` | 四篇比較：上分效率、打法、節奏、國服雲弈盃 |
| `stats.json` | 算好的數字（名次、積分、陣容、打法）。原始對局和計算程式不在這裡，在私人備份 |
| `build.py` | 合成 `site/data/s19/pros.json`，會拿專欄裡的數字對 stats.json，對不上就停 |

- 更新 T 度表時，`stats.json` 用新的場次重算（程式在私人備份 `pros_1230`），再改 `cols.py` 裡過時的數字、`arts.py` 的 FAST，最後跑 `build.py`、`tools/news/build.py`、`tools/share/build.py`。
- 不收啵緹、Nye。不要把遊戲 ID 寫進這個資料夾。
- 原本五位（WASIAN、k3soju、Dishsoap、setsuko、robinsongz）的長篇在 `tools/study/`，這裡只補影片、陣容、比較。
- 預覽站檔案數滿了，`pros.json`、`provids.json` 放在 `wiki.json` 的 `pros19`、`provids19`。
- 最愛存在讀者自己的瀏覽器（`choko.fav.pros`）。
