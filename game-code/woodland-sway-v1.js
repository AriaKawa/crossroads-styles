export const daylightShadow = .86;

// Keep the mockup's blue-green reflected light below the warm, sunlit leaves.
export function lightSummerCrown(pixels, exposure) {
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const red = pixels[i], green = pixels[i + 1], blue = pixels[i + 2];
    const luminance = .25 * red + .65 * green + .10 * blue;
    const shade = Math.max(0, Math.min(1, (180 - luminance) / 140));
    const foliage = green >= red * .91;
    pixels[i] = red * (.60 + .40 * exposure) * (1 - shade * (foliage ? .43 : .15));
    pixels[i + 1] = green * (.69 + .31 * exposure) * (1 - shade * .24);
    pixels[i + 2] = blue * (.87 + .13 * exposure) + (foliage ? 11 * shade : 0);
  }
}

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

// Cache groups of crowns with nearby root depths. Move only strips above the
// highest root in each group, so the trunks stay planted throughout the sway.
function drawBand(target, band, frame, sunlight, season, spriteFor) {
  const {canvas, ctx, left, top, density, trees} = band;
  if (band.light !== sunlight) {
    ctx.clearRect(left, top, canvas.width/density, canvas.height/density);
    for (const item of trees) {
      const tree = item.tree;
      const sprite = spriteFor(season, tree.cover ?? tree.key, tree.v, (tree.exposure ?? 2)*sunlight);
      if (sprite) ctx.drawImage(sprite, item.x, item.y, item.width, item.height);
    }
    band.light = sunlight;
  }
  const crownRows = Math.min(canvas.height,Math.max(0,Math.round((band.root-top)*density)));
  const bend = bendAt(frame, trees[0].seed, band.scale*density);
  const shifts = [bend, Math.round(bend*.5), Math.round(bend*.2), 0];
  const ends = [.31,.54,.75].map(r => Math.round(crownRows*r)).concat(canvas.height);
  let start = 0;
  for (let i=0; i<ends.length; i++) {
    const height = ends[i]-start;
    if (height>0) target.drawImage(canvas,0,start,canvas.width,height,left+shifts[i]/density,
      top+start/density,canvas.width/density,height/density);
    start = ends[i];
  }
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
    for(let i=0;i<trees.length;){
      const first=i++, depth=trees[first].tree.y;
      while(i<trees.length && trees[i].tree.y<depth+.44)i++;
      const group=trees.slice(first,i);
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
      bands.push({trees:group,canvas,ctx:paint,left:x,top:y,density,root:top+depth*scale,scale,light:-1});
    }
    const composite=document.createElement("canvas");
    composite.width=Math.ceil(view.w*density);composite.height=Math.ceil(view.h*density);
    const paint=composite.getContext("2d");paint.setTransform(density,0,0,density,0,0);paint.imageSmoothingEnabled=false;
    visible={key,bands,composite,paint,frame:-1,light:-1};
    visibleGroves.set(forest,visible);
  }
  const {bands}=visible;
  if (!bands.length) return;
  const sunlight=Math.round(Math.min(1,light/daylightShadow)*12)/12;
  if(visible.frame!==frame || visible.light!==sunlight){
    visible.paint.clearRect(0,0,view.w,view.h);
    for(const band of bands)drawBand(visible.paint,band,frame,sunlight,forest.season,spriteFor);
    visible.frame=frame;visible.light=sunlight;
  }
  ctx.drawImage(visible.composite,0,0,visible.composite.width/density,visible.composite.height/density);
}

// The static ground and interpolated shadows are independent of treetop motion.
export function drawForestBackdrop(ctx,forest,view,left,top,chunkSize,frame,light,chunks,dirty,spriteFor,shadowFor,drawRoad,time,drawDeer){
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
  const repaintFloor = dirty || forest.floorKey !== key;
  // A siege draws both towns between the forest floor and the overhanging crowns.
  const foreground = forest.foreground;
  if (foreground && (animated || repaintFloor)) foreground.clearRect(0, 0, view.w, view.h);
  if(repaintFloor){
    if(floor.width!==width||floor.height!==height){floor.width=width;floor.height=height}
    const paint=floor.getContext("2d",{alpha:false});
    paint.setTransform(density,0,0,density,0,0);paint.imageSmoothingEnabled=false;
    paint.fillStyle=forest.meadow;paint.fillRect(0,0,view.w,view.h);
    const size=chunkSize*view.s;
    for(const {ch,sx,sy} of chunks)paint.drawImage(ch.groundBitmap??ch.ground,sx,sy,size+.5,size+.5);
    // Paint the road on the ground so shadows and overhanging crowns cover it.
    drawRoad(paint,view,forest.season,light);
    for(const {ch,sx,sy} of chunks)shadowFor(paint,ch,sx,sy,size,light);
    if(!animated){
      const crowns = foreground ?? paint;
      drawDeer(crowns,forest,view,left,top,time,true);
      for(const {ch,sx,sy} of chunks)crowns.drawImage(ch.canopy,sx,sy,size+.5,size+.5);
      crowns.globalAlpha=Math.min(1,light.intensity/daylightShadow);
      for(const {ch,sx,sy} of chunks)if(ch.litCanopy)crowns.drawImage(ch.litCanopy,sx,sy,size+.5,size+.5);
      crowns.globalAlpha=1;
    }
    forest.floorKey=key;
  }
  ctx.drawImage(floor,0,0,width/density,height/density);
  if(animated){
    const crowns = foreground ?? ctx;
    drawDeer(crowns,forest,view,left,top,time,false);
    drawWoodland(crowns,forest,view,left,top,chunkSize,frame,light.intensity,spriteFor);
  }
}


// Small breaks in the canopy reveal patches of rock, ferns and flowers.
// Coordinates are in board tiles so these patches stay put across seasons.
export function woodlandCover(x, y, roll, kind) {
  const hollow = Math.sin(x*1.58 + y*.67) + Math.sin(y*1.31 - x*.45);
  if (roll > (hollow > .94 ? .77 : .09)) return;
  if (kind < .16) return "stone";
  if (kind < .64) return "fern";
  return kind < .83 ? "pinkFlowers" : "whiteFlowers";
}

export const understoryCells = {stone:12, fern:13, pinkFlowers:14, whiteFlowers:15};

// Shade the low-value foliage most strongly, leaving the sunlit leaf tips intact.
export function shadeWoodland(data, winter) {
  for (let i=0; i<data.length; i+=4) {
    if (!data[i+3]) continue;
    const red=data[i], green=data[i+1], blue=data[i+2];
    const luminance = red*.27 + green*.64 + blue*.09;
    const shadow = Math.max(0, Math.min(1, (183-luminance)/144)) * (winter ? .55 : 1);
    const sun = winter ? 0 : Math.max(0, (luminance-112)/143);
    data[i] = red*(1-.46*shadow+.15*sun);
    data[i+1] = green*(1-.31*shadow+.10*sun);
    data[i+2] = blue*(1-.27*shadow) + 3*shadow;
  }
}
