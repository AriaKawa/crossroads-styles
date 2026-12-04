// Both the direct event URL and the mode picker mount into this overlay.
const overlay = document.querySelector('#overlay');
let mounted;
let lifetime;

function upgrade(game, signal) {
  const find = selector => game.querySelector(selector);
  const action = name => find('[data-rat="' + name + '"]');
  const field = find('.rat-field');
  const pause = action('pause');
  const standDown = action('stand-down');
  const hold = action('hold');
  const sell = action('sell');
  const recruits = [...game.querySelectorAll('[data-rat^="order-"]')];
  const queue = [...game.querySelectorAll('.rat-queue > div')];
  const sides = [...game.querySelectorAll('.rat-side')];
  if (!field || !pause || !standDown || !hold || !sell || recruits.length !== 3 || queue.length !== 2 || sides.length !== 2) return;
  const timer = find('[data-status]');
  const ports = {
    field, timer, pause, exit: action('leave'), stop: standDown, hold, next: queue[1],
    rotate: action('rotate'), drop: action('drop'), sell,
    left: action('left'), right: action('right'), down: action('down'),
    rat: sides[0], player: sides[1], strength: find('[data-strength]'),
    order: find('[data-order]'), funding: find('[data-funding]'),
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
      <section class="rch-orders rch-paper">
        <div class="rch-line"><h2>Barracks</h2>${port('strength')}</div>
        <div class="rch-units" role="group" aria-label="Choose an automatic recruitment order"></div>
        <div class="rch-budget">${port('order')}${port('funding')}</div>
      </section>
      <section class="rch-build rch-paper" aria-label="Construction">
        <div class="rch-queue">${port('hold')}${port('next')}</div>
        <div class="rch-moves">${port('rotate')}${port('drop')}</div>
        <div class="rch-arrows" hidden>${port('left')}${port('down')}${port('right')}</div>
        ${port('sell')}${port('hint')}
      </section>
    </aside>
    <dialog class="rch-pause rch-paper" aria-labelledby="rch-pause-title">
      <h2 id="rch-pause-title">Paused</h2>
      <p>Tap your plot to aim, then rotate or drop. Select a mercenary to keep recruiting. Select the same portrait again to stop.</p>
      <label class="rch-pref"><input type="checkbox" data-movement> Show movement arrows</label>
      <div class="rch-dialog-actions"><button type="button" data-resume autofocus>Resume</button>${port('stop')}${port('exit')}</div>
    </dialog>`;
  // Move the original bound controls and readouts so the game retains its input,
  // preview canvases, affordability updates, pause state, and screen-reader cues.
  for (const slot of template.content.querySelectorAll('[data-port]')) slot.replaceWith(ports[slot.dataset.port]);
  const unitGroup = template.content.querySelector('.rch-units');
  recruits.forEach((button, i) => {
    const name = button.querySelector('strong').textContent;
    const cost = button.querySelector('b').textContent;
    const role = button.querySelector('small').textContent;
    button.title = name + ' · ' + role + ' · ' + (i+1) + ' to select or stop';
    button.setAttribute('aria-label', name + ', ' + cost + '. ' + role + '. Select again to stop.');
    button.innerHTML = `<i class="rch-portrait" aria-hidden="true"></i><span class="rch-unit-copy"><strong></strong><span class="rch-price"></span></span><i class="rch-pick" aria-hidden="true">✓</i>`;
    button.querySelector('strong').textContent = name;
    button.querySelector('.rch-price').textContent = cost;
    unitGroup.append(button);
  });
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

  // Route a repeated order through the game's existing stand-down action.
  const clearActive = button => {
    if (!button || button.disabled || button.getAttribute('aria-pressed') !== 'true') return false;
    standDown.click();
    return true;
  };
  unitGroup.addEventListener('click', event => {
    if (clearActive(event.target.closest('button'))) event.stopPropagation();
  },{signal});
  document.addEventListener('keydown', event => {
    if (dialog.open || event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const digit = /^Digit([1-3])$/.exec(event.code);
    if (digit && clearActive(recruits[Number(digit[1])-1])) {
      event.preventDefault();
      event.stopPropagation();
    }
  },{capture:true,signal});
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
