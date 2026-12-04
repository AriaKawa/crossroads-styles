import {riverHalfWidth} from "./rat-battlefield.js?v=stone-banks-1";
import {makeArch} from "./stone-arch.js?v=1";

const roadUrl = new URL("../rat-city/woodland-road.webp", import.meta.url);
const seasons = new Map();
let artwork, fallback, loading;
export const crossingReady = () => Boolean(artwork);

export function loadCrossingArt() {
  return loading ??= (async () => {
    const image = new Image();
    image.src = roadUrl;
    await image.decode();
    artwork = image;
    seasons.clear();
  })().catch(error => { loading = undefined; throw error; });
}

export function riverCenter(y, road) {
  return 11.5 + .35 * Math.sin((y - road) / 2.6);
}

// The bridge is part of the road even while its texture is loading.
function baseRoad() {
  const c = document.createElement("canvas");
  c.width = 176;
  c.height = 32;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#74694e";
  ctx.fillRect(0,2,176,28);
  for (let row = 0; row < 8; row++) {
    for (let col = -1; col < 23; col++) {
      const x = col * 8 + (row % 2) * 4;
      const y = row * 4;
      const worn = row === 3 || row === 4;
      ctx.fillStyle = worn ? "#8b7b60" : ["#918770","#807b62","#837962"][(col + row + 3) % 3];
      ctx.fillRect(x,y + 1,7,3);
      ctx.fillStyle = worn ? "#938367" : "#a0977b";
      ctx.fillRect(x + 1,y + 1,4,1);
    }
  }
  return c;
}

const clamp = n => Math.min(1, Math.max(0,n));
function seasonalRoad(image, season) {
  if (season === "Summer") return image;
  const c = document.createElement("canvas");
  c.width = image.width;
  c.height = image.height;
  const ctx = c.getContext("2d");
  ctx.drawImage(image,0,0);
  const pixels = ctx.getImageData(0,0,c.width,c.height);
  const p = pixels.data;
  for (let y = 0; y < c.height; y++) {
    const verge = Math.abs(2 * y / (c.height - 1) - 1);
    for (let x = 0; x < c.width; x++) {
      const i = 4 * (y * c.width + x);
      if (!p[i + 3]) continue;
      const r = p[i], g = p[i + 1], b = p[i + 2];
      if (season === "Winter") {
        const light = r * .28 + g * .58 + b * .14;
        const grain = clamp((light - 46) / 115);
        const u = 2 * Math.PI * x / c.width;
        const drift = .06 * Math.sin(u * 3) + .035 * Math.cos(u * 7);
        const snow = .13 + .10 * grain + .73 * clamp((verge - .34 + drift) * 1.9) * (.63 + .37 * grain);
        const white = 157 + light * .34;
        p[i] += (white - r) * snow;
        p[i + 1] += (white + 9 - g) * snow;
        p[i + 2] += (white + 16 - b) * snow;
      } else {
        const moss = clamp((g - b - 4) / 24) * clamp((g - r + 19) / 19);
        p[i] += (season === "Autumn" ? 20 : -5) * moss;
        p[i + 1] += (season === "Autumn" ? -11 : 13) * moss;
        p[i + 2] += (season === "Autumn" ? -6 : 2) * moss;
      }
    }
  }
  ctx.putImageData(pixels,0,0);
  return c;
}

function materials(season) {
  if (!seasons.has(season)) {
    const source = artwork ?? (fallback ??= baseRoad());
    seasons.set(season, {road:seasonalRoad(source,season), arch:makeArch(source,season)});
  }
  return seasons.get(season);
}

function layout(view, roadY) {
  const s = view.s;
  const center = view.bx + 11.5 * s;
  const lane = Math.min(1.75 * s, (view.h - roadY + 4) * 1.42);
  const top = roadY - lane * .29;
  const depth = lane * .95;
  const back = top + depth * .12, front = top + depth * .86;
  // Trace the channel at both road edges and at the foot of the downstream arch.
  // The extra stone on either end seats the abutments in dry ground.
  let reach = 0;
  for (const y of [back, roadY, front + s * .63]) {
    const offset = (riverCenter((y - roadY) / s, 0) - 11.5) * s;
    reach = Math.max(reach, Math.abs(offset) + riverHalfWidth(y,s));
  }
  const half = reach + 3 * Math.max(1,Math.round(s * .055)) + s * .39;
  return {center, top, depth, back, front, half, unit:2 * half / 128};
}

// Step the rise in screen pixels to keep a continuous wheel track over the arch.
function drawRoad(ctx, road, view, bed) {
  const rise = Math.max(1, Math.round(bed.unit * 5));
  const ramp = bed.half * 1.32;
  const scale = ctx.getTransform().a;
  const snap = x => Math.round(x * scale) / scale;
  const bands = [];
  for (let step = 1; step <= rise; step++) {
    const distance = ramp * Math.acos(2 * (step - .5) / rise - 1) / Math.PI;
    bands.push(distance);
  }
  let x1 = 0;
  for (let step = 0; step < rise; step++) {
    const x2 = snap(bed.center - bands[step]);
    drawRoadSection(ctx,road,bed,x1,x2,step);
    x1 = x2;
  }
  for (let step = rise; step > 0; step--) {
    const x2 = snap(bed.center + bands[step - 1]);
    drawRoadSection(ctx,road,bed,x1,x2,step);
    x1 = x2;
  }
  drawRoadSection(ctx,road,bed,x1,view.w,0);
}

