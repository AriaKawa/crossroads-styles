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

function paintBand(band, frame, sunlight, season, spriteFor) {
  const ctx = band.ctx;
  ctx.clearRect(band.left,band.top,band.canvas.width/band.density,band.canvas.height/band.density);
  for (const item of band.trees) {
    if (item.sunlight !== sunlight) {
      const t = item.tree;
      item.sprite = spriteFor(season,t.key,t.v,(t.exposure ?? 2)*sunlight);
      item.sunlight = sunlight;
    }
    if (item.sprite) drawTreePose(ctx,item.sprite,bendAt(frame,item.seed,128),132,
      item.x,item.y,item.width,item.height);
  }
  band.frame=frame; band.light=sunlight;
}

export function drawWoodland(ctx, forest, view, left, top, chunkSize, frame, light, spriteFor) {
  const scale = view.s;
  const density = ctx.getTransform().a || 1;
  const key = [left, top, scale, view.w, view.h, density].join(",");
  let visible = visibleGroves.get(forest);
  if (!visible || visible.key !== key) {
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
            width: Math.round(width), height: Math.round(width * 140 / 128), seed});
        }
      }
    }
    trees.sort((a, b) => a.tree.y - b.tree.y);
    // Each band owns entire trees with consecutive root depths. Crowns can
    // overhang the next band without seams or a change in their overlap order.
    const bands=[];
    const size=Math.max(1,Math.ceil(trees.length/8));
    for(let i=0;i<trees.length;i+=size){
      const group=trees.slice(i,i+size);
      const x=Math.max(0,Math.floor(Math.min(...group.map(t=>t.x-t.width*.1))));
      const y=Math.max(0,Math.min(...group.map(t=>t.y)));
      const right=Math.min(view.w,Math.ceil(Math.max(...group.map(t=>t.x+t.width*1.1))));
      const bottom=Math.min(view.h,Math.max(...group.map(t=>t.y+t.height)));
      if(right<=x||bottom<=y)continue;
      const canvas=document.createElement("canvas");
      canvas.width=Math.ceil((right-x)*density);canvas.height=Math.ceil((bottom-y)*density);
      const paint=canvas.getContext("2d");
      paint.setTransform(density,0,0,density,-x*density,-y*density);
      paint.imageSmoothingEnabled=false;
      bands.push({trees:group,canvas,ctx:paint,left:x,top:y,density,frame:-1,light:-1});
    }
    visible={key,bands,next:0};
    visibleGroves.set(forest,visible);
  }
  const {bands}=visible;
  if (!bands.length) return;
  const sunlight=Math.round(Math.min(1,light/.69)*12)/12;
  // Spread pose work across redraws of the board. Always populate a new view
  // before presenting it. Round-robin scheduling also works at low frame rates.
  let painted=0;
  const budget=bands[0].frame<0?bands.length:Math.ceil(bands.length/3);
  for(let i=0;i<bands.length&&painted<budget;i++){
    const band=bands[visible.next];
    visible.next=(visible.next+1)%bands.length;
    if(band.frame===frame&&band.light===sunlight)continue;
    paintBand(band,frame,sunlight,forest.season,spriteFor);painted++;
  }
  for(const band of bands)ctx.drawImage(band.canvas,band.left,band.top,
    band.canvas.width/density,band.canvas.height/density);
}

// The static ground and interpolated shadows are independent of treetop motion.
export function drawForestBackdrop(ctx,forest,view,left,top,chunkSize,frame,light,chunks,dirty,spriteFor,shadowFor){
  const density=ctx.getTransform().a || 1;
  const width=Math.ceil(view.w*density),height=Math.ceil(view.h*density);
  const layout=[left,top,view.s,width,height,density].join(",");
  const now=performance.now();
  if(forest.floorLayout!==layout){
    forest.floorLayout=layout;forest.settledAt=now+80;
    visibleGroves.delete(forest);
  }
  const animated=frame>=0 && now>=forest.settledAt;
  const key=[layout,Math.round(light.intensity*48),Math.round(light.length*48),animated].join(",");
  const floor=forest.floor ??= document.createElement("canvas");
  if(dirty||forest.floorKey!==key){
    if(floor.width!==width||floor.height!==height){floor.width=width;floor.height=height}
    const paint=floor.getContext("2d",{alpha:false});
    paint.setTransform(density,0,0,density,0,0);paint.imageSmoothingEnabled=false;
    paint.fillStyle=forest.meadow;paint.fillRect(0,0,view.w,view.h);
    const size=chunkSize*view.s;
    for(const {ch,sx,sy} of chunks)paint.drawImage(ch.groundBitmap??ch.ground,sx,sy,size+.5,size+.5);
    for(const {ch,sx,sy} of chunks)shadowFor(paint,ch,sx,sy,size,light);
    if(!animated){
      for(const {ch,sx,sy} of chunks)paint.drawImage(ch.canopy,sx,sy,size+.5,size+.5);
      paint.globalAlpha=Math.min(1,light.intensity/.69);
      for(const {ch,sx,sy} of chunks)if(ch.litCanopy)paint.drawImage(ch.litCanopy,sx,sy,size+.5,size+.5);
      paint.globalAlpha=1;
    }
    forest.floorKey=key;
  }
  ctx.drawImage(floor,0,0,width/density,height/density);
  if(animated)drawWoodland(ctx,forest,view,left,top,chunkSize,frame,light.intensity,spriteFor);
}
