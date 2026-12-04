// Run against a local static server. Browser instrumentation is test-only.
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const {chromium} = require("playwright");
const url = new URL(process.env.TEST_URL || "http://127.0.0.1:8183/");
const upstream = fs.readFileSync(process.argv[2], "utf8");
const hash = data => crypto.createHash("sha256").update(data).digest("hex");
assert.equal(hash(upstream),"c46ba8875230a537899999ee78c7f8ad8ef6b263112fcb89668ebd44ed0adcb7");

// Run the same controls and serialize the entire simulation, including maps/sets.
function simulationProbe() {
  const serialize = value => JSON.stringify(value,(k,v) =>
    v instanceof Map ? {map:[...v]} : v instanceof Set ? {set:[...v]} : v);
  const out = {};
  for (const mode of ["classic","tycoon","rat","sandbox","adaptive"]) {
    const seed = 203617;
    const game = mode === "rat" ? qp(seed,Io) : mode === "sandbox" ? Dd(seed) : fr(seed,Io,mode==="adaptive"?"classic":mode);
    if (mode==="adaptive") {game.adaptive=true;game.seasonClock=_.seasonMs-1000;}
    const trace = [];
    if (mode === "rat") {
      if (!game.ratWar || pr(game)!==0 || kt(game)!==kt({...game,towns:[]})) throw Error("rat town plot pricing");
      for(let step=0;step<170;step++) rn(game,100);
    }
    if (mode === "sandbox") {
      for(let step=0;step<200;step++) rn(game,100);
    } else {
      for (let turn=0;turn<20;turn++) {
        if (game.phase==="fair") uc(game,"continue");
        if (turn%4===0) ad(game);
        Zr(game,turn%2 ? 1 : -1); Nt(game,turn%3 ? 1 : -1);
        hc(game); jt(game);
        for(let step=0;step<30;step++) rn(game,100);
        if(turn%5===0) trace.push(serialize(game));
      }
    }
    if(mode==="tycoon") {
      game.treasury+=50000; game.phase="play"; game.seasonClock=_.seasonMs-1;
      rn(game,50);
      if(game.phase!=="fair") throw Error("Did not reach Night Fair");
      trace.push(serialize(game)); uc(game,"continue");
    }
    out[mode] = [...trace,serialize(game)];
  }
  return out;
}

function visualProbe() {
  return (async()=>{
    const keys = Object.keys(jn).filter(k=>jn[k].category==="buildings"||jn[k].category==="directions");
    const fingerprint = sprite => {
      const c = document.createElement("canvas"); c.width=sprite.width;c.height=sprite.height;
      const ctx=c.getContext("2d");ctx.drawImage(sprite,0,0);
      return c.toDataURL();
    };
    const seasons = {};
    const ctx=document.createElement("canvas").getContext("2d");
    ctx.canvas.width=ctx.canvas.height=160;
    let workerDraws=0, animalDraws=0;
    function expectDraw(draw) {
      ctx.clearRect(0,0,160,160); draw();
      if(!ctx.getImageData(0,0,160,160).data.some((v,i)=>i%4===3&&v)) throw Error("Empty sprite");
    }
    for (const season of Tn) {
      selectSeason(season);
      const buildings = new Set(keys.map(key=>fingerprint(ri(key,season,"building"))));
      for(const job of Object.keys(ta)) {
        const pose={facing:1,lift:0,lean:0,crouch:0,stride:0,armX:0,armY:0,arm:0};
        for(const motion of [{stride:1},{facing:-1,sit:true},{arm:.7,carry:true,rod:job==="fisher"}]){
          expectDraw(()=>sn(ctx,job,{...pose,...motion},80,110,120));workerDraws++;
        }
      }
      for(const animal of ["deer","wolf","deer-fallen","wolf-fallen"]){
        expectDraw(()=>Ti(ctx,animal,80,110,60));animalDraws++;
      }
      const trees = new Set([...vf(0,season).trees.values()].flat().map(t=>t.key));
      seasons[season] = {buildings:buildings.size,trees:[...trees].sort()};
    }
    const colorCounts = ["oak","birch","willow","pine"].map(key=>
      new Set([0,1,2,3].map(v=>fingerprint(ri(key,"Autumn",key==="pine"?"evergreen":"foliage",v)))).size);
    await uh();
    const eventSheets = Array.from(cn,([key,image])=>[key,!!image&&image.naturalWidth>0]);
    let deer=0;
    const animalRenderer=Ti;
    try {
      Ti=(...args)=>{if(args[1]==="deer")deer++;return animalRenderer(...args)};
      ff(ctx,0,0,144,"Summer",0,8,3);
    } finally {Ti=animalRenderer}
    return {seasons,colorCounts,eventSheets,deer,workerDraws,animalDraws,wood:te(C.grid).filter(t=>t.tile.terrain==="wood").length};
  })();
}

(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/chromium",args:["--no-sandbox"]});
 try {
  const errors=[];
  async function launch(look,pristine=false) {
    const page=await browser.newPage({viewport:{width:850,height:720},reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.message));
    page.on("response",r=>{if(new URL(r.url()).origin===url.origin&&r.status()>=400)errors.push(r.status()+" "+r.url())});
    await page.route("**/*",async route=>{
      const target=new URL(route.request().url());
      if(target.origin!==url.origin && target.protocol!=="data:") return route.abort();
      if(target.pathname.endsWith("/pixel-release.js")) {
        const source = pristine ? upstream : await (await route.fetch()).text();
        const inject="\nglobalThis.simulate="+simulationProbe.toString()+";\n"+
          (pristine?'export function switchGalleryArt(){}':'globalThis.visuals='+visualProbe.toString()+";");
        return route.fulfill({contentType:"text/javascript",body:source+inject});
      }
      return route.continue();
    });
    await page.goto(new URL("?look="+look+(pristine?"":"&village=reference"),url).href);
    await page.waitForFunction(()=>!document.body.classList.contains("booting"),null,{timeout:60000});
    return page;
  }
  const v1=await launch("original",true);
  const baseline=await v1.evaluate(()=>simulate()); await v1.close();
  const pixel=await launch("hibit");
  const actual=await pixel.evaluate(()=>simulate());
  for(const [mode,expected] of Object.entries(baseline)) {
    assert.deepEqual(actual[mode].map(hash),expected.map(hash),mode);
    console.log(mode,expected.length,"matching full-state snapshots");
  }
  const art=await pixel.evaluate(()=>visuals());
  for(const season of Object.values(art.seasons)){
    assert.equal(season.buildings,108);assert.deepEqual(season.trees,["birch","oak","pine","willow"]);
  }
  assert.equal(art.deer,3);assert.equal(art.workerDraws,72);assert.equal(art.animalDraws,16);
  assert.deepEqual(art.colorCounts,[4,4,4,1]);assert.equal(art.wood,6);
  assert.equal(art.eventSheets.length,5);assert.ok(art.eventSheets.every(([,ready])=>ready));
  console.log("All 108 building views and four woodland species across four seasons, all autumn colors, 6 woodland tiles, 5 event sheets.");
  await pixel.keyboard.press("Escape");
  const selector=pixel.getByRole("combobox",{name:"Game artwork"});
  await selector.selectOption("original");await pixel.waitForFunction(()=>new URL(location.href).searchParams.get("look")==="original");
  await selector.selectOption("hibit");await pixel.waitForFunction(()=>new URL(location.href).searchParams.get("look")==="hibit");
  assert.equal(await pixel.evaluate(()=>document.body.dataset.screen),"pause");
  assert.deepEqual(errors,[]);console.log("Artwork switches on the paused board, zero runtime or local asset errors.");
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
