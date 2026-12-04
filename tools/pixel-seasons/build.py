"""Build Pixel V2's four-season atlas from the original Crossroads slots.json.

Run: python tools/pixel-seasons/build.py /path/to/crossroads-2/assets/slots.json
Requires Pillow and NumPy. The base art and its anchors stay in hibit-art/.
"""
import hashlib
import json
import math
from pathlib import Path
import random
import sys

import numpy as np
from PIL import Image, ImageDraw
from brushes import thumbnail

ROOT = Path(__file__).resolve().parents[2] / "hibit-art"
OUT = ROOT / "seasons"
SEASONS = ("Spring", "Summer", "Autumn", "Winter")
TREES = {"oak", "pine", "birch", "willow", "cherryBlossom"}
PLANTS = {"berries", "garden", "orchard", "undergrowth", "flowers", "strawberryYoung", "strawberryWinter"}
SOURCE = "Crossroads published V1: assets/index-CFiK8U_8.js (embedded slots)"


def treatment(key, category):
    if key.startswith("ui-tile-"):
        return "brush"
    if category == "rat-city":
        return "shared event animation"
    if category == "particles":
        return "season-specific weather particle"
    if category == "interface":
        return "shared interface"
    if key.endswith(("-tool", "-rod")):
        return "shared implement"
    if key.endswith("-body"):
        return "clothing"
    if category == "animals" or key == "wolf":
        return "coat"
    if key in TREES or key.removesuffix("Winter") in TREES:
        return "tree"
    if key in PLANTS or key.startswith("wheat"):
        return "plant"
    if category in ("buildings", "directions"):
        return "building"
    if category == "terrain":
        return "ground"
    return "outdoor prop"


def bare_tree(image, seed, anchor):
    # Keep the same root on the atlas, with branch lengths fitted to this crown.
    box = image.getbbox()
    left, top, right, bottom = box
    rng = random.Random(seed)
    out = Image.new("RGBA", image.size)
    draw = ImageDraw.Draw(out)
    height = anchor - top
    cx = (left + right) / 2
    spread = (right - left) * .49
    def limb(x, y, endx, endy, width, depth):
        mx, my = (x + endx) * .5 + rng.uniform(-1.8, 1.8), (y + endy) * .5
        draw.line([(x,y),(mx,my),(endx,endy)], fill=(68,64,70,255), width=width)
        if width > 1:
            draw.line([(x-1,y-1),(mx-1,my-1),(endx,endy-1)], fill=(152,153,147,255), width=1)
        if depth and abs(endy-y) > 4:
            direction = 1 if endx >= x else -1
            limb(mx, my, mx + direction * spread * rng.uniform(.09,.27), endy-rng.uniform(1,5), 1, 0)
            limb(endx, endy, endx-direction*spread*.09, endy-rng.uniform(3,7), 1, 0)
    trunkx = image.width / 2
    limb(trunkx,anchor,cx,top+height*.14,max(2,round(height*.047)),0)
    for side in (-1,1):
        for i in range(6):
            t = (i+.7)/7
            y = top + height*(.28+t*.54)
            x = cx + (trunkx-cx)*(y-top)/height
            ex = x + side*spread*(.28+.72*math.sin(t*math.pi*.88))*rng.uniform(.8,1.02)
            ey = max(top+2,y-height*rng.uniform(.14,.30))
            limb(x,y,ex,ey,max(1,round(height*.026)),1)
            draw.line([(ex-2,ey),(ex,ey-1),(ex+1,ey-1)], fill=(213,225,225,255), width=1)
    return out