function drawRoadSection(ctx, road, bed, start, end, lift) {
  if (end <= start) return;
  const {center, top, depth, back, front, half, unit} = bed;
  const left = center - half, right = center + half;
  const wing = half * .29;
  // Keep the texture phase through the span. Only trim its grassy outer fringe,
  // tapering it into the ends of the parapets on each bank.
  ctx.save();
  ctx.beginPath();
  ctx.rect(start,top - lift,end - start,depth + 1);
  ctx.clip();
  ctx.translate(0,-lift);
  ctx.beginPath();
  ctx.moveTo(start < left ? start : left,top);
  ctx.lineTo(left,top);
  ctx.lineTo(left + wing,back);
  ctx.lineTo(right - wing,back);
  ctx.lineTo(right,top);
  ctx.lineTo(Math.max(end,right),top);
  ctx.lineTo(Math.max(end,right),top + depth);
  ctx.lineTo(right,top + depth);
  ctx.lineTo(right - wing,front + unit * 2);
  ctx.lineTo(left + wing,front + unit * 2);
  ctx.lineTo(left,top + depth);
  ctx.lineTo(Math.min(start,left),top + depth);
  ctx.closePath();
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const repeat = depth * road.width / road.height;
  for (let j = Math.floor((start - center - .5) / repeat); center + j * repeat < end + .5; j++) {
    const x1 = Math.round(center + j * repeat), x2 = Math.round(center + (j + 1) * repeat);
    ctx.save();
    if (j % 2) { ctx.translate(x1 + x2,0); ctx.scale(-1,1); }
    ctx.drawImage(road,x1,top,x2 - x1,depth);
    ctx.restore();
  }
  ctx.restore();
}

export function paintBattleCrossing(ctx, view, roadY, season) {
  const {road, arch} = materials(season);
  const bed = layout(view,roadY);
  const {center, half, unit, back, front} = bed;
  const left = center - half, width = 2 * half;
  ctx.save();
  // Cast the barrel's shadow onto the existing water, visible through the opening.
  ctx.fillStyle = "#1f363b66";
  ctx.beginPath();
  ctx.ellipse(center + 3 * unit,front + 14 * unit,half * .62,unit * 12,0,0,Math.PI * 2);
  ctx.fill();
  const rise = Math.max(1, Math.round(unit * 5));
  ctx.fillStyle = "#26352645";
  for (const side of [-1,1]) {
    ctx.beginPath();
    ctx.ellipse(center + side * half * .74, front + unit * 19, half * .26, 6 * unit, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  drawRoad(ctx,road,view,bed);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(arch,0,0,128,9,left,back - rise - 5 * unit,width,9 * unit);
  ctx.drawImage(arch,left,front - rise - unit,width,arch.height * unit);
  ctx.restore();
}

const cloth = {
  player:["#294c52","#446e6b","#d2c39a"],
  rat:["#543d42","#8b5454","#d7b68c"],
  neutral:["#696958","#aca990","#dad6bc"]
};
export function paintCrossingFlag(ctx, view, roadY, owner, time) {
  const {center, half, unit, back} = layout(view,roadY);
  const x = Math.round(center + half * .73), y = Math.round(back - 6 * unit);
  const s = view.s, px = Math.max(1, Math.round(s * .032));
  const top = y - Math.round(s * .70);
  const length = Math.max(6, Math.round(s * .43));
  const height = Math.max(3, Math.round(s * .18));
  const [hem, face, thread] = cloth[owner] ?? cloth.neutral;
  ctx.save();
  ctx.fillStyle = "#494536";
  ctx.fillRect(x,y - 2 * unit,px * 2,3 * unit);
  ctx.fillRect(x,top,px * 2,y - top);
  ctx.fillStyle = "#98876b";
  ctx.fillRect(x,top,px,y - top);
  for (let i = 0; i < length; i += px) {
    const u = i / length;
    const wave = Math.round(Math.sin(u * 5 - time / 245) * u * px);
    const h = Math.max(px, Math.round(height * (1 - u * .46)));
    const row = top + px + Math.round(u * height * .28) + wave;
    ctx.fillStyle = hem;
    ctx.fillRect(x + px * 2 + i,row,px,h);
    ctx.fillStyle = u < .16 ? thread : face;
    ctx.fillRect(x + px * 2 + i,row,px,Math.max(px,h - px));
    if (u > .60 && u < .88) {
      ctx.fillStyle = hem;
      ctx.fillRect(x + px * 2 + i,row + h - 2 * px,px,px);
    }
  }
  ctx.restore();
}
