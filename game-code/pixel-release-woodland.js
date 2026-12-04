// Pixel V2 uses the same six-second motion on woodland and village trees.
const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const framesPerCycle = 72;
const poses = new WeakMap();
const recentPoses = new Set();
let cachedPixels = 0;
const pixelBudget = 12 * 1024 * 1024;

export function woodlandFrame(time, enabled) {
  return enabled && !motionPreference.matches
    ? Math.floor(time * framesPerCycle / 6000) % framesPerCycle
    : -1;
}

function bendAt(frame, seed, width) {
  const angle = frame * 2 * Math.PI / framesPerCycle;
  const lag = seed * 0.32;
  return Math.round(width * 0.061 * (Math.sin(angle + lag * 0.2) + 0.22 * Math.sin(2 * angle - lag)));
}

// Move whole pixel rows together so the canopy keeps its original pixel art.
// The curve meets the trunk with zero displacement and zero slope.
function pose(sprite, bend, root) {
  if (!bend) return sprite;
  let variants = poses.get(sprite);
  if (!variants) poses.set(sprite, variants = new Map());
  const cached = variants.get(bend);
  if (cached) {
    recentPoses.delete(cached);
    recentPoses.add(cached);
    return cached.canvas;
  }

  const padding = Math.abs(bend);
  const canvas = document.createElement("canvas");
  canvas.width = sprite.width + 2 * padding;
  canvas.height = sprite.height;
  const ctx = canvas.getContext("2d");
  let top = 0;
  let offset = bend;
  for (let row = 0; row <= sprite.height; row++) {
    const height = Math.max(0, Math.min(1, (root - row) / (sprite.height * 0.76)));
    const next = Math.round(bend * height ** 1.55);
    if (next === offset && row !== sprite.height) continue;
    if (row > top) ctx.drawImage(sprite, 0, top, sprite.width, row - top,
      padding + offset, top, sprite.width, row - top);
    top = row;
    offset = next;
  }
  // Keep only recently used poses, including during seasonal transitions.
  const entry = {canvas, bend, variants};
  variants.set(bend, entry);
  recentPoses.add(entry);
  cachedPixels += canvas.width * canvas.height;
  while (cachedPixels > pixelBudget) {
    const oldest = recentPoses.values().next().value;
    recentPoses.delete(oldest);
    oldest.variants.delete(oldest.bend);
    cachedPixels -= oldest.canvas.width * oldest.canvas.height;
  }
  return canvas;
}

export function drawTreePose(ctx, sprite, bend, root, x, y, width, height) {
  const frame = pose(sprite, bend, root);
  const pad = (frame.width - sprite.width) * width / (2 * sprite.width);
  ctx.drawImage(frame, x - pad, y, width + pad * 2, height);
}

export function drawVillageCrown(ctx, sprite, bounds, x, y, width, frame, seed, drawShadow) {
  const scale = width / (bounds.right - bounds.left);
  drawShadow(ctx, sprite, x, y, bounds, scale);
  drawTreePose(ctx, sprite, bendAt(frame, seed % 29, sprite.width), bounds.bottom,
    Math.round(x - bounds.cx * scale), Math.round(y - bounds.bottom * scale),
    Math.round(sprite.width * scale), Math.round(sprite.height * scale));
}

const visibleGroves = new WeakMap();

export function drawWoodland(ctx, forest, view, left, top, chunkSize, frame, spriteFor, boundsFor, widthFor) {
  const density = ctx.getTransform().a || 1;
  const key = [left, top, view.s, view.w, view.h, density].join(",");
  let visible = visibleGroves.get(forest);
  if (!visible || visible.key !== key) {
    const trees = [];
    const scale = view.s;
    const firstX = Math.floor((-left / scale - 1) / chunkSize);
    const lastX = Math.floor(((view.w - left) / scale + 1) / chunkSize);
    const firstY = Math.floor((-top / scale - 1) / chunkSize);
    const lastY = Math.floor(((view.h - top) / scale + 2) / chunkSize);
    for (let cy = firstY; cy <= lastY; cy++) {
      for (let cx = firstX; cx <= lastX; cx++) {
        for (const tree of forest.trees.get(cx + "," + cy) ?? []) {
          const x = left + tree.x * scale;
          const y = top + tree.y * scale;
          const sprite = spriteFor(tree.key, forest.season, tree.key === "pine" ? "evergreen" : "foliage", tree.v);
          const bounds = boundsFor(sprite);
          const ratio = widthFor(tree.key, scale) * tree.scale / (bounds.right - bounds.left);
          const dx = Math.round(x - bounds.cx * ratio), dy = Math.round(y - bounds.bottom * ratio);
          const w = Math.round(sprite.width * ratio), h = Math.round(sprite.height * ratio);
          if (dx + w * 1.1 < 0 || dx - w * .1 > view.w || dy + h < 0 || dy > view.h) continue;
          trees.push({y, sprite, dx, dy, w, h, root: bounds.bottom, seed: tree.v});
        }
      }
    }
    trees.sort((a, b) => a.y - b.y);
    const layer = document.createElement("canvas");
    layer.width = Math.max(1, Math.ceil(view.w * density));
    layer.height = Math.max(1, Math.ceil(view.h * density));
    const paint = layer.getContext("2d");
    paint.setTransform(density, 0, 0, density, 0, 0);
    paint.imageSmoothingEnabled = false;
    visible = {key, trees, layer, paint, frame: -1};
    visibleGroves.set(forest, visible);
  }
  if (visible.frame !== frame) {
    visible.paint.clearRect(0, 0, visible.layer.width / density, visible.layer.height / density);
    for (const item of visible.trees) {
      drawTreePose(visible.paint, item.sprite, bendAt(frame, item.seed, item.sprite.width), item.root,
        item.dx, item.dy, item.w, item.h);
    }
    visible.frame = frame;
  }
  ctx.drawImage(visible.layer, 0, 0, visible.layer.width / density, visible.layer.height / density);
}
