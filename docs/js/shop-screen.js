const KEYS = { ArrowLeft: 'prev', KeyA: 'prev', ArrowRight: 'next', KeyD: 'next', Enter: 'buy', Space: 'buy', ArrowUp: 'buy', KeyW: 'buy', Escape: 'leave', ArrowDown: 'leave', KeyS: 'leave', Backspace: 'leave' };

// The card with one item of the shop at a time. onPress: prev, next, buy or leave.
function createShopScreen(element, onPress) {
  const part = (name) => element.querySelector(`.shop-${name}`);
  const picture = part('picture'), use = picture.querySelector('use'), name = part('name'), text = part('text'), levels = part('levels'), price = part('buy');
  const card = part('card');
  let open = false;

  for (const action of ['prev', 'next', 'buy', 'leave']) part(action).addEventListener('click', () => open && onPress(action));
  window.addEventListener('keydown', (event) => {
    if (!open || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const action = KEYS[event.code];
    if (action && (!event.repeat || action === 'prev' || action === 'next')) onPress(action);
  }, true);

  function show(shown) {
    open = shown;
    element.classList.toggle('is-shown', shown);
    element.inert = !shown;
  }
  show(false);

  return {
    show,
    // side: the way the player goes through the items
    render(item, { does, price: cost }, level, side = 0) {
      const colour = item.color === undefined ? '' : `#${item.color.toString(16).padStart(6, '0')}`;
      picture.style.setProperty('--paint', colour);
      picture.classList.toggle('is-paint', Boolean(colour));
      if (item.icon) use.setAttribute('href', `#${item.icon}`);
      name.textContent = item.name;
      text.textContent = item.text ?? '';
      levels.replaceChildren(...(item.prices.length > 1 ? item.prices : []).map((_, i) => {
        const dot = document.createElement('i');
        dot.classList.toggle('is-on', i < level);
        return dot;
      }));
      price.dataset.does = does;
      price.textContent = { wear: 'Use', done: item.wear ? 'In use' : item.once ? 'No damage' : 'Yours' }[does] ?? `$${cost}`;
      if (side) card.animate([{ transform: `translateX(${side * 46}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'cubic-bezier(0.2, 1, 0.4, 1)' });
    },
    refuse() {
      price.animate([0, -9, 8, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320 });
    },
    cheer() {
      picture.animate([{ transform: 'scale(1.35) rotate(-8deg)' }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(0.3, 1.7, 0.5, 1)' });
    }
  };
}

export { createShopScreen };
