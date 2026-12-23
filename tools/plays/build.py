import json,sys,re
from plays_s19 import A,OWN
import pathlib;R=str(pathlib.Path(__file__).resolve().parents[2])+'/'
D=json.load(open(R+'site/data/s19/site-data.json'));N=json.load(open(R+'site/data/s19/news.json'));Z=json.load(open(R+'site/s19/articles.json'))
ids={c['id'] for c in D['comps']};news={a['id']:a for a in N['articles']};arts={a['id']:a for k in('base','comps') for a in Z[k]}
names=set(x['zh'] for x in D['gamedata']['champions'])
out={}
def sources(a):
    s=[]
    def w(x):
        if isinstance(x,list):
            if len(x)==3 and isinstance(x[0],str) and isinstance(x[1],str) and isinstance(x[2],int) and re.fullmatch(r'BV\w{10}|[\w-]{11}',x[1]): s.append(x)
            else: [w(y) for y in x]
        elif isinstance(x,dict): [w(y) for y in x.values()]
    w(a['secs']); r={}
    for up,v,t in s: r.setdefault(v,[up,v])
    return list(r.values())
for k,p in A.items():
    assert k in ids,k
    o={'go':p['go'],'no':p['no'],'beats':p['beats']}
    if p.get('a'): o['a']=[p['a'],arts[p['a']]['title']]
    if p.get('n'): o['n']=[p['n'],news[p['n']]['title']]
    if p.get('own'): o['own']=[[v,t,OWN[v][0],l,OWN[v][1],OWN[v][2]] for v,t,l in p['own']]
    e=[]
    if p.get('n'): x=news[p['n']]; e.append([x['up'],x['vid'],x['title'],x['pub'][5:].replace('-','/')])
    if p.get('a') and p['a']!='s19-first-week':
        for up,v in sources(arts[p['a']])[:3]:
            if v not in [q[1] for q in e]: e.append([up,v,'',''])
    if e:o['ext']=e[:3]
    out[k]=o
    for t in p['go']+p['no']+[b[1] for b in p['beats']]: assert len(t)<=44,(k,t,len(t))
js='  const PLAY19 = '+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';  // PLAY19-END 由 tools/plays/build.py 產生，不要手改\n'
f=sys.argv[1];s=open(f,encoding='utf-8').read()
if '  const PLAY19 = ' in s: s=re.sub(r'  const PLAY19 = .*?// PLAY19-END[^\n]*\n',lambda m:js,s,flags=re.S)
else: s=s.replace('  function renderDetail(id) {',js+'  function renderDetail(id) {',1)
open(f,'w',encoding='utf-8').write(s);print(len(out),'套',len(js))
for c in D['comps']:
    if c['status']=='ready' and c['id'] not in out and not c.get('required'): print('沒寫：',c['id'],c['name'],c['tier'],[u.get('key') for u in (c['boards'].get('lv9') or {}).get('units',[])])
