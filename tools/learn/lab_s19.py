#!/usr/bin/env python3
"""決策實驗室（site/app.js 的 LAB）：S19 的牌面和文字。改這裡再跑 python3 tools/learn/lab_s19.py。
CAST：每題的實際牌面，兩個情境各一份：[(列名, [(棋子, 星級)…] 或 [裝備 key…])]；TXT：蓋掉題目文字。"""
import json, pathlib, sys
R = pathlib.Path(__file__).resolve().parents[2] / 'site'
W = json.loads((R / 'data/s19/wiki.json').read_text()); U = {u['zh']: u for u in W['units']}
p = R / 'app.js'; s = p.read_text(); i = s.index('const LAB = ') + 12
L, n = json.JSONDecoder().raw_decode(s[i:]); Q = {q['id']: q for q in L['scenarios']}
def u(t):  # "慨影2 賽特1" → [[key, star]…]
    return [[U[x[:-1]]['key'], int(x[-1])] for x in t.split()]
IT = {'comp': 'BFSword RecurveBow NeedlesslyLargeRod TearOfTheGoddess ChainVest NegatronCloak GiantsBelt SparringGloves'.split()}
def row(label, units='', items=''): return {'t': label, **({'u': u(units)} if units else {}), **({'i': items.split()} if items else {})}
A, B = 0, 1
CAST = {
 'open-streak': [
  [row('場上', '慨影2 賽特2 卡特蓮娜1 莉莉亞1'), row('裝備', items='HandOfJustice'), row('商店對子', '卡特蓮娜1')],
  [row('場上', '尤娜拉1 塔里克1 妮可1 賽特1'), row('散件', items='TearOfTheGoddess ChainVest'), row('商店對子', '塔里克1')]],
 'interest-edge': [
  [row('場上', '莉莉亞2 凱能1 賈克斯1 希格斯1'), row('板凳', '納瑟斯1 納瑟斯1 法洛士1'), row('商店', '納瑟斯1')],
  [row('場上', '莉莉亞2 凱能1 賈克斯1 希格斯1'), row('板凳', '法洛士1'), row('商店', '路西恩1')]],
 'carousel': [[row('主C', '達瑞文1 凱莎1'), row('手上散件', items='NeedlesslyLargeRod'), row('板凳', '古拉格斯1 古拉格斯1'), row('轉盤', '古拉格斯1 雷尼克頓1 卡桑帝1')]] * 2,
 'slam': [[row('場上', '尤娜拉2 希格斯1 伊莉絲1 賽特1'), row('手上散件', items='BFSword RecurveBow'), row('合得出', items='GiantSlayer'), row('最想要', items='InfinityEdge')]] * 2,
 'streak-break': [[row('場上', '莉莉亞1 尤娜拉1 妮可1'), row('板凳', '慨影2 賽特1 凱能1')]] * 2,
 'lv6-timing': [
  [row('場上', '慨影2 賽特2 卡特蓮娜2 卡桑帝1 伊澤瑞爾1'), row('板凳', '慨影1 慨影1 卡爾瑟斯1')],
  [row('場上', '加里歐1 路西恩2 伊羅旖2 卡桑帝1 斯溫1'), row('板凳', '巴德1'), row('要找', '阿璃1 梅爾1')]],
 'bleed-out': [[row('場上', '加里歐1 卡桑帝1 路西恩1 伊羅旖1 斯溫1 巴德1'), row('板凳', '加里歐1 路西恩1')]] * 2,
 'contested': [
  [row('你', '艾希2 露璐1 安妮1'), row('另外兩家', '艾希1 艾希1'), row('你的裝', items='Deathblade InfinityEdge'), row('沒人玩', '燼1 瑟雷西1')],
  [row('你', '艾希1 艾希1 露璐1 安妮1'), row('另外兩家', '艾希2 艾希2'), row('你的裝', items='Deathblade InfinityEdge'), row('沒人玩', '燼1 瑟雷西1')]],
 'rolldown-stop': [
  [row('場上', '燼2 瑟雷西2 加里歐2 路西恩2 納瑟斯2 睿娜妲．格萊斯克2 卡桑帝1 梅爾1')],
  [row('場上', '燼1 瑟雷西1 加里歐2 路西恩2 納瑟斯2 睿娜妲．格萊斯克2 卡桑帝1 梅爾1')]],
 'roll7-or-8': [
  [row('場上', '加里歐2 卡桑帝2 斯溫2 路西恩2 伊羅旖2 維爾戈1 梅爾1'), row('要找', '阿璃1')],
  [row('場上', '加里歐1 卡桑帝1 斯溫1 路西恩1 伊羅旖2 維爾戈1 梅爾1'), row('板凳', '加里歐1 斯溫1'), row('要找', '阿璃1')]],
 'scout-position': [[row('他的主C', '歐羅拉2'), row('他會跳的', '洛克2'), row('你的主C', '燼2')]] * 2,
 'fast9': [
  [row('場上', '燼2 瑟雷西2 加里歐2 路西恩2 納瑟斯2 睿娜妲．格萊斯克2 卡桑帝2 梅爾2'), row('9 等想放', '弗拉迪米爾1')],
  [row('場上', '燼2 瑟雷西1 加里歐2 路西恩2 納瑟斯2 睿娜妲．格萊斯克2 卡桑帝1 梅爾1'), row('9 等想放', '弗拉迪米爾1')]],
}
# （題目, 欄位路徑, 新文字）
TXT = [
 ('open-streak', 'vars.0.label', '慨影、賽特二星＋一件正義手套'), ('open-streak', 'vars.1.label', '全部一星、散件很散'),
 ('open-streak', 'facts.0', '剛打完第一階段的野怪，手上就下面這些牌。'),
 ('open-streak', 'plans.1.label', '不升等、不買貴的，能贏就贏，輸了就存錢'),
 ('open-streak', 'grid.lose.0.why', '明明是連勝的牌卻不花錢，連勝容易斷，白白扣血。'),
 ('open-streak', 'grid.lose.1.why', '牌爛就不要硬花錢。不用故意把場擺空，只是不升等、不買貴的，輸了有連敗金，存下來的錢之後一次用。'),
 ('open-streak', 'grid.lose.1.flip', '輸到第四場，才乾脆連敗到底。血掉太快就提早收手，不要只剩 70 血就進第三階段。'),
 ('open-streak', 'follow.q', '你已經連敗四場，下一場的對手剛好是全場最弱的，放滿可能會贏。你怎麼做？'),
 ('open-streak', 'follow.opts.0.fb', '都輸四場了，再輸下去連敗金只會更多。這時候贏一場，前面的血就白扣了。除非血已經危險，不然先不要斷。'),
 ('open-streak', 'takeaway', '2-1 先看牌：強就拚連勝，爛就省錢。不用為了連敗故意擺爛場，連輸四場了才輸到底。'),
 ('interest-edge', 'vars.0.label', '第三隻納瑟斯，買了直接合二星'), ('interest-edge', 'vars.1.label', '第一隻路西恩，之後可能用得到'),
 ('interest-edge', 'facts.1', '板凳上有一張完全用不到的一費牌：法洛士。'),
 ('interest-edge', 'plans.2.label', '先賣板凳的法洛士，再買'),
 ('interest-edge', 'grid.swap.0.why', '賣法洛士拿回 1 金，買完剛好 20。納瑟斯二星有了，利息也沒掉。'),
 ('carousel', 'facts.0', '你在玩達瑞文凱莎，手上有巨型魔棒，差一個反曲弓就能合出凱莎的鬼索。'),
 ('carousel', 'facts.1', '轉盤上有一隻你有對子的古拉格斯，但牠帶的散件你用不到。'), ('carousel', 'facts.2', '也有一隻帶反曲弓的雷尼克頓，那隻牌你用不到。'),
 ('slam', 'facts.0', '你有暴風之劍跟反曲弓，合得出巨人殺手，場上的尤娜拉用得上。'),
 ('slam', 'facts.1', '你最想要的是無盡之刃，還差一個沒看到的格鬥手套。'),
 ('slam', 'plans.0.label', '現在就合巨人殺手，給尤娜拉'), ('slam', 'plans.1.label', '留著，等格鬥手套合無盡'), ('slam', 'plans.2.label', '不給輸出，想辦法做一件防裝給前排'),
 ('slam', 'grid.tank.0.g', 'bad'),
 ('slam', 'grid.tank.0.why', '前排有裝也能幫你贏，但暴風之劍＋反曲弓做不出防裝。等防裝散件來，這幾場連勝就斷了。'),
 ('slam', 'grid.tank.0.flip', '手上是鎖子甲＋巨人腰帶就不一樣，直接合日炎斗篷給前排。'),
 ('slam', 'grid.tank.1.why', '一樣是現在就想變強，連敗的時候不需要。何況這兩個散件也做不出防裝。'),
 ('lv6-timing', 'vars.0.label', '賭慨影三星（一費）'), ('lv6-timing', 'vars.1.label', '爵士阿璃，要找四費主C'),
 ('lv6-timing', 'facts.2', '5 升 6 要 20 經驗，花下去會掉一兩格利息。'),
 ('lv6-timing', 'grid.up.0.why', '一費在 5 等有 45%，升 6 剩 30%。你要的慨影三星會越來越難追。'),
 ('lv6-timing', 'grid.slow.1.why', '你要的是四費的阿璃，5 等抽到四費只有 2%。留在 5 等 D 只是在買你不需要的低費牌。'),
 ('lv6-timing', 'follow.opts.1.fb', '「順便 D」最花錢。6 等抽到四費只有 5%，你 D 掉的是之後上 8 的錢。'),
 ('bleed-out', 'facts.1', '有兩組對子：加里歐、路西恩（場上、板凳各一張）。'),
 ('bleed-out', 'facts.2', '你原本的計畫是存到 4-1 升 7 再 D（6 升 7 要 36 經驗）。'),
 ('contested', 'sub', '按一圈看場，發現有兩家跟你一樣在追艾希。'),
 ('contested', 'facts.0', '你在玩艾希露璐，要追艾希三星，已經做了死神之刃、無盡之刃。'),
 ('contested', 'facts.1', '古典燼沒人在玩，燼吃的裝跟艾希一樣。'),
 ('contested', 'vars.0.label', '你艾希二星了，他們還是一星'), ('contested', 'vars.1.label', '他們二星了，你只有一對'),
 ('contested', 'plans.1.label', '換去古典燼，裝備照用'),
 ('contested', 'grid.stay.0.why', '你領先，該換的是他們。二費每隻 25 張，追三星要 9 張，只夠兩家追到，最慢的那家會落空。'),
 ('contested', 'grid.stay.0.flip', '另外兩家也追上二星、還都不換，牌會越來越難抽，就要重新算。'),
 ('contested', 'grid.stay.1.why', '三家追同一隻、你又最慢。25 張不夠三家分，落空的就是你。硬玩通常是三家一起掉到後面。'),
 ('contested', 'grid.move.0.why', '你領先還先讓，有點可惜。古典燼也能玩，但燼是四費，要等 8 等才好找。'),
 ('contested', 'grid.move.1.why', '死神之刃、無盡之刃直接給燼用，牌又沒人搶。越早換損失越小，這就是看場的目的。'),
 ('contested', 'grid.move.1.flip', '血已經很低、撐不到 8 等找燼，就要另外找一套更快成型的。'),
 ('contested', 'grid.rush.0.flip', '他們自己換掉不搶了，就照節奏慢慢 D。'),
 ('rolldown-stop', 'facts.0', '你玩古典燼，升 8 之後開始 D，現在剩 30 金。'),
 ('rolldown-stop', 'vars.0.label', '燼二星、瑟雷西二星都到手了'), ('rolldown-stop', 'vars.1.label', '燼跟瑟雷西都還是一星'),
 ('roll7-or-8', 'facts.0', '你玩爵士阿璃，還沒抽到阿璃。四費的機率 7 等 10%，8 等 30%。'),
 ('roll7-or-8', 'facts.1', '7 升 8 要 60 經驗，你已經有 20，還要花 40 金。'),
 ('roll7-or-8', 'grid.save8.0.why', '場上撐得住就不要急。8 等抽到四費的機率是 7 等的三倍，同樣的錢中阿璃的機會高很多。'),
 ('roll7-or-8', 'grid.roll7.0.flip', '你的主C 其實是三費，那 7 等有 43%，就是該 D 的等級。'),
 ('roll7-or-8', 'grid.lv8now.0.why', '升了 8 只剩 10 金可以 D，多一隻人口而已。場上本來就穩的話，不差這一回合。'),
 ('roll7-or-8', 'grid.lv8now.1.why', '多一個人口有幫助，但只剩 10 金 D 不出什麼。沒中的話會卡在 8 等沒錢。'),
 ('scout-position', 'facts.0', '全場最強的那家玩兔牛，主C 歐羅拉放在後排角落。'),
 ('scout-position', 'facts.1', '他的洛克打起來在你的左邊，技能會傳送到 4 格內最遠的敵人身邊。'),
 ('scout-position', 'facts.2', '你的主C 燼現在站左下角，剛好在洛克那一側。'),
 ('scout-position', 'plans.0.label', '完全針對他：燼換到另一個角落，離洛克遠一點'),
 ('scout-position', 'plans.2.label', '不動，反正一直都站這一邊'),
 ('scout-position', 'grid.safe.1.why', '不知道打誰的時候，主C 一樣站後排角落、前排主坦擋在同一側，先求不被秒。'),
 ('scout-position', 'grid.still.0.why', '燼就站在洛克傳送得到的那一側，等於送給他。十秒夠你換到另一個角落。'),
 ('scout-position', 'grid.still.1.why', '主C 站角落沒錯，但永遠站同一邊，別人看一眼就知道怎麼針對你。至少左右要換。'),
 ('scout-position', 'follow.q', '你在倒數五秒把燼換到右邊角落，結果他最後一秒也把洛克換到右邊。'),
 ('scout-position', 'takeaway', '主C 都站後排角落。人少就針對最強的那家選左右，人多就先擺穩，不要每場都站同一邊。'),
 ('fast9', 'facts.0', '8 升 9 要 68 經驗，你已經有 24，還要花 44 金，升完剩 16 金。'),
 ('fast9', 'facts.1', '9 等多一個人口，五費的機率從 3% 變 15%。'),
 ('fast9', 'vars.0.label', '燼、瑟雷西都二星，裝也齊了'), ('fast9', 'vars.1.label', '瑟雷西還是一星，前排一碰就倒'),
 ('fast9', 'grid.nine.0.why', '場已經完整了，再 D 也只是小補。升 9 去找弗拉迪米爾這種五費，才是從前四變前二的方法（他要先解鎖：8 等、最前面兩排只放 1 隻）。'),
 ('fast9', 'grid.fix8.1.why', '先把瑟雷西補到二星。前排站得住，燼才有時間打。這比升 9 急。'),
 ('streak-break', 'facts.2', '同場有人已經連勝四場，打你一次扣很多。'),
 ('streak-break', 'grid.keep.0.flip', '這場輸了血會掉到 70 以下，就不要再送了。'),
 ('streak-break', 'takeaway', '連敗是拿血換錢。連輸四場了才輸到底，進第三階段就收。'),
 ('streak-break', 'confirm', '連敗收手的時間點，巧克力平常教的是「3-1 就收」還是「看血量（例如 70 以下）」？目前寫的是第三階段開始收、輸了會低於 70 就提早收。'),
 ('slam', 'vars.1.label', '已經連敗四場，這幾場確定要輸'),
 ('slam', 'grid.hold.1.why', '反正要輸，散件先留著，等確定玩什麼再合。'),
 ('slam', 'grid.tank.1.flip', '決定收手、開始贏的那一回合，手上有防裝散件再合。'),
 ('rolldown-stop', 'grid.stop.1.g', 'bad'),
 ('rolldown-stop', 'grid.stop.1.why', '4-2 只剩 58 血，主C、主坦還一星，停下來就是連輸。這時候每回合都要擺得出最強的場。'),
 ('rolldown-stop', 'grid.stop.1.flip', '血還有 80 以上，才有本錢停下來存兩回合再 D。'),
 ('rolldown-stop', 'grid.zero.1.flip', '血低於 60 又沒有對子，再一次 D 完前先想好哪幾隻可以先頂著打。'),
 ('rolldown-stop', 'grid.ten.1.why', '給自己最後一個額度，中了最好，沒中就把手上最強的牌放滿先打。比 D 到 0 安全。'),
 ('roll7-or-8', 'grid.save8.0.flip', '4-2 血掉到 60 以下就不要再存，當回合升 8 把場擺到最強。'),
 ('roll7-or-8', 'grid.save8.1.why', '每場掉十幾滴，存兩回合就是少三十滴。等你升 8，只剩三十滴上下在 D。'),
 ('roll7-or-8', 'follow.q', '你決定存到 8 等。結果下一場輸了，被扣 14 滴。'),
 ('fast9', 'grid.fix8.0.why', '已經完整的場再 D，能進步的不多。8 等的四費陣容不追三星，錢拿去升 9 比較有用。'),
 ('fast9', 'grid.fix8.0.flip', '血很低、這回合輸了會出事，才留 8 等補前排。'),
 ('interest-edge', 'grid.skip.0.flip', '幾乎沒有。就算這回合不想贏，二星也是先買起來放板凳。'),
 ('interest-edge', 'grid.skip.1.flip', '這張確定在你要玩的陣容裡、同場又有人在搶，就先賣法洛士再買。'),
 ('interest-edge', 'grid.buy.1.flip', '那張是你這場一定會用、同場又有人在搶的牌，才值得。'),
 ('interest-edge', 'grid.buy.0.why', '二星就是戰力，1 金利息換一隻二星划算。但你明明可以不掉利息的。'),
 ('bleed-out', 'grid.roll.1.why', '這回合打野怪不扣血。同樣的錢留到下回合升 7 再 D，好抽很多。'),
 ('scout-position', 'vars.0.label', '剩 3 個人，下一場八成就是打他'),
]
# 回合、等級、血量跟著情境走（沒寫的照 stats）
STV = {
 'carousel': [{'stage': '2-4', 'level': 4, 'hp': 82}, {'stage': '2-4', 'level': 4, 'hp': 100}],
 'slam': [{'stage': '2-2', 'hp': 100}, {'stage': '2-6', 'hp': 76}],
 'streak-break': [{'stage': '2-6', 'level': 4, 'hp': 78}, {'stage': '3-3', 'level': 5, 'hp': 60}],
 'bleed-out': [{'stage': '3-5'}, {'stage': '3-7'}],
 'scout-position': [{'stage': '6-1', 'hp': 28}, {'stage': '5-1', 'hp': 40}],
}
for q, path, v in TXT:
    o = Q[q]; ks = path.split('.')
    for k in ks[:-1]: o = o[int(k)] if isinstance(o, list) else o[k]
    k = ks[-1]; k = int(k) if isinstance(o, list) else k
    assert (k in o) if isinstance(o, dict) else k < len(o), (q, path); o[k] = v
def jc(o):  # 「主 C」統一寫「主C」
    if isinstance(o, str): return o.replace('主 C', '主C').replace('站主確認：', '')
    if isinstance(o, list): return [jc(x) for x in o]
    return {k: jc(x) for k, x in o.items()} if isinstance(o, dict) else o
L['scenarios'] = [jc(q) for q in L['scenarios']]
for q in L['scenarios']:
    q['cast'] = CAST[q['id']]
    if q['id'] in STV: q['stv'] = STV[q['id']]
L['version'] = 'lab-s19-19.2b'; L['labels']['pick'] = '巧克力會這樣選'
s = s[:i] + json.dumps(L, ensure_ascii=False, separators=(',', ':')) + s[i + n:]
p.write_text(s); print('ok', len(L['scenarios']))
