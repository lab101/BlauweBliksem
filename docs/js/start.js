import { MapMenu } from './map-menu.js';
import { mapOf } from './maps.js';
import { MenuInput } from './menu-input.js';
import { WheelConnection } from './wheel-connection.js';
import { WheelSettings } from './wheel-settings.js';

// The first thing that runs: asks which world to play, and then only loads that one

const asked = new URLSearchParams(location.search);

function enter(map) {
  document.documentElement.dataset.map = map.id;
  document.body.classList.remove('is-choosing');
  // Later the page asks again
  if (!asked.has('bake')) history.replaceState(null, '', location.pathname);
  // The modules of the city are many: fetch them next to each other
  const modules = map.id === 'newyork' ? document.getElementById('city-modules') : null;
  if (modules) document.head.append(modules.content.cloneNode(true));
  map.load().catch((error) => {
    console.error(error);
    document.getElementById('loading-status').textContent = 'Something went wrong while loading. Reload the page to try again.';
  });
}

const wanted = mapOf(asked.get('map') ?? (asked.has('bake') ? 'newyork' : null));
if (wanted) enter(wanted);
else {
  const connection = new WheelConnection();
  const menu = new MapMenu({
    input: new MenuInput(connection, new WheelSettings()),
    onChoose(id) {
      menu.close();
      connection.close();
      enter(mapOf(id));
    }
  });
  menu.show();
}
