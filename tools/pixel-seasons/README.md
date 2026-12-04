# Pixel V2

Pixel V1 and Pixel V2 run the same published Crossroads game, including the title screen, game modes, controls, village simulation, events, and saved progress. Both use the Original 2 pack identity for gameplay and placement. The Pixel V2 rendering hooks supply different images, palettes, and tree motion. Switching between the two in the gallery menu keeps the current board. The optional `?village=reference` route opens the gallery's fixed comparison board in either look.

The release adapter checks the SHA-256 of [the published V1 JavaScript](https://ariakawa.github.io/crossroads/assets/index-CFiK8U_8.js), checks its embedded catalog against [slots.json](slots.json), and requires every rendering hook to match exactly once. On upgrading V1, review the changed hooks and catalog before updating this pin. The accompanying V1 stylesheet is `index-DG9VSxnS.css`.

The [season manifest](../../hibit-art/seasons/manifest.json) resolves 317 game slots for spring, summer, autumn and winter. A slot can use its base image, another slot, or a rectangle in a seasonal sheet. UI, equipment, weather particles and Rat City animation sheets retain their authored colors where appropriate. The forest and village draw the same species. The V1 renderer picks the seeded autumn foliage colors. Reduced motion disables gentle sway.

## Rebuild and verify

Use Python with Pillow and NumPy. From the repository root run:

```sh
curl -fsSLo /tmp/crossroads-v1.js https://ariakawa.github.io/crossroads/assets/index-CFiK8U_8.js
python tools/pixel-seasons/build_release.py /tmp/crossroads-v1.js
python tools/pixel-seasons/reskin.py tools/pixel-seasons/slots.json
python tools/pixel-seasons/build.py tools/pixel-seasons/slots.json
python tools/pixel-seasons/check.py tools/pixel-seasons/slots.json
```

Serve the repository with `python -m http.server 8183`. With Node, Chromium and Playwright installed, run the following in a second shell. Set `CHROME_BIN` or `TEST_URL` if necessary.

```sh
node tools/pixel-seasons/parity.cjs /tmp/crossroads-v1.js
```

The test injects its probes into browser responses locally. It compares serialized game states against the unmodified release, checks all building views, woodland species, autumn variants and event sheets, and switches artwork on a paused board. The published module contains no test probes.
