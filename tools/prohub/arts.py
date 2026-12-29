"""比較頁：上分效率、打法、節奏、國服雲弈盃。數字從 stats.json 來；前 12 位／後 12 位的陣容比較是同一批場次另外算的（FAST）。"""
# 陣容：前 12 位佔比、平均、場數；後 12 位佔比、平均、場數；大師以上平均
FAST = [["s19_too_fast_kayle", .123, 3.93, 163, .104, 4.27, 147, 4.17], ["s19pbe_renegade_graves__qiyana", .117, 3.13, 155, .063, 3.77, 90, 3.76], ["s19_edm_jax_reroll", .104, 3.32, 138, .061, 4.45, 86, 4.06],
        ["s19pbe_choreo_ahri_nidalee__ahri", .098, 4.12, 130, .058, 4.22, 82, 4.30], ["s19pbe_aurora_locke", .092, 3.85, 122, .049, 4.55, 69, 4.24], ["VAYNE", .078, 3.70, 103, .098, 4.27, 139, 4.14],
        ["s19_league_of_draaaaven", .052, 3.32, 69, .075, 3.78, 106, 3.86], ["YUUMI", .051, 4.03, 68, .067, 4.77, 95, 4.33], ["APH", .045, 4.47, 59, .062, 4.98, 88, 4.50], ["s19_classic_jhin", .031, 4.39, 41, .052, 4.43, 74, 4.14]]
