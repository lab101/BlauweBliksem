// The worlds one can choose from at the start
const MAPS = [
  { id: 'newyork', name: 'New York', picture: './css/start-newyork.jpg', load: () => import('./main.js') },
  { id: 'circuit', name: 'Desert Circuit', picture: './css/start-circuit.jpg', load: () => import('./track-game.js') }
];
const mapOf = (id) => MAPS.find((map) => map.id === id) ?? null;

// Another world starts from an empty page. It takes the place of the last one: with a step back to it the browser would keep
// that whole world in memory, gigabytes after a few switches
const goTo = (id) => location.replace(`${location.pathname}?map=${id}`);

export { MAPS, goTo, mapOf };
