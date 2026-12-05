// Reserve two small glades before building shadow, canopy and sway caches.
export function grazingSites(trees, rightEdge, rows, chunkSize) {
  const sites = [
    {x:-1.1, y:rows*.69, seed:3},
    {x:rightEdge+1.1, y:rows*.43, seed:11},
    {x:rightEdge-2.8, y:-.42, seed:5}
  ];
  for (const {x,y} of sites) {
    for (let cy=Math.floor((y-1.6)/chunkSize); cy<=Math.floor((y+1.8)/chunkSize); cy++) {
      for (let cx=Math.floor((x-1.9)/chunkSize); cx<=Math.floor((x+1.9)/chunkSize); cx++) {
        const key=cx+","+cy, group=trees.get(key);
        if (!group) continue;
        trees.set(key,group.filter(tree=>{
          const dx=Math.max(0,Math.abs(tree.x-x)-.62);
          const dy=(tree.y-tree.scale*.53-y+.32)*1.2;
          const radius=tree.scale*(tree.cover?.22:.52)+.46;
          return dx*dx+dy*dy>radius*radius;
        }));
      }
    }
  }
  return sites;
}

const seasons = {
  Spring: {ground:["family","doe"], bird:"bluebird", flock:2, gap:28, eagle:.038},
  Summer: {ground:["doe","family"], bird:"swallow", flock:2, gap:34, eagle:.025},
  Autumn: {ground:["doe","rabbit"], bird:"goose", flock:4, gap:25, eagle:.058},
  Winter: {ground:["hare","doe"], bird:"chickadee", flock:2, gap:43, eagle:.048}
};

// Sizes are in tiles so flight and ground sprites shrink with the forest when zoomed out.
const widthInTiles = {
  doe:.45, rabbit:.22, hare:.25, kit:.15,
  bluebird:.23, swallow:.25, chickadee:.20, goose:.40, eagle:.60
};

const pelts = {
  doe: {d:"#654334",b:"#a26740",h:"#c18c5a",c:"#eee1bb",n:"#392d28"},
  winterDoe: {d:"#584a3d",b:"#937d65",h:"#ad9780",c:"#e4dac2",n:"#342f2a"},
  rabbit: {d:"#665043",b:"#94795d",h:"#b99d79",c:"#e2d4b6",n:"#392f28"},
  kit: {d:"#75543d",b:"#ac835a",h:"#c9a87b",c:"#ead9b6",n:"#423328"},
  hare: {d:"#736f66",b:"#c3c1b0",h:"#e2e0d0",c:"#f2eedb",n:"#47433d"}
};
const sprites = new Map();

