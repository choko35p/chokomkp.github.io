# 「攻略」頁的分類表（站主 2026-12-29「網站上的攻略要去哪裡找，好難找，你全部重新整理設計一下，好好去學習怎麼分類」）
# 照「玩家現在想解決什麼」分，不照來源（快報、教學庫…）分。每篇一個主分類，可以再掛副分類。
# 新的快報文章：在文章 dict 裡直接寫 cat="aug/one" 或 cat="comp/qiyana"，可以加 also=["econ/streak"]；不用改這個檔。沒寫的 build.py 會照種類和陣容猜，並在畫面印出來要你確認。
CATS = [  # 代號, 名稱, 一句話（給人看的）, 色, 小標（代號, 名稱, 搜尋時也算數的字）
 ("play", "這版玩什麼", "先練哪幾套、開局看到什麼走哪套", "konjo", [("pick", "先練哪幾套", "推薦 新手 上手"), ("hand", "開局看手上的牌決定", "起手 走哪套 轉不轉 散件"), ("early", "前期留誰", "過渡 打工 一階段"), ("list", "各家 T 表", "t表 強度表 排行 梯度"), ("view", "高手怎麼看這版", "版本答案 改版")]),
 ("comp", "陣容怎麼打", "一套一套找，從開局打到成型", "kaki", []),
 ("tempo", "連勝、連敗、賣血", "前面該贏還是該輸，輸了怎麼救", "suou", [("streak", "連勝、連敗怎麼選", "空城 開門 爬分 上分 穩定 節奏"), ("sell", "賣血之後怎麼救", "賣血 回血 殘血 翻盤"), ("pro", "看高手怎麼過", "直播 思路")]),
 ("econ", "存錢、升等、抽牌", "錢什麼時候花，花到哪裡停", "karashi", [("money", "利息、省錢", "經濟 運營 吃利息"), ("level", "什麼時候升等", "升8 升9 快九 拉等 經驗"), ("roll", "抽牌、追三星", "大d d牌 賭狗 賭牌 慢d 梭哈 all in"), ("contest", "有人跟你搶", "同行 撞車 被搶 卡牌")]),
 ("aug", "增幅怎麼選", "銀、金、稜鏡整張表，單張怎麼玩", "fuji", [("list", "整張表直接查", "增幅排行 銀色 金色 稜鏡 彩色"), ("think", "三選一怎麼想", "選增幅"), ("one", "拿到這張怎麼玩", "")]),
 ("item", "裝備、神器", "合什麼、給誰、神器怎麼挑", "asagi", [("list", "整張表直接查", "神器排行 光裝 聖光 坦裝"), ("slam", "散件怎麼合", "合裝 選秀 鐵砧"), ("who", "裝給誰、怎麼配", "出裝 帶裝")]),
 ("pos", "站位、看對手", "坦和主C 站哪，看別人看什麼", "matsuba", [("place", "站哪裡", "擺位 角落 前排 後排"), ("scout", "看對手", "偵查 看別人")]),
 ("mech", "機制、機率", "傷害、機率、解鎖怎麼算", "sumi", [("unlock", "解鎖", "斯米奇 七費 解牌"), ("rule", "規則和數字", "牌庫 機率表 扣血 魔力"), ("tip", "容易漏掉的細節", "小技巧 冷知識")]),
]
# 陣容分組：代號, 名稱, 頭像, T 度表上的陣容（第一個有評級的拿來顯示評級、連過去）
G = [
 ("qiyana", "KDA姬亞娜", "Qiyana", ["s19pbe_renegade_graves__qiyana", "s19pbe_renegade_graves__qiyana__renegade_emblem"]),
 ("kayle", "迅捷凱爾", "Kayle", ["s19_too_fast_kayle", "s19_too_fast_kayle__fx_omx4g51y0"]),
 ("vayne", "葛汎、射手汎", "Vayne", ["s19_full_rock_music_idol__fx_omx5wfkwc", "s19_full_rock_music_idol", "custom19_mx8yldm1"]),
 ("draven", "達瑞文凱莎", "KaiSa", ["s19_league_of_draaaaven", "s19_league_of_draaaaven__illbeats_emblem"]),
 ("cow", "兔牛", "Alistar", ["s19pbe_aurora_locke"]),
 ("yuumi", "金絲貓", "Yuumi", ["s19pbe_encore_yuumi", "s19pbe_encore_yuumi__jazz_emblem"]),
 ("ionic", "離子吉茵珂絲", "Jinx", ["s19_full_ionic_spark", "custom19_mxiivena", "s19_full_ionic_spark__ionicspark_emblem"]),
 ("ahri", "爵士阿璃、狸貓", "Ahri", ["s19pbe_choreo_ahri_nidalee__ahri__fx_omx5t6opu", "s19pbe_choreo_ahri_nidalee__ahri"]),
 ("alune", "心鋼阿璃（亞盧妮）", "Alune", ["custom19_mx886aoh"]),
 ("gufeng", "古風", "Xayah", ["s19_monkey_kong"]),
 ("classic", "古典", "Jhin", ["s19_classic_jhin", "s19_classic_jhin__classical_emblem"]),
 ("jax", "賈克斯", "Jax", ["s19_edm_jax_reroll", "s19_edm_jax_reroll__bodyguard_emblem"]),
 ("senna", "True Damage", "Senna", ["s19_true_damage_special_casout_375__senna", "s19_true_damage_special_casout_375__truedamage_emblem", "s19_true_damage_special_casout_375__senna__truedamage_emblem"]),
 ("akali", "爵士阿卡莉", "AkaliTrueDamage", []),
 ("heart", "7心鋼", "Aphelios", ["custom19_mxprstiv", "custom19_mxprstiv__heartsteel_emblem"]),
 ("morde", "殺五社魔鬥凱薩", "Mordekaiser", ["s19_mordekaiser_pentakill", "s19_too_fast_kayle__pentakill_emblem"]),
 ("malz", "馬爾札哈三星", "Malzahar", ["s19_do_it_malzahar__reroll", "s19_do_it_malzahar__reroll__prodigy_emblem"]),
 ("bard", "爵士巴德", "Bard", ["s19_tempo_bard"]),
 ("ashe", "艾希露璐", "Ashe", ["s19_ashcrocodile_reroll", "s19_ashcrocodile_reroll__beach_emblem"]),
 ("beach", "海灘葛雷夫", "Graves", ["s19_beach_graves", "s19_beach_graves__beach_emblem"]),
 ("zeri", "婕莉菲艾", "Zeri", ["s19_legndary_zeri_flex", "s19_legndary_zeri_flex__swift_emblem"]),
 ("yasuo", "殺戮犽宿犽凝", "Yasuo", ["s19pbe_slayer_yasuo_yone"]),
 ("jug", "六重裝", "Taliyah", ["s19pbe_juggernaut_mundo__juggernaut_emblem"]),
 ("vlad", "爵士弗拉迪米爾", "Vladimir", []),
 ("other", "沒什麼人玩的打法", "Pyke", []),
 ("build", "盤怎麼組", "Garen", []),
]
# 玩家的簡稱（搜尋用）
NICK = {"qiyana": "kda 賭姬亞娜", "senna": "td 真傷 姍娜 犽宿兌現", "akali": "td 快速九 九爵士 阿卡莉", "cow": "歐羅拉 亞歷斯塔 牛頭", "yuumi": "悠咪 吉茵珂絲 貓", "ionic": "離子 5離子 7離子 歐羅拉", "ahri": "狐狸 悠咪", "alune": "亞盧妮貓",
        "gufeng": "剎雅 悟空", "classic": "燼 瑟雷西", "jax": "六保鑣 瑟菈紛", "heart": "亞菲利歐 心鋼", "morde": "五殺 魔鬥", "malz": "巴龍 不世之才", "beach": "海灘", "zeri": "95 九五", "yasuo": "六殺戮 犽凝", "draven": "illbeats 伊羅旖 凱莎", "vayne": "派克 葛雷夫 四射手", "kayle": "迅捷 希格斯", "vlad": "血鬼"}
