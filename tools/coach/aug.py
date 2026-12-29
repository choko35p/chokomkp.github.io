#!/usr/bin/env python3
"""自己每一場拿了哪些增幅 → augs.json（站主 2026-12-30：「要把增幅算進去，因為增幅會影響節奏跟上限」）。
對局紀錄沒有增幅，只能看直播錄影左上角的增幅列。YouTube 雲端打不開，要用站主電腦的內建瀏覽器抓圖（不要在直播時做）：
  1. python3 tools/coach/aug.py jobs        → 印出一段 javascript（還沒認過、有錄影的場；沒有就印「沒有」）
  2. 內建瀏覽器開任何一支自己的直播影片，把那段貼進 javascript 工具執行；一場約 8 秒，在背景跑
  3. 每隔一陣子執行 __take()，回傳的大字串工具會自動存成檔案；直到 __L 最後一個是 "END" 而且 __take() 回傳 {}
  4. python3 tools/coach/aug.py read 檔案…   → 認圖、寫進 augs.json；再跑 build.py
同一場兩次都認不出來就記空的，不再抓。"""
import base64, datetime as dt, json, pathlib, sys
H = pathlib.Path(__file__).parent; F = H / "augs.json"; key = lambda g: f"{g['o']}{g['ts'] // 60000}"
load = lambda: json.loads(F.read_text()) if F.exists() else {}
def jobs():
    A = load(); J = {}; V = [(v, dt.datetime.fromisoformat(t + "+00:00").timestamp(), n) for v, t, n in json.loads((H / "streams.json").read_text())]
    for g in json.loads((H / "games.json").read_text())["games"]:
        if not g.get("r") or not g.get("t0") or len(A.get(key(g), [])) or A.get(key(g) + "x", 0) > 1: continue
        t = [g["t0"] / 1000 + x[8] for s, x in g["r"].items() if s >= "4-2" and x[8] is not None]
        for v, a, n in V:
            q = [round(x - a) for x in t if 0 < x - a < n - 5]
            if len(q) > 1:
                k = len(q); d = 30 * A.get(key(g) + "x", 0); J.setdefault(v, []).append([key(g)] + [q[i] - d for i in sorted({min(1, k - 1), k // 4, k // 3, k // 2, 2 * k // 3, k - 1})]); break
    return J
JS = """window.__J=%s;window.__R={};window.__L=[];window.__D={};
const P=document.querySelector('#movie_player'),V=()=>P.querySelector('video'),sl=m=>new Promise(r=>setTimeout(r,m));
const grab=async t=>{const v=V();v.muted=true;v.currentTime=t;for(let i=0;i<60;i++){await sl(120);if(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)<3)break}await sl(250);const W=v.videoWidth,H=v.videoHeight,c=document.createElement('canvas'),x=Math.round(.2*W),y=Math.round(.16*H);c.width=Math.round(.22*W);c.height=Math.round(.16*H);c.getContext('2d').drawImage(v,x,y,c.width,c.height,0,0,c.width,c.height);return [t,W,H,x,y,c.toDataURL('image/webp',.85).slice(23)]};
window.__take=()=>{const o={};let n=0;for(const k in __R){if(__D[k])continue;const s=JSON.stringify(__R[k]).length;if(n+s>7e5)break;n+=s;o[k]=__R[k];__D[k]=1}return JSON.stringify(o)};
(async()=>{for(const vid in __J){if(P.getVideoData().video_id!=vid){P.loadVideoById({videoId:vid,startSeconds:__J[vid][0][1]});P.mute();for(let i=0;i<100;i++){await sl(300);if(P.getVideoData().video_id==vid&&V().readyState>=2&&V().duration>600)break}await sl(1500)}try{P.setPlaybackQualityRange('hd1080','hd1080')}catch(e){}V().pause();for(const [k,...T] of __J[vid]){const a=[];for(const t of T)try{a.push(await grab(t))}catch(e){}__R[k]=a}__L.push(vid)}__L.push('END')})();'開始抓 %d 場'"""
def text(f):   # 工具存的檔：[{type,text}]，text 裡是 JSON 字串（可能再包一層），後面接瀏覽器分頁說明
    t = pathlib.Path(f).read_text()
    try: t = json.loads(t)[0]["text"]
    except Exception: pass
    o = json.loads(t.split("\n\n(captured")[0].strip()); return json.loads(o) if isinstance(o, str) else o
def read(files):
    import cv2, numpy as np, augread as R, augcat as C
    lib = R.Lib(); A = load(); ok = 0
    for f in files:
        for k, v in text(f).items():
            fr = []
            for t, W, Hh, x, y, b in v:
                im = cv2.imdecode(np.frombuffer(base64.b64decode(b), np.uint8), 1)
                if im is None: continue
                c = np.full((Hh, W, 3), 128, np.uint8); c[y:y + im.shape[0], x:x + im.shape[1]] = im; fr.append(c)
            a = R.read(fr, lib)
            if len(a) >= 3 and all(a): A[k] = [list(z) for z in C.rnd(a)]; A.pop(k + "x", None); ok += 1
            else: A[k + "x"] = A.get(k + "x", 0) + 1; print("認不出來", k, [C.name(z) if z else "？" for z in a])
    F.write_text(json.dumps(A, separators=(",", ":"))); print(f"認出 {ok} 場，全部 {sum(not k.endswith('x') for k in A)} 場")
if __name__ == "__main__":
    if sys.argv[1:2] == ["read"]: read(sys.argv[2:])
    else: j = jobs(); print(JS % (json.dumps(j, separators=(",", ":")), sum(map(len, j.values()))) if j else "沒有")
