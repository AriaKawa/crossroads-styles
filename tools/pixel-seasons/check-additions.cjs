// Serve the repo locally first. Test probes are appended only to intercepted responses.
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const {execFileSync}=require("node:child_process");
const {createHash}=require("node:crypto");
const baseline="2cc20c7f180b433987a58565e87cd4b2cce3d9c3";
const root=new URL(process.env.TEST_URL || "http://127.0.0.1:8183/");
const digest=value=>createHash("sha256").update(JSON.stringify(value)).digest("hex");

function stateProbe() {
  const encode=value=>JSON.stringify(value,(_,v)=>v instanceof Map?{map:[...v]}:v instanceof Set?{set:[...v]}:v);
  const traces={};
  for(const mode of ["tycoon","classic","sandbox"]) {
    const board=mode==="sandbox"?J3(203617):Ro(203617,rp,mode);
    const trace=[];
    for(let turn=0;turn<12;turn++){
      if(mode!=="sandbox"){
        if(board.phase==="fair")y1(board,"continue");
        if(turn%3===0)Ay(board);
        Po(board,turn%2?1:-1);Wr(board,turn%2?-1:1);ly(board);Pa(board);
      }
      for(let tick=0;tick<25;tick++)Ac(board,100);
      if(turn%3===2)trace.push(encode(board));
    }
    traces[mode]=trace;
  }
  const forest=CR(0,"Summer",true);
  const trees=[...forest.trees.values()].flat();
  return {traces,layout:trees.map(t=>[t.x,t.y,t.scale,t.v,t.exposure]),species:trees.map(t=>t.key)};
}

function artProbe(){
  const spriteHash=image=>{
    const c=document.createElement("canvas");c.width=image.width;c.height=image.height;
    c.getContext("2d").drawImage(image,0,0);return c.toDataURL();
  };
  const output={};
  for(const season of ["Spring","Summer","Autumn","Winter"]){
    selectPixelSeason(season);
    const facades=Object.keys(Xt()).filter(k=>k.endsWith("_N")).map(k=>k.slice(0,-2));
    // A unique sprite can still jump in height when its facade changes.
    for(const base of ["gatherer","gatherer2","gatherer3","roadwright"]){
      const tops=[],feet=[];
      for(const face of ["S","W","N","E"]){
        const canvas=document.createElement("canvas");canvas.width=canvas.height=80;
        const ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=false;
        N2(ctx,Jd(base,face),season,40,64,48*jo(base));
        const data=ctx.getImageData(0,0,80,80).data;
        let top=80,foot=-1;
        for(let pixel=0;pixel<data.length/4;pixel++){
          if(data[pixel*4+3]<192)continue; // exclude the translucent ground shadow
          const row=Math.floor(pixel/80);
          top=Math.min(top,row);foot=Math.max(foot,row);
        }
        if(foot<top)throw Error(base+" has no painted facade");
        tops.push(top);feet.push(foot);
      }
      if(Math.max(...tops)-Math.min(...tops)>1||Math.max(...feet)-Math.min(...feet)>1)
        throw Error(base+" changes height or ground contact on rotation in "+season);
    }
    const directions=facades.flatMap(k=>["S","W","N","E"].map(f=>spriteHash(Ci(Jd(k,f),season,"building"))));
    const trees=new Set([...CR(0,season,true).trees.values()].flat().map(t=>t.key));
    output[season]=[new Set(directions).size,[...trees].sort()];
  }
  const foliage=["oak","birch","willow","pine"].map(k=>new Set([0,1,2,3].map(i=>
    spriteHash(Ci(k,"Autumn",k==="pine"?"evergreen":"foliage",i)))).size);
  const ctx=document.createElement("canvas").getContext("2d");
  const drawAnimal=Hr;let deer=0;
  try{Hr=(...args)=>{if(args[1]==="deer")deer++;return drawAnimal(...args)};
    kR(ctx,50,50,50,"Autumn",1200,94,3,undefined,true);
  }finally{Hr=drawAnimal}
  return {seasons:output,foliage,deer};
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||"/usr/bin/chromium",args:["--no-sandbox"]});
  try{
    const errors=[];
    async function run(prior){
      const page=await browser.newPage({reducedMotion:"reduce"});
      page.on("pageerror",e=>errors.push(e.message));
      page.on("response",r=>{if(r.url().startsWith(root.href)&&r.status()>=400)errors.push(r.status()+" "+r.url())});
      await page.route("**/game-code/*.js*",async route=>{
        const file=new URL(route.request().url()).pathname.split("/").pop();
        const main=file==="index-BmmlhHan.js";
        if(!prior&&!main)return route.continue();
        let source=prior?execFileSync("git",["show",baseline+":game-code/"+file],{encoding:"utf8",maxBuffer:4e6}):await(await route.fetch()).text();
        if(main)source+="\nglobalThis.stateProbe="+stateProbe.toString()+";globalThis.artProbe="+artProbe.toString()+";";
        await route.fulfill({contentType:"text/javascript",body:source});
      });
      await page.goto(new URL("?look=hibit&village=reference",root).href);
      await page.waitForFunction(()=>document.documentElement.dataset.artStyle==="hibit"&&!document.body.classList.contains("booting"),null,{timeout:90000});
      const result=await page.evaluate(()=>stateProbe());
      if(!prior)result.art=await page.evaluate(()=>artProbe());
      await page.close();return result;
    }
    const before=await run(true),after=await run(false);
    for(const mode of Object.keys(before.traces)){
      assert.equal(digest(before.traces[mode]),digest(after.traces[mode]),mode+" changed");
    }
    assert.ok(after.layout.length>before.layout.length*4,"denser woodland");
    assert.ok(after.layout.every(([, ,scale])=>scale>=.60&&scale<1.28),"approved smaller crowns");
    assert.ok(after.layout.every(([x,y])=>!(y>.15&&y<19&&x>0&&x<10)),"roots outside plot");
    for(const [count,trees] of Object.values(after.art.seasons)){
      assert.equal(count,108);assert.deepEqual(trees,["birch","oak","pine","willow"]);
    }
    assert.deepEqual(after.art.foliage,[4,4,4,1]);assert.equal(after.art.deer,3);
    assert.deepEqual(errors,[]);
    console.log("12 matching gameplay snapshots and "+after.layout.length+" smaller woodland trees.");
    console.log("108 building views and four woodland species in each season. Four deciduous autumn variants. Three deer. No page or asset errors.");
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
