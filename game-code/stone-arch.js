// A pixel-art elevation of a single-span masonry arch. The upper and lower
// curb use the same capstones. The opening stays transparent over the real river.
const W = 128, H = 36, RISE = 19, RADIUS = 36, SPRING = 29;
const SEGMENTS = 13;

function hash(x, y) {
  let h = Math.imul(x + 451, 37199) ^ Math.imul(y + 37, 131071);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

function stonePalette(road) {
  const sample = document.createElement("canvas");
  sample.width = 64;
  sample.height = 20;
  const ctx = sample.getContext("2d");
  ctx.drawImage(road, 0, 0, 64, 20);
  const row = ctx.getImageData(0, 4, 64, 1).data;
  return Array.from({length:64}, (_, x) => Array.from(row.subarray(x * 4, x * 4 + 3)));
}

function masonry(x, y, crest, radius, angle) {
  const depth = y - crest;
  if (depth < 5) {
    const joint = (x + 3) % 13;
    return {id:hash((x + 3) / 13 | 0, 7), shade:joint === 0 ? -28 :
      depth === 0 ? 14 : depth === 1 ? 10 : depth === 4 ? -20 : -3,
      snow:depth <= 1, moss:depth < 3};
  }
  if (radius < 1) {
    // Recessed stone on the underside catches a little of the river's cool light.
    return {id:hash(Math.floor(angle * 8), 21), shade:-48, wet:true};
  }
  if (radius < 1.28 && y <= SPRING) {
    const pos = angle * SEGMENTS / Math.PI;
    const stone = Math.min(SEGMENTS - 1, Math.floor(pos));
    const joint = Math.min(pos % 1, 1 - pos % 1);
    const bevel = radius > 1.235 ? 11 : radius < 1.065 ? -10 : 1;
    return {id:hash(stone, 27), shade:joint < .053 ? -27 : bevel + (stone === 6 ? 9 : 0)};
  }
  const course = Math.floor((y - 4) / 6);
  const shift = course % 2 ? 6 : 0;
  const block = Math.floor((x + shift) / 14);
  const joint = (x + shift) % 14;
  const row = (y - 4) % 6;
  return {id:hash(block, course), shade:joint === 0 || row === 5 ? -31 :
    row === 0 ? -1 : -12, wet:y > 24, moss:true};
}

export function makeArch(road, season) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(W, H);
  const palette = stonePalette(road);
  for (let x = 0; x < W; x++) {
    const edge = Math.min(x, W - 1 - x);
    const crest = Math.round(3 * (1 - Math.min(1, edge / 28)));
    // Short wing walls step back into the banks and meet broad, level footings.
    const bottom = Math.min(H - 1, 9 + 5 * Math.floor(edge / 5));
    const dx = (x + .5 - W / 2) / RADIUS;
    for (let y = crest; y <= bottom; y++) {
      const dy = Math.max(0, (SPRING - y) / RISE);
      const radius = Math.hypot(dx, dy);
      if (radius < .91 || (y > SPRING && Math.abs(dx) < 1)) continue;
      const face = masonry(x, y, crest, radius, Math.atan2(dy, dx));
      const grain = hash(x, y);
      const color = palette[face.id % palette.length];
      const shade = face.shade + grain % 9 - 4 + hash(x >> 1, y >> 1) % 7 - 3;
      const moss = face.moss && (hash(x >> 2, y >> 1) % 7 === 0);
      const i = (y * W + x) * 4;
      const snowy = season === "Winter" && face.snow && grain % 8 !== 0;
      for (let k = 0; k < 3; k++) {
        const damp = face.wet ? [-7, -2, 1][k] : 0;
        let value = color[k] + shade + damp + [-3,0,3][k];
        if (moss) value += [-8, 1, -14][k];
        if (snowy) value = value * .25 + [145, 153, 154][k];
        image.data[i + k] = value;
      }
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
