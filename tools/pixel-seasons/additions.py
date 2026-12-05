"""Build additional views solely from the Pixel V2 base and its existing seasonal sheets."""
from pathlib import Path
import json
import random
import re
import numpy as np
from PIL import Image, ImageDraw, ImageOps
from build import pack

ROOT = Path(__file__).resolve().parents[2] / "hibit-art"
OUT = ROOT / "additions"
BASE = json.loads((ROOT/"seasons/manifest.json").read_text())
NEAREST = Image.Resampling.NEAREST
# Front doorway / opening, as fractions of the painted sprite (excluding padding).
OPENINGS = {
    "cottage":(.38,.71,.62,.97),"farm":(.18,.60,.59,.94),"gatherer":(.26,.70,.48,.94),
    "hunter":(.27,.68,.43,.94),"fisher":(.19,.64,.38,.94),"wizard":(.38,.73,.64,.96),
    "market":(.12,.55,.85,.92),"well":(.20,.49,.68,.67),"lumber":(.34,.64,.51,.95),
    "wolves":(.27,.70,.55,.94),"cookhouse":(.38,.72,.55,.94),"tannery":(.17,.72,.31,.96),
    "architect":(.14,.67,.34,.96),"roadwright":(.16,.68,.31,.94),"paver":(.16,.46,.50,.94)
}

def crop_visible(im):
    return im.crop(im.getbbox())

def sprite_at(src, target, box=None):
    out=Image.new("RGBA",target.size)
    x,y,r,b=box or target.getbbox()
    out.paste(src.resize((r-x,b-y),NEAREST),(x,y))
    return out

