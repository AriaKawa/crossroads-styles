// Cell order in the 12px inventory sheet. Each perk keeps its game-defined glyph.
const glyphs = ["wheat", "antler", "berry", "road", "sprout", "feather", "hammer",
  "lantern", "boot", "stall", "crown", "sign", "chest", "sickle", "eye"];

export function showFairRows(overlay, {time, next, offers, icon}) {
  const focus = document.activeElement?.closest("button");
  const focusRow = focus?.closest(".fair-row");
  const focusSlot = focusRow?.dataset.slot;
  const rows = offers.map(({id, name, effect, glyph, price, bought, affordable, reroll}, slot) => {
    const cell = glyphs.indexOf(glyph);
    const picture = cell < 0 ? icon(glyph)
      : `<i class="perk-pixels" style="--cell:${cell}" aria-hidden="true"></i>`;
    const rerollLabel = reroll ? "Free reroll" : "Reroll unavailable";
    return `<article class="fair-row${bought ? " bought" : ""}" data-slot="${slot}">
      <span class="perk-picture">${picture}</span>
      <div class="perk-copy"><h3>${name}</h3><p>${effect}</p></div>
      <div class="perk-controls">
        <button type="button" class="perk-price" data-action="buy" data-perk="${id}"
          aria-label="${bought ? "Bought" : "Buy"} ${name}, ${price} coins" ${bought || !affordable ? "disabled" : ""}>
          ${bought ? "Bought" : icon("coin") + " " + price}</button>
        <button type="button" class="perk-reroll" data-action="reroll" data-slot="${slot}"
          title="${rerollLabel}" aria-label="${rerollLabel}: ${name}" ${reroll ? "" : "disabled"}>${icon("restart")}</button>
      </div>
    </article>`;
  }).join("");
  overlay.innerHTML = `<section class="sheet compact-fair" aria-label="Night Fair upgrades">
    <div class="fair-time"><span>${time}</span>
      <button class="fair-next" type="button" data-action="continue" aria-label="${next}" title="${next}">
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
          <path fill="currentColor" d="M1 8h11V6h-2V4H8V2h3v2h2v2h2v2h2v2h-2v2h-2v2h-2v2H8v-2h2v-2h2v-2H1z"/>
        </svg>
      </button>
    </div>
    ${rows || '<p class="fair-empty">All upgrades owned.</p>'}
  </section>`;
  if (focusSlot !== undefined) {
    const row = overlay.querySelector(`.fair-row[data-slot="${focusSlot}"]`);
    const target = row?.querySelector(`[data-action="${focus.dataset.action}"]:enabled`)
      ?? row?.querySelector("button:enabled") ?? overlay.querySelector(".fair-next");
    target.focus({preventScroll:true});
  }
}
