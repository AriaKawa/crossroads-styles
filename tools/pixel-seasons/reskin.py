"""Repaint Original geometry with Pixel V2 materials. Run before build.py."""
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "hibit-art"
SCENE = ART / "scene"
UI = ART / "ui"
ORIGINAL = ROOT / "assets/packs/original2/scene"
MINIMAL = ROOT / "assets/styles/minimal"
TREES = ("oak", "birch", "pine", "willow")
ROOFS = {
    "cottage": 10, "cottage2": 33, "cottage3": 219, "farm": 9, "hunter": 31,
    "gatherer": 117, "lumber": 26, "wolves": 269, "wizard": 271,
    "cookhouse": 18, "tannery": 30, "architect": 267, "roadwright": 184,
    "fisher": 204, "market": 4, "paver": 36, "well": 26,
}


def painted(src, key):
    """Snap interior colors to pixel clusters; preserve the original alpha and door measurements."""
    src = src.convert("RGBA")
    size = (max(1, round(src.width/3)), max(1, round(src.height/3)))
    clustered = src.resize(size, Image.Resampling.BOX).resize(src.size, Image.Resampling.NEAREST)
    rgb = np.asarray(clustered.convert("RGB")).astype(float) / 255
    # At silhouette edges, use the authored color rather than a transparent sample.
    rgb = np.where(np.asarray(clustered.getchannel("A"))[:,:,None] < 128,
                   np.asarray(src.convert("RGB")) / 255, rgb)
    hsv = np.asarray(Image.fromarray(np.uint8(rgb*255)).convert("HSV")).astype(float)/255
    h,s,v = hsv.transpose(2,0,1)
    y,x = np.indices(v.shape)
    family = key.split("_")[0]
    hue = ROOFS.get(family, ROOFS.get(family.rstrip("23")))
    if hue is not None:
        roof = (s>.43) & (v>.19) & (y<src.height*.64) & ((h<.105)|(h>.96)|((h>.51)&(h<.86)))
        h[roof] = (hue/360 + (v[roof]-.55)*.038) % 1
    s[:] = np.clip(s*1.17+.07,0,.93)
    v[:] = np.clip(np.round(np.clip((v-.32)*1.10+.34,0,1)*14)/14,0,1)
    colored = np.asarray(Image.fromarray(np.uint8(hsv*255),"HSV").convert("RGB")).astype(float)
    shade=(1-v)**2
    colored[:,:,0] += 21*shade
    colored[:,:,2] += 31*shade
    colored[:,:,1] += 6*v
    im=Image.fromarray(np.uint8(np.clip(colored,0,255))).convert("RGBA")
    im.putalpha(src.getchannel("A"))
    return im


def tree(key, atlas, idx):
    """Keep each species' silhouette and trunk; paint the foliage from the woodland art."""
    src=Image.open(MINIMAL/(key+".webp")).convert("RGBA")
    base=painted(src,key)
    rgba=np.asarray(base).copy()
    r,g,b=np.asarray(src.convert("RGB"),dtype=float).transpose(2,0,1)
    leaf=(g>r*.81)&(g>b*1.14)&(g>38)
    if key.endswith("Winter"):
        leaf=(g>=r*.89)&(b>=r*.83)&(g>65)
    tile=atlas.crop((idx%4*128,idx//4*140,idx%4*128+128,idx//4*140+140))
    tile=tile.crop(tile.getbbox())
    tex=tile.resize(src.size,Image.Resampling.NEAREST)
    tr,tg,tb,ta=np.asarray(tex,dtype=float).transpose(2,0,1)
    grain=np.where(ta>96,(tr*.29+tg*.55+tb*.16-125)*.47,0)
    rgb=rgba[:,:,:3].astype(float)
    rgb[leaf]+=grain[leaf,None]
    rgba[:,:,:3]=np.uint8(np.clip(rgb,0,255))
    return Image.fromarray(rgba)


def glyph(key, segments):
    im=Image.new("RGBA",(27,27)); d=ImageDraw.Draw(im)
    for points in segments: d.line(points,fill="white",width=3)
    im.save(UI/(key+".png"))


def night_card():
    im=Image.new("RGBA",(240,360),"#242332");d=ImageDraw.Draw(im)
    for inset,color,width in [(0,"#211b26",4),(4,"#95684d",3),(8,"#dcb475",2),(12,"#504050",2)]:
        d.rounded_rectangle((inset,inset,239-inset,359-inset),radius=8,outline=color,width=width)
    for x,dx in [(18,1),(221,-1)]:
        for y,dy in [(18,1),(341,-1)]:
            d.line([(x+16*dx,y),(x,y),(x,y+16*dy)],fill="#c18b59",width=2)
            d.polygon([(x,y-4),(x+4,y),(x,y+4),(x-4,y)],fill="#f7d890")
    im.save(UI/"ui-night-fair-card.png")


def main(slots):
    for key,slot in slots.items():
        if slot["group"] == "event":
            painted(Image.open(ROOT/"assets"/slot["file"]),key).save(ART/"event"/(key+".png"))
        if slot["category"] in ("directions","buildings") or key in ("bench","benchN","benchE","benchW","orchard"):
            painted(Image.open(ORIGINAL/(key+".webp")),key).save(SCENE/(key+".png"))
    for key,source in [("strawberryYoung","undergrowth"),("wheat","wheat")]:
        painted(Image.open(MINIMAL/(source+".webp")),key).save(SCENE/(key+".png"))
    atlas=Image.open(ART/"forest-canopies.png").convert("RGBA")
    for k,i in zip(TREES,(1,5,10,4)):
        for suff in ("","Winter"):
            tree(k+suff,atlas,i).save(SCENE/(k+suff+".png"))
    worker=ART/"worker"
    for p in worker.glob("*.png"):
        size=Image.open(MINIMAL/(p.stem+".webp")).size
        im=Image.open(p).convert("RGBA")
        assert im.getbbox()[2]<=size[0] and im.getbbox()[3]<=size[1]
        im.crop((0,0,*size)).save(p)
    glyph("ui-icon-winter", [[(13,2),(13,24)],[(4,7),(22,19)],[(4,19),(22,7)],
          [(9,4),(13,8),(17,4)],[(9,22),(13,18),(17,22)]])
    glyph("ui-icon-restart",[[(6,11),(10,6),(17,6),(22,11),(22,17),(17,22),(10,22),(7,19)],
          [(5,4),(5,12),(13,12)]])
    disabled=Image.open(UI/"ui-checkbox-off.png").convert("RGBA")
    alpha=disabled.getchannel("A");disabled=disabled.convert("L").point(lambda x:int(x*.66)).convert("RGBA")
    disabled.putalpha(alpha);disabled.save(UI/"ui-checkbox-disabled.png")
    night_card()


if __name__=="__main__":
    main(json.loads(Path(sys.argv[1]).read_text())["slots"])
