"""Render brush thumbnails from the same seasonal sprites and materials as the board."""
from PIL import Image, ImageDraw

PICTURES = {"timber":"pine", "forest":"oak", "wheat":"wheat3", "orchard":"orchard",
            "grass":"flowers", "house":"cottage", "pasture":"animal-deer"}


def thumbnail(key,season,resolve):
    name=key.removeprefix("ui-tile-")
    grass=resolve("grass").convert("RGBA").resize((96,96),Image.Resampling.NEAREST).crop((18,18,78,78))
    if season!="Winter":
        grass=Image.alpha_composite(grass,Image.new("RGBA",grass.size,
                  (99,86,69,88) if season=="Autumn" else (29,59,59,112)))
    if name=="empty": return resolve("earth").resize((60,60),Image.Resampling.NEAREST)
    if name=="road":
        road=resolve("road").resize((60,60),Image.Resampling.NEAREST)
        grass.paste(road.crop((0,22,60,37)),(0,22))
        return grass
    if name=="pond":
        d=ImageDraw.Draw(grass)
        ice=season=="Winter"
        d.rounded_rectangle((4,6,55,54),radius=8,fill="#92a6aa" if ice else "#708357")
        d.rounded_rectangle((7,9,52,51),radius=5,fill="#c7d9df" if ice else "#67a497")
        d.line([(13,34),(22,34),(25,33)],fill="#e1e9e6" if ice else "#a4c9ad")
        return grass
    if name=="grass" and season=="Winter":return grass
    sprite=resolve("strawberryWinter" if name=="orchard" and season=="Winter" else PICTURES.get(name,name))
    im=sprite.crop(sprite.getbbox())
    if name=="wheat" and season=="Winter":return resolve("earth").resize((60,60),Image.Resampling.NEAREST)
    im.thumbnail((49,48),Image.Resampling.NEAREST)
    grass.alpha_composite(im,((60-im.width)//2,53-im.height))
    return grass
