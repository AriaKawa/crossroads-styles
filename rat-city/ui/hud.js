import { mountTroopPicker } from './troop-picker.js';

// Both the direct event URL and the mode picker mount into this overlay.
const overlay = document.querySelector('#overlay');
let mounted;
let lifetime;

function upgrade(game, signal) {
  const find = selector => game.querySelector(selector);
  const action = name => find('[data-rat="' + name + '"]');
  const field = find('.rat-field');
  const pause = action('pause');
  const hold = action('hold');
  const sell = action('sell');
  const queue = [...game.querySelectorAll('.rat-queue > div')];
  const sides = [...game.querySelectorAll('.rat-side')];
  if (!field || !pause || !hold || !sell || queue.length !== 2 || sides.length !== 2) return;
  const timer = find('[data-status]');
  const ports = {
    field, timer, pause, exit: action('leave'), hold, next: queue[1],
    rotate: action('rotate'), drop: action('drop'), sell,
    left: action('left'), right: action('right'), down: action('down'),
    rat: sides[0], player: sides[1],
    bridge: find('[data-bridge]'), tollRule: find('[data-bridge-rule]'),
    sent: find('[data-sent]'), tolls: find('[data-tolls]'), hint: find('[data-build-hint]'),
  };
  if (Object.values(ports).some(node => !node)) return;
  const port = name => '<span data-port="' + name + '"></span>';
  const glyph = name => '<i aria-hidden="true" class="rch-glyph rch-' + name + '"></i>';
  const previouslyFocused = document.activeElement;
  game.classList.add('rat-tycoon');
  const template = document.createElement('template');
  template.innerHTML = `
    ${port('field')}
    <aside class="rch-left" aria-label="Battle status">
      <header class="rch-brand rch-paper">
        <div class="rch-title"><span class="rch-seal" aria-hidden="true"></span><h1>Rat City</h1></div>
        <div class="rch-tools">${port('timer')}${port('pause')}</div>
      </header>
      <section class="rch-scores rch-paper" aria-label="City treasuries and defenses">${port('rat')}${port('player')}</section>
      <section class="rch-bridge rch-paper" aria-label="Toll bridge">
        <div class="rch-line"><h2>Toll bridge</h2>${port('bridge')}</div>${port('tollRule')}
        <div class="rch-totals"><span>Troops sent ${port('sent')}</span><span>Tolls ${port('tolls')}</span></div>
      </section>
    </aside>
    <aside class="rch-right" aria-label="Recruitment and construction">
      <section class="rch-orders rch-paper" aria-label="Troop recruitment"></section>
      <section class="rch-build rch-paper" aria-label="Construction">
        <div class="rch-queue">${port('hold')}${port('next')}</div>
        <div class="rch-moves">${port('rotate')}${port('drop')}</div>
        <div class="rch-arrows" hidden>${port('left')}${port('down')}${port('right')}</div>
        ${port('sell')}${port('hint')}
      </section>
    </aside>
    <dialog class="rch-pause rch-paper" aria-labelledby="rch-pause-title">
      <h2 id="rch-pause-title">Paused</h2>
      <p>Tap your plot to aim, then rotate or drop.</p>
      <label class="rch-pref"><input type="checkbox" data-movement> Show movement arrows</label>
      <div class="rch-dialog-actions"><button type="button" data-resume autofocus>Resume</button>${port('exit')}</div>
    </dialog>`;
  // Move the original bound controls and readouts so the game retains its input,
  // preview canvases, affordability updates, pause state, and screen-reader cues.
  for (const slot of template.content.querySelectorAll('[data-port]')) slot.replaceWith(ports[slot.dataset.port]);
  hold.replaceChildren(...queue[0].childNodes);
  hold.querySelector('span').textContent = 'Hold';
  hold.title = 'Hold or swap the current piece';
  hold.setAttribute('aria-label','Hold or swap the current piece');
  ports.next.classList.add('rch-next');
  ports.rotate.innerHTML = glyph('rotate') + 'Rotate';
  ports.drop.innerHTML = glyph('drop') + 'Drop';
  pause.title = 'Pause and controls';
  ports.exit.textContent = 'Exit to modes';
  game.replaceChildren(template.content);
  if (previouslyFocused instanceof HTMLElement && game.contains(previouslyFocused)) previouslyFocused.focus({preventScroll:true});
  const dialog = find('.rch-pause');
  const arrows = find('.rch-arrows');
  const pref = find('[data-movement]');
  try { pref.checked = sessionStorage.getItem('rat-city-arrows') === 'on'; } catch {}
  arrows.hidden = !pref.checked;
  pref.addEventListener('change', () => {
    arrows.hidden = !pref.checked;
    try { sessionStorage.setItem('rat-city-arrows', pref.checked ? 'on' : 'off'); } catch {}
  }, {signal});
  const syncPause = () => {
    const isPaused = pause.getAttribute('aria-pressed') === 'true';
    if (isPaused && !dialog.open && dialog.isConnected) dialog.showModal();
    if (!isPaused && dialog.open) dialog.close();
  };
  const pauseObserver = new MutationObserver(syncPause);
  pauseObserver.observe(pause,{attributes:true,attributeFilter:['aria-pressed']});
  signal.addEventListener('abort', () => pauseObserver.disconnect(), {once:true});
  find('[data-resume]').addEventListener('click', () => pause.click(),{signal});
  dialog.addEventListener('cancel', event => { event.preventDefault(); pause.click(); },{signal});
  dialog.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); if (!event.repeat) pause.click(); }
  },{signal});
  syncPause();

  mountTroopPicker(find('.rch-orders'), game, signal);
}

function mount() {
  const game = overlay.querySelector(':scope > .rat-game');
  if (game === mounted) return;
  lifetime?.abort();
  mounted = game;
  if (game) { lifetime = new AbortController(); upgrade(game,lifetime.signal); }
}
if (overlay) {
  new MutationObserver(mount).observe(overlay,{childList:true});
  mount();
}
