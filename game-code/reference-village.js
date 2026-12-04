// The style gallery comparison board. All simulation is provided by the released game.
const rows = [" TFr      ",".b.r   pf ","d*oO*.TOpt","TT.rp*dqF*","tOorFq...W","fdorFWqDt*","p*trWpprrr",".toO*..tFr","d*w.qfnqbw",".p.FWp.moo","..WWtrro.H"];
const tiles = {T:{terrain:"wood",resource:"timber"},w:{terrain:"wood",resource:"game"},".":{decoration:"open"},"*":{decoration:"flowers"},t:{decoration:"oak"},q:{decoration:"grove"},n:{decoration:"pine"},b:{decoration:"rock-bed"},W:{terrain:"field",resource:"crop"},d:{terrain:"pasture",resource:"game"},D:{terrain:"pasture",resource:"game",road:!0},o:{terrain:"berry",resource:"berries"},p:{terrain:"pond",resource:"fish"},r:{road:!0},F:{profession:"farm",tier:1},f:{profession:"fisher",tier:1},O:{profession:"gatherer",tier:1},H:{profession:"hunter",tier:1},m:{civic:"market"}};
const fences = [[[2,11],[3,11]],[[6,11],[7,11]],[[1,13],[2,13],[2,14]],[[2,16],[3,16]],[[8,18],[9,18],[8,19],[9,19]]];
const tracks = [[3,9,"SW"],[2,9,"E"],[3,10,"NS"],[3,11,"N"],[3,12,"SW"],[2,12,"E"],[3,13,"NSE"],[4,13,"W"],[3,14,"NSE"],[4,14,"W"],[3,15,"NS"],[3,16,"N"],[7,14,"S"],[7,15,"NE"],[8,15,"WES"],[9,15,"WS"],[8,16,"N"],[9,16,"N"]];
export function referenceVillage(game, rebuildNetwork, refreshWorkers, makePiece, rowValue, tileValue) {
  const first = game.grid.length - rows.length;
  rows.forEach((row, index) => {
    if (row.length !== game.grid[0].length) throw new Error("Reference board dimensions differ");
    const deed = game.nextDeed++;
    [...row].forEach((symbol, x) => {
      if (symbol !== " ") game.grid[first + index][x] = {
        id: game.nextId++, deed, terrain: "meadow", ...tiles[symbol]
      };
    });
  });
  fences.forEach((cells, group) => cells.forEach(([x,y]) => {
    game.grid[y][x].fenceGroup = group + 1;
  }));
  for (const [x,y,track] of tracks) {
    const tile = game.grid[y][x];
    if (!tile.profession && !tile.civic) tile.road = true;
    tile.startingTrack = track;
  }
  game.mainRoad = 3;
  game.season = 2;
  game.seasonClock = 11800;
  game.clock = 20000;
  game.treasury = 894;
  game.eventRolled = true;
  game.stats.pieces = 24;
  game.income = [{t:game.clock,v:597}];
  const piece = makePiece("I3","hunter");
  piece.cells = piece.cells.map((cell,index) => ({...cell,tile:index === 0
    ? {id:0,deed:0,terrain:"pasture",resource:"game"}
    : {id:0,deed:0,terrain:"meadow",decoration:index === 2 ? "flowers" : "open"}}));
  game.active = {...piece,x:3,y:3,serial:++game.serial};
  const next = makePiece("Z","farm");
  for (const index of [1,2]) next.cells[index].tile = {id:0,deed:0,terrain:"meadow",decoration:"open"};
  game.queue.unshift(next);
  game.net = rebuildNetwork(game.grid);
  // Preserve the gallery board's starting land values using the game's appraiser.
  [269,315,325,328,252,307,340,439].forEach((value,index) => {
    const y = 11 + index;
    const cells = game.grid[y].map((tile,x) => ({tile,x,y}));
    const total = rowValue(game,cells).total;
    if (total >= value) return;
    const cell = cells.find(({tile}) => !tile.profession && !tile.civic);
    const previous = tileValue(game,cell);
    cell.tile.earned = 1;
    cell.tile.earned = Math.round((value-total)/(tileValue(game,cell)-previous));
  });
  refreshWorkers(game);
  return game;
}
