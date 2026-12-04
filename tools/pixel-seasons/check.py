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
    "gatherer_W": "0b733d5f413f8ec6ab7cde7e40effbefcb3f2f02c78fd09ac11be9cfa97cd866",
    "gatherer_E": "9463873ebf121c05d1d0f6aaf752dce332e86b0d2e5b6f93ec2b5a79497a5397",
    "gatherer2_W": "53f54175bd053ca471d967449c95cecb0e24dab95b757eeb90be85033b0fe3fc",
    "gatherer2_E": "b2510b9f86a543c46e808e66f68c800692206a024f503cd6e629d46efd924bd3",
    "gatherer3_W": "b70c4b19b8ef929fcab6f048ee25407ebb2d745623bdcc332c74101a4227b5d9",
    "gatherer3_E": "6c5ebeafcc07515adcac4167eaeefc523c761879af9b9fc93dfe0ef8a480dc35",
    "roadwright_W": "37fb6501aa48fb0fd1d080ca2e0cd906c04c99e0c16145f4c9f34e8b71851996",
    "roadwright_E": "c4fd90f48e80e28d6439b3c60be38506d854a47cce914cf13dca1fc9c1424cca",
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
