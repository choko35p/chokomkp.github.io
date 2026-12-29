# 攻略頁（#guides）

站主 2026-12-29：「網站上的攻略要去哪裡找，好難找，你全部重新整理設計一下，好好去學習怎麼分類還有網頁設計跟平面設計」

- 照「玩家現在想解決什麼」分八類，不照來源（快報、教學庫…）分。每篇一個主分類、最多兩個副分類。
- 分類表：`topics.py`。CATS＝八類和小標（第三欄是搜尋時也算數的玩家說法）、G＝陣容分組、T＝每篇放哪、SKIP＝只是預告不重複列的、TOP＝每類最前面放哪幾篇。
- `python3 tools/guides/build.py` → `site/data/s19/guides.json`。news、study、zine、guide 的 build.py 跑完會自動跑；全站目錄 `site/all/` 也照這份分類排。
- 快報新文章直接在文章裡寫 `cat="comp/qiyana"`、`also=["aug/one"]`，不用改 topics.py。沒寫的會先猜，並印出來要你確認。
- 規則：標題開頭是增幅或神器名的放 aug／item，開頭是陣容或棋子名的放 comp，另一邊放副分類。小標少於 2 篇就併掉，八類不要再加。
- 畫面在 `site/app.js` 的「攻略（#guides…）」那段（`GU`、`guRow`、`guCat`…），樣式在 `site/style.css` 最後面「攻略頁」。一篇一行，不要改回大圖卡片牆。
- 預覽站檔案數滿了，資料放在 `data/s19/wiki.json` 的 `guides19`。
