"""Paint the authored orthographic side elevations using the current Pixel V2 materials."""
from pathlib import Path
import re
import numpy as np
from PIL import Image
from additions import ROOT, sprite_at, crop_visible

SHAPES = ROOT.parent / "assets/directions-v2/current"
# Roof hues on the V2 front elevations. Keep neutral stone, trim and masonry intact.
ROOFS = {"cottage": 2, "cottage2": 15, "cottage3": 155, "farm": 4, "farm2": 1,
         "farm3": 1, "hunter": 51, "gatherer": 49, "wolves": 180, "architect": 185,
         "cookhouse": 12, "roadwright": 112, "wizard": 185, "lumber": 14, "paver": 15}

def elevation(key, direction, front, target):
    model = crop_visible(Image.open(SHAPES / f"{key}_{direction}.webp").convert("RGBA"))
    hsv = np.array(model.convert("RGB").convert("HSV"))
    y = np.indices(hsv.shape[:2])[0]
    family = re.sub(r"\d+$", "", key)
    roof = (y < model.height * .46) & (hsv[:,:,1] > 72)
    hue = ROOFS.get(key, ROOFS.get(family))
    if hue is not None:
        hsv[:,:,0][roof] = hue
    # Map the planks, tiles, fittings and lit edges to colors from this exact tier.
    pixels = np.array(front)
    swatches = Image.fromarray(pixels[pixels[:,:,3]>180,:3][None,:,:])
    palette = swatches.quantize(72, method=Image.Quantize.MEDIANCUT)
    swatch_colors = palette.getpalette()[:3*len(palette.getcolors())]
    palette.putpalette((swatch_colors + swatch_colors[:3]*256)[:768])
    rgb = Image.fromarray(hsv, "HSV").convert("RGB").quantize(palette=palette,dither=Image.Dither.NONE).convert("RGBA")
    rgb.putalpha(model.getchannel("A"))
    return sprite_at(rgb,target)

if __name__ == "__main__":
    for side in sorted(SHAPES.glob("*_E.webp")):
        key = side.stem[:-2]
        # These hand-finished orthographic sides are now source artwork.
        if key in {"cottage","cottage2","market","farm","farm2","farm3","fisher",
                   "gatherer","gatherer2","gatherer3","wolves","wolves2","wolves3",
                   "roadwright","cookhouse","paver"}:
            continue
        front = Image.open(ROOT / "scene" / (key+".png")).convert("RGBA")
        for direction in ["W","E"]:
            target = ROOT / "scene" / f"{key}_{direction}.png"
            original = Image.open(target).convert("RGBA")
            elevation(key,direction,front,original).save(target,optimize=True)
