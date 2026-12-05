import {drawFlyover} from "./forest-wildlife.js?v=woodland-scale-3";
import {createStream, riverReady} from "./woodland-stream.js?v=2";
import {siegeSprite} from "./rat-battlefield.js?v=stone-banks-1";

import {crossingReady, paintBattleCrossing, riverCenter} from "./siege-crossing.js?v=stone-2";

// All recruits traverse this stretch before reaching their home standard.
export const approachLength = .06;

// Keep the bridge aligned with the river while the outer sections reach both strongholds.
export function roadProjection(view, posts) {
  const middle = view.bx + 11.5 * view.s;
  const laneWidth = 23 * view.s;
  const inset = Math.min(view.w * .11, Math.max(12, 1.66 * view.s));
  const inner = .18;
  const outer = .5 - posts.rat;
  return position => {
    const offset = position - .5;
    const distance = Math.abs(offset);
    if (distance <= inner) return middle + offset * laneWidth;
    if (distance > outer) {
      const progress = (distance - outer) / approachLength;
      const post = offset < 0 ? inset : middle * 2 - inset;
      const margin = Math.max(20, view.s * 2);
      const edge = offset < 0 ? -margin : view.w + margin;
      return post + progress * (edge - post);
    }
    const t = (distance - inner) / (outer - inner);
    return middle + Math.sign(offset) * (inner * laneWidth + t * (middle - inset - inner * laneWidth));
  };
}

function fieldLayout(road, spriteFor) {
  const stream = createStream((view,y) => view.bx + riverCenter((y - view.by) / view.s,road) * view.s, spriteFor);
  return {
    current:stream.current,
    plotX: index => 13 * index,
    reserve: (x, y) => Math.abs(y - road) < 1.7 || Math.abs(x - riverCenter(y, road)) < 1.17,
    paintWater(ctx, view, season) {
      const roadY = view.by + road * view.s;
      stream.paint(ctx,view,season,roadY);
      paintBattleCrossing(ctx, view, roadY, season);
    }
  };
}

// Use the Tycoon world and its normal canopy, wildlife and shadow passes on a two-city map.
// Composite at a steady resolution so the cinematic camera can zoom without rebuilding the forest.
export function createBattlefield(buildWorld, drawWorld, releaseChunk, drawWoodlandShadows, spriteFor) {
  let foreground, origin, sunlight;
  let world, canvas, layer, stamp, lastSeason, lastRoad, lastGrass, lastArt, lastMatch;
  function releaseWorld() {
    if (world) for (const chunk of world.chunks.values()) releaseChunk(chunk);
    world = undefined;
  }
  function paint(ctx, match, view, roadY, season, time, reduced, light, grass) {
    const road = Math.round((roadY - view.by) / view.s * 100) / 100;
    if (!world || season !== lastSeason || road !== lastRoad || grass !== lastGrass) {
      releaseWorld();
      const layout = fieldLayout(road,spriteFor);
      world = buildWorld(1, season, true, layout);
      world.paintWater = layout.paintWater;
      world.current = layout.current;
      lastSeason = season; lastRoad = road; lastGrass = grass; stamp = undefined;
    }
    const ready = Number(crossingReady()) + 2 * Number(riverReady());
    if (ready !== lastArt) {
      lastArt = ready;
      world.floorKey = stamp = undefined;
    }
    if (!canvas) {
      canvas = document.createElement("canvas");
      layer = canvas.getContext("2d", {alpha:false});
      foreground = document.createElement("canvas").getContext("2d");
    }
    const density = Math.min(1.5, window.devicePixelRatio || 1);
    const width = Math.round(view.w * density), height = Math.round(view.h * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = foreground.canvas.width = width;
      canvas.height = foreground.canvas.height = height;
      stamp = undefined;
    }
    const key = [view.bx,view.by,view.s,reduced ? -1 : Math.floor(time/83),
      Math.round(light.intensity*24),Math.round(light.length*24)].join("/");
    if (stamp !== key || match !== lastMatch) {
      layer.setTransform(density,0,0,density,0,0);
      foreground.setTransform(density,0,0,density,0,0);
      foreground.imageSmoothingEnabled = false;
      world.foreground = foreground;
      origin = view; sunlight = light;
      drawWorld(layer,world,view,0,time,reduced ? 0 : 1,light);
      stamp = key; lastMatch = match;
    }
    ctx.drawImage(canvas,0,0,view.w,view.h);
    if (!reduced) world.current(ctx,view,roadY,time,season);
  }
  // Called inside the plot clip after roads and before its buildings and workers.
  paint.shadows = ctx => drawWoodlandShadows(ctx, world, origin, 0, sunlight);
  paint.crowns = ctx => ctx.drawImage(foreground.canvas, 0, 0, origin.w, origin.h);
  paint.release = () => {
    releaseWorld();
    if (canvas) { canvas.width = 0; canvas.height = 0; }
    if (foreground) { foreground.canvas.width = 0; foreground.canvas.height = 0; }
    foreground = origin = sunlight = layer = canvas = lastMatch = lastGrass = lastArt = stamp = undefined;
  };
  return paint;
}

// Flyovers advance with the battle clock so a paused siege holds its sky still.
const skyClock = new WeakMap();
export function paintBattleSky(ctx, match, view, season, reduced, sound) {
  if (match.occupied || match.winner || reduced) return;
  const dt = match.time - (skyClock.get(match) ?? match.time);
  skyClock.set(match, match.time);
  drawFlyover(ctx, view, match.player, season, dt, reduced, sound);
}

let king, loadingKing;
export function loadCityKing() {
  return loadingKing ??= (async () => {
    const image = new Image();
    image.src = new URL("../rat-city/city-king.webp", import.meta.url);
    await image.decode();
    king = image;
  })().catch(error => { loadingKing = undefined; throw error; });
}

export function drawCityKing(ctx, x, foot, size, time, fleeing) {
  if (!king) return;
  const stride = fleeing ? Math.abs(Math.sin(time / 78)) : 0;
  const height = size * 1.22 + Math.round(size * .029 * Math.sin(time / 420));
  const width = height * king.naturalWidth / king.naturalHeight;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(foot));
  ctx.fillStyle = "#1b20176b";
  ctx.beginPath(); ctx.ellipse(0, 0, size * .35, size * .09, 0, 0, Math.PI * 2); ctx.fill();
  if (fleeing) ctx.rotate(.09);
  siegeSprite(ctx, king, 1, 1, 0, 0, 0, -Math.round(size * .14 * stride), width, height, fleeing);
  ctx.restore();
}
