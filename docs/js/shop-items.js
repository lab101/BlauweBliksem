// Everything the garage sells. Change names, texts and prices here.
// prices: one for each level. wear: only one of the group is on the car at a time. show: the car it is shown on.
const SHOP_ITEMS = [
  { id: 'repair', name: 'Full Repair', text: 'All damage gone', icon: 'i-damage', prices: [20], once: true },
  { id: 'donuts', name: 'Bigger Donut Meter', text: '25% more donuts', icon: 'i-donut', prices: [150, 250, 400] },
  { id: 'nitro', name: 'Longer Nitro', text: '25% more nitro', icon: 'i-bolt', prices: [150, 250, 400] },
  { id: 'tyres', name: 'Rain Tyres', text: 'Slip half as much on oil', icon: 'i-wheel', prices: [200] },
  { id: 'body', name: 'Stronger Body', text: '25% less damage', icon: 'i-shield', prices: [300, 500] },
  { id: 'pizza', name: 'Bigger Pizza Box', text: '5 pizzas instead of 3', icon: 'i-pizza', prices: [120], show: 'scooter' },
  { id: 'gold', name: 'Golden Taxi', text: 'Every ride pays 50% more', icon: 'i-car', prices: [750], show: 'taxi' },

  { id: 'paint-red', name: 'Original Paint', color: 0xb80d0d, prices: [0], wear: 'paint', show: 'sports' },
  { id: 'paint-blue', name: 'Lightning Blue Paint', color: 0x0638c8, prices: [60], wear: 'paint', show: 'sports' },
  { id: 'paint-green', name: 'Lime Paint', color: 0x4fbf0a, prices: [60], wear: 'paint', show: 'sports' },
  { id: 'paint-pink', name: 'Pink Paint', color: 0xe0247e, prices: [60], wear: 'paint', show: 'sports' },
  { id: 'paint-orange', name: 'Orange Paint', color: 0xf05000, prices: [60], wear: 'paint', show: 'sports' },
  { id: 'paint-black', name: 'Midnight Paint', color: 0x07080c, prices: [60], wear: 'paint', show: 'sports' },

  { id: 'horn-car', name: 'Normal Horn', icon: 'i-horn', prices: [0], wear: 'horn' },
  { id: 'horn-duck', name: 'Duck Horn', icon: 'i-horn', prices: [40], wear: 'horn' },
  { id: 'horn-truck', name: 'Truck Horn', icon: 'i-horn', prices: [40], wear: 'horn' },
  { id: 'horn-tune', name: 'Party Horn', icon: 'i-horn', prices: [40], wear: 'horn' }
];

export { SHOP_ITEMS };
