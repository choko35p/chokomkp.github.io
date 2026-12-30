"""「該學誰」的文字。數字改了要一起改：kit.json 的 choko、spencer、junglebook1、marcelp…"""
WHO = dict(id="who", kind="cmp", tone="suou", cat="tempo/pro", also=["play/view", "econ/level"], heads=["瑟菈紛", "賈克斯", "阿璃"], name="該學誰", who="50 位高手，12/18～12/30", date="2026-12-30",
  title="學誰的節奏，學誰的陣容", dek="節奏、升等、選增幅、陣容、平均名次放在同一頁，每一位都跟巧克力比。選兩位就能並排看。",
  gist=["選陣容大家差不多，差在同一套打得好不好。ShacoTFT、Spencer、eusouolucas、Quintanilha、Deisik 這五位，平均下來比大師以上好半名左右",
        "巧克力三階段贏得比他們多，掉在五階段：贏 43%，大師以上贏 50%。先看 Spencer、junglebook1 五階段怎麼接",
        "跟高手差最多的是很少打追三星的陣容：KDA姬亞娜、瑟菈紛賈克斯、達瑞文凱莎加起來才 9 場，高手有四分之一的場在打"],
  pairs=[dict(t="4-1 領先，後面守不住", x="巧克力 4-1 開始的血、三階段贏的場都比他們多，五階段反過來。Spencer、junglebook1 前面沒有比較好，5-1 多半還停在 8 等，五階段贏五成多。", tempo=["spencer", "junglebook1"], comps=[["spencer", "s19pbe_aurora_locke"], ["toontv", "s19_full_rock_music_idol"]]),
         dict(t="想把追三星的陣容補起來", x="一次練一套就好。先挑這三套裡你最常拿到開局的那一套，看會打的人幾時停下來抽。", tempo=["spencer", "kurumx"], comps=[["darthnub", "s19_edm_jax_reroll"], ["kurumx", "s19pbe_renegade_graves__qiyana"], ["shoma", "s19_league_of_draaaaven"]]),
         dict(t="照現在的習慣，只換陣容", x="MarcelP 的節奏跟巧克力最像：4-1 都存六十幾金，4-2 才上 8。照他的打法不用重學，把爵士阿璃練好就有用。", tempo=["marcelp"], comps=[["marcelp", "s19pbe_choreo_ahri_nidalee__ahri"], ["quintanilha", "s19pbe_choreo_ahri_nidalee__ahri"]]),
         dict(t="想看中文實況", x="天晴哈嚕嚕場數最多，KDA姬亞娜打了 46 場，順的、不順的開局都看得到。小露四成的場都是 7心鋼。", tempo=["haruru"], comps=[["haruru", "s19pbe_renegade_graves__qiyana"], ["xiaolu", "custom19_mxprstiv"]])],
  secs=[dict(h="怎麼算的", b=[
    ["p", "同一套比別人：把他每一場的名次，減掉大師以上玩同一套的平均。這樣才不會因為他剛好打強勢陣容就看起來很會。寫「不像運氣」的，是扣掉誤差還是比較好。這五位是從 52 位裡挑出來的，裡面還是可能有一位是手氣好。"],
    ["p", "節奏：Spencer、junglebook1、MarcelP、Kurumx、Cambulee、Bosso 有完整的逐回合紀錄，33 到 158 場。其他人沒有紀錄，是一場一場看直播存檔，讀畫面上的等級、錢、輸贏，每人 3 到 19 場，不到 8 場的只列數字、不說差在哪，只能看方向。剩多少錢讀起來比較不準，差幾金不用理。"],
    ["p", "追三星跟打 84 的節奏本來就不一樣，直接比會比錯。所以每個人先跟大師以上玩同一套的比，看他快多少、慢多少，再全部換算成打 84 的樣子。「走 84 幾-幾升等」是他真的走 84 的那些場。"],
    ["p", "增幅：看直播存檔認的。Spencer、MarcelP 沒有公開的存檔，看不到增幅。"],
    ["links", [["#coach", "巧克力復盤", "自己的優勢和要改的"], ["#pros-vids", "影片和直播存檔", "照高手、照平台找"], ["#power", "強勢期", "每一套哪個階段最強"]]]])],
  src="名次、陣容：12/18～12/30 的積分場。大師以上：陣容平均是 12/18～12/26 的 81,976 場，節奏是 12/18～12/30 有逐回合紀錄的 3,386 場。差別只是打法不同，不一定是他贏的原因。")
