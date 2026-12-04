// Additional V2 views live beside the approved pack. Missing entries use its existing sprite.
const root = new URL("../hibit-art/additions/", import.meta.url);
const seasonNames = ["Spring","Summer","Autumn","Winter"];
const crops = new Map();
const urls = new Map();
const autumnColors = new WeakMap();
let loading;
let frames;
let sheets;

export function loadAdditions() {
  return loading ??= (async () => {
    const response = await fetch(new URL("manifest.json?v=copper-woodland-1", root));
    if (!response.ok) throw Error("Pixel V2 variations could not load");
    const [manifest, images] = await Promise.all([response.json(), Promise.all(seasonNames.map(async season => {
      const image = new Image();
      image.src = new URL(season.toLowerCase() + (season === "Summer" ? ".png?v=tree-light-1" : ".png?v=copper-woodland-1"), root);
      await image.decode();
      return [season, image];
    }))]);
    frames = manifest.seasons;
    sheets = new Map(images);
  })().catch(error => { loading = undefined; throw error; });
}

export function addition(key, season) {
  const rect = frames?.[season]?.[key];
  if (!rect) return;
  const id = season + "/" + key;
  if (!crops.has(id)) {
    const [x,y,w,h] = rect;
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d").drawImage(sheets.get(season), x,y,w,h, 0,0,w,h);
    crops.set(id,canvas);
  }
  return crops.get(id);
}

export function additionUrl(key, season) {
  const sprite = addition(key, season);
  if (!sprite) return;
  const id = season + "/" + key;
  if (!urls.has(id)) urls.set(id,sprite.toDataURL());
  return urls.get(id);
}

export function mixedDeciduous(roll) {
  return roll < .08 ? "birch" : roll < .16 ? "willow" : "oak";
}

export function autumnFoliage(sprite, seed) {
  const index = ((seed % 4) + 4) % 4;
  if (!index) return sprite;
  let variants = autumnColors.get(sprite);
  if (!variants) autumnColors.set(sprite, variants = new Map());
  if (variants.has(index)) return variants.get(index);
  const canvas = document.createElement("canvas");
  canvas.width = sprite.width; canvas.height = sprite.height;
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  ctx.drawImage(sprite,0,0);
  const image = ctx.getImageData(0,0,canvas.width,canvas.height);
  const p = image.data;
  const [dr,dg,db] = [[0,0,0],[14,-14,-4],[-4,13,-6],[8,-19,10]][index];
  for (let i=0;i<p.length;i+=4) {
    if (!p[i+3]) continue;
    // Relight saturated leaves above the trunk, retaining painted shadows and bark.
    const row = Math.floor(i/(4*canvas.width));
    if (row > canvas.height*.80 || p[i]-p[i+2]<28 || p[i+1]-p[i+2]<10) continue;
    const strength = Math.min(1,(p[i]-p[i+2])/85);
    p[i]+=dr*strength; p[i+1]+=dg*strength; p[i+2]+=db*strength;
  }
  ctx.putImageData(image,0,0);
  variants.set(index,canvas);
  return canvas;
}
