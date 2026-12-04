// The road, abutments and bridge deck share the original three troop lanes.
// Paint them into the woodland floor so tree shadows, night and the intro camera agree.
const urls = {
  road: new URL("../rat-city/woodland-road.webp", import.meta.url),
  bridge: new URL("../rat-city/toll-bridge.webp", import.meta.url)
};
let art, pending;
const seasons = new Map();
export const crossingReady = () => !!art;

export function loadCrossingArt() {
  return pending ??= Promise.all(Object.values(urls).map(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  })).then(([road, bridge]) => { art = {road, bridge}; })
    .catch(error => { pending = undefined; throw error; });
}

// The back rail and the trestles retain their proportions; only the walkable planks
// stretch in depth to meet the first and last file of troops on every screen.
const deckBack = .396, deckFront = .641;
function geometry(view, y) {
  const lane = Math.min(view.s * 1.75, (view.h - y + 4) * 1.42);
  const width = 6.18 * view.s;
  const center = view.bx + 11.5 * view.s;
  const back = y - .18 * lane, front = y + .52 * lane;
  const nativeHeight = width * art.bridge.height / art.bridge.width;
  return {lane, width, center, back, front, nativeHeight, top:back - nativeHeight * deckBack};
}

const clamp = value => Math.max(0,Math.min(1,value));
function seasonalSurface(image, kind, season) {
  if (season === "Summer") return image;
  const canvas = document.createElement("canvas");
  const width = canvas.width = image.width, height = canvas.height = image.height;
  const ctx = canvas.getContext("2d", {willReadFrequently:true});
  ctx.drawImage(image,0,0);
  const pixels = ctx.getImageData(0,0,width,height), p = pixels.data;
  // Grit and frost collect at the verges and the edges of planks. Keep the worn
  // middle passable and the timber beneath the bridge dark even in deep winter.
  for (let y=0; y<height; y++) {
    const v=y/(height-1);
    for (let x=0; x<width; x++) {
      const i=4*(width*y+x);
      if (!p[i+3]) continue;
      const red=p[i], green=p[i+1], blue=p[i+2];
      const moss=clamp((green-blue-4)/24)*clamp((green-red+19)/19);
      const u=x/width;
      if (season === "Winter") {
        const light=red*.28+green*.58+blue*.14;
        const raised=clamp((light-46)/115);
        const drift=.06*Math.sin(2*Math.PI*u*3)+.035*Math.cos(2*Math.PI*u*7);
        let amount;
        if (kind==="road") {
          const shoulder=clamp((Math.abs(v-.5)*2-.34+drift)*1.9);
          amount=.13+.73*shoulder*(.63+.37*raised)+.10*raised;
        } else {
          const lip = y < 3 || p[4 * ((y - 3) * width + x) + 3] < 54;
          const deck = v>=deckBack && v<deckFront;
          const edge = deck ? clamp((Math.abs((v-deckBack)/(deckFront-deckBack)-.5)*2-.32+drift)*1.8) : 0;
          amount=lip && v<.79 ? .81 : deck ? .10+.62*edge*raised : .25*moss;
        }
        const snow=157+.34*light;
        p[i]=red+(snow-red)*amount; p[i+1]=green+(snow+9-green)*amount; p[i+2]=blue+(snow+16-blue)*amount;
      } else if (season==="Autumn") {
        p[i]=red+20*moss; p[i+1]=green-11*moss; p[i+2]=blue-6*moss;
      } else {
        p[i]=red-5*moss; p[i+1]=green+13*moss; p[i+2]=blue+2*moss;
      }
    }
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}
function surfaces(season) {
  if (!seasons.has(season)) seasons.set(season, {
    road:seasonalSurface(art.road,"road",season), bridge:seasonalSurface(art.bridge,"bridge",season)
  });
  return seasons.get(season);
}

export function paintBattleCrossing(ctx, view, roadY, season) {
  if (!art) return;
  const {road,bridge} = surfaces(season);
  const {lane,width,center,back,front,nativeHeight,top}=geometry(view,roadY);
  const left=center-width/2;
  const roadTop=roadY-lane*.29, depth=lane*.95;
  // The approaches continue underneath the stone landings; the water stays visible
  // through the trestles. Anchor the repeat to the bridge when the viewport changes.
  const repeat=depth*road.width/road.height;
  const gap=width*.38, west=center-gap, east=center+gap;
  ctx.save();
  ctx.imageSmoothingEnabled=true;
  ctx.imageSmoothingQuality="high";
  ctx.beginPath();
  ctx.rect(0,roadTop,west,depth);
  ctx.rect(east,roadTop,view.w-east,depth);
  ctx.clip();
  for(let j=Math.floor(-center/repeat); center+j*repeat<view.w; j++){
    const a=Math.round(center+j*repeat), b=Math.round(center+(j+1)*repeat);
    // Mirror alternate stretches so identical stone and grass edges meet at each seam.
    ctx.save();
    if (j % 2) { ctx.translate(a + b,0); ctx.scale(-1,1); }
    ctx.drawImage(road,a,roadTop,b-a,depth);
    ctx.restore();
  }
  ctx.restore();
  const row1=Math.round(deckBack*bridge.height), row2=Math.round(deckFront*bridge.height);
  ctx.save();
  ctx.imageSmoothingEnabled=true; ctx.imageSmoothingQuality="high";
  const bottom=front+nativeHeight*(1-deckFront);
  // Adjacent boundaries are snapped to the same device pixel to avoid hairlines.
  const scale=ctx.getTransform().d || 1, snap=n=>Math.round(n*scale)/scale;
  const ys=[top,back,front,bottom].map(snap), rows=[0,row1,row2,bridge.height];
  for(let part=0; part<3; part++){
    const dy=ys[part+1]-ys[part];
    if(dy>0) ctx.drawImage(bridge,0,rows[part],bridge.width,rows[part+1]-rows[part],left,ys[part],width,dy);
  }
  ctx.restore();
}

// Small amber pools remain on the rear posts after the night wash; units and
// the ownership flag are painted later, in front of the lamps.
let lamplight;
export function paintCrossingLights(ctx, view, roadY, night) {
  if (!art || night<=.025) return;
  if (!lamplight) {
    lamplight=document.createElement("canvas"); lamplight.width=lamplight.height=32;
    const light=lamplight.getContext("2d"), glow=light.createRadialGradient(16,16,0,16,16,16);
    glow.addColorStop(0,"#fff0b6");glow.addColorStop(.16,"#ffc76bbd");
    glow.addColorStop(.53,"#f5a2404e");glow.addColorStop(1,"#ff983600");
    light.fillStyle=glow;light.fillRect(0,0,32,32);
  }
  const {width,center,top,nativeHeight}=geometry(view,roadY);
  const y=top+nativeHeight*.139, radius=view.s*.41;
  ctx.save();ctx.globalAlpha=night*.88;ctx.globalCompositeOperation="screen";
  for(const dx of [-.297,.298])ctx.drawImage(lamplight,center+dx*width-radius,y-radius,2*radius,2*radius);
  ctx.restore();
}
