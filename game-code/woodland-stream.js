import {riverHalfWidth} from "./rat-battlefield.js?v=stone-banks-1";

const source = new URL("../rat-city/woodland-stream.webp", import.meta.url);
const seasons = ["Spring","Summer","Autumn","Winter"];
let atlas, pending;

export const riverReady = () => Boolean(atlas);
function loadRiverArt() {
  return pending ??= (async () => {
    const image = new Image();
    image.src = source;
    await image.decode();
    atlas = image;
  })().catch(error => { pending = undefined; throw error; });
}

function sampleTile(width, height, season) {
  const tile = document.createElement("canvas");
  tile.width = width;
  tile.height = height;
  const paint = tile.getContext("2d");
  if (atlas) {
    const swatch = atlas.width / seasons.length;
    const index = Math.max(0, seasons.indexOf(season));
    paint.imageSmoothingQuality = "high";
    paint.drawImage(atlas,index * swatch,0,swatch,atlas.height,0,0,width,height);
  } else {
    // Leave the actual meadow showing through the wet fringe during loading.
    const gradient = paint.createLinearGradient(0,0,width,0);
    const shallow = season === "Winter" ? "#799296" : "#658a79";
    const deep = season === "Winter" ? "#3d6672" : "#315e69";
    for (const [stop,color] of [[0,"#52725800"],[.12,shallow],[.36,deep],[.68,deep],[.88,shallow],[1,"#52725800"]]) {
      gradient.addColorStop(stop,color);
    }
    paint.fillStyle = gradient;
    paint.fillRect(0,0,width,height);
  }
  return tile;
}

// Use the woodland's own seasonal understory art at the waterline. Clusters
// stay in world space when the battlefield resizes and leave the abutments clear.
function dressShore(ctx, view, centerAt, roadY, stone, fern) {
  const {s,by} = view;
  const spacing = 1.27 * s;
  const start = Math.floor(-by / spacing) - 1;
  const end = Math.ceil((view.h - by) / spacing) + 1;
  ctx.imageSmoothingQuality = "high";
  for (let i = start; i < end; i++) {
    const seed = random(i + 117);
    const y = by + (i + .15 + .7 * seed) * spacing;
    if (y > roadY - s * .76 && y < roadY + s * 1.65) continue;
    const side = random(i + 81) > .48 ? 1 : -1;
    const radius = riverHalfWidth(y,s);
    const stonePatch = random(i + 193) < .47;
    const sprite = stonePatch ? stone : fern;
    if (!sprite) continue;
    const x = centerAt(view,y) + side * radius * (stonePatch ? .94 : 1.12);
    const width = s * (.48 + seed * .30);
    const height = width * sprite.height / sprite.width;
    ctx.drawImage(sprite,x - width / 2,y - height * .94,width,height);
    if (stonePatch && stone && seed > .43) {
      const small = width * .54;
      ctx.drawImage(stone, x - side * small * .75 - small / 2,y + s * .08 - height * .51,
        small,height * .54);
    }
  }
}

function paintBed(view, density, season, centerAt, roadY, stone, fern) {
  const {s, bx, by} = view;
  const left = Math.floor((bx + (11.5 - 1.85) * s) * density);
  const bed = document.createElement("canvas");
  bed.width = Math.ceil(3.7 * s * density) + 2;
  bed.height = Math.ceil(view.h * density);
  const paint = bed.getContext("2d");
  // Downsample the art once at game scale before bending it along the two banks.
  const tile = sampleTile(Math.max(8,Math.round(1.86 * s * density)),
    Math.max(16,Math.round(5.9 * s * density)),season);
  const origin = Math.round(by * density) - Math.round(tile.height * .31);
  for (let row = 0; row < bed.height; row++) {
    const y = (row + .5) / density;
    const radius = riverHalfWidth(y,s) / .77;
    const center = centerAt(view,y);
    const along = (y - by) / s;
    const west = radius + s * (.045 * Math.sin(along * 2.7) + .021 * Math.sin(along * 4.3));
    const east = radius + s * (.051 * Math.cos(along * 1.7) + .022 * Math.sin(along * 5.1));
    const x1 = Math.round((center - west) * density) - left;
    const x2 = Math.round((center + east) * density) - left;
    const sample = ((row - origin) % tile.height + tile.height) % tile.height;
    paint.drawImage(tile,0,sample,tile.width,1,x1,row,x2 - x1,1);
  }
  paint.setTransform(density,0,0,density,-left,0);
  dressShore(paint,view,centerAt,roadY,stone,fern);
  return {bed, x:left / density, stone, fern};
}

function random(i) {
  const n = Math.sin(i * 127.1 + 17.3) * 43758.5453;
  return n - Math.floor(n);
}

// The current advances with the match clock. Its small curved reflections drift
// along the channel while submerged stones, overhanging grass and frost stay put.
function drawCurrent(ctx, view, roadY, time, centerAt, season) {
  const {s, by} = view;
  const clock = Math.floor(time / 80) * .08;
  const spacing = s * .76;
  const start = Math.floor(-by / spacing) - 1;
  const end = Math.ceil((view.h - by) / spacing);
  ctx.save();
  const opacity = ctx.globalAlpha;
  ctx.globalCompositeOperation = "soft-light";
  ctx.strokeStyle = season === "Winter" ? "#e1f4fa" : "#b9eadf";
  ctx.lineWidth = Math.max(.6,s * .028);
  ctx.lineCap = "round";
  for (let i = start; i <= end; i++) {
    const seed = random(i + 914);
    const phase = (clock * (.19 + seed * .11) + random(i + 225)) % 1;
    const y = by + (i + seed) * spacing + phase * s * .26;
    if (y > roadY - .7 * s && y < roadY + 1.8 * s) continue;
    const x = centerAt(view,y) + (random(i + 632) - .5) * 1.35 * riverHalfWidth(y,s);
    const radius = s * (.055 + .11 * seed) * (.7 + .3 * Math.sin(Math.PI * phase));
    const curl = s * (.025 + seed * .025);
    ctx.globalAlpha = opacity * .54 * Math.sin(Math.PI * phase) ** 2;
    ctx.beginPath();
    ctx.moveTo(x - radius,y - curl);
    ctx.quadraticCurveTo(x - radius * .22,y + curl,x + radius,y - curl * .45);
    ctx.stroke();
    if (seed > .6) {
      ctx.globalAlpha *= .58;
      ctx.beginPath();
      ctx.moveTo(x - radius * .39,y + 2 * curl);
      ctx.quadraticCurveTo(x,y + 2.7 * curl,x + radius * .76,y + 1.5 * curl);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function createStream(centerAt, spriteFor) {
  loadRiverArt().catch(error => console.warn("Using the base stream artwork",error));
  let key, raster;
  return {
    paint(ctx, view, season, roadY) {
      const density = ctx.getTransform().a;
      const next = [view.s,view.bx,view.by,view.h,density,season,riverReady()].join("/");
      const stone = spriteFor?.(season,"stone",0,2);
      const fern = spriteFor?.(season,"fern",0,2);
      if (next !== key || raster.stone !== stone || raster.fern !== fern) {
        raster = paintBed(view,density,season,centerAt,roadY,stone,fern);
        key = next;
      }
      ctx.drawImage(raster.bed,raster.x,0,raster.bed.width / density,raster.bed.height / density);
    },
    current(ctx, view, roadY, time, season) {
      drawCurrent(ctx,view,roadY,time,centerAt,season);
    }
  };
}
