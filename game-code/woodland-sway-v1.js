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

export function drawWoodland(ctx, forest, view, left, top, chunkSize, frame, light, spriteFor) {
  const scale = view.s;
  const trees = [];
  // Tree roots can sit outside the viewport while their crowns are visible.
  const cx0 = Math.floor((-left / scale - 2) / chunkSize);
  const cx1 = Math.floor(((view.w - left) / scale + 2) / chunkSize);
  const cy0 = Math.floor((-top / scale - 1) / chunkSize);
  const cy1 = Math.floor(((view.h - top) / scale + 3) / chunkSize);
  for (let cy = cy0; cy <= cy1; cy++) {
    for (let cx = cx0; cx <= cx1; cx++) {
      for (const tree of forest.trees.get(cx + "," + cy) ?? []) {
        const width = tree.scale * scale;
        const x = left + tree.x * scale;
        const y = top + tree.y * scale;
        if (x + width < 0 || x - width > view.w || y + width * 0.1 < 0 || y - width * 1.1 > view.h) continue;
        const seed = (Math.floor(tree.y * 3) + Math.floor(tree.x) + tree.v) % 29;
        trees.push({tree, x: Math.round(x - width / 2), y: Math.round(y - width * 132 / 128),
          width: Math.round(width), height: Math.round(width * 140 / 128), bend: bendAt(frame, seed, 128)});
      }
    }
  }
  trees.sort((a, b) => a.tree.y - b.tree.y);
  function layer(lit) {
    for (const item of trees) {
      const tree = item.tree;
      const sprite = spriteFor(forest.season, tree.key === "pine", tree.v, lit ? tree.exposure ?? 2 : 0);
      if (sprite) drawTreePose(ctx, sprite, item.bend, 132, item.x, item.y, item.width, item.height);
    }
  }
  layer(false);
  if (light > 0) {
    ctx.save();
    ctx.globalAlpha *= Math.min(1, light / 0.69);
    layer(true);
    ctx.restore();
  }
}
