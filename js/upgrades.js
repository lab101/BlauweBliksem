const KEY = 'blauwe-bliksem-upgrades';

// What the player bought at the garage. It stays after game over and between games.
class Upgrades {
  constructor(items, cash, storage) {
    this.items = items;
    this.cash = cash;
    this.storage = storage;
    this.levels = {};
    this.worn = {};
    let saved = null;
    try { saved = JSON.parse(storage.getItem(KEY)); } catch { /* Playing works without storage. */ }
    for (const item of items) {
      const level = item.once ? 0 : Number(saved?.levels?.[item.id]) || 0;
      this.levels[item.id] = Math.max(item.prices[0] === 0 ? 1 : 0, Math.min(item.prices.length, Math.floor(level)));
      if (item.wear && this.levels[item.id]) this.worn[item.wear] ??= item.id;
    }
    for (const item of items) if (item.wear && this.levels[item.id] && saved?.worn?.[item.wear] === item.id) this.worn[item.wear] = item.id;
  }

  level(id) { return this.levels[id]; }

  // What pressing "buy" does now: buy, poor, wear, or done when there is nothing left to get
  offer(item, needed = true) {
    const level = this.levels[item.id];
    if (level >= item.prices.length) return { does: item.wear && this.worn[item.wear] !== item.id ? 'wear' : 'done', price: 0 };
    const price = item.prices[level];
    if (!needed) return { does: 'done', price };
    return { does: this.cash.amount >= price ? 'buy' : 'poor', price };
  }

  take(item, needed) {
    const { does, price } = this.offer(item, needed);
    if (does === 'poor' || does === 'done') return does;
    if (does === 'buy') {
      this.cash.add(-price);
      if (!item.once) this.levels[item.id]++;
    }
    if (item.wear) this.worn[item.wear] = item.id;
    try { this.storage.setItem(KEY, JSON.stringify({ levels: this.levels, worn: this.worn })); } catch { /* As above. */ }
    return does;
  }
}

export { Upgrades };
