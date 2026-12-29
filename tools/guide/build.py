"""機制與攻略頁（site/guide/）的資料：python3 build.py <repo>/site
內容在 content_*.py（TFTips 攻略指南、機制詳解、測試服，用自己的話重寫），名稱和圖示從本站 S19 資料表拿。"""
import json, os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from content_tips import TIPS, TAGS, SRC as TIPS_SRC
from content_mech import MECH
from content_pbe import PBE

site = sys.argv[1]
sd = json.load(open(os.path.join(site, "data/s19/site-data.json")))
arts = json.load(open(os.path.join(site, "s19/articles.json")))
g = sd["gamedata"]
names = {}
for k in ("components", "items", "emblems", "extraItems"):
    for x in g[k]:
        names[x["key"]] = x["zh"]
imap = sd.get("itemSprite19", {}).get("map", {})

used_i, used_u, used_t = set(), set(), set()
def walk(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k in ("items",) and isinstance(v, list) and all(isinstance(s, str) for s in v): used_i.update(v)
            elif k == "item" and isinstance(v, str): used_i.add(v)
            elif k == "unit" and isinstance(v, str): used_u.add(v)
            elif k == "trait" and isinstance(v, str): used_t.add(v)
            elif k == "sets": [used_i.update(s) for s in v]
            else: walk(v)
    elif isinstance(o, list):
        for v in o: walk(v)
walk(TIPS); walk(MECH); walk(PBE)

ref_i = {}
miss = []
for k in sorted(used_i):
    nm = names.get(k)
    if not nm: miss.append(k); continue
    p = f"icons/items/{k}.webp"
    p2 = f"icons/items/Artifact_{k}.webp"
    ref_i[k] = [nm, p if os.path.exists(os.path.join(site, p)) else p2 if os.path.exists(os.path.join(site, p2)) else imap.get(k)]
champ = {c["key"]: c for c in g["champions"]}
smap = sd["sprite19"]["map"]
ref_u = {}
for k in sorted(used_u):
    c = champ.get(k)
    if not c: miss.append(k); continue
    ref_u[k] = [c["zh"], c["cost"], smap.get(k)]
tmap = arts["sprites"]["t"]["index"]
trs = {t["key"]: t for t in g["traits"]}
ref_t = {}
for k in sorted(used_t):
    t = trs.get(k)
    if not t: miss.append(k); continue
    ref_t[k] = [t["zh"], tmap.get(k)]
if miss:
    print("名稱表找不到：", miss)

# 名稱自我檢查：PBE 的棋子名稱要跟本站名稱表一樣（站主：名稱只能用本站名稱表）
bad = []
for gr in PBE["groups"]:
    for it in gr["items"]:
        if it.get("unit") and champ[it["unit"]]["zh"] != it["name"]: bad.append((it["name"], champ[it["unit"]]["zh"]))
        if it.get("item") and it["item"] in names and names[it["item"]] != it["name"]: bad.append((it["name"], names[it["item"]]))
        if it.get("trait") and trs[it["trait"]]["zh"] != it["name"]: bad.append((it["name"], trs[it["trait"]]["zh"]))
if bad:
    print("名稱跟本站名稱表不一樣：", bad); sys.exit(1)

now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8)))
out = dict(
    schema=1, updated=now.strftime("%Y-%m-%d"),
    pbeCheckedAt=now.strftime("%Y-%m-%d %H:%M"),
    sources=[dict(name="TFTips：攻略指南", url=TIPS_SRC), dict(name="TFTips：機制與規則詳解", url="https://tftips.app/zh-tw/specs/battle"),
             dict(name=PBE["srcName"], url=PBE["src"])],
    tags=[dict(id=a, label=b, ico=c) for a, b, c in TAGS],
    tips=TIPS, mech=MECH, pbe=PBE,
    ref=dict(u=ref_u, i=ref_i, t=ref_t),
    sprites=dict(u={"src": sd["sprite19"]["src"], "cols": sd["sprite19"]["cols"], "rows": sd["sprite19"]["rows"]},
                 i=arts["sprites"]["i"], t={k: v for k, v in arts["sprites"]["t"].items() if k != "index"}),
)
# 增幅圖示：小百科 wiki.json 的增幅 sp（同一張 items.webp 精靈圖）
wiki = json.load(open(os.path.join(site, "data/s19/wiki.json")))
aug_sp = {a["name"]: a.get("sp") for a in wiki.get("augments", []) if a.get("sp") is not None}
ref_a = {}
for gr in PBE["groups"]:
    for it in gr["items"]:
        nm = it["name"].replace("（增幅）", "")
        for part in nm.split("／"):
            if part in aug_sp: ref_a[it["name"].replace("（增幅）", "")] = aug_sp[part]; break
out["ref"]["a"] = ref_a
os.makedirs(os.path.join(site, "guide"), exist_ok=True)
json.dump(out, open(os.path.join(site, "guide/data.json"), "w"), ensure_ascii=False, separators=(",", ":"))
print("tips", len(TIPS), "mech", len(MECH), "pbe", sum(len(g["items"]) for g in PBE["groups"]), "items", len(ref_i), "units", len(ref_u), "traits", len(ref_t))
import subprocess, sys; subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "../guides/build.py")], check=True)   # 攻略頁的目錄（site/data/s19/guides.json 要一起提交）
