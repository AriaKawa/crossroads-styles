// Locate a short grazing trail in the existing trees beside each outer plot.
// Coordinates and ties are stable so changing seasons keeps the same animals.
export function grazingSites(forest, rightEdge, rows, chunkSize) {
  function clearance(x, y) {
    let nearest = 3;
    for (let cy = Math.floor((y - 1) / chunkSize); cy <= Math.floor((y + 2) / chunkSize); cy++) {
      for (let cx = Math.floor((x - 2) / chunkSize); cx <= Math.floor((x + 2) / chunkSize); cx++) {
        for (const tree of forest.get(cx + "," + cy) ?? []) {
          if (tree.cover) continue;
          // Test the whole trail against the crown, which is above the root.
          const dx = Math.max(0, Math.abs(tree.x - x) - .55);
          const dy = Math.abs(tree.y - tree.scale * .55 - (y - .19));
          nearest = Math.min(nearest, Math.hypot(dx, dy) - tree.scale * .38);
        }
      }
    }
    return nearest;
  }
  function glade(edge, side, middle, seed) {
    let best, score = -Infinity;
    for (let offset = 1.05; offset <= 3.3; offset += .28) {
      for (let y = middle - 2.5; y <= middle + 2.5; y += .24) {
        const x = edge + side * offset;
        const rank = clearance(x, y) - .035 * offset;
        if (rank > score) { score = rank; best = {x, y, seed}; }
      }
    }
    return best;
  }
  return [glade(0, -1, rows * .64, 3), glade(rightEdge, 1, rows * .52, 11)];
}

export function drawForestDeer(ctx, forest, view, left, top, time, still, drawAnimal, movement) {
  for (const site of forest.grazingSites) {
    const pose = movement(still ? 6000 : time, site.seed);
    const x = left + (site.x + pose.offset * 9) * view.s;
    const y = top + site.y * view.s;
    const size = view.s * .58;
    if (x + size < 0 || x - size > view.w || y < 0 || y - size > view.h) continue;
    drawAnimal(ctx, "deer", x, y, size, pose.facing, 0, pose, true);
  }
}