function paintRows(brush,x,y,rows,palette) {
  rows.forEach((row,dy)=>[...row].forEach((code,dx)=>{
    if(code!=="."){brush.fillStyle=palette[code];brush.fillRect(x+dx,y+dy,1,1);}
  }));
}
function groundSprite(kind,pose) {
  const key=kind+pose;
  if(sprites.has(key))return sprites.get(key);
  const deer=kind==="doe"||kind==="winterDoe";
  const sprite=document.createElement("canvas");
  sprite.width=deer?22:12;sprite.height=deer?16:9;
  const ctx=sprite.getContext("2d"),p=pelts[kind];
  if(deer){
    // Far legs first, then the lean barrel, long neck and pointed ears.
    const stride=pose==="step"?1:0;
    paintRows(ctx,5-stride,9,["d......d","d......d",".d.....d",".d....d",".n....n"],p);
    paintRows(ctx,2,5,["...hhhhhh....","c.hbbbbbbhhb.","ccbbbhhhbbbbb",".hbbbbbcccbbd","..bbbbcc..bd.","..db......bd."],p);
    paintRows(ctx,4+stride,10,["b.......b","b.......b","d.......b","d.......d","n.......n"],p);
    if(pose==="graze"){
      paintRows(ctx,13,7,["bh..b...","bbh.hb..",".bbhhb..","..bbbnb.","...bccc.","....bc.n"],p);
    }else{
      paintRows(ctx,12,0,["...d..b...","...bh.h...","....bhb...","....bbbh..","...bbhnbbn","...bh..cc.","..bbh.....",".bbh......","bbh......."],p);
    }
  }else{
    const ears=kind==="kit"?[".......d....","......bb...."]:[".....d..d...",".....bh.b..."];
    paintRows(ctx,0,0,[...ears,"......bhb...","...hhbbbbb..","..hbbbbbnb..","cbbbbhbcccn.",".hbbbbbcc...","..bbdd..b...","..dcc...dc.."],p);
  }
  sprites.set(key,sprite);return sprite;
}
function drawGroundAnimal(ctx,kind,x,y,width,dir,pose,hop=0,doeSheet){
  const im=doeSheet || groundSprite(kind,pose);
  const frameWidth=doeSheet ? im.width/3 : im.width;
  const frameHeight=doeSheet ? im.height/2 : im.height;
  const w=Math.max(1,Math.round(width)), h=Math.max(1,Math.round(w*frameHeight/frameWidth));
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle="#29231748";ctx.beginPath();ctx.ellipse(0,0,w*.32,Math.max(.6,w*.065),0,0,Math.PI*2);ctx.fill();
  const frame=pose==="step" ? 1 : pose==="graze" ? 2 : 0;
  const sx=doeSheet ? frame*frameWidth : 0;
  const sy=doeSheet && kind==="winterDoe" ? frameHeight : 0;
  ctx.scale(dir,1);
  ctx.drawImage(im,sx,sy,frameWidth,frameHeight,-Math.floor(w/2),-h-Math.round(hop),w,h);
  ctx.restore();
}
export function drawForestWildlife(ctx,forest,view,left,top,time,still,movement,doeSheet) {
  const config=seasons[forest.season],s=view.s;
  let visible=0;
  for(const [i,site] of forest.grazingSites.entries()){
    if(i===2&&visible)break;
    const cx=left+site.x*s,y=top+site.y*s;
    if(cx-s*.72<0||cx+s*.72>view.w||y-s*.40<0||y+s*.16>view.h)continue;
    visible++;
    const t=still?7200:time,move=movement(t,site.seed),dir=move.facing;
    const x=cx+move.offset*6*s,kind=config.ground[i%2];
    if(kind==="doe"){
      const frame=move.graze>.52?"graze":move.walk>.12&&Math.sin(move.stride)>0?"step":"alert";
      drawGroundAnimal(ctx,forest.season==="Winter"?"winterDoe":"doe",x,y,s*widthInTiles.doe,dir,frame,0,doeSheet);
    }else{
      const adult=kind==="hare"?"hare":"rabbit";
      const hop=still?0:Math.max(0,Math.sin(t*.011))*move.walk*s*.06;
      drawGroundAnimal(ctx,adult,x,y,s*widthInTiles[adult],dir,"rest",hop);
      if(kind==="family")drawGroundAnimal(ctx,"kit",x-dir*s*.25,y+s*.12,s*widthInTiles.kit,dir,"rest",hop*.6);
    }
  }
}

