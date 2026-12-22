#!/usr/bin/env python3
"""邊玩邊學（site/learn/）的資料：把 S18 的 14 隻小棋池換成 S19。
棋子的技能動作、演出沿用滴答克的試煉（site/trials/data/），數字以小百科 site/data/s19/wiki.json 為準。
換季或平衡調整：改下面的對照表和 ABIL，跑 python3 tools/learn/build.py，再跑 node tools/learn/check.mjs。
關卡文字直接改 site/learn/data/lessons.json（本程式只在還是舊棋子時做一次性的替換）。"""
import json, re, pathlib, copy
R = pathlib.Path(__file__).resolve().parents[2] / 'site'
rd = lambda p: json.loads((R / p).read_text())
def wr(p, x): (R / p).write_text(json.dumps(x, ensure_ascii=False, indent=1) + '\n')
VER = 'learn-s19-19.2b'
# 舊 key → 新 key（順序不能換：固定種子的商店照順序抽）
MAP = dict(Ornn='Lillia', Leona='Kennen', Rakan='Taric', Kobuko='Sett', Xayah='Yunara', Varus='Ziggs', Shen='Nasus', Elise='Gragas',
           Alistar='Renekton', Kayle='Ezreal', LeBlanc='Lux', Rammus='KSante', Hecarim='Braum', MamaBeak='Bard')
TR = dict(Defender='Bodyguard', Rapidfire='Swiftstriker', Vanguard='Juggernaut', Brawler='Frontman')
CARRY = {'Yunara', 'Ziggs', 'Ezreal', 'Lux', 'Bard'}
U = {u['key']: u for u in rd('trials/data/units.json')['units']}; TU = rd('trials/data/units.json'); TT = rd('trials/data/traits.json'); TI = rd('trials/data/items.json')
W = {u['key']: u for u in rd('data/s19/wiki.json')['units']}

def sub(x, old, new):   # 技能步驟裡的數字：試煉是 PBE 的，換成小百科的
    s = json.dumps(x); a, b = json.dumps(old), json.dumps(new)
    assert a in s, (old, s[:200]); return json.loads(s.replace(a, b))
FIX = {
  'Lillia': [([280, 350, 550], [330, 400, 600])], 'Yunara': [([13, 20, 30], [14, 21, 33])], 'KSante': [([550, 650, 800], [600, 700, 850])],
  'Nasus': [([100, 150, 250], [100, 130, 225]), ([12.5, 17.5, 30], [10, 15, 25])], 'Gragas': [([56, 61, 68], [55, 60, 65])],
  'Ezreal': [([210, 315, 475], [200, 300, 460]), ([69.3, 103.95, 156.75], [66, 99, 151.8]), ([52.5, 78.75, 118.75], [50, 75, 115])], 'Bard': [([210, 315, 505], [265, 400, 690])],
}
PFIX = {'Kennen': [([0.05, 0.08, 0.12], [0.06, 0.09, 0.14])], 'Ziggs': [([40, 60, 90], [33, 50, 75])]}
NOTE = {'Kennen': '固定減傷換算成百分比減傷。', 'Nasus': '「迷倒」是古典樂的效果，這裡沒有古典樂。', 'Gragas': '3 星 K/DA 的加成沒做。', 'Bard': '旅人號角沒做。',
        'Taric': '「附近」算最近一位受傷的友軍。', 'Sett': '生命 +30% 只算自己本身的。', 'Lux': ''}
def desc(k):
    d = re.split(r'\n?心鋼之聲升級：', W[k]['ability']['desc'])[0].strip()
    if k == 'Bard': d = d[d.index('召喚米普'):]
    if k == 'Nasus': d = d.split('\n')[0].replace('並被迷倒', '')
    if k == 'Gragas': d = d.split('\n')[0]
    return d
units = []
for k in MAP.values():
    u = copy.deepcopy(U[k]); w = W[k]
    for a, b in FIX.get(k, []): u['ability']['steps'] = sub(u['ability']['steps'], a, b)
    for a, b in PFIX.get(k, []): u['passives'] = sub(u['passives'], a, b)
    if k == 'Nasus':   # 沒有古典樂，不做迷倒
        for x in u['ability']['steps'][0]['enemy']: x['then'] = [y for y in x['then'] if y.get('kind') != 'charm']
    st = u['stats']; st.update(hp=w['hp'][0], ad=w['ad'][0], armor=w['armor'], mr=w['mr'], range=w['range'], mana=w['mana']); st['as'] = w['as']
    u.update(zh=w['zh'], traits=[t for t in w['traits'] if t in TR.values()], lr='carry' if k in CARRY else 'tank')
    u['ability'].update(name=w['ability']['name'], desc=desc(k), simplified=NOTE.get(k, ''))
    units.append(u)
