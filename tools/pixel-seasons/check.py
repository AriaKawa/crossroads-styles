"""Check Pixel V2 slot coverage and every resolved raster against the source catalog."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import sys
from PIL import Image

root = Path(__file__).resolve().parents[2] / "hibit-art"
manifest = json.loads((root/"seasons/manifest.json").read_text())
catalog = Path(sys.argv[1]).read_bytes()
assert hashlib.sha256(catalog).hexdigest() == manifest["catalogSha256"], "catalog revision mismatch"
slots = json.loads(catalog)["slots"]
assert set(slots) == set(manifest["slots"]), "slot names differ from Crossroads"
records = manifest["slots"] | manifest["extras"]
seasons = manifest["seasons"]
assert seasons == ["Spring", "Summer", "Autumn", "Winter"]
base = {}
for key, rec in records.items():
    if key in slots:
        assert rec["base"] == slots[key]["group"] + "/" + key + ".png"
    with Image.open(root/rec["base"]) as im:
        im.load()
        base[key] = im.convert("RGBA")
    assert base[key].getbbox(), key
    assert all(name in rec for name in seasons), key
assert all(records[k]["Summer"] == "base" for k in records)

# A second visible wall can pass a uniqueness test. Verify both side silhouettes
# against the authored flat elevations and ensure supplemental art cannot mask them.
extras = json.loads((root/"additions/manifest.json").read_text())["seasons"]
sides = [key for key in slots if key.endswith(("_E","_W"))]
assert len(sides) == 54
for key in sides:
    template = Image.open(root.parent/"assets/directions-v2/current"/(key+".webp")).convert("RGBA")
    shape = template.crop(template.getbbox()).getchannel("A")
    original = base[key].crop(base[key].getbbox()).getchannel("A")
    assert shape.resize(original.size,Image.Resampling.NEAREST).tobytes() == original.tobytes(), key
    assert all(key not in extras[season] for season in seasons), key
for season in seasons:
    counts = Counter()
    rects = set()
    sheet = Image.open(root/"seasons"/(season.lower()+".png")).convert("RGBA") if season!="Summer" else None
    def resolve(key, visited):
        assert key not in visited, ("cyclic alias", key)
        ref = records[key][season]
        if ref == "base": return base[key]
        if isinstance(ref,str): return resolve(ref,visited|{key})
        x,y,w,h = ref
        assert sheet and 0<=x<x+w<=sheet.width and 0<=y<y+h<=sheet.height, (key,ref)
        assert base[key].size == (w,h), ("size",key)
        im = sheet.crop((x,y,x+w,y+h))
        assert im.getbbox(), ("empty",key)
        if key!="forest-canopies":
            assert im.getchannel("A").tobytes() == base[key].getchannel("A").tobytes(), ("alpha / anchors",key)
        return im
    for key,rec in records.items():
        ref = rec[season]
        im = resolve(key,set())
        if isinstance(ref,list):
            assert tuple(ref) not in rects, ("duplicate atlas entry",ref)
            rects.add(tuple(ref))
        if key in slots:
            counts["atlas" if isinstance(ref,list) else "base" if ref=="base" else "alias"]+=1
    assert sum(counts.values())==len(slots)
    print(season,dict(counts))
print(f"{len(slots)} original slots, {len(slots)*len(seasons)} seasonal assignments, {len(manifest['extras'])} scene atlases")
