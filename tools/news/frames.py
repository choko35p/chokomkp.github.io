#!/usr/bin/env python3
"""把 YouTube 影片一格一格抓下來看（單場分析用，說明見 ANALYSIS.md）。畫面只拿來讀數字，不放上網站、不進專案。
  frames.py js 1142 [間隔=6] [寬=960]   印出要貼進內建瀏覽器的程式（影片總秒數）；再反覆執行 __take()，__st 變成 END 就抓完
  frames.py js 419,420,421 0 1920        只抓指定的秒數
  frames.py read <工具結果資料夾> <輸出資料夾>
  frames.py sheet <輸出資料夾> 開始秒 結束秒 前綴   八張拼一張"""
import base64, glob, json, pathlib, sys
JS = """window.__F={};window.__st='';const P=document.querySelector('#movie_player'),V=()=>P.querySelector('video'),sl=m=>new Promise(r=>setTimeout(r,m));
try{P.unloadModule('captions');P.setPlaybackQualityRange('hd1080','hd1080')}catch(e){}
window.__take=()=>{const o=[];let n=0;for(const k in __F){const s=__F[k];if(!s||s.done)continue;if(n+s[3].length>9e5)break;n+=s[3].length;o.push([s[0],s[1],s[2],s[3]]);s.done=1}return JSON.stringify(o)};
(async()=>{V().muted=true;V().pause();for(const t of %s){const v=V();v.currentTime=t;for(let i=0;i<80;i++){await sl(100);if(!v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)<2)break}await sl(200);const c=document.createElement('canvas');c.width=Math.min(%d,v.videoWidth);c.height=Math.round(c.width*v.videoHeight/v.videoWidth);c.getContext('2d').drawImage(v,0,0,c.width,c.height);__F[t]=[t,v.videoWidth,v.videoHeight,c.toDataURL('image/webp',.65).slice(23)]}window.__st='END'})();'開始抓'"""
def read(src, out):
    d = pathlib.Path(out); d.mkdir(parents=True, exist_ok=True)
    for f in glob.glob(src + "/**/*javascript_tool*.txt", recursive=True):
        try:
            o = json.JSONDecoder().raw_decode(json.load(open(f))[0]["text"])[0]; o = json.loads(o) if isinstance(o, str) else o
            for t, w, _, b in o:
                if w: (d/f"{t:07.1f}.webp").write_bytes(base64.b64decode(b.split(",")[-1]))
        except Exception as e: print("跳過", pathlib.Path(f).name, type(e).__name__)
    print(len(list(d.glob("*.webp"))), "張")
def sheet(d, a, b, pre):
    from PIL import Image
    fs = [f for f in sorted(pathlib.Path(d).glob("*.webp")) if float(a) <= float(f.stem) <= float(b)]
    for n in range(0, len(fs), 8):
        q = fs[n:n + 8]; s = Image.new("RGB", (1920, 540 * ((len(q) + 1) // 2)))
        for i, f in enumerate(q): s.paste(Image.open(f).convert("RGB").resize((960, 540)), (i % 2 * 960, i // 2 * 540))
        s.save(f"{pre}{n // 8}.jpg", quality=80); print(f"{pre}{n // 8}.jpg", [f.stem for f in q])
if __name__ == "__main__":
    k, *r = sys.argv[1:] or ["", ""]
    if k == "js":
        st = int(r[1]) if len(r) > 1 else 6; ts = [float(x) for x in r[0].split(",")] if "," in r[0] or not st else list(range(2, int(r[0]), st))
        print(JS % (json.dumps(ts), int(r[2]) if len(r) > 2 else 960))
    elif k == "read": read(*r)
    elif k == "sheet": sheet(*r)
    else: print(__doc__)
