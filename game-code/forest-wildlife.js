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

// Hand-pixelled at a fixed resolution. Opaque borders keep the feet and ears
// readable against both leaf litter and snow.
const rabbit = [
  "..........oo.oo..","..........oloolo.","..........oplopl.","..........obobbo.",
  "......ooooobbboo.","....oobbbbbbbcxo.","...obbbbbbhhbbcco","..obbhhhbbbccco..",
  ".otbbhhbbbbbbo...","otttbbbbbbccbo...",".oocbbboooccco...","..ooooo...oooo..."
];
const colors = {
  rabbit:{o:"#49392e",l:"#dcc2a0",p:"#c58b76",b:"#a87c53",h:"#ceaa79",c:"#ebd1aa",x:"#211c1a",t:"#f6e6c5"},
  kit:{o:"#50372c",l:"#efc295",p:"#d79278",b:"#bd8b57",h:"#e5b57b",c:"#f5ddb2",x:"#211c1a",t:"#fff0cf"},
  hare:{o:"#5d6367",l:"#f9f7e6",p:"#c3aaa2",b:"#e1e3db",h:"#fff9e8",c:"#c5cbc8",x:"#242b30",t:"#fffbea"}
};
const rabbitSprites = new Map();
function rabbitSprite(kind) {
  if (rabbitSprites.has(kind)) return rabbitSprites.get(kind);
  const sprite=document.createElement("canvas");
  sprite.width=17; sprite.height=12;
  const brush=sprite.getContext("2d");
  rabbit.forEach((row,y)=>[...row].forEach((code,x)=>{
    if (code!==".") {brush.fillStyle=colors[kind][code];brush.fillRect(x,y,1,1);}
  }));
  rabbitSprites.set(kind,sprite);
  return sprite;
}
function drawRabbit(ctx,kind,x,y,width,t,still,dir) {
  const hop=still?0:Math.max(0,Math.sin(t*.011))*Math.max(0,Math.sin(t*.0014));
  const height=width*12/17;
  ctx.save();
  ctx.translate(Math.round(x),Math.round(y));
  ctx.fillStyle="#2b251c65";ctx.beginPath();ctx.ellipse(0,-1,width*.34,width*.08,0,0,Math.PI*2);ctx.fill();
  ctx.scale(dir,1);
  ctx.drawImage(rabbitSprite(kind),-width/2,-height-Math.round(width*.15*hop),width,height);
  ctx.restore();
}
export function drawForestWildlife(ctx,forest,view,left,top,time,still,drawAnimal,movement) {
  const config=seasons[forest.season], s=view.s;
  const fits=site=>{const x=left+site.x*s, y=top+site.y*s;
    return x-s*.87>=0 && x+s*.87<=view.w && y-s*.85>=0 && y<=view.h;};
  let visible=0;
  for(const [i,site] of forest.grazingSites.entries()){
    if((i===2 && visible>0) || !fits(site))continue;
    visible++;
    const t=still?7200:time, pose=movement(t,site.seed);
    const x=left+(site.x+pose.offset*6)*s, y=top+site.y*s;
    const kind=config.ground[i%2];
    if(kind==="doe") drawAnimal(ctx,"deer",x,y,s*1.04,pose.facing,0,pose,true);
    else{
      drawRabbit(ctx,kind==="hare"?"hare":"rabbit",x,y,s*.76,t,still,pose.facing);
      if(kind==="family")drawRabbit(ctx,"kit",x-pose.facing*s*.39,y+s*.24,s*.50,t+370,still,pose.facing);
    }
  }
}

const birdColors={
  bluebird:["#34628c","#e7a875","#85bad4"],swallow:["#253d50","#efd4a1","#477389"],
  goose:["#584b40","#dbd3bb","#9a8974"],chickadee:["#414850","#e5ddca","#8e9490"],
  eagle:["#4c3729","#fff3cf","#91613b"]
};
function bird(ctx,kind,x,y,span,t,dir){
  const eagle=kind==="eagle", goose=kind==="goose", c=birdColors[kind];
  const beat=Math.sin(t*(eagle?.0026:goose?.005:.012)), tip=eagle&&beat<.68?-2:Math.round(beat*4)-2;
  const unit=span/20;
  ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(dir*unit,unit);
  function bar(color,bx,by,w,h){ctx.fillStyle=color;ctx.fillRect(bx,by,w,h);}
  // Stepped primary feathers, two wings, tail, body and a separate head.
  for(const side of [-1,1])for(let i=0;i<4;i++){
    const wx=side<0?-3-i*2:1+i*2, wy=Math.round(i*tip/3)-2;
    bar("#342d2a",wx,wy,3,Math.max(2,5-i));bar(c[2],wx,wy,2,Math.max(1,3-i));
    if(eagle&&i===3)bar(c[0],wx+side,wy-1,1,3);
  }
  bar(eagle?"#f4e5c0":c[0],-7,2,4,2);bar(c[0],-4,0,8,4);bar(c[1],1,2,4,2);
  if(goose)bar(c[0],3,-1,5,2);
  const hx=goose?7:3;bar(eagle?c[1]:c[0],hx,-2,eagle?4:3,3);
  bar(eagle?"#ecc355":"#ad895b",hx+(eagle?4:3),-1,2,1);
  ctx.restore();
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
  const span=Math.max(16,view.s*(f.kind==="eagle"?1.65:f.kind==="goose"?.84:.62));
  const x=(f.dir===1?p:1-p)*(view.w+span*5)-span*2.5;
  for(let i=0;i<f.count;i++){
    bird(ctx,f.kind,x-i*span*.8*f.dir,view.h*f.alt+Math.sin(p*Math.PI*2)*view.s*.42+
      (i%2?1:-1)*i*span*.28,span,t+i*160,f.dir);
  }
}
