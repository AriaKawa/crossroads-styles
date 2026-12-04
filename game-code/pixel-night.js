// Light is painted after the night grade. Each emitter has a small core, a
// softer halo in the air, and a flattened reflection at the foot of the sprite.
const glowTextures = new Map();
function glowTexture(ground = false) {
  if (glowTextures.has(ground)) return glowTextures.get(ground);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const glow = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  if (ground) {
    glow.addColorStop(0, "#ffb458bd");
    glow.addColorStop(.28, "#ffad5099");
    glow.addColorStop(.62, "#f088403e");
    glow.addColorStop(1, "#b8623500");
  } else {
    glow.addColorStop(0, "#ffecac");
    glow.addColorStop(.09, "#ffc369df");
    glow.addColorStop(.28, "#ffa44580");
    glow.addColorStop(.59, "#f484382e");
    glow.addColorStop(1, "#da6b3200");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 96, 96);
  glowTextures.set(ground,canvas);
  return canvas;
}

// Locate a painted pane or an opaque mounting point once per facade variant.
const facadeSockets = new WeakMap();
function socket(sprite, bounds, facing, house, right) {
  let sockets = facadeSockets.get(sprite);
  if (!sockets) {
    const canvas = document.createElement("canvas");
    canvas.width = sprite.width;
    canvas.height = sprite.height;
    const ctx = canvas.getContext("2d", {willReadFrequently:true});
    ctx.drawImage(sprite, 0, 0);
    const rgba = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const w = bounds.right-bounds.left, h = bounds.bottom-bounds.top;
    const side = facing === "E" || facing === "W";
    sockets = [false,true].map(otherPane => {
      const fx = house ? (side ? (otherPane ? .64 : .36) : (otherPane ? .72 : .26))
                       : (facing === "E" ? .78 : .21);
      const fy = house ? .79 : .72;
      let best = Infinity, result = [fx,fy];
      for (let y=bounds.top+Math.floor(h*.58); y<bounds.bottom-h*.07; y++) {
        for (let x=bounds.left; x<bounds.right; x++) {
          const offset = (y*sprite.width+x)*4;
          if (rgba[offset+3]<210) continue;
          const nx = (x+.5-bounds.left)/w, ny = (y+.5-bounds.top)/h;
          const distance = (nx-fx)**2 + (ny-fy)**2;
          const luma = (rgba[offset]*.3+rgba[offset+1]*.6+rgba[offset+2]*.1)/255;
          const score = distance + (house ? .018*luma*luma : 0);
          if (score<best) { best=score; result=[nx,ny]; }
        }
      }
      return result;
    });
    facadeSockets.set(sprite,sockets);
  }
  return sockets[right ? 1 : 0];
}

export function facadeLight(cx, bottom, width, height, facing, house, seed, cell, sprite, bounds) {
  const [fx,fy] = socket(sprite,bounds,facing,house,seed%3===0);
  return {x:cx+(fx-.5)*width, y:bottom-(1-fy)*height, foot:bottom,
          cell, seed, kind:house ? "window" : "sconce"};
}

export function paintMoonlight(ctx, width, height, night) {
  // A cool, directional fill keeps the shaded woodland legible at midnight.
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = night;
  const sky = ctx.createLinearGradient(0, 0, width*.85, height);
  sky.addColorStop(0, "#3c548774");
  sky.addColorStop(.6, "#26375150");
  sky.addColorStop(1, "#25295652");
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, width+40, height+40);
  ctx.restore();
}

export function paintVillageLights(ctx, lights, night, time, reduced, obscured) {
  if (night <= 0 || !lights.length) return;
  const glow = glowTexture(), ground = glowTexture(true);
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.imageSmoothingEnabled = true;
  for (const light of lights) {
    const {x,y,foot,cell,seed,kind} = light;
    const visible = 1-(obscured?.(x,y) ?? 0);
    if (!visible) continue;
    const lamp = kind === "lamp", window = kind === "window";
    const shimmer = reduced ? 1 : .975 + .025*Math.sin(time*.0016+seed);
    const strength = night*visible*shimmer*(lamp ? 1 : .80+.20*Math.abs(Math.sin(seed*2.4)));
    const halo = cell*(lamp ? .32 : .19);
    const pool = cell*(lamp ? .83 : window ? .39 : .47);
    const groundX = x + (lamp ? .07 : -.025)*cell;
    const groundY = foot + cell*(lamp ? .065 : .025);
    ctx.globalAlpha = strength*(lamp ? .86 : .56);
    ctx.drawImage(ground, groundX-pool, groundY-pool*.43, 2*pool, pool*.86);
    ctx.globalAlpha = strength*(lamp ? .98 : .84);
    ctx.drawImage(glow, x-halo, y-halo, 2*halo, 2*halo);
    const pixel = Math.max(1, Math.round(cell*.025));
    const px = Math.round(x-pixel*.5), py = Math.round(y-pixel);
    ctx.globalAlpha = strength;
    ctx.fillStyle = lamp ? "#fff0b2" : window ? "#ffd078" : "#ffae57";
    ctx.fillRect(px, py, window ? 2*pixel : pixel, 2*pixel);
    ctx.fillStyle = "#fff5ce";
    ctx.fillRect(px, py, pixel, pixel);
  }
  ctx.restore();
}