KS = [["wasian", "WASIAN"], ["k3soju", "k3soju"], ["dishsoap", "Dishsoap"], ["setsuko", "setsuko"], ["robinsongz", "robinsongz"]]
def arts(D, tok, ch, comp):
    p = D["p"]; pct = lambda v: round(v*100)
    byname = lambda n: next(q for r in p.values() for q, *_ in r["comps"] if comp(q) and __import__("builtins") and NM(q) == n)
    import sys; b = sys.modules["__main__"].CN
    NM = lambda q: b[q][0]
    sub = {"VAYNE": "射手汎", "YUUMI": "金絲貓", "APH": "7心鋼"}
    fast = []
    for r in FAST:
        q = r[0]; q = byname(sub[q]) if q in sub else comp(q); fast.append([q, *r[1:]])
    big = sorted((i for i, r in p.items() if (r.get("lp") or {}).get("adj") is not None and r["n"] >= 60), key=lambda i: -p[i]["lp"]["adj"])
    small = sorted((i for i, r in p.items() if (r.get("lp") or {}).get("n", 0) >= 14 and r["n"] < 60), key=lambda i: -p[i]["lp"]["e"])
    row = lambda i: [i, p[i]["lp"].get("adj"), p[i]["lp"]["e"], p[i]["lp"]["n"], [p[i]["lp"]["a"], p[i]["lp"]["b"]], p[i]["avg"], p[i]["sa"]]
    top = [i for i in big][:3]; assert top == ["shaco", "spencer", "darthnub"], top
    A = []
    A.append(dict(id="eff", cat="play/view", also=["tempo/pro"], kind="cmp", tone="suou", heads=[ch(x) for x in ("姬亞娜", "賈克斯", "凱爾")], name="上分效率比一比", who=f"{len(big)} 位高手，12/18～12/30", date="2026-12-30",
      title="誰上分最快：打的陣容少，停 8 等也守得住", dek="把每位高手 12 天的積分拿出來算，每打一場淨賺多少分，再看賺得快的人都在打什麼。",
      gist=["扣掉起點高低的影響，ShacoTFT、Spencer、DarthNub 排前三", "賺最快的 12 位，超過一半的場打同樣五套；最慢的 12 位只有三分之一", "追三星多不多、上不上 9 等，跟快慢沒什麼關係。快的人停在 8 等的場，名次也比較好"],
      secs=[
       dict(h="怎麼算", b=[["p", "每場淨分＝這 12 天漲的分數除以場數。起點低的人本來就好漲，所以多算一欄「比同起點多賺」：照這群人的平均，起點每高 500 分，每場大約少賺 1 分，扣掉以後再比。"], ["p", "「強勢陣容」是他打的場裡，本站 T 度表 S、A 級佔多少，用來看他有沒有跟著版本走。"]]),
       dict(h="排行", b=[["ptab", dict(cols=["比同起點多賺", "每場淨分", "場數", "分數", "平均名次", "強勢陣容"], fmt=["s1", "s1", "n", "ab", "f2", "pc"], key=0, rows=[row(i) for i in big], n=15)], ["note", "只排 60 場以上的。分數從大師 0 分開始算，負的就是還在鑽石。"]]),
       dict(h="快的人在打什麼", b=[["p", "前 12 位打了 1,322 場，後 12 位 1,419 場。前面五套，快的人佔 53%，慢的人佔 33%。同一套陣容差最多的是瑟菈紛賈克斯：3.32 對 4.45。"], ["fast", fast], ["p", "慢的人反而比較常打射手汎、達瑞文凱莎、金絲貓、7心鋼。這幾套本身沒有比較差，是他們打的種類比較多，分散掉了。"]]),
       dict(h="沒有差的地方", b=[["p", "追三星的場、上 9 等的場，快的人和慢的人比例幾乎一樣。所以要賭狗還是打 84，照自己習慣就好。"], ["p", "差在 8 等。停在 8 等結束的場，前 12 位平均 4.69，後 12 位 5.29。也就是抽完那一波，快的人會把二星和坦補到能守住，慢的人就一路輸掉。"], ["p", "另一個是會的陣容數量。這群人裡，隨便抽 20 場，種類打得少的人，平均漲得比較快。不是每個人都這樣，當參考。"]]),
       dict(h="場數還少，先觀察", b=[["ptab", dict(cols=["每場淨分", "場數", "分數", "平均名次", "強勢陣容"], fmt=["s1", "n", "ab", "f2", "pc"], key=0, rows=[[r[0], r[2], r[3], r[4], r[5], r[6]] for r in map(row, small)], n=12)], ["note", "不到 60 場，運氣影響很大。Dishsoap 這段只打 25 場，每場淨賺 8.4 分，方向是好的。"]]),
       dict(h="拿來用", b=[["vs2", ["照著做", "不用學"], ["先挑兩三套現在的強勢陣容練熟。8 等抽完先把坦和主C 補到二星，再想上 9。", "一天打十幾場、會二十幾套。那是全職在打的人才撐得住。"]], ["links", [["#study-style", "打法比一比", "誰愛追三星、誰愛上 9"], ["#study-tempo", "節奏比一比", "幾時升等、哪個階段贏最多"], ["#power", "強勢期", "每一套哪個階段最強"]]]])],
      end="陣容少一點，8 等守得住，分數就會動。"))
    allp = [i for i, r in p.items() if r["n"] >= 25]
    g = lambda ids: ["ptab", dict(cols=["場數", "追三星", "上 9 等", "20 場會打幾套", "平均名次"], fmt=["n", "pc", "pc", "f1", "f2"], key=None, rows=[[i, p[i]["n"], p[i]["three"], p[i]["l9"], p[i]["var"], p[i]["avg"]] for i in ids], n=9)]
    s3 = sorted((i for i in allp if p[i]["three"] >= .43), key=lambda i: -p[i]["three"]); s9 = sorted((i for i in allp if p[i]["l9"] >= .63 and p[i]["three"] < .35), key=lambda i: -p[i]["l9"])
    few = sorted((i for i in allp if p[i]["var"] and p[i]["var"] <= 10.2), key=lambda i: p[i]["var"]); many = sorted((i for i in allp if p[i]["var"] and p[i]["var"] >= 12.5), key=lambda i: -p[i]["var"])
    A.append(dict(id="style", cat="tempo/pro", kind="cmp", tone="konjo", heads=[ch(x) for x in ("瑟菈紛", "阿璃", "亞菲利歐")], name="打法比一比", who=f"{len(allp)} 位高手，12/18～12/30", date="2026-12-30",
      title="你是哪一派：追三星、上 9、專精、什麼都打", dek="找高手看，先找跟自己習慣像的。用他們的對戰紀錄分成四派，再列出跟 Dishsoap 最像的人。",
      gist=["喜歡 Dishsoap 的陣容：接著看 Cambulee、Frodan、kes", "喜歡 Dishsoap 前面先顧錢的節奏：看 junglebook1", "想打四費、又想跟分數高的人：看 ToonTV、ShacoTFT"],
      secs=[
       dict(h="打法地圖", b=[["p", "越右邊越常追三星，越上面越常打到 9 等。點名字看他的專欄。"], ["map", [[i, p[i]["three"], p[i]["l9"]] for i in allp], [D["base"]["three"], D["base"]["l9"]]]]),
       dict(h="跟 Dishsoap 像的", b=[["ptab", dict(cols=["場數", "追三星", "上 9 等", "20 場會打幾套", "平均名次"], fmt=["n", "pc", "pc", "f1", "f2"], key=None, rows=[[i, p[i]["n"], p[i]["three"], p[i]["l9"], p[i]["var"], p[i]["avg"]] for i in ("dishsoap", "cambulee", "frodan", "kes", "toontv", "deisik", "junglebook1")], n=9)],
         ["p", "比的是四件事：多常追三星、多常上 9 等、會幾套、都打哪幾套。前四位這幾項最接近。Deisik 名次好很多，陣容也像。junglebook1 是節奏像：2-5 先不升 5 等，三階段才開始贏。"], ["note", "Dishsoap 這段只有 25 場，會變。"]]),
       dict(h="追三星派", b=[["p", "四成多的場有三星主C，大師以上平均是三成。喜歡賭狗的看這幾位。"], g(s3)]),
       dict(h="上 9 派", b=[["p", "六成以上的場打到 9 等，又不常追三星。喜歡四費、五費的看這幾位。"], g(s9)]),
       dict(h="專精派", b=[["p", "隨便抽 20 場，大概看到十套左右。時間不多的人學這幾位最省力。"], g(few)]),
       dict(h="什麼都打派", b=[["p", "抽 20 場會看到十二套以上，開局拿到什麼就走什麼。要很多場數才練得起來。"], g(many)])],
      end="先找跟自己像的人，看得懂，也學得起來。"))
    tp = [i for i, r in p.items() if r.get("tp") and i != "choko"]
    import json, pathlib, statistics as sta
    GM = json.loads((pathlib.Path(__file__).resolve().parents[1]/"study/games.json").read_text())
    rows = []
    for t, i in (("w", "wasian"), ("k", "k3soju"), ("d", "dishsoap"), ("s", "setsuko"), ("r", "robinsongz")):
        G = [v for k, v in GM.items() if k[0] == t]; w = lambda q: sum(v["w"].split("|")[q].count("W") for v in G)/sum(sum(c in "WL" for c in v["w"].split("|")[q]) for v in G)
        rows.append([i, len(G), sum((v["lv"].get("2-2") or 0) >= 4 for v in G)/len(G), sum((v["lv"].get("2-5") or 0) >= 5 for v in G)/len(G), w(0), w(1), w(2), round(sta.median(v["hp"]["4-1"] for v in G if v["hp"].get("4-1") is not None)), round(sta.median(v["g"]["4-2"] for v in G if v["g"].get("4-2") is not None))])
    for i in tp: q = p[i]["tp"]; rows.append([i, q["n"], q["lv4"], q["lv5"], q["w2"], q["w3"], q["w4"], round(q["hp41"]), round(q["g42"])])
    rows.sort(key=lambda r: -r[3])
    A.append(dict(id="tempo", cat="tempo/pro", also=["econ/level"], kind="cmp", tone="matsuba", heads=[ch(x) for x in ("尤娜拉", "凱爾", "札克")], name="節奏比一比", who=f"{len(rows)} 位，有逐回合紀錄的", date="2026-12-30",
      title="幾時升等、幾時花錢，每個人差很多", dek="名次差不多的高手，前面兩個階段可以完全相反。先找一位節奏跟你一樣的。",
      gist=["k3soju、Cambulee 二階段就花錢升等", "junglebook1、WASIAN 二階段先不升，錢留到後面", "WASIAN、Spencer 三階段贏最少，四階段贏最多，靠 4-2 那一波"],
      secs=[
       dict(h="數字放在一起", b=[["ptab", dict(cols=["場數", "2-2 有 4 等", "2-5 有 5 等", "二階段贏", "三階段贏", "四階段贏", "4-1 血", "4-2 剩的錢"], fmt=["n", "pc", "pc", "pc", "pc", "pc", "n", "g"], key=2, rows=rows, base=["大師以上", 2782, .52, .50, .50, .48, .52, 64, 18], n=20)], ["note", "WASIAN、k3soju、Dishsoap、setsuko、robinsongz 是看直播錄影讀的，各 10 到 19 場；其他人是逐回合紀錄，各 32 到 45 場。血和錢是中位數。"]]),
       dict(h="先花錢的人", b=[["p", "k3soju 八成的場 2-5 就 5 等，Cambulee 也有 79%。手上有二星前排就升，搶二階段連勝。k3soju 連勝接得下去，4-1 還有 82 血；Cambulee 三階段贏 57%，四階段掉到 47%。"], ["p", "這樣打最怕花了錢又輸。二階段升等以前先看一眼：這個盤能贏幾家。"]]),
       dict(h="先存錢的人", b=[["p", "junglebook1 只有 35% 的場 2-5 有 5 等，二階段贏 43%，三階段一口氣贏到 61%。WASIAN 也一樣，二階段只贏 38%。"], ["p", "Dishsoap 在中間偏這邊：2-2 只有四成不到升 4 等，三階段贏將近七成。喜歡他的人，看 junglebook1 會很順。"]]),
       dict(h="四階段才開始贏的人", b=[["p", "WASIAN 三階段只贏 34%，四階段贏 62%；Spencer 是 46% 和 61%。Spencer 4-2 花到剩 12 金左右，一次把盤補滿。要這樣打，血要先留著，Spencer 4-1 通常還有 58 滴。"], ["links", [["#study-compare", "五位比一比", "WASIAN、k3soju、Dishsoap 的詳細版"], ["#when4", "4-1 還是 4-2 抽", "填幾家同行，幫你算"], ["#study-comeback", "賣血怎麼贏回來", "血剩多少還救得回來"]]]])],
      end="挑一種節奏，打滿十場再換。"))
    cup = sorted(D["cup"].values(), key=lambda r: r["avg"]); own = {D["cup"][str(q["cup"])]["name"]: q["id"] for q in sys.modules["people"].P if q.get("cup")}
    A.append(dict(id="cup", cat="tempo/pro", kind="cmp", tone="edo", heads=[ch(x) for x in ("索娜", "姬亞娜", "葛雷夫")], name="國服高手比一比", who="雲弈盃 S6，32 位選手", date="2026-12-30",
      title="國服沒有公開戰績，就看比賽", dek="國服查不到對戰紀錄，拿正在打的雲弈盃 S6 來看：12/26 到 12/28 搶分賽，每人 9 場左右。",
      gist=["聖天誓盟、Flancy 打最好，平均都在 2.6 以內", "有專欄的幾位：神超平均 3.89，慎獨 4.33，棄徒、紅蓮 4.56", "場數很少，拿來認識人就好，不要當成強度排名"],
      secs=[
       dict(h="32 位的成績", b=[["cup", [[r["name"], r["n"], r["avg"], r["t4"], r["win"], r.get("url"), own.get(r["name"])] for r in cup]], ["note", "資料：雲頂大數據的雲弈盃 S6 積分頁，12/29 晚上的版本。平均名次是從每場積分換算的。點直播間會到鬥魚、虎牙。"]]),
       dict(h="看不到直播怎麼辦", b=[["p", "鬥魚、虎牙的直播沒有存檔。B 站有人每天把整場錄下來，神超、棄徒、慎獨、幻滅、蒼山負雪、一方通行A 都有，已經收在他們的專欄裡。"], ["links", [["#pros-vids", "影片和直播存檔", "可以只看 B 站的"], ["#pros", "全部高手", "國服在最下面一區"]]]])],
      end="看不懂沒關係，先看他們 4-2 抽完長怎樣。"))
    return A