def back(view,key):
    tile=crop_visible(view)
    family=re.sub(r"\d+$","",key)
    rect=OPENINGS[family]
    if family=="farm" and key!="farm":rect=(.17,.61,.60,.95)
    if family=="gatherer" and key!="gatherer":rect=(.24,.69,.37,.94)
    if family=="hunter" and key!="hunter":rect=(.26,.69,.43,.94)
    # Borrow a material next to the doorway. Build a boarded rear wall beneath the
    # existing eaves, retaining the roof, chimney, tier colors, props and footprint.
    w,h=tile.size
    x,y,r,b=[round(v*d) for v,d in zip(rect,(w,h,w,h))]
    width,height=max(1,r-x),max(1,b-y)
    wood=tile.crop((max(0,x-3),y,max(1,x),b)).resize((width,height),NEAREST)
    pixels=np.asarray(wood).copy()
    # Sample colors only from opaque trim or masonry; do not introduce holes.
    pixels[:,:,3]=255
    base=np.array(tile.getpixel((max(0,x-2),min(h-1,y+1)))[:3])
    if base.max()<28:base=np.array([129,84,55])
    tone=(pixels[:,:,:3]*.43+base*.57)
    tone*=np.where(np.arange(height)[:,None,None]%max(3,height//3)==0,.77,1)
    pixels[:,:,:3]=np.clip(tone,0,255)
    patch=Image.fromarray(pixels)
    if family not in ("market","paver","well") and width>=5 and height>=6:
        d=ImageDraw.Draw(patch);cx=width//2;cy=height//3
        d.rectangle((max(0,cx-2),max(0,cy-1),min(width-1,cx+2),cy+1),fill=tuple((base*.46).astype(int))+(255,))
        d.point((cx,cy),fill=tuple(np.minimum(base+25,255).astype(int))+(255,))
    # Details for the rear elevation sit on the wall, below the original roofline.
    ink=lambda level: tuple(np.clip(base*level,0,255).astype(int))+(255,)
    d=ImageDraw.Draw(patch)
    if family in ("farm","market","paver","lumber") and width>=8 and height>=6:
        for py in range(height//3,height, max(3,height//3)):
            d.line((1,py,width-2,py),fill=ink(.65))
            if py+1<height:d.line((1,py+1,width-2,py+1),fill=ink(1.19))
        if family=="farm":
            for px in (width//3,2*width//3):
                d.line((px,0,px,height-1),fill=ink(.68))
                d.point((px,1),fill=ink(1.35))
            d.line((1,height-2,width-2,1),fill=ink(.76))
        elif family=="market":
            for px in (2,width-4):
                d.rectangle((px,0,px+1,height-1),fill=ink(.69))
                d.point((px,max(1,height-3)),fill=ink(1.3))
    elif family in ("wizard","wolves","well") and width>=5:
        step=max(3,width//3)
        for row,py in enumerate(range(0,height,3)):
            for px in range((row%2)*step//2,width,step):
                d.line((px,py,px,min(height-1,py+1)),fill=ink(.75))
                if px+1<width:d.point((px+1,py),fill=ink(1.25))
    alpha=tile.getchannel("A")
    tile.paste(patch,(x,y));tile.putalpha(alpha)
    return sprite_at(ImageOps.mirror(tile),view)

def winter_birch(variant):
    tree=Image.new("RGBA",(128,140));d=ImageDraw.Draw(tree)
    shade="#55534e";bark="#c8c2ac";light="#e1dbc4"
    # The two asymmetric leaders taper into finer, upward-curving branches.
    limbs=[
        [(63,108),(57,95),(44,87),(36,70),(31,65)],
        [(62,96),(71,82),(85,74),(94,58),(98,54)],
        [(62,85),(53,75),(47,59),(36,47),(33,38)],
        [(65,72),(76,60),(81,45),(91,34),(93,25)],
        [(63,66),(59,52),(51,39),(50,26),(45,19)],
        [(65,52),(68,40),(64,29),(67,16),(65,10)],
        [(57,96),(49,92),(35,91),(27,83)],
        [(44,87),(44,75),(38,62)],[(85,74),(86,63),(83,56)],
        [(47,59),(45,48),(48,42)],[(81,45),(80,34),(83,24)],
        [(59,52),(59,39),(56,32)],[(76,60),(86,53),(92,43)],
        [(51,39),(41,34),(37,26)],[(68,40),(75,29),(76,20)],
    ]
    def pt(x,y):
        if variant: x=128-x+round((128-y)*.045);y=round(131-(131-y)*.91)
        return (x,y)
    for i,path in enumerate(limbs):
        for j,(a,b) in enumerate(zip(path,path[1:])):
            width=max(1,(4 if i<6 else 2)-j)
            d.line([pt(*a),pt(*b)],fill=shade if j>1 else bark,width=width)
            if width>1:d.line([pt(a[0]-1,a[1]),pt(b[0]-1,b[1])],fill=light,width=1)
    def polygon(points,color):d.polygon([pt(*xy) for xy in points],fill=color)
    polygon([(58,133),(61,126),(61,113),(59,101),(60,90),(62,79),(61,68),
             (64,55),(65,47),(67,40),(66,57),(64,69),(65,80),(63,94),
             (63,103),(66,117),(65,127),(69,133),(64,131)],shade)
    polygon([(60,131),(62,124),(62,114),(60,101),(61,90),(63,79),(62,68),
             (65,54),(63,70),(64,80),(62,94),(62,102),(65,116),(64,127),(66,131)],bark)
    for x,y in [(62,124),(63,117),(61,109),(60,100),(62,92),(63,81),(63,72)]:
        d.line([pt(x,y),pt(x+2,y-1)],fill=shade)
    return tree

def woodland(sources,kind,variant,season):
    if kind=="birch" and season=="Winter":return winter_birch(variant)
    index=([1,3] if kind=="birch" else [2,6])[variant]
    if season=="Winter":index=([1,3] if kind=="birch" else [5,7])[variant]
    x,y=index%4*128,index//4*140
    src=sources.crop((x,y,x+128,y+140))
    yy,xx=np.indices((140,128))
    if kind=="birch":
        data=np.asarray(src).copy()
        # Follow the original tree's bark colors and silhouette. A rectangular
        # selection across the crown used to paint leaves the same white as wood.
        red,green,blue=[data[:,:,i].astype(float) for i in range(3)]
        # The two crowns fork at different heights. Trace the woody center
        # below that fork so autumn foliage never becomes a patch of white bark.
        fork = 103 if variant==0 else 95
        axis = 64 + (yy-128)*(.035 if variant==0 else .12)
        radius = 6 + np.clip((119-yy)*.28,0,5)
        bark=(data[:,:,3]>100)&(yy>fork)&(yy<135)&(np.abs(xx-axis)<radius)
        bark &= (red>=green*.98)&(blue<red*1.12)
        value=.30*red+.59*green+.11*blue
        shade=np.clip(108+value*.76+(xx-62)*1.2,82,226)
        for channel,shift in enumerate([5,4,-6]):
            data[:,:,channel]=np.where(bark,shade+shift,data[:,:,channel])
        marks=bark&((yy+xx//3)%11<2)&((xx//4+yy//8)%3!=0)
        data[marks,:3]=(91,87,79)
        out=Image.new("RGBA",(128,140));out.paste(Image.fromarray(data).resize((89,140),NEAREST),(19,0))
        # Retain the original crown and upper branches, taper the exposed base into roots.
        d=ImageDraw.Draw(out);d.rectangle((50,126,78,139),fill=(0,0,0,0))
        shift=1 if variant else 0
        silhouette=[(61,125),(66,125),(65,130),(68,134),(64,132),(59,135),(61,130)]
        d.polygon([(x+shift,y) for x,y in silhouette],fill="#57554e")
        d.polygon([(x+shift,y) for x,y in [(61,125),(64,125),(63,131),(60,133),(62,129)]],fill="#c4bfae")
        d.point((62+shift,128),fill="#6a655a")
        return out
    # Extend small overlapping clusters sampled from the current crown into pendulous boughs.
    out=Image.new("RGBA",(128,140))
    rng=random.Random(860+variant);a=np.asarray(src)
    for cx in range(12,117,5):
        rows=np.where(a[:104,cx,3]>190)[0]
        if len(rows)<8:continue
        bottom=int(rows[-1]);length=rng.randrange(10,27)
        strip=src.crop((cx-2,max(0,bottom-8),cx+3,bottom+1))
        for dy in range(2,length,3):
            frond=strip.resize((max(1,5-4*dy//length),7),NEAREST)
            out.alpha_composite(frond,(cx+round((cx-64)*dy/1100),bottom+dy-4))
    out.alpha_composite(src)
    return out

def season_art(season):
    sheet=Image.open(ROOT/"seasons"/(season.lower()+".png")).convert("RGBA") if season!="Summer" else None
    records=BASE["slots"] | BASE["extras"]
    def get(key):
        rec=records[key];ref=rec[season]
        if ref=="base":return Image.open(ROOT/rec["base"]).convert("RGBA")
        if isinstance(ref,str):return get(ref)
        x,y,w,h=ref;return sheet.crop((x,y,x+w,y+h))
    return get

def make():
    OUT.mkdir(exist_ok=True)
    coords={}
    buildings=[key[:-2] for key in BASE["slots"] if key.endswith("_N")]
    for season in BASE["seasons"]:
        get=season_art(season);parts={}
        for k in buildings:
            front=get(k)
            parts[k+"_N"]=get(k+"_N") if k in {"market","gatherer","gatherer2","gatherer3","roadwright","paver"} else back(front,k)
        atlas=get("forest-canopies")
        for species in ("birch","willow"):
            for i in (0,1):parts[f"woodland-{species}-{i}"]=woodland(atlas,species,i,season)
        bench=get("benchN");box=bench.getbbox();art=crop_visible(bench)
        d=ImageDraw.Draw(art);w,h=art.size
        for x in (3,w-5):
            d.rectangle((x,2,x+2,h-4),fill="#593e37");d.point((x,4),fill="#c49468")
        parts["benchN"]=sprite_at(art,bench)
        young=get("strawberryYoung")
        plant=Image.new("RGBA",young.size);x,y,r,b=young.getbbox()
        crop=crop_visible(get("undergrowth"));crop.thumbnail((max(4,(r-x)*2//3),max(3,(b-y)*2//3)),NEAREST)
        plant.paste(crop,((x+r-crop.width)//2,b-crop.height));parts["strawberryYoung"]=plant
        # Ripe orchard fruit grows on the original bush. Keep the berry-source sprite.
        orchard=get("orchard").copy();x,y,r,b=orchard.getbbox()
        if season!="Winter":
            d=ImageDraw.Draw(orchard)
            for fx,fy in [(.25,.64),(.46,.37),(.64,.58),(.77,.69)]:
                px=x+round((r-x)*fx);py=y+round((b-y)*fy)
                if orchard.getpixel((px,py))[3]>150:
                    d.rectangle((px-1,py,px+1,py+2),fill="#a24036")
                    d.point((px,py),fill="#ffd173")
        parts["orchard"]=orchard
        wheat=get("wheat");x,y,r,b=wheat.getbbox()
        parts["wheat"]=sprite_at(crop_visible(get("wheat3")),wheat,(x,y+2,r,b))
        for key,rec in BASE["slots"].items():
            if not key.startswith("worker-"): continue
            # Feet, hands and all painted pixels retain their original coordinates.
            with Image.open(ROOT.parent/"assets/styles/minimal"/(key+".webp")) as rig:
                layer=get(key); w,h=rig.size
                assert layer.getbbox()[2]<=w and layer.getbbox()[3]<=h, key
                if layer.size!=rig.size:parts[key]=layer.crop((0,0,w,h))
        add_ui(parts,get,season)
        atlas,rects=pack(parts);atlas.save(OUT/(season.lower()+".png"),optimize=True)
        coords[season]=rects
    # These game sheets already ship in V2. Record the exact current files so pack
    # authors can account for them, including the V2-specific keep.
    event_files={"rat-army":"army-ChIrLJKY.webp","rat-heroes":"heroes-Cz6lVgo-.webp",
                 "rat-king":"king-BPPXJwJa.webp","rat-banner":"banner-B5R_TABJ.webp",
                 "rat-trash":"trash-C30bXD5b.webp","rat-keep":"keep-Yhyujeoq.webp"}
    events={slot:{season:"game-code/"+file for season in BASE["seasons"]} for slot,file in event_files.items()}
    data={"baseCatalog":"../seasons/manifest.json","seasons":coords,"eventSlots":events}
    (OUT/"manifest.json").write_text(json.dumps(data,separators=(",",":"))+"\n")

def add_ui(parts,get,season):
    # Keep control ink, panel texture, and corner artwork from the installed V2 pack.
    for key in ("ui-icon-winter","ui-icon-restart"):
        original=get(key);im=Image.new("RGBA",original.size)
        w,h=im.size;d=ImageDraw.Draw(im)
        def line(points):
            d.line([(round(x*(w-1)),round(y*(h-1))) for x,y in points],fill="white",width=max(1,w//10))
        if key.endswith("winter"):
            for path in [[(.5,.08),(.5,.92)],[(.12,.28),(.88,.72)],[(.12,.72),(.88,.28)],[(.33,.16),(.5,.30),(.67,.16)],[(.33,.84),(.5,.70),(.67,.84)]]:line(path)
        else:
            d.arc((w*.16,h*.18,w*.85,h*.85),200,505,fill="white",width=max(2,w//9))
            line([(.12,.12),(.12,.42),(.42,.42)])
        parts[key]=im
    im=get("ui-checkbox-off");disabled=ImageOps.grayscale(im).point(lambda v:round(v*.72)).convert("RGBA");disabled.putalpha(im.getchannel("A"))
    parts["ui-checkbox-disabled"]=disabled
    key="ui-night-fair-card";src=get(key);w,h=src.size
    # 24px edge-safe nine-slice using the same dark material and copper corners.
    dst=Image.new("RGBA",(240,360))
    for j,(a,b) in enumerate(zip([0,10,h-10],[10,h-10,h])):
        for i,(l,r) in enumerate(zip([0,10,w-10],[10,w-10,w])):
            X=[0,24,216,240];Y=[0,24,336,360]
            dst.paste(src.crop((l,a,r,b)).resize((X[i+1]-X[i],Y[j+1]-Y[j]),NEAREST),(X[i],Y[j]))
    parts[key]=dst
    # Render brush subjects onto the existing V2 grass brush. Keep terrain previews
    # already drawn from their own terrain; replace the misleading building/plant icons.
    mapping={"house":"cottage","timber":"pine","forest":"oak","orchard":"orchard","wheat":"wheat3","pasture":"animal-deer"}
    for key in BASE["slots"]:
        if not key.startswith("ui-tile-"):continue
        name=key[8:];subject=mapping.get(name,name)
        if subject not in BASE["slots"] or name in ("grass","road","pond","empty"):continue
        ground=get("grass").resize((165,165),NEAREST).crop((15,15,75,75))
        if season!="Winter":
            ground=Image.alpha_composite(ground,Image.new("RGBA",ground.size,(99,86,69,88) if season=="Autumn" else (29,59,59,112)))
        subject="strawberryWinter" if name=="orchard" and season=="Winter" else subject
        im=crop_visible(parts.get(subject) or get(subject))
        w,h=im.size;scale=min(43/w,43/h);im=im.resize((max(1,round(w*scale)),max(1,round(h*scale))),NEAREST)
        ground.alpha_composite(im,((60-im.width)//2,52-im.height))
        parts[key]=ground

if __name__=="__main__":make()