const plumage={
  bluebird:{d:"#344b59",b:"#557993",h:"#96b3bb",c:"#cb996f",n:"#574c3e"},
  swallow:{d:"#344047",b:"#475b65",h:"#75868b",c:"#e1d0ad",n:"#4c4538"},
  goose:{d:"#49453c",b:"#817c68",h:"#aaa48f",c:"#dbd5bc",n:"#504234"},
  chickadee:{d:"#424448",b:"#83898b",h:"#abaea7",c:"#e1dac4",n:"#464237"},
  eagle:{d:"#473c36",b:"#6f5845",h:"#93775a",c:"#f0e5ca",n:"#c1a054"}
};
function birdSprite(kind,up){
  const key=kind+(up?"up":"glide");if(sprites.has(key))return sprites.get(key);
  const im=document.createElement("canvas");im.width=20;im.height=13;
  const ctx=im.getContext("2d"),p=plumage[kind];
  const wing=up?["..d........",".dbd....d..","..hbd...bd.","...hbddbb..","....hbbb...",".....hbb..."]:
    ["d..........",".hb........","..hbbd.....","....hbbbd.."];
  paintRows(ctx,3,up?0:2,wing,p);
  paintRows(ctx,0,5,[".......hhbb....","....bbbdbbbb...","..bbbbbbhbbbbb.","ddddd...bbbcc.."],p);
  if(kind==="eagle"){
    paintRows(ctx,0,7,[".cc","cc."],p);paintRows(ctx,13,5,[".cc..","ccccn",".cc.."],p);
  }else if(kind==="goose"){
    paintRows(ctx,12,4,[".....dd.","....ddcn","..ddd...","bbd....."],p);
  }else{paintRows(ctx,12,5,[".db..","bdccn"],p);}
  paintRows(ctx,5,8,up?[".bbd","bd.."]:["..hbbd.",".hbbd..",".bbd...","bd.....","d......"],p);
  sprites.set(key,im);return im;
}
function bird(ctx,kind,x,y,span,t,dir){
  const beat=Math.sin(t*(kind==="eagle"?.0026:kind==="goose"?.005:.012));
  const im=birdSprite(kind,beat>(kind==="eagle"?.78:0));
  const w=Math.max(1,Math.round(span)),h=Math.max(1,Math.round(w*im.height/im.width));
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(Math.round(x),Math.round(y));
  ctx.scale(dir,1);ctx.drawImage(im,-Math.floor(w/2),-Math.floor(h/2),w,h);ctx.restore();
}
const sessionRoll=Math.random();
function roll(slot,salt){const n=Math.sin((slot+sessionRoll*921+salt)*78.233)*43758.5453;return n-Math.floor(n);}
const skies=new WeakMap();
export function drawFlyover(ctx,view,game,season,dt,reduced,audio) {
  if(reduced || document.hidden || game.phase!=="play")return;
  let sky=skies.get(game);
  if(!sky){sky={elapsed:0,next:2000,slot:0,flight:null};skies.set(game,sky);}
  sky.elapsed+=Math.max(0,Math.min(dt,100));
  if(sky.elapsed>=sky.next){
    const config=seasons[season],slot=sky.slot++;
    const eagle=slot>0 && roll(slot,1)<config.eagle;
    sky.flight={kind:eagle?"eagle":config.bird,count:eagle?1:config.flock,start:sky.elapsed,
      dir:roll(slot,2)<.5?-1:1,alt:.33+.12*roll(slot,3),duration:eagle?8700:5600,called:false};
    sky.next+=1000*config.gap*(.85+.35*roll(slot,4));
  }
  const f=sky.flight;if(!f)return;
  const t=sky.elapsed-f.start,p=t/f.duration;
  if(p>1){sky.flight=null;return;}
  if(!f.called && f.kind==="eagle" && p>.12){
    f.called=true;
    if(!audio.muted && audio.ctx?.state==="running"){
      // A short pickup and a longer rasping answer, mixed through the game SFX bus.
      for(const [delay,length] of [[0,.14],[.22,.35]]){
        audio.tone(1780,length,"triangle",.09,delay,undefined,880);
        audio.tone(860,length*.92,"sawtooth",.024,delay+.015,undefined,480);
        audio.tone(2920,length*.6,"sine",.025,delay+.025,undefined,1540);
      }
    }
  }
  const span=view.s*widthInTiles[f.kind];
  const x=(f.dir===1?p:1-p)*(view.w+span*5)-span*2.5;
  for(let i=0;i<f.count;i++){
    bird(ctx,f.kind,x-i*span*.8*f.dir,view.h*f.alt+Math.sin(p*Math.PI*2)*view.s*.42+
      (i%2?1:-1)*i*span*.28,span,t+i*160,f.dir);
  }
}