sp = copy.deepcopy(TU['sprite']); sp['src'] = '../icons/s19/champions.webp?v=1116'
wr('learn/data/units.json', dict(version=VER, note='邊玩邊學用的 S19 小棋池（14 隻，都不用解鎖）。tools/learn/build.py 產生。', starMult=TU['starMult'], sprite=sp, units=units))

# 羈絆：只留教學用的 4 個、只留這 14 隻湊得到的階段
T = {t['key']: t for t in TT['traits']}; keep = dict(Bodyguard=2, Swiftstriker=2, Juggernaut=1, Frontman=1); out = []
for k in TR.values():
    t = copy.deepcopy(T[k]); n = keep[k]
    t['breakpoints'] = t['breakpoints'][:n]; t['tiers'] = t['tiers'][:n]; t['members'] = [u['key'] for u in units if k in u['traits']]
    out.append(t)
bg, sw, ju, fr = out
bg.update(desc='全隊多 15 點護甲和魔抗，保鑣自己再多一截。', levelsText=['全隊雙抗 +15；保鑣再 +22。', '全隊雙抗 +15；保鑣再 +55。'])
sw['tiers'][1] = sub(sw['tiers'][1], 0.07, 0.08)
sw.update(desc='全隊攻速多 10%。迅捷先鋒每 2 秒再疊一層攻速，最多 5 層。', levelsText=['全隊攻速 +10%；迅捷先鋒每 2 秒再 +5%（最多 5 層）。', '全隊攻速 +10%；迅捷先鋒每 2 秒再 +8%（最多 5 層）。'])
ju['tiers'][0][0].update(min=0.18, max=0.25)
ju.update(desc='重裝戰士受到的傷害變少，血越少減越多。', levelsText=['重裝戰士減傷 18%，血越少越高，最多 25%。'])
fr.update(desc='全隊多 100 生命，主唱自己再多一截，第一次放技能後還會往上加。', levelsText=['全隊生命 +100；主唱生命 +15%，第一次放技能後變 +25%。'])
for t in out: t['simplified'] = ''
wr('learn/data/traits.json', dict(version=VER, sprite=TT['sprite'], traits=out))

# 裝備：兩件都用 S19 的
IT = {i['key']: i for i in TI['items']}; old = rd('learn/data/items.json')
tc = {c['key']: c for c in TI['components']}
old['components'] = [tc[c['key']] for c in old['components']]
old['items'] = [IT['GiantSlayer'], IT['SunfireCape']]
wr('learn/data/items.json', old)

# 規則：S19 的經驗；3 費機率照 S19，4、5 費沒有牌就併到 2 費
r = rd('learn/data/rules.json')
r['xpToNext'].update({'7': 60, '8': 68, '9': 68})
r['shopOdds'].update({'5': [45, 35, 20, 0, 0], '7': [16, 41, 43, 0, 0], '8': [15, 53, 32, 0, 0], '9': [10, 65, 25, 0, 0], '10': [5, 75, 20, 0, 0]})
wr('learn/data/rules.json', r)
for f in ('enemies', 'unlocks'):
    x = rd(f'learn/data/{f}.json'); x['version'] = VER; wr(f'learn/data/{f}.json', x)

# 關卡：一次性替換
p = R / 'learn/data/lessons.json'; s = p.read_text()
if '"Ornn"' in s:
    for a, b in {**MAP, **TR}.items(): s = s.replace(f'"{a}"', f'"@{b}"')
    s = s.replace('"@', '"')
    old_zh = dict(鄂爾='Lillia', 雷歐娜='Kennen', 剎雅='Yunara', 法洛士='Ziggs', 拉姆斯='KSante', 赫克林='Braum')
    for a, b in old_zh.items(): s = s.replace(a, W[b]['zh'])
    s = s.replace('捍衛者', '保鑣').replace('速射', '迅捷先鋒').replace('武鬥家', '主唱').replace('先鋒戰士', '重裝戰士')
    s = s.replace('7 等 40%', '7 等 43%')
    j = json.loads(s)
    for x in j['units']['list']: u = next(u for u in units if u['key'] == x['key']); x.update(cost=u['cost'], role=u['lr'], traits=u['traits'])
    j['units']['traits'] = [dict(key=t['key'], zh=t['zh'], bp=t['breakpoints'], teach='／'.join(t['levelsText'])) for t in out]
    p.write_text(json.dumps(j, ensure_ascii=False, indent=1) + '\n')
print('ok', [(u['zh'], u['cost'], u['traits']) for u in units])