def recolor(image, kind, key, season):
    if season == "Summer" or kind.startswith("shared") or kind.startswith("season-specific"):
        return image
    if key.endswith("Winter") and season != "Winter":
        return image
    a = np.array(image, dtype=np.uint8)
    rgb = a[:,:,:3].astype(float)
    r, g, b = rgb.transpose(2,0,1)
    visible = a[:,:,3] > 0
    y, x = np.indices(visible.shape)
    lum = .31*r+.55*g+.14*b
    green = (g > b*1.13) & (g > r*.84) & (r < 220)
    chroma = rgb.max(2)-rgb.min(2)
    result = rgb.copy()
    def mix(mask, target, alpha):
        result[mask] = result[mask]*(1-alpha) + np.broadcast_to(target,rgb.shape)[mask]*alpha
    def palette(stops):
        return np.stack([np.interp(lum,[20,78,135,198,245],channel) for channel in zip(*stops)],axis=-1)
    spring = palette([(35,60,59),(64,104,67),(109,153,83),(178,202,111),(222,228,155)])
    autumn = palette([(54,47,59),(110,70,55),(170,103,48),(222,158,67),(244,201,111)])
    snow = palette([(90,112,133),(138,159,172),(183,200,207),(222,232,228),(244,246,235)])
    if kind in ("tree","plant","canopy","ground","brush"):
        leaf = green.copy()
        if kind in ("tree","canopy") and season != "Winter":
            leaf |= (r>g*1.22)&(b>g*.92)&(r>105)
        if season == "Spring":
            mix(leaf,spring,.70)
            if key=="cherryBlossom" or kind=="canopy":
                pink=palette([(83,62,78),(137,87,104),(195,137,151),(242,185,193),(252,221,218)])
                blossom = (r>g*1.22)&(b>g*.92)&(r>110)
                if key=="cherryBlossom":
                    blossom |= leaf & (lum>128)
                mix(blossom,pink,.94)
        elif season == "Autumn":
            evergreen = key.startswith("pine")
            if evergreen:
                mix(leaf,spring*.85,.55)
            else:
                mix(leaf,autumn,.94 if kind in ("tree","canopy","plant") else .71)
        else:
            mix(leaf,snow,.95)
            if kind=="brush":
                mix(visible,snow,.22)
    if kind=="ground":
        if season=="Winter":
            coverage={"grass":.98,"forestFloor":.82,"earth":.72,"road":.48,"packedRoad":.48,"cobbleRoad":.52}[key]
            mix(visible,snow,coverage)
        elif key not in ("grass","forestFloor"):
            tint = [110,116,94] if season=="Spring" else [152,97,59]
            mix(visible,tint,.13)
    if kind in ("building","outdoor prop","fence","brush"):
        # Relight roof planes above the eaves. Snow collects on exposed top edges.
        if kind=="brush":
            roof=(r>g*1.22)&(r>b*1.4)&(y<image.height*.68)&(chroma>35)
        else:
            roof=(r>g*1.16)&(r>b*1.27)&(y<image.height*.52)&(chroma>26)
        if season=="Winter":
            last = np.zeros_like(visible)
            for d in range(1,max(2,round(image.height*.035))+1):
                shifted = np.zeros_like(visible); shifted[d:] = visible[:-d]
                last |= visible & ~shifted
            mix(visible, snow, .08)
            mix(roof, snow, .91 if kind in ("building","brush") else .4)
            if kind!="brush":
                mix(last & visible, np.array([221,232,231]),.87)
            mix(green,snow,.73)
        else:
            mix(green,spring if season=="Spring" else autumn,.43)
            if kind in ("building","outdoor prop","fence"):
                mix(visible, np.array([149,166,142] if season=="Spring" else [194,134,78]),.045 if season=="Spring" else .09)
    if kind=="clothing":
        # Exclude faces, hands and the straw hat from cloth recoloring.
        cloth=visible & (y>image.height*.45)&((b>r*1.08)|(r>g*1.65)&(g<b*1.6))
        colors={"Spring":[78,139,128],"Autumn":[145,85,53],"Winter":[74,101,137]}
        dye=np.clip(np.array(colors[season])+(lum[:,:,None]-85)*.76,0,255)
        mix(cloth,dye,.85)
    if kind=="coat":
        coat=visible & (lum>32)&(lum<218)
        fur=palette([(45,39,44),(105,82,73),(151,128,105),(193,178,149),(221,213,194)])
        mix(coat,fur,{"Spring":.20,"Autumn":.39,"Winter":.85}[season])
    if season=="Winter" and kind in ("canopy","tree","plant"):
        mix(visible & (lum>115) & (y<image.height*.8),snow,.72)
    a[:,:,:3]=np.rint(np.clip(result,0,255)).astype(np.uint8)
    return Image.fromarray(a)


