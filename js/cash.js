const KEY = 'blauwe-bliksem-cash';

// Money from taxi rides, bus passengers, pizza deliveries and ice creams, for the garage. It stays after game over and between games.
class Cash {
  constructor(storage) {
    this.storage = storage;
    let saved = 0;
    try { saved = JSON.parse(storage.getItem(KEY)); } catch { /* Playing works without storage. */ }
    this.amount = Number.isInteger(saved) && saved > 0 ? saved : 0;
  }

  add(amount) {
    this.amount += amount;
    try { this.storage.setItem(KEY, JSON.stringify(this.amount)); } catch { /* As above. */ }
  }
}

const taxiFare = (metres) => Math.round(5 + metres / 25);
const busFare = (metres) => Math.round(3 + metres / 90); // a passenger
const pizzaPay = (metres) => Math.round(8 + metres / 40);
const iceCreamPay = (count) => 6 * count;

// Counts up to the new amount
function showCash(cash, element) {
  const count = element.querySelector('.cash-count');
  let shown = -1;
  return {
    update(dt) {
      if (shown === cash.amount) return;
      shown = shown < 0 ? cash.amount : Math.min(cash.amount, shown + Math.max(1, Math.round((cash.amount - shown) * dt * 5)));
      count.textContent = `$${shown.toLocaleString('en-US')}`;
    },
    flash() {
      element.animate([{ transform: 'scale(1.16)', filter: 'brightness(1.8)' }, { transform: 'none', filter: 'none' }], { duration: 700, easing: 'ease-out' });
    }
  };
}

export { Cash, showCash, taxiFare, busFare, pizzaPay, iceCreamPay };
