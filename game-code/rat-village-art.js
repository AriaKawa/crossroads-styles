// Exact frames from the existing Pixel V2 crop and animal sheets, packed together for the siege.
let loading;
let frames;
const views = new WeakMap();

export function loadRatVillageArt() {
  return loading ??= (async () => {
    const root = new URL("../rat-city/hibit-art/", import.meta.url);
    const sheet = new Image();
    sheet.src = new URL("village-sprites.png?v=1", root);
    const [response] = await Promise.all([fetch(new URL("village-sprites.json?v=1", root)), sheet.decode()]);
    if (!response.ok) throw Error("Could not load the Rat City sprite catalog");
    const catalog = await response.json();
    const decoded = {};
    for (const [season, slots] of Object.entries(catalog)) {
      const images = {};
      for (const [key, [x, y, w, h]] of Object.entries(slots)) {
        const cell = document.createElement("canvas");
        cell.width = w; cell.height = h;
        cell.getContext("2d").drawImage(sheet, x, y, w, h, 0, 0, w, h);
        images[key] = cell;
      }
      decoded[season] = images;
    }
    frames = decoded;
  })().catch(error => { loading = undefined; throw error; });
}

export function ratVillageView(base, season) {
  if (!base || !frames) return base;
  if (views.has(base)) return views.get(base);
  const overrides = frames[season];
  const animals = new Map(base.animals);
  const scene = {...base.scene, ...frames.shared, wolf: overrides["animal-wolf"]};
  for (const [key, sprite] of Object.entries(overrides)) {
    if (key.startsWith("animal-")) animals.set(key.slice(7), sprite);
    else if (key.startsWith("wolf-step-")) animals.set(key, sprite);
    else scene[key] = sprite;
  }
  const view = {...base, scene, animals};
  views.set(base, view);
  return view;
}

export function drawPondTrout(context, sheet, tileSize, progress) {
  const frameWidth = sheet.width / 2;
  const frame = progress >= 0.30 && progress < 0.70 ? 1 : 0;
  const width = tileSize * 0.36;
  const height = width * sheet.height / frameWidth;
  context.imageSmoothingEnabled = false;
  context.drawImage(sheet, frame * frameWidth, 0, frameWidth, sheet.height,
    -width / 2, -height / 2, width, height);
}
