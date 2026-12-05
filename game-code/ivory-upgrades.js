// The three branches share a five-row grid. Order also indexes the pixel stamp sheet.
const grid = {
  charter:[.5,4], stakes:[1/6,3], north:[1/6,2], east:[1/6,1], north2:[.095,0], east2:[.238,0],
  seed:[.5,3], longdays:[.43,2], scythes:[.57,2], masters:[.5,1], bounty:[.5,0],
  purse:[5/6,3], tracks:[.762,2], favour:[.905,2], guild:[5/6,1], landlord:[.905,0], empire:[.762,0]
};
const stamps = Object.keys(grid);
const compactCoins = new Intl.NumberFormat("en", {notation:"compact", maximumFractionDigits:2});

class IvoryUpgradeTree extends HTMLElement {
  disconnectedCallback() {
    this.resize?.disconnect();
    clearTimeout(this.dismiss);
  }

  build(upgrades, state, coins) {
    this.innerHTML = '<div class="ivory-headings"><span>Land</span><span>Labor Day</span><span>Trade</span></div><div class="ivory-map"><svg aria-hidden="true"></svg></div>';
    const map = this.querySelector('.ivory-map');
    const links = map.querySelector('svg');
    const tip = document.createElement('div');
    tip.className = 'ivory-tip';
    tip.hidden = true;
    const nodes = new Map();
    let active, pinned = false;
    const close = () => {
      clearTimeout(this.dismiss);
      active?.removeAttribute('aria-describedby');
      active?.removeAttribute('data-active');
      active = null;
      pinned = false;
      tip.hidden = true;
    };
    const place = () => {
      if (!active || tip.hidden) return;
      const left = Math.min(map.clientWidth - tip.offsetWidth, Math.max(0, active.offsetLeft - tip.offsetWidth / 2));
      const gap = 9;
      const price = active.querySelector('.ivory-price');
      const labelHeight = price ? price.offsetHeight + 4 : 0;
      const below = active.offsetTop + active.offsetHeight / 2 + labelHeight + gap;
      const fitsBelow = below + tip.offsetHeight <= map.clientHeight;
      tip.dataset.side = fitsBelow ? 'below' : 'above';
      tip.style.setProperty('--pointer-x', Math.round(active.offsetLeft - left) + 'px');
      tip.style.left = Math.round(left) + 'px';
      tip.style.top = Math.round(fitsBelow ? below : active.offsetTop - active.offsetHeight / 2 - tip.offsetHeight - gap) + 'px';
    };
    const show = (u, btn, pin = false) => {
      clearTimeout(this.dismiss);
      if (active === btn && (!pin || pinned)) return;
      close();
      active = btn;
      pinned = pin;
      btn.dataset.active = '';
      btn.setAttribute('aria-describedby','ivory-description');
      btn.after(tip);
      tip.innerHTML = '<strong></strong><p id="ivory-description"></p>';
      tip.querySelector('strong').textContent = u.name;
      tip.querySelector('p').textContent = u.text;
      if (pin) {
        const status = state(u.id);
        const message = document.createElement('small');
        if (status === 'locked') {
          message.textContent = 'Requires ' + u.requires.map(id => upgrades.find(n => n.id === id).name).join(' and ');
        } else if (status === 'open') {
          message.textContent = 'Not enough gold';
        } else if (status === 'owned') {
          message.textContent = 'Owned';
        }
        if (message.textContent) tip.append(message);
      }
      tip.hidden = false;
      place();
    };
    for (const u of upgrades) {
      const [x,y] = grid[u.id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ivory-tile';
      btn.dataset.upgrade = u.id;
      btn.dataset.state = state(u.id);
      if (btn.dataset.state === 'ready' || btn.dataset.state === 'open') {
        btn.dataset.action = 'upgrade-buy';
        btn.dataset.id = u.id;
      }
      btn.setAttribute('aria-label', btn.dataset.state === 'owned' ? u.name + ', owned' : (btn.dataset.state === 'locked' ? u.name + ', locked' : 'Buy ' + u.name) + ', ' + coins(u.cost) + ' coins');
      btn.style.left = x * 100 + '%';
      btn.style.top = (1 + y * 2) * 10 + '%';
      btn.style.setProperty('--stamp',stamps.indexOf(u.id));
      btn.innerHTML = '<i aria-hidden="true"></i>';
      if (btn.dataset.state !== 'owned') {
        const price = document.createElement('span');
        price.className = 'ivory-price';
        price.setAttribute('aria-hidden','true');
        price.innerHTML = '<span></span><span class="compact-price"></span>';
        price.firstElementChild.textContent = coins(u.cost);
        price.lastElementChild.textContent = compactCoins.format(u.cost);
        btn.append(price);
      }
      map.append(btn);
      nodes.set(u.id,btn);
      btn.onpointerenter = e => { if (e.pointerType !== 'touch') show(u,btn); };
      btn.onfocus = () => show(u,btn);
      btn.onclick = () => show(u,btn,true);
    }
    map.onpointerout = e => {
      clearTimeout(this.dismiss);
      if (!pinned && !active?.contains(e.relatedTarget) && !tip.contains(e.relatedTarget))
        this.dismiss = setTimeout(() => { if (!pinned) close(); }, 130);
    };
    tip.onpointerenter = () => clearTimeout(this.dismiss);
    this.onfocusout = e => { if (!this.contains(e.relatedTarget) || (!tip.contains(e.relatedTarget) && e.relatedTarget !== active)) close(); };
    map.onpointerdown = e => { if (!e.target.closest('.ivory-tile,.ivory-tip')) close(); };
    this.onkeydown = e => { if (e.key === 'Escape' && active) {e.stopPropagation(); active.focus();close();} };

    const redraw = () => {
      const w = map.clientWidth, h = map.clientHeight;
      links.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      let paths = '';
      for (const u of upgrades) for (const id of u.requires) {
        const from = nodes.get(id), to = nodes.get(u.id);
        const x = from.offsetLeft, y = from.offsetTop, dx = to.offsetLeft - x, dy = to.offsetTop - y;
        // A slight bend and short, rounded dashes suggest a pen-drawn trail.
        const bow = dx ? Math.sign(dx) * Math.min(12, w * .016) : 4;
        paths += '<path class="' + (state(id) === 'owned' ? 'available' : '') +
          '" d="M '+x+' '+y+' Q '+(x+dx*.48+bow)+' '+(y+dy*.5-6)+' '+(x+dx)+' '+(y+dy)+'"/>';
      }
      links.innerHTML = paths;
      place();
    };
    redraw();
    this.resize = new ResizeObserver(redraw);
    this.resize.observe(map);
  }
}
customElements.define('ivory-upgrade-tree', IvoryUpgradeTree);