# id → "主分類/小標" 後面可以接副分類。陣容類的小標＝上面的分組代號
T = {
 # ---- 戰棋快報
 "news/artifact-pick": "item/who", "news/by-first-item": "play/hand item/slam", "news/heartsteel-aphelios": "comp/heart", "news/mobile-tier": "play/list",
 "news/comeback-story": "aug/one", "news/td-eight-loss": "comp/senna", "news/hanon-tips": "mech/tip", "news/ionic-7-to-5": "comp/ionic", "news/trickshot-vayne": "comp/vayne",
 "news/jazz-jinx-shyvana": "comp/yuumi", "news/open-fort-kennen": "tempo/streak play/early", "news/gufeng-four": "comp/gufeng", "news/kaisa-gold-blade": "comp/draven item/who",
 "news/baron-malzahar-game": "comp/malz", "news/jazz-yuumi-ahri": "comp/ahri", "news/jazz-truedamage": "comp/akali", "news/draven-kaisa": "comp/draven", "news/jazz-akali-three-td": "comp/akali",
 "news/jax-level-five-patience": "comp/jax econ/roll", "news/gamblers-blade": "aug/one comp/morde", "news/true-damage-sona-value": "comp/senna", "news/truedamage-senna": "comp/senna",
 "news/scout-three-rounds": "pos/scout", "news/ionic-jinx-stay-seven": "comp/ionic", "news/hydra-kaisa": "comp/draven item/who", "news/mordekaiser": "comp/morde", "news/opener-signals": "play/hand",
 "news/prismatic-augments": "aug/list", "news/ahri-to-nidalee-rich": "comp/ahri", "news/pentakill-augment": "comp/morde aug/think", "news/aphelios-one-star-first": "comp/heart", "news/zeri-value": "comp/zeri",
 "news/bunny-vayne-or-kayle": "play/hand play/list", "news/td-three-emblems": "comp/senna", "news/vayne-comeback": "comp/vayne tempo/sell", "news/otp-truedamage-nine": "comp/akali",
 "news/qiyana-ksante-positioning": "pos/place comp/qiyana", "news/tank-items-192": "item/list", "news/illaoi-platinum": "comp/draven", "news/studyhall-economy": "econ/money play/view",
 "news/annie-invest": "aug/one comp/ashe", "news/dig-on-this-lucian": "aug/one comp/bard", "news/tank-items-core": "item/list", "news/cooking-pot-jax": "comp/jax item/who", "news/shikamadoka-winpatch": "play/view tempo/streak",
 "news/cow-bunny-swap-three": "comp/cow", "news/radiant-items": "item/list", "news/silver-augments": "aug/list", "news/beach-emblem-rakan": "comp/beach", "news/kayle-ziggs-four": "comp/kayle",
 "news/slayer-yasuo-yone-six": "comp/yasuo", "news/gold-augments": "aug/list", "news/yuumi-six-juggernaut": "comp/jug", "news/frodan-tier-192b": "play/list", "news/illaoi-vow-quest": "aug/one comp/draven",
 "news/pain-into-passion": "aug/one comp/senna", "news/tips-192b": "mech/tip", "news/opener-by-components": "play/hand item/slam", "news/heartsteel-rakan": "comp/heart", "news/jazz-vladimir-smeech": "comp/vlad",
 "news/setsuna-winstreak": "tempo/streak comp/yuumi", "news/trait-ladder-nine": "aug/one econ/contest", "news/expedition-qiyana": "comp/qiyana aug/one", "news/ahri-yuumi-or-alune": "comp/ahri comp/alune",
 "news/tpc1-lessons": "play/view comp/classic", "news/aurora-alistar": "comp/cow", "news/early-units-tier": "play/early", "news/fast9-gwen": "comp/ionic econ/level", "news/dpei-four-comps": "play/pick",
 "news/jax-mosh-pit": "aug/one comp/jax", "news/classical-level-nine": "comp/classic", "news/rakan-items": "item/who", "news/ap-flex-five-costs": "comp/other", "news/contested-math": "econ/contest",
 "news/kayle-without-yorick": "comp/kayle", "news/three-coaches-comps": "play/list", "news/artifact-32-holders": "item/list", "news/six-reroll-comps": "play/pick econ/roll", "news/kda-qiyana": "comp/qiyana",
 "news/stand-united-front": "aug/one pos/place", "news/emblem-classical-vayne": "comp/vayne", "news/kiyoon-qiyana-ten": "comp/qiyana", "news/board-strength": "comp/build play/view", "news/ahri-alune-rakan": "comp/alune",
 "news/truedamage-to-vi": "comp/zeri comp/senna", "news/otp-vladimir-thresh": "comp/vlad", "news/otp-taliyah-yuumi": "comp/jug",
 "news/otp-graves-no-vayne": "comp/other", "news/otp-ten-players": "comp/other", "news/note-stay-8-or-9": "econ/level", "news/note-aurora-spark": "comp/cow",
 # ---- 高手思路
 "study/stable": "tempo/streak play/early", "study/comeback": "tempo/sell", "study/stage": "tempo/sell", "study/wasian": "tempo/pro comp/draven", "study/compare": "tempo/pro",
 "study/k3soju": "tempo/pro econ/level", "study/dishsoap": "tempo/pro econ/money", "study/setsuko": "tempo/pro econ/roll", "study/robinsongz": "tempo/pro", "study/wasian-tl": "tempo/pro comp/draven econ/contest",
 # ---- S19 攻略
 "s19/s19-first-week": "play/pick play/hand", "s19/s19-unlock": "mech/unlock", "s19/s19-traits-emblem": "comp/build", "s19/s19-seven-cost": "comp/build mech/unlock", "s19/s19-reroll": "econ/roll", "s19/s19-items": "item/who",
 "s19/gufeng-xayah": "comp/gufeng", "s19/classical-jhin": "comp/classic", "s19/ionic-jinx": "comp/ionic", "s19/rock-vayne": "comp/vayne", "s19/malzahar-baron": "comp/malz", "s19/bodyguard-annie": "comp/jax",
 "s19/jazz-jinx-yuumi": "comp/yuumi", "s19/jazz-aurora": "comp/cow", "s19/jazz-zeri-95": "comp/zeri", "s19/ashe-lulu": "comp/ashe",
 # ---- 高手教學庫
 "book/b1-two-star": "play/early", "book/b2-items": "item/who", "book/b3-econ": "econ/money", "book/b4-position": "pos/place", "book/b5-one-comp": "play/pick", "book/g1-five-questions": "comp/build pos/place",
 "book/g2-level-2-1": "econ/level", "book/g3-augments": "aug/think", "book/g4-components": "item/slam", "book/g5-rolldown": "econ/roll", "book/g6-reroll-check": "econ/roll", "book/g7-position-2": "pos/scout",
 "book/d1-count-gold": "econ/money", "book/d2-level-roll-math": "econ/level", "book/d3-component-outs": "item/slam", "book/d4-three-slots": "item/who", "book/d5-augment-payoff": "aug/think",
 "book/d6-reroll-backward": "item/slam econ/roll", "book/d7-position-scout": "pos/scout", "book/d8-route-by-conditions": "play/hand", "book/m1-fast9": "econ/level", "book/m2-reroll-level": "econ/roll",
 "book/m3-augment-gold": "aug/think", "book/m4-item-fit": "item/who", "book/e1-level8-math": "econ/level", "book/e2-count-pool": "econ/contest",
 # ---- 機制與攻略
 "guide/allin-low-hp": "tempo/sell econ/roll", "guide/streak": "tempo/streak", "guide/interest-stage2": "econ/money", "guide/roll-right-level": "econ/roll", "guide/level-even-xp": "econ/level", "guide/fast8": "econ/level",
 "guide/reroll1-noxp": "econ/roll", "guide/reroll2-32": "econ/roll", "guide/roll-earlier-contested": "econ/contest", "guide/no3star-nonmain": "econ/roll", "guide/carry-corner": "pos/place", "guide/tank-same-side": "pos/place",
 "guide/shred-same-side": "pos/place", "guide/kill-squishies": "pos/scout", "guide/stack-3": "item/who", "guide/max3-components": "item/slam", "guide/slam-51": "item/slam", "guide/one-shred": "item/who",
 "guide/one-antiheal": "item/who", "guide/2star-1cost": "item/who play/early", "guide/avoid-contest": "play/hand econ/contest", "guide/scout-next": "pos/scout",
 "mech/player": "mech/rule", "mech/shop": "mech/rule econ/roll", "mech/battle": "mech/rule", "mech/stats": "mech/rule", "mech/roles": "mech/rule", "mech/items": "mech/rule", "mech/aug": "mech/rule aug/think", "mech/unlock": "mech/unlock",
}
# 快報裡只是預告、完整版在別處的，不重複列
SKIP = {"news/stable-climb": "study/stable", "news/pro-notes-wasian": "study/wasian"}
# 每一類最前面放哪幾篇（重點優先）；沒列的照日期、播放排
TOP = {
 "play": ["s19/s19-first-week", "news/by-first-item", "news/frodan-tier-192b", "news/early-units-tier"], "comp": [],
 "tempo": ["study/stable", "study/comeback", "study/stage"], "econ": ["news/contested-math", "news/note-stay-8-or-9", "book/g5-rolldown"],
 "aug": ["news/gold-augments", "news/silver-augments", "news/prismatic-augments", "book/g3-augments"], "item": ["news/artifact-32-holders", "news/tank-items-192", "news/radiant-items", "book/g4-components"],
 "pos": ["news/scout-three-rounds", "book/b4-position", "book/d7-position-scout"], "mech": ["news/tips-192b", "s19/s19-unlock", "mech/battle"],
}