def forest_atlas(source,season):
    atlas=Image.new("RGBA",source.size)
    for idx in range(12):
        ox,oy=idx%4*128,idx//4*140
        cell=source.crop((ox,oy,ox+128,oy+140))
        name="pine" if idx>=8 else "oak"
        if season=="Winter" and idx in (1,3,5,7):
            cell=bare_tree(cell,391+idx,132)
        else:
            cell=recolor(cell,"canopy",name,season)
        if season=="Spring" and idx in (2,4):
            # Tiny clusters sit on the lit side of existing boughs.
            pixels=np.array(cell)
            lit=np.argwhere((pixels[:,:,3]>220)&(pixels[:,:,1]>127)&(pixels[:,:,0]>85))
            rng=random.Random(182+idx)
            draw=ImageDraw.Draw(cell)
            for yy,xx in rng.sample(lit.tolist(),min(len(lit),15)):
                for dx,dy,color in [(0,0,"#d79b9d"),(1,0,"#f4c5b2"),(0,-1,"#ffe1bd")]:
                    if 0<=yy+dy<140 and 0<=xx+dx<128 and pixels[yy+dy,xx+dx,3]>220:
                        draw.point((xx+dx,yy+dy),fill=color)
        atlas.paste(cell,(ox,oy))
    return atlas


def pack(entries):
    width=1024; x=y=row=0; rects={}; placements=[]
    for key,img in sorted(entries.items(),key=lambda kv:(-kv[1].height,kv[0])):
        w,h=img.size
        if x+w>width:
            x=0; y+=row+1; row=0
        rects[key]=[x,y,w,h]
        placements.append((img,(x,y))); x+=w+1; row=max(row,h)
    sheet=Image.new("RGBA",(width,y+row))
    for img,xy in placements: sheet.paste(img,xy)
    return sheet,rects


def main(catalog):
    raw=catalog.read_bytes()
    slots=json.loads(raw)["slots"]
    records={}
    for key,slot in slots.items():
        path=slot["group"]+"/"+key+".png"
        records[key]={"base":path,"treatment":treatment(key,slot["category"])}
    extras={"forest-canopies":{"base":"forest-canopies.png","treatment":"canopy"},
            "fence-atlas":{"base":"fence-atlas.png","treatment":"fence"}}
    OUT.mkdir(exist_ok=True)
    for season in SEASONS:
        entries={}
        for key,record in {**records,**extras}.items():
            im=Image.open(ROOT/record["base"]).convert("RGBA")
            if season=="Winter" and key in TREES:
                record[season] = key+"Winter"
                continue
            if key=="forest-canopies" and season!="Summer":
                new=forest_atlas(im,season)
            else:
                new=recolor(im,record["treatment"],key,season)
            if im.tobytes()!=new.tobytes(): entries[key]=new
            else: record[season]="base"
        def resolve(key):
            if key in entries:
                return entries[key]
            record=records[key]
            ref=record[season]
            if ref!="base":
                return resolve(ref)
            return Image.open(ROOT/record["base"]).convert("RGBA")
        for key,record in records.items():
            if record["treatment"]!="brush":
                continue
            brush=thumbnail(key,season,resolve)
            if season=="Summer":
                brush.save(ROOT/record["base"])
                record[season]="base"
            else:
                entries[key]=brush
        if entries:
            sheet,rects=pack(entries)
            sheet.save(OUT/(season.lower()+".png"),optimize=True)
            for key,rect in rects.items(): (records if key in records else extras)[key][season]=rect
        print(season,len(entries),"atlas entries")
    data={"source":SOURCE,"catalogSha256":hashlib.sha256(raw).hexdigest(),"seasons":SEASONS,"slots":records,"extras":extras}
    # One record per line keeps pack changes reviewable.
    lines=[json.dumps(k)+": "+json.dumps(v) for k,v in data.items() if k not in ("slots","extras")]
    for key in ("slots","extras"):
        rows=',\n'.join('  '+json.dumps(k)+': '+json.dumps(v,separators=(',',':')) for k,v in data[key].items())
        lines.append('"'+key+'": {\n'+rows+'\n}')
    (OUT/"manifest.json").write_text('{\n'+',\n'.join(lines)+'\n}\n')


if __name__=="__main__":
    main(Path(sys.argv[1]))
