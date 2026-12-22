// 自動試玩 12 關：照提示的做法每關跑很多次，看過不過得了。node tools/learn/check.mjs [次數]
import { readFileSync } from 'node:fs';
import { indexLearn, Session } from '../../site/learn/js/lesson.js';
const rd = (f) => JSON.parse(readFileSync(new URL('../../site/learn/data/' + f + '.json', import.meta.url)));
const raw = Object.fromEntries(['units', 'traits', 'items', 'augments', 'rules', 'enemies', 'unlocks', 'lessons'].map(f => [f, rd(f)]));
const LD = indexLearn(raw), N = Number(process.argv[2] || 100);
const L = Object.fromEntries(LD.lessons.map(l => [l.id, l]));
const U = LD.DATA.units.byKey, role = (k) => U[k].lr;
const FR = [3, 2, 4, 1, 5, 0, 6].map(c => [0, c]), BK = [3, 1, 5, 0, 6, 2, 4].map(c => [3, c]);
const uid = (u) => u.uid ?? u.id;
export const must = (r, what) => { if (!r || !r.ok) throw new Error(what + '：' + JSON.stringify(r)); return r; };
// 直接擺（等同拖曳）：不重複、費用×星級高的先上，坦前排、輸出後排
function arrange(S) {
  const st = S.state, all = [...st.board, ...st.bench].filter(Boolean), max = S.popMax();
  const val = (u) => 3 ** (u.star - 1) * (1 + U[u.key].cost * .4) + (u.items.length ? 9 : 0);
  all.sort((a, b) => val(b) - val(a));
  const seen = new Set(), up = [], rest = [];
  const cap = { tank: Math.ceil(max * .6), carry: Math.ceil(max * .5) };
  for (const u of all) { const r = role(u.key); if (up.length < max && !seen.has(u.key) && cap[r] > 0) { cap[r]--; seen.add(u.key); up.push(u); } else rest.push(u); }
  while (up.length < max && rest.length) up.push(rest.shift());
  let f = 0, b = 0; for (const u of up) u.pos = role(u.key) === 'tank' ? [...FR[f++]] : [...BK[b++]];
  st.board = up; st.bench = [...rest, ...new Array(9).fill(null)].slice(0, 9);
}
const fight = (S) => { must(S.go(), '開戰'); return S.finish(); };
const pairs = (S) => { const c = {}; for (const u of [...S.state.board, ...S.state.bench]) if (u && u.star === 1) c[u.key] = (c[u.key] || 0) + 1; return c; };
const buyKey = (S, ks) => { let n = 0; for (let i = 0; i < 5; i++) { const c = S.state.shop[i]; if (c && ks.includes(c.key) && S.state.gold >= c.cost && S.act('buy', i).ok) n++; } return n; };
const items = (S) => { const c = [...S.state.board].filter(Boolean), t = c.find(u => u.key === 'Lillia'), d = c.find(u => u.key === 'Yunara'); const ib = S.state.itemBench; if (ib.length) { d.items = ['GiantSlayer']; t.items = ['SunfireCape']; S.state.itemBench = []; } };
const play = {
  'first-fight': (S) => { arrange(S); fight(S); },
  'buy-merge': (S) => { must(S.act('buy', 0), '買'); },
  'level-up': (S) => { must(S.act('buyXp'), '經驗'); arrange(S); fight(S); },
  'front-back': (S) => { const r = fight(S); S.__first = r.win; S.retry(); arrange(S); fight(S); },
  traits: (S) => { arrange(S); const st = S.state; const want = ['Lillia', 'Kennen', 'Yunara', 'Ziggs'], all = [...st.board, ...st.bench].filter(Boolean); st.board = want.map((k, i) => { const u = all.find(x => x.key === k); u.pos = i < 2 ? [0, 2 + i * 2] : [3, i]; return u; }); st.bench = new Array(9).fill(null); fight(S); },
  items: (S) => { items(S); fight(S); },
  interest: (S) => { must(S.act('buy', 0), '買'); arrange(S); fight(S); },
  streak: (S) => { for (let i = 0; i < 3; i++) { buyKey(S, Object.keys(pairs(S))); arrange(S); fight(S); } },
  'roll-stop': (S) => { for (let i = 0; i < 30; i++) { buyKey(S, ['Lillia', 'Nasus', 'Yunara', 'Kennen', 'Ziggs']); if (S.checks()[0].done || S.state.gold < 12) break; must(S.act('reroll'), 'D'); } S.__gold = S.state.gold; arrange(S); fight(S); },
  'level-odds': (S) => { S.act('buyXp'); S.act('buyXp'); must(S.act('reroll'), 'D'); must({ ok: buyKey(S, ['KSante', 'Braum', 'Bard']) > 0 }, '三費'); arrange(S); fight(S); },
  scout: (S) => { S.scout(); for (let i = 0; i < 12; i++) { buyKey(S, ['Ziggs']); if (S.checks()[1].done || S.state.gold < 2) break; S.act('reroll'); } arrange(S); fight(S); },
};
const final = (route) => (S) => {
  S.route = route; items(S);
  for (let r = 0; r < 5 && !S.dead(); r++) {
    if (route === 'level') while (S.state.level < 7 && S.state.gold >= 4 && S.act('buyXp').ok);
    const keep = r >= 3 ? 2 : route === 'reroll' ? 10 : 6, ks = route === 'reroll' ? ['Yunara', 'Lillia', 'Kennen', 'Ziggs'] : ['KSante', 'Braum', 'Bard', 'Nasus', 'Yunara', 'Ziggs', 'Lillia', 'Kennen'];
    for (let i = 0; i < 40; i++) { buyKey(S, ks); if (S.state.gold < keep + 2) break; if (!S.act('reroll').ok) break; }
    arrange(S); fight(S);
  }
};
let bad = 0;
const run = (id, fn, label = id) => {
  let ok = 0, win = 0, first = 0, err = '', hp = 0, one = 0;
  for (let i = 1; i <= N; i++) {
    const S = new Session(LD.DATA, L[id], { seed: i * 7919 });
    try { fn(S); } catch (e) { err = e.message; continue; }
    if (S.passed) ok++; if (S.last?.win) win++; if (S.__first) first++; hp += S.hp; one += S.history.filter(h => h.win).length;
  }
  if (ok < N * (id === 'final' || id === 'streak' ? .8 : 1)) bad++;
  console.log(`${String(L[id].n).padStart(2)} ${label}：過關 ${ok}/${N}　最後一場贏 ${win}　平均贏 ${(one / N).toFixed(1)} 場　平均剩血 ${(hp / N).toFixed(0)}${id === 'front-back' ? `　原本排錯的贏 ${first}` : ''}${err ? '　錯誤：' + err : ''}`);
};
for (const id of Object.keys(play)) run(id, play[id]);
run('final', final('reroll'), 'final 賭牌'); run('final', final('level'), 'final 上人口');
process.exit(bad ? 1 : 0);
