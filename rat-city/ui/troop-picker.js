import { kinds, modes, recruitmentFor } from './recruitment.js';

export function mountTroopPicker(panel, game, signal) {
  const orders = recruitmentFor(game);
  if (!orders) return;
  panel.innerHTML = [
    '<label class="troop-mode"><span data-mode-name></span>',
    '<span class="troop-track"><input type="range" min="0" max="2" step="1" data-troop-mode aria-label="Recruitment mode"></span></label>',
    '<div class="troop-carousel" data-carousel>',
    '<button type="button" class="troop-arrow" data-prev aria-label="Previous troop"></button>',
    '<div class="troop-face" data-portrait><span class="troop-art" aria-hidden="true"></span>',
    '<span class="troop-caption"><strong data-troop-name></strong><span class="troop-cost" data-price></span></span></div>',
    '<button type="button" class="troop-arrow" data-next aria-label="Next troop"></button></div>'
  ].join('');
  const find = selector => panel.querySelector(selector);
  const slider = find('[data-troop-mode]');
  const modeName = find('[data-mode-name]');
  const carousel = find('[data-carousel]');
  const portrait = find('[data-portrait]');
  const name = find('[data-troop-name]');
  const price = find('[data-price]');
  const previous = find('[data-prev]');
  const next = find('[data-next]');
  const field = game.querySelector('.rat-field canvas');
  let current;
  function render(state) {
    const { mode, kind, name: label, cost, canBuy, ended } = state;
    if (!current || current.mode !== mode || current.kind !== kind || current.ended !== ended) {
      panel.dataset.mode = mode;
      portrait.dataset.troopKind = kind;
      slider.value = String(modes.indexOf(mode));
      slider.setAttribute('aria-valuetext', mode);
      slider.disabled = ended;
      modeName.textContent = mode;
      name.textContent = label;
      price.textContent = cost + 'g';
      portrait.tabIndex = mode === 'Manual' && !ended ? 0 : -1;
      portrait.setAttribute('role', mode === 'Manual' ? 'button' : 'img');
      portrait.setAttribute('aria-label', (mode === 'Manual' ? 'Buy ' : '') + label + ' for ' + cost + ' gold');
      previous.hidden = next.hidden = mode === 'Mega Auto';
      previous.disabled = next.disabled = ended;
    }
    if (!current || current.canBuy !== canBuy || current.mode !== mode) {
      if (mode === 'Manual') portrait.setAttribute('aria-disabled', String(!canBuy));
      else portrait.removeAttribute('aria-disabled');
    }
    current = state;
  }
  signal.addEventListener('abort', orders.listen(render), { once: true });
  function cycle(offset) {
    if (!current || current.mode === 'Mega Auto' || current.ended) return;
    orders.choose(kinds[(kinds.indexOf(current.kind) + offset + kinds.length) % kinds.length]);
  }
  function purchase() {
    if (current.mode === 'Manual' && orders.activate(current.kind) &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      portrait.animate([{transform:'scale(.94)'}, {transform:'scale(1)'}], {duration:150});
    }
  }
  const resumeField = () => field?.focus({preventScroll:true});
  slider.addEventListener('input', () => orders.mode(modes[Number(slider.value)]), {signal});
  slider.addEventListener('pointerup', resumeField, {signal});
  slider.addEventListener('keydown', event => {
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown'].includes(event.key)) event.stopPropagation();
  }, {signal});
  let gesture;
  let suppressClick = false;
  carousel.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    gesture = {id:event.pointerId, x:event.clientX, y:event.clientY};
    event.target.setPointerCapture(event.pointerId);
  }, {signal});
  carousel.addEventListener('pointercancel', () => { gesture = undefined; }, {signal});
  carousel.addEventListener('pointerup', event => {
    if (!gesture || gesture.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    gesture = undefined;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
    suppressClick = true;
    if (Math.abs(dx) > Math.abs(dy) * 1.15) cycle(dx < 0 ? 1 : -1);
    resumeField();
  }, {signal});
  carousel.addEventListener('click', event => {
    if (suppressClick && event.detail) { suppressClick = false; return; }
    if (event.target.closest('[data-prev]')) cycle(-1);
    else if (event.target.closest('[data-next]')) cycle(1);
    else if (event.target.closest('[data-portrait]')) purchase();
    if (event.detail) resumeField();
  }, {signal});
  carousel.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); event.stopPropagation(); cycle(event.key === 'ArrowLeft' ? -1 : 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.stopPropagation();
      if (event.target === portrait) { event.preventDefault(); if (!event.repeat) purchase(); }
    }
  }, {signal});
}
