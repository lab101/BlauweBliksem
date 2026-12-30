// Clear, flat spots off the road, with 18 m of free run on both sides. heading: the side you come out on.
const TURN = Math.PI / 4;
const PORTAL_SITES = [
  { name: '5th Avenue', x: -16, z: 657, heading: 0 },
  { name: 'Herald Square', x: -320.3, z: 585.9, heading: 2 * TURN },
  { name: 'Union Square', x: 131, z: 2090.6, heading: 2 * TURN },
  { name: 'Washington Square', x: 65.4, z: 3069.7, heading: 0 },
  { name: 'Bryant Park', x: -250.3, z: 84.5, heading: 0 },
  { name: 'World Trade Center', x: -265, z: 5205, heading: 0 },
  { name: 'Park Avenue Plaza', x: 346, z: -810.7, heading: 3 * TURN },
  { name: 'City Hall Park', x: 370, z: 4850, heading: 0 },
  { name: 'Stuyvesant Square', x: 748.2, z: 2115.6, heading: 0 }
];

export { PORTAL_SITES };
