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
# Independently authored orthographic profiles use their own accepted silhouettes.
authored_alpha = {
    "gatherer_W": "b97c51d041f79520c2ed3ce8eed72d31ca02439eedadf903cae3f177d060bcd9",
    "gatherer_E": "6f07839b7b6dac287f0428d24d3c8c5291411d759f345f2c71e65a50fc0f5d15",
    "gatherer2_W": "89f3a7779a4744556ce24e0c2977d078b7317940f60695c4d2a281bd4c724d96",
    "gatherer2_E": "bd52ded8ce14a191294e46e3a07b4414681003cef25815f234819d9080393075",
    "gatherer3_W": "0b20860c53396be4128e2da3c4aa28f35066c5c8440de676439ae6c0de4b5fdc",
    "gatherer3_E": "6ba643c2b58cf63d049025a4a002b3ca03863a91849720b31628cd8a9b9ac661",
    "roadwright_W": "41e63a0cbf17b6e3cffa6791991d5058547df1eb5ad8677e379d6071eca6a07c",
    "roadwright_E": "dfefe451903ba13899f55065931115095fa428ff0184e4f7bd9ea41040b4d2d4",
    "market_W": "3cda58c90621bba8374323c86208eba92b235b938d6bca872980dcd5c3b0f89b",
    "market_E": "29673fa1e8863416a0ffa2fcbad0ed507fba398e025d625d7701936e15998964",
    "cottage_W": "01a626f8b54b2f18cb0fa0aa071a2a1a719d9eff9af4ae60e9d5be9d7a23d5ff",
    "cottage_E": "d2689aec2b9587cbf75836ace66d73d48922d957d9c1cf8d995218086bcb1e63",
    "cottage2_W": "11d805db8ece518219e50aad3851fce2cb3264b71f73914ecd24cc922c708072",
    "cottage2_E": "bce67cd49510bf6716108c6f9732291b910854ac276fb75456c7ddf4eaf6f0fb",
}
for key in sides:
    template = Image.open(root.parent/"assets/directions-v2/current"/(key+".webp")).convert("RGBA")
    shape = template.crop(template.getbbox()).getchannel("A")
    original = base[key].crop(base[key].getbbox()).getchannel("A")
    if key in authored_alpha:
        assert hashlib.sha256(base[key].getchannel("A").tobytes()).hexdigest() == authored_alpha[key], key
    else:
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
