# 19.3 測試服（PBE）改動：照 TFTips 19.3 頁（tftips.app/zh-tw/patches/19.3）整理，2026-12-16 讀
# 19.2 測試服的舊資料留在 content_pbe_19_2.py（19.2 已經在 12/16 上正式服）
# 數值：1／2／3 星用「/」分開；只列 TFTips 標出有改的數字
SRC = "https://tftips.app/zh-tw/patches/19.3"

def U(name, unit, d, what, f, t, note=None):
    x = dict(name=name, unit=unit, dir=d, what=what, **{"from": f, "to": t})
    if note: x["note"] = note
    return x

def I(name, item, d, what, f, t, note=None):
    x = dict(name=name, item=item, dir=d, what=what, **{"from": f, "to": t})
    if note: x["note"] = note
    return x

def A(name, d, what, f="", t="", note=None):
    x = dict(name=name, dir=d, what=what, **{"from": f, "to": t})
    if note: x["note"] = note
    return x

CHAMPS = [
    dict(name="洛克", unit="Locke", dir="up", what="技能開頭新加回血（1／2／3 星）", **{"from": "", "to": "100/100/600"},
         note="主動技能丟咒釘之前，先回復 100/100/600 生命。咒釘（15/22/400）和最後一擊（125/185/2500）的傷害沒變。"),
    U("卡爾瑟斯", "Karthus", "adj", "目標死掉後重放技能的效果", "70%", "70%（最低 40%）",
      note="說明多了「最低 40%」：連續重放時效果最低保留四成。主要傷害 440/660/1000 沒變。"),
]

def T(name, trait, d, what, f, t, more=None, note=None, labels=None):
    x = dict(name=name, trait=trait, dir=d, what=what, **{"from": f, "to": t})
    if more: x["more"] = more
    if note: x["note"] = note
    if labels: x["labels"] = labels
    return x

TRAITS = []
ITEMS = []

AUGS = [
    A("星光力量", "new", "重新加入（2-1、3-2、4-2 會出）", "", "",
      note="19.2 拿掉的增幅回來了：前 10 次把 K/DA 英雄升到 2 星時，送 1 隻免費 K/DA 英雄；拿到時先給 1 個莉莉亞和 1 個妮可。"),
    A("力量聖杯", "new", "重新加入（2-1、3-2、4-2 會出）", "", "",
      note="效果沒變：拿到 1 個力量聖杯，帶的人和同一排左右 2 格內的隊友 +25% 魔攻、每秒魔力回復 +1。12/19 正式服微調更新時被拿掉（官方說明沒寫，TFTips 有標），19.3 測試服加回來。"),
    A("稀有收藏", "new", "重新加入（2-1、3-2、4-2 會出）", "", "",
      note="效果沒變：場上每放 1 隻不同的可解鎖英雄，全隊 +40 生命、+3% 攻速。12/19 正式服微調更新時被拿掉（官方說明沒寫，TFTips 有標），19.3 測試服加回來。"),
    A("錫柯的號角", "new", "重新加入（2-1、3-2、4-2 會出）", "", "",
      note="效果沒變：拿到 1 支錫柯的號角，帶的人和同一排左右 2 格內的隊友 +33% 攻速。12/19 正式服微調更新時被拿掉（官方說明沒寫，TFTips 有標），19.3 測試服加回來。"),
    A("蘭頓之兆", "new", "重新加入（2-1、3-2、4-2 會出）", "", "",
      note="效果沒變：拿到蘭頓之兆，帶的人和旁邊 1 格內的隊友 +40 雙抗。12/19 正式服微調更新時被拿掉（官方說明沒寫，TFTips 有標），19.3 測試服加回來。"),
]

OTHER = []

NOT_CHANGED = "羈絆、裝備、奇遇在 19.3 測試服目前都沒有改動。"

PBE = dict(patch="19.3", src=SRC, srcName="TFTips：19.3 測試服改動預覽",
           intro="19.2 已經在 12/16 上正式服，那些改動看首頁「版本主軸 → 改動一覽」。下面是剛開的 19.3 測試服（PBE）暫定改動，正式上線前可能再改。巧克力的網站每天檢查一次，有變就更新這頁。",
           groups=[g for g in [dict(id="champion", label="棋子", items=CHAMPS), dict(id="trait", label="羈絆", items=TRAITS),
                   dict(id="item", label="裝備", items=ITEMS), dict(id="augment", label="增幅", items=AUGS),
                   dict(id="other", label="遭遇與系統", items=OTHER)] if g["items"]],
           notChanged=NOT_CHANGED)
