// Resolve each Pixel V2 slot against the same seasonal catalog used by the pack builder.
const packRoot = new URL("../hibit-art/seasons/", import.meta.url);
let loading;
let catalog;
let sheets;
let current;
let uiSeason;
const crops = new Map();
const brushUrls = new Map();

export function loadPixelSeasons() {
  if (!loading) loading = (async () => {
    const response = await fetch(new URL("manifest.json?v=original-rules-1", packRoot));
    if (!response.ok) throw new Error("Could not load the Pixel V2 season catalog");
    const manifest = await response.json();
    const seasons = manifest.seasons.filter(name => name !== "Summer");
    const images = await Promise.all(seasons.map(async name => {
      const image = new Image();
      image.src = new URL(name.toLowerCase() + ".png?v=original-rules-1", packRoot);
      await image.decode();
      return [name, image];
    }));
    sheets = new Map(images);
    catalog = manifest;
  })().catch(error => { loading = undefined; throw error; });
  return loading;
}

function crop(key, season, rect) {
  const id = season + "/" + key;
  if (crops.has(id)) return crops.get(id);
  const [x, y, width, height] = rect;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(sheets.get(season), x, y, width, height, 0, 0, width, height);
  crops.set(id, canvas);
  return canvas;
}

function worldSlot(key, season, base) {
  const ref = catalog.slots[key][season];
  if (ref === "base") return base[key];
  if (typeof ref === "string") return worldSlot(ref, season, base);
  return crop(key, season, ref);
}

export function setPixelBase(scene, workers, animals, roles) {
  current = scene ? {scene, workers, animals, roles, views: new Map()} : null;
  uiSeason = undefined;
}

export function pixelView(season) {
  if (!current) return null;
  if (current.views.has(season)) return current.views.get(season);
  const {scene, workers, animals, roles} = current;
  const world = Object.fromEntries(Object.keys(scene).map(key => [key, worldSlot(key, season, scene)]));
  if (season !== "Winter") {
    const ground = document.createElement("canvas");
    ground.width = world.grass.width;
    ground.height = world.grass.height;
    const ctx = ground.getContext("2d");
    ctx.drawImage(world.grass, 0, 0);
    ctx.fillStyle = season === "Autumn" ? "#63564558" : "#1d3b3b70";
    ctx.fillRect(0, 0, ground.width, ground.height);
    world.grass = ground;
  }
  const seasonalWorkers = {};
  for (const [job, layers] of Object.entries(workers)) {
    seasonalWorkers[job] = {...layers};
    for (const [part, image] of Object.entries(layers)) {
      if (!image) continue;
      const key = "worker-" + roles[job].file + "-" + part;
      seasonalWorkers[job][part] = worldSlot(key, season, {[key]: image});
    }
  }
  const fauna = new Map();
  for (const [species, image] of animals) {
    const key = "animal-" + species;
    fauna.set(species, worldSlot(key, season, {[key]: image}));
  }
  const view = {scene: world, workers: seasonalWorkers, animals: fauna};
  current.views.set(season, view);
  return view;
}

export function pixelExtra(key, season, base) {
  if (!current) return base;
  const rect = catalog.extras[key][season];
  return rect === "base" ? base : crop(key, season, rect);
}

export function pixelBrushUrl(key, fallback) {
  if (!current || !uiSeason) return fallback;
  const rect = catalog.slots[key]?.[uiSeason];
  if (!Array.isArray(rect)) return fallback;
  const id = uiSeason + "/" + key;
  if (!brushUrls.has(id)) brushUrls.set(id, crop(key, uiSeason, rect).toDataURL());
  return brushUrls.get(id);
}

export function updatePixelBrushes(season, baseUrl, refreshImages) {
  if (!current || uiSeason === season) return;
  uiSeason = season;
  for (const key of Object.keys(catalog.slots)) {
    if (key.startsWith("ui-tile-")) {
      const url = pixelBrushUrl(key, baseUrl(key));
      document.documentElement.style.setProperty("--asset-" + key, 'url("' + url + '")');
    }
  }
  refreshImages();
}
