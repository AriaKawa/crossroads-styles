# Pixel V2 seasonal art

The original [Crossroads pack catalog](https://github.com/AriaKawa/crossroads-source/blob/d8fade55620fd1932f366ff98486ce2896d17643/crossroads-2/assets/slots.json) defines the 312 slot names. The published [season manifest](../../hibit-art/seasons/manifest.json) assigns every slot in Spring, Summer, Autumn and Winter. It also covers the Pixel V2 woodland and fence atlases.

Each season entry is either `base` for the existing PNG, a slot name for an alias, or an integer rectangle `[x, y, width, height]` in that season’s sheet. Summer uses the approved base pack. The scene renderer selects each pass independently during seasonal blends. The sandbox brush palette follows the current game season. Interface controls, tool layers and seasonal particle sprites keep their authored appearance. The game selects the weather particles appropriate to the season.

From this checkout, run the following commands with Python, Pillow and NumPy installed and the original source catalog available locally.

```sh
python tools/pixel-seasons/build.py /path/to/crossroads-2/assets/slots.json
python tools/pixel-seasons/check.py /path/to/crossroads-2/assets/slots.json
```

The check compares the catalog revision and exact slot set, resolves aliases, decodes the base files and sheets, and verifies bounds, dimensions, transparency and anchors. Within the woodland atlas, four deciduous crowns use winter branch silhouettes fitted around the original trunk roots.
