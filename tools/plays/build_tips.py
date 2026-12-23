import json,sys,re
from tips_s19 import T,SRC
import pathlib;R=str(pathlib.Path(__file__).resolve().parents[2])+'/'
D=json.load(open(R+'site/data/s19/site-data.json'));W=json.load(open(R+'site/data/s19/wiki.json'))
C={c['key'] for c in D['gamedata']['champions']}|{'AkaliTrueDamage'};I={i['key'] for i in D['gamedata']['items']+D['gamedata']['extraItems']};G={a['name'] for a in W['augments']}
assert [t[0] for t in T]==list(range(1,48))
for n,k,c,t,b,u,i,g in T:
    for x in u: assert x in C,(n,x)
    for x in i: assert x in I,(n,x)
    for x in g:
        if x not in G: print('增幅表沒有：',n,x)
    assert k in('learn','fix','diff','myth')
    if len(t)>26: print('標題長',n,len(t))
d={'src':SRC,'list':[dict(n=n,k=k,c=c,t=t,b=b,**({'u':u} if u else {}),**({'i':i} if i else {}),**({'g':g} if g else {})) for n,k,c,t,b,u,i,g in T]}
js='  const TIP19 = '+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';  // TIP19-END 由 tools/plays/build_tips.py 產生；正式站有 data/s19/tips.json 時以它為準\n'
f=sys.argv[1];s=open(f,encoding='utf-8').read()
s=re.sub(r'  const TIP19 = .*?// TIP19-END[^\n]*\n',lambda m:js,s,flags=re.S) if '  const TIP19 = ' in s else s.replace('  const PLAY19 = ',js+'  const PLAY19 = ',1)
open(f,'w',encoding='utf-8').write(s);json.dump(d,open('tips.json','w'),ensure_ascii=False,separators=(',',':'));print(len(T),'條')
