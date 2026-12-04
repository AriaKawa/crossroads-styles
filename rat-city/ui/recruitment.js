// Player policy only. The match's regular recruit function owns the price, cooldown and army cap.
export const modes = ['Manual', 'Auto', 'Mega Auto'];
export const kinds = ['scout', 'guard', 'sling'];

export function newOrders() {
  return { mode: 'Manual', picked: 'scout', nextReview: 0 };
}

function decide(match, types) {
  const ours = match.units.filter(unit => unit.side === 'player');
  const theirs = match.units.filter(unit => unit.side === 'rat');
  const count = (army, kind) => army.filter(unit => unit.kind === kind).length;
  const near = theirs.filter(unit => unit.x > .65);
  const guards = count(ours, 'guard');
  const archers = count(ours, 'sling');
  const screens = ours.filter(unit => unit.kind !== 'sling' && unit.hp > types[unit.kind].hp * .38);
  const cash = match.player.treasury;

  // A quick first runner can claim an empty bridge. Later, keep a screen between archers and attackers.
  if (match.deployed.player === 0 && near.length === 0 && count(theirs, 'sling') === 0) return 'scout';
  if (near.length && screens.length === 0) {
    const imminent = near.some(unit => unit.x > .78);
    if (imminent && cash < types.guard.cost) return 'scout';
    return 'guard';
  }
  if (match.hp.rat <= 55 && ours.some(unit => unit.x < .32)) return 'scout';
  if (!guards || (count(theirs, 'sling') > guards && guards < 3)) return 'guard';
  if (!archers || (screens.length >= 2 && archers * 2 < screens.length + 1)) return 'sling';
  if (match.bridge.owner !== 'player' && !near.length && count(ours, 'scout') < 2) return 'scout';
  return guards < 3 || count(theirs, 'guard') > guards ? 'guard' : 'scout';
}

function review(match, types) {
  match.selected = decide(match, types);
  // Observe the visible army periodically. A new enemy wave can catch this plan out of position.
  match.orders.nextReview = match.time + 1350;
}

export function changeMode(match, mode, types) {
  if (match.winner || !modes.includes(mode) || match.orders.mode === mode) return;
  match.orders.mode = mode;
  match.selected = mode === 'Auto' ? match.orders.picked : null;
  if (mode === 'Mega Auto') review(match, types);
}

export function chooseUnit(match, kind) {
  if (match.winner || match.orders.mode === 'Mega Auto' || !kinds.includes(kind)) return;
  match.orders.picked = kind;
  if (match.orders.mode === 'Auto') match.selected = kind;
}

export function activateUnit(match, kind, recruit, paused) {
  if (match.winner || match.orders.mode === 'Mega Auto' || !kinds.includes(kind)) return false;
  chooseUnit(match, kind);
  return match.orders.mode === 'Manual' && !paused && recruit(match, 'player', kind);
}

export function advanceOrders(match, recruit, types) {
  const mega = match.orders.mode === 'Mega Auto';
  if (mega && match.time >= match.orders.nextReview) review(match, types);
  if (!match.selected) return;
  const purchased = recruit(match, 'player', match.selected);
  if (purchased && mega) {
    // Reconsider the mix after a purchase before saving for the next slot.
    review(match, types);
  }
}

const controllers = new WeakMap();
export const recruitmentFor = game => controllers.get(game);

export function bindRecruitment(game, getMatch, paused, recruit, types, limit, onPurchase) {
  let render;
  const refresh = () => {
    if (!render) return;
    const match = getMatch();
    const mode = match.orders.mode;
    const kind = mode === 'Mega Auto' ? match.selected : match.orders.picked;
    const unit = types[kind];
    const canBuy = !paused() && !match.occupied && !match.winner && match.time >= match.ready.player &&
      match.player.treasury >= unit.cost && match.units.filter(u => u.side === 'player').length < limit;
    render({ mode, kind, name: unit.names[1], cost: unit.cost, canBuy, ended: !!match.winner });
  };
  const controls = {
    refresh,
    listen(callback) { render = callback; refresh(); return () => { if (render === callback) render = undefined; }; },
    mode(value) { changeMode(getMatch(), value, types); refresh(); },
    choose(kind) { chooseUnit(getMatch(), kind); refresh(); },
    activate(kind) {
      const bought = activateUnit(getMatch(), kind, recruit, paused());
      if (bought) onPurchase();
      refresh();
      return bought;
    }
  };
  controllers.set(game, controls);
  return controls;
}
